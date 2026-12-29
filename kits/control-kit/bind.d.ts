export type ControlKind = 'knob' | 'choice' | 'toggle' | 'text' | 'action';

export interface BoundControl {
  el: any;
  kind: ControlKind;
  label: string;
  min?: number;
  max?: number;
  choices: any[] | null;
  meta: {
    kind: ControlKind;
    label: string;
    value: any;
    enabled: boolean;
    reason: string;
    min?: number;
    max?: number;
    choices: any[] | null;
  };
  set(value?: any): any;
  update(): BoundControl['meta'];
  onModulate: (() => any) | null;
  onHelp: (() => any) | null;
  destroy(): void;
}

export declare function inferControlKind(entry: any, valueKey?: string): ControlKind;
export declare function bindControl(
  graph: any,
  commandId: string,
  opts?: {
    arg?: string;
    args?: Record<string, any>;
    kind?: ControlKind;
    label?: string;
    el?: any;
    createElement?: (tag: string) => any;
    get?: (slices: any) => any;
    checkCan?: (graph: any, commandId: string, args: any) => true | string;
    onModulate?: (commandId: string, args: Record<string, any>) => any;
    onHelp?: (commandId: string, args: Record<string, any>) => any;
  }
): BoundControl;
