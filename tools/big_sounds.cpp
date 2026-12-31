// The big sounds (docs/STELLATE88.md 3.1): each chain of ui/presets/chains.json (a factory sound, its inserts, its sends
// into the DSP-88's chain, its width) played on its own through the whole machine, and the same sound dry (no inserts,
// no sends, width 100), rendered to WAV and measured, since nobody here can listen:
//   build/s88big [ui] [outdir]       outdir: where the WAVs go (none: measures only)
// Measures, over the part that plays (its notes twice) and the tail after the stop:
//   LUFS        integrated loudness (BS.1770) and the true peak
//   width       L/R correlation (1 mono, 0 unrelated), the side against the mid, dB, and mono: the loudness of the mid
//               alone against the stereo, LU (0: nothing lost in mono; -3: unrelated sides; far under: cancelling)
//   density     the crest factor (peak over RMS, dB: lower is denser) and the fill (the share of its 50 ms pieces
//               within 12 dB of the loudest)
//   distortion  the spectral flatness, 100 Hz .. 8 kHz (0 a few pure partials, 1 noise: a distorted wall rises)
//   sustain     T30 of the tail: how long after the stop the level takes to fall 30 dB, seconds
//   budget      the ISD-88's slots a note takes, the DSP-88's load (cycles a sample of its capacity)
#include "../src/stellate88/Studio.h"
#include "../tests/Loudness.h"
#include <algorithm>
#include <stdexcept>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;
using namespace meas;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 256;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
Json parse(const std::string& s) { bool ok = false; return Json::parse(s, &ok); }

void writeWav(const std::string& path, const std::vector<float>& L, const std::vector<float>& R) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t n = uint32_t(L.size()), bytes = n * 4;
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
    f.write("data", 4); u32(bytes);
    for (uint32_t i = 0; i < n; ++i)
        for (float x : { L[i], R[i] }) { const int16_t q = int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767)); f.write(reinterpret_cast<const char*>(&q), 2); }
}

const Json* byName(const Json& list, const std::string& name) {
    for (const auto& x : list.items()) if (x["name"].str("") == name) return &x;
    return nullptr;
}

struct Render { std::vector<float> L, R; size_t stopAt = 0; Status st; };
Render render(Studio& s, const Json& song, double playSecs, double tailSecs) {
    s.setSong(song, true);
    Render r;
    std::vector<float> L(BLOCK), R(BLOCK);
    s.engine().process(L.data(), R.data(), nullptr, BLOCK);
    s.setTransport(1, 0, 0, -1);
    s.command({ Command::Play });
    const int play = int(playSecs * SR / BLOCK), tail = int(tailSecs * SR / BLOCK);
    for (int b = 0; b < play + tail; ++b) {
        if (b == play) { s.command({ Command::Stop }); r.stopAt = r.L.size(); }
        s.engine().process(L.data(), R.data(), nullptr, BLOCK);
        r.L.insert(r.L.end(), L.begin(), L.end());
        r.R.insert(r.R.end(), R.begin(), R.end());
        if (b == play / 2) r.st = s.engine().status();
    }
    return r;
}

struct Measures { double lufs, tp, corr, sideDb, crest, fill, flat, t30, mono; };
Measures measure(const Render& r) {
    Measures m {};
    const auto ld = loudness(r.L, r.R, SR);
    m.lufs = ld.integrated;
    m.tp = std::max(truePeakDb(r.L), truePeakDb(r.R));

    const size_t a = size_t(0.2 * SR), b = r.stopAt;
    double lr = 0, ll = 0, rr = 0, mid = 0, side = 0, pk = 0, sum = 0;
    for (size_t i = a; i < b; ++i) {
        lr += double(r.L[i]) * r.R[i]; ll += double(r.L[i]) * r.L[i]; rr += double(r.R[i]) * r.R[i];
        const double M = 0.5 * (r.L[i] + r.R[i]), S = 0.5 * (r.L[i] - r.R[i]);
        mid += M * M; side += S * S;
        pk = std::max(pk, double(std::max(std::fabs(r.L[i]), std::fabs(r.R[i]))));
        sum += 0.5 * (double(r.L[i]) * r.L[i] + double(r.R[i]) * r.R[i]);
    }
    m.corr = lr / std::sqrt(ll * rr + 1e-30);
    m.mono = 10 * std::log10((mid + 1e-30) / (0.5 * (ll + rr) + 1e-30)); // the mid's power against a side's: what mono keeps
    m.sideDb = 10 * std::log10((side + 1e-30) / (mid + 1e-30));
    m.crest = 20 * std::log10(pk / std::sqrt(sum / double(b - a) + 1e-30));
    // the fill: 50 ms pieces within 12 dB of the loudest
    std::vector<double> lv;
    const size_t P = size_t(0.05 * SR);
    for (size_t i = a; i + P <= b; i += P) { double e = 0; for (size_t j = i; j < i + P; ++j) e += double(r.L[j]) * r.L[j] + double(r.R[j]) * r.R[j]; lv.push_back(10 * std::log10(e / double(P) + 1e-30)); }
    const double top = lv.empty() ? 0 : *std::max_element(lv.begin(), lv.end());
    int in = 0;
    for (double v : lv) in += v > top - 12;
    m.fill = lv.empty() ? 0 : double(in) / double(lv.size());
    // the spectral flatness, 100 Hz .. 8 kHz, of 4096-sample frames of the mid while it plays (their mean)
    {
        const size_t N = 4096;
        double fsum = 0;
        int frames = 0;
        for (size_t i = a; i + N <= b; i += N) {
            std::vector<std::complex<double>> v(N);
            double e = 0;
            for (size_t j = 0; j < N; ++j) { const double x = 0.5 * (r.L[i + j] + r.R[i + j]); e += x * x; v[j] = x * (0.5 - 0.5 * std::cos(2 * M_PI * double(j) / double(N))); }
            if (e / double(N) < 1e-7) continue; // (silence says nothing)
            fft(v);
            double lg = 0, ar = 0;
            int k = 0;
            for (size_t q = size_t(100 * N / SR); q < size_t(8000 * N / SR); ++q, ++k) { const double p = std::norm(v[q]) + 1e-20; lg += std::log(p); ar += p; }
            fsum += std::exp(lg / k) / (ar / k);
            ++frames;
        }
        m.flat = frames ? fsum / frames : 0;
    }
    // T30 of the tail: the 50 ms level from the stop until it is 30 dB under where it was at the stop
    {
        auto lvAt = [&](size_t i) { double e = 0; for (size_t j = i; j < std::min(r.L.size(), i + P); ++j) e += double(r.L[j]) * r.L[j] + double(r.R[j]) * r.R[j]; return 10 * std::log10(e / double(P) + 1e-30); };
        const double start = lvAt(b > P ? b - P : 0);
        m.t30 = -1;
        for (size_t i = b; i + P <= r.L.size(); i += P / 5) if (lvAt(i) < start - 30) { m.t30 = double(i - b) / SR; break; }
    }
    return m;
}
} // namespace

int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : "ui";
    const std::string out = argc > 2 ? argv[2] : "";
    const Json patches = parse(readFile(ui + "/presets/patches.json")), kits = parse(readFile(ui + "/presets/kits.json"));
    const Json inserts = parse(readFile(ui + "/presets/inserts.json")), fxs = parse(readFile(ui + "/presets/fx.json"));
    const Json chains = parse(readFile(ui + "/presets/chains.json"));
    const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav"), tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    int bad = 0;
    std::printf("%-16s %-5s %7s %6s %6s %7s %6s %6s %5s %6s %6s %6s %5s\n", "chain", "", "LUFS", "TP", "corr", "side", "mono", "crest", "fill", "flat", "T30 s", "slots", "DSP");
    for (const auto& c : chains.items()) {
        const std::string name = c["name"].str("?");
        const bool kit = c["sound"]["kit"].isString();
        const Json* snd = kit ? byName(kits, c["sound"]["kit"].str("")) : byName(patches, c["sound"]["patch"].str(""));
        if (!snd) { std::printf("%s: no sound %s\n", name.c_str(), kit ? c["sound"]["kit"].str("").c_str() : c["sound"]["patch"].str("").c_str()); ++bad; continue; }
        const double bpm = c["bpm"].num(100);
        const int len = int(c["len"].integer(64));
        // the song: one track, its pattern twice, the chain's slots
        auto make = [&](bool wet) {
            Json song = parse("{\"v\":5,\"name\":\"BIG\",\"key\":4,\"scale\":\"MINOR\",\"master\":85,\"seed\":1,\"machine\":{\"dsp\":\"C\"}}");
            song.set("bpm", bpm);
            Json tr = Json::object();
            tr.set("name", name); tr.set("mode", kit ? 3 : 0); tr.set("level", 90); tr.set("pan", 0); tr.set("follow", "OFF");
            if (kit) tr.set("kit", (*snd)["kit"]); else tr.set("patch", (*snd)["patch"]);
            Json ins = Json::array();
            if (wet) for (const auto& n : c["inserts"].items()) if (const Json* x = byName(inserts, n.str(""))) { Json i = (*x)["insert"]; i.set("on", 1); ins.push(i); }
            tr.set("inserts", ins);
            // As in browse.js chainSends, only the active slots get buses.
            Json sends = Json::array(), buses = Json::array();
            int index[3] = {-1, -1, -1};
            for (int k = 0; k < 3; ++k) {
                const Json& nameOfEffect = c["fx"][k];
                if (!nameOfEffect.isString()) continue;
                const Json* preset = byName(fxs, nameOfEffect.str());
                if (!preset) throw std::runtime_error("Missing effect " + nameOfEffect.str());
                const Json& slot = (*preset)["fx"];
                Json bus = Json::object(), row = Json::array(), insert = Json::object();
                insert.set("mix", 100);
                for (const auto& [key, value] : slot.members())
                    if (key != "name" && key != "ret" && key != "feed") insert.set(key, value);
                row.push(insert);
                bus.set("inserts", row);
                bus.set("level", slot["ret"].num(70));
                index[k] = int(buses.size());
                buses.push(bus);
                sends.push(wet ? c["sends"][k].num() : 0.0);
            }
            // Feed the next active return before the fader (sends-to-buses.js).
            int prev = -1;
            const Json order = c["fxOrder"].isArray() ? c["fxOrder"] : parse("[0,1,2]");
            for (const auto& step : order.items()) {
                const int k = step.integer(-1);
                if (k < 0 || k >= 3 || index[k] < 0) continue;
                if (prev >= 0 && c["feeds"][prev].num() > 0) {
                    auto& bus = buses.at(size_t(index[prev]));
                    const double boost = std::clamp(bus["inserts"][0]["boost"].num(), 0.0, 24.0);
                    const double level = std::min(100.0, c["feeds"][prev].num()) / (1.4 * std::pow(10.0, boost / 20));
                    Json send = Json::array(), pre = Json::array();
                    for (int i = 0; i < int(buses.size()); ++i) {
                        send.push(i == index[k] ? std::round(level * 1000) / 1000 : 0.0);
                        pre.push(i == index[k] ? 1 : 0);
                    }
                    bus.set("sends", send); bus.set("sendPre", pre);
                }
                prev = k;
            }
            song.set("buses", buses);
            tr.set("sends", sends);
            tr.set("width", wet ? c["width"].num(100) : 100.0);
            Json pat = Json::object();
            pat.set("name", "A"); pat.set("len", len);
            Json notes = Json::array();
            for (const auto& n : c["notes"].items()) {
                Json e = Json::object();
                e.set("s", n[0].integer(0)); e.set("n", n[1].integer(60)); e.set("l", n[2].integer(1)); e.set("v", n[3].integer(100));
                notes.push(e);
            }
            pat.set("notes", notes);
            Json pats = Json::array(); pats.push(pat);
            tr.set("patterns", pats);
            Json tracks = Json::array(); tracks.push(tr);
            song.set("tracks", tracks);
            song.set("scenes", parse("[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}]"));
            Json sec = Json::array(); Json s1 = Json::object(); s1.set("scene", "s1"); s1.set("bars", std::max(1, len / 16) * 2); sec.push(s1);
            song.set("sections", sec);
            return song;
        };
        const double playSecs = 2.0 * len / 4 * 60 / bpm;
        for (int wet = 1; wet >= 0; --wet) {
            Studio s;
            s.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
            s.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
            s.prepare(SR, BLOCK);
            const Json song = make(wet != 0);
            const Render r = render(s, song, playSecs, 6);
            const Measures m = measure(r);
            const Song model = songFromJson(song);
            int bypassed = 0;
            const int load = dspLoad(model, &bypassed);
            const int cost = kit ? 0 : model.tracks[0].patch.cost;
            std::printf("%-16s %-5s %7.1f %6.1f %6.2f %7.1f %6.1f %6.1f %5.2f %6.3f %6.2f %6d %5d%s\n", name.c_str(), wet ? "CHAIN" : "dry", m.lufs, m.tp, m.corr, std::max(-99.0, m.sideDb), m.mono, m.crest, m.fill,
                        m.flat, m.t30, kit ? r.st.slots : cost, load, bypassed ? " OVER" : "");
            if (bypassed) ++bad;
            if (!out.empty()) {
                std::string fn;
                for (char ch : name) fn += std::isalnum(static_cast<unsigned char>(ch)) ? char(std::tolower(static_cast<unsigned char>(ch))) : '-';
                writeWav(out + "/" + fn + (wet ? "" : "-dry") + ".wav", r.L, r.R);
            }
        }
    }
    std::printf("(slots: the ISD-88's slots a note of the patch takes, a kit's at its busiest; DSP: cycles a sample)\n");
    return bad ? 1 : 0;
}
