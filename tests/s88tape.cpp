// The Tape Warren (docs/TAPE-WARREN.md), driven with no engine.
#include "../src/stellate88/TapeWarren.h"
#include <algorithm>
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <memory>
#include <vector>

using namespace s88;
static constexpr double SR = 48000, TAU = 6.283185307179586;
static int failed = 0;
static void check(bool ok, const char* what) { std::printf("%s %s\n", ok ? "  ok  " : "  FAIL", what); if (!ok) ++failed; }
static double db(double v) { return 20 * std::log10(std::max(v, 1e-9)); }

// a table on a clock: 120 a minute, 6000 samples a sixteenth
struct Rig {
    TapeWarren t;
    WarrenSettings s;
    std::vector<std::unique_ptr<TapeReel>> reels;
    std::vector<float> L, R;
    double at = 0, sps = 6000;
    bool playing = true;
    int block = 128;
    long made = 0;
    Rig() { t.prepare(SR, 4096); s.on = true; s.hiss = 0; s.heads[0] = { TH_PLAY, 0, 1, 0 }; }
    TapeReel* reel(long n, double steps) { reels.emplace_back(TapeReel::make(n)); reels.back()->steps = steps; reels.back()->speed = s.speed; return reels.back().get(); }
    void run(long n, const std::function<void(long, float&, float&)>& in = nullptr) {
        std::vector<float> a(4096), b(4096);
        while (n > 0) {
            const int m = int(std::min<long>(n, block));
            for (int i = 0; i < m; ++i) { a[size_t(i)] = b[size_t(i)] = 0; if (in) in(made + i, a[size_t(i)], b[size_t(i)]); }
            const size_t z = L.size();
            L.resize(z + size_t(m)); R.resize(z + size_t(m));
            TapeWarren::Ctx c { playing, at, sps, m, SR };
            t.play(c, s, L.data() + z, R.data() + z);
            t.record(c, s, a.data(), b.data());
            if (playing) at += m / sps;
            n -= m; made += m;
        }
    }
    double peak(long a, long b) const { double m = 0; for (long i = a; i < b; ++i) m = std::max(m, double(std::max(std::fabs(L[size_t(i)]), std::fabs(R[size_t(i)])))); return m; }
    double rms(long a, long b) const { double m = 0; for (long i = a; i < b; ++i) m += double(L[size_t(i)]) * L[size_t(i)]; return std::sqrt(m / double(b - a)); }
    // the largest second difference: a click stands out of a slow tone
    double corner(long a, long b) const { double m = 0; for (long i = a + 1; i < b - 1; ++i) m = std::max(m, std::fabs(double(L[size_t(i - 1)]) - 2 * L[size_t(i)] + L[size_t(i + 1)])); return m; }
};
static void chord(long i, float& l, float& r) { l = r = float(0.2 * std::sin(TAU * 220 * double(i) / SR) + 0.2 * std::sin(TAU * 277.3 * double(i) / SR) + 0.1 * std::sin(TAU * 331.1 * double(i) / SR)); }
static TapeReel* tone(Rig& g, long n, double hz, double steps = 0) {
    TapeReel* r = g.reel(n, steps);
    const double f = std::round(hz * double(n) / SR) / double(n); // (whole turns, so it closes)
    for (long i = 0; i < n; ++i) r->take[2 * i] = r->take[2 * i + 1] = int16_t(std::lround(9000 * std::sin(TAU * f * double(i))));
    r->fresh(); r->full = true;
    return r;
}

int main() {
    const long bar = 96000;
    { // one bar taken from a held chord that never repeats by itself: it goes round with no click, in time
        Rig g; g.run(500, chord); g.playing = true;
        g.t.act(TA_RECORD, g.reel(bar, 16));
        g.run(bar * 5, chord);
        TapeStatus st; g.t.status(st);
        check(st.state == TS_PLAY && st.frames == bar, "a take of one bar, then it plays");
        check(st.laps > 2.9 && st.laps < 4.1, "it goes round and round by itself");
        const long from = 2 * bar + 4000; // (recorded from bar 1 to bar 2; heard after)
        const double smooth = 0.2 * std::pow(TAU * 220 / SR, 2) + 0.2 * std::pow(TAU * 277.3 / SR, 2) + 0.1 * std::pow(TAU * 331.1 / SR, 2);
        std::printf("       corner %.6f, the chord's own %.6f\n", g.corner(from, from + 2 * bar + 9000), smooth);
        check(g.corner(from, from + 2 * bar + 9000) < smooth * 1.6, "no click at the splice");
        double lo = 9, hi = 0; for (long k = from; k < from + 2 * bar; k += 4800) { const double v = g.rms(k, k + 4800); lo = std::min(lo, v); hi = std::max(hi, v); }
        std::printf("       level from %.1f to %.1f dB\n", db(lo), db(hi));
        check(db(hi) - db(lo) < 5, "no hole or bump there");
        const auto swell = [&](long i, float& l, float& r) { const uint32_t h = uint32_t(i + 1) * 2654435761u; l = r = 0.3f * std::clamp(float(i) / float(2 * bar), 0.1f, 1.f) * (float((h ^ (h >> 15)) * 2246822519u >> 8) / 8388608.f - 1); };
        double jump[2];
        for (int k = 0; k < 2; ++k) {
            Rig w; w.s.cut = k ? 0.5f : 0.03f; w.run(bar, swell); w.t.act(TA_RECORD, w.reel(bar, 16)); w.run(bar * 3, swell);
            double was = w.rms(2 * bar, 2 * bar + 4800); jump[k] = 0;
            for (long i = 2 * bar + 4800; i < 4 * bar; i += 4800) { const double v = w.rms(i, i + 4800); jump[k] = std::max(jump[k], std::fabs(db(v) - db(was))); was = v; }
        }
        std::printf("       a swelling sound: a step of %.1f dB at a short cut, %.1f at a long one\n", jump[0], jump[1]);
        check(jump[1] < jump[0] * 0.75, "a long cut carries a swelling sound over");
        // in time: a tick on the bar comes back on the bar
        Rig q; q.t.act(TA_RECORD, q.reel(bar, 16));
        q.run(bar * 3, [&](long i, float& l, float& r) { l = r = i == 24000 ? 0.6f : 0.f; });
        long best = 0; for (long i = bar; i < 2 * bar; ++i) if (std::fabs(q.L[size_t(i)]) > std::fabs(q.L[size_t(best)])) best = i;
        std::printf("       a tick at 24000 came back at %ld\n", best - bar);
        check(std::labs(best - bar - 24000) <= 1, "what is played in time comes back in time");
    }
    { // the gap law: 5 microns at 19 cm/s take 14.3 dB at 10 kHz and 1.4 at 1 kHz
        for (const auto& [hz, want] : { std::pair { 1000., 1.43 }, { 5000., 7.17 }, { 10000., 14.33 } }) {
            Rig g; g.t.act(TA_LOAD, tone(g, 48000, hz)); g.s.bars = false;
            g.run(24000); const double a = g.rms(12000, 24000);
            Rig q; TapeReel* r = tone(q, 48000, hz); for (int c = 0; c < r->cells; ++c) r->cell[c].rough[0] = r->cell[c].rough[1] = 5;
            q.s.bars = false; q.t.act(TA_LOAD, r); q.run(24000); const double b = q.rms(12000, 24000);
            std::printf("       5 microns at %.0f Hz: %.2f dB (the law: %.2f)\n", hz, db(a) - db(b), want);
            check(std::fabs(db(a) - db(b) - want) < 0.8, "the spacing law");
        }
        for (const auto& [hz, ox] : { std::pair { 100., .5 }, { 1000., .5 }, { 10000., .5 }, { 3000., .15 } }) { // thin oxide: (1 - e^-kt) / (1 - e^-kt0)
            Rig g; g.t.act(TA_LOAD, tone(g, 48000, hz)); g.s.bars = false; g.run(24000);
            Rig q; TapeReel* r = tone(q, 48000, hz); for (int c = 0; c < r->cells; ++c) r->cell[c].ox[0] = r->cell[c].ox[1] = float(ox);
            q.s.bars = false; q.t.act(TA_LOAD, r); q.run(24000);
            const double k = TAU * hz / 0.1905, want = db((1 - std::exp(-k * 1e-5 * ox)) / (1 - std::exp(-k * 1e-5))), is = db(q.rms(12000, 24000)) - db(g.rms(12000, 24000));
            std::printf("       oxide %.2f at %.0f Hz: %.2f dB (the law: %.2f)\n", ox, hz, is, want);
            check(std::fabs(is - want) < 1.5, "the thickness law");
        }
    }
    { // wear stays at its place, goes on lap by lap, and hold stops it
        Rig g; g.s.things[0] = { TT_PINE, 0.5f, 0.9f, 0.9f, 0.2f, 0 };
        g.t.act(TA_LOAD, tone(g, bar, 440, 16));
        g.run(1); // (the object finds its place)
        g.run(bar / 4);
        const TapeReel& T = *g.t.current();
        int touched = 0, clean = 0; for (int c = 0; c < T.cells; ++c) (T.cell[c].ox[0] < 1 || T.cell[c].ox[1] < 1 ? touched : clean)++;
        std::printf("       a quarter lap: %d patches worn of %d\n", touched, T.cells);
        check(std::abs(touched - T.cells / 4) < 4, "only what passed the bark is worn");
        // the worn patches are the ones that went by: those from the place under the log back
        const int under = int(std::fmod(T.pos - 0.5 * T.n + T.n, double(T.n)) / tapeCell);
        bool right = true; for (int d = 2; d < touched - 2; ++d) right &= T.cell[(under - d + T.cells) % T.cells].ox[0] < 1; for (int d = 2; d < 200; ++d) right &= T.cell[(under + d) % T.cells].ox[0] == 1;
        check(right, "and they are where the log was");
        g.run(bar * 2); TapeStatus a; g.t.status(a); g.run(bar * 10); TapeStatus b; g.t.status(b);
        std::printf("       oxide left: %.3f after %.1f laps, %.3f after %.1f\n", a.left, a.laps, b.left, b.laps);
        check(b.left < a.left - 0.02, "each lap takes more");
        g.s.hold = true; g.run(200);
        std::vector<int16_t> was(T.mag, T.mag + 2 * T.n); std::vector<TapeCell> cells(T.cell, T.cell + T.cells);
        g.run(bar * 2);
        bool same = !std::memcmp(was.data(), T.mag, was.size() * 2); for (int c = 0; c < T.cells; ++c) same &= cells[size_t(c)].ox[0] == T.cell[c].ox[0] && cells[size_t(c)].rough[1] == T.cell[c].rough[1] && cells[size_t(c)].slip == T.cell[c].slip;
        check(same && g.peak(long(g.L.size()) - bar, long(g.L.size())) > 0.01, "hold: it plays on and nothing more goes");
        g.s.hold = false; g.t.act(TA_RESTART); g.run(3000); g.s.hold = true; g.run(bar * 2);
        TapeStatus e; g.t.status(e);
        const double back = g.rms(long(g.L.size()) - bar, long(g.L.size()));
        std::printf("       started again: %.4f left, level %.4f of %.4f\n", e.left, back, 9000 / 32767. / std::sqrt(2.));
        check(e.left > 0.99 && std::fabs(back / (9000 / 32767. / std::sqrt(2.)) - 1) < 0.02, "start again: as it was recorded");
    }
    { // the loss head
        Rig g; g.s.heads[0] = { TH_PLAY, 0.1f, 0, 0 }; g.s.heads[1] = { TH_LOSS, 0.4f, 1, 0 };
        g.s.things[0] = { TT_OAK, 0.7f, 1, 1, 0, 3 };
        g.s.things[1] = { TT_MAGNET, 0.85f, 0, 0, 0, 0, 1, 1, 1.7f, 3 };
        g.t.act(TA_LOAD, tone(g, bar, 440, 16));
        g.run(bar * 6);
        std::printf("       nothing between the heads: %.1f dB\n", db(g.peak(0, bar * 6)));
        check(g.peak(0, bar * 6) == 0, "the loss head is silent with nothing between");
        Rig r; r.s.heads[0] = g.s.heads[0]; r.s.heads[1] = g.s.heads[1]; // a take made while it listens, then a layer on it
        r.t.act(TA_RECORD, r.reel(bar, 16)); r.run(bar * 3, chord);
        r.t.act(TA_DUB); r.run(bar, chord); r.t.act(TA_DUB); r.run(bar * 2);
        std::printf("       a take and a layer made under it: %.1f dB\n", db(r.peak(0, bar * 6)));
        check(r.peak(0, bar * 6) < 2e-4, "nor does it take a recording for a loss");
        g.s.things[0].at = 0.25f; g.run(bar); const long z = long(g.L.size()); g.run(bar * 3);
        std::printf("       bark between them: %.1f dB\n", db(g.peak(z, z + bar * 3)));
        check(g.peak(z, z + bar * 3) > 0.003, "and with bark between, it is what the bark took");
        g.s.hold = true; g.run(bar * 2); const long y = long(g.L.size()); g.run(bar);
        check(g.peak(y, y + bar) == 0, "held: nothing is taken, nothing is heard");
    }
    { // the magnet: some of what passes, more when it is over the tape
        Rig g; g.s.things[0] = { TT_MAGNET, 0.5f, 0, 0, 0, 0, 0.8f, 1.2f, 4, 4 };
        g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(bar * 7);
        double lo = 9, hi = 0; for (long k = bar * 6; k < bar * 7; k += 4800) { const double v = g.rms(k, k + 4800); lo = std::min(lo, v); hi = std::max(hi, v); }
        std::printf("       after 6 laps: %.1f to %.1f dB\n", db(lo), db(hi));
        check(db(hi) - db(lo) > 3 && hi > 0.01, "the magnet leaves dips where it swung over");
    }
    { // any block size, any order of blocks: an export is the live sound
        std::vector<float> out[2];
        for (int k = 0; k < 2; ++k) {
            Rig g; g.block = k ? 517 : 64; g.s.hiss = 0.5f;
            g.s.things[0] = { TT_PINE, 0.3f, 0.8f, 0.9f, 0, 2 }; g.s.things[1] = { TT_MAGNET, 0.6f, 0, 0, 0, 0, 0.7f, 1.2f, 1.3f, 3 };
            g.s.heads[1] = { TH_PLAY, 0.4f, 0.7f, 0.6f }; g.s.heads[2] = { TH_REC, 0.8f, 0.4f, 0 }; g.s.feed = 0.5f; g.s.keep = 0.7f;
            g.s.armAt = 0; TapeReel* r = g.reel(bar, 16); g.t.act(TA_ARM, r);
            g.run(bar * 8, [](long i, float& l, float& rr) { if (i < 96000) chord(i, l, rr); });
            out[k] = g.L;
        }
        double worst = 0; for (size_t i = 0; i < out[0].size(); ++i) worst = std::max(worst, double(std::fabs(out[0][i] - out[1][i])));
        std::printf("       blocks of 64 and of 517 differ by %.1f dB\n", db(worst));
        check(worst < 1e-3, "live and export are one sound");
    }
    { // stop, start, locate: it goes on, with no click, and in place
        Rig g; g.t.act(TA_LOAD, tone(g, bar, 220, 16)); g.run(bar + 1234);
        const double own = 9000 / 32767. * std::pow(TAU * 220 / SR, 2);
        long z = long(g.L.size()); g.playing = false; g.run(20000);
        check(g.rms(z + 10000, z + 20000) > 0.1, "the song stops, the tape turns on");
        g.at = 4; g.playing = true; g.run(20000); g.at = 100.3; g.run(20000);
        std::printf("       corner %.6f, the tone's own %.6f\n", g.corner(z - 100, long(g.L.size())), own);
        check(g.corner(z - 100, long(g.L.size())) < own * 2, "stop, start and locate do not click");
        check(std::fabs(std::fmod(g.at, 16) / 16 - g.t.current()->pos / bar) < 1e-3, "and it is where the song is");
        g.s.always = false; g.playing = false; g.run(48000 * 3);
        check(g.peak(long(g.L.size()) - 4800, long(g.L.size())) < 1e-4, "or it stops with the song");
    }
    { // a record head fed by its own play heads stays on the tape
        Rig g; g.s.heads[0].at = 0.3f; g.s.heads[1] = { TH_REC, 0, 1, 0 }; g.s.heads[2] = { TH_PLAY, 0.55f, 1, 0 }; g.s.feed = 1; g.s.keep = 1;
        g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(bar * 40);
        std::printf("       40 laps at full: peak %.2f\n", g.peak(bar * 20, bar * 40));
        check(g.peak(bar * 20, bar * 40) <= 2.2, "feedback is bounded");
        int hot = 0; const TapeReel& T = *g.t.current(); for (long i = 0; i < 2 * T.n; ++i) hot += std::abs(int(T.mag[i])) > 32767;
        check(hot == 0, "nothing past the tape's ceiling");
    }
    { // moved, a playing head bends the pitch and settles
        Rig g; g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(24000);
        auto turns = [&](long a, long b) { int k = 0; for (long i = a + 1; i < b; ++i) k += g.L[size_t(i - 1)] <= 0 && g.L[size_t(i)] > 0; return k * SR / double(b - a); };
        const double was = turns(12000, 24000); g.s.heads[0].at = 0.04f; g.run(4000); const double on = turns(24400, 27000); g.run(60000); const double after = turns(long(g.L.size()) - 24000, long(g.L.size()));
        std::printf("       %.0f Hz, then %.0f, then %.0f\n", was, on, after);
        check(std::fabs(on - was) > 30 && std::fabs(after - was) < 6, "a moved head bends the pitch");
    }
    { // overdub, erase
        Rig g; g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(1000); g.t.act(TA_DUB);
        g.run(bar, [](long i, float& l, float& r) { l = r = float(0.2 * std::sin(TAU * 900 * double(i) / SR)); });
        g.t.act(TA_DUB); g.run(bar * 2); const double two = g.rms(long(g.L.size()) - bar, long(g.L.size()));
        const double want = std::sqrt(std::pow(9000 / 32767., 2) / 2 + 0.02);
        std::printf("       a layer on it: %.4f (%.4f)\n", two, want);
        check(std::fabs(two - want) < 0.01, "overdub adds a layer");
        g.t.act(TA_ERASE); g.run(bar * 2);
        check(g.peak(long(g.L.size()) - bar, long(g.L.size())) == 0, "erased, it is blank");
        g.t.act(TA_RESTART); g.run(bar * 2);
        check(std::fabs(g.rms(long(g.L.size()) - bar, long(g.L.size())) - want) < 0.01, "and the recording is kept");
    }
    std::printf(failed ? "%d FAILED\n" : "all good\n", failed);
    return failed ? 1 : 0;
}
