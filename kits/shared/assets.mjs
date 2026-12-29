/** True when the host provides Node's file APIs. HTTP resources always use fetch. */
export const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);

/**
 * Read an asset relative to its owning module. Keep file access lazy so a browser
 * can import a kit without a bundler or Node shims. Reject HTTP error bodies
 * before they can be mistaken for presets, samples or source code.
 * @param {URL} url Absolute asset URL, typically new URL(path, import.meta.url).
 * @returns {Promise<Uint8Array>}
 */
export async function readBytes(url) {
  if (isNode && url.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return readFile(url);
  }
  const response = await fetch(url);
  if (!response.ok) throw Object.assign(new Error(`Cannot read ${url.pathname} (HTTP ${response.status})`), { status: response.status });
  return new Uint8Array(await response.arrayBuffer());
}

/** Decode UTF-8 text and remove an optional byte order mark. @param {URL} url */
export async function readText(url) {
  return new TextDecoder().decode(await readBytes(url));
}

/** Parse a JSON asset. Preserve the parser's diagnostic and identify the asset. @param {URL} url */
export async function readJson(url) {
  const text = await readText(url);
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new SyntaxError(`Invalid JSON in ${url.pathname}: ${cause.message}`, { cause });
  }
}

/**
 * Supply a fallback only when an asset is missing. Malformed content, access
 * failures and transport errors still reach the caller with their diagnostics.
 * @template T
 * @param {URL} url
 * @param {(url: URL) => Promise<T>} reader
 * @param {unknown} [fallback]
 */
export async function optionalAsset(url, reader, fallback = null) {
  try {
    return await reader(url);
  } catch (error) {
    if (error.code === 'ENOENT' || error.status === 404) return fallback;
    throw error;
  }
}
