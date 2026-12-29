export interface StudioTemplateQuartetSlot {
  kind: 'MODEL' | 'CUBE' | 'SAMPLE' | 'STUDIO' | 'VOICE';
  ref: string;
  gain?: number;
  transpose?: number;
  pan?: number;
  mute?: boolean;
}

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

export interface LibraryIndex {
  items: Array<Record<string, any>>;
  byId: Map<string, Record<string, any>>;
}

export declare function loadConsoles(): Promise<Array<Record<string, any>>>;
export declare function loadMics(): Promise<Array<Record<string, any>>>;
export declare function loadLibraryIndex(): Promise<LibraryIndex>;
export declare function validateStudioTemplate(
  tpl: any,
  ctx?: {
    consoles?: Array<Record<string, any>>;
    mics?: Array<Record<string, any>>;
    libraryById?: Map<string, Record<string, any>> | Record<string, Record<string, any>>;
  }
): { ok: boolean; errors: string[] };
export declare function verifyStudioTemplate(tpl: any): Promise<{ ok: boolean; errors: string[] }>;
export declare function loadStudioTemplates(dir?: string): Promise<StudioTemplate[]>;
export declare function loadStudioTemplate(id: string, dir?: string): Promise<StudioTemplate | null>;
export declare function templateToSpl(tpl: StudioTemplate): string;
