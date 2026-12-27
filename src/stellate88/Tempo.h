// STELLATE 88: the tempo curve (docs/STELLATE88.md, "The tempo curve"). The time of a place in the song is the integral of
// a sixteenth's length up to it; the place at a time is its inverse. Both depend on the place alone, never on the blocks
// the song is played in. Made when a song is read (it allocates); read by the audio thread (it does not).
#pragma once
#include <algorithm>
#include <cmath>
#include <vector>

namespace s88 {

// the tempo of a song, a host, a clip: beats a minute (the page's M.BPM_MIN and M.BPM_MAX are the same two)
constexpr double BPM_MIN = 1, BPM_MAX = 1000;
inline double bpmIn(double b) { return b >= BPM_MIN ? std::min(b, BPM_MAX) : BPM_MIN; } // (not a number: the slowest)
// A time asked for in beats, in an effect whose memory is shorter: it halves until it fits, so it stays in step with the beat
constexpr double LONG_BAR = 12.5; // seconds: what waits for a bar line (a locate, another song) does not wait for a bar longer than this (under 20 BPM)
inline double beatFits(double time, double most) { while (time > most && most > 0) time /= 2; return time; }

// The tempo an echo's read head stands at. An echo whose time is a part of a beat reads its line at one place while the tempo
// stays; when the tempo moves, a second head begins at the new place and the first fades out, so nothing is read faster or
// slower and nothing changes pitch. A tempo on its way is followed in steps, each once it is FAR from where the head stands.
// One that has arrived (STILL) is stood at exactly; one that only trembles, as a clock measured from outside does, once it is
// more than its trembling (NEAR) away
struct TempoStand {
    static constexpr double FAR = 0.03, NEAR = 0.002, FADE = 0.04, STILL = 0.05, CALM = 0.5; // parts of the tempo; seconds
    double now = 0, was = 0;
    // before n samples are read. True: a new head begins at `now`, and `was` is where the old one stands
    bool aim(double bpm, int n, double sr) {
        const auto apart = [](double a, double b) { return std::max(a, b) / std::max(1e-9, std::min(a, b)) - 1; };
        still = bpm < last || bpm > last ? 0 : still + n;
        last = bpm;
        if (apart(bpm, about) > NEAR) { about = bpm; calm = 0; } else calm += n;
        if (now <= 0) { now = bpm; return false; }
        const double off = apart(bpm, now);
        if (left > 0 || off <= (still >= STILL * sr ? 0 : calm >= CALM * sr ? NEAR : FAR)) return false;
        was = now; now = bpm;
        step = float(1 / std::max(1.0, FADE * sr)); left = 1;
        return true;
    }
    bool two() const { return left > 0; }
    float old() { // how much of the old head this sample has (the rest is the new one's)
        const float x = left; left = std::max(0.f, left - step);
        return x * x * (3 - 2 * x);
    }
    void reset() { now = was = last = still = about = calm = 0; left = 0; }

private:
    double last = 0, still = 0, about = 0, calm = 0;
    float left = 0, step = 0;
};

// The song's swing: a pair (two eighths, or two sixteenths) shared out long and short, the first taking `swing` in a hundred of
// it, so 50 is even and 66 the long and short of a triplet. What lies inside each half is drawn out or pressed with it: a
// sixteenth before a swung eighth is still halfway to it. at: sixteenths
inline double swungAt(double at, double swing, int div) {
    if (std::fabs(swing - 50) < 1e-9) return at;
    const double half = div == 8 ? 2 : 1, lng = 2 * half * swing / 100;
    const double pair = std::floor(at / (2 * half) + 1e-9) * 2 * half, u = at - pair;
    return pair + (u < half ? u * lng / half : lng + (u - half) * (2 * half - lng) / half);
}
// and a track's own shuffle with it (0..100), which holds back every second sixteenth: no further than half way to the next
inline double swayedAt(double at, double swing, int div, float shuffle) {
    if (std::fabs(shuffle) < 1e-9f) return swungAt(at, swing, div);
    const double pair = std::floor(at / 2 + 1e-9) * 2, u = at - pair;
    const double late = std::min(shuffle / 100 * 0.5, (swungAt(pair + 2, swing, div) - swungAt(pair + 1, swing, div)) / 2);
    return swungAt(at, swing, div) + late * (u < 1 ? u : 2 - u);
}

// Where an effect that goes by the song's steps is in it (Insert.h, Clock): the transport's sixteenths as a place in the song,
// which a loop of its bars comes back to; the swing; and how late the sound is that the effect is given
struct SongGrid {
    double from = 0, start = 0, length = 0; // the transport's place where the loop began, the song's there, the loop's length (0: none)
    double bar = 16; // a bar of the song's metre, in sixteenths, counted from the song's start (Song::bar): a waltz 12, 7/8 14
    double swing = 50; float shuffle = 0; int swingDiv = 16;
    int late = 0; // samples
    double place(double pos16) const {
        const double q = pos16 - from;
        return length > 0 && q >= 0 ? start + (q - std::floor(q / length + 1e-9) * length) : start + q;
    }
    double swayed(double at) const { return swayedAt(at, swing, swingDiv, shuffle); }
};

enum TempoTo { TEMPO_STEP = -1, TEMPO_HOLD, TEMPO_LINE, TEMPO_LATE, TEMPO_EARLY, TEMPO_TO_COUNT }; // STEP: an older map's point
extern const char* const TEMPO_TO_NAMES[TEMPO_TO_COUNT]; // "HOLD" .. "EARLY"
// players wait together at a phrase's end (ScorePlayer.h): up to this place the time goes slower, until all are so many
// sixteenths late there, and after it a little faster, until they are not
struct Breath { double at = 0, late = 0; };
struct TempoPoint { int at = 0; double bpm = 120; int to = TEMPO_STEP; }; // at: sixteenths from the song's first bar

class TempoMap {
public:
    static constexpr int maxCells = 1 << 18; // (16384 bars; a longer song keeps the steady clock)
    void clear();
    // the points of a song of `cells` sixteenths at `bpm`, in order, and its swell (-50..50): time in seconds
    void make(double bpm, const std::vector<TempoPoint>& points, double swell, int cells);
    // the swell alone: a bar of it at 1 BPM, over and over (the caller divides the time by the tempo, which may move)
    void makeSwell(double swell);
    // no points: the song at 1 BPM with its swell, for songs that breathe
    void makeSteady(double swell, int cells);
    // the breaths of the song made above, in order. Breaths closer than half a bar are smaller, so time never turns back
    void breathe(const std::vector<Breath>& breaths);
    bool on() const { return !cum.empty(); }
    bool perBpm() const { return unit; }
    double period() const { return double(cells); }
    double at(double place) const;        // the time of a place (any: the map repeats each period)
    double place(double time) const;      // the place at a time
    double length(double place) const;    // a sixteenth's length there
    double written(double place) const;   // the tempo written there, without the breaths and the swell (perBpm: 1)
    double steady(double a, double b) const; // the one tempo from a to b (0: it bends, steps or breathes there)

private:
    struct Seg { double at, end, b0, b1; int to; };
    static constexpr double BEFORE = 6, AFTER = 10, APART = 8; // sixteenths: slowing, catching up, and what is close
    double late(double p, double* slope = nullptr) const; // how late the breaths make a place of the song, in sixteenths
    double plain(double p) const;        // the time and the place as they are without breaths, past the end as well
    double unplain(double t) const;
    double tempoIn(int cell, double f) const; // the points' own
    double lengthIn(int cell, double f) const;
    double within(int cell, double f) const; // the time from a cell's start to f of it
    std::vector<Seg> segs;
    std::vector<int> segOf;  // each cell's
    std::vector<double> cum; // the time at each cell's start, and at the end
    std::vector<Breath> breaths;
    double first = 0, whole = 0; // how late the song begins, and how long a pass is
    double swell = 0;
    int cells = 0;
    bool unit = false;
};

// the map as the engine plays it: samples from the start of a pass of the song (origin, the transport's sixteenths)
struct TempoClock {
    const TempoMap* map = nullptr;
    double scale = 1, origin = 0;
    double sample(double pos16) const { return scale * map->at(pos16 - origin); }
    double pos(double sample) const { return origin + map->place(sample / scale); }
    double samples16(double pos16) const { return scale * map->length(pos16 - origin); } // a sixteenth's samples there
};

} // namespace s88
