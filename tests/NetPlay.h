// One voice of a NET patch played by hand, without a song or an engine (tests/s88wildunits.cpp, tools/wild/play.cpp).
#pragma once
#include "../src/stellate88/Graph.h"
#include <cmath>
#include <memory>
#include <string>
#include <vector>

struct NetPlay {
    static constexpr double SR = 48000; static constexpr int CTL = 16;
    s88::graph::Program P; s88::graph::Numbers N; s88::graph::Runtime run; std::unique_ptr<s88::graph::Shared> shared; s88::graph::Context c; s88::Expr x; std::string why; bool ok = false;
    explicit NetPlay(const std::string& json) {
        bool good = false; const s88::Json j = s88::Json::parse(json, &good); s88::graph::Cube cube;
        if (!good) { why = "not JSON"; return; }
        if (!s88::graph::Cube::read(j, cube, &why) || !s88::graph::compile(cube, P, N, &why) || !run.build(P, SR, false, &why)) return;
        if (P.anyShared) { shared = std::make_unique<s88::graph::Shared>(); if (!shared->build(P, SR, &why)) return; run.attach(shared.get()); }
        run.reset(); c.num = &N; c.expr = &x; ok = true;
    }
    void note(double key, float vel, uint32_t seed = 3, bool slur = false) {
        c.hz = 440 * std::exp2((key - 69) / 12); c.key = int(std::lround(key)); c.vel = vel; c.held = true; c.n = CTL;
        if (!slur) { run.reset(); x.start({}); }
        s88::unit::NoteOn n; n.hz = c.hz; n.key = c.key; n.vel = vel; n.seed = seed; n.slur = slur; run.start(n, c);
    }
    // left and right by turns; each(seconds) is called before every control block
    template <class F> std::vector<float> play(double secs, F&& each) {
        std::vector<float> out; const long blocks = long(secs * SR / CTL); out.reserve(size_t(blocks * CTL * 2));
        for (long b = 0; b < blocks; ++b) {
            each(double(b) * CTL / SR); run.control(c); float L[CTL], R[CTL];
            for (int k = 0; k < CTL; ++k) run.tick(0, L[k], R[k]);
            if (shared) shared->render(c, L, R, CTL);
            for (int k = 0; k < CTL; ++k) { out.push_back(L[k]); out.push_back(R[k]); }
            c.now += CTL;
        }
        return out;
    }
    std::vector<float> play(double secs) { return play(secs, [](double) {}); }
};
