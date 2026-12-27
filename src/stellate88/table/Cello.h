// The cello (ui/table/things/cello). In C++ and not in SPL because it is the engine's own bowed string and body (Bowed.cpp), given what has been
// done to it as masses, slackness and air (Deeds.h).
//
//   the strings are four, and each goes on by itself when the bow has left it
//   the bow     is as long as a bow is. When it has been drawn to its end it turns, whether the note is over or not. Two notes that
//               touch are played on one stroke. Hair sticks and slips; a stick only scrapes; a saw has teeth
//   the fingers stop one string at a time, and a hand that shakes is a vibrato
//   the pegs    let a string down. It gives way more to the same bow, and at last it only growls
#pragma once
#include "Rung.h"
#include "../Deeds.h"
#include "../Kinds.h"
#include "../Model.h"

namespace s88 {
namespace tabletop {

class Cello : public Thing {
    using D = dials::cello;
    enum Takes { PENCIL, CUT, SAND };
    enum Bows { HAIR, STICK, SAW };
    static constexpr int STRINGS = 4, OPEN[STRINGS] = { 36, 43, 50, 57 };
    static constexpr float WEIGHS[STRINGS] = { 17, 9, 5.5f, 3 }, LONG = 0.69f; // grams to the metre, metres
    static constexpr Rung::Shape SHAPE[10] = { { 98, 0.16f, 1, 0 }, { 172, 0.13f, 0.9f, 1 }, { 214, 0.12f, 0.9f, 2 }, { 305, 0.09f, 0.7f, 1 }, { 418, 0.08f, 0.7f, 3 },
        { 590, 0.06f, 0.6f, 2 }, { 840, 0.05f, 0.5f, 4 }, { 1210, 0.04f, 0.4f, 5 }, { 1800, 0.03f, 0.3f, 6 }, { 2700, 0.02f, 0.2f, 7 } };
    static constexpr float HAIRS = 24; // cm either way from its middle
    struct Body {
        float bow = 0, way = 1;     // where the string crosses the bow, cm from its middle, and which way it is drawn
        float down = 0;             // how firmly it lies there
        float stop = 0, shakes = 0; // the finger, semitones over the nut; and how far into its vibrato
        int string = 0, note = -1;  // which one the bow is on, and what is held (-1 nothing)
        float vel = 0.7f;
        double since = 0;
        uint32_t played = 0, blows = 0;
    } b;
    struct alignas(16) Voice {
        unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        bool on = false, held = false, struck = false;
        int note = 60; float vel = 0.7f, heard = 0; uint32_t who = 1;
    };
    std::vector<Voice> voice;
    Deeds deeds[STRINGS];
    Op op;
    Rung wood;
    double sr = 48000, teeth = 0;
    float shake[STEP] = {}, tone = 0, joined = 0, snag = 0;
    uint32_t grain = 1;
    int clock = 0, since = 0, bow = HAIR;

    static int stringOf(int note) { int s = 0; while (s + 1 < STRINGS && note >= OPEN[s + 1]) ++s; return s; }
    float slack(const World& w, int s) const { return -w.dial(s == 0 ? D::PEGC : s == 1 ? D::PEGG : s == 2 ? D::PEGD : D::PEGA); }
    kind::Ctl ctl(const World& w, int s, int n) {
        const Voice& v = voice[size_t(s)];
        kind::Ctl c;
        c.op = &op; c.sr = sr; c.n = n; c.note = v.note; c.wave = op.wave;
        const float wide = w.dial(D::VIBRATO) * 0.01f * 0.45f * std::min(1.f, b.shakes * 2) * (v.note > OPEN[s] ? 1.f : 0.f);
        const double at = double(v.note) - double(slack(w, s)) + (s == b.string ? double(wide * s88m::sin(6.2831853f * 5.4f * b.shakes)) : 0.0);
        c.hz = c.key = 440 * s88m::exp2((at - 69) / 12);
        c.pos = w.dial(D::FORCE) * 0.01f; c.posY = w.dial(D::PLACE) * 0.01f; c.posZ = 0.504f + w.dial(D::SPEED) * 0.0038f;
        c.vel = v.vel; c.held = v.held; c.touch = 1; c.bowMotion = b.way; c.connection = joined; c.lifts = 0.8f;
        c.loose = 0.5f; c.player = 0.8f; c.handling = 0.3f; c.muted = w.dial(D::MUTE) > 0.5f;
        c.seed = c.dice = c.who = v.who | 1u; c.clock = double(w.now) / sr;
        c.played = b.played; c.struck = v.struck; c.deeds = &deeds[s];
        return c;
    }
    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        ++b.blows;
        if (!w.unheard(int(when))) wood.hit(Rung::force(grams, speed, 900), place, soft, when, b.blows * 7919u + w.seed);
    }
    void take(World& w, int note, float how, bool legato) {
        if (note < OPEN[0]) note += 12 * ((OPEN[0] - note + 11) / 12); // (it has nothing lower)
        note = std::min(note, 84);
        const int s = stringOf(note);
        if (!legato) b.way = -b.way;
        joined = legato ? 0.5f : 0.f; b.string = s; b.stop = float(note - OPEN[s]); b.shakes = 0; b.vel = how; ++b.played;
        if (w.silent) return;
        for (int i = 0; i < STRINGS; ++i) if (i != s && voice[size_t(i)].held) { voice[size_t(i)].held = false; tell_(w, i, STEP); }
        Voice& v = voice[size_t(s)];
        v.note = note; v.vel = how; v.held = true; v.struck = !legato; v.who = uint32_t(note) * 131u + b.played * 7919u + w.seed;
        if (!v.on) {
            std::memset(v.st, 0, sizeof v.st); std::memset(v.buf, 0, sizeof v.buf); v.on = true; v.heard = 1;
            op.wave = 11; kind::CELLO.start({ v.buf, v.st }, ctl(w, s, 0));
        } else tell_(w, s, STEP);
        since = 0;
    }
    void tell_(World& w, int s, int n) { Voice& v = voice[size_t(s)]; if (v.on) kind::CELLO.block({ v.buf, v.st }, ctl(w, s, n)); }
    void done(World& w) {
        const Put& p = w.me();
        float cut = 0, sand = 0;
        for (int i = 0; i < p.laid; ++i) { if (p.lies[i].what == CUT) cut += p.lies[i].key; else if (p.lies[i].what == SAND) sand += p.lies[i].key; }
        for (int s = 0; s < STRINGS; ++s) {
            Deeds& d = deeds[s];
            d.slack = slack(w, s); d.air = 1 - std::min(0.97f, sand / 26); d.cut = std::min(1.f, cut / 40);
            d.rough = bow == HAIR ? 0.f : bow == STICK ? 1.f : 2.2f;
            d.spots = 0;
            const float hz = World::hertz(float(OPEN[s]) - d.slack);
            for (int i = 0; i < p.laid && d.spots < Deeds::MOST; ++i) if (p.lies[i].what == PENCIL) d.spot[d.spots++] = Deeds::mass(1 - p.lies[i].at, p.lies[i].key / 4, WEIGHS[s], LONG, hz, 0.02f);
        }
        wood.tuned(sand * 0.25f, 1 / std::sqrt(1 + sand * 0.12f));
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; voice.assign(STRINGS, Voice {});
        op.type = OP_PHYS; op.wave = 11; op.damp = 18; op.snap = 0; op.cons = 100; op.breath = 40;
        for (Deeds& d : deeds) { d.shake = shake; d.clock = &clock; }
        wood.provision(rate, SHAPE, 10);
    }
    void reset() override { for (Voice& v : voice) { v.on = v.held = false; v.heard = 0; } wood.rest(); std::fill_n(shake, STEP, 0.f); tone = snag = 0; teeth = 0; grain = 1; }
    void begin(World&) override { b = {}; }
    void seam(World&) override {}
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        const bool legato = b.note >= 0 && b.note != note;
        b.note = note; take(w, note, std::clamp(how, 0.05f, 1.f), legato);
    }
    void step(World& w) override {
        bow = std::clamp(int(w.dial(D::BOW) + 0.5f), 0, 2);
        done(w);
        const auto down = [&](int n) { return w.chosen == w.self && (w.down[n >> 5] >> (n & 31) & 1); };
        if (b.note >= 0 && !down(b.note)) {
            int next = -1;
            for (int n = 127; n >= 0 && next < 0; --n) if (down(n)) next = n;
            b.note = next;
            if (next >= 0) take(w, next, b.vel, true);
            else if (!w.silent) { Voice& v = voice[size_t(b.string)]; v.held = false; tell_(w, b.string, STEP); }
        }
        // ---- the arm
        const bool draws = b.note >= 0;
        b.down += ((draws ? 1.f : 0.f) - b.down) * std::min(1.f, (draws ? 40 : 14) * w.dt);
        if (draws) { b.bow += b.way * w.dial(D::SPEED) * 0.45f * (0.6f + 0.6f * b.vel) * w.dt; b.shakes += w.dt; if (b.bow * b.way > HAIRS) { b.way = -b.way; since = 4; } }
        else { b.bow -= b.bow * std::min(1.f, 1.2f * w.dt); World::settle(b.bow); World::settle(b.down); } // (it is carried back over the strings)
        if (++since >= 4 && !w.silent) {
            since = 0;
            for (int s = 0; s < STRINGS; ++s) {
                Voice& v = voice[size_t(s)]; if (!v.on) continue;
                if (!v.held && v.heard < 1e-5f) { v.on = false; v.heard = 0; continue; }
                tell_(w, s, 4 * STEP); v.struck = false;
            }
        }
        wood.step();
    }
    // ---- struck
    void hand(World& w, Touch what, int, float at, float how) override { if (what == HIT) hit(w, 250, 30 + 370 * how * how, at, 0.35f, 0); }
    bool struck(World& w, const Blow& q) override { if (q.with != WRENCH) hit(w, q.grams, q.speed, w.me().local(q.at).z / 80, Rung::softOf(q.with), q.when); return true; }
    void knocked(World& w, float how) override { if (!w.silent) hit(w, 30, 160 * how, 0, 0.7f, 0); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD) * 0.75f, off = 1 - 9 / float(sr), snap = 1 - 9000 / float(sr), blade = float(std::fabs(double(w.dial(D::SPEED))) * 0.45 * 3.2 / sr); // (a saw has three teeth to the centimetre)
        const float over = std::max(0.f, w.dial(D::FORCE) - 80) * 0.05f, groan = 6 * over * over * (1.2f - w.dial(D::SPEED) * 0.006f); // (the last of it is more than any player would)
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            const float knock = wood.tick(at);
            float bite = 0.8f * wood.jolt + groan;
            if (bow == SAW && b.note >= 0) { teeth += double(blade); if (teeth >= 1) { teeth -= 1; snag = 16 + 12 * World::some(++grain); } bite += teeth < 0.35 ? 1.4f : -0.75f; }
            snag = std::fabs(snag) < 1e-6f ? 0.f : snag * snap; // (each tooth catches the string and lets it go)
            shake[at] = bite; clock = at;
            const float sung = 0.5f * (in.l[0][i] + in.r[0][i]);
            float sum = 0;
            for (int s = 0; s < STRINGS; ++s) {
                Voice& v = voice[size_t(s)]; if (!v.on) continue;
                const float y = kind::CELLO.tick({ v.buf, v.st }, s == b.string ? sung + snag * b.down : 0.f);
                v.heard = std::max(v.heard * off, std::fabs(y)); sum += y;
            }
            tone += (std::fabs(sum) - tone) * 0.0008f;
            const float z = (sum + 0.45f * knock) * gain, a = std::fabs(z);
            out.l[0][i] = out.r[0][i] = a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z);
        }
        wood.settle();
    }
    bool quiet() const override { for (const Voice& v : voice) if (v.on) return false; return wood.quiet(); }
    int tell(float* to) const override {
        to[0] = float(b.string); to[1] = b.stop; to[2] = b.bow; to[3] = b.down;
        for (int s = 0; s < STRINGS; ++s) to[4 + s] = voice[size_t(s)].on ? std::min(1.f, voice[size_t(s)].heard * 3) : 0;
        to[8] = std::clamp(wood.jolt * 2, -3.f, 3.f); to[9] = std::min(1.f, tone * 3);
        return 10;
    }
};

} // namespace tabletop
} // namespace s88
