// ADVANCE NOTICE, live (docs/ADVANCE-NOTICE.md). In C++ because its frame is as long as a beat, where an SPL frame is
// 43 ms at most, and because it must say how late it is and work out a long transform a little at a time.
// The sums are those of ui/advance-notice-dsp.js, and tests/s88notice.cpp holds both to one table.
#pragma once
#include "S88Fft.h"
#include <atomic>
#include <cstdint>
#include <memory>
#include <vector>

namespace s88 {
struct InsertSlot;

namespace notice {
// Its settings, in the order of the insert's: EARLY in sixteenths of a beat (1..64), the rest 0..100.
enum { EARLY, DAMAGE, WATER, TONE, SOFT, LEVEL, KNOBS };
constexpr int RING = 65536;

// how many samples before its hit a shadow begins. Halved until the mixer can wait for it
int lead(float early, double bpm, double sr);
// how late the insert is with that lead: Pdc.h holds everything else back by as much
int late(int lead, double sr);

// A transform for each length a shadow may have: the one asked for, and shorter ones for hits close together.
// Made off the audio thread.
class Tools {
public:
    Tools(int lead, double sr);
    int longest() const { return most; }
    // the longest shadow it can make that is no longer than room, or 0
    int fit(int room) const;
    const FftPlan* plan(int half) const;
    // the longest length, no longer than this, that a transform is quick at
    static int smooth(int half);

private:
    struct Size { int half; FftPlan fft; };
    std::vector<Size> sizes; // shortest first
    int most;
};

// One shadow, made in short steps. in: half + ahead(half) samples a side, the hit at half
class Caster {
public:
    explicit Caster(double sr);
    static int ahead(int half);
    static int steps(int half, double sr);
    struct How { float damage, water, tone, gain; };
    void begin(const Tools& tools, int half, const How& how);
    // the next step for one side. x(i) is sample i of the frame. True when out holds the shadow, half samples
    template <class Read> bool step(const Read& x);
    float* out() { return y.data(); }

private:
    template <class Read> void fold(int half, const Read& x);
    void turn(int half, double scale);
    void coarse(int half, float damage, bool keep);
    void unfold(int half);
    double sr;
    int half = 0, at = 0, wetHalf, wetAt = 0;
    How how {};
    const Tools* tools = nullptr;
    FftPlan shortFft;
    std::vector<double> z; // the numbers being turned: half of them, as half / 2 pairs
    std::vector<float> u, y, wet;
};
} // namespace notice

class AdvanceNotice {
public:
    explicit AdvanceNotice(double sr);
    ~AdvanceNotice();
    // off the audio thread, when a song is set: transforms for its tempo and EARLY
    void provision(const InsertSlot&, double bpm);
    void reclaim() { delete spent.exchange(nullptr, std::memory_order_acq_rel); }
    int madeFor() const { return made; } // (the lead)
    void reset();
    // The sound LATE samples behind, and the shadow of what is still to come. late: what insertLatency told the mixer
    void process(const InsertSlot&, float* left, float* right, int n, int late);
    int shadows() const { return cast; } // (since it was reset, for the tests)

private:
    struct Hit { int64_t at; int half; notice::Caster::How how; };
    void listen(const InsertSlot&);
    void judge(const InsertSlot&, int64_t hop);
    void work(int64_t due);
    void oneStep();
    float mono(int64_t i) const;

    double sr;
    notice::Caster caster;
    std::vector<float> in[2], shade[2];
    std::unique_ptr<notice::Tools> tools;
    std::atomic<notice::Tools*> fresh { nullptr }, spent { nullptr };
    int made = 0; // (the lead that provision made last)

    int64_t now = 0;
    int cur = 0, next = 0, fade = 0;
    // Listening: a value for each 128 samples, how much each of three bands has just grown
    static constexpr int HOP = 128, HOPS = 1024;
    float a = 0, a2 = 0, b = 0, sum[3] = {};
    float bands[3][HOPS] = {}, grown[HOPS] = {};
    float peak = 0, top = 0;
    int64_t last = -1;
    static constexpr int QUEUE = 64;
    void take();
    Hit queue[QUEUE];
    int head = 0, waiting = 0, side = 0, cast = 0;
    bool busy = false;
};
} // namespace s88
