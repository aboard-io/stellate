// DSP-88: the effects pack (docs/STELLATE88.md section 37). FxPack.h has the list; Insert.cpp and Fx.cpp run them.
#include "FxPack.h"
#include "Taps.h"
#include "Mangles.h"
#include "Ring.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include "Maths.h"

namespace s88 {

namespace {
inline float u01(float v) { return clampf(v, 0, 100) / 100; }
inline int pick(float v, int n) { return std::clamp(int(std::lround(v)), 0, n - 1); }
inline float coefMs(double ms, double sr) { return float(1 - s88m::exp(-1 / (std::max(0.01, ms) * 0.001 * sr))); }
inline double midiHz(double n) { return 440 * s88m::pow(2.0, (n - 69) / 12); }
// a key's pitch in the song's or the track's tuning (2b.4): between two keys, the line between their pitches
inline double tunedNote(const FxCtx& c, double n) {
    if (c.tune == nullptr) return n;
    const double k = std::clamp(n, 0.0, 127.0);
    const int a = std::min(126, int(k));
    return c.tune[a] + (k - a) * (c.tune[a + 1] - c.tune[a]);
}
inline double keyHz(const FxCtx& c, double n) { return midiHz(tunedNote(c, n)); }
inline float softSat(float x) { // a rational tanh: 1 at 3 and over
    if (x > 3) return 1;
    if (x < -3) return -1;
    return x * (27 + x * x) / (27 + 9 * x * x);
}
inline float lcg(uint32_t& s) { s = s * 1664525u + 1013904223u; return float(int32_t(s)) * (1.f / 2147483648.f); } // -1..1
inline int16_t toRing(float x) { return int16_t(std::lround(clampf(std::isfinite(x) ? x : 0.f, -1.99f, 1.99f) * 16384)); }
// a float biquad (transposed direct form II), mono, for the vocoder's bank
struct Bqf {
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    void bandpass(double hz, double q, double sr) { // 0 dB at the centre
        hz = std::clamp(hz, 10.0, sr * 0.45);
        const double w = 2 * PI * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al;
        b0 = float(al / a0); b1 = 0; b2 = float(-al / a0); a1 = float(-2 * c / a0); a2 = float((1 - al) / a0);
    }
    inline float run(float x) { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }
    void reset() { z1 = z2 = 0; }
};
// the DSP-88's synced rates (RATE_SYNC), or free
inline double rateBeatsOf(int idx) { return RATE_SYNC_BEATS[std::clamp(idx, 0, numRateSync - 1)]; }
} // namespace

// a band-pass (0 dB at its centre) and a peaking EQ, for the pack (Biquad's others are in Fx.cpp)
static void bqBand(Biquad& b, double hz, double q, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double w = 2 * PI * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al;
    b.b0 = al / a0; b.b1 = 0; b.b2 = -al / a0; b.a1 = -2 * c / a0; b.a2 = (1 - al) / a0;
}
static void bqPeak(Biquad& b, double hz, double q, double db, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double A = s88m::pow(10.0, db / 40), w = 2 * PI * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al / A;
    b.b0 = (1 + al * A) / a0; b.b1 = -2 * c / a0; b.b2 = (1 - al * A) / a0; b.a1 = -2 * c / a0; b.a2 = (1 - al / A) / a0;
}

void Svf::set(double hz, double q, double sr) {
    g = s88m::tan(PI * std::clamp(hz, 10.0, sr * 0.45) / sr);
    k = 1 / std::max(0.05, q);
    a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
}

namespace pack {
uint16_t scaleMask(const std::vector<int>& steps) {
    uint16_t m = 0;
    for (int s : steps) m = uint16_t(m | (1u << (((s % 12) + 12) % 12)));
    return m ? m : uint16_t(0xAB5);
}

int harmonyShift(int note, int semis, int keyPc, uint16_t scale, uint16_t chord) {
    if (semis == 0) return 0;
    static const int DEG[13] = { 0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7 }; // a chromatic size as scale steps
    const int sgn = semis > 0 ? 1 : -1, steps = sgn * DEG[std::min(12, std::abs(semis))];
    int sc[12], m = 0;
    for (int i = 0; i < 12; ++i) if ((scale >> i) & 1) sc[m++] = i;
    if (m == 0) return semis;
    const int rel = (((note - keyPc) % 12) + 12) % 12;
    int at = 0; // the scale's degree at or under the note
    for (int i = 0; i < m; ++i) if (sc[i] <= rel) at = i;
    const int t = at + steps, o = t >= 0 ? t / m : -((-t + m - 1) / m);
    int shift = sc[((t % m) + m) % m] + 12 * o - rel;
    if (chord) { // the chord playing: a target off it moved a semitone onto it (the one in the scale first)
        const int pc = (((note + shift) % 12) + 12) % 12;
        if (!((chord >> pc) & 1)) {
            const int up = (pc + 1) % 12, dn = (pc + 11) % 12;
            const bool u = (chord >> up) & 1, d = (chord >> dn) & 1;
            const bool uIn = (scale >> ((up - keyPc + 12) % 12)) & 1, dIn = (scale >> ((dn - keyPc + 12) % 12)) & 1;
            if (u && (!d || uIn || !dIn)) shift += 1;
            else if (d) shift -= 1;
        }
    }
    if (sgn > 0 && shift <= 0) shift += 12; // (it keeps its direction)
    if (sgn < 0 && shift >= 0) shift -= 12;
    return std::clamp(shift, -14, 14);
}
} // namespace pack

// ============================================================================ HARMONIZER
// Two taps on one line, a window (W) apart in delay and half a cycle apart in phase, each sliding through the window at
// the rate the shift asks (1 - ratio a sample), each faded in and out (sin^2: the two always sum to one) so the jump
// back is never heard. A 34 ms window from 3 ms: about 20 ms late on average, as the H910 was. The track goes in as one.
namespace { constexpr double H_WIN = 0.034, H_MIN = 0.003; }

void Harmonizer::prepare(double rate) {
    sr = rate;
    line.init(size_t(sr * (H_WIN + H_MIN + 0.01)));
    reset();
}
void Harmonizer::reset() {
    line.clear();
    ph[0] = 0; ph[1] = 0.37;
    semis[0] = semis[1] = 0;
    lastNote = -1;
    primed = false;
    gl.have = false;
}

void Harmonizer::process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c) {
    const int mode = pick(p[1], 3), interval = pick(p[0], 25) - 12;
    gl.begin(p, n);
    // the shifts each voice heads for (semitones)
    const double cents = 0.3 * u01(p[2]); // DETUNE: up to 30 cents (in SHIFT and HARMONY a fine offset)
    double want[2] = { 0, 0 };
    int voices = 1;
    if (mode == 2) { voices = 2; want[0] = 0.03 + cents; want[1] = -(0.03 + cents); } // DETUNE: a pair either side, at least 3 cents
    else if (mode == 1) {
        const int note = c.note >= 0 ? c.note : lastNote >= 0 ? lastNote : 60 + c.keyPc;
        lastNote = note;
        const int sh = pack::harmonyShift(note, interval, c.keyPc, c.scale, c.chordRoot >= 0 ? c.chord : uint16_t(0));
        want[0] = tunedNote(c, note + sh) - tunedNote(c, note) + cents; // (the harmony a key away, in the tuning: 2b.4)
    } else want[0] = interval + cents;
    if (!primed) { semis[0] = want[0]; semis[1] = want[1]; primed = true; }
    const double W = H_WIN * sr, D0 = H_MIN * sr, gk = 1 - s88m::exp(-1 / (0.012 * sr)); // a new shift glides in 12 ms
    for (int i = 0; i < n; ++i) {
        const float sp = u01(gl.at(3, i));
        line.push((inL[i] + inR[i]) * 0.5f);
        float y[2] = { 0, 0 };
        for (int v = 0; v < voices; ++v) y[v] = slide(v, want[v], gk, W, D0);
        if (voices == 1) { // one voice, SPREAD towards the right
            outL[i] = y[0] * std::min(1.f, 1 - sp);
            outR[i] = y[0];
        } else { // the pair apart by SPREAD (each a little under half: they are nearly the same sound)
            const float a = 0.62f;
            outL[i] = a * (y[0] + y[1] * (1 - sp));
            outR[i] = a * (y[1] + y[0] * (1 - sp));
        }
    }
    gl.end();
}

float Harmonizer::slide(int v, double want, double gk, double W, double D0) {
    semis[v] += (want - semis[v]) * gk;
    const double r = s88m::exp2(semis[v] / 12);
    ph[v] += (1 - r) / W;
    ph[v] -= std::floor(ph[v]);
    double ph2 = ph[v] + 0.5;
    if (ph2 >= 1) ph2 -= 1;
    const double s = s88m::sin(PI * ph[v]), g1 = s * s;
    return float(line.tap(D0 + ph[v] * W) * g1 + line.tap(D0 + ph2 * W) * (1 - g1));
}

int Harmonizer::snap(int note, int keyPc, uint16_t scale) {
    if ((scale & 0xFFF) == 0) return 0;
    const int rel = ((note - keyPc) % 12 + 12) % 12;
    for (int d = 0; d <= 6; ++d) {
        if ((scale >> ((rel - d + 12) % 12)) & 1) return -d;
        if ((scale >> ((rel + d) % 12)) & 1) return d;
    }
    return 0;
}

// AUTO-TALENT: the station's key (KEY, SCALE: MAJOR, natural MINOR, the major PENTATONIC), the track's newest note
// snapped into it, the shift gliding there in RETUNE
void Harmonizer::autoTalent(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c) {
    static const uint16_t SCALES[3] = { 0xAB5, 0x5AD, 0x295 };
    const int note = c.note >= 0 ? c.note : lastNote;
    lastNote = note;
    const double want = note >= 0 ? snap(note, pick(p[0], 12), SCALES[pick(p[1], 3)]) * double(u01(p[3])) : 0.0;
    if (!primed) { semis[0] = want; primed = true; }
    const double W = H_WIN * sr, D0 = H_MIN * sr, gk = 1 - s88m::exp(-1 / ((1 + 199 * u01(p[2])) * 0.001 * sr));
    for (int i = 0; i < n; ++i) {
        line.push((inL[i] + inR[i]) * 0.5f);
        outL[i] = outR[i] = slide(0, want, gk, W, D0);
    }
}

// ============================================================================ VOCODER
// Sixteen bands, 120 Hz .. 7.2 kHz a third of an octave and a little more apart (the EMS's and the VP-330's kind), each
// two band-passes in cascade on the modulator (its envelope: rectified, a 1.5 ms attack, RELEASE 8 .. 250 ms) and the
// same on the carrier (the track, as one), the carrier's bands times the modulator's envelopes. FORMANT moves the
// carrier's bank an octave either way (50: none). SIBILANCE lets the modulator's own highs (over 5 kHz) through, so
// the esses are heard; UNVOICED adds noise to the carrier when the modulator is mostly highs (an S, an F, a hat), as
// the period's had a voiced / unvoiced switch.
namespace {
constexpr float VOC_G = 42.f;  // (the bank's gain: a modulator and a carrier at -18 dBFS come out near it)
constexpr double VOC_Q = 2.6;  // each of the two in cascade
struct VocBank { Bqf a[Vocoder::BANDS][2], s[Vocoder::BANDS][2]; };
}

void Vocoder::prepare(double rate) {
    sr = rate;
    for (int k = 0; k < BANDS; ++k)
        for (int j = 0; j < 2; ++j) bqBand(ana[k][j], bandHz(k), VOC_Q, sr);
    sib.highpass(5000, 0.7, sr);
    hiDet.highpass(3500, 0.7, sr);
    loDet.lowpass(1000, 0.7, sr);
    tuned = -1;
    tune(0);
    reset();
}
void Vocoder::tune(float formant) {
    if (formant == tuned) return;
    tuned = formant;
    const double f = s88m::exp2(formant);
    for (int k = 0; k < BANDS; ++k)
        for (int j = 0; j < 2; ++j) {
            Biquad& b = syn[k][j];
            const double z1[2] = { b.z1[0], b.z1[1] }, z2[2] = { b.z2[0], b.z2[1] };
            bqBand(b, std::min(bandHz(k) * f, sr * 0.45), VOC_Q, sr);
            b.z1[0] = z1[0]; b.z1[1] = z1[1]; b.z2[0] = z2[0]; b.z2[1] = z2[1];
        }
}
void Vocoder::reset() {
    for (auto& r : ana) for (auto& b : r) b.reset();
    for (auto& r : syn) for (auto& b : r) b.reset();
    sib.reset(); hiDet.reset(); loDet.reset();
    std::fill(env, env + BANDS, 0.f);
    eHi = eLo = unv = 0;
    rs = 0x1234567u;
}

void Vocoder::process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c) {
    const float rel = coefMs(8 * s88m::pow(31.0, double(u01(p[0]))), sr), atk = coefMs(1.5, sr);
    const float sibA = u01(p[1]), unvA = u01(p[2]);
    tune(clampf((p[3] - 50) / 50, -1, 1));
    const float k10 = coefMs(10, sr), k5 = coefMs(5, sr);
    for (int i = 0; i < n; ++i) {
        const float car = (inL[i] + inR[i]) * 0.5f;
        const float mod = c.side ? c.side[i] : car;
        // voiced or not: the modulator's highs against its lows
        eHi += (std::fabs(float(hiDet.run(mod, 0))) - eHi) * k10;
        eLo += (std::fabs(float(loDet.run(mod, 0))) - eLo) * k10;
        const float ut = clampf(eHi / (eLo + 1e-5f) - 0.7f, 0, 1);
        unv += (ut - unv) * k5;
        const float carIn = car + unv * unvA * lcg(rs) * (eHi * 4 + 0.02f);
        float y = 0;
        for (int k = 0; k < BANDS; ++k) {
            const float a = float(ana[k][1].run(ana[k][0].run(mod, 0), 0));
            const float e = std::fabs(a);
            env[k] += (e - env[k]) * (e > env[k] ? atk : rel);
            y += float(syn[k][1].run(syn[k][0].run(carIn, 0), 0)) * env[k];
        }
        y = y * VOC_G + float(sib.run(mod, 0)) * sibA;
        outL[i] = y;
        outR[i] = y;
    }
    for (float& e : env) if (e < 1e-20f) e = 0;
    for (auto& r : ana) for (auto& b : r) b.settle();
    for (auto& r : syn) for (auto& b : r) b.settle();
    for (Biquad* b : { &sib, &hiDet, &loDet }) b->settle();
    if (eHi < 1e-20f) eHi = 0;
    if (eLo < 1e-20f) eLo = 0;
    if (unv < 1e-20f) unv = 0;
}

// ============================================================================ SPRING
// The tank: springs of one length each (TANKS: 1, 2 or 3, the second 14% longer, the third 13% shorter), each a line
// (LENGTH: 25 .. 70 ms, its decay 1.2 .. 4.5 s with it) whose echoes go round through sixteen allpasses stretched five
// samples (a spring is dispersive: its lows arrive after its highs, so each echo is a chirp, the drip; DRIP their
// coefficient), damped over 4.5 kHz. BOING kicks the tank: the input driven into the transducer's soft limit and its
// lowest mode (a 110 Hz ring), so a hit makes the tank crash and wobble. A slow wobble of the lines keeps it alive.
namespace { constexpr int SP_K = 5; constexpr double SP_LEN[3] = { 1.0, 1.14, 0.87 }; constexpr float SP_G = 0.17f; }

void Spring::prepare(double rate) {
    sr = rate;
    for (auto& l : line) l.init(size_t(sr * 0.085));
    inHp.highpass(90, 0.7, sr);
    inLp.lowpass(4500, 0.7, sr);
    reset();
}
void Spring::reset() {
    for (auto& l : line) l.clear();
    std::memset(apZ, 0, sizeof apZ);
    std::fill(fb, fb + TANKS, 0.f);
    std::fill(lpZ, lpZ + TANKS, 0.f);
    boingZ = boingZ2 = 0;
    apI = 0;
    inHp.reset(); inLp.reset();
    modPh = 0;
    gl.have = false;
}

void Spring::process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx&) {
    const int tanks = pick(p[0], 3) + 1;
    gl.begin(p, n);
    for (int i = 0; i < n; ++i) {
        const float len = u01(gl.at(1, i)), drip = u01(gl.at(2, i)), boing = u01(gl.at(3, i));
        const double D = (0.025 + 0.045 * len) * sr, T60 = 1.2 + 3.3 * len;
        const float a = -(0.3f + 0.42f * drip); // (negative: the lows the most delayed, up to 4.8 kHz where the stretch folds)
        // the input: the transducer, kicked
        float x = float(inLp.run(inHp.run((inL[i] + inR[i]) * 0.5f, 0), 0));
        const float drive = 1 + 5 * boing;
        x = softSat(x * drive) / std::sqrt(drive);
        // its lowest mode: a resonance at 110 Hz the kick rings (a two-pole, Q about 8)
        {
            const float w = float(2 * PI * 110 / sr), r = 1 - w / 16;
            const float y = x * (1 - r) * 2 * s88m::sin(w) + 2 * r * s88m::cos(w) * boingZ - r * r * boingZ2; // (its peak about unity)
            boingZ2 = boingZ; boingZ = y;
            x += y * boing * 1.5f;
        }
        modPh += 0.37 / sr;
        if (modPh >= 1) modPh -= 1;
        float out[TANKS] = {};
        const int ia = apI; // (the ring's slot K samples ago: the one about to be written)
        for (int t = 0; t < tanks; ++t) {
            const double d = D * SP_LEN[t] + 0.0002 * sr * s88m::sin(2 * PI * (modPh + t * 0.31));
            const float g = float(s88m::pow(10.0, -3 * (d / sr) / T60));
            float v = line[t].tap(d);
            // the dispersion: sixteen allpasses, each (a + z^-K) / (1 + a z^-K), as one-multiply lattices whose state is
            // a ring of K: w = v - a w[-K]; y = a w + w[-K]
            for (int j = 0; j < AP; ++j) {
                float& z = apZ[t][j][ia];
                const float old = z, w = v - a * old;
                z = w;
                v = a * w + old;
            }
            out[t] = v;
            const float lp = lpZ[t] += (v - lpZ[t]) * 0.45f; // (the damping: about 4.5 kHz)
            line[t].push(x + lp * g);
        }
        // the tanks to the sides
        float l = out[0], r = tanks >= 2 ? out[1] : out[0];
        if (tanks == 3) { l += out[2] * 0.7f; r += out[2] * 0.7f; }
        outL[i] = l * SP_G;
        outR[i] = r * SP_G;
        if (++apI == SP_K) apI = 0;
    }
    gl.end();
}

// ============================================================================ ROTARY
// The two-rotor speaker cabinet: the preamp (DRIVE), a crossover at 800 Hz, the horn and the drum each turning at its own speed and
// getting there with its own inertia (the horn is light: about a second to FAST, a second and a half back to SLOW; the
// drum heavy: five), BRAKE stops both. Each is heard by two microphones SPREAD apart round the cabinet: the horn's
// distance to each moves (Doppler: a line read 1.2 +- 0.35 ms late), it is louder and brighter facing the microphone;
// the drum's the same, smaller. BALANCE between horn and drum.
namespace {
constexpr double R_HORN[3] = { 0, 0.83, 6.75 }, R_DRUM[3] = { 0, 0.67, 5.83 }; // Hz: BRAKE, SLOW (chorale), FAST (tremolo)
constexpr double R_HUP = 0.33, R_HDN = 0.55, R_DUP = 1.6, R_DDN = 1.9;          // time constants, s
}

void Rotary::prepare(double rate) {
    sr = rate;
    horn.init(size_t(sr * 0.006));
    drum.init(size_t(sr * 0.006));
    xLo.lowpass(800, 0.707, sr);
    xHi.highpass(800, 0.707, sr);
    reset();
}
void Rotary::reset() {
    horn.clear(); drum.clear();
    xLo.reset(); xHi.reset();
    hornPh = 0; drumPh = 0.3;
    beam[0] = beam[1] = 0;
    primed = false;
    gl.have = false;
}

void Rotary::process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx&) {
    const int sel = pick(p[0], 3);
    if (!primed) { hornSpd = R_HORN[sel]; drumSpd = R_DRUM[sel]; primed = true; }
    gl.begin(p, n);
    const double hT = R_HORN[sel], dT = R_DRUM[sel];
    const double kHu = 1 - s88m::exp(-1 / (R_HUP * sr)), kHd = 1 - s88m::exp(-1 / (R_HDN * sr));
    const double kDu = 1 - s88m::exp(-1 / (R_DUP * sr)), kDd = 1 - s88m::exp(-1 / (R_DDN * sr));
    for (int i = 0; i < n; ++i) {
        const float drv = u01(gl.at(1, i)), spread = u01(gl.at(2, i)), bal = u01(gl.at(3, i));
        hornSpd += (hT - hornSpd) * (hT > hornSpd ? kHu : kHd);
        drumSpd += (dT - drumSpd) * (dT > drumSpd ? kDu : kDd);
        hornPh += hornSpd / sr; hornPh -= std::floor(hornPh);
        drumPh += drumSpd / sr; drumPh -= std::floor(drumPh);
        // the preamp: a valve's soft and slightly uneven limit, its level held
        const float pre = 1 + 7 * drv * drv;
        const float x0 = (inL[i] + inR[i]) * 0.5f;
        const float x = (softSat(x0 * pre + 0.08f * drv) - softSat(0.08f * drv)) / (1 + (pre - 1) * 0.55f);
        horn.push(float(xHi.run(x, 0)));
        drum.push(float(xLo.run(x, 0)));
        const float hg = std::min(1.f, 2 * bal), dg = std::min(1.f, 2 * (1 - bal));
        const double mic = spread * PI / 2; // each microphone this far round from the front
        const double th = 2 * PI * hornPh, td = 2 * PI * drumPh;
        float out[2];
        for (int m = 0; m < 2; ++m) {
            const double a = th + (m ? mic : -mic), b = td + (m ? mic : -mic);
            const double ca = s88m::cos(a), cb = s88m::cos(b);
            float h = horn.tap((0.0012 + 0.00035 * s88m::sin(a)) * sr) * float(0.62 + 0.38 * ca);
            const float k = float(0.25 + 0.55 * (0.5 + 0.5 * ca)); // brighter facing the microphone
            h = beam[m] += (h - beam[m]) * k;
            const float d = drum.tap((0.0010 + 0.00012 * s88m::sin(b)) * sr) * float(0.8 + 0.2 * cb);
            out[m] = (h * hg + d * dg) * 1.25f;
        }
        outL[i] = out[0];
        outR[i] = out[1];
    }
    gl.end();
}

// ============================================================================ SPACE
// A mono-compatible chorus of the early 1980s: the track as one into a bucket-brigade line read twice, the two reads swept in antiphase by
// one triangle (the four buttons: a slower, shallower sweep to a faster, deeper one), each through the BBD's filter
// (TONE), and their difference added to the left and taken from the right. The sides move; their sum is the input,
// untouched: whatever it does in stereo, it does nothing in mono. WIDTH how much of it.
namespace { constexpr double DIM_HZ[4] = { 0.22, 0.25, 0.33, 0.5 }, DIM_MS[4] = { 0.45, 0.7, 1.0, 1.4 }; }

void Space::prepare(double rate) {
    sr = rate;
    bbd.init(size_t(sr * 0.012));
    lpHz = -1;
    reset();
}
void Space::reset() { bbd.clear(); lp[0].reset(); lp[1].reset(); ph = 0; gl.have = false; }

void Space::process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx&) {
    const int mode = pick(p[0], 4);
    const float hz = 3000 + 9000 * u01(p[2]);
    if (hz != lpHz) { lp[0].lowpass(hz, 0.6, sr); lp[1].lowpass(hz, 0.6, sr); lpHz = hz; }
    gl.begin(p, n);
    const double inc = DIM_HZ[mode] / sr, dep = DIM_MS[mode] * 0.001 * sr, base = 0.0055 * sr;
    for (int i = 0; i < n; ++i) {
        const float a = 0.5f * u01(gl.at(1, i));
        ph += inc; if (ph >= 1) ph -= 1;
        const double tri = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; // -1..1
        bbd.push((inL[i] + inR[i]) * 0.5f);
        const float b1 = float(lp[0].run(bbd.tap(base + dep * (0.5 + 0.5 * tri)), 0));
        const float b2 = float(lp[1].run(bbd.tap(base + dep * (0.5 - 0.5 * tri)), 0));
        const float s = a * (b1 - b2);
        outL[i] = inL[i] + s;
        outR[i] = inR[i] - s;
    }
    gl.end();
}

// ============================================================================ RESONATOR
// Up to four tuned combs a side (a line, a damping low-pass, FEEDBACK round it): KEY, the song's key's root, its fifth
// and its octave (C2 .. B2 up); NOTE, a note and its octave; CHORD, the chord track's tones from its root in the octave
// over C3 (the key's triad when there is none). A new tuning glides in 20 ms. The resonance alone comes out, each comb at
// the level white noise would leave it.
void Resonator::prepare(double rate) {
    sr = rate;
    for (auto& c : line) for (auto& l : c) l.init(size_t(sr / 30));
    reset();
}
void Resonator::reset() {
    for (auto& c : line) for (auto& l : c) l.clear();
    std::memset(lpZ, 0, sizeof lpZ);
    for (int k = 0; k < COMBS; ++k) { len[k] = 0; hz[k] = 0; on[k] = 0; }
    nOn = 0;
    gl.have = false;
}

void Resonator::process(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c) {
    const int mode = pick(p[0], 3), note = pick(p[1], 12);
    int notes[COMBS], m = 0;
    if (mode == 0) { const int r = 36 + c.keyPc; notes[m++] = r; notes[m++] = r + 7; notes[m++] = r + 12; }
    else if (mode == 1) { notes[m++] = 36 + note; notes[m++] = 48 + note; }
    else {
        int root = c.chordRoot;
        uint16_t ch = c.chord;
        if (root < 0 || !ch) { // the key's triad
            root = c.keyPc; ch = 0;
            int sc[12], q = 0;
            for (int i = 0; i < 12; ++i) if ((c.scale >> i) & 1) sc[q++] = i;
            for (int d = 0; d < 3 && q >= 5; ++d) ch = uint16_t(ch | (1u << ((c.keyPc + sc[(2 * d) % q]) % 12)));
            if (!ch) ch = uint16_t(1u << c.keyPc);
        }
        for (int i = 0; i < 12 && m < COMBS; ++i) { const int pc = (root + i) % 12; if ((ch >> pc) & 1) notes[m++] = 48 + root + i; }
    }
    for (int k = 0; k < COMBS; ++k) {
        const bool want = k < m;
        if (want) { hz[k] = keyHz(c, notes[k]); const double L = sr / hz[k]; if (on[k] <= 0) len[k] = L; }
        on[k] = want ? 1.f : 0.f;
    }
    nOn = m;
    gl.begin(p, n);
    const double gk = 1 - s88m::exp(-1 / (0.02 * sr));
    const float norm = 1.f / std::sqrt(float(std::max(1, m)));
    for (int i = 0; i < n; ++i) {
        const float fb = 0.5f + 0.49f * u01(gl.at(2, i)), damp = u01(gl.at(3, i));
        const float lk = 1 - 0.8f * damp, g = fb * (1 + 0.15f * damp); // (damping loses a little: back some of it)
        const float gg = std::min(0.995f, g), level = std::sqrt(1 - gg * gg) * norm;
        float y[2] = { 0, 0 };
        const float x[2] = { inL[i], inR[i] };
        for (int k = 0; k < m; ++k) {
            const double L = sr / hz[k];
            len[k] += (L - len[k]) * gk;
            for (int ch = 0; ch < 2; ++ch) {
                const float v = line[k][ch].tap(len[k]);
                lpZ[k][ch] += (v - lpZ[k][ch]) * lk;
                line[k][ch].push(x[ch] + lpZ[k][ch] * gg);
                y[ch] += v * level;
            }
        }
        outL[i] = y[0];
        outR[i] = y[1];
    }
    gl.end();
}

// ============================================================================ the insert-only programs
// the vowels' formants, looked up by name once, before anything sounds: looking one up allocates
struct Vowels { float f[5][6]; };
static const Vowels& vowels() {
    static const Vowels v = [] {
        Vowels q;
        for (int k = 0; k < 5; ++k) {
            Seg s; phoneme(VOWEL_ARC[k], s);
            const float x[6] = { s.f1, s.f2, s.f3, s.b1, s.b2, s.b3 };
            for (int i = 0; i < 6; ++i) q.f[k][i] = x[i];
        }
        return q;
    }();
    return v;
}
void PackInsert::prepare(double rate, std::vector<int16_t>* r) {
    vowels();
    sr = rate;
    exBend.prepare(sr);
    ring = r;
    for (auto& v : vib) v.init(size_t(sr * 0.016));
    wk = float(1 - s88m::exp(-1 / (0.01 * sr)));
    reset();
}
void PackInsert::reset() {
    gl.have = false;
    wahF.reset(); wahEnv = 0;
    trPh = 0; trPhOff = 0; trLastBeats = -1; trLp[0] = trLp[1] = 0;
    for (auto& v : vib) v.clear();
    exHp1.reset(); exHp2.reset(); exHz = -1; exBend.reset(); exThru = 0;
    for (auto& b : fmt) b.reset();
    fmtPos = fmtQ = fmtSz = -1;
    dsHp.reset(); dsDet.reset(); dsHz = -1; dsEnv = 0; dsGr = 0; dsHitArmed = true;
    rmPh = 0; rmHz = -1; rmLfo = 0;
    tW = 0; tRead = 0; tWow = 0; tFl = 0; tDrift = 0; tDriftT = 0; tSpeed = 1; tLp[0] = tLp[1] = 0; tHiss[0] = tHiss[1] = 0;
    tBump.reset(); tHf.reset(); tRs = 0x9E3779B9u; tStopping = false;
    for (auto& b : lfHp) b.reset();
    for (auto& b : lfLp) b.reset();
    lfPk.reset(); lfMode = -1; lfTone = -1; lfRs = 0x2545F491u; lfCrackle = 0;
    vW = 0; vRead = 0; vRot = 0; vDrift = 0; vDriftTo = 0; vDriftT = 0; vSpeed = 1; vClickK = 0; vRumble = 0; vScratch = 0;
    for (int ch = 0; ch < 2; ++ch) vClick[ch] = vPop[ch] = vHiss[ch] = 0;
    vSpd = -1; vWear = -1; vLp.reset(); vLp2.reset(); vHp.reset(); vMono.reset(); vMono2.reset(); vHi.reset(); vPopLp.reset();
    vRs = 0x6A09E667u; vStopping = false;
}

void PackInsert::process(int type, const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet, TapGrSink* tapSink) {
    gl.begin(p, n);
    switch (type) {
    case INS_WAH: wah(p, L, R, n, wt, wet); break;
    case INS_TREMOLO: tremolo(p, L, R, n, c, wt, wet); break;
    case INS_EXCITER: exciter(p, L, R, n, wt, wet); break;
    case INS_FORMANT: formant(p, L, R, n, c, wt, wet); break;
    case INS_DEESSER: deesser(p, L, R, n, wt, wet, tapSink); break;
    case INS_RINGMOD: ringmod(p, L, R, n, c, wt, wet); break;
    case INS_TAPE: tape(p, L, R, n, c, wt, wet); break;
    case INS_LOFI: lofi(p, L, R, n, wt, wet); break;
    case INS_VINYL: vinyl(p, L, R, n, c, wt, wet); break;
    default: break;
    }
    gl.end();
}

// WAH: PEDAL, the wah pedal's sweep (250 Hz .. 3 kHz) at POSITION; ENV UP and ENV DOWN, the envelope filter pedal's: the track's
// level (a 4 ms attack, a 90 ms release, over 40 dB) moves the filter from POSITION up or down by RANGE. Q its peak.
void PackInsert::wah(const float* p, float* L, float* R, int n, float wt, float& wet) {
    const int mode = pick(p[0], 3);
    const float atk = coefMs(4, sr), rel = coefMs(90, sr);
    for (int i = 0; i < n; i += 16) {
        const int m = std::min(16, n - i);
        float e01 = 0;
        for (int j = i; j < i + m; ++j) {
            const float x = std::max(std::fabs(L[j]), std::fabs(R[j]));
            wahEnv += (x - wahEnv) * (x > wahEnv ? atk : rel);
        }
        if (mode) e01 = clampf((20 * s88m::log10(wahEnv + 1e-6f) + 45) / 40, 0, 1);
        const float pos0 = u01(gl.at(1, i)), range = u01(gl.at(2, i)), q = 1.5f + 9 * u01(gl.at(3, i));
        const float pos = clampf(mode == 1 ? pos0 + range * e01 : mode == 2 ? pos0 - range * e01 : pos0, 0, 1);
        wahF.set(250 * s88m::pow(12.0, double(pos)), q, sr);
        const float kq = float(wahF.k);
        for (int j = i; j < i + m; ++j) {
            wet += (wt - wet) * wk;
            float* io[2] = { &L[j], &R[j] };
            for (int ch = 0; ch < 2; ++ch) {
                float bp;
                const float lp = wahF.run(*io[ch], ch, &bp);
                const float y = bp * kq * 2.2f + lp * 0.25f;
                *io[ch] += (y - *io[ch]) * wet;
            }
        }
    }
}

// TREMOLO: TREMOLO, the amp's (an optical cell's slightly squared sine, down to 1 - DEPTH); HARMONIC, the early-60s amps':
// the lows and highs (split at 700 Hz, so they sum back to the track) moved in antiphase; VIBRATO, the pitch (a line
// swept up to 40 cents either way). RATE 0.5 .. 12 Hz free, or SYNC to the song.
void PackInsert::tremolo(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    const int mode = pick(p[0], 3), sync = pick(p[3], numRateSync + 1);
    const float lpK = float(1 - s88m::exp(-2 * PI * 700 / sr));
    const float sh = s88m::tanh(1.8f);
    double beats = 0;
    if (sync) { // (a synced rate that changes keeps its phase where it is, as AUTOPAN's)
        beats = rateBeatsOf(sync - 1);
        if (trLastBeats > 0 && beats != trLastBeats) trPhOff += c.pos16 / (trLastBeats * 4) - c.pos16 / (beats * 4);
        trLastBeats = beats;
    }
    for (int i = 0; i < n; ++i) {
        const float hz = float(0.5 * s88m::pow(24.0, double(u01(gl.at(1, i))))), depth = u01(gl.at(2, i));
        double ph;
        if (sync) ph = (c.pos16 + c.inc16 * i) / (beats * 4) + trPhOff;
        else { trPh += hz / sr; trPh -= std::floor(trPh); ph = trPh; }
        const float w = float(s88m::sin(2 * PI * ph)), ws = s88m::tanh(1.8f * w) / sh;
        const float rate = sync ? float(1 / (std::max(1e-6, beats) * 60 / std::max(BPM_MIN, c.bpm))) : hz;
        wet += (wt - wet) * wk;
        float* io[2] = { &L[i], &R[i] };
        for (int ch = 0; ch < 2; ++ch) {
            const float x = *io[ch];
            float y;
            if (mode == 0) y = x * (1 - depth * 0.5f * (1 + ws));
            else if (mode == 1) {
                trLp[ch] += (x - trLp[ch]) * lpK;
                const float lo = trLp[ch], hi = x - lo;
                y = lo * (1 - depth * 0.5f * (1 + ws)) + hi * (1 - depth * 0.5f * (1 - ws));
            } else {
                vib[ch].push(x);
                const double dev = s88m::exp2(40 * double(depth) / 1200) - 1;
                const double D = std::min(0.006 * sr, dev * sr / (2 * PI * std::max(0.3f, rate)));
                y = vib[ch].tap(0.0015 * sr + D * (1 + w) * 0.5);
            }
            *io[ch] = x + (y - x) * wet;
        }
    }
}

// EXCITER: the Aural Exciter's way: the track over FREQ (1 .. 10 kHz) driven into a soft limit (COLOUR from odd
// harmonics, a symmetric limit, to even, a one-sided one), high-passed again so only what is over FREQ comes back, added
// to the track by AMOUNT.
void PackInsert::exciter(const float* p, float* L, float* R, int n, float wt, float& wet) {
    const float hz = 1000 * s88m::pow(10.f, u01(p[0]));
    if (hz != exHz) { exHp1.highpass(hz, 0.707, sr); exHp2.highpass(hz, 0.707, sr); exHz = hz; }
    for (int i = 0; i < n; ++i) {
        const float drive = 1 + 9 * u01(gl.at(1, i)), amt = 0.6f * u01(gl.at(2, i)), col = u01(gl.at(3, i));
        wet += (wt - wet) * wk;
        exThru += ((wt > 0 ? 1.f : 0.f) - exThru) * wk;
        const float x[2] = { L[i], R[i] };
        float h[2], nl[2], dry[2], out[2];
        for (int ch = 0; ch < 2; ++ch) h[ch] = float(exHp1.run(x[ch], ch));
        exBend.run(curve::Excite { 1.0 - double(col), 1.5 * double(col) }, h, x, double(drive) * 3, 0, nl, dry);
        for (int ch = 0; ch < 2; ++ch) out[ch] = x[ch] + (dry[ch] - x[ch]) * exThru + float(exHp2.run(nl[ch], ch)) * amt * 0.5f * wet;
        L[i] = out[0]; R[i] = out[1];
    }
    exBend.flush();
}

// FORMANT: three band-passes on the singing voice's vowels (Peterson and Barney's averages, the choir's VOWEL_ARC: EE,
// EH, AH, AW, OO), VOWEL moving through them (their frequencies between in octaves), RESONANCE narrowing them, SIZE the
// tract a half-octave shorter or longer, MOVE a sweep through the vowels in time with the bar.
void PackInsert::formant(const float* /*p*/, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    const auto& F = vowels().f;
    static const float AMP[3] = { 1.f, 0.7f, 0.45f };
    for (int i = 0; i < n; i += 16) {
        const int m = std::min(16, n - i);
        const float move = u01(gl.at(3, i));
        const double bar = (c.pos16 + c.inc16 * i) / 16;
        const float pos = clampf(u01(gl.at(0, i)) * 4 + move * 2 * float(s88m::sin(2 * PI * bar)), 0, 4);
        const float res = u01(gl.at(1, i)), sz = u01(gl.at(2, i));
        if (pos != fmtPos || res != fmtQ || sz != fmtSz) {
            fmtPos = pos; fmtQ = res; fmtSz = sz;
            const int a = std::min(3, int(pos));
            const float f = pos - float(a), shift = s88m::exp2(sz - 0.5f), bw = 1.6f - 1.3f * res;
            for (int k = 0; k < 3; ++k) {
                const double hz = s88m::exp2(s88m::log2(F[a][k]) * (1 - f) + s88m::log2(F[a + 1][k]) * f) * shift;
                const double b = (F[a][3 + k] * (1 - f) + F[a + 1][3 + k] * f) * shift * bw;
                const double z1[2] = { fmt[k].z1[0], fmt[k].z1[1] }, z2[2] = { fmt[k].z2[0], fmt[k].z2[1] };
                bqBand(fmt[k], hz, std::max(0.7, hz / std::max(20.0, b)), sr);
                fmt[k].z1[0] = z1[0]; fmt[k].z1[1] = z1[1]; fmt[k].z2[0] = z2[0]; fmt[k].z2[1] = z2[1];
            }
        }
        for (int j = i; j < i + m; ++j) {
            wet += (wt - wet) * wk;
            float* io[2] = { &L[j], &R[j] };
            for (int ch = 0; ch < 2; ++ch) {
                const float x = *io[ch];
                float y = 0;
                for (int k = 0; k < 3; ++k) y += float(fmt[k].run(x, ch)) * AMP[k];
                y *= 2.2f;
                *io[ch] = x + (y - x) * wet;
            }
        }
    }
}

// DE-ESSER: the band over FREQ (4 .. 10 kHz: a high-pass, both sides) is the detector (a 0.5 ms attack, a 60 ms
// release); over THRESHOLD it turns the highs down 4:1, at most RANGE (24 dB), with a high shelf at FREQ (so only what is
// over it moves, in phase with the rest; at no reduction the shelf is flat, exactly). LISTEN: the band alone, to find
// the esses.
static void bqHighShelf(Biquad& b, double hz, double db, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double A = s88m::pow(10.0, db / 40), w = 2 * PI * hz / sr, c = s88m::cos(w), al = s88m::sin(w) / 2 * std::sqrt(2.0), sa = 2 * std::sqrt(A) * al;
    const double a0 = (A + 1) - (A - 1) * c + sa;
    b.b0 = A * ((A + 1) + (A - 1) * c + sa) / a0; b.b1 = -2 * A * ((A - 1) + (A + 1) * c) / a0; b.b2 = A * ((A + 1) + (A - 1) * c - sa) / a0;
    b.a1 = 2 * ((A - 1) - (A + 1) * c) / a0; b.a2 = ((A + 1) - (A - 1) * c - sa) / a0;
}
void PackInsert::deesser(const float* p, float* L, float* R, int n, float wt, float& wet, TapGrSink* tapSink) {
    const float hz = 4000 * s88m::pow(2.5f, u01(p[0]));
    if (hz != dsHz) { dsHp.highpass(hz, 0.707, sr); dsHz = hz; dsShelfDb = 1; }
    const bool listen = pick(p[3], 2) == 1;
    const float atk = coefMs(0.5, sr), rel = coefMs(60, sr), gAtk = coefMs(1, sr), gRel = coefMs(60, sr);
    for (int i = 0; i < n; ++i) {
        const float thr = -50 + 50 * u01(gl.at(1, i)), range = 24 * u01(gl.at(2, i));
        const float hl = float(dsHp.run(L[i], 0)), hr = float(dsHp.run(R[i], 1));
        const float x = std::max(std::fabs(hl), std::fabs(hr));
        dsEnv += (x - dsEnv) * (x > dsEnv ? atk : rel);
        const float over = 20 * s88m::log10(dsEnv + 1e-9f) - thr, want = clampf(over * 0.75f, 0, range);
        dsGr += (want - dsGr) * (want > dsGr ? gAtk : gRel);
        if ((i & 15) == 0) { // the shelf, every 16 (none at all under 0.01 dB)
            const float g = dsGr < 0.01f ? 0.f : -dsGr;
            if (g != dsShelfDb) { bqHighShelf(dsDet, hz, g, sr); dsShelfDb = g; }
        }
        wet += (wt - wet) * wk;
        const float yl = listen ? hl : dsShelfDb == 0 ? L[i] : float(dsDet.run(L[i], 0)), yr = listen ? hr : dsShelfDb == 0 ? R[i] : float(dsDet.run(R[i], 1));
        if (dsShelfDb == 0) dsDet.reset();
        L[i] += (yl - L[i]) * wet;
        R[i] += (yr - R[i]) * wet;
        if (tapSink != nullptr) {
            const float cut = listen ? 1.f : s88m::pow(10.f, dsShelfDb / 20);
            const float grDb = TapGrSink::mixedDb(cut, wet);
            tapSink->pushSample1(grDb);
            if (tapSink->wantHits) {
                if (dsHitArmed && grDb <= -0.5f) {
                    tapSink->pushHit(i, x);
                    dsHitArmed = false;
                } else if (grDb > -0.2f) {
                    dsHitArmed = true;
                }
            }
        }
    }
    if (dsEnv < 1e-20f) dsEnv = 0;
}

// RING MOD: the track times a carrier: FIXED at FREQ (30 Hz .. 3 kHz), NOTE following the track's newest note, KEY on the
// song's key (C3 .. B3); in those two FREQ moves it up or down two octaves by semitones. DRIFT wobbles it (0.4 Hz, up
// to a semitone); SHAPE from a sine to nearly a square.
void PackInsert::ringmod(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    const int mode = pick(p[0], 3);
    double want;
    const double semis = std::round((u01(p[1]) - 0.5) * 48);
    if (mode == 0) want = 30 * s88m::pow(100.0, double(u01(p[1])));
    else if (mode == 1) want = c.note >= 0 ? keyHz(c, c.note + semis) : rmHz > 0 ? rmHz : keyHz(c, 48 + c.keyPc + semis);
    else want = keyHz(c, 48 + c.keyPc + semis);
    want = std::clamp(want, 5.0, sr * 0.4);
    if (rmHz < 0) rmHz = want;
    const double gk = 1 - s88m::exp(-1 / (0.005 * sr));
    for (int i = 0; i < n; ++i) {
        const float drift = u01(gl.at(2, i)), shape = u01(gl.at(3, i));
        rmHz += (want - rmHz) * gk;
        rmLfo += 0.4 / sr; if (rmLfo >= 1) rmLfo -= 1;
        rmPh += rmHz * s88m::exp2(drift * s88m::sin(2 * PI * rmLfo) / 12) / sr;
        rmPh -= std::floor(rmPh);
        const float k = 1 + 8 * shape, s = float(s88m::sin(2 * PI * rmPh));
        const float car = shape > 0 ? softSat(s * k) / softSat(k) : s;
        wet += (wt - wet) * wk;
        L[i] += (L[i] * car - L[i]) * wet;
        R[i] += (R[i] * car - R[i]) * wet;
    }
}

// TAPE: a machine at 15 ips. DRIVE the record level into the tape's soft, slightly uneven limit (and back down: quiet
// things pass as they were), the head bump (+2 .. +4 dB at 65 Hz) and the top end it loses; WOW and FLUTTER (0.55 Hz up to
// 1.2 ms, 6.3 Hz, a seeded drift); HISS. STOP stops the transport: the tape slows to nothing over a beat (its pitch and
// its level falling with the speed, as a head's output does), and starts again in a tenth of a second, then fades back
// to where the track is now.
void PackInsert::tape(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    if (!ring || ring[0].empty()) return;
    const size_t N = ring[0].size();
    const float drv = u01(p[0]);
    bqPeak(tBump, 65, 1.0, 2 + 2 * drv, sr);
    tHf.lowpass(16000 - 4000 * drv, 0.6, sr);
    const bool stop = p[3] >= 0.5f;
    const double beat = 60 / std::max(20.0, c.bpm);
    const float dn = float(1 / (std::clamp(beat, 0.25, 2.0) * sr)), up = float(1 / (0.1 * sr));
    const float pre = 0.6f + 3.4f * drv;
    for (int i = 0; i < n; ++i) {
        const float wow = u01(gl.at(1, i)), hiss = u01(gl.at(2, i));
        // the record side: into the tape
        float x[2] = { L[i], R[i] };
        for (int ch = 0; ch < 2; ++ch) {
            float y = (softSat(x[ch] * pre + 0.04f) - softSat(0.04f)) / pre;
            y = float(tHf.run(float(tBump.run(y, ch)), ch));
            ring[ch][tW] = toRing(y);
        }
        // the transport
        if (stop) { tStopping = true; tSpeed = std::max(0.f, tSpeed - dn); }
        else if (tSpeed < 1) { if (tSpeed <= 0) tRead = double(tW) - 0.0008 * sr; tSpeed = std::min(1.f, tSpeed + up); }
        // wow and flutter: the delay moves round its middle
        tWow += 0.55 / sr; if (tWow >= 1) tWow -= 1;
        tFl += 6.3 / sr; if (tFl >= 1) tFl -= 1;
        if (--tDriftT <= 0) { tDriftT = sr * 0.3; tRs = tRs * 1664525u + 1013904223u; }
        tDrift += (double(tRs >> 8) / double(1 << 24) * 2 - 1 - tDrift) * 2e-5;
        const double mod = wow * sr * (0.0012 * (0.5 + 0.5 * s88m::sin(2 * PI * tWow)) + 0.00006 * (0.5 + 0.5 * s88m::sin(2 * PI * tFl)) + 0.0003 * (0.5 + 0.5 * tDrift));
        const double base = 0.0008 * sr + mod;
        double live = double(tW) - base;
        float y[2];
        if (tStopping || tSpeed < 1) {
            tRead += tSpeed;
            const double lag = double(tW) - tRead;
            if (!stop && tSpeed >= 1 && lag <= base + 1) tStopping = false; // (caught up)
            const float amp = s88m::pow(tSpeed, 0.8f);
            { const RingAt ra(ring[0].size(), tRead); for (int ch = 0; ch < 2; ++ch) y[ch] = ra.line(ring[ch]) * amp; }
            if (!stop && tSpeed >= 1) { // back at speed: fade from where it is to the track now (40 ms), then follow it
                const double f = std::min(1.0, (lag - base) / (0.04 * sr));
                tRead = tRead + (live - tRead) * std::min(1.0, 1 / (0.04 * sr) / std::max(1e-6, f));
                if (f <= 0.001) { tStopping = false; tRead = live; }
            }
        } else {
            tRead = live;
            { const RingAt ra(ring[0].size(), live); for (int ch = 0; ch < 2; ++ch) y[ch] = ra.line(ring[ch]); }
        }
        if (hiss > 0) {
            const float lv = s88m::pow(10.f, (-78 + 36 * hiss) / 20) * tSpeed;
            for (int ch = 0; ch < 2; ++ch) { const float nz = lcg(tRs); tHiss[ch] += (nz - tHiss[ch]) * 0.35f; y[ch] += (nz - tHiss[ch]) * lv; }
        }
        if (++tW == N) tW = 0;
        wet += (wt - wet) * wk;
        L[i] += (y[0] - L[i]) * wet;
        R[i] += (y[1] - R[i]) * wet;
    }
}

// LO-FI: PHONE (300 Hz .. 3.4 kHz, steep), RADIO (220 Hz .. 4.8 kHz, the mids up), MEGAPHONE (480 Hz .. 3 kHz, the horn's
// peak at 1.7 kHz, pushed): the track as one through the band, DRIVE into a hard little clipper, NOISE (a line's hiss and
// crackle), TONE moving the band half an octave either way.
void PackInsert::lofi(const float* p, float* L, float* R, int n, float wt, float& wet) {
    static const float HP[3] = { 300, 220, 480 }, LP[3] = { 3400, 4800, 3000 }, PK[3] = { 0, 4, 9 }, MK[3] = { 1.4f, 1.25f, 1.1f };
    const int mode = pick(p[0], 3);
    const float tone = s88m::exp2(u01(p[3]) - 0.5f);
    if (mode != lfMode || tone != lfTone) {
        lfMode = mode; lfTone = tone;
        for (auto& b : lfHp) b.highpass(HP[mode] * tone, 0.75, sr);
        for (auto& b : lfLp) b.lowpass(LP[mode] * tone, 0.75, sr);
        bqPeak(lfPk, 1600 * tone, mode == 2 ? 1.4 : 0.8, PK[mode], sr);
    }
    for (int i = 0; i < n; ++i) {
        const float drv = u01(gl.at(1, i)), nz = u01(gl.at(2, i));
        float x = (L[i] + R[i]) * 0.5f;
        x = float(lfLp[1].run(float(lfLp[0].run(float(lfHp[1].run(float(lfHp[0].run(x, 0)), 0)), 0)), 0));
        x = float(lfPk.run(x, 0));
        const float pre = (1 + (mode == 2 ? 12 : 6) * drv) * MK[mode];
        float y = softSat(x * pre) / pre * MK[mode] * MK[mode]; // (quiet things at the makeup, loud ones clipped)
        if (nz > 0) {
            const float lv = s88m::pow(10.f, (-66 + 30 * nz) / 20);
            y += lcg(lfRs) * lv * 0.5f;
            if ((lfRs >> 20) < uint32_t(2 * nz)) lfCrackle = lcg(lfRs) * lv * 8; // (a crackle now and then)
            y += lfCrackle; lfCrackle *= 0.6f;
        }
        wet += (wt - wet) * wk;
        L[i] += (y - L[i]) * wet;
        R[i] += (y - R[i]) * wet;
    }
}

// VINYL: a record on a turntable. SPEED 33, 45 or 78 (a 78 is shellac: mono, 90 Hz .. 6 kHz, its surface 10 dB
// louder). Always the cut's own: the bass under 150 Hz in mono (the lathe's), the cartridge's crosstalk (-20 dB on the
// side). WEAR: the top lost (a 33's 18 kHz down to 7 kHz; a 78's 6 kHz to 3.5), loud highs flattened (the inner groove
// mistracking), the surface: hiss, ticks (more and louder as it wears), pops (fewer, duller, louder), rumble (vertical:
// mostly out of phase), and over half worn a scratch that thumps once a turn. WARP: an off-centre or warped record's
// wow at the turning speed (0.56 Hz at 33, 0.75 at 45, 1.3 at 78; up to 0.8% of pitch, its second harmonic, a slow
// drift). STOP: the power off: the platter slows to nothing over two beats (half a second to three), pitch, level and
// surface falling with it; on again it spins up in 0.4 s, then fades back to where the track is now. Uses the ring.
void PackInsert::vinyl(const float* p, float* L, float* R, int n, const FxCtx& c, float wt, float& wet) {
    if (!ring || ring[0].empty()) return;
    const size_t N = ring[0].size();
    const int spd = pick(p[0], 3);
    const float wear = u01(p[1]);
    const bool shellac = spd == 2;
    if (spd != vSpd || wear != vWear) {
        vSpd = spd; vWear = wear;
        const double top = std::min(0.42 * sr, shellac ? 6000 - 2500 * double(wear) : 20000 * s88m::pow(7000.0 / 20000.0, double(wear)));
        vLp.lowpass(top, 0.707, sr); vLp2.lowpass(std::min(0.45 * sr, top * 1.3), 0.54, sr);
        vHp.highpass(shellac ? 90 : 18, 0.707, sr);
        vMono.highpass(150, 0.54, sr); vMono2.highpass(150, 1.31, sr); // (the side's bass out: fourth order)
        vHi.highpass(4000, 0.707, sr);
        vPopLp.lowpass(shellac ? 900 : 1600, 0.707, sr);
    }
    static const double RPS[3] = { 100.0 / 180, 45.0 / 60, 78.0 / 60 };
    const double rps = RPS[spd];
    const bool stop = p[3] >= 0.5f;
    const double beat = 60 / std::max(20.0, c.bpm);
    const float dn = float(1 / (std::clamp(2 * beat, 0.5, 3.0) * sr)), up = float(1 / (0.4 * sr));
    const float surf = shellac ? 3.2f : 1.f;
    const float hissLv = s88m::pow(10.f, (-74 + 22 * wear) / 20) * surf;
    const float rumbleLv = s88m::pow(10.f, (-60 + 18 * wear) / 20) * 20; // (the one-pole's noise is about -26 dB)
    const float clickRate = float(((shellac ? 8 : 0.5) + 90 * double(wear) * wear) / sr), popRate = float((0.05 + 1.5 * double(wear) * wear) / sr);
    const float clickDecay = float(s88m::exp(-1 / (0.00012 * sr))), popDecay = float(s88m::exp(-1 / (0.0015 * sr)));
    const float rumbleK = float(2 * PI * 20 / sr);
    const float scratch = wear > 0.5f ? (wear - 0.5f) * 2 : 0;
    const float igd = 0.6f * wear, xt = 0.05f;
    auto uni = [&] { return lcg(vRs) * 0.5f + 0.5f; };
    for (int i = 0; i < n; ++i) {
        const float warp = u01(gl.at(2, i));
        // the cut: into the groove
        float x[2] = { L[i], R[i] };
        if (shellac) x[0] = x[1] = (x[0] + x[1]) * 0.5f;
        else {
            const float m = (x[0] + x[1]) * 0.5f, s = vMono2.run(vMono.run((x[0] - x[1]) * 0.5f, 0), 0) * (1 - 2 * xt);
            x[0] = m + s; x[1] = m - s;
        }
        for (int ch = 0; ch < 2; ++ch) {
            float y = vLp2.run(vLp.run(vHp.run(x[ch], ch), ch), ch);
            const float h = vHi.run(y, ch);
            y += igd * (softSat(h * 3) / 3 - h);
            ring[ch][vW] = toRing(y);
        }
        // the platter
        if (stop) { vStopping = true; vSpeed = std::max(0.f, vSpeed - dn); }
        else if (vSpeed < 1) { if (vSpeed <= 0) vRead = double(vW) - 0.003 * sr; vSpeed = std::min(1.f, vSpeed + up); }
        const double rot0 = vRot;
        vRot += rps * vSpeed / sr;
        if (vRot >= 1) vRot -= 1;
        if (--vDriftT <= 0) { vDriftT = sr * 0.5; vDriftTo = lcg(vRs); }
        vDrift += (vDriftTo - vDrift) * 1e-5;
        const double th = 2 * PI * vRot, A = warp * 0.008 / (2 * PI * rps);
        const double base = 0.003 * sr + sr * (A * (1.25 + s88m::sin(th) + 0.25 * s88m::sin(2 * th + 0.7)) + 0.0002 * (1 + vDrift));
        const double live = double(vW) - base;
        float y[2];
        if (vStopping || vSpeed < 1) {
            vRead += vSpeed;
            const double lag = double(vW) - vRead;
            if (!stop && vSpeed >= 1 && lag <= base + 1) vStopping = false; // (caught up)
            { const RingAt ra(ring[0].size(), vRead); for (int ch = 0; ch < 2; ++ch) y[ch] = ra.cubic(ring[ch]) * vSpeed; }
            if (!stop && vSpeed >= 1) { // up to speed: fade from where it is to the track now (40 ms), then follow it
                const double f = std::min(1.0, (lag - base) / (0.04 * sr));
                vRead = vRead + (live - vRead) * std::min(1.0, 1 / (0.04 * sr) / std::max(1e-6, f));
                if (f <= 0.001) { vStopping = false; vRead = live; }
            }
        } else {
            vRead = live;
            { const RingAt ra(ring[0].size(), live); for (int ch = 0; ch < 2; ++ch) y[ch] = ra.cubic(ring[ch]); }
        }
        // the surface, turning with the platter
        const float sp = vSpeed;
        if (sp > 0) {
            if (uni() < clickRate * sp) {
                const float lv = s88m::pow(10.f, (-44 + 24 * wear + 10 * lcg(vRs)) / 20) * surf, pan = uni(), s = lcg(vRs) < 0 ? -1.f : 1.f;
                vClick[0] = s * lv * (shellac ? 0.7f : std::sqrt(1 - pan)); vClick[1] = s * lv * (shellac ? 0.7f : std::sqrt(pan));
            }
            if (uni() < popRate * sp) {
                const float lv = s88m::pow(10.f, (-36 + 18 * wear + 6 * lcg(vRs)) / 20) * surf, s = lcg(vRs) < 0 ? -1.f : 1.f;
                vPop[0] = vPop[1] = s * lv;
            }
            if (scratch > 0 && rot0 < 0.37 && vRot >= 0.37) { const float lv = s88m::pow(10.f, (-40 + 14 * scratch) / 20) * surf; vPop[0] += lv; vPop[1] += lv; }
            vRumble += (lcg(vRs) - vRumble) * rumbleK;
            const float rb = vRumble * rumbleLv * sp;
            const int chans = shellac ? 1 : 2; // (shellac: one groove, the same surface on both sides)
            for (int ch = 0; ch < chans; ++ch) {
                const float nz = lcg(vRs);
                vHiss[ch] += (nz - vHiss[ch]) * 0.35f;
                const float srf = (nz - vHiss[ch]) * hissLv * sp + vClick[ch] + vPopLp.run(vPop[ch], ch) * 3;
                y[ch] += srf;
                if (shellac) y[1] += srf;
                vClick[ch] *= clickDecay; vPop[ch] *= popDecay;
            }
            if (shellac) { y[0] += rb; y[1] += rb; } else { y[0] += rb; y[1] -= 0.6f * rb; }
        }
        if (++vW == N) vW = 0;
        wet += (wt - wet) * wk;
        L[i] += (y[0] - L[i]) * wet;
        R[i] += (y[1] - R[i]) * wet;
    }
}

} // namespace s88
