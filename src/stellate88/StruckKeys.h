// STRUCK: struck and plucked keyboards, bars and bells by physical model (docs/STRUCK.md). One voice for all of them: a
// mallet, hammer or plectrum with a mass and a spring that stiffens; the modes of the thing it meets, each with its own
// pitch, decay and reach; then air (a tube, a board) or a pickup. An instrument is a table of lines over the keyboard
// (Spec), measured and fitted from recordings by tools/fit/struck/fit.py, never edited by hand.
#pragma once
#include "Kinds.h"

namespace s88::struckkeys {

constexpr int NK = 6;      // a line's knots, evenly from the instrument's lowest key to its highest
constexpr int NMODE = 24;  // a bar's modes described one by one
constexpr int NBOARD = 20; // the board's (or the pickup chain's) response, half octaves from 40 Hz
// The lines. X(name, meaning)
#define S88_STRUCK_LINES(X) \
    X(TUNE)    /* cents the key is off equal temperament */ \
    X(LOUD)    /* dB, the key's level */ \
    X(VLO)     /* the blow's speed at velocity 0, against 1 at 127 */ \
    X(TAU)     /* ms, the contact against a rigid wall at full speed */ \
    X(FELT)    /* the exponent of the contact's spring */ \
    X(HYST)    /* its loss */ \
    X(LIGHT)   /* the hammer's mass over a mode's: how far the blow feels the bar move */ \
    X(NDB)     /* the knock's noise, dB against the blow */ \
    X(NHZ)     /* its middle, Hz */ \
    X(NMS)     /* its fall to a thousandth, ms */ \
    X(TDB)     /* the thump's noise: the frame, the case, the key: dB against the blow */ \
    X(THZ)     /* its middle, Hz */ \
    X(TMS)     /* its fall to a thousandth, ms */ \
    X(TUBER)   /* the tube's pitch over the bar's */ \
    X(TUBET)   /* its own 60 dB decay, s */ \
    X(TUBEG)   /* its share of the sound */ \
    X(DAMPT)   /* the 60 dB decay once the damper is down, s */ \
    X(VARY)    /* how unlike its neighbours each key is, dB */ \
    X(OFFSET)  /* the pickup: how far off its middle the tine or reed rests, in widths */ \
    X(REACH)   /* how far a full blow swings it, in widths */ \
    X(COIL)    /* Hz, where the pickup and its wiring fall off */ \
    X(COILQ)   /* the peak there */ \
    X(STIFF)   /* a string: its inharmonicity */ \
    X(LOSS0)   /* a string's loss at every partial, 1/s */ \
    X(LOSS1)   /* and what grows with the frequency (at 1 kHz), 1/s */ \
    X(LOSS2)   /* and with its square (at 1 kHz), 1/s */ \
    X(PLACE)   /* where along the string it is struck or plucked */ \
    X(WIDTH)   /* the width of that contact, over the string's length */ \
    X(TWOR)    /* the second polarisation: its loss over the first's */ \
    X(TWOG)    /* its share */ \
    X(TWOC)    /* cents between the two */ \
    X(OCTAVE)  /* a second choir an octave up: its share */ \
    X(PLUCK)   /* 1: drawn aside and let go (TAU is then how long the edge takes to leave), 0: struck */ \
    X(EAR)     /* a pickup's place along the string, 0: a bridge and a board */ \
    X(FEED)    /* a pan's dent: how its bending, squared, drives its modes: those at the octave and the twelfth swell in */ \
    X(RISE)    /* ms: how long the board or the box takes to fill (its many modes are not heard at once) */ \
    X(FIRM)    /* how firm the hammer is before it is squeezed: the share of its spring that is plain, so the softest blow is not endless */ \
    X(OFFDB)   /* the key let go: a jack falling back past its string, dB against the pluck */

enum Line {
#define X(n) n,
    S88_STRUCK_LINES(X)
#undef X
    NLINE
};
enum Instrument { TINES, REEDS, PLUCKREED, CLAV, HARPSICHORD, STAGE_GRAND, MARIMBA, VIBRAPHONE, XYLOPHONE, GLOCKENSPIEL, CELESTA, CROTALES, CHIMES, MUSIC_BOX, KALIMBA, STEEL_PAN, UPRIGHT, GRAND, NINSTRUMENTS };
enum Shape { BAR, TINE, REED, STRING }; // how the modes are made and how they are heard
struct Spec {
    float shape, lo, hi, modes;     // the shape; the keys its lines run over; the modes described
    float line[NLINE][NK];
    float ratio[NMODE][NK];         // each mode's pitch over the note's
    float t60[NMODE][NK];           // its 60 dB decay, s
    float gain[NMODE][NK];          // its reach, dB (the blow's place and the air together)
    float board[NBOARD];            // dB
};
constexpr int SPEC_FLOATS = int(sizeof(Spec) / sizeof(float));
const Spec& specOf(int model);
// Per-note output controls. The mixer can put tremolo after a matrix
// or a microphone pair, so neither discards the moving side.
struct Output {
    float pan, gain, swing;
    bool ready, defer;
};
Output& output(float* buf);
bool carries(const Op& o);
bool inherit(float* next, const float* ringing);
// Principal free modes of a prepared bar, without starting a mallet.
void freeModes(kind::Mem m, int n, float* cr, float* ci, float* gain);

} // namespace s88::struckkeys
