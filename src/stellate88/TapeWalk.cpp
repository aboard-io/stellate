// The rabbits' walks: TapeWalk.h says what it is.
#include "TapeWalk.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
double stepOf(double a, double b, double v) { const double t = std::clamp((v - a) / (b - a), 0., 1.); return t * t * (3 - 2 * t); }
}

double WalkSet::ground(double px, double py) const {
    if (!hilly) return 0;
    if (w <= 400 && s88m::hypot(x, y) < 300) {
        const double q = s88m::hypot(px - x, py - y) / w;
        if (q >= 1) return 0;
        const double t = 1 - q * q;
        return h * t * t;
    }
    constexpr double NEAR = 500;
    const double s = seed, dx = px - x, dy = py - y, d = s88m::hypot(dx, dy), a = d > 1e-6 ? s88m::atan2(dy, dx) : 0, out0 = s88m::hypot(px, py), near = stepOf(NEAR * 0.6, NEAR * 4, out0);
    double z = 0;
    const double q0 = d / w;
    if (q0 < 1.6) {
        const double ridge = 1 + stepOf(0, 0.35, q0) * (0.17 * s88m::sin(3 * a + s * 1.7) + 0.10 * s88m::sin(5 * a + s * 2.9) + 0.05 * s88m::sin(9 * a + s * 4.3 + 2 * q0)), q = std::sqrt(q0 * q0 / (ridge * ridge) + 0.0009) - 0.03;
        if (q < 1) z = s88m::pow(1 - q, 1.5) * (1 + 0.05 * s88m::sin(q * 17 + s + 2 * s88m::sin(a * 2 + s)) * stepOf(0.02, 0.2, q) * (1 - stepOf(0.7, 1, q)));
    }
    for (int k = 0; k < 2; ++k) {
        const double b = s * 2.4 + 2.2 + k * 2.6, u = (dx - s88m::cos(b) * w * 0.46) / (w * 0.17), v = (dy - s88m::sin(b) * w * 0.46) / (w * 0.17), e = u * u + v * v;
        if (e < 14) z += (k ? 0.13 : 0.2) * s88m::exp(-e);
    }
    const double roll = std::min(90., 14 + h * 0.012), out = 1 + 2 * stepOf(4000, 30000, out0);
    return near * (z * h + roll * out * (s88m::sin(px / 700 + s) * s88m::sin(py / 560 + s * 2) + 0.4 * s88m::sin(px / 260 + py / 330 + s)));
}

// how much longer a straight line is, bent over the ground between: a string pulled tight over it
double WalkSet::over(const double a[3], const double b[3]) const {
    if (!hilly) return 0;
    const double l = s88m::hypot(b[0] - a[0], b[1] - a[1]);
    const int m = int(std::min(120., std::ceil(l / 30)));
    if (m < 2) return 0;
    double hx[122], hz[122];
    int k = 1;
    hx[0] = 0; hz[0] = a[2];
    for (int i = 1; i <= m; ++i) {
        const double t = double(i) / m, px = l * t, pz = i == m ? b[2] : ground(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        while (k > 1 && (hz[k - 1] - hz[k - 2]) * (px - hx[k - 2]) <= (pz - hz[k - 2]) * (hx[k - 1] - hx[k - 2])) --k;
        hx[k] = px; hz[k] = pz; ++k;
    }
    double d = 0;
    for (int i = 1; i < k; ++i) d += s88m::hypot(hx[i] - hx[i - 1], hz[i] - hz[i - 1]);
    const double more = d - s88m::hypot(l, b[2] - a[2]);
    return more > 0.05 ? more : 0;
}

void TapeWalk::prepare(double rate) {
    *this = TapeWalk {};
    sr = rate;
}

// the order one is under at sample i, and how far into it. null: it stands at home
const WalkLeg* TapeWalk::legOf(int slot, int i, double& t) const {
    const double p = playing ? p0 + i / sps : p0, c = turning || playing ? clock + i / sps : clock, now = time + i / sr;
    const WalkLeg *best = nullptr, *hand = nullptr;
    for (const WalkLeg& l : set->legs) if (l.slot == slot && l.rows.size() >= 4) {
        if (l.at < 0) hand = &l;
        else if (l.at <= p + 1e-9 && (!best || l.at >= best->at)) best = &l;
    }
    if (hand) {
        const Live& v = live[slot];
        const bool on = v.on && v.n == hand->n;
        if (!best || (on && best->at <= v.p)) {
            t = on ? now - v.t : hand->loop > 0 ? c * hand->beat : 1e12;
            return hand;
        }
    }
    if (best) t = ((best->loop > 0 ? c : p) - best->at) * best->beat;
    return best;
}

static int rowOf(const WalkLeg& l, double& t) {
    if (l.loop > 0 && t > l.lead) t = l.lead + std::fmod(t - l.lead, l.loop);
    const int n = int(l.rows.size() / 4);
    int lo = 0, hi = n - 1;
    while (lo < hi) { const int m = (lo + hi + 1) >> 1; if (double(l.rows[size_t(m) * 4]) <= t) lo = m; else hi = m - 1; }
    return lo;
}

WalkSpot TapeWalk::place(int slot, int i) const {
    if (!set || slot < 0 || slot >= walkSlots) return {};
    double t = 0;
    const WalkLeg* l = used[slot] ? legOf(slot, i, t) : nullptr;
    if (!l) return set->home[slot];
    const int n_ = int(l->rows.size() / 4), k = rowOf(*l, t);
    const float* a = l->rows.data() + size_t(k) * 4;
    if (k + 1 >= n_ || t <= a[0]) return { a[1], a[2], a[3] };
    const float* b = a + 4;
    const float f = b[0] > a[0] ? float((t - a[0]) / (b[0] - a[0])) : 1.f;
    return { a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f };
}

void TapeWalk::headsAt(int i, float* shift) const {
    for (int h = 0; h < walkHeads; ++h) shift[h] = 0;
    if (!set || !rolls) return;
    for (int s = walkWheels; s < walkFree; ++s) if (used[s]) {
        double t = 0;
        const WalkLeg* l = legOf(s, i, t);
        if (!l || l->heads.size() != l->rows.size()) continue;
        const int n_ = int(l->rows.size() / 4), k = rowOf(*l, t), m = std::min(k + 1, n_ - 1);
        const double t0 = l->rows[size_t(k) * 4], t1 = l->rows[size_t(m) * 4];
        const float f = t1 > t0 ? float(std::clamp((t - t0) / (t1 - t0), 0., 1.)) : 0.f;
        for (int h = 0; h < walkHeads; ++h) { const float a = l->heads[size_t(k * 4 + h)], b = l->heads[size_t(m * 4 + h)]; shift[h] += a + (b - a) * f; }
    }
}

void TapeWalk::begin(const WalkSet* s, bool plays, double p, double spsNow, int frames, bool turns) {
    playing = plays; sps = std::max(1e-6, spsNow); p0 = p; n = frames; turning = turns;
    const bool jumped = first || (playing && (!wasPlaying || std::fabs(p0 - pEnd) > 0.01));
    if (playing) { clock = p0; }
    else if (first || std::fabs(p0 - pEnd) > 0.01) clock = p0; // (put somewhere else while it is stopped)
    if (jumped && playing) for (int k = 0; k < walkSlots; ++k) if (live[k].on) { // (a round begins with the song; one on its way goes on)
        bool round = false;
        if (s) for (const WalkLeg& l : s->legs) round |= l.slot == k && l.at < 0 && l.loop > 0;
        if (round) live[k].on = false;
    }
    first = false; wasPlaying = playing;
    set = s;
    if ((s ? s->serial : 0) == was && !fresh) return;
    was = s ? s->serial : 0; fresh = false;
    airy = rolls = false;
    for (bool& u : used) u = false;
    if (!s) { for (bool& k : known) k = false; return; }
    for (const WalkLeg& l : s->legs) if (l.slot >= 0 && l.slot < walkSlots) {
        used[l.slot] = true;
        airy |= l.slot < walkWheels; rolls |= l.slot >= walkWheels && l.slot < walkFree;
        if (l.at >= 0 || l.rows.size() < 4 || l.n == seen[l.slot]) continue;
        seen[l.slot] = l.n;
        const float dx = last[l.slot].x - l.rows[1], dy = last[l.slot].y - l.rows[2];
        live[l.slot] = { l.n, time, p0, known[l.slot] && dx * dx + dy * dy < 90 * 90 }; // (from where it stands: else it was walked long ago)
    }
}

void TapeWalk::end() {
    if (!set) { count += uint32_t(n); time += n / sr; pEnd = p0 + (playing ? n / sps : 0); if (playing || turning) clock += n / sps; return; }
    const float step = float(n / sr);
    for (int k = 0; k < walkSlots; ++k) {
        const bool is = set->there[k];
        const WalkSpot q = used[k] ? place(k, n) : set->home[k];
        const float d = std::fabs(q.x - last[k].x) + std::fabs(q.y - last[k].y) + std::fabs(q.turn - last[k].turn);
        moving[k] = !used[k] ? 0 : d > step * 2 ? 2 : 1;
        last[k] = q; known[k] = is;
    }
    count += uint32_t(n);
    time += n / sr;
    pEnd = p0 + (playing ? n / sps : 0);
    if (playing || turning) clock += n / sps;
}

bool TapeWalk::stand(int i, const AirSettings& s, AirSpeaker* speakers, AirMic* mics) {
    WalkSpot at[airSpeakers + airMics];
    bool jumped = false, carried[airSpeakers + airMics];
    for (int k = 0; k < airSpeakers + airMics; ++k) {
        carried[k] = used[k];
        at[k] = place(k, i);
        const float d = std::fabs(at[k].x - stood[k].x) + std::fabs(at[k].y - stood[k].y);
        if (stoodOk && carried[k] && d > 40) jumped = true;
        stood[k] = at[k];
    }
    double z[airSpeakers + airMics];
    for (int k = 0; k < airSpeakers; ++k) {
        speakers[k] = s.speakers[k];
        if (carried[k]) { speakers[k].x = at[k].x; speakers[k].y = at[k].y; speakers[k].z = float(set->ground(at[k].x, at[k].y) + speakerHigh); speakers[k].turn = at[k].turn / 360; }
        z[k] = speakers[k].z;
    }
    for (int k = 0; k < airMics; ++k) {
        const int o = walkMics + k;
        mics[k] = s.mics[k];
        if (carried[o]) { mics[k].x = at[o].x; mics[k].y = at[o].y; mics[k].z = float(set->ground(at[o].x, at[o].y) + micHigh); }
        z[o] = mics[k].z;
    }
    // what stands between each two: one pair each time round, and all of them when something has been put elsewhere
    const bool all = jumped || !stoodOk;
    stoodOk = true;
    turnOf = (turnOf + 1) % (airSpeakers * airMics);
    for (int k = 0, q = 0; k < airSpeakers; ++k) for (int m = 0; m < airMics; ++m, ++q) {
        if (!carried[k] && !carried[walkMics + m]) { overs[k][m] = s.speakers[k].over[m]; }
        else if ((all || q == turnOf) && s.speakers[k].on && s.mics[m].on) {
            const double a[3] = { speakers[k].x, speakers[k].y, z[k] }, b[3] = { mics[m].x, mics[m].y, z[walkMics + m] };
            overs[k][m] = float(set->over(a, b));
        }
        speakers[k].over[m] = overs[k][m];
    }
    return jumped;
}

} // namespace s88
