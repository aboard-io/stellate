#include "Moth.h"
#include "Maths.h"
#include "Model.h"
#include <cmath>

namespace s88 {
namespace {
constexpr float pi = 3.14159265f;
float absf(float x) { return x < 0 ? -x : x; }
float flush(float x) { return absf(x) > 1e-18f ? x : 0; }
float unit(float x) { return clampf(x, 0, 1); }
float knob(float x) { return std::isfinite(x) ? unit(x * .01f) : 0; }
float safe(float x) { return std::isfinite(x) ? clampf(x, -8, 8) : 0; }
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
    for (int i = 0; i < fft.n; ++i)
        window[i] = (1 - s88m::cos(2 * pi * float(i) / float(fft.n))) / float(fft.n);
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

float Moth::Band::take(float x, int c) {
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
    double* z = fft.work.data();
    for (int j = 0; j < n; ++j) {
        int i = (f.head + j) & (n-1);
        if (j < n - f.filled) {
            z[2*j] = z[2*j+1] = 0;
            continue;
        }
        z[2*j] = tape[0][i] * window[j];
        z[2*j+1] = tape[1][i] * window[j];
    }
    fft.runInterleaved(z, false, false);
    const float bin = float(sr / n);
    const float hop = float(n / (2 * sr));
    float high = 0, total = 0;
    int best = 0;
    for (float& x : view.wool) x = flush(x * .92f);
    power[0] = 0;
    for (int i = 1; i <= n/2; ++i) {
        const int l = 2*i, r = 2*(n-i);
        const float p = float(z[l]*z[l] + z[l+1]*z[l+1] + z[r]*z[r] + z[r+1]*z[r+1]);
        power[i] = p;
        total += p;
        if (float(i) * bin > 16000) continue;
        auto& stitch = view.wool[rib[i]];
        if (p > stitch) stitch = p;
        if (float(i) * bin < 550 || i == n/2) continue;
        high += p;
        if (p > power[best]) best = i;
    }
    if (f.lock > 0) f.lock -= hop;
    if (f.dwell > 0) f.dwell -= hop;
    f.signal = total;
    const bool bright = best && high > 1e-10f && high > .001f * total;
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
    // Keep a noisy cymbal from sending Kit across the room every hop.
    const bool tonal = power[best] > .12f * high;
    const bool stronger = power[best] > 1.32f * power[f.peak];
    const bool nearby = absf(float(best) * bin - view.light) < 2 * bin;
    if (hit || !f.peak || f.dwell <= 0 || (tonal && (nearby || stronger))) {
        // Interpolate the winner itself. A neighbouring bin can be
        // brighter than the previous one on a sustained, sliding note.
        const float l = power[best-1], c = power[best], r = power[best+1];
        const float curve = 2*c-l-r;
        const float offset = curve > 0 ? .5f * (r-l) / curve : 0;
        const float hz = bin * (float(best) + clampf(offset, -.5f, .5f));
        view.light = clampf(hz, 63, 16000);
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
    const float dt = float(1 / sr), glide = 150 * dt;
    const float mix = !s.on || s.type == INS_OFF ? 0 : knob(s.mix);
    const float flutter = knob(s.p[0]), appetite = knob(s.p[1]);
    const float fray = knob(s.p[2]), mend = knob(s.p[3]);
    const float repair = dt / (5.2f - 4.8f * mend);
    float* channel[] = {left, right};
    if (!std::isfinite(wet)) wet = 0;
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
        view.lamp = hand ? clampf(float(hand), 63, 16000) : view.light;
        if (f.hold > 0) f.hold -= dt;
        if (f.rest > 0) f.rest -= dt;
        view.chew = unit(view.chew - 7 * dt);
        view.wild = unit(view.wild - 3.6f * dt);
        const bool lit = hand || f.hold > 0;
        const float awake = lit ? 1 : 0;
        view.awake = flush(view.awake + (awake - view.awake) * dt * (lit ? 170 : 16));
        const float speed = hand ? 180 : 23 + 58 * view.wild;
        f.pos += (view.lamp - f.pos) * dt * speed;
        const float miss = absf(f.pos - view.lamp) / view.lamp;
        const float near = 1 - unit(miss * 2);
        f.phase += 2 * pi * dt * (2 + 4 * near + 6 * view.wild) * view.awake;
        if (f.phase >= 2*pi) f.phase -= 2*pi;
        // A control target each 16 samples, interpolated at audio rate.
        if (!(f.head & 15)) {
            view.wing = s88m::sin(f.phase);
            const float circle = s88m::cos(f.phase) * (.19f - .154f * near);
            view.flight = clampf(f.pos * (1 + circle * f.flutter), 63, 16000);
            f.turn = s88m::tan(pi * clampf(view.flight * dt, 0, .42f));
            if (f.g == 0) f.g = f.turn;
        }
        f.g += (f.turn - f.g) * (900 * dt);
        f.pull += (view.wing - f.pull) * (900 * dt);
        f.wing.tune(f.g, .19f);
        // Turn just the moving band through a quarter cycle at its
        // centre. The wings vary its phase as well as its level.
        const float amount = wet * f.flutter * view.awake;
        const float dip = amount * (.39f + .32f * f.pull + .15f * view.wild);
        const float shift = amount * .21f * f.pull;
        const float pole = f.g / (1 + f.g);
        // A hand shades the wool on the way to a new bite, even with
        // Flutter down. Let the shadow go as soon as the hand lifts.
        f.touch = flush(f.touch + glide * ((hand ? 1.f : 0.f) - f.touch));
        const float shade = .32f * f.touch * wet * f.appetite;
        float y[2];
        for (int c = 0; c < 2; ++c) {
            const float band = f.wing.take(dry[c], c);
            const float delta = pole * (band - f.quarter[c]);
            const float turned = 2 * (f.quarter[c] + delta) - band;
            f.quarter[c] = flush(f.quarter[c] + 2 * delta);
            y[c] = dry[c] - (dip + shade) * band + shift * turned;
        }

        if (lit && (f.hold > 0 || f.signal > 1e-10f) && miss < .014f
            && f.rest <= 0 && mix > 0 && wet * f.appetite > .001f)
            bite(view.lamp);
        for (int j = 0; j < view.places; ++j) {
            auto& h = f.holes[j];
            if (h.hz == 0) continue;
            h.depth = flush(h.depth + (h.size - h.depth) * glide);
            h.size = unit(h.size - repair);
            const float depth = h.depth * f.appetite * wet;
            view.holes[j] = {h.hz, depth};
            if (h.size == 0 && h.depth < .00001f) {
                h = {};
                view.holes[j] = {};
                continue;
            }
            // One deep cut and a separate, shallower nick on one lip.
            if (h.centre.b == 0) {
                const float hz = h.hz * dt;
                h.centre.tune(s88m::tan(pi * clampf(hz, 0, .42f)), .071f);
                const float side = j & 1 ? .921f : 1.067f;
                h.edge.tune(s88m::tan(pi * clampf(hz * side, 0, .43f)), .052f);
            }
            const float loose = depth * view.fray * (.61f + .23f * f.pull);
            for (int c = 0; c < 2; ++c) {
                y[c] -= depth * h.centre.take(y[c], c);
                y[c] -= loose * h.edge.take(y[c], c);
            }
        }
        for (int c = 0; c < 2; ++c) {
            if (y[c] == dry[c] && std::isfinite(channel[c][i])) continue;
            channel[c][i] = gain(dry[c], y[c]);
        }
    }
}
}
