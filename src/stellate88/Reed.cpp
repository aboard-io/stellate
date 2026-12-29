// WIND SAX (docs/WIND.md): a saxophone simulated. A single reed, a damped mass on a spring that the mouth pressure
// shuts and that beats on the lay; the flow through its slit by Bernoulli, solved in closed form each sample
// (Guillemain, Kergomard and Voinier 2005); a conical bore as the "cylindrical saxophone" (Ollivier, Dalmont and
// Kergomard 2004): two open pipes in parallel at the reed, the bore past the mouthpiece and the
// missing apex of the cone, so every harmonic is a resonance; the open end's reflection a low-pass at the tone-hole
// lattice's cutoff (the bell's, on the lowest notes), what it lets through the radiated sound; the walls' loss rising as
// the root of frequency; the register key a small hole at the middle of the cone, which spoils the first resonance so
// the second speaks. The player: breath (the operator's envelope and BREATH), the lip (EMBOUCHURE: the reed's opening,
// damping and give), the tongue on the reed, the vocal tract upstream, a hum in the throat (GROWL), and air.
// The operator's memory holds the lines; the operator's envelope is the breath, so the model shapes its own loudness.
#include "Bore.h"
#include "Deeds.h"
#include "Family.h"
#include <algorithm>
#include "Fit.h"
#include "Kinds.h"
#include "Model.h"
#include "Radiation.h"
#include "UilleannTune.h"
#include "WindBody.h"
#include "WindChoice.h"
#include "Touch.h"

namespace s88 {
namespace kind {
namespace {
using namespace wind;

// the four sizes (docs/WIND.md 3.1): the lowest sounding note (MIDI), the lattice's cutoff and the bell's (Hz), the
// cone's half angle (degrees), the missing apex's length (m: the mouthpiece's equivalent), the reed's own resonance
// (Hz). Cited: the soprano's and tenor's angles and cutoffs, the bell's cut-in (UNSW). The rest: direction (WIND.md),
// the apex set so the mouthpiece's first zero (where the apex is half a wave) lies over the cutoff
struct Size { double low, fc, bell, angle, x0, fr; };
const Size SIZES[4] = {
    { 56, 1300, 2650, 1.74, 0.085, 3600 }, // soprano
    { 49, 1020, 2180, 1.62, 0.110, 3050 }, // alto
    { 44, 800, 1800, 1.52, 0.111, 3350 }, // tenor
    { 37, 610, 1390, 1.45, 0.190, 2100 },  // baritone
};
// the lines in the operator's memory (Kinds.h memLen 4096): the apex, the bore to the register hole and back, the rest
const Line STUB { 0, 511 }, AR { 512, 511 }, AL { 1024, 511 }, BORE { 2048, 2047 };
constexpr double MAXB = 2040, MAXA = 500, MAXS = 500;

// Double reeds. Effective lengths scale by a fifth and an octave (tools/model_lab/open_winds.md).
// Part reference lengths in metres (not waveguide delays): oboe .62, clarinet .66.
constexpr Size cane[] = {
    {58,1800,3000,1.38,.058,4100}, {52,1200,2000,1.38,.108,2600},
    {34,760,1450,1.24,.156,2250}, {22,380,725,1.24,.312,1125},
    {62,2300,3700,1.30,.060,4200}, // a bagpipe's chanter: a narrow cone, wide holes close together
    {57,1900,2900,2.10,.075,3300}, // a shehnai: short and wide, a metal bell
    {62,1750,2500,1.12,.074,3300}  // an uilleann chanter in D: a narrow cone, small holes, a dry reed on the bellows' air
};
// The cylinders: a clarinet's bore is closed at the reed, so it sounds its odd resonances, an octave under a cone of its
// length, and its register key goes up a twelfth. low, the lattice's cutoff and the bell's, the bore's radius (m), -, the reed
constexpr Size PIPES[2] = { { 50, 1500, 2400, .0073, 0, 2900 }, { 34, 900, 1500, .0115, 0, 1900 } }; // (B-flat, bass)
// the highest note each plays before a smaller one of its family takes over (Family.h): the four saxophones, the double
// reeds, the clarinets
constexpr int TOP[12] = { 88, 82, 78, 70, 93, 81, 72, 60, 92, 80, 86, 86 };
constexpr radiation::Table UILLEANN_RAD = { 5, .55f, { { 1, 330.f, -4.f, .7f }, { 2, 8000.f, -10.f, .7f }, { 0, 720.f, 4.f, .9f }, { 0, 1250.f, 5.f, 1.2f }, { 0, 2700.f, 4.f, 1.f } } };
// Trunk geometry for voices that failed the comparison. See open_winds.md.
const Size legacySax[4] = {
    { 56, 1450, 2900, 1.74, 0.085, 3400 }, // soprano
    { 49, 1380, 2950, 1.62, 0.110, 3100 }, // alto
    { 44, 1160, 2550, 1.52, 0.135, 2700 }, // tenor
    { 37, 680, 1550, 1.45, 0.190, 2050 },  // baritone
};
constexpr Size legacyCane[] = {
    {58,1480,2550,1.38,.078,3500}, {52,1080,1720,1.34,.103,2850},
    {34,560,920,1.24,.162,1850}, {22,440,860,1.18,.225,1480},
};
// Residual cents at four-semitone intervals from each profile's low key.
// Measured with the kit controls, 48 kHz, median of velocities 36, 80, 115.
inline double caneCorrection(int model,double d) {
    constexpr double offsets[4][9] = {
        {2,4,4,4,6,7,13,9,12}, {-1,-2,3,1,-5,-7,-5,11,20},
        {0,4,11,15,10,13,2,44,63}, {1,5,6,13,7,10,2,24,108}
    };
    if (model > 3) return 0; // (the others are tuned by the fit's own table: FitTables.h WIND_TUNE)
    const double x = std::clamp(d*.25,0.,8.);
    const int i = std::min(7,int(x));
    return offsets[model][i] + (x-i)*(offsets[model][i+1]-offsets[model][i]);
}
struct Sax {
    bool refit = false;
    float puff = 0, support = 0;
    Biquad mouth;
    double size = 1; int K = 1, sub = 0, N = 1; // (the horn against its family's; the engine's samples to one of its own, its own to one of the engine's)
    float o0 = 0, o1 = 0;
    bool paired = false, cyl = false;
    int part = 1;         // the resonance sounded, over the fingering's first
    float keyImpact = 0, keyDecay = 0;
    Rng keys;
    float lower = 1, lower1 = 1;
    int w = 0;
    // the breath's envelope (the operator's: its attack is the lungs, its release the breath let go)
    int stage = 0;
    double env = 0;       // (double: a very long release takes off less a sample than a float can hold, and never ended)
    float eA = 0, eD = 0, eS = 1, eR = 0;
    double t = 0;         // seconds since the note
    double tc = 0;        // seconds the breath's support has been building (from the note's start, or a cracked start)
    double tn = 0;        // seconds since the fingers last moved
    bool held = true, stopped = false;
    float lead = 0, leadK = 0, leadP = 0, leadW = 0; // (the note meant, sung into the start of it: its size, fading, phase and step)
    float lean = 0, room = .35f, zetaT = 0, hiRefT = .35f, bellT = 0; // (what a new note asks for at once and gets in a few ms, or it is a step in the bore)
    float swell = 0, swellK = 0; // (what is still to open at a note's start)
    // the player's controls: targets a block, followed a sample
    float dynT = 1, dyn = 1, gamT = 0, gam = 0, embT = 0.5f, emb = 0.5f, trT = 0, tr = 0, nzT = 0, nz = 0, grT = 0, gr = 0;
    float vel = 1, tongue = 0, accent = 0;
    // the reed: opening y (1 at rest, 0 shut on the lay), the last two samples; its constants
    float y = 1, y1 = 1, om2 = 0, qh = 0, zeta = 0, yRest = 1, lam = 0, inv = 0;
    float tau = 0, tauT = 0, tauK = 0, stopR = 0; // the tongue on the reed, 1 pressed .. 0 away; its rate as it stops a note
    double tHold = 0;
    float tauOff = 0; uint32_t played = 0, notes = 0, seed = 1; // (OneBreath.h; the engine's count of notes, and this breath's)
    // the bore: the lines' delays (samples) and their targets
    double dS = 8, dST = 8, dB = 64, dBT = 64;
    int dA = 8, dAT = 8;
    // the fingering the hand is leaving, and how far it has come to the new one (0 .. 1): a hole opens gradually, and
    // meanwhile the bore sounds some of both lengths. (The lines used to run to their new lengths in 2 ms, and a line
    // that lengthens a sample a sample stands still as it is read: the tone stopped dead and began again, a click.)
    double dSwas = 8, dBwas = 64;
    int dAwas = 8;
    float swap = 1, swapK = 0, regT = 0;
    // a fingering asked for and not yet begun has a clock of its own: seconds since it was asked, and how many the fingers
    // wait for the tongue to land (late: how long the last one did). A change under way always runs to its end first
    bool asked = false;
    double since = 0, wait = 0, late = 0;
    int down = -1;                          // (the key whose fingering the hand has now)
    float stubG = 0.995f;
    Biquad endLp, tract, airBp;
    // the player's ear: the note asked for and its octave, heard in the mouthpiece; a cracked note is let go and
    // supported again (a few times at most)
    Biquad ear1, ear2;
    float e1 = 0, e2 = 0, crack = 0;
    int fixes = 0;
    WallLoss loss;
    SideHole reg;
    int mode = 1;
    int note = -1;
    float u = 0, tractP = 0; // (tractP: the tract's pressure, the last sample's)
    // the hum in the throat (GROWL): its phase and pitch
    double gph = 0;
    float ghz = 115, gwob = 0;
    // what leaves: the transmitted wave's last sample, a DC blocker, the bell's high-pass
    float cap0 = 0.35f;
    float hiRef = 0.35f, radLp = 0, radK = 0, outLp = 0, outLpK = 1;
    float tx1 = 0, dcX = 0, dcY = 0, bellLp = 0, bellK = 0, bellW = 0, gain = 1, gainT = 1, velT = 1, push = 0, lips = 1;
    int quiet = 0;
    float sr = 48000, nzK = 1, fx = 0; // (nzK: the air's fitted scale; fx: the note's place in its size's range, 0..1)
    // the per-sample rates of the controls' glides, set from their times so they are the same at any sample rate:
    // the controls (7 ms), the lip as the note starts (52 ms), the lines' lengths (2 ms), the ear (10 ms), the growl's
    // wobble (42 ms), the DC blocker's pole (8 Hz)
    float scoop = 0, kScoop = 1, rel = 1, relG = 1, kCtl = 0.003f, kLip = 0.0004f, kLen = 0.01f, kEar = 0.002f, kWob = 0.0005f, dcR = 0.999f;
    // the parts THE FIT asked for (docs/WIND.md 10): the breath leaking past the reed and the lip (its noise not the
    // tone's), and the ear that holds the pitch (how hard the lip follows it, the correction now, cents)
    float leakK = 0, holdK = 0, holdC = 0, earErr = 0;
    PitchEar ear;
    Biquad leakBp;
    Rng rng;
    radiation::Radiator radi; // (what the horn sends to the listener, by frequency)
    // ---- on the Table (Deeds.h): what hands have done to it. Nothing of this is touched while `deeds` is null
    const Deeds* deeds = nullptr;
    Walls walls {};
    int shook = 0;
    float lay = 0, edge = 1, edgeK = 0, edgeLp = 0; // (the cane, on the Table: Deeds.h)
    float shut = 0, shutT = 0, wall = 0, wallK = 0, rough = 0, wetLp = 0;
};
static_assert(sizeof(Sax) <= stateBytes, "the saxophone's state fits an operator's");

// the bore's correction (cents) by size and semitone over the size's lowest note, 0 .. 34: what the reed's own flow, the
// lip's give and the filters' phase move the note by, measured at each size's preset (MODEL SOPRANO .. MODEL BARI,
// velocity 100) and taken off (tools: docs/WIND.md 7). Over the table the last entry holds
#include "ReedTune.h"
inline double tuneAt(double sz, double d) {
    const double x = (sz < 0 ? 0 : sz > 1 ? 1 : sz) * 3, dd = d < 0 ? 0 : d > TUNE_N - 1 ? TUNE_N - 1 : d;
    const int i = x >= 3 ? 2 : int(x), j = dd >= TUNE_N - 1 ? TUNE_N - 2 : int(dd);
    const double kx = x - i, kd = dd - j;
    const auto at = [&](int s) { return TUNE[s][j] + (TUNE[s][j + 1] - TUNE[s][j]) * kd; };
    return at(i) + (at(i + 1) - at(i)) * kx;
}

constexpr double LAND = .005, WAIT = .012, CHANGE = .003; // (seconds: the tongue's landing, the fingers' wait for it, and their change)
constexpr double PART = .3; // (and neither the wait nor the tongue takes more of a note than this, going by the last one's length)
constexpr double CATCH = .7; // (but the last note came late by its own wait: this one no more than so much less late, or it cuts that one short)
void ask(Sax& S, double wait) { S.asked = true; S.since = 0; S.wait = wait; }
// the hand leaves the fingering it has for the one asked for
void refinger(Sax& S) {
    S.dSwas = S.dS; S.dBwas = S.dB; S.dAwas = S.dA;
    S.dS = S.dST; S.dB = S.dBT; S.dA = S.dAT; S.down = S.note;
    S.swap = 0; S.asked = false; S.late = S.since;
}
void control(Mem m, const Ctl& c, bool first) {
    Sax& S = state<Sax>(m);
    const Op& o = *c.op;
    const bool folk = o.wave >= 16; // (the chanters and the shehnai: the list grew past the flues)
    const bool uilleann = o.wave == 25; // (nothing was fitted to one: the oboe's numbers, in a bore of its own)
    S.paired = folk || (o.wave >= 4 && o.wave < 8);
    S.cyl = o.wave >= 8 && !folk;
    const int mi = uilleann ? 6 : folk ? std::min(o.wave - 12, 5) : S.paired ? o.wave-4 : S.cyl ? std::min(o.wave - 8, 1) : std::clamp(o.wave,0,3);
    const int row = uilleann ? 4 : folk ? mi + 6 : mi + (S.paired ? 4 : S.cyl ? 8 : 0);
    const bool body = !folk && row < 8 && take[row];
    S.refit = body;
    const Size& horn = !body && !folk && row < 8 ? (S.paired ? legacyCane[mi] : legacySax[mi]) : S.paired ? cane[mi] : S.cyl ? PIPES[mi] : SIZES[mi];
    // ---- past the ends of its range the next size of the family carries on (Family.h). A saxophone whose THROAT is tuned
    // to the note plays its altissimo first
    const double size = familySize(c.note, horn.low, !S.paired && !S.cyl && c.posZ >= .6f ? horn.low + 44 : uilleann ? 86 : TOP[row]);
    // the model's own rate: the engine's, or a part of it at a high rate (a long bore must fit its line), or, for a horn
    // so short that its reed would sing over the rate it is worked out at, twice or four times it. sr is the rate the
    // horn is designed at, rt the player's, in real seconds
    if (first || size != S.size) {
        S.size = size; S.K = std::max(1, int(std::ceil(c.sr / 50000)));
        const double at = c.sr / S.K * size;
        S.N = at < 8000 ? 4 : at < 24000 ? 2 : 1;
        S.radi.set(uilleann ? UILLEANN_RAD : body ? radiation::OPEN_REED[row] : radiation::REED_RAD[row], at * S.N);
    }
    const double rt = c.sr * S.N / S.K, sr = rt * size;
    S.sr = float(rt);
    { const auto rate = [rt](double secs) { return float(1 - s88m::exp(-1 / (secs * rt))); };
      S.kCtl = rate(0.0069); S.kLip = rate(0.052); S.kLen = rate(0.0021); S.swapK = float(1 / (CHANGE * rt)); S.kEar = rate(0.0104); S.kWob = rate(0.042);
      S.dcR = float(s88m::exp(-2 * PI * 8 / rt)); S.relG = float(s88m::exp(-1 / (0.03 * rt))); S.kScoop = float(s88m::exp(-1 / (0.1 * rt))); }
    // ---- the breath's envelope: the operator's own, read here (the model shapes its loudness: Kinds.h done)
    const Breath breath = breathOf(c);
    S.eA = float(breath.a < 1 ? 1 : breath.a) / 1000;
    S.eD = float(breath.d < 1 ? 1 : breath.d) / 1000;
    S.eS = clip(breath.s / 100, 0, 1);
    S.eR = float(wind::breathOut(false, o.wave, breath.r)); // (longer than written: the lips do most of the closing, below, and the reed beats on under them)
    const bool wasHeld = S.held;
    S.held = c.held;
    const float TG = c.tongue >= 0 ? c.tongue : clip(o.cons / 100, 0, 1);
    tongueGesture(S, c.tongue, first, rt);
    if (!wasHeld && S.held && !first) { S.stopped = false; S.tauT = 0; } // (held again by a slide: on as a slur)
    const wind::Tonguing* how = wind::tonguingOf(false, o.wave);
    const bool light = !first && c.struck && c.played != S.played && how != nullptr; // (tongued again on one breath)
    S.played = c.played;
    // (a tongued player, TONGUE 50 and over (Bore.h STOP_TG), stops the note with the tongue: it comes onto the reed over its travel, 25 ms, so the flow falls
    // and the bore rings down; pressed on in 4 ms, as it was, the reed slammed and clicked: docs/WIND.md 10.0)
    if (wasHeld && !S.held && !first && TG >= STOP_TG) { S.stopped = true; S.tauT = 1; S.stopR = float(1 / (0.025 * rt)); }
    if (wasHeld && !S.held && S.asked) S.wait = 0; // (a key let go before its fingers have moved: they move now, not some time after it)
    // ---- the horn's size and the note's fingering
    if (S.paired) {
        static constexpr double lpHz[7] = { 3600.0, 2400.0, 1520.0, 760.0, 7000.0, 5500.0, 5200.0 };
        static constexpr double legacyLp[] = {4200.,2600.,1100.,1250.};
        const double pole = !body && !folk ? legacyLp[mi] : lpHz[mi];
        S.outLpK = float(1.0 - s88m::exp(-2.0 * PI * pole / sr));
    } else {
        S.outLpK = 1.0f;
    }

    const double sz = mi / 3.0;
    const double low = horn.low, fLow = 440 * s88m::pow(2.0, (low - 69) / 12);
    // the fitted constants (FitTables.h, docs/FIT.md): lines over the size's range (32 semitones), read at the note's
    // start; shared by the four sizes, fitted on the soprano and the alto
    if (first || c.note != S.note) S.fx = float((c.note + 12 * s88m::log2(size) - low) / 32); // (a slur too: its new note is as far off as a fresh one)
    const int driver = body && S.paired ? row & ~1 : row;
    const auto& stroke = strokes[row];
    ::s88::touch::Dice dice(c.dice ^ 0x14b8u);
    const float player = body ? clip(c.touch,0,1) : 0;
    const float timing = player * dice.throw_() * stroke.timeSD;
    const float color = player * dice.throw_() * stroke.edgeSD;
    const float level = player * dice.throw_() * stroke.levelSD;
    const float pitch = player * dice.throw_() * stroke.pitchSD;
    if (body) S.eA *= stroke.attack * float(s88m::exp2(timing));
    const auto fit = [&](const fitted::Line (&t)[12]) { return fitted::at(t[driver], double(S.fx)); };
    // The old baritone row saw the Barcelona recordings. Estimate its
    // pressure ramp and lay separately from the other saxophones.
    const bool bari = body && row == 3;
    const double fNoise = FITP("noise", bari ? .2 : fit(fitted::WIND_NOISE)), fFc = FITP("fc", body ? 1. : fit(fitted::WIND_FC));
    const double fHiRef = FITP("hiref", bari ? .5 : fit(fitted::WIND_HIREF)), fRad = FITP("rad", body ? .62 : fit(fitted::WIND_RAD));
    const double fZeta = FITP("zeta", bari ? 1.34 : fit(fitted::WIND_ZETA)), fDamp = FITP("damp", bari ? .94 : fit(fitted::WIND_DAMP));
    const double fBellW = FITP("bellw", body ? .55 : fit(fitted::WIND_BELLW));
    const double fReedF = FITP("reedf", body ? 1. : fit(fitted::WIND_REEDF)), fLeak = FITP("leak", fit(fitted::WIND_LEAK));
    const double fLipHold = FITP("liphold", fit(fitted::WIND_LIPHOLD));
    const double fGamS = FITP("gams", bari ? 1.2 + .3 * S.fx : fit(fitted::WIND_GAMS)), fGamV = FITP("gamv", bari ? .7 : fit(fitted::WIND_GAMV));
    const double fDynV = FITP("dynv", bari ? .7 : fit(fitted::WIND_DYNV)), fZDyn = FITP("zdyn", bari ? .5 : fit(fitted::WIND_ZDYN));
    S.leakK = body ? 0 : float(.02 * fLeak);
    S.holdK = uilleann ? 0.f : body ? .65f : float(fLipHold);
    S.nzK = float(body ? .28 * fNoise : fNoise);
    const double fc0 = horn.fc * fFc, fbell = horn.bell;
    const double ang = horn.angle * PI / 180, x00 = horn.x0, fr = horn.fr * fReedF;
    // The family scales the bore and its clock together. Limit the
    // fingering in those coordinates, so the end keys can still bend.
    const double hz = uilleann || row == 10 ? std::clamp(c.hz, 12., 8000.) * size
                                            : std::clamp(c.hz * size, 12., 8000.);
    const double d = 12 * s88m::log2(hz / fLow); // semitones over the lowest note
    // the register: the first (written Bb3 to C#5), the octave key (to F#6), the altissimo (a twelfth and more over a
    // fingering, with the octave key: it speaks only with the tract's help). A little hysteresis at each break
    const double up = 0.3;
    int mode = d < 15.5 + (S.mode > 1 ? -up : up) ? 1 : d < 32.5 + (S.mode > 2 ? -up : up) ? 2 : d < 39.5 + (S.mode > 3 ? -up : up) ? 3 : 4;
    if (first) mode = d < 15.5 ? 1 : d < 32.5 ? 2 : d < 39.5 ? 3 : 4;
    // The long paired-reed cone can split between the fingered fundamental
    // and the overblown partial with the sax vent. Approximate its second
    // register by a shorter effective bore with more open tone holes.
    const bool contra = S.paired && mi == 3;
    if (contra && mode == 2) mode = 1;
    if (S.cyl) { // (the chalumeau to its throat notes, the twelfth over it, the altissimo)
        const double b1 = 18.5 + (first ? 0 : S.mode > 1 ? -up : up), b2 = 37.5 + (first ? 0 : S.mode > 2 ? -up : up);
        mode = d < b1 ? 1 : d < b2 ? 2 : 3;
    }
    // Over its range with the throat at rest the horn did not speak at all. Without the tract's help it goes on up the
    // second register, as on a shorter horn; THROAT tuned to the note (0.6 and over) is the altissimo proper.
    if (mode > 2 && c.posZ < .6f) mode = 2;
    const int fromMode = S.mode;
    S.mode = mode;
    S.part = S.cyl ? 2 * mode - 1 : mode;
    const double fFing = hz / S.part, dFing = 12 * s88m::log2(fFing / fLow);
    // the apex: the mouthpiece stands in for the missing cone, its volume the cone's (Benade). Its length here is
    // Legacy path only: 2.6 times the size's apex for the low notes, where a shorter one lets a
    // suddenly blown note jump the octave (the cone's first resonance is weaker than its second), and the size's own
    // by the top of the second register, where a long one would set its half-wave notch on the note
    const double xk = d <= 6 ? 0 : d >= 24 ? 1 : (d - 6) / 18;
    const bool high = S.part > 2 && !S.cyl && !S.paired; // (a saxophone's altissimo, the throat tuned: past a longer stub, or on less breath, it does not speak)
    // A rigid mouthpiece or bocal does not shorten with each fingering.
    const double x0 = body ? x00 : x00 * (2.6 - 1.6 * xk) *
        (high ? std::min(1.2, FITP("apex", fit(fitted::WIND_APEX))) : FITP("apex", fit(fitted::WIND_APEX)));
    // the bell notes (the lowest four, every hole shut): the bell's cutoff, not the lattice's, and they radiate from the bell alone
    const double wb = dFing >= 4 ? 0 : dFing <= 0 ? 1 : (4 - dFing) / 4;
    double fc = fc0 * s88m::pow(fbell / fc0, wb);
    if (contra) fc *= 1 + .44 * std::clamp((d - 12) / 4., 0., 1.);
    // (the top of the second register and the altissimo sound near the cutoff: their own resonance must still come
    // back, so the end there is taken to reflect up to a little over the note, as the short tube's few holes do)
    // each fingering of a clarinet opens holes of its own, so each note has a colour of its own: the holes' cutoff moves up
    // and down a little from key to key, the same each time. (All alike, it was synthetic. The spread is fitted to the
    // recorded clarinet's, note to note; which note is the brighter is a guess: docs/WIND.md 20)
    static constexpr float COLOUR[19] = { .1f, -.6f, .7f, -.2f, .9f, -.9f, .3f, .8f, -.7f, .2f, -.4f, 1.f, -.8f, .5f, -.1f, -1.f, .6f, -.5f, .9f };
    if (high) S.holdK = 0; // The throat selects a higher register.
    if (S.cyl) fc *= s88m::pow(2.0, .45 * double(COLOUR[((c.note - int(horn.low)) % 19 + 19) % 19]));
    if (fc < 1.5 * hz) fc = 1.5 * hz;
    // ---- the player
    const float vel0 = row == 10 || uilleann ? .7f + .1f * clip(c.vel, 0, 1) : clip(c.vel, 0, 1); // (a bag blows alike, however the fingers fall)
    // over the range a horn speaks only near one breath, softer it is silent and louder the reed shuts: the player
    // keeps to that, and the loudness is let follow a little (the output's gain, below)
    const float over = S.paired || S.cyl || S.part > 2 ? 0.f : clip(float(d - 31.5) / 4, 0, 1);
    const float mid = .6f + .15f * clip(float(d - 38) / 4, 0, 1), velr = vel0 + (mid - vel0) * .97f * over;
    // under a reed's threshold there is no note: the softest touches keep just over it, and the player shades them the rest of the way
    static const float LEAST[12] = { .27f, .26f, .34f, 0, 0, 0, 0, 0, .15f, .33f, 0, 0 };
    const float least = LEAST[row], under = velr < least ? least - velr : 0.f, vel = velr + .9f * under;
    // EMBOUCHURE: the control's travel squared, so the middle is a relaxed lip and the top end the bite that chokes
    const float E0 = clip(c.posY, 0, 1), E = E0 * E0;
    // a bend (the pitch moved from the key's, by the wheel or a route) is the lip and the throat: looser and lower down
    double dev = 12 * s88m::log2(hz / size / (440 * s88m::pow(2.0, (double(c.note) - 69) / 12)));
    dev -= 12 * double(int(dev / 12 + (dev >= 0 ? 0.5 : -0.5)));
    const float bend = clip(float(dev), -3, 3);
    S.embT = clip(E + 0.06f * bend, 0, 1);
    // (on the Table the cane is heard for itself, Deeds.h: a soft one shuts at a light blow, so it beats hard and buzzes at a pitch of its own, a
    // little flat; a hard one hardly beats, is dark and round, a little sharp, and takes longer to wake. The player gives each the breath it wants)
    const float caneSetting = c.deeds && c.deeds->cane >= 0 ? 2 * clip(c.deeds->cane, 0, 1) - 1 : 0.f; // -1 soft .. 0 .. 1 hard
    const float R = c.deeds && c.deeds->cane >= 0 ? .5f : clip(o.damp / 100, 0, 1);
    const float kR = 0.6f + 0.8f * R;                            // the reed's stiffness, soft .. hard
    // BREATH: how hard it is blown. A player playing softly closes the reed's opening with the lip as the breath
    // falls (the closure pressure, the flow's scale and the sound's pressure all fall with the opening), so the
    // breath moves the mouth pressure and the opening together: soft is quiet and dark, loud is open and bright
    const float B = clip(c.pos, 0, 1) * (0.7f + 0.3f * vel);
    // Preserve the calibrated level at velocity 100 without starving the reed at pianissimo.
    // Paired blades need enough opening to sustain the low registers.
    const float share = S.paired ? .76f+.31f*vel : .32f+.864f*vel;
    S.dynT = (0.15f + 0.85f * B) * float(s88m::pow(double(share), fDynV));
    // (the pressure over the reed's closing one: the lip closing for a soft note raised it, so soft notes beat harder
    // than loud ones; GAMV takes the breath down with the lip, as a player does)
    // (BREATH drawn down on a saxophone: the lip closes, by dynT, and the pressure falls less, down to where it no longer
    // speaks. In step, the reed stopped beating under BREATH 65 and the note was louder, duller and sharp)
    const float knee = float(FITP("bknee", .6)), hush = !S.paired && !S.cyl && B < knee ? knee * float(s88m::pow(double(B / knee), FITP("bexp", .35))) * clip(B * 12 - .9f, 0, 1) : B;
    S.gamT = 0.75f * hush / kR * float((high ? std::max(1.16, fGamS) : fGamS) * s88m::pow(double(share), fGamV));
    if (S.cyl && vel < .8f) { // (a soft clarinet is blown so near its threshold that the reed no longer beats: nearly a sine, the third
        const float soft = 1 - vel / .8f; // partial 20 dB down. Ours beat on at any touch. The twelfths speak less readily, so are eased less)
        S.gamT *= 1 - (mode == 1 ? .25f : .1f) * soft * soft;
    }
    S.nzT = clip(o.breath / 100, 0, 1);
    S.grT = c.growl >= 0 ? c.growl : clip(o.snap / 100, 0, 1);
    S.trT = clip(c.posZ + 0.05f * bend, 0, 1);
    // ---- a new note (or a slur onto one): the tongue, the accent, the scoop
    if (first || c.note!=S.note) {
        // A pad closing excites a short mechanical transient at the bore.
        // Keep its noise independent of the reed's turbulence sequence.
        S.keys.s=c.seed|1;
        S.keyImpact=.009f*c.shift*(c.player>0 ? c.handling/c.player : 0);
        S.keyDecay=float(s88m::exp(-1/(.0035*rt)));
    }
    S.velT = vel;
    if (first) {
        S.vel = S.velT;
        S.tongue = TG; S.seed = c.gesture();
        // (the lip opens as the breath builds: recorded, .15 to .35 s at pp, .02 to .05 s from mf up, the clarinet's the slower)
        S.swell = S.cyl ? .85f : S.paired ? .6f : .75f;
        S.swellK = float(s88m::exp(-1 / ((S.cyl ? .026 : S.paired ? (mi > 1 ? .014 : .009) : .012) * (1 + (S.cyl || S.paired ? 9 : 20) * double((1 - vel) * (1 - vel))) * rt)));
        S.accent = 0.45f * vel * TG;
        // a player hears the note before it sounds, and the mouth is shaped for it: a small push at its pitch as it
        // starts, so the bore takes the register meant at once (without it the low notes began an octave up, were let
        // go and began again: a hole of 20 dB, 80 ms into the note)
        S.lead = float(FITP("lead", .25)); S.leadK = float(s88m::exp(-1 / (FITP("leadt", .09) * (size > 1 ? size : 1) * rt))); S.leadP = 0; S.leadW = float(hz / sr);
        S.tau = S.tauT = TG > 0.05f ? 1.f : 0.f;
        S.tHold = 0.004 + 0.014 * TG * (1.2 - 0.6 * vel);
        S.tauK = 1 - float(s88m::exp(-1.0 / ((0.0015 + 0.012 * (1 - TG)) * rt)));
        S.emb = S.embT - 0.22f * (1 - E) * (1 - 0.6f * TG); // (the lip settles: the note starts a little flat and dark)
        S.scoop = 0.03f * (1 - E) * (1 - 0.6f * TG); // (and the jaw comes up: the reed's give, a longer horn, settles)
        if (body) {
            S.scoop *= stroke.scoop;
            if (mode==1) S.lead *= 1 + .6f * clip(float(16-d)/8,0,1);
            // Let the free vibration take over after register lock.
            S.leadK = float(s88m::exp(-1 / ((S.paired ? .085 : .055) * std::max(1., size) * rt)));
            S.puff = .002f * (1 + color);
            S.tauK /= 1 + .6f * timing;
            S.accent *= 1 + color;
        }
        S.gam = 0;
        S.dyn = S.dynT;
        S.tr = S.trT;
        S.note = c.note;
        S.ghz = 115;
        S.tc = 0;
        S.tn = 0;
        S.fixes = 0;
    } else if (light) {
        // the tip of the tongue on the reed: it stops for a moment, on breath that stays up behind it, and is let go. The lip
        // keeps its hold and the reed its opening; only the register is found again, as in a slur
        wind::Touch u = wind::touchOf(c, *how, S.tn, S.seed, ++S.notes);
        const float own = std::max(1 - float(S.env), 1 - u.run);
        u.shut += (.97f - u.shut) * .4f * own; u.off *= 1 + own;
        if (mode < fromMode) { u.shut *= .45f; u.hold *= .6f; } // (down over the break the bore starts again by itself: a tongue on top of that chokes the note)
        const bool moved = c.note != S.note;
        const double room = PART * S.tn;
        if (moved && S.asked && S.swap >= 1) refinger(S); // (the last note's fingering still waits: it has its turn now, or the note was never there)
        S.note = c.note; S.tongue = TG; S.fixes = 0; S.crack = 0; S.tn = 0;
        u.shut = std::min(.97f, u.shut * 1.12f); u.hold = std::min(u.hold + .006f, float(room)); // (it is there from when it has landed)
        touchBreath(S, u, rt);
        // the tip lands on the reed over some milliseconds, and the fingers move under it. (It landed in one and a half,
        // pressing the reed shut, with the fingers already moving: 8 ms of the bore's scatter came out at the note's full
        // level and was cut off, a tick on every note, docs/WIND.md 20)
        S.tauK = 1 - float(s88m::exp(-1 / (LAND * rt)));
        if (moved) ask(S, std::min(WAIT, std::max(room, CATCH * S.late))); // (the same key again leaves the change it asked for as it stands)
        S.accent = (.12f + .2f * u.weight) * vel;
        if (mode < fromMode) S.tc = -float(FITP("tcd", S.paired ? .018 : .012));
        if (S.lead < 1e-3f) S.leadP = 0;
        S.lead = std::max(S.lead, moved ? .4f : .25f); S.leadK = float(s88m::exp(-1 / (.07 * rt))); S.leadW = float(hz / sr);
    } else if (c.note != S.note) { // (a slur: the fingers move, the tongue stays put)
        const bool back = S.asked && S.swap >= 1 && c.note == S.down; // (back to a key still held, from one let go before the fingers moved)
        if (S.asked && S.swap >= 1 && !back) refinger(S);
        S.note = c.note; S.fixes = 0; S.crack = 0; S.tn = 0;
        if (back) S.asked = false; else ask(S, 0);
        S.tHold = std::min(S.tHold, S.t); // (no tongue in a slur: one put there for the note before comes away)
        S.accent = .4f; // (a push of breath under the fingers' move: with none, a slurred note more often stays in the way of moving it came from)
        // down over a register's break the player eases the breath and builds the support again, as at a note's
        // start, or the cone stays up in the register it was in (fitted: without it most slurs down over the break
        // land an octave high)
        if (back) S.tc = std::max(S.tc, .1); // (nothing has moved: the support stands)
        else if (mode < fromMode) S.tc = -float(FITP("tcd", S.paired ? .018 : .012));
        // (and the mouth leans at the new note's pitch, as at a start: a slur over the break fell silent for a tenth of a second)
        if (S.lead < 1e-3f) S.leadP = 0; // (from nothing: begun part way through its wave it was a step in the breath)
        S.lead = float(FITP("slead", .4)); S.leadK = float(s88m::exp(-1 / (.09 * rt))); S.leadW = float(hz / sr);
    } else if (mode != fromMode) { // (bent over a register's break under one key: the fingering changes all the same)
        if (!S.asked) ask(S, 0);
    }
    // ---- the reed (its constants from the lip as it is now, set again each block)
    // (a clarinet's lip is never quite still: its loudness and pitch stay put, but its brightness wanders. Three slow swings, begun
    // where this breath's dice put them, sized to the recorded clarinet's)
    float lip = 0;
    if (S.cyl) {
        const float a = float(S.t), from = float(S.seed % 997) * .0063f;
        lip = .021f * (s88m::sin(5.3f * a + from) + .8f * s88m::sin(9.7f * a + 2 * from) + .6f * s88m::sin(17.f * a + 3 * from));
    }
    if (body) lip = .005f * player * s88m::sin(23.f * float(S.t) + float(S.seed % 997) * .0063f);
    const float e = clip(S.emb + lip, 0, 1);
    const float hE = float(s88m::pow(2.0, 0.5 - 2.0 * e)); // the lip's rest opening: 1.4 loose .. 1 .. 0.35 tight
    // a bite: the lip itself presses the reed toward the lay, its tip opening closes and at the end the reed chokes
    const float bite = e < 0.7f ? 0 : (e - 0.7f) / 0.3f;
    S.yRest = 1 - bite * bite;
    const double om = 2 * PI * fr * std::sqrt(double(kR)) * (0.9 + 0.2 * e) * s88m::exp2(.75 * double(caneSetting)) / sr;
    S.om2 = float(om * om);
    const float q = float(fDamp) * (0.22f + 0.45f * (1 - e) * (1 - e) + 0.15f * e * e); // the lip's damping: a loose lip covers more reed
    S.qh = float(q * om / 2) * (1 + .8f * (caneSetting > 0 ? caneSetting : .75f * caneSetting));
    const float H = hE * S.dyn;                               // the opening: the lip's, and the breath's
    // zeta: the slit's flow against the bore's, the root of the opening; the breath's share falls faster (as the lip
    // closes for a soft note it covers the slit's sides too: fitted, so soft notes are near sine and dark, loud ones
    // beat and are bright, and a middling lip starts the low notes in the low register)
    S.zetaT = (1 - (caneSetting > 0 ? .1f : .25f) * caneSetting) * float(1.3 * fZeta * std::sqrt(double(hE / kR)) * s88m::pow(double(S.dyn), fZDyn));
    S.lam = 0.35f;
    S.inv = float(1 / om);
    // the gamma is over the closure pressure, which the opening sets: a tight lip shuts at less breath
    S.gamT /= H;
    if (caneSetting > 0) S.gamT = std::min(S.gamT, .44f) + .55f * std::max(0.f, S.gamT - .44f) * (1 - .4f * caneSetting) + .45f * (1 - caneSetting) * std::max(0.f, S.gamT - .44f);
    else S.gamT *= 1 - .22f * caneSetting;
    // (a hard one closes by rolling down the lay, a little at a time; a soft one slaps onto it. And its sound has that much less, or more, on top)
    S.lay = S.cyl && caneSetting == 0 ? .22f : std::max(0.f, .5f * caneSetting);
    if (body) {
        S.lay += row == 3 ? .18f : .07f;
        S.zetaT *= (1 + .34f * color) * (1 + (stroke.drive - 1) * (vel - .65f));
    }
    if (body) {
        // The throat reinforces the intended register during a low start.
        // Pressure feedback acts on the reed, not on radiated sound.
        S.support = .48f * clip(float(18-d)/5,0,1);
        if (row >= 6) S.support += .6f * clip(float(6-d)/4,0,1);
        S.mouth.bandpass(hz, 5., 1, sr);
    }
    if (body && row==3) S.gamT *= 1.12f;
    if (body && row==2) {
        S.qh *= 1.5f;
        S.gamT *= 1 + .3f * clip(float(d-23)/6,0,1);
        S.zetaT *= 1 - .25f * clip(float(d-24)/6,0,1);
    }
    if (body && row>=6) S.qh *= 1 + .55f * clip(float(4-d)/2,0,1);
    if (body && row==4) S.gamT *= 1 + .055f * clip(float(d-29)/4,0,1);
    S.edge = caneSetting == 0 ? 1 : float(s88m::exp2(-1.9 * double(caneSetting))); S.edgeK = float(1 - s88m::exp(-2 * PI * 750 / rt));
    // ---- the bore: the cone to its apex sounds the fingering's first resonance; the apex as a pipe of its own
    // there and back along the whole cone; shortened for what the reed's own flow and the lip's give add, by the
    // size's table (TUNE: fitted, each note played at its size's preset and measured)
    // WindBody.h holds the new engine-only residuals. Other instruments keep their own tables.
    const double cents = (S.cyl ? 0. : tuneAt(sz, d)) + (!body && S.paired ? caneCorrection(mi,d) : 0.) + (uilleann ? double(fitted::keyAt(UILLEANN_TUNE, 0, d)) : FITP("tune", body ? correction(row,d,c.vel) + pitch : fitted::keyAt(fitted::WIND_TUNE, row, d)));
    // (the scoop: at a note's start the jaw is low and the lip loose on the reed, its give a longer horn; it settles
    // over about 100 ms. Fitted to the recorded saxophones' flat starts, docs/WIND.md 7)
    // (the ear: the note heard against the note meant, the bore's equivalent length moved against the error by the
    // lip's give, holdK cents a cent, at most 100: FitTables.h WIND_LIPHOLD, 0 disables correction)
    double hold = 0;
    if (S.holdK > 0) {
        if (first || S.tn == 0) { S.ear.reset(); S.earErr = 0; }
        S.ear.set(hz, sr, body ? .064 : .15);
        if (body) {
            // Reject octave crossings during the tongue transient. A weak
            // fundamental can only ask the jaw for a small adjustment.
            S.ear.b1.bandpass(hz, 3, 1, sr);
            S.ear.b2.bandpass(hz, 3, 1, sr);
        }
        S.holdC = clip(S.holdK * S.earErr, -100, 100);
        hold = body ? clip(S.holdC, -4, 4) : double(S.holdC);
    }
    double Dtot = sr / fFing * (S.cyl ? 0.5 : 1.) * s88m::pow(2.0, (cents + hold - 14 * double(caneSetting)) / 1200) * (1 + double(S.scoop));
    S.deeds = c.deeds;
    double all = 1, sounds = 1;                            // the whole of it, there and back, and how much of that this note uses
    if (S.deeds) { // (with a joint taken off no note is lower than what is left; and one whose open hole is under water has a wall there)
        const Deeds& deeds = *S.deeds;
        all = sr / fLow * (S.cyl ? .5 : 1.);
        Dtot = std::min(Dtot, std::max(.12, double(deeds.keep)) * all);
        sounds = std::min(1., Dtot / all);
        const double depth = double(deeds.deep) * .02 / C_AIR * sr;
        S.shutT = sounds * all > all - depth + 1 ? clip(deeds.shut, 0, 1) : 0; if (first) S.shut = S.shutT;
        S.wallK = deeds.stuck ? 0.f : float(2 * PI * 12 / sr);
        if (S.shutT > 0) Dtot = std::max(.2 * Dtot, Dtot - double(deeds.shorter) * .02 / C_AIR * sr);
    }
    double dS0 = 2 * x0 / C_AIR * sr;
    // the lip's give adds to the mouthpiece's volume: a looser lip is a longer apex, a lower note (Nederveen's
    // equivalent volume of the reed)
    const double give = 0.16 * (double(hE / kR) - 1);
    double dS = dS0 * (1 + (give < -0.12 ? -0.12 : give > 0.5 ? 0.5 : give));
    if (dS > 0.42 * Dtot) dS = 0.42 * Dtot;
    if (dS > MAXS) dS = MAXS;
    if (dS < 3) dS = 3;
    if (S.cyl) dS = 0; // The side branch is separate from the main bore.
    // the open end: a low-pass at the cutoff, its delay and the walls' taken off the line
    S.endLp.lowpass(fc, 0.75f, sr);
    S.hiRefT = float(fHiRef); if (first) S.hiRef = S.hiRefT;
    const double L = Dtot / sr * C_AIR / 2;                // the complete cone's length (m)
    S.loss.fit(S.cyl ? 2 * 3e-5 / horn.angle * L : coneLoss(ang, x0, L), hz, hz * 4 < sr * 0.4 ? hz * 4 : sr * 0.4, sr);
    const double wf = 2 * PI * hz / sr;
    double lr, li;
    S.endLp.response(wf, lr, li); // (the end's reflection: the low-pass, and over it the part that comes back from further down)
    const double tau = Biquad::phaseDelayOf(S.hiRef + (1 - S.hiRef) * lr, (1 - S.hiRef) * li, wf) + S.loss.phaseDelay(wf);
    double dMain = Dtot - dS - tau;
    S.stubG = S.cyl ? .09f : .995f;
    if (S.cyl) {
        // A small part of the return travels the barrel twice. It is a
        // side path on the cylinder, not the cone's missing apex. Subtract
        // its group delay from the main path (pM and pS each carry half).
        dS = std::clamp(.045 * Dtot, 3., MAXS);
        dMain -= .5 * S.stubG * dS;
    }
    // the reed to the vent: the register hole at the middle of the cone, a node of the second resonance; for the
    // altissimo a vent at a third or a quarter, as its fingerings open (a node of the resonance it sounds)
    int dA = int((Dtot / (mode < 2 ? 2 : mode) - dS) / 2);
    if (S.cyl) dA = int(Dtot / (mode == 1 ? 6 : 2 * S.part)); // (a node of the resonance it sounds)
    // The vent stays under the same finger while the mouth moves.
    // Moving an integer tap against the gliding bore was a pitch impulse.
    if (body && !first && !S.asked && mode == fromMode) dA = S.dAT;
    if (dA < 2) dA = 2;
    if (dA > MAXA) dA = int(MAXA);
    double dB = dMain - 2 * dA;
    if (dB < 3) dB = 3;
    if (dB > MAXB) dB = MAXB;
    S.dST = dS; S.dBT = dB; S.dAT = dA;
    if (S.deeds) S.walls.set(*S.deeds, dB, (dS + 2 * dA) / all, sounds, size, sr);
    if (first) { S.dS = dS; S.dB = dB; S.dA = dA; S.swap = 1; S.asked = false; S.down = c.note; S.lips = 1; }
    S.regT = mode > 1 ? 1.f : 0.f;
    S.reg.set(fFing * 2.f, 0.4f, sr);
    if (first) S.reg.open = S.reg.target = S.regT;
    // the vocal tract: a resonance upstream whose place the throat sets, from open and low to tuned near the note; its
    // strength grows as it is tuned (Chen, Smith and Wolfe: tuned a little over the note in the altissimo). In the
    // altissimo the bore's own resonances are weak (over the lattice's cutoff) and the tuned tract's sets the note: here
    // that balance is struck by a tract four times as strong there (fitted: the bore's end is kept reflecting up there so
    // the other registers hold, so the tract is made the stronger instead of the bore the weaker)
    const double T = clip(S.tr, 0, 1);
    double ft = hz * s88m::pow(2.0, 2.2 * (T - 0.72));
    ft = ft < 180 ? 180 : ft > 2600 ? 2600 : ft;
    const double tq = 0.3 + (mode >= 3 ? 8.0 : 1.7) * (T < 0.3 ? 0 : T > 0.8 ? 1 : (T - 0.3) / 0.5);
    S.tract.bandpass(ft, 8, tq, sr);
    // turbulence at the slit: a broad band around 2 kHz
    S.airBp.bandpass(2200, 0.7, 1, sr);
    S.leakBp.bandpass(3000, 0.6, 1, sr); // (the leak's hiss: broad, about 3 kHz)
    S.ear1.bandpass(hz, 8, 1, sr);
    S.ear2.bandpass(std::min((S.cyl ? 3 : 2) * hz, sr * 0.45), 8, 1, sr);
    // the bell notes radiate from the bell alone: a first-order high-pass there
    S.bellT = float(wb * fBellW);
    S.cap0 = float(0.35 + 0.05 * wb);
    if (first) { S.zeta = S.zetaT; S.bellW = S.bellT; S.room = S.cap0 + .15f * S.tongue; }
    S.bellK = float(1 - s88m::exp(-2 * PI * fbell * 0.12f / sr));
    // (the holes radiate their flow's rise up to where their size is about a sixth of the wave, ka = 1: holes of about a
    // centimetre on the tenor, 5.4 kHz; fitted against the recorded saxophones' spectra, docs/WIND.md 7)
    // At the foot of the bassoons, the full bell carries the fundamental.
    const double corner = body && row >= 6 ? 1.25 - 1.13 * wb :
                          bari ? 1.25 - .84 * wb : fRad;
    S.radK = float(1 - s88m::exp(-2 * PI * fbell * corner / sr));

    S.gainT = 9.f * float(s88m::pow(10.0, double(over * (vel0 - .6f)) * .6 - double(under)));
    if (body) {
        // Ease the step where the octave key changes the emitting holes.
        const float vent = clip(1 - std::abs(float(d) - 16) / 3, 0, 1);
        // Compensate for the full bell's greater low-frequency output.
        if (row >= 6) S.gainT *= float(1 - .55 * wb);
        S.gainT *= float(s88m::exp2((level - (row == 2 ? 4.8f : 0.f) * vent) / 6.0206));
    }
    if (caneSetting != 0) S.gainT *= float(s88m::exp2(double(caneSetting) * (caneSetting > 0 ? .9 : 1.05))); // (a player asks as much of either)
    if (first) S.gain = S.gainT; // (the presets about as loud as the sampled saxophones played the same; fully blown, a note peaks near 2)
}

void start(Mem m, const Ctl& c) {
    Sax& S = state<Sax>(m);
    S.rng.s = c.seed | 1;
    S.lower = S.lower1 = S.y = S.y1 = 1;
    control(m, c, true);
    if (S.tau > 0) S.lower = S.lower1 = S.y = S.y1 = 0; // (a tongued note: the tongue is on the reed before the note, not slapped onto it)
}
void block(Mem m, const Ctl& c) { control(m, c, false); }

// one sample at the model's rate
float core(Sax& S, float* b, float pm) {
    const float dt = 1 / S.sr;
    S.t += double(dt);
    S.scoop *= S.kScoop;
    S.tc += double(dt);
    S.tn += double(dt);
    // ---- the breath
    if (S.held) {
        if (S.stage == 0) { S.env += double(dt / (S.eA * (1 - 0.8f * S.tongue))); // (behind a tongue the breath is built before the note: sooner)
            if (S.env >= 1) { S.env = 1; S.stage = 1; } }
        else S.env += (S.eS - S.env) * double(dt / S.eD * 3);
    } else S.env -= S.env * double(dt / S.eR * 4.6f);
    if (S.env < 1e-20) S.env = 0;
    const float env = float(S.env);
    const float k = S.kCtl; // the controls follow in about 7 ms
    S.gam += (S.gamT - S.gam) * k;
    S.dyn += (S.dynT - S.dyn) * k;
    S.emb += (S.embT - S.emb) * (S.t < 0.4 ? S.kLip : k);
    S.tr += (S.trT - S.tr) * k;
    S.nz += (S.nzT - S.nz) * k;
    S.gr += (S.grT - S.gr) * k;
    S.vel += (S.velT - S.vel) * k;
    S.gain += (S.gainT - S.gain) * k;
    S.zeta += (S.zetaT - S.zeta) * S.kLen; S.hiRef += (S.hiRefT - S.hiRef) * S.kLen; S.bellW += (S.bellT - S.bellW) * S.kLen;
    // the lines' lengths follow the lip and the bend; from one fingering to the next the bore changes over
    if (!S.asked) {
        S.dS += (S.dST - S.dS) * double(S.kLen);
        S.dB += (S.dBT - S.dB) * double(S.kLen);
        if (S.dA != S.dAT) S.dA += S.dAT > S.dA ? 1 : -1;
    }
    S.since += double(dt);
    if (S.asked && S.swap >= 1 && S.since >= S.wait) refinger(S);
    if (S.swap < 1) S.swap = S.swap + S.swapK < 1 ? S.swap + S.swapK : 1.f;
    if (!S.asked) S.reg.target = S.regT;
    const float in = S.swap < 1 ? S.swap * S.swap * (3 - 2 * S.swap) : 1;
    // ---- the tongue: on the reed at the note's start, away after the breath has built behind it
    tongueAway(S);
    if (S.stopped) S.tau = S.tau + S.stopR < 1 ? S.tau + S.stopR : 1.f; else S.tau += (S.tauT - S.tau) * S.tauK;
    // ---- the mouth: the breath (an accent on a struck note), the hum in the throat, less the tract's answer to the flow
    S.push = snap0(S.push + (S.accent * float(s88m::exp(-S.tn / 0.07)) - S.push) * k); // (the chest pushes over some milliseconds too)
    float gm = S.gam * env * (1 + S.push);
    // a player starts a note at a little over its threshold and lets the support build behind it: the low register
    // takes hold first, and holds (the regimes' hysteresis) once the breath is full. Blown at once to full, a cone
    // overblows to the octave, as a beginner's low notes crack
    // (a tongued note has the breath built up behind the tongue: its support comes sooner)
    // (and after a cracked start or a slur down over the break, from a moment under the threshold: tc < 0)
    const float cap = S.cap0 + 0.15f * S.tongue + float(S.tc) * (1.5f + 10 * S.tongue);
    S.room += ((cap < 2 ? cap : 2) - S.room) * S.kLen;
    if (gm > S.room) gm = S.room;
    if (S.gr > 0.001f) {
        S.gwob += (S.rng.bi() * 0.05f - S.gwob) * S.kWob;
        S.gph += double(S.ghz * (1 + S.gwob)) / double(S.sr);
        S.gph -= double(int(S.gph));
        const float ph = float(S.gph) * 2 * float(PI);
        const float sn = s88m::sin(ph), cs = s88m::cos(ph); // (sin 2x = 2 sin x cos x, sin 3x = sin x (3 - 4 sin^2 x))
        const float hum = sn + sn * cs + 0.25f * sn * (3 - 4 * sn * sn);
        gm += S.gr * env * (0.55f * S.gam * hum + 0.06f * hum);
    }
    gm += pm * 0.1f;
    S.lean = snap0(S.lean + (S.lead - S.lean) * S.kLen); // (it leans in and does not jump: the wave may be anywhere when the next note asks for more of it)
    if (S.lead > 1e-3f || S.lean > 1e-3f) {
        S.leadP += S.leadW; if (S.leadP >= 1) S.leadP -= 1;
        gm += S.lean * env * s88m::sin(2 * float(PI) * S.leadP);
        S.lead *= S.leadK;
    }
    // ---- the waves coming back to the reed: from the bore, and from the apex (an open end: -1)
    float pM = rd(b, AL, S.w, S.dA);
    if (in < 1) pM = in * pM + (1 - in) * rd(b, AL, S.w, S.dAwas);
    float apex = lagrange(b, STUB, S.w, S.dS);
    if (in < 1) apex = in * apex + (1 - in) * lagrange(b, STUB, S.w, S.dSwas);
    // The reed covers the branch as it closes. Keep the two paths
    // complementary so the junction cannot add energy to the bore.
    const float pS = S.cyl ? pM + S.stubG * clip(S.y, 0, 1) * (apex - pM) : -S.stubG * S.rel * apex;
    const float pin = pM + pS;
    // ---- the flow: Bernoulli's through the slit (its opening the reed's, the tongue's pressed shut), the reed's own
    // sweep and the turbulence as known flows. p = u / 2 + pin (two pipes of one impedance in parallel)
    // The effective gap and swept volume include both moving blades.
    const float gap = S.paired ? .5f*(S.y + S.lower) : S.y;
    const float sweep = S.paired ? .5f*((S.y-S.y1)+(S.lower-S.lower1)) : S.y-S.y1;
    const float open = (gap > 0 ? S.lay > 0 ? gap * gap * (1 + S.lay) / (gap + S.lay) : gap : 0) * (1 - S.tau) * (1 - S.tau);
    const float air = S.nz > 1e-4f ? S.airBp.run(S.rng.bi()) : 0.f; // (no air asked for: no noise drawn)
    const float ux = -S.lam * sweep * S.inv + S.nz * S.nzK * 0.35f * (S.u > 0 ? S.u : -S.u) * air;
    // The mouth's pressure is the breath less the tract's answer to this same flow (the tract's filter is b0 u + z1, z1
    // known): solved with the flow, not a sample late. (A sample late, the valve's infinite slope at no pressure
    // across it made the tract and the reed a loop that sang on its own, at -61 dBFS, after the breath had stopped.)
    // With c = 1 + 2 b0, the pressure across the reed is A - c v, and c v = c W sqrt|A - c v| sign(A - c v)
    const float tb0 = S.tract.b0, c1 = 1 + 2 * tb0;
    const float A = gm - S.tract.z1 - pin - ux * (0.5f + tb0);
    // Additional pressure loss in the short channel between the blades.
    const float channel = S.paired ? 1.f/(1.f+.18f*open) : 1.f;
    const float W = S.zeta * open * 0.5f * c1 * channel; // (solved for c v, v = u_b / 2)
    const float W2 = W * W, aA = A < 0 ? -A : A;
    float v = 0.5f * (-W2 + std::sqrt(W2 * W2 + 4 * W2 * aA)) / c1;
    if (A < 0) v = -v;
    const float ub = 2 * v;
    float u = clip(ub + ux, -4, 4);
    S.u = u;
    const float p = clip(u * 0.5f + pin, -8, 8);
    const float pmouth = gm - (tb0 * u + S.tract.z1);
    // ---- the reed moves: a damped spring pushed shut by the pressure across it, stopped by the lay
    float dp = pmouth - p;
    if (S.support > 0) {
        dp -= S.support * clip(S.mouth.run(p),-.5f,.5f);
    }
    // (before a note the tongue presses the reed shut; stopping one it lies on the reed and damps it, closing the slit
    // as it comes: pressed onto the lay at the end of a soft note the reed beat on it and clicked, docs/WIND.md 10.0)
    // (one that comes between two notes lies on it too, the slit closing under it; pressed there, it slammed the reed shut)
    const float yr = S.stopped || S.notes ? S.yRest : S.yRest - 1.5f * S.tau;
    const float qh = S.stopped ? S.qh * (1 + 6 * S.tau) : S.qh;
    const float shaken = S.deeds && S.deeds->shake ? S.deeds->shake[S.shook] : 0.f; // (the whole of it is hit, and the reed with it)
    float yn = ((2 - S.om2) * S.y - (1 - qh) * S.y1 + S.om2 * (yr + shaken - dp)) / (1 + qh);
    yn = clip(yn, -1, 4);
    if (S.paired) {
        // Different compliance on the two sides. Contact dissipates relative
        // velocity at a closed gap while allowing the pair to move together.
        const float k_ = .88f*S.om2, friction = 1.12f*qh;
        float lower = ((2-k_)*S.lower-(1-friction)*S.lower1+k_*(yr-1.045f*dp))/(1+friction);
        lower = clip(lower,-1,4);
        if (lower+yn < 0) {
            S.y = yn = .5f*(yn-lower);
            S.lower = lower = -yn;
        }
        S.lower1 = S.lower;
        S.lower = lower;
    } else if (yn < 0) { yn = 0; S.y = 0; } // (it beats: it lies on the lay until the pressure lets it go)
    S.y1 = S.y;
    S.y = yn;
    // ---- the waves leave the reed
    wr(b, STUB, S.w, S.cyl ? pM : snap0(p - pS));
    wr(b, AR, S.w, snap0(p - pM));
    // ---- the middle of the cone: the register hole
    float x = rd(b, AR, S.w, S.dA);
    if (S.deeds) { S.shut += (S.shutT - S.shut) * .004f; S.walls.run([&](int k) -> float& { return b[BORE.base + ((S.w - k) & BORE.mask)]; }, S.shut > .5f ? 1.f : -1.f); }
    float xb = lagrange(b, BORE, S.w, S.dB);
    if (in < 1) {
        x = in * x + (1 - in) * rd(b, AR, S.w, S.dAwas);
        xb = in * xb + (1 - in) * lagrange(b, BORE, S.w, S.dBwas);
    }
    const float lowRef = S.endLp.run(xb);
    // (over the cutoff the wave runs on down the open holes: a part of it still comes back, from further down and the bell)
    float refl = -S.loss.run(lowRef + S.hiRef * (xb - lowRef));
    // (once the breath is gone the bore's ring fades, an e-fold each 30 ms: not physics, the guarantee that a voice
    // falls silent, even a bore stopped by the tongue or far under the horn's range, whose walls barely damp it)
    if (!S.held && env < .03f) S.rel *= S.relG; else S.rel = 1;
    if (S.shut > 1e-4f) { // (water stands there: a wall whose face is never still, and that a slow push moves, unless it is too deep for that)
        S.rough += (xb - S.rough) * .16f; S.wall += (xb - S.wall) * S.wallK;
        refl += S.shut * (.95f * (S.rough - 2 * S.wall) - refl);
    }
    if (S.deeds && S.deeds->far) refl += (1 - S.shut) * S.deeds->far[S.shook]; // (what another sounds into the open end)
    refl *= S.rel;
    const float pj = S.reg.run(x + refl);
    wr(b, BORE, S.w, snap0(pj - refl));
    wr(b, AL, S.w, snap0(pj - x));
    S.w = (S.w + 1) & 4095;
    // ---- the player's ear: the octave over the note ten times the note's power (the note itself gone: a crack, not a
    // strong second harmonic, which a low note has), held 30 ms, from 50 ms into the note (or the slur) to two seconds:
    // the note has cracked up. The breath is eased under the threshold for 40 ms, the jaw dropped a little, the mouth
    // leant at the note's own pitch, and the support built again as at a start, so the low register takes hold. Three tries at most: a bitten lip squeaks on.
    // Fitted, not physics: a stand-in for what a player hears and does
    if (S.tn < 2 && S.fixes < 3) { // (it listens only then)
        const float a1 = S.ear1.run(p), a2 = S.ear2.run(p);
        S.e1 += (a1 * a1 - S.e1) * S.kEar;
        S.e2 += (a2 * a2 - S.e2) * S.kEar;
        if (S.tn > 0.05 && S.tn < 2 && S.fixes < 3 && S.e2 > 10 * S.e1 && S.e2 > 1e-4f) S.crack += dt; else S.crack = 0;
        if (S.crack > 0.03f) { S.tc = -0.04; S.emb -= 0.08f; S.lead = .6f; S.crack = 0; ++S.fixes; }
    }
    // ---- the vocal tract hears the flow leave the mouth
    S.tractP = S.tract.run(u);
    // ---- what leaves the horn: the flow out of the open end (the wave arriving less the wave turned back: twice it
    // under the cutoff, where the end is a velocity antinode, once it over, where the wave runs out through the open
    // holes), radiated as a small source radiates, its rise in time; a bell note from the bell alone; the air at the
    // mouthpiece
    float tx = xb + lowRef;
    if (S.deeds) { S.wetLp += (tx - S.wetLp) * .06f; tx += S.shut * (.4f * S.wetLp - tx) + S.walls.leak; }
    // (a hole or a bell radiates its flow's rise in time up to about where its size is a sixth of the wave: a high-pass)
    S.radLp = snap0(S.radLp + (tx - S.radLp) * S.radK);
    float out = tx - S.radLp;
    S.bellLp = snap0(S.bellLp + (out - S.bellLp) * S.bellK);
    out -= S.bellW * S.bellLp;
    out += S.nz * S.nzK * 0.3f * (u > 0 ? u : -u) * air;
    // Turbulence heard at the slit just as the tongue releases.
    if (S.puff && S.tn < .07)
        out += S.puff * (1 - float(S.tn / .07)) * S.nz * std::abs(u) * air;
    // the breath leaking past the reed and the lip, heard from the player: its flow by Bernoulli, the root of the
    // mouth's pressure, so its share of a soft note is larger than of a loud one
    if (S.leakK > 0) out += S.leakK * std::sqrt(gm > 0 ? gm : 0) * (S.held ? 1 : env * env) * S.leakBp.run(S.rng.bi());
    if (S.holdK > 0 && S.tn > 0.05) {
        S.earErr = S.ear.run(p);
        if (S.refit && S.tn < .135) S.ear.err = S.earErr = 0;
    }
    const float dc = out - S.dcX + S.dcR * S.dcY;
    S.dcX = out;
    S.dcY = snap0(dc);
    // (a breath let go: the lips close on it as it falls, so the tone fades from the first, and is
    // small by the time the reed stops beating. Without, it stood at full for 60 ms and lost 20 dB in the next 20: a knock at the
    // end of every note not stopped by the tongue. docs/WIND.md 20)
    S.lips += ((S.held ? 1 : env * env) - S.lips) * S.kCtl;
    float o = dc * S.gain * S.dyn * (1 - S.swell) * S.lips;
    S.swell = snap0(S.swell * S.swellK);
    if (S.paired) {
        S.outLp = snap0(S.outLp + (o - S.outLp) * S.outLpK);
        o = S.outLp * (.18f + .94f * S.vel);
    }
    o = S.radi.run(o);
    if (S.edge != 1) { S.edgeLp = snap0(S.edgeLp + (o - S.edgeLp) * S.edgeK); o = S.edgeLp + S.edge * (o - S.edgeLp); }
    if (S.keyImpact>1e-6f) {
        o+=S.keyImpact*S.keys.bi();
        S.keyImpact*=S.keyDecay;
    }
    if (!(o == o)) { o = 0; } // (never a NaN out; the state is clipped so one cannot stay)
    { // (over 2, rounded off toward 2.5 and never past it: only the loudest notes, fully blown, come near it; the engine
      // takes a voice down well under that)
        const float ao = o < 0 ? -o : o;
        if (ao > 2) { const float x_ = (ao - 2) * 2; o = (o < 0 ? -1.f : 1.f) * (2 + 0.5f * x_ / (1 + x_)); }
    }
    // (a voice is given back 50 ms after it falls silent, with too little breath left, a tenth, to wake the reed again)
    S.quiet = (!S.held && env < .1f && o < 1e-5f && o > -1e-5f) ? S.quiet + 1 : 0;
    return o;
}
float tick(Mem m, float pm) {
    Sax& S = state<Sax>(m);
    if (S.deeds) S.shook = S.deeds->clock ? *S.deeds->clock : 0;
    return tickAt(S, [&] { return core(S, m.buf, pm); });
}

bool done(Mem m) { const Sax& S = state<Sax>(m); return !S.held && S.quiet > int(S.sr * 0.05f); }

} // namespace
float reedOf(const void* state) { return std::max(0.f, static_cast<const Sax*>(state)->y); }
const Model CLARINET = { "CLARINET", start, block, tick, false, done };
const Model BASS_CLARINET = { "BASS CLARINET", start, block, tick, false, done };
const Model REED_CHANTER = { "BAGPIPE", start, block, tick, false, done };
const Model REED_SHEHNAI = { "SHEHNAI", start, block, tick, false, done };
const Model REED_UILLEANN = { "UILLEANN", start, block, tick, false, done };
const Model OBOE = { "OBOE", start, block, tick, false, done };
const Model ENGLISH_HORN = { "ENGLISH HORN", start, block, tick, false, done };
const Model BASSOON = { "BASSOON", start, block, tick, false, done };
const Model CONTRABASSOON = { "CONTRABASSOON", start, block, tick, false, done };
const Model SAX_SOPRANO = { "SOPRANO", start, block, tick, false, done };
const Model SAX_ALTO = { "ALTO", start, block, tick, false, done };
const Model SAX_TENOR = { "TENOR", start, block, tick, false, done };
const Model SAX_BARITONE = { "BARITONE", start, block, tick, false, done };
} // namespace kind
} // namespace s88
