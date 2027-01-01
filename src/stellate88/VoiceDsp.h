// The engine's voice, shared by the reference (Synth.cpp, a voice at a time) and the SIMD engine (VoiceSimd.cpp,
// four voices at a time): a control block's constants, and the waveform helpers both use. Internal to the engine.
#pragma once
#include "EngineImpl.h"
#include "Kernels.h"
#include "Tables.h"
#include "OscLib.h"
#include "Maths.h"

namespace s88 {

// what a voice's control block (16 samples) works out for its samples
struct VoiceBlock {
    kernels::Kernel program[numOps] {};
    int n = 0;
    bool bowStep = false; // resume the control interval after a host split
    int filt = 0, filt2 = 0, ramp = 0, crush = 0, law = 0;
    bool grit = false;
    double fc = 0, rr = 0, baseHz = 0, dacInc = 0;
    double shape = 0.5; // the filter's SHAPE, 0..1 (the library's types: FilterLib.h)
    // how much of the drive's curve is in, from curve0 to curve across the block: none at DRIVE 0 (a filter is clean), all
    // of it from DRIVE_FULL up
    float curve0 = 0, curve = 0;
    // the second filter, after the drive (filt then comes before it), and the gain into the curve and out of it, each from
    // where the last block left it
    double fc2 = 1000, rr2 = 0, shape2 = 0.5;
    float push0 = 1, push = 1, lift0 = 1, lift = 1;
    float drive = 1, vlev = 0, bits = 0, fm = 1, hr = 1; // (hr: a singer's headroom into the drive, Synth.cpp)
    float wearMix = 1, cleanBits = 0;
    float opLv[4] = {}, opPan[4] = {};
    float opLv0[4] = {}; // where each operator's level comes from: it goes to opLv in a line over the block
    // per operator
    double inc[4][8], srate[4][8];
    int nus[4], mip[4];
    float wp[4], pwv[4], pdAmt[4], nk[4], fbScale[4];
    // a TABLE on a generated set (docs/CUBE.md): which (0: none), its Y as a width, and each PD shape's DCW this block
    int gen[4] = { 0, 0, 0, 0 };
    int wrap[4] = { 0, 0, 0, 0 }; // (docs/CUBE.md part two) its wrapped axes (Op::wrap): a meta cube's Y and Z go round
    float gw[4], gpd[4][PD_COUNT];
    Corners tc[4];
    // a TABLE operator that moved in this block: the frames (and mip levels) read from the last block's point to this
    // one's, each its weight sample by sample (both blocks' corners: a weight comes in from 0 or goes out to 0, so a frame
    // boundary, the trilinear corners changing and a mip level changing are all continuous). still: tc and mip as ever
    struct TableMix { bool still = true; int n = 0; int frame[16]; int lvl[16]; float w[16][eng::CTL]; };
    TableMix tmx[4];
    WaveSet::Frame fr[4][16]; // (a stored set's: the frames of tc, or of tmx when it moved, found)
    const Sample* smp[4];
    int plD[4]; // PLUCK: integer delay, allpass coefficient, loop gain and loop filter
    float plC[4], plG[4], plS[4], plBow[4];
    DrumParams dp[4];
    // the waves the operators play this block (their own, or the driver's), and the chip tricks: hard sync and STELLATE 84 ring
    // from operator syncSrc/ringSrc (-1 none), the test bit (held at zero, silent)
    int wave[4];
    int syncSrc[4], ringSrc[4];
    // unison: each copy's place from left to right (-1..1, by WIDTH), its pitch over the operator's, what their sum is
    // multiplied by to be as loud as one voice (unisonOut), and the operator's own step in cycles a sample
    float side[4][8], uni[4];
    double umul[4][8], base[4];
    bool test[4];
    bool tricks = false; // any of them on (else the samples run as ever)
    // section 31: an OSC's SHAPE (0..1 along a library wave's frames), SUB (0..1), a noise's DENSITY (0..100); ADDITIVE's
    // partials (their amplitudes, scaled; nPart the last that sounds) or SUPERSAW's side gain, its level and its spread
    float shp[4] = {}, sub[4] = {}, dens[4] = {};
    double sr = 48000;
    float part[4][numPartials] = {};
    int nPart[4] = {};
    // what the reference's zeroed locals give a read before a write: nothing an operator of its type reads (each
    // type writes what it reads), so only the counts and the pointers
    void clear() {
        for (int k = 0; k < 4; ++k) {
            nus[k] = 0;
            tc[k].n = 0;
            tmx[k].still = true;
            smp[k] = nullptr;
            wave[k] = 0;
            syncSrc[k] = ringSrc[k] = -1;
            test[k] = false;
        }
        tricks = false;
    }
};

// can a patch's voices run four at a time (VoiceSimd.cpp)
bool groupable(const Patch& P);

namespace eng {
constexpr float DRIVE_FULL = 16;
inline double wrap(double p) { return p - std::floor(p); }
// where a unison's copies stand, flattest first, in steps of 1 / (count - 1): as many places as copies, evenly spread, in
// the order that leaves no side sharper than the other (two or three cannot: every second operator swaps its sides)
constexpr int8_t UNISON_SIDE[9][8] = { {}, { 0 }, { -1, 1 }, { -2, 0, 2 }, { 1, -3, 3, -1 }, { 2, -4, 0, 4, -2 },
                                       { 3, -5, -1, 1, 5, -3 }, { 4, -6, -2, 0, 2, 6, -4 }, { 1, 3, -5, -7, 7, 5, -3, -1 } };
// the copies drift apart in phase, so their powers add: the sum over the root of the power (a copy at a side has more of
// it, by our pan law) is as loud as one voice in the middle, however many there are and however wide
inline void unisonOut(VoiceBlock& b, int k, float width) {
    const int nu = b.nus[k];
    b.uni[k] = 1;
    b.side[k][0] = 0;
    if (nu < 2) return;
    float power = 0;
    for (int u = 0; u < nu; ++u) {
        const float x = float(UNISON_SIDE[nu][u]) / float(nu - 1) * width / 100;
        b.side[k][u] = k & 1 ? -x : x;
        power += 1 + x * x;
    }
    b.uni[k] = 1 / std::sqrt(power);
}
// a unit step's edge, band-limited (Antialias.h, FineStep): the residual at phase p (since the step, in cycles). Its reach
// takes in more than one cycle's edges at high notes
inline float edge(double p, double dt) {
    const double span = isd::FineStep::HALF * dt;
    float y = 0;
    for (double q = p; q < span; q += 1) y += isd::fineStep.at(q / dt);
    for (double q = p - 1; q > -span; q -= 1) y += isd::fineStep.at(q / dt);
    return y;
}

// ---- section 31: the library's waves, the noises and SUB, one sample (the reference and the lanes run this same code)
inline uint32_t xs32(uint32_t& x) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; return x; }
inline float nwhite(uint32_t& x) { return float(int32_t(xs32(x))) * (1.f / 2147483648.f); }
inline float npink(float* b, float x) { // Paul Kellet's refined pink filter
    b[0] = 0.99886f * b[0] + x * 0.0555179f; b[1] = 0.99332f * b[1] + x * 0.0750759f; b[2] = 0.96900f * b[2] + x * 0.1538520f;
    b[3] = 0.86650f * b[3] + x * 0.3104856f; b[4] = 0.55000f * b[4] + x * 0.5329522f; b[5] = -0.7616f * b[5] - x * 0.0168980f;
    const float y = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + x * 0.5362f) * 0.11f;
    b[6] = x * 0.115926f;
    return y;
}
// a noise kind, its TONE (nk: the one-pole's coefficient, 1 open) and DENSITY; inc is the operator's pitch (the chip noises
// and S&H are clocked by it)
inline float noiseWave(OpState& s, int wv, double inc, float nk, float dens, double sr) {
    float w = 0;
    switch (wv) {
    case W_PINK: w = npink(s.pk, nwhite(s.nrng)) * 1.6f; break;
    case W_BROWN: s.nbr = (s.nbr + 0.02f * nwhite(s.nrng)) / 1.02f; w = s.nbr * 6.f; break;
    case W_BLUE: { const float pk = npink(s.pk, nwhite(s.nrng)); w = (pk - s.nprev) * 2.2f; s.nprev = pk; break; }
    case W_VIOLET: { const float x = nwhite(s.nrng); w = (x - s.nprev) * 0.6f; s.nprev = x; break; }
    case W_GREY: { // flat to the ear: the lows and the highs up, the middle down (an inverted equal-loudness curve, roughly)
        const float x = nwhite(s.nrng);
        s.nbr = (s.nbr + 0.02f * x) / 1.02f;
        w = s.nbr * 4.f + (x - s.nprev) * 0.3f;
        s.nprev = x;
        break;
    }
    case W_VELVET: // one impulse a grid period, at a random place in it, a random sign
        if (s.vpos >= s.vlen) {
            s.vpos = 0;
            s.vlen = std::max(1, int(sr / (100 * s88m::exp2(double(dens) / 100 * 7.6))));
            s.vat = int(xs32(s.nrng) % uint32_t(s.vlen));
            s.vsign = (xs32(s.nrng) & 0x100) ? 1.f : -1.f;
        }
        w = s.vpos == s.vat ? s.vsign : 0.f;
        ++s.vpos;
        break;
    case W_CRACKLE: { // sparse clicks of random size, DENSITY from one in two seconds to 2000 a second
        const double rate = 0.5 * s88m::exp2(double(dens) / 100 * 12);
        if (double(xs32(s.nrng) >> 8) * (1.0 / 16777216.0) < rate / sr) {
            const uint32_t r = xs32(s.nrng);
            s.ncr = (0.2f + 0.8f * float(r >> 9) * (1.f / 8388608.f)) * ((r & 1) ? 1.f : -1.f);
        }
        w = s.ncr;
        s.ncr *= 0.6f;
        break;
    }
    case W_DIGITAL: case W_LOOPNOISE: { // the NES's 15-bit LFSR: long, or the short 93-step loop (a pitch: the note's)
        const bool loop = wv == W_LOOPNOISE;
        s.nph += inc * (loop ? 93 : 32);
        while (s.nph >= 1) {
            s.nph -= 1;
            const uint32_t fb = (s.nlf ^ (s.nlf >> (loop ? 6 : 1))) & 1u;
            s.nlf = (s.nlf >> 1) | (fb << 14);
        }
        w = (s.nlf & 1u) ? 0.6f : -0.6f;
        break;
    }
    case W_SHNOISE: // a new random level each cycle of the operator's pitch, held
        s.nph += inc;
        if (s.nph >= 1) { s.nph -= std::floor(s.nph); s.nhold = nwhite(s.nrng); }
        w = s.nhold;
        break;
    default: break;
    }
    if (nk < 0.999f) { s.nlp += (w - s.nlp) * nk; w = s.nlp * (1 + (1 - nk) * 2); }
    return w;
}
// a library wave, SUPERSAW or ADDITIVE at phase p (dtp: its band-limiting step; inc: the operator's increment)
inline float libWave(OpState& s, int u, int wv, double p, double dtp, double inc, const VoiceBlock& b, int k) {
    switch (wv) {
    case W_SUPERSAW: { // the saw, and six more around it (their own phases), the spread and the side level by SHAPE
        float side = 0;
        for (int j = 0; j < 6; ++j) {
            const double r = 1 + SUPERSAW_OFF[j < 3 ? j : j + 1] * double(b.part[k][2]);
            double& q = s.sph[u][j];
            q += inc * r;
            if (q >= 1) q -= std::floor(q);
            side += float(2 * q - 1) - 2 * edge(q, std::min(inc * r, 0.25));
        }
        return (float(2 * p - 1) - 2 * edge(p, dtp) + side * b.part[k][0]) * b.part[k][1];
    }
    case W_ADDITIVE: { // the drawn partials, each only under Nyquist
        float y = 0;
        const int n = std::min(b.nPart[k], inc > 0 ? int(0.5 / inc) : numPartials);
        for (int h = 0; h < n; ++h) if (b.part[k][h] != 0) y += b.part[k][h] * fsin(p * (h + 1));
        return y;
    }
    case W_ORGAN: return oscLib().wave(wv, b.mip[k], (p + s.sflip[u]) * 0.5, b.shp[k]); // (a cycle of the 16')
    default: return wv >= W_LIB0 && wv <= W_LIB1 ? oscLib().wave(wv, b.mip[k], p, b.shp[k]) : 0.f;
    }
}
// SUB: a square an octave under, from the operator's own phase and its half-rate flip (band-limited at both edges)
inline float subWave(const OpState& s, int u, double inc) {
    const double q = (s.ph[u] + s.sflip[u]) * 0.5, dt = std::min(inc * 0.5, 0.25);
    double t2 = q - 0.5;
    if (t2 < 0) t2 += 1;
    return (q < 0.5 ? 1.f : -1.f) + 2 * edge(q, dt) - 2 * edge(t2, dt);
}
// a note's start: the noise seeded from the note (never the voice's dice), SUPERSAW's phases spread
inline void oscStart(OpState& s, const Op& o, uint64_t seed) {
    uint64_t z = seed * 0x9E3779B97F4A7C15ull + 0x632BE59BD9B4E019ull;
    z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
    z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
    s.nrng = uint32_t(z ^ (z >> 31)) | 1u;
    s.nlf = 1;
    s.nph = 0;
    s.nbr = s.nprev = s.ncr = 0;
    for (float& b : s.pk) b = 0;
    s.vpos = s.vlen = 1;
    s.vat = 0;
    s.nhold = nwhite(s.nrng);
    for (int u = 0; u < 8; ++u) {
        s.sflip[u] = 0;
        for (int j = 0; j < 6; ++j) s.sph[u][j] = o.wave == W_SUPERSAW ? double(xs32(s.nrng) >> 8) * (1.0 / 16777216.0) : 0.0;
    }
}

// cubic (Hermite) interpolation of a sample at p, reading the loop's start after its end
inline float hermite(const float* d, double p, size_t end, int loop) {
    const size_t i = size_t(p);
    const float f = float(p - double(i));
    auto at = [&](long k) -> float {
        if (k < 0) return d[0];
        if (size_t(k) >= end) { if (loop >= 0 && size_t(loop) < end) k = loop + long((size_t(k) - end) % (end - size_t(loop))); else return 0.f; }
        return d[size_t(k)];
    };
    const long ii = long(i);
    const float xm = at(ii - 1), x0 = at(ii), x1 = at(ii + 1), x2 = at(ii + 2);
    const float c1 = 0.5f * (x1 - xm), c2 = xm - 2.5f * x0 + 2 * x1 - 0.5f * x2, c3 = 0.5f * (x2 - xm) + 1.5f * (x0 - x1);
    return ((c3 * f + c2) * f + c1) * f + x0;
}

// phase distortion: the shape's waveform at phase p with the DCW amount a (0..1)
inline float pdWave(int shape, double p, float a) {
    switch (shape) {
    case PD_SAW: {
        const double d = 0.5 - 0.495 * a;
        const double q = p < d ? 0.5 * p / d : 0.5 + 0.5 * (p - d) / (1 - d);
        return -fsin(q + 0.25);
    }
    case PD_SQUARE: {
        const double h = p < 0.5 ? p * 2 : p * 2 - 1;
        const double w = std::min(1.0, h / (1 - 0.97 * a));
        return -fsin((p < 0.5 ? 0 : 0.5) + 0.5 * w + 0.25);
    }
    case PD_PULSE: {
        const double q = std::min(1.0, p / (1 - 0.97 * a));
        return -fsin(q + 0.25);
    }
    case PD_DOUBLESINE: return -(1 - a) * fsin(p + 0.25) - a * (0.55f * fsin(2 * p + 0.25) + 0.45f * fsin(p + 0.25));
    case PD_SAWPULSE: {
        double q;
        if (p < 0.5) { const double d = 0.25 - 0.245 * a; q = p < d ? 0.25 * p / d : 0.25 + 0.25 * (p - d) / (0.5 - d); }
        else q = 0.5 + 0.5 * std::min(1.0, (p * 2 - 1) / (1 - 0.97 * a));
        return -fsin(q + 0.25);
    }
    default: { // RESO 1 (saw window), 2 (triangle), 3 (trapezoid): a resonance at 1..16x, windowed
        const double r = 1 + a * 15;
        const float win = shape == PD_RESO1 ? float(1 - p) : shape == PD_RESO2 ? float(p < 0.5 ? 2 * p : 2 - 2 * p) : float(p < 0.5 ? 1 : 2 - 2 * p);
        const float mean = shape == PD_RESO3 ? 0.75f : 0.5f;
        return (win * (1 - fsin(p * r + 0.25)) - mean) * 1.2f;
    }
    }
}

// and a corner's: a change of slope of one a sample, band-limited the same way
inline float corners(double p, double dt) {
    const double span = isd::FineStep::HALF * dt;
    float y = 0;
    for (double q = p; q < span; q += 1) y += isd::fineStep.corner(q / dt);
    for (double q = p - 1; q > -span; q -= 1) y += isd::fineStep.corner(q / dt);
    return y;
}
// the four plain waves at phase r, moving dt a sample. BEND (bb under 0.5: where the wave's middle comes) plays the first half
// at one speed and the second at another, so its steps and corners are cleaned where they fall, before it is bent
inline double unwrap1(double q) { return q < 0 ? q + 1 : q; }
inline float plainWave(int wv, double r, double dt, double pw, double bb) {
    const bool bent = bb < 0.5;
    const double p = !bent ? r : r < bb ? r * 0.5 / bb : 0.5 + (r - bb) * 0.5 / (1 - bb), up = bent ? 0.5 / bb : 1, down = bent ? 0.5 / (1 - bb) : 1;
    switch (wv) {
    case W_SINE: return bent ? fsin(p) + float(6.28318530717958647692 * (up - down) * dt) * (corners(r, dt) + corners(unwrap1(r - bb), dt)) : fsin(p);
    case W_TRIANGLE: return float(p < 0.5 ? 4 * p - 1 : 3 - 4 * p) + float(4 * (up + down) * dt) * (corners(r, dt) - corners(unwrap1(r - bb), dt));
    case W_SAW: {
        const float w = float(2 * p - 1) - 2 * edge(r, dt);
        return bent ? w + float(2 * (up - down) * dt) * (corners(r, dt) - corners(unwrap1(r - bb), dt)) : w;
    }
    default: return (p < pw ? 1.f : -1.f) + 2 * edge(r, dt) - 2 * edge(unwrap1(r - (!bent ? pw : pw < 0.5 ? pw / up : bb + (pw - 0.5) / down)), dt);
    }
}

// an operator's sample for the waveform types (OSC, FM, PD, TABLE: not SAMPLE, PLUCK, DRUM or VOICE), one unison
// voice u at sample j of the block, playing wave wv: the reference (Synth.cpp) and the lanes (VoiceSimd.cpp) both
// call this, so they cannot drift apart. wrapped: set when voice 0's phase came round (the chip tricks' hard sync)
inline float opWave(OpState& s, const Op& o, int wv, int k, int u, const VoiceBlock& b, float pm, float fbk, int j, bool& wrapped) {
    const double (&inc)[4][8] = b.inc;
    const float *wp = b.wp, *pwv = b.pwv, *pdAmt = b.pdAmt, *nk = b.nk, *fbScale = b.fbScale;
    const Corners* tc = b.tc;
    float w = 0;
    if (b.program[k] == kernels::Kernel::Analog && isNoiseWave(wv)) return noiseWave(s, wv, inc[k][u], nk[k], b.dens[k], b.sr); // (section 31)
    if (b.program[k] == kernels::Kernel::Analog && (wv == W_NOISE || wv == W_METAL)) {
        const bool white = wv == W_NOISE;
        s.nph += inc[k][u] * 8;
        while (s.nph >= 1) {
            s.nph -= 1;
            uint32_t bb;
            if (white) { bb = ((s.lfsr >> 22) ^ (s.lfsr >> 17)) & 1u; s.lfsr = ((s.lfsr << 1) | bb) & ((1u << 23) - 1); if (!s.lfsr) s.lfsr = 1; s.noise = float((s.lfsr >> 18) & 31) / 15.5f - 1; }
            else { bb = ((s.lfsr >> 4) ^ (s.lfsr >> 2)) & 1u; s.lfsr = ((s.lfsr << 1) | bb) & 31u; if (!s.lfsr) s.lfsr = 1; s.noise = float(s.lfsr & 31) / 15.5f - 1; }
        }
        w = s.noise;
        if (white && nk[k] < 0.999f) { s.nlp += (w - s.nlp) * nk[k]; w = s.nlp * (1 + (1 - nk[k]) * 2); }
        return w;
    }
    double ph = s.ph[u] += inc[k][u];
    if (ph >= 1) { ph -= std::floor(ph); s.ph[u] = ph; if (u == 0) wrapped = true; s.sflip[u] ^= 1; }
    const double fbv = fbk;
    if (b.program[k] == kernels::Kernel::FM && o.fb != 0) {
        // DX feedback: the mean of the outputs one and two samples back; pos bends it towards a square. It runs
        // the loop at twice the rate (the half step, then this one) and brings it down through a half-band
        // (Antialias.h); the feedback still comes from one and two whole samples back (two and four half steps), so
        // the loop's character (the DX's grain at high feedback) stays, without the folding
        const float shape = clampf(o.pos / 127, 0, 1);
        float half[2];
        for (int h = 0; h < 2; ++h) {
            const float f = (s.fy2[u] + s.fy4[u]) * 0.5f;
            const double fb2 = double((f * (1 - shape) + (f * std::fabs(f) * 2 - 0.5f * f) * shape) * fbScale[k]);
            half[h] = fsin(ph - (h ? 0 : 0.5 * inc[k][u]) + pm + fb2);
            s.fy4[u] = s.fy3[u];
            s.fy3[u] = s.fy2[u];
            s.fy2[u] = s.fy1[u];
            s.fy1[u] = half[h];
        }
        w = s.hb[u].run(half[0], half[1]);
        // Bring in the half-band delay over the first feedback unit.
        if (std::fabs(o.fb) < 1) {
            const float dry = fsin(wrap(ph + pm + fbv));
            const float x = std::fabs(o.fb);
            // Ease both ends, including when this output feeds another loop.
            const float mix = x * x * x * (10 + x * (6 * x - 15));
            w = dry + mix * (w - dry);
        }
        s.prev[u] = ph;
        return w;
    }
    double p = wrap(ph + pm + fbv);
    // the effective phase step, for band-limiting (PM moves it about)
    double dtp = p - s.prev[u];
    dtp -= std::floor(dtp);
    if (dtp > 0.5 || dtp < 1e-7) dtp = inc[k][u];
    dtp = std::min(dtp, 0.25);
    s.prev[u] = p;
    const double raw = p, bb = wp[k] > 0 && b.program[k] != kernels::Kernel::FM ? (128 - wp[k]) / 256 : 0.5;
    if (bb < 0.5) { p = p < bb ? p * 0.5 / bb : 0.5 + (p - bb) * 0.5 / (1 - bb); }
    switch (b.program[k]) {
    case kernels::Kernel::FM: w = fsin(p); s.fy2[u] = s.fy1[u]; s.fy1[u] = w; break;
    case kernels::Kernel::PhaseDistortion: w = pdWave(wv, p, pdAmt[k]); break;
    case kernels::Kernel::Table: {
        const Corners& c = tc[k];
        const VoiceBlock::TableMix& tm = b.tmx[k];
        if (b.gen[k] != GEN_NONE) { // a generated set: each frame worked out as the oscillator it is, mixed as stored frames are
            const WaveSet* ws = o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0];
            const int nx = std::max(1, ws->dims[0]), g = b.gen[k];
            const double wd = b.gw[k];
            float nz = 0; // (a meta cube's generator: one sample of noise, toned, whichever corners ask for it)
            float fw = 0; // (and its far end: one of BASICS's four waves, or two of them mixed)
            if (g == GEN_NOISE) {
                const float x = nwhite(s.nrng), cy = b.gpd[k][0], cz = b.gpd[k][1];
                const float pk = npink(s.pk, x) * 1.6f, vi = (x - s.nprev) * 0.6f; s.nprev = x;
                s.nbr = (s.nbr + 0.02f * x) / 1.02f;
                const float col[4] = { s.nbr * 6.f, pk, x, vi }; // BROWN, PINK, WHITE, VIOLET
                const bool wy = (b.wrap[k] & 2) != 0, wz = (b.wrap[k] & 4) != 0; // (wrapped: past the last, on into the first)
                const int y0 = std::clamp(int(cy), 0, wy ? 3 : 2), y1 = wy ? (y0 + 1) & 3 : y0 + 1; const float ay = cy - float(y0);
                nz = col[y0] + (col[y1] - col[y0]) * ay;
                auto basic = [&](int z) -> float { return plainWave(z, raw, dtp, 0.5, bb); };
                const int z0 = std::clamp(int(cz), 0, wz ? 3 : 2), z1 = wz ? (z0 + 1) & 3 : z0 + 1; const float az = cz - float(z0);
                fw = az < 0.001f ? basic(z0) : az > 0.999f ? basic(z1) : basic(z0) + (basic(z1) - basic(z0)) * az;
            }
            auto rd = [&](int frame) -> float {
                const int x = frame % nx;
                if (g == GEN_NOISE) return x == 0 ? nz : fw;
                if (g == GEN_PD) return pdWave(x, p, b.gpd[k][x]);
                const int tri = int((p < 0.5 ? p * 2 : 2 - p * 2) * 4095), saw = int(p * 4095), pul = p < wd ? 4095 : 0;
                if (g == GEN_COMBINED) return float(x == 0 ? (tri & saw) : x == 1 ? (pul & saw) : x == 2 ? (pul & tri) : (pul & tri & saw)) / 2047.5f - 1;
                return plainWave(x, raw, dtp, wd, bb);
            };
            w = 0;
            if (!tm.still) { for (int q = 0; q < tm.n; ++q) w += rd(tm.frame[q]) * tm.w[q][j]; }
            else for (int q = 0; q < c.n; ++q) w += rd(c.frame[q]) * c.w[q];
            if (b.sub[k] > 0) w += b.sub[k] * subWave(s, u, inc[k][u]);
            break;
        }
        const WaveSet::Frame* fr = b.fr[k];
        if (!tm.still) { w = 0; for (int q = 0; q < tm.n; ++q) w += fr[q].at(p) * tm.w[q][j]; }
        else if (c.n == 1) w = fr[0].at(p);
        else if (c.n == 2) { const float a = fr[0].at(p); w = a + (fr[1].at(p) - a) * c.w[1]; }
        else { w = 0; for (int q = 0; q < c.n; ++q) w += fr[q].at(p) * c.w[q]; }
        break;
    }
    default: return 0;
    case kernels::Kernel::Analog:
        switch (wv) {
        case W_SINE: case W_TRIANGLE: case W_SAW: case W_PULSE: w = plainWave(wv, raw, dtp, pwv[k], bb); break;
        case W_TRISAW: { const int a = int((p < 0.5 ? p * 2 : 2 - p * 2) * 4095), bb_ = int(p * 4095); w = float(a & bb_) / 2047.5f - 1; break; }
        case W_PULSESAW: { const int a = p < pwv[k] ? 4095 : 0, bb_ = int(p * 4095); w = float(a & bb_) / 2047.5f - 1; break; }
        case W_PULSETRI: { const int a = p < pwv[k] ? 4095 : 0, bb_ = int((p < 0.5 ? p * 2 : 2 - p * 2) * 4095); w = float(a & bb_) / 2047.5f - 1; break; }
        case W_PTS: { const int a = p < pwv[k] ? 4095 : 0, bb_ = int((p < 0.5 ? p * 2 : 2 - p * 2) * 4095), c = int(p * 4095); w = float(a & bb_ & c) / 2047.5f - 1; break; }
        default: w = libWave(s, u, wv, p, dtp, inc[k][u], b, k); break; // (section 31)
        }
        if (b.sub[k] > 0) w += b.sub[k] * subWave(s, u, inc[k][u]);
    }
    return w;
}

// ---- hard sync, band-limited. A synced operator starts again each time its master's phase comes round: `since` samples ago,
// at a time between samples, and every `every` samples. So its steps and corners are all known, those of the restarts and
// its own between them, and each is given its band-limited edge (FineStep) where it falls. The waves with no memory
// can say what they are at any phase; the others (feedback, noise, SUPERSAW, a generated set) only start at the right time.
struct Sync { bool on = false; double since = 0, every = 0; };
inline bool syncClean(const Op& o, int wv, int k, const VoiceBlock& b) {
    switch (b.program[k]) {
    case kernels::Kernel::Analog: return wv == W_SINE || wv == W_TRIANGLE || wv == W_SAW || wv == W_PULSE || (wv >= W_LIB0 && wv <= W_LIB1 && wv != W_ORGAN);
    case kernels::Kernel::FM: return o.fb == 0;
    case kernels::Kernel::PhaseDistortion: return true;
    case kernels::Kernel::Table: return b.gen[k] == GEN_NONE;
    default: return false;
    }
}
inline float syncedWave(OpState& s, const Op&, int wv, int k, int u, const VoiceBlock& b, float pm, float fbk, int j, bool& wrapped, const Sync& y) {
    const double inc = b.inc[k][u];
    double ph = s.ph[u] += inc;
    if (ph >= 1) { ph -= std::floor(ph); s.ph[u] = ph; if (u == 0) wrapped = true; s.sflip[u] ^= 1; }
    const double p = wrap(ph + pm + fbk);
    s.prev[u] = p;
    const bool analog = b.program[k] == kernels::Kernel::Analog, saw = analog && wv == W_SAW, pulse = analog && wv == W_PULSE, tri = analog && wv == W_TRIANGLE;
    const bool sine = (analog && wv == W_SINE) || b.program[k] == kernels::Kernel::FM, bent = b.wp[k] > 0 && b.program[k] != kernels::Kernel::FM;
    const double bb = (128 - b.wp[k]) / 256, pw = b.pwv[k];
    const auto shape = [&](double q) -> float { // the wave at phase q, its edges as drawn
        if (bent) q = q < bb ? q * 0.5 / bb : 0.5 + (q - bb) * 0.5 / (1 - bb);
        if (saw) return float(2 * q - 1);
        if (pulse) return q < pw ? 1.f : -1.f;
        if (tri) return float(q < 0.5 ? 4 * q - 1 : 3 - 4 * q);
        if (sine) return fsin(q);
        if (b.program[k] == kernels::Kernel::PhaseDistortion) return pdWave(wv, q, b.pdAmt[k]);
        if (analog) return oscLib().wave(wv, b.mip[k], q, b.shp[k]);
        const VoiceBlock::TableMix& tm = b.tmx[k];
        float w = 0;
        if (tm.still) for (int c = 0; c < b.tc[k].n; ++c) w += b.fr[k][c].at(q) * b.tc[k].w[c];
        else for (int c = 0; c < tm.n; ++c) w += b.fr[k][c].at(q) * tm.w[c][j];
        return w;
    };
    float w = shape(p);
    if (b.sub[k] > 0 && analog) w += b.sub[k] * subWave(s, u, inc);
    constexpr double H = isd::FineStep::HALF;
    const double d = std::clamp(inc, 1e-9, 4.0), len = y.every * d, start = p - y.since * d; // (every run between restarts begins at the same phase)
    // the wave's own edge at phase `at`, wherever a run passes it within reach: a step of h, or a corner of c a sample
    const auto unbend = [&](double q) { return !bent ? q : q < 0.5 ? q * 2 * bb : bb + (q - 0.5) * 2 * (1 - bb); };
    const auto own = [&](double at, float h, double c, double t0) {
        // (one where the run begins is the restart's, one where it ends its own: as `restart` reads the two ends)
        const double lo = std::max(start, start + (t0 - H) * d), hi = std::min(start + len, start + (t0 + H) * d);
        for (double q = std::floor(lo - at) + 1 + at; q <= hi; q += 1) {
            const double x = t0 - (q - start) / d;
            if (h != 0) w += h * isd::fineStep.at(x);
            if (c != 0) w += float(c * d) * isd::fineStep.corner(x);
        }
    };
    // the restart itself: from where a run ends to where the next begins, and from the one slope to the other
    bool known = false;
    float jump = 0, turn = 0;
    const auto restart = [&](double x) {
        if (!known) {
            known = true;
            const double e = wrap(start + len), f = wrap(start);
            jump = shape(f) - shape(e);
            if (sine) turn = float(6.28318530717958647692 * d) * (fsin(f + 0.25) - fsin(e + 0.25));
            else if (!saw && !pulse) { // (its slopes, over a small step that stays on its own side of the restart)
                constexpr double S = 1.0 / 1024;
                turn = float(d / S) * ((shape(wrap(f + S)) - shape(f)) - (shape(e) - shape(wrap(e - S))));
            }
        }
        w += jump * isd::fineStep.at(x) + turn * isd::fineStep.corner(x);
    };
    const auto run = [&](double t0) { // (a run begun t0 samples ago)
        if (saw) own(0, -2, 0, t0);
        else if (pulse) { own(0, 2, 0, t0); own(unbend(pw), -2, 0, t0); }
        else if (tri) { const double a = bent ? 2 / bb : 4, z = bent ? 2 / (1 - bb) : 4; own(0, 0, a + z, t0); own(unbend(0.5), 0, -(a + z), t0); }
        if (std::fabs(t0 - y.every) < H) restart(t0 - y.every);
    };
    run(y.since);
    for (double t = y.since + y.every; t - y.every < H; t += y.every) run(t);   // those before
    for (double t = y.since - y.every; t > -H; t -= y.every) run(t);            // and those to come
    return w;
}

} // namespace eng
} // namespace s88
