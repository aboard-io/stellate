// JOINTS (docs/MODELLER.md 5): any number of ports held together and solved within the sample.
//
// Every Line port says flow = f0 + Y effort. A joint adds an unknown effort (or two), and all of a voice's joints are one
// small set of linear equations, inverted when a line's Y or a joint's setting has moved (a control block at most) and
// multiplied once a sample. What does not follow a straight line, a LAW, is solved last against the line it sees with every
// linear joint closed. Several laws in one set are taken in turn, each seeing (Yij + Yji) of what the ones before it did:
// the powers of all of them then add up to exactly what the lines take in, so the books balance with no iteration.
//
//   HOLD    the two move as one, through a lever or a piston of ratio r (matched to the ports unless set)
//   SPRING  joined by a spring and a damper
//   TURN    a gyrator: the flow of one is the effort of the other. A reed held to a string by HOLD stops the string when it
//           shuts; by TURN it leaves the string free, as the string is free at an antinode, and plays the string's own pitch
//
// Energy: a HOLD part way in is a damper, a SPRING keeps sqrt(k) x (so stiffening it makes nothing), a TURN moves power
// and keeps none. Each is passive whatever its settings do from one block to the next, which is what lets a patch fade a
// joint in and out under a sounding note.
#pragma once
#include "Unit.h"

namespace s88 {
namespace unit {

enum class JointKind : uint8_t { Hold, Spring, Turn };

struct JointSetting {
    float amount = 1;   // 0 apart .. 1 joined
    float ratio = 1;    // times the matched ratio
    float stiff = .5f;  // SPRING: 0..1, from a loose thread to as good as rigid
    float loss = .1f;   // SPRING: 0..1, the damper beside it
};

class Joints {
public:
    static constexpr int maxPorts = 40, maxJoints = 24, maxUnknown = 32;
    struct End { Unit* u = nullptr; int port = 0; };

    void clear() { nP = nJ = nU = nL = 0; dirty = true; }
    int add(JointKind k, End a, End b); // -1: no room, or two laws (neither would have a line to play)
    void rewire(Unit* was, Unit* now);  // the same port of another copy of the unit
    void prepare(double sampleRate) { dt = 1 / sampleRate; for (auto& j : js) { j.y = 0; j.work = 0; j.heat = 0; } dirty = true; }
    void rest() { for (int i = 0; i < nJ; ++i) js[i].y = 0; }
    void set(int joint, const JointSetting& s);
    void touch() { dirty = true; }
    double kept(int joint) const { return js[joint].y; } // a spring's sqrt(k) x, handed on with its ends
    void keep(int joint, double y) { js[joint].y = y; }
    // a sample: the lines read from the units, the laws asked, each line port's effort left in its unit's effort[]
    void solve();
    int count() const { return nJ; }
    double energy() const { double e = 0; for (int i = 0; i < nJ; ++i) e += .5 * js[i].y * js[i].y; return e; }
    double heat() const { double e = 0; for (int i = 0; i < nJ; ++i) e += js[i].heat; return e; }
    double workOf(int joint) const { return js[joint].work; } // into its second end since prepare, J
    double effortAt(int joint) const { return js[joint].lam; }

private:
    struct P { Unit* u; int port; double Y, e; int first; };
    struct J {
        JointKind kind; int a, b, law; // a and b: places in ps (law: the law's place in ls, or -1)
        JointSetting s;
        double r = 1, g = 1, rk = 0, Z = 0, sL = 0, tL = 1; // ratio, turn; sqrt k, Z; the row's two weights
        double y = 0, lam = 0, lam2 = 0, work = 0, heat = 0;
        int row = -1;
        bool on = false;
    };
    struct L { Unit* u; int port, joint, line; double Yc, f, e; };
    void build();
    int place(End e);
    P ps[maxPorts]; J js[maxJoints]; L ls[maxJoints];
    int nP = 0, nJ = 0, nU = 0, nL = 0;
    bool dirty = true;
    double dt = 1.0 / 48000;
    double Yp[maxPorts][maxPorts];           // every port's flow for an effort at every other (one unit's own ports)
    double inv[maxUnknown][maxUnknown];      // the linear joints' unknowns from their right-hand sides
    double rhsF[maxUnknown][maxPorts];       // a row's right-hand side from the ports' free flows
    double eOf[maxPorts][maxUnknown];        // a port's effort from the unknowns
    double lawRow[maxJoints][maxUnknown];    // the unknowns a law's unit effort makes
    double Yll[maxJoints][maxJoints];        // the law ports' flows for each other's efforts, the joints closed
};

} // namespace unit
} // namespace s88
