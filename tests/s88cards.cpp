// The ROM cards (roadmap 2b.5, section 41): instruments as wave cubes of 1024-point frames (tools/make_cube.py).
// A card's set loads as stored and is worked out only when a song plays it; it is not counted in the 16 MB ROM. Its
// long frames carry a low note's partials past the 128th harmonic, which 256 points cannot; played high it does not
// fold over; harder (Y) is brighter and later (Z) darker, as the recordings were; and the card's presets play.
#include <map>
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Json.h"
#include <cmath>
#include <complex>
#include <cstdio>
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
double et(double n) { return 440 * std::pow(2.0, (n - 69) / 12); }

// the power spectrum of x (a Hann window, a power of two long)
std::vector<double> spectrum(std::vector<float> x) {
    size_t n = 1;
    while (n * 2 <= x.size()) n *= 2;
    std::vector<std::complex<double>> a(n);
    for (size_t i = 0; i < n; ++i) a[i] = x[i] * (0.5 - 0.5 * std::cos(2 * M_PI * double(i) / double(n)));
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(a[i], a[j]);
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const std::complex<double> wl(std::cos(-2 * M_PI / double(len)), std::sin(-2 * M_PI / double(len)));
        for (size_t i = 0; i < n; i += len) {
            std::complex<double> w(1);
            for (size_t j = 0; j < len / 2; ++j) { const auto u = a[i + j], v = a[i + j + len / 2] * w; a[i + j] = u + v; a[i + j + len / 2] = u - v; w *= wl; }
        }
    }
    std::vector<double> p(n / 2);
    for (size_t i = 0; i < n / 2; ++i) p[i] = std::norm(a[i]);
    return p;
}
double hzOfBin(size_t b, size_t n) { return double(b) * SR / double(n); }
} // namespace

int main() {
    std::string ui = "ui";
    for (const char* d : { "ui", "../ui", "../../ui" }) if (std::ifstream(std::string(d) + "/tables.json")) { ui = d; break; }
    const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav"), lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav");

    // ---------------------------------------------------------------- the card as stored
    {
        auto rom = loadTableRom(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
        int cards = 0, waiting = 0;
        int piano = 0;
        std::map<std::string, int> per;
        int sung = 0; // (the singer's SUNG VOWEL CUBE, 8 x 5 x 5, on VOICES: section 47)
        for (const auto& s : rom->sets) if (!s.card.empty()) {
            ++cards; ++per[s.card];
            if (!s.ready() && s.pts == 1024 && s.dims[0] == 8 && s.dims[1] == 4 && s.dims[2] == 8) ++waiting;
            if (s.name == "SUNG VOWEL CUBE" && s.card == "VOICES" && !s.ready() && s.pts == 1024 && s.dims[0] == 8 && s.dims[1] == 5 && s.dims[2] == 5) ++sung;
        }
        piano = per["PIANO"];
        std::printf("     the cards: %d cubes (PIANO %d, GUITARS %d, WINDS %d, BRASS %d, STRINGS %d, VOICES %d), %d of them 8 x 4 x 8 of 1024 points and not yet worked out\n",
                    cards, per["PIANO"], per["GUITARS"], per["WINDS"], per["BRASS"], per["STRINGS"], per["VOICES"], waiting);
        check(cards == 35 && piano == 7 && per["GUITARS"] == 9 && per["WINDS"] == 6 && per["BRASS"] == 6 && per["STRINGS"] == 4 && per["VOICES"] == 3 && waiting == 34 && sung == 1,
              "the six cards: 34 instrument cubes (8 x 4 x 8) and the SUNG VOWEL CUBE (8 x 5 x 5), 1024-point frames, kept as stored until played");
        const WaveSet* g = rom->find("GRAND CUBE");
        g->ensure();
        check(g->ready() && g->nlev == 10 && g->size(0) == 4096 && g->raw && g->raw->size() == size_t(g->frames) * 256, "worked out: ten mip levels from 512 harmonics (4096 points), and a 256-point picture of each frame");
    }

    Studio st;
    st.prepare(SR, BLOCK);
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    Engine& e = st.engine();
    std::vector<float> L(BLOCK), R(BLOCK);
    // ---------------------------------------------------------------- an instrument imported (section 42): four of the
    // user's samples made two zones by two layers with sampleZone, their levels as given (an import is normalised)
    {
        Studio u;
        u.prepare(SR, BLOCK);
        u.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
        std::vector<int> idx;
        for (int k = 0; k < 4; ++k) {
            std::vector<float> x(32000);
            for (size_t i = 0; i < x.size(); ++i) x[i] = float(0.8 * std::sin(2 * 3.141592653589793 * (k < 2 ? 261.63 : 523.25) * double(i) / 32000));
            idx.push_back(u.importSample(x.data(), x.size(), 32000, "Z" + std::to_string(k)));
        }
        bool handled = false, all = true;
        for (int k = 0; k < 4; ++k) {
            Json args = Json::array(), o = Json::object();
            args.push(idx[size_t(k)]);
            o.set("group", "MY KEYS"); o.set("root", k < 2 ? 60 : 72); o.set("lo", k < 2 ? 0 : 67); o.set("hi", k < 2 ? 66 : 127);
            o.set("vel", 1 + k % 2); o.set("peak", k % 2 ? 0.9 : 0.3);
            Json lp = Json::array(); lp.push(16000); lp.push(32000); o.set("loop", lp);
            args.push(o);
            all = all && u.call("sampleZone", args, handled).integer(0) != 0;
        }
        Json bad = Json::array(); bad.push(0); bad.push(Json::object());
        const bool refused = u.call("sampleZone", bad, handled).integer(1) == 0; // (the ROM's own samples: not this)
        const Bank& b = u.bank();
        int rr = 0;
        const int lowSoft = b.pick(idx[0], 60, 20, 0, rr, 0), lowHard = b.pick(idx[0], 60, 120, 0, rr, 0), highHard = b.pick(idx[0], 80, 120, 0, rr, 0);
        float pk0 = 0, pk1 = 0;
        for (float v : *b.samples[size_t(idx[0])].data) pk0 = std::max(pk0, std::fabs(v));
        for (float v : *b.samples[size_t(idx[1])].data) pk1 = std::max(pk1, std::fabs(v));
        const Sample& s0 = b.samples[size_t(idx[0])];
        std::printf("     MY KEYS: middle C soft %d, hard %d, high hard %d; peaks %.2f and %.2f; loop %d..%d\n", lowSoft, lowHard, highHard, pk0, pk1, s0.loop, s0.loopEnd);
        check(all && refused && lowSoft == idx[0] && lowHard == idx[1] && highHard == idx[3] && std::fabs(pk0 - 0.3f) < 0.01f && std::fabs(pk1 - 0.9f) < 0.01f && s0.loop == 16000 && s0.loopEnd == 32000 && s0.group == "MY KEYS",
              "an imported instrument: sampleZone makes the user's samples zones and layers, at the levels given, looped; the ROM's own refused");
    }
    // ---------------------------------------------------------------- a card's sampled instrument: WARM GRAND, its
    // four recorded dynamics as velocity layers, on the PIANO card and not in the 16 MB ROM
    {
        const Bank& b = st.bank();
        const int first = b.findGroup("WARM GRAND");
        size_t cardBytes = 0, n = 0;
        bool allCard = true;
        for (const auto& s : b.samples) if (s.group == "WARM GRAND") { ++n; cardBytes += s.length() * 2; allCard = allCard && s.card == "PIANO"; }
        int zones = 0, layered = 0;
        if (first >= 0) { const SampleGroup& g = b.groups[size_t(b.samples[size_t(first)].groupIndex)]; zones = int(g.zones.size()); for (const auto& z : g.zones) layered += z.layers.size() == 4; }
        int rr = 0, soft = b.pick(first, 60, 20, 0, rr, 0), hard = b.pick(first, 60, 120, 0, rr, 0);
        std::printf("     WARM GRAND: %zu samples, %d zones (%d with four layers), %zu bytes on the card; middle C soft %d, hard %d\n", n, zones, layered, cardBytes, soft, hard);
        check(first >= 0 && n == 32 && allCard && zones == 8 && layered == 8 && soft != hard && b.samples[size_t(soft)].vel == 1 && b.samples[size_t(hard)].vel == 4,
              "WARM GRAND: eight zones by four recorded dynamics, on the PIANO card; the velocity picks the layer");
        check(b.romSampleBytes + cardBytes == (lw.size() - 44), "the card's samples are not in the ROM's tally (" + std::to_string(b.romSampleBytes) + " bytes in it)");
    }
    auto play = [&](const std::string& patch, int note, int vel, double from, double secs) {
        const std::string song = "{\"v\":2,\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":0,\"level\":100,\"patch\":" + patch + "}]," + DRY + "}";
        if (!st.setSong(song)) std::printf("bad song\n");
        e.allOff();
        for (int b = 0; b < int(0.3 * SR / BLOCK); ++b) e.process(L.data(), R.data(), nullptr, BLOCK);
        std::vector<float> out;
        e.noteOn(0, note, vel);
        for (int b = 0; b < int((from + secs) * SR / BLOCK); ++b) { e.process(L.data(), R.data(), nullptr, BLOCK); out.insert(out.end(), L.begin(), L.end()); }
        e.noteOff(0, note);
        return std::vector<float>(out.begin() + long(from * SR), out.end());
    };
    // one frame of the cube held still: X, Y and Z fixed (the operator's own point), no envelope moving the timbre
    auto still = [](const char* table, int x, int y, int z) {
        return std::string("{\"name\":\"C\",\"algo\":11,\"filter\":0,\"level\":80,\"ops\":[{\"type\":\"TABLE\",\"table\":\"") + table + "\",\"pos\":" + std::to_string(x) +
               ",\"posY\":" + std::to_string(y) + ",\"posZ\":" + std::to_string(z) + ",\"vel\":0,\"env\":{\"a\":0,\"d\":400,\"s\":100,\"r\":5}}]}";
    };
    {
        const auto ok = st.memory();
        check(ok.used[MEM_ROM] <= romBytes, "the card is not counted in the 16 MB ROM (" + std::to_string(ok.used[MEM_ROM]) + " bytes used)");
    }

    // ---------------------------------------------------------------- the long frames: a low note's partials past the 128th
    {
        const int note = 24; // the cube's lowest register, C1 (32.7 Hz): its 128th harmonic is 4.2 kHz
        const auto x = play(still("GRAND CUBE", 0, 127, 0), note, 100, 0.1, 0.7);
        const auto p = spectrum(x);
        double all = 0, past = 0;
        for (size_t b = 1; b < p.size(); ++b) { all += p[b]; if (hzOfBin(b, p.size() * 2) > et(note) * 130) past += p[b]; }
        std::printf("     GRAND CUBE at C1, hard, the strike: %.1f dB of its energy above the 128th harmonic (%.0f Hz)\n", 10 * std::log10(past / all + 1e-30), et(note) * 130);
        check(past / all > 1e-4, "1024-point frames: a low hard piano note has partials past the 128th harmonic (more than -40 dB of it there)");
    }
    // ---------------------------------------------------------------- played high, nothing folds over (under 16 kHz: a level
    // keeps harmonics to 1.2x Nyquist, whose folds land above 19 kHz, as the 256-point sets always have)
    {
        const int note = 100; // 2637 Hz: the low register's frame (hundreds of harmonics) played far up
        auto clean = [&](const std::string& patch) {
            const auto p = spectrum(play(patch, note, 100, 0.1, 0.7));
            const size_t n = p.size() * 2;
            double harm = 0, off = 0;
            for (size_t b = 1; b < p.size() && hzOfBin(b, n) < 16000; ++b) {
                const double h = hzOfBin(b, n) / et(note), d = std::fabs(h - std::round(h)) * et(note);
                if (d < 30) harm += p[b]; else if (d > 80) off += p[b];
            }
            return 10 * std::log10(harm / (off + 1e-30));
        };
        const double cube = clean(still("GRAND CUBE", 0, 127, 0)), classic = clean(still("ANALOG CUBE", 0, 127, 0));
        std::printf("     the low frame played at %.0f Hz: off the harmonics (under 16 kHz) %.1f dB down; a 256-point set's: %.1f dB\n", et(note), cube, classic);
        check(cube > 60 || cube > classic - 3, "no aliasing: a 512-harmonic frame played at 2.6 kHz is as clean as the 256-point sets");
    }
    // ---------------------------------------------------------------- Y and Z mean what they say
    auto centroid = [&](const std::vector<float>& x, double f0) {
        const auto p = spectrum(x);
        double s = 0, w = 0;
        for (size_t b = 1; b < p.size(); ++b) { const double hz = hzOfBin(b, p.size() * 2); s += hz * p[b]; w += p[b]; }
        return s / w / f0; // in harmonics
    };
    {
        const int note = 60;
        const double soft = centroid(play(still("GRAND CUBE", 64, 0, 0), note, 100, 0.1, 0.5), et(note)), hard = centroid(play(still("GRAND CUBE", 64, 127, 0), note, 100, 0.1, 0.5), et(note));
        const double early = centroid(play(still("GRAND CUBE", 64, 127, 0), note, 100, 0.1, 0.5), et(note)), late = centroid(play(still("GRAND CUBE", 64, 127, 127), note, 100, 0.1, 0.5), et(note));
        std::printf("     GRAND CUBE at middle C, the spectrum's centre: soft %.2f, hard %.2f harmonics; the strike %.2f, 2.8 s on %.2f\n", soft, hard, early, late);
        check(hard > soft * 1.15, "Y is the velocity: a hard strike brighter than a soft one");
        check(late < early * 0.9, "Z is time: the decay darker than the strike");
    }
    // ---------------------------------------------------------------- the card's presets play
    {
        bool json = false;
        const Json presets = Json::parse(readFile(ui + "/presets/patches.json"), &json);
        int played = 0, n = 0;
        std::string quiet;
        for (const auto& pr : presets.items()) {
            if (pr["card"].str("").empty()) continue;
            ++n;
            const auto x = play(pr["patch"].dump(), 48, 100, 0.0, 0.8);
            double pk = 0, rms = 0;
            bool finite = true;
            for (float v : x) { if (!std::isfinite(v)) finite = false; pk = std::max(pk, double(std::fabs(v))); rms += double(v) * v; }
            rms = std::sqrt(rms / double(x.size()));
            if (finite && rms > 1e-3 && pk < 1.0) ++played; else quiet += " " + pr["name"].str("");
        }
        std::printf("     the cards' presets: %d of %d sound (finite, heard, under full scale)%s\n", played, n, quiet.c_str());
        check(n == 37 && played == n, "the six cards' 37 presets play (34 cubes; WARM GRAND, CONCERT GRAND and DOUBLE HARPSI on the PIANO card's samples)");
    }

    // ---------------------------------------------------------------- the SIMD lanes and the scalar voice: the same samples
    {
        bool json = false;
        const Json presets = Json::parse(readFile(ui + "/presets/patches.json"), &json);
        auto chord = [&](const std::string& patch, bool simd) {
            const std::string song = "{\"v\":2,\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":0,\"level\":100,\"patch\":" + patch + "}]," + DRY + "}";
            Studio s2; // (a fresh machine each time: nothing left ringing from the last)
            s2.prepare(SR, BLOCK);
            s2.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
            s2.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            Engine& e2 = s2.engine();
            s2.setSong(song);
            e2.setSimd(simd);
            std::vector<float> out;
            for (int k : { 36, 48, 55, 64, 71, 84 }) e2.noteOn(0, k, 40 + k);
            for (int b = 0; b < int(1.0 * SR / BLOCK); ++b) { e2.process(L.data(), R.data(), nullptr, BLOCK); out.insert(out.end(), L.begin(), L.end()); }
            return out;
        };
        int same = 0, n = 0;
        for (const auto& pr : presets.items()) {
            if (pr["card"].str("").empty()) continue;
            ++n;
            const auto a = chord(pr["patch"].dump(), true), b = chord(pr["patch"].dump(), false);
            double worst = 0; size_t first = a.size();
            for (size_t i = 0; i < a.size() && i < b.size(); ++i) { const double d = std::fabs(double(a[i]) - b[i]); if (d > 0 && first == a.size()) first = i; worst = std::max(worst, d); }
            if (a == b) ++same; else std::printf("     %s: first differs at %zu, at most %.3g apart\n", pr["name"].str("").c_str(), first, worst);
        }
        std::printf("     six-note chords on the cards' presets: %d of %d the same sample for sample, lanes or not\n", same, n);
        check(same == n, "a card's cubes in the SIMD lanes play exactly what the scalar voice plays");
    }

    // ---------------------------------------------------------------- the cards in their slots (section 45): the
    // MEMORY page's list, each card its bytes, its sets and samples; lit when the song plays from it
    {
        auto cardsOf = [&]() { std::map<std::string, Json> m; const Json r = st.budgetJson(); for (const auto& c : r["cards"].items()) m[c["name"].str("")] = c; return m; };
        st.setSong("{\"v\":2,\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":0,\"level\":100,\"patch\":" + still("ANALOG CUBE", 0, 0, 0) + "}]," + DRY + "}");
        auto a = cardsOf();
        bool none = true; for (auto& kv : a) none = none && kv.second["used"].num(0) == 0;
        st.setSong("{\"v\":2,\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":0,\"level\":100,\"patch\":" + still("GRAND CUBE", 0, 0, 0) + "}]," + DRY + "}");
        auto b = cardsOf();
        std::printf("     the slots: %zu cards; PIANO %.1f MB (%lld sets, %lld samples)\n", b.size(), b["PIANO"]["bytes"].num(0) / 1048576, (long long)b["PIANO"]["sets"].integer(0), (long long)b["PIANO"]["samples"].integer(0));
        check(a.size() == 6 && b.size() == 6 && b["PIANO"]["samples"].integer(0) > 0 && b["PIANO"]["sets"].integer(0) == 7, "the six ROM cards in their slots, each its sets and samples");
        check(none && b["PIANO"]["used"].num(0) != 0 && b["WINDS"]["used"].num(0) == 0, "a card is lit when the song plays from it (GRAND CUBE: PIANO), not otherwise");
    }

    std::printf("%s\n", failures ? "CARDS TEST FAILED" : "CARDS TEST PASSED");
    return failures ? 1 : 0;
}
