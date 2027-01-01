// SPDX-License-Identifier: MIT
// A microphone that is a device of its own, with a clock of its own. Its sound waits here, and is read a hair faster or
// slower to stay as far behind as it began. One thread writes and one reads.
#pragma once
#include <algorithm>
#include <atomic>
#include <cstdint>
#include <vector>

namespace s88::app {

class Input {
public:
    /// @param rate The microphone's. @param block The frames that it gives at once. Neither thread may be at work.
    void begin(double rate, int block) {
        inRate = rate;
        inBlock = block;
        at = -1;
        written = 0;
    }
    /// What it keeps in hand, in its own frames: one of its blocks may be on its way, and a little more.
    double slack() const { return inBlock + 64.0; }
    double rate() const { return inRate; }

    void write(const float* L, const float* R, int n) {
        const uint64_t w = written.load(std::memory_order_relaxed);
        for (int i = 0; i < n; ++i) {
            ring[((w + uint64_t(i)) % room) * 2] = L[i];
            ring[((w + uint64_t(i)) % room) * 2 + 1] = R[i];
        }
        written.store(w + uint64_t(n), std::memory_order_release);
    }
    /// N frames at RATE. False: there is not enough yet, and nothing is written.
    bool read(float* L, float* R, int n, double rate) {
        const double w = double(written.load(std::memory_order_acquire)), step = inRate / rate, want = n * step + slack();
        if (at < 1 || w - at < n * step * 1.01 + 3 || w - at > want * 3 + 4096) { // (the start, or one of the two stood still)
            if (w < want + 4) return false;
            at = w - want;
            behind = want;
        }
        behind += (w - at - behind) * 0.01;
        const double pace = step * (1 + std::clamp((behind - want) / want * 0.002, -0.002, 0.002));
        for (int i = 0; i < n; ++i, at += pace) {
            const auto k = uint64_t(at);
            const float x = float(at - double(k));
            for (uint64_t c = 0; c < 2; ++c) {
                const float a = ring[((k - 1) % room) * 2 + c], b = ring[(k % room) * 2 + c];
                const float d = ring[((k + 1) % room) * 2 + c], e = ring[((k + 2) % room) * 2 + c];
                (c ? R : L)[i] = b + 0.5f * x * (d - a + x * (2 * a - 5 * b + 4 * d - e + x * (3 * (b - d) + e - a)));
            }
        }
        return true;
    }

private:
    static constexpr uint64_t room = 1 << 15;
    std::vector<float> ring = std::vector<float>(room * 2);
    std::atomic<uint64_t> written {0};
    double inRate = 48000, at = -1, behind = 0;
    int inBlock = 512;
};

} // namespace s88::app
