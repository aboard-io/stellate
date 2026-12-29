import MiniSearch from './minisearch.mjs';
import { find, options } from './search.mjs';

const ready = fetch('search.json').then(async response => {
  if (!response.ok) throw new Error(response.statusText);
  return MiniSearch.loadJSON(await response.text(), options);
});
let current = '';
self.onmessage = async ({ data }) => {
  current = data;
  try {
    const index = await ready;
    if (current === data) self.postMessage({ query: data, hits: find(index, data) });
  } catch {
    self.postMessage({ query: data, failed: true });
  }
};
