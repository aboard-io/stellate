import { song, arrange } from '../../kits/composition-kit/index.mjs';
import { voice } from '../voices.mjs';
export const initial = {
  bpm: 116,
  reply: 'echo',
  notes: [0, 3, 6, 10, 16, 21, 26, 32, 35, 38, 48, 54, 60].map((s, i) => ({
    s,
    n: 60 + [0, 3, 7, 5, 2, 10, 7][i % 7],
    l: 3,
    v: 95,
  })),
};
export function project(s) {
  const answer = s.notes.map((n) => ({
    ...n,
    n: s.reply === 'mirror' ? 126 - n.n : n.n,
    s: s.reply === 'reverse' ? 64 - n.s - n.l : n.s,
  }));
  const reply = arrange([
    { steps: 64, notes: [] },
    { steps: 64, notes: answer, transpose: 5 },
  ]);
  return song(
    'Trading Fours',
    [voice('Struck string, built', s.notes, 128), voice('Reed pipe, built', reply.notes, 128)],
    s.bpm,
  );
}
export function panel(s, ui) {
  return [
    ui.choices('reply', 'Answer a fourth up', [
      ['echo', 'Echo'],
      ['mirror', 'Invert'],
      ['reverse', 'Reverse'],
    ]),
    ui.action('Record four bars', { id: 'record' }, { symbol: 'record', variant: 'danger' }),
    ui.h(
      'p',
      null,
      'Wait for four clicks. Play the piano, your computer keys or MIDI. The reply starts at bar five.',
    ),
  ];
}
export const choices = { reply: ['echo', 'mirror', 'reverse'] };
