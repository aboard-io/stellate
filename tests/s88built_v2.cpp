// Focused C++17 test & GM-128 / Channel 10 Drum Kit / Surreal Hybrid auditor for BUILT v2
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "../src/stellate88/Built.h"
#include "../src/stellate88/Instrument.h"
#include "../src/stellate88/Model.h"
#include "../src/stellate88/PlayerNet.h"
#include "../src/stellate88/SynthParts.h"
#include <array>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <string>
#include <vector>

static void loadPnetCards() {
    const char* files[s88::pnet::ROLE_COUNT] = {
        "ui/cards/vox-ml.bin",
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
    // Check the harmonic grid and the actual number of ticks per refresh.
    // A change in program must also invalidate a partially used bank.
    {
        auto ddsp = std::make_unique<port::DdspExciter>();
        auto& bank = ddsp->addA;
        auto tick = [&](int program, double width) {
            return ddsp->tickCoreAdd(bank, program, .4, .1, width, 0, .6, 0, 0);
        };
        for (int program : {7, 8, 9}) {
            for (int i = 0; i < 129; ++i) {
                assert(std::isfinite(tick(program, 1)));
                assert(bank.left == 127 - i % 128);
                assert(bank.ratio[0] == 1);
                for (int h = 1; h < 32; ++h)
                    assert(program == 9 ? bank.ratio[h] > h + 1 : bank.ratio[h] == h + 1);
            }
        }
        bank.refresh(9, .5, 0, .5, 0, 48000);
        assert(bank.ratio[31] == 32);
        assert(ddsp->addB.left == 0);
        // A horn with the second slot shut must never run either the
        // oscillator frame synthesis or the additive recurrence.
        ddsp->coreA = 0; ddsp->program = 141;
        ddsp->coreB = 10; ddsp->morphTarget = 7;
        ddsp->morph = 0; ddsp->variation = .62;
        ddsp->prepare(48000);
        ddsp->tune(659.26);
        ddsp->voice.f0Tgt = -1.f;
        ddsp->on(.8);
        for (int i = 0; i < 2048; ++i) ddsp->effortNow();
        assert(ddsp->voice.f0Tgt == -1.f && ddsp->addB.left == 0);
        ddsp->morph = .1;
        ddsp->effortNow();
        assert(ddsp->addB.left == 127);

        // Nylon hands its release to the oscillator once the string dies.
        // Skipping its control frames changes only the long tail.
        ddsp->program = 132;
        ddsp->variation = 0;
        ddsp->morph = 7. / 127;
        ddsp->prepare(48000);
        ddsp->tune(261.63);
        ddsp->voice.f0Tgt = -1.f;
        ddsp->on(.8);
        assert(ddsp->voice.f0Tgt > 0);
    }
    loadPnetCards();

    // 1. Unit-test multi-osc + radiator chain + radiator controls + neural morph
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
            "play": {"exciters": ["o1", "ss", "fm", "dd"], "dampers": [], "soft": 0.3, "loud": 1.0, "release": 0.05},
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
        std::printf("ok  BUILT v2 multi-osc+DDSP+chain+controls (slots=%d, darkZCR=%.4f, brightZCR=%.4f)\n",
            chk.slots, stDark.zcr, stBright.zcr);
    }

    // 1b. Physical Bessel drum heads in BuiltKind physBridge (Brush Snare id 35 + profiles 64..74)
    {
        built::Registry reg;
        Song empty;
        reg.provision(empty, 48000.0, 0);
        auto& br = port::physBridge();
        assert(br.start && br.block && br.tick && br.done);

        auto renderPhys = [&](int id, float p1, float p2, float p3 = 0.5f, float p4 = 0.55f, float vel = 0.85f, int n = 9600) {
            port::PhysSlot slot {};
            port::PhysParams pp {};
            pp.id = id;
            pp.hz = 261.6255653;
            pp.sr = 48000.0;
            pp.vel = vel;
            pp.p1 = p1; pp.p2 = p2; pp.p3 = p3; pp.p4 = p4; pp.p5 = 0.55f; pp.p6 = 0.5f;
            br.start(slot, pp);
            double sq = 0, hiSq = 0, loSq = 0, prev = 0;
            int zc = 0;
            for (int i = 0; i < n; ++i) {
                const float y = br.tick(slot);
                assert(std::isfinite(y));
                sq += double(y) * y;
                const double dy = double(y) - prev;
                hiSq += dy * dy;
                loSq += double(y) * y;
                if ((prev <= 0 && y > 0) || (prev >= 0 && y < 0)) ++zc;
                prev = y;
            }
            return std::array<double, 3>{ std::sqrt(sq / n), double(zc) / n, std::sqrt(hiSq / std::max(1e-24, loSq)) };
        };
        const auto brushCenter = renderPhys(35, 0.02f, 0.0f);
        const auto brushRim = renderPhys(35, 0.72f, 0.0f);
        const auto brushWire = renderPhys(35, 0.48f, 1.0f);
        assert(brushCenter[0] > 0.005 && brushRim[0] > 0.005 && brushWire[0] > 0.005);
        assert(brushRim[2] > brushCenter[2] && "Bessel brush snare rim hit must be brighter than center hit");
        assert(brushWire[1] > brushCenter[1] && "brush/snare wire bed must raise zero-crossing rate");
        for (int id = 64; id < 75; ++id) {
            const auto center = renderPhys(id, 0.02f, 0.3f, 0.5f, 0.6f, 0.85f, 4800);
            const auto rim = renderPhys(id, 0.75f, 0.3f, 0.5f, 0.6f, 0.85f, 4800);
            assert(center[0] > 0.003 && rim[0] > 0.003);
            assert(rim[2] > center[2] && "every physical Bessel drum head shifts brighter from center to rim");
        }
        std::printf("ok  BuiltKind physical Bessel drum heads (brush snare id=35 + 11 head profiles 64..74)\n");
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
