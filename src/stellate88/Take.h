// A take (docs/machine/recording.md 44.12): stereo, in floating point at its own rate, in parts of partFrames frames, so a long
// one grows a part at a time and never moves. No allocation in at() or TakeSink::put (the audio thread).
#pragma once
#include "Heap.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <memory>
#include <vector>

namespace s88 {

/// A stereo recording at its own sample rate. The recorder, importers,
/// editor, saved loops and KEEP store samples in parts of 65,536 frames.
/// Appending a part never moves earlier sample data. Floating-point takes
/// preserve levels above full scale. Packed takes store signed 16-bit samples.
struct Take {
    static constexpr int partBits = 16;
    static constexpr long partFrames = 1L << partBits;
    using Part = std::shared_ptr<float>; // (interleaved: 2 * partFrames, silent; null: no memory for it, Heap.h)
    static Part part(int channels = 2) { const size_t n = size_t(partFrames) * channels * sizeof(float); if (!heap::fits(n, n)) return Part(); float* p = static_cast<float*>(std::calloc(size_t(partFrames) * channels, sizeof(float))); return p ? Part(p, std::free) : Part(); }
    using Part16 = std::shared_ptr<int16_t>; // (a long loop of tape is kept in 16 bits, as it is on the tape: TapeTable.h shares these parts)
    static Part16 part16() { constexpr size_t n = size_t(partFrames) * 4; if (!heap::fits(n, n)) return Part16(); int16_t* p = static_cast<int16_t*>(std::calloc(size_t(partFrames) * 2, sizeof(int16_t))); return p ? Part16(p, std::free) : Part16(); }
    static int16_t to16(float v) { return int16_t(std::lround(std::clamp(v * 32768.f, -32768.f, 32767.f))); }
    int rate = 48000;
    long n = 0;
    std::vector<std::shared_ptr<const float>> parts;
    std::vector<std::shared_ptr<const int16_t>> packed; // (in place of parts; null: a silent one)
    // Shipped mono recordings keep one exact float per frame. Like a
    // packed loop they can have stereo replacements for edited parts.
    std::vector<std::shared_ptr<const float>> mono;
    bool stereo() const { return mono.empty() && packed.empty(); }
    size_t count() const { return !mono.empty() ? mono.size() : packed.empty() ? parts.size() : packed.size(); }
    float at(long f, int ch) const {
        if (f < 0 || f >= n) return 0.f;
        const size_t k = size_t(f >> partBits), i = size_t((f & (partFrames - 1)) * 2 + ch);
        // Fixed loops can share the packed source and replace just
        // the edited parts with float samples.
        if (stereo() || (!parts.empty() && parts[k])) return parts[k] ? parts[k].get()[i] : 0.f; // (null: with the page, StudioStreams.cpp)
        if (!mono.empty()) return mono[k].get()[i / 2];
        const int16_t* p = packed[k].get();
        return p ? float(p[i]) * (1.f / 32768) : 0.f;
    }
    long bytes() const { return n * (stereo() ? 8 : 4); }
    // a part that is with the page (StudioStreams.cpp) is null, and silent
    bool has(size_t k) const { return !mono.empty() || (packed.empty() ? parts[k] != nullptr : packed[k] != nullptr); }
    bool here() const { for (size_t k = 0; k < count(); ++k) if (!has(k)) return false; return true; }
    void drop(size_t k) { if (packed.empty()) parts[k] = nullptr; else packed[k] = nullptr; }
    // frames [f, f + most) as far as they lie together; how many (0: past an end)
    long run(long f, long most, const float*& p) const {
        if (f < 0 || f >= n || most < 1) return 0;
        const long at = f & (partFrames - 1);
        if (!stereo() && (parts.empty() || !parts[size_t(f >> partBits)])) {
            // A packed part, a little at a time until the next call on this thread.
            constexpr long some = 1024;
            static thread_local float buf[some * 2];
            const long m = std::min({ most, some, partFrames - at, n - f });
            for (long i = 0; i < m; ++i) { buf[2 * i] = this->at(f + i, 0); buf[2 * i + 1] = this->at(f + i, 1); }
            p = buf;
            return m;
        }
        if (!parts[size_t(f >> partBits)]) {
            static const float none[2048] = {};
            p = none;
            return std::min({ most, 1024L, partFrames - at, n - f });
        }
        p = parts[size_t(f >> partBits)].get() + at * 2;
        return std::min({ most, partFrames - at, n - f });
    }
    void trim() { // (its last part no larger than what is in it)
        const long left = n & (partFrames - 1);
        if (!left) return;
        auto shrink = [&](auto& bank, long channels) {
            if (bank.empty() || !bank.back()) return;
            const auto count = size_t(left * channels);
            float* p = static_cast<float*>(std::malloc(count * sizeof(float)));
            if (!p) return;
            std::copy_n(bank.back().get(), count, p);
            bank.back() = std::shared_ptr<const float>(p, std::free);
        };
        shrink(mono, 1);
        shrink(parts, 2);
    }
};

// a take from interleaved stereo frames, given in as many pieces as they come
class TakeWriter {
public:
    explicit TakeWriter(int rate, bool pack = false, bool mono = false) : t(std::make_shared<Take>()), small(pack), single(mono) { t->rate = rate; } // pack: in 16 bits
    bool add(const float* x, long frames) { // false: no more memory
        while (frames > 0) {
            const long at = t->n & (Take::partFrames - 1), m = std::min(frames, Take::partFrames - at);
            if (small) {
                if (at == 0) { open16 = Take::part16(); if (!open16) return false; t->packed.push_back(open16); }
                for (long i = 0; i < m * 2; ++i) open16.get()[size_t(at * 2 + i)] = x[i] == x[i] ? Take::to16(x[i]) : int16_t(0);
                t->n += m; x += m * 2; frames -= m;
                continue;
            }
            if (single) {
                if (at == 0) { open = Take::part(1); if (!open) return false; t->mono.push_back(open); }
                for (long i = 0; i < m; ++i) {
                    float v = x[2 * i];
                    open.get()[at + i] = std::abs(v) < 1e6f ? v : 0.f;
                }
                t->n += m; x += m * 2; frames -= m;
                continue;
            }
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
    int frameBytes() const { return small || single ? 4 : 8; }
    std::shared_ptr<const Take> done() { open.reset(); open16.reset(); if (t->n < 1) return nullptr; t->trim(); return std::move(t); } // (null: nothing in it)
private:
    std::shared_ptr<Take> t;
    Take::Part open;
    Take::Part16 open16;
    bool small, single;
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

/// Copy interleaved audio into a stereo take off the audio thread.
/// @param x Input samples. Mono feeds both sides. With more than two channels,
/// only the first pair is copied.
/// @param frames Number of input frames, greater than zero.
/// @param ch Number of interleaved channels, at least one.
/// @param rate Frames per second from 1,000 to 384,000, rounded to an integer.
/// @return Shared recording, or null for invalid input or insufficient memory.
std::shared_ptr<const Take> makeTake(const float* x, size_t frames, int ch, double rate);
/// Resample a recording off the audio thread with a windowed sinc filter.
/// @param t Source recording. The original remains available for undo.
/// @param rate Target frames per second. Values below 1,000 leave the rate unchanged.
/// @return The original take if no conversion is needed, otherwise a new
/// take or null if allocation fails.
std::shared_ptr<const Take> takeAt(const std::shared_ptr<const Take>& t, int rate);
// its frames interleaved, at another rate if asked, at most `most` of them (0: all)
std::vector<float> takeFrames(const std::shared_ptr<const Take>& t, int rate = 0, size_t most = 0);

} // namespace s88
