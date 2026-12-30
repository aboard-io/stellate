// Clips fitted to the song. See Warp.h. Written from the published descriptions: WSOLA (Verhelst and Hermans, 1993), the
// phase vocoder with identity phase locking (Laroche and Dolson, 1999), its phases begun again at attacks (Roebel, 2003).
#include "Sinc.h"
#include "Warp.h"
#include "Audio.h"
#include "Mangles.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

const char* const WARP_MODES[WM_COUNT] = { "BEATS", "TONES", "TEXTURE", "FULL", "REPITCH" };

namespace {
constexpr double PI_W = 3.14159265358979323846;

// ======================================================================= reading between samples
// the take as a clip's pass plays it: v 0 its first frame; reversed, its last. Past the pass's ends the take goes on
struct Source {
    const Take* w; long n; double base, dir; const std::vector<long>& cuts; double ramp;
    explicit Source(const Clip& c, const ClipWarp& x) : w(c.take.get()), n(w->n), base(x.rev ? double(c.from) + x.v1 - 1 : double(c.from)), dir(x.rev ? -1 : 1), cuts(x.cuts), ramp(.002 * c.rate()) {}
    void frame(long f, float& l, float& r) const {
        if (f < 0 || f >= n) { l = r = 0; return; }
        if (!w->stereo()) { l = w->at(f, 0); r = w->at(f, 1); return; }
        const float* p = w->parts[size_t(f >> Take::partBits)].get();
        if (p == nullptr) { l = r = 0; return; } // (not here yet)
        p += (f & (Take::partFrames - 1)) * 2;
        l = p[0]; r = p[1];
    }
    void near(double v, float& l, float& r) const { frame(long(std::floor(base + dir * v + 0.5)), l, r); }
    void read(double v, int bank, float& l, float& r) const {
        interpolate(v, bank, l, r);
        if (cuts.empty()) return;
        const double f = base + dir * v;
        auto it = std::lower_bound(cuts.begin(), cuts.end(), f);
        double d = it == cuts.end() ? ramp : double(*it) - f;
        if (it != cuts.begin()) d = std::min(d, f - double(it[-1]));
        if (d < ramp) {
            const double x = d / ramp;
            const float gain = float(x * x * (3 - 2 * x));
            l *= gain; r *= gain;
        }
    }
    void interpolate(double v, int bank, float& l, float& r) const {
        const double p = base + dir * v, fl = std::floor(p + 1e-7);
        const long i = long(fl);
        const float f = float(p - fl);
        if (f < 1e-5f && bank == 0) { frame(i, l, r); return; }
        if (i + SincTab::half < 0 || i - SincTab::half >= n) { l = r = 0; return; }
        const float x = std::max(0.f, f) * SincTab::phases;
        const int ph = std::min(int(x), SincTab::phases - 1);
        const float g = x - float(ph);
        const float* a = sincTab().w[bank][ph];
        const float* b = sincTab().w[bank][ph + 1];
        const long k0 = i - SincTab::half + 1;
        float sl = 0, sr = 0;
        const long off = k0 & (Take::partFrames - 1);
        if (w->stereo() && k0 >= 0 && k0 + SincTab::taps <= n && off + SincTab::taps <= Take::partFrames) {
            const float* q = w->parts[size_t(k0 >> Take::partBits)].get();
            if (q == nullptr) { l = r = 0; return; }
            q += off * 2;
            for (int k = 0; k < SincTab::taps; ++k) { const float c = a[k] + g * (b[k] - a[k]); sl += c * q[k * 2]; sr += c * q[k * 2 + 1]; }
        } else
            for (int k = 0; k < SincTab::taps; ++k) { const float c = a[k] + g * (b[k] - a[k]); float u, v2; frame(k0 + k, u, v2); sl += c * u; sr += c * v2; }
        l = sl; r = sr;
    }
};

// ======================================================================= the transform (complex, float, in place)
struct WarpFft {
    int n = 0;
    std::vector<float> co, si;
    std::vector<int> rev;
    void init(int size) {
        if (n == size) return;
        n = size; co.resize(size_t(n / 2)); si.resize(size_t(n / 2)); rev.resize(size_t(n));
        for (int i = 0; i < n / 2; ++i) { co[size_t(i)] = float(s88m::cos(2 * PI_W * i / n)); si[size_t(i)] = float(s88m::sin(2 * PI_W * i / n)); }
        int bits = 0; while ((1 << bits) < n) ++bits;
        for (int i = 0; i < n; ++i) { int r = 0; for (int b = 0; b < bits; ++b) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[size_t(i)] = r; }
    }
    void run(float* re, float* im, bool inverse) const { // (the inverse is not divided by n)
        for (int i = 0; i < n; ++i) { const int j = rev[size_t(i)]; if (i < j) { std::swap(re[i], re[j]); std::swap(im[i], im[j]); } }
        for (int len = 2; len <= n; len <<= 1) {
            const int h = len / 2, st = n / len;
            for (int start = 0; start < n; start += len) {
                for (int j = 0; j < h; ++j) {
                    const int i = start + j;
                    const float c = co[size_t(j * st)], s = inverse ? si[size_t(j * st)] : -si[size_t(j * st)];
                    const float xr = re[i + h] * c - im[i + h] * s, xi = re[i + h] * s + im[i + h] * c;
                    re[i + h] = re[i] - xr; im[i + h] = im[i] - xi; re[i] += xr; im[i] += xi;
                }
            }
        }
    }
};
inline int fftSize(double sr) { return sr > 60000 ? 8192 : sr > 30000 ? 4096 : 2048; }

double lerpMap(const std::vector<ClipWarp::Point>& m, double x, bool byQ) { // straight between points, and on past the ends
    size_t lo = 0, hi = m.size() - 1;
    auto X = [&](size_t i) { return byQ ? m[i].q : m[i].v; };
    auto Y = [&](size_t i) { return byQ ? m[i].v : m[i].q; };
    while (hi - lo > 1) { const size_t k = (lo + hi) / 2; if (X(k) <= x) lo = k; else hi = k; }
    return Y(lo) + (x - X(lo)) * (Y(hi) - Y(lo)) / (X(hi) - X(lo));
}
} // namespace

struct WarpRt {
    double media = -1, at = -1, from = -1;
    uint64_t used = 0;
    double next = -1e18, slope = 0; // where the next sample should be (q, over all the passes)
    // ---- TONES
    double cur = 0, old = 0;
    int in = 0, fade = 0, pass = 0;
    // ---- FULL: its spectra (WarpPool::full), and a stream from each attack to the next, more than one at a time around an attack
    struct Stream {
        long seg = -1; // pass * segments + segment
        int rd = 0, till = 0, warm = 0;
        double start = 0;
        bool first = true;
        std::vector<float> l, r, yr, yi; // what is still to come out; the last spectrum written
    } s[4];
    // For a single stream the scratch spectra can be prepared during
    // the previous hop. Discard both on a jump, edit or tempo change.
    int ready = 0;
    long preparedSeg = -1;
    double prepared = 0, stride = 0, base = 0;
    const Take* input = nullptr;
    WarpFft fft;
    std::vector<float> win, ar, ai, br, bi, mag, rot;
    int N = 0;
    void size(int n) {
        N = n; fft.init(n); win.resize(size_t(n));
        for (int i = 0; i < n; ++i) win[size_t(i)] = float(0.5 - 0.5 * s88m::cos(2 * PI_W * i / n));
        for (auto* v : { &ar, &ai, &br, &bi }) v->assign(size_t(n), 0.f);
        mag.assign(size_t(n / 2 + 1), 0.f); rot.assign(size_t(n + 2), 0.f);
        for (auto& x : s) for (auto* v : { &x.l, &x.r, &x.yr, &x.yi }) v->assign(size_t(n), 0.f);
    }
};
WarpPool::WarpPool() { for (auto& r : rt) r = std::make_unique<WarpRt>(); }
WarpPool::~WarpPool() = default;
void WarpPool::full(double rate) {
    if (N > 0) return;
    N = fftSize(rate);
    for (auto& r : rt) r->size(N);
}

void warpPoolFor(std::shared_ptr<WarpPool>& p, const std::vector<Clip>& clips, double rate) {
    bool any = false, full = false, same = false;
    for (const Clip& c : clips) if (warpNeedsPool(c)) {
        any = true; full = full || c.warp->mode == WM_FULL;
        same = same || (p && std::find(p->media.begin(), p->media.end(), c.media) != p->media.end());
    }
    if (!any || !same || (p->N > 0 && p->N != fftSize(rate))) p = any ? std::make_shared<WarpPool>() : nullptr;
    if (!any) return;
    p->media.clear();
    for (const Clip& c : clips) if (warpNeedsPool(c)) p->media.push_back(c.media);
    if (full) p->full(rate); // (nothing plays by the spectra of a pool that had none)
}

// ======================================================================= from the song
std::shared_ptr<const ClipWarp> warpFromJson(const Json& c) {
    auto w = std::make_shared<ClipWarp>();
    if (c["mode"].isString()) for (int k = 0; k < WM_COUNT; ++k) if (c["mode"].str("") == WARP_MODES[k]) w->mode = k;
    w->splitLoop = c["splitLoop"].integer(0) != 0;
    w->rev = c["rev"].integer(0) ? 1 : 0;
    w->curve = std::clamp(int(c["curve"].integer(0)), 0, 2);
    w->semis = float(std::clamp(c["pitch"].num(0), -48.0, 48.0));
    w->keep = c["formantKeep"].integer(0) != 0;
    w->envelope = s88m::pow(2.0, std::clamp(c["formant"].num(0), -12.0, 12.0) / 12);
    w->curveIn = std::clamp(c["curveIn"].num(0), -1., 1.);
    w->curveOut = std::clamp(c["curveOut"].num(0), -1., 1.);
    for (const auto& point : c["gainEnv"].items()) {
        const double f = point[size_t(0)].num(-1);
        if (f >= 0 && w->gainEnv.size() < 4096 && (w->gainEnv.empty() || f > w->gainEnv.back().first))
            w->gainEnv.emplace_back(f, std::clamp(point[size_t(1)].num(0), -96., 24.));
    }
    w->seam = std::clamp(c["loopXfade"].integer(0), 0, 48000);
    for (const auto& f : c["cuts"].items()) {
        const long frame = f.integer(0);
        if (frame > 0 && w->cuts.size() < 4096 && (w->cuts.empty() || frame > w->cuts.back())) w->cuts.push_back(frame);
    }
    w->grain = float(std::clamp(c["grain"].num(100), 10.0, 500.0));
    w->flux = float(std::clamp(c["flux"].num(25), 0.0, 100.0));
    for (const auto& m : c["marks"].items()) {
        const double f = m[size_t(0)].num(-1), q = m[size_t(1)].num(-1e9);
        if (w->marks.size() >= 4096 || !(f >= 0 && f < 1e9) || !(q > -1e6 && q < 1e6)) continue;
        if (!w->marks.empty()) { // (in order both ways, no faster than 32 times or slower than a 32nd of any likely take)
            const double df = f - w->marks.back().first, dq = q - w->marks.back().second;
            if (df < 1 || dq < 1e-4 || df / dq < 50 || df / dq > 1e6) continue;
        }
        w->marks.push_back({ f, q });
    }
    for (const auto& h : c["hits"].items()) { const double f = h.num(-1); if (w->hits.size() < 20000 && f >= 0 && f < 1e9 && (w->hits.empty() || f > w->hits.back())) w->hits.push_back(f); }
    return w;
}

void resolveWarp(Clip& c) {
    c.warp = nullptr;
    if (!c.take) return;
    auto w = c.warpSong ? std::make_shared<ClipWarp>(*c.warpSong) : std::make_shared<ClipWarp>();
    const double from = double(c.from), len = double(c.playLen());
    if (len < 1) return;
    w->v1 = len;
    w->pitch = s88m::pow(2.0, double(w->semis) / 12);
    w->envelope = (w->keep ? w->pitch : 1) / w->envelope;
    w->freeRun = !c.lock;
    const double fps = c.lock ? double(c.rate()) * 60 / (c.bpm * 4) : double(c.rate()); // (a unit of q's frames, with no markers)
    // where frame f of the take is on the beat, by the markers
    const auto& M = w->marks;
    const bool marked = c.lock && !M.empty();
    std::vector<ClipWarp::Point> mp;
    if (marked && M.size() > 1) for (const auto& m : M) mp.push_back({ m.first, m.second });
    auto beat = [&](double f) { return mp.empty() ? (f - (marked ? M[0].first : 0)) / fps : lerpMap(mp, f, false); };
    const double b0 = beat(from), b1 = beat(from + len);
    w->q1 = b1 - b0;
    w->map.push_back({ 0, 0 });
    if (w->rev) for (size_t k = mp.size(); k-- > 0;) { const double v = from + len - mp[k].v; if (v > 1 && v < len - 1) w->map.push_back({ v, b1 - mp[k].q }); }
    if (!w->rev) for (const auto& m : mp) { const double v = m.v - from; if (v > 1 && v < len - 1) w->map.push_back({ v, m.q - b0 }); }
    w->map.push_back({ len, w->q1 });
    w->even = true;
    for (size_t k = 1; k < w->map.size(); ++k) { const double s = (w->map[k].v - w->map[k - 1].v) / (w->map[k].q - w->map[k - 1].q); if (std::fabs(s * w->q1 / len - 1) > 1e-9) w->even = false; }
    // the attacks: the pass's start, then each at least 40 ms after the last (closer ones are one). Reversed, a sound ends
    // on its attack, so the slices are the same ones backwards
    w->segs.push_back({ 0, 0 });
    const double gap = 0.040 * c.rate();
    auto hit = [&](double v) { if (v >= w->segs.back().v + gap && v < len - gap / 2) w->segs.push_back({ v, lerpMap(w->map, v, false) }); };
    // Scripted clips can arrive without the editor's analysis. Catch
    // isolated attacks on short resident takes off the audio thread.
    // Leave the stored markers alone, including across a razor cut.
    if (c.lock && w->hits.empty() && (w->mode == WM_FULL || w->mode == WM_BEATS) &&
        c.take->n <= 4 * Take::partFrames && c.take->here()) {
        const long quiet = c.rate() / 100;
        long last = c.from;
        std::vector<long> attacks;
        for (long f = c.from; f < c.from + c.playLen(); ++f) {
            if (std::max(std::fabs(c.take->at(f, 0)), std::fabs(c.take->at(f, 1))) <= .005f) continue;
            if (f - last >= quiet) attacks.push_back(f);
            last = f;
        }
        if (w->rev) std::reverse(attacks.begin(), attacks.end());
        for (long f : attacks) hit(w->rev ? from + len - double(f) : double(f) - from);
    }
    if (w->rev) for (size_t k = w->hits.size(); k-- > 0;) hit(from + len - w->hits[k]);
    else for (double h : w->hits) hit(h - from);
    sincTab(); // (made here, off the audio thread)
    c.warp = std::move(w);
}

double clipSteps(const Clip& c, double secPerStep) {
    if (!c.warp) return 0;
    const ClipWarp& w = *c.warp;
    return w.freeRun ? (secPerStep > 0 ? w.q1 * c.loops / secPerStep : 0) : w.q1 * c.loops;
}

bool warpNeedsPool(const Clip& c) { return c.warp && (c.warp->mode == WM_TONES || c.warp->mode == WM_FULL) && (c.warp->pitch != 1 || c.warp->envelope != 1 || !c.warp->freeRun); }

// ======================================================================= the audio thread
double ClipWarp::seconds(double at) const {
    auto i = std::upper_bound(tempo->begin(), tempo->end(), at, [](double x, const Tempo& p) { return x < p.at; });
    if (i != tempo->begin()) --i;
    return i->seconds + (at - i->at) * i->speed;
}

void renderClip(const Clip& c, double s0, double ds, int n, double sr, double secPerStep, float* outL, float* outR, const TempoClock* bend, bool stepped) {
    if (n <= 0 || ds <= 0 || c.mute || !c.warp) return;
    const ClipWarp& w = *c.warp;
    const Source src(c, w);
    const double q1 = w.q1, v1 = w.v1, qAll = q1 * c.loops, vAll = v1 * c.loops, native = double(c.rate()) / sr, step = native * w.pitch;
    // q of output sample i of this block, and of samples to come; dq: q a sample now
    const double x0 = bend ? bend->sample(s0) : 0, clipX = bend ? bend->sample(c.at) : 0;
    double qa, dq;
    if (w.freeRun) { dq = 1 / sr; qa = bend ? (x0 - clipX) * dq : stepped && w.tempo ? w.seconds(s0) - w.seconds(c.at) : (s0 - c.at) * secPerStep; if (native == 1) qa = std::round(qa * sr) * dq; }
    else { dq = ds; qa = s0 - c.at; }
    if (bend && !w.freeRun) { // (a curve that holds one tempo for as long as this clip lasts is a steady tempo to it)
        const double len = bend->sample(c.at + qAll) - clipX, at = c.at - bend->origin;
        if (len > 0 && bend->map->steady(at, at + qAll) > 0) { dq = qAll / len; qa = (x0 - clipX) * dq; bend = nullptr; }
    }
    auto Q = [&](double i) { return bend && !w.freeRun ? bend->pos(x0 + i) - c.at : qa + i * dq; };
    const double E = 1e-3 * dq, qEnd = qAll - E; // (a clip is from its first sample to before its last, a thousandth of one allowed for rounding: one that begins where another ends neither misses a sample nor plays one twice)
    if (qa >= qEnd || Q(n) < 0) return;
    const float g = float(s88m::pow(10.0, double(c.gain) / 20));
    const double FI = double(c.fadeIn), FO = double(c.fadeOut);
    auto shape = [&](double u, double bendBy) { u = std::clamp(u, 0.0, 1.0); if (bendBy < 0) u = 1 - s88m::pow(1 - u, s88m::pow(4., -bendBy)); else if (bendBy > 0) u = s88m::pow(u, s88m::pow(4., bendBy)); const double s = s88m::sin(PI_W / 2 * u); return float(w.curve == 1 ? s : w.curve == 2 ? u : s * s); };
    const double slope = v1 / q1 * dq;
    const bool natural = w.even && !(bend && !w.freeRun) && std::fabs(slope - native) < 1e-9 * native && w.pitch == 1 && (w.mode != WM_FULL || w.envelope == 1);
    // Preserve the original attack of a whole recording, authored fades and
    // contiguous reads. At an exposed cut use output time even on a warp ramp.
    const double ramp = sr * .005;
    auto exposed = [&](double v, double next) {
        if (!natural || native != 1) return true;
        float l, r, a, b;
        src.near(v, l, r); src.near(next, a, b);
        return std::fabs(l) > 1.1f * std::fabs(a - l) + 1e-6f ||
               std::fabs(r) > 1.1f * std::fabs(b - r) + 1e-6f;
    };
    const bool cutStart = (w.rev ? double(c.from) + v1 < double(src.n) : c.from > 0);
    const bool head = FI == 0 && cutStart
                      && qa < ramp * dq && exposed(0, 1);
    const bool cutEnd = c.loops > 1 || (w.rev ? c.from > 0 : double(c.from) + v1 < double(src.n));
    const bool tail = FO == 0 && cutEnd && qAll - Q(n) < ramp * dq && exposed(v1 - 1, v1 - 2);
    const double seam = std::min(.5 * q1 / dq, w.seam ? w.seam / native : ramp);
    const bool join = c.loops > 1 && (w.seam || exposed(0, 1) || exposed(v1 - 1, v1 - 2));
    auto smooth = [](double x) { x = std::clamp(x, 0., 1.); return float(x * x * (3 - 2 * x)); };
    auto put = [&](int i, double v, float l, float r) { // v: frames since the clip's start, all its passes
        float e = g;
        if (!w.gainEnv.empty()) {
            const double f = src.base + src.dir * std::fmod(std::max(0., v), v1);
            auto b = std::upper_bound(w.gainEnv.begin(), w.gainEnv.end(), f,
                [](double x, const auto& p) { return x < p.first; });
            double db = w.gainEnv.back().second;
            if (b == w.gainEnv.begin()) db = b->second;
            else if (b != w.gainEnv.end()) {
                const auto& a = b[-1];
                db = a.second + (b->second - a.second) * (f - a.first) / (b->first - a.first);
            }
            e *= float(s88m::pow(10., db / 20));
        }
        if (FI > 0 && v < FI) e *= shape(v / FI, w.curveIn);
        if (FO > 0 && vAll - v < FO) e *= shape((vAll - v) / FO, w.curveOut);
        const double q = Q(i);
        if (head && q < ramp * dq) e *= smooth(q / (ramp * dq));
        if (tail && qAll - q < ramp * dq) e *= smooth((qAll - q) / (ramp * dq));
        if (join) {
            const double pass = std::round(q / q1), dist = std::fabs(q - pass * q1);
            if (pass > 0 && pass < c.loops && dist < seam * dq) {
                const double u = dist / (seam * dq);
                if (!w.seam) e *= smooth(u);
                else {
                    // A forward grain from each end, travelling at playback
                    // pitch. Crossfade to this overlap before the pass resets
                    // and back to the rendered stream after it has settled.
                    const double speed = natural ? native : w.mode == WM_REPITCH ? slope : step;
                    const double half = std::min(seam, (v1 - 1) * .5 / speed);
                    const double t = (q - pass * q1) / dq;
                    const double pos = std::clamp(t, -half, half);
                    const double angle = (1 + pos / std::max(half, 1e-9)) * PI_W / 4;
                    const int bank = SincTab::bankOf(speed);
                    float al, ar, bl, br;
                    src.read(v1 - 1 + (pos - half) * speed, bank, al, ar);
                    src.read((pos + half) * speed, bank, bl, br);
                    const float x = float(s88m::cos(angle)), y = float(s88m::sin(angle));
                    const float mix = smooth(1 - u);
                    l += mix * (x * al + y * bl - l);
                    r += mix * (x * ar + y * br - r);
                }
            }
        }
        outL[i] += l * e; outR[i] += r * e;
    };
    size_t seg = 1; // (the map's piece q is in)
    auto M = [&](double q) { // the map, within a pass
        while (seg + 1 < w.map.size() && w.map[seg].q <= q) ++seg;
        while (seg > 1 && w.map[seg - 1].q > q) --seg;
        const auto &a = w.map[seg - 1], &b = w.map[seg];
        return a.v + (q - a.q) * (b.v - a.v) / (b.q - a.q);
    };

    if (natural || w.mode == WM_REPITCH) {
        const int bank = SincTab::bankOf(natural ? native : slope);
        const double snap = natural && native == 1 ? std::round(qa / dq) - qa / dq : 0; // (each frame a sample: no reading between)
        for (int i = 0; i < n; ++i) {
            const double q = natural ? qa + (i + snap) * dq : Q(i);
            if (q < -E || (natural ? q * v1 / q1 >= vAll - (native == 1 ? 0.5 : 1e-3 * native) : q >= qEnd)) continue;
            const double qq = std::max(0.0, q);
            const int pass = std::min(c.loops - 1, int(qq / q1 + 1e-9));
            const double v = natural ? (native == 1 ? std::round((qa / dq + i + snap) - pass * v1) : std::max(0.0, qq * v1 / q1 - pass * v1)) : M(qq - pass * q1);
            float l, r;
            src.read(v, bank, l, r);
            put(i, pass * v1 + v, l, r);
        }
        return;
    }
    const int bank = SincTab::bankOf(step);
    const long nSeg = long(w.segs.size());
    auto segEnd = [&](long k, double& q, double& v) { if (k + 1 < nSeg) { q = w.segs[size_t(k + 1)].q; v = w.segs[size_t(k + 1)].v; } else { q = q1; v = v1; } };
    auto segAt = [&](double q) { long lo = 0, hi = nSeg; while (hi - lo > 1) { const long k = (lo + hi) / 2; if (w.segs[size_t(k)].q <= q) lo = k; else hi = k; } return lo; };
    // samples between two places of the clip (the tempo as it is there)
    auto span = [&](double qFrom, double qTo) { return bend && !w.freeRun ? bend->sample(c.at + qTo) - bend->sample(c.at + qFrom) : (qTo - qFrom) / dq; };

    if (w.mode == WM_BEATS) {
        constexpr double X = 32; // (a slice into the next: this many samples, before the attack)
        for (int i = 0; i < n; ++i) {
            double q = Q(i);
            if (q < -E || q >= qEnd) continue;
            q = std::max(0.0, q);
            const int pass = std::min(c.loops - 1, int(q / q1));
            const double p = q - pass * q1;
            const long k = segAt(p);
            double qe, ve;
            segEnd(k, qe, ve);
            const double u = span(pass * q1 + w.segs[size_t(k)].q, q), left = span(q, pass * q1 + qe), v0 = w.segs[size_t(k)].v, own = std::max(1.0, (ve - v0) / step - X);
            double x = u, e = 1;
            if (u > own) { // (nothing left of it: its last half forwards and back, dying away)
                const double T = std::max(1.0, own / 2), m = std::fmod(u - own, 2 * T);
                x = own - (m < T ? m : 2 * T - m);
                e = s88m::exp(-(u - own) / (0.25 * sr));
            }
            float l, r;
            src.read(v0 + x * step, bank, l, r);
            l *= float(e); r *= float(e);
            const bool more = k + 1 < nSeg || pass + 1 < c.loops;
            if (left < X && more) {
                float l2, r2;
                src.read((k + 1 < nSeg ? ve : 0) - left * step, bank, l2, r2);
                const float a = float(1 - left / X);
                l += a * (l2 - l); r += a * (r2 - r);
            }
            put(i, pass * v1 + M(p), l, r);
        }
        return;
    }
    if (w.mode == WM_TEXTURE) {
        const double H = std::max(32.0, std::floor(double(w.grain) * 0.001 * sr / 2));
        for (int i = 0; i < n; ++i) {
            double q = Q(i);
            if (q < -E || q >= qEnd) continue;
            q = std::max(0.0, q);
            const double x = span(0, q), k0 = std::floor(x / H);
            float l = 0, r = 0;
            for (double k = k0; k >= k0 - 1; --k) {
                const double mid = std::max(0.0, q + ((k + 1) * H - x) * dq); // (its middle, where it is loudest: there the song's place)
                const int pass = std::min(c.loops - 1, int(mid / q1));
                const double stray = double(w.flux) / 100 * 2 * H * step * (double(hash32(uint32_t(int64_t(k) + 1), uint32_t(c.media), 0x7E47u)) / 4294967296.0 - 0.5);
                const double v = std::clamp(M(mid - pass * q1) + stray, 0.0, v1), u = (x - k * H) / (2 * H);
                const float e = float(0.5 - 0.5 * s88m::cos(2 * PI_W * u));
                if (e <= 0) continue;
                float a, b;
                const double pos = k < 0 ? x * step : v + (x - (k + 1) * H) * step;
                const double f = src.base + src.dir * pos;
                src.read(pos, bank, a, b);
                const float edge = smooth(std::min(f, double(src.n - 1) - f) / (96 * step));
                if (k >= 0 || f > 96 * step) { a *= edge; b *= edge; }
                l += e * a; r += e * b;
            }
            const int pass = std::min(c.loops - 1, int(q / q1));
            put(i, pass * v1 + M(q - pass * q1), l, r);
        }
        return;
    }
    // ---- the two that remember: this clip's memory, or the one longest unused
    if (!w.pool) return;
    WarpRt* rt = nullptr;
    ++w.pool->clock;
    for (auto& r : w.pool->rt) if (r->media == c.media && std::fabs(r->at - c.at) < 1e-9 && r->from == double(c.from)) rt = r.get();
    if (rt == nullptr) {
        rt = w.pool->rt[0].get();
        for (auto& r : w.pool->rt) if (r->used < rt->used) rt = r.get();
        rt->media = c.media; rt->at = c.at; rt->from = double(c.from); rt->next = -1e18;
    }
    rt->used = w.pool->clock;
    const int i0 = qa < 0 ? std::clamp(int(std::ceil(span(qa, 0) - 1e-3)), 0, n) : 0;
    if (i0 >= n) return;
    const double qs = std::max(0.0, Q(i0));
    const bool fresh = std::fabs(rt->next - qs) > 2 * dq; // (a jump: begin again here)
    rt->next = Q(n);

    if (w.mode != WM_FULL) { // ---- TONES
        const int G = int(std::max(64.0, std::round(0.0232 * sr)));
        auto align = [&](double want, double nom) {
            const int D = int(0.010 * c.rate()), W = 512;
            auto score = [&](double cand, int st) { double acc = 0, e = 1e-9; for (int m = 0; m < W; m += st) { float al, ar, bl, br; src.near(want + m * step, al, ar); src.near(cand + m * step, bl, br); acc += double(al * bl + ar * br); e += double(bl * bl + br * br); } // (each side with itself: added together, opposite sides are nothing)
                return acc / std::sqrt(e); };
            double best = -1e300, at = nom;
            for (int d = -D; d <= D; d += 4) { const double s = score(nom + d, 8); if (s > best) { best = s; at = nom + d; } }
            const double mid = at;
            best = -1e300;
            for (int d = -4; d <= 4; ++d) { const double s = score(mid + d, 4); if (s > best) { best = s; at = mid + d; } }
            return at;
        };
        for (int i = i0; i < n; ++i) {
            const double q = std::max(0.0, Q(i));
            if (q >= qEnd) break;
            const int pass = std::min(c.loops - 1, int(q / q1));
            if ((i == i0 && fresh) || pass != rt->pass) { rt->old = rt->cur + rt->in * step; rt->cur = pass == rt->pass || q - pass * q1 > dq * 2 ? M(q - pass * q1) : 0; rt->in = 0; rt->fade = fresh ? 1 : 64; rt->pass = pass; if (fresh) rt->old = rt->cur; }
            else if (rt->in >= G) {
                rt->old = rt->cur + rt->in * step;
                const double mid = std::min(q1, Q(i + G) - pass * q1), nom = M(mid) - G * step; // (in the middle of a piece the song and the take agree)
                rt->cur = align(rt->old, nom);
                rt->in = 0; rt->fade = G;
            }
            float l, r;
            src.read(rt->cur + rt->in * step, bank, l, r);
            if (rt->in < rt->fade) {
                float l2, r2;
                src.read(rt->old + rt->in * step, bank, l2, r2);
                const float e = float(0.5 - 0.5 * s88m::cos(PI_W * (rt->in + 0.5) / rt->fade));
                l = l2 + e * (l - l2); r = r2 + e * (r - r2);
            }
            ++rt->in;
            put(i, pass * v1 + M(q - pass * q1), l, r);
        }
        return;
    }

    // ---- FULL
    if (rt->N != fftSize(sr)) return; // (made for this rate, in warpPoolFor)
    const int N = rt->N, H = N / 4;
    const long all = nSeg * c.loops;
    const double X = 32; // (an attack's own frames begin this many before it: one stream out, the next in)
    // where stream k reads the take when the clip is at q: at its own speed from the attack for a little, then so as to
    // be where the map is by the next one
    auto place = [&](long k, double q) {
        const int pass = int(k / nSeg);
        const double p = q - pass * q1, qh = w.segs[size_t(k % nSeg)].q, vh = w.segs[size_t(k % nSeg)].v;
        double qe, ve;
        segEnd(k % nSeg, qe, ve);
        const double A = std::min({ 0.050 * sr, 0.4 * (qe - qh) / dq, 0.4 * (ve - vh) / step }), u = (p - qh) / dq;
        if (u <= A) return vh + u * step;
        if (p >= qe) return ve + (p - qe) / dq * step;
        const double qA = qh + A * dq;
        return M(p) + (vh + A * step - M(qA)) * (qe - p) / (qe - qA);
    };
    auto spectrum = [&](double v, double lo, double hi, float* re, float* im) { // N samples about v, windowed
        for (int m = 0; m < N; ++m) {
            const double x = v + (m - N / 2) * step;
            float l = 0, r = 0, e = rt->win[size_t(m)];
            if (x <= lo - X * step || x >= hi) e = 0;
            else { if (x < lo) e *= float((x - lo) / (X * step) + 1); if (x > hi - X * step) e *= float((hi - x) / (X * step)); }
            if (e > 0) src.read(x, bank, l, r);
            re[m] = l * e; im[m] = r * e;
        }
        rt->fft.run(re, im, false);
    };
    const int half = N / 2;
    auto frame = [&](WarpRt::Stream& s, double qMid, int skip) { // the next frame of a stream, its middle at qMid; its first `skip` samples are past
        const long k = s.seg % nSeg;
        double qe, ve;
        segEnd(k, qe, ve);
        const double lo = s.seg == 0 ? -1e18 : w.segs[size_t(k)].v, hi = s.seg + 1 == all ? 1e18 : ve, v = place(s.seg, qMid);
        const bool ready = rt->ready && rt->preparedSeg == s.seg && rt->input == src.w && rt->base == src.base && step * src.dir == rt->stride &&
            std::fabs(v - rt->prepared) < 1e-8;
        if (!ready) spectrum(v, lo, hi, rt->ar.data(), rt->ai.data());
        float *ar = rt->ar.data(), *ai = rt->ai.data(), *br = rt->br.data(), *bi = rt->bi.data(), *mag = rt->mag.data(), *rot = rt->rot.data();
        if (s.first) { s.first = false; std::copy_n(ar, N, s.yr.data()); std::copy_n(ai, N, s.yi.data()); }
        else {
            // the frame a hop earlier in the take, at its own speed: from it to this one each partial turned as it should
            // over a hop. So this one's phases are the last one written's, turned as much (no phase is ever unwrapped)
            if (!ready || rt->ready < 2) spectrum(v - H * step, lo, hi, br, bi);
            float top = 0;
            for (int b = 0; b <= half; ++b) { const int o = (N - b) & (N - 1); mag[b] = ar[b] * ar[b] + ai[b] * ai[b] + ar[o] * ar[o] + ai[o] * ai[o]; top = std::max(top, mag[b]); }
            const float floorE = top * 1e-12f + 1e-30f;
            int from = 0, peak = -1;
            auto turn = [&](int a, int e, int pk) { // the bins a..e-1 turned as their peak is
                double x = 0, y = 0;
                for (int b = std::max(0, pk - 1); b <= std::min(half, pk + 1); ++b) {
                    const int o = (N - b) & (N - 1);
                    x += double(s.yr[size_t(b)]) * br[b] + double(s.yi[size_t(b)]) * bi[b] + double(s.yr[size_t(o)]) * br[o] + double(s.yi[size_t(o)]) * bi[o];
                    y += double(s.yi[size_t(b)]) * br[b] - double(s.yr[size_t(b)]) * bi[b] - (double(s.yi[size_t(o)]) * br[o] - double(s.yr[size_t(o)]) * bi[o]);
                }
                const double m = std::sqrt(x * x + y * y);
                const float co = m > 1e-30 ? float(x / m) : 1.f, si = m > 1e-30 ? float(y / m) : 0.f;
                for (int b = a; b < e; ++b) { rot[b * 2] = co; rot[b * 2 + 1] = si; }
            };
            for (int b = 0; b <= half; ++b) {
                bool pk = mag[b] > floorE;
                for (int d = 1; d <= 2 && pk; ++d) if ((b - d >= 0 && mag[b - d] >= mag[b]) || (b + d <= half && mag[b + d] > mag[b])) pk = false;
                if (!pk) continue;
                if (peak >= 0) { int low = peak; for (int x = peak + 1; x < b; ++x) if (mag[x] < mag[low]) low = x; turn(from, low, peak); from = low; }
                peak = b;
            }
            if (peak < 0) peak = 0;
            turn(from, half + 1, peak);
            for (int b = 0; b <= half; ++b) {
                const int o = (N - b) & (N - 1);
                const float co = rot[b * 2], si = rot[b * 2 + 1], xr = ar[b], xi = ai[b];
                if (o == b) continue; // (0 and the middle are real: no turn)
                ar[b] = xr * co - xi * si; ai[b] = xr * si + xi * co;
                const float zr = ar[o], zi = ai[o];
                ar[o] = zr * co + zi * si; ai[o] = zi * co - zr * si;
            }
            std::copy_n(ar, N, s.yr.data()); std::copy_n(ai, N, s.yi.data());
        }
        rt->ready = 0;
        // Estimate the vocal tract with two passes of a triangular smoother.
        // Both sides get the same real gain. Keep the uncolored phase history.
        if (w.envelope != 1) {
            const int radius = std::clamp(int(230 * w.pitch * N / sr), 4, half / 2);
            for (int b = 0; b <= half; ++b) {
                const int o = (N - b) & (N - 1);
                mag[b] = std::sqrt(ar[b]*ar[b]+ai[b]*ai[b]+ar[o]*ar[o]+ai[o]*ai[o]);
            }
            auto blur = [&](float* in, float* out) {
                double sum = 0;
                for (int b = -radius; b <= half; ++b) {
                    if (b + radius <= half) sum += in[b + radius];
                    if (b > radius) sum -= in[b - radius - 1];
                    if (b >= 0) out[b] = float(std::max(0., sum) / (2*radius+1));
                }
            };
            blur(mag, br); blur(br, mag);
            // A sparse harmonic series can undersample the envelope after a
            // large shift. Balance its first moment and retain frame energy.
            double mass = 0, moment = 0, power = 0;
            for (int b = 0; b <= half; ++b) {
                const int o = (N - b) & (N - 1);
                const double p = ar[b]*ar[b]+ai[b]*ai[b]+ar[o]*ar[o]+ai[o]*ai[o];
                bi[b] = float(std::sqrt(p));
                mass += bi[b]; moment += float(b) * bi[b]; power += p;
            }
            const double center = std::clamp(moment / (mass + 1e-20) / w.envelope, 1., double(half));
            for (int b = 0; b <= half; ++b) {
                const double target = std::min(double(half), b * w.envelope);
                const int j = int(target);
                const float desired = mag[j] + float(target - j) * (mag[std::min(j+1,half)] - mag[j]);
                br[b] = std::clamp(desired / (mag[b] + 1e-10f), .01f, 100.f);
            }
            double below = 0, above = 0;
            for (int b = 0; b <= half; ++b) {
                const double d = (b - center) * bi[b] * br[b];
                if (d < 0) below -= d; else above += d;
            }
            double corrected = 0;
            const double balance = std::clamp((below + 1e-12) / (above + 1e-12), .05, 20.);
            for (int b = 0; b <= half; ++b) {
                if (b > center) br[b] *= float(balance);
                const double x = bi[b] * br[b];
                corrected += x * x;
            }
            const float scale = float(std::sqrt(power / (corrected + 1e-20)));
            for (int b = 0; b <= half; ++b) {
                const float gain = std::min(100.f, br[b] * scale);
                const int o = (N - b) & (N - 1);
                ar[b] *= gain; ai[b] *= gain;
                if (o != b) { ar[o] *= gain; ai[o] *= gain; }
            }
        }
        rt->fft.run(ar, ai, true);
        const float k2 = 1.f / (1.5f * float(N));
        for (int m = skip; m < N; ++m) {
            const size_t o = size_t((s.rd + m - skip) & (N - 1));
            const float e = rt->win[size_t(m)] * k2;
            s.l[o] += ar[m] * e; s.r[o] += ai[m] * e;
        }
    };
    if (fresh) rt->ready = 0;
    if (fresh) for (auto& s : rt->s) s.seg = -1;
    const int nowPass = std::min(c.loops - 1, int(qs / q1));
    const long now = nowPass * nSeg + segAt(qs - nowPass * q1);
    auto startOf = [&](long k) { return double(k / nSeg) * q1 + w.segs[size_t(k % nSeg)].q; };
    // the streams that sound in this block, or will before a window has passed
    for (long k = now; k < all && k < now + 4; ++k) {
        if (k > now && span(qs, startOf(k)) > N + n) break;
        WarpRt::Stream* s = nullptr;
        for (auto& x : rt->s) if (x.seg == k) s = &x;
        if (s) continue;
        for (auto& x : rt->s) if (x.seg < 0 || x.seg < now - 1 || x.seg >= now + 4) s = &x;
        if (s == nullptr) for (auto& x : rt->s) if (x.seg < now) s = &x;
        if (s == nullptr) break;
        s->seg = k; s->rd = 0; s->till = 0; s->first = true;
        std::fill_n(s->l.data(), N, 0.f); std::fill_n(s->r.data(), N, 0.f);
        // Offset the hops across tracks. At a seek, supply the missing
        // windows from the attack itself instead of doing four FFT pairs.
        s->warm = N;
        if (w.phase <= 0) {
            if (k == now && fresh) for (int b = 3; b >= 1; --b) frame(*s, Q(i0 - b * H + half), b * H);
        } else {
            s->till = (w.phase * (H / 8) + int(k % 2) * (H / 2)) % H;
            if (k == now && fresh) s->warm = -s->till;
            s->start = place(k, qs) + s->till * step;
        }
    }
    const double F = 96;
    for (int i = i0; i < n; ++i) {
        const double q = std::max(0.0, Q(i));
        if (q >= qEnd) break;
        float l = 0, r = 0;
        for (auto& s : rt->s) {
            if (s.seg < 0) continue;
            if (!s.first && (s.till == H * 3 / 8 || s.till == H / 4)) {
                const long k = s.seg % nSeg;
                double qe, ve;
                segEnd(k, qe, ve);
                const double lo = s.seg == 0 ? -1e18 : w.segs[size_t(k)].v;
                const double hi = s.seg + 1 == all ? 1e18 : ve;
                if (s.till == H * 3 / 8) {
                    rt->preparedSeg = s.seg;
                    rt->prepared = place(s.seg, Q(i + s.till + half));
                    rt->input = src.w; rt->base = src.base; rt->stride = step * src.dir;
                    spectrum(rt->prepared, lo, hi, rt->ar.data(), rt->ai.data());
                    rt->ready = 1;
                } else if (rt->ready == 1 && rt->preparedSeg == s.seg) {
                    spectrum(rt->prepared - H * step, lo, hi, rt->br.data(), rt->bi.data());
                    rt->ready = 2;
                }
            }
            if (s.till == 0) {
                frame(s, Q(i + half), 0);
                s.till = H;
            }
            --s.till;
            const size_t o = size_t(s.rd);
            float a = s.l[o], b = s.r[o];
            if (s.warm < N) {
                // The dry attack supplies exactly the missing window weight.
                const int at = s.warm++;
                float weight = 0;
                for (int j = at; j >= 0 && j < N; j -= H) {
                    const float win = rt->win[size_t(j)];
                    weight += win * win / 1.5f;
                }
                float dl, dr;
                src.read(s.start + at * step, bank, dl, dr);
                a += (1 - weight) * dl; b += (1 - weight) * dr;
            }
            s.l[o] = s.r[o] = 0;
            s.rd = (s.rd + 1) & (N - 1);
            // (past the next attack what is left of this one goes: it would only be the smear of what came before)
            float e = 1;
            if (s.seg + 1 < all) { const double past = (q - startOf(s.seg + 1)) / dq; if (past > 0) { if (past >= F) { s.seg = -1; continue; } e = float(1 - past / F); } }
            if (s.seg > 0 && e == 1) { const double to = (startOf(s.seg) - q) / dq; if (to > X) e = 0; }
            l += a * e; r += b * e;
        }
        const int pass = std::min(c.loops - 1, int(q / q1));
        put(i, pass * v1 + M(q - pass * q1), l, r);
    }
}

} // namespace s88
