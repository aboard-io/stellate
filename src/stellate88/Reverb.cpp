#include "MixConst.h"
#include "Reverb.h"
#include "Tempo.h"
#include "FxMath.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

namespace {
// the network's delay lengths (ms at size 1), mutually prime in samples at the usual rates, spread over an octave
constexpr double LINE_MS[8] = { 31.71, 37.11, 41.43, 47.27, 53.83, 59.41, 66.97, 73.53 };
constexpr double DIF_MS[2][4] = { { 4.771, 3.595, 12.73, 9.307 }, { 4.311, 3.833, 11.97, 9.893 } };
constexpr float INJ_SIGN[8] = { 1, 1, -1, -1, 1, -1, -1, 1 };
constexpr float OUT_L[8] = { 1, -1, 1, -1, 1, -1, 1, -1 }, OUT_R[8] = { 1, 1, -1, -1, 1, 1, -1, -1 };
constexpr double LAP_MS[8] = { 3.07, 4.43, 5.51, 6.79, 7.93, 9.11, 10.37, 11.71 };
constexpr double LFO_HZ[8] = { 0.31, 0.47, 0.59, 0.73, 0.83, 0.97, 1.13, 1.29 };
} // namespace

// ====================================================================== the reverbs
void Reverb::prepare(double rate) {
    sr = rate;
    for (auto& d : pre) d.init(size_t(sr * 0.25));
    for (auto& c : dif) for (auto& d : c) d.init(size_t(sr * 0.05));
    for (auto& d : line) d.init(size_t(sr * 0.2));
    for (auto& d : lap) d.init(size_t(sr * 0.03));
    for (auto& d : er) d.init(size_t(sr * 0.08));
    shim.init(size_t(sr * 0.2));
    shimR.init(size_t(sr * 0.2));
    shimLp.lowpass(7000, 0.7, sr);
    for (int k = 0; k < N; ++k) {
        rotC[k] = float(s88m::cos(2 * PI * LFO_HZ[k] / sr));
        rotS[k] = float(s88m::sin(2 * PI * LFO_HZ[k] / sr));
    }
    inHpK = float(1 - s88m::exp(-2 * PI * 25 / sr));
    shimHp.highpass(350, 0.7, sr);
    reset();
}

void Reverb::reset() {
    for (auto& d : pre) d.clear();
    for (auto& c : dif) for (auto& d : c) d.clear();
    for (auto& d : line) d.clear();
    for (auto& d : lap) d.clear();
    for (auto& d : er) d.clear();
    shim.clear();
    shimHp.reset();
    shimR.clear();
    shimLp.reset();
    shimPhR = 0.25; // (the right's grains between the left's)
    shimFbR = 0;
    for (int k = 0; k < N; ++k) { lpz[k] = 0; lfoC[k] = float(s88m::cos(k * 0.77)); lfoS[k] = float(s88m::sin(k * 0.77)); }
    inHp[0] = inHp[1] = 0;
    shimFb = 0;
    shimPh = 0;
    gate = gateEnv = gateSlow = gateTimer = 0;
}

void Reverb::restart() {
    for (int k = 0; k < N; ++k) { lfoC[k] = float(s88m::cos(k * 0.77)); lfoS[k] = float(s88m::sin(k * 0.77)); }
    shimPh = 0; shimPhR = 0.25;
}

void Reverb::set(int t, const float* p) {
    if (t != type) reset();
    type = t;
    // the old network's lengths in seconds (engine.js convolved with noise bursts this long), kept for the ranges
    double secs, size, rt60, hf, difScale = 1, mod = 0.00028;
    difG = 0.62;
    early = 0;
    gated = false;
    shimAmt = 0;
    switch (type) {
    case FX_PLATE:
        secs = 0.6 + p[0] * 3.4; size = 0.62; rt60 = secs * 0.53; hf = 1 - p[1] * 0.8;
        preLen = p[2] * 0.1 * sr; difG = 0.72; difScale = 1.4; mod = 0.0002;
        wet = 0.80;
        break;
    case FX_ROOM:
        secs = 0.2 + p[0] * 1.2; size = 0.34 + p[0] * 0.4; rt60 = secs * 0.42; hf = 1 - p[1] * 0.8;
        preLen = (0.004 + (1 - p[2]) * 0.01) * sr; early = p[2]; mod = 0.00012;
        wet = 0.44;
        break;
    case FX_GATED:
        secs = 0.12 + p[0] * 0.5; size = 0.5; rt60 = 1.6; hf = 1 - p[2] * 0.8;
        preLen = 0.004 * sr; difG = 0.3 + p[1] * 0.45; mod = 0.00012; gated = true;
        wet = 1.25;
        break;
    case FX_SHIMMER:
        secs = 1 + p[0] * 5; size = 0.8 + p[0] * 0.7; rt60 = secs * 0.535; hf = 1 - p[2] * 0.8;
        preLen = 0.02 * sr; shimAmt = p[1] * 0.62; difG = 0.7; difScale = 1.5;
        mod = 0.00085; // (the lines sway three times as far as HALL's: a chorused tail)
        wet = 0.74;
        break;
    default: // HALL
        secs = 1 + p[0] * 5; size = 0.8 + p[0] * 0.7; rt60 = secs * 0.535; hf = 1 - p[2] * 0.8;
        preLen = std::max(1.0, p[1] * 0.2 * sr); difG = 0.7; difScale = 1.5;
        wet = 0.717;
        break;
    }
    preLen = std::max(1.0, preLen);
    width = 0.5 + p[3] * 0.5;
    gateLen = secs * sr; gateFall = s88m::exp(-1 / (0.05 * sr)); gateRise = 1 - s88m::exp(-1 / (0.03 * sr)); gateRest = 1 - s88m::exp(-1 / (0.15 * sr));
    modDepth = mod * sr;
    for (int k = 0; k < N; ++k) {
        len[k] = std::min(LINE_MS[k] * size * 0.001 * sr, double(line[k].buf.size()) - modDepth * 2 - 8);
        lapLen[k] = std::min(LAP_MS[k] * size * 0.001 * sr, double(lap[k].buf.size()) - 4);
    }
    decay(rt60, hf);
    for (int c = 0; c < 2; ++c) for (int k = 0; k < 4; ++k) difLen[c][k] = DIF_MS[c][k] * difScale * 0.001 * sr;
    for (int k = 0; k < 8; ++k) { // ROOM's walls: taps from 3 ms to 40 ms (scaled by the size), falling off
        erTap[k] = (3 + k * k * 0.55 + k * 1.7) * 0.001 * sr * (0.6 + size);
        erGain[k] = s88m::pow(0.82, k) * (k & 1 ? -0.55 : 0.6);
    }
}

// Independent geometry and decay for the lab. The host supplies the wait,
// early path and stereo width. Keep the line gains below one at both ends.
void Reverb::tune(double size, double diffusion, double drift, double low, double high) {
    preLen=1; early=0; width=1;
    difG=.32+.43*diffusion;
    modDepth=(.00012+.001*drift)*sr;
    for(int k=0;k<N;k++) {
        len[k]=LINE_MS[k]*size*.001*sr;
        lapLen[k]=LAP_MS[k]*size*.001*sr;
    }
    decay(low,high/low);
}

void Reverb::decay(double rt60, double hf) {
    for (int k = 0; k < N; ++k) {
        const double loop = len[k] + lapLen[k]; // the whole loop, its allpass included
        const double gd = s88m::pow(10.0, -3 * loop / (rt60 * sr)), gh = s88m::pow(10.0, -3 * loop / (rt60 * std::max(0.08, hf) * sr));
        gDc[k] = float(gd);
        pole[k] = float((gd - gh) / (gd + gh));
    }
}

void Reverb::process(const float* inL, const float* inR, float* outL, float* outR, int n, bool endBlock) {
    const float sc = 0.35355339f; // 1/sqrt(8): the Hadamard matrix, orthonormal
    const float wv = float(wet), wd = float(width);
    // the taps that do not move, and each line's share of what comes in: set() has them, for the block
    const DelayLine::Still preAt[2] = { pre[0].still(preLen), pre[1].still(preLen) };
    DelayLine::Still difAt[2][4], lapAt[N], erAt[8];
    for (int c = 0; c < 2; ++c) for (int k = 0; k < 4; ++k) difAt[c][k] = dif[c][k].still(difLen[c][k]);
    if (early > 0) for (int k = 0; k < 8; ++k) erAt[k] = er[k & 1].still(erTap[k]);
    float in[N];
    for (int k = 0; k < N; ++k) { lapAt[k] = lap[k].still(lapLen[k]); in[k] = gDc[k] * (1 - pole[k]); }
    for (int i = 0; i < n; ++i) {
        pre[0].push(inL[i]);
        pre[1].push(inR[i]);
        float x[2] = { pre[0].tap(preAt[0]), pre[1].tap(preAt[1]) };
        for (int c = 0; c < 2; ++c) { inHp[c] += (x[c] - inHp[c]) * inHpK; x[c] -= inHp[c]; }
        float erL = 0, erR = 0;
        if (early > 0) {
            er[0].push(x[0]);
            er[1].push(x[1]);
            for (int k = 0; k < 8; ++k) {
                const float a = er[k & 1].tap(erAt[k]) * float(erGain[k]);
                if (k & 1) erR += a; else erL += a;
            }
        }
        if (shimAmt > 0) { // each side's tail an octave up (the right 8 cents sharper), grains of 100 ms
            shim.push(shimLp.run(shimHp.run(shimFb, 0), 0));
            shimR.push(shimLp.run(shimHp.run(shimFbR, 1), 1));
            const double W = sr * 0.1, WR = W * 1.0046; // (a grain read at twice speed rises an octave; the right's a little longer: sharper)
            shimPh += 1.0 / W; if (shimPh >= 1) shimPh -= 1;
            shimPhR += 1.0 / WR; if (shimPhR >= 1) shimPhR -= 1;
            double o = 0, orr = 0;
            for (int h = 0; h < 2; ++h) {
                double ph = shimPh + h * 0.5, pr = shimPhR + h * 0.5;
                ph -= std::floor(ph); pr -= std::floor(pr);
                o += shim.tap((1 - ph) * W + 2) * s88m::sin(PI * ph);
                orr += shimR.tap((1 - pr) * WR + 2) * s88m::sin(PI * pr);
            }
            x[0] += padeTanh(float(o * shimAmt) * 1.5f) * (1 / 1.5f); // a soft limit: the loop cannot run away
            x[1] += padeTanh(float(orr * shimAmt) * 1.5f) * (1 / 1.5f);
        }
        if (gated) { // the gate opens on a hit and holds for the gate time
            const double a = std::fabs(0.5 * (x[0] + x[1]));
            // (a hit is the level well over what it has lately been: a drum, and a chord or a voice that swells in too)
            gateEnv = std::max(a, gateEnv * gateFall);
            gateSlow += (gateEnv - gateSlow) * (gateEnv > gateSlow ? gateRise : gateRest);
            const bool onset = gateEnv > 0.003 && gateEnv > gateSlow * 1.6;
            if (onset) gateTimer = gateLen;
            const double tg = gateTimer > 0 ? 1.0 : 0.0;
            gateTimer -= 1;
            gate += (tg - gate) * (tg > gate ? 0.05 : 0.004);
        }
        const float g = float(difG);
        for (int c = 0; c < 2; ++c) // the input diffuser
            for (int k = 0; k < 4; ++k) {
                const float d = dif[c][k].tap(difAt[c][k]);
                const float v = x[c] + g * d;
                dif[c][k].push(v);
                x[c] = d - g * v;
            }
        float y[N], late[N], v[N];
        for (int k = 0; k < N; ++k) { // the line's quadrature LFO turns a little each sample
            const float c0 = lfoC[k], s0 = lfoS[k];
            lfoC[k] = c0 * rotC[k] - s0 * rotS[k];
            lfoS[k] = s0 * rotC[k] + c0 * rotS[k];
        }
        for (int k = 0; k < N; ++k) { y[k] = line[k].tap(len[k] + modDepth * (1.0 + lfoS[k])); late[k] = lap[k].tap(lapAt[k]); }
        for (int k = 0; k < N; ++k) { // the line's own allpass, and its damping
            v[k] = y[k] + lapG * late[k];
            y[k] = lpz[k] = in[k] * (late[k] - lapG * v[k]) + pole[k] * lpz[k];
        }
        for (int k = 0; k < N; ++k) lap[k].push(v[k]);
        float L = 0, R = 0;
        for (int k = 0; k < N; ++k) { L += y[k] * OUT_L[k]; R += y[k] * OUT_R[k]; }
        // the feedback: a fast Walsh-Hadamard transform
        float h[N];
        for (int k = 0; k < N; ++k) h[k] = y[k];
        for (int s = 1; s < N; s <<= 1)
            for (int a = 0; a < N; a += 2 * s)
                for (int b = a; b < a + s; ++b) { const float u = h[b], upper = h[b + s]; h[b] = u + upper; h[b + s] = u - upper; }
        for (int k = 0; k < N; ++k) line[k].push(h[k] * sc + x[k & 1] * INJ_SIGN[k] * 0.5f);
        L = L * sc + erL * float(early);
        R = R * sc + erR * float(early);
        const float mid = (L + R) * 0.5f, side = (L - R) * 0.5f * wd;
        float ol = (mid + side) * wv, orr = (mid - side) * wv;
        if (gated) { ol *= float(gate); orr *= float(gate); }
        shimFb = ol; shimFbR = orr;
        outL[i] = ol;
        outR[i] = orr;
    }
    if (!endBlock) return;
    // keep the oscillators on the unit circle and the filters out of denormals
    for (int k = 0; k < N; ++k) {
        const float m = 1.5f - 0.5f * (lfoC[k] * lfoC[k] + lfoS[k] * lfoS[k]);
        lfoC[k] *= m; lfoS[k] *= m;
        if (std::fabs(lpz[k]) < 1e-20f) lpz[k] = 0;
    }
    if (std::fabs(inHp[0]) < 1e-20f) inHp[0] = 0;
    if (std::fabs(inHp[1]) < 1e-20f) inHp[1] = 0;
}

// ====================================================================== REVERSE
void Reverse::prepare(double rate) {
    sr = rate;
    for (auto& d : line) d.init(size_t(sr * 1.1));
    for (auto& c : dif) for (auto& d : c) d.init(size_t(sr * 0.03));
    for (auto& c : post) for (auto& d : c) d.init(size_t(sr * 0.01));
    hpK = float(1 - s88m::exp(-2 * PI * 120 / sr));
    for (int c = 0; c < 2; ++c) {
        for (int k = 0; k < 4; ++k) difLen[c][k] = DIF_MS[c][k] * 0.45 * 0.001 * sr; // (a short smear: the burst stops at the gate)
        postLen[c][0] = (c ? 2.13 : 1.71) * 0.001 * sr;
        postLen[c][1] = (c ? 3.37 : 2.89) * 0.001 * sr;
    }
    reset();
}

void Reverse::reset() {
    for (auto& d : line) d.clear();
    for (auto& c : dif) for (auto& d : c) d.clear();
    for (auto& c : post) for (auto& d : c) d.clear();
    lpz[0] = lpz[1] = hpz[0] = hpz[1] = 0;
}

void Reverse::set(const float* p) {
    const double T = (0.15 + p[0] * 0.85) * sr; // the gate
    difG = 0.4f + p[1] * 0.3f;
    lpK = float(1 - s88m::exp(-2 * PI * (16000 - p[2] * 13500) / sr));
    width = 0.4f + p[3] * 0.6f;
    // the taps: spread over the gate (each side its own, fixed, scatter), each louder than the one before; the sum's
    // energy held, so a long gate is no louder than a short one
    double energy = 0;
    for (int c = 0; c < 2; ++c)
        for (int k = 0; k < TAPS; ++k) {
            const double jit = double((uint32_t(k * 2654435761u + c * 40503u) >> 8) % 1000) / 1000 - 0.5; // -0.5..0.5, fixed
            tap[c][k] = size_t(std::clamp(std::lround(T * (k + 0.5 + 0.7 * jit) / TAPS), 2L, long(line[c].buf.size()) - 4));
            const double g = s88m::pow((k + 1.0) / TAPS, 2.2) * (k & 1 ? -1 : 1);
            gain[c][k] = float(g);
            energy += g * g;
        }
    const float norm = float(1.25 / std::sqrt(energy / 2));
    for (int c = 0; c < 2; ++c) for (int k = 0; k < TAPS; ++k) gain[c][k] *= norm;
}

void Reverse::process(const float* inL, const float* inR, float* outL, float* outR, int n) {
    const float g = difG;
    for (int i = 0; i < n; ++i) {
        float x[2] = { inL[i], inR[i] }, y[2];
        for (int c = 0; c < 2; ++c) {
            hpz[c] += (x[c] - hpz[c]) * hpK; // (no rumble, no DC)
            lpz[c] += (x[c] - hpz[c] - lpz[c]) * lpK;
            float v = lpz[c];
            for (int k = 0; k < 4; ++k) { // the diffuser: a smear, not an echo
                const float dd = dif[c][k].tap(difLen[c][k]);
                const float u = v + g * dd;
                dif[c][k].push(u);
                v = dd - g * u;
            }
            line[c].push(v);
            float acc = 0;
            for (int k = 0; k < TAPS; ++k) acc += line[c].at(tap[c][k]) * gain[c][k];
            for (int k = 0; k < 2; ++k) { // and after the taps, so each is a cloud
                const float dd = post[c][k].tap(postLen[c][k]);
                const float u = acc + 0.6f * dd;
                post[c][k].push(u);
                acc = dd - 0.6f * u;
            }
            y[c] = acc;
        }
        const float m = (y[0] + y[1]) * 0.5f, sd = (y[0] - y[1]) * 0.5f * width;
        outL[i] = m + sd;
        outR[i] = m - sd;
    }
    for (int c = 0; c < 2; ++c) { if (std::fabs(lpz[c]) < 1e-20f) lpz[c] = 0; if (std::fabs(hpz[c]) < 1e-20f) hpz[c] = 0; }
}

// ====================================================================== the echoes
void Echo::prepare(double rate, double secs) {
    sr = rate;
    for (auto& d : dl) d.init(size_t(sr * secs));
    reset();
}

void Echo::reset() {
    for (auto& d : dl) d.clear();
    lp.reset(); hp.reset(); bump.reset();
    now = -1;
    stand.reset();
    wowPh[0] = wowPh[1] = flPh[0] = flPh[1] = 0;
    drift = driftT = 0;
    rs = 0x9E3779B9u; // (the tape's wander from where a new one starts)
}

void Echo::restart() {
    wowPh[0] = wowPh[1] = flPh[0] = flPh[1] = 0;
    drift = driftT = 0;
    rs = 0x9E3779B9u;
}

double Echo::timeAt(double tempo) const {
    const double most = std::min(double(dl[0].buf.size()), std::floor(sr*3.1)+4) - 8 - sr * 0.02;
    return sync ? beatFits(60.0 / tempo * ECHO_SYNC_BEATS[std::clamp(div, 0, numEchoSync - 1)] * sr, most) : std::min((0.06 + p[0] * 0.9) * sr, most);
}

void Echo::set(int t, const float* np, int newSync, int newDiv, double tempo) {
    if (t != type) reset();
    type = t;
    for (int i = 0; i < 4; ++i) p[i] = np[i];
    sync = newSync; div = newDiv; bpm = tempo;
    hp.highpass(type == FX_TAPE ? 90 : 45, 0.6, sr);
    bumpG = 0;
    switch (type) {
    case FX_TAPE:
        lp.lowpass(1200 + p[2] * 7000, 0.6, sr);
        fb = p[1] * float(TAPE_FB_SCALE);
        wowD = (0.0005 + p[3] * 0.003) * sr;
        flD = (0.0001 + p[3] * 0.0004) * sr;
        satDrive = 1.3f; bias = 0.06f;
        bump.lowpass(110, 1.2, sr); bumpG = 0.18f; // the playback head's bump
        break;
    case FX_PINGPONG:
        lp.lowpass(1500 + p[2] * 14000, 0.75, sr);
        fb = p[1] * float(ECHO_FB_SCALE);
        wowD = 0.0003 * sr; flD = 0.00003 * sr; // a well-kept machine: a breath of wow
        satDrive = 1.0f; bias = 0;
        break;
    default: // ECHO
        lp.lowpass(1500 + p[2] * 14000, 0.75, sr);
        fb = p[1] * float(ECHO_FB_SCALE);
        wowD = p[3] * 0.004 * sr;
        flD = (0.00003 + p[3] * 0.00012) * sr;
        satDrive = 1.0f; bias = 0;
        break;
    }
}

float Echo::tape(float x, int c) {
    float y = lp.run(x, c);
    if (type == FX_TAPE) { // the tape's band and the playback head's bump, then a biased head's saturation (even harmonics)
        y = hp.run(y, c);
        y += bump.run(y, c) * bumpG;
        return (padeTanh(y * satDrive + bias) - padeTanh(bias)) / satDrive;
    }
    // ECHO, PING-PONG: a gentle cubic saturation in the loop (unity for small signals, 2/3 at full scale and past it)
    const float v = y < -1.5f ? -1.5f : y > 1.5f ? 1.5f : y;
    return v - v * v * v * (4.f / 27);
}

void Echo::process(const float* inL, const float* inR, float* outL, float* outR, int n) {
    // the tempo moved: a second read head at the new place, and the old one fades out (TempoStand), the pitch as it was. The
    // TAPE ECHO is a tape, whose motor runs up or down to the new time and bends what is on it. TIME turned by hand bends all three
    if (stand.aim(bpm, n, sr) && now >= 0 && type != FX_TAPE) { old = now; now *= timeAt(stand.now) / timeAt(stand.was); }
    target = timeAt(type == FX_TAPE ? bpm : stand.now);
    if (now < 0) now = target;
    const double glide = type == FX_TAPE ? 0.0002 : 0.0005;
    const double wowHz = type == FX_TAPE ? 0.55 : type == FX_PINGPONG ? 0.3 : 0.4;
    const float xl = (-p[3] + 1) * float(PI) / 4, xr = (p[3] + 1) * float(PI) / 4; // PING-PONG: equal-power pans of the two taps
    const float lc = s88m::cos(xl), rc = s88m::cos(xr), ls = s88m::sin(xl), rs_ = s88m::sin(xr);
    for (int i = 0; i < n; ++i) {
        now += (target - now) * glide; // a new time glides (a tape speeding up or slowing down) instead of clicking
        wowPh[0] += wowHz / sr; if (wowPh[0] >= 1) wowPh[0] -= 1;
        wowPh[1] += 0.83 / sr; if (wowPh[1] >= 1) wowPh[1] -= 1;
        flPh[0] += 6.3 / sr; if (flPh[0] >= 1) flPh[0] -= 1;
        flPh[1] += 9.7 / sr; if (flPh[1] >= 1) flPh[1] -= 1;
        if (type == FX_TAPE) { // the tape's speed wanders
            if (--driftT <= 0) { rs = rs * 1664525u + 1013904223u; driftT = sr * 0.1; }
            drift += ((float(rs >> 8) / float(1 << 24)) * 2 - 1 - drift) * 2e-4;
        }
        const double wow = sin2pi(wowPh[0]) * (type == FX_TAPE ? 0.75 : 1.0) + (type == FX_TAPE ? 0.25 * sin2pi(wowPh[1]) + 0.3 * drift : 0.0);
        const double fl = sin2pi(flPh[0]) + 0.4 * sin2pi(flPh[1]);
        const double off = wowD * (1 + wow) + flD * (1 + fl), d = now + off;
        const float past = type != FX_TAPE && stand.two() ? stand.old() : 0.f;
        const auto head = [&](int c) { const float x = dl[c].tap(d); return past > 0 ? x + (dl[c].tap(old + off) - x) * past : x; };
        if (type == FX_PINGPONG) {
            const float mono = (inL[i] + inR[i]) * 0.5f;
            const float l = tape(head(0), 0), r = tape(head(1), 1);
            dl[0].push(mono + r * fb);
            dl[1].push(l * fb);
            outL[i] = l * lc + r * rc;
            outR[i] = l * ls + r * rs_;
        } else {
            const float yl = tape(head(0), 0), yr = tape(type == FX_TAPE ? dl[1].tap(d * 1.003) : head(1), 1);
            if (type == FX_TAPE) { // the record head saturates too
                dl[0].push(padeTanh(inL[i] * 0.9f + yl * fb));
                dl[1].push(padeTanh(inR[i] * 0.9f + yr * fb));
            } else {
                dl[0].push(inL[i] + yl * fb);
                dl[1].push(inR[i] + yr * fb);
            }
            outL[i] = yl;
            outR[i] = yr;
        }
    }
}

} // namespace s88
