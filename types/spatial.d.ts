export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface SpatialEntry<T> extends BBox {
  item: T;
}

export interface SpatialIndex<T> {
  size: number;
  bounds(): BBox | null;
  search(query: BBox): SpatialEntry<T>[];
  hit(x: number, y: number): SpatialEntry<T>[];
  nearest(x: number, y: number, k?: number): (SpatialEntry<T> & { distSq: number })[];
}

export function createSpatialIndex<T>(
  items: readonly SpatialEntry<T>[],
  opts?: { nodeSize?: number },
): SpatialIndex<T>;
