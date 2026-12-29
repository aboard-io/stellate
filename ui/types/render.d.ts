// RENDER KARAOKE (docs/STELLATE88.md 43.30): the host's film encoder, the film's container, the render's state.
interface S88FilmEncoder {
  kind: string; frame(rgba: Uint8Array, k: number): void; audio(left: Float32Array, right: Float32Array): void; ready(): Promise<void>;
  end(ms: number): Promise<{ bytes: Uint8Array; blob?: Blob; mime: string; ext: string; frames: number; packets: number }>; close(): void;
}
interface S88HostApi { encoder(o: { w: number; h: number; fps: number; rate: number; scale?: number; format?: 'auto' | 'mp4' | 'webm'; asBlob?: boolean }): Promise<S88FilmEncoder | { why: string }>; }
interface RenderPlan {
  fps: number; rate: number; bpm: number; bars: number; frames: number; songFrames: number;
  samples: number; stopAt: number; ms: number;
  at(k: number): number; stepAt(k: number): number; frameOfBar(b: number): number;
}
interface RenderApi {
  job: { state: string; plan: RenderPlan; k: number; n: number; cancel?: boolean } | null;
  last: string | null;
  RATE: number; SCALE: number; TAIL: number;
  plan(o: { bpm: number; bars: number; fps: number; rate?: number; tail?: number; map?: TempoMap | null }): RenderPlan;
  size(s: Song): { w: number; h: number };
  line(): string;
  progress(): number;
  start?(o?: Record<string, unknown>): Promise<unknown>;
  cancel?(): void;
  [k: string]: unknown;
}
interface S88AppApi { render: RenderApi; }
interface Window { S88Mkv?: Record<string, unknown>; S88Later?: S88LaterApi; }
/** how much of what is needed has come (ui/kit/loading.js) */
interface S88Meter {
  shown: number; readonly waits: string[]; clear(): void;
  need(name: string, weight?: number, bytes?: number): void; at(name: string, bytes: number, size?: number): void; done(name: string): void;
  count(name: string, r: Response): Response; wait<T>(name: string, promise: Promise<T>, weight?: number): Promise<T>;
}
interface Window { S88Loading?: { start: S88Meter; after: S88Meter; open(): void; opened: Promise<void>; fail(): boolean; quiet(): Promise<void>; scripts: Promise<void>; scriptsHere(): void }; }
/** the scripts that wait until they are used (ui/later.js) */
interface S88LaterCommands {
  whole<T extends { id: string }>(c: T | null | undefined): T | null | undefined;
  waits(id: string): boolean;
  rank(id: string): number;
  need(name: string): void;
  needs(): void;
  about(): void;
}
interface S88LaterApi {
  ran(file: string): boolean; waits(file: string): boolean; need(file: string, by?: string): void; gently(files: string[]): Promise<void>; near(others?: string[]): void;
  knows(kind: string, id: string): boolean; bring(kind: string, id: string): void; brings(kind: string): void;
  commands(o: { put(spec: CommandSpec): void; get(id: string): CommandSpec | undefined }): S88LaterCommands | null;
  hash(s: string): string; old: boolean; onNewer: null | (() => void); newer(what?: string): Error; same(): Promise<boolean>; sure(): Promise<void>; joins(of?: string): Promise<void>; guard(w: Window): void;
}
interface S88OfflineEngine { rate: number; call(cmd: string, ...args: unknown[]): unknown; process(n: number): Float32Array[]; status(): Record<string, unknown>; free(): void; }
interface S88WebApi { exportRoms?(song?: Song): Promise<{ program: WebAssembly.Module | ArrayBuffer | null; lib: unknown; tables: unknown; cards: unknown[] }>; offline?(rate: number, song?: Song): Promise<S88OfflineEngine>; }
interface VidApi { typeset(font: number, size: number, words: string): { w: number; h: number; mask: Uint8Array; width: number } | null; canType(): boolean; restart(): void; notesOf(t: number, p: number): Note[] | null; snapshot?(): boolean; }
interface S88Model { offline?(rate: number, song?: Song): Promise<S88OfflineEngine>; }
