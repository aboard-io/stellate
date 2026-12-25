// The engine's maths: musl's sin, exp, pow and the rest (third_party/musl-math, MIT), the same code in the plugin
// and in the browser, so both compute every value alike, bit for bit (ENGINE-REVIEW change 10). Use s88m::sin where
// std::sin would be: the same overloads (float in, float out; double or an integer in, double out). sqrt, fabs, floor,
// fmod and the rest that IEEE rounds exactly stay std::.
#pragma once
#include <complex>
#include <type_traits>

extern "C" {
double s88m_sin(double); float s88m_sinf(float);
double s88m_cos(double); float s88m_cosf(float);
double s88m_tan(double); float s88m_tanf(float);
double s88m_exp(double); float s88m_expf(float);
double s88m_exp2(double); float s88m_exp2f(float);
double s88m_expm1(double); float s88m_expm1f(float);
double s88m_log(double); float s88m_logf(float);
double s88m_log2(double); float s88m_log2f(float);
double s88m_log10(double); float s88m_log10f(float);
double s88m_log1p(double); float s88m_log1pf(float);
double s88m_tanh(double); float s88m_tanhf(float);
double s88m_sinh(double); float s88m_sinhf(float);
double s88m_cosh(double); float s88m_coshf(float);
double s88m_atan(double); float s88m_atanf(float);
double s88m_asin(double); float s88m_asinf(float);
double s88m_pow(double, double); float s88m_powf(float, float);
double s88m_atan2(double, double); float s88m_atan2f(float, float);
double s88m_hypot(double, double); float s88m_hypotf(float, float);
}

namespace s88m {
inline float sin(float x) { return s88m_sinf(x); }
inline double sin(double x) { return s88m_sin(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double sin(T x) { return s88m_sin(double(x)); }
inline float cos(float x) { return s88m_cosf(x); }
inline double cos(double x) { return s88m_cos(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double cos(T x) { return s88m_cos(double(x)); }
inline float tan(float x) { return s88m_tanf(x); }
inline double tan(double x) { return s88m_tan(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double tan(T x) { return s88m_tan(double(x)); }
inline float exp(float x) { return s88m_expf(x); }
inline double exp(double x) { return s88m_exp(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double exp(T x) { return s88m_exp(double(x)); }
inline float exp2(float x) { return s88m_exp2f(x); }
inline double exp2(double x) { return s88m_exp2(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double exp2(T x) { return s88m_exp2(double(x)); }
inline float expm1(float x) { return s88m_expm1f(x); }
inline double expm1(double x) { return s88m_expm1(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double expm1(T x) { return s88m_expm1(double(x)); }
inline float log(float x) { return s88m_logf(x); }
inline double log(double x) { return s88m_log(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double log(T x) { return s88m_log(double(x)); }
inline float log2(float x) { return s88m_log2f(x); }
inline double log2(double x) { return s88m_log2(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double log2(T x) { return s88m_log2(double(x)); }
inline float log10(float x) { return s88m_log10f(x); }
inline double log10(double x) { return s88m_log10(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double log10(T x) { return s88m_log10(double(x)); }
inline float log1p(float x) { return s88m_log1pf(x); }
inline double log1p(double x) { return s88m_log1p(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double log1p(T x) { return s88m_log1p(double(x)); }
inline float tanh(float x) { return s88m_tanhf(x); }
inline double tanh(double x) { return s88m_tanh(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double tanh(T x) { return s88m_tanh(double(x)); }
inline float sinh(float x) { return s88m_sinhf(x); }
inline double sinh(double x) { return s88m_sinh(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double sinh(T x) { return s88m_sinh(double(x)); }
inline float cosh(float x) { return s88m_coshf(x); }
inline double cosh(double x) { return s88m_cosh(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double cosh(T x) { return s88m_cosh(double(x)); }
inline float atan(float x) { return s88m_atanf(x); }
inline double atan(double x) { return s88m_atan(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double atan(T x) { return s88m_atan(double(x)); }
inline float asin(float x) { return s88m_asinf(x); }
inline double asin(double x) { return s88m_asin(x); }
template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0> inline double asin(T x) { return s88m_asin(double(x)); }
inline float pow(float a, float b) { return s88m_powf(a, b); }
inline double pow(double a, double b) { return s88m_pow(a, b); }
template <class A, class B, std::enable_if_t<std::is_arithmetic_v<A> && std::is_arithmetic_v<B>, int> = 0>
inline double pow(A a, B b) { return s88m_pow(double(a), double(b)); }
inline float atan2(float a, float b) { return s88m_atan2f(a, b); }
inline double atan2(double a, double b) { return s88m_atan2(a, b); }
template <class A, class B, std::enable_if_t<std::is_arithmetic_v<A> && std::is_arithmetic_v<B>, int> = 0>
inline double atan2(A a, B b) { return s88m_atan2(double(a), double(b)); }
inline float hypot(float a, float b) { return s88m_hypotf(a, b); }
inline double hypot(double a, double b) { return s88m_hypot(a, b); }
template <class A, class B, std::enable_if_t<std::is_arithmetic_v<A> && std::is_arithmetic_v<B>, int> = 0>
inline double hypot(A a, B b) { return s88m_hypot(double(a), double(b)); }
inline std::complex<double> polar(double r, double a) { return { r * cos(a), r * sin(a) }; }
} // namespace s88m
