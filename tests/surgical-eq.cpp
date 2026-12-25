// s88surgical. Keep the checks in release builds too.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "SurgicalEq.h"
#include "Model.h"
#include <cassert>
#include <cmath>

using namespace s88;

static InsertSlot flat() {
    InsertSlot s;
    s.type = INS_SURGICAL;
    for (int k = 0; k < insertCapacity; ++k) s.p[k] = insertUnset(s.type, k);
    return s;
}

static void bypass(double rate) {
    SurgicalEq eq;
    auto s = flat();
    s.p[70] = float(100 * std::log(200. / 20) / std::log(900.));
    s.p[71] = 0;
    s.p[76] = 30;
    s.p[87] = 100;
    float prev = 0, last = 0;
    for (int i = 0; i < int(rate); ++i) {
        if (i == int(rate / 4)) s.p[87] = 0;
        if (i == int(rate / 2)) s.p[87] = 100;
        if (i == int(rate * .75)) s.p[87] = 0;
        float dry = float(.2 * std::sin(2 * 3.141592653589793 * 200 * i / rate));
        float l = dry, r = -dry;
        eq.process(s, rate, &l, &r, 1, nullptr, -1);
        assert(l == -r);
        if (i > 1) assert(std::abs(l - 2 * last + prev) < .005);
        prev = last;
        last = l;
        if (i < rate * .24 || (i > rate * .52 && i < rate * .74)) {
            assert(l == dry && eq.move(7) == 0);
        }
        if (i > rate * .95) assert(std::abs(l) < .03);
    }
}

static void switchCuts() {
    SurgicalEq eq;
    auto s = flat();
    s.p[0] = float(100 * std::log(200. / 20) / std::log(900.));
    for (float edge : {50.f, 67.f}) {
        s.p[3] = edge;
        float last = 0, prev = 0;
        for (int block = 0; block < 120; ++block) {
            s.p[92] = float(block / 10 % 3 * 50);
            s.p[80] = block % 17 == 4 ? 100 : 0; // reverse before the fade ends
            float l[128], r[128];
            for (int j = 0; j < 128; ++j)
                l[j] = r[j] = float(.1 * std::sin((128 * block + j) * .026));
            eq.process(s, 48000, l, r, 128, nullptr, -1);
            for (float v : l) {
                if (block) assert(std::abs(v - 2 * last + prev) < .005);
                prev = last;
                last = v;
            }
        }
    }
}

static void displayOnly() {
    SurgicalEq a, b;
    auto s = flat();
    s.p[1] = 75;
    for (int i = 0; i < 64; ++i) {
        auto changed = s;
        changed.p[89] = changed.p[90] = 100;
        changed.p[91] = float(i % 4 * 33);
        changed.p[92] = 100; // no slope on a bell
        float l[128] = {.2f}, r[128] = {.1f}, x[128] = {.2f}, y[128] = {.1f};
        a.process(s, 48000, l, r, 128, nullptr, -1);
        b.process(changed, 48000, x, y, 128, nullptr, -1);
        for (int j = 0; j < 128; ++j) assert(l[j] == x[j] && r[j] == y[j]);
    }
}

static void detector() {
    SurgicalEq eq;
    auto s = flat();
    s.p[70] = float(100 * std::log(1000. / 20) / std::log(900.));
    s.p[76] = 25;
    s.p[75] = 50; // -30 dBFS
    for (int i = 0; i < 24000; ++i) {
        float l = 0, r = 0;
        float key = float(.1 * std::sin(2 * 3.141592653589793 * 1000 * i / 48000));
        eq.process(s, 48000, &l, &r, 1, &key, -1);
    }
    assert(std::abs(eq.level(7) + 20) < .01 && eq.level(0) == -120);
    assert(std::abs(eq.move(7) + 9) < .01);
}

static void trim() {
    SurgicalEq eq;
    auto s = flat();
    s.mix = 40;
    float last = .2f;
    for (int i = 0; i < 1600; ++i) {
        if (i == 300) s.p[88] = 100;
        if (i == 800) s.p[88] = 0;
        if (i == 1200) s.p[88] = 50;
        float l = .2f, r = -.1f;
        eq.process(s, 48000, &l, &r, 1, nullptr, -1);
        assert(std::abs(l - last) < .003 && r == -.5f * l);
        if (i == 700 || i == 1100 || i == 1500) {
            double wet = std::pow(10., (s.p[88] - 50) * .36 / 20);
            assert(std::abs(l - .2 * (.6 + .4 * wet)) < 1e-6);
        }
        last = l;
    }
}

// Check both cuts in the bilinear transform's frequency domain.
// The cutoff stays at -3.01 dB.
static void slopes(double rate) {
    const double pi = 3.141592653589793;
    for (int edge : {3, 6}) for (int slope = 0; slope < 3; ++slope) {
        SurgicalEq eq;
        auto s = flat();
        s.p[0] = float(100 * std::log(1000. / 20) / std::log(900.));
        s.p[3] = edge == 3 ? 50 : 67;
        s.p[92] = float(slope * 50);
        constexpr int n = 8192;
        float l[n] = {1}, r[n] = {1};
        eq.process(s, rate, l, r, n, nullptr, -1);
        auto db = [&](double ratio) {
            const double g = std::tan(pi * 1000 / rate);
            const double w = 2 * std::atan(g * (edge == 3 ? 1 / ratio : ratio));
            double x = 0, y = 0;
            for (int i = 0; i < n; ++i) {
                assert(l[i] == r[i] && std::isfinite(l[i]));
                x += l[i] * std::cos(i * w);
                y += l[i] * std::sin(i * w);
            }
            return 20 * std::log10(std::hypot(x, y));
        };
        assert(std::abs(db(1) + 3.0103) < .01);
        // Use the exact Butterworth response before float noise dominates.
        const int order = 2 << slope;
        const double ratio = slope == 2 ? 2 : 4;
        const double loss = 10 * std::log10(1 + std::pow(ratio, 2 * order));
        assert(std::abs(db(ratio) + loss) < .03);
    }
}

int main() {
    trim();
    detector();
    switchCuts();
    displayOnly();
    for (double rate : {44100., 48000., 96000., 192000.}) {
        bypass(rate);
        slopes(rate);
    }
}
