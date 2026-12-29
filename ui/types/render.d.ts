// RENDER KARAOKE (docs/STELLATE88.md 43.30): the host's film encoder, the film's container, the render's state.
interface S88FilmEncoder {
  kind: string; frame(rgba: Uint8Array, k: number): void; audio(left: Float32Array, right: Float32Array): void; ready(): Promise<void>;
  end(ms: number): Promise<{ bytes: Uint8Array; blob?: Blob; mime: string; ext: string; frames: number; packets: number }>; close(): void;
}
interface S88HostApi { encoder(o: { w: number; h: number; fps: number; rate: number; scale?: number; format?: 'auto' | 'mp4' | 'webm'; asBlob?: boolean }): Promise<S88FilmEncoder | { why: string }>; }
interface S88AppApi { render: any; }
interface Window { S88Mkv: any; S88Later?: S88LaterApi; }
/** how much of what is needed has come (ui/kit/loading.js) */
interface S88Meter {
  shown: number; readonly waits: string[]; clear(): void;
  need(name: string, weight?: number, bytes?: number): void; at(name: string, bytes: number, size?: number): void; done(name: string): void;
  count(name: string, r: Response): Response; wait<T>(name: string, promise: Promise<T>, weight?: number): Promise<T>;
}
interface Window { S88Loading?: { start: S88Meter; after: S88Meter; open(): void; opened: Promise<void>; fail(): boolean; quiet(): Promise<void>; scripts: Promise<void>; scriptsHere(): void }; }
/** the scripts that wait until they are used (ui/later.js) */
interface S88LaterApi {
  ran(file: string): boolean; waits(file: string): boolean; need(file: string, by?: string): void; gently(files: string[]): Promise<void>; near(others?: string[]): void;
  knows(kind: string, id: string): boolean; bring(kind: string, id: string): void; brings(kind: string): void;
  commands(o: { put(spec: any): void; get(id: string): any }): any;
  hash(s: string): string; old: boolean; onNewer: null | (() => void); newer(what?: string): Error; same(): Promise<boolean>; sure(): Promise<void>; joins(of?: string): Promise<void>; guard(w: any): void;
}
interface S88OfflineEngine { rate: number; call(cmd: string, ...args: unknown[]): any; process(n: number): Float32Array[]; status(): any; free(): void; }
interface S88WebApi { settled(): Promise<unknown>; cardFilesFor(song: RawSong): Set<string>; exportRoms?(song?: RawSong): Promise<{ program: any; lib: any; tables: any; cards: any[] }>; offline?(rate: number, song?: RawSong): Promise<S88OfflineEngine>; }
interface VidApi { typeset(font: number, size: number, words: string): { w: number; h: number; mask: Uint8Array; width: number } | null; canType(): boolean; restart(): void; notesOf(t: number, p: number): Note[] | null; snapshot?(): boolean; }
interface S88Model { offline?(rate: number, song?: RawSong): Promise<S88OfflineEngine>; }
