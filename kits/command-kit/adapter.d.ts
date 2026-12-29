export declare function createS88CommandAdapter(
  S88C: {
    all(): any[];
    info?(id: string, args?: any, opts?: { now?: boolean }): any;
    can?(id: string, args?: any): boolean;
    whyNot?(id: string, args?: any): string | null | undefined;
    needsOf?(id: string): any[];
    ctx?(): any;
    watchers?: Array<(ev: any) => void>;
  },
  opts?: { onHeard?: (fn: (ev: any) => void) => () => void }
): {
  registry: { commands: Map<string, any> };
  refresh(): void;
  can(id: string, args?: any): true | string;
  context(): any;
  heard(fn: (ev: any) => void): () => void;
  close(): void;
};
