// WHAT BECOMES OF A PIANO: it plays the paper that is in it (../PianoRoll.h), it wears (../PianoWear.h), and what is thrown at it may stay on
// its keys. The instrument itself, its measures and what a blow sounds like are PreparedPiano.h's, which asks here and is told.
//
// What the paper and blows do to it lasts until the round ends or somebody mends it. A person's own fingers never harm it: a note
// played live is not there again after a jump, and what it broke would be.
#pragma once
#include "Forms.h"
#include "World.h"
#include "Under.h"
#include "Whip.h"
#include "PianoScale.h"
#include "../PianoRoll.h"
#include "../PianoWear.h"

namespace s88 {
namespace tabletop {

class PianoLife {
    using D = dials::piano;
    static constexpr int LOW = prepared::LOW, KEYS = prepared::KEYS;
public:
    // what lies on its strings: over which key, how far along, and how many grams of it that key's have to carry
    struct Load { int key; float at, grams; bool operator==(const Load& o) const { return key == o.key && at == o.at && grams == o.grams; } };
    static constexpr int LOADS = prepared::Strings::LOADS;
    // which keys a foot is on, a bit each from the lowest: a black one only where it is over the back of them
    static int keysUnder(const Sole& f, uint32_t* to) {
        int n = 0;
        if (f.any()) for (int i = 0; i < KEYS; ++i) if (PIANO_SCALE[i].key > f.y0 - (isBlack(LOW + i) ? 0.6f : 1.1f) && PIANO_SCALE[i].key < f.y1 + (isBlack(LOW + i) ? 0.6f : 1.1f) && (f.x1 > -127.4f || !isBlack(LOW + i))) { to[i >> 5] |= 1u << (i & 31); ++n; }
        return n;
    }
    static bool overStrings(Vec p) { return p.x > -84 && p.x < 125 && p.z < 94; }
    static bool overKeys(Vec p) { return p.x > -137 && p.x < -118 && std::fabs(p.y) < 61.6f; }
    // all of it that moves, for the piano's body
    // how it hangs: every place on it is so much higher or lower, `up + x * its x + y * its y` (piano-life.js draws the same plane)
    struct Hang { float up = 0, x = 0, y = 0; float at(float px, float py) const { return up + x * px + y * py; } };
    // a load that one string left, on its way to those beside it: over which keys, how much, and how soon
    struct Next { uint8_t key, lo, hi, tries; float joules, sharp, at, in; };
    static constexpr int NEXT = 20, WHIPS = 4;
    struct Body { uint32_t seen, blows, lashes; int finger; float holds; Hang hang; float since; RollOfPaper roll; Wear wear; uint32_t under[3]; Load load[LOADS]; int loads; Next more[NEXT]; }; // (finger: the key that whoever tunes it holds down, from 1, and for how long yet)
    // what a blow met, as the piano's own look says: which part, which key, and how far along. LEG: which, or -1
    enum What { KEY, STRING, PIN, WOOD, IRON, LEG };
    static constexpr float FEET[Wear::LEGS][2] = { { -114, -67.4f }, { -114, 67.4f }, { 99, -26 } }; // (thing.spl has them, and look.js)

    void reset() { for (Whip& q : whip) q.key = -1; ticks = fell = 0; next = 0; fresh = true; std::fill_n(pressed, 4, 0u); }
    void begin(World& w, Body& b) { b = {}; for (Whip& q : whip) q.key = -1; b.wear.start(w.me()); b.seen = w.me().wearing; if (w.me().roll.many) b.roll.start(w); fresh = true; }

    // how fast it goes to ruin: once at the dial's middle, four times at its end, never at 0
    static float often(const World& w) { const float v = w.dial(D::WEAR) * 0.02f; return v * v; }

    void step(World& w, Body& b, prepared::Strings& s) {
        const Put& p = w.me();
        if (b.seen != p.wearing) { b.seen = p.wearing; b.wear.start(p); for (Whip& q : whip) q.key = -1; for (Next& q : b.more) q.joules = 0; fresh = true; } // (mended, or written down otherwise)
        if (b.finger && (b.holds -= w.dt) <= 0) b.finger = 0;
        const float much = often(w), fragile = w.fragile();
        for (Next& q : b.more) if (q.joules > 0 && (q.in -= w.dt) <= 0) {
            const Next a = q; q.joules = 0;
            b.wear.met = a.at; yields(b, a.key, a.lo, a.hi, a.joules, a.sharp, a.at, much, ++b.lashes * 7919u, w.silent ? nullptr : &s, a.tries, fragile); b.wear.met = -1;
        }
        for (int i = 0; i < b.wear.popped; ++i) { // (its bridge gives a jerk, and the table under that feels it: not far, but a latch near by lets go)
            const Wear::Pop& a = b.wear.pop[i]; const PianoLine& q = PIANO_SCALE[a.key - 1]; const prepared::Ruin::Held h = prepared::Ruin::held(s, LOW + a.key - 1);
            const float tensionScale = s88m::exp2(float(b.wear.key[a.key - 1].cents[a.one]) / 600.f);
            const float how = std::sqrt(h.joules) * tensionScale;
            const Pose pose = w.bodies->stood(w, w.self);
            const Vec bridge = point(pose, { q.x1, q.y1, 93 });
            w.knockAt(bridge.x, bridge.y, p.original ? 0.12f : std::min(0.2f, 0.09f * how), w.self, 0, true, -1, a.when);
            // (and what lies on it or near it is thrown up: a coin far, a brick not at all)
            if (!p.original) for (const float u : { 0.2f, 0.5f, 0.8f }) w.bodies->wake(point(pose, { q.x0 + (q.x1 - q.x0) * u, q.y0 + (q.y1 - q.y0) * u, 93 }), 26, 130 * how);
            if (!w.silent) { // (the ends are only seen and heard: they push nothing)
                Whip* to = &whip[0]; for (Whip& o : whip) if (o.key == a.key - 1 || (to->key >= 0 && o.key < 0) || (to->key >= 0 && o.secs > to->secs)) { to = &o; if (o.key == a.key - 1) break; }
                to->parts(a.key - 1, a.one, float(a.at) / 255, h.cm, h.grams, h.fast * tensionScale, h.bending, uint32_t(b.blows) * 7919u + uint32_t(i) * 31u + a.key, std::min(-3.f, -68 - std::min(q.y0, q.y1)), 32);
            }
        }
        b.wear.popped = 0;
        if (!w.silent) for (ticks += w.dt; ticks >= Whip::DT; ticks -= Whip::DT) for (Whip& q : whip) lashes(q, s);
        stands(w, b);
        b.since += w.dt;
        // (the strings hear how worn they are, four keys a step: some milliseconds, and it is the same wherever a take began)
        // (nobody listens on the way to a place in the song: they are told all of it once, when somebody does)
        if (w.silent) fresh = true;
        else if (!s.ruin.waiting()) for (int i = 0; i < (fresh ? KEYS : 4); ++i) { next = (next + 1) % KEYS; s.ruin.worn(s, LOW + next, b.wear.told(next)); }
        if (!w.silent && !s.ruin.waiting()) fresh = false;
        b.roll.step(w, paper, w.dial(D::PAPER), w.dial(D::CATCHES) > 0,
            [&](int key, float how) {
                if (key < LOW || key >= LOW + KEYS) return;
                const uint32_t bit=1u<<(key&31);
                if (trapped(b,key) || (w.chosen==w.self && (w.down[key>>5]&bit))) return;
                if (!w.silent) s.strike(key, how);
                b.wear.played(key - LOW, how, much, ++b.blows);
            },
            [&](float how) { if (!w.silent) s.ruin.tap(s, how); });
        if (!w.silent && !s.ruin.waiting()) s.ruin.cracked(s, b.wear.crack);
        rested(w, p, b);
        if (((w.now + w.self) & 15) == 0) weighs(w, b);
        for (int i = 0; i < KEYS; ++i) if (b.under[i >> 5] >> (i & 31) & 1) pressed[(LOW + i) >> 5] |= 1u << ((LOW + i) & 31);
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
    void down(const Body& b, const uint32_t* played, uint32_t* to) const { for (int i = 0; i < 4; ++i) to[i] = played[i] | b.roll.open[i] | pressed[i]; to[0] &= ~3u; if (b.finger) to[(b.finger - 1) >> 5] |= 1u << ((b.finger - 1) & 31); }
    float pedal(const Body& b) const { return b.roll.holds(0) ? 1.f : 0.f; }
    // (a grand that hangs on two legs is out of square, and its dampers no longer all come down)
    static float slack(const Body& b) { return 0.10f * b.wear.lean; }
    float soft(const Body& b) const { return b.roll.holds(1) ? 1.f : 0.f; }

    // what a blow does to it. from, to: the keys it covers. heard: nullptr when nobody listens, and it is done all the same
    // Returns estimated fracture energy consumed (J) so acoustic excitation uses only the remaining budget.
    float struck(World& w, Body& b, prepared::Strings* heard, const Blow& q, What what, int from, int to, float along) {
        const float much = often(w), fragile = w.fragile(), joules = q.avail();
        const uint32_t n = ++b.blows * 7919u + q.n;
        const int when = std::clamp(int(q.when), 0, STEP - 1);
        if (q.with == WRENCH) { if (what == PIN || what == STRING) tightens(b, from, q.string, q.twist, std::min(1.f, much), n, heard, fragile, when); return 0; }
        w.knockAt(q.at.x, q.at.y, std::min(0.45f, joules / (what == LEG ? 30 : 60)), w.self, 0, true, -1, when);
        const int many = std::max(1, to - from + 1);
        const float each = joules / float(many);
        float spentJ = 0;
        if (what == STRING) for (int k = from; k <= to; ++k) {
            // (what is broad and heavy is stopped by the bars and the rim: the strings get a part of it)
            // (they do not go all at once: the first that is met, and then those that have the thing to carry without it, outwards)
            const int far = std::abs(k - (from + to) / 2);
            if (far && b.wear.breaks(k - LOW, each * 0.7f, q.sharp, much, fragile) && waits(b, { uint8_t(k - LOW), uint8_t(from - LOW), uint8_t(to - LOW), 1, each * 0.7f, q.sharp, along, 0.022f * float(far) * (0.6f + 0.9f * World::some(n + uint32_t(k) * 5u)) })) { spentJ += each * 0.7f; continue; }
            b.wear.met = along;
            const int before = b.wear.left(k - LOW);
            yields(b, k - LOW, from - LOW, to - LOW, each * 0.7f, q.sharp, along, much, n + uint32_t(k), heard, 0, fragile, when);
            if (b.wear.left(k - LOW) < before) spentJ += each * 0.7f; // the remainder belongs to the cascade
            b.wear.met = -1;
            const float damps = (-81.3f + 3 - PIANO_SCALE[k - LOW].x0) / (PIANO_SCALE[k - LOW].x1 - PIANO_SCALE[k - LOW].x0); // (they lie just beyond the hammers)
            if (each > 0.4f && std::fabs(along - damps) < 0.06f && World::some(n + uint32_t(k) * 13u) < 0.2f * each * much * fragile) { if (along > damps) b.wear.takes(k - LOW, Wear::DAMPER); else unhammers(w, b, k, n); }
        }
        if (what == KEY) for (int k = from; k <= to; ++k) {
            b.wear.played(k - LOW, std::clamp(0.2f + 0.8f * std::sqrt(each / 0.12f), 0.15f, 1.f), much * fragile, n + uint32_t(k));
            if (each > 1.2f && World::some(n + uint32_t(k) * 17u) < 0.35f * each * much * fragile) unhammers(w, b, k, n);
            // (over its pin, where the hole leaves it six tenths, it stands 75 newton metres: 300 newtons at its front, and a few joules until it is through)
            if (each * much * fragile > 3.7f && 1.2083e-5f * q.pushes() / std::max(0.003f, q.secs) * fragile > 300 * float(many) && b.wear.takes(k - LOW, Wear::KEY)) {
                off(w, isBlack(k) ? forms::piano::BLACK : forms::piano::KEY, { 0, PIANO_SCALE[k - LOW].key, 4.5f }, n + uint32_t(k));
                spentJ += std::min(each, 3.7f / std::max(0.1f, much * fragile));
            }
        }
        if (what == LEG && from >= 0) w.bodies->cracks(w, w.self, forms::piano::LEG0 + from, q.at, q.way, q.pushes(), q.secs, joules * 1e7f, much * fragile);
        else if (joules > 1) b.wear.cracks((joules - 1) * 0.0045f * fragile * (0.6f + 0.6f * q.sharp) * much * (std::fabs(w.me().direction(q.way).z) < 0.45f ? 0.25f : 1.f));
        if (heard) heard->ruin.cracked(*heard, b.wear.crack, when);
        // (what comes down on it stands on its legs, and most on the nearest. Its case takes some 20 ms to give that on, and it presses on the
        // leg beside its middle, half as far out as it is wide: the plate has the same to hold as if the castor were pushed with a ninth of it)
        if (what != LEG && (w.me().original ? q.way.z : w.me().direction(q.way).z) < -0.5f && joules > 25) {
            const Vec p = w.me().local(q.at); float far;
            if (const int i = nearest(b, p, far); i >= 0 && far < 110) {
                const float share = 1 - far / 110;
                const Vec out { p.x < FEET[i][0] ? 1.f : -1.f, 0, 0 };
                w.bodies->cracks(w, w.self, forms::piano::LEG0 + i, w.me().place({ FEET[i][0], FEET[i][1], 5 }), w.me().place(out) - w.me().place({}), q.pushes() * 0.085f * share, 0.02f, (joules - 25) * 0.06e7f * share, much * fragile);
            }
        }
        if (joules > 3) b.roll.jolted(std::min(0.6f, 0.012f * joules));
        if (heard && joules > 4) heard->ruin.tap(*heard, std::min(0.6f, 0.02f * joules), when);
        return std::min(joules, spentJ);
    }
    static bool waits(Body& b, const Next& a) { for (Next& q : b.more) if (!(q.joules > 0)) { q = a; return true; } return false; }
    // Deducts fracture work first and partitions ONLY the remaining energy (sum of shares <= 1.0)
    static float yields(Body& b, int k, int lo, int hi, float joules, float sharp, float at, float much, uint32_t n, prepared::Strings* heard, int tries, float fragile = 1.f, int when = 0) {
        const int was = b.wear.left(k);
        const float rem = b.wear.strung(k, joules, sharp, much, n, heard, fragile, when);
        if (b.wear.left(k) == was || tries > 9 || rem < 0.05f) return rem;
        const auto gives = [&](int to, float j) {
            if (j < 0.05f || to < lo || to > hi || !b.wear.left(to)) return;
            waits(b, { uint8_t(to), uint8_t(lo), uint8_t(hi), uint8_t(tries + 1), j, sharp, at, 0.018f + 0.075f * World::some(n * 5u + uint32_t(to)) });
        };
        const int next = World::some(n + 17u) < 0.5f ? -1 : 1;
        if (b.wear.left(k)) {
            gives(k, rem * 0.40f);
            gives(k + next, rem * 0.35f);
            gives(k - next, rem * 0.25f);
        } else {
            gives(k + next, rem * 0.55f);
            gives(k - next, rem * 0.45f);
        }
        return rem;
    }
    // a loose end comes down on those beside it, or on the plate (mass and speed from the string's own Whip)
    void lashes(Whip& q, prepared::Strings& s) {
        if (q.key < 0 || q.rests) return;
        const PianoLine& l = PIANO_SCALE[q.key]; int told = 0;
        q.goes([&](float x, float y, float fast, float grams, bool plate) {
            if (told > 2) return; // (up to three whip contacts per millisecond)
            if (plate) {
                ++told;
                const float eJ = 0.5e-7f * grams * fast * fast;
                // The wire lands directly on iron, not on the soundboard.
                s.ruin.ringPlate(std::sqrt(eJ * (1 - .25f * .25f)));
                return;
            }
            const float a = std::clamp(x / q.cm, 0.05f, 0.95f), at = l.y0 + (l.y1 - l.y0) * a + y; int best = -1; float d = 1.4f;
            for (int i = std::max(0, q.key - 30); i < std::min(KEYS, q.key + 30); ++i) if (i != q.key && (i < 20) == (q.key < 20)) if (const float off = std::fabs(PIANO_SCALE[i].y0 + (PIANO_SCALE[i].y1 - PIANO_SCALE[i].y0) * a - at); off < d) { d = off; best = i; }
            if (best >= 0) { ++told; s.drop(LOW + best, a, std::min(80.f, grams), std::min(35.f, fast * 0.01f), 0.72f, 0.0015f); }
        });
    }
    static Hang hangs(const Body& b) { return b.hang; }
    // where the bodies have it by now
    void stands(const World& w, Body& b) const {
        const Bodies& e = *w.bodies;
        for (int i = 0; i < Wear::LEGS; ++i) b.wear.leg[i] = e.off(w.self, forms::piano::LEG0 + i) ? 255 : uint8_t(e.tired(w.self, forms::piano::LEG0 + i) * 255);
        if (!e.hangs(w.self) || e.flying(w.self)) { b.hang = {}; b.wear.lean = 0; return; }
        const Pose at = e.stood(w, w.self);
        const Vec x = along(at.turn, { 1, 0, 0 }), y = along(at.turn, { 0, 1, 0 });
        b.hang = { at.at.z, x.z, y.z };
        b.wear.lean = std::min(1.5f, std::sqrt(x.z * x.z + y.z * y.z) / 0.08f);
    }
    // the song says that a leg is gone, and not where it lies: beside its place. And the piano hangs over as far as it can: in front the pedals
    // stop it, and behind nothing does before the table
    void builds(World& w, Body& b) {
        static constexpr float DROPS[Wear::LEGS] = { 11, 11, 50 };
        const auto& leg = b.wear.leg;
        Bodies& e = *w.bodies;
        if (!e.off(w.self, forms::piano::LEG0) && !e.off(w.self, forms::piano::LEG0 + 1) && !e.off(w.self, forms::piano::LEG0 + 2)) {
            float y[Wear::LEGS] = {}; bool any = false;
            for (int i = 0; i < Wear::LEGS; ++i) {
                if (leg[i] && leg[i] < 255) e.tires(w, forms::piano::LEG0 + i, float(leg[i]) / 255);
                if (leg[i] < 255) continue;
                any = true; y[i] = -0.97f * DROPS[i] * (i < 2 && leg[0] == 255 && leg[1] == 255 ? 0.5f : 1.f);
                const float aside = FEET[i][1] > 0 ? 27.f : -27.f;
                e.drops(w, forms::piano::LEG0 + i, { { FEET[i][0] - 31, aside, FEET[i][0] + 6.9f }, about({ 0, 1, 0 }, 1.5707963f) });
            }
            if (any) {
                const float c = (y[1] - y[0]) / (FEET[1][1] - FEET[0][1]), k = (y[2] - y[0] - c * (FEET[2][1] - FEET[0][1])) / (FEET[2][0] - FEET[0][0]);
                e.hang(w, { { 0, 0, y[0] - k * FEET[0][0] - c * FEET[0][1] }, after(about({ 0, 1, 0 }, -s88m::atan(k)), about({ 1, 0, 0 }, s88m::atan(c))) });
            }
        }
        stands(w, b);
    }
    static int nearest(const Body& b, Vec p, float& far) { int best = -1; far = 1e9f; for (int i = 0; i < Wear::LEGS; ++i) if (b.wear.leg[i] != 255) if (const float d = std::hypot(p.x - FEET[i][0], p.y - FEET[i][1]); d < far) { far = d; best = i; } return best; }
    static int leg(Vec p) { int best = -1; float near = 17; for (int i = 0; i < Wear::LEGS; ++i) { const float d = std::hypot(p.x - FEET[i][0], p.y - FEET[i][1]); if (d < near) { near = d; best = i; } } return best; }

    float fell = 0;                                   // post-fracture vibrating energy (J) of a grand landing on the floor
    float recoil = 0, duration = 0, approach = 0;
    int fellAt = 0;                                   // sample offset within step for the landing
    // how much of it hangs loose
    static float shaky(const Body& b) { return std::min(1.f, b.wear.crack + 0.5f * b.wear.lean + 0.012f * float(b.wear.broken)); }

    bool quiet(const Body& b) const { return b.since >= 0; }
    // the crack; a bit for each leg that is gone; how much higher it hangs in its middle (and last, how that goes along it and across); where its paper is, and how fast it goes; 1 when the end of
    // that is off; how far down the pedal is; how much broke; how far ahead of the song the paper is
    int tell(const Body& b, float* to, float foot) const {
        int gone = 0;
        for (int i = 0; i < Wear::LEGS; ++i) gone |= (b.wear.leg[i] == 255) << i;
        const float v[] = { b.wear.crack, float(gone), b.hang.up, float(b.roll.at), b.roll.pumps ? b.roll.rate : 0, float(b.roll.loose), foot, float(b.wear.broken), float(b.roll.off), b.hang.x, b.hang.y };
        std::copy_n(v, 11, to);
        return 11;
    }
    static constexpr int SAID = 2 * KEYS;             // how worn each key is: Wear::shown of all, then shown2
    static constexpr int ENDS = WHIPS * Whip::SAID;   // and the loose ends of the last that went (Whip.h)
    void ends(uint8_t* to) const { for (const Whip& q : whip) { q.tell(to); to += Whip::SAID; } }
    static void more(const Body& b, uint8_t* to) { for (int i = 0; i < KEYS; ++i) { to[i] = b.wear.shown(i); to[KEYS + i] = b.wear.shown2(i); } }

private:
    Whip whip[WHIPS]; float ticks = 0;
    bool fresh = true;                                // the strings have still to be told all of how worn they are
    int next = 0;
    uint32_t pressed[4] = {};
    Paper paper;                                      // the roll that is in it, as it was read
    void rested(const World& w, const Put& p, const Body& b) {
        std::fill_n(pressed, 4, 0u);
        const Hang hang = hangs(b);
        for (int i = 0; i < p.rested; ++i) {
            const auto& r = p.rests[i];
            // The song supplies the initial footprint. Once moved, the
            // body alone decides which keys are still down (weighs).
            if (r.one >= 0) {
                const auto& m = w.bodies->of(w.restingBody(r));
                const Vec at = p.local(m.is.at);
                if (!m.flung || std::fabs(at.x-r.x) + std::fabs(at.y-r.y) > .1f) continue;
            }
            lies(r, r.z - hang.at(r.x, r.y), pressed);
        }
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
    // what somebody threw and that lies there by now: on the keys, which stay down, and on the strings
    static void weighs(World& w, Body& b) {
        std::fill_n(b.under, 3, 0u); b.loads = 0;
        lying(w, 170, [&](const Moving& m, const Pose& me) {
            Sole f = footprint(*w.bodies, m, me, 1.6f, overKeys);
            if (f.any() && f.z < 76.4f && f.z > 70) {
                uint32_t on[3] = {}; const int n = keysUnder(f, on);
                if (n && m.grams / float(n) > 45) for (int i = 0; i < 3; ++i) b.under[i] |= on[i];
                return;
            }
            f = footprint(*w.bodies, m, me, 0.8f, overStrings);
            if (!f.any() || f.z < 86) return;
            const float x = (f.x0 + f.x1) * 0.5f, more = std::max(0.f, 1.2f - (f.y1 - f.y0)) * 0.5f;
            int key[KEYS], n = 0; float at[KEYS];
            for (int from : { 0, 20 }) {
                for (int i = from; i < (from ? KEYS : 20); ++i) {
                    const PianoLine& q = PIANO_SCALE[i];
                    const float a = (x - q.x0) / (q.x1 - q.x0), y = q.y0 + (q.y1 - q.y0) * a;
                    if (a > 0.03f && a < 0.97f && y > f.y0 - more && y < f.y1 + more && b.wear.left(i)) { key[n] = LOW + i; at[n++] = std::round(a * 256) / 256; }
                }
                if (n) break; // (the bass strings lie over the others)
            }
            for (int i = 0; i < n && b.loads < LOADS; ++i) b.load[b.loads++] = { key[i], at[i], std::round(std::min(m.grams / float(n), 250.f)) };
        });
    }
    // a wrench on a pin: its string goes up, and too far. one: which of the key's; -1, or one that is gone: the lowest there is
    static void tightens(Body& b, int key, int one, float twist, float much, uint32_t n, prepared::Strings* heard, float fragile = 1.f, int when = 0) {
        const int k = key - LOW;
        if (k < 0 || k >= KEYS) return;
        if (!(much > 0) || !b.wear.left(k)) { if (heard) heard->ruin.tap(*heard, 0.1f, when); return; }
        Wear::Key& a = b.wear.key[k];
        int low = one >= 0 && one < Wear::strings(key) && !(a.gone >> one & 1) ? one : -1;
        if (low < 0) for (int i = 0; i < Wear::strings(key); ++i) if (!(a.gone >> i & 1) && (low < 0 || a.cents[i] < a.cents[low])) low = i;
        a.cents[low] = int16_t(std::clamp(float(a.cents[low]) + 45 * twist * much, -900.f, 900.f));
        // Excess strain energy, relative to the tuned string, is
        // proportional to 2^(cents/300) - 1. Retain the legacy limit.
        const float legacy = 180.f + 60.f * World::some(n);
        const float limit = 300 * s88m::log2(1 + (s88m::exp2(legacy / 300) - 1) / fragile);
        if (a.cents[low] > limit) { b.wear.snap(k, low, World::some(n + 1), n, heard, when); return; }
        if (heard) heard->ruin.tap(*heard, 0.05f, when, key);
    }
    static bool isBlack(int k) { const int n = k % 12; return n == 1 || n == 3 || n == 6 || n == 8 || n == 10; }
    // something small jumps out of it
    static void off(World& w, int form, Vec at, uint32_t n) {
        const auto some = [&](uint32_t i) { return World::some(n * 2654435761u + i * 977u) - 0.5f; };
        w.bodies->drops(w, form, { at + Vec { 0, 0, w.bodies->hangs(w.self) ? along(w.bodies->stood(w, w.self).turn, at).z : 0 }, {} }, false, { -60 + 90 * some(1), 120 * some(2), 170 + 120 * some(3) }, { 6 * some(4), 14 * some(5), 8 * some(6) });
    }
    static void unhammers(World& w, Body& b, int k, uint32_t n) { if (b.wear.takes(k - LOW, Wear::HAMMER)) off(w, forms::piano::HAMMER, { 0, PIANO_SCALE[k - LOW].y0, 14 }, n * 31u + uint32_t(k)); }
public:
    // the piano itself has come down on the floor: energyJ is the post-fracture energy allocated to the grand (J)
    void lands(World& w, Body& b, prepared::Strings& s, float energyJ, int when, float dv, float secs, float speed) {
        const float much = often(w), fragile = w.fragile();
        if (energyJ < 4.f || b.since < 0.015f) return;
        b.since = 0;
        const uint32_t n = ++b.blows * 7919u;
        // Partition grand's post-fracture energy ONCE:
        // ~75% plastic/leg/rim crush, ~25% structural vibration (30% case, 20% soundboard, 15% plate, 35% strings)
        const float vibJ = energyJ * 0.25f;
        const float wearHow = std::min(1.5f, std::sqrt(energyJ / 600.f));
        float stringFractureJ = 0;
        // Inertia of the wire relative to the stopped frame. Bound
        // the available work by the share going into the string bed.
        float left = vibJ * 0.35f;
        for (int k = 0; k < KEYS && left > 0; ++k) {
            const auto wire = prepared::Ruin::held(s, LOW + k);
            const int before = b.wear.left(k);
            const float work = std::min(left, 0.0005f * wire.grams * before * dv * dv);
            left -= work;
            const float rem = b.wear.strung(k, work, 0.35f, much, n + k, w.unheard(when) ? nullptr : &s, fragile, when);
            if (b.wear.left(k) < before) stringFractureJ += work - rem;
        }
        b.wear.cracks(0.08f * fragile * wearHow * much);
        if (!w.unheard(when)) s.ruin.cracked(s, b.wear.crack, when);
        const float vibNet = std::max(0.f, vibJ - stringFractureJ);
        if (!w.unheard(when) && vibNet > 0.1f) {
            fell += vibNet;
            fellAt = std::clamp(when, 0, STEP - 1);
            approach = speed;
            recoil = dv;
            duration = secs;
        }
        b.roll.jolted(1.2f * std::min(2.f, std::sqrt(energyJ / 400.f)));
    }
};

} // namespace tabletop
} // namespace s88
