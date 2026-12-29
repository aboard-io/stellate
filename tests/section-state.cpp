// The upper partials decay while the fundamental still rings.
#include "../src/stellate88/Section.cpp"

bool pluckDecays() {
    using namespace s88;
    using namespace s88::kind;
    Op op;
    Ctl c;
    c.op = &op; c.note = 69; c.wave = PHYS_PIZZ; c.n = 16; c.vel = .8f;
    c.pos = c.posY = .5f; c.posZ = .75f;
    alignas(32) float buf[memLen] {};
    Mem m {buf, nullptr};
    const auto& model = SECTION_MODELS[PHYS_PIZZ - PHYS_SECTIONS];
    model.start(m, c);
    for (int i = 0; i < 48000; i += c.n) {
        model.block(m, c);
        for (int j = 0; j < c.n; ++j) model.tick(m, 0);
    }
    const auto& p = plucked(m);
    return p.knock[0] == 0 && p.re[20] == 0 && p.im[20] == 0 && p.re[0] != 0;
}
