#pragma once
#include <array>

namespace s88::parts {
// A single-reed cylinder at a fixed fingering. Pressure bends the reed
// and drives its breath input together. Keys only open the chanter.
struct Pipe {
    alignas(16) unsigned char state[kind::stateBytes] {};
    float line[kind::memLen] {};
    Op op;
    bool on = false, speaking = false;

    void step(double sr, double length, float pressure, int index) {
        const auto& model = index ? kind::BASS_CLARINET : kind::CLARINET;
        kind::Mem mem { line, state };
        const bool held = pressure > (speaking ? .055f : .12f + .14f * float(index) / float(index + 1));
        speaking = held;
        if (!on && !held) return;
        const double hz = 343 / (4 * length);
        kind::Ctl c;
        c.sr = sr;
        c.op = &op;
        c.n = Deeds::STEP;
        c.note = int(69.5 + 12 * s88m::log2(hz / 440));
        c.key = hz;
        c.hz = hz * (1 + .075 * (pressure - .6));
        c.vel = .82f;
        c.held = held;
        c.pos = std::min(1.f, pressure * 1.32f);
        c.posY = .5f;
        c.posZ = .28f;
        c.seed = c.who = c.dice = 71 + index;
        op.type = OP_WIND;
        op.wave = c.wave = 8 + (index != 0);
        if (!on) {
            std::memset(state, 0, sizeof state);
            std::fill_n(line, kind::memLen, 0.f);
            op.env = Env(24, 300, 100, 80);
            model.start(mem, c);
            on = true;
        } else {
            model.block(mem, c);
            if (model.done(mem)) on = false;
        }
    }

    float tick(int index) {
        if (!on) return 0;
        const auto& model = index ? kind::BASS_CLARINET : kind::CLARINET;
        return model.tick({ line, state }, 0);
    }
};

template<int N> struct Bag {
    std::array<Pipe, N> pipes;
    void rest() { for (auto& p : pipes) p.on = p.speaking = false; }
    bool on() const { for (const auto& p : pipes) if (p.on) return true; return false; }
    float tick() {
        float y = 0;
        for (int i = 0; i < N; ++i) y += pipes[i].tick(i);
        return y * (.06f / std::max(2, N));
    }
};

struct Lungs {
    void rest() {}
    bool on() const { return false; }
    float tick() { return 0; }
};
}
