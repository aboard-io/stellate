// GUITAR (Guitar.h): the model. One note is
//   1. the place: the key's string and fret (placeOf), so the timbre changes across the neck as on a real guitar;
//   2. the string: each partial n (n f1 sqrt((1 + B n^2) / (1 + B)), B from the open string's and the fret) as two
//      modes, the polarisation across the top (losing sigma + w G(f): the bridge takes its energy fast) and the one
//      along it (sigma + hG w G(f): slowly), tuned polCents apart; each a rotating phasor, a complex multiply a sample;
//   3. the pluck: each partial's size, sin(n pi beta) / n (the bridge's force for a string pulled aside at beta of its
//      length and let go), through the release's low-pass (flesh, nail, pick) and the body's response at its
//      frequency, at the velocity's level. An electric's pickup reads sin(n pi x / L) of it through its coil;
//   4. the body's low modes (the air in it, the top), struck by the pluck, rising from nothing (the knock);
//   5. the other open strings, driven through the bridge by every partial near one of theirs (the exact driven
//      response, so each rises from nothing and rings on at its own rate);
//   6. note off: the finger lands, every mode loses fast (the high ones fastest) over relMs, smoothly.
// It shapes its own loudness (Kinds.h done): the note lasts until the last mode has died away.
// Deterministic: no dice but the note's seed (a repeated note varies a little, as a player's does). Real-time: no
// allocation, a bounded loop a sample.
#include "StringTuning.h"
#include "Guitar.h"
#include "Deeds.h"
#include "Kinds.h"
#include "OneSided.h"
#include "StringContact.h"
#include "Maths.h"
#include "Model.h"
#include "Touch.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#ifdef GUITAR_FIT
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#endif

namespace s88 {
namespace guitar {
namespace {
#include "GuitarTables.h"
} // namespace

double gridHz(int i) { return GRID_HZ0 * s88m::pow(2.0, i / 6.0); }

[[maybe_unused]] constexpr int MODELS = int(sizeof FITTED / sizeof FITTED[0]);
#ifdef GUITAR_FIT
namespace fit {
const Prof* over[MODELS] = {};
const Prof& literature(int m) { return LITERATURE_PROF[std::clamp(m, 0, 5)]; }
// a model's instrument from a file: a line a field, its name, how many numbers, the numbers (tools/pluck/table.py)
void read(int model, const char* path) {
    static Prof kept[MODELS];
    Prof& p = kept[model]; p = Prof {}; p.name = "FILE";
    FILE* f = std::fopen(path, "r"); if (!f) { std::fprintf(stderr, "no %s\n", path); std::exit(1); }
    char name[64]; int n;
    const struct { const char* name; double* at; int n; } D[] = {
        { "open", p.open, NSTR }, { "scale", &p.scale, 1 }, { "B0", p.B0, NSTR }, { "la", p.la, NSTR }, { "lb", p.lb, NSTR }, { "lc", p.lc, NSTR },
        { "w", p.w, NSTR }, { "gain", p.gain, NSTR }, { "G", p.G, NG }, { "hG", &p.hG, 1 }, { "H", p.H, NH }, { "R", p.R, NG }, { "polCents", &p.polCents, 1 },
        { "pluckM", &p.pluckM, 1 }, { "fc", p.fc, 3 }, { "lev", p.lev, 3 }, { "bHz", p.bHz, NBODYM }, { "bQ", p.bQ, NBODYM }, { "bDb", p.bDb, NBODYM },
        { "pickupM", &p.pickupM, 1 }, { "pickHz", &p.pickHz, 1 }, { "pickQ", &p.pickQ, 1 }, { "symp", &p.symp, 1 }, { "relLoss", &p.relLoss, 1 }, { "relMs", &p.relMs, 1 },
        { "burstDb", p.burstDb, NBURST }, { "burstMs", &p.burstMs, 1 }, { "burstDyn", p.burstDyn, 3 }, { "riseK", &p.riseK, 1 },
        { "mHz", p.mHz, NBODY }, { "mLoss", p.mLoss, NBODY }, { "mG", p.mG, NBODY }, { "courseCents", &p.courseCents, 1 }, { "steep", &p.steep, 1 }, { "struck", &p.struck, 1 }, { "feed", p.feed, 5 }, { "fretLoss", p.fretLoss, 2 }, { "follow", &p.follow, 1 }, { "wide", &p.wide, 1 }, { "blur", &p.blur, 1 }, { "under", &p.under, 1 }, { "glide", &p.glide, 1 },
        { "len", p.len, NANCH }, { "gainUp", p.gainUp, NSTR }, { "buzz", p.buzz, NBUZZ }, { "octave", p.octave, NSTR } };
    while (std::fscanf(f, "%63s %d", name, &n) == 2) {
        std::vector<double> v(size_t(n), 0.0);
        for (double& x : v) if (std::fscanf(f, "%lf", &x) != 1) std::exit(1);
        const std::string s = name; bool got = true;
        if (s == "strings") p.strings = int(v[0]); else if (s == "frets") p.frets = int(v[0]); else if (s == "nBody") p.nBody = int(v[0]);
        else if (s == "nMode") p.nMode = int(v[0]); else if (s == "course") p.course = int(v[0]); else if (s == "every") p.every = v[0] != 0;
        else { got = false; for (const auto& d : D) if (s == d.name) { for (int i = 0; i < n && i < d.n; ++i) d.at[i] = v[size_t(i)]; got = true; } }
        if (!got) { std::fprintf(stderr, "%s: no field %s\n", path, name); std::exit(1); }
    }
    std::fclose(f);
    over[model] = &p;
}
} // namespace fit
#endif

const Prof& profOf(int model) {
    const int m = std::clamp(model, 0, int(sizeof FITTED / sizeof FITTED[0]) - 1);
#ifdef GUITAR_FIT
    if (fit::over[m] != nullptr) return *fit::over[m];
#endif
    return FITTED[m];
}

Place placeOf(const Prof& p, int key, double neck) {
    if (p.every) return { key, 0 };                                                    // (a string a key: the key is its name)
    // the fret the hand sits about: first position at NECK 0, the top fret at 1. The string whose fret is nearest it
    // (the higher string on a tie: at NECK 0 that is the lowest fret, a first-position player's)
    const double at = std::clamp(neck, 0.0, 1.0) * p.frets;
    int best = -1; double bd = 1e9;
    for (int s = 0; s < p.strings; ++s) {
        const int f = key - int(p.open[s]);
        if (f < 0 || f > p.frets) continue;
        const double d = std::fabs(f - at);
        if (d <= bd) { bd = d; best = s; }
    }
    if (best >= 0) return { best, key - int(p.open[best]) };
    if (key < int(p.open[0])) return { 0, key - int(p.open[0]) };                   // (under the lowest string: it let down)
    return { p.strings - 1, key - int(p.open[p.strings - 1]) };                       // (over the top fret: further up the string)
}

namespace {
// a grid's value at f, straight between the points in the octave, held at the ends
template <int N> double grid(const double (&g)[N], double f) {
    const double x = N == NH ? KH * s88m::log2(std::max(f, 1.0) / H_HZ0) : 6 * s88m::log2(std::max(f, 1.0) / GRID_HZ0);
    if (x <= 0) return g[0];
    if (x >= N - 1) return g[N - 1];
    const int i = int(x);
    return g[i] + (g[i + 1] - g[i]) * (x - i);
}
double stiffness(const Prof& p, const Place& pl) { return p.B0[pl.string] * s88m::pow(2.0, std::clamp(pl.fret, -12, 36) / 6.0); }
} // namespace

double openLoss(const Prof& p, const Course& course, double hz) {
    return course.la + course.lb*hz + course.lc*hz*hz + grid(p.G,hz)*course.w;
}

Course courseOf(const Prof& p, const Place& pl, int key) {
    if (!p.every) {
        const int s = pl.string;
        const double up = s88m::pow(2.0, std::clamp(pl.fret, -12, 36) / 12.0), st = s88m::pow(2.0, std::clamp(pl.fret, 0, std::max(p.frets, 0)) / 12.0) - 1;
        return { p.scale * s88m::pow(2.0, -pl.fret / 12.0), stiffness(p, pl), p.la[s] + p.fretLoss[0] * st, p.lb[s] + p.fretLoss[1] / 1000 * st, p.lc[s], p.w[s] * up, p.gain[s] + p.gainUp[s] * std::clamp(pl.fret, 0, std::max(p.frets, 0)) / 12.0 };
    }
    const double k = std::clamp(double(key), p.open[0], p.open[p.strings - 1]);
    int i = 0;
    while (i < p.strings - 2 && k > p.open[i + 1]) ++i;
    const double x = (k - p.open[i]) / std::max(1.0, p.open[i + 1] - p.open[i]);
    const auto mix = [&](const double* a) { return a[i] + (a[i + 1] - a[i]) * x; };
    const auto geo = [&](const double* a) { return s88m::exp(s88m::log(std::max(a[i], 1e-9)) * (1 - x) + s88m::log(std::max(a[i + 1], 1e-9)) * x); };
    return { geo(p.len) * s88m::pow(2.0, (k - key) / 12.0), geo(p.B0), mix(p.la), mix(p.lb), mix(p.lc), mix(p.w), mix(p.gain) };
}

double ratioOf(const Prof& p, int key, int n, double neck) {
    const double B = courseOf(p, placeOf(p, key, neck), key).B;
    return n * std::sqrt((1 + B * n * n) / (1 + B));
}

namespace {

constexpr int MAXN = 128;  // partials at most
constexpr int NSYM = 24;   // the other strings' modes at most
constexpr int MAXM = 2 * MAXN + NBODY + NSYM; // (a multiple of 8)
static_assert(MAXM % 8 == 0, "the modes in lanes of eight");
constexpr int CHUNK = 16;
constexpr int NHIT = 4;    // points where a string may touch something, at most
constexpr int FEED = 64;   // (samples between two looks of a wrapped bridge)

struct Note {
    // the modes: z = z p a sample, the output the sum of the real parts (lanes of eight, zeros padding); dmp the
    // finger's loss on each at note off (1/sample, at the full landing)
    float zr[MAXM], zi[MAXM], pr[MAXM], pi[MAXM], dmp[MAXM];
    float turn[MAXM];           // (radians a sample: what the glide turns)
    // a wrapped bridge: the size each partial is fed to at the pluck's swing, and its power. Of a string that may touch
    // something (nHit > 0) its modes are its true swing, in mm, and these two are what a mode sounds like: the weight,
    // a complex number, that makes the sound of the swing
    float fed[MAXM], top[MAXM];
    // what the string may touch (OneSided.h): the points along it, each with its obstacle, and each partial's share of
    // the string's place there. The modes across the top come first (nFast), those along it cannot touch
    contact::OneSided hit[NHIT];
    float shape[NHIT][MAXN], took[NHIT];
    // A pickup sees displacement directly. Its imaginary weight
    // is zero, leaving top free to keep the loss during bends even
    // with all four frets in use. Other strings reuse shape at rest.
    float imagWeight(int j) const { return pickup ? 0.f : top[j]; }
    float& ringOf(int j) { return pickup ? top[j] : shape[j / MAXN][j % MAXN]; }
    bool ringsKept;
    int nHit, nFast;
    int nWeighted; // modes in displacement units during contact, padded to eight
    float boardGap; // clearance under a stopped fretless string
    int contactLeft; // samples before the stroke or finger settles
    float feedK, swing0;        // how much of the way it goes in one look (0: no such bridge), and the swing at the pluck
    int feedAt;                 // samples to the next look
    uint8_t part[MAXM];         // which partial of the string a mode is, from 1 (0: another string's, the body's)
    float gl, glFast, glSlow, glMulF, glMulS; // the glide: the pitch now over the string's at rest, as a share; its two falls
    float out[CHUNK];
    int at, nOut;
    int nM;                     // modes sounding
    int phase;                  // 1 sounding, 2 done
    double sr, hz0, bend;
    bool held, stopped;
    int releaseAt;              // samples since note off (-1 held)
    int landAt, landLen;        // when the finger starts to land and how long it takes, samples
    float landDone;             // how much of the landing is applied, 0..1
    int prune;                  // samples to the next look for quiet modes
    float level0;               // the modes' summed size at the start
    float ramp, rampStep;       // (unused since the hold below: kept at 1)
    bool box; float xA1[NBOX], xA2[NBOX], xS1[NBOX], xS2[NBOX]; // the body's lateness: all-pass resonances in a chain
    // another string answering: its mode `at`, and which share of the struck string's mode `from` is that string's own
    struct Answer { int at, from; float r, i; } ans[NSYM];
    int nAns;
    int nStr, bodyAt, nBodyM;   // the modes: the string's own first, then the other strings', then the body's (from bodyAt)
    float heard0;               // how loud the string was at the pluck, rms (what a hammer, a pull, a fret passed and every touch's noise is measured against)
    // the finger on the string: a band of noise. scr a touch, let fall (a hammer's tap, a hand's shift); rub a slide, which
    // follows how fast the finger goes. Both as shares of heard0
    float scr, scrMul, scrG, sB0, sA1, sA2, sS1, sS2, sLp, sLpK, rub, rubTo, rubK;
    float rubs, drags;          // how loud what stops the string rubs along it at a metre a second, and what it takes of the string as it goes (1/s at 1 kHz)
    float len0;                 // the string's length at the pluck, m
    // a wound string under a thumb: each turn of the winding is a small catch, so the scrape has a pitch, the windings passed in a
    // second. wind is the windings a metre (0 a plain string); windF turns a sample now, windG how loud, as rub is; windA this one's size
    float wind, windF, windTo, windG, windGTo, windPh, windA, windStep;
    uint32_t catches;           // (the dice for that: the player's, so the same catches come at any block size)
    // a volume pedal: the gain now, where the foot is taking it, how fast, and how it goes on down as the string fades
    float ped, pedTo, pedK, pedUp, pedMost;
    uint32_t foot;              // (its own dice: the string's are thrown for every sample a hand rubs, and how many depends on the host)
    double restAt;              // (where a guqin's thumb has been, lately: how far it is from there is how long a way it is on)
    double windWas;             // (the pitch a block ago)
    double asked;               // (and what the hand asked for then: the same again, it has stopped)
    double to;                  // where a slide has got to, as a share of the pluck's pitch
    float hold, holdMul;        // the string's pull on the bridge while the finger held it: the sound is the change from it
    float dcX, dcY, dcA;        // a 10 Hz DC block (the radiation passes no DC; the first samples' sum may hold some)
    float pickY1, pickY2, pickB0, pickA1, pickA2; // (an electric: the coil's resonance as a two-pole low-pass)
    bool pickup;
    float field, sensitivity; // linear excursion and sensitivity of the pickup
    int string, fret;           // (for the tests)
    int key0, key;              // the key the note was plucked at, and the key the hand is at now (a slur moves it)
    bool fretted, sliding;      // a fretted model (a slide sounds each fret); a slide under way
    // the pluck's noise: white noise through octave band-passes (each its own level), under a rise of 2 ms and a
    // fall of burstMs (env1 - env2: from nothing, no step)
    bool burst;
    uint32_t nz;                // its dice
    float bB0[NBURST], bA1[NBURST], bA2[NBURST], bG[NBURST], bS1[NBURST], bS2[NBURST];
    float env1, env2, mul1, mul2, envEnd;
};
static_assert(sizeof(Note) <= sizeof(float) * kind::memLen, "a note fits the operator's memory");
Note& noteOf(kind::Mem m) { return *reinterpret_cast<Note*>(m.buf); }

struct Rng { // the note's own dice (xorshift32), from its seed
    uint32_t s;
    double uni() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return double(s >> 8) / double(1 << 24); }
    double bi() { return 2 * uni() - 1; }
};

// a mode: amplitude (complex) a, decay sigma (1/s), frequency f (Hz)
void addMode(Note& n, double ar, double ai, double sigma, double f, double fingerLoss) {
    if (n.nM >= MAXM || !(f > 0) || f > 0.45 * n.sr) return;
    const double r = s88m::exp(-sigma / n.sr), w = 2 * PI * f / n.sr;
    const int j = n.nM++;
    n.zr[j] = float(ar); n.zi[j] = float(ai);
    n.pr[j] = float(r * s88m::cos(w)); n.pi[j] = float(r * s88m::sin(w));
    n.dmp[j] = float(fingerLoss / n.sr);
    n.turn[j] = float(w); n.part[j] = 0; n.fed[j] = n.top[j] = 0;
}

// a string that touched something has settled for good, or is to be handled as any other: its swing turned into its sound
void settle(Note& n) {
    n.contactLeft = 0;
    if (n.nHit == 0) return;
    for (int j = 0; j < n.nWeighted; ++j) {
        const float wi = n.imagWeight(j);
        const float r = n.zr[j] * n.fed[j] - n.zi[j] * wi;
        n.zi[j] = n.zr[j] * wi + n.zi[j] * n.fed[j];
        n.zr[j] = r;
        if (n.boardGap == 0) n.fed[j] = 0;
        if (!n.pickup) n.top[j] = 0;
    }
    n.nHit = 0;
}
// how loud a mode's swing sounds: 1 but for a string that may touch something. (Where the pickup or the pluck hears a
// partial least it still swings, and may hand its energy on: a tenth of its neighbours' at least)
float loudness(const Note& n, int j) {
    if (n.nHit == 0 || j >= n.nStr) return 1;
    return std::sqrt(n.fed[j] * n.fed[j] + n.imagWeight(j) * n.imagWeight(j));
}
// is every obstacle out of the string's reach, whatever its partials' phases
bool clearOf(const Note& n) {
    for (int p = 0; p < n.nHit; ++p) {
        float reach = 0;
        for (int j = 0; j < n.nFast; ++j) reach += std::fabs(n.shape[p][j]) * std::sqrt(n.zr[j] * n.zr[j] + n.zi[j] * n.zi[j]);
        if (reach > n.hit[p].gap && reach > 1e-4f) return false;
    }
    return true;
}
float swingOf(const Note& n) { float s = 0; for (int j = 0; j < n.nStr; ++j) if (n.part[j] > 0 && n.part[j] < 4) s += std::fabs(n.zr[j]) + std::fabs(n.zi[j]); return s; }
float dice(Note& n) { n.nz ^= n.nz << 13; n.nz ^= n.nz >> 17; n.nz ^= n.nz << 5; return float(int32_t(n.nz)) * (1.f / 2147483648.f); }
void setScrape(Note& n, double hz) { // (a band-pass, Q 1.5)
    const double w = 2 * PI * std::min(hz, 0.4 * n.sr) / n.sr, al = s88m::sin(w) / 3, a0 = 1 + al;
    n.sB0 = float(al / a0); n.sA1 = float(2 * s88m::cos(w) / a0); n.sA2 = float(-(1 - al) / a0);
}
// The band's rms is a third of the noise's: scrG makes `level` the noise's rms against the string's at the pluck
void scrape(Note& n, float level, double ms) { n.scr = std::max(n.scr, level); n.scrMul = float(s88m::exp(-1 / (ms * 1e-3 * n.sr))); }
// the string and the box kicked (a finger landing on a fret, leaving it sideways, a fret passed): each of the string's
// partials given e of the pluck's size over its number, the box's modes e too, all from rest (sine phase: no step),
// each by its own dice
void kick(Note& n, float eString, float eBody) {
    settle(n);
    for (int j = 0; j < n.nStr; ++j) n.zi[j] -= eString * n.heard0 / float(std::max<int>(n.part[j], 1)) * (0.5f + 0.5f * std::fabs(dice(n))) * (j & 1 ? 0.4f : 1.f);
    for (int j = n.bodyAt; j < n.bodyAt + n.nBodyM; ++j) n.zi[j] -= eBody * n.heard0 * (0.6f + 0.4f * dice(n));
}

// Aggregate solo-performance fit, tools/model_lab/fit_nylon.py. Each
// row adjusts finger hardness, pluck position, body and decay, followed
// by bridge radiation in dB for partials 2, 3 and the upper band.
constexpr double nylonVoicing[][7]={
    {0.00150, 0.09449, 0.07989, -0.02357, -4.00000, -2.75519, -5.00000}, // 40
    {-0.00182, 0.08701, 0.06861, -0.02795, -3.87630, -0.77413, -3.68010}, // 42
    {-0.00661, 0.09246, 0.05523, -0.03192, -4.00000, 1.03179, -2.57003}, // 44
    {-0.00578, 0.09449, 0.03946, -0.03409, -4.00000, 0.71827, -3.84779}, // 46
    {-0.00072, 0.08775, 0.04857, -0.03539, -4.00000, 2.37844, -5.00000}, // 48
    {-0.00230, 0.08894, 0.04052, -0.03849, -4.00000, 2.29119, -5.00000}, // 50
    {0.00090, 0.04195, 0.04229, -0.04366, -3.23520, 3.81315, -4.16212}, // 52
    {0.00250, 0.02411, 0.04615, -0.04852, -0.96551, 4.00000, 0.75020}, // 54
    {0.00434, 0.00461, 0.04963, -0.05263, 0.79293, 3.58451, 2.57488}, // 56
    {0.00341, -0.00216, 0.04737, -0.05192, 1.22742, 3.51716, 3.03176}, // 58
    {-0.00110, 0.02750, 0.03744, -0.04429, -0.15843, 1.61559, 1.97478}, // 60
    {-0.00235, 0.03019, 0.02760, -0.03289, -1.85016, 1.35500, 1.57812}, // 62
    {0.00053, 0.04212, 0.02410, -0.02849, -1.92057, 0.91694, 2.67756}, // 64
    {0.00418, 0.02088, 0.02187, -0.02418, -1.28677, 1.70493, 3.17913}, // 66
    {-0.00214, 0.03587, 0.02342, -0.02617, -2.36152, 2.20987, 2.51890}, // 68
    {-0.01083, 0.06142, 0.02740, -0.03200, -2.67879, 0.96103, 1.88716}, // 70
    {-0.01613, 0.02769, 0.03618, -0.04281, -2.18002, -1.52567, 3.14744}, // 72
    {-0.02355, -0.03802, 0.05224, -0.06481, 0.16676, -3.24307, 3.41533}, // 74
    {-0.02829, -0.09275, 0.07221, -0.08898, 3.32697, -4.00000, 3.97795}, // 76
    {-0.02717, -0.07243, 0.08566, -0.10000, 4.00000, -3.64662, 3.70573}, // 78
    {-0.00864, -0.06319, 0.09509, -0.10000, 4.00000, -1.58201, 5.00000}, // 80
};

void pad(Note& n) { while (n.nM % 8) { const int j = n.nM++; n.zr[j] = n.zi[j] = n.pr[j] = n.pi[j] = n.dmp[j] = n.turn[j] = n.fed[j] = n.top[j] = 0; n.part[j] = 0; } } // (lanes of eight)

enum Obstacle { NONE, FRETS, BOARD, BRIDGE, NUT, FRETTOP };
constexpr double fingerTime = .38;

// A slide can put the pad back on a string long after the pluck.
// Only the first few modes span the pad. Keep their pickup weights
// so their sound can be turned back into displacement on the next slide.
void rollFinger(Note& n) {
    n.hit[0].psi = 0;
    for (int j = 0; j < n.nFast; ++j) {
        if (n.fed[j] == 0) continue;
        n.zr[j] /= n.fed[j];
        n.zi[j] /= n.fed[j];
    }
    n.nHit = 1;
}

// what the string of a note may touch (Prof::buzz): where, how far off, how hard
//   frets: four towards the hand (the two nearest for the thumb); the string goes down to the bridge in a straight line, so each
//     lies under it by the slope times how far it is from the stop. (A slapped or popped bass)
//   board: the same with no frets, and close to the stop, where the string leaves it: (a fretless: the string rolls along
//     the wood as it swings, its length never quite settled)
//   bridge: a flat bridge, curved away from the string as a parabola (a sitar's jawari)
//   fret top: the broad flat top of the fret it is stopped at (a biwa's), or of the nut when it is open
//   nut: one edge by the nut, just under the lowest string (a shamisen's sawari)
void obstacles(Note& n, const Prof& P, const Place& pl, double L, double f1, double hard, Rng& rng) {
    const int kind = int(P.buzz[1] + 0.5);
    const double gap = P.buzz[2], reach = P.buzz[3], loss = P.buzz[4], soft = P.buzz[5] * 1e-3;
    double x[NHIT], g[NHIT]; int count = 0;
    const auto put = [&](double at, double off) { if (count < NHIT && at > 0.002 && at < L - 0.002) { x[count] = at; g[count++] = off; } };
    const double slope = 2 * gap / std::max(P.scale, 0.1); // (gap: over the twelfth fret, half way along)
    if (kind == BOARD) {
        // A broader pad reaches further along the string. Finger
        // pressure varies independently of that point of contact.
        const double pad = reach * (1 + .28 * rng.bi());
        n.boardGap = float(slope * L * pad * (1 + .18 * rng.bi()));
        put(L * (1 - pad), n.boardGap);
    } else if (kind == FRETS)
        for (int i = P.struck > 0 ? NHIT - 2 : 0; i < NHIT; ++i) {
            const int left = std::max(P.frets - pl.fret, 3);
            const double away = 1 - s88m::pow(2.0, -(left - left * i / double(NHIT)) / 12);
            put(L * (1 - away), slope * L * away);
        }
    else if (kind == BRIDGE)
        for (int i = 1; i <= NHIT; ++i) put(reach * i / NHIT, gap * i * i / double(NHIT * NHIT));
    else if (kind == NUT && pl.string == 0 && pl.fret <= 0) put(L - reach, gap); // (stopped, it no longer passes the nut)
    else if (kind == FRETTOP)
        for (int i = 1; i <= NHIT; ++i) put(L - reach * i / NHIT, gap * i * i / double(NHIT * NHIT));
    n.nHit = 0;
    for (int p = 0; p < count; ++p) {
        // (a mode's mass is taken as 1: the string's impedance is then 4 f1)
        n.hit[p] = contact::against(4 * f1, g[p], soft * (1 + 1.5 * hard), loss, n.sr);
        float took = 0;
        for (int j = 0; j < MAXN; ++j) {
            const float s = j < n.nFast ? float(s88m::sin(PI * n.part[j] * x[p] / L)) : 0.f;
            n.shape[p][j] = s; took += s * s;
        }
        n.took[p] = took; ++n.nHit;
    }
    if (n.nHit == 0) { n.nHit = 1; n.hit[0] = { 1e9f, 0, 0, 0 }; n.took[0] = 1; } // (nowhere to touch: turned to sound at the first look)
}

// nothing under the strings to stop a slide at a semitone: no frets, or a bar on the strings
bool smooth(int model) {
    enum { UPRIGHT = 5, OUD = 11, FRETLESS = 16, SHAMISEN = 19, GUQIN = 22, CELLO = 31, RESONATOR = 32, PEDAL_STEEL = 33, TUMBI = 34 };
    for (int m : { UPRIGHT, OUD, FRETLESS, SHAMISEN, GUQIN, CELLO, RESONATOR, PEDAL_STEEL, TUMBI }) if (m == model) return true;
    return false;
}

// What stops the string, sliding: how loud it rubs (a share of the pluck's loudness, at a metre a second) and what it takes
// of the ring. Guesses, held to what is known: a polished bar on a string kept still behind it is all but silent, a thumb on
// silk or a flat-wound string whispers, a finger on round-wound steel is heard. No recording of a long slide was to be had.
struct Rub { float loud, takes; };
Rub rubOf(int model) {
    enum { ELECTRIC = 2, BASS = 3, PICKED = 4, GUQIN = 22, RESONATOR = 32, PEDAL_STEEL = 33 };
    if (model == PEDAL_STEEL) return { .0010f, .3f };
    if (model == RESONATOR) return { .0022f, .5f };
    if (model == GUQIN) return { .0040f, 1.6f };
    if (smooth(model)) return { .0050f, 3.f };
    if (model >= ELECTRIC && model <= PICKED) return { .0060f, 3.f }; // (a pickup hears the string, not the finger)
    return { .0120f, 3.f };
}

// A thumb on a guqin's string, going up or down the bare lacquer: a soft, dark rub, not a scratch. It comes in gently, it is heard on
// a long way over the thick wound strings and hardly at all on an ornament or a rocking, and it is far under the note. In it, very
// faint, the turns of the winding go by: silk or steel wound with flat silk or nylon, coarser on the thicker strings, the two
// thinnest nearly plain. (How many turns a metre is a guess, .7 to 1.2 mm a turn; and so is how loud: no guqin's slide was to be had)
constexpr int GUQIN = 22;
constexpr float WOUND[6] = { 1, 1, .85f, .7f, .45f, .35f }; // the thickest string first
constexpr float RUB_LOUD = .021f, TURNS_LOUD = .0195f;
float windingsOf(int model, int string) {
    constexpr float TURNS[] = { 850, 900, 1000, 1100, 1250, 1400 };
    static_assert(3.f * TURNS[5] * 1.22f < 8000, "at 16 kHz the quickest thumb over the finest winding folds back"); // (a sine and no more: its octave did)
    return model == GUQIN ? TURNS[std::clamp(string, 0, 5)] : 0;
}

// A pedal steel is played with a foot on a volume pedal: the pick is half hidden, the note swells in, and the foot goes on down
// as the string fades. No two notes are given the same swell. (How much and how fast are guesses.)
float footDice(Note& n) { n.foot ^= n.foot << 13; n.foot ^= n.foot >> 17; n.foot ^= n.foot << 5; return float(int32_t(n.foot)) * (1.f / 2147483648.f); }
void footDown(Note& n, uint32_t seed) {
    n.foot = seed * 2246822519u | 1u;
    for (int i = 0; i < 4; ++i) (void)footDice(n);
    const float in = .5f + .5f * footDice(n), quick = .5f + .5f * footDice(n), up = .5f + .5f * footDice(n);
    n.ped = .22f + .4f * in;
    n.pedK = float(1 - s88m::exp(-1 / ((.035 + .11 * quick * quick) * n.sr)));
    n.pedTo = 1; n.pedMost = s88m::pow(10.f, (3 + 5 * up) / 20);
    n.pedUp = float(s88m::exp(.33 / n.sr));             // (3 dB a second)
}
void footMoves(Note& n) {                               // (slid to another note, the foot eases on or back a little)
    n.pedTo = std::min(n.pedTo * s88m::pow(10.f, 2.5f * footDice(n) / 20), n.pedMost);
    n.pedK = float(1 - s88m::exp(-1 / ((.07 + .06 * footDice(n)) * n.sr)));
}

// A small thing on a string (Deeds.h), so far from the bridge: mode k of what is left of a string of length 1 when `m` (a share of the string's
// own weight) sits at x. Each mode comes down, and no farther than to the one under it. The root of sin b = m b sin(b x) sin(b (1 - x))
double loaded(int k, double m, double x) {
    double lo = PI * (k - 1) + 1e-6, hi = PI * k;
    const auto g = [&](double b) { return (s88m::sin(b) - m * b * s88m::sin(b * x) * s88m::sin(b * (1 - x))) * (k & 1 ? 1 : -1); };
    if (g(lo) <= 0) return k; // (a node of this mode: it does not move)
    for (int i = 0; i < 26; ++i) { const double b = 0.5 * (lo + hi); (g(b) > 0 ? lo : hi) = b; }
    return lo / PI;
}
// Sanjo gayageum, guided by the National Gugak Center's medium plucks
// (Digital Instrument Sound Archive, 2518). Retain the related koto's
// bridge modes but favour the low soundboard and damp the silk overtones.
static const Prof gayageum = [] {
    Prof p = FITTED[12];
    p.name = "GAYAGEUM";
    p.scale = .83;
    p.pluckM = .069;
    p.fc[0] = 500; p.fc[1] = 1030; p.fc[2] = 2200;
    p.steep = 2.4;
    p.blur = .19;
    p.polCents = .25;
    for (int i = 0; i < p.strings; ++i) {
        p.B0[i] *= .45;
        // Short treble courses die much faster. Below D3 the silk bass
        // still rings for about two seconds before losing 30 dB.
        const double treble = std::clamp((p.open[i] - 64.) / 8., 0., 1.);
        p.la[i] += .25 + .055 * (p.open[i] - 50.) + 2.8 * treble;
        p.lb[i] += .00045;
        p.lc[i] += 1.6e-6;
        p.gain[i] += 4. * treble;
    }
    for (int i = 0; i < p.nMode; ++i) {
        p.mHz[i] *= .92;
        p.mLoss[i] *= 1.25;
        const double f = p.mHz[i] / 540.;
        p.mG[i] *= .65 + 3.4 / (1. + f * f);
    }
    return p;
}();
static const Prof santur = [] {
    Prof p = FITTED[13];
    p.name = "SANTUR";
    p.course = 4;
    p.courseCents = 1.6;
    p.polCents = .16;
    p.pluckM = .056;
    p.fc[0] = 1460; p.fc[1] = 2880; p.fc[2] = 4650;
    p.struck = .92;
    p.relLoss = 1.15;
    // Four strings load each bridge. Broaden the low soundboard
    // modes so a narrow peak cannot dominate its adjacent courses.
    for (int i = 0; i < p.nMode; ++i) {
        p.mHz[i] *= 1.095;
        const double ratio = p.mHz[i] / 450.;
        p.mLoss[i] += 20. / (1. + ratio * ratio);
    }
    return p;
}();

void startNote(kind::Mem m, const kind::Ctl& c, int model) {
    if (m.st) {
        auto& port=kind::state<strings::Modal>(m);
        port={};
        port.prepare(c);
    }
    Note& n = noteOf(m);
    std::memset(&n, 0, sizeof n);
    const bool four = c.op->construction == Op::Construction::Santur;
    const Prof& P = four ? santur : c.op->construction == Op::Construction::Gayageum ? gayageum : profOf(model);
    const bool upright = model == 5 && P.strings == 4;
    const bool oud = model == 11, qanun = model == 24;
    const Op& op = *c.op;
    n.sr = c.sr; n.hz0 = c.hz; n.bend = 1; n.held = true; n.releaseAt = -1; n.phase = 1;
    Rng rng { (c.seed ? c.seed : 1u) * 2654435761u | 1u };
    for (int i = 0; i < 3; ++i) rng.uni();
    // the player's settings (each 0..1, 0.5 as the recordings were played)
    const double at=std::clamp((c.note-40)*.5,0.,20.);
    const int row=std::min(19,int(at));
    const auto correction=[&](int i){
        if(model!=0||P.nMode>0)return 0.; // (the corrections belong to the body drawn as a response)
        return nylonVoicing[row][i]+(at-row)*(nylonVoicing[row+1][i]-nylonVoicing[row][i]);
    };
    const auto controlled=[&](int lane){return c.lanes && c.lanes[lane]>=0;};
    const double pick=std::clamp(c.pos+(controlled(LD_HARDNESS)?0.:correction(0)),0.,1.);
    const double place=std::clamp(c.posY+(controlled(LD_CONTACT)?0.:correction(1)),0.,1.);
    const double neck=c.posZ;
    double radiation[3]={1,1,1};
    if(model==0)for(int i=0;i<3;++i)radiation[i]=s88m::pow(10.,correction(4+i)/20);
    const double decay = std::clamp(op.damp / 100.0 + .18*c.player*std::clamp((op.damp-25.)/25.,0.,1.), 0.0, 1.0), snapK = std::clamp(op.snap / 100.0, 0.0, 1.0);
    // BODY (an acoustic): how much the body rings and takes; PICKUP (an electric): where the pickup sits, a third to three
    // times the fitted distance from the bridge
    const bool electric = P.pickupM > 0;
    n.pickup = electric && P.pickHz > 0;
    const double body = electric ? 0.5 : std::min(1., snapK+.13*c.player+correction(2)*std::min(1.,2*snapK));
    const double pickM = electric ? P.pickupM * s88m::pow(8.0, snapK - 0.5) : 0;
    const double symTurn = std::clamp(op.cons / 100.0, 0.0, 1.0), symOver = std::max(0.0, symTurn - 0.5);
    // (to the middle as fitted; past it more than any real bridge passes, five times at the end: a sitar's under-strings, an electric's body that is not there)
    const double symKnob = symTurn * (1 + 16 * symOver * symOver) * (1 - std::clamp((0.5 - std::clamp(op.damp / 100.0, 0.0, 1.0)) / 0.5, 0.0, 1.0)); // (the palm mutes the other strings too)
    // the place: string and fret, the string's length there
    const Place pl = placeOf(P, c.note, neck);
    n.string = pl.string; n.fret = pl.fret;
    n.key0 = n.key = c.note; n.fretted = !smooth(model) && !P.every; n.sliding = false;
    // past the last fret there is no instrument to have measured: the note is the last fret's on an instrument so much
    // smaller, its string, pluck, pickup and losses with it. (Else the hand's place and the pickup fall off the string's end)
    const int past = P.every ? 0 : std::max(0, pl.fret - P.frets);
    const double small = s88m::pow(2.0, -past / 12.0), quicker = s88m::pow(2.0, past / 24.0);
    const Course cs = courseOf(P, { pl.string, pl.fret - past }, c.note - past);
    const double L = cs.L, B = c.deeds && c.deeds->other.is ? cs.B * double(c.deeds->other.stiff) : cs.B;
    // the velocity's dynamic: 33 pp, 80 mf, 112 ff (the recordings' as a player's velocities: docs/GUITAR.md 4), in
    // between straight, beyond carried on
    const double v = std::clamp(double(c.vel), 0.0, 1.0) * 127, u = v < 80 ? (v - 33) / 47 : 1 + (v - 80) / 32;
    const auto dyn = [&](const double (&a)[3]) { return u < 1 ? a[0] + (a[1] - a[0]) * u : a[1] + (a[2] - a[1]) * (u - 1); };
    // Even out the changes of string around G1 and G2.
    double trim = 0;
    if (upright) {
        if (pl.string == 0 && pl.fret < 0) trim = -.23;
        if (pl.string == 0 && pl.fret == 3) trim = 1.15;
        if (pl.string == 3 && pl.fret < 2) trim = pl.fret ? 1.6 : 2.15;
    }
    const double levDb = dyn(P.lev) + cs.gain + 0.4 * rng.bi() - trim;
    const double lfc = dyn({ s88m::log(P.fc[0]), s88m::log(P.fc[1]), s88m::log(P.fc[2]) });
    const double fc = std::clamp(s88m::exp(lfc) * s88m::pow(4.0, (pick - 0.5) * 2) * (1 + 0.06 * rng.bi())
        * (P.wide != 0 ? s88m::pow(2 * L * c.hz * small / 250, P.wide) : 1.0), 150.0, 20000.0);
    // A thicker string is plucked a little further from the bridge.
    // Preserve the measured plucking fraction after re-stringing.
    constexpr double bassHand[] = { 1.13, 1.063, 1, .941 };
    const double pluck = upright ? P.pluckM * bassHand[pl.string] : P.pluckM;
    const double follow = P.follow != 0 ? s88m::pow(L / .4, P.follow) : 1.;
    const double beta = std::clamp(pluck * follow * s88m::pow(2., (place - .5) * 2.4)
                                   * (1 + .04 * rng.bi()) / L, .015, .5);
    // DECAY: over its middle every loss times up to 4 smaller (rings longer); under it the palm on the strings by the
    // bridge: every loss up to twice, and a loss of its own rising with frequency, palm^2 (3 + 0.02 f) a second (the
    // highs gone in a few ms, the fundamental in about a second: palm muting), and the other strings muted with it
    const double palm = std::max(0.0, (0.5 - decay) / 0.5);
    // Calibrate free string loss without engaging the palm mute.
    const double lossScale = (decay >= 0.5 ? s88m::pow(2.0, (0.5 - decay - correction(3)) * 4) : s88m::pow(2.0, palm - correction(3)*4*(1-palm))) / ((oud || qanun) ? c.stringRing : 1.f);
    const auto palmLoss = [&](double f) { return palm * palm * (3 + 0.02 * f); };
    // A player lets a string ring (decay and body, above). It is given what it was given before and spends it slower: each partial
    // has the energy of the string alone over its first quarter second, which is what is heard as how loud a note is
    const double shut = std::clamp(op.damp / 100.0, 0.0, 1.0), palm0 = std::max(0.0, (0.5 - shut) / 0.5);
    const double loss0 = shut >= 0.5 ? s88m::pow(2.0, (0.5 - shut - correction(3)) * 4) : s88m::pow(2.0, palm0 - correction(3)*4*(1-palm0));
    const double box0 = electric ? 0.5 : std::min(1., snapK+correction(2)*std::min(1.,2*snapK));
    const auto lent = [&](double f, double own, double bridge, double sig) {
        if (c.player <= 0) return 1.;
        const double was = (own + bridge * (0.5 + box0)) * loss0 * quicker + palm0 * palm0 * (3 + 0.02 * f), T = .5;
        return std::sqrt((1 - s88m::exp(-was * T)) / was * sig / (1 - s88m::exp(-sig * T)));
    };
    const double amp = s88m::pow(10.0, levDb / 20);
    const double polSign = rng.uni() < 0.5 ? -1 : 1, polC = P.polCents * (0.7 + 0.6 * rng.uni()) * polSign;
    const double rJit = 2.5 * rng.bi(); // (the angle the string leaves the finger at: the slow polarisation's share)
    const double f1 = c.hz;
    const int obstacle = int(P.buzz[1] + .5);
    const bool frets = obstacle == FRETS, board = obstacle == BOARD;
    const bool slap = frets && P.struck > 0;
    const double rebound = slap ? std::clamp((v - 82) / 28, 0., 1.) : 0.;
    const double hard = slap ? std::clamp((v - 110) / 17, 0., 1.) : 0.;
    // A fret strike needs modes well above the coil resonance.
    const double limit = frets ? std::max(9200., 1.01 * f1) : 18000.;
    const double fMax = std::min(0.44 * c.sr, limit);
    // the finger at note off: its loss rises as sqrt f from relLoss at 100 Hz
    const auto finger = [&](double f) { return P.relLoss * std::sqrt(std::max(f, 50.0) / 100); };
    const double bent = c.deeds && c.deeds->other.is ? double(c.deeds->other.now / c.deeds->other.was) : 1; // (strung with something else, Deeds.h)
    const auto sigmaStr = [&](const Course& q, double f) { return q.la + (q.lb * f + q.lc * f * f) * bent; };
    // the body as its modes: poles b = -d + i wd, each with its residue g b / (b - b*) = g b / (2 i wd), so that the mode
    // is r / (s - b) + r* / (s - b*). The string's force on the bridge after the pluck is its change from what it was
    // held at: the sum of its partials less their sum at the start, so a mode of the body is given, at its own pole, the
    // sum over the partials A (Re-part of it) [1 / (b - s) + 1 / (b - s*)] / 2 - A / b, and rings from there
    const int nB = electric ? 0 : std::clamp(P.nMode, 0, NBODY);
    double br[NBODY], bi[NBODY], rr_[NBODY], ri_[NBODY], cr_[NBODY], ci_[NBODY];
    double invR[NBODY], invI[NBODY];
    for (int k = 0; k < nB; ++k) {
        // The skin under the qanun bridge dissipates energy even with
        // BODY wide open. Broaden the borrowed box modes that would
        // otherwise ring against the longer-lived nylon courses.
        const double w0 = 2 * PI * P.mHz[k];
        const double loss = P.mLoss[k] * (1.5 - body);
        const double d = qanun ? loss + 9. + w0 / 180. : loss;
        const double wd = std::sqrt(std::max(w0 * w0 - d * d, 1.0));
        br[k] = -d; bi[k] = wd;
        // The oud's paired strings drive the face strongly around 1.4 kHz.
        // Scale the mode residues, so the free response and forced partials agree.
        const double distance = (P.mHz[k] - 1400.) / 490.;
        const double face = oud ? 1. + 2.05 / (1. + distance * distance)
            : qanun ? .84 + .65 / (1. + P.mHz[k] * P.mHz[k] / (650.*650.)) : 1.;
        const double mg = face * P.mG[k] * std::sqrt((1.5 - body) / (1.5 - box0)); // (a freer body rings longer, and is no louder: on its peak it would be by all of this, beside it by none)
        rr_[k] = 0.5 * mg; ri_[k] = 0.5 * mg * d / wd; // (g b / (2 i wd): b = -d + i wd)
        cr_[k] = ci_[k] = 0;
        const double b2 = 1 / (br[k] * br[k] + bi[k] * bi[k]);
        invR[k] = br[k] * b2;
        invI[k] = bi[k] * b2;
    }
    // Work out two poles at once. Sum their answers in pole order.
    typedef double Pair __attribute__((vector_size(16)));
    const auto pair = [](const double* p) {
        Pair v;
        std::memcpy(&v, p, sizeof v);
        return v;
    };
    const auto put = [](double* p, Pair v) { std::memcpy(p, &v, sizeof v); };
    if (nB & 1) {
        static_assert(NBODY % 2 == 0);
        br[nB] = bi[nB] = 1;
        rr_[nB] = ri_[nB] = invR[nB] = invI[nB] = cr_[nB] = ci_[nB] = 0;
    }
    const auto respond = [&](double a, double sig, double f, double& hr, double& hi) {
        const double sr0 = -sig, si0 = 2 * PI * f;
        hr = hi = 0;
        for (int k = 0; k < nB; k += 2) {
            const Pair xr = sr0 - pair(br + k), xi = si0 - pair(bi + k), yi = si0 + pair(bi + k);
            const Pair x2 = 1. / (xr * xr + xi * xi), y2 = 1. / (xr * xr + yi * yi);
            const Pair r = pair(rr_ + k), i = pair(ri_ + k);
            // r / (s - b) + r* / (s - b*)
            const Pair real = (r * xr + i * xi) * x2 + (r * xr - i * yi) * y2;
            const Pair imag = (i * xr - r * xi) * x2 + (-i * xr - r * yi) * y2;
            hr = (hr + real[0]) + real[1];
            hi = (hi + imag[0]) + imag[1];
            // What this partial leaves in each mode of the body.
            const Pair ur = -0.5 * (xr * x2 + xr * y2) - pair(invR + k);
            const Pair ui = -0.5 * (-xi * x2 + yi * y2) + pair(invI + k);
            put(cr_ + k, pair(cr_ + k) + a * ur);
            put(ci_ + k, pair(ci_ + k) + a * ui);
        }
    };
    // may the string touch something as it swings: its swing in mm at this strength, and the size of partial 1 from it
    // (a string pulled aside by h at beta: 2 h / (pi^2 beta (1 - beta) n^2) sin(n pi beta))
    const bool paired = model == 1 && c.doubleCourse;
    const bool touches = P.buzz[0] > 0 && P.course <= 1 && !paired
        && (!board || v >= 89.5);
    double pulled = P.buzz[0] * s88m::pow(10.0, (levDb - cs.gain - P.lev[1]) / 20);
    if (frets) {
        // A hard stroke goes more across the neck. Scale the excursion
        // down on short strings, where the last frets lie much closer.
        const double length = std::clamp(L / P.scale, slap ? .28 : .54, 1.);
        const double stroke = std::max(1., v - 12 * hard) / 80;
        pulled *= stroke * stroke * length * length;
        // The thumb rebounds sooner than a string pulled and released.
        n.contactLeft = int((slap ? .0075 : .019) * c.sr);
    }
    if (board) pulled *= .54 + .14 * std::clamp((v - 90) / 25, 0., 1.);
    const double swing = P.struck > 0 ? pulled : 2 * pulled / (PI * PI * beta * (1 - beta));
    double slowR[MAXN], slowI[MAXN], slowW[MAXN][2], slowS[MAXN]; // (its modes along the top, kept back: the others lie together)
    // the string's partials: amplitude and decays
    double ampN[MAXN], fN[MAXN], sigV[MAXN];
    int np = 0;
    double peak = 0, stretch0 = 0, stretch1 = 0, stretchS = 0; // (the swing's stretch: the partials' slopes squared, and the rates they fall at)
    // a course: its strings tuned apart about the key, each its own two polarisations
    const int nC = paired ? 2 : std::clamp(P.course, 1, 4);
    const int mostN = MAXN / nC;
    double cents[4] = {};
    if (nC > 1) for (int q = 0; q < nC; ++q) cents[q] = P.courseCents * (double(q) / (nC - 1) - 0.5) * (1 + 0.2 * rng.bi()) + 0.12 * P.courseCents * rng.bi();
    // The middle string carries most of the energy. Keep it on the
    // key and pair the outer strings symmetrically. Limit their split
    // so they cannot exchange a full beat during the audible decay.
    if (qanun && nC == 3) {
        const double spread = std::min(P.courseCents * .08, 110. / std::max(1., f1));
        cents[0] = -spread; cents[1] = 0; cents[2] = spread;
    }
    touch::Dice dice(c.dice);
    if (paired) {
        cents[0] = -1.25;
        cents[1] = 1.25 + .35 * dice.bi();
    }
    // Hold the centre of unison courses on the mapped key. Octave pairs
    // retain their octave below in the partial loop. Preserve the wider
    // deliberate chorus of the twelve-string patch.
    const bool precise = (four || oud || (!c.drum && !op.fixed && stringTuning::alteredIntervals(c.keys))) && !paired;
    if (precise && !qanun && nC > 1) {
        const double edge = std::min(.5 * P.courseCents, 115. / std::max(1., f1));
        for (int q = 0; q < nC; ++q) cents[q] = edge * (2.*q/(nC-1)-1.);
    }
    // ---- on the Table (Deeds.h): what lies on the string, and what was done to the box. Null: none of this is worked out
    const Deeds* const deeds = c.deeds;
    const double windy = deeds ? s88m::log2(std::clamp(double(deeds->vent) / std::sqrt(std::max(.04, double(deeds->air))), .25, 6.)) : 0, stuffed = deeds ? double(deeds->weight) / 1000 : 0;
    // (the air in the box is heard under 160 Hz or so: there what the box answers to goes up with it. What lies in it holds the wood)
    const auto boxed = [&](double f) { const double low = 1 / (1 + s88m::pow(f / 165, 4)); return grid(P.H, f * s88m::exp2(-windy * low)) - grid(P.H, f) - stuffed * (2.2 * (1 - low) + 1.2); };
    // The qanun already has three detuned strings. Let the slower
    // polarisation sustain each pitch without adding another pitch drift.
    const double polar = qanun || precise ? 1. : s88m::pow(2.0, polC / 1200);
    for (int k = 1; k <= mostN; ++k) {
        double f = f1 * k * std::sqrt((1 + B * k * k) / (1 + B)), held = 0;
        if (f > fMax) break;
        if (deeds) for (int i = 0; i < deeds->spots; ++i) {
            const Deeds::Spot& q = deeds->spot[i];
            const double x = double(q.at) * P.scale / L;
            if (q.what != Deeds::Spot::MASS || x >= .995) continue; // (behind the finger)
            const double harmonicSwing = s88m::sin(PI * k * x);
            if (q.share > 0) f *= loaded(k, double(q.share) * P.scale / L, x) / k;
            held += 2 * double(q.lost) * harmonicSwing * harmonicSwing;
        }
        const double fs = f * small; // (what the instrument measured has there)
        const double sn = s88m::sin(PI * k * beta);
        const double comb = (sn < 0 ? -1 : 1) * (P.blur > 0 ? std::sqrt((sn * sn + P.blur * P.blur) / (1 + P.blur * P.blur)) : std::max(std::fabs(sn), 0.02)); // (a finger is not a point: no comb notch is bottomless)
        double a = amp * comb / (P.struck > 0 ? 1 + (1 - P.struck) * (k - 1) : double(k)) * (P.steep == 1 ? 1 / std::sqrt(1 + (fs / fc) * (fs / fc)) : s88m::pow(1 + (fs / fc) * (fs / fc), -.5 * P.steep));
        if (c.loose > 0) a *= touch::partial(double(c.loose) * (k > 1 ? 1 : .35), double(c.wet), dice); // (each stroke its own: Touch.h)
        // A rebounding thumb releases the string before the long
        // waves take the whole stroke. Apply this to the initial
        // impulse, leaving the pickup weight of a fret strike alone.
        if (slap) a *= 1 + rebound * (.14 - .72 / k);
        const double pull = a; // (the string's own pull on the bridge, before the body)
        if (!nB) a *= s88m::pow(10.0, grid(P.H, fs) / 20);
        if (deeds && !electric && (windy != 0 || stuffed != 0)) a *= s88m::pow(10.0, boxed(fs) / 20);
        if(model==0 && !nB && k>=2)a*=radiation[std::min(2,k-2)];
        if (electric) a *= s88m::sin(PI * k * std::clamp(pickM / L, 0.0, 0.62)) * 2.5 * std::sqrt(P.pickupM / pickM); // (the level kept about even)
        const double bridge = grid(P.G, fs) * cs.w, gB = bridge * (0.5 + body);
        // Qanun courses keep their lower partials ringing after the nail leaves.
        const double decayScale = qanun ? lossScale * (.54 + .16 * std::min(1., fs / 4000.))
            : oud ? lossScale * (.88 + .12 * std::min(1., fs / 1800.)) : lossScale;
        // Let the nail speak briefly. Higher partials lose energy at the
        // bridge faster than the fundamental, including on the slow axis.
        if (qanun) held += lossScale * 7. * (k - 1.) / (k + 2.) * fs / (fs + 850.);
        // Beyond the last measured fret the muted string already loses
        // its fundamental in a few cycles. Keep its last measured decay
        // so the pickup noise does not outlive the pitch in the treble.
        const double speed = model == 14 && k == 1 ? 1. : quicker;
        const double sv = (sigmaStr(cs, fs) + gB) * decayScale * speed + palmLoss(f) + held, sh = (sigmaStr(cs, fs) + P.hG * gB) * decayScale * speed + palmLoss(f) + held;
        a *= lent(f, sigmaStr(cs, fs), bridge, sv);
        // the two polarisations share the pluck: the slow one R dB under the fast, the two together a at the start
        const double rr = s88m::pow(10.0, (grid(P.R, f) + rJit + (deeds ? double(deeds->aslant) : 0.)) / 20), sf = 1 / (1 + rr), sl = rr / (1 + rr);
        double hr = 1, hi = 0;
        if (nB) respond(a, sv, f, hr, hi);
        if (qanun) {
            // Blend the narrow skin resonances with a broadband bridge
            // response. Preserve phase and limit the lift at modal nulls.
            const double radiated = .57 + .24 * fs * fs / (fs * fs + 2500.*2500.);
            const double gain = .09 + radiated / std::max(.12, std::sqrt(hr*hr + hi*hi));
            hr *= gain;
            hi *= gain;
        }
        if (four && k == 1) {
            // A second path through the bridge feet carries the lowest
            // wire motion even between the soundboard's narrow modes.
            const double direct = .52 / (1. + fs * fs / (260. * 260.));
            const double lift = s88m::hypot(1., direct / std::max(.01, s88m::hypot(hr, hi)));
            hr *= lift;
            hi *= lift;
        }
        ampN[np] = a * sf * std::sqrt(hr * hr + hi * hi); fN[np] = f; sigV[np] = sv; ++np;
        peak = std::max(peak, std::fabs(a) * std::sqrt(hr * hr + hi * hi));
        if (k <= 24) { const double e = pull * k * pull * k, es = sf * sf * sv + sl * sl * sh; stretch0 += e; stretch1 += e * es / (sf * sf + sl * sl); stretchS += e * sh; }
        if (touches) {
            // the string's own swing, and the weight that makes its sound of it: the pluck's place and corner are in the
            // swing, what the bridge, the body or the pickup make of it in the weight. Struck, it starts level and goes down
            const double y = swing / k * std::fabs(pull) / amp;
            const double wt = std::copysign(1.0, a) * std::fabs(a) / std::max(y, 1e-12);
            const double yr = P.struck > 0 ? 0 : y * (sn < 0 ? -1 : 1), yi = P.struck > 0 ? y * (sn < 0 ? -1 : 1) : 0, wr = wt * (sn < 0 ? -1 : 1) * hr, wi = wt * (sn < 0 ? -1 : 1) * hi;
            const int was = n.nM; addMode(n, yr * sf, yi * sf, sv, f, finger(f)); if (n.nM == was) break;
            n.part[was] = uint8_t(k); n.fed[was] = float(wr); n.top[was] = float(wi);
            slowR[k - 1] = yr * sl; slowI[k - 1] = yi * sl; slowW[k - 1][0] = wr; slowW[k - 1][1] = wi; slowS[k - 1] = sh;
            continue;
        }
        // the fast polarisation in cosine phase (the string let go from rest), the slow one tuned polC away
        for (int q = 0; q < nC; ++q) {
            const double off = q == 1 && !P.every ? (paired ? (pl.string < 4 ? 12 : 0) : P.octave[pl.string]) : 0;
            if (off != 0) { // the pair's other string is an octave away: the same pluck, its own place in the body's answer
                const double r2 = s88m::pow(2.0, off / 12), f2 = f * r2, s2 = fs * r2;
                if (f2 > fMax) continue;
                double a2 = amp / nC * comb / double(k) / std::sqrt(1 + (s2 / fc) * (s2 / fc)), h2 = 1, i2 = 0;
                if (nB) respond(a2, sv, f2, h2, i2); else a2 *= s88m::pow(10.0, grid(P.H, s2) / 20);
                const double sig2 = (sigmaStr(cs, s2) + grid(P.G, s2) * cs.w * (0.5 + body)) * lossScale * quicker + palmLoss(f2);
                addMode(n, a2 * sf * h2, a2 * sf * i2, sig2, f2 * s88m::pow(2.0, cents[q] / 1200), finger(f2)); n.part[n.nM - 1] = uint8_t(k);
                continue;
            }
            const double fq = f * s88m::pow(2.0, cents[q] / 1200);
            // Unequal excitation prevents a perfect moving comb null when
            // the outer two strings beat against the middle one.
            const double aq = qanun && nC == 3 ? a * (q == 1 ? .56 : .22) : a / nC;
            // A plectrum crosses the three strings in sequence. Offset
            // their phases at release to break up the synchronous sweep.
            double real = hr, imag = hi;
            if (four) {
                // A light beater rolls across the four wires. Limit the
                // contact span on high courses to preserve the fundamental.
                const double phase = 2 * PI * fq * (q - 1.5) * std::min(.000045, .042 / f1);
                const double co = s88m::cos(phase), si = s88m::sin(phase);
                real = hr * co - hi * si;
                imag = hr * si + hi * co;
            } else if (qanun && q != 1) {
                // Keep the crossing time a fraction of one period as
                // the courses shorten, avoiding a notch in the high register.
                // Crossing a fifth of a cycle on either side nearly
                // canceled both the second and third harmonics.
                const double phase = 2 * PI * fq / f1 * (q == 0 ? .115 : -.115);
                const double co = s88m::cos(phase), si = s88m::sin(phase);
                real = hr * co - hi * si;
                imag = hr * si + hi * co;
            }
            addMode(n, aq * sf * real, aq * sf * imag, sv, fq, finger(f)); n.part[n.nM - 1] = uint8_t(k);
            addMode(n, aq * sl * real, aq * sl * imag, sh, fq * polar, finger(f)); n.part[n.nM - 1] = uint8_t(k);
            if (P.feed[0] > 0 && k > 3 && n.nM >= 2) {
                const double oct = s88m::log2(f / 1000), to = amp / nC * P.feed[0] * s88m::pow(10.0, P.feed[1] * oct / 20) * std::sqrt(hr * hr + hi * hi);
                for (int h = 0; h < 2; ++h) { n.fed[n.nM - 2 + h] = float(to * (h ? sl : sf)); n.top[n.nM - 2 + h] = float(P.feed[3] + P.feed[4] * std::max(oct, 0.)); }
            }
        }
    }
    if (touches) {
        n.nFast = n.nM;
        for (int k = 1; k <= n.nFast; ++k) {
            const int j = n.nM; addMode(n, slowR[k - 1], slowI[k - 1], slowS[k - 1], fN[k - 1] * polar, finger(fN[k - 1]));
            if (n.nM == j) break;
            n.part[j] = uint8_t(k); n.fed[j] = float(slowW[k - 1][0]); n.top[j] = float(slowW[k - 1][1]);
        }
        pad(n); // (the rest of the note's modes begin a lane of their own)
        // The slow axis and shorter waves outside the contact patch
        // can ring in the ordinary vector loop throughout the stroke.
        n.nWeighted = n.nM;
        if (board || frets) {
            if (board) n.nFast = std::min(n.nFast, 16);
            if (slap) n.nFast = std::min(n.nFast, 80);
            n.nWeighted = (n.nFast + 7) & ~7;
            for (int j = n.nFast; j < n.nM; ++j) {
                n.zr[j] *= n.fed[j];
                n.zi[j] *= n.fed[j];
                n.fed[j] = 1;
            }
        }
        obstacles(n, P, pl, L, f1, hard, rng);
    }
    // the glide: the string longer, so tighter, the wider it swings: sharp at the pluck by the square of its size,
    // falling back as the swing dies (twice as fast as the sound does, in two stages as the sound does)
    if (P.glide > 0 && stretch0 > 0) {
        const double size = s88m::pow(10.0, (levDb - cs.gain - P.lev[1]) / 10);
        // A qanun course shares the initial stretch across three strings.
        // Keep hard nail strokes from scooping down into the intended pitch.
        const double sharp = qanun ? std::min(P.glide * size / nC, 8.) : std::min(P.glide * size, 150.);
        const double g0 = sharp / 1200 * 0.693147 / (1 + .3 * std::min(1.f, c.player)); // (a player's harder strokes sharpen it by more than the softer ones do not, and he tunes to what he hears)
        n.gl = float(g0); n.glFast = float(0.7 * g0); n.glSlow = float(0.3 * g0);
        const double fall = c.player > 0 ? loss0 / lossScale : 1; // (a player's longer ring is not a longer sharpness: it comes down as the string's own would)
        n.glMulF = float(s88m::exp(-2 * std::max(stretch1 / stretch0, 0.5) * fall * 3 * CHUNK / c.sr));
        n.glMulS = float(s88m::exp(-2 * std::max(stretchS / stretch0, 0.2) * fall * CHUNK / c.sr));
        for (int j = 0; j < n.nM; ++j) { const double w = n.turn[j] * g0, cs_ = s88m::cos(w), sn = s88m::sin(w), pr = n.pr[j], pi = n.pi[j]; n.pr[j] = float(pr * cs_ - pi * sn); n.pi[j] = float(pr * sn + pi * cs_); }
    }
    n.nStr = n.nM;
    if (board && touches) {
        settle(n);
        if (pl.fret > 0) n.contactLeft = int(fingerTime * n.sr);
    }
    if (frets && clearOf(n)) settle(n);
    { double e = 0; for (int j = 0; j < n.nStr; ++j) { const double w = loudness(n, j); e += w * w * (double(n.zr[j]) * n.zr[j] + double(n.zi[j]) * n.zi[j]); } n.heard0 = float(std::sqrt(.5 * e)); }
    n.feedK = P.feed[0] > 0 && !touches ? float(1 - s88m::exp(-P.feed[2] * FEED / c.sr)) : 0; n.swing0 = std::max(swingOf(n), 1e-9f); n.feedAt = 0;
    // the other open strings in sympathy: each partial of theirs near one of the note's, driven through the bridge.
    // x(t) = a k (e^(s_n t) - e^(s_o t)) / (s_n - s_o): a mode of theirs rising from nothing (its share goes to the
    // struck mode too, so the sum starts as the pluck did)
    if (symKnob > 0 && P.symp > 0) {
        struct Cand { double mag, ar, ai, sig, f; int to; double br, bi; };
        Cand best[NSYM]; int nb = 0;
        // Only the operator ratio is common to all courses. A retuned
        // third does not transpose the entire instrument by its offset.
        const bool mapped = c.keys && !c.drum && !op.fixed;
        const double tune = c.hz / (mapped ? c.key : 440 * s88m::pow(2.0, (c.note - 69) / 12.0));
        // (a string a key: the strings an octave, a twelfth, a fifth either side, and two octaves, are the ones that answer)
        static const int NEAR[] = { -24, -19, -12, -7, 7, 12, 19, 24 };
        for (int o = 0; o < (P.every ? int(sizeof NEAR / sizeof NEAR[0]) : P.strings); ++o) {
            if (!P.every && o == pl.string) continue; // (the struck string is fretted: its open modes are not there)
            const int ko = P.every ? c.note + NEAR[o] : int(P.open[o]);
            if (P.every && (ko < P.open[0] || ko > P.open[P.strings - 1])) continue;
            const Course co = courseOf(P, P.every ? Place { ko, 0 } : Place { o, 0 }, ko);
            const double fo = (mapped && ko >= 0 && ko < 128 ? c.keyHz(ko)
                : 440 * s88m::pow(2.0, (ko - 69) / 12.0)) * tune, Bo = co.B;
            for (int mo = 1; mo <= 24; ++mo) {
                const double f = fo * mo * std::sqrt((1 + Bo * mo * mo) / (1 + Bo));
                if (f > 4000 || f > fMax) break;
                const double so = sigmaStr(co, f) * lossScale + grid(P.G, f) * co.w * (0.5 + body) * lossScale;
                for (int k = 0; k < np && k < 32; ++k) {
                    const double df = fN[k] - f;
                    if (std::fabs(df) > 6 + 0.01 * f) continue;
                    // s_n - s_o, with the losses: the coupling over it
                    const double dr = -(sigV[k] - so), di = 2 * PI * df;
                    const double d2 = std::max(dr * dr + di * di, 0.25);
                    const double kap = 0.12 * P.symp * symKnob * 2 * grid(P.G, f) * std::sqrt(cs.w * co.w);
                    // a k / (s_n - s_o) = a k conj(d) / |d|^2
                    const double cr = ampN[k] * kap * dr / d2, ci = -ampN[k] * kap * di / d2;
                    const double mag = std::sqrt(cr * cr + ci * ci) * (nB ? 1 : s88m::pow(10.0, (grid(P.H, f) - grid(P.H, fN[k])) / 20));
                    if (mag < 1e-6 * peak) continue;
                    Cand cd { mag, cr, ci, so, f, 2 * nC * k, 0, 0 };
                    if (nb < NSYM) best[nb++] = cd;
                    else { int w = 0; for (int i = 1; i < nb; ++i) if (best[i].mag < best[w].mag) w = i; if (best[w].mag < mag) best[w] = cd; }
                }
            }
        }
        for (int i = 0; i < nb; ++i) {
            const Cand& cd = best[i];
            const double h = nB ? 1 : s88m::pow(10.0, (grid(P.H, cd.f) - grid(P.H, fN[cd.to / (2 * nC)])) / 20);
            // the struck mode takes + a k / d, the open string's - a k / d (through the body at its own frequency)
            // (a string that may touch something keeps its own swing: the open string's start is in what is held below)
            if (!touches) { n.zr[cd.to] += float(cd.ar); n.zi[cd.to] += float(cd.ai); }
            if (n.nM < MAXM && !touches) n.ans[n.nAns++] = { n.nM, cd.to, float(cd.ar), float(cd.ai) }; // (its share, put over the whole below)
            addMode(n, -cd.ar * h, -cd.ai * h, cd.sig, cd.f, finger(cd.f) * 0.5);
        }
    }
    for (int i = 0; i < n.nAns; ++i) {
        Note::Answer& w = n.ans[i]; const float zr = n.zr[w.from], zi = n.zi[w.from], d = zr * zr + zi * zi, ar = w.r, ai = w.i;
        if (d > 0) { w.r = (ar * zr + ai * zi) / d; w.i = (ai * zr - ar * zi) / d; } else w.r = w.i = 0;
    }
    // the body's low modes, struck: each rises from nothing (sine phase), at its level against the note's
    n.bodyAt = n.nM;
    for (int k = 0; k < nB; ++k) { // (a body given as its modes: what the pluck left in each)
        const double zr = rr_[k] * cr_[k] - ri_[k] * ci_[k], zi = rr_[k] * ci_[k] + ri_[k] * cr_[k];
        const double less = P.under > 0 && P.mHz[k] < f1 ? 2 * s88m::pow(10., P.under * s88m::log2(std::max(P.mHz[k] / f1, 1e-3)) / 20) : 2;
        // Reduce the initial skin knock relative to the ringing course.
        const double knock = qanun ? .38 * less : less;
        addMode(n, knock * zr, knock * zi, -br[k], bi[k] / (2 * PI), 0);
    }
    if (P.pickupM <= 0 && !nB)
        for (int b = 0; b < P.nBody; ++b) {
            const double a = amp * s88m::pow(10.0, P.bDb[b] / 20) * 2 * box0 * (1 + 0.15 * rng.bi()) * std::sqrt(fc / P.fc[1]);
            { double fb = P.bHz[b], qb = P.bQ[b];
            if (deeds) { fb *= s88m::exp2(windy / (1 + s88m::pow(fb / 165, 4))) / std::sqrt(1 + stuffed * .1); qb /= 1 + stuffed; }
            addMode(n, 0, -a, PI * fb / qb, fb * (1 + 0.01 * rng.bi()), 0); }
        }
    n.nBodyM = n.nM - n.bodyAt;
    pad(n);
    float l0 = 0; for (int j = 0; j < n.nM; ++j) l0 += (std::fabs(n.zr[j]) + std::fabs(n.zi[j])) * loudness(n, j);
    n.level0 = l0;
    // the release's rise: a raised cosine over the pluck's own time (1 / (2 pi fc), at least 0.15 ms)
    const double riseS = std::clamp(std::max(P.riseK, 0.1) / (2 * PI * fc), 0.00015, 0.004); // (a release takes a few ms at most)
    (void)riseS; n.rampStep = 0; n.ramp = 1;
    // Before the release the string already pulls on the bridge with the modes' summed start, and nothing sounds: what
    // is heard is the pull's change from that. So the start is taken off, and let go slowly (the radiation passes no
    // steady pull: under the note, 20..80 Hz). The first sample is nothing, and there is no step at the pluck.
    // A body answers late: each of its resonances holds what it is given and gives it back over a few ms, later for the
    // low ones. The partials' sizes already carry the body's response, their timing did not, so every partial began at
    // the same instant and the pluck's edge came out as a tick no wooden box makes. So the acoustic models' sound goes
    // through a chain of all-pass resonances, 180 Hz to 5.6 kHz (sizes untouched, about 5 ms late at the bottom and
    // 0.2 ms at the top): the edge becomes the box's knock. A pickup has no box, and an electric keeps its edge.
    n.box = P.pickupM <= 0 && !nB;
    if (n.box)
        for (int m_ = 0; m_ < NBOX; ++m_) {
            const double fm = std::min(180 * s88m::pow(2.0, 0.45 * m_), 0.45 * c.sr), r = s88m::exp(-PI * fm / (1.5 * c.sr));
            n.xA1[m_] = float(-2 * r * s88m::cos(2 * PI * fm / c.sr)); n.xA2[m_] = float(r * r); n.xS1[m_] = n.xS2[m_] = 0;
        }
    { float y0 = 0; for (int j = 0; j < n.nM; ++j) y0 += n.nHit > 0 && j < n.nStr ? n.zr[j] * n.fed[j] - n.zi[j] * n.imagWeight(j) : n.zr[j];
      n.hold = nB ? 0 : y0; n.holdMul = float(s88m::exp(-2 * PI * std::clamp(0.5 * f1, 20.0, 80.0) / c.sr)); }
    n.dcA = float(s88m::exp(-2 * PI * 10 / c.sr));
    // A qanun has a separate course for each pitch. Note-off is the
    // hand returning to that course, even though it has no fret. Let
    // the held wire ring freely but stop it before the next ornament.
    const double landingMs = qanun ? .55 * P.relMs : P.relMs;
    n.landLen = std::max(1, int(landingMs * 1e-3 * c.sr));
    // A free course can ring behind the next finger. A muted pluck still
    // stops immediately, as does a re-strike of the same string (inherit).
    const double ring=qanun ? 0. : std::max(0.,decay-.5);
    const bool open = upright ? pl.fret <= 0 : pl.fret == 0;
    n.landAt = int((.004 + c.player * ring * (open ? .46 : .13)) * c.sr);
    n.prune = 256;
    // an electric's coil: a two-pole low-pass at pickHz with its Q (the pickup's inductance against the cable's capacitance)
    if (n.pickup) {
        // A heavily driven coil rings less at its own resonance.
        const double drive = std::max(double(n.heard0), .22 * amp);
        const double load = std::max(0., drive - .31);
        // Keep the quieter tail audible when the attack saturates.
        n.field = float(.50 - .12 * std::clamp(amp - 2.5, 0., 1.));
        n.sensitivity = float(1 + .38 * std::clamp(amp - 1.5, 0., 1.));
        const double w = 2 * PI * std::min(P.pickHz, 0.4 * c.sr) / c.sr;
        const double r = s88m::exp(-w * (1 + 4 * load) / (2 * P.pickQ));
        n.pickA1 = float(2 * r * s88m::cos(w)); n.pickA2 = float(-r * r); n.pickB0 = float(1 - 2 * r * s88m::cos(w) + r * r);
    }
    // the pluck's noise: each band's level against the note's, the dynamic's, and PICK's tilt (a nail or a pick is
    // brighter: +-3 dB an octave about 1 kHz at its ends)
    n.burst = false;
    if (!board && !frets && (P.burstDb[0] > -150 || P.burstDb[NBURST - 1] > -150)) {
        const double bd = dyn(P.burstDyn), tilt = (pick - 0.5) * 6;
        n.nz = (c.seed ? c.seed : 1u) * 747796405u | 1u;
        for (int k = 0; k < NBURST; ++k) {
            const double fc_ = 125 * s88m::pow(2.0, k), w = 2 * PI * std::min(fc_, 0.4 * c.sr) / c.sr, al = s88m::sin(w) / (2 * 1.41421356);
            const double a0 = 1 + al;
            n.bB0[k] = float(al / a0); n.bA1[k] = float(2 * s88m::cos(w) / a0); n.bA2[k] = float(-(1 - al) / a0);
            // (white noise of unit variance through it: power pi/2 * bandwidth / Nyquist; scaled so the band holds the
            // power a sine of the band's level would)
            const double frac = (PI / 2) * (fc_ / 1.41421356) / (c.sr / 2), lvl = P.burstDb[k] + bd + tilt * (k - 3);
            n.bG[k] = fc_ < 0.45 * c.sr && lvl > -150 ? float(amp * s88m::pow(10.0, lvl / 20) / std::sqrt(2 * frac)) : 0.f;
            n.bS1[k] = n.bS2[k] = 0;
            if (n.bG[k] != 0) n.burst = true;
        }
        // An instrument worked out from a relative (derive.py) has the relative's noise against the pluck and a box of its own
        // that answers more or less than the relative's: held to what recorded ones have against their tone (a Martin -23 dB,
        // a dan tranh -18, a sitar -20 in the first 40 ms). A shamisen's plectrum comes down on the skin, 5 dB more; a biwa's
        // was let do the same and drowned its soft notes; flesh and nail on the guqin's silk are quieter (both guesses)
        if (n.burst && (model == 10 || model >= 19)) {
            double e = 0; for (int k = 0; k < NBURST; ++k) if (n.bG[k] != 0) e += .5 * s88m::pow(10.0, (P.burstDb[k] + bd + tilt * (k - 3)) / 10);
            const double most = n.heard0 * s88m::pow(10.0, (model == 19 ? -15 : model == 21 ? -22 : model == 22 ? -25 : -20) / 20.0), is = amp * std::sqrt(e);
            if (is > most) for (int k = 0; k < NBURST; ++k) n.bG[k] *= float(most / is);
        }
        // Round the high edge of the risha contact without dulling the strings.
        if (oud) for (int k = 4; k < NBURST; ++k) n.bG[k] *= .65f;
        n.env1 = n.env2 = 1;
        n.mul1 = float(s88m::exp(-1 / (std::max(0.5, P.burstMs) * 1e-3 * c.sr)));
        n.mul2 = float(s88m::exp(-1 / (0.002 * c.sr))); // (a rise of 2 ms: the finger leaving, not a tick)
        n.envEnd = 1e-4f;
    }
    if (!n.nz) n.nz = (c.seed ? c.seed : 1u) * 747796405u | 1u;
    // the finger's noise, measured against the note as it is heard. (It was measured against the pluck's force, before the
    // body: where a body answers a dozen dB under that, a resonator's or a guqin's, a slide's rub came out louder than its tone)
    const Rub rub = rubOf(model);
    n.rubs = frets ? 0 : rub.loud;
    n.drags = rub.takes; n.len0 = float(L); n.to = 1; n.rub = n.rubTo = 0;
    n.rubK = float(1 - s88m::exp(-1 / (.012 * c.sr)));
    n.scr = 0; n.scrMul = 0; n.sS1 = n.sS2 = n.sLp = 0;
    n.scrG = frets ? 0 : 3 * n.heard0;
    n.sLpK = float(1 - s88m::exp(-2 * PI * 2500 / c.sr));
    setScrape(n, 1800);
    n.wind = windingsOf(model, pl.string); n.windWas = n.restAt = 1; n.windA = .7f; n.windStep = 1;
    n.catches = c.gesture() * 2246822519u | 1u;
    if (n.wind > 0) { // (a flat pad of skin, not a fingertip's edge)
        n.rubK = float(1 - s88m::exp(-1 / (.055 * c.sr))); n.sLpK = float(1 - s88m::exp(-2 * PI * 900 / c.sr));
        setScrape(n, 420);
    }
    constexpr int PEDAL_STEEL = 33;
    if (model == PEDAL_STEEL) footDown(n, c.gesture());
    if (c.previous>=0 && c.connection>0 && pl.fret>0) {
        const auto prev=placeOf(P,c.previous,neck);
        const int span=std::abs(prev.fret-pl.fret);
        if (prev.fret>0 && span>=2) {
            const bool wound=std::min(pl.string,prev.string)<3;
            setScrape(n,(wound?1150.:1900.)+80*std::min(7,span));
            scrape(n,c.connection*(c.handling/c.player)*(wound?.040f:.015f),10+3*std::min(8,span));
        }
    }
    n.at = n.nOut = 0;
}

// What another string holds is the difference of two modes, its own and a share of the struck string's (startNote): while
// both ring as they were set going that is right, but a finger on the struck string takes only that string's part. So
// before one lands each answering string is given its share back: what is left ringing is what it had truly picked up
void part(Note& n) {
    for (int i = 0; i < n.nAns; ++i) {
        Note::Answer& w = n.ans[i]; if (w.at < 0 || w.from < 0) { w.from = -1; continue; }
        const float zr = n.zr[w.from], zi = n.zi[w.from], ar = zr * w.r - zi * w.i, ai = zr * w.i + zi * w.r;
        n.zr[w.at] += ar; n.zi[w.at] += ai; w.r = ar; w.i = ai; // (each share is of the mode whole: taken off when all are read)
    }
    for (int i = 0; i < n.nAns; ++i) if (n.ans[i].from >= 0) { n.zr[n.ans[i].from] -= n.ans[i].r; n.zi[n.ans[i].from] -= n.ans[i].i; }
    n.nAns = 0;
}

// a chunk of a string that may touch something, a sample at a time: its modes turn, and wherever it has come as far as
// an obstacle that pushes back (OneSided.h), one point after another. Each push only takes energy from the modes, so
// all of them do
int touching(Note& n, float (&acc)[CHUNK][8]) {
    const int F = (n.nFast + 7) & ~7;
    const int S = n.nWeighted;
    alignas(16) float zr[MAXM], zi[MAXM];
    std::memcpy(zr, n.zr, sizeof(float) * size_t(S));
    std::memcpy(zi, n.zi, sizeof(float) * size_t(S));
    for (int t = 0; t < CHUNK; ++t) {
        float* a = acc[t];
        for (int j = 0; j < S; j += 8)
            for (int l = 0; l < 8; ++l) {
                const int i = j + l;
                a[l] += zr[i] * n.fed[i] - zi[i] * n.imagWeight(i);
                const float r = zr[i] * n.pr[i] - zi[i] * n.pi[i];
                zi[i] = zr[i] * n.pi[i] + zi[i] * n.pr[i]; zr[i] = r;
            }
        for (int p = 0; p < n.nHit; ++p) {
            const float* shape = n.shape[p];
            float s[8] = {};
            for (int j = 0; j < F; j += 8) for (int l = 0; l < 8; ++l) s[l] -= shape[j + l] * zr[j + l]; // (towards it is down)
            const float place = ((s[0] + s[1]) + (s[2] + s[3])) + ((s[4] + s[5]) + (s[6] + s[7]));
            if (place <= n.hit[p].gap) { n.hit[p].psi = 0; continue; }
            float v[8] = {};
            for (int j = 0; j < F; j += 8) for (int l = 0; l < 8; ++l) v[l] += shape[j + l] * zi[j + l] * n.turn[j + l];
            const float speed = ((v[0] + v[1]) + (v[2] + v[3])) + ((v[4] + v[5]) + (v[6] + v[7]));
            const float push = n.hit[p].push(place, speed, n.took[p]);
            if (push > 0) for (int j = 0; j < n.nFast; ++j) zi[j] -= push * shape[j] / n.turn[j];
        }
    }
    std::memcpy(n.zr, zr, sizeof(float) * size_t(S)); std::memcpy(n.zi, zi, sizeof(float) * size_t(S));
    return S;
}

void render(Note& n, strings::Modal* port) {
    static_assert(CHUNK==16);
    float* out = n.out;
    const int M = n.nM;
    if (n.gl != 0) { // the glide: the string's modes turned by what the pitch has fallen since the last chunk
        n.glFast *= n.glMulF; n.glSlow *= n.glMulS;
        float g = n.glFast + n.glSlow; if (g < 3e-6f) g = 0;
        const float d = g - n.gl; n.gl = g;
        for (int j = 0; j < n.nStr; ++j) { const float t = n.turn[j] * d, pr = n.pr[j], pi = n.pi[j]; n.pr[j] = pr - t * pi - 0.5f * t * t * pr; n.pi[j] = pi + t * pr - 0.5f * t * t * pi; }
    }
    if (n.feedK > 0 && (n.feedAt -= CHUNK) <= 0) { // the string wrapping its bridge: the high partials fed from the low ones' swing
        n.feedAt = FEED;
        const double lv = s88m::log(std::clamp(double(swingOf(n) / n.swing0), 1e-4, 1.5));
        for (int j = 0; j < n.nStr; ++j) {
            if (!(n.fed[j] > 0)) continue;
            const float want = n.fed[j] * float(s88m::exp(lv * n.top[j])), is = std::sqrt(n.zr[j] * n.zr[j] + n.zi[j] * n.zi[j]);
            if (is >= want) continue;
            if (is < 1e-12f) { n.zr[j] = n.feedK * want; continue; }
            const float g = 1 + n.feedK * (want - is) / is; n.zr[j] *= g; n.zi[j] *= g;
        }
    }
    float acc[CHUNK][8] = {};
    // The pad rolls onto the string after the attack. Until then
    // the whole string rings freely, including on short notes.
    if (n.boardGap > 0 && n.contactLeft > 0 && n.contactLeft < .22 * n.sr) {
        if (!n.nHit) rollFinger(n);
        const float left = float(n.contactLeft / (fingerTime * n.sr));
        const float length = 1 / float(std::clamp(n.to, .25, 4.));
        n.hit[0].gap = n.boardGap * length * (.68f + 2.8f * left * left);
    }
    const int sounded = n.nHit > 0 ? touching(n, acc) : 0;
    for (int j = sounded; j < M; j += 8) {
        float zr[8], zi[8], pr[8], pi[8];
        for (int l = 0; l < 8; ++l) { zr[l] = n.zr[j + l]; zi[l] = n.zi[j + l]; pr[l] = n.pr[j + l]; pi[l] = n.pi[j + l]; }
        for (int t = 0; t < CHUNK; ++t)
            for (int l = 0; l < 8; ++l) {
                const float r = zr[l] * pr[l] - zi[l] * pi[l], i = zr[l] * pi[l] + zi[l] * pr[l];
                acc[t][l] += zr[l]; zr[l] = r; zi[l] = i;
            }
        for (int l = 0; l < 8; ++l) { n.zr[j + l] = zr[l]; n.zi[j + l] = zi[l]; }
    }
    bool quiet = true;
    for (int t = 0; t < CHUNK; ++t) {
        const float* a = acc[t];
        float y = ((a[0] + a[1]) + (a[2] + a[3])) + ((a[4] + a[5]) + (a[6] + a[7]));
        y -= n.hold; n.hold = kind::snap0(n.hold * n.holdMul);
        if(port)port->bridgeDrive[t]=y;
        if (n.burst) {
            n.nz ^= n.nz << 13; n.nz ^= n.nz >> 17; n.nz ^= n.nz << 5;
            const float w = float(int32_t(n.nz)) * (1.f / 2147483648.f) * 1.7320508f; // (uniform, unit variance)
            float b = 0;
            for (int k = 0; k < NBURST; ++k) { // (band-pass, transposed direct form II: b1 0, b2 -b0)
                const float o = n.bB0[k] * w + n.bS1[k];
                n.bS1[k] = n.bA1[k] * o + n.bS2[k];
                n.bS2[k] = -n.bB0[k] * w + n.bA2[k] * o;
                b += n.bG[k] * o;
            }
            y += b * (n.env1 - n.env2);
            n.env1 *= n.mul1; n.env2 *= n.mul2;
            if (n.env1 < n.envEnd) n.burst = false;
        }
        if (n.scrG > 0 && (n.scr > 1e-5f || n.rub > 1e-6f || n.rubTo > 0)) {
            const float w = dice(n) * 1.7320508f, o = n.sB0 * w + n.sS1;
            n.sS1 = n.sA1 * o + n.sS2; n.sS2 = -n.sB0 * w + n.sA2 * o;
            n.sLp += n.sLpK * (o - n.sLp);
            n.rub += n.rubK * (n.rubTo - n.rub);
            y += n.scrG * (n.scr + n.rub) * n.sLp;
            n.scr *= n.scrMul;
        }
        if (n.windGTo > 0 || n.windG > 1e-6f) {
            n.windG += n.rubK * (n.windGTo - n.windG); n.windF += n.rubK * (n.windTo - n.windF);
            n.windPh += n.windF * n.windStep;
            if (n.windPh >= 1) { // (no two turns lie alike)
                const auto toss = [&n] { n.catches ^= n.catches << 13; n.catches ^= n.catches >> 17; n.catches ^= n.catches << 5; return float(int32_t(n.catches)) * (1.f / 2147483648.f); };
                n.windPh -= 1; n.windA = .35f + .65f * std::fabs(toss()); n.windStep = 1 + .22f * toss();
            }
            y += n.scrG * n.windG * n.windA * s88m::sin(6.2831853f * n.windPh);
        }
        if (n.box)
            for (int m = 0; m < NBOX; ++m) { // (second-order all-pass, transposed direct form II)
                const float o = n.xA2[m] * y + n.xS1[m];
                n.xS1[m] = kind::snap0(n.xA1[m] * (y - o) + n.xS2[m]); n.xS2[m] = kind::snap0(y - n.xA2[m] * o); y = o;
            }
        if (n.pickup) {
            // The coil filters the field, including its saturation.
            y *= n.sensitivity;
            const float over = std::fabs(y) - n.field;
            if (over > 0) {
                const float soft = over / std::sqrt(1 + 100 * over * over);
                y = std::copysign(n.field + soft, y);
            }
            const float p = n.pickB0 * y + n.pickA1 * n.pickY1 + n.pickA2 * n.pickY2;
            n.pickY2 = n.pickY1;
            n.pickY1 = kind::snap0(p);
            y = p;
        }
        if (n.pedK > 0) {
            if (n.pedTo < n.pedMost) n.pedTo = std::min(n.pedTo * n.pedUp, n.pedMost);
            n.ped += n.pedK * (n.pedTo - n.ped); y *= n.ped;
        }
        const float hp = y - n.dcX + n.dcA * n.dcY; n.dcX = y; n.dcY = kind::snap0(hp);
        out[t] = std::isfinite(hp) ? kind::clip(hp, -4, 4) : 0.f;
        if (std::fabs(out[t]) > 1e-7f) quiet = false;
    }
    // note off: the finger lands over landLen samples from landAt, each mode's loss rising to its own
    if (!n.held) {
        if (n.releaseAt < 0) n.releaseAt = 0;
        n.releaseAt += CHUNK;
        if (n.releaseAt > n.landAt && n.landDone < 1) {
            if (n.nAns > 0) part(n);
            const float want = std::min(1.f, float(n.releaseAt - n.landAt) / float(n.landLen));
            // the loss grows as the finger settles: smooth (its square), so the decay bends and does not break
            const float g0 = n.landDone * n.landDone, g1 = want * want;
            // (the loss a sample is dmp g; over a chunk applied as the pole's size times exp(-dmp g), the change of g
            // folded into the pole once a chunk)
            for (int j = 0; j < M; ++j) {
                const float f = float(s88m::exp(-double(n.dmp[j]) * (g1 - g0)));
                n.pr[j] *= f; n.pi[j] *= f;
            }
            n.landDone = want;
        }
    }
    if (n.contactLeft > 0 && (n.contactLeft -= CHUNK) <= 0) settle(n);
    n.prune -= CHUNK;
    if (n.prune <= 0) {
        n.prune = 256;
        if (n.nHit > 0 && n.boardGap == 0 && clearOf(n)) settle(n);
        const float floor = std::min(n.level0 * 1e-5f, 5e-7f); // (-100 dB under the start, and never a step to be heard)
        int k = 0, stringsLeft = 0;
        const auto moved = [&](int from, int to) { for (int i = 0; i < n.nAns; ++i) { if (n.ans[i].at == from) n.ans[i].at = to; if (n.ans[i].from == from) n.ans[i].from = to; } };
        // A later slide needs the same fast modes in the same slots.
        const int kept = n.nHit || n.boardGap > 0 ? n.nWeighted : 0;
        for (int j = 0; j < n.nM; ++j) {
            if (j >= kept && (std::fabs(n.zr[j]) + std::fabs(n.zi[j]) < floor || !std::isfinite(n.zr[j]))) { if (n.nAns > 0) moved(j, -1); continue; }
            if (n.nAns > 0 && k != j) moved(j, k);
            if (j < n.nStr) ++stringsLeft;
            n.zr[k] = n.zr[j]; n.zi[k] = n.zi[j]; n.pr[k] = n.pr[j]; n.pi[k] = n.pi[j]; n.dmp[k] = n.dmp[j]; n.turn[k] = n.turn[j]; n.fed[k] = n.fed[j]; n.top[k] = n.top[j]; n.part[k] = n.part[j];
            if (n.ringsKept && !n.pickup && j < n.nStr) n.ringOf(k) = n.ringOf(j);
            ++k;
        }
        if (n.nHit > 0) {
            float left = 0; for (int j = 0; j < n.nStr; ++j) left += (std::fabs(n.zr[j]) + std::fabs(n.zi[j])) * loudness(n, j);
            if (!(left > floor)) settle(n);
        }
        const int k8 = (k + 7) & ~7;
        for (int j = k; j < std::max(k8, n.nM); ++j) { n.zr[j] = n.zi[j] = n.pr[j] = n.pi[j] = n.dmp[j] = n.turn[j] = n.fed[j] = n.top[j] = 0; n.part[j] = 0; }
        n.nStr = stringsLeft;
        n.nM = k8;
        if (k == 0 && quiet) n.phase = 2;
    }
    n.at = 0;
    n.nOut = CHUNK;
}

void startNylon(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 0); }
void startSteel(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 1); }
void startElectric(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 2); }
void startBass(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 3); }
void startPicked(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 4); }
void startUpright(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 5); }
void startHarp(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 6); }
void startUkulele(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 7); }
void startBanjo(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 8); }
void startSitar(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 9); }
void startMandolin(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 10); }
void startOud(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 11); }
void startKoto(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 12); }
void startDulcimer(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 13); }
void startMuted(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 14); }
void startHarmonics(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 15); }
void startFretless(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 16); }
void startSlap(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 17); }
void startPop(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 18); }
void startShamisen(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 19); }
void startPipa(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 20); }
void startBiwa(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 21); }
void startGuqin(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 22); }
void startGuzheng(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 23); }
void startQanun(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 24); }
void startBouzouki(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 25); }
void startTres(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 26); }
void startCavaquinho(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 27); }
void startCharango(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 28); }
void startSaz(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 29); }
void startTheorbo(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 30); }
void startCello(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 31); }
void startResonator(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 32); }
void startPedalSteel(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 33); }
void startTumbi(kind::Mem m, const kind::Ctl& c) { startNote(m, c, 34); }
// a control block: the key, and the pitch bend (every mode turned faster or slower, its loss kept)
void block(kind::Mem m, const kind::Ctl& c) {
    Note& n = noteOf(m);
    if (m.st) kind::state<strings::Modal>(m).prepare(c);
    if (n.held && !c.held && c.player>0 && n.fretted && n.fret>0) {
        setScrape(n,1400);
        scrape(n,.0072f*c.handling,7);
    }
    n.held = c.held;
    if (!n.held && n.boardGap > 0) {
        settle(n);
        n.boardGap = 0;
    }
    // Land once, even if the next key arrives partway through release.
    // Increase the loss on the struck string only. Keep the resonating
    // box, sympathetic strings and the phase of every mode intact.
    if (!n.stopped && c.nextString && !c.held) {
        n.stopped = true;
        const double hand = std::min(1., 2. * c.player);
        const bool bass = c.wave == 3 || c.wave == 4 || c.wave == 5 || c.wave == 16;
        const double loss = c.wave == 24 ? 9. : c.wave == 11 ? 12. :
            std::max(0., (bass ? 40. : 27.) - profOf(c.wave).relLoss);
        if (loss > 0) {
            n.landAt = 0;
            n.landLen = std::min(n.landLen, int(.016 * n.sr));
            const float extra = float(hand * loss / n.sr);
            const float scale = float(s88m::exp(-extra * n.landDone * n.landDone));
            for (int j = 0; j < n.nStr; ++j) {
                n.dmp[j] += extra;
                n.pr[j] *= scale;
                n.pi[j] *= scale;
            }
        }
    }
    // a slur (Engine.cpp noteOn: a hammer-on, a pull-off or a slide on the string sounding): the key moves under the
    // note. No new pluck: a hammer-on's finger takes a little of the string's energy (1.5 dB), a pull-off's plucks it
    // as it leaves (none lost). The string's modes are retuned below as a bend is
    if (c.note != n.key) {
        settle(n);
        const bool up = c.note > n.key;
        const double semis0 = 12 * s88m::log2(std::max(c.hz / n.hz0, 1e-6));
        const bool slides = std::fabs(semis0 - (c.note - n.key0)) > 0.5; // (the pitch is on its way: a slide. There already: a hammer or a pull)
        if (!slides) {
            // What the string held does not carry over cleanly: the new length takes each partial by its own share (the
            // highs least: the finger is soft), and at its own phase. A hammer's finger lands on the fret: a tap, the
            // string and the box kicked. A pull-off's plucks the string sideways as it leaves: a small pluck, and its noise.
            // (A slide is the same string all the way: nothing of it jumps)
            for (int j = 0; j < n.nStr; ++j) {
                const double fj = s88m::atan2(double(n.pi[j]), double(n.pr[j])) * n.sr / (2 * PI);
                const float g = (up ? 0.84f : 0.95f) * (0.75f + 0.25f * std::fabs(dice(n))) / float(std::sqrt(std::sqrt(1 + (fj / 3000) * (fj / 3000))));
                const float ph = 0.6f * dice(n), cs = float(s88m::cos(ph)), sn = float(s88m::sin(ph)), zr = n.zr[j], zi = n.zi[j];
                n.zr[j] = g * (zr * cs - zi * sn); n.zi[j] = g * (zr * sn + zi * cs);
            }
            setScrape(n, up ? 1500 : 2200);
            if (up) { kick(n, 0.10f, 0.30f); scrape(n, 0.08f, 6); }
            else { kick(n, 0.22f, 0.10f); scrape(n, 0.06f, 8); }
        }
        n.fret += c.note - n.key; // (the hand's place: Engine.cpp finds the string's next slur by it)
        n.key = c.note;
        if (slides && n.boardGap > 0 && n.fret > 0)
            n.contactLeft = int(fingerTime * n.sr);
        if (!n.sliding) n.to = n.bend;
        n.sliding = true;
        if (n.pedK > 0) footMoves(n);
    }
    double r = c.hz / n.hz0;
    // a slide on a fretted string sounds each fret it passes: the pitch in semitone steps toward the key (the steps
    // aligned on it, so the song's tuning and a bend are kept) until it arrives; under a bar or on bare wood, smooth, and the
    // hand has a weight (the glide's own shape, SlideHand.h: here only what rounds off a step, 4 ms)
    n.rubTo = n.windGTo = 0;
    if (n.sliding) {
        const double lag = 1 - s88m::exp(-std::max(c.n, 1) / (.004 * n.sr)), was = n.to;
        n.to = n.fretted ? r : n.to + (r - n.to) * lag;
        // (what a wheel or a finger bends is on top of the frets: it is the hand's own way that goes in steps. Counted together, a
        // quarter tone held through a slide was rounded off to a fret, and the slide never came to its end)
        const double semis = c.way < kind::Ctl::NOT_TOLD ? c.way : 12 * s88m::log2(std::max(n.to, 1e-6)) - (n.key - n.key0);
        const double left_ = n.fretted ? semis : 12 * s88m::log2(std::max(r, 1e-6)) - (n.key - n.key0);
        // (it is there when the glide is and the hand has caught up with it; a vibrato on top of the glide does not keep it going)
        if (std::fabs(left_) < (n.fretted ? 0.03 : 0.5) && std::fabs(12 * s88m::log2(std::max(r / n.to, 1e-6))) < 0.03) n.sliding = false;
        else {
            r = n.fretted ? r * s88m::pow(2.0, (std::round(semis) - semis) / 12) : n.to;
            // the finger rubs along the string as it goes, as loud and as bright as it is fast (m/s), and takes some of the ring
            const double dt = std::max(c.n, 1) / n.sr, speed = std::min(std::fabs(n.to - was) / (n.to * n.to) * n.len0 / dt, 4.0);
            const float left = std::sqrt(std::min(swingOf(n) / n.swing0, 1.f));
            if (n.scr < .005f && !(n.wind > 0)) setScrape(n, 700 + 500 * std::min(speed, 2.0));
            n.rubTo = n.rubs * float(std::min(speed, 1.5)) * left;
            if (speed > .02) for (int j = 0; j < n.nStr; ++j) {
                const float g = float(1 - std::min(.1, dt * n.drags * std::sqrt(n.turn[j] * n.sr / (2 * PI) / 1000)));
                n.zr[j] *= g; n.zi[j] *= g;
            }
        }
    }
    r = std::clamp(r, 0.25, 4.0);
    if (n.wind > 0) { // the thumb over the windings, silent when it stops
        const double dt = std::max(c.n, 1) / n.sr, speed = std::min(std::fabs(r - n.windWas) / (r * r) * n.len0 / dt, 3.0);
        n.windWas = r;
        n.restAt += (r - n.restAt) * (1 - s88m::exp(-dt / .25));
        const float x = std::clamp((float(12 * std::fabs(s88m::log2(r / n.restAt))) - .45f) / 1.1f, 0.f, 1.f), long_ = x * x * (3 - 2 * x);
        const float on = WOUND[std::clamp(n.string, 0, 5)] * long_ * std::sqrt(float(std::min(speed, 1.2))) * std::sqrt(std::min(swingOf(n) / n.swing0, 1.f));
        n.rubTo = RUB_LOUD * on;
        if (on > 0 && n.scr < .005f) setScrape(n, 420);
        n.windTo = float(speed * n.wind / n.sr);
        n.windGTo = TURNS_LOUD * on / float(1 + s88m::pow(speed * n.wind / 1100, 2.)); // (a quick thumb blurs them)
    }
    // (under four tenths of a cent it can wait for the next: a hand that rocks moves the string a hundredth of a semitone a block.
    // Once the hand is still there is no next, and the string is put where the hand is)
    const bool still = r == n.asked; n.asked = r;
    if (!(std::fabs(r - n.bend) > (n.fretted || still ? 1e-7 : 2.3e-4) * r)) return;
    // a fret passed in a slide: the string lands on it (a little lost, a little kicked: each fret is heard)
    if (n.sliding && n.fretted && std::fabs(r / n.bend - 1) > 0.02) {
        for (int j = 0; j < n.nStr; ++j) { const float g = 0.96f - 0.05f * std::fabs(dice(n)); n.zr[j] *= g; n.zi[j] *= g; }
        kick(n, 0.03f, 0.06f);
    }
    // (only the string moves: the other strings and the box stay where they are)
    const double step = r / n.bend - 1;
    // Each turn is rounded, and a slide is hundreds of them: how long a mode rings drifted, 5 dB in a second at 96 kHz. So what
    // each loses a sample is put by before the first turn, and every turn is brought back to it
    // (the string's own loss is what is kept. A finger that has landed since takes its share on top: left out, a string let go
    // half way through a slide was given its ring back and sang on through the rest)
    const bool rings = n.pickup || (n.nHit == 0 && n.nStr <= NHIT * MAXN);
    const double landed = double(n.landDone) * n.landDone;
    if (rings && !n.ringsKept) {
        for (int j = 0; j < n.nStr; ++j) n.ringOf(j) = float(1 - std::sqrt(double(n.pr[j]) * n.pr[j] + double(n.pi[j]) * n.pi[j]) * s88m::exp(n.dmp[j] * landed));
        n.ringsKept = true;
    }
    for (int j = 0; j < n.nStr; ++j) {
        const double pr = n.pr[j], pi = n.pi[j];
        if (n.turn[j] * (1 + step) > .9 * PI) {
            n.zr[j] = n.zi[j] = 0;
            const int points = n.boardGap > 0 ? 1 : n.nHit;
            if (j < n.nFast) for (int p = 0; p < points; ++p) {
                const float s = n.shape[p][j];
                n.took[p] = std::max(0.f, n.took[p] - s * s);
                n.shape[p][j] = 0;
            }
            continue;
        }
        double x, y;
        if (std::fabs(step) < .004) { // (under 7 cents: turned by as much with no sine to work out)
            const double t = double(n.turn[j]) * (1 + double(n.gl)) * step;
            x = pr - t * pi - .5 * t * t * pr; y = pi + t * pr - .5 * t * t * pi;
        } else {
            const double a = s88m::atan2(pi, pr) * (1 + step), size = std::sqrt(pr * pr + pi * pi);
            x = size * s88m::cos(a); y = size * s88m::sin(a);
        }
        if (rings) {
            const double size = (1 - double(n.ringOf(j))) * (landed > 0 ? s88m::exp(-double(n.dmp[j]) * landed) : 1.), is = x * x + y * y;
            const double g = is > 0 ? 1 + .5 * (size * size / is - 1) : 1; x *= g; y *= g;
        }
        n.pr[j] = float(x); n.pi[j] = float(y);
        n.turn[j] *= float(1 + step);
    }
    n.bend = r;
}
// What the body gives back to the string (kind::bridgeReturn), by what each mode loses at the bridge. The loss of the
// finger that stops the note is not the bridge's: counted, the body pushed a damped string harder than a ringing one,
// a step every CHUNK, heard as a hiss at the note off
void bridgeReturn(Note& n, float reaction) {
    const float g = 2 * n.landDone * n.landDone;
    for (int j = 0; j < n.nM && j < 6; ++j) {
        const float loss = 1.f - (n.pr[j] * n.pr[j] + n.pi[j] * n.pi[j]) - g * n.dmp[j];
        if (loss > 0 && loss < .1f) n.zr[j] += reaction * loss / (float(j + 1) * (n.nHit > 0 ? std::max(loudness(n, j), 1e-3f) : 1.f));
    }
}
float tick(kind::Mem m, float) {
    Note& n = noteOf(m);
    if (n.phase == 2) return 0;
    if (m.reaction != 0 && n.phase == 1) bridgeReturn(n, m.reaction);
    if (n.at >= n.nOut) {
        if (m.st && n.phase == 1)
            kind::state<strings::Modal>(m).drive(n,std::min(n.nStr,n.nM),CHUNK);
        render(n,static_cast<strings::Modal*>(m.st));
    }
    if(m.incident && m.st){
        *m.incident=kind::state<strings::Modal>(m).bridgeDrive[n.at];
        if(n.phase==1)bridgeReturn(n,m.returning*.35f);
    }
    return n.out[n.at++];
}
bool done(kind::Mem m) { return noteOf(m).phase == 2; }

} // namespace

// A string plucked while it still sounds (Engine.cpp noteOn): the new pluck is laid on what the string, the other
// strings and the box are doing. `was` is the old note as it stood, `live` the old note itself (null if its voice was
// taken): what moves into the new note is taken out of it, and the rest of it dies under the finger as before. The
// other strings' and the box's modes move whole (nothing touched them); the string's own partials at the same pitch
// keep a share (the finger rests on the string a moment before it lets go: the highs go), at their own phase, so no
// two plucks of a ringing string are the same. Partials the new length has no place for stay behind and die
void inherit(float* mem, float* was, float* live) {
    Note& n = *reinterpret_cast<Note*>(mem);
    Note& o = *reinterpret_cast<Note*>(was);
    Note* l = reinterpret_cast<Note*>(live);
    if (o.phase != 1 || n.phase != 1 || o.sr != n.sr || o.nM <= 0 || o.nM > MAXM) return;
    settle(o); if (l) settle(*l);
    part(o); if (l) part(*l); // (the finger takes the struck string's part, not what the others picked up)
    float ang[MAXM], heard = 1e-20f; // (the loudest a partial's swing is heard, squared)
    if (n.nHit > 0) for (int j = 0; j < n.nStr; ++j) {
        const float wr = n.fed[j], wi = n.imagWeight(j);
        heard = std::max(heard, wr * wr + wi * wi);
    }
    // Split each octave into 32 bins by the top five mantissa bits.
    // Even the narrowest bin spans 1/64 of its upper frequency, so a
    // match within 1.2% is here or one bin away. Octaves eight apart
    // share bins. The exact distance below still decides every match.
    int head[2][256] = {}, next[MAXM];
    const auto bin = [](float a) {
        uint32_t bits;
        std::memcpy(&bits, &a, sizeof bits);
        return int(bits >> 18) & 255;
    };
    const auto index = [&](int j, float a) {
        ang[j] = a;
        int& first = head[j < n.nStr][bin(a)];
        next[j] = first;
        first = j + 1;
    };
    for (int j = 0; j < n.nM; ++j)
        index(j, float(s88m::atan2(double(n.pi[j]), double(n.pr[j]))));
    for (int j = 0; j < o.nM; ++j) {
        if (o.zr[j] == 0 && o.zi[j] == 0) continue;
        const float a = float(s88m::atan2(double(o.pi[j]), double(o.pr[j])));
        if (!(a > 0)) continue;
        const bool str = j < o.nStr;
        int best = -1; float bd = 0.012f * a; // (within about 20 cents)
        for (int i = -1; i <= 1; ++i) {
            for (int k = head[str][(bin(a) + i) & 255] - 1; k >= 0; k = next[k] - 1) {
                const float d = std::fabs(ang[k] - a);
                // On a tie keep the first mode in the original order.
                if (ang[k] > 0 && (d < bd || (d == bd && k < best))) {
                    bd = d;
                    best = k;
                }
            }
        }
        float keep = 1;
        if (str) { const double f = a * n.sr / (2 * PI); keep = float(0.7 / std::sqrt(1 + (f / 1500) * (f / 1500))); }
        if (best < 0) {
            if (str || n.nM >= MAXM) continue;
            best = n.nM++; // (a mode of the box or of another string the new note has none for: it rings on here)
            n.zr[best] = n.zi[best] = 0; n.pr[best] = o.pr[j]; n.pi[best] = o.pi[j]; n.dmp[best] = o.dmp[j]; n.turn[best] = o.turn[j]; n.fed[best] = n.top[best] = 0; n.part[best] = 0;
            index(best, a);
        }
        float gr = keep * o.zr[j], gi = keep * o.zi[j];
        if (n.nHit > 0 && best < n.nStr) { // (the new pluck's modes are its swing: the old one's sound is turned back into that)
            const float wr = n.fed[best], wi = n.imagWeight(best);
            const float d = std::max(wr * wr + wi * wi, 0.01f * heard);
            const float r = (gr * wr + gi * wi) / d;
            gi = (gi * wr - gr * wi) / d; gr = r;
        }
        n.zr[best] += gr; n.zi[best] += gi;
        if (l) { l->zr[j] -= keep * o.zr[j]; l->zi[j] -= keep * o.zi[j]; }
    }
    pad(n);
    float l0 = 0; for (int j = 0; j < n.nM; ++j) l0 += (std::fabs(n.zr[j]) + std::fabs(n.zi[j])) * loudness(n, j);
    n.level0 = std::max(n.level0, l0);
}

// (for the tests and the fit: where the last note was played)
float footAsked(const float* mem) { const Note& n = *reinterpret_cast<const Note*>(mem); return n.pedMost > 0 ? n.pedTo / n.pedMost : 0; }
void lastPlace(const float* mem, int& string, int& fret) { const Note& n = *reinterpret_cast<const Note*>(mem); string = n.string; fret = n.fret; }

} // namespace guitar

namespace kind {
const Model GUITAR_NYLON { "NYLON", guitar::startNylon, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_STEEL { "STEEL", guitar::startSteel, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_ELECTRIC { "ELECTRIC", guitar::startElectric, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_BASS { "BASS", guitar::startBass, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_PICKED { "PICKED BASS", guitar::startPicked, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_UPRIGHT { "UPRIGHT", guitar::startUpright, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_HARP { "HARP", guitar::startHarp, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_UKULELE { "UKULELE", guitar::startUkulele, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_BANJO { "BANJO", guitar::startBanjo, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_SITAR { "SITAR", guitar::startSitar, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_MANDOLIN { "MANDOLIN", guitar::startMandolin, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_OUD { "OUD", guitar::startOud, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_KOTO { "KOTO", guitar::startKoto, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_DULCIMER { "DULCIMER", guitar::startDulcimer, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_MUTED { "MUTED", guitar::startMuted, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_HARMONICS { "HARMONICS", guitar::startHarmonics, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_FRETLESS { "FRETLESS", guitar::startFretless, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_SLAP { "SLAP", guitar::startSlap, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_POP { "POP", guitar::startPop, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_SHAMISEN { "SHAMISEN", guitar::startShamisen, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_PIPA { "PIPA", guitar::startPipa, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_BIWA { "BIWA", guitar::startBiwa, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_GUQIN { "GUQIN", guitar::startGuqin, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_GUZHENG { "GUZHENG", guitar::startGuzheng, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_QANUN { "QANUN", guitar::startQanun, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_BOUZOUKI { "BOUZOUKI", guitar::startBouzouki, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_TRES { "TRES", guitar::startTres, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_CAVAQUINHO { "CAVAQUINHO", guitar::startCavaquinho, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_CHARANGO { "CHARANGO", guitar::startCharango, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_SAZ { "SAZ", guitar::startSaz, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_THEORBO { "THEORBO", guitar::startTheorbo, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_CELLO { "CELLO", guitar::startCello, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_RESONATOR { "RESONATOR", guitar::startResonator, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_PEDAL_STEEL { "PEDAL STEEL", guitar::startPedalSteel, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_TUMBI { "TUMBI", guitar::startTumbi, guitar::block, guitar::tick, false, guitar::done };
} // namespace kind
} // namespace s88
