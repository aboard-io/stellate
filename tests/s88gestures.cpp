// WHAT A HAND AND A BREATH MAY NOT DO (SlideHand.h, OneBreath.h): a slide that is cut short, a note said twice on one breath, a bar
// played from another place. One check for each fault a review found, each of which failed before it was put right.
// Built with its own copy of Guitar.cpp that stops at a read past an array's end (CMakeLists.txt).
#include "../src/stellate88/Guitar.h"
#include "../src/stellate88/Hand.h"
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/SlideHand.h"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;
using Sound = std::vector<float>;

namespace {
constexpr double SR = 48000, TAU = 6.283185307179586;
enum { SMOOTH_GUQIN = 22, DOBRO = 32, PEDAL_STEEL = 33, STEEL = 1 };
int failures = 0;
void check(bool ok, const char* what, double got) {
    std::printf("%s %s (%.4g)\n", ok ? "ok  " : "FAIL", what, got);
    if (!ok) ++failures;
}

// ---- one track with one instrument, played by hand or from a pattern
struct Player { const char* type; int wave; int glide = 0, r = 200, mode = 1, player = 0, again = 0; };
std::string song(const Player& p, const std::string& notes = "", int bars = 1, const std::string& lanes = "") {
    const auto n = [](int v) { return std::to_string(v); };
    return "{\"v\":4,\"name\":\"H\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[{\"name\":\"A\",\"mode\":" + n(p.mode) +
        ",\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"patch\":{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"player\":" + n(p.player) + ",\"glide\":" + n(p.glide) +
        ",\"glideMode\":1,\"again\":" + n(p.again) + ",\"ops\":[{\"type\":\"" + p.type + "\",\"wave\":" + n(p.wave) + ",\"pos\":80,\"posY\":64,\"level\":100,\"cons\":45,"
        "\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":" + n(p.r) + "}}]},\"patterns\":[{\"name\":\"A\",\"len\":" + n(bars * 16) + ",\"notes\":[" + notes + "],\"lanes\":[" + lanes + "]}]}],"
        "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":" + n(bars) + "}],"
        "\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
}
struct Rig {
    Studio st; Sound out;
    explicit Rig(const Player& p, const std::string& notes = "", int bars = 1) {
        st.prepare(SR, 64);
        if (!st.setSong(song(p, notes, bars))) check(false, "the song is read", 0);
        run(.3); out.clear();                          // (the desk fades itself up)
    }
    Engine& e() { return st.engine(); }
    void on(int note, int vel = 90, bool slide = false) { (void)e().noteOn(0, note, vel, slide ? Engine::NOTE_SLIDE : 0); }
    void off(int note) { e().noteOff(0, note); }
    void run(double secs) {
        float l[64], r[64];
        for (int i = 0; i < int(std::lround(secs * SR / 64)); ++i) { e().process(l, r, nullptr, 64); out.insert(out.end(), l, l + 64); }
    }
};
double loud(const Sound& x, double from, double secs) {
    double s = 1e-14; const size_t a = size_t(from * SR), n = size_t(secs * SR);
    for (size_t i = a; i < a + n && i < x.size(); ++i) s += double(x[i]) * x[i];
    return 10 * std::log10(s / double(n));
}
double apart(const Sound& a, const Sound& b, size_t from) {
    double s = 1e-14, d = 0;
    for (size_t i = from; i < a.size() && i < b.size(); ++i) { s += double(a[i]) * a[i]; d += (double(a[i]) - b[i]) * (double(a[i]) - b[i]); }
    return d == 0 ? -300 : 10 * std::log10(d / s);
}
// the deepest 5 ms in the 40 ms after a note begins, against what stood before it
double dip(const Sound& x, double at) {
    double low = 99;
    for (int i = 0; i < 14; ++i) low = std::min(low, loud(x, at + i * .0025, .005));
    return loud(x, at - .05, .04) - low;
}

// ---- one string by itself, as the engine starts and blocks it
struct String {
    alignas(16) float buf[kind::memLen]; alignas(16) unsigned char st[kind::stateBytes];
    Op o; kind::Ctl c; kind::Mem m { buf, st }; const kind::Model* M;
    String(int wave, int note, double sr = SR) {
        std::memset(buf, 0, sizeof buf); std::memset(st, 0, sizeof st);
        o.type = OP_GUITAR; o.wave = wave; o.damp = o.snap = o.cons = 50;
        c.op = &o; c.sr = float(sr); c.wave = wave; c.note = note; c.hz = c.key = hz(note); c.vel = .7f; c.seed = 7; c.env = 1; c.held = true;
        c.pos = c.posY = .5f; c.damping = .5f; c.way = 0; M = &kind::defOf(OP_GUITAR)->models[wave];
        M->start(m, c);
    }
    static double hz(double note) { return 440 * std::pow(2, (note - 69) / 12); }
    void go(double secs, Sound& out, int block = 64) {
        for (int i = 0; i < int(std::lround(secs * c.sr / block)); ++i) {
            c.n = block; M->block(m, c); c.now += uint64_t(block);
            for (int j = 0; j < block; ++j) out.push_back(M->tick(m, 0));
        }
    }
    // the hand to `to` in so many blocks, the engine's way: the pitch a glide's, the key already the new one
    void slide(double from, int to, int blocks, Sound& out, double bend = 0) {
        for (int i = 1; i <= blocks; ++i) { const double at = from + (to - from) * i / blocks; c.note = to; c.way = at - to; c.hz = hz(at + bend); go(64 / double(c.sr), out); }
    }
};
// how loud a tone of f is there, and its phase
void tone(const Sound& x, double from, double secs, double f, double& size, double& phase) {
    double re = 0, im = 0; const size_t a = size_t(from * SR), n = size_t(secs * SR);
    for (size_t i = 0; i < n && a + i < x.size(); ++i) {
        const double w = .5 - .5 * std::cos(TAU * double(i) / double(n)), p = TAU * f * double(a + i) / SR;
        re += w * x[a + i] * std::cos(p); im -= w * x[a + i] * std::sin(p);
    }
    size = std::hypot(re, im); phase = std::atan2(im, re);
}
// the pitch near a key, in semitones off it: the strongest of its first partial's places
double sharp(const Sound& x, double from, double note) {
    double best = 0, at = 0;
    for (double d = -.9; d <= .9; d += .01) { double s, p; tone(x, from, .5, String::hz(note + d), s, p); if (s > best) { best = s; at = d; } }
    return at;
}
std::string note(int s, int n, double l) { char b[96]; std::snprintf(b, sizeof b, "{\"s\":%d,\"n\":%d,\"l\":%g,\"v\":90}", s, n, l); return b; }
} // namespace

int main() {
    { // 1. a string let go half way through a slide: the finger that lands on it stops it, and turning it does not undo that
        String s(SMOOTH_GUQIN, 40); Sound x; s.go(.3, x);
        s.slide(40, 45, 60, x); s.c.held = false; s.slide(45, 40, 120, x);
        const double was = loud(x, .3, .05); s.go(.6, x);
        check(was - loud(x, double(x.size()) / SR - .1, .1) > 40, "a string let go while it slides falls silent, dB down", was - loud(x, double(x.size()) / SR - .1, .1));
    }
    { // 2. the lowest string has more modes than a row of the room its rings are kept in (this copy of the model stops at a read past it)
        String s(SMOOTH_GUQIN, 36); Sound x; s.slide(36, 41, 60, x); s.go(1.5, x); s.slide(41, 36, 60, x); s.go(1.5, x);
        check(std::isfinite(loud(x, 0, 3)), "the longest string slides and dies away inside its own memory, dB", loud(x, 0, 3));
    }
    const Player reeds[] = { { "BRASS", 5 }, { "BRASS", 0 }, { "WIND", 8 }, { "WIND", 10 }, { "WIND", 12 } };
    for (const Player& p : reeds) { // 3. let go and played again on one sample, or played again under a finger that is still down
        Rig a(p); a.on(69); a.run(.4); a.off(69); a.on(69); a.run(.3);
        check(dip(a.out, .4) > 4, "a note let go and played again at once has a start of its own, dB dip", dip(a.out, .4));
        Rig b(p); b.on(69); b.run(.4); b.on(69); b.run(.3);
        check(dip(b.out, .4) > 4, "and so has a key struck again while it is held, dB dip", dip(b.out, .4));
        // 4. after a rest it is a new breath: a quiet note is as quiet as if nothing loud had come before
        Rig c(p); c.on(69, 120); c.run(.048); c.off(69); c.run(.15); const double at = double(c.out.size()) / SR; c.on(69, 30); c.run(.3);
        Rig d(p); d.on(69, 30); d.run(.3);
        const double off = std::fabs(loud(c.out, at, .1) - loud(d.out, 0, .1));
        check(off < 1.5, "a quiet note after a loud one and a rest is a quiet note, dB apart", off);
    }
    { // 5. a pedal steel's strings go together: one hand's or one foot's doing, and in the hurry the last chord left it, for all of them
        double worst = 0;
        for (int k = 0; k < 8; ++k) {
            Rig s({ "GUITAR", PEDAL_STEEL, 90, 200, 0 }); for (int i = 0; i < k; ++i) { s.on(50 + i); s.run(.1); s.off(50 + i); }
            s.run(.2); s.on(64); s.on(71); s.run(.05); s.on(66, 90, true); s.on(73, 90, true); s.run(.08);
            worst = std::max({ worst, std::fabs(s.e().pitchNow(0, 73) - 73), std::fabs(s.e().pitchNow(0, 66) - 66) });
        }
        check(worst < .5, "a chord slid to in a hurry is all there 80 ms on, semitones off at most", worst);
        hand::Move m[2]; const hand::Manner steel { 20, .22f, 18, 4.6f, .2f, 1, true };
        for (int i = 0; i < 2; ++i) m[i] = hand::slide(steel, { 64.f + 7 * i, 66.f + 7 * i, .09f, .5f, .05f, false, true }, 7);
        check(m[0].run == m[1].run, "and given one hurry they take one time, seconds apart", std::fabs(double(m[0].run - m[1].run)));
    }
    { // 6. a slide cut short by another string's: that one starts from where the hand had got to
        Rig s({ "GUITAR", DOBRO, 400, 200, 0 }); s.on(50); s.run(.3); s.on(62, 90, true); s.run(.06);
        const double got = s.e().pitchNow(0, 62); s.off(50); s.on(57, 90, true); s.run(64 / SR);
        check(got < 60 && std::fabs(s.e().pitchNow(0, 57) - got) < .8, "a slide cut short goes on from where it was, semitones off", s.e().pitchNow(0, 57) - got);
    }
    { // 7. a short note is reached before it ends, and with no GLIDE there is no slide at all
        const hand::Manner bar { 24, .3f, 16, 5.2f, .25f }; double late = 0;
        for (uint32_t i = 1; i <= 200; ++i) { const auto m = hand::slide(bar, { 55, 60, .2f, .01f, 0, false, false }, i * 2654435761u); late = std::max(late, double(m.wait + m.run)); }
        check(late <= .01, "a note of 10 ms is reached before it ends, seconds", late);
        Rig s({ "GUITAR", DOBRO, 0 }); s.on(55); s.run(.2); s.on(62); s.run(.2); s.off(62); s.run(64 / SR);
        check(std::fabs(s.e().pitchNow(0, 55) - 55) < .3, "with GLIDE at nothing the key under a lifted one is simply there, semitones off", s.e().pitchNow(0, 55) - 55);
    }
    { // 8. GLIDE turned while the hand is on its way; and a live note, whose length nobody knows, takes the time GLIDE says
        hand::Move m = hand::slide({ 0, 0, 0, 5, 1 }, { 50, 62, 1, 0, 0, false, false }, 99);
        const double whole = m.run, t = double(m.wait + m.run * .4f), was = m.at(t, 62); m.pace(t, .1f);
        check(std::fabs(m.at(t, 62) - was) < 1e-3, "GLIDE turned half way does not make the hand jump, semitones", m.at(t, 62) - was);
        const double left = 62 - m.at(t + .061 * whole, 62);
        check(std::fabs(left) < .3, "and what is left of the way takes a tenth of the time, semitones left then", left);
        // (and in a song: a lane takes GLIDE to nothing a sixteenth into a slide over an octave)
        double way[2];
        for (int i = 0; i < 2; ++i) {
            const std::string v = i ? "120" : "0"; Studio t; t.prepare(SR, 64);
            (void)t.setSong(song({ "GUITAR", DOBRO, 2000 }, note(0, 50, 8.4) + "," + note(8, 62, 8), 1, "{\"dst\":\"GLIDE\",\"vals\":[120,120,120,120,120,120,120,120,120," + v + "," + v + "," + v + "," + v + ",120,120,120],\"play\":\"LOOP\",\"on\":1}"));
            t.command({ Command::Play }); float l[64], r[64];
            for (int b = 0; b < int(1.17 * SR / 64); ++b) t.engine().process(l, r, nullptr, 64);
            way[i] = 62 - t.engine().pitchNow(0, 62);
        }
        check(way[1] > 1 && std::fabs(way[0]) < .3, "a lane that takes GLIDE to nothing ends the slide it finds, semitones left", way[0]);
        double least = 99; for (uint32_t i = 1; i <= 100; ++i) least = std::min(least, double(hand::slide({ 0, 0, 0, 5, 1 }, { 50, 62, 5, 0, 0, false, false }, i * 7919u).run));
        check(least > .6, "a slow GLIDE is slow under a live hand too, seconds at least", least);
    }
    { // 9. a quarter tone bent on a fretted string is still there when a slide has come home
        String s(STEEL, 45); Sound x; s.c.hz = String::hz(44.5); s.go(.2, x); s.slide(45, 48, 80, x, -.5); s.go(1, x);
        const double d = sharp(x, double(x.size()) / SR - .6, 48); check(std::fabs(d + .5) < .06, "a quarter tone held through a fretted slide, semitones over the key", d);
    }
    { // 10. the hand's last step, however small, is taken: the string ends where the hand is. Two hands, one of which creeps the last third of a cent
        double turn[2];
        for (int i = 0; i < 2; ++i) {
            String s(SMOOTH_GUQIN, 45); Sound x; s.c.hz = String::hz(47); s.c.note = 47; s.c.way = 0; s.go(.1, x);
            s.c.hz = String::hz(48 - (i ? .0033 : 0)); s.go(.1, x); s.c.hz = String::hz(48); s.go(1.8, x);
            double a, p, q; const double f = String::hz(48); tone(x, .3, .3, f, a, p); tone(x, 1.6, .3, f, a, q); turn[i] = std::remainder(q - p, TAU);
        }
        const double cents = std::remainder(turn[1] - turn[0], TAU) / (TAU * 1.3 * String::hz(48)) * 1731;
        check(std::fabs(cents) < .05, "a hand that creeps the last third of a cent takes the string with it, cents off", cents);
    }
    { // 11. a bar is played alike from wherever the song is started, by whomever, and however long the machine has been on
        std::string notes; for (int b = 0; b < 3; ++b) for (int i = 0; i < 4; ++i) notes += (b || i ? "," : "") + note(b * 16 + i * 4, i % 2 ? 57 : 55, 4.4);
        const Player p { "GUITAR", DOBRO, 90 };
        const auto way = [&](Rig& s, int blocks, bool host, double from) { // the hand's place, block by block
            std::vector<double> w; float l[64], r[64];
            for (int i = 0; i < blocks; ++i) {
                if (host) s.e().setHostClock(true, 120, from + i * 64 / SR * 8);
                s.e().process(l, r, nullptr, 64); w.push_back(std::max(s.e().pitchNow(0, 55), 0.) + std::max(s.e().pitchNow(0, 57), 0.));
            }
            return w;
        };
        const auto worst = [](const std::vector<double>& a, size_t from, const std::vector<double>& b) { double d = 0; for (size_t i = 20; i < b.size(); ++i) d = std::max(d, std::fabs(a[from + i] - b[i])); return d; };
        const int bar = int(2 * SR / 64);
        Rig a(p, notes, 3), h(p, notes, 3), l(p, notes, 3);
        (void)a.st.command({ Command::Play }); const auto top = way(a, 2 * bar, false, 0);
        const auto hosted = way(h, 2 * bar, true, 0);
        check(worst(top, 0, hosted) < .005, "a host's start plays it as PLAY does, semitones apart", worst(top, 0, hosted));
        // (from the second note of the bar: the first has nothing before it to slide from)
        const auto later = way(l, bar, true, 16); double d = 0;
        for (size_t i = size_t(bar) / 2; i < later.size(); ++i) d = std::max(d, std::fabs(top[size_t(bar) + i] - later[i]));
        check(d < 1e-6, "started at the second bar, that bar is played as it is from the top, semitones apart", d);
        std::string one; for (int i = 0; i < 4; ++i) one += (i ? "," : "") + note(i * 4, i % 2 ? 57 : 55, 4.4);
        Rig o(p, one, 1); (void)o.st.command({ Command::Play }); const auto round = way(o, 2 * bar, false, 0); double alike = 0;
        for (size_t i = size_t(bar) / 2; i < size_t(bar); ++i) alike = std::max(alike, std::fabs(round[i] - round[size_t(bar) + i]));
        check(alike > .2, "and a bar that goes round is not played the same twice, semitones apart", alike);
        for (const Player& w : { Player { "BRASS", 5, 0, 200, 1, 60 }, Player { "WIND", 8, 0, 200, 1, 60 }, Player { "WIND", 10, 0, 200, 1, 60 } }) {
            Rig x(w, note(0, 69, 14)), y(w, note(0, 69, 14)); y.run(3.7); y.out.clear();
            for (Rig* s : { &x, &y }) { (void)s->st.command({ Command::Play }); s->run(1.6); }
            check(apart(x.out, y.out, size_t(SR / 4)) < -60, "a held breath wavers alike however long the machine has been on, dB apart", apart(x.out, y.out, size_t(SR / 4)));
            Rig z(w, note(0, 69, 14)); z.run(3.7); z.out.clear();
            float l64[64], r64[64]; for (int i = 0; i < int(1.6 * SR / 64); ++i) { z.e().setHostClock(true, 120, i * 64 / SR * 8); z.e().process(l64, r64, nullptr, 64); z.out.insert(z.out.end(), l64, l64 + 64); }
            double off = 0; for (int i = 13; i < 70; ++i) off = std::max(off, std::fabs(loud(x.out, i * .02, .02) - loud(z.out, i * .02, .02)));
            check(off < .1, "and in a host, dB apart in any 20 ms", off);
        }
        // (sleigh bells shaken, in a host's odd blocks and in ours)
        Sound t[2]; int k = 0;
        for (int block : { 64, 441 }) {
            Studio s; s.prepare(SR, block); (void)s.setSong(song({ "HAND", kind::HAND_SLEIGH }, note(0, 61, 5) + "," + note(8, 61, 6))); s.command({ Command::Play });
            const size_t many = size_t(block); Sound a(many), b(many); while (t[k].size() < size_t(1.8 * SR)) { s.engine().process(a.data(), b.data(), nullptr, block); t[k].insert(t[k].end(), a.begin(), a.end()); }
            ++k;
        }
        double far_ = 0; for (int i = 51; i < 85; ++i) far_ = std::max(far_, std::fabs(loud(t[0], i * .02, .02) - loud(t[1], i * .02, .02)));
        check(loud(t[0], 1.02, .5) > -90 && far_ < 1, "bells shaken in odd blocks are shaken alike, dB apart in any 20 ms", far_);
    }
    { // 12. a note taken away as another starts leaves the cuica's thumb alone: what comes next does not depend on where it had been.
      // (Both are so far over the second note that it is slid to the same way from either)
        Sound got[2];
        for (int i = 0; i < 2; ++i) {
            Rig s({ "HAND", kind::HAND_CUICA, 0, 200, 1, 0, 1 }); const int far_ = i ? 76 : 88;
            s.on(far_, 100); s.run(.2); s.on(62, 100); s.run(64 / SR); s.on(80, 100); s.run(.02); s.out.clear(); s.run(.3); got[i] = s.out;
        }
        check(loud(got[0], 0, .3) > -50, "a cuica calls, dB", loud(got[0], 0, .3));
        check(apart(got[0], got[1], 0) < -30, "a cuica's next call after a note cut off, dB apart", apart(got[0], got[1], 0));
    }
    { // 13. the volume pedal goes down as far as it goes
        String s(PEDAL_STEEL, 64); Sound x; float most = 0;
        for (int i = 0; i < 60; ++i) { s.c.note = i % 2 ? 64 : 66; s.c.hz = String::hz(s.c.note); s.go(.08, x); most = std::max(most, guitar::footAsked(s.buf)); }
        check(most > .9f && most <= 1.0001f, "sixty slurs ask the pedal down to its stop and no further, of its way", double(most));
    } // (14, a winding's overtone folding back at 16 kHz, is refused as Guitar.cpp is compiled)
    std::printf(failures ? "%d failed\n" : "gestures: all passed\n", failures);
    return failures != 0;
}
