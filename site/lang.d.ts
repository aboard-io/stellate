// Public globals of the generated site/lang scripts, verified by site-languages --check.
declare var S88Catalog: Record<string, {name:string; dir:string; words:boolean}>;
declare var S88Words: Record<string, string[]>;
declare var FluentBundle: typeof import('@fluent/bundle');
declare var S88L10n: {
  ready(): Promise<void>;
  lang(): string;
  t(id:string, args?:Record<string,string|number>): string;
  fromSource(id:string, source:string): string;
};
