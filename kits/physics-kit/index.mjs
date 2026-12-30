import { estimateRt60, seatAcoustics } from '../room-kit/index.mjs';
import { assertNumberInRange as range, assertObject } from '../shared/validate.mjs';

/** Integrate exact free flight between floor contacts, leaving the caller's body untouched. */
/** @type {typeof import('./index.d.ts').drop} */
export const drop = function (body, seconds, options = {}) {
  assertObject(body, 'body', 'Body');
  assertObject(options, 'options', 'Contact');
  let height = range(body.height, 0, 10000, 'height', 'Height');
  let velocity = range(body.velocity, -1000, 1000, 'velocity', 'Speed');
  const bounce = range(options.bounce ?? 0.6, 0, 1, 'bounce', 'Restitution');
  range(seconds, 0, 10, 'seconds', 'Interval');
  const g = 9.80665,
    hits = [];
  let time = 0;
  while (time < seconds && (height > 0 || velocity !== 0)) {
    const speed = Math.sqrt(velocity ** 2 + 2 * g * height);
    const dt = (velocity + speed) / g;
    if (dt > seconds - time) {
      const left = seconds - time;
      height = Math.max(0, height + (velocity - 0.5 * g * left) * left);
      velocity -= g * left;
      break;
    }
    time += dt;
    hits.push({ time, speed });
    height = 0;
    velocity = speed * bounce;
    if (velocity < 0.05) velocity = 0;
  }
  return { height, velocity, hits };
};

/** Convert impacts to spatial cues using RoomKit's existing material and microphone model. */
/** @type {typeof import('./index.d.ts').impacts} */
export const impacts = function (body, seconds, hall, seat, bounce) {
  const pose = seatAcoustics(hall, seat);
  const decay = estimateRt60(hall);
  const frame = drop(body, seconds, bounce === undefined ? {} : { bounce });
  return {
    ...frame,
    hits: frame.hits.map((h) => ({
      ...h,
      ...pose,
      decay,
      velocity: Math.min(127, Math.max(1, Math.round(h.speed * 18))),
    })),
  };
};
