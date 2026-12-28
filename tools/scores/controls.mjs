// SPDX-License-Identifier: MIT
// Independent catalogue checks. Each line names a work, followed by its
// other titles, or a catalogue number and the credited composer's surname.
// A pipe separates works expected to remain distinct.
import { ftsFold } from './text.mjs';

export const pairs = `
Für Elise=Para Elisa=Lettre à Elise débutants|Ode to Joy=Joyful Joyful We Adore Thee=Hymne an die Nacht
Moonlight Sonata I|Moonlight Sonata II
Moonlight Sonata II|Moonlight Sonata III
Moonlight Sonata I|Moonlight Sonata III
Prelude in C major@BWV 846|Fugue in C major@BWV 846
Canon in D|Air on the G String
Clair de lune|Gymnopédie No. 1
Swan Lake Swan Theme|The Blue Danube
Greensleeves=What Child Is This|Scarborough Fair
Amazing Grace|Silent Night=Stille Nacht
Frère Jacques=Kìa Con Bướm Vàng|Twinkle Twinkle Little Star
Carol of the Bells=Shchedryk|Jingle Bells
Minuet in G major@BWV Anh. 114|Minuet in G minor@BWV Anh. 115
The Entertainer|Maple Leaf Rag
Auld Lang Syne|Londonderry Air=Danny Boy
Deck the Halls|O Tannenbaum=O Christmas Tree
The First Noel|The Holly and the Ivy
We Wish You a Merry Christmas|Good King Wenceslas
Joy to the World|O Holy Night
Hark the Herald Angels Sing|Adeste Fideles=O Come All Ye Faithful
Happy Birthday to You|Daisy Bell
Camptown Races|Oh Susanna
Yankee Doodle|The Star Spangled Banner
Mary Had a Little Lamb|London Bridge Is Falling Down
La Marseillaise|When the Saints Go Marching In
The Parting Glass|The Flowers of Edinburgh
The Blue Bells of Scotland|The Campbells Are Coming
In the Hall of the Mountain King|Flight of the Bumblebee
Chopin@Op. 9 No. 1|Chopin@Op. 9 No. 2
Chopin@Op. 15 No. 1|Chopin@Op. 15 No. 2
Chopin@Op. 48 No. 1|Chopin@Op. 48 No. 2
Chopin@Op. 55 No. 1|Chopin@Op. 55 No. 2
Chopin@Op. 28 No. 1|Chopin@Op. 28 No. 3
Chopin@Op. 28 No. 4|Chopin@Op. 28 No. 7
Chopin@Op. 28 No. 8|Chopin@Op. 28 No. 11
Chopin@Op. 28 No. 12|Chopin@Op. 28 No. 13
Chopin@Op. 28 No. 15|Chopin@Op. 28 No. 16
Chopin@Op. 28 No. 18|Chopin@Op. 28 No. 19
Chopin@Op. 28 No. 20|Chopin@Op. 28 No. 21
Chopin@Op. 28 No. 23|Chopin@Op. 28 No. 24
Chopin@Op. 10 No. 1|Chopin@Op. 10 No. 3
Chopin@Op. 10 No. 4|Chopin@Op. 10 No. 5
Chopin@Op. 10 No. 6|Chopin@Op. 10 No. 8
Chopin@Op. 10 No. 10|Chopin@Op. 10 No. 11
Chopin@Op. 10 No. 12|Chopin@Op. 25 No. 2
Chopin@Op. 25 No. 3|Chopin@Op. 25 No. 4
Chopin@Op. 25 No. 5|Chopin@Op. 25 No. 6
Chopin@Op. 25 No. 7|Chopin@Op. 25 No. 8
Chopin@Op. 25 No. 11|Chopin@Op. 25 No. 12
Now Is the Month of Maying|Arcadelt:Il bianco e dolce cigno
The Final Countdown|Take on Me
Hopes and Dreams|Megalovania
Viva la Vida|Toto:Africa
White Christmas|Feliz Navidad
Seven Nation Army|Mr Blue Sky
Por Una Cabeza|Kosma:Autumn Leaves
Carmichael:Heart and Soul|Fly Me to the Moon
`.trim().split('\n').map(line => line.split('|'));

export function controls(rows) {
  const index = new Map();
  function put(label, r) {
    const key = ftsFold(label);
    if (!index.has(key)) index.set(key, new Set());
    index.get(key).add(r.work);
  }
  for (const r of rows) {
    // A derivative can bear the exact title of its theme.
    if (/\b(?:variations?|variationen|collection of|medley|mashup|g major and g minor)\b/i.test(r.subtitle)
        || /bells\s*\//i.test(r.subtitle) || /megalovania \+/i.test(r.subtitle)) continue;
    for (const title of [r.title, r.title_raw]) {
      put(r.composer.split(' ').at(-1) + ':' + title, r);
      put(title, r);
      put(title + '@' + r.catalogue, r);
    }
    put(r.composer.split(' ').at(-1) + '@' + r.catalogue, r);
  }
  const absent = [], split = [], merged = [];
  let ok = 0, separate = 0;
  const ids = new Map();
  for (const name of new Set(pairs.flat())) {
    const works = new Set(name.split('=').flatMap(t => [...(index.get(ftsFold(t)) || [])]));
    if (!works.size) absent.push(name);
    else if (works.size > 1) split.push(name);
    else ok++;
    ids.set(name, works);
  }
  for (const [a, b] of pairs) {
    if (!ids.get(a).size || !ids.get(b).size) continue;
    if ([...ids.get(a)].some(k => ids.get(b).has(k))) merged.push([a, b]);
    else separate++;
  }
  return { ok, absent, split, separate, merged };
}
