// THE SINGER's sound (SingerSound.h). tools/sing/vocoder/render.py and grid.py say the same in Python.
#include "SingerSound.h"
#include "S88Fft.h"
#include "Simd.h"

namespace s88 {
namespace singer {
namespace {
using simd::f4;
constexpr double PI = 3.14159265358979323846;
constexpr double LOW = 50, HIGH = 11000, FADE = 500;  // Hz: the harmonics fade out over the last FADE under HIGH
constexpr double SLOW = 8, SHARP = 16, SHORT = 5;     // dB and a part of a frame: how a noise rises (grid.climb)
constexpr int SPECTRUM = 8192;
// each band's noise has a length of its own, so that together they never come round
const int LOOPS[BANDS] = { 65536, 64800, 64000, 62500, 61440, 60750, 60000, 59049, 58320, 57600,
                           56250, 55296, 54675, 54000, 52488, 51840, 51200, 50625, 50000, 49152 };

double erb(double hz) { return 21.4 * s88m::log10(1 + 0.00437 * hz); }
double hertz(double e) { return (s88m::pow(10.0, e / 21.4) - 1) / 0.00437; }
const double ERB_LOW = erb(LOW), ERB_HIGH = erb(HIGH);
double place(double hz) { return std::min(1.0, std::max(0.0, (erb(hz) - ERB_LOW) / (ERB_HIGH - ERB_LOW))) * (BINS - 1); }
double clip(double x) { return std::min(1.0, std::max(0.0, x)); }
float loudness(double db) { return float(s88m::exp(db * 0.11512925464970229)); }

// a band's filter: the squares of all of them sum to one between LOW and HIGH
double through(int band, double hz) {
    constexpr double SOFT = 0.15;
    const double x = (erb(hz) - ERB_LOW) / (ERB_HIGH - ERB_LOW) * BANDS;
    return s88m::sin(PI / 2 * clip((x - band + SOFT) / (2 * SOFT))) * s88m::sin(PI / 2 * clip((band + 1 - x + SOFT) / (2 * SOFT)));
}
f4 all(float x) { f4 v; for (int i = 0; i < 4; ++i) v[i] = x; return v; }
} // namespace

double binOf(double hz) { return place(hz); }
double levelHz(int bin) { return hertz(ERB_LOW + (ERB_HIGH - ERB_LOW) * bin / (BINS - 1)); }
double edgeHz(int band) { return hertz(ERB_LOW + (ERB_HIGH - ERB_LOW) * band / BANDS); }

Studio::Studio(double sampleRate) : rate(sampleRate) {
    // The filter that has an envelope and rings the least: its phase is a sum of the envelope's levels. Always worked
    // out at 48 kHz, as the net's teacher did
    const FftPlan plan(SPECTRUM);
    std::vector<std::complex<double>> z(SPECTRUM);
    double at[SPECTRUM / 2 + 1];
    for (int i = 0; i <= SPECTRUM / 2; ++i) at[i] = place(i * 48000.0 / SPECTRUM);
    for (int level = 0; level < BINS; ++level) {
        for (int i = 0; i <= SPECTRUM / 2; ++i) {
            const int k = std::min(int(at[i]), BINS - 2);
            const double w = at[i] - k, v = (level == k ? 1 - w : level == k + 1 ? w : 0) * 0.11512925464970229;
            z[size_t(i)] = v;
            if (i > 0) z[size_t(SPECTRUM - i)] = v;
        }
        plan.runInterleaved(reinterpret_cast<double*>(z.data()), true, true);
        for (int i = 0; i < SPECTRUM; ++i) z[size_t(i)] = z[size_t(i)].real() * (i == 0 || i == SPECTRUM / 2 ? 1 : i < SPECTRUM / 2 ? 2 : 0);
        plan.runInterleaved(reinterpret_cast<double*>(z.data()), false, false);
        for (int to = 0; to < BINS; ++to) {
            const double x = levelHz(to) * SPECTRUM / 48000;
            const int i = int(x);
            phase[level][to] = float(z[size_t(i)].imag() * (1 - (x - i)) + z[size_t(i + 1)].imag() * (x - i));
        }
    }
    uint32_t h = 0x51A9E1u;
    const auto roll = [&h] { h ^= h << 13; h ^= h >> 17; h ^= h << 5; return (double(h) + 0.5) / 4294967296.0; };
    for (int band = 0; band < BANDS; ++band) {
        const int n = LOOPS[band];
        std::vector<std::complex<double>> s(static_cast<size_t>(n));
        double power = 0;
        const int from = std::max(1, int(edgeHz(std::max(0, band - 1)) * n / rate)), to = std::min(n / 2 - 1, int(edgeHz(std::min(BANDS, band + 2)) * n / rate) + 1);
        for (int i = from; i <= to; ++i) {
            const double g = through(band, i * rate / n), size = g * std::sqrt(-2 * s88m::log(roll())), turn = 2 * PI * roll();
            s[size_t(i)] = { size * s88m::cos(turn), size * s88m::sin(turn) };
            power += size * size / 2;
        }
        FftPlan(n).runInterleaved(reinterpret_cast<double*>(s.data()), true, false);
        grain[band].resize(size_t(n));
        const double scale = power > 0 ? 6000 / std::sqrt(power) : 0; // (5.4 times its usual size still fits)
        for (int i = 0; i < n; ++i) grain[band][size_t(i)] = int16_t(std::max(-32767.0, std::min(32767.0, s[size_t(i)].real() * scale)));
        loud[band] = power > 0 ? 1.f / 6000 : 0.f;
    }
}

void Sound::reset(uint32_t seed) {
    a = b = Set();
    for (float& l : b.level) l = FLOOR;
    a = b;
    cycle = 0;
    quiet = true;
    heard = false;
    for (int i = 0; i < BANDS; ++i) spun[i] = (seed = seed * 1664525u + 1013904223u) >> 8;
}

void Sound::measure(const Studio& s, const Frame& f, Set& to) const {
    to.voiced = f.voiced;
    to.gain = f.gain;
    to.hz = std::max(f.hz, 62.5f);
    for (int i = 0; i < BANDS; ++i) to.level[i] = std::max(f.noise[i], FLOOR);
    to.count = 0;
    if (f.voiced <= 0) return;
    float phases[BINS] = {};
    for (int level = 0; level < BINS; ++level)
        for (int i = 0; i < BINS; ++i) phases[i] += f.env[level] * s.phase[level][i];
    const double top = std::min(HIGH, s.rate * 0.48);
    to.count = std::min(PARTIALS, int(top / double(to.hz)));
    for (int k = 0; k < to.count; ++k) {
        const double hz = double(to.hz) * (k + 1), p = place(hz);
        const int i = std::min(int(p), BINS - 2);
        const float w = float(p - i);
        to.size[k] = loudness(double(f.env[i] * (1 - w) + f.env[i + 1] * w)) * float(clip((top - hz) / FADE)) * f.voiced;
        to.phase[k] = phases[i] * (1 - w) + phases[i + 1] * w;
        // (each harmonic a turn of its own, by the square of its number: a pulse is then a short sweep, and not a click. On a
        // recording the top beats 0.6 of its size once a period, as a room and a throat make it; without this, 1.2: a reed)
        if (f.spread > 0) {
            // Include the first formant. On low notes most of the energy
            // above 600 Hz was arriving in a single sharp closure.
            const double spread = f.spread * clip((hz - 200) / 450);
            to.phase[k] += float(spread * PI * (std::fmod(0.38196601125 * k * k, 2.0) - 1));
        }
    }
}

void Sound::next(const Studio& s, const Frame& f) {
    if (heard) cycle += double(a.hz + b.hz) / 2 * HOP; // (what sounded since)
    cycle -= std::floor(cycle);
    heard = false;
    a = b;
    measure(s, f, b);
    // a harmonic that is only in one of the two frames fades in or out where the other has it
    for (int k = a.count; k < b.count; ++k) { a.size[k] = 0; a.phase[k] = b.phase[k]; }
    for (int k = b.count; k < a.count; ++k) { b.size[k] = 0; b.phase[k] = a.phase[k]; }
    quiet = a.voiced <= 0 && b.voiced <= 0;
    for (int i = 0; i < BANDS; ++i) quiet = quiet && a.level[i] <= -100 && b.level[i] <= -100;
}

void Sound::add(const Studio& s, const Pulse& card, float* out, int n, double into) {
    for (int i = 0; i < BANDS; ++i) spun[i] += uint64_t(n);
    heard = heard || n > 0;
    if (quiet || n <= 0) return;
    const double step = 1 / (s.rate * HOP), u = into * step;
    const double slide = double(b.hz) - double(a.hz);
    const auto turned = [&](double x) { return cycle + (double(a.hz) * x + slide * x * x / 2) * HOP; }; // (cycles at x of a frame)
    const double c0 = turned(u), c1 = turned(u + step) - c0, c2 = slide * HOP * step * step;
    const f4 one = all(1);
    alignas(16) float line[512];
    f4 tones[512]; // (four harmonics' sums side by side, added together once)
    for (int from = 0; from < n; from += 512) { // (a frame is 960 samples at 192 kHz)
        const int m = std::min(512, n - from);
        std::fill_n(line, m, 0.f);
        const double x = u + from * step, c = turned(x), d = c1 + c2 * from;
        const int count = std::max(a.count, b.count);
        if ((parts & 1) && count > 0) {
        std::fill_n(tones, m, all(0));
        for (int k = 0; k < count; k += 4) {
            f4 re, im, re1, im1, re2, im2, size, grow;
            for (int i = 0; i < 4; ++i) {
                const int h = k + i;
                const bool on = h < count;
                const double p0 = on ? double(a.phase[h]) : 0, p1 = on ? double(b.phase[h]) : 0;
                const double w = 2 * PI * (h + 1), now = w * (c - std::floor(c)) + p0 + (p1 - p0) * x, by = w * d + (p1 - p0) * step, bend = w * c2;
                const float s0 = on ? a.size[h] : 0.f, s1 = on ? b.size[h] : 0.f;
                re[i] = float(s88m::cos(now)); im[i] = float(s88m::sin(now));
                re1[i] = float(s88m::cos(by)); im1[i] = float(s88m::sin(by));
                re2[i] = float(s88m::cos(bend)); im2[i] = float(s88m::sin(bend));
                size[i] = s0 + (s1 - s0) * float(x);
                grow[i] = (s1 - s0) * float(step);
            }
            for (int i = 0; i < m; ++i) {
                tones[i] += size * re;
                size += grow;
                const f4 r = re * re1 - im * im1;
                im = re * im1 + im * re1;
                re = r;
                const f4 r1 = re1 * re2 - im1 * im2;
                im1 = re1 * im2 + im1 * re2;
                re1 = r1;
            }
        }
        for (int i = 0; i < m; ++i) line[i] = tones[i][0] + tones[i][1] + tones[i][2] + tones[i][3];
        }
        if (parts & 2) {
            constexpr int LOTS = BANDS / 4;
            f4 size[LOTS], rise[LOTS], start[LOTS], swells[LOTS], sways[LOTS], at[LOTS];
            const int16_t* grain[BANDS];
            int left[BANDS], begins[BANDS];
            for (int i = 0; i < BANDS; ++i) {
                const double up = double(b.level[i]) - double(a.level[i]), haste = 1 + (SHORT - 1) * clip((up - SLOW) / (SHARP - SLOW));
                const double waits = 1 - 1 / haste, share = clip(1 - (1 - x) * haste);
                begins[i] = x >= waits ? 0 : int(std::ceil((waits - x) / step));
                const double first = begins[i] == 0 ? share : clip(1 - (1 - (x + begins[i] * step)) * haste);
                size[i / 4][i % 4] = loudness(double(a.level[i]) + up * share) * s.loud[i];
                start[i / 4][i % 4] = loudness(double(a.level[i]) + up * first) * s.loud[i];
                rise[i / 4][i % 4] = loudness(up * haste * step);
                at[i / 4][i % 4] = float(begins[i]);
                swells[i / 4][i % 4] = card.swell[0][i];
                sways[i / 4][i % 4] = card.swell[1][i];
                const size_t loop = s.grain[i].size(), p = size_t((spun[i] - uint64_t(n - from)) % loop);
                grain[i] = s.grain[i].data() + p;
                left[i] = int(loop - p);
            }
            double beat = 2 * PI * (c - std::floor(c));
            float re = float(s88m::cos(beat)), im = float(s88m::sin(beat));
            float re1 = float(s88m::cos(2 * PI * d)), im1 = float(s88m::sin(2 * PI * d));
            const float re2 = float(s88m::cos(2 * PI * c2)), im2 = float(s88m::sin(2 * PI * c2));
            float v = a.voiced + (b.voiced - a.voiced) * float(x);
            const float dv = (b.voiced - a.voiced) * float(step);
            for (int i = 0; i < m; ++i) {
                const f4 when = all(float(i)), beats = all(v * re), sides = all(v * im);
                f4 sum = all(0);
                for (int q = 0; q < LOTS; ++q) {
                    f4 g;
                    for (int j = 0; j < 4; ++j) {
                        const int w = q * 4 + j;
                        if (left[w]-- == 0) { grain[w] = s.grain[w].data(); left[w] = int(s.grain[w].size()) - 1; }
                        g[j] = float(*grain[w]++);
                    }
                    const auto rising = when > at[q];
                    size[q] = simd::sel(rising, size[q] * rise[q], simd::sel(when < at[q], size[q], start[q]));
                    sum += g * size[q] * simd::sqrt(one + swells[q] * beats + sways[q] * sides);
                }
                line[i] += sum[0] + sum[1] + sum[2] + sum[3];
                v += dv;
                const float r = re * re1 - im * im1;
                im = re * im1 + im * re1;
                re = r;
                const float r1 = re1 * re2 - im1 * im2;
                im1 = re1 * im2 + im1 * re2;
                re1 = r1;
            }
        }
        const float g0 = a.gain + (b.gain - a.gain) * float(x), dg = (b.gain - a.gain) * float(step);
        for (int i = 0; i < m; ++i) out[from + i] += line[i] * (g0 + dg * float(i));
    }
}

} // namespace singer
} // namespace s88
