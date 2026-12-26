// A recording's frames as they are kept: 16 bits each, a companded byte, or floats (what a crossfade made). They were
// all turned to floats when they came in, to two or four times their size; now a frame is turned where it is read, and
// is the same float to the last bit: a 16-bit number over 32768 is exact in a float.
#pragma once
#include "Simd.h"
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <utility>
#include <vector>

namespace s88 {

// where frames are and how to read them: what a voice holds for a block. It owns nothing
class FrameRef {
public:
    enum Kind : uint8_t {
        FLOATS,
        ROM16,  // over 32768: a library's
        MADE16, // over 32767: the machine's own (Bank::addSample, a codec's)
        BYTES   // each byte's float in a table of 256
    };
    FrameRef() = default;
    FrameRef(const float* d) : at(d) {}
    FrameRef(const int16_t* d, Kind k) : at(d), kind(k) {}
    FrameRef(const uint8_t* d, const float* t) : at(d), table(t), kind(BYTES) {}
    explicit operator bool() const { return at != nullptr; }

    float operator[](size_t i) const {
        switch (kind) {
        case ROM16: return float(shorts()[i]) * (1.f / 32768);
        case MADE16: return made(shorts()[i]);
        case BYTES: return table[bytes()[i]];
        default: return floats()[i];
        }
    }
    // N frames in a row (a multiple of four), from i on: one look at how they are kept, and four at a time
    template <int N> void run(size_t i, float* out) const {
        switch (kind) {
        case ROM16: for (int k = 0; k < N; k += 4) rom4(shorts() + i + k, out + k); break;
        case MADE16: for (int k = 0; k < N; k += 4) made4(shorts() + i + k, out + k); break;
        case BYTES: { const uint8_t* q = bytes() + i; for (int k = 0; k < N; ++k) out[k] = table[q[k]]; break; }
        default: std::memcpy(out, floats() + i, N * sizeof(float));
        }
    }

private:
    const float* floats() const { return static_cast<const float*>(at); }
    const int16_t* shorts() const { return static_cast<const int16_t*>(at); }
    const uint8_t* bytes() const { return static_cast<const uint8_t*>(at); }
    static float made(int16_t x) { return float(double(x) * (1.0 / 32767)); } // (as x / 32767 for every x; in floats alone 1536 of them are a bit out)
#if S88_SIMD
    typedef int16_t s4 __attribute__((ext_vector_type(4)));
    static void rom4(const int16_t* q, float* out) { s4 x; std::memcpy(&x, q, 8); const simd::f4 y = __builtin_convertvector(x, simd::f4) * (1.f / 32768); std::memcpy(out, &y, 16); }
    static void made4(const int16_t* q, float* out) { s4 x; std::memcpy(&x, q, 8); const simd::f4 y = simd::tof(__builtin_convertvector(x, simd::d4) * (1.0 / 32767)); std::memcpy(out, &y, 16); }
#else
    static void rom4(const int16_t* q, float* out) { for (int k = 0; k < 4; ++k) out[k] = float(q[k]) * (1.f / 32768); }
    static void made4(const int16_t* q, float* out) { for (int k = 0; k < 4; ++k) out[k] = made(q[k]); }
#endif
    const void* at = nullptr;
    const float* table = nullptr;
    Kind kind = FLOATS;
};

// the frames themselves, shared by every copy of a sample
class Frames {
public:
    explicit Frames(std::vector<float> x) : f(std::move(x)), ref(f.data()), n(f.size()) {}
    Frames(std::vector<int16_t> x, FrameRef::Kind k) : s(std::move(x)), ref(s.data(), k), n(s.size()) {}
    Frames(std::vector<uint8_t> x, const float* t) : b(std::move(x)), ref(b.data(), t), n(b.size()) {}
    Frames(Frames&&) = default; // (a vector moved keeps its place; a copy would not)
    Frames(const Frames&) = delete;
    Frames& operator=(const Frames&) = delete;
    size_t size() const { return n; }
    bool empty() const { return n == 0; }
    size_t bytes() const { return f.size() * 4 + s.size() * 2 + b.size(); }
    FrameRef data() const { return ref; }
    float operator[](size_t i) const { return ref[i]; }
    struct Iter {
        FrameRef d; size_t i;
        float operator*() const { return d[i]; }
        Iter& operator++() { ++i; return *this; }
        bool operator!=(const Iter& o) const { return i != o.i; }
    };
    Iter begin() const { return { ref, 0 }; }
    Iter end() const { return { ref, n }; }
    std::vector<float> floats() const {
        std::vector<float> x(n);
        for (size_t i = 0; i < n; ++i) x[i] = ref[i];
        return x;
    }
    bool operator==(const Frames& o) const { return floats() == o.floats(); }

private:
    std::vector<float> f;
    std::vector<int16_t> s;
    std::vector<uint8_t> b;
    FrameRef ref;
    size_t n = 0;
};

} // namespace s88
