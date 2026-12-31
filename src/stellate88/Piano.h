// PIANO: a grand piano by physical model, no samples (docs/PIANO.md, the theory and the targets). A felt hammer is
// solved against the string's modes while it touches them; the string is a bank of stiff-string modes with
// frequency-dependent loss; a key's one to three unison strings are coupled through the bridge (Weinreich 1977) and
// their vertical and horizontal motions ring as eigenmodes worked out once, when the hammer has gone (the prompt sound
// and the aftersound, and the beating that differs partial to partial); the soundboard is a modal body that also sets
// the bridge's coupling at each partial; the case knocks; the dampers fall on key up, except in the top octave and a
// half; the tuning is stretched from the strings' own inharmonicity (Railsback). The sustain pedal holds the key (the
// engine's), and the track's soundboard (Soundboard.h) rings the other open strings. The sostenuto (CC66) holds the
// keys that were up off their dampers when it went down, and the soft pedal (CC67) shifts the action (THE PEDALS, 9.12).
//
// Everything a key is made of is in one place, the tables at the top of Piano.cpp, as smooth functions of the key
// (knots joined straight, or exponentials) with their units; design() below reads them into a Key.
#pragma once

namespace s88 {
namespace piano {
float actionTap(float* buf);

// What the player sets (the operator's fields; Kinds.cpp PIANO_FIELDS says which field is which). Each 0..1, 0.5 the
// table's value, unless said
struct Settings {
    double hammer = 0.5;  // HAMMER: the felt, soft to hard. K x 10^(+-0.6), p +-0.3
    double strike = 0.5;  // STRIKE: the strike point, x 0.66 (nearer the agraffe) to x 1.5
    double stiff = 0.5;   // STIFF: inharmonicity, B x 1/4 to x 4
    double detune = 1;    // DETUNE: the unisons' mistuning, x this (the operator's 0..100 over 12: 12 is the table)
    double decay = 0.5;   // DECAY: how long the strings ring. Every loss x 4 (0) to x 1/4 (1)
    double body = 0.5;    // BODY: the soundboard's resonances and the case's knock, none (0) to twice (1)
    double lid = 0;       // LID: 0 open, 1 shut (the treble cut a shut lid makes)
    double stretch = 1;   // the Railsback stretch x this (the operator's dens, 0..100 over 50: 50 is the curve; not on the card)
    bool unaCorda = false; // UNA CORDA: the action shifted, the hammer misses one string of two or three
    // ---- THE PEDALS (docs/PIANO.md 9.12): the soft pedal's travel 0..1 (CC67) as the key is struck; UNA CORDA is 1.
    // The hammer leaves its grooves for less packed felt (softer, its compression less given back) within the first
    // half of the travel, and its edge leaves the last string of a unison over the whole of it
    double shift = 0;
    int profile = 0;      // (PROFILES, docs/PIANO.md 9.14) runtime slot 0 is Grand 3. Historical slots exist only in PIANO_FIT
};

// A key as built
struct Key {
    double key;     // the key, 21 (A0) .. 108 (C8); fractional between
    int strings;    // strings a key: 1 below G1 (31), 2 to G2 (43), 3 above
    double B;       // inharmonicity: f_n = n f0 sqrt(1 + B n^2)
    double L;       // speaking length, m
    double T;       // tension a string, N
    double Mh;      // hammer mass, kg
    double p;       // felt exponent: F = K c^p
    double K;       // felt stiffness, N / m^p
    double mu;      // felt hysteresis (Hunt and Crossley: F = K c^p (1 + mu dc/dt)), s/m
    double x0;      // strike point, a fraction of L from the agraffe
    double width;   // the hammer's contact width on the string, m
    double sigma;   // a string's loss, the frequency-independent part (b1), 1/s of amplitude
    double b3;      // and the part that grows with frequency: sigma_n = sigma + b3 w_n^2, s
    double eps;     // the bridge's coupling, a string, 1/s (its real part the energy the board takes: the prompt sound)
    double horiz;   // the horizontal polarisation's share of the blow, 0..1
    double uneven;  // how unevenly the hammer meets the strings of a unison, 0..1
    double detune;  // the unison's spread, cents
    double epsTilt; // the coupling's change with frequency: eps x (f / 500 Hz)^this
    double hloss;   // the horizontal polarisation's share of the bridge's loss (x strings x Re eps)
    double hdetune; // the horizontal polarisation's offset from the vertical, cents (a partial's own sign and share)
    double damper;  // the damper's loss at the fundamental, 1/s (0: no damper, the top octave and a half)
    double damperMs;// how long after key up the felt lands, ms
    double knock;   // the case's knock against the strings, linear
    double board;   // how strongly the bridge here drives the soundboard's low modes, x (1 the board as built)
    double bloom;   // how much of the strings' sound the board holds back at the blow, 0..1, rising away
    double bloomMs; // its time constant, ms
    double gain;    // the output's trim, linear
    double cents;   // stretch: cents from equal temperament at A440
    // (THE TWO ENDS, docs/PIANO.md 9.10)
    double phantom; // the share of the longitudinal force the bridge passes on: the phantom partials' level
    double esT;     // the string's E S / T: its first longitudinal mode at f0 sqrt(esT)
    // (THE BEATS, docs/PIANO.md 9.11)
    double epsX;    // the bridge's reactance at partial 1, a share of eps: the unison's modes split by about 2 eps X
    double epsXq;   // how it goes with the partial: X_n = epsX n^this (-1 a mass-like bridge)
    double radHz;   // the radiation's high-pass, Hz
    // (THE STRING, docs/PIANO.md 9.12)
    double polHz;   // the polarisations' split at partial 1, Hz: the aftersound's beat
    double polQ;    // how it goes with the partial: polHz x n^this
    double polShare;// the weaker eigen-polarisation's level against the stronger, as the board hears it
    double horizQ;  // the aftersound's level by partial: horiz x n^this
    double polPhase;// the eigen-polarisations' phase against each other as the hammer leaves, radians
    double unW;     // (THE UNISONS, docs/PIANO.md 9.15) how far the key is from one the recording read, 0..1 (x CONDITION): its share of the scatter
    int profile;    // (PROFILES) the tables it was built from
};

// the tables (key: 21..108)
// (PROFILES, docs/PIANO.md 9.14: wave 1 retains the saved soft grand)
double inharmonicity(double key, int profile = 0);                // B, fitted to the repo's recordings (docs/PIANO.md 3.1)
double stretchCents(double key, double bScale, int profile = 0);  // the stretch a tuner would set from B (Railsback 1938)
double hammerSpeed(double vel, double key, int profile = 0);      // the hammer's speed, m/s, from a velocity 0..1 at a key
double stretchOf(int key, int profile = 0);                       // stretchCents at the table's B, kept for the 88 keys (the track's board)
constexpr int UprightWave = 2;
int profileOfModel(int wave);                                     // the profile the kind's MODEL row plays
Key design(double key, const Settings& s);

// what the last note's hammer did (for the tests): contact in ms (first touch to last parting), the number of
// separate contacts, the peak force in newtons, the modes it started and the modes sounding now
struct Probe { double contactMs = 0; int contacts = 0; double peakForce = 0; int modesStarted = 0, modesNow = 0, partials = 0; };
Probe probe(const float* mem);

// ---- AROUND THE NOTE (docs/PIANO.md 9.9): what the track's PianoField.h needs of the strings, and the touch
// a key's string partial n as the other strings' bank rings it: its frequency over the key's equal-tempered pitch
// (stretched, stiff: the table's B and the tuner's stretch), its loss alone (1/s of amplitude: sigma + b3 w^2 and the
// aftersound's share of the bridge), what the bridge couples into it (1/s), and the damper's loss on it (0: no damper)
struct StringMode { double ratio, loss, couple, damper; };
StringMode stringMode(int key, int n, int profile = 0);
// the touch: the hammer's speed (m/s) at a velocity (0..1) and key through the operator's VEL. 50 and up: hammerSpeed,
// as fitted (the recording's pp at 33, mf at 80, ff at 112: 25 dB, the last 13 of them in the top 32 velocities). 0:
// even, the logarithm of the speed straight from the fitted pp at velocity 1 to the fitted ff at 120, so the whole
// range is there and every velocity step moves the level alike. Between, a blend
double touchSpeed(double vel, double key, double response, int profile = 0);

// ---- OPEN STRINGS: a key taken apart, for a model that keeps every string moving by itself and lets things touch it
// (PreparedStrings.h). The same tables and the same key as the grand's own voice: each string's partials, the bridge
// between them, the two sideways motions, the damper, and what the blow does to the case and the board
struct OpenKey {
    Key key;
    double f0, mass;          // Hz before stiffness; a partial's mass on one string, kg
    double bridge;            // pi T / L: a partial's force on the bridge a metre, over its number
    double h2, h3;            // the bridge's own way with partials 2 and 3
    double cents[3], hit[3];  // each string's pitch off the key's, and how hard the hammer meets it (they add up to the strings)
    double knock[9], release[9], knockPow, forceRef, board, boardPow; // the case by band, linear, at a blow and at a key let go; the board's share of the hammer's newtons
    double body, gain;        // the board's lift under the strings, and the output's trim
    double rampMs, buzz;      // how long the damper's felt takes to settle after a mf note, and how loud the string is against it until then
};
struct OpenPartial {
    double w[3], loss;        // each string's, radians a second, and what a string alone loses, 1/s
    double epsR, epsI;        // the bridge between the unison's strings, 1/s
    double force;             // newtons on the bridge a metre, with its sign
    double side, sideW, sideLoss, side2, side2W, side2Loss, side2Turn; // the two sideways motions: level, radians a second, loss, the second's turn
    double damper;            // the damper's loss, 1/s
};
OpenKey openKey(int key, const Settings& s);
OpenPartial openPartial(const OpenKey& k, int n); // n from 1
// the board and the case themselves, the same for every key
constexpr int OPEN_ONE = 28, OPEN_TWO = 33; // up to these keys one string, two: 243 of them in all, as in a concert grand
constexpr int OPEN_BODY = 12, OPEN_CASE = 9, OPEN_BOARD = 12, OPEN_SPREAD = 3;
struct OpenBoard {
    double bodyHz[OPEN_BODY], bodyQ[OPEN_BODY], bodyGain[OPEN_BODY];
    double caseHz[OPEN_CASE], caseQ;
    int modes; double hz[OPEN_BOARD], t60[OPEN_BOARD], level[OPEN_BOARD]; // (the level linear)
    double spreadMs[OPEN_SPREAD];
};
OpenBoard openBoard();

#ifdef PIANO_FIT
} // namespace piano
} // namespace s88
#include <cmath>
namespace s88 {
namespace piano {
// (the fit's hold on design() and the blow: tools/piano_fit.cpp. NaN: the table's value)
namespace fit {
struct Over {
    double Mh = NAN, F1 = NAN, p = NAN, mu = NAN, x0 = NAN, sigma = NAN, b3 = NAN, eps = NAN, detune = NAN, horiz = NAN,
           uneven = NAN, hloss = NAN, hdetune = NAN, epsTilt = NAN, bloom = NAN, bloomMs = NAN, knock = NAN, board = NAN, gain = NAN, B = NAN, cents = NAN, speed = NAN;
    double phantom = NAN, esT = NAN; // (THE TWO ENDS)
    double epsX = NAN, epsXq = NAN, radHz = NAN; // (THE BEATS)
    double polHz = NAN, polQ = NAN, polShare = NAN, horizQ = NAN, polPhase = NAN; // (THE STRING)
    double boardDb = NAN, boardPow = NAN, polDepth = NAN; // (THE BOARD: the board bank's level at the key, dB; PIANO_BOARD_MODES=hz:t60:db,... sets its modes. polDepth: POL_DEPTH at every key)
};
extern thread_local Over over; // (one a thread: the fit scores a generation's candidates in parallel)
extern double feltP, feltF1;
double ownShare(int key, int profile = 0); // (the key's own mistuning over DETUNE's at it: THE UNISONS, REFITTED)
// the free note, mode by mode, for the fit's long ring (tools/piano_fit.cpp): sample k after the last one rendered is
// the sum of Re(c p^k), c the mode's z times the board's, the lid's and the trim's response at p (all linear once the
// hammer has gone, their own ringing long over by then). z and p as the voice holds them; floor and nextPrune say
// when the voice drops a mode (its |Re z| + |Im z| under floor at a look, the next look nextPrune samples on, then
// every 256). The count, 0 during the blow or once done
struct FreeMode { double cr, ci, zr, zi, pr, pi; };
int freeModes(const float* mem, FreeMode* out, int max, double& floor, int& nextPrune);
} // namespace fit
#endif

} // namespace piano
} // namespace s88
