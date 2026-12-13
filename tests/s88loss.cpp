// Standalone routing and clock checks. Compile with src/stellate88/Looper.cpp.
#include "../src/stellate88/Looper.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <limits>
#include <vector>

using namespace s88;
int main() {
    Looper lp;
    constexpr int frames = 512;
    std::vector<uint64_t> mem(Looper::bytes(frames) / 8 + 1);
    lp.setBuffers(0, mem.data(), frames);
    float input[frames] {}, left[frames] {}, right[frames] {};
    float* ol[numLoops] = {left}, *orr[numLoops] = {right};
    Looper::Ctx c;
    c.lossPass = true;
    c.playing = true;
    c.late16 = 3;
    c.sps = 32;
    c.p0 = 3.5;
    c.n = 128;
    auto& r = c.bus[0];
    r.active = true;
    r.left = r.right = input;
    r.grid = 4;
    r.length = 1;
    auto run = [&] { lp.process(c, nullptr, nullptr, ol, orr); };
    // Start and finish between the edges of the same block. An internal bus
    // has no microphone latency. A pulse just before the beat must be absent.
    input[15] = 1;
    input[16] = .25f;
    input[17] = std::numeric_limits<float>::infinity();
    input[47] = -.5f;
    assert(lp.act(0, LA_REC, false, true, 48000, true));
    run();
    const auto& l = lp.loop(0);
    assert(l.state == LP_PLAY && l.len == 32 && l.steps == 1 && l.start16 == 4);
    assert(left[47] == 0 && std::abs(left[48] - .25f) < .0001f && left[49] == 0);
    assert(std::abs(right[79] + .5f) < .0001f && left[48] == left[80]);
    // Bypass must leave the dry mix alone while the read head advances.
    r.silent = true;
    c.n = 8;
    c.p0 = 8;
    run();
    assert(l.pos == .25f && left[0] == 0);
    r.silent = false;
    r.monitor = true;
    input[0] = .625f;
    run();
    assert(left[0] == .625f);
    // Recall the one-step loop, then change tempo halfway through it.
    std::vector<int16_t> copy(l.buf, l.buf + 2 * l.len);
    assert(lp.load(0, copy.data(), 32, 1, 0, false, 1));
    r.monitor = false;
    c.sps = 64;
    c.p0 = 8.5;
    run();
    assert(l.pos == .625f);
    lp.act(0, LA_CLEAR, true, false, 48000);
    r.length = 16;
    r.grid = 16;
    c.p0 = 15.5;
    c.n = 64;
    lp.act(0, LA_REC, true, false, 48000, true);
    run();
    assert(l.state == LP_REC && l.len == 32);
    lp.transportStopped(16.5, 64);
    assert(l.state == LP_EMPTY && !l.len);
    // If undo removes a connection mid-capture, cancel it without taking mic input.
    lp.act(0, LA_REC, true, false, 48000, true);
    run();
    assert(l.state == LP_REC);
    c.lossPass = r.active = false;
    lp.process(c, input, input, ol, orr);
    assert(l.state == LP_EMPTY && !l.len);
    std::puts("Loss Studio clock, monitoring, bypass, recall, interruption and input isolation passed");
}
