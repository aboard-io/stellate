// Unison (docs/SIGNAL-CHAIN.md): as loud as one voice however many copies there are and however wide, neither side sharper than
// the other, copies that beat when they are hard synced, and the SIMD voices against the scalar reference.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000, PI = 3.14159265358979323846;
constexpr int BL = 128;
struct Out { std::vector<float> L, R; };
std::string op(const std::string& type, const std::string& f) { return "{\"type\":\"" + type + "\",\"level\":40," + f + ",\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}"; }
std::string copies(int n, int detune) { return ",\"unison\":" + std::to_string(n) + ",\"detune\":" + std::to_string(detune); }
Out play(const std::string& ops, const std::vector<int>& notes, double secs, int width, bool simd = true, int cards = 0) {
    Studio st;
    st.prepare(SR, BL);
    st.setSong("{\"v\":4,\"bpm\":120,\"master\":60,\"limits\":{},\"tracks\":[{\"mode\":0,\"level\":80,\"patch\":{\"algo\":11,\"filter\":0,\"slop\":" + std::to_string(cards) + ",\"width\":" + std::to_string(width) + ",\"ops\":["
        + ops + "]},\"patterns\":[{\"len\":16,\"notes\":[]}]}],\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0}}");
    st.engine().setSimd(simd);
    std::vector<float> L(BL), R(BL);
    Out o;
    st.engine().process(L.data(), R.data(), nullptr, BL);
    for (const int n : notes) st.engine().noteOn(0, n, 100);
    while (double(o.L.size()) < secs * SR) { st.engine().process(L.data(), R.data(), nullptr, BL); o.L.insert(o.L.end(), L.begin(), L.end()); o.R.insert(o.R.end(), R.begin(), R.end()); }
    return o;
}
double energy(const std::vector<float>& x, double from, double to) { double e = 0; for (size_t i = size_t(from * SR); i < size_t(to * SR); ++i) e += double(x[i]) * x[i]; return e / ((to - from) * SR); }
// both sides' power over several notes, in dB
double loud(const std::string& ops, int width, double from, double to) {
    double e = 0;
    for (const int n : { 43, 48, 53, 58, 64, 69 }) { const Out o = play(ops, { n }, to, width); e += energy(o.L, from, to) + energy(o.R, from, to); }
    return 10 * std::log10(e / 6);
}
// a side's pitch over a sine's, in cents: the mean speed of its analytic signal, weighed by its power
double lean(const std::vector<float>& x, double hz) {
    double re = 0, im = 0, turn = 0, all = 0, was[2] = {};
    const int hop = 480; // (10 ms: a sine's turn against a steady one's)
    for (size_t at = 4800; at + hop <= x.size(); at += hop) {
        re = im = 0;
        for (int i = 0; i < hop; ++i) { const double p = 2 * PI * hz * double(at + size_t(i)) / SR, w = 0.5 - 0.5 * std::cos(2 * PI * i / hop); re += w * x[at + size_t(i)] * std::cos(p); im -= w * x[at + size_t(i)] * std::sin(p); }
        const double c = re * was[0] + im * was[1], s = im * was[0] - re * was[1];
        turn += s; all += c; was[0] = re; was[1] = im;
    }
    return 1200 * std::log2(1 + std::atan2(turn, all) / (2 * PI) * SR / hop / hz);
}
// how far a note's loudness swings, 20 ms by 20 ms, in dB (the standard deviation)
double swing(const std::vector<float>& x) {
    std::vector<double> d;
    double mean = 0, v = 0;
    for (double t = 0.2; t + 0.02 < double(x.size()) / SR; t += 0.02) d.push_back(10 * std::log10(energy(x, t, t + 0.02) + 1e-12));
    for (const double y : d) mean += y / double(d.size());
    for (const double y : d) v += (y - mean) * (y - mean) / double(d.size());
    return std::sqrt(v);
}
} // namespace

int main() {
    const struct { const char* name; std::string type, f; bool steady; } kinds[] = {
        { "saw", "OSC", "\"wave\":2", true }, { "square", "OSC", "\"wave\":3", true }, { "table", "TABLE", "\"table\":\"SAW\",\"pos\":40", true },
        { "PD", "PD", "\"wave\":0,\"pos\":60", true }, { "FM sine", "FM", "\"wave\":0", true }, { "SHAPER", "SHAPER", "\"wave\":0,\"pos\":40", true },
        { "FORMANT", "FORMANT", "\"wave\":0,\"pos\":40", false }, { "VECTOR", "VECTOR", "\"wave\":0,\"pos\":40", true } };
    for (const auto& k : kinds) {
        const double one = loud(op(k.type, k.f), 0, 0.5, 6), hit = loud(op(k.type, k.f), 0, 0, 0.1);
        double worst = 0;
        std::printf("     %-8s against one voice, dB (its first 100 ms):", k.name);
        for (const int n : { 2, 4, 7, 8 }) for (const int w : { 0, 100 }) {
            const std::string many = op(k.type, k.f + copies(n, 20));
            const double d = loud(many, w, 0.5, 6) - one;
            std::printf(" %dx%s %+.1f (%+.1f)", n, w ? " wide" : "", d, loud(many, w, 0, 0.1) - hit);
            worst = std::max(worst, std::fabs(d));
        }
        std::printf("\n");
        check(worst < 1.5 || !k.steady, std::string(k.name) + ": as loud in unison as alone");
    }
    // the sides: a sine in unison, 25 cents either way, hard left and right
    for (int n = 2; n <= 8; ++n) {
        double l = 0, r = 0, el = 0, er = 0;
        for (const int note : { 60, 64, 69 }) {
            const double hz = 440 * std::pow(2, (note - 69) / 12.0);
            const Out o = play(op("OSC", "\"wave\":0" + copies(n, 25)), { note }, 8, 100);
            l += lean(o.L, hz) / 3; r += lean(o.R, hz) / 3; el += energy(o.L, 0.5, 8); er += energy(o.R, 0.5, 8);
        }
        std::printf("     %d copies: left %+.1f cents, right %+.1f; %.1f dB apart\n", n, l, r, 10 * std::log10(er / el));
        check(std::fabs(10 * std::log10(er / el)) < 1.5 && (n < 4 || std::fabs(r - l) < 4), "neither side is sharper, nor louder");
    }
    // hard sync: each copy against a master of its own
    const std::string master = "{\"type\":\"OSC\",\"level\":0,\"wave\":0,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}";
    for (const bool after : { true, false }) {
        const auto synced = [&](int n) { const std::string s = op("OSC", std::string("\"wave\":2,\"coarse\":7,\"sync\":") + (after ? "1" : "2") + copies(n, 15)); return play(after ? master + "," + s : s + "," + master, { 48 }, 4, 0).L; };
        const double one = swing(synced(1)), three = swing(synced(3));
        std::printf("     a synced saw's loudness swings %.2f dB alone, %.2f with three copies\n", one, three);
        check(one < 0.5 && three > 1, "synced copies beat");
    }
    // CARDS: two copies with no DETUNE, one a side, each on a slow walk of its own (the voice's own drift moves both)
    for (const int cards : { 0, 15, 100 }) {
        const double hz = 440 * std::pow(2, -9 / 12.0);
        const Out o = play(op("OSC", "\"wave\":0" + copies(2, 0)), { 60 }, 24, 100, true, cards);
        std::vector<double> d;
        for (size_t at = 0; at + 48000 <= o.L.size(); at += 24000) {
            const auto part = [&](const std::vector<float>& x) { return lean(std::vector<float>(x.begin() + long(at), x.begin() + long(at) + 48000), hz); };
            d.push_back(part(o.R) - part(o.L));
        }
        const auto [lo, hi] = std::minmax_element(d.begin(), d.end());
        double step = 0;
        for (size_t i = 1; i < d.size(); ++i) step = std::max(step, std::fabs(d[i] - d[i - 1]));
        std::printf("     CARDS %d: the copies %.1f to %.1f cents apart over 24 s, moving %.1f at most in half a second\n", cards, *lo, *hi, step);
        check(cards == 0 ? *hi - *lo < 0.05 : *hi - *lo > cards * 0.08 && *hi - *lo < cards * 0.4 && step < cards * 0.11, "each copy wanders, slowly, as far as CARDS says");
    }
    bool same = true;
    for (const char* f : { "\"wave\":2", "\"wave\":3,\"pw\":30", "\"wave\":13,\"pos\":70", "\"wave\":2,\"pan\":40" }) for (const int n : { 2, 3, 8 }) for (const int w : { 0, 45, 100 }) {
        const std::string ops = op("OSC", f + copies(n, 20)) + "," + op("TABLE", "\"table\":\"SAW\",\"pos\":40" + copies(n, 12));
        const Out a = play(ops, { 40, 55, 71, 90, 97 }, 0.2, w, true, 60), b = play(ops, { 40, 55, 71, 90, 97 }, 0.2, w, false, 60);
        same = same && std::memcmp(a.L.data(), b.L.data(), a.L.size() * sizeof(float)) == 0 && std::memcmp(a.R.data(), b.R.data(), a.R.size() * sizeof(float)) == 0;
    }
    check(same, "the SIMD voices and the scalar reference, bit for bit");
    std::printf(failures ? "%d FAILED\n" : "UNISON TESTS PASSED\n", failures);
    return failures ? 1 : 0;
}
