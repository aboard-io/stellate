// Task 08: Orchestrating (multi-family strings/winds/brass/percussion, register spacing, stage depth & balance)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'orch.hall', { x: 24, y: 12, w: 96, h: 36 }, () => ['bus.add', { name: 'Concert Hall', type: 'VERBLAB' }]);
  mountButton(s, 'orch.smart', { x: 132, y: 12, w: 96, h: 36 }, () => ['mix.smart']);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'orchestral-four-family-arrangement',
    ask: 'Orchestrate a 4-family ensemble (Strings: Violin + Cello; Woodwinds: Flute + Clarinet; Brass: French horn; Harp/Percussion), space their registers and left-to-right stage depth with a Concert Hall reverb bus, then change your mind twice: move Flute an octave higher for clearer woodwind separation and rebalance brass level + hall send depth.',
    done(w) {
      const s = w.song;
      if (s.tracks.length < 6) return `Expected at least 6 orchestral tracks, got ${s.tracks.length}`;
      const patchName = (/** @type {typeof s.tracks[number]} */ tr) => String(Reflect.get(Object(tr.patch || {}), 'name') || tr.name || '');
      const families = {
        strings: s.tracks.some(tr => /violin|cello/i.test(patchName(tr))),
        winds: s.tracks.some(tr => /flute|clarinet|oboe/i.test(patchName(tr))),
        brass: s.tracks.some(tr => /horn|trumpet|trombone/i.test(patchName(tr))),
        harp: s.tracks.some(tr => /harp|timpani|bells|marimba/i.test(patchName(tr))),
      };
      if (!families.strings || !families.winds || !families.brass || !families.harp) {
        return `Missing orchestral family: ${JSON.stringify(families)}`;
      }
      if (!(s.buses || []).some(b => (b.inserts || []).some(x => Reflect.get(Object(x || {}), 'type') === 'VERBLAB'))) {
        return 'Expected Concert Hall VERBLAB bus';
      }
      const pans = s.tracks.map(tr => tr.pan || 0);
      if (Math.min(...pans) >= -10 || Math.max(...pans) <= 10) return 'Expected stereo stage panning across families';
      const flute = s.tracks.find(tr => /flute/i.test(tr.name || ''));
      const fluteMin = Math.min(...(flute?.patterns?.[0]?.notes || []).map(n => n.n));
      if (fluteMin < 72) return `Expected Flute spaced in upper octave (>= 72), got min MIDI ${fluteMin}`;
      return true;
    },
  },
  {
    name: 'orchestral-tutti-climax',
    held: true,
    ask: 'Add a Tutti Climax section where strings and brass double at the octave with wider Concert Hall send.',
    done(w) {
      const s = w.song;
      if (s.sections.length < 2) return 'Expected at least 2 sections (Theme + Tutti)';
      const totalNotes = s.tracks.reduce((n, tr) => n + (tr.patterns || []).reduce((m, p) => m + (p.notes?.length || 0), 0), 0);
      if (totalNotes < 18) return `Expected rich tutti orchestration (>=18 notes), got ${totalNotes}`;
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'orchestrator',
    async play(task, s) {
      await s.run('song.name', { value: 'Orchestral Study' });
      await s.run('song.bpm', { value: 84 });
      await s.run('song.key', { value: 0 });
      await s.run('song.scale', { value: 'MAJOR' });
      const init = s.world().song.tracks.length;
      await s.run('track.addPreset', { name: 'Flute, model', as: 'Flute', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Clarinet, model', as: 'Clarinet', kind: 'patch' });
      await s.run('track.addPreset', { name: 'French horn, model', as: 'Horn', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Harp, model', as: 'Harp', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Violin section, model', as: 'Violins', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Cello, model', as: 'Cellos', kind: 'patch' });
      for (let i = 0; i < init; i++) await s.run('track.remove', { t: 0 });
      s.hand.press('orch.hall');
      // Stage seating (left to right) & front-to-back reverb depth
      await s.run('track.pan', { t: 0, value: -18 }); // Flute left-center
      await s.run('track.pan', { t: 1, value: 18 });  // Clarinet right-center
      await s.run('track.pan', { t: 2, value: 28 });  // Horn back right
      await s.run('track.pan', { t: 3, value: -34 }); // Harp far left
      await s.run('track.pan', { t: 4, value: -26 }); // Violins front left
      await s.run('track.pan', { t: 5, value: 24 });  // Cellos front right
      await s.run('track.send', { t: 0, k: 0, value: 28 });
      await s.run('track.send', { t: 1, k: 0, value: 28 });
      await s.run('track.send', { t: 2, k: 0, value: 42 });
      await s.run('track.send', { t: 3, k: 0, value: 30 });
      await s.run('track.send', { t: 4, k: 0, value: 22 });
      await s.run('track.send', { t: 5, k: 0, value: 18 });
      // Initial register placement
      await s.run('phrase.put', { t: 0, bar: 1, bars: 2, text: 'g4@4 a4@4 b4@4 c5@4 | d5@8 c5@8' });
      await s.run('phrase.put', { t: 1, bar: 1, bars: 2, text: 'e4@8 g4@8 | f4@8 e4@8' });
      await s.run('phrase.put', { t: 2, bar: 1, bars: 2, text: 'c4@16 | g3@16' });
      await s.run('phrase.put', { t: 3, bar: 1, bars: 2, text: 'c4@4 e4@4 g4@4 c5@4 | g3@4 b3@4 d4@4 g4@4' });
      await s.run('phrase.put', { t: 4, bar: 1, bars: 2, text: 'e4@8 d4@8 | b3@8 c4@8' });
      await s.run('phrase.put', { t: 5, bar: 1, bars: 2, text: 'c3@16 | g2@16' });
      if (task.name === 'orchestral-tutti-climax') {
        await s.run('section.add', { name: 'Tutti', at: 1, bars: 2, blank: true });
        await s.run('cell.newNotes', { k: 1, t: 0, len: 32, open: false, notes: [{ s: 0, n: 79, l: 8, v: 100 }, { s: 16, n: 84, l: 8, v: 108 }] });
        await s.run('cell.newNotes', { k: 1, t: 2, len: 32, open: false, notes: [{ s: 0, n: 55, l: 16, v: 108 }, { s: 16, n: 60, l: 16, v: 112 }] });
        await s.run('cell.newNotes', { k: 1, t: 4, len: 32, open: false, notes: [{ s: 0, n: 67, l: 16, v: 104 }, { s: 16, n: 72, l: 16, v: 110 }] });
        return;
      }
      // Change mind #1: Flute & Violins share middle register -> lift Flute an octave for woodwind clarity
      await s.run('phrase.move', { t: 0, bar: 1, bars: 2, how: 'oct', by: 1 });
      // Change mind #2: Brass horn is too loud & dry -> tame level & push deeper into hall
      await s.run('track.level', { t: 2, value: 64 });
      await s.run('track.send', { t: 2, k: 0, value: 48 });
      await s.run('track.level', { t: 4, value: 84 });
    },
  },
  {
    name: 'arranger',
    async play(task, s) {
      if (task.name === 'orchestral-tutti-climax') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Arranger tries to send to bus 0 before creating the Concert Hall bus -> refused
      await s.run('track.send', { t: 0, k: 0, value: 25 });
      const p0 = players[0]; if (p0) await p0.play(task, s);
    },
  },
];

runCreativeRehearsal({
  id: 'orchestration',
  title: 'Orchestrating (4 Families, Register Spacing, Depth & Balance)',
  sheetFilter: /^(track|bus|phrase|cell|section|mix)\./,
  setup,
  tasks,
  players,
});
