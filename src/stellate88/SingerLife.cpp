// THE SINGER's life (SingerLife.h)
#include "SingerLife.h"

namespace s88 {
namespace singer {
namespace {
constexpr double PI = 3.14159265358979323846;
constexpr double KEEPS[] = { 0.12, 1.0, 0.4, 0.35, 0.35 }; // s: how long each is remembered: a quick
                                                // stray, a slow one, a level, a vibrato's rate and its depth
constexpr double FLICKERS = 0.008;              // s: and a harmonic's own level
constexpr double PHRASE = 0.15;                 // s: a rest as long as this ends a phrase
constexpr double ENDS = 1.3;                    // s: how far from a phrase's end she may begin to tire
constexpr float SETTLES = 0.2f;                 // of a change, each frame: an end that is only now known is no step
} // namespace

void Life::reset(uint32_t s) {
    seed = s;
    level = airy = 0;
    begins = 0;
    vibrato = Swing();
    for (int w = 0; w < STRAYS; ++w) walk[size_t(w)] = chanceOf(seed, uint32_t(w), 6);
    flick.fill(0);
}

void Life::next(const Card& c, int frame, const Vibrato& v) {
    for (int w = 0; w < STRAYS; ++w) {
        const float keep = float(s88m::exp(-HOP / KEEPS[w]));
        walk[size_t(w)] = keep * walk[size_t(w)] + std::sqrt(1 - keep * keep) * chanceOf(seed, uint32_t(w), uint32_t(frame + 7));
    }
    vibrato.turns += HOP * double(v.rate) * (1 + double(walk[3] * c.life.rate));
    vibrato.turns -= std::floor(vibrato.turns);
    vibrato.depth = double(v.depth) * std::max(0.0, 1 + double(walk[4] * c.life.depth));
    vibrato.grows = double(c.life.grows);
    vibrato.grown = double(c.life.grown);
}

void Life::breathe(const Card& c, const Planner& plan, int near, int frame, bool rested, Frame& f) {
    const Card::Life& l = c.life;
    const double t = frame * HOP;
    const Phone& here = plan.phone(near);
    const auto rests = [](const Phone& p) { return p.sound == PAU && p.t1 - p.t0 >= PHRASE; };
    float down = 0, breath = 0;
    if (rests(here)) {
        begins = here.t1;
        // a breath, on the way to the next phrase
        const double lasts = std::min(here.t1 - here.t0 - 0.02, double(l.inhale)), at = (t - (here.t1 - lasts)) / lasts;
        if (rested && here.t1 < NEVER && here.t1 - here.t0 >= double(l.rest) && at > 0 && at < 1) {
            const double s = s88m::sin(PI * s88m::pow(at, 1.5));
            const float swell = float(10 * s88m::log10(s * s + 1e-6));
            for (int i = 0; i < BANDS; ++i) f.noise[i] = std::max(f.noise[i], l.intake[i] + swell);
        }
    } else {
        down = -l.dip * float(s88m::exp(-std::max(0.0, t - begins) / 0.4));
        for (int i = near + 1; i < plan.size(); ++i) {
            const Phone& p = plan.phone(i);
            if (!rests(p)) continue;
            const double long_ = p.t0 - begins, over = std::min(0.6 * long_, ENDS), left = std::max(0.0, p.t0 - t);
            const double tired = over > 0 ? std::max(0.0, 1 - left / over) : 0;
            down -= l.spent * float(tired * tired * std::min(1.0, long_ / 3));
            breath = l.airy * float(s88m::exp(-left / 0.25));
            break;
        }
    }
    level += (down - level) * SETTLES;
    airy += (breath - airy) * SETTLES;
    const float now = level + walk[2] * l.sway;
    const float keep = float(s88m::exp(-HOP / FLICKERS)), fresh = std::sqrt(1 - keep * keep);
    // softer is duller too: the top changes about twice as much as the bottom
    for (int i = 0; i < BINS; ++i) {
        flick[size_t(i)] = keep * flick[size_t(i)] + fresh * chanceOf(seed, uint32_t(STRAYS + i), uint32_t(frame + 7));
        f.env[i] += now * (0.7f + 0.7f * float(i) / (BINS - 1)) + flick[size_t(i)] * l.flicker[i];
    }
    if (!rests(here)) for (int i = 0; i < BANDS; ++i) f.noise[i] += now + airy * f.voiced;
}

} // namespace singer
} // namespace s88
