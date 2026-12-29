// Loss Studio: a loop's inserts. Each generation is copied through them as it is written, so what they do builds up
// pass after pass. They run in recorded-frame time: a delay or an LFO is on the tape, and a varispeed playback carries
// it. A chain that is late (a LIMITER's look-ahead, a USER program's frame) gives each frame back where it was taken,
// so the loop does not drift. The copy's frames are kept in a journal (LossMemory.h) with their place; the inserts run
// over the journal after the block and write each frame back, clamped to 16 bits, then post it for the level match.
// Memory is made off the audio thread (make); run() does not allocate.
#pragma once
#include "InsertPlace.h"
#include "Looper.h"
#include <algorithm>
#include <cmath>
#include <vector>

namespace s88 {

class LossInserts {
public:
    static constexpr int lateCap = PDC_CAP; // the longest latency given back (a longer chain's tail is dropped)
    // made the first time a song puts an insert on this loop (the message thread), then kept
    void make(int maxBlock) {
        if (ready.load(std::memory_order_acquire)) return;
        block = std::max(1, maxBlock);
        journal.make(size_t(lateCap) + size_t(64) * size_t(block));
        bufL.assign(size_t(block), 0.f);
        bufR.assign(size_t(block), 0.f);
        ready.store(true, std::memory_order_release);
    }
    // (one thread, or none that plays.) It is a megabyte: given back once the song has no insert here
    void drop(LossMemory& m) {
        if (!made()) return;
        if (m.journal == &journal) m.journal = nullptr;
        ready.store(false, std::memory_order_release);
        journal = LossJournal(); bufL = {}; bufR = {};
    }
    void reset(LossMemory& m) {
        attach(m, false);
        virt = lastLate = 0;
    }
    bool made() const { return ready.load(std::memory_order_acquire); }
    // the audio thread, before the looper's block: the memory writes to the journal while the loop has inserts
    void attach(LossMemory& m, bool on) {
        LossJournal* want = on && made() ? &journal : nullptr;
        if (m.journal != want) { journal.clear(); m.journal = want; }
    }
    // after the looper's block: the frames it copied through the loop's inserts, and back
    void run(LossMemory& m, const Looper::Loop& loop, const InsertRow& row,
             const Song& song, const FxCtx& ctx, double sr, uint32_t seed) {
        if (m.journal != &journal || loop.len <= 0 || loop.steps <= 0) return;
        auto& j = journal;
        const uint64_t room = j.ring.size() - size_t(lateCap) - size_t(block);
        if (j.head - j.fed > room) j.fed = j.start = j.head; // (more than it can hold: those frames stay as copied)
        while (j.fed < j.head) feed(m, loop, row, song, ctx, sr, seed, int(std::min<uint64_t>(uint64_t(block), j.head - j.fed)), false);
        // the copy stopped (a pass taken once, the transport stopped, a seek): the last frames still in the inserts
        // given back, by running silence through them
        if (!m.copying() && j.fed > j.start) {
            int left = int(std::min<uint64_t>(uint64_t(lastLate), j.fed - j.start));
            while (left > 0) {
                const int count = std::min(left, block);
                feed(m, loop, row, song, ctx, sr, seed, count, true);
                left -= count;
            }
            virt = 0;
            j.start = j.fed;
        }
    }
    int latency() const { return lastLate; }

private:
    // count frames through the chain: the journal's next (or silence, zeros) in; each one out written back to the frame
    // the chain's latency before it, clamped to 16 bits, and posted
    void feed(LossMemory& m, const Looper::Loop& loop, const InsertRow& row,
              const Song& song, const FxCtx& ctx, double sr, uint32_t seed, int count, bool zeros) {
        auto& j = journal;
        const uint64_t t0 = j.fed + virt;
        for (int i = 0; i < count; ++i) {
            float l = 0, r = 0;
            if (!zeros) {
                const auto& e = j.ring[(j.fed + uint64_t(i)) & j.mask];
                const int16_t* f = m.frameAt(e.page, e.frame);
                l = f[0] / 32768.f;
                r = f[1] / 32768.f;
            }
            bufL[size_t(i)] = l;
            bufR[size_t(i)] = r;
        }
        Clock clk;
        clk.inc16 = loop.steps / double(loop.len);
        clk.pos16 = zeros ? 0 : double(j.ring[j.fed & j.mask].frame) * clk.inc16;
        clk.bpm = song.bpm;
        clk.sr = sr;
        clk.running = true;
        clk.grid.bar = song.bar;
        FxCtx c = ctx;
        c.pos16 = clk.pos16; c.inc16 = clk.inc16; c.bpm = clk.bpm; c.running = true;
        int late = 0;
        for (int k = 0; k < row.size(); ++k) {
            const InsertSlot& s = row[size_t(k)];
            InsertProc* const p = procOf(s);
            if (!s.on || s.type == INS_OFF || p == nullptr) continue;
            p->process(s, bufL.data(), bufR.data(), count, clk, seed + uint32_t(k), &c, nullptr);
            late += p->latency();
        }
        late = std::min(late, lateCap);
        lastLate = late;
        const auto q = [](float v) {
            if (!(v == v)) return int16_t(0);
            return int16_t(std::clamp(std::lround(double(v) * 32768.), -32768L, 32767L));
        };
        for (int i = 0; i < count; ++i) {
            const uint64_t t = t0 + uint64_t(i);
            if (t < j.start + uint64_t(late)) continue; // (the chain's first frames: silence it was primed with)
            const uint64_t src = t - uint64_t(late);
            if (src >= j.fed + uint64_t(zeros ? 0 : count)) continue;
            const auto& e = j.ring[src & j.mask];
            int16_t* f = m.frameAt(e.page, e.frame);
            f[0] = q(bufL[size_t(i)]);
            f[1] = q(bufR[size_t(i)]);
            m.post(e.page, e.frame, e.pass, f[0], f[1]);
        }
        if (zeros) virt += uint64_t(count);
        else j.fed += uint64_t(count);
    }
    LossJournal journal;
    std::vector<float> bufL, bufR;
    int block = 1, lastLate = 0;
    uint64_t virt = 0;
    std::atomic<bool> ready { false };
};

} // namespace s88
