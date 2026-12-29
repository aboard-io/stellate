// Shared physical-to-model acoustic mapping for plucked and struck string instruments.
// Every ratio equals 1 at stock measurements so unchanged instruments match their preset bit-for-bit.
import { material, speed } from '../../tools/instruments/core.mjs';

export const plateMeasure = ({ of, wall, length, width }) => ({ of, wall, length, width });
export const bridgeMeasure = ({ of, width, height, depth }) => ({ of, width, height, depth });

export function plateResponse(plates, refs) {
  let body = 1;
  for (let i = 0; i < plates.length; i++) {
    const p = plates[i], ref = refs[i];
    const stiffness = speed(p.of, ref.of) * (p.wall / ref.wall);
    body *= Math.sqrt(stiffness * (ref.length / p.length) * (ref.width / p.width));
  }
  return body;
}

export function bridgeCoupling(p, ref) {
  if (!p || !ref) return 1;
  const compliance = a => a.height / (material(a.of).along * a.width * a.depth);
  return (compliance(ref) / compliance(p)) ** 0.125;
}

// Higher op.damp in GUITAR means lower damping (longer sustain/decay).
// Lower material loss extends decay; higher material loss shortens decay.
export function decayRatio(curStringOf, refStringOf, curBodyOf, refBodyOf, massRatio = 1) {
  const sLoss = material(refStringOf).loss / material(curStringOf).loss;
  const bLoss = curBodyOf && refBodyOf ? material(refBodyOf).loss / material(curBodyOf).loss : 1;
  return (sLoss ** 0.12) * (bLoss ** 0.15) * (massRatio ** 0.08);
}

// Brightness from striker/plectrum hardness (pos) and pluck/strike point (posY).
export function strikeControls(player, ref, exponent = 0.25) {
  return {
    pos: (material(player.of).hard / material(ref.player).hard) ** exponent,
    posY: player.at / ref.at,
  };
}

// Skin-topped plucked body (banjo): tension, density, thickness and radius set snap & decay.
export function skinResponse(skin, radius, ref) {
  const tension = (skin.tension / ref.tension) ** 0.25;
  const mass = ((material(ref.skinOf).density * ref.skinWall) / (material(skin.of).density * skin.wall)) ** 0.25;
  const size = (ref.radius / radius) ** 0.5;
  return tension * mass * size;
}

// Course pitch ratio from speaking length, diameter and string density.
export function coursePitch(p, length, ref) {
  return (ref.length / length) * (ref.diameter / p.diameter) *
    Math.sqrt(material(ref.of).density / material(p.of).density);
}

export function averageLoss(list) {
  return list.reduce((s, p) => s + material(p.of).loss, 0) / Math.max(1, list.length);
}
