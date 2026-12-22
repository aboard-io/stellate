// STRETCH, the editor's (docs/STELLATE88.md 44.5): a region of a take made many times longer at its own pitch, by the
// known method of extreme stretching by large windows, written from its description. Windows of
// the region, taken slowly along it, each keep the level of every band and have the bands' phases thrown at random; they
// are added half over each other. What is left is the sound's colour with its attacks dissolved.
#include "Audio.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace {
constexpr double PI_S = 3.14159265358979323846;

struct BigFft { // radix 2, in place, any power of two; the inverse is not divided by n
    int n;
    std::vector<float> c, s;
    std::vector<int> rev;
    explicit BigFft(int size) : n(size), c(size_t(size / 2)), s(size_t(size / 2)), rev(size_t(size)) {
        for (int k = 0; k < n / 2; ++k) { const double a = 2 * PI_S * k / n; c[size_t(k)] = float(s88m::cos(a)); s[size_t(k)] = float(s88m::sin(a)); }
        for (int i = 0; i < n; ++i) rev[size_t(i)] = (rev[size_t(i >> 1)] >> 1) | ((i & 1) ? n >> 1 : 0);
    }
    void run(float* re, float* im, bool inv) const {
        for (int i = 0; i < n; ++i) { const int j = rev[size_t(i)]; if (i < j) { std::swap(re[i], re[j]); std::swap(im[i], im[j]); } }
        for (int half = 1, step = n / 2; half < n; half <<= 1, step >>= 1)
            for (int i = 0; i < n; i += half * 2)
                for (int k = 0; k < half; ++k) {
                    const float wr = c[size_t(k * step)], wi = inv ? s[size_t(k * step)] : -s[size_t(k * step)];
                    float &ar = re[i + k], &ai = im[i + k], &br = re[i + k + half], &bi = im[i + k + half];
                    const float xr = br * wr - bi * wi, xi = br * wi + bi * wr;
                    br = ar - xr; bi = ai - xi; ar += xr; ai += xi;
                }
    }
};
} // namespace

std::vector<int16_t> stretchTake(const std::vector<int16_t>& in, long from, long to, double by, int window, long maxFrames) {
    const long N = long(in.size() / 2);
    from = std::clamp(from, 0L, N);
    to = std::clamp(to, from, N);
    const long n = to - from;
    if (n < 1 || !(by >= 1)) return {};
    by = std::min(by, stretchMost);
    const double want = std::round(double(n) * by);
    if (want > double(stretchFrames) || (maxFrames > 0 && want + double(N - n) > double(maxFrames))) return {};
    const long len = long(want);
    int size = 1024;
    while (size < window && size < 65536) size <<= 1;
    const int hop = size / 2;
    const BigFft fft(size);
    // (in: a raised cosine; out: a sine, whose squares half over each other add to one, as sounds with nothing in common do)
    std::vector<float> wi(static_cast<size_t>(size)), wo(static_cast<size_t>(size)), re(static_cast<size_t>(size)), im(static_cast<size_t>(size));
    double power = 0;
    for (int i = 0; i < size; ++i) {
        wo[size_t(i)] = float(s88m::sin(PI_S * (i + 0.5) / size));
        wi[size_t(i)] = wo[size_t(i)] * wo[size_t(i)];
        power += double(wi[size_t(i)]) * double(wi[size_t(i)]);
    }
    const float norm = float(1.0 / std::sqrt(power / size) / size / 32768.0);
    std::vector<float> L(size_t(len), 0.f), R(size_t(len), 0.f);
    uint32_t dice = 0x57E7C4u; // (xorshift32: the same take stretches the same way)
    const int16_t* d = in.data() + from * 2;
    for (long at = -hop; at < len; at += hop) { // (from half a window before, so the first samples have two windows too)
        // the middle of what comes out, and the moment of the region it stands for; a window past an end is moved inside
        long src = long(std::floor((double(at) + hop) / by)) - hop;
        src = n > size ? std::clamp(src, 0L, n - size) : (n - size) / 2;
        for (int i = 0; i < size; ++i) {
            const long j = src + i;
            const bool there = j >= 0 && j < n;
            re[size_t(i)] = there ? float(d[j * 2]) * wi[size_t(i)] : 0.f;
            im[size_t(i)] = there ? float(d[j * 2 + 1]) * wi[size_t(i)] : 0.f;
        }
        fft.run(re.data(), im.data(), false);
        // both sides go through one transform (left real, right imaginary): a band turned one way and its mirror the
        // other turns the two sides alike, so what is in the middle stays there
        re[0] = im[0] = re[size_t(hop)] = im[size_t(hop)] = 0; // (no DC)
        for (int k = 1; k < hop; ++k) {
            dice ^= dice << 13; dice ^= dice >> 17; dice ^= dice << 5;
            const double a = 2 * PI_S * double(dice) / 4294967296.0;
            const float cr = float(s88m::cos(a)), ci = float(s88m::sin(a));
            for (int side = 0; side < 2; ++side) {
                const size_t b = size_t(side ? size - k : k);
                const float t = side ? -ci : ci, x = re[b], y = im[b];
                re[b] = x * cr - y * t; im[b] = x * t + y * cr;
            }
        }
        fft.run(re.data(), im.data(), true);
        for (int i = int(std::max(0L, -at)); i < size && at + i < len; ++i) {
            const float g = wo[size_t(i)] * norm;
            L[size_t(at + i)] += re[size_t(i)] * g; R[size_t(at + i)] += im[size_t(i)] * g;
        }
    }
    float peak = 0;
    for (long i = 0; i < len; ++i) peak = std::max(peak, std::max(std::fabs(L[size_t(i)]), std::fabs(R[size_t(i)])));
    const float g = peak > 0.98f ? 0.98f / peak : 1.f; // (the bands' chance meetings can stand higher than the take did)
    std::vector<int16_t> out;
    out.reserve(size_t(N - n + len) * 2);
    out.insert(out.end(), in.begin(), in.begin() + from * 2);
    for (long i = 0; i < len; ++i) { out.push_back(int16_t(std::lround(L[size_t(i)] * g * 32767.f))); out.push_back(int16_t(std::lround(R[size_t(i)] * g * 32767.f))); }
    out.insert(out.end(), in.begin() + to * 2, in.end());
    return out;
}
} // namespace s88
