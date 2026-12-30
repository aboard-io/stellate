// All song and score metadata stays locked in English (no CJK, Cyrillic, Hangul, Arabic, or non-Latin scripts).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SONGS_DIR = path.join(ROOT, 'ui', 'songs');
const SPL_SONGS_DIR = path.join(ROOT, 'ui', 'spl', 'songs');
const SCORES_DIR = path.join(ROOT, 'ui', 'spl', 'scores');

const NON_LATIN_RE = /[\u0400-\u04FF\u0500-\u052F\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u0900-\u097F\u0E00-\u0E7F\u1100-\u11FF\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;

/** @param {unknown} value @param {string} where */
function assertEnglishText(value, where) {
  if (typeof value !== 'string' || !value) return;
  const m = value.match(NON_LATIN_RE);
  assert.ok(!m, `${where}: unexpected non-Latin script character ${JSON.stringify(m?.[0])} in ${JSON.stringify(value)}`);
}

test('ui/songs/index.json and all ui/songs/*.json metadata are in English', () => {
  const index = JSON.parse(fs.readFileSync(path.join(SONGS_DIR, 'index.json'), 'utf8'));
  assert.ok(Array.isArray(index) && index.length >= 33, 'index.json lists all demo songs');
  for (const entry of index) {
    assert.ok(typeof entry.name === 'string' && entry.name.length > 0, `${entry.file}: missing name`);
    assert.ok(typeof entry.about === 'string' && entry.about.length > 0, `${entry.file}: missing about`);
    for (const k of ['file', 'name', 'kind', 'about', 'needs']) {
      assertEnglishText(entry[k], `ui/songs/index.json (${entry.file}).${k}`);
    }
  }
  const choirIdx = index.find(x => x.file === 'choir.json');
  const hymnIdx = index.find(x => x.file === 'hymn.json');
  assert.ok(!/viola|cello/i.test(choirIdx.about), 'choir about updated from viola/cello');
  assert.ok(!/viola|cello/i.test(hymnIdx.about), 'hymn about updated from viola/cello');

  const files = fs.readdirSync(SONGS_DIR).filter(f => f.endsWith('.json') && f !== 'index.json').sort();
  assert.equal(files.length, index.length, 'every ui/songs/*.json appears in index.json');
  for (const f of files) {
    const song = JSON.parse(fs.readFileSync(path.join(SONGS_DIR, f), 'utf8'));
    assertEnglishText(song.name, `ui/songs/${f}.name`);
    assertEnglishText(song.note, `ui/songs/${f}.note`);
    for (const b of song.buses || []) assertEnglishText(b.name, `ui/songs/${f}.bus`);
    for (const p of song.progs || []) assertEnglishText(p.name, `ui/songs/${f}.prog`);
    for (const sc of song.scenes || []) assertEnglishText(sc.name, `ui/songs/${f}.scene`);
    for (const [ti, t] of (song.tracks || []).entries()) {
      assertEnglishText(t.name, `ui/songs/${f}.tracks[${ti}].name`);
      assertEnglishText(t.sound, `ui/songs/${f}.tracks[${ti}].sound`);
      assertEnglishText(t.patch?.name, `ui/songs/${f}.tracks[${ti}].patch.name`);
      for (const pat of t.patterns || []) {
        assertEnglishText(pat.name, `ui/songs/${f}.tracks[${ti}].pattern.name`);
      }
    }
  }
});

test('ui/spl/songs/*.spl metadata and orchestrations are locked in English', () => {
  const files = fs.readdirSync(SPL_SONGS_DIR).filter(f => f.endsWith('.spl')).sort();
  assert.ok(files.length >= 33, 'expected all demo .spl scripts');
  for (const f of files) {
    const txt = fs.readFileSync(path.join(SPL_SONGS_DIR, f), 'utf8');
    const lines = txt.split('\n');
    lines.forEach((line, idx) => {
      if (line.trimStart().startsWith('#') || /\b(name|note)\s*[:=]/.test(line)) {
        assertEnglishText(line, `ui/spl/songs/${f}:${idx + 1}`);
      }
    });
  }

  /** @type {{tracks: {name: string, patch?: {name: string}}[]}} */
  const jazz = JSON.parse(fs.readFileSync(path.join(SONGS_DIR, 'band-jazz.json'), 'utf8'));
  const jazzTracks = new Map(jazz.tracks.map(t => [t.name, t.patch?.name]));
  assert.equal(jazzTracks.get('UPRIGHT'), 'Upright bass, model');
  assert.equal(jazzTracks.get('CONCERT GRAN'), 'Grand piano, model');
  assert.equal(jazzTracks.get('TENOR SAX'), 'Tenor sax, model');
  assert.equal(jazzTracks.get('TRUMPET'), 'Trumpet, model');
  assert.ok(!jazzTracks.has('VOICE'), 'band-jazz renamed VOICE to TRUMPET');
});

test('ui/spl/scores/index.json, ui/spl/scores/*.spl, and tools/repertoire.json metadata have no non-Latin text', () => {
  const scoresIndex = JSON.parse(fs.readFileSync(path.join(SCORES_DIR, 'index.json'), 'utf8'));
  for (const entry of scoresIndex) {
    for (const k of ['title', 'composer', 'credit', 'set', 'family', 'note', 'about']) {
      assertEnglishText(entry[k], `ui/spl/scores/index.json (${entry.id}).${k}`);
    }
  }

  const scoreFiles = fs.readdirSync(SCORES_DIR).filter(f => f.endsWith('.spl')).sort();
  for (const f of scoreFiles) {
    const txt = fs.readFileSync(path.join(SCORES_DIR, f), 'utf8');
    const lines = txt.split('\n');
    for (const [i, line] of lines.entries()) {
      if (line.trimStart().startsWith('#')) {
        assertEnglishText(line, `ui/spl/scores/${f}:${i + 1}`);
      } else if (/^\s*(?:let\s+data\s*=|song\.name\b)/.test(line) || /\b(?:name|note)\s*:\s*"/.test(line)) {
        if (!/^\s*\[/.test(line)) assertEnglishText(line, `ui/spl/scores/${f}:${i + 1}`);
      }
    }
  }

  const rep = fs.readFileSync(path.join(ROOT, 'tools', 'repertoire.json'), 'utf8');
  assertEnglishText(rep, 'tools/repertoire.json');
});

test('the score catalog leads with the English title and keeps the original and catalog number', () => {
  const rep = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/repertoire.json'), 'utf8'));
  /** @type {{id: string, title: string}[]} */
  const entries = JSON.parse(fs.readFileSync(path.join(SCORES_DIR, 'index.json'), 'utf8'));
  const catalog = new Map(entries.map(e => [e.id, e.title]));
  for (const e of rep) {
    const title = e.title + (e.originalTitle ? ' (' + e.originalTitle + ')' : '') + (e.subtitle ? ', ' + e.subtitle : '');
    assert.equal(catalog.get(e.id), title, e.id);
    assert.equal(fs.readFileSync(path.join(SCORES_DIR, e.id + '.spl'), 'utf8').split('\n')[0], '# ' + title, e.id);
  }
  assert.equal(catalog.get('schubert-forelle'), 'The Trout (Die Forelle), D. 550');
  assert.equal(catalog.get('brahms-wiegenlied'), 'Lullaby (Wiegenlied), Op. 49 No. 4');
  assert.equal(catalog.get('stille-nacht'), 'Silent Night (Stille Nacht)');
  assert.equal(catalog.get('beethoven-fur-elise'), 'Für Elise, WoO 59');
  assert.equal(catalog.get('schumann-traumerei'), 'Scenes from Childhood: Träumerei');
  assert.equal(catalog.get('debussy-clair-de-lune'), 'Suite bergamasque: Clair de lune');
});
