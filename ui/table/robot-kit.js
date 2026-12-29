// SHARED ROBOT PLAYER KIT for every hand-played instrument in the Room.
// Reuses the visual craft of ui/table/things/robot/look.js (brassLacquered, brassTarnished,
// walnut, springSteel, redFelt, leather) with ONE shared set of lightweight meshes compiled
// once per Room. Reads each instrument's shared S88TablePlayMap so hands meet the exact
// keys, manuals, strings, fingerboards, bows, holes, valves, slide, bars, skins, and pedals.
//   - Stands poised at the instrument as soon as it is in the Room
//   - Asleep (zero redraw requests) when idle
//   - Smoothly retracts out of the way while the user's fingers play that instrument
//   - Positioned low/clear so it never blocks the camera view
// Defines window.S88TableRobot.
(function (root) {
'use strict';

const PI = Math.PI, HALF = PI / 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = a => Math.hypot(a[0], a[1], a[2]);
const norm3 = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const BRASS = 'brassLacquered', AGED = 'brassTarnished', WALNUT = 'walnut', STEEL = 'springSteel', FELT = 'redFelt', LEATHER = 'leather';
const HIDE = [0.14, 0.045, 0.025];

/** Build the compact shared robot mesh kit ONCE per WebGL room. */
function shapes(K) {
  const { lathe, box, at, join } = K;
  return {
    shaft: lathe([[0.72, 0], [1, 0.05], [1, 0.14], [0.74, 0.18], [0.62, 0.80], [0.92, 0.85], [0.92, 0.96], [0.68, 1]], 10),
    rod: lathe([[0.82, 0], [1, 0.14], [0.92, 0.86], [0.75, 1]], 8),
    steel: lathe([[1, 0], [1, 1], [0.01, 1]], 10),
    joint: lathe([[0.01, -0.6], [0.78, -0.6], [1, -0.35], [1, 0.35], [0.78, 0.6], [0.01, 0.6]], 12),
    palm: box(5.8, 2.2, 7.6, 0.65),
    cuff: box(2.6, 1.8, 3.8, 0.45),
    pad: box(1.5, 1.25, 1.5, 0.42),
    mallet: lathe([[0.01, -1.6], [1.1, -1.5], [1.65, -0.7], [1.65, 0.7], [1.1, 1.5], [0.01, 1.6]], 14),
    stick: lathe([[0.01, 0], [0.58, 0.02], [0.52, 0.72], [0.28, 0.94], [0.42, 0.97], [0.01, 1]], 10),
    bellows: join(
      [box(5.6, 3.4, 5.6, 0.55), at(0, 0, 0)],
      [box(6.4, 0.6, 6.4, 0.2), at(0, 1.9, 0)],
      [box(6.4, 0.6, 6.4, 0.2), at(0, -1.9, 0)]
    ),
    lips: join(
      [box(2.4, 0.95, 1.6, 0.38), at(0, 0.55, 0)],
      [box(2.4, 0.95, 1.6, 0.38), at(0, -0.55, 0)]
    ),
    shoe: join(
      [box(16, 1.8, 6.6, 0.55), at(0, 0.9, 0)],
      [box(8, 3.2, 6.2, 0.6), at(-3.5, 2.5, 0)]
    ),
    rail: lathe([[1.1, -0.5], [1.1, 0.5], [0.01, 0.5]], 10),
    collar: lathe([[0.01, 0], [2.6, 0], [2.6, 0.8], [2.1, 1.4], [1.8, 3.2], [0.01, 3.2]], 12),
  };
}

/** Draw a tapered shaft/rod connecting point a to point b with radius r. */
function link(P, a, b, r, mat = BRASS, name = 'shaft', col = null) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz);
  if (l < 0.05) return;
  P.part(name, mat, col, {
    x: a[0], y: a[1], z: a[2],
    size: [r, l, r],
    tip: Math.atan2(-dx, dy),
    roll: Math.atan2(dz, Math.hypot(dx, dy)),
  });
}

function joint(P, a, r = 1.6, mat = AGED, col = null) {
  P.part('joint', mat, col, { x: a[0], y: a[1], z: a[2], size: r, roll: HALF });
}

/** Smooth 3D point ease in a keep slot. Returns true if still moving. */
function easePt(k, key, target, rate, dt, still) {
  const cur = k[key];
  if (!cur || still || dt <= 0) {
    k[key] = [target[0], target[1], target[2]];
    return false;
  }
  const f = Math.min(1, dt * rate);
  const dx = target[0] - cur[0], dy = target[1] - cur[1], dz = target[2] - cur[2];
  cur[0] += dx * f; cur[1] += dy * f; cur[2] += dz * f;
  return (dx * dx + dy * dy + dz * dz) > 0.02;
}

function easeVal(k, key, target, rate, dt, still) {
  const cur = k[key];
  if (cur == null || still || dt <= 0) { k[key] = target; return false; }
  const d = target - cur;
  k[key] = cur + d * Math.min(1, dt * rate);
  return Math.abs(d) > 0.008;
}

/** Two-segment IK elbow from shoulder S to wrist W, bowing toward hint H. */
function solveElbow(S, W, upperLen, foreLen, hint) {
  const d = sub3(W, S), dist = Math.max(0.1, len3(d));
  const maxR = Math.max(1, upperLen + foreLen - 0.5);
  const clamped = Math.min(dist, maxR);
  const dir = mul3(d, 1 / dist);
  const cosA = clamp((upperLen * upperLen + clamped * clamped - foreLen * foreLen) / (2 * upperLen * clamped), -1, 1);
  const along = upperLen * cosA;
  const perpH = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  const hProj = sub3(hint, mul3(dir, dot3(hint, dir)));
  const hDir = len3(hProj) > 0.01 ? norm3(hProj) : [0, -1, 0];
  return add3(add3(S, mul3(dir, along)), mul3(hDir, perpH));
}

/** Draw an articulated arm: shoulder -> elbow -> wrist -> palm cuff. */
function drawArm(P, S, W, hint, upperLen = 28, foreLen = 26, r = 1.25) {
  const E = solveElbow(S, W, upperLen, foreLen, hint);
  joint(P, S, r * 1.45, AGED);
  link(P, S, E, r, BRASS, 'shaft');
  joint(P, E, r * 1.3, AGED);
  link(P, E, W, r * 0.88, BRASS, 'shaft');
  joint(P, W, r * 1.05, AGED);
  return E;
}

/** Draw one articulated finger from knuckle K to tip T, bowing toward archDir. */
function drawFinger(P, K, T, archDir, pressed, thin = 0.44) {
  const mid = add3(lerp3(K, T, 0.52), mul3(archDir, pressed ? 1.6 : 2.3));
  link(P, K, mid, thin, BRASS, 'rod');
  joint(P, mid, thin * 1.15, AGED);
  link(P, mid, T, thin * 0.86, BRASS, 'rod');
  P.part('pad', FELT, null, { x: T[0], y: T[1], z: T[2], size: pressed ? [0.95, 0.72, 0.95] : [0.85, 0.85, 0.85] });
}

/** Draw a palm box oriented along forward (toward tips) and right (across knuckles). */
function drawPalm(P, W, forward, up, scale = [1, 1, 1]) {
  const fwd = norm3(forward);
  const yaw = Math.atan2(-fwd[2], fwd[0]);
  const pitch = Math.asin(clamp(fwd[1], -0.98, 0.98));
  P.in({ x: W[0], y: W[1], z: W[2], turn: yaw, tip: pitch }, () => {
    P.part('cuff', AGED, null, { x: -0.6, size: scale });
    P.part('palm', WALNUT, null, { x: 2.8 * scale[0], size: scale });
    void up;
  });
}

// ---- Song active-note lookup (cached per song for O(log N) polyphony, zero per-frame allocations)
const songCache = new WeakMap();
function songEventsForTrack(song, trackIdx) {
  if (!song || trackIdx < 0 || !song.tracks?.[trackIdx]) return null;
  let perSong = songCache.get(song);
  if (!perSong) { perSong = new Map(); songCache.set(song, perSong); }
  const tr = song.tracks[trackIdx];
  const cached = perSong.get(trackIdx);
  if (cached && cached.tr === tr) return cached.events;
  const events = [];
  // Gather notes across song sections / patterns using arranged steps
  const secs = song.sections || [];
  let cursor = 0;
  if (secs.length) {
    for (const sec of secs) {
      const bars = sec.bars || 4;
      const len = bars * 16;
      const patIdx = sec.patterns?.[trackIdx];
      const pat = patIdx != null && patIdx >= 0 ? tr.patterns?.[patIdx] : tr.patterns?.[0];
      const pLen = pat?.len || 16;
      if (pat?.notes?.length) {
        for (let rep = 0; rep * pLen < len; ++rep) {
          const base = cursor + rep * pLen;
          for (const n of pat.notes) {
            const s = base + (n.s ?? n.step ?? 0);
            if (s >= cursor + len) continue;
            const d = Math.max(0.25, n.d ?? n.dur ?? 1);
            events.push([s, s + d, n.n ?? n.note ?? 60, n.v ?? n.vel ?? 96]);
          }
        }
      }
      cursor += len;
    }
  } else if (tr.patterns?.[0]?.notes?.length) {
    const pat = tr.patterns[0];
    for (const n of pat.notes) {
      const s = n.s ?? n.step ?? 0;
      const d = Math.max(0.25, n.d ?? n.dur ?? 1);
      events.push([s, s + d, n.n ?? n.note ?? 60, n.v ?? n.vel ?? 96]);
    }
  }
  events.sort((a, b) => a[0] - b[0]);
  const total = Math.max(16, cursor || tr.patterns?.[0]?.len || 64);
  const packed = { events, total };
  perSong.set(trackIdx, { tr, events: packed });
  return packed;
}

/** Collect all currently sounding MIDI notes for a Room slot. */
function activeNotesFor(t, g, look, state, liveSet) {
  const out = [];
  // 1. Live user / keyboard / MIDI notes
  if (liveSet && liveSet.size) for (const n of liveSet) out.push(n);
  // 2. Song playback notes (polyphonic!)
  const M = root.S88, A = root.S88App;
  if (M?.song && (A?.playing?.() || M.status?.playing) && M.heardSteps) {
    const step = M.heardSteps();
    const tracks = A?.standBy?.(t.slot) || [];
    const checkTracks = tracks.length ? tracks : (state.chosen === t.slot && A?.tabletopTrack?.() >= 0 ? [A.tabletopTrack()] : []);
    for (const trIdx of checkTracks) {
      const packed = songEventsForTrack(M.song, trIdx);
      if (!packed || !packed.events.length) continue;
      const at = step % packed.total;
      const evs = packed.events;
      for (let i = 0; i < evs.length; ++i) {
        const e = evs[i];
        if (e[0] > at) break;
        if (e[1] > at && !out.includes(e[2])) out.push(e[2]);
      }
    }
  }
  // 3. Engine telemetry fallback (PartsPlayer, Clavinet, Piano)
  if (!out.length && g.told?.length >= 2 && g.told[1] > 0.02 && g.told[0] >= 12 && g.told[0] <= 120) {
    out.push(Math.round(g.told[0]));
  }
  if (!out.length && t.kind === 'clavinet') {
    for (let i = 0; i < 60; ++i) if (g.more(i) & 64) out.push(29 + i);
  }
  if (!out.length && t.kind === 'piano') {
    const ACTION = 88 + 26 + 176;
    for (let i = 0; i < 88; ++i) if ((g.more(ACTION + i) & 15) > 2) out.push(21 + i);
  }
  return out;
}

// ============================================================================
// FAMILY-SPECIFIC ROBOT RIGS
// ============================================================================

/** 1. KEYBOARD ROBOT (1 or 2 manuals: harpsichord, tonewheel-organ, upright-piano, clavinet, piano, celesta, etc.) */
function drawKeyboardRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const b = PM.bounds(play);
  const alongZ = play.axis === 'z';
  // Direction FROM keys TOWARD player: +z for generated keyboards, -x for piano/clavinet
  const playerDir = alongZ ? [-1, 0, 0] : [0, 0, 1];
  const rightDir = alongZ ? [0, 0, 1] : [1, 0, 0];
  const upDir = [0, 1, 0];

  const assigned = PM.assign(play, notes);
  const [lo, hi] = play.range || [36, 84];
  const mid = Math.round((lo + hi) / 2);
  const twoMan = (play.manuals || 1) >= 2;
  const leftHome = PM.spot(play, 'key', Math.max(lo, mid - 9), twoMan ? 1 : null);
  const rightHome = PM.spot(play, 'key', Math.min(hi, mid + 7), twoMan ? 0 : null);
  if (twoMan) {
    // On two-manual keyboards (e.g. tonewheel organ), left hand plays lower manual, right plays upper manual!
    for (const x of assigned.left) x.at = PM.spot(play, 'key', x.note, 1);
    for (const x of assigned.right) x.at = PM.spot(play, 'key', x.note, 0);
  }

  let moving = false;
  const railCenter = add3(add3(b.c, mul3(playerDir, (alongZ ? b.s[0] : b.s[2]) * 0.5 + 24 + retreat * 18)), [0, -14, 0]);
  const railSpan = Math.min(96, Math.max(36, (alongZ ? b.s[2] : b.s[0]) * 0.72));
  // Low sleek horizontal rail + two thin brass floor posts positioned behind/below keybed (never blocks camera!)
  const rA = add3(railCenter, mul3(rightDir, -railSpan * 0.5));
  const rB = add3(railCenter, mul3(rightDir, railSpan * 0.5));
  link(P, rA, rB, 1.15, STEEL, 'steel');
  for (const end of [rA, rB]) {
    const floor = [end[0], 0, end[2]];
    P.part('collar', AGED, null, { x: floor[0], y: 0, z: floor[2], size: 0.9 });
    link(P, floor, end, 1.3, BRASS, 'shaft');
    joint(P, end, 1.6, AGED);
  }

  for (let h = 0; h < 2; ++h) {
    const side = h ? 1 : -1;
    const handNotes = h ? assigned.right : assigned.left;
    const home = h ? rightHome : leftHome;
    // Average active note spot, or rest smoothly over home keys
    let target = home;
    if (handNotes.length) {
      target = [0, 0, 0];
      for (const x of handNotes) { target[0] += x.at[0]; target[1] += x.at[1]; target[2] += x.at[2]; }
      target = mul3(target, 1 / handNotes.length);
    }
    const retreatOff = add3(mul3(playerDir, 15 + retreat * 20), add3(mul3(rightDir, side * retreat * 12), [0, 6.5 + retreat * 6, 0]));
    const wantW = add3(target, retreatOff);
    if (easePt(k, 'w' + h, wantW, 18, dt, still)) moving = true;
    const W = k['w' + h];
    const S = add3(railCenter, mul3(rightDir, clamp(dot3(sub3(W, railCenter), rightDir) * 0.72 + side * 8, -railSpan * 0.48, railSpan * 0.48)));
    const hint = add3(mul3(playerDir, 0.55), add3(mul3(rightDir, side * 0.45), [0, -0.7, 0]));
    drawArm(P, S, W, hint, 22, 20, 1.15);
    const palmFwd = norm3(sub3(target, W));
    drawPalm(P, W, palmFwd, upDir, [0.95, 0.92, 0.95]);

    // 5 articulated fingers per hand aligned to actual key spacing (play.wide)
    const keyW = clamp(play.wide || 2.35, 1.6, 2.8);
    for (let f = 0; f < 5; ++f) {
      const fOffset = (f - 2) * keyW * 0.92;
      const kn = add3(W, add3(mul3(palmFwd, 5.2), mul3(rightDir, fOffset * 0.72)));
      const active = handNotes.find(x => x.finger === f);
      const restTip = add3(target, add3(mul3(rightDir, fOffset), add3(mul3(playerDir, retreat * 18 + (f === 0 || f === 4 ? 1.8 : 0)), [0, 1.9 + retreat * 5, 0])));
      const tipTarget = active && retreat < 0.35
        ? add3(active.at, [0, -0.35, 0])
        : restTip;
      if (easePt(k, 'f' + h + f, tipTarget, 34, dt, still)) moving = true;
      drawFinger(P, kn, k['f' + h + f], upDir, !!active && retreat < 0.35, 0.42);
    }
  }
  return moving;
}

/** 2. BOWED STRING ROBOT (violin, viola, fiddle, bowed-cello, double-bass, bass-viol, erhu, sarangi)
 *  BOTH HANDS: Left stopping hand on fingerboard (shifts + vibrato) AND Right bowing hand holding the bow frog! */
function drawBowedRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const strings = play.strings || [];
  if (!strings.length) return false;
  const midS = strings[Math.floor(strings.length / 2)];
  const nut = [midS[1], midS[2], midS[3]], bridge = [midS[4], midS[5], midS[6]], contact0 = [midS[7], midS[8], midS[9]];
  const neckDir = norm3(sub3(bridge, nut)); // from nut toward bridge
  const front = norm3(play.front || [0, 0, 1]);
  const sideDir = norm3(cross3(front, neckDir)); // across the fingerboard
  const upright = Math.abs(neckDir[1]) > 0.65; // double-bass / bowed-cello / erhu vs horizontal violin / viola / fiddle

  const assigned = PM.assign(play, notes);
  const leftHit = assigned.left[0];
  const isPlaying = notes.length > 0 && retreat < 0.4;

  let moving = false;

  // ---- LEFT HAND (stopping the exact string at exact pitch position, with smooth shifts & vibrato!)
  const stopFrac = leftHit ? leftHit.frac : 0.16; // rest gracefully in 1st position
  const activeS = leftHit ? strings[leftHit.string] : midS;
  const sNut = [activeS[1], activeS[2], activeS[3]], sBridge = [activeS[4], activeS[5], activeS[6]];
  // Subtle musical vibrato when holding a stopped note!
  const vibRamp = easeVal(k, 'vib', isPlaying && leftHit?.semi > 0 ? 1 : 0, 6, dt, still);
  if (vibRamp) moving = true;
  const vib = (k.vib || 0) * (still ? 0 : Math.sin(g.secs * 35) * 0.28);
  const stopPt = add3(lerp3(sNut, sBridge, stopFrac), mul3(neckDir, vib));

  // Left hand approaches cleanly from the player's left side of the neck (never crossing the front of the body)
  const leftSide = 1;
  const lWristWant = add3(stopPt, add3(mul3(sideDir, leftSide * (8.5 + retreat * 14)), add3(mul3(front, (upright ? 1.5 : -2.5) - retreat * 6), mul3(neckDir, -3.0))));
  if (easePt(k, 'lw', lWristWant, 20, dt, still)) moving = true;
  const lW = k.lw;
  const lShoulder = add3(nut, add3(mul3(sideDir, leftSide * 26), add3(mul3(front, -14), [0, upright ? -28 : -22, 0])));
  drawArm(P, lShoulder, lW, add3(mul3(sideDir, leftSide * 0.6), [0, -0.8, 0]), 26, 24, 1.05);
  // Subtle brass floor post supporting left shoulder
  link(P, [lShoulder[0], 0, lShoulder[2]], lShoulder, 0.9, STEEL, 'steel');
  P.part('collar', AGED, null, { x: lShoulder[0], y: 0, z: lShoulder[2], size: 0.75 });
  drawPalm(P, lW, norm3(sub3(stopPt, lW)), front, [0.85, 0.85, 0.85]);

  // Thumb behind neck + 4 arched stopping fingers over the fingerboard!
  const thumbTip = add3(stopPt, add3(mul3(front, -2.4), mul3(neckDir, -1.8)));
  drawFinger(P, add3(lW, mul3(front, -1.2)), thumbTip, mul3(front, -1), false, 0.42);
  const activeFinger = leftHit ? leftHit.finger : 1;
  for (let f = 1; f <= 4; ++f) {
    const fAlong = (f - activeFinger) * 2.1;
    const kn = add3(lW, add3(mul3(norm3(sub3(stopPt, lW)), 4.2), mul3(neckDir, fAlong * 0.7)));
    const isDown = isPlaying && leftHit && leftHit.semi > 0 && f === activeFinger;
    const tipWant = add3(
      add3(stopPt, mul3(neckDir, fAlong)),
      mul3(front, (isDown ? 0.35 : 2.1) + retreat * 8)
    );
    if (easePt(k, 'lf' + f, tipWant, 28, dt, still)) moving = true;
    drawFinger(P, kn, k['lf' + f], front, isDown, 0.38);
  }

  // ---- RIGHT HAND (holding the bow frog & tracking bow stroke across strings!)
  const bow = play.bow;
  const bowBase = bow ? bow.frog : add3(contact0, mul3(sideDir, -leftSide * 18));
  const bowAxis = bow ? bow.dir : mul3(sideDir, -leftSide);
  const bowPhase = isPlaying && !still ? Math.sin(g.secs * 4.2) * 14 : 0;
  const bowStroke = g.more?.(strings.length) ? (g.more(strings.length) - 0.5) * 22 : bowPhase;
  const frogAt = add3(bowBase, add3(mul3(bowAxis, bowStroke), mul3(front, retreat * 12)));
  if (easePt(k, 'rw', frogAt, 22, dt, still)) moving = true;
  const rW = add3(k.rw, add3(mul3(bowAxis, 3.2), add3(mul3(front, 2.4), [0, upright ? -2.5 : 1.5, 0])));
  const rShoulder = add3(bridge, add3(mul3(sideDir, -leftSide * 30), add3(mul3(front, -10), [0, -18, 0])));
  drawArm(P, rShoulder, rW, add3(mul3(sideDir, -leftSide * 0.5), [0, -0.85, 0]), 28, 26, 1.05);
  link(P, [rShoulder[0], 0, rShoulder[2]], rShoulder, 0.9, STEEL, 'steel');
  P.part('collar', AGED, null, { x: rShoulder[0], y: 0, z: rShoulder[2], size: 0.75 });
  drawPalm(P, rW, norm3(sub3(k.rw, rW)), front, [0.85, 0.85, 0.85]);
  // 4 fingers curled onto the bow frog!
  for (let f = 0; f < 4; ++f) {
    const kn = add3(rW, mul3(bowAxis, (f - 1.5) * 1.4));
    const tip = add3(k.rw, mul3(bowAxis, (f - 1.5) * 1.5));
    drawFinger(P, kn, tip, front, isPlaying, 0.36);
  }
  return moving || isPlaying;
}

/** 3. PLUCKED STRINGS ROBOT (guitars, basses, banjo, mandolin, ukulele, oud, sitar, shamisen)
 *  BOTH HANDS: Left fretting hand on neck + Right plucking/strumming hand at soundhole/bridge! */
function drawPluckedRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const strings = play.strings || [];
  if (!strings.length) return false;
  const midS = strings[Math.floor(strings.length / 2)];
  const nut = [midS[1], midS[2], midS[3]], bridge = [midS[4], midS[5], midS[6]], contact0 = [midS[7], midS[8], midS[9]];
  const neckDir = norm3(sub3(bridge, nut));
  const front = norm3(play.front || [0, 0, 1]);
  const acrossDir = norm3(cross3(front, neckDir));
  const assigned = PM.assign(play, notes);
  const isPlaying = notes.length > 0 && retreat < 0.4;
  let moving = false;

  // Left fretting hand
  const lHit = assigned.left[0];
  const sL = lHit ? strings[lHit.string] : midS;
  const stopPt = lerp3([sL[1], sL[2], sL[3]], [sL[4], sL[5], sL[6]], lHit ? lHit.frac : 0.14);
  const lWristWant = add3(stopPt, add3(mul3(acrossDir, -8 - retreat * 12), add3(mul3(front, -2 - retreat * 6), mul3(neckDir, -2))));
  if (easePt(k, 'lw', lWristWant, 20, dt, still)) moving = true;
  const lW = k.lw;
  const lShoulder = add3(nut, add3(mul3(acrossDir, -22), add3(mul3(front, -14), [0, -24, 0])));
  drawArm(P, lShoulder, lW, [0, -1, 0], 26, 24, 1.05);
  link(P, [lShoulder[0], 0, lShoulder[2]], lShoulder, 0.9, STEEL, 'steel');
  drawPalm(P, lW, norm3(sub3(stopPt, lW)), front, [0.88, 0.88, 0.88]);
  for (let f = 1; f <= 4; ++f) {
    const off = (f - 2.5) * 2.2;
    const kn = add3(lW, add3(mul3(norm3(sub3(stopPt, lW)), 4.2), mul3(neckDir, off * 0.7)));
    const isDown = isPlaying && lHit && lHit.semi > 0 && f === ((lHit.semi % 4) + 1);
    const tip = add3(add3(stopPt, mul3(neckDir, off)), mul3(front, (isDown ? 0.3 : 2.0) + retreat * 8));
    drawFinger(P, kn, tip, front, isDown, 0.38);
  }

  // Right plucking / strumming hand
  const rHit = assigned.right[0];
  const pluckPt = rHit ? rHit.at : contact0;
  const strum = isPlaying && !still ? Math.sin(g.secs * 22) * 2.4 : 0;
  const rWristWant = add3(pluckPt, add3(mul3(front, 9 + retreat * 14), add3(mul3(neckDir, 6), mul3(acrossDir, strum * 0.4))));
  if (easePt(k, 'rw', rWristWant, 24, dt, still)) moving = true;
  const rW = k.rw;
  const rShoulder = add3(bridge, add3(mul3(neckDir, 18), add3(mul3(front, -10), [0, -22, 0])));
  drawArm(P, rShoulder, rW, [0, -1, 0.3], 26, 24, 1.05);
  link(P, [rShoulder[0], 0, rShoulder[2]], rShoulder, 0.9, STEEL, 'steel');
  drawPalm(P, rW, norm3(sub3(pluckPt, rW)), front, [0.88, 0.88, 0.88]);
  for (let f = 0; f < 4; ++f) {
    const kn = add3(rW, mul3(acrossDir, (f - 1.5) * 1.4));
    const tip = add3(pluckPt, add3(mul3(acrossDir, (f - 1.5) * 1.4 + strum), mul3(front, (isPlaying ? 0.4 : 2.2) + retreat * 10)));
    drawFinger(P, kn, tip, front, isPlaying, 0.38);
  }
  return moving || isPlaying;
}

/** 4. HARP / KOTO ROBOT (2 plucking hands across open strings) */
function drawHarpRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const strings = play.strings || [];
  if (!strings.length) return false;
  const assigned = PM.assign(play, notes);
  const isPlaying = notes.length > 0 && retreat < 0.4;
  const upright = Math.abs(strings[0][5] - strings[0][2]) > Math.abs(strings[0][6] - strings[0][3]);
  let moving = false;
  for (let h = 0; h < 2; ++h) {
    const side = h ? 1 : -1;
    const hits = h ? assigned.right : assigned.left;
    const homeS = strings[Math.floor(strings.length * (h ? 0.68 : 0.32))];
    const target = hits.length ? hits[0].at : [homeS[7], homeS[8], homeS[9]];
    const pluck = hits.length && !still ? Math.sin(g.secs * 24 + h) * 1.5 : 0;
    const off = upright
      ? [side * 4, -2, side * (11 + retreat * 16)]
      : [side * 4, 10 + retreat * 12, side * (8 + retreat * 8)];
    const wantW = add3(target, off);
    if (easePt(k, 'hw' + h, wantW, 20, dt, still)) moving = true;
    const W = k['hw' + h];
    const S = upright
      ? [target[0] + side * 14, Math.max(45, target[1] - 28), side * 30]
      : [target[0] + side * 12, target[1] + 4, side * 26];
    drawArm(P, S, W, [side * 0.4, -0.8, side * 0.4], 28, 26, 1.05);
    link(P, [S[0], 0, S[2]], S, 0.9, STEEL, 'steel');
    drawPalm(P, W, norm3(sub3(target, W)), [0, 1, 0], [0.88, 0.88, 0.88]);
    for (let f = 0; f < 4; ++f) {
      const kn = add3(W, [0, (f - 1.5) * 1.4, 0]);
      const tip = add3(target, [(f - 1.5) * 1.6, pluck, upright ? side * (1.2 + retreat * 8) : 0]);
      drawFinger(P, kn, tip, [0, 1, 0], hits.length > 0 && retreat < 0.4, 0.36);
    }
  }
  return moving || isPlaying;
}

/** 5. WOODWIND & BREATH ROBOT (bellows/lips at mouth + LEFT upper hand + RIGHT lower hand on holes/pads) */
function drawWindRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const b = PM.bounds(play);
  const mouth = play.mouth || [b.c[0], b.hi[1], b.c[2]];
  const isPlaying = notes.length > 0 && retreat < 0.4;
  let moving = false;

  // Breath bellows & rubber lips at mouthpiece (slides across pan-pipes/harmonica!)
  const activeAt = notes.length && play.items ? PM.spot(play, 'key', notes[notes.length - 1]) : mouth;
  if (easePt(k, 'bm', activeAt, 20, dt, still)) moving = true;
  const M = k.bm;
  const pulse = isPlaying && !still ? 0.14 * Math.sin(g.secs * 18) : 0;
  const belAt = add3(M, [0, 1.0, -5.8 - retreat * 10]);
  P.part('lips', LEATHER, HIDE, { x: M[0], y: M[1], z: M[2] - 1.5 - retreat * 8, size: [0.85, 0.85 + pulse, 0.85] });
  P.part('bellows', LEATHER, [0.36, 0.14, 0.08], { x: belAt[0], y: belAt[1], z: belAt[2], size: [0.72 + pulse * 0.5, 0.72 - pulse * 0.5, 0.72] });
  link(P, [belAt[0], 0, belAt[2] - 3], [belAt[0], belAt[1], belAt[2] - 2], 0.9, STEEL, 'steel');

  const holes = play.holes || [];
  if (holes.length) {
    const assigned = PM.assign(play, notes);
    for (let h = 0; h < 2; ++h) {
      const side = h ? 1 : -1;
      const myHoles = holes.filter(x => x[4] === h);
      if (!myHoles.length) continue;
      const avg = [0, 0, 0];
      for (const x of myHoles) { avg[0] += x[0]; avg[1] += x[1]; avg[2] += x[2]; }
      avg[0] /= myHoles.length; avg[1] /= myHoles.length; avg[2] /= myHoles.length;
      const W = add3(avg, [side * (9 + retreat * 12), -2, 6 + retreat * 10]);
      const S = add3(avg, [side * 24, -18, -10]);
      drawArm(P, S, W, [side * 0.6, -0.8, 0], 22, 20, 0.95);
      drawPalm(P, W, norm3(sub3(avg, W)), [0, 1, 0], [0.8, 0.8, 0.8]);
      const activeList = h ? assigned.right : assigned.left;
      const shown = myHoles.slice(0, 4);
      shown.forEach((hl, idx) => {
        const down = isPlaying && activeList[idx]?.down;
        const tip = [hl[0], hl[1], hl[2] + (down ? 0.3 : 1.9) + retreat * 8];
        const kn = add3(W, [0, (1.5 - idx) * 1.4, 0]);
        drawFinger(P, kn, tip, [0, 0, 1], down, 0.34);
      });
    }
  } else {
    // Pan-pipes / blown-bottle / harmonica: two supporting hands at the ends
    for (let h = 0; h < 2; ++h) {
      const side = h ? 1 : -1;
      const end = [side > 0 ? b.hi[0] + 2 : b.lo[0] - 2, b.c[1], b.c[2] + 3 + retreat * 10];
      const S = [end[0] + side * 16, Math.max(40, end[1] - 24), end[2] - 12];
      drawArm(P, S, end, [side * 0.5, -0.8, 0], 22, 20, 0.95);
      drawPalm(P, end, [-side, 0, 0], [0, 1, 0], [0.8, 0.8, 0.8]);
    }
  }
  return moving || isPlaying;
}

/** 6. BRASS & SLIDE ROBOT (breath at mouth + LEFT support hand + RIGHT valve fingers or slide hand!) */
function drawBrassRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const mouth = play.mouth || [0, 145, 0];
  const isPlaying = notes.length > 0 && retreat < 0.4;
  let moving = false;

  // Breath bellows & lips at mouthpiece
  const pulse = isPlaying && !still ? 0.14 * Math.sin(g.secs * 20) : 0;
  P.part('lips', LEATHER, HIDE, { x: mouth[0] - 1.6 - retreat * 6, y: mouth[1], z: mouth[2], size: [0.82, 0.82 + pulse, 0.82] });
  P.part('bellows', LEATHER, [0.36, 0.14, 0.08], { x: mouth[0] - 6.2 - retreat * 8, y: mouth[1], z: mouth[2], size: [0.72 - pulse * 0.4, 0.72 + pulse * 0.4, 0.72] });

  const assigned = PM.assign(play, notes);
  // Left hand supports horn / leadpipe
  const hold = play.hold || [mouth[0] + 15, mouth[1] - 6, mouth[2]];
  const lW = add3(hold, [0, -5 - retreat * 6, 4 + retreat * 8]);
  const lS = add3(hold, [-14, -24, -14]);
  drawArm(P, lS, lW, [-0.4, -0.85, 0], 22, 20, 0.95);
  drawPalm(P, lW, norm3(sub3(hold, lW)), [0, 1, 0], [0.82, 0.82, 0.82]);

  // Right hand: trombone slide OR piston valves!
  if (play.slide) {
    const target = assigned.right[0]?.at || play.slide.at;
    if (easePt(k, 'sl', target, 22, dt, still)) moving = true;
    const grip = add3(k.sl, [0, -1, 2.5 + retreat * 10]);
    const rS = add3(play.slide.at, [18, -24, 18]);
    drawArm(P, rS, grip, [0.3, -0.85, 0.4], 28, 28, 1.0);
    drawPalm(P, grip, norm3(sub3(k.sl, grip)), [0, 1, 0], [0.82, 0.82, 0.82]);
    for (let f = 0; f < 3; ++f) drawFinger(P, add3(grip, [0, (f - 1) * 1.2, 0]), add3(k.sl, [0, (f - 1) * 1.3, retreat * 8]), [0, 0, 1], true, 0.36);
  } else if (play.valves && play.valves.length) {
    const vs = play.valves;
    const midV = vs[Math.floor(vs.length / 2)];
    const rW = [midV[0], midV[1] + 5 + retreat * 10, midV[2] + 8 + retreat * 10];
    const rS = [midV[0] + 18, midV[1] - 18, midV[2] + 18];
    drawArm(P, rS, rW, [0.4, -0.8, 0.4], 24, 22, 0.95);
    drawPalm(P, rW, norm3(sub3([midV[0], midV[1], midV[2]], rW)), [0, 1, 0], [0.82, 0.82, 0.82]);
    vs.forEach((v, i) => {
      const down = isPlaying && assigned.right[i]?.down;
      const tip = [v[0], v[1] + (down ? -v[3] * 0.85 : 1.4) + retreat * 8, v[2]];
      const kn = add3(rW, [(i - 1) * 2.1, 0, -2.5]);
      drawFinger(P, kn, tip, [0, 1, 0], down, 0.38);
    });
  }
  return moving || isPlaying;
}

/** 7. MALLETS / STICKS / HANDS / THUMBS / PEDAL ROBOT (struck bars, bells, drums, cymbals, kalimba, kick) */
function drawStruckRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const b = PM.bounds(play);
  const mode = play.player; // 'mallets' | 'sticks' | 'hands' | 'thumbs' | 'pedal'
  const isPlaying = notes.length > 0 && retreat < 0.4;
  let moving = false;

  // Kick drum pedal foot!
  if (mode === 'pedal') {
    const ped = play.pedal || [b.lo[0] - 18, 6, 0];
    const kick = easeVal(k, 'kick', isPlaying ? 1 : 0, 32, dt, still);
    if (kick) moving = true;
    const press = k.kick || 0;
    const heel = [ped[0] - 8 - retreat * 14, 3.5, ped[2]];
    P.part('shoe', WALNUT, null, { x: ped[0] - retreat * 14, y: 2 + (1 - press) * 2.5, z: ped[2], tip: -0.22 + press * 0.28 });
    link(P, [heel[0] - 4, 38, heel[2]], [heel[0], 6, heel[2]], 1.4, BRASS, 'shaft');
    joint(P, [heel[0], 6, heel[2]], 1.8, AGED);
    return moving || isPlaying;
  }

  // Alternate hands on repeated note attacks for natural sticking
  const sig = notes.join(',');
  if (sig && sig !== k.lastSig) { k.alt = ((k.alt || 0) + 1) & 1; k.strikeT = g.secs; }
  k.lastSig = sig;
  const since = g.secs - (k.strikeT || -10);
  const dip = isPlaying && !still ? Math.exp(-Math.max(0, since) * 16) : 0;

  const assigned = PM.assign(play, notes, { alt: k.alt || 0 });
  const alongZ = play.axis === 'z';
  const uprightFace = play.up && Math.abs(play.up[1]) < 0.5;
  const playerDir = alongZ ? [-1, 0, 0] : [0, 0, 1];
  const rightDir = alongZ ? [0, 0, 1] : [1, 0, 0];

  const [lo, hi] = play.range || [48, 84];
  const mid = Math.round((lo + hi) / 2);
  const leftHome = play.heads?.length === 1
    ? add3(PM.spot(play, 'key', lo), mul3(rightDir, -4.5))
    : PM.spot(play, 'key', Math.max(lo, mid - 5));
  const rightHome = play.heads?.length === 1
    ? add3(PM.spot(play, 'key', lo), mul3(rightDir, 4.5))
    : PM.spot(play, 'key', Math.min(hi, mid + 5));

  for (let h = 0; h < 2; ++h) {
    const side = h ? 1 : -1;
    const hits = h ? assigned.right : assigned.left;
    const target = hits.length ? hits[0].at : (h ? rightHome : leftHome);
    const active = hits.length > 0 && retreat < 0.4;
    const lift = active ? (1 - dip) * 4.5 : 6.5;

    const headWant = uprightFace
      ? add3(target, add3(mul3(playerDir, 3 + lift + retreat * 16), [0, 0, 0]))
      : add3(target, add3([0, lift + retreat * 10, 0], mul3(playerDir, retreat * 14)));
    if (easePt(k, 'mh' + h, headWant, 24, dt, still)) moving = true;
    const H = k['mh' + h];

    const isThumb = mode === 'thumbs';
    const wristOff = mode === 'mallets' || mode === 'sticks'
      ? add3(mul3(playerDir, 24 + retreat * 12), add3(mul3(rightDir, side * 7), [0, uprightFace ? -6 : 6, 0]))
      : isThumb
        ? add3(mul3(playerDir, 4 + retreat * 10), add3(mul3(rightDir, side * 8.5), [0, 1.2, 0]))
        : add3(mul3(playerDir, 9 + retreat * 12), add3(mul3(rightDir, side * 4), [0, 4, 0]));
    const W = add3(H, wristOff);
    const S = add3(W, add3(mul3(playerDir, 10), add3(mul3(rightDir, side * 12), [0, -24, 0])));
    drawArm(P, S, W, add3(mul3(rightDir, side * 0.5), [0, -0.85, 0]), 24, 22, isThumb ? 0.78 : 1.05);
    link(P, [S[0], 0, S[2]], S, 0.9, STEEL, 'steel');
    P.part('collar', AGED, null, { x: S[0], y: 0, z: S[2], size: 0.75 });
    const pSc = isThumb ? [0.55, 0.55, 0.55] : [0.85, 0.85, 0.85];
    drawPalm(P, W, norm3(sub3(H, W)), [0, 1, 0], pSc);

    if (mode === 'mallets') {
      link(P, W, H, 0.42, WALNUT, 'rod');
      P.part('mallet', FELT, null, { x: H[0], y: H[1], z: H[2], size: 0.95 });
    } else if (mode === 'sticks') {
      link(P, W, H, 0.52, WALNUT, 'stick');
    } else {
      // Hand drums (bongo, conga, tabla, dhol, kendang, mridangam, tambourine) or kalimba thumbs
      const nF = mode === 'thumbs' ? 1 : 4;
      for (let f = 0; f < nF; ++f) {
        const off = (f - (nF - 1) / 2) * 1.5;
        drawFinger(P, add3(W, mul3(rightDir, off)), add3(H, mul3(rightDir, off)), [0, 1, 0], active, mode === 'thumbs' ? 0.55 : 0.42);
      }
    }
  }
  return moving || (isPlaying && dip > 0.04);
}

/** 8. ACCORDION / BANDONEON ROBOT (left hand on bass strap/buttons + right hand on treble keys/buttons) */
function drawAccordionRobot(P, t, g, play, notes, retreat, k, dt, still) {
  const PM = root.S88TablePlayMap;
  const assigned = PM.assign(play, notes);
  const isPlaying = notes.length > 0 && retreat < 0.4;
  let moving = false;

  const [lo, hi] = play.range || [48, 90];
  const rTarget = assigned.right.length ? assigned.right[0].at : PM.spot(play, 'key', Math.round((lo + hi) * 0.6));
  const lTarget = play.bass || (assigned.left.length ? assigned.left[0].at : PM.spot(play, 'key', Math.round((lo + hi) * 0.35)));

  for (let h = 0; h < 2; ++h) {
    const side = h ? -1 : 1; // right keys are at -x on accordion, left bass at +x (or opposite on bandoneon)
    const target = h ? rTarget : lTarget;
    const xDir = target[0] < 0 ? -1 : 1;
    const wantW = [target[0] + xDir * (9 + retreat * 14), target[1], target[2] + 6 + retreat * 10];
    if (easePt(k, 'aw' + h, wantW, 18, dt, still)) moving = true;
    const W = k['aw' + h];
    const S = [W[0] + xDir * 14, Math.max(38, W[1] - 24), W[2] - 10];
    drawArm(P, S, W, [xDir * 0.6, -0.8, 0], 24, 22, 1.0);
    link(P, [S[0], 0, S[2]], S, 0.9, STEEL, 'steel');
    drawPalm(P, W, norm3(sub3(target, W)), [0, 1, 0], [0.85, 0.85, 0.85]);
    const hits = h ? assigned.right : assigned.left;
    for (let f = 0; f < 4; ++f) {
      const tip = [target[0] + xDir * (hits.length && f === 1 ? 0.4 : 2.2) + xDir * retreat * 8, target[1] + (f - 1.5) * 2.1, target[2]];
      drawFinger(P, add3(W, [0, (f - 1.5) * 1.6, 0]), tip, [xDir, 0, 1], hits.length > 0 && f === 1 && retreat < 0.4, 0.38);
    }
    void side;
  }
  return moving || isPlaying;
}

/** Decide whether a Room thing should receive our shared robot player. */
function wantsRobot(t, look, state) {
  const play = look?.play;
  if (!play || !play.player || play.player === 'self' || play.player === 'builtin') return false;
  // If an explicit standalone robot thing is already in the Room next to a piano, let that robot play it!
  if (t.kind === 'piano' && state?.things?.some(x => x.kind === 'robot')) return false;
  return true;
}

/** Draw the shared robot player for thing `t` inside `stand.js`'s `solids()` pass.
 *  Returns true ONLY if the robot is actively animating (so Room sleeps at 0% CPU when idle!). */
function draw(P, t, g, look, state, ctx) {
  if (!wantsRobot(t, look, state)) return false;
  const play = look.play;
  const k = (g.keep.robot ||= {});
  const dt = g.dt || 0;
  const still = !!g.still;

  // Smoothly make way while the user's fingers are touching this instrument, return ~1.1s after release
  const touching = !!ctx?.userTouching?.(t.slot);
  if (touching) k.lastTouch = g.secs;
  const wantRetreat = touching || (k.lastTouch != null && g.secs - k.lastTouch < 1.1) ? 1 : 0;
  let moving = easeVal(k, 'retreat', wantRetreat, wantRetreat ? 12 : 5, dt, still);
  const retreat = k.retreat || 0;

  const liveSet = ctx?.liveNotes?.(t.slot);
  const notes = activeNotesFor(t, g, look, state, liveSet);

  const p = play.player;
  let anim = false;
  if (p === 'keys') anim = drawKeyboardRobot(P, t, g, play, notes, retreat, k, dt, still);
  else if (p === 'accordion') anim = drawAccordionRobot(P, t, g, play, notes, retreat, k, dt, still);
  else if (p === 'bowed') anim = drawBowedRobot(P, t, g, play, notes, retreat, k, dt, still);
  else if (p === 'plucked') anim = drawPluckedRobot(P, t, g, play, notes, retreat, k, dt, still);
  else if (p === 'harp') anim = drawHarpRobot(P, t, g, play, notes, retreat, k, dt, still);
  else if (p === 'winds') anim = drawWindRobot(P, t, g, play, notes, retreat, k, dt, still);
  else if (p === 'brass' || p === 'slide') anim = drawBrassRobot(P, t, g, play, notes, retreat, k, dt, still);
  else anim = drawStruckRobot(P, t, g, play, notes, retreat, k, dt, still);

  // Keep animating only while retreat timer is cooling down or hands/notes are actively moving
  const cooling = !touching && k.lastTouch != null && g.secs - k.lastTouch < 1.15;
  return !still && (moving || anim || cooling);
}

root.S88TableRobot = { shapes, draw, wantsRobot };
})(typeof window !== 'undefined' ? window : globalThis);
