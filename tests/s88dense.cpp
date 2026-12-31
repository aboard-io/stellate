// Dense MIDI: a block longer than the engine was prepared for, with 2000 events in it, plays every one at its sample. The same events
// given in short blocks sound the same, and the notes let go last, and the pedal, do not hang.
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>

using namespace s88;

int main() {
    const char* song = "{\"v\":5,\"tracks\":[{\"mode\":0,\"midiCh\":1,\"patch\":{\"algo\":11,\"level\":90,\"cut\":127,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":90,\"env\":{\"a\":1,\"d\":100,\"s\":80,\"r\":20}}]}}],\"mix\":{\"limiter\":0,\"consoleOn\":0}}";
    constexpr int N = 4096;
    std::vector<MidiEvent> events { { 0, 0xB0, 64, 127 } };
    for (int i = 0; i < 2000; ++i) events.push_back({ 1 + i * 2, uint8_t(i % 2 ? 0x80 : 0x90), uint8_t(48 + i / 2 % 12), uint8_t(i % 2 ? 0 : 90) });
    events.push_back({ N - 1, 0xB0, 64, 0 });
    const auto play = [&](int prepared, int block) {
        Studio s; s.prepare(48000, prepared); s.setSong(std::string(song)); s.idle(); std::vector<float> l(size_t(N * 8)), r(l); s.engine().process(l.data(), r.data(), nullptr, 64); s.idle();
        for (int at = 0; at < N; at += block) {
            std::vector<MidiEvent> mine; for (auto e : events) if (e.offset >= at && e.offset < at + block) { e.offset -= at; mine.push_back(e); }
            s.engine().process(&l[size_t(at)], &r[size_t(at)], nullptr, block, mine.data(), int(mine.size()));
        }
        for (int at = N; at < N * 8; at += 64) s.engine().process(&l[size_t(at)], &r[size_t(at)], nullptr, 64);
        return l;
    };
    const auto most = [](const std::vector<float>& x, int a, int b) { float m = 0; for (int i = a; i < b; ++i) m = std::max(m, std::fabs(x[size_t(i)])); return m; };
    const auto shorter = play(128, 128), whole = play(1024, N);
    float apart = 0; for (size_t i = 0; i < whole.size(); ++i) apart = std::max(apart, std::fabs(whole[i] - shorter[i]));
    const float heard = most(whole, 0, N), left = most(whole, N * 6, N * 8);
    std::printf("heard %.4f, left at the end %.6f, one block and 32 short ones: %.6f apart\n", double(heard), double(left), double(apart));
    const bool ok = heard > 0.01f && left < heard * 0.001f && apart < heard * 0.001f;
    std::printf(ok ? "all is well\n" : "FAILED\n");
    return ok ? 0 : 1;
}
