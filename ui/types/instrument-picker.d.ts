// The picker consumes the public catalog only. The shelf and sound data stay with its owner.
interface PickerEntry {
  id: string;
  family: string;
  kind: string;
  name: string;
  about: string;
  words: string[];
  picture: string | null;
  from?: string;
  sounds: { name: string; for: string; about: string }[];
}
interface PickerFamily {
  id: string;
  name: string;
  color: string;
  picture: string | null;
  kinds: { id: string; name: string; entries: PickerEntry[] }[];
}
interface PickerHit { entry: PickerEntry; sound?: number }
interface PickerCatalog {
  ready(): Promise<void>;
  families(): PickerFamily[];
  all(): PickerEntry[];
  get(id: string): PickerEntry | null;
  find(text: string): PickerHit[];
  of(track: Track): { entry: PickerEntry; sound: number } | null;
}
interface PickerPage {
  U: { t: number };
  playing(): boolean;
  paint(): void;
  say(words: string): void;
  browse: {
    stop(): void;
    readonly on: string;
    watchHearing(f: (id: string) => void): () => void;
    audition(item: {
      id: string; name: string; track: number; phrase: string;
      instrumentOps(song: Song): Promise<Op[]>;
    }): Promise<void>;
  };
}
interface Window {
  S88Instruments?: PickerCatalog;
  S88InstrumentName: {
    connect(page: PickerPage): void;
    button(t: number, name: string, symbol?: string): HTMLElement | null;
    open(t: number, origin?: HTMLElement | null, address?: string): Promise<void>;
    route(hash: string): boolean;
    readonly active: boolean;
  };
  S88InstrumentPicker?: (page: PickerPage, catalog: PickerCatalog, track: number, origin: HTMLElement | null,
    address: string, closed: () => void) => () => void;
}
