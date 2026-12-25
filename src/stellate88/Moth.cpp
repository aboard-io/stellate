#include "Moth.h"
#include "Maths.h"
#include "Model.h"
#include <cmath>

namespace s88 {
namespace {
constexpr float pi = 3.14159265f;
float absf(float x) { return x < 0 ? -x : x; }
float flush(float x) { return std::isfinite(x) && absf(x) > 1e-18f ? x : 0; }
float unit(float x) { return clampf(x, 0, 1); }
float knob(float x) { return std::isfinite(x) ? unit(x * .01f) : 0; }
float safe(float x) { return std::isfinite(x) ? clampf(x, -8, 8) : 0; }
float smooth(float rate, float dt) { return 1 - s88m::exp(-rate * dt); }
float gain(float x, float y) {
    if (x == y) return x;
    // Round off just the last bit of headroom, including on the way
    // out of bypass. The dry signal has no knee of its own.
    float knee = .94f;
    if (absf(x) > knee) knee = absf(x);
    if (absf(y) <= knee) return y;
    const float room = 1 - knee;
    if (room <= 0) return y < 0 ? -knee : knee;
    const float over = absf(y) - knee;
    const float a = knee + room * over / (room + over);
    const float bounded = a < 1 ? a : .99999994f;
    return y < 0 ? -bounded : bounded;
}
}

Moth::Moth(double rate) : sr(rate), fft(rate > 64000 ? 2048 : 1024) {
    // Blackman window keeps low-note sidelobes ~58 dB down from bright bins.
    for (int i = 0; i < fft.n; ++i) {
        const float p = 2 * pi * float(i) / float(fft.n);
        window[i] = (.42f - .5f * s88m::cos(p) + .08f * s88m::cos(2 * p)) / (.42f * float(fft.n));
    }
    for (int i = 1; i <= fft.n/2; ++i) {
        const float octave = float(s88m::log2(i * sr / fft.n / 62.5));
        rib[i] = int(clampf(octave * 6 + .5f, 0, view.ribs - 1));
    }
}

void Moth::reset() {
    // The head and count invalidate all the old wool.
    f = {};
    view = {};
}

void Moth::Band::tune(float g, float width) {
    k = width;
    a = 1 / (1 + g * (g + k));
    b = g;
}

void Moth::Band::tuneHz(float hzNorm, float width) {
    const float theta = pi * clampf(hzNorm, 1e-4f, .43f);
    const float g = s88m::tan(theta);
    const float s2 = s88m::sin(2 * theta);
    const float warp = s2 > 1e-4f ? clampf((2 * theta) / s2, 1.f, 4.f) : 1.f;
    tune(g, width * warp);
}

float Moth::Band::take(float x, int c) {
    x = flush(x);
    const float u = a * (p[c] + b * (x - q[c]));
    const float v = q[c] + b * u;
    p[c] = flush(2 * u - p[c]);
    q[c] = flush(2 * v - q[c]);
    return k * u;
}

// Both ears in one transform. Sum the powers of opposite bins so a
// partial panned hard or wound out of phase still lights the same lamp.
void Moth::listen() {
    const int n = fft.n;
    const float topHz = std::min(16000.f, float(sr * .40));
    double* z = fft.work.data();
    const int pad = n - f.filled;
    for (int j = 0; j < n; ++j) {
        if (j < pad) {
            z[2*j] = z[2*j+1] = 0;
            continue;
        }
        const int i = (f.head + j) & (n - 1);
        float w = window[j];
        if (pad > 0) {
            const float p = 2 * pi * float(j - pad) / float(f.filled);
            w = (.42f - .5f * s88m::cos(p) + .08f * s88m::cos(2 * p)) / (.42f * float(f.filled));
        }
        z[2*j] = tape[0][i] * w;
        z[2*j+1] = tape[1][i] * w;
    }
    fft.runInterleaved(z, false, false);
    const float bin = float(sr / n);
    const float hop = float(n / (2 * sr));
    const float woolDecay = s88m::exp(-7.8f * hop);
    float high = 0, total = 0;
    for (float& x : view.wool) x = flush(x * woolDecay);
    power[0] = 0;
    for (int i = 1; i <= n/2; ++i) {
        const int l = 2*i, r = 2*(n-i);
        const float p = float(z[l]*z[l] + z[l+1]*z[l+1] + z[r]*z[r] + z[r+1]*z[r+1]);
        power[i] = p;
        total += p;
        if (float(i) * bin > 16000) continue;
        auto& stitch = view.wool[rib[i]];
        if (p > stitch) stitch = p;
        if (float(i) * bin >= 550 && float(i) * bin <= topHz && i < n/2) high += p;
    }
    // Require a true local peak whose interpolated frequency lies above 550 Hz
    // so the skirt of a low note never wakes or feeds Kit.
    int best = 0;
    float bestHz = 0;
    for (int i = 1; i < n/2; ++i) {
        const float fHz = float(i) * bin;
        if (fHz < 550 || fHz > topHz) continue;
        if (power[i] <= power[i-1] || power[i] < power[i+1]) continue;
        if (power[i] <= power[best]) continue;
        const float l = power[i-1], c = power[i], r = power[i+1];
        const float curve = 2*c - l - r;
        const float offset = curve > 0 ? .5f * (r - l) / curve : 0;
        const float hz = bin * (float(i) + clampf(offset, -.5f, .5f));
        if (hz < 550) continue;
        best = i;
        bestHz = hz;
    }
    if (f.lock > 0) f.lock -= hop;
    if (f.dwell > 0) f.dwell -= hop;
    f.signal = total;
    const bool bright = best && high > 1e-10f && high > .001f * total
        && power[best] > 2e-5f * total;
    // Compare to the recent treble, not a fixed recording level. A swell
    // keeps the lamp lit without counting each window as another attack.
    const bool hit = bright && f.lock <= 0 && (f.hold <= 0 || high > 4 * f.level);
    f.level = flush(f.level * s88m::exp(-52 * hop));
    if (high > f.level) f.level = high;
    if (hit) {
        f.lock = .075f;
        f.rest = 0;
        view.wild = unit(high * 9);
        ++view.starts;
    }
    if (f.lock > .05f && high * 9 > view.wild) view.wild = unit(high * 9);
    if (!bright) return;
    // Keep two partials of like strength from flicking the lamp, and keep a
    // noisy cymbal from sending Kit across the room every hop.
    const float curPower = f.peak > 0 && f.peak < n/2
        ? std::max(power[f.peak], std::max(power[f.peak-1], power[f.peak+1])) : 0.f;
    const bool tonal = power[best] > .12f * high;
    const bool stronger = power[best] > 1.5f * curPower;
    const bool nearby = absf(bestHz - view.light) < 2 * bin;
    if (hit || !f.peak || (tonal && nearby) || (stronger && (tonal || f.dwell <= 0))) {
        view.light = clampf(bestHz, 63, topHz);
        if (!nearby || hit || f.dwell <= 0) f.dwell = .19f;
        f.peak = best;
    }
    f.hold = .16f;
}

void Moth::bite(float hz) {
    Hole* place = nullptr;
    for (auto& h : f.holes) {
        if (h.hz == 0) { if (!place) place = &h; continue; }
        if (absf(h.hz - hz) < .018f * hz) {
            place = &h;
            break;
        }
    }
    if (!place) {
        // Mend the oldest first. Never move a live filter to a new note.
        Hole* oldest = f.holes;
        for (auto& h : f.holes) if (h.size < oldest->size) oldest = &h;
        oldest->size = 0;
        f.rest = .012f;
        return;
    }
    if (place->hz == 0) place->hz = hz;
    place->size = 1;
    view.chew = 1;
    ++view.bites;
    f.rest = .19f + .29f * (1 - f.appetite);
}

void Moth::process(const InsertSlot& s, float* left, float* right, int n, int hand, float& wet) {
    if (!fft.valid() || !(sr >= 8000 && sr <= 768000)) return;
    const float dt = float(1 / sr);
    const float topHz = std::min(16000.f, float(sr * .40));
    const float glide = smooth(150.f, dt), fastK = smooth(900.f, dt);
    const float wakeUp = smooth(170.f, dt), wakeDn = smooth(16.f, dt);
    const float handK = smooth(180.f, dt);
    const float mix = !s.on || s.type == INS_OFF ? 0 : knob(s.mix);
    const float flutter = knob(s.p[0]), appetite = knob(s.p[1]);
    const float fray = knob(s.p[2]), mend = knob(s.p[3]);
    const float repair = dt / (5.2f - 4.8f * mend);
    float* channel[] = {left, right};
    wet = std::isfinite(wet) ? unit(wet) : 0;
    for (int i = 0; i < n; ++i) {
        float dry[] = {safe(left[i]), safe(right[i])};
        for (int c = 0; c < 2; ++c) tape[c][f.head] = flush(dry[c]);
        f.head = (f.head + 1) & (fft.n-1);
        if (f.filled < fft.n) ++f.filled;
        if (++f.hop == fft.n/2) {
            f.hop = 0;
            listen();
        }
        wet = flush(wet + glide * (mix - wet));
        if (absf(mix - wet) < .00005f) wet = mix;
        f.flutter = flush(f.flutter + glide * (flutter - f.flutter));
        f.appetite = flush(f.appetite + glide * (appetite - f.appetite));
        view.fray = flush(view.fray + glide * (fray - view.fray));
        view.lamp = hand > 0 ? clampf(float(hand), 63, topHz) : clampf(view.light, 63, topHz);
        if (view.lamp != f.lastLamp) {
            f.lastLamp = view.lamp;
            f.lampLog = float(s88m::log2(view.lamp));
        }
        if (f.hold > 0) f.hold -= dt;
        if (f.rest > 0) f.rest -= dt;
        view.chew = unit(view.chew - 7 * dt);
        view.wild = unit(view.wild - 3.6f * dt);
        const bool lit = hand > 0 || f.hold > 0;
        const float awake = lit ? 1 : 0;
        view.awake = flush(view.awake + (awake - view.awake) * (lit ? wakeUp : wakeDn));
        const float moveK = hand > 0 ? handK : clampf((23.f + 58.f * view.wild) * dt, 0.f, .5f);
        f.logPos += (f.lampLog - f.logPos) * moveK;
        const float miss = absf(f.logPos - f.lampLog);
        const float near = 1 - unit(miss * 2);
        f.phase += 2 * pi * dt * (2 + 4 * near + 6 * view.wild) * view.awake;
        if (f.phase >= 2*pi) f.phase -= 2*pi;
        // A control target each 8 samples, interpolated at audio rate.
        if (!(f.head & 7)) {
            view.wing = s88m::sin(f.phase);
            const float circle = s88m::cos(f.phase) * (.19f - .154f * near);
            const float posHz = float(s88m::exp2(f.logPos));
            view.flight = clampf(posHz * (1 + circle * f.flutter), 63, topHz);
            const float theta = pi * clampf(view.flight * dt, 1e-4f, .43f);
            f.turn = s88m::tan(theta);
            const float s2 = s88m::sin(2 * theta);
            const float warp = s2 > 1e-4f ? clampf((2 * theta) / s2, 1.f, 4.f) : 1.f;
            f.width = .24f * warp;
            if (f.g == 0) { f.g = f.turn; f.w = f.width; }
        }
        f.g += (f.turn - f.g) * fastK;
        f.w += (f.width - f.w) * fastK;
        f.pull = flush(f.pull + (view.wing - f.pull) * fastK);
        f.wing.tune(f.g, f.w);
        // Turn just the moving band through a quarter cycle at its
        // centre. The wings vary its phase as well as its level.
        const float amount = wet * f.flutter * view.awake;
        const float dip = amount * (.39f + .32f * f.pull + .15f * view.wild);
        const float shift = amount * .16f * f.pull;
        const float pole = f.g / (1 + f.g);
        // A hand shades the wool on the way to a new bite, even with
        // Flutter down. Let the shadow go as soon as the hand lifts.
        f.touch = flush(f.touch + glide * ((hand > 0 ? 1.f : 0.f) - f.touch));
        const float shade = .32f * f.touch * wet * f.appetite;
        const float wingDip = clampf(dip + shade, 0.f, .95f);
        const bool active = wet > 0 && (f.flutter > 0 || f.appetite > 0);
        float y[2];
        for (int c = 0; c < 2; ++c) {
            const float in = active ? flush(dry[c]) : dry[c];
            const float band = f.wing.take(in, c);
            const float delta = pole * (band - f.quarter[c]);
            const float turned = 2 * (f.quarter[c] + delta) - band;
            f.quarter[c] = flush(f.quarter[c] + 2 * delta);
            y[c] = in - wingDip * band + shift * turned;
        }

        if (lit && (f.hold > 0 || f.signal > 1e-10f) && miss < .02f
            && f.rest <= 0 && mix > 0 && wet * f.appetite > .001f)
            bite(view.lamp);
        const float m = 1 - f.appetite;
        const float eat = f.appetite > 0 ? 1 - m * m * m * m : 0.f;
        const float cutMix = wet * (1.35f - .35f * wet);
        for (int j = 0; j < view.places; ++j) {
            auto& h = f.holes[j];
            if (h.hz == 0) continue;
            h.depth = flush(h.depth + (h.size - h.depth) * glide);
            h.size = unit(h.size - repair);
            const float depth = h.depth * eat * cutMix;
            view.holes[j] = {h.hz, depth};
            if (h.size == 0 && h.depth < .00001f) {
                h = {};
                view.holes[j] = {};
                continue;
            }
            // One broad cut and a separate ragged chew on one lip.
            if (h.centre.b == 0) {
                h.centre.tuneHz(h.hz * dt, .28f);
                const bool up = !(j & 1) && h.hz * 1.17f <= sr * .43f;
                const float side = up ? 1.17f : .85f;
                h.edge.tuneHz(h.hz * side * dt, .24f);
            }
            const float loose = depth * view.fray * .88f;
            for (int c = 0; c < 2; ++c) {
                y[c] -= depth * h.centre.take(y[c], c);
                y[c] -= loose * h.edge.take(y[c], c);
            }
        }
        for (int c = 0; c < 2; ++c) {
            if (!active && y[c] == dry[c] && std::isfinite(channel[c][i])) continue;
            const float out = active ? flush(y[c]) : y[c];
            if (out == dry[c] && std::isfinite(channel[c][i])) continue;
            channel[c][i] = gain(active ? flush(dry[c]) : dry[c], out);
        }
    }
}
}
