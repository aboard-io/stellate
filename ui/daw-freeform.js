// FREE-FORM LINEAR TRACKS EDITOR & MASTERING METERS (ui/daw-freeform.js).
// Plugs into S88Daw ('sound' when a free-form track is selected, 'mix' for LUFS / True Peak / Correlation
// and Group VCA / extended send bus controls). Resilient to pre-merge WASM when new status fields are absent.
// Defines window.S88DawFreeForm.
(function () {
'use strict';
const M = window.S88;
const A = window.S88App;
const C = window.S88C;
const O = window.S88Ops;
const P = window.S88Plain;
const FF = window.S88FreeForm;
const { h, icon, choice, menu } = P;
const knob = window.S88Controls.control;
const S = () => M.song;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const BADGE = { SECONDS: 'SEC', BEATS: 'BEATS', SMPTE: 'SMPTE' };
const RULER_MODES = ['BEATS', 'SECONDS', 'SMPTE'];

const ffUi = () => {
  const U = (window.S88State && window.S88State.U) || {};
  if (!U.freeform) U.freeform = { clip: 0, note: -1, ruler: 'BEATS', snap: 0 };
  return U.freeform;
};

const timeBaseBadge = tb => BADGE[tb] || 'SEC';
const rulerMode = () => ffUi().ruler || 'BEATS';
const setRulerMode = m => { if (RULER_MODES.includes(m)) ffUi().ruler = m; };

const songDurSec = () => {
  const s = S();
  let bars = 0;
  for (const x of s.sections || []) bars += (x.bars || 1) * (x.repeat || 1);
  let sec = FF.beatsToSeconds(Math.max(4, bars * 4), s);
  for (const tr of s.tracks || []) {
    if (!tr || !tr.free) continue;
    for (const cl of tr.freeClips || []) {
      const r = FF.clipSongRange(cl, tr.timeBase || 'SECONDS', s);
      if (r.endSec > sec) sec = r.endSec;
    }
  }
  return Math.max(4, sec);
};

// ======================================================================= clip thumbnail drawing (Surface & drawer)
function clipPicture(cv, clip, tr, w, ht, stroke = 'rgba(255,255,255,.92)') {
  if (!cv || !clip) return;
  const d = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(24, Math.round(w * d)), ch = Math.max(16, Math.round(ht * d));
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, ht);

  const dur = Math.max(0.001, clip.dur || 1);
  const fadeIn = Math.min(dur, clip.fadeIn || 0);
  const fadeOut = Math.min(dur, clip.fadeOut || 0);
  const curve = clip.fadeCurve || 'EQUAL';

  if (tr && tr.freeKind === 'AUDIO') {
    // Draw fade-shaped waveform sketch (non-destructive gain/offset/warp aware).
    const mid = ht * 0.5, amp = ht * 0.36;
    const gainLin = clamp(Math.pow(10, (clip.gainDb || 0) / 20), 0.08, 2.5);
    const seed = (clip.media || 7) * 9301 + Math.round((clip.offset || 0) * 1000) * 49297;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const cols = Math.min(220, Math.max(16, Math.round(w / 2)));
    for (let i = 0; i <= cols; ++i) {
      const u = i / cols, t = u * dur;
      const src = clip.warpPts && clip.warpPts.length ? FF.warpDstToSrc(clip.warpPts, t) : t;
      const fg = FF.fadeGain(t, dur, fadeIn, fadeOut, curve);
      const phase = ((src + (clip.offset || 0)) * (clip.rate || 1) * 23.7 + (seed % 97)) * 6.28318;
      const env = 0.35 + 0.65 * Math.abs(Math.sin(src * 3.1 + (seed % 19)));
      const y = clamp(Math.sin(phase) * env * fg * gainLin * amp, -ht * 0.46, ht * 0.46);
      const px = u * w;
      ctx.moveTo(px, mid - Math.abs(y));
      ctx.lineTo(px, mid + Math.abs(y));
    }
    ctx.stroke();
  } else {
    // MIDI continuous note preview.
    const notes = Array.isArray(clip.notes) ? clip.notes : [];
    if (notes.length) {
      let lo = 127, hi = 0;
      for (const n of notes) { if (n.pitch < lo) lo = n.pitch; if (n.pitch > hi) hi = n.pitch; }
      if (hi - lo < 11) { const m = (hi + lo) * 0.5; lo = Math.max(0, m - 6); hi = Math.min(127, m + 6); }
      const rate = clip.rate || 1;
      ctx.fillStyle = stroke;
      for (const n of notes) {
        const nt = (n.t || 0) / rate;
        const nd = Math.max(0.01, (n.dur || 0.25) / rate);
        if (nt > dur) continue;
        const x0 = (nt / dur) * w;
        const nw = Math.max(2, (Math.min(dur, nt + nd) - nt) / dur * w);
        const y0 = ht * 0.14 + (1 - (n.pitch - lo) / Math.max(1, hi - lo)) * (ht * 0.72);
        ctx.globalAlpha = 0.45 + (n.vel || 100) / 254;
        ctx.fillRect(x0, y0 - 2, nw, Math.max(2.5, ht * 0.08));
      }
      ctx.globalAlpha = 1;
    }
  }

  // Subtle fade ramps overlay when fades exist.
  if (fadeIn > 1e-4 || fadeOut > 1e-4) {
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = 1.2;
    if (fadeIn > 1e-4) {
      ctx.beginPath();
      const fw = (fadeIn / dur) * w;
      for (let i = 0; i <= 12; ++i) {
        const u = i / 12, g = FF.fadeGain(u * fadeIn, dur, fadeIn, 0, curve);
        const px = u * fw, py = ht - 2 - g * (ht - 4);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    if (fadeOut > 1e-4) {
      ctx.beginPath();
      const fw = (fadeOut / dur) * w, xStart = w - fw;
      for (let i = 0; i <= 12; ++i) {
        const u = i / 12, t = dur - fw / w * dur + u * fadeOut;
        const g = FF.fadeGain(t, dur, 0, fadeOut, curve);
        const px = xStart + u * fw, py = ht - 2 - g * (ht - 4);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
}

// ======================================================================= markers menu
function markerMenu(el, atSec, paint) {
  const s = S(), tb = rulerMode(), at = FF.fromSeconds(Math.max(0, atSec || 0), tb, s);
  const existing = (s.markers || []).slice(0, 12);
  menu(el, [
    { head: 'Timeline markers (' + tb + ')' },
    { label: 'Add marker at ' + FF.formatTime(at, tb, s, 30), go: () => { C.exec('marker.add', { timeBase: tb, at: +at.toFixed(3), name: 'M' + ((s.markers || []).length + 1) }); if (paint) paint(); } },
    ...(existing.length ? ['-', { head: 'Remove' }, ...existing.map(mk => ({
      label: (mk.name || 'MARKER') + ' · ' + FF.formatTime(mk.at, mk.timeBase || 'BEATS', s, 30),
      bad: true,
      go: () => { C.exec('marker.remove', { id: mk.id }); if (paint) paint(); },
    }))] : []),
  ], { label: 'Markers' });
}

// ======================================================================= mastering loudness & correlation meters
const fmtLufs = v => (typeof v === 'number' && Number.isFinite(v) && v > -69.5 ? v.toFixed(1) : '—');
const fmtDb = v => (typeof v === 'number' && Number.isFinite(v) && v > -69.5 ? (v > 0 ? '+' : '') + v.toFixed(1) : '—');
const fmtCorr = v => (typeof v === 'number' && Number.isFinite(v) ? (v > 0 ? '+' : '') + v.toFixed(2) : '—');

let meterRaf = 0;
function updateMeters() {
  const roots = document.querySelectorAll('.ff-meters');
  if (!roots.length) return;
  const st = M.status || {};
  const mx = st.mix || {};
  const lufsM = typeof mx.lufsM === 'number' ? mx.lufsM : null;
  const lufsS = typeof mx.lufsS === 'number' ? mx.lufsS : null;
  const lufsI = typeof mx.lufsI === 'number' ? mx.lufsI : null;
  const tp = typeof mx.truePeak === 'number' ? mx.truePeak : null;
  const corr = typeof st.corr === 'number' ? st.corr : (typeof mx.corr === 'number' ? mx.corr : null);
  const mid = typeof st.mid === 'number' ? st.mid : (typeof mx.mid === 'number' ? mx.mid : null);
  const side = typeof st.side === 'number' ? st.side : (typeof mx.side === 'number' ? mx.side : null);
  const lufsPct = v => (v == null || !Number.isFinite(v) ? 0 : clamp((v + 60) / 60, 0, 1));
  const corrPos = v => (v == null || !Number.isFinite(v) ? 50 : clamp((v + 1) * 50, 0, 100));

  for (const r of roots) {
    const set = (k, txt) => { const e = r.querySelector(`[data-ffm="${k}"]`); if (e && e.textContent !== txt) e.textContent = txt; };
    set('lufsM', fmtLufs(lufsM));
    set('lufsS', fmtLufs(lufsS));
    set('lufsI', fmtLufs(lufsI));
    set('tp', fmtDb(tp));
    set('corr', fmtCorr(corr));
    set('mid', fmtDb(mid));
    set('side', fmtDb(side));
    const tpEl = r.querySelector('[data-ffm="tp"]');
    if (tpEl) tpEl.classList.toggle('hot', tp != null && tp > 0);
    const barM = r.querySelector('[data-ffb="lufsM"]');
    if (barM) barM.style.transform = `scaleX(${lufsPct(lufsM).toFixed(3)})`;
    const barS = r.querySelector('[data-ffb="lufsS"]');
    if (barS) barS.style.transform = `scaleX(${lufsPct(lufsS).toFixed(3)})`;
    const barI = r.querySelector('[data-ffb="lufsI"]');
    if (barI) barI.style.transform = `scaleX(${lufsPct(lufsI).toFixed(3)})`;
    const dot = r.querySelector('[data-ffb="corr"]');
    if (dot) {
      dot.style.left = corrPos(corr).toFixed(1) + '%';
      dot.classList.toggle('warn', corr != null && corr < 0);
    }
    const hint = r.querySelector('[data-ffm="hint"]');
    if (hint) hint.hidden = lufsM != null || corr != null;
  }
}

function startMeterLoop() {
  if (meterRaf) return;
  const tick = () => {
    if (document.querySelector('.ff-meters')) updateMeters();
    meterRaf = requestAnimationFrame(tick);
  };
  meterRaf = requestAnimationFrame(tick);
}

function meterStrip() {
  const row = (label, key, bar) => h('div', { class: 'ff-mrow' },
    h('span', { class: 'ff-mlbl' }, label),
    bar ? h('span', { class: 'ff-mbar' }, h('i', { 'data-ffb': key })) : h('span', { class: 'ff-msep' }),
    h('b', { class: 'ff-mval', 'data-ffm': key }, '—'));
  const el = h('div', { class: 'ff-meters', role: 'group', 'aria-label': 'Mastering loudness and phase meters' },
    row('M LUFS', 'lufsM', true),
    row('S LUFS', 'lufsS', true),
    row('I LUFS', 'lufsI', true),
    row('True Peak dBTP', 'tp', false),
    h('div', { class: 'ff-mrow' },
      h('span', { class: 'ff-mlbl' }, 'Phase'),
      h('span', { class: 'ff-corr', 'aria-hidden': 'true' }, h('em'), h('u', { 'data-ffb': 'corr' })),
      h('b', { class: 'ff-mval', 'data-ffm': 'corr' }, '—')),
    h('div', { class: 'ff-msrow' },
      h('span', null, 'Mid ', h('b', { 'data-ffm': 'mid' }, '—'), ' dB'),
      h('span', null, 'Side ', h('b', { 'data-ffm': 'side' }, '—'), ' dB')),
    h('p', { class: 'ff-mhint', 'data-ffm': 'hint', hidden: true }, 'Live metering awaits WASM rebuild'));
  queueMicrotask(updateMeters);
  startMeterLoop();
  return el;
}

// ======================================================================= Mix plug: Mastering meters + Group VCA / extended send buses
if (window.S88Daw && window.S88Daw.plug) {
  window.S88Daw.plug('mix', g => {
    const s = S(), gs = s.groups || [], tr = s.tracks[g.U.t], mods = [];
    mods.push({
      id: 'ff-loudness',
      name: 'Loudness',
      before: 'master',
      sections: [{ w: [3, 3, 4], body: () => meterStrip() }],
    });
    const maxFx = M.MAX_FX || 8;
    const hasExtended = gs.length > 0 || (s.fx || []).length > 3 || (tr && (tr.sends || []).length > 3);
    if (hasExtended || (s.fx && s.fx.length < maxFx)) {
      const fxCount = (s.fx || []).length;
      const sendPre = (t, i) => !!(s.tracks[t].sendPre && s.tracks[t].sendPre[i]);
      const togglePre = (t, i) => {
        const cur = M.sendPreOf ? M.sendPreOf(s.tracks[t]) : Array.from({ length: fxCount }, (_, k) => (s.tracks[t].sendPre && s.tracks[t].sendPre[k]) ? 1 : 0);
        const next = cur.slice(0, Math.max(3, fxCount));
        while (next.length < Math.max(3, fxCount)) next.push(0);
        next[i] = next[i] ? 0 : 1;
        g.edit([O.set(['tracks', t, 'sendPre'], next)], 'SEND PRE-FADER');
      };
      const addBus = () => {
        if (fxCount >= maxFx) return;
        const nextFx = (s.fx || []).concat([{ type: 'OFF', p: [50, 50, 50, 50], ret: 70, sync: 0, div: 0, feed: 0 }]);
        const ops = [O.set(['fx'], nextFx)];
        if (Array.isArray(s.fxOrder) && s.fxOrder.length === fxCount) ops.push(O.set(['fxOrder'], s.fxOrder.concat([fxCount])));
        g.edit(ops, 'ADD SEND BUS');
      };
      mods.push({
        id: 'ff-vca',
        name: 'VCA & Buses',
        sections: [{
          w: [3, 4, 5],
          body: () => h('div', { class: 'ff-vca' },
            gs.length ? h('div', { class: 'ff-vcalist' }, gs.slice(0, 4).map((grp, k) => knob({
              id: 'gvca' + k,
              label: (grp.name || ('Group ' + (k + 1))) + ' VCA',
              min: 0,
              max: 200,
              def: 100,
              value: grp.vca ?? 100,
              color: '#4d5358',
              shape: 'cap',
              format: v => Math.round(v) + '%',
              set: (v, id) => g.edit([O.set(['groups', k, 'vca'], v)], 'GROUP VCA', id),
              done: g.paint,
            }))) : h('p', { class: 'ff-mhint' }, 'Add a group in Where it goes for VCA faders'),
            h('div', { class: 'ff-busacts' },
              tr && h('label', { class: 'ff-inline' }, 'Track VCA ',
                h('select', { class: 'pl-pick', 'aria-label': 'Track VCA group', onchange: e => g.edit([O.set(['tracks', g.U.t, 'vca'], +e.target.value)], 'TRACK VCA') },
                  [h('option', { value: '0', selected: !(tr.vca | 0) }, 'None'), ...gs.map((grp, k) => h('option', { value: String(k + 1), selected: (tr.vca | 0) === k + 1 }, grp.name || ('Group ' + (k + 1))))])),
              h('span', { class: 'ff-businfo' }, fxCount + ' / ' + maxFx + ' buses'),
              fxCount < maxFx && h('button', { type: 'button', class: 'pl-b', onclick: addBus }, icon('plus', 14), 'Add send bus')),
            tr && fxCount > 0 && h('div', { class: 'ff-prewrap' }, Array.from({ length: fxCount }, (_, i) => h('button', {
              type: 'button',
              class: 'lamp',
              style: { '--l': '#ffd023' },
              'aria-pressed': String(sendPre(g.U.t, i)),
              title: 'Toggle Pre/Post-fader send for Bus ' + String.fromCharCode(65 + i),
              onclick: () => togglePre(g.U.t, i),
            }, 'Pre ' + String.fromCharCode(65 + i))))),
        }],
      });
    }
    return mods;
  });

  // ======================================================================= Sound plug: Free-Form Linear Editor
  window.S88Daw.plug('sound', g => {
    const t = g.U.t, tr = S().tracks[t];
    if (!tr || !tr.free) return [];
    const s = S(), c = g.color(t), tb = tr.timeBase || 'SECONDS', fps = tr.fps || 30;
    const st = ffUi(), clips = Array.isArray(tr.freeClips) ? tr.freeClips : [];
    const ci = clamp(st.clip | 0, 0, Math.max(0, clips.length - 1));
    const sel = clips[ci] || null;

    const totalSec = songDurSec();
    const totalTB = Math.max(tb === 'BEATS' ? 8 : 4, FF.fromSeconds(totalSec, tb, s));
    const snapVal = v => (st.snap ? (tb === 'BEATS' ? Math.round(v * 4) / 4 : Math.round(v * 10) / 10) : v);

    const addClip = () => {
      const start = tb === 'BEATS' ? 0 : 0.25;
      const dur = tb === 'BEATS' ? 8 : 4;
      const clip = tr.freeKind === 'AUDIO'
        ? { name: 'Clip ' + (clips.length + 1), start, dur, offset: 0, rate: 1, pitchSemi: 0, gainDb: 0, fadeIn: 0.05, fadeOut: 0.05, fadeCurve: 'EQUAL', media: ((M.takes || [])[0] || {}).id || 1 }
        : { name: 'Phrase ' + (clips.length + 1), start, dur, offset: 0, rate: 1, pitchSemi: 0, gainDb: 0, fadeIn: 0, fadeOut: 0, fadeCurve: 'EQUAL', notes: [{ t: 0, dur: tb === 'BEATS' ? 1 : 0.5, pitch: 60, vel: 100, chan: 0, bend: 0 }, { t: tb === 'BEATS' ? 1.5 : 0.75, dur: tb === 'BEATS' ? 1 : 0.5, pitch: 64, vel: 96, chan: 0, bend: 0 }] };
      C.exec('free.clipAdd', { t, clip });
      g.paint();
    };

    const stripBody = (W) => {
      const width = Math.max(320, Math.round(W || 640));
      const xOf = v => (v / totalTB) * width;
      const vOf = x => clamp((x / width) * totalTB, 0, totalTB * 1.25);

      const ruler = h('div', { class: 'ff-ruler', 'aria-label': 'Timeline ruler' });
      const ticks = Math.min(16, Math.max(4, Math.floor(width / 72)));
      for (let i = 0; i <= ticks; ++i) {
        const val = (i / ticks) * totalTB;
        ruler.append(h('span', { style: { left: ((i / ticks) * 100).toFixed(2) + '%' } }, FF.formatTime(val, tb, s, fps)));
      }
      // Show song markers on ruler.
      for (const mk of s.markers || []) {
        const ms = FF.markerToSeconds(mk, s);
        const mv = FF.fromSeconds(ms, tb, s);
        if (mv > totalTB * 1.05) continue;
        ruler.append(h('i', { class: 'ff-mk', title: mk.name || 'Marker', style: { left: ((mv / totalTB) * 100).toFixed(2) + '%' } }));
      }

      const lane = h('div', { class: 'ff-lane', role: 'region', 'aria-label': 'Free-form clips lane' });
      clips.forEach((cl, idx) => {
        const cv = h('canvas', { class: 'ff-cv' });
        const pxW = Math.max(26, (cl.dur / totalTB) * width);
        const el = h('div', {
          class: 'ff-clip' + (idx === ci ? ' on' : '') + (cl.mute ? ' off' : ''),
          style: { left: xOf(cl.start).toFixed(1) + 'px', width: pxW.toFixed(1) + 'px', '--c': cl.color || c },
          title: (cl.name || 'Clip') + ' · ' + FF.formatTime(cl.start, tb, s, fps),
          onpointerdown: ev => {
            if (ev.button || ev.target.classList.contains('ff-edge')) return;
            ev.preventDefault();
            st.clip = idx;
            const x0 = ev.clientX, was = O.clone(cl), id = 'ffmv' + performance.now();
            el.setPointerCapture(ev.pointerId);
            P.dragging = true;
            const move = q => {
              const dt = vOf(xOf(was.start) + (q.clientX - x0)) - was.start;
              const nextStart = Math.max(0, snapVal(was.start + dt));
              el.style.left = xOf(nextStart).toFixed(1) + 'px';
              C.exec('free.clipMove', { t, id: was.id, start: nextStart, was }, { merge: id });
            };
            const end = () => {
              el.removeEventListener('pointermove', move);
              el.removeEventListener('pointerup', end);
              el.removeEventListener('pointercancel', end);
              P.dragging = false;
              g.paint();
            };
            el.addEventListener('pointermove', move);
            el.addEventListener('pointerup', end);
            el.addEventListener('pointercancel', end);
          },
        },
        cv,
        h('span', { class: 'ff-clbl' }, cl.name || (tr.freeKind === 'AUDIO' ? 'Audio' : 'MIDI')),
        h('i', {
          class: 'ff-edge l',
          title: 'Trim start (non-destructive offset)',
          onpointerdown: ev => {
            if (ev.button) return;
            ev.preventDefault();
            ev.stopPropagation();
            st.clip = idx;
            const x0 = ev.clientX, was = O.clone(cl), id = 'ffrl' + performance.now();
            const grip = ev.currentTarget;
            grip.setPointerCapture(ev.pointerId);
            P.dragging = true;
            const move = q => {
              const d = snapVal(vOf(xOf(was.start) + (q.clientX - x0)) - was.start);
              const nextStart = clamp(was.start + d, 0, was.start + was.dur - 0.05);
              const delta = nextStart - was.start;
              const nextDur = Math.max(0.05, was.dur - delta);
              const nextOff = Math.max(0, (was.offset || 0) + delta * (was.rate || 1));
              C.exec('free.clipResize', { t, id: was.id, start: nextStart, dur: nextDur, offset: nextOff, was }, { merge: id });
            };
            const end = () => {
              grip.removeEventListener('pointermove', move);
              grip.removeEventListener('pointerup', end);
              grip.removeEventListener('pointercancel', end);
              P.dragging = false;
              g.paint();
            };
            grip.addEventListener('pointermove', move);
            grip.addEventListener('pointerup', end);
            grip.addEventListener('pointercancel', end);
          },
        }),
        h('i', {
          class: 'ff-edge r',
          title: 'Resize clip end',
          onpointerdown: ev => {
            if (ev.button) return;
            ev.preventDefault();
            ev.stopPropagation();
            st.clip = idx;
            const x0 = ev.clientX, was = O.clone(cl), id = 'ffrr' + performance.now();
            const grip = ev.currentTarget;
            grip.setPointerCapture(ev.pointerId);
            P.dragging = true;
            const move = q => {
              const d = (q.clientX - x0) / width * totalTB;
              const nextDur = Math.max(0.05, snapVal(was.dur + d));
              C.exec('free.clipResize', { t, id: was.id, dur: nextDur, was }, { merge: id });
            };
            const end = () => {
              grip.removeEventListener('pointermove', move);
              grip.removeEventListener('pointerup', end);
              grip.removeEventListener('pointercancel', end);
              P.dragging = false;
              g.paint();
            };
            grip.addEventListener('pointermove', move);
            grip.addEventListener('pointerup', end);
            grip.addEventListener('pointercancel', end);
          },
        }));
        queueMicrotask(() => clipPicture(cv, cl, tr, pxW, 60));
        lane.append(el);
      });

      const toolbar = h('div', { class: 'ff-bar' },
        choice('Timebase', [['BEATS', 'Beats'], ['SECONDS', 'Seconds'], ['SMPTE', 'SMPTE']], tb, v => {
          C.exec('track.setTimeBase', { t, timeBase: v, convert: true });
          setRulerMode(v);
          g.paint();
        }),
        tb === 'SMPTE' && h('select', {
          class: 'pl-pick ff-fps',
          'aria-label': 'SMPTE frame rate',
          onchange: e => { C.exec('track.setTimeBase', { t, timeBase: 'SMPTE', fps: +e.target.value, convert: false }); g.paint(); },
        }, FF.SMPTE_RATES.map(r => h('option', { value: String(r), selected: Math.abs(fps - r) < 0.05 }, r + ' fps'))),
        h('select', {
          class: 'pl-pick ff-auto',
          'aria-label': 'Automation mode',
          onchange: e => { C.exec('track.autoMode', { t, autoMode: e.target.value }); g.paint(); },
        }, FF.AUTO_MODES.map(m => h('option', { value: m, selected: (tr.autoMode || 'READ') === m }, m))),
        h('button', { type: 'button', class: 'pl-b pl-q', 'aria-pressed': String(!!st.snap), onclick: () => { st.snap = st.snap ? 0 : 1; g.paint(); } }, st.snap ? 'Grid' : 'Free'),
        h('button', { type: 'button', class: 'pl-b pl-q', onclick: addClip }, icon('plus', 14), 'Clip'),
        h('button', { type: 'button', class: 'pl-b pl-q', onclick: e => markerMenu(e.currentTarget, sel ? FF.toSeconds(sel.start, tb, s) : 0, g.paint) }, 'Markers'),
        sel && h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => { C.exec('free.clipSplit', { t, id: sel.id, at: sel.start + sel.dur * 0.5 }); g.paint(); } }, 'Split'),
        sel && h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => { C.exec('free.clipRemove', { t, id: sel.id }); g.paint(); } }, 'Remove'));

      return h('div', { class: 'ff-wrap' }, toolbar, ruler, lane);
    };

    const mods = [{
      id: 'ff-timeline',
      first: true,
      name: (tr.freeKind === 'AUDIO' ? 'Free-Form Audio' : 'Free-Form MIDI') + ' · ' + timeBaseBadge(tb),
      sections: [{ w: [4, 6, 8], body: stripBody }],
    }];

    if (sel) {
      const warpBar = () => {
        const pts = FF.normalizeWarpPts(sel.warpPts || []);
        const box = h('div', {
          class: 'ff-warp',
          title: 'Click to add warp marker [src -> dst]',
          onclick: ev => {
            const r = box.getBoundingClientRect();
            const u = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
            const v = clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0, 1);
            const next = pts.concat([[+(u * sel.dur).toFixed(3), +(v * sel.dur).toFixed(3)]]);
            C.exec('free.clipWarp', { t, id: sel.id, warpPts: next });
            g.paint();
          },
        });
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 100 40');
        svg.setAttribute('preserveAspectRatio', 'none');
        let d = 'M0 40';
        for (let i = 0; i <= 24; ++i) {
          const u = i / 24, dst = FF.warpSrcToDst(pts, u * sel.dur);
          d += `L${(u * 100).toFixed(1)} ${(40 - clamp(dst / sel.dur, 0, 1) * 40).toFixed(1)}`;
        }
        svg.innerHTML = `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
        box.append(svg);
        pts.forEach((p, idx) => {
          const dot = h('button', {
            type: 'button',
            class: 'ff-wpt',
            style: { left: clamp((p[0] / sel.dur) * 100, 0, 100) + '%', top: clamp((1 - p[1] / sel.dur) * 100, 0, 100) + '%' },
            title: `${p[0].toFixed(2)} -> ${p[1].toFixed(2)} (double-click to remove)`,
            ondblclick: ev => {
              ev.stopPropagation();
              const next = pts.filter((_, i) => i !== idx);
              C.exec('free.clipWarp', { t, id: sel.id, warpPts: next });
              g.paint();
            },
          });
          box.append(dot);
        });
        return h('div', { class: 'ff-warpwrap' }, box, h('div', { class: 'ff-warprow' },
          h('small', null, pts.length + ' warp pt' + (pts.length === 1 ? '' : 's')),
          pts.length > 0 && h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => { C.exec('free.clipWarp', { t, id: sel.id, warpPts: [] }); g.paint(); } }, 'Clear')));
      };

      const setC = (key, val, id) => { C.exec('free.clipSet', { t, id: sel.id, set: { [key]: val } }, { merge: id }); };
      mods.push({
        id: 'ff-clip',
        name: sel.name || 'Clip',
        sections: [{
          w: [3, 4, 5],
          body: () => h('div', { class: 'ff-cset' },
            h('div', { class: 'ff-read' },
              h('span', null, 'Start ' + FF.formatTime(sel.start, tb, s, fps)),
              h('span', null, 'Dur ' + sel.dur.toFixed(2) + (tb === 'BEATS' ? ' b' : ' s')),
              h('span', null, 'Offset ' + (sel.offset || 0).toFixed(2))),
            h('div', { class: 'ff-crls' },
              knob({ id: 'ff.gain', label: 'Gain', min: -36, max: 18, step: 0.5, def: 0, mid: true, value: sel.gainDb || 0, color: c, shape: 'cap', format: v => (v > 0 ? '+' : '') + v.toFixed(1) + ' dB', set: (v, id) => setC('gainDb', v, id), done: g.paint }),
              knob({ id: 'ff.rate', label: 'Rate', min: 0.25, max: 4, step: 0.05, def: 1, value: sel.rate || 1, color: c, shape: 'cap', format: v => v.toFixed(2) + 'x', set: (v, id) => setC('rate', v, id), done: g.paint }),
              knob({ id: 'ff.pitch', label: 'Pitch', min: -24, max: 24, step: 0.5, def: 0, mid: true, value: sel.pitchSemi || 0, color: c, shape: 'cap', format: v => (v > 0 ? '+' : '') + v.toFixed(1) + ' st', set: (v, id) => setC('pitchSemi', v, id), done: g.paint }),
              knob({ id: 'ff.fin', label: 'Fade in', min: 0, max: Math.max(0.1, sel.dur), step: 0.01, def: 0, value: sel.fadeIn || 0, color: c, shape: 'cap', format: v => v.toFixed(2), set: (v, id) => setC('fadeIn', v, id), done: g.paint }),
              knob({ id: 'ff.fout', label: 'Fade out', min: 0, max: Math.max(0.1, sel.dur), step: 0.01, def: 0, value: sel.fadeOut || 0, color: c, shape: 'cap', format: v => v.toFixed(2), set: (v, id) => setC('fadeOut', v, id), done: g.paint })),
            h('div', { class: 'ff-busacts' },
              h('select', { class: 'pl-pick', 'aria-label': 'Fade curve', onchange: e => { setC('fadeCurve', e.target.value); g.paint(); } },
                FF.FADE_CURVES.map(cv => h('option', { value: cv, selected: (sel.fadeCurve || 'EQUAL') === cv }, cv))),
              h('button', { type: 'button', class: 'lamp', style: { '--l': '#4fe08a' }, 'aria-pressed': String(!!sel.loop), onclick: () => { setC('loop', sel.loop ? 0 : 1); g.paint(); } }, 'Loop'),
              h('button', { type: 'button', class: 'lamp', style: { '--l': '#ff6a55' }, 'aria-pressed': String(!!sel.mute), onclick: () => { setC('mute', sel.mute ? 0 : 1); g.paint(); } }, 'Mute')),
            warpBar()),
        }],
      });

      if (tr.freeKind === 'MIDI') {
        const notes = Array.isArray(sel.notes) ? sel.notes : [];
        const lo = 48, hi = 84;
        mods.push({
          id: 'ff-notes',
          name: 'Continuous Notes',
          sections: [{
            w: [3, 4, 5],
            body: () => {
              const grid = h('div', {
                class: 'ff-roll',
                role: 'application',
                'aria-label': 'Free-form MIDI note editor',
                onclick: ev => {
                  if (ev.target.classList.contains('ff-note')) return;
                  const r = grid.getBoundingClientRect();
                  const u = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 0.96);
                  const v = clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0, 1);
                  const pitch = clamp(Math.round(lo + v * (hi - lo)), 0, 127);
                  C.exec('free.noteAdd', { t, id: sel.id, note: { t: +(u * sel.dur * (sel.rate || 1)).toFixed(3), dur: +(Math.max(0.1, sel.dur * 0.12)).toFixed(3), pitch, vel: 100, chan: 0, bend: 0 } });
                  g.paint();
                },
              });
              const span = Math.max(0.01, sel.dur * (sel.rate || 1));
              notes.forEach((n, ni) => {
                const left = clamp((n.t / span) * 100, 0, 99);
                const nw = clamp((n.dur / span) * 100, 2, 100 - left);
                const top = clamp((1 - (n.pitch - lo) / (hi - lo)) * 90, 0, 90);
                grid.append(h('button', {
                  type: 'button',
                  class: 'ff-note' + (st.note === ni ? ' on' : ''),
                  style: { left: left.toFixed(2) + '%', width: nw.toFixed(2) + '%', top: top.toFixed(2) + '%', '--c': c },
                  title: `${M.noteName ? M.noteName(n.pitch) : n.pitch} @ ${n.t.toFixed(2)} (double-click to remove)`,
                  onclick: ev => { ev.stopPropagation(); st.note = ni; g.paint(); },
                  ondblclick: ev => { ev.stopPropagation(); C.exec('free.noteRemove', { t, id: sel.id, i: ni }); g.paint(); },
                }));
              });
              return h('div', { class: 'ff-noteswrap' }, grid, h('small', null, notes.length + ' notes · click lane to add, double-click note to remove'));
            },
          }],
        });
      }
    }

    return mods;
  });
}

window.S88DawFreeForm = {
  timeBaseBadge,
  clipPicture,
  meterStrip,
  updateMeters,
  rulerMode,
  setRulerMode,
  markerMenu,
  songDurSec,
};
})();
