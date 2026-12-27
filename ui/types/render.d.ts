// RENDER KARAOKE (docs/STELLATE88.md 43.30): the host's film encoder, the film's container, the render's state.
interface S88FilmEncoder {
  kind: string; frame(rgba: Uint8Array, k: number): void; audio(left: Float32Array, right: Float32Array): void; ready(): Promise<void>;
  end(ms: number): Promise<{ bytes: Uint8Array; blob?: Blob; mime: string; ext: string; frames: number; packets: number }>; close(): void;
}
interface S88HostApi { encoder(o: { w: number; h: number; fps: number; rate: number; scale?: number; format?: 'auto' | 'mp4' | 'webm'; asBlob?: boolean }): Promise<S88FilmEncoder | { why: string }>; }
interface S88AppApi { render: any; }
interface Window { S88Mkv: any; }
interface S88OfflineEngine { rate: number; call(cmd: string, ...args: unknown[]): any; process(n: number): Float32Array[]; status(): any; free(): void; }
interface S88WebApi { exportRoms?(): Promise<{ program: any; lib: any; tables: any; cards: any[] }>; offline?(rate: number): Promise<S88OfflineEngine>; }
interface VidApi { restart(): void; notesOf(t: number, p: number): Note[] | null; snapshot?(): boolean; }
interface S88Model { offline?(rate: number): Promise<S88OfflineEngine>; }
