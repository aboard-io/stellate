// Loss Studio. One sweep builds the next stereo generation in spare memory.
// Source, completed pass and write head never alias. No allocation on playback.
#pragma once
#include "CopyWord.h"
#include "TapeCopy.h"
#include "RoomCopy.h"
#include "SurfaceCopy.h"
#include "LossMotion.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace s88 {

struct CopySettings {
    int mode = 0; // 0 freeze, 1 first pass only, 2 continuous
    int hz = 0, bits = 16; // zero Hz selects the native clock
    bool linear = true;
    int medium = 0;
    TapeSettings tape {};
    RoomSettings room {};
    int listen = 0; // latest, original, first, level-matched first or latest
    MotionSettings motion {};
    FilmSettings film {};
    DiscSettings disc {};
};

// The frames a copy wrote, in the order it wrote them, for a loop's inserts (LossInserts.h): each one's page, frame
// and pass. Made off the audio thread the first time a song puts an insert on a loop. The copy pushes, the inserts take.
struct LossJournal {
    struct Entry { int32_t frame; int16_t page; uint16_t pass; };
    std::vector<Entry> ring;
    size_t mask = 0;
    uint64_t head = 0, fed = 0, start = 0; // pushed, run through the inserts, and the first one of this run
    void make(size_t frames) {
        size_t n = 1;
        while (n < frames) n <<= 1;
        ring.assign(n, Entry {});
        mask = n - 1;
        head = fed = start = 0;
    }
    void push(int page, long frame, unsigned pass) { ring[head++ & mask] = { int32_t(frame), int16_t(page), uint16_t(pass) }; }
    void clear() { start = fed = head; }
};

// Prepared beside the original take on the message thread. Only complete
// generations cross a song boundary. Pass one shares its page with Latest.
struct LossRecall {
    std::vector<int16_t> first, latest;
    unsigned generation = 0;
    double phase = 0, energy = 0;
    float firstGain = 1, latestGain = 1, peak = 0;
    void measure(const std::vector<int16_t>& dry) {
        energy = 0;
        for (double v : dry) energy += v*v;
        auto match = [&](const std::vector<int16_t>& pcm) {
            double sum = 0;
            peak = 0;
            for (double v : pcm) {
                peak = std::max(peak, float(std::abs(v)/32767.));
                sum += v*v;
            }
            return sum > 0 && energy > 0 && peak > 0
                ? std::min({4.f, 1.f / peak, float(std::sqrt(energy / sum))}) : 1.f;
        };
        firstGain = match(first);
        latestGain = generation == 1 ? firstGain : match(latest);
    }
};

class LossMemory {
public:
    LossMotion motion;
    void attach(int16_t* storage, long cap) {
        for (int p = 0; p < 3; ++p) pages[p] = storage != nullptr ? storage + 2 * p * cap : nullptr; // (none: a loop that has no copy)
        most = storage != nullptr ? cap : 0; // (they may be shorter than the loop could be: a loop longer than they are has no copy till they are made again)
        reset();
    }
    void reset() {
        if (journal) journal->clear();
        for (auto& p : post_) p = {};
        fadeLeft = 0;
        ++revision;
        motion.reset();
        page = -1;
        generation = 0;
        peak = 0;
        firstGain = latestGain = 1;
        interrupt();
    }
    void recall(const LossRecall& r, long len) {
        if (!pages[0] || len > most || !r.generation || r.first.size() != 2*size_t(len) ||
            (r.generation > 1 && r.latest.size() != r.first.size())) return;
        reset();
        std::copy(r.first.begin(), r.first.end(), pages[0]);
        if (r.generation > 1) std::copy(r.latest.begin(), r.latest.end(), pages[1]);
        page = r.generation == 1 ? 0 : 1;
        generation = r.generation;
        peak = r.peak;
        originalEnergy = r.energy;
        firstGain = r.firstGain;
        latestGain = r.latestGain;
        motion.recall(r.phase);
    }
    unsigned revision = 0;
    const int16_t* first() const { return generation ? pages[0] : nullptr; }
    void interrupt() { writing = false; previous = -1; }
    const int16_t* latest(const int16_t* dry) const { return page < 0 ? dry : pages[page]; }
    unsigned generation = 0;
    float peak = 0;
    // A loop's inserts (LossInserts.h): the journal its copy writes to, or none. Each frame the inserts give back is
    // posted, so the level match is measured after them
    LossJournal* journal = nullptr;
    bool copying() const { return writing; }
    int16_t* frameAt(int pg, long frame) const { return pages[pg] + 2 * frame; }
    void post(int pg, long frame, unsigned ps, int16_t l, int16_t r) {
        (void)frame;
        if (pg < 0 || pg > 2) return;
        auto& p = post_[pg];
        if (uint16_t(ps) != p.pass || p.count >= length) return;
        p.energy += double(l) * l + double(r) * r;
        p.peak = std::max(p.peak, std::max(std::abs(float(l)), std::abs(float(r))) / 32767.f);
        if (++p.count == length && pg == page && p.committed) measure(p);
    }

    // Advance in recorded frames, independently of playback speed and direction.
    // A seek abandons partial work. A tempo change moves the head without
    // skipping frames. The maximum work per audio sample is bounded.
    void tick(const CopySettings& settings, const int16_t* dry, long len,
              double phase, double increment, double sr) {
        const bool enabled = len <= most && (settings.mode == 2 || (settings.mode == 1 && !generation));
        if (!enabled) { interrupt(); return; }
        if (previous >= 0 && std::abs(phase - expected) > 1e-6 &&
            std::abs(std::abs(phase - expected) - 1) > 1e-6) interrupt();
        const bool edge = previous < 0 ? phase < increment : phase < previous;
        previous = phase;
        expected = phase + increment;
        if (expected >= 1) expected -= 1;
        if (edge) {
            if (writing && written == len) {
                seam(dry, len);
                page = dest;
                ++generation;
                ++revision;
                if (generation == 1) originalEnergy = energyIn;
                auto& p = post_[dest];
                p.committed = true;
                if (journal && p.count == len) measure(p); // (the inserts gave this pass back already)
                else {
                    peak = peakNext;
                    // Match RMS for listening only. Never lift noise by more than
                    // 12 dB or push a peak past full scale.
                    latestGain = energyOut > 0 && originalEnergy > 0 && peak > 0
                        ? std::min({4.f, 1.f / peak, float(std::sqrt(originalEnergy / energyOut))}) : 1.f;
                    if (generation == 1) firstGain = latestGain;
                }
            }
            writing = settings.mode == 2 || !generation;
            if (!writing) return;
            dest = page < 0 ? 0 : page == 1 ? 2 : 1;
            ++passNo;
            post_[dest] = { 0, 0, 0, uint16_t(passNo), false };
            length = len;
            written = 0;
            peakNext = 0;
            energyIn = energyOut = 0;
            converter.prepare(settings, len, sr, generation);
        }
        if (!writing) return;
        const double end = (phase + increment) * double(len);
        const long to = std::min(len, long(std::ceil(std::abs(end-std::round(end)) < 1e-4 ? std::round(end) : end)));
        if (to - written > 32) { interrupt(); return; }
        const auto* source = latest(dry);
        for (; written < to; ++written) {
            const auto mod = motion.at(written, len, sr);
            for (int ch = 0; ch < 2; ++ch) {
                const int16_t v = converter.render(source, len, written, ch, mod);
                pages[dest][2 * written + ch] = v;
                if (ch && journal) journal->push(dest, written, passNo);
                if (!generation) {
                    const double d = dry[2 * written + ch];
                    energyIn += d * d;
                }
                energyOut += double(v) * v;
                peakNext = std::max(peakNext, std::abs(float(v)) / 32767.f);
            }
        }
    }
    float gain(int listen) const { return listen == 3 ? firstGain : listen == 4 ? latestGain : 1.f; }
    // ---- the seam: a new generation starts where the read head wraps, but it is not the last one shifted by nothing
    // (a tape's wow moves it a few samples, an insert colours it), so going straight from the old one's last frame to
    // the new one's first would click. For fadeFrames the old one is heard on, fading into the new. Its first frames
    // are kept here, as the next pass writes over its page from the start; its last are still on the page.
    static constexpr long fadeFrames = 256, keptFrames = 4 * fadeFrames; // (kept: as far as a 400% playback reads in the fade)
    bool fading() const { return fadeLeft > 0; }
    // the old generation's weight now (1 just after the seam), then a step on: once a sample, after reading
    float fadeWeight() const { return fadeLen > 0 ? float(fadeLeft) / float(fadeLen) : 0.f; }
    void fadeStep() { if (fadeLeft > 0) --fadeLeft; }
    float fadeGain(int listen) const { return listen == 3 ? oldFirstGain : listen == 4 ? oldLatestGain : 1.f; }
    int16_t readOld(const int16_t* dry, long len, long frame, int channel, int listen) const {
        if (listen == 1) return dry[2 * frame + channel];
        if ((listen == 2 || listen == 3) && oldGeneration) return pages[0][2 * frame + channel];
        if (listen == 2 || listen == 3 || oldLatest == dry || oldLatest == pages[0] || !oldLatest) return (oldLatest ? oldLatest : dry)[2 * frame + channel];
        if (frame < kept) return fadeHead[2 * frame + channel];
        (void)len;
        return oldLatest[2 * frame + channel];
    }
    int16_t read(const int16_t* dry, long, long frame, int channel, int listen) const {
        if ((listen == 2 || listen == 3) && generation) return pages[0][2 * frame + channel];
        return (listen == 1 ? dry : latest(dry))[2 * frame + channel];
    }
private:
    friend class Looplab;
    struct Converter {
        long cells = 0;
        int bits = 16;
        bool linear = true;
        int medium = 0;
        FilmCopy film;
        DiscCopy disc;
        RoomCopy room;
        TapeCopy tape;
        void prepare(const CopySettings& choice, long len, double sr, unsigned pass) {
            medium = choice.medium;
            if (medium == 4) { disc.prepare(choice.disc, len, sr, pass); return; }
            if (medium == 3) { film.prepare(choice.film, len, sr, pass); return; }
            if (medium == 2) { room.prepare(choice.room, len, sr); return; }
            if (medium == 1) { tape.prepare(choice.tape, len, sr, pass); return; }
            cells = choice.hz > 0 && choice.hz < sr
                ? std::clamp(std::lround(double(len) * double(choice.hz) / sr), 1L, len) : len;
            bits = std::clamp(choice.bits, 2, 16);
            linear = choice.linear;
        }
        template<class T = int16_t, class Source>
        T render(const Source& data, long len, long frame, int ch, const LossMotion::Frame& m) const {
            double v = sample<T>(data, len, frame, ch, m.colour);
            if (m.shift != 0) {
                const double pos = double(frame) + m.shift;
                const long i = long(std::floor(pos));
                const long a = (i + len) % len;
                v = sample<T>(data, len, a, ch, 0);
                v += (pos - double(i)) * (sample<T>(data, len, (a+1)%len, ch, 0) - v);
            } else if (m.filter > 0) {
                const double neighbors = sample<T>(data,len,(frame+len-1)%len,ch,0) + sample<T>(data,len,(frame+1)%len,ch,0);
                v += .25 * m.filter * (neighbors - 2*v);
            } else if (m.colour > 0 && medium == 0) {
                v += m.colour * (std::min(7., std::round(v / 4096.)) * 4096. - v);
            } else if (m.gain == 1) return T(v);
            return copyWord<T>(v * m.gain);
        }
        // A circular box filter integrates the input over each converter cell.
        // Quantize before reconstruction. Hold and linear share the same clock.
        template<class T = int16_t, class Source>
        T sample(const Source& data, long len, long frame, int ch, double colour) const {
            if (medium == 4) return disc.sample<T>(data, len, frame, ch, colour);
            if (medium == 3) return film.sample<T>(data, len, frame, ch, colour);
            if (medium == 2) return room.sample<T>(data, len, frame, ch, colour);
            if (medium == 1) return tape.sample<T>(data, len, frame, ch, colour);
            if (cells == len && bits == 16) return data[int(2 * frame + ch)];
            const double pos = double(frame) * double(cells) / double(len);
            const long cell = long(pos);
            auto value = [&](long k) {
                if (k >= cells) k = 0;
                const long lo = long(k * int64_t(len) / cells);
                const long hi = long((k + 1) * int64_t(len) / cells);
                double sum = 0;
                for (long j = lo; j < hi; ++j) sum += data[int(2 * j + ch)];
                const double mean = double(sum) / (double(hi - lo));
                if (bits == 16) return mean;
                const int quantum = 1 << (16 - bits);
                const double value = std::round(mean / quantum) * quantum;
                if constexpr (std::is_same_v<T,float>) return value;
                else return std::min(value, 32768. - quantum);
            };
            const double a = value(cell);
            const double v = linear && cells < len ? a + (value(cell + 1) - a) * (pos - double(cell)) : a;
            return copyWord<T>(v);
        }
    } converter;
    void seam(const int16_t* dry, long len) {
        oldLatest = latest(dry);
        oldGeneration = generation;
        oldFirstGain = firstGain;
        oldLatestGain = latestGain;
        fadeLen = std::min(fadeFrames, len / 4);
        fadeLeft = fadeLen;
        kept = std::min(keptFrames, len);
        if (oldLatest != dry && oldLatest != pages[0]) std::copy(oldLatest, oldLatest + 2 * kept, fadeHead);
    }
    int16_t fadeHead[2 * keptFrames] {};
    long kept = 0;
    const int16_t* oldLatest = nullptr;
    unsigned oldGeneration = 0;
    float oldFirstGain = 1, oldLatestGain = 1;
    long fadeLen = 0, fadeLeft = 0;
    struct Post { double energy = 0; float peak = 0; long count = 0; uint16_t pass = 0; bool committed = false; };
    // the level match from what the inserts gave back (bumps the revision: the pass saved again)
    void measure(const Post& p) {
        peak = p.peak;
        latestGain = p.energy > 0 && originalEnergy > 0 && peak > 0
            ? std::min({4.f, 1.f / peak, float(std::sqrt(originalEnergy / p.energy))}) : 1.f;
        if (generation == 1) firstGain = latestGain;
        ++revision;
    }
    Post post_[3];
    unsigned passNo = 0; // (counts the passes begun: a frame the inserts give back is posted to its own)
    long length = 0;
    int16_t* pages[3] {};
    long most = 0; // the frames a page holds
    int page = -1, dest = 0;
    bool writing = false;
    long written = 0;
    double previous = -1, expected = 0;
    float peakNext = 0, firstGain = 1, latestGain = 1;
    double originalEnergy = 0, energyIn = 0, energyOut = 0;
};
} // namespace s88
