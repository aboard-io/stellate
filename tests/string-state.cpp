// Inspect the bow before radiation. See tests/engine-state.sh strings.
#include "../src/stellate88/Bowed.cpp"
#include "../src/stellate88/Wood.h"

#include <cmath>
#include <cstdio>

using namespace s88;
bool pluckDecays();
static int failures;
static void check(bool ok, const char* what) {
    if (!ok) { std::fprintf(stderr, "Failed %s\n", what); ++failures; }
}

static float play(const kind::Model& model, int wave, double hz, float fm) {
    alignas(32) float buf[kind::memLen] {};
    alignas(32) char st[kind::stateBytes] {};
    kind::Mem m { buf, st };
    Op op;
    kind::Ctl c;
    c.op = &op; c.wave = wave; c.hz = hz; c.n = 16; c.env = 1; c.vel = .8f;
    c.pos = c.posY = .5f; c.posZ = .75f;
    model.start(m, c);
    float sum = 0;
    for (int b = 0; b < 400; ++b) {
        model.block(m, c);
        for (int i = 0; i < c.n; ++i)
            sum += std::abs(model.tick(m, b == 100 && i == 0 ? fm : 0));
    }
    return sum;
}

int main() {
    using namespace kind;
    for (int wave : {2, 9, int(PHYS_SECTIONS), int(PHYS_PIZZ)}) {
        const auto& model = wave == 2 ? BOWED : wave == 9 ? VIOLIN : SECTION_MODELS[wave - PHYS_SECTIONS];
        const float clean = play(model, wave, 440, 0);
        check(clean > 0 && std::isfinite(clean), model.name);
        for (double bad : {0., -100., double(NAN), double(INFINITY)})
            check(play(model, wave, bad, 0) == clean, "invalid pitch falls back to A");
        for (float bad : {NAN, INFINITY, -INFINITY})
            check(play(model, wave, 440, bad) == clean, "bad FM is silence");
    }
    Op op;
    Ctl c;
    c.op = &op; c.note = 69; c.wave = 9; c.n = 16; c.vel = .8f;
    c.pos = c.posY = .5f; c.posZ = .75f;
    kind::String string {};
    float buf[memLen] {};
    Mem m {buf, &string};
    VIOLIN.start(m, c);
    for (int i = 0; i < 4 * 48000; i += c.n) {
        VIOLIN.block(m, c);
        for (int j = 0; j < c.n; ++j) VIOLIN.tick(m, 0);
    }
    check(string.bite == 0, "violin bite after four seconds");
    check(pluckDecays(), "pizzicato knock and upper partial");
    wood::Voicing voice;
    wood::make(voice, 0, 48000);
    wood::State body;
    float x[16] = {1}, l[16] {}, r[16] {};
    for (int b = 0; b < 3000; ++b) {
        body.run(voice, x, l, r, 16, 1, 1, 0, 48000);
        x[0] = 0;
    }
    bool normal = true;
    for (int i = 0; i < voice.n; ++i)
        normal &= std::fpclassify(body.re[i]) != FP_SUBNORMAL && std::fpclassify(body.im[i]) != FP_SUBNORMAL;
    check(normal, "wood decay");
    x[0] = NAN;
    body.run(voice, x, l, r, 16, 1, 1, 0, 48000);
    check(std::isfinite(body.re[0] + body.y1 + l[1]), "wood input");

    float input[32] = {1}, a[32] {}, b[32] {};
    body.run(voice, input, a, b, 32, 0, 0, 0, 48000);
    check(a[0] == 1 && b[31] == 0, "a longer wood block");

    strings::BridgeMute mute;
    mute.set(false, 2, 48000, true);
    mute.run(1);
    for (int i = 0; i < 4800; ++i) mute.run(0);
    check(mute.low == 0, "bridge decay");
    bow::Listener ear;
    ear.beyond = .5f;
    for (int i = 0; i < 20000; ++i) ear.hear(true, true, 1, false);
    check(ear.beyond == 0, "listener decay");

    for (double at : {-1., double(NAN), double(INFINITY)})
        check(bow::restless(17, at) == bow::restless(17, 0), "invalid bow clock");
    return failures != 0;
}
