// Every page of the Studio by its address, for the tools that look at them all (ui_clusters.mjs, ui_review.mjs):
// the timeline and its views, what opens over it, the Library's lists, and each lab, studio, course and rack in it.
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {root} from '../tests/browser/site.mjs';

/** the kind of page, for a report's sections */
export const KIND = {song: 'The song', over: 'Over the song', library: 'The Library', lab: 'Labs', studio: 'Studios', learn: 'Learning', rack: 'Racks', video: 'Video', other: 'Other pages'};

/** the Library's own list, asked of the page itself once its scripts and index are in */
export async function modules(page) {
  return page.evaluate(async () => {
    const S = window.S88SysModules, out = {};
    location.hash = '#/library/all';
    const t0 = Date.now(); let last = -1;
    while (Date.now() - t0 < 15000) { // (the list grows as the catalogue arrives)
      await new Promise(r => setTimeout(r, 700));
      const n = document.querySelectorAll('.sys-mod-row').length;
      if (n && n === last) break; last = n;
    }
    for (const r of document.querySelectorAll('.sys-mod-row')) { const u = r.dataset.sysUid || ''; (out[u.split(':')[0]] ??= []).push(u.split(':').slice(1).join(':')); }
    return S ? out : {};
  });
}

/** [{name, url, kind}]; url is after index.html, or a page of its own */
export function pages(mods) {
  const P = [], add = (kind, name, url) => P.push({kind, name, url});
  add('song', 'home', '#/'); add('song', 'overview', '#/overview'); add('song', 'score', '#/score');
  for (const v of ['sound', 'ops', 'lanes']) add('song', 'view-' + v, '#/?view=' + v);
  add('song', 'track', '#/track/2'); add('song', 'pad', '#/track/1/pad/1'); add('song', 'rows', '#/?rows=2.ops,3.sound');
  for (const r of ['repl', 'genre', 'buses', 'fx', 'final']) add('song', 'row-' + r, '#/row/' + r);
  add('video', 'video', '#/video');
  add('video', 'video-change', '#/video/2/change');
  add('video', 'video-thing', '#/video/1/thing/3');
  add('video', 'video-add', '#/video?over=add-to-scene');
  add('video', 'video-into', '#/video/2?over=scene-change');
  for (const o of ['scope', 'cpu', 'tuning', 'floppy', 'machine', 'style', 'meter', 'voices', 'perform/looper', 'perform/dj', 'perform/zones', 'chords/5/1', 'notes/1/1/1', 'notes/3/2/1', 'transforms/1/2/lanes', 'compose', 'motif'])
    add('over', 'over-' + o.replaceAll('/', '-'), '#/?over=' + o);
  for (const c of ['all', 'learn.docs', 'studios', 'songs', 'genres', 'learn', 'racks', 'effects', 'effects.aging', 'pictures', 'learn.icons']) add('library', 'list-' + c.replace(/.*\./, ''), '#/library/' + c);
  add('library', 'source', '#/source/effects/fuzz-2x'); add('library', 'components', '#/components');
  add('rack', 'rack', '#/rack');
  const m = mods || {};
  for (const id of m.lab || []) add('lab', 'lab-' + id, '#/open/lab/' + id);
  for (const id of m.studio || []) add('studio', 'studio-' + id, '#/open/room/' + id);
  for (const id of m.learn || []) add('learn', 'learn-' + id, '#/library/learn/learn:' + id);
  for (const id of m.course || []) add('learn', 'course-' + id, '#/open/course/' + id);
  for (const id of (m.tut || []).slice(0, 1)) add('learn', 'tutorial-' + id, '#/open/tutorial/' + id);
  for (const id of (m.pic || []).slice(0, 1)) add('video', 'picture-' + id, '#/open/picture/' + id);
  add('learn', 'doc', '#/docs/first-song');
  for (const u of ['components.html', 'icons.html', 'sheet.html']) add('other', u.replace('.html', '-page'), u);
  for (const id of readdirSync(join(root, 'ui/studios')).filter(f => f.endsWith('.js')).map(f => f.replace('.js', ''))) add('studio', 'phone-' + id, 'machine.html?studio=' + id);
  return P;
}
/** run `job` over a list, `n` at a time, in order of finishing */
export async function pool(list, n, job) { const q = [...list]; await Promise.all(Array.from({length: n}, async () => { while (q.length) await job(q.shift()); })); }
