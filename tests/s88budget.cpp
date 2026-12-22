// The budget (docs/STELLATE88.md section 22). Checks: eight tracks at most (a song of more loads folded: PADS, SOUND,
// DROPPED, as tests/fixtures/fold says, which the JS kernel's fold must agree with); a sound change switches a track's
// sound where its section starts, chased on a locate, and a looped scene plays its first section's; the pool: a note
// past it takes the least audible voice anywhere, the track it came from counted (the screen flashes it), and EXPANDED
// doubles it; RAM: what is made on the machine fits in it, or is cut short, or refused; every demo song fits the pool;
// a render is the same twice.
//   S88_WRITE_FIXTURES=1 s88budget    writes tests/fixtures/fold/*.folded.json (review the diff; ui/os/doc/fold.js must agree)
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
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
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); if (!ok) std::printf("bad json: %.200s\n", s.c_str()); return j; }
constexpr double SR = 48000;
constexpr int BLOCK = 256;
// key order aside (the two folds build objects in their own orders), the same document
bool same(const Json& a, const Json& b) {
    if (a.type() != b.type()) return false;
    if (a.isNumber()) return std::fabs(a.num() - b.num()) < 1e-6;
    if (a.isString()) return a.str() == b.str();
    if (a.isArray()) { if (a.size() != b.size()) return false; for (size_t i = 0; i < a.size(); ++i) if (!same(a[i], b[i])) return false; return true; }
    if (a.isObject()) { if (a.size() != b.size()) return false; for (const auto& kv : a.members()) if (!b.has(kv.first) || !same(kv.second, b[kv.first])) return false; return true; }
    return true;
}

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    std::vector<std::vector<float>> to = std::vector<std::vector<float>>(2 * numTracks, std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    double peak[numTracks] = {};
    Rig() { studio.prepare(SR, BLOCK); for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data(); }
    Engine& e() { return studio.engine(); }
    void run(int blocks) {
        for (int b = 0; b < blocks; ++b) {
            e().process(L.data(), R.data(), outs, BLOCK);
            for (int c = 0; c < 2 * numTracks; ++c) for (float x : to[size_t(c)]) peak[c / 2] = std::max(peak[c / 2], double(std::fabs(x)));
            studio.idle();
        }
    }
    void reset() { for (double& p : peak) p = 0; }
};
int barBlocks(double bpm, double bars) { return int(bars * 4 * 60 / bpm * SR / BLOCK); }

// a POLY patch of n OSC operators (n slots a note), or n VOICE singers (6 each), or silent (every operator OFF)
std::string patch(int n, const char* type = "OSC") {
    std::string ops;
    for (int k = 0; k < 4; ++k) {
        const bool on = std::string(type) == "VOICE" ? k == 0 : k < n;
        if (k) ops += ',';
        ops += on ? std::string("{\"type\":\"") + type + "\",\"wave\":2,\"level\":100" + (std::string(type) == "VOICE" ? ",\"choir\":" + std::to_string(n) : "") + ",\"env\":{\"a\":1,\"d\":4000,\"s\":100,\"r\":60}}"
                  : "{\"type\":\"OFF\"}";
    }
    return "{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[" + ops + "]}";
}
std::string track(const std::string& name, const std::string& p, const std::string& notes, const std::string& extra = "") {
    return "{\"name\":\"" + name + "\",\"mode\":0,\"level\":100,\"pan\":0,\"follow\":\"OFF\",\"patch\":" + p + extra + ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}";
}
// expanded: the song's machine has the EXPANDED card (song.machine.expanded)
std::string songOf(const std::string& tracks, const std::string& scenes, const std::string& sections, bool expanded = false) {
    return "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + tracks + "],\"scenes\":" + scenes + ",\"sections\":" + sections +
           ",\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0}" + (expanded ? ",\"machine\":{\"expanded\":1}" : "") + "}";
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = S88_UI_DIR, tests = S88_TESTS_DIR;
    // (no arguments: everything. `rest`: all but the demo songs played through. `songs K N`: those alone, every Nth song
    // from the Kth, so ctest runs them in N parts side by side: 82 of the 85 s whole)
    const std::string mode = argc > 1 ? argv[1] : "";
    const bool rest = mode != "songs", songsOn = mode != "rest";
    const int partN = mode == "songs" && argc > 3 ? std::max(1, std::atoi(argv[3])) : 1, partK = partN > 1 ? std::atoi(argv[2]) % partN : 0;
    const std::string meta = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");

    // ---- sixteen tracks: the engine's slots, the host's parameters
    check(numTracks == 16 && P_MORE == 97 + 8 * EP_COUNT + numGroups * GP_COUNT + EP_COUNT && numParams == P_MORE + 8 * (TP_COUNT + EP_COUNT), "sixteen tracks: the host parameters of the first eight where they were, the rest appended");

    // ---- the fold-down, against the fixtures (the JS kernel's ui/os/doc/fold.js is checked against the same)
    if (rest) {
        const bool write = std::getenv("S88_WRITE_FIXTURES") != nullptr;
        int n = 0, ok = 0;
        for (const char* f : { "river11", "euclid10" }) {
            const Json in = parsed(readFile(tests + "/fixtures/fold/" + f + ".json"));
            const Json out = foldTracks(in, 8);
            const std::string fx = tests + "/fixtures/fold/" + f + ".folded.json";
            if (write) std::ofstream(fx) << out.dump();
            ++n;
            const bool eq = same(out, parsed(readFile(fx)));
            ok += eq ? 1 : 0;
            std::string how;
            for (const auto& r : out["fold"].items()) how += " " + r["name"].str("") + ":" + r["how"].str("");
            std::printf("     %s: %zu tracks to %zu;%s\n", f, in["tracks"].size(), out["tracks"].size(), how.c_str());
            check(out["tracks"].size() == 8, std::string(f) + ": folded to eight tracks");
            const Song s = songFromJson(in);
            check(s.nTracks == int(in["tracks"].size()), std::string(f) + ": the engine has room for them all and folds none");
        }
        check(ok == n, "the fold is its fixture (tests/fixtures/fold: the JS kernel must agree)");
        // PADS: euclid10's second WORLD and CONGA play on the first KICK's free pads; the notes are all there
        const Json in = parsed(readFile(tests + "/fixtures/fold/euclid10.json")), out = foldTracks(in, 8);
        bool pads = false;
        for (const auto& r : out["fold"].items()) pads = pads || r["how"].str("") == "PADS";
        check(pads, "a drum track folds onto another kit's free pads");
        // SOUND: river11's RISER plays on another track as one of its sounds, its sections changing to it and back
        const Json rv = foldTracks(parsed(readFile(tests + "/fixtures/fold/river11.json")), 8);
        int progs = 0, pcs = 0;
        for (const auto& t : rv["tracks"].items()) progs += int(t["sounds"].size());
        for (const auto& x : rv["sections"].items()) pcs += x["pc"].isArray() ? 1 : 0;
        check(progs > 0 && pcs >= 2, "a track that rests where another plays folds onto it as a sound, with sound changes");
        // a song of 8 comes back as it is
        const Json eight = parsed(readFile(ui + "/songs/river.json"));
        check(foldTracks(eight, 8).dump() == eight.dump(), "a song of eight tracks is not folded");
    }

    // ---- sound change: track 0 plays a saw in section 1 (bars 0-1) and sound 1 (silent) in section 2 (bars 2-3)
    if (rest) {
        Rig r;
        r.studio.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        const std::string notes = "{\"s\":0,\"n\":60,\"l\":4,\"v\":100},{\"s\":8,\"n\":64,\"l\":4,\"v\":100}";
        const std::string progs = ",\"sounds\":[{\"name\":\"QUIET\",\"patch\":" + patch(0) + "}]";
        const std::string s = songOf(track("A", patch(1), notes, progs) + "," + track("B", patch(1), notes),
            "[{\"id\":\"s1\",\"name\":\"ONE\",\"pats\":[0,0]},{\"id\":\"s2\",\"name\":\"TWO\",\"pats\":[0,0]}]",
            "[{\"scene\":\"s1\",\"bars\":2},{\"scene\":\"s2\",\"bars\":2,\"pc\":[1]},{\"scene\":\"s1\",\"bars\":2,\"pc\":[0]}]");
        check(r.studio.setSong(s), "a song with a track sound and sound changes loads");
        const Song sg = songFromJson(parsed(s));
        check(sg.secSound.size() == 3 && sg.secSound[0][0] == 0 && sg.secSound[1][0] == 1 && sg.secSound[2][0] == 0 && sg.sceneSound[1][0] == 1, "the sounds per section, chased; a scene's as its first section's");
        r.run(4);
        r.studio.setTransport(1, -1, -1, -1);
        r.studio.command({ Command::Play });
        r.reset(); r.run(barBlocks(120, 1.8));
        const double a1 = r.peak[0], b1 = r.peak[1];
        const int p1 = r.e().status().snd[0];
        r.run(barBlocks(120, 0.4)); // (over the boundary: the saw's release)
        r.reset(); r.run(barBlocks(120, 1.5));
        const double a2 = r.peak[0], b2 = r.peak[1];
        const int p2 = r.e().status().snd[0];
        r.run(barBlocks(120, 0.6));
        r.reset(); r.run(barBlocks(120, 1.5));
        const double a3 = r.peak[0];
        const int p3 = r.e().status().snd[0];
        std::printf("     track A: %.3f (sound %d), %.4f (sound %d), %.3f (sound %d); track B %.3f, %.3f\n", a1, p1, a2, p2, a3, p3, b1, b2);
        check(p1 == 0 && a1 > 0.05 && b1 > 0.05, "section 1: the track's own sound");
        check(p2 == 1 && a2 < 1e-3 && b2 > 0.05, "section 2: its sound 1 (silent), the other track as it was");
        check(p3 == 0 && a3 > 0.05, "section 3: back to its own sound");
        r.studio.command({ Command::Stop });
        r.run(20);
        // a locate into section 2 chases its sound change
        r.studio.command({ Command::Locate, 2 });
        r.studio.command({ Command::Play });
        r.reset(); r.run(barBlocks(120, 1.2));
        check(r.e().status().snd[0] == 1 && r.peak[0] < 1e-3, "PLAY from section 2: its sound, chased");
        r.studio.command({ Command::Stop });
        r.run(20);
        // a scene looped plays its sound as its first section does
        r.studio.launchScene(1);
        r.studio.command({ Command::Play });
        r.reset(); r.run(barBlocks(120, 1.2));
        check(r.e().status().snd[0] == 1 && r.peak[0] < 1e-3, "scene TWO looped: sound 1, as in the song");
        r.studio.command({ Command::Stop });
    }

    // ---- the pool: a note past it takes the least audible voice anywhere
    if (rest) {
        Rig r;
        Engine& e = r.e();
        const std::string s = songOf(track("A", patch(4), "") + "," + track("B", patch(4), ""), "[{\"id\":\"s1\",\"pats\":[0,0]}]", "[]");
        r.studio.setSong(s);
        r.run(2);
        e.poolOverride = 8; // two notes of four slots
        e.noteOn(0, 60, 100); r.run(2);
        e.noteOn(0, 64, 60); r.run(2); // (the quieter)
        const Status s0 = e.status();
        e.noteOn(1, 67, 100); r.run(4);
        const Status s1 = e.status();
        std::printf("     pool 8: slots %d then %d; track A's notes taken %u, track B's %u\n", s0.slots, s1.slots, s1.stolen[0] - s0.stolen[0], s1.stolen[1] - s0.stolen[1]);
        check(s0.slots == 8 && s1.slots <= 8 && s1.pool[1] == 4, "a third note of four slots in a pool of eight plays");
        check(s1.stolen[0] == s0.stolen[0] + 1 && s1.stolen[1] == s0.stolen[1], "it took one of the other track's voices (counted against that track)");
        check(s1.pool[0] == 4, "track A keeps one of its two");
        // EXPANDED (the song's machine): twice the pool
        e.poolOverride = 0;
        r.run(1);
        const int period = e.status().slotsMax;
        r.studio.setSong(songOf(track("A", patch(4), "") + "," + track("B", patch(4), ""), "[{\"id\":\"s1\",\"pats\":[0,0]}]", "[]", true));
        r.run(1);
        const int expanded = e.status().slotsMax;
        check(period == poolPeriod && expanded == poolExpanded && poolExpanded == 2 * poolPeriod, "EXPANDED doubles the pool (" + std::to_string(period) + " to " + std::to_string(expanded) + ")");
        // a big choir: four tracks of four singers in four-note chords ask more than the period pool holds
        std::string choir, pats;
        for (int t = 0; t < 4; ++t) {
            if (t) { choir += ","; pats += ","; }
            choir += track("CHOIR " + std::to_string(t + 1), patch(4, "VOICE"), "{\"s\":0,\"n\":60,\"l\":16,\"v\":100},{\"s\":0,\"n\":64,\"l\":16,\"v\":100},{\"s\":0,\"n\":67,\"l\":16,\"v\":100},{\"s\":0,\"n\":71,\"l\":16,\"v\":100}");
            pats += "0";
        }
        Rig c;
        c.studio.setSong(songOf(choir, "[{\"id\":\"s1\",\"pats\":[" + pats + "]}]", "[{\"scene\":\"s1\",\"bars\":2}]"));
        c.run(2);
        uint32_t before = 0; for (int t = 0; t < numTracks; ++t) before += c.e().status().stolen[t];
        c.studio.setTransport(1, -1, -1, -1);
        c.studio.command({ Command::Play });
        c.run(barBlocks(120, 1));
        const Status cs = c.e().status();
        uint32_t taken = 0; for (int t = 0; t < numTracks; ++t) taken += cs.stolen[t];
        std::printf("     a choir of 4 x 4 singers in chords of 4: asks %d slots, the pool %d; %u notes taken, %d slots in use (%d %d %d %d)\n", 4 * 4 * 24, cs.slotsMax, taken - before, cs.slots, cs.pool[0], cs.pool[1], cs.pool[2], cs.pool[3]);
        check(taken > before && cs.slots <= cs.slotsMax, "a big choir runs into the period pool: notes taken, never past it");
        c.studio.command({ Command::Stop });
        c.run(10);
        c.studio.setSong(songOf(choir, "[{\"id\":\"s1\",\"pats\":[" + pats + "]}]", "[{\"scene\":\"s1\",\"bars\":2}]", true));
        c.run(2);
        c.studio.command({ Command::Play });
        uint32_t before2 = 0; for (int t = 0; t < numTracks; ++t) before2 += c.e().status().stolen[t];
        c.run(barBlocks(120, 1));
        uint32_t after2 = 0; for (int t = 0; t < numTracks; ++t) after2 += c.e().status().stolen[t];
        check(after2 - before2 < taken - before, "EXPANDED: it takes fewer");
    }

    // ---- RAM: samples made on the machine fit in it; past it, cut short; full, refused
    if (rest) {
        Studio st;
        st.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.prepare(SR, BLOCK);
        const MemoryTally m0 = st.memory();
        std::printf("     ROM %.2f of %.0f MB; RAM %.2f of %.0f MB\n", m0.used[MEM_ROM] / 1048576.0, m0.size[MEM_ROM] / 1048576.0, m0.used[MEM_RAM] / 1048576.0, m0.size[MEM_RAM] / 1048576.0);
        check(m0.used[MEM_ROM] <= romBytes && m0.used[MEM_ROM] > romBytes / 2, "the factory library fits the 16 MB ROM");
        std::vector<float> twelve(size_t(32000 * 12), 0.1f);
        int made = 0, last = 0;
        for (int k = 0; k < 4; ++k) { last = st.importSample(twelve.data(), twelve.size(), 32000, "TAKE"); if (last >= 0) ++made; }
        const MemoryTally m1 = st.memory();
        std::printf("     four 12 s samples: %d made, RAM %.2f of %.2f MB\n", made, m1.used[MEM_RAM] / 1048576.0, m1.size[MEM_RAM] / 1048576.0);
        check(made == 3 && last < 0 && m1.used[MEM_RAM] <= m1.size[MEM_RAM], "RAM full: the third cut short, the fourth refused");
        st.setSong(songOf(track("A", patch(1), ""), "[{\"id\":\"s1\",\"pats\":[0]}]", "[]", true));
        check(st.importSample(twelve.data(), twelve.size(), 32000, "TAKE") >= 0 && st.memory().size[MEM_DISK] == diskExpanded, "EXPANDED: more RAM, and a disk");
        check(memStoreOf(MK_AUDIO, false) == MEM_RAM && memStoreOf(MK_AUDIO, true) == MEM_DISK && memStoreOf(MK_USER_SAMPLES, true) == MEM_RAM, "audio lives in RAM, or on EXPANDED's disk");
    }

    // ---- the EXPANDED card's disk (roadmap 14.6, section 45): long user samples go there; the period machine makes 12 s
    // at most; the MEMORY page's tally item by item, and what would not fit without the card
    if (rest) {
        Studio st;
        st.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
        st.prepare(SR, BLOCK);
        std::vector<float> forty(size_t(32000 * 40), 0.1f), four(size_t(32000 * 4), 0.1f);
        const int p = st.importSample(forty.data(), forty.size(), 32000, "LONG");
        const long pf = p >= 0 ? long(st.bank().samples[size_t(p)].length()) : 0;
        check(p >= 0 && pf == 32000L * sampleSecsPeriod, "without the card a sample is 12 s at most (" + std::to_string(pf / 32000.0) + " s)");
        st.setSong(songOf(track("A", patch(1), ""), "[{\"id\":\"s1\",\"pats\":[0]}]", "[]", true));
        const long ram0 = st.memory().used[MEM_RAM];
        const int q = st.importSample(forty.data(), forty.size(), 32000, "LONGER"), sh = st.importSample(four.data(), four.size(), 32000, "SHORT");
        const MemoryTally m = st.memory();
        const long qf = q >= 0 ? long(st.bank().samples[size_t(q)].length()) : 0;
        std::printf("     EXPANDED: a 40 s sample %.1f s on the disk (%.2f MB of %.0f), RAM %.2f MB (+%.2f, the 4 s one)\n", qf / 32000.0, m.used[MEM_DISK] / 1048576.0, m.size[MEM_DISK] / 1048576.0, m.used[MEM_RAM] / 1048576.0, (m.used[MEM_RAM] - ram0) / 1048576.0);
        check(q >= 0 && qf == 32000L * 40 && sh >= 0 && m.used[MEM_DISK] == m.kind[MK_LONG_SAMPLES] && m.kind[MK_LONG_SAMPLES] >= qf * 2
              && m.used[MEM_RAM] - ram0 == 32000L * 4 * 2, "with the card: a long sample on the disk (40 s whole), a short one in RAM");
        const Json r = st.budgetJson();
        bool onDisk = false, inRam = false;
        for (const auto& it : r["items"].items()) {
            if (it["name"].str("") == "LONGER") onDisk = it["store"].str("") == "disk" && it["kind"].str("") == "longSamples";
            if (it["name"].str("") == "SHORT") inRam = it["store"].str("") == "ram" && it["kind"].str("") == "userSamples";
        }
        bool saidLong = false, saidShort = false;
        for (const auto& o : r["period"]["out"].items()) { if (o["name"].str("") == "LONGER") saidLong = o["why"].str("") == "long"; if (o["name"].str("") == "SHORT") saidShort = true; }
        check(onDisk && inRam && r["kinds"]["longSamples"].num(0) > 0, "the tally item by item: each where it lives");
        check(saidLong && !saidShort && r["period"]["ram"].num(0) == double(ramPeriod), "without the card: the 40 s sample said (longer than the period machine makes), the short one not");
    }

    // ---- every demo song fits its machine's pool (RIVER asks for EXPANDED: its singer and choir, honestly priced, pass 256), and a render is the same twice
    if (songsOn) {
        int fit = 0, n = 0;
        std::vector<std::filesystem::path> songs;
        for (const auto& f : std::filesystem::directory_iterator(ui + "/songs"))
            if (f.path().extension() == ".json" && f.path().filename() != "index.json") songs.push_back(f.path());
        std::sort(songs.begin(), songs.end());
        for (size_t si = 0; si < songs.size(); ++si) {
            if (int(si % size_t(partN)) != partK) continue;
            const std::filesystem::directory_entry f(songs[si]);
            const std::string name = f.path().filename().string();
            Rig r;
            r.studio.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
            const Json j = parsed(readFile(f.path().string()));
            r.studio.setSong(j);
            r.run(2);
            uint32_t before = 0; for (int t = 0; t < numTracks; ++t) before += r.e().status().stolen[t];
            r.studio.setTransport(1, -1, -1, -1);
            r.studio.command({ Command::Play });
            double bars = 0;
            for (const auto& x : j["sections"].items()) bars += x["bars"].num(1) * x["repeat"].num(1);
            r.run(barBlocks(j["bpm"].num(120), bars));
            uint32_t after = 0; for (int t = 0; t < numTracks; ++t) after += r.e().status().stolen[t];
            ++n; fit += after == before ? 1 : 0;
            if (after != before) std::printf("     %s: %u notes taken by the budget\n", name.c_str(), after - before);
        }
        check((n >= 10 || partN > 1) && fit == n, "every demo song plays within its machine's pool, RIVER with the EXPANDED card (" + std::to_string(fit) + " of " + std::to_string(n) + ")");
        auto render = [&]() {
            Rig r;
            r.studio.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
            r.studio.setSong(readFile(ui + "/songs/river.json"));
            r.run(2);
            r.studio.setTransport(1, -1, -1, -1);
            r.studio.command({ Command::Locate, 72 });
            r.studio.command({ Command::Play });
            double sum = 0;
            for (int b = 0; b < barBlocks(104, 4); ++b) { r.run(1); for (float x : r.L) sum += double(x) * double(x); }
            return sum;
        };
        const double a = partK == 0 ? render() : 1, b = partK == 0 ? render() : 1; // (in the first part)
        check(a > 0 && a == b, "RIVER's peak renders the same twice, bit for bit");
    }
    if (rest) {   // OP_COST is in C++ (Model.cpp) and in the screen (ui/model.js M.OP_COST): the two held equal, kind by kind
        // (docs/archive/2026-12-12/ENGINE-REVIEW.md change 3)
        const std::string js = readFile(ui + "/model.js");
        const size_t at = js.find("M.OP_COST = {"), end = at == std::string::npos ? at : js.find('}', at);
        bool ok = at != std::string::npos && end != std::string::npos;
        std::string why;
        if (ok) {
            const std::string body = js.substr(at, end - at);
            int seen = 0;
            for (int k = 0; k < OP_TYPE_COUNT; ++k) {
                const std::string key = std::string(" ") + OP_TYPE_NAMES[k] + ": ";
                const size_t p = body.find(key);
                if (p == std::string::npos) { ok = false; why += std::string(" ") + OP_TYPE_NAMES[k] + " missing"; continue; }
                ++seen;
                const int v = std::atoi(body.c_str() + p + key.size());
                if (v != OP_COST[k]) { ok = false; why += std::string(" ") + OP_TYPE_NAMES[k] + " " + std::to_string(v) + " (the engine " + std::to_string(OP_COST[k]) + ")"; }
            }
            int keys = 0;
            for (char ch : body) keys += ch == ':';
            if (keys != seen) { ok = false; why += " the screen has kinds the engine does not"; }
        }
        check(ok, "the screen's OP_COST is the engine's, kind by kind" + why);
    }
    std::printf(failures ? "%d failure(s)\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
