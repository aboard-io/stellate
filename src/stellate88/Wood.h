// THE WOODEN BODY of the bowed strings, and the open strings on its bridge (docs/BOWED-STRINGS.md). A violin's plates have a
// mode every few tens of hertz: a harmonic is loud or soft by where it falls among them, and a vibrato carries it across
// them. That is what filters a few hundred hertz wide cannot do. The body belongs to the instrument, so a track has one for
// each bowed operator and all its voices play into it; it goes on ringing after them.
//
// A bank of one-pole resonators in the complex plane, 161 to 494 for the wood and a hundred for four open strings, two ears
// at its output. Its numbers are WoodTables.h's (tools/model_lab/wood.py, from recordings). One way: what the wood does to
// the string is StringBody.h's in the engine, and a joint's in a patch of units (UnitsKind.cpp, the port `bridge`).
// Nothing is allocated after make() and State's own construction.
#pragma once
#include <vector>

namespace s88 {
namespace wood {
constexpr int maxModes = 672, lanes = 8, courses = 4, partials = 25, courseN = 32;
struct Mode { float hz, q, a, side; }; // its pitch, its Q, the height of its peak (its sign is its phase), how far it leans to one ear
struct Table { const Mode* m; int wood, strings; float gain; }; // (gain: as loud as the bare bridge)

// one instrument at one rate: made off the audio thread, read by every track
struct Voicing {
    int n = 0, woodN = 0; // modes in whole lanes: all of them, and the wood's
    alignas(32) float cr[maxModes] = {}, ci[maxModes] = {}, gl[maxModes] = {}, gr[maxModes] = {};
    bool bowed = false;
    float gain = 1, b0 = 0, b1 = 0, a1 = 0, a2 = 0; // above the modes: straight through a high-pass
};
// model: as Kinds.h bowedOf numbers them; the first four fitted (WoodTables.h), the rest worked out (FiddleTables.h)
void make(Voicing& v, int model, double sr);
// any body (a guitar's box, a drum's shell): `wood` modes, then `strings` in 25s for each open string; size 2 is an octave down.
// No memory is taken, so it can be made again while it sounds
void make(Voicing& v, const Mode* m, int wood, const Mode* str, int strings, double sr, double size);
int lowest(int model, const Mode*& m); // a shipped body's modes, and how many

struct State {
    int model = -1, quiet = 0;
    alignas(32) float re[maxModes] = {}, im[maxModes] = {};
    float x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    bool ringing() const { return model >= 0 && quiet > 0; }
    void rest();
    // n samples of x (16 at most) into l and r, added. body: 0 the bare bridge, 1 the instrument, 2 its unevenness twice over;
    // strings: the open strings, 0..1; busy: a bit for each string with a finger or a bow on it, which does not ring openly
    void run(const Voicing& v, const float* x, float* l, float* r, int n, float body, float strings, unsigned busy, double sr);
};
} // namespace wood
} // namespace s88
