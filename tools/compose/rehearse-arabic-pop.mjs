// Task 01: Arabic pop song (D Hijaz & D Bayati maqam, modeled oud/qanun/ney/darbuka, drop + sidechain)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'scale.chip', { x: 24, y: 12, w: 96, h: 36 }, () => ['scale.write', { text: 'D Hijaz' }]);
  mountButton(s, 'transport.play', { x: 132, y: 12, w: 72, h: 36 }, () => ['transport.play']);
  mountButton(s, 'bus.reverb', { x: 216, y: 12, w: 96, h: 36 }, () => ['bus.add', { name: 'Courtyard', type: 'VERBLAB' }]);
  mountButton(s, 'bus.delay', { x: 324, y: 12, w: 96, h: 36 }, () => ['bus.add', { name: 'After dark', type: 'DELAYLAB' }]);
  mountButton(s, 'mix.duck', { x: 432, y: 12, w: 96, h: 36 }, () => ['insert.makeRoom', { t: 2 }]);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'arabic-pop-hijaz-to-bayati',
    ask: 'Compose an Arabic pop groove in D Hijaz at 126 BPM with darbuka, sub bass, oud, qanun, and ney, add Courtyard reverb + After dark delay + sidechain drop, then change your mind twice: switch maqam to D Bayati (150-cent E half-flat) and revise the oud refrain & drop transition.',
    done(w) {
      const s = w.song;
      if (s.bpm !== 126) return `Expected 126 BPM, got ${s.bpm}`;
      if (s.tuning?.scale?.[1] !== 150) return 'Expected D Bayati 150-cent second degree tuning';
      if (s.tracks.length < 5) return `Expected at least 5 tracks, got ${s.tracks.length}`;
      const hasOud = s.tracks.some(tr => /oud/i.test(tr.name || '') || /oud/i.test(tr.patch?.name || ''));
      if (!hasOud) return 'Expected an Oud track';
      if ((s.buses?.length ?? 0) < 2) return 'Expected Reverb and Delay buses';
      if (s.sections.length < 4) return 'Expected at least 4 song sections';
      if (s.sections[2]?.transition?.mode !== 'DROPIFY') return 'Expected DROPIFY transition on section 3';
      const noteCount = s.tracks.reduce((n, tr) => n + (tr.patterns || []).reduce((m, p) => m + (p.notes?.length || 0), 0), 0);
      if (noteCount < 24) return `Expected a full arrangement (>=24 notes), got ${noteCount}`;
      const errors = w.win.S88Schema.validate(s);
      if (errors.length) return `Schema errors: ${errors.slice(0, 2).join('; ')}`;
      return true;
    },
  },
  {
    name: 'arabic-pop-strings-courtyard',
    held: true,
    ask: 'Add Violin section, model + Mezzo-soprano, sung ("ya" / "lay" / "lee") over D Bayati with a TAKEOFF climax transition and Courtyard send.',
    done(w) {
      const s = w.song;
      if (s.tuning?.scale?.[1] !== 150) return 'Expected D Bayati tuning';
      const hasStrings = s.tracks.some(tr => /violin/i.test(tr.patch?.name || ''));
      const hasVocal = s.tracks.some(tr => tr.patterns?.some(p => p.notes?.some(n => n.w === 'ya')));
      if (!hasStrings) return 'Expected Violin section, model';
      if (!hasVocal) return 'Expected sung syllable "ya"';
      if (!s.sections.some(sec => sec.transition?.mode === 'TAKEOFF')) return 'Expected TAKEOFF transition';
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'producer',
    async play(task, s) {
      if (task.name === 'arabic-pop-strings-courtyard') {
        await s.run('song.bpm', { value: 124 });
        await s.run('scale.write', { text: 'D Bayati' });
        await s.run('track.addPreset', { name: 'World kit, model', as: 'Darbuka', kind: 'kit' });
        await s.run('track.addPreset', { name: 'Oud, model', as: 'Oud', kind: 'patch' });
        await s.run('track.addPreset', { name: 'Violin section, model', as: 'Violins', kind: 'patch' });
        await s.run('track.addPreset', { name: 'Mezzo-soprano, sung', as: 'Ya leil', kind: 'patch' });
        await s.run('bus.add', { name: 'Courtyard', type: 'VERBLAB' });
        const tracks = s.world().song.tracks;
        const vox = tracks.findIndex(tr => tr.name === 'Ya leil');
        const vln = tracks.findIndex(tr => tr.name === 'Violins');
        const oud = tracks.findIndex(tr => tr.name === 'Oud');
        await s.run('section.add', { name: 'Intro', at: 0, bars: 4, blank: true });
        await s.run('section.add', { name: 'Lift', at: 1, bars: 4, blank: true });
        await s.run('section.transition', { k: 1, mode: 'TAKEOFF' });
        await s.run('track.send', { t: vln, k: 0, value: 26 });
        await s.run('track.send', { t: vox, k: 0, value: 20 });
        await s.run('cell.newNotes', { k: 0, t: oud, len: 64, open: false, notes: [{ s: 0, n: 62, l: 4, v: 105 }, { s: 4, n: 64, l: 2, v: 92 }, { s: 8, n: 65, l: 4, v: 98 }, { s: 12, n: 62, l: 4, v: 100 }] });
        await s.run('cell.newNotes', { k: 1, t: vln, len: 64, open: false, notes: [{ s: 0, n: 74, l: 8, v: 96 }, { s: 8, n: 72, l: 8, v: 90 }] });
        await s.run('cell.newNotes', { k: 1, t: vox, len: 64, open: false, notes: [{ s: 0, n: 69, l: 4, v: 92, w: 'ya' }, { s: 4, n: 67, l: 4, v: 88, w: 'lay' }, { s: 8, n: 65, l: 8, v: 94, w: 'lee' }] });
        return;
      }
      // Main creative job: D Hijaz first, then revise maqam -> D Bayati + revise oud melody & transition
      await s.run('song.name', { value: 'Layali Rehearsal' });
      await s.run('song.bpm', { value: 126 });
      s.hand.press('scale.chip');
      const initCount = s.world().song.tracks.length;
      await s.run('track.addPreset', { name: 'World kit, model', as: 'Darbuka', kind: 'kit' });
      await s.run('track.addPreset', { name: 'Boom sub bass', as: 'Sub', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Oud, model', as: 'Oud', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Qanun, model', as: 'Qanun', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Ney, model', as: 'Ney', kind: 'patch' });
      for (let i = 0; i < initCount; i++) await s.run('track.remove', { t: 0 });
      await s.run('section.add', { name: 'Balcony', at: 0, bars: 4, blank: true });
      await s.run('section.add', { name: 'Call', at: 1, bars: 4, blank: true });
      await s.run('section.add', { name: 'Closer', at: 2, bars: 4, blank: true });
      await s.run('section.add', { name: 'Drop', at: 3, bars: 4, blank: true });
      s.hand.press('bus.reverb');
      s.hand.press('bus.delay');
      await s.run('track.pan', { t: 2, value: -12 });
      await s.run('track.pan', { t: 3, value: 22 });
      await s.run('track.send', { t: 2, k: 0, value: 14 });
      await s.run('track.send', { t: 4, k: 0, value: 20 });
      await s.run('track.send', { t: 4, k: 1, value: 8 });
      await s.run('insert.makeRoom', { t: 1, key: 0, keyPad: 0 });
      await s.run('cell.newNotes', {
        k: 0, t: 0, len: 64, open: false,
        notes: [0, 4, 8, 12, 16, 20, 24, 28].map((step, i) => ({ s: step, n: i % 2 ? 1 : 0, l: 1, v: i % 2 ? 96 : 116 })),
      });
      await s.run('cell.newNotes', {
        k: 3, t: 1, len: 64, open: false,
        notes: [{ s: 0, n: 38, l: 6, v: 112 }, { s: 8, n: 38, l: 6, v: 108 }, { s: 16, n: 38, l: 6, v: 112 }, { s: 24, n: 45, l: 6, v: 102 }],
      });
      await s.run('cell.newNotes', {
        k: 0, t: 2, len: 64, open: false,
        notes: [{ s: 0, n: 62, l: 3, v: 112 }, { s: 4, n: 66, l: 3, v: 106 }, { s: 8, n: 67, l: 4, v: 110 }, { s: 12, n: 63, l: 4, v: 92 }],
      });
      await s.run('cell.newNotes', {
        k: 3, t: 3, len: 64, open: false,
        notes: [{ s: 0, n: 74, l: 2, v: 102 }, { s: 4, n: 75, l: 2, v: 96 }, { s: 8, n: 79, l: 4, v: 108 }, { s: 12, n: 78, l: 4, v: 95 }],
      });
      // Change mind #1: switch from D Hijaz to D Bayati microtonal maqam
      await s.run('scale.write', { text: 'D Bayati' });
      // Change mind #2: revise oud refrain & add DROPIFY transition into the drop
      await s.run('cell.newNotes', {
        k: 0, t: 2, len: 64, open: false,
        notes: [{ s: 0, n: 62, l: 3, v: 110 }, { s: 3, n: 64, l: 2, v: 94 }, { s: 6, n: 65, l: 3, v: 108 }, { s: 10, n: 67, l: 4, v: 115 }, { s: 14, n: 65, l: 2, v: 90 }],
      });
      await s.run('cell.newNotes', {
        k: 3, t: 4, len: 64, open: false,
        notes: [{ s: 0, n: 69, l: 4, v: 98 }, { s: 4, n: 67, l: 4, v: 92 }, { s: 8, n: 65, l: 4, v: 95 }, { s: 12, n: 62, l: 4, v: 102 }],
      });
      await s.run('section.transition', { k: 2, mode: 'DROPIFY' });
    },
  },
  {
    name: 'arranger',
    async play(task, s) {
      if (task.name === 'arabic-pop-strings-courtyard') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Explorer/arranger discovers via help.find & hits realistic refusals (e.g., sidechain before drum track)
      s.help.find('sidechain duck');
      await s.run('insert.makeRoom', { t: 0 }); // Refused: cannot duck track against itself / missing kick
      await s.run('song.bpm', { value: 126 });
      await s.run('scale.write', { text: 'D Hijaz' });
      await s.run('track.addPreset', { name: 'World kit, model', as: 'Darbuka', kind: 'kit' });
      await s.run('track.addPreset', { name: 'Boom sub bass', as: 'Sub', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Oud, model', as: 'Oud', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Qanun, model', as: 'Qanun', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Ney, model', as: 'Ney', kind: 'patch' });
      await s.run('section.add', { name: 'Balcony', at: 0, bars: 4, blank: true });
      await s.run('section.add', { name: 'Call', at: 1, bars: 4, blank: true });
      await s.run('section.add', { name: 'Closer', at: 2, bars: 4, blank: true });
      await s.run('section.add', { name: 'Drop', at: 3, bars: 4, blank: true });
      await s.run('bus.add', { name: 'Courtyard', type: 'VERBLAB' });
      await s.run('bus.add', { name: 'After dark', type: 'DELAYLAB' });
      const subIdx = s.world().song.tracks.findIndex(tr => tr.name === 'Sub');
      const drumIdx = s.world().song.tracks.findIndex(tr => tr.name === 'Darbuka');
      const oudIdx = s.world().song.tracks.findIndex(tr => tr.name === 'Oud');
      const qanunIdx = s.world().song.tracks.findIndex(tr => tr.name === 'Qanun');
      await s.run('insert.makeRoom', { t: subIdx, key: drumIdx, keyPad: 0 });
      await s.run('cell.newNotes', { k: 0, t: drumIdx, len: 64, open: false, notes: [0, 4, 8, 12].map(x => ({ s: x, n: 0, l: 1, v: 110 })) });
      await s.run('cell.newNotes', { k: 3, t: subIdx, len: 64, open: false, notes: [0, 8, 16, 24].map(x => ({ s: x, n: 38, l: 6, v: 110 })) });
      await s.run('cell.newNotes', { k: 0, t: oudIdx, len: 64, open: false, notes: [0, 4, 8, 12].map((x, i) => ({ s: x, n: [62, 66, 67, 63][i] ?? 62, l: 3, v: 100 })) });
      await s.run('cell.newNotes', { k: 3, t: qanunIdx, len: 64, open: false, notes: [0, 4, 8, 12].map((x, i) => ({ s: x, n: [74, 75, 79, 78][i] ?? 74, l: 3, v: 98 })) });
      // Change mind twice: D Bayati + revise oud & DROPIFY
      await s.run('scale.write', { text: 'D Bayati' });
      await s.run('cell.newNotes', { k: 0, t: oudIdx, len: 64, open: false, notes: [0, 4, 8, 12, 16, 20, 24, 28].map((x, i) => ({ s: x, n: [62, 64, 65, 67, 65, 64, 62, 60][i] ?? 62, l: 2, v: 102 })) });
      await s.run('section.transition', { k: 2, mode: 'DROPIFY' });
    },
  },
];

runCreativeRehearsal({
  id: 'arabic-pop',
  title: 'Arabic Pop Song (D Hijaz -> D Bayati)',
  sheetFilter: /^(song|scale|track|section|bus|insert|cell)\./,
  setup,
  tasks,
  players,
});
