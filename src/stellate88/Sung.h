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
    float air = 1;        // the noise's power times this (BREATH over its middle: airier than the breathy singers)
    float belt = 0;       // 0..1 toward the belt
    float fScale = 1;     // the tract against the type's own (TRACT LENGTH, SIZE, a choir's singers apart): formants x
    // a consonant (docs/VOICE.md 4.5): how far the tract is closed for it (0 a vowel .. 1), the murmur's kind (1 a nasal
    // or a voiced obstruent's voice bar, 0 a liquid), the rules' formants for it (Hz, the singer's tract), and its
    // frication (0..1) with the share of an S's noise and of an SH's (the rest the weak ones')
    float cons = 0, nasal = 0, cf[4] = { 500, 1500, 2500, 3500 };
    float fric = 0, fricS = 0, fricSh = 0;
    // speech (docs/VOICE.md 6): 0 sung .. 1 spoken. Spoken, the envelope is the rules' tract (their five formants and
    // bandwidths, KLATT's cascade, the nasal's pole and zero) over the source's slope, not the singers' table
    // (tilt: the source's slope, dB an octave: -3 and -6 were heard alike, -9 worse, docs/VOICE.md 6.3)
    float speech = 0, sf5 = 3850, sbw[5] = { 70, 100, 150, 250, 200 }, tilt = -6;
    float nzf = 0, nzb = 140; // place-specific nasal antiformant (M ~1000, N ~1700, NG ~2800 Hz)
    float fDev[3] = { 0, 0, 0 }; // a choir's singer: F1..F3 apart from the type's (a share, each its own)
};

// the envelope's sharpening by type (bass, tenor, alto, soprano) against its own smoothing (a triangle SHARP_W grid
// steps either side, 1.6 ERB), toward the singers' swing through a vibrato (docs/VOICE.md 5.2, build/s88voicefit eval;
// FIT_SHARP and FIT_SHARPW try others). At 2 a harmonic swings 3.8..5.0 dB per 100 cents (2.9..3.9 unsharpened, the
// singers' 5.2..6.1) for 0.1..0.4 dB of distance to the held-out singers. Sharpened to the singers' swing, 5..7, it cost
// 2..3 dB: the rest of their swing is not the envelope's slope
inline float SHARP[4] = { 2.f, 2.f, 2.f, 2.f };
inline int SHARP_W = 3;
// the breathy bass against the singers' breathy straight scales on AH (docs/VOICE.md 6.1, s88voicefit bands with
// BANDS_BREATHY): its noise 4..5 dB over theirs at 1.4..2.1 kHz, 2 over at 3 kHz, its harmonics 4..8 dB under from
// 0.7 to 6.4 kHz. Measured, put back into the bass's breathy slice: the noise per band (dB, more than the excess: the
// bands' filters overlap), the harmonics' lift (dB at 1 kHz and over, half at 750 Hz, none at 500 Hz or above 7 kHz)
constexpr float BREATHY_BASS_NOISE[sung::NB] = { 0, 0, 0, 0, 0, 0, 0, 0, 0, -4, -4, -4, -1, -3, -2, -2, -2, -2, -2, -2 }; // (dB)
constexpr float BREATHY_BASS_LIFT = 3.5f;
struct SungVoice {
    static constexpr int K = 96;  // harmonics at most (10 kHz at 104 Hz)
    static constexpr int NBS = sung::NB; // noise bands, the table's 20, each its own (docs/VOICE.md 5.1)
    static constexpr int HOP = 64; // samples between the harmonics' level updates
    // the harmonics: phasors e^(i k Phi), their rotation a sample, their complex amplitude and its ramp
    float zr[K] = {}, zi[K] = {}, rr[K] = {}, ri[K] = {}, ar[K] = {}, ai[K] = {}, dr[K] = {}, di[K] = {};
    float tr[K] = {}, ti[K] = {}; // (the targets)
    int nk = 0, hop = 0;
    double phi = 0, w = 0; // Phi (radians, wrapped) and its step
    float env[sung::NE] = {}; // the envelope now (dB density) and the noise per band (power re the harmonics)
    float nP[NBS] = {}, nM[NBS] = {}, nCr[NBS] = {}, nCi[NBS] = {};
    float nB[NBS] = {}, nCb[NBS] = {}, nCc[NBS] = {}, nX1[NBS] = {}, nX2[NBS] = {}, nY1[NBS] = {}, nY2[NBS] = {}, nG[NBS] = {}, nCal[NBS] = {};
    float nU1[NBS] = {}, nU2[NBS] = {}, nZ1[NBS] = {}, nZ2[NBS] = {}; // (each band's second stage)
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
            const float lo = sung::BAND_LO[b], hi = sung::BAND_HI[b];
            // (two resonators in a row, each 1.55 times as wide: the band as wide, its skirts falling twice as fast. With
            // one, half a band's noise fell outside it, and the strong bands' spilled into the quiet ones: a bass's
            // breath read 3..6 dB high above 4 kHz)
            const float fc = std::sqrt(lo * hi), bw = (hi - lo) * 1.55f;
            const double r = s88m::exp(-3.14159265358979 * double(bw) / sr);
            nCb[b] = float(2 * r * s88m::cos(2 * 3.14159265358979 * double(fc) / sr));
            nCc[b] = float(-r * r);
            nG[b] = float((1 - r * r) / 2);
            // (white noise of variance 1/3 through two two-pole band-passes of unity peak: power 1/3 x pi B / 2 sr)
            nCal[b] = float(6.0 * sr / (3.14159265358979 * double(bw)));
        }
        burstShapes();
        (void) fixed(); // (made here, not in the first word sung)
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
    // what the envelope would work out again each time from the measured tables' own numbers, made once: it is made anew at
    // every control block of a word's vowels moving, for each singer, and was a choir's longest blocks
    struct Fixed {
        float gridHz[sung::NE], gridOct[sung::NE];  // the grid's frequencies, and their octaves over 100 Hz
        float bandHz[sung::NB], bandTilt[sung::NB]; // the noise bands' middles, and the aspiration's tilt there
        float ratio[512];                           // a level of -256..255 dB as an amplitude
        float turnC[256], turnS[256];               // a phase of -128..127 (127 is pi) as cos and sin
        Fixed() {
            const float step = (sung::ERB_HI - sung::ERB_LO) / float(sung::NE - 1);
            for (int g = 0; g < sung::NE; ++g) { gridHz[g] = hzOfErb(sung::ERB_LO + step * float(g)); gridOct[g] = s88m::log2(std::max(gridHz[g], 100.f) / 100); }
            for (int b = 0; b < sung::NB; ++b) { bandHz[b] = std::sqrt(sung::BAND_LO[b] * sung::BAND_HI[b]); bandTilt[b] = s88m::pow(bandHz[b] / 1000, 4.f / 3.0103f); }
            for (int i = 0; i < 512; ++i) ratio[i] = s88m::pow(10.f, float(i - 256) / 20);
            for (int i = 0; i < 256; ++i) { const float ph = float(i - 128) * 3.14159265f / 127; turnC[i] = s88m::cos(ph); turnS[i] = s88m::sin(ph); }
        }
        float amp(int db) const { return ratio[db + 256]; }
        float cos(int8_t ph) const { return turnC[int(ph) + 128]; }
        float sin(int8_t ph) const { return turnS[int(ph) + 128]; }
    };
    static const Fixed& fixed() { static const Fixed F; return F; }

    // the envelope for these controls: the table's entries around them, each warped to the blend's formants
    SungCtl last;
    bool haveLast = false;
    void envelope(const SungCtl& c) {
        using namespace sung;
        // (only when the controls have moved: a held note's envelope is made once)
        if (haveLast && c.type == last.type && std::fabs(c.vowel - last.vowel) < 0.003f && std::fabs(c.note - last.note) < 0.04f && std::fabs(c.effort - last.effort) < 0.006f
            && std::fabs(c.breathy - last.breathy) < 0.005f && std::fabs(c.belt - last.belt) < 0.005f && std::fabs(c.fScale - last.fScale) < 0.001f
            && std::fabs(c.cons - last.cons) < 0.01f && c.speech == last.speech && c.air == last.air && std::fabs(c.sbw[0] - last.sbw[0]) < 8 && std::fabs(c.sbw[1] - last.sbw[1]) < 15 && c.tilt == last.tilt && std::fabs(c.nasal - last.nasal) < 0.02f && std::fabs(c.nzf - last.nzf) < 25 && std::fabs(c.nzb - last.nzb) < 20 && std::fabs(c.cf[0] - last.cf[0]) < 8 && std::fabs(c.cf[1] - last.cf[1]) < 15
            && std::fabs(c.cf[2] - last.cf[2]) < 25 && std::fabs(c.fric - last.fric) < 0.01f && std::fabs(c.fricS - last.fricS) < 0.02f && std::fabs(c.fricSh - last.fricSh) < 0.02f
            && c.fDev[0] == last.fDev[0] && c.fDev[1] == last.fDev[1] && c.fDev[2] == last.fDev[2]) return;
        last = c;
        haveLast = true;
        envDirty = true;
        const Fixed& fx = fixed();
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
        struct GridPoint { int v, p, s; float w; };
        GridPoint cn[24];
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
        // (where each point lies among the blend's formants is the same for every corner: found once)
        int piece[NE];
        float along[NE], over[NE], hz[NE], part[NE];
        for (int g = 0; g < NE; ++g) {
            const float f = fx.gridHz[g];
            int j = 0;
            if (f <= T[0]) { along[g] = f; over[g] = std::max(1.f, T[0]); }
            else if (f >= T[3]) { j = 4; along[g] = f - T[3]; over[g] = std::max(1.f, 10000 - T[3]); }
            else { while (j < 2 && f > T[j + 1]) ++j; along[g] = f - T[j]; over[g] = std::max(1.f, T[j + 1] - T[j]); ++j; }
            piece[g] = j;
            env[g] = 0;
        }
        const float* erb = erbTable();
        for (int i = 0; i < n; ++i) {
            const int16_t* F = FORM(t, cn[i].v, cn[i].p, cn[i].s);
            const int8_t* E = ENV(t, cn[i].v, cn[i].p, cn[i].s);
            const float from[5] = { 0, float(F[0]), float(F[1]), float(F[2]), float(F[3]) };
            const float wide[5] = { float(F[0]), float(F[1] - F[0]), float(F[2] - F[1]), float(F[3] - F[2]), 10000 - float(F[3]) };
            for (int g = 0; g < NE; ++g) hz[g] = wide[piece[g]];
            for (int g = 0; g < NE; ++g) hz[g] = along[g] * hz[g] / over[g];
            for (int g = 0; g < NE; ++g) { // (erbOf)
                const float u = std::clamp((from[piece[g]] + hz[g]) * 0.1f, 0.f, 1200.f);
                const int k = int(u);
                part[g] = erb[k] + (erb[k + 1] - erb[k]) * (u - float(k));
            }
            for (int g = 0; g < NE; ++g) part[g] = std::clamp((part[g] - ERB_LO) / step, 0.f, float(NE - 1) - 1e-3f);
            const float half = cn[i].w * 0.5f;
            const bool lift = t == 0 && cn[i].s == 3;
            for (int g = 0; g < NE; ++g) {
                const int gi = int(part[g]);
                const float q = part[g] - float(gi), f = fx.gridHz[g];
                env[g] += half * (float(E[gi]) + float(E[gi + 1] - E[gi]) * q);
                if (lift) env[g] += cn[i].w * BREATHY_BASS_LIFT * std::clamp((f - 500) / 500, 0.f, 1.f) * std::clamp((7000 - f) / 1000, 0.f, 1.f);
            }
        }
        // the envelope sharpened (docs/VOICE.md 5.2): a harmonic swept by the vibrato rose and fell 1..2 dB less than
        // the singers'. SHARP times its difference from its own smoothing (a triangle SHARP_W steps either side) added
        {
            const float a = SHARP[t];
            if (a > 0) {
                float sm[NE];
                const int W = SHARP_W;
                for (int g = 0; g < NE; ++g) { float sw_ = 0, sv = 0; for (int d = -W; d <= W; ++d) { const float wt = float(W + 1 - std::abs(d)); sw_ += wt; sv += wt * env[std::clamp(g + d, 0, NE - 1)]; } sm[g] = sv / sw_; }
                for (int g = 0; g < NE; ++g) env[g] += a * (env[g] - sm[g]);
            }
        }
        // the noise per band and its pulsing; the level; the phases (the nearer vowel's, blended)
        for (int b = 0; b < NBS; ++b) {
            float p = 0;
            for (int i = 0; i < n; ++i) {
                const int8_t* N = NOISE(t, cn[i].v, cn[i].p, cn[i].s);
                p += cn[i].w * fx.amp(int(N[b]) + (t == 0 && cn[i].s == 3 ? 2 * int(BREATHY_BASS_NOISE[b]) : 0));
            }
            nP[b] = p * std::max(1.f, c.air);
            float m = 0, cr = 0, ci = 0;
            for (int q = 0; q < 4; ++q) {
                if (sw[q] <= 0) continue;
                const int s = ss[q];
                const float d = float(MOD(t, s)[b]) / 100;
                const int8_t ph = MODPH(t, s)[b];
                m += sw[q] * 0.5f * d; // (the power's depth, halved: the amplitude's)
                cr += sw[q] * fx.cos(ph); ci += sw[q] * fx.sin(ph);
            }
            const float mag = std::sqrt(cr * cr + ci * ci);
            nM[b] = std::min(1.f, m);
            nCr[b] = mag > 0 ? cr / mag : 1; nCi[b] = mag > 0 ? ci / mag : 0;
        }
        // (the breathy slice at the mid's level: BREATH changes the voice, not how loud it is. The singers sang their
        // breathy takes 6..12 dB under their mid ones, and BREATH's middle, a new singer's, lost 4..10 dB with it:
        // docs/VOICE.md 6.1)
        float lv = 0;
        for (int i = 0; i < n; ++i) lv += cn[i].w * LEVEL(t, cn[i].p, cn[i].s == 3 ? 1 : cn[i].s);
        level = s88m::pow(10.f, lv / 20);
        for (int k = 0; k < NK; ++k) {
            const int8_t a0 = PHASE(t, v0)[k], a1 = PHASE(t, v0 + 1)[k];
            const float cr = (1 - wv) * fx.cos(a0) + wv * fx.cos(a1), ci = (1 - wv) * fx.sin(a0) + wv * fx.sin(a1);
            const float mag = std::sqrt(cr * cr + ci * ci);
            phr[k] = mag > 1e-3f ? cr / mag : 1; phi_[k] = mag > 1e-3f ? ci / mag : 0;
        }
        // the harmonics' power at the note's own pitch summed to one: the level is the table's, not the harmonics' count
        const float fc = 440 * s88m::exp2((c.note - 69) / 12);
        float P = 0;
        const float dens = 10 * s88m::log10(fc / 100);
        for (int k = 1; k <= K; ++k) { const float f = fc * float(k); if (f > 10000 || f > 0.45f * float(sr)) break; P += s88m::pow(10.f, (envAt(f) + dens) / 10); }
        normK = P > 0 ? 1 / P : 1;
        // the murmur, after the level is set: a nasal's (or a voice bar's) or a liquid's spectrum against its vowel's,
        // measured, with its drop in level in it
        const float sp = std::clamp(c.speech, 0.f, 1.f);
        spMode = sp;
        if (sp > 0) {
            // spoken: the cascade's gain at each point (each resonator 1 at DC), the source's slope (dB an octave over
            // 100 Hz: the glottis's -12 and the lips' +6), its level the table's on a vowel and held through the
            // consonants (so a nasal or a closure keeps the drop the tract gives it), never over the vowel's (a voiced
            // fricative's low F1 put its first harmonics 11 dB over the vowel)
            float se[NE];
            const float F[5] = { c.cf[0] / fScale, c.cf[1] / fScale, c.cf[2] / fScale, c.cf[3] / fScale, c.sf5 / fScale };
            const float naz = std::clamp(c.nasal, 0.f, 1.f);
            // Place-specific nasal antiformant (M ~1000, N ~1700, NG ~2800 Hz), weighted in dB so transitions never sweep across F1
            const float nzfEff = (c.nzf > 300.f ? c.nzf : 1000.f) / fScale;
            const float nzbEff = std::max(80.f, c.nzb > 0.f ? c.nzb : 150.f) / fScale;
            // Harmonic-adaptive formant bandwidth floor for high pitches (prevents narrow formants vanishing between sparse harmonics)
            const float bwFloor = std::max(0.f, (fc - 180.f) * 0.34f) / fScale;
            auto res = [](float f, float Fj, float Bj) { const float r = f / Fj, x = 1 - r * r, y = f * Bj / (Fj * Fj); return 10 * s88m::log10(x * x + y * y); };
            for (int g = 0; g < NE; ++g) {
                const float f = fx.gridHz[g];
                float h = c.tilt * fx.gridOct[g];
                for (int j = 0; j < 5; ++j) {
                    const float bwBase = std::max(30.f, c.sbw[j] / fScale);
                    const float bwEff = bwFloor > 0.f ? std::sqrt(bwBase * bwBase + bwFloor * bwFloor) : bwBase;
                    h -= res(f, std::max(150.f, F[j]), bwEff);
                }
                if (naz > 0.005f) {
                    // Mild Klatt murmur tilt (270/450) + localized place-specific oral antiformant notch (no -40 dB rolloff on N/NG!)
                    h += naz * (-res(f, 270.f, 90.f) + res(f, 450.f, 100.f)
                                + res(f, std::max(400.f, nzfEff), nzbEff) - res(f, std::max(400.f, nzfEff), nzbEff * 3.5f));
                }
                se[g] = h;
            }
            float Pt = 0, Ps = 0;
            for (int k = 1; k <= K; ++k) {
                const float f = fc * float(k);
                if (f > 10000 || f > 0.45f * float(sr)) break;
                const float u = std::clamp((erbOf(f) - ERB_LO) / step, 0.f, float(NE - 1) - 1e-3f);
                const int gi = int(u);
                const float q = u - float(gi);
                Pt += s88m::pow(10.f, (env[gi] + (env[gi + 1] - env[gi]) * q) / 10);
                Ps += s88m::pow(10.f, (se[gi] + (se[gi + 1] - se[gi]) * q) / 10);
            }
            // (the harmonics are this frame's table power to one, normK: the vowel's offset carried over in that, and
            // the whole no more than one)
            const float lPt = 10 * s88m::log10(std::max(1e-20f, Pt)), lPs = 10 * s88m::log10(std::max(1e-20f, Ps));
            if (cw < 0.05f || !spHave) { spOff = lPt - lPs; spRef = lPt; spHave = true; }
            const float off = std::min(spOff + lPt - spRef, lPt - lPs);
            // (the breath's noise through the same tract: in an R, an L or a W the singers' noise, kept at the vowel's,
            // stood 15..25 dB over the references' above 2 kHz, where the tract passes almost nothing)
            for (int b = 0; b < NBS; ++b) {
                const float fb = fx.bandHz[b];
                const float u = std::clamp((erbOf(fb) - ERB_LO) / step, 0.f, float(NE - 1) - 1e-3f);
                const int gi = int(u);
                const float q = u - float(gi);
                const float d = (se[gi] + (se[gi + 1] - se[gi]) * q) + off - (env[gi] + (env[gi + 1] - env[gi]) * q);
                nP[b] *= s88m::pow(10.f, sp * std::clamp(d, -40.f, 20.f) / 10);
            }
            for (int g = 0; g < NE; ++g) env[g] += sp * (se[g] + off - env[g]);
            // High-pitch formant readability: subtle tract-filtered aspiration cue between sparse harmonics above 240 Hz
            spHiAsp = sp * std::clamp((fc - 240.f) / 280.f, 0.f, 1.f) * 0.20f * (1.f - 0.7f * cw);
        } else {
            spHiAsp = 0.f;
        }
        if (cw > 0 && sp < 1) {
            const float nz = std::clamp(c.nasal, 0.f, 1.f);
            const int8_t *M0 = MURMUR(t, 0), *M1 = MURMUR(t, 1);
            // (its shape only: the strongest point at the vowel's level, the drop the rules' voicing gives)
            int8_t t0 = -127, t1 = -127;
            for (int g = 0; g < NE; ++g) { t0 = std::max(t0, M0[g]); t1 = std::max(t1, M1[g]); }
            for (int g = 0; g < NE; ++g) env[g] += (1 - sp) * cw * 0.5f * (nz * float(M0[g] - t0) + (1 - nz) * float(M1[g] - t1));
        }
        // the frication: an S's, an SH's and the weak ones' noise per band, against the vowel's level, mixed in power
        fricA = std::clamp(c.fric, 0.f, 1.f);
        const float wS = std::clamp(c.fricS, 0.f, 1.f), wSh = std::clamp(c.fricSh, 0.f, 1.f - wS), wW = 1 - wS - wSh;
        for (int b = 0; b < NBS; ++b) {
            float p = 0;
            p += wS * fx.amp(FRIC(t, 0)[b]) + wSh * fx.amp(FRIC(t, 1)[b]) + wW * fx.amp(FRIC(t, 2)[b]);
            fP[b] = p;
        }
        // the aspiration (an H, a stop's aspiration, a whisper, the breath let out after a note): noise through the
        // tract as it is now, so the envelope's own shape, tilted up 4 dB an octave against the harmonics (the singers'
        // breath against their harmonics rises so: the bass's 20 dB under at 600 Hz, 5 under at 7.6 kHz), its power
        // in all against the harmonics' one
        {
            float tot_ = 0;
            for (int b = 0; b < NBS; ++b) {
                aP[b] = s88m::pow(10.f, envAt(fx.bandHz[b]) / 10) * (sung::BAND_HI[b] - sung::BAND_LO[b]) * fx.bandTilt[b];
                tot_ += aP[b];
            }
            for (int b = 0; b < NBS; ++b) aP[b] = tot_ > 0 ? aP[b] / tot_ : 0;
        }
    }
    float fricA = 0, fricOut = 0, nBoost = 1; // (nBoost: the breath raised, as at an onset)
    float fP[NBS] = {}, fGain[NBS] = {};
    float aP[NBS] = {}, aGain[NBS] = {}, aspA = 0, aspOut = 0; // (aspA: the aspiration's amplitude against the harmonics')
    // a stop's burst (docs/VOICE.md 5.5): its spectrum by place, from the literature's shapes (Blumstein and Stevens
    // 1979, Stevens 1998): a labial's diffuse and falling (flat to 1 kHz, then 6 dB an octave down), an alveolar's
    // diffuse and rising (6 dB an octave up to 4 kHz, flat to 8), a velar's compact (one peak at 2.3 kHz, about
    // 0.6 octave wide). Each normalised to power 1; burstA its amplitude, burstW the places' shares
    float bGain[3][NBS] = {}, burstA = 0, burstW[3] = { 0, 1, 0 }, burstOut = 0;
    float velarBurstHz = 2300.f;
    void setVelarBurst(float hz) {
        hz = std::clamp(hz, 1100.f, 3400.f);
        if (std::fabs(hz - velarBurstHz) < 60.f) return;
        velarBurstHz = hz;
        float P[NBS], tot = 0;
        for (int b = 0; b < NBS; ++b) {
            const float fc = std::sqrt(sung::BAND_LO[b] * sung::BAND_HI[b]);
            const float o = s88m::log2(fc / hz) / 0.35f;
            const float db = -12.f * o * o;
            P[b] = s88m::pow(10.f, db / 10) * (sung::BAND_HI[b] - sung::BAND_LO[b]);
            tot += P[b];
        }
        for (int b = 0; b < NBS; ++b) bGain[2][b] = std::sqrt(P[b] / std::max(1e-12f, tot) * nCal[b]);
    }
    void burstShapes() {
        for (int pl = 0; pl < 3; ++pl) {
            float P[NBS], tot = 0;
            for (int b = 0; b < NBS; ++b) {
                const float fc = std::sqrt(sung::BAND_LO[b] * sung::BAND_HI[b]), o = s88m::log2(fc / 1000);
                float db = pl == 0 ? (o < 0 ? (fc < 300 ? -6.f : 0.f) : -6 * o)
                         : pl == 1 ? (fc < 4000 ? 6 * s88m::log2(fc / 4000) : fc < 8000 ? 0.f : -6 * s88m::log2(fc / 8000))
                                   : -12 * (s88m::log2(fc / velarBurstHz) / 0.45f) * (s88m::log2(fc / velarBurstHz) / 0.45f);
                P[b] = s88m::pow(10.f, db / 10) * (sung::BAND_HI[b] - sung::BAND_LO[b]);
                tot += P[b];
            }
            for (int b = 0; b < NBS; ++b) bGain[pl][b] = std::sqrt(P[b] / tot * nCal[b]);
        }
    }
    float spOff = 0, spRef = 0, spMode = 0, spHiAsp = 0;
    bool spHave = false;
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
        // Smoothly blend peak-preserving envelope sampling across 200..360 Hz so alto never flickers at 220 Hz!
        const float pkW = spMode > 0.5f ? std::clamp((hz - 200.f) / 160.f, 0.f, 1.f) * 0.68f : 0.f;
        for (; k < K; ++k) {
            const float f = hz * float(k + 1);
            if (f > top) break;
            float e = envAt(f);
            if (pkW > 0.f) {
                const float eLo = envAt(std::max(60.f, f - 0.38f * hz));
                const float eHi = envAt(std::min(top, f + 0.38f * hz));
                const float em = std::max(e, std::max(eLo, eHi));
                e += pkW * (em - e);
            }
            const float a = std::sqrt(2 * normK * s88m::exp2((e + dens) * 0.33219281f)) * (f > 0.8f * top ? (top - f) / (0.2f * top) : 1.f);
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
        // (the bands side by side, each step over all of them, so the lanes can share it; then summed in their order)
        float nz = 0, ybs[NBS], wn[NBS], out[NBS];
        for (int b = 0; b < NBS; ++b) { nRng[b] = nRng[b] * 1664525u + 1013904223u; wn[b] = float(int32_t(nRng[b])) / 2147483648.f; }
        for (int b = 0; b < NBS; ++b) {
            const float ya = nG[b] * (wn[b] - nX2[b]) + nCb[b] * nY1[b] + nCc[b] * nY2[b];
            const float yb = nG[b] * (ya - nU2[b]) + nCb[b] * nZ1[b] + nCc[b] * nZ2[b];
            nX2[b] = nX1[b]; nX1[b] = wn[b]; nY2[b] = nY1[b]; nY1[b] = ya;
            nU2[b] = nU1[b]; nU1[b] = ya; nZ2[b] = nZ1[b]; nZ1[b] = yb;
            ybs[b] = yb;
        }
        for (int b = 0; b < NBS; ++b) { const float pulse = 1 + nM[b] * (c1 * nCr[b] + s1 * nCi[b]); out[b] = ybs[b] * nGain[b] * std::max(0.f, pulse); }
        for (int b = 0; b < NBS; ++b) nz += out[b];
        // (the consonants' and the aspiration's noise only while they sound)
        float fz = 0, az = 0, bz = 0;
        if (fricA > 0) for (int b = 0; b < NBS; ++b) fz += ybs[b] * fGain[b];
        if (aspA > 0) for (int b = 0; b < NBS; ++b) az += ybs[b] * aGain[b];
        if (burstA > 0) { const float w0 = burstW[0], w1 = burstW[1], w2 = burstW[2]; for (int b = 0; b < NBS; ++b) bz += ybs[b] * (w0 * bGain[0][b] + w1 * bGain[1][b] + w2 * bGain[2][b]); }
        fricOut = fz * level;
        aspOut = az * aspA * level;
        burstOut = bz * burstA * level;
        return (y * amp + nz * nBoost) * level;
    }
    float nGain[NBS] = {};
    void noiseGains() { if (!envDirty) return; envDirty = false; for (int b = 0; b < NBS; ++b) { nGain[b] = std::sqrt(nP[b] * nCal[b]); fGain[b] = std::sqrt(fP[b] * nCal[b]) * fricA; aGain[b] = std::sqrt(aP[b] * nCal[b]); } }
};

} // namespace s88
