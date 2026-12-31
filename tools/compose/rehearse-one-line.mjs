// Task 07: Writing several one-line songs (3+ contrasting ~240-300 char post-length song.line pieces + revisions)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

const LINE_ACID = 'Am 126 AAaB <a f d e>; acid:a1 a2 a1 c2 a1 e2 b1 xDB !9 ^2 %4[c3 a2 g e c a1 c2 d e g a] %8+-2 cut20..85 stay / f1 f2 e1 g2 a1 c2 e1 xDB; pad:[0,2,4]x8 room15..55; stab:.|[0,2,4]x(3,16) echo0..60..15 / [0,2,4]x(5,16); drums:k8 c08 h2 %8s000F / k8 c08 hA %4s000B';
const LINE_WALTZ_V1 = 'Dm 92 3/4 swing60 AAB <d g c f bb g a>; piano:[0,2,4]x8 room20..40 / [0,2,4,6]xA; upright:0 . 4 | 0 2 4 | 0 -1 -3; flute:d5 [e5 f5] a5 | g5 f5 e5 | d5 . a4 / a5 g5 f5 | e5 d5 c#5 | d5 _ _ echo15..45; brushes:k8 . h8 . s8 h8 / k8 s8 hA';
const LINE_WALTZ_V2 = 'Dm 96 3/4 swing62 AABA <d g c f bb g a a>; piano:[0,2,4]x8 room22..45 / [0,2,4,6]xA; upright:0 . 4 | 0 2 4 | 0 -1 -3; flute:d5 [e5 f5] a5 | g5 f5 e5 | d5 _ a4 / a5 g5 f5 | e5 d5 c#5 | d5 _ _ echo20..50; brushes:k8 . h8 . s8 h8 / k8 s8 hA';
const LINE_DUB = 'Em 114 ABAB <e d c b>; sub:e1 . e1 g1 | d1 . d1 a1 | c1 . c1 g1 | b1 . a1 g1 cut35..70; skank:[0,2,4]x0808 echo30..65 / [0,2,4]x0A0A echo50..80; lead:b4 e5 g5 f#5 | d5 _ b4 . | c5 e5 g5 e5 | f#5 _ d#5 . room35; lofi:k8 . s8 . | k8 k4 s8 hA / k8 hA s8 hF';
const LINE_DUB_V2 = 'Em 116 AABB <e d c b>; sub:e1 . e1 g1 | d1 . d1 a1 | c1 . c1 g1 | b1 . a1 g1 cut30..80; skank:[0,2,4]x0808 echo35..75 / [0,2,4]x0A0A echo50..85; lead:b4 e5 g5 f#5 | d5 _ b4 . | c5 e5 g5 e5 | f#5 _ d#5 . room40; lofi:k8 . s8 . | k8 k4 s8 hA / k8 hA s8 hF';
const LINE_HIJAZ = 'Dhij 118 AAaB <d eb d c>; oud:d4 f#4 g4 a4 | bb4 a4 g4 f#4 | g4 f#4 eb4 d4 | d4 _ . . room25..45 / a4 bb4 c5 bb4 | a4 g4 f#4 g4 | eb4 d4 c4 d4; cello:0 _ 4 _ | 0 _ 2 _ stay; drums:k8 s4 k4 s8 | k8 hA s8 h8 / k8 s8 hF %4s000B';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'line.bpm.up', { x: 24, y: 12, w: 84, h: 36 }, () => ['song.bpm', { value: 116 }]);
  mountButton(s, 'line.play', { x: 120, y: 12, w: 72, h: 36 }, () => ['transport.play']);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'three-contrasting-one-line-songs',
    ask: 'Write three contrasting post-length (~220-300 char) one-line songs via song.line (Acid House, 3/4 Swing Waltz, and Dub), verifying each compiles cleanly with multi-section forms & automation, and change your mind twice across revisions.',
    done(w) {
      const one = w.A.oneLine;
      if (!one) return 'oneLine module missing';
      /** @type {readonly [string, string][]} */
      const variants = [['acid', LINE_ACID], ['waltz', LINE_WALTZ_V2], ['dub', LINE_DUB_V2]];
      for (const [label, line] of variants) {
        if (line.length < 220 || line.length > 320) return `${label} length ${line.length} outside 220-320 char target`;
        const parsed = one.read(line);
        if (!parsed.ok) return `${label} failed to parse: ${parsed.error}`;
      }
      if (w.song.bpm !== 116 || w.song.key !== 4) return `Expected final dub song (Em 116 BPM), got key=${w.song.key} bpm=${w.song.bpm}`;
      if (w.song.sections.length < 4) return `Expected >= 4 sections in final song, got ${w.song.sections.length}`;
      const auto = Reflect.get(Object(w.song), 'automation');
      if (!Array.isArray(auto) || auto.length < 2) return 'Expected automation sweeps from cut/echo/room';
      return true;
    },
  },
  {
    name: 'fourth-one-line-hijaz',
    held: true,
    ask: 'Compose a 4th ~240-char Hijaz one-line piece with oud, cello, and drums across AAaB sections.',
    done(w) {
      if (LINE_HIJAZ.length < 220 || LINE_HIJAZ.length > 300) return `Hijaz line length ${LINE_HIJAZ.length} out of range`;
      if (w.song.bpm !== 118 || w.song.key !== 2) return `Expected D Hijaz 118 BPM, got key=${w.song.key} bpm=${w.song.bpm}`;
      if (w.song.tracks.length < 3) return 'Expected 3 tracks (oud, cello, drums)';
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'coder',
    async play(task, s) {
      if (task.name === 'fourth-one-line-hijaz') {
        await s.run('song.line', { text: LINE_HIJAZ, name: 'Hijaz Post' });
        return;
      }
      // Song 1: Acid House
      await s.run('song.line', { text: LINE_ACID, name: 'Acid Post' });
      // Song 2: Waltz draft 1 -> Change mind #1: faster tempo, AABA form, deeper flute echo
      await s.run('song.line', { text: LINE_WALTZ_V1, name: 'Waltz Draft' });
      await s.run('song.line', { text: LINE_WALTZ_V2, name: 'Waltz Post' });
      // Song 3: Dub draft 1 -> Change mind #2: AABB form, wider cutoff sweep & echo
      await s.run('song.line', { text: LINE_DUB, name: 'Dub Draft' });
      await s.run('song.line', { text: LINE_DUB_V2, name: 'Dub Post' });
      s.hand.press('line.bpm.up');
      s.hand.press('line.play');
    },
  },
  {
    name: 'experimenter',
    async play(task, s) {
      if (task.name === 'fourth-one-line-hijaz') {
        await s.run('song.line', { text: LINE_HIJAZ, name: 'Hijaz Post' });
        return;
      }
      // Experimenter tries an empty/invalid one-line -> gets refused with helpful tip
      await s.run('song.line', { text: 'just words without parts' });
      await s.run('song.line', { text: LINE_ACID, name: 'Acid Post' });
      await s.run('song.line', { text: LINE_WALTZ_V1, name: 'Waltz Draft' });
      await s.run('song.line', { text: LINE_WALTZ_V2, name: 'Waltz Post' });
      await s.run('song.line', { text: LINE_DUB, name: 'Dub Draft' });
      await s.run('song.line', { text: LINE_DUB_V2, name: 'Dub Post' });
    },
  },
];

runCreativeRehearsal({
  id: 'one-line',
  title: 'Writing Several One-Line Songs (~240-300 Char Post-Length Pieces)',
  sheetFilter: /^(song\.line|song\.bpm|song\.key|song\.scale|song\.meter)$/,
  setup,
  tasks,
  players,
});
