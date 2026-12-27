// The engine's filter library (FilterLib.h; spec section 50): each type's control values, its per-sample coefficients
// and its per-sample work.
#include "FilterLib.h"
#include "Maths.h"

namespace s88 {
namespace isd {

using namespace fl;

namespace {
constexpr double PI_D = 3.14159265358979323846;
// POLE MIX's responses from the ladder's taps (u, y1..y4) and how much of the low-pass's level the resonance takes
// (the bass the feedback costs, given back as LOW 24 does), in SHAPE's order
constexpr float MIX[11][6] = {
    { 0, 0, 0, 0, 1, 1 },     // LP 24
    { 0, 0, 0, 1, 0, 1 },     // LP 18
    { 0, 0, 1, 0, 0, 1 },     // LP 12
    { 0, 1, 0, 0, 0, 1 },     // LP 6
    { 0, 2, -2, 0, 0, .5f },  // BP 12 (one pole up, one down)
    { 0, 0, 4, -8, 4, .5f },  // BP 24
    { 1, -2, 2, 0, 0, .5f },  // NOTCH: (s^2 + 1) / (s + 1)^2
    { 1, -1, 0, 0, 0, 0 },    // HP 6
    { 1, -2, 1, 0, 0, 0 },    // HP 12
    { 1, -3, 3, -1, 0, 0 },   // HP 18
    { 1, -4, 6, -4, 1, 0 },   // HP 24
};
constexpr int MIX_HP24 = 10, MIX_BP24 = 5;
// the vowels' formants (Hz): A E I O U, a tenor's
constexpr float VOW[5][3] = { { 650, 1080, 2650 }, { 400, 1700, 2600 }, { 290, 1870, 2800 }, { 400, 800, 2600 }, { 350, 600, 2700 } };
// RESONATOR's partials: harmonic, odd, a bar, a bell, a membrane (SHAPE glides between them)
constexpr float RATIOS[5][4] = { { 1, 2, 3, 4 }, { 1, 3, 5, 7 }, { 1, 2.756f, 5.404f, 8.933f }, { 1, 1.19f, 1.56f, 2.51f }, { 1, 1.594f, 2.136f, 2.296f } };
// the coupled diode ladder (unit couplings: s^4 + 7 s^3 + 15 s^2 + 10 s + 1) peaks at 1.195 of its integrators' rate,
// where it sings at a loop gain of 18.4
constexpr float DIODE_W = 1.195f, DIODE_K = 18.4f;
// STEEP (section 71): the analog prototypes, each section (its pole's frequency over the cutoff, its Q[, its zero's
// frequency over the cutoff]), the strongest section first. BUTTER: the Q's of 2, 4, 6 and 8 poles. RIPPLE: a 6-pole
// type I equiripple at 0.1, 0.5, 1, 2 and 3 dB of ripple, its gain (the peaks at 0 dB). ELLIPTIC: a 6-pole elliptic,
// 0.5 dB of ripple, its stop band from 1.11 to 2 times the cutoff (38, 51, 61, 72, 84 dB down), by the descending-modulus (theta function) method
constexpr float BUTTER_Q[4][4] = { { 0.7071068f }, { 1.306563f, 0.5411961f }, { 1.931852f, 0.7071068f, 0.5176381f }, { 2.562915f, 0.8999762f, 0.6013449f, 0.5097956f } };
constexpr float RIPPLE_T[5][7] = { // wp1, Q1, wp2, Q2, wp3, Q3, gain
    { 1.062726f, 4.632901f, 0.8344903f, 1.331571f, 0.5131875f, 0.59946f, 0.9885531f },
    { 1.011446f, 6.512846f, 0.7681212f, 1.810377f, 0.396229f, 0.683639f, 0.9440609f },
    { 0.9953554f, 8.003691f, 0.7468063f, 2.198018f, 0.3531386f, 0.7608689f, 0.8912509f },
    { 0.9828283f, 10.46158f, 0.7300266f, 2.844262f, 0.3161109f, 0.9015954f, 0.7943282f },
    { 0.9771541f, 12.7801f, 0.7223694f, 3.458134f, 0.2980013f, 1.04434f, 0.7079458f } };
constexpr float ELLIP_T[5][9] = { // wp1, Q1, wz1, wp2, Q2, wz2, wp3, Q3, wz3
    { 1.006764f, 16.59162f, 1.127152f, 0.8993947f, 3.035157f, 1.331429f, 0.5763998f, 0.7362343f, 3.049633f },
    { 1.00851f, 11.33471f, 1.27591f, 0.8561119f, 2.450458f, 1.581139f, 0.5043076f, 0.7129317f, 3.871919f },
    { 1.009514f, 9.31139f, 1.464303f, 0.8285607f, 2.198085f, 1.870361f, 0.4662804f, 0.7019998f, 4.752908f },
    { 1.010173f, 8.226331f, 1.713613f, 0.809179f, 2.053989f, 2.236068f, 0.4421043f, 0.6954354f, 5.822062f },
    { 1.010632f, 7.559595f, 2.061105f, 0.7950162f, 1.961781f, 2.732051f, 0.4255387f, 0.6910852f, 7.235803f } };
inline bool isComb(int m) { return m == FILTER_COMBP || m == FILTER_COMBN || m == FILTER_FLANGE; }
// the light (0..1) a cutoff gives the LPG's vactrol: CUTOFF's own scale (20 Hz .. 20 * 2^9.8)
inline float lightOf(double fc) { return float(std::clamp(s88m::log2(std::max(fc, 20.0) / 20) / 9.8, 0.0, 1.0)); }
// how far CUTOFF moves the formants: 1 at a cutoff of 89 (of 127), an octave and a half either way at the ends
inline double formantShift(double fc) { return s88m::exp2((lightOf(fc) - 0.7) * 2); }
} // namespace

void XFilter::targets(int m, double fc, double r, double s, float* t) const {
    const double rate = sr, top = 0.45 * rate;
    fc = std::clamp(fc, 1.0, top);
    for (int i = 0; i < NC; ++i) t[i] = 0;
    t[0] = float(s88m::tan(PI_D * fc / rate));
    t[1] = float(std::clamp(r, 0.0, 1.0));
    t[2] = float(std::clamp(s, 0.0, 1.0));
    s = t[2];
    auto tanOf = [&](double hz) { return float(s88m::tan(PI_D * std::clamp(hz, 1.0, top) / rate)); };
    switch (m) {
    case FILTER_LADDER: t[3] = t[0]; break;
    case FILTER_FOLD: t[3] = float(s88m::tan(PI_D * fc / (2 * rate))); break; // (twice the rate: the folds make harmonics)
    case FILTER_DIODE: t[3] = t[0] * float(0.6 * s); break; // the loop's high-pass, up to 0.6 of the cutoff
    case FILTER_RING: t[3] = float(fc * s88m::exp2((s - 0.5) * 6) / rate); break; // the carrier, 1/8 .. 8 times the cutoff
    case FILTER_DUAL12: t[3] = tanOf(20 * s88m::exp2(s * 9)); break; // the high-pass, 20 Hz .. 10 kHz
    case FILTER_LPG:
        t[3] = lightOf(fc);
        t[4] = float(1 - s88m::exp(-1 / (0.004 * rate)));  // the vactrol lights in 4 ms
        t[5] = float(1 - s88m::exp(-1 / (0.05 * rate)));   // and dims in 50 ms when bright
        t[6] = float(1 - s88m::exp(-1 / (0.7 * rate)));    // .. 700 ms when nearly dark
        break;
    case FILTER_VOWEL: case FILTER_THROAT: {
        const double sh = formantShift(fc), p = s * 4;
        const int i = std::min(3, int(p));
        const double f = p - i;
        // VOWEL: A E I O U; THROAT the other way through them, dark to bright (U O I E A), and a fourth formant
        static const int THR[5] = { 4, 3, 2, 1, 0 };
        const int a = m == FILTER_VOWEL ? i : THR[i], b = m == FILTER_VOWEL ? i + 1 : THR[i + 1];
        for (int k = 0; k < 3; ++k) t[3 + k] = tanOf(sh * (VOW[a][k] + (VOW[b][k] - VOW[a][k]) * f));
        if (m == FILTER_THROAT) t[6] = tanOf(sh * 3300);
        break;
    }
    case FILTER_COMBP: case FILTER_FLANGE: t[3] = float(std::clamp(rate / fc, 1.0, double(lineSize - 3))); break;
    case FILTER_COMBN: t[3] = float(std::clamp(rate / (2 * fc), 1.0, double(lineSize - 3))); break; // (the odd harmonics of half: its pitch the cutoff's)
    case FILTER_RESON: {
        const double p = s * 4;
        const int i = std::min(3, int(p));
        const double f = p - i;
        for (int k = 0; k < 4; ++k) {
            const double hz = fc * (RATIOS[i][k] + (RATIOS[i + 1][k] - RATIOS[i][k]) * f);
            t[3 + k] = hz < top ? tanOf(hz) : 0.f;
        }
        break;
    }
    case FILTER_CHAOS: t[3] = tanOf(fc * s88m::exp2((s - 0.5) * 4)); break; // the second filter, 1/4 .. 4 times the cutoff
    case FILTER_CHIP12: { // the 11-bit register: 30 Hz + 5.86 Hz a step (the cutoff stepped), the 4-bit resonance
        const double reg = std::clamp(std::round((fc - 30) / 5.86), 0.0, 2047.0);
        t[0] = float(s88m::tan(PI_D * std::min(30 + reg * 5.86, top) / rate));
        t[1] = float(std::round(std::clamp(r, 0.0, 1.0) * 15) / 15);
        break;
    }
    case FILTER_LED12: t[0] = tanOf(3300); t[1] = 0; t[3] = tanOf(4400); break; // (fixed: the LED's, and the RC's)
    case FILTER_RIPPLE: case FILTER_ELLIPTIC: t[3] = float(PI_D * fc / rate); break; // (each section's own warp: tanp of this times its ratio)
    default: break;
    }
}

void XFilter::set(int m, double fc, double r, double s, double rate, int ramp) {
    sr = float(rate);
    float t[NC];
    targets(m, fc, r, s, t);
    if (m != type) { type = m; reset(); ramp = 0; ticks = m == FILTER_LPG || m == FILTER_RING || isComb(m); }
    // a change too small to hear (a held note) jumps, and is worked out once; a larger one glides across the block
    bool moved = false, big = false;
    for (int i = 0; i < NC; ++i) {
        const float d = std::fabs(t[i] - c[i]);
        moved |= d > 0;
        big |= d > 1e-4f * std::fabs(t[i]) + 1e-7f;
    }
    if (ramp > 0 && big) {
        for (int i = 0; i < NC; ++i) dc[i] = (t[i] - c[i]) / float(ramp);
        left = ramp;
    } else {
        for (int i = 0; i < NC; ++i) { c[i] = t[i]; dc[i] = 0; }
        left = 0;
        if (moved || ramp == 0) prep();
    }
    if (m == FILTER_SLOPE) { // the shelves' gains above the cutoff, an octave apart, for the block (not glided)
        for (int j = 0; j < 10; ++j) { const float g = std::min(50.f, t[0] * float(1 << j)); aux[j] = g / (1 + g); }
    }
    if (m == FILTER_BUTTER) { // the order: 2, 4, 6 or 8 poles; a section newly in starts from rest
        const int ns = 1 + std::min(3, int(t[2] * 4));
        const int was = int(aux[0]);
        if (ns > was) for (auto& ch : st) for (int i = 2 * was; i < 2 * ns; ++i) ch[i] = 0;
        aux[0] = float(ns);
        prep();
    }
    if (m == FILTER_RIPPLE || m == FILTER_ELLIPTIC) { // the prototype by SHAPE, between the table's rows
        const float p = t[2] * 4;
        const int i = std::min(3, int(p));
        const float f = p - float(i);
        if (m == FILTER_RIPPLE) for (int k = 0; k < 7; ++k) aux[k] = RIPPLE_T[i][k] + (RIPPLE_T[i + 1][k] - RIPPLE_T[i][k]) * f;
        else { for (int k = 0; k < 9; ++k) aux[k] = ELLIP_T[i][k] + (ELLIP_T[i + 1][k] - ELLIP_T[i][k]) * f; aux[9] = 0.9440609f; }
        prep();
    }
    if (m == FILTER_RESON) {
        static const float AMP[4] = { 1, 0.7f, 0.5f, 0.4f };
        for (int k = 0; k < 4; ++k) aux[k] = t[3 + k] > 0 ? AMP[k] : 0.f;
    }
}

void XFilter::reset() {
    std::memset(st, 0, sizeof st);
    std::memset(q, 0, sizeof q);
    ph = 0;
    light = 0;
    if (lineUsed) lend(line,lineSize);
    w = 0;
}

void XFilter::flush() {
    for (auto& ch : st) for (float& v : ch) if (std::fabs(v) < 1e-15f) v = 0;
    if (light < 1e-15f) light = 0;
}

void XFilter::split() {
    for (int i = 0; i < 16; ++i) st[1][i] = st[0][i];
    if (lineUsed) std::memcpy(line + lineSize, line, sizeof(float) * lineSize);
}

// the coefficients both channels share, from the control values: once a sample while they glide, else once a block
void XFilter::prep() {
    prepB();
    const float g = c[0], r = c[1], s = c[2];
    switch (type) {
    case FILTER_LOW6: case FILTER_TILT: {
        q[0] = g / (1 + g);
        if (type == FILTER_TILT) { q[1] = pow2f((s - 0.5f) * 2); q[2] = 1 / q[1]; } // (6 dB either way, 12 between the ends)
        break;
    }
    case FILTER_HIGH24: case FILTER_BAND24: case FILTER_POLEMIX: case FILTER_OTA: case FILTER_CRUSH: case FILTER_RING: {
        const float G = g / (1 + g), G2 = G * G, K = 4.3f * r;
        q[0] = G; q[1] = G2; q[2] = G2 * G; q[3] = G2 * G2; q[4] = K; q[5] = 1 / (1 + K * q[3]);
        // the taps' mix and the bass given back
        float mx[6];
        if (type == FILTER_POLEMIX) {
            const float p = s * 10;
            const int i = std::min(9, int(p));
            const float f = p - float(i);
            for (int k = 0; k < 6; ++k) mx[k] = MIX[i][k] + (MIX[i + 1][k] - MIX[i][k]) * f;
        } else {
            const int row = type == FILTER_HIGH24 ? MIX_HP24 : type == FILTER_BAND24 ? MIX_BP24 : 0;
            for (int k = 0; k < 6; ++k) mx[k] = MIX[row][k];
        }
        for (int k = 0; k < 5; ++k) q[6 + k] = mx[k];
        q[11] = 1 + K * 0.3f * (type == FILTER_OTA ? 1 - s : mx[5]);
        q[12] = type == FILTER_OTA ? 1 + K * s : 1;                              // OTA 24: the input fed into the loop
        if (type == FILTER_CRUSH) q[13] = pow2f(12 - 10 * s);                    // 4096 .. 4 steps
        break;
    }
    case FILTER_LADDER: case FILTER_FOLD: {
        const float G = c[3] / (1 + c[3]), G2 = G * G, K = 4.3f * r;
        q[0] = G; q[1] = G2; q[2] = G2 * G; q[3] = G2 * G2; q[4] = K; q[5] = 1 / (1 + K * q[3]);
        q[6] = 4 - 3 * s;          // LADDER 24: the tap, 24 dB down to 6
        q[7] = 1 + 6 * s;          // FOLD 24: the fold's gain
        q[11] = 1 + K * 0.3f;
        break;
    }
    case FILTER_DIODE: {
        // (I - g M) y = s + g e1 u, M tridiagonal: the elimination's factors and the answer for u = 1
        const float gd = g / DIODE_W, d = 1 + 2 * gd, o = -gd;
        const float im1 = 1 / d, cp1 = o * im1;
        const float im2 = 1 / (d - o * cp1), cp2 = o * im2;
        const float im3 = 1 / (d - o * cp2), cp3 = o * im3;
        const float im4 = 1 / (1 + gd - o * cp3);
        q[0] = im1; q[1] = im2; q[2] = im3; q[3] = im4; q[4] = cp1; q[5] = cp2; q[6] = cp3; q[7] = o;
        const float r1 = gd * im1, r2 = -o * r1 * im2, r3 = -o * r2 * im3, r4 = -o * r3 * im4;
        q[11] = r4; q[10] = r3 - cp3 * q[11]; q[9] = r2 - cp2 * q[10]; q[8] = r1 - cp1 * q[9];
        const float Gh = c[3] / (1 + c[3]), Kh = DIODE_K * 1.04f * r * (1 - Gh);
        q[12] = Gh; q[13] = Kh; q[14] = 1 + Kh * 0.35f;
        break;
    }
    case FILTER_PEAK: {
        const float Q = 0.5f + 12 * r * r, A = pow2f((s - 0.5f) * 2.99f), k = 1 / (Q * A); // (+-18 dB)
        q[0] = 1 / (1 + g * (g + k)); q[1] = g * q[0]; q[2] = g * q[1]; q[3] = k * (A * A - 1);
        break;
    }
    case FILTER_SVFMORPH: case FILTER_SVF24: case FILTER_MULTI12: case FILTER_FMCUT: {
        const float k = type == FILTER_SVFMORPH ? 2 - 1.9f * r : type == FILTER_SVF24 ? 1.848f : type == FILTER_MULTI12 ? 2 - 2.05f * r : 2 - 1.95f * r;
        q[0] = 1 / (1 + g * (g + k)); q[1] = g * q[0]; q[2] = g * q[1]; q[3] = k;
        if (type == FILTER_SVFMORPH) { q[4] = 1 - s; q[5] = s; q[6] = 1 / std::max(1 - s, s); }
        else { q[4] = std::max(0.f, 1 - 2 * s); q[5] = 1 - std::fabs(2 * s - 1); q[6] = std::max(0.f, 2 * s - 1); }
        if (type == FILTER_SVF24) {
            const float k2 = 0.765f - 0.745f * r;
            q[7] = 1 / (1 + g * (g + k2)); q[8] = g * q[7]; q[9] = g * q[8]; q[10] = k2;
        }
        if (type == FILTER_FMCUT) q[7] = 4 * s; // octaves of cutoff per unit of input
        break;
    }
    case FILTER_CHIP12: {
        const float Q = 0.7071f * pow2f(r * 1.875f), k = 1 / Q; // (0.71 .. 2.6: the chip's resonance is never wild)
        q[0] = 1 / (1 + g * (g + k)); q[1] = g * q[0]; q[2] = g * q[1]; q[3] = k;
        // the mixer: LOW, LOW+BAND, BAND, BAND+HIGH, HIGH, HIGH+LOW (a notch), all three, by SHAPE
        static const float MODE[7][3] = { { 1, 0, 0 }, { 1, 1, 0 }, { 0, 1, 0 }, { 0, 1, 1 }, { 0, 0, 1 }, { 1, 0, 1 }, { 1, 1, 1 } };
        const int md = std::min(6, int(s * 7));
        q[4] = MODE[md][0]; q[5] = MODE[md][1]; q[6] = MODE[md][2];
        q[7] = 1 / (1 + 0.6f * r); // (the quirk: the resonance up, the passband down)
        break;
    }
    case FILTER_LED12: {
        const float gr = c[3];
        q[0] = gr / (1 + gr); // the RC one-pole
        const float k = 1.41421356f; // (Butterworth)
        q[1] = 1 / (1 + g * (g + k)); q[2] = g * q[1]; q[3] = g * q[2]; q[4] = k;
        q[5] = s >= 0.5f ? 1.f : 0.f; // the LED
        break;
    }
    case FILTER_BUTTER: { // every section at the cutoff; RESONANCE lifts the strongest one's Q
        const int ns = std::max(1, int(aux[0]));
        for (int i = 0; i < ns; ++i) {
            const float Q = BUTTER_Q[ns - 1][i] * (i == 0 ? 1 + 15 * r * r : 1.f), k = 1 / Q, a1 = 1 / (1 + g * (g + k));
            q[3 * i] = a1; q[3 * i + 1] = g * a1; q[3 * i + 2] = g * g * a1;
        }
        break;
    }
    case FILTER_RIPPLE: {
        for (int i = 0; i < 3; ++i) {
            const float gi = tanp(c[3] * aux[2 * i]), Q = aux[2 * i + 1] * (i == 0 ? 1 + 4 * r * r : 1.f), k = 1 / Q, a1 = 1 / (1 + gi * (gi + k));
            q[3 * i] = a1; q[3 * i + 1] = gi * a1; q[3 * i + 2] = gi * gi * a1;
        }
        break;
    }
    case FILTER_ELLIPTIC: { // each section: its SVF at the pole, the notch (g_p / g_z)^2 HP + LP
        for (int i = 0; i < 3; ++i) {
            const float gp = tanp(c[3] * aux[3 * i]), gz = tanp(c[3] * aux[3 * i + 2]), Q = aux[3 * i + 1] * (i == 0 ? 1 + 2 * r * r : 1.f), k = 1 / Q;
            const float a1 = 1 / (1 + gp * (gp + k));
            q[5 * i] = a1; q[5 * i + 1] = gp * a1; q[5 * i + 2] = gp * gp * a1; q[5 * i + 3] = k; q[5 * i + 4] = (gp / gz) * (gp / gz);
        }
        break;
    }
    case FILTER_SCREAM: q[0] = g / (1 + g); q[1] = 0.05f + 2.05f * r; q[2] = 1 + 5 * s; break;
    case FILTER_CLIP12: case FILTER_DUAL12: {
        const float G = g / (1 + g), k = 2.02f * r;
        q[0] = G; q[1] = k * (1 - G); q[2] = 1 / (1 - k * G * (1 - G));
        q[3] = type == FILTER_CLIP12 ? 1 + 3 * s : 1.5f; // the clipper's drive
        if (type == FILTER_DUAL12) {
            const float gh = c[3], kh = 2 - 1.3f * r;
            q[4] = 1 / (1 + gh * (gh + kh)); q[5] = gh * q[4]; q[6] = gh * q[5]; q[7] = kh;
        }
        break;
    }
    default: break;
    }
}

// what moves every sample whatever the controls do: the combs' write position, RING 24's carrier, the LPG's vactrol
void XFilter::tickState() {
    const float r = c[1], s = c[2];
    switch (type) {
    case FILTER_COMBP: case FILTER_COMBN: case FILTER_FLANGE: w = (w + 1) & (lineSize - 1); break;
    case FILTER_RING: ph += double(c[3]); if (ph >= 1) ph -= std::floor(ph); q[13] = sin2pi(ph + 0.25); break;
    case FILTER_LPG: {
        const float T = c[3];
        if (T > light) light += (T - light) * c[4];
        else { const float d = (1 - light) * (1 - light); light += (T - light) * (c[5] + (c[6] - c[5]) * d); }
        const float lf = light + (1 - light) * std::max(0.f, 2 * s - 1);
        const float gg = tanp(3.14159265f * 20 * pow2f(lf * 9.8f) / sr), k = 2 - 1.4f * r;
        q[0] = 1 / (1 + gg * (gg + k)); q[1] = gg * q[0]; q[2] = gg * q[1];
        q[3] = 1 + (light * std::sqrt(light) - 1) * std::min(1.f, 2 * s);
        break;
    }
    default: break;
    }
}

// (prep's other half)
void XFilter::prepB() {
    const float g = c[0], r = c[1], s = c[2];
    switch (type) {
    case FILTER_PHASER: {
        q[0] = g / (1 + g);
        q[1] = float(2 + 2 * int(s * 5 + 0.5f));
        q[2] = 0.9f * r;
        break;
    }
    case FILTER_SLOPE: {
        q[0] = g / (1 + g);
        const float sl = s * 4;
        const int n = std::min(4, int(sl));
        q[1] = float(n);
        q[2] = pow2f(-(sl - float(n)));
        break;
    }
    case FILTER_VOWEL: case FILTER_THROAT: {
        const int nf = type == FILTER_VOWEL ? 3 : 4;
        float k, mm = 0;
        if (type == FILTER_VOWEL) k = 1 / (4 + 16 * r);
        else { const float A = pow2f((6 + 18 * r) / 40 * 3.3219f), Q = 3 + 9 * r; k = 1 / (Q * A); mm = k * (A * A - 1); }
        for (int i = 0; i < nf; ++i) { const float gi = c[3 + i]; const float a1 = 1 / (1 + gi * (gi + k)); q[3 * i] = a1; q[3 * i + 1] = gi * a1; q[3 * i + 2] = gi * gi * a1; }
        q[12] = k; q[13] = mm;
        break;
    }
    case FILTER_COMBP: case FILTER_COMBN: case FILTER_FLANGE: {
        if (type == FILTER_FLANGE) { const float mx = 2 * s - 1; q[0] = mx; q[1] = (mx < 0 ? -0.9f : 0.9f) * r; q[2] = 1 / (1 + std::fabs(mx)); }
        else { const float fb = (type == FILTER_COMBN ? -0.985f : 0.985f) * r; q[0] = fb; q[1] = 1 - 0.92f * s; q[2] = std::sqrt(1 - fb * fb * 0.9f); }
        break;
    }
    case FILTER_RESON: {
        const float k = 1 / (5 + 400 * r * r);
        for (int i = 0; i < 4; ++i) { const float gi = c[3 + i]; const float a1 = 1 / (1 + gi * (gi + k)); q[3 * i] = a1; q[3 * i + 1] = gi * a1; q[3 * i + 2] = gi * gi * a1; }
        q[12] = 3 * std::sqrt(k);
        break;
    }
    case FILTER_CHAOS: {
        q[0] = 2 - 2.05f * r; // both filters' damping: past 0 they sing, the clipped states hold them
        q[1] = 0.5f + 2 * r;  // octaves each moves the other by
        break;
    }
    default: break;
    }
}

float XFilter::run(int ch, float x) {
    float* z = st[ch];
    switch (type) {
    case FILTER_LOW6: return lp1(z[0], x, q[0]);
    case FILTER_TILT: { const float lp = lp1(z[0], x, q[0]); return q[2] * lp + q[1] * (x - lp); }
    case FILTER_HIGH24: case FILTER_BAND24: case FILTER_POLEMIX: case FILTER_OTA: case FILTER_CRUSH: case FILTER_RING: {
        const float G = q[0], K = q[4];
        const float Sg = (q[2] * z[0] + q[1] * z[1] + G * z[2] + z[3]) * (1 - G);
        const float xin = x * q[12];
        float u = (xin - K * Sg) * q[5];
        if (type == FILTER_RING) u = xin - K * q[13] * (q[3] * u + Sg); // (the carrier turns the loop's sign: the estimate is the plain loop's)
        u = sat(u);
        float y[5];
        y[0] = u;
        for (int k = 0; k < 4; ++k) y[k + 1] = lp1(z[k], y[k], G);
        if (type == FILTER_CRUSH) { const float Q = q[13]; for (int k = 0; k < 4; ++k) z[k] = std::floor(z[k] * Q + 0.5f) / Q; }
        if (type == FILTER_OTA || type == FILTER_CRUSH || type == FILTER_RING) return y[4] * q[11];
        return (q[6] * y[0] + q[7] * y[1] + q[8] * y[2] + q[9] * y[3] + q[10] * y[4]) * q[11];
    }
    case FILTER_LADDER: case FILTER_FOLD: {
        // FOLD 24 at twice the rate: the half-way sample, then this one; the two outputs averaged
        const int nh = type == FILTER_FOLD ? 2 : 1;
        const float G = q[0], K = q[4], xs[2] = { nh == 2 ? 0.5f * (z[4] + x) : x, x };
        z[4] = x;
        float out = 0;
        for (int h = 0; h < nh; ++h) {
            const float Sg = (q[2] * z[0] + q[1] * z[1] + G * z[2] + z[3]) * (1 - G);
            float u = (xs[h] - K * Sg) * q[5];
            if (type == FILTER_FOLD) {
                u = sat(xs[h] - K * fold(q[7] * (q[3] * u + Sg)));
                float v = u;
                for (int k = 0; k < 4; ++k) v = lp1(z[k], v, G);
                out += v;
            } else {
                u = sat(u);
                // each stage's pair saturates: dy = g (tanh(in) - tanh(y)), the state standing for y
                float y[5];
                y[0] = u;
                for (int k = 0; k < 4; ++k) {
                    const float vv = (csat(y[k]) - csat(z[k])) * G, yy = vv + z[k];
                    z[k] = yy + vv;
                    y[k + 1] = yy;
                }
                const float p = q[6];
                const int i = std::min(3, int(p));
                const float f = p - float(i);
                out += y[i] + (y[i + 1] - y[i]) * f;
            }
        }
        return out * (nh == 2 ? 0.5f : 1.f) * q[11];
    }
    case FILTER_DIODE: {
        const float o = q[7];
        const float r1 = z[0] * q[0], r2 = (z[1] - o * r1) * q[1], r3 = (z[2] - o * r2) * q[2], r4 = (z[3] - o * r3) * q[3];
        const float s4 = r4, s3 = r3 - q[6] * s4, s2 = r2 - q[5] * s3, s1 = r1 - q[4] * s2;
        const float Kh = q[13];
        const float u = sat((x - Kh * (s4 - z[4])) / (1 + Kh * q[11]));
        const float y1 = s1 + u * q[8], y2 = s2 + u * q[9], y3 = s3 + u * q[10], y4 = s4 + u * q[11];
        z[0] = 2 * y1 - z[0]; z[1] = 2 * y2 - z[1]; z[2] = 2 * y3 - z[2]; z[3] = 2 * y4 - z[3];
        lp1(z[4], y4, q[12]);
        return y4 * q[14];
    }
    case FILTER_PEAK: { float lp, bp; svf(z, x, q[0], q[1], q[2], lp, bp); return x + q[3] * bp; }
    case FILTER_SVFMORPH: {
        float lp, bp;
        svf(z, x, q[0], q[1], q[2], lp, bp);
        z[0] = 2.5f * csat(z[0] * 0.4f); // (the band integrator's OTA)
        return (q[4] * lp + q[5] * (x - q[3] * bp - lp)) * q[6];
    }
    case FILTER_SVF24: {
        float lp, bp;
        svf(z, x, q[0], q[1], q[2], lp, bp);
        const float o1 = q[4] * lp + q[5] * q[3] * bp + q[6] * (x - q[3] * bp - lp);
        svf(z + 2, o1, q[7], q[8], q[9], lp, bp);
        z[2] = 3 * csat(z[2] * (1 / 3.f));
        return q[4] * lp + q[5] * 0.765f * bp + q[6] * (o1 - q[10] * bp - lp);
    }
    case FILTER_MULTI12: {
        float lp, bp;
        svf(z, x, q[0], q[1], q[2], lp, bp);
        // the diodes clip harder one way than the other
        for (int k = 0; k < 2; ++k) z[k] = z[k] > 0 ? 1.8f * csat(z[k] * (1 / 1.8f)) : 1.3f * csat(z[k] * (1 / 1.3f));
        return q[4] * lp + q[5] * 2 * bp + q[6] * (x - q[3] * bp - lp);
    }
    case FILTER_FMCUT: {
        const float gi = std::min(10.f, c[0] * pow2f(q[7] * x)), k = q[3], a1 = 1 / (1 + gi * (gi + k));
        float lp, bp;
        svf(z, x, a1, gi * a1, gi * gi * a1, lp, bp);
        z[0] = 3 * csat(z[0] * (1 / 3.f));
        return lp;
    }
    case FILTER_DUAL12: {
        float lp, bp;
        svf(z + 3, x, q[4], q[5], q[6], lp, bp);
        x = x - q[7] * bp - lp;
        z[3] = 3 * csat(z[3] * (1 / 3.f));
    }
    [[fallthrough]];
    case FILTER_CLIP12: {
        const float G = q[0];
        const float y1 = lp1(z[0], x, G);
        const float d = q[3];
        const float u = sat((y1 + q[1] * ((1 - G) * z[1] - z[2])) * q[2] * d) / d;
        const float y = lp1(z[1], u, G);
        lp1(z[2], y, G);
        return y;
    }
    case FILTER_LPG: { float lp, bp; svf(z, x, q[0], q[1], q[2], lp, bp); return lp * q[3]; }
    case FILTER_CHIP12: {
        // the input bent one way (the chip's mixer distorts loud signals), then its state-variable filter, whose band
        // integrator clips harder one way than the other
        const float xin = sat(0.9f * (x + 0.12f * x * x)) * (1 / 0.9f);
        float lp, bp;
        svf(z, xin, q[0], q[1], q[2], lp, bp);
        z[0] = z[0] > 0 ? 1.6f * csat(z[0] * (1 / 1.6f)) : 1.2f * csat(z[0] * (1 / 1.2f));
        const float hp = xin - q[3] * bp - lp;
        return (q[4] * lp + q[5] * bp + q[6] * hp) * q[7];
    }
    case FILTER_LED12: {
        const float y = lp1(z[0], x, q[0]);
        if (q[5] <= 0) return y;
        float lp, bp;
        svf(z + 2, y, q[1], q[2], q[3], lp, bp);
        return lp;
    }
    case FILTER_PHASER: {
        const int n = int(q[1]);
        float v = x + q[2] * sat(z[15]); // (the loop saturates: a cutoff thrown about cannot pump it up)
        for (int i = 0; i < n; ++i) { const float lp = lp1(z[i], v, q[0]); v = 2 * lp - v; }
        z[15] = v;
        return 0.5f * (x + v);
    }
    case FILTER_SLOPE: {
        float v = x;
        const int n = int(q[1]);
        for (int i = 0; i < n; ++i) v = lp1(z[i], v, q[0]);
        if (n < 4)
            for (int j = 0; j < 10 && aux[j] < 0.98f; ++j) { const float lp = lp1(z[4 + j], v, aux[j]); v = lp + q[2] * (v - lp); }
        return v;
    }
    case FILTER_VOWEL: {
        float out = 0, lp, bp;
        static const float A[3] = { 1, 0.6f, 0.4f };
        for (int i = 0; i < 3; ++i) { svf(z + 2 * i, x, q[3 * i], q[3 * i + 1], q[3 * i + 2], lp, bp); out += A[i] * bp; }
        return out * q[12] * (2 + 6 * c[1]); // (narrower bands, more make-up)
    }
    case FILTER_THROAT: {
        float v = x, lp, bp;
        for (int i = 0; i < 4; ++i) { svf(z + 2 * i, v, q[3 * i], q[3 * i + 1], q[3 * i + 2], lp, bp); v += q[13] * bp; }
        return v * 0.5f;
    }
    case FILTER_COMBP: case FILTER_COMBN: case FILTER_FLANGE: {
        if (line == nullptr) return x;
        lineUsed = true;
        float rp = float(w) - c[3];
        if (rp < 0) rp += float(lineSize);
        const int i0 = int(rp), i1 = (i0 + 1) & (lineSize - 1);
        const float f = rp - float(i0);
        float* L = line + ch * lineSize;
        const float d = L[i0] + (L[i1] - L[i0]) * f;
        float v, out;
        if (type == FILTER_FLANGE) {
            v = x + q[1] * d;
            out = (x + q[0] * d) * q[2];
        } else {
            z[0] += (d - z[0]) * q[1]; // the loop's damping
            v = x + q[0] * sat(z[0]);
            out = v * q[2];
        }
        L[w] = std::fabs(v) < 1e-15f ? 0.f : v;
        return out;
    }
    case FILTER_RESON: {
        float out = 0, lp, bp;
        for (int i = 0; i < 4; ++i) {
            if (aux[i] <= 0) continue;
            svf(z + 2 * i, x, q[3 * i], q[3 * i + 1], q[3 * i + 2], lp, bp);
            out += aux[i] * bp;
        }
        return out * q[12];
    }
    case FILTER_CHAOS: {
        const float k = q[0], m = q[1];
        const float gA = std::min(10.f, c[0] * pow2f(m * z[5])), gB = std::min(10.f, c[3] * pow2f(m * z[4]));
        const float aA = 1 / (1 + gA * (gA + k)), aB = 1 / (1 + gB * (gB + k));
        float lpA, bpA, lpB, bpB;
        svf(z, x, aA, gA * aA, gA * gA * aA, lpA, bpA);
        svf(z + 2, lpA, aB, gB * aB, gB * gB * aB, lpB, bpB);
        for (int i = 0; i < 4; ++i) z[i] = 3 * csat(z[i] * (1 / 3.f));
        z[4] = bpA;
        z[5] = bpB;
        return 0.7f * lpA + 0.5f * bpB;
    }
    case FILTER_BUTTER: {
        const int ns = int(aux[0]);
        float lp, bp;
        for (int i = 0; i < ns; ++i) { svf(z + 2 * i, x, q[3 * i], q[3 * i + 1], q[3 * i + 2], lp, bp); x = lp; }
        return x;
    }
    case FILTER_RIPPLE: {
        float lp, bp;
        for (int i = 0; i < 3; ++i) { svf(z + 2 * i, x, q[3 * i], q[3 * i + 1], q[3 * i + 2], lp, bp); x = lp; }
        return x * aux[6];
    }
    case FILTER_ELLIPTIC: {
        float lp, bp;
        for (int i = 0; i < 3; ++i) {
            const float* k = q + 5 * i;
            svf(z + 2 * i, x, k[0], k[1], k[2], lp, bp);
            x = k[4] * (x - k[3] * bp - lp) + lp;
        }
        return x * aux[9];
    }
    case FILTER_SCREAM: {
        // two one-poles, the second's input the first's plus the output's high-pass (its one-pole z[2]) x K; the loop's
        // linear part solved, the feedback then limited by the diodes (SHAPE drives them)
        const float G = q[0], K = q[1], d = q[2], H = 1 - G;
        const float A = lp1(z[0], x, G);
        const float y = (K * G * A - K * G * H * z[2] + K * H * z[1]) / (1 - K * G * H);
        const float fb = sat(d * H * (y - z[2])) / d;
        const float y2 = lp1(z[1], A + fb, G);
        lp1(z[2], K * y2, G);
        return y2;
    }
    default: return x;
    }
}

} // namespace isd
} // namespace s88
