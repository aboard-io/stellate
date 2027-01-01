// Playback, measured: the wavetable cube (trilinear reading, a morph's path through the
// lattice in time, the live position in the status), ramps smoothed a sample at a time (the zipper on a filter fade),
// one ARP for a track's pattern and live notes, the chord track's key lift, three inserts in series, and the inputs
// the fuzzers once found (tests/fuzz/regressions).
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Mangles.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <cstdlib>
#include <map>
#include <set>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string readFile(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::stringstream s;
    s << f.rdbuf();
    return s.str();
}
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); if (!ok) std::printf("bad json: %s\n", s.c_str()); return j; }

constexpr double SR = 48000;

// eight frames: frame k a sine at harmonic k + 1 (exact in the mips: one harmonic each)
std::vector<std::vector<float>> sineFrames(int n) {
    std::vector<std::vector<float>> fr;
    for (int k = 0; k < n; ++k) {
        std::vector<float> f(256);
        for (int i = 0; i < 256; ++i) f[size_t(i)] = float(std::sin(2 * PI * (k % 30 + 1) * i / 256) * (k < 30 ? 1 : -1));
        fr.push_back(f);
    }
    return fr;
}
float readAt(const WaveSet& s, float x, float y, float z, double phase) {
    const float p[3] = { x, y, z };
    Corners c;
    cornersOf(s, p, c);
    float w = 0;
    for (int q = 0; q < c.n; ++q) w += s.at(c.frame[q], 0, phase) * c.w[q];
    return w;
}

struct Rig {
    Studio studio;
    int block;
    std::vector<float> L, R;
    std::vector<std::vector<float>> tr = std::vector<std::vector<float>>(size_t(2 * numTracks));
    float* outs[2 * numTracks];
    explicit Rig(int blk = 256) : block(blk), L(size_t(blk)), R(size_t(blk)) {
        studio.prepare(SR, block);
        for (int c = 0; c < 2 * numTracks; ++c) { tr[size_t(c)].assign(size_t(block), 0.f); outs[c] = tr[size_t(c)].data(); }
    }
    Engine& e() { return studio.engine(); }
    void run(int blocks, const MidiEvent* m = nullptr, int nm = 0) {
        for (int b = 0; b < blocks; ++b) { e().process(L.data(), R.data(), outs, block, b == 0 ? m : nullptr, b == 0 ? nm : 0); studio.idle(); }
    }
    Json status() { return parsed(studio.statusJson(false)); }
};

std::string songWith(const std::string& tracks, const std::string& extra = "") {
    return "{\"v\":5,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + tracks + "]" + extra + "}";
}
std::string tableOp(const std::string& fields) {
    return "{\"type\":\"TABLE\",\"level\":100,\"env\":{\"a\":1,\"d\":400,\"s\":100,\"r\":30}" + (fields.empty() ? "" : "," + fields) + "}";
}
std::string trackWith(const std::string& patch, const std::string& more = "") {
    return "{\"name\":\"A\",\"mode\":0,\"level\":100,\"pan\":0,\"patch\":" + patch + more + "}";
}
std::string patchWith(const std::string& ops, const std::string& more = "") {
    // (more first: the first of a repeated key is the one read)
    return "{" + (more.empty() ? "" : more + ",") + "\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[" + ops + "]}";
}
// a song.tables entry of n sine frames (int8 base64 would lose little; numbers keep the test exact)
std::string userSet(const std::string& name, int n, const std::string& dims) {
    std::string s = "{\"name\":\"" + name + "\",\"dims\":" + dims + ",\"frames\":[";
    const auto fr = sineFrames(n);
    for (int k = 0; k < n; ++k) {
        s += k ? ",[" : "[";
        for (int i = 0; i < 256; ++i) { char b[24]; std::snprintf(b, sizeof b, "%s%.5f", i ? "," : "", double(fr[size_t(k)][size_t(i)])); s += b; }
        s += "]";
    }
    return s + "]}";
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR;
    // (no arguments: everything. `rest`: all but the perform sweep. `sweep K N`: the sweep alone, over every Nth kind of
    // sound from the Kth, so ctest runs it in N parts side by side)
    const std::string mode = argc > 1 ? argv[1] : "";
    const bool rest = mode != "sweep", sweep = mode != "rest";
    const int partN = mode == "sweep" && argc > 3 ? std::max(1, std::atoi(argv[3])) : 1, partK = partN > 1 ? std::atoi(argv[2]) % partN : 0;

    // ---------------------------------------------------------------- trilinear reading
    if (rest) {
        const auto fr = sineFrames(8);
        const int d[3] = { 2, 2, 2 };
        const WaveSet s = makeWaveSet("CUBE", "T", fr, d);
        double cornerErr = 0, centreErr = 0, edgeErr = 0;
        for (int i = 0; i < 64; ++i) {
            const double ph = i / 64.0;
            for (int f = 0; f < 8; ++f) {
                float p[3];
                s.latticeOf(f, p);
                cornerErr = std::max(cornerErr, double(std::fabs(readAt(s, p[0], p[1], p[2], ph) - s.at(f, 0, ph))));
            }
            double mean = 0;
            for (int f = 0; f < 8; ++f) mean += s.at(f, 0, ph) / 8;
            centreErr = std::max(centreErr, std::fabs(readAt(s, 0.5f, 0.5f, 0.5f, ph) - mean));
            // halfway along the edge from (0,1,1) to (1,1,1): the two frames' mean
            edgeErr = std::max(edgeErr, double(std::fabs(readAt(s, 0.5f, 1, 1, ph) - (s.at(s.frameAt(0, 1, 1), 0, ph) + s.at(s.frameAt(1, 1, 1), 0, ph)) / 2)));
        }
        std::printf("     2x2x2: corners off by %.2g, the centre off the mean of eight by %.2g, an edge's middle by %.2g\n", cornerErr, centreErr, edgeErr);
        check(cornerErr < 1e-6 && centreErr < 1e-6 && edgeErr < 1e-6, "trilinear: each corner is its frame exactly, the centre the mean of the eight");
        // 4x4x4 against the formula at an arbitrary point
        const int d4[3] = { 4, 4, 4 };
        const WaveSet s4 = makeWaveSet("CUBE4", "T", sineFrames(64), d4);
        const float x = 1.3f, y = 2.75f, z = 0.4f;
        double err = 0;
        for (int i = 0; i < 64; ++i) {
            const double ph = i / 64.0;
            double want = 0;
            for (int c = 0; c < 8; ++c) {
                const int xi = int(x) + (c & 1), yi = int(y) + ((c >> 1) & 1), zi = int(z) + ((c >> 2) & 1);
                const double w = ((c & 1) ? x - 1 : 2 - x) * (((c >> 1) & 1) ? y - 2 : 3 - y) * (((c >> 2) & 1) ? z : 1 - z);
                want += w * s4.at(s4.frameAt(xi, yi, zi), 0, ph);
            }
            err = std::max(err, std::fabs(readAt(s4, x, y, z, ph) - want));
        }
        check(err < 1e-5 && s4.dims[0] == 4 && s4.frames == 64, "trilinear in a 4x4x4 cube matches the formula at (1.3, 2.75, 0.4)");
        const int bad[3] = { 3, 3, 1 };
        const WaveSet sb = makeWaveSet("X", "T", sineFrames(8), bad);
        check(sb.dims[0] == 8 && sb.dims[1] == 1 && sb.dims[2] == 1, "dims that do not multiply to the frames fall back to [frames, 1, 1]");
    }

    // ---------------------------------------------------------------- the ROM's cubes
    if (rest) {
        const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
        auto rom = loadTableRom(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        int cubes = 0;
        bool ok = true;
        for (const auto& s : rom->sets) {
            if (s.dims[1] * s.dims[2] > 1) {
                ++cubes;
                std::printf("     %-14s %dx%dx%d\n", s.name.c_str(), s.dims[0], s.dims[1], s.dims[2]);
            }
            ok = ok && s.dims[0] * s.dims[1] * s.dims[2] == s.frames;
        }
        check(cubes >= 8 && ok, "the ROM has at least eight cubes, every set's dims multiply to its frames");
        long own = 0; // (the ROM's own sets: the ROM cards ride in the same file, section 41, and are not the ROM)
        for (const auto& s : rom->sets) if (s.card.empty()) own += long(s.frames) * long(s.pts) * 2;
        check(own < 1500000, "the ROM's own tables stay under 1.5 MB (" + std::to_string(own) + " bytes)");
    }

    // ---------------------------------------------------------------- a morph's path through the cube, in time
    if (rest) for (int loop = 0; loop < 3; ++loop) {
        Rig rig(240); // 5 ms blocks
        const std::string morph = "\"morph\":{\"on\":1,\"from\":0,\"loop\":" + std::to_string(loop) +
                                  ",\"stages\":[{\"to\":7,\"time\":500},{\"x\":127,\"y\":0,\"z\":0,\"time\":500}]}";
        const std::string s = songWith(trackWith(patchWith(tableOp("\"table\":\"CUBE\"," + morph))), ",\"tables\":[" + userSet("CUBE", 8, "[2,2,2]") + "]");
        rig.studio.setSong(s);
        rig.run(2);
        rig.e().noteOn(0, 57, 100);
        std::map<int, std::vector<double>> at; // ms -> position
        for (int b = 1; b <= 300; ++b) {
            rig.run(1);
            const int ms = b * 5;
            if (ms == 250 || ms == 500 || ms == 750 || ms == 1000 || ms == 1250 || ms == 1450) {
                const Json p = rig.status()["tablePos"][0]; // 0..127
                at[ms] = { p[0].num(-127) / 127, p[1].num(-127) / 127, p[2].num(-127) / 127 };
            }
        }
        auto near = [&](int ms, double x, double y, double z) {
            const auto& p = at[ms];
            return std::fabs(p[0] - x) < 0.03 && std::fabs(p[1] - y) < 0.03 && std::fabs(p[2] - z) < 0.03;
        };
        const char* names[] = { "ONCE", "LOOP", "BACK AND FORTH" };
        std::printf("     %s: 250 ms (%.2f %.2f %.2f), 500 (%.2f %.2f %.2f), 750 (%.2f %.2f %.2f), 1250 (%.2f %.2f %.2f)\n", names[loop],
                    at[250][0], at[250][1], at[250][2], at[500][0], at[500][1], at[500][2], at[750][0], at[750][1], at[750][2], at[1250][0], at[1250][1], at[1250][2]);
        bool ok = near(250, 0.5, 0.5, 0.5) && near(500, 1, 1, 1) && near(750, 1, 0.5, 0.5);
        if (loop == 0) ok = ok && near(1250, 1, 0, 0) && near(1450, 1, 0, 0);
        if (loop == 1) ok = ok && near(1250, 0.5, 0.5, 0.5);
        if (loop == 2) ok = ok && near(1250, 1, 0.5, 0.5) && near(1450, 1, 0.9, 0.9);
        check(ok, std::string("cube morph ") + names[loop] + ": frame 0 to frame 7 (the far corner) in 500 ms, then to the point (1,0,0) in 500, on time");
    }

    // ---------------------------------------------------------------- tablePos: the axes, the routes, no TABLE
    if (rest) {
        Rig rig;
        const std::string a = trackWith(patchWith(tableOp("\"table\":\"CUBE\",\"pos\":127,\"posY\":0,\"posZ\":63.5")));
        const std::string b = trackWith(patchWith("{\"type\":\"OSC\",\"wave\":2}"));
        // a route from the velocity to TABLE Y (destination 21)
        const std::string c = trackWith(patchWith(tableOp("\"table\":\"CUBE\""), "\"mod\":[{\"src\":5,\"dst\":21,\"amt\":100}]"));
        rig.studio.setSong(songWith(a + "," + b + "," + c, ",\"tables\":[" + userSet("CUBE", 8, "[2,2,2]") + "]"));
        rig.run(2);
        Json st = rig.status();
        const Json& p0 = st["tablePos"][0];
        check(std::fabs(p0[0].num() - 127) < 0.1 && p0[1].num() == 0 && std::fabs(p0[2].num() - 63.5) < 0.1 && st["tablePos"][1].isNull(),
              "tablePos: before a note, where pos/posY/posZ put it; null on a track without a TABLE");
        rig.e().noteOn(2, 60, 127);
        rig.run(4);
        st = rig.status();
        const Json& p2 = st["tablePos"][2];
        std::printf("     velocity 127 -> TABLE Y: (%.2f %.2f %.2f)\n", p2[0].num(), p2[1].num(), p2[2].num());
        check(p2[0].num() == 0 && p2[1].num() > 126 && p2[2].num() == 0, "a route to TABLE Y moves the voice along Y (and the status says so)");
        // an old song's TABLE POS route (destination 5) is TABLE X; an 8-frame set is [8, 1, 1]
        Rig r2;
        r2.studio.setSong(songWith(trackWith(patchWith(tableOp("\"table\":\"SAW\""), "\"mod\":[{\"src\":5,\"dst\":5,\"amt\":50}]"))));
        r2.run(1);
        r2.e().noteOn(0, 60, 127);
        r2.run(3);
        const Json q = r2.status()["tablePos"][0];
        check(std::fabs(q[0].num() - 63.5) < 2 && q[1].num() == 0, "TABLE POS (an old song's) moves X, as before");
    }

    // ---------------------------------------------------------------- HOLD LAST loads as LOOP; morph `to` past 7
    if (rest) {
        const Song s = songFromJson(parsed(songWith(trackWith(patchWith(tableOp("\"table\":\"SAW\",\"morph\":{\"on\":1,\"loop\":3,\"stages\":[{\"to\":40}]}"))))));
        check(s.tracks[0].patch.ops[0].morph.loop == 1 && s.tracks[0].patch.ops[0].morph.st[0].to == 40, "morph: HOLD LAST loads as LOOP; a stage may go to frame 40");
    }

    // ---------------------------------------------------------------- the zipper on a 2-bar filter fade
    if (rest) {
        // a sine through the resonant filter, its cutoff ramped 30 -> 90 over 2 bars (4 s) in 512-sample blocks;
        // the zipper: the energy of the fourth difference (a steep high-pass) against a render whose cutoff stands still
        auto render = [&](bool ramp, float cutStatic) {
            Rig rig(512);
            const std::string p = patchWith("{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":30}}",
                                            "\"filter\":1,\"cut\":" + std::to_string(cutStatic) + ",\"res\":110,\"keytrack\":0");
            rig.studio.setSong(songWith(trackWith(p)));
            rig.run(2);
            rig.e().noteOn(0, 45, 100);
            rig.run(40);
            if (ramp) { Command c { Command::Ramp, paramIndex("t1_cutoff"), 4 }; c.x = 90; rig.studio.command(c); }
            std::vector<float> y;
            for (int b = 0; b < int(4 * SR / 512); ++b) { rig.run(1); for (int i = 0; i < 512; ++i) y.push_back(rig.L[size_t(i)]); }
            double z = 0, e = 0;
            for (size_t i = 4; i < y.size(); ++i) { // the 4th difference: a steep high-pass (the 110 Hz tone itself is down by 10^-15)
                const double d4 = double(y[i]) - 4 * double(y[i - 1]) + 6 * double(y[i - 2]) - 4 * double(y[i - 3]) + double(y[i - 4]);
                z += d4 * d4; e += double(y[i]) * y[i];
            }
            return std::make_pair(z / std::max(1e-20, e), rig.e().current()->song.tracks[0].patch.cut);
        };
        const auto r = render(true, 30), lo = render(false, 30), hi = render(false, 90);
        const double ref = std::max(lo.first, hi.first);
        std::printf("     zipper (4th-difference energy / energy): ramp %.3g, still at 30 %.3g, still at 90 %.3g: %.1f dB over the worse still one\n",
                    r.first, lo.first, hi.first, 10 * std::log10(r.first / ref));
        // (1e-11, -110 dB: the floor, where what is left is float rounding and the ramp itself moving)
        check(r.second == 90 && r.first < std::max(ref * 1.6, 1e-11), "a 2-bar cutoff ramp is zipper-free: no more high-passed energy than the filter standing still");
    }

    // ---------------------------------------------------------------- one ARP for the pattern's and the live notes
    if (rest) {
        Rig rig(512);
        const std::string arp = "\"mangles\":[{\"type\":\"ARP\",\"on\":1,\"p\":{\"mode\":0,\"rate\":1,\"oct\":1,\"gate\":50}}]";
        const std::string pat = ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60,\"l\":16,\"v\":100},{\"s\":0,\"n\":64,\"l\":16,\"v\":100},{\"s\":0,\"n\":67,\"l\":16,\"v\":100}],";
        rig.studio.setSong(songWith("{\"name\":\"A\",\"mode\":0,\"level\":100,\"midiCh\":1,\"patch\":" + patchWith("{\"type\":\"OSC\",\"wave\":2}") + pat + arp + "}]} "));
        rig.run(2);
        std::vector<NoteLogEntry> log;
        log.reserve(4096);
        rig.e().noteLog = &log;
        rig.studio.command({ Command::Play });
        const double barBlocks = 2 * SR / 512; // 120 bpm: 2 s a bar
        rig.run(int(barBlocks));                 // a bar of the pattern alone
        MidiEvent on { 0, 0x90, 71, 90 };
        rig.run(1, &on, 1);
        rig.run(int(barBlocks * 2));           // two bars with B held
        MidiEvent off { 0, 0x80, 71, 0 };
        rig.run(1, &off, 1);
        rig.run(int(barBlocks));
        rig.e().noteLog = nullptr;
        std::map<long, std::vector<int>> byTick;
        for (const auto& x : log) if (x.t == 0 && x.pos16 >= 0) byTick[std::lround(x.pos16 * 4)].push_back(x.n);
        bool one = true;
        std::string held, before, after;
        std::vector<int> mid;
        for (const auto& kv : byTick) {
            one = one && kv.second.size() == 1;
            const double p = double(kv.first) / 4;
            if (p >= 20 && p < 44) mid.push_back(kv.second[0]);
            if (p < 16) before += std::to_string(kv.second[0]) + " ";
            if (p >= 20 && p < 28) held += std::to_string(kv.second[0]) + " ";
            if (p >= 52 && p < 60) after += std::to_string(kv.second[0]) + " ";
        }
        std::printf("     ARP UP, pattern C E G: %s| B held: %s| let go: %s\n", before.substr(0, 24).c_str(), held.c_str(), after.c_str());
        bool up = mid.size() >= 16;
        for (size_t i = 0; i + 1 < mid.size() && up; ++i) {
            static const int nx[128] = {};
            (void)nx;
            const int a = mid[i], b = mid[i + 1];
            up = (a == 60 && b == 64) || (a == 64 && b == 67) || (a == 67 && b == 71) || (a == 71 && b == 60);
        }
        const bool has71 = std::count(mid.begin(), mid.end(), 71) >= 4;
        check(one && up && has71 && after.find("71") == std::string::npos && before.find("71") == std::string::npos,
              "ARP: a live note held during a pattern joins its arpeggio (one note a tick, C E G B up), and leaves it when let go");
        rig.studio.command({ Command::Stop });
    }

    // ---------------------------------------------------------------- the key lift
    if (rest) {
        Rig rig(512);
        // track 1: a C every bar through FOLLOW; track 2: a THEME; track 3: PROGRESSION from the song's chord track
        const auto part = [](const std::string& name, const std::string& notes, const std::string& mangle) {
            return "{\"name\":\"" + name + "\",\"mode\":1,\"level\":100,\"follow\":\"OFF\",\"patch\":" + patchWith("{\"type\":\"OSC\",\"wave\":2}") +
                   ",\"patterns\":[{\"len\":16,\"notes\":[" + notes + "],\"mangles\":[" + mangle + "]}]}";
        };
        const auto t1 = part("F", R"({"s":0,"n":60,"l":2,"v":100})", R"({"type":"FOLLOW","on":1,"p":{"how":0}})");
        const auto t2 = part("T", "", R"({"type":"THEME","on":1,"p":{"text":"1...............","note":60,"follow":0}})");
        const auto t3 = part("P", "", R"({"type":"PROGRESSION","on":1,"p":{"text":"SONG","style":0,"low":48}})");
        const std::string liftSong = songWith(t1 + "," + t2 + "," + t3, R"(,"progs":[
            {"id":"p1","chords":[{"deg":"i","q":"MIN","beats":4},{"deg":"iv","q":"MIN","beats":4}]},
            {"id":"p2","chords":[{"deg":"i","q":"MIN","beats":4,"tr":2},{"deg":"iv","q":"MIN","beats":4,"tr":2}]}],
            "scenes":[{"id":"a","pats":[0,0,0],"prog":"p1"},{"id":"b","pats":[0,0,0],"prog":"p2"}],
            "sections":[{"scene":"a","bars":2},{"scene":"b","bars":2}])");
        rig.studio.setSong(liftSong);
        rig.studio.setTransport(1, 0, 0, 100);
        rig.run(2);
        std::vector<NoteLogEntry> log;
        log.reserve(4096);
        rig.e().noteLog = &log;
        rig.studio.command({ Command::Play });
        rig.run(int(4 * 2 * SR / 512) + 4);
        rig.e().noteLog = nullptr;
        rig.studio.command({ Command::Stop });
        int n[3][4];
        for (auto& r : n) for (int& x : r) x = -1;
        if (std::getenv("S88_DEBUG")) for (const auto& x : log) std::printf("     t%d %.3f %d\n", x.t, x.pos16, x.n);
        for (const auto& x : log) if (x.pos16 >= 0 && x.t < 3) { const int bar = int(std::lround(x.pos16) / 16); if (bar < 4 && n[x.t][bar] < 0) n[x.t][bar] = x.n; }
        for (int t = 0; t < 3; ++t) std::printf("     %s: bars 1-4 %d %d | %d %d\n", t == 0 ? "FOLLOW" : t == 1 ? "THEME" : "PROGRESSION", n[t][0], n[t][1], n[t][2], n[t][3]);
        bool ok = true;
        for (int t = 0; t < 3; ++t) ok = ok && n[t][0] >= 0 && n[t][2] == n[t][0] + 2 && n[t][3] == n[t][1] + 2;
        check(ok, "the lift: from bar 3 the chord track is up a tone, and FOLLOW, THEME and PROGRESSION go up with it");
        const Song s = songFromJson(parsed(liftSong));
        check(s.sections.size() == 2 && chordAt(s, s.sections[0].scene, 0).root == 0 && chordAt(s, s.sections[0].scene, 4).root == 5 &&
              chordAt(s, s.sections[1].scene, 0).root == 2 && chordAt(s, s.sections[1].scene, 4).root == 7,
              "the second section plays the lifted sequence");
    }

    // ---------------------------------------------------------------- three inserts in series
    if (rest) {
        // the track dry, then through FUZZLAB > LIMITLAB > FILTERLAB in the engine; the same three run by hand in that order
        // on the dry track must match it, and the other order must not
        const std::string pat = ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":48,\"l\":16,\"v\":100},{\"s\":0,\"n\":55,\"l\":16,\"v\":100}]}]";
        const std::string ins = ",\"inserts\":[{\"type\":\"FUZZLAB\",\"p\":[0,100,10,0],\"steps\":21845,\"mix\":100},"
                                "{\"type\":\"LIMITLAB\",\"p\":[1,100,50,30],\"mix\":100},{\"type\":\"FILTERLAB\",\"p\":[40,60,50,2],\"mix\":100,\"mode\":0}]";
        auto play = [&](const std::string& extra, std::vector<float>& L, std::vector<float>& R) {
            Rig rig(512);
            rig.studio.setSong(songWith("{\"name\":\"A\",\"mode\":0,\"level\":100,\"pan\":0,\"patch\":" + patchWith("{\"type\":\"OSC\",\"wave\":2,\"unison\":1}") + pat + extra + "}",
                                        ",\"buses\":[]"));
            rig.run(2);
            rig.studio.command({ Command::Play });
            for (int b = 0; b < 200; ++b) {
                rig.run(1);
                L.insert(L.end(), rig.tr[0].begin(), rig.tr[0].end());
                R.insert(R.end(), rig.tr[1].begin(), rig.tr[1].end());
            }
            return rig.e().current()->song;
        };
        std::vector<float> dL, dR, wL, wR;
        play("", dL, dR);
        Song s = play(ins, wL, wR);
        auto byHand = [&](std::initializer_list<int> order) {
            std::vector<float> L = dL, R = dR;
            InsertProc p[3];
            for (int k : order) {
                auto& slot = s.tracks[0].inserts[k];
                p[k].prepare(SR, true, true, true);
                p[k].atOnce();
                p[k].provisionPack(slot.type);
                p[k].provisionLib(slot.type);
                p[k].provisionMicro(slot, s);
                p[k].provisionSteps(slot);
            }
            for (int b = -2; b < 0; ++b) { // the two blocks before PLAY: silence, the free clock (the inserts fade in)
                std::vector<float> zl(512, 0.f), zr(512, 0.f);
                Clock clk;
                clk.inc16 = 1 / (SR * 60 / 120 / 4);
                clk.pos16 = 0;
                clk.bpm = 120; clk.sr = SR; clk.running = false;
                for (int k : order) p[k].process(s.tracks[0].inserts[size_t(k)], zl.data(), zr.data(), 512, clk, k == 0 ? hash32(s.seed, 0, 0x1A5u) : hash32(s.seed, 0, 0x1A5u + uint32_t(k)));
            }
            for (int k : order) p[k].restart();
            for (int b = 0; b < 200; ++b) {
                Clock clk;
                clk.inc16 = 1 / (SR * 60 / 120 / 4);
                clk.pos16 = b * 512 * clk.inc16; // the transport starts with the first block recorded
                clk.bpm = 120; clk.sr = SR; clk.running = true;
                for (int k : order) p[k].process(s.tracks[0].inserts[size_t(k)], &L[size_t(b) * 512], &R[size_t(b) * 512], 512, clk, k == 0 ? hash32(s.seed, 0, 0x1A5u) : hash32(s.seed, 0, 0x1A5u + uint32_t(k)));
            }
            double d = 0;
            for (size_t i = 0; i < L.size(); ++i) d = std::max(d, double(std::fabs(L[i] - wL[i]) + std::fabs(R[i] - wR[i])));
            return d;
        };
        const double inOrder = byHand({ 0, 1, 2 }), reversed = byHand({ 2, 1, 0 });
        double dry = 0;
        for (size_t i = 0; i < dL.size(); ++i) dry = std::max(dry, double(std::fabs(dL[i] - wL[i])));
        std::printf("     3 inserts: off the hand-run FUZZLAB>LIMITLAB>FILTERLAB by %.2g, off FILTERLAB>LIMITLAB>FUZZLAB by %.2g, off dry by %.2g\n", inOrder, reversed, dry);
        check(s.tracks[0].inserts.size() == 3 && inOrder < 0.02 && reversed > 0.3 && dry > 1e-2, "three inserts run in series, in their order (drive, dynamics, filter)");
    }

    // ---------------------------------------------------------------- every perform control moves the sound
    // Paul: "In perform a lot of the sliders don't work like cutoff etc." Every kind of sound in the
    // demo songs, on the first track that plays it in its first bar, soloed. (A kind: what makes the sound, and its filters. Every
    // track of every song was 217 of them, nine tenths of them a kind that had been heard already.) Each parameter set low then high by a JUMP ramp;
    // the two renders must differ: by more than 3% of the signal (LEVEL, CUTOFF, RES, DRIVE, ENV, DECAY, AGE, the
    // sends), or in the balance (PAN). PAN is judged against the track's own sound, not the mix's: at the track's out
    // (the strip, where PAN acts) the balance must swing by half the track's level, and on the master it must swing
    // above the mono bass (MIX MONO BASS folds a hard-panned kick to the middle under monoHz, as it is meant to; a
    // kick-heavy kit then barely moves the master's balance by its whole energy, though its hats go left and right)
    if (sweep && !std::getenv("S88_SKIP_SWEEP")) {
        namespace fs = std::filesystem;
        const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav");
        const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
        struct P { const char* k; float lo, hi; };
        const P params[] = { { "level", 20, 100 }, { "cutoff", 25, 125 }, { "res", 0, 110 }, { "drive", 0, 110 }, { "env", 0, 100 },
                             { "decay", 5, 95 }, { "age", 0, 110 }, { "sendA", 0, 100 }, { "sendB", 0, 100 }, { "sendC", 0, 100 }, { "pan", -100, 100 } };
        std::map<std::string, std::pair<int, int>> tally; // param -> (moved, tried)
        std::vector<std::string> stuck;
        std::vector<fs::path> files;
        for (const auto& f : fs::directory_iterator(ui + "/songs")) if (f.path().extension() == ".json" && f.path().filename() != "index.json") files.push_back(f.path());
        std::sort(files.begin(), files.end());
        // (a modelled instrument is a kind by its name, and a WILD sound by its model)
        const auto kindOf = [](const Json& tr) {
            const int mode = tr["mode"].integer(0);
            std::set<std::string> has;
            const auto add = [&](const Json& p) {
                bool any = false;
                for (const auto& o : p["ops"].items()) {
                    const std::string type = o["type"].str("OFF");
                    if (type == "OFF") continue;
                    any = true;
                    has.insert(type == "WILD" ? type + std::to_string(o["wave"].integer(0)) : type);
                }
                if (!any) has.insert(p["name"].str());
                if (mode != 3) has.insert("filters " + std::to_string(p["filter"].integer(0)) + " " + std::to_string(p["filter2"].integer(0)));
            };
            if (mode == 3) for (const auto& p : tr["kit"].items()) { if (p["ops"].size() > 0) add(p); }
            else add(tr["patch"]);
            std::string k = std::to_string(mode);
            for (const auto& h : has) k += ", " + h;
            return k;
        };
        struct At { size_t song; int track; };
        std::vector<Json> songs;
        std::map<std::string, std::vector<At>> kinds;
        for (const auto& f : files) {
            songs.push_back(parsed(readFile(f.string())));
            const Json& song = songs.back();
            if (song["machine"]["gm"].integer(0)) continue; // (THE GM CARD's song: s88golden and s88gm play it with the card in)
            for (int t = 0; t < std::min(int(song["tracks"].size()), numTracks); ++t) kinds[kindOf(song["tracks"][size_t(t)])].push_back({ songs.size() - 1, t });
        }
        int nth = 0, heard = 0;
        for (const auto& kind : kinds) {
            if (nth++ % partN != partK) continue;
            for (const At& at : kind.second) {
                const auto& f = files[at.song];
                const int t = at.track;
                // (the other tracks have no notes: soloed out, they were rendered all the same, and cost more than this one)
                Json song = songs[at.song];
                const int nt = std::min(int(song["tracks"].size()), numTracks);
                for (int u = 0; u < nt; ++u) {
                    Json& tr = song.find("tracks")->at(size_t(u));
                    tr.set("solo", u == t ? 1 : 0); tr.set("mute", 0);
                    if (u == t) continue;
                    if (tr["clips"].isArray()) tr.set("clips", Json::array());
                    for (size_t n = 0; n < tr["patterns"].size(); ++n) { Json& pt = tr.find("patterns")->at(n); pt.set("notes", Json::array()); pt.set("mangles", Json::array()); }
                }
                // (a fresh machine for each track, so what one measures never rides on what played before it: a
                // song's transport and its tracks' voices are the last render's, and the parts run in any order)
                Rig rig(512);
                rig.studio.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
                rig.studio.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
                double trackEnergy = 0, trackBal = 0, trackAbs = 0;
                auto render = [&](const char* k, float v, std::vector<float>& L, std::vector<float>& R) {
                    rig.studio.setSong(song);
                    rig.studio.setTransport(0, 0, 0, 100);
                    rig.studio.command({ Command::Stop });
                    rig.studio.command({ Command::AllOff });
                    rig.run(2);
                    if (k != nullptr) {
                        char id[32];
                        std::snprintf(id, sizeof id, "t%d_%s", t + 1, k);
                        Command c { Command::Ramp, paramIndex(id), 0 };
                        c.x = v;
                        rig.studio.command(c);
                    }
                    rig.studio.command({ Command::Play });
                    const double bpm = song["bpm"].num(120);
                    const int blocks = int(4 * 60 / bpm * SR / 512) + 1;
                    L.clear(); R.clear();
                    trackEnergy = trackBal = trackAbs = 0;
                    for (int b = 0; b < blocks; ++b) {
                        rig.run(1);
                        L.insert(L.end(), rig.L.begin(), rig.L.end()); R.insert(R.end(), rig.R.begin(), rig.R.end());
                        const float* tl = rig.tr[size_t(2 * t)].data();
                        const float* trr = rig.tr[size_t(2 * t + 1)].data();
                        for (int i = 0; i < 512; ++i) {
                            trackEnergy += double(tl[i]) * tl[i];
                            trackBal += std::fabs(tl[i]) - std::fabs(trr[i]);
                            trackAbs += std::fabs(tl[i]) + std::fabs(trr[i]);
                        }
                    }
                };
                std::vector<float> L0, R0;
                render(nullptr, 0, L0, R0);
                if (trackEnergy / double(L0.size()) < 1e-6) continue; // the track plays nothing in its first bar: the next one of its kind
                ++heard;
                for (const auto& p : params) {
                    if (std::string(p.k).rfind("send", 0) == 0) { // a send needs an effect that returns
                        const Json& bus = song["buses"][size_t(p.k[4] - 'A')];
                        if (bus["inserts"].size() == 0 || bus["level"].num(80) < 5) continue;
                    }
                    std::vector<float> La, Ra, Lb, Rb;
                    render(p.k, p.lo, La, Ra);
                    const double tBalA = trackBal, tAbsA = trackAbs;
                    render(p.k, p.hi, Lb, Rb);
                    bool moved;
                    double how = 0; // (how far it moved, for the stuck ones' line)
                    if (std::string(p.k) == "pan") {
                        // the track's out: hard left to hard right swings the balance by twice its level
                        const double tSwing = std::fabs(tBalA - trackBal) / std::max(1e-20, 0.5 * (tAbsA + trackAbs));
                        // the master, over 4x the mono bass's corner (a 4th-order high-pass): the balance against the level there
                        Biquad hp[2];
                        const double hz = 4 * std::clamp(song["mix"]["monoHz"].num(120), 40.0, 300.0);
                        hp[0].highpass(hz, 0.5411961, SR); hp[1].highpass(hz, 1.3065630, SR);
                        auto hpBal = [&](const std::vector<float>& L, const std::vector<float>& R, double& abs) {
                            for (auto& b : hp) b.reset();
                            double bal = 0;
                            abs = 0;
                            for (size_t i = 0; i < L.size(); ++i) {
                                const float l = hp[1].run(hp[0].run(L[i], 0), 0), r = hp[1].run(hp[0].run(R[i], 1), 1);
                                bal += std::fabs(l) - std::fabs(r);
                                abs += std::fabs(l) + std::fabs(r);
                            }
                            return bal;
                        };
                        double mAbsA, mAbsB;
                        const double mBalA = hpBal(La, Ra, mAbsA), mBalB = hpBal(Lb, Rb, mAbsB);
                        const double mSwing = std::fabs(mBalA - mBalB) / std::max(1e-20, 0.5 * (mAbsA + mAbsB));
                        moved = tSwing > 0.5 && mSwing > 0.1;
                        how = mSwing;
                    } else {
                        double d = 0, e = 0;
                        for (size_t i = 0; i < La.size() && i < Lb.size(); ++i) {
                            d += (double(La[i]) - Lb[i]) * (double(La[i]) - Lb[i]) + (double(Ra[i]) - Rb[i]) * (double(Ra[i]) - Rb[i]);
                            e += double(Lb[i]) * Lb[i] + double(Rb[i]) * Rb[i] + double(La[i]) * La[i] + double(Ra[i]) * Ra[i];
                        }
                        // (a song replays the same at every PLAY, so any difference is the control's: half a
                        // percent of the sound, -46 dB. A plucked note's DECAY or a small send moves it 0.7%, a choir's ENV 2.4..2.8%)
                        how = std::sqrt(d / std::max(1e-20, e));
                        moved = how > 0.005;
                    }
                    auto& tl = tally[p.k];
                    tl.second++;
                    if (moved) tl.first++;
                    else { char m[24]; std::snprintf(m, sizeof m, " (%.2f%%)", how * 100); stuck.push_back(f.filename().string() + " t" + std::to_string(t + 1) + " " + p.k + m); }
                }
                break;
            }
        }
        std::string line;
        for (const auto& kv : tally) line += kv.first + " " + std::to_string(kv.second.first) + "/" + std::to_string(kv.second.second) + "  ";
        std::printf("     %d kinds of sound heard; perform controls that moved them: %s\n", heard, line.c_str());
        for (size_t i = 0; i < stuck.size() && i < 40; ++i) std::printf("     stuck: %s\n", stuck[i].c_str());
        check(stuck.empty() && heard > 0, "every perform control moves every kind of sound in the demo songs (" + std::to_string(stuck.size()) + " stuck)");
    }

    // ---------------------------------------------------------------- the fuzzers' finds, replayed
    if (rest) {
        namespace fs = std::filesystem;
        int n = 0;
        bool ok = true;
        { // (the fuzzers' song and JSON finds, as songs; the loaders' are replayed by the fuzzers' smoke runs in ctest)
            std::vector<fs::path> files;
            for (const char* sub : { "song", "json" }) {
                const std::string dir = std::string(S88_TESTS_DIR) + "/fuzz/regressions/" + sub;
                if (fs::exists(dir)) for (const auto& f : fs::directory_iterator(dir)) if (f.is_regular_file()) files.push_back(f.path());
            }
            std::sort(files.begin(), files.end());
            Rig rig(256);
            for (const auto& f : files) {
                const std::string text = readFile(f.string());
                ++n;
                rig.studio.setSong(text);
                rig.e().noteOn(0, 60, 100);
                rig.studio.command({ Command::Play });
                for (int b = 0; b < 8; ++b) {
                    rig.run(1);
                    for (int i = 0; i < 256; ++i) ok = ok && std::isfinite(rig.L[size_t(i)]) && std::isfinite(rig.R[size_t(i)]) && std::fabs(rig.L[size_t(i)]) < 4;
                }
                rig.studio.command({ Command::Stop });
                rig.studio.command({ Command::AllOff });
                rig.run(1);
            }
        }
        check(ok, "the fuzzers' " + std::to_string(n) + " regression inputs load and play, finite");
    }

    std::printf("%s\n", failures ? "STELLATE 88 ROUND 3 TEST FAILED" : "STELLATE 88 ROUND 3 TEST PASSED");
    return failures ? 1 : 0;
}
