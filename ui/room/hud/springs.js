// Damped physical springs for the Room's 3D interface.
// Weighty, studio-like motion with no bounce for its own sake.
// Works identically in the browser and in Node tests.
// Defines window.S88HudSprings.
(function (root) {
'use strict';

// Default presets: critically damped or near-critically damped (zeta >= 0.94).
/** @type {Record<HudSpringPresetName, HudSpringPreset>} */
const PRESETS = {
  crisp: { k: 340, d: 37 },   // keys, toggles, hover lift
  plate: { k: 210, d: 29 },   // adjust plate swing and drag settle
  lid: { k: 135, d: 23.5 },   // flight case lid and heavy trays
  ring: { k: 260, d: 32 },    // radial action ring tokens
  lift: { k: 220, d: 30 },    // pressed thing lifting off the floor
  fade: { k: 90, d: 19 },     // heads-up auto-fade
};

const EPS_X = 1e-4;
const EPS_V = 1e-3;
const MAX_STEP = 1 / 120;

/**
 * Create one scalar spring at rest at `value`.
 * @param {number} [value]
 * @param {HudSpringPresetName | HudSpringPreset} [preset]
 * @returns {HudSpring}
 */
function make(value = 0, preset = 'plate') {
  const p = typeof preset === 'string' ? (PRESETS[preset] || PRESETS.plate) : preset;
  return { x: value, v: 0, to: value, k: p.k, d: p.d };
}

/**
 * True when a spring has come to rest at its target.
 * @param {HudSpring} s
 */
function settled(s) {
  return Math.abs(s.x - s.to) <= EPS_X && Math.abs(s.v) <= EPS_V;
}

/**
 * Advance a spring by `dt` seconds. Snaps at once when `reduced` is true.
 * @param {HudSpring} s
 * @param {number} dt
 * @param {boolean} [reduced]
 */
function step(s, dt, reduced = false) {
  if (reduced) {
    const moved = s.x !== s.to || s.v !== 0;
    s.x = s.to;
    s.v = 0;
    return moved;
  }
  if (settled(s)) {
    s.x = s.to;
    s.v = 0;
    return false;
  }
  let left = Math.min(Math.max(dt, 0), 0.1);
  while (left > 1e-6) {
    const h = Math.min(left, MAX_STEP);
    const a = (s.to - s.x) * s.k - s.v * s.d;
    s.v += a * h;
    s.x += s.v * h;
    left -= h;
  }
  if (settled(s)) {
    s.x = s.to;
    s.v = 0;
    return false;
  }
  return true;
}

/**
 * Set a new target, optionally adding an impulse velocity (e.g. a flick).
 * @param {HudSpring} s
 * @param {number} to
 * @param {number} [impulse]
 */
function aim(s, to, impulse = 0) {
  s.to = to;
  if (impulse) s.v += impulse;
  return s;
}

/**
 * Snap immediately to `value` with zero velocity.
 * @param {HudSpring} s
 * @param {number} value
 */
function snap(s, value) {
  s.x = value;
  s.to = value;
  s.v = 0;
  return s;
}

/**
 * A keyed bank of springs that steps together and reports whether any moved.
 * @returns {HudSpringBank}
 */
function bank() {
  /** @type {Map<string, HudSpring>} */
  const map = new Map();
  return {
    get(key, initial = 0, preset = 'plate') {
      let s = map.get(key);
      if (!s) {
        s = make(initial, preset);
        map.set(key, s);
      }
      return s;
    },
    aim(key, to, preset = 'plate', impulse = 0) {
      return aim(this.get(key, to, preset), to, impulse);
    },
    value(key, fallback = 0) {
      const s = map.get(key);
      return s ? s.x : fallback;
    },
    step(dt, reduced = false) {
      let moving = false;
      for (const s of map.values()) {
        if (step(s, dt, reduced)) moving = true;
      }
      return moving;
    },
    active() {
      for (const s of map.values()) {
        if (!settled(s)) return true;
      }
      return false;
    },
    snap,
    drop(key) { map.delete(key); },
    clear() { map.clear(); },
  };
}

root.S88HudSprings = { PRESETS, make, step, aim, snap, settled, bank };
})(typeof window !== 'undefined' ? window : globalThis);
