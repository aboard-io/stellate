// STELLATE 88 HI-RES: The five Play Studios (SOLAR SYSTEM, THE BANDSTAND, SOUND GARDEN, STORYBOARD, POCKET INSTRUMENT).
// Drawn inside STUDIOS via V.playStudio.draw(id, x, y, w, h, sideW) called from v-studio-tools.js.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;
const H = window.S88Chords, Doc = window.S88Doc, Host = window.S88Host;
const clamp = Host.clamp;
const VA = /** @type {any} */ (V), AA = /** @type {any} */ (A);
const ps = () => AA.playState;

/** Track color safely indexed @param {number} t @returns {Colour} */
const tCol = t => G.TRACK[t % 8];

/** Common top transport & song panel for Play Studios' right sidebar
 * @param {number} x @param {number} y @param {number} w @param {{ own?: boolean, showRec?: boolean, extra?: { id: string, cmd: string, label: string, icon: string, primary?: boolean, col?: Colour } }} [opts] */
function songPanel(x, y, w, opts = {}) {
  const rows = opts.showRec || opts.extra ? 3 : 2;
  const ph = 32 + 30 + rows * K.ROW;
  const p = K.Panel(x, y, w, ph, 'THE SONG', { own: 'amber', icon: 'play' });
  // (a studio that makes its own notes plays alone: PLAY there does not start the song)
  const own = !!opts.own, playing = own ? !!ps().data.run : A.playing();
  K.button('stu.play', p.x, p.y, p.w, 24, {
    cmd: own ? 'play.run' : playing ? 'transport.stop' : 'transport.loop',
    label: playing ? 'STOP' : 'PLAY',
    icon: playing ? 'stop' : 'play',
    primary: !playing,
    font: 'ui',
  });
  let yy = p.y + 30;
  const half = Math.floor((p.w - 6) / 2);
  K.field('ps.bpm', p.x, yy, half, K.H, Object.assign(C.bind('song.bpm', {}), { label: 'BPM' }));
  K.pick('ps.key', p.x + half + 6, yy, p.w - half - 6, K.H, Object.assign(C.bind('song.key', {}), { label: 'KEY' }));
  yy += K.ROW;
  K.pick('ps.scale', p.x, yy, p.w, K.H, Object.assign(C.bind('song.scale', {}), { label: 'SCALE' }));
  yy += K.ROW;
  if (opts.showRec) {
    const rec = !!C.describe('transport.rec', {}).on;
    K.button('ps.rec', p.x, yy, p.w, K.H, { cmd: 'transport.rec', label: rec ? 'RECORDING' : 'REC LOOP', icon: 'rec', on: rec, col: 'rec' });
  } else if (opts.extra) {
    const e = opts.extra;
    K.button(e.id, p.x, yy, p.w, K.H, { cmd: e.cmd, label: e.label, icon: e.icon, primary: !!e.primary, col: e.col });
  }
  return ph;
}

// ======================================================================= 1. SOLAR SYSTEM
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawSolar(x, y, w, h, sx, sw) {
  const api = ps(), st = api.data.solar, now = K.now();
  api.tickSolar(now);
  const chs = api.ensureChords(), ch = chs[st.chordIdx % chs.length], chName = H.name(ch, M.song);

  K.Canvas('ps.solar.cv', x, y, w, h, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const cx = inner.x + inner.w / 2, cy = inner.y + inner.h / 2;
      const maxR = Math.max(48, Math.floor(Math.min(inner.w, inner.h) * 0.45));
      const sunR = Math.max(22, Math.min(34, Math.floor(maxR * 0.2)));

      // subtle background rings and vertical 12-o'clock trigger beam
      G.line(cx, cy - maxR - 6, cx, cy - sunR - 2, 'amber', 2);
      G.disc(cx, cy - maxR - 6, 3, 'amber');
      K.elide('ps.sol.beam', cx - 36, inner.y + 10, 72, 'BEAT BEAM', 'amber', 'small', 'center');

      // draw orbital rings and radial spokes per planet
      /** @type {{ pl: any, px: number, py: number, r: number }[]} */ const placed = [];
      for (const pl of st.planets) {
        const tr = M.song.tracks[pl.t];
        if (!tr) continue;
        const r = Math.round(sunR + 14 + (maxR - sunR - 18) * pl.radius);
        const col = tr.mute ? 'g4' : tCol(pl.t);
        G.ring(cx, cy, r, tr.mute ? 'g3' : (G.look === 'smooth' ? 'mBorder' : 'g4'), 1);
        for (let k = 0; k < pl.steps; ++k) {
          const a = (k / pl.steps) * Math.PI * 2 - Math.PI / 2;
          G.disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, tr.mute ? 'g3' : 'g6');
        }
        const pa = pl.angle - Math.PI / 2;
        const px = cx + Math.cos(pa) * r, py = cy + Math.sin(pa) * r;
        placed.push({ pl, px, py, r });
        const lit = now - pl.flash < 260;
        if (lit && !tr.mute) G.ring(px, py, 14, 'white', 2);
        const pr = pl.t === U.track ? 10 : 8;
        G.disc(px, py, pr + 1, 'black');
        G.disc(px, py, pr, col);
        K.elide('ps.sol.pl' + pl.t, px - 28, py + pr + 8, 56, tr.name.slice(0, 8), tr.mute ? 'g5' : 'white', 'small', 'center');
      }

      // glowing sun at center = active chord
      const pulse = now - st.sunPulse < 320;
      G.ring(cx, cy, sunR + (pulse ? 7 : 4), 'amber', pulse ? 2 : 1);
      G.disc(cx, cy, sunR, 'amber');
      K.elide('ps.sol.sunlbl', cx - sunR, cy, sunR * 2, chName, 'black', 'ui', 'center');

      const pickPlanet = (/** @type {number} */ mx, /** @type {number} */ my) => {
        let best = null, bestD = 1e9;
        for (const item of placed) {
          const dp = Math.hypot(mx - item.px, my - item.py);
          if (dp < 24 && dp < bestD) { best = item.pl; bestD = dp; }
        }
        if (best) return best;
        const dist = Math.hypot(mx - cx, my - cy);
        for (const item of placed) {
          const dr = Math.abs(dist - item.r);
          if (dr < 18 && dr < bestD) { best = item.pl; bestD = dr; }
        }
        return best;
      };
      K.region(inner.x, inner.y, inner.w, inner.h, {
        id: 'ps.sol.space', cursor: 'hand', cmd: 'play.solarChord', cmds: ['play.solarChord', 'play.solarOrbit', 'track.mute'], args: { dir: 1 },
        tip: 'Click Sun for next chord (' + chName + '); drag any planet or orbit ring radially; double-click to mute',
        down: (mx, my) => {
          const dSun = Math.hypot(mx - cx, my - cy);
          const drag = /** @type {any} */ (K.drag);
          if (dSun <= sunR + 6) { if (drag) drag.solTarget = -1; return; }
          const hit = pickPlanet(mx, my);
          if (drag) drag.solTarget = hit ? hit.t : -2;
          if (hit) { A.selectTrack(hit.t); Doc.seal(); }
        },
        move: (mx, my) => {
          const drag = /** @type {any} */ (K.drag);
          if (!drag || !drag.moved || drag.solTarget == null || drag.solTarget < 0) return;
          const dist = Math.hypot(mx - cx, my - cy);
          const norm = clamp((dist - sunR - 14) / Math.max(1, maxR - sunR - 18), 0.22, 0.94);
          C.exec('play.solarOrbit', { t: drag.solTarget, radius: norm }, { merge: 'ps.sol.o' + drag.solTarget });
        },
        up: () => { Doc.seal(); },
        click: (mx, my, d) => {
          if (d && d.moved) return;
          if (Math.hypot(mx - cx, my - cy) <= sunR + 6) C.exec('play.solarChord', { dir: 1 });
        },
        dbl: (mx, my) => {
          const hit = pickPlanet(mx, my);
          if (hit) C.exec('track.mute', { t: hit.t });
        },
      });

      // bottom status legend inside canvas
      const footY = inner.y + inner.h - 10;
      K.elide('ps.sol.foot', inner.x + 8, footY, inner.w - 16, 'CHORD ' + (st.chordIdx % chs.length + 1) + '/' + chs.length + ': ' + chName + ' · DRAG PLANETS TO SHAPE ORBITS', 'g11', 'small');
    },
  });

  // right sidebar
  const sh = songPanel(sx, y, sw, { own: true, extra: { id: 'ps.sol.commit', cmd: 'play.solarCommit', label: 'COMMIT TO SONG', icon: 'check', primary: true } });
  const oy = y + sh + 8, oh = Math.max(120, h - sh - 8);
  const op = K.Panel(sx, oy, sw, oh, 'ORBITS & SUN', { own: 'amber', icon: 'noteOrbit' });
  let yy = op.y;
  const half = Math.floor((op.w - 4) / 2);
  K.button('ps.sol.prev', op.x, yy, half, K.H, { cmd: 'play.solarChord', args: { dir: -1 }, label: 'PREV CHORD', icon: null });
  K.button('ps.sol.next', op.x + half + 4, yy, op.w - half - 4, K.H, { cmd: 'play.solarChord', args: { dir: 1 }, label: 'NEXT CHORD', icon: null });
  yy += K.ROW + 4;
  for (const pl of st.planets) {
    const tr = M.song.tracks[pl.t];
    if (!tr || yy + K.H > op.y + op.h) break;
    const bw = op.w - 52;
    K.button('ps.sol.tr' + pl.t, op.x, yy, bw, K.H, {
      cmd: 'track.select', args: { t: pl.t },
      label: tr.name.slice(0, 10) + ' · ' + pl.steps + ' HITS',
      icon: null, align: 'left', on: pl.t === U.track, col: tCol(pl.t),
    });
    K.button('ps.sol.m' + pl.t, op.x + bw + 4, yy, 48, K.H, {
      cmd: 'track.mute', args: { t: pl.t },
      label: tr.mute ? 'OFF' : 'ON', icon: null, on: !tr.mute, col: tr.mute ? 'rec' : 'play',
    });
    yy += K.ROW;
  }
}

// ======================================================================= 2. THE BANDSTAND
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawBandstand(x, y, w, h, sx, sw) {
  const api = ps(), bd = api.data.band, now = K.now();
  const cueH = 34, cvH = Math.max(120, h - cueH - 6);

  K.Canvas('ps.band.cv', x, y, w, cvH, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const cx = inner.x + inner.w / 2;
      const topY = inner.y + 20, botY = inner.y + inner.h - 24;
      const stageH = Math.max(60, botY - topY);

      // acoustic depth arcs & perspective stage floor
      const arcCol = G.look === 'smooth' ? 'mBorder' : 'g3';
      G.line(cx, topY, cx, botY, arcCol, 1);
      [0.25, 0.55, 0.85].forEach((frac, idx) => {
        const ry = topY + Math.round(stageH * frac);
        G.line(inner.x + 12, ry, inner.x + inner.w - 12, ry, arcCol, 1);
        K.elide('ps.bd.d' + idx, inner.x + 14, ry - 7, 92, ['BACK · HALL', 'MID · ROOM', 'FRONT · DRY'][idx], 'g6', 'small');
      });
      K.elide('ps.bd.l', inner.x + 10, inner.y + 10, 44, 'LEFT', 'g8', 'small');
      K.elide('ps.bd.c', cx - 32, inner.y + 10, 64, 'STAGE CENTER', 'amber', 'small', 'center');
      K.elide('ps.bd.r', inner.x + inner.w - 54, inner.y + 10, 44, 'RIGHT', 'g8', 'small', 'right');

      // draw each real song track as a draggable musician token (+ live Jam peer presence badges!)
      const jam = AA.jam, jamPeers = jam && jam.state.connected ? jam.peersList() : [];
      const n = Math.min(8, M.song.tracks.length);
      /** @type {{ t: number, px: number, py: number, rad: number }[]} */ const players = [];
      for (let t = 0; t < n; ++t) {
        const tr = M.song.tracks[t], pos = api.stageCoord(t);
        // fan out tracks that are still at default center pan=0 in a wide readable arc
        const u = n > 1 ? t / (n - 1) : 0.5;
        const spreadX = pos.pan === 0 ? (u * 2 - 1) * 0.82 : pos.x;
        const spreadY = pos.pan === 0 ? clamp(0.42 + (t % 2 ? 0.24 : -0.14), 0.14, 0.86) : pos.y;
        const px = inner.x + 40 + ((spreadX + 1) * 0.5) * Math.max(1, inner.w - 80);
        const py = topY + (1 - spreadY) * stageH;
        const en = tr.mute ? 0 : (bd.energy[t] != null ? bd.energy[t] : 2);
        const col = tr.mute ? 'g4' : tCol(t);
        const rad = en === 3 ? 16 : en === 2 ? 13 : 10;
        players.push({ t, px, py, rad });

        if (!tr.mute && (A.playing() || en === 3)) {
          const beatPulse = 3 + Math.round(Math.abs(Math.sin(now * 0.006 + t)) * 5);
          G.ring(px, py, rad + beatPulse, col, 1);
        }
        if (t === U.track) G.ring(px, py, rad + 3, 'white', 1);
        G.disc(px, py, rad + 1, 'black');
        G.disc(px, py, rad, col);
        const shortEn = ['--', 'SP', 'PK', 'SO'][en] || 'PK';
        K.elide('ps.bd.e' + t, px - 12, py, 24, shortEn, 'black', 'small', 'center');
        K.elide('ps.bd.n' + t, px - 34, py + rad + 9, 68, tr.name.slice(0, 9), tr.mute ? 'g5' : 'white', 'small', 'center');
        const here = jamPeers.filter((/** @type {any} */ p) => (p.track | 0) === t);
        if (here.length) {
          const tag = here.map((/** @type {any} */ p) => String(p.name || 'PEER').slice(0, 8)).slice(0, 2).join('+');
          const tw = Math.min(82, Math.ceil(G.tw(tag, 'small')) + 10);
          G.rfill(px - tw / 2, py - rad - 16, tw, 12, G.look === 'smooth' ? 4 : 0, here[0].color || 'plus');
          K.elide('ps.bd.jp' + t, px - tw / 2 + 2, py - rad - 10, tw - 4, tag, 'black', 'small', 'center');
        }
      }

      const pickPlayer = (/** @type {number} */ mx, /** @type {number} */ my) => {
        let best = -1, bestD = 30;
        for (const p of players) {
          const d = Math.hypot(mx - p.px, my - p.py);
          if (d < bestD) { best = p.t; bestD = d; }
        }
        return best;
      };
      K.region(inner.x, inner.y, inner.w, inner.h, {
        id: 'ps.bd.stage', cursor: 'hand', cmd: 'play.stagePos', cmds: ['play.stagePos', 'play.stageEnergy'], args: { t: U.track },
        tip: 'Drag any musician across the stage for stereo pan and hall depth; click a player to cycle energy',
        down: (mx, my) => {
          const hit = pickPlayer(mx, my);
          const drag = /** @type {any} */ (K.drag);
          const t = hit >= 0 ? hit : U.track;
          if (drag) { drag.bdTrack = t; drag.bdHit = hit >= 0; }
          A.selectTrack(t);
          Doc.seal();
        },
        move: (mx, my) => {
          const drag = /** @type {any} */ (K.drag);
          if (!drag || !drag.moved || drag.bdTrack == null) return;
          const nx = clamp(((mx - (inner.x + 36)) / Math.max(1, inner.w - 72)) * 2 - 1, -1, 1);
          const frontness = clamp((my - topY) / Math.max(1, stageH), 0.04, 0.96);
          C.exec('play.stagePos', { t: drag.bdTrack, x: nx, y: 1 - frontness }, { merge: 'ps.bd.mv' + drag.bdTrack });
        },
        up: () => { Doc.seal(); },
        click: (mx, my, d) => {
          if (d && d.moved) return;
          const hit = pickPlayer(mx, my);
          if (hit >= 0) C.exec('play.stageEnergy', { t: hit });
        },
      });
      K.elide('ps.bd.cue', inner.x + 10, inner.y + inner.h - 10, inner.w - 20, 'ACTIVE CUE: ' + bd.cue + ' · DRAG TO MIX IN SPACE · CLICK PLAYER FOR ENERGY', 'g11', 'small');
    },
  });

  // bottom conductor cue bar (uniform no-icon segment set)
  const cueY = y + cvH + 6;
  const cues = ['POCKET', 'BREAK', 'SWELL', 'SOLO', 'FILL'];
  K.Segment('ps.bd.cues', x, cueY, w, 24, {
    items: cues.map(c => ({
      id: 'ps.bd.cue.' + c, cmd: 'play.stageCue', args: { cue: c },
      label: c, icon: null, on: bd.cue === c, col: c === 'FILL' ? 'amber' : c === 'BREAK' ? 'rec' : 'play',
    })),
  });

  // right sidebar
  const sh = songPanel(sx, y, sw);
  const ey = y + sh + 8, eh = Math.max(120, h - sh - 8);
  const ep = K.Panel(sx, ey, sw, eh, 'ENSEMBLE', { own: 'mB', icon: 'vidStadium' });
  let yy = ep.y;
  M.song.tracks.slice(0, 8).forEach((tr, t) => {
    if (yy + K.H > ep.y + ep.h) return;
    const en = tr.mute ? 0 : (bd.energy[t] != null ? bd.energy[t] : 2);
    const bw = ep.w - 64;
    K.button('ps.bd.sel' + t, ep.x, yy, bw, K.H, {
      cmd: 'track.select', args: { t },
      label: tr.name.slice(0, 11), icon: null, align: 'left', on: t === U.track, col: tCol(t),
    });
    K.button('ps.bd.en' + t, ep.x + bw + 4, yy, 60, K.H, {
      cmd: 'play.stageEnergy', args: { t },
      label: api.ENERGY_NAMES[en], icon: null, on: en === 3, col: en === 0 ? 'rec' : en === 3 ? 'amber' : 'play',
    });
    yy += K.ROW;
  });
}

// ======================================================================= 3. SOUND GARDEN
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawGarden(x, y, w, h, sx, sw) {
  const api = ps(), gd = api.data.garden, now = K.now();
  api.tickGarden(now);

  K.Canvas('ps.gd.cv', x, y, w, h, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const gx = inner.x + 34, gw = Math.max(40, inner.w - 42), gy = inner.y + 12, gh = Math.max(40, inner.h - 40);
      const lineCol = G.look === 'smooth' ? 'mBorder' : 'g3';

      // pitch contour lines labeled with real scale notes
      for (let d = 0; d <= 12; d += 2) {
        const ny = 1 - d / 12, ly = gy + Math.round(ny * gh);
        G.line(gx, ly, gx + gw, ly, d % 6 === 0 ? 'g5' : lineCol, 1);
        const nm = H.noteName(api.scaleMidi(d, 4), M.song);
        K.elide('ps.gd.n' + d, inner.x + 2, ly, 30, nm, d % 6 === 0 ? 'amber' : 'g8', 'small');
      }

      // expanding note ripples
      for (const rp of gd.ripples) {
        const age = clamp((now - rp.at) / 750, 0, 1);
        G.ring(gx + rp.x * gw, gy + rp.y * gh, 8 + Math.round(age * 36), rp.col, 1);
      }

      // plants: Chime Stones & Warm Reeds
      for (const p of gd.plants) {
        const px = gx + p.x * gw, py = gy + p.y * gh;
        const lit = now - p.flash < 280;
        if (p.kind === 'REED') {
          const sway = Math.sin(now * 0.003 + p.id) * 4;
          G.line(px, gy + gh, px + sway, py, lit ? 'white' : 'mG', 2);
          G.disc(px + sway, py, lit ? 9 : 7, lit ? 'white' : 'mG');
        } else {
          G.disc(px, py, lit ? 10 : 8, 'black');
          G.disc(px, py, lit ? 9 : 7, lit ? 'white' : 'amber');
          G.disc(px, py, 3, 'ink');
        }
      }

      // autonomous fireflies
      for (const f of gd.flies) {
        const fx = gx + f.x * gw, fy = gy + f.y * gh;
        G.ring(fx, fy, 7, 'amber', 1);
        G.disc(fx, fy, 4, 'white');
      }

      // interactive click region over the whole garden terrain
      K.region(gx, gy, gw, gh, {
        id: 'ps.gd.field', cursor: 'cross', cmd: 'play.gardenTool', args: { tool: gd.tool },
        tip: 'Click terrain to place ' + gd.tool + ' (vertical height sets pitch in ' + M.NOTE_NAMES[M.song.key | 0] + ' ' + M.song.scale + ')',
        click: (mx, my) => { api.gardenTap((mx - gx) / gw, (my - gy) / gh); },
      });

      K.elide('ps.gd.foot', inner.x + 8, inner.y + inner.h - 10, inner.w - 16,
        'BRUSH: ' + gd.tool + ' · ' + gd.plants.length + ' PLANTS · ' + gd.flies.length + ' FIREFLIES · WEATHER: ' + gd.weather, 'g11', 'small');
    },
  });

  // right sidebar
  const sh = songPanel(sx, y, sw, { own: true, extra: { id: 'ps.gd.cap', cmd: 'play.gardenCapture', label: 'CAPTURE LOOP', icon: 'rec', col: 'rec' } });
  const ty = y + sh + 8, th = 32 + 2 * K.ROW;
  const tp = K.Panel(sx, ty, sw, th, 'GARDEN BRUSH', { own: 'mG', icon: 'vidFlower' });
  const tools = ['STONE', 'REED', 'FIREFLY', 'ERASE'];
  const half = Math.floor((tp.w - 4) / 2);
  tools.forEach((t, i) => {
    const bx = tp.x + (i % 2) * (half + 4), by = tp.y + Math.floor(i / 2) * K.ROW;
    K.button('ps.gd.t.' + t, bx, by, i % 2 ? tp.w - half - 4 : half, K.H, {
      cmd: 'play.gardenTool', args: { tool: t }, label: t, icon: null, on: gd.tool === t, col: t === 'ERASE' ? 'rec' : 'mG', ink: t === 'ERASE' ? 'white' : 'black',
    });
  });

  const wy = ty + th + 8, wh = Math.max(90, h - sh - th - 16);
  const wp = K.Panel(sx, wy, sw, wh, 'WEATHER', { own: 'amber', icon: 'vidSunrise' });
  api.WEATHERS.forEach((wt, i) => {
    const bx = wp.x + (i % 2) * (half + 4), by = wp.y + Math.floor(i / 2) * K.ROW;
    K.button('ps.gd.w.' + wt.id, bx, by, i % 2 ? wp.w - half - 4 : half, K.H, {
      cmd: 'play.gardenWeather', args: { preset: wt.id }, label: wt.label, icon: null, on: gd.weather === wt.id, col: 'amber', ink: 'ink',
    });
  });
  if (wp.y + 2 * K.ROW + K.H <= wp.y + wp.h) {
    K.button('ps.gd.clr', wp.x, wp.y + 2 * K.ROW + 4, wp.w, K.H, { cmd: 'play.gardenClear', label: 'REPLANT GROVE', icon: 'newdoc' });
  }
}

// ======================================================================= 4. STORYBOARD
/** Draw miniature scene artwork for each Storyboard panel
 * @param {string} theme @param {number} x @param {number} y @param {number} w @param {number} h */
function drawStoryArt(theme, x, y, w, h) {
  G.fill(x, y, w, h, G.look === 'smooth' ? 'mWell' : 'well');
  const midY = y + Math.round(h * 0.68);
  if (theme === 'DAWN') {
    G.disc(x + Math.round(w * 0.5), midY, Math.min(26, Math.round(h * 0.34)), 'amber');
    G.fill(x, midY, w, y + h - midY, 'g3');
    G.line(x + 8, midY, x + w - 8, midY, 'amber', 1);
  } else if (theme === 'CITY') {
    const bars = [0.35, 0.58, 0.44, 0.72, 0.50, 0.64, 0.38];
    const bw = Math.floor((w - 16) / bars.length);
    bars.forEach((bh, i) => {
      const th = Math.round(h * bh), bx = x + 8 + i * bw, by = y + h - th;
      G.fill(bx + 2, by, Math.max(4, bw - 4), th, i % 2 ? 'mB' : 'g4');
      G.fill(bx + 5, by + 5, 3, 3, 'amber');
    });
  } else if (theme === 'STORM') {
    for (let i = 0; i < 6; ++i) {
      const rx = x + 16 + Math.round((w - 32) * (i / 5));
      G.line(rx, y + 10, rx - 10, y + h - 8, 'mB', 1);
    }
    const cx = x + Math.round(w * 0.52);
    G.poly([[cx + 6, y + 8], [cx - 6, y + Math.round(h * 0.5)], [cx + 4, y + Math.round(h * 0.5)], [cx - 4, y + h - 8]], 'amber', 2);
  } else {
    G.disc(x + Math.round(w * 0.74), y + Math.round(h * 0.34), 11, 'amber');
    G.disc(x + Math.round(w * 0.74) + 4, y + Math.round(h * 0.34) - 2, 9, G.look === 'smooth' ? 'mWell' : 'well');
    [[0.18, 0.28], [0.32, 0.52], [0.48, 0.24], [0.60, 0.60], [0.24, 0.72]].forEach(([fx, fy]) => {
      G.disc(x + Math.round(w * fx), y + Math.round(h * fy), 2, 'white');
    });
  }
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawStoryboard(x, y, w, h, sx, sw) {
  const api = ps(), sb = api.data.story, chs = api.ensureChords(), now = K.now();
  const gap = 8, cw = Math.floor((w - gap) / 2), chH = Math.floor((h - gap) / 2);
  const cols = /** @type {Colour[]} */ (['amber', 'mB', 'mO', 'mP']);

  sb.cards.forEach((card, k) => {
    const cx = x + (k % 2) * (cw + gap), cy = y + Math.floor(k / 2) * (chH + gap);
    const cardW = k % 2 ? w - cw - gap : cw, cardH = k >= 2 ? h - chH - gap : chH;
    const ch = chs[k % chs.length], chName = H.name(ch, M.song);
    const sel = sb.sel === k, lit = now - card.flash < 300;
    const p = K.Panel(cx, cy, cardW, cardH, 'SCENE ' + (k + 1) + ' · ' + card.title, { own: sel ? cols[k] : 'g6' });

    const artH = Math.max(36, p.h - 68);
    drawStoryArt(card.theme, p.x, p.y, p.w, artH);
    if (sel || lit) G.frame(p.x, p.y, p.w, artH, lit ? 'white' : cols[k], 1);
    const badgeBg = G.look === 'smooth' ? 'mWell' : 'well';
    const chW = Math.min(p.w - 12, Math.max(54, Math.ceil(G.tw(chName, 'title')) + 14));
    G.fill(p.x + 4, p.y + 4, chW, 20, badgeBg);
    K.elide('ps.sb.ch' + k, p.x + 10, p.y + 14, chW - 10, chName, 'white', 'title');
    const mdW = Math.min(p.w - 12, Math.max(48, Math.ceil(G.tw(card.mood, 'small')) + 12));
    G.fill(p.x + 4, p.y + artH - 18, mdW, 14, badgeBg);
    K.elide('ps.sb.md' + k, p.x + 10, p.y + artH - 11, mdW - 10, card.mood, 'amber', 'small');
    K.region(p.x, p.y, p.w, artH, {
      id: 'ps.sb.card' + k, cursor: 'finger', cmd: 'play.storySelect', args: { k },
      tip: 'Hear Scene ' + (k + 1) + ' (' + chName + ') and select it',
      click: () => { C.exec('play.storySelect', { k }); },
    });

    const capY = p.y + artH + 14;
    K.elide('ps.sb.cap' + k, p.x + 2, capY, p.w - 4, '"' + card.caption + '"', 'g11', 'ui');

    // uniform 3-button harmonic transform row (no icons)
    const btnY = p.y + p.h - K.H;
    const cs = K.cols(p.x, p.w, ['1fr', '1fr', '1fr'], 4);
    ['BRIGHTER', 'DARKER', 'TWIST'].forEach((mood, j) => {
      K.button('ps.sb.m' + k + '.' + j, cs[j][0], btnY, cs[j][1], K.H, {
        cmd: 'play.storyMood', args: { k, mood }, label: mood, icon: null, font: 'small',
      });
    });
  });

  // right sidebar
  const sh = songPanel(sx, y, sw, { extra: { id: 'ps.sb.write', cmd: 'play.storyKeep', label: 'WRITE TO SONG', icon: 'check', primary: true } });
  const iy = y + sh + 8, ih = Math.max(120, h - sh - 8);
  const card = sb.cards[sb.sel] || sb.cards[0];
  const ip = K.Panel(sx, iy, sw, ih, 'SCENE ' + (sb.sel + 1) + ' NOTES', { own: cols[sb.sel], icon: 'vidInMix' });
  let yy = ip.y;
  K.elide('ps.sb.info1', ip.x, yy + 8, ip.w, card.title + ' · ' + H.name(chs[sb.sel % chs.length], M.song), 'white', 'ui');
  yy += 22;
  K.elide('ps.sb.info2', ip.x, yy + 8, ip.w, card.caption, 'g11', 'small');
  yy += 24;
  K.button('ps.sb.editCap', ip.x, yy, ip.w, K.H, { cmd: 'play.storyCaption', args: { k: sb.sel }, label: 'EDIT CAPTION', icon: 'pencil' });
  yy += K.ROW + 8;
  sb.cards.forEach((cd, k) => {
    if (yy + K.H > ip.y + ip.h) return;
    K.button('ps.sb.go' + k, ip.x, yy, ip.w, K.H, {
      cmd: 'play.storySelect', args: { k },
      label: (k + 1) + '  ' + cd.title + ' · ' + H.name(chs[k % chs.length], M.song),
      icon: null, align: 'left', on: k === sb.sel, col: cols[k],
    });
    yy += K.ROW;
  });
}

// ======================================================================= 5. POCKET INSTRUMENT
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawPocket(x, y, w, h, sx, sw) {
  const api = ps(), pk = api.data.pocket, now = K.now();
  const tr = M.song.tracks[U.track] || M.song.tracks[0];
  const barH = 24, cvY = y + barH + 6, cvH = Math.max(120, h - barH - 6);

  // top surface mode bar (uniform no-icon segment + octave buttons)
  const octW = 92;
  K.Segment('ps.pk.modes', x, y, Math.max(140, w - octW - 8), barH, {
    items: ['HARP', 'RIBBON', 'PADS'].map(m => ({
      id: 'ps.pk.m.' + m, cmd: 'play.pocketMode', args: { mode: m }, label: m, icon: null, on: pk.mode === m, col: 'amber', ink: 'ink',
    })),
  });
  const ox = x + w - octW;
  const ohalf = Math.floor((octW - 4) / 2);
  K.button('ps.pk.octD', ox, y, ohalf, barH, { cmd: 'play.pocketOct', args: { d: -1 }, label: 'OCT-', icon: null, font: 'small' });
  K.button('ps.pk.octU', ox + ohalf + 4, y, octW - ohalf - 4, barH, { cmd: 'play.pocketOct', args: { d: 1 }, label: 'OCT+', icon: null, font: 'small' });

  const pitches = api.pocketPitches();
  const keyPc = M.song.key | 0;
  const col = tCol(U.track);
  const lit = now - pk.activeAt < 260;

  K.Canvas('ps.pk.cv', x, cvY, w, cvH, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      if (pk.mode === 'PADS') {
        const cols = 4, rows = 2, gap = 8;
        const pw = Math.floor((inner.w - gap * (cols + 1)) / cols);
        const ph = Math.floor((inner.h - gap * (rows + 1)) / rows);
        const degNames = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii', 'I+'];
        for (let i = 0; i < 8; ++i) {
          const px = inner.x + gap + (i % cols) * (pw + gap);
          const py = inner.y + gap + Math.floor(i / cols) * (ph + gap);
          const on = lit && pk.activeIdx === i;
          const padCol = tr && tr.mode === 3 ? G.TRACK[i % 8] : (i === 0 || i === 7 ? 'amber' : col);
          G.rfill(px, py, pw, ph, G.look === 'smooth' ? 6 : 0, on ? 'white' : (G.look === 'smooth' ? 'mCard' : 'g2'));
          G.rframe(px, py, pw, ph, G.look === 'smooth' ? 6 : 0, padCol, on ? 2 : 1);
          const title = tr && tr.mode === 3 ? ((tr.kit && tr.kit[i] && tr.kit[i].name) || ('PAD ' + (i + 1))) : (degNames[i] + ' · ' + H.noteName(pitches[i] || 60, M.song));
          K.elide('ps.pk.pd' + i, px + 6, py + ph / 2, pw - 12, title, on ? 'black' : 'white', 'ui', 'center');
          K.region(px, py, pw, ph, {
            id: 'ps.pk.pad' + i, cursor: 'finger', cmd: 'keys.play', args: { n: pitches[i] || 60, tap: true },
            tip: 'Play ' + title + ' (higher tap = brighter expression)',
            down: (mx, my) => { api.pocketPlay(i, (my - py) / Math.max(1, ph)); },
          });
        }
        return;
      }

      // HARP or RIBBON continuous expressive play surface
      const n = Math.max(1, pitches.length);
      const sw2 = inner.w / n;
      for (let i = 0; i < n; ++i) {
        const sx2 = Math.round(inner.x + i * sw2), cw2 = Math.round(inner.x + (i + 1) * sw2) - sx2;
        const midi = pitches[i], root = ((midi % 12) + 12) % 12 === keyPc;
        const on = lit && pk.activeIdx === i;
        if (pk.mode === 'RIBBON') {
          G.fill(sx2 + 1, inner.y + 2, Math.max(2, cw2 - 2), inner.h - 4, on ? 'amber' : root ? 'g3' : 'g2');
          if (on) G.fill(sx2 + 1, inner.y + Math.round(pk.lastY * inner.h) - 2, Math.max(2, cw2 - 2), 4, 'white');
        } else {
          const mx = sx2 + Math.round(cw2 / 2);
          G.line(mx, inner.y + 20, mx, inner.y + inner.h - 16, on ? 'white' : root ? 'amber' : col, on ? 3 : root ? 2 : 1);
          if (on) G.disc(mx, inner.y + Math.round(pk.lastY * inner.h), 7, 'white');
        }
        K.elide('ps.pk.nt' + i, sx2, inner.y + 11, cw2, H.noteName(midi, M.song), on ? 'black' : root ? 'amber' : 'g11', 'small', 'center');
      }
      K.elide('ps.pk.expr', inner.x + 8, inner.y + inner.h - 8, inner.w - 16,
        pk.mode + ' · ' + (tr ? tr.name : '') + ' · DRAG ACROSS TO PLAY, UP FOR EXPRESSION', 'g11', 'small');

      const playAt = (/** @type {number} */ mx, /** @type {number} */ my, /** @type {boolean} */ force) => {
        const idx = clamp(Math.floor((mx - inner.x) / sw2), 0, n - 1);
        const ny = clamp((my - inner.y) / Math.max(1, inner.h), 0, 1);
        if (force || idx !== pk.activeIdx) api.pocketPlay(idx, ny);
        else if (M) M.modWheel = clamp(1 - ny, 0, 1);
      };
      K.region(inner.x, inner.y, inner.w, inner.h, {
        id: 'ps.pk.surf', cursor: 'finger', cmd: 'keys.play', args: { n: pk.lastMidi, tap: true },
        tip: 'Drag across the ' + pk.mode.toLowerCase() + ' to play in key; vertical position controls mod & velocity',
        down: (mx, my) => { playAt(mx, my, true); },
        move: (mx, my) => { if (K.drag) playAt(mx, my, false); },
      });
    },
  });

  // right sidebar: LOOP + TRACKS + PHYSICAL VOICES
  const sh = songPanel(sx, y, sw, { showRec: true });
  const vy = y + sh + 8, vh = 32 + 3 * K.ROW;
  const vp = K.Panel(sx, vy, sw, vh, 'PHYSICAL VOICE', { own: 'amber', icon: 'pSound' });
  const half = Math.floor((vp.w - 4) / 2);
  api.POCKET_VOICES.forEach((v, i) => {
    const bx = vp.x + (i % 2) * (half + 4), by = vp.y + Math.floor(i / 2) * K.ROW;
    K.button('ps.pk.v.' + v.id, bx, by, i % 2 ? vp.w - half - 4 : half, K.H, {
      cmd: 'play.pocketVoice', args: { preset: v.id }, label: v.label, icon: null, on: pk.voice === v.id, col: 'amber', ink: 'ink',
    });
  });

  const ty = vy + vh + 8, th = Math.max(84, h - sh - vh - 16);
  const tp = K.Panel(sx, ty, sw, th, 'ACTIVE TRACK', { own: col, icon: 'piano' });
  let yy = tp.y;
  M.song.tracks.slice(0, 6).forEach((tObj, i) => {
    if (yy + K.H > tp.y + tp.h) return;
    K.button('ps.pk.tr' + i, tp.x, yy, tp.w, K.H, {
      cmd: 'track.select', args: { t: i }, label: tObj.name, icon: null, align: 'left', on: i === U.track, col: tCol(i),
    });
    yy += K.ROW;
  });
}

// ======================================================================= 6. JAM ROOM (MULTIUSER OST)
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawJam(x, y, w, h, sx, sw) {
  const jam = AA.jam, st = jam ? jam.state : { connected: false, room: 'STELLATE-1', mode: 'local', name: 'YOU', color: 'amber', status: 'OFFLINE', opsSent: 0, opsRecv: 0, notesSent: 0, notesRecv: 0, log: [] };
  const peers = jam ? jam.peersList() : [];
  const api = ps();

  K.Canvas('ps.jam.cv', x, y, w, h, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const pad = 12, iw = inner.w - pad * 2;
      // top status banner
      const statusCol = st.connected ? 'plus' : 'g8';
      G.rfill(inner.x + pad, inner.y + pad, iw, 40, G.look === 'smooth' ? 4 : 0, G.look === 'smooth' ? 'mCard' : 'g2');
      G.rframe(inner.x + pad, inner.y + pad, iw, 40, G.look === 'smooth' ? 4 : 0, st.connected ? 'plus' : 'g5');
      G.disc(inner.x + pad + 14, inner.y + pad + 20, 5, statusCol);
      K.elide('ps.jam.st', inner.x + pad + 26, inner.y + pad + 14, iw - 190, 'ROOM ' + st.room + ' · ' + st.status, 'white', 'title');
      K.elide('ps.jam.cnt', inner.x + pad + 26, inner.y + pad + 29, iw - 190, 'OPS ' + st.opsSent + ' OUT / ' + st.opsRecv + ' IN · LIVE NOTES ' + st.notesSent + '/' + st.notesRecv, 'g11', 'small');
      K.elide('ps.jam.pl', inner.x + pad + iw - 154, inner.y + pad + 20, 144, (peers.length + 1) + ' PLAYER' + (peers.length ? 'S' : '') + ' IN ROOM', st.connected ? 'plus' : 'g10', 'ui', 'right');

      // live ensemble presence cards
      const ry = inner.y + pad + 52;
      K.elide('ps.jam.who', inner.x + pad, ry + 6, iw, 'LIVE ENSEMBLE (EVERY PLAYER RUNS THE ENGINE LOCALLY — ZERO AUDIO LAG)', 'amber', 'small');
      const everyone = [{ id: 'me', name: st.name + ' (YOU)', color: st.color, track: U.track | 0 }].concat(peers);
      const cols = Math.min(4, Math.max(2, everyone.length)), cw = Math.floor((iw - (cols - 1) * 8) / cols);
      everyone.slice(0, 8).forEach((pl, i) => {
        const px = inner.x + pad + (i % cols) * (cw + 8), py = ry + 18 + Math.floor(i / cols) * 46;
        const tr = M.song.tracks[pl.track] || M.song.tracks[0];
        G.rfill(px, py, cw, 38, G.look === 'smooth' ? 4 : 0, G.look === 'smooth' ? 'mCard' : 'g2');
        G.rframe(px, py, cw, 38, G.look === 'smooth' ? 4 : 0, pl.color || 'amber');
        G.disc(px + 12, py + 19, 5, pl.color || 'amber');
        K.elide('ps.jam.pn' + i, px + 24, py + 13, cw - 30, String(pl.name), 'white', 'ui');
        K.elide('ps.jam.pt' + i, px + 24, py + 27, cw - 30, 'ON ' + (tr ? tr.name : 'TRACK 1'), 'g11', 'small');
      });

      // shared 8-note live jam pad ribbon
      const padY = ry + 120, padH = 54;
      K.elide('ps.jam.plbl', inner.x + pad, padY - 8, iw, 'LIVE JAM STRIP (NOTES BROADCAST TO EVERY PEER IN THE ROOM)', 'g11', 'small');
      const kw = iw / 8;
      for (let i = 0; i < 8; ++i) {
        const kx = Math.round(inner.x + pad + i * kw), kw1 = Math.round(inner.x + pad + (i + 1) * kw) - kx;
        const midi = api.scaleMidi(i, 4);
        G.rfill(kx + 2, padY, Math.max(4, kw1 - 4), padH, G.look === 'smooth' ? 4 : 0, i === 0 || i === 7 ? 'amber' : (G.look === 'smooth' ? 'mCard' : 'g3'));
        G.rframe(kx + 2, padY, Math.max(4, kw1 - 4), padH, G.look === 'smooth' ? 4 : 0, tCol(U.track));
        K.elide('ps.jam.k' + i, kx + 2, padY + padH / 2, Math.max(4, kw1 - 4), H.noteName(midi, M.song), i === 0 || i === 7 ? 'black' : 'white', 'ui', 'center');
      }
      K.region(inner.x + pad, padY, iw, padH, {
        id: 'ps.jam.strip', cursor: 'finger', cmd: 'keys.play', args: { n: api.scaleMidi(0, 4), tap: true },
        tip: 'Tap or drag to play live notes heard by everyone in the Jam Room',
        down: mx => { const idx = clamp(Math.floor((mx - (inner.x + pad)) / kw), 0, 7); api.playNote(U.track, api.scaleMidi(idx, 4), 104, 320); },
      });

      // recent activity log
      const ly = padY + padH + 14;
      K.elide('ps.jam.lhd', inner.x + pad, ly + 4, iw, 'SESSION LOG', 'g10', 'small');
      const lines = (st.log || []).slice(-4);
      if (!lines.length) K.elide('ps.jam.l0', inner.x + pad, ly + 20, iw, 'Click START JAM to open a local multi-tab room, or P2P INVITE to jam online.', 'g11', 'small');
      else lines.forEach((entry, i) => K.elide('ps.jam.l' + i, inner.x + pad, ly + 20 + i * 14, iw, '· ' + entry.text, 'g11', 'small'));
    },
  });

  // right sidebar
  const sh = songPanel(sx, y, sw, {
    extra: st.connected
      ? { id: 'ps.jam.leave', cmd: 'jam.leave', label: 'LEAVE JAM', icon: 'stop', col: 'rec' }
      : { id: 'ps.jam.join', cmd: 'jam.join', label: 'START JAM', icon: 'pBand', primary: true },
  });
  const cy = y + sh + 8, ch = Math.max(120, h - sh - 8);
  const cp = K.Panel(sx, cy, sw, ch, 'MULTIUSER LINK', { own: st.connected ? 'plus' : 'amber', icon: 'pBand' });
  let yy = cp.y;
  K.button('ps.jam.name', cp.x, yy, cp.w, K.H, { cmd: 'jam.name', label: 'NAME: ' + st.name, icon: 'pencil', align: 'left' }); yy += K.ROW;
  if (st.connected) {
    K.button('ps.jam.sync', cp.x, yy, cp.w, K.H, { cmd: 'jam.sync', label: 'SYNC SONG TO ROOM', icon: 'check' }); yy += K.ROW;
    K.button('ps.jam.splay', cp.x, yy, cp.w, K.H, { cmd: 'jam.syncPlay', label: A.playing() ? 'SYNC STOP ROOM' : 'SYNC PLAY ROOM', icon: 'play', col: 'amber', ink: 'ink' }); yy += K.ROW;
  }
  K.button('ps.jam.offer', cp.x, yy, cp.w, K.H, { cmd: 'jam.offer', label: 'CREATE P2P INVITE', icon: 'link' }); yy += K.ROW;
  K.button('ps.jam.accept', cp.x, yy, cp.w, K.H, { cmd: 'jam.accept', label: 'PASTE P2P CODE', icon: 'import' }); yy += K.ROW;
  if (yy + K.H <= cp.y + cp.h) {
    K.button('ps.jam.relay', cp.x, yy, cp.w, K.H, { cmd: 'jam.join', args: { mode: 'relay' }, label: 'JOIN WS RELAY', icon: 'pBand' });
  }
}

// ======================================================================= 7. HARMONIC SUBWAY
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawSubway(x, y, w, h, sx, sw) {
  const api = ps(), swSt = api.data.subway, stations = api.SUBWAY_STATIONS, lines = api.SUBWAY_LINES, now = K.now();

  K.Canvas('ps.sub.cv', x, y, w, h, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const pxOf = (/** @type {number} */ fx) => inner.x + 28 + fx * Math.max(40, inner.w - 56);
      const pyOf = (/** @type {number} */ fy) => inner.y + 24 + fy * Math.max(40, inner.h - 56);

      // draw all 4 transit lines
      for (const ln of lines) {
        const active = ln.id === swSt.line;
        for (let k = 0; k < ln.stops.length - 1; ++k) {
          const a = stations[ln.stops[k]], b = stations[ln.stops[k + 1]];
          G.line(pxOf(a.x), pyOf(a.y), pxOf(b.x), pyOf(b.y), active ? ln.col : 'g4', active ? 3 : 1);
        }
      }
      // highlight plotted route rails + animated train marker when playing
      if (swSt.route.length > 1) {
        for (let k = 0; k < swSt.route.length - 1; ++k) {
          const a = stations[swSt.route[k]], b = stations[swSt.route[k + 1]];
          G.line(pxOf(a.x), pyOf(a.y), pxOf(b.x), pyOf(b.y), 'white', 2);
        }
        const tIdx = A.playing() ? (Math.floor(now / 1200) % swSt.route.length) : swSt.activeStop % swSt.route.length;
        const cur = stations[swSt.route[tIdx]];
        if (cur) G.rframe(pxOf(cur.x) - 31, pyOf(cur.y) - 15, 62, 30, G.look === 'smooth' ? 14 : 0, 'white', 2);
      }

      // draw chord stations as wide metro pills so extended chord symbols (bVImaj7, IVmaj7) never clip
      /** @type {{ i: number, px: number, py: number }[]} */ const pts = [];
      stations.forEach((st, i) => {
        const px = pxOf(st.x), py = pyOf(st.y), stopPos = swSt.route.indexOf(i);
        pts.push({ i, px, py });
        const col = stopPos >= 0 ? 'amber' : 'g6', pw = 54, ph = 22, rad = G.look === 'smooth' ? 11 : 0;
        G.rfill(px - pw / 2 - 1, py - ph / 2 - 1, pw + 2, ph + 2, rad, 'black');
        G.rfill(px - pw / 2, py - ph / 2, pw, ph, rad, stopPos >= 0 ? 'amber' : (G.look === 'smooth' ? 'mCard' : 'g3'));
        G.rframe(px - pw / 2, py - ph / 2, pw, ph, rad, col, 2);
        const chName = H.name(st.ch, M.song);
        K.elide('ps.sub.c' + i, px - pw / 2 + 3, py, pw - 6, chName, stopPos >= 0 ? 'black' : 'white', 'small', 'center');
        K.elide('ps.sub.n' + i, px - 38, py + 19, 76, (stopPos >= 0 ? (stopPos + 1) + ' ' : '') + st.name, stopPos >= 0 ? 'amber' : 'g11', 'small', 'center');
      });

      K.region(inner.x, inner.y, inner.w, inner.h, {
        id: 'ps.sub.map', cursor: 'finger', cmd: 'play.subwayStop', args: { i: 0 },
        tip: 'Click any subway station to hear its chord and add it to your plotted route',
        click: (mx, my) => {
          let best = -1, bestD = 34;
          for (const pt of pts) {
            const d = Math.hypot(mx - pt.px, my - pt.py);
            if (d < bestD) { best = pt.i; bestD = d; }
          }
          if (best >= 0) C.exec('play.subwayStop', { i: best });
        },
      });

      const routeText = swSt.route.length ? swSt.route.map(i => H.name(stations[i].ch, M.song)).join(' → ') : 'EMPTY ROUTE — CLICK STATIONS TO PLOT';
      K.elide('ps.sub.foot', inner.x + 8, inner.y + inner.h - 10, inner.w - 16, 'ROUTE: ' + routeText, 'amber', 'small');
    },
  });

  // right sidebar
  const sh = songPanel(sx, y, sw, { extra: { id: 'ps.sub.commit', cmd: 'play.subwayCommit', label: 'COMMIT ROUTE', icon: 'check', primary: true } });
  const ly = y + sh + 8, lh = Math.max(120, h - sh - 8);
  const lp = K.Panel(sx, ly, sw, lh, 'TRANSIT LINES', { own: 'amber', icon: 'chord' });
  let yy = lp.y;
  lines.forEach(ln => {
    if (yy + K.H > lp.y + lp.h) return;
    K.button('ps.sub.l.' + ln.id, lp.x, yy, lp.w, K.H, {
      cmd: 'play.subwayLine', args: { line: ln.id }, label: ln.label, icon: null, on: swSt.line === ln.id, col: ln.col, ink: 'black', align: 'left',
    });
    yy += K.ROW;
  });
  yy += 4;
  if (yy + K.H <= lp.y + lp.h) {
    K.button('ps.sub.clr', lp.x, yy, lp.w, K.H, { cmd: 'play.subwayClear', label: 'CLEAR ROUTE', icon: 'del' });
  }
}

// ======================================================================= 8. CALL & RESPONSE DUET
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function drawDuet(x, y, w, h, sx, sw) {
  const api = ps(), dt = api.data.duet;
  const keysH = 74, cvH = Math.max(110, h - keysH - 8);

  K.Canvas('ps.duet.cv', x, y, w, cvH, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const midX = inner.x + Math.floor(inner.w / 2);
      G.line(midX, inner.y + 8, midX, inner.y + inner.h - 16, G.look === 'smooth' ? 'mBorder' : 'g4', 1);
      K.elide('ps.dt.h1', inner.x + 8, inner.y + 12, midX - inner.x - 16, 'BAR 1 · YOUR CALL (' + dt.call.length + ' NOTES)', 'amber', 'ui');
      K.elide('ps.dt.h2', midX + 8, inner.y + 12, inner.x + inner.w - midX - 16, 'BAR 2 · STELLATE REPLY (' + dt.style + ')', 'plus', 'ui');

      const topY = inner.y + 26, rollH = Math.max(40, inner.h - 46);
      const drawNotes = (/** @type {{ deg: number, midi: number }[]} */ list, /** @type {number} */ bx, /** @type {number} */ bw, /** @type {Colour} */ col, /** @type {string} */ pfx) => {
        if (!list.length) {
          K.elide('ps.dt.em.' + pfx, bx + 8, topY + rollH / 2, bw - 16, 'TAP KEYS BELOW', 'g6', 'small', 'center');
          return;
        }
        const slotW2 = Math.floor((bw - 16) / Math.max(4, list.length));
        const pillW = Math.max(14, slotW2 - 6);
        const coords = list.map((nt, i) => ({
          nx: bx + 8 + i * slotW2,
          ny: topY + rollH - Math.round((clamp(nt.deg, 0, 9) / 9) * (rollH - 22)) - 18,
          midi: nt.midi,
        }));
        // pass 1: draw connecting contour lines behind note pills
        for (let i = 1; i < coords.length; ++i) {
          G.line(coords[i - 1].nx + 2 + pillW / 2, coords[i - 1].ny + 8, coords[i].nx + 2 + pillW / 2, coords[i].ny + 8, col, 2);
        }
        // pass 2: draw note pills and crisp labels on top
        coords.forEach((pt, i) => {
          G.rfill(pt.nx + 2, pt.ny, pillW, 16, G.look === 'smooth' ? 4 : 0, col);
          K.elide('ps.dt.' + pfx + i, pt.nx + 2, pt.ny + 8, pillW, H.noteName(pt.midi, M.song), 'black', 'small', 'center');
        });
      };
      drawNotes(dt.call, inner.x, midX - inner.x, 'amber', 'c');
      drawNotes(dt.answer, midX, inner.x + inner.w - midX, 'plus', 'a');
      K.elide('ps.dt.foot', inner.x + 8, inner.y + inner.h - 10, inner.w - 16, 'PLAY YOUR PHRASE BELOW, THEN CLICK ANSWER ME TO HEAR STELLATE REPLY', 'g11', 'small');
    },
  });

  // interactive 8-note Call scale keyboard below the roll
  const ky = y + cvH + 8;
  K.Canvas('ps.duet.keys', x, ky, w, keysH, {
    bg: G.look === 'smooth' ? 'mWell' : 'well',
    draw: inner => {
      const kw = inner.w / 8;
      for (let d = 0; d < 8; ++d) {
        const kx = Math.round(inner.x + d * kw), kw1 = Math.round(inner.x + (d + 1) * kw) - kx;
        const midi = api.scaleMidi(d, 4);
        G.rfill(kx + 2, inner.y + 4, Math.max(6, kw1 - 4), inner.h - 8, G.look === 'smooth' ? 4 : 0, d === 0 || d === 7 ? 'amber' : (G.look === 'smooth' ? 'mCard' : 'g3'));
        G.rframe(kx + 2, inner.y + 4, Math.max(6, kw1 - 4), inner.h - 8, G.look === 'smooth' ? 4 : 0, 'amber');
        K.elide('ps.dt.k' + d, kx + 2, inner.y + inner.h / 2, Math.max(6, kw1 - 4), H.noteName(midi, M.song), d === 0 || d === 7 ? 'black' : 'white', 'title', 'center');
      }
      K.region(inner.x, inner.y, inner.w, inner.h, {
        id: 'ps.dt.strip', cursor: 'finger', cmd: 'play.duetNote', args: { deg: 0 },
        tip: 'Tap notes to play your Call phrase in key',
        down: mx => { const deg = clamp(Math.floor((mx - inner.x) / kw), 0, 7); C.exec('play.duetNote', { deg }); },
      });
    },
  });

  // right sidebar
  const sh = songPanel(sx, y, sw, { extra: { id: 'ps.dt.ans', cmd: 'play.duetAnswer', label: 'ANSWER ME', icon: 'play', primary: true } });
  const py2 = y + sh + 8, ph2 = Math.max(120, h - sh - 8);
  const dp = K.Panel(sx, py2, sw, ph2, 'PARTNER STYLE', { own: 'plus', icon: 'mPOLY' });
  const half = Math.floor((dp.w - 4) / 2);
  api.DUET_STYLES.forEach((st, i) => {
    const bx = dp.x + (i % 2) * (half + 4), by = dp.y + Math.floor(i / 2) * K.ROW;
    K.button('ps.dt.s.' + st, bx, by, i % 2 ? dp.w - half - 4 : half, K.H, {
      cmd: 'play.duetStyle', args: { style: st }, label: st, icon: null, on: dt.style === st, col: 'plus', ink: 'black',
    });
  });
  let yy = dp.y + 2 * K.ROW + 8;
  if (yy + K.H <= dp.y + dp.h) { K.button('ps.dt.keep', dp.x, yy, dp.w, K.H, { cmd: 'play.duetKeep', label: 'KEEP DUET IN SONG', icon: 'check' }); yy += K.ROW; }
  if (yy + K.H <= dp.y + dp.h) { K.button('ps.dt.clr', dp.x, yy, dp.w, K.H, { cmd: 'play.duetClear', label: 'NEW CALL', icon: 'newdoc' }); }
}

/** Main entry called from v-studio-tools.js when a Play Studio is open
 * @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {number} sx @param {number} sw */
function draw(id, x, y, w, h, sx, sw) {
  ps().ensurePlayReady(id);
  if (id === 'solar') drawSolar(x, y, w, h, sx, sw);
  else if (id === 'bandstand') drawBandstand(x, y, w, h, sx, sw);
  else if (id === 'garden') drawGarden(x, y, w, h, sx, sw);
  else if (id === 'storyboard') drawStoryboard(x, y, w, h, sx, sw);
  else if (id === 'jam') drawJam(x, y, w, h, sx, sw);
  else if (id === 'subway') drawSubway(x, y, w, h, sx, sw);
  else if (id === 'duet') drawDuet(x, y, w, h, sx, sw);
  else drawPocket(x, y, w, h, sx, sw);
}

/** @param {string} id */
function say(id) {
  const m = (AA.playStudios || []).find((/** @type {{ id: string }} */ q) => q.id === id);
  return m ? m.say : 'Play, drag, and compose directly into your song.';
}

/** Embed any Play Studio canvas + side controls cleanly inside an arbitrary SDK rect
 * @param {string} id @param {Rect} r */
function drawInRect(id, r) {
  if (r.w < 160 || r.h < 90) {
    K.elide('ps.tiny.' + id, r.x + 6, r.y + (r.h >> 1), r.w - 12, id.toUpperCase() + ' (RESIZE LARGER)', 'g8', 'small', 'center');
    return;
  }
  const sideW = r.w >= 460 ? 186 : Math.max(128, Math.floor(r.w * 0.36));
  const mainW = Math.max(80, r.w - sideW - 6);
  draw(id, r.x, r.y, mainW, r.h, r.x + mainW + 6, sideW);
}

VA.playStudio = { draw, drawInRect, say };
})();
