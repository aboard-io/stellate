// PHOTO DISK 1 (docs/STELLATE88.md 43.37): ui/os/app/art.js (the disk, its commands),
// beside ui/types/app-a.d.ts's VidApi.

/** a photo of the photo disk (ui/photos/index.json): its picture ui/photos/<file>, its card */
interface ArtPhoto { id: string; name: string; cat: string; file: string; title?: string; author?: string; year?: string | number; licence?: string; page?: string; url?: string; note?: string }
/** a picture read: 320 x 200 indexes and the picture's palette (12-bit colours) */
interface ArtPicture { px: Uint8Array; pal: number[] }
/** window.S88App.art */
interface ArtApi {
  KINDS: string[];
  /** what LIBRARY shows: 0 films, 1 photos */
  kind(): number;
  setPhotos(list: ArtPhoto[] | null): void;
  photos(): ArtPhoto[];
  photosReady(): Promise<void>;
  photoCats(): string[];
  photoCat(): number;
  photosIn(cat: number): { p: ArtPhoto; k: number }[];
  photo(): ArtPhoto | null;
  readPNG(bytes: Uint8Array): Promise<{ w: number; h: number; px: Uint8Array; pal: number[] } | null>;
  pictures: Record<string, ArtPicture | null>;
  load(p: ArtPhoto): Promise<ArtPicture | null>;
  photoClip(p: ArtPhoto, d: ArtPicture): VidClip;
  room(s: Song, slot: number): boolean;
  putPhoto(slot: number, p: ArtPhoto): Promise<VidClip | null>;
  /** the screen's: a photo's thumbnail as an image */
  thumb?: (p: ArtPhoto) => HTMLImageElement | null;
}
