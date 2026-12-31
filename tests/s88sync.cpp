// Host sync and MIDI timing (roadmap 2b.3), proved: a MIDI note from the host lands on its sample whatever the block
// size (1 sample to past the engine's longest block, odd sizes too), and the sequencer stays on the host's grid over
// ten minutes of the host's clock with its tempo changing and its loops jumping back, in uneven blocks.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int MAXBLOCK = 512;
const char* DRY = "\"machine\":{\"dac\":\"CLEAN\"},\"master\":100,\"mix\":{\"glue\":0,\"tape\":0,\"limiter\":0,\"monoBass\":0,\"arbiter\":0}";
const char* ENV = "\"env\":{\"a\":0,\"d\":3,\"s\":0,\"r\":1}";

// the first sample at or after `from` louder than thr
long onset(const std::vector<float>& x, long from, float thr = 1e-4f) {
    for (long i = std::max(0L, from); i < long(x.size()); ++i) if (std::fabs(x[size_t(i)]) > thr) return i;
    return -1;
}
} // namespace

int main() {
    Studio st;
    st.prepare(SR, MAXBLOCK);
    Engine& e = st.engine();

    // ---------------------------------------------------------------- a MIDI note lands on its sample at every block size
    {
        const std::string patch = std::string("{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"env\":{\"a\":0,\"d\":400,\"s\":100,\"r\":5}}]}");
        const std::string song = "{\"v\":5,\"bpm\":120,\"tracks\":[{\"name\":\"T\",\"mode\":0,\"level\":100,\"midiCh\":1,\"patch\":" + patch + "}]," + DRY + "}";
        const int sizes[] = { 1, 7, 32, 64, 100, 128, 256, 333, 441, 512, 513, 1024, 4096 };
        const long total = 16000;
        long base = -1;
        int right = 0, runs = 0, worst = 0;
        for (int B : sizes)
            for (int k = 0; k < 4; ++k) { // the note at 10000 + k: each sample's offset in turn
                if (!st.setSong(song)) { std::printf("bad song\n"); return 1; }
                e.allOff();
                std::vector<float> L(static_cast<size_t>(B)), R(static_cast<size_t>(B)), out;
                { std::vector<float> sl(256), sr(256); for (int b = 0; b < int(SR / 256); ++b) e.process(sl.data(), sr.data(), nullptr, 256); } // (a second: the last note gone)
                const long at = 10000 + k;
                for (long s0 = 0; s0 < total; s0 += B) {
                    const int n = int(std::min<long>(B, total - s0));
                    MidiEvent ev[1];
                    int nm = 0;
                    if (at >= s0 && at < s0 + n) ev[nm++] = { int(at - s0), 0x90, 69, 100 };
                    e.process(L.data(), R.data(), nullptr, n, ev, nm);
                    out.insert(out.end(), L.begin(), L.begin() + n);
                }
                const long on = onset(out, 0);
                const long lat = on - at;
                if (base < 0) base = lat;
                ++runs;
                if (lat == base) ++right;
                worst = std::max(worst, int(std::labs(lat - base)));
            }
        std::printf("     a note at sample 10000..10003, blocks of 1 to 4096: %d of %d at the same distance (%ld samples), the worst %d off\n", right, runs, base, worst);
        check(base == e.latencySamples(), "MIDI: a note sounds on its own sample, the reported latency (the limiter's lookahead, " + std::to_string(e.latencySamples()) + " samples) after the event");
        check(right == runs, "MIDI: at every block size and every offset in the block, the same sample");
    }

    // ---------------------------------------------------------------- ten minutes on the host's grid, the tempo changing
    {
        const std::string click = std::string("{\"name\":\"C\",\"algo\":11,\"filter\":0,\"level\":100,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"fixed\":1,\"hz\":2000,\"keytrack\":0,") + ENV + "}]}";
        const std::string pat = "{\"name\":\"Q\",\"len\":16,\"notes\":[{\"s\":0,\"n\":0,\"l\":1,\"v\":110,\"p\":100},{\"s\":4,\"n\":0,\"l\":1,\"v\":110,\"p\":100},"
                                "{\"s\":8,\"n\":0,\"l\":1,\"v\":110,\"p\":100},{\"s\":12,\"n\":0,\"l\":1,\"v\":110,\"p\":100}]}";
        const std::string song = "{\"v\":5,\"bpm\":120,\"swing\":50,\"tracks\":[{\"name\":\"D\",\"mode\":3,\"level\":100,\"kit\":[" + click + "],\"patterns\":[" + pat + "]}]," + DRY + "}";
        if (!st.setSong(song)) { std::printf("bad song\n"); return 1; }
        e.allOff();
        { std::vector<float> sl(256), sr(256); for (int b = 0; b < int(SR / 256); ++b) e.process(sl.data(), sr.data(), nullptr, 256); } // (a second: the last test's note gone)
        st.setTransport(0, 0, 0, -1);
        // the host: its tempo changes every 30 s (at a block's start, as a host's automation does), its blocks uneven
        const double tempos[] = { 120, 97.3, 140, 133.333, 72, 175, 88.8, 128, 101.01, 160 };
        const int blocks[] = { 512, 480, 441, 512, 300, 64, 512, 499 };
        const long total = long(600 * SR);
        std::vector<float> L(MAXBLOCK), R(MAXBLOCK), out;
        out.reserve(size_t(total));
        std::vector<long> want;
        double pos16 = 0;
        long s0 = 0;
        int bi = 0, jumps = 0;
        while (s0 < total) {
            const int n = int(std::min<long>(blocks[bi++ % 8], total - s0));
            const double bpm = tempos[size_t(s0 / long(30 * SR)) % 10];
            const double rate = bpm * 4 / 60 / SR; // sixteenths a sample
            if (bi % 3000 == 2999) { pos16 = std::max(0.0, pos16 - 61.3); ++jumps; } // the host loops back (to between two sixteenths)
            // the quarters this block crosses, where they fall: the first sample at or past each
            for (double q = std::ceil(pos16 / 4 - 1e-12) * 4; q < pos16 + n * rate - 1e-12; q += 4) want.push_back(s0 + long(std::ceil((q - pos16) / rate - 1e-9)));
            e.setHostClock(true, bpm, pos16);
            e.process(L.data(), R.data(), nullptr, n);
            out.insert(out.end(), L.begin(), L.begin() + n);
            pos16 += n * rate;
            s0 += n;
        }
        // the clicks heard: an onset after 5 ms of quiet
        std::vector<long> got;
        long quiet = 1L << 30;
        for (long i = 0; i < long(out.size()); ++i) {
            if (std::fabs(out[size_t(i)]) > 1e-4f) { if (quiet >= long(0.005 * SR)) got.push_back(i); quiet = 0; }
            else ++quiet;
        }
        const long lat = got.empty() || want.empty() ? 0 : got[0] - want[0];
        long worst = 0;
        size_t matched = 0;
        for (size_t i = 0; i < std::min(got.size(), want.size()); ++i) { worst = std::max(worst, std::labs(got[i] - want[i] - lat)); ++matched; }
        std::printf("     ten minutes, ten tempos (72 to 175 bpm), %d jumps back, uneven blocks: %zu quarters due, %zu heard, %ld samples after the grid, the worst %ld off that\n",
                    jumps, want.size(), got.size(), lat, worst);
        check(want.size() > 1000 && got.size() == want.size(), "host sync: every quarter of ten minutes heard, none extra");
        check(std::labs(lat - e.latencySamples()) <= 1, "host sync: on the host's grid (the reported latency after it, as the MIDI, within a sample)");
        check(worst <= 1, "host sync: no drift over ten minutes, ten tempo changes and the loops (every click within a sample)");
    }

    std::printf("%s\n", failures ? "SYNC TEST FAILED" : "SYNC TEST PASSED");
    return failures ? 1 : 0;
}
