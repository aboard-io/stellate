// The tempo curve (docs/STELLATE88.md, "The tempo curve"): the map's time is the integral of a sixteenth's length and its
// place the inverse; the notes, their ends and the MIDI clock fall on the same samples whatever the blocks; each pass of
// the song is the last one, sample for sample; PLAY from a bar is the song from that bar; a swell gives its bar back the
// time it takes; an older map keeps its clock and a host's tempo wins; clips and recorded takes follow; no memory is asked
// for while it plays.
#define S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Performer.h"
#include "../src/stellate88/Tempo.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <memory>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string say(double x) { char b[40]; std::snprintf(b, sizeof b, "%.6g", x); return b; }
constexpr double SR = 48000;

struct Ev { long at; int b0, b1, b2; bool operator==(const Ev& o) const { return at == o.at && b0 == o.b0 && b1 == o.b1 && b2 == o.b2; } };
struct Rig {
    Studio st;
    std::vector<float> L = std::vector<float>(1024), R = std::vector<float>(1024), in = std::vector<float>(1024), out;
    long frame = 0;
    bool feed = false;
    std::vector<Ev> got;
    size_t allocs = 0;
    explicit Rig(const std::string& song, double sr = SR) { st.prepare(sr, 1024); check(st.setSong(song), "the song is read"); st.idle(); st.setTransport(1, 0, 0, -1); }
    Engine& e() { return st.engine(); }
    static float sound(long k) { return float(0.4 * std::sin(double(k) * 0.05) * (0.6 + 0.4 * std::sin(double(k) * 0.00037))); }
    // `total` frames in blocks of these sizes, over and over
    void run(long total, const std::vector<int>& sizes) {
        for (size_t k = 0; total > 0; ++k) {
            const int n = int(std::min<long>(total, sizes[k % sizes.size()]));
            if (feed) { for (int i = 0; i < n; ++i) in[size_t(i)] = sound(frame + i); e().setInput(in.data(), in.data()); }
            e().process(L.data(), R.data(), nullptr, n);
            const Engine::MidiOut* ev = nullptr;
            const int m = e().midiOut(ev);
            for (int i = 0; i < m; ++i) got.push_back({ frame + ev[i].offset, ev[i].b[0], ev[i].b[1], ev[i].b[2] });
            out.insert(out.end(), L.begin(), L.begin() + n);
            frame += n; total -= n;
        }
    }
    void play(int bar = 0) { Command c { Command::Locate }; c.a = bar; st.command(c); st.command({ Command::Play }); }
    std::vector<Ev> only(int status) const { std::vector<Ev> r; for (const auto& x : got) if ((x.b0 & 0xF0) == status) r.push_back(x); return r; }
};
std::vector<Ev> sorted(std::vector<Ev> v) { std::sort(v.begin(), v.end(), [](const Ev& a, const Ev& b) { return a.at != b.at ? a.at < b.at : a.b0 != b.b0 ? a.b0 < b.b0 : a.b1 < b.b1; }); return v; }

const std::string tone = "{\"name\":\"T\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}}]}";
// four bars: a note a sixteenth on port A, swung, and an AUDIO track with these clips
std::string song(const std::string& tempo, const std::string& clips = "[]", double bpm = 120, int lead = 100) {
    std::string notes;
    for (int s = 0; s < 16; ++s) notes += std::string(s ? "," : "") + "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(48 + s) + ",\"l\":0.5,\"v\":100,\"p\":100}";
    return "{\"v\":5,\"name\":\"C\",\"bpm\":" + say(bpm) + ",\"swing\":58,\"key\":0,\"scale\":\"MINOR\",\"master\":80," + tempo + "\"tracks\":["
           "{\"name\":\"LEAD\",\"mode\":0,\"level\":" + std::to_string(lead) + ",\"pan\":0,\"follow\":\"OFF\",\"midiPort\":1,\"midiOutCh\":1,\"patch\":" + tone + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]},"
           "{\"name\":\"VOX\",\"mode\":4,\"level\":100,\"pan\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],\"clips\":" + clips + "}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],"
           "\"buses\":[],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":0,\"dither\":0}}";
}
const std::string RIT = "\"tempo\":[{\"bar\":0.5,\"bpm\":132,\"to\":\"LINE\"},{\"bar\":2,\"bpm\":96,\"to\":\"LATE\"},{\"bar\":3.25,\"bpm\":61,\"to\":\"EARLY\"},{\"bar\":3.75,\"bpm\":143,\"to\":\"HOLD\"}],\"swell\":22,";
// the same curve worked out here, without the engine's map: a sixteenth's seconds at place p of the four bars
double lengthAt(double p) {
    const double b = p / 16;
    double t = 120;
    if (b >= 3.75) t = 143;
    else if (b >= 3.25) { const double x = (b - 3.25) / 0.5; t = 61 + 82 * x * (2 - x); }
    else if (b >= 2) { const double x = (b - 2) / 1.25; t = 96 - 35 * x * x; }
    else if (b >= 0.5) t = 132 - 36 * (b - 0.5) / 1.5;
    return 15 / t * (1 - 0.22 * std::sin(2 * M_PI * (b - std::floor(b))));
}
double secondsTo(double p) { // Simpson, 400 a sixteenth, no step of the tempo inside a piece
    double sum = 0;
    for (int c = 0; double(c) < p; ++c) {
        const double end = std::min(p, double(c) + 1), h = (end - c) / 400;
        for (int i = 0; i < 400; ++i) { const double a = c + i * h, z = i == 399 ? end - 1e-12 : a + h; sum += h / 6 * (lengthAt(a) + 4 * lengthAt(a + h / 2) + lengthAt(z)); }
    }
    return sum;
}
} // namespace

int main() {
    // ---------------------------------------------------------------- the map
    {
        TempoMap m;
        std::vector<TempoPoint> pts(2);
        pts[0] = { 16, 120, TEMPO_LINE }; pts[1] = { 80, 60, TEMPO_HOLD };
        m.make(100, pts, 0, 96);
        double worst = 0, back = 0;
        for (double p = 16; p <= 80; p += 0.37) worst = std::max(worst, std::fabs(m.at(p) - m.at(16) - 15 * 64 / 60.0 * std::log(120 / (120 - 60 * (p - 16) / 64)))); // (a line's integral, by hand)
        for (double p = -30; p < 400; p += 0.113) back = std::max(back, std::fabs(m.place(m.at(p)) - p));
        check(worst < 1e-12, "a LINE's time is its integral, 15 L / (b0 - b1) ln(b0 / b): within " + say(worst) + " s");
        check(back < 1e-10, "the place at a place's time is the place: within " + say(back) + " sixteenths");
        check(std::fabs(m.at(16) - 16 * 0.15) < 1e-13 && std::fabs(m.at(96) - m.at(80) - 16 * 0.25) < 1e-12, "before the first point the song's tempo, after the last its own");
        check(m.steady(0, 16) == 100 && m.steady(20, 30) == 0 && m.steady(82, 90) == 60 && m.steady(0, 90) == 0, "where it is steady, and where it is not");
        TempoMap w;
        w.makeSwell(40);
        check(std::fabs(w.at(16) - 240) < 1e-11 && w.at(8) < 119 && w.length(4) < 15 && w.length(12) > 15, "a swell: ahead, then back, its bar as long as before");
    }
    // ---------------------------------------------------------------- swing: the first of a pair takes its share of it
    for (const auto& x : std::vector<std::array<double, 4>> { { 66, 8, 2, 2.64 }, { 58, 8, 2, 2.32 }, { 66, 16, 1, 1.32 }, { 50, 8, 2, 2 } }) {
        std::string text = song("");
        text.replace(text.find("\"swing\":58"), 10, "\"swing\":" + std::to_string(int(x[0])) + ",\"swingDiv\":" + std::to_string(int(x[1])));
        Rig r(text);
        r.e().clockOutMask = 1;
        r.play();
        r.run(SR * 2, { 128 });
        const auto on = r.only(0x90);
        const size_t k = size_t(x[2]);
        check(on.size() > k && std::fabs(double(on[k].at - on[0].at) - x[3] * 0.125 * SR) <= 1, "swing " + say(x[0]) + " on " + say(x[1]) + ": the second of a pair is " + say(x[3] / (2 * x[2]) * 100) + "% through it");
        check(on.size() > 4 && std::fabs(double(on[4].at - on[0].at) - 0.5 * SR) <= 1, "and the next beat is where it was");
    }
    // one track's notes, as they leave on MIDI: when each key goes down and comes up, in sixteenths
    const auto n4 = [](double s, int n, double l, int o = 0) { return "{\"s\":" + say(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + say(l) + ",\"o\":" + std::to_string(o) + ",\"v\":100,\"p\":100}"; };
    const auto lone = [&](const std::string& notes, const std::string& more, double swing, int swingDiv, int len, double bpm = 120, const std::string& tempo = "") {
        return "{\"v\":5,\"name\":\"C\",\"bpm\":" + say(bpm) + ",\"swing\":" + say(swing) + ",\"swingDiv\":" + std::to_string(swingDiv) + ",\"key\":0,\"scale\":\"MINOR\",\"master\":80," + tempo + "\"tracks\":["
               "{\"name\":\"LEAD\",\"level\":100,\"pan\":0,\"follow\":\"OFF\",\"midiPort\":1,\"midiOutCh\":1," + more + "\"patch\":" + tone + ",\"patterns\":[{\"name\":\"A\",\"len\":" + std::to_string(len) + ",\"notes\":[" + notes + "]}]}],"
               "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],"
               "\"buses\":[],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":0,\"dither\":0}}";
    };
    struct Heard { int key; double on, off; };
    const auto heard = [](const std::string& text, double beats, const std::vector<int>& sizes, double bpm = 120) {
        Rig r(text);
        r.play();
        r.run(long(beats * 60 / bpm * SR), sizes);
        std::vector<Heard> out;
        const double sixteenth = 15 / bpm * SR;
        for (const Ev& x : r.got) {
            const int what = x.b0 & 0xF0;
            if (what == 0x90) out.push_back({ x.b1, double(x.at) / sixteenth, -1 });
            else if (what == 0x80) for (size_t i = out.size(); i-- > 0;) if (out[i].key == x.b1 && out[i].off < 0) { out[i].off = double(x.at) / sixteenth; break; }
        }
        return out;
    };
    const auto near = [](double a, double b) { return std::fabs(a - b) < 0.002; };
    // ---------------------------------------------------------------- one rule for a note's start, its end and the lanes
    {
        // (thirty-seconds over swung eighths: 4 is the late eighth, 5 half way from it to the beat)
        const auto h = heard(lone(n4(4, 60, 1) + "," + n4(5, 62, 1) + "," + n4(6, 64, 1), "\"div\":2,", 66, 8, 32), 1, { 128 });
        check(h.size() == 3 && h[0].key == 60 && near(h[0].on, 2.64) && near(h[1].on, 2.98) && near(h[2].on, 3.32), "swing keeps thirty-seconds in their order");
        check(h.size() == 3 && near(h[0].off, h[1].on) && near(h[1].off, h[2].on), "each lasts until the next");
        std::string triplets;
        for (int s = 0; s < 12; ++s) triplets += (s ? "," : "") + n4(s, 48 + s, 1);
        bool straight = true;
        const auto t = heard(lone(triplets, "\"div\":3,", 66, 8, 12), 3.9, { 128 });
        for (size_t i = 0; i + 1 < t.size(); ++i) straight = straight && near(t[i].on, double(i) * 4 / 3) && near(t[i].off, double(i + 1) * 4 / 3);
        check(t.size() == 12 && straight, "triplets start and end where they are written");
        const auto s = heard(lone(n4(0, 60, 1) + "," + n4(1, 62, 1) + "," + n4(2, 64, 1), "\"shuffle\":60,", 50, 16, 16), 1, { 128 });
        check(s.size() == 3 && near(s[1].on, 1.3) && near(s[0].off, 1.3) && near(s[1].off, 2), "a track's shuffle moves an end as it moves a start");
        // the lanes take their steps in order, however far the swing
        Rig r(lone(n4(0, 60, 1), "\"div\":2,", 75, 8, 32));
        r.play();
        int last = -1; bool order = true;
        for (int b = 0; b < 700; ++b) { r.run(128, { 128 }); const int now = r.e().status().playStep[0]; if (now != last) { order = order && now == (last + 1) % 32; last = now; } }
        check(order && last > 0, "and so do the steps themselves");
    }
    const auto roll = [&](double s, int n, double l) { std::string x = n4(s, n, l); x.insert(x.size() - 1, ",\"r\":3"); return x; };
    // ---------------------------------------------------------------- a roll
    {
        const auto shorter = heard(lone(roll(2, 60, 0.5), "", 50, 16, 16), 3.9, { 128 });
        bool ends = shorter.size() == 3;
        for (const Heard& x : shorter) ends = ends && x.off > x.on && x.off < 3.1;
        check(ends, "a note shorter than its roll: every stroke of it ends");
        const auto late = heard(lone(roll(2, 60, 1) + "," + n4(3, 62, 1), "", 75, 8, 16), 3.9, { 128 });
        bool order = late.size() == 4;
        for (size_t i = 0; order && i < 3; ++i) order = late[i + 1].on > late[i].on + 0.1 && late[i].key == 60;
        check(order && near(late[0].on, 3) && near(late[3].on, 3.5), "a roll on a swung step keeps its order, before the next");
    }
    // ---------------------------------------------------------------- full swing and full shuffle together
    {
        const auto h = heard(lone(n4(2, 60, 1) + "," + n4(3, 62, 1) + "," + n4(4, 64, 1), "\"div\":2,\"shuffle\":100,", 75, 16, 32), 1, { 128 });
        check(h.size() == 3 && h[1].on > h[0].on + 0.05 && h[2].on > h[1].on + 0.05 && near(h[2].on, 2) && h[0].off > h[0].on, "every place keeps a place of its own");
    }
    // ---------------------------------------------------------------- the host starts between where a note is written and where it sounds
    for (const double from : { 2.25, 2.75 }) {
        Rig r(lone(n4(0, 48, 1) + "," + n4(2, 60, 1), "", 66, 8, 16));
        for (int k = 0; k < 60; ++k) { r.e().setHostClock(true, 120, from + double(k) * 256 / (0.125 * SR)); r.run(256, { 256 }); }
        const auto on = r.only(0x90);
        if (from < 2.5) check(on.size() == 1 && on[0].b1 == 60 && std::fabs(double(on[0].at) - 0.39 * 0.125 * SR) < 300, "a late eighth still to come is heard, once");
        else check(on.empty(), "one that has gone by is not");
    }
    // ---------------------------------------------------------------- a host goes to a place: what sounded before it is over, what is still to sound is heard
    {
        const auto from = [&](const std::string& text, double at, double place) { // (played from the top to `at`, then from `place`: the attacks after the jump, in sixteenths)
            Rig r(text);
            const double block = 64 / (0.125 * SR);
            for (double p = 0; p < at - 1e-9; p += block) { r.e().setHostClock(true, 120, p); r.run(64, { 64 }); }
            const long f0 = r.frame;
            for (double p = place; p < place + 1.5; p += block) { r.e().setHostClock(true, 120, p); r.run(64, { 64 }); }
            std::string s;
            for (const Ev& x : r.only(0x90)) if (x.at >= f0) { char b[40]; std::snprintf(b, sizeof b, " %d@%.2f", x.b1, place + double(x.at - f0) / (0.125 * SR)); s += b; }
            return s;
        };
        const auto is = [&](const std::string& got, const std::string& want, const std::string& what) { check(got == want, what + ":" + got); };
        is(from(lone(n4(3, 60, 1), "\"groove\":-100,", 50, 16, 16), 8, 2.75), "", "a track half a sixteenth early: step 3 sounded at 2.5, and not again from 2.75");
        is(from(lone(n4(3, 60, 1), "\"groove\":-100,", 50, 16, 16), 8, 2.25), " 60@2.50", "from 2.25 it is still to come");
        is(from(lone(n4(3, 60, 1), "\"groove\":-100,", 50, 16, 16), 8, 3), " 60@3.00", "and from the very place it is written at it is played at once");
        is(from(lone(n4(4, 60, 1, -40), "", 50, 16, 16), 8, 3.75), "", "a note's own offset, early");
        std::string roll = n4(15, 60, 1, 40);
        roll.insert(roll.size() - 1, ",\"r\":4");
        is(from(lone(roll, "", 50, 16, 32), 8, 16), " 60@16.15", "a roll that runs over the bar's end: its last stroke is heard from the next bar");
        // (and loose with the time: from any place, only what the song without the jump has there)
        std::string all;
        for (int s = 0; s < 32; ++s) all += (s ? "," : "") + n4(s, 40 + s, 1, s % 3 * 20 - 20);
        const std::string loose = lone(all, "\"human\":100,\"groove\":-60,", 50, 16, 32);
        Rig whole(loose);
        for (double p = 0; p < 24; p += 64 / (0.125 * SR)) { whole.e().setHostClock(true, 120, p); whole.run(64, { 64 }); }
        int wrong = 0, places = 0;
        for (double place = 6.125; place < 20; place += 0.375) {
            if (std::fabs(place - std::round(place)) < 1e-9) continue;
            std::string want;
            for (const Ev& x : whole.only(0x90)) { const double p = double(x.at) / (0.125 * SR); if (p >= place - 1e-6 && p < place + 1.45) want += " " + std::to_string(x.b1); }
            std::string got = from(loose, 2, place), keys;
            for (size_t i = got.find(' '); i != std::string::npos; i = got.find(' ', i + 1)) { const size_t z = got.find('@', i); if (std::stod(got.substr(z + 1)) < place + 1.45) keys += got.substr(i, z - i); }
            ++places; wrong += keys != want;
            if (keys != want) std::printf("     from %g:%s, not%s\n", place, keys.c_str(), want.c_str());
        }
        check(wrong == 0, "a loose track from " + std::to_string(places) + " places between the steps: the notes the song has from there (" + std::to_string(wrong) + " wrong)");
    }
    // ---------------------------------------------------------------- a render that ends where the song does has none of the next pass
    for (const int end : { 0, 16 }) {
        Rig r(lone(n4(0, 60, 1, -20) + "," + n4(8, 62, 1), "", 50, 16, 16));
        Command c { Command::Play };
        c.a = end;
        r.st.command(c);
        r.run(long(2 * SR), { 128 });
        std::string s;
        for (const Ev& x : r.only(0x90)) { char b[40]; std::snprintf(b, sizeof b, " %d@%.1f", x.b1, double(x.at) / (0.125 * SR)); s += b; }
        check(s == (end ? " 60@0.0 62@8.0" : " 60@0.0 62@8.0 60@15.8"), std::string(end ? "PLAY to sixteenth 16: the early first note is the first pass's alone:" : "PLAY on and on: the next pass's early note sounds before the bar:") + s);
    }
    // ---------------------------------------------------------------- however far the swing, no note ends before it starts
    {
        bool ends = true, any = true;
        // fcceae298: outside the writable range the document is rejected.
        Studio invalid;
        invalid.prepare(SR, 128);
        for (double swing : { 0.0, 100.0 })
            check(!invalid.setSong(lone(n4(0, 60, 1), "", swing, 16, 16)), "out-of-range swing refused");
        for (const double swing : { 50.0, 60.0, 66.0, 75.0 }) for (const int div : { 8, 16 }) for (const std::string& curve : { std::string(), RIT }) for (const double len : { 1.0, 0.01 }) {
            std::string all;
            for (int s = 0; s < 16; ++s) all += (s ? "," : "") + n4(s, 48 + s, len);
            const auto h = heard(lone(all, "", swing, div, 16, 120, curve), 14, { 64, 1000 });
            any = any && h.size() > 40;
            for (size_t i = 0; i < h.size(); ++i) any = any && h[i].key == 48 + int(i % 16); // (not one is left out)
            for (const Heard& x : h) if (x.on < 50) ends = ends && x.off > x.on;
        }
        check(any && ends, "at every swing, on a curve or off it");
    }
    // ---------------------------------------------------------------- strokes of one key, a start and an end in one block
    for (const char* mode : { "\"mode\":0,", "\"mode\":1," }) {
        std::string strokes;
        for (int s = 0; s < 32; s += 2) strokes += (s ? "," : "") + n4(s, 60, 1.1) + "," + n4(s + 1, 60, s == 30 ? 0.5 : 1.1);
        Rig r(lone(strokes, std::string("\"div\":2,") + mode, 50, 16, 32));
        r.play();
        r.run(long(3.99 * 0.5 * SR), { 1024 });
        bool turns = true; // (down, up, down, up: and up only as it goes down again, but for the last)
        size_t k = 0; long up = -1;
        for (const Ev& x : r.got) if ((x.b0 & 0xE0) == 0x80) { const bool down = (x.b0 & 0xF0) == 0x90; turns = turns && down == (k % 2 == 0) && (!down || k == 0 || x.at == up); if (!down) up = x.at; ++k; }
        check(k == 64 && turns, std::string("a key struck over leaves on MIDI as one stroke after another, ") + (mode[7] == '0' ? "POLY" : "MONO") + " (" + std::to_string(k) + ")");
    }
    // ---------------------------------------------------------------- a note played with the swing is written on the step it plays
    {
        const auto taken = [&](double swing, int div, const std::string& more, double at, double off, int quant) {
            Rig r(lone("", more, swing, div, 16));
            r.st.setTransport(0, 1, 0, quant);
            r.st.command({ Command::Play });
            MidiEvent down, up;
            down.status = 0x90; down.d1 = 60; down.d2 = 100; up.status = 0x80; up.d1 = 60; up.d2 = 64;
            const long a = long(at * 0.125 * SR), b = long(off * 0.125 * SR);
            for (long f = 0; f < b + 512; f += 256) {
                std::vector<MidiEvent> m;
                if (a >= f && a < f + 256) { down.offset = int(a - f); m.push_back(down); }
                if (b >= f && b < f + 256) { up.offset = int(b - f); m.push_back(up); }
                r.e().process(r.L.data(), r.R.data(), nullptr, 256, m.data(), int(m.size()));
            }
            RecordEvent e, on, end;
            while (r.e().popRecord(e)) if (e.dim < 0 && e.prog < 0) (e.on ? on : end) = e;
            return std::array<int, 3> { on.s, on.o, end.l };
        };
        const auto is = [&](std::array<int, 3> got, std::array<int, 3> want, const std::string& what) { check(got == want, what + " (step " + std::to_string(got[0]) + ", off by " + std::to_string(got[1]) + ", " + std::to_string(got[2]) + " long)"); };
        is(taken(66, 8, "", 2.64, 4, 100), { 2, 0, 2 }, "on the late eighth: step 2, and it lasts to the beat");
        is(taken(66, 8, "", 2.64, 4, 0), { 2, 0, 2 }, "so it is with nothing pulled to the grid");
        is(taken(75, 16, "", 5.5, 6, 100), { 5, 0, 1 }, "on the late sixteenth");
        is(taken(50, 16, "\"shuffle\":60,", 3.3, 4, 0), { 3, 0, 1 }, "with a track's shuffle");
        is(taken(50, 16, "\"groove\":40,", 4.2, 6.2, 0), { 4, 0, 2 }, "and on a track that plays late");
        is(taken(50, 16, "", 4.25, 6.25, 0), { 4, 25, 2 }, "with no swing, as it was played");
        // (step 1 and a third: written so it would be a triplet's, which is played straight)
        const auto third = taken(66, 8, "", 1.33 * 1.32, 4, 0);
        const auto again = heard(lone(n4(third[0], 60, 1, third[1]), "", 66, 8, 16), 3, { 128 });
        check(again.size() == 1 && std::fabs(again[0].on - 1.33 * 1.32) < 0.02, "one that falls on a third is played back where it was played (" + (again.empty() ? "?" : say(again[0].on)) + ")");
    }
    // ---------------------------------------------------------------- two points at one bar are a step, in their order
    {
        bool ok = true;
        const Song s = songFromJson(Json::parse(song("\"tempo\":[{\"bar\":3,\"bpm\":90,\"to\":\"LINE\"},{\"bar\":1,\"bpm\":140,\"to\":\"LINE\"},{\"bar\":2,\"bpm\":120,\"to\":\"LINE\"},{\"bar\":2,\"bpm\":20,\"to\":\"LINE\"}],"), &ok));
        check(ok && s.tempo.size() == 4 && s.tempo[1].second == 120 && s.tempo[2].second == 20, "a step in the tempo keeps its order");
    }
    // ---------------------------------------------------------------- a twelve-string's two courses are one guitar
    {
        Patch p;
        for (auto& o : p.ops) o.type = OP_OFF;
        p.ops[0].type = p.ops[1].type = OP_GUITAR; p.ops[1].wave = p.ops[0].wave;
        check(soloPlucked(p) == 0, "two courses of one guitar are its strings");
        p.ops[1].wave = p.ops[0].wave + 1;
        check(soloPlucked(p) == -1, "two different guitars are not");
        for (auto& o : p.ops) { o.type = OP_GUITAR; o.wave = p.ops[0].wave; }
        check(soloPlucked(p) == -1, "nor a stack of guitars");
    }
    // ---------------------------------------------------------------- the notes: on the integral, whatever the blocks
    const long pass = std::lround(secondsTo(64) * SR);
    Rig a(song(RIT));
    a.e().clockOutMask = 1;
    a.play();
    a.run(pass * 2 + 5000, { 128 });
    {
        const auto on = a.only(0x90);
        double worst = 0;
        bool order = on.size() >= 128;
        for (size_t k = 0; k < 64 && order; ++k) {
            const double p = double(k) + (k % 2 ? 0.16 : 0);
            order = on[k].b1 == 48 + int(k % 16);
            worst = std::max(worst, std::fabs(double(on[k].at) - std::ceil(secondsTo(p) * SR * (double(pass) / (secondsTo(64) * SR)) - 1e-5)));
        }
        check(order && worst == 0, "64 swung notes under LINE, LATE, EARLY, HOLD and a swell, each on the sample its integral says (off by at most " + say(worst) + ")");
        std::vector<Ev> first, second;
        for (const auto& x : a.got) if ((x.b0 & 0xF0) == 0x90) { if (x.at < pass) first.push_back(x); else if (x.at < 2 * pass) second.push_back({ x.at - pass, x.b0, x.b1, x.b2 }); }
        check(first.size() == 64 && first == second, "the second pass of the song is the first, sample for sample, " + std::to_string(pass) + " on");
        long ticks = 0; for (const auto& x : a.got) if (x.b0 == 0xF8 && x.at < pass) ++ticks;
        check(ticks == 64 * 6, "the MIDI clock: 24 ticks a beat all the way (" + std::to_string(ticks) + ")");
    }
    for (const auto& sizes : std::vector<std::vector<int>> { { 1 }, { 64 }, { 1024 }, { 37, 512, 1, 200, 999 } }) {
        Rig b(song(RIT));
        b.e().clockOutMask = 1;
        b.play();
        b.run(pass * 2 + 5000, sizes);
        const auto x = sorted(a.got), y = sorted(b.got);
        size_t k = 0;
        while (k < x.size() && k < y.size() && x[k] == y[k]) ++k;
        check(x == y, "blocks of " + std::to_string(sizes[0]) + (sizes.size() > 1 ? ", 512, 1 .." : "") + ": every note, end and clock tick on the same sample as in 128s"
              + (x == y ? "" : " (" + std::to_string(x.size()) + ", " + std::to_string(y.size()) + "; first at " + (k < x.size() ? std::to_string(x[k].at) : "end") + ", " + (k < y.size() ? std::to_string(y[k].at) : "end") + ")"));
    }
    for (int bar = 1; bar < 4; ++bar) {
        Rig b(song(RIT));
        b.play(bar);
        b.run(pass, { 100 });
        const auto on = a.only(0x90), from = b.only(0x90);
        const long t0 = on[size_t(bar) * 16].at;
        bool same = from.size() >= 60;
        for (size_t k = 0; k < std::min<size_t>(from.size(), 60) && same; ++k) same = from[k].at == on[size_t(bar) * 16 + k].at - t0 && from[k].b1 == on[size_t(bar) * 16 + k].b1;
        check(same, "PLAY from bar " + std::to_string(bar + 1) + ": the song as playing up to it has it, sample for sample, and round its end");
    }
    // ---------------------------------------------------------------- the tempo said, a stop, a scene looping
    {
        Rig b(song("\"tempo\":[{\"bar\":0,\"bpm\":60,\"to\":\"LINE\"},{\"bar\":2,\"bpm\":180,\"to\":\"HOLD\"}],"));
        b.play();
        double was = 0, jump = 0;
        bool up = true;
        for (int k = 0; k < 900; ++k) { b.run(256, { 256 }); const double t = b.e().status().bpm; if (k) { up = up && t >= was - 1e-9; jump = std::max(jump, t - was); } was = t; }
        check(up && jump < 0.6 && std::fabs(was - 180) < 1e-3, "the tempo in the status rises along the curve, no step over " + say(jump) + " BPM a block");
        b.st.command({ Command::Stop });
        b.run(256, { 256 });
        const double after = b.e().status().bpm;
        b.run(long(SR * 2.2), { 256 });
        check(after > 179 && b.e().status().bpm == 120, "stopped, it glides to the song's own");
        Rig c(song("\"swell\":-35,"));
        c.st.setTransport(0, 0, 0, -1);
        c.st.command({ Command::Play });
        c.run(long(SR * 6), { 256 });
        const auto on = c.only(0x90);
        bool bars = on.size() >= 48, bent = false;
        for (size_t k = 16; k < 48 && bars; k += 16) bars = on[k].at == long(SR * 2) * long(k / 16);
        if (bars) bent = on[8].at > 48000 + 2000 && on[8].at < 48000 * 1.5;
        check(bars && bent, "a scene looping with a swell: its bars two seconds each at 120, the middle of them late");
    }
    // ---------------------------------------------------------------- the breaths of a score's players
    {
        TempoMap m;
        m.makeSteady(0, 256);
        m.breathe({ { 32, .34 }, { 64, .55 }, { 65, .34 }, { 65, .34 }, { 67, 1.1 }, { 256, 3 } });
        double back = 0, least = 9;
        for (double p = -30; p < 600; p += 0.113) { back = std::max(back, std::fabs(m.place(m.at(p)) - p)); least = std::min(least, m.at(p + .01) - m.at(p)); }
        check(back < 1e-9 && least > .02, "time never turns back, however near the breaths, and the place at a place's time is the place (" + say(back) + ", " + say(least) + ")");
        check(std::fabs(m.at(32) - 32.34 * 15) < 1e-9 && std::fabs(m.at(48) - 48 * 15) < 1e-9, "all are late together at a breath, and on time again after it");
        check(std::fabs(m.at(256) - 259 * 15) < 1e-9 && std::fabs(m.at(300) - m.at(256) - m.at(44)) < 1e-9, "the last breath makes the song longer, and each pass begins as the first");
    }
    { // what is written at one place is one stroke, decided by its first note: a chord under a slur
        Performer p;
        const auto at = [](double place, uint8_t join) { Throw d { 12345, .4f, 8, place }; d.join = join; return d; };
        (void)p.press(0, 48000, 1, 0, 69, .7f, false, false, at(0, JOIN_ANY));
        const Gesture one = p.press(24000, 48000, 1, 1, 71, .7f, true, false, at(4, JOIN_SLUR));
        const unsigned strokes = p.count;
        const Gesture two = p.press(24000, 48000, 1, 2, 76, .7f, true, false, at(4, JOIN_SLUR));
        check(p.count == strokes && two.connection == one.connection && two.connection > 0 && two.stroke == one.stroke && two.hit.carry == one.hit.carry, "a chord under a slur is one step of the bow");
    }
    // a tune with a phrase every bar and a half, a kit and a recording beside it, all leaving on MIDI
    const auto scored = [&](int amount, const std::string& phrases, double len = 1, int human = 0, const std::string& more = "") {
        std::string notes, hits;
        for (int s = 0; s < 64; ++s) { notes += (s ? "," : "") + n4(s, 40 + s % 40, len); if (s % 2 == 0) hits += (s ? "," : "") + n4(s, 36, 1); }
        return "{\"v\":5,\"name\":\"C\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80," + more + "\"play\":{\"amount\":" + std::to_string(amount) + ",\"phrases\":[" + phrases + "],\"tune\":[[0,0]]},\"tracks\":["
               "{\"name\":\"LEAD\",\"level\":100,\"human\":" + std::to_string(human) + ",\"midiPort\":1,\"midiOutCh\":1,\"patch\":" + tone + ",\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[" + notes + "]}]},"
               "{\"name\":\"KIT\",\"mode\":3,\"level\":100,\"midiPort\":1,\"midiOutCh\":10,\"kit\":[{\"note\":36}],\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[" + hits + "]}]}],"
               "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0,0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],"
               "\"buses\":[],\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"comp\":0,\"dither\":0}}";
    };
    {
        const std::string arches = "0,10,24,30,48,60,64,64";
        Rig r(scored(50, arches));
        r.e().clockOutMask = 1;
        r.play();
        const long whole = std::lround(65.5 * 0.125 * SR);
        r.run(whole * 2 - 64, { 128 });
        std::vector<Ev> tune, kit, ticks;
        for (const Ev& x : r.got) { if (x.b0 == 0xF8) ticks.push_back(x); else if ((x.b0 & 0xF0) == 0x90) ((x.b0 & 15) == 0 ? tune : kit).push_back(x); }
        long apart = 0, off = 0;
        for (size_t k = 0; k < kit.size() && 2 * k < tune.size(); ++k) apart = std::max(apart, std::labs(kit[k].at - tune[2 * k].at));
        for (size_t k = 0; k < tune.size() && 6 * k < ticks.size(); ++k) off = std::max(off, std::labs(ticks[6 * k].at - tune[k].at));
        check(tune.size() == 128 && kit.size() == 64 && apart == 0, "the drums breathe with the tune (at most " + std::to_string(apart) + " samples apart)");
        check(ticks.size() >= 768 && off <= 1, "and so does the MIDI clock (" + std::to_string(off) + ")");
        check(tune.size() == 128 && std::fabs(double(tune[24].at) - 24.34 * 0.125 * SR) < 2, "a phrase begins a third of a sixteenth late");
        bool same = tune.size() == 128;
        for (size_t k = 0; same && k < 64; ++k) same = tune[k + 64].at == tune[k].at + whole && tune[k + 64].b2 == tune[k].b2;
        check(same, "the second time round is played as the first, its phrases, its weight and its time");
    }
    {
        bool ends = true, any = true;
        for (const std::string& near : { std::string("0,0,2,2,4,4,6,6,32,40,64,64"), std::string("0,0,5,5,5,5,5.5,5.5,6,6,6,6,64,64") }) for (const double len : { 0.04, 1.0 }) {
            const auto h = heard(scored(100, near, len, 60), 15, { 64, 1000 });
            any = any && h.size() >= 60;
            for (const Heard& x : h) if (x.on < 58) ends = ends && x.off > x.on;
        }
        check(any && ends, "short phrases, and two that begin at one place: still no note ends before it starts");
        Rig a(scored(0, "0,10,24,30,48,60,64,64")), b(scored(0, "")); // (AMOUNT 0: nobody waits)
        for (Rig* r : { &a, &b }) { r->play(); r->run(SR * 9, { 128 }); }
        check(a.got == b.got && a.out == b.out, "at SCORE PLAYER 0 nobody waits");
        Rig h(scored(50, "0,10,24,30,48,60,64,64")); // (a host leads: its time is the one time)
        std::vector<Ev> on;
        for (int k = 0; k < 400; ++k) { h.e().setHostClock(true, 120, double(k) * 256 / (0.125 * SR)); h.run(256, { 256 }); }
        on = h.only(0x90);
        bool with = on.size() > 20;
        for (const Ev& x : on) with = with && std::fabs(std::remainder(double(x.at), 0.125 * SR)) < 2;
        check(with, "under a host's clock the notes keep the host's time");
    }
    // ---------------------------------------------------------------- a slowing inside a bar, as a score's reader writes it
    {
        const auto h = heard(lone(n4(0, 60, 1) + "," + n4(8, 62, 1) + "," + n4(12, 64, 1) + "," + n4(15, 65, 1), "", 50, 16, 16, 120, "\"tempo\":[{\"bar\":0,\"bpm\":120},{\"bar\":0.5,\"bpm\":60},{\"bar\":0.75,\"bpm\":30}],"), 14, { 128 });
        check(h.size() >= 4 && near(h[1].on, 8) && near(h[2].on, 16) && near(h[3].on, 28), "points inside a bar are where they are written, with no road said");
    }
    // ---------------------------------------------------------------- an older song, and a host
    {
        bool ok = false;
        check(!songFromJson(Json::parse(song("\"tempo\":[{\"bar\":1,\"bpm\":90}],"), &ok)).curve.on(), "an older map's points: the clock it always had");
        const Song s = songFromJson(Json::parse(song("\"tempo\":[],\"swell\":0,"), &ok));
        check(!s.curve.on() && !s.lilt.on(), "no points and no swell: the steady clock");
        auto hosted = [](const std::string& tempo) {
            auto held = std::make_unique<Rig>(song(tempo));
            Rig& b = *held;
            for (int k = 0; k < 900; ++k) { b.e().setHostClock(true, 97, double(k) * 256 * 97 / (15 * SR)); b.run(256, { 256 }); }
            return held;
        };
        const auto h = hosted(RIT), plain = hosted("");
        check(!h->got.empty() && h->out == plain->out && h->got == plain->got, "a host's tempo wins: the song with a curve is the song without, bit for bit");
        Rig back(song(RIT)); // the host lets go: the curve again
        for (int k = 0; k < 100; ++k) { back.e().setHostClock(true, 97, double(k) * 256 * 97 / (15 * SR)); back.run(256, { 256 }); }
        back.e().clearHostClock();
        back.run(4096, { 256 });
        check(std::fabs(back.e().status().bpm - 97) > 2, "the host gone, the curve leads");
    }
    // ---------------------------------------------------------------- clips
    {
        constexpr long N = 44100 * 3;
        std::vector<float> take(size_t(N) * 2);
        for (long i = 0; i < N; ++i) take[size_t(i) * 2] = take[size_t(i) * 2 + 1] = float(12000 / 32768.0 * std::sin(2 * M_PI * 441 * double(i) / 44100));
        auto played = [&](const std::string& tempo, const std::string& more, const std::vector<int>& sizes, int bar = 0) {
            Rig b(song(tempo, "[]", 120, 0), 44100);
            const int id = b.st.addTake(makeTake(take.data(), size_t(N), 2, 44100), "T");
            check(b.st.setSong(song(tempo, "[{\"media\":" + std::to_string(id) + ",\"at\":16" + more + "}]", 120, 0)), "a clip");
            b.play(bar);
            b.run(44100 * 6, sizes);
            return b.out;
        };
        const std::string C = "\"tempo\":[{\"bar\":0,\"bpm\":150,\"to\":\"HOLD\"},{\"bar\":1,\"bpm\":120,\"to\":\"LINE\"},{\"bar\":2,\"bpm\":70,\"to\":\"HOLD\"}],";
        auto starts = [](const std::vector<float>& x) { size_t i = 0; while (i < x.size() && std::fabs(x[i]) < 1e-7f) ++i; return long(i); };
        auto zeros = [](const std::vector<float>& x, long from, long to) { long z = 0; for (long i = from; i < to; ++i) if (x[size_t(i)] < 0 && x[size_t(i) + 1] >= 0) ++z; return z; };
        const auto free = played(C, ",\"lock\":0", { 128 }), still = played("", ",\"lock\":0", { 128 });
        const long f0 = starts(free), s0 = starts(still), bar1 = long(1.6 * 44100);
        double apart = 0;
        for (long i = 0; i < N - 10; ++i) apart = std::max(apart, double(std::fabs(free[size_t(f0 + i)] - still[size_t(s0 + i)])));
        check(std::labs((f0 - bar1) - (s0 - 88200)) <= 1 && apart < 1e-6, "a free clip starts where the curve has its bar (" + std::to_string(f0) + ") and plays its own frames (within " + say(apart) + ")");
        const auto lock = played(C, ",\"lock\":1,\"bpm\":120", { 128 });
        const double secs = 1.0; // (a second into the stretch, the tone still 441 Hz)
        const long z = zeros(lock, bar1 + 22050, bar1 + 22050 + long(secs * 44100));
        long end = long(lock.size()) - 1;
        while (end > 0 && std::fabs(lock[size_t(end)]) < 1e-4f) --end;
        // its three seconds are 24 sixteenths: a bar down the line, then a half at 70
        const double want = 1.6 + 15.0 * 16 / 50 * std::log(120.0 / 70) + 8 * 15 / 70.0;
        check(std::labs(z - 441) <= 3 && std::fabs(double(end) / 44100 - want) < 0.05, "a locked clip bends with the song: its pitch kept (" + std::to_string(z) + " Hz), its end at " + say(double(end) / 44100) + " s of " + say(want));
        double click = 0;
        for (long i = bar1 + 100; i < end - 3000; ++i) click = std::max(click, double(std::fabs(lock[size_t(i)] - lock[size_t(i) - 1])));
        double plain = 0;
        for (long i = s0 + 100; i < s0 + N - 100; ++i) plain = std::max(plain, double(std::fabs(still[size_t(i)] - still[size_t(i) - 1])));
        check(click < plain * 1.35, "and no step between its grains (" + say(click) + " against the tone's own " + say(plain) + ")");
        const auto other = played(C, ",\"lock\":1,\"bpm\":120", { 37, 512, 1, 200, 999 });
        double off = 0;
        for (size_t i = 0; i < lock.size(); ++i) off = std::max(off, double(std::fabs(lock[i] - other[i])));
        check(off < 2e-3, "the same in other blocks (within " + say(off) + ")");
        const std::string H = "\"tempo\":[{\"bar\":0,\"bpm\":150,\"to\":\"HOLD\"},{\"bar\":1,\"bpm\":120,\"to\":\"HOLD\"},{\"bar\":3,\"bpm\":70,\"to\":\"HOLD\"}],";
        const auto own = played(H, ",\"lock\":1,\"bpm\":120", { 128 });
        const long o0 = starts(own);
        double d = 0;
        for (long i = 0; i < N - 10; ++i) d = std::max(d, double(std::fabs(own[size_t(o0 + i)] - still[size_t(s0 + i)])));
        check(d < 1e-6, "a locked clip where the tempo holds its own: read as it is (within " + say(d) + ")");
    }
    // ---------------------------------------------------------------- a take made under a curve
    {
        Rig b(song(RIT, "[]", 120, 0), 44100);
        b.feed = true;
        check(b.st.recordAudio(1, 1, 3, 1), "armed: in at bar 2, out at bar 4, a bar counted in");
        for (int k = 0; k < 1100; ++k) { b.run(300, { 300 }); b.st.idle(); }
        const Json& cl = b.st.song()["tracks"][size_t(1)]["clips"];
        check(cl.size() == 1 && cl[size_t(0)]["lock"].integer(1) == 0 && cl[size_t(0)]["at"].num(0) == 16, "the take is kept free, at its bar");
        const Media* m = cl.size() == 1 ? b.st.media().find(cl[size_t(0)]["media"].integer(0)) : nullptr;
        const double in = secondsTo(16), len = secondsTo(48) - in;
        check(m != nullptr && std::labs(m->frames() - std::lround(len * 44100)) <= 1, "as long as its two bars bend to (" + std::to_string(m ? m->frames() : -1) + " frames)");
        bool same = m != nullptr;
        const long at = long(std::ceil(in * 44100 - 0.5));
        long lag = 99;
        for (long q = -2; q <= 2 && m != nullptr; ++q) { bool all = true; for (long i = 0; i < 2000 && all; ++i) all = std::fabs(m->take->at(i, 0) - Rig::sound(at + q + i)) < 1e-6; if (all) lag = q; }
        check(same && lag != 99, "its first frame the one played on the bar's own sample");
    }
    // ---------------------------------------------------------------- nothing is allocated as it plays
    {
        Rig b(song(RIT));
        b.play();
        b.got.reserve(1 << 16);
        b.run(4800, { 128 });
        size_t count = 0;
        for (int k = 0; k < 2000; ++k) { s88test::ScopedNoAlloc guard; b.e().process(b.L.data(), b.R.data(), nullptr, 128); count += size_t(guard.allocCount()); }
        check(count == 0, "no memory asked for in 2000 blocks of a curve (" + std::to_string(count) + ")");
    }
    std::printf("%s\n", failures ? "FAILED" : "all passed");
    return failures ? 1 : 0;
}
