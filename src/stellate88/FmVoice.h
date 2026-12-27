// FM6 and FM4 (docs/STELLATE88.md section 70): a whole FM voice in one operator slot. An operator of either kind
// carries its voice as the numbers of a single-voice file, in that file's order (Op::fm, the song's "fm"), so a bank
// comes in and goes out byte for byte (ui/os/core/fm.js reads and writes the files; the engine only plays the numbers).
//
// FM6: six sine operators, 32 algorithms with a feedback loop, the early-80s way. 155 numbers: six operators of 21
//   (operator 6 first), then the pitch envelope, the algorithm, the LFO, the transpose and ten characters of name.
// FM4: four operators of eight waveforms, 8 algorithms, the late-80s rack module's way. 93 numbers of the voice
//   (operators in the order 4, 2, 3, 1, 13 each, then the voice's own), then 23 more (the fixed frequencies, the
//   fine ratios, the waveforms, the EG shifts, the reverb rate).
#pragma once
#include "Kinds.h"
#include "Maths.h"
#include <cstdint>

namespace s88 {
namespace fmv {

// ---- FM6's numbers
constexpr int OPS6 = 6, OPLEN6 = 21, LEN6 = 155;
// an operator's, from its block's start (block of operator n, 1..6: (6 - n) * 21)
enum { R1, R2, R3, R4, L1, L2, L3, L4, BP, LD, RD, LC, RC, RS, AMS, KVS, OL, MODE, FC, FF, DET };
// the voice's
enum { PR1 = 126, PL1 = 130, ALG = 134, FB = 135, OKS = 136, LFS = 137, LFD = 138, PMD = 139, AMD = 140, LKS = 141, LFW = 142,
       PMS = 143, TRNSP = 144, NAME6 = 145 };
// each number's largest value (its smallest is 0)
extern const uint8_t MAX6[LEN6];

// ---- FM4's numbers
constexpr int OPS4 = 4, OPLEN4 = 13, VLEN4 = 93, XLEN4 = 23, LEN4 = VLEN4 + XLEN4;
// an operator's in the voice (block b of the order 4, 2, 3, 1: b * 13)
enum { AR, D1R, D2R, RR4, D1L, LS, RS4, EBS, AME, KVS4, OUT, CRS, DET4 };
// the voice's
enum { ALG4 = 52, FBL = 53, LFS4 = 54, LFD4 = 55, PMD4 = 56, AMD4 = 57, SY = 58, LFW4 = 59, PMS4 = 60, AMS4 = 61, TRPS = 62,
       MONO = 63, PBR = 64, PMODE = 65, PTIME = 66, FCVOL = 67, SUS = 68, PORT = 69, CHO = 70, MWP = 71, MWA = 72, BCP = 73,
       BCA = 74, BCPB = 75, BCEB = 76, NAME4 = 77, PEG4 = 87 };
// the additional numbers, from VLEN4: an operator's five (block b: b * 5), then three
enum { FIX, FIXRG, FINE4, OSW, SHFT };
enum { REV = VLEN4 + 20, FCP = VLEN4 + 21, FCA = VLEN4 + 22 };
extern const uint8_t MAX4[LEN4];
// the data's order of the operators: block b holds operator ORDER4[b] (1..4)
constexpr int ORDER4[4] = { 4, 2, 3, 1 };
inline int block4(int op) { return op == 4 ? 0 : op == 2 ? 1 : op == 3 ? 2 : 3; } // operator 1..4 -> its block

// ---- the algorithms, as who modulates whom: mods[a][i] the operators (bit j: operator j + 1) heard in operator i + 1's
// phase, out the carriers, fbFrom the operator whose last two outputs are fed back into fbTo's phase (the same
// operator but in FM6's algorithms 4 and 6, where operator 4 or 5 feeds back into 6: a loop of three or two)
struct Alg { uint8_t mods[6]; uint8_t out; int8_t fbFrom, fbTo; };
extern const Alg ALGS6[32];
extern const Alg ALGS4[8];

// what a voice of FM6 is told beside its 155 numbers (UnitSextant.cpp), all of it nothing at nothing: an algorithm of
// one's own, where any operator may bend any other (one that is not numbered above it is heard a sample late, so a ring
// of them can sing), and what the cords bring
struct Moves {
    const Alg* alg = nullptr;   // null: the voice's own number, 1 to 32
    bool smooth = false;        // a smooth sine and no converter
    float bright = 0;           // on every modulator's output level, in its 0..99
    float time = 0;             // on every rate, in its 0..99: longer above nothing
    float feed = 0;             // on the feedback, in its 0..7
    float stretch = 0;          // on every modulator's pitch, in octaves (one that is fixed stays)
    float wheel = 0;            // the LFO's vibrato, in octaves either way, whatever the voice has of its own
    float* taps = nullptr;      // six: what each operator gives, operator 1 first
};

// the INIT voices: one sine at the note, the rest silent (a new FM6 or FM4 operator's)
extern const uint8_t INIT6[LEN6];
extern const uint8_t INIT4[LEN4];

// ---- the six-operator chip's tables (as measured on the original; the engine and tests/s88fm.cpp both read them)
// an envelope's rate, its key scaling added, as the level's step a sample at 44.1 kHz (Q24 log2 units)
int egQrate(int rate, int scaling);
long long egInc(int qrate);
// an output level 0..99 as the envelope's 0..127 (its low end quantised, then one step a level)
int scaleOut(int level);
// keyboard level scaling: what a key adds to an operator's 0..127 level (BP, depths, curves 0 -LIN 1 -EXP 2 +EXP 3 +LIN)
int scaleLevel(int note, int bp, int ld, int rd, int lc, int rc);
// keyboard rate scaling: what a key adds to its rates (RS 0..7)
int scaleRate(int note, int rs);
// velocity (0..127) on its sensitivity (KVS 0..7): the level's change in 1/256 octaves (Q24 >> 16)
int scaleVel(int vel, int kvs);
// an envelope's level 0..99 at an operator's output level (0..127 scaled, velocity in), in Q24 log2 units
long long egTarget(int level, int outlevel);
// the pitch envelope: a level 0..99 in octaves (-4 .. +4, 50 none); a rate 0..99 in octaves a second at 44.1 kHz's clock
double pegLevel(int level);
double pegRate(int rate);
// the LFO: its speed 0..99 in hertz; its delay's two stages (a wait, then a fade in) in their steps a second
double lfoHz(int speed);
void lfoDelay(int delay, double& wait, double& fade);
// the instrument's one LFO (Kinds.h kind::Lfo) at the sample clock `now`: its speed set, and a voice's view of it
// written where its own would be: the phase in the cycle, S&H's value, the delay's place (0..1 waiting, 1..2 fading in)
void sharedLfo(kind::Lfo& L, uint64_t now, double sr, int speed, int delay, double& ph, float& sh, double& dly);
// pitch mod sensitivity 0..7 and amp mod sensitivity 0..3 as a share of the depth
extern const double PMS_TAB[8];
extern const double AMS_TAB[4];
// an operator's frequency: in ratio mode its ratio to the key (coarse 0 is 0.5, fine a percent); fixed, in hertz.
// detune 0..14 (7 none) moves it by a few cents, more at the bottom of the keyboard
double opRatio(int coarse, int fine);
double opFixedHz(int coarse, int fine);
double detuneOct(int detune, double keyHz);

// ---- a sine a cycle long, read anywhere in cycles (the table's 4096 points between, straight lines)
constexpr int SINN = 4096;
extern const float* const SIN; // SINN + 1 points
inline float sinCycle(double x) {
    double f = x - double((long long)x);
    if (f < 0) f += 1;
    if (f >= 1) f = 0; // (a hair below nothing, and 1, is 1)
    const double p = f * SINN;
    const int i = int(p);
    return SIN[i] + (SIN[i + 1] - SIN[i]) * float(p - i);
}
// the same without the lines between (the chip's own steps, VINTAGE)
inline float sinStep(double x) {
    double f = x - double((long long)x);
    if (f < 0) f += 1;
    return SIN[int(f * SINN) & (SINN - 1)];
}

// an operator's gain from where it is to g over n samples: by a steady ratio (the envelopes move in decibels, so a
// ramp of ratios is theirs exactly), or by steps when either end is silence; n 0 jumps there
inline void ramp(float& now, float& step, float& mul, double g, int n) {
    if (n <= 0) { now = float(g); step = 0; mul = 1; return; }
    if (now > 1e-7f && g > 1e-7) { mul = float(s88m::exp2(s88m::log2(g / double(now)) / n)); step = 0; }
    else { mul = 1; step = float((g - double(now)) / n); }
}

// ---- the four-operator module's
extern const double RATIOS4[64];
double ratio4(int crs, int fine);
double fixed4(int crs, int fine, int range);

} // namespace fmv
} // namespace s88
