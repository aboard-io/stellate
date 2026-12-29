// A setting turned by hand. It arrives in steps, about twenty a second (the page waits 50 ms between two of them:
// ui/bridge.js, M.commit), and a value that jumps is heard: a click where it is a level, a buzz where it is a filter.
// So the engine takes each step as the place the hand has got to, and goes there in a straight line, over about the
// time since the last. What moves there is the song's own number, so everything that reads it moves with it.
//
// Two parts. Turning has the settings on their way, and puts each of them on by a block. KnobRamp takes an effect's knobs
// through that block: its last value to this one, a few samples at a time.
//
// Only what goes from one end to the other without a step is taken this way. A list, a switch, or a knob that sets how
// late an effect is goes to its new place at once (knobSteps), and so do the time of an echo (it bends on purpose, by a
// glide of its own), the tempo and the swing. A song's own automation, its LFOs and a host's do not come through here:
// they are on time already, and stay so.
#pragma once
#include <cstdint>
#include <string>

namespace s88 {
struct Song;
struct Patch;
struct InsertSlot;

// which setting: a MixField, or TURN_SOUND + a place in the table of a sound's (Turning.cpp). b: the track; c, d as SetMix has
// them, or for a sound: c the pad (-1: the track's own patch), d the operator (-1: none)
constexpr int TURN_SOUND = 1000, TURN_RACK = TURN_SOUND + 200;
struct TurnKey {
    int field = -1, b = 0, c = 0, d = 0;
    bool operator==(const TurnKey& o) const { return field == o.field && b == o.b && c == o.c && d == o.d; }
};
// a sound's setting by its name in the song ("cut"; an operator's, "level"): its field, or -1 when no hand takes it slowly
int soundField(const std::string& name, bool ofOperator);
// where the song has it, or nullptr: it is not there, or goes in steps
float* turnPlace(Song& s, const TurnKey& k);

// it is put there, and what is counted from it moves with it
void turnPut(Song& s, const TurnKey& k, float v);
// Refresh a modulated voice from scalar moves in its current patch.
void followSound(Patch& to, const Patch& from);

// an effect's knob Q (0 the first) goes in steps: a list, a switch, or its own lateness
bool knobSteps(const InsertSlot& s, const Song& song, int q);
bool knobSteps(int insertType, int q);

class Turning {
public:
    // the song has this setting at TO from a hand: from here on it is on its way there. false: it goes at once (put it there)
    bool turn(Song& s, const TurnKey& k, float to, uint64_t now, double sr);
    // the same, where the song has it at its new place already, and it stood at FROM
    void from(Song& s, const TurnKey& k, float was, uint64_t now, double sr);
    bool step(Song& s, int n, uint64_t now, double sr); // a block of N on
    // another copy of the song plays now: what is on its way goes on in it (but NEXT, which from() takes further)
    void follow(Song& s, const TurnKey* next, int nexts);
    void clear() { many = 0; }
    bool still() const { return many == 0; }
private:
    static constexpr int MOST = 64;
    struct Turn { TurnKey k; float now = 0, to = 0, base = 0; int left = 0; uint64_t at = 0; };
    Turn turns[MOST];
    int many = 0;
    Turn* find(const TurnKey& k);
    void start(Song& s, const TurnKey& k, float was, float to, uint64_t now, double sr);
    static void put(Song& s, const Turn& t, float v);
};

// an effect's knobs through a block, from where the last one left them
struct KnobRamp {
    static constexpr int KNOBS = 16, PIECE = 16; // (samples between two of its steps)
    float last[KNOBS] = {}, to[KNOBS] = {};
    bool have = false, moving = false;
    // P is where they go; STEPS, a bit each, those that go at once
    void begin(const float* p, unsigned steps) {
        moving = false;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: the knobs as stored, against the last block's
        for (int q = 0; q < KNOBS; ++q) {
            to[q] = p[q];
            if (!have || (steps >> q & 1)) last[q] = p[q];
            moving = moving || last[q] != p[q];
        }
#pragma clang diagnostic pop
        have = true;
    }
    float at(int q, int done, int n) const { return done >= n ? to[q] : last[q] + (to[q] - last[q]) * (float(done) / float(n)); }
    void end() { for (int q = 0; q < KNOBS; ++q) last[q] = to[q]; }
};
} // namespace s88
