// STRUCK (StruckKeys.h, docs/STRUCK.md): the voice. The blow is worked out against the modes themselves, a few steps a
// sample while they touch, so a harder blow is shorter, brighter and lighter in the bass by itself, and a light bar
// throws the mallet back. After it each mode is a turn and a fall.
#include "StruckKeys.h"
#include "ClavHarp.h"
#include "Deeds.h"
#include "Maths.h"
#include "Model.h"
#include "Touch.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace struckkeys {
#include "StruckKeysTables.inc"

namespace {
using kind::Ctl;
using kind::Mem;
constexpr int MAXM = 192, LANES = 8, OS = 4;

// The clavinet's own parts (docs/STRUCK.md, "The clavinet's parts", says which numbers have a source and which are chosen).
// The pickup it was fitted with (EAR) is the one under the strings
namespace clav {
constexpr double OVER_CM = 4;     // the pickup over the strings, from the bridge: measured on one (docs/TABLE-MODELS.md)
constexpr double OVER_MOST = 0.6; // but never nearer to the other than this share of its way, in the treble
constexpr double OVER_GAIN = 1.2; // it sits where the string moves less, so it is set nearer
constexpr double BEHIND_CM = 2.5; // what is free of the string between the anvil and the yarn
constexpr double LETGO = 0.06;    // the tip leaving a string that is fresh, against the hardest touch
constexpr int GLIDE = 240;        // samples from one setting of the switches to another: no click of ours
constexpr float USUAL = 100 / 127.f, GHOST = 0.45f; // the touch it was measured at; under this one the tip does not quite pin the string
enum { UNDER, OVER_ONLY, BOTH, AGAINST };
}

struct Voice {
    // The upright's three allpasses and the harpsichord's case never play
    // together. They share the same fixed operator storage.
    struct Board { float delay[1060]; int length[3], at[3]; };
    struct Case {
        struct Band { float b, a1, a2, y1, y2; } band[8];
        float x1, x2;
        int lift, slip, elapsed;
    };
    struct Skirt { float r[7], j[7]; bool ringing; };
    union { Board board; Case wood; Skirt skirt; };
    float zr[MAXM], zi[MAXM]; // a mode: velocity, and displacement times its pulsation
    float cr[MAXM], ci[MAXM]; // its turn and fall in a sample
    float hr[MAXM], hi[MAXM]; // in a step of the blow
    float phi[MAXM];          // how far the bar yields at the place struck, for its displacement
    float push[MAXM];         // what a newton second there gives it
    float swing[MAXM];        // its displacement at the pickup
    float out[MAXM];          // its share of the sound
    float w[MAXM];            // its pulsation, 1/s (0: a mode that is not there)
    float loss[MAXM];         // its fall, 1/s
    int model, shape, n, count, bends; // (bends: the modes a pan's bending goes round)
    double sr, hz0;
    float y, vy, K, p, mu, dt; // the hammer: place, speed, its spring
    int touching, since;
    // On a repeat the contact first loads the moving surface. The
    // hammer impulse (or pin release) follows this short damped interval.
    int contact;
    float elapsed, absorption, levelBy, riseByContact;
    float force, light;
    struct Noise { float env, fall, amp, b, a1, a2, y1, y2, x1, x2; } knock[2]; // the knock and the thump
    float tr, ti, tcr, tci, tIn, tOut, dry; // the tube on the lowest mode
    float fan, fanStep, fanDepth;
    float mouth, mouthBy; int mouthFor; // how far something else has opened the tube, its way there and for how many samples
    float off, width, reach, flux0;         // the pickup
    float hB0, hB1, hA1, hX, hY;            // its coupling capacitor
    float lB0, lB1, lA1, lA2, l1, l2, l3, l4; // its coil
    float level, relTo, quiet;
    float damp, dampGoal, dampStep;
    float freed; // a pluck let go: the knock's blow, once
    float bent, feed, was, off0, rise, riseBy, firm;
    bool plain; // struck, or heard by a pickup: no turning by the board
    kind::Rng rng;
    bool held, over;
    // the clavinet: each mode at its two pickups, where its share is going, and what the switches, the mute and the tip are at
    float under[MAXM], above[MAXM], outBy[MAXM];
    int pick, tone, glide, stuck; // (stuck: samples the tip still holds the string after the key has gone up)
    float mute, sag, letgo, taps, sharp, fresh, even, thin;
    int again;
    // (sag: the pitch of the whole string over the part that sounds; taps: how much of the knock the rockers let by; sharp: how far a hard
    // touch stretches it; fresh: what it held as it was struck; even: the over pickup's lowest partial against the under one's; thin: what evens the keys
    // out when they are set against each other, since up there both hear nearly the same; again: samples
    // until an old tip lets go a second time)
    bool gone;                    // the tip has let the string go
};
static_assert(sizeof(Voice) <= sizeof(float) * kind::memLen, "a note fits the operator's memory");
Voice& voiceOf(Mem m) { return *reinterpret_cast<Voice*>(m.buf); }

struct At { int i; float f; };
At knot(const Spec& s, double key) {
    const double x = std::clamp((key - s.lo) / std::max(1.f, s.hi - s.lo) * (NK - 1), 0., double(NK - 1));
    const int i = std::min(NK - 2, int(x));
    return { i, float(x - i) };
}
inline float at(const float* l, At a) { return l[a.i] + (l[a.i + 1] - l[a.i]) * a.f; }
inline float atLog(const float* l, At a) { return float(l[a.i] * s88m::pow(double(l[a.i + 1]) / l[a.i], double(a.f))); }
uint32_t mix(uint32_t x) { x ^= x >> 16; x *= 0x7FEB352Du; x ^= x >> 15; x *= 0x846CA68Bu; x ^= x >> 16; return x; }
// (each key its own instrument: the same numbers every time the key is struck)
float scatter(int model, int key, int i) {
    float s = 0;
    for (int k = 0; k < 3; ++k) s += float(mix(uint32_t(model * 7919 + key * 131 + i * 17 + k * 5) * 0x9E3779B9u) >> 8) / float(1 << 24);
    return (s - 1.5f) * 2; // (about one unit rms)
}
float boardDb(const Spec& s, double hz) {
    const double x = std::clamp(2 * s88m::log2(std::max(hz, 1.) / 40), 0., double(NBOARD - 1));
    const int i = std::min(NBOARD - 2, int(x));
    return float(s.board[i] + (s.board[i + 1] - s.board[i]) * (x - i));
}
// (how late the board sends out each frequency: many modes between the bridge and the air, a phase of its own every 60 Hz or so)
float boardTurn(int model, double hz) {
    const double x = hz / 60;
    const int i = int(x);
    const float a = scatter(model, 999, i), b = scatter(model, 999, i + 1);
    return (a + (b - a) * float(x - i)) * 1.6f;
}
double db(double d) { return s88m::pow(10., d / 20); }

// the clavinet's switches as the song has them
int pickOf(const Op& o) { return std::clamp(int(o.cons / 25), 0, 3); }
int toneOf(const Op& o) { return 15 - std::clamp(int(o.sub * 0.16f), 0, 15); } // (the rockers that are down: 1 brilliant, 2 treble, 4 medium, 8 soft)
float muteOf(const Op& o) { // (the slider: from nothing to a string that is gone in a fiftieth of a second)
    const double m = std::clamp(double(o.breath) / 100, 0., 1.);
    return m <= 0 ? 0.f : float(6.9078 / (2.4 * s88m::pow(0.012, m)) * std::min(1., m * 8));
}
// how much of a partial the rockers let by. Four ways side by side into one load, each of them gentle: what a switch adds is less the more
// the others let by already. With all four down it is flat, as it was fitted. The last has a coil and a capacitor that meet at 3 kHz
double rockers(int on, double hz) {
    if (on == 15) return 1;
    const double x = hz / 3000, soft = 1.2 / std::sqrt(1 + hz / 380 * (hz / 380)), mid = hz / 600 - 600 / hz, medium = 0.9 / std::sqrt(1 + 0.5 * mid * mid),
                 treble = 1.3 * hz / std::sqrt(hz * hz + 2600. * 2600), brilliant = 1.3 * x * x / std::sqrt((1 - x * x) * (1 - x * x) + x * x * 0.5) + 0.05 * x;
    const auto by = [](double y) { return y / (1 + y); };
    return by((on & 8 ? soft : 0) + (on & 4 ? medium : 0) + (on & 2 ? treble : 0) + (on & 1 ? brilliant : 0)) / by(soft + medium + treble + brilliant);
}
// what the string holds, by how far it swings
double holds(const Voice& v) {
    double e = 0;
    for (int i = 0; i < v.n; ++i) e += (double(v.zr[i]) * v.zr[i] + double(v.zi[i]) * v.zi[i]) * v.under[i] * v.under[i];
    return e;
}
float heard(const Voice& v, int i) {
    const float u = v.under[i], o = v.above[i];
    const float x = v.pick == clav::UNDER ? u : v.pick == clav::OVER_ONLY ? o : v.pick == clav::BOTH ? (u + o) * 0.8f : (u * v.even - o) * v.thin; // (set against each other they are balanced, so that the bottom, which both hear, is gone)
    return v.tone == 15 ? x : float(x * rockers(v.tone, v.w[i] / (2 * PI)));
}

void turn(Voice& v, double bend) {
    bend *= v.sag * v.sharp;
    for (int i = 0; i < v.count; ++i) {
        const double w = std::min(double(v.w[i]) * bend, 0.47 * 2 * PI * v.sr);
        const double r = s88m::exp(-double(v.loss[i] + v.damp * (1 + 0.15f * v.w[i] * 1.6e-4f) + (v.mute > 0 ? v.mute * std::min(3.f, 0.7f + v.w[i] * 1.1e-4f) : 0.f)) / v.sr);
        v.cr[i] = float(r * s88m::cos(w / v.sr));
        v.ci[i] = float(r * s88m::sin(w / v.sr));
    }
    if (v.tOut != 0) {
        const double w = double(v.tIn) * bend, r = s88m::exp(-double(v.dry + v.damp) / v.sr);
        v.tcr = float(r * s88m::cos(w / v.sr));
        v.tci = float(r * s88m::sin(w / v.sr));
    }
}

void add(Voice& v, double hz, double t60, double gain, double reach) {
    if (v.n >= MAXM || hz > 0.45 * v.sr || hz > 19000 || hz < 12 || t60 < 0.002) return;
    const int i = v.n++;
    v.w[i] = float(2 * PI * hz);
    v.loss[i] = float(6.9078 / t60);
    v.phi[i] = float(v.light * reach / v.w[i]);
    v.push[i] = float(reach);
    v.out[i] = float(v.shape == BAR ? gain * v.sr / v.w[i] : gain); // (a bar is heard by its acceleration: tick takes the difference)
    if (v.shape == STRING) {
        const double turned = v.plain ? 0 : std::min(1., hz / 250) * boardTurn(v.model, hz);
        v.out[i] = float(gain * s88m::cos(turned));
        v.swing[i] = float(gain * s88m::sin(turned));
    } else v.swing[i] = float(gain * 6283.185 / v.w[i]);
}

void start(Mem m, const Ctl& c, int model) {
    Voice& v = voiceOf(m);
    const Spec& s = specOf(model);
    const Op& o = *c.op;
    v.model = model;
    if (model == UPRIGHT) {
        constexpr double ms[] = {.9, 1.7, 2.9};
        for (int i=0; i<3; ++i)
            v.board.length[i] = std::max(1, int(ms[i] * .001 * std::min(c.sr, 192000.) + .5));
    }
    if (model == HARPSICHORD) {
        auto& wood = v.wood;
        wood.lift = std::max(1, int(.0035 * c.sr));
        wood.slip = std::max(1, int(.014 * c.sr));
        constexpr double hz[] = {115,185,260,340,480,670,920,1340};
        for (int i=0; i<8; ++i) {
            auto& b = wood.band[i];
            const double w = 2 * PI * hz[i] / c.sr, q = 12 + 10. * i / 7;
            const double a = s88m::sin(w) / (2 * q);
            b.b = float(a / (1 + a));
            b.a1 = float(2 * s88m::cos(w) / (1 + a));
            b.a2 = float((a - 1) / (1 + a));
        }
    }
    v.shape = int(s.shape);
    v.sr = c.sr;
    v.hz0 = c.hz;
    v.rng.s = mix(c.seed * 2654435761u + 77) | 1;
    v.held = c.held;
    const double key = 69 + 12 * s88m::log2(std::max(c.hz, 8.) / 440);
    const int nk = int(key + 0.5);
    const At a = knot(s, key);
    const auto L = [&](Line l) { return at(s.line[l], a); };
    // the knobs: each at its middle is the instrument as measured
    const float hard = c.pos * 2 - 1, place = c.posY * 2 - 1, zed = c.posZ * 2 - 1;
    const float ring = std::clamp(float(o.damp) / 50 - 1, -1.f, 1.f), noise = std::clamp(float(o.snap) / 50, 0.f, 2.f);
    const double f0 = c.hz * s88m::pow(2., L(TUNE) / 1200);
    const double longer = s88m::pow(4., double(ring));
    // A key keeps its own colour. The player's stroke below changes each time.
    const bool varied = model == TINES || (model >= CLAVINET && model <= UPRIGHT && model != CHIMES);
    const float vary = varied ? std::max(.35f, L(VARY)) : L(VARY);
    v.plain = L(PLUCK) < 0.5f || L(EAR) > 0;
    // the blow
    const float touch = std::clamp(c.vel, 0.02f, 1.f);
    const double lo = std::max(1e-3f, L(VLO));
    // Keep the middle blow at its measured speed. Short strings and tines
    // still respond to a hammer. A jack or pin releases at a fixed height.
    double speed = s88m::pow(lo, double(1 - touch));
    const double upper = std::clamp((key - 68) / 16, 0., 1.);
    if (model == TINES || model == STAGE_GRAND)
        speed *= s88m::pow(.47, upper * (.7 - touch));
    if (model == HARPSICHORD || model == MUSIC_BOX)
        speed *= s88m::pow(.78 / lo, .62 - touch);
    // Limit the travel of the clavinet tip and the hard disk mallet
    // above the measured middle touch. Keep the slope continuous there.
    if ((model == CROTALES || model == CLAVINET) && touch > .62f) {
        const double x = (touch - .62) / .38;
        const double travel = model == CROTALES ? 1.2 : .55;
        speed /= 1 + travel * x * x;
    }
    v.p = std::max(1.05f, L(FELT));
    if (model == GLOCKENSPIEL) v.p = std::min(4.f, v.p);
    v.mu = L(HYST);
    v.firm = std::max(0.f, L(FIRM));
    // (past the ends of the keyboard that was measured the whole instrument is stretched, its hammer with it)
    const double past = key < s.lo ? key - s.lo : key > s.hi ? key - s.hi : 0;
    const double hand = model == CHIMES ? 0 : std::clamp(double(c.touch), 0., 1.);
    const double tau = std::max(6. / (c.sr * OS), double(L(TAU)) * s88m::pow(2., -past / 12) * 1e-3 * s88m::pow(3., -double(hard)) * (1 + (.03 + .06 * hand) * v.rng.bi()));
    // (a mass of one thrown at one: the contact lasts I(p) times (K)^(-1/(p+1)); I from the energy integral)
    const double q = 1.0 / (v.p + 1);
    const double I = 2 * s88m::pow((v.p + 1) / 2, q) * (1 + 0.2146 * q * 2) * 1.02; // (Beta function's fit, 1 % from p 1 to 5)
    v.K = float(I / tau); // (the spring's own scale: F = K (K d)^p)
    v.dt = float(1 / (c.sr * OS));
    v.vy = float(speed);
    v.y = 0;
    v.light = std::max(0.f, L(LIGHT));
    v.n = 0;
    // the clavinet: a tip that is new or has gone soft and sticky (AGE, its middle as measured), and a hand that bites: past the
    // touch it was measured at the string is driven onto the anvil and its upper partials grow, under it they shrink
    const bool clavinet = model == CLAVINET;
    const float age = clavinet ? std::clamp(o.dens / 50 - 1, -1.f, 1.f) : 0, 
                sticky = std::clamp(std::max(0.f, age) * (1 + 0.45f * scatter(model, nk, 800)), 0.f, 1.5f); // (no two tips age alike)
    const float more = std::abs(touch - clav::USUAL) < 0.002f ? 0.f : touch - clav::USUAL;
    const double lean = clavinet ? (more > 0 ? 20 * more : 5 * more) - (age > 0 ? 2.5 * age : 1.5 * age) : 0; // (dB an octave)
    double leant = 0, straight = 0;
    v.pick = v.tone = v.glide = v.stuck = 0; v.again = 0; v.mute = v.letgo = v.fresh = 0; v.sag = v.taps = v.sharp = 1; v.gone = false;
    // the touch (Touch.h): each partial a little its own at every blow, more so if the thing still moved when it was struck
    touch::Dice dice(c.dice);
    const auto touched = [&](int i) { return c.loose <= 0 ? 1. : touch::partial(double(c.loose) * (i ? 1 : .35), double(c.wet), dice); };
    // the modes
    double alone = 1; // (how much of the lowest mode is in its first place, where a tube and a pan's bending take it)
    if (v.shape != STRING) {
        const int modes = std::clamp(int(s.modes), 1, NMODE);
        struct { double hz, t, gain, reach; } twins[NMODE];
        int nTwin = 0;
        for (int i = 0; i < modes; ++i) {
            double r = at(s.ratio[i], a), t = atLog(s.t60[i], a), g = at(s.gain[i], a);
            if (g < -90) continue;
            if (model == CROTALES) t *= 1.35;
            if (i) {
                if (model != CROTALES) r *= 1 + .0012 * vary * scatter(model, nk, 3 * i);
                g += vary * scatter(model, nk, 3 * i + 1);
            }
            t *= s88m::pow(1.12, double(vary) * scatter(model, nk, 3 * i + 2) * 0.6);
            t *= longer;
            if (c.deeds) { // (on the Table, Deeds.h: what lies on the bar comes along with it as far as that shape moves there; sawn under its middle, it bends there more easily)
                for (int spot = 0; spot < c.deeds->spots; ++spot) if (c.deeds->spot[spot].what == Deeds::Spot::MASS) {
                    const Deeds::Spot& on = c.deeds->spot[spot];
                    const double there = s88m::cos(PI * ((i + 1.5) * (double(on.at) - .5) - .5 * i)), moves = 2 * there * there;
                    r /= std::sqrt(1 + double(on.share) * moves); t /= 1 + double(on.lost) * (.4 + moves);
                }
                r *= 1 - double(c.deeds->cut) * (i & 1 ? .08 : .4) / (1 + .3 * i); t /= 1 + 3 * double(c.deeds->cut);
                if (c.deeds->other.is) { const Deeds::Other& other = c.deeds->other; t = other.rings(t, f0 * r); r *= double(other.pitch); g -= 20 * s88m::log10(double(other.weighs)); } // (the same bar, of something else)
            }
            // (moved along the bar, a mode's reach follows its shape; every blow lands a little elsewhere)
            const double shape = i ? 1 + 0.75 * place * (i % 2 ? -1 : 1) / (1 + 0.15 * i) : 1 - 0.25 * place * place;
            const double jit = 1 + 0.045 * std::min(3, i) * v.rng.bi();
            const double reach = std::max(0.05, shape) * jit * touched(i);
            if (c.pairs > 0) { // (nothing real is quite round or quite straight: each shape is two, a hair apart, and they beat)
                // (the blow is shared between them, so the bar gives under it as one would)
                const double twin = double(c.pairs) * std::max(.2, 1 + .5 * scatter(model, nk, 500 + i)), one = std::sqrt(1 - twin), other = std::sqrt(twin);
                const double apart = std::min(.0016 * f0 * r, .25 + .5 * std::fabs(double(scatter(model, nk, 520 + i))) + .22 * i);
                // (they begin together and part: over the first quarter second, which is what is heard as how loud a note is, the two have
                // the energy of the one)
                const double dies = 13.8155 / std::max(.01, t), w = 2 * PI * apart, end = s88m::exp(-.25 * dies);
                const double both = dies * (dies - end * (dies * s88m::cos(.25 * w) - w * s88m::sin(.25 * w))) / ((dies * dies + w * w) * (1 - end)); // (the mean of the cosine between them)
                const double whole = db(g) / std::sqrt(1 - 2 * twin * (1 - twin) * (1 - both));
                if (!i) alone = 1 - twin;
                add(v, f0 * r, t, whole * one, reach * one);
                twins[nTwin++] = { f0 * r + apart * (scatter(model, nk, 540 + i) > 0 ? 1 : -1), t * .88, whole * other, reach * other };
                continue;
            }
            add(v, f0 * r, t, db(g), reach);
        }
        v.bends = std::min(v.n, 7); // (not the twins: a mode's own twin bent by it would run away)
        for (int i = 0; i < nTwin; ++i) add(v, twins[i].hz, twins[i].t, twins[i].gain, twins[i].reach); // (after the rest, which the tube and a pan's bending know by their places)
    } else {
        const double B = std::max(0.f, L(STIFF)) * s88m::pow(4., double(zed));
        const double x0 = std::clamp(double(L(PLACE)) * s88m::pow(1.8, double(place)), 0.02, 0.5);
        const double wide = std::max(0.f, L(WIDTH)) * s88m::pow(2.2, -double(hard));
        const bool upright = model == UPRIGHT;
        const double two = upright ? std::max(.28f, L(TWOG)) : L(TWOG), cents = L(TWOC);
        const double ratio = upright ? .35 : std::max(0.01f, L(TWOR));
        const double L0 = std::max(0.f, L(LOSS0)), L1 = std::max(0.f, L(LOSS1)), L2 = std::max(0.f, L(LOSS2));
        const float oct = std::max(0.f, L(OCTAVE)) + (model == HARPSICHORD ? std::clamp(float(o.cons) / 100, 0.f, 1.f) * 0.7f : 0);
        const double ear = L(EAR), over = clavinet ? std::min(clav::OVER_CM / clavharp::length(float(key)), ear * clav::OVER_MOST) : 0;
        // OUT OF TUNE (the pianos): the key's strings have slipped apart, each key by its own amount and the whole key a
        // little off, as in a bar where nobody calls the tuner. The low keys have one string each and only drift.
        const bool piano = model == UPRIGHT || model == GRAND;
        const double slack = piano ? std::clamp(double(o.cons) / 100, 0., 1.) : 0;
        const double apart = slack * 16 * (1 + 0.15 * scatter(model, nk, 700)) * std::clamp((key - 34) / 12, 0.1, 1.); // (cents, each way)
        const double off = s88m::pow(2., slack * 1.2 * scatter(model, nk, 701) / 1200);
        for (int choir = 0; choir < (oct > 0.01f ? 2 : 1); ++choir) {
            const double base = f0 * off * (choir ? 2.0015 : 1) / std::sqrt(1 + B);
            const double share = choir ? oct : 1;
            const int most = choir ? 24 : 72;
            for (int k = 1; k <= most; ++k) {
                const double f = base * k * std::sqrt(1 + B * k * k);
                if (f > std::min(0.45 * c.sr, 17000.)) break;
                const double kh = f / 1000, sig = (L0 + L1 * kh + L2 * kh * kh);
                const double comb = s88m::sin(k * PI * x0) * touched(k - 1), wx = k * PI * wide / 2;
                const double blunt = wx > 1e-4 ? s88m::sin(wx) / wx : 1;
                double g = db(boardDb(s, f) + vary * scatter(model, nk + 200 * choir, k)) * share;
                if (lean != 0) { // (its colour alone: how loud it is stays the touch's)
                    const double was = g * comb * blunt * (ear > 0 ? s88m::sin(k * PI * ear) : 1) / (f + 10); // (a pluck gives each its place, not its speed)
                    const double by = db(std::clamp(lean * s88m::log2(f / base), -24., 18.));
                    g *= by;
                    straight += was * was; leant += was * was * by * by;
                }
                const double above = clavinet ? g * clav::OVER_GAIN * s88m::sin(k * PI * over) : 0;
                const int first = v.n;
                if (ear > 0) g *= s88m::sin(k * PI * ear);
                const double t = 6.9078 / sig * longer;
                if (slack > 0 && k <= 40) { // (one string holds the pitch; one has gone sharp and one flat of it, each a little weaker)
                    const double up = s88m::pow(2., apart / 1200), tilt = 0.03 * scatter(model, nk, 300 + k), own = g * (1 - two);
                    add(v, f, t, own * 0.5, comb * blunt);
                    add(v, f * up, upright ? t * .82 : t, own * (0.26 + tilt), comb * blunt);
                    add(v, f / (up * std::sqrt(up)), upright ? t * 1.18 : t, own * (0.24 - tilt), comb * blunt);
                    // Each unison string reaches the board at a slightly
                    // different phase. Keep that phase fixed for the key.
                    if (upright) for (int i = first; i < v.n; ++i) {
                        const double phase = .25 * std::clamp(scatter(model, nk, 1300 + i), -1.f, 1.f);
                        const float gain = v.out[i];
                        v.out[i] = float(gain * s88m::cos(phase));
                        v.swing[i] = float(gain * s88m::sin(phase));
                    }
                } else add(v, f, t, g * (1 - two), comb * blunt);
                // (the string swinging along the board: it loses less there, and is heard less)
                if (two > 0.01 && k <= (slack > 0 ? 24 : 40)) {
                    const double split = scatter(model, nk, 900 + k);
                    // The tuning belongs to the key, never to the stroke.
                    const double detune = upright ? cents + .45 * std::clamp(split, -1., 1.) : cents * (1 + .5 * split);
                    add(v, f * s88m::pow(2., detune / 1200), t / ratio, g * two, comb * blunt);
                }
                if (clavinet) for (int i = first; i < v.n; ++i) { v.under[i] = v.out[i]; v.above[i] = float(above * (i > first ? two : 1 - two)); }
            }
        }
    }
    if (clavinet) {
        v.thin = 0.5f * float(std::clamp(c.hz / 185, 1., 3.6));
        v.even = v.n && v.under[0] != 0 ? std::clamp(v.above[0] / v.under[0], 0.f, 2.f) : 1;
        if (more != 0) v.sharp = float(s88m::pow(2., 9 * (touch * touch - clav::USUAL * clav::USUAL) / 1200)); // (cents: pressed onto the anvil, it is stretched)
        if (touch < clav::GHOST) for (int i = 0; i < v.n; ++i) v.loss[i] += (clav::GHOST - touch) / clav::GHOST * (12 + 0.003f * v.w[i]);
    }
    v.count = (v.n + LANES - 1) / LANES * LANES;
    const double h = v.dt;
    for (int i = 0; i < v.n; ++i) {
        const double r = s88m::exp(-double(v.loss[i]) * h);
        v.hr[i] = float(r * s88m::cos(v.w[i] * h));
        v.hi[i] = float(r * s88m::sin(v.w[i] * h));
    }
    // the tube under the lowest mode
    v.tOut = v.shape == BAR ? L(TUBEG) * (zed > 0 ? 1 + 1.2f * zed : 1 + zed) / float(alone) : 0;
    v.tIn = float(2 * PI * f0 * L(TUBER));
    if (c.deeds && c.deeds->shorter > 0) v.tIn *= float(1 / std::max(.08, 1 - double(c.deeds->shorter) * f0 / 8575)); // (water stands in it: a quarter of a wave, in cm, less so much)
    v.dry = 6.9078f / std::max(0.02f, L(TUBET));
    v.fanDepth = std::clamp(float(o.cons) / 100, 0.f, 1.f);
    v.fan = 0.25f;
    if (model == VIBRAPHONE && v.fanDepth > 0) {
        const double hz = .8 + 7.2 * v.fanDepth * v.fanDepth;
        const double phase = double(c.now) * hz / c.sr;
        v.fan = float(phase - std::floor(phase));
    }
    v.mouth = c.mouth; v.mouthBy = 0; v.mouthFor = 0;
    if (clavinet) {
        v.pick = pickOf(o); v.tone = toneOf(o); v.mute = muteOf(o);
        if (v.pick != clav::UNDER || v.tone != 15) for (int i = 0; i < v.n; ++i) v.out[i] = heard(v, i);
        v.taps = float(rockers(v.tone, L(NHZ)));
        v.letgo = float(clav::LETGO) * noise * (1 + 2 * sticky);
        if (sticky > 0.7f && scatter(model, nk, 801) > 0.7f) v.again = int((0.018 + 0.02 * std::abs(v.rng.bi())) * c.sr); // (some let go twice)
        if (sticky > 0) v.stuck = int(sticky * (0.02 + 0.03 * std::abs(v.rng.bi())) * c.sr);
    }
    v.damp = 0;
    v.dampGoal = 6.9078f / std::max(0.01f, L(DAMPT));
    if (nk > 90 && (model == UPRIGHT || model == STAGE_GRAND || model == GRAND))
        v.dampGoal = 0;
    turn(v, 1);
    // the knock
    for (int k = 0; k < 2; ++k) {
        auto& z = v.knock[k];
        const float level = L(k ? TDB : NDB);
        z.amp = level < -79 ? 0.f : float(db(level)) * noise * noise;
        z.fall = float(s88m::exp(-(6.9078 / (std::max(1.f, L(k ? TMS : NMS)) * 1e-3) + 0.6 * v.mute) / c.sr)); // (the mute holds what rattles as well)
        const double w = 2 * PI * std::min(double(L(k ? THZ : NHZ)), 0.4 * c.sr) / c.sr, r = s88m::exp(-w / 1.6);
        z.a1 = float(2 * r * s88m::cos(w));
        z.a2 = float(-r * r);
        z.b = float((1 - r * r) / 2);
    }
    // the pickup
    v.off = L(OFFSET) + 1.2f * zed * (v.shape == TINE || v.shape == REED ? 1 : 0);
    v.reach = L(REACH);
    if (v.shape == TINE || v.shape == REED) {
        v.flux0 = 1 / (1 + v.off * v.off);
        const double fc = std::clamp(double(L(COIL)), 200., 0.4 * c.sr), qq = std::clamp(double(L(COILQ)), 0.3, 6.);
        const double g = s88m::tan(PI * fc / c.sr), k = 1 / qq, d = 1 / (1 + g * (g + k));
        v.lB0 = float(g * g * d); v.lA1 = float(2 * (g * g - 1) * d); v.lA2 = float((1 - g * k + g * g) * d);
        const double w = s88m::exp(-2 * PI * 28 / c.sr);
        v.hA1 = float(w);
    }
    v.level = float(db(L(LOUD)));
    if (leant > 0) v.level *= float(s88m::pow(straight / leant, more > 0 ? 0.35 : 0.5)); // (a hard one keeps some of what it gained)
    if (v.shape == REED && key > s.hi) v.level *= float(db(1.4 * (key - s.hi))); // (past the last reed the plate is set closer, so the top still speaks)
    if (hard != 0) { // (a harder mallet is brighter, and not so much louder: what it adds up the spectrum is mostly taken back)
        const double as = tau * s88m::pow(3., double(hard)); // as measured
        double e0 = 1e-12, e1 = 1e-12;
        for (int i = 0; i < v.n; ++i) {
            const double g = s88m::hypot(double(v.out[i]), v.shape == STRING ? double(v.swing[i]) : 0.) * v.push[i] * (v.shape == BAR ? v.w[i] / v.sr : 1), x0 = v.w[i] * as / 5, x1 = v.w[i] * tau / 5; // (a half sine's spectrum, near enough)
            e0 += g * g / ((1 + x0 * x0) * (1 + x0 * x0));
            e1 += g * g / ((1 + x1 * x1) * (1 + x1 * x1));
        }
        v.level *= float(std::clamp(s88m::pow(e0 / e1, 0.5), 0.003, 3.));
    }
    v.touching = 1;
    v.off0 = L(OFFDB) > -80 ? float(db(L(OFFDB))) * noise : 0;
    v.quiet = 1; // (until the first block has looked)
    v.feed = v.shape == BAR ? L(FEED) * 1e-5f * float(48000 / c.sr / alone) : 0; // (as much a second at any rate)
    v.freed = 0;
    if (L(PLUCK) > 0.5f) { // drawn aside and let go: every mode starts at its place, blunted by the time the edge takes to leave
        const double away = tau * s88m::pow(speed, -0.35); // (a quicker hand, a sharper edge)
        for (int i = 0; i < v.n; ++i) {
            const double x = v.w[i] * away / (2 * PI), d = 1 - x * x; // (a raised cosine's spectrum)
            const double soft = std::abs(d) < 1e-3 ? 0.5 : x < 1e-4 ? 1 : s88m::sin(PI * x) / (PI * x * d);
            const double pull = speed * v.push[i] * soft * 1500 / (v.w[i] + 60);
            if (model == HARPSICHORD) {
                // Load the quill progressively. At slip its phase lags by
                // atan(w * .6 ms). The hammer's scratch arrays are free.
                const double xw = v.w[i] * .0006;
                v.hi[i] = float(pull / std::sqrt(1 + xw*xw) / v.wood.lift);
                v.hr[i] = float(xw * v.hi[i]);
            } else v.zi[i] = float(pull);
        }
        v.touching = 0;
        v.freed = float(speed);
        if (clavinet) v.fresh = float(holds(v));
    }
    // At the hard end the very short contact can radiate most of the
    // blow in a single sample. Allow the body time to take the load.
    double rise = L(RISE);
    const double hardHit = std::clamp((touch - .62) / .28, 0., 1.);
    if (model == XYLOPHONE) {
        // Below the fitted bars, allow the longer period of the
        // transposed bar for the body to take a full-force blow.
        const double below = std::clamp((s.lo - key) / 12., 0., 1.);
        const double full = std::clamp((touch - .91) / .09, 0., 1.);
        rise = std::max(rise, hardHit * 2 + below * full * 3);
    }
    if (model == CLAVINET) rise = std::max(rise, hardHit * .7);
    if (model == KALIMBA) rise = std::max(rise, hardHit * std::clamp(double(s.lo) - key, 0., 3.));
    v.rise = model != HARPSICHORD && rise > .02 ? 0.f : 1.f;
    v.riseBy = float(1 - s88m::exp(-1 / (std::max(.02, rise) * 1e-3 * c.sr)));
    v.relTo = 0;
}

void block(Mem m, const Ctl& c) {
    Voice& v = voiceOf(m);
    bool again = false, down = c.held;
    for (int i = 0; i < v.n; ++i)
        if (std::abs(v.zr[i]) + std::abs(v.zi[i]) < 1e-18f) v.zr[i] = v.zi[i] = 0;
    if (v.model == CLAVINET) {
        const int pick = pickOf(*c.op), tone = toneOf(*c.op);
        if (pick != v.pick || tone != v.tone) { // a switch thrown while it rings
            v.pick = pick; v.tone = tone; v.taps = float(rockers(tone, at(specOf(v.model).line[NHZ], knot(specOf(v.model), 69 + 12 * s88m::log2(v.hz0 / 440))))); v.glide = clav::GLIDE;
            for (int i = 0; i < v.n; ++i) v.outBy[i] = (heard(v, i) - v.out[i]) / clav::GLIDE;
        }
        const float mute = muteOf(*c.op);
        if (mute != v.mute) { v.mute = mute; again = true; }
        if (c.held) { if (v.gone) { v.gone = false; v.sag = 1; again = true; } }
        else if (v.stuck > 0) { v.stuck -= std::max(1, c.n); down = true; } // (a sticky tip holds on)
        else if (!v.gone || (v.again > 0 && (v.again -= std::max(1, c.n)) <= 0)) {
            // the tip leaves: what sounds and the free bit behind the anvil are one longer string. It is plucked as the tip goes, by as much as
            // it still swings and as the mute lets it, and the yarn, which never left it, stops it
            const double sounds = clavharp::length(float(69 + 12 * s88m::log2(v.hz0 / 440)));
            const float left = v.fresh > 0 ? float(std::min(1., std::sqrt(holds(v) / v.fresh))) : 1, by = v.letgo * (v.gone ? 0.5f : 0.25f + 0.75f * left) / (1 + 0.03f * v.mute);
            if (!v.gone) { v.gone = true; v.sag = float(sounds / (sounds + clav::BEHIND_CM)); again = true; }
            for (int i = 0; i < v.n; ++i) v.zi[i] += by * v.push[i] * 1500 / (v.w[i] + 60);
            v.freed += by;
        }
    }
    if (v.held && !c.held && v.off0 > 0) { // the jack falls back: the quill brushes the string on its way, the case hears it land
        for (int i = 0; i < v.n; ++i) v.zi[i] += v.off0 * v.push[i] * 1500 / (v.w[i] + 60);
        v.freed += v.off0;
    }
    if (!down && v.damp < v.dampGoal) { // the damper lands over some ten milliseconds
        v.damp = std::min(v.dampGoal, v.damp + v.dampGoal * float(std::max(1, c.n) / ((v.model == CLAVINET ? 0.002 : 0.012) * v.sr)));
        again = true;
    } else if (down && v.damp > 0) { v.damp = 0; again = true; }
    const float bend = float(c.hz / v.hz0);
    if (again || std::abs(bend - 1 - v.bent) > 1e-6f) { v.bent = bend - 1; turn(v, bend); }
    v.held = c.held;
    if (c.mouth != v.mouth) { v.mouthFor = std::max(1, c.n); v.mouthBy = (c.mouth - v.mouth) / float(v.mouthFor); }
    if (v.model == TINES) {
        v.fanDepth = std::clamp(c.op->cons / 100, 0.f, 1.f);
        if (v.fanDepth == 0) v.fanStep = 0;
    }
    if (v.shape == BAR && v.fanDepth > 0) v.fanStep = float((0.8 + 7.2 * v.fanDepth * v.fanDepth) / v.sr);
    if ((v.shape == TINE || v.shape == REED) && v.fanDepth > 0) v.fanStep = float((v.shape == TINE ? 4.2 : 5.6) / v.sr);
    float e = 0;
    if (v.model == CLAVINET && v.tone == 0) for (int i = 0; i < v.n; ++i) e += std::abs(v.zi[i]) * std::abs(v.under[i]); // (no rocker down: silent, and still ringing)
    for (int i = 0; i < v.n; ++i) e += (std::abs(v.zr[i]) + std::abs(v.zi[i])) * (std::abs(v.out[i]) + (v.shape == STRING ? std::abs(v.swing[i]) : 0)) * (v.shape == BAR ? v.w[i] / float(v.sr) : 1);
    v.quiet = v.contact || v.touching || (v.model == HARPSICHORD && v.wood.elapsed < v.wood.lift) ? 1.f : e;
}

inline void blow(Voice& v) {
    float x = 0;
    for (int i = 0; i < v.n; ++i) x += v.phi[i] * v.zi[i];
    const float d = v.y - x;
    float F = 0;
    if (d > 0) {
        float u = 0;
        for (int i = 0; i < v.n; ++i) u += v.push[i] * v.zr[i];
        u *= v.light;
        F = v.K * (v.firm * d * v.K + float(s88m::pow(double(d) * v.K, double(v.p))));
        F *= std::max(0.f, 1 + v.mu * (v.vy - u));
        // (a stick on its way off a pan is let go: in the lowest notes, where it is longest there, the skirt's own swing came back at it
        // with ten times the blow, and the note was twenty decibels too loud)
        if (v.feed != 0 && v.vy < 0) F = std::min(F, v.force);
        v.since = 0;
    } else if (++v.since > int(0.0006 / v.dt) || v.vy < 0) v.touching = 0;
    const float J = F * v.dt;
    v.vy -= J;
    v.y += v.vy * v.dt;
    v.force = F;
    const float kick = J;
    for (int i = 0; i < v.n; ++i) {
        const float r = v.zr[i] + kick * v.push[i], j = v.zi[i];
        v.zr[i] = r * v.hr[i] - j * v.hi[i];
        v.zi[i] = r * v.hi[i] + j * v.hr[i];
    }
}

float tick(Mem m, float pm) {
    Voice& v = voiceOf(m);
    if (v.elapsed < 1) v.elapsed += OS * v.dt;
    const bool loading = v.contact > 0;
    float hit = 0;
    if (!loading) { hit = v.freed; v.freed = 0; }
    if (!loading && v.touching) {
        for (int k = 0; k < OS; ++k) { blow(v); hit += v.force * v.dt; }
    } else {
        for (int i = 0; i < v.count; i += LANES)
            for (int j = i; j < i + LANES; ++j) {
                const float r = v.zr[j] * v.cr[j] - v.zi[j] * v.ci[j];
                v.zi[j] = v.zr[j] * v.ci[j] + v.zi[j] * v.cr[j];
                v.zr[j] = r;
            }
    }
    if (!loading && v.model == HARPSICHORD && v.wood.elapsed < v.wood.lift + v.wood.slip) {
        auto& wood = v.wood;
        if (wood.elapsed < wood.lift) {
            for (int i = 0; i < v.n; ++i) {
                // Hold the rising displacement against free rotation,
                // leaving any previously ringing motion free to turn.
                const float r = v.hr[i], j = v.hi[i], n = float(wood.elapsed);
                v.zr[i] += r + n * (r * (1-v.cr[i]) + j * v.ci[i]);
                v.zi[i] += j + n * (j * (1-v.cr[i]) - r * v.ci[i]);
            }
        } else {
            // The extra tension at slip relaxes from twelve cents to zero.
            const float dt = .00695555f * (1 - float(wood.elapsed-wood.lift) / float(wood.slip)) / float(v.sr);
            for (int i = 0; i < v.n; ++i) {
                const float a = dt * v.w[i], cs = 1 - .5f*a*a;
                const float r = v.zr[i];
                v.zr[i] = cs*r - a*v.zi[i];
                v.zi[i] = cs*v.zi[i] + a*r;
            }
        }
        ++wood.elapsed;
    }
    if (v.feed != 0) { // (quadratic: sums and doubles of what is there, and four times as much for twice the blow)
        const int n = v.bends;
        // A pan's radiated overtones include the skirt's bending, far from
        // the stick. They ring through contact without driving it back.
        if (v.skirt.ringing) {
            for (int i = 1; i < n; ++i) {
                const float r = v.skirt.r[i], j = v.skirt.j[i];
                v.skirt.r[i] = kind::snap0(r * v.cr[i] - j * v.ci[i]);
                v.skirt.j[i] = kind::snap0(r * v.ci[i] + j * v.cr[i]);
                if (!v.touching) {
                    v.zr[i] += v.skirt.r[i];
                    v.zi[i] += v.skirt.j[i];
                    v.skirt.r[i] = v.skirt.j[i] = 0;
                }
            }
            v.skirt.ringing = v.touching;
        }
        float bend = v.zi[0]; // (each mode by the bending of those under it, never by its own: what comes back would run away)
        for (int i = 1; i < n; ++i) {
            const float under = std::clamp(bend, -8.f, 8.f);
            bend += v.zi[i] * v.w[0] / v.w[i];
            if (std::abs(under) > 1e-16f) v.zr[i] += v.feed * under * under;
        }
    }
    const float drive = pm * 0.02f + m.reaction * 0.0004f;
    if (drive != 0) for (int i = 0; i < v.n; ++i) v.zr[i] += drive * v.push[i];
    if (!loading && v.glide > 0) { --v.glide; for (int i = 0; i < v.n; ++i) v.out[i] += v.outBy[i]; }
    float sum[LANES] = {}, dis[LANES] = {};
    for (int i = 0; i < v.count; i += LANES)
        for (int j = 0; j < LANES; ++j) { sum[j] += v.out[i + j] * v.zr[i + j]; dis[j] += v.swing[i + j] * v.zi[i + j]; }
    float y = 0, x = 0;
    for (int j = 0; j < LANES; ++j) { y += sum[j]; x += dis[j]; }
    if (v.feed != 0 && v.skirt.ringing)
        for (int i = 1; i < v.bends; ++i) y += v.skirt.r[i] * v.out[i];
    float motor = 0;
    if (v.fanStep > 0) {
        v.fan += v.fanStep;
        if (v.fan >= 1) v.fan -= 1;
        const float z = 4 * std::abs(v.fan - .5f) - 1;
        motor = z * (1.5f - .5f * z * z);
    }
    if (v.tOut != 0) {
        const float in = v.zr[0] * v.out[0] * v.dry * 2 / float(v.sr);
        const float r = v.tr + in;
        v.tr = kind::snap0(r * v.tcr - v.ti * v.tci);
        v.ti = kind::snap0(r * v.tci + v.ti * v.tcr);
        float g = v.tOut;
        if (v.fanStep > 0) g *= .55f + .45f * motor;
        if (v.mouthFor > 0) { --v.mouthFor; v.mouth += v.mouthBy; }
        if (v.mouth != 1) g *= v.mouth;
        y += g * v.tr;
    }
    if (v.shape == STRING) y += x;
    if (v.shape == BAR) { const float was = v.was; v.was = y; y -= was; } // (what a small thing throws into the air: nothing of the push itself, all of its edge)
    if (v.model == UPRIGHT) {
        auto& b = v.board;
        int base = 0;
        for (int i=0; i<3; ++i) {
            float& z = b.delay[base + b.at[i]];
            const float out = z - .55f*y;
            z = kind::snap0(y + .55f*out);
            y = out;
            if (++b.at[i] == b.length[i]) b.at[i] = 0;
            base += b.length[i];
        }
    } else if (v.model == HARPSICHORD) {
        auto& w = v.wood;
        float ring = 0;
        for (auto& b : w.band) {
            const float z = b.b*(y-w.x2) + b.a1*b.y1 + b.a2*b.y2;
            b.y2 = b.y1; b.y1 = kind::snap0(z);
            ring += z;
        }
        w.x2 = w.x1; w.x1 = kind::snap0(y);
        y += .316228f * ring;
    }
    if (v.rise < 0.9999f) { if (!loading) v.rise += (1 - v.rise) * v.riseBy; y *= v.rise; }
    for (auto& z : v.knock) {
        z.env = kind::snap0(z.env * z.fall + hit);
        if (z.amp > 0 && z.env > 1e-7f) {
            const float n = v.rng.bi() * z.env, b = z.b * (n - z.x2) + z.a1 * z.y1 + z.a2 * z.y2;
            z.x2 = z.x1; z.x1 = n; z.y2 = z.y1; z.y1 = kind::snap0(b);
            y += b * z.amp * v.taps;
        }
    }
    if (v.shape == TINE || v.shape == REED) {
        // (Falaize and Helie 2017: the flux through the coil against the tine's place; a reed's plate, its charge)
        const float u = x * v.reach + v.off, q = 1 / (1 + u * u);
        float e = v.shape == TINE ? -2 * u * q * q * y * v.reach : (q - v.flux0) * 2;
        const float hp = e - v.hX + v.hA1 * v.hY; // the capacitor
        v.hX = e; v.hY = kind::snap0(hp);
        const float w = v.lB0 * hp + v.l1;
        v.l1 = kind::snap0(2 * v.lB0 * hp - v.lA1 * w + v.l2);
        v.l2 = kind::snap0(v.lB0 * hp - v.lA2 * w);
        y = w;
        if (v.fanStep > 0) y *= 1 - .35f * v.fanDepth * (1 - motor);
    }
    const float sample = y * v.level;
    if (loading) {
        // Apply the contact loss after radiation. The acceleration
        // difference and its history must use the same units and gain.
        for (int i = 0; i < v.n; ++i) {
            v.zr[i] *= v.absorption;
            v.zi[i] *= v.absorption;
        }
        v.tr *= v.absorption;
        v.ti *= v.absorption;
        v.was *= v.absorption;
        v.level += v.levelBy;
        v.rise += v.riseByContact;
        if (v.model == CLAVINET && v.glide > 0) {
            --v.glide;
            for (int i = 0; i < v.n; ++i) v.out[i] += v.outBy[i];
        }
        if (--v.contact == 0) {
            if (v.model == CLAVINET) turn(v, 1 + v.bent);
            for (int i = 0; i < v.n; ++i) {
                if (v.feed != 0 && i > 0 && i < v.bends) {
                    // The pan skirt sounds but does not push back at the stick.
                    v.skirt.ringing = true;
                    v.skirt.r[i] = v.zr[i]; v.skirt.j[i] = v.zi[i];
                    v.zr[i] = v.zi[i] = 0;
                }
                if (v.touching) v.y += v.phi[i] * v.zi[i]; // no spring preload
                else if (v.model != HARPSICHORD) v.zi[i] += v.hi[i];
            }
        }
    }
    return sample;
}

bool done(Mem m) {
    const Voice& v = voiceOf(m);
    return !v.touching && v.quiet * v.level < 2e-5f;
}
template <int M> void begin(Mem m, const Ctl& c) { start(m, c, M); }

} // namespace

#ifdef S88_STRUCK_FIT
namespace { thread_local const Spec* override_ = nullptr; }
const Spec& specOf(int model) { return override_ ? *override_ : SPECS[model]; }
#else
const Spec& specOf(int model) { return SPECS[std::clamp(model, 0, NSPEC - 1)]; }
#endif

// start() supplies the new player and contact. The key keeps its motion,
// the radiation path (including the previous sample) and the motor phase.
void inherit(float* next, const float* ringing) {
    auto& v = *reinterpret_cast<Voice*>(next);
    const auto& was = *reinterpret_cast<const Voice*>(ringing);
    if (v.model != was.model || v.model == CHIMES) return;
    // A mallet has less travel between close strokes. Let the available
    // speed recover with time since the last contact, independent of rate.
    const float recovery = float(1 - s88m::exp(-was.elapsed / .024));
    v.vy *= recovery;
    v.freed *= recovery;
    v.contact = std::max(1, int(.002 * v.sr));
    v.absorption = float(s88m::exp(-1200. / v.sr));
    v.levelBy = (v.level - was.level) / float(v.contact);
    v.riseByContact = (v.rise - was.rise) / float(v.contact);
    v.level = was.level;
    v.rise = was.rise;
    for (int i = 0; i < v.n; ++i) {
        if (v.model == HARPSICHORD) { v.hr[i] *= recovery; v.hi[i] *= recovery; }
        else if (!v.touching) v.hi[i] = v.zi[i] * recovery; // pending pin displacement
        v.zr[i] = i < was.n ? kind::snap0(was.zr[i]) : 0;
        v.zi[i] = i < was.n ? kind::snap0(was.zi[i]) : 0;
        if (v.feed != 0 && i > 0 && i < v.bends && was.skirt.ringing) {
            v.zr[i] += was.skirt.r[i];
            v.zi[i] += was.skirt.j[i];
        }
    }
    if (v.model == CLAVINET) {
        // The previous tip sets the string length and pickup colour until
        // the new one has seated. Change the pickup during compression.
        v.glide = v.contact;
        for (int i = 0; i < std::min(v.n, was.n); ++i) {
            v.outBy[i] = (v.out[i] - was.out[i]) / float(v.glide);
            v.out[i] = was.out[i];
            v.cr[i] = was.cr[i]; v.ci[i] = was.ci[i];
        }
    }
    if (v.model == UPRIGHT) v.board = was.board;
    if (v.model == HARPSICHORD) {
        v.wood = was.wood;
        v.wood.elapsed = 0;
    }
    v.fan = was.fan;
    v.mouth = was.mouth;
    v.tr = was.tr; v.ti = was.ti; v.was = was.was;
    v.hX = was.hX; v.hY = was.hY; v.l1 = was.l1; v.l2 = was.l2;
    std::copy_n(was.knock, 2, v.knock);
    v.rng = was.rng;
}

void freeModes(kind::Mem m, int n, float* cr, float* ci, float* gain) {
    const auto& v = voiceOf(m);
    float peak = 1.e-9f;
    for (int k = 0; k < n; ++k) {
        cr[k] = ci[k] = gain[k] = 0;
        if (k == n-1 && v.tOut != 0) {
            cr[k] = v.tcr; ci[k] = v.tci; gain[k] = v.tOut;
        } else if (k < v.n) {
            cr[k] = v.cr[k]; ci[k] = v.ci[k];
            gain[k] = v.out[k]*v.w[k]/float(v.sr);
        }
        peak = std::max(peak,std::fabs(gain[k]));
    }
    for (int k = 0; k < n; ++k) gain[k] /= peak;
}
} // namespace struckkeys

namespace kind {
extern const Model STRUCK_TINE { "TINE", struckkeys::begin<struckkeys::TINES>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_REED { "REED", struckkeys::begin<struckkeys::REEDS>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_PIANET { "PIANET", struckkeys::begin<struckkeys::PIANET>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_CLAVINET { "CLAVINET", struckkeys::begin<struckkeys::CLAVINET>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_HARPSICHORD { "HARPSICHORD", struckkeys::begin<struckkeys::HARPSICHORD>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_STAGE_GRAND { "STAGE GRAND", struckkeys::begin<struckkeys::STAGE_GRAND>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_MARIMBA { "MARIMBA", struckkeys::begin<struckkeys::MARIMBA>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_VIBES { "VIBES", struckkeys::begin<struckkeys::VIBRAPHONE>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_XYLOPHONE { "XYLOPHONE", struckkeys::begin<struckkeys::XYLOPHONE>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_GLOCK { "GLOCK", struckkeys::begin<struckkeys::GLOCKENSPIEL>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_CELESTA { "CELESTA", struckkeys::begin<struckkeys::CELESTA>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_CROTALES { "CROTALES", struckkeys::begin<struckkeys::CROTALES>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_CHIMES { "CHIMES", struckkeys::begin<struckkeys::CHIMES>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_MUSIC_BOX { "MUSIC BOX", struckkeys::begin<struckkeys::MUSIC_BOX>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_KALIMBA { "KALIMBA", struckkeys::begin<struckkeys::KALIMBA>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_STEEL_PAN { "STEEL PAN", struckkeys::begin<struckkeys::STEEL_PAN>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_UPRIGHT { "UPRIGHT", struckkeys::begin<struckkeys::UPRIGHT>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
extern const Model STRUCK_GRAND { "GRAND", struckkeys::begin<struckkeys::GRAND>, struckkeys::block, struckkeys::tick, false, struckkeys::done };
} // namespace kind
} // namespace s88

#ifdef S88_STRUCK_FIT
// tools/fit/struck: the voice alone, its table a caller's
extern "C" {
int struck_floats() { return s88::struckkeys::SPEC_FLOATS; }
const char* struck_lines() {
#define X(n) #n " "
    return S88_STRUCK_LINES(X);
#undef X
}
void struck_get(int model, float* out) { std::copy_n(reinterpret_cast<const float*>(&s88::struckkeys::SPECS[model]), s88::struckkeys::SPEC_FLOATS, out); }
// one note: knobs pos posY posZ damp snap cons, 0..127 and 0..100 as the song has them
void struck_note(const float* spec, double hz, double sr, float vel, double held, const float* knobs, unsigned seed, float* out, int n) {
    using namespace s88;
    static thread_local float buf[kind::memLen];
    std::fill_n(buf, kind::memLen, 0.f);
    kind::Mem m { buf, nullptr };
    Op o;
    o.damp = knobs[3]; o.snap = knobs[4]; o.cons = knobs[5];
    kind::Ctl c;
    c.op = &o; c.hz = hz; c.sr = sr; c.vel = vel; c.held = true; c.seed = seed;
    c.pos = knobs[0] / 127; c.posY = knobs[1] / 127; c.posZ = knobs[2] / 127;
    struckkeys::override_ = reinterpret_cast<const struckkeys::Spec*>(spec);
    struckkeys::start(m, c, 0);
    for (int i = 0; i < n; i += 64) {
        c.n = std::min(64, n - i);
        c.held = i < held * sr;
        struckkeys::block(m, c);
        for (int k = 0; k < c.n; ++k) out[i + k] = struckkeys::tick(m, 0);
    }
}
}
#endif
