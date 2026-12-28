// WHAT IS WRONG WITH OPEN STRINGS: the damage that PreparedStrings.h can sound. A piano that is whole asks here and gets nothing, and
// is to the last digit what it was. Whose damage it is, and how it comes about, is PianoWear.h's.
//
//   a string    goes out of tune: its partials turn slower. Or it goes, as its tension unloads into the bridge, and its loose
//               end lashes those beside it, and comes to lie on the next key's
//   a hammer    is bare, or gone; a damper is gone
//   the board   is cracked: its modes lower and shorter, less of the bass, and two edges that touch
// The sums are in PreparedRuin.inl, which PreparedStrings.cpp takes in at its end.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace s88 {
namespace prepared {

class Strings;

struct Worn {
    float cents[3] = {};           // how far each string has gone out of tune
    uint8_t gone = 0;              // a bit for each that is not there
    float bare = 0;                // how much felt its hammer has lost
    bool damper = true, hammer = true;
    int8_t over = 0;               // on which side the loose end of a snapped one lies: on the next key's strings, -1 or 1, or on none
    float at = 0.5f;               // and how far along
    bool operator==(const Worn& o) const { return cents[0] == o.cents[0] && cents[1] == o.cents[1] && cents[2] == o.cents[2] && gone == o.gone && bare == o.bare && damper == o.damper && hammer == o.hammer && over == o.over && at == o.at; }
};

class Ruin {
public:
    static constexpr int MANY = 88, WIRES = 8;  // keys (PreparedStrings.h's KEYS, which it checks), and loose ends that lie on others
    // ---- told by the thing that has the strings
    void worn(Strings& s, int key, const Worn& w);      // (it does its sums only when something is another than it was)
    void cracked(Strings& s, float how, int when = 0);
    void snap(Strings& s, int key, int one, uint32_t n, float preCents, float breakAt, int when, const Worn& after);
    // what a string of that key holds: joules; how fast it runs when it parts, cm a second; and what it weighs, grams
    struct Held { float joules, fast, grams, cm, bending; };
    static Held held(const Strings& s, int key);
    void jolt(Strings& s, float how, float seconds = 0);                   // the whole of it falls: every damper leaps, and all the strings say so
    void tap(Strings& s, float how, int when = 0, int pluck = -1);                    // something small and hard against the case

    // ---- asked by the strings. i: a key, from 0
    void provision(Strings& s);
    void reset();
    bool gone(int i, int one) const { return now[i].gone >> one & 1; }
    int remaining(int i) const { return left[i]; }
    bool none(int i) const { return left[i] == 0; }
    bool airborne() const { return leap > 0; }
    bool lifted(int i) const { return leap > 0 || !now[i].damper; }
    bool busy(int i) const { for (const Whip& a : whips) if (a.key == i) return true; return false; }
    bool flies(int i, int one) const {
        // At release the old modes run until the wave reaches the bridge.
        for (const Whip& a : whips) if (a.key == i && a.s == one) return true;
        return false;
    }
    bool mute(Strings& s, int i, float how);            // a key with nothing to strike or to strike with: the knock alone, and true
    void meets(int i, double* hit, int many, double& K, double& mu, double& kg) const; // the hammer as it is by now, on what is left
    void control(Strings& s);                           // every 16 samples
    float push(Strings& s, float& board);
    float fragments = 0; // transverse shear at the two bearings, through the bridge pickup
    void ringPlate(float amount) { plateImpulse += std::max(0.f, amount); }
    float consumePlate() { const float v = plateImpulse; plateImpulse = 0; return v; }
    // The solver records damage for the next physics step immediately.
    // Apply that change to the sounding model only at the contact sample.
    int fireDue(Strings& s, int into);
    bool waiting() const { return count != 0; }
    bool loud() const { return bang > 0.05f || leap > 0 || plateImpulse > 0.05f || fragActive || waiting(); } // (something has just gone)
    float crack = 0;
    float buzz(Strings& s, float x);                    // what the edges of a cracked board take off what it says
    void thin(float* o);                                // and split, it carries no bass

private:
    static constexpr int FRAG_MODES = 12; // 6 clamped-free cantilever flexural modes per fragment (pin end + bridge end)
    struct Whip {
        int key = -1, s = 0;
        float release = 0, bridgeWait = 0, bridgeStep = 0, boardScale = 0; // bridge unloading arrival at L2/cL
        float re[FRAG_MODES] = {}, im[FRAG_MODES] = {}, c[FRAG_MODES] = {}, sn[FRAG_MODES] = {};
    };
    static constexpr int TAP = -1, CRACK = -2;
    struct Pending {
        int at, key, one; // wire index, TAP or CRACK
        float preCents = 0, breakAt = 0, amount = 0;
        uint32_t n = 0;
        Worn after {};
    };
    void schedule(const Pending& p);
    void retune(Strings& s, int i);
    void wires(Strings& s, int i);
    void fireSnap(Strings& s, const Pending& ps);
    void board(Strings& s, float how);
    Worn now[MANY];
    int left[MANY] = {};
    std::vector<float> mem;                             // how far each partial turns in a sample, and what is left of it, as it was built
    float *turn[MANY] = {}, *baseR[MANY] = {}, *baseI[MANY] = {};
    Whip whips[6];
    Pending pending[3 * MANY + 2 * 96]; // every wire plus tap and crack per body
    int count = 0;
    bool fragActive = false;
    float bang = 0, bangs = 0, bangFall = 0.96f, clap = 0, low[2] = {}, lowK = 0;
    float plateImpulse = 0;                             // axial tension step delivered to the cast-iron plate
    int leap = 0, ticks = 0;
    bool hurt = false;                                  // something about it is no longer whole
};

} // namespace prepared
} // namespace s88
