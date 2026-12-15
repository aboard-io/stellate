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
#include "Kinds.h"
#include "Model.h"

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
    { 56, 1300, 2600, 1.74, 0.085, 3200 }, // soprano
    { 49, 1000, 2200, 1.62, 0.110, 2700 }, // alto
    { 44, 800, 1800, 1.52, 0.135, 2300 },  // tenor
    { 37, 560, 1300, 1.45, 0.190, 1800 },  // baritone
};
// the lines in the operator's memory (Kinds.h memLen 4096): the apex, the bore to the register hole and back, the rest
const Line STUB { 0, 511 }, AR { 512, 511 }, AL { 1024, 511 }, BORE { 2048, 2047 };
constexpr double MAXB = 2040, MAXA = 500, MAXS = 500;

struct Sax {
    int w = 0;
    // the breath's envelope (the operator's: its attack is the lungs, its release the breath let go)
    int stage = 0;
    float env = 0, eA = 0, eD = 0, eS = 1, eR = 0;
    double t = 0;         // seconds since the note
    double tc = 0;        // seconds the breath's support has been building (from the note's start, or a cracked start)
    double tn = 0;        // seconds since the fingers last moved
    bool held = true, stopped = false;
    // the player's controls: targets a block, followed a sample
    float dynT = 1, dyn = 1, gamT = 0, gam = 0, embT = 0.5f, emb = 0.5f, trT = 0, tr = 0, nzT = 0, nz = 0, grT = 0, gr = 0;
    float vel = 1, tongue = 0, accent = 0;
    // the reed: opening y (1 at rest, 0 shut on the lay), the last two samples; its constants
    float y = 1, y1 = 1, om2 = 0, qh = 0, zeta = 0, yRest = 1, lam = 0, inv = 0;
    float tau = 0, tauT = 0, tauK = 0; // the tongue on the reed, 1 pressed .. 0 away
    double tHold = 0;
    // the bore: the lines' delays (samples) and their targets
    double dS = 8, dST = 8, dB = 64, dBT = 64;
    int dA = 8, dAT = 8;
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
    float u = 0, tractP = 0;
    // the hum in the throat (GROWL): its phase and pitch
    double gph = 0;
    float ghz = 115, gwob = 0;
    // what leaves: the transmitted wave's last sample, a DC blocker, the bell's high-pass
    float cap0 = 0.35f;
    float hiRef = 0.35f, radLp = 0, radK = 0;
    float tx1 = 0, dcX = 0, dcY = 0, bellLp = 0, bellK = 0, bellW = 0, gain = 1;
    int quiet = 0;
    float sr = 48000;
    Rng rng;
};
static_assert(sizeof(Sax) <= stateBytes, "the saxophone's state fits an operator's");

inline float lerp(float a, float b, float x) { return a + (b - a) * x; }
inline double sizeAt(double s, double Size::*f, bool logx) {
    const double x = (s < 0 ? 0 : s > 1 ? 1 : s) * 3;
    const int i = x >= 3 ? 2 : int(x);
    const double a = SIZES[i].*f, b = SIZES[i + 1].*f, k = x - i;
    return logx ? a * s88m::pow(b / a, k) : a + (b - a) * k;
}

void control(Mem m, const Ctl& c, bool first) {
    Sax& S = state<Sax>(m);
    const Op& o = *c.op;
    const double sr = c.sr;
    S.sr = float(sr);
    // ---- the breath's envelope: the operator's own, read here (the model shapes its loudness: Kinds.h done)
    S.eA = float(o.env.a < 1 ? 1 : o.env.a) / 1000;
    S.eD = float(o.env.d < 1 ? 1 : o.env.d) / 1000;
    S.eS = clip(o.env.s / 100, 0, 1);
    S.eR = float(o.env.r < 5 ? 5 : o.env.r) / 1000;
    const bool wasHeld = S.held;
    S.held = c.held;
    const float TG = clip(o.cons / 100, 0, 1);
    if (!wasHeld && S.held && !first) { S.stopped = false; S.tauT = 0; } // (held again by a slide: on as a slur)
    if (wasHeld && !S.held && !first && TG >= 0.5f) { S.stopped = true; S.tauT = 1; S.tauK = 1 - float(s88m::exp(-1.0 / (0.004 * sr))); } // (a tongued player stops the note with the tongue)
    // ---- the horn's size and the note's fingering
    const double sz = (o.wave < 0 ? 0 : o.wave > 3 ? 3 : o.wave) / 3.0; // (the model: soprano, alto, tenor, baritone)
    const double low = sizeAt(sz, &Size::low, false), fLow = 440 * s88m::pow(2.0, (low - 69) / 12);
    const double fc0 = sizeAt(sz, &Size::fc, true), fbell = sizeAt(sz, &Size::bell, true);
    const double ang = sizeAt(sz, &Size::angle, false) * PI / 180, x00 = sizeAt(sz, &Size::x0, false), fr = sizeAt(sz, &Size::fr, true);
    const double hz = c.hz < 20 ? 20 : c.hz > 4000 ? 4000 : c.hz;
    const double d = 12 * s88m::log2(hz / fLow); // semitones over the lowest note
    // the register: the first (written Bb3 to C#5), the octave key (to F#6), the altissimo (a twelfth and more over a
    // fingering, with the octave key: it speaks only with the tract's help). A little hysteresis at each break
    const double up = 0.3;
    int mode = d < 15.5 + (S.mode > 1 ? -up : up) ? 1 : d < 32.5 + (S.mode > 2 ? -up : up) ? 2 : d < 39.5 + (S.mode > 3 ? -up : up) ? 3 : 4;
    if (first) mode = d < 15.5 ? 1 : d < 32.5 ? 2 : d < 39.5 ? 3 : 4;
    S.mode = mode;
    const double fFing = hz / mode, dFing = 12 * s88m::log2(fFing / fLow);
    // the apex: the mouthpiece stands in for the missing cone, its volume the cone's (Benade). Its length here is
    // fitted in this model, not measured: 2.6 times the size's apex for the low notes, where a shorter one lets a
    // suddenly blown note jump the octave (the cone's first resonance is weaker than its second), and the size's own
    // by the top of the second register, where a long one would set its half-wave notch on the note
    const double xk = d <= 6 ? 0 : d >= 24 ? 1 : (d - 6) / 18;
    const double x0 = x00 * (2.6 - 1.6 * xk);
    // the bell notes (the lowest four, every hole shut): the bell's cutoff, not the lattice's, and they radiate from the bell alone
    const double wb = dFing >= 4 ? 0 : dFing <= 0 ? 1 : (4 - dFing) / 4;
    double fc = fc0 * s88m::pow(fbell / fc0, wb);
    // (the top of the second register and the altissimo sound near the cutoff: their own resonance must still come
    // back, so the end there is taken to reflect up to a little over the note, as the short tube's few holes do)
    if (fc < 1.5 * hz) fc = 1.5 * hz;
    // ---- the player
    const float vel = clip(c.vel, 0, 1);
    // EMBOUCHURE: the control's travel squared, so the middle is a relaxed lip and the top end the bite that chokes
    const float E0 = clip(c.posY, 0, 1), E = E0 * E0;
    // a bend (the pitch moved from the key's, by the wheel or a route) is the lip and the throat: looser and lower down
    double dev = 12 * s88m::log2(hz / (440 * s88m::pow(2.0, (double(c.note) - 69) / 12)));
    dev -= 12 * double(int(dev / 12 + (dev >= 0 ? 0.5 : -0.5)));
    const float bend = clip(float(dev), -3, 3);
    S.embT = clip(E + 0.06f * bend, 0, 1);
    const float R = clip(o.damp / 100, 0, 1);
    const float kR = 0.6f + 0.8f * R;                            // the reed's stiffness, soft .. hard
    // BREATH: how hard it is blown. A player playing softly closes the reed's opening with the lip as the breath
    // falls (the closure pressure, the flow's scale and the sound's pressure all fall with the opening), so the
    // breath moves the mouth pressure and the opening together: soft is quiet and dark, loud is open and bright
    const float B = clip(c.pos, 0, 1) * (0.7f + 0.3f * vel);
    S.dynT = 0.15f + 0.85f * B;
    S.gamT = 0.75f * B / kR;
    S.nzT = clip(o.breath / 100, 0, 1);
    S.grT = clip(o.snap / 100, 0, 1);
    S.trT = clip(c.posZ + 0.05f * bend, 0, 1);
    // ---- a new note (or a slur onto one): the tongue, the accent, the scoop
    if (first) {
        S.vel = vel;
        S.tongue = TG;
        S.accent = 0.45f * vel * TG;
        S.tau = S.tauT = TG > 0.05f ? 1.f : 0.f;
        S.tHold = 0.004 + 0.014 * TG * (1.2 - 0.6 * vel);
        S.tauK = 1 - float(s88m::exp(-1.0 / ((0.0015 + 0.012 * (1 - TG)) * sr)));
        S.emb = S.embT - 0.22f * (1 - E) * (1 - 0.6f * TG); // (the lip settles: the note starts a little flat and dark)
        S.gam = 0;
        S.dyn = S.dynT;
        S.tr = S.trT;
        S.note = c.note;
        S.ghz = 115;
        S.tc = 0;
        S.tn = 0;
        S.fixes = 0;
    } else if (c.note != S.note) { S.note = c.note; S.vel = vel; S.fixes = 0; S.crack = 0; S.tn = 0; } // (a slur: the fingers move, the tongue stays put)
    // ---- the reed (its constants from the lip as it is now, set again each block)
    const float e = clip(S.emb, 0, 1);
    const float hE = float(s88m::pow(2.0, 0.5 - 2.0 * e)); // the lip's rest opening: 1.4 loose .. 1 .. 0.35 tight
    // a bite: the lip itself presses the reed toward the lay, its tip opening closes and at the end the reed chokes
    const float bite = e < 0.7f ? 0 : (e - 0.7f) / 0.3f;
    S.yRest = 1 - bite * bite;
    const double om = 2 * PI * fr * std::sqrt(double(kR)) * (0.9 + 0.2 * e) / sr;
    S.om2 = float(om * om);
    const float q = 0.22f + 0.45f * (1 - e) * (1 - e) + 0.15f * e * e; // the lip's damping: a loose lip covers more reed
    S.qh = float(q * om / 2);
    const float H = hE * S.dyn;                               // the opening: the lip's, and the breath's
    // zeta: the slit's flow against the bore's, the root of the opening; the breath's share falls faster (as the lip
    // closes for a soft note it covers the slit's sides too: fitted, so soft notes are near sine and dark, loud ones
    // beat and are bright, and a middling lip starts the low notes in the low register)
    S.zeta = float(1.3 * std::sqrt(double(hE / kR)) * double(S.dyn) * std::sqrt(double(S.dyn)));
    S.lam = 0.35f;
    S.inv = float(1 / om);
    // the gamma is over the closure pressure, which the opening sets: a tight lip shuts at less breath
    S.gamT /= H;
    // ---- the bore: the cone to its apex sounds the fingering's first resonance; the apex as a pipe of its own
    // there and back along the whole cone; shortened for what the reed's own flow and the lip's give add (measured:
    // 8 cents in the low register, more by 4.5 cents a semitone over the top of the second, where the end's phase and
    // the hole's change fastest)
    const double cents = d <= 20 ? -8 : -8 - 4.5 * (d - 20);
    const double Dtot = sr / fFing * s88m::pow(2.0, cents / 1200);
    double dS0 = 2 * x0 / C_AIR * sr;
    // the lip's give adds to the mouthpiece's volume: a looser lip is a longer apex, a lower note (Nederveen's
    // equivalent volume of the reed)
    const double give = 0.16 * (double(hE / kR) - 1);
    double dS = dS0 * (1 + (give < -0.12 ? -0.12 : give > 0.5 ? 0.5 : give));
    if (dS > 0.42 * Dtot) dS = 0.42 * Dtot;
    if (dS > MAXS) dS = MAXS;
    if (dS < 3) dS = 3;
    // the open end: a low-pass at the cutoff, its delay and the walls' taken off the line
    S.endLp.lowpass(fc, 0.75f, sr);
    S.hiRef = 0.6f;
    const double L = Dtot / sr * C_AIR / 2;                // the complete cone's length (m)
    S.loss.fit(coneLoss(ang, x0, L), hz, hz * 4 < sr * 0.4 ? hz * 4 : sr * 0.4, sr);
    const double wf = 2 * PI * hz / sr;
    double lr, li;
    S.endLp.response(wf, lr, li); // (the end's reflection: the low-pass, and over it the part that comes back from further down)
    const double tau = Biquad::phaseDelayOf(S.hiRef + (1 - S.hiRef) * lr, (1 - S.hiRef) * li, wf) + S.loss.phaseDelay(wf);
    double dMain = Dtot - dS - tau;
    S.stubG = 0.995f; // (the state starts zeroed: every constant is set here)
    // the reed to the vent: the register hole at the middle of the cone, a node of the second resonance; for the
    // altissimo a vent at a third or a quarter, as its fingerings open (a node of the resonance it sounds)
    int dA = int((Dtot / (mode < 2 ? 2 : mode) - dS) / 2);
    if (dA < 2) dA = 2;
    if (dA > MAXA) dA = int(MAXA);
    double dB = dMain - 2 * dA;
    if (dB < 3) dB = 3;
    if (dB > MAXB) dB = MAXB;
    S.dST = dS; S.dBT = dB; S.dAT = dA;
    if (first) { S.dS = dS; S.dB = dB; S.dA = dA; }
    S.reg.target = mode > 1 ? 1.f : 0.f;
    S.reg.set(fFing * 2.f, 0.4f, sr);
    if (first) S.reg.open = S.reg.target;
    // the vocal tract: a resonance upstream whose place the throat sets, from open and low to tuned near the note; its
    // strength grows as it is tuned (Chen, Smith and Wolfe: tuned a little over the note in the altissimo)
    const double T = clip(S.tr, 0, 1);
    double ft = hz * s88m::pow(2.0, 2.2 * (T - 0.72));
    ft = ft < 180 ? 180 : ft > 2600 ? 2600 : ft;
    const double tq = 0.3 + 1.7 * (T < 0.3 ? 0 : T > 0.8 ? 1 : (T - 0.3) / 0.5);
    S.tract.bandpass(ft, 8, tq, sr);
    // turbulence at the slit: a broad band around 2 kHz
    S.airBp.bandpass(2200, 0.7, 1, sr);
    S.ear1.bandpass(hz, 4, 1, sr);
    S.ear2.bandpass(2 * hz < sr * 0.45 ? 2 * hz : sr * 0.45, 4, 1, sr);
    // the bell notes radiate from the bell alone: a first-order high-pass there
    S.bellW = float(wb);
    S.cap0 = float(0.35 + 0.05 * wb);
    S.bellK = float(1 - s88m::exp(-2 * PI * fbell * 0.12f / sr));
    S.radK = float(1 - s88m::exp(-2 * PI * fbell * 1.5f / sr));

    S.gain = 4.5f; // (about as loud as the sampled saxophones, played the same)
}

void start(Mem m, const Ctl& c) {
    Sax& S = state<Sax>(m);
    S.rng.s = c.seed | 1;
    S.y = S.y1 = 1;
    control(m, c, true);
}
void block(Mem m, const Ctl& c) { control(m, c, false); }

float tick(Mem m, float pm) {
    Sax& S = state<Sax>(m);
    float* b = m.buf;
    const float dt = 1 / S.sr;
    S.t += double(dt);
    S.tc += double(dt);
    S.tn += double(dt);
    // ---- the breath
    if (S.held) {
        if (S.stage == 0) { S.env += dt / S.eA; if (S.env >= 1) { S.env = 1; S.stage = 1; } }
        else S.env += (S.eS - S.env) * (dt / S.eD * 3);
    } else S.env -= S.env * (dt / S.eR * 4.6f);
    S.env = snap0(S.env);
    const float k = 0.003f; // the controls follow in about 7 ms
    S.gam += (S.gamT - S.gam) * k;
    S.dyn += (S.dynT - S.dyn) * k;
    S.emb += (S.embT - S.emb) * (S.t < 0.4 ? 0.0004f : k);
    S.tr += (S.trT - S.tr) * k;
    S.nz += (S.nzT - S.nz) * k;
    S.gr += (S.grT - S.gr) * k;
    // the lines' lengths glide to their targets (a key closing, a slur)
    S.dS += (S.dST - S.dS) * 0.01;
    S.dB += (S.dBT - S.dB) * 0.01;
    if (S.dA != S.dAT) S.dA += S.dAT > S.dA ? 1 : -1;
    // ---- the tongue: on the reed at the note's start, away after the breath has built behind it
    if (!S.stopped && S.t > S.tHold) S.tauT = 0;
    S.tau += (S.tauT - S.tau) * S.tauK;
    // ---- the mouth: the breath (an accent on a struck note), the hum in the throat, less the tract's answer to the flow
    const float accent = S.accent * float(s88m::exp(-S.t / 0.07));
    float gm = S.gam * S.env * (1 + accent);
    // a player starts a note at a little over its threshold and lets the support build behind it: the low register
    // takes hold first, and holds (the regimes' hysteresis) once the breath is full. Blown at once to full, a cone
    // overblows to the octave, as a beginner's low notes crack
    // (a tongued note has the breath built up behind the tongue: its support comes sooner)
    // (and after a cracked start, slowly from under the threshold, as a player feels for the note)
    const float cap = S.fixes ? S.cap0 + float(S.tc) * 0.3f : S.cap0 + 0.15f * S.tongue + float(S.tc) * (1.5f + 10 * S.tongue);
    if (gm > cap) gm = cap;
    if (S.gr > 0.001f) {
        S.gwob += (S.rng.bi() * 0.05f - S.gwob) * 0.0005f;
        S.gph += double(S.ghz * (1 + S.gwob)) / double(S.sr);
        S.gph -= double(int(S.gph));
        const float ph = float(S.gph) * 2 * float(PI);
        const float hum = s88m::sin(ph) + 0.5f * s88m::sin(2 * ph) + 0.25f * s88m::sin(3 * ph);
        gm += S.gr * S.env * (0.55f * S.gam * hum + 0.06f * hum);
    }
    gm += pm * 0.1f;
    const float pmouth = gm - S.tractP;
    // ---- the waves coming back to the reed: from the bore, and from the apex (an open end: -1)
    const float pS = -S.stubG * lagrange(b, STUB, S.w, S.dS);
    const float pM = rd(b, AL, S.w, S.dA);
    const float pin = pM + pS;
    // ---- the flow: Bernoulli's through the slit (its opening the reed's, the tongue's pressed shut), the reed's own
    // sweep and the turbulence as known flows. p = u / 2 + pin (two pipes of one impedance in parallel)
    const float open = (S.y > 0 ? S.y : 0) * (1 - S.tau) * (1 - S.tau);
    const float air = S.airBp.run(S.rng.bi());
    const float ux = -S.lam * (S.y - S.y1) * S.inv + S.nz * 0.35f * (S.u > 0 ? S.u : -S.u) * air;
    const float A = pmouth - pin - ux * 0.5f;
    const float W = S.zeta * open * 0.5f; // (solved for v = u_b / 2: v = W sqrt|A - v| sign(A - v))
    const float W2 = W * W, aA = A < 0 ? -A : A;
    float v = 0.5f * (-W2 + std::sqrt(W2 * W2 + 4 * W2 * aA));
    if (A < 0) v = -v;
    const float ub = 2 * v;
    float u = clip(ub + ux, -4, 4);
    S.u = u;
    const float p = clip(u * 0.5f + pin, -8, 8);
    // ---- the reed moves: a damped spring pushed shut by the pressure across it, stopped by the lay
    const float dp = pmouth - p;
    const float yr = S.yRest - 1.5f * S.tau;
    float yn = ((2 - S.om2) * S.y - (1 - S.qh) * S.y1 + S.om2 * (yr - dp)) / (1 + S.qh);
    yn = clip(yn, -1, 4);
    if (yn < 0) { yn = 0; S.y = 0; } // (it beats: it lies on the lay until the pressure lets it go)
    S.y1 = S.y;
    S.y = yn;
    // ---- the waves leave the reed
    wr(b, STUB, S.w, snap0(p - pS));
    wr(b, AR, S.w, snap0(p - pM));
    // ---- the middle of the cone: the register hole
    const float x = rd(b, AR, S.w, S.dA);
    const float xb = lagrange(b, BORE, S.w, S.dB);
    const float lowRef = S.endLp.run(xb);
    // (over the cutoff the wave runs on down the open holes: a part of it still comes back, from further down and the bell)
    const float refl = -S.loss.run(lowRef + S.hiRef * (xb - lowRef));
    const float pj = S.reg.run(x + refl);
    wr(b, BORE, S.w, snap0(pj - refl));
    wr(b, AL, S.w, snap0(pj - x));
    S.w = (S.w + 1) & 4095;
    // ---- the player's ear: the octave over the note louder than the note, held 30 ms, in the note's first two
    // seconds: the note has cracked up. The breath is let go under the threshold for a moment, the jaw dropped a
    // little, and the support built again from the start's, so the low register takes hold. Three tries at most: a
    // bitten lip squeaks on
    {
        const float a1 = S.ear1.run(p), a2 = S.ear2.run(p);
        S.e1 += (a1 * a1 - S.e1) * 0.002f;
        S.e2 += (a2 * a2 - S.e2) * 0.002f;
        if (S.tn < 2 && S.fixes < 3 && S.e2 > 2 * S.e1 && S.e2 > 1e-4f) S.crack += dt; else S.crack = 0;
        if (S.crack > 0.03f) { S.tc = -0.3; S.emb -= 0.08f; S.crack = 0; ++S.fixes; }
    }
    // ---- the vocal tract hears the flow leave the mouth
    S.tractP = S.tract.run(u);
    // ---- what leaves the horn: the flow out of the open end (the wave arriving less the wave turned back: twice it
    // under the cutoff, where the end is a velocity antinode, once it over, where the wave runs out through the open
    // holes), radiated as a small source radiates, its rise in time; a bell note from the bell alone; the air at the
    // mouthpiece
    const float tx = xb + lowRef;
    // (a hole or a bell radiates its flow's rise in time up to about where its size is a sixth of the wave: a high-pass)
    S.radLp = snap0(S.radLp + (tx - S.radLp) * S.radK);
    float out = tx - S.radLp;
    S.bellLp = snap0(S.bellLp + (out - S.bellLp) * S.bellK);
    out -= S.bellW * S.bellLp;
    out += S.nz * 0.3f * (u > 0 ? u : -u) * air;
    const float dc = out - S.dcX + 0.999f * S.dcY;
    S.dcX = out;
    S.dcY = snap0(dc);
    float o = dc * S.gain * S.dyn;
    if (!(o == o)) { o = 0; } // (never a NaN out; the state is clipped so one cannot stay)
    { // (over full scale, rounded off toward 2 rather than cut)
        const float ao = o < 0 ? -o : o;
        if (ao > 1) { const float x = ao - 1; o = (o < 0 ? -1.f : 1.f) * (1 + x / (1 + x)); }
    }
    S.quiet = (!S.held && S.env < 1e-4f && o < 1e-5f && o > -1e-5f) ? S.quiet + 1 : 0;
    return o;
}

bool done(Mem m) { const Sax& S = state<Sax>(m); return !S.held && S.quiet > int(S.sr * 0.05f); }

} // namespace
const Model SAX_SOPRANO = { "SOPRANO", start, block, tick, false, done };
const Model SAX_ALTO = { "ALTO", start, block, tick, false, done };
const Model SAX_TENOR = { "TENOR", start, block, tick, false, done };
const Model SAX_BARITONE = { "BARITONE", start, block, tick, false, done };
} // namespace kind
} // namespace s88
