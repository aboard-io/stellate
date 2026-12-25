// The one-sided contact (src/stellate88/OneSided.h) against a string of modes dropped on a fret: it never adds energy
// at any stiffness, its books balance, and the sound at 48 kHz is the sound at 192 kHz (nothing folds back).
#include "OneSided.h"
#include <cstdio>
#include <vector>
using namespace s88;
constexpr double PI = 3.14159265358979323846;

struct String { // f1, partials under `top`; pulled 3 mm at a fifth of its length over a fret 0.8 mm off at three tenths
    double sr, f1 = 82.4, loss = 1.5; std::vector<double> re, im, shape; contact::OneSided fret; double take = 0;
    String(double sr_, double top, double soft, double lossShare) : sr(sr_) {
        for (int k = 1; k * f1 < top; ++k) {
            re.push_back(3 * 2 / (PI * PI * .16 * k * k) * std::sin(PI * k * .2) / (1 + std::pow(k * f1 / 2000, 2))); im.push_back(0);
            shape.push_back(std::sin(PI * k * .3)); take += shape.back() * shape.back();
        }
        fret = contact::against(4 * f1, .8, soft, lossShare, sr);
    }
    double energy() const { double e = 0; for (size_t j = 0; j < re.size(); ++j) { const double w = 2 * PI * f1 * double(j + 1) / sr; e += w * w * (re[j] * re[j] + im[j] * im[j]) / 2; } return e; }
    double step(bool lossy, double* lost = nullptr) {
        double place = 0, speed = 0;
        const double r = lossy ? std::exp(-loss / sr) : 1;
        for (size_t j = 0; j < re.size(); ++j) {
            const double w = 2 * PI * f1 * double(j + 1) / sr, a = re[j], b = im[j];
            re[j] = r * (a * std::cos(w) - b * std::sin(w)); im[j] = r * (a * std::sin(w) + b * std::cos(w));
            place -= shape[j] * re[j]; speed += shape[j] * w * im[j];
        }
        const double held = fret.psi, J = fret.push(float(place), float(speed), float(take));
        for (size_t j = 0; j < re.size(); ++j) im[j] -= J * shape[j] / (2 * PI * f1 * double(j + 1) / sr);
        const double vm = speed - take * J / 2;
        if (lost && J > 0) *lost += fret.loss * vm * vm; // (what the loss took)
        if (lost && J <= 0) *lost += held * held / 2;    // (and what was let go of at the end of a touch)
        double y = 0; for (size_t j = 0; j < re.size(); ++j) y += re[j] * double(j + 1) * std::sin(PI * double(j + 1) * .1);
        return y;
    }
};

int bad = 0;
void check(bool ok, const char* what, double v) { std::printf("%s %s (%g)\n", ok ? "ok  " : "FAIL", what, v); bad += !ok; }

int main() {
    // passive at any stiffness and any loss: string and obstacle together never hold more than before
    for (const double soft : { 1e-9, 1e-5, 1e-4, 1e-3, 1e-1 })
        for (const double loss : { 0., .3, 30. }) {
            String s(48000, 12000, soft, loss);
            if (soft < 1e-8) s.fret.root = 50; // (far stiffer than against() would ever make it)
            const double e0 = s.energy(); double was = e0, rise = 0, lost = 0;
            for (int i = 0; i < 48000; ++i) { s.step(false, &lost); const double e = s.energy() + s.fret.psi * s.fret.psi / 2; rise = std::max(rise, (e - was) / e0); was = e; }
            check(rise < 1e-5, "no energy added", rise);
            check(std::fabs(was + lost - e0) < 2e-2 * e0, "the books balance", (was + lost - e0) / e0);
        }
    // the same string at 48 and 192 kHz: band by band over the first half second (the partials are the same, under 12 kHz)
    const int N = 24000; std::vector<double> a(N), b(N);
    String lo(48000, 12000, 1e-4, .1), hi(192000, 12000, 1e-4, .1);
    for (int i = 0; i < N; ++i) { a[size_t(i)] = lo.step(true); for (int k = 0; k < 4; ++k) b[size_t(i)] = hi.step(true); }
    // what lies between the partials is what folding would leave: the string has no mode there to ring
    const auto level = [&](const std::vector<double>& y, double f) {
        double re = 0, im = 0; for (int i = 0; i < N; ++i) { const double w = .5 - .5 * std::cos(2 * PI * i / N), p = 2 * PI * f * i / 48000; re += w * y[size_t(i)] * std::cos(p); im += w * y[size_t(i)] * std::sin(p); }
        return 20 * std::log10(std::hypot(re, im) / N * 4 + 1e-12);
    };
    double worst = 0, sum = 0; int n = 0;
    for (int band = 0; band < 6; ++band) {
        double pa = 0, pb = 0;
        for (int k = 1; k * 82.4 < 11500; ++k) if (int(std::log2(k)) == band) { pa += std::pow(10, level(a, k * 82.4) / 10); pb += std::pow(10, level(b, k * 82.4) / 10); }
        if (pb > 0) { const double d = std::fabs(10 * std::log10(pa / pb)); worst = std::max(worst, d); sum += d; ++n; }
    }
    check(worst < 1.5, "each octave as at four times the rate, dB", worst);
    double between = -200, top = -200;
    for (int k = 20; k < 130; ++k) { between = std::max(between, level(a, (k + .5) * 82.4)); top = std::max(top, level(a, k * 82.4)); }
    double over = -200; for (double f = 13000; f < 23500; f += 100) over = std::max(over, level(a, f));
    check(over < top - 60, "nothing over the string's last partial, dB", over - top);
    check(between < top - 15, "nor between them, dB", between - top);
    return bad != 0;
}
