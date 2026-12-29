// BRASS (docs/WIND.md part 9): brass instruments simulated, not sampled. The lips an outward-striking valve, a damped
// mass on a spring that the mouth pressure pushes open (Fletcher's (+,-) "swinging door"; Adachi and Sato 1996 for the
// trumpet's lips), its resonance set by the player under the note, with a weaker second mode over the note that the
// mouthpiece's pressure parts (the inward-striking resonance Newton, Campbell and Gilbert 2008 measured on players'
// lips), so a note can be lipped below its bore's resonance as well as above (Boutin, Smith and Wolfe 2020); the flow through the slit by Bernoulli, solved in
// closed form each sample with the mouthpiece's answer; the mouthpiece a Helmholtz resonator (the cup's compliance, the
// throat's inertance) between the lips and the bore; the bore a delay line whose end reflects through the bell: a
// low-pass at the bell's cutoff, the walls' loss rising as the root of frequency, and a reflection fitted so the
// resonances from the second up stand on a harmonic series of a missing fundamental and the first is low and weak
// (what the flare and the mouthpiece do together: Benade 1976, Wolfe's UNSW pages); valves as a change of path (two
// taps on the line, so a valve part way down is two horns at once), the trombone's slide a delay that glides. The wave
// leaving the mouthpiece steepens as it travels (nonlinear propagation, Hirschberg et al. 1996), done as Msallam et al.
// (2000) do it in real time: a pressure-dependent delay, here in two sections, over the horn's cylinder-equivalent
// length (Pyle 2010's brassiness potential). The player: breath, lip (tension, a slot up or down), tongue, flutter;
// mutes at the bell. The operator's memory holds the lines; the operator's envelope is the breath.
#include "Bore.h"
#include "../../parts/valve/sound.h"
#include "Deeds.h"
#include "Touch.h"
#include "Family.h"
#include "Fit.h"
#include "Kinds.h"
#include "Model.h"
#include "Players.h"
#include "Radiation.h"

#ifdef BRASS_FIT // (tools/brass_play.cpp: the tables and the second mode set from outside, to fit them)
extern double brassFitLipr, brassFitTune, brassFitR2, brassFitK2, brassFitKick, brassFitKickT, brassFitQ, brassFitHvn, brassFitUp;
#endif

#include "CornettTune.h"
#include "WindBody.h"
#include "WindChoice.h"

namespace s88 {
namespace kind {
namespace {
using namespace wind;

// the instruments (docs/WIND.md 9.1). fOpen: the open horn's missing fundamental (the pedal), Hz; fOpenB the horn's
// B-flat side (above splitKey); lo, hi the sounding range (MIDI); maxV the semitones its valves (or the slide) add;
// fBell the bell's cutoff (Hz), fPop and qPop the mouthpiece's popping frequency (Hz) and its Q; fd, fd2 the
// reflection's two dispersion corners (Hz; fdB, fd2B the horn's B-flat side), fitted with the cutoff and the popping
// frequency so the resonances from the second up stand within about 10 cents of a harmonic series
// (tools/brass_bore.mjs); kLoss the walls' loss a round trip (nepers a root hertz: Bore.h WallLoss); len the length
// (m); bpot the brassiness potential (the cylinder-equivalent share of the length: an ordering after Pyle 2010 and
// Myers et al. 2012, the values set here); width the lips' slit against the bore (the flow's scale); pm the mouth
// pressure fully blown (kPa: UNSW gives under 1 to about 10 for the trumpet)
struct HornDef {
    double fOpen, fOpenB;
    int splitKey, lo, hi, maxV;
    bool slide;
    double fBell, fPop, qPop, fd, fd2, fdB, fd2B, kLoss, len, bpot, width, pm;
};
// Original bells only for voices that keep trunk.
const HornDef legacyHorns[6] = {
    { 116.54, 0, 0, 52, 84, 6, false, 1820, 1000, 2.5, 370, 1091, 0, 0, 0.0036, 1.48, 0.80, 1.0, 7.0 },         // trumpet (B-flat)
    { 116.54, 0, 0, 52, 82, 6, false, 1100, 800, 2.0, 272, 9790, 0, 0, 0.0027, 1.48, 0.40, 1.0, 6.0 },          // flugelhorn
    { 58.27, 0, 0, 40, 77, 6, true,  1080, 600, 2.5, 226, 2892, 0, 0, 0.0042, 2.74, 0.94, 1.2, 7.0 },             // tenor trombone
    { 43.65, 58.27, 54, 35, 77, 6, false, 1180, 750, 2.4, 325, 2622, 301, 3576, 0.0056, 3.70, 0.54, 0.9, 6.0 }, // horn (F, B-flat)
    { 29.14, 0, 0, 26, 65, 9, false, 720, 350, 2.5, 141, 1133, 0, 0, 0.0036, 5.50, 0.45, 1.6, 5.0 },            // tuba (BB-flat)
    // a cornett in A, of wood, with finger holes: the flugelhorn's numbers (nothing was fitted to one) in a thin cone that
    // hardly blares, its cutoff its holes', a mouthpiece like an acorn's cup, high and small, and half the breath
    { 116.54, 0, 0, 57, 86, 6, false, 1500, 1250, 1.6, 272, 9790, 0, 0, 0.0036, 1.48, 0.50, 0.7, 5.6 },
};
const HornDef HORNS[6] = {
    { 116.54, 0, 0, 52, 84, 6, false, 1520, 1000, 2.5, 370, 1091, 0, 0, 0.0034, 1.48, 0.71, 1.0, 7.0 },         // trumpet (B-flat)
    { 116.54, 0, 0, 52, 82, 6, false, 1100, 800, 2.0, 272, 9790, 0, 0, 0.0027, 1.48, 0.40, 1.0, 6.0 },          // flugelhorn
    { 58.27, 0, 0, 40, 77, 6, true,  875, 600, 2.5, 226, 2892, 0, 0, 0.0051, 2.74, 0.76, 1.2, 7.0 },             // tenor trombone
    { 43.65, 58.27, 54, 35, 77, 6, false, 780, 750, 2.5, 325, 2622, 301, 3576, 0.0062, 3.70, 0.51, 0.9, 6.0 }, // horn (F, B-flat)
    { 29.14, 0, 0, 26, 65, 9, false, 540, 350, 2.5, 141, 1133, 0, 0, 0.0046, 5.50, 0.36, 1.6, 5.0 },            // tuba (BB-flat)
    // a cornett in A, of wood, with finger holes: the flugelhorn's numbers (nothing was fitted to one) in a thin cone that
    // hardly blares, its cutoff its holes', a mouthpiece like an acorn's cup, high and small, and half the breath
    { 116.54, 0, 0, 57, 86, 6, false, 1500, 1250, 1.6, 272, 9790, 0, 0, 0.0036, 1.48, 0.50, 0.7, 5.6 },
};
constexpr int CORNETT = 5;
inline int like(int model) { return model == CORNETT ? 1 : model; }

// the bells' radii (m: typical catalogue bells, trumpet 12.4 cm across, flugelhorn 15, trombone 21.6, horn 31, tuba 43).
// How much the bell's beaming lifts the highs toward the listener (as a ratio, at most) is fitted: FitTables.h BRASS_BEAM
constexpr radiation::Table CORNETT_RAD = { 4, .9f, { { 1, 260.f, -3.f, .7f }, { 2, 5200.f, -7.f, .7f }, { 0, 900.f, 4.f, 1.f }, { 0, 2100.f, 4.f, 1.1f } } };
const double BELL_R[6] = { 0.062, 0.076, 0.108, 0.155, 0.215, 0.013 };
#ifdef BRASS_FIT
#define HVN float(brassFitHvn)
#else
constexpr float HVN = 0.15f;
#endif

// the operator's memory: the bore (up to 2040 samples a round trip at the model's own rate) and the two sections of
// the steepening, 128 each (two, not four: a fifth less to run a sample, the brassiness within 0.3 of four's, 9.5)
const Line BORE { 0, 2047 };
constexpr double STOP_S = 0.025; // (the tongue's travel as it stops a note, seconds)
constexpr int NSEC = 2;         // the sections
const Line NL[NSEC] = { { 2048, 127 }, { 2176, 127 } };
const Line HALL { 2304, 1023 }; // 1024-sample acoustic bell-hall early reflection field (free tail of m.buf[0..4095])
constexpr int NLD = 32;         // each section's own delay (samples), its pressure's push taken about it
constexpr double MAXD = 1990;   // the longest bore read

// a complex number, for the bore's response (the tuning: at a note's start or a change of fingering, not a sample)
struct Cx { double re, im; };
inline Cx operator*(Cx a, Cx b) { return { a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re }; }
inline Cx operator+(Cx a, Cx b) { return { a.re + b.re, a.im + b.im }; }
inline Cx operator-(Cx a, Cx b) { return { a.re - b.re, a.im - b.im }; }
inline Cx operator/(Cx a, Cx b) { const double d = b.re * b.re + b.im * b.im; return { (a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d }; }

// a first-order all-pass (a + 1/z) / (1 + a/z), its corner by the bilinear transform
struct Ap1 {
    float a = 0, x1 = 0, y1 = 0;
    void set(double f, double fs) { const double t = s88m::tan(PI * (f < fs * 0.45 ? f : fs * 0.45) / fs); a = float((t - 1) / (t + 1)); }
    float run(float x) { const float y = a * x + x1 - a * y1; x1 = x; y1 = snap0(y); return y1; }
    Cx resp(Cx z1) const { return (Cx { double(a), 0 } + z1) / (Cx { 1, 0 } + Cx { double(a), 0 } * z1); }
};
inline Cx bqResp(const Biquad& q, Cx z1, Cx z2) {
    return (Cx { q.b0, 0 } + Cx { q.b1, 0 } * z1 + Cx { q.b2, 0 } * z2) / (Cx { 1, 0 } + Cx { q.a1, 0 } * z1 + Cx { q.a2, 0 } * z2);
}

// No two notes start alike. In played phrases the time a note takes to come varies by half an octave on a trombone and more than one
// on a horn, and its first 50 ms are 2 to 6 dB brighter or duller; ours were within a quarter of an octave and 1.4 dB. The breath comes
// sooner or later, and with it goes how surely the player has the note in the mouth before it sounds. By horn (the trumpets' and the
// cornett's were heard and approved as they are, and the trombone's lost, heard blind): how far notes differ, how much later than it is set to one comes on the whole, and the
// latest, in octaves. A horn's and a tuba's come in half the time ours took, so theirs go to the quick side; a short low note that came
// late was over before it had a pitch, and only its air was heard
struct Own { float apart, later, latest; };
constexpr Own OWN_START[5] = { {}, {}, {}, { 1.2f, -.6f, .5f }, { .8f, -.8f, 0 } };
// A note ends where it was played. As the breath left them the lips let every note fall 15 to 35 cents, the same rubbery bend on each;
// a recorded trombone ends 5 cents up, a tuba 4 down, a horn 10 up. How much shorter the bore is by the time the note is let go
constexpr float ENDS[5] = { 0, 0, .012f, .016f, .019f };
struct Brass {
    const HornDef* h = nullptr;
    // K: samples of the engine's to one of the model's (a long bore at a high rate); N: of the model's to one of its
    int model = 0, K = 1, sub = 0, N = 1;
    double fs = 48000;               // the model's own rate
    float T = 1.f / 48000;
    int w = 0;
    // the breath's envelope (the operator's: its attack the lungs, its release the breath let go)
    int stage = 0;
    float env = 0, eA = 0, eD = 0, eS = 1, eR = 0;
    float ends = 0; // (ENDS, by PLAYER)
    float rise = 0; // this note's own start: octaves by which its breath comes slower than it is set to (OWN_START)
    double t = 0, tn = 0;
    bool held = true, stopped = false;
    // the player's controls, targets set a block and followed a sample
    float pmT = 0, pm = 0, flT = 0, fl = 0, hvT = 0, hv = 0;
    float vel = 1, tongue = 0, tau = 0, tauT = 0, tauK = 0, accent = 0, stopR = 0;
    double tHold = 0, flPh = 0;
    // the lips: opening x (mm) now and a sample ago; their resonance (rad a sample, squared), damping, rest opening and
    // give (mm a kPa); the slit's scale; the resonance's target and where it is (Hz)
    float lipQ = 3, x = 0, x1 = 0, om2 = 0, qh = 0, x0 = 0, kap = 0, zeta = 1, lipHz = 100, lipHzT = 100, kLip = 0.01f, kCtl = 0.01f;
    // the lips' second mode (inward striking: the mouthpiece's pressure parts it), its opening, its resonance over the
    // outward one's (a ratio), its give (mm a kPa)
    float meet = 3; // (how soon the flesh takes hold as they meet, 1 / mm)
    float y = 0, y1 = 0, r2 = 1.3f, kap2 = 0;
    // a slur's flick: the lips' resonance thrown past the new slot and let back (a fraction, signed), and its decay
    float kick = 0, kickK = 0;
    // (and the air lost at the valves as they move, a share of what comes back, and its fading)
    float lose = 0, loseK = 0, lost = 0, lostK = 1, gainT = 1, nlKT = 0; // (lost: that air as it is felt: a valve takes a few ms, and lost at once every slur clicked)
    // the note meant, in the player's mouth as it starts (Reed.cpp the same): its size, fading, phase and step
    float lead = 0, leadK = 0, leadP = 0, leadW = 0;
    // the bore's ring once the note is let go: a slack lip takes it in, an e-fold each 60 ms (stopped by shut, hard
    // lips the horn sang on for a third of a second); how far let go, its rate, what a trip round then keeps
    float off = 0, offK = 0, offG = 1;
    // the mouthpiece (trapezoidal): the cup's pressure, the throat's flow, the last flow in and wave arriving
    float pc = 0, ut = 0, u1 = 0, q1 = 0, al = 0, be = 0;
    // the bore: the main tap (samples), a change of fingering's tap and how far over (valves), the half-valve's tap
    double dA = 100, dB = 100, dH = 100, dT = 100;
    float hX = 0, hXk = 0.01f, kSlide = 0.01f;
    bool moving = false, queued = false;
    double tubing = 1;
    // the reflection at the bell (the cutoff, the low cut under the second resonance, the dispersion) and the walls
    Biquad bellLp, cut;
    Ap1 ap0, ap1, ap2;
    WallLoss loss;
    float g = 0.99f, rel = 1, relG = 1, q = 0;
    // the steepening: the pressure's push a section (samples a kPa), each section's last delay
    float nlK = 0, nlD[NSEC] = {};
    float areaP = 1; // (the lips' open area against their opening, a power: FitTables.h BRASS_AREAP, docs/FIT.md)
    // the parts THE FIT asked for (docs/WIND.md 10): the embouchure's closing push (a share of the mouth pressure the
    // lips are held shut against, growing with the breath: they close for part of each cycle when loud), the breath
    // that leaks past the lips (its noise not the tone's), the ear that holds the pitch and how hard it lips, and the
    // radiation's slope under the bell's cutoff (and its two one-poles' states)
    float closeK = 0, leakK = 0, holdK = 0, holdC = 0, earErr = 0, radS = 0, rA = 0, r1x = 0, r1y = 0, r3x = 0, r3y = 0;
    PitchEar ear;
    Biquad leakBp;
    // the note: its key and pitch at the start, the fingering (slot, semitones of valve or slide), the tuned pitch
    int note0 = 60, note = -1, slot = 2, vSemis = 0;
    double size = 1; // (the horn against its family's: Family.h)
    double hz0 = 440, keyHz = 440, tunedHz = 0, fOpen = 116.54, fsV = 48000;
    double steady = 0, set = 0, began = 0; // (the cents its loudness moves it, taken as the note starts; what it was last set for, and at the start)
    double refHz = 0, refTau = 0; // (the last full search of the bore: where, and the delay its filters add)
    int refSlot = 0;
    float side = 0; // (the horn's B-flat side: 1)
    // a run (the cornett): its notes share a breath. run 1 in the quickest passage, 0 for a note by itself; flow the breath
    // the phrase is blown with, which a single note hardly moves; late the samples the fingers are behind; off the pitch the
    // new note begins at (a share) and how that goes; notes so far, and the dice
    uint32_t played = 0;   // (the engine's count of the notes this breath has had: Kinds.h)
    float tauOff = 0; double bloomAt = 0;
    float run = 0, flow = 0, nudge = 1, settle = 0, settleK = 0;
    int late = 0;
    uint32_t notes = 0, seed = 1;
    // what leaves: the bell's high-pass, the mute (or the horn's hand), a DC blocker, the level
    float dcX = 0, dcY = 0, dcR = 0.999f, gain = 1, o0 = 0, o1 = 0;
    Biquad bellHp, m1, m2, m3;
    float dB0 = 1, dB1 = 0, dA1 = 0, dX = 0, dY = 0; // (the bell's beaming toward the listener: a first-order shelf)
    bool muted = false;
    float mG = 1;
    int mute = -1, quiet = 0; float lift = 0; // (lift: how far a plunger is off the bell)
    bool refit = false;
    float scoop = 0;
    float sr = 48000, airK = 0.015f;
    // Acoustic bell-cavity warmth + early-reflection hall chamber + organic breath/vibrato phrasing
    Biquad bodyPk;
    float hallLp = 0, vibPh = 0, driftPh = 0, dynNl = 1;
    float life = 1, lifeD = 0, swell = 1, swellD = 0; // (the slow parts now, and their steps a sample)
    uint32_t slowN = 0, own = 0; float alive = 0, vibRate = 1, vibDeep = 1, sway[3] = { 1, 1, 1 }; double vibWait = .22; // (the player's: Touch.h)
    Rng rng;
    Biquad airBp, leakLp;
    radiation::Radiator radi; // (what the bell sends to the listener, by frequency)
    float hall = 1;
    Players section; // (PLAYERS: the others on the line)
    // ---- on the Table (Deeds.h): what hands have done to it. Nothing of this is touched while `deeds` is null
    const Deeds* deeds = nullptr;
    Walls walls {};
    int shook = 0;
    double by = 0, byT = 0;         // how much longer the trip round is than the player means it to be (samples)
    float small = 1, wall = 0, wallK = 0, rough = 0, shut = 0, shutT = 0, wetLp = 0; // the far end closed by water; what comes through that
    double heldHz = 0, heldTrip = 1; // the resonance the lips have hold of when it is not the player's, the trip round then, and the note they took it for
    int slotOf = -1; bool walled = false, wasWalled = false;
};
static_assert(sizeof(Brass) <= stateBytes, "the brass's state fits an operator's");

// ---- the bore's tuning: the lips see the mouthpiece and, through its throat, the bore: Z = 1 / (s C + 1 / (s M + Zb)),
// Zb = (1 + L) / (1 - L), L the loop (the bell's reflection over the line's delay). Its peak near the slot is found and
// the line's delay set so it lies on the note (three passes). s by the bilinear transform, so this is the model's own
struct Tune { const Brass* S; double C, M; };
Cx reflAt(const Brass& S, double wv) {
    if (S.walled) return Cx { .965, 0 }; // (its end stands in water)
    const Cx z1 { s88m::cos(wv), -s88m::sin(wv) }, z2 { s88m::cos(2 * wv), -s88m::sin(2 * wv) };
    Cx r = bqResp(S.bellLp, z1, z2) * bqResp(S.cut, z1, z2) * S.ap0.resp(z1) * S.ap1.resp(z1) * S.ap2.resp(z1);
    const double b = double(S.loss.b);
    r = r * (Cx { double(S.loss.g) * (1 - b), 0 } / (Cx { 1, 0 } - Cx { b, 0 } * z1));
    return r * Cx { -double(S.g), 0 };
}
double zAt(const Brass& S, double f, double D, double C, double M) {
    const double wv = 2 * PI * f / S.fsV;
    const Cx L = reflAt(S, wv) * Cx { s88m::cos(wv * D), -s88m::sin(wv * D) };
    const Cx Zb = (Cx { 1, 0 } + L) / (Cx { 1, 0 } - L);
    const Cx s { 0, 2 * S.fsV * s88m::tan(wv / 2) };
    const Cx Z = Cx { 1, 0 } / (s * Cx { C, 0 } + Cx { 1, 0 } / (s * Cx { M, 0 } + Zb));
    return Z.re * Z.re + Z.im * Z.im;
}
// the loop's delay (samples, the sections' own included) that puts the bore's resonance n on f
double tuneBore(const Brass& S, double f, int n, double C, double M) {
    const int nn = n < 2 ? 2 : n;          // (a pedal: the second resonance on its octave)
    const double ft = f * nn / (n < 1 ? 1 : n);
    const double wv = 2 * PI * ft / S.fsV;
    const Cx R = reflAt(S, wv);
    double D = (2 * PI * nn + s88m::atan2(R.im, R.re)) / wv; // (the loop's phase whole at the slot: the harmonic branch)
    for (int pass = 0; pass < 3; ++pass) {
        // the peak between the neighbouring slots: a grid, then a golden section about the best of it
        const double lo = ft * (nn - 0.42) / nn, hi = ft * (nn + 0.42) / nn, r = s88m::log(hi / lo);
        int best = 0;
        double bv = -1;
        for (int i = 0; i <= 12; ++i) { const double v = zAt(S, lo * s88m::exp(r * i / 12), D, C, M); if (v > bv) { bv = v; best = i; } }
        double a = s88m::log(lo) + r * (best - 1) / 12, b = s88m::log(lo) + r * (best + 1) / 12;
        const double gr = 0.6180339887498949;
        double c = b - gr * (b - a), d = a + gr * (b - a), fc = zAt(S, s88m::exp(c), D, C, M), fd = zAt(S, s88m::exp(d), D, C, M);
        for (int i = 0; i < 14; ++i) {
            if (fc > fd) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = zAt(S, s88m::exp(c), D, C, M); }
            else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = zAt(S, s88m::exp(d), D, C, M); }
        }
        const double fp = s88m::exp((a + b) / 2);
        D *= fp / ft;
    }
    return D;
}

// the fingering for a pitch: the slot (the resonance it sounds on) and the semitones the valves or the slide add,
// fewest valves first, the out-of-tune slots (7, 11, 13, 14) and the pedal last
void finger(const HornDef& h, double f, double fOpen, int& slot, int& semis) {
    double best = 1e9;
    slot = 2; semis = 0;
    for (int n = 1; n <= 16; ++n) {
        const double st = 12 * s88m::log2(n * fOpen / f); // (semitones to lower the open slot n to f)
        const int v = int(st + (st >= 0 ? 0.5 : -0.5));
        if (v < 0 || v > h.maxV || std::fabs(st - v) > 0.6) continue;
        const double pen = v + (n == 7 || n == 11 ? 3 : n >= 13 ? 1.5 : 0) + (n == 1 ? 8 : 0) + std::fabs(st - v);
        if (pen < best) { best = pen; slot = n; semis = v; }
    }
    if (best > 1e8) { // (outside the horn: the nearest slot, the valves at an end)
        const double n = f / fOpen;
        slot = n < 1 ? 1 : n > 16 ? 16 : int(n + 0.5);
        const double st = 12 * s88m::log2(slot * fOpen / f);
        semis = st < 0 ? 0 : st > h.maxV ? h.maxV : int(st + 0.5);
    }
}

#include "BrassTune.h"
// a louder wave is a steeper one and comes round sooner: 10 to 20 cents sharp from soft to loud, which a player lips back.
// The cents each horn moves, a + b * effort (1: a full fortissimo), low, middle and top of its range (measured through the
// whole engine at four breaths and three touches; the cornett keeps within 3 and has none)
constexpr float STEADY[6][2][3] = {
    { { -13.f, -10.7f, -12.f }, { 18.8f, 18.2f, 18.3f } },
    { { -12.4f, -6.07f, -9.92f }, { 21.5f, 8.49f, 16.3f } },
    { { -5.61f, -8.53f, -0.224f }, { 14.9f, 24.f, 1.5f } },
    { { -22.3f, -14.5f, -3.74f }, { 37.4f, 27.3f, 7.53f } },
    { { -15.4f, -2.92f, -2.47f }, { 26.1f, 6.3f, 4.65f } },
    { { 0, 0, 0 }, { 0, 0, 0 } } };
// the table at d semitones over the model's lowest note, between its columns
inline double tabAt(const float (&t)[5][TAB_N], int model, double d) {
    const double dd = d < 0 ? 0 : d > TAB_N - 1 ? TAB_N - 1 : d;
    const int j = dd >= TAB_N - 1 ? TAB_N - 2 : int(dd);
    return t[model][j] + (t[model][j + 1] - t[model][j]) * (dd - j);
}
inline float rate(double secs, double fs) { return float(1 - s88m::exp(-1 / (secs * fs))); }

// A NOTE IN A RUN. A cornett's fast notes were each a whole new start: the same air lost, the same flick of the lips, the same
// bloom, twelve times a second. A player blows through them. The quicker they come the less each is started, and they are
// uneven the way a hand and a beat are: leant on where the beat falls, a little more going up than coming down, the fingers a
// few thousandths of a second behind. How uneven is a guess, kept small.
void inRun(Brass& S, const Ctl& c, int was, const wind::Touch& u) {
    ++S.notes;
    S.run = u.run;
    const float lean = !c.running ? 0.f : u.weight > .9f ? 1.f : u.weight > .7f ? .3f : -.45f;
    const float up = c.note > was ? 1.f : c.note < was ? -1.f : 0.f;
    S.nudge = 1 + S.run * (.035f * lean + .018f * up + .03f * u.toss(1));
    S.late = int(S.fs * S.run * .0045 * double(1 + .9f * u.toss(2) - .7f * lean));
    if (S.late < 0) S.late = 0;
    S.settle = S.run * (.0016f * -up + .0022f * u.toss(3)); // (up to 6 cents, gone in a tenth of a second)
    S.settleK = float(s88m::exp(-1 / (.03 * S.fs)));
}

// WHAT HANDS HAVE DONE TO IT (Deeds.h). The player has tuned the horn to the note, above; now the tubing is as the hand has it. The
// trip round is longer or shorter by what the slide, the water and a part taken off make of it. The lips keep hold of a resonance while the
// slide moves under them, as a player does who smears; a new note takes the resonance nearest to what is written.
void handled(Brass& S, const Deeds& d, bool first, double, double lr0, double size, double target, bool fresh) {
    const double whole = S.dT + NSEC * NLD, keep = std::clamp(double(d.keep), .12, 1.);
    double trip = whole;
    if (d.slide >= 0) trip *= s88m::pow(2.0, (double(d.slide) - S.vSemis) / 12);
    trip = trip * keep - 2 * double(d.shorter) * .01 / C_AIR * S.fsV;
    S.byT = std::clamp(trip, 12. + NSEC * NLD, MAXD + NSEC * NLD - 4) - whole;
    if (first) S.by = S.byT;
    S.shutT = clip(d.shut, 0, 1);
    S.wallK = d.stuck ? 0.f : float(2 * PI * 12 / S.fsV);
    if (first) S.shut = S.shutT;
    if (d.mouth > 0) { // the end of a tube no wider than a finger: it turns nearly all of it back, and sends little out
        const double fEnd = C_AIR / (2 * PI * .01 * double(d.mouth)) * .6;
        S.bellLp.lowpass(std::min(fEnd, .42 * S.fsV), .7, S.fsV);
        S.ap1.set(.42 * S.fsV, S.fsV); S.ap2.set(.42 * S.fsV, S.fsV);
        S.cut.set(1, 0, 0, 1, 0, 0);
    }
    // A severed tube has lost its flare. A pinch leaves less still.
    // A removed section can still be played close to its open end.
    S.small = d.mouth <= 0 ? 1.f : d.horn ? float(.09 * keep) : .25f;
    // The lips go to a resonance that is there. Where they are is not worked out but looked up, in what the mouthpiece sees of the
    // tube as it now is (zAt): a new note takes the peak nearest to what is written, and one that is held goes with its own
    S.walled = S.shutT > .5f;
    if (S.slot >= 1 && (S.walled || std::fabs(trip / whole - 1) > 1e-4)) {
        const bool goes = S.slotOf == S.note && !fresh && S.heldHz > 0 && S.wasWalled == S.walled;
        const double from = goes ? S.heldHz * S.heldTrip / trip : target;
        if (!goes || std::fabs(trip - S.heldTrip) > .05) {
            const double C = 1 / (2 * S.fsV * double(S.al)), M = 1 / (2 * S.fsV * double(S.be)), step = goes ? .03 : .12;
            const int low = goes ? 5 : 75, far = goes ? 5 : 220; // (nine semitones down and two octaves up, or a little about where it was)
            double best = 1e9, found = from, z0 = 0, z1 = 0;
            for (int i = -low; i <= far; ++i) {
                const double z2 = zAt(S, from * s88m::exp2(i * step / 12), trip, C, M);
                if (i > -low + 1 && z1 > z0 && z1 >= z2) {
                    const double off = (i - 1 + .5 * (z0 - z2) / (z0 - 2 * z1 + z2)) * step;
                    if (std::fabs(off) < best) { best = std::fabs(off); found = from * s88m::exp2(off / 12); }
                }
                z0 = z1; z1 = z2;
            }
            S.heldHz = found; S.heldTrip = trip; S.slotOf = S.note; S.wasWalled = S.walled;
        }
        S.lipHzT = float(std::clamp(lr0, .6, 1.1) * S.heldHz / size);
        if (first) S.lipHz = S.lipHzT;
    } else S.slotOf = -1;
    S.walls.set(d, S.dT + S.byT, 0, keep, size, S.fsV);
}

void control(Mem m, const Ctl& c, bool first, int model) {
    Brass& S = state<Brass>(m);
    const Op& o = *c.op;
    if (first) {
        S.model = model;
        S.refit = newBrass(model,o.sub,o.snap);
        S.h = S.refit ? &HORNS[model] : &legacyHorns[model];
        S.sr = float(c.sr);
        // (the key's own pitch, the operator's tuning in it: a wheel already pushed or a glide under way as the note starts
        // is a bend of it, not another key; a song's scale puts its keys elsewhere, and then they are where they sound)
        const double even = 440 * s88m::pow(2.0, (c.note - 69) / 12.0) * (c.key > 0 ? c.hz / c.key : 1);
        S.hz0 = std::fabs(s88m::log2(c.hz / even)) < 1.1 ? even : c.hz;
        S.note0 = c.note;
    }
    // A part changes a fitted number by a ratio. Keep the reference
    // fingering and its tuning tables indexed by the original key.
    HornDef H = *S.h;
    const auto* map = c.deeds ? c.deeds->horn : nullptr;
    double rim = BELL_R[model];
    if (map) {
        H.len *= map->length;
        H.kLoss *= map->loss;
        H.fPop *= map->pop;
        H.width *= map->width;
        rim *= map->rim;
    }
    // ---- past the ends of its range the next size of the family carries on (Family.h): the note at the end, on a horn
    // `size` times as long, so everything below is worked out at a rate that much higher and the lines hold it
    // (the tuba's second resonance is weak, and an echo of it takes a twentieth of a second: under B1, where the third runs out of valves,
    // a note blew air for a tenth to a quarter of a second before it had a pitch, or never found one. So the longer tuba begins there,
    // with the bell of this one)
    const double beyond = wind::familySize(c.note, H.lo, H.hi), size = model == 4 ? wind::familySize(c.note, 35, H.hi) : beyond;
    if (first || size != S.size) {
        S.size = size;
        // the model's own rate: the horn's design rate under 75 kHz, and the longest bore inside its line
        const double dMax = c.sr * size / (H.fOpen * s88m::pow(2.0, -(size > beyond ? 7 : H.maxV) / 12.0)); // (six valves on the third resonance, and a bend)
        int K = 1;
        while (c.sr / K > 50000 || c.sr * size / K > 75000 || dMax / K > MAXD - NSEC * NLD - 8) ++K;
        const int N = K == 1 && c.sr * size < 20000 ? 2 : 1; // (a horn this short is worked out twice a sample)
        if (first || K != S.K || N != S.N) { S.K = K; S.N = N; S.fs = c.sr * N / K; S.T = float(1 / S.fs); S.sub = 0; }
        S.radi.set(model == CORNETT ? CORNETT_RAD : S.refit ? radiation::OPEN_BRASS[model] : radiation::BRASS_RAD[model], S.fs * beyond);
        S.mute = -1; // (the mutes' filters are the horn's size too)
    }
    // the fitted constants (FitTables.h, docs/FIT.md): lines over the range, read at the key sounding
    const double fx = double(c.note - H.lo) / double(H.hi - H.lo);
    const auto fit = [&](const fitted::Line (&t)[5]) { return fitted::at(t[like(model)], fx); };
    const bool refit = S.refit;
    const int row = brassRow(model,o.sub,o.snap);
    const bool section = row == 13;
    const auto& stroke = strokes[row];
    ::s88::touch::Dice dice(c.dice ^ 0x5ec2u);
    const float player = refit ? clip(c.touch,0,1) : 0;
    const float timing = player * dice.throw_() * stroke.timeSD;
    const float color = player * dice.throw_() * stroke.edgeSD;
    const float level = player * dice.throw_() * stroke.levelSD;
    const float pitch = player * dice.throw_() * stroke.pitchSD;
    const double fPm = FITP("pm", fit(fitted::BRASS_PM)), fSteep = FITP("steep", refit ? stroke.drive * (1 + .35 * color) : fit(fitted::BRASS_STEEP));
    const double fPop = FITP("pop", fit(fitted::BRASS_POP)), fLipQ = FITP("lipq", fit(fitted::BRASS_LIPQ));
    const double fWidth = FITP("width", fit(fitted::BRASS_WIDTH)), fBeam = FITP("beam", fit(fitted::BRASS_BEAM));
    const double fHp = FITP("hp", fit(fitted::BRASS_HP)), fAir = FITP("air", fit(fitted::BRASS_AIR));
    const double fHold = FITP("hold", fit(fitted::BRASS_HOLD)), fAccent = FITP("accent", fit(fitted::BRASS_ACCENT));
    const double fLenV = FITP("lenv", fit(fitted::BRASS_LENV));
    S.areaP = float(FITP("areap", fit(fitted::BRASS_AREAP)));
    const double fClose = FITP("close", fit(fitted::BRASS_CLOSE)), fLeak = FITP("leak", fit(fitted::BRASS_LEAK));
    const double fLipHold = FITP("liphold", fit(fitted::BRASS_LIPHOLD)), fRadS = FITP("rads", fit(fitted::BRASS_RADS));
    const double fPmV = FITP("pmv", fit(fitted::BRASS_PMV)), fLvlV = FITP("lvlv", fit(fitted::BRASS_LVLV)), fEdge = FITP("edge", refit ? 0. : fit(fitted::BRASS_EDGE));
    S.airK = float((refit ? .003 : .015) * fAir);
    // fs: the rate the horn is designed at (its filters, its bore); fsR the model's own (the player's times, the mute)
    const double fsR = S.fs, fs = fsR * size;
    S.fsV = fs;
    S.kCtl = rate(0.007, fsR); S.kLip = rate(0.004, fsR);
    S.dcR = float(s88m::exp(-2 * PI * 8 / fsR)); S.relG = float(s88m::exp(-1 / (0.03 * fsR)));
    // ---- the breath's envelope: the operator's own (the model shapes its loudness: Kinds.h done)
    const Breath breath = breathOf(c);
    S.eA = float(breath.a < 1 ? 1 : breath.a) / 1000;
    if (S.rise != 0) S.eA *= float(s88m::exp2(double(S.rise)));
    S.eD = float(breath.d < 1 ? 1 : breath.d) / 1000;
    S.eS = clip(breath.s / 100, 0, 1);
    S.eR = float(breath.r < 5 ? 5 : breath.r) / 1000;
    const bool wasHeld = S.held;
    S.held = c.held;
    const float TG = c.tongue >= 0 ? c.tongue : clip(o.cons / 100, 0, 1);
    tongueGesture(S, c.tongue, first, fsR);
    if (!wasHeld && S.held && !first) { S.stopped = false; S.tauT = 0; }
    // (tongued again on the same breath. By the engine's count, not by the key having been seen to come up: a note's end and
    // the next one's start can fall on one sample, and then the two were one long note)
    const wind::Tonguing* how = o.sub > 0 && model == 2 ? nullptr : wind::tonguingOf(true, model);
    const bool light = !first && c.struck && c.played != S.played && how != nullptr;
    S.played = c.played;
    // (a tongued player, TONGUE 50 and over (Bore.h STOP_TG), stops the note with the tongue: it closes the lips' opening over its travel, 25 ms, not at
    // once, so the flow falls and the bore rings down; shut in 4 ms, as it was, the flow's step clicked: docs/WIND.md 10.0)
    if (wasHeld && !S.held && !first && TG >= STOP_TG) { S.stopped = true; S.tauT = 1; S.stopR = float(1 / (STOP_S * fsR)); }
    // ---- the note: the key's pitch (at the start, the operator's tuning in it), and what bends it
    const double hz = (c.hz < 12 ? 12 : c.hz > 8000 ? 8000 : c.hz) * size;
    S.keyHz = S.hz0 * s88m::pow(2.0, (c.note - S.note0) / 12.0) * size;
    const bool slur = !first && c.note != S.note;
    const int was = S.note;
    // the horn's side: B-flat over its split, F under (a thumb valve, as a double horn's)
    const bool bSide = H.fOpenB > 0 && c.note >= H.splitKey;
    const double fOpen = bSide ? H.fOpenB : H.fOpen;
    // ---- the fingering: on a new note or a slur
    // A bend is the tubing, on every horn: the trombone's slide, and on a valved horn a tuning slide as long as it takes.
    // Lips alone move a valved horn's note half a semitone and then drop off the slot, so a wheel never got there
    const double target = map ? hz / map->length : hz;
    if (first || slur || fOpen != S.fOpen) {
        int n, v;
        finger(H, S.keyHz, fOpen, n, v);
        S.slot = n; S.vSemis = v; S.fOpen = fOpen;
        S.note = c.note;
    }
    if (first) { S.seed = c.gesture(); S.flow = clip(c.vel, 0, 1); S.nudge = 1; }
    if (first || light) {
        const float before = S.rise;
        const Own& own = OWN_START[S.model < 5 ? S.model : 0];
        S.rise = c.touch > 0 ? std::min(own.latest, std::min(1.5f, c.touch) * (own.later + own.apart * ::s88::touch::Dice(c.dice ^ 0x71c3u).throw_())) : 0.f;
        S.eA *= float(s88m::exp2(double(S.rise - before)));
    }
    if (refit) {
        S.eA *= stroke.attack * float(s88m::exp2(timing));
        S.scoop = .021f * (stroke.scoop - .6f) * (1 + timing);
    }
    // How a player holds the note (PLAYER). A trumpet's vibrato waits, and has a depth and a pace of its own each time; a trombone, a
    // horn and a tuba in an orchestra are held almost straight
    static constexpr float SHAKES[6] = { .7f, .7f, .35f, .3f, .3f, .7f };
    if (S.own == 0) S.own = c.dice | 1;
    const float loose = model == CORNETT ? 0.f : c.touch; // (the cornett is as it was heard and approved)
    S.alive = model == CORNETT ? .2f * c.touch : std::min(1.5f, loose);
    S.vibWait = loose > 0 ? double(c.shakeWait) : .22; S.vibRate = loose > 0 ? c.shakeRate : 1.f; S.vibDeep = 1 + std::min(1.f, loose) * (c.shakeDeep * SHAKES[S.model] - 1);
    wind::Touch touch;
    if (light || (slur && model == CORNETT)) {
        touch = wind::touchOf(c, *how, S.tn, S.seed, S.notes + 1);
        inRun(S, c, was, touch);
        // (a crescendo takes the breath with it, over several notes: not each note its own brightness. As far as there is any of
        // the breath left: after a gap it is the new note's)
        S.flow += (1 - .75f * S.run * (light ? clip(2 * S.env, 0, 1) : 1.f)) * (clip(c.vel, 0, 1) - S.flow);
    } else if (slur) S.nudge = 1;
    // ---- the bell, the walls and the mouthpiece (set a block; their response is the tuning's)
    const double fp = fOpen;
    S.bellLp.lowpass(H.fBell, 0.7, fs);
    { // the low cut at the open horn's pedal: the first resonance falls under it and is weak (a real horn's is)
        const double fc = fp * s88m::pow(2.0, -S.vSemis / 12.0), A = s88m::pow(10.0, -8.0 / 40), wv = 2 * PI * fc / fs;
        const double cw = s88m::cos(wv), a = s88m::sin(wv) / 6;
        S.cut.set(1 + a * A, -2 * cw, 1 - a * A, 1 + a / A, -2 * cw, 1 - a / A);
    }
    S.ap0.set(2, fs);
    S.ap1.set(bSide ? H.fdB : H.fd, fs);
    S.ap2.set(bSide ? H.fd2B : H.fd2, fs);
    S.loss.fit(H.kLoss * (bSide ? 0.8 : 1), target, target * 4 < fs * 0.4 ? target * 4 : fs * 0.4, fs);
    S.g = 0.995f;
    const double wh = 2 * PI * H.fPop * fPop, qPop = H.qPop, Mm = qPop / wh, Cm = 1 / (wh * qPop);
    S.al = float(1 / (2 * fs * Cm));
    S.be = float(1 / (2 * fs * Mm));
    // ---- how hard it is blown
    const float vel0 = model == CORNETT ? S.flow : clip(c.vel, 0, 1), under = vel0 < .13f ? .13f - vel0 : 0.f, vel = vel0 + .9f * under; // (the softest touch still speaks)
    const float B = clip(c.pos, 0, 1) * (0.65f + 0.35f * vel) * S.nudge;
    // Over a full fortissimo (a preset's BREATH 90, velocity 118) more breath drove the lips off their slot, a semitone
    // sharp and rough: a player's lips hold there and give no more, so past it the breath is heard as loudness and edge
    double effort = B * B * s88m::pow(0.7 + 0.3 * double(vel) / 0.79, fPmV), past = 1;
    { const double full = 0.478 * s88m::pow(1.053, fPmV), knee = 0.9 * full, room = 0.13 * full;
      if (effort > knee) { const double held = knee + room * (1 - s88m::exp(-(effort - knee) / room)); past = effort / held; effort = held; } }
    if (refit && model==0) effort *= 1 - .18 * clip((c.note-79.f)/5,0,1);
    // ---- the tables (BrassTune.h): the cents each note plays off its bore, and the lips' ratio that centres the slot
    // (read at the key, not at the pitch it is bent to: the slot stays the key's)
    const double dKey = 12 * s88m::log2(S.keyHz / (440 * s88m::pow(2.0, (H.lo - 69) / 12.0)));
    // WindBody.h rows 8..11 follow the reeds, in order of increasing tube length.
    double tCents = tabAt(TUNE, like(S.model), dKey) + (S.model == CORNETT ? fitted::keyAt(CORNETT_TUNE, 0, dKey) : FITP("tune", refit ? correction(row, c.note - (section ? 48 : H.lo), c.vel) + pitch : fitted::keyAt(fitted::BRASS_TUNE, S.model, dKey)));
    bool lipped = false;
    const bool lips = c.touch > 0 && S.model != CORNETT; // (a player's lips go with his breath through the note, not only as it starts, or every swell is sharp)
    if (first || slur || lips) {
        const auto& t = STEADY[S.model]; const double x = clip(float(fx), 0, 1) * 2, e = effort / (0.478 * s88m::pow(1.053, fPmV));
        const int j = x < 1 ? 0 : 1; const auto at = [&](const float (&l)[3]) { return l[j] + (l[j + 1] - l[j]) * (x - j); };
        const double now = refit ? 0. : FITP("steady", 1) * (at(t[0]) + at(t[1]) * e);
        if (first || slur) S.steady = S.set = S.began = now;
        else if (std::fabs(now - S.set) > .7) { S.set = now; lipped = true; S.steady = S.began + std::min(1.f, c.touch) * (1.1 + .8 * clip(float(fx * 5 - 4), 0, 1)) * (now - S.began); } // (the table is of whole notes; the top gives way sooner)
    }
    tCents += S.steady;
#ifdef BRASS_FIT
    if (brassFitTune > -1e8) tCents = brassFitTune;
#endif
    const double boreHz = target * s88m::pow(2.0, -tCents / 1200);
    // ---- tune the bore when the pitch it is to sound has moved (more than a cent)
    if (first || std::fabs(1200 * s88m::log2(target / (S.tunedHz > 0 ? S.tunedHz : 1))) > 1 || slur || lipped) {
        // (a small move of the slide, its vibrato: the loop's whole delay at the resonance scaled with the period, what
        // the filters add held; within 60 cents of the last full search this is within a cent of it, at a fortieth of
        // the cost)
        double D;
        const int nS = S.slot < 1 ? 1 : S.slot;
        if (!first && !slur && S.refHz > 0 && S.refSlot == S.slot && std::fabs(1200 * s88m::log2(boreHz / S.refHz)) < 60)
            D = nS * fs / boreHz - S.refTau - NSEC * NLD;
        else {
            const double Df = tuneBore(S, boreHz, S.slot, Cm, Mm);
            S.refHz = boreHz; S.refSlot = S.slot; S.refTau = nS * fs / boreHz - Df;
            D = Df - NSEC * NLD;
        }
        const double Dc = D < 3 ? 3 : D > MAXD ? MAXD : D;
        if (first) { S.dA = S.dB = S.dT = Dc; S.hX = 0; S.moving = S.queued = false; }
        else if (map && (map->length != S.tubing || S.queued || (S.moving && S.tubing != 1))) {
            // A hand on the ports is not a pitch bend. Finish reading
            // both taps before starting another fade, even on reversal.
            S.dT = Dc;
            S.queued = S.moving;
            if (!S.moving) {
                S.dB = Dc;
                S.hX = 0;
                S.moving = true;
            }
        } else if (H.slide || !slur) { // (the slide, or a bend, glides there; before the note has spoken it is simply there)
            S.dT = Dc;
            if (S.moving) S.dB = Dc;
            if (S.t < 0.03 && !slur) { S.dA = Dc; S.leadW = float(target / size / fsR); }
            // (past half a semitone the player leans on the note as it moves, as in a slur: the high slots lie closer
            // together than a wheel's travel, and the lips let the bore slide by and took the next one)
            const double moved = 12 * std::fabs(s88m::log2(target / S.tunedHz)), bent = 12 * std::fabs(s88m::log2(target / S.keyHz));
            if (!slur && bent > 0.5 && (!map || map->length == 1)) {
                S.lead = clip(S.lead + float(FITP("blead", 3) * moved), 0, float(FITP("bcap", 1.5))); S.leadW = float(target / size / fsR);
                S.leadK = float(s88m::exp(-1 / (FITP("bfade", .06) * fsR)));
            }
        }
        else if (std::fabs(Dc - S.dA) > 0.5) { // (a valve: the other path, crossfaded as the valve travels)
            if (S.moving) S.dA = S.hX < 0.5f ? S.dA : S.dB;
            S.dB = S.dT = Dc; S.hX = 0; S.moving = true;
        } else S.dA = S.dT = Dc;
        if (map) S.tubing = map->length;
        S.tunedHz = target;
    }
    S.hXk = rate(0.004, fsR); // (a valve travels in about 10 ms)
    // the slide: SLIDE quick (25 ms) to a smear (300 ms)
    const float SL = clip(c.posZ, 0, 1);
    S.ends = c.touch > 0 && S.model < 5 ? std::min(1.f, c.touch) * ENDS[S.model] : 0.f;
    S.offK = rate(0.015, fsR); S.offG = float(s88m::exp(-S.dA / fsR / 0.06));
    S.kSlide = rate(H.slide ? 0.025 * s88m::pow(12.0, double(SL)) : FITP("bglide", 0.012), fsR);
    // the half valve (VALVE): a second path a semitone longer (or shorter, if valve two is down), mixed in
    // Joined valves already supply the two delay taps and port loss.
    S.hvT = H.slide || map ? 0 : 0.5f * clip(c.posZ, 0, 1);
    S.dH = S.dA * (S.vSemis == 1 || S.vSemis == 3 || S.vSemis >= 5 ? s88m::pow(2.0, -1 / 12.0) : s88m::pow(2.0, 1 / 12.0));
    if (S.dH > MAXD) S.dH = MAXD;
    // ---- the player
    // LIP: the lips' resonance, on the slot at the middle, a slot down or up at the ends (a
    // bend is the tubing's, above; LIP past half a slot lets the note fall into the next, a fall or a doit)
    const float sOff = (clip(c.posY, 0, 1) - 0.5f) * 2;
    const double nl = S.slot + double(sOff) * (S.slot < 2 ? 0.5 : 1);
    const double fSlot = S.slot >= 1 ? boreHz / S.slot : boreHz;
    const double fRef = fp * 4; // (the fourth slot of the open horn: the lips' constants are set there and scaled)
    double lr0 = tabAt(LIPR, like(S.model), dKey);
#ifdef BRASS_FIT
    if (brassFitLipr > 0) lr0 = brassFitLipr;
#endif
    S.lipHzT = float((lr0 < 0.6 ? 0.6 : lr0 > 1.1 ? 1.1 : lr0) * fSlot * (nl < 0.6 ? 0.6 : nl) / size);
    // the ear: the note meant (the key's, as it is bent) heard
    // against the note sounding, and the lips' resonance moved against the error, holdK cents a cent, at most 150
    // (FitTables.h BRASS_LIPHOLD: 0 disables correction)
    // Let a deliberate lip bend choose another slot.
    // The section's players beat against one another without pitch correction.
    S.holdK = o.sub > 0 ? 0.f : float(fLipHold) * clip(2 - 12 * std::abs(sOff), 0, 1);
    if (S.holdK > 0) {
        if (first || slur) S.ear.reset();
        S.ear.set(target / size, fsR, 0.15);
        const float corr = clip(-S.holdK * S.earErr, -150, 150);
        S.holdC = corr;
        S.lipHzT *= float(s88m::pow(2.0, double(corr) / 1200));
    }
    // BREATH: the mouth pressure (none at none: under about BREATH 15 the lips do not speak), a player blows harder for
    // the higher slots
    S.closeK = float(fClose) * B; // (the embouchure holds the lips against this share of the mouth's push: more blown harder)
    S.leakK = float((refit ? 0. : .008) * fLeak * (model == CORNETT || S.mute == 4 ? .5 : 1)); // (a small cup, lips well sealed; and a plunger softens the tone, not the hiss beside it: a soft low note was half hiss)
    if (c.deeds) S.leakK *= c.deeds->hiss;
    const double up = s88m::pow(target / (fp * 4), 0.35);
    double upLo = 0.8; // (the low slots blown a little less: more, and the loudest breath tips them sharp off their slots)
#ifdef BRASS_FIT
    if (brassFitUp > 0) upLo = brassFitUp;
#endif
    S.pmT = float((H.pm * fPm * 1.4 * effort) * (up < upLo ? upLo : up > 2.2 ? 2.2 : up));
    S.flT = c.flutter >= 0 ? c.flutter : clip(o.breath / 100, 0, 1);
    S.hv = first ? S.hvT : S.hv;
    // the lips' rest opening and give: tighter (less) for the higher slots
    S.x0 = float(0.08 * std::sqrt(fRef / target));
    S.lipQ = float(10 * std::sqrt(target / fRef));
#ifdef BRASS_FIT
    if (brassFitQ > 0) S.lipQ *= float(brassFitQ);
#endif
    S.lipQ *= float(fLipQ);
    S.kap = float(0.16 * s88m::pow(fRef / target, 0.7));
    S.zeta = float(0.5 * H.width * fWidth);
    S.meet = float(0.25 / S.x0); // (all of its damping four rest openings in: see the contact, below)
    // the second mode: its resonance 1.15 times the first's (over the note: Newton et al. 2008 found it above the played
    // note, weaker), its give a fifth of the first's (set here: more lips a note further down, but past about 0.3 the
    // loudest breath tips a note off its slot, and the slot's upper edge holds on: no crack up)
    S.r2 = 1.15f; S.kap2 = 0.2f * S.kap;
#ifdef BRASS_FIT
    if (brassFitR2 > 0) S.r2 = float(brassFitR2);
    if (brassFitK2 > -1e8) S.kap2 = float(brassFitK2) * S.kap;
#endif
    // ---- the steepening: the push of a kPa over the horn's cylinder-equivalent length, in two sections (Hamilton and
    // Blackstock: dx/dt = c + beta u, beta = 1.2; u = p / (rho c), so a kPa moves the wave by L / c * 1.2 / 142 of its
    // travel), scaled by BRASS (50 the physics, 0 none, 100 twice). The share of the length that is cylinder-equivalent
    // (Pyle's B, under 1) is in HORNS. The length is the open horn's and the tubing its valves or
    // its slide add, which is cylinder (docs/FIT.md: the steepening grows with the length)
    const float BR = clip(o.damp / 50, 0, 2);
    // (fLenV 1: the added tubing counts in full. fSteep scales the shipped strength, bpot times 1.5: at 1 and with no
    // tubing counted this is the shipped value to the bit)
    const double lenV = fLenV == 0 ? H.len : H.len * s88m::pow(2.0, fLenV * S.vSemis / 12.0);
    S.nlKT = float(H.bpot * lenV / C_AIR * fs * 1.2 / 142 / NSEC * double(BR) * 1.5 * fSteep * s88m::pow(past, 0.8));
    if (first) S.nlK = S.nlKT;
    // ---- a new note: the tongue, the accent
    if (first) {
        S.vel = vel;
        S.tongue = TG;
        S.accent = float(0.3 * fAccent) * vel * TG;
        S.tau = S.tauT = TG > 0.05f ? 1.f : 0.f;
        S.tHold = (0.003 + 0.012 * TG * (1.2 - 0.6 * vel)) * fHold;
        S.tauK = rate(0.0008 + 0.008 * (1 - TG), fsR);
        if (refit) {
            S.tauK /= 1 + .6f * timing;
            S.accent *= 1 + color;
        }
        S.pm = 0;
        S.lead = float(FITP("lead", 1)) * clip(1.5f - 3 * std::abs(sOff), 0, 1); S.leadK = float(s88m::exp(-1 / (FITP("leadt", .11) * (size > 1 ? size : 1) * fsR))); S.leadP = 0; S.leadW = float(target / size / fsR);
        if (S.rise != 0) S.lead *= float(s88m::exp2(-.4 * double(S.rise)));
        S.lipHz = S.lipHzT;
        S.fl = S.flT;
        S.tn = 0;
    } else if (light) {
        // the tip of the tongue, on air that is still moving. Out of a run, or once the breath has begun to go, it is nearer a
        // start of its own, and the note blooms as a new one does
        const float own = std::max(1 - S.env, 1 - S.run);
        S.tn = 0; S.earErr = 0; S.tongue = TG;
        touch.shut += (.97f - touch.shut) * .5f * own; touch.off *= 1 + own;
        touchBreath(S, touch, fsR);
        S.bloomAt = S.t - .15 * double(1 - own);
        S.lead = std::max(S.lead, (.8f + .2f * own) * clip(1.5f - 3 * std::abs(sOff), 0, 1)); S.leadW = float(target / size / fsR);
        S.leadK = float(s88m::exp(-1 / ((.05 + .06 * double(own)) * fsR)));
        // The last note is still going round in the horn, under the new one: the lips caught between the two burble at half the
        // note. So the tongue stops most of it too
        S.lose = o.sub == 0 && model >= 2 && model <= 4 ? .97f : .88f;
        S.loseK = rate(2.4 / H.fOpen, fsR); S.lostK = rate(.003, fsR);
        if (slur) { S.kick = c.note > was ? .08f : -.08f; S.kickK = rate(.02, fsR); } // (and the fingers have moved under it)
    } else if (slur) {
        S.tn = 0;
        S.earErr = 0;
        // (the lips flick past the new slot and back, so the old one lets go: up for a slur up, down for one down)
        double kA = FITP("kick", 0.1), kT = FITP("kickt", 0.02);
#ifdef BRASS_FIT
        if (brassFitKick > -1e8) kA = brassFitKick;
        if (brassFitKickT > 0) kT = brassFitKickT;
#endif
        S.kick = float(c.note > was ? kA : -kA);
        S.kickK = rate(kT, fsR);
        S.lose = float(FITP("lose", 0.65)); S.loseK = rate(FITP("loset", 2.4 / H.fOpen), fsR); S.lostK = rate(FITP("lostt", .003), fsR);
        S.lead = float(FITP("slead", 1)) * clip(1.5f - 3 * std::abs(sOff), 0, 1); S.leadK = float(s88m::exp(-1 / (FITP("leadt", .11) * (size > 1 ? size : 1) * fsR))); S.leadW = float(target / size / fsR);
        if (model == CORNETT) { // (in a run the fingers lift and the air goes straight on; less lost than this and the old note hangs on, 60 ms of it)
            S.lose *= 1 - .34f * S.run; S.kick *= 1 - .3f * S.run; S.lead *= 1 - .15f * S.run;
        }
        // (a trombonist's legato: a soft tongue between the notes, less as the slide smears)
        if (H.slide && SL < 0.6f) { S.tau = 0.95f * (1 - SL / 0.6f); S.tauT = 0; S.tauK = rate(0.012, fsR); }
    }
    // ---- the mute (MUTE: open, straight, cup, harmon, a plunger) or the hand (the horn: out, in, stopped)
    const float MU = c.deeds && c.deeds->mute >= 0 ? c.deeds->mute : c.brassMute >= 0 ? c.brassMute : clip(o.snap / 100, 0, 1);
    // (a horn far above its range is short, and its own rate low: every filter stays under half of it)
    const double highest = .45 * fs;
    const auto hp = [fs, highest](Biquad& q, double f, double Q) { const double wv = 2 * PI * std::min(f, highest) / fs, cw = s88m::cos(wv), a = s88m::sin(wv) / (2 * Q);
        q.set((1 + cw) / 2, -(1 + cw), (1 + cw) / 2, 1 + a, -2 * cw, 1 - a); };
    const auto pk = [fs, highest](Biquad& q, double f, double Q, double db) { const double A = s88m::pow(10.0, db / 40), wv = 2 * PI * std::min(f, highest) / fs, cw = s88m::cos(wv), a = s88m::sin(wv) / (2 * Q);
        q.set(1 + a * A, -2 * cw, 1 - a * A, 1 + a / A, -2 * cw, 1 - a / A); };
    if (model == 3) {
        // the hand: the bell's top cut as it goes in (6 kHz out to 1.2 kHz in); stopped, at the end, the bell closed:
        // the low end thin and a metallic buzz near 3 kHz (Wolfe UNSW: stopping)
        if (MU > 0.85f) { hp(S.m1, 500, 0.7); pk(S.m2, 3000, 1.5, 14); S.mG = 0.4f; }
        else { S.m1.lowpass(6000 * s88m::pow(0.2, double(MU / 0.8f)), 0.6, fs); S.m2.set(1, 0, 0, 1, 0, 0); S.mG = 1; }
        S.m3.set(1, 0, 0, 1, 0, 0);
    } else {
        const int mu = MU < 0.25f ? 0 : MU < 0.5f ? 1 : MU < 0.75f ? 2 : MU < 0.92f ? 3 : 4;
        if (mu == 4) { // a rubber cup in the hand: shut on the bell, it lets a dull hum past; as it lifts the hum opens like a mouth
            const bool shut = !c.held || S.mute != 4;
            if (first || S.mute != 4) S.lift = 0;
            const double to = shut ? 0 : .62 + .38 * c.vel, slow = shut ? .05 : .11; // (a hand takes a tenth of a second)
            S.lift += float((to - S.lift) * (1 - s88m::exp(-double(std::max(c.n, 1)) / (slow * c.sr))));
            const double f = 480 * s88m::pow(3.6, double(S.lift));
            pk(S.m1, f, 2.4 - 1.2 * S.lift, 11 - 5 * S.lift); S.m2.lowpass(std::min(900 * s88m::pow(9., double(S.lift)), .4 * fs), .8, fs); hp(S.m3, 260 * (1 - .6 * S.lift), .7);
            S.mG = float(.20 + .42 * S.lift); S.mute = 4;
        }
        else
        if (mu != S.mute) {
            if (refit && model == 0)
                S.radi.set(mu == 3 ? radiation::MUTE_RAD[0] : radiation::OPEN_BRASS[0], S.fs * beyond);
            S.mute = mu;
            // (a mute takes the low end and adds a resonance between 1 and 3 kHz, Wolfe UNSW; the frequencies and levels
            // here are set for the kinds, not fitted: a straight mute's high-pass and its peak, a cup's band, a harmon's
            // one strong resonance. The cut begins at about 400 Hz: at 700 the lowest octave had no fundamental left; each 6 dB or more down on the open bell)
            if (mu == 0) { S.m1.set(1, 0, 0, 1, 0, 0); S.m2.set(1, 0, 0, 1, 0, 0); S.m3.set(1, 0, 0, 1, 0, 0); S.mG = 1; }
            if (mu == 1) { hp(S.m1, 380, 0.6); pk(S.m2, 1900, 1.2, 7); S.m3.lowpass(7000, 0.7, fs); S.mG = 0.4f; }
            if (mu == 2) { hp(S.m1, 350, 0.7); pk(S.m2, 1100, 1.5, 4); S.m3.lowpass(2200, 0.8, fs); S.mG = 0.46f; }
            if (mu == 3) { hp(S.m1, 420, 0.7); pk(S.m2, 1650, 3.5, 13); S.m3.lowpass(4500, 0.8, fs); S.mG = 0.26f; }
        }
    }
    // ---- what leaves: the power the bell does not turn back, |T|^2 = 1 - |R|^2: with R the bell's second-order
    // low-pass, T is the matching high-pass (the radiation is in the bell's cutoff, not a filter of its own)
    { const double wv = 2 * PI * std::min(H.fBell * fHp, highest) / fs, cw = s88m::cos(wv), a = s88m::sin(wv) / (2 * 0.7071);
      S.bellHp.set((1 + cw) / 2, -(1 + cw), (1 + cw) / 2, 1 + a, -2 * cw, 1 - a); }
    S.muted = model == 3 || S.mute > 0;
    { // the bell beams its highs forward: on its axis, where a listener (or a microphone) is, the pressure for a given
      // power rises as ka (a piston's directivity, 20 log ka: Kinsler et al.; Fletcher and Rossing 8) above ka = 1, a the
      // bell's radius. Up to ka = 4 (12 dB, the cap set here); the horn's bell faces away (none), the tuba's up (6 dB).
      // A mute radiates through its own small openings, so a muted bell does not beam (the mute's filters, open bell's)
      double fa = C_AIR / (2 * PI * rim), G = fBeam < 1 ? 1 : fBeam;
      // A tuba blown hard is 20 dB brighter over a kilohertz than one blown at ease (docs/WIND.md 21). These lips give a quarter of
      // that, so the rest is given here: the shelf goes on up with the square of the blow, and little under mezzo forte
      if (fEdge != 0) { const double blow = double(vel) / .63 * clip(c.pos, 0, 1) / .9; G = clip(float(fBeam * s88m::pow(10.0, fEdge / 20 * std::max(std::min(blow * blow, 2.4) - 1, -.3))), .1f, 64.f); }
      const double wa = 2 * fs * s88m::tan(PI * (fa < fs * 0.2 ? fa : fs * 0.2) / fs), K = 2 * fs;
      const double n0 = 1 + K / wa, n1 = 1 - K / wa, d0 = 1 + K / (G * wa), d1 = 1 - K / (G * wa);
      S.dB0 = float(n0 / d0); S.dB1 = float(n1 / d0); S.dA1 = float(d1 / d0);
      if (fEdge != 0) { // (and it tips, about the middle of the tone: no louder for being brighter)
          const auto at = [&](double g) { const double x = 450 / fa, y = x / g; return (1 + x * x) / (1 + y * y); };
          const float same = float(std::sqrt(at(1) / at(G))); S.dB0 *= same; S.dB1 *= same; } }
    S.airBp.bandpass(1800, 0.8, 1, fs);
    S.leakBp.bandpass(H.fBell, 0.5, 1, fs); S.leakLp.lowpass(3200, .7, fs); // (the leak's hiss: recorded, level from .5 to 2.5 kHz and gone by 8)
    // Per-horn acoustic bell-cavity resonance warmth (gives Trumpet/Flugel/Trombone/Horn/Tuba rich bronze body)
    static constexpr double BODY_HZ[6] = { 1120.0, 680.0, 520.0, 420.0, 215.0, 950.0 };
    static constexpr double BODY_Q[6]  = { 1.10,   0.95,  1.00,  0.90,  0.90,  1.30  };
    static constexpr double BODY_DB[6] = { 2.8,    3.2,   3.4,   3.5,   3.2,   4.0   };
    pk(S.bodyPk, BODY_HZ[model], BODY_Q[model], BODY_DB[model]);
    S.dynNl = float(1.0 + 0.26 * double(vel));
    if (first) S.hall = float(FITP("hall", 1));
    S.radS = refit ? (model == 0 ? .57f : model==3 ? .45f : .18f) : float(fRadS);
    if (refit && (row==8 || (section && model==0))) S.radS += .4f * clip((59.f-c.note)/5,0,1);
    S.rA = float(s88m::exp(-2 * PI * H.fBell * fHp / fs)); // (the one-poles at the bell's corner)
    // the level: the model's own falls 6 to 10 dB an octave down the range (the low slots take less of the breath); a
    // player evens much of that out, so an octave down is given 6 dB (up to 16), the top left the louder. Under the
    // range, the bigger instrument's own note is the one evened. The horn's bell faces away and its hand is in it: as
    // loud as the rest here, and the tuba's wide bell as loud as the trumpet's
    { const double gc = ((H.fOpenB > 0 ? H.fOpenB : H.fOpen) * 4) / target;
      S.gainT = float((1 - 4 * under) * s88m::pow(past, 0.5) * (model == 3 ? 2.0 : model == 4 ? 1.6 : 1.0) * 0.35 * (gc < 0.25 ? 0.25 : gc > 6 ? 6 : gc) * s88m::pow(double(vel < 0.05f ? 0.05f : vel) / 0.79, fLvlV)); }
    if (refit) S.gainT *= float(s88m::exp2(level / 6.0206));
    if (refit && model==0 && !section && row==8) S.gainT *= 1 - .2f * clip(1 - std::abs(c.note-68.f)/3,0,1);
    if (refit && model==3) S.gainT *= 1 - .25f * clip((c.note-65.f)/10,0,1) - .19f * clip((56.f-c.note)/7,0,1);
    if (refit && section) S.gainT *= sectionGain;
    if (first) S.gain = S.gainT;
    S.deeds = c.deeds;
    if (S.deeds) handled(S, *S.deeds, first, boreHz, lr0, size, target, slur || light);
}

void start(Mem m, const Ctl& c, int model) {
    Brass& S = state<Brass>(m);
    S.rng.s = c.seed | 1;
    // (the state starts zeroed, not constructed: what is not set a block is set here)
    S.mute = -1;
    for (float& d : S.nlD) d = float(NLD);
    for (float& s : S.sway) s = 1;
    control(m, c, true, model);
    S.section.start(1 + int(clip(c.op->sub / 100, 0, 1) * Players::MOST + .5f), S.rng, S.fs, HALL.mask);
    if (S.refit && (model == 0 || model == 2)) {
        // Four aligned parts spread by ~11 cents. Increase drift speed, keeping
        // delay excursions inside the 19 ms line even at the ends of its range.
        for (int i = 0; i < S.section.n; ++i) {
            auto& w = S.section.who[i];
            w.r1 *= 1.25f;
            w.r2 *= 1.25f;
        }
    }
}
void startT(Mem m, const Ctl& c) { start(m, c, 0); }
void startF(Mem m, const Ctl& c) { start(m, c, 1); }
void startB(Mem m, const Ctl& c) { start(m, c, 2); }
void startH(Mem m, const Ctl& c) { start(m, c, 3); }
void startU(Mem m, const Ctl& c) { start(m, c, 4); }
void startC(Mem m, const Ctl& c) { start(m, c, CORNETT); }
void block(Mem m, const Ctl& c) { Brass& S = state<Brass>(m); control(m, c, false, S.model); }

// how far the lips tremble, by the horn (a long bore gives way to them more than a short one), and the breath, as shares of themselves
constexpr float LIPS[6] = { .011f, .011f, .014f, .0055f, .0055f, .014f }, MOUTH[2] = { .004f, .015f }, SWAYS[6] = { 1.2f, 1.2f, .8f, .5f, .7f, 1 };
// the slow parts at 16 samples from now, and the steps that reach them
void slow(Brass& S) {
    const float d16 = 16 * S.T;
    S.vibPh += 5.15f * S.vibRate * d16; if (S.vibPh >= 1.f) S.vibPh -= 1.f;
    S.driftPh += 0.68f * d16; if (S.driftPh >= 1.f) S.driftPh -= 1.f;
    const float vibEnv = S.tn > S.vibWait ? S.vibDeep * float(std::min(1.0, (S.tn - S.vibWait) * 2.2)) : 0.f;
    float life = 1.f + 0.0018f * s88m::sin(2 * float(PI) * S.driftPh)
                     + 0.0042f * vibEnv * s88m::sin(2 * float(PI) * S.vibPh);
    // (no tongue, TONGUE under 50: the breath alone starts the note, building over a tenth of a second)
    const float breathed = S.tongue < 0.5f ? 1 - 2 * S.tongue : 0.f;
    const auto swellAt = [&](double t) {
        const float bloom = 1.f - (0.14f + 0.8f * breathed) * float(s88m::exp(-t / (0.036 + 0.03 * breathed)));
        return bloom * (1 + S.accent * float(s88m::exp(-t / 0.05)));
    };
    if (S.scoop != 0 && S.tn < .3) life -= S.scoop * float(s88m::exp(-S.tn / .05));
    // Lips are flesh: held as still as a player can, they tremble by half a cent to a cent from 8 to 40 times a second, and the
    // breath behind them a little. Without it a held note is an electric buzz (tools/listen/spread.py tremble; docs/PLAYER.md)
    float breath = 1;
    if (S.alive > 0) {
        const auto wander = [&](uint32_t salt, double rate) { return ::s88::bow::restless(S.own ^ salt, rate * S.t); };
        life *= 1 + S.alive * LIPS[S.model] * (wander(0x1a7u, 24) + wander(0x2b3u, 63));
        // (the bell sways, so what the walls send back comes and goes, and each partial wanders its own way)
        if ((S.slowN & 48) == 0) for (int i = 0; i < 3; ++i) S.sway[i] = 1 + S.alive * (1.5f * wander(0x5e3u + 77 * i, .9) + SWAYS[S.model] * (1.3f * wander(0x61fu + 77 * i, 5.3) + wander(0x683u + 77 * i, 17)));
        breath += S.alive * (MOUTH[0] * wander(0x3c9u, 6.5) + MOUTH[1] * wander(0x4d1u, 27));
    }
    if (S.slowN == 1) { S.life = life; S.swell = swellAt(S.t - S.bloomAt) * breath; }
    S.lifeD = (life - S.life) / 16; S.swellD = (swellAt(S.t - S.bloomAt + double(d16)) * breath - S.swell) / 16;
}

// one sample at the model's rate
float core(Brass& S, float* b, float pmod) {
    const float dt = S.T;
    S.t += double(dt);
    S.tn += double(dt);
    // ---- the breath
    if (S.held) {
        if (S.stage == 0) { S.env += dt / (S.eA * (1 - 0.8f * S.tongue)); if (S.env >= 1) { S.env = 1; S.stage = 1; } }
        else S.env += (S.eS - S.env) * (dt / S.eD * 3);
    } else S.env -= S.env * (dt / S.eR * 4.6f);
    S.env = snap0(S.env);
    const float k = S.kCtl;
    S.pm += (S.pmT - S.pm) * k;
    S.fl += (S.flT - S.fl) * k;
    S.hv += (S.hvT - S.hv) * k;
    const bool wait = S.late > 0; // (the fingers have yet to move: a run's small unevenness)
    if (wait) --S.late;
    else S.lipHz += (S.lipHzT - S.lipHz) * S.kLip;
    // ---- the tongue: behind the lips at a struck note, away once the breath is built
    tongueAway(S);
    if (S.stopped) S.tau = S.tau + S.stopR < 1 ? S.tau + S.stopR : 1.f; else S.tau += (S.tauT - S.tau) * S.tauK;
    // ---- the lips' constants (their resonance moves under a slur + subtle organic human embouchure life)
    if (!wait) S.kick -= S.kick * S.kickK;
    // what moves slowly (the lips' small life, the breath's bloom, the accent) is worked out every 16 samples and
    // walked to between: a sine and two exponentials a sample cost a tenth of the horn
    if ((S.slowN++ & 15) == 0) slow(S);
    S.life += S.lifeD; S.swell += S.swellD;
    const float lipLife = S.life;
    // (a step holds a lip up to 2; the second mode is r2 times as fast)
    const float om = std::min(2 * float(PI) * S.lipHz * lipLife * (wait ? 1 : 1 + S.kick) * dt, 1.85f / std::max(1.f, S.r2));
    const float om2 = om * om, qh = om / (2 * S.lipQ);
    // ---- the mouth: the breath, its bloom and accent (slow, above), and the flutter (the tongue rolling at 25 Hz)
    float pm = S.pm * S.env * S.swell;
    float open = (1 - S.tau) * (1 - S.tau);
    if (S.fl > 0.001f) {
        S.flPh += 25.0 * double(dt);
        S.flPh -= double(int(S.flPh));
        const float r = 0.5f + 0.5f * s88m::cos(2 * float(PI) * float(S.flPh));
        open *= 1 - S.fl * r * r * r * r;
    }
    pm += pmod * 0.1f;
    if (S.lead > 1e-3f && !wait) {
        S.leadP += S.leadW; if (S.leadP >= 1) S.leadP -= 1;
        pm *= 1 + S.lead * s88m::sin(2 * float(PI) * S.leadP);
        S.lead *= S.leadK;
    }
    // ---- the bore: the wave arriving at the throat, back from the bell
    double xb;
    if (S.moving && !wait) {
        S.hX += (1.05f - S.hX) * S.hXk;
        if (S.hX >= 1) {
            S.hX = 0;
            S.dA = S.dB;
            S.moving = S.queued && S.dB != S.dT;
            S.queued = false;
            if (S.moving) S.dB = S.dT;
        }
    }
    if (!S.moving) S.dA += (S.dT - S.dA) * double(S.kSlide);
    {
        double off = 1;
        if (S.settle != 0 && !wait) { off += double(S.settle); S.settle *= S.settleK; if (std::fabs(S.settle) < 1e-6f) S.settle = 0; }
        if (S.ends != 0) off -= double(S.ends * S.off);
        if (S.deeds) {
            S.by += (S.byT - S.by) * .0008; S.shut += (S.shutT - S.shut) * .004f;
            const double to = std::clamp(S.dA + S.by, 8., MAXD) / S.dA; off *= to;
            S.walls.run([&](int k) -> float& { return b[BORE.base + ((S.w - k) & BORE.mask)]; }, S.shut > .5f ? 1.f : -1.f);
        }
        const float xa = lagrange(b, BORE, S.w, S.dA * off);
        float xv = xa;
        if (S.moving) { const float h = S.hX > 1 ? 1 : S.hX; xv = xa + (lagrange(b, BORE, S.w, S.dB * off) - xa) * h; }
        if (S.hv > 0.001f) xv += (lagrange(b, BORE, S.w, S.dH) - xv) * S.hv;
        xb = xv;
    }
    const float lowRef = S.bellLp.run(float(xb));
    float r = S.cut.run(lowRef);
    r = S.ap2.run(S.ap1.run(S.ap0.run(r)));
    r = -S.g * S.loss.run(r);
    if (S.shut > 1e-4f) { // (water stands there: a wall, which does not turn the wave over. A slow push moves it, unless it is too deep for that)
        S.wall += (float(xb) - S.wall) * S.wallK;
        S.rough += (float(xb) - S.rough) * .16f; // (its face is never still, and scatters what is quick)
        r += S.shut * (.95f * (S.rough - 2 * S.wall) - r);
    }
    if (S.deeds && S.deeds->far) r += (1 - S.shut) * S.deeds->far[S.shook]; // (what another sounds into the bell goes up it with what comes back)
    if (!S.held && S.env < 1e-3f) S.rel *= S.relG; else S.rel = 1;
    if (!wait) { S.lose -= S.lose * S.loseK; S.lost += (S.lose - S.lost) * S.lostK; }
    S.gain += (S.gainT - S.gain) * k; S.nlK += (S.nlKT - S.nlK) * k;
    S.off += ((S.held ? 0.f : 1.f) - S.off) * S.offK;
    r *= S.rel * (1 - S.lost) * (1 - S.off * (1 - S.offG));
    const float q = r;
    // ---- the mouthpiece and the lips' flow, solved together: pc = a u + b0
    const float al = S.al, be = S.be;
    const float Kk = (S.ut * (1 - be) + be * (S.pc - 2 * q - 2 * S.q1)) / (1 + be), G = be / (1 + be);
    const float den = 1 + al * G;
    const float a = al / den, b0 = (S.pc + al * (S.u1 - S.ut - Kk)) / den;
    const float h = S.x + S.y, hx = h > 0 ? h : 0;
    // (the open area: the slit's height times a width that grows with it, area ~ h^areaP, h in mm against 1 mm;
    // areaP 1 a rigid slit. FitTables.h BRASS_AREAP, docs/FIT.md)
    const float W = S.zeta * (S.areaP == 1.f ? hx : hx * s88m::pow(hx, S.areaP - 1)) * open;
    const float A = pm - b0;
    const float W2 = W * W, aA = A < 0 ? -A : A;
    float ub = 0.5f * (-W2 * a + std::sqrt(W2 * W2 * a * a + 4 * W2 * aA));
    if (A < 0) ub = -ub;
    float u = clip(ub, -30, 30);
    // the air's turbulence, a flow in step with the flow
    const float air = S.airBp.run(S.rng.bi());
    u += S.airK * (u > 0 ? u : -u) * air;
    const float pcN = clip(b0 + a * u, -40, 40);
    const float utN = Kk + G * pcN;
    S.pc = pcN; S.ut = utN; S.u1 = u; S.q1 = q;
    // ---- the lips move: pushed open by the pressure across them, squeezed where they meet
    const float dp = pm - pcN;
    // (it takes hold as they press together, not at a touch: switched on whole at the first sample of contact, it threw
    // each cycle's closing about by a sample's worth, and every note was rough, -27 dB between its harmonics to the
    // recordings' -45: docs/WIND.md 15)
    const float shut = h < 0 ? om * clip(-h * S.meet, 0, 1) : 0.f;
    // (closed, the flesh damps them: critically; and the tongue stopping a note lies on them and damps them as it
    // closes the opening: closed alone, the narrowing slit swelled the tone before it stopped, docs/WIND.md 10.0)
    const float qT = S.stopped ? 2 * om * S.tau : 0.f;
    const float qq = qh + shut + qT;
    // (the embouchure's push: the rest opening less closeK of the mouth's push, so loud notes shut for part of each
    // cycle, as Bromage, Campbell and Gilbert 2010 filmed; 0 the shipped lips to the bit)
    float x0e = S.closeK > 0 ? S.x0 - S.closeK * S.kap * pm : S.x0;
    if (S.deeds && S.deeds->shake) x0e += S.deeds->shake[S.shook]; // (the mouthpiece is shaken against them)
    float xn = (2 * S.x - (1 - qq) * S.x1 - om2 * (S.x - x0e - S.kap * dp)) / (1 + qq);
    // the second mode: parted by the mouthpiece's pressure, its resonance r2 times the first's
    const float omB = om * S.r2, omB2 = omB * omB, qB = shut * S.r2 + omB / (2 * S.lipQ) + qT * S.r2;
    float yn = (2 * S.y - (1 - qB) * S.y1 - omB2 * (S.y - S.kap2 * pcN)) / (1 + qB);
    if (S.tau > 0.5f && !S.stopped) { xn = S.x * 0.9f; yn = S.y * 0.9f; } // (the tongue holds them, before the note: at its end it only closes the opening)
    xn = clip(xn, -2, 8);
    yn = clip(yn, -2, 4);
    S.x1 = S.x;
    S.x = xn;
    S.y1 = S.y;
    S.y = yn;
    // ---- the wave leaves the throat, steepening along the cylinder: each section reads its line a little sooner where
    // the pressure is high (the peaks travel faster), never so much that a later sample overtakes an earlier (a shock)
    float pp = clip(q + utN, -60, 60);
    // (a valve part way: the air squeezes past the half-open port, and hisses there, in the bore: its noise follows
    // the flow and is most at half way)
    if (S.hv > 0.001f) pp += HVN * S.hv * (1 - S.hv) * 4 * (utN > 0 ? utN : -utN) * air;
    // Dynamic brassiness steepening: gentle at mf, thrilling shockwave flare on forte swells & accents
    const float nlEff = S.nlK * (0.86f + 0.28f * S.env * S.dynNl);
    for (int i = 0; i < NSEC; ++i) {
        wr(b, NL[i], S.w, snap0(pp));
        const float est = rd(b, NL[i], S.w, NLD);
        float d = float(NLD) - nlEff * est;
        if (d > S.nlD[i] + 0.95f) d = S.nlD[i] + 0.95f; // (the read point never runs back: a shock, not a fold)
        d = clip(d, 2.f, float(2 * NLD - 2));
        S.nlD[i] = d;
        pp = lagrange(b, NL[i], S.w, double(d));
    }
    wr(b, BORE, S.w, snap0(pp));
    S.w = (S.w + 1) & 4095;
    // ---- what leaves the bell: the wave arriving less the part turned back (the bell's high-pass), through the mute
    float tx = S.bellHp.run(float(xb));
    if (S.radS != 0) { // the slope under the cutoff: toward a piston's 6 dB an octave (radS 1), or 18 (radS -1)
        if (S.radS > 0) { const float h1 = S.rA * (S.r1y + float(xb) - S.r1x); S.r1x = float(xb); S.r1y = snap0(h1); tx += S.radS * (h1 - tx); }
        else { const float h3 = S.rA * (S.r3y + tx - S.r3x); S.r3x = tx; S.r3y = snap0(h3); tx += -S.radS * (h3 - tx); }
    }
    if (S.holdK > 0 && S.tn > 0.05) S.earErr = S.ear.run(pcN);
    if (S.deeds) { // (under water the bell is heard through it: dull, and far softer. A hole speaks for itself)
        S.wetLp += (tx - S.wetLp) * .06f;
        if (S.small < 1) tx -= S.wetLp;
        tx = S.small * (tx + S.shut * (.4f * S.wetLp - tx) + 1.2f * S.walls.heard());
    }
    float out = tx;
    if (S.refit && S.model == 0 && S.mute == 3) out = tx; // cavity radiation below replaces m1..3
    else if (S.muted) out = S.m3.run(S.m2.run(S.m1.run(out))) * S.mG; // (a mute, or the horn's hand: its own radiation)
    else { out = S.dB0 * tx + S.dB1 * S.dX - S.dA1 * S.dY; S.dX = tx; S.dY = out = snap0(out); } // (the open bell's beam)
    if (S.refit && S.tn < .08)
        out += S.airK * .5f * (1 - float(S.tn / .08)) * std::abs(u) * air;
    // the breath that leaks past the lips, heard from the player, not the bell: its flow by Bernoulli (the root of
    // the mouth's pressure), so its share of a soft note is larger than of a loud one, whose tone grows about 15 dB a
    // doubling of the pressure (Fletcher and Tarnopolsky 1999)
    if (S.leakK > 0) out += S.leakK * std::sqrt(pm > 0 ? pm : 0) * S.leakLp.run(S.leakBp.run(S.rng.bi()));
    // Warm bell-cavity presence + subtle 3-tap acoustic brass-hall early reflection field (in free m.buf[2304..3327])
    if (!S.refit) out = S.bodyPk.run(out);
    {
        const double sc = S.fs / 48000.0;
        const int t0 = std::max(19, std::min(1000, int(149.0 * sc)));
        const int t1 = std::max(37, std::min(1000, int(317.0 * sc)));
        const int t2 = std::max(71, std::min(1000, int(619.0 * sc)));
        const float r0 = rd(b, HALL, S.w, t0);
        const float r1 = rd(b, HALL, S.w, t1);
        const float r2 = rd(b, HALL, S.w, t2);
        const float refl = 0.42f * S.sway[0] * r0 - 0.31f * S.sway[1] * r1 + 0.24f * S.sway[2] * r2;
        S.hallLp += (refl - S.hallLp) * 0.34f; // warm wood/hall damping
        wr(b, HALL, S.w, snap0(out + S.hallLp * 0.24f));
        out = out * (1 - 0.12f * S.hall) + S.hallLp * 0.26f * S.hall;
        out = S.section.run(b, HALL, S.w, out); // (the rest of the section, read from the same line)
    }
    if (!S.muted || S.model == 3 || (S.refit && S.model == 0 && S.mute == 3)) out = S.radi.run(out);
    const float dc = out - S.dcX + S.dcR * S.dcY;
    S.dcX = out;
    S.dcY = snap0(dc);
    float o = dc * S.gain;
    if (!(o == o)) o = 0;
    return o;
}

float tick(Mem m, float pm) {
    Brass& S = state<Brass>(m);
    if (S.deeds) { S.shook = S.deeds->clock ? *S.deeds->clock : 0; }
    if (S.sub == 0) { S.o0 = S.o1; S.o1 = core(S, m.buf, pm); if (S.N == 2) S.o1 = 0.5f * (S.o1 + core(S, m.buf, pm)); }
    const float f = float(S.sub + 1) / float(S.K);
    S.sub = S.sub + 1 >= S.K ? 0 : S.sub + 1;
    float o = S.o0 + (S.o1 - S.o0) * f;
    { const float ao = o < 0 ? -o : o; if (ao > 2) { const float x = (ao - 2) * 2; o = (o < 0 ? -1.f : 1.f) * (2 + 0.5f * x / (1 + x)); } }
    S.quiet = (!S.held && S.env < 1e-4f && o < 1e-5f && o > -1e-5f) ? S.quiet + 1 : 0;
    return o;
}

bool done(Mem m) { const Brass& S = state<Brass>(m); return !S.held && S.quiet > int(S.sr * 0.05f); }

} // namespace
// (the slide as it goes there, not as it is told to)
float slideOf(const void* state) { const Brass& S = *static_cast<const Brass*>(state); return S.deeds && S.deeds->slide >= 0 ? S.deeds->slide : float(S.vSemis + 12 * s88m::log2(std::max(1., S.dA + NSEC * NLD) / std::max(1., S.dT + NSEC * NLD))); }
float lipsOf(const void* state) { const Brass& S = *static_cast<const Brass*>(state); return std::max(0.f, S.x + S.y); }
const Model BRASS_TRUMPET = { "TRUMPET", startT, block, tick, false, done };
const Model BRASS_FLUGEL = { "FLUGEL", startF, block, tick, false, done };
const Model BRASS_TROMBONE = { "TROMBONE", startB, block, tick, false, done };
const Model BRASS_HORN = { "HORN", startH, block, tick, false, done };
const Model BRASS_TUBA = { "TUBA", startU, block, tick, false, done };
const Model BRASS_CORNETT = { "CORNETT", startC, block, tick, false, done };
} // namespace kind
} // namespace s88

namespace s88::parts {
double fittedLength(int model) { return kind::HORNS[model].len; }
double fittedRim(int model) { return kind::BELL_R[model]; }

int fingering(int model, int note, int count) {
    const auto& h = kind::HORNS[model];
    const double f = 440 * s88m::exp2((note - 69) / 12.);
    const bool high = h.fOpenB > 0 && note >= h.splitKey;
    int slot, v;
    kind::finger(h, f * wind::familySize(note, h.lo, h.hi), high ? h.fOpenB : h.fOpen, slot, v);
    constexpr int masks[] = { 0, 2, 1, 3, 6, 5, 7, 9, 11, 14 };
    if (count == 4 && h.fOpenB == 0 && v >= 5) return v == 5 ? 8 : v == 6 ? 10 : masks[v];
    return (masks[v] | (high ? 8 : 0)) & ((1 << count) - 1);
}
}
