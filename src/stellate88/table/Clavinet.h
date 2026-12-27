// The clavinet (ui/table/things/clavinet). In C++ and not in SPL because its strings are the engine's own (StruckKeys.cpp, the CLAVINET),
// each kept moving partial by partial, and the switches, the mute and a finger act on them while they ring. Here is what stands round
// them on the table: which key and which string lies where, what holds a key down, and what the yarn has stopped.
//
//   a key     goes down and its rubber tip pins the string to the anvil: it rings between there and the bridge. Up, the string is one
//             long one again, and the yarn at its other end stops it
//   a string  that is plucked while its key is down rings on. With the key up the yarn has it, and it is a short dull knock
//   a blow    on the keys plays those that are under it. On the strings it plucks them. On the case it shakes what rings
//   a wrench  turns the pin of a string, and it stays there until the round begins again
#pragma once
#include "World.h"
#include "../ClavHarp.h"
#include "../Kinds.h"
#include "../Model.h"

namespace s88 {
namespace tabletop {

class Clavinet : public Thing {
    using D = dials::clavinet;
    static constexpr int LOW = 29, KEYS = 60, VOICES = 14; // (F1 to E6)
    static_assert(MOST_MORE >= KEYS);
public:
    // cm, x from the player to the back, y from the bass to the treble (look.js has the same; the harp itself is in ClavHarp.h). The keys,
    // where they turn, how high the strings and the keys are
    static constexpr float FRONT = -18.5f, BACK = -5, HINGE = 4, OVER = 8.5f, TOP = 12.6f, APART = clavharp::APART, ANVIL = clavharp::ANVIL;
    static float across(float key) { return clavharp::across(key); }

private:
    struct Body {
        float hold[KEYS] = {};     // s that a weight, not a finger, still holds the key down
        float off[KEYS] = {};      // cents its pin was turned or knocked
        float swing[KEYS] = {};    // how far its string goes, 0..1, for the picture: what it was given, dying away
        float rest[KEYS] = {};     // how hard a finger lies on the string
        float jolt = 0, wet = 0;   // the case, struck; water in the rubber
        uint32_t strokes = 0;
    } b;
    static_assert(sizeof(Body) <= 1024);
    struct alignas(16) Voice {
        unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        int key = -1;              // which string, -1 none
        bool open = false, goes = false; // plucked with its key up; struck again, and on its way out
        float fade = 1;
        double hz = 440;
        uint32_t born = 0;
    };
    std::vector<Voice> voices;
    Op op;
    double sr = 48000;
    uint32_t born = 0, grain = 0;
    float shake = 0, going = 1, loud = 0;
    uint32_t bits[4] = {};

    bool down(int i) const { const int n = LOW + i; return (bits[n >> 5] >> (n & 31) & 1) || b.hold[i] > 0; }
    void pressed(const World& w) { for (int k = 0; k < 4; ++k) bits[k] = w.chosen == w.self ? w.down[k] : 0; }
    static const kind::Model& model() { return kind::STRUCK_CLAVINET; }
    kind::Ctl ctl(const Voice& v, bool held) {
        op.breath = std::max(mute, b.rest[v.key] > 0 ? 45 + 50 * b.rest[v.key] : 0.f);
        kind::Ctl c;
        c.op = &op; c.hz = v.hz; c.key = v.hz; c.sr = sr; c.n = STEP; c.note = LOW + v.key; c.held = held;
        c.pos = c.posY = c.posZ = 0.5f;
        return c;
    }
    float mute = 0;
    // a string set going: by its tip (at < 0), or plucked so far along it from the anvil
    void sound(World& w, int i, float how, float at) {
        ++b.strokes;
        b.swing[i] = std::max(b.swing[i], std::min(1.f, 0.25f + 0.75f * how));
        if (w.silent || voices.empty()) return;
        Voice *to = nullptr;
        for (Voice& v : voices) if (v.key == i && !v.goes) v.goes = true; // (its string is taken by the new stroke)
        for (Voice& v : voices) if (v.key < 0) { to = &v; break; }
        if (!to) for (Voice& v : voices) if (!to || (v.goes && !to->goes) || (v.goes == to->goes && !down(v.key) && down(to->key)) || (v.goes == to->goes && down(v.key) == down(to->key) && v.born < to->born)) to = &v;
        std::memset(to->st, 0, sizeof to->st);
        std::memset(to->buf, 0, sizeof to->buf);
        to->key = i; to->goes = false; to->fade = 1; to->born = ++born; to->open = at >= 0 && !down(i);
        to->hz = World::hertz(float(LOW + i) + b.off[i] * 0.01f);
        kind::Ctl c = ctl(*to, true);
        c.vel = std::clamp(how, 0.02f, 1.f);
        c.seed = c.dice = (b.strokes * 7919u + uint32_t(i) * 31u) | 1u;
        c.loose = 0.8f; // (no two strokes are quite alike)
        if (at >= 0) { c.pos = 0.36f; c.posY = std::clamp(0.15f + 1.4f * std::min(at, 1 - at), 0.f, 1.f); }
        model().start({ to->buf, to->st }, c);
    }
    int keyAt(float y) const { return int(std::floor(y / APART + (KEYS - 1) * 0.5f + 0.5f)); }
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
    void lands(World& w, Vec p, float force, float wide, float secs) {
        if (std::fabs(p.y) < 57 && p.x > FRONT - 1 && p.x < 18.5f) {
            if (p.x < HINGE + 0.6f && std::fabs(p.y) < across(LOW + KEYS - 1) + 1.5f) { // (as much of the keyboard as it covers: a fist is a cluster)
                const int from = std::clamp(keyAt(p.y - wide * 0.5f), 0, KEYS - 1), to = std::clamp(keyAt(p.y + wide * 0.5f), 0, KEYS - 1);
                for (int i = from; i <= to; ++i) { b.hold[i] = std::max(b.hold[i], secs); sound(w, i, force, -1); }
                return;
            }
            float at = 0.5f;
            const int i = stringAt(p.x, p.y, at);
            if (i >= 0) {
                const int half = std::min(3, int(wide * 0.5f / APART));
                for (int k = std::max(0, i - half); k <= std::min(KEYS - 1, i + half); ++k) {
                    sound(w, k, force, at);
                    if (force > 0.7f) b.off[k] = std::clamp(b.off[k] - 18 * (force - 0.7f) * World::some(b.strokes * 31u), -300.f, 300.f); // (its pin gives a little)
                }
                b.jolt = std::min(1.f, b.jolt + 0.4f * force);
                return;
            }
        }
        jolted(w, force);
    }
    void jolted(World& w, float how) {
        b.jolt = std::min(1.f, b.jolt + how);
        if (w.silent) return;
        shake = std::min(1.f, shake + how);
        for (int k = 0; k < 3 && how > 0.08f; ++k) { // (the strings nobody plays knock against their yarn)
            const int i = int(World::some(b.strokes * 97u + uint32_t(k)) * KEYS) % KEYS;
            if (!down(i)) sound(w, i, 0.35f * how, 0.4f);
        }
    }
    static float forceOf(float grams, float speed) { return std::clamp(std::sqrt(grams * speed * speed / 1.6e6f), 0.03f, 1.f); }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; voices.assign(VOICES, Voice {}); going = float(s88m::exp(-1 / (0.004 * rate)));
        op.type = OP_STRUCK; op.wave = 3; op.damp = 50;
    }
    void reset() override { for (Voice& v : voices) v.key = -1; shake = loud = 0; born = grain = 0; }
    void begin(World&) override { b = {}; }
    void seam(World&) override { std::fill_n(b.off, KEYS, 0.f); b.strokes = 0; }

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
        mute = w.dial(D::MUTE);
        const auto on = [&](int k) { return w.dial(k) > 0.5f; };
        op.cons = float((on(D::BOTH) ? 2 : 0) + (on(D::OTHER) ? 1 : 0)) * 25 + 10;
        const int up = (on(D::SOFT) ? 8 : 0) + (on(D::MEDIUM) ? 4 : 0) + (on(D::TREBLE) ? 2 : 0) + (on(D::BRILLIANT) ? 1 : 0);
        op.sub = float(15 - up) * 6.25f + (up < 15 ? 3 : 0);
        op.dens = std::min(100.f, w.dial(D::TIP) + 45 * b.wet);
        op.snap = w.dial(D::KNOCK);
    }

    void key(World& w, int note, float how) override {
        const int i = note - LOW;
        if (i >= 0 && i < KEYS) sound(w, i, how, -1);
    }
    void hand(World& w, Touch what, int part, float at, float how) override {
        if (what == HIT) { jolted(w, how); return; }
        const int i = part - LOW;
        if (i < 0 || i >= KEYS) return;
        if (what == PLUCK) sound(w, i, 0.25f + 0.65f * how, at);
        else b.rest[i] = how;
    }
    bool struck(World& w, const Blow& q) override {
        const Vec p = w.me().local(q.at);
        if (q.with == WRENCH) { // (a quarter turn of a pin is half a semitone)
            float at = 0; int i = stringAt(p.x, p.y, at);
            if (i < 0) i = std::clamp(keyAt(p.y), 0, KEYS - 1);
            b.off[i] = std::clamp(b.off[i] + 50 * q.twist, -300.f, 300.f);
            return true;
        }
        lands(w, p, forceOf(q.grams, q.speed), q.wide, 0.12f);
        return true;
    }
    bool spot(const World& w, int me, int note, Vec& at) const override {
        if (note < LOW || note >= LOW + KEYS) return false;
        const Put& p = w.put[me];
        const float x = BACK - 4, y = across(float(note)), c = s88m::cos(p.turn), s = s88m::sin(p.turn);
        at = { p.x + x * c - y * s, p.y + x * s + y * c, TOP };
        return true;
    }
    void knocked(World& w, float how) override { if (how > 0.02f) jolted(w, 0.6f * how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 40); }
    bool meets(World& w, Loose& q) override {
        if (q.v.z < -25) lands(w, w.me().local(q.at), forceOf(q.grams * 14, -q.v.z), q.r, 0.1f); // (it is light, and all of it goes into one key)
        return false;
    }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const float gain = 0.16f * w.dial(D::LOUD);
        if (w.into == 0) pressed(w); // (a key may have gone down since the step was taken)
        if (w.into == 0) for (Voice& v : voices) if (v.key >= 0) {
            if (v.fade < 1e-4f || model().done({ v.buf, v.st })) { v.key = -1; continue; }
            model().block({ v.buf, v.st }, ctl(v, !v.open && down(v.key)));
        }
        for (int i = 0; i < n; ++i) {
            shake *= 0.9985f; if (shake < 1e-5f) shake = 0;
            const float push = 6 * shake * (World::some(++grain) - 0.5f); // (a blow on the case shakes the harp)
            float y = 0;
            for (Voice& v : voices) if (v.key >= 0) {
                if (v.goes) v.fade *= going;
                y += model().tick({ v.buf, v.st }, push) * v.fade;
            }
            y *= gain;
            if (std::fabs(y) > 1.6f) y = std::copysign(1.6f + 1.4f * s88m::tanh((std::fabs(y) - 1.6f) / 1.4f), y);
            loud = std::max(loud * 0.9997f, std::fabs(y));
            out.l[0][i] = out.r[0][i] = y;
        }
        if (loud < 1e-6f) loud = 0;
    }
    bool quiet() const override { for (const Voice& v : voices) if (v.key >= 0) return false; return true; }
    int tell(float* to) const override {
        int many = 0; for (int i = 0; i < KEYS; ++i) many += down(i);
        to[0] = std::min(1.f, loud); to[1] = float(many); to[2] = b.jolt; to[3] = b.wet;
        return 4;
    }
    // a key: how far its string swings, 0..63, 64 if it is down, 128 if a finger lies on its string
    int more(uint8_t* to, int most) const override {
        if (most < KEYS) return 0;
        for (int i = 0; i < KEYS; ++i) to[i] = uint8_t(int(b.swing[i] * 63) | (down(i) ? 64 : 0) | (b.rest[i] > 0 ? 128 : 0));
        return KEYS;
    }
};

} // namespace tabletop
} // namespace s88
