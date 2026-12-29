// STELLATE 88 — Shared Headless C++17 Test Kit
// Modeled on Surge XT (surge-testrunner) and Shortcircuit XT (scxt-test):
// zero external dependencies, section filtering, optional JSON summary,
// opt-in thread-local RT allocation guard, and standard DSP fixtures/metrics.
#pragma once

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <new>
#include <string>
#include <vector>

namespace s88test {

constexpr double kPi = 3.14159265358979323846;

// ---------------------------------------------------------------------------
// Opt-in Real-Time Allocation Guard
// Compile a test binary with -DS88_TEST_RT_ALLOC_GUARD to count every heap
// allocation/deallocation executed inside ScopedNoAlloc on the current thread.
// ---------------------------------------------------------------------------
struct RtAllocState {
    int depth = 0;
    size_t allocs = 0;
    size_t frees = 0;
    size_t bytes = 0;
};

inline RtAllocState& rtAllocState() {
    thread_local RtAllocState st;
    return st;
}

// Include worker callbacks in a dedicated render window. Concurrent control
// traffic (the stress test) uses the thread-local guard instead.
inline std::atomic<int> allThreads {0};
inline std::atomic<size_t> totalAllocs {0}, totalFrees {0}, totalBytes {0};

class ScopedNoAlloc {
public:
    explicit ScopedNoAlloc(bool workers = false) : all(workers) {
        if (all) {
            startAllocs_ = totalAllocs.load();
            startFrees_ = totalFrees.load();
            startBytes_ = totalBytes.load();
            ++allThreads;
            return;
        }
        auto& st = rtAllocState();
        startAllocs_ = st.allocs;
        startFrees_ = st.frees;
        startBytes_ = st.bytes;
        ++st.depth;
    }
    ~ScopedNoAlloc() {
        if (all) { --allThreads; return; }
        auto& st = rtAllocState();
        if (st.depth > 0) --st.depth;
    }
    ScopedNoAlloc(const ScopedNoAlloc&) = delete;
    ScopedNoAlloc& operator=(const ScopedNoAlloc&) = delete;

    size_t allocCount() const { return (all ? totalAllocs.load() : rtAllocState().allocs) - startAllocs_; }
    size_t freeCount() const { return (all ? totalFrees.load() : rtAllocState().frees) - startFrees_; }
    size_t allocBytes() const { return (all ? totalBytes.load() : rtAllocState().bytes) - startBytes_; }

private:
    bool all;
    size_t startAllocs_ = 0;
    size_t startFrees_ = 0;
    size_t startBytes_ = 0;
};

#ifdef S88_TEST_RT_ALLOC_GUARD
inline void recordAlloc(size_t n) noexcept {
    if (allThreads.load()) { ++totalAllocs; totalBytes += n; }
    auto& st = rtAllocState();
    if (st.depth > 0) {
        ++st.allocs;
        st.bytes += n;
    }
}
inline void recordFree() noexcept {
    if (allThreads.load()) ++totalFrees;
    auto& st = rtAllocState();
    if (st.depth > 0) {
        ++st.frees;
    }
}
inline constexpr bool kRtAllocGuardEnabled = true;
#else
inline constexpr bool kRtAllocGuardEnabled = false;
#endif

// ---------------------------------------------------------------------------
// Stereo buffer & standard DSP fixtures / metrics
// ---------------------------------------------------------------------------
struct Stereo {
    std::vector<float> L;
    std::vector<float> R;
    size_t size() const { return L.size(); }
};

inline Stereo silence(size_t n) {
    return { std::vector<float>(n, 0.f), std::vector<float>(n, 0.f) };
}

inline Stereo impulse(size_t n, float amp = 1.0f, size_t at = 0) {
    Stereo s = silence(n);
    if (at < n) s.L[at] = s.R[at] = amp;
    return s;
}

inline Stereo dcSignal(size_t n, float amp = 0.25f) {
    return { std::vector<float>(n, amp), std::vector<float>(n, amp) };
}

inline Stereo sineTone(size_t n, double sr, double hz, float amp = 0.25f) {
    Stereo s = silence(n);
    for (size_t i = 0; i < n; ++i) {
        const float v = float(amp * std::sin(2.0 * kPi * hz * double(i) / sr));
        s.L[i] = v;
        s.R[i] = v;
    }
    return s;
}

inline Stereo whiteNoise(size_t n, float amp = 0.25f, uint32_t seed = 0x13579BDFu) {
    Stereo s = silence(n);
    uint32_t r = seed;
    for (size_t i = 0; i < n; ++i) {
        r = r * 1664525u + 1013904223u;
        const float x = (float(int32_t(r)) / 2147483648.f) * amp;
        r = r * 1664525u + 1013904223u;
        const float y = (float(int32_t(r)) / 2147483648.f) * amp;
        s.L[i] = x;
        s.R[i] = y;
    }
    return s;
}

inline Stereo subnormalNoise(size_t n, float amp = 1e-30f, uint32_t seed = 0x2468ACE1u) {
    return whiteNoise(n, amp, seed);
}

inline bool allFinite(const std::vector<float>& v) {
    for (float x : v) {
        if (!std::isfinite(x)) return false;
    }
    return true;
}

inline bool allFinite(const Stereo& s) {
    return allFinite(s.L) && allFinite(s.R);
}

inline double maxPeak(const std::vector<float>& v) {
    double m = 0.0;
    for (float x : v) {
        if (std::isfinite(x)) m = std::max(m, double(std::fabs(x)));
    }
    return m;
}

inline double maxPeak(const Stereo& s) {
    return std::max(maxPeak(s.L), maxPeak(s.R));
}

inline double rms(const std::vector<float>& v, size_t from = 0, size_t to = ~size_t(0)) {
    const size_t end = std::min(to, v.size());
    if (from >= end) return 0.0;
    double sum = 0.0;
    for (size_t i = from; i < end; ++i) sum += double(v[i]) * double(v[i]);
    return std::sqrt(sum / double(end - from));
}

inline double rmsDb(const Stereo& s, size_t from = 0, size_t to = ~size_t(0)) {
    const size_t end = std::min(to, std::min(s.L.size(), s.R.size()));
    if (from >= end) return -300.0;
    double sum = 0.0;
    for (size_t i = from; i < end; ++i) {
        sum += double(s.L[i]) * double(s.L[i]) + double(s.R[i]) * double(s.R[i]);
    }
    const double r = std::sqrt(sum / (2.0 * double(end - from)));
    return 20.0 * std::log10(std::max(1e-15, r));
}

inline double maxAbsDiff(const std::vector<float>& a, const std::vector<float>& b) {
    const size_t n = std::min(a.size(), b.size());
    double m = 0.0;
    for (size_t i = 0; i < n; ++i) {
        const double d = std::fabs(double(a[i]) - double(b[i]));
        if (d > m) m = d;
    }
    return m;
}

inline double maxAbsDiff(const Stereo& a, const Stereo& b) {
    return std::max(maxAbsDiff(a.L, b.L), maxAbsDiff(a.R, b.R));
}

inline bool bitIdentical(const std::vector<float>& a, const std::vector<float>& b) {
    if (a.size() != b.size()) return false;
    return a.empty() || std::memcmp(a.data(), b.data(), a.size() * sizeof(float)) == 0;
}

inline bool bitIdentical(const Stereo& a, const Stereo& b) {
    return bitIdentical(a.L, b.L) && bitIdentical(a.R, b.R);
}

inline uint64_t fnv1aHash(const float* data, size_t count, uint64_t seed = 14695981039346656037ull) {
    uint64_t h = seed;
    const auto* bytes = reinterpret_cast<const uint8_t*>(data);
    const size_t n = count * sizeof(float);
    for (size_t i = 0; i < n; ++i) {
        h ^= bytes[i];
        h *= 1099511628211ull;
    }
    return h;
}

inline std::string jsonEscape(const std::string& s) {
    std::string out;
    out.reserve(s.size() + 4);
    for (char c : s) {
        if (c == '\\' || c == '"') { out.push_back('\\'); out.push_back(c); }
        else if (c == '\n') out += "\\n";
        else if (c == '\r') out += "\\r";
        else if (c == '\t') out += "\\t";
        else out.push_back(c);
    }
    return out;
}

// ---------------------------------------------------------------------------
// Test suite runner with --list, --filter <substr>, and --json
// ---------------------------------------------------------------------------
struct SectionResult {
    std::string name;
    int passed = 0;
    int failed = 0;
    double ms = 0.0;
};

class Suite {
public:
    explicit Suite(std::string title) : title_(std::move(title)) {}

    using Fn = std::function<void(Suite&)>;

    void add(std::string name, Fn fn) {
        cases_.push_back({ std::move(name), std::move(fn) });
    }

    bool check(bool ok, const std::string& what) {
        if (ok) {
            ++curPassed_;
        } else {
            ++curFailed_;
            ++totalFailed_;
            if (!jsonMode_) std::printf("FAIL [%s] %s\n", curSection_.c_str(), what.c_str());
        }
        return ok;
    }

    void ok(const std::string& what) {
        ++curPassed_;
        if (!jsonMode_) std::printf("ok   [%s] %s\n", curSection_.c_str(), what.c_str());
    }

    int failures() const { return totalFailed_; }

    int run(int argc, char** argv) {
        bool listOnly = false;
        std::string filter;
        jsonMode_ = false;
        for (int i = 1; i < argc; ++i) {
            const std::string a = argv[i];
            if (a == "--list") listOnly = true;
            else if (a == "--json") jsonMode_ = true;
            else if (a == "--filter" && i + 1 < argc) filter = argv[++i];
            else if (a.rfind("--filter=", 0) == 0) filter = a.substr(9);
        }
        if (listOnly) {
            for (const auto& c : cases_) std::printf("%s\n", c.name.c_str());
            return 0;
        }
        std::vector<SectionResult> results;
        const auto tAll0 = std::chrono::steady_clock::now();
        int totalPassed = 0;
        totalFailed_ = 0;
        for (const auto& c : cases_) {
            if (!filter.empty() && c.name.find(filter) == std::string::npos) continue;
            curSection_ = c.name;
            curPassed_ = 0;
            curFailed_ = 0;
            const auto t0 = std::chrono::steady_clock::now();
            c.fn(*this);
            const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
            totalPassed += curPassed_;
            results.push_back({ c.name, curPassed_, curFailed_, ms });
            if (!jsonMode_) {
                std::printf("%s %-36s (%d passed, %d failed, %.1f ms)\n",
                            curFailed_ == 0 ? "PASS" : "FAIL", c.name.c_str(), curPassed_, curFailed_, ms);
            }
        }
        const double totalMs = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - tAll0).count();
        if (jsonMode_) {
            std::printf("{\"suite\":\"%s\",\"passed\":%d,\"failed\":%d,\"ms\":%.2f,\"sections\":[",
                        jsonEscape(title_).c_str(), totalPassed, totalFailed_, totalMs);
            for (size_t i = 0; i < results.size(); ++i) {
                if (i) std::printf(",");
                std::printf("{\"name\":\"%s\",\"passed\":%d,\"failed\":%d,\"ms\":%.2f}",
                            jsonEscape(results[i].name).c_str(), results[i].passed, results[i].failed, results[i].ms);
            }
            std::printf("]}\n");
        } else {
            std::printf("---- %s: %d passed, %d failed (%.1f ms) ----\n",
                        title_.c_str(), totalPassed, totalFailed_, totalMs);
        }
        return totalFailed_ == 0 ? 0 : 1;
    }

private:
    struct Case { std::string name; Fn fn; };
    std::string title_;
    std::string curSection_;
    std::vector<Case> cases_;
    int curPassed_ = 0;
    int curFailed_ = 0;
    int totalFailed_ = 0;
    bool jsonMode_ = false;
};

} // namespace s88test

// Global operator new/delete overrides when S88_TEST_RT_ALLOC_GUARD is enabled.
// Define S88_TEST_RT_ALLOC_GUARD_IMPL in exactly one translation unit per binary.
#if defined(S88_TEST_RT_ALLOC_GUARD) && defined(S88_TEST_RT_ALLOC_GUARD_IMPL)
// Call through to the allocator directly from new/delete to count each
// operation once even when the executable also intercepts C calls.
#if defined(S88_WRAP_MALLOC)
extern "C" {
void* __real_malloc(size_t);
void* __real_calloc(size_t, size_t);
void* __real_realloc(void*, size_t);
void __real_free(void*);
}
#elif defined(S88_TEST_WRAP_DARWIN)
#include <malloc/malloc.h>
#endif

namespace s88test {
static void* allocate(size_t n) noexcept {
    recordAlloc(n);
#if defined(S88_WRAP_MALLOC)
    return __real_malloc(n ? n : 1);
#elif defined(S88_TEST_WRAP_DARWIN)
    return malloc_zone_malloc(malloc_default_zone(), n ? n : 1);
#else
    return std::malloc(n ? n : 1);
#endif
}
static void release(void* p) noexcept {
    if (!p) return;
    recordFree();
#if defined(S88_WRAP_MALLOC)
    __real_free(p);
#elif defined(S88_TEST_WRAP_DARWIN)
    malloc_zone_free(malloc_zone_from_ptr(p), p);
#else
    std::free(p);
#endif
}
static void* aligned(size_t n, std::align_val_t a) noexcept {
    recordAlloc(n);
#ifdef _WIN32
    return _aligned_malloc(n ? n : 1, size_t(a));
#else
    void* p = nullptr;
    return posix_memalign(&p, std::max(sizeof(void*), size_t(a)), n ? n : 1) ? nullptr : p;
#endif
}
static void releaseAligned(void* p) noexcept {
#ifdef _WIN32
    if (p) recordFree();
    _aligned_free(p);
#else
    release(p);
#endif
}
} // namespace s88test

#if defined(S88_WRAP_MALLOC) || defined(S88_TEST_WRAP_DARWIN)
#ifdef S88_WRAP_MALLOC
#define S88_C_HEAP(name) __wrap_##name
#else
#define S88_C_HEAP(name) name
#endif
extern "C" {
void* S88_C_HEAP(malloc)(size_t n) { return s88test::allocate(n); }
void S88_C_HEAP(free)(void* p) { s88test::release(p); }
void* S88_C_HEAP(calloc)(size_t n, size_t size) {
    s88test::recordAlloc(n * size);
#ifdef S88_WRAP_MALLOC
    return __real_calloc(n, size);
#else
    return malloc_zone_calloc(malloc_default_zone(), n, size);
#endif
}
void* S88_C_HEAP(realloc)(void* p, size_t n) {
#ifdef S88_WRAP_MALLOC
    void* result = __real_realloc(p, n);
#else
    void* result = malloc_zone_realloc(p ? malloc_zone_from_ptr(p) : malloc_default_zone(), p, n);
#endif
    if (p && (result || !n)) s88test::recordFree();
    if (result) s88test::recordAlloc(n);
    return result;
}
}
#undef S88_C_HEAP
#endif

void* operator new(std::size_t n) {
    if (auto* p = s88test::allocate(n)) return p;
    throw std::bad_alloc();
}
void* operator new[](std::size_t n) { return ::operator new(n); }
void* operator new(std::size_t n, const std::nothrow_t&) noexcept { return s88test::allocate(n); }
void* operator new[](std::size_t n, const std::nothrow_t&) noexcept { return s88test::allocate(n); }
void* operator new(std::size_t n, std::align_val_t a) {
    if (auto* p = s88test::aligned(n, a)) return p;
    throw std::bad_alloc();
}
void* operator new[](std::size_t n, std::align_val_t a) { return ::operator new(n, a); }
void* operator new(std::size_t n, std::align_val_t a, const std::nothrow_t&) noexcept { return s88test::aligned(n, a); }
void* operator new[](std::size_t n, std::align_val_t a, const std::nothrow_t&) noexcept { return s88test::aligned(n, a); }
void operator delete(void* p) noexcept { s88test::release(p); }
void operator delete[](void* p) noexcept { s88test::release(p); }
void operator delete(void* p, std::size_t) noexcept { s88test::release(p); }
void operator delete[](void* p, std::size_t) noexcept { s88test::release(p); }
void operator delete(void* p, const std::nothrow_t&) noexcept { s88test::release(p); }
void operator delete[](void* p, const std::nothrow_t&) noexcept { s88test::release(p); }
void operator delete(void* p, std::align_val_t) noexcept { s88test::releaseAligned(p); }
void operator delete[](void* p, std::align_val_t) noexcept { s88test::releaseAligned(p); }
void operator delete(void* p, std::size_t, std::align_val_t) noexcept { s88test::releaseAligned(p); }
void operator delete[](void* p, std::size_t, std::align_val_t) noexcept { s88test::releaseAligned(p); }
void operator delete(void* p, std::align_val_t, const std::nothrow_t&) noexcept { s88test::releaseAligned(p); }
void operator delete[](void* p, std::align_val_t, const std::nothrow_t&) noexcept { s88test::releaseAligned(p); }
#endif
