// MIDI clock in (docs/STELLATE88.md 60.4), the engine's: another machine's clock (24 ticks a beat, start, continue,
// stop, song position) read into a tempo and a place, as a plugin's host gives them (Engine::setHostClock). The same
// reading as ui/clockin.js (the browser's, in the worklet): the native machine's MIDI in reaches the engine with the
// clock's messages among the rest, and Engine::process reads them here when the clock source is MIDI (clockInOn).
//
// The tempo: a straight line fitted through the last beat of ticks (least squares), so a tick early or late by a few
// ms moves it little; a gap of half a second starts the fit again. LOCK: a fit of half a beat or more whose ticks lie
// within a quarter of a tick of it. The place given glides to the place counted (the tempo leans at most 4%) and never
// jumps, unless it is a whole sixteenth out. Times are seconds on the audio's clock. Pure: tests/s88midiout.cpp.
#pragma once
#include <algorithm>
#include <cmath>

namespace s88 {

class ClockIn {
public:
    static constexpr int WINDOW = 24;      // ticks in the tempo's fit: a beat
    static constexpr double LOST = 0.5;    // s without a tick: the clock is gone (or two and a half ticks, of a clock under 12 BPM)
    static constexpr double SLOWEST = 3;   // s: no tick is longer (2.5 at 1 BPM)
    static constexpr double GLIDE = 0.25;  // s over which the place given closes on the place counted
    static constexpr double PULL = 0.04;   // the most the tempo given leans to close it

    struct Clock { bool valid = false, playing = false; double bpm = 120, pos = 0; };

    void reset() { *this = ClockIn(); }
    double bpm() const { return period > 0 ? 60 / (period * 24) : 0; }
    bool locked(double t) const { return lock && t - lastT < lost(); }
    double lost() const { return std::max(LOST, 2.5 * period); }
    bool running() const { return run; }

    void message(int st, int d1, int d2, double t) {
        if (st == 0xF8) tick(t);
        else if (st == 0xFA) { fell = -1; base = 0; pending = 1; run = false; }
        else if (st == 0xFB) { fell = -1; pending = 2; run = false; }
        else if (st == 0xFC) stop(t);
        else if (st == 0xF2) spp(((d2 & 127) << 7) | (d1 & 127));
    }
    // the engine's clock at time t (a block's start): the place moves on from the last call at the tempo given then
    Clock advance(double t) {
        Clock c;
        if (run && lastT >= 0 && t - lastT > lost()) { const int n = count; stop(lastT + period); fell = n; lock = false; }
        if (!run) { posT = t; c.valid = period > 0; c.playing = false; c.bpm = period > 0 ? bpm() : 120; c.pos = pos; return c; }
        if (posT >= 0 && t > posT) pos += (t - posT) * rate;
        posT = t;
        const double want = place(t), err = want - pos, r0 = period > 0 ? 1 / (period * 6) : 8;
        if (std::fabs(err) >= 1) { pos = want; rate = r0; }
        else rate = r0 * (1 + std::clamp(err / GLIDE / r0, -PULL, PULL));
        c.valid = true; c.playing = true; c.bpm = rate * 15; c.pos = pos;
        return c;
    }
    // where the ticks say it is at time t (sixteenths)
    double place(double t) const {
        if (!run) return pos;
        const double frac = period > 0 ? std::clamp((t - lastT) / period, 0.0, 1.0) : 0;
        return base + (std::max(0, count) + frac) / 6;
    }

private:
    double ts[WINDOW + 1] = {};
    int nts = 0;
    bool run = false, lock = false;
    int pending = 0;   // 1 start, 2 continue: playing from the next tick
    double base = 0;   // the song position the count starts from (sixteenths)
    int count = 0;     // ticks since it started
    int fell = -1;     // the ticks counted when the clock was thought gone (-1: it was not)
    double lastT = -1, period = 0, jitter = 0, before = 0; // (before: the gap between the last two ticks)
    double pos = 0, posT = -1, rate = 0;

    void stop(double t) { fell = -1; if (run) pos = place(t); run = false; pending = 0; }
    void spp(int beats) { base = beats; if (!run) pos = beats; else count = -1; }
    void tick(double t) {
        const double gap = lastT >= 0 ? t - lastT : 0;
        if (gap > lost()) { // (a gap: the fit starts again; a second as long as the first is no gap but a slow clock)
            const bool slow = gap < SLOWEST && before > LOST && std::fabs(gap - before) < 0.3 * gap;
            nts = 0; lock = false;
            if (slow) { ts[0] = lastT - before; ts[1] = lastT; nts = 2; }
            if (slow && fell >= 0 && pending == 0) { count = fell + 1; run = true; fell = -1; } // (it was only slow: it goes on)
        }
        before = gap;
        if (nts == WINDOW + 1) { std::copy(ts + 1, ts + nts, ts); --nts; }
        ts[nts++] = t;
        fit();
        if (pending) { pending = 0; run = true; count = 0; pos = base; posT = t; rate = period > 0 ? 1 / (period * 6) : 8; }
        else if (run) { if (++count == 0) pos = base; } // (a song position while running: from this tick)
        lastT = t;
    }
    void fit() {
        const int n = nts;
        if (n < 2) return;
        double sx = 0, sy = 0, sxx = 0, sxy = 0;
        for (int i = 0; i < n; ++i) { const double y = ts[i] - ts[0]; sx += i; sy += y; sxx += double(i) * i; sxy += i * y; }
        const double k = (n * sxy - sx * sy) / (n * sxx - sx * sx);
        if (!(k > 0)) return;
        const double b = (sy - k * sx) / n;
        double e = 0;
        for (int i = 0; i < n; ++i) { const double r = ts[i] - ts[0] - (b + k * i); e += r * r; }
        period = k;
        jitter = std::sqrt(e / n);
        lock = n >= WINDOW / 2 && jitter < k / 4;
    }
};

} // namespace s88
