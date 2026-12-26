// STELLATE 88: the tempo curve (docs/STELLATE88.md, "The tempo curve"). The time of a place in the song is the integral of
// a sixteenth's length up to it; the place at a time is its inverse. Both depend on the place alone, never on the blocks
// the song is played in. Made when a song is read (it allocates); read by the audio thread (it does not).
#pragma once
#include <algorithm>
#include <vector>

namespace s88 {

// the tempo of a song, a host, a clip: beats a minute (the page's M.BPM_MIN and M.BPM_MAX are the same two)
constexpr double BPM_MIN = 1, BPM_MAX = 1000;
inline double bpmIn(double b) { return b >= BPM_MIN ? std::min(b, BPM_MAX) : BPM_MIN; } // (not a number: the slowest)
// A time asked for in beats, in an effect whose memory is shorter: it halves until it fits, so it stays in step with the beat
constexpr double LONG_BAR = 12.5; // seconds: what waits for a bar line (a locate, another song) does not wait for a bar longer than this (under 20 BPM)
inline double beatFits(double time, double most) { while (time > most && most > 0) time /= 2; return time; }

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
    double steady(double a, double b) const; // the one tempo from a to b (0: it bends, steps or breathes there)

private:
    struct Seg { double at, end, b0, b1; int to; };
    static constexpr double BEFORE = 6, AFTER = 10, APART = 8; // sixteenths: slowing, catching up, and what is close
    double late(double p, double* slope = nullptr) const; // how late the breaths make a place of the song, in sixteenths
    double plain(double p) const;        // the time and the place as they are without breaths, past the end as well
    double unplain(double t) const;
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
