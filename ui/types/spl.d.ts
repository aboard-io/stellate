// STELLATE 88: internal types for the SPL interpreter and compiler (ui/os/core/spl.js).
// Not loaded by the page.

type SplMap = { [key: string]: SplVal };
type SplAbsent = { readonly absent: true };
type SplFn = (R: SplRun, line: number, ...args: (SplVal | SplAbsent)[]) => SplVal | Promise<SplVal>;
type SplVal = number | string | boolean | null | SplVal[] | SplMap | SplFn;

interface S88SplApi {
  copy(x: SplVal | undefined): SplVal;
}

interface SplFstrPartStr { k: 'str'; v: string }
interface SplFstrPartExpr { k: 'expr'; tk: SplTok[] }
type SplFstrPart = SplFstrPartStr | SplFstrPartExpr;

type SplTok =
  | { t: 'num'; v: number; line?: number }
  | { t: 'str' | 'id' | 'dot' | 'op'; v: string; line?: number }
  | { t: 'fstr'; parts: SplFstrPart[]; raw: string; v?: string; line?: number };

interface SplParam {
  name: string;
  type: string | null;
  default: SplExpr | null;
}

type SplMapEntry = [string, SplExpr] | { spread: true; e: SplExpr };

interface SplExpr {
  k: string;
  v?: SplVal;
  n?: string | SplExpr;
  a?: SplExpr;
  b?: SplExpr;
  e?: SplExpr;
  y?: SplExpr;
  o?: string;
  f?: string | SplExpr;
  args?: SplExpr[];
  kw?: [string, SplExpr][] | null;
  xs?: SplExpr;
  fn?: SplExpr;
  items?: SplExpr[];
  kv?: SplMapEntry[];
  parts?: SplExpr[];
  raw?: string;
  path?: (string | SplExpr)[];
  here?: boolean;
  by?: SplExpr | null;
  iter?: SplExpr;
  as?: string | null;
  cond?: SplExpr | null;
  ps?: string[];
  params?: SplParam[];
  retType?: string | null;
  body?: SplExpr;
  line?: number;
  ty?: string;
  hintTy?: string | null;
  cs?: string[] | null;
}

type SplStmtList = SplStmt[] & { $js?: Map<string, SplFn> };

interface SplStmt {
  k: string;
  line: number;
  cs?: string[] | null;
  cmd?: boolean;
  lets?: string[];
  n?: string;
  e?: SplExpr | null;
  names?: (string | null)[];
  rest?: string | null;
  fields?: { key: string; name: string }[];
  f?: string;
  ps?: string[];
  params?: SplParam[];
  retType?: string | null;
  exported?: boolean;
  body?: SplStmtList;
  a?: SplExpr;
  path?: (string | SplExpr)[];
  yes?: SplStmt[];
  no?: SplStmt[];
  from?: SplExpr;
  v?: string;
  as?: string | null;
  id?: string;
  args?: Record<string, SplExpr>;
  how?: string;
  o?: string;
  xs?: SplExpr[];
  act?: SplStmt | null;
  not?: boolean;
  $js?: Map<string, (R: SplRun, M: SplVarScope) => void | Promise<void>>;
}

interface SplDef {
  k: 'def';
  f: string;
  ps: string[];
  params?: SplParam[];
  retType?: string | null;
  exported?: boolean;
  body: SplStmtList;
  line?: number;
  cs?: string[] | null;
  cmd?: boolean;
  lib?: string;
  origName?: string;
  env?: Record<string, string>;
  ns?: Record<string, SplMap>;
  native?: SplFn;
}

interface SplDsp {
  k: 'dsp';
  f: string;
  ps: string[];
  params: SplParam[];
  retType: string | null;
  exported: boolean;
  lines: { line: number; text: string }[];
  line: number;
}

interface SplClosureMeta {
  name: string;
  ps: string[];
  minArity: number;
  async: boolean;
}

interface SplFrame {
  fn: string;
  file: string;
  line: number;
}

interface SplErr extends Error {
  line: number;
  explicit?: boolean;
  lib?: number;
  bare?: { id: string; said: string };
  splFrames?: SplFrame[];
  expect?: { want: string; got: string; note?: string };
}

interface SplMeter {
  s: number;
  m: number;
  l: number;
  done?: boolean;
}

interface SplRun extends SplMeter {
  f: string;
  file: string;
  stack: { fn: string; file: string; callLine: number }[];
  pipeVals: SplVal[];
  c: number;
  d: number;
  out: string[];
  h: SplHost;
  defs: Record<string, SplDef>;
  F: Record<string, SplFn>;
  N: Record<string, number>;
  MIN: Record<string, number>;
  W: Record<string, boolean>;
  mapAt(line: number, value: object): object;
}

interface SplVarScope {
  map?: Map<string, SplVal>;
  parent?: SplVarScope | null;
  has(k: string): boolean;
  get(k: string): SplVal | undefined;
  set(k: string, val: SplVal): unknown;
  assign?(k: string, val: SplVal): boolean;
}

interface SplRet {
  __spl_ret: true;
  v: SplVal;
}

type SplExprClosure = ((v: SplVarScope) => SplVal | Promise<SplVal>) & { w?: boolean };
type SplStmtClosure = ((v: SplVarScope) => SplVal | SplRet | void | Promise<SplVal | SplRet | void>) & { w?: boolean };

interface SplWriteJsOpts {
  top: boolean;
  ps: string[];
  params?: SplParam[] | undefined;
  fnName?: string;
  file?: string | null;
  lib: string | null;
  env?: Record<string, string> | null;
  ns?: Record<string, SplMap> | null;
  again: boolean;
  waits: (f: string) => boolean;
  async: boolean;
  origins?: boolean;
}

interface SplLibInfo {
  lib: string;
  env: Record<string, string>;
  ns: Record<string, SplMap>;
  nsObj: SplMap;
  nsKeys: string[];
  flatMap: Record<string, string>;
  hasExport: boolean;
}

interface SplParseOk {
  ok: true;
  prog: SplStmt[];
  defs: Record<string, SplDef>;
  dsps: Record<string, SplDsp>;
  uses: string[];
  imports: { path: string; alias: string | null; line: number }[];
  hasExport: boolean;
  tests: SplTest[];
}

interface SplParseErr {
  ok: false;
  error: string;
  line: number;
  continuation?: number;
  bare?: { id: string; said: string };
}

type SplParseResult = SplParseOk | SplParseErr;
