// WHAT BECOMES OF A PIANO: it plays the paper that is in it (../PianoRoll.h), it wears (../PianoWear.h), and what is thrown at it may stay on
// its keys. The instrument itself, its measures and what a blow sounds like are PreparedPiano.h's, which asks here and is told.
//
// What the paper and blows do to it lasts until the round ends or somebody mends it. A person's own fingers never harm it: a note
// played live is not there again after a jump, and what it broke would be.
#pragma once
#include "World.h"
#include "PianoScale.h"
#include "../PianoRoll.h"
#include "../PianoWear.h"

namespace s88 {
namespace tabletop {

class PianoLife {
    using D = dials::piano;
    static constexpr int LOW = prepared::LOW, KEYS = prepared::KEYS;
public:
    // all of it that moves, for the piano's body
    struct Body { uint32_t seen, blows; int finger; float holds; RollOfPaper roll; Wear wear; }; // (finger: the key that whoever tunes it holds down, from 1, and for how long yet)
    // what a blow met, as the piano's own look says: which part, which key, and how far along. LEG: which, or -1
    enum What { KEY, STRING, PIN, WOOD, IRON, LEG };
    static constexpr float FEET[Wear::LEGS][2] = { { -114, -67.4f }, { -114, 67.4f }, { 99, -26 } }; // (thing.spl has them, and look.js)

    void reset() { fresh = true; for (Came& c : came) c = {}; std::fill_n(pressed, 4, 0u); }
    void begin(World& w, Body& b) { b = {}; b.wear.start(w.me()); b.seen = w.me().wearing; if (w.me().roll.many) b.roll.start(w); fresh = true; }

    // how fast it goes to ruin: once at the dial's middle, four times at its end, never at 0
    static float often(const World& w) { const float v = w.dial(D::WEAR) * 0.02f; return v * v; }

    void step(World& w, Body& b, prepared::Strings& s) {
        const Put& p = w.me();
        if (b.seen != p.wearing) { b.seen = p.wearing; b.wear.start(p); fresh = true; } // (mended, or written down otherwise)
        if (b.finger && (b.holds -= w.dt) <= 0) b.finger = 0;
        const float much = often(w);
        if (const int k = b.wear.popped; k > 0) { // (its bridge gives a jerk, and the table under that feels it: not far, but a latch near by lets go)
            b.wear.popped = 0;
            const PianoLine& q = PIANO_SCALE[k - 1];
            const float c = s88m::cos(p.turn), t = s88m::sin(p.turn);
            w.knockAt(p.x + q.x1 * c - q.y1 * t, p.y + q.x1 * t + q.y1 * c, 0.12f, w.self);
        }
        if (b.wear.falls(w.dt)) lands(w, b, s, much);
        // (the strings hear how worn they are, four keys a step: some milliseconds, and it is the same wherever a take began)
        // (nobody listens on the way to a place in the song: they are told all of it once, when somebody does)
        if (w.silent) fresh = true;
        else for (int i = 0; i < (fresh ? KEYS : 4); ++i) { next = (next + 1) % KEYS; s.ruin.worn(s, LOW + next, b.wear.told(next)); }
        if (!w.silent) fresh = false;
        b.roll.step(w, paper, w.dial(D::PAPER), w.dial(D::CATCHES) > 0,
            [&](int key, float how) {
                if (key < LOW || key >= LOW + KEYS) return;
                const uint32_t bit=1u<<(key&31);
                if (trapped(b,key) || (w.chosen==w.self && (w.down[key>>5]&bit))) return;
                if (!w.silent) s.strike(key, how);
                b.wear.played(key - LOW, how, much, ++b.blows);
            },
            [&](float how) { if (!w.silent) s.ruin.tap(s, how); });
        if (!w.silent) s.ruin.cracked(s, b.wear.crack);
        rested(w, p, b);
    }
    void resume(World& w, const Body& b, prepared::Strings& s) {
        if (!w.me().roll.many || w.inc16 <= 0) return;
        paper.take(w.me().roll, b.roll.at);
        paper.to(b.roll.at);
        for (int key = LOW; key < LOW + KEYS; ++key) if (b.roll.holds(key) && paper.open(key, b.roll.at)) {
            const Hole& h = paper.holes[paper.last[key]];
            s.resume(key, h.how, (b.roll.at - h.at) / (w.inc16 * w.sr));
        }
    }
    bool trapped(const Body& b,int key) const {
        return b.finger==key+1 || (pressed[key>>5] & (1u<<(key&31)));
    }
    // the keys that are down: the player's, the paper's, and those that something lies on
    void down(const Body& b, const uint32_t* played, uint32_t* to) const { for (int i = 0; i < 4; ++i) to[i] = played[i] | b.roll.open[i] | pressed[i]; to[0] &= ~3u; if (b.finger) to[b.finger - 1 >> 5] |= 1u << (b.finger - 1 & 31); }
    float pedal(const Body& b) const { return b.roll.holds(0) ? 1.f : 0.f; }
    // (a grand that hangs on two legs is out of square, and its dampers no longer all come down)
    static float slack(const Body& b) { return 0.10f * b.wear.lean; }
    float soft(const Body& b) const { return b.roll.holds(1) ? 1.f : 0.f; }

    // what a blow does to it. from, to: the keys it covers. heard: nullptr when nobody listens, and it is done all the same
    void struck(World& w, Body& b, prepared::Strings* heard, const Blow& q, What what, int from, int to, float along) {
        const float much = often(w), joules = q.joules();
        const uint32_t n = ++b.blows * 7919u + q.n;
        if (q.with == WRENCH) { if (what == PIN || what == STRING) tightens(b, from, q.string, q.twist, std::min(1.f, much), n, heard); return; }
        w.knockAt(q.at.x, q.at.y, std::min(0.45f, joules / (what == LEG ? 30 : 60)), w.self);
        const int many = std::max(1, to - from + 1);
        const float each = joules / float(many);
        if (what == STRING) for (int k = from; k <= to; ++k) {
            // (what is broad and heavy is stopped by the bars and the rim: the strings get a part of it)
            b.wear.strung(k - LOW, each * 0.7f, q.sharp, much, n + uint32_t(k), heard);
            const float damps = (-81.3f + 3 - PIANO_SCALE[k - LOW].x0) / (PIANO_SCALE[k - LOW].x1 - PIANO_SCALE[k - LOW].x0); // (they lie just beyond the hammers)
            if (each > 0.4f && std::fabs(along - damps) < 0.06f && World::some(n + uint32_t(k) * 13u) < 0.2f * each * much) b.wear.takes(k - LOW, along > damps ? Wear::DAMPER : Wear::HAMMER);
        }
        if (what == KEY) for (int k = from; k <= to; ++k) {
            b.wear.played(k - LOW, std::clamp(0.2f + 0.8f * std::sqrt(each / 0.12f), 0.15f, 1.f), much, n + uint32_t(k));
            if (each > 1.2f && World::some(n + uint32_t(k) * 17u) < 0.35f * each * much) b.wear.takes(k - LOW, Wear::HAMMER);
        }
        if (what == LEG) b.wear.kicked(from, joules, much);
        else if (joules > 1) b.wear.cracks((joules - 1) * 0.0045f * (0.6f + 0.6f * q.sharp) * much * (std::fabs(q.way.z) < 0.45f ? 0.25f : 1.f));
        // (what comes down on it stands on its legs, and most on the nearest: a leg that gets that from above splits after a few)
        if (what != LEG && q.way.z < -0.5f && joules > 25) { const Vec p = w.me().local(q.at); float far; const int i = nearest(b, p, far); if (i >= 0) b.wear.kicked(i, (joules - 25) * 0.06f * std::max(0.f, 1 - far / 110), much); }
        if (joules > 3) b.roll.jolted(std::min(0.6f, 0.012f * joules));
        if (heard && joules > 4) shudder(*heard, joules);
    }
    // how it hangs on the legs it has: every place on it is so much higher or lower, `up + x * its x + y * its y` (piano-life.js draws the same plane)
    struct Hang { float up = 0, x = 0, y = 0; float at(float px, float py) const { return up + x * px + y * py; } };
    static Hang hangs(const Body& b) {
        static constexpr float DROPS[Wear::LEGS] = { 11, 11, 50 }; // (in front the pedals stop it, and behind nothing does before the table)
        const Wear& a = b.wear;
        const bool both = a.leg[0] == 255 && a.leg[1] == 255;
        float y[Wear::LEGS]; bool any = false;
        for (int i = 0; i < Wear::LEGS; ++i) { y[i] = -DROPS[i] * (i < 2 && both ? 0.5f : 1.f) * a.fallen(i); any = any || y[i] != 0; }
        if (!any) return {};
        const float c = (y[1] - y[0]) / (FEET[1][1] - FEET[0][1]), k = (y[2] - y[0] - c * (FEET[2][1] - FEET[0][1])) / (FEET[2][0] - FEET[0][0]);
        return { y[0] - k * FEET[0][0] - c * FEET[0][1], k, c };
    }
    static int nearest(const Body& b, Vec p, float& far) { int best = -1; far = 1e9f; for (int i = 0; i < Wear::LEGS; ++i) if (b.wear.leg[i] != 255) if (const float d = std::hypot(p.x - FEET[i][0], p.y - FEET[i][1]); d < far) { far = d; best = i; } return best; }
    static int leg(Vec p) { int best = -1; float near = 17; for (int i = 0; i < Wear::LEGS; ++i) { const float d = std::hypot(p.x - FEET[i][0], p.y - FEET[i][1]); if (d < near) { near = d; best = i; } } return best; }

    int fell = 0;                                     // a corner has just come down, and 2 is heard: for the thing that has the wood
    // how much of it hangs loose
    static float shaky(const Body& b) { return std::min(1.f, b.wear.crack + 0.5f * b.wear.lean + 0.012f * float(b.wear.broken)); }

    bool quiet(const Body& b) const { return b.wear.down <= 0; }
    // the crack; a bit for each leg that is gone, and how far over it hangs; where its paper is, and how fast it goes; 1 when the end of
    // that is off; how far down the pedal is; how much broke; how far ahead of the song the paper is
    int tell(const Body& b, float* to, float foot) const {
        int gone = 0;
        for (int i = 0; i < Wear::LEGS; ++i) gone |= (b.wear.leg[i] == 255) << i;
        const float v[] = { b.wear.crack, float(gone), b.wear.lean, float(b.roll.at), b.roll.pumps ? b.roll.rate : 0, float(b.roll.loose), foot, float(b.wear.broken), float(b.roll.off) };
        std::copy_n(v, 9, to);
        return 9;
    }
    static constexpr int SAID = 2 * KEYS;             // how worn each key is: Wear::shown of all, then shown2
    static void more(const Body& b, uint8_t* to) { for (int i = 0; i < KEYS; ++i) { to[i] = b.wear.shown(i); to[KEYS + i] = b.wear.shown2(i); } }

private:
    bool fresh = true;                                // the strings have still to be told all of how worn they are
    int next = 0;
    uint32_t pressed[4] = {};
    struct Came { Put::Rest what; float wait = 0; bool on = false; } came[MOST_THROWN]; // what lies there, and in how many seconds it does: each for itself
    Paper paper;                                      // the roll that is in it, as it was read
    void rested(const World& w, const Put& p, const Body& b) {
        std::fill_n(pressed, 4, 0u);
        if (!p.rested && !came[0].on) return;
        Came now[MOST_THROWN];
        const Hang hang = hangs(b);
        for (int i = 0; i < p.rested; ++i) {
            const Put::Rest& q = p.rests[i];
            now[i] = { q, w.flying, true }; // (one that is new is still on its way, for as long as that takes. Another thrown after it is not waited for)
            for (const Came& c : came) if (c.on && c.what.x == q.x && c.what.y == q.y && c.what.z == q.z && c.what.turn == q.turn && c.what.grams == q.grams) { now[i].wait = std::max(0.f, c.wait - w.dt); break; }
            Hold sweep;
            if (now[i].wait <= 0 && !(w.held(SWEEP,sweep) && (int(sweep.to) & (1<<i)))) lies(q, q.z - hang.at(q.x, q.y), pressed);
        }
        std::copy_n(now, MOST_THROWN, came);
    }
    // the keys under what came to rest there. One goes down under about fifty grams
    static void lies(const Put::Rest& q, float z, uint32_t* to) { // z: over the floor, if the piano stood level
        if (z < 71 || z > 82) return;
        const float c = std::fabs(s88m::cos(q.turn)), n = std::fabs(s88m::sin(q.turn)), x = q.a * c + q.b * n, y = q.a * n + q.b * c;
        if (q.x + x < -132 || q.x - x > -120) return;
        int from = KEYS, to_ = -1;
        for (int i = 0; i < KEYS; ++i) if (std::fabs(PIANO_SCALE[i].key - q.y) < y + 0.6f) { from = std::min(from, i); to_ = i; }
        if (to_ < 0 || q.grams / float(to_ - from + 1) < 45) return;
        for (int i = from; i <= to_; ++i) to[(LOW + i) >> 5] |= 1u << ((LOW + i) & 31);
    }
    static void shudder(prepared::Strings& s, float joules) { s.ruin.tap(s, std::min(0.6f, 0.02f * joules)); }
    // a wrench on a pin: its string goes up, and too far. one: which of the key's; -1, or one that is gone: the lowest there is
    static void tightens(Body& b, int key, int one, float twist, float much, uint32_t n, prepared::Strings* heard) {
        const int k = key - LOW;
        if (k < 0 || k >= KEYS) return;
        if (!(much > 0) || !b.wear.left(k)) { if (heard) heard->ruin.tap(*heard, 0.1f); return; }
        Wear::Key& a = b.wear.key[k];
        int low = one >= 0 && one < Wear::strings(key) && !(a.gone >> one & 1) ? one : -1;
        if (low < 0) for (int i = 0; i < Wear::strings(key); ++i) if (!(a.gone >> i & 1) && (low < 0 || a.cents[i] < a.cents[low])) low = i;
        a.cents[low] = int16_t(std::clamp(float(a.cents[low]) + 45 * twist * much, -900.f, 900.f));
        if (a.cents[low] > 180 + 60 * World::some(n)) { b.wear.snap(k, low, World::some(n + 1), n, heard); return; }
        if (heard) { heard->pluck(key, 0.3f, 0.34f); heard->ruin.tap(*heard, 0.05f); }
    }
    // the corner that has no leg any more is on the floor
    void lands(World& w, Body& b, prepared::Strings& s, float much) {
        const uint32_t n = ++b.blows * 7919u;
        fell = w.silent ? 1 : 2;
        if (!w.silent) { s.ruin.jolt(s, 1); s.thump(6); }
        for (uint32_t i = 0; i < 20; ++i) b.wear.strung(int(World::some(n + i * 3u) * KEYS), 0.25f + 0.5f * World::some(n + i * 3u + 1), 0.35f, much, n + i, w.silent ? nullptr : &s);
        b.wear.cracks(0.10f * much);
        b.roll.jolted(1.2f);
        w.knock(1);
    }
};

} // namespace tabletop
} // namespace s88
