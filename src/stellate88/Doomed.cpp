#include "Doomed.h"
#include "Mangles.h"
#include "Ring.h"
#include "Tempo.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

namespace {
inline float u01(float v) { return clampf(v, 0, 100) / 100; }
inline int pick(float v, int n) { return std::clamp(int(std::lround(v)), 0, n - 1); }
inline float coefMs(double ms, double sr) { return float(1 - s88m::exp(-1 / (std::max(0.01, ms) * 0.001 * sr))); }
inline float lcg(uint32_t& s) { s = s * 1664525u + 1013904223u; return float(int32_t(s)) * (1.f / 2147483648.f); } // -1..1
inline int16_t toRing(float x) { return int16_t(std::lround(clampf(std::isfinite(x) ? x : 0.f, -1.99f, 1.99f) * 16384)); } // +-2 full scale
constexpr float BOUNCE_R = 0.8f; // PING-PONG II's BOUNCE: each repeat this much sooner than the last
constexpr int MAIL_TAPS = 6;
} // namespace

void Doomed::prepare(double rate, std::vector<int16_t>* r) {
    sr = rate;
    ring = r;
    wk = coefMs(10, sr);
    wMid.init(size_t(sr * 0.04));
    reset();
}

void Doomed::reset() {
    t = 0;
    rW = 0;
    for (int k = 0; k < TAPS; ++k) { tG[k] = 0; tPrev[k] = 0; tLp[k][0] = tLp[k][1] = 0; }
    for (int k = 0; k < MAIL_TAPS; ++k) perm[k] = k;
    epoch = -1;
    wMid.clear();
    wHp.reset();
    wHz = -1;
    wKa = -1;
    dkG = 1;
    for (auto& l : crowd) { l.on = false; l.f1.reset(); l.f2.reset(); }
    lastBar = -1;
    lEnv = 0;
    quietS = 0;
    vPh = vFl = vWander = vWanderTo = vTick = 0;
    vTickEnv = 0; vDrop = 1; vSign = 1; vDropLeft = 0;
    vLp.reset();
    vHz = vTr = -1;
    vRs = 0x2545F491u;
    stand.reset();
    sFast = sSlow = sNote = sWet = 0;
    swG = 1;
    swT = 1e9;
    sArmed = true;
}

int Doomed::laughing() const {
    int k = 0;
    for (const auto& l : crowd) k += l.on;
    return k;
}

void Doomed::process(int type, const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    const bool ringed = type == INS_PINGPONG2 || type == INS_MAILECHO || type == INS_VHS;
    if (ringed && (ring == nullptr || ring[0].empty())) return; // (a pad's strip: no ring, the track dry)
    switch (type) {
    case INS_PINGPONG2: pingpong(p, L, R, n, c, wt, wet); break;
    case INS_MAILECHO: mail(p, L, R, n, c, wt, wet); break;
    case INS_WIDER: wider(p, L, R, n, wt, wet); break;
    case INS_SPONSOR: sponsor(p, L, R, n, c, wt, wet); break;
    case INS_LAUGH: laugh(p, L, R, n, c, wt, wet); break;
    case INS_VHS: vhs(p, L, R, n, c, wt, wet); break;
    default: return;
    }
}

// ============================================================================ the taps
// PING-PONG II: TIME a synced division; BOUNCE's repeats each 0.8 of the gap before (sixteen of them, the last a few ms
// apart: the buzz roll), their gains DECAY^(k/2); CLICK's and TABLE TENNIS's in time, DECAY^k, twelve at most. MAIL
// ECHO: six in time, the generation each comes back as (its gain FEEDBACK^g) shuffled. All within the ring (3 s): a
// time too long for it is halved until it fits.
int Doomed::taps(int type, const float* p, double bpm, Tap* out) const {
    const double N = ring != nullptr && !ring[0].empty() ? double(ring[0].size()) : 3 * sr, room = N - 8;
    const int div = pick(p[type == INS_MAILECHO ? 0 : 1], numEchoSync);
    double ts = ECHO_SYNC_BEATS[div] * 60 / std::max(BPM_MIN, bpm) * sr;
    int k = 0;
    if (type == INS_MAILECHO) {
        const float fb = 0.3f + 0.6f * u01(p[1]);
        ts = beatFits(ts, room / MAIL_TAPS);
        for (; k < MAIL_TAPS; ++k) out[k] = { ts * (k + 1), s88m::pow(fb, float(perm[k] + 1)), 0 };
        return k;
    }
    const int style = pick(p[0], 3);
    const float d = 0.55f + 0.4f * u01(p[2]);
    if (style == 0) { // BOUNCE
        const double sum = ts * (1 - s88m::pow(double(BOUNCE_R), TAPS)) / (1 - BOUNCE_R);
        if (sum > room) ts = beatFits(ts, ts * (room / sum));
        double at = 0, gap = ts;
        for (; k < TAPS; ++k) {
            at += gap;
            out[k] = { at, s88m::pow(d, 0.5f * float(k)), float(k % 2) };
            gap = std::max(gap * BOUNCE_R, 0.003 * sr);
        }
        return k;
    }
    ts = beatFits(ts, room);
    for (; k < 12 && ts * (k + 1) <= room; ++k) out[k] = { ts * (k + 1), s88m::pow(d, float(k + 1)), float(k % 2) };
    return k;
}

// ============================================================================ PING-PONG II
void Doomed::pingpong(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    std::vector<int16_t>* r = ring;
    const size_t N = r[0].size();
    stand.aim(c.bpm, n, sr);
    Tap tp[TAPS], was[TAPS]; // (was: where they stood before the tempo moved, fading out)
    int nt = taps(INS_PINGPONG2, p, stand.now, tp);
    const int style = pick(p[0], 3), nw = stand.two() ? taps(INS_PINGPONG2, p, stand.was, was) : 0;
    for (; nt < nw; ++nt) tp[nt] = { was[nt].d, 0, was[nt].side }; // (one there is no more room for)
    for (int k = nw; k < nt; ++k) was[k] = tp[k];
    const float spread = u01(p[3]), gk = coefMs(3, sr), lpK = float(1 - s88m::exp(-2 * PI * 150 / sr));
    for (int i = 0; i < n; ++i) {
        r[0][rW] = toRing(L[i]);
        r[1][rW] = toRing(R[i]);
        float yl = L[i], yr = R[i];
        const float past = stand.two() ? stand.old() : 0.f;
        for (int k = 0; k < nt; ++k) {
            const auto ball = [&](double d) { const RingAt ra(N, double(rW) - d); return 0.5f * (ra.line(r[0]) + ra.line(r[1])); }; // (one place, both channels: Ring.h)
            float v = ball(tp[k].d);
            if (past > 0) v += (ball(was[k].d) - v) * past;
            float g = tp[k].g;
            tLp[k][0] += (std::fabs(v) - tLp[k][0]) * lpK; // (the net's thud: the ball's level, low-passed twice)
            tLp[k][1] += (tLp[k][0] - tLp[k][1]) * lpK;
            if (style == 1) { // CLICK: the attack sharpened (the difference added) and the bits fewer, more each repeat
                const float x = v + 0.5f * float(k + 1) * (v - tPrev[k]);
                tPrev[k] = v;
                const float q = float(1 << std::max(1, 9 - k));
                v = std::round(x * q) / q;
            } else if (style == 2) { // TABLE TENNIS: each repeat of each serve: a miss (none), the net (a thud), or the table
                const long serve = long(std::floor((double(t) - tp[k].d) / tp[0].d));
                const float a = hash01(hash32(c.seed, uint32_t(serve), uint32_t(k), 0x7AB1Eu));
                if (a < 0.2f) g = 0;
                else if (a < 0.35f) v = tLp[k][1] * 2.5f;
            }
            tG[k] += (g - tG[k]) * gk;
            const float y = v * tG[k];
            if (tp[k].side < 0.5f) { yl += y; yr += y * (1 - spread); }
            else { yl += y * (1 - spread); yr += y; }
        }
        wet += (wt - wet) * wk;
        L[i] += (yl - L[i]) * wet;
        R[i] += (yr - R[i]) * wet;
        if (++rW == N) rW = 0;
        ++t;
    }
    for (int k = 0; k < TAPS; ++k) { for (float& z : tLp[k]) if (z < 1e-20f) z = 0; if (std::fabs(tG[k]) < 1e-20f) tG[k] = 0; }
}

// ============================================================================ MAIL ECHO
// The six repeats come back in time, but which generation each is (how loud, how dark) is shuffled every six repeats'
// worth: LOST, the chance each is swapped with a later one (0: an echo, in order).
void Doomed::mail(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    std::vector<int16_t>* r = ring;
    const size_t N = r[0].size();
    const float lost = u01(p[2]), tone = u01(p[3]), gk = coefMs(5, sr);
    stand.aim(c.bpm, n, sr);
    Tap tp[TAPS], was[TAPS];
    taps(INS_MAILECHO, p, stand.now, tp);
    if (stand.two()) taps(INS_MAILECHO, p, stand.was, was);
    const double round = tp[0].d * MAIL_TAPS;
    // each repeat's darkening by its generation, worked out when the generations change (it was every sample)
    float lks[MAIL_TAPS];
    auto darkness = [&]() { for (int k = 0; k < MAIL_TAPS; ++k) lks[k] = float(1 - s88m::exp(-2 * PI * (1500 + 9000 * tone) * s88m::pow(0.7, perm[k]) / sr)); };
    darkness();
    for (int i = 0; i < n; ++i) {
        const long ep = long(double(t) / round);
        if (ep != epoch) { // a new round of post: the generations shuffled
            epoch = ep;
            for (int k = 0; k < MAIL_TAPS; ++k) perm[k] = k;
            for (int k = 0; k + 1 < MAIL_TAPS; ++k) {
                const uint32_t h = hash32(c.seed, uint32_t(ep), uint32_t(k), 0x3A11u);
                if (hash01(h) < lost) std::swap(perm[k], perm[k + 1 + int(hash32(h, 1) % uint32_t(MAIL_TAPS - 1 - k))]);
            }
            taps(INS_MAILECHO, p, stand.now, tp);
            darkness();
        }
        r[0][rW] = toRing(L[i]);
        r[1][rW] = toRing(R[i]);
        float y[2] = { L[i], R[i] };
        const float past = stand.two() ? stand.old() : 0.f;
        for (int k = 0; k < MAIL_TAPS; ++k) {
            const float lk = lks[k];
            tG[k] += (tp[k].g - tG[k]) * gk;
            const RingAt ra(r[0].size(), double(rW) - tp[k].d);
            float back[2] = { ra.line(r[0]), ra.line(r[1]) };
            if (past > 0) { const RingAt before(r[0].size(), double(rW) - was[k].d); for (int ch = 0; ch < 2; ++ch) back[ch] += (before.line(r[ch]) - back[ch]) * past; }
            for (int ch = 0; ch < 2; ++ch) {
                tLp[k][ch] += (back[ch] - tLp[k][ch]) * lk;
                y[ch] += tLp[k][ch] * tG[k];
            }
        }
        wet += (wt - wet) * wk;
        L[i] += (y[0] - L[i]) * wet;
        R[i] += (y[1] - R[i]) * wet;
        if (++rW == N) rW = 0;
        ++t;
    }
}

// ============================================================================ WIDER
// The side made from the mid, late by TIME (1..30 ms) and high-passed (TONE, 40..400 Hz), and the mid turned down as
// much (its power into the side: the stereo level as it was). WIDTH 100: 95% of the mid moved, so the mono sum is 13 dB
// down. MONO: the two sides summed, as a cable feed hears it.
void Doomed::wider(const float* p, float* L, float* R, int n, float wt, float& wet) {
    const float a = 0.95f * u01(p[0]);
    const float ka1 = std::sqrt(1 - a), kb1 = std::sqrt(a);
    const double d1 = (1 + 29 * u01(p[1])) * sr / 1000;
    // (a width or a time on its way goes there sample by sample: one that jumped, clicked)
    if (wKa < 0) { wKa = ka1; wKb = kb1; wD = d1; }
    const float da = (ka1 - wKa) / float(n), db = (kb1 - wKb) / float(n);
    const double dd = (d1 - wD) / n;
    const bool mono = pick(p[2], 2) == 1;
    const float hz = 40 + 360 * u01(p[3]);
    if (hz != wHz) { wHp.highpass(hz, 0.7071, sr); wHz = hz; }
    for (int i = 0; i < n; ++i) {
        const float m = 0.5f * (L[i] + R[i]), s = 0.5f * (L[i] - R[i]);
        wMid.push(m);
        const float g = float(i + 1), ka = da != 0 ? wKa + da * g : ka1, kb = db != 0 ? wKb + db * g : kb1;
        const float m2 = m * ka, s2 = s + kb * wHp.run(wMid.tap(dd != 0 ? wD + dd * (i + 1) : d1), 0);
        const float yl = mono ? m2 : m2 + s2, yr = mono ? m2 : m2 - s2;
        wet += (wt - wet) * wk;
        L[i] += (yl - L[i]) * wet;
        R[i] += (yr - R[i]) * wet;
    }
    wKa = ka1; wKb = kb1; wD = d1;
}

// ============================================================================ SPONSOR DUCK
// EVERY (1, 2, 4 or 8 bars), the last LENGTH of it (a beat, two, a bar) ducked by DEPTH (0..30 dB), in and out over
// FADE (5..200 ms): the station waiting for a word from its sponsor. Only while the song plays.
void Doomed::sponsor(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    static const double EVERY[4] = { 16, 32, 64, 128 }, LEN[3] = { 4, 8, 16 };
    const double every = EVERY[pick(p[0], 4)], len = std::min(every, LEN[pick(p[2], 3)]);
    const float down = s88m::pow(10.f, -30 * u01(p[1]) / 20), fk = coefMs(5 + 195 * u01(p[3]), sr);
    for (int i = 0; i < n; ++i) {
        const double pos = c.pos16 + c.inc16 * i;
        const bool duck = c.running && pos >= 0 && std::fmod(pos, every) >= every - len;
        dkG += ((duck ? down : 1.f) - dkG) * fk;
        wet += (wt - wet) * wk;
        L[i] += (L[i] * dkG - L[i]) * wet;
        R[i] += (R[i] * dkG - R[i]) * wet;
    }
}

// ============================================================================ LAUGH TRACK
// CROWD laughers (1..16), each a run of "ha"s: a pulse train at its own pitch (170..400 Hz, each "ha" falling) and a
// breath at each one's start, through two formants of an open A, four to nine of them at 4.5 to 6.5 a second, fading.
// ON: EVERY BAR or every 4 BARS on the downbeat, each by CHANCE (while the song plays), or the DROPS: the track loud
// (-20 dB) after three quarters of a second under -40 dB. LEVEL their loudness. Added to the track.
void Doomed::spawn(int count, uint32_t seed) {
    for (int j = 0; j < LAUGHERS; ++j) {
        Laugher& l = crowd[j];
        l.on = j < count;
        if (!l.on) continue;
        const uint32_t h = hash32(seed, uint32_t(t), uint32_t(j), 0x1A06u);
        auto rnd = [&](uint32_t k) { return double(hash01(hash32(h, k))); };
        l.at = double(t) + rnd(1) * 0.4 * sr;
        l.f0 = 170 + 230 * rnd(2);
        l.rate = 4.5 + 2 * rnd(3);
        l.syl = 4 + int(hash32(h, 4) % 6);
        l.amp = float(0.6 + 0.4 * rnd(5));
        l.pan = float(0.15 + 0.7 * rnd(6));
        l.ph = 0;
        l.rs = h | 1;
        l.f1.set(700 + 200 * rnd(7), 4, sr);
        l.f2.set(1150 + 250 * rnd(8), 5, sr);
        l.f1.reset();
        l.f2.reset();
    }
}

void Doomed::laugh(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    const int on = pick(p[0], 3), count = 1 + int(std::lround(15 * u01(p[1])));
    const float chance = u01(p[2]), level = 0.9f * u01(p[3]) / std::sqrt(float(count));
    const float ea = coefMs(2, sr), er = coefMs(30, sr);
    for (int i = 0; i < n; ++i) {
        if (on < 2) {
            if (c.running) {
                const double pos = c.pos16 + c.inc16 * i, len = on == 0 ? 16 : 64;
                const long bar = long(std::floor(pos / len + 1e-9));
                if (bar != lastBar) {
                    lastBar = bar;
                    if (pos >= 0 && hash01(hash32(c.seed, uint32_t(bar), 0x1A07u)) < chance) spawn(count, c.seed);
                }
            } else lastBar = -1;
        } else {
            const float x = std::max(std::fabs(L[i]), std::fabs(R[i]));
            lEnv += (x - lEnv) * (x > lEnv ? ea : er);
            if (lEnv < 0.01f) quietS += 1 / sr;
            else if (lEnv > 0.1f) {
                if (quietS > 0.75 && hash01(hash32(c.seed, uint32_t(t >> 12), 0x1A08u)) < chance) spawn(count, c.seed);
                quietS = 0;
            }
        }
        float yl = 0, yr = 0;
        for (Laugher& l : crowd) {
            if (!l.on || double(t) < l.at) continue;
            const double s = (double(t) - l.at) / sr * l.rate;
            const int k = int(s);
            if (k >= l.syl) { l.on = false; continue; }
            const float f = float(s - k);
            const float env = f < 0.55f ? s88m::pow(s88m::sin(float(PI) * f / 0.55f), 2.f) : 0.f;
            const double hz = l.f0 * (1 + 0.12 * (1 - f)) * (1 - 0.015 * k);
            l.ph += hz / sr;
            if (l.ph >= 1) l.ph -= 1;
            const float src = (l.ph < 0.12 ? 1.f : 0.f) - 0.12f, asp = f < 0.15f ? 1 - f / 0.15f : 0.15f;
            const float v = src * (1 - asp) * 1.5f + lcg(l.rs) * asp * 0.5f;
            float b1 = 0, b2 = 0;
            l.f1.run(v, 0, &b1);
            l.f2.run(v, 0, &b2);
            const float y = (b1 + 0.6f * b2) * env * (1 - 0.6f * float(k) / float(l.syl)) * l.amp * level;
            yl += y * (1 - l.pan);
            yr += y * l.pan;
        }
        wet += (wt - wet) * wk;
        L[i] += yl * wet;
        R[i] += yr * wet;
        ++t;
    }
}

// ============================================================================ VHS
// The track through a video cassette's linear audio track: read 7 ms late from the ring, the delay wandering with
// TRACKING (a 0.35 Hz sway, a slow random walk, a 6.5 Hz flutter: up to about 5 ms); the head switching 29.97 times a
// second, a tick each (TICKS); DROPOUTS (up to one every two seconds, 30..150 ms each: the sound down 24 dB, noise in
// its place); TONE the bandwidth (5..14 kHz), and a little hiss.
void Doomed::vhs(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    (void)c;
    std::vector<int16_t>* r = ring;
    const size_t N = r[0].size();
    const float tr = u01(p[0]), tk = u01(p[1]), dr = u01(p[2]), tone = u01(p[3]);
    const float hz = 5000 + 9000 * tone;
    if (hz != vHz) { vLp.lowpass(hz, 0.6, sr); vHz = hz; }
    if (vTr < 0) vTr = tr;
    const float dTr = (tr - vTr) / float(n);
    const double tickEvery = sr / 29.97;
    const float tickK = float(s88m::exp(-1 / (0.0004 * sr))), dk = coefMs(3, sr), walk = float(1 / (0.2 * sr));
    for (int i = 0; i < n; ++i) {
        r[0][rW] = toRing(L[i]);
        r[1][rW] = toRing(R[i]);
        vPh += 0.35 / sr; if (vPh >= 1) vPh -= 1;
        vFl += 6.5 / sr; if (vFl >= 1) vFl -= 1;
        if (t % uint64_t(sr * 0.25) == 0) vWanderTo = lcg(vRs);
        vWander += (vWanderTo - vWander) * walk;
        const double ms = 7 + (vTr + dTr * float(i + 1)) * (3 * s88m::sin(2 * PI * vPh) + 2 * vWander + 0.25 * s88m::sin(2 * PI * vFl));
        if ((vTick += 1) >= tickEvery) { vTick -= tickEvery; vTickEnv = 1; vSign = -vSign; }
        const float tick = vSign * vTickEnv * 0.06f * tk;
        vTickEnv *= tickK;
        if (vDropLeft > 0) vDropLeft -= 1;
        else if (dr > 0 && (lcg(vRs) + 1) * 0.5f < dr * 0.5f / float(sr)) vDropLeft = (0.03 + 0.06 * (lcg(vRs) + 1)) * sr;
        vDrop += ((vDropLeft > 0 ? 0.06f : 1.f) - vDrop) * dk;
        float y[2];
        const RingAt ra(r[0].size(), double(rW) - ms * sr / 1000);
        for (int ch = 0; ch < 2; ++ch) {
            const float x = vLp.run(ra.line(r[ch]), ch);
            y[ch] = x * vDrop + tick + lcg(vRs) * (0.0015f * (0.5f + tone) + 0.03f * (1 - vDrop));
        }
        wet += (wt - wet) * wk;
        L[i] += (y[0] - L[i]) * wet;
        R[i] += (y[1] - R[i]) * wet;
        if (++rW == N) rW = 0;
        ++t;
    }
    vTr = tr;
}

// ============================================================================ SHOEBOX
// After each note (the track's level jumping over its slow average) the hall is brought up to a level that rises over
// SWELL (0.2..3 s, a smooth step) to RISE (0..+12 dB) over the note's own, then falls as slowly: a gain on the hall
// (never under 1, never over +40 dB) of that level over the hall's own. The hall is a cathedral's (Insert.cpp hosts it);
// the shoebox is what it is heard in.
void Doomed::swell(const float* p, const float* xl, const float* xr, float* yl, float* yr, int n) {
    const double secs = 0.2 + 2.8 * u01(p[1]);
    const float rise = s88m::pow(10.f, 12 * u01(p[2]) / 20);
    const float fa = coefMs(2, sr), fr = coefMs(60, sr), sk = coefMs(400, sr), wk30 = coefMs(30, sr), gk = coefMs(20, sr);
    for (int i = 0; i < n; ++i) {
        // (powers, not peaks: the swell follows the note's level, whatever its crest, a voice's or a chord's)
        const float x = 0.5f * (xl[i] * xl[i] + xr[i] * xr[i]);
        sFast += (x - sFast) * (x > sFast ? fa : fr);
        sSlow += (x - sSlow) * sk;
        if (sArmed && sFast > 6.25f * sSlow + 1e-8f) { swT = 0; sArmed = false; sNote = 0; }
        else if (sFast < 1.44f * sSlow) sArmed = true;
        if (swT < 0.15) sNote = std::max(sNote, sFast); // (the note's level: its first 150 ms)
        swT += 1 / sr;
        const float w = 0.5f * (yl[i] * yl[i] + yr[i] * yr[i]);
        sWet += (w - sWet) * wk30;
        const double u = swT / secs;
        const float shape = float(u < 1 ? u * u * (3 - 2 * u) : s88m::exp(-(u - 1) * 1.5));
        const float want = std::clamp(std::sqrt(sNote / (sWet + 1e-12f)) * rise * shape, 1.f, 100.f);
        swG += (want - swG) * gk;
        yl[i] *= swG;
        yr[i] *= swG;
    }
}

} // namespace s88
