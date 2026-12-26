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
constexpr float INTAKE = 34;                     // dB: the card's breath is so far under her voice
constexpr float SETTLES = 0.2f;                 // of a change, each frame: an end that is only now known is no step
// where each level is, in octaves, and the edges of what is looked at
struct Ruler {
    std::array<double, BINS> octave {};
    double low = s88m::log2(150.0), high = s88m::log2(1000.0), reach = s88m::log2(2.5);
    Ruler() { for (int i = 0; i < BINS; ++i) octave[size_t(i)] = s88m::log2(levelHz(i)); }
};
const Ruler& ruler() { static const Ruler r; return r; }
} // namespace
void prepareLife() { ruler(); }

void Life::reset(uint32_t s) {
    seed = s;
    level = airy = 0;
    begins = 0;
    vibrato = Swing();
    opened = false;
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
    vibrato.strays += HOP * double(walk[3] * c.life.rate);
    vibrato.wider = double(walk[4] * c.life.depth);
    vibrato.depth = double(v.depth) * std::max(0.0, 1 + double(walk[4] * c.life.depth));
    vibrato.grows = double(c.life.grows);
    vibrato.grown = double(c.life.grown);
}

// open_up of life.py: it smooths over 16 frames each way, and here it is 8
void Life::opens(const float* env, int sound, Frame& f) {
    const Ruler& r = ruler();
    const auto& OCTAVE = r.octave;
    const double LOW = r.low, HIGH = r.high, REACH = r.reach;
    float most = -1000;
    int from = 0, to = 0;
    for (int i = 0; i < BINS && OCTAVE[size_t(i)] < HIGH; ++i) if (OCTAVE[size_t(i)] > LOW) { if (to == 0) from = i; to = i + 1; most = std::max(most, env[i]); }
    double sum = 0, all = 0;
    for (int i = from; i < to; ++i) {
        const double w = s88m::pow(10.0, double(env[i] - most) / 5);
        sum += w * OCTAVE[size_t(i)];
        all += w;
    }
    const float first = float(sum / all);
    const float hum = isNasal(sound), rings = isVowel(sound) || isNasal(sound) || isNear(sound);
    if (!opened) { firsts.fill(first); open.fill(rings); hums.fill(hum); opened = true; }
    std::copy(firsts.begin() + 1, firsts.end(), firsts.begin());
    std::copy(open.begin() + 1, open.end(), open.begin());
    std::copy(hums.begin() + 1, hums.end(), hums.begin());
    firsts.back() = first;
    open.back() = rings;
    hums.back() = hum;
    const auto smooth = [](const std::array<float, WIDE>& x, double sigma) {
        double y = 0, n = 0;
        for (int i = 0; i < WIDE; ++i) { const double w = s88m::exp(-0.5 * (i - SOON) * (i - SOON) / (sigma * sigma)); y += w * double(x[size_t(i)]); n += w; }
        return y / n;
    };
    const double pitch = s88m::log2(double(f.hz)), opens = smooth(open, 2);
    const double lift = opens * std::max(0.0, std::min(1.2, pitch - smooth(firsts, 4)));
    if (lift > 0) {
        float was[BINS];
        std::copy(std::begin(f.env), std::end(f.env), was);
        for (int i = 0; i < BINS; ++i) {
            const double far = (OCTAVE[size_t(i)] - pitch) / REACH, by = lift * std::max(0.0, std::min(1.0, 1 - far));
            if (by <= 0) break;
            const double at = std::max(0.0, std::min(BINS - 1.001, binOf(s88m::pow(2.0, OCTAVE[size_t(i)] - by))));
            const int k = int(at);
            f.env[i] = was[k] + float(at - k) * (was[k + 1] - was[k]);
        }
    }
    // a closed mouth cannot open: a hum stays a little under the vowels as those grow, and that inside a B, a D
    // or a G does not grow at all
    const float under = float((4 * smooth(hums, 2) + 8 * (1 - opens)) * std::max(0.0, std::min(1.3, pitch - s88m::log2(260.0))));
    for (int i = 0; i < BINS; ++i) f.env[i] -= under;
}

void Life::breathe(const Card& c, const Planner& plan, int near, int frame, bool rested, Frame& f) {
    const Card::Life& l = c.life;
    const double t = frame * HOP;
    const Phone& here = plan.phone(near);
    const auto rests = [](const Phone& p) { return p.sound == PAU && p.t1 - p.t0 >= PHRASE; };
    float down = 0, breath = 0;
    const bool phrased = plan.phrased(t); // (the phrasing has all of this, and says how loud each breath is)
    if (phrased) {
        down = float(plan.loudAt(t, &vibrato));
        breath = float(plan.airyAt(t));
        if (rests(here)) begins = here.t1;
        if (const Planner::Intake* in = plan.intakeAt(t)) {
            const double s = s88m::sin(PI * s88m::pow((t - in->start) / (in->end - in->start), 1.5));
            const float swell = float(10 * s88m::log10(s * s + 1e-6) + in->loud) + INTAKE;
            for (int i = 0; i < BANDS; ++i) f.noise[i] = std::max(f.noise[i], l.intake[i] + swell);
        }
        level = down; airy = breath;
    } else if (rests(here)) {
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
    const float now = level + (phrased ? 0 : walk[2] * l.sway);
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
