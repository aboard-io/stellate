// One player at a wind instrument of the engine's (Brass.cpp, Reed.cpp, Flue.cpp): the track's notes become breath, tongue and lips.
// He has one mouth, so he plays one note at a time: the last key pressed, and when that comes up the highest that is still down, joined to
// it. What hands have done to the instrument goes with every word to the model (Deeds.h).
#pragma once
#include "World.h"
#include "../Deeds.h"
#include "../Kinds.h"
#include "../Model.h"

namespace s88 {
namespace tabletop {

struct Blown {
    alignas(16) unsigned char st[kind::stateBytes];
    float buf[kind::memLen];
    const kind::Model* model = nullptr;
    Op op;
    double sr = 48000;
    bool on = false, held = false, struck = false;
    int note = 60, since = 0;
    float vel = 0.7f, breath = 0.6f, lip = 0.5f, z = 0.157f;
    uint32_t played = 0, who = 1;
    const Deeds* deeds = nullptr;

    void provision(double rate) { sr = rate; rest(); }
    void rest() { on = held = false; played = 0; }
    kind::Ctl ctl(int n) const {
        kind::Ctl c;
        c.op = &op; c.sr = sr; c.n = n; c.note = note; c.wave = op.wave;
        c.hz = c.key = 440 * s88m::exp2(double(note - 69) / 12);
        c.pos = breath; c.posY = lip; c.posZ = z;
        c.vel = vel; c.held = held; c.touch = 1;
        c.seed = c.dice = c.who = who | 1u;
        c.played = played; c.struck = struck; c.deeds = deeds;
        return c;
    }
    // a key goes down, at this very sample
    void key(World& w, int n, float how) {
        if (n < 0 || n > 127) return;
        w.down[n >> 5] |= 1u << (n & 31);
        note = n; vel = std::clamp(how, 0.05f, 1.f); held = true; struck = true; ++played;
        who = uint32_t(n) * 131u + uint32_t(w.now) * 7919u + w.seed;
        if (!on) {
            std::memset(st, 0, sizeof st); std::memset(buf, 0, sizeof buf);
            on = true;
            model->start({ buf, st }, ctl(0));
        } else model->block({ buf, st }, ctl(STEP)); // (the horn is still sounding: it is tongued again)
        since = 0;
    }
    // once a step: is that key still down?
    void step(const World& w, bool mine) {
        if (!on) return;
        const auto down = [&](int n) { return mine && (w.down[n >> 5] >> (n & 31) & 1); };
        if (held && !down(note)) {
            int next = -1;
            for (int n = 127; n >= 0 && next < 0; --n) if (down(n)) next = n;
            if (next < 0) held = false; else { note = next; struck = false; }
            since = 3;
        }
        if (++since < 4) return; // (what the model is told changes no faster than that)
        since = 0;
        if (model->done({ buf, st })) { on = false; return; }
        model->block({ buf, st }, ctl(4 * STEP));
        struck = false;
    }
    float tick(float pm = 0) { return on ? model->tick({ buf, st }, pm) : 0.f; }
    // what is louder than the rest of the table can carry gives way, softly
    static float top(float v) { const float a = std::fabs(v); return a < 0.8f ? v : std::copysign(0.8f + (a - 0.8f) / (1 + 0.6f * (a - 0.8f)), v); }
};

} // namespace tabletop
} // namespace s88
