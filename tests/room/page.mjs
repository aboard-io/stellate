// docs/ROOM-PROOF.md, made from the map (node tools/room-proof.mjs map)
import { RELATIONS, TO_COME, KINDS } from './map.mjs';
import { RULES } from './holds.mjs';
import { list } from './scripts.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const here = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')); // (caught.json: what `faults` said last)
/** the starts that say why they have a cord to the way out */
const starts = () => { const at = new URL('../../ui/table/things/', import.meta.url); return readdirSync(at).flatMap(d => (/\./.test(d) ? [] : readdirSync(new URL(d + '/', at)).filter(f => /^start.*\.json$/.test(f)).map(f => JSON.parse(readFileSync(new URL(`${d}/${f}`, at), 'utf8'))))).filter(s => s.cord); };

const SORTS = ['struck', 'blown', 'bowed', 'electric', 'tape', 'optical', 'machine', 'loose', 'end'];
export async function page(r, known) {
  const rows = r.parts.map.rows, by = s => rows.filter(q => q.class === s), title = id => KINDS.find(k => k.id === id).title || id, met = new Set(r.parts.edges.met);
  const some = c => RELATIONS.filter(rel => by(c).some(q => q.cells[rel.id]?.says)); // (a sort's table has the relations that one of it can bear)
  const cell = (q, rel) => (q.cells[rel.id]?.says ? (met.has(`${rel.id} ${q.kind}`) ? '●' : '○') : '');
  const why = new Map(); for (const [id, w] of r.parts.commands.stuck.sort()) { const t = w.replace(/^what it needs has been done, and it /, ''); if (!why.has(t)) why.set(t, []); why.get(t).push('`' + id + '`'); }
  return `# The room, as a map

*Made by \`node tools/room-proof.mjs map\` from what each thing says of itself (ui/table/things/NAME/thing.spl), its engine
(src/stellate88/table) and the commands. Do not write here. What the proof is, is in docs/ROOM-PLAN.md, "Testing through the graph".*

**${rows.length} kinds, ${RELATIONS.length} relations, ${r.cover.of} places where a kind can bear one.** ● it can, and the proof does it once by commands. ○ it can, and nothing tries it.
Empty: it cannot, and the command says so.

${SORTS.filter(s => by(s).length).map(s => `## ${s[0].toUpperCase() + s.slice(1)}

| | ${some(s).map(q => q.id).join(' | ')} |
|---|${some(s).map(() => ':-:').join('|')}|
${by(s).map(q => `| ${title(q.kind)} | ${some(s).map(rel => cell(q, rel)).join(' | ')} |`).join('\n')}`).join('\n\n')}

## What each relation is

| relation | in words | kinds | how a command makes it so |
|---|---|:-:|---|
${RELATIONS.map(q => `| ${q.id} | ${q.of} | ${KINDS.filter(q.says).length} | ${/tabletop\.\w+|stand\.\w+|note\.\w+/.exec(String(q.ask))?.[0] ? '`' + /tabletop\.\w+|stand\.\w+|note\.\w+/.exec(String(q.ask))[0] + '`' : q.id === 'hears' ? 'nothing to do: it is there' : 'it is stood beside it, `tabletop.move`'} |`).join('\n')}

Named in the plan, and not there yet: ${Object.entries(TO_COME).map(([k, v]) => `*${k}* (${v})`).join('; ')}.

## Where the two do not agree

${r.parts.map.differ.length ? r.parts.map.differ.map(d => `- ${title(d.kind)}, *${d.relation}*: ${d.says ? 'the thing says it can' : 'the thing says nothing of it'}, ${d.asks == null ? '' : d.asks ? 'and the command does it' : 'and the command refuses'}${d.engine == null ? '' : d.engine ? 'and its engine does it' : 'and its engine has nothing for it'}. ${d.why}`).join('\n') : 'Nowhere: what the things say they can bear is what the commands allow, and what they do not say is refused.'}

## Commands that nobody is led to

${r.parts.commands.n} commands belong to the room. ${r.parts.commands.n - r.parts.commands.stuck.length} are reached from an empty song by doing what they say they need. The others say why not, and that is right,
but a script or an agent that asks what to do first gets no answer:

${[...why].map(([w, l]) => `- It ${w}: ${l.join(', ')}`).join('\n')}

## What must hold after every step

${Object.entries(RULES).map(([, v]) => `- ${v}`).join('\n')}

## The proof proved

A fault put in on purpose, on a copy, one at a time (\`node tools/room-proof.mjs faults\`, over three minutes), and the parts of the quick form that caught it:

${here('caught.json').map(([w, by]) => `- ${w}: ${by}`).join('\n')}

## The presets

Each is run from an empty song, holds all of the above, is played for eight bars and heard in the first, stays under the limit and dies away when it is stopped
(\`node tools/room-proof.mjs presets\`, half a minute). Then what its sentence is about is taken away, and the sound must change by at least what tests/room/claims.json
asks. No two are nearly alike. **All this is measured. Nobody has listened to them.**

| preset | in a sentence | touch first |
|---|---|---|
${list().map(p => `| \`${p.id}\` | ${p.about} | ${p.first} |`).join('\n')}

## The ready-made Tables in the open

What has a cord to the way out has left the air, and no microphone hears it. A start keeps one only for a reason, written beside it as \`"cord"\` in its start.json; tools/table-things.mjs asks for it:

${starts().map(s => `- ${s.name}: ${s.cord}`).join('\n')}

The others are as loud as they were by their cord, within 1 LU (tests/room/open.json), and a microphone moved by a metre is worth 1 dB or more
(\`node tools/room-proof.mjs open\`, a minute). The two bands that are played by tracks are left out of the second: each player has a microphone of its own.

\`node tools/room_takes.mjs FOLDER\` makes eight-second takes of the presets, equally loud and in no order, to be judged without knowing which is which.

## Known, and not mended

${known.map(k => `- ${k.what}. *For ${k.owner}.*\n\n${k.script.map(l => '      ' + l).join('\n')}`).join('\n')}
`;
}
