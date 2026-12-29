export interface StudioKindDescriptor {
  readonly id: string;
  readonly name: string;
  readonly about: string;
}

export interface AppManifest {
  id: string;
  title: string;
  kits: string[];
  shell: 'daw' | 'instrument' | 'pocket';
  entry: string;
  template?: string;
  plugin?: Record<string, any>;
}

export declare const STUDIO_KINDS: readonly StudioKindDescriptor[];
export declare function createStudioPlugin(opts?: {
  name?: string;
  version?: string;
  about?: string;
  kinds?: string[];
  views?: Record<string, any>;
}): any;
export declare function validateAppManifest(manifest: any): { ok: boolean; errors: string[] };
