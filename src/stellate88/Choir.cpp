// CHOIR: several singers on one note (Kinds.h's FORMANT). Up to eight, each with a voice of their own: a pitch a little
// off the others', wandering; a vibrato of their own rate that arrives when it is ready; a throat of their own size; a
// moment to come in and to stop; a place in the room. Each voice sends a glottal pulse and a trace of
// breath through five resonances, the vowel.
//
// The numbers are measured, not guessed: the resonances' places, levels and widths are the middle of twenty singers' held
// tones (11 men, 9 women; docs/GM-MODELS.md says how they were taken), men's and women's apart. The third resonance and
// over are held 4 dB under a soloist's: choir singers do not make a soloist's ring (Rossing, Sundberg and Ternstrom
// 1986). The spread of pitch within a section, some 10 cents, is Ternstrom's (1993).
//
// The note stays in tune whatever they do: the singers come in pairs, one as far over the note as the other is under,
// and what wandering they share is taken out. Four singers are worked at a time, so the compiler makes one instruction
// of the four.
#include "Kinds.h"
#include "Glottis.h"
#include "Model.h"

namespace s88 {
namespace kind {
namespace {

constexpr int SINGERS = 8, BANDS = 5, FOUR = 4;

struct Vowel { float hz[BANDS], db[BANDS], wide[BANDS]; };
// A E I O U, the men's then the women's
const Vowel VOWELS[2][5] = {
    { { { 704, 1124, 2450, 3300, 3900 }, { 0, -5, -15, -12, -28 }, { 199, 130, 339, 260, 300 } },
      { { 425, 1673, 2406, 3267, 4100 }, { -4, 0, -5, -12, -24 }, { 170, 148, 300, 316, 300 } },
      { { 301, 1798, 2350, 2900, 3600 }, { -4, -2, -3, -8, -30 }, { 90, 110, 300, 350, 300 } },
      { { 461, 809, 2516, 2900, 3500 }, { 0, -2, -13, -15, -30 }, { 199, 229, 339, 373, 300 } },
      { { 319, 706, 2333, 3149, 3900 }, { 0, -2, -15, -20, -38 }, { 160, 229, 200, 399, 300 } } },
    { { { 770, 1340, 3057, 3842, 4708 }, { 0, -13, -20, -16, -30 }, { 199, 229, 339, 399, 300 } },
      { { 443, 2000, 2735, 3777, 5000 }, { -2, -2, -4, -11, -26 }, { 170, 229, 200, 355, 450 } },
      { { 319, 2421, 3309, 4039, 4939 }, { -2, -2, -19, -20, -28 }, { 100, 130, 339, 250, 450 } },
      { { 452, 1059, 2904, 3676, 4640 }, { 0, -5, -32, -22, -40 }, { 184, 229, 250, 399, 300 } },
      { { 337, 958, 2492, 3876, 5200 }, { 0, -8, -36, -30, -46 }, { 134, 229, 200, 381, 300 } } },
};
// each singer beside the others: cents off the note (in pairs, one over and one under), the throat's size (a share
// longer or shorter), where they stand (-1 left, 1 right), and who of them is a woman first as the note goes up
constexpr float APART[SINGERS] = { -2.f, 2.f, -7.f, 7.f, -11.f, 11.f, -15.f, 15.f };
constexpr float THROAT[SINGERS] = { .01f, -.02f, -.045f, .05f, .03f, -.035f, .06f, -.05f };
constexpr float STAND[SINGERS] = { -.2f, .25f, .75f, -.7f, .5f, -.45f, -1.f, 1.f };
constexpr float WOMAN[SINGERS] = { .56f, .44f, .19f, .81f, .69f, .31f, .94f, .06f };
struct Choir {
    // four at a time: [singer]
    float phase[SINGERS], inc[SINGERS], incStep[SINGERS];
    float loud[SINGERS], loudTo[SINGERS], loudRate[SINGERS], swell[SINGERS];
    float edge[SINGERS], x1[SINGERS], x2[SINGERS], pan[SINGERS];
    uint32_t dice[SINGERS];
    float y1[BANDS][SINGERS], y2[BANDS][SINGERS];
    float gain[BANDS][SINGERS], a1[BANDS][SINGERS], a2[BANDS][SINGERS];
    // each singer's own, a control block at a time
    float wander[SINGERS], vibPhase[SINGERS], vibRate[SINGERS], vibWait[SINGERS], vibDeep[SINGERS], enter[SINGERS], leave[SINGERS], scoop[SINGERS], woman[SINGERS];
    const float *pulse, *flow;
    int length, row;
    float corner, breath, level, vowel, size, tuned;
    double age, gone;
    int singers;
    Rng rng;
    bool begun;
};
static_assert(sizeof(Choir) <= size_t(stateBytes), "the singers fit the operator's state");

inline float ofKnob(float v) { return clip(v / 127.f, 0, 1); }
inline float dbGain(float d) { return float(s88m::exp(.115129254 * double(d))); }

// a singer's five resonances for the vowel: where, how loud, how wide
void vowelOf(float x, float woman, float* hz, float* amp, float* wide) {
    const float p = clip(x, 0, 1) * 4;
    const int i = p >= 4 ? 3 : int(p);
    const float t = p - float(i);
    for (int q = 0; q < BANDS; ++q) {
        const auto blend = [&](auto field) {
            const auto value = [&](const Vowel* row) {
                const float a = (row[i].*field)[q];
                return a + ((row[i + 1].*field)[q] - a) * t;
            };
            const float low = value(VOWELS[0]);
            return low + woman * (value(VOWELS[1]) - low);
        };
        hz[q] = blend(&Vowel::hz);
        amp[q] = dbGain(blend(&Vowel::db));
        wide[q] = blend(&Vowel::wide);
    }
}

// the throats tuned: once at the note's start and again whenever the vowel, the size or the pitch has moved
void tune(Choir& s, const Ctl& c) {
    const auto& pulses = sing::pulseTables();
    const double nyq = .45 * c.sr;
    const int mip = sing::lfMip(c.hz * 1.05, c.sr);
    s.length = pulses.len[mip];
    s.pulse = pulses.table(s.row, mip);
    s.flow = pulses.flow[s.row];
    for (int i = 0; i < SINGERS; ++i) {
        float hz[BANDS], amp[BANDS], wide[BANDS];
        vowelOf(s.vowel, s.woman[i], hz, amp, wide);
        const float grow = float(s88m::exp(.6931 * double((s.size - .5f) * .5f))) * (1 + THROAT[i]);
        for (int q = 0; q < BANDS; ++q) hz[q] *= grow;
        // (a high note opens the mouth: the first resonance never falls under the note itself, nor the second near it)
        const float note = float(c.hz) * 1.04f;
        if (hz[0] < note) hz[0] = note;
        if (hz[1] < hz[0] * 1.25f) hz[1] = hz[0] * 1.25f;
        // Above the singing range, keep neighbouring, opposite-sign
        // resonances at least a bandwidth apart as the mouth opens.
        for (int q = 2; q < BANDS; ++q) {
            const float gap = .5f * (wide[q - 1] + wide[q]);
            if (hz[q] < hz[q - 1] + gap) hz[q] = hz[q - 1] + gap;
        }
        // how loud the note would come out: its first harmonics through the resonances, evened by three quarters so
        // that a harmonic landing on a resonance does not leap out of the line
        double power = 1e-9, voiced = 1e-9;
        for (int h = 1; h <= 16; ++h) {
            const double f = c.hz * h; double p = 0;
            for (int q = 0; q < BANDS; ++q) {
                const double b = double(wide[q]) * f, d = double(hz[q]) * double(hz[q]) - f * f;
                p += double(amp[q]) * double(amp[q]) * b * b / (d * d + b * b);
            }
            power += p / (h * h);
            if (h <= pulses.harm[mip]) {
                const double source = pulses.hmag[s.row][h];
                voiced += p * source * source;
            }
        }
        // Preserve the old vowel balance against the saw's 2/(pi h)
        // spectrum. One gain per throat leaves the new H1/H2 intact.
        const double match = (2 / PI) * std::sqrt(power / voiced);
        const float even = float(s88m::pow(power, -.375) * match);
        for (int q = 0; q < BANDS; ++q) {
            const double f = double(hz[q]) < nyq ? double(hz[q]) : nyq, w = 2 * PI * f / c.sr, al = s88m::sin(w) * double(wide[q]) / (2 * f), n = 1 / (1 + al);
            // (turn about in sign, so the valleys between neighbours are not holes)
            s.gain[q][i] = float(al * n) * amp[q] * even * (q & 1 ? -1.f : 1.f);
            s.a1[q][i] = float(-2 * s88m::cos(w) * n);
            s.a2[q][i] = float((1 - al) * n);
        }
    }
    s.tuned = float(c.hz);
}

void control(Mem m, const Ctl& c, bool first) {
    Choir& s = state<Choir>(m);
    const Op* o = c.op;
    const float loose = c.posZ, vibrato = o ? ofKnob(o->snap) : .5f, soft = o ? ofKnob(o->damp) : .4f, air = o ? ofKnob(o->breath) : .2f;
    const double dt = first ? 0 : double(c.n) / c.sr;
    if (first) {
        // Fant's Rd (Glottis.h), set at the attack. The softer the
        // onset, the longer the folds stay open. DAMP still shapes
        // brightness continuously through the pole below.
        int row;
        float weight;
        sing::lfRow(1.9f - 1.2f * c.vel, row, weight);
        s.row = row + (weight >= .5f);
        s.rng.s = c.seed | 1;
        s.singers = 1 + int(ofKnob(o ? o->cons : 127) * 7 + .5f);
        const float up = clip((float(c.note) - 50) / 21, 0, 1); // (men under the middle of the keyboard, women over it, both between)
        for (int i = 0; i < SINGERS; ++i) {
            // Change section gradually across the break.
            s.woman[i] = clip(.5f + 4 * (up - WOMAN[i]), 0, 1);
            s.phase[i] = .42f * (float((i * 3) % s.singers) + .5f) / float(s.singers) + .03f * s.rng.bi() + c.phase; // (within two fifths of a cycle: scattered over all of it, a repeated note would come out now loud, now hollow)
            s.phase[i] -= float(int(s.phase[i]));
            if (s.phase[i] < 0) s.phase[i] += 1;
            s.dice[i] = s.rng.next() | 1;
            s.vibPhase[i] = s.rng.uni();
            s.vibRate[i] = 5.0f + 1.1f * s.rng.uni();
            s.vibWait[i] = .25f + .5f * s.rng.uni();
            s.vibDeep[i] = 14 + 16 * s.rng.uni();
            s.enter[i] = i ? .075f * loose * s.rng.uni() : 0.f; // (one of them is on the beat)
            s.leave[i] = .08f * loose * s.rng.uni();
            s.scoop[i] = -9 * s.rng.uni() * (.4f + loose);
            s.pan[i] = s.singers > 1 ? .8f * STAND[i] : 0.f;
        }
        s.vowel = c.pos; s.size = c.posY;
    }
    s.age += dt;
    if (!c.held) s.gone += dt;
    // ---- the vowel, moved as a mouth moves
    const float glide = first ? 1.f : float(1 - s88m::exp(-dt / .03));
    const float vowel = s.vowel + (c.pos - s.vowel) * glide, size = s.size + (c.posY - s.size) * glide;
    const float off = float(c.hz) / (s.tuned > 0 ? s.tuned : 1.f);
    const bool moved = vowel - s.vowel > 1e-4f || s.vowel - vowel > 1e-4f || size - s.size > 1e-4f || s.size - size > 1e-4f;
    s.vowel = vowel; s.size = size;
    if (first || moved || off > 1.01f || off < .99f) tune(s, c);
    // ---- the pitches
    const float open = float(.2 + .8 * (1 - s88m::exp(-s.age / .5))); // (they begin together and spread as they hold)
    const float keep = float(s88m::exp(-dt / .25)), stir = float(std::sqrt(1 - double(keep) * double(keep)));
    float shared = 0;
    for (int i = 0; i < s.singers; ++i) {
        s.wander[i] = s.wander[i] * keep + 6 * stir * s.rng.bi();
        shared += s.wander[i];
    }
    shared /= float(s.singers);
    for (int i = 0; i < SINGERS; ++i) {
        const float place = s.singers > 1 ? APART[i] : 0.f;
        s.vibPhase[i] += s.vibRate[i] * float(dt);
        if (s.vibPhase[i] > 1) s.vibPhase[i] -= 1;
        const float here = clip((float(s.age) - s.vibWait[i]) / .5f, 0, 1);
        const float vib = here * vibrato * 1.6f * s.vibDeep[i] * float(s88m::sin(2 * PI * double(s.vibPhase[i])));
        const double cents = double(2 * loose * open * (place + s.wander[i] - (s.singers > 1 ? shared : 0.f)) + vib)
            + double(s.scoop[i]) * s88m::exp(-(s.age > double(s.enter[i]) ? s.age - double(s.enter[i]) : 0) / .03);
        double to = c.hz / c.sr * s88m::exp(cents * 5.7762265e-4);
        if (to > .3) to = .3;
        if (first) s.inc[i] = float(to);
        s.incStep[i] = c.n > 0 && !first ? (float(to) - s.inc[i]) / float(c.n) : 0.f;
        // ---- in and out: a harder note is taken sooner, and each singer breathes in and stops when they do
        const bool on = s.age >= double(s.enter[i]) && (c.held || s.gone < double(s.leave[i])) && i < s.singers;
        const float rise = .016f + .045f * (1 - c.vel) * (1 - c.vel) + .006f * float(i & 3);
        s.loudTo[i] = on ? 1.f : 0.f;
        s.loudRate[i] = float(1 - s88m::exp(-1 / (double(on ? rise : .05f) * c.sr)));
    }
    // ---- the folds: pressed harder they shut faster and the voice is brighter; and the breath that slips by
    const double round = 900 * s88m::exp(double(2.6f * (1 - soft) + 1.1f * (c.vel - .6f)));
    s.corner = float(1 - s88m::exp(-2 * PI * (round < .4 * c.sr ? round : .4 * c.sr) / c.sr));
    // Peak aspiration before the flow gate. Keep even full air quiet.
    s.breath = .018f * air * (1.2f - c.vel);
    const double crowd = s.singers > 1 ? 1 - .35 * s88m::exp(-s.age / .7) : 1; // (while they are still in step they add up to more)
    const float section = float(crowd / std::sqrt(double(s.singers)));
    s.level = 2.02f * section * float(s88m::pow(double(.25f + .75f * c.vel), .8));
}
void start(Mem m, const Ctl& c) { control(m, c, true); }
void block(Mem m, const Ctl& c) { control(m, c, false); }

// four singers, one sample: what comes out of each mouth
inline void sing(Choir& s, int k, float pm, float* out) {
    float in[FOUR];
    for (int j = 0; j < FOUR; ++j) {
        const int i = k + j;
        s.inc[i] += s.incStep[i];
        const float d = s.inc[i] * (1 + pm);
        float p = s.phase[i] + d;
        p = p >= 1 ? p - 1 : p;
        p = p < 0 ? 0 : p;
        s.phase[i] = p;
        const float x = p * float(s.length);
        const int at = int(x);
        const float a = s.pulse[at];
        const float voice = a + (x - float(at)) * (s.pulse[at + 1] - a);
        s.dice[i] = s.dice[i] * 1664525u + 1013904223u;
        const float air = float(int32_t(s.dice[i])) * 4.6566e-10f * s.breath;
        const float hiss = air * s.flow[int(p * sing::FLOW_N)];
        s.edge[i] += (voice + hiss - s.edge[i]) * s.corner;
        s.swell[i] += (s.loudTo[i] - s.swell[i]) * s.loudRate[i];
        s.loud[i] += (s.swell[i] - s.loud[i]) * s.loudRate[i]; // (twice round: the voice swells in, with no corner at its start)
        in[j] = s.edge[i] - s.x2[i];
        s.x2[i] = s.x1[i];
        s.x1[i] = s.edge[i];
        out[j] = 0;
    }
    for (int q = 0; q < BANDS; ++q)
        for (int j = 0; j < FOUR; ++j) {
            const int i = k + j;
            const float y = in[j] * s.gain[q][i] - s.a1[q][i] * s.y1[q][i] - s.a2[q][i] * s.y2[q][i];
            s.y2[q][i] = s.y1[q][i];
            s.y1[q][i] = y;
            out[j] += y;
        }
    for (int j = 0; j < FOUR; ++j) out[j] *= s.loud[k + j];
}
float tick(Mem m, float pm) {
    Choir& s = state<Choir>(m);
    pm = clip(pm, -.5f, .5f);
    float mid = 0, side = 0;
    for (int k = 0; k < s.singers; k += FOUR) {
        float v[FOUR];
        sing(s, k, pm, v);
        for (int j = 0; j < FOUR; ++j) { mid += v[j]; side += v[j] * s.pan[k + j]; }
    }
    if (m.side) *m.side = clip(side * s.level, -4, 4);
    const float y = mid * s.level;
    return y == y ? clip(y, -4, 4) : 0.f;
}
} // namespace

const Model CHOIR = { "CHOIR", start, block, tick };
} // namespace kind
} // namespace s88
