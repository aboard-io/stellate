// Movement shared by the fitted voices and by a hand that strikes another thing.
#pragma once
#include "World.h"

namespace s88::tabletop {
template<int N>
class PartsPlayer : public Thing {
protected:
    enum { FRAY = 2, JOINT = 24 }; // WORN in tabletop.js, separate from tell()
    struct Body {
        int note = 0, broken = 0;
        float travel = 0, wear[N] {};
        uint32_t hits = 0;
    } b;

    float left(int i) const {
        return b.broken >= BROKEN ? 0.f : (1 - b.wear[i]) * (b.broken == HURT ? .5f : 1.f);
    }
public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void begin(World& w) override {
        b = {};
        const Put& p = w.me();
        for (int i = 0; i < p.wears; ++i) {
            const auto& q = p.worn[i];
            if (q.what == JOINT) b.broken = q.how == float(CRUSHED) ? CRUSHED : BROKEN;
            if (q.what == FRAY && q.which >= 0 && q.which < N)
                b.wear[q.which] = std::clamp(q.how * .01f, 0.f, 1.f);
        }
    }
    void fails(World&, const Blow&, int level) override { b.broken = std::max(b.broken, level); }
    int worn(float* to, int most) const override {
        int n = 0;
        const auto put = [&](int what, int which, float how) {
            if (n >= most) return;
            to[3*n] = float(what); to[3*n+1] = float(which); to[3*n+2] = how;
            ++n;
        };
        if (b.broken >= BROKEN) put(JOINT, 0, float(b.broken));
        for (int i = 0; i < N; ++i) if (b.wear[i] != 0) put(FRAY, i, 100*b.wear[i]);
        return n;
    }
    int tell(float* to) const override {
        to[0] = float(b.note); to[1] = b.travel; to[2] = float(b.broken);
        return 3;
    }
};
}
