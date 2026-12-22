// The Studio's addresses: what is on screen as the part of the URL after #, and back. Pure text here; spl-ui.js reads
// the screen into a view and puts a view on the screen (readView, applyView).
//   #/                                  the timeline
//   #/track/2   #/track/2/pad/3         one track, one drum pad, filling the timeline
//   #/row/buses                         another row, filling it
//   #/video/2   #/video/2/thing/3       the video: a scene, a thing in it (#/video/2/change: how the scene comes in)
//   #/score                             the score
//   #/overview                          the whole song, every track one line
//   #/library/songs/song:river          the Library: a kind (or a list in it, effects.aging) and what is in hand
//   #/open/room/acid-line               a module, running
//   #/open/course/drums/3               a course, at its third lesson
//   #/source/effects/fuzz-2x/effect:NAME a file's source, and the part of it shown (none: the whole file)
//   #/docs/acid/the-filter               a document, and a heading or a cell (cell-3) in it
//   #/rack   #/components               SYS: the rack, the component library
// then ?section=3&track=2 (counted from 1), view=sound (every row's view), rows=2.sound,5.ops, and what is open over
// it all: over=notes/1/2/1 (section, track, pattern), over=chords/1/3, over=menu...
// A shared song (#s=) and a shared sound (#p=) are n9-pack.js's: isRoute says no to them.
(function (root) {
'use strict';
const VIEWS = ['lanes', 'ops', 'sound'];
const PAGES = ['', 'track', 'row', 'score', 'overview', 'video', 'library', 'open', 'source', 'docs', 'rack', 'components'];
const enc = s => encodeURIComponent(String(s)).replace(/%3A/gi, ':').replace(/%20/g, '+').replace(/%2C/gi, ',');
const dec = s => { try { return decodeURIComponent(String(s).replace(/\+/g, ' ')); } catch (e) { return ''; } };
const whole = (v, lo) => (/^\d+$/.test(String(v)) && Number(v) >= lo ? Number(v) : null);

const isRoute = h => /^#\//.test(String(h || ''));

/** a view -> its address. at: the path's parts; over: the parts of what is open over it */
function format(view) {
  const v = view || {}, q = [];
  if (v.section > 1) q.push('section=' + v.section);
  if (v.track > 1) q.push('track=' + v.track);
  if (VIEWS.includes(v.view)) q.push('view=' + v.view);
  const rows = Object.entries(v.rows || {}).sort((a, b) => a[0] - b[0]).map(([t, k]) => t + '.' + k);
  if (rows.length) q.push('rows=' + rows.join(','));
  if (v.over && v.over.length) q.push('over=' + v.over.map(enc).join('/'));
  return '#/' + (v.at || []).map(enc).join('/') + (q.length ? '?' + q.join('&') : '');
}

/** an address -> a view, or null when it is not one */
function parse(hash) {
  if (!isRoute(hash)) return null;
  const [path, query = ''] = String(hash).slice(2).split('?');
  const at = path.split('/').filter(Boolean).map(dec);
  if (!PAGES.includes(at[0] || '')) return null;
  const v = { at, section: 1, track: 1, view: '', rows: {}, over: [] };
  for (const part of query.split('&')) {
    const i = part.indexOf('='), k = part.slice(0, i), val = part.slice(i + 1);
    if (k === 'section' || k === 'track') v[k] = whole(val, 1) || 1;
    else if (k === 'view') v.view = VIEWS.includes(val) ? val : '';
    else if (k === 'over') v.over = val.split('/').filter(Boolean).map(dec);
    else if (k === 'rows') for (const r of dec(val).split(',')) {
      const m = /^(\d+)\.(arrange|lanes|ops|sound)$/.exec(r);
      if (m && Number(m[1]) >= 1) v.rows[m[1]] = m[2];
    }
  }
  return v;
}

/** the same place? (a step for the Back button when not; the section or track picked is not a step) */
const place = h => { const v = parse(h); return v ? v.at.map(enc).join('/') + '|' + v.over.map(enc).join('/') : ''; };

root.S88Routes = { isRoute, format, parse, place };
})(typeof window !== 'undefined' ? window : globalThis);
