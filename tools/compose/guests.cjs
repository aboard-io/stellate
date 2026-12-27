// A GUEST AT ANY PART OF THE APP: the sheet that is all they are told, written from the graph, and their steps played, each with what it
// gave, why not, and what would be offered next. A part's own script says which commands and how to look at what came of it.
//   guests({ ids: ['rack.wire'], intro: '...', begin: async () => ({ C, song }), end: b => ['...'] })
'use strict';
const fs = require('fs'), w = s => process.stdout.write(s + '\n');
/** what a guest is told of a command: what has no tip is a page's own business @param {any} C @param {string} id @param {string[]} [skip] */
function about(C, id, skip = []) {
  const a = C.help.about(id), l = [`${id}  ${id === 'edit.undo' ? 'Take back the last step' : a.doc || a.tip || C.describe(id, {}).tip}`];
  for (const q of C.argsOf(id, {}, { now: false })) if (q.tip && !skip.includes(q.name)) l.push(`    ${q.name}${q.optional ? '?' : ''}: ${q.type}. ${q.tip}${q.min != null && q.max != null ? ` (${q.min} to ${q.max})` : ''}${q.choices ? ' [' + q.choices.map(x => (x && x.value) ?? x).join(', ') + ']' : ''}`);
  for (const x of a.examples || []) l.push(`    e.g. ${x.say}: ${JSON.stringify(x.args || x.input)}`);
  return l.join('\n');
}
/** @param {{ ids: string[], skip?: string[], intro: (b: any) => string, begin: () => Promise<any>, end: (b: any) => any, did?: (b: any, was?: any) => any }} o  did: what the whole is like before a step, and given that, lines of what the step changed */
async function guests({ ids, intro, begin, end, skip, did }) {
  const b = await begin(), { C } = b;
  if (process.argv[2] === '--sheet') { w(intro(b)); for (const id of ids) w(about(C, id, skip)); process.exit(); }
  const told = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), steps = Array.isArray(told) ? told : told.steps; if (!Array.isArray(steps)) throw Error('Steps are a list: [["command.id", { ...arguments }], ...]'); let bad = 0, changed = 0, i = 0;
  for (const [id, args = {}] of steps) {
    const was = b.song(), before = did?.(b); let r; try { r = await C.run(id, args); } catch (e) { r = { ok: false, why: 'It broke: ' + e.message }; }
    const other = b.song() !== was; if (!r.ok) ++bad; if (other) ++changed;
    const gave = r.ok && r.gave && Object.keys(r.gave).length ? '\n   gave ' + JSON.stringify(r.gave) : '', next = C.help.next({ most: 2 }).map(q => `\n   suggests ${q.command} ${JSON.stringify(q.args || {})}: ${q.why}`).join('');
    w(`${++i}. ${id} ${JSON.stringify(args)}\n   ${r.ok ? r.said || (other ? 'done' : gave ? 'read' : 'nothing changed') : 'NO: ' + r.why}${other && did ? did(b, before).map(x => '\n   ' + x).join('') : ''}${gave}${next}`);
  }
  w('\nWHAT CAME OF IT'); for (const l of await end(b)) w(l);
  w(`\n${steps.length} steps, ${bad} refused, ${changed} changed it`); process.exit();
}
const run = o => guests(o).catch(e => { w(String(e.stack)); process.exit(1); });
module.exports = { guests: run };
