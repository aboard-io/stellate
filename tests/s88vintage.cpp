// The vintage sample path (docs/STELLATE88.md section 62). Checks: INTERP's kernels against reference values worked
// out here (NONE, LINEAR, the GAUSSIAN table's weights from the bell itself); the BLOCK codec decoding blocks built by
// hand to the frames worked out by hand, every predictor, the shift past 12, the 15-bit wrap; its round trip of a tone
// (9 bytes a 16 frames, the error small); ADPCM decoding a code sequence worked out by hand and its round trip; mu-law
// and 8-bit linear; the loop's crossfade (no step at the turn round over a threshold where there was a big one); FIR
// ECHO's impulse response (each tap at its time and level, the feedback's second pass, INVERT); and in the engine: a
// song without INTERP plays exactly as CUBIC (so the golden renders do not move), the others differ, CODEC and XFADE
// copies are made and played.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Vintage.h"
#include "../src/stellate88/VoiceDsp.h"
#include "../src/stellate88/FirEcho.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
std::string f3(double x) { char b[32]; std::snprintf(b, sizeof b, "%.3f", x); return b; }
constexpr double PI2 = 6.283185307179586;
} // namespace

int main() {
    // ================================================================ INTERP
    {
        const std::vector<float> d = { 0.f, 1.f, 0.5f, -0.25f, -1.f, 0.f };
        const size_t end = d.size();
        check(vin::read(vin::INTERP_NONE, d.data(), 1.75, end, -1) == 1.f && vin::read(vin::INTERP_NONE, d.data(), 2.0, end, -1) == 0.5f, "NONE: the frame under the read point (1.75 reads frame 1)");
        check(std::fabs(vin::read(vin::INTERP_LINEAR, d.data(), 1.25, end, -1) - 0.875f) < 1e-6f && std::fabs(vin::read(vin::INTERP_LINEAR, d.data(), 3.5, end, -1) + 0.625f) < 1e-6f, "LINEAR: 1.25 is 0.875, 3.5 is -0.625");
        // CUBIC: the Hermite through four frames, at 2.5 (frames 1, 0.5, -0.25, -1): 0.5 + c1 f + c2 f^2 + c3 f^3
        { const double xm = 1, x0 = 0.5, x1 = -0.25, x2 = -1, f = 0.5, c1 = 0.5 * (x1 - xm), c2 = xm - 2.5 * x0 + 2 * x1 - 0.5 * x2, c3 = 0.5 * (x2 - xm) + 1.5 * (x0 - x1);
          check(std::fabs(eng::hermite(d.data(), 2.5, end, -1) - float(((c3 * f + c2) * f + c1) * f + x0)) < 1e-6f, "CUBIC: the Hermite, unchanged (2.5 reads " + f3(eng::hermite(d.data(), 2.5, end, -1)) + ")"); }
        // GAUSSIAN: the table against the bell (sigma 0.63): weights out of 2048 within a step of rounding, summing to 2048
        const auto& g = vin::gaussTable();
        bool sums = true, bell = true;
        for (int i = 0; i < 256; ++i) {
            const double f = i / 256.0, dd[4] = { 1 + f, f, 1 - f, 2 - f };
            double w[4], s = 0;
            for (int q = 0; q < 4; ++q) s += w[q] = std::exp(-dd[q] * dd[q] / (2 * 0.63 * 0.63));
            int t = 0;
            for (int q = 0; q < 4; ++q) { t += g[size_t(i)][size_t(q)]; bell &= std::fabs(g[size_t(i)][size_t(q)] - w[q] / s * 2048) <= 2.5; }
            sums &= t == 2048;
        }
        check(sums, "GAUSSIAN: every fraction's four weights sum to 2048 (a level stays the level)");
        check(bell, "GAUSSIAN: each weight the bell's, within rounding");
        check(g[0][0] == g[0][2] && g[0][1] > 1290 && std::abs(g[0][0] * 1000 / g[0][1] - 284) <= 2 && g[0][3] < 12, "GAUSSIAN at a frame: " + std::to_string(g[0][0]) + " " + std::to_string(g[0][1]) + " " + std::to_string(g[0][2]) + " " + std::to_string(g[0][3]) + " (the neighbours 0.284 of the centre)");
        check(g[128][1] == g[128][2] && g[128][0] == g[128][3], "GAUSSIAN half way: symmetric");
        const float gv = vin::read(vin::INTERP_GAUSS, d.data(), 2.0, end, -1);
        check(std::fabs(gv - float((g[0][0] * 1.0 + g[0][1] * 0.5 + g[0][2] * -0.25 + g[0][3] * -1.0) / 2048)) < 1e-6f, "GAUSSIAN at frame 2: the weighted four (" + f3(gv) + ", not 0.5: it smooths)");
        std::vector<float> dc(16, 0.3f);
        bool flat = true;
        for (double p = 1; p < 12; p += 0.137) flat &= std::fabs(vin::read(vin::INTERP_GAUSS, dc.data(), p, dc.size(), -1) - 0.3f) < 1e-6f;
        check(flat, "GAUSSIAN: a constant stays the constant");
        // the response: a tone near the top through each (read at the frames' own rate, between them half way)
        std::vector<float> hi(4000);
        for (size_t i = 0; i < hi.size(); ++i) hi[i] = float(std::sin(PI2 * 0.4 * double(i)));
        auto lv = [&](int m) { double e = 0; for (int i = 100; i < 3900; ++i) { const float v = m == vin::INTERP_CUBIC ? eng::hermite(hi.data(), i + 0.5, hi.size(), -1) : vin::read(m, hi.data(), i + 0.5, hi.size(), -1); e += double(v) * v; } return 10 * std::log10(e / 3800 / 0.5); };
        check(lv(vin::INTERP_GAUSS) < lv(vin::INTERP_CUBIC) - 3 && lv(vin::INTERP_LINEAR) < lv(vin::INTERP_CUBIC), "the top octave: GAUSSIAN " + f3(lv(vin::INTERP_GAUSS)) + " dB, LINEAR " + f3(lv(vin::INTERP_LINEAR)) + ", CUBIC " + f3(lv(vin::INTERP_CUBIC)) + " (muffled)");
        // a loop: reading past the end comes round to the loop's start in every kernel
        const std::vector<float> lp = { 9, 9, 0.1f, 0.2f, 0.3f, 0.4f };
        check(vin::read(vin::INTERP_NONE, lp.data(), 6.0, lp.size(), 2) == 0.1f && std::fabs(vin::read(vin::INTERP_LINEAR, lp.data(), 5.5, lp.size(), 2) - 0.25f) < 1e-6f, "a loop comes round in NONE and LINEAR");
    }
    // ================================================================ BLOCK
    {
        // shift 4, filter 0: codes 1 2 3 -1 -8 7 0 0 ...: (code << 4) >> 1 = 8 a step, doubled into 16 bits: 16 a step
        std::vector<uint8_t> b = { 0x40, 0x12, 0x3F, 0x87, 0, 0, 0, 0, 0 };
        auto o = vin::blockDecode(b, 16);
        check(o[0] == 16 && o[1] == 32 && o[2] == 48 && o[3] == -16 && o[4] == -128 && o[5] == 112 && o[6] == 0, "BLOCK filter 0: codes times 2^shift / 2, doubled (16 32 48 -16 -128 112 0)");
        // shift 12, filter 0, code 7: 7 * 4096 / 2 = 14336 (15 bits: 28672); then filter 1 from it: 15/16 p1 each frame, code 0
        b = { 0xC0, 0x70, 0, 0, 0, 0, 0, 0, 0, 0x04, 0, 0, 0, 0, 0, 0, 0, 0 };
        o = vin::blockDecode(b, 32);
        bool ok = o[0] == 28672;
        for (int j = 1; j < 16; ++j) ok &= o[size_t(j)] == 0;
        check(ok && o[16] == 0, "BLOCK shift 12: code 7 is 14336, doubled 28672");
        // the predictors, as the chip's integer arithmetic: from p1 = 1000, p2 = 500
        check(vin::blockPredict(1, 1000, 500) == 1000 + ((-1000) >> 4) && vin::blockPredict(1, 1000, 500) == 937, "BLOCK filter 1: 15/16 p1 (937)");
        check(vin::blockPredict(2, 1000, 500) == 2000 + ((-3000) >> 5) - 500 + (500 >> 4) && vin::blockPredict(2, 1000, 500) == 1437, "BLOCK filter 2: 61/32 p1 - 15/16 p2 (1437)");
        check(vin::blockPredict(3, 1000, 500) == 2000 + ((-13000) >> 6) - 500 + (1500 >> 4) && vin::blockPredict(3, 1000, 500) == 1389, "BLOCK filter 3: 115/64 p1 - 13/16 p2 (1389)");
        // a run through filter 1: shift 12 code 4 (8192), then codes 0, each frame 15/16 of the last by the integers
        std::vector<uint8_t> b3 = { 0xC4, 0x40, 0, 0, 0, 0, 0, 0, 0 }; // (filter 1 from the first frame)
        o = vin::blockDecode(b3, 16);
        int want = 8192;
        ok = o[0] == 2 * want;
        for (int j = 1; j < 16; ++j) { want = want + ((-want) >> 4); ok &= o[size_t(j)] == 2 * want; }
        check(ok, "BLOCK filter 1 decays a code by 15/16 a frame, as the integers do (" + std::to_string(o[0]) + " .. " + std::to_string(o[15]) + ")");
        // the shift past 12: a negative code is -2048, a positive 0
        std::vector<uint8_t> b4 = { 0xD0, 0x8F, 0x71, 0, 0, 0, 0, 0, 0 };
        o = vin::blockDecode(b4, 16);
        check(o[0] == -4096 && o[1] == -4096 && o[2] == 0 && o[3] == 0, "BLOCK shift 13..15: -2048 for a negative code, 0 for the rest");
        // the 15-bit wrap: filter 2 from two loud frames overshoots and comes round negative
        std::vector<uint8_t> b5 = { 0xC0, 0x77, 0, 0, 0, 0, 0, 0, 0, 0xC8, 0x70, 0, 0, 0, 0, 0, 0, 0 };
        o = vin::blockDecode(b5, 32);
        // frames 0, 1: 14336 each; 2..15 code 0 filter 0: 0. Block 2 filter 2 from p1 = 0, p2 = 0: code 7 = 14336, then
        // 14336 * 61/32 = 27328, over 16383: wrapped to 27328 - 32768 = -5440
        const int a1 = 14336, pr = a1 * 2 + ((-a1 * 3) >> 5) - 0 + (0 >> 4);
        check(o[16] == 28672 && o[17] == 2 * (int(int16_t(uint16_t(pr) << 1)) >> 1) && o[17] < 0, "BLOCK keeps 15 bits: a prediction past them wraps negative (" + std::to_string(o[17]) + ")");
        // the round trip: a tone, 9 bytes a block of 16, the error small
        std::vector<int16_t> pcm(4800);
        for (size_t i = 0; i < pcm.size(); ++i) pcm[i] = int16_t(std::lround(12000 * std::sin(PI2 * 440 * double(i) / 32000) + 3000 * std::sin(PI2 * 1730 * double(i) / 32000)));
        const auto enc = vin::blockEncode(pcm);
        const auto dec = vin::blockDecode(enc, pcm.size());
        double e = 0, s = 0;
        for (size_t i = 0; i < pcm.size(); ++i) { e += double(pcm[i] - dec[i]) * (pcm[i] - dec[i]); s += double(pcm[i]) * pcm[i]; }
        const double snr = 10 * std::log10(s / std::max(1.0, e));
        check(enc.size() == (pcm.size() + 15) / 16 * 9, "BLOCK: 9 bytes a block of 16 frames (" + std::to_string(enc.size()) + " for " + std::to_string(pcm.size()) + ")");
        check(snr > 30 && snr < 90, "BLOCK round trip of two tones: " + f3(snr) + " dB signal to error (coded, not lossless)");
        bool samePath = true;
        for (size_t i = 0; i < pcm.size(); ++i) samePath &= dec[i] % 2 == 0;
        check(samePath, "BLOCK's frames are 15-bit values doubled");
        std::vector<int16_t> z(64, 0);
        const auto ze = vin::blockDecode(vin::blockEncode(z), z.size());
        check(std::all_of(ze.begin(), ze.end(), [](int16_t v) { return v == 0; }), "BLOCK: silence round trips to silence");
    }
    // ================================================================ ADPCM, mu-law, 8-bit
    {
        // codes 7 7 7 0 from 0, step 0 (7): 7 is +(7 + 3 + 1 + 0) = 11, step index +8; 30 at step 16
        const std::vector<uint8_t> b = { 0x77, 0x07 };
        const auto o = vin::adpcmDecode(b, 4);
        // step 7: d = 0 + 7 + 3 + 1 = 11; index 8 (16): d = 2 + 16 + 8 + 4 = 30 -> 41; index 16 (34): d = 4 + 34 + 17 + 8 = 63 -> 104; index 24 (73): code 0, d = 9 -> 113
        check(o[0] == 11 && o[1] == 41 && o[2] == 104 && o[3] == 113, "ADPCM decodes 7 7 7 0 to 11 41 104 113 (" + std::to_string(o[0]) + " " + std::to_string(o[1]) + " " + std::to_string(o[2]) + " " + std::to_string(o[3]) + ")");
        check(vin::ADPCM_STEPS[0] == 7 && vin::ADPCM_STEPS[88] == 32767, "ADPCM: 89 steps, 7 to 32767");
        std::vector<int16_t> pcm(8000);
        for (size_t i = 0; i < pcm.size(); ++i) pcm[i] = int16_t(std::lround(10000 * std::sin(PI2 * 300 * double(i) / 32000)));
        const auto dec = vin::adpcmDecode(vin::adpcmEncode(pcm), pcm.size());
        double e = 0, s = 0;
        for (size_t i = 200; i < pcm.size(); ++i) { e += double(pcm[i] - dec[i]) * (pcm[i] - dec[i]); s += double(pcm[i]) * pcm[i]; }
        check(vin::adpcmEncode(pcm).size() == 4000 && 10 * std::log10(s / e) > 20, "ADPCM: half a byte a frame, a tone round trips at " + f3(10 * std::log10(s / e)) + " dB");
        check(vin::mulawEncode(0) == 0 && vin::mulawDecode(vin::mulawEncode(1)) == 1.f && vin::mulawDecode(vin::mulawEncode(-1)) == -1.f, "MU-LAW 8: 0 is 0, full scale round trips");
        const float q = vin::mulawDecode(vin::mulawEncode(0.002f)), ql = std::round(0.002f * 128) / 128;
        check(std::fabs(q - 0.002f) < 0.0005f && std::fabs(ql - 0.002f) > 0.001f, "MU-LAW 8 keeps a quiet tail (0.002 -> " + f3(q * 1000) + "e-3) where LINEAR 8 rounds it away");
        const auto r8 = vin::roundTrip(Frames(std::vector<float> { 0.5f, -1.f, 0.30f }), vin::CODEC_LINEAR8);
        check(r8[0] == 0.5f && r8[1] == -1.f && r8[2] == 38.f / 128, "LINEAR 8: a byte, -128..127 over 128");
    }
    // ================================================================ the loop's crossfade
    {
        // a tone whose loop is cut at the wrong phase: a step at the turn round
        const int N = 32000, L = 8000, E = 24010;
        std::vector<float> d(N);
        for (int i = 0; i < N; ++i) d[size_t(i)] = float(0.8 * std::sin(PI2 * 220 * i / 32000.0));
        auto worst = [&](const std::vector<float>& x) { // the biggest step played round the loop: inside it and at the turn
            double m = 0;
            for (int i = L; i < E - 1; ++i) m = std::max(m, double(std::fabs(x[size_t(i + 1)] - x[size_t(i)])));
            return std::make_pair(m, double(std::fabs(x[size_t(L)] - x[size_t(E - 1)])));
        };
        const auto before = worst(d);
        std::vector<float> x = d;
        vin::loopCrossfade(x, L, E, 1600);
        const auto after = worst(x);
        const double natural = 0.8 * PI2 * 220 / 32000; // (the tone's own steepest step)
        check(before.second > 3 * natural, "a loop cut at the wrong phase steps at the turn (" + f3(before.second) + " against the tone's " + f3(natural) + ")");
        check(after.second < 1.6 * natural && after.first < 1.6 * natural, "XFADE: no step over 1.6 times the tone's own, at the turn (" + f3(after.second) + ") or in the fade (" + f3(after.first) + ")");
        check(x[size_t(E - 1)] == d[size_t(L - 1)] && x[size_t(E - 1601)] == d[size_t(E - 1601)], "XFADE: the frame before the end is the frame before the start; before the fade, untouched");
        // equal power: two uncorrelated noises crossfaded keep their level through the fade
        std::vector<float> nz(40000);
        uint32_t r = 12345;
        for (auto& v : nz) { r = r * 1664525u + 1013904223u; v = float(int32_t(r) >> 8) / 8388608.f * 0.5f; }
        std::vector<float> nx = nz;
        vin::loopCrossfade(nx, 10000, 40000, 8000);
        double e0 = 0, e1 = 0;
        for (int i = 32000; i < 40000; ++i) { e0 += double(nz[size_t(i)]) * nz[size_t(i)]; e1 += double(nx[size_t(i)]) * nx[size_t(i)]; }
        check(std::fabs(10 * std::log10(e1 / e0)) < 0.5, "XFADE is equal power: noise keeps its level through the fade (" + f3(10 * std::log10(e1 / e0)) + " dB)");
        std::vector<float> sh = d;
        vin::loopCrossfade(sh, 100, E, 1600);
        check(sh[size_t(E - 1)] == d[99], "XFADE is held to the frames before the loop's start");
    }
    // ================================================================ FIR ECHO
    {
        FirEcho fe;
        fe.prepare(32000);
        InsertSlot s;
        s.type = INS_FIRECHO;
        s.mode = FIR_PRESETS; // OWN
        const int8_t taps[8] = { 64, -32, 16, 0, 8, 0, 0, -128 };
        for (int k = 0; k < 8; ++k) s.fir[size_t(k)] = taps[k];
        s.p[0] = 3; s.p[1] = 0; s.p[2] = 100; s.p[3] = 0; // 4 steps: 64 ms, 2048 frames at 32 kHz
        check(FirEcho::steps(s.p[0]) == 4 && FirEcho::delayMs(0) == 16 && FirEcho::delayMs(100) == 240, "DELAY: 16 ms steps, 16 to 240");
        const int n = 6000;
        std::vector<float> L(n, 0.f), R(n, 0.f);
        L[0] = R[0] = 1;
        float wet = 1;
        fe.process(s, L.data(), R.data(), n, 1, wet);
        bool ir = L[0] == 1.f;
        for (int i = 1; i < n; ++i) {
            const int k = i - 2048;
            const float want = k >= 0 && k < 8 ? taps[k] / 128.f : 0.f;
            ir &= std::fabs(L[size_t(i)] - want) < 1e-6f && std::fabs(R[size_t(i)] - want) < 1e-6f;
        }
        check(ir, "FIR ECHO's impulse response: the dry, then each tap at 64 ms + k frames at its level (0.5 -0.25 0.125 0 0.0625 0 0 -1)");
        // the feedback: the second pass is the taps convolved with themselves, FEEDBACK times
        FirEcho f2;
        f2.prepare(32000);
        s.p[1] = 50; s.p[3] = 100;
        std::fill(L.begin(), L.end(), 0.f); std::fill(R.begin(), R.end(), 0.f);
        L[0] = R[0] = 1;
        f2.process(s, L.data(), R.data(), n, 1, wet);
        const float fb = 0.5f * 0.99f;
        bool two = true;
        for (int i = 4096; i < 4096 + 15; ++i) {
            double c = 0;
            for (int a = 0; a < 8; ++a) { const int b = i - 4096 - a; if (b >= 0 && b < 8) c += taps[a] / 128.0 * taps[b] / 128.0; }
            two &= std::fabs(L[size_t(i)] - fb * c) < 1e-4;
        }
        check(two, "FEEDBACK: the second repeat is the taps through themselves, times the feedback");
        check(std::fabs(R[2048] + 0.5f) < 1e-6f && std::fabs(L[2048] - 0.5f) < 1e-6f, "INVERT RIGHT: the right side's echo turned over");
        // the presets: CLEAR passes the line; DARK's taps sum to 128 (unity at DC), THIN's to about 0 (no lows)
        int sd = 0, st = 0;
        for (int k = 0; k < 8; ++k) { sd += FirEcho::PRESETS[1][k]; st += FirEcho::PRESETS[3][k]; }
        check(FirEcho::PRESETS[0][0] == 127 && sd == 128 && std::abs(st) <= 1, "the presets: CLEAR one tap, DARK unity at DC, THIN none");
        // at 48 kHz the taps sit a 32 kHz frame apart: the first at 64 ms, the energy all there
        FirEcho f3e;
        f3e.prepare(48000);
        s.p[1] = 0; s.p[3] = 0; s.mode = 0; // CLEAR
        std::vector<float> L2(9000, 0.f), R2(9000, 0.f);
        L2[0] = R2[0] = 1;
        f3e.process(s, L2.data(), R2.data(), 9000, 1, wet);
        check(std::fabs(L2[3072] - 127.f / 128) < 1e-6f, "at 48 kHz: CLEAR's tap at 64 ms (frame 3072)");
    }
    // ================================================================ in the engine
    {
        std::vector<float> tone(32000);
        for (size_t i = 0; i < tone.size(); ++i) tone[i] = float(0.5 * std::sin(PI2 * 523.25 * double(i) / 32000) + 0.2 * std::sin(PI2 * 3100 * double(i) / 32000));
        int si = -1;
        bool lib = false; // (62.5: the test sample as a library one)
        auto studio = [&](Studio& st) { // (a fresh machine a render: the same dice every time)
            st.prepare(48000, 256);
            Bank& bk = st.bankForRestore();
            si = bk.addSample(tone.data(), tone.size(), 32000, "VINTAGE TEST");
            bk.samples[size_t(si)].root = 72;
            bk.samples[size_t(si)].loop = 4000;
            bk.samples[size_t(si)].loopEnd = 20011;
            bk.samples[size_t(si)].user = !lib;
            bk.index();
            st.samplesChanged();
        };
        auto render = [&](const std::string& extra, const std::string& top = "") {
            Studio st;
            studio(st);
            const std::string op = "{\"type\":\"SAMPLE\",\"sample\":" + std::to_string(si) + ",\"keytrack\":1,\"level\":100,\"env\":{\"a\":0,\"d\":10,\"s\":100,\"r\":30}" + extra + "}";
            const std::string song = "{\"v\":4,\"name\":\"V\",\"bpm\":120," + top + "\"tracks\":[{\"name\":\"S\",\"mode\":0,\"level\":100,\"pan\":0,\"patch\":{\"name\":\"S\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[" + op +
                                     "]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
            st.setSong(song);
            bool h = false;
            Json a = Json::array(); a.push(0); a.push(67); a.push(110);
            st.call("noteOn", a, h);
            std::vector<float> L(256), R(256), out;
            for (int b = 0; b < 150; ++b) { st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0); out.insert(out.end(), L.begin(), L.end()); }
            Json z = Json::array(); z.push(0); z.push(67);
            st.call("noteOff", z, h);
            for (int b = 0; b < 40; ++b) st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
            return out;
        };
        auto diff = [](const std::vector<float>& a, const std::vector<float>& b) { double m = 0; for (size_t i = 0; i < a.size(); ++i) m = std::max(m, double(std::fabs(a[i] - b[i]))); return m; };
        const auto base = render(""), cubic = render(",\"interp\":2"), none = render(",\"interp\":0"), lin = render(",\"interp\":1"), gs = render(",\"interp\":3");
        double pk = 0; for (float v : base) pk = std::max(pk, double(std::fabs(v)));
        check(pk > 0.05, "a SAMPLE operator plays (peak " + f3(pk) + ")");
        check(diff(base, cubic) == 0, "a song without INTERP plays exactly as CUBIC: the golden renders do not move");
        check(diff(base, none) > 1e-3 && diff(base, lin) > 1e-4 && diff(base, gs) > 1e-3, "NONE, LINEAR and GAUSSIAN each play differently (" + f3(diff(base, none)) + ", " + f3(diff(base, lin)) + ", " + f3(diff(base, gs)) + ")");
        const auto blk = render(",\"codec\":1"), mu = render(",\"codec\":3");
        check(diff(base, blk) > 1e-5 && diff(base, blk) < 0.1, "CODEC BLOCK: the coded copy plays, close to the original (" + f3(diff(base, blk)) + ")");
        check(diff(base, mu) > 1e-4, "CODEC MU-LAW 8 plays its copy");
        const auto xf = render(",\"xfade\":40");
        check(diff(base, xf) > 1e-4, "XFADE plays the crossfaded copy");
        Studio st;
        studio(st);
        Song sg = songFromJson(Json::parse("{\"tracks\":[{\"name\":\"S\",\"mode\":0,\"patch\":{\"ops\":[{\"type\":\"SAMPLE\",\"sample\":" + std::to_string(si) + ",\"codec\":2}]}}]}"));
        resolveSamples(sg, st.bank());
        check(sg.tracks[0].patch.ops[0].alt != nullptr && sg.tracks[0].patch.ops[0].alt->find(si) != nullptr, "the operator carries its copy of the sample");
        // (62.5) a library sample's loop moved for the song: on the song's copy of the bank only, and heard
        {
            Song ls = songFromJson(Json::parse("{\"sampleLoops\":{\"VINTAGE TEST\":[8000,16000],\"NOPE\":[1,2]},\"tracks\":[{\"name\":\"S\"}]}"));
            Bank b = st.bank();
            b.samples[size_t(si)].user = false;
            applySampleLoops(ls, b);
            const Sample& m = b.samples[size_t(si)];
            check(ls.sampleLoops.size() == 1 && m.loop == 8000 && m.loopEnd == 16000 && st.bank().samples[size_t(si)].loop == 4000, "sampleLoops: the library sample loops where the song moved it, the machine's bank as it was");
            Bank u = st.bank();
            applySampleLoops(ls, u);
            check(u.samples[size_t(si)].loop == 4000, "sampleLoops: a user sample keeps its own (its loop moves in the RAM)");
            lib = true;
            const auto lb = render(""), lm = render("", "\"sampleLoops\":{\"VINTAGE TEST\":[8000,16000]},"), ln = render("", "\"sampleLoops\":{\"OTHER\":[8000,16000]},");
            lib = false;
            check(diff(lb, ln) == 0 && diff(lb, lm) > 1e-3, "sampleLoops: the moved loop is heard (" + f3(diff(lb, lm)) + "), another name's changes nothing");
        }
    }
    std::printf("%s\n", failures ? "VINTAGE TEST FAILED" : "VINTAGE TEST PASSED");
    return failures ? 1 : 0;
}
