// FEVER by itself (docs/RACK-MACHINES.md): what it costs, what folds back, its arpeggio and its clock, and what TEMPERATURE and SWEAT do.
//   build/engine/fever [name]      build/engine/fever cost: on a quiet machine
#include "Unit.h"
#include "FxPack.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <map>
#include <string>
#include <vector>
using namespace s88;
namespace {
using Set = std::map<std::string, float>; using Wave = std::vector<float>; const char* only = nullptr; int failures = 0;
bool wanted(const std::string& n) { return !only || n.find(only) != std::string::npos; }
void check(bool ok, const std::string& what, double got, const char* want) { std::printf("%s %s: %.4g (%s)\n", ok ? "ok  " : "FAIL", what.c_str(), got, want); if (!ok) ++failures; }
double db(double x) { return 20 * std::log10(std::fabs(x) + 1e-12); }
struct One {
    const unit::Decl* d = unit::find("fever"); std::unique_ptr<unit::Unit> u; std::vector<float> in; StruckNotes keys; double sr, hz = 440; long long n = 0; Wave l, r, step; bool runs = true; std::function<void(One&, long long)> each;
    One(const Set& s = {}, double rate = 48000) : sr(rate) { std::string why; u = d->make(*d, Json(), sr, &why); for (const auto& i : d->in) in.push_back(i.def); for (const auto& [k, v] : s) set(k, v); }
    void set(const std::string& k, float v) { const int i = d->findIn(k); if (i < 0) check(false, "an input " + k, 0, "there"); else in[size_t(i)] = v; }
    void route(int i, int from, int to, float by) { const std::string n_ = std::to_string(i); set("from" + n_, float(from)); set("to" + n_, float(to)); set("by" + n_, by); }
    void cord(const char* k) { const int i = d->findIn(k); u->plugged[i >> 6] |= 1ull << (i & 63); }
    void down(int key, float v = .9f) { keys.down[key >> 5] |= 1u << (key & 31); hz = 440 * std::pow(2., (key - 69) / 12.); unit::NoteOn o; o.hz = hz; o.key = key; o.vel = v; u->start(o); }
    void up(int key) { keys.down[key >> 5] &= ~(1u << (key & 31)); }
    void run(double secs, bool keep = true) {
        float out[unit::maxOut] = {}; for (const long long to = n + llround(secs * sr / 16) * 16; n < to; n += 16) {
            unit::Block b; b.in = in.data(); b.hz = hz; b.held = (keys.down[0] | keys.down[1] | keys.down[2] | keys.down[3]) != 0; b.vel = .9f; b.n = 16; b.song.time = double(n) / sr; b.song.beat = 2 * b.song.time; b.song.step = 2 / sr; b.song.running = runs; b.song.struck = &keys; u->control(b);
            for (int i = 0; i < 16; ++i) { if (each) each(*this, n + i); u->end(in.data(), out); if (keep) { l.push_back(out[0]); r.push_back(out[1]); step.push_back(out[2]); } }
        }
    }
};
double rms(const Wave& x, double a, double b, double sr = 48000) { double e = 0; const size_t i0 = size_t(a * sr), i1 = std::min(x.size(), size_t(b * sr)); for (size_t i = i0; i < i1; ++i) e += double(x[i]) * x[i]; return std::sqrt(e / double(std::max<size_t>(1, i1 - i0))); }
// how much is between the partials of HZ, under 15 kHz, against all of it: what has folded
double folded(const Wave& x, double a, double hz, double sr = 48000, double top = 15000) {
    const int N = 16384; std::vector<double> c(N); for (int i = 0; i < N; ++i) { const double t = 2 * M_PI * i / N, w = .35875 - .48829 * std::cos(t) + .14128 * std::cos(2 * t) - .01168 * std::cos(3 * t); c[size_t(i)] = w * x[size_t(a * sr) + size_t(i)]; }
    double in = 0, off = 0; for (int k = 8; k < top / sr * N; ++k) { double re = 0, im = 0; const double w = 2 * M_PI * k / N, cr = std::cos(w), ci = std::sin(w); double zr = 1, zi = 0; for (int i = 0; i < N; ++i) { re += c[size_t(i)] * zr; im += c[size_t(i)] * zi; const double q = zr * cr - zi * ci; zi = zr * ci + zi * cr; zr = q; } const double f = k * sr / N, near = std::fabs(f / hz - std::round(f / hz)) * hz; (near < 5 * sr / N ? in : off) += re * re + im * im; }
    return 10 * std::log10(off / (in + off) + 1e-20);
}
const Set BARE = { { "kind1", 0 }, { "wave1", 0 }, { "vol1", 1 }, { "vol2", 0 }, { "drive", 0 }, { "cutoff1", 20000 }, { "cutoff2", 20000 }, { "opens1", 0 }, { "peak1", 0 }, { "keys1", 0 }, { "keys2", 0 }, { "apart", 0 }, { "sustain1", 1 } };
Set with(Set a, const Set& b) { for (const auto& [k, v] : b) a[k] = v; return a; }

void cost() {
    if (!only || std::strcmp(only, "cost")) return; // (only when it is asked for: on a busy machine it says how busy that is)
    struct C { const char* name; Set s; double most; }; const Set all = { { "kind1", 1 }, { "saws1", 9 }, { "kind2", 1 }, { "saws2", 9 }, { "vol2", .8f }, { "fm", .3f }, { "ring", .3f }, { "synced", 1 }, { "vol3", .5f }, { "kind3", 3 }, { "sub", .5f }, { "noise", .3f }, { "steep2", 1 }, { "drive", .5f }, { "shape", 2 }, { "chorus", .5f }, { "phaser", .5f }, { "delay", .5f }, { "room", .5f }, { "sweat", .5f }, { "heat", .5f }, { "sustain1", 1 } };
    for (const C& c : { C { "as it comes", {}, 12 }, C { "everything on", all, 12 } }) {
        One o(c.s); for (int i = 1; i <= 16; ++i) o.route(i, 1 + i % 12, i, .1f); for (int k = 0; k < 12; ++k) o.down(36 + 4 * k); o.run(.3, false); double best = 1e9; for (int k = 0; k < 5; ++k) { const auto t = std::chrono::steady_clock::now(); o.run(.5, false); best = std::min(best, std::chrono::duration<double>(std::chrono::steady_clock::now() - t).count() / .5); }
        check(100 * best < c.most, std::string("cost, twelve keys, ") + c.name + ", % of this core", 100 * best, "under 12");
    }
}
void folds() {
    if (!wanted("folds")) return; const auto one = [](const char* name, const Set& s, int key, double most) { One o(with(BARE, s)); o.down(key); o.run(.8); const double d = folded(o.l, .3, 440 * std::pow(2., (key - 69) / 12.)); check(d < most, std::string("folds, ") + name + ", key " + std::to_string(key) + ", dB", d, ("under " + std::to_string(int(most))).c_str()); };
    for (int key : { 84, 100 }) { one("a saw", {}, key, -60); one("a pulse", { { "wave1", 1 }, { "width1", .3f } }, key, -60); one("a drawn wave", { { "kind1", 2 }, { "table1", 10 }, { "wave1", .7f } }, key, -60); one("a square under it", { { "vol1", 0 }, { "sub", 1 }, { "semi1", 12 } }, key, -60); }
    one("soft", { { "drive", .5f } }, 88, -50); one("hard", { { "drive", .5f }, { "shape", 1 } }, 88, -45); one("folded", { { "drive", .25f }, { "shape", 2 } }, 88, -40); one("turned over", { { "drive", .7f }, { "shape", 3 } }, 88, -50);
    one("held to the first", { { "vol1", 0 }, { "vol2", 1 }, { "kind2", 0 }, { "wave2", 0 }, { "synced", 1 }, { "semi2", 7 }, { "fine2", .3f } }, 84, -55); one("pushed by the first", { { "vol1", 0 }, { "vol2", 1 }, { "kind2", 2 }, { "table2", 0 }, { "wave2", 0 }, { "fine2", 0 }, { "fm", .5f } }, 76, -45);
    one("a drawn wave held to the first", { { "vol1", 0 }, { "vol2", 1 }, { "kind2", 2 }, { "table2", 1 }, { "wave2", .3f }, { "synced", 1 }, { "semi2", 7 }, { "fine2", .3f } }, 72, -50); one("a pulse held to the first", { { "vol1", 0 }, { "vol2", 1 }, { "kind2", 0 }, { "wave2", 1 }, { "synced", 1 }, { "semi2", 7 }, { "fine2", .3f } }, 84, -55);
}
// the walk of an arpeggio, heard as which key each step is
std::vector<int> walk(One& o, double from, double step, int count) { std::vector<int> out; for (int i = 0; i < count; ++i) { const size_t a = size_t((from + i * step + .01) * 48000); const int N = int(step * .4 * 48000); double best = 0; int key = -1; if (rms(o.l, double(a) / 48000, double(a + size_t(N)) / 48000) > 1e-3) for (int k = 36; k < 96; ++k) { const double w = 2 * M_PI * 440 * std::pow(2., (k - 69) / 12.) / 48000; double c = 0, s = 0; for (int q = 0; q < N; ++q) { const double h = .5 - .5 * std::cos(2 * M_PI * q / N); c += h * o.l[a + size_t(q)] * std::cos(w * q); s += h * o.l[a + size_t(q)] * std::sin(w * q); } if (c * c + s * s > best) { best = c * c + s * s; key = k; } } out.push_back(key); } return out; }
void arp() {
    if (!wanted("arp")) return; const Set sine = with(BARE, { { "kind1", 2 }, { "table1", 0 }, { "wave1", 0 }, { "arp", 1 }, { "arp_rate", 4 }, { "release1", .005f }, { "touch", 0 } });
    const auto said = [](const std::vector<int>& w) { std::string s; for (int k : w) s += std::to_string(k) + " "; return s; }; const auto is = [&](const char* name, const std::vector<int>& got, const std::vector<int>& want) { check(got == want, std::string("arp, ") + name + ": " + said(got), double(got.size()), said(want).c_str()); };
    { One o(sine); for (int k : { 60, 64, 55 }) o.down(k); o.run(1.1); is("up", walk(o, 0, .125, 6), { 55, 60, 64, 55, 60, 64 }); }
    { One o(with(sine, { { "arp", 3 }, { "arp_octaves", 2 } })); for (int k : { 60, 64 }) o.down(k); o.run(1.1); is("both ways, two octaves", walk(o, 0, .125, 7), { 60, 64, 72, 76, 72, 64, 60 }); }
    { One o(with(sine, { { "arp", 4 }, { "long2", 0 }, { "arp_steps", 4 } })); for (int k : { 64, 60, 67 }) o.down(k); o.run(1.1); is("as played, its second step a rest", walk(o, 0, .125, 8), { 60, -1, 64, 67, 60, -1, 64, 67 }); }
    { One o(with(sine, { { "hold", 1 } })); o.down(60); o.down(67); o.run(.2); o.up(60); o.up(67); o.run(.9); is("held on", walk(o, 0, .125, 6), { 60, 67, 60, 67, 60, 67 }); o.runs = false; o.run(.5); check(rms(o.l, 1.3, 1.6) < 1e-4, "arp, it stops with the song, dB", db(rms(o.l, 1.3, 1.6)), "silent"); }
    { One o(sine); o.cord("clock_in"); o.each = [](One& q, long long n) { q.set("clock_in", n % 9600 < 200 ? 1.f : 0.f); }; o.down(60); o.down(72); o.run(1.3); is("by a cord, five a second", walk(o, .2, .2, 5), { 72, 60, 72, 60, 72 }); int ticks = 0; for (size_t i = 1; i < o.step.size(); ++i) ticks += o.step[i] > .5f && o.step[i - 1] <= .5f; check(ticks == 7, "arp, the pulses it gives in 1.3 s of five a second", ticks, "7"); }
    { One o(with(sine, { { "force1", 1 }, { "force2", .2f } })); o.down(60); o.run(.5); check(db(rms(o.l, .135, .17) / rms(o.l, .01, .045)) < -5, "arp, a soft step under a hard one, dB", db(rms(o.l, .135, .17) / rms(o.l, .01, .045)), "under -5"); }
}
double bright(const Wave& x, double a, double b) { double e = 0, d = 0; for (size_t i = size_t(a * 48000) + 1; i < size_t(b * 48000); ++i) { e += double(x[i]) * x[i]; d += double(x[i] - x[i - 1]) * (x[i] - x[i - 1]); } return std::sqrt(d / (e + 1e-20)) * 48000 / (2 * M_PI); }
void hot() {
    if (!wanted("hot")) return; { One a, b({ { "heat", 1 } }); for (One* o : { &a, &b }) { o->down(48); o->run(1); } const double u = bright(a.l, .3, .9), v = bright(b.l, .3, .9); check(v > 1.3 * u, "hot, how much brighter it is at its hottest", v / u, "over 1.3"); check(std::fabs(db(rms(b.l, .3, .9) / rms(a.l, .3, .9))) < 8, "hot, and louder, dB", db(rms(b.l, .3, .9) / rms(a.l, .3, .9)), "within 8"); }
    { One o({ { "sweat", 1 }, { "sustain2", 1 }, { "decay2", .01f }, { "sustain1", 1 } }); o.down(48); o.run(5); const double u = bright(o.l, .2, .5), v = bright(o.l, 4.4, 4.9); check(v > 1.3 * u, "hot, a key held five seconds, how much brighter than at first", v / u, "over 1.3"); }
}
void voices() {
    if (!wanted("voices")) return; { One o; for (int k = 0; k < 20; ++k) { o.down(40 + k); o.run(.01); } std::vector<float> s(1000); const int n = o.u->says(s.data(), 1000); check(n == 330 && s[0] == 12, "voices, twenty keys down", s[0], "12"); for (int k = 0; k < 20; ++k) o.up(40 + k); o.run(3); check(o.u->done(), "voices, all let go, it is done", o.u->done(), "1"); }
    { One o(with(BARE, { { "play", 2 }, { "glide", .3f }, { "kind1", 2 }, { "table1", 0 }, { "wave1", 0 } })); o.down(48); o.run(.5); o.down(60); o.run(.5); o.up(60); o.run(.5); const auto w = walk(o, .3, .5, 3); check(w == std::vector<int>({ 48, 60, 48 }), "voices, one of them, back to the key still down", w[2], "48"); }
    { One o(with(BARE, { { "kind1", 2 }, { "table1", 1 }, { "wave1", .4f } })); o.u->watched(true); o.down(57); o.run(.6); std::vector<float> s(1000); o.u->says(s.data(), 1000); int v = 0; for (int i = 0; i < 12; ++i) if (s[size_t(6 + 27 * i)] > 0) v = i; int top = 0; for (int i = 1; i < 24; ++i) if (s[size_t(9 + 27 * v + i)] > s[size_t(9 + 27 * v + top)]) top = i; const double hz = 50 * std::exp2(8.25 * (top + .5) / 24); check(hz > 200 && hz < 2500, "voices, where its spectrum is highest for an e, Hz", hz, "a hill of the vowel"); }
    for (int c = 0; c < 6; ++c) { One o({ { "shape", float(c) }, { "drive", 1 }, { "peak1", 1 }, { "peak2", 1 }, { "fm", 1 }, { "ring", 1 }, { "phaser", 1 }, { "phaser_back", 1 }, { "delay", 1 }, { "delay_back", 1 }, { "room", 1 }, { "room_size", 1 }, { "chorus", 1 }, { "vol2", 1 }, { "volume", 1 }, { "heat", 1 } }); for (int k : { 36, 43, 60, 64, 91 }) o.down(k); o.run(4); double top = 0; for (float x : o.l) top = std::max(top, std::fabs(double(x))); check(std::isfinite(top) && top < 8, "voices, everything up, shape " + std::to_string(c) + ", its highest", top, "under 8"); }
}
// a review's findings of January 2027: a high-pass had no second half, a width that fell fast tore its wave, and keys held as it became one voice stayed
void mended() {
    if (!wanted("mended")) return; const Set sine = with(BARE, { { "kind1", 2 }, { "table1", 0 }, { "wave1", 0 }, { "type1", 1 }, { "cutoff1", 1047 } });
    { double d[2]; for (int i = 0; i < 2; ++i) { One o(with(sine, { { "steep1", float(i) } })); o.down(48); o.run(.6); d[i] = db(rms(o.l, .3, .6)); } check(d[1] < d[0] - 20, "mended, what the steep high-pass takes more three octaves down, dB", d[1] - d[0], "under -20"); }
    { One o(with(BARE, { { "wave1", 1 }, { "width1", .9f } })); o.each = [](One& q, long long n) { if (n % 2400 == 0) q.set("width1", n / 2400 % 2 ? .1f : .9f); }; o.down(33); o.run(1); double most = 0; for (size_t i = 2; i < o.l.size(); ++i) most = std::max(most, std::fabs(double(o.l[i]))); One c(with(BARE, { { "wave1", 1 }, { "width1", .1f } })); c.down(33); c.run(1); double plain = 0; for (float x : c.l) plain = std::max(plain, std::fabs(double(x))); check(most < 2.2 * plain, "mended, a width that jumps, its peak against a still one's", most / plain, "under 2.2"); }
    { One o(with(BARE, { { "sustain1", 1 }, { "release1", .02f } })); for (int k : { 48, 52, 55 }) o.down(k); o.run(.3); o.set("play", 1); o.run(.2); for (int k : { 48, 52, 55 }) o.up(k); o.run(.5); check(o.u->done(), "mended, a chord let go after it became one voice", 0, "silent"); }
}
} // namespace
int main(int argc, char** argv) { if (argc > 1) only = argv[1]; cost(); folds(); arp(); hot(); voices(); mended(); std::printf(failures ? "%d FAILED\n" : "all right\n", failures); return failures ? 1 : 0; }
