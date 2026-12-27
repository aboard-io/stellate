// THE MANUAL'S SEARCH, OFF THE PAGE (ui/chapter.js asks): the words of the manual are read and put in order here at the first question.
//   in: { index } once, [{ name, title, part }], then { n, q }     out: { n, list: [{ name, title, head, at }] } or { n, error }
'use strict';
importScripts('doc-search.js');
let index = [], engine = null;
const made = () => engine ||= fetch('docs/search.json').then(r => { if (!r.ok) throw new Error('docs/search.json: ' + r.status); return r.json(); }).then(s => self.S88DocSearch.make(index, s)).catch(e => { engine = null; throw e; });
onmessage = async ({ data }) => {
  if (data.index) { index = data.index; return; }
  try { postMessage({ n: data.n, list: self.S88DocSearch.look(await made(), index, data.q) }); } catch (e) { postMessage({ n: data.n, error: String(e?.message || e) }); }
};
