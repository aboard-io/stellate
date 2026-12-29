// Shared universal asset loaders for Stellate 88 SDK kits (MIT).
import { KitError, KitSyntaxError, KitTypeError } from './errors.mjs';

/** True when the host provides Node's file APIs. HTTP resources always use fetch. */
export const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);

/**
 * Validate an asset URL at the boundary.
 * @param {unknown} url
 * @returns {URL}
 */
function requireUrl(url) {
  if (!(url instanceof URL)) {
    throw new KitTypeError('INVALID_TYPE', 'url', 'Asset location must be a URL instance.');
  }
  return url;
}

/**
 * Read an asset relative to its owning module. Keep file access lazy so a browser
 * can import a kit without a bundler or Node shims. Reject HTTP error bodies
 * before they can be mistaken for presets, samples or source code.
 * @param {URL} url Absolute asset URL, typically new URL(path, import.meta.url).
 * @returns {Promise<Uint8Array>}
 */
export async function readBytes(url) {
  const target = requireUrl(url);
  if (isNode && target.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return readFile(target);
  }
  const response = await fetch(target);
  if (!response.ok) {
    const err = new KitError('IO_ERROR', target.pathname, `Cannot read ${target.pathname} (HTTP ${response.status}).`);
    /** @type {KitError & { status?: number }} */ (err).status = response.status;
    throw err;
  }
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Decode UTF-8 text and remove an optional byte order mark.
 * @param {URL} url
 * @returns {Promise<string>}
 */
export async function readText(url) {
  return new TextDecoder().decode(await readBytes(url));
}

/**
 * Parse a JSON asset. Preserve the parser's diagnostic and identify the asset.
 * @param {URL} url
 * @returns {Promise<unknown>}
 */
export async function readJson(url) {
  const target = requireUrl(url);
  const text = await readText(target);
  try {
    return /** @type {unknown} */ (JSON.parse(text));
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new KitSyntaxError('SYNTAX_ERROR', target.pathname, `Invalid JSON in ${target.pathname}: ${detail}`, { cause });
  }
}

/**
 * Supply a fallback only when an asset is missing. Malformed content, access
 * failures and transport errors still reach the caller with their diagnostics.
 * @template T
 * @template [F=null]
 * @param {URL} url
 * @param {(url: URL) => Promise<T>} reader
 * @param {F} [fallback]
 * @returns {Promise<T | F>}
 */
export async function optionalAsset(url, reader, fallback = /** @type {F} */ (null)) {
  const target = requireUrl(url);
  if (typeof reader !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'reader', 'Asset reader must be a function.');
  }
  try {
    return await reader(target);
  } catch (error) {
    const err = /** @type {{ code?: unknown, status?: unknown } | null} */ (
      typeof error === 'object' && error !== null ? error : null
    );
    if (err?.code === 'ENOENT' || err?.status === 404) return fallback;
    throw error;
  }
}
