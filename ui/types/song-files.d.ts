/** the kinds of file that are a whole song (ui/os/app/song-files.js) */
interface S88SongFiles {
  ends: string[];
  is(name: string): boolean;
  open(bytes: Uint8Array, name: string): Promise<{ name: string; parts?: number; notes?: number; left?: string[] } | null>;
}
interface S88AppApi {
  songFiles: S88SongFiles;
  /** the sound of an export made by the app the page is in (ui/os/app/shell.js) */
  appSound: { can(): boolean; make(o: any, tell: (p: number) => void, signal: AbortSignal): Promise<{ name: string, blob: { size: number } } | null> };
  part(name: string, ...files: string[]): Promise<any>;
  /** the chords of a song along the bars of its score, and the score as a drawing (ui/os/app/note-files.js) */
  scoreChords(song: any, doc: any, bars: { start: number, len: number }[]): { s: number, name: string, index: number }[];
  scorePicture(a: CommandArgs): { name: string, bytes: Uint8Array, mime: string } | null;
}
