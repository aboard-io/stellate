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
    vHz = -1;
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
    switch (type) {
    case INS_SPONSOR: sponsor(p, L, R, n, c, wt, wet); break;
    case INS_LAUGH: laugh(p, L, R, n, c, wt, wet); break;
    default: return;
    }
}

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
