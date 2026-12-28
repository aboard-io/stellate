// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { openDb, makeWriter } from '../tools/scores/db.mjs';
import { cleanDatabase } from '../tools/scores/clean.mjs';
import { openScores } from '../tools/scores/store.mjs';
import { splLines, line, similarity } from '../tools/scores/fingerprint.mjs';
import { pairs } from '../tools/scores/controls.mjs';

function library(t, data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-'));
  const file = path.join(dir, 'index.sqlite');
  const db = openDb(file), write = makeWriter(db);
  for (const [id, title, composerRaw, extra] of data)
    write({ id, title, composerRaw, status: 'ok', bars: 32, notes: 128, parts: 1,
      rating: 4, instruments: 'Flute', ...extra });
  db.close();
  cleanDatabase(file, file, { quiet: true });
  const all = openScores(file), pub = openScores(file, { publicOnly: true });
  const read = openDb(file, { readOnly: true });
  t.after(() => {
    read.close();
    all.close();
    pub.close();
    fs.rmSync(dir, { recursive: true });
  });
  return { all, pub, row: id => read.prepare('SELECT * FROM scores WHERE id=?').get(id) };
}

const melody = [4,-3,6,1,-5,8,-2,3,-4,6,-7,2,5,-8,3,1,-4,2,7,-5,6,-3,1,-6];
const opening = { tuneOpen: melody.join(' '), tune: melody.slice(0, 12).join(' ') };

test('credits, authority and a second witness, with modern originals protected', t => {
  const { row, all } = library(t, [
    ['a', 'Forest Lantern', 'Beethoven'],
    ['b', 'Forest Lantern', 'L. V. Betthoven'],
    ['c', 'Private Sketch', 'L. V. Betthoven'],
    ['d', 'Für Elise', 'Marie Example (b. 1998)', { subtitle: 'My own original composition' }],
    ['e', 'Para Elisa', 'Rowan Cedar'],
    ['f', 'Für Elise', 'Бетховен'],
    ['g', 'Swan Lake Op. 20', 'Riley Pine'],
    ['h', 'Minuet in G BWV Anh. 114', 'J. S. Bach'],
    ['i', 'Blue Petals', 'Debussy Revised and Arrangedby John Elm'],
    ['j', 'White Garden', 'Realizations by Mary Fir'],
    ['k', 'Little Wheel', 'Arrgt : Alice Ash'],
    ['l', 'Summer Clouds', 'Ce chopin es una fille'],
    ['m', 'Bells', 'FrÃ©dÃ©ric Chopin'],
    ['n', 'Dancing Comet', 'Estelle Grove'],
    ['o', 'April Lark', 'Estelle Grove'],
    ['p', 'Singing Path', 'Estelle Grove'],
    ['q', 'Singing Path', 'Estell Grove'],
  ]);
  assert.equal(row('a').work, row('b').work);
  assert.notEqual(row('c').composer, row('b').composer);
  assert.equal(row('d').composer, 'Marie Example');
  assert.notEqual(row('d').work, row('e').work);
  assert.equal(row('e').work, row('f').work);
  assert.equal(row('e').arranger, 'Rowan Cedar');
  assert.equal(row('e').composer_raw, 'Rowan Cedar');
  assert.equal(row('g').composer, 'Pyotr Ilyich Tchaikovsky');
  assert.equal(row('h').composer, 'Christian Petzold');
  assert.equal(row('i').composer, 'Claude Debussy');
  for (const [id, credit] of [['i','John Elm'], ['j','Mary Fir'], ['k','Alice Ash']])
    assert.equal(row(id).arranger, credit);
  assert.equal(row('l').composer, '');
  assert.equal(row('m').composer, 'Frédéric Chopin');
  assert.equal(row('q').composer, 'Estelle Grove');
  assert.equal(all.composers({ q: 'Rowan Cedar' }).items.length, 0);
  assert.equal(all.find({ q: 'Para Elisa' }).items[0].alias, 'Para Elisa');
});

test('translations, pickups, repeated notes, movement and compound boundaries', t => {
  const rows = [
    ['a', 'Painted Stars', 'Schubert', opening],
    ['b', 'Étoiles peintes', 'Schubert', { tuneOpen: [7,0,...melody].join(' ') }],
    ['c', 'Étoiles peintes', 'Schubert'],
    ['d', 'Painted Stars Medley', 'Schubert', opening],
    ['e', 'Variations on Painted Stars', 'Schubert', opening],
    ['f', 'Painted Stars Method Book', 'Schubert', opening],
    ['g', 'Sonata Op. 33', 'Schubert', { ...opening, subtitle: 'Movement I' }],
    ['h', 'Sonata Op. 33', 'Schubert', { ...opening, subtitle: 'Movement II' }],
    ['i', 'Lantern Op. 34', 'Schubert'],
    ['j', 'Lanterne Op. 34', 'Schubert'],
  ];
  for (const title of ['Gan Ainm','Waltz','Messiah']) {
    rows.push([title + '1', title, '', { tuneOpen: '1 2 1 2 1 2 1 2 1 2' }]);
    rows.push([title + '2', title, '', { tuneOpen: '0 0 0 0 0 0 0 0 0 0' }]);
  }
  const { row } = library(t, rows);
  assert.equal(row('a').work, row('b').work);
  assert.equal(row('a').work, row('c').work);
  for (const id of ['d','e','f']) assert.notEqual(row('a').work, row(id).work);
  assert.notEqual(row('g').work, row('h').work);
  assert.equal(row('i').work, row('j').work);
  for (const name of ['Gan Ainm','Waltz','Messiah'])
    assert.notEqual(row(name + '1').work, row(name + '2').work);
});

function track(intervals, pitch, mode = 'POLY') {
  const notes = [0, ...intervals].map((d, i) => {
    pitch += d;
    const name = 'C C# D D# E F F# G G# A A# B'.split(' ')[pitch % 12];
    return '[' + i + ', "' + name + Math.floor(pitch / 12) + '"]';
  });
  return '# ---- part\nmode: "' + mode + '"\n{"len": 128, notes: [' + notes + ']}\n';
}

test('a rare long match inside another part, transposed with an edit, ignores drums', t => {
  const phrase = [...melody, ...melody.toReversed().map(x => -x)];
  const changed = [2, 3, ...phrase];
  changed[19]++;
  const a = gzipSync(track(phrase, 40));
  const b = gzipSync(track([1,2,1,2], 71) + track(changed, 45));
  assert.deepEqual(splLines(gzipSync(track(phrase, 40, 'DRUMS'))), []);
  assert.ok(similarity(line(phrase), line(changed)) > 36);
  const { row } = library(t, [['a','Castle Clouds','',{spl:a}],['b','Rolling River','',{spl:b}]]);
  assert.equal(row('a').work, row('b').work);
});

test('best matching version, counts, expansion and public filtering', t => {
  const tune = { tuneToks: 'u4 d3 u6 u1 d5' };
  const { all, pub, row } = library(t, [
    ['a','Für Elise','Beethoven',{ instruments:'Grand piano', bars:120 }],
    ['b','Para Elisa','Beethoven',{ ...tune, rating: 3, keyPc: 2 }],
    ['c','Für Elise','Beethoven',{ ...tune, rating: 4, keyPc: 2 }],
    ['d','Für Elise','Robin Lake',{ ...tune, rating: 5, keyPc: 2 }],
  ]);
  const work = row('a').work;
  assert.equal(all.find().items[0].id, 'a');
  for (const query of [{ with:'Flute' }, { key:'D' }, { tune:'+4 -3 +6 +1' },
    { q:'Elise', with:'Flute', parts:1 }, { q:'Elise', key:'D' }]) {
    for (const store of [all, pub]) {
      const r = store.find(query);
      assert.equal(r.items.length, 1);
      assert.equal(r.items[0].id, store === pub ? 'c' : 'd');
      assert.equal(r.items[0].versions, store === pub ? 2 : 3);
      assert.equal(store.find({ ...query, work }).items.length, r.items[0].versions);
    }
  }
  assert.equal(all.find({ all:1 }).items.length, 4);
  for (const shelf of all.summary().shelves.filter(s => s.count)) {
    assert.equal(all.find({ shelf:shelf.name }).items.length, shelf.works);
    for (const c of all.composers({ shelf:shelf.name }).items)
      assert.equal(all.find({ shelf:shelf.name, composer:c.name }).items.length, c.works);
  }
});

test('independent catalogue controls and explicit Moonlight movements', t => {
  assert.ok(new Set(pairs.flat()).size >= 80 && pairs.length >= 40);
  const { row } = library(t, ['I','II','III'].map(n =>
    [n, 'Moonlight Sonata', 'Beethoven', { ...opening, subtitle: 'Movement ' + n }]));
  assert.equal(new Set(['I','II','III'].map(n => row(n).work)).size, 3);
});

test('page boundaries follow the representative, including shelves and public rows', t => {
  const data = [];
  for (let n = 1; n <= 35; n++) {
    for (const parts of [1, 2, 3])
      data.push([n + '_' + parts, 'Luminous Harbor Op. ' + n, 'Bach',
        { parts, rating: 5 - parts / 10, views: n, arrangerRaw: parts === 1 ? 'Lee Lake' : '' }]);
  }
  const { all, pub } = library(t, data);
  for (const store of [all, pub]) {
    for (const params of [{ q: 'Luminous' }, { q: 'Luminous', parts: '2+' },
      { parts: '2+' }, { shelf: 'Unsorted' }, { composer: 'Johann Sebastian Bach', sort: 'catalogue' }]) {
      const first = store.find(params);
      assert.ok(first.next);
      const rest = store.find({ ...params, cursor: first.next });
      assert.deepEqual(rest.items, store.find({ ...params, from: 30 }).items);
      const results = first.items.concat(rest.items);
      assert.equal(results.length, 35);
      assert.equal(new Set(results.map(r => r.work)).size, 35);
      const count = params.shelf
        ? store.summary().shelves.find(x => x.name === params.shelf).count / 35
        : store === pub || params.parts ? 2 : 3;
      assert.ok(results.every(r => r.versions === count));
    }
  }
});

test('a repeated bass or scale cannot bridge otherwise unrelated pieces', t => {
  const data = Array.from({ length: 24 }, (_, n) =>
    ['pulse' + n, 'Study ' + n, '', { tuneOpen: Array(12).fill('0 2 -2').join(' ') }]);
  const { all } = library(t, data);
  assert.equal(all.find({ q: 'Study' }).items.length, 24);
});

test('part numbers take precedence over a shared passage', t => {
  const { row } = library(t, [
    ['a','Concierto de primavera','Bach',{ ...opening, subtitle:'1º. mv.' }],
    ['b','Concierto de primavera','Bach',{ ...opening, subtitle:'2º. mv.' }],
    ['c','Composition Project 1','June Birch',opening],
    ['d','Composition Project 2','June Birch',opening],
    ['e','Set of Quadrilles','Traditional',opening],
    ['f','Little Quadrille','Traditional',opening],
  ]);
  for (const [a, b] of [['a','b'], ['c','d'], ['e','f']])
    assert.notEqual(row(a).work, row(b).work);
});

test('a mass quoting a motet and independent excerpts stay separate', t => {
  const { row } = library(t, [
    ['a', 'Missa super Aurora', 'J. S. Bach', opening],
    ['b', 'Aurora', 'Bach', opening],
    ['c', 'Moments musicaux Op. 17', 'Schubert', { subtitle: 'No. 1' }],
    ['d', 'Moments musicaux Op. 17', 'Schubert', { subtitle: 'From the collection' }],
    ['e', 'Rigoletto', 'Verdi', { subtitle: 'First aria' }],
    ['f', 'Rigoletto', 'Verdi', { subtitle: 'Finale' }],
  ]);
  for (const [a,b] of [['a','b'],['c','d'],['e','f']])
    assert.notEqual(row(a).work, row(b).work);
});

test('the full two-hand piano score leads and an embedded arranger stays credited', t => {
  const { all, pub, row } = library(t, [
    ['a','Für Elise','Beethoven',{ instruments:'Grand piano', parts:2, bars:110, rating:4 }],
    ['b','Für Elise','Beethoven',{ subtitle:'Arr. Janet Grove', rating:5 }],
  ]);
  const lead = all.find({ q:'Elise' }).items[0];
  assert.equal(lead.id, 'a');
  assert.equal(lead.level, 'Original');
  assert.equal(row('b').arranger, 'Janet Grove');
  assert.equal(pub.find({ q:'Elise' }).items[0].versions, 1);
});

test('a numbered subtitle and unrelated solo settings outweigh a shared title', t => {
  const { row } = library(t, [
    ['a','Northern Lights','Haydn',{ ...opening, subtitle:'Northern Lights II' }],
    ['b','Northern Lights','Haydn',{ ...opening, subtitle:'Northern Lights IV' }],
    ['c','Air dolce','Clara Birch',{ ...opening, metre:'6/8' }],
    ['d','Air dolce','Clara Birch',{ tuneOpen:melody.toReversed().join(' '), metre:'3/8' }],
  ]);
  assert.notEqual(row('a').work, row('b').work);
  assert.notEqual(row('c').work, row('d').work);
});

test('dotted opus numbers and a numbered extract of a larger part', t => {
  const { row } = library(t, [
    ['a','Largo','Sor',{ subtitle:'Opus 088.01' }],
    ['b','Allegretto','Sor',{ subtitle:'Opus 088.02' }],
    ['c','Evening Songs Op. 26','Schubert',{ ...opening, bars:300 }],
    ['d','Evening Songs Part I No. 2','Schubert',{ ...opening, bars:19 }],
    ['e','Contrapunctus BWV 1080','Bach',opening],
    ['f','Contrapunctus BWV 1080','Bach',{ ...opening, bars:63 }],
  ]);
  for (const [a,b] of [['a','b'],['c','d'],['e','f']])
    assert.notEqual(row(a).work, row(b).work);
});
