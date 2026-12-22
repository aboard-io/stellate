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
} // namespace simd
} // namespace s88
#else
#define S88_SIMD 0
#endif
