// The clavinet (ui/table/things/clavinet). In C++ and not in SPL because its strings are the engine's own (StruckKeys.cpp, the CLAVINET),
// each kept moving partial by partial, and the switches, the mute and a finger act on them while they ring. Here is what stands round
// them on the table: which key and which string lies where, what holds a key down, and what the yarn has stopped.
//
//   a key     goes down and its rubber tip pins the string to the anvil: it rings between there and the bridge. Up, the string is one
//             long one again, and the yarn at its other end stops it
//   a string  that is plucked while its key is down rings on. With the key up the yarn has it, and it is a short dull knock
//   a blow    on the keys plays those that are under it, white or black. On the strings it plucks them. On the case it shakes what rings
//   what sounds near it sets the free strings going, and the pickups hear them (ClavStrings.h). So they hear its own loudspeaker, the way out, too: near and
//             loud enough, a string that is held howls, and the loudspeaker's own limit is how loud
//   a wrench  turns the pin that is under it, at the front, and it stays there until the round begins again. Elsewhere it finds nothing
#pragma once
#include "Played.h"
#include "Rung.h"
#include "ClavStrings.h"
#include "../ClavHarp.h"
#include "../Kinds.h"
#include "../Model.h"
#include "Under.h"

namespace s88 {
namespace tabletop {

class Clavinet : public Thing {
    using D = dials::clavinet;
    static constexpr int LOW = 29, KEYS = 60, VOICES = 14; // (F1 to E6)
    static_assert(MOST_MORE >= KEYS + 8);
public:
    // cm, x from the player to the back, y from the bass to the treble (look.js has the same; the harp itself is in ClavHarp.h). The keys,
    // where they turn, how high the strings and the keys are
    static constexpr float FRONT = -18.5f, BACK = -5, HINGE = 4, OVER = 8.5f, TOP = 12.6f, LEGS = 60, APART = clavharp::APART, ANVIL = clavharp::ANVIL;
    static float across(float key) { return clavharp::across(key); }
    // the keys as a hand meets them: the white ones side by side, and between them the black ones, short, higher, and not quite in the middle
    static constexpr float WHITE = 2.35f, SHARPS = BACK - 9, HALF = 0.62f, RAISED = 1.1f, PINS = -15.6f;
    static bool black(int note) { return 0x54a >> (note % 12) & 1; }
    static float middle(int note) {
        static constexpr int8_t AT[12] = { 0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6 };
        static constexpr float SKEW[12] = { 0, -0.28f, 0, 0.28f, 0, 0, -0.34f, 0, 0, 0, 0.34f, 0 };
        return (float(note / 12 * 7 + AT[note % 12] - 34) + (black(note) ? 0.5f : 0.f)) * WHITE + SKEW[note % 12];
    }
    // the key that is under a place, -1 beside them. Behind the board each is a channel over its own string, and those are all as wide
    static int keyAt(float x, float y) {
        if (x > BACK) { const int i = int(std::floor(y / APART + (KEYS - 1) * 0.5f + 0.5f)); return i < 0 || i >= KEYS ? -1 : i; }
        int best = -1; float d = WHITE * 0.5f + 0.1f;
        for (int i = 0; i < KEYS; ++i) {
            const float off = std::fabs(y - middle(LOW + i));
            if (black(LOW + i)) { if (x > SHARPS && off < HALF) return i; }
            else if (off < d) { d = off; best = i; }
        }
        return best;
    }
    // where the pin of a string stands: at the front, under the keys
    static float pinAt(int note) { return across(float(note)); } // (from the rail behind the yarn each string goes to a pin under its own key)

private:
    struct Body {
        float hold[KEYS] = {};     // s that a weight, not a finger, still holds the key down
        float off[KEYS] = {};      // cents its pin was turned or knocked
        float swing[KEYS] = {};    // how far its string goes, 0..1, for the picture: what it was given, dying away
        float rest[KEYS] = {};     // how hard a finger lies on the string
        float jolt = 0, wet = 0;   // the case, struck; water in the rubber
        uint32_t strokes = 0;
        uint64_t dead = 0;         // keys whose tip is knocked off: they go down, and pin nothing
    } b;
    static_assert(sizeof(Body) <= 1024);
    struct alignas(16) Voice {
        unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        int key = -1;              // which string, -1 none
        bool open = false, goes = false; // plucked with its key up; struck again, and on its way out
        float fade = 1, loud = 1, even = 1, want = 1; // how loud, and how far the panel lifts it
        double hz = 440;
        uint32_t born = 0;
        int wait = 0, last = 0;    // samples until it begins; and until it begins to go, once it is struck again
    };
    std::vector<Voice> voices;
    ClavStrings strung;
    std::vector<float> went;       // what the loudspeaker plays, until it is here
    size_t head = 0; float away = 0, close = 0;
    uint64_t pinned = 0; int turn = 0;
    Tails tails;                   // the ends of those whose place another took
    Op op;
    double sr = 48000;
    uint32_t born = 0, grain = 0;
    float shake = 0, going = 1, loud = 0;
    uint32_t bits[4] = {};

    bool down(int i) const { const int n = LOW + i; return (bits[n >> 5] >> (n & 31) & 1) || b.hold[i] > 0; }
    using Thing::pressed;
    void pressed(const World& w) { for (int k = 0; k < 4; ++k) bits[k] = w.chosen == w.self ? w.down[k] : 0; }
    // How hard a tip comes down for how hard its key was struck: the lever and the rubber take the edge off both ends. A soft one
    // still pins its string, and a hard one bites without barking
    static float touch(float how) { constexpr float USUAL = 100 / 127.f; return USUAL + (how - USUAL) * (how > USUAL ? 0.5f : 0.66f); }
    // Two pickups set against each other hear little, the less the nearer they are to being in one place: the panel makes up for it
    float evens(int i) const { return against ? 1.0f + 2.1f * clavharp::place(float(LOW + i)) : 1.f; }
    static const kind::Model& model() { return kind::STRUCK_CLAVINET; }
    kind::Ctl ctl(const Voice& v, bool held) {
        op.breath = std::max(mute, b.rest[v.key] > 0 ? 45 + 50 * b.rest[v.key] : 0.f);
        kind::Ctl c;
        c.op = &op; c.hz = v.hz; c.key = v.hz; c.sr = sr; c.n = STEP; c.note = LOW + v.key; c.held = held;
        c.pos = c.posY = c.posZ = 0.5f;
        return c;
    }
    float mute = 0, fuller = 0, low = 0, slow = 0, lows = 0; // fuller: how much of the lows the panel gives back, low: those
    bool against = false;
    // a string set going: by its tip (at < 0), or plucked so far along it from the anvil. when: samples into the step, -1 at once
    void sound(World& w, int i, float how, float at, float when = -1) {
        ++b.strokes;
        b.swing[i] = std::max(b.swing[i], std::min(1.f, 0.25f + 0.75f * how));
        const int wait = std::clamp(int(when), 0, STEP - 1);
        if (w.silent || (when >= 0 && w.unheard(wait)) || voices.empty()) return;
        if (at >= 0 && !down(i) && w.dial(D::YARN) < 0.5f) strung.given(i, 0.4f * how, at);
        Voice *to = nullptr;
        int after = -1;
        for (Voice& v : voices) if (v.key == i && !v.goes) { if (v.wait > wait) after = v.wait; else { v.goes = true; v.last = wait; } } // (its string is taken by the later stroke)
        for (Voice& v : voices) if (v.key < 0) { to = &v; break; }
        if (!to) for (Voice& v : voices) if (!to || (v.goes && !to->goes) || (v.goes == to->goes && !down(v.key) && down(to->key)) || (v.goes == to->goes && down(v.key) == down(to->key) && v.born < to->born)) to = &v;
        if (to->key >= 0 && to->fade > 1e-3f) { // (its place is taken: what it still had dies away beside the new one)
            Voice& v = *to; const kind::Ctl c = ctl(v, !v.open && down(v.key));
            tails.take(0, [&](int n) { if ((n -= v.wait) < 0) return 0.f; if (n % STEP == 0) model().block({ v.buf, v.st }, c); return model().tick({ v.buf, v.st }, 0) * v.fade * v.loud * v.even; });
        }
        std::memset(to->st, 0, sizeof to->st);
        std::memset(to->buf, 0, sizeof to->buf);
        to->key = i; to->goes = after >= 0; to->last = std::max(0, after); to->fade = 1; to->born = ++born; to->wait = wait; to->open = at >= 0 && !down(i);
        to->hz = World::hertz(float(LOW + i) + b.off[i] * 0.01f);
        kind::Ctl c = ctl(*to, true);
        c.vel = std::clamp(at < 0 ? touch(how) : how, 0.02f, 1.f);
        to->loud = at < 0 ? std::min(1.f, 0.55f + 0.57f * how) : 1; to->even = to->want = evens(i);
        c.seed = c.dice = (b.strokes * 7919u + uint32_t(i) * 31u) | 1u;
        c.loose = 0.8f; // (no two strokes are quite alike)
        if (at >= 0) { c.pos = 0.36f; c.posY = std::clamp(0.15f + 1.4f * std::min(at, 1 - at), 0.f, 1.f); }
        op.snap = w.dial(D::KNOCK) * std::min(1.f, 0.25f + 0.95f * how); // (a soft touch lands softly, and lets go so)
        model().start({ to->buf, to->st }, c);
        if (w.into) model().block({ to->buf, to->st }, c); // (the rest of a step that has begun)
    }
    // the string nearest to a place, and how far along it from the anvil; -1 off them
    int stringAt(float x, float y, float& at) const {
        int best = -1; float d = 1;
        for (int i = 0; i < KEYS; ++i) {
            const auto way = clavharp::way(float(LOW + i));
            const float dx = x - ANVIL, dy = y - across(float(LOW + i)), along = dx * way.x + dy * way.y, off = std::fabs(dy * way.x - dx * way.y), l = clavharp::length(float(LOW + i));
            if (off < d && along > -2 && along < l + 1) { d = off; best = i; at = std::clamp(along / l, 0.02f, 0.98f); }
        }
        return best;
    }
    // something comes down there: on keys, on strings or on the case
    void lands(World& w, Vec p, float force, float wide, float secs, float when = -1) {
        const float half = wide * 0.5f;
        const int under = p.x > FRONT - 1 && p.x < HINGE + 0.6f ? keyAt(p.x, p.y) : -1;
        if (under >= 0) {
            const auto goes = [&](int i) { b.hold[i] = std::max(b.hold[i], secs); sound(w, i, force, -1, when); };
            goes(under);
            // (and as much of the keyboard as it covers: a fist is a cluster. What is narrow stays on the key that it met)
            for (int i = 0; half > 1.2f && i < KEYS; ++i) if (i != under) {
                const bool channel = p.x > BACK;
                if (std::fabs(p.y - (channel ? across(float(LOW + i)) : middle(LOW + i))) < half && (channel || !black(LOW + i) || p.x + half > SHARPS)) goes(i);
            }
            return;
        }
        float at = 0.5f;
        const int i = p.x < 18.5f && p.x > HINGE ? stringAt(p.x, p.y, at) : -1;
        if (i >= 0) {
            const int side = std::min(3, int(half / APART));
            const int from = std::max(0, i - side), to = std::min(KEYS - 1, i + side);
            const float each = force / std::sqrt(float(to - from + 1)); // (they share the blow)
            for (int k = from; k <= to; ++k) {
                sound(w, k, each, at, when);
                if (force > 0.7f) b.off[k] = std::clamp(b.off[k] - 18 * (force - 0.7f) * World::some(b.strokes * 31u), -300.f, 300.f); // (its pin gives a little)
            }
            b.jolt = std::min(1.f, b.jolt + 0.4f * force);
            return;
        }
        jolted(w, force, when);
    }
    void jolted(World& w, float how, float when = -1) {
        b.jolt = std::min(1.f, b.jolt + how);
        if (!w.silent && !(when >= 0 && w.unheard(int(when)))) shake = std::min(1.f, shake + how);
        const uint32_t n = ++b.strokes;
        for (uint32_t k = 0; k < 3 && how > 0.08f; ++k) { // (the strings nobody plays knock against their yarn)
            const int i = int(World::some(n * 97u + k) * KEYS) % KEYS;
            if (!down(i)) sound(w, i, 0.35f * how, 0.4f, when);
        }
    }
    static float forceOf(float grams, float speed) { return std::clamp(std::sqrt(grams * speed * speed / 1.6e6f), 0.03f, 1.f); }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; voices.assign(VOICES, Voice {}); strung.provision(rate); went.assign(size_t(rate * 0.02) + 64, 0.f); going = float(s88m::exp(-1 / (0.004 * rate))); tails.rest(); slow = float(1 - std::exp(-1 / (0.004 * rate))); lows = float(1 - std::exp(-6.2831853 * 240 / rate));
        op.type = OP_STRUCK; op.wave = 3; op.damp = 50;
    }
    void reset() override { for (Voice& v : voices) v.key = -1; tails.rest(); strung.rest(); std::fill(went.begin(), went.end(), 0.f); head = 0; away = close = 0; pinned = 0; shake = loud = low = 0; fuller = 0; born = grain = 0; }
    void begin(World&) override { b = {}; }
    void seam(World&) override { std::fill_n(b.off, KEYS, 0.f); b.strokes = 0; b.dead = 0; }

    void step(World& w) override {
        pressed(w);
        const float held = 1 - w.dt / (0.35f + 0.9f * (1 - w.dial(D::MUTE) * 0.01f)), stopped = 1 - w.dt / 0.03f, muted = 1 - w.dt * 0.15f * w.dial(D::MUTE);
        for (int i = 0; i < KEYS; ++i) {
            b.hold[i] = std::max(0.f, b.hold[i] - w.dt);
            b.swing[i] *= down(i) && b.rest[i] <= 0 ? held * muted : stopped;
            World::settle(b.swing[i]);
        }
        b.jolt *= 1 - 9 * w.dt; World::settle(b.jolt);
        b.wet *= 1 - w.dt / 25; World::settle(b.wet);
        // ---- the panel, as the model has it
        mute = w.dial(D::MUTE) * (1 - 0.0034f * w.dial(D::MUTE)); // (all the way in, a thud of a seventh of a second: its note is still in it)
        const auto on = [&](int k) { return w.dial(k) > 0.5f; };
        against = on(D::BOTH) && on(D::OTHER);
        op.cons = float((on(D::BOTH) ? 2 : 0) + (on(D::OTHER) ? 1 : 0)) * 25 + 10;
        const int up = (on(D::SOFT) ? 8 : 0) + (on(D::MEDIUM) ? 4 : 0) + (on(D::TREBLE) ? 2 : 0) + (on(D::BRILLIANT) ? 1 : 0);
        op.sub = float(15 - up) * 6.25f + (up < 15 ? 3 : 0);
        op.dens = std::min(100.f, w.dial(D::TIP) + 45 * b.wet);
        op.snap = w.dial(D::KNOCK);
        if (w.silent || (++turn & 3)) return;
        // ---- what is free to answer
        const bool yarn = on(D::YARN);
        strung.panel((on(D::BOTH) ? 2 : 0) + (on(D::OTHER) ? 1 : 0), (on(D::SOFT) ? 8 : 0) + (on(D::MEDIUM) ? 4 : 0) + (on(D::TREBLE) ? 2 : 0) + (on(D::BRILLIANT) ? 1 : 0), mute, b.wet > 0.5f);
        for (int i = 0; i < KEYS; ++i) {
            const bool is = down(i), had = pinned >> i & 1;
            strung.string(i, is ? 1 : yarn ? 0 : 2, b.off[i], std::max(b.rest[i], mute * 0.01f));
            // (with no yarn to stop it, it goes on when its key is let go)
            if (had && !is && !yarn) strung.given(i, 0.5f * (1 - 0.01f * mute) * b.swing[i], 0.12f);
            pinned = is ? pinned | uint64_t(1) << i : pinned & ~(uint64_t(1) << i);
        }
        strung.settle();
    }

    void key(World& w, int note, float how) override {
        const int i = note - LOW;
        if (i >= 0 && i < KEYS && !sung(w) && (b.dead >> i & 1)) { jolted(w, 0.07f * how); return; }
        if (i >= 0 && i < KEYS && !sung(w)) {
            sound(w,i,how,-1);
        } // (what plays beside it only holds its keys down)
    }
    void hand(World& w, Touch what, int part, float at, float how) override {
        if (what == HIT) { jolted(w, how); return; }
        const int i = part - LOW;
        if (i < 0 || i >= KEYS) return;
        if (what == PLUCK) sound(w, i, 0.25f + 0.65f * how, at);
        else b.rest[i] = how;
    }
    bool struck(World& w, const Blow& q) override {
        if (q.press > 0) return true;
        const Vec p = w.me().local(q.met.on && q.with != WRENCH ? q.met.at : q.at); // (where it met it, not where it was meant to end)
        if (q.with == WRENCH) { // (a quarter turn of a pin is half a semitone)
            int i = q.key >= LOW && q.key < LOW + KEYS ? q.key - LOW : -1; float d = 0.75f;
            for (int k = 0; i < 0 && k < KEYS && std::fabs(p.x - PINS) < 1.9f; ++k) if (const float off = std::fabs(p.y - pinAt(LOW + k)); off < d) { d = off; i = k; }
            if (i < 0) return true;
            b.off[i] = std::clamp(b.off[i] + 50 * q.twist, -300.f, 300.f);
            if (b.swing[i] < 0.05f) sound(w, i, 0.22f, 0.4f, q.when); // (the string creaks over the rail: under the yarn, a short knock with its new note in it)
            return true;
        }
        if (std::fabs(w.me().direction(q.way).z) < 0.7f) jolted(w, 0.7f * forceOf(q.grams, q.speed), q.when); // (against a leg, or the case)
        else {
            float wide = q.wide;
            if (q.body >= 0) { const Sole f = footprint(*w.bodies, w.bodies->of(q.body), w.bodies->stood(w, w.self), 2, [](Vec) { return true; }); wide = std::max(wide, f.y1 - f.y0); }
            lands(w, p, forceOf(q.grams, q.speed), wide, 0.12f, q.when);
        }
        // (what falls on its keys takes their tips off, and what falls on its case shakes the pins loose under it: they are small iron ones in a light frame)
        if (q.body >= 0 && q.joules() > 15) {
            const float half = std::max(q.wide, 12.f) * 0.5f, more = std::min(1.f, q.joules() / 120); const bool keys = p.x > FRONT - 1 && p.x < HINGE + 0.6f;
            for (int i = 0; i < KEYS; ++i) {
                const float off = std::fabs(p.y - middle(LOW + i)); const uint32_t n = q.n + uint32_t(i) * 31u;
                if (keys && off < half && World::some(n) < 0.35f + 0.6f * more) b.dead |= uint64_t(1) << i;
                else if (off < (keys ? 25.f : 50.f)) b.off[i] = std::clamp(b.off[i] - (keys ? 60.f : 220.f) * more * (1 - off / 60) * World::some(n + 7u), -300.f, 300.f);
            }
        }
        return true;
    }
    bool spot(const World& w, int me, int note, Vec& at) const override {
        if (note < LOW || note >= LOW + KEYS) return false;
        const Put& p = w.put[me];
        const bool high = black(note);
        const float x = high ? BACK - 5 : FRONT + 3, y = middle(note), c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        at = { p.x + x * c - y * s, p.y + x * s + y * c, LEGS + TOP + (high ? RAISED : 0.f) };
        return true;
    }
    int pins(const World& w, int me, Vec near, float far, Pin* to, int most) const override {
        const Put& p = w.put[me];
        const Vec q = p.local(near);
        const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        int n = 0;
        for (int note = LOW; note < LOW + KEYS && n < most; ++note) {
            const float y = pinAt(note);
            if (std::hypot(PINS - q.x, y - q.y) < far) to[n++] = { { p.x + PINS * c - y * s, p.y + PINS * s + y * c, LEGS + TOP }, note, 0 };
        }
        return n;
    }
    void transmitted(World&, const Blow& q, float dv) override {
        for (int i = 0; i < KEYS; ++i) if (strung.free >> i & 1)
            strung.given(i,.17f*dv,.1f+.8f*World::some(q.n+uint32_t(i)*37u));
    }
    void knocked(World& w, float how) override { if (how > 0.02f) jolted(w, 0.6f * how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 40); }
    bool meets(World& w, Loose& q) override {
        if (q.v.z < -25) lands(w, w.me().local(q.at), forceOf(q.grams * 14, -q.v.z), q.r, 0.1f); // (it is light, and all of it goes into one key)
        return false;
    }

    // its loudspeaker: the way out, if a string leads there. How loud it is here (cm from the case, not from its middle), and how far
    void speaker(const World& w, float& level, float& far) const {
        level = 0; far = 0;
        for (int i = 0; i < w.things; ++i) if ((w.led[w.self] >> i & 1) && w.put[i].kind && std::strcmp(w.put[i].kind->id, "out") == 0) {
            const Vec p = w.me().local({ w.put[i].x, w.put[i].y, 0 });
            far = std::hypot(std::max(0.f, std::fabs(p.x) - 19.5f), std::max(0.f, std::fabs(p.y) - 60)); level = 30 / (14 + far);
        }
    }
    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = 0.16f * w.dial(D::LOUD), hears = w.dial(D::HEARS) * 0.01f, answers = 0.4f * w.dial(D::LOUD);
        std::array<float, STEP> air {};
        float near = 0, far = 0;
        if (hears > 0 && (strung.free || !strung.quiet())) { air = w.heard(w.me().place({ 5, 0, LEGS + OVER }), std::max(0.5f, answers)); speaker(w, near, far); }
        far = std::min(float(went.size()) - 8, STEP + far * float(sr) / 34300);
        if (w.into == 0) pressed(w); // (a key may have gone down since the step was taken)
        if (w.into == 0) for (Voice& v : voices) if (v.key >= 0) {
            if (v.fade < 1e-4f || model().done({ v.buf, v.st })) { v.key = -1; continue; }
            v.want = evens(v.key);
            v.hz = World::hertz(float(LOW + v.key) + b.off[v.key] * 0.01f); // (its pin may have been turned)
            model().block({ v.buf, v.st }, ctl(v, !v.open && down(v.key)));
        }
        for (int i = 0; i < n; ++i) {
            shake *= 0.9985f; if (shake < 1e-5f) shake = 0;
            const float push = 6 * shake * (World::some(++grain) - 0.5f); // (a blow on the case shakes the harp)
            float y = 0;
            for (Voice& v : voices) if (v.key >= 0) {
                const bool ends = v.goes && (v.last <= 0 || --v.last < 0);
                if (v.wait > 0) { --v.wait; continue; }
                if (ends) v.fade *= going;
                v.even += (v.want - v.even) * slow;
                y += model().tick({ v.buf, v.st }, push) * v.fade * v.loud * v.even;
            }
            tails.tick([&](int, float z) { y += z; });
            fuller += ((against ? 1.4f : 0.f) - fuller) * slow; low += (y - low) * lows; y += fuller * low;
            y *= gain;
            float reply;
            if (hears > 0) {
                close += (near - close) * slow; away += (far - away) * 0.002f;
                const float d = std::max(float(1), away); const int whole = int(d); const float part = d - float(whole); const size_t m = went.size();
                const float back = close * (went[(head + m - size_t(whole)) % m] * (1 - part) + went[(head + m - size_t(whole) - 1) % m] * part);
                // (the loudspeaker gives no more than it can, so a howl is as loud as a hard note and no louder)
                const float x = 0.5f * (in.l[0][i] + in.r[0][i]) + air[size_t(i)] + (std::fabs(back) > 1e-7f ? 0.25f * s88m::tanh(back / 0.25f) : 0.f);
                reply = strung.tick(hears * std::clamp(x, -2.f, 2.f));
            } else reply = strung.tick(0);
            y += answers * reply;
            if (w.thrown()) w.conduct(i,.19f*reply);
            if (std::fabs(y) > 1.6f) y = std::copysign(1.6f + 1.4f * s88m::tanh((std::fabs(y) - 1.6f) / 1.4f), y);
            loud = std::max(loud * 0.9997f, std::fabs(y));
            out.l[0][i] = out.r[0][i] = y;
            head = (head + 1) % went.size(); went[head] = y;
        }
        if (loud < 1e-6f) loud = 0;
        if (std::fabs(low) < 1e-9f) low = 0;
    }
    bool quiet() const override { for (const Voice& v : voices) if (v.key >= 0) return false; return strung.quiet() && tails.still(); }
    int tell(float* to) const override {
        int many = 0; for (int i = 0; i < KEYS; ++i) many += down(i);
        to[0] = std::min(1.f, loud); to[1] = float(many); to[2] = b.jolt; to[3] = b.wet;
        return 4;
    }
    // a key: how far its string swings, 0..63, 64 if it is down, 128 if a finger lies on its string. Then a bit for each whose tip is off
    int more(uint8_t* to, int most) const override {
        if (most < KEYS + 8) return 0;
        for (int i = 0; i < KEYS; ++i) to[i] = uint8_t(int(std::min(1.f, std::max(b.swing[i], 3 * strung.swing(i))) * 63) | (down(i) ? 64 : 0) | (b.rest[i] > 0 ? 128 : 0));
        for (int i = 0; i < 8; ++i) to[KEYS + i] = uint8_t(b.dead >> (8 * i));
        return KEYS + 8;
    }
};

} // namespace tabletop
} // namespace s88
