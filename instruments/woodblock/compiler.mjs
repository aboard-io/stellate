import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g) {
  const [b] = g.all('bar'), [beater] = g.all('mallet');
  return { of: b.of, length: b.length, width: b.width, height: b.height, head: beater.of };
}

export function compile(parts, fit, g, shop) {
  const mounted = shop.hold('stand',{ height:.80,width:.09,span:.18 });
  const [mount] = g.all('frame'), [b] = g.all('bar'), [beater] = g.all('mallet');
  if (!b || parts[b.after] !== mount) throw Error('Rest woodblock on mount');
  if (!beater) throw Error('Supply a mallet');

  const { width: mw, height: mh, depth: md, of: mof } = mount;
  const { length: L, width: D, height: H, of } = b;
  const { add, block, box, lathe, shaft, weigh } = shop;
  const ref = fit.data;
  const padH = .008;

  // Solid 0 (stays on table): low walnut studio isolation tray & twin rubber strips.
  if (!mounted) for (const sx of [-1, 1]) for (const sz of [-1, 1])
    shaft('rubber', [sx * (mw / 2 - .018), 0, sz * (md / 2 - .016)], .008, .004, 'y');
  if (!mounted) block(mof, [0, .004 + (mh - .004) / 2, 0], [mw, mh - .004, md]);
  // Two narrow rubber acoustic isolation cushions on which the woodblock rests freely
  for (const sx of [-1, 1])
    block('rubber', [sx * L * .30, mh + padH / 2, 0], [.016, padH, D * .92]);
  if (mounted) box('rubber',[0,mh+padH/2,0],[L,padH,D]);
  else box(mof, [0, (mh + padH) / 2, 0], [mw, mh + padH, md]);

  const baseY = mh + padH;
  const mot = { channel: 0, move: [0, -.08, 0] };
  const botH = H * .34, slotH = H * .26, topH = H - botH - slotH;
  const cheekW = L * .14, backT = D * .24;
  const slotL = L - 2 * cheekW;

  // Solid 1: lower half, solid back wall, left & right end cheeks, and shadowed inner resonance cavity.
  block(of, [0, baseY + botH / 2, 0], [L, botH, D], mot);
  block(of, [0, baseY + botH + slotH / 2, -D / 2 + backT / 2], [L, slotH, backT], mot);
  for (const sx of [-1, 1])
    block(of, [sx * (L / 2 - cheekW / 2), baseY + botH + slotH / 2, backT / 2],
      [cheekW, slotH, D - backT], mot);
  // Dark shadowed resonance slot interior so the hollowed cavity reads cleanly from 3 m
  add('blackLacquer', [0, baseY + botH + slotH / 2, -D / 2 + backT + .004],
    { size: point([slotL - .002, slotH - .002, .006]) }, mot);
  box(of, [0, baseY + (botH + slotH) / 2, 0], [L, botH + slotH, D]);

  // Solid 2: cantilevered resonant top sounding slab of the woodblock (splits along the slot!).
  const topY = baseY + botH + slotH + topH / 2;
  block(of, [0, topY, 0], [L, topH, D], mot);
  // Subtle beveled top cap ridge for rounded concert woodblock crown
  block(of, [0, baseY + H + .002, 0], [L * .96, .004, D * .88], mot);
  box(of, [0, topY + .001, 0], [L, topH + .004, D]);

  // Solid 3: Concert hardwood mallet pivoted above the center of the top sounding slab (blue head!).
  const strikeY = baseY + H + .004;
  const lift = .052;
  const mY = strikeY + lift + beater.radius;
  const pivot = [beater.x, mY, beater.z + beater.length];
  const mMot = { channel: 0, pivot: point(pivot), roll: -Math.asin(lift / beater.length) };
  shaft(beater.stick, [beater.x, mY, beater.z], .0042, beater.length, 'z', mMot);
  const r = beater.radius;
  lathe(beater.of, [beater.x, mY - r, beater.z],
    [[.001, 0], [r * .84, r * .3], [r, r], [r * .84, r * 1.7], [.001, 2 * r]],
    mMot, 'blue', 'y');
  weigh(beater.of, (4 / 3) * Math.PI * r * r * r);
  box(beater.stick, [beater.x, mY, beater.z + (beater.length - r) / 2],
    [2 * r, 2 * r, beater.length + r]);

  const ratio = +(speed(of, ref.of) * (ref.length / L) ** 2 * (H / ref.height)).toFixed(12);
  // PHYS (Struck.cpp): higher material loss -> higher damp (shorter decay).
  const damp = (material(of).loss / material(ref.of).loss) ** .15;
  const controls = { pos: hardness(beater, ref.head), damp };

  return fitted(fit.type, fit.model,
    { length: [L] },
    [[0, strikeY, 0]],
    [{ note: 0, part: 'block', channel: 0, ratio, controls }],
    (_, force) => [force]);
}
