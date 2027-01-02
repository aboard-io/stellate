// Atlas sheets from the page's catalog. The genre index already contains
// the inherited beat and changes, even for scripts that omit them.
(function (root) {
'use strict';
// A small arrangement uses the same spans and palette as the editor.
// Keep the time scale shared by the ruler, patterns and recordings.
function arrangement(s, g, box) {
  const { x, y, w, h, unit, ink, measure, wrap, a } = box;
  const ops = [], size = 11 * unit;
  if (w < 10 || h < 6) return ops;
  function rect(id, x, y, w, h, color, alpha = 1) {
    if (w > 0 && h > 0) ops.push({ op: 'rect', id, x, y, w, h,
      r: Math.min(2, w / 5, h / 5), color, a: a * alpha });
  }
  function label(id, name, x, y, w, h) {
    let lines = wrap(name, w, h);
    // A narrow section still says the start of its name.
    if (!lines.length) {
      let n = name.length - 1;
      while (n > 1 && measure(name.slice(0, n) + '…', 500) * size > w) n--;
      if (n > 1) lines = [name.slice(0, n).trimEnd() + '…'];
    }
    lines.forEach((text, i) => ops.push({
      op: 'text', role: 'line', id, x, y: y + h / 2 +
        size * (.34 + (i - (lines.length - 1) / 2) * 1.2),
      size, weight: 500, text, most: w, color: ink, a
    }));
  }
  const names = s.tracks.map(t => g.nice(t.name));
  const gutter = w >= 250 * unit && h >= (names.length + 1) * size * 1.3
    ? Math.min(w * .26, Math.max(0, ...names.map(n => measure(n, 500))) * size + 10) : 0;
  const start = x + gutter, end = x + w;
  const lengths = s.sections.map(g.secBars);
  const scale = (w - gutter) / Math.max(1, lengths.reduce((n, m) => n + m, 0));
  const labels = lengths.some(bars => bars * scale >= 3 * size);
  const band = Math.min(h * .22, labels ? 3 * size : 6);
  const row = (h - band) / Math.max(1, names.length);
  let left = start;
  const parts = lengths.map((bars, i) => {
    const width = bars * scale, gap = Math.min(2, width * .16);
    const name = g.nice(g.sceneAt(i)?.name) || g.secName(i);
    const id = 'song/p' + i;
    rect(id, left, y, width - gap, band - 1, ink, i % 2 ? .11 : .2);
    if (width >= 2.5 * size) label(id, name, left + 2, y, width - gap - 4, band - 1);
    left += width;
    return { id, x: left - width, width: width - gap };
  });
  s.tracks.forEach((track, t) => {
    const top = y + band + row * t, color = g.color(t), id = 'song/t' + t;
    const gap = Math.min(3, row * .2), high = row - gap;
    rect(id, start, top, end - start, high, color, .14);
    if (gutter) label(id, names[t], x, top, gutter - 6, high);
    const alpha = track.mute ? .4 : 1;
    function clip(from, to) {
      const x0 = Math.max(start, start + from * scale);
      rect(id + ' clip', x0, top, Math.min(end, start + to * scale) - x0, high, color, alpha);
    }
    if (track.free) {
      const ff = root.S88FreeForm, seconds = ff.beatsToSeconds(4, s);
      for (const c of track.freeClips || []) {
        const r = ff.clipSongRange(c, track.timeBase || 'SECONDS', s);
        clip(r.startSec / seconds, (r.startSec + r.durSec) / seconds);
      }
    } else if (track.mode === 4) {
      for (const span of g.clipSpans(t)) clip(span.from, span.to);
    } else parts.forEach((p, i) => {
      if (track.patterns?.[g.patAt(i, t)]?.notes?.length)
        rect(p.id + '/t' + t, p.x, top, p.width, high, color, alpha);
    });
  });
  return ops;
}

// where a genre's script is: its folder, and its name as tools/genres.js writes it
const script = data => 'spl/genres/' + data.folder + '/' + data.name.trim().toLowerCase()
  .replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-') + '.spl';

function genre(n, data, msg, nice = root.S88Settings?.nice || String) {
  const drum = {
    K: msg('compose-drum-kick'), S: msg('compose-drum-snare'),
    C: msg('compose-drum-clap'), H: msg('compose-drum-hat'),
    O: msg('compose-drum-open-hat'), R: msg('compose-drum-rim'),
    T: msg('compose-drum-tom'), B: msg('compose-drum-bell')
  };
  const scale = {
    ION: msg('daw-chord-major'), AEO: msg('daw-chord-minor'),
    DOR: msg('library-dorian'), PHR: msg('library-phrygian'),
    LYD: msg('library-lydian'), MIX: msg('library-mixolydian'),
    HAR: msg('library-harmonic-minor'), PMAJ: msg('library-major-pentatonic'),
    HIJAZ: msg('compose-mode-hijaz'), SHUR: msg('compose-mode-shur'),
    HOMAYUN: msg('compose-mode-homayun'), PELOG: msg('compose-mode-pelog')
  };
  const { meter, drums, cycles, sounds, mode } = data;
  const rows = Object.entries(drums || {}).filter(([, v]) => typeof v === 'string');
  const length = Math.max(0, ...rows.map(([, v]) => v.length));
  const parts = [];
  if (length) parts.push({
    name: msg('notes-beat'),
    steps: {
      group: /^(6|9|12)8$/.test(meter) ? 6 : 4,
      rows: rows.map(([key, hits]) => [drum[key] || nice(key), Array.from(hits.padEnd(length, '.'),
        c => c === '.' ? 0 : c === 'X' ? 1 : 0.6)])
    }
  });
  else parts.push({ name: msg('notes-beat'), text: msg('library-no-drums') });
  const degrees = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const grid = (cycles || []).map((row, i) => [
    nice(data.cycleNames?.[i]) || String(i + 1), row.map(d => degrees[d] || String(d))
  ]).filter(([, row]) => row.length);
  if (grid.length) parts.push({ name: msg('tabs-chords'), grid });
  const facts = [
    // (four in a bar goes without saying: the room is for the sounds)
    [msg('library-meter'), String(meter) === '44' ? '' : String(meter).replace(/(\d)$/, '/$1')],
    [msg('app-scale'), scale[mode] || root.S88Scales?.label(mode) || nice(mode)]
  ].filter(([, v]) => v);
  const kits = [], patches = [];
  for (const sound of sounds || []) {
    const list = sound.startsWith('KIT:') ? kits : patches;
    list.push(nice(sound.replace(/^(KIT|PATCH):/, '')));
  }
  if (kits.length) facts.push([msg('browse-kit'), kits.join(', ')]);
  // (a few stand beside the kit; more are a list of their own)
  if (patches.length > 3) parts.push({ name: msg('shelves-sounds'), list: patches });
  else if (patches.length) facts.push([msg('shelves-sounds'), patches.join(', ')]);
  return { name: n.name, about: n.note, parts, facts };
}

// The Map owns the temporary phrase. Only Put and Add run song commands.
const effects = new Set(['inserts', 'fx']);
const parts = new Set(['waves', 'recordings', 'ops']);
const editable = e => e?.hear && (e.shelf === 'sounds' ||
  effects.has(e.item?.kind) || parts.has(e.item?.kind));

function adjust(current) {
  return {
    id: 'preview.edit', touch: 'view', doc: root.S88L10n.t('library-change-preview'),
    input: {
      type: 'object', required: ['ops'], additionalProperties: false,
      properties: { ops: { type: 'array', maxItems: 3, items: {
        type: 'object', required: ['op', 'path', 'value'], additionalProperties: false,
        properties: {
          op: { enum: ['set'] }, path: { type: 'array', items: {}, maxItems: 10 }, value: {}
        }
      } } }
    },
    when: () => !!current(),
    does: (_, { ops }) => current().change(ops)
  };
}

// Keep the sample's notes, mix and other tracks out of the song.
function put(e, sample, t, add) {
  const { S88: M, S88Ops: O, S88C: C } = root;
  const s = M.song, tr = sample.tracks[0], kind = e.item?.kind;
  const name = e.name.toUpperCase().slice(0, 24);
  const edit = ops => C.exec('song.edit', { ops, label: name });
  if (kind === 'inserts') {
    // The preview's grid position belongs to the sample, not the destination.
    const unit = O.clone(tr.inserts[0]);
    delete unit.cell;
    return edit(root.S88App.insertOps(t, list => list.filter(x => x && x.type !== 'OFF').concat(unit)));
  }
  if (kind === 'fx') {
    const bus = sample.buses[0], ops = root.S88App.sentTo(s, t, { type: bus.inserts[0].type, name: bus.name }, 40), at = ops.find(o => o.path[0] === 'buses');
    // (as it was turned in the sample, on a bus of its own or in the place of the same effect)
    const k = at ? s.buses.length : s.buses.findIndex(b => b.inserts?.[0]?.type === bus.inserts[0].type);
    if (k >= 0) {
      const cell = s.buses[k]?.inserts?.[0]?.cell ?? 0;
      ops.push(O.set(['buses', k, 'inserts', 0], { ...O.clone(bus.inserts[0]), cell }));
    }
    return edit(ops);
  }
  const kit = tr.mode === 3, card = kind === 'gm';
  const sound = O.clone(kit ? { kit: tr.kit } : { patch: tr.patch });
  if (tr.host) sound.host = O.clone(tr.host);
  if (!add) return C.exec('sound.put', { sound, name, card }, { at: { track: t } });
  if (s.tracks.length >= root.S88App.maxTracks()) return false;
  const mono = /^(Bass|Woodwind)$/i.test(e.family) || e.item?.group === 'Lead';
  const ops = root.S88Edits.addTrack(s, { ...sound, name, mode: kit ? 3 : mono ? 1 : 0 });
  if (card && !s.machine?.gm) ops.push(O.set(['machine'], { ...s.machine, gm: 1 }));
  return edit(ops);
}

// A model assembled from parts carries a graph instead of a wave number.
// Draw its family with the same shapes as a native layer.
function instrument(op, patch, pictures) {
  if (op.type === 'BUILT' && op.inst) {
    const family = root.S88ModelKit?.describe(op);
    const phys = wave => ({ type: 'PHYS', wave });
    const shape = {
      head: phys(op.inst.parts?.[1]?.set?.kettle ? 25 : 21),
      plate: phys(6), electric: { type: 'STRUCK', wave: 0 }, organ: phys(34),
      bowed: phys(9), flue: { type: 'WIND', wave: 10 }, bar: phys(4)
    }[family];
    if (shape) op = { ...op, ...shape };
    else if (root.S88ModelShapes.TYPES.includes(family)) op = { ...op, type: family, wave: 0 };
  }
  const pic = pictures.modelPic(op, patch);
  if (pic) {
    pic.setAttribute('role', 'img');
    pic.setAttribute('aria-label', root.S88ModelShapes.of(op)?.name || patch.name);
  }
  return pic;
}

function editor(e, phrase, box, g, pictures, edit) {
  const { S88: M, S88Ops: O, S88Controls: controls, S88Plain: { h } } = root;
  const msg = root.S88L10n.t, { nice } = g;
  const kind = e.item?.kind, effect = effects.has(kind), send = kind === 'fx';
  const color = effect ? '#7a3fa0' : '#3566bf';
  const first = ['tracks', 0], patch = first.concat('patch');
  const tr = phrase.tracks[0], kit = tr.mode === 3;
  const panels = h('div', { class: 'map-settings' });
  const art = h('div', { class: 'map-instrument' });
  let sample = O.clone(phrase), timer, curve, changed = false;
  /** what has been changed in it, in order: library.hear makes the same of the library's own */ const settings = [];
  const S = () => sample, get = path => O.get(sample, path);
  const key = path => 'preview.' + path.join('.');
  const set = (path, value) => edit([O.set(path, value)]);
  const K = (label, path, o = {}) => controls.control({
    id: key(path), label, k: path.at(-1), color, value: get(path) ?? o.def ?? 0,
    set: value => set(path, value), ...o
  });
  const G = root.S88DawSettings({ nice, edit, K, S, paint() {} });

  function effectControls() {
    const path = send ? ['buses', 0, 'inserts', 0] : first.concat('inserts', 0);
    const unit = get(path), type = unit.type;
    const lab=M.LABS?.[type] || (type==='LOOPLAB' && root.S88FxFace.sheetOf(unit,sample).lab);
    const param = (/** @type {number|'div'} */ k) => [...path,...(k === 'div' ? [k] : ['p', k])];
    curve = root.S88FxPictures.view({
      id: 'preview.' + e.id, song: S, get: () => get(path), nice, color,
      knob: k => key(param(k)), put: (k, v) => set(param(k), v)
    });
    box.append(curve);
    function field(q, /** @type {number} */ j) {
      if (!q || !M.insertUses(unit, q.id)) return;
      const at = param(j), label = nice(q.label);
      const { min = 0, max = 100, def = 50, list } = q;
      const part=lab?root.S88Labs.partAt(lab,j):-1;
      if (!list) return K(label, at, { min, max, def, mid: min < 0, part });
      const pick = G.pick(label, list, (get(at) ?? def) - min, i => set(at, min + i));
      const select = pick.querySelector('select');
      if(part>=0) root.S88Plain.tint(select,part);
      select.dataset.k = key(at);
      select.sees = v => { select.selectedIndex = v - min; };
      return pick;
    }
    const knobs = root.S88D.insertParams(unit, sample).map((q, i) => field(q, i));
    knobs.push(send ? K(msg('daw-level'), ['buses', 0, 'level'], { def: 60 })
      : K(msg('daw-amount'), path.concat('mix'), { def: 100 }));
    return G.group(nice(type), knobs);
  }

  function pad(name, i) {
    const at = first.concat('kit', i);
    return G.group(name, [
      K(window.S88Settings.patchLabel('level'), at.concat('level'), { max: 127, def: 90 }),
      K(window.S88Settings.patchLabel('note'), at.concat('note'), { min: 12, max: 84, format: M.noteName }),
      K(window.S88Settings.patchLabel('cut'), at.concat('cut'), { max: 127, def: 110 })
    ]);
  }

  // Keep a layer in reach even when its level is turned down to zero.
  const layers = p => M.layers(p).flatMap((op, i) => op.type !== 'OFF' && op.level > 0 ? [i] : []);
  const live = !effect && !kit && layers(tr.patch);
  function droneControls() {
    const hosts = root.S88Hosts;
    const params = hosts.params(sample, 0);
    const group = (title, keys) => G.group(title, keys.map(k => {
      const q = params.find(p => p.key === k);
      return q && controls.control({
        ...q, id: key(['host', k]), k, label: nice(q.name), color,
        set: v => edit(hosts.setOps(sample, 0, k, v).ops)
      });
    }));
    return [
      group(e.name, ['level', 'weight', 'feed', 'drive', 'space']),
      ...[1, 2, 3, 4].map(index => group(msg('drone-lab-voice-number', { index }),
        ['level', 'ratio', 'fine', 'pan', 'noise', 'color'].map(k => 'v' + index + '.' + k)))
    ].filter(Boolean);
  }

  function soundControls() {
    if (tr.host) return droneControls();
    if (kit) return g.padsOf(tr).map(pad);
    const shape = G.OPF.fields.env;
    return [
      ...live.filter(() => !tr.patch.instrument).flatMap(i => {
        const at = patch.concat('ops', i);
        const name = root.S88SynthIcons.ofOp(get(at)).name;
        return [...G.layer(at, color, i), ...G.every(at.concat('env'), shape, color,
          msg('library-layer-shape', { name, index: i + 1 }))];
      }),
      ...G.filters(patch, color),
      ...G.every(patch, G.PF, color, msg('daw-colour'), {
        only: G.COL, lists: { rate: M.DAC_RATES }
      }),
      ...G.every(patch, G.PF, color, msg('daw-how-it-plays'), {
        only: ['glide', 'glideMode', 'priority', 'voices', 'accent', 'level', 'gain']
      })
    ].filter(Boolean);
  }
  function draw() {
    if (effect || tr.host) return;
    const track = sample.tracks[0];
    const patches = kit ? track.kit : [track.patch];
    const models = patches.flatMap((p, k) => (kit ? layers(tr.kit[k]) : live)
      .map(i => instrument(M.layers(p)[i], p, pictures))).filter(Boolean);
    if (!models.length) models.push(pictures.wavePic({ patch: patches[0] }, color));
    art.replaceChildren(...models);
  }
  if (effect) panels.append(effectControls());
  else {
    draw();
    if (!tr.host) box.append(art);
    panels.append(...soundControls());
    // Lists and switches can change which settings apply. Keep the hand
    // and the keyboard on the same setting when rebuilding its neighbours.
    function refresh(target) {
      const selector = 'select,button,input';
      const i = [...panels.querySelectorAll(selector)].indexOf(target);
      if (i < 0) return;
      panels.replaceChildren(...soundControls());
      panels.querySelectorAll(selector)[i]?.focus({ preventScroll: true });
    }
    panels.onchange = event => refresh(event.target);
    panels.onclick = event => refresh(event.target.closest('button'));
  }
  box.append(panels);
  function hear() {
    clearTimeout(timer);
    if (box.isConnected) root.S88C.exec('library.hear', { id: e.id, settings });
  }
  return {
    hear, stop() { clearTimeout(timer); },
    close() { clearTimeout(timer); curve?.close(); },
    change(ops) {
      if (!ops.length || ops.some(op => root.S88Schema.checkOp(sample, op).length)) return;
      sample = O.applyAll(sample, ops);
      for (const op of ops) {
        const last = settings.at(-1);
        // (a knob on its way says only where it is now)
        if (last?.op === 'set' && op.op === 'set' && String(last.path) === String(op.path)) settings.pop();
        settings.push(op);
      }
      changed = true;
      draw();
      clearTimeout(timer);
      timer = setTimeout(hear, 100);
    },
    get changed() { return changed; },
    put: (t, add) => put(e, sample, t, add)
  };
}

const HIT = /\b(kick|snare|clap|hat|tom|rim(shot)?|ride|crash|cymbal|conga|cowbell|shaker)s?\b/i;
/** one drum by itself, whose place is a pad of the kit */
const single = entry => !!entry && (!!entry.hit
  || entry.item?.kind === 'recordings' && HIT.test(entry.name));

/** The track a thing goes on: the one in front if it fits. If not, one with nothing written yet, before the sound of a line is changed */
function target(entry, tracks, selected) {
  const kind = entry?.item?.kind, drum = single(entry), group = entry?.item?.group;
  // (patterns that write notes of a scale, and those that write a beat)
  const written = kind === 'mangles' && /^(Drums|Chords|Acid|Harmony)$/.test(group);
  if (entry?.shelf !== 'sounds' && !parts.has(kind) && !written && !drum) return selected;
  const kit = kind === 'kits' || entry.kept?.kit || drum || written && group === 'Drums';
  const fits = tr => tr && (kit ? tr.mode === 3 : tr.mode < 3);
  if (fits(tracks[selected])) return selected;
  const empty = tracks.findIndex(tr => fits(tr) && !tr.patterns?.some(p => p.notes.length || p.mangles?.length));
  const first = tracks.findIndex(fits);
  return !kit && empty >= 0 ? empty : first < 0 && drum ? selected : first;
}

// Only a deliberate press may replace the song. A failed save or a trip
// elsewhere while it is being saved cancels the open.
async function perform(pair, use, page) {
  const { cmd, args } = use ? pair.use : pair.press;
  if (pair.keep) {
    if (await page.keep() === false || !page.active()) return false;
  }
  return page.exec(cmd, args, { confirmed: !!pair.keep });
}

const api = {
  arrangement, genre, script, target, single, HIT, perform, editable, adjust, editor, put, instrument
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88LibraryPreview = api;
})(globalThis);
