// VESPERS (docs/CLASSICS.md): one clock for every key. Twelve notes are counted down from it, and each octave below is the one above
// halved, so all the keys can sound at once and the octaves never move against each other. What makes strings of it is the
// ensemble: three lines of buckets, each a third of a turn behind the last. The same notes go through fixed resonances for two
// choirs, and through ten shutters, which are the vocoder: a band of the sound behind each, and how loud the same band of
// what speaks is, is how far it opens. Nobody need speak: a hand can set them, and they can chant by themselves.
//
// It stands once for its track (Life::Instrument) and reads which keys are down from the track's own notes.
#include "Unit.h"
#include "FxPack.h"
#include "OscLanes.h"

namespace s88 {
namespace unit {
namespace {
using namespace analog;
constexpr int BLOCK = 16, KEYS = 128, SHUTTERS = 10; constexpr double TWO_PI = 6.283185307179586;
// the middle of each shutter's band, a little under half an octave from the next
constexpr double BAND[SHUTTERS] = { 200, 290, 425, 620, 905, 1300, 1900, 2800, 4100, 6000 };
constexpr float VOWEL[4][SHUTTERS] = { // ah, oh, oo, ee
    { .3f, .45f, .6f, 1, .95f, .8f, .25f, .45f, .25f, .1f }, { .45f, .7f, 1, .8f, .6f, .25f, .12f, .25f, .12f, .05f }, { .8f, 1, .6f, .35f, .3f, .12f, .1f, .12f, .06f, .03f }, { .7f, 1, .4f, .12f, .1f, .2f, .75f, .95f, .6f, .3f } };
// where the two choirs ring: ah, by a man's throat and a woman's (Peterson and Barney's averages, 1952), and one above
constexpr double MEN[4] = { 730, 1090, 2440, 3300 }, WOMEN[4] = { 850, 1220, 2810, 3900 }; constexpr float RING[4] = { 1, .7f, .34f, .2f };

double round_(double t) { const double p = t - std::floor(t), x = p < .5 ? 4 * p - 1 : 3 - 4 * p; return x * (1.5 - .5 * x * x); }
// a saw at a phase of 32 bits, its corner spread over the four samples round it. OVER: one over its step
inline float saw(uint32_t ph, float over) {
    const float p = float(ph) * float(1 / Lanes::WHOLE); float y = 2 * p - 1; const float after = p * over, before = (1 - p) * over;
    if (after < 2) y += 2 * float(analog::Corners::rise(-double(after))); if (before < 2) y -= 2 * float(analog::Corners::rise(-double(before))); return y;
}

struct Vespers final : Unit {
    enum { Tune, Bend, Strings16, Strings8, Strings4, Men, Women, Through, Tone, Attack, LetGo, Vibrato, VibratoRate, VibratoWait, Ensemble, EnsembleRate, Speak, Chant,
           ChantRate, Breath, Lag, Shutter1, Shutter2, Shutter3, Shutter4, Shutter5, Shutter6, Shutter7, Shutter8, Shutter9, Shutter10, Volume, Mic };
    uint64_t clock[12] = {}; uint32_t last[4] = {}; float key[KEYS] = {}; int live[KEYS] = {}, lives = 0, at = BLOCK, ready = 0, keys = 0, note = 60; bool down[KEYS] = {}, held = false; uint32_t rng = 5;
    double pulled = 0, bright1 = 0, bright2 = 0, low = 0, vib = 0, age = 0, quiet = 0, now[3] = {}, darkS = 0, darkS2 = 0, hiss1 = 0, hiss2 = 0, keyed = 0; static constexpr int LEVELS = 9; double cut_ = 0; float level[LEVELS] = {}, eager[KEYS] = {}; bool fresh = true; Bucket line; Bands ring, ears, ears2, slats, slats2; float heard[Bands::N] = {}, open[Bands::N] = {}, shown[SHUTTERS] = {}, loudest = 0;
    float in_[maxIn] = {}, L[BLOCK] = {}, R[BLOCK] = {}, micIn[BLOCK] = {}, wide[2] = {}; SongClock song; double hz = 440; int since = 0;

    double draw() { rng = rng * 1664525u + 1013904223u; return double(int32_t(rng)) / 2147483648.; }
    void reset() override {
        rng = 5; for (uint64_t& c : clock) c = uint32_t(int64_t((draw() + 1) * .5 * 4294967295.)); for (int i = 0; i < KEYS; ++i) { key[i] = 0; down[i] = false; } lives = keys = 0; ready = 0; at = 0; held = false; fresh = true; quiet = age = vib = pulled = bright1 = bright2 = low = darkS = darkS2 = hiss1 = hiss2 = keyed = 0; for (float& x : level) x = 0; for (float& x : eager) x = 1; for (uint32_t& q : last) q = 0; for (float& x : shown) x = 0; loudest = 0; note = 60; cut_ = 0; line = Bucket();
        for (float& x : heard) x = 0; for (float& x : open) x = 0; for (float& x : micIn) x = 0;
        ring = ears = ears2 = slats = slats2 = Bands();
        for (int i = 0; i < 4; ++i) { ring.set(i, MEN[i], 7 + i, sr); ring.set(4 + i, WOMEN[i], 7 + i, sr); }
        for (int i = 0; i < SHUTTERS; ++i) for (Bands* b : { &ears, &ears2, &slats, &slats2 }) b->set(i, BAND[i] * (b == &ears || b == &slats ? .94 : 1.06), 3.4, sr);
    }
    void start(const NoteOn&) override {}
    // which keys are down in this block
    void look(const Block& b, int count) {
        bool was = false; for (int i = 0; i < 4; ++i) was = was || last[i] != 0; uint32_t d[4] = {}; const double exact = 69 + 12 * s88m::log2(std::max(1., b.hz) / 440); if (b.held) note = std::clamp(int(std::lround(exact)), 0, 127); pulled = exact - double(std::lround(exact));
        if (b.song.struck != nullptr) {
            for (int i = 0; i < 4; ++i) d[i] = b.song.struck->down[i];
            for (int q = 0; q < b.song.struck->n; ++q) { const auto& s = b.song.struck->now[q]; if (s.at >= b.song.at + count && s.note >= 0) d[s.note >> 5 & 3] &= ~(1u << (s.note & 31)); }
        }
        if (b.held && (d[0] | d[1] | d[2] | d[3]) == 0) d[note >> 5 & 3] |= 1u << (note & 31);
        keys = 0; bool any = false; for (int i = 0; i < KEYS; ++i) { const bool on = d[i >> 5] >> (i & 31) & 1; keys += on; any = any || on; if (on && !down[i] && key[i] <= 0) { live[lives++] = i; key[i] = 1e-6f; eager[i] = float(1 + .22 * draw()); } /* (each comes a little sooner or later than the last) */ down[i] = on; }
        if (any && !was) age = 0; for (int i = 0; i < 4; ++i) last[i] = d[i]; held = any;
    }
    void control(const Block& b) override {
        const int count = std::clamp(b.n, 1, BLOCK); look(b, count); const float* in = b.in; const double t = b.song.time;
        // the clock, and what moves it
        const double wait = in[VibratoWait], come = wait <= 0 ? 1 : std::clamp((age - wait) / std::max(.05, .6 * wait), 0., 1.); age += count / sr;
        const double sharp = (in[Tune] + in[Bend] + pulled + .5 * come * in[Vibrato] * in[Vibrato] * round_(t * in[VibratoRate])) / 12, base = 16.3515978313 * pow2(sharp) / sr; // (the lowest C: every other is it, times two)
        uint32_t step_[12]; for (int i = 0; i < 12; ++i) step_[i] = uint32_t(base * pow2(i / 12.) * Lanes::WHOLE);
        const float up = float(1 - s88m::exp(-count / (std::max(.001, double(in[Attack]) / 2.5) * sr))), off = float(1 - s88m::exp(-count / (std::max(.002, double(in[LetGo]) / 3) * sr)));
        float strings[BLOCK] = {}, mid[BLOCK] = {}, high[BLOCK] = {};
        // (a slider goes to where it is in some five milliseconds, and in a line from sample to sample)
        const float target[LEVELS] = { in[Strings16], in[Strings8], in[Strings4], in[Men], in[Women], in[Through], in[Ensemble], in[Volume], in[Speak] }; float go[LEVELS]; const float ease_ = fresh ? 1.f : float(1 - s88m::exp(-count / (.0025 * sr)));
        for (int i = 0; i < LEVELS; ++i) { float to = level[i] + (target[i] - level[i]) * ease_; if (std::fabs(to - target[i]) < 1e-5f) to = target[i]; if (fresh) level[i] = to; go[i] = (to - level[i]) / float(count); }
        const auto up_ = [&](int i) { return std::max(level[i], level[i] + go[i] * float(count)); }; const bool sung = up_(3) > 0 || up_(4) > 0 || up_(5) > 0;
        for (int q = 0; q < lives;) {
            const int k = live[q], pc = k % 12, oct = k / 12; const float from = key[k], to = down[k] ? 1.f : 0.f; float next = from + (to - from) * (down[k] ? std::min(1.f, up * eager[k]) : off); if (!down[k] && next < 3e-5f) next = 0; const float by = (next - from) / float(count); key[k] = next;
            // (key 12 is the clock's own C. An octave up is one bit further along the same counter)
            const float one = float(1 / (double(step_[pc]) / Lanes::WHOLE));
            // (above its 32 bits the counter goes on counting its own turns, and those are the octaves under it)
            const auto at_ = [&](int o) { return uint32_t(o < 0 ? clock[pc] >> -o : clock[pc] << o); }; const auto by_ = [&](int o) { return o < 0 ? step_[pc] >> -o : step_[pc] << o; }; const auto long_ = [&](int o) { return o < 0 ? one * float(1 << -o) : one / float(1 << o); }; const int o8 = oct - 1, o4 = std::min(10, o8 + 1), o16 = o8 - 1;
            const uint32_t s8 = by_(o8), s4 = by_(o4), s16_ = by_(o16); uint32_t p8 = at_(o8), p4 = at_(o4), p16 = at_(o16); const float v8 = long_(o8), v4 = long_(o4), v16 = long_(o16), thin = std::clamp((v4 - 4) / 2, 0.f, 1.f), thin8 = std::clamp((v8 - 4) / 2, 0.f, 1.f), thin16 = std::clamp((v16 - 4) / 2, 0.f, 1.f); // (thin: the 4' part is gone by a quarter of the rate, and goes little by little)
             float e = from; const bool want4 = up_(2) > 0 || sung, want16 = up_(0) > 0;
            for (int i = 0; i < count; ++i) {
                p8 += s8; p4 += s4; p16 += s16_; e += by; const float a = thin8 > 0 ? thin8 * saw(p8, v8) * e : 0, c = want4 && thin > 0 ? thin * saw(p4, v4) * e : 0, d = want16 && thin16 > 0 ? thin16 * saw(p16, v16) * e : 0;
                strings[i] += (level[1] + go[1] * float(i)) * a + (level[2] + go[2] * float(i)) * c + (level[0] + go[0] * float(i)) * d; mid[i] += a; high[i] += c;
            }
            if (next <= 0 && !down[k]) live[q] = live[--lives]; else ++q;
        }
        for (int i = 0; i < 12; ++i) clock[i] += uint64_t(step_[i]) * uint64_t(count);
        // the shutters: where the hand has them, or a vowel, or what speaks
        const double turn = t * in[ChantRate], part = turn - std::floor(turn), ease = part < .6 ? 0 : (part - .6) / .4, soft_ = ease * ease * (3 - 2 * ease); const int v = int(int64_t(std::floor(turn)) & 3); const bool said = plug(Mic); float stand[SHUTTERS];
        for (int i = 0; i < SHUTTERS; ++i) { const float hand = in[Shutter1 + i], w = float(VOWEL[v][i] + (VOWEL[(v + 1) & 3][i] - VOWEL[v][i]) * soft_); stand[i] = hand * hand * (1 - in[Chant]) + w * w * in[Chant]; }
        const float slow = float(step(in[Lag], sr)), fast = float(step(.002, sr)), breath = in[Breath] * in[Breath];
        const double cutTo = step(1 / (TWO_PI * in[Tone]), sr); if (fresh) cut_ = cutTo; const double cutBy = (cut_ + (cutTo - cut_) * ease_ - cut_) / count, bass = step(1 / (TWO_PI * 120), sr), band = step(1 / (TWO_PI * 9000), sr), hissing = step(1 / (TWO_PI * 5200), sr), rate = in[EnsembleRate]; double by[3]; for (int q = 0; q < 3; ++q) { const double ph = q / 3., ms = 5.2 + 1.55 * round_(t * .63 * rate + ph) + .24 * round_(t * 5.9 * rate + ph), to = ms * .001 * sr; if (fresh) now[q] = to; by[q] = std::clamp((to - now[q]) / count, -.2, .2); } fresh = false;
        float feed[Bands::N] = {}, got[Bands::N], got2[Bands::N]; for (Bands* q : { &ring, &ears, &ears2, &slats, &slats2 }) q->calm(); loudest = 0;
        for (int i = 0; i < count; ++i) {
            cut_ += cutBy; const double cut = cut_; const float speak = said ? level[8] + go[8] * float(i) : 0.f, men = level[3] + go[3] * float(i), women = level[4] + go[4] * float(i), through = level[5] + go[5] * float(i), wet = level[6] + go[6] * float(i); const double volume = .42 * (level[7] + go[7] * float(i));
            bright1 += (strings[i] - bright1) * cut; bright2 += (bright1 - bright2) * cut; low += (bright2 - low) * bass; double x = bright2 - low;
            if (men > 0 || women > 0) { const float a = mid[i] * men * 4.2f, c = high[i] * women * 4.2f; for (int q = 0; q < 4; ++q) { feed[q] = a * RING[q]; feed[4 + q] = c * RING[q]; } for (int q = 8; q < Bands::N; ++q) feed[q] = 0; ring.run(feed, got); for (int q = 0; q < 8; ++q) x += (q & 1 ? -1 : 1) * got[q]; }
            if (said) { const float m = micIn[i]; for (float& q : feed) q = m; ears.run(feed, got); ears2.run(got, got2); for (int q = 0; q < SHUTTERS; ++q) { const float a = std::fabs(got2[q]); heard[q] += (a - heard[q]) * (a > heard[q] ? fast : slow); } }
            if (through > 0 || said) {
                const float air = float(draw()) * breath * std::min(1.f, .4f + .2f * float(keys)) * (held ? 1.f : 0.f), c = (mid[i] + .6f * high[i]) * .8f + air; for (float& q : feed) q = c; slats.run(feed, got); slats2.run(got, got2); float s = 0;
                for (int q = 0; q < SHUTTERS; ++q) { const float to = stand[q] * (1 - speak) + speak * std::min(2.5f, 9 * heard[q]); open[q] += (to - open[q]) * slow; s += (q & 1 ? -3.4f : 3.4f) * got2[q] * open[q] * (1 + .12f * float(q)); } x += through * s;
                // what is too high for the shutters goes straight through while a key is down: an S, a T
                if (said) { const double m = micIn[i]; keyed += ((held ? 1. : 0.) - keyed) * slow; hiss1 += (m - hiss1) * hissing; const double a = m - hiss1; hiss2 += (a - hiss2) * hissing; x += 1.6 * keyed * through * speak * (a - hiss2); }
            }
            darkS += (x - darkS) * band; darkS2 += (darkS - darkS2) * band; line.put(float(darkS2)); float y[3]; for (int q = 0; q < 3; ++q) { now[q] += by[q]; y[q] = line.read(now[q]); }
            const double dry = x * (1 - .75 * wet), l = dry + wet * (.75 * y[0] + .5 * y[1] - .15 * y[2]), r = dry + wet * (.75 * y[2] + .5 * y[1] - .15 * y[0]);
            L[i] = float(1.4 * soft(volume * l / 1.4)); R[i] = float(1.4 * soft(volume * r / 1.4)); loudest = std::max(loudest, std::fabs(L[i]));
        }
        for (double* q : { &bright1, &bright2, &low, &darkS, &darkS2 }) if (std::fabs(*q) < 1e-18) *q = 0; for (int q = 0; q < SHUTTERS; ++q) shown[q] = up_(5) > 0 || said ? open[q] : stand[q];
        for (int i = 0; i < LEVELS; ++i) level[i] += go[i] * float(count); fresh = false; for (double* q : { &hiss1, &hiss2, &keyed }) if (std::fabs(*q) < 1e-18) *q = 0;
        for (float& x : micIn) x = 0; // (heard once: a short block does not leave its end for the next)
        at = 0; ready = count; quiet = lives == 0 ? quiet + count / sr : 0;
    }
    void end(const float* in, float* o) override { if (ready < 1) { o[0] = o[1] = 0; return; } const int i = std::min(at++, ready - 1); o[0] = L[i]; o[1] = R[i]; micIn[i] = float(sound_(in[Mic])); }
    static double sound_(float x) { return std::isfinite(x) ? std::clamp(double(x), -8., 8.) : 0; }
    bool done() const override { return !held && lives == 0 && quiet > .2; }
    // what its face draws: whether it sounds, how many keys are down, how loud it is, whether something speaks, and how far each shutter is open
    int says(float* o, int most) override { if (most < 4 + SHUTTERS) return 0; o[0] = lives > 0; o[1] = float(keys); o[2] = loudest; o[3] = plug(Mic); for (int i = 0; i < SHUTTERS; ++i) o[4 + i] = std::sqrt(std::max(0.f, shown[i])); return 4 + SHUTTERS; }
};
} // namespace

const Decl& vespers() {
    static const Decl d = [] {
        Decl w { "vespers", "One clock divided down for every key: strings, two choirs, and ten shutters that whatever comes in at MIC can open", {
        { "tune", "semitones", -2, 2, 0, Rate::Control, Curve::Lin, "The one clock that every key is divided from" },
        { "bend", "semitones", -7, 7, 0, Rate::Control, Curve::Lin, "The pitch wheel" },
        { "strings16", "", 0, 1, .3f, Rate::Control, Curve::Lin, "The strings, an octave down" },
        { "strings8", "", 0, 1, .8f, Rate::Control, Curve::Lin, "The strings" },
        { "strings4", "", 0, 1, .2f, Rate::Control, Curve::Lin, "The strings, an octave up" },
        { "men", "", 0, 1, 0, Rate::Control, Curve::Lin, "A choir of low voices" },
        { "women", "", 0, 1, 0, Rate::Control, Curve::Lin, "A choir of high ones, an octave up" },
        { "through", "", 0, 1, 0, Rate::Control, Curve::Lin, "What goes through the shutters" },
        { "tone", "Hz", 200, 16000, 5200, Rate::Control, Curve::Log, "How bright the strings are" },
        { "attack", "s", .002f, 5, .09f, Rate::Control, Curve::Log, "How slowly a key comes" },
        { "let_go", "s", .01f, 10, .6f, Rate::Control, Curve::Log, "How long it stays" },
        { "vibrato", "", 0, 1, 0, Rate::Control, Curve::Lin, "" },
        { "vibrato_rate", "Hz", .5f, 10, 5.4f, Rate::Control, Curve::Log, "" },
        { "vibrato_wait", "s", 0, 3, .4f, Rate::Control, Curve::Lin, "How long after the first key it comes" },
        { "ensemble", "", 0, 1, .85f, Rate::Control, Curve::Lin, "Three lines of buckets, each a third of a turn behind the last" },
        { "ensemble_rate", "", .2f, 3, 1, Rate::Control, Curve::Log, "Slower, or faster than it was made" },
        { "speak", "", 0, 1, 1, Rate::Control, Curve::Lin, "How far what comes in at MIC moves the shutters" },
        { "chant", "", 0, 1, 0, Rate::Control, Curve::Lin, "It sings by itself: ah, oh, oo, ee" },
        { "chant_rate", "Hz", .05f, 8, .5f, Rate::Control, Curve::Log, "How many vowels a second" },
        { "breath", "", 0, 1, .15f, Rate::Control, Curve::Lin, "Air through the shutters, beside the strings" },
        { "lag", "s", .002f, .5f, .02f, Rate::Control, Curve::Log, "How heavy the shutters are" },
        { "shutter1", "", 0, 1, .35f, Rate::Control, Curve::Lin, "200 Hz" },
        { "shutter2", "", 0, 1, .7f, Rate::Control, Curve::Lin, "290 Hz" },
        { "shutter3", "", 0, 1, 1, Rate::Control, Curve::Lin, "425 Hz" },
        { "shutter4", "", 0, 1, .75f, Rate::Control, Curve::Lin, "620 Hz" },
        { "shutter5", "", 0, 1, .5f, Rate::Control, Curve::Lin, "905 Hz" },
        { "shutter6", "", 0, 1, .35f, Rate::Control, Curve::Lin, "1300 Hz" },
        { "shutter7", "", 0, 1, .6f, Rate::Control, Curve::Lin, "1900 Hz" },
        { "shutter8", "", 0, 1, .4f, Rate::Control, Curve::Lin, "2800 Hz" },
        { "shutter9", "", 0, 1, .25f, Rate::Control, Curve::Lin, "4100 Hz" },
        { "shutter10", "", 0, 1, .15f, Rate::Control, Curve::Lin, "6000 Hz" },
        { "volume", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" },
        { "mic", "", -1, 1, 0, Rate::Audio, Curve::Lin, "What speaks: a voice, a drum, anything" },
        }, { { "left" }, { "right" } }, {}, { 14, 1, false, true }, Life::Instrument, [](const Decl& D, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> {
            auto u = std::make_unique<Vespers>(); u->decl = &D; u->sr = sr; u->reset(); return u; } };
        w.spread = true; return w;
    }();
    return d;
}
S88_UNIT(vespers)
} // namespace unit
} // namespace s88
