#include "Tables.h"
#include "Heap.h"
#include "Json.h"
#include "S88Fft.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <complex>
#include <cstring>
#include <mutex>
#include "Maths.h"

namespace s88 {

namespace {
constexpr double PI_ = 3.14159265358979323846;

// The old raw tables: 8 saws then 8 squares (2^k harmonics each), then 8 drawn
struct Raw {
    float t[24][256];
    Raw() {
        for (int k = 0; k < 16; ++k) {
            const int n = 1 << (k & 7);
            const bool odd = k >= 8;
            double peak = 0, v[256];
            for (int i = 0; i < 256; ++i) {
                double s = 0;
                for (int h = 1, c = 0; c < n && h < 128; h += odd ? 2 : 1, ++c) s += s88m::sin(2 * PI_ * h * i / 256) / h;
                v[i] = s;
                peak = std::max(peak, std::fabs(s));
            }
            for (int i = 0; i < 256; ++i) t[k][i] = float(v[i] / peak);
        }
        for (int k = 0; k < 8; ++k) {
            double v[256], pk = 0;
            for (int i = 0; i < 256; ++i) {
                const double w = 2 * PI_ * i / 256;
                const double sq = s88m::sin(w * k);
                v[i] = s88m::sin(w + s88m::sin(w * (1 + k * 0.5)) * k * 0.35) * (1 - k * 0.04) + (k > 4 ? 0.2 * (sq > 0 ? 1 : sq < 0 ? -1 : 0) : 0);
                pk = std::max(pk, std::fabs(v[i]));
            }
            for (int i = 0; i < 256; ++i) t[16 + k][i] = float(v[i] / pk);
        }
    }
};
const Raw& raw() { static const Raw r; return r; }

int b64(char c) {
    if (c >= 'A' && c <= 'Z') return c - 'A';
    if (c >= 'a' && c <= 'z') return c - 'a' + 26;
    if (c >= '0' && c <= '9') return c - '0' + 52;
    if (c == '+' || c == '-') return 62;
    if (c == '/' || c == '_') return 63;
    return -1;
}
std::vector<uint8_t> unbase64(const std::string& s) {
    std::vector<uint8_t> out;
    uint32_t acc = 0;
    int bits = 0;
    for (char c : s) {
        const int v = b64(c);
        if (v < 0) continue;
        acc = (acc << 6) | uint32_t(v);
        bits += 6;
        if (bits >= 8) { bits -= 8; out.push_back(uint8_t((acc >> bits) & 255)); }
    }
    return out;
}
} // namespace

const float* table(int i) { return raw().t[std::clamp(i, 0, 23)]; }

void dimsFor(const Json& j, int frames, int* dims) {
    dims[0] = frames; dims[1] = 1; dims[2] = 1;
    if (!j.isArray() || j.size() != 3) return;
    int d[3];
    for (size_t k = 0; k < 3; ++k) {
        const double v = j[k].num(0);
        if (!(v >= 1 && v <= WaveSet::maxFrames)) return;
        d[k] = int(v);
    }
    if (d[0] * d[1] * d[2] != frames) return;
    dims[0] = d[0]; dims[1] = d[1]; dims[2] = d[2];
}

void cornersOf(const WaveSet& s, const float* p, Corners& out, int wrap) {
    out.n = 0;
    int i0[3], i1[3];
    float f[3];
    for (int a = 0; a < 3; ++a) {
        const int n = std::max(1, s.dims[a]);
        if ((wrap >> a) & 1) { // a circle: round, and from the last frame on to the first
            float x = std::isfinite(p[a]) ? p[a] - float(n) * std::floor(p[a] / float(n)) : 0.f;
            if (!(x < float(n))) x = 0;
            i0[a] = std::clamp(int(x), 0, n - 1);
            i1[a] = (i0[a] + 1) % n;
            f[a] = i1[a] == i0[a] ? 0.f : x - float(i0[a]);
            continue;
        }
        const float x = std::isfinite(p[a]) ? std::clamp(p[a], 0.f, float(n - 1)) : 0.f;
        i0[a] = std::min(n - 1, int(x));
        i1[a] = std::min(n - 1, i0[a] + 1);
        f[a] = x - float(i0[a]);
        if (i1[a] == i0[a]) f[a] = 0;
    }
    for (int c = 0; c < 8; ++c) {
        const float w = ((c & 1) ? f[0] : 1 - f[0]) * ((c & 2) ? f[1] : 1 - f[1]) * ((c & 4) ? f[2] : 1 - f[2]);
        if (w <= 0) continue;
        const int fr = s.frameAt((c & 1) ? i1[0] : i0[0], (c & 2) ? i1[1] : i0[1], (c & 4) ? i1[2] : i0[2]);
        out.frame[out.n] = std::clamp(fr, 0, std::max(0, s.frames - 1));
        out.w[out.n++] = w;
    }
    if (out.n == 0) { out.frame[0] = 0; out.w[0] = 1; out.n = 1; }
}

struct WaveSet::Pending {
    std::mutex mutex; // (one at a time works it out)
    // A resident card's copies share this Pending, but each keeps its
    // own usage stamp. Streamed pieces can be replaced and never use it.
    std::shared_ptr<const std::vector<float>> levels, framesRaw;
    std::shared_ptr<const std::vector<uint32_t>> offsets;
    std::vector<int16_t> pcm; // frames * pts, as stored
    double (*make)(double x, double y, double z, double p) = nullptr; // or it is worked out: at X, Y, Z and the phase, 0..1 each
    std::shared_ptr<const std::vector<float>> made; // (what make gave, once it was asked)
};

namespace {
constexpr double SPI = 3.14159265358979323846;
constexpr double SUNG_PHASE_SPREAD = 0.9; // (how far apart the sung cube's upper harmonics' phases are: 0 a pulse, 1 random)
// the mips, level offsets and raw frames of w (its pts, h0 and nlev set) from frames of w.pts points
void buildMips(const WaveSet& w, const std::vector<std::vector<float>>& frames) {
    const int P = w.pts, F = w.frames, L = w.nlev;
    const bool longFrames = P > WaveSet::points;
    std::vector<int> top(size_t(F), 0); // each frame's first stored level (a 256-point set: all of them, as always)
    std::vector<std::complex<double>> spec(static_cast<size_t>(P)); // (one frame's at a time, worked out twice: all of a cube's are 4 MB)
    size_t total = 0;
    // the SUNG VOWEL CUBE (the singer's CUBE engine, Speech.cpp): its frames' phases set again, the pulse in the middle
    // of the frame (CUBE's grains are centred there) and the harmonics above the first few a little apart (the same
    // for every frame, so two crossfaded never cancel): the stored low-peak phases put the high band's energy in a
    // narrower part of the period than a singer's (excitation sharpness 2.9..3.3 measured against 2.06,
    // docs/VOICE-MEASURED.md, reason 7). Each frame keeps its level (its peak as stored)
    const bool sung = w.name == "SUNG VOWEL CUBE";
    std::vector<double> keepPeak(size_t(F), 0.0);
    const FftPlan fwdPlan(P);
    const auto spectrum = [&](int f) {
        const auto& src = frames[size_t(f)];
        for (int i = 0; i < P; ++i) spec[size_t(i)] = i < int(src.size()) ? double(src[size_t(i)]) : 0.0;
        if (sung) for (int i = 0; i < P && i < int(src.size()); ++i) keepPeak[size_t(f)] = std::max(keepPeak[size_t(f)], std::fabs(double(src[size_t(i)])));
        fwdPlan.run(spec, false, false);
        spec[0] = 0; // no DC
        if (sung) {
            uint32_t r = 0x5EED1234u;
            for (int h = 1; h < P / 2; ++h) {
                r = r * 1664525u + 1013904223u;
                const double u = double(int32_t(r)) / 2147483648.0; // -1..1
                const double spreadK = std::clamp((h - 3) / 12.0, 0.0, 1.0) * SUNG_PHASE_SPREAD;
                const double ph = -SPI * h + SPI * spreadK * u;
                const double m = std::abs(spec[size_t(h)]);
                spec[size_t(h)] = s88m::polar(m, ph);
                spec[size_t(P - h)] = std::conj(spec[size_t(h)]);
            }
        }
    };
    for (int f = 0; f < F; ++f) {
        if (longFrames) { // its top harmonic (80 dB under its loudest): the levels above the one that holds it are that one
            spectrum(f);
            double mx = 0;
            int hf = 1;
            for (int h = 1; h < P / 2; ++h) mx = std::max(mx, std::abs(spec[size_t(h)]));
            for (int h = 1; h < P / 2; ++h) if (std::abs(spec[size_t(h)]) > mx * 1e-4) hf = h;
            int l = 0;
            while (l < L - 1 && (w.h0 >> (l + 1)) >= hf) ++l;
            top[size_t(f)] = l;
        }
        for (int l = top[size_t(f)]; l < L; ++l) total += size_t(w.size(l));
    }
    if (!heap::fits((total + size_t(F) * WaveSet::points + 1024) * sizeof(float), total * sizeof(float))) return w.go();
    auto mips = std::make_shared<std::vector<float>>(total, 0.f);
    auto loff = std::make_shared<std::vector<uint32_t>>(size_t(F) * size_t(L), 0u);
    auto rw = std::make_shared<std::vector<float>>(size_t(F) * WaveSet::points, 0.f);
    std::vector<std::complex<double>> buf;
    std::vector<FftPlan> invPlans(static_cast<size_t>(L));
    for (int l = 0; l < L; ++l) invPlans[size_t(l)].init(w.size(l));
    const FftPlan rawPlan(WaveSet::points);
    size_t at = 0;
    for (int f = 0; f < F; ++f) {
        spectrum(f);
        const size_t first = at;
        double peak = 0;
        for (int l = top[size_t(f)]; l < L; ++l) {
            const int n = w.size(l), H = w.h0 >> l;
            buf.assign(size_t(n), 0);
            for (int h = 1; h <= H && h < P / 2 && h < n / 2; ++h) {
                buf[size_t(h)] = spec[size_t(h)] * (double(n) / P);
                buf[size_t(n - h)] = spec[size_t(P - h)] * (double(n) / P);
            }
            invPlans[size_t(l)].run(buf, true, false);
            float* out = mips->data() + at;
            for (int i = 0; i < n; ++i) out[i] = float(buf[size_t(i)].real() / n);
            if (l == top[size_t(f)]) for (int i = 0; i < n; ++i) peak = std::max(peak, std::fabs(double(out[i]))); // (normalised on the full band's peak)
            (*loff)[size_t(f) * size_t(L) + size_t(l)] = uint32_t(at);
            at += size_t(n);
        }
        for (int l = 0; l < top[size_t(f)]; ++l) (*loff)[size_t(f) * size_t(L) + size_t(l)] = uint32_t(first);
        // (the sung cube's frames as loud as they were stored: peak 0.95 before their phases moved, against 1 for the rest)
        const double pk = sung ? keepPeak[size_t(f)] : peak;
        const float g = pk > 1e-9 ? float(1 / pk) : 0.f;
        for (size_t i = first; i < at; ++i) (*mips)[i] *= g;
        // raw: the frame as stored; a longer one band-limited to 256 points (127 harmonics)
        float* r = rw->data() + size_t(f) * WaveSet::points;
        const auto& src = frames[size_t(f)];
        if (!longFrames) for (int i = 0; i < WaveSet::points && i < int(src.size()); ++i) r[i] = src[size_t(i)];
        else {
            buf.assign(size_t(WaveSet::points), 0);
            for (int h = 1; h < WaveSet::points / 2; ++h) {
                buf[size_t(h)] = spec[size_t(h)] * (double(WaveSet::points) / P);
                buf[size_t(WaveSet::points - h)] = spec[size_t(P - h)] * (double(WaveSet::points) / P);
            }
            rawPlan.run(buf, true, false);
            for (int i = 0; i < WaveSet::points; ++i) r[i] = float(buf[size_t(i)].real() / WaveSet::points);
        }
        double rp = 0;
        for (int i = 0; i < WaveSet::points; ++i) rp = std::max(rp, std::fabs(double(r[i])));
        for (int i = 0; i < WaveSet::points; ++i) r[i] = rp > 0 ? float(r[i] / rp) : 0.f;
    }
    if (longFrames) w.loff = std::move(loff); // (a 256-point set's levels are where they always were: level() needs no table)
    w.raw = std::move(rw);
    w.mips = std::move(mips); // (last: ready() goes by it)
}

void setLength(WaveSet& w, int pts) {
    w.pts = pts == 1024 || pts == 2048 ? pts : 256;
    w.h0 = w.pts / 2 > 128 ? w.pts / 2 : 128;
    w.nlev = 1;
    while ((w.h0 >> w.nlev) >= 1) ++w.nlev; // 128 harmonics: 8 levels (128 .. 1); 512: 10; 1024: 11
}
} // namespace

uint32_t songTurn(bool next) {
    static std::atomic<uint32_t> turn { 1 };
    return next ? ++turn : turn.load();
}

namespace {
// what a set sounds while its frames are on their way, or gone: nothing, wherever it is read
const std::shared_ptr<const std::vector<float>>& silence() {
    static const auto s = std::make_shared<const std::vector<float>>(size_t(8192), 0.f); // (a 2048-point frame's longest level)
    return s;
}
} // namespace

size_t WaveSet::madeBytes() const {
    size_t n = points;
    for (int l = 0; l < nlev; ++l) n += size_t(size(l));
    return size_t(frames) * n * sizeof(float) / (pts > points ? 4 : 1);
}
bool WaveSet::lacks() const { return place >= 0 && (!mips || mips == silence()); }
void WaveSet::go() const {
    static const auto start = std::make_shared<const std::vector<uint32_t>>(size_t(maxCardFrames) * 11, 0u); // (every level at its beginning)
    raw = nullptr;
    loff = start;
    mips = silence();
}
void WaveSet::come(std::vector<int16_t>&& pcm) const {
    pending->pcm = std::move(pcm);
    mips = nullptr; loff = nullptr;
    const uint32_t was = used;
    ensure();
    used = was; // (a song asked for it, not this)
    if (lacks()) std::vector<int16_t>().swap(pending->pcm);
}

void WaveSet::ensureRaw() const {
    if (!pending || pending->make == nullptr) return ensure();
    const std::lock_guard<std::mutex> hold(pending->mutex);
    if (raw) return;
    if (!pending->made) {
        if (!heap::fits(size_t(frames) * points * sizeof(float))) return;
        auto fr = std::make_shared<std::vector<float>>(size_t(frames) * points);
        const auto way = [&](int i, int a) { return dims[a] > 1 ? double(i) / (dims[a] - 1) : 0.5; };
        for (int f = 0; f < frames; ++f)
            for (int i = 0; i < points; ++i)
                (*fr)[size_t(f) * points + size_t(i)] = float(pending->make(way(f % dims[0], 0), way(f / dims[0] % dims[1], 1), way(f / dims[0] / dims[1], 2), double(i) / points));
        pending->made = fr;
    }
    raw = pending->made;
}

void WaveSet::ensure() const {
    used = songTurn();
    if (pending && pending->make != nullptr) { // (its waves are made beside it: an LFO may be reading its frames)
        if (mips) return;
        ensureRaw();
        const std::lock_guard<std::mutex> hold(pending->mutex);
        if (mips || !raw || !heap::fits(size_t(frames) * size_t(pts + 32) * sizeof(float))) return;
        std::vector<std::vector<float>> fr;
        for (int f = 0; f < frames; ++f) fr.emplace_back(raw->begin() + long(f) * points, raw->begin() + long(f + 1) * points);
        WaveSet w; w.name = name; w.frames = frames; setLength(w, points);
        buildMips(w, fr);
        loff = w.loff; mips = w.mips;
        return;
    }
    if (!pending || (mips && (mips != silence() || pending->pcm.empty()))) return; // (silent with its frames here: there was no memory for its waves)
    const std::lock_guard<std::mutex> hold(pending->mutex);
    if (mips && (mips != silence() || pending->pcm.empty())) return;
    if (place < 0 && pending->levels) {
        raw = pending->framesRaw;
        loff = pending->offsets;
        mips = pending->levels;
        return;
    }
    if (pending->pcm.empty() || !heap::fits(size_t(frames) * size_t(pts + 32) * sizeof(float))) return go();
    std::vector<std::vector<float>> fr(static_cast<size_t>(frames), std::vector<float>(static_cast<size_t>(pts)));
    for (int f = 0; f < frames; ++f)
        for (int i = 0; i < pts; ++i) fr[size_t(f)][size_t(i)] = float(pending->pcm[size_t(f) * size_t(pts) + size_t(i)]) / 32768.f;
    if (place >= 0) std::vector<int16_t>().swap(pending->pcm); // (they can be asked for again)
    loff = nullptr;
    buildMips(*this, fr);
    if (place < 0) {
        pending->framesRaw = raw;
        pending->offsets = loff;
        pending->levels = mips;
    }
}

WaveSet cubeWaveSet(const std::string& name, const std::string& cat, int pts, const int* dims, const std::vector<int16_t>& pcm) {
    WaveSet w;
    setLength(w, pts);
    const size_t P = size_t(w.pts);
    const int frames = std::min(int(pcm.size() / P), WaveSet::maxCardFrames);
    if (frames <= 0) return {};
    w.name = name;
    w.cat = cat;
    w.frames = frames;
    w.dims[0] = frames; w.dims[1] = 1; w.dims[2] = 1;
    if (dims != nullptr && dims[0] >= 1 && dims[1] >= 1 && dims[2] >= 1 && dims[0] * dims[1] * dims[2] == frames)
        for (int k = 0; k < 3; ++k) w.dims[k] = dims[k];
    w.pending = std::make_shared<WaveSet::Pending>();
    w.pending->pcm.assign(pcm.begin(), pcm.begin() + long(size_t(frames) * P));
    w.ensure(); // (here, off the audio thread: a copy of the set then shares what it built)
    return w;
}

namespace {
// held: when a unit was last seen to have it. turn: the last song that asked for it
struct Kept { std::string mark; std::shared_ptr<const WaveSet> set; std::chrono::steady_clock::time_point held; unsigned turn; };
unsigned keptTurn = 0;
std::mutex keptMutex;
std::vector<Kept>& keptSets() { static std::vector<Kept> k; return k; } // (the last ones asked for, the newest at the end. The ROM's share its waves)
constexpr size_t keptMost = 96;
} // namespace

std::string keepSet(const WaveSet& w) {
    if (w.frames < 1) return "";
    w.ensure(); if (!w.ready()) return "";
    const std::lock_guard<std::mutex> hold(keptMutex); auto& all = keptSets();
    const auto newest = [&](size_t i) { std::rotate(all.begin() + long(i), all.begin() + long(i) + 1, all.end()); all.back().held = std::chrono::steady_clock::now(); all.back().turn = keptTurn; return all.back().mark; };
    for (size_t i = 0; i < all.size(); ++i) if (all[i].set->mips == w.mips) return newest(i);
    uint64_t h = 1469598103934665603ull; const auto mix = [&](uint32_t v) { h = (h ^ v) * 1099511628211ull; };
    for (int a = 0; a < 3; ++a) mix(uint32_t(w.dims[a]));
    mix(uint32_t(w.pts)); for (float x : *w.mips) { uint32_t v; std::memcpy(&v, &x, sizeof v); mix(v); }
    std::string mark; for (int i = 60; i >= 0; i -= 4) mark += "0123456789abcdef"[(h >> i) & 15];
    for (size_t i = 0; i < all.size(); ++i) if (all[i].mark == mark) return newest(i); // (a drawn set, read again from the song)
    if (all.size() >= keptMost) all.erase(all.begin());
    all.push_back({ mark, std::make_shared<const WaveSet>(w), std::chrono::steady_clock::now(), keptTurn });
    return mark;
}
std::shared_ptr<const WaveSet> keptSet(const std::string& mark) {
    if (mark.empty()) return nullptr;
    const std::lock_guard<std::mutex> hold(keptMutex);
    for (const Kept& k : keptSets()) if (k.mark == mark) return k.set;
    return nullptr;
}

void nextKept() { const std::lock_guard<std::mutex> hold(keptMutex); ++keptTurn; }

void dropKept(bool atOnce) {
    const std::lock_guard<std::mutex> hold(keptMutex); auto& all = keptSets();
    const auto now = std::chrono::steady_clock::now();
    for (Kept& k : all) if (k.set.use_count() > 1) k.held = now;
    // (a unit that sounds has a hold of its own. These wait ten seconds for a song that comes back; or, when little is left, for
    // no more than the units of the song that asked for them, which are made after it is read)
    all.erase(std::remove_if(all.begin(), all.end(), [&](const Kept& k) { return atOnce ? k.set.use_count() == 1 && k.turn != keptTurn : now - k.held > std::chrono::seconds(10); }), all.end());
}

WaveSet makeWaveSet(const std::string& name, const std::string& cat, const std::vector<std::vector<float>>& frames, const int* dims) {
    WaveSet w;
    w.name = name;
    w.cat = cat;
    w.frames = std::min(int(frames.size()), WaveSet::maxFrames);
    w.dims[0] = w.frames; w.dims[1] = 1; w.dims[2] = 1;
    if (dims != nullptr && dims[0] >= 1 && dims[1] >= 1 && dims[2] >= 1 && dims[0] * dims[1] * dims[2] == w.frames)
        for (int k = 0; k < 3; ++k) w.dims[k] = dims[k];
    setLength(w, 256);
    buildMips(w, frames);
    return w;
}

const WaveSet* TableRom::find(const std::string& name) const {
    for (const auto& s : sets) if (s.name == name) return &s;
    return nullptr;
}

int genOf(const std::string& name) { return name == "BASICS" ? GEN_BASICS : name == "COMBINED" ? GEN_COMBINED : name == "PD" ? GEN_PD : name == "NOISE" ? GEN_NOISE : GEN_NONE; }

namespace {
// a generated set's frames as stored, for the screen and for a kind that reads a set's frames (VECTOR, a singer's
// glottis): each shape at Y's two ends (a lattice of [shapes, 2, 1]). The oscillator itself works them out (VoiceDsp.h)
WaveSet genSet(const char* name, int gen, int shapes) {
    std::vector<std::vector<float>> fr;
    if (gen == GEN_NOISE) { // a meta cube, [2, 4, 4]: X noise to the wave, Y the noise's colour (BROWN, PINK, WHITE, VIOLET), Z the wave (BASICS's four)
        for (int z = 0; z < 4; ++z) for (int y = 0; y < 4; ++y) for (int x = 0; x < 2; ++x) {
            std::vector<float> f(256);
            for (int i = 0; i < 256; ++i) {
                const double p = (i + 0.5) / 256, n = s88m::sin(double((i / (8 >> y)) * 7 + 1) * 12.9898) * 43758.5453; // (a picture of noise: finer as it brightens)
                f[size_t(i)] = float(x == 0 ? (n - std::floor(n)) * 2 - 1 : z == 0 ? s88m::sin(2 * PI_ * p) : z == 1 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : z == 2 ? 2 * p - 1 : (p < 0.5 ? 1 : -1));
            }
            fr.push_back(std::move(f));
        }
        const int nd[3] = { 2, 4, 4 };
        WaveSet w = makeWaveSet(name, "OSC", fr, nd);
        w.gen = gen;
        return w;
    }
    for (int y = 0; y < 2; ++y)
        for (int x = 0; x < shapes; ++x) {
            std::vector<float> f(256);
            const double wd = y ? 0.25 : 0.5;
            for (int i = 0; i < 256; ++i) {
                const double p = (i + 0.5) / 256, tri = p < 0.5 ? 4 * p - 1 : 3 - 4 * p, saw = 2 * p - 1, pul = p < wd ? 1 : -1;
                double v = 0;
                if (gen == GEN_BASICS) v = x == 0 ? s88m::sin(2 * PI_ * p) : x == 1 ? tri : x == 2 ? saw : pul;
                else if (gen == GEN_COMBINED) v = x == 0 ? std::min(tri, saw) : x == 1 ? std::min(pul, saw) : x == 2 ? std::min(pul, tri) : std::min(pul, std::min(tri, saw));
                else { const double a = y ? 0.9 : 0.4, k = 1 + (x % 4) + a * 3; v = s88m::sin(2 * PI_ * (p < 0.5 / k ? p * k : 0.5 + (p - 0.5 / k) / (1 - 0.5 / k) * 0.5)); } // (a phase bent, as the PD shapes are)
                f[size_t(i)] = float(v);
            }
            fr.push_back(std::move(f));
        }
    const int dims[3] = { shapes, 2, 1 };
    WaveSet w = makeWaveSet(name, "OSC", fr, dims);
    w.gen = gen;
    return w;
}
} // namespace

// THE LFO'S CUBES (docs/CUBE.md): shapes to go slowly through, three a way, worked out when a song first has one. ui/model.js
// (SLOW) makes the same. x, y, z: 0, a half or 1; p: the phase
namespace {
double fracOf(double v) { return v - std::floor(v); }
double humpOf(double t, double z) { return z < 0.25 ? 0.5 - 0.5 * s88m::cos(PI_ * t) : z < 0.75 ? t : t * t; }
int countOf(double y, int first) { return y < 0.25 ? first : y < 0.75 ? first * 2 : first * 4; }
// X where the top is, Y how many, Z round, straight or sharp
double swells(double x, double y, double z, double p) { const double q = fracOf(p * countOf(y, 1)), c = 0.25 + 0.5 * x; return 2 * humpOf(q < c ? q / c : (1 - q) / (1 - c), z) - 1; }
// X how many, Y how each one bends, Z whether each goes higher than the last
double ramps(double x, double y, double z, double p) {
    const int n = countOf(x, 1); const double q = fracOf(p * n), k = (y - 0.5) * 8, v = k == 0 ? q : (1 - s88m::exp(k * q)) / (1 - s88m::exp(k));
    return 2 * v * (1 - z * (1 - (std::floor(p * n) + 1) / n)) - 1;
}
// X in what order, Y how many, Z whether one goes over into the next
double stairAt(double x, int i, int n) {
    static const int leap[16] = { 0, 10, 4, 14, 2, 8, 12, 6, 15, 5, 11, 1, 13, 7, 3, 9 };
    i = ((i % n) + n) % n;
    if (x < 0.25) return 2.0 * i / (n - 1) - 1;
    if (x < 0.75) return 1 - 2 * std::fabs(2.0 * i / n - 1);
    return leap[i * (16 / n)] / 7.5 - 1;
}
double stairs(double x, double y, double z, double p) { const int n = countOf(y, 4), i = int(p * n); const double f = p * n - i, a = stairAt(x, i - 1, n), b = stairAt(x, i, n); return z > 0 && f < z ? a + (b - a) * (f / z) : b; }
// X which pulses of eight, Y how long each is, Z whether it holds, falls or swells
double gates(double x, double y, double z, double p) {
    static const int hits[3] = { 0x55, 0x49, 0x6d }; // (from the first: 1.1.1.1. 1..1..1. 1.11.11.)
    const int m = hits[x < 0.25 ? 0 : x < 0.75 ? 1 : 2], e = int(p * 8); int back = 0, on = 1;
    while (!(m >> ((e - back) & 7) & 1)) ++back;
    while (!(m >> ((e + on) & 7) & 1)) ++on;
    const double q = (p * 8 - e + back) / (back + on) / (0.25 + 0.65 * y);
    return q >= 1 ? -1 : z < 0.25 ? 1 : z < 0.75 ? 1 - 2 * q : 2 * q - 1;
}
// X which walk of three, Y how many paces, Z rounded, straight or from place to place. It ends where it began
double walkAt(int w, int i, int n) {
    double at[17] = {}, most = 0;
    for (int k = 0; k < n; ++k) at[k + 1] = at[k] + 2 * fracOf(s88m::sin((w + 1) * 127.1 + (k + 1) * 311.7 + n) * 4375.85) - 1;
    const double end = at[n];
    for (int k = 0; k <= n; ++k) { at[k] -= end * k / n; most = std::max(most, std::fabs(at[k])); }
    return most > 0 ? at[i] / most : 0;
}
double walks(double x, double y, double z, double p) { const int n = countOf(y, 4), i = int(p * n), w = x < 0.25 ? 0 : x < 0.75 ? 1 : 2; const double f = p * n - i, a = walkAt(w, i, n), b = walkAt(w, i + 1, n); return z < 0.25 ? a + (b - a) * humpOf(f, 0) : z < 0.75 ? a + (b - a) * f : a; }

WaveSet slowSet(const char* name, double (*make)(double, double, double, double)) {
    WaveSet w;
    w.name = name; w.cat = "LFO"; w.frames = 27;
    for (int& d : w.dims) d = 3;
    setLength(w, 256);
    w.pending = std::make_shared<WaveSet::Pending>();
    w.pending->make = make;
    return w;
}
} // namespace

std::shared_ptr<const TableRom> builtinTableRom() {
    static const std::shared_ptr<const TableRom> rom = [] {
        auto r = std::make_shared<TableRom>();
        static const char* const names[3] = { "SAW", "SQUARE", "DRAWN" };
        for (int s = 0; s < 3; ++s) {
            std::vector<std::vector<float>> fr; fr.reserve(8);
            for (int k = 0; k < 8; ++k) fr.emplace_back(raw().t[s * 8 + k], raw().t[s * 8 + k] + 256);
            r->sets.push_back(makeWaveSet(names[s], "BASIC", fr));
        }
        r->sets.push_back(genSet("BASICS", GEN_BASICS, 4));
        r->sets.push_back(genSet("COMBINED", GEN_COMBINED, 4));
        r->sets.push_back(genSet("PD", GEN_PD, 8));
        r->sets.push_back(genSet("NOISE", GEN_NOISE, 2));
        { // LFO SHAPES: the shapes a CUBE LFO starts from, a row to move along (docs/CUBE.md)
            std::vector<std::vector<float>> fr;
            static const float st[8] = { -1, 0.33f, -0.33f, 1, 0, -0.66f, 0.66f, -0.2f };
            for (int x = 0; x < 9; ++x) {
                std::vector<float> f(256);
                for (int i = 0; i < 256; ++i) {
                    const double p = i / 256.0;
                    f[size_t(i)] = float(x == 0 ? s88m::sin(2 * PI_ * p) : x == 1 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : x == 2 ? 2 * p - 1 : x == 3 ? 1 - 2 * p : x == 4 ? (p < 0.5 ? 1 : -1) : x == 5 ? (p < 51.0 / 256 ? 1 : -1)
                        : x == 6 ? st[std::min(7, int(p * 8))] : x == 7 ? std::fabs(s88m::sin(PI_ * p)) * 2 - 1 : (s88m::exp(p * 4) - 1) / (s88m::exp(4.0) - 1) * 2 - 1);
                }
                fr.push_back(std::move(f));
            }
            WaveSet w = makeWaveSet("LFO SHAPES", "LFO", fr);
            r->sets.push_back(std::move(w));
        }
        r->sets.push_back(slowSet("LFO SWELLS", swells));
        r->sets.push_back(slowSet("LFO RAMPS", ramps));
        r->sets.push_back(slowSet("LFO STEPS", stairs));
        r->sets.push_back(slowSet("LFO GATES", gates));
        r->sets.push_back(slowSet("LFO WALKS", walks));
        return r;
    }();
    return rom;
}

bool wavData(const uint8_t* b, size_t size, const uint8_t*& data, size_t& len, int& bits, int& channels, int& rate) {
    if (b == nullptr || size < 12 || std::memcmp(b, "RIFF", 4) != 0 || std::memcmp(b + 8, "WAVE", 4) != 0) return false;
    auto u32 = [&](size_t o) { return uint32_t(b[o]) | uint32_t(b[o + 1]) << 8 | uint32_t(b[o + 2]) << 16 | uint32_t(b[o + 3]) << 24; };
    auto u16 = [&](size_t o) { return uint32_t(b[o]) | uint32_t(b[o + 1]) << 8; };
    bool fmt = false;
    size_t o = 12;
    while (o + 8 <= size) {
        const uint32_t sz = u32(o + 4);
        if (std::memcmp(b + o, "fmt ", 4) == 0 && o + 8 + 16 <= size) {
            if (u16(o + 8) != 1) return false; // PCM only
            channels = int(u16(o + 10));
            rate = int(u32(o + 12));
            bits = int(u16(o + 22));
            fmt = true;
        } else if (std::memcmp(b + o, "data", 4) == 0) {
            if (!fmt) return false;
            data = b + o + 8;
            len = std::min(size_t(sz), size - (o + 8));
            return bits == 16 || bits == 8;
        }
        o += 8 + size_t(sz) + (sz & 1); // (in 32 bits, a size of 0xFFFFFFF8 came back to o: a loop forever)
    }
    return false;
}

std::shared_ptr<const TableRom> loadTableRom(const std::string& json, const uint8_t* wav, size_t size) {
    bool ok = false;
    const Json meta = Json::parse(json, &ok);
    const uint8_t* data = nullptr;
    size_t len = 0;
    int bits = 0, ch = 0, rate = 0;
    if (!ok || !meta.isArray() || (wav != nullptr && (!wavData(wav, size, data, len, bits, ch, rate) || bits != 16 || ch != 1))) return builtinTableRom();
    const bool listed = wav == nullptr; // (the frames are elsewhere)
    if (listed) len = size;
    const size_t total = len / 2;
    auto r = std::make_shared<TableRom>();
    for (const auto& m : meta.items()) {
        if (!m.isObject()) continue;
        const std::string card = m["card"].str("");
        const int frames = std::clamp(m["frames"].integer(0), 0, card.empty() ? WaveSet::maxFrames : WaveSet::maxCardFrames);
        const double offd = m["offset"].num(0);
        if (!(offd >= 0 && offd < 1e9)) continue;
        const size_t off = size_t(offd) * WaveSet::points; // (in 256-point units, whatever the frames' length)
        WaveSet w;
        setLength(w, card.empty() ? 256 : m["pts"].integer(256));
        const size_t P = size_t(w.pts);
        if (frames == 0 || off + size_t(frames) * P > total) continue;
        auto pcmAt = [&](size_t k) { return int16_t(uint16_t(data[k * 2] | data[k * 2 + 1] << 8)); };
        int dims[3];
        dimsFor(m["dims"], frames, dims);
        if (card.empty() && !listed) {
            std::vector<std::vector<float>> fr(static_cast<size_t>(frames), std::vector<float>(P));
            for (int f = 0; f < frames; ++f)
                for (size_t i = 0; i < P; ++i) fr[size_t(f)][i] = float(pcmAt(off + size_t(f) * P + i)) / 32768.f;
            r->sets.push_back(makeWaveSet(m["name"].str("TABLE"), m["cat"].str("ROM"), fr, dims));
            continue;
        }
        // a card's set, or one whose frames are elsewhere: as stored until a song first uses it (its mips are megabytes)
        w.name = m["name"].str("TABLE");
        w.cat = m["cat"].str(card.empty() ? "ROM" : "CARD");
        w.card = card;
        w.frames = frames;
        for (int k = 0; k < 3; ++k) w.dims[k] = dims[k];
        w.pending = std::make_shared<WaveSet::Pending>();
        if (listed) { w.place = long(off * 2); r->sets.push_back(std::move(w)); continue; }
        w.pending->pcm.resize(size_t(frames) * P);
        for (size_t i = 0; i < w.pending->pcm.size(); ++i) w.pending->pcm[i] = pcmAt(off + i);
        r->sets.push_back(std::move(w));
    }
    if (r->sets.empty()) return builtinTableRom();
    // the old sets stay reachable by name for version 1 songs, after the ROM's own
    for (const auto& b : builtinTableRom()->sets)
        if (r->find(b.name) == nullptr) r->sets.push_back(b);
    return r;
}

WaveSet waveSetFromJson(const Json& j) {
    std::vector<std::vector<float>> fr;
    for (const auto& f : j["frames"].items()) {
        if (fr.size() >= size_t(WaveSet::maxFrames)) break;
        std::vector<float> v(WaveSet::points, 0.f);
        if (f.isString()) {
            const auto bytes = unbase64(f.str());
            for (size_t i = 0; i < v.size() && i < bytes.size(); ++i) v[i] = float(int8_t(bytes[i])) / 127.f;
        } else if (f.isArray()) { // numbers -1..1, as a convenience
            for (size_t i = 0; i < v.size() && i < f.size(); ++i) v[i] = float(f[i].num(0));
        }
        fr.push_back(std::move(v));
    }
    if (fr.empty()) return {};
    int dims[3];
    dimsFor(j["dims"], int(fr.size()), dims);
    WaveSet w = makeWaveSet(j["name"].str("USER"), "USER", fr, dims);
    w.design = j["design"].isNumber() ? int(j["design"].integer(-1)) : -1;
    return w;
}

} // namespace s88
