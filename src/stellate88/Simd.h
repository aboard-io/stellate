// The engine's SIMD: four lanes (four voices) per instruction, portably. Clang's vector extensions compile
// to NEON on arm64, SSE2 on x86-64 and WebAssembly SIMD (wasm_simd128, with -msimd128) without an intrinsic in
// sight; a compiler without them (MSVC, GCC) builds S88_SIMD 0 and the engine runs its scalar reference instead.
//
// The arithmetic is written exactly as the scalar reference writes it, expression for expression: the compiler
// fuses multiply-adds by the shape of an expression, the same way for a vector as for a scalar, so the lanes come
// out bit-identical to the reference (tests/s88golden.cpp checks: the golden renders do not move).
#pragma once
#include <cstdint>

#if defined(__clang__) && !defined(S88_NO_SIMD)
#define S88_SIMD 1
namespace s88 {
namespace simd {
typedef float f4 __attribute__((ext_vector_type(4)));
typedef double d4 __attribute__((ext_vector_type(4)));
typedef decltype(f4() < f4()) i4;  // a mask from comparing f4s (all ones: true), and four ints
typedef decltype(d4() < d4()) m4;  // a mask from comparing d4s (the 64-bit integer type of the target)

inline d4 floor(d4 x) { return __builtin_elementwise_floor(x); }
inline d4 abs(d4 x) { return __builtin_elementwise_abs(x); }
inline f4 abs(f4 x) { return __builtin_elementwise_abs(x); }
inline d4 round(d4 x) { return __builtin_elementwise_round(x); } // half away from zero, as std::round
inline d4 sqrt(d4 x) { return __builtin_elementwise_sqrt(x); }
inline f4 sqrt(f4 x) { return __builtin_elementwise_sqrt(x); }
inline f4 tof(d4 x) { return __builtin_convertvector(x, f4); }   // float(x)
inline d4 tod(f4 x) { return __builtin_convertvector(x, d4); }   // double(x)
inline i4 toi(d4 x) { return __builtin_convertvector(x, i4); }   // int(x): towards zero
inline i4 toi(f4 x) { return __builtin_convertvector(x, i4); }
inline f4 tof(i4 x) { return __builtin_convertvector(x, f4); }
inline d4 tod(i4 x) { return __builtin_convertvector(x, d4); }
// the masks' widths, either way
inline m4 wide(i4 m) { return __builtin_convertvector(m, m4); }
inline i4 narrow(m4 m) { return __builtin_convertvector(m, i4); }
// select: m ? a : b, lane by lane (m all ones or all zeros)
inline f4 sel(i4 m, f4 a, f4 b) { return m ? a : b; }
inline d4 sel(m4 m, d4 a, d4 b) { return m ? a : b; }
inline i4 sel(i4 m, i4 a, i4 b) { return m ? a : b; }
inline bool any(i4 m) { return (m[0] | m[1] | m[2] | m[3]) != 0; }
inline bool any(m4 m) { return (m[0] | m[1] | m[2] | m[3]) != 0; }
inline bool all(i4 m) { return (m[0] & m[1] & m[2] & m[3]) != 0; }
inline bool all(m4 m) { return (m[0] & m[1] & m[2] & m[3]) != 0; }
} // namespace simd
} // namespace s88
#else
#define S88_SIMD 0
#include <cmath>
namespace s88 {
namespace simd { // four lanes a lane at a time: what Shaper.h needs, for a compiler without the vector extensions
template <class T> struct four {
    T v[4];
    T operator[](int i) const { return v[i]; }
    T& operator[](int i) { return v[i]; }
};
typedef four<float> f4;
typedef four<double> d4;
typedef four<bool> m4;
#define S88_LANES(R, E) { R r {}; for (int i = 0; i < 4; ++i) r.v[i] = (E); return r; }
#define S88_FOUR(op) \
    template <class T> inline four<T> operator op(four<T> a, four<T> b) S88_LANES(four<T>, a.v[i] op b.v[i]) \
    template <class T> inline four<T> operator op(four<T> a, double b) S88_LANES(four<T>, a.v[i] op T(b)) \
    template <class T> inline four<T> operator op(double a, four<T> b) S88_LANES(four<T>, T(a) op b.v[i])
S88_FOUR(+) S88_FOUR(-) S88_FOUR(*) S88_FOUR(/)
template <class T> inline four<T> operator-(four<T> a) S88_LANES(four<T>, -a.v[i])
template <class T> inline four<T>& operator+=(four<T>& a, four<T> b) { return a = a + b; }
template <class T> inline m4 operator<(four<T> a, double b) S88_LANES(m4, a.v[i] < T(b))
template <class T> inline m4 operator>(four<T> a, double b) S88_LANES(m4, a.v[i] > T(b))
template <class T> inline m4 operator<(four<T> a, four<T> b) S88_LANES(m4, a.v[i] < b.v[i])
template <class T> inline m4 operator>(four<T> a, four<T> b) S88_LANES(m4, a.v[i] > b.v[i])
template <class T> inline four<T> sel(m4 m, four<T> a, four<T> b) S88_LANES(four<T>, m.v[i] ? a.v[i] : b.v[i])
template <class T> inline four<T> abs(four<T> a) S88_LANES(four<T>, std::fabs(a.v[i]))
template <class T> inline four<T> sqrt(four<T> a) S88_LANES(four<T>, std::sqrt(a.v[i]))
inline d4 floor(d4 a) S88_LANES(d4, std::floor(a.v[i]))
inline bool any(m4 a) { return a.v[0] || a.v[1] || a.v[2] || a.v[3]; }
inline bool all(m4 a) { return a.v[0] && a.v[1] && a.v[2] && a.v[3]; }
inline f4 tof(d4 a) S88_LANES(f4, float(a.v[i]))
inline d4 tod(f4 a) S88_LANES(d4, double(a.v[i]))
#undef S88_FOUR
#undef S88_LANES
} // namespace simd
} // namespace s88
#endif
