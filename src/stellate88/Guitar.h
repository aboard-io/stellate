// GUITAR: plucked strings by physical model, fitted to recordings of real guitars (docs/GUITAR.md). A key is played on
// a string and fret, as a player would (first position, or further up the neck: NECK). The string is its modes: each
// partial n at n f1 sqrt(1 + B n^2) in two polarisations, the one across the top losing its energy to the body fast and
// the one along it slowly (the two-stage decay, and the beat between them), each losing what the string loses inside
// and in the air (sigma = a + b f + c f^2) and what the bridge takes at that frequency (the body's own losses, measured
// across every note: they rise at the body's resonances). The pluck sets each partial: the finger or pick's place on
// the string (the comb: sin(n pi beta) / n at the bridge), its release (a low-pass: flesh is slower than a nail, a nail
// than a pick) and the velocity. The body is the radiation from the bridge to the listener (a response over frequency
// measured from every note's partials) and its own low modes, the air and the top, struck by the pluck (the knock). The
// other open strings ring in sympathy, each driven through the bridge (the driven response of a mode to a decaying
// sinusoid, worked out once). An electric has no body: a magnetic pickup reads the strings' velocity where it sits (a
// second comb) through its own coil's resonance. At note off the finger lands on the string: every mode loses fast, the
// high ones fastest, over a few ms (no click).
//
// Everything a guitar is made of is one Prof (below): the numbers are written by tools/guitar_fit.mjs into
// GuitarTables.h from the recordings' measurements (tools/guitar_measure.mjs), never by hand.
#pragma once

namespace s88 {
namespace guitar {

constexpr int NG = 49;              // the response and loss grids: every sixth of an octave from 50 Hz (to 12.8 kHz)
constexpr double GRID_HZ0 = 50;     // the grid's first point
constexpr double H_HZ0 = 25;       // the response's first point: an octave under the rest's (pass two: an upright's C1 is 33 Hz)
constexpr int KH = 24, NH = 9 * KH + 1; // the response's grid, finer: every 24th of an octave from 25 Hz (to 12.8 kHz)
constexpr int NBODYM = 6;           // the body's low modes the pluck strikes, at most
constexpr int NSTR = 6;             // strings, at most
constexpr int NBURST = 7;           // the pluck's noise: octave bands from 125 Hz (to 8 kHz)
constexpr int NBODY = 96;          // a body given as its modes: the modes, at most
constexpr int NANCH = 6;            // (an instrument with a string a key: the anchors its strings are drawn between)
constexpr int NBUZZ = 6;            // (what a string may touch as it swings: Prof::buzz)
constexpr int NBOX = 12;             // the body's lateness: all-pass resonances, 180 Hz to 5.6 kHz

// one instrument, as fitted (tools/guitar_fit.mjs writes these into GuitarTables.h)
struct Prof {
    const char* name;
    int strings;                    // 6, or 4 (the bass)
    double open[NSTR];              // the open strings' keys
    double scale;                   // the speaking length, m
    int frets;                      // the highest fret
    double B0[NSTR];                // inharmonicity at the open string: B = B0 2^(fret / 6) (B goes as 1 / L^2)
    double la[NSTR], lb[NSTR], lc[NSTR]; // the string's own loss: sigma = la + lb f + lc f^2, 1/s of amplitude
    double w[NSTR];                 // the string's tension against the lowest's: the bridge takes w 2^(fret / 12) G(f) of it (T Re Y / L)
    double gain[NSTR];              // the string's level, dB
    double G[NG];                   // the bridge's loss, 1/s at w 1: the body's conductance by frequency (on the grid)
    double hG;                      // the slow polarisation's share of it
    double H[NH];                   // the response from the bridge's force to the sound, dB (the body's radiation, or the pickup's coil)
    double R[NG];                   // the slow polarisation's level against the fast one's at the pluck, dB, as heard
    double polCents;                // the polarisations' tuning apart, cents (the beat)
    double pluckM;                  // where the string is plucked, m from the bridge
    double fc[3];                   // the pluck's release as a low-pass corner, Hz, at pp, mf and ff
    double lev[3];                  // the level at pp, mf and ff, dB
    int nBody;                      // the body's low modes the pluck strikes
    double bHz[NBODYM], bQ[NBODYM], bDb[NBODYM]; // each one's frequency, Q, and level against the note's, dB
    double pickupM;                 // an electric's pickup, m from the bridge (0: an acoustic, no pickup)
    double pickHz, pickQ;           // the pickup's coil resonance
    double symp;                    // the other strings' coupling, 1 as fitted
    double relLoss;                 // the finger on the string at note off: its loss at 100 Hz, 1/s (rising as sqrt f)
    double relMs;                   // and how long it takes to land, ms
    // the pluck's noise (the finger, nail or pick leaving the string, the string against the frets): a burst of noise in
    // octave bands from 125 Hz, each band's level against the note's (dB, as a sine of that level would be), dying away
    // as exp(-t / burstMs); burstDyn its level at pp, mf and ff against mf's (dB: a harder pluck is noisier). -200: none
    double burstDb[NBURST];
    double burstMs;
    double burstDyn[3];
    double riseK;                   // the release's rise in time: riseK / (2 pi fc) s, a raised cosine (1: the corner's own time)
    // the body as its own modes (0: none, H is the response). Each is the mobility of a damped mode the bridge drives and
    // the ear hears, g s / (s^2 + 2 d s + w^2): H is their sum at each partial, size and phase, and the same modes ring
    // when the string lets go (startNote): the box's knock is not added, it is what the modes do
    int nMode = 0;
    double mHz[NBODY] = {}, mLoss[NBODY] = {}, mG[NBODY] = {}; // frequency, d (1/s), g (1/s, signed)
    int course = 1;                 // the strings struck or plucked together at a key
    double courseCents = 0;         // and how far apart they are tuned, cents from end to end
    double under = 0;               // the box's modes under the note's own pitch answer it less, dB an octave (a short string pulls at a stiffer place)
    double wide = 0;                // the corner goes with the string's own wave speed (2 L f1 over 250 m/s) to this power: a finger has a width
    double blur = 0;                // and it is not a point: the comb's notches no deeper than this (0: 0.02)
    double follow = 0;              // the hand's distance from the bridge as the strings' length over 0.4 m to this power
    double fretLoss[2] = { 0, 0 };  // what a stopped string loses more, 1/s and 1/s a kHz, times how much shorter the fret makes it (its stopped length: 2^(fret/12) - 1)
    double steep = 1;               // how steeply the pluck falls over its corner: (1 + (f / fc)^2)^(-steep / 2). Flesh over 1, a pick 1
    // a flat, curved bridge the string wraps as it swings (a sitar's jawari, a tanpura's): the low partials' swing feeds the
    // high ones, which rise after the pluck and hold while it lasts. feed: the level they are fed to at 1 kHz against the
    // pluck's (0: none), its slope (dB an octave), how fast (1/s), how the level follows the swing (a power), and how much
    // more the top follows it (a power an octave over 1 kHz: the bright band comes down as the swing dies)
    double feed[5] = { 0, 0, 0, 1, 0 };
    double struck = 0;              // 1: a hammer sets the string moving (a dulcimer): each partial's pull on the bridge k times a pluck's, under the hammer's corner
    double glide = 0;               // the string stretched by its own swing: sharp by this at the pluck of an mf note, cents (as its size squared)
    bool every = false;             // every key a string of its own (a harp, a koto): open[] are anchors, all between them drawn
    double len[NANCH] = {};         // (and the strings' lengths there, m)
    // what the string may touch as it swings (OneSided.h, docs/GUITAR.md 10): how far an mf pluck pulls it, mm (0: nothing to
    // touch); what (1 the frets, 2 a board without, 3 a flat bridge, 4 an edge by the nut, 5 the broad top of the fret it is stopped at); how far under the string that is,
    // mm (at the twelfth fret; a bridge at its front edge); how much of it matters (board: a share of the string; bridge and
    // nut: m); what a touch loses, a share of the string's impedance; how soft it is, ms
    double buzz[NBUZZ] = {};
    double octave[NSTR] = {};       // a course's second string, semitones off its first (a tres, a bouzouki: 12 or -12; 0: the same note)
    double gainUp[NSTR] = {};       // dB an octave up the string: a player evens out what the body and the string do not
};

// one key's string: the instrument's string and fret, or drawn between the anchors where every key has its own
struct Course { double L, B, la, lb, lc, w, gain; };
struct Place; // (below: declared by itself, or a file that had met s88::Place first would take that one)
Course courseOf(const Prof& p, const Place& pl, int key);
// the instrument a model plays (0 NYLON, 1 STEEL, 2 ELECTRIC, 3 BASS, 4 PICKED BASS, 5 UPRIGHT)
const Prof& profOf(int model);
// where a key is played: the string and the fret (negative below the lowest string: the string let down)
struct Place { int string; int fret; };
Place placeOf(const Prof& p, int key, double neck);
// a key's partial n as the model tunes it, over the fundamental (stiff: n sqrt((1 + B n^2) / (1 + B)))
double ratioOf(const Prof& p, int key, int n, double neck = 0);
// the grids' frequency at point i
double gridHz(int i);
// Loss per second of an open course, including energy carried off by the bridge.
double openLoss(const Prof& p, const Course& course, double hz);
// where the note in an operator's memory was played (for the tests)
void lastPlace(const float* mem, int& string, int& fret);
// how far a pedal steel's volume pedal is asked down, against as far as it goes (for the tests)
float footAsked(const float* mem);
// a pluck on a string still sounding: the new note takes up what the old one (was; live, or null) and the box were doing
void inherit(float* mem, float* was, float* live);

#ifdef GUITAR_FIT
// (the fit's hold on the tables: tools/guitar_probe.cpp sets a model's instrument for one render)
namespace fit { extern const Prof* over[]; void read(int model, const char* path); }
#endif

} // namespace guitar
} // namespace s88
