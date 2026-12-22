// A take (docs/machine/recording.md 44.12): stereo, in floating point at its own rate, in parts of partFrames frames, so a long
// one grows a part at a time and never moves. No allocation in at() or TakeSink::put (the audio thread).
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <cstdlib>
#include <memory>
#include <vector>

namespace s88 {

struct Take {
    static constexpr int partBits = 16;
    static constexpr long partFrames = 1L << partBits;
    using Part = std::shared_ptr<float>; // (interleaved: 2 * partFrames, silent; null: no memory for it. calloc, as the browser's build has no exceptions)
    static Part part() { float* p = static_cast<float*>(std::calloc(size_t(partFrames) * 2, sizeof(float))); return p ? Part(p, std::free) : Part(); }
    int rate = 48000;
    long n = 0;
    std::vector<std::shared_ptr<const float>> parts;
    float at(long f, int ch) const { return f < 0 || f >= n ? 0.f : parts[size_t(f >> partBits)].get()[size_t((f & (partFrames - 1)) * 2 + ch)]; }
    long bytes() const { return n * 8; }
    // frames [f, f + most) as far as they lie together; how many (0: past an end)
    long run(long f, long most, const float*& p) const {
        if (f < 0 || f >= n || most < 1) return 0;
        const long at = f & (partFrames - 1);
        p = parts[size_t(f >> partBits)].get() + at * 2;
        return std::min({ most, partFrames - at, n - f });
    }
    void trim() { // (its last part no larger than what is in it)
        const long left = n & (partFrames - 1);
        if (left == 0 || parts.empty()) return;
        float* p = static_cast<float*>(std::calloc(size_t(left) * 2, sizeof(float)));
        if (!p) return;
        std::copy_n(parts.back().get(), left * 2, p);
        parts.back() = std::shared_ptr<const float>(p, std::free);
    }
};

// a take from interleaved stereo frames, given in as many pieces as they come
class TakeWriter {
public:
    explicit TakeWriter(int rate) : t(std::make_shared<Take>()) { t->rate = rate; }
    bool add(const float* x, long frames) { // false: no more memory
        while (frames > 0) {
            const long at = t->n & (Take::partFrames - 1), m = std::min(frames, Take::partFrames - at);
            if (at == 0) { open = Take::part(); if (!open) return false; t->parts.push_back(open); }
            for (long i = 0; i < m * 2; ++i) open.get()[size_t(at * 2 + i)] = x[i] == x[i] && x[i] < 1e6f && x[i] > -1e6f ? x[i] : 0.f; // (no NaN, no infinity)
            t->n += m; x += m * 2; frames -= m;
        }
        return true;
    }
    bool add(const Take& from, long a, long b) { // frames [a, b) of another
        a = std::max(0L, a); b = std::min(b, from.n);
        const float* p = nullptr;
        while (a < b) { const long m = from.run(a, b - a, p); if (m < 1 || !add(p, m)) return false; a += m; }
        return true;
    }
    long frames() const { return t->n; }
    int rate() const { return t->rate; }
    std::shared_ptr<const Take> done() { open.reset(); if (t->n < 1) return nullptr; t->trim(); return std::move(t); } // (null: nothing in it)
private:
    std::shared_ptr<Take> t;
    Take::Part open;
};

// Where the recorder writes: parts made ahead by the message thread (supply), filled by the audio thread (put). put says
// false when the next part is not there (the message thread did not come, or there was no more memory): the take ends.
class TakeSink {
public:
    static constexpr int maxParts = 4096; // (93 minutes at 48 kHz)
    static constexpr int ahead = 6;       // parts waiting: 8 s at 48 kHz, 4 at 96
    TakeSink(int r, long mostParts) : rate(r), most(std::min<long>(mostParts, maxParts)) { supply(); }
    void supply() noexcept {
        const long at = written.load(std::memory_order_acquire) >> Take::partBits;
        while (long(own.size()) < std::min(most, at + ahead)) {
            const Take::Part p = Take::part();
            if (!p) { most = long(own.size()); return; }
            own.push_back(p);
            slot[own.size() - 1].store(p.get(), std::memory_order_release);
        }
    }
    bool put(float l, float r) {
        const long f = written.load(std::memory_order_relaxed), k = f >> Take::partBits;
        if (k >= maxParts) return false;
        float* p = slot[size_t(k)].load(std::memory_order_acquire);
        if (p == nullptr) return false;
        const size_t i = size_t(f & (Take::partFrames - 1)) * 2;
        p[i] = l; p[i + 1] = r;
        written.store(f + 1, std::memory_order_release);
        return true;
    }
    // what was written, once the audio thread is done with it
    std::shared_ptr<const Take> take() {
        auto t = std::make_shared<Take>();
        t->rate = rate; t->n = written.load(std::memory_order_acquire);
        const size_t k = size_t((t->n + Take::partFrames - 1) >> Take::partBits);
        for (size_t i = 0; i < k; ++i) t->parts.push_back(own[i]);
        t->trim();
        return t;
    }
    const int rate;
private:
    long most;
    std::vector<Take::Part> own;
    std::array<std::atomic<float*>, maxParts> slot {};
    std::atomic<long> written { 0 };
};

constexpr long takeBytesMost = 1L << 30; // what the takes may fill between them: 46 minutes at 48 kHz
constexpr int takeSecsMost = 3600;       // a take's length at most

// a take from interleaved audio of ch channels: stereo (one channel both sides; past two, the first two). Null: none, or no memory
std::shared_ptr<const Take> makeTake(const float* x, size_t frames, int ch, double rate);
// the same sound at another rate (a windowed sinc)
std::shared_ptr<const Take> takeAt(const std::shared_ptr<const Take>& t, int rate);
// its frames interleaved, at another rate if asked, at most `most` of them (0: all)
std::vector<float> takeFrames(const std::shared_ptr<const Take>& t, int rate = 0, size_t most = 0);

} // namespace s88
