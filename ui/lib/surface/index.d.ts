// Stellate 88 — Zoomable UI Library TypeScript Contract (MIT)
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

export declare function clamp(value: number, min: number, max: number): number;
/**
 * @handbook surface-camera-coordinates
 * Use world units for the rectangle and screen pixels for the viewport.
 * `holdRect` centers the rectangle after reserving the four insets. Its default
 * padding factor of 0.9 leaves a margin. The default zoom range is 0.01–30.
 *
 * A camera view stores the world coordinates `x` and `y` of the upper-left corner
 * and a scale `z` in pixels per world unit. Pass the pointer position in viewport
 * pixels to `zoomAtPoint`. The world point beneath the pointer stays fixed.
 * @endhandbook
 */
export declare function holdRect(rect: Rect, viewport: ViewportSize, opts?: HoldRectOptions): CameraView;
export declare function zoomAtPoint(view: CameraView, factor: number, px: number, py: number, opts?: { minZoom?: number; maxZoom?: number }): CameraView;
/**
 * @handbook surface-camera-flight
 * `flyTrajectory` computes a pan and zoom using the approach of van Wijk and Nuij
 * (2003). Pass two camera views and a viewport. Divide elapsed milliseconds by
 * `durationMs` and pass progress from 0 to 1 to `sample`. The trajectory applies
 * its own easing, so feed it linear progress. Honor the user's motion preference
 * through `reducedMotion`.
 * @endhandbook
 */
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
