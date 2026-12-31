// What tests/genre-studio-keep.test.mjs reads of the app. The rest of it is in genre-studio.d.ts.
interface KeepChord { deg: number; q?: string; beats?: number }
interface KeepProg { chords: KeepChord[] }
interface KeepGenre extends StageGenre {
  swing: number; cycles: number[][]; mode: string; progs?: KeepProg[]; changes?: object[]; choose?: { cycles?: object }; sections: { name?: string }[];
}
interface KeepSong extends StageSong { name: string; progs: KeepProg[]; tracks: (StageTrack & { mode: number })[] }
interface KeepItem extends StageMapItem { meta: { kind: string; icon?: string; about?: string } }
interface KeepRecipe {
  read(): KeepItem[]; run(key: string, values?: StageJson, how?: { confirmed?: boolean }): Promise<StageRan>;
}
interface KeepHistory { undo(): void; redo(): void }
interface KeepFrame { S88RoomHost?: { open(id: string, el: StudioTestNode, up: object): Promise<void> } }
interface KeepPage {
  addEventListener?: () => void;
  S88: Omit<StageModel, 'song' | 'band'> & {
    song: KeepSong; stop(): void;
    band: { ready?: Promise<object>; genres(): { name: string }[]; stellateGenre(name: string): KeepGenre; setOwnGenres(l: object[]): void;
      rollGenre(g: KeepGenre, seed: number): KeepGenre };
  };
  S88C: { get(id: string): object | undefined; when(id: string): boolean; exec(id: string, args?: StageJson, how?: { confirmed?: boolean }): unknown };
  S88App: Omit<GenreStage['S88App'], 'designGenreParts' | 'bandMake'> & {
    designGenreParts: { current(): { genre: KeepGenre | null; dirty: boolean }; partsOf(g: KeepGenre): { progs: KeepProg[] } };
    bandMake(name: string, seed: number, quiet?: boolean): Promise<KeepSong>;
    designGenreScript(g: KeepGenre): string; playing(): boolean; followEngine(): void;
  };
  S88Doc: { history: { label: string }[]; future: object[]; seal(): void; load(song: object): boolean };
  S88Ops: object; S88Edits: object; S88L10n: object;
  S88Drawers: { ready(name: string): Promise<object> };
  S88L: { user: { genres: object[] }; saveUser(kind: string, name: string, g: KeepGenre): Promise<unknown> };
  S88Host: { confirm(q: { text: string }, ok: () => void): void };
  S88Shapes: { pulse(): number };
  S88Plain: { _undo?: object };
  S88Hold: { start(e: object, hand: { end(): void }): object | null; finish(at: object): void };
  S88GenreStudio: { recipe(): KeepRecipe; modeName(mode: string): string };
  S88GenreStudioLab: {
    mount(box: StudioTestNode, host: object, atlas: (box: StudioTestNode, map: KeepRecipe) => { destroy(): void }): Promise<void>;
    stop(): void; history(): KeepHistory | null;
  };
  S88StudioLabs: { runtime: { activeApp: string } };
}
