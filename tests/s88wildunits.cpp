// WILD's units (docs/WILD.md) as players of, and through, other things: the energy accounts with everything moving, pitch, the
// push back, what each is for, and chance settings. build/s88wildunits [fuzz ROUNDS]
#include "NetPlay.h"
#include "../src/stellate88/Unit.h"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const std::string& w) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", w.c_str()); if (!ok) ++failures; }
std::string num(double v) { char b[40]; std::snprintf(b, sizeof b, "%.3g", v); return b; }
struct Chance { uint32_t s = 1; double u() { s = s * 1664525u + 1013904223u; return double(s >> 8) / 16777216.0; } };
using Sound = std::vector<float>; // left, right
constexpr double SR = NetPlay::SR;
double rms(const Sound& a, double from, double to) { double s = 0; long n = 0; for (size_t i = 2 * size_t(from * SR); i < 2 * size_t(to * SR) && i < a.size(); ++i, ++n) s += double(a[i]) * a[i]; return n ? std::sqrt(s / double(n)) : 0; }
bool finite(const Sound& a) { for (float x : a) if (!std::isfinite(x)) return false; return true; }
double peak(const Sound& a) { double m = 0; for (float x : a) m = std::max(m, double(std::fabs(x))); return m; }
double line(const Sound& a, double hz, double from, double to) { // a line's height (both sides together), a Hann window
    const size_t i0 = size_t(from * SR), i1 = size_t(to * SR); double re = 0, im = 0;
    for (size_t i = i0; i < i1; ++i) { const double w = .5 - .5 * std::cos(2 * M_PI * double(i - i0) / double(i1 - i0)), p = 2 * M_PI * hz * double(i) / SR, x = .5 * (a[2 * i] + a[2 * i + 1]); re += x * w * std::cos(p); im += x * w * std::sin(p); }
    return 4 * std::hypot(re, im) / double(i1 - i0);
}
Sound once(const std::string& j, double key, double secs, double hold = 9) { NetPlay p(j); if (!p.ok) { check(false, p.why); return Sound(size_t(secs * SR) * 2); } p.note(key, .9f); return p.play(secs, [&](double t) { p.c.held = t < hold; }); }

struct Case { const char* what; const char* json; double key; };
const Case CASES[] = {
    { "a shout into a piano's strings", R"({"slots":[{"unit":"shout"},{"unit":"open_strings","life":"note"}],"joints":[["shout.mouth","open_strings.bridge","turn"]]})", 52 },
    { "a shout into a bell", R"({"slots":[{"unit":"shout"},{"unit":"body","set":{"shape":5}}],"joints":[["shout.mouth","body.strike","turn"]]})", 57 },
    { "a bird on a cello", R"({"slots":[{"unit":"syrinx"},{"unit":"cello"}],"joints":[["syrinx.beak","cello.contact","turn",{"ratio":0.1}]]})", 57 },
    { "a bird on a string", R"({"slots":[{"unit":"syrinx"},{"unit":"string"}],"joints":[["syrinx.beak","string.contact","turn",{"ratio":0.1}]]})", 69 },
    { "a press on a bell", R"({"slots":[{"unit":"press","set":{"rate":7,"rattle":0.5}},{"unit":"body","set":{"shape":5}}],"joints":[["press.head","body.strike"]]})", 57 },
    { "gears on a plate", R"({"slots":[{"unit":"gears"},{"unit":"body","set":{"shape":4}}],"joints":[["gears.shaft","body.strike"]]})", 50 },
    { "a scrape on a bar", R"({"slots":[{"unit":"scrape"},{"unit":"body","set":{"shape":2}}],"joints":[["scrape.point","body.strike"]]})", 57 },
    { "a crowd leaning on a plate", R"({"slots":[{"unit":"crowd"},{"unit":"body","set":{"shape":4}}],"joints":[["crowd.air","body.strike","turn"]]})", 52 },
};

void books() {
    for (const Case& k : CASES) for (int moving = 0; moving < 2; ++moving) {
        NetPlay p(k.json); if (!p.ok) { check(false, std::string(k.what) + ": " + p.why); continue; }
        p.note(k.key, .9f); p.run.keepBooks(true);
        Chance r; const auto base = p.N; double worst = 0, scale = 0;
        const Sound a = p.play(1, [&](double t) {
            p.c.held = t < .7;
            const double in = p.run.work(), e = p.run.energy(), out = p.run.lost(); scale = std::max(scale, std::max(std::fabs(in), e)); worst = std::max(worst, std::fabs(in - e - out));
            if (moving) for (size_t i = 0; i < p.N.row[0].size(); ++i) if (r.u() < .02) p.N.row[0][i] = float(base.row[0][i] + (r.u() - .5) * .8 * (r.u() < .5 ? 1 : .2));
        });
        if (std::strstr(k.json, "cello")) { check(finite(a) && p.run.energy() < 1.001 * p.run.work(), std::string(k.what) + (moving ? ", everything moving" : "") + ": the cello keeps no account of what it loses, but holds no more than was put in"); continue; }
        check(finite(a) && scale > 0 && worst < 3e-3 * scale, std::string(k.what) + (moving ? ", everything moving" : "") + ": in less stored less lost, " + num(worst) + " J of " + num(scale));
    }
}

void uses() {
    // the key is the pitch, where there is one
    std::string off;
    const struct { const char* name; const char* json; } T[] = { { "shout", R"({"slots":[{"unit":"shout","set":{"word":0,"rough":0,"scoop":0}}]})" }, { "syrinx", R"({"slots":[{"unit":"syrinx","set":{"sweep":0,"rate":0.05}}]})" },
        { "gears", R"({"slots":[{"unit":"gears","set":{"wear":0}},{"unit":"body","set":{"shape":4}}],"joints":[["gears.shaft","body.strike"]]})" }, { "scrape", R"({"slots":[{"unit":"scrape","set":{"rough":0}},{"unit":"body","set":{"shape":2}}],"joints":[["scrape.point","body.strike"]]})" } };
    for (const auto& t : T) for (int key : { 48, 69 }) { const auto a = once(t.json, key, 1.6); const double hz = 440 * std::exp2((key - 69) / 12.0); double on = 0; for (int c = -15; c <= 15; c += 3) on = std::max(on, line(a, hz * std::exp2(c / 1200.0), .5, 1.5)); const double side = std::max(line(a, hz * 1.04, .5, 1.5), line(a, hz / 1.04, .5, 1.5)); if (!(on > 4 * side)) off += std::string(" ") + t.name + " " + std::to_string(key) + " " + num(on / side); }
    check(off.empty(), "the key is the pitch" + off);
    { // what it is held to pushes back on a throat
        const std::string j = R"({"slots":[{"unit":"shout","set":{"rough":0,"word":0}},{"unit":"string","level":0,"set":{"weight":8}}],"joints":[["shout.mouth","string.contact","turn")";
        const auto a = once(j + "]]}", 50, 1), b = once(j + ",{\"amount\":0}]]}", 50, 1); double d = 0, e = 0;
        for (size_t i = 0; i < a.size(); ++i) { d += double(a[i] - b[i]) * (a[i] - b[i]); e += double(b[i]) * b[i]; }
        check(std::sqrt(d / e) > .02, "a string held to a mouth changes what the mouth says (by " + num(std::sqrt(d / e)) + " of it)");
    }
    { // a kick shouts
        const std::string j = R"({"slots":[{"unit":"press","set":{"rate":2}},{"unit":"body","level":0},{"unit":"shout","set":{"word":0,"effort":0.5}}],"cables":[["press.force","shout.push",AMT]],"joints":[["press.head","body.strike"]]})";
        auto with = [&](const char* amt) { std::string q = j; q.replace(q.find("AMT"), 3, amt); return once(q, 45, 1.6); };
        const auto on = with("1"), none = with("0"); double d = 0, e = 0; for (size_t i = 0; i < on.size(); ++i) { d += double(on[i] - none[i]) * (on[i] - none[i]); e += double(none[i]) * none[i]; }
        check(std::sqrt(d / e) > .1, "a press on the lungs is heard in the shout (" + num(std::sqrt(d / e)) + " of it)");
    }
    { // ice: high notes first, and the energy it is given is what comes out
        const auto a = once(R"({"slots":[{"unit":"press","set":{"clock":-1,"rate":0.1,"hardness":100000000,"mass":1}},{"unit":"body","level":0,"set":{"shape":2,"decay":0.03}},{"unit":"ice","set":{"far":1,"depth":0.9,"shore":0,"ring":0}}],"cables":[["body.rim","ice.in",1]],"joints":[["press.head","body.strike"]]})", 60, .5);
        double tm[2]; int q = 0; for (double hz : { 400.0, 4000.0 }) { double t = 0, w = 0; for (int i = 0; i < 40; ++i) { const double e = std::pow(line(a, hz, i * .004, i * .004 + .012), 2); t += e * i * .004; w += e; } tm[q++] = t / w; }
        check(tm[0] > tm[1] + .004, "through ice, 4 kHz arrives before 400 Hz (" + num(1000 * tm[1]) + " and " + num(1000 * tm[0]) + " ms)");
    }
    { // insects fall into step, and a bang sets them off together
        auto step = [&](const char* tie) { NetPlay p(std::string(R"({"slots":[{"unit":"swarm","set":{"count":16,"chirp":4,"fly":0,"together":)") + tie + "}}]}"); p.note(80, .9f); const auto a = p.play(8); double m = 0, s = 0; int n = 0; for (double t = 4; t < 7.9; t += .02) { const double e = rms(a, t, t + .02); m += e; s += e * e; ++n; } m /= n; return std::sqrt(std::max(0.0, s / n - m * m)) / m; };
        const double loose = step("0"), tied = step("1"); check(tied > 1.5 * loose, "a swarm that listens falls into step (its loudness swings by " + num(loose) + " alone, " + num(tied) + " together)");
    }
    { // a shout let go of ends, and everything is quiet at last
        std::string on; for (const Case& k : CASES) { NetPlay p(k.json); p.note(k.key, .9f); const auto a = p.play(1, [&](double t) { p.c.held = t < .3; }); (void)a; for (int i = 0; i < 4; ++i) p.play(10); if (!p.run.done()) on += std::string(" ") + k.what + ";"; }
        check(on.empty(), "let go of, every one of them ends" + on);
    }
    { const auto a = once(CASES[2].json, 57, .7), b = once(CASES[2].json, 57, .7); check(a == b, "the same note is the same sound"); }
}

void fuzz(int rounds) {
    Chance r; double most = 0; int bad = 0; std::string which;
    for (int i = 0; i < rounds; ++i) for (const Case& k : CASES) {
        NetPlay p(k.json); r.s = uint32_t(i * 7919 + 13); p.note(20 + 90 * r.u(), float(r.u()), uint32_t(i));
        for (float& v : p.N.row[0]) v = float(r.u());
        const auto a = p.play(.4, [&](double t) { p.c.held = t < .25; if (r.u() < .1) p.c.hz *= std::exp2((r.u() - .5) * 2); p.c.hz = std::min(8000.0, std::max(20.0, p.c.hz)); for (float& v : p.N.row[0]) if (r.u() < .03) v = float(r.u()); });
        const double q = peak(a); most = std::max(most, q); if (!finite(a) || p.run.broken() || q > 1000) { if (!bad++) which = std::string(k.what) + ", round " + std::to_string(i) + ", peak " + num(q); }
    }
    check(bad == 0, std::to_string(rounds) + " rounds of chance settings, moved at chance: nothing breaks (the largest " + num(most) + ") " + which);
}
} // namespace

int main(int argc, char** argv) {
    if (argc > 2 && !std::strcmp(argv[1], "fuzz")) fuzz(std::atoi(argv[2]));
    else { books(); uses(); fuzz(25); }
    std::printf(failures ? "%d FAILED\n" : "WILD UNITS PASSED\n", failures);
    return failures != 0;
}
