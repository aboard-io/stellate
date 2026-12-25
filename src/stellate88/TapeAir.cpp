// The air round a tape loop: TapeAir.h says what it is.
#include "TapeAir.h"
#include "Maths.h"
#include "TapeNight.h"
#include "TapeWalk.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
constexpr double PI2 = 6.283185307179586;
constexpr int fadeN = 1200;       // a path that jumps goes over in 25 ms
constexpr float ROOM = 0.32f;     // what the amplifier gives before it holds back
constexpr float RES[airSpeakers] = { 620, 830, 470, 1040 }; // the cones' own notes
struct V3 { double x, y, z; };
double len(V3 a) { return std::sqrt(a.x * a.x + a.y * a.y + a.z * a.z); }
float soft(float x) { return x / std::sqrt(1 + x * x); }
}

void TapeAir::prepare(double rate, int block) {
    sr = rate;
    for (auto* v : { &L, &R, &hearL, &hearR, &spk0 }) v->assign(size_t(std::max(1, block)), 0.f);
    ring.assign(size_t(size) * airSpeakers, 0.f);
    hg = float(s88m::tan(PI2 / 2 * 150 / sr)); { const float k = 1.3f; ha = 1 / (1 + hg * (hg + k)); hb = k; }
    for (int s = 0; s < airSpeakers; ++s) { pg[s] = float(s88m::tan(PI2 / 2 * RES[s] / sr)); pb[s] = 0.55f; pa[s] = 1 / (1 + pg[s] * (pg[s] + pb[s])); }
    reset();
}

void TapeAir::reset() {
    std::fill(ring.begin(), ring.end(), 0.f);
    at = 0; wind = 0; power = 0; std::fill(std::begin(sway), std::end(sway), 0.f);
    for (auto& a : P) for (auto& b : a) for (auto& p : b) p = Path {};
    for (auto& v : V) { v = Voice {}; cone(v); }
    for (auto& e : E) e = Ear {};
    amp = hear = two = 0;
    std::fill(std::begin(speaker), std::end(speaker), 0.f); std::fill(std::begin(mic), std::end(mic), 0.f);
}

// the top a cone has left, by how hard it is held: 3.8 kHz at rest, 1 kHz when it gives all it has
void TapeAir::cone(Voice& v) const {
    const double f = std::clamp(3800. * std::sqrt(double(v.give)), 1000., 0.4 * sr);
    v.lg = float(s88m::tan(PI2 / 2 * f / sr)); v.lb = 1.3f; v.la = 1 / (1 + v.lg * (v.lg + v.lb));
}

void TapeAir::aim(Path& p, double metres, float gain, double top, int phase, bool jumped) {
    const double d = std::clamp(metres / sound * sr, 4., double(size - 8));
    p.want = gain;
    if (gain <= 0 && !p.on) return;
    const float bends = float(std::min(0.004 * d + 0.7, 24.));
    const bool begins = !p.on;
    if (!p.on) { p.on = true; p.sway = bends; p.d = p.to = d; p.g = 0; p.lp = 0; p.fade = 0; }
    p.to2 = float(1 - s88m::exp(-PI2 * std::min(top, 0.45 * sr) / sr));
    if (begins) p.k = p.to2;
    p.bends = bends;
    p.phase = phase;
    if (p.fade == 0 && std::fabs(d - p.d) > (jumped ? 0.0005 : 0.12) * sr) { p.was = p.d; p.bent = p.sway; p.d = d; p.sway = bends; p.fade = fadeN; } // (carried far: from one place to the other)
    p.to = d;
}

float TapeAir::read(int s, double d) const { // (four points, as a head reads)
    const double x = double(at & mask) + size - d;
    const long i = long(x);
    const float t = float(x - double(i));
    const float* r = ring.data() + size_t(s) * size;
    const float a = r[(i - 1) & mask], b = r[i & mask], c = r[(i + 1) & mask], e = r[(i + 2) & mask];
    return b + 0.5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)));
}

void TapeAir::run(int n, const AirSettings& s, bool on, const float* inL, const float* inR, TapeWalk* walk, const TapeNight* night, const WalkSet* walkSet, int walkOff) {
    n = std::min(n, int(L.size()));
    on = on && s.any();
    if (!on && power <= 0) { for (auto* v : { &L, &R, &hearL, &hearR, &spk0 }) std::fill_n(v->data(), n, 0.f); for (auto& v : speaker) v = 0; for (auto& v : mic) v = 0; return; }
    // ---- where everything stands
    const auto toward = [](const AirSpeaker& q, V3 d, double l) { // (a box on a stand: loudest to its front)
        const double c = l > 1e-6 ? (d.x * s88m::cos(PI2 * q.turn) + d.y * s88m::sin(PI2 * q.turn)) / l : 1, f = 0.5 + 0.5 * c;
        return 0.22 + 0.78 * f * f;
    };
    const auto stand = [&](const AirSpeaker* speakers, const AirMic* mics, bool jumped) {
    for (int a = 0; a < airSpeakers; ++a) for (int m = 0; m < airMics; ++m) {
        const AirSpeaker& q = speakers[a];
        const AirMic& e = mics[m];
        const bool both = on && q.on && e.on;
        if (!both) { for (auto& p : P[a][m]) p.want = 0; continue; }
        const V3 d { (e.x - q.x) / 100., (e.y - q.y) / 100., (e.z - q.z) / 100. };
        const double r = len(d), over = q.over[m] / 100., far = std::max(0.35, r + over);
        // round an edge that adds `over`: 5 dB, and 3 more each time 20 N doubles, N = 2 over / wavelength (it comes on over the
        // first 2 cm, so what rolls behind the brow fades and does not switch)
        aim(P[a][m][0], far, float(toward(q, d, r) / far * (1 - 0.44 * std::min(1., over / 0.02))), std::min(18000 / (1 + far / 45), over > 1e-5 ? 60 / over + 180 : 1e9), a * 3 + m, jumped);
        for (int f = 0; f < airFaces; ++f) {
            const AirFace& w = s.faces[f];
            Path& p = P[a][m][1 + f];
            const V3 u { (w.x - q.x) / 100., (w.y - q.y) / 100., (w.z - q.z) / 100. }, v { (e.x - w.x) / 100., (e.y - w.y) / 100., (e.z - w.z) / 100. };
            const double l1 = std::max(0.5, len(u)), l2 = std::max(0.5, len(v)), nx = s88m::cos(PI2 * w.turn), ny = s88m::sin(PI2 * w.turn);
            const double c1 = -(u.x * nx + u.y * ny - 0.3 * u.z) / l1, c2 = (v.x * nx + v.y * ny - 0.3 * v.z) / l2; // (it leans back a little)
            if (w.size <= 0 || c1 <= 0.02 || c2 <= 0.02 || s.echo <= 0) { p.want = 0; continue; }
            aim(p, l1 + l2, float(toward(q, u, l1) * w.size * 6 * s.echo * std::sqrt(c1 * c2) / (l1 + l2)), 6500 / (1 + (l1 + l2) / 60), a * 5 + m * 3 + f + 7, jumped);
        }
    }
    };
    const bool nightAir = night && on && night->out().airActive;
    const bool rolls = (walk && on && walk->airs()) || nightAir;
    if (!rolls) stand(s.speakers, s.mics, false);
    const bool pair = s.mics[0].on && s.mics[1].on;
    const float lp = 1 - s88m::exp(-1.f / float(0.012 * sr)), up = 1 - s88m::exp(-1.f / float(0.0015 * sr)), down = 1 - s88m::exp(-1.f / float(0.22 * sr)), slow = 1 - s88m::exp(-1.f / float(0.03 * sr));
    const float step = float(1 / (0.02 * sr)), dcK = float(1 - PI2 * 20 / sr);
    struct On { Path* p; int s, m; } list[airSpeakers * airMics * (1 + airFaces)];
    int count = 0;
    const auto those = [&] { count = 0; for (int a = 0; a < airSpeakers; ++a) for (int m = 0; m < airMics; ++m) for (auto& p : P[a][m]) if (p.on) list[count++] = { &p, a, m }; };
    those();
    for (auto& v : speaker) v *= 0.9f;
    for (auto& v : mic) v *= 0.9f;
    for (int i = 0; i < n; ++i) {
        if (at % 32 == 0) { // (the air is never quite still, so a howl wanders and does not stand on one note)
            wind += 32 / sr;
            for (int k = 0; k < 8; ++k) sway[k] = s88m::sin(float(std::fmod(PI2 * wind * (0.071 + 0.013 * k) + k, PI2))) + 0.5f * s88m::sin(float(std::fmod(PI2 * wind * (0.23 + 0.029 * k) + 2 * k, PI2)));
            for (auto& v : V) cone(v);
        }
        if (rolls && (walk ? walk->due(walkOff + i) : (at % TapeWalk::grid == 0))) { // (carts & Goodnight: where they are, every so many samples)
            AirSpeaker sp[airSpeakers]; AirMic mc[airMics];
            bool jumped = false;
            if (walk && walk->airs()) jumped = walk->stand(walkOff + i, s, sp, mc);
            else { for (int k = 0; k < airSpeakers; ++k) sp[k] = s.speakers[k]; for (int k = 0; k < airMics; ++k) mc[k] = s.mics[k]; }
            if (nightAir) night->standAir(walkSet, s, sp, mc);
            stand(sp, mc, jumped);
            those();
        }
        power = std::clamp(power + (on ? step : -step), 0.f, 1.f);
        // ---- what the microphones hear
        float ear[airMics] = {};
        for (int k = 0; k < count; ++k) {
            Path& p = *list[k].p;
            p.g += (p.want - p.g) * lp;
            p.k += (p.to2 - p.k) * lp;
            p.d += std::clamp((p.to - p.d) * double(slow), -0.2, 0.2); // (carried nearer, it is heard higher on the way)
            p.sway += (p.bends - p.sway) * slow;
            const float air = sway[p.phase & 7] * 0.5f;
            float x = read(list[k].s, std::max(4., p.d + p.sway * air));
            if (p.fade > 0) { const float f = float(p.fade--) / fadeN, e = f * f * (3 - 2 * f); x += (read(list[k].s, std::max(4., p.was + p.bent * air)) - x) * e; }
            p.lp += (x - p.lp) * p.k;
            ear[list[k].m] += p.lp * p.g;
        }
        float all = 0;
        for (int m = 0; m < airMics; ++m) {
            Ear& e = E[m];
            e.level += ((s.mics[m].on ? gainOf(s.mics[m].level) : 0) - e.level) * lp;
            const float x = soft(ear[m] * e.level);
            e.dc = x + dcK * (e.dc - x); // (20 Hz and under goes)
            ear[m] = (x - e.dc) * 0.8f * power;
            all += ear[m];
            mic[m] = std::max(mic[m], std::fabs(ear[m]));
        }
        two += ((pair ? 1.f : 0.f) - two) * lp;
        {
            const float l = ear[0] + ear[1] * (1 - two), r = ear[1] + ear[0] * (1 - two), h = hear * 0.8f;
            L[size_t(i)] = l; R[size_t(i)] = r;
            hearL[size_t(i)] = (l + 0.3f * two * r) * h; hearR[size_t(i)] = (r + 0.3f * two * l) * h; // (a pair is not quite so wide to the ear)
        }
        amp += (s.amp - amp) * lp;
        // ---- what the speakers play
        const float x = (inL[i] + inR[i]) * 0.6f + all * amp + 1e-18f;
        for (int a = 0; a < airSpeakers; ++a) {
            Voice& v = V[a];
            float* out = ring.data() + size_t(a) * size + (at & mask);
            v.level += ((s.speakers[a].on ? gainOf(s.speakers[a].level) : 0) - v.level) * lp;
            if (v.level < 1e-6f) { *out = 0; v.level = 0; if (a == 0) spk0[size_t(i)] = 0; continue; }
            // (three state-variable filters, trapezoidal: its low end, its own note, its top)
            const float h = (x * v.level - (hb + hg) * v.hs[0] - v.hs[1]) * ha, b1 = hg * h + v.hs[0], l1 = hg * b1 + v.hs[1];
            v.hs[0] = hg * h + b1; v.hs[1] = hg * b1 + l1;
            const float h2 = (h - (pb[a] + pg[a]) * v.ps[0] - v.ps[1]) * pa[a], b2 = pg[a] * h2 + v.ps[0], l2 = pg[a] * b2 + v.ps[1];
            v.ps[0] = pg[a] * h2 + b2; v.ps[1] = pg[a] * b2 + l2;
            float y = 0.75f * (h + 0.6f * b2);
            const float mag = std::fabs(y);
            v.env += (mag - v.env) * (mag > v.env ? up : down);
            const float give = v.env > ROOM ? ROOM / v.env : 1.f;
            v.give += (give - v.give) * up;
            y = soft(y * v.give * 1.15f);
            const float h3 = (y - (v.lb + v.lg) * v.ls[0] - v.ls[1]) * v.la, b3 = v.lg * h3 + v.ls[0], l3 = v.lg * b3 + v.ls[1];
            v.ls[0] = v.lg * h3 + b3; v.ls[1] = v.lg * b3 + l3;
            *out = l3 * power;
            if (a == 0) spk0[size_t(i)] = *out;
            speaker[a] = std::max(speaker[a], std::fabs(*out));
        }
        ++at;
        hear += (s.hear - hear) * lp;
    }
    for (int k = 0; k < count; ++k) if (list[k].p->want <= 0 && list[k].p->g < 1e-5f) { list[k].p->on = false; list[k].p->g = 0; }
    if (power <= 0) { // (quiet: nothing is left for the next time)
        std::fill(ring.begin(), ring.end(), 0.f);
        for (auto& a : P) for (auto& b : a) for (auto& p : b) p = Path {};
        for (auto& v : V) { v = Voice {}; cone(v); }
        for (auto& e : E) e = Ear {};
    }
}

} // namespace s88
