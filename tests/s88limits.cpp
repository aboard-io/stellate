// LIMITS (src/stellate88/SongLimits.h): each limit as a song sets it, and free, as a
// song with none is. s88limits --js prints the presets as ui/model.js has them (tests/commands/limits.js compares).
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const char* what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what); if (!ok) ++failures; }

const char* const SAW = "{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":80,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":200}},{\"type\":\"OSC\",\"wave\":2,\"level\":40,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":200}}]}";
const char* const SINE = "{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":50}}]}";
std::string song(int tracks, const char* patch, const std::string& extra, const std::string& track = "") {
    std::string s = "{\"v\":5,\"bpm\":120,\"master\":60,\"tracks\":[";
    for (int t = 0; t < tracks; ++t) s += std::string(t ? "," : "") + "{\"mode\":0,\"level\":80,\"patch\":" + patch + track + "}";
    return s + "],\"mix\":{\"limiter\":0,\"glue\":0,\"tape\":0,\"monoBass\":0,\"comp\":0}" + extra + "}";
}
struct Rig {
    Studio st;
    std::vector<float> L, R;
    Rig() : L(256), R(256) { st.prepare(48000, 256); }
    std::vector<float> run(int blocks) {
        std::vector<float> out;
        for (int b = 0; b < blocks; ++b) { st.engine().process(L.data(), R.data(), nullptr, 256); out.insert(out.end(), L.begin(), L.end()); }
        return out;
    }
    Json call(const char* cmd, const char* args = "[]") { bool handled = false; return st.call(cmd, Json::parse(args), handled); }
};
int stolen(const Status& s) { int n = 0; for (auto x : s.stolen) n += int(x); return n; }
// many notes on every track: the most that sounded, the slots, the notes taken
struct Heavy { int voices = 0, slots = 0, stolen = 0; std::vector<float> out; };
Heavy heavy(const std::string& extra, int tracks = 8, int notes = 24, const char* patch = SAW) {
    Rig r;
    r.st.setSong(song(tracks, patch, extra));
    r.run(2);
    Heavy h;
    for (int k = 0; k < notes; ++k) {
        for (int t = 0; t < tracks; ++t) r.st.engine().noteOn(t, 36 + k * 2, 60 + k * 2);
        const auto x = r.run(3);
        h.out.insert(h.out.end(), x.begin(), x.end());
        const Status s = r.st.engine().status();
        h.voices = std::max(h.voices, s.voices); h.slots = std::max(h.slots, s.slots); h.stolen = stolen(s);
    }
    return h;
}
double level(const std::vector<float>& x, double hz) {
    double c = 0, s = 0;
    for (size_t i = 0; i < x.size(); ++i) { const double w = 2 * PI * hz * double(i) / 48000; c += x[i] * std::cos(w); s += x[i] * std::sin(w); }
    return 20 * std::log10(std::max(1e-9, 2 * std::sqrt(c * c + s * s) / double(x.size())));
}
std::vector<float> tone(const std::string& extra, int note) {
    Rig r;
    r.st.setSong(song(1, SINE, extra));
    r.run(2); r.st.engine().noteOn(0, note, 120); r.run(40);
    return r.run(188);
}
} // namespace

int main(int argc, char** argv) {
    if (argc > 1 && std::strcmp(argv[1], "--js") == 0) {
        for (int i = 0; i < numLimitPresets; ++i) std::printf("%s\t%s\t%s\n", LIMIT_PRESETS[i].name, LIMIT_PRESETS[i].about, LIMIT_PRESETS[i].json);
        return 0;
    }
    { // ---- voices and operators
        const Heavy pool = heavy(",\"limits\":{\"operators\":256}");
        std::printf("     operators 256: %d notes, %d operators, %d taken\n", pool.voices, pool.slots, pool.stolen);
        check(pool.slots <= 256 && pool.slots > 240 && pool.stolen > 0, "operators 256: shared by the tracks, the rest taken");
        const Heavy open = heavy("", 8, 20), empty = heavy(",\"limits\":{}", 8, 20), sixteen = heavy(",\"limits\":{}", 16, 16);
        std::printf("     free: %d notes, %d operators, %d taken; on 16 tracks %d notes\n", open.voices, open.slots, open.stolen, sixteen.voices);
        check(open.voices == 8 * 20 && open.slots == 8 * 20 * 2 && open.stolen == 0, "no limits: every note in the pool sounds, none taken");
        check(open.out == empty.out, "and limits {} is the same, bit for bit");
        check(sixteen.voices == 16 * 16 && sixteen.stolen == 0, "and on sixteen tracks");
        // Keep the original 24-note workload, including the notes beyond the shared pool.
        for (int tracks : {8, 16}) {
            const int seats = tracks == 8 ? 160 : 256;
            const Heavy over = heavy("", tracks);
            check(over.voices == seats && over.slots == seats * 2 && over.stolen == tracks * 24 - seats,
                  "24 keys per track: one steal per excess key, no repeated searches counted");
            check(over.out == heavy(",\"limits\":{}", tracks).out, "empty limits also agree under overload");
        }
        std::string longTail = SAW;
        longTail.replace(longTail.find("\"r\":200"), 7, "\"r\":4000");
        const Heavy ringing = heavy("", 8, 24, longTail.c_str());
        check(ringing.voices == 192 && ringing.stolen == 0, "eight long-release tracks keep all 24 keys");
        const Heavy capped = heavy("", 16, 24, longTail.c_str());
        check(capped.voices == 256 && capped.stolen == 128, "sixteen long-release tracks share the same cap");
        const Heavy few = heavy(",\"limits\":{\"voices\":5}"), one = heavy(",\"limits\":{\"voices\":1}"), ops = heavy(",\"limits\":{\"operators\":7}");
        check(few.voices == 5 && one.voices == 1 && few.stolen > 0, "voices 5, and 1: never more sound at once");
        check(ops.slots <= 7 && ops.slots >= 6, "operators 7: three notes of two");
    }
    { // An unseated four before a partly occupied four on the same track.
        Rig r;
        r.st.setSong(song(8, SINE, ""));
        r.run(2);
        auto& e = r.st.engine();
        for (int t = 0; t < 8; ++t)
            for (int k = 0; k < (t == 0 ? 6 : t == 1 ? 32 : 20); ++k) e.noteOn(t, 40 + k, 90);
        r.run(4);
        for (int k = 0; k < 4; ++k) e.noteOff(0, 40 + k);
        r.run(80);
        e.noteOn(2, 70, 90); // borrows track zero's first four
        r.run(2);
        e.noteOn(0, 72, 90); // still two places in its second four
        r.run(2);
        const Status s = e.status();
        check(s.voices == 156 && stolen(s) == 0, "a hole before a free seat costs no note");
    }
    { // ---- tracks
        Rig r;
        r.st.setSong(song(4, SAW, ",\"limits\":{\"tracks\":2}"));
        r.run(2);
        check(r.st.engine().noteOn(1, 60, 100) >= 0 && r.st.engine().noteOn(2, 60, 100) < 0 && r.st.engine().noteOn(3, 60, 100) < 0, "tracks 2: the third and fourth take no notes");
        Song s = songFromJson(r.st.song());
        paramToSong(s, P_MUTE + 3, 0);
        check(s.nTracks == 4 && s.tracks[3].mute == 1, "they stay in the song, and a mute lifted live does not open them");
        const Json j = r.call("limits");
        check(j["silent"].size() == 2 && j["silent"][size_t(0)].integer(0) == 2 && j["over"][size_t(0)].str("") == "tracks" && j["use"]["tracks"]["used"].integer(0) == 4, "and limits says which");
    }
    { // ---- effects
        const std::string hall = ",\"inserts\":[{\"type\":\"FUZZLAB\",\"p\":[50,50,50,50]},{\"type\":\"FILTERLAB\",\"p\":[50,50,50,50]}]";
        Rig r;
        r.st.setSong(song(4, SAW, ",\"limits\":{\"effects\":1}", hall));
        r.run(2);
        const int off = r.st.engine().status().dspBypassed;
        r.st.setSong(song(4, SAW, ",\"limits\":{}", hall));
        r.run(2);
        check(off == 8 && r.st.engine().status().dspBypassed == 0, "effects 1: no insert fits; free: they all do");
    }
    { // ---- the rate and the bits
        const double f = 440 * std::pow(2, (99 - 69) / 12.0); // 2489 Hz
        const auto full = tone(",\"limits\":{}", 99), same = tone("", 99), high = tone(",\"limits\":{\"rate\":96000,\"bits\":24}", 99);
        check(full == same && full == high, "a rate past the engine's and 24 bits change nothing");
        const auto low = tone(",\"limits\":{\"rate\":4000}", 99), held = tone(",\"limits\":{\"rate\":8000,\"converter\":\"LADDER\"}", 99), clean = tone(",\"limits\":{\"rate\":8000}", 99);
        std::printf("     2489 Hz: %.1f dB; at 4 kHz %.1f; the image of 8 kHz held %.1f, clean %.1f\n", level(full, f), level(low, f), level(held, 8000 - f), level(clean, 8000 - f));
        check(level(low, f) < level(full, f) - 24, "rate 4000: a tone past half of it goes");
        check(std::fabs(level(clean, f) - level(full, f)) < 0.5 && level(clean, 8000 - f) < -90, "rate 8000, CLEAN: the tone below stays, with no image");
        check(level(held, 8000 - f) > level(held, f) - 12, "with a converter that holds, its image is heard");
        bool grid = true, more = false;
        for (float v : tone(",\"limits\":{\"bits\":6}", 60)) { const float q = v * 32; grid = grid && std::fabs(q - std::round(q)) < 1e-4f; more = more || std::fabs(q) > 1.5f; }
        check(grid && more, "bits 6: every sample is one of 64 levels");
    }
    { // ---- memory
        Rig r;
        r.st.setSong(song(1, SAW, ",\"limits\":{\"memory\":64}"));
        const std::vector<float> second(32000, 0.1f);
        const int a = r.st.importSample(second.data(), second.size(), 32000, "A"), b = r.st.importSample(second.data(), second.size(), 32000, "B");
        const Json j = r.call("limits");
        const size_t left = r.st.sampleRoom();
        r.st.setSong(song(1, SAW, ",\"limits\":{}"));
        std::printf("     64 KB: %d and %d, %.0f KB used, room for %zu samples; free %zu\n", a, b, j["use"]["memory"]["used"].num(0), left, r.st.sampleRoom());
        check(j["use"]["memory"]["used"].num(0) <= 64 && left < 1000 && r.st.sampleRoom() == size_t(32000 * sampleSecsFree), "memory 64 KB is full after a second of sound; free, ten minutes fit");
    }
    { // ---- the command
        Rig r;
        r.st.setSong(song(3, SAW, ",\"buses\":[{\"level\":80}]"));
        Json j = r.call("limits");
        check(j["limits"].isObject() && j["limits"].size() == 0 && j["presets"].size() == size_t(numLimitPresets), "limits: a song without any has none");
        j = r.call("limits", "[{\"voices\":8}]");
        check(j["limits"].size() == 1 && j["limits"]["voices"].integer(0) == 8 && r.st.song()["limits"]["voices"].integer(0) == 8, "limits {voices: 8}: set in the song, and nothing else");
        j = r.call("limits", "[{\"operators\":0,\"effects\":null,\"memory\":0,\"voices\":1e99}]");
        check(j["limits"].size() == 1 && j["limits"]["voices"].integer(0) == 2 * numTracks * numVoices, "0 and null free one; a number out of range is held to it");
        j = r.call("limits", "[\"3 VOICES\"]");
        check(j["limits"].size() == 2 && j["limits"]["tracks"].integer(0) == 3, "a preset is the whole of it");
        const std::string before = r.st.song().dump();
        check(!r.call("limits", "[\"NOPE\"]").isObject() && r.st.song().dump() == before, "no such preset: refused, nothing changed");
        j = r.call("limits", "[{\"converter\":\"8-BIT\"}]");
        check(songFromJson(r.st.song()).machine.dac == DAC_8BIT, "the converter");
        bool ok = true;
        for (int i = 0; i < numLimitPresets; ++i) ok = ok && limitsClean(Json::parse(LIMIT_PRESETS[i].json)).dump() == Json::parse(LIMIT_PRESETS[i].json).dump();
        check(ok, "every preset is what the engine reads, in range");
    }
    { // slots: the operators of a patch past the limit
        const std::string env = ",\"env\":{\"a\":1,\"d\":100,\"s\":100,\"r\":100}}";
        const std::string two = "{\"algo\":11,\"filter\":0,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":60" + env + ",{\"type\":\"OSC\",\"wave\":0,\"level\":60,\"coarse\":7" + env + "]}";
        auto both = [&](const std::string& extra, int& used, int& slots) {
            Rig r; r.st.setSong(song(1, two.c_str(), extra)); r.run(2); r.st.engine().noteOn(0, 69, 120); r.run(40);
            used = r.call("limits")["use"]["slots"]["used"].integer(0); slots = r.st.engine().status().slots;
            const auto x = r.run(188); return std::make_pair(level(x, 440), level(x, 440 * std::pow(2, 7 / 12.0)));
        };
        int u0, u1, s0, s1;
        const auto all = both("", u0, s0), one = both(",\"limits\":{\"slots\":1}", u1, s1);
        check(all.second > -40 && one.second < all.second - 60 && std::fabs(all.first - one.first) < 0.1, "slots 1: the second operator is silent, the first as it was");
        check(u0 == 2 && u1 == 2 && s1 < s0, "the song still has two, and the voice costs less");
        Json d = Json::parse(song(1, two.c_str(), ",\"limits\":{\"slots\":1}"));
        Song e = songFromJson(d);
        check(patchesFromJson(e, d, { 0 }) && e.tracks[0].patch.ops[1].type == OP_OFF, "an edit to the patch alone keeps to it");
    }
    std::printf(failures ? "STELLATE 88 LIMITS TEST FAILED\n" : "STELLATE 88 LIMITS TEST PASSED\n");
    return failures ? 1 : 0;
}
