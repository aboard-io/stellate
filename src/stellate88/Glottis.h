// The singing voice's glottis (spec section 21.2): the four-parameter model of the glottal flow derivative,
// parameterised by one shape number, Rd (0.3 pressed .. 2.7 breathy), precomputed into band-limited tables, a half octave apart in
// how many harmonics they keep, and read pitch-synchronously: a singer chooses its row of tables (Rd), its mip (the
// harmonics that fit under Nyquist at this period's f0) and its amplitude once a period, at the instant of closure,
// where the flow derivative is zero, so nothing it changes can click.
//
// The tables hold one period of dU/dt (the radiated form: what KLATT and FOF filter, and what TUBE injects at the
// glottis, its lips' output taken without a differentiator). Each row is normalised to the same power between 300 Hz and
// 4 kHz at f0 = 150 Hz, so moving Rd changes the colour (the slope of the spectrum, H1 against H2) and not the vowel's
// loudness; EFFORT's level is its own (Speech.cpp). The flow itself (U, 0 closed .. 1 at its peak) is kept coarse, for
// the aspiration noise it gates.
#pragma once
#include <cstddef>
#include <cstdint>
#include <vector>

namespace s88 {
namespace sing {

constexpr int RD_N = 13;          // rows: Rd 0.3, 0.5, .. 2.7
constexpr float RD_LO = 0.3f, RD_HI = 2.7f, RD_STEP = 0.2f;
constexpr int MIPS = 16;          // harmonics kept: 2, 3, 4, 6, 8, 11, 16, 22, 32, 45, 64, 90, 128, 181, 256, 362
constexpr int FLOW_N = 256;       // points of the coarse flow, a period

struct PulseShape { double tp, te, ta, alpha, eps, E0; }; // in periods (Ee = 1)
PulseShape pulseShape(double rd);       // Rd (the 1995 revision) to Ra, Rk, Rg, then the PULSE equations solved for alpha and epsilon
double pulseValue(const PulseShape& s, double t); // dU/dt at t (0..1 of a period), Ee = 1

struct PulseTables {
    int harm[MIPS], len[MIPS], off[MIPS];
    int rowLen = 0;
    std::vector<float> d;             // RD_N rows of the mips, each mip len + 1 points (a guard)
    float flow[RD_N][FLOW_N + 1];     // U, 0..1
    float te[RD_N];                   // the main excitation's instant, in periods
    float gain[RD_N];                 // the normalisation each row got (for the record)
    static constexpr int MAXH = 362;
    float hmag[RD_N][MAXH + 1];       // each harmonic's amplitude (FOF weighs its formants' grains by the source there)
    PulseTables();
    const float* table(int row, int mip) const { return d.data() + size_t(row) * size_t(rowLen) + size_t(off[mip]); }
};
const PulseTables& pulseTables(); // built once (call it before the audio thread does: Engine::prepare)

// the largest mip whose top harmonic stays under 0.46 of the rate
int lfMip(double f0, double sr);

// a row and its weight for an Rd (clamped to 0.3..2.7)
inline void lfRow(float rd, int& row, float& w) {
    float x = (rd - RD_LO) / RD_STEP;
    x = x < 0 ? 0 : x > float(RD_N - 1) ? float(RD_N - 1) : x;
    row = int(x);
    if (row >= RD_N - 1) row = RD_N - 2;
    w = x - float(row);
}
inline float lfRead(const float* t, int len, double ph) {
    const double x = ph * len;
    int i = int(x);
    if (i >= len) i = len - 1;
    const float f = float(x - double(i));
    return t[i] + (t[i + 1] - t[i]) * f;
}
inline float flowRead(const PulseTables& T, int row, float w, double ph) {
    const double x = ph * FLOW_N;
    int i = int(x);
    if (i >= FLOW_N) i = FLOW_N - 1;
    const float f = float(x - double(i));
    const float a = T.flow[row][i] + (T.flow[row][i + 1] - T.flow[row][i]) * f;
    const float b = T.flow[row + 1][i] + (T.flow[row + 1][i + 1] - T.flow[row + 1][i]) * f;
    return a + (b - a) * w;
}

} // namespace sing
} // namespace s88
