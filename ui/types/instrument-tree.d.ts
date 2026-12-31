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

interface Window {
  S88InstrumentPhotos: string[];
  S88Instruments: S88InstrumentsApi;
}
