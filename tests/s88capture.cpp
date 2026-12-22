// The native machine's audio input (roadmap 6; src/machine/Capture88.h), driven with no device: a fake one pushes
// frames in its own blocks and the chips pull theirs. What is pushed comes out in order once the ring has primed; a
// mono input is on both sides; frames that have not come are silence; a ring left to fill catches up to now; off, the
// engine has no input. And end to end: a tone from the fake device, through the ring, into the AUDIO track's recorder
// at the native machine's rate and block (48 kHz, 256), lands as a take that holds the tone.
#include "../src/machine/Capture88.h"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <string>
#include <thread>
#include <vector>

using namespace s88;
using s88m::Capture88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
// frames a..b of a ramp (frame i: left i + 1, right -(i + 1)), interleaved
std::vector<float> ramp(int a, int b, int ch = 2) {
    std::vector<float> v;
    for (int i = a; i < b; ++i) { v.push_back(float(i + 1)); if (ch > 1) v.push_back(-float(i + 1)); }
    return v;
}
} // namespace

int main() {
    // ---------------------------------------------------------------- the ring
    {
        Capture88 c;
        std::vector<float> L(4096, 9.f), R(4096, 9.f);
        const auto in = ramp(0, 256);
        c.push(in.data(), 256, 2);
        check(!c.pull(L.data(), R.data(), 256) && L[0] == 9.f && c.waiting() == 0, "off: no input, and what a device pushes is not kept");
        c.start();
        check(c.on(), "on");
        c.push(in.data(), 256, 2);
        check(c.pull(L.data(), R.data(), 256) && L[0] == 0.f && R[255] == 0.f && c.waiting() == 256, "not primed (256 waiting): silence, the frames kept");
        const auto in2 = ramp(256, 736); // (a device's block is not the chips': 480 here)
        c.push(in2.data(), 480, 2);
        bool same = c.pull(L.data(), R.data(), 256);
        for (int i = 0; i < 256 && same; ++i) same = L[size_t(i)] == float(i + 1) && R[size_t(i)] == -float(i + 1);
        check(same, "primed: the first frames pushed come out first, left and right");
        same = c.pull(L.data(), R.data(), 256);
        for (int i = 0; i < 256 && same; ++i) same = L[size_t(i)] == float(i + 257);
        check(same && c.waiting() == 224, "... and the next block follows on");
        // asked for more than has come: what there is, then silence; it primes again before it hands over more
        same = c.pull(L.data(), R.data(), 256);
        for (int i = 0; i < 256 && same; ++i) same = L[size_t(i)] == (i < 224 ? float(i + 513) : 0.f);
        check(same && c.starved.load() == 32, "frames that have not come are silence (32 short)");
        const auto in3 = ramp(736, 936);
        c.push(in3.data(), 200, 2);
        check(c.pull(L.data(), R.data(), 64) && L[0] == 0.f && c.waiting() == 200, "... and it waits to prime again");
        // a mono device: on both sides
        c.start();
        const auto mono = ramp(0, 600, 1);
        c.push(mono.data(), 600, 1);
        same = c.pull(L.data(), R.data(), 256);
        for (int i = 0; i < 256 && same; ++i) same = L[size_t(i)] == float(i + 1) && R[size_t(i)] == float(i + 1);
        check(same, "start again: what waited is thrown away; a mono input is on both sides");
        // left to fill (the chips stopped asking): the oldest go, and the ring is near now again
        c.start();
        const auto big = ramp(0, 8000);
        c.push(big.data(), 8000, 2);
        same = c.pull(L.data(), R.data(), 256);
        const int skipped = 8000 - (int(Capture88::kPrime) + 256);
        for (int i = 0; i < 256 && same; ++i) same = L[size_t(i)] == float(skipped + i + 1);
        check(same && c.dropped.load() == skipped && c.waiting() == Capture88::kPrime, "8000 frames behind: it catches up to " + std::to_string(Capture88::kPrime) + " waiting");
        // more than it holds: the rest is left out, nothing written over
        c.start();
        c.pull(L.data(), R.data(), 1);
        const auto huge = ramp(0, 20000);
        c.push(huge.data(), 20000, 2);
        check(c.waiting() == Capture88::kSize && c.refused.load() == 20000 - int(Capture88::kSize), "more than the ring holds: the rest is left out");
        c.stop();
        check(!c.pull(L.data(), R.data(), 256), "off again: no input");
    }
    // ---------------------------------------------------------------- two threads: a device pushing as the chips pull
    {
        Capture88 c;
        c.start();
        const int total = 2000000;
        std::thread dev([&] {
            std::vector<float> b(480 * 2);
            for (int i = 0; i < total; i += 480) {
                for (int k = 0; k < 480; ++k) { b[size_t(k * 2)] = float(i + k + 1); b[size_t(k * 2 + 1)] = -b[size_t(k * 2)]; }
                c.push(b.data(), 480, 2);
                if ((i / 480) % 8 == 0) std::this_thread::yield();
            }
        });
        std::vector<float> L(256), R(256);
        bool sound = true;
        long got = 0, spins = 0;
        float last = 0;
        const auto step = [&] {
            c.pull(L.data(), R.data(), 256);
            for (int k = 0; k < 256; ++k) {
                const float v = L[size_t(k)];
                if (v == 0.f) continue; // (silence: not primed, or short)
                // in order: each frame after the one before (frames may be missing, never back; a float counts to 2^24)
                if (R[size_t(k)] != -v || v <= last) sound = false;
                last = v; ++got;
            }
        };
        while (c.waiting() < 480 && spins++ < 100000000) std::this_thread::yield();
        for (int i = 0; i < 20000; ++i) step();
        dev.join();
        for (int i = 0; i < 200; ++i) step();
        check(sound && got > 0, "pushed on one thread and pulled on another: every frame whole and in order (" + std::to_string(got) + " heard)");
    }
    // ---------------------------------------------------------------- end to end: the fake device into the recorder
    {
        constexpr int RATE = 48000, BLOCK = 256, DEV = 480; // the native machine's rate and block; a 10 ms device
        Studio studio;
        studio.prepare(RATE, BLOCK);
        studio.setSong(std::string("{\"v\":3,\"name\":\"A\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"seed\":7,"
                       "\"tracks\":[{\"name\":\"VOX\",\"mode\":4,\"level\":100,\"pan\":0,\"inserts\":[],\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],\"clips\":[]}],"
                       "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":8}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}"));
        Capture88 cap;
        std::vector<float> L(BLOCK), R(BLOCK), inL(BLOCK), inR(BLOCK), dev(DEV * 2);
        long clock = 0, devClock = 0;
        const double hz = 440;
        // as Snd88::render does, with the device a block ahead of the chips at most
        const auto run = [&](long frames) {
            for (long i = 0; i < frames; i += BLOCK) {
                while (devClock + DEV <= clock + BLOCK) {
                    for (int k = 0; k < DEV; ++k) { const float v = float(0.4 * std::sin(2 * M_PI * hz * double(devClock + k) / RATE)); dev[size_t(k * 2)] = v; dev[size_t(k * 2 + 1)] = -0.5f * v; }
                    cap.push(dev.data(), DEV, 2);
                    devClock += DEV;
                }
                const bool heard = cap.pull(inL.data(), inR.data(), BLOCK);
                studio.engine().setInput(heard ? inL.data() : nullptr, heard ? inR.data() : nullptr);
                studio.engine().process(L.data(), R.data(), nullptr, BLOCK);
                clock += BLOCK;
                studio.idle();
            }
        };
        run(BLOCK * 4);
        cap.start(); // (DMAOS's audioInput(true), before it arms the recorder)
        run(BLOCK * 8);
        check(studio.recordAudio(0, 1, 2, 1), "armed: punch in at bar 2, out at bar 3, a bar counted in");
        run(RATE * 7);
        const Json& clips = studio.song()["tracks"][size_t(0)]["clips"];
        check(clips.size() == 1 && clips[size_t(0)]["at"].num(-1) == 16, "the take lands as a clip at bar 2");
        const Media* m = clips.size() ? studio.media().find(int(clips[size_t(0)]["media"].integer(-1))) : nullptr;
        const long n = m ? long(m->frames()) : 0;
        check(m && std::labs(n - 2L * RATE) <= 2, "a bar of it, at the recorder's rate (" + std::to_string(n) + " frames)");
        if (m && n > 1000) {
            double sl = 0, sr = 0, cross = 0;
            int rises = 0;
            long first = -1, last = -1;
            for (long i = 0; i < n; ++i) {
                const double l = double(m->take->at(i, 0)), r = double(m->take->at(i, 1));
                sl += l * l; sr += r * r; cross += l * r;
                if (i > 0 && m->take->at(i - 1, 0) < 0 && m->take->at(i, 0) >= 0) { if (first < 0) first = i; last = i; ++rises; }
            }
            const double rl = std::sqrt(sl / double(n)), rr = std::sqrt(sr / double(n)), f = rises > 1 ? double(rises - 1) * RATE / double(last - first) : 0;
            check(std::fabs(f - hz) < 1, "the take is the device's tone (" + std::to_string(f) + " Hz)");
            check(std::fabs(rl - 0.4 / std::sqrt(2.0)) < 0.01 && std::fabs(rr - 0.2 / std::sqrt(2.0)) < 0.01 && cross < 0,
                  "at its level, the right side its own (" + std::to_string(rl) + ", " + std::to_string(rr) + ")");
        } else check(false, "a take to read");
        check(cap.starved.load() == 0 && cap.dropped.load() == 0 && cap.refused.load() == 0, "no frame short, thrown away or left out on the way");
        // the input off: the next take is silence
        cap.stop();
        studio.command({ Command::Stop });
        run(BLOCK * 8);
        check(studio.recordAudio(0, 3, 4, 0), "armed again, the input off");
        run(RATE * 3);
        const Json& clips2 = studio.song()["tracks"][size_t(0)]["clips"];
        const Media* m2 = clips2.size() == 2 ? studio.media().find(int(clips2[size_t(1)]["media"].integer(-1))) : nullptr;
        bool quiet = m2 != nullptr;
        for (long i = 0; m2 && i < m2->frames() && quiet; ++i) quiet = m2->take->at(i, 0) == 0 && m2->take->at(i, 1) == 0;
        check(quiet, "off: the recorder hears nothing");
    }
    std::printf(failures ? "\n%d FAILED\n" : "\nall passed\n", failures);
    return failures ? 1 : 0;
}
