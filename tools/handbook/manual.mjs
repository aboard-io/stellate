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

// Old chapters still point to the combined rack. Preserve the app's generated
// manual and send readers to the corresponding chapter in the split reference.
const moved = new Map([
  ['manual-effects-rack/the-inserts-of-a-track', 'manual-effects-rack/adding-an-effect'],
  ['manual-effects-rack/chorus-and-width', 'manual-modlab'],
  ['manual-effects-rack/dynamics', 'manual-limitlab'],
  ['manual-effects-rack/special-reverb', 'manual-verblab'],
  ['manual-effects-rack/echo', 'manual-delaylab'],
  ['manual-effects-rack/distortion', 'manual-fuzzlab'],
  ['manual-effects-rack/reverb', 'manual-verblab'],
  ['manual-effects-rack/the-vocoder', 'manual-pitchlab/carry-words-on-a-chord'],
  ['manual-ref-ref-inserts/granular', 'notes-machine-mix/711-granular'],
  ['docs/theory', 'manual-theory'],
]);

export function manualLink(id, fragment) {
  if (/^(?:[a-z]+:|room(?:\/|$)|t\d+\.)/.test(fragment)) {
    return 'https://3.stellate.app/#' + fragment;
  }
  const route = id + '/' + fragment;
  return '#/' + (moved.get(route) || route);
}
