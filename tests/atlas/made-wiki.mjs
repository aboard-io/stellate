// A WIKI OF A FEW MADE-UP ARTICLES, in the file format of the offline ones, for the tests of the spaces
// that are made of one. MIT
import crypto from 'node:crypto';
import fs from 'node:fs';

const P = (/** @type {string} */ s) => `<html><body>${s}</body></html>`;
const LISTED = P(`<h1>List</h1><p>About it.</p><h2>World religions</h2><h3>Old</h3><h4><a href="Sunism">Sunism</a></h4><ul><li><a href="Dawn_school">Dawn school</a><ul><li>Early dawn</li></ul></li><li>Moonism</li></ul>
  <h2>Ethnoreligions</h2><h3>Island</h3><p><b>North</b></p><ul><li>Small island religion</li><li>Moonism</li></ul><h2>See also</h2><ul><li>Not a religion</li></ul>`);
export const PAGES = /** @type {Record<string, string>} */ ({
  Main: P('<p>The first page of all, with some words in it, and no more than that.</p>'),
  'List_of_religions_and_spiritual_traditions': LISTED,
  Sunism: P('<p><b>Sunism</b> is a religion of the sun, with many temples and a long history. See the <a href="Dawn_school">Dawn school</a>.</p><h2>History</h2><p>On 3 May 1203, the first temple of the sun was opened to all who came.</p>'),
  Dawn_school: P('<p>The <b>Dawn school</b> is a branch of Sunism, a religion, that prays early.</p>'),
  Day_of_Light: P('<p>The <b>Day of Light</b> (/x/) is a festival of Sunism in which lamps are lit.</p>'),
  Book_of_Rays: P('<p>The <b>Book of Rays</b> is a scripture of Sunism, first written down by hand.</p><table class="infobox"><tr><th>Published</th><td>1450</td></tr></table>'),
  Football: P('<p><b>Football</b> is a game that is played with a ball by people in a field.</p>'),
  Ada_Ray: P('<table class="infobox"><tr><th>Born</th><td>5 June 1820</td></tr><tr><th>Died</th><td>1 May 1901</td></tr></table><p><b>Ada Ray</b> was a preacher of Sunism who went from town to town.</p>'),
});
export const LEADS = { Sun_religion: 'Sunism' };
/** more articles, each of which tells of ten days: enough for days that are too many to name @param
 * {number} n @returns {Record<string, string>} */
export const chronicles =
  n => Object.fromEntries(
  Array.from({ length: n },
  (/** @type {undefined} */ _, i) => [`Chronicle_${i + 1}`,
  P(`<p>The chronicle of town number ${i + 1} is a list of what was done there, year by year.</p><h2>Days</h2><ul>${
  Array.from({ length: 10 }, (/** @type {undefined} */ _q, k) => `<li>${1 + (i * 7 + k * 3) % 28} ${['January', 'March', 'July', 'October'][(i + k) % 4]} ${1700 + (i * 13 + k * 29) % 300}: the people of the town built a new house for one of their number</li>`).join('')}</ul>`)]));

/** A ZIM file of a few articles and of names that lead to them, its one cluster not packed @param {string}
 * file @param {Record<string, string>} pages @param {Record<string, string>} leads */
export function writeZim(file, pages, leads) {
  const meta = { Name: 'made_up', Title: 'Made up', Date: '2026-01-02', Source: 'example.test' };
  const l = [...Object.entries(pages).map(([p, body]) => ({ ns: 'C', p, body, to: '' })),
    ...Object.entries(leads).map(([p, to]) => ({ ns: 'C', p, body: '', to })),
    ...Object.entries(meta).map(([p, body]) => ({ ns: 'M', p, body, to: '' }))];
  l.sort((a, b) => Buffer.compare(Buffer.from(a.ns + a.p), Buffer.from(b.ns + b.p)));
  const whole = l.filter(e => !e.to),
    at = (/** @type {string} */ p) => l.findIndex(e => e.ns === 'C' && e.p === p);
  const u16 = (/** @type {number} */ v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; },
    u32 = (/** @type {number} */ v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; };
  const u64 = (/** @type {number} */ v) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v));
    return b; };
  const rows = l.map(
    e => Buffer.concat([u16(e.to ? 0xffff : e.ns === 'C' ? 0 : 1), Buffer.from([0]), Buffer.from(e.ns),
    u32(0), ...(e.to ? [u32(at(e.to))] : [u32(0), u32(whole.indexOf(e))]), Buffer.from(e.p + '\0' + '\0')]));
  const mimes = Buffer.from('text/html\0text/plain\0\0'), paths = 80 + mimes.length,
    titles = paths + 8 * l.length, clusters = titles + 4 * l.length;
  let to = clusters + 8;
  const ptrs = rows.map(r => { const q = to; to += r.length; return u64(q); }),
    blobs = whole.map(e => Buffer.from(e.body));
  let off = 4 * (blobs.length + 1);
  const offs = [u32(off), ...blobs.map(b => u32(off += b.length))],
    cluster = Buffer.concat([Buffer.from([1]), ...offs, ...blobs]);
  const head = Buffer.concat([u32(0x44d495a), u16(6), u16(1), Buffer.alloc(16), u32(l.length), u32(1),
    u64(paths), u64(titles), u64(clusters), u64(80), u32(at('Main')), u32(0xffffffff),
    u64(to + cluster.length)]);
  const body = Buffer.concat([head, mimes, ...ptrs, ...l.map((_, i) => u32(i)), u64(to), ...rows, cluster]);
  fs.writeFileSync(file, Buffer.concat([body, crypto.createHash('md5').update(body).digest()]));
}
