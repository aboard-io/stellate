// Late returns to the pair. Only the first wall returns drive these paths.
// No microphone output is fed back to a string, a stand or a mixer insert.
#pragma once
#include "Room.h"
#include <cmath>
#include <vector>

namespace s88::tabletop {

class Scatter {
    struct Path {
        std::vector<float> line;
        float delay = 0, goal = 0, low = 0;
    } p[4];
    unsigned now = 0, valid = 0, mask = 0;
    float rate = 48000, back = 0, target = 0, openness = 0;
    RoomIs last {};
public:
    void prepare(double sr) {
        rate = float(sr);
        // At 40 x 40 x 15 m, the longest of these paths is under 80 ms.
        unsigned n = 1;
        while (n < rate * .09f + 2) n *= 2;
        for (auto& a : p) a.line.assign(n, 0);
        mask = n - 1;
        reset();
    }
    void reset() {
        now = valid = 0;
        last.on = false;
        for (auto& a : p) a.low = 0;
    }
    void set(const RoomIs& r, float open) {
        if (last.on && last.w == r.w && last.d == r.d && last.h == r.h && last.walls == r.walls) return;
        // Mean free path 4V/S, in cm. Stagger the four trips to avoid
        // repeated coincident returns in square rooms.
        const float mean = 2 / (1/r.w + 1/r.d + 1/r.h);
        constexpr float scale[] = {.71f, .89f, 1.09f, 1.31f};
        for (int i = 0; i < 4; ++i) {
            p[i].goal = std::clamp(mean * scale[i] * rate / 34300, 2.f, float(mask - 1));
            if (!last.on) p[i].delay = p[i].goal;
        }
        target = WALLS[r.walls].back;
        if (!last.on) back = target;
        openness = open;
        last = r;
    }
    void add(float& l, float& r) {
        float y[4];
        for (int i = 0; i < 4; ++i) {
            Path& a = p[i];
            a.delay += std::clamp(a.goal - a.delay, -.05f, .05f);
            const unsigned n = unsigned(a.delay);
            const float f = a.delay - float(n);
            const float v = (valid >= n ? (1-f)*a.line[(now-n)&mask] : 0)
                          + (valid > n ? f*a.line[(now-n-1)&mask] : 0);
            a.low += openness * (v - a.low);
            if (std::fabs(a.low) < 1e-20f) a.low = 0;
            y[i] = a.low;
        }
        // Orthogonal scattering, followed by one material loss per trip.
        // Linear interpolation and the low pass cannot amplify a fixed path.
        back += (target - back) * .002f;
        const float g = back * .5f;
        const float a = y[0]+y[1], b = y[0]-y[1], c = y[2]+y[3], d = y[2]-y[3];
        p[0].line[now] = g*(a+c) + .5f*l;
        p[1].line[now] = g*(b+d) + .5f*r;
        p[2].line[now] = g*(a-c) - .5f*r;
        p[3].line[now] = g*(b-d) + .5f*l;
        l += g * .32f * (a-d);
        r += g * .32f * (b+c);
        now = (now+1)&mask;
        valid = std::min(mask, valid+1);
    }
};

} // namespace s88::tabletop
