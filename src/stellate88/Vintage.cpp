// The vintage sample path (docs/STELLATE88.md section 62): the interpolation table, the codecs, the loop's crossfade
// and each SAMPLE operator's coded copies.
#include "Vintage.h"
#include "Model.h"
#include "Samples.h"
#include <array>
#include <map>
#include <mutex>
#include <tuple>
#include "Maths.h"

namespace s88 {

const Sample* SampleAlts::find(int i) const {
    const auto it = std::lower_bound(idx.begin(), idx.end(), i);
    return it != idx.end() && *it == i ? &smp[size_t(it - idx.begin())] : nullptr;
}

namespace vin {

const std::array<std::array<int16_t, 4>, 256>& gaussTable() {
    static const auto t = [] {
        std::array<std::array<int16_t, 4>, 256> w {};
        const double k = 1 / (2 * 0.63 * 0.63);
        for (int i = 0; i < 256; ++i) {
            const double f = i / 256.0, d[4] = { 1 + f, f, 1 - f, 2 - f };
            double g[4], sum = 0;
            for (int q = 0; q < 4; ++q) sum += g[q] = s88m::exp(-d[q] * d[q] * k);
            int tot = 0, big = 0;
            for (int q = 0; q < 4; ++q) {
                w[size_t(i)][size_t(q)] = int16_t(std::lround(g[q] / sum * 2048));
                tot += w[size_t(i)][size_t(q)];
                if (g[q] > g[big]) big = q;
            }
            w[size_t(i)][size_t(big)] = int16_t(w[size_t(i)][size_t(big)] + 2048 - tot); // (they sum to 2048: a level stays the level)
        }
        return w;
    }();
    return t;
}

// ---------------------------------------------------------------- BLOCK
int blockPredict(int filter, int p1, int p2) {
    switch (filter) {
    case 1: return p1 + ((-p1) >> 4);
    case 2: return p1 * 2 + ((-p1 * 3) >> 5) - p2 + (p2 >> 4);
    case 3: return p1 * 2 + ((-p1 * 13) >> 6) - p2 + ((p2 * 3) >> 4);
    default: return 0;
    }
}
namespace {
// a code decoded (15-bit units): its value, the predictor, clamped to 16 bits, kept to 15 (wrapping)
inline int blockFrame(int code, int shift, int filter, int p1, int p2) {
    int s = shift <= 12 ? (code * (1 << shift)) >> 1 : (code < 0 ? -2048 : 0);
    s = std::clamp(s + blockPredict(filter, p1, p2), -32768, 32767);
    return int(int16_t(uint16_t(s) << 1)) >> 1;
}
} // namespace

std::vector<uint8_t> blockEncode(const std::vector<int16_t>& in) {
    const size_t nb = (in.size() + 15) / 16;
    std::vector<uint8_t> out(nb * 9, 0);
    int p1 = 0, p2 = 0;
    for (size_t b = 0; b < nb; ++b) {
        int t[16];
        for (int j = 0; j < 16; ++j) { const size_t i = b * 16 + size_t(j); t[j] = i < in.size() ? in[i] >> 1 : 0; }
        double best = 1e300;
        int bs = 0, bf = 0, bc[16] = {}, b1 = 0, b2 = 0;
        for (int f = 0; f < 4; ++f)
            for (int sh = 0; sh <= 12; ++sh) {
                int q1 = p1, q2 = p2, c[16];
                double err = 0;
                for (int j = 0; j < 16 && err < best; ++j) {
                    const int r = t[j] - blockPredict(f, q1, q2);
                    const int code = int(std::clamp(std::lround(double(r) * 2 / double(1 << sh)), -8L, 7L));
                    const int s = blockFrame(code, sh, f, q1, q2);
                    err += double(t[j] - s) * double(t[j] - s);
                    c[j] = code;
                    q2 = q1;
                    q1 = s;
                }
                if (err < best) { best = err; bs = sh; bf = f; b1 = q1; b2 = q2; std::copy(c, c + 16, bc); }
            }
        uint8_t* o = &out[b * 9];
        o[0] = uint8_t(bs << 4 | bf << 2 | (b + 1 == nb ? 1 : 0)); // (the last block's END flag)
        for (int j = 0; j < 16; j += 2) o[1 + j / 2] = uint8_t((bc[j] & 15) << 4 | (bc[j + 1] & 15));
        p1 = b1;
        p2 = b2;
    }
    return out;
}

std::vector<int16_t> blockDecode(const std::vector<uint8_t>& in, size_t frames) {
    std::vector<int16_t> out(frames, 0);
    int p1 = 0, p2 = 0;
    for (size_t b = 0; b * 9 + 9 <= in.size() && b * 16 < frames; ++b) {
        const uint8_t* o = &in[b * 9];
        const int sh = o[0] >> 4, f = (o[0] >> 2) & 3;
        for (int j = 0; j < 16; ++j) {
            const int nib = (j & 1) ? o[1 + j / 2] & 15 : o[1 + j / 2] >> 4;
            const int s = blockFrame(nib >= 8 ? nib - 16 : nib, sh, f, p1, p2);
            p2 = p1;
            p1 = s;
            if (b * 16 + size_t(j) < frames) out[b * 16 + size_t(j)] = int16_t(s * 2);
        }
    }
    return out;
}

// ---------------------------------------------------------------- ADPCM
const int16_t ADPCM_STEPS[89] = { 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97,
    107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166,
    1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493,
    10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767 };
namespace {
const int ADPCM_INDEX[8] = { -1, -1, -1, -1, 2, 4, 6, 8 };
struct AdState { int pred = 0, index = 0; };
// a code applied: the predictor moved by the step's parts the code's bits say, the step moved by the code's size
inline int adApply(AdState& a, int code) {
    const int step = ADPCM_STEPS[a.index];
    int d = step >> 3;
    if (code & 4) d += step;
    if (code & 2) d += step >> 1;
    if (code & 1) d += step >> 2;
    a.pred = std::clamp(a.pred + ((code & 8) ? -d : d), -32768, 32767);
    a.index = std::clamp(a.index + ADPCM_INDEX[code & 7], 0, 88);
    return a.pred;
}
} // namespace

std::vector<uint8_t> adpcmEncode(const std::vector<int16_t>& in) {
    std::vector<uint8_t> out((in.size() + 1) / 2, 0);
    AdState a;
    for (size_t i = 0; i < in.size(); ++i) {
        int diff = in[i] - a.pred, code = 0, step = ADPCM_STEPS[a.index];
        if (diff < 0) { code = 8; diff = -diff; }
        if (diff >= step) { code |= 4; diff -= step; }
        step >>= 1;
        if (diff >= step) { code |= 2; diff -= step; }
        step >>= 1;
        if (diff >= step) code |= 1;
        adApply(a, code);
        out[i / 2] = uint8_t(out[i / 2] | (i & 1 ? code << 4 : code));
    }
    return out;
}

std::vector<int16_t> adpcmDecode(const std::vector<uint8_t>& in, size_t frames) {
    std::vector<int16_t> out(frames, 0);
    AdState a;
    for (size_t i = 0; i < frames && i / 2 < in.size(); ++i) out[i] = int16_t(adApply(a, (i & 1) ? in[i / 2] >> 4 : in[i / 2] & 15));
    return out;
}

// ---------------------------------------------------------------- a byte a frame
uint8_t mulawEncode(float x) {
    const float a = std::min(1.f, std::fabs(std::isfinite(x) ? x : 0.f));
    const int q = int(std::lround(s88m::log(1 + 255.0 * a) / s88m::log(256.0) * 127));
    return uint8_t((x < 0 && q > 0 ? 128 : 0) | std::min(127, q));
}
float mulawDecode(uint8_t b) {
    const double m = (b & 127) / 127.0, a = (s88m::pow(256.0, m) - 1) / 255;
    return float(b & 128 ? -a : a);
}

namespace {
// each byte's float: MULAW's, and LINEAR8's (the byte is its signed step)
const float* mulawTable() {
    static const auto t = [] { std::array<float, 256> x {}; for (int c = 0; c < 256; ++c) x[size_t(c)] = mulawDecode(uint8_t(c)); return x; }();
    return t.data();
}
const float* linearTable() {
    static const auto t = [] { std::array<float, 256> x {}; for (int c = 0; c < 256; ++c) x[size_t(c)] = float(int8_t(c)) / 128; return x; }();
    return t.data();
}
} // namespace

Frames roundTrip(const Frames& in, int codec) {
    const size_t n = in.size();
    const FrameRef d = in.data();
    if (codec == CODEC_MULAW || codec == CODEC_LINEAR8) {
        std::vector<uint8_t> b(n);
        for (size_t i = 0; i < n; ++i) b[i] = codec == CODEC_MULAW ? mulawEncode(d[i]) : uint8_t(int8_t(std::clamp(std::lround(double(d[i]) * 128), -128L, 127L)));
        return Frames(std::move(b), codec == CODEC_MULAW ? mulawTable() : linearTable());
    }
    if (codec != CODEC_BLOCK && codec != CODEC_ADPCM) return Frames(in.floats());
    std::vector<int16_t> pcm(n);
    for (size_t i = 0; i < n; ++i) pcm[i] = int16_t(std::clamp(std::lround(double(std::isfinite(d[i]) ? d[i] : 0.f) * 32767), -32768L, 32767L));
    return Frames(codec == CODEC_BLOCK ? blockDecode(blockEncode(pcm), n) : adpcmDecode(adpcmEncode(pcm), n), FrameRef::MADE16);
}

void loopCrossfade(std::vector<float>& d, int loop, int end, int n) {
    end = std::min(end, int(d.size()));
    n = std::min({ n, loop, end - loop - 1 });
    if (loop < 0 || n <= 0) return;
    const double h = 1.5707963267948966 / n;
    for (int i = 0; i < n; ++i) {
        const double th = (i + 1) * h;
        const size_t a = size_t(end - n + i), b = size_t(loop - n + i);
        d[a] = float(double(d[a]) * s88m::cos(th) + double(d[b]) * s88m::sin(th));
    }
}

// ---------------------------------------------------------------- the operators' copies
namespace {
using Key = std::tuple<const void*, int, int, int, int>; // the data, the codec, the crossfade's frames, the loop
std::mutex cacheMu;
struct Copy { std::weak_ptr<const Frames> of; std::shared_ptr<const Frames> made; }; // (OF: another recording may come to be at the same place)
std::map<Key, Copy> cache;
constexpr size_t maxFrames = size_t(16) << 20; // (an operator's copies: past this, its samples play as stored)

std::shared_ptr<const Frames> coded(const Sample& sm, int codec, int xf) {
    const int len = int(sm.length()), end = sm.loopEnd > 0 ? std::min(sm.loopEnd, len) : len;
    if (sm.loop < 0) xf = 0;
    if (codec == CODEC_NONE && xf <= 0) return sm.data;
    const Key k { sm.data.get(), codec, xf, sm.loop, end };
    std::lock_guard<std::mutex> lock(cacheMu);
    auto it = cache.find(k);
    if (it != cache.end() && it->second.of.lock() == sm.data) return it->second.made;
    auto d = std::make_shared<const Frames>(roundTrip(*sm.data, codec));
    if (xf > 0) { auto x = d->floats(); loopCrossfade(x, sm.loop, end, xf); d = std::make_shared<const Frames>(std::move(x)); }
    cache[k] = { sm.data, d };
    return d;
}

void make(Op& o, const Bank& b) {
    o.alt.reset();
    if (o.type != OP_SAMPLE || o.sample < 0 || size_t(o.sample) >= b.samples.size()) return;
    const int codec = std::clamp(o.codec, 0, CODEC_COUNT - 1);
    if (codec == CODEC_NONE && o.xfade <= 0) return;
    const Sample& own = b.samples[size_t(o.sample)];
    std::vector<int> idx;
    if ((o.nsl > 0 && o.slice != -1) || own.groupIndex < 0) idx.push_back(o.sample); // (a chop the operator carries: that recording)
    else for (size_t i = 0; i < b.samples.size(); ++i) if (b.samples[i].groupIndex == own.groupIndex) idx.push_back(int(i));
    auto alt = std::make_shared<SampleAlts>();
    size_t frames = 0;
    for (int i : idx) {
        const Sample& sm = b.samples[size_t(i)];
        if (!sm.data || sm.length() < 2 || (frames += sm.length()) > maxFrames) continue;
        Sample c = sm;
        c.data = coded(sm, codec, int(std::lround(std::clamp(o.xfade, 0.f, maxXfadeMs) / 1000 * float(sm.rate))));
        alt->idx.push_back(i);
        alt->smp.push_back(std::move(c));
    }
    if (!alt->idx.empty()) o.alt = std::move(alt);
}
} // namespace

void resolveVintage(Song& s, const Bank& b) {
    for (auto& tr : s.tracks)
        for (int g = 0; g <= int(tr.sounds.size()); ++g) {
            for (auto& o : tr.sound(g).ops) make(o, b);
            for (auto& p : tr.kitOf(g)) for (auto& o : p.ops) make(o, b);
        }
    // copies that no song has any more go (the one that plays still has its own while the next is made)
    const std::lock_guard<std::mutex> lock(cacheMu);
    for (auto q = cache.begin(); q != cache.end();) q = q->second.made.use_count() == 1 ? cache.erase(q) : std::next(q);
}

} // namespace vin
} // namespace s88
