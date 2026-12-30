// What people type, and what they mean by it (ui/find-words.js). What is found in the library itself is played by
// tools/compose/finder.cjs.
import assert from 'node:assert/strict';
import words from '../ui/find-words.js';
const { wants, fold } = words;
const vocab = ['piano', 'violin', 'marimba'], known = { vocab, has: /** @param {string} w */ w => vocab.some(v => v.includes(w)) };
/** @param {string} q */
const says = q => wants(q, known).map(x => x.say);
/** @param {string} q */
const terms = q => wants(q, known).flatMap(x => x.or.map(y => y[0]));

assert.deepEqual(says('make it louder'), ['louder']);
assert.deepEqual(says('the'), ['the'], 'a small word alone is meant');
assert.deepEqual(says('fat drum machine'), ['fat', 'drum', 'machine']);
assert.deepEqual(says('click track please'), ['click track'], 'words that mean one thing together');
assert(terms('echo').includes('echo') && terms('beatbox').includes('drum machine'));
for (const slip of ['pianno', 'piannno', 'paino', 'marimbba']) assert(terms(slip).some(t => vocab.includes(t)), slip);
assert(!terms('piano').includes('violin'));
assert.deepEqual(terms('zzzzxq'), ['zzzzxq'], 'nothing is made of what is no word');
assert(terms('rückgängig').includes('edit.undo') && terms('Schlagzeug').includes('drum') && terms('guitarra').includes('guitar'));
assert.equal(fold('The Shepherds’ Lullaby'), fold("The Shepherds' Lullaby"));
console.log('ok   find words: small words, slips, other languages, what the library calls it');
