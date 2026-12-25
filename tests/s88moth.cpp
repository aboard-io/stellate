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

void auditFaults() {
    const int sr = 48000;
    const double step = 120.0 / (15.0 * sr);
    auto runBlocks = [&](InsertProc& fx, const InsertSlot& slot,
                         std::vector<float>& l, std::vector<float>& r,
                         int from, int end, double rate = 48000) {
        const double st = 120.0 / (15.0 * rate);
        for (int i = from; i < end; i += 128) {
            Clock clk { i * st, st, 120, rate, true };
            fx.process(slot, l.data() + i, r.data() + i, std::min(128, end - i), clk, 42);
        }
    };
    auto makeMoth = [](InsertProc& fx, int rate) {
        fx.prepare(rate, true, true, true);
        fx.provisionRing(INS_MOTH);
    };
    InsertSlot brushed; brushed.type = INS_MOTH; brushed.mix = 42;
    brushed.p[0] = 32; brushed.p[1] = 24; brushed.p[2] = 9; brushed.p[3] = 73;
    InsertSlot lace; lace.type = INS_MOTH; lace.mix = 100;
    lace.p[0] = 84; lace.p[1] = 100; lace.p[2] = 98; lace.p[3] = 8;

    // Fault 1: two partials of like strength must not flick back and forth.
    {
        InsertProc fx; makeMoth(fx, sr);
        InsertSlot s = lace;
        const int N = sr * 2;
        std::vector<float> l(N), r(N);
        for (int i = 0; i < N; ++i) {
            const float m = .03f * tone(i, 2, sr);
            l[i] = r[i] = .25f * (1 + m) * tone(i, 1913, sr)
                        + .25f * (1 - m) * tone(i, 4127, sr);
        }
        int jumps = 0;
        float prev = 0;
        for (int i = 0; i < N; i += 128) {
            Clock clk { i * step, step, 120, double(sr), true };
            fx.process(s, l.data() + i, r.data() + i, std::min(128, N - i), clk, 42);
            const float cur = fx.mothNow().light;
            if (prev > 0 && std::abs(cur - prev) > 300.f) ++jumps;
            prev = cur;
        }
        check(jumps <= 1, "two partials of like strength do not flick");
    }

    // Fault 2: notches must not ring or whistle when the sound stops.
    {
        InsertProc fx; makeMoth(fx, sr);
        const int N = sr;
        std::vector<float> l(N, 0.f), r(N, 0.f);
        for (int i = 0; i < sr / 2; ++i) l[i] = r[i] = .5f * tone(i, 1000, sr);
        runBlocks(fx, lace, l, r, 0, N);
        float pk10 = 0;
        for (int i = sr / 2 + sr / 100; i < sr / 2 + sr / 50; ++i)
            pk10 = std::max(pk10, std::abs(l[i]));
        check(pk10 < .015f, "1 kHz notch does not ring after sound stops");

        fx.reset();
        l.assign(N, 0.f); r.assign(N, 0.f);
        for (int i = 0; i < sr / 2; ++i) l[i] = r[i] = .3f * tone(i, 120, sr);
        fx.lamp(120);
        runBlocks(fx, lace, l, r, 0, N);
        float pk100 = 0;
        for (int i = sr / 2 + sr / 12; i < sr / 2 + sr / 8; ++i)
            pk100 = std::max(pk100, std::abs(l[i]));
        check(pk100 < .002f, "120 Hz lamp notch does not whistle after sound stops");
    }

    // Fault 3: rendered spectra — gentle setting audible, strong setting eaten.
    {
        auto spectrum = [&](const InsertSlot& s, double& minDb, double& bw3, double& bw6, double& bw12) {
            InsertProc fx; makeMoth(fx, sr);
            const int N = sr * 2;
            std::vector<float> l(N), r(N), dry(N);
            uint32_t rng = 123456789u;
            for (int i = 0; i < N; ++i) {
                rng = rng * 1664525u + 1013904223u;
                float x = .04f * (float(int32_t(rng)) / 2147483648.f);
                for (int h = 1; h <= 24; ++h) {
                    x += (.18f / h) * tone(i, 220 * h, sr);
                    x += (.12f / h) * tone(i, 330 * h, sr);
                }
                x += .18f * tone(i, 2640, sr);
                l[i] = r[i] = dry[i] = x;
            }
            runBlocks(fx, s, l, r, 0, N);
            FftPlan fft(4096);
            std::vector<double> pd(2049, 0.0), pw(2049, 0.0), z(8192, 0.0);
            for (int pos = sr; pos + 4096 <= N; pos += 2048) {
                for (int j = 0; j < 4096; ++j) {
                    const double w = .5 * (1.0 - s88m::cos(6.283185307179586 * j / 4096.0));
                    z[2 * j] = dry[pos + j] * w;
                    z[2 * j + 1] = l[pos + j] * w;
                }
                fft.runInterleaved(z.data(), false, false);
                for (int k = 1; k < 2048; ++k) {
                    const double xr = .5 * (z[2 * k] + z[2 * (4096 - k)]);
                    const double xi = .5 * (z[2 * k + 1] - z[2 * (4096 - k) + 1]);
                    const double yr = .5 * (z[2 * k + 1] + z[2 * (4096 - k) + 1]);
                    const double yi = .5 * (z[2 * (4096 - k)] - z[2 * k]);
                    pd[k] += xr * xr + xi * xi;
                    pw[k] += yr * yr + yi * yi;
                }
            }
            const double binHz = double(sr) / 4096.0;
            int c3 = 0, c6 = 0, c12 = 0;
            minDb = 0;
            for (int k = 1; k < 2048; ++k) {
                const double hz = k * binHz;
                if (hz < 500 || hz > 14000) continue;
                const double db = 10.0 * s88m::log10((pw[k] + 1e-20) / (pd[k] + 1e-20));
                if (db < minDb) minDb = db;
                if (db < -3.0) ++c3;
                if (db < -6.0) ++c6;
                if (db < -12.0) ++c12;
            }
            bw3 = c3 * binHz; bw6 = c6 * binHz; bw12 = c12 * binHz;
        };
        double minDb = 0, bw3 = 0, bw6 = 0, bw12 = 0;
        spectrum(brushed, minDb, bw3, bw6, bw12);
        check(minDb <= -3.0 && bw3 >= 80.0, "gentle setting carves an audible hole");
        spectrum(lace, minDb, bw3, bw6, bw12);
        check(bw6 >= 600.0 && bw12 >= 250.0, "strong setting sounds eaten, not phaser-thin");
    }

    // Fault 4: low notes below 550 Hz must neither trigger attacks nor be chewed.
    for (int hz : {330, 440, 500}) {
        InsertProc fx; makeMoth(fx, sr);
        const int N = sr;
        std::vector<float> l(N), r(N);
        for (int i = 0; i < N; ++i) l[i] = r[i] = .7f * tone(i, hz, sr);
        runBlocks(fx, lace, l, r, 0, N);
        const auto m = fx.mothNow();
        check(m.starts == 0 && m.bites == 0, "low note does not wake or get chewed");
    }

    // Fault 5: lamp above Nyquist stays below half the sample rate and matches hole Hz.
    {
        const int lowSr = 22050;
        InsertProc fx; makeMoth(fx, lowSr);
        const int N = lowSr;
        std::vector<float> l(N), r(N);
        for (int i = 0; i < N; ++i) l[i] = r[i] = .3f * tone(i, 8000, lowSr);
        fx.lamp(16000);
        runBlocks(fx, lace, l, r, 0, N, lowSr);
        const auto m = fx.mothNow();
        check(m.lamp <= lowSr * .42f && m.flight <= lowSr * .42f
              && m.holes[0].depth > .5f && std::abs(m.holes[0].hz - m.lamp) < 1.f,
              "lamp above Nyquist clamps below half rate and matches hole");
        fx.lamp(-100);
        runBlocks(fx, lace, l, r, 0, 1024, lowSr);
        check(fx.mothNow().lamp > 1000.f, "negative lamp releases instead of pinning at 63 Hz");
    }

    // Fault 6: cross-octave glide moves smoothly in log-Hz, not an octave in one sample.
    {
        InsertProc fx; makeMoth(fx, sr);
        InsertSlot s = lace; s.p[1] = 0;
        const int N = sr / 2;
        std::vector<float> l(N), r(N);
        for (int i = 0; i < N; ++i) l[i] = r[i] = .25f * tone(i, 440, sr);
        fx.lamp(63);
        runBlocks(fx, s, l, r, 0, sr / 4);
        fx.lamp(16000);
        runBlocks(fx, s, l, r, sr / 4, sr / 4 + 48); // 1 ms
        check(fx.mothNow().flight < 600.f, "cross-octave lamp jump glides logarithmically");
    }

    // Fault 7: rate-consistent high-frequency notch bandwidth and wool decay.
    {
        auto offBand = [&](int rate) {
            InsertProc fx; makeMoth(fx, rate);
            InsertSlot s = lace; s.p[0] = 0; s.p[2] = 0;
            const int N = rate / 2;
            std::vector<float> l(N), r(N);
            for (int i = 0; i < N; ++i)
                l[i] = r[i] = .2f * tone(i, 14000, rate) + .2f * tone(i, 14700, rate);
            fx.lamp(14000);
            runBlocks(fx, s, l, r, 0, N, rate);
            double sum = 0;
            for (int i = N / 2; i < N; ++i) sum += l[i] * tone(i, 14700, rate);
            return float(std::abs(sum) * 8 / N);
        };
        const float a44 = offBand(44100), a96 = offBand(96000);
        check(std::abs(a44 - a96) < .03f, "high-frequency notch bandwidth matches across rates");

        auto woolDecay = [&](int rate) {
            InsertProc fx; makeMoth(fx, rate);
            const int N = rate / 2;
            std::vector<float> l(N, 0.f), r(N, 0.f);
            for (int i = 0; i < rate / 4; ++i) l[i] = r[i] = .3f * tone(i, 2000, rate);
            runBlocks(fx, lace, l, r, 0, rate / 4, rate);
            float w0 = 0; for (float x : fx.mothNow().wool) w0 = std::max(w0, x);
            runBlocks(fx, lace, l, r, rate / 4, rate / 4 + rate / 10, rate);
            float w1 = 0; for (float x : fx.mothNow().wool) w1 = std::max(w1, x);
            return w0 > 0 ? w1 / w0 : 0.f;
        };
        const float d48 = woolDecay(48000), d192 = woolDecay(192000);
        check(d48 > .1f && std::abs(d48 - d192) < .08f, "wool decay matches across sample rates");
    }

    // Fault 8: no denormals in active filter bank, while zero mix stays bit-exact.
    {
        InsertProc fx; makeMoth(fx, sr);
        const int N = sr / 4;
        std::vector<float> l(N), r(N);
        for (int i = 0; i < sr / 8; ++i) l[i] = r[i] = .3f * tone(i, 2000, sr);
        for (int i = sr / 8; i < N; ++i) l[i] = r[i] = 1e-41f;
        runBlocks(fx, lace, l, r, 0, N);
        int sub = 0;
        for (int i = sr / 8 + 2048; i < N; ++i)
            if (std::fpclassify(l[i]) == FP_SUBNORMAL) ++sub;
        check(sub == 0, "no denormals persist in active filter bank");

        fx.reset();
        InsertSlot drySlot = lace; drySlot.mix = 0;
        std::vector<float> dl(512, 1e-41f), dr(512, 1e-41f);
        const auto ref = dl;
        runBlocks(fx, drySlot, dl, dr, 0, 512);
        check(dl == ref, "zero mix stays bit-exact even on subnormals");
    }
}
}

int main() {
    for (int rate : {44100, 48000, 96000}) listen(rate);
    auditFaults();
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

    // Two tracks with Moth report independently.
    Studio two;
    two.prepare(48000, 128);
    check(two.setSong(Json::parse(R"({
        "v":4,"bpm":120,"tracks":[
          {"name":"A","mode":0,"level":80,"inserts":[{"type":"MOTH","on":1,"mix":70}],"patterns":[{"len":16,"notes":[]}]},
          {"name":"B","mode":0,"level":80,"inserts":[{"type":"MOTH","on":1,"mix":70}],"patterns":[{"len":16,"notes":[]}]}
        ],
        "scenes":[{"name":"A","pats":[0,0]}],"sections":[{"scene":0,"bars":2,"repeat":1}]
    })")), "two-track song loads");
    two.engine().process(l, r, nullptr, 128);
    two.call("mothLamp", Json::parse("[1,0,3456]"), handled);
    two.engine().process(l, r, nullptr, 128);
    const auto st2 = Json::parse(two.statusJson(false));
    check(st2["moth"][size_t(0)]["lamp"].integer(-1) == 2000
          && st2["moth"][size_t(1)]["lamp"].integer(-1) == 3456,
          "each track reports only its own moth");
    return failures != 0;
}
