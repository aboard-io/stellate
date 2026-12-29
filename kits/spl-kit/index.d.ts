export interface SplHost {
  has(id: string): boolean;
  check(id: string, args?: Record<string, any>): boolean;
  whyNot(id: string, args?: Record<string, any>): string;
  exec(id: string, args?: Record<string, any>): any;
  lib(name: string): any;
  readonly state: any;
  readonly song: any;
}

export interface CompiledAtlasStudio {
  shell: Record<string, any>;
  plugin: { name: string; api: number; version: string; about: string; kinds: Record<string, any> };
  data: { id: string; name: string; kind: string; children: any[] };
  leafKinds: string[];
}

export declare function createSplHost(opts: {
  graph: any;
  readState?: () => any;
  libraries?: Record<string, any>;
}): SplHost;

export declare function compileSplStudioToAtlas(
  studioSpec: { id?: string; title?: string; tree?: any; [k: string]: any },
  opts?: { graph?: any; renderKind?: (leafKind: string) => any }
): CompiledAtlasStudio;

export declare function loadSplSpec(): Promise<Record<string, any> | null>;
export declare function verifySplFile(filePath: string, opts?: { audition?: string }): Promise<Record<string, any>>;
