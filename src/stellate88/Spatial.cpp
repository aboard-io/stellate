// PLACE (Spatial.h; docs/STELLATE88.md section 67): the parametric head and the speakers' phase-and-delay positioning.
#include "Spatial.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
constexpr double PI_D = 3.14159265358979323846, DEG = PI_D / 180;
// a one-pole low-pass's coefficients at hz (bilinear), into a One's b0, b1, a1
template <class O> void lowpass(O& o, double hz, double sr) {
    const double K = s88m::tan(PI_D * std::min(hz, 0.45 * sr) / sr);
    o.b0 = float(K / (1 + K)); o.b1 = o.b0; o.a1 = float((K - 1) / (1 + K));
}
} // namespace

double Spatial::itdOf(double az, double el) {
    const double x = s88m::sin(az * DEG) * s88m::cos(el * DEG); // (the lateral part: the right of the head positive)
    const double th = s88m::asin(std::clamp(x, -1.0, 1.0));
    return HEAD / C * (th + s88m::sin(th));
}

double Spatial::shadowOf(double a) { // the rigid sphere's high gain: 2 on the ear's axis, 0.1 at 150 degrees, back up a little behind
    const double amin = 0.1, tmin = 150;
    return (1 + amin / 2) + (1 - amin / 2) * s88m::cos(std::clamp(a, 0.0, 180.0) / tmin * PI_D);
}

double Spatial::earAngle(double az, double el, bool right) {
    const double x = s88m::sin(az * DEG) * s88m::cos(el * DEG);
    return (PI_D / 2 - s88m::asin(std::clamp(right ? x : -x, -1.0, 1.0))) / DEG;
}

double Spatial::notchHzOf(double el) { return 8000 * s88m::exp2(el / 120.0); }

double Spatial::airHzOf(double dist) { return dist <= 4 ? 20000 : 20000 * s88m::pow(4 / dist, 0.7); }

void Spatial::prepare(double rate) {
    sr = rate;
    line.assign(size_t((50 / C + 0.004) * rate) + 64, 0.f);
    reset();
}

void Spatial::reset() {
    std::fill(line.begin(), line.end(), 0.f);
    w = 0;
    for (One* o : { &shL, &shR, &airLp, &xLp, &backL, &backR }) o->x1 = o->y1 = 0;
    ntL.z1 = ntL.z2 = ntR.z1 = ntR.z2 = 0;
    ntW = -1;
    fresh = true;
}

void Spatial::targets(int render, float az, float el, float dist, bool doppler, bool air, float bend, Target& t) const {
    const double common = doppler ? double(dist) * double(bend) / C : 0;
    const double y = s88m::cos(double(az) * DEG) * s88m::cos(double(el) * DEG); // (ahead positive)
    t.back = float(std::max(0.0, -y));
    t.air = air ? float(airHzOf(dist)) : 0.f;
    const double g = gainOf(dist);
    if (render == PLACE_PHONES) {
        const double itd = itdOf(az, el);
        t.dL = float(common + std::max(0.0, itd));
        t.dR = float(common + std::max(0.0, -itd));
        // each ear's shadow: H(s) = (1 + alpha s / 2w0) / (1 + s / 2w0), w0 = c / a, by the bilinear transform
        const double K = sr / (C / HEAD);
        for (int e = 0; e < 2; ++e) {
            const double al = shadowOf(earAngle(az, el, e == 1));
            One& o = e ? t.shR : t.shL;
            o.b0 = float((1 + al * K) / (1 + K)); o.b1 = float((1 - al * K) / (1 + K)); o.a1 = float((1 - K) / (1 + K));
        }
        t.gL = t.gR = float(g);
        t.notchW = float(2 * PI_D * notchHzOf(el) / sr);
        t.notchDepth = 0.55f;
    } else { // SPEAKERS
        const double s = s88m::sin(double(az) * DEG) * s88m::cos(double(el) * DEG);
        const double p = std::clamp(s / 0.5, -1.0, 1.0); // (30 degrees out: the speaker itself)
        t.gL = float(g * s88m::cos((p + 1) * PI_D / 4));
        t.gR = float(g * s88m::sin((p + 1) * PI_D / 4));
        t.cross = float(0.6 * g * std::clamp((std::fabs(s) - 0.5) / 0.5, 0.0, 1.0)) * (s >= 0 ? 1.f : -1.f); // (+: into the left)
        t.dL = t.dR = float(common);
        t.crossD = float(common + 0.00025);
        t.notchW = float(2 * PI_D * notchHzOf(el) / sr);
        t.notchDepth = float(0.4 * std::fabs(double(el)) / 90);
    }
}

void Spatial::process(int render, float az, float el, float dist, bool doppler, bool air, float* L, float* R, int n, float bend) {
    if (line.empty() || render == PLACE_OFF) return;
    const int N = int(line.size());
    auto tap = [&](float d) { // the source d seconds ago (the sample just written is 0)
        double rp = double(w) - double(d) * sr;
        while (rp < 0) rp += N;
        if (rp >= N) rp = 0; // (a hair under 0 rounds up to N)
        const int i0 = int(rp), i1 = i0 + 1 >= N ? 0 : i0 + 1;
        const float f = float(rp - i0);
        return line[size_t(i0)] + (line[size_t(i1)] - line[size_t(i0)]) * f;
    };
    for (int i = 0; i < n; i += 16) {
        const int m = std::min(16, n - i);
        Target t;
        targets(render, az, el, dist, doppler, air, bend, t);
        if (fresh) { now = t; fresh = false; }
        // the filters' coefficients for the block (their states kept)
        shL.b0 = t.shL.b0; shL.b1 = t.shL.b1; shL.a1 = t.shL.a1;
        shR.b0 = t.shR.b0; shR.b1 = t.shR.b1; shR.a1 = t.shR.a1;
        if (t.air > 0 && std::fabs(t.air - airK) > 1) { lowpass(airLp, t.air, sr); airK = t.air; }
        if (std::fabs(t.notchW - ntW) > 1e-5f) { // the pinna's notch (Q 2)
            ntW = t.notchW;
            const double cw = s88m::cos(double(ntW)), al = s88m::sin(double(ntW)) / 4, a0 = 1 + al;
            for (Bq* b : { &ntL, &ntR }) { b->b0 = float(1 / a0); b->b1 = float(-2 * cw / a0); b->b2 = b->b0; b->a1 = b->b1; b->a2 = float((1 - al) / a0); }
            lowpass(xLp, 3000, sr); lowpass(backL, 4000, sr); lowpass(backR, 4000, sr);
        }
        const float inv = 1.f / float(m);
        for (int j = 0; j < m; ++j) {
            const float f = float(j + 1) * inv;
            float x = 0.5f * (L[i + j] + R[i + j]);
            if (t.air > 0) x = airLp.run(x);
            line[size_t(w)] = std::fabs(x) < 1e-15f ? 0.f : x;
            const float dL = now.dL + (t.dL - now.dL) * f, dR = now.dR + (t.dR - now.dR) * f;
            const float gL = now.gL + (t.gL - now.gL) * f, gR = now.gR + (t.gR - now.gR) * f;
            const float back = now.back + (t.back - now.back) * f, nd = now.notchDepth + (t.notchDepth - now.notchDepth) * f;
            float l, r;
            if (render == PLACE_PHONES) {
                l = shL.run(tap(dL)) * gL;
                r = shR.run(tap(dR)) * gR;
            } else {
                const float s = tap(dL), c = now.cross + (t.cross - now.cross) * f;
                const float xc = xLp.run(tap(now.crossD + (t.crossD - now.crossD) * f));
                l = s * gL - (c > 0 ? c : 0.f) * xc;
                r = s * gR - (c < 0 ? -c : 0.f) * xc;
            }
            if (nd > 0) { l += nd * (ntL.run(l) - l); r += nd * (ntR.run(r) - r); }
            if (back > 0) { const float k = 0.6f * back, bl = backL.run(l), br = backR.run(r); l = bl + (1 - k) * (l - bl); r = br + (1 - k) * (r - br); }
            L[i + j] = l;
            R[i + j] = r;
            if (++w >= N) w = 0;
        }
        now = t;
    }
    for (One* o : { &shL, &shR, &airLp, &xLp, &backL, &backR }) { if (std::fabs(o->x1) < 1e-15f) o->x1 = 0; if (std::fabs(o->y1) < 1e-15f) o->y1 = 0; }
    for (Bq* b : { &ntL, &ntR }) { if (std::fabs(b->z1) < 1e-15f) b->z1 = 0; if (std::fabs(b->z2) < 1e-15f) b->z2 = 0; }
}

} // namespace s88
