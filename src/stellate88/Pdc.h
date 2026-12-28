// PDC: the delay compensation (docs/STELLATE88.md section 69). An insert that reports latency (latency(), in samples)
// makes its track late; the engine delays the paths that are early so everything meets in time at each place signals
// add: the tracks into a GROUP, the tracks and GROUPs into the sends and the master, the KEY into the insert it keys.
// A PdcLine is one such delay: a ring of PDC_CAP samples (one or two channels), made off the audio thread
// (Engine::setSnapshot, the first time a song may need it) and never freed while the engine runs. A change of its
// delay crossfades the old read into the new over PDC_FADE samples: no click. At a delay of 0 it leaves the signal as
// it is (the samples untouched), and keeps writing its ring, so a delay that comes later has the past to read.
#pragma once
#include <algorithm>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

namespace s88 {

constexpr int PDC_CAP = 65536;  // the longest delay a path may need (1.36 s at 48 kHz), a power of two
constexpr int PDC_FADE = 256;   // a change of delay: the crossfade, in samples

class PdcLine {
public:
    explicit PdcLine(int channels) { for (int c = 0; c < std::min(2, channels); ++c) buf[c].assign(PDC_CAP, 0.f); ch = std::min(2, channels); }
    // in place: L (and R, for a stereo line) delayed by the line's delay, which moves to want (0..PDC_CAP - 1)
    void run(float* L, float* R, int n, int want) {
        want = std::clamp(want, 0, PDC_CAP - 1);
        if (fade == 0 && want != cur) { nxt = want; fade = PDC_FADE; }
        float* io[2] = { L, R };
        if (fade == 0 && cur == 0) { // (still, at none: the ring written, the signal left alone)
            for (int c = 0; c < ch; ++c) for (int i = 0; i < n; ++i) buf[c][(w + size_t(i)) & MASK] = io[c][i];
            w = (w + size_t(n)) & MASK;
            return;
        }
        for (int i = 0; i < n; ++i) {
            for (int c = 0; c < ch; ++c) buf[c][w] = io[c][i];
            if (fade > 0) {
                const float g = float(PDC_FADE - fade + 1) / float(PDC_FADE);
                for (int c = 0; c < ch; ++c) io[c][i] = at(c, cur) * (1 - g) + at(c, nxt) * g;
                if (--fade == 0) { cur = nxt; if (want != cur) { nxt = want; fade = PDC_FADE; } }
            } else for (int c = 0; c < ch; ++c) io[c][i] = at(c, cur);
            w = (w + 1) & MASK;
        }
    }
    // in place, held at d exactly (no crossfade: a delay that is the sound, INS_TEST_DELAY)
    void hold(float* L, float* R, int n, int d) { cur = nxt = std::clamp(d, 0, PDC_CAP - 1); fade = 0; run(L, R, n, cur); }
    int delay() const { return fade > 0 ? nxt : cur; }
    void wipe() { for (auto& b : buf) std::fill(b.begin(), b.end(), 0.f); } // (its delay kept)
    void reset() { for (auto& b : buf) std::fill(b.begin(), b.end(), 0.f); w = 0; cur = 0; nxt = 0; fade = 0; }

private:
    static constexpr size_t MASK = PDC_CAP - 1;
    float at(int c, int d) const { return buf[c][(w + PDC_CAP - size_t(d)) & MASK]; }
    std::vector<float> buf[2];
    int ch = 2, cur = 0, nxt = 0, fade = 0;
    size_t w = 0;
};

// a line made off the audio thread and taken up there: once made it stays (freed with the engine)
struct PdcSlot {
    std::atomic<PdcLine*> line { nullptr };
    PdcSlot() = default;
    PdcSlot(const PdcSlot&) = delete;
    PdcSlot& operator=(const PdcSlot&) = delete;
    ~PdcSlot() { delete line.exchange(nullptr); }
    void make(int channels) { if (line.load(std::memory_order_acquire) == nullptr) { auto* l = new PdcLine(channels); PdcLine* none = nullptr; if (!line.compare_exchange_strong(none, l, std::memory_order_acq_rel)) delete l; } }
    PdcLine* get() const { return line.load(std::memory_order_acquire); }
};

// the meters as heard (section 69): each block's peaks kept, a row a block, and read back where the output is. A meter
// taken on a path the PDC delays later (a track into a GROUP, a split pad, an insert's reduction) reads the row from
// that much before, so it moves with what is heard and not before it. Made off the audio thread with the lines.
template <int K>
class MeterLag {
public:
    static constexpr int ROWS = 4096; // (PDC_CAP samples back at blocks of 16 or more)
    // this block's values (n samples from the engine's clock `at`) kept
    void push(uint64_t at, int n, const float* v) {
        head = (head + 1) % ROWS;
        row[head].at = at; row[head].n = n;
        std::copy(v, v + K, row[head].v);
        count = std::min(ROWS, count + 1);
    }
    // meter k as it was `lag` samples before the block pushed last (n long): the peak of the rows that overlap it
    float read(int k, int lag) const {
        if (count == 0) return 0;
        const Row& h = row[head];
        if (lag <= 0) return h.v[k];
        const int64_t a = int64_t(h.at) - lag, b = a + h.n;
        auto at = [&](int j) -> const Row& { return row[(head - count + 1 + j + 2 * ROWS) % ROWS]; }; // (oldest first)
        int lo = 0, hi = count; // the first row that ends after a
        while (lo < hi) { const int mid = (lo + hi) / 2; if (int64_t(at(mid).at) + at(mid).n <= a) lo = mid + 1; else hi = mid; }
        float m = 0;
        for (int j = lo; j < count && int64_t(at(j).at) < b; ++j) m = std::max(m, at(j).v[k]);
        return m;
    }
    void clear() { count = 0; }

private:
    struct Row { uint64_t at = 0; int n = 0; float v[K] = {}; };
    Row row[ROWS];
    int head = 0, count = 0;
};

// what a track's lanes said, and since when: the newest ROWS changes, read back as they were when the sound that is at the
// strip now was made (to the block: the strip takes a value a block)
template <int K>
class LaneLag {
public:
    static constexpr int ROWS = 512;
    void push(uint64_t at, const float* v) {
        if (count > 0 && std::equal(v, v + K, row[head].v)) return;
        head = (head + 1) % ROWS;
        row[head].at = at;
        std::copy(v, v + K, row[head].v);
        count = std::min(ROWS, count + 1);
    }
    // (older than all there is: the oldest)
    const float* at(uint64_t clock) const {
        int k = 0;
        while (k + 1 < count && row[(head - k + ROWS) % ROWS].at > clock) ++k;
        return row[(head - k + ROWS) % ROWS].v;
    }
    void clear() { count = 0; }

private:
    struct Row { uint64_t at = 0; float v[K] = {}; };
    Row row[ROWS];
    int head = 0, count = 0;
};

// one made off the audio thread and taken up there, as PdcSlot
template <class T>
struct LagSlot {
    std::atomic<T*> p { nullptr };
    LagSlot() = default;
    LagSlot(const LagSlot&) = delete;
    LagSlot& operator=(const LagSlot&) = delete;
    ~LagSlot() { delete p.exchange(nullptr); }
    void make() { if (p.load(std::memory_order_acquire) == nullptr) { auto* l = new T(); T* none = nullptr; if (!p.compare_exchange_strong(none, l, std::memory_order_acq_rel)) delete l; } }
    T* get() const { return p.load(std::memory_order_acquire); }
};

} // namespace s88
