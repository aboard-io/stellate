interface S88PlainApi {
  instruments?: {
    catalog: S88InstrumentsApi;
    model: Pick<S88Model, 'song' | 'statusTo'>;
    commands: Pick<S88CApi, 'ctx' | 'get' | 'whyNot' | 'when' | 'exec'>;
  };
}
interface PickerPage {
  pickerSong: { ops: Pick<S88OpsApi, 'clone' | 'equal'>; doc: Pick<S88DocApi, 'load'> };
  U: { t: number };
  pickerBase?(): string;
  playing(): boolean;
  paint(): void;
  say(words: string): void;
  browse: {
    end(): void;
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
  S88InstrumentName: {
    connect(page: PickerPage): void;
    button(t: number, name: string, symbol?: string): HTMLElement | null;
    open(t: number, origin?: HTMLElement | null, address?: string): Promise<void>;
    route(hash: string): boolean;
    readonly active: boolean;
  };
  S88InstrumentPicker?: (page: PickerPage, catalog: S88InstrumentsApi, track: number, origin: HTMLElement | null,
    address: string, closed: (returnTo?: string) => void) => () => void;
}
