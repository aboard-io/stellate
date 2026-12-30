export function guests<T extends Pick<DeskSession,'song'|'C'>>(options: {
  ids: string[]; skip?: string[]; begin(): Promise<T>; intro(d:T): string; end(d:T): Promise<string[]>;
}): Promise<void>;
