// Closed-loop optical prints and records. Defects have an address on the
// surface, while grain and contact noise change with each generation.
#pragma once
#include "CopyWord.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
struct FilmSettings {
    int slit = 60, contrast = 20, filmRate = 24, weave = 10, grain = 10, dust = 0;
};
struct DiscSettings {
    int rpm = 333, groove = 20, eccentric = 10, bleed = 0, scratch = 0, crackle = 10;
};

namespace surface {
inline double noise(uint32_t i) {
    i ^= i >> 16; i *= 0x7feb352du; i ^= i >> 15; i *= 0x846ca68bu;
    return double(i ^ (i >> 16)) / 2147483648. - 1.;
}
inline long wrap(long i, long len) {
    if (i >= 0 && i < len) return i;
    i %= len;
    return i < 0 ? i + len : i;
}
} // namespace surface

class FilmCopy {
public:
    void prepare(const FilmSettings& f, long len, double sr, unsigned pass) {
        // The reader averages the light crossing a slit. Weight the outer
        // samples by their fractional overlap with the aperture.
        width = std::clamp(f.slit * sr * .000001, 1., 31.);
        radius = int(std::ceil((width-1)*.5));
        edge = (width - (2*radius-1))*.5;
        frames = std::max(1L, std::lround(double(f.filmRate * len) / sr));
        contrast = f.contrast * .01;
        weave = f.weave * .003;
        dust = f.dust * .01;
        grain = f.grain * 1.5;
        seed = (pass+1u) * 0x9e3779b9u;
    }
    template<class T = int16_t, class Source>
    T sample(const Source& data, long len, long frame, int ch, double colour = 0) const {
        const double at = double(frame)*double(frames)/double(len);
        const auto cell = uint32_t(at);
        const double phase = at - cell;
        // A wandering strip lets a little of the other soundtrack into the gate.
        const double leak = weave * std::abs(surface::noise(cell+17u)) * 4*phase*(1-phase);
        auto read = [&](long i) {
            const auto j = 2*surface::wrap(i,len);
            const float near = data[int(j+ch)], far = data[int(j+1-ch)];
            return near + leak*(far-near);
        };
        double v = read(frame);
        for (int j=1; j<=radius; ++j)
            v += (j==radius ? edge : 1.) * (read(frame-j)+read(frame+j));
        v /= width;
        const double drive = contrast + colour;
        v /= std::sqrt(1 + 5*drive*drive*(v/32768.)*(v/32768.));
        if (dust > 0 && surface::noise(cell+311u) < 2*dust-1) {
            const double centre = .5 + .35 * surface::noise(cell+17u);
            const double mask = std::max(0., 1 - std::abs(phase-centre)*12);
            v *= 1 - mask*mask;
        }
        return copyWord<T>(v + grain*surface::noise(seed ^ (2u*uint32_t(frame)+uint32_t(ch))));
    }
private:
    long frames = 1;
    int radius = 0;
    uint32_t seed = 0;
    double width = 1, edge = 0, contrast = 0, weave = 0, dust = 0, grain = 0;
};

class DiscCopy {
public:
    void prepare(const DiscSettings& d, long len, double sr, unsigned pass) {
        turn = sr * 60 / (d.rpm == 333 ? 100./3 : std::max(1,d.rpm)*.1);
        wear = d.groove * .01;
        drift = std::min(double(len)*.04,turn*.001) * d.eccentric*.01;
        echo = d.bleed * .002;
        scratch = d.scratch * 32.;
        tick = std::max(1.,sr*.0005);
        crackle = d.crackle * .01;
        seed = (pass+1u)*0x9e3779b9u;
    }
    template<class T = int16_t, class Source>
    T sample(const Source& data, long len, long frame, int ch, double colour = 0) const {
        const double cycle = double(frame)/turn;
        const double phase = cycle - std::floor(cycle);
        // The spindle can be off centre. Bring the stylus home at the splice
        // when the recording cuts across a partial revolution.
        const double ramp = std::min(1., double(std::min(frame,len-1-frame))/std::max(1.,tick*32));
        const double pos = double(frame) + ramp * drift * s88m::sin(phase*6.283185307179586);
        auto read = [&](double p) {
            const long i = long(std::floor(p)), a = surface::wrap(i,len);
            const double x = data[int(2*a+ch)],
                         y = data[int(2*(a+1==len ? 0 : a+1)+ch)];
            return x + (p-double(i))*(y-x);
        };
        double v = read(pos);
        const double dull = std::min(1.,wear+colour);
        if (dull > 0) v += dull*.25*(read(pos-1)+read(pos+1)-2*v);
        if (echo > 0) v += echo*(read(pos+turn)-v);
        // A fixed mark crosses the needle once a turn. Two opposing lobes
        // keep the impulse centred. Sparse contact noise varies with the pass.
        const double t = (phase-.25)*turn/tick;
        if (std::abs(t)<1) v += scratch * 4*t*(1-std::abs(t));
        if (crackle > 0) {
            const double n = surface::noise(seed ^ uint32_t(frame));
            if (std::abs(n)>1-crackle*.014) v += 1200*crackle*n;
        }
        return copyWord<T>(v);
    }
private:
    double turn = 1, wear = 0, drift = 0, echo = 0, scratch = 0, tick = 1, crackle = 0;
    uint32_t seed = 0;
};
} // namespace s88
