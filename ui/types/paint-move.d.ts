// PAINT's MOVE: the brush flown and turned in X, Y and Z over the frames, with trails (docs/STELLATE88.md 43.18): its
// types, beside ui/types/paint.d.ts. The model and commands: ui/os/app/paint-move.js; the panel and the preview:
// ui/os/hires/pages/v-paint-move.js.

/** a setting of MOVE's (U.paint.opt.MOVE[key], its command paint.move.<id>): a number from min to max, or a choice by its
 * place in list; when it applies (else whyNot) */
interface PaintMoveSetting { key: string; id: string; label: string; tip: string; min: number; max: number; def: number; list?: string[]; when?: () => boolean; whyNot?: string }
/** MOVE's settings as they are: HERE (x, y), the distance (dx, dy, dz), the turns in degrees (ax, ay, az), the steps (n),
 * the easing (0..3), cyclic, trails (64: all), still, hold (frames at rest after the last step), the ramp (0 none, else 2..32 colours), the eye, to (1: TO HERE) */
interface PaintMoveValues { x: number; y: number; dx: number; dy: number; dz: number; ax: number; ay: number; az: number; n: number; ease: number; cyc: number; trails: number; still: number; hold: number; ramp: number; eye: number; to: number; [k: string]: number }
/** a ready-made move: what it sets (from nothing; HERE kept unless it says), given the brush */
interface PaintMovePreset { key: string; name: string; tip: string; set(br: RasterBrush): Partial<PaintMoveValues> }
/** where DRAW THE MOVE goes: the slot, the first frame, how many it draws in, how many it adds, why it cannot ('' when it can) */
interface PaintMovePlan { slot: number; from: number; need: number; add: number; why: string }
/** window.S88App.paint.move */
interface PaintMoveApi {
  SETTINGS: PaintMoveSetting[];
  PRESETS: PaintMovePreset[];
  get(): PaintMoveValues;
  put(v: Partial<PaintMoveValues> & { pre?: number }): void;
  /** the ready-made move the settings are, -1 none */
  pre(): number;
  moveOf(v?: PaintMoveValues): DveMove;
  optsOf(v?: PaintMoveValues): DveOpts;
  poses(m: DveMove, to?: number): Required<DvePose>[];
  draw(frames: RasterBitmap[], br: RasterBrush, m: DveMove, o: DveOpts, to?: number, hold?: number): number[];
  plan(s: Song): PaintMovePlan;
  render(s: Song): Record<number, Uint8Array> | null;
  preset(i: number): void;
  playing: boolean;
  playPanel?: string;
}
interface PaintApi { move: PaintMoveApi }
