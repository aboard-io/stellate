/** A library sound in a four-corner blend. */
export interface StudioTemplateQuartetSlot {
  kind: 'MODEL' | 'CUBE' | 'SAMPLE' | 'STUDIO' | 'VOICE';
  ref: string;
  gain?: number;
  transpose?: number;
  pan?: number;
  mute?: boolean;
}

/** One seated track. The seat is an x, y, z position in metres. */
export interface StudioTemplateInstrument {
  id: string;
  name: string;
  kind: 'MODEL' | 'QUARTET' | 'CUBE' | 'SAMPLE' | 'AUDIO' | 'STUDIO' | 'VOICE';
  ref: string;
  preset?: string;
  mic: string;
  seat: [number, number, number];
  role?: string;
  quartet?: {
    blend?: { x: number; y: number };
    slots: [StudioTemplateQuartetSlot, StudioTemplateQuartetSlot, StudioTemplateQuartetSlot, StudioTemplateQuartetSlot];
  };
}

/** Room, tracks and arrangement. Room dimensions use metres and rt60 uses seconds. */
export interface StudioTemplate {
  id: string;
  name: string;
  genre: string;
  about?: string;
  console: string;
  room: {
    width: number;
    depth: number;
    height: number;
    material: 'CURTAIN' | 'WOOD' | 'PLASTER' | 'STONE' | 'FELT' | 'GLASS';
    rt60: number;
    dryRoom?: number;
    micPair?: [number, number, number];
  };
  instruments: StudioTemplateInstrument[];
  arrangement: {
    bpm: number;
    key: number;
    scale: string;
    meter: { num: number; den: number };
    sections: Array<{ name: string; bars: number }>;
  };
  effects?: string[];
}

/** An entry from the workstation preset catalogue. */
export interface LibraryItem {
  id: string;
  name: string;
  [key: string]: unknown;
}

/** Preset entries and a lookup table keyed by canonical id. */
export interface LibraryIndex {
  items: Array<LibraryItem>;
  byId: Map<string, LibraryItem>;
}

/** Read console presets in display order. */
export declare function loadConsoles(): Promise<Array<{ name: string; [key: string]: unknown }>>;
/** Read microphone profiles and their EQ curves. */
export declare function loadMics(): Promise<Array<{ name: string; lean: number; eq: import('./acoustics.js').MicEq; [key: string]: unknown }>>;
/** Load the bundled catalogue once to validate multiple templates. */
export declare function loadLibraryIndex(): Promise<LibraryIndex>;
/** Check structure and positions. Pass catalogue data to check names and references too. */
export declare function validateStudioTemplate(
  tpl: unknown,
  ctx?: {
    consoles?: Array<{ name: string }>;
    mics?: Array<{ name: string }>;
    libraryById?: Map<string, LibraryItem> | Record<string, LibraryItem>;
  }
): { ok: boolean; errors: string[] };
/** Load the three live catalogues and validate the supplied template against them. */
export declare function verifyStudioTemplate(tpl: unknown): Promise<{ ok: boolean; errors: string[] }>;
/** Read the bundled list or a Node directory containing template JSON files. */
export declare function loadStudioTemplates(dir?: string): Promise<StudioTemplate[]>;
/** Return one template by id or null if absent. A custom directory requires Node. */
export declare function loadStudioTemplate(id: string, dir?: string): Promise<StudioTemplate | null>;
/** Write a validated template as SPL. Quartet slots are included as comments. */
export declare function templateToSpl(tpl: StudioTemplate): string;
