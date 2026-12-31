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
enum { SMOOTH_GUQIN = 22, RESONATOR = 32, PEDAL_STEEL = 33, STEEL = 1 };
int failures = 0;
void check(bool ok, const char* what, double got) {
    std::printf("%s %s (%.4g)\n", ok ? "ok  " : "FAIL", what, got);
    if (!ok) ++failures;
}

// ---- one track with one instrument, played by hand or from a pattern
struct Player { const char* type; int wave; int glide = 0, r = 200, mode = 1, player = 0, again = 0, voices = 0, glideMode = 1, into = -1; };
std::string song(const Player& p, const std::string& notes = "", int bars = 1, const std::string& lanes = "", const char* name = "H") {
    const auto n = [](int v) { return std::to_string(v); };
    const std::string second = p.into < 0 ? "" : ",{\"name\":\"B\",\"mode\":0,\"playsInto\":" + n(p.into) + ",\"patterns\":[{\"name\":\"A\",\"len\":" + n(bars * 16) + ",\"notes\":[" + notes + "],\"lanes\":[]}]}";
    return "{\"v\":5,\"name\":\"" + std::string(name) + "\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[{\"name\":\"A\",\"mode\":" + n(p.mode) +
        ",\"level\":80,\"pan\":0,\"follow\":\"OFF\",\"patch\":{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"player\":" + n(p.player) + ",\"glide\":" + n(p.glide) +
        ",\"glideMode\":" + n(p.glideMode) + ",\"voices\":" + n(p.voices) + ",\"again\":" + n(p.again) + ",\"ops\":[{\"type\":\"" + p.type + "\",\"wave\":" + n(p.wave) + ",\"pos\":80,\"posY\":64,\"level\":100,\"cons\":45,"
        "\"env\":{\"a\":5,\"d\":400,\"s\":100,\"r\":" + n(p.r) + "}}]},\"patterns\":[{\"name\":\"A\",\"len\":" + n(bars * 16) + ",\"notes\":[" + (p.into < 0 ? notes : "") + "],\"lanes\":[" + lanes + "]}]}" + second + "],"
        "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":" + n(bars) + "}],"
        "\"buses\":[],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}}";
}
struct Rig {
    Studio st; Sound out;
    explicit Rig(const Player& p, const std::string& notes = "", int bars = 1, int seed = 7) {
        st.prepare(SR, 64);
        std::string text = song(p, notes, bars);
        text.replace(text.find("\"seed\":7"), 8, "\"seed\":" + std::to_string(seed));
        if (!st.setSong(text)) check(false, "the song is read", 0);
        run(.3); out.clear();                          // (the desk fades itself up)
    }
    Engine& e() { return st.engine(); }
    void on(int note, int vel = 90, bool slide = false) { (void)e().noteOn(0, note, vel, slide ? Engine::NOTE_SLIDE : 0); }
    void off(int note) { e().noteOff(0, note); }
    void play() { (void)st.command({ Command::Play }); }
    void stop() { (void)st.command({ Command::Stop }); }
    // a host plays `secs` from `from`, sixteenths, and goes back to the top at `round`
    void host(double secs, double from = 0, double round = 1e9) {
        for (int i = 0; i < int(std::lround(secs * SR / 64)); ++i) { e().setHostClock(true, 120, std::fmod(from + i * 64 / SR * 8, round)); run(64 / SR); }
    }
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
// the third-octave bands from 2.2 times the note to 9 kHz, each in dB every half millisecond, from 30 ms before a note to 60 after,
// averaged over all the notes that begin at `at`: what comes the same with every note stays, breath and chance go
std::vector<std::vector<double>> joins(const Sound& x, const std::vector<double>& at, double f0) {
    std::vector<std::vector<double>> all;
    for (double fc = 125; fc < 9000; fc *= std::pow(2, 1 / 3.)) {
        if (fc < 2.2 * f0) continue;
        const double w = TAU * fc / SR, al = std::sin(w) / (2 * 4.3);
        Sound y = x;
        for (int twice = 0; twice < 2; ++twice) {
            double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
            for (float& v : y) { const double in = v, out = (al * (in - x2) + 2 * std::cos(w) * y1 - (1 - al) * y2) / (1 + al); x2 = x1; x1 = in; y2 = y1; y1 = out; v = float(out); }
        }
        const int half = int(SR * std::max(.0015, .6 / f0));                       // (the power over 3 ms, or a cycle and a bit)
        std::vector<double> window(size_t(2 * half + 1)); double area = 0;
        for (int i = -half; i <= half; ++i) area += window[size_t(i + half)] = .5 + .5 * std::cos(TAU / 2 * i / (half + 1));
        const auto level = [&](double secs) {
            double e = 0; const int c = int(secs * SR);
            for (int i = -half; i <= half; ++i) if (c + i >= 0 && size_t(c + i) < y.size()) e += window[size_t(i + half)] * y[size_t(c + i)] * y[size_t(c + i)];
            return 10 * std::log10(e / area + 1e-12);
        };
        std::vector<double> mean(180);
        for (double t : at) for (int i = 0; i < 180; ++i) mean[size_t(i)] += level(t - .03 + i * .0005) / double(at.size());
        all.push_back(mean);
    }
    return all;
}
// the most any band that matters (not 50 dB under the strongest) falls in 4 ms as the notes meet
double cut(const std::vector<std::vector<double>>& bands) {
    double top = -200, most = 0;
    const auto before = [](const std::vector<double>& b) { double s = 0; for (int i = 0; i < 50; ++i) s += b[size_t(i)] / 50; return s; };
    for (const auto& b : bands) top = std::max(top, before(b));
    for (const auto& b : bands) if (before(b) > top - 50) for (size_t i = 50; i + 8 < b.size(); ++i) most = std::max(most, b[i] - b[i + 8]);
    return most;
}
std::string note(int s, int n, double l, int v = 90) { char b[96]; std::snprintf(b, sizeof b, "{\"s\":%d,\"n\":%d,\"l\":%g,\"v\":%d}", s, n, l, v); return b; }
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
    { // a tongued reed does not tick: the tip lands over some milliseconds and the fingers move under it. (It slammed the reed shut in
      // one and a half with the fingers already moving: a splash of the bore between two lengths, cut off, the same on every note)
        // (each limit lies between what the instrument did then, in brackets, and what it does now)
        struct { const char* name; int wave, low; double most, single; } reeds[] = { { "clarinet", 8, 67, 10.9 /* 11.6 */, 20 /* 21.1 */ }, { "oboe", 4, 72, 12 /* 18.6 */, 21.5 /* 24.6 */ },
            { "alto sax", 1, 62, 8.3 /* 9.2 */, 19 /* 19.5 */ }, { "tenor sax", 2, 55, 9.5 /* 12.2 */, 19.5 /* 22.2 */ }, { "English horn", 5, 65, 12 /* 17.3 */, 21 /* 25.2 */ }, { "shehnai", 17, 69, 14 /* 20.7 */, 25 /* 28.8 */ }, { "bassoon", 6, 48, 5.4 /* 6.1 */, 18 /* 16.3: one join of its does not tell */ } };
        for (const auto& r : reeds) {
            const int step[] = { 0, 2, 3, 5, 7, 8, 7, 5, 3, 2 };
            Rig a({ "WIND", r.wave }); std::vector<double> at;
            for (int i = 0; i < 20; ++i) { const int n = r.low + step[i % 10]; if (i) at.push_back(double(a.out.size()) / SR); a.on(n, i % 2 ? 80 : 96); a.run(.085); a.off(n); a.run(.009); }
            a.run(.2);
            const double c = cut(joins(a.out, at, String::hz(r.low + 4)));
            // (each join by itself, for the average hides one bad one; and each note heard at its own pitch, for silence does not tick)
            double one = 0, faint = 99, off = 0;
            for (size_t i = 0; i < at.size(); ++i) {
                one = std::max(one, cut(joins(a.out, { at[i] }, String::hz(r.low + 4))));
                const int n = r.low + step[(i + 1) % 10]; double best, size, phase; tone(a.out, at[i] + .02, .06, String::hz(n), best, phase);
                for (int o : { -12, -2, 2 }) { tone(a.out, at[i] + .02, .06, String::hz(n + o), size, phase); off = std::max(off, size / best); }
                faint = std::min(faint, loud(a.out, at[i] + .02, .05));
            }
            a.run(.6); const double dead = loud(a.out, double(a.out.size()) / SR - .05, .05);
            const std::string who = std::string("a tongued ") + r.name;
            check(one < r.single, (who + ": and no one note does, dB").c_str(), one);
            check(faint > -45 && off < .7, (who + ": every note is there, at its own pitch, the faintest, dB").c_str(), faint);
            check(dead < -90 && a.e().status().voices == 0, (who + ": and then silence, the voice given back, dB").c_str(), dead);
            check(c < r.most, (std::string("a tongued ") + r.name + " does not tick: the steepest a band falls in 4 ms, dB").c_str(), c);
        }
    }
    { // and a note that ends on the breath does not knock: the tone thins before it goes. (It stood at full until the reed stopped
      // beating, then went all at once.) The most that goes in 20 ms while the note is within 10 dB of full: 4 to 10 dB on the cornett,
      // trumpet, ney and whistles, and 12 to 36 on the reeds before their lips closed with the breath
        const Player winds[] = { { "WIND", 8 }, { "WIND", 1 }, { "WIND", 4 }, { "WIND", 6 }, { "WIND", 2 }, { "WIND", 5 }, { "WIND", 9 }, { "BRASS", 5 }, { "BRASS", 0 }, { "WIND", 21 } };
        const char* names[] = { "clarinet", "alto sax", "oboe", "bassoon", "tenor sax", "English horn", "bass clarinet", "cornett", "trumpet", "ney" };
        const int notes[] = { 67, 63, 72, 55, 53, 67, 48, 67, 65, 67 };
        for (size_t k = 0; k < 10; ++k) {
            Rig a(winds[k]); const int n = notes[k]; a.on(n + 2, 80); a.run(.5); a.on(n, 80); a.off(n + 2); a.run(.5); a.off(n); a.run(.5);
            const double full = loud(a.out, .85, .1); double most = 0;
            for (double t = .99; t < 1.35; t += .001) if (loud(a.out, t, .01) > full - 10) most = std::max(most, loud(a.out, t, .01) - loud(a.out, t + .02, .01));
            check(full > -45 && loud(a.out, 1.45, .05) < full - 40, (std::string("a note on the ") + names[k] + " sounds, and ends, dB").c_str(), full);
            check(most < 9, (std::string("the end of a note on the ") + names[k] + " does not knock: dB gone in 20 ms").c_str(), most);
        }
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
        // (two strings struck together are one hurry: the second does not think the hand has only just moved)
        Rig s({ "GUITAR", PEDAL_STEEL, 200, 200, 0 }); s.on(64); s.on(71); s.run(.6); s.on(66, 90, true); s.on(73, 90, true); double off = 0;
        for (int i = 0; i < 40; ++i) { s.run(.005); off = std::max(off, std::fabs((s.e().pitchNow(0, 73) - 73) - (s.e().pitchNow(0, 66) - 66))); }
        check(off < .02, "and the two strings of it are on their way side by side, semitones apart", off);
    }
    { // 6. a slide cut short by another string's: that one starts from where the hand had got to
        Rig s({ "GUITAR", RESONATOR, 400, 200, 0 }); s.on(50); s.run(.3); s.on(62, 90, true); s.run(.06);
        const double got = s.e().pitchNow(0, 62); s.off(50); s.on(57, 90, true); s.run(64 / SR);
        check(got < 60 && std::fabs(s.e().pitchNow(0, 57) - got) < .8, "a slide cut short goes on from where it was, semitones off", s.e().pitchNow(0, 57) - got);
    }
    { // 7. a short note is reached before it ends, and with no GLIDE there is no slide at all
        const hand::Manner bar { 24, .3f, 16, 5.2f, .25f }; double late = 0;
        for (uint32_t i = 1; i <= 200; ++i) { const auto m = hand::slide(bar, { 55, 60, .2f, .01f, 0, false, false }, i * 2654435761u); late = std::max(late, double(m.wait + m.run)); }
        check(late <= .01, "a note of 10 ms is reached before it ends, seconds", late);
        Rig s({ "GUITAR", RESONATOR, 0 }); s.on(55); s.run(.2); s.on(62); s.run(.2); s.off(62); s.run(64 / SR);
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
            (void)t.setSong(song({ "GUITAR", RESONATOR, 2000 }, note(0, 50, 8.4) + "," + note(8, 62, 8), 1, "{\"dst\":\"GLIDE\",\"vals\":[120,120,120,120,120,120,120,120,120," + v + "," + v + "," + v + "," + v + ",120,120,120],\"play\":\"LOOP\",\"on\":1}"));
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
        const Player p { "GUITAR", RESONATOR, 90 };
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
        for (int k : { 50, 57 }) { h.on(k); h.run(.1); } // (somebody has played on it first: the host's start forgets that)
        h.off(50); h.off(57); h.run(.5);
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
    } // (a winding's overtone folding back at 16 kHz, is refused as Guitar.cpp is compiled)
    { // 14. a chord on a blown instrument is that many players: a new one takes nobody's breath away who is still blowing
        Rig a({ "BRASS", 0, 80, 200, 0, 0, 0, 2, 2 }); a.on(60); a.on(64); a.run(.5); a.on(67); a.run(64 / SR);
        check(std::fabs(a.e().pitchNow(0, 67) - 67) < .01, "a third player on two voices comes in on the note, semitones off", a.e().pitchNow(0, 67) - 67);
        Rig b({ "BRASS", 0, 0, 200, 0, 0, 0, 4, 1, 0 }); b.on(60); b.on(64); b.run(.6);
        (void)b.e().noteOn(1, 64, 90, 0); b.run(.2); b.e().noteOff(1, 64); b.run(.6); double was, is, p;
        tone(b.out, .3, .25, String::hz(64), was, p); tone(b.out, 1.1, .25, String::hz(64), is, p);
        check(20 * std::log10(is / was) > -6, "a key another track plays into it and lets go is still held by the first, dB", 20 * std::log10(is / was));
        Rig c({ "BRASS", 0, 0, 250, 0 }); c.on(60); c.on(64); c.run(.3); c.off(60); c.off(64); c.run(.03); c.on(62); c.on(65); c.run(.3);
        tone(c.out, .12, .16, String::hz(60), was, p); tone(c.out, .38, .16, String::hz(60), is, p);
        check(20 * std::log10(is / was) < -35, "of two players who go on to the next chord neither is left behind, dB of the old note", 20 * std::log10(is / was));
        tone(c.out, .38, .16, String::hz(65), is, p); check(20 * std::log10(is / was) > -20, "and the new one is there, dB", 20 * std::log10(is / was));
    }
    for (const Player& w : { Player { "BRASS", 0 }, Player { "WIND", 8 }, Player { "WIND", 21 } }) { // 15. a key struck again with an accent, or late, is still held when the first of the two comes up
        Rig a(w); a.on(69); a.run(.1); (void)a.e().noteOn(0, 69, 110, Engine::NOTE_ACCENT); a.run(.02); a.off(69); a.run(.4);
        check(loud(a.out, .3, .15) - loud(a.out, .05, .05) > -9, "an accent on a held key sounds until its own key is up, dB", loud(a.out, .3, .15) - loud(a.out, .05, .05));
        a.off(69); a.run(.8); check(loud(a.out, 1.2, .1) < -70, "and no longer, dB", loud(a.out, 1.2, .1));
    }
    for (int w : { 21, 22, 23 }) { Rig b({ "WIND", w }); b.on(69); b.run(.4); b.on(69); b.run(.3); check(dip(b.out, .4) > 1, "a finger says a long held note again, dB dip", dip(b.out, .4)); }
    { // 16. a take that is over is over: nothing that begins takes up what the transport let go, though it still rings
        const Player corn { "BRASS", 5, 0, 200, 1, 60 };
        const std::string two = note(0, 69, 4, 30) + "," + note(4, 72, 4, 120);
        Rig a(corn, two); a.play(); a.run(.7); a.stop(); a.run(.02); const double at = double(a.out.size()) / SR; a.play(); a.run(.45);
        double off = 0; for (int i = 1; i < 22; ++i) off = std::max(off, std::fabs(loud(a.out, i * .02, .02) - loud(a.out, at + i * .02, .02)));
        check(off < .1, "stopped and played at once a quiet first note is as quiet, dB apart in any 20 ms", off);
        const auto twice = [](const Player& p, const std::string& notes, double gap, double secs) { // the second take against the first, once the old ring is gone
            Rig s(p, notes); s.play(); s.run(secs); const Sound one = s.out; s.stop(); s.run(gap); s.out.clear(); s.play(); s.run(secs); return apart(one, s.out, size_t(.05 * SR));
        };
        const double cu = twice({ "HAND", kind::HAND_CUICA, 0, 200, 1 }, note(0, 60, 3) + "," + note(4, 88, 11), .2, 1.2);
        check(cu < -40, "a cuica's first call does not come from the last take's last, dB apart", cu);
        const double gu = twice({ "GUITAR", RESONATOR, 90, 200, 1, 60 }, note(0, 55, 4.4) + "," + note(4, 57, 4.4) + "," + note(8, 55, 6), .2, 1.2);
        check(gu < -40, "a resonator stopped and played again before it has rung out plays the same, dB apart", gu);
        const double br = twice({ "BRASS", 5, 0, 200, 1, 60 }, note(0, 69, 4) + "," + note(4, 72, 4) + "," + note(8, 71, 6), .1, 1.2);
        check(br < -40, "and so does a cornett, dB apart", br);
        // a host's loop, and a jump: the first note is not slid to, nor blown, out of what was playing
        const std::string far_ = note(0, 60, 15.9, 30) + "," + note(16, 84, 16, 120);
        for (int mode : { 0, 1 }) {
            Rig d({ "GUITAR", RESONATOR, 200, 200, mode, 0, 0, 0, 0 }, far_, 2); d.host(4, 0, 32); d.host(.01, 0, 32);
            check(std::fabs(d.e().pitchNow(0, 60) - 60) < .5, "a host's loop goes round and the first note is there, semitones off", d.e().pitchNow(0, 60) - 60);
        }
        // (each time round has its own dice, as our own loop has; so against the same time round after a last note as quiet as the first)
        Rig e(corn, far_, 2), quiet(corn, note(0, 60, 15.9, 30) + "," + note(16, 60, 16, 30), 2);
        for (Rig* r : { &e, &quiet }) r->host(4, 0, 32);
        const double turn = double(e.out.size()) / SR; for (Rig* r : { &e, &quiet }) r->host(.5, 0, 32);
        off = 0; for (int i = 2; i < 22; ++i) off = std::max(off, std::fabs(loud(quiet.out, turn + i * .02, .02) - loud(e.out, turn + i * .02, .02)));
        check(off < 1, "and is blown as after a quiet last note, dB apart in any 20 ms", off);
        // another song put in while nothing plays: the hand is not where the last one left it. (The same song, edited: it is)
        double from[3];
        for (int i = 0; i < 3; ++i) {
            const Player p { "GUITAR", RESONATOR, 400, 2000, 1, 0, 0, 0, 0 }; Rig s(p); s.on(50); s.run(.3); s.off(50); s.run(.05);
            // Use the same edit/open flag as Commands.cpp. Opening even the
            // identical document explicitly starts a new performance.
            const auto text = song(p, "", 1, "", i == 1 ? "K" : "H");
            check(s.st.setSong(text, i != 0), "edit or open accepted", i);
            s.run(.05); s.on(62); s.run(64 / SR); from[i] = std::fabs(s.e().pitchNow(0, 62) - 62);
        }
        check(from[1] < .01, "a new song's first note is not slid to from the old one's last, semitones off", from[1]);
        check(from[2] < .01, "reopening the same song clears the hand, semitones off", from[2]);
        check(from[0] > 5, "but a song edited while it is played is the same hand's, semitones off", from[0]);
        // (nor by a string let go by STOP, slid along by a live hand; nor by a bow)
        for (const Player& p : { Player { "GUITAR", RESONATOR, 400, 2000, 0 }, Player { "PHYS", 9, 400, 2000, 0, 60 } }) {
            Rig g(p, note(0, 62, 8)); g.play(); g.run(.4); g.stop(); g.run(.05); g.on(64, 90, true); g.run(64 / SR);
            check(std::fabs(g.e().pitchNow(0, 64) - 64) < .01, "nor is a string that STOP let go slid along by the next hand, semitones off", g.e().pitchNow(0, 64) - 64);
        }
        // what rings out does so as it was left: a player out of breath does not get it back in the middle of dying away
        // (two of the same player, both started by PLAY and struck by hand at one moment: the same note until it is let go)
        const Player tired { "BRASS", 5, 0, 600, 0, 100 };
        off = 0; double before = -300, least = 0;
        for (int seed = 1; seed <= 10; ++seed) {
            Rig u(tired, "", 4, seed), n(tired, "", 4, seed);
            for (Rig* x : { &u, &n }) { x->play(); x->run(.05); x->on(69); x->run(6.3); }
            before = std::max(before, apart(u.out, n.out, 0)); least = std::min(least, loud(u.out, 6.2, .1));
            // Stop leaves the player's note sounding. Both hands then lift together.
            u.stop(); u.run(.15); n.run(.15);
            u.off(69); n.off(69); u.run(.3); n.run(.3);
            for (int i = 0; i < 40; ++i) off = std::max(off, std::fabs(loud(u.out, 6.35 + i * .01, .01) - loud(n.out, 6.35 + i * .01, .01)));
        }
        check(before == -300 && least > -60, "two rigs play one note alike, and it sounds, dB", least);
        check(off < 1, "Stop preserves a held note and its later release, dB apart in any 10 ms over ten seeds", off);
        // a key held down as PLAY is pressed is still held, by the same player
        Rig k(tired, note(8, 40, 1)), j(tired, note(8, 40, 1)); for (Rig* x : { &k, &j }) { x->on(69); x->run(6.3); if (x == &k) x->play(); x->run(.4); }
        check(std::fabs(loud(k.out, 6.4, .2) - loud(j.out, 6.4, .2)) < .5, "a key held as PLAY is pressed sounds on as it did, dB apart", loud(k.out, 6.4, .2) - loud(j.out, 6.4, .2));
    }
    for (int w : { int(kind::HAND_CLAPS), int(kind::HAND_SNAPS), int(kind::HAND_TAPS), int(kind::HAND_GUIRO), int(kind::HAND_WASHBOARD), int(kind::HAND_TABLA) }) { // 17. the same hands in a host's odd blocks and in ours
        Sound t[2]; int k = 0;
        for (int block : { 128, 441 }) {
            Studio s; s.prepare(SR, block); (void)s.setSong(song({ "HAND", w }, note(0, 60, 5) + "," + note(8, 60, 6))); s.command({ Command::Play });
            const size_t many = size_t(block); Sound a(many), b(many); while (t[k].size() < size_t(1.8 * SR)) { s.engine().process(a.data(), b.data(), nullptr, block); t[k].insert(t[k].end(), a.begin(), a.end()); }
            ++k;
        }
        double most = 0; for (int i = 50; i < 70; ++i) if (loud(t[0], i * .02, .02) > -70) most = std::max(most, std::fabs(loud(t[0], i * .02, .02) - loud(t[1], i * .02, .02)));
        check(loud(t[0], 1, .3) > -90 && most < (w == kind::HAND_TAPS ? .5 : .1), "hands are the same hands in any blocks, dB apart in any 20 ms", most);
    }
    { // (one note on two operators is two players: the same throw for both would be one of them twice as loud)
        Sound t[2];
        for (int i = 0; i < 2; ++i) {
            std::string two = song({ "HAND", kind::HAND_GUIRO }, note(0, 60, 5)); const size_t at = two.find("{\"type\""), end = two.find("}}", at) + 2;
            if (i) two.insert(end, "," + two.substr(at, end - at));
            Studio s; s.prepare(SR, 64); (void)s.setSong(two); s.command({ Command::Play }); float l[64], r[64];
            for (int b = 0; b < 400; ++b) { s.engine().process(l, r, nullptr, 64); t[i].insert(t[i].end(), l, l + 64); }
        }
        const double more = loud(t[1], .05, .4) - loud(t[0], .05, .4); Sound twice = t[0]; for (float& x : twice) x *= float(std::pow(10, more / 20));
        check(more > 1 && apart(twice, t[1], size_t(.05 * SR)) > -20, "two operators under one key are two players, dB between one of them turned up and both", apart(twice, t[1], size_t(.05 * SR)));
    }
    { // 18. a finger lifted off a written note is the song's doing too: the way back is alike from wherever it is started
        std::string notes; for (int i = 0; i < 4; ++i) notes += note(i * 4, i % 2 ? 57 : 55, 4.4) + ",";
        notes += note(16, 55, 12) + "," + note(18, 58, 2);
        for (int into : { -1, 0 }) {
            Player p { "GUITAR", RESONATOR, 90 }; p.into = into; // (played on its own track, and from another)
            Rig a(p, notes, 2), b(p, notes, 2); std::vector<double> w[2];
            a.host(2); for (int i = 0; i < 1000; ++i) { a.host(64 / SR, 16 + i * 64 / SR * 8); w[0].push_back(a.e().pitchNow(0, 55)); }
            for (int i = 0; i < 1000; ++i) { b.host(64 / SR, 16 + i * 64 / SR * 8); w[1].push_back(b.e().pitchNow(0, 55)); }
            double d = 0; for (size_t i = 400; i < 1000; ++i) d = std::max(d, std::fabs(w[0][i] - w[1][i]));
            check(d < 1e-3, "a pull-off comes home alike wherever the song was started, semitones apart", d);
        }
    }
    // 19. Breath in a held pipe. Sample both shoulders of the modes, well clear of the
    // harmonics themselves (a .2 s Hann has its first null 10 Hz out). Compare equal
    // numbers of bins in the gaps. A stopped pipe has a gap at every even harmonic.
    for (int wave : { 11, 13, 14 }) { // (the recorder keeps its own breath)
        const auto& model = kind::defOf(OP_WIND)->models[wave];
        const bool stopped = wave == 13;
        const int key = wave == 11 ? 86 : 74;
        const double hz = kind::Ctl{}.keyHz(key);
        const auto play = [&](int velocity, uint32_t who = 0) {
            alignas(16) float buf[kind::memLen] {};
            alignas(16) unsigned char state[kind::stateBytes] {};
            kind::Mem mem { buf, state };
            Op o; o.type = OP_WIND; o.wave = wave; o.damp = o.cons = 50; o.breath = 30; o.snap = 0;
            kind::Ctl c; c.op = &o; c.wave = wave; c.note = key; c.hz = c.key = c.keyHz(key);
            c.pos = 102 / 127.f; c.posY = 64 / 127.f;
            c.vel = velocity / 127.f; c.held = true; c.wide = true; c.seed = 7; c.n = 64;
            if (who) { c.who = who; c.wide = false; o.env = { 55, 300, 100, 120 }; }
            model.start(mem, c);
            Sound x;
            while (x.size() < 1.5 * SR) {
                model.block(mem, c);
                for (int j = 0; j < c.n; ++j) x.push_back(model.tick(mem, 0));
                c.now += 64;
            }
            return x;
        };
        const auto breath = [&](int velocity) {
            const Sound x = play(velocity);
            double near = 0, gap = 0;
            for (int frame = 0; frame < 5; ++frame) {
                const auto power = [&](double h) {
                    double a, phase;
                    tone(x, .5 + .2 * frame, .2, hz * h, a, phase);
                    return a * a;
                };
                for (int h = 1; h <= 5; h += stopped ? 2 : 1)
                    for (double d : { -.18, -.14, -.10, .10, .14, .18 }) {
                        near += power(h + d);
                        gap += power(h + std::copysign((stopped ? 1 : .5) - std::fabs(d), d));
                    }
            }
            const double contrast = 10 * std::log10(near / gap);
            check(contrast > 4, (std::string(model.name) + " breath follows the pipe, dB above gaps").c_str(), contrast);
            return 10 * std::log10(near + gap) - loud(x, .5, 1);
        };
        const double soft = breath(40), hard = breath(120);
        check(soft - hard > 1, (std::string(model.name) + " blown harder has less breath per tone, dB").c_str(), soft - hard);
        if (stopped) continue;
        // Same soft key and noise stream, two gestures. Use the factory attack here.
        // Compare absolute off-harmonic power in equal 80 ms windows, far enough
        // away from the rising tone that its widening alone cannot pass for a puff.
        const auto puff = [&](uint32_t who) {
            const Sound x = play(40, who);
            const auto noise = [&](double at) {
                double sum = 0;
                for (int h = 1; h <= 5; ++h)
                    for (double d : { -.32, -.26, -.20, .20, .26, .32 }) {
                        double a, phase;
                        tone(x, at, .08, hz * (h + d), a, phase);
                        sum += a * a;
                    }
                return sum;
            };
            double held = 0;
            for (int i = 0; i < 10; ++i) held += noise(.6 + .08 * i);
            return 10 * std::log10(noise(0) / (held / 10));
        };
        const double a = puff(7), b = puff(8);
        check(a > 1 && b > 1, (std::string(model.name) + " starts with a puff, dB over held air").c_str(), std::min(a, b));
        check(std::fabs(a - b) > .5, (std::string(model.name) + " two puffs differ, dB").c_str(), std::fabs(a - b));
    }
    std::printf(failures ? "%d failed\n" : "gestures: all passed\n", failures);
    return failures != 0;
}
