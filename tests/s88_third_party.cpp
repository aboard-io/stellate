// STELLATE 88 — Vendored Third-Party C/C++ Library Verification Suite (s88_third_party)
// Checks: PocketFFT C (identity, sign, non-pow2, zero-alloc reuse), dr_libs (WAV 16/24/f32, FLAC, MP3) + AIFF,
// r8brain (44.1 -> 48 kHz offline resampling accuracy & SNR/THD), yyjson (order, nesting, malformed UTF-8/JSON),
// Rubber Band R3 (1.5x offline stretch & +5 st formant-preserving pitch-shift), and CLAP header version macros.
#ifndef S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD
#endif
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Audio.h"
#include "../src/stellate88/Json.h"
#include "../src/stellate88/Resampler.h"
#include "../src/stellate88/S88Fft.h"
#include "../src/stellate88/Warp.h"
#include <clap/clap.h>

#include <algorithm>
#include <cmath>
#include <complex>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;
using namespace s88test;

namespace {

// 120-byte minimal valid FLAC (48 kHz, 16-bit mono, 64 constant frames at 8192/32768 = 0.25)
const uint8_t kTinyFlac[] = {
    0x66, 0x4c, 0x61, 0x43, 0x00, 0x00, 0x00, 0x22, 0x00, 0x40, 0x00, 0x40, 0x00, 0x00, 0x0c, 0x00,
    0x00, 0x0c, 0x0b, 0xb8, 0x00, 0xf0, 0x00, 0x00, 0x00, 0x40, 0xf5, 0xf0, 0xdb, 0x98, 0xbe, 0x7f,
    0xdc, 0xc1, 0x35, 0xb9, 0x3e, 0x25, 0x9e, 0x18, 0xac, 0xc7, 0x03, 0x00, 0x00, 0x12, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x40,
    0x84, 0x00, 0x00, 0x28, 0x20, 0x00, 0x00, 0x00, 0x72, 0x65, 0x66, 0x65, 0x72, 0x65, 0x6e, 0x63,
    0x65, 0x20, 0x6c, 0x69, 0x62, 0x46, 0x4c, 0x41, 0x43, 0x20, 0x31, 0x2e, 0x35, 0x2e, 0x30, 0x20,
    0x32, 0x30, 0x32, 0x35, 0x30, 0x32, 0x31, 0x31, 0x00, 0x00, 0x00, 0x00, 0xff, 0xf8, 0x6a, 0x08,
    0x00, 0x3f, 0x9a, 0x01, 0x00, 0x09, 0x76, 0x18,
};

// 313-byte minimal valid MP3 (22.05 kHz MPEG-2 Layer III mono, 440 Hz sine, 32 kbps CBR; resampled by lame at 32 kbps)
const uint8_t kTinyMp3[] = {
    0xff, 0xf3, 0x40, 0xc4, 0x00, 0x13, 0xf8, 0x66, 0xa4, 0x3f, 0x4f, 0x18, 0x00, 0x0c, 0xd6, 0xdd,
    0xbf, 0x08, 0x79, 0xa6, 0x69, 0x9a, 0x66, 0x9a, 0x1e, 0xe6, 0xc0, 0x86, 0x10, 0x71, 0x0b, 0x01,
    0xdc, 0x02, 0x30, 0x0e, 0xc1, 0x56, 0x38, 0xce, 0xb6, 0x77, 0x8f, 0x1e, 0x3c, 0x78, 0xf2, 0x80,
    0x80, 0x3e, 0x0f, 0x83, 0xe7, 0xf2, 0x9c, 0xb8, 0x3f, 0xca, 0x3a, 0x73, 0xa7, 0xdd, 0xd3, 0xee,
    0xe9, 0xf7, 0x3a, 0x50, 0x13, 0x0f, 0xe4, 0xc1, 0x07, 0x60, 0x33, 0xfc, 0xe7, 0x4e, 0x5c, 0x1f,
    0x04, 0x01, 0x00, 0x40, 0x10, 0x01, 0x83, 0xe0, 0xfb, 0xd2, 0x08, 0x1c, 0xd2, 0x70, 0x98, 0x96,
    0x9f, 0x14, 0xc7, 0x72, 0x8c, 0x38, 0x60, 0xb6, 0xff, 0xf3, 0x42, 0xc4, 0x0b, 0x14, 0xe8, 0xee,
    0xb4, 0x01, 0x9a, 0x78, 0x00, 0x39, 0x41, 0x94, 0x08, 0x0e, 0x28, 0x63, 0xee, 0x04, 0x72, 0x48,
    0x62, 0x30, 0xd0, 0x80, 0x76, 0xf9, 0x3a, 0x95, 0x42, 0x9d, 0xdf, 0xe3, 0xfd, 0x89, 0x08, 0x84,
    0xf9, 0xf7, 0xfd, 0x99, 0x59, 0xaa, 0xd6, 0xb8, 0xff, 0xf7, 0x95, 0x8f, 0x16, 0xd6, 0xcd, 0x6b,
    0xff, 0xfd, 0xf8, 0x1c, 0x08, 0x58, 0xf7, 0xc0, 0x80, 0x00, 0x1b, 0xbf, 0xcb, 0x85, 0xde, 0x38,
    0x21, 0xff, 0xf3, 0x87, 0x1e, 0x7c, 0xf9, 0x96, 0x7f, 0xff, 0xb1, 0x04, 0xe9, 0x45, 0x2b, 0x5e,
    0xe4, 0x83, 0x56, 0x98, 0x92, 0x49, 0xae, 0xa6, 0x04, 0x80, 0x91, 0xea, 0x61, 0x08, 0x1b, 0x09,
    0x4a, 0xff, 0xf3, 0x40, 0xc4, 0x13, 0x13, 0xc0, 0x62, 0xa8, 0x37, 0xcc, 0x18, 0x00, 0x99, 0x12,
    0x41, 0xa9, 0x97, 0xb2, 0xb5, 0x6b, 0xa7, 0x44, 0x20, 0xa9, 0xd1, 0x10, 0x34, 0x74, 0x44, 0x0d,
    0x3f, 0x95, 0x05, 0x5e, 0xb0, 0x55, 0xd2, 0xae, 0x50, 0x34, 0xe8, 0x88, 0xf6, 0x1d, 0x82, 0xa7,
    0xa5, 0x41, 0x53, 0xab, 0x0d, 0x55, 0xc1, 0xa3, 0xd0, 0xef, 0xc4, 0xa7, 0x7f, 0x88, 0x8f, 0x54,
    0x7b, 0xd6, 0x77, 0x2a, 0x1a, 0xfe, 0xa0, 0x6b, 0xfc, 0x15, 0x4c, 0x41, 0x4d, 0x45, 0x34, 0x2e,
    0x31, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55,
    0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55,
};

void putLe16(std::vector<uint8_t>& b, size_t off, uint16_t v) {
    b[off] = uint8_t(v & 0xFF);
    b[off + 1] = uint8_t((v >> 8) & 0xFF);
}
void putLe32(std::vector<uint8_t>& b, size_t off, uint32_t v) {
    for (int i = 0; i < 4; ++i) b[off + size_t(i)] = uint8_t((v >> (8 * i)) & 0xFF);
}
void putBe16(std::vector<uint8_t>& b, size_t off, uint16_t v) {
    b[off] = uint8_t((v >> 8) & 0xFF);
    b[off + 1] = uint8_t(v & 0xFF);
}
void putBe32(std::vector<uint8_t>& b, size_t off, uint32_t v) {
    for (int i = 0; i < 4; ++i) b[off + size_t(i)] = uint8_t((v >> (24 - 8 * i)) & 0xFF);
}

std::vector<uint8_t> makeWavPcm(const std::vector<float>& samples, uint16_t ch, uint32_t sr, uint16_t bits, bool isFloat) {
    const uint16_t bytesPerSample = uint16_t(bits / 8);
    const uint32_t dataBytes = uint32_t(samples.size() * bytesPerSample);
    std::vector<uint8_t> b(44 + dataBytes, 0);
    std::memcpy(&b[0], "RIFF", 4);
    putLe32(b, 4, 36 + dataBytes);
    std::memcpy(&b[8], "WAVEfmt ", 8);
    putLe32(b, 16, 16);
    putLe16(b, 20, isFloat ? 3 : 1);
    putLe16(b, 22, ch);
    putLe32(b, 24, sr);
    putLe32(b, 28, sr * ch * bytesPerSample);
    putLe16(b, 32, uint16_t(ch * bytesPerSample));
    putLe16(b, 34, bits);
    std::memcpy(&b[36], "data", 4);
    putLe32(b, 40, dataBytes);
    for (size_t i = 0; i < samples.size(); ++i) {
        const size_t o = 44 + i * bytesPerSample;
        if (isFloat && bits == 32) {
            std::memcpy(&b[o], &samples[i], 4);
        } else if (bits == 16) {
            const int16_t q = int16_t(std::lround(std::clamp(samples[i], -1.f, 1.f) * 32767.f));
            putLe16(b, o, uint16_t(q));
        } else if (bits == 24) {
            const int32_t q = int32_t(std::lround(std::clamp(samples[i], -1.f, 1.f) * 8388607.f));
            b[o] = uint8_t(q & 0xFF);
            b[o + 1] = uint8_t((q >> 8) & 0xFF);
            b[o + 2] = uint8_t((q >> 16) & 0xFF);
        }
    }
    return b;
}

std::vector<uint8_t> makeAiff16(const std::vector<float>& samples, uint16_t ch, uint32_t sr) {
    const uint32_t frames = uint32_t(samples.size() / ch);
    const uint32_t pcmBytes = uint32_t(samples.size() * 2);
    const uint32_t ssndSize = 8 + pcmBytes;
    std::vector<uint8_t> b(12 + 26 + 8 + ssndSize, 0);
    std::memcpy(&b[0], "FORM", 4);
    putBe32(b, 4, uint32_t(b.size() - 8));
    std::memcpy(&b[8], "AIFFCOMM", 8);
    putBe32(b, 16, 18);
    putBe16(b, 20, ch);
    putBe32(b, 22, frames);
    putBe16(b, 26, 16);
    // IEEE 80-bit extended for 48000 Hz (0x400E, 0xBB80000000000000)
    int exp = 16383;
    double m = double(sr);
    while (m >= 2.0) { m *= 0.5; ++exp; }
    while (m < 1.0 && m > 0.0) { m *= 2.0; --exp; }
    const uint64_t mant = uint64_t(std::ldexp(m, 63));
    putBe16(b, 28, uint16_t(exp));
    for (int i = 0; i < 8; ++i) b[30 + size_t(i)] = uint8_t((mant >> (56 - 8 * i)) & 0xFF);
    std::memcpy(&b[38], "SSND", 4);
    putBe32(b, 42, ssndSize);
    for (size_t i = 0; i < samples.size(); ++i) {
        const int16_t q = int16_t(std::lround(std::clamp(samples[i], -1.f, 1.f) * 32767.f));
        putBe16(b, 54 + i * 2, uint16_t(q));
    }
    return b;
}

double goertzelMag(const float* x, size_t n, double sr, double hz) {
    double re = 0.0, im = 0.0;
    for (size_t i = 0; i < n; ++i) {
        const double w = 0.5 - 0.5 * std::cos(2.0 * kPi * double(i) / double(n));
        const double a = 2.0 * kPi * hz * double(i) / sr;
        re += w * double(x[i]) * std::cos(a);
        im -= w * double(x[i]) * std::sin(a);
    }
    return 4.0 * std::sqrt(re * re + im * im) / double(n);
}

void testPocketFft(Suite& t) {
    // Sign check against direct DFT at N = 8: forward exponent must be -2*pi*i*k*j/N.
    {
        const int N = 8;
        std::vector<std::complex<double>> x(N), ref(N, {0.0, 0.0});
        for (int j = 0; j < N; ++j) x[size_t(j)] = { std::sin(0.7 * j + 0.2), std::cos(0.3 * j) };
        for (int k = 0; k < N; ++k) {
            for (int j = 0; j < N; ++j) {
                const double ang = -2.0 * kPi * double(k * j) / double(N);
                ref[size_t(k)] += x[size_t(j)] * std::complex<double>(std::cos(ang), std::sin(ang));
            }
        }
        fftComplex(x, false, false);
        double err = 0.0;
        for (int k = 0; k < N; ++k) err = std::max(err, std::abs(x[size_t(k)] - ref[size_t(k)]));
        t.check(err < 1e-12, "PocketFFT forward sign matches -2pi*i DFT (err=" + std::to_string(err) + ")");
    }

    // Double round-trip identity across power-of-two and non-power-of-two lengths (scaled & unscaled).
    for (int N : { 128, 1024, 150, 300, 127 }) {
        std::vector<std::complex<double>> orig(static_cast<size_t>(N));
        for (int i = 0; i < N; ++i) {
            orig[size_t(i)] = { std::sin(0.13 * i), std::cos(0.29 * i + 0.4) };
        }
        auto a = orig;
        fftComplex(a, false, false);
        fftComplex(a, true, true);
        double errScaled = 0.0;
        for (int i = 0; i < N; ++i) errScaled = std::max(errScaled, std::abs(a[size_t(i)] - orig[size_t(i)]));
        t.check(errScaled < 1e-11, "double identity scaled N=" + std::to_string(N) + " err=" + std::to_string(errScaled));

        auto b = orig;
        fftComplex(b, false, false);
        fftComplex(b, true, false);
        double errUnscaled = 0.0;
        for (int i = 0; i < N; ++i) errUnscaled = std::max(errUnscaled, std::abs(b[size_t(i)] / double(N) - orig[size_t(i)]));
        t.check(errUnscaled < 1e-11, "double identity unscaled N=" + std::to_string(N));
    }

    // Float overload (pow2 & non-pow2).
    for (int N : { 256, 180 }) {
        std::vector<float> re(static_cast<size_t>(N)), im(static_cast<size_t>(N)), re0(static_cast<size_t>(N)), im0(static_cast<size_t>(N));
        for (int i = 0; i < N; ++i) {
            re[size_t(i)] = re0[size_t(i)] = std::sin(0.19f * float(i));
            im[size_t(i)] = im0[size_t(i)] = std::cos(0.31f * float(i));
        }
        fftComplex(re.data(), im.data(), N, false, false);
        fftComplex(re.data(), im.data(), N, true, true);
        float err = 0.f;
        for (int i = 0; i < N; ++i) {
            err = std::max({ err, std::fabs(re[size_t(i)] - re0[size_t(i)]), std::fabs(im[size_t(i)] - im0[size_t(i)]) });
        }
        t.check(err < 1e-5f, "float identity N=" + std::to_string(N) + " err=" + std::to_string(err));
    }

    // Zero-alloc FftPlan reuse for power-of-two transform.
    FftPlan plan(1024);
    t.check(plan.valid(), "FftPlan(1024) initialized");
    std::vector<double> re(1024, 0.0), im(1024, 0.0);
    for (int i = 0; i < 1024; ++i) re[size_t(i)] = std::sin(2.0 * kPi * 7.0 * i / 1024.0);
    size_t allocs = 0;
    {
        ScopedNoAlloc guard;
        for (int rep = 0; rep < 8; ++rep) {
            plan.run(re.data(), im.data(), false, false);
            plan.run(re.data(), im.data(), true, true);
        }
        allocs = guard.allocCount();
    }
    t.check(allocs == 0, "FftPlan(1024) reuse performed 0 allocations (got " + std::to_string(allocs) + ")");
}

void testDrLibsAndAiff(Suite& t) {
    const std::vector<float> ref = { 0.f, 0.5f, -0.5f, 0.25f, -0.75f, 0.125f, 0.875f, -0.25f };
    for (const auto& [bits, isFloat, tol] : std::vector<std::tuple<uint16_t, bool, float>>{
             { 16, false, 1e-4f },
             { 24, false, 1e-6f },
             { 32, true, 1e-7f } }) {
        const auto wav = makeWavPcm(ref, 2, 48000, bits, isFloat);
        std::vector<float> out;
        int ch = 0;
        double sr = 0;
        t.check(decodeAudioFile(wav.data(), wav.size(), out, ch, sr), "WAV decode bits=" + std::to_string(bits));
        t.check(ch == 2 && sr == 48000.0 && out.size() == ref.size(), "WAV header bits=" + std::to_string(bits));
        float err = 0.f;
        for (size_t i = 0; i < std::min(ref.size(), out.size()); ++i) err = std::max(err, std::fabs(out[i] - ref[i]));
        t.check(err <= tol, "WAV sample accuracy bits=" + std::to_string(bits) + " err=" + std::to_string(err));
    }

    // Minimal valid FLAC (64 constant frames at 0.25)
    {
        std::vector<float> out;
        int ch = 0;
        double sr = 0;
        t.check(decodeAudioFile(kTinyFlac, sizeof(kTinyFlac), out, ch, sr), "FLAC decode succeeds");
        t.check(ch == 1 && sr == 48000.0 && out.size() == 64,
                "FLAC header ch=" + std::to_string(ch) + " sr=" + std::to_string(sr) + " n=" + std::to_string(out.size()));
        float err = 0.f;
        for (float v : out) err = std::max(err, std::fabs(v - 0.25f));
        t.check(err < 1e-4f, "FLAC samples match 0.25 (err=" + std::to_string(err) + ")");
    }

    // Minimal valid MP3
    {
        std::vector<float> out;
        int ch = 0;
        double sr = 0;
        t.check(decodeAudioFile(kTinyMp3, sizeof(kTinyMp3), out, ch, sr), "MP3 decode succeeds");
        t.check(ch == 1 && sr == 22050.0 && !out.empty(),
                "MP3 header ch=" + std::to_string(ch) + " sr=" + std::to_string(sr) + " n=" + std::to_string(out.size()));
        bool finite = true;
        float pk = 0.f;
        for (float v : out) { finite &= std::isfinite(v); pk = std::max(pk, std::fabs(v)); }
        t.check(finite && pk > 0.05f, "MP3 output finite & non-silent (peak=" + std::to_string(pk) + ")");
    }

    // AIFF preserved
    {
        const auto aiff = makeAiff16(ref, 2, 48000);
        std::vector<float> out;
        int ch = 0;
        double sr = 0;
        t.check(decodeAudioFile(aiff.data(), aiff.size(), out, ch, sr), "AIFF decode preserved");
        t.check(ch == 2 && std::fabs(sr - 48000.0) < 0.1 && out.size() == ref.size(), "AIFF header preserved");
        float err = 0.f;
        for (size_t i = 0; i < std::min(ref.size(), out.size()); ++i) err = std::max(err, std::fabs(out[i] - ref[i]));
        t.check(err < 1e-4f, "AIFF sample accuracy err=" + std::to_string(err));
    }

    // Garbage rejected
    {
        const char* junk = "definitely not an audio file";
        std::vector<float> out;
        int ch = 0;
        double sr = 0;
        t.check(!decodeAudioFile(reinterpret_cast<const uint8_t*>(junk), std::strlen(junk), out, ch, sr), "garbage rejected");
    }
}

void testR8Brain(Suite& t) {
    const double srcRate = 44100.0;
    const double dstRate = 48000.0;
    const double freq = 1000.0;
    const size_t inFrames = 44100; // 1.0 s
    std::vector<float> in(inFrames * 2);
    for (size_t i = 0; i < inFrames; ++i) {
        const float v = float(0.8 * std::sin(2.0 * kPi * freq * double(i) / srcRate));
        in[i * 2] = v;
        in[i * 2 + 1] = -v;
    }

    std::vector<float> out;
    t.check(resampleOffline(in.data(), inFrames, 2, srcRate, dstRate, out), "r8brain 44.1->48 kHz succeeds");
    const size_t expectedFrames = size_t(std::llround(double(inFrames) * dstRate / srcRate));
    t.check(out.size() == expectedFrames * 2, "r8brain exact output length=" + std::to_string(out.size() / 2));

    // Measure residual error against ideal 1 kHz sine in the steady interior (skip filter edge transients).
    const size_t start = 2000;
    const size_t end = expectedFrames - 2000;
    double sigPow = 0.0, errPow = 0.0;
    double maxDiff = 0.0;
    for (size_t i = start; i < end; ++i) {
        const double idealL = 0.8 * std::sin(2.0 * kPi * freq * double(i) / dstRate);
        const double errL = double(out[i * 2]) - idealL;
        const double errR = double(out[i * 2 + 1]) + idealL;
        sigPow += idealL * idealL;
        errPow += 0.5 * (errL * errL + errR * errR);
        maxDiff = std::max({ maxDiff, std::fabs(errL), std::fabs(errR) });
    }
    const double snrDb = 10.0 * std::log10(sigPow / std::max(errPow, 1e-30));
    t.check(snrDb > 90.0 && maxDiff < 1e-4,
            "r8brain sine SNR=" + std::to_string(snrDb) + " dB, maxErr=" + std::to_string(maxDiff));

    // Integrated Audio.cpp target-rate decode overload
    const auto wav44 = makeWavPcm(in, 2, 44100, 32, true);
    std::vector<float> decoded;
    int ch = 0;
    double outRate = 0.0;
    t.check(decodeAudioFile(wav44.data(), wav44.size(), decoded, ch, outRate, 48000.0), "decodeAudioFile targetRate succeeds");
    t.check(ch == 2 && outRate == 48000.0 && decoded.size() == expectedFrames * 2, "decodeAudioFile targetRate matches 48 kHz");
}

void testYyjson(Suite& t) {
    // Insertion order preserved on parse -> dump -> parse
    bool ok = false;
    const std::string ordered = "{\"z\":1,\"a\":2,\"m\":3,\"nested\":{\"k\":true,\"b\":null,\"arr\":[0,1.5,-42,55555555550.5]}}";
    const Json j = Json::parse(ordered, &ok);
    t.check(ok && j.isObject(), "yyjson parsed valid ordered object");
    t.check(j.members().size() == 4 && j.members()[0].first == "z" && j.members()[1].first == "a" && j.members()[2].first == "m",
            "yyjson preserves object insertion order");
    const std::string dumped1 = j.dump();
    bool ok2 = false;
    const Json j2 = Json::parse(dumped1, &ok2);
    t.check(ok2 && j2.dump() == dumped1, "yyjson dump->parse->dump stable (" + dumped1 + ")");

    // Clamp range and -0 sign bit preserved
    bool okRange = false;
    const Json jr = Json::parse("{\"hi\":1e20,\"lo\":-1e20,\"nz\":-0}", &okRange);
    t.check(okRange && jr["hi"].num() == 1e12 && jr["lo"].num() == -1e12 && std::signbit(jr["nz"].num()),
            "yyjson clamps numbers to [-1e12, 1e12] and preserves -0 sign");

    // Deep nesting (> 200) rejected cleanly
    std::string deep(250, '[');
    deep += std::string(250, ']');
    bool okDeep = true;
    (void)Json::parse(deep, &okDeep);
    t.check(!okDeep, "yyjson rejects nesting depth > 200");

    // Malformed UTF-8 and malformed JSON rejected cleanly
    const std::vector<std::string> bad = {
        "",
        "{",
        "{\"a\":1,}",
        "{\"a\":NaN}",
        "{\"a\":1} trailing",
        std::string("{\"a\":\"\xFF\xFE\"}"),
        "{\"a\":\"\\uD800\"}",
    };
    for (size_t i = 0; i < bad.size(); ++i) {
        bool okBad = true;
        (void)Json::parse(bad[i], &okBad);
        t.check(!okBad, "yyjson rejects malformed case " + std::to_string(i));
    }
}

void testRubberBand(Suite& t) {
    const double sr = 48000.0;
    const size_t inFrames = 24000; // 0.5 s
    const double f0 = 440.0;
    std::vector<std::vector<float>> in(2, std::vector<float>(inFrames));
    for (size_t i = 0; i < inFrames; ++i) {
        const float v = float(0.6 * std::sin(2.0 * kPi * f0 * double(i) / sr));
        in[0][i] = v;
        in[1][i] = v;
    }

    // 1.5x time-stretch at unchanged pitch
    std::vector<std::vector<float>> stretched;
    t.check(rubberbandStretch(sr, in, 1.5, 1.0, stretched, true), "Rubber Band R3 1.5x stretch succeeds");
    const size_t wantLen = size_t(std::llround(double(inFrames) * 1.5));
    t.check(stretched.size() == 2 && stretched[0].size() == wantLen && stretched[1].size() == wantLen,
            "Rubber Band 1.5x exact output length");
    bool finite = true;
    float pk = 0.f;
    for (int c = 0; c < 2; ++c) {
        for (float v : stretched[size_t(c)]) { finite &= std::isfinite(v); pk = std::max(pk, std::fabs(v)); }
    }
    const double mag440 = goertzelMag(stretched[0].data() + 4000, wantLen - 8000, sr, 440.0);
    const double magOff = goertzelMag(stretched[0].data() + 4000, wantLen - 8000, sr, 660.0);
    t.check(finite && pk > 0.1f && mag440 > 0.1 && mag440 > magOff * 5.0,
            "Rubber Band 1.5x keeps 440 Hz peak (mag440=" + std::to_string(mag440) + ", pk=" + std::to_string(pk) + ")");

    // +5 semitones formant-preserving pitch-shift
    const double pitchScale = std::pow(2.0, 5.0 / 12.0);
    const double targetHz = f0 * pitchScale;
    std::vector<std::vector<float>> pitched;
    t.check(rubberbandStretch(sr, in, 1.0, pitchScale, pitched, true), "Rubber Band R3 +5st pitch-shift succeeds");
    t.check(pitched.size() == 2 && pitched[0].size() == inFrames, "Rubber Band +5st exact output length");
    bool pFinite = true;
    for (int c = 0; c < 2; ++c) for (float v : pitched[size_t(c)]) pFinite &= std::isfinite(v);
    const double magTarget = goertzelMag(pitched[0].data() + 4000, inFrames - 8000, sr, targetHz);
    const double magOrig = goertzelMag(pitched[0].data() + 4000, inFrames - 8000, sr, f0);
    t.check(pFinite && magTarget > 0.05 && magTarget > magOrig * 4.0,
            "Rubber Band +5st shifted peak to " + std::to_string(targetHz) + " Hz (target=" +
                std::to_string(magTarget) + ", orig=" + std::to_string(magOrig) + ")");
}

void testClapHeaders(Suite& t) {
    t.check(CLAP_VERSION_MAJOR >= 1, "CLAP_VERSION_MAJOR >= 1");
    t.check(clap_version_is_compatible(CLAP_VERSION),
            "CLAP version " + std::to_string(CLAP_VERSION_MAJOR) + "." +
                std::to_string(CLAP_VERSION_MINOR) + "." + std::to_string(CLAP_VERSION_REVISION));
}

} // namespace

int main(int argc, char** argv) {
    Suite suite("s88_third_party");
    suite.add("pocketfft", testPocketFft);
    suite.add("dr_libs-and-aiff", testDrLibsAndAiff);
    suite.add("r8brain", testR8Brain);
    suite.add("yyjson", testYyjson);
    suite.add("rubberband-r3", testRubberBand);
    suite.add("clap-headers", testClapHeaders);
    return suite.run(argc, argv);
}
