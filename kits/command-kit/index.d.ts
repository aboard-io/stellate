export * from '../../ui/lib/command-graph/index.js';
export * from '../../ui/lib/ops/index.d.ts';
export { createS88CommandAdapter } from './adapter.js';
export declare function definePart<S extends Record<string, any> = Record<string, any>>(spec: {
  name: string;
  state?: S;
  commands?: Record<string, any>;
  hints?: (ctx: any) => any[];
  checks?: Record<string, any>;
}): { name: string; state: S; commands: Record<string, any>; hints?: (ctx: any) => any[]; checks?: Record<string, any> };
