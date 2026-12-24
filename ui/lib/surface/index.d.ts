// Stellate 88 — Zoomable UI Library TypeScript Contract (GPL-3.0-or-later)
export interface Point2D {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CameraView {
  x: number;
  y: number;
  z: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface HoldRectOptions {
  pad?: number;
  insetTop?: number;
  insetRight?: number;
  insetBottom?: number;
  insetLeft?: number;
  minZoom?: number;
  maxZoom?: number;
}

export interface FlyTrajectoryOptions {
  durationMs?: number;
  reducedMotion?: boolean;
  ease?: (t: number) => number;
}

export interface FlyTrajectory {
  durationMs: number;
  distance: number;
  hop: boolean;
  sample(t: number): CameraView;
}

export interface WheelClassifier {
  isMouseWheel(event: { ctrlKey?: boolean; metaKey?: boolean; deltaMode?: number; deltaX?: number; deltaY?: number }, now?: number): boolean;
  reset(): void;
}

export interface FitScaledBoxOptions {
  cache?: Map<string, number>;
  cacheKey?: string;
  minWidth?: number;
  maxWidth?: number;
  maxCacheSize?: number;
}

export interface SurfaceItem extends Rect {
  id: string;
  name?: string;
  subtitle?: string;
  kind?: 'folder' | 'card' | string;
  color?: string;
  head?: number;
  d3?: number;
  sig?: () => string | number;
  [key: string]: any;
}

export interface ZoomStageOptions {
  items?: SurfaceItem[];
  render?: (item: SurfaceItem, level: 1 | 2 | 3, stage: ZoomStage) => HTMLElement | null;
  drawFar?: (ctx: CanvasRenderingContext2D, item: SurfaceItem, sx: number, sy: number, sw: number, sh: number, view: CameraView) => void;
  levelOf?: (item: SurfaceItem, view: CameraView, currentLevel: number) => 0 | 1 | 2 | 3;
  onSelect?: (item: SurfaceItem | null) => void;
  onOpen?: (item: SurfaceItem) => void;
  minimap?: boolean;
  controls?: boolean;
  hashRouting?: boolean;
  minZoom?: number;
  maxZoom?: number;
  pad?: number;
}

export declare function clamp(value: number, min: number, max: number): number;
export declare function holdRect(rect: Rect, viewport: ViewportSize, opts?: HoldRectOptions): CameraView;
export declare function zoomAtPoint(view: CameraView, factor: number, px: number, py: number, opts?: { minZoom?: number; maxZoom?: number }): CameraView;
export declare function flyTrajectory(fromView: CameraView, toView: CameraView, viewport: ViewportSize, opts?: FlyTrajectoryOptions): FlyTrajectory;
export declare function createWheelClassifier(): WheelClassifier;
export declare function isVisible(rect: Rect, view: CameraView, viewport: ViewportSize, margin?: number): boolean;
export declare function fitScaledBox(item: SurfaceItem, box: HTMLElement, inner: HTMLElement | null, opts?: FitScaledBoxOptions): number;

export declare function packStrips<T>(
  list: T[],
  x: number,
  y: number,
  w: number,
  h: number,
  aim?: number,
  weightOf?: (node: T) => number
): Array<[T, number, number, number, number]>;
export declare const strips: typeof packStrips;
export declare function grid(count: number, w: number, h: number, aim: number): [number, number];
export declare function packFolder(node: any, x: number, y: number, w: number, h: number, opts?: {
  shape?: (key: any, node: any) => number;
  folders?: any[];
  tiles?: any[];
  maxHeader?: number;
  padRatio?: number;
  stripRatio?: number;
  weightOf?: (node: any) => number;
}): { folders: any[]; tiles: any[] };
export declare const lay: typeof packFolder;
export declare function buildTree(
  groups: Array<{ id: string; name: string; color?: string; icon?: string; weight?: number; items?: any[]; kids?: any[] }>,
  opts?: { roomFactor?: (id: string) => number }
): any[];
export declare function divide<T>(
  list: T[],
  ways: Array<(items: T[]) => Array<[string, T[]]> | null>,
  opts?: { most?: number; othersLabel?: string }
): Array<{ name: string; items: T[]; kids: null }> | null;

export declare class ZoomStage {
  constructor(container: HTMLElement, options?: ZoomStageOptions);
  setItems(items: SurfaceItem[]): void;
  setView(view: CameraView): void;
  flyTo(target: string | SurfaceItem, opts?: { durationMs?: number; pad?: number; pushStack?: boolean; onDone?: () => void }): boolean;
  flyHome(opts?: { durationMs?: number; onDone?: () => void }): void;
  back(): void;
  zoomBy(factor: number, px?: number, py?: number, opts?: { animate?: boolean; durationMs?: number }): void;
  destroy(): void;
}
