/** True when the host provides Node's file APIs. HTTP resources always use fetch. */
export declare const isNode: boolean;
/** Read an asset relative to its owning module in Node or the browser. */
export declare function readBytes(url: URL): Promise<Uint8Array>;
/** Decode UTF-8 text from an asset URL. */
export declare function readText(url: URL): Promise<string>;
/** Parse a JSON asset. Preserves the parser diagnostic and identifies the asset. */
export declare function readJson(url: URL): Promise<unknown>;
/** Supply null when an asset is missing (ENOENT or HTTP 404). */
export declare function optionalAsset<T>(
  url: URL,
  reader: (url: URL) => Promise<T>
): Promise<T | null>;
/** Supply a fallback only when an asset is missing (ENOENT or HTTP 404). */
export declare function optionalAsset<T, F>(
  url: URL,
  reader: (url: URL) => Promise<T>,
  fallback: F
): Promise<T | F>;
