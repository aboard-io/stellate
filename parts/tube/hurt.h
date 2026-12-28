#pragma once
#include <algorithm>

namespace s88::parts {
// Project the contact onto the nearest leg of the folded centreline.
// Room vectors are x, depth, height. Pictures use x, height, depth.
template<class P, class Point>
float along(Point p) {
    double best = 1e12, at = 0;
    const auto* a = P::path[0];
    for (const auto& b : P::path) {
        const double x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2];
        const double u = p.x-a[0], v = p.z-a[1], w = p.y-a[2];
        const double d = x*x + y*y + z*z;
        if (d == 0) continue;
        const double f = std::clamp((u*x + v*y + w*z)/d, 0., 1.);
        const double dx = u-f*x, dy = v-f*y, dz = w-f*z;
        const double error = dx*dx + dy*dy + dz*dz;
        if (error < best) {
            best = error;
            at = a[3] + f*(b[3]-a[3]);
        }
        a = b;
    }
    return float(at);
}

struct Dent {
    float at = 0, depth = 0;

    void apply(Deeds& d, double bore) const {
        if (depth <= 0 || d.spots == Deeds::MOST) return;
        const float shut = std::min(.95f, depth * .01f);
        d.spot[d.spots++] = Deeds::squeeze(at, float(250 * bore), 1-shut, .04f*shut);
    }
};
}
