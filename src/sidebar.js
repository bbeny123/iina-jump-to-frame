const els = {
  currentFps: document.getElementById('currentFps'),
  currentFrame: document.getElementById('currentFrame'),
  currentTime: document.getElementById('currentTime'),

  errorMsg: document.getElementById('errorMsg'),
  frameInput: document.getElementById('frameInput'),
  timeInput: document.getElementById('timeInput'),
  jumpBtn: document.getElementById('jumpBtn'),

  randomBtn: document.getElementById('randomBtn'),
  pasteBtn: document.getElementById('pasteBtn'),
  actions: document.getElementById('actions'),
  moveBtn: document.getElementById('moveBtn'),
  resetBtn: document.getElementById('resetBtn'),
  returnBtn: document.getElementById('returnBtn'),
  importError: document.getElementById('importError'),
  importCount: document.getElementById('importCount'),
  filters: document.getElementById('filters'),
  preset: document.getElementById('preset'),
  boundary: document.getElementById('boundary'),
  history: document.getElementById('historyContainer')
}

const PluginEvent = {
  INIT: 'jump-to-frame-init',
  UPDATE: 'jump-to-frame-update',

  VISIBILITY: 'jump-to-frame-visible',
  JUMP: 'jump-to-frame-jump'
}

const states = { fps: null, playTimeout: null, history: [], imported: null }

function sanitizeInput(e, sanitizeFn) {
  const input = e.target;
  const { value: inputValue, selectionStart: pos } = input;

  const clean = sanitizeFn(inputValue);

  if (inputValue !== clean) {
    const cleanPos = sanitizeFn(inputValue.slice(0, pos)).length;
    input.value = clean;
    input.setSelectionRange(cleanPos, cleanPos);
  }

  return clean;
}

function sanitizeFrameInput(frame) {
  return frame.replace(/[^0-9]/g, '');
}

function sanitizeTimeInput(time) {
  time = time.replace(',', '.').replace(/[^0-9:.]/g, '')
      .replace(/:{2,}/g, ':').replace(/\.{2,}/g, '.');

  const colonParts = time.split(':');
  if (colonParts.length > 3) {
    time = `${colonParts[0]}:${colonParts[1]}:${colonParts.slice(2).join('')}`;
  }

  const [main, ...ms] = time.split('.');
  return ms.length > 0
    ? `${main}.${ms.join('').replaceAll(':', '').slice(0, 3)}`
    : time;
}

function parseTime(str) {
  if (!str) return 0;

  const multipliers = [1, 60, 3600];
  return str.replaceAll(',', '.').split(':').reverse().slice(0, 3)
    .reduce((acc, val, i) => acc + (+val || 0) * multipliers[i], 0);
}

function formatTime(seconds) {
  if (isNaN(seconds) || seconds < 0) return "00:00:00.000";

  const [secTotal, ms] = Number(seconds).toFixed(3).split(".");

  const sec = parseInt(secTotal, 10);
  const h = Math.floor(sec / 3600);
  const m = Math.floor(sec % 3600 / 60);
  const s = sec % 60;

  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}.${ms}`;
}

function setPosition(item, { frame, time }) {
  frame ??= Math.round(parseTime(time) * states.fps);
  time ??= formatTime(frame / states.fps);
  item.dataset.frame = frame;
  item.dataset.time = time;
  item.firstElementChild.textContent = `Frame ${frame}`;
  item.lastElementChild.textContent = time;
}

function createHistoryItem(point) {
  const item = document.createElement('div');
  item.className = 'history-item';
  if (point.title) item.title = point.title;
  item.innerHTML = '<span class="history-frame"></span><span class="history-time"></span>';
  setPosition(item, point);
  return item;
}

function renderList() {
  const data = states.imported;
  let points = data ? data.points : states.history;
  if (data?.presets) {
    const { ranges } = data.presets.get(+els.preset.value);
    points = ranges.map(range => ({ frame: range[els.boundary.value] }));
  }

  els.importError.hidden = true;
  els.importCount.textContent = data ? ` · ${points.length}` : '';
  els.history.replaceChildren();
  for (const point of points) els.history.append(createHistoryItem(point));
  els.history.scrollTop = 0;
  states.lastItem = null;
}

function setImport(data) {
  states.imported = data;
  els.moveBtn.hidden = els.returnBtn.hidden = !data;
  els.resetBtn.textContent = data ? 'Reset List' : 'Reset History';
  els.randomBtn.hidden = data?.type !== 'frames';
  els.filters.hidden = !data?.presets;
  els.preset.replaceChildren();
  if (data) {
    els.moveBtn.setAttribute('aria-pressed', String(states.moveToTop));
    data.presets?.forEach(({ label }, id) => els.preset.add(new Option(label, id)));
    els.boundary.value = 'start';
  }
  renderList();
}

function resetHistory() {
  states.history = states.count > 0 && states.fps > 0
    ? Array.from({ length: 5 }, (_, i) => ({ frame: Math.round(states.count * i / 4) }))
    : [];
  setImport(null);
}

function importText(text) {
  let data;
  try {
    data = parseClipboard(text);
  } catch (error) {
    els.importError.textContent = error.message;
    els.importError.hidden = false;
    return;
  }
  setImport(data);
}

els.pasteBtn.addEventListener('click', async () => {
  const fileId = states.fileId;
  els.importError.hidden = true;
  const text = await navigator.clipboard.readText().catch(() => null);
  if (text !== null && fileId === states.fileId && !els.pasteBtn.hidden) importText(text);
});

function pasteInput(e, sanitize) {
  const input = e.target;
  const prefix = input.value.slice(0, input.selectionStart) + e.clipboardData.getData('text/plain');
  const value = prefix + input.value.slice(input.selectionEnd);
  const clean = sanitize(value);
  if (value === clean) return;

  // Replacing .value after a paste breaks WebKit's undo history.
  e.preventDefault();
  input.select();
  document.execCommand('insertText', false, clean);
  const pos = sanitize(prefix).length;
  input.setSelectionRange(pos, pos);
}

document.addEventListener('paste', e => {
  if (e.target === els.frameInput) return pasteInput(e, sanitizeFrameInput);
  if (e.target === els.timeInput) return pasteInput(e, sanitizeTimeInput);
  if (!states.clipboardImport || !states.pasteShortcut || els.pasteBtn.disabled) return;

  e.preventDefault();
  importText(e.clipboardData.getData('text/plain'));
});

els.preset.addEventListener('change', renderList);
els.boundary.addEventListener('change', renderList);
els.returnBtn.addEventListener('click', () => setImport(null));
els.resetBtn.addEventListener('click', () => states.imported ? renderList() : resetHistory());
els.moveBtn.addEventListener('click', () => {
  els.moveBtn.setAttribute('aria-pressed', els.moveBtn.getAttribute('aria-pressed') !== 'true');
});

document.addEventListener('click', e => {
  if (!e.target.closest('summary')) els.actions.open = false;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') els.actions.open = false;
});

function updateFPS(newFps, fileChanged = false) {
  if (states.fps === newFps) return;
  states.fps = newFps;

  const invalid = isNaN(newFps) || newFps <= 0;

  els.currentFps.textContent = invalid ? 'N/A' : +newFps.toFixed(3);
  els.errorMsg.style.display = invalid ? 'block' : 'none';
  els.currentFps.classList.toggle('error', invalid);
  els.jumpBtn.disabled = invalid;
  els.frameInput.disabled = invalid;
  els.timeInput.disabled = invalid;

  els.randomBtn.disabled = els.pasteBtn.disabled = invalid;

  if (invalid || fileChanged) return;
  for (const point of states.history) delete point.time;
  const subtitles = states.imported?.type === 'srt';
  for (const item of els.history.children) {
    setPosition(item, subtitles ? { time: item.dataset.time } : { frame: +item.dataset.frame });
  }
}

function doJump() {
  if (els.jumpBtn.disabled) return;
  const time = sanitizeTimeInput(els.timeInput.value);
  const seconds = parseTime(time);

  if (isNaN(seconds) || seconds < 0) return;

  iina.postMessage(PluginEvent.JUMP, time);

  if (states.imported) return;

  const frame = +els.frameInput.value;
  states.history = states.history.filter(item => item.frame !== frame);
  states.history.unshift({ frame, time });
  if (states.history.length > states.historyLimit) states.history.pop();

  renderList();
}

els.frameInput.addEventListener('input', e => {
  const value = sanitizeInput(e, sanitizeFrameInput);

  const frame = parseInt(value, 10) || 0;
  els.timeInput.value = formatTime(frame / states.fps);
});

els.timeInput.addEventListener('input', (e) => {
  const value = sanitizeInput(e, sanitizeTimeInput);

  const seconds = parseTime(value);
  els.frameInput.value = Math.round(seconds * states.fps);
});

els.jumpBtn.addEventListener('click', doJump);

for (const input of [els.frameInput, els.timeInput]) {
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') doJump();
  });
}

els.history.addEventListener('click', (event) => {
  const item = event.target.closest('.history-item');
  if (!item || els.jumpBtn.disabled) return;

  els.frameInput.value = item.dataset.frame;
  els.timeInput.value = item.dataset.time;

  doJump();
  if (!states.imported) return;

  item.classList.add('visited');
  states.lastItem = item;
  if (els.moveBtn.getAttribute('aria-pressed') === 'true') els.history.prepend(item);
});

els.randomBtn.addEventListener('click', () => {
  const items = els.history.children;
  let item;
  do {
    item = items[Math.floor(Math.random() * items.length)];
  } while (items.length > 1 && item === states.lastItem);
  item.click();
  item.scrollIntoView({ block: 'nearest' });
});

function updatePosition({ frame, time, paused }) {
  clearTimeout(states.playTimeout);
  states.playTimeout = null;

  if (paused) {
    els.currentFrame.textContent = frame;
    els.currentFrame.classList.remove('playing');
    els.currentTime.textContent = formatTime(time);
    els.currentTime.classList.remove('playing');
  } else {
    states.playTimeout = setTimeout(() => {
      els.currentFrame.textContent = '-';
      els.currentFrame.classList.add('playing');
      els.currentTime.textContent = '-';
      els.currentTime.classList.add('playing');
      states.playTimeout = null;
    }, 100);
  }
}

iina.onMessage(PluginEvent.UPDATE, updatePosition);

iina.onMessage(PluginEvent.INIT, ({ fps, frame, time, paused, ...settings }) => {
  const changed = states.fileId !== settings.fileId;
  Object.assign(states, settings);
  updateFPS(fps, changed);
  updatePosition({ frame, time, paused });
  els.frameInput.value = frame;
  els.timeInput.value = formatTime(parseFloat(time));
  els.pasteBtn.hidden = !states.clipboardImport;
  els.history.style.setProperty('--visible-items', states.visibleItems);

  if (changed || (!states.history.length && !states.imported)) return resetHistory();
  if (states.history.length > states.historyLimit) {
    states.history.length = states.historyLimit;
    if (!states.imported) renderList();
  }
  if (!states.clipboardImport && states.imported) setImport(null);
});

document.addEventListener('visibilitychange', () => {
  iina.postMessage(PluginEvent.VISIBILITY, !document.hidden);
});