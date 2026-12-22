const { core, mpv, menu, input, preferences, sidebar, event, console } = iina;

const PluginEvent = {
  INIT: 'jump-to-frame-init',
  UPDATE: 'jump-to-frame-update',

  VISIBILITY: 'jump-to-frame-visible',
  JUMP: 'jump-to-frame-jump'
}

const states = { sidebarVisible: false, paused: false, fps: 0, fileId: 0 }
let positionHook = null;

function registerMenuItem() {
  const keybind = preferences.get("keybind");
  const options = {};
  let hasConflict = false;

  if (keybind) {
    const kc = input.normalizeKeyCode(keybind);
    hasConflict = !!input.getAllKeyBindings()[kc];
    if (!hasConflict) options.keyBinding = keybind;
  }

  preferences.set("bindConflict", hasConflict);
  preferences.sync();

  menu.addItem(
      menu.item("Jump...", () => states.sidebarVisible ? sidebar.hide() : sidebar.show(), options)
  );
}

function getFPS() {
  const fps = Number(mpv.getString("current-tracks/video/demux-fps"));
  return fps > 0 ? fps : Number(mpv.getString("container-fps")) || 0;
}

function frameData() {
  const time = Number(mpv.getString("time-pos/full")) || 0;
  return {
    frame: Math.round(time * states.fps),
    time,
    paused: states.paused
  };
}

function setPaused(paused) {
  states.paused = paused;
  if (!paused) return;

  // IINA's event.off() leaves the underlying mpv observer registered.
  positionHook ??= event.on("mpv.time-pos.changed", () => {
    if (states.sidebarVisible && states.paused)
      sidebar.postMessage(PluginEvent.UPDATE, frameData());
  });
}

function initSidebar(fps = getFPS()) {
  states.fps = fps;
  setPaused(core.status.paused);
  sidebar.postMessage(PluginEvent.INIT, {
    ...frameData(),
    fps,
    fileId: states.fileId,
    count: Math.round(Number(mpv.getString("duration/full")) * fps) || 0,
    historyLimit: preferences.get("historyLimit"),
    visibleItems: preferences.get("visibleItems"),
    clipboardImport: preferences.get("clipboardImport"),
    pasteShortcut: preferences.get("pasteShortcut"),
    moveToTop: preferences.get("moveToTop")
  });
}

event.on("iina.window-loaded", () => {

  sidebar.loadFile("src/sidebar.html");

  event.on("iina.file-loaded", () => {
    states.fileId++;
    if (states.sidebarVisible) initSidebar();
  });

  event.on("mpv.container-fps.changed", () => {
    if (!states.sidebarVisible) return;
    const fps = getFPS();
    if (fps !== states.fps) initSidebar(fps);
  });

  event.on("mpv.pause.changed", paused => {
    if (!states.sidebarVisible) return;
    setPaused(paused);
    sidebar.postMessage(PluginEvent.UPDATE, frameData());
  });

  sidebar.onMessage(PluginEvent.VISIBILITY, visible => {
    states.sidebarVisible = visible;
    if (visible) initSidebar();
  });

  sidebar.onMessage(PluginEvent.JUMP, (time) => {
    mpv.command("seek", [time, "absolute+exact"]);
  });

  registerMenuItem();

  console.log("Jump to Frame plugin loaded");
});