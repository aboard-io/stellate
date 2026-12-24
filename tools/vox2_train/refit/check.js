// the lines the voices are checked with, said and sung: jobs.mjs check
export default [
  {
    id: 'r5-bdl-clarity', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 1, mode: 'say',
    lyric: 'for the twentieth time that evening the two men shook hands.',
    patWords: ['for','the','twen-','ti-','eth','time','that','eve-','ning','the','two','men','shook','hands.'],
    question: 'Round 5 (v4 Male): Is every word smooth and natural?',
    params: { rate: 100, diction: 88, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-slt-clarity', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 3, mode: 'say',
    lyric: 'welcome to the stellate eighty eight synthesizer.',
    patWords: ['wel-','come','to','the','stel-','late','eigh-','ty','eight','syn-','the-','si-','zer.'],
    question: 'Round 5 (v4 Female): Is the female voice clear and warm?',
    params: { rate: 100, diction: 88, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-stops', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 0, mode: 'say',
    lyric: 'peter picked a pack of crisp black peppers.',
    patWords: ['pe-','ter','picked','a','pack','of','crisp','black','pep-','pers.'],
    question: 'Round 5 (v4 Deep Male): Are P, T, and K crisp without clipping?',
    params: { rate: 100, diction: 90, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-sibilants', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 2, mode: 'say',
    lyric: 'she sells fresh shining seashells softly.',
    patWords: ['she','sells','fresh','shi-','ning','sea-','shells','soft-','ly.'],
    question: 'Round 5 (v4 Alto Female): Are S and SH natural (not hissy)?',
    params: { rate: 100, diction: 88, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-sing', engine: 4, engineName: 'VOX-ML v4', style: 1, voiceType: 1, mode: 'word',
    lyric: 'dance dance lose your mind leave the world behind',
    notes: [
      { d: 0.36, k: 57 }, { d: 0.36, k: 60 }, { d: 0.32, k: 62 }, { d: 0.24, k: 64 },
      { d: 0.56, k: 62 }, { d: 0.28, k: 60 }, { d: 0.20, k: 57 }, { d: 0.36, k: 60 },
      { d: 0.24, k: 55 }, { d: 0.64, k: 57 },
    ],
    question: 'Round 5 (v4): Does the sung VOX-ML melody sound good?',
    params: { rate: 100, diction: 72, cons: 95, breath: 0, glide: 30, vib: 40, attack: 8, release: 140 },
  },
];
