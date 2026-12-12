// CLIP ART DISK 1 and PHOTO DISK 1 (docs/STELLATE88.md 43.37): ui/os/app/art.js (the disks, their commands) and
// ui/os/hires/pages/v-art.js (LIBRARY's CLIP ART and PHOTOS), beside ui/types/app-a.d.ts's VidApi.

/** an icon of the clip art disk: w x h indexes of PAINT's palette, 0 the key */
interface ArtIcon { id: string; name: string; cat: string; w: number; h: number; px: Uint8Array }
/** a photo of the photo disk (ui/photos/index.json): its picture ui/photos/<file>, its card */
interface ArtPhoto { id: string; name: string; cat: string; file: string; title?: string; author?: string; year?: string | number; licence?: string; page?: string; url?: string; note?: string }
/** a picture read: 320 x 200 indexes and the picture's palette (12-bit colours) */
interface ArtPicture { px: Uint8Array; pal: number[] }
/** window.S88App.art */
interface ArtApi {
  KINDS: string[]; SIZES: number[];
  /** what LIBRARY shows: 0 films, 1 clip art, 2 photos */
  kind(): number;
  setIcons(v: unknown): void;
  icons(): ArtIcon[];
  iconsReady(): Promise<void>;
  iconCats(): string[];
  artCat(): number;
  inCat(cat: number): { q: ArtIcon; k: number }[];
  icon(): ArtIcon | null;
  /** the size picked: 1, 2 or 4 times as drawn */
  size(): number;
  scaled(q: ArtIcon, k: number): { w: number; h: number; px: Uint8Array };
  iconClip(q: ArtIcon, k: number): VidClip;
  brushOf(q: ArtIcon, k: number, pal: number[] | null): RasterBrush;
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
  /** the screen's: a photo's thumbnail as an image (v-art.js) */
  thumb?: (p: ArtPhoto) => HTMLImageElement | null;
}
/** the screen's part (v-art.js) */
interface S88ScreenApi {
  /** LIBRARY's CLIP ART or PHOTOS, drawn in the view's box */
  artLibrary?(x: number, y: number, w: number, h: number, s: Song): void;
}
