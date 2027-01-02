// The trio (docs/RACK-MACHINES.md): TELLTALE, TRIPHAMMER and TAPROOT by themselves and on one another's clock. What is new in
// them: jacks for a clock and a reset, a story retold a little wrong, its echo, an anvil, a hammer that bounces, roots that fall by themselves.
//   build/engine/trio [name]
#include "Unit.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <map>
#include <string>
#include <vector>
using namespace s88;
namespace {
using Set = std::map<std::string, float>; using Wave = std::vector<float>; const char* only = nullptr; int failures = 0; constexpr double SR = 48000;
bool wanted(const std::string& n) { return !only || n.find(only) != std::string::npos; }
void check(bool ok, const std::string& what, double got, const char* want) { std::printf("%s %s: %.5g (%s)\n", ok ? "ok  " : "FAIL", what.c_str(), got, want); if (!ok) ++failures; }
struct One {
    const unit::Decl* d; std::unique_ptr<unit::Unit> u; std::vector<float> in; float out[unit::maxOut] = {}; double hz = 130.81; bool held = false;
    One(const char* n, const Set& s = {}) : d(unit::find(n)) { std::string why; u = d->make(*d, Json(), SR, &why); for (const auto& i : d->in) { in.push_back(i.def); } for (const auto& [k, v] : s) { const int i = d->findIn(k); if (i < 0) check(false, std::string(n) + " has no " + k, 0, "an input"); else in[size_t(i)] = v; } }
    void down() { unit::NoteOn o; o.hz = hz; o.vel = .9f; held = true; u->start(o); }
    void cord(const char* n) { const int i = d->findIn(n); u->plugged[i >> 6] |= 1ull << (i & 63); }
    float& at(const char* n) { return in[size_t(d->findIn(n))]; }
    float get(const char* n) const { return out[d->findOut(n)]; }
    void control(long long n, int block) { unit::Block b; b.in = in.data(); b.hz = hz; b.held = held; b.vel = .9f; b.n = block; b.song.beat = 2 * double(n) / SR; b.song.step = 2 / SR; b.song.running = true; u->control(b); }
    void end() { u->end(in.data(), out); }
};
// one machine for SECS with a key down; the outputs asked for, a wave each
std::vector<Wave> play(One& m, double secs, const std::vector<const char*>& outs, int block = 16, long long from = 0) { std::vector<Wave> w(outs.size()); if (!m.held) m.down(); for (long long n = 0; n < (long long)(secs * SR); n += block) { m.control(from + n, block); for (int i = 0; i < block; ++i) { m.end(); for (size_t k = 0; k < outs.size(); ++k) w[k].push_back(m.get(outs[k])); } } return w; }
int rises(const Wave& w) { int n = 0; float was = 0; for (float v : w) { n += v > .5f && was <= .5f; was = v; } return n; }
double rms(const Wave& w, double a, double b) { double s = 0; const size_t i0 = size_t(a * SR), i1 = std::min(w.size(), size_t(b * SR)); for (size_t i = i0; i < i1; ++i) s += double(w[i]) * w[i]; return std::sqrt(s / double(std::max<size_t>(1, i1 - i0))); }
double tone(const Wave& w, double a, double b, double hz) { double c = 0, s = 0; const size_t i0 = size_t(a * SR), i1 = std::min(w.size(), size_t(b * SR)); for (size_t i = i0; i < i1; ++i) { const double q = .5 - .5 * std::cos(6.283185307 * double(i - i0) / double(i1 - i0)), t = 6.283185307 * hz * double(i) / SR; c += q * w[i] * std::cos(t); s += q * w[i] * std::sin(t); } return 4 * std::hypot(c, s) / double(i1 - i0) / 2; }
std::vector<float> story(One& m) { float q[64]; const int n = m.u->says(q, 64); return std::vector<float>(q, q + n); }

void clocks() {
    for (const char* n : { "telltale", "triphammer", "taproot" }) if (wanted(std::string("clock ") + n)) {
        Set s; if (!std::strcmp(n, "taproot")) s = { { "ring1", 0 } };
        { One m(n, s); const auto w = play(m, 2, { "clock_out" }); check(rises(w[0]) == 16, std::string(n) + ", two seconds at 120, its own clock", rises(w[0]), "16"); }
        { One m(n, s); m.cord("clock_in"); const auto w = play(m, 1, { "clock_out", "out" }); check(rises(w[0]) == 0 && rms(w[1], 0, 1) < 1e-3, std::string(n) + ", a cord in CLOCK and nothing in the cord", rms(w[1], 0, 1), "no step and no sound"); }
        { One m(n, s); m.cord("clock_in"); m.down(); int got = 0; float was = 0; for (long long k = 0; k < 48000; ++k) { if (k % 16 == 0) m.control(k, 16); m.at("clock_in") = k % 5000 < 300 ? 1.f : 0.f; m.end(); got += m.get("clock_out") > .5f && was <= .5f; was = m.get("clock_out"); } check(got == 10, std::string(n) + ", ten pulses in CLOCK", got, "10"); }
    }
    if (wanted("reset triphammer")) { One m("triphammer"); m.cord("clock_in"); m.cord("reset_in"); m.down(); int cam = -1; for (long long k = 0; k < 40000; ++k) { if (k % 16 == 0) m.control(k, 16); m.at("clock_in") = k % 5000 < 300 ? 1.f : 0.f; m.at("reset_in") = k >= 25000 && k < 25300 ? 1.f : 0.f; m.end(); if (k == 24000) check(m.get("cam") == 4, "triphammer, before the reset: cam", m.get("cam"), "4"); if (k == 26000) cam = int(m.get("cam")); } check(cam == 0, "triphammer, RESET and CLOCK together: cam", cam, "0"); }
}
void tales() {
    const std::vector<const char*> P = { "step_pitch", "gate_out", "echo_pitch", "echo_gate", "round" };
    if (wanted("truth")) { One m("telltale", { { "steps", 7 }, { "retell", 0 } }); play(m, 1, P); const auto a = story(m); play(m, 9, P, 16, 48000); check(a == story(m), "telltale, RETELL at nothing: after nine rounds the story is as written", a == story(m), "1"); }
    if (wanted("retell")) {
        std::vector<int> off; for (float r : { .15f, .5f, 1.f }) { One m("telltale", { { "steps", 15 }, { "retell", r } }); play(m, .1, P); const auto a = story(m); play(m, 12, P, 16, 4800); const auto b = story(m); int n = 0; for (size_t i = 0; i < a.size(); i += 2) n += a[i] != b[i] || a[i + 1] != b[i + 1]; off.push_back(n); }
        check(off[0] >= 1 && off[0] < off[1] && off[1] < off[2] + 3, "telltale, steps of 16 that are wrong in the seventh telling, RETELL .15", off[0], "a few"); std::printf("     at .5: %d, at 1: %d\n", off[1], off[2]);
        One a("telltale", { { "retell", .6f } }), b("telltale", { { "retell", .6f } }), c("telltale", { { "retell", .6f }, { "seed", 2 } }); const auto wa = play(a, 8, P), wb = play(b, 8, P), wc = play(c, 8, P); check(wa[0] == wb[0], "telltale, the same teller twice", wa[0] == wb[0], "1: the same"); check(wa[0] != wc[0], "telltale, another teller", wa[0] != wc[0], "1: another");
        // the fifth telling kept is the fifth telling
        One m("telltale", { { "retell", .6f } }); play(m, 8.2, P); const int is = int(m.get("telling")); const auto then = story(m); One k("telltale", { { "retell", .6f }, { "keep", float(is + 1) } }); play(k, .1, P); check(is == 4 && story(k) == then, "telltale, the telling that is kept by its number", is, "4, and the same story");
        // in the song's scale: every wrong note is one of it
        One q("telltale", { { "retell", 1 }, { "steps", 31 } }); play(q, 20, P); int out = 0; const auto s = story(q); for (size_t i = 0; i < s.size(); i += 2) out += !(0xAB5 >> ((int(s[i]) % 12 + 12) % 12) & 1); std::printf("     notes out of the scale after much retelling: %d of 32 (the written one has minor thirds and sevenths in C major)\n", out);
    }
    if (wanted("echo")) { One m("telltale", { { "echo", 4 }, { "steps", 15 } }); const auto w = play(m, 4, P); int off = 0, seen = 0; for (size_t i = 24000; i < w[2].size(); ++i) { off += w[3][i] != w[1][i - 24000]; if (w[3][i] > .5f) { ++seen; off += std::fabs(w[2][i] - w[0][i - 24000]) > 1e-6; } } check(seen > 20000 && off < 200, "telltale, ECHO four steps behind: samples unlike what was said then", off, "under 200"); }
    if (wanted("ratchet")) { Set s; for (int i = 1; i <= 32; ++i) s["how" + std::to_string(i)] = 0; s["how1"] = 5; s["steps"] = 3; s["clock"] = 0; s["decay"] = .05f; s["sustain"] = 0; One m("telltale", s); const auto w = play(m, 1.9, { "env_out" }); int n = 0; float was = 0; for (float v : w[0]) { n += v > .6f && was <= .6f; was = v; } check(n == 3, "telltale, a step told three times: blows", n, "3"); }
    if (wanted("tie")) { Set s; for (int i = 1; i <= 32; ++i) { s["how" + std::to_string(i)] = i % 2 ? 3.f : 1.f; } s["decay"] = .05f; s["sustain"] = 0; One m("telltale", s); const auto w = play(m, 2, { "env_out" }); int n = 0; float was = 0; for (float v : w[0]) { n += v > .6f && was <= .6f; was = v; } check(n == 8, "telltale, sixteen steps tied in pairs: blows", n, "8"); }
}
void iron() {
    Set quiet = { { "vol1", 0 }, { "vol2", 0 }, { "noise", 0 }, { "anvil", 1 }, { "metal", 0 }, { "run", 0 }, { "ring", 3 }, { "cams", 0 }, { "pitch1", 0 } };
    if (wanted("anvil")) { One m("triphammer", quiet); m.hz = 440; const auto w = play(m, 1, { "out" }); const double own = tone(w[0], .1, .9, 440), off = tone(w[0], .1, .9, 523), second = tone(w[0], 0, .3, 440 * 2.756); check(own > 30 * off && second > .05 * own, "triphammer, the anvil is a bar at the key's pitch, and its second way of ringing", own / off, "over 30"); double p = 0; for (float v : w[0]) p = std::max(p, std::fabs(double(v))); check(p > .2 && p < 1.5, "triphammer, the anvil alone, its peak", p, ".2 to 1.5"); }
    if (wanted("bounce")) { Set s = quiet; s["run"] = 1; s["clock"] = 0; s["ring"] = .05f; std::vector<int> n; for (float b : { 0.f, .5f, 1.f }) { s["bounce"] = b; One m("triphammer", s); const auto w = play(m, .49, { "struck" }); n.push_back(rises(w[0])); } check(n[0] == 1 && n[1] > 2 && n[2] > 1, "triphammer, one cam, BOUNCE at a half: blows", n[1], "over 2, and 1 with none"); std::printf("     with all of it: %d, further apart\n", n[2]); }
    if (wanted("forces")) { One m("triphammer", { { "forces", 4 } }); const auto w = play(m, 2, { "force_cam", "cam" }); int at = -1, same = 0; for (size_t i = 0; i < w[0].size(); ++i) { const int c = int(w[1][i]), f = int(w[0][i]); if (c != at) { at = c; same += f == 0 && c == 0; } } check(same == 1, "triphammer, eight pitches over five forces: times both begin in sixteen blows", same, "1"); }
}
void rain() {
    Set s = { { "vol1", 0 }, { "vol2", 0 }, { "ring1", 0 }, { "ring2", 15 }, { "ring3", 15 }, { "ring4", 15 }, { "root1", 1 }, { "root2", 2 }, { "root3_vol", 0 }, { "root4_vol", 0 }, { "root1_vol", 1 }, { "root2_vol", 1 }, { "to1", 0 }, { "to2", 0 }, { "drop", .25f }, { "cutoff", 9000 }, { "clock", 1 } };
    if (wanted("rain")) { s["rain"] = 1; One m("taproot", s); m.hz = 880; const auto w = play(m, 2, { "out" }); const double a = tone(w[0], 1.5, 1.95, 440), b = tone(w[0], 1.5, 1.95, 880. / 3); check(a > 8 * b, "taproot, RAIN: the root whose ring has come round over the one whose has not", a / b, "over 8"); s["rain"] = 0; One q("taproot", s); q.hz = 880; q.at("loud_decay") = 9; const auto v = play(q, 2, { "out" }); const double c = tone(v[0], 1.5, 1.95, 440) / tone(v[0], 1.5, 1.95, 880. / 3); check(c < 3, "taproot, no RAIN: the two are as loud as they are set", c, "under 3"); }
    if (wanted("spread")) { for (float sp : { 0.f, 1.f }) { s["spread"] = sp; s["rain"] = 0; One m("taproot", s); m.hz = 880; const auto w = play(m, 1, { "out", "out_r" }); const double l = tone(w[0], .05, .45, 440), r = tone(w[1], .05, .45, 440); check(sp > 0 ? l > 8 * r : w[0] == w[1], sp > 0 ? "taproot, SPREAD: the first root, left over right" : "taproot, no SPREAD: both sides the same", l / r, sp > 0 ? "over 8" : "1"); } }
}
// nothing is ever too loud or not a number, wherever the knobs stand
void wild() {
    for (const char* n : { "telltale", "triphammer", "taproot" }) if (wanted(std::string("wild ") + n)) { double top = 0; uint32_t r = 5; for (int t = 0; t < 120; ++t) { One m(n); for (size_t i = 0; i < m.in.size(); ++i) { const auto& q = m.d->in[i]; if (q.rate == unit::Rate::Audio) continue; r = r * 1664525u + 1013904223u; const float u = float(r >> 8) / 16777216.f; m.in[i] = u < .2f ? q.lo : u > .8f ? q.hi : unit::fromNorm(q, (u - .2f) / .6f); } m.at("volume") = 1; const auto w = play(m, .5, { "out" }); for (float v : w[0]) top = v == v ? std::max(top, std::fabs(double(v))) : 1e9; } check(top < 2.2, std::string(n) + ", 120 settings: the loudest peak", top, "under 2.2, with the volume right up"); }
}
} // namespace
int main(int argc, char** argv) { if (argc > 1) only = argv[1]; clocks(); tales(); iron(); rain(); wild(); std::printf("%d failed\n", failures); return failures != 0; }
