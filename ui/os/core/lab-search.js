// Search terms are indexed by the lab's part selector. An empty string leaves
// a position available to the panel without offering it in search.
(function (/** @type {S88Model} */ M) {
'use strict';
/** @type {Record<string, string[]>} */
const terms = {
  BEATLAB: ['SLICE','CHOPPER|REPEAT','TRANCE GATE','','GRANULAR|GRAIN','','','','SPONSOR DUCK'],
  PITCHLAB: ['PITCH FIX|AUTO-TALENT','HARMONIZER|HARMONY','PITCH SHIFT','FORMANT SHIFT',
    'RESONATOR|EIGHT STRINGS|PLUCKED STRING|STIFF STRING|THREE COMBS','VOCODER|BANK VOCODER',
    'BAND SHUFFLE|CHAOS VOCODER|ESCALATOR','SPECTRAL MORPH','WHISPER/ROBOT'],
  MODLAB: ['ENSEMBLE|SPACE|CHORUS|DIMENSION', 'DOUBLER', 'FLANGER', 'PHASER', 'TREMOLO',
    'AUTOPAN', 'ROTARY', 'RING MOD', 'FREQ SHIFT', 'WIDER', 'ORBIT'],
  VERBLAB: ['ROOM','PLATE','HALL','GATED','SHIMMER','REVERSE','SPRING','SHOEBOX','HALL 16','TANK','CONVOLVER'],
  LIMITLAB: ['NOISE GATE', 'COMPRESSOR|MULTIBAND', 'TRANSIENT', 'DE-ESSER', 'LIMITER', 'PUMP'],
  FUZZLAB: ['DRIVE','TAPE','','','','','','','','CRUSHER','','','','','',
    'FUZZ','AMP','','EXCITER','','DIODE CLIP','','','LO-FI','','','','VINYL|VHS'],
  DELAYLAB: ['ECHO|FIR ECHO','TAPE ECHO','BBD','PING-PONG|PING-PONG II','MAIL ECHO','CLOUD',
    'GRAIN DELAY|GRANULAR DELAY|GRAIN TAP'],
  FILTERLAB: ['FILTER|MULTIMODE','WAH','FORMANT'],
  FREQLAB: ['SURGICAL EQ']
};
// An exact search opens the named part. Merely browsing shows each lab once.
M.labTerms = type => terms[type]?.join('|') || '';
M.labIndex = (type,query) => {
  const key = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]/g,'');
  return terms[type]?.findIndex(names =>
    names.split('|').some(n => n && key(n) === key(query))) ?? -1;
};
M.labPart = (type,i) => {
  const p = M.insert({type}).p;
  if (type === 'BEATLAB') {
    p[4]=25;
    p[9]=(i+1)*100/12;
    if(i===2) p[12]=72;
  }
  if (type === 'PITCHLAB') {
    p[9]=(i+1)*100/9;
    if(i===1 || i===2) p[10]=i===1?66.667:79.167;
    if(i===3) p[3]=68;
  }
  if (type === 'VERBLAB') p[4] = i * 100/11;
  if (type === 'MODLAB') { p[9] = (i+1)*100/12; p[16] = i ? 0 : 100; }
  if (type === 'DELAYLAB') {
    // Grain is a playback mode on tap A. The other searches select a color.
    if (i === 6) p[9] = 100/3;
    else p[5] = (i+1)*100/6;
  }
  if (type === 'LIMITLAB') {
    p[9] = i === 4 ? 0 : (i+1)*100/7;
    if (i === 4) p[150] = 100;
  }
  if (type === 'FUZZLAB') p[9] = (i+1)*100/28;
  if (type === 'FILTERLAB') {
    const mode = [1,3,17][i];
    if (mode !== undefined) p[9] = mode*100/57;
    p[16] = 0;
    if (i === 1) p[3] = 85;
  }
  return p;
};
})(window.S88);
