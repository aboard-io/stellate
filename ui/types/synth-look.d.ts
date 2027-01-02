// What a synth's body in the Room is cut from (ui/room/synth-look-panel.js).
interface SynthCutPart {
  kind: string; x: number; y: number; r: number; param: string;
  width?: number; height?: number; text?: string; out?: boolean;
}
/** x, y, width and height, and how it is finished */
type SynthCutPlate = [number, number, number, number, ...unknown[]];
interface SynthCut {
  w: number; h: number;
  plates: SynthCutPlate[]; lines: SynthCutPlate[];
  /** what it says, where, how large, from which side, and how wide it may be */
  words: [string, number, number, number, (string | undefined)?, (number | undefined)?][];
  controls: SynthCutPart[]; cables: unknown[]; notes: unknown[];
  screen?: [number, number, number, number]; screens?: [number, number, number, number][]; glass?: unknown;
}
interface SynthCutDial { kind: string; names?: string[] }
type SynthCutDialOf = (m: RackModuleExt, k: RackKnobExt) => SynthCutDial;
/** how a knob is to be put: where, and what it is if its dial does not say */
interface SynthCutKnob { x: number; y: number; r?: number; w?: number; h?: number; as?: string; model?: string; cap?: string; point?: string; label?: string; names?: string[] }
interface SynthCutHands {
  put(kind: string, x: number, y: number, r: number, param: string, extra?: object): void;
  knob(m: RackModuleExt, k: RackKnobExt, c: SynthCutKnob): void;
}
