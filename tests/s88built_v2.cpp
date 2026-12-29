// Focused C++17 test & GM-128 / Channel 10 Drum Kit / Surreal Hybrid auditor for BUILT v2
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "../src/stellate88/Built.h"
#include "../src/stellate88/Instrument.h"
#include "../src/stellate88/PlayerNet.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <string>
#include <vector>

static void loadPnetCards() {
    const char* files[s88::pnet::ROLE_COUNT] = {
        "ui/cards/vox-ml.bin",
        "ui/cards/player-brass.bin",
        "ui/cards/player-wind.bin",
        "ui/cards/player-bow.bin",
        "ui/cards/neural9-morph.bin",
    };
    for (int r = 0; r < s88::pnet::ROLE_COUNT; ++r) {
        std::ifstream f(files[r], std::ios::binary);
        assert(f.good());
        std::vector<uint8_t> b((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
        const bool loaded = s88::pnet::registry().loadCard(b.data(), b.size());
        assert(loaded);
    }
}

struct Stats { double rms = 0, peak = 0, zcr = 0; bool finite = true; };

static Stats renderVoice(s88::inst::Voice& v, double hz, int samples = 4800, int offAt = 3200) {
    v.reset();
    v.noteOn(hz, 0.85);
    double sq = 0, peak = 0, prev = 0;
    int crossings = 0;
    Stats st;
    for (int i = 0; i < samples; ++i) {
        if (i == offAt) v.noteOff();
        const double y = v.tick();
        if (!std::isfinite(y)) {
            std::printf("NON-FINITE at sample %d (y=%f):", i, y);
            for (size_t p = 0; p < v.I.parts.size(); ++p)
                if (p < v.radOut.size()) std::printf(" %s=%f", v.I.parts[p].id.c_str(), v.radOut[p]);
            std::printf("\n");
            st.finite = false;
            return st;
        }
        sq += y * y;
        peak = std::max(peak, std::fabs(y));
        if ((prev <= 0 && y > 0) || (prev >= 0 && y < 0)) ++crossings;
        prev = y;
    }
    st.rms = std::sqrt(sq / double(samples));
    st.peak = peak;
    st.zcr = double(crossings) / double(samples);
    return st;
}

int main(int argc, char** argv) {
    using namespace s88;
    loadPnetCards();

    // 1. Unit-test multi-osc + radiator chain + radiator controls + Neural-DDSP + PlayerNet
    {
        const std::string j = R"JSON({
            "instrument": "Synth Test",
            "gain": 1.0,
            "parts": [
                {"id": "b", "kind": "bus", "set": {"gain": 1.0}},
                {"id": "o1", "kind": "osc.blep", "set": {"wave": 0, "level": 0.6, "attack": 0.002, "decay": 0.2, "sustain": 0.7, "release": 0.1}},
                {"id": "ss", "kind": "osc.supersaw", "set": {"detune": 25, "mix": 0.7, "level": 0.5}},
                {"id": "fm", "kind": "osc.fm", "set": {"ratio": 2.0, "index": 2.5, "level": 0.4}},
                {"id": "dd", "kind": "ddsp", "set": {"program": 56, "bright": 0.7, "level": 0.5}},
                {"id": "f", "kind": "filter.ladder", "set": {"cutoff": 1400, "res": 0.4, "drive": 1.5}},
                {"id": "sh", "kind": "shaper.fold", "set": {"drive": 2.5, "mix": 0.5}},
                {"id": "ch", "kind": "chorus.ens", "set": {"depth": 0.5, "rate": 0.8, "mix": 0.4}}
            ],
            "joins": [
                {"excite": "o1", "on": "b"},
                {"excite": "ss", "on": "b"},
                {"excite": "fm", "on": "b"},
                {"excite": "dd", "on": "b"}
            ],
            "radiate": [
                {"from": "b", "to": "f"},
                {"from": "f", "to": "sh"},
                {"from": "sh", "to": "ch"}
            ],
            "play": {"exciters": ["o1", "ss", "fm", "dd"], "gesture": {"role":"brass", "control":"CUTOFF"}, "dampers": [], "soft": 0.3, "loud": 1.0, "release": 0.05},
            "controls": [
                {"name": "CUTOFF", "tip": "Filter cutoff", "value": 0.5, "part": "f", "param": "cutoff", "lo": 100, "hi": 12000, "curve": "exp"},
                {"name": "FOLD", "tip": "Wavefolder drive", "value": 0.5, "part": "sh", "param": "drive", "lo": 1, "hi": 10, "curve": "linear"}
            ]
        })JSON";
        const auto& chk = built::check(j);
        assert(chk.inst != nullptr && chk.error.empty());
        inst::Voice v(*chk.inst, 48000.0);
        v.control("CUTOFF", 0.15);
        auto stDark = renderVoice(v, 261.63);
        v.control("CUTOFF", 0.92);
        auto stBright = renderVoice(v, 261.63);
        assert(stDark.finite && stBright.finite);
        assert(stDark.rms > 0.02 && stBright.rms > 0.02);
        assert(stBright.zcr > stDark.zcr && "raising ladder filter cutoff must brighten spectrum");
        std::printf("ok  BUILT v2 multi-osc+DDSP+Player+chain+controls (slots=%d, darkZCR=%.4f, brightZCR=%.4f)\n",
            chk.slots, stDark.zcr, stBright.zcr);
    }

    // Each player can move a level. With the knob down the bus stays exactly silent.
    for (const char* role : {"bow", "brass", "wind"}) {
        const std::string json = std::string(R"({
            "instrument":"Gesture test", "gain":1,
            "parts":[{"id":"b","kind":"bus"},{"id":"o","kind":"osc.blep","set":{"wave":1}}],
            "joins":[{"excite":"o","on":"b"}],
            "play":{"exciters":["o"],"gesture":{"role":")") + role + R"(","control":"DEPTH"}},
            "controls":[{"name":"DEPTH","value":1,"part":"o","param":"level","lo":0,"hi":1}]
        })";
        const auto& desc = built::check(json);
        assert(desc.inst && desc.error.empty());
        inst::Voice v(*desc.inst, 48000);
        assert(v.control("DEPTH", 0));
        assert(renderVoice(v, 440).peak == 0);
        assert(v.control("DEPTH", 1));
        const auto shaped = renderVoice(v, 440);
        assert(shaped.finite && shaped.rms > 0 && v.gesture && v.gesture->depth < 1);
        v.gesture.reset();
        assert(renderVoice(v, 440).rms > shaped.rms);
    }

    // 2. If manifest JSONL passed on CLI: audit every instrument (all 128 GM + 47 drum zones + 7 hybrids)
    if (argc >= 2) {
        std::ifstream mf(argv[1]);
        assert(mf.good() && "could not open manifest jsonl");
        std::string line;
        int total = 0, failed = 0, maxSlotsSeen = 0;
        while (std::getline(mf, line)) {
            if (line.empty()) continue;
            const size_t tab = line.find('\t');
            const std::string label = tab != std::string::npos ? line.substr(0, tab) : ("item-" + std::to_string(total));
            const std::string json = tab != std::string::npos ? line.substr(tab + 1) : line;
            ++total;
            const auto& chk = built::check(json);
            if (!chk.inst) {
                std::printf("FAIL %-36s : %s\n", label.c_str(), chk.error.c_str());
                ++failed;
                continue;
            }
            maxSlotsSeen = std::max(maxSlotsSeen, chk.slots);
            inst::Voice v(*chk.inst, 48000.0);
            if (!chk.inst->zones.empty()) {
                // Audit every zone in the kit (e.g. all 47 GM Channel 10 drum notes 35..81)
                int zfail = 0;
                for (const auto& z : chk.inst->zones) {
                    const double hz = 440.0 * std::pow(2.0, (double(z.lo) - 69.0) / 12.0);
                    auto st = renderVoice(v, hz, 3600, 1200);
                    if (!st.finite || st.rms < 0.004 || st.peak > 32.0) {
                        std::printf("FAIL %-36s zone %d (%s): finite=%d rms=%.5f peak=%.3f\n",
                            label.c_str(), z.lo, z.inst->name.c_str(), int(st.finite), st.rms, st.peak);
                        ++zfail;
                    }
                }
                if (zfail > 0) ++failed;
                else std::printf("ok  %-36s (%zu zones verified, slots=%d)\n", label.c_str(), chk.inst->zones.size(), chk.slots);
            } else {
                // Melodic instrument: test at C4 (261.63 Hz), or C2 for bass family
                const double hz = (label.find("Bass") != std::string::npos || label.find("Tuba") != std::string::npos) ? 82.41 : 261.63;
                auto st = renderVoice(v, hz, 7200, 4800);
                if (!st.finite || st.rms < 0.004 || st.peak > 32.0) {
                    std::printf("FAIL %-36s : finite=%d rms=%.5f peak=%.3f slots=%d\n",
                        label.c_str(), int(st.finite), st.rms, st.peak, chk.slots);
                    ++failed;
                }
            }
        }
        std::printf("AUDIT SUMMARY: %d checked, %d failed, peak slots=%d (budget=%d)\n",
            total, failed, maxSlotsSeen, built::maxSlots);
        std::fflush(stdout);
        assert(failed == 0 && "GM-128 / drum kit / hybrid audit had failures");
    }

    std::printf("ALL BUILT V2 TESTS PASSED\n");
    return 0;
}
