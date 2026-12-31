// THE GM CARD (docs/STELLATE88.md section 58): the 128 General MIDI programs and the GM drum kit from FluidR3
// (tools/make_gm_card.py), a card of companded samples put in from its files and taken out. Every program loads and
// sounds; a few are at their pitch; the drum kit is GM's map (36 the kick, 38 the snare, 42 the closed hat); the card's
// memory is its own, not the ROM's; out, its sounds are silent; a MIDI program change picks a program on the track.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Json.h"
#include <cmath>
#include <cstdio>
#include <cstdlib>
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
constexpr double SR = 48000;
constexpr int BLOCK = 256;
const char* DRY = "\"machine\":{\"dac\":\"CLEAN\"},\"master\":60,\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0}";
double rmsDb(const std::vector<float>& x, size_t a, size_t b) {
    double s = 0;
    b = std::min(b, x.size());
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return 10 * std::log10(s / double(std::max<size_t>(1, b - a)) + 1e-20);
}
// the fundamental: the strongest partial within 80 cents of where it should be (a Hann-windowed DFT, a cent a step:
// an organ's sub-octave ranks or a piano's stretched upper partials do not move it)
double f0(const std::vector<float>& x, size_t a, size_t n, double guess) {
    double best = -1, bf = guess;
    for (int c = -80; c <= 80; ++c) {
        const double f = guess * std::pow(2.0, c / 1200.0), w = 2 * 3.141592653589793 * f / SR;
        double re = 0, im = 0;
        for (size_t i = 0; i < n; ++i) {
            const double h = 0.5 - 0.5 * std::cos(2 * 3.141592653589793 * double(i) / double(n)), v = x[a + i] * h;
            re += v * std::cos(w * double(i)); im -= v * std::sin(w * double(i));
        }
        if (re * re + im * im > best) { best = re * re + im * im; bf = f; }
    }
    return bf;
}
// the spectrum's centre of a stretch, Hz (by zero crossings: enough to tell a hat from a kick)
double brightness(const std::vector<float>& x, size_t a, size_t b) {
    int z = 0;
    for (size_t i = a + 1; i < std::min(b, x.size()); ++i) z += (x[i - 1] < 0) != (x[i] < 0);
    return z * SR / 2 / double(b - a);
}
} // namespace

int main() {
    std::string ui = "ui";
    for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/cards/gm.json")) { ui = d; break; }
    const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav");
    Studio st;
    st.prepare(SR, BLOCK);
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.readAsset = [&](const std::string& path, std::vector<uint8_t>& out) {
        const std::string b = readFile(ui + "/" + path);
        out.assign(b.begin(), b.end());
        return !b.empty();
    };
    Engine& e = st.engine();
    const size_t libSamples = st.bank().samples.size(), romBytes0 = st.bank().romSampleBytes;
    const long romUsed0 = st.memory().used[MEM_ROM];
    bool handled = false;
    auto call = [&](const char* cmd, Json args) { return st.call(cmd, args, handled); };
    auto args = [](std::initializer_list<Json> xs) { Json a = Json::array(); for (const auto& x : xs) a.push(x); return a; };

    // ---------------------------------------------------------------- in
    const Json in = call("card", args({ Json("GM"), Json(1) }));
    const Json cards = call("cards", Json::array());
    const Json& gm = cards["GM"];
    std::printf("     THE GM CARD in: %d samples, %.2f MB on the card, %zu programs, %zu drums\n", int(gm["samples"].integer(0)), gm["bytes"].num(0) / 1e6, gm["programs"].size(), gm["drums"]["notes"].size());
    check(in["in"].num(0) != 0 && gm["programs"].size() == 128 && gm["drums"]["notes"].size() >= 47 && st.bank().samples.size() == libSamples + size_t(gm["samples"].integer(0)),
          "the card goes in from its files: 128 programs and the drum kit, its samples after the library's");
    check(st.bank().romSampleBytes == romBytes0 && st.memory().used[MEM_ROM] == romUsed0, "its memory is its own: the 16 MB ROM's tally is as it was");
    {
        const Json b = st.budgetJson();
        bool listed = false;
        for (const auto& c : b["cards"].items()) if (c["name"].str("") == "GM") listed = c["samples"].integer(0) == gm["samples"].integer(0) && std::fabs(c["bytes"].num(0) - gm["bytes"].num(0)) < 1;
        check(listed, "the budget lists it among the cards, at its own size (a byte a frame)");
    }

    // ---------------------------------------------------------------- every program sounds
    auto play = [&](const Json& patch, int note, int vel, double secs, int mode = 0) {
        const std::string song = "{\"v\":5,\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":" + std::to_string(mode) + ",\"level\":100,\"patch\":" + patch.dump() + "}]," + DRY + "}";
        if (!st.setSong(song)) std::printf("bad song\n");
        e.allOff();
        std::vector<float> L(BLOCK), R(BLOCK), out;
        for (int b = 0; b < int(0.05 * SR / BLOCK); ++b) e.process(L.data(), R.data(), nullptr, BLOCK);
        e.noteOn(0, note, vel);
        for (int b = 0; b < int(secs * SR / BLOCK); ++b) { e.process(L.data(), R.data(), nullptr, BLOCK); out.insert(out.end(), L.begin(), L.end()); }
        e.noteOff(0, note);
        return out;
    };
    int quiet = 0;
    double lowest = 0;
    std::string lowestName;
    for (int p = 0; p < 128; ++p) {
        const Json pa = st.gmPatch(p, Json::object());
        const int note = p >= 120 ? 60 : p / 8 == 4 ? 40 : 60;
        const auto x = play(pa, note, 100, p == 119 ? 1.5 : 0.5); // (the REVERSE CYMBAL swells for a second and a half)
        const double db = rmsDb(x, 0, x.size());
        if (db < -45) { ++quiet; std::printf("     quiet: %d %s %.1f dB\n", p + 1, pa["name"].str("").c_str(), db); }
        if (p == 0 || db < lowest) { lowest = db; lowestName = pa["name"].str(""); }
    }
    std::printf("     the quietest program over its first half second: %s, %.1f dB RMS\n", lowestName.c_str(), lowest);
    check(quiet == 0, "every one of the 128 programs loads and sounds (above -45 dB RMS over a note's first half second)");

    // ---------------------------------------------------------------- at their pitch
    {
        struct P { int p, note; } ps[] = { { 0, 69 }, { 16, 69 }, { 24, 57 }, { 40, 69 }, { 48, 69 }, { 56, 69 }, { 73, 81 }, { 80, 69 } };
        int right = 0, n = 0;
        for (const auto& q : ps) {
            const auto x = play(st.gmPatch(q.p, Json::object()), q.note, 100, 0.6);
            const double want = 440 * std::pow(2.0, (q.note - 69) / 12.0), got = f0(x, size_t(0.2 * SR), size_t(0.3 * SR), want);
            const double cents = 1200 * std::log2(got / want);
            std::printf("     %-24s note %d: %.1f Hz (%+.0f cents)\n", st.gmPatch(q.p, Json::object())["name"].str("").c_str(), q.note, got, cents);
            ++n;
            right += std::fabs(cents) < 20;
        }
        check(right == n, "the programs play in tune: piano, organ, guitar, violin, strings, trumpet, flute, square lead within 20 cents");
    }

    // ---------------------------------------------------------------- the drum kit, by GM's notes
    {
        const Json kit = st.gmPatch(128, Json::object());
        const auto kick = play(kit, 36, 110, 0.3), snare = play(kit, 38, 110, 0.3), hat = play(kit, 42, 110, 0.3), crash = play(kit, 49, 110, 0.6);
        const double bk = brightness(kick, 0, size_t(0.1 * SR)), bs = brightness(snare, 0, size_t(0.1 * SR)), bh = brightness(hat, 0, size_t(0.1 * SR));
        std::printf("     GM DRUMS: kick %.1f dB (%.0f Hz), snare %.1f dB (%.0f Hz), closed hat %.1f dB (%.0f Hz), crash %.1f dB\n",
                    rmsDb(kick, 0, kick.size()), bk, rmsDb(snare, 0, snare.size()), bs, rmsDb(hat, 0, hat.size()), bh, rmsDb(crash, 0, crash.size()));
        const Bank& b = st.bank();
        const int g = b.findGroup("GM DRUMS");
        int rr = 0;
        const int s36 = b.pick(g, 36, 100, 0, rr, 0), s38 = b.pick(g, 38, 100, 0, rr, 0), s42 = b.pick(g, 42, 100, 0, rr, 0);
        check(g >= 0 && s36 != s38 && s38 != s42 && b.samples[size_t(s36)].lo == 36 && b.samples[size_t(s38)].lo == 38 && b.samples[size_t(s42)].lo == 42,
              "the drum kit is a zone a key: GM's 36, 38 and 42 are each their own drum");
        check(rmsDb(kick, 0, kick.size()) > -45 && rmsDb(snare, 0, snare.size()) > -40 && rmsDb(hat, 0, hat.size()) > -65 && rmsDb(crash, 0, crash.size()) > -50 && bk < bs && bs < bh,
              "they sound as GM's map says, at FluidR3's own balance: the kick lowest, the snare above it, the closed hat brightest");
    }

    // ---------------------------------------------------------------- a MIDI program change picks a program
    {
        const std::string song = "{\"v\":5,\"bpm\":120,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"midiCh\":1,\"level\":100,\"patch\":{\"name\":\"X\",\"ops\":[{\"type\":\"OSC\"}]}},"
                                 "{\"name\":\"B\",\"mode\":0,\"midiCh\":10,\"level\":100,\"patch\":{\"name\":\"Y\",\"ops\":[{\"type\":\"OSC\"}]}},"
                                 "{\"name\":\"C\",\"mode\":3,\"midiCh\":3,\"level\":100}]," + std::string(DRY) + "}";
        st.setSong(song);
        const int v0 = st.songVersion();
        std::vector<float> L(BLOCK), R(BLOCK);
        MidiEvent ev[3] = { { 0, 0xC0, 24, 0 }, { 0, 0xC9, 5, 0 }, { 0, 0xC2, 40, 0 } }; // channel 1 to NYLON, channel 10 (drums), channel 3 (a DRUMS track: not a program's)
        e.process(L.data(), R.data(), nullptr, BLOCK, ev, 3);
        st.idle();
        const Json& tr = st.song()["tracks"];
        const std::string a = tr[0]["patch"]["ops"][0]["sample"].str(""), b = tr[1]["patch"]["ops"][0]["sample"].str("");
        std::printf("     program change: channel 1 -> %s, channel 10 -> %s (song version %d -> %d)\n", a.c_str(), b.c_str(), v0, st.songVersion());
        check(a == "GM 025 ACOUSTIC GUITAR (NYLON)" && b == "GM DRUMS" && tr[2]["mode"].integer(0) == 3 && !tr[2]["patch"]["ops"][0]["sample"].isString() && st.songVersion() > v0,
              "a MIDI program change on a channel puts that GM program on its track (channel 10: the drum kit; a DRUMS track keeps its pads)");
        check(!call("gmProgram", args({ Json(2), Json(3) })).num(0) && call("gmProgram", args({ Json(0), Json(73) })).num(0) && st.song()["tracks"][0]["patch"]["ops"][0]["sample"].str("") == "GM 074 FLUTE",
              "gmProgram: a program by number on a track; refused on a DRUMS track");
    }

    // ---------------------------------------------------------------- out, and in again
    {
        const Json pa = st.gmPatch(0, Json::object());
        call("card", args({ Json("GM"), Json(0) }));
        const auto x = play(pa, 60, 100, 0.4);
        const Json c = call("cards", Json::array());
        std::printf("     card out: %zu samples (the library's %zu), GRAND PIANO's sound %.1f dB\n", st.bank().samples.size(), libSamples, rmsDb(x, 0, x.size()));
        check(st.bank().samples.size() == libSamples && !c.has("GM") && rmsDb(x, 0, x.size()) < -60 && !st.gmProgram(0, 3), "out: its samples go, a sound of the card's is silent (not another sample), no program can be picked");
        const Json again = call("card", args({ Json("GM"), Json(1) }));
        const auto y = play(pa, 60, 100, 0.4);
        check(again["in"].num(0) != 0 && st.bank().samples.size() == libSamples + size_t(again["samples"].integer(0)) && rmsDb(y, 0, y.size()) > -45, "in again: the same sound plays");
        call("card", args({ Json("GM"), Json(1) }));
        check(st.bank().samples.size() == libSamples + size_t(again["samples"].integer(0)), "put in twice, it is there once");
    }
    {
        Studio no;
        no.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        const Json r = no.call("card", args({ Json("GM"), Json(1) }), handled);
        check(r["error"].isString() && !no.cardIn("GM"), "without the card's files (no reader): an error that says so, nothing put in");
    }
    std::printf("%s\n", failures ? "FAILED" : "all passed");
    return failures ? 1 : 0;
}
