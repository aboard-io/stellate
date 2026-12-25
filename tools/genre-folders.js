// The folders of the genres, ui/spl/genres/FOLDER/ID.spl, and their index. A genre's id is its file's name and is the
// same wherever it is filed; families.json names the folders and puts them in ten families.
//   node tools/genre-folders.js                    write index.json: every script on disk, by folder, new ones last
//   node tools/genre-folders.js --check            the same, written nowhere: fails unless index.json says what is on disk
//   node tools/genre-folders.js --move ID FOLDER   move one (with git), then write the index
//   node tools/genre-folders.js --family N         the ids of a family, by its number from 1 or its name
// After a move or a new genre, run node tools/genres.js too: the records in ui/genres.json say the folder.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { folders, DIR } = require('./genres.js');
const INDEX = path.join(DIR, 'index.json'), read = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));

/** the ten families, each {name, folders: {id: name}, genres: [id]} */
function families() { const at = folders(); return read('families.json').families.map(f => ({ ...f, genres: [...at].filter(([, d]) => Object.hasOwn(f.folders, d)).map(([id]) => id).sort() })); }
/** the index as the disk has it */
function index() {
  const at = folders(), old = read('index.json'), names = families().flatMap(f => Object.keys(f.folders)), lost = [...new Set(at.values())].find(d => !names.includes(d));
  if (lost) throw Error('families.json does not name the folder ' + lost);
  if (new Set(names).size !== names.length) throw Error('families.json has a folder twice');
  const genres = [...old.genres.filter(id => at.has(id)), ...[...at.keys()].filter(id => !old.genres.includes(id)).sort()];
  return JSON.stringify({ about: old.about, fields: old.fields, genres, folders: Object.fromEntries(names.map(d => [d, [...at].filter(([, x]) => x === d).map(([id]) => id).sort()])) }, null, 1) + '\n';
}
module.exports = { families, index };
if (require.main === module) {
  const [how, id, to] = process.argv.slice(2);
  try {
    if (how === '--family') {
      const f = families(), x = f[+id - 1] || f.find(g => g.name.toLowerCase() === String(id).toLowerCase());
      if (!x) throw Error('Name a family: ' + f.map((g, i) => i + 1 + ' ' + g.name).join(', '));
      console.log(x.genres.join('\n'));
    } else {
      if (how === '--move') {
        const from = folders().get(id); if (!from) throw Error('no genre ' + id);
        if (!families().some(f => Object.hasOwn(f.folders, to))) throw Error('families.json has no folder ' + to);
        fs.mkdirSync(path.join(DIR, to), { recursive: true });
        execFileSync('git', ['mv', path.join(DIR, from, id + '.spl'), path.join(DIR, to, id + '.spl')], { cwd: DIR });
      }
      const text = index(), same = text === fs.readFileSync(INDEX, 'utf8');
      if (how === '--check' && !same) throw Error('index.json is not what is on disk. Run node tools/genre-folders.js');
      if (!same) fs.writeFileSync(INDEX, text);
      const f = families();
      console.log(f.map((x, i) => i + 1 + ' ' + x.name + ': ' + x.genres.length).join('\n') + '\n' + f.reduce((n, x) => n + x.genres.length, 0) + ' genres');
    }
  } catch (e) { console.error(e.message); process.exit(1); }
}
