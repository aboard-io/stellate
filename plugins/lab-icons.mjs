// SPDX-License-Identifier: MIT
// The signal in each Lab, in its catalog color.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
/** @type {Record<string,string>} */
const paths = {
  FUZZLAB:'M14 50 Q18 50 19 29 H46 L54 71 H81 Q82 50 86 50',
  FILTERLAB:'M14 42 H38 Q46 42 50 30 T62 40 L86 74',
  LIMITLAB:'M16 76 L58 34 H84 M17 34 H27 M38 34 H46',
  FREQLAB:'M14 40 H30 C47 40 40 73 50 73 S53 40 70 40 H86',
  DELAYLAB:'M20 21 V79 M40 30 V70 M60 38 V62 M80 44 V56',
  VERBLAB:'M16 50 L21 21 L29 79 L37 28 L45 69 L53 36 L61 61 L69 42 L77 55 L84 48',
  MODLAB:'M14 50 Q32 8 50 50 T86 50 M14 50 Q32 92 50 50 T86 50',
  PITCHLAB:'M16 70 H38 V50 H60 V30 H84',
  BEATLAB:'M16 66 V35 H28 V66 H48 V35 H60 V66 H72 V35 H84',
  LOOPLAB:'M71 31 A28 28 0 1 0 77 57 M54 31 H71 V14 M42 50 A8 8 0 1 0 58 50 A8 8 0 1 0 42 50'
};
for (const {id,insert,accent} of JSON.parse(fs.readFileSync(new URL('catalog.json',import.meta.url),'utf8')).plugins) {
  if (!insert) continue;
  const input = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">
  <rect x="9" y="11" width="82" height="82" rx="18" fill="#15232c" opacity=".2"/>
  <rect x="9" y="9" width="82" height="82" rx="18" fill="${accent}"/>
  <g fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round">
  <path d="M19 50 H81 M50 19 V81" stroke-width=".6" stroke-dasharray="1 3" opacity=".6"/>
  <path transform="translate(7 7) scale(.86)" d="${paths[insert]}" stroke-width="5"/></g></svg>`;
  execFileSync('rsvg-convert',['-o', 'plugins/icons/'+id+'.png'],{input});
}
