// The marimba (ui/table/things/marimba). In C++ and not in SPL because its bars are the engine's measured ones (StruckKeys.cpp by way of Played.h), given
// what has been done to each as weight, a saw cut and water (Deeds.h).
//
//   a bar      is rosewood, cut hollow under its middle until its second shape is two octaves over the first
//   its tube   is as long as a quarter of its note's wave, and stays so: when the bar goes flat the tube no longer answers it
//   clay       in the middle of a bar goes along with its first shape, and less with the next: it is lower, and out of tune with itself
//   what sounds near it, or comes by a string, sings in the tubes, whether a bar hangs over them or not, and in the bars a little
//   a saw      under the middle makes it bend more easily there, for ever
//   four       mallets on two carriages take the notes, each hand its own and none across another. What four cannot strike at once is
//              rolled: the first that is up again takes it. Where a bar is off, they hit the rail
//   its cords  wear under steel. One gives way, and the bar tips, rings the tubes on its way down, and lies on the floor until the round
//              begins again
#pragma once
#include "Played.h"
#include "Rung.h"
#include "Under.h"
#include "Tubes.h"

namespace s88 {
namespace tabletop {

class Marimba : public Thing {
    using D = dials::marimba;
    enum Takes { CLAY, SAW, WATER, CLOTH, LIFTED };
    static constexpr int BARS = 37, LOW = 48, HANDS = 4;
    static constexpr Rung::Shape SHAPE[8] = { { 74, 0.2f, 1, 0 }, { 128, 0.16f, 1, 1 }, { 205, 0.14f, 0.9f, 2 }, { 331, 0.12f, 0.7f, 1 }, { 520, 0.1f, 0.6f, 3 }, { 868, 0.07f, 0.5f, 4 }, { 1420, 0.05f, 0.4f, 5 }, { 2300, 0.04f, 0.3f, 6 } };
    static constexpr int OPENS = 12;
    static constexpr float AGAIN = 0.045f, ONE = 0.012f, DOWN = 1.1f; // s: until a hand is up for its next note; what is struck together; that a bar takes to come to rest
    // a tube, struck: its brass. (Its air: Tubes)
    static constexpr Rung::Shape SHEET[5] = { { 1180, 0.34f, 1, 1 }, { 1910, 0.3f, 0.8f, 2 }, { 3070, 0.24f, 0.7f, 3 }, { 4630, 0.18f, 0.5f, 2 }, { 6890, 0.1f, 0.4f, 5 } };
    struct Body {
        int8_t at[HANDS] = { 7, 14, 21, 28 }; uint8_t hits[HANDS] = {};
        float ago[HANDS] = { 9, 9, 9, 9 };      // s since each struck
        struct { int8_t bar; float how; } waits[6] = {}; int waiting = 0;
        uint32_t blows = 0; float how = 0;
        bool rack = false, pipes = false; float strain = 0, flex = 0;
        uint8_t dent[BARS] = {};                // how far its tube is dented shut, per cent
        float loose[BARS] = {}, fall[BARS] = {}; // how far its cords have given, 1 all the way; s since it went, 0 while it hangs
    } b;
    static_assert(sizeof(Body) <= 1024);
    std::vector<Deeds> deeds;
    Played bars;
    // After the cords go, the bare slab has no tube. Its first
    // bending mode lasts between successive contacts with the frame.
    struct Slab {
        float re = 0, im = 0, c = 0, s = 0;
        float tick() {
            const float u = re * c - im * s;
            im = re * s + im * c;
            re = u;
            return im;
        }
    } slabs[BARS];
    struct Due { int wait = -1; int8_t bar = 0; float c = 0, s = 0, kick = 0; } due[BARS]; // slabs to be struck later in this step
    int clatter = 0, finger = -1;
    void ring(int bar, float c, float s, float kick) { auto& q = slabs[bar]; q.c = c; q.s = s; q.re += kick; clatter = std::max(clatter, int(sr * .6)); }
    void ringAt(int wait, int bar, float c, float s, float kick) {
        if (wait > 0) for (Due& d : due) if (d.wait < 0) { d = { wait, int8_t(bar), c, s, kick }; return; }
        ring(bar, c, s, kick);
    }
    Rung frame, brass[2];
    int8_t rung[2] = { -1, -1 };             // whose tube each of the two is
    Tubes air;
    unit::ModeBank wood;                     // the bars, as they answer
    float hung[BARS] = {}; bool hums = false;
    double sr = 48000;
    uint64_t off = 0;
    float lows[BARS] = {}, cloth[BARS] = {}; // how far down each one is, and whether a cloth lies there
    int turn = 0;

    // where a bar lies: the two rows of a keyboard, low on the left (look.js has them too)
    static bool sharp(int bar) { return 0x54a >> (bar % 12) & 1; }
    static Vec lies(int bar) {
        static constexpr float WHITE[12] = { 0, 0.5f, 1, 1.5f, 2, 3, 3.5f, 4, 4.5f, 5, 5.5f, 6 };
        const float w = float(bar / 12 * 7) + WHITE[bar % 12] + 0.5f;
        return { -60 + 6 * w - 0.025f * w * w, sharp(bar) ? -16.f : 12.f, 0 };
    }
    // a note that it has not, so many octaves up or down
    static int home(int note) {
        if (note < LOW) return note + (LOW - note + 11) / 12 * 12;
        if (note >= LOW + BARS) return note - (note - LOW - BARS + 12) / 12 * 12;
        return note;
    }
    // as it is drawn (look.js): how broad and long a bar is, where its middle and its upper side are; the rails that carry the cords of a row,
    // aslant from end to end; and a tube's mouth
    static float broad(int bar) { return (sharp(bar) ? 0.92f : 1.f) * (5.2f - 1.2f * float(bar) / (BARS - 1)); }
    static float long_(int bar) { return 36 - 15 * float(bar) / (BARS - 1); }
    static float middle(int bar) { return sharp(bar) ? -long_(bar) / 2 - 1.2f : long_(bar) / 2 - 1.2f; }
    static float high(bool row) { return row ? 88.3f : 84.9f; }
    static float rail(bool row, int end, float x) { // (end: 1 the player's side, -1 the other)
        const int a = row ? 1 : 0, z = row ? BARS - 3 : BARS - 1;
        const auto cord = [&](int bar) { return middle(bar) + float(end) * 0.276f * long_(bar); };
        const float from = lies(a).x; return cord(a) + (cord(z) - cord(a)) / (lies(z).x - from) * (x - from);
    }
    enum Parts { BAR, FRAME, TUBE }; // (and BAR is the first of what may be of another material: thing.spl)
    // the bars that are not there: lifted off, or fallen
    uint64_t missing(const Put& p) const {
        uint64_t gone = 0;
        for (int i = 0; i < p.laid; ++i) if (p.lies[i].what == LIFTED) for (int k = int(p.lies[i].at * (BARS - 1) + 0.5f), n = int(p.lies[i].key + 0.5f); n > 0 && k < BARS; ++k, --n) gone |= uint64_t(1) << k;
        for (int k = 0; k < BARS; ++k) if (b.fall[k] > 0) gone |= uint64_t(1) << k;
        return gone;
    }
    // what lies under a place, from so high down: a bar that hangs there, a rail, the mouth of a tube. -1: a gap
    int beneath(Vec at, float from, uint64_t gone, int& which, float& top) const {
        which = -1;
        for (const bool row : { true, false }) if (const float h = high(row); h <= from) for (int k = 0; k < BARS; ++k)
            if (sharp(k) == row && !(gone >> k & 1) && std::fabs(at.x - lies(k).x) <= broad(k) / 2 && std::fabs(at.y - middle(k)) <= long_(k) / 2) { which = k; top = h; return BAR; }
        for (const bool row : { true, false }) if (const float h = row ? 84.2f : 81.2f; h <= from) for (const int end : { 1, -1 })
            if (std::fabs(at.x) < 62.5f && std::fabs(at.y - rail(row, end, at.x)) < 1.2f) { top = h; return FRAME; }
        for (int k = 0; k < BARS; ++k) if (const float h = high(sharp(k)) - 3.3f; h <= from && std::hypot(at.x - lies(k).x, at.y - middle(k)) < 2) { which = k; top = h; return TUBE; }
        return -1;
    }

    // (a bar that rings takes up what is laid on it: it goes down with the weight, and a cloth or a hand that lifts it stops it)
    void done(World& w) {
        const Put& p = w.me();
        off = 0;
        float water = 0;
        for (int i = 0; i < p.laid; ++i) if (p.lies[i].what == WATER) water += p.lies[i].key;
        for (int k = 0; k < BARS; ++k) {
            Deeds& d = deeds[size_t(k)];
            float held = 0;
            if ((clatter || !bars.still()) && w.thrown() && !bare(k) && !b.rack) {
                const Vec centre {lies(k).x,middle(k),high(sharp(k))};
                if (finger == k || padded(w,centre,{broad(k)*.5f,long_(k)*.5f,2})) {
                    held = 1;
                    slabs[k].re *= .88f;
                    slabs[k].im *= .88f;
                    for (Played::Slot& s : bars.slots) if (s.model && s.what == k) s.goes = true;
                }
            }
            d.spots = 0; d.cut = 0; d.shorter = water;
            d.other = {};
            if (const int m = p.of(BAR, k); m >= 0) { // (cut to the same shape, and not tuned again: its tube is still the old bar's)
                using namespace stuff;
                const Material &a = OF[ROSEWOOD], &o = OF[m];
                d.other = { speed(m) / speed(ROSEWOOD), o.density / a.density, a.loss, a.slope, o.loss, o.slope, 1, true };
            }
            const float grams = 420 * d.other.weighs * s88m::exp2(-float(k) / 17); // (from C3's to C6's)
            for (int i = 0; i < p.laid; ++i) {
                const auto& q = p.lies[i]; const int bar = int(q.at * (BARS - 1) + 0.5f);
                if (q.what == CLAY && bar == k && d.spots < Deeds::MOST) d.spot[d.spots++] = { Deeds::Spot::MASS, 0.5f, 0, 0.006f * q.key, q.key / grams };
                else if (q.what == SAW && bar == k) d.cut = std::min(1.f, d.cut + q.key / 15);
                else if (q.what == CLOTH && std::abs(bar - k) <= 3 && d.spots < Deeds::MOST) d.spot[d.spots++] = { Deeds::Spot::MASS, 0.1f, 0, 1.2f * q.key, 0.02f }, held = 1;
                else if (q.what == LIFTED && k >= bar && k < bar + int(q.key + 0.5f)) off |= uint64_t(1) << k;
            }
            // (its lowest shape, as StruckKeys.cpp has it: sin and sinh are near enough a cosine there)
            float low = d.other.pitch * (1 - 0.4f * d.cut);
            for (int i = 0; i < d.spots; ++i) { const float there = s88m::cos(3.14159265f * 1.5f * (d.spot[i].at - 0.5f)); low /= std::sqrt(1 + 2 * d.spot[i].share * there * there); }
            if (low != lows[k] || held != cloth[k] || (off >> k & 1)) for (Played::Slot& s : bars.slots) if (s.model && s.what == k) {
                s.hz *= double(low / lows[k]);
                if (held > cloth[k] || (off >> k & 1)) s.goes = true;
            }
            lows[k] = low; cloth[k] = held;
            // (what sounds near it reaches a bar too, but wood is heavy: a little, and for longer)
            const float is = (off >> k & 1) || b.fall[k] > 0 ? 0.f : held > 0 ? 0.f : low;
            if (is != hung[k]) { hung[k] = is; const double s = 6 + 0.012 * Tubes::hertz(k); wood.b[0][k] = is > 0 ? wood.mode(k, Tubes::hertz(k) * double(is), s) * float(2 * s) * 0.3f : 0.f; if (is <= 0) wood.mode(k, 200, 300); }
        }
        air.set(w.dial(D::TUBES) * 0.01f, water);
    }
    float mouth(const World& w, int bar) const { return w.dial(D::TUBES) * 0.01f * (1 - 0.01f * float(b.dent[bar])); }
    bool bare(int bar) const { return (off >> bar & 1) || b.fall[bar] > 0; }
    // when: samples into the step, -1 at once
    void strike(World& w, int bar, float how, float hard, float place, float when = -1) {
        const uint32_t n = ++b.blows; b.how = how;
        if (w.silent || (when >= 0 && w.unheard(int(when)))) return;
        done(w);
        if (bare(bar)) { frame.hit(0.7f * how, float(bar) / BARS, 0.35f, when, n * 7919u + w.seed); return; }
        Played::Blow q;
        q.hard = hard; q.place = place; q.ring = w.dial(D::RING); q.set = 50; q.loose = 1.2f; q.gain = s88m::exp2((hard - 0.45f) * 2.4f); q.mouth = mouth(w, bar); q.deeds = &deeds[size_t(bar)]; q.when = when;
        bars.strike(kind::STRUCK_MARIMBA, bar, float(LOW + bar), how, q, n * 7919u + w.seed);
    }
    // what hits a tube: its air sings, and its brass rings
    void piped(World& w, int bar, float how, float soft, float when, uint32_t n) {
        int q = rung[0] == bar || (rung[1] != bar && brass[0].quiet()) || (rung[1] != bar && !brass[1].quiet()) ? 0 : 1; // (its own, or one that is still)
        if (rung[q] != bar) { rung[q] = int8_t(bar); brass[q].tuned(0, s88m::exp2(float(bar - 12) / 40)); }
        air.hit(bar, how, soft, when);
        brass[q].hit(0.29f * how, w.dice(n + 2), 0.25f * soft, when, n + 7 + w.seed);
    }
    // ---- the hands
    // the one that is up, near, and not across another; one that has just struck is slower to come again. -1: none can, as yet
    int hand(int bar) const {
        int best = -1; float far = 1e9f;
        for (int i = 0; i < HANDS; ++i) {
            if (b.ago[i] < AGAIN) continue;
            float d = float(std::abs(b.at[i] - bar)) + 14 * s88m::exp(-b.ago[i] / 0.16f);
            for (int j = 0; j < HANDS; ++j) if (j != i && b.ago[j] < AGAIN && b.ago[j] > ONE && (j < i ? b.at[j] > bar : b.at[j] < bar)) d += 40;
            // (two are held in one fist, and that opens an octave)
            if (b.ago[i ^ 1] < AGAIN && std::abs(b.at[i ^ 1] - bar) > OPENS) d += 40;
            if (d < far) { far = d; best = i; }
        }
        return far < 40 ? best : -1;
    }
    void plays(World& w, int i, int bar, float how) {
        b.at[i] = int8_t(bar); b.ago[i] = 0; ++b.hits[i];
        // (a chord is struck by whoever comes, and each of its notes belongs to the hand that lies in that order)
        for (int j = 0; j < HANDS; ++j) for (int k = j + 1; k < HANDS; ++k) if (b.at[j] > b.at[k] && b.ago[j] <= ONE && b.ago[k] <= ONE) std::swap(b.at[j], b.at[k]);
        int8_t& with = b.at[i ^ 1];
        if (b.ago[i ^ 1] > ONE) with = int8_t(std::clamp<int>(with, std::max(0, bar - OPENS), std::min(BARS - 1, bar + OPENS)));
        // (the others make room)
        for (int j = i - 1; j >= 0; --j) if (b.at[j] > b.at[j + 1] && b.ago[j] >= AGAIN) b.at[j] = int8_t(std::max(0, b.at[j + 1] - 1));
        for (int j = i + 1; j < HANDS; ++j) if (b.at[j] < b.at[j - 1] && b.ago[j] >= AGAIN) b.at[j] = int8_t(std::min(BARS - 1, b.at[j - 1] + 1));
        strike(w, bar, how, w.dial(D::HARD) * 0.01f, w.dial(D::PLACE) * 0.01f);
    }
    // ---- a bar that comes off
    void shaken(World& w, int bar, float joules) {
        const float worn = w.dial(D::CORDS) * 0.01f;
        if (worn <= 0 || b.fall[bar] > 0) return;
        b.loose[bar] = std::min(1.f, b.loose[bar] + std::min(0.6f, s88m::pow(worn, 1.2f) * joules / 0.4f * (0.7f + 0.6f * w.dice(b.blows * 53u + uint32_t(bar))))); // (no one blow takes it off)
        if (b.loose[bar] >= 1) b.fall[bar] = 1e-6f;
    }
    void falling(World& w, int bar) {
        // it tips and meets its tube, slides down between the others, and comes to the floor flat, and once more
        static constexpr float WHEN[8] = { 0.05f, 0.15f, 0.24f, 0.36f, 0.44f, 0.55f, 0.715f, 0.935f }, HOW[8] = { 0.75f, 0.5f, 0.62f, 0.4f, 0.5f, 0.3f, 1, 0.4f };
        const float from = b.fall[bar], to = from + w.dt;
        b.fall[bar] = std::min(9.f, to);
        for (int k = 0; k < 8; ++k) {
            const uint32_t n = uint32_t(bar) * 97u + uint32_t(k) * 13u;
            const float at = WHEN[k] + (k < 6 ? 0.03f * (w.dice(n) - 0.5f) : 0.f), how = HOW[k] * (0.8f + 0.4f * w.dice(n + 1));
            if (!(from < at && at <= to)) continue;
            const bool floor = k > 5;
            if (floor) {
                if (w.flying()) {
                    const Vec p = w.carriedPoint({ lies(bar).x, 0, 0 });
                    w.knockAt(p.x, p.y, 0.065f * how, w.self, 0, false);
                } else w.knock(0.3f * how);
            }
            if (w.silent) continue;
            if (w.flying()) {
                const double f = Tubes::hertz(bar) * lows[bar];
                const double phase = 6.2831853 * f / sr;
                const double decay = s88m::exp(-(floor ? 74 : 24 + .02 * f) / sr);
                auto& q = slabs[bar];
                q.c = float(decay * s88m::cos(phase));
                q.s = float(decay * s88m::sin(phase));
                q.re += (floor ? .26f : .16f) * how * (w.dice(n) > .5f ? 1 : -1);
                clatter = int(sr * .6);
                if (!floor && k < 2 && w.dice(n + 1) < .27f)
                    piped(w, bar, .19f * how, .36f, 0, n);
                continue;
            }
            if (floor) frame.hit(0.35f * how, 0.3f, 0.2f, 0, n + w.seed);
            else piped(w, bar, 1.1f * how, 0.12f, 0, n);
            Played::Blow q; // (and the bar itself, loose in the air: short, and with no tube under it)
            q.hard = 0.85f; q.place = 0.15f + 0.8f * w.dice(n + 3); q.ring = floor ? 0.f : 22.f; q.set = 50; q.loose = 2; q.mouth = 0; q.bare = true; q.gain = 1.3f; q.deeds = &deeds[size_t(bar)];
            bars.strike(kind::STRUCK_MARIMBA, bar, float(LOW + bar), 0.75f * how, q, n * 31u + w.seed);
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; bars.prepare(rate, 8); deeds.assign(BARS, Deeds {}); std::fill_n(lows, BARS, 1.f); frame.provision(rate, SHAPE, 8); air.provision(rate); wood.prepare(BARS, rate); for (int k = 0; k < BARS; ++k) wood.op[0][k] = 1; wood.count(BARS); for (Rung& q : brass) q.provision(rate, SHEET, 5, true); }
    void reset() override {
        clatter = 0; turn = 0; finger = -1;
        for (auto& q : slabs) q = {};
        for (Due& d : due) d = {};
        std::fill_n(lows, BARS, 1.f); std::fill_n(cloth, BARS, 0.f); bars.rest(); frame.rest(); air.rest(); wood.rest(); hums = false; std::fill_n(hung, BARS, -1.f); for (Rung& q : brass) q.rest(); }
    void begin(World&) override { b = {}; }
    void seam(World&) override {
        b.rack = b.pipes = false;
        b.strain = b.flex = 0;
        std::fill_n(b.loose, BARS, 0.f);
        std::fill_n(b.fall, BARS, 0.f);
        std::fill_n(b.dent, BARS, uint8_t(0));
    }
    static constexpr float BLANK_FRACTION = .75f, TUBE_WALL = .0975f;
    void fails(World&, const Blow&, int level) override {
        if (!b.rack) {
            b.fall[0] = DOWN;
            if (level == CRUSHED) b.strain = .24f;
        }
    }
    void builds(World& w) override {
        b.rack = w.bodies->off(w.self, forms::marimba::BARS0);
        b.pipes = w.bodies->off(w.self, forms::marimba::PIPES0);
        if (!b.rack) return;
        std::fill_n(b.fall, BARS, DOWN);
        // The saved shapes are the full blanks. Restore the undercuts
        // and hollow tubes before the rack and its pieces can be hit again.
        float grams = w.me().kind->grams;
        for (int i = 0; i < MOST_BODIES; ++i) {
            const auto& piece = w.bodies->of(i);
            if (!piece.on || !piece.piece || piece.slot != w.self || piece.form > forms::marimba::PIPES1) continue;
            w.bodies->weighs(i, piece.grams * (piece.form < forms::marimba::PIPES0 ? BLANK_FRACTION : TUBE_WALL));
            grams -= piece.grams;
        }
        w.bodies->restoreMass(w.self, grams);
    }
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        if (sung(w)) return; // (played beside it, not on it)
        note = home(note);
        how = std::clamp(how, 0.05f, 1.f);
        const int bar = note - LOW, i = hand(bar);
        if (i >= 0) plays(w, i, bar, how);
        else if (b.waiting < 6) b.waits[b.waiting++] = { int8_t(bar), how };
    }
    void step(World& w) override {
        for (float& t : b.ago) t = std::min(9.f, t + w.dt);
        while (b.waiting > 0) {
            const int bar = b.waits[0].bar, i = hand(bar);
            if (i < 0) break;
            const float how = b.waits[0].how;
            --b.waiting; for (int k = 0; k < b.waiting; ++k) b.waits[k] = b.waits[k + 1];
            plays(w, i, bar, how);
        }
        // Older performances with the cord rail still serviceable
        // keep their individual bar releases and timed knocks.
        if (w.flying() && (!w.me().original || w.dial(D::CORDS) >= 95)) {
            // Allow 240 ms for the cord to pull through the holes (estimated).
            // A torn common cord releases its row. The arched undersides
            // remove about 25% of the rectangular rosewood blanks.
            if (!b.rack && std::any_of(b.fall, b.fall + BARS, [](float x) { return x > 0; }) && (b.strain += w.dt) >= .24f) {
                // In a crowded room leave neighbouring bars on short
                // lengths of cord. Keep the same mass and contact shapes.
                const int group = w.bodies->many() > MOST_BODIES / 2 ? 6 : 1;
                b.rack = w.bodies->spill(w, forms::marimba::BARS0, 2, group, BLANK_FRACTION);
                if (b.rack) std::fill_n(b.fall, BARS, DOWN);
            }
            // Aluminum wall 1 mm on a 20 mm outside radius. Keep the
            // middle pipes strapped in a crowded pile, freeing both
            // ends individually and leaving space for the next fracture.
            if (b.rack && !b.pipes) {
                const int group = w.bodies->many() > MOST_BODIES / 2 ? 12 : 1;
                b.pipes = w.bodies->spill(w, forms::marimba::PIPES0, 2, group, TUBE_WALL);
                if (b.pipes && b.flex > 0) {
                    const auto each = [&](auto visit) {
                        for (int id = 0; id < MOST_BODIES; ++id) {
                            const Moving& tube = w.bodies->of(id);
                            if (tube.on && tube.slot == w.self && tube.piece && tube.rim > 0 &&
                                (tube.form == forms::marimba::PIPES0 || tube.form == forms::marimba::PIPES1))
                                visit(id, tube);
                        }
                    };
                    float grams = 0;
                    each([&](int, const Moving& tube) { grams += tube.grams; });
                    // Six percent of the blow stored in flexure. Solve
                    // the speed increment including motion at release.
                    each([&](int id, const Moving& tube) {
                        const Vec axis = along(tube.is.turn, {0,tube.form == forms::marimba::PIPES0 ? 1.f : -1.f,0});
                        const float u = dot(axis,tube.v);
                        const float speed = std::sqrt(u*u + 1.2e6f*b.flex/grams) - std::fabs(u);
                        w.bodies->sends(id,tube.v + axis*speed,tube.spin);
                    });
                }
            }
        } else for (int bar = 0; bar < BARS; ++bar) if (b.fall[bar] > 0 && b.fall[bar] < DOWN) falling(w, bar);
        if (w.silent) return;
        if (++turn >= 8) { turn = 0; done(w); for (int k = 0; k < BARS; ++k) bars.open(k, mouth(w, k)); } // (the slide is one for all the tubes)
        bars.block(); frame.step(); air.step(); for (Rung& q : brass) q.step();
    }
    // part 0 a bar, 1 the frame
    void hand(World& w, Touch what, int part, float at, float how) override {
        if (what == FINGER) finger = how > 0 ? std::clamp(int(at*BARS),0,BARS-1) : -1;
        if (what != HIT) return;
        if (part == 1) { const uint32_t n = ++b.blows; if (!w.silent) frame.hit(0.2f + 0.7f * how, at, 0.5f, 0, n * 7919u + w.seed); return; }
        strike(w, std::clamp(int(at * BARS), 0, BARS - 1), 0.2f + 0.7f * how, 0.6f, 0.5f);
    }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const Vec at = w.me().local(q.met.on ? q.met.at : q.at); const float force = Rung::force(q.grams, q.speed, 250), soft = Rung::softOf(q.with);
        // (what it met, as it was found on its way (face): or what lies under it, where whoever hits did not look)
        int bar = q.met.which, part = q.met.part; float roof;
        if (part < 0) part = w.me().direction(q.way).z < -0.7f || at.z > 70 ? beneath(at, 1e4f, missing(w.me()), bar, roof) : int(FRAME);
        if (w.flying() && !b.rack) {
            // A worn rack can lose its cords before the frame fails.
            // Each cord takes 14 J at yield. The end brackets spring
            // outward, spending a share of the work in the loose tubes.
            b.flex = std::max(b.flex, q.joules() * w.dial(D::CORDS) * .01f);
            if (b.flex > 28) {
                b.fall[0] = DOWN;
                b.strain = .24f;
            }
        }
        const float eForce = w.me().moving ? std::min(6.f, 0.28f * std::sqrt(std::max(0.01f, q.joules()))) : force;
        const bool heard = !w.unheard(int(q.when));
        auto slab = [&](int k, float amp) {
            if (w.silent || !heard || k < 0 || k >= BARS) return;
            const double f = Tubes::hertz(k) * lows[k];
            const double phase = 6.2831853 * f / sr;
            const double decay = s88m::exp(-(24 + .02 * f) / sr);
            const uint32_t sn = uint32_t(k) * 97u + b.blows;
            ringAt(std::clamp(int(q.when), 0, STEP - 1), k, float(decay * s88m::cos(phase)), float(decay * s88m::sin(phase)), 0.14f * amp * (w.dice(sn) > .5f ? 1 : -1));
        };
        // Where no voice is free only the slab rings; the blow counts all the same, or a jump would find other cords worn.
        const auto either = [&](int k, float amp, float hard, bool already) {
            if (!w.silent && heard && !bars.free()) { ++b.blows; b.how = amp; if (!already) slab(k, amp); }
            else strike(w, k, amp, hard, 0.6f, q.when);
        };
        if (w.me().moving && part != BAR) {
            const uint64_t gone = missing(w.me());
            int best1 = -1, best2 = -1;
            float s1 = 0, s2 = 0;
            for (int i = 0; i < BARS; ++i) if (!(gone >> i & 1)) {
                const float share = 1 / (1 + std::fabs(at.x - lies(i).x) / 8);
                shaken(w, i, q.joules() * share / BARS);
                if (share <= .35f && heard && w.thrown())
                    slab(i, .055f * eForce * share);
                if (share > 0.35f) {
                    if (share > s1) { s2 = s1; best2 = best1; s1 = share; best1 = i; }
                    else if (share > s2) { s2 = share; best2 = i; }
                    slab(i, std::clamp(0.18f * eForce * share, 0.05f, 1.f));
                }
            }
            if (best1 >= 0) either(best1, std::clamp(0.18f * eForce * s1, 0.05f, 1.f), 0.45f, true);
            if (best2 >= 0 && eForce > 0.5f) either(best2, std::clamp(0.18f * eForce * s2, 0.05f, 1.f), 0.45f, true);
            part = FRAME;
        }
        if (part < 0) return true; // (through a gap)
        const uint32_t n = ++b.blows;
        if (heard) frame.hit(part == FRAME ? eForce : 0.25f * force, at.x / 90 + 0.5f, soft, q.when, n * 7919u + w.seed);
        if (part == TUBE && heard) { done(w); piped(w, bar, force, soft, q.when, n * 13u); }
        const bool flying = w.flying();
        if (q.body >= 0 && (part == BAR || (at.z < 80 && q.joules() > 8))) { // (as wide as a brick is, it is on several of them)
            const Sole f = footprint(*w.bodies, w.bodies->of(q.body), w.bodies->stood(w, w.self), 2.5f, [](Vec) { return true; });
            const bool over = part == BAR; const float hard = q.joules();
            int under = 0, pipes = 0, struckBars = 0;
            for (int pass = 0; pass < 2; ++pass) {
                const int stride = under > 4 ? (under + 3) / 4 : 1;
                for (int k = 0; k < BARS; ++k) {
                    if (lies(k).x < f.x0 - 1.5f || lies(k).x > f.x1 + 1.5f || (over && (bare(k) || middle(k) + long_(k) / 2 < f.y0 || middle(k) - long_(k) / 2 > f.y1))) continue;
                    if (!pass) { ++under; continue; }
                    const float each = hard / float(under);
                    if (!over) { if (at.z < 80 && hard > 8) { b.dent[k] = uint8_t(std::min(95.f, float(b.dent[k]) + 4 * each)); if (heard && k != bar && pipes++ < 2) piped(w, k, 0.6f * force, soft, q.when, n * 13u + uint32_t(k)); } continue; }
                    if (k != bar && struckBars++ % stride == 0) {
                        const float amp = std::min(1.f, 0.2f + 0.3f * force);
                        if (flying) either(k, amp, 0.95f - 0.8f * soft, false);
                        else strike(w, k, amp, 0.95f - 0.8f * soft, 0.6f, q.when);
                    }
                    if ((b.loose[k] = std::min(1.f, b.loose[k] + each / 14)) >= 1) b.fall[k] = 1e-6f; // (its cords are only string)
                }
            }
        }
        if (part == BAR) {
            const float amp = std::min(1.f, (0.3f + 0.6f * force) * (q.body >= 0 ? 0.7f : 1.f));
            if (flying) either(bar, amp, 0.95f - 0.8f * soft, false);
            else strike(w, bar, amp, 0.95f - 0.8f * soft, 0.6f, q.when);
            if (q.with == BRASS || q.with == STEEL) shaken(w, bar, q.joules());
        }
        return true;
    }
    // from above it meets the bar that hangs there, at its own height; where that is gone, or between two, the rail, a tube, or what is lower
    bool face(const World& w, int me, Vec from, Vec way, float far, Met& m) const override {
        if (way.z > -0.7f) return false;
        const Put& p = w.put[me]; const Vec at = p.local({ from.x, from.y, 0 });
        float top = 0;
        const auto met = [&](int part, int which) { m.on = true; m.solid = 0; m.part = part; m.which = which; m.at = { from.x, from.y, top }; };
        int which = -1; const int part = beneath(at, from.z, missing(p), which, top);
        if (part >= 0 && top >= from.z - far - 1e-3f) met(part, which);
        int k = 0; float best = m.on ? top : from.z - far - 1e-3f; // (its feet, its ends and the mallets' rail are as thing.spl has them; the bars, their tubes and rails are not that simple)
        p.each([&](const Solid& s, float out) { const int i = k++; if (i == 0 || i == 1 || i == 4) return; const float h = s.roof(at - Vec { out, 0, 0 }); if (h >= 0 && h > best && h <= from.z) { best = top = h; met(FRAME, -1); m.solid = i; } });
        return true;
    }
    bool spot(const World& w, int me, int note, Vec& at) const override { // (so that other mallets find it: a row of them on a drum of pins)
        note = home(note);
        const Put& p = w.put[me]; Vec q = lies(note - LOW); if (missing(p) >> (note - LOW) & 1) q.y = rail(sharp(note - LOW), sharp(note - LOW) ? 1 : -1, q.x); // (where it is gone, the rail that carried it)
        const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        at = { p.x + c * q.x - s * q.y, p.y + s * q.x + c * q.y, 0 };
        return true;
    }
    void knocked(World& w, float how) override { const uint32_t n = ++b.blows; if (!w.silent) frame.hit(0.3f * how, 0, 0.7f, 0, n); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD), hears = w.dial(D::HEARS) * 0.01f;
        std::array<float, STEP> near {};
        if (hears > 0) near = w.heard(w.me().place({ 0, 0, 82 }), std::max(0.6f, 0.4f * gain));
        for (int i = 0; i < n; ++i) {
            float l = 0, r = 0;
            for (Due& d : due) if (d.wait >= 0 && d.wait-- == 0) ring(d.bar, d.c, d.s, d.kick);
            if (clatter > 0) {
                float sum = 0;
                for (auto& q : slabs) sum += q.tick();
                l = r = sum;
                if (--clatter == 0) for (auto& q : slabs) q = {};
            }
            bars.tick([&](int bar, float y) { const float side = (float(bar) / (BARS - 1) - 0.5f) * 0.5f; l += y * (1 - side); r += y * (1 + side); });
            const int at = std::min(STEP - 1, w.into + i);
            const float x = hears * std::clamp(0.5f * (in.l[0][i] + in.r[0][i]) + near[size_t(i)], -2.f, 2.f);
            float hum[1] = { 0 };
            if (hums || std::fabs(x) > 1e-6f) { hums = true; wood.free(nullptr, 0); const unit::Real e = x; wood.step(&e, 1, hum, 1, false); }
            const float f = 0.2f * frame.tick(at) + 0.3f * air.tick(at, 0.8f * x) + 0.3f * hum[0] + 0.12f * (brass[0].tick(at) + brass[1].tick(at));
            if (w.thrown()) w.conduct(i,.95f*(l+r) + .36f*f);
            const bool flown = w.flying();
            const auto held = [flown](float z) { if (flown) return z; const float a = std::fabs(z); return a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z); };
            out.l[0][i] = held((l + f) * gain); out.r[0][i] = held((r + f) * gain);
        }
        if (w.ends(n)) { frame.settle(); air.settle(); if (hums) { wood.still(); if (wood.energy() < 1e-11) { hums = false; wood.rest(); } } for (Rung& q : brass) q.settle(); }
    }
    bool quiet() const override { for (const Due& d : due) if (d.wait >= 0) return false; return !clatter && bars.still() && frame.quiet() && air.quiet() && !hums && brass[0].quiet() && brass[1].quiet(); }
    int tell(float* to) const override {
        for (int i = 0; i < HANDS; ++i) { to[i] = b.at[i]; to[HANDS + i] = b.hits[i]; }
        to[8] = b.how; to[9] = 0;
        for (float t : b.fall) to[9] += t > 0;
        to[10] = b.rack; to[11] = b.pipes;
        return 12;
    }
    // a bar: 0..99 how far its cords have given; 100..200 on its way down; 255 on the floor
    int more(uint8_t* to, int most) const override {
        if (most < BARS) return 0;
        for (int i = 0; i < BARS; ++i) to[i] = b.fall[i] >= DOWN ? 255 : b.fall[i] > 0 ? uint8_t(100 + 100 * b.fall[i] / DOWN) : uint8_t(99 * b.loose[i]);
        return BARS;
    }
};

} // namespace tabletop
} // namespace s88
