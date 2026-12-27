// MORTAR: one effect for a whole kit: drive, punch, crunch, a low tone under the kick, and glue (docs/MORTAR.md).
// Its settings, 0..100 each as the slot keeps them (ui/spl/effects/dynamics/mortar.spl says them in words), in the order that the sound flows.
#pragma once
#include "FxLib.h"
#include <memory>

namespace s88 {
namespace mortar {
enum { KIND, DRIVE, ATTACK, SUSTAIN, CRUNCH, DAMP, UNDER, NOTE, KEY, RING, GLUE, THRESHOLD, OUTPUT, COUNT };
enum { VALVE, TAPE, CLIP, KINDS };

float unset(int q);                 // where a setting starts
bool steps(int q);                  // it is a list or a switch
int late(double sr);                // samples
double shape(int kind, double x);   // one curve, still, its rest taken away: for the tests

// It hears a kick by its falling pitch, in a sound of any level; a few low toms and first bass notes pass for one: one channel, a sample at a time (docs/MORTAR.md, "A kick or a bass")
class Kick {
public:
    void prepare(double sr);
    void reset();
    bool run(double x); // true: that was a kick, and its low end goes through nothing now
    // of the kick just heard
    double level = 0;   // the height of its low end
    double hz = 0;      // its pitch now
    double turn = 0;    // where in its turn it stands, radians
    bool held() const { return let; } // (true once, 0.12 s on: it stayed as loud as it was, so it was no kick)
    // of the low end at any time, when it goes through nothing: its height, its pitch and where in its turn it stands
    bool passed = false;
    double loudNow = 0, hzNow = 0, turnNow = 0;
    double height() const { return e1 * truer; } // (how high it is, held for a moment)
    double still() const { return count / sr; } // (how long it has not gone through nothing, seconds)
    void rest(); // (once a block: what is too small to hear is nothing)
    // (the lab's: what was asked, whatever the answer)
    struct Asked { double jump = 0, snap = 0, busy = 0, full = 0, half[8] = {}, loud[8] = {}; int many = 0; bool yes = false; } last;
    int asked = 0;

private:
    static constexpr int MOST = 8; // halves of a turn
    bool answer(double x);
    double sr = 48000;
    double a1 = 0, a2 = 0, a3 = 0, s1 = 0, s2 = 0, dcA = 0, dc = 0;                             // the low band
    double snapA = 0, sa = 0, sb = 0;                                                           // the band over it
    double e1 = 0, e2 = 0, h1 = 0, h2 = 0, fall1 = 0, up2 = 0, fall2 = 0, fallH = 0, upH2 = 0, fallH2 = 0; // how loud each is, now and lately
    double before = 0, busy = 0, busyK = 0, high = 0, highFall = 0;
    double jump = 0, snap = 0, full = 0, peak = 0, at = 0, half[MOST] = {}, loud[MOST] = {}, since = 0, after = 0, on = 1, tail = 0, count = 0, top = 0, half1 = 0, half2 = 0, was = 0, longest = 0; int many = 0, slid = 0;
    bool asking = false, armed = true, let = false, falling = false, fell = false, rolls = false;
    double turnAt(double pitch, double side, double ago) const;
    double toTrue(double pitch) const; // what its own band takes from a pitch, given back
    double truer = 1, stood = 0;
};
} // namespace mortar
namespace fxl { std::unique_ptr<Fx> makeMortar(); }
} // namespace s88
