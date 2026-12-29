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
// the levels that say which vowel a frame is, 200 Hz to 5 kHz, and how one sound's part in it passes into the next's
struct Ruler {
    static constexpr int SOON = Life::SOON;
    int from = 0, to = 0;
    std::array<float, 2 * SOON + 1> blur {};
    Ruler() {
        while (levelHz(from) <= 200) ++from;
        for (to = from; levelHz(to) < 5000;) ++to;
        double all = 0;
        for (int i = -SOON; i <= SOON; ++i) all += s88m::exp(-i * i / 8.0);
        for (int i = -SOON; i <= SOON; ++i) blur[size_t(i + SOON)] = float(s88m::exp(-i * i / 8.0) / all);
    }
};
const Ruler& ruler() { static const Ruler r; return r; }
} // namespace

void Life::reset(uint32_t s) {
    seed = s;
    level = airy = 0;
    begins = 0;
    vibrato = Swing();
    calmer = 0;
    opened = false;
    for (int w = 0; w < STRAYS; ++w) walk[size_t(w)] = chanceOf(seed, uint32_t(w), 6);
    flick.fill(0);
    pushed.fill(0); turned.fill(0);
}

void Life::next(const Card& c, int frame, const Vibrato& v) {
    for (int w = 0; w < STRAYS; ++w) {
        const double memory = w == 3 && c.who != SOPRANO ? 0.16 : KEEPS[w];
        const float keep = float(s88m::exp(-HOP / memory));
        walk[size_t(w)] = keep * walk[size_t(w)] + std::sqrt(1 - keep * keep) * chanceOf(seed, uint32_t(w), uint32_t(frame + 7));
    }
    vibrato.turns += HOP * double(v.rate) * (1 + double(walk[3] * c.life.rate));
    vibrato.turns -= std::floor(vibrato.turns);
    // The phrased rate can move between cycles. Integrate it so phase never jumps.
    const double rate = double(walk[3] * c.life.rate);
    vibrato.strays += HOP * (c.who == SOPRANO ? rate : std::clamp(1.65 * rate, -0.17, 0.17));
    vibrato.wider = double(walk[4] * c.life.depth) - calmer;
    vibrato.depth = double(v.depth) * std::max(0.0, 1 + double(walk[4] * c.life.depth) - calmer);
    vibrato.grows = double(c.life.grows);
    vibrato.grown = double(c.life.grown);
}

// The vowels of the card's shapes, in their order (height.py, LIKE)
static int shapeOf(int sound) {
    static constexpr int ORDER[SHAPES] = { IY, IH, EY, EH, AE, AA, AH, AO, OW, UH, UW, ER };
    for (int i = 0; i < SHAPES; ++i) if (ORDER[i] == sound) return i;
    return -1;
}
void Life::home(const Card& c, int sound, float opens, float much, Frame& f) {
    const int v = shapeOf(sound);
    if (v < 0 || much <= 0) return;
    const Ruler& r = ruler();
    const float* own = &c.high.shapes[size_t(v * BINS)];
    const float* wide = &c.high.shapes[size_t(v * BINS)];
    if (const int o = shapeOf(singer::opened(sound)); o >= 0) wide = &c.high.shapes[size_t(o * BINS)];
    float mean = 0;
    for (int i = r.from; i < r.to; ++i) mean += f.env[i] / float(r.to - r.from);
    for (int i = r.from; i < r.to; ++i) f.env[i] += much * (own[i] + opens * (wide[i] - own[i]) + mean - f.env[i]);
}

// Height.__call__ of tools/sing/learned/height.py
void Life::climbs(const Card& c, const float* env, int sound, Frame& f) {
    std::array<float, KEYS> now {};
    if (isNasal(sound)) now[size_t(SHAPES + sound - M)] = 1;
    else if (isVowel(sound) || isNear(sound)) {
        const Ruler& r = ruler();
        double mean = 0, far[SHAPES], least = 1e9, all = 0;
        for (int i = r.from; i < r.to; ++i) mean += double(env[i]) / (r.to - r.from);
        for (int v = 0; v < SHAPES; ++v) {
            far[v] = 0;
            for (int i = r.from; i < r.to; ++i) {
                const double d = double(env[i]) - mean - double(c.high.shapes[size_t(v * BINS + i)]);
                far[v] += d * d / (r.to - r.from);
            }
            least = std::min(least, far[v]);
        }
        for (double& x : far) all += x = s88m::exp((least - x) / (2 * double(c.high.alike) * double(c.high.alike)));
        for (int v = 0; v < SHAPES; ++v) now[size_t(v)] = float(far[v] / all);
    }
    if (!opened) { shares.fill(now); opened = true; }
    std::copy(shares.begin() + 1, shares.end(), shares.begin());
    shares.back() = now;
    const int steps = c.high.steps;
    const double up = std::max(0.0, std::min(steps - 1.0, 6 * s88m::log2(double(f.hz / c.high.from))));
    if (c.high.much <= 0) return;
    const int k = std::min(int(up), steps - 2);
    const float w = float(up - k);
    for (int s = 0; s < KEYS; ++s) {
        float share = 0;
        for (int i = 0; i < WIDE; ++i) share += ruler().blur[size_t(i)] * shares[size_t(i)][size_t(s)];
        if (share < 1e-5f) continue;
        share *= c.high.much;
        const float* low = &c.high.table[size_t((s * steps + k) * BINS)];
        for (int i = 0; i < BINS; ++i) f.env[i] += share * (low[i] + w * (low[BINS + i] - low[i]));
    }
}

// A breath, as noise in each band. The mouth is already set for what comes next, so it has the colour of her H before that
// vowel. A quick one is snatched, and loudest at its end; a long one fills slowly and eases off; and no two are alike
void Life::inhales(const Card& c, const Planner& plan, int near, double t, double start, double end, double loud, Frame& f) const {
    int vowel = AH;
    for (int i = near; i < plan.size(); ++i) {
        const Phone& p = plan.phone(i);
        if (p.part == NUCLEUS && p.t0 >= end - 0.03) { if (isVowel(p.sound)) vowel = p.sound; break; }
    }
    const uint32_t which = uint32_t(std::nearbyint(start / HOP));
    const double late = std::max(0.8, std::min(2.2, 1.9 - 1.6 * (end - start) + 0.25 * double(chanceOf(seed, 90, which))));
    const double round = 1.7 + 0.29 * std::max(-1.7, std::min(1.7, double(chanceOf(seed, 91, which))));
    const double s = s88m::pow(std::max(0.0, s88m::sin(PI * s88m::pow((t - start) / (end - start), late))), round);
    const float loudness = float(10 * s88m::log10(s + 1e-6) + loud);
    for (int i = 0; i < BANDS; ++i) f.noise[i] = std::max(f.noise[i], c.intake[size_t((vowel - AA) * BANDS + i)] + loudness);
}

// How a held note changes colour, in dB at so many Hz: men's straight notes, less what the rest of this gives already.
// Each harmonic goes its own way, much as its neighbours do, and the top as a whole besides. It is a twentieth of a second
// before a level is another: without this a note's strongest harmonics stood still, and a held vowel hummed
struct Colours {
    static constexpr int NEAR = 3;
    std::array<float, BINS> size {}, top {};
    std::array<float, 2 * NEAR + 1> like {};
    float keep = 0, push = 0, turn = 0;
    Colours() {
        static const double HZ[] = { 100, 200, 300, 440, 620, 850, 1130, 1500, 1950, 2500, 3250, 4200, 5300, 7000 };
        static const double DB[] = { 0.9, 1.0, 0.9, 1.3, 1.5, 2.3, 1.9, 1.6, 2.4, 3.0, 3.4, 3.2, 1.5, 0.5 };
        for (int i = 0; i < BINS; ++i) {
            const double hz = levelHz(i);
            int k = 1;
            while (k < 13 && HZ[k] < hz) ++k;
            const double all = DB[k - 1] + (DB[k] - DB[k - 1]) * std::min(1.0, std::max(0.0, (hz - HZ[k - 1]) / (HZ[k] - HZ[k - 1])));
            const double share = 0.6 * std::min(1.0, std::max(0.0, (hz - 1000) / 1000));
            top[size_t(i)] = float(all * share); size[size_t(i)] = float(all * std::sqrt(1 - share * share));
        }
        double sum = 0;
        for (int i = -NEAR; i <= NEAR; ++i) like[size_t(i + NEAR)] = float(s88m::exp(-i * i / 4.0));
        for (float x : like) sum += double(x * x);
        for (float& x : like) x /= float(std::sqrt(sum));
        const double k = s88m::exp(-HOP / 0.025);
        keep = float(k); push = float(std::sqrt(1 - k * k)); turn = float((1 - k * k) / std::sqrt(1 + k * k));
    }
};
const Colours& colouring() { static const Colours c; return c; }
void prepareLife() { ruler(); colouring(); }
void Life::colours(int frame, Frame& f, float amount) {
    const Colours& c = colouring();
    for (size_t i = 0; i < pushed.size(); ++i) {
        pushed[i] = c.keep * pushed[i] + c.push * chanceOf(seed, uint32_t(200 + i), uint32_t(frame + 7));
        turned[i] = c.keep * turned[i] + c.turn * pushed[i];
    }
    for (int i = 0; i < BINS; ++i) {
        float own = 0;
        for (int k = -Colours::NEAR; k <= Colours::NEAR; ++k) own += c.like[size_t(k + Colours::NEAR)] * turned[size_t(std::clamp(i + k, 0, BINS - 1))];
        f.env[i] += amount * (c.size[size_t(i)] * own + c.top[size_t(i)] * turned[BINS]);
    }
}

// Move the resonances on a slower time scale than a vibrato cycle. Positions
// here are on the 64-bin ERB grid. One bin at 700 Hz is about 55 Hz.
static void vowel(const Card& c, const Phone& p, double t, float sway, float flutter, Frame& f) {
    const auto band = [](float i, float centre, float width) {
        return std::max(0.f, 1 - std::fabs(i - centre) / width);
    };
    const bool open = p.sound == AA || p.sound == AO;
    if (open && (c.who == BASS || c.who == CONTRALTO)) {
        // Bass needs more fundamental, contralto more H2.
        const float low = std::clamp((1.6f - f.hz / c.high.from) * 2, 0.f, 1.f);
        const float centre = float(binOf(f.hz * (c.who == BASS ? 1 : 2)));
        for (int i = 0; i < BINS; ++i)
            f.env[i] += low * (3.5f * band(float(i), centre, 4) - 1.5f * band(float(i), 24, 7));
    }
    if (!open && p.sound != UW) return;
    const double age = t - p.t0, left = p.t1 - t;
    const float held = float(std::clamp((std::min(age, left) - 0.06) / 0.32, 0.0, 1.0));
    if (held <= 0) return;
    // A gradual opening and relaxation. Cap the time so an indefinite
    // live note also opens. Keep the colour moving after it settles.
    const float progress = float(std::clamp(age / std::min(3.8, p.t1 - p.t0), 0.0, 1.0));
    const float arch = float(s88m::sin(PI * progress));
    const float drift = std::clamp(sway, -2.f, 2.f);
    if (open) {
        const float jaw = held * (2.2f * arch - 1.1f + 0.25f * drift);
        const float round = held * (0.65f - 1.6f * progress - 0.2f * drift);
        float env[BINS];
        std::copy_n(f.env, BINS, env);
        for (int i = 10; i < 38; ++i) {
            const float shift = jaw * band(float(i), 20, 9) + round * band(float(i), 27, 9);
            const float x = float(i) - shift;
            const int k = int(x);
            f.env[i] = env[k] + (env[k + 1] - env[k]) * (x - float(k));
        }
        if (c.who == CONTRALTO && p.sound == AO) {
            for (int i = 20; i < 56; ++i)
                f.env[i] += held * (2 + 5 * arch + drift) * band(float(i), 38, 18);
        }
        return;
    }
    // The closed vowel can be left with just one or two strong partials.
    // Let the next resonance through as the lips ease apart.
    const bool low = c.who == BARITONE || c.who == BASS;
    if (!low && c.who != MEZZO) return;
    const float lift = held * (0.55f + 0.45f * arch + 0.35f * progress + 0.1f * drift);
    for (int i = 0; i < BINS; ++i) {
        const float x = float(i);
        f.env[i] += held * (low ? 0.16f : 0.07f) * flutter;
        if (low) f.env[i] += lift * (7 * band(x, 23, 11) + 6 * band(x, 39, 15));
        else f.env[i] += lift * (8 * band(x, 19, 7) + 4 * band(x, 27, 9));
    }
    for (int i = 0; i < BANDS; ++i) f.noise[i] += held * (low ? 8.f : 5.f);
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
        if (const Planner::Intake* in = plan.intakeAt(t)) inhales(c, plan, near, t, in->start, in->end, in->loud, f);
        level = down; airy = breath;
    } else if (rests(here)) {
        begins = here.t1;
        // a breath, on the way to the next phrase
        const double lasts = std::min(here.t1 - here.t0 - 0.02, double(l.inhale)), at = (t - (here.t1 - lasts)) / lasts;
        if (rested && here.t1 < NEVER && here.t1 - here.t0 >= double(l.rest) && at > 0 && at < 1)
            inhales(c, plan, near, t, here.t1 - lasts, here.t1, double(l.taken), f);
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
    const float now = level + (!phrased ? walk[2] * l.sway : c.spread > 0 ? 2 * c.spread * walk[2] * l.sway : 0);
    const float keep = float(s88m::exp(-HOP / FLICKERS)), fresh = std::sqrt(1 - keep * keep);
    // softer is duller too: the top changes about twice as much as the bottom
    for (int i = 0; i < BINS; ++i) {
        flick[size_t(i)] = keep * flick[size_t(i)] + fresh * chanceOf(seed, uint32_t(STRAYS + i), uint32_t(frame + 7));
        f.env[i] += now * (0.7f + 0.7f * float(i) / (BINS - 1)) + flick[size_t(i)] * l.flicker[i];
    }
    if (c.spread > 0) colours(frame, f, 1.8f * c.spread);
    if (c.who != SOPRANO && isVowel(here.sound)) vowel(c, here, t, walk[2], flick[0], f);
    if (!rests(here)) for (int i = 0; i < BANDS; ++i) f.noise[i] += now + airy * f.voiced;
}

} // namespace singer
} // namespace s88
