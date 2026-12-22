// STELLATE 88 — STELLATE RACK (Eurorack / Semi-Modular DSP & Pure State Engine)
// Defines module specs (S88-MASTER, DRUM-88, POLY-SUB 88, MONO-32, ACID BOX, BOOM BOX),
// factory patch rigs, typed patchbay rules, polyrhythm/Just-Intonation math,
// cross-module tick evaluation, and a real Web Audio synthesis engine.
// Pure helpers are 100% unit-testable in Node without DOM or AudioContext.
(function (root) {
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CABLE_COLORS = ['#E52521', '#1D5BFF', '#FFB800', '#00A859', '#00C2FF', '#F07C00', '#A855F7', '#F4F1EA'];
const JUST_MAJ_RATIOS = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8];
const JUST_MIN_RATIOS = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8];
const EIGHT_ET_STEPS = 8;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function midiToHz(m) { return 440 * Math.pow(2, (Number(m) - 69) / 12); }
function midiName(m) {
  const n = Math.round(Number(m) || 60);
  return NOTE_NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
}

// ============================================================================
// MODULE SPECIFICATIONS (6 distinct industrial colorways & typed patchbays)
// ============================================================================
const MODULE_SPECS = {
  master: {
    type: 'master',
    title: 'S88-MASTER',
    subtitle: 'CLOCK · MIXER · FX · SCOPE',
    tag: 'SYS',
    removable: false,
    colorway: { bg: '#F5F2E8', panel: '#EAE5D6', ink: '#111111', accent: '#E52521', accent2: '#1D5BFF', rail: '#24262B' },
    params: [
      { id: 'masterVol', label: 'OUT', min: 0, max: 100, step: 1, def: 82, unit: '%' },
      { id: 'delayTime', label: 'DLY TIME', min: 80, max: 750, step: 5, def: 310, unit: 'ms' },
      { id: 'delayFb', label: 'DLY FB', min: 0, max: 85, step: 1, def: 38, unit: '%' },
      { id: 'delayMix', label: 'DLY WET', min: 0, max: 100, step: 1, def: 28, unit: '%' },
      { id: 'reverbMix', label: 'REV WET', min: 0, max: 100, step: 1, def: 24, unit: '%' },
      { id: 'lfoRate', label: 'LFO HZ', min: 0.05, max: 12, step: 0.05, def: 1.2, unit: 'Hz' },
      { id: 'ch1', label: 'CH 1', min: 0, max: 100, step: 1, def: 84, unit: '%' },
      { id: 'ch2', label: 'CH 2', min: 0, max: 100, step: 1, def: 78, unit: '%' },
      { id: 'ch3', label: 'CH 3', min: 0, max: 100, step: 1, def: 80, unit: '%' },
      { id: 'ch4', label: 'CH 4', min: 0, max: 100, step: 1, def: 76, unit: '%' },
    ],
    jacks: [
      { id: 'clk_out', label: 'CLK OUT', dir: 'out', sig: 'trig' },
      { id: 'div2_out', label: 'DIV /2', dir: 'out', sig: 'trig' },
      { id: 'div4_out', label: 'DIV /4', dir: 'out', sig: 'trig' },
      { id: 'lfo_out', label: 'LFO OUT', dir: 'out', sig: 'cv' },
      { id: 'noise_out', label: 'NOISE OUT', dir: 'out', sig: 'audio' },
      { id: 'mix_in_1', label: 'MIX IN 1', dir: 'in', sig: 'audio' },
      { id: 'mix_in_2', label: 'MIX IN 2', dir: 'in', sig: 'audio' },
      { id: 'mix_in_3', label: 'MIX IN 3', dir: 'in', sig: 'audio' },
      { id: 'mix_in_4', label: 'MIX IN 4', dir: 'in', sig: 'audio' },
    ],
  },

  dfam: {
    type: 'dfam',
    title: 'DRUM-88',
    subtitle: 'ANALOG PERCUSSION SYNTH',
    tag: 'PERC',
    removable: true,
    colorway: { bg: '#1A1C20', panel: '#25282F', ink: '#F4F1EA', accent: '#E52521', accent2: '#FFB800', rail: '#111214' },
    params: [
      { id: 'vco1Freq', label: 'VCO 1', min: 32, max: 640, step: 1, def: 96, unit: 'Hz' },
      { id: 'vco1Eg', label: 'V1 EG', min: -100, max: 100, step: 1, def: 58, unit: '%' },
      { id: 'vco1Wave', label: 'V1 WV', min: 0, max: 1, step: 1, def: 0, fmt: 'tri_sqr' },
      { id: 'vco2Freq', label: 'VCO 2', min: 40, max: 960, step: 1, def: 184, unit: 'Hz' },
      { id: 'vco2Eg', label: 'V2 EG', min: -100, max: 100, step: 1, def: 32, unit: '%' },
      { id: 'vco2Wave', label: 'V2 WV', min: 0, max: 1, step: 1, def: 1, fmt: 'tri_sqr' },
      { id: 'fmAmt', label: 'FM 1→2', min: 0, max: 100, step: 1, def: 28, unit: '%' },
      { id: 'noiseLvl', label: 'NOISE', min: 0, max: 100, step: 1, def: 42, unit: '%' },
      { id: 'vcoDecay', label: 'VCO DEC', min: 15, max: 600, step: 5, def: 95, unit: 'ms' },
      { id: 'vcfDecay', label: 'VCF DEC', min: 20, max: 900, step: 5, def: 190, unit: 'ms' },
      { id: 'vcaDecay', label: 'VCA DEC', min: 20, max: 1200, step: 5, def: 220, unit: 'ms' },
      { id: 'vcaFast', label: 'VCA SPD', min: 0, max: 1, step: 1, def: 1, fmt: 'fast_slow' },
      { id: 'cutoff', label: 'CUTOFF', min: 60, max: 9500, step: 10, def: 1150, unit: 'Hz' },
      { id: 'res', label: 'RES', min: 0, max: 100, step: 1, def: 44, unit: '%' },
      { id: 'vcfEg', label: 'VCF EG', min: -100, max: 100, step: 1, def: 64, unit: '%' },
      { id: 'vcfMode', label: 'VCF', min: 0, max: 1, step: 1, def: 0, fmt: 'lp_hp' },
      { id: 'noiseMod', label: 'N→VCF', min: 0, max: 100, step: 1, def: 16, unit: '%' },
      { id: 'level', label: 'LEVEL', min: 0, max: 100, step: 1, def: 86, unit: '%' },
    ],
    // 22-jack Eurorack patchbay
    jacks: [
      { id: 'trigger_in', label: 'TRIGGER', dir: 'in', sig: 'trig' },
      { id: 'vca_cv', label: 'VCA CV', dir: 'in', sig: 'cv' },
      { id: 'vel_in', label: 'VELOCITY', dir: 'in', sig: 'cv' },
      { id: 'vca_dec_in', label: 'VCA DECAY', dir: 'in', sig: 'cv' },
      { id: 'ext_audio', label: 'EXT AUDIO', dir: 'in', sig: 'audio' },
      { id: 'vcf_mod_in', label: 'VCF MOD', dir: 'in', sig: 'cv' },
      { id: 'vcf_dec_in', label: 'VCF DECAY', dir: 'in', sig: 'cv' },
      { id: 'adv_clock', label: 'ADV/CLOCK', dir: 'in', sig: 'trig' },
      { id: 'vco1_cv', label: 'VCO 1 CV', dir: 'in', sig: 'cv' },
      { id: 'fm_in', label: 'VCO 1→2 FM', dir: 'in', sig: 'cv' },
      { id: 'vco2_cv', label: 'VCO 2 CV', dir: 'in', sig: 'cv' },
      { id: 'pitch_in', label: 'PITCH', dir: 'in', sig: 'cv' },
      { id: 'vca_eg_out', label: 'VCA EG', dir: 'out', sig: 'cv' },
      { id: 'vcf_eg_out', label: 'VCF EG', dir: 'out', sig: 'cv' },
      { id: 'vco_eg_out', label: 'VCO EG', dir: 'out', sig: 'cv' },
      { id: 'vco1_out', label: 'VCO 1', dir: 'out', sig: 'audio' },
      { id: 'vco2_out', label: 'VCO 2', dir: 'out', sig: 'audio' },
      { id: 'noise_out', label: 'NOISE', dir: 'out', sig: 'audio' },
      { id: 'pitch_out', label: 'PITCH OUT', dir: 'out', sig: 'cv' },
      { id: 'vel_out', label: 'VEL OUT', dir: 'out', sig: 'cv' },
      { id: 'trig_out', label: 'TRIG OUT', dir: 'out', sig: 'trig' },
      { id: 'audio_out', label: 'AUDIO OUT', dir: 'out', sig: 'audio' },
    ],
  },

  subh: {
    type: 'subh',
    title: 'POLY-SUB 88',
    subtitle: 'SUBHARMONIC POLYRHYTHM SYNTH',
    tag: 'SUB',
    removable: true,
    colorway: { bg: '#0F213D', panel: '#183159', ink: '#F0F6FC', accent: '#00C2FF', accent2: '#FFB800', rail: '#081221' },
    params: [
      { id: 'vco1Freq', label: 'VCO 1', min: 65, max: 520, step: 1, def: 130.8, unit: 'Hz' },
      { id: 'sub1a', label: 'SUB 1A ÷', min: 1, max: 16, step: 1, def: 2, unit: '' },
      { id: 'sub1b', label: 'SUB 1B ÷', min: 1, max: 16, step: 1, def: 3, unit: '' },
      { id: 'vco2Freq', label: 'VCO 2', min: 65, max: 520, step: 1, def: 196, unit: 'Hz' },
      { id: 'sub2a', label: 'SUB 2A ÷', min: 1, max: 16, step: 1, def: 4, unit: '' },
      { id: 'sub2b', label: 'SUB 2B ÷', min: 1, max: 16, step: 1, def: 5, unit: '' },
      { id: 'quant', label: 'QUANT', min: 0, max: 4, step: 1, def: 2, fmt: 'quant' },
      { id: 'r1', label: 'R1 ÷', min: 1, max: 16, step: 1, def: 3, unit: '' },
      { id: 'r2', label: 'R2 ÷', min: 1, max: 16, step: 1, def: 4, unit: '' },
      { id: 'r3', label: 'R3 ÷', min: 1, max: 16, step: 1, def: 5, unit: '' },
      { id: 'r4', label: 'R4 ÷', min: 1, max: 16, step: 1, def: 7, unit: '' },
      { id: 'cutoff', label: 'CUTOFF', min: 90, max: 7500, step: 10, def: 1650, unit: 'Hz' },
      { id: 'res', label: 'RES', min: 0, max: 100, step: 1, def: 36, unit: '%' },
      { id: 'vcfEg', label: 'VCF EG', min: 0, max: 100, step: 1, def: 52, unit: '%' },
      { id: 'vcfAtk', label: 'F ATK', min: 5, max: 600, step: 5, def: 18, unit: 'ms' },
      { id: 'vcfDec', label: 'F DEC', min: 30, max: 1500, step: 10, def: 420, unit: 'ms' },
      { id: 'vcaAtk', label: 'A ATK', min: 5, max: 600, step: 5, def: 12, unit: 'ms' },
      { id: 'vcaDec', label: 'A DEC', min: 40, max: 1800, step: 10, def: 520, unit: 'ms' },
      { id: 'level', label: 'LEVEL', min: 0, max: 100, step: 1, def: 82, unit: '%' },
    ],
    // 24-jack Eurorack patchbay
    jacks: [
      { id: 'vco1_in', label: 'VCO 1', dir: 'in', sig: 'cv' },
      { id: 'sub1a_in', label: 'SUB 1A', dir: 'in', sig: 'cv' },
      { id: 'sub1b_in', label: 'SUB 1B', dir: 'in', sig: 'cv' },
      { id: 'vco2_in', label: 'VCO 2', dir: 'in', sig: 'cv' },
      { id: 'sub2a_in', label: 'SUB 2A', dir: 'in', sig: 'cv' },
      { id: 'sub2b_in', label: 'SUB 2B', dir: 'in', sig: 'cv' },
      { id: 'vcf_in', label: 'CUTOFF', dir: 'in', sig: 'cv' },
      { id: 'pwm_in', label: 'PWM', dir: 'in', sig: 'cv' },
      { id: 'clock_in', label: 'CLOCK IN', dir: 'in', sig: 'trig' },
      { id: 'trig_in', label: 'TRIGGER', dir: 'in', sig: 'trig' },
      { id: 'vca_cv', label: 'VCA CV', dir: 'in', sig: 'cv' },
      { id: 'r1_in', label: 'R1 RESET', dir: 'in', sig: 'trig' },
      { id: 'seq1_out', label: 'SEQ 1', dir: 'out', sig: 'cv' },
      { id: 'seq2_out', label: 'SEQ 2', dir: 'out', sig: 'cv' },
      { id: 'seq1_clk_out', label: 'S1 CLK', dir: 'out', sig: 'trig' },
      { id: 'seq2_clk_out', label: 'S2 CLK', dir: 'out', sig: 'trig' },
      { id: 'clock_out', label: 'CLOCK OUT', dir: 'out', sig: 'trig' },
      { id: 'r1_out', label: 'R1 OUT', dir: 'out', sig: 'trig' },
      { id: 'r2_out', label: 'R2 OUT', dir: 'out', sig: 'trig' },
      { id: 'vco1_out', label: 'VCO 1 OUT', dir: 'out', sig: 'audio' },
      { id: 'vco2_out', label: 'VCO 2 OUT', dir: 'out', sig: 'audio' },
      { id: 'vcf_eg_out', label: 'VCF EG', dir: 'out', sig: 'cv' },
      { id: 'vca_eg_out', label: 'VCA EG', dir: 'out', sig: 'cv' },
      { id: 'audio_out', label: 'AUDIO OUT', dir: 'out', sig: 'audio' },
    ],
  },

  m32: {
    type: 'm32',
    title: 'MONO-32',
    subtitle: 'ANALOG MONOSYNTH + SEQUENCER',
    tag: 'LEAD',
    removable: true,
    colorway: { bg: '#25211D', panel: '#332D27', ink: '#F5EFE6', accent: '#F07C00', accent2: '#00A859', rail: '#161310' },
    params: [
      { id: 'oct', label: 'OCT', min: 1, max: 5, step: 1, def: 2, unit: '' },
      { id: 'tune', label: 'TUNE', min: -12, max: 12, step: 1, def: 0, unit: 'st' },
      { id: 'pw', label: 'PW', min: 10, max: 90, step: 1, def: 50, unit: '%' },
      { id: 'wave', label: 'WAVE', min: 0, max: 1, step: 1, def: 0, fmt: 'saw_pls' },
      { id: 'glide', label: 'GLIDE', min: 0, max: 350, step: 5, def: 35, unit: 'ms' },
      { id: 'mix', label: 'MIX', min: 0, max: 100, step: 1, def: 85, unit: '%' },
      { id: 'cutoff', label: 'CUTOFF', min: 60, max: 9000, step: 10, def: 1320, unit: 'Hz' },
      { id: 'res', label: 'RES', min: 0, max: 100, step: 1, def: 56, unit: '%' },
      { id: 'vcfMode', label: 'VCF', min: 0, max: 1, step: 1, def: 0, fmt: 'lp_hp' },
      { id: 'modAmt', label: 'MOD AMT', min: -100, max: 100, step: 1, def: 62, unit: '%' },
      { id: 'modSrc', label: 'MOD SRC', min: 0, max: 1, step: 1, def: 0, fmt: 'eg_lfo' },
      { id: 'lfoRate', label: 'LFO HZ', min: 0.1, max: 18, step: 0.1, def: 3.4, unit: 'Hz' },
      { id: 'lfoWave', label: 'LFO WV', min: 0, max: 1, step: 1, def: 0, fmt: 'tri_sqr' },
      { id: 'attack', label: 'ATK', min: 2, max: 800, step: 2, def: 8, unit: 'ms' },
      { id: 'decay', label: 'DEC', min: 25, max: 1800, step: 5, def: 260, unit: 'ms' },
      { id: 'sustain', label: 'SUS', min: 0, max: 100, step: 1, def: 25, unit: '%' },
      { id: 'vcaMode', label: 'VCA', min: 0, max: 1, step: 1, def: 0, fmt: 'eg_on' },
      { id: 'level', label: 'LEVEL', min: 0, max: 100, step: 1, def: 84, unit: '%' },
    ],
    // 26-jack Eurorack patchbay
    jacks: [
      { id: 'ext_audio', label: 'EXT AUDIO', dir: 'in', sig: 'audio' },
      { id: 'mix_cv', label: 'MIX CV', dir: 'in', sig: 'cv' },
      { id: 'vca_cv', label: 'VCA CV', dir: 'in', sig: 'cv' },
      { id: 'vcf_cut_in', label: 'VCF CUT', dir: 'in', sig: 'cv' },
      { id: 'vcf_res_in', label: 'VCF RES', dir: 'in', sig: 'cv' },
      { id: 'vco_lin_fm', label: 'LIN FM', dir: 'in', sig: 'cv' },
      { id: 'vco_1voct', label: 'VCO 1V/O', dir: 'in', sig: 'cv' },
      { id: 'vco_mod', label: 'VCO MOD', dir: 'in', sig: 'cv' },
      { id: 'lfo_rate_in', label: 'LFO RATE', dir: 'in', sig: 'cv' },
      { id: 'tempo_in', label: 'TEMPO', dir: 'in', sig: 'trig' },
      { id: 'gate_in', label: 'GATE IN', dir: 'in', sig: 'trig' },
      { id: 'reset_in', label: 'RESET', dir: 'in', sig: 'trig' },
      { id: 'assign_in', label: 'HOLD', dir: 'in', sig: 'trig' },
      { id: 'audio_out', label: 'VCA OUT', dir: 'out', sig: 'audio' },
      { id: 'vco_saw_out', label: 'VCO SAW', dir: 'out', sig: 'audio' },
      { id: 'vco_pls_out', label: 'VCO PLS', dir: 'out', sig: 'audio' },
      { id: 'noise_out', label: 'NOISE', dir: 'out', sig: 'audio' },
      { id: 'eg_out', label: 'EG OUT', dir: 'out', sig: 'cv' },
      { id: 'kb_out', label: 'KB OUT', dir: 'out', sig: 'cv' },
      { id: 'gate_out', label: 'GATE OUT', dir: 'out', sig: 'trig' },
      { id: 'lfo_tri_out', label: 'LFO TRI', dir: 'out', sig: 'cv' },
      { id: 'lfo_sqr_out', label: 'LFO SQR', dir: 'out', sig: 'cv' },
      { id: 'assign_out', label: 'ASSIGN', dir: 'out', sig: 'cv' },
      { id: 'accent_out', label: 'ACCENT', dir: 'out', sig: 'trig' },
      { id: 'clk_out', label: 'CLK OUT', dir: 'out', sig: 'trig' },
      { id: 'vcf_out', label: 'VCF OUT', dir: 'out', sig: 'audio' },
    ],
  },

  acid303: {
    type: 'acid303',
    title: 'ACID BOX',
    subtitle: 'PATCHABLE BASS LINE',
    tag: '303',
    removable: true,
    colorway: { bg: '#E0E3E8', panel: '#CDD2DA', ink: '#111111', accent: '#1D5BFF', accent2: '#FFB800', rail: '#474E5A' },
    params: [
      { id: 'wave', label: 'WAVE', min: 0, max: 1, step: 1, def: 0, fmt: 'saw_sqr' },
      { id: 'tune', label: 'TUNE', min: -12, max: 12, step: 1, def: 0, unit: 'st' },
      { id: 'cutoff', label: 'CUTOFF', min: 80, max: 6500, step: 10, def: 620, unit: 'Hz' },
      { id: 'res', label: 'RES', min: 0, max: 100, step: 1, def: 78, unit: '%' },
      { id: 'envMod', label: 'ENV MOD', min: 0, max: 100, step: 1, def: 74, unit: '%' },
      { id: 'decay', label: 'DECAY', min: 40, max: 1400, step: 10, def: 320, unit: 'ms' },
      { id: 'accent', label: 'ACCENT', min: 0, max: 100, step: 1, def: 66, unit: '%' },
      { id: 'drive', label: 'DRIVE', min: 0, max: 100, step: 1, def: 32, unit: '%' },
      { id: 'level', label: 'LEVEL', min: 0, max: 100, step: 1, def: 86, unit: '%' },
    ],
    jacks: [
      { id: 'cv_in', label: 'CV IN', dir: 'in', sig: 'cv' },
      { id: 'gate_in', label: 'GATE IN', dir: 'in', sig: 'trig' },
      { id: 'accent_in', label: 'ACCENT IN', dir: 'in', sig: 'trig' },
      { id: 'cut_in', label: 'CUT CV', dir: 'in', sig: 'cv' },
      { id: 'clk_in', label: 'CLK IN', dir: 'in', sig: 'trig' },
      { id: 'cv_out', label: 'CV OUT', dir: 'out', sig: 'cv' },
      { id: 'gate_out', label: 'GATE OUT', dir: 'out', sig: 'trig' },
      { id: 'accent_out', label: 'ACC OUT', dir: 'out', sig: 'trig' },
      { id: 'env_out', label: 'ENV OUT', dir: 'out', sig: 'cv' },
      { id: 'audio_out', label: 'AUDIO OUT', dir: 'out', sig: 'audio' },
    ],
  },

  tr808: {
    type: 'tr808',
    title: 'BOOM BOX',
    subtitle: 'PATCHABLE RHYTHM COMPOSER',
    tag: '808',
    removable: true,
    colorway: { bg: '#1D1E22', panel: '#2A2C32', ink: '#F5F1E3', accent: '#E52521', accent2: '#F07C00', rail: '#0E0F11' },
    params: [
      { id: 'bdTune', label: 'BD TUNE', min: 36, max: 90, step: 1, def: 52, unit: 'Hz' },
      { id: 'bdDec', label: 'BD DEC', min: 100, max: 1400, step: 10, def: 560, unit: 'ms' },
      { id: 'sdSnappy', label: 'SD SNAP', min: 0, max: 100, step: 1, def: 64, unit: '%' },
      { id: 'hhDec', label: 'OH DEC', min: 80, max: 900, step: 10, def: 260, unit: 'ms' },
      { id: 'accent', label: 'ACCENT', min: 0, max: 100, step: 1, def: 68, unit: '%' },
      { id: 'level', label: 'LEVEL', min: 0, max: 100, step: 1, def: 88, unit: '%' },
    ],
    voices: ['BD', 'SD', 'CP', 'CH', 'OH', 'RM', 'TM', 'CB'],
    jacks: [
      { id: 'clk_in', label: 'CLK IN', dir: 'in', sig: 'trig' },
      { id: 'bd_trig', label: 'BD TRIG', dir: 'in', sig: 'trig' },
      { id: 'sd_trig', label: 'SD TRIG', dir: 'in', sig: 'trig' },
      { id: 'cp_trig', label: 'CP TRIG', dir: 'in', sig: 'trig' },
      { id: 'hh_trig', label: 'HH TRIG', dir: 'in', sig: 'trig' },
      { id: 'bd_out', label: 'BD OUT', dir: 'out', sig: 'audio' },
      { id: 'sd_out', label: 'SD OUT', dir: 'out', sig: 'audio' },
      { id: 'acc_out', label: 'ACC OUT', dir: 'out', sig: 'trig' },
      { id: 'audio_out', label: 'AUDIO OUT', dir: 'out', sig: 'audio' },
    ],
  },
};

const TR808_VOICES = ['BD', 'SD', 'CP', 'CH', 'OH', 'RM', 'TM', 'CB'];
const QUANT_LABELS = ['OFF', '12-ET', 'JUST MAJ', 'JUST MIN', '8-ET'];

function formatParam(def, val) {
  const v = Number(val);
  if (def.fmt === 'tri_sqr') return Math.round(v) ? 'SQR' : 'TRI';
  if (def.fmt === 'saw_pls') return Math.round(v) ? 'PLS' : 'SAW';
  if (def.fmt === 'saw_sqr') return Math.round(v) ? 'SQR' : 'SAW';
  if (def.fmt === 'lp_hp') return Math.round(v) ? 'HP' : 'LP';
  if (def.fmt === 'fast_slow') return Math.round(v) ? 'FAST' : 'SLOW';
  if (def.fmt === 'eg_lfo') return Math.round(v) ? 'LFO' : 'EG';
  if (def.fmt === 'eg_on') return Math.round(v) ? 'ON' : 'EG';
  if (def.fmt === 'quant') return QUANT_LABELS[clamp(Math.round(v), 0, QUANT_LABELS.length - 1)];
  if (def.step < 1) return v.toFixed(def.step < 0.1 ? 2 : 1) + (def.unit || '');
  return Math.round(v) + (def.unit || '');
}

// ============================================================================
// PURE MUSICAL MATH: Subharmonicon Quantizer & Polyrhythm Clock
// ============================================================================
function quantizeSubFreq(hz, quantMode, refHz) {
  const f = Math.max(16, Number(hz) || 130.81);
  const mode = clamp(Math.round(Number(quantMode) || 0), 0, 4);
  if (mode === 0) return f;
  if (mode === 1) {
    // 12-ET
    const m = Math.round(69 + 12 * Math.log2(f / 440));
    return midiToHz(m);
  }
  if (mode === 4) {
    // 8-ET
    const step = Math.round(EIGHT_ET_STEPS * Math.log2(f / (refHz || 130.81)));
    return (refHz || 130.81) * Math.pow(2, step / EIGHT_ET_STEPS);
  }
  // Just Intonation (major or minor relative to refHz)
  const base = Math.max(16, Number(refHz) || 130.81);
  const ratios = mode === 2 ? JUST_MAJ_RATIOS : JUST_MIN_RATIOS;
  const rel = Math.log2(f / base);
  const oct = Math.floor(rel);
  const norm = Math.pow(2, rel - oct);
  let best = 1, bestDiff = Infinity;
  for (const r of ratios) {
    const d = Math.abs(norm - r);
    if (d < bestDiff) { bestDiff = d; best = r; }
  }
  if (Math.abs(norm - 2) < bestDiff) { best = 2; }
  return base * Math.pow(2, oct) * best;
}

function stepPolyrhythm(mod, tick) {
  const p = mod.params || {};
  const divs = [
    clamp(Math.round(p.r1 || 3), 1, 16),
    clamp(Math.round(p.r2 || 4), 1, 16),
    clamp(Math.round(p.r3 || 5), 1, 16),
    clamp(Math.round(p.r4 || 7), 1, 16),
  ];
  const fired = divs.map(d => (tick % d) === 0);
  const route = mod.route || { s1: [true, false, true, false], s2: [false, true, false, true] };
  const s1Trig = fired.some((f, i) => f && route.s1 && route.s1[i]);
  const s2Trig = fired.some((f, i) => f && route.s2 && route.s2[i]);
  return { fired, s1Trig, s2Trig, divs };
}

// ============================================================================
// STATE CREATION, PRESET RIGS & PATCH CABLE HELPERS
// ============================================================================
let nextModSeq = 1;
let nextCableSeq = 1;

function defaultParamsFor(type) {
  const spec = MODULE_SPECS[type];
  const out = {};
  if (!spec) return out;
  for (const p of spec.params) out[p.id] = p.def;
  return out;
}

function createModuleState(type, idOverride) {
  const spec = MODULE_SPECS[type];
  if (!spec) throw new Error('Unknown eurorack module type: ' + type);
  const id = idOverride || (type + '_' + (nextModSeq++));
  const m = {
    id,
    type,
    title: spec.title,
    params: defaultParamsFor(type),
    mute: false,
    folded: false,
    step: -1,
    step2: -1,
  };
  if (type === 'dfam') {
    m.seq = {
      pitch: [0, 7, 12, 0, -5, 7, 14, 3],
      vel: [118, 52, 86, 40, 108, 62, 96, 48],
      on: [true, true, true, true, true, true, true, true],
    };
  } else if (type === 'subh') {
    m.seq1 = [0, 7, 4, 12];
    m.seq2 = [-12, -5, -7, 0];
    m.targets = { s1v1: true, s1s: true, s2v2: true, s2s: true };
    m.route = { s1: [true, false, true, false], s2: [false, true, false, true] };
  } else if (type === 'm32') {
    m.selStep = 0;
    m.len = 16;     // steps played (the cells past it are kept)
    m.div = 1;      // sixteenths a step
    m.dir = 'fwd';
    m.seq = [
      { n: 36, acc: true, glide: false, ratchet: 1, on: true },
      { n: 36, acc: false, glide: false, ratchet: 1, on: false },
      { n: 43, acc: false, glide: true, ratchet: 1, on: true },
      { n: 48, acc: true, glide: false, ratchet: 1, on: true },
      { n: 36, acc: false, glide: false, ratchet: 1, on: true },
      { n: 39, acc: false, glide: true, ratchet: 1, on: true },
      { n: 41, acc: true, glide: false, ratchet: 2, on: true },
      { n: 43, acc: false, glide: false, ratchet: 1, on: false },
      { n: 36, acc: true, glide: false, ratchet: 1, on: true },
      { n: 46, acc: false, glide: true, ratchet: 1, on: true },
      { n: 48, acc: false, glide: false, ratchet: 1, on: true },
      { n: 43, acc: false, glide: false, ratchet: 1, on: true },
      { n: 39, acc: true, glide: false, ratchet: 1, on: true },
      { n: 36, acc: false, glide: true, ratchet: 1, on: true },
      { n: 41, acc: false, glide: false, ratchet: 2, on: true },
      { n: 43, acc: true, glide: false, ratchet: 1, on: true },
    ];
  } else if (type === 'acid303') {
    m.selStep = 0;
    m.seq = [
      { n: 36, acc: true, slide: false, on: true },
      { n: 36, acc: false, slide: false, on: true },
      { n: 48, acc: true, slide: true, on: true },
      { n: 39, acc: false, slide: false, on: true },
      { n: 36, acc: false, slide: false, on: false },
      { n: 43, acc: true, slide: true, on: true },
      { n: 46, acc: false, slide: false, on: true },
      { n: 36, acc: false, slide: false, on: true },
      { n: 36, acc: true, slide: false, on: true },
      { n: 41, acc: false, slide: true, on: true },
      { n: 48, acc: false, slide: false, on: true },
      { n: 43, acc: true, slide: false, on: true },
      { n: 39, acc: false, slide: true, on: true },
      { n: 36, acc: false, slide: false, on: true },
      { n: 46, acc: true, slide: false, on: true },
      { n: 43, acc: false, slide: true, on: true },
    ];
  } else if (type === 'tr808') {
    m.activeVoice = 0;
    m.grid = {
      BD: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0],
      SD: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      CP: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      CH: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
      OH: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
      RM: [0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
      TM: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0],
      CB: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0],
    };
  }
  return m;
}

function findJack(rig, modId, jackId) {
  const m = rig && rig.modules && rig.modules.find(x => x.id === modId);
  if (!m) return null;
  const spec = MODULE_SPECS[m.type];
  const j = spec && spec.jacks && spec.jacks.find(x => x.id === jackId);
  return j ? { mod: m, spec, jack: j } : null;
}

function addCable(rig, fromMod, fromJack, toMod, toJack, color) {
  const a = findJack(rig, fromMod, fromJack);
  const b = findJack(rig, toMod, toJack);
  if (!a || !b) return { ok: false, error: 'Missing jack' };
  // Auto-normalize if user connected IN -> OUT
  let src = a, dst = b;
  if (a.jack.dir === 'in' && b.jack.dir === 'out') { src = b; dst = a; }
  if (src.jack.dir !== 'out' || dst.jack.dir !== 'in') {
    return { ok: false, error: 'Connect an OUT jack to an IN jack' };
  }
  const dup = rig.cables.find(c => c.fromMod === src.mod.id && c.fromJack === src.jack.id && c.toMod === dst.mod.id && c.toJack === dst.jack.id);
  if (dup) return { ok: false, error: 'Cable already patched', cable: dup };
  // Inputs accept one primary cable cleanly (replace previous on same input for predictable audio routing)
  if (dst.jack.sig === 'audio' || dst.jack.sig === 'trig' || dst.jack.sig === 'cv') {
    rig.cables = rig.cables.filter(c => !(c.toMod === dst.mod.id && c.toJack === dst.jack.id));
  }
  const c = {
    id: 'cab_' + (nextCableSeq++),
    fromMod: src.mod.id,
    fromJack: src.jack.id,
    toMod: dst.mod.id,
    toJack: dst.jack.id,
    sig: src.jack.sig,
    color: color || CABLE_COLORS[(rig.cables.length) % CABLE_COLORS.length],
  };
  rig.cables.push(c);
  return { ok: true, cable: c };
}

function removeCable(rig, cableId) {
  const prev = rig.cables.length;
  rig.cables = rig.cables.filter(c => c.id !== cableId);
  return rig.cables.length !== prev;
}

function addModule(rig, type) {
  const mod = createModuleState(type);
  rig.modules.push(mod);
  // Auto-route audio output to first open master mix input
  const master = rig.modules.find(m => m.type === 'master');
  if (master) {
    const spec = MODULE_SPECS[type];
    const audioOut = spec.jacks.find(j => j.id === 'audio_out');
    if (audioOut) {
      for (let i = 1; i <= 4; i++) {
        const jid = 'mix_in_' + i;
        if (!rig.cables.some(c => c.toMod === master.id && c.toJack === jid)) {
          addCable(rig, mod.id, 'audio_out', master.id, jid);
          break;
        }
      }
    }
  }
  return mod;
}

function removeModule(rig, modId) {
  const m = rig.modules.find(x => x.id === modId);
  if (!m || !MODULE_SPECS[m.type].removable) return false;
  rig.modules = rig.modules.filter(x => x.id !== modId);
  rig.cables = rig.cables.filter(c => c.fromMod !== modId && c.toMod !== modId);
  return true;
}

function moveModule(rig, modId, delta) {
  const idx = rig.modules.findIndex(x => x.id === modId);
  if (idx < 0) return false;
  if (rig.modules[idx].type === 'master') return false;
  const target = idx + (delta > 0 ? 1 : -1);
  if (target < 1 || target >= rig.modules.length) return false;
  const tmp = rig.modules[idx];
  rig.modules[idx] = rig.modules[target];
  rig.modules[target] = tmp;
  return true;
}

const PRESET_RIGS = [
  {
    id: 'berlin',
    name: 'BERLIN TRILOGY',
    about: 'S88-MASTER + DRUM-88 + POLY-SUB 88 + MONO-32 cross-patched for hypnotic techno.',
    bpm: 124,
    swing: 54,
    modules: [
      { id: 'mst', type: 'master' },
      { id: 'df1', type: 'dfam' },
      { id: 'sb1', type: 'subh' },
      { id: 'm31', type: 'm32' },
    ],
    cables: [
      ['df1', 'audio_out', 'mst', 'mix_in_1', '#E52521'],
      ['sb1', 'audio_out', 'mst', 'mix_in_2', '#00C2FF'],
      ['m31', 'audio_out', 'mst', 'mix_in_3', '#F07C00'],
      ['mst', 'lfo_out', 'm31', 'vcf_cut_in', '#FFB800'],
      ['sb1', 'seq2_out', 'df1', 'vcf_mod_in', '#00A859'],
      ['mst', 'div2_out', 'df1', 'adv_clock', '#1D5BFF'],
    ],
  },
  {
    id: 'polysub',
    name: 'POLY-SUB DRIFT',
    about: 'Just-Intonation subharmonics breathing through slow LFO filter sweeps.',
    bpm: 98,
    swing: 50,
    modules: [
      { id: 'mst', type: 'master' },
      { id: 'sb1', type: 'subh', params: { quant: 2, r1: 3, r2: 5, r3: 4, r4: 7, cutoff: 1280, vcaDec: 820 } },
      { id: 'm31', type: 'm32', params: { cutoff: 980, res: 42, glide: 95, attack: 40, decay: 520, sustain: 48 } },
    ],
    cables: [
      ['sb1', 'audio_out', 'mst', 'mix_in_1', '#00C2FF'],
      ['m31', 'audio_out', 'mst', 'mix_in_2', '#F07C00'],
      ['mst', 'lfo_out', 'sb1', 'vcf_in', '#FFB800'],
      ['m31', 'eg_out', 'sb1', 'pwm_in', '#00A859'],
    ],
  },
  {
    id: 'industrial',
    name: 'INDUSTRIAL PERC',
    about: 'Twin DRUM-88 units cross-modulating FM & cutoff decay.',
    bpm: 136,
    swing: 52,
    modules: [
      { id: 'mst', type: 'master' },
      { id: 'df1', type: 'dfam', params: { vco1Freq: 78, fmAmt: 56, noiseLvl: 54, res: 66, cutoff: 1650 } },
      { id: 'df2', type: 'dfam', params: { vco1Freq: 210, vco2Freq: 420, vco1Wave: 1, fmAmt: 72, vcaDecay: 120, vcfMode: 1 } },
    ],
    cables: [
      ['df1', 'audio_out', 'mst', 'mix_in_1', '#E52521'],
      ['df2', 'audio_out', 'mst', 'mix_in_2', '#FFB800'],
      ['df1', 'vel_out', 'df2', 'vcf_mod_in', '#00C2FF'],
      ['mst', 'div2_out', 'df2', 'adv_clock', '#1D5BFF'],
    ],
  },
  {
    id: 'acid808',
    name: 'ACID + 808 RIG',
    about: 'Patchable BOOM BOX driving an ACID BOX and MONO-32 duo.',
    bpm: 128,
    swing: 55,
    modules: [
      { id: 'mst', type: 'master' },
      { id: 'd808', type: 'tr808' },
      { id: 'a303', type: 'acid303' },
      { id: 'm31', type: 'm32', params: { oct: 3, wave: 1, cutoff: 1850, res: 48 } },
    ],
    cables: [
      ['d808', 'audio_out', 'mst', 'mix_in_1', '#E52521'],
      ['a303', 'audio_out', 'mst', 'mix_in_2', '#1D5BFF'],
      ['m31', 'audio_out', 'mst', 'mix_in_3', '#F07C00'],
      ['d808', 'acc_out', 'a303', 'accent_in', '#FFB800'],
      ['mst', 'lfo_out', 'a303', 'cut_in', '#00A859'],
    ],
  },
  {
    id: 'init',
    name: 'INIT PATCH',
    about: 'Clean minimal starter rig ready for your own cables.',
    bpm: 120,
    swing: 50,
    modules: [
      { id: 'mst', type: 'master' },
      { id: 'df1', type: 'dfam' },
      { id: 'sb1', type: 'subh' },
      { id: 'm31', type: 'm32' },
    ],
    cables: [
      ['df1', 'audio_out', 'mst', 'mix_in_1', '#E52521'],
      ['sb1', 'audio_out', 'mst', 'mix_in_2', '#00C2FF'],
      ['m31', 'audio_out', 'mst', 'mix_in_3', '#F07C00'],
    ],
  },
];

function createRigFromPreset(presetId) {
  const preset = PRESET_RIGS.find(p => p.id === presetId) || PRESET_RIGS[0];
  const rig = {
    presetId: preset.id,
    bpm: preset.bpm,
    swing: preset.swing,
    flipped: false,
    tick: 0,
    modules: preset.modules.map(spec => {
      const m = createModuleState(spec.type, spec.id);
      if (spec.params) Object.assign(m.params, spec.params);
      return m;
    }),
    cables: [],
  };
  for (const [fm, fj, tm, tj, col] of (preset.cables || [])) {
    addCable(rig, fm, fj, tm, tj, col);
  }
  return rig;
}

// ============================================================================
// MONO-32's sequence: up to 64 steps, played in an order and at a speed, and what its menu does to it
// ============================================================================
const SEQ_MAX = 64, SEQ_DIRS = ['fwd', 'rev', 'bounce', 'random'], SEQ_DIVS = [1, 2, 4];
const seqCell = (n = 36) => ({ n, acc: false, glide: false, ratchet: 1, on: false });
const seqLen = m => clamp(Math.round(m.len || 16), 1, SEQ_MAX);
const seqDiv = m => (SEQ_DIVS.includes(m.div) ? m.div : 1);
/** how many steps until the order comes round */
const seqCycle = m => (m.dir === 'bounce' ? Math.max(1, 2 * seqLen(m) - 2) : seqLen(m));
/** the cell played as the pos-th step since the start */
function seqIndex(m, pos) {
  const n = seqLen(m), i = pos % seqCycle(m);
  if (m.dir === 'rev') return n - 1 - i;
  if (m.dir === 'bounce') return i < n ? i : 2 * n - 2 - i;
  if (m.dir === 'random') return (Math.imul(pos + 1, 2654435761) >>> 8) % n; // (the same each time it is played)
  return i;
}
const seqAt = (m, pos) => m.seq[seqIndex(m, pos)] || seqCell();
/** how many steps a note lasts: what it asks for, up to the next note */
function seqHold(m, pos) {
  const want = clamp(Math.round(seqAt(m, pos).hold || 1), 1, 16);
  let k = 1;
  while (k < want && !seqAt(m, pos + k).on) k++;
  return k;
}
/** the sequence as a song pattern: one time round, in sixteenths */
function seqNotes(m) {
  const div = seqDiv(m), count = Math.min(seqCycle(m), Math.floor(256 / div)), notes = [];
  for (let p = 0; p < count; p++) {
    const c = seqAt(m, p);
    if (c.on) notes.push({ n: clamp(Math.round(c.n || 36), 24, 96), s: p * div, l: Math.min(seqHold(m, p), count - p) * div, v: c.acc ? 118 : 92 });
  }
  return { len: count * div, notes };
}
/** one thing off the menu; false when it changed nothing. clip: { cells } what COPY keeps; rnd: 0 to 1 */
function seqEdit(m, op, arg, clip, rnd = Math.random) {
  const before = JSON.stringify([m.seq, m.len, m.div, m.dir]), n = seqLen(m), sel = clamp(m.selStep || 0, 0, n - 1);
  const live = m.seq.slice(0, n), copy = c => Object.assign({}, c);
  const put = cells => { m.seq.splice(0, cells.length, ...cells); };
  const setLen = v => { m.len = clamp(Math.round(v), 1, SEQ_MAX); while (m.seq.length < m.len) m.seq.push(seqCell()); };
  if (op === 'len') setLen(arg);
  else if (op === 'extend') { const to = Math.min(SEQ_MAX, n * 2), cells = Array.from({ length: to }, (_, i) => copy(live[i % n])); setLen(to); put(cells); }
  else if (op === 'div') m.div = arg;
  else if (op === 'dir') m.dir = arg;
  else if (op === 'clear') put(live.map(() => seqCell()));
  else if (op === 'copy') { if (clip) clip.cells = live.map(copy); }
  else if (op === 'paste') { if (clip && clip.cells) { setLen(clip.cells.length); put(clip.cells.map(copy)); } }
  else if (op === 'rotate') put(live.map((_, i) => live[(i - arg + n) % n]));
  else if (op === 'reverse') put(live.slice().reverse());
  else if (op === 'transpose') { if (live.every(c => c.n + arg >= 12 && c.n + arg <= 96)) live.forEach(c => { c.n += arg; }); } // (all or none: the tune keeps its shape)
  else if (op === 'random') {
    const own = [...new Set(live.filter(c => c.on).map(c => c.n))], notes = own.length > 2 ? own : [36, 39, 41, 43, 46, 48], any = list => list[Math.floor(rnd() * list.length)];
    put(live.map((_, i) => ({ n: any(notes), on: i === 0 || rnd() < 0.7, acc: rnd() < 0.25, glide: rnd() < 0.2, ratchet: rnd() < 0.08 ? 2 : 1 })));
  } else if (op === 'plain') live.forEach(c => { c.acc = false; c.glide = false; c.ratchet = 1; delete c.hold; });
  else if (op === 'hold') { const h = clamp((live[sel].hold || 1) + arg, 1, 16); if (h > 1) live[sel].hold = h; else delete live[sel].hold; }
  else if (op === 'insert') { if (n < SEQ_MAX) { m.seq.splice(sel, 0, seqCell(live[sel].n)); m.seq.length = Math.min(m.seq.length, SEQ_MAX); setLen(n + 1); } }
  else if (op === 'delete') { if (n > 1) { m.seq.splice(sel, 1); m.len = n - 1; } }
  m.selStep = clamp(m.selStep || 0, 0, seqLen(m) - 1);
  return JSON.stringify([m.seq, m.len, m.div, m.dir]) !== before;
}

// Pure cross-module tick evaluator (deterministic — used by both audio engine & Node tests)
function evaluateRackTick(rig, tick) {
  const t = Math.max(0, Math.round(tick || 0));
  const outSignals = Object.create(null); // `${modId}:${jackId}` -> number
  const triggers = [];
  const master = rig.modules.find(m => m.type === 'master');
  const lfoRate = master ? Number(master.params.lfoRate || 1.2) : 1.2;
  const beatDur = 60 / Math.max(40, Number(rig.bpm || 120));
  const timeS = t * beatDur * 0.25;
  const lfoVal = Math.sin(2 * Math.PI * lfoRate * timeS);

  // Pass 1: clocks & master outputs
  if (master) {
    outSignals[master.id + ':clk_out'] = 1;
    outSignals[master.id + ':div2_out'] = (t % 2) === 0 ? 1 : 0;
    outSignals[master.id + ':div4_out'] = (t % 4) === 0 ? 1 : 0;
    outSignals[master.id + ':lfo_out'] = lfoVal;
  }

  // Pass 2: sequencers emit their CV / TRIG values
  for (const m of rig.modules) {
    if (m.type === 'dfam') {
      const advCable = rig.cables.find(c => c.toMod === m.id && c.toJack === 'adv_clock');
      const shouldAdv = advCable ? !!outSignals[advCable.fromMod + ':' + advCable.fromJack] : true;
      const st = shouldAdv ? ((m.step < 0 ? 0 : m.step + 1) % 8) : Math.max(0, m.step);
      outSignals[m.id + ':pitch_out'] = (m.seq.pitch[st] || 0) / 12;
      outSignals[m.id + ':vel_out'] = (m.seq.vel[st] || 0) / 127;
      outSignals[m.id + ':trig_out'] = (shouldAdv && m.seq.on[st]) ? 1 : 0;
    } else if (m.type === 'subh') {
      const poly = stepPolyrhythm(m, t);
      const s1 = poly.s1Trig ? ((m.step < 0 ? 0 : m.step + 1) % 4) : Math.max(0, m.step);
      const s2 = poly.s2Trig ? ((m.step2 < 0 ? 0 : m.step2 + 1) % 4) : Math.max(0, m.step2);
      outSignals[m.id + ':seq1_out'] = (m.seq1[s1] || 0) / 12;
      outSignals[m.id + ':seq2_out'] = (m.seq2[s2] || 0) / 12;
      outSignals[m.id + ':seq1_clk_out'] = poly.s1Trig ? 1 : 0;
      outSignals[m.id + ':seq2_clk_out'] = poly.s2Trig ? 1 : 0;
      outSignals[m.id + ':r1_out'] = poly.fired[0] ? 1 : 0;
      outSignals[m.id + ':r2_out'] = poly.fired[1] ? 1 : 0;
    } else if (m.type === 'm32') {
      const div = seqDiv(m), starts = t % div === 0;
      const cell = seqAt(m, Math.floor(t / div));
      outSignals[m.id + ':kb_out'] = (cell.n - 36) / 12;
      outSignals[m.id + ':gate_out'] = cell.on && starts ? 1 : 0;
      outSignals[m.id + ':accent_out'] = (cell.on && cell.acc && starts) ? 1 : 0;
      outSignals[m.id + ':eg_out'] = cell.on ? 0.85 : 0.1;
      outSignals[m.id + ':lfo_tri_out'] = Math.sin(2 * Math.PI * (m.params.lfoRate || 3) * timeS);
      outSignals[m.id + ':lfo_sqr_out'] = outSignals[m.id + ':lfo_tri_out'] >= 0 ? 1 : -1;
    } else if (m.type === 'acid303') {
      const st = (t % 16);
      const cell = m.seq[st] || { n: 36, acc: false, on: false };
      outSignals[m.id + ':cv_out'] = (cell.n - 36) / 12;
      outSignals[m.id + ':gate_out'] = cell.on ? 1 : 0;
      outSignals[m.id + ':accent_out'] = (cell.on && cell.acc) ? 1 : 0;
      outSignals[m.id + ':env_out'] = cell.on ? (cell.acc ? 1 : 0.65) : 0.05;
    } else if (m.type === 'tr808') {
      const st = (t % 16);
      const anyAcc = !!(m.grid.BD[st] && m.grid.SD[st]);
      outSignals[m.id + ':acc_out'] = anyAcc ? 1 : 0;
    }
  }

  // Pass 3: resolve incoming CV/TRIG per module and compute triggers
  const cvIn = (modId, jackId) => {
    const cab = rig.cables.find(c => c.toMod === modId && c.toJack === jackId);
    if (!cab) return 0;
    return Number(outSignals[cab.fromMod + ':' + cab.fromJack] || 0);
  };
  const hasCable = (modId, jackId) => rig.cables.some(c => c.toMod === modId && c.toJack === jackId);

  for (const m of rig.modules) {
    if (m.type === 'dfam') {
      const shouldAdv = hasCable(m.id, 'adv_clock') ? cvIn(m.id, 'adv_clock') > 0 : true;
      if (shouldAdv) m.step = (m.step < 0 ? 0 : m.step + 1) % 8;
      else if (m.step < 0) m.step = 0;
      const fired = !m.mute && shouldAdv && !!m.seq.on[m.step];
      if (fired) {
        triggers.push({
          modId: m.id, type: 'dfam', step: m.step,
          pitchSemi: (m.seq.pitch[m.step] || 0) + cvIn(m.id, 'pitch_in') * 12,
          vel: clamp((m.seq.vel[m.step] || 90) / 127 + cvIn(m.id, 'vel_in') * 0.4, 0.05, 1),
          cutMod: cvIn(m.id, 'vcf_mod_in'),
          vco1Cv: cvIn(m.id, 'vco1_cv'),
          vco2Cv: cvIn(m.id, 'vco2_cv'),
        });
      }
    } else if (m.type === 'subh') {
      const poly = stepPolyrhythm(m, t);
      if (poly.s1Trig) m.step = (m.step < 0 ? 0 : m.step + 1) % 4;
      else if (m.step < 0) m.step = 0;
      if (poly.s2Trig) m.step2 = (m.step2 < 0 ? 0 : m.step2 + 1) % 4;
      else if (m.step2 < 0) m.step2 = 0;
      if (!m.mute && (poly.s1Trig || poly.s2Trig || cvIn(m.id, 'trig_in') > 0)) {
        triggers.push({
          modId: m.id, type: 'subh', step: m.step, step2: m.step2,
          s1Semi: m.seq1[m.step] || 0,
          s2Semi: m.seq2[m.step2] || 0,
          cutMod: cvIn(m.id, 'vcf_in'),
          fired: poly.fired,
        });
      }
    } else if (m.type === 'm32') {
      const div = seqDiv(m), pos = Math.floor(t / div);
      m.step = seqIndex(m, pos);
      const cell = seqAt(m, pos);
      const extGate = hasCable(m.id, 'gate_in') ? cvIn(m.id, 'gate_in') > 0 : cell.on && t % div === 0;
      if (!m.mute && extGate) {
        triggers.push({
          modId: m.id, type: 'm32', step: m.step,
          note: cell.n + Math.round(cvIn(m.id, 'vco_1voct') * 12),
          acc: !!cell.acc, glide: !!cell.glide,
          ratchet: clamp(Math.round(cell.ratchet || 1), 1, 4),
          ticks: div * seqHold(m, pos),
          cutMod: cvIn(m.id, 'vcf_cut_in'),
        });
      }
    } else if (m.type === 'acid303') {
      m.step = t % 16;
      const cell = m.seq[m.step];
      const gate = hasCable(m.id, 'gate_in') ? cvIn(m.id, 'gate_in') > 0 : cell.on;
      const acc = !!(cell.acc || cvIn(m.id, 'accent_in') > 0);
      if (!m.mute && gate) {
        triggers.push({
          modId: m.id, type: 'acid303', step: m.step,
          note: cell.n + Math.round(cvIn(m.id, 'cv_in') * 12),
          acc, slide: !!cell.slide,
          cutMod: cvIn(m.id, 'cut_in'),
        });
      }
    } else if (m.type === 'tr808') {
      m.step = t % 16;
      if (!m.mute) {
        const hits = [];
        for (const v of TR808_VOICES) {
          if (m.grid[v] && m.grid[v][m.step]) hits.push(v);
        }
        if (hits.length) triggers.push({ modId: m.id, type: 'tr808', step: m.step, hits });
      }
    }
  }

  return { tick: t, signals: outSignals, triggers };
}

// ============================================================================
// REAL WEB AUDIO ENGINE (all 6 modules + Delay + Spring Reverb + Live Scope)
// ============================================================================
function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let delayNode = null;
  let delayFb = null;
  let delayWet = null;
  let reverbNode = null;
  let reverbWet = null;
  let analyser = null;
  let noiseBuf = null;
  let timer = 0;
  let running = false;
  let lastM32Freq = 110;
  let last303Freq = 65.41;
  const modGains = new Map();

  function makeNoiseBuffer(ac) {
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function makeReverbImpulse(ac, secs = 1.9, decay = 2.6) {
    const len = Math.floor(ac.sampleRate * secs);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    noiseBuf = makeNoiseBuffer(ctx);
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.72;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;

    delayNode = ctx.createDelay(1.2);
    delayNode.delayTime.value = 0.31;
    delayFb = ctx.createGain();
    delayFb.gain.value = 0.38;
    delayWet = ctx.createGain();
    delayWet.gain.value = 0.25;
    delayNode.connect(delayFb);
    delayFb.connect(delayNode);
    delayNode.connect(delayWet);
    delayWet.connect(masterGain);

    reverbNode = ctx.createConvolver();
    reverbNode.buffer = makeReverbImpulse(ctx);
    reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.22;
    reverbNode.connect(reverbWet);
    reverbWet.connect(masterGain);

    masterGain.connect(analyser);
    analyser.connect(ctx.destination);
    return ctx;
  }

  function getMixBusFor(rig, modId) {
    const ac = ensureContext();
    if (!ac) return null;
    const mst = rig.modules.find(m => m.type === 'master');
    let chGain = 0.8;
    if (mst) {
      for (let i = 1; i <= 4; i++) {
        if (rig.cables.some(c => c.fromMod === modId && c.toMod === mst.id && c.toJack === 'mix_in_' + i)) {
          chGain = clamp(Number(mst.params['ch' + i] ?? 80) / 100, 0, 1);
          break;
        }
      }
      // If not patched into any mix_in jack, route silently unless no master exists
      const anyMixIn = rig.cables.some(c => c.fromMod === modId && c.toMod === mst.id && c.toJack.startsWith('mix_in_'));
      if (!anyMixIn) chGain = 0;
    }
    let g = modGains.get(modId);
    if (!g) {
      g = ac.createGain();
      g.connect(masterGain);
      g.connect(delayNode);
      g.connect(reverbNode);
      modGains.set(modId, g);
    }
    g.gain.setTargetAtTime(chGain, ac.currentTime, 0.015);
    return g;
  }

  function syncMaster(rig) {
    if (!ctx || !masterGain) return;
    const mst = rig.modules.find(m => m.type === 'master');
    if (!mst) return;
    const t = ctx.currentTime;
    masterGain.gain.setTargetAtTime(clamp(Number(mst.params.masterVol ?? 82) / 100, 0, 1) * 0.85, t, 0.02);
    delayNode.delayTime.setTargetAtTime(clamp(Number(mst.params.delayTime ?? 310) / 1000, 0.05, 1.0), t, 0.03);
    delayFb.gain.setTargetAtTime(clamp(Number(mst.params.delayFb ?? 38) / 100, 0, 0.86), t, 0.03);
    delayWet.gain.setTargetAtTime(clamp(Number(mst.params.delayMix ?? 28) / 100, 0, 1) * 0.65, t, 0.03);
    reverbWet.gain.setTargetAtTime(clamp(Number(mst.params.reverbMix ?? 24) / 100, 0, 1) * 0.65, t, 0.03);
  }

  function fireDfam(ac, bus, mod, ev, t) {
    const p = mod.params;
    const ratio = Math.pow(2, ev.pitchSemi / 12);
    const v1f = clamp(p.vco1Freq * ratio * Math.pow(2, ev.vco1Cv * 0.5), 24, 2400);
    const v2f = clamp(p.vco2Freq * ratio * Math.pow(2, ev.vco2Cv * 0.5), 24, 3200);
    const vcoDec = clamp(p.vcoDecay / 1000, 0.01, 1.2);
    const vcfDec = clamp(p.vcfDecay / 1000, 0.015, 1.5);
    const vcaDec = clamp((p.vcaDecay / 1000) * (p.vcaFast ? 0.6 : 1.3), 0.02, 2.0);
    const lvl = clamp((p.level / 100) * ev.vel * 0.55, 0.01, 0.85);

    const v1 = ac.createOscillator();
    v1.type = p.vco1Wave ? 'square' : 'triangle';
    v1.frequency.setValueAtTime(clamp(v1f * (1 + (p.vco1Eg / 100) * 3.5), 24, 5000), t);
    v1.frequency.exponentialRampToValueAtTime(Math.max(24, v1f), t + vcoDec);

    const v2 = ac.createOscillator();
    v2.type = p.vco2Wave ? 'square' : 'triangle';
    v2.frequency.setValueAtTime(clamp(v2f * (1 + (p.vco2Eg / 100) * 3.0), 24, 6000), t);
    v2.frequency.exponentialRampToValueAtTime(Math.max(24, v2f), t + vcoDec);

    const fmG = ac.createGain();
    fmG.gain.value = (p.fmAmt / 100) * v2f * 1.4;
    v1.connect(fmG);
    fmG.connect(v2.frequency);

    const noise = ac.createBufferSource();
    noise.buffer = noiseBuf;
    const nG = ac.createGain();
    nG.gain.value = (p.noiseLvl / 100) * 0.45;
    noise.connect(nG);

    const mix = ac.createGain();
    mix.gain.value = 0.5;
    v1.connect(mix); v2.connect(mix); nG.connect(mix);

    const flt = ac.createBiquadFilter();
    flt.type = p.vcfMode ? 'highpass' : 'lowpass';
    const baseCut = clamp(p.cutoff * Math.pow(2, ev.cutMod * 1.4), 50, 14000);
    const peakCut = clamp(baseCut * Math.pow(2, (p.vcfEg / 100) * 3.0), 60, 16000);
    flt.frequency.setValueAtTime(peakCut, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(50, baseCut), t + vcfDec);
    flt.Q.value = 0.6 + (p.res / 100) * 14;

    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(lvl, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + vcaDec);

    mix.connect(flt); flt.connect(env); env.connect(bus);
    v1.start(t); v2.start(t); noise.start(t, Math.random() * 1.5);
    const stopAt = t + vcaDec + 0.04;
    v1.stop(stopAt); v2.stop(stopAt); noise.stop(stopAt);
  }

  function fireSubh(ac, bus, mod, ev, t) {
    const p = mod.params;
    const tgt = mod.targets || { s1v1: true, s1s: true, s2v2: true, s2s: true };
    const r1 = tgt.s1v1 ? Math.pow(2, ev.s1Semi / 12) : 1;
    const r2 = tgt.s2v2 ? Math.pow(2, ev.s2Semi / 12) : 1;
    const f1 = quantizeSubFreq(p.vco1Freq * r1, p.quant, 130.81);
    const f2 = quantizeSubFreq(p.vco2Freq * r2, p.quant, 130.81);
    const freqs = [
      [f1, 0.24, 'sawtooth'],
      [quantizeSubFreq(f1 / Math.max(1, p.sub1a), p.quant, f1 / 4), 0.18, 'square'],
      [quantizeSubFreq(f1 / Math.max(1, p.sub1b), p.quant, f1 / 4), 0.16, 'square'],
      [f2, 0.22, 'sawtooth'],
      [quantizeSubFreq(f2 / Math.max(1, p.sub2a), p.quant, f2 / 4), 0.16, 'square'],
      [quantizeSubFreq(f2 / Math.max(1, p.sub2b), p.quant, f2 / 4), 0.14, 'square'],
    ];
    const atk = clamp(p.vcaAtk / 1000, 0.005, 0.8);
    const dec = clamp(p.vcaDec / 1000, 0.04, 2.2);
    const fatk = clamp(p.vcfAtk / 1000, 0.005, 0.8);
    const fdec = clamp(p.vcfDec / 1000, 0.04, 2.0);
    const lvl = clamp((p.level / 100) * 0.42, 0.01, 0.7);

    const mix = ac.createGain();
    mix.gain.value = 1;
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    const baseCut = clamp(p.cutoff * Math.pow(2, ev.cutMod * 1.4), 60, 12000);
    const peakCut = clamp(baseCut * (1 + (p.vcfEg / 100) * 3.2), 80, 14000);
    flt.frequency.setValueAtTime(baseCut, t);
    flt.frequency.linearRampToValueAtTime(peakCut, t + fatk);
    flt.frequency.exponentialRampToValueAtTime(Math.max(60, baseCut), t + fatk + fdec);
    flt.Q.value = 0.8 + (p.res / 100) * 12;

    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(lvl, t + atk);
    env.gain.exponentialRampToValueAtTime(0.0001, t + atk + dec);

    mix.connect(flt); flt.connect(env); env.connect(bus);
    const stopAt = t + atk + dec + 0.05;
    for (const [freq, g, type] of freqs) {
      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = type;
      o.frequency.value = clamp(freq, 24, 4000);
      og.gain.value = g;
      o.connect(og); og.connect(mix);
      o.start(t); o.stop(stopAt);
    }
  }

  function fireM32(ac, bus, mod, ev, t, stepDur) {
    const p = mod.params;
    const count = ev.ratchet || 1;
    for (let r = 0; r < count; r++) {
      const rt = t + (r * stepDur * (ev.ticks || 1)) / count;
      const dur = stepDur * (ev.ticks || 1) / count;
      const freq = clamp(midiToHz(ev.note + (p.oct - 2) * 12 + (p.tune || 0)), 28, 4200);
      const o = ac.createOscillator();
      o.type = p.wave ? 'square' : 'sawtooth';
      const glideS = ev.glide ? clamp((p.glide || 35) / 1000, 0.01, 0.35) : 0.002;
      o.frequency.setValueAtTime(lastM32Freq, rt);
      o.frequency.exponentialRampToValueAtTime(freq, rt + glideS);
      lastM32Freq = freq;

      const flt = ac.createBiquadFilter();
      flt.type = p.vcfMode ? 'highpass' : 'lowpass';
      const baseCut = clamp(p.cutoff * Math.pow(2, ev.cutMod * 1.5), 60, 14000);
      const accBoost = ev.acc ? 1.45 : 1.0;
      const peakCut = clamp(baseCut * (1 + (Math.abs(p.modAmt) / 100) * 3.5 * accBoost), 60, 16000);
      const atk = clamp(p.attack / 1000, 0.002, 0.6);
      const dec = clamp(p.decay / 1000, 0.03, 1.8);
      flt.frequency.setValueAtTime(p.modAmt >= 0 ? baseCut : peakCut, rt);
      flt.frequency.linearRampToValueAtTime(p.modAmt >= 0 ? peakCut : baseCut, rt + atk);
      flt.frequency.exponentialRampToValueAtTime(Math.max(55, baseCut), rt + atk + dec);
      flt.Q.value = 1 + (p.res / 100) * 16;

      const env = ac.createGain();
      const lvl = clamp((p.level / 100) * (p.mix / 100) * (ev.acc ? 0.56 : 0.4), 0.01, 0.78);
      const endAt = rt + Math.max(dur * 0.9, dec * 0.8);
      env.gain.setValueAtTime(0.0001, rt);
      env.gain.linearRampToValueAtTime(lvl, rt + atk);
      const sus = Math.max(0.0001, lvl * (p.sustain / 100) * 0.5), susAt = rt + atk + dec * 0.65;
      env.gain.exponentialRampToValueAtTime(sus, susAt);
      if ((ev.ticks || 1) > 1 && endAt - 0.04 > susAt) env.gain.setValueAtTime(sus, endAt - 0.04); // (a held note stays up)
      env.gain.exponentialRampToValueAtTime(0.0001, endAt);

      o.connect(flt); flt.connect(env); env.connect(bus);
      o.start(rt); o.stop(endAt + 0.04);
    }
  }

  function fire303(ac, bus, mod, ev, t, stepDur) {
    const p = mod.params;
    const freq = clamp(midiToHz(ev.note + (p.tune || 0)), 28, 2800);
    const o = ac.createOscillator();
    o.type = p.wave ? 'square' : 'sawtooth';
    o.frequency.setValueAtTime(ev.slide ? last303Freq : freq, t);
    if (ev.slide) o.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.08, stepDur * 0.6));
    last303Freq = freq;

    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    const baseCut = clamp(p.cutoff * Math.pow(2, ev.cutMod * 1.4), 60, 12000);
    const accMult = ev.acc ? (1 + (p.accent / 100) * 1.6) : 1;
    const peakCut = clamp(baseCut * (1 + (p.envMod / 100) * 5.2 * accMult), 80, 14000);
    const dec = clamp(p.decay / 1000, 0.04, 1.4);
    flt.frequency.setValueAtTime(peakCut, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(60, baseCut), t + dec);
    flt.Q.value = 1.5 + (p.res / 100) * 18;

    const env = ac.createGain();
    const lvl = clamp((p.level / 100) * (ev.acc ? 0.52 : 0.36) * (1 + (p.drive / 100) * 0.4), 0.01, 0.8);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(lvl, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(stepDur * 0.95, dec));

    o.connect(flt); flt.connect(env); env.connect(bus);
    o.start(t); o.stop(t + Math.max(stepDur * 0.95, dec) + 0.04);
  }

  function fire808(ac, bus, mod, ev, t) {
    const p = mod.params;
    const lvl = clamp((p.level / 100) * 0.55, 0.02, 0.85);
    for (const v of ev.hits) {
      if (v === 'BD') {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.frequency.setValueAtTime((p.bdTune || 52) * 2.8, t);
        o.frequency.exponentialRampToValueAtTime(p.bdTune || 52, t + 0.055);
        const dec = clamp((p.bdDec || 560) / 1000, 0.1, 1.4);
        g.gain.setValueAtTime(lvl * 1.1, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + dec + 0.03);
      } else if (v === 'SD' || v === 'CP') {
        const n = ac.createBufferSource(); n.buffer = noiseBuf;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = v === 'CP' ? 1450 : 2100; f.Q.value = v === 'CP' ? 1.8 : 0.8;
        const g = ac.createGain();
        const snap = 0.25 + (p.sdSnappy / 100) * 0.75;
        g.gain.setValueAtTime(lvl * 0.55 * snap, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (v === 'CP' ? 0.18 : 0.16));
        n.connect(f); f.connect(g); g.connect(bus); n.start(t, Math.random()); n.stop(t + 0.22);
      } else if (v === 'CH' || v === 'OH') {
        const n = ac.createBufferSource(); n.buffer = noiseBuf;
        const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6800;
        const dec = v === 'OH' ? clamp((p.hhDec || 260) / 1000, 0.08, 0.9) : 0.045;
        const g = ac.createGain();
        g.gain.setValueAtTime(lvl * (v === 'OH' ? 0.24 : 0.2), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        n.connect(f); f.connect(g); g.connect(bus); n.start(t, Math.random()); n.stop(t + dec + 0.02);
      } else {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = v === 'CB' ? 'square' : 'triangle';
        o.frequency.value = v === 'RM' ? 420 : (v === 'TM' ? 138 : 540);
        const dec = v === 'TM' ? 0.22 : (v === 'CB' ? 0.16 : 0.05);
        g.gain.setValueAtTime(lvl * 0.3, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + dec + 0.02);
      }
    }
  }

  function start(getRig, onTick) {
    if (running) return;
    const ac = ensureContext();
    if (!ac) return;
    running = true;
    const step = () => {
      if (!running) return;
      const rig = getRig();
      if (!rig) return;
      syncMaster(rig);
      const beatMs = 60000 / clamp(Number(rig.bpm || 120), 40, 220);
      const baseStepMs = beatMs * 0.25;
      const swingAmt = (clamp(Number(rig.swing || 50), 50, 75) - 50) / 50;
      const isOdd = (rig.tick % 2) === 1;
      const waitMs = Math.max(35, baseStepMs * (isOdd ? (1 - swingAmt * 0.45) : (1 + swingAmt * 0.45)));
      const res = evaluateRackTick(rig, rig.tick);
      rig.tick = (rig.tick + 1) % 46126080; // (a whole number of every length up to 16, at every speed)
      const now = ac.currentTime + 0.008;
      for (const ev of res.triggers) {
        const mod = rig.modules.find(m => m.id === ev.modId);
        if (!mod) continue;
        const bus = getMixBusFor(rig, mod.id);
        if (!bus) continue;
        if (ev.type === 'dfam') fireDfam(ac, bus, mod, ev, now);
        else if (ev.type === 'subh') fireSubh(ac, bus, mod, ev, now);
        else if (ev.type === 'm32') fireM32(ac, bus, mod, ev, now, baseStepMs / 1000);
        else if (ev.type === 'acid303') fire303(ac, bus, mod, ev, now, baseStepMs / 1000);
        else if (ev.type === 'tr808') fire808(ac, bus, mod, ev, now);
      }
      if (onTick) onTick(res);
      timer = setTimeout(step, waitMs);
    };
    step();
  }

  function stop() {
    running = false;
    if (timer) { clearTimeout(timer); timer = 0; }
  }

  function getScopeData(buf) {
    if (!analyser || !buf) return false;
    analyser.getByteTimeDomainData(buf);
    return true;
  }

  return { start, stop, syncMaster, getScopeData, isRunning: () => running };
}

root.S88EurorackDsp = {
  MODULE_SPECS,
  PRESET_RIGS,
  CABLE_COLORS,
  TR808_VOICES,
  QUANT_LABELS,
  midiName,
  formatParam,
  quantizeSubFreq,
  stepPolyrhythm,
  createModuleState,
  createRigFromPreset,
  findJack,
  addCable,
  removeCable,
  addModule,
  removeModule,
  moveModule,
  evaluateRackTick,
  SEQ_MAX,
  SEQ_DIRS,
  SEQ_DIVS,
  seqLen,
  seqDiv,
  seqNotes,
  seqEdit,
  createAudioEngine,
};
})(typeof window !== 'undefined' ? window : globalThis);
