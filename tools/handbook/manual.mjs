// Use the manual's own identifiers: lane.shape becomes lane-shape and the
// second occurrence ends in -2. The handbook also needs an ID for the title.
import '../../ui/doc-cells.js';

export function manualAnchors(page, sections) {
  const { heads } = globalThis.S88DocCells.read(page.markdown);
  if (sections.length !== heads.length + 1) {
    throw new Error('Manual heading mismatch in ' + page.source);
  }
  const title = sections[0];
  if (heads.some(h => h.id === title.slug)) title.slug = 'chapter-' + page.id;
  for (const [i, head] of heads.entries()) sections[i + 1].slug = head.id;
}

export function manualLink(id, fragment) {
  // A bare #room names a library function. Presets use #room/<name>.
  if (/^(?:[a-z]+:|room\/|t\d+\.)/.test(fragment)) {
    return 'https://stellate.app/daw/#' + fragment;
  }
  return '#/' + id + '/' + fragment;
}
