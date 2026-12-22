// The tables of FM6 and FM4 (FmVoice.h): the numbers' ranges, the algorithms, the INIT voices, and the six-operator
// chip's curves. The chip's own steps are kept where they are known (its envelope's rates, its output levels, its
// keyboard scaling, its velocity curve, its LFO's speeds and delay): what it did with integers is done here with the
// same integers, so its envelope reaches its levels at its times, sample rate aside (docs/STELLATE88.md 70.3).
#include "FmVoice.h"
#include "Maths.h"
#include <algorithm>

namespace s88 {
namespace fmv {
namespace {
constexpr uint8_t B(int n) { return uint8_t(1u << (n - 1)); }
struct SinTab { float t[SINN + 1]; SinTab() { for (int i = 0; i <= SINN; ++i) t[i] = float(s88m::sin(2 * 3.14159265358979323846 * i / SINN)); } };
const SinTab TAB;
} // namespace
const float* const SIN = TAB.t;

// ---- ranges
#define S88_OP6 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 3, 3, 7, 3, 7, 99, 1, 31, 99, 14
#define S88_NAME 127, 127, 127, 127, 127, 127, 127, 127, 127, 127
const uint8_t MAX6[LEN6] = { S88_OP6, S88_OP6, S88_OP6, S88_OP6, S88_OP6, S88_OP6,
                             99, 99, 99, 99, 99, 99, 99, 99, // the pitch envelope's rates and levels
                             31, 7, 1, 99, 99, 99, 99, 1, 5, 7, 48, S88_NAME };
#define S88_OP4 31, 31, 31, 15, 15, 99, 3, 7, 1, 7, 99, 63, 6
#define S88_X4 1, 7, 15, 7, 3
const uint8_t MAX4[LEN4] = { S88_OP4, S88_OP4, S88_OP4, S88_OP4,
                             7, 7, 99, 99, 99, 99, 1, 3, 7, 3, 48, 1, 12, 1, 99, 99, 1, 1, 1, 99, 99, 99, 99, 99, 99, S88_NAME,
                             99, 99, 99, 99, 99, 99, // its pitch envelope (kept, not played: 70.4)
                             S88_X4, S88_X4, S88_X4, S88_X4, 7, 99, 99 };
#undef S88_OP6
#undef S88_OP4
#undef S88_X4

// ---- the algorithms: mods (operator 1 first), carriers, feedback from and to
const Alg ALGS6[32] = {
    { { B(2), 0, B(4), B(5), B(6), 0 }, B(1) | B(3), 6, 6 },                          // 1
    { { B(2), 0, B(4), B(5), B(6), 0 }, B(1) | B(3), 2, 2 },                          // 2
    { { B(2), B(3), 0, B(5), B(6), 0 }, B(1) | B(4), 6, 6 },                          // 3
    { { B(2), B(3), 0, B(5), B(6), 0 }, B(1) | B(4), 4, 6 },                          // 4: 4 back into 6
    { { B(2), 0, B(4), 0, B(6), 0 }, B(1) | B(3) | B(5), 6, 6 },                      // 5
    { { B(2), 0, B(4), 0, B(6), 0 }, B(1) | B(3) | B(5), 5, 6 },                      // 6: 5 back into 6
    { { B(2), 0, B(4) | B(5), 0, B(6), 0 }, B(1) | B(3), 6, 6 },                      // 7
    { { B(2), 0, B(4) | B(5), 0, B(6), 0 }, B(1) | B(3), 4, 4 },                      // 8
    { { B(2), 0, B(4) | B(5), 0, B(6), 0 }, B(1) | B(3), 2, 2 },                      // 9
    { { B(2), B(3), 0, B(5) | B(6), 0, 0 }, B(1) | B(4), 3, 3 },                      // 10
    { { B(2), B(3), 0, B(5) | B(6), 0, 0 }, B(1) | B(4), 6, 6 },                      // 11
    { { B(2), 0, B(4) | B(5) | B(6), 0, 0, 0 }, B(1) | B(3), 2, 2 },                  // 12
    { { B(2), 0, B(4) | B(5) | B(6), 0, 0, 0 }, B(1) | B(3), 6, 6 },                  // 13
    { { B(2), 0, B(4), B(5) | B(6), 0, 0 }, B(1) | B(3), 6, 6 },                      // 14
    { { B(2), 0, B(4), B(5) | B(6), 0, 0 }, B(1) | B(3), 2, 2 },                      // 15
    { { B(2) | B(3) | B(5), 0, B(4), 0, B(6), 0 }, B(1), 6, 6 },                      // 16
    { { B(2) | B(3) | B(5), 0, B(4), 0, B(6), 0 }, B(1), 2, 2 },                      // 17
    { { B(2) | B(3) | B(4), 0, 0, B(5), B(6), 0 }, B(1), 3, 3 },                      // 18
    { { B(2), B(3), 0, B(6), B(6), 0 }, B(1) | B(4) | B(5), 6, 6 },                   // 19
    { { B(3), B(3), 0, B(5) | B(6), 0, 0 }, B(1) | B(2) | B(4), 3, 3 },               // 20
    { { B(3), B(3), 0, B(6), B(6), 0 }, B(1) | B(2) | B(4) | B(5), 3, 3 },            // 21
    { { B(2), 0, B(6), B(6), B(6), 0 }, B(1) | B(3) | B(4) | B(5), 6, 6 },            // 22
    { { 0, B(3), 0, B(6), B(6), 0 }, B(1) | B(2) | B(4) | B(5), 6, 6 },               // 23
    { { 0, 0, B(6), B(6), B(6), 0 }, B(1) | B(2) | B(3) | B(4) | B(5), 6, 6 },        // 24
    { { 0, 0, 0, B(6), B(6), 0 }, B(1) | B(2) | B(3) | B(4) | B(5), 6, 6 },           // 25
    { { 0, B(3), 0, B(5) | B(6), 0, 0 }, B(1) | B(2) | B(4), 6, 6 },                  // 26
    { { 0, B(3), 0, B(5) | B(6), 0, 0 }, B(1) | B(2) | B(4), 3, 3 },                  // 27
    { { B(2), 0, B(4), B(5), 0, 0 }, B(1) | B(3) | B(6), 5, 5 },                      // 28
    { { 0, 0, B(4), 0, B(6), 0 }, B(1) | B(2) | B(3) | B(5), 6, 6 },                  // 29
    { { 0, 0, B(4), B(5), 0, 0 }, B(1) | B(2) | B(3) | B(6), 5, 5 },                  // 30
    { { 0, 0, 0, 0, B(6), 0 }, B(1) | B(2) | B(3) | B(4) | B(5), 6, 6 },              // 31
    { { 0, 0, 0, 0, 0, 0 }, B(1) | B(2) | B(3) | B(4) | B(5) | B(6), 6, 6 },          // 32
};
const Alg ALGS4[8] = {
    { { B(2), B(3), B(4), 0, 0, 0 }, B(1), 4, 4 },                   // 1: 4 > 3 > 2 > 1
    { { B(2), B(3) | B(4), 0, 0, 0, 0 }, B(1), 4, 4 },               // 2: (3 + 4) > 2 > 1
    { { B(2) | B(4), B(3), 0, 0, 0, 0 }, B(1), 4, 4 },               // 3: (3 > 2 + 4) > 1
    { { B(2) | B(3), 0, B(4), 0, 0, 0 }, B(1), 4, 4 },               // 4: (2 + 4 > 3) > 1
    { { B(2), 0, B(4), 0, 0, 0 }, B(1) | B(3), 4, 4 },               // 5: 2 > 1, 4 > 3
    { { B(4), B(4), B(4), 0, 0, 0 }, B(1) | B(2) | B(3), 4, 4 },     // 6: 4 > 1, 2, 3
    { { 0, 0, B(4), 0, 0, 0 }, B(1) | B(2) | B(3), 4, 4 },           // 7: 4 > 3, 1 and 2 alone
    { { 0, 0, 0, 0, 0, 0 }, B(1) | B(2) | B(3) | B(4), 4, 4 },       // 8: all four heard
};

// ---- INIT
#define S88_IOP6(ol) 99, 99, 99, 99, 99, 99, 99, 0, 39, 0, 0, 0, 0, 0, 0, 0, ol, 0, 1, 0, 7
#define S88_INAME 'I', 'N', 'I', 'T', ' ', 'V', 'O', 'I', 'C', 'E'
const uint8_t INIT6[LEN6] = { S88_IOP6(0), S88_IOP6(0), S88_IOP6(0), S88_IOP6(0), S88_IOP6(0), S88_IOP6(99),
                              99, 99, 99, 99, 50, 50, 50, 50, 0, 0, 1, 35, 0, 0, 0, 1, 0, 3, 24, S88_INAME };
#define S88_IOP4(out) 31, 31, 0, 15, 15, 0, 0, 0, 0, 0, out, 4, 3
const uint8_t INIT4[LEN4] = { S88_IOP4(0), S88_IOP4(0), S88_IOP4(0), S88_IOP4(90),
                              0, 0, 35, 0, 0, 0, 1, 2, 0, 0, 24, 0, 2, 0, 0, 40, 0, 0, 0, 50, 0, 0, 0, 50, 0, S88_INAME,
                              99, 99, 99, 50, 50, 50,
                              0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 };
#undef S88_IOP6
#undef S88_IOP4
#undef S88_INAME

// ---- the six-operator chip
int egQrate(int rate, int scaling) { return std::min(63, ((std::clamp(rate, 0, 99) * 41) >> 6) + scaling); }
long long egInc(int qrate) { qrate = std::clamp(qrate, 0, 63); return (4LL + (qrate & 3)) << (2 + (qrate >> 2)); }
int scaleOut(int level) {
    static const int LUT[20] = { 0, 5, 9, 13, 17, 20, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 42, 43, 45, 46 };
    level = std::clamp(level, 0, 99);
    return level >= 20 ? 28 + level : LUT[level];
}
namespace {
// the exponential curves' steps, a group of three keys a step
const int EXP_SCALE[] = { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 14, 16, 19, 23, 27, 33, 39, 47, 56, 66, 80, 94, 112, 133, 158, 187, 222, 250 };
int curve(int group, int depth, int c) {
    int s;
    if (c == 0 || c == 3) s = (group * depth * 329) >> 12;
    else s = (EXP_SCALE[std::min(group, int(sizeof EXP_SCALE / sizeof EXP_SCALE[0]) - 1)] * depth * 329) >> 15;
    return c < 2 ? -s : s;
}
} // namespace
// (the break point's key counted as the original counts them: BP 39 is C3 by the panel, its groups start a few keys under)
int scaleLevel(int note, int bp, int ld, int rd, int lc, int rc) {
    const int off = note - bp - 17;
    return off >= 0 ? curve((off + 1) / 3, rd, rc) : curve(-(off - 1) / 3, ld, lc);
}
int scaleRate(int note, int rs) { return (std::clamp(rs, 0, 7) * std::clamp(note / 3 - 7, 0, 31)) >> 3; }
int scaleVel(int vel, int kvs) {
    static const uint8_t VD[64] = { 0, 70, 86, 97, 106, 114, 121, 126, 132, 138, 142, 148, 152, 156, 160, 163, 166, 170, 173, 174, 178, 181,
                                    184, 186, 189, 190, 194, 196, 198, 200, 202, 205, 206, 209, 211, 214, 216, 218, 220, 222, 224, 225, 227,
                                    229, 230, 232, 233, 235, 237, 238, 240, 241, 242, 243, 244, 246, 246, 248, 249, 250, 251, 252, 253, 254 };
    const int v = int(VD[std::clamp(vel, 0, 127) >> 1]) - 239;
    return ((std::clamp(kvs, 0, 7) * v + 7) >> 3) * 16; // (below zero for a soft key: no shift)
}
long long egTarget(int level, int outlevel) {
    int a = ((scaleOut(level) >> 1) << 6) + outlevel - 4256;
    if (a < 16) a = 16;
    return (long long)a << 16;
}
double pegLevel(int level) {
    static const int8_t T[100] = { -128, -116, -104, -95, -85, -76, -68, -61, -56, -52, -49, -46, -43, -41, -39, -37, -35, -33, -32, -31,
                                   -30, -29, -28, -27, -26, -25, -24, -23, -22, -21, -20, -19, -18, -17, -16, -15, -14, -13, -12, -11,
                                   -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
                                   18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32, 33, 35, 37, 39, 41, 43, 46, 49, 52, 56, 61,
                                   68, 76, 85, 95, 104, 116, 127 };
    return T[std::clamp(level, 0, 99)] / 32.0;
}
double pegRate(int rate) {
    static const uint8_t T[100] = { 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 16, 16, 17,
                                    18, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 31, 33, 34, 36, 37, 38, 39, 41, 42, 44, 46, 47, 49,
                                    51, 53, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 79, 82, 85, 88, 91, 94, 98, 102, 106, 110, 115,
                                    120, 125, 130, 135, 141, 147, 153, 159, 165, 171, 178, 185, 193, 202, 211, 232, 243, 254, 255 };
    return T[std::clamp(rate, 0, 99)] / 21.3;
}
double lfoHz(int speed) {
    int s = speed <= 0 ? 1 : (165 * std::clamp(speed, 0, 99)) >> 6;
    s *= s < 160 ? 11 : 11 + ((s - 160) >> 4);
    return s * 25190424.0 / 4294967296.0;
}
void lfoDelay(int delay, double& wait, double& fade) {
    const int a = 99 - std::clamp(delay, 0, 99);
    if (a == 99) { wait = fade = 0; return; } // (none)
    const int a1 = (16 + (a & 15)) << (1 + (a >> 4)), a2 = std::max(0x80, a1 & 0xff80);
    wait = 2147483648.0 / (25190424.0 * a1); // seconds to wait, then to fade in
    fade = 2147483648.0 / (25190424.0 * a2);
}
void sharedLfo(kind::Lfo& L, uint64_t now, double sr, int speed, int delay, double& ph, float& sh, double& dly) {
    L.speed(now, sr, lfoHz(speed));
    const double at = L.phaseAt(now, sr);
    ph = at - kind::Lfo::s88floor(at);
    sh = L.held(now, sr);
    double wait, fade;
    lfoDelay(delay, wait, fade);
    const double el = double(int64_t(now - L.dly0)) / sr;
    dly = wait <= 0 || el >= wait + fade ? 2 : el < wait ? std::max(0.0, el / wait) : 1 + (el - wait) / fade;
}
const double PMS_TAB[8] = { 0, 10 / 255.0, 20 / 255.0, 33 / 255.0, 55 / 255.0, 92 / 255.0, 153 / 255.0, 1 };
const double AMS_TAB[4] = { 0, 66 / 255.0, 109 / 255.0, 1 };
double opRatio(int coarse, int fine) { return (coarse <= 0 ? 0.5 : double(coarse)) * (1 + std::clamp(fine, 0, 99) / 100.0); }
double opFixedHz(int coarse, int fine) { return s88m::pow(10.0, double(coarse & 3) + std::clamp(fine, 0, 99) / 100.0); }
double detuneOct(int detune, double keyHz) {
    const double L = s88m::log2(std::max(1.0, keyHz));
    return 0.0209 * s88m::exp(-0.396 * L) / 7 * L * (std::clamp(detune, 0, 14) - 7);
}

// ---- the four-operator module
const double RATIOS4[64] = { 0.50, 0.71, 0.78, 0.87, 1.00, 1.41, 1.57, 1.73, 2.00, 2.82, 3.00, 3.14, 3.46, 4.00, 4.24, 4.71,
                             5.00, 5.19, 5.65, 6.00, 6.28, 6.92, 7.00, 7.07, 7.85, 8.00, 8.48, 8.65, 9.00, 9.42, 9.89, 10.00,
                             10.38, 10.99, 11.00, 11.30, 12.00, 12.11, 12.56, 12.72, 13.00, 13.84, 14.00, 14.10, 14.13, 15.00, 15.55, 15.57,
                             15.70, 16.96, 17.27, 17.30, 18.37, 18.84, 19.03, 19.78, 20.41, 20.76, 21.20, 21.98, 22.49, 23.55, 24.22, 25.95 };
double ratio4(int crs, int fine) {
    const double r = RATIOS4[std::clamp(crs, 0, 63)];
    // FINE fills the gap to the next of its family (multiples of 1, of the root of 2, of half pi, of the root of 3) in sixteenths
    double base = r < 1 ? r : 1;
    if (r >= 1) for (double f : { 1.0, 1.41421356, 1.57079633, 1.73205081 }) { const double q = r / f; if (q - double(long(q + 0.5)) < 0.02 && double(long(q + 0.5)) - q < 0.02) { base = f; break; } }
    return r + base * std::clamp(fine, 0, 15) / 16;
}
double fixed4(int crs, int fine, int range) {
    const int c = std::clamp(crs, 0, 63) >> 2;
    return double((c == 0 ? 8 : c * 16) + std::clamp(fine, 0, 15)) * double(1 << std::clamp(range, 0, 7));
}

} // namespace fmv
} // namespace s88
