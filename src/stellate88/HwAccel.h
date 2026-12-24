// Optional native Apple Accelerate (vDSP) fast path for metering, correlation, convolution,
// and display FFT magnitude spectra, with identical portable C++17 fallbacks on non-Apple
// and __EMSCRIPTEN__ targets. Never wired into golden audio voice synthesis paths.
#pragma once
#include <cstddef>

namespace s88::hw {

struct LevelStats {
    float rms = 0.0f;
    float peak = 0.0f;
};

// Active backend identifier ("accelerate-vdsp" or "portable-cpp").
const char* backendName() noexcept;
bool usingAccelerate() noexcept;

// Computes RMS amplitude and absolute peak amplitude of `samples[0..count-1]`.
LevelStats rmsPeak(const float* samples, size_t count) noexcept;
LevelStats rmsPeakPortable(const float* samples, size_t count) noexcept;

// Computes sum_{i=0}^{count-1} a[i] * b[i].
float dotProduct(const float* a, const float* b, size_t count) noexcept;
float dotProductPortable(const float* a, const float* b, size_t count) noexcept;

// Computes linear convolution out[n] = sum_k signal[n-k] * ir[k] for 0 <= n < outLen.
// Zero-pads beyond signalLen + irLen - 1. Buffers must not alias `out`.
void convolve(const float* signal, size_t signalLen,
              const float* ir, size_t irLen,
              float* out, size_t outLen) noexcept;
void convolvePortable(const float* signal, size_t signalLen,
                      const float* ir, size_t irLen,
                      float* out, size_t outLen) noexcept;

// Computes periodic-Hann-windowed FFT magnitude spectrum in dBFS (0 dB = unit bin-centered sine)
// across `fftSize / 2 + 1` bins (DC through Nyquist inclusive).
// `fftSize` must be a power of 2 in [16, 65536]. Zero-pads when `count < fftSize`.
// Offline / UI display helper (may cache FFTSetup and allocate a temporary work buffer).
void fftMagDb(const float* samples, size_t count, size_t fftSize,
              float* outDb, float floorDb = -120.0f) noexcept;
void fftMagDbPortable(const float* samples, size_t count, size_t fftSize,
                      float* outDb, float floorDb = -120.0f) noexcept;

} // namespace s88::hw
