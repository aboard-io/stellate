#include "Master.h"
#include "Taps.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

namespace {
constexpr double GLUE_F1 = 200, GLUE_F2 = 2500;
// the cubic soft clip, scaled to clip at S * 2/3 (unity for small signals), and the antiderivatives for ADAA
constexpr float S = 1.5f;
inline float clip(float u) { const float v = u / S; return v >= 1 ? S * 2 / 3.f : v <= -1 ? -S * 2 / 3.f : S * (v - v * v * v / 3); }
inline float resid(float u) { return clip(u) - u; }
inline float lk(double ms) { return ms > 1e-20 ? float(-0.691 + 10 * s88m::log10(ms)) : -100.f; }
} // namespace

void Master::prepare(double rate) {
    sr = rate;
    lookahead = std::clamp(int(std::lround(sr * 0.001)), 8, MAX_LA);
    tpTaps = &TruePeak::taps();
    relK = 1 - s88m::exp(-1 / (0.1 * sr));
    slowAtkK = 1 - s88m::exp(-1 / (0.06 * sr));
    slowRelK = 1 - s88m::exp(-1 / (0.45 * sr));
    limHoldN = std::max(1, int(std::lround(sr * 0.02)));
    dcK = float(1 - s88m::exp(-2 * PI * 5 / sr));
    const double att[3] = { 0.03, 0.015, 0.008 }, rel[3] = { 0.25, 0.18, 0.12 };
    for (int b = 0; b < 3; ++b) { glueAtt[b] = 1 - s88m::exp(-16 / (att[b] * sr)); glueRel[b] = 1 - s88m::exp(-16 / (rel[b] * sr)); }
    for (int k = 0; k < 2; ++k) { lo1[k].lowpass(GLUE_F1, 0.70710678, sr); mhi1[k].highpass(GLUE_F2, 0.70710678, sr); }
    // K-weighting (BS.1770) for this rate
    {
        double f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
        double K = s88m::tan(PI * f0 / sr), Vh = s88m::pow(10.0, G / 20), Vb = s88m::pow(Vh, 0.4996667741545416);
        double a0 = 1 + K / Q + K * K;
        kShelf.b0 = (Vh + Vb * K / Q + K * K) / a0; kShelf.b1 = 2 * (K * K - Vh) / a0; kShelf.b2 = (Vh - Vb * K / Q + K * K) / a0;
        kShelf.a1 = 2 * (K * K - 1) / a0; kShelf.a2 = (1 - K / Q + K * K) / a0;
        f0 = 38.13547087602444; Q = 0.5003270373238773; K = s88m::tan(PI * f0 / sr); a0 = 1 + K / Q + K * K;
        kHp.b0 = 1; kHp.b1 = -2; kHp.b2 = 1; kHp.a1 = 2 * (K * K - 1) / a0; kHp.a2 = (1 - K / Q + K * K) / a0;
    }
    hop = std::max(1, int(sr * 0.1));
    monoHzNow = widthNow = trim = -1;
    monoW = busMake = 1;
    rs = 0x2545F491u;
    lastCeil = 0;
    wasPlaying = false;
    eq.prepare(sr);
    reset();
}

void Master::reset() {
    for (auto& b : sideHp) b.reset();
    midAp.reset();
    busEar.reset(); busHpNow = -1; busWet = 0; busFast = busSlow = 0; busLoud = 0;
    eq.reset();
    cLR = cLL = cRR = 0;
    for (int k = 0; k < 2; ++k) { lo1[k].reset(); mhi1[k].reset(); }
    sinceLow = 1 << 20;
    for (int b = 0; b < 3; ++b) glueEnv[b] = glueGr[b] = 0;
    for (int c = 0; c < 2; ++c) {
        tapeU1[c] = dcY[c] = 0;
        err[c][0] = err[c][1] = 0;
        hist[c].reset();
        oHist[c].reset();
        for (auto& d : dly[c]) d = 0;
    }
    for (auto& q : minQ) q = 1;
    for (auto& b : box) b = 1;
    boxSum = lookahead;
    dw = qw = bw = 0;
    relG = 1;
    relSlow = 1;
    limHold = 0;
    limGr = 0;
    tapHitArmed = true;
    tpHold = 0; tpHoldN = 0; tpBin = 0;
    for (float& x : tpBins) x = 0;
    kShelf.reset(); kHp.reset();
    kE = 0; kN = 0;
    for (auto& h : hops) h = 0;
    hopW = hopsSeen = 0;
    for (auto& h : histCount) h = 0;
}

void Master::process(float* L, float* R, int n, const MixSettings& m, bool playing, MixStatus& st, TapGrSink* tapSink) {
    if (n <= 0) return;
    // Keep a bad input out of the filter, lookahead and loudness histories.
    for (int i=0;i<n;++i) {
        if (!std::isfinite(L[i])) L[i]=0;
        if (!std::isfinite(R[i])) R[i]=0;
    }
    if (playing && !wasPlaying) { for (auto& h : histCount) h = 0; st.lufsI = -100; } // the integrated loudness: since play
    wasPlaying = playing;
    // ---------------------------------------------------------------- the song's trim
    const float tg = s88m::pow(10.f, clampf(m.gain, -24, 24) / 20);
    if (trim < 0) { trim = tg; trimNow = tg; }
    if (tg != trim || std::fabs(trimNow - tg) > 1e-6f) {
        const double k = 1 - s88m::exp(-1 / (0.01 * sr));
        for (int i = 0; i < n; ++i) {
            trimNow += (tg - trimNow) * k;
            const float gain = float(trimNow);
            L[i] *= gain; R[i] *= gain;
        }
        trim = tg;
    } else if (tg != 1) for (int i = 0; i < n; ++i) { L[i] *= tg; R[i] *= tg; }
    // ---------------------------------------------------------------- the master EQ (section 35): the strip EQ's three
    // bands and LOW CUT, as a rack EQ before the bus compressor; flat is bypassed (bit-transparent)
    eq.process(m.eq, L, R, n);
    st.masterEq = !m.eq.flat();
    // ---------------------------------------------------------------- mono bass: the side loses what is under monoHz, 24 dB
    // an octave. The middle goes through the all-pass with the same phase (a Linkwitz-Riley crossover's two bands summed), or
    // the two would be turned against each other round the corner and left would come out on the right. Its level is unchanged
    if (m.monoHz != monoHzNow) { monoHzNow = m.monoHz; for (auto& b : sideHp) b.highpass(m.monoHz, 0.70710678, sr); midAp.allpass(m.monoHz, 0.70710678, sr); }
    {
        const float target = m.monoBass ? 1.f : 0.f, k = float((m.monoBass ? 1 : -1) / (0.05 * sr)); // (on or off in 50 ms, its slope smooth at both ends)
        if (target > 0 && monoW <= 0) { for (auto& b : sideHp) b.reset(); midAp.reset(); } // (coming on: nothing left of the last time)
        if (target > 0 || monoW > 0)
            for (int i = 0; i < n; ++i) {
                // End the fade on the same sample for every block size.
                // Even a dry mid/side round trip can change the low bit.
                if (st.organ && target == 0 && monoW == 0) break;
                monoW = clampf(monoW + k, 0, 1);
                const float w = monoW * monoW * (3 - 2 * monoW);
                const float mid = (L[i] + R[i]) * 0.5f, side = (L[i] - R[i]) * 0.5f;
                const float hp = sideHp[1].run(sideHp[0].run(side, 0), 0);
                const float s2 = side + (hp - side) * w, m2 = mid + (midAp.run(mid, 0) - mid) * w;
                L[i] = m2 + s2;
                R[i] = m2 - s2;
            }
    }
    // ---------------------------------------------------------------- the mix's width: the side turned down (0: mono) or up,
    // the middle as it is. At 100 nothing is touched
    {
        const float target = clampf(m.width, 0, 200) / 100, step = float(1 / (0.05 * sr));
        if (widthNow < 0) widthNow = target;
        if (widthNow != 1 || target != 1)
            for (int i = 0; i < n; ++i) {
                widthNow += clampf(target - widthNow, -step, step);
                const float mid = (L[i] + R[i]) * 0.5f, side = (L[i] - R[i]) * 0.5f * widthNow;
                L[i] = mid + side;
                R[i] = mid - side;
            }
    }
    // ---------------------------------------------------------------- the bus compressor
    // The louder side, its low end cut, gives one reduction for both (6 dB knee), smoothed in dB: up in the attack, down in the release. AUTO holds
    // what has gone on for a while in a slow part (0.4 s up, 1.5 s down) and lets only what is over it back in 0.1 s: a hit recovers at once, a chorus does not pump
    const BusSettings& bs = m.bus;
    const float wetTo = bs.on ? bs.mix / 100 : 0, makeTo = float(s88m::pow(10.0, bs.make / 20));
    if (wetTo > 0 || busWet > 0) {
        if (!(busWet > 0)) { busFast = busSlow = 0; busMake = makeTo; busEar.reset(); busHpNow = -1; }
        if (std::fabs(bs.hp - busHpNow) > 0) { busHpNow = bs.hp; if (bs.hp > 0) busEar.highpass(bs.hp, 0.70710678, sr); }
        const bool autoRel = bs.rel <= 0;
        const double knee = 6, slope = 1 - 1 / double(bs.ratio), up = 1 - s88m::exp(-1000 / (double(bs.atk) * sr)), down = 1 - s88m::exp(-1 / ((autoRel ? 0.1 : bs.rel / 1000.0) * sr));
        const double slowUp = 1 - s88m::exp(-1 / (0.4 * sr)), slowDown = 1 - s88m::exp(-1 / (1.5 * sr)), under = s88m::pow(10.0, (bs.thr - knee / 2) / 20);
        const float wetStep = (wetTo - busWet) / float(n), makeStep = (makeTo - busMake) / float(n);
        double most = 0;
        if (tapSink) tapSink->beginStage();
        for (int i = 0; i < n; ++i) {
            const float l = bs.hp > 0 ? busEar.run(L[i], 0) : L[i], r = bs.hp > 0 ? busEar.run(R[i], 1) : R[i];
            const double x = std::max(std::fabs(l), std::fabs(r));
            double want = 0;
            if (x > under) { const double over = 20 * s88m::log10(x) - bs.thr; want = over > knee / 2 ? over * slope : slope * (over + knee / 2) * (over + knee / 2) / (2 * knee); }
            const double rest = autoRel ? std::max(0.0, want - busSlow) : want;
            busFast += (rest - busFast) * (rest > busFast ? up : down);
            if (busFast < 1e-9) busFast = 0;
            busLoud = want > 0 ? int(sr / 100) : std::max(0, busLoud - 1); // (10 ms over a wave's own zeros: still loud. A hit's tail is not)
            if (autoRel) { busSlow += busLoud > 0 && busFast > 0.01 ? busFast * slowUp : -busSlow * slowDown; if (busSlow < 1e-9) busSlow = 0; }
            else busSlow = 0;
            const double gr = busFast + busSlow;
            most = std::max(most, gr);
            busWet += wetStep; busMake += makeStep;
            const float cut = gr > 1e-4 ? float(s88m::pow(10.0, -gr / 20)) : 1.f;
            if (tapSink) tapSink->addSample1(TapGrSink::mixedDb(cut, busWet));
            const float g = 1 + busWet * (cut * busMake - 1);
            L[i] *= g; R[i] *= g;
        }
        busWet = wetTo; busMake = makeTo;
        st.busGr = bs.on ? float(most) : 0;
    } else st.busGr = 0;
    // ---------------------------------------------------------------- glue
    const float glue = clampf(m.glue, 0, 100) / 100;
    if (glue > 0) {
        const double thrBase[3] = { -6, -8, -14 };
        const double ratio = 1 + 1.5 * glue, knee = 6;
        float gNow[3], gStep[3];
        for (int b = 0; b < 3; ++b) { gNow[b] = float(s88m::pow(10.0, -glueGr[b] / 20)); gStep[b] = 0; }
        if (tapSink) tapSink->beginStage();
        for (int i0 = 0; i0 < n; i0 += 16) {
            const int cnt = std::min(16, n - i0);
            float band[3][2][16];
            double ms[3] = {};
            for (int i = 0; i < cnt; ++i)
                for (int c = 0; c < 2; ++c) {
                    // complementary bands: a 4th-order low under 200 Hz, a 4th-order high over 2.5 kHz, the middle the
                    // rest, so at unity gain the sum is the input exactly
                    const float x = c ? R[i0 + i] : L[i0 + i];
                    const float lo = lo1[1].run(lo1[0].run(x, c), c);
                    const float hi = mhi1[1].run(mhi1[0].run(x, c), c);
                    band[0][c][i] = lo;
                    band[1][c][i] = x - lo - hi;
                    band[2][c][i] = hi;
                    for (int b = 0; b < 3; ++b) ms[b] += double(band[b][c][i]) * band[b][c][i];
                }
            for (int b = 0; b < 3; ++b) {
                const double x = ms[b] / (2.0 * cnt);
                glueEnv[b] += (x - glueEnv[b]) * (x > glueEnv[b] ? glueAtt[b] : glueRel[b]);
                if (x == 0.0 && glueEnv[b] < 1e-12) glueEnv[b] = 0.0;
                const double db = glueEnv[b] > 1e-12 ? 10 * s88m::log10(glueEnv[b]) : -120;
                const double over = db - (thrBase[b] - 8 * glue);
                double gr = 0;
                if (over > knee / 2) gr = over * (1 - 1 / ratio);
                else if (over > -knee / 2) { const double y = over + knee / 2; gr = (1 - 1 / ratio) * y * y / (2 * knee); }
                glueGr[b] = std::min(4.0, gr);
                const float gT = float(s88m::pow(10.0, -glueGr[b] / 20));
                gStep[b] = (gT - gNow[b]) / float(cnt);
            }
            for (int i = 0; i < cnt; ++i) {
                float o[2] = { 0, 0 };
                for (int b = 0; b < 3; ++b) {
                    gNow[b] += gStep[b];
                    o[0] += band[b][0][i] * gNow[b];
                    o[1] += band[b][1][i] * gNow[b];
                }
                if (tapSink) tapSink->pushSample3(20 * s88m::log10(gNow[0]),
                                                  20 * s88m::log10(gNow[1]),
                                                  20 * s88m::log10(gNow[2]));
                L[i0 + i] = o[0];
                R[i0 + i] = o[1];
            }
        }
        for (int b = 0; b < 3; ++b) st.glueGr[b] = float(glueGr[b]);
    } else for (auto& g : st.glueGr) g = 0;
    // ---------------------------------------------------------------- the true-peak limiter
    const float ceil = m.limiter ? s88m::pow(10.f, (std::isfinite(m.ceiling) ? clampf(m.ceiling, -12, 0) : -1.f) / 20) : 1e9f;
    const int DL = MAX_LA + 2 * TP_HALF, delay = latency();
    float bpk = 0;
    for (int i = 0; i < n; ++i) bpk = std::max(bpk, std::max(std::fabs(L[i]), std::fabs(R[i])));
    // (and the block before's last samples, which this one's first windows still judge: a burst cut short went by unseen)
    float seen = bpk;
    for (auto& h : hist) seen = std::max(seen, h.loudest());
    // Lowering the ceiling or enabling the limiter also affects the audio already queued.
    if (m.limiter && ceil < lastCeil) {
        float waiting = 0;
        // Revisit the intervals already judged against the previous ceiling.
        // The last half-window will be judged normally as new samples arrive.
        for (const auto& channel : dly) {
            TruePeak::Line line;
            for (int k = delay + TP_HALF; k > 0; --k) {
                const float x = channel[(dw - k + DL) % DL];
                const float* w = line.push(x);
                if (k <= delay) waiting = std::max(waiting, std::fabs(x));
                if (k <= delay - TP_HALF + 1)
                    waiting = std::max(waiting, TruePeak::between(*tpTaps, w, ceil));
            }
        }
        if (waiting > ceil) {
            const float t = std::min(float(std::min(relG, relSlow)), ceil / waiting);
            for (int j = 0; j < lookahead; ++j) { minQ[j] = t; box[j] = t; }
            boxSum = double(t) * lookahead; relG = t; relSlow = t; limHold = limHoldN; sinceLow = 0;
        }
    }
    lastCeil = ceil;
    const bool easy = seen * tpTaps->most < ceil; // no peak between samples as low as these can reach it, whatever they do
    float gMin = 1;
    if (tapSink && m.limiter) tapSink->beginStage();
    for (int i = 0; i < n; ++i) {
        float pk = 0;
        const float in[2] = { L[i], R[i] };
        for (int c = 0; c < 2; ++c) {
            const float* w = hist[c].push(in[c]);
            // (every pair of samples: a bright, loud sound peaks well over the ceiling between two samples well under it)
            if (!easy) pk = std::max(pk, TruePeak::between(*tpTaps, w, ceil));
            dly[c][dw] = in[c];
        }
        const float t = pk > ceil ? ceil / pk : 1.f;
        minQ[qw] = t;
        if (++qw >= lookahead) qw = 0;
        if (t < 1) sinceLow = 0; else if (sinceLow <= 2 * lookahead) ++sinceLow;
        float h = 1;
        if (sinceLow < lookahead) for (int j = 0; j < lookahead; ++j) h = std::min(h, minQ[j]);
        relG = h < relG ? h : relG + (h - relG) * relK;
        if (relG > 0.99999f) relG = 1;
        if (h < 1.f) limHold = limHoldN;
        else if (limHold > 0) --limHold;
        if (h < 1.f && relG < relSlow) relSlow += (relG - relSlow) * slowAtkK;
        else if (limHold == 0) relSlow += (relG - relSlow) * slowRelK;
        if (relSlow > 0.99999) relSlow = 1;
        const float release = float(std::min(relG, relSlow));
        boxSum += double(release) - box[bw];
        box[bw] = release;
        if (++bw >= lookahead) bw = 0;
        const float g = std::min(1.f, float(boxSum / lookahead));
        if (tapSink && m.limiter) {
            const float grDb = g < 0.99999f ? 20.f * s88m::log10(std::max(1e-5f, g)) : 0.f;
            tapSink->addSample1(grDb);
            if (tapSink->wantHits) {
                if (tapHitArmed && grDb < -0.5f) {
                    tapSink->pushHit(i, clampf(-grDb / 18.f, 0.f, 1.f));
                    tapHitArmed = false;
                } else if (!tapHitArmed && grDb > -0.15f) {
                    tapHitArmed = true;
                }
            }
        }
        const int rd = (dw - delay + DL) % DL;
        if (++dw >= DL) dw = 0;
        L[i] = dly[0][rd] * g;
        R[i] = dly[1][rd] * g;
        gMin = std::min(gMin, g);
    }
    if (std::fabs(boxSum - lookahead) < 1e-3 && relG == 1.0 && relSlow == 1.0 && sinceLow > 2 * lookahead) boxSum = lookahead; // no drift while idle
    const float grMax = -20 * s88m::log10(std::max(gMin, 1e-6f));
    limGr = std::max(grMax, limGr * s88m::pow(0.5f, float(n) / float(sr * 0.1)));
    st.limiterGr = limGr;
    // ---------------------------------------------------------------- tape, after the limiter, 6 dB under its knee
    // It came before the limiter, a cubic clip that tops out at full scale, and the leveller's trim (RIVER's +16 dB)
    // drove the bus 13 dB into it: every peak clipped (its residual -6 dB of the signal on RIVER), the voices' worst
    // (Paul: "Choir voices now distort -- even lower volumes": a fader did not take the song's trim off). Now the
    // limiter keeps the peaks, and the tape colours what it lets through: driven 6 dB under its knee (a sine at the
    // ceiling: -28 dB of residual at TAPE 20; a sine 12 dB under it: -50), its output never above its input.
    const float tape = clampf(m.tape, 0, 100) / 100;
    if (tape > 0) {
        constexpr float HR = 0.5f; // the headroom: the bus at -6 dB into the tape, back up after
        const float d = (1 + 1.5f * tape) * HR, bias = 0.05f * tape, r0 = resid(bias);
        double eIn = 0, eRes = 0;
        for (int c = 0; c < 2; ++c) {
            float* x = c ? R : L;
            for (int i = 0; i < n; ++i) {
                const double s = S;
                auto residFd = [s](double z) {
                    const double v = std::fabs(z / s);
                    return s * s * (v <= 1.0 ? v * v * 0.5 - v * v * v * v / 12.0 : (2.0 / 3.0) * v - 0.25) - z * z * 0.5;
                };
                const double u = double(x[i]) * d + bias, u1 = double(tapeU1[c]);
                const double du = u - u1;
                const float r = std::fabs(du) > 1e-6 ? float((residFd(u) - residFd(u1)) / du) : resid(float(0.5 * (u + u1)));
                tapeU1[c] = float(u);
                // (r0 takes the bias's own offset off; what DC the bias leaves with the signal is some 50 dB down: no
                // high-pass after the limiter, which would lift its peaks)
                eIn += double(x[i]) * x[i];
                eRes += double(r - r0) * (r - r0) / (d * d);
                x[i] += (r - r0) / d;
                if (std::fabs(x[i]) < 1e-20f) x[i] = 0; // (no denormals out of a dying tail)
            }
        }
        st.tapeDb = eIn > 1e-12 ? float(10 * s88m::log10(eRes / eIn + 1e-12)) : -100.f;
    } else st.tapeDb = -100;
    // ---------------------------------------------------------------- the DAC
    if (m.bits < 16) {
        const float lsb = std::ldexp(1.f, -(std::clamp(m.bits, 4, 15) - 1));
        for (int c = 0; c < 2; ++c) {
            float* x = c ? R : L;
            float* e = err[c];
            for (int i = 0; i < n; ++i) {
                if (m.dither) {
                    const float v = x[i] - 1.6f * e[0] + 0.64f * e[1]; // noise shaped (1 - 0.8 z^-1)^2: up, out of the middle
                    rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5;
                    const float r1 = float(rs & 0xFFFF) / 65536.f, r2 = float(rs >> 16) / 65536.f;
                    const float q = std::round(v / lsb + (r1 - r2)) * lsb; // TPDF, one LSB peak
                    e[1] = e[0];
                    e[0] = clampf(q - v, -2 * lsb, 2 * lsb);
                    x[i] = clampf(q, -1, 1);
                } else x[i] = clampf(std::round(x[i] / lsb) * lsb, -1, 1);
            }
        }
    }
    // ---------------------------------------------------------------- meters: true peak and loudness
    float tp = 0;
    for (int i = 0; i < n; ++i) {
        const float in[2] = { L[i], R[i] };
        double e = 0;
        for (int c = 0; c < 2; ++c) {
            const float* w = oHist[c].push(in[c]);
            tp = std::max(tp, std::fabs(in[c]));
            // the output's interpolated peaks, where they could beat the loudest so far (a meter, not the limiter)
            if (std::max(std::fabs(w[TP_HALF - 1]), std::fabs(w[TP_HALF])) * tpTaps->most > std::max(tp, tpBins[tpBin]))
                tp = std::max(tp, TruePeak::between(*tpTaps, w, std::max(tp, tpBins[tpBin])));
            const double k = kHp.run(kShelf.run(in[c], c), c);
            e += k * k;
        }
        kE += e;
        if (++kN >= hop) {
            hops[hopW] = kE / hop;
            hopW = (hopW + 1) % 30;
            ++hopsSeen;
            kE = 0; kN = 0;
            double m4 = 0, m30 = 0;
            const int n30 = std::min(30, hopsSeen);
            for (int j = 0; j < n30; ++j) { const double v = hops[(hopW - 1 - j + 60) % 30]; m30 += v; if (j < 4) m4 += v; }
            const float mom = lk(m4 / std::min(4, hopsSeen));
            st.lufsM = mom;
            st.lufsS = lk(m30 / n30);
            if (hopsSeen >= 4 && mom > -70) histCount[std::clamp(int((mom + 70) * 10), 0, HIST - 1)]++;
            // integrated: the blocks above -70, then above 10 LU under their mean
            double sum = 0; uint64_t cnt = 0;
            for (int b = 0; b < HIST; ++b) if (histCount[b]) { sum += histCount[b] * s88m::pow(10.0, (b * 0.1 - 70 + 0.05 + 0.691) / 10); cnt += histCount[b]; }
            if (cnt) {
                const float rel = lk(sum / double(cnt)) - 10;
                const int from = std::clamp(int((rel + 70) * 10), 0, HIST);
                sum = 0; cnt = 0;
                for (int b = from; b < HIST; ++b) if (histCount[b]) { sum += histCount[b] * s88m::pow(10.0, (b * 0.1 - 70 + 0.05 + 0.691) / 10); cnt += histCount[b]; }
                st.lufsI = cnt ? lk(sum / double(cnt)) : -100.f;
            }
        }
    }
    tpBins[tpBin] = std::max(tpBins[tpBin], tp);
    tpHoldN += n;
    if (tpHoldN >= int(sr * 0.1)) { tpHoldN = 0; tpBin = (tpBin + 1) % 30; tpBins[tpBin] = 0; }
    tpHold = 0;
    for (float x : tpBins) tpHold = std::max(tpHold, x);
    st.truePeak = tpHold > 1e-9f ? 20 * s88m::log10(tpHold) : -100.f;
    // ---------------------------------------------------------------- the phase meter (section 35): the correlation of
    // the left and the right (+1 mono, 0 unrelated, -1 out of phase: what a mono radio cancels), and the mid's and the
    // side's level, each over 300 ms
    {
        double lr = 0, ll = 0, rr = 0;
        for (int i = 0; i < n; ++i) { lr += double(L[i]) * R[i]; ll += double(L[i]) * L[i]; rr += double(R[i]) * R[i]; }
        const double a = 1 - s88m::exp(-double(n) / (0.3 * sr));
        cLR += (lr / n - cLR) * a; cLL += (ll / n - cLL) * a; cRR += (rr / n - cRR) * a;
        const double den = std::sqrt(cLL * cRR);
        st.corr = den > 1e-12 ? float(std::clamp(cLR / den, -1.0, 1.0)) : 1.f;
        const double mid = (cLL + cRR + 2 * cLR) / 4, side = std::max(0.0, (cLL + cRR - 2 * cLR) / 4);
        st.midDb = mid > 1e-12 ? float(10 * s88m::log10(mid)) : -100.f;
        st.sideDb = side > 1e-12 ? float(10 * s88m::log10(side)) : -100.f;
        if (cLL < 1e-30) cLL = 0;
        if (cRR < 1e-30) cRR = 0;
        if (std::fabs(cLR) < 1e-30) cLR = 0;
    }
    // (nor stays in it: the meters' filters, left in the smallest floats by a silence, cost ten times what they do on a sound)
    for (Biquad* q : { &kShelf, &kHp }) for (int c = 0; c < 2; ++c) { if (std::fabs(q->z1[c]) < 1e-30) q->z1[c] = 0; if (std::fabs(q->z2[c]) < 1e-30) q->z2[c] = 0; }
    // nothing denormal leaves the master (the filters' tails die away into the smallest floats otherwise)
    for (int i = 0; i < n; ++i) { if (std::fabs(L[i]) < 1e-25f) L[i] = 0; if (std::fabs(R[i]) < 1e-25f) R[i] = 0; }
}

} // namespace s88
