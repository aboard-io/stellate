export interface VideoEngine {
  readonly spec: typeof VIDEO_SPEC;
  readonly modes: typeof VIDEO_MODES;
  call(cmd: string, ...args: any[]): Promise<any>;
  setMode(mode: string): Promise<any>;
  setSize(width: number, height: number): Promise<any>;
  renderFrame(time?: number): Promise<any>;
  dispose(): void;
}

export declare const VIDEO_SPEC: Readonly<{
  chip: 'VSE-88';
  cmakeTarget: 'vse88';
  maxInstructions: number;
  presets: Readonly<{ classic: { width: number; height: number }; wide: { width: number; height: number } }>;
  glitchEffects: number;
  wipes: number;
}>;
export declare const VIDEO_MODES: ReadonlyArray<{ id: string; name: string }>;
export declare function createVideoEngine(host: { call(cmd: string, ...args: any[]): Promise<any>; dispose?(): void }): VideoEngine;
