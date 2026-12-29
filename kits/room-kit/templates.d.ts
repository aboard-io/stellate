import type { MicEq, RoomMaterialName } from './acoustics.js';

/** A library sound in a four-corner blend. */
export interface StudioTemplateQuartetSlot {
  readonly kind: 'MODEL' | 'CUBE' | 'SAMPLE' | 'STUDIO' | 'VOICE';
  readonly ref: string;
  readonly gain?: number;
  readonly transpose?: number;
  readonly pan?: number;
  readonly mute?: boolean;
}

/** One seated track. The seat is an x, y, z position in metres. */
export interface StudioTemplateInstrument {
  readonly id: string;
  readonly name: string;
  readonly kind: 'MODEL' | 'QUARTET' | 'CUBE' | 'SAMPLE' | 'AUDIO' | 'STUDIO' | 'VOICE';
  readonly ref: string;
  readonly preset?: string;
  readonly mic: string;
  readonly seat: [number, number, number];
  readonly role?: string;
  readonly quartet?: {
    readonly blend?: { readonly x: number; readonly y: number };
    readonly slots: readonly [StudioTemplateQuartetSlot, StudioTemplateQuartetSlot, StudioTemplateQuartetSlot, StudioTemplateQuartetSlot];
  };
}

/** Room, tracks and arrangement. Room dimensions use metres and rt60 uses seconds. */
export interface StudioTemplate {
  readonly id: string;
  readonly name: string;
  readonly genre: string;
  readonly about?: string;
  readonly console: string;
  readonly room: {
    readonly width: number;
    readonly depth: number;
    readonly height: number;
    readonly material: RoomMaterialName;
    readonly rt60: number;
    readonly dryRoom?: number;
    readonly micPair?: [number, number, number];
  };
  readonly instruments: StudioTemplateInstrument[];
  readonly arrangement: {
    readonly bpm: number;
    readonly key: number;
    readonly scale: string;
    readonly meter: { readonly num: number; readonly den: number };
    readonly sections: Array<{ readonly name: string; readonly bars: number }>;
  };
  readonly effects?: readonly string[];
}

/** Hall acoustics attached to a historical mixing console preset. */
export interface ConsoleHallPreset {
  readonly space: string;
  readonly seconds: number;
  readonly volume: number;
  readonly mic: readonly [number, number, number];
  readonly near: number;
  readonly heard: string;
  readonly trim?: number;
}

/** One historical mixing console preset from ui/presets/consoles.json. */
export interface ConsolePreset {
  readonly name: string;
  readonly about?: string;
  readonly era?: string;
  readonly hall?: ConsoleHallPreset;
}

/** One microphone profile from ui/presets/mics.json. */
export interface MicPreset {
  readonly name: string;
  readonly lean: number;
  readonly eq: MicEq;
  readonly about?: string;
}

/** An entry from the workstation preset catalogue. */
export interface LibraryItem {
  readonly id: string;
  readonly name: string;
  readonly kind?: string;
  readonly folder?: string;
  readonly tags?: readonly string[];
}

/** Preset entries and a lookup table keyed by canonical id. */
export interface LibraryIndex {
  readonly items: LibraryItem[];
  readonly byId: Map<string, LibraryItem>;
}

/** Optional live catalogs passed to validateStudioTemplate. */
export interface StudioTemplateContext {
  readonly consoles?: readonly { readonly name: string }[];
  readonly mics?: readonly { readonly name: string }[];
  readonly libraryById?: ReadonlyMap<string, LibraryItem> | Readonly<Record<string, LibraryItem>>;
}

/** Result of validateStudioTemplate / verifyStudioTemplate. */
export interface StudioValidationResult {
  readonly ok: boolean;
  readonly errors: string[];
}

/** Read console presets in display order (returns fresh copies). */
export declare function loadConsoles(): Promise<ConsolePreset[]>;
/** Read microphone profiles and their EQ curves (returns fresh copies). */
export declare function loadMics(): Promise<MicPreset[]>;
/** Load the bundled catalogue once to validate multiple templates (returns fresh array and Map). */
export declare function loadLibraryIndex(): Promise<LibraryIndex>;
/** Check structure and positions. Pass catalogue data to check names and references too. */
export declare function validateStudioTemplate(tpl: unknown, ctx?: StudioTemplateContext): StudioValidationResult;
/** Load the three live catalogues and validate the supplied template against them. */
export declare function verifyStudioTemplate(tpl: unknown): Promise<StudioValidationResult>;
/** Read the bundled list or a Node directory containing template JSON files (returns fresh copies). */
export declare function loadStudioTemplates(dir?: string): Promise<StudioTemplate[]>;
/** Return one template by id or null if absent. A custom directory requires Node. */
export declare function loadStudioTemplate(id: string, dir?: string): Promise<StudioTemplate | null>;
/** Write a validated template as SPL. Invalid templates throw KitTypeError. Quartet slots are included as comments. */
export declare function templateToSpl(tpl: StudioTemplate): string;
