#define S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include <cstdio>

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const char* what) {
    printf("%s %s\n", ok ? "ok" : "FAIL", what);
    if (!ok) ++failures;
}

float tone(int i, int hz, int sr) {
    return float(s88m::sin(6.283185307179586 * i * hz / sr));
}

struct Test {
    int sr;
    InsertProc fx;
    InsertSlot slot;
    std::vector<float> l, r;
    explicit Test(int rate) : sr(rate), l(2*sr), r(2*sr) {
        fx.prepare(sr, true, true, true);
        check(!fx.hasMoth(), "no storage until asked");
        fx.provisionRing(INS_MOTH);
        fx.provisionPack(INS_MOTH);
        check(fx.hasMoth() && !fx.hasPack(), "just the moth");
        slot.type = INS_MOTH;
        slot.mix = 100;
        slot.p[0] = slot.p[1] = slot.p[2] = 100;
        slot.p[3] = 70;
    }
    MothReport play(int from, int end, int block = 128, bool transport = false) {
        for (int i = from; i < end; i += block) {
            const double bpm = transport && i > sr/3 ? 75 : 120;
            const double step = bpm/(15*sr);
            const int pos = transport ? i % (sr/4) : i;
            Clock clk {pos * step, step, bpm, double(sr), !transport || i < sr};
            fx.process(slot, l.data()+i, r.data()+i, std::min(block, end-i), clk, 42);
        }
        return fx.mothNow();
    }
    void chord() {
        fx.reset();
        for (int i = 0; i < 2*sr; ++i) {
            const float bright = .27f * tone(i, i < sr/2 ? 2143 : 5189, sr);
            const float bass = .6f * tone(i, 120, sr);
            l[i] = bass + bright;
            r[i] = bass - bright;
        }
    }
    float amplitude(int hz) {
        double sum = 0;
        for (int i = sr/4; i < sr/2; ++i) sum += l[i]*tone(i, hz, sr);
        return float(sum*8/sr);
    }
};

void listen(int sr) {
    Test x(sr);
    x.chord();
    const auto dry = x.l;
    MothReport first;
    bool light = false;
    {
        s88test::ScopedNoAlloc guard;
        first = x.play(0, sr/2);
        light = guard.allocCount() == 0 && guard.freeCount() == 0;
    }
    check(light, "handoff, analysis and bites neither allocate nor free");
    check(first.starts == 1 && first.bites >= 2 && std::abs(first.light - 2143) < 9,
          "a drone in opposite phase, one attack and repeated bites");
    check(x.amplitude(2143) < .06 && x.amplitude(120) > .592, "deep notch, bass intact");
    const auto next = x.play(sr/2, sr);
    check(std::abs(next.lamp - 5189) < 9 && next.holes[0].depth > .25
          && next.holes[1].depth > .75, "a new lamp leaves the old hole behind");
    x.play(sr, 2*sr);
    const auto full = x.l;
    x.chord();
    x.play(0, 2*sr, 37, true);
    check(x.l == full, "identical through odd blocks, loops, stop and tempo changes");
    x.chord();
    x.slot.mix = 0;
    x.play(0, sr*2);
    check(x.l == dry, "zero mix is dry sample for sample");
    x.chord();
    x.slot.mix = 100;
    x.slot.p[0] = x.slot.p[1] = 0;
    x.play(0, sr*2);
    check(x.l == dry, "no flutter or appetite is dry");
    x.chord();
    x.slot.mix = 50;
    x.slot.p[0] = x.slot.p[1] = 100;
    x.play(0, sr/2);
    check(x.amplitude(120) > .595 && x.amplitude(2143) > .065
          && x.amplitude(2143) < .18, "part wet keeps the body");
    x.chord();
    x.slot.p[0] = 0;
    x.fx.lamp(120);
    auto hand = x.play(0, sr/6);
    double energy = 0;
    for (int i = sr/40; i < sr/20; ++i) energy += std::abs(x.l[i] - dry[i]);
    check(energy > sr*.0004, "a hand shades the new band even with flutter down");
    check(hand.lamp == 120 && hand.holes[0].hz == 120, "a finger overrides the lamp");
    x.fx.lamp(0);
    check(x.play(sr/6, sr/3).lamp > 2100, "release follows the sound");
    x.slot.on = 0;
    x.play(sr/3, sr/2);
    check(x.l[sr/2-1] == dry[sr/2-1], "bypass settles dry");
    x.slot.on = 1;
    x.slot.p[0] = 100;
    x.fx.reset();
    for (int i = 0; i < sr; ++i)
        x.l[i] = x.r[i] = .0002f * tone(i, 3529, sr) * float(i)/sr;
    const auto hush = x.play(0, sr);
    check(hush.bites > 1 && hush.starts == 1 && std::abs(hush.light - 3529) < 10,
          "a very quiet swell gets through once");
    x.fx.reset();
    for (int i = 0; i < sr; ++i) {
        int j = i % (sr/8);
        x.l[i] = x.r[i] = .9f * tone(j, 6300, sr) * s88m::exp(-180.f*j/sr);
    }
    const auto drum = x.play(0, sr);
    check(drum.starts == 8 && drum.bites == 8, "eight short bright hits");
    x.slot.p[3] = 100;
    for (int i = sr; i < 2*sr; ++i) x.l[i] = x.r[i] = 0;
    const auto rest = x.play(sr, sr*2);
    check(rest.awake < .001 && rest.holes[0].depth == 0 && x.l.back() == 0,
          "the wool mends in silence and nothing rings");
    x.fx.reset();
    for (int i = 0; i < sr; ++i) x.l[i] = x.r[i] = tone(i, 87, sr);
    check(x.play(0, sr).bites == 0, "a dark sound lets Kit sleep");
    x.fx.reset();
    for (int i = 0; i < sr; ++i) x.l[i] = x.r[i] = .72f*tone(i, 330, sr);
    check(x.play(0, sr).bites == 0, "no false light from a low fundamental");
    // Drive the lamp past the eight available holes, including a
    // repeated frequency. A filter still closing cannot be retuned.
    x.fx.reset();
    x.slot.p[3] = 0;
    x.slot.mix = 100;
    const int step = sr/3;
    for (int k = 0; k < 11; ++k) {
        const int hz = 800 + 400 * (k > 0 ? k-1 : 0);
        for (int i = 0; i < step; ++i)
            x.l[i] = x.r[i] = .25f * tone(i, hz, sr);
        x.fx.lamp(hz);
        const auto m = x.play(0, step);
        int count = 0;
        bool found = false;
        for (const auto& hole : m.holes) {
            if (hole.depth > .01f) ++count;
            if (hole.depth > .8f && hole.hz == hz) found = true;
        }
        check(found && count == std::min(8, std::max(1, k)), "reuse and replace cuts");
    }
    x.chord();
    x.slot.p[1] = 0;
    const auto moving = x.play(0, sr/2);
    check(moving.bites == 0 && x.amplitude(2143) < .23 && x.amplitude(120) > .59,
          "flutter alone moves only the bright band");
    x.slot.p[1] = 100;
    x.chord();
    x.l[20] = NAN;
    x.r[17] = INFINITY;
    x.slot.mix = INFINITY;
    x.slot.p[3] = NAN;
    x.play(0, 128);
    x.slot.mix = 100;
    for (int i = 128; i < sr; ++i)
        x.l[i] = x.r[i] = tone(i, 2200, sr) < 0 ? -.999f : .999f;
    const auto clean = x.play(128, sr);
    bool bounded = clean.bites > 0;
    for (int i = 0; i < sr; ++i)
        bounded &= std::abs(x.l[i]) <= 1 && std::abs(x.r[i]) <= 1;
    check(bounded, "bad samples and controls do not stick, peaks stay bounded");
}
}

int main() {
    for (int rate : {44100, 48000, 96000}) listen(rate);
    Studio studio;
    studio.prepare(48000, 128);
    check(studio.setSong(Json::parse(R"({
        "v":4,"bpm":120,"tracks":[{"name":"Wool","mode":0,"level":80,
        "inserts":[{"type":"MOTH","on":0},{"type":"MOTH","on":1,"mix":70}],
        "patterns":[{"len":16,"notes":[]}]}],
        "scenes":[{"name":"A","pats":[0]}],"sections":[{"scene":0,"bars":2,"repeat":1}]
    })")), "song loads");
    float l[128], r[128];
    studio.engine().process(l, r, nullptr, 128);
    bool handled = false;
    studio.call("mothLamp", Json::parse("[0,1,1234]"), handled);
    studio.engine().process(l, r, nullptr, 128);
    const auto status = Json::parse(studio.statusJson(false));
    const auto& m = status["moth"][size_t(0)];
    check(handled && m["slot"].integer(-1) == 1 && m["lamp"].integer(-1) == 1234,
          "first active slot owns the lamp");
    return failures != 0;
}
