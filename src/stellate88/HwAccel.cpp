#include "HwAccel.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <mutex>
#include <vector>

#if defined(S88_USE_ACCELERATE) && defined(__APPLE__) && !defined(__EMSCRIPTEN__)
#include <Accelerate/Accelerate.h>
#define S88_HW_VDSP 1
#else
#define S88_HW_VDSP 0
#endif

namespace s88::hw {

namespace {

constexpr double kTwoPi = 6.283185307179586476925286766559;
constexpr size_t kMinFftSize = 16;
constexpr size_t kMaxFftSize = 65536;

bool validFftSize(size_t n, unsigned& log2n) noexcept {
    if (n < kMinFftSize || n > kMaxFftSize || (n & (n - 1)) != 0) return false;
    unsigned k = 0;
    size_t v = n;
    while (v > 1) {
        v >>= 1;
        ++k;
    }
    log2n = k;
    return true;
}

float magToDb(float mag, float floorDb) noexcept {
    const double safe = std::max(double(mag), 1e-20);
    return std::max(floorDb, float(20.0 * std::log10(safe)));
}

void fillHannWindowed(const float* samples, size_t count, size_t fftSize, float* dst) noexcept {
    const size_t copyCount = std::min(count, fftSize);
    const double invN = 1.0 / double(fftSize);
    for (size_t i = 0; i < copyCount; ++i) {
        const float w = float(0.5 * (1.0 - std::cos(kTwoPi * double(i) * invN)));
        dst[i] = samples[i] * w;
    }
    for (size_t i = copyCount; i < fftSize; ++i) dst[i] = 0.0f;
}

#if S88_HW_VDSP
FFTSetup cachedFftSetup(unsigned log2n) noexcept {
    static std::mutex mu;
    static FFTSetup setups[17] = {};
    if (log2n >= 17) return nullptr;
    const std::lock_guard<std::mutex> lock(mu);
    if (setups[log2n] == nullptr) {
        setups[log2n] = vDSP_create_fftsetup(log2n, kFFTRadix2);
    }
    return setups[log2n];
}
#endif

} // namespace

const char* backendName() noexcept {
#if S88_HW_VDSP
    return "accelerate-vdsp";
#else
    return "portable-cpp";
#endif
}

bool usingAccelerate() noexcept {
#if S88_HW_VDSP
    return true;
#else
    return false;
#endif
}

LevelStats rmsPeakPortable(const float* samples, size_t count) noexcept {
    LevelStats out {};
    if (!samples || count == 0) return out;
    double sumSq = 0.0;
    float peak = 0.0f;
    for (size_t i = 0; i < count; ++i) {
        const float s = samples[i];
        const float a = std::fabs(s);
        if (a > peak) peak = a;
        sumSq += double(s) * double(s);
    }
    out.rms = float(std::sqrt(sumSq / double(count)));
    out.peak = peak;
    return out;
}

LevelStats rmsPeak(const float* samples, size_t count) noexcept {
#if S88_HW_VDSP
    LevelStats out {};
    if (!samples || count == 0) return out;
    float rms = 0.0f;
    float peak = 0.0f;
    vDSP_rmsqv(samples, 1, &rms, vDSP_Length(count));
    vDSP_maxmgv(samples, 1, &peak, vDSP_Length(count));
    out.rms = rms;
    out.peak = peak;
    return out;
#else
    return rmsPeakPortable(samples, count);
#endif
}

float dotProductPortable(const float* a, const float* b, size_t count) noexcept {
    if (!a || !b || count == 0) return 0.0f;
    double sum = 0.0;
    for (size_t i = 0; i < count; ++i) {
        sum += double(a[i]) * double(b[i]);
    }
    return float(sum);
}

float dotProduct(const float* a, const float* b, size_t count) noexcept {
#if S88_HW_VDSP
    if (!a || !b || count == 0) return 0.0f;
    float sum = 0.0f;
    vDSP_dotpr(a, 1, b, 1, &sum, vDSP_Length(count));
    return sum;
#else
    return dotProductPortable(a, b, count);
#endif
}

void convolvePortable(const float* signal, size_t signalLen,
                      const float* ir, size_t irLen,
                      float* out, size_t outLen) noexcept {
    if (!out || outLen == 0) return;
    if (!signal || !ir || signalLen == 0 || irLen == 0) {
        std::fill(out, out + outLen, 0.0f);
        return;
    }
    const size_t fullLen = signalLen + irLen - 1;
    const size_t limit = std::min(outLen, fullLen);
    for (size_t n = 0; n < limit; ++n) {
        const size_t kMin = (n >= signalLen) ? (n - signalLen + 1) : 0;
        const size_t kMax = std::min(n, irLen - 1);
        double acc = 0.0;
        for (size_t k = kMin; k <= kMax; ++k) {
            acc += double(signal[n - k]) * double(ir[k]);
        }
        out[n] = float(acc);
    }
    if (limit < outLen) {
        std::fill(out + limit, out + outLen, 0.0f);
    }
}

void convolve(const float* signal, size_t signalLen,
              const float* ir, size_t irLen,
              float* out, size_t outLen) noexcept {
#if S88_HW_VDSP
    if (!out || outLen == 0) return;
    if (!signal || !ir || signalLen == 0 || irLen == 0) {
        std::fill(out, out + outLen, 0.0f);
        return;
    }
    const float* a = signal;
    size_t aLen = signalLen;
    const float* b = ir;
    size_t bLen = irLen;
    if (aLen < bLen) {
        std::swap(a, b);
        std::swap(aLen, bLen);
    }
    const size_t fullLen = aLen + bLen - 1;
    const size_t limit = std::min(outLen, fullLen);
    const size_t headEnd = std::min(limit, bLen - 1);
    for (size_t n = 0; n < headEnd; ++n) {
        double acc = 0.0;
        for (size_t k = 0; k <= n; ++k) {
            acc += double(a[n - k]) * double(b[k]);
        }
        out[n] = float(acc);
    }
    const size_t midEnd = std::min(limit, aLen);
    if (midEnd > headEnd) {
        const vDSP_Length midCount = vDSP_Length(midEnd - headEnd);
        vDSP_conv(a + (headEnd - (bLen - 1)), 1,
                  b + (bLen - 1), -1,
                  out + headEnd, 1,
                  midCount, vDSP_Length(bLen));
    }
    for (size_t n = std::max(headEnd, midEnd); n < limit; ++n) {
        const size_t kMin = (n >= aLen) ? (n - aLen + 1) : 0;
        const size_t kMax = std::min(n, bLen - 1);
        double acc = 0.0;
        for (size_t k = kMin; k <= kMax; ++k) {
            acc += double(a[n - k]) * double(b[k]);
        }
        out[n] = float(acc);
    }
    if (limit < outLen) {
        std::fill(out + limit, out + outLen, 0.0f);
    }
#else
    convolvePortable(signal, signalLen, ir, irLen, out, outLen);
#endif
}

void fftMagDbPortable(const float* samples, size_t count, size_t fftSize,
                      float* outDb, float floorDb) noexcept {
    unsigned log2n = 0;
    if (!outDb || !validFftSize(fftSize, log2n)) return;
    const size_t numBins = fftSize / 2 + 1;
    if (!samples || count == 0) {
        std::fill(outDb, outDb + numBins, floorDb);
        return;
    }
    std::vector<float> windowed(fftSize, 0.0f);
    fillHannWindowed(samples, count, fftSize, windowed.data());

    std::vector<std::complex<double>> buf(fftSize);
    for (size_t i = 0; i < fftSize; ++i) buf[i] = { double(windowed[i]), 0.0 };

    // Bit-reversal permutation.
    for (size_t i = 1, j = 0; i < fftSize; ++i) {
        size_t bit = fftSize >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(buf[i], buf[j]);
    }

    // Iterative radix-2 Cooley-Tukey forward FFT.
    for (size_t len = 2; len <= fftSize; len <<= 1) {
        const double ang = -kTwoPi / double(len);
        const std::complex<double> wlen(std::cos(ang), std::sin(ang));
        const size_t half = len >> 1;
        for (size_t i = 0; i < fftSize; i += len) {
            std::complex<double> w(1.0, 0.0);
            for (size_t j = 0; j < half; ++j) {
                const std::complex<double> u = buf[i + j];
                const std::complex<double> v = buf[i + j + half] * w;
                buf[i + j] = u + v;
                buf[i + j + half] = u - v;
                w *= wlen;
            }
        }
    }

    const float scaleDcNyq = 2.0f / float(fftSize);
    const float scaleBin = 4.0f / float(fftSize);
    outDb[0] = magToDb(float(std::abs(buf[0].real())) * scaleDcNyq, floorDb);
    for (size_t k = 1; k < fftSize / 2; ++k) {
        const float mag = float(std::hypot(buf[k].real(), buf[k].imag())) * scaleBin;
        outDb[k] = magToDb(mag, floorDb);
    }
    outDb[fftSize / 2] = magToDb(float(std::abs(buf[fftSize / 2].real())) * scaleDcNyq, floorDb);
}

void fftMagDb(const float* samples, size_t count, size_t fftSize,
              float* outDb, float floorDb) noexcept {
#if S88_HW_VDSP
    unsigned log2n = 0;
    if (!outDb || !validFftSize(fftSize, log2n)) return;
    const size_t halfN = fftSize / 2;
    const size_t numBins = halfN + 1;
    if (!samples || count == 0) {
        std::fill(outDb, outDb + numBins, floorDb);
        return;
    }
    FFTSetup setup = cachedFftSetup(log2n);
    if (!setup) {
        fftMagDbPortable(samples, count, fftSize, outDb, floorDb);
        return;
    }

    std::vector<float> windowed(fftSize, 0.0f);
    fillHannWindowed(samples, count, fftSize, windowed.data());

    std::vector<float> realPart(halfN, 0.0f);
    std::vector<float> imagPart(halfN, 0.0f);
    DSPSplitComplex split { realPart.data(), imagPart.data() };
    vDSP_ctoz(reinterpret_cast<const DSPComplex*>(windowed.data()), 2, &split, 1, vDSP_Length(halfN));
    vDSP_fft_zrip(setup, &split, 1, log2n, FFT_FORWARD);

    // vDSP_fft_zrip returns 2 * DFT; cancel that factor in the normalization constants.
    const float scaleDcNyq = 1.0f / float(fftSize);
    const float scaleBin = 2.0f / float(fftSize);
    outDb[0] = magToDb(std::fabs(split.realp[0]) * scaleDcNyq, floorDb);
    for (size_t k = 1; k < halfN; ++k) {
        const float mag = std::hypot(split.realp[k], split.imagp[k]) * scaleBin;
        outDb[k] = magToDb(mag, floorDb);
    }
    outDb[halfN] = magToDb(std::fabs(split.imagp[0]) * scaleDcNyq, floorDb);
#else
    fftMagDbPortable(samples, count, fftSize, outDb, floorDb);
#endif
}

} // namespace s88::hw
