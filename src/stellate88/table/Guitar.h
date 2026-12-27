// The guitar (ui/table/things/guitar). In C++ and not in SPL because it is the engine's own plucked string and box (Guitar.cpp), given what has
// been done to it as masses, softness, slackness and air (Deeds.h).
//
//   the strings are six, each with a finger to pluck it and one to stop it, so a chord is played as far as six strings go. A note goes to
//               the string where it lies lowest on the neck, of those that are free
//   the capo    is a finger that lies over all of them: nothing under it can be played, and what is asked for there is played at it
//   the pegs    let a string down. The fingers do not know, and play where they always did
//   the box     has air in it that rings at one low note. Bricks leave less of it and lie on the wood; a hole lets it out sooner
#pragma once
#include "Rung.h"
#include "../Deeds.h"
#include "../Guitar.h"
#include "../Kinds.h"
#include "../Model.h"

namespace s88 {
namespace tabletop {

class Guitar : public Thing {
    using D = dials::guitar;
    enum Takes { SCREW, CLOTH, HOLE, BRICK };
    static constexpr int STRINGS = 6, FRETS = 19, OPEN[STRINGS] = { 40, 45, 50, 55, 59, 64 };
    static constexpr float WEIGHS[STRINGS] = { 6.2f, 3.6f, 2.1f, 1.0f, 0.6f, 0.38f }, LONG = 0.65f; // grams to the metre, metres
    static constexpr Rung::Shape SHAPE[10] = { { 101, 0.14f, 1.2f, 0 }, { 192, 0.12f, 1, 1 }, { 236, 0.10f, 0.8f, 1 }, { 372, 0.08f, 0.8f, 2 }, { 415, 0.07f, 0.6f, 1 },
        { 560, 0.06f, 0.6f, 3 }, { 790, 0.05f, 0.5f, 2 }, { 1130, 0.04f, 0.4f, 4 }, { 1700, 0.03f, 0.3f, 5 }, { 2600, 0.02f, 0.2f, 6 } };
    struct Body {
        struct String { int fret = 0, note = -1, asked = -1; float vel = 0; uint32_t plucks = 0; uint32_t born = 0; } s[STRINGS];
        uint32_t played = 0, blows = 0;
    } b;
    struct alignas(16) Voice {
        unsigned char st[kind::stateBytes];
        float buf[kind::memLen];
        bool on = false, held = false;
        int note = 60; float vel = 0.7f, heard = 0, gain = 1, down = 0; uint32_t who = 1;
    };
    std::vector<Voice> voice, spare;
    Deeds deeds[STRINGS];
    Op op;
    Rung wood;
    double sr = 48000;
    float tone = 0;
    int since = 0, capo = 0;

    float slack(const World& w, int s) const { static constexpr int ID[STRINGS] = { D::PEG1, D::PEG2, D::PEG3, D::PEG4, D::PEG5, D::PEG6 }; return -w.dial(ID[s]); }
    kind::Ctl ctl(const World& w, int s, int n) {
        const Voice& v = voice[size_t(s)];
        kind::Ctl c;
        c.op = &op; c.sr = sr; c.n = n; c.note = v.note; c.wave = 0;
        c.hz = c.key = 440 * s88m::exp2(double(float(v.note - 69) - v.down) / 12);
        c.pos = w.dial(D::NAIL) * 0.01f; c.posY = w.dial(D::PLACE) * 0.01f;
        c.posZ = float(v.note - OPEN[s]) / FRETS; // (the hand is where this string has that note: no other string has it there)
        c.vel = v.vel; c.held = v.held; c.touch = 1; c.loose = 0.6f; c.player = 0.5f; c.handling = 0.2f;
        c.seed = c.dice = c.who = v.who | 1u; c.clock = double(w.now) / sr; c.deeds = &deeds[s];
        return c;
    }
    void pluck(World& w, int note, float how) {
        const int asked = note;
        note = std::max(note, OPEN[0] + capo);
        while (note > OPEN[STRINGS - 1] + FRETS) note -= 12;
        int best = -1; float bad = 1e9f;
        for (int s = 0; s < STRINGS; ++s) {
            const int fret = note - OPEN[s]; if (fret < capo || fret > FRETS) continue;
            float cost = float(fret - capo) + (b.s[s].note >= 0 && b.s[s].note != note ? 40.f : 0.f); // (one that is free, lowest on the neck)
            if (b.s[s].note == note) cost = -1;
            if (cost < bad) { bad = cost; best = s; }
        }
        if (best < 0) return;
        Body::String& q = b.s[best];
        q.fret = note - OPEN[best]; q.note = note; q.asked = asked; q.vel = how; ++q.plucks; q.born = ++b.played;
        if (w.silent) return;
        Voice &v = voice[size_t(best)], &was = spare[0];
        const bool rang = v.on;
        if (rang) std::memcpy(was.buf, v.buf, sizeof v.buf);
        std::memset(v.st, 0, sizeof v.st); std::memset(v.buf, 0, sizeof v.buf);
        v.note = note; v.vel = how; v.held = true; v.on = true; v.heard = 1; v.who = uint32_t(note) * 131u + b.played * 7919u + w.seed;
        v.down = slack(w, best); v.gain = s88m::exp2(-v.down / 12); op.damp = w.dial(D::RING);
        kind::GUITAR_NYLON.start({ v.buf, v.st }, ctl(w, best, 0));
        if (rang) guitar::inherit(v.buf, was.buf, nullptr);
        kind::GUITAR_NYLON.block({ v.buf, v.st }, ctl(w, best, STEP));
    }
    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        ++b.blows;
        if (!w.unheard(int(when))) wood.hit(Rung::force(grams, speed, 500), place, soft, when, b.blows * 7919u + w.seed);
    }
    void done(World& w) {
        const Put& p = w.me();
        float hole = 0, bricks = 0;
        for (int i = 0; i < p.laid; ++i) { if (p.lies[i].what == HOLE) hole += p.lies[i].key * p.lies[i].key; else if (p.lies[i].what == BRICK) bricks += p.lies[i].key; }
        for (int s = 0; s < STRINGS; ++s) {
            Deeds& d = deeds[s];
            d.air = 1 - std::min(0.94f, bricks * 0.12f); d.weight = 700 * bricks; d.vent = std::sqrt(1 + hole / (85 * 85)); // (its own is 85 mm wide)
            d.spots = 0;
            for (int i = 0; i < p.laid && d.spots < Deeds::MOST; ++i) {
                const auto& q = p.lies[i];
                if (q.what == SCREW) d.spot[d.spots++] = Deeds::mass(1 - q.at, q.key, WEIGHS[s], LONG, 100, 0.6f);
                else if (q.what == CLOTH) d.spot[d.spots++] = { Deeds::Spot::MASS, 1 - q.at, 1e6f, 0.3f * q.key, 0 };
            }
        }
        wood.tuned(bricks * 0.6f, 1 / std::sqrt(1 + bricks * 0.2f));
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; voice.assign(STRINGS, Voice {}); spare.assign(1, Voice {});
        op.type = OP_GUITAR; op.wave = 0; op.damp = 50; op.snap = 50; op.cons = 50; op.breath = 0;
        wood.provision(rate, SHAPE, 10);
    }
    void reset() override { for (Voice& v : voice) { v.on = v.held = false; v.heard = 0; } wood.rest(); tone = 0; }
    void begin(World&) override { b = {}; }
    void seam(World&) override {}
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        w.down[note >> 5] |= 1u << (note & 31);
        capo = std::clamp(int(w.dial(D::CAPO) + 0.5f), 0, 9); done(w);
        pluck(w, note, std::clamp(how, 0.05f, 1.f));
    }
    void step(World& w) override {
        capo = std::clamp(int(w.dial(D::CAPO) + 0.5f), 0, 9);
        const auto down = [&](int n) { return w.chosen == w.self && (w.down[n >> 5] >> (n & 31) & 1); };
        const bool look = ++since >= 4;
        if (look) { since = 0; done(w); }
        for (int s = 0; s < STRINGS; ++s) {
            Body::String& q = b.s[s];
            bool let = false;
            if (q.note >= 0 && !down(q.asked)) { q.note = -1; let = true; }
            Voice& v = voice[size_t(s)];
            if (w.silent || !v.on) continue;
            if (let) v.held = false;
            if (!look && !let) continue;
            if (kind::GUITAR_NYLON.done({ v.buf, v.st })) { v.on = false; v.heard = 0; continue; }
            op.damp = w.dial(D::RING);
            v.down = slack(w, s); // (a peg turned while it rings takes the note with it)
            kind::GUITAR_NYLON.block({ v.buf, v.st }, ctl(w, s, let ? STEP : 4 * STEP));
        }
        wood.step();
    }
    // ---- struck
    void hand(World& w, Touch what, int, float at, float how) override { if (what == HIT) hit(w, 250, 30 + 370 * how * how, at, 0.3f, 0); }
    bool struck(World& w, const Blow& q) override { if (q.with != WRENCH) hit(w, q.grams, q.speed, w.me().local(q.at).z / 60, Rung::softOf(q.with), q.when); return true; }
    void knocked(World& w, float how) override { if (!w.silent) hit(w, 30, 160 * how, 0, 0.7f, 0); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD) * 2.4f, off = 1 - 9 / float(sr);
        for (int i = 0; i < n; ++i) {
            float sum = 0;
            for (Voice& v : voice) if (v.on) { const float y = v.gain * kind::GUITAR_NYLON.tick({ v.buf, v.st }, 0); v.heard = std::max(v.heard * off, std::fabs(y)); sum += y; }
            tone += (std::fabs(sum) - tone) * 0.0008f;
            const float z = (sum + 0.09f * wood.tick(std::min(STEP - 1, w.into + i))) * gain, a = std::fabs(z);
            out.l[0][i] = out.r[0][i] = a < 0.8f ? z : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), z);
        }
        wood.settle();
    }
    bool quiet() const override { for (const Voice& v : voice) if (v.on) return false; return wood.quiet(); }
    int tell(float* to) const override {
        // (each string: the fret and one more while a finger is there, and how often it was plucked, eight and then round again)
        for (int s = 0; s < STRINGS; ++s) { to[s] = float((b.s[s].note >= 0 ? b.s[s].fret + 1 : 0) + 32 * int(b.s[s].plucks % 8)); to[STRINGS + s] = voice[size_t(s)].on ? std::min(1.f, voice[size_t(s)].heard * 3) : 0; }
        return 12;
    }
};

} // namespace tabletop
} // namespace s88
