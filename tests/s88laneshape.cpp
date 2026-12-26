// Lane shapes (docs/STELLATE88.md, "Lane shapes"; roadmap 14.1): a lane moves between its steps as STEP (a level per
// step), GLIDE, CURVE, RISE or FALL, by its INTENSITY. A lane on CUTOFF is shaped, the song played, and the lane's value
// read each control block (16 samples) against the shape's curve at the step's place in time. Checks too: a song without
// a shape plays its lanes as STEP; GLIDE holds the step's level until its slide and lands on the next; CURVE passes
// through each step's level; RISE starts low and climbs; FALL starts on the level and falls away; a -1 holds the level
// held (not where the shape took it); a STEP lane renders sample for sample as a lane with no shape.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int BLOCK = 16; // a control block: the lane's value read after each is its value at the block's start

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    Engine& e() { return studio.engine(); }
    void run(int blocks) { for (int b = 0; b < blocks; ++b) { e().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); } }
};

const int VALS[16] = { 20, 100, 40, 120, 0, 64, -1, 90, 10, 127, 50, 50, 80, -1, -1, 30 };

std::string song(const std::string& shapeKeys) {
    std::string v;
    for (int i = 0; i < 16; ++i) v += (i ? "," : "") + std::to_string(VALS[i]);
    std::string notes;
    for (int s = 0; s < 16; s += 4) notes += std::string(notes.empty() ? "" : ",") + "{\"s\":" + std::to_string(s) + ",\"n\":48,\"l\":4,\"v\":100}";
    return "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"BASS\",\"mode\":0,\"level\":100,\"pan\":0,"
           "\"patch\":{\"name\":\"SAW\",\"algo\":11,\"filter\":1,\"cut\":60,\"res\":20,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":80,\"r\":40}}]},"
           "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "],\"lanes\":[{\"dst\":\"CUTOFF\",\"vals\":[" + v + "]" + shapeKeys + "}]}]}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}

// the level a step holds (a -1 holds the one before it, round the pattern)
float held(int s) {
    for (int i = 0; i < 16; ++i) { const int v = VALS[((s - i) % 16 + 16) % 16]; if (v >= 0) return float(v); }
    return -1;
}

struct Read { double pos; float v; };
// the song played for `bars`; the lane's value after each block whose span stays inside one step, with the block's start
std::vector<Read> play(Rig& rig, const std::string& s, int bars, std::vector<float>* audio = nullptr) {
    rig.studio.setSong(s);
    rig.studio.setTransport(0, 0, 0, 100);
    rig.studio.command({ Command::Stop });
    rig.studio.command({ Command::AllOff });
    rig.run(4);
    rig.studio.command({ Command::Play });
    std::vector<Read> out;
    const int blocks = int(bars * 2 * SR / BLOCK);
    for (int b = 0; b < blocks; ++b) {
        const double p0 = rig.e().transport16();
        rig.run(1);
        const double p1 = rig.e().transport16();
        if (audio) audio->insert(audio->end(), rig.L.begin(), rig.L.end());
        const float v = rig.e().laneOut(0, LD_CUTOFF);
        if (v < 0 || p1 <= p0 || std::floor(p0 + 1e-6) != std::floor(p1 + 1e-6) || p0 < 1) continue; // (a step starts inside: skip)
        out.push_back({ p0, v });
    }
    return out;
}

// the largest gap between what the engine read and the curve; n: how many reads
float worst(const std::vector<Read>& r, int shape, float k, int& n) {
    float w = 0;
    n = 0;
    for (const Read& q : r) {
        const int step = int(std::floor(q.pos + 1e-9));
        const int s = step % 16;
        const float x = float(q.pos - step);
        const float want = laneShaped(shape, k, held(s - 1), held(s), held(s + 1), held(s + 2), x);
        w = std::max(w, std::fabs(want - q.v));
        ++n;
    }
    return w;
}

float at(const std::vector<Read>& r, int step, float x) { // the read nearest (step, x) on the second bar (the blocks a step starts in are not read)
    float best = 1e9, v = -1;
    for (const Read& q : r) { const double d = std::fabs(q.pos - (16 + step + x)); if (d < best) { best = d; v = q.v; } }
    return v;
}
} // namespace

int main() {
    Rig rig;
    // the curves themselves
    check(laneShaped(LS_STEP, 50, 0, 40, 100, 0, 0.7f) == 40, "STEP: the step's level all through it");
    check(laneShaped(LS_GLIDE, 50, 0, 40, 100, 0, 0.3f) == 40 && std::fabs(laneShaped(LS_GLIDE, 50, 0, 40, 100, 0, 0.75f) - 70) < 1e-4f &&
              std::fabs(laneShaped(LS_GLIDE, 50, 0, 40, 100, 0, 1) - 100) < 1e-4f, "GLIDE 50: the level, then a slide over the step's last half into the next");
    check(laneShaped(LS_GLIDE, 0, 0, 40, 100, 0, 0.99f) == 40, "GLIDE 0: no slide (a STEP)");
    check(std::fabs(laneShaped(LS_CURVE, 0, 0, 40, 100, 0, 0.5f) - 70) < 1e-4f, "CURVE 0: a straight line to the next");
    check(std::fabs(laneShaped(LS_CURVE, 100, 0, 40, 100, 0, 0) - 40) < 1e-4f && std::fabs(laneShaped(LS_CURVE, 100, 0, 40, 100, 0, 1) - 100) < 1e-3f, "CURVE 100: through each step's level");
    check(std::fabs(laneShaped(LS_RISE, 100, 0, 80, 0, 0, 0)) < 1e-4f && std::fabs(laneShaped(LS_RISE, 50, 0, 80, 0, 0, 0) - 40) < 1e-4f &&
              std::fabs(laneShaped(LS_RISE, 50, 0, 80, 0, 0, 1) - 80) < 1e-4f, "RISE: from intensity of the way down, up to the level");
    check(laneShaped(LS_FALL, 100, 0, 80, 0, 0, 0) == 80 && std::fabs(laneShaped(LS_FALL, 100, 0, 80, 0, 0, 1)) < 1e-3f &&
              std::fabs(laneShaped(LS_FALL, 25, 0, 80, 0, 0, 1) - 60) < 1e-3f && laneShaped(LS_FALL, 100, 0, 80, 0, 0, 0.2f) < 40, "FALL: the level, then falling fast and slowing, intensity of the way down");

    // the song read: no shape is STEP
    {
        bool ok1 = false, ok2 = false;
        const Song a = songFromJson(Json::parse(song(""), &ok1));
        const Song b = songFromJson(Json::parse(song(",\"shape\":\"FALL\",\"intensity\":80"), &ok2));
        check(a.tracks[0].patterns[0].lanes[0].shape == LS_STEP && a.tracks[0].patterns[0].lanes[0].intensity == 50, "a lane without a shape reads as STEP (intensity 50)");
        check(b.tracks[0].patterns[0].lanes[0].shape == LS_FALL && b.tracks[0].patterns[0].lanes[0].intensity == 80, "a lane's shape and intensity read");
    }

    // each shape played, read each control block
    const struct { const char* name; int shape; int k; } cases[] = {
        { "STEP", LS_STEP, 50 }, { "GLIDE", LS_GLIDE, 40 }, { "GLIDE", LS_GLIDE, 100 }, { "CURVE", LS_CURVE, 0 }, { "CURVE", LS_CURVE, 100 },
        { "RISE", LS_RISE, 70 }, { "FALL", LS_FALL, 60 }, { "FALL", LS_FALL, 100 } };
    for (const auto& c : cases) {
        const std::string keys = c.shape == LS_STEP ? "" : std::string(",\"shape\":\"") + c.name + "\",\"intensity\":" + std::to_string(c.k);
        const auto r = play(rig, song(keys), 2);
        int n = 0;
        const float w = worst(r, c.shape, float(c.k), n);
        char buf[200];
        std::snprintf(buf, sizeof buf, "%s %d: the lane follows its curve each control block (%d reads, worst %.4f)", c.name, c.k, n, w);
        check(n > 4000 && w < 0.02f, buf);
        if (c.shape == LS_GLIDE && c.k == 40) check(at(r, 0, 0.3f) == 20 && at(r, 0, 0.99f) > 95, "GLIDE 40: step 1 holds 20, then slides to step 2's 100");
        if (c.shape == LS_GLIDE && c.k == 40) check(at(r, 6, 0.3f) == 64 && std::fabs(at(r, 5, 0.99f) - 64) < 0.5f, "GLIDE: a -1 holds the level before it (step 6 to 7 stays at 64)");
        if (c.shape == LS_RISE) check(at(r, 1, 0.01f) < 35 && at(r, 1, 0.98f) > 98, "RISE 70: step 2 starts near 30, climbs to 100");
        if (c.shape == LS_FALL && c.k == 100) check(at(r, 3, 0.01f) > 110 && at(r, 3, 0.98f) < 5, "FALL 100: step 4 hits 120 and falls away");
        if (c.shape == LS_FALL && c.k == 100) check(std::fabs(at(r, 14, 0.5f) - at(r, 12, 0.5f)) < 0.5f, "FALL: a -1 step falls from the level held, not from where the fall took it");
    }

    // STEP is bit for bit as a lane with no shape (the format's default)
    {
        std::vector<float> a, b;
        { Rig r1; play(r1, song(""), 2, &a); }
        { Rig r2; play(r2, song(",\"shape\":\"STEP\",\"intensity\":90"), 2, &b); }
        check(a.size() == b.size() && a == b, "a STEP lane renders sample for sample as a lane with no shape");
        std::vector<float> c;
        { Rig r3; play(r3, song(",\"shape\":\"GLIDE\",\"intensity\":100"), 2, &c); }
        double d = 0;
        for (size_t i = 0; i < std::min(a.size(), c.size()); ++i) d += std::fabs(double(a[i]) - c[i]);
        check(d > 1, "a GLIDE lane sounds different from a STEP lane");
    }
    { // a stroke is struck with its own step's setting, though its player comes in a little early (HUMAN)
        std::string notes, v;
        for (int s = 0; s < 16; ++s) {
            notes += (s ? "," : "") + ("{\"s\":" + std::to_string(s)) + ",\"n\":64,\"l\":1,\"v\":90}";
            v += (s ? "," : "") + std::string(s % 2 ? "8" : "64");
        }
        std::vector<float> x;
        Rig r;
        play(r, "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,\"tracks\":[{\"name\":\"GTR\",\"mode\":0,\"level\":100,\"pan\":0,\"human\":18,"
            "\"patch\":{\"name\":\"G\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"GUITAR\",\"wave\":0,\"damp\":50,\"level\":100,\"env\":{\"a\":0,\"d\":3000,\"s\":100,\"r\":30}}]},"
            "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "],\"lanes\":[{\"dst\":\"OP A DAMP\",\"vals\":[" + v + "]}]}]}],"
            "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}", 4, &x);
        double open = 1e9, choked = 0; // (what is left of a stroke when half its step is over)
        for (int k = 1; k < 63; ++k) {
            double e = 0;
            for (int i = k * 6000 + 3000; i < k * 6000 + 5200; ++i) e += double(x[size_t(i)]) * x[size_t(i)];
            if (k % 2) choked = std::max(choked, e); else open = std::min(open, e);
        }
        check(open > 1.3 * choked && choked > 0, "each choked stroke is the dull one, early or late (" + std::to_string(open) + ", " + std::to_string(choked) + ")");
    }
    std::printf("%s\n", failures ? "LANE SHAPE TEST FAILED" : "LANE SHAPE TEST PASSED");
    return failures ? 1 : 0;
}
