// Types for the unified instrument catalog (ui/instrument-tree.js) and track.instrument command.

interface InstrumentSound {
  /** General MIDI number, independent of translated names and digits. */
  program?: number;
  /** Human-readable preset or variant name within the instrument. */
  name: string;
  /** Source address used to load the sound (e.g. "patches:cello-model", "gm:cello", "racks:quintet"). */
  for: string;
  /** One-line plain-English description of this variant. */
  about: string;
}

interface InstrumentEntry {
  /** Stable catalog identifier for the instrument (e.g. "cello", "grand-piano"). */
  id: string;
  /** Family id matching one of the 13 families in S88Instruments.families(). */
  family: string;
  /** Kind id within the family. */
  kind: string;
  /** Display name of the instrument. */
  name: string;
  /** Plain one-line description of what the instrument is. */
  about: string;
  /** Search terms: alternate names, materials, playing techniques, origins, and GM references. */
  words: string[];
  /** Relative path under ui/ (e.g. "kit/shelf/preset-cello-saw.webp") if an exact photo exists, else null. */
  picture: string | null;
  /** Geographic or cultural origin when applicable. */
  from?: string;
  /** Individual playable sounds/variants gathered inside this instrument. */
  sounds: InstrumentSound[];
}

interface InstrumentKindGroup {
  /** Stable kind identifier within its family. */
  id: string;
  /** Localized display name of the kind. */
  name: string;
  /** Instrument entries belonging to this kind. */
  entries: InstrumentEntry[];
}

interface InstrumentFamily {
  /** Stable family identifier. */
  id: string;
  /** Localized display name of the family. */
  name: string;
  /** Accent hex color for the family. */
  color: string;
  /** Representative relative picture path under ui/ (kit/shelf/*.webp) or null. */
  picture: string | null;
  /** Ordered kinds (3 to 9) within this family. */
  kinds: InstrumentKindGroup[];
}

interface InstrumentHit {
  /** Matched catalog entry. */
  entry: InstrumentEntry;
  /** Optional 0-based index into entry.sounds when a specific variant matched best. */
  sound?: number;
}

interface InstrumentMatch {
  /** Catalog entry currently played by the track. */
  entry: InstrumentEntry;
  /** 0-based index into entry.sounds of the closest matching variant. */
  sound: number;
}

interface S88InstrumentsApi {
  /** Lazily loads only the metadata files needed to build the catalog (no work at script load). */
  ready(): Promise<void>;
  /** All 13 families in canonical order, each containing its kinds and entries. */
  families(): InstrumentFamily[];
  /** Flat list of every instrument entry in the catalog. */
  all(): InstrumentEntry[];
  /** Looks up one instrument entry by id, or null if not found. */
  get(id: string): InstrumentEntry | null;
  /** Searches across names, alternate names, family, materials, origin, GM numbers, and sounds; best first. */
  find(text: string): InstrumentHit[];
  /** Identifies which catalog instrument and sound index a track currently has, even after controls moved. */
  of(track: Track | null | undefined): InstrumentMatch | null;
}

interface S88VoiceEngineDef {
  id: string;
  name: string;
  group: string;
  op: { engine: number; voiceType: number; style: number; choir: number };
}

declare var S88InstrumentPoints: Record<string,number[][]>;
declare var S88InstrumentPhotos: string[];
declare var S88Instruments: S88InstrumentsApi;

// ---- a modelled instrument as it stands in the room (ui/kit/model-shapes.js, ui/kit/model-pictures.js)
/** a place on an instrument, in metres, or in its picture, in pixels */
type ModelPoint = [x: number, y: number];
/** what a picture looks at (S88ModelShapes.look): a key, and each setting from 0 to 1 */
interface ModelLook { op: Partial<Operator>; key: number; v(name: string): number }
/** where it is played. field: the setting that moves it, '' when nothing does */
interface ModelTouch { kind: string; field: string; at(t: number): ModelPoint; say(t?: number): string; size?: number }
/** a part that can be taken and moved, by the setting it stands for */
interface ModelMove { id: string; name: string; field: string; at(t: number): ModelPoint; say(t?: number): string }
/** an instrument as a thing, in metres: what each of these is stands at the top of model-shapes.js */
interface ModelShape {
  name: string; w: number; d: number; deep: number; k: [low: number, high: number]; hi: [ModelPoint, ModelPoint]; lo: [ModelPoint, ModelPoint];
  heard?: string; lay?: boolean; touch(c: ModelLook): ModelTouch; facts(c: ModelLook): unknown[]; more?(c: ModelLook): (ModelMove | false | null)[];
}
interface S88ModelShapesApi {
  of(op: Partial<Operator> | null | undefined): ModelShape | null;
  look(op: Partial<Operator>, key: number): ModelLook;
  moves(s: ModelShape, c: ModelLook): ModelMove[];
  most(field: string): number;
  middle(s: ModelShape): number;
  source(s: ModelShape, which: 'hi' | 'lo', key: number): ModelPoint;
  rows(): { type: string; rows: { name: string; n: number[] }[] }[];
  cm(metres: number): string;
  TYPES: string[];
}
/** a photograph of an instrument, and where on it the sliders of its panel take hold */
interface ModelPhoto { id?: string; src: string; points?: number[][] | undefined }
/** the page the pictures are on: its song, and how to change it */
interface ModelPicturesHost {
  song(): Song;
  command(id: string, args: object, o: { at: { track: number }; label: string; merge: string; quiet?: boolean | undefined }): unknown;
  render(): void;
}
interface ModelPictureMore { key?: number; dry?: boolean; bare?: boolean; still?: boolean; held?: string; offs?: Record<string, ModelPoint> }
interface S88ModelPicturesApi {
  photo(op: Partial<Operator> | null | undefined, patch?: { instrument?: { id?: string } | undefined } | null): { id: string; src: string; points: number[][] | undefined } | null;
  /** what is not the ground of a photograph */ bounds(px: ArrayLike<number>, w: number, h: number): [number, number, number, number] | null;
  layout(w: number, h: number, count: number, corners?: number): {
    width: number; height: number; left: number; top: number; scale: number; sides: boolean; n: number;
    at(i: number, value: number): ModelPoint; slot(i: number): number;
  };
  portrait(picture: ModelPhoto, name: string, bars: RangeControl[], more?: { track?: number | undefined; mics?: boolean }): HTMLElement;
  panel(picture: ModelPhoto, name: string, bars: RangeControl[], track?: number): object;
  spot(op: Partial<Operator>, at: ModelPoint, w: number, h: number, bare?: boolean): ModelPoint | null;
  how(op: Partial<Operator>, patch: Patch | null | undefined, key: number): string;
  /** the pair alone, to lie over a photograph */ ears(track: number): SVGSVGElement;
  micSign(x: number, y: number): string;
  /** puts the pair up, with these settings of it */ pair(track: number, set: Record<string, number>, gesture?: string): void;
  pairOf(track: number): Record<string, number>;
  /** how far off, in words, at a setting from 0 to 100 */ away(height: number): string;
  lobe(kind: number, x: number, y: number, r: number): string;
  host(page: ModelPicturesHost): void;
  tick(now?: number): void;
  mics(track: number): void;
  draw(op: Partial<Operator>, patch: Patch | null | undefined, w: number, h: number, more?: ModelPictureMore): string;
  beside(op: Partial<Operator>, patch: Patch | null | undefined, w: number, h: number, more?: ModelPictureMore): string;
}
declare var S88ModelShapes: S88ModelShapesApi;
declare var S88ModelPictures: S88ModelPicturesApi;

interface Window {
  S88InstrumentPhotos: string[];
  S88Instruments: S88InstrumentsApi;
  S88ModelShapes: S88ModelShapesApi;
  S88ModelPictures: S88ModelPicturesApi;
}
