// The Film Lab and the Glitch Lab, as the labs' store has them (lab-store.js). Both work on two strips, a and b, and print 64 frames.
// A strip's source is a scene of the film ("1", "2", ...), a print already in the film (the clip's id), or "black" or "clear" leader.
// filmLab: the strips are loops of their own lengths, slipped, exposed and laid over each other; marks are drawn on their frames by
// hand (384 by 216). glitchLab: strip a is damaged, or wiped into b by the damage.
// print: the print these settings were read from, whose own scene is then drawn as it was before it. The drawing and the page are
// ui/optical-labs.js, the commands ui/os/app/lab-optical.js.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, Takes = root.S88LabTakes; if (!Store || !Takes) return;
const FAULTS = ['ROW TEAR', 'BLOCK HOLD', 'SIGNAL SMEAR'], BLENDS = { 'DOUBLE EXPOSURE': 'screen', CONTACT: 'multiply', DIFFERENCE: 'difference', 'ADD LIGHT': 'lighter' }, TOOLS = ['SCRATCH', 'INK', 'CARMINE', 'PUNCH'], SILENT = 'PROJECTOR ONLY', MARKS = 400;
const num = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d), strip = (/** @type {any} */ k) => ['a', 'b'].indexOf(String(k == null ? 'a' : k).toLowerCase());
const dial = (/** @type {(string | number)[]} */ path, /** @type {string} */ name, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def, unit = '', step = 1) => ({ path, name, lo, hi, step, int: step === 1, def, show: (/** @type {number} */ v) => v + unit });
/** what both have */
const common = (/** @type {any} */ s, /** @type {string} */ k) => (k === 'fps' ? dial(['fps'], 'PROJECTOR', 1, 24, 12, ' fps') : k === 'to' ? dial(['to'], 'PRINT TO SCENE', 1, 512, 1)
  : k === 'soundtrack' && Takes.list.length ? { path: ['soundtrack'], name: 'SOUNDTRACK', names: [SILENT, ...Takes.list.map((/** @type {any} */ t) => t.name)] } : null);
const film = (/** @type {any} */ s, /** @type {string} */ k) => {
  const m = /^([ab])\.(length|shift|exposure|x)$/.exec(k); if (m) { const j = strip(m[1]), at = ['layers', j, m[2]], n = 'STRIP ' + m[1].toUpperCase() + ' '; return m[2] === 'length' ? dial(at, n + 'FRAMES', 1, 64, 16 - j) : m[2] === 'shift' ? dial(at, n + 'SLIP', -16, 16, 0) : m[2] === 'exposure' ? dial(at, n + 'EXPOSURE', 0, 100, j ? 55 : 100, '%') : dial(at, n + 'REGISTRATION', -28, 28, 0); }
  return k === 'weave' ? dial(['weave'], 'GATE WEAVE', 0, 8, 2) : k === 'blend' ? { path: ['blend'], name: 'PRINT THROUGH', names: Object.keys(BLENDS), values: Object.values(BLENDS) } : common(s, k);
};
const glitch = (/** @type {any} */ s, /** @type {string} */ k) => (k === 'mode' ? { path: ['mode'], name: 'PROCESSOR', names: FAULTS } : k === 'way' ? { path: ['wipe'], name: 'MODE', names: ['WIPE A INTO B', 'DAMAGE A'], values: [1, 0] } : k === 'depth' ? dial(['depth'], 'DAMAGE', 0, 100, 80, '%') : k === 'beats' ? dial(['beats'], 'WIPE BEATS', 0.25, 8, 2, '', 0.25) : common(s, k));
const ALL = ['fps', 'to'], keys = (/** @type {string[]} */ l) => () => (Takes.list.length ? [...l, 'soundtrack'] : l);
const KEYS = { filmLab: ['a', 'b'].flatMap(q => ['length', 'shift', 'exposure', 'x'].map(k => q + '.' + k)).concat('weave', 'blend', ALL), glitchLab: ['mode', 'way', 'depth', 'beats', ...ALL] };
const point = (/** @type {any} */ p) => Array.isArray(p) && p.length > 1 && isFinite(p[0]) && isFinite(p[1]);
const mark = (/** @type {any} */ m) => (m && TOOLS.includes(m.tool) && Array.isArray(m.points) && m.points.some(point) ? { frame: Math.round(num(m.frame, 0, 63, 0)), tool: m.tool, width: num(m.width, 1, 64, 3), points: m.points.filter(point).map((/** @type {any} */ p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) } : null);
const read = (/** @type {boolean} */ isFilm) => (/** @type {any} */ o) => {
  o = o || {}; const l = Array.isArray(o.layers) ? o.layers : [];
  const layers = [0, 1].map(j => { const q = l[j] || {}, source = typeof q.source === 'string' && q.source ? q.source : String(j + 1); return isFilm ? { source, length: Math.round(num(q.length, 1, 64, 16 - j)), shift: Math.round(num(q.shift, -16, 16, 0)), exposure: num(q.exposure, 0, 100, j ? 55 : 100), x: num(q.x, -28, 28, 0), marks: (Array.isArray(q.marks) ? q.marks : []).map(mark).filter(Boolean).slice(0, MARKS) } : { source }; });
  const both = { layers, fps: Math.round(num(o.fps, 1, 24, 12)), to: Math.round(num(o.to, 1, 512, 1)), soundtrack: typeof o.soundtrack === 'string' ? o.soundtrack : SILENT, print: typeof o.print === 'string' ? o.print : '' };
  return isFilm ? { ...both, weave: num(o.weave, 0, 8, 2), blend: Object.values(BLENDS).includes(o.blend) ? o.blend : 'screen' } : { ...both, mode: FAULTS.includes(o.mode) ? o.mode : FAULTS[0], depth: num(o.depth, 0, 100, 80), wipe: o.wipe === undefined ? 1 : o.wipe ? 1 : 0, beats: num(o.beats, 0.25, 8, 2) };
};
/** @type {Record<string, (s: any, a: any, env: any) => any>} */
const both = {
  source: (s, a) => { const j = strip(a.strip); if (j < 0) return 'A strip is a or b'; if (a.value == null || a.value === '') return S88L10n.t('ui-lab-optical-say-which-scene-or-black-or-notice'); s.layers[j].source = String(a.value); },
};
/** @type {Record<string, (s: any, a: any, env: any) => any>} */
const drawn = {
  mark: (s, a) => { const j = strip(a.strip), tool = String(a.tool || 'SCRATCH').toUpperCase(), w = a.width == null ? 3 : a.width; if (j < 0) return 'A strip is a or b'; if (!TOOLS.includes(tool)) return 'A tool is ' + TOOLS.join(', '); const l = s.layers[j]; if (l.marks.length >= MARKS) return S88L10n.t('ui-lab-optical-that-strip-is-full-of-marks-notice'); const m = mark({ frame: (a.frame || 1) - 1, tool, width: tool === 'PUNCH' ? w * 4 : w, points: a.points }); if (!m) return 'A mark goes through points, each [across, down], in 384 by 216'; if (m.frame >= l.length) return S88L10n.t('ui-lab-optical-that-strip-has-length-frames-notice', { length: String(l.length) }); if (tool === 'PUNCH') m.points.length = 1; l.marks.push(m); },
  unmark: (s, a) => { const j = strip(a.strip); if (j < 0) return 'A strip is a or b'; if (!s.layers[j].marks.length) return S88L10n.t('ui-lab-optical-there-is-no-mark-on-that-notice'); s.layers[j].marks.pop(); },
};
const rest = (/** @type {any} */ was, /** @type {any} */ is) => ['a', 'b'].flatMap((k, j) => (was.layers[j].source === is.layers[j].source ? [] : [['source', { strip: k, value: is.layers[j].source }]]));
Store.define({ id: 'filmLab', title: S88L10n.t('ui-lab-optical-film-lab-title'), fresh: () => read(true)(null), read: read(true), setting: film, keys: keys(KEYS.filmLab), acts: { ...both, ...drawn }, rest });
Store.define({ id: 'glitchLab', title: S88L10n.t('ui-lab-optical-glitch-lab-title'), fresh: () => read(false)(null), read: read(false), setting: glitch, keys: keys(KEYS.glitchLab), acts: both, rest });
root.S88OpticalLab = { FAULTS, BLENDS, TOOLS, SILENT };
})(typeof window !== 'undefined' ? window : globalThis);
