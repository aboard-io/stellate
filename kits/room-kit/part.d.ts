export declare function createRoomPart(initial?: {
  material?: string;
  dryRoom?: number;
  console?: string;
  consoles?: string[];
  width?: number;
  depth?: number;
  height?: number;
}): { name: string; state: any; commands: Record<string, any> };
