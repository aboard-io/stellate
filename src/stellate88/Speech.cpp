#include "Speech.h"
#include "Glottis.h"
#include "Tract.h"
#include "VoxRealDurs.h"
#include "VoxV3Bands.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <cstdio>
#include <cstdlib>
#include "Maths.h"

namespace s88 {

namespace {
inline float rnd(uint32_t& s) { s = s * 1664525u + 1013904223u; return float(int32_t(s)) / 2147483648.f; } // -1..1
inline float gauss(uint32_t& s) { return (rnd(s) + rnd(s) + rnd(s) + rnd(s)) * 0.8660254f; } // ~N(0, 1), deterministic
inline float lerpf(float a, float b, float t) { return a + (b - a) * t; }
inline float smoothstep(float x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
constexpr float EMPH = 2.0f;     // KLATT's output stage: a lift in the highs
constexpr float AGC_REF = 1.63f; // the voiced power (at full voicing) that AH has at A3: what the vowels are evened to
constexpr float SRC_GAIN = 0.42f; // the PULSE tables (unit power from 300 Hz to 4 kHz) to the level the tract was tuned for
constexpr float LEN_REF = 17.5f; // cm: the tract the phoneme table's formants are for (an adult male's)
constexpr float TUBE_GAIN = 0.55f; // TUBE's radiated sound to KLATT's level (the AGC evens the rest)
constexpr float TUBE_ASP = 0.6f;  // the aspiration into the tube's glottis
constexpr float FOF_GAIN = 4.5f;  // FOF's grains to KLATT's level
constexpr float FOF_LO = 1.0f;    // FOF's source below F1 (the fundamental) to KLATT's
// each engine's level against a saw's (the fits took 2..5 dB off: the slower AGC, the pulsed breath, the onset)
constexpr float ENGINE_TRIM[SE_COUNT] = { 1.29f, 1.51f, 1.57f, 1.82f, 1.45f, 1.f };
// SUNG's output (the harmonics' power 1 at the table's mid level) to the level the other engines sing at
constexpr float SUNG_GAIN = 1.36f;
// SUNG's BREATH (docs/VOICE.md 6.1): the middle's share of the breathy singers (0.8: the take liked, measured, 87 % of
// the way from the clear voice), the air over them at 100 (times the noise's power, less 1), the vibrato a breathy
// voice keeps (its depth times 1 - this times the breathiness: the take sang nearly straight)
constexpr float SUNG_BREATH_MID = 0.8f, SUNG_AIR_TOP = 1, SUNG_VIB_BREATH = 0.6f;
// SPOKEN's tune (docs/VOICE.md 7.5, fitted to the references' measured F0): a content word's stressed syllable rises
// SPK_ACC semitones and comes back within it; the phrase falls SPK_DECL semitones a second (for at most SPK_DECL_S
// seconds); its last note falls 4 semitones as it ends (STYLES' fallSt)
constexpr float SPK_ACC = 3.f, SPK_DECL = 3.5f, SPK_DECL_S = 2.5f;
// a voiced stop's closure spoken: its voice bar 14 dB down (the rules' bar ran 55..60 ms at 11 dB under the vowel,
// heard as a nasal; the references' voiced stops start within 5..25 ms of the release: docs/VOICE.md 6.3)
constexpr float SPK_BREATH = 0.f; // (speaking: the breath's share of BREATH's. The air over 70 stays)
constexpr float SPK_BAR = 0.2f;
// spoken frication by class, and a voiced fricative's voice (docs/VOICE.md 7.3)
constexpr float SPK_FRIC_SH = 1.78f, SPK_FRIC_F = 1.08f, SPK_FRIC_S = 1.34f, SPK_VFRIC = 0.35f;
// a spoken syllable shorter than SPK_SYL_MS has its consonants quicker, by up to SPK_CONS_MAX (connected speech pacing)
constexpr float SPK_SYL_MS = 340, SPK_CONS_MAX = 2.4f;
// SUNG's onsets and joins as the singers' (docs/VOICE.md 4.2, build/s88voicefit onsets): the swell twice as long (a
// fresh note's rise, 20 dB under to 3 under, was 75..110 ms where the singers take 175..255 at mid effort), its first
// periods breathier (their first 30 ms 15..20 dB under their steady HNR, SUNG's 5), a legato move faster (10..90 % in
// 55..75 ms, SUNG took 80..150), its dip shallower
constexpr float SUNG_ONSET_K = 2.f, SUNG_ONSET_AIR = 5.f;
// (pass three: the move 2 times the choir's, not 1.6. At 1.6 a tenor's join took 105 ms against the singers' 55..75,
// and the level fell 3.7..4 dB through it where theirs falls 2..2.5: at 2, 65..70 ms and 1.4..2.2 dB, docs/VOICE.md 5.3.
// The dip's own depth hardly moved it: 0.55 against 0, 0.3 dB)
constexpr double SUNG_MOVE_K = 2.0;
constexpr float SUNG_DIP_K = 0.35f; // (and the level's own dip through a move: 2.0..2.5 dB as singers)
// SUNG's vibrato as uneven as the singers' (its extent's CV cycle to cycle 0.22..0.45 by type, its rate's 0.10..0.12;
// the choir's generic one gave 0.18 and 0.04)
constexpr float SUNG_VIB_EXT = 1.7f, SUNG_VIB_RATE = 3.f;
constexpr float SUNG_FRIC = 2.f;
// (the shared level swing to add, an amplitude a semitone of vibrato: bass, tenor, alto, soprano, docs/VOICE.md 5.2)
constexpr float SUNG_LV_SWING[4] = { 0.14f, 0.13f, 0.03f, 0.11f };
constexpr float SUNG_BURST = 1.f, SUNG_ASP = 0.42f; // (the H at 0.6: 0.25 of the vowel's amplitude, 12 dB under)
 // (the rules' frication reaches 0.3..0.6 of full: the measured S and SH at their level)
constexpr float CUBE_GAIN = 3.2f; // the SUNG VOWEL CUBE's frames (peak 0.95) to the voiced power KLATT's vowels have (the AGC evens the rest)
// the SUNG VOWEL CUBE's registers (its X: tools/make_sung_cube.py's NOTES, E2 .. C6)
constexpr float SUNG_NOTES[8] = { 40, 46, 53, 59, 65, 71, 78, 84 };
// the pitch's fine fluctuation (ENGINE-REVIEW 5): FLUTTER, Klatt and Klatt's (JASA 1990, KLSYN88) three incommensurate
// sines, F0 x (1 + FLUTTER x their sum) (Klatt's FL about 7: 3 cents RMS, 7 at most), in place of 30% of the white jitter
// (JITTER_K); the drift's walk (DRIFT_SD: 3.5 cents SD on a held note, Saitou's fine
// fluctuation, a singer's held note wandering several cents); the vibrato's rate rising 10% over two seconds of a held
// note (Prame, JASA 1994)
constexpr double FLUTTER = 0.0014;
constexpr float JITTER_K = 0.7f, VIB_RISE = 0.14f;
// the drift: a walk pulled home over DRIFT_TAU seconds, DRIFT_SD cents SD when it has settled (sigma sqrt(tau / 2)); a
// held note's own slope, SLOPE_SD cents a second SD, flattening after SLOPE_S seconds (a singer sags or climbs from where
// they started; the singers measured about twice it, 4.7 cents a second median, a tenor's 7.8, but so much put a held
// note's mean 10..15 cents off the note and the triads' just tuning under it: half of it, for now); and the wander, two swings of each note's own (0.4..0.9 Hz, WANDER_C cents each). The slope and the
// wander the classic types' (TYPE_FIT), less with EVEN (VIB REGULARITY): at 100 a third of them.
// (the walk alone, 3.5 cents over 1.5 s, measured 0.9..1.9 cents of wander in a held note against the singers' 3.2, and
// 1.2 cents a second of drift against their 4.7: docs/VOICE-MEASURED.md, reason 8. A walk wide and slow enough for those
// put a held note's mean 10..15 cents off, 2026-12-15)
constexpr float DRIFT_TAU = 1.5f, DRIFT_SD = 3.5f, DRIFT_SIGMA = DRIFT_SD / 100 / 0.8660254f, WANDER_C = 2.6f, SLOPE_SD = 4.f, SLOPE_S = 1.5f;
// the singers measured (docs/VOICE-MEASURED.md), as the engine's model takes them:
//  - a fresh vowel swells in over ONSET_MS (softer slower), and a word's end goes out over RELEASE_MS, not a gate's
//    15..40 ms (attack 170 ms, decay 88 ms measured, 10..90 %);
//  - a fresh note's pitch comes in from either side (STYLE's scoopUp of them from above), settling over about 175 ms;
//  - a move between notes: slower up than down, each its own speed, a preparation against the move first (Saitou,
//    Unoki and Akagi 2005: a second-order system, damped about 0.54; the preparation a second input), and the level
//    dipping a little as it goes (2.7 dB measured);
//  - EFFORT moves the level LEVEL_DB each way (forte against pp 10 dB measured), the colour less than it did
//  - the aspiration leaks through the closed phase (ASP_LEAK): a breath, not a chuff a period;
//  - in song the consonants are quicker (CONS_K: gaps of 50 ms measured, 75..91 sung)
constexpr float ONSET_MS = 400, RELEASE_MS = 150, LEVEL_DB = 9.f, ASP_LEAK = 0.5f, CONS_K = 1.25f;
// the noise of the consonants (frication and bursts) against the vowels: the S and SH of a sung phrase measured -20 dB
// (4-8 kHz at their loudest against the phrase's vowels) where VocalSet's excerpts are -13.7 and the pop a cappellas -6
// (tools/voice_words.mjs, docs/VOICE-MEASURED.md section 8): up 7 dB, and with EFFORT's level by half (louder singing
// spits its consonants louder too, not as much louder as its vowels)
constexpr float FRIC_LIFT = 2.2f, TUBE_FRIC_LIFT = 2.2f;
// the AIR: KLATT's five formants and FOF's grains leave nothing over 4 kHz (4-8 kHz -70 and -54 dB against the whole on
// AH, where VocalSet's straight vowels have -16..-38 and the pop a cappellas' -30: the higher formants the cascade lacks,
// a cascade's higher-pole correction). The voiced source (with its breath) over 3.5 kHz, added at this much
constexpr float AIR_K = 5.f, AIR_HZ = 3500;
constexpr float RING_GAIN = 11.f, ASP_NORM = 0.6f;
// the singer's formant as a resonance of its own (the epilarynx's), excited by the voiced source beside the vowel's
// tract, not a lift on the tract's output: a lift multiplied what each vowel already had near 3 kHz (EE 5 dB over the
// singers, OO 14..31 under them, and an SH or an S lifted with it). Each engine's source against its output
// (docs/VOICE-MEASURED.md, the second pass)
// (three resonances on F3..F5, each at least RING_BW wide, alternate in sign as a parallel synthesiser's are: one wide
// band rang out in half a millisecond, a click a period, its noise read as a chuff: excitation 3.9 against the
// singers' 2.1)
constexpr float RING_SRC[SE_COUNT] = { 3.5f, 3.2f, 2.5f, 1.1f, 1.2f, 0.f }, RING_BW = 60; // (SUNG: the measured envelope has the singer's own)
// the ring's fall above RING_HI Hz (the sopranos' high notes ring little; it was 350, the women short at forte), its
// fall with EFFORT (octaves over 50), TWANG's share of the ring's bands
constexpr float RING_HI = 450, RING_EFF = 0.3f, TWANG_RING = 0.35f;
constexpr float PREP_ST = 0.3f, DIP = 0.3f, DIP_MS = 110;
// the second pass (docs/VOICE-MEASURED.md, section 7):
//  - a straight tone is not dead straight: the singers' "straight" long tones hold a small irregular wobble at the
//    vibrato's rate, 6 cents (half peak to peak, median over 19 singers): STRAIGHT_ST semitones, the classic types';
//  - a voiced consonant pulls the pitch down (the tract closing lowers the pressure across the glottis): the singers'
//    pitch at a voiced dip's floor is 48 cents under the vowel's (CONS_DIP_ST, over CONS_DIP_MS);
//  - a word that opens on consonants reaches its new pitch by its vowel, not a vowel's length after it: the singers'
//    first 30 ms after a consonant sit 0..20 cents off the note, the engine's were 40..160 under it (LEAD_K: the move's
//    speed, in radians over the consonants' length, and no preparation in the consonant);
//  - a breathy voice keeps its second harmonic (a gap left open at the back of the glottis, not a lax fold): BREATH
//    over 30 lowers Rd's ceiling to BREATHY_RD, and each engine's own breath noise is matched to the singers' HNR
//    (BREATH_E, on the breath over 30)
constexpr float STRAIGHT_ST = 0.06f, CONS_DIP_ST = 0.4f, CONS_DIP_MS = 30, LEAD_K = 1.5f, BREATHY_RD = 1.6f;
// (FOF's 1.8 left its breathy voice 26..27 dB HNR against the singers' 17.5..24.5: 3.4)
constexpr float BREATH_E[SE_COUNT] = { 1.f, 2.2f, 3.4f, 0.4f, 0.8f, 1.f };
// the voice types' fits (BASS, TENOR, ALTO, SOPRANO): their own ring (the singer's formant, 0..1, under RING), Rd, how
// far EFFORT moves Rd (octaves over 50), how fast they move up and down between notes (times LEGATO's), how much they
// prepare a move, their onset's and their release's lengths (times ONSET_MS, RELEASE_MS), a held note's drift (times
// SLOPE_SD) and its wander (times WANDER_C). Each from the singers of that type measured: the tenors and sopranos move
// slowly, upward most; the altos quickly both ways; the men drift most, the tenors wander most
struct TypeFit { float ring, rd, effRd, up, down, prep, onset, release, drift, wander; };
constexpr TypeFit TYPE_FIT[4] = { { 0.6f, 0.85f, 1.0f, 0.48f, 0.62f, 1.0f, 1.0f, 1.4f, 1.5f, 1.15f }, { 0.6f, 1.05f, 1.0f, 0.34f, 0.4f, 0.75f, 1.0f, 1.7f, 1.65f, 1.9f },
                                  { 0.2f, 0.8f, 0.5f, 0.8f, 0.6f, 0.75f, 0.9f, 2.1f, 0.8f, 1.1f }, { 0.55f, 2.1f, 0.5f, 0.36f, 0.3f, 1.0f, 0.9f, 0.95f, 0.95f, 1.0f } };

// STYLE (docs/VOICE-POP.md): how the same singer uses the voice, a profile over the voice type's fit. CLASSICAL holds the
// fit to the classical singers (docs/VOICE-MEASURED.md); POP the fit to the pop a cappellas (VOICE-POP.md section 3:
// vibrato half as wide, late in the note and on fewer notes, scoops twice the size and more often from below, fall-offs
// at phrase ends, no singer's formant, faster onsets); the sub-styles their own sets of the same values. Each field:
//  vibK the vibrato's depth (times the type's), vibLate its onset as a share of the note's length (0: VIB DELAY from the
//  word, carried through legato notes, the classical way), vibChance the share of notes given any, vibIrreg how uneven
//  it is (times), straightK the wobble under a straight note (times STRAIGHT_ST);
//  scoopK a fresh note's scoop (times the classical 3.4 / 100 semitones a SCOOP unit), scoopUp the share from above,
//  scoopLeg the share of legato notes scooped into, settleHz a fresh note's settling, onsetK the vowel's swell (times
//  ONSET_MS), glottal the share of vowel onsets struck hard (the folds closed first);
//  fryOn the share of phrase onsets that start in creak (fryOnMs long), fryOff the share of phrase ends that go into it;
//  fall the share of phrase ends that fall off (fallSt semitones), bend the share of long notes bent up in the middle;
//  ringK the type's own singer's formant (times), twang (0..1: the epilarynx narrowed the pop way, VOICE-POP 4.4.4),
//  rdK Rd (times), effort and open added, breath added (0..1);
//  rasp (0..1: a valve over the glottis on loud notes), raspFree (0 at f0 / 2, 1 free and irregular);
//  tune (0..1, to the song's key), retuneMs; flip the share of onsets and leaps that break up into falsetto and back;
//  dblDb, dblMs: a double take under a solo singer (0: none), its level and its lag;
//  diph where in the note a diphthong's glide begins (1: at the release, the classical way); inhale a breath before a
//  phrase when BREATH SYNC is 0 (its scale)
} // namespace
struct StyleFit {
    float vibK, vibLate, vibChance, vibIrreg, straightK;
    float scoopK, scoopUp, scoopLeg, settleHz, onsetK, glottal;
    float fryOn, fryOnMs, fryOff;
    float fall, fallSt, bend;
    float ringK, twang, rdK, effort, breath, open;
    float rasp, raspFree, tune, retuneMs, flip, dblDb, dblMs, diph, inhale;
};
namespace {
// (from VOICE-POP.md tables 3.1, 4.2 and 4.3, then fitted by tools/voice_style.mjs against the pop a cappellas:
// docs/VOICE-POP.md section 7)
constexpr StyleFit STYLES[SS_COUNT] = {
    // CLASSICAL: the first pass's fit, held notes with vibrato 0.67..0.91, some legato notes scooped into
    { 1.f, 0.f, 0.9f, 1.f, 1.f,   1.f, 0.6f, 0.25f, 1.8f, 1.f, 0.f,     0.f, 0.f, 0.f,       0.f, 0.f, 0.f,     1.f, 0.f, 1.f, 0.f, 0.f, 0.f,      0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 1.f, 22.f },
    // POP: half the extent, a third of the way into the note, on 0.6 of them; scoops of 90..110 cents, 45 % from below
    { 0.5f, 0.35f, 0.6f, 1.8f, 0.7f, 1.9f, 0.35f, 0.45f, 1.5f, 0.4f, 0.3f, 0.12f, 60.f, 0.1f,  0.35f, 1.2f, 0.1f, 0.35f, 0.2f, 1.12f, -3.f, 0.06f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.05f, 0.f, 0.f, 0.8f, 18.f },
    // INTIMATE: breathy, close and quiet, nearly straight, a breath and a creak at the ends, a double in the wash
    { 0.3f, 0.5f, 0.4f, 1.8f, 0.5f, 1.5f, 0.3f, 0.4f, 1.4f, 0.5f, 0.f,  0.2f, 90.f, 0.3f,   0.3f, 1.f, 0.05f,   0.f, 0.f, 1.7f, -22.f, 0.3f, 0.f,   0.f, 0.f, 0.f, 0.f, 0.f, -8.f, 30.f, 0.75f, 30.f },
    // BELT: chest, loud, H2 strong (F1 up), twang, the vibrato late and on half the notes, hard onsets
    { 0.55f, 0.5f, 0.5f, 1.5f, 0.7f, 1.5f, 0.35f, 0.35f, 1.6f, 0.3f, 0.6f, 0.f, 0.f, 0.f,   0.2f, 1.f, 0.05f,   0.35f, 0.55f, 0.62f, 35.f, -0.05f, 35.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.85f, 25.f },
    // SOUL: big scoops from below, deep falls, a wide late vibrato on most notes, grit on the loud ones, bends
    { 0.75f, 0.4f, 0.8f, 2.f, 0.7f,  3.f, 0.15f, 0.7f, 1.3f, 0.35f, 0.4f, 0.15f, 50.f, 0.1f,  0.5f, 3.f, 0.35f,   0.35f, 0.3f, 0.75f, 20.f, 0.f, 15.f, 0.18f, 0.f, 0.f, 0.f, 0.15f, 0.f, 0.f, 0.8f, 25.f },
    // ROCK: pushed, rasp, creaky onsets, little vibrato, falls, a double under it
    { 0.35f, 0.6f, 0.4f, 2.f, 0.7f,  1.9f, 0.3f, 0.45f, 1.5f, 0.3f, 0.6f, 0.45f, 75.f, 0.1f,  0.5f, 1.5f, 0.1f,   0.35f, 0.4f, 0.68f, 25.f, 0.05f, 15.f, 0.5f, 0.5f, 0.f, 0.f, 0.05f, -9.f, 25.f, 0.8f, 25.f },
    // TUNED: pitch corrected to the key in 5 ms (the effect), no scoops, a tight double
    { 0.3f, 0.6f, 0.3f, 1.f, 0.f,    0.f, 0.5f, 0.f, 3.f, 0.4f, 0.2f,   0.f, 0.f, 0.f,      0.f, 0.f, 0.f,      0.2f, 0.2f, 1.f, 0.f, 0.05f, 0.f,    0.f, 0.f, 1.f, 5.f, 0.f, -4.f, 15.f, 0.8f, 15.f },
    // COUNTRY: twang (not the nose), speech's vowels, a cry (the flip), a light late vibrato
    { 0.45f, 0.4f, 0.6f, 1.6f, 0.7f, 2.f, 0.3f, 0.5f, 1.5f, 0.4f, 0.3f, 0.05f, 60.f, 0.2f,  0.4f, 1.5f, 0.1f,   0.1f, 0.65f, 0.9f, 0.f, 0.03f, 5.f, 0.f, 0.f, 0.f, 0.f, 0.3f, 0.f, 0.f, 0.75f, 20.f },
    // FLAT and SPOKEN (docs/VOICE.md 6): speech, not song. No vibrato, wobble, scoop, creak or singer's formant, the
    // onsets a word's (a quarter of the sung swell), the diphthongs gliding through the vowel. SUNG speaks through the
    // rules' tract (Sung.h's speech). FLAT on the note's pitch; SPOKEN with speech's tune over it (an accent on a
    // stressed word, each word falling, the phrase drifting down, its end falling 3 semitones)
    { 0.f, 0.f, 0.f, 1.f, 0.f,       0.f, 0.f, 0.f, 3.f, 0.25f, 0.1f,   0.f, 0.f, 0.f,       0.f, 0.f, 0.f,     0.f, 0.f, 1.f, 0.f, 0.f, 0.f,      0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.5f, 0.f },
    { 0.f, 0.f, 0.f, 1.f, 0.f,       0.f, 0.f, 0.f, 3.f, 0.25f, 0.1f,   0.f, 0.f, 0.f,       1.f, 4.f, 0.f,     0.f, 0.f, 1.f, 0.f, 0.f, 0.f,      0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.5f, 0.f },
};
// the characters: CLASSICAL's numbers with its gestures off (they keep their own behaviour)
constexpr StyleFit CHAR_STYLE = { 1.f, 0.f, 1.f, 1.f, 1.f, 1.f, 0.6f, 0.f, 1.8f, 1.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 1.f, 0.f, 1.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 0.f, 1.f, 0.f };
// the parts' own constants: a legato scoop's approach (s: exponential, Larrouy-Maestri and Pfordresher's 6.8 a second),
// a flip's length (ms) and pitch (semitones), a note's own intonation (cents SD: the singers' held notes sit 13..20 cents
// off the grid), the creak's rate (Hz, 40..90 measured; the women's higher), the harmonics swept by the vibrato (the
// source's level and Rd move with the pitch: a singer's breath pulses with it, docs/VOICE-MEASURED.md section 7, 1)
constexpr float GEST_TAU = 0.147f, FLIP_MS = 55, NOTE_SD = 3, VIB_AM = 0.11f, VIB_RD = 0.14f;
// a hard (glottal) onset's pressed first periods (ms); a choir's singers' own drift against the shared (times); the
// breath a style takes by default against BREATH SYNC's (its level); EFFORT's pull on Rd (times the type's: the source
// brightened too fast with level, SPR 6..14 dB per 10 dB against the singers' 0..6)
constexpr float GLOT_MS = 35, SLOPE_OWN = 0.35f, INHALE_DEF = 0.75f, EFF_RD_K = 0.8f;

// formant transitions (ms) between two kinds of segment, as Klatt's rules have them roughly
float transMs(char a, char b) {
    auto has = [&](char k) { return a == k || b == k; };
    if (has('P')) return 0;
    if (has('S') || has('G')) return 70;
    if (has('N')) return 20;
    if (has('C') || has('B') || has('A')) return 45;
    if (has('F')) return 40;
    return 60;
}
float spokenTransMs(char a, char b) {
    auto has = [&](char k) { return a == k || b == k; };
    if (has('P')) return 0;
    if (has('G')) return 48;
    if (has('S')) return 48;
    if (has('C') || has('B') || has('A')) return 44;
    if (has('F')) return 36;
    if (has('N')) return 30;
    return 52;
}
bool vowelish(char k) { return k == 'V' || k == 'G'; }

void arc(float x, float out[3]) { // -1 (IY) .. +1 (UW) along the vowel arc
    static const float F[5][3] = { { 280, 2250, 2890 }, { 550, 1770, 2490 }, { 710, 1100, 2540 }, { 590, 880, 2540 }, { 310, 870, 2250 } };
    const float p = (std::clamp(x, -1.f, 1.f) + 1) / 2 * 4;
    const int i = std::min(3, int(p));
    const float f = p - float(i);
    for (int k = 0; k < 3; ++k) out[k] = F[i][k] + (F[i + 1][k] - F[i][k]) * f;
}

// (the voice types, their tracts, ranges, breath, vibrato and wobble: Model.cpp, voiceTypeInfo)

// JUST: cents from equal temperament to the just ratio, for a tone `rel` semitones over the chord's root; tones: the
// chord's intervals (bit i: i semitones over the root). A dominant seventh is 7/4 (the barbershop seventh), a minor
// seventh over a minor third 9/5, a diminished fifth over a minor third 7/5, an augmented fifth 25/16.
float justCents(int rel, int tones) {
    const bool min3 = tones & (1 << 3), maj3 = tones & (1 << 4), b7 = tones & (1 << 10), dim5 = tones & (1 << 6), aug5 = tones & (1 << 8), p5 = tones & (1 << 7);
    switch (((rel % 12) + 12) % 12) {
    case 0: return 0;
    case 1: return 11.73f;                                  // 16/15
    case 2: return 3.91f;                                   // 9/8
    case 3: return 15.64f;                                  // 6/5
    case 4: return -13.69f;                                 // 5/4
    case 5: return -1.96f;                                  // 4/3
    case 6: return min3 && dim5 ? -17.49f : -9.78f;         // 7/5 in a diminished chord, else 45/32
    case 7: return 1.96f;                                   // 3/2
    case 8: return maj3 && aug5 && !p5 ? -27.37f : 13.69f;  // 25/16 in an augmented chord, else 8/5
    case 9: return -15.64f;                                 // 5/3
    case 10: return maj3 && b7 ? -31.17f : min3 ? 17.60f : 3.91f; // 7/4, 9/5, 16/9
    default: return -11.73f;                                // 15/8
    }
}
} // namespace

float Choir::lenOfType(int vt) { return voiceTypeLen(vt); }
float styleInhale(int style, int vt) { return vt >= 0 && vt < 4 ? STYLES[std::clamp(style, 0, SS_COUNT - 1)].inhale : 0.f; }

PeriodTapFn periodTap = nullptr;
void* periodTapCtx = nullptr;
const CopyDrive* copyDrive = nullptr;

void Reso::set(double f, double bw, double sr, bool anti) {
    f = std::min(f, sr * 0.47);
    const double T = 1 / sr;
    const double C = -s88m::exp(-2 * PI * bw * T), B = 2 * s88m::exp(-PI * bw * T) * s88m::cos(2 * PI * f * T), A = 1 - B - C;
    if (!anti) { a = float(A); b = float(B); c = float(C); }
    else { a = float(1 / A); b = float(-B / A); c = float(-C / A); }
}

void Bp::set(double f, double bw, double sr) {
    f = std::min(f, sr * 0.47);
    const double r = s88m::exp(-PI * bw / sr);
    b = float(2 * r * s88m::cos(2 * PI * f / sr));
    c = float(-r * r);
    g = float((1 - r * r) / 2);
}

namespace {
// Exact 12-dim articulatory feature vector matching tools/vox2_train/extract_and_train.py ART_MAP:
// [isVowel, vHeight, vBack, vRound, isStop, isFric, isNasal, isLiquid, isGlide, isVoiced, place, isPause]
void fillArtCode(const char* k, char kind, float out[12]) {
    static const float PAU[12] = { 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5f, 1 };
    if (!k || !k[0] || kind == 'P' || std::strcmp(k, "_") == 0) {
        std::memcpy(out, PAU, sizeof(PAU)); return;
    }
    auto set = [&](float a, float b, float c, float d, float e, float f,
                   float g, float h, float i, float j, float l, float m) {
        out[0]=a; out[1]=b; out[2]=c; out[3]=d; out[4]=e; out[5]=f;
        out[6]=g; out[7]=h; out[8]=i; out[9]=j; out[10]=l; out[11]=m;
    };
    if (std::strcmp(k, "IY") == 0) { set(1, 1.00f, 0.10f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "IH") == 0) { set(1, 0.80f, 0.20f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "EY") == 0) { set(1, 0.65f, 0.20f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "EH") == 0 || std::strcmp(k, "E") == 0) { set(1, 0.45f, 0.25f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "AE") == 0) { set(1, 0.15f, 0.30f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "AA") == 0) { set(1, 0.05f, 0.80f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "AO") == 0) { set(1, 0.35f, 0.90f, 1, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "OH") == 0 || std::strcmp(k, "OW") == 0) { set(1, 0.55f, 0.90f, 1, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "UH") == 0) { set(1, 0.75f, 0.75f, 1, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "UW") == 0) { set(1, 0.95f, 0.95f, 1, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "AH") == 0) { set(1, 0.35f, 0.60f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "AX") == 0) { set(1, 0.50f, 0.50f, 0, 0, 0, 0, 0, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "ER") == 0) { set(1, 0.55f, 0.55f, 0.3f, 0, 0, 0, 1, 0, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "AY") == 0) { set(1, 0.25f, 0.55f, 0, 0, 0, 0, 0, 1, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "AW") == 0) { set(1, 0.25f, 0.75f, 0.5f, 0, 0, 0, 0, 1, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "OY") == 0) { set(1, 0.45f, 0.65f, 0.5f, 0, 0, 0, 0, 1, 1, 0.5f, 0); return; }
    if (std::strcmp(k, "P") == 0)  { set(0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.00f, 0); return; }
    if (std::strcmp(k, "B") == 0)  { set(0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.00f, 0); return; }
    if (std::strcmp(k, "T") == 0)  { set(0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.50f, 0); return; }
    if (std::strcmp(k, "D") == 0 || std::strcmp(k, "DX") == 0) { set(0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.50f, 0); return; }
    if (std::strcmp(k, "K") == 0)  { set(0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1.00f, 0); return; }
    if (std::strcmp(k, "G") == 0)  { set(0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1.00f, 0); return; }
    if (std::strcmp(k, "CH") == 0) { set(0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0.65f, 0); return; }
    if (std::strcmp(k, "J") == 0)  { set(0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0.65f, 0); return; }
    if (std::strcmp(k, "F") == 0)  { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.10f, 0); return; }
    if (std::strcmp(k, "V") == 0)  { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.10f, 0); return; }
    if (std::strcmp(k, "TH") == 0) { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.35f, 0); return; }
    if (std::strcmp(k, "DH") == 0) { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.35f, 0); return; }
    if (std::strcmp(k, "S") == 0)  { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.50f, 0); return; }
    if (std::strcmp(k, "Z") == 0)  { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.50f, 0); return; }
    if (std::strcmp(k, "SH") == 0) { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.72f, 0); return; }
    if (std::strcmp(k, "ZH") == 0) { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.72f, 0); return; }
    if (std::strcmp(k, "H") == 0)  { set(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1.00f, 0); return; }
    if (std::strcmp(k, "M") == 0)  { set(0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0.00f, 0); return; }
    if (std::strcmp(k, "N") == 0)  { set(0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0.50f, 0); return; }
    if (std::strcmp(k, "NG") == 0) { set(0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1.00f, 0); return; }
    if (std::strcmp(k, "L") == 0)  { set(0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0.50f, 0); return; }
    if (std::strcmp(k, "R") == 0)  { set(0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0.65f, 0); return; }
    if (std::strcmp(k, "W") == 0)  { set(0, 0.80f, 0.90f, 1, 0, 0, 0, 0, 1, 1, 0.00f, 0); return; }
    if (std::strcmp(k, "Y") == 0)  { set(0, 0.90f, 0.10f, 0, 0, 0, 0, 0, 1, 1, 0.70f, 0); return; }
    std::memcpy(out, PAU, sizeof(PAU));
}
void fillArtFeat(const Seg& sg, float out[12]) {
    fillArtCode(sg.k, sg.kind, out);
}
} // namespace

void Choir::start(const Seg* s, int count, int holdIdx, bool rel, const ChoirSetup& su, double rate) {
    const bool legato = on && !fin; // a word sung straight on from the last: no gap, the filters keep ringing
    sing::pulseTables();               // (built already: Engine::prepare)
    // a new word (not legato) starts clean: nothing of what this voice sang before (its last control block, the inhale's
    // filter) carries into it, so a note sounds the same whichever voice sings it
    if (!legato) { c = ChoirCtl(); inhaleBp = Bp(); }
    segs = s;
    nsegs = std::max(1, count);
    hold = holdIdx;
    released = rel;
    fin = false;
    on = true;
    sr = rate;
    sungPkK = float(s88m::exp(-1.0 / (0.3 * rate))); sungTailK = float(s88m::exp(-1.0 / (0.018 * rate))); sungBarA = float(1 - s88m::exp(-1.0 / (0.003 * rate)));
    frameLen = sr * 0.01;
    frameAt = 0;
    ageMs = legato ? ageMs : 0;
    if (!legato) ++notesSung;
    const double lastNoteMs = noteMs;
    noteMs = 0;
    type = std::clamp(su.voiceType, 0, VT_COUNT - 1);
    const VoiceTypeInfo& ti = su.voice != nullptr ? *su.voice : voiceTypeInfo(type);
    buzz = ti.buzz; unvoiced = ti.unvoiced;
    n = std::clamp(std::max(su.singers, ti.minSingers), 1, maxSingers);
    stepMs = 10 * std::max(0.1f, su.rate / 100) * ti.speed;
    transK = std::clamp(su.glide / 35, 0.2f, 4.f);
    breath = ti.breath;
    jitter = ti.jitter * JITTER_K;
    shimmer = ti.shimmer;
    vibD = ti.vibDepth;
    vibR = ti.vibRate;
    wobble = ti.wobble;
    relAge = 0;
    sharp = ti.sharp; nasalT = ti.nasal; round = ti.round; bounce = ti.bounce; apart = ti.apart; cackle = ti.cackle;
    press = ti.press; growlT = ti.growl; whistleT = ti.whistle; flip = ti.flip; snap = ti.snap; cubeReg = ti.cubeReg;
    if (snap) vibD = 0;
    tailMs = ti.tail; fading = false; fadeLeft = 0; fadeG = 1;
    keepLo = ti.keep ? ti.lo : -1;
    keepHi = ti.hi;
    foldSet = false; // (a character's octave, found from the note's pitch at its first control block)
    gain = 1 / std::sqrt(float(n)); // singers apart in pitch and phase add in power, as unison does
    if (ti.gain != 1) gain *= ti.gain;
    // (the AGC follows phrases, not the vibrato's cycles: at 60 and 90 ms it flattened the level a vibrato moves)
    agcPw = float(1 - s88m::exp(-1 / (0.12 * sr)));
    agcK = float(1 - s88m::exp(-16 / (0.2 * sr))); // (a control block of 16)
    nrng = su.seed * 747796405u + 2891336453u;
    // (the note's own: whether its end falls off, whether it ends in creak; the choir's together)
    fallDraw = (rnd(nrng) + 1) / 2;
    fryOffDraw = (rnd(nrng) + 1) / 2;
    // the syllable's envelope, 15..40 ms: slower with a slow glide, faster when the words come fast (a consonant's own
    // edges); a word's end goes out over about 100 ms (a vowel's: it holds the length it has)
    atkMs = std::clamp(22.f * std::sqrt(transK) / std::sqrt(std::max(0.25f, su.rate / 100)), 15.f, 40.f);
    relMs = std::clamp(RELEASE_MS * std::sqrt(transK) / std::sqrt(std::max(0.25f, su.rate / 100)), 40.f, 200.f);
    const bool classic = type < 4 && !ti.buzz && !ti.unvoiced;
    {
        const TypeFit tf = classic ? TYPE_FIT[type] : TypeFit { 0, 1, 1.3f, 0.55f, 0.8f, 1, 1, 1, 0, 0 }; // (the characters as they were: the walk alone)
        classicT = classic;
        // STYLE: the profile (a classic type's; the characters keep their own ways)
        style = classic ? std::clamp(su.style, 0, SS_COUNT - 1) : int(SS_CLASSICAL);
        sty = classic ? &STYLES[style] : &CHAR_STYLE;
        ringT = tf.ring * sty->ringK; rdT = tf.rd; effRdT = tf.effRd * EFF_RD_K; upT = tf.up; downT = tf.down; prepT = tf.prep; onsetT = tf.onset * sty->onsetK; driftT = tf.drift; wanderT = tf.wander; zetaT = classic ? 1.15f : 0.7f;
        relMs = std::clamp(relMs * tf.release, 40.f, 300.f);
        twangT = sty->twang;
        lenMs = su.lenMs;
        key = su.key;
        scale = su.scale;
    }
    // DOUBLE (a style's): a solo singer's second take under it, its own timing and pitch, the lead at full
    const bool dbl = classic && sty->dblDb < 0 && n == 1 && (!legato || sg[1].isDouble);
    if (dbl) { n = 2; gain = ti.gain; }
    // the consonants before the word's first vowel, as sung (ms): its pitch move lands by the vowel
    leadMs = 0;
    spoken = style == SS_FLAT || style == SS_SPOKEN;
    // (spoken, the transitions are the rules' own, Klatt's 45..70 ms: GLIDE is the pitch's, and at 0 it made them 12 ms)
    if (spoken) {
        transK = 1;
        relMs = std::clamp(45.f / std::sqrt(std::max(0.25f, su.rate / 100)), 25.f, 70.f);
    }
    if (su.phrase || !legato) spkAge = 0;
    spkAcc = style == SS_SPOKEN && su.content && (su.stress == 1 || (su.stress < 0 && hold >= 0 && hold < nsegs && std::strcmp(segs[hold].k, "AX") != 0)) ? SPK_ACC : 0.f;
    if (hold >= 0) for (int k = 0; k < nsegs && !vowelish(segs[k].kind); ++k) leadMs += segs[k].dur / CONS_K;
    // BREATH SYNC: a phrase after a rest starts with a breath in, as long as the sequencer started the note early for it
    // (at 0, the style's own: half the singers measured breathe audibly before a phrase, docs/VOICE-MEASURED.md 7)
    const float inh = spoken ? 0.f : (su.inhale > 0 ? su.inhale : styleInhale(classic ? style : -1, classic ? type : -1));
    inhaleLen = !legato && su.phrase && inh > 0 ? 180 + inh * 2.2f : 0;
    inhaleMs = 0;
    inhaleAmt = (su.inhale > 0 ? 1.f : INHALE_DEF) * inh / 100;
    inhaleBp.set(1600, 2200, sr);
    scoopNow = legato || ti.snap ? 0.f : su.scoop / 100 * 3.4f * sty->scoopK; // semitones off (each singer its side: below, scoopK); a character's swoop from below on top
    swoopNow = legato || ti.snap ? 0.f : ti.swoop;
    // the harmony: semitones per singer
    int iv[maxSingers] = { 0, 0, 0, 0 };
    switch (su.harmony) {
    case HM_OCTAVES: iv[1] = -12; iv[2] = 12; iv[3] = -12; break;
    case HM_FIFTHS: iv[1] = 7; iv[2] = -5; iv[3] = 12; break;
    case HM_SPREAD: iv[1] = -12; iv[2] = 12; iv[3] = 19; break;
    case HM_TRIAD: {
        // (a plain array: this runs as a note starts, where nothing may be allocated)
        static constexpr int plain[7] = { 0, 2, 4, 5, 7, 9, 11 };
        const bool own = su.scale != nullptr && !su.scale->empty();
        const int* sc = own ? su.scale->data() : plain;
        const int m = own ? int(su.scale->size()) : 7;
        const int pc = ((su.note - su.key) % 12 + 12) % 12;
        int deg = 0, best = 99;
        for (int d = 0; d < m; ++d) { const int dd = std::abs(sc[size_t(d)] - pc); if (dd < best) { best = dd; deg = d; } }
        auto up = [&](int steps) { const int d = deg + steps, o = d / m; return sc[size_t(d % m)] + o * 12 - sc[size_t(deg)]; };
        iv[1] = up(2); iv[2] = up(4); iv[3] = -12;
        break;
    }
    default: break;
    }
    // BLEND: how alike the singers are. At 50 they differ as the old choir's did (tract, vibrato rate); at 100 they are
    // one voice four times, at 0 twice as different (and their Rd too)
    const float unlike = 2 * (1 - su.blend / 100);
    static const float spread[maxSingers] = { 0, 0.6f, -0.55f, 0.95f }, tractDev[maxSingers] = { 0, -0.05f, 0.05f, -0.08f };
    static const float rdDev[maxSingers] = { 0, 0.12f, -0.1f, 0.18f }, vibDev[maxSingers] = { 0, -0.075f, 0.075f, -0.038f };
    // the singers' detune is centred on the note: the spread's mean over the singers singing is taken off
    float mid = 0;
    for (int i = 0; i < n; ++i) mid += spread[i];
    mid /= float(n);
    // SCATTER: each singer's onset, log-normal about a median of 10..60 ms; the first in comes in on time
    float onset[maxSingers] = { 0, 0, 0, 0 };
    {
        uint32_t r = su.seed * 2246822519u + 3266489917u;
        const float med = 10 + su.scatter / 100 * 50;
        float lo = 1e9f;
        for (int i = 0; i < n; ++i) { onset[i] = su.scatter > 0 ? med * s88m::exp(0.5f * gauss(r)) : 0; lo = std::min(lo, onset[i]); }
        for (int i = 0; i < n; ++i) onset[i] -= lo;
    }
    const float baseLen = su.len >= 13 ? su.len : ti.len;
    if (!lent && vox == nullptr && needsVox(su)) { ownVox = std::make_unique<Vox>(); vox = ownVox.get(); ownDesk = std::make_unique<Desk>(); desk = ownDesk.get(); }
    if (!lent && throat == nullptr && needsTube(su)) { ownThroat = std::make_unique<Tube>(); throat = ownThroat.get(); }
    // (a singer whose engine has nothing left to lend it sings as SUNG)
    const auto engineOf = [&](int i) { const int e = std::clamp(su.engines[i], 0, SE_COUNT - 1); return (e == SE_VOX_ML && vox == nullptr) || (e == SE_TUBE && throat == nullptr) ? int(SE_SUNG) : e; };
    // TUBE: the singers that sing through it (a legato word keeps each singer's engine)
    anyTube = false;
    bool anyVoxMl = false;
    for (int i = 0; i < n; ++i) {
        const int eng = legato ? sg[i].engine : engineOf(i);
        anyTube = anyTube || eng == SE_TUBE;
        anyVoxMl = anyVoxMl || eng == SE_VOX_ML;
    }
    // VOX-ML v4: encode the full logical phoneme sequence ONCE (non-causal dilated Conv1D + learned durations)
    vox4Count = 0;
    const pnet::Vox4Model& v4 = pnet::registry().vox4();
    if (anyVoxMl && vox != nullptr && desk != nullptr && v4.loaded && nsegs > 0) {
        // Map Stellate voice types -> 5 CMU Arctic speakers: 0(BASS)->2(rms), 1(TENOR)->0(bdl), 2(ALTO)->3(clb), 3(SOPRANO)->1(slt)
        static const int TYPE_TO_SPK[4] = { 2, 0, 3, 1 };
        vox4Spk = (type >= 0 && type < 4) ? std::min(TYPE_TO_SPK[type], std::max(0, v4.nSpk - 1)) : 0;
        const int segCap = std::min(nsegs, 1024);
        int pCount = 0;
        for (int i = 0; i < segCap; ++i) {
            const bool isHead = (i == 0) || (segs[i].evHead != 0);
            if (isHead && pCount < MAX_VOX4_PH) {
                Vox4Phone vp;
                vp.segStart = i;
                vp.segEnd = i;
                vp.isPause = (segs[i].kind == 'P' || std::strcmp(segs[i].ph[0] ? segs[i].ph : segs[i].k, "_") == 0);
                vox->ph[pCount++] = vp;
            }
            const int curP = std::max(0, pCount - 1);
            vox->ph[curP].segEnd = i;
            vox->segToPh[i] = curP;
        }
        vox4Count = pCount;
        if (vox4Count > 0) {
            float pFeat[MAX_VOX4_PH * pnet::VOX4_PDIM_MAX] = {};
            float durOut[MAX_VOX4_PH] = {};
            const int PD = v4.pDim;
            for (int p = 0; p < vox4Count; ++p) {
                const Seg& head = segs[vox->ph[p].segStart];
                const char* code = head.ph[0] ? head.ph : head.k;
                float* row = pFeat + size_t(p) * size_t(PD);
                fillArtCode(code, head.kind, row);
                vox->ph[p].isPause = (row[11] > 0.5f);
                vox->ph[p].isVoiced = (row[9] > 0.5f);
                if (PD >= 20) {
                    row[12] = head.stress > 0 ? 1.f : 0.f;
                    row[13] = (head.pflags & 4) ? 1.f : 0.f; // wordStart
                    row[14] = (head.pflags & 8) ? 1.f : 0.f; // wordEnd
                    row[15] = (head.pflags & 1) ? 1.f : 0.f; // sylStart
                    row[16] = (head.pflags & 2) ? 1.f : 0.f; // sylEnd
                    row[17] = (head.punct == 1) ? 1.f : 0.f;
                    row[18] = (head.punct == 2) ? 1.f : 0.f;
                    row[19] = (head.punct == 3) ? 1.f : 0.f;
                }
                if (20 + vox4Spk < PD) row[20 + vox4Spk] = 1.f;
            }
            if (v4.version == 5) {
                // where each phoneme is in its phrase (between pauses) and its word, as train_vox_v5.py's phrase_place has it
                for (int a = 0; a < vox4Count;) {
                    if (vox->ph[a].isPause) { ++a; continue; }
                    int z = a;
                    while (z < vox4Count && !vox->ph[z].isPause) ++z;
                    auto at = [&](int p, int k) -> float& { return pFeat[size_t(p) * size_t(PD) + size_t(k)]; };
                    int words = 0, lastStress = -1;
                    for (int p = a; p < z; ++p) { if (p == a || at(p, 13) > 0.5f) ++words; if (at(p, 12) > 0.5f) lastStress = p; }
                    int w = -1;
                    for (int p = a; p < z;) {
                        int q = p + 1;
                        while (q < z && at(q, 13) < 0.5f) ++q;
                        ++w;
                        for (int i = p; i < q; ++i) {
                            at(i, 25) = std::min(1.f, float(i - a) / 30.f);
                            at(i, 26) = std::min(1.f, float(z - 1 - i) / 30.f);
                            at(i, 27) = std::min(1.f, float(q - p) / 10.f);
                            at(i, 28) = std::min(1.f, float(w) / 10.f);
                            at(i, 29) = std::min(1.f, float(words - 1 - w) / 10.f);
                        }
                        p = q;
                    }
                    for (int p = lastStress; p >= a && at(p, 12) > 0.5f; --p) { at(p, 30) = 1.f; if (at(p, 15) > 0.5f) break; }
                    a = z;
                }
                float burst[MAX_VOX4_PH] = {};
                v4.encode5(pFeat, vox4Count, desk->a, desk->b, vox->proj, durOut, burst);
                for (int p = 0; p < vox4Count; ++p) { vox->ph[p].isStop = pFeat[size_t(p) * size_t(PD) + 4] > 0.5f; vox->ph[p].burst = burst[p]; }
            } else v4.encodePhrase(pFeat, vox4Count, desk->a, desk->b, vox->proj, durOut);
            for (int p = 0; p < vox4Count; ++p) {
                vox->ph[p].durMs = vox->ph[p].isPause ? std::clamp(durOut[p], 40.f, 220.f) : std::clamp(durOut[p], 22.f, 360.f);
            }
        }
    }
    airA = float(1 - s88m::exp(-2 * PI * AIR_HZ / sr));
    if (anyTube && tubeRate != sr) { throat->prepare(sr); tubeRate = sr; tubeLpK = float(1 - s88m::exp(-2 * PI * 4000 / sr)); }
    for (int i = 0; i < maxSingers; ++i) {
        Singer& g = sg[i];
        const Singer keep = g;
        g = Singer();
        g.semis = float(iv[i]);
        g.cents = n > 1 ? su.detune * (spread[i] - mid) : 0;
        g.lenK = n > 1 ? 1 + tractDev[i] * unlike : 1;
        // a singer an octave down has a longer tract, one up a shorter
        g.scale = LEN_REF / (baseLen * g.lenK) * su.size / 100 * (iv[i] < 0 ? 0.94f : iv[i] > 7 ? 1.06f : 1);
        g.rdK = n > 1 ? 1 + rdDev[i] * unlike : 1;
        g.vibK = n > 1 ? 1 + vibDev[i] * unlike : 1;
        // (SUNG's singers in a choir: each formant apart on its own, as singers' are: their F1..F3 differ 8..13 % SD
        // within a type (VocalSet, docs/VOICE.md 4.4), the tract's length (above) a common 5 % of it; the rest here,
        // 6 % SD a formant at BLEND 50. The first singer is the type's own, a solo unchanged)
        if (n > 1 && i > 0) { uint32_t r = su.seed * 747796405u + uint32_t(i) * 2891336453u + 1u; for (float& d : g.sungDev) d = clampf(0.06f * unlike * gauss(r), -0.15f, 0.15f); }
        g.apartK = n > 1 ? spread[i] - mid : 0;
        g.vibPh = float(i) * 1.7f;
        { uint32_t r = su.seed * 2654435761u + uint32_t(i) * 40503u + uint32_t(notesSung) * 69069u + 7u; g.sungLvPh = float(PI) * (1 + rnd(r)); }
        g.flPh = float(i) * 0.731f;
        g.engine = engineOf(i);
        // SE_CUBE holds 5-vowel sung wavetables and ignores spoken mode; route spoken/flat speech cleanly
        if (spoken && g.engine == SE_CUBE) g.engine = ti.buzz ? SE_KLATT : SE_SUNG;
        g.net = vox != nullptr ? &vox->one[i] : nullptr;
        if (g.net != nullptr && !legato) { *g.net = Singer::Net(); g.net->ddsp.prepare(sr); }
        g.vox4Idx = 0; g.vox4T = 0; g.vox4AmpSm = 0; g.vox4ApSm = 0.25f; g.vox4VuvSm = 0;
        if (g.engine == SE_SUNG && !legato) g.sung.prepare(sr, g.rng ^ 0x5D588B65u);
        g.wait = legato ? 0 : onset[i] + inhaleLen;
        g.rng = su.seed * 2654435761u + uint32_t(i) * 40503u + 1;
        if (g.net != nullptr && !legato) {
            g.net->ddsp.rng = g.rng ^ 0x58812345u;
            g.net->ddsp.ph = (double(g.rng & 0xFFFFu) / 65536.0) * (2.0 * PI);
        }
        // SPREAD: a singer comes in a little off the pitch and corrects it (0..30 cents, gone in about a quarter second)
        uint32_t r2 = g.rng ^ 0x9E3779B9u ^ (uint32_t(su.note) * 0x85EBCA6Bu) ^ (uint32_t(segs[0].f1 + segs[0].f2) * 0xC2B2AE35u); // (the note's own too, and its word's: a first note differs with its key and its vowel)
        g.spread0 = n > 1 || su.spread > 0 ? gauss(r2) * su.spread / 100 * 0.3f : 0;
        // this note's own: its vibrato in a little sooner or later, its scoop from above or below and how far, its
        // fry's rate (the singers measured scoop from either side, 56 cents either way)
        g.vibOnK = clampf(1 + 0.18f * gauss(r2), 0.65f, 1.4f);
        // (and its vibrato's phase: notes of a chord struck together do not swing in step; from the draw just made, the
        // stream's later draws as they were)
        g.vibPh = std::fmod(g.vibPh + float(2 * PI) * (g.vibOnK * 7919.f - std::floor(g.vibOnK * 7919.f)), float(2 * PI));
        {
            // (the characters keep their scoop from below)
            const float side = classic && (rnd(r2) + 1) / 2 < sty->scoopUp ? 1.f : -1.f; // (the style's share from above)
            g.scoopK = side * clampf(1 + 0.25f * gauss(r2), 0.4f, 1.6f);
        }
        g.fryK = 1.25f + 0.35f * (rnd(r2) + 1) / 2;
        { // (the onset's length the note's, not each singer's: a choir sets off together, SCATTER apart)
            // (and the slope and the wander the choir's: a choir sags and swings together, its singers tuned to each other;
            // each note its own, the count of notes in it too: a repeated note is not the same draw)
            uint32_t r3 = su.seed * 0x27D4EB2Fu ^ (uint32_t(su.note) * 0x85EBCA6Bu) ^ (uint32_t(segs[0].f1 + segs[0].f2) * 0xC2B2AE35u) ^ (notesSung * 0x9E3779B1u) ^ 0x165667B1u;
            g.onsetK = clampf(1 + 0.2f * gauss(r3), 0.6f, 1.5f);
            // (a solo's drift its own, as measured; a choir's mostly shared, each singer a little apart: the ensemble sags
            // together and its intervals hold, so a chord stays in tune while a solo drifts)
            uint32_t r5 = r3 ^ (uint32_t(i + 1) * 0x2C1B3C6Du);
            g.slope = SLOPE_SD / 100 * clampf(gauss(r3) + (n > 1 ? SLOPE_OWN * gauss(r5) : 0.f), -2.5f, 2.5f);
            for (int k = 0; k < 2; ++k) {
                g.wF[k] = 0.4f + 0.5f * (rnd(r3) + 1) / 2;
                g.wP[k] = float(PI) * rnd(r3);
                g.wA[k] = WANDER_C / 100 * (0.7f + 0.3f * (rnd(r3) + 1));
            }
        }
        // STYLE's draws for this note (docs/VOICE-POP.md 4.4), each singer its own, from its own stream
        {
            uint32_t r4 = r2 ^ 0x68E31DA4u ^ (notesSung * 0x1B873593u);
            auto u01 = [&]() { return (rnd(r4) + 1) / 2; };
            const StyleFit& st = *sty;
            g.vibOn = u01() < st.vibChance ? 1.f : 0.f;
            // (late vibrato: a share of the note's length, each note its own; none known, a live note: VIB DELAY's way)
            g.vibAtMs = st.vibLate > 0 && lenMs > 0 ? st.vibLate * lenMs * clampf(1 + 0.2f * gauss(r4), 0.6f, 1.4f) : 0.f;
            g.vibRiseMs = st.vibLate > 0 && lenMs > 0 ? clampf(0.45f * (lenMs - g.vibAtMs), 150.f, 700.f) : 350.f;
            g.noteOff = classic ? NOTE_SD / 100 * clampf(gauss(r4), -2.5f, 2.5f) * (n > 1 ? 1 - su.blend / 100 : 1.f) : 0.f; // (a choir tunes to itself: BLEND 100 none)
            // a legato note scooped into (from below, or above as often as the style says), decaying as an approach does
            if (legato && classic && u01() < st.scoopLeg) {
                const float side = u01() < st.scoopUp ? 1.f : -1.f;
                g.gest = side * su.scoop / 100 * 3.4f * st.scoopK * clampf(0.75f + 0.35f * gauss(r4), 0.3f, 1.5f);
            } else if (legato && i < n) g.gest = keep.gest;
            // a fresh note: a creak first (its rate the singer's, 45..65 Hz, the women's higher), or a hard onset
            g.creakHz = (type >= 2 ? 62.f : 48.f) * clampf(1 + 0.12f * gauss(r4), 0.75f, 1.3f);
            if (!legato && classic && u01() < st.fryOn) g.fryOnLen = g.fryOnLeft = st.fryOnMs * clampf(1 + 0.3f * gauss(r4), 0.5f, 1.6f) + 40;
            g.glotLeft = !legato && classic && vowelish(segs[0].kind) && u01() < st.glottal ? GLOT_MS : 0.f;
            g.flipT = classic && u01() < st.flip * (legato ? 0.5f : 1.f) ? 0.f : 1e9f;
            g.flipSt = clampf(0.9f + 0.35f * gauss(r4), 0.5f, 1.5f);
            g.bendSt = classic && lenMs > 900 && u01() < st.bend ? clampf(0.35f + 0.12f * gauss(r4), 0.15f, 0.6f) : 0.f;
            g.fallSt = classic && fallDraw < st.fall ? -st.fallSt * clampf(1 + 0.3f * gauss(r4), 0.5f, 1.6f) : 0.f;
            g.fryOff = classic && fryOffDraw < st.fryOff;
            // the double: the second singer, its lag drawn each note (15..45 ms), at its level, on pitch within a few cents
            g.isDouble = dbl && i == 1;
            if (g.isDouble) {
                g.lagLeft = st.dblMs * clampf(1 + 0.35f * gauss(r4), 0.5f, 1.6f);
                g.lvl = s88m::pow(10.f, st.dblDb / 20);
                g.cents = 4.f * clampf(gauss(r4), -1.5f, 1.5f);
                g.lenK = 1; g.rdK = 1 + 0.06f * gauss(r4); g.vibK = 1 + 0.05f * gauss(r4);
                g.scale = LEN_REF / baseLen * su.size / 100;
                g.wait = legato ? 0 : g.lagLeft + inhaleLen;
                if (!legato) g.lagLeft = 0; // (a fresh onset waits instead)
                g.lagTarget = keep.lastTarget;
            } else if (dbl) g.cents = 0;
        }
        if (legato && i < n) { // carry on from where the last word was: one breath, the filters ringing on
            g.ph = keep.ph; g.dph = keep.dph; g.row = keep.row; g.w = keep.w; g.mip = keep.mip; g.len = keep.len; g.t0 = keep.t0; g.t1 = keep.t1;
            g.amp = keep.amp; g.leak = keep.leak; g.rdNow = keep.rdNow; g.hz = keep.hz; g.parity = keep.parity; g.fryAmp = keep.fryAmp;
            g.tiltZ = keep.tiltZ; g.tiltA = keep.tiltA; g.asp = keep.asp; g.xPrev = keep.xPrev; for (int q = 0; q < 4; ++q) g.airZ[q] = keep.airZ[q]; g.jit = keep.jit; g.shim = keep.shim;
            for (int k = 0; k < 5; ++k) g.r[k] = keep.r[k];
            g.npole = keep.npole; g.nzero = keep.nzero; g.p1 = keep.p1; g.p2 = keep.p2;
            g.fp1 = keep.fp1; g.bp1 = keep.bp1; g.fp2 = keep.fp2; g.bp2 = keep.bp2;
            g.vibPh = keep.vibPh; g.vibRw = keep.vibRw; g.vibDw = keep.vibDw; g.drift = keep.drift;
            g.px = keep.px; g.pv = keep.pv; g.pitchOn = keep.pitchOn; g.justC = keep.justC;
            for (int k = 0; k < 5; ++k) g.fof[k] = keep.fof[k];
            for (int k = 0; k < 3; ++k) g.fn[k] = keep.fn[k];
            g.wh = keep.wh; g.engine = keep.engine;
            g.pnetMicroSt = keep.pnetMicroSt; g.pnetPrimed = keep.pnetPrimed;
            g.vox4AmpSm = keep.vox4AmpSm; g.vox4ApSm = keep.vox4ApSm; g.vox4VuvSm = keep.vox4VuvSm;
            g.sung = keep.sung; // (SUNG: the same breath, its harmonics gliding on)
            g.lastTarget = keep.lastTarget; g.haveTarget = keep.haveTarget; g.prepLeft = keep.prepLeft; g.prepBy = keep.prepBy;
            g.moveWn = keep.moveWn; g.dipT = keep.dipT;
            for (int k = 0; k < 4; ++k) g.cg[k] = keep.cg[k];
            for (int q = 0; q < 3; ++q) g.ringR[q] = keep.ringR[q];
            g.ringG = keep.ringG; g.vibCyc = keep.vibCyc; g.vibRc = keep.vibRc;
            g.vEnv = keep.vEnv; g.tuneOff = keep.tuneOff; g.raspPh = keep.raspPh; g.raspRw = keep.raspRw;
            g.consC = keep.consC; g.slopeFrom = slopeAt(keep, float(lastNoteMs / 1000)); for (int k = 0; k < 2; ++k) { g.wA[k] = keep.wA[k]; g.wF[k] = keep.wF[k]; g.wP[k] = keep.wP[k]; } // (one breath, one wander; the slope the new note's own, let go of the last one's: kept, a whole legato phrase sat where its first note had sagged to, 10 cents off)
            // the frame it is at now (between its last two targets): the new word's first sound glides from it
            const float k0 = float(frameAt / std::max(1.0, frameLen));
            ChoirFrame& c0 = g.carry;
            const ChoirFrame &a = keep.from, &b = keep.to;
            for (int q = 0; q < 5; ++q) { c0.f[q] = lerpf(a.f[q], b.f[q], k0); c0.bw[q] = lerpf(a.bw[q], b.bw[q], k0); }
            c0.av = lerpf(a.av, b.av, k0); c0.ah = lerpf(a.ah, b.ah, k0); c0.af = lerpf(a.af, b.af, k0); c0.ab = lerpf(a.ab, b.ab, k0);
            c0.nasal = lerpf(a.nasal, b.nasal, k0);
            c0.nzf = b.nzf > 300.f ? b.nzf : a.nzf; c0.nzb = b.nzf > 300.f ? b.nzb : a.nzb;
            c0.q1 = lerpf(a.q1, b.q1, k0); c0.q2 = lerpf(a.q2, b.q2, k0);
            c0.fp1 = b.fp1; c0.bp1 = b.bp1; c0.ap1 = b.ap1; c0.fp2 = b.fp2; c0.bp2 = b.bp2; c0.ap2 = b.ap2;
            g.carryOn = c0.av + c0.ah + c0.af > 1e-3f;
            g.from = c0;
        }
        g.idx = 0;
        g.t = 0;
        g.done = i >= n;
        // a fresh word that opens on a vowel swells in; one that opens on a consonant has the consonant's own edge
        if (!legato) { g.onsetU = vowelish(segs[0].kind) && !ti.buzz ? 0.f : 1.f; g.settleT = 0; }
        if (!g.carryOn) g.from = eval(g, 0, 0, 0), g.from.av = g.from.ah = g.from.af = g.from.ab = 0;
        g.to = eval(g, 0, 0, 0);
        if (legato && i < n) { g.pw = keep.pw; g.agc = keep.agc; }
        g.now = g.from;
        shapeFrame(g, g.now, 0);
        coeffs(g, g.now);
        if (anyTube) {
            if (i < n && g.engine == SE_TUBE) { if (!legato) throat->core.resetLane(i); tubeShape(i, g.now); }
            else throat->shape(i, nullptr, 0, 0, 0, false);
        }
        if (!legato) period(g), g.ph = 0; // (its first real period starts when it does: control())
    }
    effortNow = clampf(c.effort + sty->effort + (su.vel * 127 - 100) * 0.5f, 0, 100);
}

float Choir::slopeAt(const Singer& s, float sec) const {
    return s.slopeFrom * float(s88m::exp(-sec / 0.12f)) + driftT * s.slope * SLOPE_S * s88m::tanh(sec / SLOPE_S);
}
ChoirFrame Choir::eval(const Singer& s, int idx, double t, float shiftNow) const {
    ChoirFrame F;
    const Seg& g = segs[idx];
    const Seg& p = idx > 0 ? segs[idx - 1] : g;
    const Seg& q = idx + 1 < nsegs ? segs[idx + 1] : g;
    const double D = g.dur;
    // DICTION: crisper (faster) transitions and stronger consonants as it goes up
    const double tk = transK * s88m::exp2(-(c.diction - 50) / 50 * 0.6);
    const float rawTin = spoken ? spokenTransMs(p.kind, g.kind) : transMs(p.kind, g.kind);
    const float rawTout = spoken ? spokenTransMs(g.kind, q.kind) : transMs(g.kind, q.kind);
    const double tin = std::min(double(rawTin * tk), D / 2), tout = std::min(double(rawTout * tk), D / 2);
    const bool first = idx == 0, last = idx + 1 >= nsegs;
    const bool carried = first && s.carryOn; // legato: from where the last word was, not from silence
    // the amplitudes between segments move in 8 ms; a word's first sound comes in, and its last goes out, over the
    // syllable's envelope (15..40 ms), so no word starts or stops with a click
    const double ain = first && !carried ? std::min(double(atkMs), D * 0.6) : std::min(8.0, D / 2);
    const double aout = last ? std::min(double(relMs), D * 0.6) : std::min(8.0, D / 2);
    if (idx == hold && !released) t = std::min(t, D - tout);
    // (the tract's moves ease in and out, a smoothstep, not a straight line: a gesture starts and stops gently)
    // (spoken: a vowel's formants leave a consonant fastest at its release and reach it fastest at its closure, as
    // speech's do. The smoothstep, slow at the release, held F1 low and the vowel 10 dB down for 20 ms after a stop)
    const bool spEase = spoken && !vowelish(p.kind) && vowelish(g.kind);
    const bool spEaseOut = spoken && vowelish(g.kind) && !vowelish(q.kind) && idx + 1 < nsegs;
    const float inMix = !spoken ? 0.5f
        : (spEase && p.kind == 'B') ? 0.22f
        : (spEase && (p.kind == 'A' || p.kind == 'C')) ? 0.28f
        : (spEase && (p.kind == 'N' || p.kind == 'F')) ? 0.34f
        : 0.5f;
    const float outMix = !spoken ? 0.5f
        : (spEaseOut && q.kind == 'C') ? 0.68f
        : (spEaseOut && (q.kind == 'N' || q.kind == 'F')) ? 0.60f
        : 0.5f;
    auto shape = [&](float a, float v, float b, double ti, double to) { // boundary -> target -> boundary
        const float bin = lerpf(a, v, inMix), bout = lerpf(v, b, outMix);
        if (ti > 0 && t < ti) { const float u = float(t / ti); return lerpf(bin, v, spEase ? 1 - (1 - u) * (1 - u) * (1 - u) : smoothstep(u)); }
        if (to > 0 && t > D - to) { const float u = float((t - (D - to)) / to); return lerpf(v, bout, spEaseOut ? u * u * u : smoothstep(u)); }
        return v;
    };
    // vowels move along the arc with the shift
    float tv[3] = { g.f1, g.f2, g.f3 }, pv[3] = { p.f1, p.f2, p.f3 }, qv[3] = { q.f1, q.f2, q.f3 };
    if (shiftNow != 0) {
        float a[3];
        arc(shiftNow, a);
        const float w = std::fabs(shiftNow);
        auto mv = [&](const Seg& x, float* f) { if (vowelish(x.kind)) for (int k = 0; k < 3; ++k) f[k] += (a[k] - f[k]) * w; };
        mv(g, tv); mv(p, pv); mv(q, qv);
    }
    const float tb[3] = { g.b1, g.b2, g.b3 }, pb[3] = { p.b1, p.b2, p.b3 }, qb[3] = { q.b1, q.b2, q.b3 };
    // legato: the first segment's formants glide from the last word's (coarticulation across the join); LEGATO slows it
    const double tLeg = std::min(D * 0.8, 45.0 * transK * s88m::exp2((c.legato - 50) / 50));
    auto glide = [&](float from, float v, float b, double to) { // from the carried value to the target, then on
        if (t < tLeg) return lerpf(from, v, smoothstep(float(t / tLeg)));
        if (to > 0 && t > D - to) return lerpf(v, (v + b) / 2, smoothstep(float((t - (D - to)) / to)));
        return v;
    };
    // (the carried frame was the last word's as sung: its formants scaled; these are the table's, scaled in shapeFrame)
    for (int k = 0; k < 3; ++k) {
        F.f[k] = carried ? glide(s.carry.f[k], tv[k], qv[k], tout) : shape(pv[k], tv[k], qv[k], tin, tout);
        F.bw[k] = carried ? glide(s.carry.bw[k], tb[k], qb[k], tout) : shape(pb[k], tb[k], qb[k], tin, tout);
    }
    // STYLE: a diphthong's glide begun in the held note's last part (pop's "stay" reaches its /i/ before the release;
    // the classical singer keeps the /e/ to the end): the held vowel drawn toward its glide's target.
    // Spoken: always glide smoothly from 30% through the vowel regardless of released so short syllables keep EY/AY!
    float dg = 0;
    if (idx + 1 < nsegs && q.kind == 'G' && std::strcmp(q.k, g.k) == 0) {
        if (spoken) {
            // EY glides earlier and further toward /i/ so short spoken syllables never drop the offglide;
            // AY keeps its open low /a/ onset until 0.60. Also handle SAY mode (hold < 0) via segment progress t/D.
            const bool isEY = std::strcmp(g.k, "EY") == 0;
            const float startFrac = std::strcmp(g.k, "AY") == 0 ? 0.60f : isEY ? 0.40f : 0.50f;
            const float maxDg = isEY ? 0.78f : 0.55f;
            if (idx == hold && noteMs > startFrac * (lenMs > 0 ? lenMs : std::max(float(D), 280.f))) {
                const float effLen = lenMs > 0 ? lenMs : std::max(float(D), 280.f);
                const float uNote = clampf(float((noteMs - startFrac * effLen) / std::max(45.f, (0.96f - startFrac) * effLen)), 0.f, 1.f);
                dg = maxDg * smoothstep(uNote);
                for (int k = 0; k < 3; ++k) F.f[k] = lerpf(F.f[k], qv[k], dg);
            } else if (hold < 0 && D > 1.0 && t > startFrac * D) {
                const float uSeg = clampf(float((t - startFrac * D) / std::max(25.0, (0.96 - startFrac) * D)), 0.f, 1.f);
                dg = maxDg * smoothstep(uSeg);
                for (int k = 0; k < 3; ++k) F.f[k] = lerpf(F.f[k], qv[k], dg);
            }
        } else if (idx == hold && !released && sty != nullptr && sty->diph < 1 && lenMs > 0) {
            const float at = sty->diph * lenMs;
            dg = 0.8f * smoothstep(float((noteMs - at) / std::max(80.f, 0.9f * (lenMs - at))));
            for (int k = 0; k < 3; ++k) F.f[k] = lerpf(F.f[k], qv[k], dg);
        }
    }
    F.f[3] = 3300;
    F.f[4] = 3850;
    // the amplitudes: from silence at the start of a word (or from the last word's, legato), to silence at its end. A
    // word that ends on its held sound lets it go over relMs from the key's release (a singer's 90 ms, not a gate)
    const bool letGo = last && idx == hold && released;
    const float relU = letGo ? std::min(1.f, relAge / std::max(1.f, relMs)) : 0.f, relG = (s88m::exp(-4.6f * relU) - 0.01f) / 0.99f; // (falling as a level does, fast then slow: 90 to 10 % in half of relMs)
    auto amp = [&](float a, float v, float b, float carry) {
        const float bout = last ? 0 : (v + b) / 2;
        const double ti = carried ? tLeg : ain;
        const float bin = carried ? carry : first ? 0 : (a + v) / 2;
        if (ti > 0 && t < ti) return lerpf(bin, v, float(t / ti)) * (letGo ? relG : 1.f);
        if (letGo) return v * relG;
        const double to = last ? aout : tout > 0 ? std::min(tout, aout) : 0;
        if (to > 0 && t > D - to) return lerpf(v, bout, float((t - (D - to)) / to));
        return v;
    };
    F.av = amp(p.av, g.av, q.av, s.carry.av);
    F.ah = amp(p.ah, g.ah, q.ah, s.carry.ah);
    F.af = g.kind == 'B' ? 0 : amp(p.kind == 'B' ? 0 : p.af, g.af, q.kind == 'B' ? 0 : q.af, s.carry.af);
    F.ab = g.kind == 'B' ? 0 : amp(p.kind == 'B' ? 0 : p.ab, g.ab, q.kind == 'B' ? 0 : q.ab, s.carry.ab);
    // Crisp velopharyngeal port closure (~12 ms) at spoken nasal->vowel releases so vowels open immediately clear
    const double nTin = spoken && p.kind == 'N' ? std::min(12.0, D / 2) : std::min(30.0, D / 2);
    const double nTout = spoken && g.kind == 'N' && vowelish(q.kind) ? std::min(12.0, D / 2) : std::min(30.0, D / 2);
    F.nasal = carried ? glide(s.carry.nasal, g.nasal, q.nasal, nTout) : shape(p.nasal, g.nasal, q.nasal, nTin, nTout);
    // Hold the nasal's place-specific antiformant frequency/bandwidth (never slide from 0 Hz).
    // Spoken mode separates labial M (~950 Hz) from alveolar N (~1650 Hz) and velar NG (~2750 Hz).
    const Seg& nsrc = g.nzf > 300.f ? g : (p.nzf > 300.f && t < D * 0.5) ? p : (q.nzf > 300.f ? q : (p.nzf > 300.f ? p : g));
    if (spoken && nsrc.kind == 'N') {
        if (std::strcmp(nsrc.k, "M") == 0) { F.nzf = 950.f; F.nzb = 110.f; }
        else if (std::strcmp(nsrc.k, "N") == 0) { F.nzf = 1650.f; F.nzb = 140.f; }
        else if (std::strcmp(nsrc.k, "NG") == 0) { F.nzf = 2750.f; F.nzb = 180.f; }
        else { F.nzf = nsrc.nzf > 300.f ? nsrc.nzf : 1000.f; F.nzb = nsrc.nzb > 0.f ? nsrc.nzb : 140.f; }
    } else if (nsrc.nzf > 300.f) { F.nzf = nsrc.nzf; F.nzb = nsrc.nzb; }
    else { F.nzf = 450.f; F.nzb = 140.f; }
    // the parallel filters: this segment's, or the neighbour's whose noise is fading in or out
    const Seg& src = g.af > 0 || g.ab > 0 || g.kind == 'B' ? g : (q.af > 0 || q.ab > 0) ? q : p;
    F.fp1 = src.fp1; F.bp1 = src.bp1; F.ap1 = src.ap1; F.fp2 = src.fp2; F.bp2 = src.bp2; F.ap2 = src.ap2;
    // Spoken F/V spectral peak stays in the diffuse 3.4..4.4 kHz labiodental band (never drifting up to 5.5 kHz / S).
    if (spoken && (std::strcmp(src.k, "F") == 0 || std::strcmp(src.k, "V") == 0)) {
        F.fp1 = clampf(F.fp1 > 4400.f || F.fp1 < 3200.f ? 3850.f : F.fp1, 3400.f, 4400.f);
        F.bp1 = std::max(F.bp1, 1400.f);
        F.fp2 = clampf(F.fp2 > 2400.f || F.fp2 < 1200.f ? 1750.f : F.fp2, 1200.f, 2400.f);
    }
    // the tube's (spec 21.3): the vowel's (q1, q2) and the gestures in the tract, coarticulated as the formants are (the
    // vowels' shapes glide from one to the next under the consonants; a constriction forms and lets go over its
    // transitions)
    float gq[2] = { g.q1, g.q2 }, pq[2] = { p.q1, p.q2 }, qq[2] = { q.q1, q.q2 };
    if (shiftNow != 0) { // the arc moved a vowel's formants: its shape found again for them
        auto mvq = [&](const Seg& x, const float* f, float* qv) { if (vowelish(x.kind)) tract::qFromFormants(f[0], f[1], qv[0], qv[1]); };
        mvq(g, tv, gq); mvq(p, pv, pq); mvq(q, qv, qq);
    }
    F.q1 = carried ? glide(s.carry.q1, gq[0], qq[0], tout) : shape(pq[0], gq[0], qq[0], tin, tout);
    F.q2 = carried ? glide(s.carry.q2, gq[1], qq[1], tout) : shape(pq[1], gq[1], qq[1], tin, tout);
    if (dg > 0) { F.q1 = lerpf(F.q1, qq[0], dg); F.q2 = lerpf(F.q2, qq[1], dg); }
    const double ct = std::min(D / 2, 25.0 * tk); // a gesture's transition
    F.cw = shape(p.cw, g.cw, q.cw, ct, ct);
    const Seg& cs = g.cw > 0 ? g : t < D / 2 ? (p.cw > 0 ? p : q) : (q.cw > 0 ? q : p);
    F.cx = cs.cx;
    F.ca = cs.ca;
    if (g.kind == 'B') F.ca = 0.03f + 0.4f * float(t / std::max(1.0, D)); // the release opening
    F.cw2 = shape(p.cw2, g.cw2, q.cw2, ct, ct);
    const Seg& cs2 = g.cw2 > 0 ? g : t < D / 2 ? (p.cw2 > 0 ? p : q) : (q.cw2 > 0 ? q : p);
    F.cx2 = cs2.cx2;
    F.ca2 = cs2.ca2;
    F.lips = shape(p.lips, g.lips, q.lips, ct, ct);
    F.velum = shape(p.velum, g.velum, q.velum, std::min(30.0, D / 2), std::min(30.0, D / 2));
    F.abd = shape(p.abd, g.abd, q.abd, ct, ct);
    return F;
}

void Choir::advance(Singer& s, double ms) {
    if (s.done) return;
    if (s.wait > 0) { s.wait -= ms; if (s.wait > 0) return; ms = -s.wait; s.wait = 0; }
    if (s.lagLeft > 0) return; // (a double, legato: its word a little behind the lead's)
    // VOX-ML v4 SAY mode: advance as logical phonemes using the neural phrase encoder's learned durMs!
    if (spoken && hold < 0 && s.engine == SE_VOX_ML && pnet::registry().vox4().loaded && vox4Count > 0) {
        s.vox4T += ms;
        while (s.vox4Idx < vox4Count) {
            const float dms = std::max(18.f, vox->ph[s.vox4Idx].durMs);
            if (s.vox4T < double(dms)) {
                s.idx = vox->ph[s.vox4Idx].segStart;
                return;
            }
            s.vox4T -= double(dms);
            if (s.vox4Idx + 1 >= vox4Count) {
                s.vox4Idx = vox4Count - 1;
                s.idx = vox->ph[s.vox4Idx].segEnd;
                s.vox4T = double(dms);
                s.done = true;
                return;
            }
            s.vox4Idx++;
            s.idx = vox->ph[s.vox4Idx].segStart;
            if (vox->ph[s.vox4Idx].isPause) spkAge = 0;
        }
        return;
    }
    // (in song, hold >= 0, consonants pace with diction: higher diction preserves clear stops/fricatives, lower diction melts into vowel melody)
    const char kd = segs[s.idx].kind;
    // (spoken too: at the rules' own pace the words were heard less well, 52 % of them wrong against 50, docs/VOICE.md 6.3)
    // (spoken: a short syllable's consonants quicker, as speech's are. At the rules' own lengths they took the time a
    // 200 ms syllable had, and its vowel went: the words at 200 ms each were heard 50 % wrong, at 273 ms 32 %)
    const float consPace = lerpf(1.32f, 0.95f, clampf(c.diction / 100.f, 0.f, 1.f)) * (spoken ? (1.28f * (lenMs > 0 ? clampf(SPK_SYL_MS / lenMs, 1.f, SPK_CONS_MAX) : 1.15f)) : 1.f);
    const float spkStopK = (spoken && kd == 'C') ? 1.4f : 1.f;
    const float spkSayVowK = (spoken && hold < 0 && vowelish(kd)) ? 1.18f : 1.f;
    float stepAdv = (hold >= 0 || spoken) && !vowelish(kd) && s.idx != hold ? float(ms) * consPace * spkStopK : float(ms) * spkSayVowK;
    // Align spoken VOX-ML phoneme pacing with measured CMU Arctic studio durations
    if (spoken && hold < 0 && s.engine == SE_VOX_ML && kd != 'P' && s.idx != hold) {
        const Seg& sgD = segs[s.idx];
        const float targetMs = realPhoneDurMs(sgD.k, sgD.dur);
        const float realK = clampf(sgD.dur / std::max(25.f, targetMs), 0.72f, 1.85f);
        stepAdv = float(ms) * realK * (lenMs > 0 ? clampf(SPK_SYL_MS / lenMs, 1.f, 1.45f) : 1.f);
    }
    s.t += double(stepAdv);
    for (;;) {
        const Seg& g = segs[s.idx];
        if (s.idx == hold && !released) {
            if (s.t > g.dur) s.t = g.dur;
            return;
        }
        if (s.t < g.dur) return;
        if (s.idx + 1 >= nsegs) {
            if (s.idx == hold && released && relAge < relMs) { s.t = g.dur; return; } // (the held sound let go over relMs)
            s.done = true; s.t = g.dur; return;
        }
        s.t -= g.dur;
        const bool wasCons = !vowelish(g.kind);
        s.idx++;
        s.carryOn = false;
        const Seg& ng = segs[s.idx];
        // Decouple CV articulation from the 400 ms classical vowel swell: when releasing a consonant into a vowel,
        // lift voicing swiftly so the critical 40-60 ms F1/F2/F3 transition stays intelligible!
        if (wasCons && vowelish(ng.kind)) {
            s.onsetU = std::max(s.onsetU, 0.45f + 0.50f * clampf(c.diction / 100.f, 0.f, 1.f));
            // Consonant-intrinsic F0 perturbation (Hombert 1978): +0.7 st after voiceless stop, -0.4 st after voiced stop
            if (spoken && (g.kind == 'A' || g.kind == 'B')) {
                const bool vless = std::strcmp(g.k, "P") == 0 || std::strcmp(g.k, "T") == 0 || std::strcmp(g.k, "K") == 0;
                const bool vcd = std::strcmp(g.k, "B") == 0 || std::strcmp(g.k, "D") == 0 || std::strcmp(g.k, "G") == 0;
                if (vless) s.spkPert = 0.7f;
                else if (vcd) s.spkPert = -0.4f;
            }
        }
        if (ng.kind == 'P' && spoken) {
            spkAge = 0; // reset declination gently at comma / sentence boundaries
        }
        if (ng.kind == 'B') { // the release of a stop: a click and a burst of shaped noise
            const float dk = 0.7f + 0.6f * c.diction / 100;
            s.burst = ng.af * cons * dk;
            s.burstK = float(s88m::exp(-1000 / (std::max(4.f, ng.dur) * (spoken ? 0.9 : 0.6) * sr)));
            s.click = (spoken || buzz ? 0.12f : 0.6f) * cons * dk;
            s.fp1 = ng.fp1; s.bp1 = ng.bp1; s.fp2 = ng.fp2; s.bp2 = ng.bp2;
            const char c0 = ng.k[0];
            s.burstPlace = (c0 == 'P' || c0 == 'B') ? 0 : (c0 == 'K' || c0 == 'G') ? 2 : 1;
            if (spoken) {
                // Separate G/K velar burst locus (tracks following vowel F2 per Sussman locus equations) from D/T alveolar burst (~3.6 kHz)
                const float nextF2 = (s.idx + 1 < nsegs && vowelish(segs[s.idx + 1].kind)) ? segs[s.idx + 1].f2 : 1500.f;
                if (c0 == 'P' || c0 == 'B') { s.burstHz = 850.f; s.fp1 = 850.f; s.bp1 = 380.f; }
                else if (c0 == 'G' || c0 == 'K') {
                    s.burstHz = clampf(1050.f + 0.58f * nextF2, 1350.f, 2550.f);
                    s.fp1 = s.burstHz;
                    s.bp1 = c0 == 'G' ? 280.f : 340.f;
                    s.burst *= c0 == 'G' ? 1.18f : 1.05f;
                } else {
                    s.burstHz = clampf(ng.fp1 >= 3200.f ? ng.fp1 : 3650.f, 3200.f, 4400.f);
                    s.fp1 = s.burstHz;
                    s.bp1 = 420.f;
                }
            } else {
                s.burstHz = ng.fp1 > 300.f ? ng.fp1 : 2300.f;
            }
        }
    }
}

// the singer's own changes to a frame: its tract's length, OPEN, TONGUE, NASAL, RING, the vowel tuned above the
// pitch (F1 tuning), WHISTLE
void Choir::shapeFrame(Singer& s, ChoirFrame& F, float) {
    const float sc = s.scale;
    // the vowel square: the vowels pulled toward its point (its shape for the tube, its formants for the others)
    if (c.sqPull > 0) {
        float sq1, sq2, f6[6];
        tract::squareToQ(c.sqX, c.sqY, sq1, sq2);
        F.q1 = lerpf(F.q1, sq1, c.sqPull);
        F.q2 = lerpf(F.q2, sq2, c.sqPull);
        tract::formantsAt(sq1, sq2, f6);
        for (int i = 0; i < 3; ++i) { F.f[i] = lerpf(F.f[i], f6[i], c.sqPull); F.bw[i] = lerpf(F.bw[i], f6[3 + i], c.sqPull); }
    }
    if (s.engine == SE_TUBE) shapeTube(s, F);
    for (int i = 0; i < 5; ++i) F.f[i] *= sc;
    // OPEN: the jaw (F1 up as it opens); TONGUE: forward and back (F2)
    const float open = c.open + sty->open; // (a style's jaw: BELT's F1 up toward 2 f0, the mouth wide)
    F.f[0] *= s88m::exp2(open / 100 * 0.45f);
    F.f[1] *= s88m::exp2(c.tongue / 100 * 0.45f + open / 100 * 0.06f);
    F.nasal = std::max(F.nasal, c.nasal / 100 * 0.8f);
    // RING: the epilarynx narrowed, F3..F5 drawn into a cluster near 3 kHz (the singer's formant), and sharper. A
    // classic singer rings of its own (ringT), RING adds to it
    const float rg = 1 - (1 - c.ring / 100) * (1 - ringT);
    if (rg > 0) {
        F.f[2] = lerpf(F.f[2], 2650 * sc, rg * 0.4f);
        F.f[3] = lerpf(F.f[3], 2950 * sc, rg);
        F.f[4] = lerpf(F.f[4], 3300 * sc, rg);
        F.bw[2] = lerpf(F.bw[2], 110, rg * 0.5f);
        F.bw[3] = lerpf(F.bw[3], 130, rg);
        F.bw[4] = lerpf(F.bw[4], 150, rg);
    }
    // TWANG (a style's, docs/VOICE-POP.md 4.4.4): the epilarynx narrowed the pop way, F1 and F2 up, F3 a little down, F4
    // and F5 drawn together near 3.3..3.6 kHz, a broad lift and not the classical cluster (Sundberg and Thalen 2010)
    if (twangT > 0) {
        const float tw = twangT;
        F.f[0] *= 1 + 0.1f * tw;
        F.f[1] *= 1 + 0.08f * tw;
        F.f[2] *= 1 - 0.04f * tw;
        F.f[3] = lerpf(F.f[3], 3250 * sc, tw);
        F.f[4] = lerpf(F.f[4], 3600 * sc, tw);
        F.bw[3] = lerpf(F.bw[3], 220, tw);
        F.bw[4] = lerpf(F.bw[4], 260, tw);
    }
    // F1 tuning: as the pitch nears F1 the singer opens the jaw so F1 stays above it (a soprano's high notes).
    // Spoken: preserve vowel height (F1) much more faithfully so high-pitched speech stays intelligible!
    const float need = std::min(1.1f * s.hz, 1150 * std::sqrt(sc));
    s.f1Tune = 0;
    if (!spoken && need > 0.7f * F.f[0]) {
        const float a = F.f[0], k = 0.12f * a;
        F.f[0] = 0.5f * (a + need + std::sqrt((a - need) * (a - need) + k * k));
        F.bw[0] = std::max(F.bw[0], 0.08f * F.f[0]);
        // (and as a soprano does, R2 toward the harmonic above it, 2 f0 or 3 f0, so H2 and H3 are lifted with H1; and the
        // source's own H1 lower as F1 sits on it: period() reads f1Tune. Henrich, Smith and Wolfe 2011; Joliveau et al.)
        s.f1Tune = classicT ? clampf((need - 0.7f * a) / (0.6f * a), 0, 1) : 0.f;
        if (s.f1Tune > 0 && s.hz > 300) {
            const float h = std::max(2.f, std::round(F.f[1] / s.hz)), tgt = h * s.hz * 1.03f;
            if (std::fabs(tgt - F.f[1]) < 0.25f * F.f[1]) F.f[1] = lerpf(F.f[1], tgt, 0.4f * s.f1Tune);
        }
    } else if (spoken && s.hz > 1.35f * F.f[0]) {
        F.f[0] = lerpf(F.f[0], std::min(s.hz, 700.f * sc), 0.25f);
    }
    // Soprano harmonic fill in spoken speech: when f0 is sparse (> 350 Hz), widen formant bandwidths and nudge
    // F1/F2 gently toward nearby harmonics so vowel peaks remain readable between sparse partials.
    if (spoken && s.hz > 350.f) {
        const float bwMin = std::min(340.f, 0.38f * s.hz);
        for (int k = 0; k < 3; ++k) F.bw[k] = std::max(F.bw[k], bwMin * (1.f + 0.12f * float(k)));
        for (int k = 0; k < 2; ++k) {
            const float h = std::max(1.f, std::round(F.f[k] / s.hz));
            const float tgt = h * s.hz;
            if (std::fabs(tgt - F.f[k]) < 0.15f * F.f[k]) F.f[k] = lerpf(F.f[k], tgt, 0.32f);
        }
    }
    // WHISTLE: F2 and F3 merged into one narrow peak on a harmonic of the pitch (overtone singing)
    const float wv = c.whistle / 100;
    if (wv > 0) {
        const float hn = std::round(c.wharm);
        float tgt = hn * s.hz;
        while (tgt > 0.42f * float(sr) && tgt > s.hz) tgt -= s.hz;
        F.f[1] = lerpf(F.f[1], tgt * 0.99f, wv);
        F.f[2] = lerpf(F.f[2], tgt * 1.01f, wv);
        F.bw[1] = lerpf(F.bw[1], 22, wv);
        F.bw[2] = lerpf(F.bw[2], 22, wv);
        F.f[0] = std::min(F.f[0], std::max(250.f, tgt * 0.45f));
        s.whG = wv;
        s.wh.set(tgt, 18, sr);
    } else s.whG = 0;
    // order and room: each formant above the last
    F.f[1] = std::max(F.f[1], F.f[0] + 150);
    F.f[2] = std::max(F.f[2], F.f[1] + 150);
    F.f[3] = std::max(F.f[3], F.f[2] + 150);
    F.f[4] = std::max(F.f[4], F.f[3] + 150);
    for (int i = 0; i < 5; ++i) F.f[i] = std::min(F.f[i], float(sr) * 0.46f);
}

// the tube's shape for the singer's own changes: OPEN and TONGUE along the plane's directions for F1 and F2, the F1
// tuning, WHISTLE's F2 on its harmonic
void Choir::shapeTube(Singer& s, ChoirFrame& F) {
    const float sc = s.scale;
    const float open = c.open + sty->open + 25 * twangT; // (the twang's F1 up through OPEN's gradient)
    if (open != 0 || c.tongue != 0) {
        float a1, a2, b1, b2;
        tract::gradientOf(0, F.q1, F.q2, a1, a2);
        tract::gradientOf(1, F.q1, F.q2, b1, b2);
        F.q1 += 1.6f * (open / 100 * a1 + c.tongue / 100 * b1);
        F.q2 += 1.6f * (open / 100 * a2 + c.tongue / 100 * b2);
    }
    float f6[6];
    tract::formantsAt(F.q1, F.q2, f6);
    const float need = std::min(1.1f * s.hz, 1150 * std::sqrt(sc)) / sc; // (at 17.5 cm, as the grid is)
    if (need > 0.7f * f6[0]) {
        const float a = f6[0], k = 0.12f * a, t1 = 0.5f * (a + need + std::sqrt((a - need) * (a - need) + k * k));
        float q1 = F.q1, q2 = F.q2;
        tract::qFromFormants(t1, f6[1], q1, q2);
        F.q1 = q1; F.q2 = q2;
    }
    const float wv = c.whistle / 100;
    if (wv > 0) {
        float tgt = std::round(c.wharm) * s.hz;
        while (tgt > 0.42f * float(sr) && tgt > s.hz) tgt -= s.hz;
        float q1 = F.q1, q2 = F.q2;
        tract::qFromFormants(std::min(f6[0], std::max(250.f, tgt * 0.45f / sc)), tgt / sc, q1, q2);
        F.q1 = lerpf(F.q1, q1, wv);
        F.q2 = lerpf(F.q2, q2, wv);
    }
}

// the singer's tract for TUBE this block: the area function, then the rings, the lips and the gestures in it
void Choir::areaOf(const ChoirFrame& F, float* a) const {
    tract::areaFromQ(F.q1, F.q2, a);
    const float rg = 1 - (1 - c.ring / 100) * (1 - ringT); // RING: the epilarynx narrowed (to a sixth of the pharynx above it), the pharynx a little wider
    if (rg > 0) for (int j = 0; j < 12; ++j) a[j] *= j < 5 ? 1 - 0.6f * rg : 1 + 0.25f * rg * float(j - 4) / 7;
    // TWANG: the megaphone (Saldias et al. 2021): the epilarynx and the lower pharynx narrowed, the mouth wider
    if (twangT > 0) {
        for (int j = 0; j < 5; ++j) a[j] *= 1 - 0.5f * twangT;
        for (int j = 5; j < 14; ++j) a[j] *= 1 - 0.3f * twangT * float(14 - j) / 9;
        for (int j = tract::NS - 8; j < tract::NS; ++j) a[j] *= 1 + 0.45f * twangT * float(j - (tract::NS - 9)) / 8;
    }
    tract::constrict(F, a);
}

void Choir::tubeShape(int i, const ChoirFrame& F) {
    Singer& s = sg[i];
    float a[tract::NS];
    areaOf(F, a);
    const float velum = F.velum + c.nasal / 100 * 0.25f;
    throat->shape(i, a, LEN_REF / s.scale, velum, F.abd + (unvoiced ? 0.2f : 0.f), true);
}

void Choir::coeffs(Singer& s, const ChoirFrame& F) {
    for (int i = 0; i < 5; ++i) s.r[i].set(F.f[i], F.bw[i], sr);
    if ((spoken || buzz) && F.nzf > 300.f) {
        s.npole.set(270 * s.scale, 90, sr);
        s.nzero.set(std::min(F.nzf, 1100.f) * s.scale, std::max(90.f, F.nzb), sr, true); // bounded notch so N/NG never lose 30-40 dB; klatt() wet-blends by F.nasal
    } else {
        s.npole.set(270, 100, sr);
        s.nzero.set(270 + F.nasal * 180, 100, sr, true); // apart in a nasal murmur, cancelling otherwise
    }
    if (s.to.ap1 > 0 && s.burst <= 0.01f) { s.fp1 = s.to.fp1; s.bp1 = s.to.bp1; s.fp2 = s.to.fp2; s.bp2 = s.to.bp2; }
    if (s.fp1 > 0) s.p1.set(s.fp1, std::max(100.f, s.bp1), sr);
    if (s.fp2 > 0) s.p2.set(s.fp2, std::max(100.f, s.bp2), sr);
    s.f1 = F.f[0];
    s.f2 = F.f[1];
    if (s.engine == SE_FOF) {
        for (int k = 0; k < 5; ++k) {
            // the cascade's gain at each formant (the tract as KLATT has it, each resonator 1 at DC)
            double g = 1;
            for (int j = 0; j < 5; ++j) {
                const double r = F.f[k] / F.f[j], x = 1 - r * r, y = F.f[k] * F.bw[j] / (F.f[j] * F.f[j]);
                g /= std::sqrt(x * x + y * y);
            }
            s.fofF[k] = F.f[k];
            s.fofBw[k] = F.bw[k];
            s.fofAmp[k] = float(g * F.bw[k] / 700); // (a grain's spectral peak goes as its amplitude over its bandwidth)
        }
        for (int k = 0; k < 3; ++k) s.fn[k].set(F.f[k], std::max(80.f, F.bw[k] * 1.5f), sr);
        // (two poles at half F1, or over the pitch when F1 is near it: a high note's fundamental is the source's too)
        s.fofLoK = float(1 - s88m::exp(-2 * PI * std::max(0.5 * F.f[0], 1.25 * double(s.hz)) / sr));
    }
}

// a glottal closure: the next period's pitch, Rd, tables and amplitude (pitch-synchronous)
void Choir::period(Singer& s) {
    const sing::PulseTables& T = sing::pulseTables();
    const bool robot = buzz;
    // the pitch: the second-order system's, the vibrato (in late, growing), the drift, the jitter
    // (the vibrato grows in from a third of VIB DELAY to its full depth 60 ms after it, each note a little sooner or
    // later: the singers measured reach half their extent at 0.21 s, not all of them at 0.5 s; its depth wanders cycle
    // to cycle, about 15 %)
    // (and lets go of it with the note: a singer's last pitch is the note's, not wherever the vibrato was)
    // (the envelope control() follows: in late or from the word, by the style; STYLE's depth)
    // (SUNG's vibrato cycles as uneven as the singers', its straight tone's wobble the choir's)
    const float cyc = s.engine == SE_SUNG ? clampf(1 + (s.vibCyc - 1) * SUNG_VIB_EXT, 0.3f, 2.f) : s.vibCyc;
    const float depth = robot ? 0.f : c.vibDepth * vibD * sty->vibK * (s.engine == SE_SUNG ? 1 - SUNG_VIB_BREATH * s.sungBr : 1.f) * (0.5f + c.shape / 100) * std::max(0.f, (1 + 0.3f * s.vibDw) * cyc) * s.vEnv;
    const float regK = 0.35f + 1.625f * clampf(1 - c.vibReg / 100, 0, 0.6f), at = float(ageMs / 1000);
    const float wander = robot ? 0.f : regK * (wanderT * (s.wA[0] * s88m::sin(float(2 * PI) * s.wF[0] * at + s.wP[0]) + s.wA[1] * s88m::sin(float(2 * PI) * s.wF[1] * at + s.wP[1]))
                                               + slopeAt(s, float(noteMs / 1000)));
    // (a classic singer's straight tone keeps a small uneven wobble at the vibrato's rate: STRAIGHT_ST, in over 150 ms;
    // less as JUST has the singers listening to the chord, its beats gone only as their pitch holds)
    const float resid = classicT && !robot ? STRAIGHT_ST * sty->straightK * (1 - c.just / 100) * std::max(0.f, (1 + 0.5f * s.vibDw) * s.vibCyc) * smoothstep(float(ageMs / 150)) : 0.f;
    const float vibNow = std::max(depth, resid) * s88m::sin(s.vibPh);
    s.vibDepthNow = depth;
    double semis = s.px + vibNow + (robot ? 0.f : s.drift) + wander + s.consC;
    // TUNE (a style's): the pitch sung corrected toward the nearest note of the song's key, over RETUNE (0: at once, the
    // vibrato and every scoop gone; 10..50 ms a natural correction)
    if (sty->tune > 0 && s.pitchOn) {
        const double m = 69 + semis;
        const double rel = m - key;
        const double oct = std::floor(rel / 12);
        double best = std::round(m), bd = 1e9;
        const bool sc = scale != nullptr && !scale->empty();
        for (int o = -1; o <= 1; ++o)
            for (int k = 0; k < (sc ? int(scale->size()) : 12); ++k) {
                const double c0 = key + (oct + o) * 12 + (sc ? (*scale)[size_t(k)] : k), d = std::fabs(c0 - m);
                if (d < bd) { bd = d; best = c0; }
            }
        const float err = float(best - m), Tp = float(1000 / std::max(30.0, 440.0 * s88m::exp2(semis / 12)));
        s.tuneOff += (err - s.tuneOff) * (sty->retuneMs <= 0 ? 1.f : 1 - s88m::exp(-Tp / sty->retuneMs));
        semis += sty->tune * s.tuneOff;
    }
    // (CUBE: its level moves with the vibrato, as a singer's does, 1.7 dB measured; the other tracts move it themselves)
    s.cubeAm = 1 + 0.14f * depth * s88m::sin(s.vibPh);
    // (a classic singer's level and source brightness move with the vibrato: the harmonics sweep through the formants and
    // rise and fall with the breath's pulse; the singers' harmonics move 4.4 dB p-p, H1 2.5..2.9 in the men)
    const float vibSwing = classicT && !robot ? vibNow : 0.f;
    double f0 = 440.0 * s88m::exp2(semis / 12);
    if (!s.pitchOn) f0 = c.hz * s88m::exp2((s.semis + s.cents / 100) / 12);
    if (copyDrive != nullptr) f0 = copyDrive->hz(copyDrive->ctx, ageMs);
    const double ctlHz = f0;
    if (!robot && copyDrive == nullptr) { // FLUTTER: slow, as a real glottis's period wanders (not the white jitter's period to period)
        const double tt = ageMs / 1000 + s.flPh;
        f0 *= 1 + FLUTTER * (s88m::sin(2 * PI * 12.7 * tt) + s88m::sin(2 * PI * 7.1 * tt) + s88m::sin(2 * PI * 4.7 * tt));
    }
    // (jitter steadies up high: a head voice's periods are as even in time as a chest voice's, so less in proportion; and
    // a period's error rings in an F1 tuned near the pitch, heard as a rough second pitch an octave down)
    s.jit = 1 + jitter * clampf(1 - float(f0 - 500) / 300, 0.1f, 1) * rnd(s.rng);
    s.shim = 1 + shimmer * rnd(s.rng);
    f0 *= s.jit;
    // (high notes are sung laxer, in head voice: the open phase longer, the fundamental stronger)
    const float head = 1 + 0.8f * clampf(float(f0 - 300) / 500, 0, 1);
    // (a growl keeps its fundamental: pressed past Rd 0.3 + 0.4 x GROWL, its H1 sinks under H2 and the note reads an octave up)
    // (BREATH over 30 lowers the ceiling: a breathy singer leaves a gap open, the folds still meeting, H2 kept)
    const float bE = clampf(c.breath + sty->breath, 0, 1);
    const float rdTop = classicT ? lerpf(2.7f, BREATHY_RD, clampf((bE - 0.3f) / 0.5f, 0, 1)) : 2.7f;
    // (STYLE's Rd, the twang's firmer closure, the flip's break to the falsetto side, a hard onset's pressed first periods,
    // and the source's H1 falling as F1 is tuned onto it: the high women's hoot, H1 13..19 dB over H2 and H3 against 8.5)
    const float rdSty = sty->rdK * (1 - 0.15f * twangT) * (1 - VIB_RD * vibSwing) * (1 - 0.15f * s.f1Tune)
                      * (s.flipT < FLIP_MS ? 1 + 0.8f * s88m::sin(float(PI) * s.flipT / FLIP_MS) : 1.f) * (s.glotLeft > 0 ? 0.6f : 1.f);
    float rd = clampf(c.rd * s.rdK * rdT * rdSty * head * s88m::exp2(-(effortNow - 50) / 50 * effRdT), 0.3f + 0.4f * c.growl / 100, std::max(0.3f + 0.4f * c.growl / 100, rdTop));
    if (robot) rd = 0.5f;
    float amp = s.shim * (1 + VIB_AM * vibSwing);
    if (wobble > 0) amp *= 1 + 0.18f * wobble * s88m::sin(s.vibPh * 0.73f + s.vibDw); // WOBBLE: the level trembles too
    if (cackle > 0) { // GOBLINS: a cackle, heh-heh-heh, each singer at its own 7 or 8 a second, each heh a jump up
        const float ck = float(s88m::sin(2 * PI * (7.0 + 0.8 * s.flPh) * ageMs / 1000 + 3 * s.flPh));
        amp *= 1 - cackle * 0.45f * (1 - ck);
        f0 *= 1 + cackle * 0.05f * std::max(0.f, ck);
    }
    // GROWL: every other period longer, weaker and laxer (a subharmonic, an octave down)
    const float gr = c.growl / 100;
    s.parity ^= 1;
    if (gr > 0) {
        f0 /= 1 + 0.1f * gr * (s.parity ? 1 : -1);
        if (s.parity) { amp *= 1 - 0.55f * gr; rd = std::min(2.7f, rd + 0.4f * gr); }
    }
    // FRY: long, pressed periods (creak) at a low rate the note keeps (its own, fryK), a little irregular: a slow steady
    // creak of 20..70 Hz, as the singers measured (not each period drawn anew: that was heard, and tracked, as noise)
    const float fr = c.fry / 100;
    if (fr > 0) {
        const float u = rnd(s.rng);
        f0 /= (1 + fr * s.fryK) * (1 + (type < 2 ? 0.06f : 0.02f) * fr * u);
        rd = lerpf(rd, 0.35f, fr);
        amp *= 1 - 0.12f * fr * std::fabs(rnd(s.rng));
    }
    // FRY at a phrase's edges (a style's): a creak at the singer's own steady rate for the onset's first ms, then the
    // period gliding up to the note over 40 ms; at the release, the period stretching down to the creak as the level falls
    {
        const float perMs = float(1000 / std::max(20.0, f0));
        if (s.fryOnLeft > 0) {
            const float into = s.fryOnLen - s.fryOnLeft, creak = s.fryOnLen - 40;
            const float u = clampf((into - creak) / 40, 0, 1);
            const double cr = s.creakHz * (1 + 0.04f * rnd(s.rng));
            f0 = s88m::exp(s88m::log(cr) + (s88m::log(f0) - s88m::log(cr)) * double(smoothstep(u)));
            rd = lerpf(0.35f, rd, u);
            amp *= lerpf(0.55f, 1.f, u);
            s.fryOnLeft -= float(1000 / f0);
        } else if (s.fryOff && released) {
            const float u = smoothstep(clampf((relAge - 0.3f * relMs) / (0.5f * relMs), 0, 1));
            const double cr = s.creakHz * (1 + 0.04f * rnd(s.rng));
            if (u > 0) { f0 = s88m::exp(s88m::log(f0) + (s88m::log(cr) - s88m::log(f0)) * double(u)); rd = lerpf(rd, 0.35f, u); }
        }
        if (s.glotLeft > 0) s.glotLeft -= perMs;
    }
    s.hz = float(f0);
    // (above C6 a voice thins, 12 dB an octave: no singer has the breath to fill the whistle register as the AGC would)
    s.gainNow = f0 > 1000 ? float(s88m::pow(1000 / f0, 2.0)) : 1.f;
    s.dph = std::min(0.5, f0 / sr);
    s.rdNow = rd;
    sing::lfRow(rd, s.row, s.w);
    s.mip = sing::lfMip(f0, sr);
    s.t0 = T.table(s.row, s.mip);
    s.t1 = T.table(s.row + 1, s.mip);
    // the two rows are read time-warped so their main excitations (te) fall together, at the blend's own te: blended
    // as they are, two pulses a little apart would comb the spectrum (a notch near 1 kHz at 110 Hz)
    s.te0 = T.te[s.row];
    s.te1 = T.te[s.row + 1];
    s.teb = s.te0 + (s.te1 - s.te0) * s.w;
    s.wa0 = s.te0 / s.teb; s.wb0 = (1 - s.te0) / (1 - s.teb);
    s.wa1 = s.te1 / s.teb; s.wb1 = (1 - s.te1) / (1 - s.teb);
    s.len = T.len[s.mip];
    // breathy voices never quite close: a leak of flow (and of noise) through the closed phase
    // (and some of the noise is there all through the period: ASP_LEAK, the breath not a chuff a period)
    // (a breathy voice's noise more pulsed than a modal one's, as measured: 1.75 against 1.57)
    s.leak = ASP_LEAK * (1 - 0.5f * clampf((rd - 0.6f) / 1.5f, 0, 1));
    s.amp = amp;
    s.newPeriod = true;
    if (periodTap != nullptr) periodTap(periodTapCtx, PeriodInfo { this, int(&s - sg), double(s.hz), ctlHz, ageMs });
}

float Choir::glottis(Singer& s, float& flow) {
    s.ph += s.dph;
    if (s.ph >= 1) { s.ph -= 1; period(s); }
    float v;
    if (c.wave != nullptr) { // WAVE GLOTTIS: a frame of a ROM table (two, blended), band-limited for this period's pitch
        const WaveSet& ws = *c.wave;
        const float fp = clampf(c.wavePos / 127, 0, 1) * float(std::max(0, ws.frames - 1));
        const int f0 = int(fp), f1 = std::min(ws.frames - 1, f0 + 1);
        const int l = ws.levelFor(s.dph);
        const float a = ws.at(f0, l, s.ph), b = ws.at(f1, l, s.ph);
        v = (a + (b - a) * (fp - float(f0))) * 0.6f;
    } else {
        const double p = s.ph, tb = s.teb;
        const double p0 = p < tb ? p * s.wa0 : s.te0 + (p - tb) * s.wb0;
        const double p1 = p < tb ? p * s.wa1 : s.te1 + (p - tb) * s.wb1;
        const float a = sing::lfRead(s.t0, s.len, p0), b = sing::lfRead(s.t1, s.len, p1);
        v = (a + (b - a) * s.w) * SRC_GAIN;
    }
    flow = sing::flowRead(sing::pulseTables(), s.row, s.w, s.ph);
    if (s.tiltA < 1) { s.tiltZ += (v - s.tiltZ) * s.tiltA; v = s.tiltZ; }
    return v * s.amp;
}

void Choir::release() {
    if (released || fading) return;
    if (tailMs > 0 && on && !fin) { fading = true; fadeLeft = tailMs; } // the tail: the vowel held on, fading
    else released = true;
}

// the key of a tuning that sounds nearest a pitch (both as fractional notes)
static double nearestKey(const float* keys, double m) {
    if (keys == nullptr) return std::round(m);
    double best = keys[0];
    for (int k = 1; k < 128; ++k) if (std::fabs(keys[k] - m) < std::fabs(best - m)) best = keys[k];
    return best;
}

void Choir::control(int count, const ChoirCtl& ctl) {
    if (!on) return;
    c = ctl;
    if (fading) { // the tail fades (quadratic, so most of it goes early); at its end the word ends silent
        fadeLeft -= float(count / sr * 1000);
        const float u = std::max(0.f, fadeLeft / tailMs);
        fadeG = u * u;
        if (fadeLeft <= 0) { fading = false; released = true; }
    }
    // a character keeps to its range: a note outside it sung an octave (or more) in, the octave chosen as the note
    // starts (a slide across the edge does not jump); then COARSE and FINE over it
    if (keepLo >= 0) {
        if (!foldSet) {
            const double m = 69 + 12 * s88m::log2(std::max(1.0, c.hz) / 440);
            foldOct = m < keepLo - 0.5 ? int(std::ceil((keepLo - 0.5 - m) / 12)) : m > keepHi + 0.5 ? -int(std::ceil((m - keepHi - 0.5) / 12)) : 0;
            foldSet = true;
        }
        if (foldOct != 0) c.hz *= s88m::exp2(double(foldOct));
    }
    // SNAP: the pitch snapped to the semitone (a slide or a bend steps), before COARSE and FINE
    if (snap) { const double m = 69 + 12 * s88m::log2(std::max(1.0, c.hz) / 440); c.hz = 440 * s88m::exp2((nearestKey(c.keys, m) - 69) / 12); c.overshoot = 0; c.legato = 0; }
    if (c.tune != 0) c.hz *= s88m::exp2(double(c.tune) / 12);
    // the doomed workstation's singers: pushed sharp, a sing-song bounce on each note, a nose, rounded vowels
    if (sharp != 0) c.hz *= s88m::exp2(double(sharp) / 1200);
    if (bounce != 0) c.hz *= s88m::exp2(double(bounce) * s88m::sin(2 * PI * 2.2 * noteMs / 1000) / 12);
    if (nasalT > 0) c.nasal = std::max(c.nasal, nasalT);
    // the new voices': FLIP (two quick turns up and back in a note's first 240 ms), PRESS (Rd pressed, the effort up),
    // GROWL and WHISTLE under the singer's own
    if (flip > 0 && noteMs < 240) { const double u = s88m::sin(PI * noteMs / 120); c.hz *= s88m::exp2(double(flip) * u * u / 12); }
    if (press > 0) { c.rd *= 1 - 0.6f * press; c.effort = std::min(100.f, c.effort + 50 * press); }
    if (growlT > 0) c.growl = std::max(c.growl, growlT);
    if (whistleT > 0) c.whistle = std::max(c.whistle, whistleT);
    if (round > 0) c.vowelShift = clampf(c.vowelShift + round, -1, 1);
    cons = c.cons;
    const double dt = count / sr;
    ageMs += dt * 1000;
    noteMs += dt * 1000;
    spkAge += float(dt * 1000);
    frameAt += count;
    bool all = true;
    const bool newFrame = frameAt >= frameLen;
    if (newFrame) { // the frame clock: every singer moves on 10 ms and takes a new target
        frameAt -= frameLen;
        for (int i = 0; i < n; ++i) {
            Singer& s = sg[i];
            s.from = s.to;
            advance(s, stepMs);
            if (s.done) { s.to.av = s.to.ah = s.to.af = s.to.ab = 0; continue; }
            if (s.wait > 0) continue;
            s.to = eval(s, s.idx, s.t, c.vowelShift);
        }
    }
    if (inhaleLen > 0 && inhaleMs < inhaleLen) inhaleMs += float(dt * 1000);
    // EFFORT (the velocity moves it: 100 is as set; SHAPE moves it too): Rd, a tilt, a level and the breath
    effortNow = clampf(c.effort + sty->effort + (c.vel * 127 - 100) * 0.5f + (c.shape - 50) * 0.8f, 0, 100);
    const float breathE = clampf(c.breath + sty->breath, 0, 1); // (the style's breath over the operator's)
    const float soft = clampf((50 - effortNow) / 50, 0, 1);
    const float tl = soft * 8; // dB down at 3 kHz
    tiltHz = tl > 0.1f ? 3000 / std::sqrt(s88m::pow(10.f, tl / 10) - 1) : 0;
    const float tiltA = tiltHz > 0 ? float(1 - s88m::exp(-2 * PI * tiltHz / sr)) : 1.f;
    levelK = s88m::pow(10.f, (effortNow - 50) / 50 * LEVEL_DB / 20);
    if (released) relAge += float(dt * 1000);
    // the pitch's dynamics: OVERSHOOT sets the damping (1 none .. 0.3 a lot), LEGATO how slowly the pitch moves
    const bool robot = buzz;
    // (as voiced to 40, the default; from there the knob goes on down to 0.45, Saitou's measured singers and past them. It
    // stopped at 0.74 and OVERSHOOT 80 was 6 cents, 0 was 3)
    const double zeta = robot ? 1.0 : c.overshoot <= 40 ? 1.0 - 0.32 * c.overshoot / 100 : std::max(0.45, 0.872 - 0.422 * (c.overshoot - 40) / 40);
    const double wn = 2 * PI * (robot ? 20.0 : 18.0 * s88m::exp2(-c.legato / 100 * 1.45));
    const double base = 12 * s88m::log2(std::max(1.0, c.hz) / 440);
    const float jk = float(1 - s88m::exp(-dt / 0.2)), sq = robot ? 0.f : 1.f;
    float reg = clampf(1 - c.vibReg / 100, 0, 1);
    if (wobble > 0) reg = clampf(reg + 0.8f * wobble, 0, 1.6f); // WOBBLE: the vibrato's rate and depth wander more
    const float pos4[maxSingers] = { -0.27f, 0.27f, -0.8f, 0.8f }, pos3[3] = { 0, -0.8f, 0.8f }, pos2[2] = { -0.5f, 0.5f };
    for (int i = 0; i < n; ++i) {
        Singer& s = sg[i];
        s.tiltA = tiltA;
        // STAGE: the singers placed left to right (equal power; one in the middle is in both at full)
        // (a double stands by the lead, the lead in the middle)
        const float p = clampf(s.isDouble ? 0.9f * c.stage / 100 : sg[1].isDouble && n == 2 ? 0.f : c.stage / 100 * (n == 4 ? pos4[i] : n == 3 ? pos3[i] : n == 2 ? pos2[i] : 0.f), -1, 1);
        const float th = float((p + 1) * PI / 4);
        s.panL = s88m::cos(th) * 1.41421356f;
        s.panR = s88m::sin(th) * 1.41421356f;
        // the breath: each engine's own above 30 (its noise against its voice, as the singers' breathy HNR has it)
        s.aspE = breath + breathE * (1 + (BREATH_E[s.engine == SE_CUBE && c.cube == nullptr ? SE_KLATT : s.engine] - 1) * clampf((breathE - 0.3f) / 0.5f, 0, 1)) + soft * 0.2f;
        // a voiced consonant's pitch dip, the deeper the more it closes (not the held sound's: a hummed note stays on its pitch)
        {
            const Seg& sgN = segs[std::clamp(s.idx, 0, std::max(0, nsegs - 1))];
            const float want = classicT && !robot && !s.done && s.wait <= 0 && s.idx != hold && !vowelish(sgN.kind) && sgN.av > 0.2f ? -CONS_DIP_ST * clampf(1.25f * (1 - sgN.av), 0, 1) : 0.f;
            s.consC += (want - s.consC) * float(1 - s88m::exp(-dt * 1000 / CONS_DIP_MS));
        }
        // JUST: toward the just ratio of this singer's tone over the chord's root, with a lag of about 200 ms
        float want = 0;
        if (c.just > 0) {
            const int midi = int(std::lround(69 + base + s.semis));
            const int root = c.root >= 0 ? c.root : ((int(std::lround(69 + base)) % 12) + 12) % 12;
            int tones = c.root >= 0 ? c.tones : 0;
            if (c.root < 0) for (int k = 0; k < n; ++k) tones |= 1 << ((int(sg[k].semis) % 12 + 12) % 12);
            want = justCents(midi - root, tones) / 100 * c.just / 100;
        }
        s.justC += (want - s.justC) * jk;
        // SPREAD: the onset's error, corrected over about a quarter second
        const float sp = s.spread0 * s88m::exp(-float(noteMs) / 250) * sq;
        // GHOST CHOIR: the singers drift apart over the note's first two seconds
        const float apartC = apart > 0 ? s.apartK * apart * std::min(2.f, float(noteMs) / 1000) : 0.f;
        // a double's lag: its pitch stays on the last note that much longer (a fresh note waits instead)
        double note = base + s.semis;
        if (s.lagLeft > 0) { note = s.lagTarget; s.lagLeft -= float(dt * 1000); }
        double target = note + (s.cents + apartC) / 100 + s.justC + sp + s.noteOff;
        // STYLE's gestures: a scoop into a legato note (decaying), a bend up through a long note's middle, a flip's turn
        // up, a fall at the release (as the level fades)
        if (s.gest != 0) { target += s.gest; s.gest *= float(s88m::exp(-dt / GEST_TAU)); if (std::fabs(s.gest) < 1e-3f) s.gest = 0; }
        if (s.bendSt > 0 && lenMs > 0) { const float u = clampf(float((noteMs - 0.15 * lenMs) / (0.7 * lenMs)), 0, 1); target += s.bendSt * s88m::sin(float(PI) * u) * s88m::sin(float(PI) * u); }
        if (s.flipT < FLIP_MS) { const float u = s.flipT / FLIP_MS; target += s.flipSt * s88m::sin(float(PI) * u); s.flipT += float(dt * 1000); }
        if (released && s.fallSt != 0) target += s.fallSt * smoothstep(relAge / std::max(1.f, 0.85f * relMs));
        if (s.spkPert != 0.f) { s.spkPert *= float(s88m::exp(-dt * 1000.0 / 30.0)); if (std::fabs(s.spkPert) < 1e-3f) s.spkPert = 0.f; }
        if (style == SS_SPOKEN) { // (speech's tune over the note + consonant-intrinsic F0 perturbation)
            if (hold < 0) {
                // Continuous SAY prosody: phrase-reset declination + natural word-length stress (no periodic sine warble!)
                const Seg& curS = segs[std::clamp(s.idx, 0, std::max(0, nsegs - 1))];
                const bool isSchwa = std::strcmp(curS.k, "AX") == 0;
                const bool nextIsPause = (s.idx + 1 < nsegs && segs[s.idx + 1].kind == 'P') || (s.idx + 2 < nsegs && segs[s.idx + 2].kind == 'P');
                const float decl = 1.15f * std::min(spkAge / 1000.f, 2.6f);
                float stress = 0.f;
                if (vowelish(curS.kind)) {
                    const float u = clampf(float(s.t / std::max(1.0, double(curS.dur))), 0.f, 1.f);
                    if (isSchwa) stress = -0.8f;
                    else if (curS.dur >= 120.f) stress = 1.15f * s88m::sin(float(PI) * u);
                }
                const float contRise = (nextIsPause && s.idx + 3 < nsegs) ? 1.35f : 0.f;
                const float endFall = (s.idx + 2 >= nsegs) ? -2.6f * clampf(float(s.idx + 2 - nsegs) / 2.f, 0.f, 1.f) : 0.f;
                target += 0.9f + stress + contRise - decl + endFall + s.spkPert;
            } else {
                const float u = clampf(float(noteMs) / (lenMs > 0 ? lenMs : 300.f), 0, 1);
                target += spkAcc * s88m::sin(float(PI) * std::min(1.f, u * 1.5f)) - SPK_DECL * std::min(spkAge / 1000, SPK_DECL_S) + s.spkPert;
            }
        } else if (spoken) {
            target += s.spkPert;
        }
        // a move to a new note (a step of the note's pitch): its own speed (up slower than down, each move a little
        // different), first a preparation, a short move against it, and the level dipping as it goes
        if (s.haveTarget && s.pitchOn && !robot && !snap && std::fabs(note - s.lastTarget) >= 0.5) {
            const double d = note - s.lastTarget;
            const float leapBoost = std::fabs(d) > 3.5 ? 1.35f : 1.0f;
            const float shortBoost = (lenMs > 0 && lenMs < 350) ? 1.35f : 1.0f;
            s.moveWn = clampf(std::max(0.65f, (d > 0 ? upT : downT)) * leapBoost * shortBoost * s88m::exp(0.08f * gauss(s.rng)), 0.65f, 2.4f);
            const bool skipPrep = std::fabs(d) > 3.0 || (lenMs > 0 && lenMs < 380);
            if (skipPrep) {
                s.prepLeft = 0;
                s.prepBy = 0;
            } else {
                const float side = d > 0 ? -1.f : 1.f;
                s.prepLeft = 20.f * clampf(1 + 0.2f * gauss(s.rng), 0.5f, 1.4f);
                s.prepBy = float(-d) * 0.25f + side * (PREP_ST * 0.4f) * prepT * c.overshoot / 40;
            }
            s.dipT = 0;
            if (leadMs > 15 && noteMs < 30) { // (a word opening on consonants: the move made in them, landing by the vowel)
                s.prepLeft = 0;
                s.moveWn = std::max(s.moveWn, clampf(float(LEAD_K / (leadMs / 1000) / wn), 0.15f, 2.5f));
            }
        }
        s.lastTarget = note;
        s.haveTarget = true;
        if (s.prepLeft > 0) { target += s.prepBy; s.prepLeft -= float(dt * 1000); }
        if (s.dipT < 1e8f) s.dipT += float(dt * 1000);
        if (!s.pitchOn && s.wait <= 0) { // SCOOP: a fresh note comes in from above or below (a character's swoop from below); its first period starts now
            s.px = target + (robot ? 0.0 : double(scoopNow * s.scoopK - swoopNow));
            s.pv = 0;
            s.pitchOn = true;
            period(s);
            s.ph = 0;
        }
        // the second-order system: f'' + 2 zeta w f' + w^2 f = w^2 target (semi-implicit Euler, a control block a step);
        // a fresh note's first 250 ms settle slower (the singers measured settle within 15 cents in about 175 ms)
        if (s.pitchOn) {
            double w = robot ? wn : wn * double(s.moveWn) * (s.engine == SE_SUNG ? SUNG_MOVE_K : 1.0);
            if (s.settleT < 250 && !robot) { if (std::fabs(target - s.px) < 1.2) w = std::min(w, 2 * PI * double(sty->settleHz)); s.settleT += float(dt * 1000); }
            s.pv += (w * w * (target - s.px) - 2 * zeta * w * s.pv) * dt;
            s.px += s.pv * dt;
        }
        // the voicing's swell at a fresh vowel (softer slower), and the dip at a move
        if (s.onsetU < 1 && s.wait <= 0) s.onsetU = std::min(1.f, s.onsetU + float(dt * 1000) / (ONSET_MS * onsetT * s.onsetK * (s.engine == SE_SUNG && !spoken ? SUNG_ONSET_K : 1.f) * (1 + 0.6f * soft - 0.35f * clampf((effortNow - 50) / 50, 0, 1))));
        const float dipMs = DIP_MS / std::sqrt(std::max(0.2f, s.moveWn)); // (a slow move dips longer)
        // (the swell fast at first, then slower: a singer's onset is heard on its beat, then grows 170 ms to full)
        const float sw = s.onsetU < 1 ? (1 - s88m::exp(-4 * s.onsetU)) / (1 - s88m::exp(-4.f)) : 1.f;
        s.avK = sw * (s.dipT < dipMs && !robot ? 1 - DIP * (s.engine == SE_SUNG ? SUNG_DIP_K : 1.f) * s88m::sin(float(PI) * s.dipT / dipMs) : 1.f);
        if (s.flipT < FLIP_MS) s.avK *= 1 - 0.4f * s88m::sin(float(PI) * s.flipT / FLIP_MS); // (the break dips, 4 dB)
        // the vibrato's envelope: from VIB DELAY after the word (carried through legato notes: the classical way), or late
        // in each note (a share of its length, restarted on each), on this note or not; it lets go with the note
        {
            float tgt;
            if (sty->vibLate > 0) {
                const float at = std::max(0.6f * c.vibDelay * s.vibOnK, s.vibAtMs > 0 ? s.vibAtMs : c.vibDelay * s.vibOnK + 200);
                tgt = smoothstep(float((noteMs - at) / s.vibRiseMs));
            } else tgt = smoothstep(float((ageMs - 0.35 * c.vibDelay * s.vibOnK) / ((0.65f * c.vibDelay + 60) * s.vibOnK)));
            tgt *= s.vibOn * (released ? 1 - smoothstep(std::min(1.f, relAge / std::max(1.f, 0.6f * relMs))) : 1.f);
            // (followed over 60 ms: a note that drops it in a legato line lets it go, it does not jump)
            s.vEnv = sty->vibLate > 0 || s.vibOn < 1 ? s.vEnv + (tgt - s.vEnv) * float(1 - s88m::exp(-dt / 0.06)) : tgt;
        }
        // the vibrato's rate and depth wander (random walks pulled home over about half a second) unless REGULARITY
        // is 100; the drift is a slower walk of a few cents
        const float sdt = float(std::sqrt(dt));
        s.vibRw += -s.vibRw * float(dt / 0.6) + reg * 1.1f * sdt * gauss(s.rng);
        s.vibDw += -s.vibDw * float(dt / 0.8) + reg * 1.1f * sdt * gauss(s.rng);
        // (DRIFT_SD cents SD, as designed, at full REGULARITY and half again at none; WOBBLE up to ten. It was 0.005 +
        // 0.012 x reg, 7 cents SD at REGULARITY 60 and 12 at 0: a held note's mean off by 10 to 18 on some draws, 2026-12-09)
        s.drift += -s.drift * float(dt / DRIFT_TAU) + DRIFT_SIGMA * (1 + 0.5f * reg) * (1 + 1.5f * wobble) * sdt * gauss(s.rng);
        const float ph0 = s.vibPh;
        s.vibPh += float(2 * PI * c.vibRate * vibR * s.vibK * s.vibRc * (1 + 0.06f * s.vibRw) * (1 + VIB_RISE * smoothstep(float((ageMs - 0.35 * c.vibDelay) / 2000))) * dt);
        // at each crossing (the pitch on its centre, so nothing jumps) the next half-cycle's own depth and rate: a
        // singer's vibrato is uneven cycle to cycle (its extent's CV about 15 %, its rate's 5 %: Prame 1997)
        if ((ph0 < float(PI)) != (s.vibPh < float(PI)) || s.vibPh > float(2 * PI)) {
            const bool sungV = s.engine == SE_SUNG; // (SUNG's as VocalSet's singers measure: docs/VOICE.md 4.3)
            s.vibCyc = clampf(1 + 0.27f * (1 + 2 * wobble) * sty->vibIrreg * gauss(s.rng), 0.4f, 1.7f);
            s.vibRc = clampf(1 + 0.035f * (sungV ? SUNG_VIB_RATE : 1.f) * sty->vibIrreg * gauss(s.rng), 0.75f, 1.25f);
        }
        if (s.vibPh > float(2 * PI)) s.vibPh -= float(2 * PI);
    }
    // JUST: singers tuning to each other listen to each other, and their slow drift goes together (the ensemble's
    // pitch wanders, its intervals don't); the fast flutter stays each one's own
    if (c.just > 0 && n > 1) {
        float m = 0, sl = 0;
        for (int i = 0; i < n; ++i) { m += sg[i].drift / float(n); sl += sg[i].slope / float(n); }
        for (int i = 0; i < n; ++i) { sg[i].drift += (m - sg[i].drift) * c.just / 100; sg[i].slope += (sl - sg[i].slope) * c.just / 100; }
    }
    const float k = float(frameAt / frameLen);
    for (int i = 0; i < n; ++i) {
        Singer& s = sg[i];
        auto flush = [](float& z) { if (std::fabs(z) < 1e-20f) z = 0; }; // no denormals in the silences
        for (auto& r : s.r) { flush(r.z1); flush(r.z2); }
        flush(s.npole.z1); flush(s.npole.z2); flush(s.nzero.z1); flush(s.nzero.z2);
        flush(s.p1.y1); flush(s.p1.y2); flush(s.p2.y1); flush(s.p2.y2); flush(s.tiltZ); flush(s.asp);
        flush(s.wh.y1); flush(s.wh.y2); for (auto& r : s.ringR) { flush(r.y1); flush(r.y2); }
        for (float& z : s.airZ) flush(z);
        // this block's frame: between the frame clock's targets, then the singer's own changes
        ChoirFrame F;
        const ChoirFrame &a = s.from, &b = s.to;
        for (int q = 0; q < 5; ++q) { F.f[q] = lerpf(a.f[q], b.f[q], k); F.bw[q] = lerpf(a.bw[q], b.bw[q], k); }
        F.nasal = lerpf(a.nasal, b.nasal, k);
        F.nzf = b.nzf > 300.f ? b.nzf : a.nzf; F.nzb = b.nzf > 300.f ? b.nzb : a.nzb;
        F.av = lerpf(a.av, b.av, k);
        F.q1 = lerpf(a.q1, b.q1, k); F.q2 = lerpf(a.q2, b.q2, k);
        F.cw = lerpf(a.cw, b.cw, k); F.cx = b.cx; F.ca = lerpf(a.cx == b.cx ? a.ca : b.ca, b.ca, k);
        F.cw2 = lerpf(a.cw2, b.cw2, k); F.cx2 = b.cx2; F.ca2 = b.ca2;
        F.lips = lerpf(a.lips, b.lips, k); F.velum = lerpf(a.velum, b.velum, k); F.abd = lerpf(a.abd, b.abd, k);
        if (s.engine == SE_CUBE && c.cube != nullptr) cubeAim(s, F);
        if (s.engine == SE_SUNG) { // (and the frication's, for SUNG's own: how much, and what kind)
            F.af = lerpf(a.af, b.af, k) * cons; F.ab = lerpf(a.ab, b.ab, k);
            F.fp1 = b.ap1 > 0 ? b.fp1 : a.fp1; F.ap1 = lerpf(a.ap1, b.ap1, k);
            sungAim(s, F);
        }
        shapeFrame(s, F, k);
        if (copyDrive != nullptr) copyDrive->frame(copyDrive->ctx, ageMs, F);
        if (s.engine == SE_VOX_ML) {
            s.now = F;
            // VOX-ML GRU & DDSP harmonic/cepstrum analysis run on the 100 Hz (10 ms) frame clock,
            // NOT every 16-sample control block (3000 Hz) — prevents 30x CPU overload and 30x GRU decay!
            if (newFrame || !s.pnetPrimed) {
                voxMlFrame(s, F, !s.pnetPrimed);
                s.pnetPrimed = true;
            } else if (s.burst > 0.01f) {
                if (s.fp1 > 0) s.p1.set(s.fp1, std::max(100.f, s.bp1), sr);
                if (s.fp2 > 0) s.p2.set(s.fp2, std::max(100.f, s.bp2), sr);
            }
        } else if (std::memcmp(&F, &s.now, sizeof(ChoirFrame)) != 0 || s.burst > 0) {
            s.now = F;
            if (s.engine == SE_TUBE) { tubeShape(i, F); s.f1 = F.f[0]; s.f2 = F.f[1]; }
            else coeffs(s, F);
        }
        // the singer's formant: a peak near 3 kHz (lower in a longer tract), RING over its default and the classic
        // singers' own (the singers measured ring 6..34 dB more than the engines did, docs/VOICE-MEASURED.md reason 3)
        {
            const float rg = 1 - (1 - c.ring / 100) * (1 - ringT);
            // (less of it up high: the sopranos' high notes measured with little, a high note's harmonics too few for it)
            // (and less behind a back vowel: its F2 far under the cluster, the cluster's own level falls with it; the
            // singers' OH and OO measured 7..12 dB under their EE; the cube's frames ring of their own, so less still)
            const int re = s.engine == SE_CUBE && c.cube == nullptr ? SE_KLATT : s.engine;
            // (the twang's lift the same bands, wider and weaker: a broad rise, not a peak)
            const float ringU = std::max(clampf((rg - 0.15f) / 0.85f, 0, 1), TWANG_RING * twangT);
            s.ringG = RING_GAIN * ringU * clampf(1 - (float(s.hz) - RING_HI) / 550, 0.25f, 1) * RING_SRC[re]
                * lerpf(1, re == SE_CUBE ? 0.12f : 0.4f, clampf((1500 - F.f[1]) / 700, 0, 1))
                // (and less pushed past forte: the pressed source brightens the cluster of itself; the singers' belt measured
                // no brighter at 3 kHz than their forte, the engines' 4..10 dB brighter. And less with level all the way:
                // the singers' SPR climbs 0..6 dB per 10 dB of level, the engines' 6..14)
                * s88m::exp2(-std::max(0.f, effortNow - 70) / 30 * 1.5f) * s88m::exp2(-(effortNow - 50) / 50 * RING_EFF);
            // (on the singer's own F3..F5, drawn into their cluster by shapeFrame; each as narrow as a formant, so the band
            // rings through the period as a singer's does)
            if (copyDrive != nullptr) s.ringG = 0; // (copy synthesis: the measured formants carry the singer's own)
            if (s.ringG > 0) for (int q = 0; q < 3; ++q) s.ringR[q].set(F.f[2 + q], lerpf(RING_BW, 200, rg > 0.2f ? 0.f : twangT), sr);
        }
        if (s.voiced) { // the vowels evened out (run() follows the voiced power)
            s.voiced = false;
            const float want = std::clamp(s88m::pow(AGC_REF / std::sqrt(std::max(1e-9f, s.pw)), 0.8f), 0.25f, 3.2f);
            s.agc += (want - s.agc) * agcK * float(count) / 16;
        }
        all = all && sg[i].done && sg[i].from.av + sg[i].from.ah + sg[i].from.af + sg[i].from.ab < 1e-4f;
    }
    if (all && (inhaleLen <= 0 || inhaleMs >= inhaleLen)) fin = true;
}

// the parallel branch (KLATT's and FOF's): frication and the stops' bursts, noise through two band-passes
float Choir::parallel(Singer& s, float af, float ab, float k) {
    const ChoirFrame &a = s.from, &b = s.to;
    float fr = 0;
    const float fa = af + s.burst;
    if (fa > 1e-4f || ab > 1e-4f || s.click > 0) {
        const float ns = rnd(s.rng) + s.click;
        s.click = 0;
        float p1 = 0, p2 = 0;
        const float ap1 = lerpf(a.ap1, b.ap1, k), ap2 = lerpf(a.ap2, b.ap2, k);
        if (s.fp1 > 0) p1 = s.p1.run(ns);
        if (s.fp2 > 0) p2 = s.p2.run(ns);
        const float w1 = s.burst > 0.01f ? 1.f : ap1, w2 = s.burst > 0.01f ? 0.4f : ap2;
        fr = fa * (w1 * p1 + w2 * p2) * 1.4f + ab * ns * 0.25f + s.burst * ns * 0.1f;
        s.burst *= s.burstK;
        if (s.burst < 1e-4f) s.burst = 0;
    }
    return fr;
}

float Choir::air(Singer& s, float x) const {
    // (two one-pole high-passes at AIR_HZ: -12 dB an octave under it)
    const float a = airA;
    s.airZ[0] += (x - s.airZ[0]) * a; const float h1 = x - s.airZ[0];
    s.airZ[1] += (h1 - s.airZ[1]) * a; const float h2 = h1 - s.airZ[1];
    return h2 * AIR_K;
}

float Choir::klatt(Singer& s, float src, float aspN, float in, float av, float ah, float af, float ab, float k) {
    const bool cleanSpeech = spoken || buzz;
    float x = src * av + aspN * (ah * 0.9f + (cleanSpeech ? 0.f : s.aspE * av * 0.6f)) + in * 0.5f;
    if (cleanSpeech && s.now.nzf > 300.f) {
        const float xn = s.npole.run(s.nzero.runAnti(x));
        x = lerpf(x, xn, clampf(s.now.nasal, 0.f, 1.f));
    } else {
        x = s.nzero.runAnti(x);
        x = s.npole.run(x);
    }
    for (int r = 4; r >= 0; --r) x = s.r[r].run(x);
    float fr = 0;
    float bright = 0;
    if (cleanSpeech) {
        const Seg* fs = &segs[s.idx];
        if (fs->af <= 0 && s.idx + 1 < nsegs && segs[s.idx + 1].af > 0) fs = &segs[s.idx + 1];
        else if (fs->af <= 0 && s.idx > 0 && segs[s.idx - 1].af > 0) fs = &segs[s.idx - 1];
        const char* fk = fs->k;
        auto is = [&](const char* a) { return std::strcmp(fk, a) == 0; };
        const float g = is("SH") || is("ZH") || is("CH") || is("J") ? SPK_FRIC_SH : is("F") || is("TH") || is("V") || is("DH") ? SPK_FRIC_F : is("S") || is("Z") ? SPK_FRIC_S : 1.f;
        const float vf = af > 0.05f ? 1 - (1 - SPK_VFRIC) * clampf((af - 0.05f) / 0.2f, 0, 1) : 1.f;
        const float abSpk = (is("F") || is("V") || is("TH") || is("DH")) ? ab * 0.12f : ab * 0.15f;
        fr = parallel(s, af, abSpk, k) * g;
        // Clean lip-radiation differentiation with NO unfiltered air() bypass smearing vowel formant valleys!
        bright = (x + (buzz ? 0.95f : 0.75f) * (x - s.xPrev)) * vf;
    } else {
        fr = parallel(s, af, ab, k);
        bright = x + EMPH * (x - s.xPrev) + air(s, src * av + aspN * s.aspE * av * 0.6f); // the chip's output stage: a lift in the highs, for the consonants and the buzz
    }
    s.xPrev = x;
    // a singer evens the vowels out: EE, OO and a hum let less of the buzz through the tract than AH does. The voiced
    // sound's power (over its voicing) is followed while it is voiced; control() brings it toward AH's, partly
    if (av > 0.25f && !unvoiced) { s.pw += (bright * bright / (av * av) - s.pw) * agcPw; s.voiced = true; }
    float out = bright * s.agc * (cleanSpeech ? 0.72f : 0.55f);
    if (s.whG > 0) out += s.wh.run(bright) * s.whG * 2.5f * s.agc;
    return out * levelK + fr * 0.5f * FRIC_LIFT * std::sqrt(levelK);
}

// FOF: at each glottal closure a grain starts for each formant, a sinusoid at the formant's frequency under an
// envelope that rises over the skirt's time ((1 - cos) / 2, its width the skirt's bandwidth) and decays as the
// formant's bandwidth says (exp(-pi B t)); its amplitude is the source's at that frequency (the PULSE table's harmonic,
// this period's Rd) times the tract's gain there. Rodet (1984)
void Choir::fofStart(Singer& s, float av) {
    const sing::PulseTables& T = sing::pulseTables();
    // the skirt: sharper (a wider skirt, a brighter grain) the harder the singer sings
    // (F1's the longest: its skirt is what would bury F2 under it)
    const float attMs = 2.2f + 1.6f * clampf((60 - effortNow) / 60, 0, 1);
    for (int k = 0; k < 5; ++k) {
        const int attN = std::max(2, int(attMs * (k == 0 ? 2.f : 1.f) * 0.001f * float(sr)));
        const float f = s.fofF[k];
        if (f >= 0.46f * float(sr) || av <= 1e-4f) continue;
        const float hh = std::clamp(f / std::max(20.f, s.hz), 1.f, float(sing::PulseTables::MAXH - 1));
        const int h = int(hh);
        const float u = hh - float(h);
        const float m0 = T.hmag[s.row][h] + (T.hmag[s.row][h + 1] - T.hmag[s.row][h]) * u;
        const float m1 = T.hmag[s.row + 1][h] + (T.hmag[s.row + 1][h + 1] - T.hmag[s.row + 1][h]) * u;
        FofGrain& g = s.fof[k].g[s.fof[k].next];
        s.fof[k].next = (s.fof[k].next + 1) % 6;
        const double w = 2 * PI * f / sr;
        g.re = 1; g.im = 0;
        g.cr = float(s88m::cos(w)); g.ci = float(s88m::sin(w));
        g.env = s.fofAmp[k] * (m0 + (m1 - m0) * s.w) * s.amp * av * FOF_GAIN * std::sqrt(150 / std::max(40.f, s.hz)); // (grains come f0 times a second: their power goes as f0)
        g.decay = float(s88m::exp(-PI * std::max(20.f, s.fofBw[k]) / sr));
        g.attN = attN;
        g.attC = float(s88m::cos(PI / attN)); g.attS = float(s88m::sin(PI / attN));
        g.att = 1; g.atS = 0;
        g.age = 0;
        g.life = int(std::min(0.035 * sr, 5.75 / (PI * std::max(20.f, s.fofBw[k])) * sr)); // (to -50 dB)
    }
}

float Choir::fofRun(Singer& s, float src, float aspN, float av, float ah, float af, float ab, float k) {
    if (s.newPeriod) { s.newPeriod = false; fofStart(s, av); }
    // below F1 the tract passes the source as it is (the cascade's gain is 1 there): the grains, each a formant, leave
    // the fundamental out, and a bass without it is heard an octave up (Paul: "the tenor and bass play the same octave")
    s.fofLo1 += (src * av - s.fofLo1) * s.fofLoK;
    s.fofLo2 += (s.fofLo1 - s.fofLo2) * s.fofLoK;
    float y = s.fofLo2 * FOF_LO;
    for (int f = 0; f < 5; ++f)
        for (FofGrain& g : s.fof[f].g) {
            if (g.age >= g.life) continue;
            const float re = g.re * g.cr - g.im * g.ci, im = g.re * g.ci + g.im * g.cr;
            g.re = re; g.im = im;
            float e = g.env;
            if (g.age < g.attN) { // (1 - cos) / 2, the cosine turned a step a sample
                e *= 0.5f * (1 - g.att);
                const float c2 = g.att * g.attC - g.atS * g.attS, s2 = g.att * g.attS + g.atS * g.attC;
                g.att = c2; g.atS = s2;
            }
            y += e * im;
            g.env *= g.decay;
            ++g.age;
        }
    // the breath and the H: noise through band-passes at F1..F3
    const float nz = aspN * (ah * 0.9f + s.aspE * av * 0.6f);
    if (nz != 0) y += (s.fn[0].run(nz) + 0.7f * s.fn[1].run(nz) + 0.4f * s.fn[2].run(nz)) * 2.5f;
    if (av > 0.25f && !unvoiced) { s.pw += (y * y / (av * av) - s.pw) * agcPw; s.voiced = true; }
    float out = (y + 0.6f * air(s, src * av + aspN * s.aspE * av * 0.6f)) * s.agc * 0.55f; // (FOF's grains keep more over 4 kHz than KLATT's cascade)
    if (s.whG > 0) out += s.wh.run(y) * s.whG * 2.5f * s.agc;
    return out * levelK + parallel(s, af, ab, k) * 0.5f * FRIC_LIFT * std::sqrt(levelK);
}

// CUBE (section 47): the vowel read from the SUNG VOWEL CUBE at the glottis's phase (so the period's jitter, growl and
// fry are the cube's too), KLATT's consonants, breath and H around it. Where the tract closes (a consonant's
// constriction: M, L, V ...) KLATT voices it, the cube giving way over the constriction's own transition
namespace {
// where (q1, q2) lies along the vowel arc (IY EH AA AO UW: the cube's Y, 0..4), the nearest point on its four legs
float arcOf(float q1, float q2) {
    static const auto pts = [] {
        std::array<std::array<float, 2>, 5> p {};
        for (int v = 0; v < 5; ++v) { Seg g; phoneme(VOWEL_ARC[v], g); tract::qFromFormants(g.f1, g.f2, p[size_t(v)][0], p[size_t(v)][1]); }
        return p;
    }();
    float best = 1e30f, at = 2;
    for (int i = 0; i < 4; ++i) {
        const float ax = pts[size_t(i)][0], ay = pts[size_t(i)][1], dx = pts[size_t(i + 1)][0] - ax, dy = pts[size_t(i + 1)][1] - ay;
        const float u = clampf(((q1 - ax) * dx + (q2 - ay) * dy) / std::max(1e-9f, dx * dx + dy * dy), 0, 1);
        const float ex = ax + u * dx - q1, ey = ay + u * dy - q2, d = ex * ex + ey * ey;
        if (d < best) { best = d; at = float(i) + u; }
    }
    return at;
}
}

void Choir::cubeAim(Singer& s, const ChoirFrame& F) {
    s.cubeY = arcOf(F.q1, F.q2);
    s.cubeV = clampf(1 - F.cw, 0, 1);
    const WaveSet& ws = *c.cube;
    // (the register from the note's pitch, not the period's: the vibrato and the jitter move the harmonics, not the vowel)
    const float m = (s.pitchOn ? float(69 + s.px) : float(69 + 12 * s88m::log2(std::max(20.0, double(s.hz)) / 440))) + cubeReg; // (CUBE REG: another register's vowels)
    float x = 7;
    if (m <= SUNG_NOTES[0]) x = 0;
    else for (int i = 0; i < 7; ++i) if (m < SUNG_NOTES[i + 1]) { x = float(i) + (m - SUNG_NOTES[i]) / (SUNG_NOTES[i + 1] - SUNG_NOTES[i]); break; }
    s.cubeX = x;
    const float p[3] = { x / 7 * float(std::max(1, ws.dims[0]) - 1), s.cubeY / 4 * float(std::max(1, ws.dims[1]) - 1),
                         effortNow / 100 * float(std::max(1, ws.dims[2]) - 1) };
    cornersOf(ws, p, s.cubeCn);
}

// a grain at a glottal closure: the frames of the two registers it lies between, each read at its own note's pitch (where
// its recording had its formants), times the voice's tract against the register singer's (the voice type: a BASS's
// formants lower than a TENOR's on the same notes, an ALTO's than a SOPRANO's), under a Hann window two of their
// periods long centred on the frames' pulse (their middle). Overlapped a period apart they rebuild the frame exactly
// at the register's own pitch; between and around it the harmonics move under the envelope (TD-PSOLA)
void Choir::cubeGrain(Singer& s) {
    const WaveSet& ws = *c.cube;
    const int nx = std::max(1, ws.dims[0]);
    const float x = s.cubeX / 7 * float(nx - 1);
    const int x0 = std::clamp(int(x), 0, nx - 1), x1 = std::min(nx - 1, x0 + 1);
    const float fx = x - float(x0);
    auto noteOf = [&](float xi) { const float u = clampf(xi / float(std::max(1, nx - 1)) * 7, 0, 7); const int i = std::min(6, int(u)); return SUNG_NOTES[i] + (SUNG_NOTES[i + 1] - SUNG_NOTES[i]) * (u - float(i)); };
    const float n0 = noteOf(float(x0)), n1 = noteOf(float(x1)), nw = n0 + (n1 - n0) * fx;
    // the register singer's tract (the cube's low registers sung by men, its high by women), against this voice's
    const float refLen = nw <= 46 ? 18.5f : nw <= 59 ? 18.5f - (nw - 46) / 13 * 1.f : nw >= 65 ? 15.f : 17.5f - (nw - 59) / 6 * 2.5f;
    const float typeK = clampf(s.scale * refLen / LEN_REF, 0.72f, 1.4f);
    auto hzOf = [](float m) { return 440.0 * s88m::exp2((double(m) - 69) / 12); };
    // (the period's jitter stretches its grain too: a cycle a little long is a little slower all through, as it was
    // when the frames were read at the glottis's phase)
    const double jk = double(typeK) * s.jit;
    const double fw = hzOf(nw) * jk, f0 = hzOf(n0) * jk, f1 = hzOf(n1) * jk;
    int slot = 0;
    for (int k = 1; k < 4; ++k) if (s.cg[k].age - s.cg[k].len > s.cg[slot].age - s.cg[slot].len) slot = k; // (a free one, or the oldest)
    Singer::CubeGrain& g = s.cg[slot];
    g.len = std::clamp(int(2 * sr / fw), 8, int(0.06 * sr));
    g.age = 0;
    g.inc0 = f0 / sr; g.inc1 = f1 / sr;
    g.ph0 = 8.5 - 0.5 * g.len * g.inc0; g.ph1 = 8.5 - 0.5 * g.len * g.inc1; // (the window's middle on the frames' middle; kept positive)
    g.l0 = ws.levelFor(g.inc0); g.l1 = ws.levelFor(g.inc1);
    g.x0 = x0;
    g.g = s.amp * s.cubeAm * CUBE_GAIN / float(std::max(0.25, 0.5 * g.len * double(s.hz) / sr)); // (overlapped a period apart the windows sum to len / 2 periods)
    g.wc = 1; g.ws = 0;
    g.rc = float(s88m::cos(2 * PI / g.len)); g.rs = float(s88m::sin(2 * PI / g.len));
}

float Choir::cubeRun(Singer& s, float src, float aspN, float in, float av, float ah, float af, float ab, float k) {
    const float vw = s.cubeV;
    // KLATT: the consonants' voicing, the breath and the H, the frication. The voiced power followed (the AGC) is
    // the cube's in a vowel, KLATT's in a consonant (a hum, held, evened as KLATT evens it)
    const float pw = s.pw;
    const bool vd = s.voiced;
    const float rest = klatt(s, src * (1 - vw), aspN, in, av, ah, af, ab, k);
    if (s.newPeriod) { s.newPeriod = false; cubeGrain(s); } // (s.amp: the period's shimmer, growl's and fry's)
    const WaveSet& ws = *c.cube;
    const int nx = std::max(1, ws.dims[0]);
    float y = 0;
    for (Singer::CubeGrain& g : s.cg) {
        if (g.age >= g.len) continue;
        const float w = (0.5f - 0.5f * g.wc) * g.g;
        float v = 0;
        for (int i = 0; i < s.cubeCn.n; ++i) {
            const int fr = s.cubeCn.frame[i];
            const bool lo = fr % nx == g.x0;
            v += s.cubeCn.w[i] * ws.at(fr, lo ? g.l0 : g.l1, lo ? g.ph0 : g.ph1);
        }
        y += v * w;
        g.ph0 += g.inc0; g.ph1 += g.inc1;
        const float c2 = g.wc * g.rc - g.ws * g.rs, s2 = g.wc * g.rs + g.ws * g.rc;
        g.wc = c2; g.ws = s2;
        ++g.age;
    }
    if (vw >= 0.5f) {
        s.pw = pw;
        s.voiced = vd;
        if (av * vw > 0.25f && !unvoiced) { s.pw += (y * y - s.pw) * agcPw; s.voiced = true; }
    }
    return y * av * vw * s.agc * 0.55f * levelK + rest;
}

void Choir::run(float in, float& L, float& R) {
    L = R = 0;
    if (!on) return;
    const float k = float(frameAt / frameLen);
    for (int i = 0; i < n; ++i) {
        Singer& s = sg[i];
        if (s.wait > 0) continue;
        const ChoirFrame &a = s.from, &b = s.to;
        float av = lerpf(a.av, b.av, k) * s.avK, ah = lerpf(a.ah, b.ah, k) * cons, af = lerpf(a.af, b.af, k) * cons, ab = lerpf(a.ab, b.ab, k) * cons;
        if (unvoiced) { ah = std::max(ah, av * 0.7f); av = 0; }
        float flow = 0;
        float src = glottis(s, flow);
        // RASP (a style's, docs/VOICE-POP.md 4.4.5): a valve over the glottis (the ventricular folds at f0 / 2, or the
        // aryepiglottic folds free and irregular) pinching the flow, its noise on the pinch; on the loud notes
        float raspV = 0;
        if (sty->rasp > 0) {
            const float d = sty->rasp * clampf((effortNow - 35) / 40, 0, 1);
            if (d > 0) {
                float ph;
                if (sty->raspFree > 0.5f) { s.raspPh += float(2 * PI) * (70 + 25 * s.raspRw) / float(sr); s.raspRw += 0.002f * rnd(s.rng) - 0.0005f * s.raspRw; if (s.raspPh > float(2 * PI)) s.raspPh -= float(2 * PI); ph = s.raspPh; }
                else ph = float(PI) * (float(s.parity) + float(s.ph));
                const float x = ph / float(PI) - 1; // (-1..1: a parabola for (1 + cos) / 2, cheap: shut at 0, open at pi)
                raspV = d * x * x;
                src *= 1 - raspV;
            }
        }
        // aspiration: the H and the breath, gated by the glottal flow (pulsed), with what leaks through when it closes
        const float nz = rnd(s.rng);
        s.asp += (nz - s.asp) * 0.5f;
        const float gr = c.growl / 100;
        // (a whisper holds the glottis open: its noise is not pulsed)
        const float aspN = (unvoiced ? s.asp * 1.25f : s.asp * (s.leak + (1 - s.leak) * flow) * ASP_NORM * (1 + gr * 0.8f)) * (1 + 3 * raspV); // (ASP_NORM: the breath as loud as before the leak)
        if (s.engine == SE_TUBE) { // (the tube runs its lanes together, after)
            tSrc[i] = src * av + in * 0.5f;
            tFlow[i] = flow;
            tAsp[i] = aspN * (ah * 0.9f + s.aspE * av * 0.6f) * TUBE_ASP;
            tFric[i] = cons * (0.7f + 0.6f * c.diction / 100) * TUBE_FRIC_LIFT;
            tNoise[i] = rnd(s.rng);
            tAv[i] = av;
            tRing[i] = src * av;
            continue;
        }
        const float out = s.engine == SE_FOF ? fofRun(s, src, aspN, av, ah, af, ab, k)
                        : s.engine == SE_CUBE && c.cube != nullptr ? cubeRun(s, src, aspN, in, av, ah, af, ab, k)
                        : s.engine == SE_VOX_ML ? voxMlRun(s, src, flow, aspN, av, ah, af, ab, k)
                        : s.engine == SE_SUNG ? sungRun(s, src, aspN, in, av, ah, af, ab, k)
                        : klatt(s, src, aspN, in, av, ah, af, ab, k);
        // (the ring: the voiced source through the epilarynx's resonance, at the tract's own level: its AGC, EFFORT's level)
        // Skip extra sawtooth ring resonator on VOX-ML v2 real-speech model (it already models the speaker's 3 kHz resonance)
        const bool skipRing = (s.engine == SE_VOX_ML && (pnet::registry().vox4().loaded || (pnet::registry().get(pnet::ROLE_VOX) && pnet::registry().get(pnet::ROLE_VOX)->inDim >= 42)));
        const float o = (s.ringG > 0 && !skipRing) ? out + s.ring(src * av) * s.ringG * s.agc * levelK : out;
        const float trim = ENGINE_TRIM[s.engine == SE_CUBE && c.cube == nullptr ? SE_KLATT : s.engine];
        each[i] = o * s.gainNow * trim * s.lvl;
        L += each[i] * s.panL;
        R += each[i] * s.panR;
    }
    if (anyTube) {
        float y[4];
        throat->run(tSrc, tFlow, tAsp, tFric, tNoise, y);
        for (int i = 0; i < n; ++i) {
            Singer& s = sg[i];
            if (s.engine != SE_TUBE || s.wait > 0) continue;
            s.tubeLp += (y[i] * TUBE_GAIN - s.tubeLp) * tubeLpK; const float x = s.tubeLp, av = tAv[i];
            if (av > 0.25f && !unvoiced) { s.pw += (x * x / (av * av) - s.pw) * agcPw; s.voiced = true; }
            float out = x * s.agc * 0.55f;
            if (s.whG > 0) out += s.wh.run(x) * s.whG * 2.5f * s.agc;
            out *= levelK * s.gainNow * ENGINE_TRIM[SE_TUBE];
            if (s.ringG > 0) out += s.ring(tRing[i]) * s.ringG * s.agc * levelK * s.gainNow * ENGINE_TRIM[SE_TUBE];
            out *= s.lvl;
            each[i] = out;
            L += out * s.panL;
            R += out * s.panR;
        }
        for (int i = 0; i < 4; ++i) tSrc[i] = tAsp[i] = tNoise[i] = 0;
    }
    // BREATH SYNC: the breath in before the phrase, a rush of noise through the open mouth
    if (inhaleLen > 0 && inhaleMs < inhaleLen) {
        const float u = inhaleMs / inhaleLen;
        const float env = s88m::sin(float(PI) * s88m::pow(u, 0.7f)) * inhaleAmt;
        const float nz = inhaleBp.run(rnd(nrng)) * env * 0.35f;
        L += nz;
        R += nz;
    }
    L *= gain * 0.6f * fadeG;
    R *= gain * 0.6f * fadeG;
}

// VOX-ML: 100 Hz PlayerNet neural coarticulation controller + lightweight Neural-DDSP harmonic/noise voice.
// Supports continuous enunciation (c.diction 0..100): at low enunciation, phonemes melt smoothly into
// melodic singing; at high enunciation, CV transitions and sibilants pronounce crisply.
void Choir::voxMlFrame(Singer& s, const ChoirFrame& F, bool snapNow) {
    const float enun = clampf(c.diction / 100.f, 0.f, 1.f);
    const float leg = clampf(c.legato / 100.f, 0.f, 1.f);
    const float vel = clampf(c.vel, 0.05f, 1.f);
    const float eff = clampf(effortNow / 100.f, 0.f, 1.f);
    const Seg& sgN = segs[std::clamp(s.idx, 0, std::max(0, nsegs - 1))];
    const bool isCons = !vowelish(sgN.kind);
    const float prog = clampf(float(s.t / std::max(1.0, double(sgN.dur))), 0.f, 1.f);
    const float midi = float(69.0 + 12.0 * s88m::log2(std::max(30.0, double(s.hz)) / 440.0));

    // Breath arrives in 0..1. Keep the fitted centre exactly. Below it
    // subtract air from vowels only, leaving the consonants intelligible.
    const float air = clampf(c.breath, 0.f, 1.f) - .5f;
    const float breathAmt = .005f + air * (air >= 0 ? 1.99f : isCons ? .01f : 1.f);
    pnet::DdspParams dp;
    const pnet::Vox4Model& v4 = pnet::registry().vox4();
    if (v4.loaded && vox4Count > 0) {
        int pIdx = 0;
        float pProg = prog, lenMs_ = 0;
        if (spoken && hold < 0) {
            pIdx = std::clamp(s.vox4Idx, 0, vox4Count - 1);
            pProg = clampf(float(s.vox4T / std::max(18.0, double(vox->ph[pIdx].durMs))), 0.f, 1.f);
        } else {
            pIdx = std::clamp(vox->segToPh[std::clamp(s.idx, 0, std::min(nsegs - 1, 1023))], 0, vox4Count - 1);
            const Vox4Phone& vp = vox->ph[pIdx];
            float tot = 0, bef = 0;
            for (int k = vp.segStart; k <= vp.segEnd && k < nsegs; ++k) {
                if (k < s.idx) bef += segs[k].dur;
                tot += segs[k].dur;
            }
            pProg = clampf((bef + float(s.t)) / std::max(1.f, tot), 0.f, 1.f);
            lenMs_ = tot;
        }
        const Vox4Phone& vp = vox->ph[pIdx];
        const int PD = v4.projDim;
        float x[pnet::VOX5_IN_MAX] = {}; // (the wider of the two versions')
        std::memcpy(x, vox->proj + size_t(pIdx) * size_t(PD), size_t(PD) * sizeof(float));
        constexpr double PI_D = 3.14159265358979323846;
        x[PD + 0] = pProg;
        x[PD + 1] = float(s88m::sin(PI_D * double(pProg)));
        x[PD + 2] = float(s88m::cos(PI_D * double(pProg)));
        x[PD + 3] = float(s88m::log(double(std::max(18.f, vp.durMs) / 80.f)));
        x[PD + 4] = vox4Count > 1 ? clampf(float(pIdx) / float(vox4Count - 1), 0.f, 1.f) : 0.5f;
        x[PD + 5] = vp.isPause ? 1.f : 0.f;
        x[PD + 6] = vp.isVoiced ? 1.f : 0.f;
        x[PD + 7] = spoken ? 0.f : 1.f;

        if (v4.version == 5) {
            x[PD + 7] = 0.f; // (no card of this version has heard singing)
            if (vp.isStop) { // the closure, then the burst: how far off it is, and its dying away
                const float ms = (pProg - vp.burst) * (lenMs_ > 0 ? lenMs_ : std::max(18.f, vp.durMs));
                x[PD + 8] = clampf(ms / 40.f, -1.f, 1.f);
                x[PD + 9] = ms >= 0 ? float(s88m::exp(-double(ms) / 12.0)) : 0.f;
            }
            const float own = v4.spkF0[std::clamp(vox4Spk, 0, std::max(0, v4.nSpk - 1))], said = v4.stepPitch(s.net->vox4Runner, x);
            // the pitch it speaks at is its own; sung, the note's, within the speaker's range as it was learned
            const float st = spoken && hold < 0 ? said : clampf(12.f * float(s88m::log2(std::max(30.0, double(s.hz)) / double(own))), -9.f, 9.f);
            x[PD + 10] = st / 6.f;
            x[PD + 11] = float(s88m::log2(double(own) / 150.0)) + st / 12.f;
            v4.step5(s.net->vox4Runner, x);
            s.net->vox4Runner.y[v4.nHBands + v4.nNBands + 2] = said;
        } else v4.stepFrame(s.net->vox4Runner, x);
        const float* y = s.net->vox4Runner.y;
        const int NH = v4.nHBands, NN = v4.nNBands;
        const float rawAmp = clampf(y[NH + NN], 0.f, 1.2f);
        const float rawAp = clampf(y[NH + NN + 1], 0.f, 1.f);
        const float predF0St = clampf(y[NH + NN + 2], -9.f, 9.f);
        const float rawVuv = clampf(y[NH + NN + 3], 0.f, 1.f);

        // Gentle asymmetric 1-pole smoothing kills choppy phoneme-boundary dropouts while preserving sharp stops
        if (snapNow) {
            s.vox4AmpSm = rawAmp; s.vox4ApSm = rawAp; s.vox4VuvSm = rawVuv;
        } else {
            const bool crisp = v4.version == 5 && vp.isStop; // (its burst was learned where it is: not smoothed away)
            s.vox4AmpSm += (rawAmp - s.vox4AmpSm) * (crisp ? 0.95f : rawAmp > s.vox4AmpSm ? 0.65f : 0.36f);
            s.vox4ApSm += (rawAp - s.vox4ApSm) * 0.45f;
            s.vox4VuvSm += (rawVuv - s.vox4VuvSm) * 0.48f;
        }
        const float predAmp = s.vox4AmpSm;
        const float predAp = s.vox4ApSm;
        const float vuvMix = spoken ? clampf(s.vox4VuvSm * 0.84f + (vp.isVoiced ? 0.16f : 0.f), 0.f, 1.f) : std::max(vp.isVoiced ? 1.f : 0.f, s.vox4VuvSm * 0.85f);
        const float vuvGate = smoothstep((vuvMix - 0.14f) / 0.42f);

        dp.useBands = true;
        dp.glottalPhase = true;
        float hTilted[pnet::VOX4_H_MAX]; // (version 5's card says how far to bring its top down, dB an octave over 1 kHz)
        if (v4.version == 5 && v4.cal[2] != 0.f && NH <= pnet::VOX4_H_MAX)
            for (int b = 0; b < NH; ++b) hTilted[b] = y[b] - v4.cal[2] * std::max(0.f, float(s88m::log2(double(v4.hHz[b]) / 1000.0)));
        dp.hiHBandDb = v4.version == 5 && v4.cal[2] != 0.f && NH <= pnet::VOX4_H_MAX ? hTilted : y;
        dp.airy = v4.version == 5 ? v4.cal[3] : 0.f;
        dp.hiHHz = v4.hHz;
        dp.hiHBands = NH;
        dp.hiNBandDb = y + NH;
        dp.hiNHz = v4.nHz;
        dp.hiNBands = NN;
        dp.formantOverlay = spoken ? 0.f : (0.10f + 0.12f * enun);
        dp.oddEven = 0.50f;
        const float ringAmt = clampf(c.ring / 100.f, 0.f, 1.f);
        dp.singerRing = spoken ? 0.f : clampf(0.06f + 0.30f * ringAmt, 0.f, 0.48f);
        dp.brassiness = 0.f;
        dp.unison = spoken ? 0.f : clampf((c.spread / 100.f) * 0.18f, 0.f, 0.28f);
        dp.unisonCents = 3.0f;

        if (s.done) {
            dp.amp = 0.f;
            dp.noiseAmp = 0.f;
        } else {
            const float velK = 0.72f + 0.28f * vel;
            const float totalAmp = (vp.isPause ? predAmp * 0.15f : s88m::pow(std::max(0.f, predAmp), 0.90f)) * velK * (v4.version == 5 && !vp.isPause && !vowelish(sgN.kind) && sgN.kind != 'S' && sgN.kind != 'N' ? v4.cal[0] : 1.f);
            const float voShare = std::sqrt(std::max(0.f, 1.f - predAp * 0.72f)) * vuvGate;
            const float noiseShare = std::sqrt(std::max(0.01f, std::max(predAp, 1.f - vuvGate)));
            // Normalize harmonic+noise split power so total RMS stays matched to totalAmp (exact v4 Python match)
            const float mixNorm = 1.f / std::sqrt(std::max(0.25f, voShare * voShare + noiseShare * noiseShare * 0.55f));
            dp.amp = clampf(totalAmp * voShare * mixNorm, 0.f, 1.35f);
            dp.noiseAmp = clampf(totalAmp * noiseShare * mixNorm * 0.78f * (v4.version == 5 ? 1.f + (v4.cal[1] - 1.f) * (1.f - vuvGate) : 1.f) + breathAmt * 0.28f, 0.01f, 1.45f);
        }
        dp.aperiodicity = clampf(predAp * 0.52f + breathAmt * 0.16f, 0.02f, 0.75f);
        dp.brightTrimDb = spoken ? 1.8f : ((eff - 0.5f) * 2.4f + ringAmt * 0.8f);
        dp.noisePulse = 0.f;
        dp.bodyMix = 0.f;
        dp.bodyDamp = 0.58f;
        if (spoken && hold < 0) {
            s.pnetMicroSt = clampf(predF0St, -8.5f, 8.5f);
            const float baseF0 = v4.spkF0[std::clamp(vox4Spk, 0, std::max(0, v4.nSpk - 1))];
            dp.f0 = float(double(baseF0) * s88m::exp2(double(s.pnetMicroSt) / 12.0));
        } else {
            s.pnetMicroSt = clampf(predF0St * 0.04f, -0.16f, 0.16f);
            dp.f0 = float(double(s.hz) * s88m::exp2(double(s.pnetMicroSt) / 12.0));
        }
        s.f1 = F.f[0];
        s.f2 = F.f[1];
        s.net->ddsp.setFrame(dp, snapNow);
        return;
    }

    const pnet::Model* model = pnet::registry().get(pnet::ROLE_VOX);
    if (model != nullptr && model->inDim >= 48 && model->outDim >= 40) {
        // Real-speech-aligned VOX-ML v3 (S88PNET2 2x128 GRU, ZERO F0 leak, 28 sharp ERB bands + 8 clean noise bands)
        float x[48] = {};
        const Seg* pSeg = (s.idx > 0) ? &segs[s.idx - 1] : nullptr;
        const Seg* nSeg = (s.idx + 1 < nsegs) ? &segs[s.idx + 1] : nullptr;
        Seg pau; pau.kind = 'P';
        fillArtFeat(pSeg ? *pSeg : pau, x);
        fillArtFeat(sgN, x + 12);
        fillArtFeat(nSeg ? *nSeg : pau, x + 24);

        const float realDur = realPhoneDurMs(sgN.k, sgN.dur);
        const float effDur = (spoken && hold < 0) ? std::max(15.f, realDur) : std::max(15.f, sgN.dur);
        constexpr double PI_D = 3.14159265358979323846;
        x[36] = prog;
        x[37] = float(s88m::sin(PI_D * double(prog)));
        x[38] = float(s88m::cos(PI_D * double(prog)));
        x[39] = float(s88m::log(double(effDur / 80.f)));
        x[40] = nsegs > 1 ? clampf(float(s.idx) / float(nsegs - 1), 0.f, 1.f) : 0.5f;
        x[41] = x[11];      // prev is pause
        x[42] = x[24 + 11]; // next is pause
        x[43] = x[9];       // prev is voiced
        x[44] = x[24 + 9];  // next is voiced
        x[45] = x[12 + 4];  // cur is stop
        x[46] = x[12 + 5];  // cur is fricative
        x[47] = x[12 + 0];  // cur is vowel

        s.net->pnetRunner.step(*model, x);
        const float* y = s.net->pnetRunner.y;

        dp.useBands = true;
        dp.purePhase = true;
        float h28[VOX_V3_H_BANDS];
        for (int b = 0; b < VOX_V3_H_BANDS; ++b) h28[b] = clampf(y[b], -58.f, 0.f);
        dp.hiHBandDb = h28;
        dp.hiHHz = VOX_V3_H_HZ;
        dp.hiHBands = VOX_V3_H_BANDS;
        for (int b = 0; b < pnet::DDSP_N_BANDS; ++b) dp.nBandDb[b] = clampf(y[28 + b], -58.f, 0.f);

        const bool isPause = (sgN.kind == 'P');
        const float predAmp = clampf(y[36], 0.f, 1.2f);
        const float predAp = clampf(y[37], 0.f, 1.f);
        const float predF0St = clampf(y[38], -7.f, 7.f);
        const float predVuv = clampf(y[39], 0.f, 1.f);
        const float phVoiced = x[12 + 9];
        const float vuvMix = spoken ? clampf(predVuv * 0.78f + phVoiced * 0.22f, 0.f, 1.f) : std::max(phVoiced, predVuv * 0.85f);
        // Smoother transition knee avoids hard boundary silence dropouts while still killing unvoiced buzz!
        const float vuvGate = smoothstep((vuvMix - 0.14f) / 0.40f);

        dp.formantOverlay = spoken ? 0.f : (0.12f + 0.14f * enun);
        dp.oddEven = 0.50f;
        const float ringAmt = clampf(c.ring / 100.f, 0.f, 1.f);
        dp.singerRing = spoken ? 0.f : clampf(0.08f + 0.34f * ringAmt, 0.f, 0.52f);
        dp.brassiness = 0.f;
        dp.unison = spoken ? 0.f : clampf((c.spread / 100.f) * 0.20f, 0.f, 0.32f);
        dp.unisonCents = 3.2f;

        if (isPause || s.done) {
            dp.amp = 0.f;
            dp.noiseAmp = 0.f;
        } else {
            // Soft power curve lifts quiet vowel/nasal transitions cleanly (lowers dead silence & spiky crest!)
            const float envShape = s88m::pow(std::max(0.f, predAmp), 0.88f);
            const float voScale = std::sqrt(std::max(0.f, 1.f - predAp * 0.65f)) * vuvGate;
            dp.amp = clampf(envShape * voScale, 0.f, 1.15f) * (0.68f + 0.32f * vel);
            const float nMix = std::sqrt(std::max(0.015f, std::max(predAp * 0.75f, 1.f - vuvGate)));
            dp.noiseAmp = clampf(envShape * nMix * 0.85f + breathAmt * 0.30f, 0.03f, 1.25f) * (0.68f + 0.32f * vel);
        }
        dp.aperiodicity = clampf(predAp * 0.42f + breathAmt * 0.16f, 0.02f, 0.60f);
        dp.brightTrimDb = spoken ? 0.f : ((eff - 0.5f) * 2.5f + ringAmt * 0.9f);
        dp.noisePulse = 0.f;
        dp.bodyMix = 0.f;
        dp.bodyDamp = 0.58f;
        // Full honest learned prosody contour in SAY mode (no X[40] leak, no 164 Hz override!)
        if (spoken && hold < 0) {
            s.pnetMicroSt = clampf(predF0St, -6.5f, 6.5f);
            dp.f0 = float(double(VOX_V3_MEDIAN_F0) * s88m::exp2(double(s.pnetMicroSt) / 12.0));
        } else {
            s.pnetMicroSt = clampf(predF0St * 0.04f, -0.18f, 0.18f);
            dp.f0 = float(double(s.hz) * s88m::exp2(double(s.pnetMicroSt) / 12.0));
        }
        s.f1 = F.f[0];
        s.f2 = F.f[1];
        s.net->ddsp.setFrame(dp, snapNow);
        return;
    } else if (model != nullptr && model->inDim >= 42 && model->outDim >= 28) {
        // Real-speech-aligned VOX-ML v2 (CMU Arctic bdl: 3-phoneme articulatory context window, 100 Hz linear readout)
        float x[42] = {};
        if (s.idx > 0) fillArtFeat(segs[s.idx - 1], x);
        else { Seg pau; pau.kind = 'P'; fillArtFeat(pau, x); }
        fillArtFeat(sgN, x + 12);
        if (s.idx + 1 < nsegs) fillArtFeat(segs[s.idx + 1], x + 24);
        else { Seg pau; pau.kind = 'P'; fillArtFeat(pau, x + 24); }

        const float realDur = realPhoneDurMs(sgN.k, sgN.dur);
        const float effDur = (spoken && hold < 0) ? std::max(15.f, realDur) : std::max(15.f, sgN.dur);
        x[36] = prog;
        x[37] = float(s88m::sin(3.14159265358979323846 * double(prog)));
        x[38] = float(s88m::log(double(effDur / 80.f)));
        x[39] = nsegs > 1 ? clampf(float(s.idx) / float(nsegs - 1), 0.f, 1.f) : 0.5f;
        x[40] = (spoken && hold < 0) ? 0.f : clampf(float(s88m::log2(std::max(40.0, double(s.hz)) / double(VOX_REAL_MEDIAN_F0))), -1.5f, 1.5f);
        x[41] = (x[12 + 9] > 0.5f) ? 1.f : 0.f;

        s.net->pnetRunner.stepLinear(*model, x);
        const float* y = s.net->pnetRunner.y;

        dp.useBands = true;
        dp.purePhase = true;
        const bool isPause = (sgN.kind == 'P');
        const float predAmp = clampf(y[24], 0.f, 1.2f);
        const float predAp = clampf(y[25], 0.f, 1.f);
        const float predVuv = clampf(y[27], 0.f, 1.f);
        const float phVoiced = x[41];
        const float vuvMix = spoken ? clampf(predVuv * 0.72f + phVoiced * 0.28f, 0.f, 1.f) : std::max(phVoiced, predVuv * 0.85f);
        const float vuvGate = smoothstep((vuvMix - 0.16f) / 0.36f);

        // Pass the real-speech Bark envelopes directly (no artificial HF rolloff or Klatt re-filtering!)
        for (int b = 0; b < pnet::DDSP_H_BANDS; ++b) dp.hBandDb[b] = clampf(y[b], -58.f, 0.f);
        for (int b = 0; b < pnet::DDSP_N_BANDS; ++b) dp.nBandDb[b] = clampf(y[16 + b], -64.f, -6.f);

        dp.formantOverlay = spoken ? 0.f : (0.14f + 0.16f * enun);
        dp.oddEven = 0.50f;
        const float ringAmt = clampf(c.ring / 100.f, 0.f, 1.f);
        dp.singerRing = spoken ? 0.f : clampf(0.08f + 0.36f * ringAmt, 0.f, 0.55f);
        dp.brassiness = 0.f;
        dp.unison = spoken ? 0.f : clampf((c.spread / 100.f) * 0.22f, 0.f, 0.34f);
        dp.unisonCents = 3.2f;

        if (isPause || s.done) {
            dp.amp = 0.f;
            dp.noiseAmp = 0.f;
        } else {
            // Hard-gated harmonic voicing eliminates pitched buzz on unvoiced S/SH/F/P/T/K!
            const float voScale = std::sqrt(std::max(0.f, 1.f - predAp * 0.65f)) * vuvGate;
            dp.amp = clampf(predAmp * voScale, 0.f, 1.25f) * (0.65f + 0.35f * vel);
            // Match exact noise energy relative to harmonics (higher on breathy/unvoiced segments!)
            const float nMix = std::sqrt(std::max(0.02f, std::max(predAp, 1.f - vuvGate)));
            dp.noiseAmp = clampf(predAmp * nMix * 1.45f + breathAmt * 0.35f, 0.04f, 1.95f) * (0.65f + 0.35f * vel);
        }
        dp.aperiodicity = clampf(predAp * 0.45f + breathAmt * 0.18f, 0.02f, 0.65f);
        dp.brightTrimDb = spoken ? 0.f : ((eff - 0.5f) * 2.8f + ringAmt * 1.0f);
        dp.noisePulse = 0.f; // unpulsed stochastic Bark noise matches oracle DDSP cleanly
        dp.bodyMix = 0.f;    // no comb-filter body smear on real speech
        dp.bodyDamp = 0.58f;
        // In SAY mode, speak in the real speaker's natural register (124 Hz bdl) with predicted prosody contour!
        if (spoken && hold < 0) {
            s.pnetMicroSt = clampf(y[26] * 0.85f, -5.0f, 5.0f);
            dp.f0 = float(double(VOX_REAL_MEDIAN_F0) * s88m::exp2(double(s.pnetMicroSt) / 12.0));
        } else {
            s.pnetMicroSt = clampf(y[26] * 0.04f, -0.18f, 0.18f);
            dp.f0 = float(double(s.hz) * s88m::exp2(double(s.pnetMicroSt) / 12.0));
        }
        s.f1 = F.f[0];
        s.f2 = F.f[1];
        s.net->ddsp.setFrame(dp, snapNow);
        return;
    } else if (model != nullptr && model->inDim >= 12 && model->outDim >= 28) {
        // Real-audio VocalSet-trained VOX-ML v2 (16 Bark harmonic bands + 8 Bark breath bands)
        const float x[12] = {
            F.f[0] / 1000.f, F.f[1] / 3000.f, F.f[2] / 4000.f,
            F.av, std::max(F.af, s.burst), F.ah,
            isCons ? 1.f : 0.f, prog, (midi - 48.f) / 36.f, 0.5f * vel + 0.5f * eff, enun, leg
        };
        s.net->pnetRunner.step(*model, x);
        const float* y = s.net->pnetRunner.y;
        dp.useBands = true;
        const bool isStopClose = (sgN.kind == 'C' && F.av < 0.12f);
        const bool isFric = (sgN.kind == 'F');
        for (int b = 0; b < pnet::DDSP_H_BANDS; ++b) {
            if (spoken) {
                // Keep warm vocal roll-off while lifting deep Bark dips so vowels stay clear, never thin/metallic
                const float hfTame = b >= 11 ? -3.0f * float(b - 10) * 0.45f : 0.f;
                dp.hBandDb[b] = clampf(y[b] * 0.78f - 1.0f + hfTame, -46.f, 1.5f);
            } else {
                // Sung: stay faithful to the VocalSet-trained harmonic envelope for warm, natural singing tone
                const float hfTame = b >= 12 ? -1.8f * float(b - 11) : 0.f;
                dp.hBandDb[b] = clampf(y[b] * 0.85f + hfTame, -48.f, 1.f);
            }
        }
        for (int b = 0; b < pnet::DDSP_N_BANDS; ++b) {
            // Keep high-band noise above 4 kHz silky, never harsh or hissy
            const float hiCap = b >= 5 ? -36.f : (b >= 4 ? -30.f : -24.f);
            const float vowAtt = isCons ? 0.f : -9.f;
            dp.nBandDb[b] = clampf(y[16 + b] + vowAtt, -68.f, hiCap);
        }
        // Speaker-scaled vocal tract overlay: warm human bandwidths (no narrow metallic ringing!)
        const float f1Tuned = spoken ? F.f[0] : std::max(F.f[0], float(s.hz) * 1.14f);
        dp.f[0] = clampf(f1Tuned, 180.f, 1250.f);
        dp.f[1] = clampf(F.f[1], 550.f, 3050.f);
        dp.f[2] = clampf(F.f[2], 1600.f, 3950.f);
        dp.bw[0] = clampf(F.bw[0] * (1.06f - 0.14f * enun), 68.f, 220.f);
        dp.bw[1] = clampf(F.bw[1] * (1.08f - 0.14f * enun), 88.f, 260.f);
        dp.bw[2] = clampf(F.bw[2] * (1.12f - 0.14f * enun), 125.f, 360.f);
        dp.formantOverlay = spoken ? (0.48f + 0.28f * enun) : (0.26f + 0.26f * enun);
        dp.oddEven = 0.50f;
        const float ringAmt = clampf(c.ring / 100.f, 0.f, 1.f);
        const float growlAmt = clampf((c.growl + c.fry * 0.5f) / 100.f, 0.f, 1.f);
        dp.singerRing = spoken ? 0.04f : clampf(0.12f + 0.44f * ringAmt + 0.10f * eff, 0.f, 0.72f);
        dp.brassiness = clampf(growlAmt * 0.36f + std::max(0.f, eff - 0.62f) * 0.22f, 0.f, 0.45f);
        dp.unison = spoken ? 0.f : clampf((c.spread / 100.f) * 0.26f + 0.12f * (1.f - enun), 0.f, 0.42f);
        dp.unisonCents = 3.4f;
        const float ampBase = isStopClose ? 0.0f : std::max(F.av, 0.28f * (1.f - enun) * (s.done ? 0.f : 1.f));
        dp.amp = clampf(y[24], 0.20f, 1.35f) * ampBase * s.avK;
        dp.aperiodicity = clampf(y[25] * (spoken ? 0.36f : 0.48f) + s.aspE * 0.18f + breathAmt * 0.22f, 0.04f, 0.34f);
        dp.brightTrimDb = (spoken ? -1.4f : -0.9f) + (eff - 0.5f) * 3.8f + ringAmt * 1.4f - (1.f - enun) * 1.0f;
        dp.noiseAmp = isFric ? clampf(0.16f + 0.20f * enun, 0.10f, 0.38f)
                    : isCons ? clampf(0.26f + 0.32f * enun + s.aspE * 0.48f, 0.14f, 1.05f)
                             : clampf(0.06f + breathAmt * 0.36f + s.aspE * 0.20f, 0.04f, 0.65f);
        dp.noisePulse = isCons ? 0.20f : 0.82f;
        dp.bodyMix = 0.38f;
        dp.bodyDamp = 0.52f;
        s.pnetMicroSt = clampf(y[26], -0.35f, 0.35f);
    } else if (model != nullptr && model->inDim >= 12 && model->outDim >= 11) {
        // Legacy 11-output VOX-ML card fallback
        const float x[12] = {
            F.f[0] / 1000.f, F.f[1] / 3000.f, F.f[2] / 4000.f,
            F.av, std::max(F.af, s.burst), F.ah,
            isCons ? 1.f : 0.f, prog, (midi - 48.f) / 36.f, vel, enun, leg
        };
        s.net->pnetRunner.step(*model, x);
        const float* y = s.net->pnetRunner.y;
        const float nnMix = 0.72f;
        dp.f[0] = lerpf(F.f[0], y[0] * s.scale, nnMix);
        dp.f[1] = lerpf(F.f[1], y[1] * s.scale, nnMix);
        dp.f[2] = lerpf(F.f[2], y[2] * s.scale, nnMix);
        dp.bw[0] = y[3]; dp.bw[1] = y[4]; dp.bw[2] = y[5];
        dp.fg[0] = 1.15f; dp.fg[1] = 0.82f; dp.fg[2] = 0.48f;
        dp.formantMix = 0.85f;
        dp.amp = y[6] * std::max(F.av, 0.35f * (1.f - enun) * (s.done ? 0.f : 1.f)) * s.avK;
        dp.tilt = y[7];
        dp.oddEven = 0.55f;
        dp.noiseAmp = clampf(y[8] * (0.35f + 0.65f * enun) + s.aspE * 0.35f, 0.f, 1.f);
        dp.noiseHz = y[9];
        dp.noiseQ = isCons ? 2.2f : 1.1f;
        dp.aperiodicity = 0.20f;
        dp.bodyMix = 0.24f;
        s.pnetMicroSt = y[10];
    } else {
        // Built-in analytical fallback when no external S88PNET1 card is loaded
        const float vMix = 0.38f + 0.62f * enun;
        dp.f[0] = lerpf(480.f * s.scale, F.f[0], vMix);
        dp.f[1] = lerpf(1350.f * s.scale, F.f[1], vMix);
        dp.f[2] = lerpf(2550.f * s.scale, F.f[2], vMix);
        dp.bw[0] = lerpf(110.f, F.bw[0], vMix);
        dp.bw[1] = lerpf(150.f, F.bw[1], vMix);
        dp.bw[2] = lerpf(220.f, F.bw[2], vMix);
        dp.fg[0] = 1.1f; dp.fg[1] = 0.8f; dp.fg[2] = 0.45f;
        dp.formantMix = 0.85f;
        dp.amp = std::max(F.av, 0.32f * (1.f - enun) * (s.done ? 0.f : 1.f)) * s.avK * (0.45f + 0.55f * vel);
        dp.tilt = lerpf(1.85f, 1.05f, vel);
        dp.oddEven = 0.55f;
        dp.noiseAmp = clampf((F.af + s.burst) * (0.25f + 0.75f * enun) + (F.ah + s.aspE * 0.4f) * 0.45f, 0.f, 1.f);
        dp.noiseHz = isCons && F.fp1 > 300.f ? F.fp1 : 2800.f;
        dp.noiseQ = isCons ? 2.0f : 1.2f;
        dp.aperiodicity = 0.18f;
        dp.bodyMix = 0.24f;
        s.pnetMicroSt = 0.f;
    }

    dp.f0 = float(double(s.hz) * s88m::exp2(double(s.pnetMicroSt) / 12.0));
    s.f1 = dp.f[0];
    s.f2 = dp.f[1];
    if (s.to.ap1 > 0 && s.burst <= 0.01f) { s.fp1 = s.to.fp1; s.bp1 = s.to.bp1; s.fp2 = s.to.fp2; s.bp2 = s.to.bp2; }
    if (s.fp1 > 0) s.p1.set(s.fp1, std::max(100.f, s.bp1), sr);
    if (s.fp2 > 0) s.p2.set(s.fp2, std::max(100.f, s.bp2), sr);
    s.net->ddsp.setFrame(dp, snapNow);
}

float Choir::voxMlRun(Singer& s, float /*src*/, float flow, float aspN, float av, float ah, float af, float ab, float k) {
    if (pnet::registry().vox4().loaded) {
        // voxMlRun runs before ~4x downstream gain attenuation, so keep normal speech linear up to 3.1!
        float x = s.net->ddsp.tick(-1.f) * levelK * 1.25f;
        const float ax = std::fabs(x);
        if (ax > 3.1f) {
            const float excess = ax - 3.1f;
            const float lim = 3.1f + excess / (1.f + excess * 1.4f);
            x = (x >= 0.f) ? lim : -lim;
        }
        return x;
    }
    const pnet::Model* voxMod = pnet::registry().get(pnet::ROLE_VOX);
    const bool realSpeech = (voxMod != nullptr && voxMod->inDim >= 42 && voxMod->outDim >= 28);
    if (realSpeech) {
        // Real-speech VOX-ML v2 already models the full harmonic+noise envelope, plosives, fricatives & dynamics.
        // Do NOT double-multiply s.amp, pump AGC, or layer synthetic Klatt bursts on top!
        return s.net->ddsp.tick(-1.f) * levelK * 1.35f;
    }
    // Drive DDSP v2 with Choir's real glottal opening flow (for authentic glottal-pulsed aspiration)
    // and Choir's real per-cycle shimmer/growl/effort amplitude (s.amp)
    float out = s.net->ddsp.tick(clampf(flow, 0.f, 1.f)) * clampf(s.amp, 0.08f, 1.8f);
    // Warm laryngeal aspiration & H-breath from Choir's glottal-gated noise source
    const float breathG = clampf(ah * 0.28f + s.aspE * 0.18f, 0.f, 0.52f);
    if (breathG > 1e-4f) out += aspN * breathG * 0.14f;
    // Split consonant gains: boost crisp stop bursts/clicks (P/T/K/B/D/G), tame sustained fricatives (S/SH)
    const float enun = clampf(c.diction / 100.f, 0.f, 1.f);
    const Seg& sgR = segs[std::clamp(s.idx, 0, std::max(0, nsegs - 1))];
    if (af > 1e-4f || ab > 1e-4f || s.burst > 1e-4f || s.click > 1e-4f) {
        const bool isStopEvt = (sgR.kind == 'B' || s.burst > 0.02f || s.click > 0.02f);
        const float consGain = isStopEvt ? 1.18f : (sgR.kind == 'F' ? 0.34f : 0.58f);
        out += parallel(s, isStopEvt ? af : af * 0.55f, ab, k) * (0.35f + 0.65f * enun) * consGain;
    }
    if (av > 0.25f && !unvoiced) { s.pw += (out * out / (av * av) - s.pw) * agcPw; s.voiced = true; }
    return out * levelK * 1.18f;
}

// SUNG (Sung.h, docs/VOICE.md 2): the vowel along the arc and how much a vowel it is (as CUBE reads them), the note
// sung (the pitch without its vibrato), the effort along the measured pp .. ff axis (EFFORT and the velocity, as
// effortNow has them: pp at 20, velocity 40; mid at 50, velocity 100; ff at 64, velocity 127), BREATH toward the breathy singing and the belting styles (or
// PRESS) toward the belt, the tract against the type's own
void Choir::sungAim(Singer& s, const ChoirFrame& F) {
    s.cubeY = arcOf(F.q1, F.q2);
    s.cubeV = clampf(1 - F.cw, 0, 1);
    const VoiceTypeInfo& ti = voiceTypeInfo(type);
    const int t = type < 4 ? type : [&] { const int mid = (ti.lo + ti.hi) / 2; return mid < 54 ? 0 : mid < 61 ? 1 : mid < 67 ? 2 : 3; }();
    SungCtl sc;
    sc.type = t;
    s.sungType = t;
    sc.vowel = s.cubeY;
    sc.note = (s.pitchOn ? float(69 + s.px) : float(69 + 12 * s88m::log2(std::max(20.0, double(s.hz)) / 440))) + cubeReg; // (CUBE REG: as CUBE, another register's vowels)
    sc.effort = effortNow < 50 ? clampf((effortNow - 20) / 30, 0, 1) : 1 + clampf((effortNow - 50) / 14, 0, 1);
    // BREATH (docs/VOICE.md 6.1): its middle (50, a new singer's) sings SUNG_BREATH_MID of the way to the breathy
    // singers, the take liked (INTIMATE, BREATH 70, soft) 87 % of the way in aperiodicity and tilt; 0 the clear voice
    // as it was, 70 the breathy singers (the take's), 100 air over them. EFFORT and the velocity firm it: past the
    // middle's effort the breath goes, half of it by ff (all of it, quickly, for BELT and ROCK, so the belt can come)
    const float bIn = clampf(c.breath + sty->breath, 0, 1);
    float br = bIn <= 0.5f ? SUNG_BREATH_MID * bIn / 0.5f : std::min(1.f, SUNG_BREATH_MID + (1 - SUNG_BREATH_MID) * (bIn - 0.5f) / 0.2f);
    const bool beltS = style == SS_BELT || style == SS_ROCK;
    br *= beltS ? 1 - clampf((effortNow - 45) / 20, 0, 1) : 1 - 0.5f * clampf((effortNow - 50) / 30, 0, 1);
    // (speaking, the clear voice: at the middle's breath the yardstick's 266 words lose 47 %, at half 47, clear 41: 6.2)
    if (spoken) br *= SPK_BREATH;
    sc.breathy = std::max(br, style == SS_INTIMATE ? 1.f : 0.f);
    sc.air = 1 + SUNG_AIR_TOP * clampf((c.breath - 0.7f) / 0.3f, 0, 1);
    s.sungBr = sc.breathy;
    sc.belt = std::max(style == SS_BELT || style == SS_ROCK ? clampf(sc.effort - 0.8f, 0, 1) : 0.f, press);
    sc.fScale = s.scale * voiceTypeLen(t) / LEN_REF;
    for (int f = 0; f < 3; ++f) sc.fDev[f] = s.sungDev[f];
    // a consonant (docs/VOICE.md 4.5): SUNG voices it (a murmur measured in the singers' words, through the rules'
    // formants) and makes its frication (the measured S, SH or weak noise); KLATT keeps only the bursts and the H
    sc.cons = clampf(std::max(F.cw, F.cw2), 0, 1);
    sc.speech = spoken ? 1.f : 0.f;
    // (a voiced stop's closure, its voice bar, murmurs as a nasal does: low, the rest shut off. The rules' closure is F1 200)
    const bool isBar = F.cw > 0.9f && F.f[0] < 230 && F.nasal < 0.1f && F.af < 0.05f;
    s.sungBar = isBar;
    if (spoken) {
        sc.nasal = isBar ? 1.f : clampf(F.nasal, 0.f, 1.f);
        sc.nzf = isBar ? 500.f : (F.nzf > 300.f ? F.nzf : 1000.f);
        sc.nzb = isBar ? 120.f : (F.nzb > 0.f ? F.nzb : 140.f);
    } else {
        sc.nasal = std::max(clampf(F.nasal, 0, 1), F.af + F.ab > 0.05f || (F.cw > 0.9f && F.f[0] < 230) ? 1.f : 0.f);
        sc.nzf = F.nzf;
        sc.nzb = F.nzb;
    }
    for (int f = 0; f < 4; ++f) sc.cf[f] = F.f[f];
    sc.sf5 = F.f[4];
    for (int f = 0; f < 5; ++f) sc.sbw[f] = F.bw[f];
    sc.fric = clampf(F.af, 0, 1);
    // (the rules' noise peak says which: an S high and strong, an SH at 2.7 kHz; F, TH, V, DH the weak ones, broad)
    const float strong = clampf((F.ap1 - 0.4f) / 0.3f, 0, 1);
    sc.fricS = strong * clampf((F.fp1 - 3500) / 1500, 0, 1);
    sc.fricSh = strong - sc.fricS;
    s.sung.envelope(sc);
    s.sung.noiseGains();
}

float Choir::sungRun(Singer& s, float src, float aspN, float in, float av, float ah, float af, float, float k) {
    const float vw = s.cubeV;
    // SUNG sings all of it (docs/VOICE.md 5.5): the vowel and its breath, the consonants' voice and frication, the H,
    // a stop's burst and aspiration, a whisper, the breath let out after a note. KLATT sounds only for another
    // operator's signal sung through the tract (in), which SUNG has no tract to take
    float rest = 0;
    if (in != 0) { rest = klatt(s, src, aspN, in, 0.f, 0.f, 0.f, 0.f, k); s.sungKlattIdle = false; }
    else if (!s.sungKlattIdle) {
        s.sungKlattIdle = true;
        for (auto& r : s.r) r.z1 = r.z2 = 0;
        s.npole.z1 = s.npole.z2 = s.nzero.z1 = s.nzero.z2 = 0;
        s.xPrev = 0; for (float& z : s.airZ) z = 0;
    }
    const bool np = s.newPeriod;
    s.newPeriod = false;
    // (the voice as the rules voice it, av: the note's envelope; but through a sonorant, an M or an L, the vowel's
    // voicing held, the drop the measured murmur's own: the rules' av dip and the murmur together were 18..20 dB
    // where the singers dip 10)
    if (vw > 0.9f) s.sungAvV = av;
    else if (af < 0.05f) s.sungAvV = std::min(s.sungAvV, std::max(av, s.sungAvV * 0.99996f));
    // (held only as far as the rules voice it: a voiceless stop's closure, av 0, is silent, not the vowel sung on)
    float avS = af < 0.05f ? std::max(av, (s.sungAvV * (1 - vw) + av * vw) * clampf(av / 0.15f, 0, 1)) : av;
    // (spoken: a voiced stop's voice bar short-lag, as speech's are; the gain followed over 3 ms, as a switch it clicked)
    if (spoken) { s.sungBarK += ((s.sungBar ? SPK_BAR : 1.f) - s.sungBarK) * sungBarA; avS *= s.sungBarK; }
    // a stop's burst: its place from the rules' noise peak (a labial's 800 Hz, an alveolar's 4.5 kHz, a velar's 2.3),
    // its course the rules' (KLATT's decay, 5..9 ms), its level the literature's (an alveolar's or a velar's 10 dB
    // under the vowel, a labial's 14)
    float burstNow = 0;
    if (s.burst > 0) { burstNow = s.burst; s.burst *= s.burstK; if (s.burst < 1e-4f) s.burst = 0; }
    s.click = 0; // (KLATT's click: no click under SUNG, the burst's own rise is its edge)
    if (burstNow > 0) {
        const int pl = std::clamp(s.burstPlace, 0, 2);
        s.sung.burstW[0] = pl == 0 ? 1.f : 0.f;
        s.sung.burstW[1] = pl == 1 ? 1.f : 0.f;
        s.sung.burstW[2] = pl == 2 ? 1.f : 0.f;
        if (pl == 2) s.sung.setVelarBurst(s.burstHz * s.scale);
        const float placeGain = pl == 0 ? 0.28f : pl == 2 ? (spoken ? 0.58f : 0.50f) : 0.42f;
        s.sungBurstRise = std::min(1.f, s.sungBurstRise + 1000.f / float(sr)); // (in over 1 ms)
        s.sung.burstA = burstNow * s.sungBurstRise * placeGain * SUNG_BURST;
    } else { s.sung.burstA = 0; s.sungBurstRise = 0; }
    // the breath let out after a note (the singers': 0..35 ms of breath after the voice stops, within 40 dB of the
    // note): when a vowel's voicing has fallen 30 dB, its breath goes on, 26 dB under the note, dying in 12 ms (about
    // 20 ms of it within 40 dB)
    s.sungPk = std::max(avS * vw, s.sungPk * sungPkK);
    if (vw > 0.9f && avS > 0.5f * s.sungPk && avS > 0.05f) s.sungArmed = true;
    if (s.sungArmed && avS < 0.03f * s.sungPk) { s.sungArmed = false; s.sungTail = 0.05f * s.sungPk; }
    s.sungTail *= sungTailK;
    if (s.sungTail < 1e-5f) s.sungTail = 0;
    // the aspiration: an H (where the vowel gives way), a whispered vowel, a whisper, the tail; 12 dB under the
    // vowel at the rules' H (0.6), as VocalSet's weak consonants are (docs/VOICE.md 4.5)
    // (and wherever the rules do not voice: an H or a stop's aspiration rides on the next vowel's shape, its tract open,
    // so the vowel's weight alone took it away: 10..20 ms of a stop's 45..85 measured, docs/VOICE.md 6.3)
    const float ahS = unvoiced ? ah : ah * std::max(1 - vw, 1 - clampf(av / 0.3f, 0, 1));
    const float hiAsp = spoken ? s.sung.spHiAsp * avS : 0.f;
    s.sung.aspA = ahS * SUNG_ASP + s.whG * SUNG_ASP + s.sungTail + hiAsp;
    if (avS < 1e-5f && af < 1e-5f && s.sung.aspA <= 0 && burstNow <= 0 && !s.sung.primed) return rest;
    // (the onset's breath: the noise ahead of the voice while the swell grows, less on a hard (struck) onset)
    s.sung.nBoost = s.onsetU < 1 ? 1 + SUNG_ONSET_AIR * (s.glotLeft > 0 ? 0.3f : 1.f) * (1 - s.onsetU) * (1 - s.onsetU) : 1.f;
    // (the level's own swing with the vibrato, the part all the harmonics share: the singers' 2.2..3.2 dB p-p through a
    // 100 cent vibrato, its phase against the pitch each note's own (signed, their mean is -1.4..+0.1 dB). SUNG's
    // sweep through its envelope gives part of it: the rest, in quadrature, at a phase drawn for each note)
    const float lvSw = 1 + SUNG_LV_SWING[s.sungType] * std::min(2.f, s.vibDepthNow) * s88m::sin(s.vibPh + s.sungLvPh);
    const float y = s.sung.tick(s.hz, np, s.amp) * lvSw;
    // (spoken: the rules' frication, their parallel branch as KLATT's, for the singers' measured noise: an F, TH, V or
    // DH measured in song is mostly voice, its noise centred at 680 Hz where speech's are at 3.4..5 kHz; an SH 7 dB
    // under the references')
    if (spoken) {
        // (the frication by class against the references' (the same words, each fricative's level against its vowel):
        // the rules' SH and CH 5..7 dB weak, F and TH 3..4, S 1.5; a voiced fricative's voice 6 dB under its vowel, the
        // references' 9..16, its noise hidden under it)
        const Seg* fs = &segs[s.idx];
        if (fs->af <= 0 && s.idx + 1 < nsegs && segs[s.idx + 1].af > 0) fs = &segs[s.idx + 1];
        else if (fs->af <= 0 && s.idx > 0 && segs[s.idx - 1].af > 0) fs = &segs[s.idx - 1];
        const char* fk = fs->k;
        auto is = [&](const char* a) { return std::strcmp(fk, a) == 0; };
        const float g = is("SH") || is("ZH") || is("CH") || is("J") ? SPK_FRIC_SH : is("F") || is("TH") || is("V") || is("DH") ? SPK_FRIC_F : is("S") || is("Z") ? SPK_FRIC_S : 1.f;
        const float vf = af > 0.05f ? 1 - (1 - SPK_VFRIC) * clampf((af - 0.05f) / 0.2f, 0, 1) : 1.f;
        const float abSpk = 0.f;
        return (y * avS * vf + s.sung.aspOut + s.sung.burstOut) * SUNG_GAIN + rest + parallel(s, af, abSpk, k) * 0.5f * FRIC_LIFT * std::sqrt(levelK) * g;
    }
    return (y * avS + s.sung.fricOut * SUNG_FRIC + s.sung.aspOut + s.sung.burstOut) * SUNG_GAIN + rest;
}

} // namespace s88
