// Headless check of the STELLATE 88 engine: load the demo song and the sample library, play it in
// PATTERN and SONG modes, and check the sound, the speech, chop, capture, MIDI and host sync.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Mangles.h"
#include <algorithm>
#include <set>
#include <tuple>
#include <chrono>
#include <cstdlib>
#include <unistd.h>
#include <filesystem>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <cstdint>
#include <fstream>
#include <sstream>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const char* what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what);
    if (!ok) ++failures;
}

std::string readFile(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::stringstream s;
    s << f.rdbuf();
    return s.str();
}

constexpr double SR = 48000;
constexpr int BLOCK = 512;

struct Render {
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    std::vector<std::vector<float>> tr = std::vector<std::vector<float>>(size_t(2 * numTracks), std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    double trackPeak[16] = {}, trackMeter[16] = {}, mainPeak = 0; // meter: |L| + |R|, as engine.js's meters
    long nonFinite = 0;
    std::vector<float> wav;
    Render() { for (int c = 0; c < 2 * numTracks; ++c) outs[c] = tr[size_t(c)].data(); }
    void block(Engine& e, const MidiEvent* m = nullptr, int nm = 0, bool keep = false) {
        e.process(L.data(), R.data(), outs, BLOCK, m, nm);
        for (int i = 0; i < BLOCK; ++i) {
            if (!std::isfinite(L[size_t(i)]) || !std::isfinite(R[size_t(i)])) ++nonFinite;
            mainPeak = std::max(mainPeak, double(std::fabs(L[size_t(i)])));
            if (keep) { wav.push_back(L[size_t(i)]); wav.push_back(R[size_t(i)]); }
            for (int c = 0; c < 2 * numTracks; ++c) {
                const float x = tr[size_t(c)][size_t(i)];
                if (!std::isfinite(x)) ++nonFinite;
                trackPeak[c / 2] = std::max(trackPeak[c / 2], double(std::fabs(x)));
            }
            for (int t = 0; t < 16; ++t)
                trackMeter[t] = std::max(trackMeter[t], double(std::fabs(tr[size_t(t * 2)][size_t(i)]) + std::fabs(tr[size_t(t * 2 + 1)][size_t(i)])));
        }
    }
    void reset() { for (auto& p : trackPeak) p = 0; for (auto& p : trackMeter) p = 0; mainPeak = 0; nonFinite = 0; }
};

void writeWav(const std::string& path, const std::vector<float>& s) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(s.size() * 2);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
    f.write("data", 4); u32(bytes);
    for (float x : s) u16(uint16_t(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767))));
}
} // namespace

#include "../src/stellate88/Files.h"
#include <fstream>
#include <iterator>
// the floppy export's write path (the plugin's exportFile, without its dialog): base64 in, the same bytes on disk
static void testExportWrite() {
    const std::vector<uint8_t> png = { 137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 255, 0, 61 };
    static const char* A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string b64;
    for (size_t i = 0; i < png.size(); i += 3) {
        uint32_t v = uint32_t(png[i]) << 16 | (i + 1 < png.size() ? uint32_t(png[i + 1]) << 8 : 0) | (i + 2 < png.size() ? png[i + 2] : 0);
        b64 += A[(v >> 18) & 63]; b64 += A[(v >> 12) & 63]; b64 += i + 1 < png.size() ? A[(v >> 6) & 63] : '='; b64 += i + 2 < png.size() ? A[v & 63] : '=';
    }
    const std::string path = "s88_export_test_" + std::to_string(::getpid()) + ".png"; // (its own: ctest runs several s88test side by side)
    check(s88::writeBase64File(path, b64), "export: the file is written");
    std::ifstream in(path, std::ios::binary);
    std::vector<uint8_t> back((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
    check(back == png, "export: the bytes on disk are the PNG's");
    check(!s88::writeBase64File(path, "not base64!"), "export: not base64 is refused");
    check(!s88::writeBase64File("/no/such/dir/x.png", b64), "export: an unwritable place is refused, not reported written");
    std::remove(path.c_str());
}

// the JSON reader's fast path (an exact integer of up to 15 digits over an exact power of ten) reads every number as
// strtod does (kept within +-1e12), bit for bit: 200000 numbers of every shape a song writes, and the edges
static void testJsonNumbers() {
    uint64_t x = 0x9E3779B97F4A7C15ull;
    auto rnd = [&] { x ^= x << 13; x ^= x >> 7; x ^= x << 17; return x; };
    int bad = 0, n = 0;
    auto one = [&](const std::string& t) {
        bool ok = false;
        const Json j = Json::parse("[" + t + "]", &ok);
        const double w0 = std::strtod(t.c_str(), nullptr), want = w0 > 1e12 ? 1e12 : w0 < -1e12 ? -1e12 : w0, got = j[size_t(0)].num(12345);
        ++n;
        if (!ok || std::memcmp(&want, &got, sizeof want) != 0) { if (bad++ < 5) std::printf("     %s: %.17g, strtod %.17g\n", t.c_str(), got, want); }
    };
    for (const char* t : { "0", "-0", "0.0", "-0.0", "1", "0.1", "0.3", "1.0000000000000002", "123456789012345", "1234567890123456", "0.000001", "100.25",
                           "0.0000000000000000000001", "0.00000000000000000000001", "999999999999.999", "-127.5", "63.5", "55.4", "89.8" }) one(t);
    char b[64];
    for (int k = 0; k < 200000; ++k) {
        const uint64_t r = rnd();
        switch (k % 4) {
        case 0: std::snprintf(b, sizeof b, "%lld", (long long)(r % 2000000) - 1000000); break;
        case 1: std::snprintf(b, sizeof b, "%.*f", int(r % 7), double(int64_t(r >> 20) % 100000000) / 997.0); break;
        case 2: std::snprintf(b, sizeof b, "%.17g", double(r >> 11) / double(1ull << 53) * 200 - 100); break;
        default: std::snprintf(b, sizeof b, "%.2f", double(int64_t(r % 254000)) / 1000.0 - 127); break;
        }
        one(b);
    }
    std::printf("%s the JSON reader reads %d numbers as strtod does, bit for bit (%d differ)\n", bad ? "FAIL" : "ok  ", n, bad);
    if (bad) std::exit(1);
}

// s88test             everything but the scenes
// s88test scenes K    the scenes test's combination K (0..11: SONG or PATTERN x no host, stopped, playing x the bridge's
//                     commit or LAUNCH SCENE), and nothing after it: ctest runs the twelve side by side (CMakeLists.txt)
int main(int argc, char** argv) {
    // s88test: everything; s88test scenes K: only the scenes test's combination K; s88test noscenes: all but those
    const std::string mode = argc > 1 ? argv[1] : "";
    const int sceneOnly = mode == "scenes" && argc > 2 ? std::atoi(argv[2]) : mode == "noscenes" ? -2 : -1;
    testJsonNumbers();
    testExportWrite();
    const std::string ui = S88_UI_DIR;
    if (const char* dump = std::getenv("S88_DUMP_TABLES")) { // the tables model.js mirrors, as JSON
        std::ofstream(std::string(dump) + "/mangles.json") << manglesTableJson();
        Studio s;
        std::ofstream(std::string(dump) + "/params.json") << s.paramsJson().dump();
        return 0;
    }
    const std::string meta = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav"), song = readFile(ui + "/songs/river.json");
    Studio studio;
    check(studio.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size()), "sample library loads");
    std::printf("     %zu samples\n", studio.bank().samples.size());
    studio.prepare(SR, BLOCK);
    check(studio.setSong(song), "demo song parses");
    Engine& e = studio.engine();
    Render r;
    r.block(e); // picks up the song

    const double secs = 12;
    const int blocks = int(secs * SR / BLOCK);
    for (int m = 0; m < 2; ++m) {
        studio.setTransport(m, -1, -1, -1);
        studio.command({ Command::Play });
        r.reset();
        const auto t0 = std::chrono::steady_clock::now();
        for (int b = 0; b < blocks; ++b) r.block(e, nullptr, 0, true);
        const double cpu = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
        const Status st = e.status();
        std::printf("     %s: %.1f s rendered in %.3f s = %.1f ms of CPU per second of audio (%.2f%% of a core); peak %.3f; pool",
                    m ? "SONG" : "PATTERN", secs, cpu, cpu / secs * 1000, cpu / secs * 100, r.mainPeak);
        for (int t = 0; t < 8; ++t) std::printf(" %d", st.pool[t]);
        std::printf("\n     track meters (|L|+|R|):");
        for (int t = 0; t < 8; ++t) std::printf(" %.2f", r.trackMeter[t]);
        std::printf("\n");
        check(r.nonFinite == 0, m ? "SONG mode: no NaN or inf" : "PATTERN mode: no NaN or inf");
        check(r.mainPeak > 0.05 && r.mainPeak < 2, m ? "SONG mode: the master sounds" : "PATTERN mode: the master sounds");
        if (m == 0) {
            bool all = true;
            for (int t = 0; t < 8; ++t) all = all && r.trackPeak[t] > 1e-3;
            check(all, "PATTERN mode: every track sounds");
            check(st.posSteps > 40 && st.posSteps < 90, "PATTERN mode: the transport moved (~83 steps at 104 bpm)");
        } else {
            check(st.bar >= 4 && st.bar <= 6, "SONG mode: at bar 5 after 12 s");
        }
        writeWav(m ? "s88_song.wav" : "s88_pattern.wav", r.wav);
        r.wav.clear();
        studio.command({ Command::Stop });
        for (int b = 0; b < 200; ++b) r.block(e);
    }

    // speech: each note sings the next word of the lyric
    {
        std::vector<std::string> words;
        for (int k = 0; k < 3; ++k) {
            studio.command({ Command::NoteOn, 6, 62, 100 });
            for (int b = 0; b < 30; ++b) r.block(e);
            const Status st = e.status();
            words.push_back(st.speechWord);
            studio.command({ Command::NoteOff, 6, 62 });
            for (int b = 0; b < 30; ++b) r.block(e);
        }
        std::printf("     sang: %s %s %s\n", words[0].c_str(), words[1].c_str(), words[2].c_str());
        // (its words: on the notes of the pattern it plays, in time order, a chord one: spec 21.x)
        std::vector<std::string> lyric;
        {
            const Json& tj = studio.song()["tracks"][6];
            const Json& pn = tj["patterns"][size_t(tj["cur"].integer(0))]["notes"];
            std::vector<std::pair<int, std::string>> on;
            for (const auto& n : pn.items()) if (n["w"].isString()) on.push_back({ n["s"].integer(0), n["w"].str() });
            std::stable_sort(on.begin(), on.end(), [](const auto& a, const auto& b) { return a.first < b.first; });
            for (size_t k = 0; k < on.size(); ++k) if (!k || on[k].first != on[k - 1].first) lyric.push_back(on[k].second);
        }
        size_t at = 0;
        while (at < lyric.size() && lyric[at] != words[0]) ++at;
        check(at < lyric.size() && words[1] == lyric[(at + 1) % lyric.size()] && words[2] == lyric[(at + 2) % lyric.size()],
              "speech steps through the lyric's words");
        std::printf("     phonemes of 'machine': ");
        for (const auto& p : wordPhonemes("machine")) std::printf("%s ", p.c_str());
        std::printf("/ 'groovebox': ");
        for (const auto& p : wordPhonemes("groovebox")) std::printf("%s ", p.c_str());
        std::printf("/ 'make': ");
        for (const auto& p : wordPhonemes("make")) std::printf("%s ", p.c_str());
        std::printf("\n");
    }

    // capture: resample the master from the next bar, and grab the tape
    {
        const size_t before = studio.bank().samples.size();
        studio.startResample(-1, 1);
        for (int b = 0; b < int(5 * SR / BLOCK) && studio.bank().samples.size() == before; ++b) { r.block(e); studio.idle(); }
        check(studio.bank().samples.size() == before + 1, "resample makes a sample");
        if (studio.bank().samples.size() > before) {
            const Sample& s = studio.bank().samples.back();
            std::printf("     %s: %.2f s\n", s.name.c_str(), double(s.length()) / s.rate);
        }
        const int tape = studio.grabTape(2, 1);
        check(tape >= 0 && studio.bank().samples[size_t(tape)].length() == 48000 && studio.bank().samples[size_t(tape)].rate == 48000, "the tape gives a 1 s sample, at the engine's rate");
    }

    // chop, and the slices as a kit
    {
        const int si = int(studio.bank().samples.size()) - 2; // the resampled mix
        const auto autoSl = studio.chop(si, 0);
        const auto even = studio.chop(si, 8);
        std::printf("     %s: %zu onset slices, %zu even slices\n", studio.bank().samples[size_t(si)].name.c_str(), autoSl.size(), even.size());
        // onsets: the demo (a version 1 song) plays whatever the 16-bit library has at its old sample numbers, so
        // its mix may have no hits; four clicks a quarter second apart surely have
        std::vector<float> clicks(32000);
        for (size_t i = 0; i < clicks.size(); ++i) clicks[i] = (i % 8000) < 400 ? float(std::sin(double(i) * 0.3)) * float(1 - double(i % 8000) / 400) : 0.f;
        const int ci = studio.importSample(clicks.data(), clicks.size(), 32000, "CLICKS");
        const auto clickSl = studio.chop(ci, 0);
        std::printf("     CLICKS: %zu onset slices\n", clickSl.size());
        check(clickSl.size() == 4 && even.size() == 8, "chop makes slices");
        check(studio.slicesToKit(7, ci), "slices become a kit");
        studio.setTransport(0, -1, -1, -1);
        studio.command({ Command::Play });
        r.reset();
        for (int b = 0; b < 200; ++b) r.block(e);
        check(r.trackPeak[7] > 1e-3 && r.nonFinite == 0, "the chop kit plays");
        studio.command({ Command::Stop });
        for (int b = 0; b < 50; ++b) r.block(e);
    }

    // MIDI: by channel, and FOLLOW to the selected track
    {
        e.follow = true;
        e.selected = 5;
        for (int b = 0; b < 400; ++b) r.block(e);
        MidiEvent on[2] = { { 10, 0x92, 60, 100 }, { 20, 0x9F, 72, 100 } }; // channel 3 (KEYS), channel 16 (nobody: the selected LEAD)
        r.block(e, on, 2);
        const Status st = e.status();
        check(st.pool[2] > 0, "MIDI channel 3 plays track 3");
        check(st.pool[5] > 0, "FOLLOW: an unclaimed channel plays the selected track");
        MidiEvent off[3] = { { 0, 0x82, 60, 0 }, { 0, 0x8F, 72, 0 }, { 1, 0xBF, 123, 0 } };
        r.block(e, off, 3);
    }

    // recording: notes played while recording go into the pattern
    {
        Json before = studio.song();
        const size_t n0 = before["tracks"][2]["patterns"][0]["notes"].size();
        studio.setTransport(0, 1, -1, 100);
        studio.command({ Command::Play });
        for (int b = 0; b < 40; ++b) r.block(e);
        MidiEvent on { 0, 0x92, 61, 90 }, off { 0, 0x82, 61, 0 };
        r.block(e, &on, 1);
        for (int b = 0; b < 30; ++b) r.block(e);
        r.block(e, &off, 1);
        studio.idle();
        const size_t n1 = studio.song()["tracks"][2]["patterns"][0]["notes"].size();
        check(n1 == n0 + 1, "a note played while recording lands in the pattern");
        studio.setTransport(-1, 0, -1, -1);
        studio.command({ Command::Stop });
        for (int b = 0; b < 50; ++b) r.block(e);
    }

    // host sync: follow the host's tempo and position, stop when it stops
    {
        double pos = 64; // bar 5
        for (int b = 0; b < 100; ++b) {
            e.setHostClock(true, 90, pos);
            r.block(e);
            pos += BLOCK / (SR * 60 / 90 / 4);
        }
        Status st = e.status();
        check(st.playing && std::fabs(st.bpm - 90) < 1e-6 && st.posSteps > 64, "follows the host's transport");
        e.setHostClock(false, 90, pos);
        r.block(e);
        st = e.status();
        check(!st.playing, "stops when the host stops");
        e.clearHostClock();
    }

    // scenes: launching each demo scene while playing keeps the music going (Paul: "Clicking 'Intro' stopped all
    // music"). The bridge's sequence: the mutes written into the song and committed, then a queue per track; and
    // the engine's own LAUNCH SCENE command. PATTERN and SONG mode; no host, the host stopped, the host playing.
    {
        const std::string demo = song;
        const char* hostNames[3] = { "no host", "host stopped", "host playing" };
        for (int m = 0; m < 2; ++m)
            for (int h = 0; h < 3; ++h)
                for (int how = 0; how < 2; ++how) {
                    if (sceneOnly != -1 && sceneOnly != (m * 3 + h) * 2 + how) continue; // (one combination a process: ctest runs them side by side)
                    studio.setSong(demo);
                    studio.setTransport(m, 0, 0, -1);
                    e.clearHostClock();
                    double hpos = 16 * 8, hbpm = 104;
                    auto blk = [&]() {
                        if (h == 1) e.setHostClock(false, hbpm, hpos);
                        if (h == 2) { e.setHostClock(true, hbpm, hpos); hpos += BLOCK / (SR * 60 / hbpm / 4); }
                        r.block(e);
                        studio.idle();
                    };
                    if (h != 2) studio.command({ Command::Play });
                    const int barBlocks = int(SR * 60 / 104 * 4 / BLOCK) + 1;
                    for (int b = 0; b < barBlocks * 2; ++b) blk();
                    bool ok = true;
                    double worst = 1;
                    const Json scenes = studio.song()["scenes"];
                    for (size_t sc = 0; sc < scenes.size(); ++sc) {
                        if (how == 0) { // as bridge.js: commit the mutes, then queue each track
                            Json j = studio.song();
                            Json* tracks = j.find("tracks");
                            for (size_t t = 0; t < 8; ++t) tracks->at(t).set("mute", scenes[sc]["on"][t].integer(1) ? 0 : 1);
                            j.set("curScene", int(sc));
                            for (int t = 0; t < 8; ++t) studio.command({ Command::Queue, t, scenes[sc]["pats"][size_t(t)].integer(0) });
                            studio.setSong(std::move(j));
                        } else studio.launchScene(int(sc));
                        for (int bar = 0; bar < 4; ++bar) {
                            r.reset();
                            for (int b = 0; b < barBlocks; ++b) blk();
                            worst = std::min(worst, r.mainPeak);
                            if (r.mainPeak < 0.02 || !e.status().playing) ok = false;
                        }
                    }
                    char what[160];
                    std::snprintf(what, sizeof what, "scenes keep sounding: %s, %s, %s (quietest bar %.3f)", m ? "SONG" : "PATTERN", hostNames[h],
                                  how ? "launchScene" : "bridge commit + queue", worst);
                    check(ok, what);
                    e.clearHostClock();
                    studio.command({ Command::Stop });
                    for (int b = 0; b < 100; ++b) r.block(e);
                }
        studio.setSong(demo);
        studio.setTransport(0, 0, 0, -1);
    }
    if (sceneOnly >= 0) { std::printf("%s\n", failures ? "STELLATE 88 TEST FAILED" : "STELLATE 88 TEST PASSED"); return failures ? 1 : 0; }


    // ================================================================== STELLATE 88 v2: model, mangles, DSP-88, perform
    auto parsed = [](const std::string& s) { bool ok = false; return Json::parse(s, &ok); };
    auto mangle = [](const char* type, std::initializer_list<std::pair<const char*, double>> p, const char* text = nullptr) {
        Json m = Json::object();
        m.set("type", type);
        m.set("on", 1);
        Json pj = Json::object();
        for (const auto& kv : p) pj.set(kv.first, kv.second);
        if (text) pj.set("text", text);
        m.set("p", pj);
        return m;
    };
    // a song with track t's patterns replaced by one of len steps (notes given), mangles given
    auto withTrack = [&](int t, int len, Json notes, Json mangles) {
        Json j = parsed(song);
        j.set("swing", 50);
        Json& tr = j.find("tracks")->at(size_t(t));
        Json pat = Json::object();
        pat.set("name", "T"); pat.set("len", len); pat.set("notes", notes);
        Json pats = Json::array(); pats.push(pat);
        tr.set("patterns", pats); tr.set("cur", 0); tr.set("human", 0); tr.set("groove", 0); tr.set("div", 1);
        tr.set("follow", "OFF"); // (these test the mangles on notes as written; following the chords is tests/s88arrange.cpp's)
        if (Json* ps = tr.find("patterns")) for (auto& p : ps->items()) p.set("mangles", mangles); // (version 3: a pattern's)
        return j;
    };
    auto note = [](int s, int n, int l = 1, int v = 100) { Json x = Json::object(); x.set("s", s); x.set("n", n); x.set("l", l); x.set("v", v); return x; };

    // Host layout: sixteen tracks, six song controls, sixteen buses, master EQ, then tracks 17-32.
    {
        bool ok = P_MASTER == 240 && numParams == 538 && paramIndex("master") == 240
            && paramIndex("b1_level") == 246 && paramIndex("b1_vca") == 248 && paramIndex("b16_vca") == 293
            && paramIndex("masterEqHigh") == 297 && paramIndex("t17_level") == 298 && paramIndex("t1_mute") == 538;
        for (int t = 0; t < numTracks; ++t) {
            const std::string p = "t" + std::to_string(t + 1);
            const int at = t * 15 + (t < 16 ? 0 : 58);
            ok = ok && paramIndex(p + "_level") == at && paramIndex(p + "_eqLow") == at + 11 && paramIndex(p + "_eqHigh") == at + 14;
        }
        Json j = parsed(song);
        // The demo uses only part of the mixer. Parameters need real destinations.
        Json tracks = Json::array(), buses = Json::array();
        for (int t = 0; t < numTracks; ++t) tracks.push(Json::object());
        for (int b = 0; b < numBuses; ++b) buses.push(Json::object());
        j.set("tracks", tracks);
        j.set("buses", buses);
        char id[32], nm[32];
        for (int i = 0; i < numParams; ++i) {
            const ParamInfo p = paramInfo(i, id, nm);
            bool matches = paramIndex(p.id) == i;
            float v = std::round((p.min + (p.max - p.min) * 0.37f) * 100) / 100;
            if (i == P_REMIX_MODE || i == P_REMIX_LEN) v = std::round(v); // a choice from a list
            paramToJson(j, i, v);
            matches = matches && std::fabs(paramFromJson(j, i) - v) < 0.01f;
            Song s = songFromJson(j);
            paramToSong(s, i, v);
            matches = matches && std::fabs(paramFromSong(s, i) - v) < 0.01f;
            if (!matches) std::printf("     round-trip failed for %s (#%d)\n", id, i);
            ok &= matches;
        }
        paramInfo(5, id, nm);
        std::printf("     %d host parameters; #5 is %s \"%s\"\n", numParams, id, nm);
        check(ok, "every host parameter, a block for each of 16 tracks, the song's with its buses', then tracks 17 to 32, round-trip through the song and its JSON by id");
    }

    // the chord track
    {
        const auto p = parseProgression("i VI III VII", 9, "MINOR"); // A minor: Am F C G
        const auto q = parseProgression("Dm7 Bb C/E F#m7b5 I6 V7", 0, "MAJOR");
        bool ok = p.size() == 4 && p[0].root == 9 && p[0].tones[1] == 3 && p[1].root == 5 && p[1].tones[1] == 4 && p[2].root == 0 && p[3].root == 7;
        ok = ok && q.size() == 6 && q[0].root == 2 && q[0].n == 4 && q[0].tones[3] == 10 && q[1].root == 10 && q[2].root == 0 && q[2].bass == 4
             && q[3].root == 6 && q[3].tones[2] == 6 && q[4].root == 0 && q[4].bass == 4 && q[5].root == 7 && q[5].tones[3] == 10;
        check(ok, "the chord track reads Roman numerals (in the key's scale, inversions) and chord names (slash, m7b5)");
        Json j = withTrack(2, 32, Json::array(), Json::array());
        j.find("tracks")->at(2).find("patterns")->at(0).find("mangles")->push(mangle("PROGRESSION", { { "bars", 1 }, { "style", 0 }, { "low", 48 } }, "Dm7 Bb"));
        const Song S = songFromJson(j);
        int len = 0;
        const Json b = renderPattern(S, 2, 0, 0, -1, len);
        std::set<int> bar0, bar1;
        for (const auto& n : b.items()) (n["s"].integer() < 16 ? bar0 : bar1).insert(n["n"].integer() % 12);
        check(len == 32 && bar0 == std::set<int>({ 2, 5, 9, 0 }) && bar1 == std::set<int>({ 10, 2, 5 }), "PROGRESSION writes the chords' tones, a chord a bar");
    }

    // EUCLID: hits per cycle, against the bar too
    {
        Json j = withTrack(2, 48, Json::array(), Json::array());
        Json& ms = *j.find("tracks")->at(2).find("patterns")->at(0).find("mangles");
        ms.push(mangle("EUCLID", { { "steps", 12 }, { "hits", 7 }, { "note", 60 } }));
        const Song S = songFromJson(j);
        int len = 0;
        const Json b = renderPattern(S, 2, 0, 0, -1, len);
        int perCycle[4] = {};
        for (const auto& n : b.items()) perCycle[n["s"].integer() / 12]++;
        Json j2 = withTrack(0, 16, Json::array(), Json::array());
        j2.find("tracks")->at(0).find("patterns")->at(0).find("mangles")->push(mangle("EUCLID", { { "steps", 16 }, { "hits", 5 }, { "note", 38 } }));
        const Song S2 = songFromJson(j2);
        const Json b2 = renderPattern(S2, 0, 0, 0, -1, len);
        bool pad = b2.size() == 5;
        for (const auto& n : b2.items()) pad = pad && n["n"].integer() == 2;
        check(b.size() == 28 && perCycle[0] == 7 && perCycle[3] == 7, "EUCLID: 7 hits in every 12 steps, across 48");
        check(pad, "EUCLID on drums: 5 of 16, on the pad note 38 maps to (pad 3)");
    }

    // THEME and DEVELOP: the Stellate language
    {
        Json j = withTrack(5, 16, Json::array(), Json::array());
        j.set("key", 0); j.set("scale", "MAJOR");
        j.set("prog", Json::object()); j.set("progs", Json::array()); // no chord track: the cycle is the DEVELOP word's
        Json& ms = *j.find("tracks")->at(5).find("patterns")->at(0).find("mangles");
        ms.push(mangle("THEME", { { "note", 60 }, { "follow", 2 } }, "1-..5-..3-.21-.."));
        Song S = songFromJson(j);
        int len = 0;
        Json b = renderPattern(S, 5, 0, 0, -1, len);
        std::string got;
        for (const auto& n : b.items()) got += std::to_string(n["s"].integer()) + ":" + std::to_string(n["n"].integer()) + " ";
        std::printf("     THEME 1-..5-..3-.21-..: %s\n", got.c_str());
        bool ok = b.size() == 5 && b[0]["n"].integer() == 60 && b[0]["l"].integer() == 2 && b[1]["n"].integer() == 67 && b[2]["n"].integer() == 64 && b[3]["n"].integer() == 62 && b[4]["s"].integer() == 12;
        check(ok, "THEME plays degrees, holds and rests");
        ms.push(mangle("DEVELOP", { { "word", DW_BACKWARDS }, { "every", 1 }, { "on", 1 } }));
        S = songFromJson(j);
        b = renderPattern(S, 5, 0, 0, -1, len);
        check(b.size() == 5 && b[0]["n"].integer() == 60 && b[4]["n"].integer() == 60 && b[4]["s"].integer() == 14, "DEVELOP BACKWARDS plays the bar from its end");
        ms.at(1).find("p")->set("word", DW_FLIPPED);
        S = songFromJson(j);
        b = renderPattern(S, 5, 0, 0, -1, len);
        check(b.size() == 5 && b[1]["n"].integer() == 53, "DEVELOP FLIPPED turns the theme over about its first note");
        ms.at(1).find("p")->set("word", DW_UP);
        ms.at(1).find("p")->set("every", 2);
        ms.at(1).find("p")->set("on", 2);
        S = songFromJson(j);
        b = renderPattern(S, 5, 0, 0, -1, len);
        check(len == 32 && b.size() == 10 && b[0]["n"].integer() == 60 && b[5]["n"].integer() == 62, "DEVELOP UP on the second bar of two, and a bake covers the cycle");
        // the band's other words (docs/STELLATE88.md 28), every bar
        ms.at(1).find("p")->set("every", 1);
        ms.at(1).find("p")->set("on", 1);
        auto as = [&](int w) { ms.at(1).find("p")->set("word", w); S = songFromJson(j); return renderPattern(S, 5, 0, 0, -1, len); };
        b = as(DW_LANDS);
        check(b.size() == 1 && b[0]["n"].integer() == 60 && b[0]["l"].integer() == 16, "DEVELOP LANDS: the first note held to the bar's end");
        b = as(DW_CHUGS);
        bool chugs = b.size() == 8;
        for (const auto& n : b.items()) chugs = chugs && n["n"].integer() == 60 && n["s"].integer() % 2 == 0;
        check(chugs, "DEVELOP CHUGS: eighths on the lowest note");
        b = as(DW_SHORTER);
        check(b.size() == 4 && b[3]["s"].integer() == 11 && b[3]["l"].integer() == 5, "DEVELOP SHORTER: the last onset gone, the one before ringing on");
        b = as(DW_ANSWER);
        check(b.size() == 4 && b[2]["s"].integer() == 8 && b[2]["n"].integer() == 74, "DEVELOP ANSWER: the second half the first upside down about its last note");
        b = as(DW_OUT);
        check(b.size() == 0, "DEVELOP OUT: the bar rests");
    }

    // bake == playback: a pattern through random mangles, baked, and played
    {
        Json notes = Json::array();
        for (int s = 0; s < 16; s += 2) notes.push(note(s, 60 + (s % 5), 1, 90));
        Json ms = Json::array();
        ms.push(mangle("EUCLID", { { "steps", 16 }, { "hits", 5 }, { "note", 72 } }));
        ms.push(mangle("HARMONY", { { "interval", 5 }, { "chance", 50 } }));
        ms.push(mangle("THIN", { { "chance", 30 }, { "keep", 0 } }));
        ms.push(mangle("VELOCITY", { { "random", 40 } }));
        ms.push(mangle("ECHO", { { "time", 2 }, { "repeats", 1 } }));
        ms.push(mangle("DEVELOP", { { "word", DW_AGAIN }, { "every", 2 }, { "on", 2 } }));
        Json j = withTrack(2, 32, notes, ms);
        int len = 0;
        const Json b = renderPattern(songFromJson(j), 2, 0, 0, -1, len);
        studio.setSong(j.dump());
        studio.setTransport(0, 0, 0, -1);
        std::vector<NoteLogEntry> log;
        log.reserve(4096);
        e.noteLog = &log;
        studio.command({ Command::Play });
        const int blocks = int(32 * SR * 60 / 104 / 4 / BLOCK) + 2;
        for (int k = 0; k < blocks; ++k) r.block(e);
        e.noteLog = nullptr;
        studio.command({ Command::Stop });
        for (int k = 0; k < 50; ++k) r.block(e);
        std::vector<std::tuple<long, int, int>> played, baked;
        for (const auto& x : log) if (x.t == 2 && x.pos16 >= 0 && x.pos16 < 31.995) played.emplace_back(std::lround(x.pos16 * 100), x.n, x.v);
        for (const auto& n : b.items()) baked.emplace_back(long(n["s"].integer()) * 100 + n["o"].integer(), n["n"].integer(), n["v"].integer());
        std::sort(played.begin(), played.end());
        std::sort(baked.begin(), baked.end());
        std::printf("     baked %zu notes, played %zu\n", baked.size(), played.size());
        if (baked != played) {
            std::printf("     baked: "); for (auto& x : baked) std::printf("%ld/%d/%d ", std::get<0>(x), std::get<1>(x), std::get<2>(x));
            std::printf("\n     played: "); for (auto& x : played) std::printf("%ld/%d/%d ", std::get<0>(x), std::get<1>(x), std::get<2>(x));
            std::printf("\n");
        }
        check(!baked.empty() && baked == played, "BAKE is what playback plays (EUCLID HARMONY THIN VELOCITY ECHO DEVELOP)");
    }

    // live notes through the mangles: an ARP on held MIDI notes, a CHORD on a played note
    {
        Json ms = Json::array();
        ms.push(mangle("ARP", { { "mode", 0 }, { "rate", 1 }, { "oct", 1 }, { "gate", 50 } }));
        Json j = withTrack(5, 16, Json::array(), ms);
        studio.setSong(j.dump());
        for (int k = 0; k < 4; ++k) r.block(e);
        std::vector<NoteLogEntry> log;
        log.reserve(1024);
        e.noteLog = &log;
        MidiEvent on[3] = { { 0, 0x95, 64, 100 }, { 1, 0x95, 60, 100 }, { 2, 0x95, 67, 100 } };
        r.block(e, on, 3);
        for (int k = 0; k < int(SR * 60 / 104 * 2 / BLOCK); ++k) r.block(e); // two beats: 8 sixteenths
        MidiEvent off[3] = { { 0, 0x85, 64, 0 }, { 0, 0x85, 60, 0 }, { 0, 0x85, 67, 0 } };
        r.block(e, off, 3);
        const size_t n1 = log.size();
        for (int k = 0; k < 40; ++k) r.block(e);
        e.noteLog = nullptr;
        std::string seq;
        for (const auto& x : log) seq += std::to_string(x.n) + " ";
        std::printf("     ARP UP on 64 60 67 (stopped): %s\n", seq.c_str());
        bool ok = n1 >= 7 && log.size() == n1;
        // the first note is the one played; then the held notes, up, round and round
        for (size_t i = 3; i + 1 < n1 && ok; ++i) ok = (log[i].n == 60 && log[i + 1].n == 64) || (log[i].n == 64 && log[i + 1].n == 67) || (log[i].n == 67 && log[i + 1].n == 60);
        check(ok, "ARP: MIDI notes held play up in order on the step clock, and stop when let go");

        Json ms2 = Json::array();
        ms2.push(mangle("CHORD", { { "kind", 1 } }));
        j = withTrack(2, 16, Json::array(), ms2);
        j.set("key", 0); j.set("scale", "MAJOR");
        studio.setSong(j.dump());
        for (int k = 0; k < 4; ++k) r.block(e);
        log.clear();
        e.noteLog = &log;
        MidiEvent c1 { 0, 0x92, 62, 100 }, c2 { 0, 0x82, 62, 0 };
        r.block(e, &c1, 1);
        r.block(e);
        const Status stOn = e.status();
        r.block(e, &c2, 1);
        e.noteLog = nullptr;
        std::set<int> got;
        for (const auto& x : log) got.insert(x.n);
        check(got == std::set<int>({ 62, 65, 69, 72 }) && stOn.pool[2] > 0, "CHORD on a live MIDI note: Dm7 in C major");
        for (int k = 0; k < 100; ++k) r.block(e);
        check(e.status().pool[2] == 0 || e.status().activity[2][0] < 0.2f, "... and the chord's notes end with the key");
    }

    // the DSP-88 inserts (each as an older song's single `insert`): every one sounds, stays finite; the gate closes
    {
        // Beatlab's gate opens for half of each eighth note, alternating sixteenths.
        const struct { const char* name; const char* type; const char* params; } inserts[] = {
            { "gate", "BEATLAB", "[75,33,100,10,25,48,0,7,0,25,100,0,50]" },
            { "repeat", "BEATLAB", "[50,33,100,10,25,48,0,7,0,17,100,50,30]" },
            { "filter", "FILTERLAB", "[]" },
            { "drive", "FUZZLAB", "[]" },
            { "crush", "BEATLAB", "[50,33,100,10,25,48,0,7,0,58,50]" },
            { "pan", "BEATLAB", "[50,33,100,10,25,48,0,7,0,83,50]" }
        };
        for (int k = 0; k < 6; ++k) {
            Json j = withTrack(3, 16, Json::array(), Json::array());
            Json& tr = j.find("tracks")->at(3);
            Json pats = Json::array();
            Json pat = Json::object(); pat.set("name", "HOLD"); pat.set("len", 16);
            Json ns = Json::array(); ns.push(note(0, 50, 16, 100)); ns.push(note(0, 57, 16, 100));
            pat.set("notes", ns);
            pats.push(pat);
            tr.set("patterns", pats);
            Json ins = Json::object();
            ins.set("type", inserts[k].type);
            ins.set("p", parsed(inserts[k].params));
            ins.set("mix", 100);
            // an older song's single insert (the demo song's track has the list now: taken out, so the old key plays)
            auto& mem = tr.members();
            mem.erase(std::remove_if(mem.begin(), mem.end(), [](const auto& kv) { return kv.first == "inserts"; }), mem.end());
            tr.set("insert", ins);
            for (int t = 0; t < 8; ++t) if (t != 3) j.find("tracks")->at(size_t(t)).set("mute", 1);
            for (const char* list : { "fx", "buses" }) if (Json* l = j.find(list); l != nullptr && l->isArray()) for (auto& f : l->items()) f.set(list[0] == 'f' ? "ret" : "level", 0);
            studio.setSong(j.dump());
            studio.setTransport(0, 0, 0, -1);
            studio.command({ Command::Play });
            r.reset();
            // the gate: level on the even sixteenths against the odd ones
            double on = 0, offs = 0;
            const double sps = SR * 60 / 104 / 4;
            long sample = 0;
            for (int b = 0; b < int(SR * 4 / BLOCK); ++b) {
                r.block(e);
                for (int i = 0; i < BLOCK; ++i, ++sample) {
                    const double st = double(sample) / sps;
                    if (st < 8) continue;
                    const double fr = st - std::floor(st);
                    const double a = std::fabs(r.tr[6][size_t(i)]) + std::fabs(r.tr[7][size_t(i)]);
                    if (fr > 0.2 && fr < 0.6) ((long(st) % 2 == 0) ? on : offs) += a;
                }
            }
            char what[96];
            std::snprintf(what, sizeof what, "insert %s: sounds, finite (peak %.3f)", inserts[k].name, r.trackPeak[3]);
            check(insertTypeIndex(inserts[k].type) != INS_OFF && r.nonFinite == 0 && r.trackPeak[3] > 0.01, what);
            if (k == 0) {
                std::printf("     Beatlab gate: open steps %.1f, closed %.1f\n", on, offs);
                check(on > offs * 20, "Beatlab gate: its closed steps are silent");
            }
            studio.command({ Command::Stop });
            for (int b = 0; b < 100; ++b) r.block(e);
        }
    }

    // perform: a ramp over 1 BAR in musical time, at the host's tempo
    {
        studio.setSong(song);
        for (int b = 0; b < 4; ++b) r.block(e);
        for (int pass = 0; pass < 2; ++pass) {
            const double bpmH = pass ? 60 : 120;
            e.setHostClock(false, bpmH, 0); // the host stopped: its tempo, our free clock
            const int target = paramIndex("t3_level");
            Command c { Command::Ramp, target, 3 }; // 1 BAR
            const float from = e.current()->song.tracks[2].level, to = 0.f;
            c.x = to;
            studio.command(c);
            const double barSecs = 4 * 60 / bpmH;
            int blocks = int(barSecs / 2 * SR / BLOCK);
            for (int b = 0; b < blocks; ++b) { r.block(e); studio.idle(); }
            const float half = e.current()->song.tracks[2].level;
            for (int b = 0; b < blocks + 4; ++b) { r.block(e); studio.idle(); }
            const float end = e.current()->song.tracks[2].level;
            std::printf("     ramp T3 LEVEL over 1 BAR at %.0f bpm: %.1f at half a bar, %.1f after; song says %.1f\n", bpmH, half, end, studio.song()["tracks"][2]["level"].num());
            check(std::fabs(half - (from + to) / 2) < 8 && end == to && studio.song()["tracks"][2]["level"].num() == to,
                  pass ? "ramp: 1 BAR at 60 bpm takes 4 s" : "ramp: 1 BAR at 120 bpm takes 2 s, and lands in the song");
            studio.setSong(song);
            for (int b = 0; b < 4; ++b) r.block(e);
        }
        // STEP lands on the next sixteenth
        e.setHostClock(false, 120, 0);
        Command c { Command::Ramp, paramIndex("t1_cutoff"), 1 };
        c.x = 20;
        studio.command(c);
        r.block(e);
        const float before = e.current()->song.tracks[0].patch.cut;
        for (int b = 0; b < int(SR * 0.125 / BLOCK) + 2; ++b) r.block(e);
        check(before != 20 && e.current()->song.tracks[0].patch.cut == 20, "ramp STEP: the value lands on the next sixteenth");
        e.clearHostClock();
    }

    // the master stutter
    {
        studio.setSong(song);
        studio.setTransport(0, 0, 0, -1);
        studio.command({ Command::Play });
        for (int b = 0; b < 200; ++b) r.block(e);
        Command c { Command::Stutter, 1, 2 };
        c.x = 1;
        studio.command(c);
        r.reset();
        for (int b = 0; b < 200; ++b) r.block(e);
        const bool st1 = e.status().stutter;
        studio.command({ Command::Stutter, 0, 2 });
        for (int b = 0; b < 20; ++b) r.block(e);
        check(st1 && r.nonFinite == 0 && r.mainPeak > 0.05 && !e.status().stutter, "STUTTER: repeats while held, finite, and lets go");
        studio.command({ Command::Stop });
        for (int b = 0; b < 100; ++b) r.block(e);
    }

    // eight tracks at most (section 22): a song of 12 loads folded into 8, and MIDI channel 8 plays track 8
    {
        Json j = parsed(song);
        Json& tracks = *j.find("tracks");
        while (tracks.size() < 12) {
            Json tr = tracks.at(2);
            tr.set("name", "EXTRA " + std::to_string(tracks.size() + 1));
            tr.set("midiCh", int(tracks.size()) + 1);
            tracks.push(tr);
        }
        studio.setSong(j.dump());
        studio.setTransport(0, 0, 0, -1);
        studio.command({ Command::Play });
        r.reset();
        for (int b = 0; b < 300; ++b) r.block(e);
        const Status st = e.status();
        MidiEvent on { 0, 0x97, 60, 100 }, off { 0, 0x87, 60, 0 };
        e.follow = false;
        r.block(e, &on, 1);
        const int poolAfter = e.status().pool[7];
        r.block(e, &off, 1);
        e.follow = true;
        const Song folded = songFromJson(j);
        std::printf("     12 tracks: parsed %d, status %d, pool on ch 8 %d\n", folded.nTracks, st.nTracks, poolAfter);
        check(folded.nTracks == 12 && st.nTracks == 12 && poolAfter > 0, "a song of 12 tracks loads as 12, MIDI channel 8 to track 8");
        check(parsed(studio.statusJson(false))["meters"].size() == 13, "status: a meter per track, then the master");
        studio.command({ Command::Stop });
        for (int b = 0; b < 100; ++b) r.block(e);
        studio.setSong(song);
    }

    // the mangle table: every mangle's parameters in range, and the JSON the screen builds from
    {
        bool ok = true;
        for (int i = 0; i < MG_COUNT; ++i)
            for (int k = 0; k < MANGLES[i].np; ++k) ok = ok && MANGLES[i].p[k].def >= MANGLES[i].p[k].min && MANGLES[i].p[k].def <= MANGLES[i].p[k].max;
        const Json t = parsed(manglesTableJson());
        check(ok && t.size() == size_t(MG_COUNT) && t[2]["name"].str() == "ARP" && t[2]["params"][0]["list"].size() == 6, "the MANGLES table is complete and self-describing");
    }


    // every song in ui/songs/ plays: 8 bars, sound, no NaN (in SONG mode when it has an arrangement)
    {
        std::error_code ec;
        std::vector<std::string> files;
        const char* sd = std::getenv("S88_SONGS_DIR"); // (another folder of songs to try)
        for (const auto& f : std::filesystem::directory_iterator(sd ? std::string(sd) : ui + "/songs", ec))
            if (f.path().extension() == ".json") files.push_back(f.path().string());
        std::sort(files.begin(), files.end());
        for (const auto& f : files) {
            const std::string text = readFile(f);
            // (a song that asks for THE GM CARD plays with the card in: s88golden and s88gm play it so; here it is silent)
            if (text.find("\"gm\":1") != std::string::npos || text.find("\"gm\": 1") != std::string::npos) continue;
            Studio s2;
            s2.loadLibrary(meta, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
            s2.prepare(SR, BLOCK);
            bool isSong = false;
            const Json sj = Json::parse(text, &isSong);
            if (!isSong || !sj["tracks"].isArray()) continue; // (an index, not a song)
            const bool ok = s2.setSong(text);
            bool anyNotes = false;
            for (const auto& t : sj["tracks"].items()) {
                anyNotes = anyNotes || t["mangles"].size() > 0;
                for (const auto& pt : t["patterns"].items()) anyNotes = anyNotes || pt["notes"].size() > 0;
            }
            Engine& e2 = s2.engine();
            const bool song = s2.song()["sections"].size() > 0 || s2.song()["clips"].size() > 0;
            s2.setTransport(song ? 1 : 0, 0, 0, -1);
            s2.command({ Command::Play });
            Render r2;
            const double bpm2 = s2.song()["bpm"].num(120);
            const int blocks2 = int(8 * 4 * 60 / bpm2 * SR / BLOCK);
            for (int b = 0; b < blocks2; ++b) { r2.block(e2); if (b % 16 == 0) s2.idle(); }
            const std::string name = f.substr(f.find_last_of('/') + 1);
            char what[200];
            std::snprintf(what, sizeof what, "song %s: 8 bars in %s mode, peak %.3f", name.c_str(), song ? "SONG" : "PATTERN", r2.mainPeak);
            check(ok && r2.nonFinite == 0 && (r2.mainPeak > 0.02 || !anyNotes), what);
        }
        std::printf("     %zu songs in ui/songs\n", files.size());
    }


    // A host loops a 2-bar region at 128 bpm: the engine follows the jumps, keeps playing, and an ARP on live MIDI
    // runs at the host's tempo; when the host stops, the notes end
    {
        studio.setSong(song);
        studio.setTransport(0, 0, 0, -1);
        double pos = 0;
        const double bpmH = 128, inc = BLOCK / (SR * 60 / bpmH / 4);
        bool ok = true;
        double maxPos = 0;
        r.reset();
        for (int b = 0; b < int(SR * 12 / BLOCK); ++b) {
            e.setHostClock(true, bpmH, pos);
            r.block(e);
            pos += inc;
            if (pos >= 32) pos -= 32; // the loop brace
            const Status st = e.status();
            ok = ok && st.playing && std::fabs(st.bpm - bpmH) < 1e-6;
            maxPos = std::max(maxPos, st.posSteps);
        }
        check(ok && maxPos < 33 && r.mainPeak > 0.05 && r.nonFinite == 0, "host loops: follows Live's loop and tempo, keeps playing");
        e.setHostClock(false, bpmH, pos);
        for (int b = 0; b < int(SR * 6 / BLOCK); ++b) r.block(e);
        int pool = 0;
        for (int t = 0; t < 8; ++t) pool += e.status().pool[t];
        check(!e.status().playing && pool == 0, "host stops: the engine stops and every note ends");
        e.clearHostClock();
    }

    // the song document round-trips through JSON
    {
        bool ok = false;
        const Json j = Json::parse(studio.songJson(true), &ok);
        check(ok && j["tracks"].size() == 9 && j["name"].str() == "RIVER", "song JSON round-trips");
    }

    std::printf("%s\n", failures ? "STELLATE 88 TEST FAILED" : "STELLATE 88 TEST PASSED");
    return failures ? 1 : 0;
}
