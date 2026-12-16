// SUNG (docs/VOICE.md section 2): a singer as harmonics read off a measured spectral envelope, plus breath noise pulsed
// with the glottis. The envelope is VocalSet's singers averaged within each voice type, a smooth function of the vowel,
// the pitch and the effort (pp, mid, ff, and the breathy and belt styles), in SungData.h. Each harmonic sits at k f0 and
// takes the envelope's level at its own moving frequency, so through a vibrato each rises and falls as it sweeps the
// formants, as a singer's do. Between table entries the envelopes are blended with their formants aligned (each entry's
// frequency axis warped so its F1..F4 land on the blend's), so a vowel morph moves the formants rather than
// cross-fading two voices. Real-time safe: fixed arrays, no allocation, deterministic (s88m maths and a seeded noise).
#pragma once
#include "Maths.h"
#include "SungCons.h"
#include "SungData.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {

struct SungCtl {
    int type = 1;         // the table's voice type: 0 BASS .. 3 SOPRANO
    float vowel = 2;      // along the arc: 0 IY, 1 EH, 2 AA, 3 AO, 4 UW
    float note = 57;      // the sung note (MIDI, without the vibrato): the pitch the envelope is for
    float effort = 1;     // 0 pp, 1 mid, 2 ff
    float breathy = 0;    // 0..1 toward the breathy singing
    float belt = 0;       // 0..1 toward the belt
    float fScale = 1;     // the tract against the type's own (TRACT LENGTH, SIZE, a choir's singers apart): formants x
    // a consonant (docs/VOICE.md 4.5): how far the tract is closed for it (0 a vowel .. 1), the murmur's kind (1 a nasal
    // or a voiced obstruent's voice bar, 0 a liquid), the rules' formants for it (Hz, the singer's tract), and its
    // frication (0..1) with the share of an S's noise and of an SH's (the rest the weak ones')
    float cons = 0, nasal = 0, cf[4] = { 500, 1500, 2500, 3500 };
    float fric = 0, fricS = 0, fricSh = 0;
    float fDev[3] = { 0, 0, 0 }; // a choir's singer: F1..F3 apart from the type's (a share, each its own)
};

struct SungVoice {
    static constexpr int K = 96;  // harmonics at most (10 kHz at 104 Hz)
    static constexpr int NBS = 10; // noise bands (the table's 20 in pairs)
    static constexpr int HOP = 64; // samples between the harmonics' level updates
    // the harmonics: phasors e^(i k Phi), their rotation a sample, their complex amplitude and its ramp
    float zr[K] = {}, zi[K] = {}, rr[K] = {}, ri[K] = {}, ar[K] = {}, ai[K] = {}, dr[K] = {}, di[K] = {};
    float tr[K] = {}, ti[K] = {}; // (the targets)
    int nk = 0, hop = 0;
    double phi = 0, w = 0; // Phi (radians, wrapped) and its step
    float env[sung::NE] = {}; // the envelope now (dB density) and the noise per band (power re the harmonics)
    float nP[NBS] = {}, nM[NBS] = {}, nCr[NBS] = {}, nCi[NBS] = {};
    float nB[NBS] = {}, nCb[NBS] = {}, nCc[NBS] = {}, nX1[NBS] = {}, nX2[NBS] = {}, nY1[NBS] = {}, nY2[NBS] = {}, nG[NBS] = {}, nCal[NBS] = {};
    float phr[sung::NK] = {}, phi_[sung::NK] = {}; // the harmonics' phases (cos, sin) against k times the first's
    float level = 1, normK = 1, fScale = 1;
    bool envDirty = true;
    double sr = 48000;
    uint32_t rng = 1;
    uint32_t nRng[NBS] = {};
    bool primed = false;

    void prepare(double rate, uint32_t seed) {
        *this = SungVoice();
        sr = rate;
        rng = seed * 2654435761u + 12345u;
        for (int b = 0; b < NBS; ++b) nRng[b] = rng + uint32_t(b) * 0x9E3779B9u;
        for (int b = 0; b < NBS; ++b) {
            const float lo = sung::BAND_LO[2 * b], hi = sung::BAND_HI[2 * b + 1];
            const float fc = std::sqrt(lo * hi), bw = (hi - lo);
            const double r = s88m::exp(-3.14159265358979 * double(bw) / sr);
            nCb[b] = float(2 * r * s88m::cos(2 * 3.14159265358979 * double(fc) / sr));
            nCc[b] = float(-r * r);
            nG[b] = float((1 - r * r) / 2);
            // (white noise of variance 1/3 through a two-pole band-pass of unity peak: power 1/3 x pi B / sr)
            nCal[b] = float(3.0 * sr / (3.14159265358979 * double(bw)));
        }
    }

    // ERB number by a table (every 10 Hz to 12 kHz, read linearly): the envelope reads it thousands of times a second
    static const float* erbTable() {
        static const auto T = [] { static float t[1202]; for (int i = 0; i < 1202; ++i) t[i] = 21.4f * s88m::log10(1 + 0.00437f * float(i) * 10); return t; }();
        return T;
    }
    static float erbOf(float f) {
        const float u = std::clamp(f * 0.1f, 0.f, 1200.f);
        const int i = int(u);
        const float* T = erbTable();
        return T[i] + (T[i + 1] - T[i]) * (u - float(i));
    }
    static float hzOfErb(float e) { return (s88m::pow(10.f, e / 21.4f) - 1) / 0.00437f; }

    // the envelope for these controls: the table's entries around them, each warped to the blend's formants
    SungCtl last;
    bool haveLast = false;
    void envelope(const SungCtl& c) {
        using namespace sung;
        // (only when the controls have moved: a held note's envelope is made once)
        if (haveLast && c.type == last.type && std::fabs(c.vowel - last.vowel) < 0.003f && std::fabs(c.note - last.note) < 0.04f && std::fabs(c.effort - last.effort) < 0.006f
            && std::fabs(c.breathy - last.breathy) < 0.005f && std::fabs(c.belt - last.belt) < 0.005f && std::fabs(c.fScale - last.fScale) < 0.001f
            && std::fabs(c.cons - last.cons) < 0.01f && std::fabs(c.nasal - last.nasal) < 0.02f && std::fabs(c.cf[0] - last.cf[0]) < 8 && std::fabs(c.cf[1] - last.cf[1]) < 15
            && std::fabs(c.cf[2] - last.cf[2]) < 25 && std::fabs(c.fric - last.fric) < 0.01f && std::fabs(c.fricS - last.fricS) < 0.02f && std::fabs(c.fricSh - last.fricSh) < 0.02f
            && c.fDev[0] == last.fDev[0] && c.fDev[1] == last.fDev[1] && c.fDev[2] == last.fDev[2]) return;
        last = c;
        haveLast = true;
        envDirty = true;
        const int t = std::clamp(c.type, 0, NT - 1);
        fScale = std::clamp(c.fScale, 0.6f, 1.6f);
        // the corners: two vowels, two pitch nodes, and the slices (pp / mid / ff, then toward breathy, toward belt)
        const float vy = std::clamp(c.vowel, 0.f, float(NV - 1));
        const int v0 = std::min(NV - 2, int(vy));
        const float wv = vy - float(v0);
        const float pu = std::clamp((c.note - NODE0[t]) / NODE_STEP, 0.f, float(NP - 1));
        const int p0 = std::min(NP - 2, int(pu));
        const float wpn = pu - float(p0);
        const float eu = std::clamp(c.effort, 0.f, 2.f);
        const int e0 = std::min(1, int(eu));
        const float we = eu - float(e0);
        const float br = std::clamp(c.breathy, 0.f, 1.f), bl = std::clamp(c.belt, 0.f, 1.f) * (1 - br);
        struct Corner { int v, p, s; float w; };
        Corner cn[24];
        int n = 0;
        const float sw[4] = { (1 - we) * (1 - br - bl), we * (1 - br - bl), br, bl };
        const int ss[4] = { e0, e0 + 1, 3, 4 };
        for (int a = 0; a < 2; ++a)
            for (int b = 0; b < 2; ++b)
                for (int q = 0; q < 4; ++q) {
                    const float wgt = (a ? wv : 1 - wv) * (b ? wpn : 1 - wpn) * sw[q];
                    if (wgt > 1e-4f) cn[n++] = { v0 + a, p0 + b, ss[q], wgt };
                }
        float tot = 0;
        for (int i = 0; i < n; ++i) tot += cn[i].w;
        float T[4] = {};
        for (int i = 0; i < n; ++i) { cn[i].w /= tot; for (int f = 0; f < 4; ++f) T[f] += cn[i].w * float(FORM(t, cn[i].v, cn[i].p, cn[i].s)[f]); }
        // a consonant: the formants go toward the rules' for it, as far as the tract is closed (the transitions, the
        // loci, are the rules'; the voice that sings through them is this one)
        const float cw = std::clamp(c.cons, 0.f, 1.f);
        if (c.fDev[0] != 0 || c.fDev[1] != 0 || c.fDev[2] != 0) {
            for (int f = 0; f < 3; ++f) T[f] *= 1 + c.fDev[f];
            for (int f = 1; f < 4; ++f) T[f] = std::max(T[f], T[f - 1] + 150);
        }
        if (cw > 0) {
            for (int f = 0; f < 4; ++f) T[f] += cw * (c.cf[f] / fScale - T[f]);
            for (int f = 1; f < 4; ++f) T[f] = std::max(T[f], T[f - 1] + 150); // (in order, apart)
        }
        // the envelope on its grid: each corner read at the warped frequency (piecewise linear through the formants)
        const float step = (ERB_HI - ERB_LO) / float(NE - 1);
        for (int g = 0; g < NE; ++g) {
            const float f = hzOfErb(ERB_LO + step * float(g));
            float e = 0;
            for (int i = 0; i < n; ++i) {
                const int16_t* F = FORM(t, cn[i].v, cn[i].p, cn[i].s);
                float fw;
                if (f <= T[0]) fw = f * float(F[0]) / std::max(1.f, T[0]);
                else if (f >= T[3]) fw = float(F[3]) + (f - T[3]) * (10000 - float(F[3])) / std::max(1.f, 10000 - T[3]);
                else { int j = 0; while (j < 2 && f > T[j + 1]) ++j; fw = float(F[j]) + (f - T[j]) * float(F[j + 1] - F[j]) / std::max(1.f, T[j + 1] - T[j]); }
                const float u = std::clamp((erbOf(fw) - ERB_LO) / step, 0.f, float(NE - 1) - 1e-3f);
                const int gi = int(u);
                const float q = u - float(gi);
                const int8_t* E = ENV(t, cn[i].v, cn[i].p, cn[i].s);
                e += cn[i].w * 0.5f * (float(E[gi]) + float(E[gi + 1] - E[gi]) * q);
            }
            env[g] = e;
        }
        // the noise per band and its pulsing; the level; the phases (the nearer vowel's, blended)
        for (int b = 0; b < NBS; ++b) {
            float p = 0;
            for (int i = 0; i < n; ++i) {
                const int8_t* N = NOISE(t, cn[i].v, cn[i].p, cn[i].s);
                p += cn[i].w * (s88m::pow(10.f, float(N[2 * b]) / 20) + s88m::pow(10.f, float(N[2 * b + 1]) / 20));
            }
            nP[b] = p;
            float m = 0, cr = 0, ci = 0;
            for (int q = 0; q < 4; ++q) {
                if (sw[q] <= 0) continue;
                const int s = ss[q];
                for (int h = 0; h < 2; ++h) {
                    const float d = float(MOD(t, s)[2 * b + h]) / 100, ph = float(MODPH(t, s)[2 * b + h]) * 3.14159265f / 127;
                    m += sw[q] * 0.25f * d; // (the power's depth, halved: the amplitude's)
                    cr += sw[q] * s88m::cos(ph); ci += sw[q] * s88m::sin(ph);
                }
            }
            const float mag = std::sqrt(cr * cr + ci * ci);
            nM[b] = std::min(1.f, m);
            nCr[b] = mag > 0 ? cr / mag : 1; nCi[b] = mag > 0 ? ci / mag : 0;
        }
        float lv = 0;
        for (int i = 0; i < n; ++i) lv += cn[i].w * LEVEL(t, cn[i].p, cn[i].s);
        level = s88m::pow(10.f, lv / 20);
        for (int k = 0; k < NK; ++k) {
            const float a0 = float(PHASE(t, v0)[k]) * 3.14159265f / 127, a1 = float(PHASE(t, v0 + 1)[k]) * 3.14159265f / 127;
            const float cr = (1 - wv) * s88m::cos(a0) + wv * s88m::cos(a1), ci = (1 - wv) * s88m::sin(a0) + wv * s88m::sin(a1);
            const float mag = std::sqrt(cr * cr + ci * ci);
            phr[k] = mag > 1e-3f ? cr / mag : 1; phi_[k] = mag > 1e-3f ? ci / mag : 0;
        }
        // the harmonics' power at the note's own pitch summed to one: the level is the table's, not the harmonics' count
        const float fc = 440 * s88m::exp2((c.note - 69) / 12);
        float P = 0;
        for (int k = 1; k <= K; ++k) { const float f = fc * float(k); if (f > 10000 || f > 0.45f * float(sr)) break; P += s88m::pow(10.f, (envAt(f) + 10 * s88m::log10(fc / 100)) / 10); }
        normK = P > 0 ? 1 / P : 1;
        // the murmur, after the level is set: a nasal's (or a voice bar's) or a liquid's spectrum against its vowel's,
        // measured, with its drop in level in it
        if (cw > 0) {
            const float nz = std::clamp(c.nasal, 0.f, 1.f);
            const int8_t *M0 = MURMUR(t, 0), *M1 = MURMUR(t, 1);
            // (its shape only: the strongest point at the vowel's level, the drop the rules' voicing gives)
            int8_t t0 = -127, t1 = -127;
            for (int g = 0; g < NE; ++g) { t0 = std::max(t0, M0[g]); t1 = std::max(t1, M1[g]); }
            for (int g = 0; g < NE; ++g) env[g] += cw * 0.5f * (nz * float(M0[g] - t0) + (1 - nz) * float(M1[g] - t1));
        }
        // the frication: an S's, an SH's and the weak ones' noise per band, against the vowel's level, mixed in power
        fricA = std::clamp(c.fric, 0.f, 1.f);
        const float wS = std::clamp(c.fricS, 0.f, 1.f), wSh = std::clamp(c.fricSh, 0.f, 1.f - wS), wW = 1 - wS - wSh;
        for (int b = 0; b < NBS; ++b) {
            float p = 0;
            for (int h = 0; h < 2; ++h) p += wS * s88m::pow(10.f, float(FRIC(t, 0)[2 * b + h]) / 20) + wSh * s88m::pow(10.f, float(FRIC(t, 1)[2 * b + h]) / 20) + wW * s88m::pow(10.f, float(FRIC(t, 2)[2 * b + h]) / 20);
            fP[b] = p;
        }
    }
    float fricA = 0, fricOut = 0, nBoost = 1; // (nBoost: the breath raised, as at an onset)
    float fP[NBS] = {}, fGain[NBS] = {};
    float envAt(float f) const { // dB at f Hz (the tract scaled)
        const float u = std::clamp((erbOf(f / fScale) - sung::ERB_LO) / ((sung::ERB_HI - sung::ERB_LO) / float(sung::NE - 1)), 0.f, float(sung::NE - 1) - 1e-3f);
        const int g = int(u);
        return env[g] + (env[g + 1] - env[g]) * (u - float(g));
    }

    // the harmonics' targets at the pitch sung now (every HOP samples): each at the envelope's level at its frequency
    void aim(float hz, bool snap) {
        const float top = std::min(10000.f, 0.45f * float(sr));
        int k = 0;
        const float dens = 10 * s88m::log10(std::max(20.f, hz) / 100);
        for (; k < K; ++k) {
            const float f = hz * float(k + 1);
            if (f > top) break;
            const float a = std::sqrt(2 * normK * s88m::exp2((envAt(f) + dens) * 0.33219281f)) * (f > 0.8f * top ? (top - f) / (0.2f * top) : 1.f);
            const int q = std::min(k, sung::NK - 1);
            tr[k] = a * phr[q]; ti[k] = a * phi_[q];
        }
        for (int j = k; j < nk; ++j) tr[j] = ti[j] = 0; // (harmonics gone over the top fade out)
        const int n = std::max(k, nk);
        for (int j = 0; j < n; ++j) {
            if (snap) { ar[j] = tr[j]; ai[j] = ti[j]; dr[j] = di[j] = 0; }
            else { dr[j] = (tr[j] - ar[j]) / HOP; di[j] = (ti[j] - ai[j]) / HOP; }
        }
        nk = n;
        if (k < nk && !snap) { /* (faded over this hop, then dropped) */ }
        newK = k;
    }
    int newK = 0;

    // a new period (or a new pitch): the phasors re-made from Phi exactly and their rotation for this f0
    void tune(float hz) {
        w = 2 * 3.14159265358979 * double(hz) / sr;
        const float c1 = float(s88m::cos(phi)), s1 = float(s88m::sin(phi)), cw = float(s88m::cos(w)), sw = float(s88m::sin(w));
        float zr0 = c1, zi0 = s1, rr0 = cw, ri0 = sw;
        for (int k = 0; k < nk; ++k) {
            zr[k] = zr0; zi[k] = zi0; rr[k] = rr0; ri[k] = ri0;
            const float a = zr0 * c1 - zi0 * s1, b = zr0 * s1 + zi0 * c1; zr0 = a; zi0 = b;
            const float c = rr0 * cw - ri0 * sw, d = rr0 * sw + ri0 * cw; rr0 = c; ri0 = d;
        }
    }

    // one sample: the harmonics (amp: the period's shimmer) and the pulsed noise
    float tick(float hz, bool newPeriod, float amp) {
        if (!primed) { aim(hz, true); tune(hz); hop = HOP; primed = true; }
        if (hop <= 0) {
            aim(hz, false);
            if (nk > newK && hop <= 0) {} // (the ones over the top ramp to 0 this hop)
            hop = HOP;
        }
        if (newPeriod) tune(hz);
        --hop;
        const float c1 = zr[0], s1 = zi[0];
        // (four partial sums, in a fixed order: the loop vectorises and the result is the same everywhere)
        float y4[4] = { 0, 0, 0, 0 };
        const int n4 = (nk + 3) & ~3; // (the arrays are zero past nk up to a multiple of four: K is one)
        for (int k = 0; k < n4; k += 4)
            for (int j = 0; j < 4; ++j) y4[j] += ar[k + j] * zr[k + j] - ai[k + j] * zi[k + j];
        const float y = (y4[0] + y4[1]) + (y4[2] + y4[3]);
        for (int k = 0; k < nk; ++k) { ar[k] += dr[k]; ai[k] += di[k]; }
        for (int k = 0; k < nk; ++k) { const float a = zr[k] * rr[k] - zi[k] * ri[k], b = zr[k] * ri[k] + zi[k] * rr[k]; zr[k] = a; zi[k] = b; }
        phi += w;
        if (phi > 2 * 3.14159265358979) phi -= 2 * 3.14159265358979;
        if (hop == 0 && nk > newK) nk = newK; // (the faded ones dropped)
        // the noise: each band at its power against the harmonics', its level pulsed at f0 (the first harmonic's phase)
        // (each band its own noise: one noise through neighbouring band-passes sums coherently where they overlap and
        // partly cancels there, 5..7 dB of the breath lost)
        float nz = 0, fz = 0;
        for (int b = 0; b < NBS; ++b) {
            nRng[b] = nRng[b] * 1664525u + 1013904223u;
            const float wn = float(int32_t(nRng[b])) / 2147483648.f;
            const float yb = nG[b] * (wn - nX2[b]) + nCb[b] * nY1[b] + nCc[b] * nY2[b];
            nX2[b] = nX1[b]; nX1[b] = wn; nY2[b] = nY1[b]; nY1[b] = yb;
            const float pulse = 1 + nM[b] * (c1 * nCr[b] + s1 * nCi[b]);
            nz += yb * nGain[b] * std::max(0.f, pulse);
            fz += yb * fGain[b];
        }
        fricOut = fz * level;
        return (y * amp + nz * nBoost) * level;
    }
    float nGain[NBS] = {};
    void noiseGains() { if (!envDirty) return; envDirty = false; for (int b = 0; b < NBS; ++b) { nGain[b] = std::sqrt(nP[b] * nCal[b]); fGain[b] = std::sqrt(fP[b] * nCal[b]) * fricA; } }
};

} // namespace s88
