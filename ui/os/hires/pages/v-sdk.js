// STELLATE 88 Studio UI SDK renderer (ui/os/hires/pages/v-sdk.js):
// Composes real Stellate musical UI components (note_editor, fifths, chord_editor, chord_lane,
// chord_voices, rack, knobs, mixer, keyboard, xy_pad, video, actions, text) inside declarative
// SPL layout trees (split_h, split_v, panel, tabs) on HI-RES (PIXEL & MODERN) and Mobile LO-RES.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88, Host = window.S88Host;
const VA = /** @type {any} */ (V), AA = /** @type {any} */ (A), clamp = Host.clamp;

const tCol = (/** @type {number} */ t) => G.TRACK[((t | 0) % 8 + 8) % 8];
const isCol = (/** @type {unknown} */ c) => typeof c === 'string' && !!(/** @type {any} */ (G.C))[c];

/** Ensure progression p exists and has at least one selected chord @param {number} p */
function ensureProg(p) {
  if (!M.song.progs || !M.song.progs.length) {
    if (AA.playState) AA.playState.ensureChords();
  }
  const idx = clamp(p | 0, 0, Math.max(0, (M.song.progs || []).length - 1));
  const pr = M.song.progs && M.song.progs[idx];
  if (pr && pr.chords && pr.chords.length && (U.chords.sel < 0 || U.chords.sel >= pr.chords.length)) {
    U.chords.sel = 0;
  }
  return idx;
}

/** @type {Record<string, { draw: (r: Rect, props: any, ctx: { id: string, pfx: string }) => void, loRows?: (props: any, ctx: { id: string, pfx: string }) => any[] }>} */
const components = {};

/** Register a reusable musical UI component in V.SDK @param {string} kind @param {any} def */
function register(kind, def) { components[kind] = def; }

// ======================================================================= 1. NOTE EDITOR
register('note_editor', {
  draw(r, props, ctx) {
    if (typeof VA.noteEditor === 'function') {
      VA.noteEditor(r, { view: props.view || 'auto', toolbar: props.toolbar !== false, trackPick: props.trackPick !== false, idPrefix: ctx.pfx });
    }
  },
  loRows(props) {
    const tr = M.song.tracks[U.track] || M.song.tracks[0];
    return [
      { head: 'NOTE EDITOR · ' + (tr ? tr.name : 'TRACK') },
      { row: [{ btn: { cmd: 'lo.tab', args: { tab: 'notes' }, label: 'OPEN NOTES', icon: 'pPattern', primary: true } },
        { btn: { cmd: 'pattern.clear', args: {}, label: 'CLEAR', icon: 'del' } }] },
    ];
  },
});

// ======================================================================= 2. CIRCLE OF FIFTHS
register('fifths', {
  draw(r, props) {
    const p = ensureProg(props.prog | 0);
    const sz = Math.min(r.w, r.h);
    const box = { x: r.x + Math.floor((r.w - sz) / 2), y: r.y + Math.floor((r.h - sz) / 2), w: sz, h: sz };
    if (!props.compact && sz >= 165 && typeof V.chordMap === 'function') V.chordMap(box, p);
    else if (typeof V.fifths === 'function') V.fifths(r, sz < 150);
  },
  loRows(props) {
    const p = ensureProg(props.prog | 0), pr = M.song.progs[p];
    const names = pr && pr.chords ? pr.chords.map(c => window.S88Chords.name(c, M.song)).join('  ') : '—';
    return [
      { head: 'CIRCLE OF FIFTHS' },
      { text: names, col: 'ink' },
      { row: ['P', 'L', 'R'].map(mv => ({ btn: { cmd: 'chord.walk', args: { p, i: Math.max(0, U.chords.sel | 0), move: mv }, label: mv, icon: null } })) },
    ];
  },
});

// ======================================================================= 3. CHORD EDITOR
register('chord_editor', {
  draw(r, props, ctx) {
    ensureProg(props.prog | 0);
    if (typeof V.chordEditor === 'function' && r.w >= 140) {
      V.chordEditor(r.x + 2, r.y + 2, r.w - 4);
    } else {
      K.elide(ctx.pfx + '.ce', r.x + 4, r.y + 10, r.w - 8, 'CHORD EDITOR', 'g6', 'small');
    }
  },
  loRows() {
    return [{ btn: { cmd: 'lo.card', args: { card: 'chords' }, label: 'EDIT CHORDS', icon: 'chord' } }];
  },
});

// ======================================================================= 4. CHORD LANE
register('chord_lane', {
  draw(r, props, ctx) {
    const p = ensureProg(props.prog | 0), pr = M.song.progs[p], chs = (pr && pr.chords) || [], H = window.S88Chords;
    const addW = r.w >= 160 ? 56 : 0, rowW = Math.max(40, r.w - addW - (addW ? 6 : 0)), bh = Math.min(24, r.h);
    const n = Math.max(1, chs.length), cw = Math.floor((rowW - (n - 1) * 3) / n);
    chs.forEach((ch, i) => {
      const bx = r.x + i * (cw + 3), sel = (U.chords.sel | 0) === i;
      K.button(ctx.pfx + '.cl' + i, bx, r.y, cw, bh, {
        cmd: 'chord.select', args: { p, i }, label: G.fit(H.name(ch, M.song), cw - 6, 'small'), icon: null, on: sel, col: 'amber', ink: 'ink', font: 'small',
      });
    });
    if (addW) K.button(ctx.pfx + '.clAdd', r.x + rowW + 6, r.y, addW, bh, { cmd: 'chord.add', args: { p }, label: '+ CHORD', icon: null, font: 'small' });
  },
  loRows(props) {
    const p = ensureProg(props.prog | 0), pr = M.song.progs[p], chs = (pr && pr.chords) || [], H = window.S88Chords;
    return [
      { head: 'CHORD PROGRESSION' },
      { row: chs.slice(0, 4).map((ch, i) => ({ btn: { cmd: 'chord.select', args: { p, i }, label: H.name(ch, M.song), icon: null, on: (U.chords.sel | 0) === i, col: 'amber', ink: 'ink' } })) },
      { btn: { cmd: 'chord.add', args: { p }, label: 'ADD CHORD', icon: 'plus' } },
    ];
  },
});

// ======================================================================= 5. CHORD VOICES
register('chord_voices', {
  draw(r, props) {
    const p = ensureProg(props.prog | 0);
    if (typeof V.chordVoices === 'function') V.chordVoices(r, p);
  },
  loRows() {
    return [{ btn: { cmd: 'lo.card', args: { card: 'chords' }, label: 'CHORD VOICES', icon: 'chord' } }];
  },
});

// ======================================================================= 6. MODULAR SYNTH RACK
register('rack', {
  draw(r, props, ctx) {
    const g = A.roomRack && A.roomRack();
    if (g && typeof V.rackView === 'function') {
      V.rackView(g, r.x, r.y, r.w, r.h, { big: true, tool: 'VOICE', key: 'sdk:' + ctx.id });
    } else {
      G.fill(r.x, r.y, r.w, r.h, G.look === 'smooth' ? 'mWell' : 'well');
      K.elide(ctx.pfx + '.nr', r.x + 8, r.y + r.h / 2, r.w - 16, 'NO MODULAR RACK ON THIS TRACK (USE A SETUP SCRIPT OR DESIGN)', 'g8', 'small', 'center');
    }
  },
  loRows() {
    return [{ btn: { cmd: 'lo.card', args: { card: 'sound' }, label: 'EDIT SOUND', icon: 'pSound' } }];
  },
});

// ======================================================================= 7. MACRO KNOBS / SLIDERS
register('knobs', {
  draw(r, props, ctx) {
    const items = Array.isArray(props.items) ? props.items : [];
    if (!items.length) return;
    let yy = r.y;
    for (let i = 0; i < items.length; ++i) {
      if (yy + K.H > r.y + r.h) break;
      const it = items[i], info = AA.sdk.paramGet(it);
      const col = isCol(it.color) ? /** @type {Colour} */ (it.color) : 'amber';
      K.bar(ctx.pfx + '.k' + i, r.x, yy, r.w, K.H, {
        cmd: it.module ? 'design.param' : 'track.level',
        label: info.label,
        col,
        min: 0, max: 100, def: 50,
        get: () => Math.round(AA.sdk.paramGet(it).value * 100),
        set: (/** @type {number} */ v) => AA.sdk.paramSet(it, v / 100, ctx.pfx + '.k' + i),
        fmt: () => AA.sdk.paramGet(it).display,
        tip: 'Drag to adjust ' + info.label,
      });
      yy += K.ROW;
    }
  },
  loRows(props) {
    const items = Array.isArray(props.items) ? props.items : [];
    return items.map((/** @type {any} */ it, i) => {
      const info = AA.sdk.paramGet(it);
      return {
        draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
          V.lo && V.lo.bar('lo.sdk.k' + i, x, y, w, h, {
            cmd: it.module ? 'design.param' : 'track.level',
            min: 0, max: 100, def: 50, step: 1,
            get: () => Math.round(AA.sdk.paramGet(it).value * 100),
            set: (/** @type {number} */ v) => AA.sdk.paramSet(it, v / 100),
            fmt: () => AA.sdk.paramGet(it).display,
            tip: 'Adjust ' + info.label,
          }, info.label, 'amber'),
      };
    });
  },
});

// ======================================================================= 8. MULTI-TRACK MIXER
register('mixer', {
  draw(r, props, ctx) {
    const list = Array.isArray(props.tracks) && props.tracks.length ? props.tracks : M.song.tracks.slice(0, 6).map((_, i) => i);
    const n = Math.min(8, list.length);
    if (!n) return;
    let yy = r.y;
    for (let idx = 0; idx < n; ++idx) {
      if (yy + K.H > r.y + r.h) break;
      const t = clamp(list[idx] | 0, 0, M.song.tracks.length - 1), tr = M.song.tracks[t];
      if (!tr) continue;
      const muteW = 38, panW = r.w >= 210 ? 54 : 0, barW = Math.max(40, r.w - muteW - panW - (panW ? 8 : 4));
      K.bar(ctx.pfx + '.ml' + t, r.x, yy, barW, K.H, {
        cmd: 'track.level', args: { t }, label: tr.name.slice(0, 8), col: tr.mute ? 'g5' : tCol(t),
        min: 0, max: 100, def: 80,
        get: () => +(tr.level == null ? 80 : tr.level),
        set: (/** @type {number} */ v) => C.exec('track.level', { t, value: Math.round(v) }, { merge: ctx.pfx + '.ml' + t }),
        fmt: (/** @type {number} */ v) => Math.round(v) + '',
      });
      if (panW) {
        K.bar(ctx.pfx + '.mp' + t, r.x + barW + 4, yy, panW, K.H, {
          cmd: 'track.pan', args: { t }, label: 'P', col: 'amber', min: -100, max: 100, def: 0,
          get: () => +(tr.pan || 0),
          set: (/** @type {number} */ v) => C.exec('track.pan', { t, value: Math.round(v) }, { merge: ctx.pfx + '.mp' + t }),
          fmt: (/** @type {number} */ v) => v === 0 ? 'C' : (v < 0 ? 'L' : 'R') + Math.abs(Math.round(v)),
        });
      }
      K.button(ctx.pfx + '.mm' + t, r.x + r.w - muteW, yy, muteW, K.H, {
        cmd: 'track.mute', args: { t }, label: tr.mute ? 'MUTE' : 'ON', icon: null, on: !tr.mute, col: tr.mute ? 'rec' : 'play', font: 'small',
      });
      yy += K.ROW;
    }
  },
  loRows(props) {
    const list = Array.isArray(props.tracks) && props.tracks.length ? props.tracks : M.song.tracks.slice(0, 4).map((_, i) => i);
    return [{ head: 'MIXER' }].concat(list.map((/** @type {number} */ ti) => {
      const t = clamp(ti | 0, 0, M.song.tracks.length - 1), tr = M.song.tracks[t];
      if (!tr) return null;
      return {
        row: [
          { draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
            V.lo && V.lo.bar('lo.sdk.m' + t, x, y, w, h, {
              cmd: 'track.level', args: { t }, min: 0, max: 100, def: 80, step: 2,
              get: () => +(tr.level == null ? 80 : tr.level),
              set: (/** @type {number} */ v) => C.exec('track.level', { t, value: Math.round(v) }),
            }, tr.name.slice(0, 8), tr.mute ? 'g5' : 'amber') },
          { w: 54, btn: { cmd: 'track.mute', args: { t }, label: tr.mute ? 'OFF' : 'ON', icon: null, on: !tr.mute, col: tr.mute ? 'rec' : 'play' } },
        ],
      };
    }).filter(Boolean));
  },
});

// ======================================================================= 9. PLAYABLE SCALE KEYBOARD
register('keyboard', {
  draw(r, props, ctx) {
    const t = props.track != null ? clamp(props.track | 0, 0, M.song.tracks.length - 1) : (U.track | 0);
    const oct = props.oct != null ? (props.oct | 0) : 4;
    const count = clamp((props.keys | 0) || 8, 4, 16);
    const H = window.S88Chords, st = AA.sdk.state, lit = Host.now() - st.lastKeyAt < 260;
    K.Canvas(ctx.pfx + '.kbcv', r.x, r.y, r.w, r.h, {
      bg: G.look === 'smooth' ? 'mWell' : 'well',
      draw: inner => {
        const kw = inner.w / count;
        for (let i = 0; i < count; ++i) {
          const kx = Math.round(inner.x + i * kw), cw = Math.round(inner.x + (i + 1) * kw) - kx;
          const midi = AA.sdk.scaleMidi(i, oct), root = i % 7 === 0, on = lit && st.lastKey === midi;
          G.rfill(kx + 1, inner.y + 2, Math.max(4, cw - 2), inner.h - 4, G.look === 'smooth' ? 4 : 0, on ? 'white' : root ? 'amber' : (G.look === 'smooth' ? 'mCard' : 'g3'));
          G.rframe(kx + 1, inner.y + 2, Math.max(4, cw - 2), inner.h - 4, G.look === 'smooth' ? 4 : 0, tCol(t));
          K.elide(ctx.pfx + '.k' + i, kx + 2, inner.y + inner.h / 2, Math.max(4, cw - 4), H.noteName(midi, M.song), on || root ? 'black' : 'white', 'small', 'center');
        }
        const hitAt = (/** @type {number} */ mx, /** @type {number} */ my) => {
          const i = clamp(Math.floor((mx - inner.x) / kw), 0, count - 1);
          const vel = clamp(Math.round(52 + ((my - inner.y) / Math.max(1, inner.h)) * 75), 40, 127);
          AA.sdk.playNote(t, AA.sdk.scaleMidi(i, oct), vel, 280);
        };
        K.region(inner.x, inner.y, inner.w, inner.h, {
          id: ctx.pfx + '.kb', cursor: 'finger', cmd: 'keys.play', args: { n: AA.sdk.scaleMidi(0, oct), tap: true },
          tip: 'Click or drag to play ' + ((M.song.tracks[t] || {}).name || 'track') + ' in key',
          down: hitAt,
          move: (mx, my) => { const i = clamp(Math.floor((mx - inner.x) / kw), 0, count - 1); if (K.drag && AA.sdk.scaleMidi(i, oct) !== st.lastKey) hitAt(mx, my); },
        });
      },
    });
  },
  loRows(props) {
    const t = props.track != null ? clamp(props.track | 0, 0, M.song.tracks.length - 1) : (U.track | 0);
    const oct = props.oct != null ? (props.oct | 0) : 4, H = window.S88Chords;
    return [{ head: 'SCALE KEYBOARD' }, {
      h: 52,
      draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
        G.fill(x, y, w, h, 'ink');
        const cw = w / 8;
        for (let i = 0; i < 8; ++i) {
          const kx = Math.round(x + i * cw), kw = Math.round(x + (i + 1) * cw) - kx, midi = AA.sdk.scaleMidi(i, oct);
          G.fill(kx + 1, y + 2, Math.max(2, kw - 2), h - 4, i % 7 === 0 ? 'amber' : 'g3');
          K.elide('lo.sdk.kb' + i, kx, y + h / 2, kw, H.noteName(midi, M.song), i % 7 === 0 ? 'black' : 'white', 'small', 'center');
        }
        K.region(x, y, w, h, { id: 'lo.sdk.kbr', cursor: 'finger', cmd: 'keys.play', args: { n: AA.sdk.scaleMidi(0, oct), tap: true }, tip: 'Tap to play in key',
          down: mx => { const i = clamp(Math.floor((mx - x) / cw), 0, 7); AA.sdk.playNote(t, AA.sdk.scaleMidi(i, oct), 104, 260); } });
      },
    }];
  },
});

// ======================================================================= 10. 2D XY EXPRESSION PAD
register('xy_pad', {
  draw(r, props, ctx) {
    const key = ctx.pfx + '.xy';
    const xInfo = AA.sdk.paramGet(props.x), yInfo = AA.sdk.paramGet(props.y);
    const mem = AA.sdk.state.xy[key] = AA.sdk.state.xy[key] || { x: xInfo.value, y: yInfo.value, trail: [] };
    mem.x = xInfo.value; mem.y = yInfo.value;
    K.Canvas(key + '.cv', r.x, r.y, r.w, r.h, {
      bg: G.look === 'smooth' ? 'mWell' : 'well',
      draw: inner => {
        const padB = 18, spanX = Math.max(1, inner.w - 16), spanY = Math.max(1, inner.h - 8 - padB);
        const gridCol = G.look === 'smooth' ? 'mBorder' : 'g3';
        G.line(inner.x + inner.w / 2, inner.y, inner.x + inner.w / 2, inner.y + inner.h - padB + 4, gridCol, 1);
        G.line(inner.x, inner.y + 8 + spanY / 2, inner.x + inner.w, inner.y + 8 + spanY / 2, gridCol, 1);
        const px = inner.x + 8 + mem.x * spanX;
        const py = inner.y + inner.h - padB - mem.y * spanY;
        for (let i = 1; i < mem.trail.length; ++i) {
          const a = mem.trail[i - 1], b = mem.trail[i];
          G.line(inner.x + 8 + a[0] * spanX, inner.y + inner.h - padB - a[1] * spanY,
            inner.x + 8 + b[0] * spanX, inner.y + inner.h - padB - b[1] * spanY, 'amber', 1);
        }
        G.ring(px, py, 9, 'amber', 2);
        G.disc(px, py, 4, 'white');
        K.elide(key + '.lx', inner.x + 6, inner.y + inner.h - 7, inner.w - 12, xInfo.label + ' ' + xInfo.display + ' · ' + yInfo.label + ' ' + yInfo.display, 'g11', 'small');
        const setAt = (/** @type {number} */ mx, /** @type {number} */ my) => {
          const nx = clamp((mx - (inner.x + 8)) / spanX, 0, 1);
          const ny = clamp(1 - (my - (inner.y + 8)) / spanY, 0, 1);
          AA.sdk.paramSet(props.x, nx, key + '.x');
          AA.sdk.paramSet(props.y, ny, key + '.y');
          mem.trail.push([nx, ny]);
          if (mem.trail.length > 18) mem.trail.shift();
        };
        K.region(inner.x, inner.y, inner.w, inner.h, {
          id: key, cursor: 'cross', cmd: 'track.level', tip: 'Drag XY pad: ' + xInfo.label + ' (X) and ' + yInfo.label + ' (Y)',
          down: setAt, move: setAt,
        });
      },
    });
  },
  loRows(props) {
    const xInfo = AA.sdk.paramGet(props.x), yInfo = AA.sdk.paramGet(props.y);
    return [
      { head: 'XY PAD · ' + xInfo.label + ' / ' + yInfo.label },
      { row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
        V.lo && V.lo.bar('lo.sdk.xy.x', x, y, w, h, {
          cmd: 'track.level', min: 0, max: 100, def: 50, step: 2,
          get: () => Math.round(AA.sdk.paramGet(props.x).value * 100),
          set: (/** @type {number} */ v) => AA.sdk.paramSet(props.x, v / 100),
        }, xInfo.label, 'amber') }] },
      { row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
        V.lo && V.lo.bar('lo.sdk.xy.y', x, y, w, h, {
          cmd: 'track.level', min: 0, max: 100, def: 50, step: 2,
          get: () => Math.round(AA.sdk.paramGet(props.y).value * 100),
          set: (/** @type {number} */ v) => AA.sdk.paramSet(props.y, v / 100),
        }, yInfo.label, 'play') }] },
    ];
  },
});

// ======================================================================= 11. LIVE VIDEO MONITOR
register('video', {
  draw(r, props, ctx) {
    const vid = A.vid;
    G.fill(r.x, r.y, r.w, r.h, 'black');
    if (vid) {
      if (!vid.ready() && vid.state !== 'NONE') vid.load();
      vid.pump(K.now());
      const cv = vid.canvas && vid.canvas();
      if (cv) {
        const pw = Math.min(r.w, Math.round(r.h * vid.W / vid.H)), ph = Math.round(pw * vid.H / vid.W);
        G.image(cv, r.x + Math.floor((r.w - pw) / 2), r.y + Math.floor((r.h - ph) / 2), pw, ph);
      }
    }
    K.region(r.x, r.y, r.w, r.h, { id: ctx.pfx + '.vid', cmd: 'go.vid', cursor: 'finger', tip: 'Live VSE-88 video preview. Click to open VID', click: () => C.exec('go.vid') });
  },
  loRows() {
    return [{ btn: { cmd: 'lo.card', args: { card: 'vid' }, label: 'OPEN VIDEO', icon: 'pVid' } }];
  },
});

// ======================================================================= 12. ACTION BUTTON BAR
register('actions', {
  draw(r, props, ctx) {
    const items = Array.isArray(props.items) ? props.items : [];
    if (!items.length) return;
    const anyIcon = items.every((/** @type {any} */ it) => !!it.icon);
    const cols = K.cols(r.x, r.w, items.map(() => '1fr'), 4);
    items.forEach((/** @type {any} */ it, i) => {
      K.button(ctx.pfx + '.a' + i, cols[i][0], r.y, cols[i][1], K.H, {
        cmd: String(it.cmd || 'transport.loop'),
        args: it.args || {},
        label: String(it.label || 'ACTION'),
        icon: anyIcon ? it.icon : null,
        primary: !!it.primary,
        col: isCol(it.color) ? /** @type {Colour} */ (it.color) : undefined,
        font: 'small',
      });
    });
  },
  loRows(props) {
    const items = Array.isArray(props.items) ? props.items : [];
    if (!items.length) return [];
    return [{ row: items.map((/** @type {any} */ it) => ({ btn: { cmd: String(it.cmd || 'transport.loop'), args: it.args || {}, label: String(it.label || 'ACTION'), icon: it.icon || null, primary: !!it.primary } })) }];
  },
});

// ======================================================================= 13. LIVE TEXT BLOCK
register('text', {
  draw(r, props, ctx) {
    const lines = Array.isArray(props.lines) ? props.lines : [String(props.text || '')];
    let yy = r.y + 8;
    for (let i = 0; i < lines.length; ++i) {
      if (yy + 12 > r.y + r.h) break;
      const text = AA.sdk.resolveText(lines[i]);
      K.elide(ctx.pfx + '.t' + i, r.x + 4, yy, r.w - 8, text, i === 0 ? 'white' : 'g11', i === 0 ? 'ui' : 'small');
      yy += i === 0 ? 16 : 13;
    }
  },
  loRows(props) {
    const lines = Array.isArray(props.lines) ? props.lines : [String(props.text || '')];
    return lines.map((/** @type {unknown} */ l) => ({ text: AA.sdk.resolveText(l), col: 'ink' }));
  },
});

// ======================================================================= 14. MULTIUSER OST JAM BAR
register('jam_bar', {
  draw(r, props, ctx) {
    const jam = AA.jam, st = jam ? jam.state : { connected: false, room: 'STELLATE-1', status: 'OFFLINE' };
    const peers = jam ? jam.peersList() : [];
    const btns = st.connected
      ? [
          { cmd: 'jam.leave', args: {}, label: 'LEAVE', col: 'rec' },
          { cmd: 'jam.sync', args: {}, label: 'SYNC SONG' },
          { cmd: 'jam.syncPlay', args: {}, label: A.playing() ? 'SYNC STOP' : 'SYNC PLAY', col: 'amber' },
          { cmd: 'jam.offer', args: {}, label: 'P2P' },
          { cmd: 'studio.open', args: { name: 'jam' }, label: 'JAM ROOM' },
        ]
      : [
          { cmd: 'jam.join', args: {}, label: 'START JAM', col: 'plus' },
          { cmd: 'jam.offer', args: {}, label: 'P2P INVITE' },
          { cmd: 'jam.accept', args: {}, label: 'PASTE CODE' },
          { cmd: 'jam.join', args: { mode: 'relay' }, label: 'RELAY' },
        ];
    const statW = r.w >= 380 ? 132 : 0;
    const [statCol, btnCol] = statW ? K.cols(r.x, r.w, [statW, '1fr'], 4) : [null, [r.x, r.w]];
    if (statCol) {
      const cy = r.y + (K.H >> 1);
      const [dotCol, lblCol] = K.cols(statCol[0], statCol[1], [12, '1fr'], 2);
      G.disc(dotCol[0] + 6, cy, 4, st.connected ? 'plus' : 'g6');
      K.elide(ctx.pfx + '.jst', lblCol[0], cy, lblCol[1], st.connected ? st.room + ' · ' + (peers.length + 1) + ' LIVE' : 'OST JAM · OFFLINE', st.connected ? 'plus' : 'g11', 'small');
    }
    const cols = K.cols(btnCol[0], btnCol[1], btns.map(() => '1fr'), 4);
    btns.forEach((b, i) => {
      K.button(ctx.pfx + '.jb' + i, cols[i][0], r.y, cols[i][1], K.H, {
        cmd: b.cmd, args: b.args, label: b.label, icon: null, col: /** @type {Colour | undefined} */ (b.col), ink: b.col === 'amber' || b.col === 'plus' ? 'black' : undefined, font: 'small',
      });
    });
  },
  loRows() {
    const jam = AA.jam, st = jam ? jam.state : { connected: false, room: 'STELLATE-1', status: 'OFFLINE' };
    return [
      { head: 'OST JAM · ' + (st.connected ? st.room : 'OFFLINE') },
      { row: st.connected
        ? [{ btn: { cmd: 'jam.leave', args: {}, label: 'LEAVE', icon: 'stop', col: 'rec' } }, { btn: { cmd: 'jam.sync', args: {}, label: 'SYNC', icon: 'check' } }, { btn: { cmd: 'jam.syncPlay', args: {}, label: 'PLAY', icon: 'play', col: 'amber', ink: 'ink' } }]
        : [{ btn: { cmd: 'jam.join', args: {}, label: 'START JAM', icon: 'pBand', primary: true } }, { btn: { cmd: 'jam.offer', args: {}, label: 'P2P', icon: 'link' } }, { btn: { cmd: 'jam.join', args: { mode: 'relay' }, label: 'RELAY', icon: 'pBand' } }] },
    ];
  },
});

// ======================================================================= 15. OST SONG FORM / SECTION LAUNCHER
register('song_form', {
  draw(r, props, ctx) {
    const secs = M.song.sections || [], scenes = M.song.scenes || [], cur = U.arrange.at | 0;
    const addW = r.w >= 210 ? 52 : 0, rowW = Math.max(40, r.w - addW - (addW ? 4 : 0));
    const maxBtns = Math.max(1, Math.min(6, Math.floor(rowW / 46)));
    const shown = secs.slice(0, maxBtns);
    if (shown.length) {
      const cols = K.cols(r.x, rowW, shown.map(() => '1fr'), 3);
      shown.forEach((sec, k) => {
        const sc = scenes.find(q => q.id === sec.scene) || { name: 'SEC ' + (k + 1) };
        const lbl = G.fit(String(sc.name || ('S' + (k + 1))).slice(0, 9), Math.max(12, cols[k][1] - 8), 'small');
        K.button(ctx.pfx + '.sf' + k, cols[k][0], r.y, cols[k][1], K.H, {
          cmd: 'section.launch', args: { k }, label: lbl, icon: null, on: k === cur, col: 'amber', ink: 'ink', font: 'small',
        });
      });
    }
    if (addW) K.button(ctx.pfx + '.sfAdd', r.x + rowW + 4, r.y, addW, K.H, { cmd: 'section.add', args: {}, label: '+ SEC', icon: null, font: 'small' });
  },
  loRows() {
    const secs = M.song.sections || [], scenes = M.song.scenes || [];
    return [{ head: 'OST SECTIONS' },
      { row: secs.slice(0, 4).map((sec, k) => { const sc = scenes.find(q => q.id === sec.scene) || { name: 'S' + (k + 1) }; return { btn: { cmd: 'section.launch', args: { k }, label: String(sc.name).slice(0, 8), icon: null, on: (U.arrange.at | 0) === k, col: 'amber', ink: 'ink' } }; }) }];
  },
});

// ======================================================================= 16. SYNTH / VOICE CHIP FACEPLATE
register('synth_face', {
  draw(r, props, ctx) {
    const t = props.track != null ? clamp(props.track | 0, 0, M.song.tracks.length - 1) : (U.track | 0);
    const tr = M.song.tracks[t];
    if (!tr) return;
    let yy = r.y;
    const modes = ['POLY', 'MONO', 'DRUMS', 'AUDIO'], curMode = tr.mode === 4 ? 3 : tr.mode === 3 ? 2 : tr.mode === 1 ? 1 : 0;
    K.Segment(ctx.pfx + '.sm', r.x, yy, r.w, K.H, {
      items: modes.map((lab, v) => ({
        id: ctx.pfx + '.sm' + v, cmd: 'track.mode', args: { v }, label: lab, icon: null, on: curMode === v, col: 'amber', ink: 'ink',
        click: () => { if (U.track !== t && A.selectTrack) A.selectTrack(t); C.exec('track.mode', { v }); },
      })),
    });
    yy += K.ROW;
    const ops = (tr.patch && tr.patch.ops) || [];
    if (ops.length && yy + K.H <= r.y + r.h) {
      const kinds = ['SAW', 'PULSE', 'FM', 'PHYS', 'WAVE', 'NOISE'];
      const curK = String((ops[0] && ops[0].type) || 'SAW').toUpperCase();
      K.Segment(ctx.pfx + '.ok', r.x, yy, r.w, K.H, {
        items: kinds.map(k => {
          const isOn = curK.startsWith(k.slice(0, 3));
          return {
            id: ctx.pfx + '.ok.' + k, cmd: 'op.kind', args: { k: 0, type: k }, label: k, icon: null, on: isOn,
            col: isOn ? 'mB' : undefined, ink: isOn ? 'white' : undefined,
            click: () => { if (U.track !== t && A.selectTrack) A.selectTrack(t); C.exec('op.kind', { k: 0, type: k }); },
          };
        }),
      });
      yy += K.ROW;
    }
    const params = [
      { track: t, param: 'cutoff', label: 'CUTOFF', color: 'amber' },
      { track: t, param: 'res', label: 'RESONANCE', color: 'mO' },
      { track: t, param: 'drive', label: 'DRIVE', color: 'rec' },
    ];
    for (let i = 0; i < params.length && yy + K.H <= r.y + r.h; ++i) {
      const it = params[i], info = AA.sdk.paramGet(it);
      K.bar(ctx.pfx + '.sp' + i, r.x, yy, r.w, K.H, {
        cmd: 'filter.cutoff', label: info.label, col: /** @type {Colour} */ (it.color), min: 0, max: 100, def: 50,
        get: () => Math.round(AA.sdk.paramGet(it).value * 100),
        set: (/** @type {number} */ v) => AA.sdk.paramSet(it, v / 100, ctx.pfx + '.sp' + i),
        fmt: () => AA.sdk.paramGet(it).display,
      });
      yy += K.ROW;
    }
  },
  loRows(props) {
    const t = props.track != null ? clamp(props.track | 0, 0, M.song.tracks.length - 1) : (U.track | 0);
    return [
      { head: 'SYNTH & VOICE CHIP' },
      { row: [0, 1, 2, 3].map(v => ({ btn: { cmd: 'track.mode', args: { v }, col: 'amber', ink: 'ink' } })) },
      { btn: { cmd: 'lo.card', args: { card: 'sound' }, label: 'FULL SOUND EDITOR', icon: 'pSound' } },
    ];
  },
});

// ======================================================================= 17. CHIP TABLE / ARPEGGIATOR MACROS
register('chip_macros', {
  draw(r, props, ctx) {
    const t = props.track != null ? clamp(props.track | 0, 0, M.song.tracks.length - 1) : (U.track | 0);
    const tr = M.song.tracks[t], chip = tr && tr.patch && /** @type {any} */ (tr.patch).chip;
    let yy = r.y;
    if (!chip) {
      K.elide(ctx.pfx + '.cm0', r.x + 4, yy + 9, r.w - 8, '1988 CHIP TABLE ARPEGGIO & MACRO ENGINE', 'g11', 'small');
      yy += 20;
      if (yy + K.H <= r.y + r.h) {
        K.button(ctx.pfx + '.cmAdd', r.x, yy, r.w, K.H, {
          cmd: 'chip.add', args: {}, label: r.w >= 230 ? 'ENABLE CHIP TABLE ON TRACK' : 'ADD CHIP TABLE', icon: 'plus', primary: true,
          click: () => { if (U.track !== t && A.selectTrack) A.selectTrack(t); C.exec('chip.add', {}); },
        });
      }
      return;
    }
    const presets = [
      { label: 'ARP MAJ', mac: 0, v: [0, 4, 7, 12] },
      { label: 'ARP MIN', mac: 0, v: [0, 3, 7, 12] },
      { label: 'OCTAVE', mac: 0, v: [0, 12, 0, 12] },
      { label: 'DUTY', mac: 3, v: [0, 1, 2, 3] },
    ];
    const cols = K.cols(r.x, r.w, presets.map(() => '1fr'), 3);
    presets.forEach((pr, i) => {
      K.button(ctx.pfx + '.cp' + i, cols[i][0], yy, cols[i][1], K.H, {
        cmd: 'chip.set', args: { mac: pr.mac, v: pr.v, loop: 0 }, label: pr.label, icon: null, font: 'small', col: 'amber', ink: 'ink',
        click: () => { if (U.track !== t && A.selectTrack) A.selectTrack(t); C.exec('chip.set', { mac: pr.mac, v: pr.v, loop: 0 }); },
      });
    });
    yy += K.ROW + 2;
    const chH = r.y + r.h - yy;
    if (chH >= 24) {
      G.fill(r.x, yy, r.w, chH, G.look === 'smooth' ? 'mWell' : 'well');
      G.frame(r.x, yy, r.w, chH, G.look === 'smooth' ? 'mBorder' : 'g4');
      const arp = (chip.arp && Array.isArray(chip.arp.v) && chip.arp.v.length) ? chip.arp.v : [0, 4, 7, 12];
      const sw = (r.w - 8) / Math.max(1, arp.length);
      arp.forEach((/** @type {number} */ val, /** @type {number} */ i) => {
        const bx = r.x + 4 + i * sw, norm = clamp((Number(val) + 12) / 36, 0.1, 1), bh = Math.max(4, Math.round((chH - 14) * norm));
        G.fill(bx + 2, yy + chH - 4 - bh, Math.max(4, sw - 4), bh, i === 0 ? 'amber' : 'play');
        K.elide(ctx.pfx + '.cv' + i, bx + 2, yy + 7, Math.max(4, sw - 4), (Number(val) >= 0 ? '+' : '') + val, 'g11', 'small', 'center');
      });
    }
  },
  loRows() {
    const tr = M.song.tracks[U.track], chip = tr && tr.patch && /** @type {any} */ (tr.patch).chip;
    if (!chip) return [{ head: 'CHIP MACROS' }, { btn: { cmd: 'chip.add', args: {}, label: 'ENABLE CHIP TABLE', icon: 'plus', primary: true } }];
    return [{ head: 'CHIP MACROS' }, { row: [
      { btn: { cmd: 'chip.set', args: { mac: 0, v: [0, 4, 7, 12], loop: 0 }, label: 'ARP MAJ', icon: null } },
      { btn: { cmd: 'chip.set', args: { mac: 0, v: [0, 3, 7, 12], loop: 0 }, label: 'ARP MIN', icon: null } },
      { btn: { cmd: 'chip.set', args: { mac: 0, v: [0, 12, 0, 12], loop: 0 }, label: 'OCTAVE', icon: null } },
    ] }];
  },
});

// ======================================================================= 18. 2D SPATIAL SOUND STAGE (WITH LIVE JAM PEERS)
register('sound_stage', {
  draw(r, props, ctx) {
    const jam = AA.jam, peers = jam && jam.state.connected ? jam.peersList() : [];
    const n = Math.min(8, M.song.tracks.length);
    K.Canvas(ctx.pfx + '.stg', r.x, r.y, r.w, r.h, {
      bg: G.look === 'smooth' ? 'mWell' : 'well',
      draw: inner => {
        const compact = inner.w < 360 || inner.h < 180;
        const botPad = compact ? 18 : 16;
        G.line(inner.x + inner.w / 2, inner.y + 4, inner.x + inner.w / 2, inner.y + inner.h - botPad, G.look === 'smooth' ? 'mBorder' : 'g3', 1);
        /** @type {{ t: number, px: number, py: number }[]} */ const pts = [];
        for (let t = 0; t < n; ++t) {
          const tr = M.song.tracks[t], pan = +(tr.pan || 0), send = +((tr.sends && tr.sends[0]) || 15);
          const u = n > 1 ? t / (n - 1) : 0.5;
          const sx = pan === 0 ? (u * 2 - 1) * 0.84 : clamp(pan / 100, -1, 1);
          const sy = clamp(1 - send / 100, 0.18, 0.86);
          const px = inner.x + 18 + ((sx + 1) * 0.5) * Math.max(1, inner.w - 36);
          const py = inner.y + 16 + (1 - sy) * Math.max(1, inner.h - 24 - botPad);
          pts.push({ t, px, py });
          G.disc(px, py, compact ? 9 : 10, tr.mute ? 'g4' : tCol(t));
          if (t === U.track) G.ring(px, py, compact ? 12 : 13, 'white', 1);
          if (compact) {
            K.elide(ctx.pfx + '.sn' + t, px - 8, py, 16, String(t + 1), 'black', 'small', 'center');
          } else {
            K.elide(ctx.pfx + '.sn' + t, px - 24, py + 15, 48, tr.name.slice(0, 7), tr.mute ? 'g5' : 'white', 'small', 'center');
          }
          const here = peers.filter((/** @type {any} */ p) => (p.track | 0) === t);
          if (here.length) {
            const tag = String(here[0].name || 'PEER').slice(0, 7);
            G.rfill(px - 22, py - 22, 44, 11, G.look === 'smooth' ? 3 : 0, here[0].color || 'plus');
            K.elide(ctx.pfx + '.sp' + t, px - 20, py - 16.5, 40, tag, 'black', 'small', 'center');
          }
        }
        if (compact) {
          const sel = M.song.tracks[U.track];
          if (sel) {
            const pVal = Math.round(+(sel.pan || 0)), sVal = Math.round(+((sel.sends && sel.sends[0]) || 0));
            const pTxt = pVal === 0 ? 'C' : (pVal < 0 ? 'L' : 'R') + Math.abs(pVal);
            K.elide(ctx.pfx + '.sinfo', inner.x + 6, inner.y + inner.h - 8, inner.w - 12,
              (U.track + 1) + ' ' + sel.name + ' · PAN ' + pTxt + ' · HALL ' + sVal + '%', 'g11', 'small');
          }
        }
        const pick = (/** @type {number} */ mx, /** @type {number} */ my) => {
          let best = -1, bd = 24;
          for (const pt of pts) { const d = Math.hypot(mx - pt.px, my - pt.py); if (d < bd) { best = pt.t; bd = d; } }
          return best;
        };
        K.region(inner.x, inner.y, inner.w, inner.h, {
          id: ctx.pfx + '.stgr', cursor: 'hand', cmd: 'track.pan', tip: 'Drag any track on the stage for stereo pan (L/R) and hall reverb (front/back)',
          down: (mx, my) => { const h = pick(mx, my); const d = /** @type {any} */ (K.drag); if (d) d.sdkT = h >= 0 ? h : U.track; if (h >= 0 && A.selectTrack) A.selectTrack(h); },
          move: (mx, my) => {
            const d = /** @type {any} */ (K.drag); if (!d || !d.moved || d.sdkT == null) return;
            const nx = clamp(((mx - (inner.x + 24)) / Math.max(1, inner.w - 48)) * 2 - 1, -1, 1);
            const depth = clamp((my - (inner.y + 16)) / Math.max(1, inner.h - 32), 0, 1);
            C.exec('track.pan', { t: d.sdkT, value: Math.round(nx * 100) }, { merge: ctx.pfx + '.stp' + d.sdkT });
            C.exec('track.send', { t: d.sdkT, k: 0, value: Math.round((1 - depth) * 85) }, { merge: ctx.pfx + '.sts' + d.sdkT });
          },
        });
      },
    });
  },
  loRows() {
    return [{ head: 'SPATIAL STAGE' }, { btn: { cmd: 'lo.view', args: { page: 'studios', v: 'bandstand' }, label: 'OPEN BANDSTAND', icon: 'vidStadium' } }];
  },
});

// ======================================================================= 19. ARRANGEMENT AUTOMATION LANE (SDK-FIRST)
/** Draw a single live arrangement-spanning breakpoint automation lane inside any rect
 * @param {Rect} r @param {any} target @param {{ pfx?: string, b0?: number, visBars?: number, showAdd?: boolean, lane?: any }} [opts] */
function drawAutoLane(r, target, opts = {}) {
  const auto = AA.auto;
  if (!auto || r.w < 40 || r.h < 28) return;
  const pfx = String(opts.pfx || 'sdk.auto');
  const tgt = target || { track: U.track | 0, param: 'cutoff', label: 'FILTER' };
  const lane = opts.lane || (auto.findLane(tgt) && auto.findLane(tgt).lane);
  if (!lane) { // (nothing is written by looking: a lane starts when it is asked for)
    const w = Math.min(r.w, 180);
    K.button(pfx + '.new', r.x + ((r.w - w) >> 1), r.y + ((r.h - K.H) >> 1), w, K.H, { cmd: 'auto.add', args: { track: tgt.track | 0, param: tgt.param || 'cutoff', label: tgt.label || '' }, label: '+ ' + auto.laneName(tgt), icon: null, font: 'small' });
    return;
  }
  const total = auto.totalBars();
  const b0 = opts.b0 != null ? opts.b0 : 0;
  const vis = opts.visBars != null ? Math.max(1, opts.visBars) : total;
  const info = AA.sdk ? AA.sdk.paramGet(lane.target) : { value: 0.5, display: '50%', label: lane.name };
  const showTop = r.h >= 50;
  let cy = r.y;
  if (showTop) {
    /** @type {{ id: string, cmd: string, args: any, label: string, on?: boolean, col?: Colour, ink?: Colour }[]} */
    const btns = [];
    btns.push({ id: pfx + '.on', cmd: 'auto.toggle', args: { id: lane.id }, label: lane.on ? 'ON' : 'OFF', on: !!lane.on, col: lane.on ? 'play' : undefined, ink: lane.on ? 'black' : undefined });
    btns.push({ id: pfx + '.rec', cmd: 'auto.rec', args: {}, label: 'REC', on: !!auto.state.rec, col: auto.state.rec ? 'rec' : undefined, ink: auto.state.rec ? 'white' : undefined });
    if (r.w >= 260) {
      btns.push({ id: pfx + '.rise', cmd: 'auto.preset', args: { id: lane.id, kind: 'RISE' }, label: 'RISE' });
      btns.push({ id: pfx + '.drop', cmd: 'auto.preset', args: { id: lane.id, kind: 'DROP' }, label: 'DROP' });
    }
    if (r.w >= 340) {
      btns.push({ id: pfx + '.swl', cmd: 'auto.preset', args: { id: lane.id, kind: 'SWELL' }, label: 'SWELL' });
      btns.push({ id: pfx + '.clr', cmd: 'auto.clear', args: { id: lane.id }, label: 'FLAT' });
    }
    if (opts.showAdd && r.w >= 420) {
      btns.push({ id: pfx + '.add', cmd: 'auto.add', args: { track: U.track | 0, param: 'cutoff' }, label: '+ LANE' });
    }
    const btnW = btns.length * 40 + Math.max(0, btns.length - 1) * 3;
    const cols = K.cols(r.x, r.w, ['1fr', Math.min(r.w - 60, btnW)], 4);
    const lblCol = cols[0], actCol = cols[1];
    K.elide(pfx + '.lbl', lblCol[0], cy + (K.H >> 1), lblCol[1], (lane.name || info.label) + ' · ' + info.display, lane.on ? 'amber' : 'g6', 'small');
    const bCols = K.cols(actCol[0], actCol[1], btns.map(() => '1fr'), 3);
    btns.forEach((b, i) => {
      K.button(b.id, bCols[i][0], cy, bCols[i][1], K.H, {
        cmd: b.cmd, args: b.args, label: b.label, icon: null, on: b.on, col: b.col, ink: b.ink, font: 'small',
      });
    });
    cy += K.ROW;
  }
  const ch = Math.max(20, r.y + r.h - cy);
  const spans = auto.sectionSpans();
  K.Canvas(pfx + '.cv', r.x, cy, r.w, ch, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const topPad = ch >= 46 ? 13 : 4, botPad = 6;
      const plotY = inner.y + topPad, plotH = Math.max(8, inner.h - topPad - botPad);
      const bx = (/** @type {number} */ bar) => inner.x + ((bar - b0) / vis) * inner.w;
      const vy = (/** @type {number} */ val) => plotY + (1 - clamp(val, 0, 1)) * plotH;
      // Section background bands & labels
      spans.forEach((/** @type {{ k: number, name: string, start: number, bars: number }} */ sp, /** @type {number} */ si) => {
        const sx0 = clamp(bx(sp.start), inner.x, inner.x + inner.w);
        const sx1 = clamp(bx(sp.start + sp.bars), inner.x, inner.x + inner.w);
        const sw = sx1 - sx0;
        if (sw < 2) return;
        if (si % 2 === 1) { G.alpha(0.18); G.fill(sx0, inner.y, sw, inner.h, 'g4'); G.alpha(1); }
        G.line(sx0, inner.y, sx0, inner.y + inner.h, G.look === 'smooth' ? 'mBorder' : 'g3', 1);
        if (topPad >= 12 && sw >= 28) K.elide(pfx + '.sec' + si, sx0 + 3, inner.y + 6, sw - 5, sp.name.slice(0, 8), 'g7', 'small');
      });
      // Midline
      G.line(inner.x, plotY + plotH / 2, inner.x + inner.w, plotY + plotH / 2, G.look === 'smooth' ? 'mBorder' : 'g3', 1);
      // Evaluated spline curve
      const steps = Math.max(16, Math.min(72, Math.floor(inner.w / 6)));
      const col = lane.on ? 'amber' : 'g6';
      let prevX = -1, prevY = -1;
      for (let i = 0; i <= steps; ++i) {
        const bar = b0 + (i / steps) * vis;
        const val = auto.evalAt(lane, bar);
        if (val == null) continue;
        const px = inner.x + (i / steps) * inner.w, py = vy(val);
        if (prevX >= 0) G.line(prevX, prevY, px, py, col, 2);
        prevX = px; prevY = py;
      }
      // Live arrangement playhead
      const pb = auto.currentBar();
      if (pb >= b0 && pb <= b0 + vis) {
        const px = bx(pb);
        G.line(px, inner.y, px, inner.y + inner.h, 'play', 2);
      }
      // Breakpoint handles
      const pts = lane.points || [];
      pts.forEach((/** @type {{ bar: number, val: number, curve?: string }} */ pt) => {
        if (pt.bar < b0 - 0.1 || pt.bar > b0 + vis + 0.1) return;
        const px = bx(pt.bar), py = vy(pt.val);
        G.disc(px, py, 5, lane.on ? 'amber' : 'g6');
        G.ring(px, py, 5, 'white', 1);
      });
      const findPt = (/** @type {number} */ mx, /** @type {number} */ my) => {
        let best = -1, bd = 12;
        pts.forEach((/** @type {{ bar: number, val: number }} */ pt, /** @type {number} */ idx) => {
          const d = Math.hypot(mx - bx(pt.bar), my - vy(pt.val));
          if (d < bd) { bd = d; best = idx; }
        });
        return best;
      };
      const barAt = (/** @type {number} */ mx) => clamp(Math.round((b0 + ((mx - inner.x) / Math.max(1, inner.w)) * vis) * 4) / 4, 0, total);
      const valAt = (/** @type {number} */ my) => clamp(1 - (my - plotY) / plotH, 0, 1);
      K.region(inner.x, inner.y, inner.w, inner.h, {
        id: pfx + '.rgn', cursor: 'cross', cmd: 'auto.point', args: { id: lane.id },
        tip: 'Click to add automation point · Drag point to move · Alt-click to change curve · Double-click to delete',
        down: (mx, my) => {
          const hit = findPt(mx, my);
          const d = /** @type {any} */ (K.drag);
          if (hit >= 0) {
            if (K.mouse.alt) { C.exec('auto.curve', { id: lane.id, index: hit }); return; }
            if (d) d.autoIdx = hit;
          } else {
            const b = barAt(mx), v = valAt(my);
            C.exec('auto.point', { id: lane.id, bar: b, val: v });
            if (d) d.autoIdx = -2;
          }
        },
        move: (mx, my) => {
          const d = /** @type {any} */ (K.drag);
          if (!d || !d.moved || d.autoIdx == null || d.autoIdx < 0) return;
          C.exec('auto.point', { id: lane.id, index: d.autoIdx, bar: barAt(mx), val: valAt(my) }, { merge: pfx + '.drag' + d.autoIdx });
        },
        dbl: (mx, my) => {
          const hit = findPt(mx, my);
          if (hit >= 0) C.exec('auto.pointDel', { id: lane.id, index: hit });
        },
      });
    },
  });
}
VA.autoLane = drawAutoLane;

register('auto_lane', {
  draw(r, props, ctx) {
    drawAutoLane(r, props.target || { track: props.track | 0, param: props.param || 'cutoff', label: props.label || '' }, { pfx: ctx.pfx + '.al' });
  },
  loRows(props) {
    const auto = AA.auto;
    if (!auto) return [];
    const tgt = props.target || { track: props.track | 0, param: props.param || 'cutoff', label: props.label || '' };
    const lane = auto.findLane(tgt) && auto.findLane(tgt).lane;
    if (!lane) return [{ btn: { cmd: 'auto.add', args: { track: tgt.track | 0, param: tgt.param || 'cutoff', label: tgt.label || '' }, label: '+ ' + auto.laneName(tgt), icon: null } }];
    const spans = auto.sectionSpans().slice(0, 4);
    /** @type {any[]} */
    const rows = [
      { head: 'AUTO · ' + lane.name },
      { row: [
        { btn: { cmd: 'auto.toggle', args: { id: lane.id }, label: lane.on ? 'ON' : 'OFF', icon: null, on: !!lane.on, col: 'play', ink: 'ink' } },
        { btn: { cmd: 'auto.rec', args: {}, label: 'REC', icon: null, on: !!auto.state.rec, col: 'rec' } },
        { btn: { cmd: 'auto.preset', args: { id: lane.id, kind: 'RISE' }, label: 'RISE', icon: null } },
        { btn: { cmd: 'auto.preset', args: { id: lane.id, kind: 'DROP' }, label: 'DROP', icon: null } },
      ] },
    ];
    spans.forEach((/** @type {{ k: number, name: string, start: number, bars: number }} */ sp, /** @type {number} */ i) => {
      rows.push({ row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
        V.lo && V.lo.bar('lo.sdk.al.' + lane.id + '.' + i, x, y, w, h, {
          cmd: 'auto.point', args: { id: lane.id, bar: sp.start }, min: 0, max: 100, def: 50, step: 2,
          get: () => Math.round((auto.evalAt(lane, sp.start) ?? 0.5) * 100),
          set: (/** @type {number} */ v) => C.exec('auto.point', { id: lane.id, bar: sp.start, val: v / 100 }),
        }, sp.name.slice(0, 8), 'amber') }] });
    });
    return rows;
  },
});

register('auto_lanes', {
  draw(r, props, ctx) {
    const auto = AA.auto;
    if (!auto) return;
    const targets = Array.isArray(props.targets) && props.targets.length
      ? props.targets
      : (auto.lanes().length ? auto.lanes().map((/** @type {any} */ l) => l.target) : [{ track: U.track | 0, param: 'cutoff', label: 'FILTER' }, { track: U.track | 0, param: 'send', label: 'SPACE' }]);
    const shown = targets.slice(0, Math.max(1, Math.min(4, Math.floor(r.h / 56))));
    const gap = 4, lh = Math.floor((r.h - gap * (shown.length - 1)) / shown.length);
    shown.forEach((/** @type {any} */ tgt, /** @type {number} */ i) => {
      drawAutoLane({ x: r.x, y: r.y + i * (lh + gap), w: r.w, h: lh }, tgt, { pfx: ctx.pfx + '.als' + i, showAdd: i === 0 });
    });
  },
  loRows(props) {
    const auto = AA.auto;
    if (!auto) return [];
    const targets = Array.isArray(props.targets) && props.targets.length ? props.targets : [{ track: U.track | 0, param: 'cutoff', label: 'FILTER' }];
    return targets.slice(0, 2).flatMap((/** @type {any} */ tgt, /** @type {number} */ i) =>
      components.auto_lane.loRows ? components.auto_lane.loRows({ target: tgt }, { id: 'al', pfx: 'lo.als' + i }) : []);
  },
});

// ======================================================================= 20-25. PLAY STUDIO INSTRUMENTS AS SDK WIDGETS
/** Register a Play Studio canvas directly as a composable SDK component
 * @param {string} kind @param {string} playId @param {string} title @param {string} icon */
function registerPlayWidget(kind, playId, title, icon) {
  register(kind, {
    draw(r) {
      if (VA.playStudio && VA.playStudio.drawInRect) VA.playStudio.drawInRect(playId, r);
      else K.elide('sdk.' + kind, r.x + 6, r.y + (r.h >> 1), r.w - 12, title, 'g8', 'small', 'center');
    },
    loRows() {
      return [
        { head: title },
        { btn: { cmd: 'lo.view', args: { page: 'studios', v: playId }, label: 'OPEN ' + title, icon } },
      ];
    },
  });
}
registerPlayWidget('solar_orbits', 'solar', 'SOLAR ORBITS', 'vidGlobe');
registerPlayWidget('subway_map', 'subway', 'HARMONIC SUBWAY', 'chord');
registerPlayWidget('call_response', 'duet', 'CALL & RESPONSE', 'piano');
registerPlayWidget('rhythm_garden', 'garden', 'RHYTHM GARDEN', 'pPattern');
registerPlayWidget('storyboard', 'storyboard', 'STORYBOARD', 'pVid');
registerPlayWidget('pocket_play', 'pocket', 'POCKET PLAY', 'pPerform');

// ======================================================================= 26. INVENT-ANYTHING DECLARATIVE CANVAS (normalized 0..1)
/** Point-in-triangle barycentric hit test @param {number} px @param {number} py @param {number} ax @param {number} ay @param {number} bx @param {number} by @param {number} cx @param {number} cy */
function inTri(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

register('canvas', {
  draw(r, props, ctx) {
    const sdk = AA.sdk;
    if (!sdk || r.w < 24 || r.h < 24) return;
    const smooth = G.look === 'smooth';
    const x0 = r.x + 4, y0 = r.y + 4, w0 = Math.max(16, r.w - 8), h0 = Math.max(16, r.h - 8);
    const minDim = Math.min(w0, h0);
    const px = (/** @type {unknown} */ u) => x0 + clamp(Number(u) || 0, 0, 1) * w0;
    const py = (/** @type {unknown} */ v) => y0 + clamp(Number(v) || 0, 0, 1) * h0;
    const pr = (/** @type {unknown} */ rad) => Math.max(6, (Number(rad) || 0.05) * minDim);
    // Recessed instrument surface
    if (smooth) {
      G.rfill(r.x, r.y, r.w, r.h, 6, 'mCard');
      G.rframe(r.x, r.y, r.w, r.h, 6, 'mLine');
    } else {
      G.well(r.x, r.y, r.w, r.h, 'well');
    }
    // Subtle precision grid
    for (let gi = 1; gi < 4; ++gi) {
      G.fill(Math.round(x0 + (w0 * gi) / 4), y0, 1, h0, smooth ? 'mGrid' : 'g2');
      G.fill(x0, Math.round(y0 + (h0 * gi) / 4), w0, 1, smooth ? 'mGrid' : 'g2');
    }
    const shapes = Array.isArray(props.shapes) ? props.shapes : [];
    const now = window.S88Host.now();
    const playing = !!(A.playing && A.playing());
    const beatPos = playing ? ((M.heardSteps ? M.heardSteps() : 0) / 4) : ((now / 1000) * (((M.song && M.song.bpm) || 120) / 60));
    /** @type {{ kind: string, idx: number, key: string, sh: any, cx?: number, cy?: number, rad?: number, x?: number, y?: number, w?: number, h?: number, pts?: [number, number][] }[]} */
    const targets = [];

    G.clip(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    shapes.forEach((/** @type {any} */ sh, /** @type {number} */ i) => {
      if (!sh || typeof sh !== 'object') return;
      const sk = String(sh.shape || '');
      const col = String(sh.color || 'amber');
      const key = ctx.pfx + '.cv.' + i;
      const flash = Math.max(0, 1 - (now - (sdk.state.canvasFlashes[key] || 0)) / 360);

      if (sk === 'line') {
        G.line(px(sh.x1), py(sh.y1), px(sh.x2), py(sh.y2), col, 1.5);
      } else if (sk === 'ring') {
        G.ring(px(sh.x), py(sh.y), pr(sh.r), col, 1.5);
      } else if (sk === 'text') {
        const tx = px(sh.x), ty = py(sh.y);
        const txt = sdk.resolveText(sh.text || '');
        const tw = Math.max(24, Math.min(w0 - 8, w0 - (tx - x0)));
        if (txt) K.elide(key + '.t', tx, ty, tw, txt, col, 'small');
      } else if (sk === 'tri') {
        /** @type {[number, number][]} */
        const pts = [[px(sh.x1), py(sh.y1)], [px(sh.x2), py(sh.y2)], [px(sh.x3), py(sh.y3)]];
        G.alpha(flash > 0 ? 0.55 + flash * 0.35 : (smooth ? 0.24 : 0.32));
        G.fillPoly(pts, flash > 0.2 ? 'white' : col);
        G.alpha(1);
        G.poly(pts, flash > 0.2 ? 'white' : col, flash > 0.2 ? 2 : 1.2, true);
        const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
        const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
        const spanW = Math.max(pts[0][0], pts[1][0], pts[2][0]) - Math.min(pts[0][0], pts[1][0], pts[2][0]);
        if (sh.label && spanW >= 34) {
          const lw = Math.min(spanW - 8, 52);
          K.elide(key + '.l', Math.round(cx - lw / 2), Math.round(cy), Math.round(lw), String(sh.label), flash > 0.2 ? 'ink' : 'white', 'small', 'center');
        }
        if (sh.on_tap) targets.push({ kind: 'tri', idx: i, key, sh, pts });
      } else if (sk === 'rect') {
        const rx = Math.round(px(sh.x)), ry = Math.round(py(sh.y));
        const rw = Math.max(12, Math.round((Number(sh.w) || 0.1) * w0));
        const rh = Math.max(12, Math.round((Number(sh.h) || 0.1) * h0));
        G.alpha(flash > 0 ? 0.85 : 0.3);
        if (smooth) G.rfill(rx, ry, rw, rh, 4, flash > 0.2 ? 'white' : col);
        else G.fill(rx, ry, rw, rh, flash > 0.2 ? 'white' : col);
        G.alpha(1);
        if (smooth) G.rframe(rx, ry, rw, rh, 4, col);
        else G.frame(rx, ry, rw, rh, col);
        if (sh.label && rw >= 20) K.elide(key + '.l', rx + 2, ry + (rh >> 1), rw - 4, sdk.resolveText(sh.label), flash > 0.2 ? 'ink' : 'white', 'small', 'center');
        if (sh.on_tap) targets.push({ kind: 'rect', idx: i, key, sh, x: rx, y: ry, w: rw, h: rh });
      } else if (sk === 'circle') {
        const cx = px(sh.x), cy = py(sh.y), rad = pr(sh.r);
        G.alpha(flash > 0 ? 0.9 : 0.35);
        G.disc(cx, cy, rad, flash > 0.2 ? 'white' : col);
        G.alpha(1);
        G.ring(cx, cy, rad, flash > 0.2 ? 'white' : col, 1.5);
        if (sh.label && rad >= 10) {
          const lw = Math.round(rad * 1.8);
          K.elide(key + '.l', Math.round(cx - lw / 2), Math.round(cy), lw, sdk.resolveText(sh.label), flash > 0.2 ? 'ink' : 'white', 'small', 'center');
        }
        if (sh.on_tap) targets.push({ kind: 'circle', idx: i, key, sh, cx, cy, rad });
      } else if (sk === 'dot') {
        const gx = sh.x_target ? sdk.paramGet(sh.x_target) : { value: 0.5, label: 'X' };
        const gy = sh.y_target ? sdk.paramGet(sh.y_target) : { value: 0.5, label: 'Y' };
        const cx = x0 + clamp(gx.value, 0, 1) * w0;
        const cy = y0 + (1 - clamp(gy.value, 0, 1)) * h0;
        G.line(x0, cy, x0 + w0, cy, smooth ? 'mLine' : 'g4', 1);
        G.line(cx, y0, cx, y0 + h0, smooth ? 'mLine' : 'g4', 1);
        G.ring(cx, cy, 11, col, 1.5);
        G.disc(cx, cy, 7, col);
        G.disc(cx, cy, 3, 'white');
        if (sh.label) {
          const lw = 56;
          const lx = clamp(Math.round(cx - lw / 2), x0 + 2, x0 + w0 - lw - 2);
          const ly = cy > y0 + 22 ? Math.round(cy - 16) : Math.round(cy + 16);
          K.elide(key + '.l', lx, ly, lw, String(sh.label), col, 'small', 'center');
        }
        targets.push({ kind: 'dot', idx: i, key, sh, cx, cy, rad: 14 });
      } else if (sk === 'orbit') {
        const ocx = px(sh.x), ocy = py(sh.y), orad = pr(sh.r);
        const period = Math.max(0.5, Number(sh.period) || 4);
        const cyc = Math.floor(beatPos / period);
        if (playing && sdk.state.canvasCycles[key] !== cyc) {
          const prev = sdk.state.canvasCycles[key];
          sdk.state.canvasCycles[key] = cyc;
          if (prev != null && sh.on_hit) sdk.runAction(sh.on_hit, key);
        }
        const ang = ((beatPos % period) / period) * Math.PI * 2 - Math.PI / 2;
        const bx = ocx + Math.cos(ang) * orad, by = ocy + Math.sin(ang) * orad;
        G.ring(ocx, ocy, orad, smooth ? 'mLine' : 'g5', 1);
        G.disc(ocx, ocy - orad, 3, col); // 12-o'clock trigger gate
        G.line(ocx, ocy, bx, by, col, 1);
        G.disc(bx, by, flash > 0.2 ? 9 : 7, flash > 0.2 ? 'white' : col);
        if (sh.label) {
          const lw = 36;
          K.elide(key + '.l', clamp(Math.round(bx - lw / 2), x0 + 2, x0 + w0 - lw - 2), clamp(Math.round(by - 12), y0 + 8, y0 + h0 - 8), lw, String(sh.label), 'white', 'small', 'center');
        }
        targets.push({ kind: 'circle', idx: i, key, sh, cx: bx, cy: by, rad: 12 });
      } else if (sk === 'pendulum') {
        const ax = px(sh.x), ay = py(sh.y), len = pr(sh.r);
        const period = Math.max(0.5, Number(sh.period) || 3);
        const cyc = Math.floor(beatPos / period);
        if (playing && sdk.state.canvasCycles[key] !== cyc) {
          const prev = sdk.state.canvasCycles[key];
          sdk.state.canvasCycles[key] = cyc;
          if (prev != null && sh.on_hit) sdk.runAction(sh.on_hit, key);
        }
        const phase = (beatPos / period) * Math.PI;
        const angle = Math.sin(phase) * 0.58;
        const bx = ax + Math.sin(angle) * len;
        const by = ay + Math.cos(angle) * len;
        // Center trigger marker + arm + bob
        G.disc(ax, ay, 3, 'g7');
        G.fill(Math.round(ax) - 1, Math.round(ay + len) - 2, 2, 5, col);
        G.line(ax, ay, bx, by, flash > 0.2 ? 'white' : col, 1.5);
        G.disc(bx, by, flash > 0.2 ? 10 : 8, flash > 0.2 ? 'white' : col);
        G.ring(bx, by, 10, col, 1);
        if (sh.label) {
          const lw = 42;
          K.elide(key + '.l', clamp(Math.round(bx - lw / 2), x0 + 2, x0 + w0 - lw - 2), clamp(Math.round(by + 15), y0 + 8, y0 + h0 - 8), lw, String(sh.label), col, 'small', 'center');
        }
        targets.push({ kind: 'circle', idx: i, key, sh, cx: bx, cy: by, rad: 13 });
      } else if (sk === 'toggle') {
        const rx = Math.round(px(sh.x)), ry = Math.round(py(sh.y));
        const rw = Math.max(14, Math.round((Number(sh.w) || 0.14) * w0));
        const rh = Math.max(14, Math.round((Number(sh.h) || 0.1) * h0));
        const on = !!sdk.getVar(String(sh.key || key), false);
        G.alpha(on ? 0.92 : (flash > 0 ? 0.55 : 0.18));
        if (smooth) G.rfill(rx, ry, rw, rh, 4, on ? col : 'g4');
        else G.fill(rx, ry, rw, rh, on ? col : 'g4');
        G.alpha(1);
        if (smooth) G.rframe(rx, ry, rw, rh, 4, on ? 'white' : col);
        else G.frame(rx, ry, rw, rh, on ? 'white' : col);
        if (sh.label && rw >= 20) {
          K.elide(key + '.l', rx + 2, ry + (rh >> 1), rw - 4, sdk.resolveText(sh.label), on ? 'ink' : 'white', 'small', 'center');
        }
        targets.push({ kind: 'toggle', idx: i, key, sh, x: rx, y: ry, w: rw, h: rh });
      } else if (sk === 'grid') {
        const rx = Math.round(px(sh.x)), ry = Math.round(py(sh.y));
        const rw = Math.max(32, Math.round((Number(sh.w) || 0.8) * w0));
        const rh = Math.max(32, Math.round((Number(sh.h) || 0.6) * h0));
        const R = clamp((sh.rows | 0) || 4, 1, 8);
        const CC = clamp((sh.cols | 0) || 8, 1, 16);
        const gKey = String(sh.key || key);
        const grid = sdk.getGrid(gKey, R, CC);
        const notes = Array.isArray(sh.notes) ? sh.notes : [];
        const stepIdx = playing ? (Math.floor((M.heardSteps ? M.heardSteps() : 0) / Math.max(1, Math.floor(16 / CC))) % CC) : -1;
        if (playing && stepIdx >= 0 && sdk.state.canvasCycles[key] !== stepIdx) {
          sdk.state.canvasCycles[key] = stepIdx;
          const tr = sh.track != null ? (sh.track | 0) : (U.track | 0);
          for (let rr = 0; rr < R; ++rr) {
            if (!grid[rr * CC + stepIdx]) continue;
            const midi = notes[rr] != null ? clamp(notes[rr] | 0, 24, 108) : sdk.scaleMidi((R - 1 - rr) * 2, 4);
            sdk.playNote(tr, midi, 98, 180);
          }
        }
        const cw = rw / CC, ch = rh / R;
        for (let rr = 0; rr < R; ++rr) {
          for (let cc = 0; cc < CC; ++cc) {
            const cx = Math.round(rx + cc * cw), cy = Math.round(ry + rr * ch);
            const cellW = Math.max(4, Math.round(cw) - 2), cellH = Math.max(4, Math.round(ch) - 2);
            const on = !!grid[rr * CC + cc];
            const head = cc === stepIdx;
            const bg = on ? (head ? 'white' : col) : (head ? (smooth ? 'mLine' : 'g4') : (smooth ? 'mBg' : 'g2'));
            if (smooth) G.rfill(cx + 1, cy + 1, cellW, cellH, 3, bg);
            else G.fill(cx + 1, cy + 1, cellW, cellH, bg);
            if (!on) G.frame(cx + 1, cy + 1, cellW, cellH, smooth ? 'mLine' : 'g3');
          }
        }
        targets.push({ kind: 'grid', idx: i, key, sh, x: rx, y: ry, w: rw, h: rh });
      } else if (sk === 'scope') {
        const rx = Math.round(px(sh.x)), ry = Math.round(py(sh.y));
        const rw = Math.max(36, Math.round((Number(sh.w) || 0.9) * w0));
        const rh = Math.max(24, Math.round((Number(sh.h) || 0.25) * h0));
        if (smooth) { G.rfill(rx, ry, rw, rh, 4, 'ink'); G.rframe(rx, ry, rw, rh, 4, 'mLine'); }
        else { G.fill(rx, ry, rw, rh, 'g1'); G.frame(rx, ry, rw, rh, 'g4'); }
        const lv = sdk.audioLevel ? sdk.audioLevel() : 0.35;
        const amp = Math.max(0.14, lv) * (rh * 0.40);
        const midY = ry + rh * 0.56;
        const bars = clamp(Math.floor((rw - 8) / 6), 8, 28);
        const bw = Math.max(2, Math.floor((rw - 8) / bars) - 2);
        const tPh = now * 0.006 + beatPos * 1.4;
        for (let bi = 0; bi < bars; ++bi) {
          const u = bi / Math.max(1, bars - 1);
          const env = Math.sin(u * Math.PI);
          const wv = Math.sin(u * 11 + tPh) * 0.65 + Math.cos(u * 23 - tPh * 1.3) * 0.35;
          const bh = Math.max(2, Math.round(Math.abs(wv) * amp * env * 2));
          const bx = rx + 4 + Math.round(bi * ((rw - 8) / bars));
          G.fill(bx, Math.round(midY - bh / 2), bw, bh, lv > 0.65 && bi % 3 === 0 ? 'amber' : col);
        }
        if (sh.label && rw >= 36) {
          K.elide(key + '.sl', rx + 5, ry + 8, rw - 10, sdk.resolveText(sh.label) + ' ' + Math.round(lv * 100) + '%', 'amber', 'small');
        }
      } else if (sk === 'poly') {
        const cx = px(sh.x), cy = py(sh.y), rad = Math.max(18, pr(sh.r || 0.22));
        const stepsN = clamp((Number(sh.steps) || 8) | 0, 3, 16);
        const hitsN = clamp((Number(sh.hits) || 3) | 0, 1, stepsN);
        const stepIdx = playing ? (Math.floor((M.heardSteps ? M.heardSteps() : 0)) % stepsN) : -1;
        const isHitNow = stepIdx >= 0 && sdk.euclidAt(stepIdx, hitsN, stepsN);
        if (playing && stepIdx >= 0 && sdk.state.canvasCycles[key] !== stepIdx) {
          sdk.state.canvasCycles[key] = stepIdx;
          if (isHitNow) {
            const tr = sh.track != null ? (sh.track | 0) : (U.track | 0);
            const midi = sh.midi != null ? clamp(sh.midi | 0, 24, 108) : sdk.scaleMidi(0, 4);
            sdk.playNote(tr, midi, 102, 180);
            sdk.state.canvasFlashes[key] = now;
          }
        }
        G.ring(cx, cy, rad, smooth ? 'mLine' : 'g4', 1);
        /** @type {[number, number][]} */
        const hitPts = [];
        for (let s = 0; s < stepsN; ++s) {
          const a = -Math.PI / 2 + (s / stepsN) * Math.PI * 2;
          const vx = cx + Math.cos(a) * rad, vy = cy + Math.sin(a) * rad;
          const on = sdk.euclidAt(s, hitsN, stepsN);
          const head = s === stepIdx;
          if (on) hitPts.push([vx, vy]);
          G.disc(vx, vy, head ? 4.5 : (on ? 3.5 : 2), head ? 'white' : (on ? col : 'g5'));
        }
        if (hitPts.length >= 2) {
          G.alpha(0.18 + (flash > 0 ? 0.35 : 0));
          if (hitPts.length >= 3) G.poly(hitPts, col);
          G.alpha(1);
          for (let j = 0; j < hitPts.length; ++j) {
            const p1 = hitPts[j], p2 = hitPts[(j + 1) % hitPts.length];
            G.line(p1[0], p1[1], p2[0], p2[1], col, 1.5);
          }
        }
        if (stepIdx >= 0) {
          const ha = -Math.PI / 2 + (stepIdx / stepsN) * Math.PI * 2;
          G.line(cx, cy, cx + Math.cos(ha) * rad, cy + Math.sin(ha) * rad, 'white', 1);
        }
        const lbl = (sh.label ? sdk.resolveText(sh.label) + ' ' : '') + hitsN + '/' + stepsN;
        K.elide(key + '.pl', Math.round(cx - rad), Math.round(cy), Math.round(rad * 2), lbl, 'white', 'small', 'center');
        targets.push({ kind: 'poly', idx: i, key, sh, cx, cy, rad });
      } else if (sk === 'bounce') {
        const rad = Math.max(6, pr(sh.r || 0.05));
        let ph = sdk.state.physics[key];
        if (!ph) {
          ph = {
            x: clamp(Number(sh.x ?? 0.5), 0.1, 0.9),
            y: clamp(Number(sh.y ?? 0.3), 0.1, 0.9),
            vx: Number(sh.vx ?? 0.32),
            vy: Number(sh.vy ?? 0.44),
            t: now,
            trail: [],
          };
          sdk.state.physics[key] = ph;
        }
        const dt = clamp((now - ph.t) / 1000, 0, 0.05);
        ph.t = now;
        if (playing && dt > 0) {
          ph.x += ph.vx * dt;
          ph.y += ph.vy * dt;
          let bounced = false;
          if (ph.x < 0.06) { ph.x = 0.06; ph.vx = Math.abs(ph.vx); bounced = true; }
          else if (ph.x > 0.94) { ph.x = 0.94; ph.vx = -Math.abs(ph.vx); bounced = true; }
          if (ph.y < 0.08) { ph.y = 0.08; ph.vy = Math.abs(ph.vy); bounced = true; }
          else if (ph.y > 0.92) { ph.y = 0.92; ph.vy = -Math.abs(ph.vy); bounced = true; }
          if (bounced && sh.on_hit) sdk.runAction(sh.on_hit, key);
          ph.trail.push([ph.x, ph.y]);
          if (ph.trail.length > 10) ph.trail.shift();
        }
        for (let ti = 0; ti < ph.trail.length; ++ti) {
          const pt = ph.trail[ti];
          G.alpha((ti + 1) / (ph.trail.length + 2) * 0.45);
          G.disc(px(pt[0]), py(pt[1]), Math.max(2, rad * 0.45), col);
        }
        G.alpha(1);
        const bx = px(ph.x), by = py(ph.y);
        if (flash > 0) G.ring(bx, by, rad + 4, 'white', 1.5);
        G.disc(bx, by, rad, col);
        G.ring(bx, by, rad, 'white', 1);
        if (sh.label) K.elide(key + '.bl', Math.round(bx - rad), Math.round(by), Math.round(rad * 2), sdk.resolveText(sh.label), 'ink', 'small', 'center');
        targets.push({ kind: 'bounce', idx: i, key, sh, cx: bx, cy: by, rad: rad + 6 });
      }
    });
    G.unclip();

    // Unified hit-testing for pads, triangles, toggles, step grids, polygons, physics balls, bobs, and draggable XY orbs
    K.region(r.x, r.y, r.w, r.h, {
      id: ctx.pfx + '.cv.rgn',
      cmd: 'keys.play',
      cursor: 'pointer',
      tip: (props.title ? String(props.title) + ' — ' : '') + 'Click pads, kick physics balls, toggle grid cells, or drag orbs',
      down: (mx, my) => {
        sdk.state.canvasDrag = null;
        // 1. Prefer draggable dots first
        for (let i = targets.length - 1; i >= 0; --i) {
          const t = targets[i];
          if (t.kind === 'dot' && Math.hypot(mx - (t.cx || 0), my - (t.cy || 0)) <= (t.rad || 14) + 6) {
            sdk.state.canvasDrag = t.sh;
            const u = clamp((mx - x0) / Math.max(1, w0), 0, 1);
            const v = 1 - clamp((my - y0) / Math.max(1, h0), 0, 1);
            if (t.sh.x_target) sdk.paramSet(t.sh.x_target, u, ctx.pfx + '.dx');
            if (t.sh.y_target) sdk.paramSet(t.sh.y_target, v, ctx.pfx + '.dy');
            return;
          }
        }
        // 2. Top-most interactive circle/orbit/pendulum/poly/bounce/toggle/grid/rect/tri
        for (let i = targets.length - 1; i >= 0; --i) {
          const t = targets[i];
          if (t.kind === 'circle' && Math.hypot(mx - (t.cx || 0), my - (t.cy || 0)) <= (t.rad || 10) + 5) {
            sdk.runAction(t.sh.on_tap || t.sh.on_hit, t.key);
            return;
          }
          if (t.kind === 'poly' && Math.hypot(mx - (t.cx || 0), my - (t.cy || 0)) <= (t.rad || 20)) {
            const tr = t.sh.track != null ? (t.sh.track | 0) : (U.track | 0);
            const midi = t.sh.midi != null ? clamp(t.sh.midi | 0, 24, 108) : sdk.scaleMidi(0, 4);
            sdk.playNote(tr, midi, 104, 220);
            sdk.state.canvasFlashes[t.key] = Date.now();
            return;
          }
          if (t.kind === 'bounce' && Math.hypot(mx - (t.cx || 0), my - (t.cy || 0)) <= (t.rad || 14) + 8) {
            const ph = sdk.state.physics[t.key];
            if (ph) { ph.vx = -ph.vx * 1.05; ph.vy = -ph.vy * 1.05; }
            if (t.sh.on_hit) sdk.runAction(t.sh.on_hit, t.key);
            return;
          }
          if (t.kind === 'toggle' && mx >= (t.x || 0) && mx <= (t.x || 0) + (t.w || 0) && my >= (t.y || 0) && my <= (t.y || 0) + (t.h || 0)) {
            const k = String(t.sh.key || t.key);
            const next = !sdk.getVar(k, false);
            sdk.setVar(k, next);
            if (next && t.sh.on_tap) sdk.runAction(t.sh.on_tap, t.key);
            return;
          }
          if (t.kind === 'grid' && mx >= (t.x || 0) && mx <= (t.x || 0) + (t.w || 0) && my >= (t.y || 0) && my <= (t.y || 0) + (t.h || 0)) {
            const R = clamp((t.sh.rows | 0) || 4, 1, 8);
            const CC = clamp((t.sh.cols | 0) || 8, 1, 16);
            const colI = clamp(Math.floor(((mx - (t.x || 0)) / Math.max(1, t.w || 1)) * CC), 0, CC - 1);
            const rowI = clamp(Math.floor(((my - (t.y || 0)) / Math.max(1, t.h || 1)) * R), 0, R - 1);
            const on = sdk.toggleGridCell(String(t.sh.key || t.key), rowI, colI, R, CC);
            if (on) {
              const notes = Array.isArray(t.sh.notes) ? t.sh.notes : [];
              const tr = t.sh.track != null ? (t.sh.track | 0) : (U.track | 0);
              const midi = notes[rowI] != null ? clamp(notes[rowI] | 0, 24, 108) : sdk.scaleMidi((R - 1 - rowI) * 2, 4);
              sdk.playNote(tr, midi, 100, 200);
            }
            return;
          }
          if (t.kind === 'rect' && mx >= (t.x || 0) && mx <= (t.x || 0) + (t.w || 0) && my >= (t.y || 0) && my <= (t.y || 0) + (t.h || 0)) {
            sdk.runAction(t.sh.on_tap, t.key);
            return;
          }
          if (t.kind === 'tri' && t.pts && inTri(mx, my, t.pts[0][0], t.pts[0][1], t.pts[1][0], t.pts[1][1], t.pts[2][0], t.pts[2][1])) {
            sdk.runAction(t.sh.on_tap, t.key);
            return;
          }
        }
      },
      move: (mx, my) => {
        const dot = sdk.state.canvasDrag;
        if (!dot) return;
        const u = clamp((mx - x0) / Math.max(1, w0), 0, 1);
        const v = 1 - clamp((my - y0) / Math.max(1, h0), 0, 1);
        if (dot.x_target) sdk.paramSet(dot.x_target, u, ctx.pfx + '.dx');
        if (dot.y_target) sdk.paramSet(dot.y_target, v, ctx.pfx + '.dy');
      },
      up: () => { sdk.state.canvasDrag = null; },
    });
  },
  loRows(props, ctx) {
    const sdk = AA.sdk;
    if (!sdk) return [];
    const shapes = Array.isArray(props.shapes) ? props.shapes : [];
    /** @type {any[]} */
    const rows = [{ head: String(props.title || 'CANVAS').toUpperCase() }];
    const grids = shapes.filter((/** @type {any} */ s) => s && s.shape === 'grid');
    grids.slice(0, 1).forEach((/** @type {any} */ g) => {
      const R = clamp((g.rows | 0) || 4, 1, 8), CC = clamp((g.cols | 0) || 8, 1, 16);
      const gk = String(g.key || 'grid');
      const notes = Array.isArray(g.notes) ? g.notes : [];
      rows.push({
        row: [
          { btn: { cmd: 'sdk.list', args: {}, label: 'EVOLVE', icon: null, col: 'amber', ink: 'ink', click: () => sdk.evolveGrid(gk, R, CC) } },
          { btn: { cmd: 'sdk.list', args: {}, label: 'COMMIT', icon: null, col: 'play', ink: 'ink', click: () => sdk.commitGrid(gk, g.track | 0, notes, R, CC) } },
        ],
      });
    });
    const pads = shapes.filter((/** @type {any} */ s) => s && (s.on_tap || s.on_hit || s.shape === 'toggle' || s.shape === 'poly'));
    for (let i = 0; i < Math.min(pads.length, 12); i += 4) {
      rows.push({
        row: pads.slice(i, i + 4).map((/** @type {any} */ s, /** @type {number} */ j) => ({
          btn: {
            cmd: 'sdk.list', args: {}, label: sdk.resolveText(s.label || (s.shape === 'poly' ? (s.hits + '/' + s.steps) : 'PAD ' + (i + j + 1))).slice(0, 8), icon: null,
            col: s.color || 'amber', ink: 'ink',
            on: s.shape === 'toggle' ? !!sdk.getVar(String(s.key || ''), false) : false,
            click: () => {
              if (s.shape === 'toggle') {
                const k = String(s.key || '');
                const next = !sdk.getVar(k, false);
                sdk.setVar(k, next);
                if (next && s.on_tap) sdk.runAction(s.on_tap, ctx.pfx + '.lo.' + (i + j));
              } else if (s.shape === 'poly') {
                sdk.playNote(s.track != null ? (s.track | 0) : (U.track | 0), clamp((s.midi | 0) || 60, 24, 108), 102, 200);
              } else {
                sdk.runAction(s.on_tap || s.on_hit, ctx.pfx + '.lo.' + (i + j));
              }
            },
          },
        })),
      });
    }
    const dots = shapes.filter((/** @type {any} */ s) => s && s.shape === 'dot');
    dots.slice(0, 2).forEach((/** @type {any} */ d, /** @type {number} */ i) => {
      if (d.x_target) {
        const g = sdk.paramGet(d.x_target);
        rows.push({ row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
          V.lo && V.lo.bar(ctx.pfx + '.dx' + i, x, y, w, h, { cmd: 'sdk.list', min: 0, max: 100, def: 50, step: 2,
            get: () => Math.round(sdk.paramGet(d.x_target).value * 100), set: (/** @type {number} */ v) => sdk.paramSet(d.x_target, v / 100) }, g.label, 'amber') }] });
      }
      if (d.y_target) {
        const g = sdk.paramGet(d.y_target);
        rows.push({ row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
          V.lo && V.lo.bar(ctx.pfx + '.dy' + i, x, y, w, h, { cmd: 'sdk.list', min: 0, max: 100, def: 50, step: 2,
            get: () => Math.round(sdk.paramGet(d.y_target).value * 100), set: (/** @type {number} */ v) => sdk.paramSet(d.y_target, v / 100) }, g.label, 'mB') }] });
      }
    });
    return rows;
  },
});

// ======================================================================= DECLARATIVE LAYOUT ENGINE
/** @param {any} node @param {Rect} r @param {{ id: string, pfx: string }} ctx */
function renderNode(node, r, ctx) {
  if (!node || typeof node !== 'object' || r.w < 12 || r.h < 12) return;
  const kind = String(node.kind || '');
  const gap = 6;

  if (kind === 'split_h' || kind === 'split_v') {
    const items = Array.isArray(node.items) ? node.items : [];
    if (!items.length) return;
    const weights = items.map((/** @type {any} */ it, i) => Math.max(0.1, Number((node.weights && node.weights[i]) ?? it.weight ?? 1)));
    const sum = weights.reduce((a, b) => a + b, 0);
    const totalGap = gap * Math.max(0, items.length - 1);
    const horiz = kind === 'split_h';
    let pos = horiz ? r.x : r.y;
    const avail = Math.max(1, (horiz ? r.w : r.h) - totalGap);
    items.forEach((/** @type {any} */ child, i) => {
      const last = i === items.length - 1;
      const sz = last ? ((horiz ? r.x + r.w : r.y + r.h) - pos) : Math.max(20, Math.round(avail * weights[i] / sum));
      const cr = horiz ? { x: pos, y: r.y, w: sz, h: r.h } : { x: r.x, y: pos, w: r.w, h: sz };
      renderNode(child, cr, { id: ctx.id, pfx: ctx.pfx + '.' + i });
      pos += sz + gap;
    });
    return;
  }

  if (kind === 'panel') {
    const own = isCol(node.color) ? /** @type {Colour} */ (node.color) : 'amber';
    const icon = typeof node.icon === 'string' && G.hasIcon(node.icon) ? node.icon : undefined;
    const inner = K.Panel(r.x, r.y, r.w, r.h, AA.sdk.resolveText(node.title || 'STUDIO'), { own, icon });
    if (node.body) renderNode(node.body, inner, { id: ctx.id, pfx: ctx.pfx + '.p' });
    return;
  }

  if (kind === 'tabs') {
    const items = Array.isArray(node.items) ? node.items : [];
    if (!items.length) return;
    const tk = String(node.id || ctx.pfx);
    const cur = clamp(AA.sdk.state.tabs[tk] | 0, 0, items.length - 1);
    K.Segment(ctx.pfx + '.tabs', r.x, r.y, r.w, K.H, {
      items: items.map((/** @type {any} */ it, i) => ({
        id: ctx.pfx + '.tb' + i, cmd: 'menu.choose', label: String(it.label || 'TAB ' + (i + 1)), icon: null,
        on: i === cur, col: 'amber', ink: 'ink', click: () => { AA.sdk.state.tabs[tk] = i; },
      })),
    });
    const body = items[cur] && items[cur].body;
    if (body && r.h > K.ROW + 16) {
      renderNode(body, { x: r.x, y: r.y + K.ROW, w: r.w, h: r.h - K.ROW }, { id: ctx.id, pfx: ctx.pfx + '.t' + cur });
    }
    return;
  }

  const comp = components[kind];
  if (comp && comp.draw) {
    comp.draw(r, node, ctx);
  } else {
    // Loud inline self-repair card so LLM/user typos never fail silently
    G.fill(r.x, r.y, r.w, r.h, G.look === 'smooth' ? 'mWell' : 'ink');
    G.frame(r.x, r.y, r.w, r.h, 'rec', 2);
    const hint = AA.sdk && AA.sdk.closestMatch ? AA.sdk.closestMatch(kind, Object.keys(components).concat(['split_h', 'split_v', 'panel', 'tabs'])) : '';
    const midY = r.y + Math.floor(r.h / 2);
    K.elide(ctx.pfx + '.err0', r.x + 6, Math.max(r.y + 10, midY - 7), r.w - 12, '! UNKNOWN WIDGET: "' + (kind || 'empty') + '"', 'rec', 'ui', 'center');
    if (r.h >= 34) {
      K.elide(ctx.pfx + '.err1', r.x + 6, Math.min(r.y + r.h - 10, midY + 9), r.w - 12,
        hint ? 'DID YOU MEAN "' + hint + '"?' : 'RUN sdk.copySpec FOR VALID WIDGETS', 'amber', 'small', 'center');
    }
  }
}

/** Flatten any declarative SDK layout tree into scrollable Mobile LO-RES rows
 * @param {any} node @param {{ id: string, pfx: string }} ctx @returns {any[]} */
function toLoRows(node, ctx) {
  if (!node || typeof node !== 'object') return [];
  const kind = String(node.kind || '');
  if (kind === 'split_h' || kind === 'split_v') {
    return (Array.isArray(node.items) ? node.items : []).flatMap((/** @type {any} */ c, i) => toLoRows(c, { id: ctx.id, pfx: ctx.pfx + '.' + i }));
  }
  if (kind === 'panel') {
    const rows = [{ head: AA.sdk.resolveText(node.title || 'PANEL') }];
    return rows.concat(toLoRows(node.body, { id: ctx.id, pfx: ctx.pfx + '.p' }));
  }
  if (kind === 'tabs') {
    const items = Array.isArray(node.items) ? node.items : [];
    return items.flatMap((/** @type {any} */ it, i) => [{ head: String(it.label || 'TAB') }, ...toLoRows(it.body, { id: ctx.id, pfx: ctx.pfx + '.t' + i })]);
  }
  const comp = components[kind];
  return comp && comp.loRows ? comp.loRows(node, ctx) : [];
}

/** Draw the compact interactive Lesson + Coach strip at the bottom of an SDK studio
 * @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function drawSdkLesson(spec, x, y, w, h) {
  const steps = Array.isArray(spec.lesson) ? spec.lesson : [];
  if (!steps.length) return;
  const st = /** @type {any} */ (A.roomStep && A.roomStep());
  const finished = !!U.room.finished;
  const stepIdx = clamp(U.room.step | 0, 0, Math.max(0, steps.length - 1));
  const inner = K.Panel(x, y, w, h, finished ? 'LESSON COMPLETE' : 'COACH · STEP ' + (stepIdx + 1) + ' OF ' + steps.length, { own: finished ? 'play' : 'amber' });
  const btnW = Math.min(210, Math.floor(inner.w * 0.36));
  const [txtCol, actCol] = K.cols(inner.x, inner.w, ['1fr', btnW], 6);
  const goal = finished ? 'All steps complete! Keep exploring or click EDIT LAYOUT to remix this studio.' : String((st && st.goal) || '');
  const coachHint = !finished && AA.roomCoachHint ? String(AA.roomCoachHint() || '') : '';
  const sub = finished ? '' : (coachHint || String((st && st.say) || '') || (AA.sdk && AA.sdk.reactState && AA.sdk.reactState.lastLabel ? 'LIVE: ' + AA.sdk.reactState.lastLabel : ''));
  K.elide('sdk.les.g', txtCol[0], inner.y + 8, txtCol[1], goal, G.look === 'smooth' ? 'white' : 'ink', 'ui');
  if (sub && inner.h >= 28) K.elide('sdk.les.s', txtCol[0], inner.y + 24, txtCol[1], sub, 'amber', 'small');
  const btns = finished
    ? [{ id: 'sdk.les.again', cmd: 'room.step', args: { k: 0 }, label: 'AGAIN' }, { id: 'sdk.les.hide', cmd: 'room.lesson', args: {}, label: 'HIDE' }]
    : [
        { id: 'sdk.les.back', cmd: 'room.back', args: {}, label: 'BACK' },
        { id: 'sdk.les.next', cmd: 'room.next', args: {}, label: U.room.phase === 'recap' ? 'NEXT' : 'SKIP', primary: U.room.phase === 'recap' },
        { id: 'sdk.les.hide', cmd: 'room.lesson', args: {}, label: 'HIDE' },
      ];
  const bCols = K.cols(actCol[0], actCol[1], btns.map(() => '1fr'), 4);
  const by = inner.y + Math.max(0, Math.floor((inner.h - K.H) / 2));
  btns.forEach((b, i) => {
    K.button(b.id, bCols[i][0], by, bCols[i][1], K.H, { cmd: b.cmd, args: b.args, label: b.label, icon: null, primary: !!b.primary, font: 'small' });
  });
}

/** Register surface: "sdk" view into V.roomViews */
V.roomViews = V.roomViews || {};
V.roomViews.sdk = (spec, x, y, w, h) => {
  G.fill(x, y - 6, w, h + 6, G.look === 'smooth' ? 'mBg' : 'desk');
  const pad = 6;
  const hasLesson = Array.isArray(spec.lesson) && spec.lesson.length > 0 && !!U.room.lesson;
  const lessonH = hasLesson ? 72 : 0;
  const layout = spec.layout || { kind: 'text', lines: ['Declare layout: split_h([...]) in your SPL room.'] };
  renderNode(layout, { x: x + pad, y: y + 2, w: w - pad * 2, h: Math.max(40, h - 6 - lessonH - (lessonH ? 4 : 0)) }, { id: String(U.room.id || 'sdk'), pfx: 'sdk' });
  if (hasLesson) drawSdkLesson(spec, x + pad, y + h - lessonH - 2, w - pad * 2, lessonH);
};

VA.SDK = { components, register, renderNode, toLoRows };
})();
