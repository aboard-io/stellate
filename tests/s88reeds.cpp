// WHAT QUICK FINGERS MAY NOT DO TO A REED (Reed.cpp). A new fingering waits for the tongue to land and then takes three milliseconds to
// come; notes arrive as they like. Each check failed on the reeds as a review found them: notes left out of a quick run, a key let go
// that spoke afterwards, a change cut short that stood still, a breath too long to end, another pitch at another sample rate.
// Built with Reed.cpp inside it, to look into the bore.
#include "../src/stellate88/Reed.cpp"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;
using Sound = std::vector<float>;

namespace {
constexpr double TAU = 6.283185307179586;
int failures = 0;
void check(bool ok, const std::string& what, double got) {
    std::printf("%s %s (%.4g)\n", ok ? "ok  " : "FAIL", what.c_str(), got);
    if (!ok) ++failures;
}
double hz(double note) { return 440 * std::pow(2, (note - 69) / 12); }

// one reed on a track, at any rate and any block, its keys pressed on the sample
struct Rig {
    Studio st; Sound out; double sr; int block;
    Rig(int wave, double rate = 48000, int size = 64, int tongue = 55, int mode = 1, int release = 165, int again = 0) : sr(rate), block(size) {
        const auto n = [](int v) { return std::to_string(v); };
        st.prepare(rate, size);
        const bool read = st.setSong("{\"v\":4,\"name\":\"H\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[{\"name\":\"A\",\"mode\":" + n(mode) +
            ",\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"patch\":{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"again\":" + n(again) + ",\"ops\":[{\"type\":\"WIND\",\"wave\":" + n(wave) + ",\"pos\":80,\"posY\":64,\"level\":100,\"cons\":" + n(tongue) +
            ",\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":" + n(release) + "}}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[],\"lanes\":[]}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":1}],"
            "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}");
        if (!read) check(false, "the song is read", 0);
        run(.3); out.clear();
    }
    Engine& e() { return st.engine(); }
    int voices() { return e().status().voices; }
    double now() const { return double(out.size()) / sr; }
    void on(int note, int vel = 90) { (void)e().noteOn(0, note, vel, 0); }
    void off(int note) { e().noteOff(0, note); }
    void run(double secs) {
        std::vector<float> l(size_t(block), 0.f), r(l);
        for (int left = int(std::lround(secs * sr)); left > 0; left -= block) {
            const int n = std::min(left, block); e().process(l.data(), r.data(), nullptr, n); out.insert(out.end(), l.begin(), l.begin() + n);
        }
    }
    double loud(double from, double secs) const {
        double s = 1e-14; const size_t a = size_t(from * sr), n = size_t(secs * sr);
        for (size_t i = a; i < a + n && i < out.size(); ++i) s += double(out[i]) * out[i];
        return 10 * std::log10(s / double(n));
    }
    double tone(double from, double secs, double f) const {
        double re = 0, im = 0; const size_t a = size_t(from * sr), n = size_t(secs * sr);
        for (size_t i = 0; i < n && a + i < out.size(); ++i) {
            const double w = .5 - .5 * std::cos(TAU * double(i) / double(n)), p = TAU * f * double(i) / sr;
            re += w * out[a + i] * std::cos(p); im += w * out[a + i] * std::sin(p);
        }
        return 20 * std::log10(std::hypot(re, im) * 4 / double(n) + 1e-9);
    }
};
// how a tone at f stands against one at g, dB, in the best stretch of `len` seconds that begins in from..to
double against(const Rig& a, double from, double to, double len, int f, int g) {
    double best = -99;
    for (double t = from; t <= to; t += .001) best = std::max(best, a.tone(t, len, hz(f)) - a.tone(t, len, hz(g)));
    return best;
}
// the model by itself, its state open: a key struck on the breath, slurred to, or bent
struct Pipe {
    alignas(16) float buf[kind::memLen] = {}; alignas(16) unsigned char st[kind::stateBytes] = {};
    Op o; kind::Ctl c; kind::Mem m { buf, st }; const kind::Model* M; kind::Sax& S = kind::state<kind::Sax>(m); double now = 0;
    Pipe(int wave, int note, int tongue, float release = 165, double rate = 48000, int block = 16) {
        o.type = OP_WIND; o.wave = wave; o.cons = float(tongue); o.env.r = release; o.env.s = 80;
        c.op = &o; c.sr = float(rate); c.wave = wave; c.vel = .7f; c.seed = 7; c.env = 1; c.held = true; c.n = block; c.pos = .63f; c.posY = c.posZ = .5f;
        key(note); M = &kind::defOf(OP_WIND)->models[wave]; M->start(m, c);
    }
    void key(double n) { c.note = int(std::lround(n)); c.hz = c.key = float(hz(n)); }
    void strike(int n) { key(n); c.struck = true; ++c.played; }
    template <class Each> void run(double secs, Each each) {
        for (const double end = now + secs; now < end - 1e-9; now += c.n / double(c.sr)) { M->block(m, c); for (int j = 0; j < c.n; ++j) { const float v = M->tick(m, 0); each(v); } }
    }
    void run(double secs) { run(secs, [](float) {}); }
};
struct Player { const char* name; int wave, low; double heard; }; // (heard: the shortest note whose pitch can be told, ms: the low ones have hardly a cycle in 12)
constexpr Player PLAYERS[] = { { "clarinet", 8, 72, 12 }, { "alto sax", 1, 63, 20 }, { "oboe", 4, 72, 12 }, { "bassoon", 6, 60, 40 } };
constexpr double GAPS[] = { 4, 8, 12, 13, 15, 20, 40 };
std::string at(const Player& p, double gap) { char b[80]; std::snprintf(b, sizeof b, "%s, %g ms apart: ", p.name, gap); return b; }
} // namespace

int main() {
    // 1. every note of a quick run has its turn in the bore, for a good part of its length, whatever the rate and the block
    for (const Player& p : PLAYERS) for (double gap : GAPS) {
        double least = 99; bool ends = true;
        for (double rate : { 44100., 48000., 96000. }) for (int block : { 7, 16, 37 }) {
            const int step[] = { 9, 4, 0, 9, 4, 9, 0, 4, 9 };
            Pipe a(p.wave, p.low, 55, 165, rate, block); a.run(.3); double held[9] = {}, from = 0; int k = -1, was = p.low;
            const auto look = [&](float) {
                if (a.S.down != was) { was = a.S.down; ++k; from = a.S.t; ends = ends && k < 9 && was == p.low + step[k]; }
                if (k >= 0 && k < 9) held[k] = a.S.t - from;
            };
            for (int s : step) { a.strike(p.low + s); a.run(gap / 1000, look); }
            a.run(.05, look); ends = ends && k == 8;
            for (double h : held) least = std::min(least, h * 1000 / gap);
        }
        check(ends && least > .45, at(p, gap) + "every fingering comes, in its turn, for this much of its note at least", ends ? least : 0);
    }
    // 2. and is heard, then silence, and the voice is given back. (The best 8 ms, or the note's length, near where the note should be)
    for (const Player& p : PLAYERS) for (double gap : GAPS) {
        const int step[] = { 9, 4, 0, 9, 4, 9, 0, 4, 9 };
        Rig a(p.wave, gap == 13 ? 96000 : gap == 15 ? 44100 : 48000, gap == 20 ? 37 : 64); a.on(p.low); a.run(.3); int last = p.low; double begins[9], worst = 99;
        for (int k = 0; k < 9; ++k) { a.off(last); begins[k] = a.now(); a.on(last = p.low + step[k]); a.run(gap / 1000); }
        a.run(.3); const double end = a.now(), len = std::max(.008, gap / 1000); a.off(last); a.run(.6);
        if (gap >= p.heard) for (int k = 0; k < 9; ++k) {
            double best = -99;
            for (double t = begins[k]; t <= begins[k] + gap / 1000 + .012; t += .001) {
                double other = -99; for (int o : { 0, 4, 9 }) if (o != step[k]) other = std::max(other, a.tone(t, len, hz(p.low + o)));
                best = std::max(best, a.tone(t, len, hz(p.low + step[k])) - other);
            }
            worst = std::min(worst, best);
        }
        if (gap >= p.heard) check(worst > 0, at(p, gap) + "each note's own pitch is the loudest of the three, dB at least", worst);
        const double rings = a.loud(end - .1, .1), dead = a.loud(a.now() - .05, .05);
        check(rings > -45 && std::fabs(against(a, end - .15, end - .15, .1, last, last)) < 1e-6 && against(a, end - .15, end - .15, .1, last, last - 5) > 20, at(p, gap) + "the last one sounds on, dB", rings);
        check(dead < -90 && a.voices() == 0, at(p, gap) + "then silence, and the voice given back, dB", dead);
    }
    for (const Player& p : PLAYERS) for (int tongue : { 40, 55 }) for (double up : { 2., 4., 8., 11. }) {
        const int A = p.low, B = p.low + 9; const std::string who = at(p, up) + (tongue < 50 ? "no tongue, " : "");
        // 3. a key let go before the fingers have moved: it speaks as it is let go, and nothing changes after
        Pipe w(p.wave, A, tongue); w.run(.3); w.strike(B); w.run(up / 1000); w.c.held = false; int moves = 0, was = 0; w.run(.0004); was = w.S.down; w.run(.3, [&](float) { moves += w.S.down != was; was = w.S.down; });
        Rig a(p.wave, 48000, 64, tongue); a.on(A); a.run(.3); a.off(A); const double t = a.now(); a.on(B); a.run(up / 1000); a.off(B); a.run(.6);
        check(was == B && moves == 0 && against(a, t + .03, t + .06, .015, B, A) > 20 && a.loud(a.now() - .05, .05) < -90 && a.voices() == 0, who + "a key let go in the wait is that key's note to its end, dB over the last one's", against(a, t + .03, t + .06, .015, B, A));
        // 4. and one struck over a key still held, on a player who tongues every note: back to the held one with no hole in it
        Rig b(p.wave, 48000, 64, tongue, 1, 165, 1); b.on(A); b.run(.3); b.on(B); const double u = b.now(); b.run(up / 1000); b.off(B); b.run(.3); double dip = 0;
        for (double q = u; q < u + .08; q += .002) dip = std::min(dip, b.loud(q, .01) - b.loud(u - .05, .04));
        check(against(b, u + .05, u + .1, .03, A, B) > 20 && dip > (up < 5 ? -6 : -11), who + "back to the key still held: the deepest hole in it, dB", dip);
    }
    for (const Player& p : PLAYERS) for (double gap : { 4., 8., 12. }) { // 5. the same key again and again does not put off the change it asked for
        Pipe a(p.wave, p.low, 55); a.run(.3); double came = 1; const double t = a.S.t;
        for (int k = 0; k < 8; ++k) { a.strike(p.low + 9); a.run(gap / 1000, [&](float) { if (a.S.down == p.low + 9 && a.S.swap >= 1) came = std::min(came, a.S.t - t); }); }
        check(came < .0165, at(p, gap) + "one key struck again and again has its fingering in time, seconds", came);
    }
    for (const Player& p : PLAYERS) { // 6. a change under way runs to its end, whatever comes
        Pipe a(p.wave, p.low, 55); a.run(.3); double longest = 0, began = 0; bool under = false;
        for (int k = 0; k < 40; ++k) { a.strike(p.low + (k * 5) % 12); a.run(k % 3 == 0 ? .013 : k % 3 == 1 ? .002 : .006, [&](float) {
            const bool now = a.S.swap < 1; if (now && (!under || a.S.swap <= a.S.swapK * 1.5f)) began = a.S.t; if (now) longest = std::max(longest, a.S.t - began); under = now; }); }
        check(longest > 0 && longest < .0032, std::string(p.name) + ": no change of fingering takes longer than its three milliseconds, seconds", longest);
    }
    for (int wave : { 6, 8 }) { // 7. the longest release there is does end, if slowly
        Pipe a(wave, 104, 40, 240000); a.run(1); a.c.held = false; a.run(.1); const double was = a.S.env; a.run(1);
        check(a.S.env < was * .995 && was > .5, "a breath let go over minutes falls all the same: of it left after a second", a.S.env / was);
    }
    for (const Player& p : PLAYERS) for (int release : { 50, 200 }) { // 8. a voice is not kept long after it falls silent
        Rig a(p.wave, 48000, 64, 40, 1, release); a.on(p.low); a.run(.5); a.off(p.low); double t = 0; while (a.voices() > 0 && t < 5) { a.run(.005); t += .005; }
        check(t < release * .0025 + .06 && a.loud(a.now() - .02, .015) < -90, std::string(p.name) + (release == 50 ? ", a short release" : ", a release of .2 s") + ": the voice is given back after, seconds", t);
    }
    // 9. in tune with itself at every rate, and nothing an octave under it (a short horn at a high one is worked out at a rate of its own, more than one sample of it to each)
    for (int wave : { 0, 1, 2, 4, 6, 8, 9, 17 }) for (int note : { 60, 79, 91 }) {
        double low = 999, high = -999, under = -99;
        for (double rate : { 44100., 48000., 88200., 96000., 176400., 192000. }) {
            Rig a(wave, rate); a.on(note); a.run(.9); double best = -99, cents = 0;
            for (double c = -150; c <= 150; c += 2) { const double l = a.tone(.4, .45, hz(note + c / 100)); if (l > best) { best = l; cents = c; } }
            low = std::min(low, cents); high = std::max(high, cents); under = std::max(under, a.tone(.4, .45, hz(note - 12)) - best); if (best < -60) high = 999;
        }
        check(high - low <= 8 && std::fabs(high) < 40 && under < -20, "WIND " + std::to_string(wave) + " key " + std::to_string(note) + " from 44.1 to 192 kHz: cents apart", high - low);
    }
    // 10. one wave going round a bore whose fingers leap up and down dies away: a longer pipe does not play the last one's waves again
    for (int wave : { 1, 3, 6, 7, 8, 9 }) for (int leap : { 7, 12, 24 }) { double worst = 0;
        for (double each : { .005, .008, .013, .02 }) {
            const int low = wave == 6 ? 36 : wave == 7 ? 26 : wave == 1 ? 51 : wave == 3 ? 38 : wave == 8 ? 52 : 40; Pipe a(wave, low, 40); a.o.breath = 0; a.o.env.s = 0; double first = 0, late = 0; bool up = false;
            for (int i = 0; i < 3000; ++i) {
                if (i % int(each * 3000) == 0) { up = !up; a.key(up ? low + leap : low); }
                a.S.env = 0; a.S.stage = 1; a.S.nz = a.S.lead = a.S.tau = a.S.tauT = 0; if (i == 0) a.buf[kind::BORE.base + ((a.S.w - 20) & kind::BORE.mask)] = .1f;
                double e = 0; a.run(16 / 48000., [&](float) { e += std::pow(kind::rd(a.buf, kind::BORE, a.S.w, 1), 2); });
                if (i < 60) first = std::max(first, e); if (i > 2000) late = std::max(late, e);
            }
            worst = std::max(worst, first > 0 ? late / first : 1);
        }
        check(worst < .02, "WIND " + std::to_string(wave) + " leaping " + std::to_string(leap) + " keys: of one wave's power left after two thirds of a second", worst);
    }
    // 11. bent over a register's break under one key the fingering changes as for a new key: the wave read never stands still
    for (int wave : { 0, 1, 2, 4, 6, 8 }) {
        const double brk = wave == 8 ? kind::PIPES[0].low + 18.5 : wave >= 4 ? kind::cane[wave - 4].low + 15.5 : kind::SIZES[wave].low + 15.5; const int note = int(brk) - 1;
        Pipe a(wave, note, 55); a.run(.4); int still = 0, most = 0, last = a.S.dA, mode = a.S.mode;
        for (int i = 0; i <= 600; ++i) { a.c.hz = float(hz(note + 4 * i / 600.)); a.run(16 / 48000., [&](float) { still = a.S.swap >= 1 && a.S.dA > last ? still + 1 : 0; most = std::max(most, still); last = a.S.dA; }); }
        check(a.S.mode > mode && most <= 3, "WIND " + std::to_string(wave) + " bent up over its break: samples the wave stands still", most);
    }
    // 12. a fresh note starts with the lips open: what opens it is its attack and the tongue
    for (const Player& p : PLAYERS) { Pipe a(p.wave, p.low, 0); check(a.S.lips == 1, std::string(p.name) + ": a note begins with the lips open", a.S.lips); }
    std::printf("reeds: %s\n", failures ? "FAILED" : "all passed");
    return failures ? 1 : 0;
}
