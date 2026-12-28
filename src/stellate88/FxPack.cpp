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
// back is never heard. A 34 ms window from 3 ms: about 20 ms late on average, including both heads. The track goes in as one.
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

// Tune with a played note instead of a measured period.
void Harmonizer::snapNote(const float* p, const float* inL, const float* inR, float* outL, float* outR, int n, const FxCtx& c) {

    const int note = c.note >= 0 ? c.note : lastNote;
    lastNote = note;
    const int to = note < 0 ? note : note + snap(note, c.keyPc, c.scale);
    const double want = note < 0 ? 0.0 :
        (tunedNote(c,to) - tunedNote(c,note)) * u01(p[3]) + p[0];
    if (!primed) { semis[0] = want; primed = true; }
    const double W = H_WIN * sr, D0 = H_MIN * sr, gk = 1 - s88m::exp(-1 / ((1 + 1.99 * p[2]) * 0.001 * sr));
    for (int i = 0; i < n; ++i) {
        line.push((inL[i] + inR[i]) * 0.5f);
        outL[i] = outR[i] = slide(0, want, gk, W, D0);
    }
}

// ============================================================================ VOCODER
// Twenty-four bands, 120 Hz .. 10.8 kHz, seven above 3 kHz, each
// two band-passes in cascade on the modulator (its envelope: rectified, a 1.5 ms attack, RELEASE 8 .. 250 ms) and the
// same on the carrier (the track, as one), the carrier's bands times the modulator's envelopes. FORMANT moves the
// carrier's bank an octave either way (50: none). SIBILANCE lets the modulator's own highs (above 3.4 kHz) through, so
// the esses are heard; UNVOICED adds noise to the carrier when the modulator is mostly highs (an S, an F, a hat), as
// the period's had a voiced / unvoiced switch.
namespace {
constexpr float VOC_G = 42.f;  // (the bank's gain: a modulator and a carrier at -18 dBFS come out near it)
constexpr double VOC_Q = 3.6;  // each of the two in cascade
struct VocBank { Bqf a[Vocoder::BANDS][2], s[Vocoder::BANDS][2]; };
}

void Vocoder::prepare(double rate) {
    sr = rate;
    for (int k = 0; k < BANDS; ++k)
        for (int j = 0; j < 2; ++j) bqBand(ana[k][j], bandHz(k), VOC_Q, sr);
    sib.highpass(3400, 0.7, sr);
    hiDet.highpass(2700, 0.7, sr);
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
    // At the top of Air, ease back the carrier fundamentals. Leave
    // the consonant onsets alone, even on a crowded chord.
    const float clear = speech == 6 ? clampf((sibA - .6f) * 2.5f, 0, 1) : 0;
    tune(clampf((p[3] - 50) / 50, -1, 1));
    const float attack = coefMs(1, sr), fall = coefMs(9, sr);
    for (int i = 0; i < n; ++i) {
        const float car = (inL[i] + inR[i]) * 0.5f;
        const float mod = c.side ? c.side[i] : car;
        // voiced or not: the modulator's highs against its lows
        const float hi = std::fabs(float(hiDet.run(mod, 0)));
        const float lo = std::fabs(float(loDet.run(mod, 0)));
        eHi += (hi - eHi) * (hi > eHi ? attack : fall);
        eLo += (lo - eLo) * (lo > eLo ? attack : fall);
        const float ut = clampf((eHi / (eLo + 1e-5f) - .22f) * 1.6f, 0, 1);
        unv += (ut - unv) * (ut > unv ? attack : fall);
        // Plosives need the onset of the noise itself. Multiplying the
        // carrier noise by its level again loses quiet consonants.
        const float air = speech == 9 ? 1 : unv * unvA;
        const float carIn = car * (1 - air) + .17f * air * lcg(rs);
        float y = 0;
        for (int k = 0; k < BANDS; ++k) {
            const float a = float(ana[k][1].run(ana[k][0].run(mod, 0), 0));
            const float e = std::fabs(a);
            env[k] += (e - env[k]) * (e > env[k] ? atk : rel);
        }
        for (int k = 0; k < BANDS; ++k) {
            float e = env[k];
            // Trade adjacent groups of formants. Keep bass energy out
            // of the sibilants and leave the consonant bands in place.
            if (speech == 7 && k < 16)
                e += colour * (env[k ^ 4] - e);
            if (speech == 8 && k >= 3 && k < 17)
                e += colour * (.5f * (env[k-3] + env[k+3]) - e);
            if (k < 7) e *= .72f;
            if (k < 6) e *= 1 - clear * (k < 5 ? .48f : .24f);
            if (k >= 12 && k <= 17) e *= 1.35f;
            y += float(syn[k][1].run(syn[k][0].run(carIn, 0), 0)) * e;
        }
        y = y * VOC_G + float(sib.run(mod, 0)) * sibA * (.75f + .5f * unv);
        outL[i] = y;
        outR[i] = y;
    }
    for (float& e : env) if (e < 1e-20f) e = 0;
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
    if (mode == 0) {
        int r = 36 + c.keyPc;
        notes[m++] = r;
        notes[m++] = r + 7 + Harmonizer::snap(r + 7, c.keyPc, c.scale);
        notes[m++] = r + 12;
    }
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
        if (want) { hz[k] = std::max(30.,keyHz(c,notes[k])*s88m::exp2(transpose/12)); const double L = sr / hz[k]; if (on[k] <= 0) len[k] = L; }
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
} // namespace s88
