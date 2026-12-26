// One struck thing: a drum, a cymbal, a tabla (docs/GUITAR.md's method, for skins and bronze). Shared by PHYS's hand
// drums (HandPercussion.cpp) and the acoustic kit (BuiltKind.cpp, 31 to 42). Three parts:
//  the MODES a stroke sets ringing: each a frequency, a loss and a size for each of up to three strokes (the middle, the
//    open skin, the rim), fitted from a recording as a body's modes are. A harder stroke is a shorter blow: the pulse's
//    corner goes up, so the highs grow faster than the lows. A finger is soft: it pushes for some milliseconds (contact),
//    and a mode quicker than that hardly hears it. The attack is then the skin starting to move, and not a tick before it;
//  the TENSION: a skin pushed far is a tighter skin: sharp at the blow by its size squared, falling as it dies;
//  the DENSE part, where the modes lie too close to be told apart (a cymbal's wash, a head's slap, snare wires, seeds,
//    jingles): bands of noise, each with a rise and two falls. Wires rattle with the head: their noise follows its swing.
#pragma once
#include "Kinds.h"

namespace s88::struck {
constexpr int NMODE = 64, NBAND = 16, NSTROKE = 3;
struct Skin {
    const char* name = "";
    double key = 60;                 // the key the modes' frequencies are at (hz over it moves them all)
    int nMode = 0, nStroke = 1;
    double hz[NMODE] = {}, loss[NMODE] = {}, g[NSTROKE][NMODE] = {}; // the loss 1/s; the size at mf, signed
    double dead[NSTROKE] = { 1, 1, 1 }; // a stroke's own damping (a hand left on the skin): every loss times this
    double band[NSTROKE][NBAND] = {};  // dB, 125 Hz up by half octaves; under -150: none
    double rise[NBAND] = {}, fast[NBAND] = {}, slow[NBAND] = {}, slowDb[NBAND] = {}; // ms, 1/s, 1/s, dB under the fast
    double fc[3] = { 800, 1500, 3000 }; // the blow's corner, Hz: pp, mf, ff
    double lev[3] = { -18, 0, 7 };     // dB: pp, mf, ff
    double tilt = 1;                 // the dense part's own growth with the blow, dB an octave from mf to ff
    double glide = 0;                // cents sharp at a mf blow
    double wire = 0;                 // how far the dense part follows the head's swing, 0..1
    double grains = 0;               // loose things (seeds, jingles): how many meet a second at mf (0: one blow)
    double gain = 1;
    double contact = 0;              // ms a hand or a padded beater is on the skin, at a middling HARD (0: gone at once, or already in the recording)
    // a player is not a machine: what differs between two strokes of one name, measured (tools/pluck/tabla.py)
    double ph[NMODE] = {};           // where in its swing each mode starts, radians (0: from rest, a sine)
    double wander = 0;               // how far a blow lands from its PLACE (0..1, one deviation)
    double vary = 0, varyLoss = 0, varyCents = 0; // one deviation of each mode's size (dB), of the whole's losses (dB) and pitch
    double top = 0;                  // Hz, four poles: over it a small drum gives nothing (0: all of it)
    double glideMs = 0;              // the glide's own fall (0: with the sound)
};
struct Play {
    double sr = 48000, tune = 1;     // (tune: the pitch over the recording's)
    float vel = .8f, hard = .5f, place = .5f, press = 0, damp = .5f, noise = .5f, roll = 0, loose = 0; // (loose: dB by which each mode is its own at a blow, thrown with `hit`: Touch.h)
    float spot = 0;                  // how far off the place it was measured at the blow falls, 0..1 of the way to the edge: each shape has as much of it as it moves there
    bool held = true; uint32_t seed = 1, hit = 1;
};
void start(float* mem, const Skin& s, const Play& p, float force = 1); // (mem: kind::memLen floats)
void control(float* mem, const Skin& s, const Play& p);
float tick(float* mem, float push = 0); // (push: on the lowest modes, a chunk later)
bool done(const float* mem);
void choke(float* mem, double loss); // a finger laid on what rings: so many 1/s more on everything, in all, from the next chunk on
constexpr int CHUNK = 16;            // the samples one is worked out at a time, from its start
// another blow on what is ringing: a ridge under a stick, a bell thrown against the next. force: times the stroke's own. from and
// count: these modes alone, and the noise only with the first of them (a shaken thing is many small ones)
void again(float* mem, const Skin& s, const Play& p, float force, int from = 0, int count = NMODE);
constexpr int MOST_FLOATS = 664; // what one never takes more of (the floor under a tap shoe lies between its blows and its room)
int floats();                    // how much of mem one takes: several strike side by side (HandKind.cpp)
// the instruments: PHYS's hand drums from its wave 16, the kit's from id 31, and the rest (StruckTables.h)
const Skin& skinOf(int which);
int skins();
} // namespace s88::struck
