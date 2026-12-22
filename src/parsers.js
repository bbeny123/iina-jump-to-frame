function parseClipboard(text) {
  text = text.trim().replace(/\r\n?/g, '\n');

  if (text.startsWith('{')) return parseL5(text);
  if (text.includes('-->')) return parseSRT(text);
  return parseFrames(text);
}

function parseFrames(text) {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
  if (!lines.length || !lines.every(line => /^\d+$/.test(line) && Number.isSafeInteger(+line)))
    throw new Error('Expected frame numbers, SRT or Dynamic L5 (DV RPU)');

  return { type: 'frames', points: lines.map(frame => ({ frame: +frame })) };
}

function parseSRT(text) {
  const cue = /^(\d+:[0-5]\d:[0-5]\d,\d{3})[ \t]*-->[ \t]*.+\n([\s\S]+)/m;
  const points = text.split(/\n[ \t]*\n/)
    .filter(block => block.includes('{\\an8}'))
    .map(block => block.match(cue))
    .filter(Boolean)
    .map(([, time, title]) => ({
      time: time.replace(',', '.'),
      title: title.replaceAll('{\\an8}', '').replace(/<[^>]+>/g, '').trim()
    }));

  if (!points.length) throw new Error('No subtitles with {\\an8} found');
  return { type: 'srt', points };
}

function presetLabel(preset) {
  const sides = ['top', 'bottom', 'left', 'right'];
  if (!Number.isInteger(preset.id) || !sides.every(side => Number.isInteger(preset[side]) && preset[side] >= 0))
    throw new Error();

  const offsets = sides.filter(side => preset[side])
    .map(side => side[0].toUpperCase() + preset[side]).join(' ');
  return `#${preset.id} · ${offsets || 'Full Frame'}`;
}

function parseL5(text) {
  try {
    const { presets, edits } = JSON.parse(text);
    const byId = new Map(presets.map(preset => [
      preset.id, { label: presetLabel(preset), ranges: [] }
    ]));

    for (const [key, id] of Object.entries(edits)) {
      const [, start, end] = key.match(/^(\d+)-(\d+)$/) || [];
      if (!byId.has(id) || !Number.isSafeInteger(+end) || +start > +end) throw new Error();
      byId.get(id).ranges.push({ start: +start, end: +end });
    }

    for (const [id, { ranges }] of byId) {
      if (!ranges.length) byId.delete(id);
      else ranges.sort((a, b) => a.start - b.start);
    }

    if (!byId.size) throw new Error();
    return { type: 'l5', presets: byId };
  } catch {
    throw new Error('Invalid Dynamic L5 (DV RPU) data');
  }
}
