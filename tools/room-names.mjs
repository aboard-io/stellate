// The commands' names, moved once (docs/ROOM-PLAN.md, "Names"): the Room's are room.*, its tape's room.tape.*, the air's room.air.*; what a
// lesson had as room.* is lesson.*, what a studio had is studio.*. For branches that were begun before it: join one, run this, and make
// what is made again. A name that means something else now (room.roll) is left alone where the names have moved already.
//   node tools/room-names.mjs            move them
//   node tools/room-names.mjs --list     say what would be moved, and what stands where a name need not be one
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const LIST = process.argv.includes('--list'), to = {}, all = (from, into, names) => { for (const n of names.split(' ')) to[`${from}.${n}`] = `${into}.${n}`; };
all('tabletop', 'room', 'add bars bring carry choose clip cloth finger forget from gather gesture hit inTime lay learn level lift light make mend mic move off pattern pegs pin pins place pluck pour preset print printAll read roll scars set shift slide string take tear throw tie turn unpin unroll untie use wear');
all('tapeTable', 'room.tape', 'add again always arm back bars chord clean clear cut dish dist drone dub erase even every feed flick from grid headAt headKind headLevel headPan headSet headState height hiss hold keep later lean level light lock material more move on period place press pull record remove rock rocks rough run secs section seed send size speed spin strength swing take tilt turn use');
all('tapeAir', 'room.air', 'amp hear mic micLevel micMove micTake speaker speakerLevel speakerMove speakerTake speakerTurn');
all('room', 'studio', 'open leave edit fresh copy part pick roll play genre example another compare apply floppy');
all('room', 'lesson', 'show ear.play ear.pick try next back step stay nextLesson prevLesson reset coach backtrack hearFix melody.bars melody.bed melody.clear melody.copy melody.half melody.length melody.minor melody.pick melody.roll melody.step melody.tap mix.set chord chord.clear chords.play block block.take form.play');
to['tabletop.room'] = 'room.size'; to['room.lesson'] = 'lesson.view';
const moved = /'lesson\.view'/.test(readFileSync('ui/os/app/rooms.js', 'utf8')); if (moved) for (const k in to) if (k.startsWith('room.')) delete to[k];
// (made by other tools, or of another time)
const MADE = /^(ui\/(later-index\.js|library-index\.json|lib\/l10n\/|s88|docs\/(index|search)\.json|docs\/ref\/|spl\/commands\.json|os\/app\/spl-catalog\.js)|docs\/(llm|video-studies|ROOM-PLAN)|tools\/(room-names|manual\/data\/results)|ui\/table\/(throw|hands)\.js)/; // (throw.js and hands.js: the new physics engine's, and the names stand only in what is said there)
const re = new RegExp(`(?<=\\\\n|(?<![\\w.$?/-]))(${Object.keys(to).sort((a, b) => b.length - a.length).map(k => k.replaceAll('.', '\\.')).join('|')})(?![\\w-])`, 'g'), odd = [], left = [], at_ = (f, s, at) => `${f}: ${s.slice(Math.max(0, at - 40), at + 40).replaceAll('\n', '\\n')}`; let files = 0, n = 0;
for (const f of execFileSync('git', ['ls-files', 'ui', 'tests', 'tools', 'docs', 'products', 'README.md', 'CONTRIBUTING.md'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n')) {
  if (!/\.(js|mjs|cjs|json|md|spl|ftl|txt|html)$/.test(f) || MADE.test(f)) continue; let s; try { s = readFileSync(f, 'utf8'); } catch { continue; }
  // (room.lesson, room.genre, room.pick(...) are also a thing's own fields: only what is written as a name is one)
  let here = 0; let out = s.replace(re, (all, id, at) => { const by = s[at - 1] || '\n', after = s[at + id.length] || '\n', name = /['"`\n]/.test(by) || s.slice(at - 2, at) === '\\n'; if (id.startsWith('room.') && !name && (/js$/.test(f) || !/^(\*|\s|$)/.test(after) || !/(^|\n)\s*$/.test(s.slice(Math.max(0, at - 40), at)))) { left.push(at_(f, s, at)); return id; } if (!name) odd.push(at_(f, s, at)); ++here; return to[id]; });
  out = out.replace(/(?<=['"`])(tabletop|tapeTable|tapeAir)\.(?=['"`$])/g, (_, was) => (++here, { tabletop: 'room.', tapeTable: 'room.tape.', tapeAir: 'room.air.' }[was])); // (put together from pieces)
  out = out.replace("track('room.tape.from', s.tapeTable", "track('tapeTable.from', s.tapeTable"); // (a place in the song, not a command)
  if (here) { ++files; n += here; if (!LIST) writeFileSync(f, out); }
}
if (LIST) console.log('LEFT ALONE\n' + left.join('\n') + '\nMOVED, OUTSIDE A STRING\n' + odd.join('\n')); console.log(`${n} names in ${files} files`);
