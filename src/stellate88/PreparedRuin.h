// WHAT IS WRONG WITH OPEN STRINGS: the damage that PreparedStrings.h can sound. A piano that is whole asks here and gets nothing, and
// is to the last digit what it was. Whose damage it is, and how it comes about, is PianoWear.h's.
//
//   a string    goes out of tune: its partials turn slower. Or it goes, with a bang and a whistle as its tension leaves, and its loose
//               end lashes those beside it, and comes to lie on the next key's
//   a hammer    is bare, or gone; a damper is gone
//   the board   is cracked: its modes lower and shorter, less of the bass, and two edges that touch
// The sums are in PreparedRuin.inl, which PreparedStrings.cpp takes in at its end.
#pragma once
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
    void cracked(Strings& s, float how);
    void snap(Strings& s, int key, int one, float how, uint32_t n);
    // what a string of that key holds: joules; how fast it runs when it parts, cm a second; and what it weighs, grams
    struct Held { float joules, fast, grams, cm, newtons; };
    static Held held(const Strings& s, int key);
    void jolt(Strings& s, float how);                   // the whole of it falls: every damper leaps, and all the strings say so
    // After plate failure each wire has its own moving termination.
    void burst(Strings& s, float how, uint32_t plate, bool broken = true, int first = 0, int end = MANY, float lift = 0);
    void resonate(float* l, float* r, int n);
    void choke(int key);
    void damp(const Strings& s);
    bool fractured = false;
    bool ringing() const { return remaining > 0; }
    void tap(Strings& s, float how);                    // something small and hard against the case

    // ---- asked by the strings. i: a key, from 0
    void provision(Strings& s);
    void reset();
    bool gone(int i, int one) const { return now[i].gone >> one & 1; }
    bool none(int i) const { return left[i] == 0; }
    bool lifted(int i) const { return leap > 0 || !now[i].damper; }
    bool busy(int i) const { for (const Whip& a : whips) if (a.key == i) return true; return false; }
    bool flies(int i, int one) const { for (const Whip& a : whips) if (a.key == i && a.s == one) return true; return false; } // it has just gone
    bool mute(Strings& s, int i, float how);            // a key with nothing to strike or to strike with: the knock alone, and true
    void meets(int i, double* hit, int many, double& K, double& mu, double& kg) const; // the hammer as it is by now, on what is left
    void control(Strings& s);                           // every 16 samples
    float push(float& board) { if (!(bang > 1e-4f)) return 0; const float b = bang; board += b * bangs; bang *= 0.985f; return b; }
    bool loud() const { return bang > 0.05f || leap > 0; } // (something has just gone)
    float crack = 0;
    float buzz(Strings& s, float x);                    // what the edges of a cracked board take off what it says
    void hush() { clap = low[0] = low[1] = 0; }
    void thin(float* o);                                // and split, it carries no bass

private:
    struct Whip { int key = -1, s = 0, t = 0, secs = 0; };                       // a string that has just gone
    void retune(Strings& s, int i);
    void wires(Strings& s, int i);
    void whip(Strings& s, Whip& w);
    void board(Strings& s, float how);
    Worn now[MANY];
    int left[MANY] = {};
    std::vector<float> mem;                             // how far each partial turns in a sample, and what is left of it, as it was built
    float *turn[MANY] = {}, *stay[MANY] = {};
    Whip whips[6];
    float spent = 0;                                    // how many strings have gone by just now: the tenth of a handful is heard as part of it
    float bang = 0, bangs = 0, clap = 0, low[2] = {}, lowK = 0;
    int leap = 0, ticks = 0;
    // Four adjacent courses of the same unison. Keep the hot oscillator
    // vectors together, separate from the slower pitch controls.
    static constexpr int UNISON = 3, MODES = UNISON + 2;
    static int wireOf(int m) { return m < UNISON ? m : 0; }
    static int partialOf(int m) { return m < UNISON ? 0 : m - UNISON + 1; }
    struct Bank {
        float x[4], y[4], c[4], sn[4], buzz[4], gap[4];
        struct Pin { float angle, target, radius, glide, push; int samples, delay; } pin[4];
        int life;
        void stop(int lane) {
            pin[lane] = {};
            x[lane] = y[lane] = c[lane] = sn[lane] = 0;
        }
    } modes[MANY/4][MODES] {}; // three fundamentals and two upper partials of the first wire
    static_assert(MANY % 4 == 0);
    int remaining = 0, untilTurn = 0;
    bool hurt = false;                                  // something about it is no longer whole
};

} // namespace prepared
} // namespace s88
