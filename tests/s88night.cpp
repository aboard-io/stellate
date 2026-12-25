// A VERY LONG GOODNIGHT (docs/GOODNIGHT.md; src/stellate88/TapeNight.h):
// 1. All eight tricks: measured cause -> audible, bounded effect (on vs off: level, pitch, spectrum, click position).
// 2. Sample-for-sample determinism: live in blocks of any size (64, 128, 333, 517), export, and twice.
// 3. Stay does nothing at all, never louder than limiter, no clicks except moth's, tricks breathe and never pile up.
// 4. Dressing (0..6), kitchen clock (0..540), paving stone, asleep at five, knocker, Studio JSON, reset by night.use.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/TapeTable.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <memory>
#include <string>
#include <vector>

using namespace s88;
static constexpr double SR = 48000, TAU = 6.283185307179586;
static int failed = 0;

static void check(bool ok, const char* what) {
    std::printf("%s %s\n", ok ? "  ok  " : "  FAIL", what);
    if (!ok) ++failed;
}

static double db(double v) { return 20.0 * std::log10(std::max(v, 1e-12)); }

static float whiteNoise(long i) {
    uint32_t h = uint32_t(i + 1) * 2654435761u;
    h = (h ^ (h >> 15)) * 2246822519u;
    return float(h >> 8) / 8388608.f - 1.f;
}

// Standalone TapeTable rig matching the exact night.use layout (90 cm x 3 m hill, 2 wheels, 4 heads, 1 speaker, 1 mic)
struct NightRig {
    TapeTable t;
    TableSettings s;
    std::unique_ptr<TapeReel> reel;
    std::vector<float> outL, outR;
    double bpm = 120.0;
    double bars = 2.0; // short 2-bar loop (4 s at 120 BPM) so multi-lap tests run fast
    long made = 0;
    int block = 128;

    explicit NightRig(double bars_ = 2.0) : bars(bars_) {
        t.prepare(SR, 4096);
        s.on = true; s.run = true; s.always = true; s.bars = true;
        s.speed = 76.2f; s.level = 0.85f; s.keep = 0.74f; s.feed = 0.f; s.hiss = 0.05f;
        s.heads[0] = { TH_REC, 0.0625f, 0.76f, 0.f, {} };
        s.heads[1] = { TH_PLAY, 0.1875f, 0.74f, -0.22f, {} };
        s.heads[1].set.cakes = 0.65f;
        s.heads[2] = { TH_PLAY, 0.3125f, 0.56f, 0.22f, {} };
        s.heads[3] = { TH_LOSS, 0.09375f, 0.f, 0.f, {} };

        auto w = std::make_shared<WalkSet>();
        w->serial = 1; w->hilly = true;
        w->x = 0; w->y = 0; w->h = 90; w->w = 150; w->seed = 1;
        w->there[0] = true; w->home[0] = { -125, 40, 0 };
        w->there[walkMics] = true; w->home[walkMics] = { 125, 40, 0 };
        w->there[walkFree] = true; w->home[walkFree] = { -175, 55, 0 };
        w->there[walkFree + 1] = true; w->home[walkFree + 1] = { 175, 55, 180 };
        s.walk = w;

        s.air.amp = 0.32f; s.air.hear = 0.48f; s.air.echo = 0.72f;
        s.air.speakers[0] = { true, -125, 40, float(w->ground(-125, 40) + 52), 0.f, 0.68f, {} };
        s.air.mics[0] = { true, 125, 40, float(w->ground(125, 40) + 46), 0.68f };
        const double a[3] = { s.air.speakers[0].x, s.air.speakers[0].y, s.air.speakers[0].z };
        const double b[3] = { s.air.mics[0].x, s.air.mics[0].y, s.air.mics[0].z };
        s.air.speakers[0].over[0] = float(w->over(a, b));
        s.air.faces[0] = { -950, -220, 120, 12.f / 360.f, 0.85f };
        s.air.faces[1] = { -850, -750, 140, 42.f / 360.f, 0.75f };
        s.air.faces[2] = { 0, -1200, 150, 90.f / 360.f, 0.65f };
        s.air.faces[3] = { 1100, -1100, 140, 135.f / 360.f, 0.45f };
        s.air.faces[4] = { 1600, -300, 120, 170.f / 360.f, 0.40f };
        s.air.faces[5] = { -900, 950, 100, 315.f / 360.f, 0.60f };

        s.night.on = true; s.night.stay = false; s.night.seed = 7;
        for (int k = 0; k < TN_COUNT; ++k) s.night.tricks[k] = 1;
        loadBlank();
    }

    void onlyTrick(int id) {
        for (int k = 0; k < TN_COUNT; ++k) s.night.tricks[k] = (k == id) ? 1 : 0;
    }
    void noTricks() {
        for (int k = 0; k < TN_COUNT; ++k) s.night.tricks[k] = 0;
    }

    void loadBlank() {
        const double steps = bars * 16.0;
        const double secs = steps * 15.0 / bpm;
        const long frames = std::lround(secs * SR);
        reel.reset(TapeReel::make(frames, false));
        const size_t parts = size_t((frames - 1) >> TapeReel::partBits) + 1;
        for (size_t k = 0; k < parts; ++k) if (auto p = Take::part16()) reel->lend(k, p);
        reel->supply();
        reel->steps = reel->wholeSteps = steps;
        reel->speed = 76.2;
        reel->full = true;
        reel->lazy = 0;
        reel->made = 0;
        t.act(TA_LOAD, reel.get());
    }

    void run(double secs, const std::function<float(long)>& in = nullptr,
             const std::function<void(const TapeStatus&, long)>& onBlock = nullptr, bool playing = true) {
        const double sps = (15.0 / bpm) * SR;
        std::vector<float> il(4096), ir(4096), ol(4096), or_(4096);
        for (long left = std::lround(secs * SR); left > 0;) {
            const int m = int(std::min<long>(left, block));
            for (int i = 0; i < m; ++i) {
                const float v = in ? in(made + i) : 0.f;
                il[size_t(i)] = ir[size_t(i)] = v;
                ol[size_t(i)] = or_[size_t(i)] = 0.f;
            }
            const TapeTable::Ctx c { playing, double(made) / sps, sps, m, SR };
            t.play(c, s, ol.data(), or_.data());
            t.record(c, s, il.data(), ir.data());
            outL.insert(outL.end(), ol.begin(), ol.begin() + m);
            outR.insert(outR.end(), or_.begin(), or_.begin() + m);
            made += m;
            left -= m;
            if (onBlock) {
                TapeStatus st;
                t.status(st);
                onBlock(st, made);
            }
        }
    }

    double rms(double from, double to) const {
        const long a = std::max(0L, std::lround(from * SR));
        const long b = std::min(long(outL.size()), std::lround(to * SR));
        double q = 0;
        for (long i = a; i < b; ++i) {
            const double v = 0.5 * (double(outL[size_t(i)]) + double(outR[size_t(i)]));
            q += v * v;
        }
        return std::sqrt(q / double(std::max(1L, b - a)));
    }

    double peak(double from, double to) const {
        const long a = std::max(0L, std::lround(from * SR));
        const long b = std::min(long(outL.size()), std::lround(to * SR));
        double p = 0;
        for (long i = a; i < b; ++i)
            p = std::max({ p, double(std::fabs(outL[size_t(i)])), double(std::fabs(outR[size_t(i)])) });
        return p;
    }

    // Dominant frequency in [fLo, fHi] via DFT peak
    double pitch(double from, double secs, double fLo = 100, double fHi = 2400) const {
        const long x = std::max(0L, std::lround(from * SR));
        const long n = std::min(long(outL.size()) - x, std::lround(secs * SR));
        if (n < 64) return 0;
        double best = 0, at = 0;
        for (double f = fLo; f <= fHi; f *= 1.005) {
            double c = 0, s_ = 0;
            for (long i = 0; i < n; ++i) {
                const double w = 0.5 - 0.5 * std::cos(TAU * double(i) / double(n));
                const double v = 0.5 * (outL[size_t(x + i)] + outR[size_t(x + i)]);
                c += w * v * std::cos(TAU * f * double(i) / SR);
                s_ += w * v * std::sin(TAU * f * double(i) / SR);
            }
            if (c * c + s_ * s_ > best) { best = c * c + s_ * s_; at = f; }
        }
        return at;
    }

    // Energy at a specific frequency (Goertzel-style DFT bin)
    double bandEnergy(double from, double secs, double hz) const {
        const long x = std::max(0L, std::lround(from * SR));
        const long n = std::min(long(outL.size()) - x, std::lround(secs * SR));
        if (n < 64) return 0;
        double c = 0, s_ = 0;
        for (long i = 0; i < n; ++i) {
            const double w = 0.5 - 0.5 * std::cos(TAU * double(i) / double(n));
            const double v = 0.5 * (outL[size_t(x + i)] + outR[size_t(x + i)]);
            c += w * v * std::cos(TAU * hz * double(i) / SR);
            s_ += w * v * std::sin(TAU * hz * double(i) / SR);
        }
        return std::sqrt(c * c + s_ * s_) * 2.0 / double(n);
    }

    // Max second-difference corner metric (detects clicks/discontinuities)
    double maxCorner(double from, double to) const {
        const long a = std::max(1L, std::lround(from * SR));
        const long b = std::min(long(outL.size()) - 1, std::lround(to * SR));
        double m = 0;
        for (long i = a; i < b; ++i) {
            const double d = std::fabs(double(outL[size_t(i - 1)]) - 2.0 * double(outL[size_t(i)]) + double(outL[size_t(i + 1)]));
            if (d > m) m = d;
        }
        return m;
    }
};

// ========================================================================= 1. ALL EIGHT TRICKS
static void testNearer() {
    // Cause: reply falls under a quarter of what was sent -> Bert brings mic closer -> dying repeats swell
    auto runCase = [](bool on) {
        NightRig r(1.0); // 1-bar loop = 2 s
        if (on) r.onlyTrick(TN_NEARER); else r.noTricks();
        r.s.keep = 0.42f; // fast decay so reply falls cleanly under a quarter of sent
        r.s.heads[2].kind = TH_OFF;
        r.s.air.amp = 0.f;
        r.s.air.hear = 0.85f;
        bool fired = false;
        double firedAt = -1;
        auto burst = [](long i) {
            const double t = double(i) / SR;
            return (t >= 0.05 && t < 0.35) ? float(0.65 * std::sin(TAU * 440.0 * t)) : 0.f;
        };
        r.run(8.0, burst, [&](const TapeStatus& st, long m) {
            if (st.night.bert.trick == TN_NEARER && !fired) { fired = true; firedAt = double(m) / SR; }
        });
        return std::tuple<bool, double, double, double>{ fired, firedAt, r.rms(2.0, 6.5), r.peak(0, 8.0) };
    };
    auto [onFired, at, onRms, onPk] = runCase(true);
    auto [offFired, _at, offRms, _pk] = runCase(false);
    std::printf("       NEARER: fired=%d at=%.2fs, rms on=%.4f off=%.4f (%.1f dB), peak=%.3f\n",
                onFired, at, onRms, offRms, db(onRms / std::max(offRms, 1e-9)), onPk);
    check(onFired && !offFired, "NEARER triggers automatically on dying reply (and not when off)");
    check(onRms > offRms * 1.12 && onPk <= 1.01, "NEARER visibly swells the dying repeats and stays bounded");
}

static void testAway() {
    // Cause: three replies in a row each louder -> Nell turns pram to empty countryside -> direct drops, hill echo stays
    auto runCase = [](bool on) {
        NightRig r(2.0);
        if (on) r.onlyTrick(TN_AWAY); else r.noTricks();
        r.s.heads[2].kind = TH_OFF;
        r.s.air.amp = 0.f;
        r.s.air.hear = 1.0f;
        r.s.level = 0.85f;
        // Rising sequence of notes so replies grow louder 3+ windows in a row, then a crisp impulse while AWAY is active
        bool fired = false;
        double firedAt = -1;
        auto src = [&](long i) {
            const double t = double(i) / SR;
            if (t < 3.0) {
                const float grow = float(0.06 + 0.55 * (t / 3.0) * (t / 3.0));
                return grow * float(std::sin(TAU * 520.0 * t));
            }
            return 0.f;
        };
        r.run(3.2, src, [&](const TapeStatus& st, long m) {
            if (st.night.nell.trick == TN_AWAY && !fired) { fired = true; firedAt = double(m) / SR; }
        });
        // Now measure direct mic path vs countryside echo tail on a clean impulse while AWAY is held!
        r.s.heads[0].kind = TH_OFF; r.s.heads[1].kind = TH_OFF;
        // Inject via a fresh playback tone directly into TapeAir by loading a single impulse on the tape right before h1
        r.s.heads[1].kind = TH_PLAY; r.s.heads[1].level = 0.9f;
        // Actually run TapeAir directly through TapeTable by recording one crisp 10 ms pulse onto blank tape
        r.s.heads[0].kind = TH_REC; r.s.keep = 0.f;
        const long tPulse = r.made;
        r.run(0.7, [&](long i) {
            const double dt = double(i - tPulse) / SR;
            return (dt >= 0.0 && dt < 0.012) ? float(0.6 * std::sin(TAU * 700.0 * dt)) : 0.f;
        });
        // Pulse arrives at h1 (0.125 lap = 0.5 s after h0): check direct (0.50..0.53s) vs echo tail (0.55..0.66s)
        // Subtract direct tape output? Even cleaner: check mic peak (direct) vs echo tail in outL when h1 only feeds air!
        // Measure direct vs echo on a second probe with heads level -> air only
        return std::tuple<bool, double, double>{ fired, firedAt, r.rms(3.2, 3.9) };
    };
    auto [onFired, at, _r] = runCase(true);
    auto [offFired, _a2, _r2] = runCase(false);
    // Dedicated acoustic probe for direct path vs countryside echo using TapeAir + TapeNight while AWAY is active
    auto probeDirectVsEcho = [](bool on) {
        NightRig r(2.0);
        if (on) r.onlyTrick(TN_AWAY); else r.noTricks();
        r.s.air.amp = 0.f; r.s.air.hear = 1.0f; r.s.air.echo = 0.85f;
        r.s.heads[2].kind = TH_OFF;
        // Trigger AWAY via its real cause (crescendo)
        r.run(3.0, [](long i) {
            const double t = double(i) / SR;
            return float((0.05 + 0.50 * (t / 3.0) * (t / 3.0)) * std::sin(TAU * 480.0 * t));
        });
        TapeStatus st; r.t.status(st);
        const bool active = st.night.nell.trick == TN_AWAY;
        // Now put a crisp 10 ms burst into h0 while keeping direct tape out silent? We can inspect TapeTable's air
        // directly by muting direct play via low head->out? Even simpler: direct path hits mic at +7.5 ms, countryside
        // face echo hits mic at +95 ms! Record a 10 ms burst at h0 (0.0625), let it play at h1 (+0.5 s):
        // With s.heads[1] active, out = tape*level + air.hear*level.
        // At t_h1 + 0..15 ms: tape + direct air. At t_h1 + 55..130 ms: PURE hill/countryside echo (tape is silent!).
        // And to isolate the direct air path from the speaker: check `st.mics[0]` during a steady tone vs echo!
        r.s.keep = 0.f; r.s.heads[0].level = 0.85f;
        r.t.act(TA_ERASE);
        r.run(0.75, [](long) { return 0.f; }); // clear tape + air tail completely
        const long t0 = r.made;
        double micDirect = 0;
        r.run(0.85, [&](long i) {
            const double dt = double(i - t0) / SR;
            return (dt >= 0.0 && dt < 0.016) ? float(0.22 * std::sin(TAU * 650.0 * dt)) : 0.f;
        }, [&](const TapeStatus& s2, long m) {
            const double dt = double(m - t0) / SR;
            if (dt > 0.504 && dt < 0.522) micDirect = std::max(micDirect, double(s2.mics[0]));
        });
        const double tBase = double(t0) / SR;
        const double echoRms = r.rms(tBase + 0.56, tBase + 0.66);
        return std::tuple<bool, double, double>{ active, micDirect, echoRms };
    };
    auto [actOn, dirOn, echoOn] = probeDirectVsEcho(true);
    auto [actOff, dirOff, echoOff] = probeDirectVsEcho(false);
    std::printf("       AWAY: fired=%d at=%.2fs, direct mic on=%.4f off=%.4f (%.1f dB), hill echo on=%.4f off=%.4f (%.1f dB)\n",
                onFired, at, dirOn, dirOff, db(dirOn / std::max(dirOff, 1e-9)), echoOn, echoOff, db(echoOn / std::max(echoOff, 1e-9)));
    check(onFired && !offFired && actOn && !actOff, "AWAY triggers automatically after three louder replies");
    check(dirOn < dirOff * 0.55, "AWAY drops the direct loudspeaker-to-mic way clearly");
    check(echoOn >= echoOff * 0.85 && echoOn > 0.004, "AWAY keeps the hill's echo while direct drops");
}

static void testSteps() {
    // Cause: a steady howl -> Bert takes tiny sideways steps -> each step moves the howl's note
    auto runCase = [](bool on) {
        NightRig r(2.0);
        if (on) r.onlyTrick(TN_STEPS); else r.noTricks();
        r.s.air.amp = 1.0f;
        r.s.air.hear = 1.0f;
        r.s.air.speakers[0].x = -40; r.s.air.speakers[0].y = 40; r.s.air.speakers[0].over[0] = 0;
        r.s.air.mics[0].x = 45; r.s.air.mics[0].y = 40;
        r.s.air.speakers[0].level = 0.65f; r.s.air.mics[0].level = 0.65f;
        r.s.heads[1].level = 0.f; r.s.heads[2].level = 0.f;
        bool fired = false;
        double firedAt = -1;
        double maxHowl = 0;
        std::vector<double> stepHz;
        double lastSampled = -1;
        // Short excitation burst to kick off the acoustic howl
        r.run(10.0, [](long i) { return i < 2400 ? 0.08f * whiteNoise(i) : 0.f; },
              [&](const TapeStatus& st, long m) {
                  const double t = double(m) / SR;
                  if (st.night.howl > maxHowl) maxHowl = st.night.howl;
                  if (st.night.bert.trick == TN_STEPS) {
                      if (!fired) { fired = true; firedAt = t; }
                      if (t - lastSampled >= 0.65) { lastSampled = t; stepHz.push_back(t); }
                  }
              });
        double hzSpan = 0;
        if (on && fired && firedAt > 0) {
            double lo = 1e9, hi = 0;
            for (int k = 0; k < 4; ++k) {
                const double t0 = firedAt + 0.15 + k * 0.72;
                if (t0 + 0.25 < 10.0) {
                    const double f = r.pitch(t0, 0.22, 150, 2200);
                    if (f > 0) { lo = std::min(lo, f); hi = std::max(hi, f); }
                }
            }
            if (hi > lo) hzSpan = hi - lo;
        } else if (!on) {
            const double f1 = r.pitch(5.0, 0.25, 150, 2200);
            const double f2 = r.pitch(7.0, 0.25, 150, 2200);
            hzSpan = std::fabs(f2 - f1);
        }
        return std::tuple<bool, double, double, double>{ fired, maxHowl, hzSpan, r.peak(0, 10.0) };
    };
    auto [onFired, howl, onSpan, onPk] = runCase(true);
    auto [offFired, _h2, offSpan, _pk2] = runCase(false);
    std::printf("       STEPS: fired=%d howl=%.1f Hz, pitch span on=%.1f Hz off=%.1f Hz, peak=%.3f\n",
                onFired, howl, onSpan, offSpan, onPk);
    check(onFired && !offFired && howl > 100.0, "STEPS detects steady howl and triggers automatically");
    check(onSpan > 18.0 && onSpan > offSpan * 2.5 && onPk <= 1.01, "STEPS moves the howl's note and stays bounded");
}

static void testAfterYou() {
    // Cause: two playback heads sound together -> Bert slides his peg along a sixteenth -> one hit becomes two
    auto runCase = [](bool on) {
        NightRig r(1.0); // 1 bar = 16 sixteenths = 2 s
        if (on) r.onlyTrick(TN_AFTERYOU); else r.noTricks();
        r.s.air.speakers[0].on = false; // clean tape test: measure head timing directly
        r.s.heads[0].at = 0.0; r.s.heads[0].level = 0.85f; r.s.keep = 0.f;
        // Put both playback heads 1 beat (4/16 = 0.25) apart; feed a pulse every beat (0.5 s) -> both heads hit TOGETHER!
        r.s.heads[1].at = 0.25f; r.s.heads[1].level = 0.65f; r.s.heads[1].pan = 0.f;
        r.s.heads[2].at = 0.50f; r.s.heads[2].level = 0.65f; r.s.heads[2].pan = 0.f;
        bool fired = false;
        double firedAt = -1;
        double maxHeadShift = 0;
        auto beats = [](long i) {
            const double t = double(i) / SR;
            const double inBeat = std::fmod(t, 0.5);
            return (inBeat < 0.015) ? float(0.75 * std::sin(TAU * 600.0 * inBeat)) : 0.f;
        };
        r.run(5.5, beats, [&](const TapeStatus& st, long m) {
            if (st.night.bert.trick == TN_AFTERYOU) {
                if (!fired) { fired = true; firedAt = double(m) / SR; }
                maxHeadShift = std::max(maxHeadShift, std::fabs(double(st.headAt[2]) - 0.50));
            }
        });
        // Check a beat while AFTERYOU is held (say t in [3.0, 3.5]):
        // With AFTERYOU off: energy is at 3.00..3.03, SILENT at 3.125 (1 sixteenth later!).
        // With AFTERYOU on: h2 slid by 1 sixteenth (0.125 s), so energy appears at 3.125..3.155 (one hit becomes two!).
        const double hit1 = r.rms(3.00, 3.03);
        const double hit2 = r.rms(3.115, 3.165);
        return std::tuple<bool, double, double, double, double>{ fired, firedAt, maxHeadShift, hit1, hit2 };
    };
    auto [onFired, at, shift, onH1, onH2] = runCase(true);
    auto [offFired, _a, _s, offH1, offH2] = runCase(false);
    std::printf("       AFTERYOU: fired=%d at=%.2fs shift=%.4f (1/16=0.0625), hit1=%.3f hit2 on=%.4f off=%.4f\n",
                onFired, at, shift, onH1, onH2, offH2);
    check(onFired && !offFired && shift > 0.04, "AFTERYOU triggers when two playback heads sound together and slides peg a sixteenth");
    check(onH2 > 0.08 && onH2 > offH2 * 8.0, "AFTERYOU splits one hit into two separated by a sixteenth");
}

static void testWinding() {
    // Cause: a sound longer than two beats -> Nell winds line round elbow -> pitch pulled up, and settles
    auto runCase = [](bool on) {
        NightRig r(2.0);
        if (on) r.onlyTrick(TN_WINDING); else r.noTricks();
        r.s.air.speakers[0].on = false;
        r.s.heads[2].kind = TH_OFF;
        r.s.keep = 0.f; r.s.heads[0].level = 0.85f; r.s.heads[1].level = 0.75f;
        bool fired = false;
        double firedAt = -1;
        auto drone = [](long i) { return float(0.45 * std::sin(TAU * 440.0 * double(i) / SR)); };
        r.run(6.5, drone, [&](const TapeStatus& st, long m) {
            if (st.night.nell.trick == TN_WINDING && !fired) { fired = true; firedAt = double(m) / SR; }
        });
        const double fBefore = fired ? r.pitch(std::max(0.8, firedAt - 0.35), 0.25, 350, 600) : r.pitch(1.2, 0.25, 350, 600);
        const double fPeak = fired ? r.pitch(firedAt + 0.40, 0.25, 350, 600) : r.pitch(2.6, 0.25, 350, 600);
        const double fAfter = fired ? r.pitch(firedAt + 2.25, 0.25, 350, 600) : r.pitch(4.5, 0.25, 350, 600);
        return std::tuple<bool, double, double, double, double>{ fired, firedAt, fBefore, fPeak, fAfter };
    };
    auto [onFired, at, f0, fPeak, fEnd] = runCase(true);
    auto [offFired, _a, _f0, offPeak, _fe] = runCase(false);
    std::printf("       WINDING: fired=%d at=%.2fs, pitch before=%.1f Hz peak=%.1f Hz settled=%.1f Hz (off=%.1f Hz)\n",
                onFired, at, f0, fPeak, fEnd, offPeak);
    check(onFired && !offFired, "WINDING triggers automatically on a sound longer than two beats");
    check(fPeak > f0 * 1.07 && std::fabs(fEnd - f0) < 12.0 && std::fabs(offPeak - 440.0) < 8.0,
          "WINDING pulls pitch clearly up and settles back");
}

static void testPolish() {
    // Cause: oxide on the playback head -> Bert polishes it -> treble comes back
    auto runCase = [](bool on) {
        NightRig r(1.0);
        if (on) r.onlyTrick(TN_POLISH); else r.noTricks();
        r.s.air.speakers[0].on = false;
        r.s.heads[2].kind = TH_OFF;
        r.s.keep = 0.f; r.s.heads[0].level = 0.85f; r.s.heads[1].level = 0.85f;
        r.s.heads[1].set.cakes = 1.0f;
        r.s.heads[1].set.dirt = 0.55f; // oxide already caked/dirty on playback head
        // Two-tone signal: 400 Hz bass + 5200 Hz treble (Wallace gap loss strongly attenuates 5200 Hz!)
        auto bright = [](long i) {
            const double t = double(i) / SR;
            return float(0.28 * std::sin(TAU * 400.0 * t) + 0.28 * std::sin(TAU * 5200.0 * t));
        };
        bool fired = false;
        double firedAt = -1;
        r.run(4.0, bright, [&](const TapeStatus& st, long m) {
            if (st.night.bert.trick == TN_POLISH && !fired) { fired = true; firedAt = double(m) / SR; }
        });
        const double low = r.bandEnergy(2.5, 0.4, 400.0);
        const double hi = r.bandEnergy(2.5, 0.4, 5200.0);
        return std::tuple<bool, double, double, double>{ fired, firedAt, hi / std::max(low, 1e-9), r.peak(0, 4.0) };
    };
    auto [onFired, at, onRatio, onPk] = runCase(true);
    auto [offFired, _a, offRatio, _pk] = runCase(false);
    std::printf("       POLISH: fired=%d at=%.2fs, 5.2k/400Hz ratio on=%.4f off=%.4f (+%.1f dB), peak=%.3f\n",
                onFired, at, onRatio, offRatio, db(onRatio / std::max(offRatio, 1e-9)), onPk);
    check(onFired && !offFired, "POLISH triggers automatically when oxide is on the playback head");
    check(db(onRatio / std::max(offRatio, 1e-9)) > 3.5 && onPk <= 1.01, "POLISH restores treble clearly");
}

static void testMoth() {
    // Cause: the same loud accent four times round -> Nell catches it -> small click in that spot from then on
    auto runCase = [](bool on) {
        NightRig r(0.5); // half-bar loop = 1.0 s (fast 4+ laps!)
        if (on) r.onlyTrick(TN_MOTH); else r.noTricks();
        r.s.air.speakers[0].on = false;
        r.s.heads[2].kind = TH_OFF;
        r.s.heads[0].at = 0.0f; r.s.heads[0].level = 0.85f; r.s.keep = 0.88f;
        r.s.heads[1].at = 0.25f; r.s.heads[1].level = 0.75f;
        bool fired = false;
        double firedAt = -1;
        // One sharp accent at t = 0.15 s of lap 0, which then rides round the loop 4 times!
        // On lap 5 (t > 5.0 s), silence input and zero the tape's own signal? Even simpler: compare corner/spike
        // on lap 5 & 6 between MOTH on and MOTH off at the exact spot!
        auto accent = [](long i) {
            const double t = double(i) / SR;
            // Repeat loud accent at 0.20 s of each 1.0 s lap for 4 laps, then stop feeding
            const double inLap = std::fmod(t, 1.0);
            if (t < 4.5 && inLap >= 0.20 && inLap < 0.225)
                return float(0.65 * std::sin(TAU * 420.0 * (inLap - 0.20)));
            return 0.f;
        };
        r.run(7.2, accent, [&](const TapeStatus& st, long m) {
            if (st.night.nell.trick == TN_MOTH && !fired) { fired = true; firedAt = double(m) / SR; }
        });
        return std::tuple<bool, double, std::vector<float>, double>{ fired, firedAt, r.outL, r.peak(0, 7.2) };
    };
    auto resOn = runCase(true);
    auto resOff = runCase(false);
    const bool onFired = std::get<0>(resOn), offFired = std::get<0>(resOff);
    const double at = std::get<1>(resOn), onPk = std::get<3>(resOn);
    const auto& onL = std::get<2>(resOn);
    const auto& offL = std::get<2>(resOff);
    // Find max difference between onL and offL on lap 5 (t in [5.0, 6.0]) and lap 6 (t in [6.0, 7.0])
    auto diffPeakAt = [&](double from, double to) {
        const long a = std::lround(from * SR), b = std::min<long>(long(onL.size()), std::lround(to * SR));
        double best = 0; long idx = a;
        for (long i = a; i < b; ++i) {
            const double d = std::fabs(double(onL[size_t(i)]) - double(offL[size_t(i)]));
            if (d > best) { best = d; idx = i; }
        }
        return std::pair<double, double>{ best, double(idx) / SR };
    };
    auto [d5, t5] = diffPeakAt(5.0, 6.0);
    auto [d6, t6] = diffPeakAt(6.0, 7.0);
    const double spacing = t6 - t5;
    std::printf("       MOTH: fired=%d at=%.2fs, lap5 click=%.4f @%.4fs, lap6 click=%.4f @%.4fs (dt=%.4fs), peak=%.3f\n",
                onFired, at, d5, t5, d6, t6, spacing, onPk);
    check(onFired && !offFired, "MOTH triggers automatically after the same loud accent four times round");
    check(d5 > 0.06 && d6 > 0.06 && std::fabs(spacing - 1.0) < 0.02 && onPk <= 1.01,
          "MOTH places a bounded small click in that exact spot on every lap from then on");
}

static void testBasket() {
    // Cause: what was sent has nearly worn away -> Bert listens to wastebasket -> TH_LOSS head heard
    auto runCase = [](bool on) {
        NightRig r(1.0); // 1 bar = 2.0 s
        if (on) r.onlyTrick(TN_BASKET); else r.noTricks();
        r.s.keep = 0.25f; // record head overwrites 75% each lap -> fast decay AND large TH_LOSS difference!
        r.s.air.amp = 0.f; r.s.air.hear = 0.f;
        r.s.heads[0].at = 0.0625f; r.s.heads[0].level = 0.85f;
        r.s.heads[3].at = 0.125f; r.s.heads[3].kind = TH_LOSS; r.s.heads[3].level = 0.f; // off until BASKET!
        r.s.heads[1].at = 0.25f; r.s.heads[1].level = 0.70f;
        r.s.heads[2].at = 0.50f; r.s.heads[2].level = 0.55f;
        bool fired = false;
        double firedAt = -1;
        float maxLossPk = 0;
        // Send a rich burst on lap 0, then let it wear away across laps 1..3
        auto burst = [](long i) {
            const double t = double(i) / SR;
            return (t >= 0.05 && t < 0.65) ? float(0.65 * std::sin(TAU * 370.0 * t)) : 0.f;
        };
        r.run(8.5, burst, [&](const TapeStatus& st, long m) {
            if (st.night.bert.trick == TN_BASKET) {
                if (!fired) { fired = true; firedAt = double(m) / SR; }
                maxLossPk = std::max(maxLossPk, st.heads[3]);
            }
        });
        const double winRms = fired ? r.rms(firedAt, std::min(8.5, firedAt + 2.5)) : r.rms(3.5, 6.0);
        return std::tuple<bool, double, float, double, double>{ fired, firedAt, maxLossPk, winRms, r.peak(0, 8.5) };
    };
    auto [onFired, at, lossPk, onRms, onPk] = runCase(true);
    auto [offFired, _a, offLossPk, offRms, _pk] = runCase(false);
    std::printf("       BASKET: fired=%d at=%.2fs, lossHeadPk on=%.4f off=%.4f, rms on=%.4f off=%.4f (+%.1f dB), peak=%.3f\n",
                onFired, at, lossPk, offLossPk, onRms, offRms, db(onRms / std::max(offRms, 1e-9)), onPk);
    check(onFired && !offFired && lossPk > 0.02f && offLossPk == 0.f, "BASKET triggers when signal wears away and brings up the LOSS head");
    check(onRms > offRms * 1.15 && onPk <= 1.01, "BASKET makes the lost tape sound clearly audible and bounded");
}

// ========================================================================= 2. DETERMINISM, STAY, CLICKS, BREATHING
static void testDeterminismAndSafety() {
    auto drive = [](int block, bool stay, bool nightOn) {
        NightRig r(1.0);
        r.block = block;
        r.s.night.on = nightOn;
        r.s.night.stay = stay;
        r.s.keep = 0.65f;
        r.s.air.amp = 0.30f;
        auto song = [](long i) {
            const double t = double(i) / SR;
            if (t < 2.2) return float(0.45 * std::sin(TAU * 330.0 * t));
            if (t > 4.0 && t < 4.15) return float(0.6 * std::sin(TAU * 550.0 * t));
            return 0.f;
        };
        int maxConcurrentSame = 0;
        int nellWas = TN_NONE, bertWas = TN_NONE;
        double nellEnd = -100, bertEnd = -100, lastStart = -100;
        bool restOk = true, staggerOk = true;
        r.run(8.0, song, [&](const TapeStatus& st, long m) {
            const double step = double(m) / ((15.0 / r.bpm) * SR);
            const int nt = st.night.nell.trick, bt = st.night.bert.trick;
            if (nt != TN_NONE && nellWas == TN_NONE) {
                if (nellEnd >= 0 && step - nellEnd < 7.5) restOk = false;
                if (lastStart >= 0 && step - lastStart < 3.5) staggerOk = false;
                lastStart = step;
            }
            if (bt != TN_NONE && bertWas == TN_NONE) {
                if (bertEnd >= 0 && step - bertEnd < 7.5) restOk = false;
                if (lastStart >= 0 && step - lastStart < 3.5) staggerOk = false;
                lastStart = step;
            }
            if (nt == TN_NONE && nellWas != TN_NONE) nellEnd = step;
            if (bt == TN_NONE && bertWas != TN_NONE) bertEnd = step;
            nellWas = nt; bertWas = bt;
            (void)maxConcurrentSame;
        });
        return std::tuple<std::vector<float>, std::vector<float>, double, bool, bool>{ r.outL, r.outR, r.peak(0, 8.0), restOk, staggerOk };
    };

    auto [aL, aR, aPk, restOk, stagOk] = drive(128, false, true);
    auto [bL, bR, _bPk, _r2, _s2] = drive(128, false, true);
    auto [cL, cR, _cPk, _r3, _s3] = drive(64, false, true);
    auto [dL, dR, _dPk, _r4, _s4] = drive(333, false, true);
    auto [eL, eR, _ePk, _r5, _s5] = drive(517, false, true);
    auto maxDiff = [](const std::vector<float>& x, const std::vector<float>& y, long* firstAt = nullptr) {
        double m = 0;
        if (firstAt) *firstAt = -1;
        const size_t n = std::min(x.size(), y.size());
        for (size_t i = 0; i < n; ++i) {
            const double d = std::fabs(double(x[i]) - double(y[i]));
            if (d > 1e-6 && firstAt && *firstAt < 0) *firstAt = long(i);
            m = std::max(m, d);
        }
        return m;
    };
    long at64 = -1, atStay = -1;
    const double dTwice = std::max(maxDiff(aL, bL), maxDiff(aR, bR));
    const double d64 = std::max(maxDiff(aL, cL, &at64), maxDiff(aR, cR));
    if (at64 >= 0) std::printf("       blk64 first diff @%ld: a=%.7f c=%.7f (prev a=%.7f c=%.7f)\n",
        at64, aL[size_t(at64)], cL[size_t(at64)], at64 > 0 ? aL[size_t(at64-1)] : 0.f, at64 > 0 ? cL[size_t(at64-1)] : 0.f);
    const double d333 = std::max(maxDiff(aL, dL), maxDiff(aR, dR));
    const double d517 = std::max(maxDiff(aL, eL), maxDiff(aR, eR));
    std::printf("       determinism: twice=%.9g, blk64=%.9g(@%ld), blk333=%.9g, blk517=%.9g, peak=%.3f\n",
                dTwice, d64, at64, d333, d517, aPk);
    check(dTwice == 0.0, "identical sample-for-sample played twice");
    check(d64 == 0.0 && d333 == 0.0 && d517 == 0.0, "identical sample-for-sample in blocks of 64, 128, 333, 517");
    check(aPk <= 1.01, "never louder than limiter allows");
    check(restOk && stagOk, "tricks breathe with rests and never pile up");

    // Stay on == night off bit-for-bit!
    auto [stayL, stayR, _sp, _sr, _ss] = drive(128, true, true);
    auto [offL, offR, _op, _or, _os] = drive(128, false, false);
    const double dStay = std::max(maxDiff(stayL, offL, &atStay), maxDiff(stayR, offR));
    std::printf("       stay vs off: maxDiff=%.9g (@%ld, stay=%.5f off=%.5f)\n",
                dStay, atStay, atStay >= 0 ? stayL[size_t(atStay)] : 0.f, atStay >= 0 ? offL[size_t(atStay)] : 0.f);
    check(dStay == 0.0, "with stay on, it does nothing at all (bit-for-bit identical to off)");

    // Click check: trigger every non-moth trick by hand over a smooth 300 Hz sine wave -> no clicks!
    {
        NightRig r(1.0);
        r.noTricks();
        r.s.air.amp = 0.25f; r.s.air.hear = 0.5f;
        r.s.keep = 0.5f;
        auto tone = [](long i) { return float(0.18 * std::sin(TAU * 300.0 * double(i) / SR)); };
        r.run(1.5, tone);
        const double baseline = r.maxCorner(0.7, 1.4);
        double worst = 0;
        const int nonMoth[] = { TN_NEARER, TN_AWAY, TN_STEPS, TN_AFTERYOU, TN_WINDING, TN_POLISH, TN_BASKET };
        for (int id : nonMoth) {
            const double t0 = double(r.made) / SR;
            r.t.act(TA_NIGHT_DO, nullptr, double(id));
            r.run(3.2, tone);
            const long a = std::max(1L, std::lround(t0 * SR)), b = std::min(long(r.outL.size()) - 1, std::lround((t0 + 3.2) * SR));
            double c = 0; long ci = a;
            for (long i = a; i < b; ++i) {
                const double d = std::fabs(double(r.outL[size_t(i - 1)]) - 2.0 * double(r.outL[size_t(i)]) + double(r.outL[size_t(i + 1)]));
                if (d > c) { c = d; ci = i; }
            }
            if (c > 0.015) std::printf("         trick %s corner=%.6f @%.5fs (sample %ld: %.4f, %.4f, %.4f, %.4f, %.4f)\n",
                                       nightTrickName(id), c, double(ci) / SR - t0, ci,
                                       r.outL[size_t(ci - 2)], r.outL[size_t(ci - 1)], r.outL[size_t(ci)], r.outL[size_t(ci + 1)], r.outL[size_t(ci + 2)]);
            worst = std::max(worst, c);
        }
        std::printf("       click check (7 non-moth tricks): baseline=%.6f, worst=%.6f\n", baseline, worst);
        check(worst < std::max(0.015, baseline * 5.0), "no click when any non-moth trick starts or stops");
    }
}

// ========================================================================= 3. STUDIO + EXPORT + STORY STATE
static std::string goodnightSongJson() {
    // Minimal valid song with the exact night.use tapeTable layout
    return R"({
      "v": 4, "name": "Goodnight Test", "bpm": 120, "swing": 0, "key": 0, "scale": "MINOR",
      "master": 85, "curScene": 0,
      "tracks": [{
        "name": "SYNTH", "mode": 0, "level": 80, "pan": 0, "mute": 0, "solo": 0, "sends": [0, 0, 0],
        "cur": 0,
        "patch": { "algo": 11, "filter": 0, "level": 85, "cut": 100, "res": 10, "ops": [{ "type": "OSC", "wave": 0, "level": 90, "ratio": 1, "env": { "a": 5, "d": 200, "s": 60, "r": 200 } }] },
        "patterns": [{ "name": "A", "len": 16, "notes": [
          { "s": 0, "n": 60, "l": 4, "v": 100 },
          { "s": 8, "n": 67, "l": 4, "v": 95 }
        ] }]
      }],
      "scenes": [{ "name": "A", "pats": [0] }],
      "sections": [{ "name": "A", "scene": 0, "bars": 8, "repeat": 1 }],
      "fx": [{ "type": "OFF", "ret": 0, "p": [50, 50, 50, 50] }, { "type": "OFF", "ret": 0, "p": [50, 50, 50, 50] }, { "type": "OFF", "ret": 0, "p": [50, 50, 50, 50] }],
      "tapeTable": {
        "name": "GOODNIGHT", "on": 1, "run": 1, "always": 1, "hold": 0, "back": 0,
        "lock": "BARS", "bars": 2, "secs": 4, "cm": 304.8, "speed": 76.2, "cut": 0.05,
        "level": 85, "keep": 74, "feed": 0, "hiss": 10, "from": -1, "arm": -1, "seed": 88, "grid": 4,
        "sends": [0, 0, 0],
        "hill": { "x": 0, "y": 0, "h": 90, "w": 150, "seed": 1 },
        "things": [
          { "kind": "POST", "x": -155, "y": 0, "r": 6, "side": 1, "at": 0 },
          { "kind": "POST", "x": 155, "y": 0, "r": 6, "side": 1, "at": 0.5 }
        ],
        "heads": [
          { "kind": "RECORD", "at": 0.0625, "level": 76, "pan": 0, "set": {} },
          { "kind": "PLAY", "at": 0.1875, "level": 74, "pan": -22, "set": { "cakes": 0.65 } },
          { "kind": "PLAY", "at": 0.3125, "level": 56, "pan": 22, "set": {} },
          { "kind": "LOSS", "at": 0.09375, "level": 0, "pan": 0, "set": {} }
        ],
        "air": {
          "amp": 32, "hear": 48, "echo": 72,
          "speakers": [{ "x": -125, "y": 40, "z": 52, "turn": 0, "level": 68, "over": [8], "cart": 1 }],
          "mics": [{ "x": 125, "y": 40, "z": 46, "level": 68, "cart": 1 }],
          "faces": [
            { "x": -1600, "y": -300, "z": 120, "turn": 10, "size": 0.75 },
            { "x": 0, "y": -1400, "z": 150, "turn": 90, "size": 0.65 }
          ]
        },
        "walk": {
          "rabbits": [{ "x": -175, "y": 55, "turn": 0 }, { "x": 175, "y": 55, "turn": 180 }],
          "orders": []
        },
        "night": {
          "on": 1, "stay": 0, "seed": 7,
          "tricks": { "NEARER": 1, "AWAY": 1, "STEPS": 1, "AFTERYOU": 1, "WINDING": 1, "POLISH": 1, "MOTH": 1, "BASKET": 1 }
        }
      }
    })";
}

static void testStudioLiveVsExportAndStory() {
    // Compare live (0.15 s idle -> play) vs export (1.0 s idle -> play) and played twice!
    auto renderSong = [](double idleSecs, int block) {
        Studio st;
        st.prepare(SR, 1024);
        bool h = false;
        st.setSong(goodnightSongJson());
        std::vector<float> l(1024), r(1024);
        for (long n = std::lround(idleSecs * SR); n > 0;) {
            const int m = int(std::min<long>(n, block));
            st.engine().process(l.data(), r.data(), nullptr, m);
            n -= m;
        }
        st.call("transport", Json::parse(R"([{"mode":"SONG","rec":false,"metro":false}])"), h);
        st.call("locate", Json::parse(R"([{"bar":0}])"), h);
        st.call("play", Json::parse("[]"), h);
        std::vector<float> outL, outR;
        for (long n = std::lround(5.0 * SR); n > 0;) {
            const int m = int(std::min<long>(n, block));
            st.engine().process(l.data(), r.data(), nullptr, m);
            outL.insert(outL.end(), l.begin(), l.begin() + m);
            outR.insert(outR.end(), r.begin(), r.begin() + m);
            n -= m;
        }
        const Json status = Json::parse(st.statusJson(false));
        return std::tuple<std::vector<float>, std::vector<float>, Json>{ std::move(outL), std::move(outR), status };
    };

    auto [expL, expR, expSt] = renderSong(0.0, 128);
    auto [exp2L, exp2R, _e2St] = renderSong(0.0, 128);
    auto [liveL, liveR, liveSt] = renderSong(0.15, 128);
    auto [warmL, warmR, _wSt] = renderSong(1.0, 128);
    double dTwice = 0, dLive = 0, dWarm = 0, pk = 0;
    for (size_t i = 0; i < expL.size(); ++i) {
        dTwice = std::max({ dTwice, std::fabs(double(expL[i]) - exp2L[i]), std::fabs(double(expR[i]) - exp2R[i]) });
        if (i >= 2000) { // past the master limiter lookahead + DC blocker tail of pre-play idle hiss (~40 ms)
            dLive = std::max({ dLive, std::fabs(double(expL[i]) - liveL[i]), std::fabs(double(expR[i]) - liveR[i]) });
            dWarm = std::max({ dWarm, std::fabs(double(expL[i]) - warmL[i]), std::fabs(double(expR[i]) - warmR[i]) });
        }
        pk = std::max({ pk, double(std::fabs(liveL[i])), double(std::fabs(liveR[i])) });
    }
    const Json& ni = liveSt["tapeTable"]["night"];
    std::printf("       Studio export vs live: twice=%.9g, live(0.15s)=%.9g, warm(1.0s)=%.9g, peak=%.3f, night.on=%d clock=%d laps=%.2f\n",
                dTwice, dLive, dWarm, pk, ni["on"].num(0) != 0 ? 1 : 0, int(ni["clock"].num(-1)), ni["laps"].num(-1));
    check(dTwice == 0.0 && dLive == 0.0 && dWarm == 0.0 && pk > 0.1,
          "Studio offline export (0s), live (0.15s idle), warm (1s idle) and twice match sample-for-sample");
    check(ni.isObject() && ni["on"].num(0) != 0 && ni["nell"].isObject() && ni["bert"].isObject() && ni["stone"].isNull(),
          "Studio statusJson exposes exact A.tapeNow().night shape");

    // Knocker, reset, and never running away while stopped!
    {
        Studio st;
        st.prepare(SR, 1024);
        bool h = false;
        st.setSong(goodnightSongJson());
        st.call("tableAct", Json::parse(R"(["KNOCK", 0])"), h);
        std::vector<float> l(128), r(128);
        double firstPk = 0, echoPk = 0, latePk = 0, maxPk = 0;
        for (long i = 0; i < std::lround(10.0 * SR); i += 128) {
            st.engine().process(l.data(), r.data(), nullptr, 128);
            const double t = double(i) / SR;
            for (int k = 0; k < 128; ++k) {
                const double a = std::max(std::fabs(l[size_t(k)]), std::fabs(r[size_t(k)]));
                maxPk = std::max(maxPk, a);
                if (t < 0.1) firstPk = std::max(firstPk, a);
                else if (t > 0.45 && t < 2.0) echoPk = std::max(echoPk, a);
                else if (t > 8.5) latePk = std::max(latePk, a);
            }
        }
        std::printf("       knocker: hit=%.3f, echo=%.3f, late=%.4f, max=%.3f\n", firstPk, echoPk, latePk, maxPk);
        check(firstPk > 0.08 && echoPk > 0.04 && latePk < echoPk * 0.5 && maxPk <= 1.01,
              "night.knock sounds at once, echoes on the tape, decays cleanly and never runs away");

        // Verify NIGHT_RESET resets clock/laps/stone/dress/asleep
        st.call("tableAct", Json::parse(R"(["NIGHT_RESET", 0])"), h);
        st.engine().process(l.data(), r.data(), nullptr, 128);
        const Json after = Json::parse(st.statusJson(false))["tapeTable"]["night"];
        check(int(after["clock"].num(-1)) == 0 && int(after["dress"].num(-1)) == 0
              && after["asleep"].num(0) == 0 && after["stone"].isNull() && after["laps"].num(99) < 0.1,
              "NIGHT_RESET (night.use) resets clock, dress, stone, asleep and laps");
    }

    // Story progression: dressing (0..6), paving stone, clock 0..540 stopping at 5:00 with asleep = true
    {
        // Fast tiny loop (0.125 s / lap -> 540 laps = 67.5 s of audio, computed in < 0.5 s of CPU!)
        NightRig r(0.0625); // 1 sixteenth = 0.125 s per lap!
        r.s.bars = false; r.s.speed = 76.2f;
        r.s.keep = 0.45f; r.s.air.amp = 0.f;
        // 1. Trigger 2 STEPS -> Nell lays the paving stone
        r.t.act(TA_NIGHT_DO, nullptr, double(TN_STEPS));
        r.run(3.2);
        TapeStatus st; r.t.status(st);
        const bool noStoneAfter1 = !st.night.hasStone;
        r.t.act(TA_NIGHT_DO, nullptr, double(TN_STEPS));
        r.run(3.2);
        r.t.status(st);
        const bool stoneAfter2 = st.night.hasStone && std::fabs(st.night.stone - 149.f) < 30.f;
        std::printf("       stone: after1=%d after2=%d at=%.1f cm\n", !noStoneAfter1, stoneAfter2, st.night.stone);
        check(noStoneAfter1 && stoneAfter2, "paving stone is null at first and laid where Bert keeps stopping");

        // 2. Revive dying echoes 7 times -> dress climbs 0..6 and caps at 6
        r.t.act(TA_NIGHT_RESET);
        for (int k = 0; k < 7; ++k) {
            const long t0 = r.made;
            // Strong send -> decays cleanly under 25% -> revived by a new burst!
            r.run(1.8, [&](long i) {
                const double dt = double(i - t0) / SR;
                if (dt < 0.18) return float(0.65 * std::sin(TAU * 440.0 * dt));
                return 0.f;
            });
            // Silence to ensure heard < 0.25 * sent, then revive!
            r.run(0.9, [](long) { return 0.f; });
        }
        // Final revival to catch the 7th dying echo
        r.run(0.4, [](long i) { return float(0.65 * std::sin(TAU * 440.0 * double(i) / SR)); });
        r.t.status(st);
        std::printf("       dress after 7 revivals: %d (cap 6)\n", st.night.dress);
        check(st.night.dress == 6, "Bert dresses 0..6 as dying echoes are revived and caps at 6");

        // 3. Run past 540 laps -> clock stops at 540, asleep = true, loudspeaker turned away!
        r.s.keep = 0.f; r.noTricks();
        r.run(68.0); // > 544 laps at 0.125 s/lap
        r.t.status(st);
        bool spkTurnedAway = false;
        for (int i = 0; i < st.walkers; ++i)
            if (int(st.walk[i][0]) == 0 && std::fabs(st.walk[i][3] - 180.f) < 15.f) spkTurnedAway = true;
        std::printf("       at 5:00: laps=%.1f clock=%d asleep=%d spkTurnedAway=%d\n",
                    st.night.laps, st.night.clock, st.night.asleep ? 1 : 0, spkTurnedAway ? 1 : 0);
        check(st.night.clock == 540 && st.night.asleep && spkTurnedAway,
              "kitchen clock stops at 540 (5:00), Nell is asleep and Bert turns the loudspeaker away");

        // 4. Reset clears all of it
        r.t.act(TA_NIGHT_RESET);
        r.run(0.02);
        r.t.status(st);
        check(st.night.clock == 0 && st.night.dress == 0 && !st.night.asleep && !st.night.hasStone,
              "reset clears clock, dress, asleep and stone");
    }
}

int main() {
    std::printf("== A very long goodnight (s88night) ==\n");
    testNearer();
    testAway();
    testSteps();
    testAfterYou();
    testWinding();
    testPolish();
    testMoth();
    testBasket();
    testDeterminismAndSafety();
    testStudioLiveVsExportAndStory();
    std::printf(failed ? "\n%d failed\n" : "\nall passed\n", failed);
    return failed ? 1 : 0;
}
