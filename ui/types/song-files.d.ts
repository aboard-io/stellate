/** the kinds of file that are a whole song (ui/os/app/song-files.js) */
interface S88SongFiles {
  ends: string[];
  is(name: string): boolean;
  open(bytes: Uint8Array, name: string): Promise<{ name: string; parts?: number; notes?: number; left?: string[] } | null>;
}
interface S88AppApi {
  songFiles: S88SongFiles;
  part(name: string, ...files: string[]): Promise<any>;
}
