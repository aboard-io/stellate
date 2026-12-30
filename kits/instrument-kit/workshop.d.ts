import type { JsonObject } from '../shared/validate.js';
/** A voice retains its own operator graph and insert chain. */
export interface VoiceLayer {
  name: string;
  patch: JsonObject;
  inserts: JsonObject[];
}
/** Blend and resonator settings for constructing a workshop voice. */
export interface WorkshopOptions {
  /** Relative contribution of B, 0–100. Endpoints return just the audible layer. */
  blend?: number;
  /** Drive a physical body after each voice. Native bypasses it. */
  resonator?: 'Native' | 'String' | 'Tube' | 'Bar' | 'Skin' | 'Plate' | 'Bell' | 'Room';
  /** Resonance and insert mix, both integer percentages. */
  ring?: number;
  /** 0–100 from skin through wood and glass to metal. */
  material?: number;
  /** Dry to fully resonated signal, 0–100. */
  coupling?: number;
  /** 0–100 logarithmic, from one quarter to four times normal size. */
  size?: number;
  effect?: string;
  mix?: number;
}
/** Stock voices, resonators and effects available for building layered instruments. */
export interface Workshop {
  readonly families: Readonly<Record<string, readonly string[]>>;
  readonly effects: readonly string[];
  readonly resonators: readonly NonNullable<WorkshopOptions['resonator']>[];
  /** Resolve a stock patch or tape recipe to an independent voice. */
  layer(name: string): VoiceLayer;
  /** Fresh track settings, in order, with levels from 0 to 90. Supply a custom patch as either layer. */
  combine(a: VoiceLayer, b?: VoiceLayer, options?: WorkshopOptions): (VoiceLayer & { level: number })[];
}
/** Read the workstation's patch and insert banks on demand. Category names are browsing groups, separate from renderer IDs. */
export function loadWorkshop(): Promise<Workshop>;
