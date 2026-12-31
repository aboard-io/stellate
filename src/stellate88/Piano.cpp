// PIANO (Piano.h): the model. One note is
//   1. the blow: the hammer, a mass on nonlinear felt (F = K c^p (1 + mu dc/dt)), solved together with the string's
//      modes sample by sample, two or four steps a sample, until it has left the string for good (it may strike
//      again in the bass: the pulse comes back from the agraffe and throws it off and on);
//   2. the strings: when the hammer has gone, each partial n of the key's strings (n f0 sqrt(1 + B n^2), losses
//      sigma + b3 w^2) becomes the eigenmodes of its unison coupled through the bridge (Weinreich 1977: one to three
//      vertical strings, mistuned by cents, the bridge's admittance at that partial coupling them) and one horizontal
//      mode. Each eigenmode is a rotating phasor: a complex multiply a sample. The symmetric mode gives its energy to
//      the board fast (the prompt sound), the others ring on (the aftersound), and they beat, at rates that differ
//      partial to partial because the admittance does;
//   3. the board: the bridge force through the radiation's high-pass and the soundboard's modes, the case's knock
//      driven by the hammer's force and the key bed, and the lid;
//   4. the damper: on key up the felt lands and every mode loses faster, the high ones most; none above F#6 (90).
// It shapes its own loudness (Kinds.h done): the note lasts until the last mode has died away.
// Deterministic: no dice but the key's own hash. Real-time: no allocation, a bounded loop a sample.
#include "StringTuning.h"
#include "Piano.h"
#include "Kinds.h"
#include "StringContact.h"
#include "Maths.h"
#include "Model.h"
#include "Touch.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#ifdef PIANO_FIT
#include <cstdlib>
#include <string>
#endif

namespace s88 {
namespace piano {
namespace {

// ---------------------------------------------------------------------------------------------------- the tables
// A knot is (key, value); between knots straight (lin) or straight in the logarithm (expo); clamped at the ends.
struct Knot { double k, v; };
template <size_t N> double lin(const Knot (&t)[N], double k) {
    if (k <= t[0].k) return t[0].v;
    for (size_t i = 1; i < N; ++i)
        if (k <= t[i].k) return t[i - 1].v + (t[i].v - t[i - 1].v) * (k - t[i - 1].k) / (t[i].k - t[i - 1].k);
    return t[N - 1].v;
}
template <size_t N> double expo(const Knot (&t)[N], double k) {
    if (k <= t[0].k) return t[0].v;
    for (size_t i = 1; i < N; ++i)
        if (k <= t[i].k) return t[i - 1].v * s88m::pow(t[i].v / t[i - 1].v, (k - t[i - 1].k) / (t[i].k - t[i - 1].k));
    return t[N - 1].v;
}
// speaking length, m: a concert grand's scale (A0 2.0 m, C4 0.62, C7 0.09: Conklin 1996; Chaigne and Askenfelt 1994)
const Knot LENGTH[] = { { 21, 2.00 }, { 33, 1.85 }, { 45, 1.30 }, { 60, 0.62 }, { 72, 0.33 }, { 84, 0.17 }, { 96, 0.09 }, { 108, 0.05 } };
// tension a string, N: the wound bass highest, about even above
const Knot TENSION[] = { { 21, 1300 }, { 36, 950 }, { 48, 800 }, { 60, 750 }, { 84, 700 }, { 108, 650 } };
// THE FITTED TABLES. From here to SPEED_FF, all but WIDTH, the dampers and KNOCK_POW, the tables are the output of a
// fit to a recorded concert grand (docs/PIANO.md 9): a CMA-ES a key over this physics against the recordings' pp, mf
// and ff together, a smoothing spline across the keys (knots every 9 keys), then GAIN from the takes' peaks. Made by
//   node tools/piano_measure.mjs --ref DIR          (the recordings: outside the repository)
//   node tools/piano_fit.mjs --ref DIR --fit, then --smooth --write, then --eval and --balance
// (the commands in full at the top of tools/piano_fit.mjs). Where a table's numbers are not what the literature
// says, the fit has traded one value for another the recordings cannot tell apart (docs/PIANO.md 9.5).
// hammer mass, g: the strike weight, the head with the shank and action it carries at contact. The fit puts it at 5
// to 7 g, heaviest in the middle: a hammer's mass and its speed (SPEED_*) trade against each other in the sound,
// and the bass's heavier heads (4.9 g bare at C2, 3 at C4, 2.2 at C7: Chaigne and Askenfelt) are not recovered
const Knot HAMMER_G[] = { { 21, 3.1 }, { 28, 3.94 }, { 36, 5.08 }, { 45, 6.65 }, { 54, 6.46 }, { 63, 5.3 }, { 72, 4.45 }, { 81, 3.74 }, { 90, 3.76 }, { 99, 4.83 }, { 108, 7.55 } };
// felt exponent p, and log10 of the felt's force at 1 mm of compression (N; K = that / 0.001^p): p 2 in the bass to
// 2.5 above (Chaigne and Askenfelt: 2.3 at C2); the felt five times stiffer at the top than in the bass
const Knot FELT_P[] = { { 21, 1.91 }, { 28, 2.04 }, { 36, 2.17 }, { 45, 2.3 }, { 54, 2.39 }, { 63, 2.36 }, { 72, 2.3 }, { 81, 2.33 }, { 90, 2.58 }, { 99, 2.83 }, { 108, 3 } };
const Knot FELT_F1[] = { { 21, 2.14 }, { 28, 2.06 }, { 36, 2.01 }, { 45, 2.03 }, { 54, 1.96 }, { 63, 1.8 }, { 72, 1.68 }, { 81, 1.83 }, { 90, 2.27 }, { 99, 2.77 }, { 108, 3.22 } };
// felt hysteresis, s/m (Hunt and Crossley's mu)
const Knot FELT_MU[] = { { 21, 0.00367 }, { 28, 0 }, { 36, 0.00777 }, { 45, 0.142 }, { 54, 0.311 }, { 63, 0.449 }, { 72, 0.54 }, { 81, 0.575 }, { 90, 0.613 }, { 99, 0.639 }, { 108, 0.645 } };
// strike point, a fraction of the length: 1/8 at A0, 1/14 to 1/13 from C3 up (Conklin: 1/7 to 1/9 in most of the
// compass, nearer the agraffe at the top)
const Knot STRIKE_AT[] = { { 21, 0.1246 }, { 28, 0.1085 }, { 36, 0.08733 }, { 45, 0.05995 }, { 54, 0.05504 }, { 63, 0.07575 }, { 72, 0.1022 }, { 81, 0.1038 }, { 90, 0.08486 }, { 99, 0.07064 }, { 108, 0.0681 } };
// the hammer's width on the string, m
const Knot WIDTH[] = { { 21, 0.014 }, { 60, 0.011 }, { 108, 0.006 } };
// losses. sigma: a string alone, the aftersound's rate at the fundamental (1/s of amplitude; dB/s = 8.69 sigma);
// b3: the rise with frequency (s); eps: the bridge's coupling a string (1/s): a unison's in-phase mode loses
// sigma + strings x eps, the prompt sound. The recorded grand rings far longer than the short samples suggested:
// partial 1's late T60 50 to 130 s in the bass, about 40 s at C4, 9 s at C6
const Knot SIGMA[] = { { 21, 0.143 }, { 28, 0.115 }, { 36, 0.0875 }, { 45, 0.0641 }, { 54, 0.0609 }, { 63, 0.0846 }, { 72, 0.156 }, { 81, 0.271 }, { 90, 0.306 }, { 99, 0.265 }, { 108, 0.214 } };
const Knot B3[] = { { 21, 6.11e-9 }, { 28, 3.05e-9 }, { 36, 1.97e-9 }, { 45, 2e-9 }, { 54, 1.55e-9 }, { 63, 9.16e-10 }, { 72, 5.52e-10 }, { 81, 3.95e-10 }, { 90, 2.48e-10 }, { 99, 1.25e-10 }, { 108, 5.23e-11 } };
// (THE STRING, docs/PIANO.md 9.12: 33 to 72 solved from the prompt sound, partial by partial)
const Knot EPS[] = { { 21, 0.842 }, { 28, 0.676 }, { 33, 0.565 }, { 36, 0.203 }, { 39, 0.303 }, { 45, 0.376 }, { 48, 0.562 }, { 54, 0.578 }, { 57, 0.631 }, { 60, 1.42 }, { 63, 1.41 }, { 69, 0.96 }, { 72, 0.83 }, { 81, 1.15 }, { 90, 2.43 }, { 99, 5.42 }, { 108, 10.7 } };
// the horizontal polarisation's share of the blow (the hammer is never quite square to the string)
// (THE STRING, docs/PIANO.md 9.12: per key, the aftersound's level on a grid against the recording)
// (THE UNISONS, 9.15: 45 and 54 to 63 solved again against the recording's mf aftersound, partials 1 to 4 at 2.5-3.5 s
// re their peak, 57 and 60 between its mf and ff (57 held lower: over 0.25 its partial 1's slope over 1-3 s at ff goes flat): the grid's ff windows had left C4's 11 to 16 dB short, under all
// three recorded grands', the thinness heard at C3 and C4. Was 45 0.0645, 54 0.103, 57 0.152, 60 0.0645, 63 0.0986)
const Knot HORIZ[] = { { 21, 0.988 }, { 22, 1 }, { 24, 1.01 }, { 33, 0.962 }, { 36, 0.188 }, { 39, 0.173 }, { 45, 0.135 }, { 48, 0.122 }, { 54, 0.244 }, { 57, 0.22 }, { 60, 0.219 }, { 63, 0.148 }, { 69, 0.167 }, { 72, 0.272 }, { 78, 0.965 }, { 81, 0.409 }, { 84, 0.583 }, { 87, 0.979 }, { 93, 1.01 }, { 96, 1 }, { 105, 0.993 }, { 108, 0.627 } };
// how unevenly the hammer meets the strings of a unison (its parts the strings' own motions, apart from the in-phase)
const Knot UNEVEN[] = { { 21, 0.486 }, { 28, 0.358 }, { 36, 0.23 }, { 45, 0.112 }, { 54, 0.114 }, { 63, 0.194 }, { 72, 0.242 }, { 81, 0.229 }, { 90, 0.244 }, { 99, 0.272 }, { 108, 0.3 } };
// how the bridge's coupling changes with the partial's frequency: eps x (f / 500 Hz)^this (docs/PIANO.md 10.2)
// (THE STRING, docs/PIANO.md 9.12: 33 to 72 solved with EPS)
const Knot EPS_TILT[] = { { 21, 0.719 }, { 28, 0.48 }, { 33, 0.302 }, { 36, -0.613 }, { 39, -0.304 }, { 45, -0.0827 }, { 48, 0.237 }, { 54, 0.945 }, { 57, 0.023 }, { 60, 0.148 }, { 63, 0.273 }, { 69, 0.534 }, { 72, 0.665 }, { 81, 0.939 }, { 90, 0.954 }, { 99, 0.917 }, { 108, 0.903 } };
// the radiation's high-pass, Hz (second order, Q 0.7): a board small against the bass's wavelengths radiates its low
// partials weakly (THE BEATS, docs/PIANO.md 9.11: fitted, it was 100 Hz everywhere)
// (THE STRING, docs/PIANO.md 9.12: raised at C2 and C3, the rumble)
const Knot RADIATE_HZ[] = { { 21, 132 }, { 28, 127 }, { 33, 135 }, { 36, 200 }, { 39, 160 }, { 45, 150 }, { 48, 200 }, { 54, 150 }, { 63, 137 }, { 72, 155 }, { 81, 171 }, { 90, 177 }, { 99, 179 }, { 108, 183 } };
// (THE BEATS, docs/PIANO.md 9.11) the bridge's reactance. The coupling a partial's strings meet at the bridge is
// eps x (Y + i X_n): Y the board's admittance over its smooth part (admittance(), real between its low modes), X_n its
// reactive part, X_n = EPS_X x (f_n / f_1)^EPS_XQ. A reactive bridge moves the in-phase mode's frequency and not the
// others' (Weinreich 1977; Gough 1981: a string on a mass-like support is pushed sharp, on a spring-like one flat), so
// the unison's modes split by about 2 eps X_n even when the strings agree: a beat that falls with the partial when
// EPS_XQ is negative (a mass-like bridge, X going as 1 / f), as the recording's does (partial 2 slower than partial 1),
// which cents of mistuning (a beat growing with the partial) cannot give
// (THE STRING, docs/PIANO.md 9.12: 0: the beat is the polarisations' now, and the reactance slowed the prompt sound)
const Knot EPS_X[] = { { 21, 0 }, { 108, 0 } };
const Knot EPS_XQ[] = { { 21, 0.595 }, { 28, 0.245 }, { 36, -0.125 }, { 45, -0.472 }, { 54, -0.615 }, { 63, -0.622 }, { 72, -0.484 }, { 81, -0.45 }, { 90, -0.547 }, { 99, -0.698 }, { 108, -0.83 } };
// the horizontal polarisation: how much of the bridge's loss it takes, a share of the vertical in-phase mode's
// (sigma + this x strings x Re eps); and how far it sits from the vertical, cents (each partial's own sign and share
// of it from the key's hash)
// (THE STRING, docs/PIANO.md 9.12: per key, with HORIZ (33 by hand, 105 and 108 as before))
const Knot HLOSS[] = { { 21, 0.00185 }, { 22, 0.007 }, { 24, 0.0264 }, { 33, 0.08 }, { 36, 0.011 }, { 39, 0.0844 }, { 45, 0.109 }, { 48, 0.0328 }, { 54, 0.0367 }, { 57, 0.0431 }, { 60, 0.0453 }, { 63, 0.0495 }, { 69, 0.058 }, { 72, 0.111 }, { 78, 0.109 }, { 81, 0.0977 }, { 84, 0.045 }, { 87, 0.0669 }, { 93, 0.0522 }, { 96, 0.0478 }, { 105, 0.0425 }, { 108, 0.0437 } };
const Knot HDETUNE[] = { { 21, 0.141 }, { 28, 0.0478 }, { 36, 0.0271 }, { 45, 0.0408 }, { 54, 0.089 }, { 63, 0.202 }, { 72, 0.342 }, { 81, 0.308 }, { 90, 0.258 }, { 99, 0.2 }, { 108, 0.135 } };
// the unison's spread, cents. (THE UNISONS, REFITTED, docs/PIANO.md 9.16: each key the recording read its own, Weinreich's
// model inverted on its partials (tools/piano_string.mjs --unison, --unison-write); between them the keys' own scatter
// about the line, UN_DETUNE_LN; outside the keys read, the fit's as before. DETUNE_FRESH: the fit's before, the same at
// every key: what CONDITION 0 plays, a fresh concert tuning)
const Knot DETUNE_FRESH[] = { { 21, 0.0999 }, { 28, 0.1 }, { 36, 0.1 }, { 45, 0.1 }, { 54, 0.0989 }, { 63, 0.0993 }, { 72, 0.128 }, { 81, 0.252 }, { 90, 0.604 }, { 99, 1.37 }, { 108, 2.75 } };
const Knot DETUNE[] = { { 21, 0.0999 }, { 28, 0.1 }, { 36, 0.1 }, { 39, 0.651 }, { 45, 0.663 }, { 48, 1.15 }, { 54, 0.205 }, { 57, 0.358 }, { 60, 0.205 }, { 63, 0.173 }, { 69, 0.226 }, { 78, 0.19 }, { 81, 0.182 }, { 84, 0.179 }, { 87, 0.175 }, { 93, 0.171 }, { 96, 0.205 }, { 99, 1.37 }, { 108, 2.75 } };
// how long the felt takes to land, ms (the damper's loss: DAMPER_FIT, below)
const Knot DAMPER_MS[] = { { 21, 30 }, { 60, 15 }, { 89, 8 } };
// ---- AROUND THE NOTE (docs/PIANO.md 9.9): the release. The felt does not stop a string at once: its loss comes in over
// DAMPER_RAMP_MS as the felt settles (longer in the bass, whose wide swing the felt must first gather in); a bass
// string's swing is clipped by the felt while it does, which moves its energy up the spectrum (Stulov, Valimaki and
// Lehtonen 2012): DAMPER_BUZZ, the clipped part's level, high-passed so it adds nothing under 400 Hz. The key's return
// to its rest rail knocks the case (THE PEDALS: RELEASE_DB and RELEASE_THUMP, below, measured). The recording
// has no releases (its takes end in an editor's fade), so these are set from the literature and by ear, not fitted
const Knot DAMPER_RAMP_MS[] = { { 21, 250 }, { 36, 200 }, { 48, 60 }, { 72, 22 }, { 89, 12 } }; // (THE PEDALS: the bass's, fitted; was 90 at 21, 45 at 48)
const Knot DAMPER_BUZZ[] = { { 21, 0.35 }, { 45, 0.15 }, { 64, 0 } };
// ---- THE PEDALS (docs/PIANO.md 9.12): the release, fitted. The first grand's takes have no releases; the third's
// (84 releases, 34 keys, three dynamics) and the second's key-release noises (88 keys, as its player mixes them) do,
// measured by tools/piano_release.mjs. What they say, and what replaces the guesses above:
// - the damper stops a string in 0.1 to 0.45 s to -20 dB and 0.25 to 0.8 s to -40 dB (THIRD GRAND), twice as fast as
//   the guesses, the bass slowest: DAMPER_FIT, the loss at the fundamental, 1/s;
// - every partial goes about as fast as the fundamental in the middle and the treble, and in the bass the high ones
//   last a little longer (their -20 dB time grows as n^0.2): the loss goes as n^-DAMPER_N (it went as 0.6 + 0.4 sqrt n);
// - a louder string takes longer: the felt grips a wide swing as friction does, taking off a share a cycle that falls
//   as the swing grows (-20 dB in 0.2 s at the bass's softest, 0.45 s at its loudest). The felt's settling is
//   DAMPER_RAMP_MS times the swing's level at key up over a mf note's a second in, to the power DAMPER_SWING;
// - the horizontal motion is held by the felt less (DAMPER_H of the vertical's loss): it sets the time to -40 dB;
// - the key's return and the felt landing are a thump, not a click: RELEASE_DB, its level by octave band 63 Hz to
//   16 kHz (SECOND GRAND's noises: the 125 Hz band loudest, -7 dB an octave above 500 Hz, -54 dB at 8 kHz), at
//   RELEASE_THUMP, about 45 dB under a mf note's first second (THIRD GRAND, under the note's fundamental: -45 dB at
//   C4, -34 to -55 in the treble; SECOND GRAND, as mixed: -47 median). One impulse into the case's bands, set to it
const Knot DAMPER_FIT[] = { { 21, 22 }, { 36, 22 }, { 48, 22 }, { 60, 19 }, { 72, 26 }, { 84, 20 }, { 89, 18 } };
const Knot DAMPER_N[] = { { 21, 0.2 }, { 40, 0.15 }, { 50, 0 } };
constexpr double DAMPER_H = 0.8, DAMPER_SWING = 0.8;
const double RELEASE_DB[9] = { -20, 0, -5, -8, -16, -27, -38, -54, -73 };
constexpr double RELEASE_THUMP = 0.158;
// (and by key, dB: what puts the thump at -43 dB re the note's first second at mf on every key, the strings' own level
// from key to key being the model's)
const Knot RELEASE_KEY_DB[] = { { 21, -6 }, { 36, -3 }, { 48, 10 }, { 60, 0 }, { 72, 2 }, { 84, 2 }, { 93, 0 }, { 96, -4 }, { 100, -5 }, { 105, -4 }, { 108, -4 } };
// the knock against the strings, linear. Above 90 held by hand at 2.5 to 2: the fit's 4 to 8.4 put the knock 23 to 33
// dB over the strings at A7 and C8 by tools/piano_measure.mjs's knock, against the recording's +7. The loss moved by
// under 1% (docs/PIANO.md 9.5)
const Knot KNOCK[] = { { 21, 1.02 }, { 28, 1.74 }, { 36, 2.62 }, { 45, 3.19 }, { 54, 2.86 }, { 63, 2.55 }, { 72, 2.3 }, { 81, 2.22 }, { 90, 1.39 }, { 99, 0.544 }, { 108, 0.4 } };
// how much faster than the force the knock grows: the case driven by F (F / F_loud)^this
const Knot KNOCK_POW[] = { { 21, 0.8 }, { 54, 0.65 }, { 81, 0.5 }, { 108, 1.0 } }; // (THE TWO ENDS: the pp to ff span at the ends)
// the strings' sound rises as the board takes it up (docs/PIANO.md 10.1): the strings reach the listener through x
// (1 - BLOOM e^(-t / BLOOM_MS)) from the blow (the board's low modes building up on the partials, which a board of
// twelve modes does not do by itself); the knock is not held back
// (THE STRING, docs/PIANO.md 9.12: per key on a grid through the wasm engine, with BLOOM_MS: the attack and the rise)
const Knot BLOOM[] = { { 21, 0.7 }, { 22, 0.7 }, { 24, 0.93 }, { 33, 0.93 }, { 36, 0.4 }, { 39, 0 }, { 45, 0.4 }, { 48, 0.7 }, { 54, 0 }, { 57, 0.85 }, { 60, 0.7 }, { 63, 0.4 }, { 69, 0.7 }, { 72, 0.4 }, { 78, 0.7 }, { 81, 0 }, { 84, 0.4 }, { 87, 0.85 }, { 93, 0.214 }, { 96, 0.249 }, { 99, 0.285 }, { 108, 0.337 } };
const Knot BLOOM_MS[] = { { 21, 10 }, { 22, 10 }, { 24, 40 }, { 33, 40 }, { 36, 22 }, { 39, 4 }, { 45, 40 }, { 48, 4 }, { 54, 4 }, { 57, 10 }, { 60, 22 }, { 63, 4 }, { 69, 10 }, { 72, 40 }, { 78, 4 }, { 81, 4 }, { 84, 40 }, { 87, 22 }, { 93, 16.7 }, { 96, 16.6 }, { 99, 16.6 }, { 108, 12.2 } };
// the output's trim, linear: the recorded grand's balance from key to key, by its takes' peaks
const Knot GAIN[] = { { 21, 0.987 }, { 28, 0.711 }, { 36, 0.769 }, { 45, 0.943 }, { 54, 1.13 }, { 58, 1.27 }, { 60, 1.66 }, { 62, 1.44 }, { 63, 1.48 }, { 72, 1.82 }, { 81, 1.58 }, { 90, 1.08 }, { 99, 0.78 }, { 108, 0.541 } };
// how strongly the bridge drives the soundboard's low modes at this key, x the board as built
const Knot BOARD[] = { { 21, 3.57 }, { 28, 2.61 }, { 36, 1.54 }, { 45, 0.438 }, { 54, 0.122 }, { 63, 0.55 }, { 72, 1.13 }, { 81, 1.86 }, { 90, 2.9 }, { 99, 3.8 }, { 108, 4.06 } };
// the hammer's speed, m/s, at the velocities of pp (33), mf (80) and ff (112): hammerSpeed() runs through them
// (9.14: SPEED_PP at 108 0.36, from 0.538, by hand, and 105 held where it was: the pp to ff span at C8 read
// 19.9 dB against the recording's 24.2, now 24.1. Its loss falls too, 27.8 to 26.4)
// (THE UNISONS, 9.15: a knot at 96, 0.35 (the line put 0.584 there), by hand as at 108: the pp to ff span at 96 read 24.7
// dB against the recording's 32.5)
const Knot SPEED_PP[] = { { 21, 0.25 }, { 28, 0.232 }, { 36, 0.252 }, { 45, 0.297 }, { 54, 0.343 }, { 63, 0.369 }, { 72, 0.413 }, { 81, 0.508 }, { 90, 0.613 }, { 96, 0.35 }, { 99, 0.57 }, { 105, 0.549 }, { 108, 0.36 } };
const Knot SPEED_MF[] = { { 21, 0.726 }, { 28, 1.05 }, { 36, 1.32 }, { 45, 1.23 }, { 54, 1.01 }, { 63, 0.912 }, { 72, 0.919 }, { 81, 0.912 }, { 90, 0.871 }, { 99, 0.987 }, { 108, 1.38 } };
const Knot SPEED_FF[] = { { 21, 3.35 }, { 28, 3.32 }, { 36, 2.99 }, { 45, 2.96 }, { 54, 3.13 }, { 63, 3.06 }, { 72, 2.67 }, { 81, 2.22 }, { 90, 1.86 }, { 99, 1.89 }, { 108, 2.15 } };

// the soundboard's low modes: hertz, Q, and how far each lifts the bridge's admittance over its smooth part
// (Giordano 1998: well separated modes from about 50 Hz to a few hundred, dense and smooth above 1 kHz)
struct BodyMode { double hz, q, a; };
const BodyMode BODY[] = { { 52, 6, 0.9 }, { 88, 8, 1.3 }, { 117, 16, 1.0 }, { 151, 18, 1.5 }, { 194, 20, 0.9 }, { 238, 22, 1.2 },
                          { 293, 24, 0.8 }, { 357, 26, 1.0 }, { 438, 28, 0.7 }, { 536, 30, 0.8 }, { 664, 30, 0.6 }, { 815, 30, 0.5 } };
constexpr int NBODY = int(sizeof BODY / sizeof BODY[0]);
// ---------------------------------------------------------------------------------------------------- THE TWO ENDS
// (docs/PIANO.md 9.10, a block of its own: the knock by band, the phantom partials, the tuner's stretch)
// The knock: the hammer's blow through the frame and the key bed, apart from the strings, as nine short resonances an
// octave apart from 63 Hz to 16 kHz (Q 2, each its peak gain one), driven as the case was. KNOCK_DB is each band's
// level at the key, dB, knots joined straight: what makes the model's knock read as the recorded grand's, its first
// 52 ms less its partials, octave by octave (tools/piano_ends.mjs knock, the same reading of both). It replaces five
// case modes fixed at 82 to 3400 Hz, whose 82 and 230 Hz sounded under every note (docs/PIANO.md L.9)
constexpr int NCASE = 9;
const double KNOCK_HZ[NCASE] = { 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000 };
constexpr double KNOCK_Q = 1.3; // (each of a band's two stages: the pair is about an octave wide)
struct KnockKnot { double k, db[NCASE]; };
const KnockKnot KNOCK_DB[] = {
    { 21, { 0, 13.9, 0.8, -8.5, 3, 2.5, 0.9, -1.6, -6.7 } },
    { 28, { 0, 11.1, 1.9, -4.1, 3, 3, -9.9, -9.7, -11.5 } },
    { 36, { -3.2, 8.4, 2.9, 0.2, 3, 3, -12.9, -14.5, -14.7 } },
    { 45, { -31.2, 7.4, 9, 2.5, 3, 3, -5.3, -2.2, -4.5 } },
    { 54, { -33.9, -14.4, 9.4, 5.4, 3, 3, -0.2, 8.5, -0.4 } },
    { 63, { -42.2, -42.2, 2, 9.7, 3, -3, -3, -3, -3 } },
    { 72, { -45, -45, -24, 1.9, -3.1, -3, -3, -3, -3 } },
    { 81, { -20, -10, -15, -9.6, -6, -3, -3, -3, -3 } },
    { 90, { -20, -10, -15, -15.9, -3.8, 2, 2, 0.6, -1 } },
    { 99, { -19, -5.8, -29.2, -26, -11.2, -3.1, 0.4, -10.7, -10.9 } },
    { 108, { -20, -5.5, -30.2, -30.5, -20.4, -9.5, -12.2, -25.9, -26.5 } },
};
double knockDb(double k, int b) {
    constexpr int N = int(sizeof KNOCK_DB / sizeof KNOCK_DB[0]);
    if (k <= KNOCK_DB[0].k) return KNOCK_DB[0].db[b];
    for (int i = 1; i < N; ++i)
        if (k <= KNOCK_DB[i].k) return KNOCK_DB[i - 1].db[b] + (KNOCK_DB[i].db[b] - KNOCK_DB[i - 1].db[b]) * (k - KNOCK_DB[i - 1].k) / (KNOCK_DB[i].k - KNOCK_DB[i - 1].k);
    return KNOCK_DB[N - 1].db[b];
}
// how long the knock rings on after the blow before it is no longer worked out, s (Q 2 at 63 Hz: gone in 0.1 s)
constexpr double KNOCK_RING_S = 0.25;
// Phantom partials (Conklin 1999; Bank and Sujbert 2005): a string's tension rises with the square of its slope, so
// its motion along its length carries partials at the sums of the transverse ones to the bridge, growing with the
// square of the blow. The uniform part of the tension (Kirchhoff and Carrier) passes 2 f_n at every frequency; a pair
// n, n + d drives the d-th longitudinal mode, a resonant high-pass at d f0 sqrt(ES_T) with Q PH_Q (Bank, Zambon and
// Fontana 2010), so the odd phantoms gather near it. ES_T: the string's stiffness along its length over its tension,
// E S / T; it sets the first longitudinal mode at f0 sqrt(ES_T) (16 to 20 times f0 in the bass: Conklin 1996).
// PHANTOM: the share of that force the bridge passes to the board, fitted to the recording's partials off the
// series. The PH_N strongest pairs of the first PH_PARTS partials become eigenmodes when the hammer has gone, each at
// f_m + f_n, losing sigma_m + sigma_n: no cost but theirs (docs/PIANO.md L.4, the product of two phasors)
const Knot ES_T[] = { { 21, 400 }, { 28, 292 }, { 36, 178 }, { 45, 318 }, { 54, 276 }, { 63, 239 }, { 72, 218 }, { 81, 210 }, { 90, 194 }, { 99, 173 }, { 108, 148 } };
const Knot PHANTOM[] = { { 21, 0.308 }, { 28, 0.382 }, { 36, 0.447 }, { 45, 0.3 }, { 54, 0.145 }, { 63, 0.0756 }, { 72, 0.0362 }, { 81, 0.0287 }, { 90, 0.0287 }, { 99, 0.0287 }, { 108, 0.0287 } };
constexpr int PH_N = 32, PH_PARTS = 48, PH_D = 3;
// (THE MERGE, 9.14) the PH_RAMP strongest come in over the blow's half contact time (0.3 to 3 ms), not at once: each less a
// copy of itself that dies that fast. The phantoms grow during the contact, which the blow does not model, so at the
// hammer's leaving they stepped in from nothing
constexpr int PH_RAMP = 12;
constexpr double PH_Q = 30;
// the tuner's stretch over what the strings' inharmonicity asks for (stretchCents: octaves beat-free on the partials
// a tuner hears), cents: fitted to the recorded grand's measured pitch (partial 1 against A4's), knots every 9 keys
const Knot TUNE_EXTRA[] = { { 21, 10.3 }, { 28, 10.7 }, { 36, -9.1 }, { 45, -6.1 }, { 54, 0.8 }, { 63, -2 }, { 72, 1 }, { 81, -1.6 }, { 90, -1.6 }, { 96, -2.6 }, { 100, 8.5 }, { 104, 16.5 }, { 108, 5 } };
// the top's level, dB over GAIN: the recording's level against C4 (0-1 s RMS and peak, averaged), its fall past 6 dB
// under the middle halved, so the top keeps its place in a mix (docs/PIANO.md 9.10). (9.14: set again by the same rule
// after THE STRING made the middle quieter: 87 to 99 had come out 2 to 9 dB over it, 104 to 107 2 to 4 under)
// (THE UNISONS, 9.15: the owner heard the high middle too quiet. 93 to 99 raised 3.4 to 4.4 dB, to the three recorded
// grands' mean balance against C4 at mf (RMS 0-1 s: 93 -8.3, 96 -8.8; REF GRAND's own -11.0 and -13.4, SECOND's -12.2,
// THIRD's -1.8 and -0.8): was 93 1.3, 96 3.9, 99 7.8)
const Knot LOUD_TOP[] = { { 21, 0 }, { 81, 0 }, { 84, 3 }, { 87, 6 }, { 93, 4.7 }, { 96, 8.3 }, { 99, 11.5 }, { 104, 13.8 }, { 108, 13 } };
// ---------------------------------------------------------------------------------------------------- (end of THE TWO ENDS)
// ---------------------------------------------------------------------------------------------------- THE STRING
// (docs/PIANO.md 9.12, a block of its own.) Solved from the recording's partials, not searched: tools/piano_string.mjs
// reads each partial's prompt and aftersound rates, the knee, the aftersound's level and its beat (rate and depth),
// and --solve turns them into these, key by key, then smooths them across the keys.
// POL_HZ, POL_Q: the polarisations' split at partial n, POL_HZ x n^POL_Q Hz (the aftersound's beat); POL_SHARE: the
// weaker eigen-polarisation's level against the stronger as the board hears it (the beat's depth); HORIZ_Q: how the
// aftersound's level goes with the partial, HORIZ x n^HORIZ_Q (the knee). POL_PARTS: the partials that have it
const Knot POL_HZ[] = { { 21, 0.769 }, { 22, 0.882 }, { 24, 1.01 }, { 33, 0.187 }, { 36, 0.18 }, { 39, 0.904 }, { 45, 0.319 }, { 48, 0.184 }, { 54, 0.163 }, { 57, 0.198 }, { 60, 0.201 }, { 63, 0.157 }, { 69, 0.21 }, { 72, 0.416 }, { 78, 1.79 }, { 81, 1.34 }, { 84, 11.6 }, { 87, 7.08 }, { 93, 4.21 }, { 96, 12 }, { 105, 21.4 }, { 108, 16.2 } };
const Knot POL_Q[] = { { 21, 0.401 }, { 22, -0.0264 }, { 24, -0.454 }, { 33, -0.0886 }, { 36, -0.204 }, { 39, -0.831 }, { 45, -0.405 }, { 48, 0.233 }, { 54, 0.481 }, { 57, 0.461 }, { 60, 0.446 }, { 63, 1.06 }, { 69, 1.04 }, { 72, 1.02 }, { 78, 0.653 }, { 81, 0.676 }, { 84, 0.0642 }, { 87, 0.0872 }, { 93, 0.0906 }, { 96, 0.0168 }, { 105, -0.00168 }, { 108, -0.000962 } };
const Knot POL_SHARE[] = { { 21, 0.428 }, { 22, 0.292 }, { 24, 0.157 }, { 33, 0.0608 }, { 36, 0.672 }, { 39, 0.299 }, { 45, 0.491 }, { 48, 0.764 }, { 54, 0.331 }, { 57, 0.366 }, { 60, 0.537 }, { 63, 0.517 }, { 69, 0.543 }, { 72, 0.935 }, { 78, 0.614 }, { 81, 0.35 }, { 84, 0.133 }, { 87, 0.496 }, { 93, 0.321 }, { 96, 0.524 }, { 105, 0.237 }, { 108, 0.384 } };
// POL_PHASE: where the two eigen-polarisations stand against each other as the hammer leaves, radians (0: together,
// the beat at its top; the hammer's angle against the turned axes sets it): read from the recording's beat
const Knot POL_PHASE[] = { { 21, 4.59 }, { 22, 3.12 }, { 24, 1.64 }, { 33, 3.07 }, { 36, 1.59 }, { 39, -0.0213 }, { 45, -1.51 }, { 48, -0.0591 }, { 54, 0.0345 }, { 57, 1.56 }, { 60, 3.17 }, { 63, 4.62 }, { 69, 1.65 }, { 72, 1.54 }, { 78, 1.61 }, { 81, 3.12 }, { 84, 3.13 }, { 87, 1.58 }, { 93, -0.0333 }, { 96, -1.48 }, { 105, -0.434 }, { 108, -0.934 } };
const Knot HORIZ_Q[] = { { 21, 0 }, { 108, 0 } };
// (THE UNISONS, REFITTED, docs/PIANO.md 9.16) the beat's depth over POL_SHARE's, a grand's own: what puts the depth's median
// over keys 33 to 84 at mf (tools/piano_beats.mjs) at its recording's, with the scatter and the weaker polarisation's
// faster loss (9.15) on top (tools/piano_beats.mjs --fit-depth)
const Knot POL_DEPTH[] = { { 21, 1 }, { 108, 1 } };
constexpr int POL_PARTS = 16;
// ---- THE UNISONS (docs/PIANO.md 9.15): the beating as irregular as a real grand's. Read from the three recorded grands
// (tools/piano_beats.mjs, keys 33 to 84 at mf): a partial's beat rate scatters about its key's law (POL_HZ x n^POL_Q)
// by 0.43 to 0.58 in ln, a key's about the trend over the keys by 0.29 to 0.50, the depth by 0.52 to 0.61, and the
// partials of one key start their beats anywhere (their phases' spread, 1 less the mean resultant length, 0.51 to 0.64:
// random). The model before this read 0.01 (GRAND 3) and 0.07 (GRAND) in phase spread: every partial rolling together.
// Each deviate below is the key's own hash, the same every time (the same piano), at its measured size times CONDITION:
// 1 this piano as measured, 0 every partial on the tables' law (a piano in a showroom's idea of tune), 2 a piano
// left a few years. No control on the screen yet: the CONDITION axis starts here.
// UN_KEY_LN applies between the keys a recording read (the tables' knots hold those keys' own measured beat), in full 3
// keys or more from one; UN_PART_LN to partials 2 up (partial 1 is the table's, where it was read); UN_DEPTH_LN to every
// partial's share. UN_LOSS: the weaker eigen-polarisation loses this much faster (x 1 + UN_LOSS u, u in 0.5..1.5 by the
// hash), so a beat's depth falls as the note goes on (Weinreich 1977: the polarisation the bridge holds less firmly
// rings longer; the recording's C3 and C4 wobble 1 to 1.5 dB at 5 to 20 s, the model's read 4 to 5 with equal losses).
// UN_STRING_CENTS: each string's partials off its own pitch by this (sd), a partial at a time: the strings' terminations
// and stiffness differ (Capleton's false beats; Hundley, Benioff and Martin 1978), so each partial of a unison splits
// its own way. UN_STRIKE: the hammer's small differences from one blow to the next turn where the polarisations stand
// (radians, sd); seeded by the velocity, so a test that plays the same note gets the same sound
constexpr double CONDITION = 1;
constexpr double UN_DETUNE_LN = 0.7; // (THE UNISONS, REFITTED: the read keys' mistuning about its trend, rms in ln: the three grands 0.51, 0.64 and 0.96, their mean)
constexpr double UN_KEY_LN = 0.4, UN_PART_LN = 0.4, UN_DEPTH_LN = 0.5, UN_LOSS = 0.3, UN_STRING_CENTS = 0.1, UN_STRIKE = 0.25;
// the touch (startNote): the blow this long after the key is pressed, ms, at pp and at ff, and the finger's knock
constexpr bool PRE_ON = true;
constexpr double PRE_MS_PP = 30, PRE_MS_FF = 20, PRE_GAIN = 2.5;
// the thud's band: the key and the key frame are low and dull (the recording's precursor shows at 88 to 177 Hz)
constexpr double PRE_HZ = 140, PRE_Q = 1.2;
// the thud's level, dB on PRE_GAIN, a key: -40 dB under the strings' peak at ff, about -48 at mf (it goes as the key's
// speed squared). Louder, the measures that start at the first sound (the knock's 50 ms) start at it
const Knot PRE_DB[] = { { 21, -0.6 }, { 24, -2.8 }, { 36, -1.6 }, { 48, -4 }, { 57, -6.1 }, { 60, -7.1 }, { 72, -5.3 }, { 84, -5.9 }, { 96, -3 }, { 108, -10 } };
// ---------------------------------------------------------------------------------------------------- (end of THE STRING)
// ---------------------------------------------------------------------------------------------------- THE BOARD
// (docs/PIANO.md 9.16, a block of its own.) The soundboard's and the case's own low modes, struck by every blow. The
// hammer's force reaches the bridge through the string as a lever (x0 of it, the strike point's share) while the felt
// is on the string: a pulse of a few ms, its spectrum flat to a couple of hundred hertz, whose momentum strikes the
// board's lowest modes on every key. The board rings them under the note (the thump, and the low resonances): in the
// three recorded grands the 60-200 Hz band holds -17 to -33 dB of the first 0.1 s from C4 up and -27 to -44 dB of
// 0.1-1 s, where the model had -40 to -57 and -95 (the strings' force has nothing under partial 1, and the radiation's
// high-pass takes the pulse). Read by tools/piano_board.mjs: the modes from the takes whose partial 1 lies over 400 Hz,
// pooled over the keys (the same modes on every key of one piano: Suzuki 1986; Giordano 1998; Conklin 1996), each
// mode's decay key by key from the take's envelope at it (loss factors 1 to 3 %, as Ege, Boutillon and Rebillat 2013
// measured on a board), and the level by key fitted to the band's share at mf (tools/piano_board.mjs --fit).
// BOARD_MODE_T60: { hz, T60 s }; BOARD_MODE_DB: { hz, level dB } (the same hz, in order); BOARD_DB: the bank's level at
// a key, dB (from the lowest key read down to BOARD_FADE_LO it fades out: the bass's own low band is the strings', as
// fitted). The bank is driven by x0 F, the hammer's force at the bridge, and added after the radiation's high-pass, so
// the strings' own low partials stay cut where they were; it is not damped by the dampers (it is the board's).
// BOARD_POW: the drive grows as x0 F (F / F_loud)^this (as the knock's KNOCK_POW): fitted to the band's change from mf to ff
constexpr int NBOARD = 12;
constexpr double BOARD_FADE_LO = 36;
const Knot BOARD_MODE_T60[] = { { 95.2, 1.606 }, { 108.3, 0.577 }, { 126.8, 0.845 }, { 146, 0.944 }, { 155.4, 1.631 }, { 171.6, 0.931 }, { 187.1, 1.212 }, { 230.8, 0.617 }, { 274.5, 0.799 }, { 286.3, 1.093 }, { 295.1, 1.042 }, { 325.7, 0.546 } };
const Knot BOARD_MODE_DB[] = { { 95.2, -13.1 }, { 108.3, 1.7 }, { 126.8, -8 }, { 146, -3 }, { 155.4, -4.3 }, { 171.6, -0.4 }, { 187.1, -6.9 }, { 230.8, -11 }, { 274.5, -2.6 }, { 286.3, -4.6 }, { 295.1, -1.7 }, { 325.7, 3.4 } };
const Knot BOARD_POW[] = { { 48, -0.17 }, { 54, -0.17 }, { 57, -0.22 }, { 60, -0.12 }, { 63, -0.12 }, { 69, -0.09 }, { 72, -0.04 }, { 78, 0.61 }, { 81, 0.61 }, { 84, 0.45 }, { 87, 0.45 }, { 93, 0.81 }, { 96, 0.81 }, { 105, 0.56 }, { 108, 0.56 } };
const Knot BOARD_DB[] = { { 48, 45.9 }, { 54, 45.9 }, { 57, 42.4 }, { 60, 37.4 }, { 63, 37.4 }, { 69, 37.9 }, { 72, 39.8 }, { 78, 49.6 }, { 81, 49.6 }, { 84, 47.8 }, { 87, 47.8 }, { 93, 57.8 }, { 96, 57.8 }, { 105, 22.3 }, { 108, 17.1 } };
// ---------------------------------------------------------------------------------------------------- (end of THE BOARD)
// ---------------------------------------------------------------------------------------------------- PROFILES
// (docs/PIANO.md 9.14, a block of its own.) One model, many instruments: a profile is the set of fitted tables that
// makes the model one grand and not another. The reference grand's are the tables above, and B's curve here (BC:
// B = exp(BC0 + BC1 (k - 69)) + exp(BC2 + BC3 (k - 69)), inharmonicity() below). The others are in PianoProfiles.h, a
// namespace each, holding only the tables their own fit wrote: PIANO_PROFILE, written inside a profile's namespace,
// finds those first and the reference grand's for the rest (C++'s own lookup, outward from the namespace). The
// scale and dampers are shared. The upright scales them in design().
constexpr double BC[4] = { -7.281, 0.0916, -12.103, -0.0829 };
struct Table { const Knot* t; int n; };
template <size_t N> constexpr Table T(const Knot (&t)[N]) { return { t, int(N) }; }
double lin(Table t, double k) {
    if (k <= t.t[0].k) return t.t[0].v;
    for (int i = 1; i < t.n; ++i)
        if (k <= t.t[i].k) return t.t[i - 1].v + (t.t[i].v - t.t[i - 1].v) * (k - t.t[i - 1].k) / (t.t[i].k - t.t[i - 1].k);
    return t.t[t.n - 1].v;
}
double expo(Table t, double k) {
    if (k <= t.t[0].k) return t.t[0].v;
    for (int i = 1; i < t.n; ++i)
        if (k <= t.t[i].k) return t.t[i - 1].v * s88m::pow(t.t[i].v / t.t[i - 1].v, (k - t.t[i - 1].k) / (t.t[i].k - t.t[i - 1].k));
    return t.t[t.n - 1].v;
}
struct Profile {
    double bc[4];
    Table HAMMER_G, FELT_P, FELT_F1, FELT_MU, STRIKE_AT, SIGMA, B3, EPS, HORIZ, UNEVEN, EPS_TILT, RADIATE_HZ, EPS_X, EPS_XQ, HLOSS, HDETUNE, DETUNE, KNOCK, BLOOM, BLOOM_MS, GAIN, BOARD, SPEED_PP, SPEED_MF, SPEED_FF, ES_T, PHANTOM, TUNE_EXTRA, LOUD_TOP, POL_HZ, POL_Q, POL_SHARE, POL_PHASE, HORIZ_Q, BOARD_MODE_T60, BOARD_MODE_DB, BOARD_DB, BOARD_POW, DETUNE_FRESH, POL_DEPTH;
};
#define PIANO_PROFILE { { BC[0], BC[1], BC[2], BC[3] }, T(HAMMER_G), T(FELT_P), T(FELT_F1), T(FELT_MU), T(STRIKE_AT), T(SIGMA), T(B3), T(EPS), T(HORIZ), T(UNEVEN), T(EPS_TILT), T(RADIATE_HZ), T(EPS_X), T(EPS_XQ), T(HLOSS), T(HDETUNE), T(DETUNE), T(KNOCK), T(BLOOM), T(BLOOM_MS), T(GAIN), T(BOARD), T(SPEED_PP), T(SPEED_MF), T(SPEED_FF), T(ES_T), T(PHANTOM), T(TUNE_EXTRA), T(LOUD_TOP), T(POL_HZ), T(POL_Q), T(POL_SHARE), T(POL_PHASE), T(HORIZ_Q), T(BOARD_MODE_T60), T(BOARD_MODE_DB), T(BOARD_DB), T(BOARD_POW), T(DETUNE_FRESH), T(POL_DEPTH) }
[[maybe_unused]] const Profile REF_GRAND = PIANO_PROFILE;
#include "PianoProfiles.h"
// Historical targets remain available only to the offline fitting tool.
#ifdef PIANO_FIT
constexpr int GrandProfile=2;
const Profile* const PROFILES[] = {
    &REF_GRAND, &second_grand::PROFILE, &third_grand::PROFILE, &upright::PROFILE
};
#else
constexpr int GrandProfile=0;
const Profile* const PROFILES[] = { &third_grand::PROFILE, &upright::PROFILE };
#endif
constexpr int UprightProfile = GrandProfile + 1;
constexpr int NPROFILES = int(sizeof PROFILES / sizeof PROFILES[0]);
#ifndef PIANO_FIT
const Profile& profileOf(int p) { return *PROFILES[std::clamp(p, 0, NPROFILES - 1)]; }
#else
// (THE UNISONS, docs/PIANO.md 9.15: the fit's build only. PIANO_SWAP=NAME,NAME... in the environment plays profile 0 with
// those tables taken from profile PIANO_SWAP_FROM (default 2, THIRD GRAND): which of one grand's differences does what)
const Profile& profileOf(int p) {
    static const Profile swapped = [] {
        Profile q = REF_GRAND;
        const char* w = std::getenv("PIANO_SWAP");
        const char* f = std::getenv("PIANO_SWAP_FROM");
        const Profile& from = *PROFILES[std::clamp(f ? std::atoi(f) : 2, 0, NPROFILES - 1)];
        if (!w) return q;
        const std::string names = std::string(",") + w + ",";
        auto has = [&](const char* n) { return names.find(std::string(",") + n + ",") != std::string::npos; };
#define PIANO_SWAP1(N) if (has(#N)) q.N = from.N;
        PIANO_SWAP1(HAMMER_G) PIANO_SWAP1(FELT_P) PIANO_SWAP1(FELT_F1) PIANO_SWAP1(FELT_MU) PIANO_SWAP1(STRIKE_AT) PIANO_SWAP1(SIGMA) PIANO_SWAP1(B3)
        PIANO_SWAP1(EPS) PIANO_SWAP1(HORIZ) PIANO_SWAP1(UNEVEN) PIANO_SWAP1(EPS_TILT) PIANO_SWAP1(RADIATE_HZ) PIANO_SWAP1(EPS_X) PIANO_SWAP1(EPS_XQ)
        PIANO_SWAP1(HLOSS) PIANO_SWAP1(HDETUNE) PIANO_SWAP1(DETUNE) PIANO_SWAP1(KNOCK) PIANO_SWAP1(BLOOM) PIANO_SWAP1(BLOOM_MS) PIANO_SWAP1(GAIN)
        PIANO_SWAP1(BOARD) PIANO_SWAP1(SPEED_PP) PIANO_SWAP1(SPEED_MF) PIANO_SWAP1(SPEED_FF) PIANO_SWAP1(PHANTOM) PIANO_SWAP1(POL_HZ) PIANO_SWAP1(POL_Q)
        PIANO_SWAP1(POL_SHARE) PIANO_SWAP1(POL_PHASE)
#undef PIANO_SWAP1
        return q;
    }();
    return p <= 0 ? swapped : *PROFILES[std::clamp(p, 0, NPROFILES - 1)];
}
#endif
// ---------------------------------------------------------------------------------------------------- (end of PROFILES)

uint32_t mix(uint32_t x) { x ^= x >> 16; x *= 0x7FEB352Du; x ^= x >> 15; x *= 0x846CA68Bu; x ^= x >> 16; return x; }
double hash01(int a, int b) { return double(mix(uint32_t(a) * 0x9E3779B9u ^ mix(uint32_t(b) + 0x632BE5ABu)) >> 8) / double(1 << 24); }
// (THE UNISONS) a normal deviate from the hash (Box and Muller)
double hashN(int a, int b) { const double u = std::max(hash01(a, b), 1e-7), v = hash01(a, b + 7919); return std::sqrt(-2 * s88m::log(u)) * s88m::cos(2 * PI * v); }

// ---------------------------------------------------------------------------------------------------- complex numbers
// (our own: std::complex's sqrt and division call the platform's maths, and the engine computes alike everywhere)
struct Cx { double r = 0, i = 0; };
inline Cx operator+(Cx a, Cx b) { return { a.r + b.r, a.i + b.i }; }
inline Cx operator-(Cx a, Cx b) { return { a.r - b.r, a.i - b.i }; }
inline Cx operator*(Cx a, Cx b) { return { a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r }; }
inline Cx operator*(double s, Cx a) { return { s * a.r, s * a.i }; }
inline Cx operator/(Cx a, Cx b) { const double d = b.r * b.r + b.i * b.i; return d > 0 ? Cx { (a.r * b.r + a.i * b.i) / d, (a.i * b.r - a.r * b.i) / d } : Cx {}; }
inline double norm2(Cx a) { return a.r * a.r + a.i * a.i; }
inline Cx cexp(Cx a) { const double m = s88m::exp(a.r); return { m * s88m::cos(a.i), m * s88m::sin(a.i) }; }

// ---------------------------------------------------------------------------------------------------- the note's memory
constexpr int MAXN = 128;  // partials at most: the bass loses what lies above (A0: about 7 kHz; docs/PIANO.md 8)
constexpr int MAXM = 384;  // eigenmodes at most (partials x (strings + 1): 96 partials for three strings, 128 for one or two), a multiple of 8
constexpr int CHUNK = 16;  // samples worked out at a time
constexpr int NV = 3;      // most strings a key
constexpr int APLEN = 600; // the board's diffusion: its three all-passes in one buffer, samples (6.1 ms: whole to 96 kHz)
constexpr double AP_MS[3] = { 1.13, 1.87, 3.07 };

struct Note {
    // the eigenmodes, free: z = z p a sample, the output the sum of the real parts (lanes of eight, zeros padding)
    float zr[MAXM], zi[MAXM], pr[MAXM], pi[MAXM], damp[MAXM];
    // the blow: each partial of the struck strings moving together, as a damped oscillator (q m, v m/s) stepped
    // exactly (e) under a force held over the step (g, per newton); phi its shape where the hammer is. A partial's
    // share of the bridge's force is (-1)^n n wB (a string's slope at the bridge, times T); its frequency and loss are
    // worked out again from the key when the hammer has gone (omega, sigmaBlow)
    float q[MAXN], v[MAXN], e11[MAXN], e12[MAXN], e21[MAXN], e22[MAXN], gq[MAXN], gv[MAXN], phi[MAXN];
    float out[CHUNK], action[CHUNK];
    int at, nOut;              // read place in out, and how many are in it
    // the key
    Key kd;
    float h2, h3; // relative radiation of the second and third partials
    double sr, f0, vh, yh;     // the rate, the fundamental (Hz, before stiffness), the hammer's speed (m/s) and place (m)
    double M, Kf, pf, mu;      // hammer mass, felt K and p, hysteresis
    double chi;                // the compliance of the modes above the last one kept, at the strike point (m/N)
    double rB;                 // and the force they put on the bridge, a newton of the hammer's (their quasi-static share)
    double wB, wOut;           // pi T / L (N/m: a partial's bridge force a metre, over n), and the blow's output scale
    double bend, hz0;          // the pitch bend applied to the modes (a ratio), and the note's pitch at its start
    double hstep;              // seconds a step during the blow
    int os, nP, nM, nM0;       // steps a sample in the blow, partials, eigenmodes now and at the start
    double strikeN;            // strings the hammer meets (THE PEDALS: part of the last one, the soft pedal part way)
    // the blow's course
    int phase;                 // 0 the blow, 1 free, 2 done
    int blowSamples, lastTouch, firstTouch, contacts;
    bool touching;
    double peakF, fNow, fStep; // the largest force, this sample's mean, the last step's (N)
    // the board, the case, the lid: two-pole sections (y1, y2; a1, a2; gain), the radiation's high-pass
    float bA1[NBODY], bA2[NBODY], bG[NBODY], bY1[NBODY], bY2[NBODY];
    float cA1[NCASE], cA2[NCASE], cG[NCASE], cY1[NCASE], cY2[NCASE];
    float cZ1[NCASE], cZ2[NCASE]; // (THE TWO ENDS: each knock band's second stage, so its skirts fall 12 dB an octave)
    float hpX1, hpX2, hpY1, hpY2, hpB0, hpB1, hpB2, hpA1, hpA2;
    float bX1, bX2;            // the board's input, a sample and two back
    float cX1, cX2;            // the case's input, a sample and two back
    // the board's dense upper modes, as three all-passes in a row: they spread the blow over a few ms
    float ap[APLEN];
    int apLen[3], apAt[3], apOff[3];
    float lidY, lidA, lidMix, bodyAmt, knockAmt, gainOut, thump, forceRef, knockPow;
    float bloom, bloomMul;     // the strings' rise: what is still held back of them (1 - this lets through), its fall a sample
    int knockLeft;             // (THE TWO ENDS) samples the knock is still worked out after the blow
    int preLeft, preAll;       // (THE STRING, docs/PIANO.md 9.12) the touch: samples before the hammer meets the string, in all
    float preAmt, preA1, preA2, preG, preX1, preX2, preY1, preY2; // (THE STRING) the touch's thud and its band (a two-pole band-pass)
    float level0;              // the eigenmodes' summed size at the start (the floor below which a mode goes)
    // the damper
    bool held, damped;
    int releaseAt, landAfter, sinceRelease;
    int prune;                 // samples to the next look for modes gone quiet
    double contactMs;
    // (AROUND THE NOTE, docs/PIANO.md 9.9) the felt settling: chunks of it left, and in all; the buzz against it (its
    // level, the string's envelope, two one-pole high-passes); the key's return knock given
    int rampLeft, rampAll;
    float buzz, buzzEnv, buzzEnvFall, buzzHp, bh1x, bh1y, bh2x, bh2y, relKnock;
    bool knocked;
    float vStrike;             // (THE PEDALS) the hammer's speed at the blow, m/s: the swing the damper meets
    float bodyKnob;            // (THE PEDALS) BODY, 0..1
    int strike;                // (THE UNISONS) the blow's own seed: its velocity, 0..127
    // (THE BOARD, docs/PIANO.md 9.16) the board's low modes struck by the blow: two-pole resonators (y = c1 y1 + c2 y2 +
    // b x1), the drive a sample back, how many, and samples left to work them out
    float gC1[NBOARD], gC2[NBOARD], gB[NBOARD], gY1[NBOARD], gY2[NBOARD], gX1, gIn, boardPow;
    int nBoard, boardLeft;
};
static_assert(sizeof(Note) <= sizeof(float) * kind::memLen, "a note fits the operator's memory");

Note& noteOf(kind::Mem m) { return *reinterpret_cast<Note*>(m.buf); }

// a two-pole band-pass, its peak gain one, at hz with q
void bandpass(double sr, double hz, double q, float& a1, float& a2, float& g) {
    const double w = 2 * PI * std::min(hz, 0.45 * sr) / sr, r = s88m::exp(-w / (2 * q));
    a1 = float(2 * r * s88m::cos(w));
    a2 = float(-r * r);
    g = float((1 - r * r) / 2); // (y = (x - x2) g + a1 y1 + a2 y2 peaks at one near w)
}

// the bridge's admittance at w (rad/s), over its smooth part: 1 plus each board mode's resonance (Re > 0 always)
Cx admittance(double w) {
    Cx y { 1, 0 };
    for (const BodyMode& b : BODY) {
        const double wb = 2 * PI * b.hz, beta = wb / b.q;
        const Cx num { 0, w * beta }, den { wb * wb - w * w, w * beta };
        y = y + b.a * (num / den);
    }
    return y;
}

// the coupling's tilt with frequency at w (rad/s)
double epsAt(const Key& d, double w) { return d.epsTilt == 0 ? 1.0 : s88m::pow(w / (2 * PI * 500), d.epsTilt); }

// ---------------------------------------------------------------------------------------------------- the blow
// Grand 3 only. See tools/model_lab/fit_grand3.py and docs/PIANO.md.
// Hammer, strike point, body, decay offsets and two bridge gains in dB.
constexpr double thirdTreble[][6] = {
    {0,0,0,0,0,0}, // 69
    {-0.03771, 0.01577, 0.20000, -0.01821, 1.18925, 0.72451}, // 72
    {-0.02641, 0.01827, 0.19405, -0.00783, 0.98257, -0.63100}, // 75
    {-0.00813, 0.01264, 0.00409, -0.02768, -1.18473, -2.01945}, // 78
    {-0.03798, 0.02422, 0.19358, -0.04166, 0.43200, -1.32089}, // 81
    {-0.05070, 0.03115, 0.20000, -0.06361, 3.99953, -4.37105}, // 84
    {-0.02296, -0.01210, 0.19968, -0.02469, 3.06550, -3.16923}, // 87
    {-0.02481, -0.02844, 0.05808, -0.07666, -3.98607, -4.99924}, // 90
    {-0.03920, -0.04692, 0.17440, -0.10000, -1.47976, -4.99960}, // 93
    {0.00927, -0.09449, 0.06275, -0.09997, -3.99941, -5.00000}, // 96
    {-0.02774, -0.09448, 0.03035, -0.09998, -3.99990, -4.99717}, // 99
    {-0.04018, -0.08370, -0.01907, 0.04530, -3.99951, -4.47793}, // 102
    {-0.09449, 0.09449, -0.06008, 0.09607, -3.99998, -4.99998}, // 105
    {-0.08764, 0.05640, 0.07746, 0.09067, -3.12225, -3.88386}, // 108
};

void startNote(kind::Mem m, const kind::Ctl& c, bool unaCorda, int profile = 0) {
    if (m.st) {
        auto& port=kind::state<strings::Modal>(m);
        port={};
        port.prepare(c);
    }
    Note& n = noteOf(m);
    const Op& o = *c.op;
    Settings s;
    s.hammer = c.pos;
    s.strike = c.posY;
    s.stiff = c.posZ;
    s.detune = std::max(0.0, double(o.detune)) / 12;
    if (profile == UprightProfile) {
        // A tuned course still beats slowly. At 42 the outer pair beat
        // about twice a second at middle C (1200 log2(1 + 2/262)).
        s.detune = .7 + .30 * std::clamp(double(o.detune), 0., 75.);
    }
    s.decay = std::clamp(double(o.damp) / 100, 0.0, 1.0);
    s.body = std::clamp(double(o.snap) / 100 + .1*c.player, 0.0, 1.0);
    s.stiff *= 1-.22*c.player*std::clamp((c.note-60)/24.,0.,1.);
    s.lid = std::clamp(double(o.sub) / 100, 0.0, 1.0);
    if(c.material && c.material->anchored) {
        s.decay=std::clamp(s.decay-c.material->delta(material::Damping),0.,1.);
        s.lid=std::clamp(s.lid-c.material->delta(material::Openness),0.,1.);
        s.body=std::clamp(s.body+c.material->delta(material::Coupling),0.,1.);
    }
    s.stretch = std::clamp(double(o.dens) / 50, 0.0, 2.0);
    s.unaCorda = unaCorda;
    s.profile = profile; // (PROFILES)
    s.shift = unaCorda ? 1.0 : std::clamp(double(c.soft), 0.0, 1.0); // (THE PEDALS: the switch is the pedal all the way down)
    const double hz = std::clamp(c.hz, 8.0, 0.45 * c.sr);
    const double key = 69 + 12 * s88m::log2(hz / 440);
    n.h2=n.h3=1;
    if(profile==GrandProfile && key>69){
        const double at=std::min(13.,(key-69)/3);
        const int i=std::min(12,int(at));
        const auto offset=[&](int j){
            return thirdTreble[i][j]+(at-i)*(thirdTreble[i+1][j]-thirdTreble[i][j]);
        };
        s.hammer=std::clamp(s.hammer+offset(0),0.,1.);
        s.strike=std::clamp(s.strike+offset(1),0.,1.);
        s.body=std::clamp(s.body+offset(2)*std::min(1.,2*s.body),0.,1.);
        s.decay=std::clamp(s.decay+offset(3),0.,1.);
        n.h2=float(s88m::pow(10.,offset(4)/20));
        n.h3=float(s88m::pow(10.,offset(5)/20));
    }
    // Let the upper hammer speak more clearly without stretching the
    // partials. A firmer blow compresses a narrower patch of felt and
    // transfers a little more of the initial impulse into the bridge.
    const double rise=std::clamp((key-62.)/20.,0.,1.);
    const double grain=rise*rise*(3-2*rise)*(c.handling/(1+.4*c.handling))*
        (.42+.58*c.vel)*(1-.75*s.shift);
    n.kd = design(key, s);
    // An explicit keyboard mapping already supplies the target pitch.
    // Omit the concert tuning curve and narrow the unison around it.
    if (!c.drum && !o.fixed && stringTuning::alteredIntervals(c.keys)) {
        n.kd.cents = 0;
        n.kd.detune *= .15;
        n.kd.hdetune *= .15;
        n.kd.unW *= .15;
    }
    if(grain>0){
        n.kd.width*=1-.15*grain;
        n.kd.uneven+=.16*grain*(1-n.kd.uneven);
        n.kd.bloom*=1-.20*grain;
        n.kd.bloomMs*=1-.16*grain;
        n.kd.knock*=1+.55*grain;
    }
    const Key& d = n.kd;
    n.sr = c.sr;
    // the first partial where the key is tuned (stretched), and the string's f0 under it
    const double f1 = hz * s88m::pow(2.0, d.cents / 1200);
    n.f0 = f1 / std::sqrt(1 + d.B);
    n.strikeN = d.strings - (d.strings > 1 ? s.shift : 0.0); // (THE PEDALS: the hammer's edge leaves the last string)
    n.M = d.Mh;
    n.pf = d.p;
    n.Kf = d.K;
    n.mu = d.mu;
    n.vh = touchSpeed(c.vel, d.key, o.vel, d.profile); // (AROUND THE NOTE: the touch, the operator's VEL)
#ifdef PIANO_FIT
    if (fit::over.speed == fit::over.speed) n.vh = fit::over.speed;
#endif
    n.vStrike = float(n.vh); // (THE PEDALS)
    n.strike = int(std::clamp(double(c.vel), 0.0, 1.0) * 127 + 0.5); // (THE UNISONS)
    n.yh = 0;
    // the partials below 0.45 of the rate, at most MAXN, and as many as the eigenmodes have room for
    // In the shorter scale the high modes crowd beyond the hammer's
    // passband sooner. Keep 64 in the deep bass, 36 from D3 up.
    const int budget = std::clamp(136 - 2 * int(d.key + .5), 36, 64);
    const int limit = profile == UprightProfile ? budget : MAXN;
    const int cap = std::min(limit, MAXM / (d.strings + 1));
    int np = 0;
    while (np < cap) {
        const double k = np + 1, f = k * n.f0 * std::sqrt(1 + d.B * k * k);
        if (f >= 0.45 * c.sr) break;
        ++np;
    }
    n.nP = std::max(1, np);
    n.os = n.nP <= 32 ? 4 : 2;
    n.hstep = 1 / (c.sr * n.os);
    n.hz0 = c.hz;
    n.bend = 1;
    const double rho = d.T / (4 * d.L * d.L * n.f0 * n.f0); // kg/m, from f0 = sqrt(T / rho) / 2L
    const double mass = n.strikeN * rho * d.L / 2;          // a mode's mass, the struck strings together
    n.wB = PI * d.T / d.L;
    n.wOut = n.strikeN * (1 + d.horiz * 0.5);
    // the mode's shape at the strike, smoothed over the hammer's width
    auto shape = [&](double k) { const double a = k * PI * d.width / (2 * d.L); return s88m::sin(k * PI * d.x0) * (a > 1e-6 ? s88m::sin(a) / a : 1); };
    // the modes not kept still give way under the hammer: at the contact's pace (slower than any of them) each is a
    // spring, phi^2 / (mass w^2), and together a compliance in series with the felt. Summed to at least the 512th partial
    // (the rest is under a part in a thousand of it), so the hammer meets the same string at every rate
    // Likewise they pass part of the hammer's force to the bridge as it is applied: over every mode that share is the
    // strike point x0 (the string a lever, its far end the bridge); the modes kept carry theirs, rB is the rest. In
    // the treble, where few partials fit under the rate, it is most of the blow's thump at the bridge
    n.chi = n.rB = 0;
    const int springs = profile == UprightProfile ? 512 : 2048;
    for (int i = n.nP; i < springs; ++i) {
        const double k = i + 1, wn = 2 * PI * k * n.f0 * std::sqrt(1 + d.B * k * k), ph = shape(k);
        n.chi += ph * ph / (mass * wn * wn);
        n.rB += (i & 1 ? -k : k) * n.wB * n.wOut * ph / (mass * wn * wn);
    }
    touch::Dice dice(c.dice);
    for (int i = 0; i < n.nP; ++i) {
        const double k = i + 1, wn = 2 * PI * k * n.f0 * std::sqrt(1 + d.B * k * k);
        const double sig = d.sigma + d.b3 * wn * wn + n.strikeN * d.eps * epsAt(d, wn);
        n.phi[i] = float(shape(k));
        if (c.loose > 0) n.phi[i] *= float(touch::partial(double(c.loose) * (i ? 1 : .4), double(c.wet), dice)); // (the string still moved, the felt has turned a little: Touch.h)
        // exact steps of q'' + 2 sig q' + w^2 q = phi F / mass
        const double wd = std::sqrt(std::max(wn * wn - sig * sig, 1.0)), h = n.hstep;
        const double ex = s88m::exp(-sig * h), cs = s88m::cos(wd * h), sn = s88m::sin(wd * h);
        const double E11 = ex * (cs + sig / wd * sn), E12 = ex * sn / wd, E21 = -ex * wn * wn / wd * sn, E22 = ex * (cs - sig / wd * sn);
        n.e11[i] = float(E11); n.e12[i] = float(E12); n.e21[i] = float(E21); n.e22[i] = float(E22);
        const double bq = (-2 * sig * E12 - (E22 - 1)) / (wn * wn), bv = E12;
        n.gq[i] = float(bq * n.phi[i] / mass);
        n.gv[i] = float(bv * n.phi[i] / mass);
        n.q[i] = n.v[i] = 0;
    }
    n.phase = 0;
    n.blowSamples = 0;
    n.lastTouch = n.firstTouch = -1;
    n.contacts = 0;
    n.touching = false;
    n.peakF = n.fNow = n.fStep = 0;
    n.nM = n.nM0 = 0;
    n.at = n.nOut = 0;
    n.contactMs = 0;
    // the board, the case, the radiation's high-pass (second order, RADIATE_HZ: a board small against the bass's
    // wavelengths radiates little of it), the lid's low-pass
    const double scaleHz = profile == UprightProfile ? upright::modeScale : 1;
    for (int j = 0; j < NBODY; ++j) {
        bandpass(c.sr, BODY[j].hz * scaleHz, BODY[j].q, n.bA1[j], n.bA2[j], n.bG[j]);
        n.bG[j] *= float(BODY[j].a);
        n.bY1[j] = n.bY2[j] = 0;
    }
    for (int j = 0; j < NCASE; ++j) { bandpass(c.sr, KNOCK_HZ[j], KNOCK_Q, n.cA1[j], n.cA2[j], n.cG[j]); n.cG[j] *= float(s88m::pow(10.0, knockDb(d.key, j) / 40)); n.cY1[j] = n.cY2[j] = n.cZ1[j] = n.cZ2[j] = 0; } // (THE TWO ENDS: the knock by band)
    n.knockLeft = int(KNOCK_RING_S * c.sr);
    n.cX1 = n.cX2 = 0;
    { // (THE BOARD, docs/PIANO.md 9.16) the profile's modes at the key's level: each rings amp r^n sin(w n) for a newton
      // second of x0 F (the drive is x0 F / sr a sample), amp the key's BOARD_DB with the mode's own, times BODY
        const Profile& P = profileOf(d.profile);
        Table t60 = P.BOARD_MODE_T60, mdb = P.BOARD_MODE_DB;
        double level = lin(P.BOARD_DB, d.key);
        {
            double lo = P.BOARD_DB.t[0].k;
            for (int i = 0; i < P.BOARD_DB.n; ++i) if (P.BOARD_DB.t[i].v > -99) { lo = P.BOARD_DB.t[i].k; break; }
            if (d.key < lo) level += d.key <= BOARD_FADE_LO ? -200 : 40 * s88m::log10(std::max(1e-6, (d.key - BOARD_FADE_LO) / std::max(1e-6, lo - BOARD_FADE_LO)));
        }
#ifdef PIANO_FIT
        static thread_local Knot envT[NBOARD], envD[NBOARD];
        if (const char* e = std::getenv("PIANO_BOARD_MODES")) { // hz:t60:db,... (tools/piano_board.mjs --fit)
            int k = 0;
            for (const char* q = e; *q && k < NBOARD;) {
                double hz = std::atof(q); const char* c1 = std::strchr(q, ':'); if (!c1) break;
                double tt = std::atof(c1 + 1); const char* c2 = std::strchr(c1 + 1, ':'); if (!c2) break;
                envT[k] = { hz, tt }; envD[k] = { hz, std::atof(c2 + 1) }; ++k;
                const char* nx = std::strchr(c2, ','); if (!nx) break; q = nx + 1;
            }
            t60 = { envT, k }; mdb = { envD, k };
        }
        if (fit::over.boardDb == fit::over.boardDb) level = fit::over.boardDb;
#endif
        n.boardPow = float(lin(P.BOARD_POW, d.key));
#ifdef PIANO_FIT
        if (fit::over.boardPow == fit::over.boardPow) n.boardPow = float(fit::over.boardPow);
#endif
        n.nBoard = 0;
        const double scale = 2 * s.body * d.x0 * (1+.44*grain);
        for (int j = 0; j < std::min(NBOARD, std::min(t60.n, mdb.n)); ++j) {
            const double hz_ = t60.t[j].k, T = std::max(t60.t[j].v, 0.01);
            if (!(hz_ > 0 && hz_ < 0.45 * c.sr) || !(mdb.t[j].v + level > -150) || !(scale > 0)) continue;
            const double w = 2 * PI * hz_ / c.sr, r = s88m::pow(10.0, -3.0 / (T * c.sr));
            const int b = n.nBoard++;
            n.gC1[b] = float(2 * r * s88m::cos(w)); n.gC2[b] = float(-r * r);
            n.gB[b] = float(s88m::pow(10.0, (mdb.t[j].v + level) / 20) * s88m::sin(w) * scale / c.sr);
            n.gY1[b] = n.gY2[b] = 0;
        }
        double longest = 0;
        for (int j = 0; j < std::min(t60.n, mdb.n); ++j) longest = std::max(longest, t60.t[j].v);
        n.boardLeft = n.nBoard ? int((1.5 * longest + 0.06) * c.sr) : 0; // (to -90 dB after the blow; the touch's wait is added below)
        n.gX1 = n.gIn = 0;
    }
    {
        const double w = 2 * PI * d.radHz / c.sr, al = s88m::sin(w) / (2 * 0.7071), cw = s88m::cos(w), a0 = 1 + al;
        n.hpB0 = float((1 + cw) / 2 / a0); n.hpB1 = float(-(1 + cw) / a0); n.hpB2 = n.hpB0;
        n.hpA1 = float(2 * cw / a0); n.hpA2 = float(-(1 - al) / a0);
        n.hpX1 = n.hpX2 = n.hpY1 = n.hpY2 = 0;
        n.bX1 = n.bX2 = 0;
    }
    {
        // (their lengths in ms at any rate up to 96 kHz; above, all three shorter in proportion, to fit)
        const double fit = std::min(1.0, (APLEN - 3) / ((AP_MS[0] + AP_MS[1] + AP_MS[2]) * 1e-3 * c.sr));
        int off = 0;
        for (int j = 0; j < 3; ++j) { n.apLen[j] = std::max(1, int(AP_MS[j] * 1e-3 * c.sr * fit)); n.apOff[j] = off; off += n.apLen[j]; n.apAt[j] = 0; }
    }
    n.bloom = float(std::clamp(d.bloom, 0.0, 0.98));
    n.bloomMul = float(s88m::exp(-1e3 / (std::max(d.bloomMs, 0.1) * c.sr)));
    n.lidA = float(1 - s88m::exp(-2 * PI * 1800 / c.sr));
    n.lidMix = float(1 - 0.8 * s.lid);
    n.lidY = 0;
    n.bodyAmt = float(2 * s.body * d.board);
    n.bodyKnob = float(s.body); // (THE PEDALS)
    n.knockAmt = float(d.knock);
    // Give the brief wooden knock more midrange. Each band is applied
    // twice. Keep the highest bands and sustained string losses alone.
    if(grain>0){
        constexpr double lift[]={.42,.65,.54,.32};
        for(int j=0;j<4;++j)n.cG[j+2]*=float(1+lift[j]*grain);
    }
    n.gainOut = float(d.gain * 1.024e-2); // (MODEL GRAND at C3, velocity 100, as loud as tools/levels.json has it levelled: its first second's RMS as before the fit)
    if (profile == UprightProfile && d.key >= 98.5) {
        const int top = int(d.key + .5) - 99;
        const double amount = std::clamp((82 - 127. * c.vel) / 18, -1., 1.);
        const double trim = amount * upright::trebleTouch[top];
        n.gainOut *= float(s88m::pow(10., trim / 20));
    }
    n.thump = float(n.vh * n.vh * 0.02); // the key bed: the key's own blow at the bottom of its travel
    // ---- THE STRING (docs/PIANO.md 9.12): the touch. The finger meets the key and the key and the action make a
    // noise before the hammer reaches the string: 20 to 30 ms ahead at ff, -32 to -40 dB under the note's peak
    // (Askenfelt and Jansson 1990, From touch to string vibrations. Goebl, Bresin and Fujinaga 2014, the touch
    // precursor). Here a thud at the key's press, a low band ringing out, and the blow PRE_MS later (shorter the
    // faster the key goes down). The note sounds that much later than the key: a latency a player hears
    {
        const double ms = std::clamp(PRE_MS_PP - (PRE_MS_PP - PRE_MS_FF) * n.vh / 5.0, PRE_MS_FF, PRE_MS_PP);
        n.preAll = n.preLeft = PRE_ON ? int(ms * 1e-3 * c.sr) : 0;
        if (n.boardLeft > 0) n.boardLeft += n.preAll; // (THE BOARD)
        n.preAmt = float(PRE_GAIN * n.vh * n.vh * s88m::pow(10.0, lin(PRE_DB, d.key) / 20));
        bandpass(c.sr, PRE_HZ, PRE_Q, n.preA1, n.preA2, n.preG);
        n.preX1 = n.preX2 = n.preY1 = n.preY2 = 0;
    }
    // ---- (end of THE STRING)
    // the peak force of the loudest blow on a rigid string, (K^(1/p) (p + 1) Mh v^2 / 2)^(p / (p + 1)): the case is
    // driven by the force times a power of its share of this (KNOCK_POW), so the knock grows faster than the strings
    // do and rises with the blow (docs/PIANO.md 5, knock with dynamics), its loud level where the table puts it
    {
        const double vL = hammerSpeed(1.0, d.key, d.profile), e = d.p / (d.p + 1);
        n.knockPow = float(lin(KNOCK_POW, d.key));
        n.forceRef = float(s88m::pow(d.K, 1 / (d.p + 1)) * s88m::pow(0.5 * (d.p + 1) * d.Mh * vL * vL, e));
    }
    n.held = true;
    n.damped = false;
    n.releaseAt = -1;
    n.sinceRelease = 0;
    n.landAfter = int(d.damperMs * 1e-3 * c.sr);
    n.prune = 256;
    n.level0 = 0;
    // (AROUND THE NOTE, docs/PIANO.md 9.9) the release
    n.rampAll = n.rampLeft = std::max(1, int(lin(DAMPER_RAMP_MS, d.key) * 1e-3 * c.sr / CHUNK + 0.5));
    n.buzz = d.damper > 0 ? float(lin(DAMPER_BUZZ, d.key)) : 0.f;
    n.buzzEnv = 0;
    n.buzzEnvFall = float(s88m::exp(-1 / (0.02 * c.sr)));
    n.buzzHp = float(s88m::exp(-2 * PI * 400 / c.sr));
    n.bh1x = n.bh1y = n.bh2x = n.bh2y = 0;
    n.relKnock = float(RELEASE_THUMP * s88m::pow(10.0, lin(RELEASE_KEY_DB, d.key) / 20)); // (THE PEDALS: was RELEASE_KNOCK, by the blow's speed)
    if (profile == UprightProfile) {
        // A padded return rail. Vary the landing by half a dB either
        // way with the stroke, independently of the hammer impulse.
        const double landing = hash01(int(c.who & 0x7fffffff), 67);
        n.relKnock *= float(.59 + .07 * landing);
    }
    n.knocked = false;
}

// ---------------------------------------------------------------------------------------------------- THE TWO ENDS
// The phantom partials as eigenmodes (the tables' comment, PHANTOM). A partial's motion at the hammer's parting is
// a(t) = Re(A e^(lambda t)), its slope at the bridge n pi / L a; the tension's rise E S / (2 L) times the integral of
// the slope squared holds, for the pair m, n, (E S / 4) (pi / L)^2 m n A_m A_n e^((lambda_m + lambda_n) t) (an eighth
// for m = n: its other half is the tension's slow part, which no ear hears), through the longitudinal mode n - m.
// Each string struck sounds its own; the bridge passes PHANTOM of it. The PH_N largest are kept, in the room
// freeStrings left for them
struct PhantomParents { Cx a[PH_PARTS]; double sig[PH_PARTS], w[PH_PARTS], damp[PH_PARTS]; int n; };
int addPhantoms(Note& n, const PhantomParents& par, int nm) {
    const Key& d = n.kd;
    if (!(d.phantom > 0) || par.n < 1) return nm;
    struct Cand { double mag; Cx z, lam; double damp; };
    Cand c[PH_PARTS * (PH_D + 1)];
    int nc = 0;
    const double wL = 2 * PI * n.f0 * std::sqrt(d.esT) * n.bend, top = 2 * PI * 0.45 * n.sr;
    const double base = d.phantom * d.esT * d.T * (PI / d.L) * (PI / d.L) * n.strikeN;
    for (int i = 0; i < par.n; ++i)
        for (int dd = 0; dd <= PH_D && i + dd < par.n; ++dd) {
            const int j = i + dd;
            const double w = par.w[i] + par.w[j];
            if (w >= top) continue;
            Cx h { 1, 0 }; // (the uniform tension: 2 f_n at any frequency)
            if (dd > 0) { const double wl = dd * wL; h = Cx { w * w, 0 } / Cx { wl * wl - w * w, w * wl / PH_Q }; }
            const Cx z = (base * (dd == 0 ? 0.125 : 0.25) * double(i + 1) * double(j + 1)) * (h * (par.a[i] * par.a[j]));
            c[nc++] = { norm2(z), z, Cx { -(par.sig[i] + par.sig[j]), w }, par.damp[i] * par.damp[j] };
        }
    const int keep = std::min(nc, std::min(PH_N, MAXM - nm));
    std::partial_sort(c, c + keep, c + nc, [](const Cand& a, const Cand& b) { return a.mag > b.mag; });
    for (int q = 0; q < keep; ++q) {
        const Cx p = cexp((1.0 / n.sr) * c[q].lam);
        n.zr[nm] = float(c[q].z.r); n.zi[nm] = float(c[q].z.i); n.pr[nm] = float(p.r); n.pi[nm] = float(p.i);
        n.damp[nm] = float(c[q].damp);
        ++nm;
    }
    const double rise = s88m::exp(-1 / (std::clamp(0.5 * n.contactMs, 0.3, 3.0) * 1e-3 * n.sr)); // (THE MERGE: the ramp)
    for (int q = 0; q < std::min(keep, PH_RAMP) && nm < MAXM; ++q) {
        const Cx p = cexp((1.0 / n.sr) * c[q].lam);
        n.zr[nm] = float(-c[q].z.r); n.zi[nm] = float(-c[q].z.i); n.pr[nm] = float(p.r * rise); n.pi[nm] = float(p.i * rise);
        n.damp[nm] = float(c[q].damp);
        ++nm;
    }
    return nm;
}
// ---------------------------------------------------------------------------------------------------- (end of THE TWO ENDS)

// the hammer has gone: each partial's state becomes its unison's eigenmodes
void freeStrings(Note& n) {
    const Key& d = n.kd;
    const int S = d.strings;
    // the strings' offsets in cents, and how hard each was met; the key's own, the same every time
    const int key = int(d.key + 0.5);
    double cents[NV], hit[NV];
    for (int s = 0; s < S; ++s) {
        const double u = hash01(key, 11 + s);
        cents[s] = S == 1 ? 0 : S == 2 ? (s ? 0.5 : -0.5) * d.detune * (0.7 + 0.6 * u)
                 : s == 1 ? 0.3 * d.detune * (u - 0.5) : (s ? 0.5 : -0.5) * d.detune * (0.6 + 0.8 * u);
        hit[s] = (1 + d.uneven * (2 * hash01(key, 21 + s) - 1)) * (s == S - 1 ? std::max(0.0, 1 - (S - n.strikeN)) : 1.0); // (THE PEDALS)
    }
    { // (the hits sum to the strings struck: the bridge's force goes on where the blow left it, no step)
        double sum = 0;
        for (int s = 0; s < S; ++s) sum += hit[s];
        for (int s = 0; s < S; ++s) hit[s] *= n.strikeN / sum;
    }
    int nm = 0;
    float biggest = 0;
    const double sr = n.sr;
    PhantomParents par; // (THE TWO ENDS: each partial's motion as the hammer left it, for the phantoms below)
    par.n = 0;
    for (int i = 0; i < n.nP && nm + S + 2 <= MAXM - PH_N - PH_RAMP; ++i) { // (THE STRING: room for the second polarisation)
        const double k = i + 1, wn = 2 * PI * k * n.f0 * std::sqrt(1 + d.B * k * k) * n.bend;
        const double et = epsAt(d, wn); // (the coupling's tilt at this partial: as in the blow, so the force goes on where it left off)
        const double sig = d.sigma + d.b3 * wn * wn, sgBlow = sig + n.strikeN * d.eps * et; // a string alone (the coupling below adds the rest); in the blow
        const double wd = std::sqrt(std::max(wn * wn - sgBlow * sgBlow, 1.0));
        const Cx A { n.q[i], -(n.v[i] + sgBlow * n.q[i]) / wd }; // q = Re(A e^{(-sig + i wd) t})
        const double wt = (i & 1 ? -k : k) * n.wB * (i==1?n.h2:i==2?n.h3:1.f); // a string's share of the bridge's force
        // (THE BEATS: the bridge's reactance at this partial, mass-like: the admittance's imaginary part negative)
        const double drive = d.profile == UprightProfile ? wn / upright::modeScale : wn;
        const double reactance = d.epsX * (d.epsX != 0 ? s88m::pow(k, d.epsXq) : 0.0);
        const Cx eps = d.eps * et * (admittance(drive) - Cx { 0, reactance });
        const int first = nm;
        // the vertical unison: a' = (D - eps 1 1^T) a, D the strings' own (-sig + i w_s). Poles: 1 + eps sum 1/(s - d_s)
        // = 0; the bridge's force is 1^T a, whose residue at each pole is N / (-eps sum 1/(s - d_s)^2), N = sum a0/(s - d_s)
        // (Sherman and Morrison). Worked in u = (s - mean) / scale so the numbers are near one
        Cx dd[NV], a0[NV];
        Cx mean {};
        for (int s = 0; s < S; ++s) { // (THE UNISONS: each string's partial its own way off the string's pitch)
            const double c = cents[s] + (S > 1 ? (i ? 1.0 : d.unW) * CONDITION * UN_STRING_CENTS * hashN(key * 7 + s, 200 + i) : 0.0);
            dd[s] = { -sig, wn * s88m::pow(2.0, c / 1200) }; a0[s] = hit[s] * A; mean = mean + dd[s];
        }
        mean = (1.0 / S) * mean;
        double scale = std::sqrt(norm2(eps)) * S;
        for (int s = 0; s < S; ++s) scale = std::max(scale, std::sqrt(norm2(dd[s] - mean)));
        scale = std::max(scale, 1e-6);
        Cx e[NV], ep = (1.0 / scale) * eps;
        for (int s = 0; s < S; ++s) e[s] = (1.0 / scale) * (dd[s] - mean);
        auto P = [&](Cx u) { // prod (u - e_s) + ep sum_s prod_{r != s} (u - e_r)
            Cx pr { 1, 0 }, sum {};
            for (int s = 0; s < S; ++s) pr = pr * (u - e[s]);
            for (int s = 0; s < S; ++s) { Cx t { 1, 0 }; for (int r = 0; r < S; ++r) if (r != s) t = t * (u - e[r]); sum = sum + t; }
            return pr + ep * sum;
        };
        Cx root[NV];
        for (int s = 0; s < S; ++s) root[s] = Cx { 0.4, 0.9 } * (s == 0 ? Cx { 1, 0 } : s == 1 ? Cx { 0.4, 0.9 } : Cx { 0.4, 0.9 } * Cx { 0.4, 0.9 });
        for (int it = 0; it < 60; ++it) { // Durand and Kerner
            double moved = 0;
            for (int s = 0; s < S; ++s) {
                Cx den { 1, 0 };
                for (int r = 0; r < S; ++r) if (r != s) den = den * (root[s] - root[r]);
                const Cx step = P(root[s]) / den;
                root[s] = root[s] - step;
                moved = std::max(moved, norm2(step));
            }
            if (moved < 1e-26) break;
        }
        for (int s = 0; s < S; ++s) {
            Cx num {}, h2 {};
            bool atString = false;
            for (int r = 0; r < S; ++r) {
                const Cx dlt = root[s] - e[r];
                if (norm2(dlt) < 1e-18) { atString = true; break; }
                const Cx inv = Cx { 1, 0 } / dlt;
                num = num + a0[r] * inv;
                h2 = h2 + inv * inv;
            }
            if (atString) continue; // (a pole the bridge's force does not see: a string exactly in tune with another)
            const Cx res = num / (Cx { -ep.r, -ep.i } * h2);
            if (!(norm2(res) < 1e12)) continue;
            const Cx lam = mean + scale * root[s];
            if (!(lam.r < 0)) continue;
            const Cx p = cexp((1.0 / sr) * lam), z = wt * res;
            n.zr[nm] = float(z.r); n.zi[nm] = float(z.i); n.pr[nm] = float(p.r); n.pi[nm] = float(p.i);
            n.damp[nm] = 1;
            ++nm;
        }
        // the horizontal polarisation: the strings sideways, barely coupled, a little apart in pitch
        {
            const double hc = (2 * hash01(key * 131 + i, 5) - 1) * d.hdetune;
            const double sh = sig + d.hloss * S * eps.r;
            Cx hitSum {};
            for (int s = 0; s < S; ++s) hitSum = hitSum + a0[s];
            const Cx lam { -sh, wn * s88m::pow(2.0, hc / 1200) };
            // ---- THE STRING (docs/PIANO.md 9.12): the aftersound's level a partial (HORIZ x n^HORIZ_Q), and the
            // polarisations' split: the bridge moves a little sideways as it moves up and down, so a string's two
            // transverse motions are not its eigenmodes. Its eigen-polarisations are turned from the vertical and
            // ring POL_HZ x n^POL_Q apart (the bridge's reactance differs between them: Weinreich 1977, Gough 1981),
            // and the board, which feels the vertical, hears both: the weaker at POL_SHARE of the stronger. They
            // beat as long as the aftersound lasts, at a rate set apart from the decay (which the bridge's
            // resistance sets), and a single string swells as its motion turns (Weinreich 1977, polarisation)
            const double hn = d.horiz * (d.horizQ != 0 ? s88m::pow(k, d.horizQ) : 1.0);
            const Cx p = cexp((1.0 / sr) * lam), z = (wt * hn * 0.5) * hitSum;
            n.zr[nm] = float(z.r); n.zi[nm] = float(z.i); n.pr[nm] = float(p.r); n.pi[nm] = float(p.i);
            n.damp[nm] = float(DAMPER_H); // (the damper holds the horizontal motion less: the bass's residue. THE PEDALS: fitted)
            ++nm;
            if (i < POL_PARTS && d.polShare > 0 && d.polHz > 0) {
                // (THE UNISONS: each partial's own split, depth, phase and loss, the key's hash; the blow's own turn)
                const int seed = key * 131 + i;
                const double own = i ? s88m::exp(CONDITION * UN_PART_LN * hashN(seed, 51)) : 1.0;
                const double share = std::min(0.95, d.polShare * s88m::exp((i ? CONDITION : d.unW) * UN_DEPTH_LN * hashN(seed, 53))); // (partial 1: as read, at a key the recording has)
                const double ph = d.polPhase + (i ? CONDITION * PI * (2 * hash01(seed, 55) - 1) : 0.0) + CONDITION * UN_STRIKE * hashN(seed * 131 + n.strike, 57);
                const double sh2 = sh * (1 + CONDITION * UN_LOSS * (0.5 + hash01(seed, 59)));
                const double split = 2 * PI * d.polHz * (d.polQ != 0 ? s88m::pow(k, d.polQ) : 1.0) * own * n.bend;
                const Cx p2 = cexp((1.0 / sr) * Cx { -sh2, lam.i + split }), z2 = share * (z * Cx { s88m::cos(ph), s88m::sin(ph) });
                n.zr[nm] = float(z2.r); n.zi[nm] = float(z2.i); n.pr[nm] = float(p2.r); n.pi[nm] = float(p2.i);
                n.damp[nm] = float(DAMPER_H); // (THE MERGE, 9.14: the second eigen-polarisation is a horizontal motion too: the
                ++nm;                         // damper holds it as it holds the first. It had the old 0.35, and held the release)
            }
            // ---- (end of THE STRING)
        }
        // the damper's loss for this partial's modes: more for the high partials
        const double sd = d.damper * s88m::pow(double(i + 1), -lin(DAMPER_N, d.key)); // (THE PEDALS: fitted, was 0.6 + 0.4 sqrt n)
        for (int j = first; j < nm; ++j) n.damp[j] = float(s88m::exp(-sd * double(n.damp[j]) / sr));
        if (i < PH_PARTS) { par.a[i] = A; par.sig[i] = sig; par.w[i] = wn; par.damp[i] = s88m::exp(-sd / sr); par.n = i + 1; } // (THE TWO ENDS)
    }
    nm = addPhantoms(n, par, nm); // (THE TWO ENDS)
    // the quiet ones go at once (-90 dB under the loudest)
    for (int j = 0; j < nm; ++j) biggest = std::max(biggest, std::fabs(n.zr[j]) + std::fabs(n.zi[j]));
    int k = 0;
    float total = 0;
    for (int j = 0; j < nm; ++j) {
        if (std::fabs(n.zr[j]) + std::fabs(n.zi[j]) < biggest * 3e-5f) continue;
        n.zr[k] = n.zr[j]; n.zi[k] = n.zi[j]; n.pr[k] = n.pr[j]; n.pi[k] = n.pi[j]; n.damp[k] = n.damp[j];
        total += std::fabs(n.zr[k]) + std::fabs(n.zi[k]);
        ++k;
    }
    n.nM = n.nM0 = k;
    for (int j = k; j < MAXM; ++j) { n.zr[j] = n.zi[j] = n.pr[j] = n.pi[j] = 0; n.damp[j] = 1; }
    n.level0 = total;
    n.phase = 1;
    if (!n.held) n.releaseAt = 0; // (let go during the blow: the damper's clock starts now)
}

// one sample of the blow: the hammer and the contact string, os steps
float blowSample(Note& n) {
    const int N = n.nP;
    double fsum = 0;
    for (int st = 0; st < n.os; ++st) {
        double ys = 0, vs = 0;
        for (int i = 0; i < N; ++i) { ys += double(n.phi[i]) * n.q[i]; vs += double(n.phi[i]) * n.v[i]; }
        // the felt's law against the string under it: F = K c^p (1 + mu dc/dt), c = yh - ys - chi F (the modes not
        // kept give way as a spring in series), solved for F by Newton from the last step's force (two steps: the
        // law is smooth, and the last force is close)
        const double c0 = n.yh - ys, hy = 1 + n.mu * (n.vh - vs);
        double F = 0;
        if (c0 > 0 && hy > 0) {
            F = n.Kf * s88m::pow(c0, n.pf) * hy;
            if (n.fStep > 0) F = std::min(F, n.fStep);
            for (int it = 0; it < 2; ++it) {
                const double c = std::max(c0 - n.chi * F, 1e-12), kc = n.Kf * s88m::pow(c, n.pf - 1) * hy;
                F -= (F - kc * c) / (1 + n.pf * kc * n.chi);
                if (F < 0) F = 0;
            }
        }
        const bool touch = F > 0;
        if (touch && !n.touching) { ++n.contacts; if (n.firstTouch < 0) n.firstTouch = n.blowSamples * n.os + st; }
        if (touch) n.lastTouch = n.blowSamples * n.os + st;
        n.touching = touch;
        n.fStep = F;
        n.peakF = std::max(n.peakF, F);
        fsum += F;
        const float f = float(F);
        for (int i = 0; i < N; ++i) {
            const float q = n.q[i], v = n.v[i];
            n.q[i] = n.e11[i] * q + n.e12[i] * v + n.gq[i] * f;
            n.v[i] = n.e21[i] * q + n.e22[i] * v + n.gv[i] * f;
        }
        n.vh -= F / n.M * n.hstep;
        n.yh += n.vh * n.hstep;
    }
    n.fNow = fsum / n.os;
    // the bridge's force: T times each string's slope there, (-1)^n n pi / L a partial
    float y = 0, wn = float(n.wB * n.wOut);
    for (int i = 0; i < N; ++i, wn = -wn) y += wn * float(i + 1) * n.q[i];
    // Use the same bridge response before and after hammer separation.
    if(n.nP>=3 && n.kd.profile==GrandProfile)
        y+=float(n.wB*n.wOut)*(3*(n.h3-1)*n.q[2]-2*(n.h2-1)*n.q[1]);
    y += float(n.rB * n.fNow);
    ++n.blowSamples;
    // gone for good: 2.5 ms without a touch after the first (the bass may be struck again within that), or 25 ms
    const int since = n.blowSamples * n.os - n.lastTouch;
    if ((n.lastTouch >= 0 && since > int(0.0025 * n.sr * n.os)) || n.blowSamples > int(0.025 * n.sr)) {
        n.contactMs = n.lastTouch >= 0 ? double(n.lastTouch - n.firstTouch) * n.hstep * 1e3 : 0;
        freeStrings(n);
    }
    return y;
}

void dampNow(Note& n) {
    // (AROUND THE NOTE, docs/PIANO.md 9.9: the felt lands over rampAll chunks, each a share of every mode's damper loss)
    if (!n.damped) {
        { // (THE PEDALS, docs/PIANO.md 9.12: the felt grips a wide swing longer. The swing: the blow's speed over a mf
          // blow's, times how far the strings have fallen since (a mf note a second in has lost about 10 dB: 0.3))
            double now = 0;
            for (int j = 0; j < n.nM; ++j) now += std::fabs(n.zr[j]) + std::fabs(n.zi[j]);
            const double swing = n.vStrike / hammerSpeed(80.0 / 127, n.kd.key, n.kd.profile) * (n.level0 > 0 ? now / n.level0 : 1) / 0.3;
            n.rampAll = n.rampLeft = std::max(1, int(n.rampAll * std::clamp(s88m::pow(std::max(swing, 1e-6), DAMPER_SWING), 0.3, 3.0) + 0.5));
            n.buzz *= float(std::clamp(swing / 2.5, 0.2, 1.0)); // (and the felt clips a narrow swing less: THIRD GRAND's bass key up adds
            // nothing over 4 kHz at its softest, 8 to 14 dB at 4 kHz at its loudest)
        }
        const double share = 1.0 / n.rampAll;
        for (int j = 0; j < n.nM; ++j) n.damp[j] = float(s88m::pow(double(n.damp[j]), share));
        n.damped = true;
    }
    for (int j = 0; j < n.nM; ++j) { n.pr[j] *= n.damp[j]; n.pi[j] *= n.damp[j]; }
    --n.rampLeft;
}

// one sample of the free modes (the chunk's loop below does the same, CHUNK at a time)
float modeSample(Note& n) {
    float a[8] = {};
    for (int j = 0; j < n.nM; j += 8)
        for (int l = 0; l < 8; ++l) {
            const float r = n.zr[j + l] * n.pr[j + l] - n.zi[j + l] * n.pi[j + l], i = n.zr[j + l] * n.pi[j + l] + n.zi[j + l] * n.pr[j + l];
            n.zr[j + l] = r; n.zi[j + l] = i; a[l] += r;
        }
    return ((a[0] + a[1]) + (a[2] + a[3])) + ((a[4] + a[5]) + (a[6] + a[7]));
}
// one sample of the case's knock, driven by kin, in the strings' units (the trim after is common)
float caseSample(Note& n, float kin) {
    float kn = 0;
    for (int j = 0; j < NCASE; ++j) {
        const float yk = n.cG[j] * (kin - n.cX2) + n.cA1[j] * n.cY1[j] + n.cA2[j] * n.cY2[j];
        const float zk = n.cG[j] * (yk - n.cY2[j]) + n.cA1[j] * n.cZ1[j] + n.cA2[j] * n.cZ2[j]; // (the band twice: a band's own level
        n.cY2[j] = n.cY1[j]; n.cY1[j] = kind::snap0(yk);                                        // is split between the stages)
        n.cZ2[j] = n.cZ1[j]; n.cZ1[j] = kind::snap0(zk); kn += zk;
    }
    n.cX2 = n.cX1;
    n.cX1 = kin;
    return kn * n.knockAmt * n.bodyAmt * 12.f;
}

// the next CHUNK samples into out
void render(Note& n, strings::Modal* port) {
    static_assert(CHUNK==16);
    float* out = n.out;
    float kn[CHUNK]; // the case's knock, apart from the strings
    float gin[CHUNK]; // (THE BOARD) x0 F, the hammer's force at the bridge, a sample
    for (int t = 0; t < CHUNK; ++t) out[t] = kn[t] = gin[t] = 0;
    int preIn = 0; // (THE STRING: the touch's samples in this chunk, before the blow)
    if (n.phase == 0) {
        for (int t = 0; t < CHUNK; ++t) {
            if (n.preLeft > 0) { // (THE STRING: the touch, the finger's knock on the key; the strings wait)
                const float kin = n.preLeft == n.preAll ? n.preAmt : 0.f;
                const float y = n.preG * (kin - n.preX2) + n.preA1 * n.preY1 + n.preA2 * n.preY2;
                n.preX2 = n.preX1; n.preX1 = kin; n.preY2 = n.preY1; n.preY1 = kind::snap0(y);
                kn[t] = y;
                --n.preLeft; ++preIn;
                continue;
            }
            out[t] = n.phase == 0 ? blowSample(n) : modeSample(n); // (the strings may come free part way)
            gin[t] = n.fNow > 0 ? float(n.fNow * (n.boardPow != 0 ? s88m::pow(n.fNow / n.forceRef, double(n.boardPow)) : 1.0)) : 0.f; // (THE BOARD: x0 and the level are in the resonators' gain)
            // the case: the hammer's force through the frame (in units of 10 N), and the key bed's thump at the start
            const float kin = n.phase == 0 ? float(n.fNow * 0.1 * s88m::pow(std::max(0.0, double(n.fNow)) / n.forceRef, double(n.knockPow))) + (n.blowSamples == 1 ? n.thump : 0.f) : 0.f;
            kn[t] = caseSample(n, kin);
        }
    } else if (n.phase == 1) {
        // eight modes at a time held in registers through the chunk, each lane's sum apart, the lanes added at the end
        // (the same sums in the same order as modeSample's: the result does not depend on where a chunk starts)
        const int M = n.nM;
        float acc[CHUNK][8] = {};
        for (int j = 0; j < M; j += 8) {
            float zr[8], zi[8], pr[8], pi[8];
            for (int l = 0; l < 8; ++l) { zr[l] = n.zr[j + l]; zi[l] = n.zi[j + l]; pr[l] = n.pr[j + l]; pi[l] = n.pi[j + l]; }
            for (int t = 0; t < CHUNK; ++t)
                for (int l = 0; l < 8; ++l) {
                    const float r = zr[l] * pr[l] - zi[l] * pi[l], i = zr[l] * pi[l] + zi[l] * pr[l];
                    zr[l] = r; zi[l] = i; acc[t][l] += r;
                }
            for (int l = 0; l < 8; ++l) { n.zr[j + l] = zr[l]; n.zi[j + l] = zi[l]; }
        }
        for (int t = 0; t < CHUNK; ++t) { const float* a = acc[t]; out[t] = ((a[0] + a[1]) + (a[2] + a[3])) + ((a[4] + a[5]) + (a[6] + a[7])); }
        // (the case rings on a little after the blow, THE TWO ENDS: then no more; AROUND THE NOTE: the key's return
        // knocks it once, a doublet, and the case rings that out for the same time)
        const bool knock = n.releaseAt >= 0 && !n.knocked && n.relKnock > 0;
        float thump = 0;
        if (knock) {
            n.knocked = true; n.knockLeft = std::max(n.knockLeft, int(KNOCK_RING_S * n.sr));
            // (THE PEDALS, docs/PIANO.md 9.12: the case's bands set to the release's spectrum, RELEASE_DB, less the bands'
            // own widths (an impulse puts energy into a band as its width), and one impulse, at RELEASE_THUMP of the
            // strings' scale whatever the blow's knock table says)
            for (int j = 0; j < NCASE; ++j) {
                float a1, a2, g;
                bandpass(n.sr, KNOCK_HZ[j], KNOCK_Q, a1, a2, g);
                n.cG[j] = g * float(s88m::pow(10.0, (RELEASE_DB[j] - 10 * s88m::log10(KNOCK_HZ[j] / 125)) / 40));
            }
            // (its level against the strings' own at a mf blow, which the output's trim then sets as it sets theirs: the
            // strings' level0 at this blow, back to a mf blow's, the thump growing a little with the blow)
            const double mf = hammerSpeed(80.0 / 127, n.kd.key, n.kd.profile), back = mf / std::max(double(n.vStrike), 1e-3);
            thump = float(n.relKnock * n.level0 * s88m::pow(back, 0.8)) / std::max(n.knockAmt * n.bodyAmt, 1e-4f) * float(2 * n.bodyKnob); // (BODY scales it, not the key's board)
        }
        if (n.knockLeft > 0) {
            for (int t = 0; t < CHUNK; ++t) kn[t] = caseSample(n, t == 0 ? thump : 0.f);
            n.knockLeft -= CHUNK;
        }
        // (AROUND THE NOTE: while the felt settles on a bass string, the part of its swing the felt clips, high-passed)
        if (n.buzz > 0 && n.damped && n.rampLeft > 0) {
            const float bell = float(s88m::sin(PI * (1 - double(n.rampLeft) / n.rampAll)));
            for (int t = 0; t < CHUNK; ++t) {
                const float y = out[t];
                n.buzzEnv = std::max(std::fabs(y), n.buzzEnv * n.buzzEnvFall);
                const float a = n.buzzEnv * (1 - 0.6f * bell), ex = y - kind::clip(y, -a, a);
                const float h1 = n.buzzHp * (n.bh1y + ex - n.bh1x); n.bh1x = ex; n.bh1y = kind::snap0(h1);
                const float h2 = n.buzzHp * (n.bh2y + h1 - n.bh2x); n.bh2x = h1; n.bh2y = kind::snap0(h2);
                out[t] += h2 * n.buzz * bell;
            }
        } else if (n.buzz > 0 && !n.damped) for (int t = 0; t < CHUNK; ++t) n.buzzEnv = std::max(std::fabs(out[t]), n.buzzEnv * n.buzzEnvFall);
    }
    // the board and the radiation, the lid, the trim. The strings' sound is the bridge's force through the radiation's
    // high-pass; the board's low modes ring on it and on the knock; all of it reaches the listener through the board's
    // dense upper modes, three all-passes in a row, which spread the blow over a few ms (a soundboard's bending waves
    // are dispersive) and leave every partial's level as it was (mixed with itself undelayed, a delay would comb it)
    bool quiet = true;
    if (n.bloom > 1e-6f)
        for (int t = preIn; t < CHUNK; ++t) { out[t] *= 1 - n.bloom; n.bloom *= n.bloomMul; } // (THE STRING: from the blow)
    else n.bloom = 0;
    for (int t = 0; t < CHUNK; ++t) {
        const float x = out[t];
        const float hp = n.hpB0 * x + n.hpB1 * n.hpX1 + n.hpB2 * n.hpX2 + n.hpA1 * n.hpY1 + n.hpA2 * n.hpY2;
        n.hpX2 = n.hpX1; n.hpX1 = x; n.hpY2 = n.hpY1; n.hpY1 = kind::snap0(hp);
        const float bx = hp, bx2 = n.bX2; // (THE TWO ENDS: the knock is measured as it reaches the listener, the board's low modes in it already: it no longer drives them) // (THE TWO ENDS: the knock is measured as it reaches the listener, the board's low modes in it already: it no longer drives them)
        n.bX2 = n.bX1; n.bX1 = bx;
        float body = 0;
        for (int j = 0; j < NBODY; ++j) {
            const float yb = n.bG[j] * (bx - bx2) + n.bA1[j] * n.bY1[j] + n.bA2[j] * n.bY2[j];
            n.bY2[j] = n.bY1[j]; n.bY1[j] = kind::snap0(yb); body += yb;
        }
        float bd = 0;
        if (n.boardLeft > 0) { // (THE BOARD: the board's low modes, after the radiation's high-pass)
            const float gx = n.gX1;
            for (int j = 0; j < n.nBoard; ++j) {
                const float yg = n.gC1[j] * n.gY1[j] + n.gC2[j] * n.gY2[j] + n.gB[j] * gx;
                n.gY2[j] = n.gY1[j]; n.gY1[j] = kind::snap0(yg); bd += yg;
            }
            n.gX1 = gin[t];
        }
        // Near the keyboard the direct strike precedes the dispersed lid sound.
        if(port)port->bridgeDrive[t]=hp*n.gainOut;
        n.action[t] = kind::clip((.23f*hp + .67f*kn[t])*n.gainOut,-2.f,2.f);
        const float y0 = hp + body * n.bodyAmt * 0.5f + kn[t] + bd;
        float d = y0;
        for (int j = 0; j < 3; ++j) { // (all-passes: out = -g in + held, held = in + g out)
            float& h = n.ap[n.apOff[j] + n.apAt[j]];
            const float o = h - 0.6f * d;
            h = kind::snap0(d + 0.6f * o);
            if (++n.apAt[j] >= n.apLen[j]) n.apAt[j] = 0;
            d = o;
        }
        const float y = d;
        n.lidY = kind::snap0(n.lidY + n.lidA * (y - n.lidY));
        const float o = (n.lidY + n.lidMix * (y - n.lidY)) * n.gainOut;
        out[t] = std::isfinite(o) ? kind::clip(o, -4, 4) : 0.f;
        if (std::fabs(out[t]) > 1e-7f) quiet = false;
    }
    if (n.boardLeft > 0) n.boardLeft -= CHUNK; // (THE BOARD)
    // the damper; the modes gone quiet leave (a look every 256 samples)
    if (n.phase == 1) {
        if (!n.held && n.releaseAt < 0) n.releaseAt = 0;
        if (n.releaseAt >= 0 && n.rampLeft > 0) { n.sinceRelease += CHUNK; if (n.sinceRelease >= n.landAfter) dampNow(n); } // (AROUND THE NOTE: a chunk of the felt's settling at a time)
        n.prune -= CHUNK;
        if (n.prune <= 0) {
            n.prune = 256;
            const float floor = n.level0 * 1e-5f; // (-100 dB under the start)
            int k = 0;
            for (int j = 0; j < n.nM; ++j) {
                if (std::fabs(n.zr[j]) + std::fabs(n.zi[j]) < floor || !std::isfinite(n.zr[j])) continue;
                n.zr[k] = n.zr[j]; n.zi[k] = n.zi[j]; n.pr[k] = n.pr[j]; n.pi[k] = n.pi[j]; n.damp[k] = n.damp[j];
                ++k;
            }
            for (int j = k; j < n.nM; ++j) { n.zr[j] = n.zi[j] = n.pr[j] = n.pi[j] = 0; }
            n.nM = k;
            if (k == 0 && quiet) n.phase = 2;
        }
    }
    n.at = 0;
    n.nOut = CHUNK;
}

void startGrand3(kind::Mem m, const kind::Ctl& c) {
    startNote(m, c, c.wave == 1, profileOfModel(c.wave));
}
#ifdef PIANO_FIT
void startGrand(kind::Mem m, const kind::Ctl& c) { startNote(m, c, false, 0); }
void startGrand2(kind::Mem m, const kind::Ctl& c) { startNote(m, c, false, 1); }
#endif
// a control block: the key, and the pitch bend. A piano does not bend, but the wheel should do something: every
// string's partials move together (the phasors turned faster or slower, their losses kept); the body does not move.
// During the blow the bend waits for the strings to come free
void block(kind::Mem m, const kind::Ctl& c) {
    Note& n = noteOf(m);
    if (m.st) kind::state<strings::Modal>(m).prepare(c);
    n.held = c.held;
    const double r = std::clamp(c.hz / n.hz0, 0.25, 4.0);
    if (!(std::fabs(r - n.bend) > 1e-7 * r)) return;
    if (n.phase == 1)
        for (int j = 0; j < n.nM; ++j) {
            const double pr = n.pr[j], pi = n.pi[j], a = s88m::atan2(pi, pr) * (r / n.bend), mag = std::sqrt(pr * pr + pi * pi);
            if (std::fabs(a) > 0.9 * PI) { n.zr[j] = n.zi[j] = 0; continue; } // (over 0.45 of the rate: gone, and the prune takes it)
            n.pr[j] = float(mag * s88m::cos(a));
            n.pi[j] = float(mag * s88m::sin(a));
        }
    n.bend = r;
}
// What the board gives back to the strings (kind::bridgeReturn), by what each mode loses at the bridge. The damper's loss
// is not the bridge's: counted, the board pushes a damped string harder than a ringing one, a step every CHUNK. So once
// the felt has begun to land, its share so far is taken out of the poles (worked out once a chunk,
// after render; kept in gq, which only the blow uses: a note fills its operator's memory)
void bridgeOwn(Note& n) {
    const double landed = n.damped ? 2.0 * (n.rampAll - n.rampLeft) : 0;
    for (int j = 0; j < 6; ++j) {
        const double p2 = double(n.pr[j]) * n.pr[j] + double(n.pi[j]) * n.pi[j];
        n.gq[j] = float(std::max(0.0, 1 - p2 * s88m::pow(double(n.damp[j]), -landed)));
    }
}
void bridgeReturn(Note& n, float reaction) {
    if (!n.damped) { kind::bridgeReturn(n, reaction); return; }
    for (int j = 0; j < n.nM && j < 6; ++j) if (n.gq[j] < .1f) n.zr[j] += reaction * n.gq[j] / (float(j + 1));
}
float tick(kind::Mem m, float) {
    Note& n = noteOf(m);
    if (n.phase == 2) return 0;
    if (m.reaction != 0 && n.phase == 1) bridgeReturn(n, m.reaction*10.f);
    if (n.at >= n.nOut) {
        if (m.st && n.phase == 1)
            kind::state<strings::Modal>(m).drive(n,n.nM,CHUNK);
        render(n,static_cast<strings::Modal*>(m.st));
        if (n.damped) bridgeOwn(n);
    }
    if(m.incident && m.st){
        *m.incident=kind::state<strings::Modal>(m).bridgeDrive[n.at];
        if(n.phase==1)bridgeReturn(n,m.returning*3.f);
    }
    return n.out[n.at++];
}
bool done(kind::Mem m) { return noteOf(m).phase == 2; }

} // namespace

float actionTap(float* buf) {
    const Note& n = *reinterpret_cast<Note*>(buf);
    return n.phase==2 || n.at<=0 ? 0.f : n.action[n.at-1];
}

// ---------------------------------------------------------------------------------------------------- Piano.h
// B = exp(-7.281 + 0.0916 (k - 69)) + exp(-12.103 - 0.0829 (k - 69)): a treble branch (short stiff strings) and a
// bass branch (wound strings), least squares in the logarithm to the recorded concert grand's B (docs/PIANO.md 9.1;
// rms 8%: 2.5e-4 at C1, 1.3e-4 at C2, 1.2e-4 at C3, 3.1e-4 at C4, 7.4e-4 at A4, 2.7e-3 at C6, 8.6e-3 at A6). The form
// is Rigaud, David and Daudet's (2013)
double inharmonicity(double key, int profile) {
    const double k = std::clamp(key, 21.0, 108.0) - 69;
    const double* c = profileOf(profile).bc; // (PROFILES: the reference grand's are BC, its numbers as they were)
    const double b = s88m::exp(c[0] + c[1] * k) + s88m::exp(c[2] + c[3] * k);
    if (profile != UprightProfile) return b;
    const double ratio = lin(upright::lengthRatio, key);
    return b / (ratio * ratio);
}

// Each octave tuned beat-free on the partials a tuner listens to: the upper note's m-th on the lower's 2m-th, m
// from 1 in the treble to 6 in the deep bass (m = 600 Hz over the upper note's pitch, 1..6). With the pitch a note's
// first partial, an octave is 2 sqrt((1 + 4 m^2 B_L)(1 + B_U) / ((1 + B_L)(1 + m^2 B_U))); the stretch is that summed
// from A4 out, a quarter semitone at a time (A0 about -34 cents, C8 +33: Railsback's curve)
double stretchCents(double key, double bScale, int profile) {
    const double k = std::clamp(key, 21.0, 108.0);
    auto oct = [&](double L) {
        const double U = L + 12, fu = 440 * s88m::pow(2.0, (U - 69) / 12);
        const double m = std::clamp(std::floor(600 / fu + 0.5), 1.0, 6.0);
        const double bl = inharmonicity(L, profile) * bScale, bu = inharmonicity(U, profile) * bScale;
        return 865.617 * (s88m::log(1 + 4 * m * m * bl) - s88m::log(1 + bl) + s88m::log(1 + bu) - s88m::log(1 + m * m * bu));
    };
    double c = 0;
    const double step = 0.25;
    if (k >= 69) for (double x = 69; x < k; x += step) c += oct(x + std::min(step, k - x) / 2 - 6) / 12 * std::min(step, k - x);
    else for (double x = k; x < 69; x += step) c -= oct(x + std::min(step, 69 - x) / 2 - 6) / 12 * std::min(step, 69 - x);
    return c;
}

double stretchOf(int key, int profile) {
    static const struct Cache { double c[NPROFILES][88]; Cache() { for (int p = 0; p < NPROFILES; ++p) for (int k = 0; k < 88; ++k) c[p][k] = stretchCents(k + 21, 1, p) + lin(profileOf(p).TUNE_EXTRA, k + 21); } } table; // (THE TWO ENDS: with the tuner's own stretch)
    return table.c[std::clamp(profile, 0, NPROFILES - 1)][std::clamp(key, 21, 108) - 21];
}

// the hammer's speed, m/s: through SPEED_PP, SPEED_MF and SPEED_FF at velocities 33, 80 and 112, evenly in the
// logarithm between them and beyond (the fit's pp 0.2 to 0.55 m/s, mf 0.9 to 3, ff 2.6 to 4.7; Askenfelt and
// Jansson: about 0.5 to 5 m/s from piano to fortissimo)
double hammerSpeed(double vel, double key, int profile) {
    const Profile& P = profileOf(profile);
    const double v = std::clamp(vel, 0.0, 1.0) * 127, k = std::clamp(key, 21.0, 108.0);
    const double a = s88m::log(expo(P.SPEED_PP, k)), b = s88m::log(expo(P.SPEED_MF, k)), c = s88m::log(expo(P.SPEED_FF, k));
    const double l = v < 80 ? a + (b - a) * (v - 33) / 47 : b + (c - b) * (v - 80) / 32; // (straight in the log between the marks, on past them)
    return std::clamp(s88m::exp(l), 0.1, 12.0);
}
// ---- AROUND THE NOTE (docs/PIANO.md 9.9): the strings for the track's bank, and the touch
// A partial of a key's unison as the other strings' bank rings it: where the fitted tables put it (B, the stretch) and
// what they make it lose. Alone it loses its own sigma + b3 w^2 and a share of the bridge's loss (a quarter of the
// in-phase mode's S eps: a sympathetic unison is driven in phase, but its mistuning soon turns it into the slow
// modes; the quarter is chosen by ear, not measured); the bridge couples into it at that same quarter (reciprocity:
// what a string gives the bridge it takes from it), so at exact coincidence it answers at couple / loss of the
// partial that drives it. Kept for the 88 keys
StringMode stringMode(int key, int n, int profile) {
    constexpr int NP = 8;
    static const struct Cache {
        StringMode m[NPROFILES][88][NP];
        Cache() {
            for (int p = 0; p < NPROFILES; ++p)
            for (int k = 0; k < 88; ++k) {
                Settings st;
                st.profile = p;
                const Key d = design(k + 21, st);
                const double f1 = 440 * s88m::pow(2.0, (k + 21 - 69) / 12.0);
                for (int i = 0; i < NP; ++i) {
                    const double nn = i + 1, ratio = s88m::pow(2.0, d.cents / 1200) * nn * std::sqrt((1 + d.B * nn * nn) / (1 + d.B));
                    const double w = 2 * PI * f1 * ratio, share = 0.25 * d.strings * d.eps;
                    m[p][k][i] = { ratio, d.sigma + d.b3 * w * w + share, share, d.damper * s88m::pow(nn, -lin(DAMPER_N, k + 21.0)) }; // (THE PEDALS)
                }
            }
        }
    } table;
    return table.m[std::clamp(profile, 0, NPROFILES - 1)][std::clamp(key, 21, 108) - 21][std::clamp(n, 1, NP) - 1];
}
double touchSpeed(double vel, double key, double response, int profile) {
    const Profile& P = profileOf(profile);
    const double fitted = hammerSpeed(vel, key, profile), r = std::clamp((50 - response) / 50, 0.0, 1.0);
    if (r == 0) return fitted;
    const double k = std::clamp(key, 21.0, 108.0), lo = s88m::log(expo(P.SPEED_PP, k)), hi = s88m::log(expo(P.SPEED_FF, k));
    const double even = lo + (hi - lo) * (std::clamp(vel, 0.0, 1.0) * 127 - 1) / 119;
    return std::clamp(s88m::exp((1 - r) * s88m::log(fitted) + r * even), 0.1, 12.0);
}

// ---- OPEN STRINGS (PreparedStrings.h). What startNote and freeStrings work out for a note, for a key that is always there
OpenKey openKey(int key, const Settings& in) {
    OpenKey o {};
    Settings s = in;
    s.profile = GrandProfile;
    o.h2 = o.h3 = 1;
    if (key > 69) {
        const double at = std::min(13., (key - 69) / 3.);
        const int i = std::min(12, int(at));
        const auto offset = [&](int j) { return thirdTreble[i][j] + (at - i) * (thirdTreble[i + 1][j] - thirdTreble[i][j]); };
        s.hammer = std::clamp(s.hammer + offset(0), 0., 1.);
        s.strike = std::clamp(s.strike + offset(1), 0., 1.);
        s.body = std::clamp(s.body + offset(2) * std::min(1., 2 * s.body), 0., 1.);
        s.decay = std::clamp(s.decay + offset(3), 0., 1.);
        o.h2 = s88m::pow(10., offset(4) / 20);
        o.h3 = s88m::pow(10., offset(5) / 20);
    }
    o.key = design(key, s);
    { // (as many strings as a concert grand has: one to A0..E1, two to F1..A1, three above. The bridge takes as much of them as was fitted)
        const int S = key <= OPEN_ONE ? 1 : key <= OPEN_TWO ? 2 : 3;
        o.key.eps *= double(o.key.strings) / S;
        o.key.strings = S;
    }
    const Key d = o.key;
    const int S = d.strings;
    o.f0 = 440 * s88m::pow(2.0, (key - 69) / 12. + d.cents / 1200) / std::sqrt(1 + d.B);
    o.mass = d.T / (4 * d.L * d.L * o.f0 * o.f0) * d.L / 2;
    o.bridge = PI * d.T / d.L;
    double sum = 0;
    for (int j = 0; j < S; ++j) { // (as freeStrings tunes them)
        const double u = hash01(key, 11 + j);
        o.cents[j] = S == 1 ? 0 : S == 2 ? (j ? 0.5 : -0.5) * d.detune * (0.7 + 0.6 * u)
                   : j == 1 ? 0.3 * d.detune * (u - 0.5) : (j ? 0.5 : -0.5) * d.detune * (0.6 + 0.8 * u);
        sum += o.hit[j] = 1 + d.uneven * (2 * hash01(key, 21 + j) - 1);
    }
    for (int j = 0; j < S; ++j) o.hit[j] *= S / sum;
    const Profile& P = profileOf(d.profile);
    o.body = 2 * s.body * d.board;
    for (int j = 0; j < NCASE; ++j) {
        o.knock[j] = s88m::pow(10.0, knockDb(d.key, j) / 20) * d.knock * o.body * 12;
        o.release[j] = s88m::pow(10.0, (RELEASE_DB[j] - 10 * s88m::log10(KNOCK_HZ[j] / 125) + lin(RELEASE_KEY_DB, d.key)) / 20) * RELEASE_THUMP * 2 * s.body;
    }
    o.knockPow = lin(KNOCK_POW, d.key);
    const double vL = hammerSpeed(1.0, d.key, d.profile);
    o.forceRef = s88m::pow(d.K, 1 / (d.p + 1)) * s88m::pow(0.5 * (d.p + 1) * d.Mh * vL * vL, d.p / (d.p + 1));
    double level = lin(P.BOARD_DB, d.key), lo = P.BOARD_DB.t[0].k;
    for (int i = 0; i < P.BOARD_DB.n; ++i) if (P.BOARD_DB.t[i].v > -99) { lo = P.BOARD_DB.t[i].k; break; }
    if (d.key < lo) level += d.key <= BOARD_FADE_LO ? -200 : 40 * s88m::log10(std::max(1e-6, (d.key - BOARD_FADE_LO) / std::max(1e-6, lo - BOARD_FADE_LO)));
    o.board = s88m::pow(10.0, level / 20) * 2 * s.body * d.x0;
    o.boardPow = lin(P.BOARD_POW, d.key);
    o.gain = d.gain * 1.024e-2;
    o.rampMs = lin(DAMPER_RAMP_MS, d.key); o.buzz = d.damper > 0 ? lin(DAMPER_BUZZ, d.key) : 0;
    return o;
}
OpenPartial openPartial(const OpenKey& o, int n) {
    const Key& d = o.key;
    OpenPartial q {};
    const int i = n - 1, S = d.strings, key = int(d.key + 0.5), seed = key * 131 + i;
    const double k = n, wn = 2 * PI * k * o.f0 * std::sqrt(1 + d.B * k * k), et = epsAt(d, wn);
    const Cx eps = d.eps * et * (admittance(wn) - Cx { 0, d.epsX * (d.epsX != 0 ? s88m::pow(k, d.epsXq) : 0.0) });
    q.loss = d.sigma + d.b3 * wn * wn;
    q.epsR = eps.r; q.epsI = eps.i;
    for (int j = 0; j < S; ++j) q.w[j] = wn * s88m::pow(2.0, (o.cents[j] + (S > 1 ? (i ? 1.0 : d.unW) * CONDITION * UN_STRING_CENTS * hashN(key * 7 + j, 200 + i) : 0.0)) / 1200);
    q.force = (i & 1 ? -k : k) * o.bridge * (i == 1 ? o.h2 : i == 2 ? o.h3 : 1.0);
    q.side = 0.5 * d.horiz * (d.horizQ != 0 ? s88m::pow(k, d.horizQ) : 1.0);
    q.sideW = wn * s88m::pow(2.0, (2 * hash01(seed, 5) - 1) * d.hdetune / 1200);
    q.sideLoss = q.loss + d.hloss * S * eps.r;
    if (i < POL_PARTS && d.polShare > 0 && d.polHz > 0) {
        q.side2 = q.side * std::min(0.95, d.polShare * s88m::exp((i ? CONDITION : d.unW) * UN_DEPTH_LN * hashN(seed, 53)));
        q.side2Turn = d.polPhase + (i ? CONDITION * PI * (2 * hash01(seed, 55) - 1) : 0.0);
        q.side2Loss = q.sideLoss * (1 + CONDITION * UN_LOSS * (0.5 + hash01(seed, 59)));
        q.side2W = q.sideW + 2 * PI * d.polHz * (d.polQ != 0 ? s88m::pow(k, d.polQ) : 1.0) * (i ? s88m::exp(CONDITION * UN_PART_LN * hashN(seed, 51)) : 1.0);
    }
    q.damper = d.damper * s88m::pow(k, -lin(DAMPER_N, d.key));
    return q;
}
OpenBoard openBoard() {
    static_assert(NBODY == OPEN_BODY && NCASE == OPEN_CASE && NBOARD == OPEN_BOARD);
    OpenBoard o {};
    const Profile& P = profileOf(GrandProfile);
    for (int j = 0; j < NBODY; ++j) { o.bodyHz[j] = BODY[j].hz; o.bodyQ[j] = BODY[j].q; o.bodyGain[j] = BODY[j].a; }
    for (int j = 0; j < NCASE; ++j) o.caseHz[j] = KNOCK_HZ[j];
    o.caseQ = KNOCK_Q;
    o.modes = std::min(NBOARD, std::min(P.BOARD_MODE_T60.n, P.BOARD_MODE_DB.n));
    for (int j = 0; j < o.modes; ++j) { o.hz[j] = P.BOARD_MODE_T60.t[j].k; o.t60[j] = P.BOARD_MODE_T60.t[j].v; o.level[j] = P.BOARD_MODE_DB.t[j].v > -99 ? s88m::pow(10.0, P.BOARD_MODE_DB.t[j].v / 20) : 0; }
    for (int j = 0; j < 3; ++j) o.spreadMs[j] = AP_MS[j];
    return o;
}

#ifdef PIANO_FIT
// (tools/piano_fit.cpp and piano_probe.cpp build this file themselves with PIANO_FIT: a key's physics set from outside,
// each value used where it is set, NaN for the table's. Not in the engine)
namespace fit {
double feltP = 0, feltF1 = -10;
thread_local Over over;
double ownShare(int key, int profile) { Settings s; s.profile = profile; s.detune = 1; const double t = expo(profileOf(profile).DETUNE, std::clamp(double(key), 21.0, 108.0)); const fit::Over keep = over; over = Over {}; const double v = design(key, s).detune / t; over = keep; return v; } // (THE UNISONS, REFITTED: the key's mistuning over the table's)
} // namespace fit
#endif
// ---- THE PEDALS (docs/PIANO.md 9.12): how far the hammer has left its grooves at a soft pedal's travel, 0..1. The
// grooves are about a string's width (1 mm), the shift about a string's spacing (2 to 3 mm): the felt beside them is
// reached gradually, a smoothstep over the whole travel (so half the travel lies between). UNPACKED_K: the stiffness lost
// there, UNPACKED_MU: the hysteresis added there (s/m), the felt less compacted, more of its
// compression lost (Stulov 1995: softer hammers, larger hereditary loss). Chosen: no recording holds a soft pedal
static double shiftFelt(const Settings& s) { const double u = std::clamp(s.shift, 0.0, 1.0); return u * u * (3 - 2 * u); }
constexpr double UNPACKED_MU = 0.1, UNPACKED_K = 0.65;
Key design(double key, const Settings& s) {
    Key d {};
    const Profile& P = profileOf(s.profile); // (PROFILES)
    d.profile = std::clamp(s.profile, 0, NPROFILES - 1);
    const double k = std::clamp(key, 21.0, 108.0);
    const int kr = int(k + 0.5);
    d.key = k;
    d.strings = kr < 31 ? 1 : kr < 44 ? 2 : 3;
    const double bScale = s88m::pow(4.0, (s.stiff - 0.5) * 2);
    d.B = inharmonicity(k, s.profile) * bScale;
    d.L = expo(LENGTH, k);
    d.T = lin(TENSION, k);
    d.Mh = expo(P.HAMMER_G, k) * 1e-3;
    double p0 = lin(P.FELT_P, k), f1 = lin(P.FELT_F1, k);
#ifdef PIANO_FIT // (tools/piano_probe.cpp's fit, which builds this file itself: the felt set from outside. Not in the engine)
    if (fit::feltP > 0) p0 = fit::feltP;
    if (fit::feltF1 > -9) f1 = fit::feltF1;
#endif
    d.p = p0 + (s.hammer - 0.5) * 0.6;
    // the force at 1 mm, HAMMER scaling it by up to 10^0.6 either way
    d.K = s88m::pow(10.0, f1 + (s.hammer - 0.5) * 1.2) / s88m::pow(1e-3, d.p);
    // (THE PEDALS, docs/PIANO.md 9.12: the shifted hammer meets the strings with felt they have not packed, softer and
    // giving back less of its compression, reached within the first half of the soft pedal's travel)
    const double unpacked = shiftFelt(s);
    d.K *= 1 - UNPACKED_K * unpacked;
    d.mu = lin(P.FELT_MU, k) + UNPACKED_MU * unpacked; // (THE PEDALS)
    d.x0 = std::clamp(lin(P.STRIKE_AT, k) * s88m::exp2((s.strike - 0.5) * 1.18), 0.03, 0.3);
    d.width = expo(WIDTH, k);
    const double loss = s88m::pow(4.0, (0.5 - s.decay) * 2);
    d.sigma = expo(P.SIGMA, k) * loss;
    d.b3 = expo(P.B3, k) * loss;
    d.eps = expo(P.EPS, k) * loss;
    d.epsTilt = lin(P.EPS_TILT, k);
    d.horiz = lin(P.HORIZ, k) * (1 + 0.5 * unpacked); // (THE PEDALS: the shoulder of the hammer meets the strings at a slant)
    d.uneven = lin(P.UNEVEN, k);
    // (THE UNISONS, REFITTED, docs/PIANO.md 9.16) the key's own mistuning: DETUNE where the recording read it, its own
    // scatter about the line between (UN_DETUNE_LN, in full 3 keys or more from a key read), the same every time; CONDITION
    // takes it from a fresh concert tuning (0: DETUNE_FRESH) through this piano as recorded (1) to twice as far (2)
    double own = 1;
    {
        double nearest = 99;
        for (int i = 0; i < P.DETUNE.n; ++i) nearest = std::min(nearest, std::fabs(k - P.DETUNE.t[i].k));
        own = s88m::exp(std::min(1.0, nearest / 3) * UN_DETUNE_LN * hashN(kr, 1));
        const double fresh = expo(P.DETUNE_FRESH, k), measured = expo(P.DETUNE, k) * own;
        d.detune = s.detune * std::max(0.0, fresh + CONDITION * (measured - fresh));
    }
    d.hloss = expo(P.HLOSS, k);
    d.hdetune = expo(P.HDETUNE, k) * std::max(s.detune, 0.25);
    d.damper = kr >= 90 ? 0 : expo(DAMPER_FIT, k); // (THE PEDALS: was DAMPER, the guess)
    d.damperMs = lin(DAMPER_MS, k);
    d.knock = expo(P.KNOCK, k);
    d.epsX = lin(P.EPS_X, k); // (THE BEATS)
    d.radHz = expo(P.RADIATE_HZ, k);
    d.epsXq = lin(P.EPS_XQ, k);
    d.gain = expo(P.GAIN, k) * s88m::pow(10.0, lin(P.LOUD_TOP, k) / 20); // (THE TWO ENDS: the top's level)
    d.bloom = lin(P.BLOOM, k);
    d.bloomMs = expo(P.BLOOM_MS, k);
    d.board = lin(P.BOARD, k);
    d.cents = (stretchCents(k, bScale, s.profile) + lin(P.TUNE_EXTRA, k)) * s.stretch; // (THE TWO ENDS: the tuner's own stretch over the strings')
    d.phantom = expo(P.PHANTOM, k); // (THE TWO ENDS)
    d.esT = expo(P.ES_T, k);
    d.polHz = lin(P.POL_HZ, k); // (THE STRING)
    d.polQ = lin(P.POL_Q, k);
    d.polShare = lin(P.POL_SHARE, k) * lin(P.POL_DEPTH, k); // (THE UNISONS, REFITTED: the grand's own depth)
    d.horizQ = lin(P.HORIZ_Q, k);
    d.polPhase = lin(P.POL_PHASE, k);
    if (s.profile == UprightProfile) {
        d.L *= lin(upright::lengthRatio, k);
        d.gain *= s88m::pow(10., upright::regulation[kr - 21] / 20);
        d.radHz *= upright::cornerScale;
        // First-order loss model. Less moving board mass raises
        // bridge mobility. Assume the same proportional increase
        // in wire loss from the short, more heavily wound scale.
        d.sigma *= upright::modeScale;
        d.eps *= upright::modeScale;
        // More loss in bending keeps the upper partials in the
        // attack. Taper it out as the fundamental itself rises.
        const double middle = std::clamp((84 - k) / 16., 0., 1.);
        d.b3 *= upright::modeScale * (1 + 1.8 * middle);
        d.detune = s.detune;
        // Course spread is in cents here. The two polarisations
        // belong to one wire, irrespective of its neighbours.
        d.hdetune = expo(P.HDETUNE, k);
        // Firmer over-damper felt near the bearing. At .95 of
        // the nominal lever arm a viscous pad works at .95².
        d.damper *= .90;
        // Couple more of the hammer pulse into the wooden rail
        // and shorten the delay before the string speaks.
        d.knock *= 1 + middle;
        d.bloom *= .75;
    }
    { // (THE UNISONS, docs/PIANO.md 9.15) between the keys the recording read, a key's own beat about the tables' trend
        double nearest = 99;
        for (int i = 0; i < P.POL_HZ.n; ++i) nearest = std::min(nearest, std::fabs(k - P.POL_HZ.t[i].k));
        const double w = CONDITION * std::min(1.0, nearest / 3);
        d.unW = w;
        d.polHz *= s88m::exp(w * UN_KEY_LN * hashN(kr, 41));
        d.polPhase += w * PI * (2 * hash01(kr, 43) - 1);
    }
#ifdef PIANO_FIT
    {
        const fit::Over& o = fit::over;
        auto set = [](double& v, double w) { if (w == w) v = w; };
        set(d.Mh, o.Mh); set(d.p, o.p); set(d.mu, o.mu); set(d.x0, o.x0); set(d.sigma, o.sigma); set(d.b3, o.b3);
        set(d.eps, o.eps); set(d.hloss, o.hloss); set(d.epsTilt, o.epsTilt); set(d.hdetune, o.hdetune);
        if (o.detune == o.detune) d.detune = o.detune * own; // (the fit's spread is the table's: the key's own share on top)
        set(d.horiz, o.horiz); set(d.uneven, o.uneven); set(d.knock, o.knock); set(d.epsX, o.epsX); set(d.epsXq, o.epsXq); set(d.radHz, o.radHz); set(d.bloom, o.bloom); set(d.bloomMs, o.bloomMs);
        set(d.board, o.board); set(d.gain, o.gain); set(d.B, o.B); set(d.cents, o.cents);
        set(d.phantom, o.phantom); set(d.esT, o.esT); // (THE TWO ENDS)
        set(d.polHz, o.polHz); set(d.polQ, o.polQ); set(d.polShare, o.polShare); if (o.polDepth == o.polDepth) d.polShare *= o.polDepth / lin(P.POL_DEPTH, k); set(d.horizQ, o.horizQ); set(d.polPhase, o.polPhase); // (THE STRING)
        if (o.F1 == o.F1) d.K = s88m::pow(10.0, o.F1) / s88m::pow(1e-3, d.p);
    }
#endif
    return d;
}

int profileOfModel(int wave) {
    return wave == UprightWave ? UprightProfile : GrandProfile;
}

Probe probe(const float* mem) {
    const Note& n = *reinterpret_cast<const Note*>(mem);
    Probe p;
    p.contactMs = n.contactMs;
    p.contacts = n.contacts;
    p.peakForce = n.peakF;
    p.modesStarted = n.nM0;
    p.modesNow = n.nM;
    p.partials = n.nP;
    return p;
}

#ifdef PIANO_FIT
namespace fit {
int freeModes(const float* mem, FreeMode* out, int max, double& floor, int& nextPrune) {
    const Note& n = *reinterpret_cast<const Note*>(mem);
    if (n.phase != 1) return 0;
    floor = double(n.level0 * 1e-5f);
    nextPrune = n.prune;
    auto pw = [](Cx a, int e) { Cx r { 1, 0 }; for (; e; e >>= 1, a = a * a) if (e & 1) r = r * a; return r; };
    const Cx one { 1, 0 };
    int k = 0;
    for (int j = 0; j < n.nM && k < max; ++j) {
        const Cx p { n.pr[j], n.pi[j] }, u = one / p, u2 = u * u; // (z^-1 at the pole: the response to p^t is H(p) p^t)
        const Cx hp = Cx { n.hpB0 + n.hpB1 * u.r + n.hpB2 * u2.r, n.hpB1 * u.i + n.hpB2 * u2.i } / (one - double(n.hpA1) * u - double(n.hpA2) * u2);
        Cx body {};
        for (int b = 0; b < NBODY; ++b) body = body + (double(n.bG[b]) * (one - u2)) / (one - double(n.bA1[b]) * u - double(n.bA2[b]) * u2);
        Cx h = hp * (one + double(0.5f * n.bodyAmt) * body);
        const double g = double(0.6f);
        for (int a = 0; a < 3; ++a) { const Cx d = pw(u, n.apLen[a]); h = h * ((d - Cx { g, 0 }) / (one - g * d)); }
        const Cx lid = Cx { double(n.lidA), 0 } / (one - double(1 - n.lidA) * u);
        h = double(n.gainOut) * h * (Cx { double(n.lidMix), 0 } + double(1 - n.lidMix) * lid);
        const Cx c = h * Cx { n.zr[j], n.zi[j] };
        out[k++] = { c.r, c.i, n.zr[j], n.zi[j], n.pr[j], n.pi[j] };
    }
    return k;
}
} // namespace fit
#endif
} // namespace piano

namespace kind {
#ifdef PIANO_FIT
const Model GRAND { "GRAND", piano::startGrand, piano::block, piano::tick, false, piano::done };
const Model GRAND_2 { "GRAND 2", piano::startGrand2, piano::block, piano::tick, false, piano::done };
#endif
const Model GRAND_3 { "GRAND 3", piano::startGrand3, piano::block, piano::tick, false, piano::done };
} // namespace kind
} // namespace s88
