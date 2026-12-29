export * from '../../ui/lib/music/index.d.ts';

export interface MidiNote {
  s: number;
  n: number;
  l: number;
  v?: number;
  [k: string]: any;
}

export declare function midiToName(midi: number): string;
export declare function nameToMidi(name: string | number): number;
export declare function transposeNotes<T extends MidiNote>(notes: readonly T[], semitones: number): T[];
export declare function quantizeNotes<T extends MidiNote>(notes: readonly T[], grid?: number): T[];
