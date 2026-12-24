// Shared complex FFT wrapper built on PocketFFT C (third_party/pocketfft, BSD-3-Clause).
// Forward transform uses exp(-2*pi*i*k*j/n); inverse uses exp(+2*pi*i*k*j/n).
// Pass scaleInverse = true to multiply inverse output by 1/n, or false for unscaled inverse.
#pragma once
#include <complex>
#include <cstddef>
#include <vector>

extern "C" {
#include "../../third_party/pocketfft/pocketfft.h"
}

namespace s88 {

// RAII pre-allocated PocketFFT plan plus reusable work and scratch buffers.
// For powers of two and smooth lengths (prime factors <= 11), run() performs zero heap allocations.
// Instances are not concurrently re-entrant on the same FftPlan object; use one per processor/thread.
struct FftPlan {
    int n = 0;
    cfft_plan plan = nullptr;
    mutable std::vector<double> work;    // 2 * n interleaved [re0, im0, ...]
    mutable std::vector<double> scratch; // 2 * n scratch for PocketFFT pass_all_s

    FftPlan() = default;
    explicit FftPlan(int size) { init(size); }
    ~FftPlan() { reset(); }

    FftPlan(const FftPlan&) = delete;
    FftPlan& operator=(const FftPlan&) = delete;

    FftPlan(FftPlan&& o) noexcept
        : n(o.n), plan(o.plan), work(std::move(o.work)), scratch(std::move(o.scratch)) {
        o.n = 0;
        o.plan = nullptr;
    }
    FftPlan& operator=(FftPlan&& o) noexcept {
        if (this != &o) {
            reset();
            n = o.n;
            plan = o.plan;
            work = std::move(o.work);
            scratch = std::move(o.scratch);
            o.n = 0;
            o.plan = nullptr;
        }
        return *this;
    }

    void reset() noexcept {
        if (plan != nullptr) {
            destroy_cfft_plan(plan);
            plan = nullptr;
        }
        n = 0;
        work.clear();
        scratch.clear();
    }

    bool init(int size) {
        if (size <= 0) {
            reset();
            return false;
        }
        if (plan != nullptr && n == size) return true;
        reset();
        plan = make_cfft_plan(size_t(size));
        if (plan == nullptr) return false;
        n = size;
        work.assign(size_t(size) * 2, 0.0);
        scratch.assign(size_t(size) * 2, 0.0);
        return true;
    }

    bool valid() const noexcept { return plan != nullptr && n > 0; }

    void runInterleaved(double* data, bool inverse, bool scaleInverse) const noexcept {
        if (plan == nullptr || n <= 0 || data == nullptr) return;
        const double fct = (inverse && scaleInverse) ? (1.0 / double(n)) : 1.0;
        const int rc = inverse
            ? cfft_backward_scratch(plan, data, fct, scratch.data())
            : cfft_forward_scratch(plan, data, 1.0, scratch.data());
        (void)rc;
    }

    void run(double* re, double* im, bool inverse, bool scaleInverse = false) const noexcept {
        if (plan == nullptr || n <= 0 || re == nullptr || im == nullptr) return;
        for (int i = 0; i < n; ++i) {
            work[size_t(i) * 2] = re[i];
            work[size_t(i) * 2 + 1] = im[i];
        }
        runInterleaved(work.data(), inverse, scaleInverse);
        for (int i = 0; i < n; ++i) {
            re[i] = work[size_t(i) * 2];
            im[i] = work[size_t(i) * 2 + 1];
        }
    }

    void run(float* re, float* im, bool inverse, bool scaleInverse = false) const noexcept {
        if (plan == nullptr || n <= 0 || re == nullptr || im == nullptr) return;
        for (int i = 0; i < n; ++i) {
            work[size_t(i) * 2] = double(re[i]);
            work[size_t(i) * 2 + 1] = double(im[i]);
        }
        runInterleaved(work.data(), inverse, scaleInverse);
        for (int i = 0; i < n; ++i) {
            re[i] = float(work[size_t(i) * 2]);
            im[i] = float(work[size_t(i) * 2 + 1]);
        }
    }

    void run(std::vector<std::complex<double>>& a, bool inverse, bool scaleInverse = false) const noexcept {
        if (plan == nullptr || n <= 0 || int(a.size()) != n) return;
        for (int i = 0; i < n; ++i) {
            work[size_t(i) * 2] = a[size_t(i)].real();
            work[size_t(i) * 2 + 1] = a[size_t(i)].imag();
        }
        runInterleaved(work.data(), inverse, scaleInverse);
        for (int i = 0; i < n; ++i) {
            a[size_t(i)] = std::complex<double>(work[size_t(i) * 2], work[size_t(i) * 2 + 1]);
        }
    }
};

inline void fftComplex(std::vector<std::complex<double>>& a, bool inverse, bool scaleInverse = false) {
    if (a.size() <= 1) return;
    FftPlan p(int(a.size()));
    p.run(a, inverse, scaleInverse);
}

inline void fftComplex(float* re, float* im, int n, bool inverse, bool scaleInverse = false) {
    if (re == nullptr || im == nullptr || n <= 1) return;
    FftPlan p(n);
    p.run(re, im, inverse, scaleInverse);
}

} // namespace s88
