// A number as printf's "%.4g" writes it (or %.6g, or %.3f), to the last letter, without printf: the status is two thousand of them,
// thirty times a second, on the audio's own thread. One that lies too near the middle of two texts for a double to tell,
// or is out of the ordinary, printf writes as it always did.
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>

namespace s88::text {

constexpr double TENS[] = { 1e0, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14, 1e15, 1e16, 1e17, 1e18, 1e19, 1e20, 1e21, 1e22, // (exact, to here)
    1e23, 1e24, 1e25, 1e26, 1e27, 1e28, 1e29, 1e30, 1e31, 1e32, 1e33, 1e34, 1e35, 1e36, 1e37, 1e38, 1e39, 1e40, 1e41, 1e42, 1e43, 1e44, 1e45, 1e46, 1e47, 1e48, 1e49, 1e50 };

// a whole number that is not negative: its digits at `to`, the place after them returned
inline char* whole(char* to, uint64_t n) {
    char back[20];
    int k = 0;
    do { back[k++] = char('0' + n % 10); n /= 10; } while (n != 0);
    while (k > 0) *to++ = back[--k];
    return to;
}
// x to the nearest whole number, or -1: too near a half to say
inline int64_t nearest(double x) {
    const int64_t n = int64_t(x);
    const double f = x - double(n);
    return std::fabs(f - 0.5) < 1e-4 ? -1 : f > 0.5 ? n + 1 : n;
}

// "%.<digits>g", for 1 to 10 digits. `to` has room for 32; the end of the text returned
inline char* general(char* to, double v, int digits) {
    const auto printed = [&] { return to + std::snprintf(to, 32, "%.*g", digits, v); };
    const double a = std::fabs(v);
    if (a == 0) { if (std::signbit(v)) *to++ = '-'; *to++ = '0'; return to; }
    if (!(a > 1e-38 && a < 1e15)) return printed();
    int e = 0;
    std::frexp(a, &e);
    int ten = int(std::floor((e - 1) * 0.30102999566398120)); // (the power of ten of its first digit, or one less)
    const auto scaled = [&] { const int k = digits - 1 - ten; return k >= 0 ? a * TENS[k] : a / TENS[-k]; };
    double x = scaled();
    if (x >= TENS[digits]) { ++ten; x = scaled(); }
    int64_t n = nearest(x);
    if (n < 0) return printed();
    if (n >= int64_t(TENS[digits])) { n /= 10; ++ten; }
    int have = digits;
    while (have > 1 && n % 10 == 0) { n /= 10; --have; }
    char d[20];
    whole(d, uint64_t(n));
    if (std::signbit(v)) *to++ = '-';
    if (ten < -4 || ten >= digits) { // 1.234e-05
        *to++ = d[0];
        if (have > 1) { *to++ = '.'; std::memcpy(to, d + 1, size_t(have - 1)); to += have - 1; }
        *to++ = 'e'; *to++ = ten < 0 ? '-' : '+';
        const int p = ten < 0 ? -ten : ten;
        *to++ = char('0' + p / 10); *to++ = char('0' + p % 10);
        return to;
    }
    if (ten < 0) { *to++ = '0'; *to++ = '.'; for (int k = ten; k < -1; ++k) *to++ = '0'; std::memcpy(to, d, size_t(have)); return to + have; }
    for (int k = 0; k <= ten; ++k) *to++ = k < have ? d[k] : '0';
    if (have > ten + 1) { *to++ = '.'; std::memcpy(to, d + ten + 1, size_t(have - ten - 1)); to += have - ten - 1; }
    return to;
}

// as the status writes one: a count exactly ("%.0f": 65535 slots, not 65540), anything else to four digits
inline char* number(char* to, double v) {
    if (!std::isfinite(v)) v = 0;
    if (std::fabs(v) < 1e9) {
        const int64_t n = int64_t(v);
        if (double(n) == v) {
            if (std::signbit(v)) *to++ = '-'; // (printf's -0 too)
            return whole(to, uint64_t(n < 0 ? -n : n));
        }
    }
    return general(to, v, 4);
}

// "%.3f", for what is 0 to 1000
inline char* thousandths(char* to, double v) {
    const int64_t n = v >= 0 && v < 1000 && !std::signbit(v) ? nearest(v * 1000) : -1;
    if (n < 0) return to + std::snprintf(to, 48, "%.3f", v);
    to = whole(to, uint64_t(n / 1000));
    *to++ = '.'; *to++ = char('0' + n / 100 % 10); *to++ = char('0' + n / 10 % 10); *to++ = char('0' + n % 10);
    return to;
}

} // namespace s88::text
