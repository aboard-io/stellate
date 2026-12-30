// Minimal strict declarations for tests/instrument-tree.test.mjs under tsconfig.tests.json.

interface TestInstrumentSound {
  name: string;
  for: string;
  about: string;
}

interface TestInstrumentEntry {
  id: string;
  family: string;
  kind: string;
  name: string;
  about: string;
  words: string[];
  picture: string | null;
  from?: string;
  sounds: TestInstrumentSound[];
}

interface TestInstrumentKindGroup {
  id: string;
  name: string;
  entries: TestInstrumentEntry[];
}

interface TestInstrumentFamily {
  id: string;
  name: string;
  color: string;
  picture: string | null;
  kinds: TestInstrumentKindGroup[];
}

interface TestInstrumentHit {
  entry: TestInstrumentEntry;
  sound?: number;
}

interface TestInstrumentMatch {
  entry: TestInstrumentEntry;
  sound: number;
}

interface TestS88InstrumentsApi {
  ready(): Promise<void>;
  families(): TestInstrumentFamily[];
  all(): TestInstrumentEntry[];
  get(id: string): TestInstrumentEntry | null;
  find(text: string): TestInstrumentHit[];
  of(track: TestTrack | null | undefined): TestInstrumentMatch | null;
}

interface TestOperator {
  type?: string;
  fine?: number;
  pos?: number;
  posY?: number;
  posZ?: number;
  breath?: number;
  diction?: number;
  env?: { a?: number; d?: number; s?: number; r?: number };
}

interface TestPatch {
  chip?: object; strip?: { level: number };
  name?: string;
  cut?: number;
  res?: number;
  drive?: number;
  ops?: TestOperator[];
  instrument?: { id?: string };
}

interface TestTrack {
  stands?: number;
  midiKnobs?: Record<string,string>;
  clips?: object[];
  comps?: object[];
  name?: string;
  mode?: number;
  preset?: { for: string; of: string; id: string; name: string; sum: string } | null;
  patch: TestPatch;
  kit?: TestPatch[];
  host?: { id: string; cc?: Record<string,string>; state?: { drive?: number; space?: number } } | null;
  patterns: { notes: object[] }[];
  inserts: object[];
  joins: object[];
  level: number;
  pan: number;
  mute: number;
  solo: number;
  out: number;
  width: number;
  depth: number;
  phase: number;
  sends: number[];
  sendPre: number[];
}

interface TestSong {
  micro?: object[]; tables?: object[];
  tracks: TestTrack[];
  automation?: { id: string; name: string; on: number; mode: string; target: { track: number; param: string }; points: { bar: number; val: number }[] }[];
}

interface TestWindowExtras {
  S88Host: { say(text:string):void };
  S88Hosts: { params(song: TestSong, t: number): {key:string}[]; saved(): object[] };
  S88Instruments: TestS88InstrumentsApi;
  S88C: {
    exec(id: string, args?: { t?: number; id?: string; sound?: number }): Promise<unknown>;
    ctx(): object;
    get(id: string): { whyNot?: (ctx: object, args: { t?: number; id?: string; sound?: number }) => string } | undefined;
  };
  S88: {
    song: TestSong;
    patch(p?: { name?: string }): TestPatch;
    note(n: { s: number; n: number; l: number; v: number }): object;
    insert(o: { type: string; mix?: number }): object;
    gridOf(tr: TestTrack, inserts: object[]): { inserts: object[]; joins: object[] };
  };
  S88Ops: { clone<T>(x: T): T };
  S88Doc: { load(song: TestSong): void };
  S88DrumMachines: { defs: Record<string, object> };
  S88DroneVoices: { PRESETS: { id: string; name: string }[] };
  S88TableThings: { id: string; shelf?: string; keys?: unknown }[];
  S88L: { user: { patches: { name: string; json: object }[]; kits: { name: string; json: object }[] } };
}
