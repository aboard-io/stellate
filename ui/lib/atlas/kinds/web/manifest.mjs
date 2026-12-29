// Reads Web App Manifest files: app name, display mode, theme colors, icons, and shortcuts. MIT
import { toHexColor } from '../shared/colors.mjs';
import { clean, clip, compactTable, count, isList, isNames, namesIn, parseJson } from '../shared/util.mjs';

/** @import { Fact, Fields, Part, Read, Swatch } from '../shared/util.mjs' */

/** @type {Read} */
export function read({ text, name }) {
  const got = parseJson(text);
  if (!isNames(got)) return null;
  /** @type {Fields<'name' | 'short_name' | 'description' | 'display' | 'orientation' | 'start_url' | 'scope'
   *   | 'categories' | 'icons' | 'theme_color' | 'background_color' | 'shortcuts'>} */
  const m = got;
  const markers = ['name', 'short_name', 'start_url', 'display', 'icons', 'theme_color', 'background_color'];
  if (!markers.some(k => m[k] !== undefined)) return null;

  const title = typeof m.name === 'string' && clean(m.name) ? clean(m.name)
    : typeof m.short_name === 'string' && clean(m.short_name) ? clean(m.short_name) : name;
  const about = typeof m.description === 'string' ? clean(m.description) : '';

  /** @type {Fact[]} */
  const facts = [];
  if (typeof m.short_name === 'string' && clean(m.short_name) && clean(m.short_name) !== title) {
    facts.push(['Short name', clean(m.short_name)]);
  }
  if (typeof m.display === 'string' && clean(m.display)) facts.push(['Display', clean(m.display)]);
  if (typeof m.orientation === 'string' && clean(m.orientation)) {
    facts.push(['Orientation', clean(m.orientation)]);
  }
  if (typeof m.start_url === 'string' && clean(m.start_url)) facts.push(['Start URL', clean(m.start_url)]);
  if (typeof m.scope === 'string' && clean(m.scope)) facts.push(['Scope', clean(m.scope)]);
  if (isList(m.categories) && m.categories.length) {
    const cats = m.categories.filter(x => typeof x === 'string').map(clean).filter(Boolean);
    if (cats.length) facts.push(['Categories', cats.join(', ')]);
  }
  if (isList(m.icons) && m.icons.length) {
    facts.push(['Icons', count(m.icons.length, 'icon')]);
  }

  /** @type {Part[]} */
  const parts = [];
  /** @type {Swatch[]} */
  const colors = [];
  if (typeof m.theme_color === 'string') {
    const hex = toHexColor(m.theme_color);
    if (hex) colors.push(['Theme', hex]);
  }
  if (typeof m.background_color === 'string') {
    const hex = toHexColor(m.background_color);
    if (hex) colors.push(['Background', hex]);
  }
  if (colors.length) parts.push({ name: 'Colors', colors });

  if (isList(m.icons) && m.icons.length) {
    const rows = m.icons.flatMap(icon => {
      /** @type {Fields<'src' | 'sizes' | 'purpose' | 'type'>} */
      const ic = namesIn(icon) || {};
      return typeof ic.src !== 'string' ? [] : [[
        clean(String(ic.sizes || '')),
        clean(String(ic.purpose || '')),
        clean(String(ic.type || '')),
        clean(ic.src)
      ]];
    });
    const tbl = compactTable(['Size', 'Purpose', 'Type', 'Source'], rows);
    if (tbl) parts.push({ name: 'Icons', table: tbl });
  }

  if (isList(m.shortcuts) && m.shortcuts.length) {
    const rows = m.shortcuts.flatMap(shortcut => {
      /** @type {Fields<'name' | 'url' | 'description'>} */
      const sc = namesIn(shortcut) || {};
      return typeof sc.name !== 'string' ? [] : [[
        clean(sc.name),
        clean(String(sc.url || '')),
        clip(String(sc.description || ''), 56)
      ]];
    });
    const tbl = compactTable(['Shortcut', 'URL', 'Description'], rows);
    if (tbl) parts.push({ name: 'Shortcuts', table: tbl });
  }

  if (!facts.length && !parts.length && !about) return null;
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
