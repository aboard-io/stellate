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
import { movement } from '../tools/scores/identity.mjs';

function library(t, data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-'));
  const file = path.join(dir, 'index.sqlite');
  const db = openDb(file), write = makeWriter(db);
  for (const [id, title, composerRaw, extra] of data)
    write({ id, title, composerRaw, status: 'ok', bars: 32, notes: 128, parts: 1,
      rating: 4, instruments: 'Flute', ...extra });
  db.close();
  cleanDatabase(file, file, { quiet: true, every: true });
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
  assert.notEqual(row('a').work, row('b').work);
  assert.equal(row('c').composer, row('b').composer);
  assert.equal(row('d').composer, 'Marie Example');
  assert.notEqual(row('d').work, row('e').work);
  assert.notEqual(row('e').work, row('f').work);
  assert.equal(row('e').arranger, '');
  assert.equal(row('e').composer_raw, 'Rowan Cedar');
  assert.equal(row('g').composer, 'Riley Pine');
  assert.equal(row('h').composer, 'Johann Sebastian Bach');
  assert.equal(row('i').composer, 'Claude Debussy');
  for (const [id, credit] of [['i','John Elm'], ['j','Mary Fir'], ['k','Alice Ash']])
    assert.equal(row(id).arranger, credit);
  assert.equal(row('l').composer, 'Unknown composer');
  assert.equal(row('m').composer, 'Frédéric Chopin');
  assert.equal(row('q').composer, 'Estell Grove');
  assert.equal(all.composers({ q: 'Rowan Cedar' }).items.length, 1);
  assert.equal(all.find({ q: 'Para Elisa' }).items[0].title, 'Para Elisa');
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
  assert.notEqual(row('a').work, row('c').work);
  for (const id of ['d','e','f']) assert.notEqual(row('a').work, row(id).work);
  assert.notEqual(row('g').work, row('h').work);
  assert.notEqual(row('i').work, row('j').work);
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
  const tune = { ...opening, tuneToks: 'u4 d3 u6 u1 d5' };
  const { all, pub, row } = library(t, [
    ['a','Für Elise','Ludwig van Beethoven',{ ...opening, instruments:'Grand piano', bars:80 }],
    ['b','Para Elisa','Ludwig van Beethoven',{ ...tune, rating: 3, keyPc: 2 }],
    ['c','Für Elise','Ludwig van Beethoven',{ ...tune, rating: 4, keyPc: 2 }],
    ['d','Für Elise','',{ ...tune, rating: 5, keyPc: 2 }],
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

test('explicit movement numbers override the same opening', t => {
  const { row } = library(t, ['I','II','III'].map(n =>
    [n, 'Moonlight Sonata', 'Beethoven', { ...opening, subtitle: 'Movement ' + n }]));
  assert.equal(new Set(['I','II','III'].map(n => row(n).work)).size, 3);
});

test('page boundaries follow the representative, including shelves and public rows', t => {
  const data = [];
  for (let n = 1; n <= 35; n++) {
    for (const parts of [1, 2, 3])
      data.push([n + '_' + parts, 'Luminous Harbor Op. ' + n, 'Bach',
        { ...opening, parts, rating: 5 - parts / 10, views: n, arrangerRaw: parts === 1 ? 'Lee Lake' : '' }]);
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

test('subtitle search keeps equal titles adjacent through the next page', t => {
  const { all } = library(t, Array.from({length: 36}, (_, i) => [
    String(i), i % 2 ? 'River Music' : 'Cloud Music', 'Bach',
    {subtitle: 'Lantern', views: i, bars: 20 + i},
  ]));
  const first = all.find({q: 'Lantern'});
  const next = all.find({q: 'Lantern', cursor: first.next});
  const rows = first.items.concat(next.items);
  assert.equal(new Set(rows.map(r => r.id)).size, 36);
  assert.equal(rows.filter((r, i) => r.title !== rows[i-1]?.title).length, 2);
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
    ['a','Für Elise','Ludwig van Beethoven',{ instruments:'Grand piano', parts:2, bars:110, rating:4 }],
    ['b','Für Elise','Ludwig van Beethoven',{ subtitle:'Arr. Janet Grove', rating:5 }],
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

test('the raw credit vetoes publication even after a matching historical version', t => {
  const raw = [
    { arrangerRaw:'Arr. Unknown Editor' }, { arrangerRaw:'Transcribed by user767' },
    { subtitle:'Edited by Another Person' }, { subtitle:'Descant by Robin, 2018' },
    { subtitle:'New version by Leo' }, { title:'River Song Arr. Someone' },
    { composerRaw:'badger222' }, { composerRaw:'J.S. Bach (1685-1750)Arranged by ' + 'Alice '.repeat(24) },
    { composerRaw:'J.S. Bach (1685-1750) Descant: Robin b. 2002' },
    { composerRaw:'Performed by Grace Lake' }, { composerRaw:'Lyrics by Blair Hill' },
    { composerRaw:'After Mr. Green' }, { composerRaw:'opb. Sam Elm' },
  ];
  const { row, pub } = library(t,[['safe','River Song','Johann Sebastian Bach',opening],
    ...raw.map((r,i)=>['x'+i,'River Song','Johann Sebastian Bach',{...opening,...r}])]);
  assert.equal(row('x0').arranger,'Unknown Editor');
  for (const [i,r] of raw.entries()) {
    assert.equal(row('x'+i).living,1,String(i));
    assert.equal(row('x'+i).composer_raw,r.composerRaw || 'Johann Sebastian Bach');
    assert.equal(row('x'+i).arranger_raw,r.arrangerRaw || '');
    assert.ok(!/Grace|Blair|Green|Sam Elm|badger/.test(row('x'+i).composer));
  }
  assert.deepEqual(pub.find({q:'River'}).items.map(r=>r.id),['safe']);
});

test('only equal percussion, never title or catalogue against disagreeing music', t => {
  const drum = n => ({spl:gzipSync(track([n,2,3,4],40,'DRUMS')),instruments:'Drums'});
  const other = { tuneOpen:melody.toReversed().join(' ') };
  const data = [drum(1),drum(1),drum(2),opening,other].map((r,i)=>['d'+i,'Song Op. 76','Bach',r]);
  const {row} = library(t,[...data,['a','Hymn of Peace','Robert Lowry',{...opening,parts:4}],
    ['b','Hymn of Peace','Robert Lowry',{...other,parts:4}],
    ...['Parody','Inverted','Mirror','Book 1-120','Mashup','Remix','A / B'].map((subtitle,i)=>
      ['p'+i,'Song Op. 76','Bach',{...opening,subtitle}])]);
  assert.equal(row('d0').work,row('d1').work);
  assert.equal(new Set(['d1','d2','d3','d4'].map(id=>row(id).work)).size,4);
  assert.notEqual(row('a').work,row('b').work);
  for(let i=0;i<7;i++) assert.notEqual(row('p'+i).work,row('d3').work);
});

test('multilingual movement order and exact numeric tokens in search', t => {
  for (const [s,n] of [['Mvt.1',1],['2. Satz',2],['3º movimiento',3],['4 th Movement',4],
    ['Part IV',4],['Act II No. 10',10],['III. Presto',3],['second mouvement',2],['01 Coro',1],
    ['4 Trombones',0],['2 Violins 2 Cellos',0],['Sym No 5',0],['Sinfonía No.9',0],
    ['Beethoven Sym No 5 - 1st Mvmnt',1],['No. 4',0],['3-part Invention',0]])
    assert.equal(movement('Sonata',s),n,s);
  const {all} = library(t,[
    ['j','Crystal Sonata Op. 92','Bach',{subtitle:'Part II'}],
    ['i','Crystal Sonata Op. 92','Bach',{subtitle:'Part I'}],
    ['w','Crystal Sonata Op. 92','Bach',{subtitle:'Complete',bars:400}],
    ['f','Crystal Sonata remix','Someone Else',{rating:5}],
    ['n','Other Sonata Op. 9','Bach'],
  ]);
  const hits=all.find({q:'Crystal Sonata'}).items;
  assert.deepEqual(hits.map(r=>r.id),['w','i','j','f']);
  assert.deepEqual(hits.map(r=>r.movement),[0,1,2,0]);
  assert.deepEqual(all.find({q:'Sonata 9'}).items.map(r=>r.id),['n']);
});

test('no chain through a shared section, even in reverse input order', t => {
  const b = melody.toReversed();
  const data=[['m','Valley','',opening],['z','Valley','',{...opening,tuneMid:b.join(' ')}],
    ['a','Valley','',{tuneOpen:b.join(' ')}]];
  const first=library(t,data), second=library(t,data.toReversed());
  assert.notEqual(first.row('a').work,first.row('m').work);
  assert.equal(new Set(data.map(([id])=>first.row(id).work)).size,2);
  for (const [id] of data) assert.equal(first.row(id).work,second.row(id).work);
});

test('a new lower id preserves the work and a good title on incremental rebuild',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stable-')), file=path.join(dir,'scores.sqlite');
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  function append(entries) {
    const db=openDb(file), write=makeWriter(db);
    for (const [id,title] of entries) write({id,title,composerRaw:'Schubert',status:'ok',bars:40,notes:90,parts:1,...opening});
    db.close();
    cleanDatabase(file,file,{ quiet: true, every: true });
    const read=openDb(file,{readOnly:true});
    const rows=read.prepare('SELECT DISTINCT work,title FROM scores').all();
    read.close();
    return rows;
  }
  const before=append([['m','Summer Evening'],['z','Alto Sax'],['x','Hymn 362']]);
  assert.equal(before.length,1);
  assert.equal(before[0].title,'Summer Evening');
  assert.deepEqual(append([['a','Evening']]),before);
});

test('the score room lists arrangements side by side and opens a version',async t=>{
  const {runInNewContext}=await import('node:vm');
  const {all}=library(t,[
    ['a','Forest Sonata Op. 32','Bach',{...opening,subtitle:'Movement I',rating:5}],
    ['b','Forest Sonata Op. 32','Bach',{...opening,subtitle:'Movement I',rating:4}],
    ['c','Forest Sonata Op. 32','Bach',{...opening,subtitle:'Movement II',instruments:'Violin',bars:48}],
  ]);
  const h=(tag,attrs,...children)=>({tag,attrs,children,classList:{add(){}},
    replaceChildren(...nodes){this.children=nodes;},append(...nodes){this.children.push(...nodes);}});
  const root=h('main'), clicked=[];
  let room;
  const window={
    S88L10n:{t:(s,o)=>s==='scores-bars'?o.count+' bars':s},S88Plain:{h,icon:()=>null},S88Units:{number:String},
    S88Keybed:{lay:()=>({keys:[]})},
    S88App:{scores:{check(){},summary:all.summary,search:all.find}},
    S88C:{exec:(cmd,args)=>clicked.push([cmd,args])},
    S88Rooms:{made:{},need(){},title(){},stand:x=>{room=x;}},
  };
  const script=fs.readFileSync(new URL('../ui/room-scores.js',import.meta.url),'utf8');
  runInNewContext(script,{window,clearTimeout,ResizeObserver:class {observe(){} disconnect(){}}});
  const session=await window.S88Rooms.made.scores(root,{say:assert.fail});
  t.after(()=>session.close());
  room.go('Forest');
  await new Promise(ok=>setImmediate(ok));
  const buttons=node=>node?.tag ? [node,...node.children.flatMap(buttons)].filter(x=>x.tag==='button') : [];
  const get=k=>buttons(root).find(x=>x.attrs['data-k']===k);
  const details = k => JSON.stringify(get(k).children);
  assert.match(details('sa'), /Johann Sebastian Bach · 32 bars · Flute/);
  assert.match(details('sc'), /Johann Sebastian Bach · 48 bars · Violin/);
  assert.ok(get('sa') && get('sc') && !get('sb'));
  await get('va').attrs.onclick();
  await get('sb').attrs.onclick();
  assert.equal(clicked[0][1].id,'b');
  await get('va').attrs.onclick();
  assert.equal(get('sb'),undefined);
});

test('an arranger in parentheses is distinct from an explicit composer',t=>{
  const {row}=library(t,[
    ['a','Violet Sky','John Doe (arr. Mary Hope)'],
    ['b','Violet Sky','Words by James Hope Music by Rowan Cedar'],
    ['c','Violet Sky','Artist: Rowan Cedar'],
    ['d','Violet Sky','Arranger: Rowan Cedar'],
  ]);
  assert.equal(row('a').composer,'John Doe');
  assert.equal(row('a').arranger,'Mary Hope');
  assert.equal(row('b').composer,'Rowan Cedar');
  assert.equal(row('c').composer, 'Unknown composer');
  assert.equal(row('d').composer, 'Unknown composer');
  assert.equal(row('d').arranger,'Rowan Cedar');
});

test('a complete pair of sections stays apart from its separate unlabeled parts',t=>{
  const first=[...melody,...melody.slice(4)].join(' ');
  const second=[...melody.toReversed(),...melody.toReversed().slice(2)].join(' ');
  const {row}=library(t,[
    ['i','Two Sketches Op. 11','Schubert',{bars:25,notes:80,tuneOpen:first}],
    ['ii','Two Sketches Op. 11','Schubert',{bars:30,notes:90,tuneOpen:second}],
    ['whole','Two Sketches Op. 11','Schubert',{bars:55,notes:170,tuneOpen:first,tuneMid:second}],
  ]);
  assert.equal(new Set(['i','ii','whole'].map(id=>row(id).work)).size,3);
});

test('a scan extending into the next manuscript entry does not absorb it',t=>{
  const phrase=[...melody,...melody.toReversed()];
  const {row}=library(t,[
    ['a','First Dance. RH.101','',{tuneOpen:[...melody,...phrase].join(' '),bars:48}],
    ['b','Second Dance. RH.102','',{tuneOpen:phrase.join(' '),bars:32}],
    ['c','Second Dance. RH.102','',{tuneOpen:phrase.join(' '),bars:32}],
  ]);
  assert.notEqual(row('a').work,row('b').work);
  assert.equal(row('b').work,row('c').work);
});

test('dedications and source credits do not name a composer',t=>{
  const {row}=library(t,[
    ['a','Concert Waltz','Apologies to W.A.Mozart'],
    ['b','Forest','Compiled by Robin Black'],
    ['c','Autumn','Überliefert durch Simon Pine'],
  ]);
  for(const id of ['a','b','c']) {
    assert.equal(row(id).composer, 'Unknown composer');
    assert.equal(row(id).living,1);
  }
});

test('a short shared passage cannot join catalogs or override distinct composers', t => {
  const phrase = melody.slice(0,14);
  const {row} = library(t, [
    ['a','Lauds Op. 23','Bach',{tuneOpen:[...phrase,...Array(90).fill(2)].join(' ')}],
    ['b','Lauds Op. 23','Bach',{tuneOpen:[...phrase,...Array(90).fill(-3)].join(' ')}],
    ['c','Lauds Op. 23','Bach',{tuneOpen:phrase.join(' ')}],
    ['d','Lauds Op. 23','Schubert',{tuneOpen:phrase.join(' ')}],
    ['e','Sunset','Schubert',opening], ['f','Sunset','Bach',opening],
    ['g','Prelude and Fugue Op. 5','Bach',{...opening,bars:34}],
    ['h','Prelude and Fugue Op. 5','Bach',{...opening,bars:53}],
  ]);
  assert.equal(new Set(['a','b','c','d'].map(id => row(id).work)).size,4);
  assert.notEqual(row('e').work,row('f').work);
  assert.notEqual(row('g').work,row('h').work);
});

test('public checks use the original credit, tags, and embedded title', t => {
  const data = [{composerRaw:'Isaac Watts'}, {composerRaw:'Traditional'}, {composerRaw:'Bach'},
    {composerRaw:'Attribuate to Old Name (1700-1770)'}, {subtitle:'arrj: Kim Brown'},
    {tags:'musescorearrangements'}, {tags:'youngjazzcomposers'}, {subtitle:'for two flutes'},
    {tags:'transcription'}, {instruments:'Violin, Alto sax'}, {spl:gzipSync('# Other Piece: 120 BPM, C MAJOR\n'+track(melody,40))}];
  const {pub,all} = library(t, data.map((r,i)=>['p'+i,'Blue Lantern','Johann Sebastian Bach',r]));
  assert.equal(pub.find({all:1}).items.length,0);
  for (const [i] of data.entries()) assert.equal(pub.getSpl('p'+i),null);
  assert.ok(all.find({all:1}).items.every(r=>r.composer && r.title));
});

test('non-Latin and CJK composer and credit strings normalize to English', async t => {
  const { normalizeCredit } = await import('../tools/scores/clean-rules.mjs');
  assert.equal(normalizeCredit('森 章吾, Mutopia-2007/11/04-1037'), 'Shogo Mori, Mutopia-2007/11/04-1037');
  const { row } = library(t, [
    ['cjk1', 'Wiegenlied', 'ブラームス'],
    ['cjk2', 'Fugue', '巴赫'],
    ['hangul1', 'Nocturne', '쇼팽'],
  ]);
  assert.equal(row('cjk1').composer, 'Johannes Brahms');
  assert.equal(row('cjk2').composer, 'Johann Sebastian Bach');
  assert.equal(row('hangul1').composer, 'Frédéric Chopin');
});
