// MiniSearch runs with the same fields and ranking in the browser and the CLI.
const words = new Intl.Segmenter('zh', { granularity: 'word' });

function tokenize(text) {
  const parts = text.normalize('NFKC').split(/[\s\p{P}]+/u);
  return parts.flatMap(part => /\p{Script=Han}/u.test(part)
    ? Array.from(words.segment(part), item => item.segment)
    : part);
}

export const options = {
  tokenize,
  fields: ['part', 'title', 'heading', 'body'],
  storeFields: ['part', 'page', 'title', 'group', 'heading', 'slug', 'excerpt', 'line'],
};

export function find(index, query, limit = 12) {
  if (!query.trim()) return [];
  const hits = index.search(query, {
    combineWith: 'AND', prefix: true, boost: { heading: 6, title: 4 },
  });
  const term = query.trim().toLowerCase();
  const score = hit => hit.score * ([hit.heading, hit.title].some(s => s.toLowerCase() === term) ? 8 : 1)
    * (hit.group === 'Kits' || hit.group === 'Guides' ? 2 : 1);
  return hits.sort((a, b) => score(b) - score(a)).slice(0, limit);
}
