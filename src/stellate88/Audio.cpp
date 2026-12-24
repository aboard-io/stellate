// The AUDIO track and the hard-disk recorder (docs/machine/recording.md section 44). See Audio.h.
#include "Audio.h"
#include "Warp.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstring>
#include "Maths.h"

namespace s88 {

namespace {
constexpr double PI_A = 3.14159265358979323846;
inline uint32_t le32(const uint8_t* p) { return uint32_t(p[0]) | uint32_t(p[1]) << 8 | uint32_t(p[2]) << 16 | uint32_t(p[3]) << 24; }
inline uint16_t le16(const uint8_t* p) { return uint16_t(p[0] | p[1] << 8); }
inline uint32_t be32(const uint8_t* p) { return uint32_t(p[3]) | uint32_t(p[2]) << 8 | uint32_t(p[1]) << 16 | uint32_t(p[0]) << 24; }
inline uint16_t be16(const uint8_t* p) { return uint16_t(p[1] | p[0] << 8); }
inline int16_t q16(float v) { return int16_t(std::lround(std::clamp(v, -1.f, 1.f) * 32767.f)); }

// samples of `bits` at p, as floats: little or big endian, integer (8-bit unsigned in a WAV) or float
bool readPcm(const uint8_t* p, size_t bytes, int bits, bool isFloat, bool big, bool u8, std::vector<float>& out) {
    const int w = bits / 8;
    if (w < 1 || w > 8 || bits % 8 != 0) return false;
    const size_t n = bytes / size_t(w);
    out.resize(n);
    for (size_t i = 0; i < n; ++i, p += w) {
        uint8_t b[8];
        for (int k = 0; k < w; ++k) b[k] = big ? p[w - 1 - k] : p[k]; // (little endian in b)
        float v = 0;
        if (isFloat && w == 4) { float f; std::memcpy(&f, b, 4); v = f; }
        else if (isFloat && w == 8) { double d; std::memcpy(&d, b, 8); v = float(d); }
        else if (w == 1) v = u8 ? (float(b[0]) - 128.f) / 128.f : float(int8_t(b[0])) / 128.f;
        else {
            int64_t x = 0;
            for (int k = 0; k < w; ++k) x |= int64_t(b[k]) << (8 * k);
            const int sh = 64 - bits;
            x = int64_t(uint64_t(x) << sh) >> sh; // (sign extended)
            v = float(double(x) / double(int64_t(1) << (bits - 1)));
        }
        out[i] = std::isfinite(v) ? v : 0.f;
    }
    return true;
}

double extended80(const uint8_t* p) { // an AIFF's sample rate: IEEE 754 80-bit extended, big endian
    const int e = ((p[0] & 0x7F) << 8 | p[1]) - 16383;
    uint64_t m = 0;
    for (int k = 0; k < 8; ++k) m = m << 8 | p[2 + k];
    const double v = std::ldexp(double(m), e - 63);
    return p[0] & 0x80 ? -v : v;
}

bool decodeWav(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (n < 12 || std::memcmp(b, "RIFF", 4) != 0 || std::memcmp(b + 8, "WAVE", 4) != 0) return false;
    int fmt = 0, bits = 0;
    ch = 0; rate = 0;
    for (size_t at = 12; at + 8 <= n;) {
        const uint8_t* c = b + at;
        const size_t len = le32(c + 4), body = at + 8, end = std::min(n, body + len);
        if (std::memcmp(c, "fmt ", 4) == 0 && end - body >= 16) {
            fmt = le16(b + body);
            ch = le16(b + body + 2);
            rate = le32(b + body + 4);
            bits = le16(b + body + 14);
            if (fmt == 0xFFFE && end - body >= 26) fmt = le16(b + body + 24); // (EXTENSIBLE: its sub-format's first two bytes)
        } else if (std::memcmp(c, "data", 4) == 0 && ch > 0) {
            if ((fmt != 1 && fmt != 3) || rate <= 0) return false;
            if (!readPcm(b + body, end - body, bits, fmt == 3, false, bits == 8, x)) return false;
            x.resize(x.size() / size_t(ch) * size_t(ch));
            return !x.empty();
        }
        at = body + len + (len & 1);
    }
    return false;
}

bool decodeAiff(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (n < 12 || std::memcmp(b, "FORM", 4) != 0 || (std::memcmp(b + 8, "AIFF", 4) != 0 && std::memcmp(b + 8, "AIFC", 4) != 0)) return false;
    int bits = 0;
    bool little = false, isFloat = false;
    ch = 0; rate = 0;
    for (size_t at = 12; at + 8 <= n;) {
        const uint8_t* c = b + at;
        const size_t len = be32(c + 4), body = at + 8, end = std::min(n, body + len);
        if (std::memcmp(c, "COMM", 4) == 0 && end - body >= 18) {
            ch = be16(b + body);
            bits = be16(b + body + 6);
            rate = extended80(b + body + 8);
            if (end - body >= 22) {
                const uint8_t* k = b + body + 18;
                if (std::memcmp(k, "sowt", 4) == 0) little = true;
                else if (std::memcmp(k, "fl32", 4) == 0 || std::memcmp(k, "FL32", 4) == 0) { isFloat = true; bits = 32; }
                else if (std::memcmp(k, "fl64", 4) == 0 || std::memcmp(k, "FL64", 4) == 0) { isFloat = true; bits = 64; }
                else if (std::memcmp(k, "NONE", 4) != 0 && std::memcmp(k, "twos", 4) != 0 && std::memcmp(k, "in24", 4) != 0 && std::memcmp(k, "in32", 4) != 0) return false;
            }
        } else if (std::memcmp(c, "SSND", 4) == 0 && ch > 0 && end - body >= 8) {
            const size_t off = be32(b + body), from = body + 8 + off;
            if (from > end || rate <= 0) return false;
            const int wb = (bits + 7) / 8 * 8; // (a 12-bit file stores 16)
            if (!readPcm(b + from, end - from, wb, isFloat, !little, false, x)) return false;
            x.resize(x.size() / size_t(ch) * size_t(ch));
            return !x.empty();
        }
        at = body + len + (len & 1);
    }
    return false;
}

// the 4-point cubic through y0..y3 at f in [0, 1) between y1 and y2
inline float cubic(float y0, float y1, float y2, float y3, float f) {
    return y1 + 0.5f * f * (y2 - y0 + f * (2.f * y0 - 5.f * y1 + 4.f * y2 - y3 + f * (3.f * (y1 - y2) + y3 - y0)));
}
} // namespace

std::set<int> mediaOfSong(const Json& song) {
    std::set<int> ids;
    for (const auto& t : song["tracks"].items()) {
        if (t["mode"].integer(0) == MODE_AUDIO)
            for (const auto& c : t["clips"].items()) if (c["media"].isNumber()) ids.insert(int(c["media"].integer(-1)));
        if (t["freeClips"].isArray())
            for (const auto& c : t["freeClips"].items()) if (c["media"].isNumber() && c["media"].integer(-1) > 0) ids.insert(int(c["media"].integer(-1)));
    }
    for (const auto& c : song["cubes"].items()) if (c["media"].isNumber()) ids.insert(int(c["media"].integer(-1))); // (14.9)
    for (const auto& l : song["loops"].items())
        for (const char* key : {"media", "firstMedia", "latestMedia"})
            if (l[key].integer(0) > 0) ids.insert(l[key].integer(0));
    for (const char* key : { "media", "worn" }) if (const int id = song["tapeTable"]["tape"][key].integer(0); id > 0) ids.insert(id);
    return ids;
}

uint32_t mediaHash(const Media& m) {
    uint32_t h = 2166136261u;
    auto mix = [&h](uint32_t u) { h ^= u; h *= 16777619u; h ^= h >> 15; };
    if (m.take) { for (long f = 0; f < m.take->n; ++f) for (int k = 0; k < 2; ++k) { const float x = m.take->at(f, k); uint32_t u; std::memcpy(&u, &x, 4); mix(u); } mix(uint32_t(m.take->rate)); }
    if (m.cube) for (int16_t v : *m.cube) mix(uint16_t(v));
    return h;
}

bool decodeAudioFile(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (b == nullptr) return false;
    if (!decodeWav(b, n, x, ch, rate) && !decodeAiff(b, n, x, ch, rate)) return false;
    return ch > 0 && rate >= 1000 && rate <= 384000;
}

void resolveAudio(Song& s, const MediaStore& m, WarpPools* pools) {
    for (int t = 0; t < s.nTracks; ++t) {
        Track& tr = s.tracks[size_t(t)];
        if (tr.free && tr.freeKind == FREE_AUDIO) {
            for (FreeClip& fc : tr.freeClips) {
                const Media* md = fc.media > 0 ? m.find(fc.media) : nullptr;
                fc.take = md != nullptr ? md->take : nullptr;
            }
        }
        if (tr.mode != MODE_AUDIO) { tr.clips.clear(); continue; }
        for (Clip& c : tr.clips) {
            const Media* md = m.find(c.media);
            c.take = md != nullptr ? md->take : nullptr;
            resolveWarp(c);
            if (pools == nullptr || !warpNeedsPool(c)) continue; // (kept from song to song: an edit as it plays goes on from where it was)
            auto& p = (*pools)[size_t(t)];
            if (!p) p = std::make_shared<WarpPool>();
            auto w = std::make_shared<ClipWarp>(*c.warp);
            w->pool = p;
            c.warp = std::move(w);
        }
    }
}

// ---- 14.9: cubes
namespace {
void fftc(std::vector<std::complex<double>>& a, bool inverse) { // radix 2, in place
    const size_t n = a.size();
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(a[i], a[j]);
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double ang = 2 * PI_A / double(len) * (inverse ? 1 : -1);
        const std::complex<double> wl(s88m::cos(ang), s88m::sin(ang));
        for (size_t i = 0; i < n; i += len) {
            std::complex<double> w(1);
            for (size_t j = 0; j < len / 2; ++j) {
                const auto u = a[i + j], v = a[i + j + len / 2] * w;
                a[i + j] = u + v;
                a[i + j + len / 2] = u - v;
                w *= wl;
            }
        }
    }
}
} // namespace

double pitchOf(const float* x, size_t n, double rate, double expectHz) {
    if (x == nullptr || n < 64 || rate <= 0) return 0;
    const double lo = expectHz > 0 ? expectHz / 1.5 : 40, hi = expectHz > 0 ? expectHz * 1.5 : 2000;
    const long lagMin = std::max(2L, long(rate / hi)), lagMax = std::min(long(n / 2), long(rate / lo) + 1);
    if (lagMax <= lagMin || n < size_t(lagMax) + 2) return 0;
    const size_t w = std::min(n - size_t(lagMax) - 2, size_t(rate * 0.1) + size_t(lagMax)), L = size_t(lagMax) + 2;
    if (w < 32) return 0;
    double best = -1e300, bestLag = 0;
    // r[lag] = sum over i < w of x[i] x[i + lag], normalised by both windows' energies: the cross terms by FFT (the
    // window against itself and the lags after it, no wrap at N >= w + L), the energies by running sums
    size_t N = 1;
    while (N < w + L) N <<= 1;
    std::vector<std::complex<double>> A(N), Bf(N);
    for (size_t i = 0; i < w; ++i) A[i] = x[i];
    for (size_t i = 0; i < w + L && i < n; ++i) Bf[i] = x[i];
    fftc(A, false);
    fftc(Bf, false);
    for (size_t k = 0; k < N; ++k) A[k] = std::conj(A[k]) * Bf[k];
    fftc(A, true);
    double e0 = 0;
    for (size_t i = 0; i < w; ++i) e0 += double(x[i]) * double(x[i]);
    double e1 = e0; // (the window at lag 0, slid along: one sample in, one out)
    std::vector<double> r(L, 0);
    for (size_t lag = 0; lag < L; ++lag) {
        if (lag > 0) { const double out = x[lag - 1], in = x[lag + w - 1]; e1 += in * in - out * out; }
        r[lag] = A[lag].real() / double(N) / std::sqrt(e0 * std::max(e1, 0.0) + 1e-30);
    }
    // the first peak near the best (an octave up is preferred to an octave down when they are close)
    for (long lag = lagMin; lag <= lagMax; ++lag) if (r[size_t(lag)] > best) { best = r[size_t(lag)]; bestLag = double(lag); }
    for (long lag = lagMin; lag <= lagMax; ++lag)
        if (r[size_t(lag)] > 0.9 * best && r[size_t(lag)] >= r[size_t(lag - 1)] && r[size_t(lag)] >= r[size_t(lag + 1)]) { bestLag = double(lag); break; }
    const long L0 = long(bestLag);
    if (L0 > lagMin && L0 < lagMax) { // a parabola through the peak
        const double a = r[size_t(L0 - 1)], b = r[size_t(L0)], c = r[size_t(L0 + 1)], den = a - 2 * b + c;
        if (std::fabs(den) > 1e-12) bestLag = double(L0) + 0.5 * (a - c) / den;
    }
    return bestLag > 0 ? rate / bestLag : 0;
}

std::vector<float> cubeFrame(const float* x, size_t n, double rate, double f0, double t, int pts, double soft) {
    std::vector<float> out(size_t(pts), 0.f);
    if (x == nullptr || n < 8 || f0 <= 0 || pts < 64) return out;
    const int HM = pts / 2 - 1, NP = 4;
    const double P = rate / f0;
    const double start = std::max(0.0, std::min(t * rate, double(n) - NP * P - 40));
    // four periods resampled to NP * pts points (each period pts points), under a Hann window
    const size_t M = size_t(NP * pts);
    std::vector<std::complex<double>> s(M);
    for (size_t i = 0; i < M; ++i) {
        const double p = start + double(i) * P / pts;
        const long k = long(std::floor(p));
        const float f = float(p - double(k));
        auto at = [&](long j) { return j < 0 || size_t(j) >= n ? 0.f : x[size_t(j)]; };
        const double v = cubic(at(k - 1), at(k), at(k + 1), at(k + 2), f);
        s[i] = v * (0.5 - 0.5 * s88m::cos(2 * PI_A * double(i) / double(M)));
    }
    fftc(s, false);
    const int top = int(std::min({ double(HM), 20000 / f0, rate / 2 * 0.95 / f0 }));
    // the harmonics' magnitudes (every NP-th bin), one set of low-peak phases (a quadratic law) for every frame
    std::vector<std::complex<double>> fr(size_t(pts), 0);
    for (int h = 1; h <= HM && h <= top; ++h) {
        // (the size and the turn by the machine's own maths, not the platform's hypot, sine and cosine)
        const double m = s88m::hypot(s[size_t(h * NP)].real(), s[size_t(h * NP)].imag()) * (soft > 0 ? s88m::pow(double(h), -1.1 * soft) : 1.0), ph = -PI_A * double(h) * double(h) / HM;
        fr[size_t(h)] = std::complex<double>(m * s88m::cos(ph), m * s88m::sin(ph));
        fr[size_t(pts - h)] = std::conj(fr[size_t(h)]);
    }
    fftc(fr, true);
    double mx = 0;
    for (int i = 0; i < pts; ++i) mx = std::max(mx, std::fabs(fr[size_t(i)].real()));
    for (int i = 0; i < pts; ++i) out[size_t(i)] = mx > 0 ? float(fr[size_t(i)].real() * 0.95 / mx) : 0.f;
    return out;
}

std::vector<int16_t> cubePcm(const std::vector<std::vector<float>>& frames) {
    std::vector<int16_t> out;
    for (const auto& f : frames) for (float v : f) out.push_back(q16(v));
    return out;
}

WaveSet cubeSet(const Media& m, const std::string& name) {
    if (m.kind != MEDIA_CUBE || !m.cube) return {};
    return cubeWaveSet(name, "CUBE", m.pts, m.dims, *m.cube);
}

} // namespace s88
