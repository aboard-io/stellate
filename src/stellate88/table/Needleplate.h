// The needle plate (ui/table/things/needleplate). In C++ and not in SPL because where the needle is comes from how far its wheel
// has gone, which only the table knows, within the same sixteen samples.
//
//   the needle  is at the end of a short arm on the end of a long one. The first goes round with the wheel, the second TIMES as
//               often and a little over (SLIP). Where that is, nobody keeps: it is worked out from how far the wheel has gone
//   the sound   led in is where the needle is: left and right as it is, and duller the farther it is from you
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Needleplate : public Thing {
    using D = dials::needleplate;
    struct Body { double at = 0; float x = 0, y = 0, xWas = 0, yWas = 0, jump = 0, pace = 0; bool fresh = true; } b;
    float s[2][2] = {}, loud = 0;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void reset() override { for (auto& q : s) q[0] = q[1] = 0; loud = 0; }
    void begin(World& w) override { b = Body(); place(w); b.xWas = b.x; b.yWas = b.y; }
    void seam(World&) override {}
    void place(World& w) {
        const double a = b.at / double(w.me().steps()) * 6.283185307179586, times = double(w.dial(D::TIMES)) + 0.0006 * double(w.dial(D::SLIP)) * 1.618;
        const double second = double(w.dial(D::SECOND)) * 0.01, c = std::fmod(a * times, 6.283185307179586), f = std::fmod(a, 6.283185307179586);
        b.x = float((1 - second) * s88m::cos(f) + second * s88m::cos(c));
        b.y = float((1 - second) * s88m::sin(f) + second * s88m::sin(c));
    }
    // taken out of the others' teeth it stays as it is
    void drive(World&, double& from, double& to) override { from = to = b.at; }
    void step(World& w) override {
        b.xWas = b.x; b.yWas = b.y;
        const Put& p = w.me();
        const double go = w.rim[w.self].to;
        b.pace += (float((go - w.rim[w.self].from) * w.sr / w.span) - b.pace) * std::min(1.f, w.dt * 30); World::settle(b.pace);
        b.at = go; (void)p;
        place(w);
        if (b.fresh) { b.xWas = b.x; b.yWas = b.y; b.fresh = false; } // (begun in the middle of a song it is there already)
        if (b.jump > 1e-4f) { b.x += b.jump * w.drift(3, double(w.now) * 0.006); b.y += b.jump * w.drift(47, double(w.now) * 0.006); b.jump *= 1 - std::min(1.f, w.dt * 9); } else b.jump = 0;
    }
    void knocked(World&, float how) override { b.jump = std::min(0.6f, b.jump + how); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float wide = w.dial(D::WIDE) * 0.01f, deep = w.dial(D::DEEP) * 0.01f, level = w.dial(D::LEVEL) * 0.0125f, sr = float(w.sr);
        for (int i = 0; i < n; ++i) {
            const float f = float(w.into + i) / float(std::max(1, w.span)), x = std::clamp(b.xWas + (b.x - b.xWas) * f, -1.f, 1.f), y = std::clamp(b.yWas + (b.y - b.yWas) * f, -1.f, 1.f);
            // (y is towards you. Far: 300 Hz and under, near: everything)
            const float hz = std::min(0.4f * sr, 300 * s88m::pow(60.f, 1 - deep * (0.5f - 0.5f * y)));
            const float g = 1 - s88m::exp(-6.2831853f * hz / sr), mid = 0.5f * (in.l[0][i] + in.r[0][i]), side = 0.5f * (in.l[0][i] - in.r[0][i]);
            const float a = (x * wide + 1) * 0.78539816f, l = 1.4142f * s88m::cos(a), r = 1.4142f * s88m::sin(a);
            const float into[2] = { mid * l + side * (1 - 0.5f * wide), mid * r - side * (1 - 0.5f * wide) };
            for (int k = 0; k < 2; ++k) { s[k][0] += (into[k] - s[k][0]) * g; s[k][1] += (s[k][0] - s[k][1]) * g; (k ? out.r : out.l)[0][i] = s[k][1] * level * level; }
            loud = std::max(std::max(std::fabs(s[0][1]), std::fabs(s[1][1])), loud * 0.9995f);
        }
        if (loud < 1e-7f) for (auto& q : s) q[0] = q[1] = 0;
    }
    bool quiet() const override { return loud < 1e-6f; }
    // how far its wheel has gone, how fast it goes, and how far the needle was thrown
    int tell(float* to) const override { to[0] = float(std::fmod(b.at, 65536.)); to[1] = b.pace; to[2] = b.jump; to[3] = b.x; to[4] = b.y; return 5; }
};

} // namespace tabletop
} // namespace s88
