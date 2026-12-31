// The stage (Stage.h).
#include "Stage.h"
#include "FxMath.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: a place that stands still

namespace s88 {

namespace {
constexpr float ROOT2 = 1.41421356f;
constexpr int WHOLE = 128;          // the longest piece at a time
// The direct excess is at most hypot(42,30,13.5) m (subtract the front).
// Reflecting across a side adds at most 84 m by reflecting the listener,
// and the back wall adds at most 62 m. Allow for rounding both delays.
constexpr double DIRECT = 54 * StageSource::TIME;
constexpr double FARTHEST = 84 + DIRECT;
float onePole(double hz, double sr) { return float(1 - s88m::exp(-2 * PI * std::min(hz, 0.45 * sr) / sr)); }
int powerOver(double n) { int p = 256; while (p < n) p <<= 1; return p; }
// n samples of a ring from `at` samples ago of place w
void past(const std::vector<float>& ring, int w, int ago, int n, float* out) {
    ago = std::clamp(ago, 0, int(ring.size()) - WHOLE);
    const int mask = int(ring.size()) - 1, from = (w - ago) & mask, first = std::min(n, mask + 1 - from);
    std::copy_n(ring.data() + from, first, out);
    std::copy_n(ring.data(), n - first, out + first);
}
} // namespace

void spaceLfoAt(const SpaceLfo& lfo, double beats, double seconds, float& dx, float& dy, float& dz) {
    dx = dy = dz = 0.f;
    if (!lfo.on()) return;
    double turns = 0.0;
    if (lfo.sync) {
        static constexpr double DIVS[9] = { 64.0, 32.0, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25 };
        const int idx = std::clamp(int(std::lround(double(lfo.rate) / 100.0 * 8.0)), 0, 8);
        turns = beats / DIVS[idx];
    } else {
        const double hz = 0.03 * s88m::pow(133.333333, double(std::clamp(lfo.rate, 0.f, 100.f)) / 100.0);
        turns = seconds * hz;
    }
    const double th = 2.0 * PI * (turns + double(lfo.phase) / 360.0);
    const auto softTri = [](double t) { return (2.0 / PI) * s88m::asin(0.96 * s88m::sin(t)); };
    double ux = 0.0, uy = 0.0, uz = 0.0;
    switch (lfo.shape) {
    case 1: // ORBIT
        ux = s88m::cos(th); uy = 0.0; uz = s88m::sin(th); break;
    case 2: // FIG8
        ux = s88m::sin(th); uy = 0.55 * s88m::sin(2.0 * th); uz = s88m::cos(th); break;
    case 3: // HELIX
        ux = s88m::cos(2.0 * th); uy = s88m::sin(0.5 * th); uz = s88m::sin(2.0 * th); break;
    case 4: { // PENDULUM
        const double u = s88m::sin(th);
        ux = u; uy = 0.72 * (u * u - 0.5); uz = 0.45 * s88m::cos(2.0 * th); break;
    }
    case 5: // BOUNCE
        ux = softTri(th); uy = softTri(1.37 * th + 0.42); uz = softTri(1.618 * th + 1.13); break;
    case 6: // DRIFT
        ux = 0.62 * s88m::sin(th) + 0.38 * s88m::sin(1.73 * th + 1.1);
        uy = 0.58 * s88m::sin(0.79 * th + 0.7) + 0.42 * s88m::cos(1.41 * th + 2.3);
        uz = 0.60 * s88m::cos(1.13 * th + 0.3) + 0.40 * s88m::sin(1.91 * th + 1.9);
        break;
    default: return;
    }
    const double rad = double(lfo.tilt) * PI / 180.0;
    const double ct = s88m::cos(rad), st = s88m::sin(rad);
    const double ry = uy * ct - uz * st;
    const double rz = uy * st + uz * ct;
    const float amp = std::clamp(lfo.size, 0.f, 100.f) / 100.f;
    dx = float(ux) * amp * 85.f;
    dy = float(ry) * amp * 85.f;
    dz = float(rz) * amp * 45.f;
}

void StageSpace::set(float size, float live, float ear, float amount, float level, double sr, float aspect) {
    const auto part = [](float v) { return std::clamp(v, 0.f, 100.f) / 100; };
    walls = part(live); mix = part(amount);
    deep = 3 * s88m::pow(10.f, part(size)); // (3 m, a corner of a cafe, to 30 m, a cathedral's choir)
    const float stretch = aspect == 50.f ? 1.f : s88m::pow(2.f, (std::clamp(aspect, 0.f, 100.f) - 50.f) / 50.f);
    wide = 1.4f * deep * stretch;
    front = 1 + deep * (0.1f + 1.4f * part(ear));
    par = front + 0.25f * deep;
    echo = 0.12f + 0.62f * walls;
    dull = onePole(1800 + 7000 * double(walls), sr);
    rt60 = 0.2f + (0.4f + 2.6f * part(size)) * walls;
    send = 1.8f * s88m::pow(walls, 0.8f) / std::sqrt(rt60); // (a room that rings for longer holds more of what it gets: so it gets less)
    gain = s88m::pow(10.f, (std::clamp(level, 0.f, 100.f) - 50) * 0.24f / 20); // (12 dB each way)
}

void StageSource::prepare(double rate) {
    sr = rate;
    mid.assign(size_t(powerOver(FARTHEST / double(StageSpace::C) * sr + WHOLE + 16)), 0.f);
    side.assign(size_t(powerOver(DIRECT / double(StageSpace::C) * sr + WHOLE + 16)), 0.f);
    kPos = float(1 - s88m::exp(-STEP / (0.015 * sr)));
    kLag = float(1 - s88m::exp(-STEP / (0.05 * sr)));
    kSplit = onePole(1000, sr);
    kWarm = onePole(320, sr);
    kAirShelf = onePole(4500, sr);
    reset();
}

void StageSource::reset() {
    std::fill(mid.begin(), mid.end(), 0.f);
    std::fill(side.begin(), side.end(), 0.f);
    airM = airS = low = 0;
    for (auto& a : ap) a[0] = a[1] = 0;
    wall[0] = wall[1] = 0;
    elLow[0] = elLow[1] = elHi[0] = elHi[1] = 0;
    ntL.z1 = ntL.z2 = ntR.z1 = ntR.z2 = 0; ntW = -1;
    w = 0; quiet = 0;
    blend = 0; gain = -1; fresh = asleep = true;
    was.x = 1e9f; opened = 1;
}

void StageSource::join() { fresh = true; asleep = false; blend = 0; opened = 0; }

// the place, as gains and delays
void StageSource::aim(const StageSpace& S, float pan, float depth, float height) {
    const float key[10] = { S.deep, S.wide, S.front, S.walls, S.mix, S.par, S.send, S.dull, S.echo, S.gain };
    if (pan == was.x && height == was.y && depth == was.z && std::equal(key, key + 10, was.space)) return;
    std::copy_n(key, 10, was.space); was.x = pan; was.y = height; was.z = depth;
    const float m = S.mix, half = 0.5f * S.wide, x = pan / 100 * half, y = S.front + depth / 100 * S.deep;
    const float zElev = height == 0.f ? 0.f : (height / 100.f) * (0.45f * S.deep);
    const float r = std::sqrt(x * x + y * y + zElev * zElev), s = x / r, g = std::min(2.f, s88m::pow(S.par / r, 0.7f)); // (not the whole of 1 / r: the back of a hall is still to be followed)
    const auto mixed = [m](float plain, float placed) { return plain + (placed - plain) * m; };
    const float bl = std::min(1.f, 1 - pan / 100), br = std::min(1.f, 1 + pan / 100); // (the strip's own pan, a balance)
    const float quarter = float(PI) / 4;
    to[G_LL] = mixed(bl, g * ROOT2 * s88m::cos(quarter * (1 + 0.6f * s)));
    to[G_RL] = mixed(br, g * ROOT2 * s88m::sin(quarter * (1 + 0.6f * s)));
    to[G_LH] = mixed(bl, g * ROOT2 * s88m::cos(quarter * (1 + s)));
    to[G_RH] = mixed(br, g * ROOT2 * s88m::sin(quarter * (1 + s)));
    // what it has of its own width. PAN hard to a side leaves no more than keeps both its halves on that side
    const float hard = pan * pan / 10000, whole = 1.1f / std::max(1.1f, 0.45f * r);
    const float body = g * (whole + (std::min(whole, 0.5f * s88m::sin(quarter * 0.6f * std::fabs(s))) - whole) * hard);
    to[G_SL] = mixed(bl, body); to[G_SR] = mixed(br, body);
    // the air: the further off, the duller; and more so for each row back than for the listener's own steps, or a far listener would hear nothing but bass
    to[G_AIR] = mixed(1.f, onePole(17000 / (1 + (y - S.front) / (3 + (y - S.front) / 2.6f)) / (1 + r / 150), sr));
    // the ears: q is half the lateness against the middle all-pass's own
    const double mean = 6154, q = 0.00055 * double(std::fabs(s) * m) * mean / 4, u = q + std::sqrt(q * q + 1);
    const auto pass = [&](double a) { const double t = s88m::tan(std::min(1.5, a / (2 * sr))); return float((t - 1) / (t + 1)); };
    const float early = pass(mean * u), late = pass(mean / u);
    to[G_AP0] = pass(mean); to[G_APL] = s > 0 ? late : early; to[G_APR] = s > 0 ? early : late;
    to[G_FEED] = m * S.send * s88m::pow(r / S.par, 0.3f); // (the nearer, the drier)
    to[G_WALLK] = S.dull;
    const float most = float(mid.size()) - WHOLE - 8; // (a piece is written before it is read: what is older than this is gone)
    const float direct = std::min(most, float(side.size()) - WHOLE - 8);
    lagTo[0] = std::min(direct, std::round(m * TIME * std::max(0.f, r - S.front) / StageSpace::C * float(sr)));
    const float ix[WALLS] = { -2 * half - x, 2 * half - x, x }, iy[WALLS] = { y, y, 2 * (S.front + S.deep + 1) - y };
    for (int k = 0; k < WALLS; ++k) {
        const float d = std::sqrt(ix[k] * ix[k] + iy[k] * iy[k] + zElev * zElev), behind = (d - r) / StageSpace::C / 0.05f, p = quarter * (1 + 0.7f * ix[k] / d);
        const float a = m * S.echo * std::min(1.5f, S.par / d) / (1 + behind * behind); // (an echo that is late enough to be heard as one is the room's to give)
        to[G_W0 + 2 * k] = a * s88m::cos(p);
        to[G_W0 + 2 * k + 1] = a * s88m::sin(p);
        lagTo[1 + k] = std::min(most, std::round(lagTo[0] + (d - r) / StageSpace::C * float(sr)));
    }
    const float level = mixed(1.f, S.gain);
    for (int k : { int(G_LL), int(G_LH), int(G_RL), int(G_RH), int(G_SL), int(G_SR), int(G_FEED), G_W0 + 0, G_W0 + 1, G_W1 + 0, G_W1 + 1, G_W2 + 0, G_W2 + 1 }) to[k] *= level;
    // 3D Elevation cues (pinna notch + subtle air/floor warmth; completely zero when height == 0)
    const float elNorm = std::clamp(height / 100.f, -1.f, 1.f);
    to[G_ELEV] = m * elNorm;
    to[G_ND] = m * 0.42f * std::fabs(elNorm);
    const double elDeg = double(elNorm) * 65.0;
    const double notchHz = std::min(0.42 * sr, 8000.0 * s88m::exp2(elDeg / 120.0));
    ntTargetW = float(2.0 * PI * notchHz / sr);
    dir = s;
}

void StageSource::process(const StageSpace& S, float pan, float depth, bool on, float* L, float* R, float* feed, int n, int late, float height) {
    if (!on && blend <= 0) { // (what it still held is let go once, so that it does not come back as an echo)
        if (!fresh) reset();
        fresh = true; asleep = false; opened = 0;
        std::fill_n(feed, n, 0.f);
        return;
    }
    float most = 0;
    for (int i = 0; i < n; ++i) most = std::max(most, std::max(std::fabs(L[i]), std::fabs(R[i])));
    quiet = most > 0 ? 0 : std::min(quiet + n, int(mid.size()) + 8192);
    if (asleep || quiet >= int(mid.size()) + 8192) { // nothing is left of it, and it goes to its place unheard
        asleep = true; fresh = true; opened = 1; px = pan; py = height; pz = depth; blend = on ? 1.f : 0.f;
        if (!(most > 0)) { std::fill_n(feed, n, 0.f); return; }
        asleep = false;
    }
    if (fresh) { px = pan; py = height; pz = depth; }
    const int maskM = int(mid.size()) - 1, maskS = int(side.size()) - 1;
    const float dBlend = float(STEP / (0.02 * sr));
    for (int i0 = 0; i0 < n;) {
        const bool still = !fresh && px == pan && py == height && pz == depth && blend == (on ? 1.f : 0.f);
        px += (pan - px) * kPos; py += (height - py) * kPos; pz += (depth - pz) * kPos;
        if (std::fabs(px - pan) < 0.01f) px = pan;
        if (std::fabs(py - height) < 0.01f) py = height;
        if (std::fabs(pz - depth) < 0.01f) pz = depth;
        aim(S, px, pz, py);
        if (fresh) { // Start the room send at the same direction as the direct sound.
            side0 = dir;
            std::copy_n(to, GAINS, now); now[G_BLEND] = blend; std::copy_n(lagTo, 1 + WALLS, lag); fresh = false;
        }
        if (opened >= 1 || !on) blend = std::clamp(blend + (on ? dBlend : -dBlend), 0.f, 1.f);
        to[G_BLEND] = blend;
        const bool even = still && std::equal(to, to + G_USED, now) && std::equal(lag, lag + 1 + WALLS, lagTo);
        const int c = std::min(even && opened >= 1 ? WHOLE : STEP, n - i0);
        const float inv = 1.f / float(c);
        const bool useElev = to[G_ND] > 0.001f || now[G_ND] > 0.001f;
        if (useElev && std::fabs(ntTargetW - ntW) > 1e-5f) {
            ntW = ntTargetW;
            const double cw = s88m::cos(double(ntW)), al = s88m::sin(double(ntW)) / 4.0, a0 = 1.0 + al;
            for (Bq* b : { &ntL, &ntR }) { b->b0 = float(1.0 / a0); b->b1 = float(-2.0 * cw / a0); b->b2 = b->b0; b->a1 = b->b1; b->a2 = float((1.0 - al) / a0); }
        }
        // (from under nothing to one: the fade in 20 ms, then as long as the direct way takes)
        const float dOpen = opened < 1 ? 1 / (float(0.02 * sr) + lag[0]) : 0, whole = 1 + lag[0] / float(0.02 * sr);
        float step[GAINS];
        for (int k = 0; k < G_USED; ++k) step[k] = (to[k] - now[k]) * inv;
        float *l = L + i0, *r = R + i0, *f = feed + i0;
        // in: the middle and the side, through the air, into their lines
        float m[WHOLE], sd[WHOLE], l0[STEP], r0[STEP];
        if (opened < 1) for (int i = 0; i < c; ++i) { const float g = std::min(1.f, (opened + dOpen * float(i + 1)) * whole); l0[i] = l[i] * g; r0[i] = r[i] * g; }
        const float *li = opened < 1 ? l0 : l, *ri = opened < 1 ? r0 : r;
        for (int i = 0; i < c; ++i) {
            const float k = now[G_AIR] + step[G_AIR] * float(i + 1);
            airM += (0.5f * (li[i] + ri[i]) - airM) * k;
            airS += (0.5f * (li[i] - ri[i]) - airS) * k;
            mid[size_t((w + i) & maskM)] = airM;
            side[size_t((w + i) & maskS)] = airS;
        }
        past(mid, w, std::clamp(late, 0, int(mid.size()) - WHOLE), c, f);
        for (int i = 0; i < c; ++i) f[i] *= now[G_FEED] + step[G_FEED] * float(i + 1);
        // out of the lines: the direct way, its side, the walls
        float e[WALLS][WHOLE];
        if (even) {
            past(mid, w, int(lag[0]), c, m);
            past(side, w, int(lag[0]), c, sd);
            for (int k = 0; k < WALLS; ++k) past(mid, w, int(lag[1 + k]), c, e[k]);
        } else {
            for (int k = 0; k <= WALLS; ++k) {
                const float maxSlide = (k == 0 ? SLIDE : 2 * SLIDE) * float(c);
                float next = lag[k] + std::clamp((lagTo[k] - lag[k]) * kLag, -maxSlide, maxSlide);
                if (std::fabs(lagTo[k] - next) < 0.002f) next = lagTo[k];
                const float d = (next - lag[k]) * inv;
                float* out = k == 0 ? m : e[k - 1];
                for (int i = 0; i < c; ++i) {
                    const int limit = k ? maskM : std::min(maskM, maskS);
                    const float at = std::clamp(lag[k] + d * float(i + 1), 0.f, float(limit - WHOLE - 7));
                    const int a = int(at), p = w + i - a;
                    const float u = at - float(a), x0 = mid[size_t(p & maskM)], x1 = mid[size_t((p - 1) & maskM)];
                    if (k > 0) { out[i] = x0 + (x1 - x0) * u; continue; }
                    // (four points: the direct way keeps its treble. With no sample ahead yet, the last again)
                    const float b0 = a > 0 ? mid[size_t((p + 1) & maskM)] : x0, b2 = mid[size_t((p - 2) & maskM)];
                    out[i] = x0 + 0.5f * u * (x1 - b0 + u * (2 * b0 - 5 * x0 + 4 * x1 - b2 + u * (3 * (x0 - x1) + b2 - b0)));
                    const float s0 = side[size_t(p & maskS)], s1 = side[size_t((p - 1) & maskS)];
                    sd[i] = s0 + (s1 - s0) * u;
                }
                lag[k] = next;
            }
        }
        w = (w + c) & maskM;
        opened = std::min(1.f, opened + dOpen * float(c));
        const auto at = [&](int k, int i) { return now[k] + step[k] * float(i + 1); };
        float wl[WHOLE], wr[WHOLE];
        for (int i = 0; i < c; ++i) {
            wl[i] = e[0][i] * at(G_W0, i) + e[1][i] * at(G_W1, i) + e[2][i] * at(G_W2, i);
            wr[i] = e[0][i] * at(G_W0 + 1, i) + e[1][i] * at(G_W1 + 1, i) + e[2][i] * at(G_W2 + 1, i);
        }
        const auto allpass = [](float* z, float k, float x) { const float y = k * (x - z[1]) + z[0]; z[0] = x; z[1] = y; return y; };
        for (int i = 0; i < c; ++i) {
            low += (m[i] - low) * kSplit;
            const float hi = m[i] - low, kw = at(G_WALLK, i), b = at(G_BLEND, i);
            const float pl = allpass(ap[0], at(G_APL, i), low * at(G_LL, i) + hi * at(G_LH, i));
            const float pr = allpass(ap[1], at(G_APR, i), low * at(G_RL, i) + hi * at(G_RH, i));
            const float ps = allpass(ap[2], at(G_AP0, i), sd[i]);
            wall[0] += (wl[i] - wall[0]) * kw;
            wall[1] += (wr[i] - wall[1]) * kw;
            float ol = pl + ps * at(G_SL, i) + wall[0], outR = pr - ps * at(G_SR, i) + wall[1];
            if (useElev) {
                const float nd = at(G_ND, i), el = at(G_ELEV, i);
                ol += (ntL.run(ol) - ol) * nd;
                outR += (ntR.run(outR) - outR) * nd;
                elLow[0] += (ol - elLow[0]) * kWarm; elLow[1] += (outR - elLow[1]) * kWarm;
                elHi[0] += (ol - elHi[0]) * kAirShelf; elHi[1] += (outR - elHi[1]) * kAirShelf;
                if (el > 0.f) { ol += (ol - elHi[0]) * (0.28f * el); outR += (outR - elHi[1]) * (0.28f * el); }
                else if (el < 0.f) { ol += elLow[0] * (-0.24f * el); outR += elLow[1] * (-0.24f * el); }
            }
            l[i] += (ol - l[i]) * b;
            r[i] += (outR - r[i]) * b;
            f[i] *= b;
        }
        std::copy_n(to, G_USED, now);
        i0 += c;
    }
    for (float* z : { &airM, &airS, &low, &wall[0], &wall[1], &elLow[0], &elLow[1], &elHi[0], &elHi[1], &ntL.z1, &ntL.z2, &ntR.z1, &ntR.z2, &ap[0][0], &ap[0][1], &ap[1][0], &ap[1][1], &ap[2][0], &ap[2][1] }) if (std::fabs(*z) < 1e-15f) *z = 0;
}

void StageSource::give(const float* feed, float target, float* roomL, float* roomR, int n) {
    if (gain < 0) { gain = target; side0 = dir; }
    const float k = float(1 - s88m::exp(-1 / (0.004 * sr))), turn = (dir - side0) / float(std::max(1, n));
    for (int i = 0; i < n; ++i) {
        gain += (target - gain) * k;
        side0 += turn;
        roomL[i] += feed[i] * gain * (1 - 0.5f * side0);
        roomR[i] += feed[i] * gain * (1 + 0.5f * side0);
    }
    if (gain < 1e-9f) gain = 0;
    side0 = dir;
}

void StagePads::give(float target, float* roomL, float* roomR, int n, double sr) {
    if (gain < 0) gain = target;
    const float k = float(1 - s88m::exp(-1 / (0.004 * sr)));
    const float *l = feed.data(), *r = l + feed.size() / 2;
    for (int i = 0; i < n; ++i) { gain += (target - gain) * k; roomL[i] += l[i] * gain; roomR[i] += r[i] * gain; }
    if (gain < 1e-9f) gain = 0;
}

void StageVoices::prepare(double rate, int size, int count) {
    block = size;
    at.resize(size_t(count));
    for (auto& source : at) source.prepare(rate);
    input.resize(size_t(2 * block * count));
    plain.resize(size_t(2 * block));
    feed.resize(size_t(2 * block));
    weight.resize(size_t(block));
    reset();
}

void StageVoices::reset() {
    for (auto& source : at) source.reset();
    active = false;
    warm = pending = 0;
    blend = 0;
    gain = -1;
    std::fill(feed.begin(), feed.end(), 0.f);
}

void StageVoices::begin(const Track& tr, bool on, bool together, bool live, double rate, int n) {
    const bool split = on && tr.nVoicePlaces == int(at.size());
    if (!split && blend <= 0 && pending <= 0) {
        if (active) reset();
        return;
    }
    if (split) places = tr.voicePlaces;
    pending = std::max(0, pending - n);
    if (!active) {
        active = true;
        // Give the longest direct path time to fill on a live join.
        warm = live ? int(std::ceil(DIRECT * rate / StageSpace::C)) : 0;
        blend = live ? 0.f : 1.f;
    }
    for (size_t channel = 0; channel < 2 * at.size(); ++channel)
        std::fill_n(input.data() + channel * size_t(block), n, 0.f);
    for (int c : {0, block}) {
        std::fill_n(plain.data() + c, n, 0.f);
        std::fill_n(feed.data() + c, n, 0.f);
    }
    const float step = float(1 / (0.02 * rate));
    for (int i = 0; i < n; ++i) {
        if (warm > 0) --warm;
        else if (!split) blend = std::max(0.f, blend - step);
        else if (!together) blend = std::min(1.f, blend + step);
        weight[size_t(i)] = blend;
    }
}

bool StageVoices::render(const StageSpace& space, double beats, double sec, float* l, float* r, float* scratch, int start, int end) {
    bool sound = false;
    for (size_t k = 0; k < at.size(); ++k) {
        auto& source = at[k];
        const auto& p = places[k];
        float dx, dy, dz;
        spaceLfoAt(p.lfo, beats, sec, dx, dy, dz);
        float* x = slot(int(k)), *y = x + block;
        source.process(space, std::clamp(p.x + dx, -100.f, 100.f), std::clamp(p.depth + dz, 0.f, 100.f),
                       true, x + start, y + start, scratch, end - start, 0, std::clamp(p.height + dy, -100.f, 100.f));
        if (source.sleeping()) continue;
        sound = true;
        source.give(scratch, 1.f, feed.data() + start, feed.data() + block + start, end - start);
        for (int i = start; i < end; ++i) {
            l[i] += x[i] * weight[size_t(i)];
            r[i] += y[i] * weight[size_t(i)];
        }
    }
    for (int i = start; i < end; ++i) {
        const float w = weight[size_t(i)];
        l[i] += plain[size_t(i)] * (1 - w);
        r[i] += plain[size_t(block + i)] * (1 - w);
        feed[size_t(i)] *= w;
        feed[size_t(block + i)] *= w;
    }
    return sound;
}

void StageRoom::prepare(double rate, int size) {
    sr = rate; block = size;
    in.assign(size_t(2 * size), 0.f);
    out.assign(size_t(2 * size), 0.f);
    for (auto& x : ahead) x.assign(size_t(powerOver(0.07 * sr + 8)), 0.f);
    kLow = onePole(170, sr); kHigh = onePole(5500, sr);
    verb.prepare(sr);
    reset();
}

void StageRoom::reset() {
    std::fill(in.begin(), in.end(), 0.f);
    for (auto& x : ahead) std::fill(x.begin(), x.end(), 0.f);
    for (auto& x : tone) x[0] = x[1] = x[2] = 0;
    w = 0;
    verb.reset();
    const float hall[4] = { 0.2f, 0.02f, 0.4f, 1 }; // (HALL's lines stay as long: a room that changes size under a sound would bend it)
    verb.set(FX_HALL, hall);
    roomAt = 0; fresh = true; rt = 0; quiet = 1 << 30;
}

void StageRoom::restart() { roomAt = 0; verb.restart(); }

void StageRoom::begin(const float set[5], int n, float aspect) {
    const float k = fresh ? 1.f : float(1 - s88m::exp(-double(n) / (0.03 * sr)));
    for (int i = 0; i < 5; ++i) { now[i] += (set[i] - now[i]) * k; if (std::fabs(now[i] - set[i]) < 0.005f) now[i] = set[i]; }
    now[5] += (aspect - now[5]) * k; if (std::fabs(now[5] - aspect) < 0.005f) now[5] = aspect;
    space.set(now[0], now[1], now[2], now[3], now[4], sr, now[5]);
    // the room answers after the way to a wall and back, or as near as an ear can use: first the sound itself, then the room
    lagTo = std::round(std::min(0.06f, 0.8f * space.deep / StageSpace::C) * float(sr));
    if (fresh) lag = lagTo;
    fresh = false;
    const float bright = 0.2f + 0.45f * space.walls;
    if (std::fabs(space.rt60 - rt) > 0.002f || std::fabs(bright - hf) > 0.002f) { rt = space.rt60; hf = bright; verb.decay(double(rt), double(hf)); }
}

void StageRoom::finish(float* L, float* R, int n) {
    float *l = in.data(), *r = l + block, *ol = out.data(), *orr = ol + block;
    float most = 0;
    for (int i = 0; i < n; ++i) most = std::max(most, std::max(std::fabs(l[i]), std::fabs(r[i])));
    const double rest = (0.3 + 1.7 * double(rt)) * sr;
    const bool waking = quiet > rest;
    quiet = most > 1e-7f ? 0 : std::min(quiet + n, 1 << 30);
    if (quiet > rest) { std::fill_n(l, n, 0.f); std::fill_n(r, n, 0.f); return; } // (over a hundred decibels down: it rests)
    // After silence, start the room's modulation with the signal. PDC
    // can put the same first sample at a different offset in this block.
    int first = 0;
    if (waking) while (first < n && l[first] == 0 && r[first] == 0) ++first;
    const int mask = int(ahead[0].size()) - 1;
    for (int i = first; i < n; ++i) { // (its lows and its highs are what blurs a song: less of both)
        lag += std::clamp(lagTo - lag, -StageSource::SLIDE, StageSource::SLIDE);
        const int a = int(lag);
        const float u = lag - float(a);
        float* const io[2] = { l + i, r + i };
        for (int c = 0; c < 2; ++c) {
            float* z = tone[c];
            z[0] += (*io[c] - z[0]) * kLow;
            z[1] += (*io[c] - z[0] - z[1]) * kLow;
            z[2] += (*io[c] - z[0] - z[1] - z[2]) * kHigh;
            ahead[c][size_t(w)] = z[2];
            const float x0 = ahead[c][size_t((w - a) & mask)], x1 = ahead[c][size_t((w - a - 1) & mask)];
            *io[c] = x0 + (x1 - x0) * u;
        }
        w = (w + 1) & mask;
    }
    for (auto& z : tone) for (float& v : z) if (std::fabs(v) < 1e-15f) v = 0;
    // Normalize the oscillators every WHOLE samples of room time, even
    // when the host splits a block at a note or an automation change.
    for (int i = first; i < n;) {
        const int count = std::min(n - i, WHOLE - roomAt);
        roomAt = (roomAt + count) % WHOLE;
        verb.process(l + i, r + i, ol + i, orr + i, count, roomAt == 0);
        i += count;
    }
    for (int i = first; i < n; ++i) { L[i] += ol[i]; R[i] += orr[i]; }
    std::fill_n(l, n, 0.f); std::fill_n(r, n, 0.f);
}

} // namespace s88
