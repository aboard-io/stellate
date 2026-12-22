// The AUDIO track and the hard-disk recorder (docs/STELLATE88.md section 44). See Audio.h.
#include "Audio.h"
#include "FxPack.h"
#include "Insert.h"
#include "Mangles.h"
#include "Warp.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstring>
#include <cstring>
#include "Maths.h"

namespace s88 {

namespace {
constexpr double PI_A = 3.14159265358979323846;
inline uint32_t le32(const uint8_t* p) { return uint32_t(p[0]) | uint32_t(p[1]) << 8 | uint32_t(p[2]) << 16 | uint32_t(p[3]) << 24; }
inline uint16_t le16(const uint8_t* p) { return uint16_t(p[0] | p[1] << 8); }
inline uint32_t be32(const uint8_t* p) { return uint32_t(p[3]) | uint32_t(p[2]) << 8 | uint32_t(p[1]) << 16 | uint32_t(p[0]) << 24; }
inline uint16_t be16(const uint8_t* p) { return uint16_t(p[1] | p[0] << 8); }
inline int16_t q16(float v) { return int16_t(std::lround(std::clamp(v, -1.f, 1.f) * 32767.f)); }

// samples of `bits` at p, as floats: little or big endian, integer (8-bit unsigned in a WAV) or float
bool readPcm(const uint8_t* p, size_t bytes, int bits, bool isFloat, bool big, bool u8, std::vector<float>& out) {
    const int w = bits / 8;
    if (w < 1 || w > 8 || bits % 8 != 0) return false;
    const size_t n = bytes / size_t(w);
    out.resize(n);
    for (size_t i = 0; i < n; ++i, p += w) {
        uint8_t b[8];
        for (int k = 0; k < w; ++k) b[k] = big ? p[w - 1 - k] : p[k]; // (little endian in b)
        float v = 0;
        if (isFloat && w == 4) { float f; std::memcpy(&f, b, 4); v = f; }
        else if (isFloat && w == 8) { double d; std::memcpy(&d, b, 8); v = float(d); }
        else if (w == 1) v = u8 ? (float(b[0]) - 128.f) / 128.f : float(int8_t(b[0])) / 128.f;
        else {
            int64_t x = 0;
            for (int k = 0; k < w; ++k) x |= int64_t(b[k]) << (8 * k);
            const int sh = 64 - bits;
            x = int64_t(uint64_t(x) << sh) >> sh; // (sign extended)
            v = float(double(x) / double(int64_t(1) << (bits - 1)));
        }
        out[i] = std::isfinite(v) ? v : 0.f;
    }
    return true;
}

double extended80(const uint8_t* p) { // an AIFF's sample rate: IEEE 754 80-bit extended, big endian
    const int e = ((p[0] & 0x7F) << 8 | p[1]) - 16383;
    uint64_t m = 0;
    for (int k = 0; k < 8; ++k) m = m << 8 | p[2 + k];
    const double v = std::ldexp(double(m), e - 63);
    return p[0] & 0x80 ? -v : v;
}

bool decodeWav(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (n < 12 || std::memcmp(b, "RIFF", 4) != 0 || std::memcmp(b + 8, "WAVE", 4) != 0) return false;
    int fmt = 0, bits = 0;
    ch = 0; rate = 0;
    for (size_t at = 12; at + 8 <= n;) {
        const uint8_t* c = b + at;
        const size_t len = le32(c + 4), body = at + 8, end = std::min(n, body + len);
        if (std::memcmp(c, "fmt ", 4) == 0 && end - body >= 16) {
            fmt = le16(b + body);
            ch = le16(b + body + 2);
            rate = le32(b + body + 4);
            bits = le16(b + body + 14);
            if (fmt == 0xFFFE && end - body >= 26) fmt = le16(b + body + 24); // (EXTENSIBLE: its sub-format's first two bytes)
        } else if (std::memcmp(c, "data", 4) == 0 && ch > 0) {
            if ((fmt != 1 && fmt != 3) || rate <= 0) return false;
            if (!readPcm(b + body, end - body, bits, fmt == 3, false, bits == 8, x)) return false;
            x.resize(x.size() / size_t(ch) * size_t(ch));
            return !x.empty();
        }
        at = body + len + (len & 1);
    }
    return false;
}

bool decodeAiff(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (n < 12 || std::memcmp(b, "FORM", 4) != 0 || (std::memcmp(b + 8, "AIFF", 4) != 0 && std::memcmp(b + 8, "AIFC", 4) != 0)) return false;
    int bits = 0;
    bool little = false, isFloat = false;
    ch = 0; rate = 0;
    for (size_t at = 12; at + 8 <= n;) {
        const uint8_t* c = b + at;
        const size_t len = be32(c + 4), body = at + 8, end = std::min(n, body + len);
        if (std::memcmp(c, "COMM", 4) == 0 && end - body >= 18) {
            ch = be16(b + body);
            bits = be16(b + body + 6);
            rate = extended80(b + body + 8);
            if (end - body >= 22) {
                const uint8_t* k = b + body + 18;
                if (std::memcmp(k, "sowt", 4) == 0) little = true;
                else if (std::memcmp(k, "fl32", 4) == 0 || std::memcmp(k, "FL32", 4) == 0) { isFloat = true; bits = 32; }
                else if (std::memcmp(k, "fl64", 4) == 0 || std::memcmp(k, "FL64", 4) == 0) { isFloat = true; bits = 64; }
                else if (std::memcmp(k, "NONE", 4) != 0 && std::memcmp(k, "twos", 4) != 0 && std::memcmp(k, "in24", 4) != 0 && std::memcmp(k, "in32", 4) != 0) return false;
            }
        } else if (std::memcmp(c, "SSND", 4) == 0 && ch > 0 && end - body >= 8) {
            const size_t off = be32(b + body), from = body + 8 + off;
            if (from > end || rate <= 0) return false;
            const int wb = (bits + 7) / 8 * 8; // (a 12-bit file stores 16)
            if (!readPcm(b + from, end - from, wb, isFloat, !little, false, x)) return false;
            x.resize(x.size() / size_t(ch) * size_t(ch));
            return !x.empty();
        }
        at = body + len + (len & 1);
    }
    return false;
}

// the windowed-sinc kernel's half width (taps each side) for resampling
constexpr int SINC_HALF = 16;
inline double sinc(double x) { return std::fabs(x) < 1e-9 ? 1.0 : s88m::sin(PI_A * x) / (PI_A * x); }
inline double blackman(double x) { // x in [-1, 1]
    return 0.42 + 0.5 * s88m::cos(PI_A * x) + 0.08 * s88m::cos(2 * PI_A * x);
}

// the 4-point cubic through y0..y3 at f in [0, 1) between y1 and y2
inline float cubic(float y0, float y1, float y2, float y3, float f) {
    return y1 + 0.5f * f * (y2 - y0 + f * (2.f * y0 - 5.f * y1 + 4.f * y2 - y3 + f * (3.f * (y1 - y2) + y3 - y0)));
}
} // namespace

const char* const AUDIO_EDIT_NAMES[AE_COUNT] = { "CUT", "COPY", "PASTE", "SILENCE", "REVERSE", "NORMALISE", "FADE IN", "FADE OUT", "GAIN", "CROP", "EFFECT", "STRETCH" };
int audioEditIndex(const std::string& name) {
    for (int k = 0; k < AE_COUNT; ++k) if (name == AUDIO_EDIT_NAMES[k]) return k;
    return -1;
}

std::set<int> mediaOfSong(const Json& song) {
    std::set<int> ids;
    for (const auto& t : song["tracks"].items())
        if (t["mode"].integer(0) == MODE_AUDIO)
            for (const auto& c : t["clips"].items()) if (c["media"].isNumber()) ids.insert(int(c["media"].integer(-1)));
    for (const auto& c : song["cubes"].items()) if (c["media"].isNumber()) ids.insert(int(c["media"].integer(-1))); // (14.9)
    for (const auto& l : song["loops"].items())
        for (const char* key : {"media", "firstMedia", "latestMedia"})
            if (l[key].integer(0) > 0) ids.insert(l[key].integer(0));
    return ids;
}

uint32_t mediaHash(const Media& m) {
    uint32_t h = 2166136261u;
    if (m.wave) {
        for (long f = 0; f < m.wave->n; ++f) for (int k = 0; k < 2; ++k) { const float x = m.wave->at(f, k); uint32_t u; std::memcpy(&u, &x, 4); h ^= u; h *= 16777619u; h ^= h >> 15; }
        return h ^ uint32_t(m.wave->rate);
    }
    if (!m.pcm) return h;
    const auto* p = reinterpret_cast<const uint8_t*>(m.pcm->data());
    for (size_t i = 0, n = m.pcm->size() * 2; i < n; ++i) { h ^= p[i]; h *= 16777619u; }
    return h;
}

bool decodeAudioFile(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate) {
    if (b == nullptr) return false;
    if (!decodeWav(b, n, x, ch, rate) && !decodeAiff(b, n, x, ch, rate)) return false;
    return ch > 0 && rate >= 1000 && rate <= 384000;
}

std::vector<int16_t> toTake(const float* x, size_t frames, int ch, double rate, size_t maxFrames, double outRate) {
    std::vector<int16_t> out;
    if (x == nullptr || frames == 0 || ch < 1 || rate <= 0) return out;
    const int c1 = ch >= 2 ? 1 : 0; // (the right: a mono file's one channel both sides)
    auto at = [&](long i, int c) -> float { return i < 0 || size_t(i) >= frames ? 0.f : x[size_t(i) * size_t(ch) + size_t(c)]; };
    const double step = rate / (outRate > 0 ? outRate : double(audioRate)); // source frames an output frame
    size_t len = size_t(std::floor(double(frames) / step));
    if (maxFrames > 0) len = std::min(len, maxFrames);
    out.resize(len * 2);
    if (std::fabs(step - 1) < 1e-12) {
        for (size_t i = 0; i < len; ++i) { out[i * 2] = q16(at(long(i), 0)); out[i * 2 + 1] = q16(at(long(i), c1)); }
        return out;
    }
    const double cut = std::min(1.0, 1 / step) * 0.95; // (below the lower Nyquist)
    // the kernel tabulated at PH phases between two input frames (the nearest phase: 1/4096 of a frame)
    constexpr int PH = 4096, W = 2 * SINC_HALF;
    std::vector<float> tab(size_t(PH + 1) * W);
    for (int ph = 0; ph <= PH; ++ph)
        for (int k = 0; k < W; ++k) {
            const double d = double(k - SINC_HALF + 1) - double(ph) / PH;
            tab[size_t(ph) * W + size_t(k)] = float(cut * sinc(cut * d) * blackman(d / (SINC_HALF + 1)));
        }
    for (size_t i = 0; i < len; ++i) {
        const double p = double(i) * step;
        const long i0 = long(std::floor(p));
        const float* w = &tab[size_t(std::lround((p - double(i0)) * PH)) * W];
        double l = 0, r = 0;
        const long k0 = i0 - SINC_HALF + 1;
        if (k0 >= 0 && size_t(k0 + W) <= frames) {
            const float* src = x + size_t(k0) * size_t(ch);
            for (int k = 0; k < W; ++k, src += ch) { l += double(w[k]) * double(src[0]); r += double(w[k]) * double(src[c1]); }
        } else
            for (int k = 0; k < W; ++k) { l += double(w[k]) * double(at(k0 + k, 0)); r += double(w[k]) * double(at(k0 + k, c1)); }
        out[i * 2] = q16(float(l));
        out[i * 2 + 1] = q16(float(r));
    }
    return out;
}

void renderEffect(float* L, float* R, long n, const EffectSpec& fx) {
    if (n <= 0) return;
    constexpr int B = 256;
    if (fx.eq) {
        StripEq e;
        e.prepare(audioRate);
        // (the strip EQ glides from its last block's settings: a pre-roll of silence first, settled as a track's is)
        std::vector<float> zl(size_t(B), 0.f), zr(size_t(B), 0.f);
        for (int k = 0; k < 64; ++k) { std::fill(zl.begin(), zl.end(), 0.f); std::fill(zr.begin(), zr.end(), 0.f); e.process(fx.eqs, zl.data(), zr.data(), B); }
        for (long i = 0; i < n; i += B) { const int m = int(std::min<long>(B, n - i)); e.process(fx.eqs, L + i, R + i, m); }
        return;
    }
    if (fx.ins.type == INS_OFF) return;
    auto proc = std::make_unique<InsertProc>();
    proc->prepare(audioRate, true, false);
    proc->provision(fx.ins.type);
    FxCtx ctx;
    ctx.bpm = fx.bpm;
    ctx.running = true;
    ctx.keyPc = ((fx.key % 12) + 12) % 12;
    ctx.scale = pack::scaleMask(fx.scale);
    Clock clk;
    clk.bpm = fx.bpm;
    clk.sr = audioRate;
    clk.running = true;
    clk.inc16 = fx.bpm / 60.0 * 4 / audioRate;
    InsertSlot s = fx.ins;
    s.on = 1;
    s.key = -1; s.keyPad = -1; // (a key from another track is not there: the take keys itself)
    // (a pre-roll of silence first, as the track's insert has had before the clip: its parameters' glides settled)
    const long pre = long(audioRate / 2) / B * B;
    std::vector<float> zl(size_t(B), 0.f), zr(size_t(B), 0.f);
    for (long i = -pre; i < n; i += B) {
        const int m = int(std::min<long>(B, n - i));
        clk.pos16 = fx.pos16 + double(i) * clk.inc16;
        ctx.pos16 = clk.pos16; ctx.inc16 = clk.inc16;
        if (i < 0) { std::fill(zl.begin(), zl.end(), 0.f); std::fill(zr.begin(), zr.end(), 0.f); proc->process(s, zl.data(), zr.data(), B, clk, fx.seed, &ctx, nullptr); continue; }
        proc->process(s, L + i, R + i, m, clk, fx.seed, &ctx, nullptr);
    }
}

std::vector<int16_t> editTake(const std::vector<int16_t>& in, int op, long from, long to, std::vector<int16_t>& clip, float gainDb, const EffectSpec* fx) {
    const long N = long(in.size() / 2);
    from = std::clamp(from, 0L, N);
    to = std::clamp(to, from, N);
    const long n = to - from;
    auto region = [&]() { return std::vector<int16_t>(in.begin() + from * 2, in.begin() + to * 2); };
    std::vector<int16_t> out = in;
    switch (op) {
    case AE_COPY: clip = region(); return out;
    case AE_CUT:
        clip = region();
        out.erase(out.begin() + from * 2, out.begin() + to * 2);
        return out;
    case AE_CROP: return region();
    case AE_PASTE:
        if (clip.empty()) return {};
        out.erase(out.begin() + from * 2, out.begin() + to * 2);
        out.insert(out.begin() + from * 2, clip.begin(), clip.end());
        return out;
    case AE_SILENCE: std::fill(out.begin() + from * 2, out.begin() + to * 2, int16_t(0)); return out;
    case AE_REVERSE:
        for (long a = from, b = to - 1; a < b; ++a, --b) { std::swap(out[size_t(a * 2)], out[size_t(b * 2)]); std::swap(out[size_t(a * 2 + 1)], out[size_t(b * 2 + 1)]); }
        return out;
    case AE_NORMALISE: { // the region's peak to full scale less 0.1 dB, both sides by one gain
        int pk = 0;
        for (long i = from * 2; i < to * 2; ++i) pk = std::max(pk, std::abs(int(in[size_t(i)])));
        if (pk == 0) return out;
        const double g = 32767.0 * s88m::pow(10.0, -0.1 / 20) / pk;
        for (long i = from * 2; i < to * 2; ++i) out[size_t(i)] = int16_t(std::clamp(std::lround(in[size_t(i)] * g), -32768L, 32767L));
        return out;
    }
    case AE_FADE_IN: case AE_FADE_OUT: // a smooth fade (sin squared) across the region
        for (long i = 0; i < n; ++i) {
            const double u = n > 1 ? double(i) / double(n - 1) : 1.0, s = s88m::sin(PI_A / 2 * (op == AE_FADE_IN ? u : 1 - u)), g = s * s;
            for (int c = 0; c < 2; ++c) { const size_t k = size_t((from + i) * 2 + c); out[k] = int16_t(std::lround(in[k] * g)); }
        }
        return out;
    case AE_GAIN: {
        const double g = s88m::pow(10.0, double(gainDb) / 20);
        for (long i = from * 2; i < to * 2; ++i) out[size_t(i)] = int16_t(std::clamp(std::lround(in[size_t(i)] * g), -32768L, 32767L));
        return out;
    }
    case AE_EFFECT: {
        if (fx == nullptr || n == 0) return out;
        std::vector<float> L(static_cast<size_t>(n)), R(static_cast<size_t>(n));
        for (long i = 0; i < n; ++i) { L[size_t(i)] = float(in[size_t((from + i) * 2)]) / 32768.f; R[size_t(i)] = float(in[size_t((from + i) * 2 + 1)]) / 32768.f; }
        renderEffect(L.data(), R.data(), n, *fx);
        for (long i = 0; i < n; ++i) { out[size_t((from + i) * 2)] = q16(L[size_t(i)]); out[size_t((from + i) * 2 + 1)] = q16(R[size_t(i)]); }
        return out;
    }
    default: return out;
    }
}

double clipSteps(const Clip& c, double secPerStep) {
    if (c.warp) return warpSteps(c, secPerStep);
    const double total = double(c.playLen()) * c.loops;
    if (c.lock) return total / (audioRate * 60.0 / (c.bpm * 4));
    return secPerStep > 0 ? total / audioRate / secPerStep : 0;
}

void renderClip(const Clip& c, double s0, double ds, int n, double sr, double secPerStep, float* L, float* R, StretchRt* st, const TempoClock* bend) {
    if (n <= 0 || ds <= 0 || c.mute) return;
    if (c.warp) { renderWarp(c, s0, ds, n, sr, secPerStep, L, R, bend); return; }
    if (!c.pcm) return;
    const long len = c.playLen();
    if (len <= 0) return;
    const double total = double(len) * c.loops;
    const int16_t* d = c.pcm->data();
    const long base = c.from;
    // frames of the take a sixteenth of the song: tempo-locked at its bpm, free at its own speed
    const double fps = c.lock ? audioRate * 60.0 / (c.bpm * 4) : secPerStep * audioRate;
    const double dfr = ds * fps;                 // the take's frames an output sample, as the song moves
    const double pitch = audioRate / sr;         // ... as its own speed would read it
    const bool own16 = bend != nullptr && (!c.lock || bend->map->steady(c.at, c.at + total / fps) == c.bpm); // (on a curve, at its own speed all along)
    const bool stretched = bend != nullptr ? !own16 : std::fabs(dfr - pitch) > 1e-9 * pitch;
    const double x0 = bend != nullptr ? bend->sample(s0) : 0, clipX = bend != nullptr ? bend->sample(c.at) : 0,
        xAt = c.lock ? clipX : std::ceil(clipX - 1e-5); // (this span's sample, and the clip's: a free one on a whole one, as a note is and as it was recorded)
    const float g = float(s88m::pow(10.0, double(c.gain) / 20)) / 32768.f;
    // (where the clip's first frame falls: past the block, nothing; the block wholly past its end, nothing)
    const double fr0 = own16 ? (x0 - xAt) * pitch : (s0 - c.at) * fps, fr1 = fr0 + (own16 ? pitch : dfr) * n;
    if (fr1 < -1 || fr0 >= total) return;
    const long takeLen = long(c.pcm->size() / 2);
    auto frame = [&](long f, int ch) -> float { // a frame of the clip's pass (looped), 0 outside it
        if (f < 0 || f >= len) {
            if (c.loops > 1 && f >= 0) f %= len;
            // (the two frames either side of a trim, where the take has them: what the cubic read leans on at the clip's
            // edge, so a take cut in two (audio.split) plays across the cut as it did uncut, at any rate; never played itself)
            else if (stretched || c.loops > 1 || f < -2 || f > len + 1 || base + f < 0 || base + f >= takeLen) return 0.f;
        }
        return float(d[size_t((base + f) * 2 + ch)]);
    };
    auto read = [&](double p, float& l, float& r) { // the take at fractional frame p of the clip (looped), cubic
        if (p < 0 || p >= total) { l = r = 0; return; }
        const double q = c.loops > 1 ? std::fmod(p, double(len)) : p;
        const long i = long(std::floor(q));
        const float f = float(q - double(i));
        if (f < 1e-6f) { l = frame(i, 0); r = frame(i, 1); return; }
        l = cubic(frame(i - 1, 0), frame(i, 0), frame(i + 1, 0), frame(i + 2, 0), f);
        r = cubic(frame(i - 1, 1), frame(i, 1), frame(i + 1, 1), frame(i + 2, 1), f);
    };
    const double G = std::max(64.0, std::round(0.0232 * sr)); // a stretched clip's grain hop (output samples): 1024 at 44.1 kHz
    // WSOLA: grain j's start in the take, near the song's place (j G dfr) and lined up with grain j-1's continuation
    StretchRt own;
    if (st == nullptr) st = &own;
    if (st->media != c.media || std::fabs(st->at - c.at) > 1e-9) { *st = StretchRt(); st->media = c.media; st->at = c.at; }
    const double lim = total - 2 * G * pitch - 1;
    auto nominal = [&](long j) { return std::max(0.0, std::min(bend != nullptr ? (bend->pos(xAt + double(j) * G) - c.at) * fps : double(j) * G * dfr, lim)); };
    auto mono = [&](double p) { // the take at (rounded) frame p of the clip, L + R
        const long i = long(std::lround(p));
        return frame(c.loops > 1 && i >= 0 ? i % len : i, 0) + frame(c.loops > 1 && i >= 0 ? i % len : i, 1);
    };
    auto align = [&](long j, double prev) { // grain j's start given grain j-1's
        const double want = prev + G * pitch, nom = nominal(j);
        const int D = int(std::round(0.010 * audioRate)), W = 256, STEP = 2;
        double best = -1e300, bestA = nom;
        for (int d = -D; d <= D; ++d) {
            const double cand = nom + d;
            if (cand < 0 || cand > lim) continue;
            double acc = 0;
            for (int m = 0; m < W; m += STEP) acc += double(mono(want + m * pitch)) * double(mono(cand + m * pitch));
            if (acc > best) { best = acc; bestA = cand; }
        }
        return bestA;
    };
    auto anchor = [&](long j) -> double {
        if (j <= 0) return 0.0;
        for (int q = 0; q < 2; ++q) if (st->j[q] == j) return st->a[q];
        double prev;
        int qp = -1;
        for (int q = 0; q < 2; ++q) if (st->j[q] == j - 1) qp = q;
        prev = qp >= 0 ? st->a[qp] : j - 1 <= 0 ? 0.0 : nominal(j - 1); // (after a jump: the grain before where the song was)
        const double a = align(j, prev);
        const int slot = st->j[0] == j - 1 ? 1 : 0; // (keep j-1, replace the other)
        st->j[slot] = j; st->a[slot] = a;
        return a;
    };
    for (int i = 0; i < n; ++i) {
        double fr = own16 ? (x0 + i - xAt) * pitch : (s0 + ds * i - c.at) * fps;
        const double rf = std::round(fr);
        if (std::fabs(fr - rf) < 1e-4) fr = rf; // (on the grid: its frame exactly, not a rounding either side of it)
        if (fr < 0) continue;
        if (fr >= total) break;
        // the fades over the whole clip (smooth: sin squared)
        float env = g;
        if (c.fadeIn > 0 && fr < double(c.fadeIn)) { const double s = s88m::sin(PI_A / 2 * fr / double(c.fadeIn)); env *= float(s * s); }
        if (c.fadeOut > 0 && total - fr < double(c.fadeOut)) { const double s = s88m::sin(PI_A / 2 * (total - fr) / double(c.fadeOut)); env *= float(s * s); }
        float l = 0, r = 0;
        if (!stretched) read(fr, l, r);
        else { // tempo-locked at another tempo: grains read at the take's own speed, each from where the song is when it starts
            const double tOut = bend != nullptr ? x0 + i - xAt : fr / dfr; // output samples since the clip's start
            const long k = long(std::floor(tOut / G));
            float wsum = 0;
            for (long j = k; j >= k - 1 && j >= 0; --j) {
                const double tj = double(j) * G, u = (tOut - tj) / (2 * G);
                const float w = j == 0 && k == 0 ? 1.f : float(0.5 - 0.5 * s88m::cos(2 * PI_A * u));
                float gl, gr;
                read(anchor(j) + (tOut - tj) * pitch, gl, gr);
                l += w * gl; r += w * gr; wsum += w;
            }
            if (wsum > 1e-6f && k > 0 && wsum < 0.999f) { l /= wsum; r /= wsum; }
        }
        L[i] += l * env;
        R[i] += r * env;
    }
}

void resolveAudio(Song& s, const MediaStore& m, const std::set<int>* unloaded, WarpPools* pools) {
    for (int t = 0; t < s.nTracks; ++t) {
        Track& tr = s.tracks[size_t(t)];
        if (tr.mode != MODE_AUDIO) { tr.clips.clear(); continue; }
        for (Clip& c : tr.clips) {
            c.pcm = nullptr; c.wave = nullptr; c.waveFrames = 0; c.rate = audioRate; c.warp = nullptr;
            const Media* md = m.find(c.media);
            if (md == nullptr || md->kind != MEDIA_AUDIO || (!md->pcm && !md->wave) || (unloaded != nullptr && unloaded->count(c.media))) continue;
            if (md->wave) { c.wave = md->wave; c.waveFrames = md->wave->n; c.rate = md->wave->rate; } else c.pcm = md->pcm;
            resolveWarp(c);
            if (pools != nullptr && warpNeedsPool(c)) { // (kept from song to song: an edit as it plays goes on from where it was)
                auto& p = (*pools)[size_t(t)];
                if (!p) p = std::make_shared<WarpPool>();
                auto w = std::make_shared<ClipWarp>(*c.warp);
                w->pool = p;
                c.warp = std::move(w);
            }
        }
    }
}

// ---- 14.9: cubes
namespace {
void fftc(std::vector<std::complex<double>>& a, bool inverse) { // radix 2, in place
    const size_t n = a.size();
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(a[i], a[j]);
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double ang = 2 * PI_A / double(len) * (inverse ? 1 : -1);
        const std::complex<double> wl(s88m::cos(ang), s88m::sin(ang));
        for (size_t i = 0; i < n; i += len) {
            std::complex<double> w(1);
            for (size_t j = 0; j < len / 2; ++j) {
                const auto u = a[i + j], v = a[i + j + len / 2] * w;
                a[i + j] = u + v;
                a[i + j + len / 2] = u - v;
                w *= wl;
            }
        }
    }
}
} // namespace

double pitchOf(const float* x, size_t n, double rate, double expectHz) {
    if (x == nullptr || n < 64 || rate <= 0) return 0;
    const double lo = expectHz > 0 ? expectHz / 1.5 : 40, hi = expectHz > 0 ? expectHz * 1.5 : 2000;
    const long lagMin = std::max(2L, long(rate / hi)), lagMax = std::min(long(n / 2), long(rate / lo) + 1);
    if (lagMax <= lagMin || n < size_t(lagMax) + 2) return 0;
    const size_t w = std::min(n - size_t(lagMax) - 2, size_t(rate * 0.1) + size_t(lagMax)), L = size_t(lagMax) + 2;
    if (w < 32) return 0;
    double best = -1e300, bestLag = 0;
    // r[lag] = sum over i < w of x[i] x[i + lag], normalised by both windows' energies: the cross terms by FFT (the
    // window against itself and the lags after it, no wrap at N >= w + L), the energies by running sums
    size_t N = 1;
    while (N < w + L) N <<= 1;
    std::vector<std::complex<double>> A(N), Bf(N);
    for (size_t i = 0; i < w; ++i) A[i] = x[i];
    for (size_t i = 0; i < w + L && i < n; ++i) Bf[i] = x[i];
    fftc(A, false);
    fftc(Bf, false);
    for (size_t k = 0; k < N; ++k) A[k] = std::conj(A[k]) * Bf[k];
    fftc(A, true);
    double e0 = 0;
    for (size_t i = 0; i < w; ++i) e0 += double(x[i]) * double(x[i]);
    double e1 = e0; // (the window at lag 0, slid along: one sample in, one out)
    std::vector<double> r(L, 0);
    for (size_t lag = 0; lag < L; ++lag) {
        if (lag > 0) { const double out = x[lag - 1], in = x[lag + w - 1]; e1 += in * in - out * out; }
        r[lag] = A[lag].real() / double(N) / std::sqrt(e0 * std::max(e1, 0.0) + 1e-30);
    }
    // the first peak near the best (an octave up is preferred to an octave down when they are close)
    for (long lag = lagMin; lag <= lagMax; ++lag) if (r[size_t(lag)] > best) { best = r[size_t(lag)]; bestLag = double(lag); }
    for (long lag = lagMin; lag <= lagMax; ++lag)
        if (r[size_t(lag)] > 0.9 * best && r[size_t(lag)] >= r[size_t(lag - 1)] && r[size_t(lag)] >= r[size_t(lag + 1)]) { bestLag = double(lag); break; }
    const long L0 = long(bestLag);
    if (L0 > lagMin && L0 < lagMax) { // a parabola through the peak
        const double a = r[size_t(L0 - 1)], b = r[size_t(L0)], c = r[size_t(L0 + 1)], den = a - 2 * b + c;
        if (std::fabs(den) > 1e-12) bestLag = double(L0) + 0.5 * (a - c) / den;
    }
    return bestLag > 0 ? rate / bestLag : 0;
}

std::vector<float> cubeFrame(const float* x, size_t n, double rate, double f0, double t, int pts, double soft) {
    std::vector<float> out(size_t(pts), 0.f);
    if (x == nullptr || n < 8 || f0 <= 0 || pts < 64) return out;
    const int HM = pts / 2 - 1, NP = 4;
    const double P = rate / f0;
    const double start = std::max(0.0, std::min(t * rate, double(n) - NP * P - 40));
    // four periods resampled to NP * pts points (each period pts points), under a Hann window
    const size_t M = size_t(NP * pts);
    std::vector<std::complex<double>> s(M);
    for (size_t i = 0; i < M; ++i) {
        const double p = start + double(i) * P / pts;
        const long k = long(std::floor(p));
        const float f = float(p - double(k));
        auto at = [&](long j) { return j < 0 || size_t(j) >= n ? 0.f : x[size_t(j)]; };
        const double v = cubic(at(k - 1), at(k), at(k + 1), at(k + 2), f);
        s[i] = v * (0.5 - 0.5 * s88m::cos(2 * PI_A * double(i) / double(M)));
    }
    fftc(s, false);
    const int top = int(std::min({ double(HM), 20000 / f0, rate / 2 * 0.95 / f0 }));
    // the harmonics' magnitudes (every NP-th bin), one set of low-peak phases (a quadratic law) for every frame
    std::vector<std::complex<double>> fr(size_t(pts), 0);
    for (int h = 1; h <= HM && h <= top; ++h) {
        // (the size and the turn by the machine's own maths, not the platform's hypot, sine and cosine)
        const double m = s88m::hypot(s[size_t(h * NP)].real(), s[size_t(h * NP)].imag()) * (soft > 0 ? s88m::pow(double(h), -1.1 * soft) : 1.0), ph = -PI_A * double(h) * double(h) / HM;
        fr[size_t(h)] = std::complex<double>(m * s88m::cos(ph), m * s88m::sin(ph));
        fr[size_t(pts - h)] = std::conj(fr[size_t(h)]);
    }
    fftc(fr, true);
    double mx = 0;
    for (int i = 0; i < pts; ++i) mx = std::max(mx, std::fabs(fr[size_t(i)].real()));
    for (int i = 0; i < pts; ++i) out[size_t(i)] = mx > 0 ? float(fr[size_t(i)].real() * 0.95 / mx) : 0.f;
    return out;
}

std::vector<int16_t> cubePcm(const std::vector<std::vector<float>>& frames) {
    std::vector<int16_t> out;
    for (const auto& f : frames) for (float v : f) out.push_back(q16(v));
    return out;
}

WaveSet cubeSet(const Media& m, const std::string& name) {
    if (m.kind != MEDIA_CUBE || !m.pcm) return {};
    return cubeWaveSet(name, "CUBE", m.pts, m.dims, *m.pcm);
}

} // namespace s88
