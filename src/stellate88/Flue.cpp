// FLUES (docs/WIND.md 11, 18): instruments blown across an edge, simulated: flute, piccolo, recorder, pan pipes, shakuhachi,
// ocarina, a bottle, and whistling lips. The air in the mouth of the pipe moves the jet as it leaves the lips (or the flue); the swing travels to the
// edge, growing, and arrives a part of a period later; there the jet blows into the pipe or out of it, and the change of
// that flow pushes the air column (the jet drive of Verge 1995, Auvray et al. 2014). The push saturates as the jet swings
// clear of the edge, which sets the level and the upper harmonics, and the air sheds eddies at the edge, a loss that
// grows as the square of its speed. The pipe is a delay there and back: open at the far end, stopped (pan pipes, so
// the odd harmonics), or a cavity with one resonance (the ocarina; the bottle; and a
// whistler's mouth, whose hole is the lips' and whose size the tongue sets: Helmholtz's resonator, Wilson et al. 1971). The player: breath, the lip (the jet's aim), tongue,
// the breath's pulse (vibrato), flutter. The operator's envelope is the breath, so the model shapes its own loudness.
#include "AirJet.h"
#include "Family.h"
#include "FluteTune.h"
#include "Fit.h"
#include "Kinds.h"
#include "Model.h"
#include "Radiation.h"
#include <algorithm>

namespace s88 {
namespace kind {
namespace {
using namespace wind;
enum { OPEN, STOPPED, CAVITY };
// low, hi: the range (MIDI); fc: the tone holes' or the open end's cutoff (Hz); radius: the bore's (m); end: OPEN ..;
// vib: the pulse's rate (Hz); bend: its reach in pitch, wide open (cents). Recorded (25 keys at three dynamics, a flutist's vibrato): 5 a
// second, 25 cents from top to bottom and 4 dB, the pitch highest where the note is loudest
struct FlueDef { int low, hi; double fc, radius; int end; float vib, bend; double wind; };
// (wind: past its low end a pipe grows, and its player gives it more air: the gain, a power of the size. It matters most
// to the pure tones, which an ear hardly hears down there)
// Part reference length in metres (not the jet delay): flute .67.
const FlueDef DEFS[12] = {
    { 59, 98, 2600, .0095, OPEN, 5.1f, 40, 0 },   // flute
    { 74, 110, 4200, .0055, OPEN, 5.6f, 36, 0 },   // piccolo
    { 53, 98, 3200, .0080, OPEN, 5.0f, 25, 0 },   // recorder, bass to soprano: the bore scaled with the note
    { 55, 91, 5000, .0065, STOPPED, 5.3f, 25, 0 },  // pan pipes
    { 62, 89, 2000, .0100, OPEN, 4.6f, 60, .5 },   // shakuhachi
    { 72, 98, 6000, .0200, CAVITY, 5.2f, 45, .4 },  // ocarina
    { 38, 76, 6000, .0200, CAVITY, 4.4f, 20, .4 },  // a blown bottle, from a flagon to a phial (voicing estimates, FLUE.json row 6)
    { 67, 105, 6000, .0200, CAVITY, 5.7f, 25, .4 },  // whistled, between the lips (oral cavity after Wilson et al. 1971, vibrato depth 25 chosen for pitch stability)
    { 57, 93, 1900, .0080, OPEN, 4.4f, 45, .5 },   // ney: a reed cut open at both ends, from the low mansur up three octaves
    { 60, 96, 2300, .0080, OPEN, 4.8f, 40, .3 },   // kaval: a long narrow wooden tube, blown on its rim
    { 67, 100, 2600, .0095, OPEN, 5.2f, 55, .2 },  // quena in G: a wide cane tube and a notch
    { 74, 98, 4400, .0060, OPEN, 5.4f, 18, 0 },    // tin whistle in D: a duct and a thin tube
};
// The last four were not recorded. Each has the fitted numbers of the one it is most like (like), but for its own: the jet's
// aim off the edge (off), its swing, its travel and what it still follows (jg, tj, fj), the eddies' loss (kv), the far
// end's share (mixe) and the holes' cutoff (fc), found for the harmonics it is known by (tools/model_lab/flue_kin.py);
// the unsteadiness of the jet (jet); the breath over the edge, a little straight to the ear (air) and most of it into the pipe
// (bore), whose resonances colour it; how much of it a louder note sheds, a power (hush); how much of it comes ahead of the tone (gust); how hard and how fast it starts;
// the cents a doubling of the breath would push it sharp, which its player lips back (steady); its loudness, dB an octave up (even)
// (docs/MORE-INSTRUMENTS.md)
struct Kin { int like; double chiff, rise, gust; fitted::Line off, jg, tj, fj, kv, mixe, fc, jet, air, bore, hush, steady, even; };
const Kin KIN[4] = {
    { 4, .7, 1.2, 5, { .4446f, .5231f }, { 6.85f, 7.219f }, { .06874f, .1177f }, { 1.382f, 2.217f }, { 1.35f, 1.161f }, { .3268f, .9f }, { 1.303f, 1.523f }, { .02f, .02f }, { .0012f, .0045f }, { .0117f, .045f }, { 0, .5f }, { -4.5f, -1.f }, { -3.8f, -2.5f } },
    { 4, .8, 1.1, 4, { .2179f, .1804f }, { 5.9f, 3.783f }, { .04507f, .06094f }, { 1.212f, 1.859f }, { .929f, .7196f }, { .4778f, .6738f }, { 1.299f, .7827f }, { .02f, .02f }, { .0012f, .0036f }, { .0122f, .036f }, { 0, .5f }, { -1.5f, 8.f }, { -3.7f, -1.5f } },
    { 4, 1.3, .8, 3, { .6736f, .0668f }, { 1.711f, 4.631f }, { .1201f, .1089f }, { 2.587f, 3.112f }, { .1072f, 1.114f }, { .8363f, .5135f }, { .4484f, 1.409f }, { .02f, .02f }, { .003f, .003f }, { .03f, .03f }, { .5f, .5f }, { -1.5f, 15.f }, { 2.f, 2.f } },
    { 2, 1.6, .8, 0, { .375f, .375f }, { 2, 2 }, { .12f, .12f }, { 2, 2 }, { .3f, .3f }, { .4f, .4f }, { 1, 1 }, { .078f, .078f }, { .0242f, .0242f }, { 0, 0 }, { 0, 0 }, { 0, 0 }, { -2.4f, -2.4f } }, // (a duct aims it for the player: it speaks at once)
};
// The flute breathes as the ney does: most of its breath goes into the pipe and sounds with the note, a gust of it comes ahead of
// the tone, a soft note has the larger share, and a low one takes its time. (It was a hiss straight to the ear that grew as the
// square of the breath: as much at a note's start as in its middle, and little of it heard as a player's.) By the recorded
// flute's measure, docs/WIND.md 20; the names are Kin's
// The next four keep their own attack. All their air goes through the column.
// jet: share of the fitted jet noise before hush. Where the tongue releases a puff,
// decay is its time in seconds and rough the extra swing of the jet as it escapes.
struct Blown { double gust; fitted::Line rise, air, bore, hush; double jet; float decay = 0, rough = 0; };
constexpr Blown FLUTE_BREATH[] = {
    { 6, { 1.5f, .4f }, { .0012f, .004f }, { .04f, .08f }, { .4f, .4f }, 1 }, // flute
    { 17, { 1, 1 }, {}, { .011f, .0085f }, { 1.8f, 1.4f }, .21, .030f, 7 }, // piccolo
    {}, // recorder: not used, see start
    { 4, { 1, 1 }, {}, { .004f, .009f }, { 1.1f, 1.1f }, .15 }, // pan pipes
    { 8, { 1, 1 }, {}, { .020f, .012f }, { 1.f, .9f }, .22, .085f, 3 }, // shakuhachi
};
constexpr radiation::Table KIN_RAD[4] = {
    { 4, 2.2f, { { 1, 420.f, .3f, .7f }, { 2, 5500.f, -1.8f, .7f }, { 0, 677.f, 7.8f, .9f }, { 0, 1623.f, 1.f, 1.1f } } },
    { 4, 3.7f, { { 1, 420.f, -4.2f, .7f }, { 2, 5500.f, -.5f, .7f }, { 0, 1077.f, 2.3f, .9f }, { 0, 2129.f, -.1f, 1.1f } } },
    { 4, 2.0f, { { 1, 420.f, 2.5f, .7f }, { 2, 5500.f, -4.3f, .7f }, { 0, 884.f, .4f, .9f }, { 0, 2201.f, 1.7f, 1.1f } } },
    { 3, 2.3f, { { 1, 900.f, -3.f, .7f }, { 2, 9000.f, -4.f, .7f }, { 0, 2600.f, 4.f, 1.f } } } };
const Line PIPE { 0, 2047 }, JET { 2048, 511 };
// The pipe answers to how fast the air's flow changes, not to the flow. So on a breath that goes on nothing may change from one sample
// to the next: a tongue at full speed at once, its chiff there at once, or the new key's own numbers (jg most of all, how far the jet
// swings) taken up at once each put a step in the pipe, a click at the start of the note. All of them get up to speed in LID seconds
constexpr double LID = .0008;

struct Flue {
    double size = 1; int K = 1, sub = 0, N = 1; float o0 = 0, o1 = 0; // (Family.h)
    int model = 0, stage = 0, note = -1, quiet = 0, w = 0;
    float env = 0, eA = 0, eD = 0, eS = 1, eR = 0, sr = 48000;
    bool held = true, stopped = false;
    double t = 0, tHold = 0, tn = 0;                          // (tn: since this note began, on however old a breath)
    float tauOff = 0; uint32_t played = 0, notes = 0, seed = 1; // (OneBreath.h; the engine's count of notes, and this breath's)
    float tap = 0, tapK = 0;                                  // (a finger dropped on a hole and off again: how far it lengthens the pipe)
    float tongue = 0, tau = 0, tauT = 0, tauK = 0, stopR = 0; // (Bore.h tongueGesture's)
    float lid = 0, puffed = 0, move = 0, kLid = 1;           // (where the tongue is, the chiff it lets out, and how fast the fingers go: none sets off at full speed)
    // targets a block, followed a sample
    float uT = 0, u = 0, offT = 0, off = 0, nzT = 0, nz = 0, flT = 0, fl = 0, vibT = 0, vib = 0, kCtl = 0.01f, kLen = 0.01f;
    double dT = 64, jT = 16, j = 16;
    float jgT = 1, kvT = .3f, mixT = .4f, gainT = 1, jkT = 1, normT = 1; FarEnd end; // (the key's own swing, eddies, far end, loudness and what the jet follows: with the pipe's length, as the fingers move)
    AirJet pipe;
    float mixE = 0.4f, nj = 0, nd = 0, bore = 0, gust = 0, swell = 0, swellK = 0, chiff = 0, chiffK = 0, xi = 0.3f, uRef = 1;
    float rough = 0, flow = 0, airShare = 1;
    float hpK = 0, hp = 0, dcX = 0, dcY = 0, dcR = 0.999f, gain = 1, rel = 1, relG = 1, wander = 0, kWan = 0.0001f;
    float puff = 0; double puffHz = 0; // (a cavity's first push)
    float ease = 1; // (a soft note is let in slowly: the recorded flute takes .13 s at pp, .05 s from mf up)
    float vibWait = .25f, vPh = 0, fPh = 0, vHz = 5, bend = 0, pulse = 0, vibEnv = 0, kVib = 0.0001f;
    Biquad cav, air, small, hiss;
    Rng rng;
    radiation::Radiator radi;
};
static_assert(sizeof(Flue) <= stateBytes, "the flue's state fits an operator's");

void control(Mem m, const Ctl& c, bool first) {
    Flue& S = state<Flue>(m);
    const Op& o = *c.op;
    if (first) S.model = o.wave >= 19 ? std::min(o.wave - 13, 11) : std::clamp(o.wave - 10, 0, 5);
    const FlueDef& H = DEFS[S.model];
    const Kin* kin = S.model < 8 ? nullptr : &KIN[S.model - 8];
    const int row = kin ? kin->like : S.model;
    // past the ends of its range the next size of the family carries on (Family.h): sr is the rate the pipe is designed
    // at, rt the player's, in real seconds
    const double size = familySize(c.note, H.low, H.hi);
    if (first || c.note != S.note) {
        S.size = size; S.K = std::max(1, int(std::ceil(c.sr / 50000)));
        // (a pipe of a dozen samples is out of tune and dull: the highest notes are worked out twice a sample)
        S.N = c.sr / S.K / (440 * s88m::pow(2.0, (c.note - 69) / 12.0)) < 15 ? 2 : 1;
        S.radi.set(S.model < 8 ? radiation::FLUE_RAD[row] : KIN_RAD[S.model - 8], c.sr * S.N / S.K * size);
    }
    const double rt = c.sr * S.N / S.K, sr = rt * size;
    const double fx = double(c.note - H.low) / double(H.hi - H.low);
    const auto fit = [&](const fitted::Line (&t)[8]) { return fitted::at(t[row], fx); };
    const auto own = [&](fitted::Line Kin::* mine, const fitted::Line (&t)[8]) { return kin ? fitted::at(kin->*mine, fx) : fit(t); };
    const auto rate = [rt](double secs) { return float(1 - s88m::exp(-1 / (secs * rt))); };
    S.sr = float(rt);
    const Breath breath = breathOf(c);
    S.eA = float(breath.a < 1 ? 1 : breath.a) / 1000;
    S.eD = float(breath.d < 1 ? 1 : breath.d) / 1000;
    S.eS = clip(breath.s / 100, 0, 1);
    S.eR = float(breath.r < 5 ? 5 : breath.r) / 1000;
    S.kCtl = rate(0.007); S.kLen = rate(0.004); S.kLid = rate(LID); S.kWan = rate(0.12); S.kVib = rate(0.25);
    S.dcR = float(s88m::exp(-2 * PI * 12 / rt)); S.relG = float(s88m::exp(-1 / (0.03 * rt)));
    const bool wasHeld = S.held;
    S.held = c.held;
    const float TG = c.tongue >= 0 ? c.tongue : clip(o.cons / 100, 0, 1);
    tongueGesture(S, c.tongue, first, rt);
    if (!wasHeld && S.held && !first) { S.stopped = false; S.tauT = 0; }
    const wind::Tonguing* how = wind::tonguingOf(false, o.wave);
    const bool light = !first && c.struck && c.played != S.played && how != nullptr; // (tongued again on one breath)
    S.played = c.played;
    if (wasHeld && !S.held && !first && TG >= STOP_TG) { S.stopped = true; S.tauT = 1; S.stopR = float(1 / (0.03 * rt)); }
    // ---- the fitted constants (FitTables.h FLUE_*)
    // The recorder keeps its own breath: the pipe's lost to it by ear, twice.
    const Blown* flute = S.model < 5 && S.model != 2 ? &FLUTE_BREATH[S.model] : nullptr;
    const double fTJ = FITP("tj", own(&Kin::tj, fitted::FLUE_TJ)), fOff = FITP("off", own(&Kin::off, fitted::FLUE_OFF)), fFJ = FITP("fj", own(&Kin::fj, fitted::FLUE_FJ));
    const double fFC = FITP("fc", own(&Kin::fc, fitted::FLUE_FC)), fUV = FITP("uv", fit(fitted::FLUE_UV)), fLv = FITP("lvlv", fit(fitted::FLUE_LVLV));
    S.jgT = float(FITP("jg", own(&Kin::jg, fitted::FLUE_JG))); S.pipe.kd = float(FITP("kd", fit(fitted::FLUE_KD))); S.kvT = float(FITP("kv", own(&Kin::kv, fitted::FLUE_KV)));
    S.mixT = float(FITP("mixe", own(&Kin::mixe, fitted::FLUE_MIXE))); S.xi = float(FITP("xi", fit(fitted::FLUE_XI)));
    const double fNJ = FITP("nj", own(&Kin::jet, fitted::FLUE_NJ)), fND = FITP("nd", flute ? fitted::at(flute->air, fx) : own(&Kin::air, fitted::FLUE_ND)), fCh = (kin ? kin->chiff : 1) * FITP("chiff", fit(fitted::FLUE_CHIFF));
    // ---- the player
    const float vel = clip(c.vel, 0, 1), share = .32f + .864f * vel; // (1 at velocity 100)
    const float B = clip(c.pos, 0, 1) / 0.8f;                         // (BREATH 102: as fitted)
    S.uRef = float(s88m::pow(double(share), fUV));
    S.uT = B * S.uRef;
    S.offT = float(fOff) * (1 + 1.6f * (clip(c.posY, 0, 1) - 0.5f) * 2); // (LIP: the jet's aim, the even harmonics)
    S.nzT = clip(o.breath / 100, 0, 1) / 0.3f;                         // (NOISE 30: as fitted)
    S.nj = float(fNJ); S.nd = float(fND);
    // (blown harder, the tone gains on its breath: in the recorded flutes the loud notes are never the noisier)
    const double hush = kin || flute ? s88m::pow(double(share), -fitted::at(kin ? kin->hush : flute->hush, fx)) : 1;
    S.bore = float(FITP("bore", kin ? fitted::at(kin->bore, fx) : flute ? fitted::at(flute->bore, fx) : 0) * hush); if (S.bore > 0) S.nd *= float(hush);
    if (flute && S.model != 0) S.nj *= float(flute->jet * hush);
    S.gust = float(FITP("gust", kin ? kin->gust : flute ? flute->gust : 0));
    S.flT = c.flutter > 0 ? c.flutter : c.growl > 0 ? c.growl : clip(o.snap / 100, 0, 1);
    S.vibT = clip(c.posZ * c.shakeDeep, 0, 1); S.vibWait = c.shakeWait;
    S.vHz = H.vib * c.shakeRate; S.bend = H.bend;
    // ---- the pipe
    const double hz = (c.hz < 12 ? 12 : c.hz > 8000 ? 8000 : c.hz) * size, T = sr / hz;
    const double up = 12 * s88m::log2(hz / 440) + 69 - H.low;
    const double cents = S.model < 8 ? FITP("tune", fitted::keyAt(fitted::FLUE_TUNE, row, up)) : fitted::keyAt(FLUTE_TUNE, S.model - 8, up) + fitted::at(kin->steady, fx) * s88m::log2(double(share));
    const double child = S.model == 2 ? s88m::pow(2.0, -(c.note + 12 * s88m::log2(size) - 72) / 24.0) : 1; // (a smaller recorder for a higher part)
    S.pipe.pipe = PIPE; S.pipe.jet = JET; S.pipe.stopped = H.end == STOPPED;
    { // (the pipe is tuned for the note, and goes on as it was until the fingers have moved: core)
        FarEnd was; was.read(S.pipe.endLp, S.pipe.loss); const float norm = S.pipe.norm;
        S.dT = S.pipe.tune(hz, cents, H.fc * fFC / child, H.radius * child, sr);
        S.end.read(S.pipe.endLp, S.pipe.loss); S.normT = S.pipe.norm;
        if (!first) { was.write(S.pipe.endLp, S.pipe.loss); S.pipe.norm = norm; }
    }
    if (H.end == CAVITY) S.cav.bandpass(hz * s88m::pow(2.0, (double(H.bend * S.pulse) - cents) / 1200), 28, 1, sr);
    // ---- the jet: its travel a share of the period (DAMP: shorter or longer), what it still follows
    { const float was = S.pipe.jk; S.pipe.follow(fFJ * hz, sr); S.jkT = S.pipe.jk; if (!first) S.pipe.jk = was; }
    const double jd = fTJ * T * s88m::pow(2.0, (clip(o.damp / 100, 0, 1) - 0.5) * 0.8);
    S.jT = jd < 2 ? 2 : jd > 480 ? 480 : jd;
    S.air.bandpass(std::min(1.5 * hz, 6000.), 0.5, 1, sr);
    S.hiss.bandpass(FITP("hz", S.bore > 0 ? 1600 : 3200), 0.45, 1, sr);
    // (the eddies are the jet's own size and no smaller: above that their noise falls away)
    S.small.lowpass(std::min(FITP("nlp", row == 2 ? 2500 : 6000), .4 * sr), 0.6, sr);
    S.hpK = float(1 - s88m::exp(-2 * PI * 3000 / sr));
    S.gainT = 0.5f * float(s88m::pow(double(share), fLv) * s88m::exp(.11513 * FITP("even", own(&Kin::even, fitted::FLUE_EVEN)) * s88m::log2(hz / 440)) * (size > 1 ? s88m::pow(size, H.wind) : 1));
    wind::Touch touch;
    if (first) {
        S.pipe.d = S.dT; S.j = S.jT; S.pipe.jg = S.jgT; S.pipe.kv = S.kvT; S.mixE = S.mixT; S.gain = S.gainT; S.off = S.offT; S.nz = S.nzT; S.vib = S.vibT; S.u = S.uT; S.fl = S.flT;
        S.tongue = TG; S.seed = c.gesture();
        // (a flute's lips find the note as the breath builds; a duct is always aimed, and speaks in half the time)
        S.ease = float((kin ? kin->rise : flute ? fitted::at(flute->rise, fx) : 1) * FITP("ease", row == 2 || row == 3 || row == 5 ? .4 : 1)) * (2.2f + 6.f * (1 - vel) * (1 - vel));
        S.tau = S.tauT = S.lid = TG > 0.05f ? 1.f : 0.f;
        S.tHold = 0.004 + 0.008 * TG;
        S.tauK = rate(0.002 + 0.010 * (1 - TG));
        S.chiff = float(fCh) * TG * (0.4f + 0.6f * vel);
        S.chiffK = float(s88m::exp(-1 / (std::min(0.035, 12 * size / hz) * rt)));
        S.swell = 1; S.swellK = float(s88m::exp(-1 / (.09 * rt)));
        S.vPh = 0.25f * S.rng.uni();
        if (flute && S.model != 0) {
            // One fresh breath, even for the same key. Keep its dice apart from the sample stream.
            touch.dice = S.seed;
            if (flute->decay == 0.f) S.swell *= 1 + .2f * touch.toss(1);
            S.chiff *= 1 + .1f * touch.toss(2);
        }
        S.puff = float(FITP("puff", 4)); S.puffHz = 2 * hz / size; // (half a cycle long)
    }
    if (light) {
        // the tongue in the way of the jet, for a moment, on breath that stays up behind it: a small chiff as it leaves, less than
        // at a start. Where the finger says a note again, it drops on its hole and off
        touch = wind::touchOf(c, *how, S.tn, S.seed, ++S.notes);
        const float fresh = std::max(1 - S.env, 1 - touch.run);
        touch.shut += (.97f - touch.shut) * .4f * fresh; touch.off *= 1 + fresh;
        S.tongue = TG;
        touchBreath(S, touch, rt);
        S.chiff = float(fCh) * TG * (.15f + .25f * touch.weight) * vel;
        S.chiffK = float(s88m::exp(-1 / (std::min(0.02, 8 * size / hz) * rt)));
        if (how->finger && c.note == S.note) { S.tap = .05f + .01f * touch.toss(4); S.tapK = rate(.012); }
    }
    if ((first || light) && flute && flute->decay > 0) {
        // Air behind the tongue. Less of it between notes of a run, even on the same key.
        S.rough = flute->rough;
        S.airShare = 1 + .11f * touch.toss(6);
        S.swell = (1 + .32f * touch.toss(1)) * (.65f + .7f * TG) * (light ? .55f * touch.weight : 1);
        S.swellK = float(s88m::exp(-1 / (rt * flute->decay * (1 + .18f * touch.toss(3)))));
    }
    if (c.note != S.note) S.move = 0;
    if (first || light || c.note != S.note) S.tn = 0;
    S.note = c.note;
}
void start(Mem m, const Ctl& c) { Flue& S = state<Flue>(m); S.rng.s = c.seed | 1; S.rel = 1; S.held = true; control(m, c, true); }
void block(Mem m, const Ctl& c) { control(m, c, false); }

// one sample at the model's rate
float core(Flue& S, float* b, float pm) {
    const FlueDef& H = DEFS[S.model];
    const float dt = 1 / S.sr, k = S.kCtl;
    S.t += double(dt); S.tn += double(dt);
    if (S.held) {
        if (S.stage == 0) { S.env += dt / (S.eA * (1.5f - S.tongue) * S.ease); if (S.env >= 1) { S.env = 1; S.stage = 1; } }
        else S.env += (S.eS - S.env) * (dt / S.eD * 3);
    } else S.env -= S.env * (dt / S.eR * 4.6f);
    S.env = snap0(S.env);
    S.u += (S.uT - S.u) * k; S.off += (S.offT - S.off) * k; S.nz += (S.nzT - S.nz) * k; S.fl += (S.flT - S.fl) * k; S.vib += (S.vibT - S.vib) * k;
    S.tap = snap0(S.tap - S.tap * S.tapK);
    S.move += (S.kLen - S.move) * S.kLid;
    S.pipe.d += (S.dT * (1 - double(5.776e-4f * S.bend * S.pulse)) * double(1 + S.tap) - S.pipe.d) * double(S.move); S.j += (S.jT - S.j) * double(S.move);
    S.pipe.jg += (S.jgT - S.pipe.jg) * S.move; S.pipe.kv += (S.kvT - S.pipe.kv) * S.move; S.mixE += (S.mixT - S.mixE) * S.move; S.gain += (S.gainT - S.gain) * S.move; S.pipe.jk += (S.jkT - S.pipe.jk) * S.move; S.pipe.norm += (S.normT - S.pipe.norm) * S.move;
    S.end.lead(S.pipe.endLp, S.pipe.loss, S.move);
    tongueAway(S);
    if (S.stopped) S.tau = S.tau + S.stopR < 1 ? S.tau + S.stopR : 1.f; else S.tau += (S.tauT - S.tau) * S.tauK;
    S.lid += (S.tau - S.lid) * S.kLid;
    // ---- the breath: its pulse (after a moment), its small wander, the tongue
    S.vibEnv += ((S.held && S.t > double(S.vibWait) ? 1.f : 0.f) - S.vibEnv) * S.kVib;
    S.vPh += S.vHz * dt; if (S.vPh >= 1) S.vPh -= 1;
    S.pulse = S.vib / (S.vib + .35f) * S.vibEnv * s88m::sin(2 * float(PI) * S.vPh); // (a little goes far, and it never runs wild)
    const float pulse = S.pulse;
    const float white = S.rng.bi();
    S.wander += (white - S.wander) * S.kWan;
    float u = S.u * S.env * (1 - S.lid) * (1 + 0.12f * pulse + 1.2f * S.wander) + pm * 0.1f;
    if (S.fl > 0.001f) { S.fPh += 24 * dt; if (S.fPh >= 1) S.fPh -= 1; const float r = 0.5f + 0.5f * s88m::cos(2 * float(PI) * S.fPh); u *= 1 - 0.85f * S.fl * r * r; }
    if (u < 0) u = 0;
    const float eddy = S.small.run(S.air.run(white));
    // ---- the jet: what the mouth's air did to it, arriving; a harder breath arrives sooner
    const float ur = S.u > 1e-3f ? u / S.uRef : 0.f;
    const float push = ur > 0.02f ? S.xi * (ur - 1) : -S.xi;
    double jd = S.j * double(1 - clip(push, -0.6f, 0.6f));
    jd = jd < 2 ? 2 : jd > 500 ? 500 : jd;
    S.puffed += (S.chiff - S.puffed) * S.kLid;
    const float burst = S.puffed * S.env;
    S.chiff *= S.chiffK;
    float hiss, wash = 0, jet = S.nj;
    if (S.bore > 0) {
        // (the breath over the edge: in step with the tone, with a little ahead of it, and most of it goes into the pipe,
        // which sounds it as it does the note. White and straight to the ear, growing as the square, it was static)
        float gust = S.swell, air = S.nz;
        if (S.rough > 0) {
            // Air spills past the edge before the jet is fully formed. As the tongue
            // lifts, that same rush disturbs the aim. The held jet follows the small
            // changes of blowing pressure more strongly in turbulence than in pitch.
            S.flow = snap0(S.flow + ((S.t > S.tHold ? S.swell : 0.f) - S.flow) * S.kLid);
            gust = S.flow * (1 + 4 * (1 - S.env));
            const float motion = S.airShare * clip(1 + .55f * pulse + 16 * S.wander, .4f, 1.8f);
            air *= motion;
            jet *= motion * (1 + S.rough * gust);
        }
        const float t = air * u * (ur + S.gust * gust) * S.hiss.run(S.rng.bi());
        S.swell = snap0(S.swell * S.swellK); wash = S.bore * t; hiss = S.nd * t;
    } else hiss = (S.nd * S.nz + 0.25f * burst * S.nd) * u * u * S.hiss.run(S.rng.bi());
    const float dp = wash + S.pipe.push(b, S.w, u, jd, S.off + (jet * S.nz * (1 + 3 * burst) + 0.5f * burst) * eddy);
    // ---- the air column answers
    float v, tx = 0;
    if (H.end == CAVITY) {
        // (the first puff of the breath strikes the air inside: without it a low note grew from the hiss alone, .3 s)
        const double at = (S.t - S.tHold) * S.puffHz;
        const float puff = at > 0 && at < 1 ? S.puff * s88m::sin(float(PI) * float(at)) : 0.f;
        v = S.cav.run(dp * 9 + puff) * S.rel;
        v = v / (1 + S.pipe.kv * (v < 0 ? -v : v)); // (the eddies' loss)
    } else v = S.pipe.column(b, S.w, dp, S.rel, tx);
    if (!S.held && S.env < 1e-3f) S.rel *= S.relG; else S.rel = 1;
    S.pipe.feel(b, S.w, v);
    S.w = (S.w + 1) & 4095;
    // ---- what leaves: the mouth's air and the far end's, each radiating its flow's rise; the breath over the edge
    const float mv = v + S.mixE * tx;
    S.hp = snap0(S.hp + (mv - S.hp) * S.hpK);
    float out = mv - S.hp;
    out += hiss;
    const float dc = out - S.dcX + S.dcR * S.dcY;
    S.dcX = out; S.dcY = snap0(dc);
    float o = S.radi.run(dc * S.gain) * (1 + .5f * pulse);
    if (!(o == o)) o = 0;
    { const float ao = o < 0 ? -o : o; if (ao > 2) { const float x = (ao - 2) * 2; o = (o < 0 ? -1.f : 1.f) * (2 + 0.5f * x / (1 + x)); } }
    S.quiet = (!S.held && S.env < 1e-4f && o < 1e-5f && o > -1e-5f) ? S.quiet + 1 : 0;
    return o;
}
float tick(Mem m, float pm) {
    Flue& S = state<Flue>(m);
    return tickAt(S, [&] { return core(S, m.buf, pm); });
}
bool done(Mem m) { const Flue& S = state<Flue>(m); return !S.held && S.quiet > int(S.sr * 0.05f); }
} // namespace
const Model FLUE_FLUTE = { "FLUTE", start, block, tick, false, done };
const Model FLUE_PICCOLO = { "PICCOLO", start, block, tick, false, done };
const Model FLUE_RECORDER = { "RECORDER", start, block, tick, false, done };
const Model FLUE_PAN = { "PAN PIPES", start, block, tick, false, done };
const Model FLUE_SHAKUHACHI = { "SHAKUHACHI", start, block, tick, false, done };
const Model FLUE_OCARINA = { "OCARINA", start, block, tick, false, done };
const Model FLUE_BOTTLE = { "BOTTLE", start, block, tick, false, done };
const Model FLUE_WHISTLE = { "WHISTLE", start, block, tick, false, done };
const Model FLUE_NEY = { "NEY", start, block, tick, false, done };
const Model FLUE_KAVAL = { "KAVAL", start, block, tick, false, done };
const Model FLUE_QUENA = { "QUENA", start, block, tick, false, done };
const Model FLUE_TIN = { "TIN WHISTLE", start, block, tick, false, done };
} // namespace kind
} // namespace s88
