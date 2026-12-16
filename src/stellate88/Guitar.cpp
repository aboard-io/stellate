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
#include "Guitar.h"
#include "Kinds.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>

namespace s88 {
namespace guitar {
namespace {
#include "GuitarTables.h"
} // namespace

double gridHz(int i) { return GRID_HZ0 * s88m::pow(2.0, i / 6.0); }

#ifdef GUITAR_FIT
namespace fit {
const Prof* over[6] = { nullptr, nullptr, nullptr, nullptr, nullptr, nullptr };
const Prof& literature(int m) { return LITERATURE_PROF[std::clamp(m, 0, 5)]; }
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

double ratioOf(const Prof& p, int key, int n, double neck) {
    const double B = stiffness(p, placeOf(p, key, neck));
    return n * std::sqrt((1 + B * n * n) / (1 + B));
}

namespace {

constexpr int MAXN = 128;  // partials at most
constexpr int NSYM = 24;   // the other strings' modes at most
constexpr int MAXM = 2 * MAXN + NBODYM + NSYM + 2; // (a multiple of 8)
static_assert(MAXM % 8 == 0, "the modes in lanes of eight");
constexpr int CHUNK = 16;

struct Note {
    // the modes: z = z p a sample, the output the sum of the real parts (lanes of eight, zeros padding); dmp the
    // finger's loss on each at note off (1/sample, at the full landing)
    float zr[MAXM], zi[MAXM], pr[MAXM], pi[MAXM], dmp[MAXM];
    float out[CHUNK];
    int at, nOut;
    int nM;                     // modes sounding
    int phase;                  // 1 sounding, 2 done
    double sr, hz0, bend;
    bool held;
    int releaseAt;              // samples since note off (-1 held)
    int landAt, landLen;        // when the finger starts to land and how long it takes, samples
    float landDone;             // how much of the landing is applied, 0..1
    int prune;                  // samples to the next look for quiet modes
    float level0;               // the modes' summed size at the start
    float ramp, rampStep;       // (unused since the hold below: kept at 1)
    bool box; float xA1[NBOX], xA2[NBOX], xS1[NBOX], xS2[NBOX]; // the body's lateness: all-pass resonances in a chain
    float hold, holdMul;        // the string's pull on the bridge while the finger held it: the sound is the change from it
    float dcX, dcY, dcA;        // a 10 Hz DC block (the radiation passes no DC; the first samples' sum may hold some)
    float pickY1, pickY2, pickB0, pickA1, pickA2; // (an electric: the coil's resonance as a two-pole low-pass)
    bool pickup;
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
}

void startNote(kind::Mem m, const kind::Ctl& c, int model) {
    Note& n = noteOf(m);
    std::memset(&n, 0, sizeof n);
    const Prof& P = profOf(model);
    const Op& op = *c.op;
    n.sr = c.sr; n.hz0 = c.hz; n.bend = 1; n.held = true; n.releaseAt = -1; n.phase = 1;
    Rng rng { (c.seed ? c.seed : 1u) * 2654435761u | 1u };
    for (int i = 0; i < 3; ++i) rng.uni();
    // the player's settings (each 0..1, 0.5 as the recordings were played)
    const double pick = c.pos, place = c.posY, neck = c.posZ;
    const double decay = std::clamp(op.damp / 100.0, 0.0, 1.0), snapK = std::clamp(op.snap / 100.0, 0.0, 1.0);
    // BODY (an acoustic): how much the body rings and takes; PICKUP (an electric): where the pickup sits, a third to three
    // times the fitted distance from the bridge
    const bool electric = P.pickupM > 0;
    const double body = electric ? 0.5 : snapK;
    const double pickM = electric ? P.pickupM * s88m::pow(8.0, snapK - 0.5) : 0;
    const double symKnob = std::clamp(op.cons / 100.0, 0.0, 1.0) * (1 - std::clamp((0.5 - std::clamp(op.damp / 100.0, 0.0, 1.0)) / 0.5, 0.0, 1.0)); // (the palm mutes the other strings too)
    // the place: string and fret, the string's length there
    const Place pl = placeOf(P, c.note, neck);
    n.string = pl.string; n.fret = pl.fret;
    n.key0 = n.key = c.note; n.fretted = model != 5; n.sliding = false; // (5: UPRIGHT, no frets)
    const int s = pl.string;
    const double L = P.scale * s88m::pow(2.0, -pl.fret / 12.0);
    const double B = stiffness(P, pl);
    // the velocity's dynamic: 33 pp, 80 mf, 112 ff (the recordings' as a player's velocities: docs/GUITAR.md 4), in
    // between straight, beyond carried on
    const double v = std::clamp(double(c.vel), 0.0, 1.0) * 127, u = v < 80 ? (v - 33) / 47 : 1 + (v - 80) / 32;
    const auto dyn = [&](const double (&a)[3]) { return u < 1 ? a[0] + (a[1] - a[0]) * u : a[1] + (a[2] - a[1]) * (u - 1); };
    const double levDb = dyn(P.lev) + P.gain[s] + 0.4 * rng.bi();
    const double lfc = dyn({ s88m::log(P.fc[0]), s88m::log(P.fc[1]), s88m::log(P.fc[2]) });
    const double fc = std::clamp(s88m::exp(lfc) * s88m::pow(4.0, (pick - 0.5) * 2) * (1 + 0.06 * rng.bi()), 150.0, 20000.0);
    // the pluck's place: the same distance from the bridge whatever the fret, so the comb moves up the neck
    const double beta = std::clamp(P.pluckM * s88m::pow(2.0, (place - 0.5) * 2.4) * (1 + 0.04 * rng.bi()) / L, 0.015, 0.5);
    // DECAY: over its middle every loss times up to 4 smaller (rings longer); under it the palm on the strings by the
    // bridge: every loss up to twice, and a loss of its own rising with frequency, palm^2 (3 + 0.02 f) a second (the
    // highs gone in a few ms, the fundamental in about a second: palm muting), and the other strings muted with it
    const double palm = std::max(0.0, (0.5 - decay) / 0.5);
    const double lossScale = decay >= 0.5 ? s88m::pow(2.0, (0.5 - decay) * 4) : s88m::pow(2.0, palm);
    const auto palmLoss = [&](double f) { return palm * palm * (3 + 0.02 * f); };
    const double amp = s88m::pow(10.0, levDb / 20);
    const double polSign = rng.uni() < 0.5 ? -1 : 1, polC = P.polCents * (0.7 + 0.6 * rng.uni()) * polSign;
    const double rJit = 2.5 * rng.bi(); // (the angle the string leaves the finger at: the slow polarisation's share)
    const double f1 = c.hz;
    // the bridge takes T Re Y / L a second of a string's energy: its tension's share (w) and more the shorter it is fretted
    const double fretW = s88m::pow(2.0, std::clamp(pl.fret, -12, 36) / 12.0);
    const double fMax = std::min(0.44 * c.sr, 18000.0);
    // the finger at note off: its loss rises as sqrt f from relLoss at 100 Hz
    const auto finger = [&](double f) { return P.relLoss * std::sqrt(std::max(f, 50.0) / 100); };
    const auto sigmaStr = [&](int st, double f) { return P.la[st] + P.lb[st] * f + P.lc[st] * f * f; };
    // the string's partials: amplitude and decays
    double ampN[MAXN], fN[MAXN], sigV[MAXN];
    int np = 0;
    double peak = 0;
    for (int k = 1; k <= MAXN; ++k) {
        const double f = f1 * k * std::sqrt((1 + B * k * k) / (1 + B));
        if (f > fMax) break;
        const double sn = s88m::sin(PI * k * beta);
        const double comb = (sn < 0 ? -1 : 1) * std::max(std::fabs(sn), 0.02); // (a finger is not a point: no comb notch is bottomless)
        double a = amp * comb / k / std::sqrt(1 + (f / fc) * (f / fc)) * s88m::pow(10.0, grid(P.H, f) / 20);
        if (electric) a *= s88m::sin(PI * k * std::clamp(pickM / L, 0.0, 1.0)) * 2.5 * std::sqrt(P.pickupM / pickM); // (the level kept about even)
        const double gB = grid(P.G, f) * P.w[s] * fretW * (0.5 + body);
        const double sv = (sigmaStr(s, f) + gB) * lossScale + palmLoss(f), sh = (sigmaStr(s, f) + P.hG * gB) * lossScale + palmLoss(f);
        // the two polarisations share the pluck: the slow one R dB under the fast, the two together a at the start
        const double rr = s88m::pow(10.0, (grid(P.R, f) + rJit) / 20), af = a / (1 + rr), ah = a * rr / (1 + rr);
        ampN[np] = af; fN[np] = f; sigV[np] = sv; ++np;
        peak = std::max(peak, std::fabs(a));
        // the fast polarisation in cosine phase (the string let go from rest), the slow one tuned polC away
        addMode(n, af, 0, sv, f, finger(f));
        addMode(n, ah, 0, sh, f * s88m::pow(2.0, polC / 1200), finger(f));
    }
    // the other open strings in sympathy: each partial of theirs near one of the note's, driven through the bridge.
    // x(t) = a k (e^(s_n t) - e^(s_o t)) / (s_n - s_o): a mode of theirs rising from nothing (its share goes to the
    // struck mode too, so the sum starts as the pluck did)
    if (symKnob > 0 && P.symp > 0) {
        struct Cand { double mag, ar, ai, sig, f; int to; double br, bi; };
        Cand best[NSYM]; int nb = 0;
        const double tune = c.hz / (440 * s88m::pow(2.0, (c.note - 69) / 12.0)); // (the song's tuning and the bend at the start)
        for (int o = 0; o < P.strings; ++o) {
            if (o == s) continue; // (the struck string is fretted: its open modes are not there)
            const double fo = 440 * s88m::pow(2.0, (P.open[o] - 69) / 12.0) * tune, Bo = P.B0[o];
            for (int mo = 1; mo <= 24; ++mo) {
                const double f = fo * mo * std::sqrt((1 + Bo * mo * mo) / (1 + Bo));
                if (f > 4000 || f > fMax) break;
                const double so = sigmaStr(o, f) * lossScale + grid(P.G, f) * P.w[o] * (0.5 + body) * lossScale;
                for (int k = 0; k < np && k < 32; ++k) {
                    const double df = fN[k] - f;
                    if (std::fabs(df) > 6 + 0.01 * f) continue;
                    // s_n - s_o, with the losses: the coupling over it
                    const double dr = -(sigV[k] - so), di = 2 * PI * df;
                    const double d2 = std::max(dr * dr + di * di, 0.25);
                    const double kap = 0.12 * P.symp * symKnob * 2 * grid(P.G, f) * std::sqrt(P.w[s] * fretW * P.w[o]);
                    // a k / (s_n - s_o) = a k conj(d) / |d|^2
                    const double cr = ampN[k] * kap * dr / d2, ci = -ampN[k] * kap * di / d2;
                    const double mag = std::sqrt(cr * cr + ci * ci) * s88m::pow(10.0, (grid(P.H, f) - grid(P.H, fN[k])) / 20);
                    if (mag < 1e-6 * peak) continue;
                    Cand cd { mag, cr, ci, so, f, 2 * k, 0, 0 };
                    if (nb < NSYM) best[nb++] = cd;
                    else { int w = 0; for (int i = 1; i < nb; ++i) if (best[i].mag < best[w].mag) w = i; if (best[w].mag < mag) best[w] = cd; }
                }
            }
        }
        for (int i = 0; i < nb; ++i) {
            const Cand& cd = best[i];
            const double h = s88m::pow(10.0, (grid(P.H, cd.f) - grid(P.H, fN[cd.to / 2])) / 20);
            // the struck mode takes + a k / d, the open string's - a k / d (through the body at its own frequency)
            n.zr[cd.to] += float(cd.ar); n.zi[cd.to] += float(cd.ai);
            addMode(n, -cd.ar * h, -cd.ai * h, cd.sig, cd.f, finger(cd.f) * 0.5);
        }
    }
    // the body's low modes, struck: each rises from nothing (sine phase), at its level against the note's
    if (P.pickupM <= 0)
        for (int b = 0; b < P.nBody; ++b) {
            const double a = amp * s88m::pow(10.0, P.bDb[b] / 20) * 2 * body * (1 + 0.15 * rng.bi()) * std::sqrt(fc / P.fc[1]);
            addMode(n, 0, -a, PI * P.bHz[b] / P.bQ[b], P.bHz[b] * (1 + 0.01 * rng.bi()), 0);
        }
    // lanes of eight
    while (n.nM % 8) { const int j = n.nM++; n.zr[j] = n.zi[j] = n.pr[j] = n.pi[j] = n.dmp[j] = 0; }
    float l0 = 0; for (int j = 0; j < n.nM; ++j) l0 += std::fabs(n.zr[j]) + std::fabs(n.zi[j]);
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
    n.box = P.pickupM <= 0;
    if (n.box)
        for (int m = 0; m < NBOX; ++m) {
            const double fm = std::min(180 * s88m::pow(2.0, 0.45 * m), 0.45 * c.sr), r = s88m::exp(-PI * fm / (1.5 * c.sr));
            n.xA1[m] = float(-2 * r * s88m::cos(2 * PI * fm / c.sr)); n.xA2[m] = float(r * r); n.xS1[m] = n.xS2[m] = 0;
        }
    { float y0 = 0; for (int j = 0; j < n.nM; ++j) y0 += n.zr[j];
      n.hold = y0; n.holdMul = float(s88m::exp(-2 * PI * std::clamp(0.5 * f1, 20.0, 80.0) / c.sr)); }
    n.dcA = float(s88m::exp(-2 * PI * 10 / c.sr));
    n.landLen = std::max(1, int(P.relMs * 1e-3 * c.sr));
    n.landAt = int(0.004 * c.sr);
    n.prune = 256;
    // an electric's coil: a two-pole low-pass at pickHz with its Q (the pickup's inductance against the cable's capacitance)
    n.pickup = P.pickupM > 0 && P.pickHz > 0;
    if (n.pickup) {
        const double w = 2 * PI * std::min(P.pickHz, 0.4 * c.sr) / c.sr, r = s88m::exp(-w / (2 * P.pickQ));
        n.pickA1 = float(2 * r * s88m::cos(w)); n.pickA2 = float(-r * r); n.pickB0 = float(1 - 2 * r * s88m::cos(w) + r * r);
    }
    // the pluck's noise: each band's level against the note's, the dynamic's, and PICK's tilt (a nail or a pick is
    // brighter: +-3 dB an octave about 1 kHz at its ends)
    n.burst = false;
    if (P.burstDb[0] > -150 || P.burstDb[NBURST - 1] > -150) {
        const double bd = dyn(P.burstDyn), tilt = (pick - 0.5) * 6;
        n.nz = (c.seed ? c.seed : 1u) * 747796405u | 1u;
        for (int k = 0; k < NBURST; ++k) {
            const double fc = 125 * s88m::pow(2.0, k), w = 2 * PI * std::min(fc, 0.4 * c.sr) / c.sr, al = s88m::sin(w) / (2 * 1.41421356);
            const double a0 = 1 + al;
            n.bB0[k] = float(al / a0); n.bA1[k] = float(2 * s88m::cos(w) / a0); n.bA2[k] = float(-(1 - al) / a0);
            // (white noise of unit variance through it: power pi/2 * bandwidth / Nyquist; scaled so the band holds the
            // power a sine of the band's level would)
            const double frac = (PI / 2) * (fc / 1.41421356) / (c.sr / 2), lvl = P.burstDb[k] + bd + tilt * (k - 3);
            n.bG[k] = fc < 0.45 * c.sr && lvl > -150 ? float(amp * s88m::pow(10.0, lvl / 20) / std::sqrt(2 * frac)) : 0.f;
            n.bS1[k] = n.bS2[k] = 0;
            if (n.bG[k] != 0) n.burst = true;
        }
        n.env1 = n.env2 = 1;
        n.mul1 = float(s88m::exp(-1 / (std::max(0.5, P.burstMs) * 1e-3 * c.sr)));
        n.mul2 = float(s88m::exp(-1 / (0.002 * c.sr))); // (a rise of 2 ms: the finger leaving, not a tick)
        n.envEnd = 1e-4f;
    }
    n.at = n.nOut = 0;
}

void render(Note& n) {
    float* out = n.out;
    const int M = n.nM;
    float acc[CHUNK][8] = {};
    for (int j = 0; j < M; j += 8) {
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
        if (n.box)
            for (int m = 0; m < NBOX; ++m) { // (second-order all-pass, transposed direct form II)
                const float o = n.xA2[m] * y + n.xS1[m];
                n.xS1[m] = kind::snap0(n.xA1[m] * (y - o) + n.xS2[m]); n.xS2[m] = kind::snap0(y - n.xA2[m] * o); y = o;
            }
        if (n.pickup) { const float p = n.pickB0 * y + n.pickA1 * n.pickY1 + n.pickA2 * n.pickY2; n.pickY2 = n.pickY1; n.pickY1 = kind::snap0(p); y = p; }
        const float hp = y - n.dcX + n.dcA * n.dcY; n.dcX = y; n.dcY = kind::snap0(hp);
        out[t] = std::isfinite(hp) ? kind::clip(hp, -4, 4) : 0.f;
        if (std::fabs(out[t]) > 1e-7f) quiet = false;
    }
    // note off: the finger lands over landLen samples from landAt, each mode's loss rising to its own
    if (!n.held) {
        if (n.releaseAt < 0) n.releaseAt = 0;
        n.releaseAt += CHUNK;
        if (n.releaseAt > n.landAt && n.landDone < 1) {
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
    n.prune -= CHUNK;
    if (n.prune <= 0) {
        n.prune = 256;
        const float floor = n.level0 * 1e-5f; // (-100 dB under the start)
        int k = 0;
        for (int j = 0; j < n.nM; ++j) {
            if (std::fabs(n.zr[j]) + std::fabs(n.zi[j]) < floor || !std::isfinite(n.zr[j])) continue;
            n.zr[k] = n.zr[j]; n.zi[k] = n.zi[j]; n.pr[k] = n.pr[j]; n.pi[k] = n.pi[j]; n.dmp[k] = n.dmp[j];
            ++k;
        }
        const int k8 = (k + 7) & ~7;
        for (int j = k; j < std::max(k8, n.nM); ++j) { n.zr[j] = n.zi[j] = n.pr[j] = n.pi[j] = n.dmp[j] = 0; }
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
// a control block: the key, and the pitch bend (every mode turned faster or slower, its loss kept)
void block(kind::Mem m, const kind::Ctl& c) {
    Note& n = noteOf(m);
    n.held = c.held;
    // a slur (Engine.cpp noteOn: a hammer-on, a pull-off or a slide on the string sounding): the key moves under the
    // note. No new pluck: a hammer-on's finger takes a little of the string's energy (1.5 dB), a pull-off's plucks it
    // as it leaves (none lost). The string's modes are retuned below as a bend is
    if (c.note != n.key) {
        const float g = c.note > n.key ? 0.84f : 1.f;
        for (int j = 0; j < n.nM; ++j) { n.zr[j] *= g; n.zi[j] *= g; }
        n.fret += c.note - n.key; // (the hand's place: Engine.cpp finds the string's next slur by it)
        n.key = c.note;
        n.sliding = true;
    }
    double r = c.hz / n.hz0;
    // a slide on a fretted string sounds each fret it passes: the pitch in semitone steps toward the key (the steps
    // aligned on it, so the song's tuning and a bend are kept) until it arrives; on the upright, smooth
    if (n.sliding) {
        const double semis = 12 * s88m::log2(std::max(r, 1e-6)), want = n.key - n.key0;
        if (std::fabs(semis - want) < 0.03) n.sliding = false;
        else if (n.fretted) r = s88m::pow(2.0, (want + std::round(semis - want)) / 12);
    }
    r = std::clamp(r, 0.25, 4.0);
    if (!(std::fabs(r - n.bend) > 1e-7 * r)) return;
    for (int j = 0; j < n.nM; ++j) {
        const double pr = n.pr[j], pi = n.pi[j], a = s88m::atan2(pi, pr) * (r / n.bend), mag = std::sqrt(pr * pr + pi * pi);
        if (std::fabs(a) > 0.9 * PI) { n.zr[j] = n.zi[j] = 0; continue; }
        n.pr[j] = float(mag * s88m::cos(a));
        n.pi[j] = float(mag * s88m::sin(a));
    }
    n.bend = r;
}
float tick(kind::Mem m, float) {
    Note& n = noteOf(m);
    if (n.phase == 2) return 0;
    if (n.at >= n.nOut) render(n);
    return n.out[n.at++];
}
bool done(kind::Mem m) { return noteOf(m).phase == 2; }

} // namespace

// (for the tests and the fit: where the last note was played)
void lastPlace(const float* mem, int& string, int& fret) { const Note& n = *reinterpret_cast<const Note*>(mem); string = n.string; fret = n.fret; }

} // namespace guitar

namespace kind {
const Model GUITAR_NYLON { "NYLON", guitar::startNylon, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_STEEL { "STEEL", guitar::startSteel, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_ELECTRIC { "ELECTRIC", guitar::startElectric, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_BASS { "BASS", guitar::startBass, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_PICKED { "PICKED BASS", guitar::startPicked, guitar::block, guitar::tick, false, guitar::done };
const Model GUITAR_UPRIGHT { "UPRIGHT", guitar::startUpright, guitar::block, guitar::tick, false, guitar::done };
} // namespace kind
} // namespace s88
