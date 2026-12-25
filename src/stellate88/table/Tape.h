// The tape machine (ui/table/things/tape). In C++ and not in SPL because the tape is the engine's own (TapeTable.h), one to a
// song: here is only its small box on the table, where strings go in and come out, and what the wood and the wind do to it.
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Tape : public Thing {
    struct Body { float shake = 0; Vec wind; } b;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void begin(World&) override { b = {}; }
    void step(World& w) override {
        const Put& p = w.me();
        if ((w.now & 7) == 0) b.wind = w.wind({ p.x, p.y, 5 }, w.self);
        w.toTape(b.wind, b.shake);
        b.shake = 0;
    }
    void knocked(World& w, float how) override {
        b.shake += how;
        if (how > 0.02f) w.knock(0.3f * how, w.deep);
    }
    void play(World& w, const Sound& in, Sound& out, int n) override {
        const Reel* r = w.reel;
        if (!r) return;
        std::copy_n(r->l + w.reelAt, n, out.l[0]);
        std::copy_n(r->r + w.reelAt, n, out.r[0]);
        std::copy_n(in.l[0], n, r->inL + w.reelAt);
        std::copy_n(in.r[0], n, r->inR + w.reelAt);
    }
    int tell(float* t) const override { t[0] = b.wind.x; t[1] = b.wind.y; return 2; }
};

} // namespace tabletop
} // namespace s88
