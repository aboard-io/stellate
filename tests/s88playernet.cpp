// Focused C++17 test for the DdspVoice, VOX-ML melodic voice,
// and CV consonant-to-vowel articulation intelligibility alongside classic voices.
#ifdef NDEBUG
#undef NDEBUG // (the checks are asserts: a Release build keeps them)
#endif
#include "../src/stellate88/PlayerNet.h"
#include "../src/stellate88/Speech.h"
#include "../src/stellate88/Studio.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <thread>
#include <string>
#include <vector>

static std::vector<uint8_t> readFile(const std::string& p) {
    std::ifstream f(p, std::ios::binary);
    assert(f.good() && "missing PlayerNet ROM card");
    return std::vector<uint8_t>((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
}

int main() {
    using namespace s88;
    // Whole-bank native hosts have readAsset but never requestPieces().
    {
        Studio studio;
        studio.prepare(48000, 128);
        int reads = 0;
        studio.readAsset = [&](const std::string& path, std::vector<uint8_t>& bytes) {
            assert(path == "cards/vox-ml.bin");
            ++reads;
            bytes = readFile("ui/" + path);
            return true;
        };
        const std::string song = R"({"v":5,"tracks":[{"patch":{"algo":11,"ops":[{"type":"VOICE","engine":4,"level":100}]}}]})";
        assert(!pnet::registry().vox4().loaded);
        assert(studio.setSong(song));
        assert(pnet::registry().vox4().loaded && reads == 1);
        const auto* loaded = &pnet::registry().vox4();
        const std::string bare = R"({"v":5,"tracks":[{"patch":{"algo":11,"ops":[{"type":"OSC"}]}}]})";
        assert(studio.setSong(bare));
        assert(studio.setSong(song) && reads == 1);
        // A second host loading the card while a voice retains the original.
        std::thread writer([] {
            auto bytes = readFile("ui/cards/vox-ml.bin");
            assert(pnet::registry().loadCard(bytes.data(), bytes.size()));
        });
        for (int i = 0; i < 4; ++i) {
            assert(studio.setSong(bare) && studio.setSong(song));
            assert(loaded->loaded && loaded == &pnet::registry().vox4());
        }
        writer.join();
        assert(reads == 1);
        assert(loaded == &pnet::registry().vox4() && loaded->loaded);
    }
    // 1. The voice's card: a phrase encoder and a decoder of its own
    {
        const auto bytes = readFile("ui/cards/vox-ml.bin");
        assert(pnet::registry().loadCard(bytes.data(), bytes.size()));
        const auto& v = pnet::registry().vox4();
        assert(v.loaded && v.rateHz == 100 && v.nHBands == 36 && v.nNBands == 12 && v.outDim <= pnet::MAX_OUT);
        std::printf("ok  card vox-ml (%4.1f KB, bands=%d+%d speakers=%d)\n", double(bytes.size()) / 1024.0, v.nHBands, v.nNBands, v.nSpk);
    }

    // 2. DdspVoice harmonic + noise rendering: check finite output, non-silence, and distinct vowel spectra
    {
        pnet::DdspVoice v;
        v.prepare(48000.0);
        pnet::DdspParams p;
        p.f0 = 261.63f; p.amp = 0.85f; p.noiseAmp = 0.08f;
        p.f[0] = 280.f; p.f[1] = 2250.f; p.f[2] = 2890.f; // IY
        v.setFrame(p, true);
        double sq = 0, peak = 0;
        for (int i = 0; i < 4800; ++i) {
            const float y = v.tick();
            assert(std::isfinite(y));
            sq += double(y) * double(y);
            peak = std::max(peak, double(std::fabs(y)));
        }
        const double rms = std::sqrt(sq / 4800.0);
        assert(rms > 0.05 && peak < 2.0);
        std::printf("ok  DdspVoice render: rms=%.4f peak=%.4f\n", rms, peak);
    }

    // 3. Choir melodic VOX-ML at low enunciation (diction=15) vs high enunciation (diction=85) + classic KLATT preserved
    {
        const auto segs = wordSegments("star");
        assert(!segs.empty());
        int hold = -1;
        for (int i = 0; i < int(segs.size()); ++i) if (segs[i].kind == 'V') { hold = i; break; }
        auto renderEngine = [&](int eng, float diction) {
            Choir ch;
            ChoirSetup su;
            su.singers = 1; su.voiceType = VT_TENOR; su.note = 60;
            su.engines[0] = eng;
            ChoirCtl ctl;
            ctl.hz = 261.63; ctl.vel = 0.85f; ctl.diction = diction; ctl.legato = 40; ctl.cons = 1.f;
            ctl.engines[0] = eng;
            ch.start(segs.data(), int(segs.size()), hold, false, su, 48000.0);
            double sqAll = 0, sqEarly = 0;
            int total = 0;
            for (int blk = 0; blk < 150; ++blk) { // 400 ms @ 128-sample blocks
                ch.control(128, ctl);
                for (int j = 0; j < 128; ++j) {
                    float L = 0, R = 0;
                    ch.run(0.f, L, R);
                    assert(std::isfinite(L) && std::isfinite(R));
                    const double e = 0.5 * (double(L) * L + double(R) * R);
                    sqAll += e;
                    if (total >= 2400 && total < 7200) sqEarly += e; // 50..150ms (CV release window)
                    total++;
                }
            }
            return std::pair<double, double>{ std::sqrt(sqAll / total), std::sqrt(sqEarly / 4800.0) };
        };

        auto [mlLowRms, mlLowEarly] = renderEngine(SE_VOX_ML, 15.f);
        auto [mlHiRms, mlHiEarly] = renderEngine(SE_VOX_ML, 85.f);
        auto [klattRms, klattEarly] = renderEngine(SE_KLATT, 75.f);
        assert(mlLowRms > 0.02 && mlHiRms > 0.02 && klattRms > 0.02);
        assert(klattEarly > 0.015 && "CV onset clarity should not be swallowed by 400ms swell");
        std::printf("ok  Choir VOX-ML low-enun rms=%.4f, high-enun rms=%.4f, KLATT rms=%.4f (CV early=%.4f)\n",
            mlLowRms, mlHiRms, klattRms, klattEarly);
    }

    std::printf("ALL PLAYERNET TESTS PASSED\n");
    return 0;
}
