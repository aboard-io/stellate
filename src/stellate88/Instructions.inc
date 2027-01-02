// DSP-88 instruction metadata in opcode order. Run node tools/instructions.mjs --write after edits.
    { "NOP", K_NONE, K_NONE, K_NONE, 0, true, false }, // Leave all registers unchanged.
    { "KSET", K_KW, K_NONE, K_NONE, 1, true, true },    // d = imm
    { "KMOV", K_KW, K_K, K_NONE, 1, true, false },      // d = a
    { "KADD", K_KW, K_K, K_K, 1, true, false },         // d = a + b
    { "KSUB", K_KW, K_K, K_K, 1, true, false },         // d = a - b
    { "KMUL", K_KW, K_K, K_K, 1, true, false },         // d = a x b
    { "KDIV", K_KW, K_K, K_K, 1, true, false },         // d = a / b (0 when b is 0)
    { "KMIN", K_KW, K_K, K_K, 1, true, false }, // Keep the smaller of a and b.
    { "KMAX", K_KW, K_K, K_K, 1, true, false }, // Keep the larger of a and b.
    { "KADDI", K_KW, K_K, K_NONE, 1, true, true },      // d = a + imm
    { "KMULI", K_KW, K_K, K_NONE, 1, true, true },      // d = a x imm
    { "KPOW", K_KW, K_K, K_K, 1, true, false },         // d = a ^ b (0 for a negative a)
    { "KSIN", K_KW, K_K, K_NONE, 1, true, false },      // d = sin(2 pi a)
    { "KFLOOR", K_KW, K_K, K_NONE, 1, true, false }, // Round a down to the nearest integer.
    { "KIFNEG", K_KW, K_K, K_NONE, 1, true, false },    // d = a, if d < 0 (a register's first value: -1 in init)
    { "KLEN", K_KW, K_L, K_NONE, 1, true, false },      // d = line a's length in samples
    { "KLAST", K_KW, K_B, K_NONE, 1, true, false },     // d = block a's last sample (a signal read as a control, once a chunk)
    { "QLP", K_Q, K_K, K_NONE, 1, true, true },         // biquad d a low-pass at a Hz, Q imm
    { "QHP", K_Q, K_K, K_NONE, 1, true, true }, // Set high-pass biquad d to a Hz, with Q from imm.
    { "QAP", K_Q, K_K, K_NONE, 1, true, true }, // Set all-pass biquad d to a Hz, with Q from imm.
    { "BSET", K_B, K_NONE, K_NONE, 2, false, true },    // d = imm
    { "BK", K_B, K_K, K_NONE, 2, false, false },        // d = K a
    { "BMOV", K_B, K_B, K_NONE, 2, false, false }, // Copy block a to d.
    { "BADD", K_B, K_B, K_B, 2, false, false }, // Add the two blocks sample by sample.
    { "BSUB", K_B, K_B, K_B, 2, false, false }, // Subtract b from a sample by sample.
    { "BMUL", K_B, K_B, K_B, 2, false, false }, // Multiply matching samples in a and b.
    { "BADDK", K_B, K_B, K_K, 2, false, false },        // d = a + K b
    { "BMULK", K_B, K_B, K_K, 2, false, false },        // d = a x K b
    { "BADDI", K_B, K_B, K_NONE, 2, false, true }, // Add imm to every sample in a.
    { "BMULI", K_B, K_B, K_NONE, 2, false, true }, // Multiply every sample in a by imm.
    { "BMIN", K_B, K_B, K_B, 2, false, false }, // Keep the smaller sample from each pair.
    { "BMAX", K_B, K_B, K_B, 2, false, false }, // Keep the larger sample from each pair.
    { "BCLIP", K_B, K_B, K_NONE, 2, false, true },      // d = a clamped to +-imm
    { "BABS", K_B, K_B, K_NONE, 2, false, false }, // Take the absolute value of each sample.
    { "BTANH", K_B, K_B, K_NONE, 8, false, false },     // d = tanh a (a Pade approximant, in floats)
    { "BSAT", K_B, K_B, K_NONE, 6, false, false },      // d = the echo's cubic: a clamped to +-1.5, a - a^3 x 4/27 (floats)
    { "BSIN", K_B, K_B, K_NONE, 12, false, false },      // d = sin(2 pi a) (Bhaskara's, as the echoes' wow)
    { "BPHASE", K_B, K_KW, K_K, 4, false, false },      // d = a phase: K a += K b, wrapped at 1, each sample
    { "BGLIDE", K_B, K_KW, K_K, 4, false, true },       // d = K a glided toward K b, by imm a sample
    { "BNOISE", K_B, K_KW, K_NONE, 4, false, false },   // d = white noise -1..1 from the generator in K a
    { "BLAG", K_B, K_B, K_KW, 4, false, true },         // d = a through a one-pole: K b += (a - K b) x imm (an envelope, a smoothing)
    { "BQ", K_B, K_B, K_Q, 10, false, true },            // d = a through biquad b, its channel imm (0 or 1)
    { "DTAP", K_B, K_B, K_L, 10, false, false },         // d = line b read a samples back (fractional; at least 1)
    { "DWRITE", K_L, K_B, K_NONE, 2, false, false },    // line d takes a
    { "NATIVE", K_B, K_B, K_K, 0, false, true },        // B d, d+1 = B a, a+1 through native block imm, its settings K b.. b+3 (it costs its insert's price)
    // THE RACKS' blocks: the scalar registers each keeps from K b, and what its immediate names (a hex digit a block
    // register). Priced as the rest, against BQ's 10: the ladder is dear (two tanh and eight poles a sample, each waiting
    // on the last)
    { "BVCO", K_B, K_B, K_KW, 20, false, true, 5, 65535 },   // d = an oscillator, a its pitch in octaves; K b.. phase, held sample, last sync, Hz, FM amount; imm: wave (0 saw, 1 pulse, 2 triangle) + 4 it keeps time (no JUICE) + 16 FM + 256 sync + 4096 width
    { "BLADDER", K_B, K_B, K_KW, 96, false, true, 6, 255 },  // d = a through the ladder; K b.. four stages, the last output, drive; imm: Hz + 16 resonance
    { "BFOLD", K_B, K_B, K_KW, 12, false, true, 2, 15 },     // d = a x B imm + bias, folded; K b.. the last input, bias
    { "BLPG", K_B, K_B, K_KW, 36, false, true, 7, 47 },      // d = a through the gate; K b.. its level, two stages, rise, fall, Hz open, octaves; imm: control + 16 mode (0 both, 1 level, 2 filter)
    { "BFUNC", K_B, K_B, K_KW, 8, false, true, 6, 2 },       // d = a function fired by a; K b.. value, stage, last trigger, rise and fall a sample, bend; imm: 0 fired, 1 cycles, 2 held
    { "BSH", K_B, K_B, K_KW, 6, false, true, 2, 15 },        // d = a held when B imm rises over a half; K b.. the held, the last trigger
    { "BSLEW", K_B, K_B, K_KW, 6, false, false, 3, 0 },      // d = a, moving no faster than K b+1 up and K b+2 down a sample; K b its value
    { "BQUANT", K_B, K_B, K_NONE, 8, false, true, 0, 49151 }, // d = a (octaves) at the nearest note of a scale: imm a bit a pitch class + 4096 key; no bits: the song's
    { "BAND", K_B, K_B, K_B, 2, false, false },         // d = 1 where a and b are over a half, else 0
    { "BOR", K_B, K_B, K_B, 2, false, false },          // d = 1 where a or b is over a half
    { "BGT", K_B, K_B, K_B, 2, false, false },          // d = 1 where a > b
    { "BDRIFT", K_B, K_NONE, K_KW, 8, false, false, 6, 0 }, // d = a slow random wander -1..1; K b.. generator, countdown (-1 at first), target, value, samples a step, smoothing
    { "KNOTE", K_KW, K_NONE, K_NONE, 1, true, true, 0, 2, 2 }, // (version 2) d = the voice's gate (imm 0) or velocity (imm 1); the track's newest note (imm 2, -1 none)
    // the second batch (49.5), priced as the rest (s88microbench: each one's ns a sample at the ladder's ns a cycle, native and wasm)
    { "DLOOP", K_B, K_B, K_KW, 12, false, true, 3, 511, 2 },   // d = a + feedback x (the line's tap, damped), written back; K b.. the damped tap, feedback, damping; imm: line + 16 delay (a block, samples) + 256 (d the tap instead)
    { "BCOMB", K_B, K_B, K_KW, 18, false, true, 3, 767, 2 },   // d = a through a comb on line imm & 3 at Hz (a block, imm digit 2); K b.. damped tap, resonance, shape (damping; FLANGE's mix); imm + 256 mode (0 +, 1 -, 2 FLANGE)
    { "BSVF", K_B, K_B, K_KW, 20, false, true, 3, 7423, 2 },   // d = a through the state-variable filter; K b.. band and low states, morph; imm: Hz + 16 resonance (blocks) + 256 mode (0 low, 1 band, 2 high, 3 notch, 4 morph) + 2048 clean (the band state not clipped: the inserts' filter) + 4096 ring (resonance to a Q of 500)
    { "BDIODE", K_B, K_B, K_KW, 64, false, true, 7, 255, 2 },  // d = a through the diode ladder; K b.. four states, the loop's high-pass, thin, drive; imm: Hz + 16 resonance (blocks)
    { "BUP", K_B, K_B, K_KW, 12, false, true, 12, 4, 2 },      // d = a at the rate imm names (x2: 2m samples); K b.. the x2 half-band's twelve states (the other rates' in the machine)
    { "BDOWN", K_B, K_B, K_KW, 12, false, true, 13, 4, 2 },    // d = a back at the song's rate; K b.. the x2 half-band's twelve states and the last odd sample
    { "TREAD", K_B, K_B, K_B, 14, false, true, 0, 35, 2 },      // d = table imm & 3 read at a: + 16 mode (0 a cycle at phase a, frame b 0..1; 1 once, a in points; 2 looped)
    // the factory's inserts in microcode (49.3)
    { "BDIV", K_B, K_B, K_B, 4, false, false, 0, 0, 2 },               // d = a / b (0 where b is 0)
    { "BFLOOR", K_B, K_B, K_NONE, 2, false, false, 0, 0, 2 },          // d = floor a
    { "BROUND", K_B, K_B, K_NONE, 2, false, false, 0, 0, 2 },          // d = a to the nearest whole number, halves away from 0
    { "BSEL", K_B, K_B, K_B, 2, false, true, 0, 15, 2 },         // d = a where B imm > 0.5, else b
    { "BFN", K_B, K_B, K_NONE, 12, false, true, 0, 7, 2 },       // d = fn imm of a: log2, 2^a, log10, 10^a, sin 2 pi a, cos 2 pi a, sqrt, tan pi a
    { "KFN", K_KW, K_K, K_NONE, 1, true, true, 0, 9, 2 },        // scalar, also 8 next seed and 9 signed noise
    { "BENV", K_B, K_B, K_KW, 4, false, true, 3, 1, 2 },         // d = an envelope of a; K b.. its value, rise, fall; imm 1 a peak (up at once, down x fall)
    { "QBP", K_Q, K_K, K_NONE, 1, true, true, 0, 0, 2 },               // biquad d a band-pass at a Hz, Q imm
    // the second input, the clock, the band bank (49.4). A vector instruction's price is a lane's (verify counts the lanes)
    { "BSIDE", K_B, K_NONE, K_NONE, 2, false, true, 0, 1, 2 },   // d = the KEY (imm 0) or 1 while there is one (imm 1)
    { "BCLOCK", K_B, K_NONE, K_KW, 4, false, true, 4, 2, 2 },    // phase over K b beats. 1 holds when stopped, 2 returns -1 before playback or when stopped
    { "VBANK", K_V, K_B, K_K, 10, false, true, 3, 127, 2 },      // V d = B a through imm & 63 band-passes, K b.. low Hz, high Hz, Q; imm + 64 two in cascade (a lane a stage)
    { "VENV", K_V, K_V, K_K, 3, false, false, 2, 0, 2 },         // V d = V a's envelopes; K b rise, K b+1 fall a sample
    { "VMUL", K_V, K_V, K_V, 2, false, false, 0, 0, 2 },               // V d = V a x V b
    { "VROT", K_V, K_V, K_K, 1, false, false, 0, 0, 2 },               // V d = V a turned by K b lanes
    { "VMIX", K_B, K_V, K_K, 1, false, true, 0, 1, 2 },          // B d = V a summed; imm 1 B d, d+1 panned by K b.. (two a lane)
    { "VLANE", K_B, K_V, K_NONE, 2, false, true, 0, 31, 2 },     // B d = V a's lane imm (once, not a lane)
    // ---- (version 3, 49.6) the frame instructions (MicroFrame.cpp): priced there by their spectrum's size (CONV by its
    // impulse's length), so 0 here. One block, after the vectors
    { "FFT", K_F, K_B, K_NONE, 0, false, false, 0, 0, 3 }, // Analyze a with a Hann window and a hop of one quarter frame.
    { "IFFT", K_B, K_F, K_NONE, 0, false, false, 0, 0, 3 }, // Reconstruct the signal with overlap-add, delayed by one frame.
    { "FBAND", K_F, K_F, K_K, 0, false, false, 4, 0, 3 }, // Scale bins between b and b+1 Hz by b+2 and all other bins by b+3.
    { "FCURVE", K_F, K_F, K_B, 0, false, false, 0, 0, 3 }, // Shape the spectrum with a curve from block b.
    { "FFREEZE", K_F, K_F, K_K, 0, false, false, 0, 0, 3 }, // Hold magnitudes while b exceeds 0.5, letting phases advance.
    { "FBLUR", K_F, K_F, K_K, 0, false, false, 0, 0, 3 }, // Smooth magnitudes over time. Set b from 0 to 0.999.
    { "FSHIFT", K_F, K_F, K_K, 0, false, false, 0, 0, 3 }, // Shift the spectrum by b bins, preserving phase alignment.
    { "FMORPH", K_F, K_F, K_K, 0, false, true, 2, NF - 1, 3 }, // Blend toward frame imm using b for magnitudes and b+1 for phases.
    { "FKEEP", K_F, K_F, K_K, 0, false, false, 0, 0, 3 }, // Keep the b loudest bins and silence the others.
    { "FROBOT", K_F, K_F, K_NONE, 0, false, true, 0, 1, 3 }, // Reset phases to zero for imm 0, or randomize them for imm 1.
    { "FVOCODE", K_F, K_F, K_K, 0, false, true, 0, NF - 1, 3 }, // Whiten a and apply the envelope of frame imm, smoothed over b bins.
    { "CONV", K_B, K_B, K_NONE, 0, false, true, 0, NIR - 1, 3 }, // Convolve with impulse imm in partitions of 64 samples.
    // ---- (version 4, spec 72) a per-sample region: SAMPLE's price the copies in and out each sample
    { "SAMPLE", K_NONE, K_NONE, K_NONE, 4, false, false, 0, 0, 4 }, // Start a region that runs once per sample.
    { "END", K_NONE, K_NONE, K_NONE, 0, false, false, 0, 0, 4 }, // Close the current per-sample region.
    { "QVAR", K_Q, K_K, K_K, 1, true, true, 0, 3, 4 }, // Design biquad d with frequency a Hz and Q b. Select low, high, all or band pass with imm 0 through 3.
    { "BSLIDE", K_B, K_KW, K_K, 4, false, false, 0, 0, 4 }, // Ramp from a to b over the render call, then store b in a.
    { "KCMP", K_KW, K_K, K_K, 1, true, true, 0, 3, 4 }, // Compare a and b. Modes 0 through 3 mean less than, at most, equal and unequal.
    { "BCMP", K_B, K_B, K_B, 2, false, true, 0, 3, 4 }, // Compare each pair of samples with the KCMP modes.
    { "KSEL", K_KW, K_K, K_K, 1, true, false, 0, 0, 4 }, // Copy a to d when b exceeds 0.5, otherwise keep d.
    { "DCUBIC", K_B, K_B, K_L, 18, false, false, 0, 0, 4 }, // Read delay line b with four-point interpolation. The delay in a is at least three samples.
    { "BQGATE", K_B, K_B, K_Q, 11, false, true, 0, 31, 4 }, // low four bits: gate buffer, bit 4: channel
    { "BSTEP", K_B, K_B, K_KW, 10, false, true, 9, 8191, 4 }, // d = a sequencer's stage + its place in it (0..1); a its stages a sample; K b.. place, stage, last pulse, last reset, the stage its pace is for, that pace, the stages that play (bits), timing, a value a stage; imm: pulse + 16 reset + 256 (stages - 1) + 4096 once
    { "BPICK", K_B, K_B, K_K, 3, false, true, 1, 63, 4 },     // d = K b + the stage of a (BSTEP's); imm: stages - 1 + 16 glide to the next. Or a gate: 32 + s while a is in stage s, 48 the first half of each
    { "BRECV", K_B, K_NONE, K_NONE, 2, false, true, 0, 7, 4 },      // d = the rack's input imm, from the patch it is a slot of
    { "BSEND", K_NONE, K_B, K_NONE, 2, false, true, 0, 15, 4 },     // a to the rack's output imm (8 to 15: its AUX OUTs, a left and a right each)
    { "BPOLES", K_B, K_B, K_KW, 104, false, true, 6, 262143, 4 },  // d = a through the ladder, its four stages and what goes into them mixed; K b.. as BLADDER's; imm: Hz + 16 resonance + 256 morph (blocks) + 4096 mixture (0..7) + 32768 the other (0..7), MORPH from one to the other
    { "BPHASER", K_B, K_B, K_KW, 60, false, true, 14, 1023, 4 },  // d = a through 4, 6, 8 or 12 all-pass stages, fed back; K b.. their twelve states, the last sample out, the second half's Hz times; imm: Hz + 16 feedback (blocks) + 256 (0..3)
    { "BRING", K_B, K_B, K_KW, 40, false, true, 12, 255, 4 },     // d = a, 1 / Hz ago, from a short line of the machine's own; K b.. loop low-pass, high-pass (2), the taps' sum, a spare, tone, six taps; imm: Hz + 16 feedback (blocks)
    { "BCHASE", K_B, K_B, K_KW, 24, false, true, 9, 63, 4 },      // d = a saw that chases a's pitch; K b.. place, error, detector, a's side, its own side, its square, lag, octaves, times; imm: Hz (block) + 16 detector (0..2)
    { "BCLEAN", K_B, K_B, K_K, 24, false, true, 0, 3, 4 },        // d = a through a hard curve, no false tones (Shaper.h's Near, 0.6 of a sample late); imm: 0 tanh, 1 BSAT's cubic, 2 cut flat at K b, 3 folded
    { "BSLOPE", K_B, K_B, K_KW, 14, false, true, 6, 16383, 4 },   // d = a followed no faster than K b+4 up and K b+5 down a sample; a trigger sends it to 1 and back, and it hears no other until it is there; K b.. value, stage, last trigger, what was left of the sample it ended in; imm: trigger + 16 up + 256 down (blocks, octaves faster) + 4096 there is an up + 8192 a down
    { "BRIDE", K_B, K_B, K_KW, 14, false, true, 14, 255, 4 },     // d = a car's place on a track of eight posts (post + how far to the next); a what pushes it; K b.. place, speed, last start, gravity, drag, the chain's speed, the eight heights; imm: brake + 16 start (blocks)
