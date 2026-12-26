// SMART MIX's unmasking (SmartClear.h)
#include "SmartClear.h"
#include "Eq.h"
#include "Maths.h"
#include "Mix.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace smart {

double Sight::hz(int b) { return lo * s88m::pow(2.0, b / 3.0); }

namespace {
constexpr int NB = Sight::NB;
constexpr double GOAL = 0.35;  // clear enough: over this, more is worth little
constexpr double SPEND = 0.0015; // what a decibel of EQ must buy, in clearness, to be worth making
constexpr double BELLQ = 1.0;
struct Shape { double g[NB]; };

Shape shapeOf(const EqSettings& e) {
    Shape s;
    for (int b = 0; b < NB; ++b) s.g[b] = e.on ? eq::stripPower(e, Sight::hz(b)) : 1;
    return s;
}
Shape bell(double db, double hz) { // (a peaking filter's, near enough for weighing: Eq.h makes the real one)
    Shape s;
    const double A = s88m::pow(10.0, db / 40);
    for (int b = 0; b < NB; ++b) {
        const double r = Sight::hz(b) / hz, x = (r - 1 / r) * (r - 1 / r), q = 1 / (BELLQ * BELLQ);
        s.g[b] = (x + A * A * q) / (x + q / (A * A));
    }
    return s;
}
// the loudness meter's weighting, a band at a time
double kWeight(double hz) { return hz < 80 ? 0.5 : hz < 1000 ? 1 : hz < 2000 ? 1.5 : 2.4; }
// the same notes in every pattern: one part played twice, set left and right
bool twins(const Track& a, const Track& b) {
    if (a.patterns.size() != b.patterns.size() || a.patterns.empty() || a.mode == MODE_DRUMS || b.mode == MODE_DRUMS) return false;
    size_t n = 0;
    for (size_t p = 0; p < a.patterns.size(); ++p) {
        const auto &x = a.patterns[p].notes, &y = b.patterns[p].notes;
        if (x.size() != y.size()) return false;
        for (size_t k = 0; k < x.size(); ++k) if (x[k].s != y[k].s || x[k].n != y[k].n) return false;
        n += x.size();
    }
    return n > 0;
}
} // namespace

Clear clearPlan(const ClearIn& in) {
    const Sight& S = in.sight;
    const int nt = S.nt;
    Clear out;
    out.bells.resize(size_t(nt)); out.raise.assign(size_t(nt), 0); out.before.assign(size_t(nt), 1); out.after = out.before;
    if (S.frames < 4 || nt < 2) return out;
    // the parts: a double goes with what it doubles
    std::vector<int> unit(static_cast<size_t>(nt));
    for (int t = 0; t < nt; ++t) { unit[size_t(t)] = t; for (int u = 0; u < t; ++u) if (unit[size_t(u)] == u && in.role[size_t(t)] >= 0 && in.role[size_t(u)] == in.role[size_t(t)] && twins(in.now.tracks[size_t(u)], in.now.tracks[size_t(t)])) { unit[size_t(t)] = u; break; } }
    auto leads = [&](int t) { return !in.back[size_t(t)] && (in.role[size_t(t)] == ROLE_VOICE || in.role[size_t(t)] == ROLE_LEAD); };
    // what each will have in each band, at its place, by the rules' EQ
    const int step = std::max(1, S.frames / 96), nf = S.frames / step;
    std::vector<float> e(size_t(nf) * size_t(nt) * 2 * NB);
    auto E = [&](int f, int t, int ear) { return &e[size_t(((f * nt + t) * 2 + ear) * NB)]; };
    std::vector<std::vector<double>> mean(size_t(nt), std::vector<double>(NB, 0.0));
    for (int t = 0; t < nt; ++t) {
        if (in.role[size_t(t)] < 0) continue;
        const Shape a = shapeOf(in.was.tracks[size_t(t)].eq), b = shapeOf(in.now.tracks[size_t(t)].eq);
        double r[NB], w0 = 0, w1 = 0;
        for (int k = 0; k < NB; ++k) r[k] = b.g[k] / std::max(1e-4, a.g[k]);
        for (int f = 0; f < nf; ++f) for (int c = 0; c < 2; ++c) for (int k = 0; k < NB; ++k) { const double x = S.at(f * step, t, c)[k], w = kWeight(Sight::hz(k)); w0 += x * w; w1 += x * r[k] * w; }
        const double g = s88m::pow(10.0, (in.want[size_t(t)] - in.loud[size_t(t)]) / 10) * (w1 > 0 ? w0 / w1 : 1);
        for (int f = 0; f < nf; ++f) for (int c = 0; c < 2; ++c) for (int k = 0; k < NB; ++k) { E(f, t, c)[k] = float(S.at(f * step, t, c)[k] * r[k] * g); mean[size_t(t)][size_t(k)] += E(f, t, c)[k]; }
    }
    // the level a move is made up by, so the part stays at its loudness
    auto trimmed = [&](int t, Shape s) {
        double a = 0, b = 0;
        for (int k = 0; k < NB; ++k) { const double x = mean[size_t(t)][size_t(k)] * kWeight(Sight::hz(k)); a += x; b += x * s.g[k]; }
        for (int k = 0; k < NB; ++k) s.g[k] *= b > 0 ? a / b : 1;
        return s;
    };
    std::vector<Shape> now(static_cast<size_t>(nt));
    for (Shape& s : now) for (double& x : s.g) x = 1;
    // how much each part weighs in a band and a moment: more where it has more, by the ear's own law
    std::vector<float> weight(size_t(nf) * size_t(nt) * NB);
    for (int f = 0; f < nf; ++f) for (int t = 0; t < nt; ++t) for (int k = 0; k < NB; ++k) {
        const double x = double(E(f, t, 0)[k]) + E(f, t, 1)[k];
        weight[size_t((f * nt + t) * NB + k)] = x > 1e-9 ? float(s88m::pow(x, 0.3)) : 0;
    }
    auto look = [&](const std::vector<Shape>& sh, std::vector<double>& clear) {
        std::vector<double> num(size_t(nt), 0), den(size_t(nt), 0);
        std::vector<double> mine(size_t(nt) * 2 * NB);
        for (int f = 0; f < nf; ++f) {
            double sum[2][NB] = {};
            std::fill(mine.begin(), mine.end(), 0.0);
            for (int t = 0; t < nt; ++t) {
                if (in.role[size_t(t)] < 0) continue;
                for (int c = 0; c < 2; ++c) {
                    double* m = &mine[size_t((unit[size_t(t)] * 2 + c) * NB)];
                    double run = 0; // (what is under a band masks it too: a third of an octave up, 8 dB down)
                    for (int k = 0; k < NB; ++k) { const double x = E(f, t, c)[k] * sh[size_t(t)].g[k]; run = x + run * 0.158; m[k] += x; sum[c][k] += run; }
                }
            }
            for (int t = 0; t < nt; ++t) {
                if (in.role[size_t(t)] < 0 || unit[size_t(t)] != t) continue;
                const float* w = &weight[size_t((f * nt + t) * NB)];
                double own[2] = {};
                for (int k = 0; k < NB; ++k) {
                    double best = 0;
                    for (int c = 0; c < 2; ++c) {
                        const double x = mine[size_t((t * 2 + c) * NB + k)];
                        own[c] = x + own[c] * 0.158;
                        const double rest = std::max(0.0, sum[c][k] - own[c]) + 1e-9;
                        best = std::max(best, x / rest);
                    }
                    if (w[k] <= 0) continue;
                    num[size_t(t)] += w[k] * std::clamp((10 * s88m::log10(best + 1e-9) + 15) / 30, 0.0, 1.0);
                    den[size_t(t)] += w[k];
                }
            }
        }
        double score = 0;
        clear.assign(size_t(nt), 1);
        for (int t = 0; t < nt; ++t) if (den[size_t(t)] > 0) {
            const double a = clear[size_t(t)] = num[size_t(t)] / den[size_t(t)];
            score += (leads(t) ? 1.5 : 1) * std::min(a, GOAL) + (leads(t) ? 0.6 : 0.15) * std::max(0.0, a - GOAL); // (what the tune loses counts, however clear it is)
        }
        return score;
    };
    std::vector<double> clear;
    double best = look(now, clear);
    auto spread = [&](std::vector<double>& to) { to = clear; for (int t = 0; t < nt; ++t) to[size_t(t)] = clear[size_t(unit[size_t(t)])]; };
    spread(out.before);
    auto lost = [&] { for (int t = 0; t < nt; ++t) if (in.role[size_t(t)] >= 0 && unit[size_t(t)] == t && clear[size_t(t)] < GOAL) return true; return false; };
    // a bell a part, each the best there is with the others as they are; twice round
    static const double HZ[] = { 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600 };
    for (int round = 0; round < 2 && lost(); ++round)
        for (int t = 0; t < nt; ++t) {
            if (in.role[size_t(t)] < 0 || unit[size_t(t)] != t || leads(t)) continue;
            const EqSettings& q = in.now.tracks[size_t(t)].eq;
            if (!q.on || std::fabs(eq::gainDb(q.mid)) >= 0.3) continue; // (set by hand, by a rule, or the last time)
            const double most = in.role[size_t(t)] == ROLE_DRUMS || in.role[size_t(t)] == ROLE_BASS ? 3 : 4;
            Clear::Bell& mineB = out.bells[size_t(t)];
            const std::vector<Shape> keep = now;
            const double spent = std::fabs(mineB.db) * SPEND;
            double top = best - spent;
            Clear::Bell pick = mineB;
            std::vector<Shape> pickS = now;
            for (int c = -1; c < int(sizeof HZ / sizeof HZ[0]); ++c) for (double db : { -most, -most / 2, most / 2, most }) {
                if (c < 0 && db > -most) continue; // (once: none at all)
                std::vector<Shape> sh = keep;
                const Shape one = c < 0 ? bell(0, 1000) : bell(db, HZ[c]);
                for (int u = t; u < nt; ++u) if (unit[size_t(u)] == t) sh[size_t(u)] = trimmed(u, one);
                std::vector<double> cl;
                const double v = look(sh, cl) - (c < 0 ? 0 : std::fabs(db) * SPEND);
                if (v > top + 1e-6) { top = v; pick = {}; if (c >= 0) { pick.db = db; pick.hz = HZ[c]; } pickS = sh; }
            }
            mineB = pick; now = pickS;
            best = look(now, clear);
        }
    // still lost: a little over its place, half a decibel at a time
    for (int t = 0; t < nt; ++t) {
        if (in.role[size_t(t)] < 0 || unit[size_t(t)] != t || leads(t) || in.role[size_t(t)] == ROLE_BASS) continue;
        while (clear[size_t(t)] < GOAL && out.raise[size_t(t)] < 3) {
            std::vector<Shape> sh = now;
            for (int u = t; u < nt; ++u) if (unit[size_t(u)] == t) for (double& x : sh[size_t(u)].g) x *= 1.1220184543; // (half a decibel)
            std::vector<double> cl;
            const double v = look(sh, cl);
            if (v < best) break; // (it takes more from the others than it gets)
            out.raise[size_t(t)] += 0.5; now = sh; best = v; clear = cl;
        }
    }
    spread(out.after);
    // why each bell: the part that gained most, or its own
    for (int t = 0; t < nt; ++t) {
        Clear::Bell& b = out.bells[size_t(t)];
        if (unit[size_t(t)] != t || b.db == 0) continue;
        double most = -1;
        for (int u = 0; u < nt; ++u) if (in.role[size_t(u)] >= 0 && unit[size_t(u)] == u && (u != t || b.db > 0) && out.after[size_t(u)] - out.before[size_t(u)] > most) { most = out.after[size_t(u)] - out.before[size_t(u)]; b.by = u; }
        b.own = b.db > 0;
    }
    for (int t = 0; t < nt; ++t) if (const int u = unit[size_t(t)]; u != t) { out.bells[size_t(t)] = out.bells[size_t(u)]; out.raise[size_t(t)] = out.raise[size_t(u)]; }
    return out;
}

Words Words::of(const Song& s) {
    Words w;
    for (int t = 0; t < s.nTracks; ++t) {
        const Track& tr = s.tracks[size_t(t)];
        bool sings = false;
        for (const Op& o : tr.patch.ops) sings = sings || isSingingOp(o);
        w.under.push_back(tr.mode == MODE_DRUMS || !sings);
        if (w.her < 0 && !tr.mute && !tr.words.empty() && tr.level > 0 && singerOf(tr.patch) != nullptr) w.her = t;
    }
    return w;
}
double Words::clear(const Sight& s, const std::vector<double>& moved, double more) const {
    // the share of a word that each third of an octave tells, from 63 Hz up (ANSI S3.5, table 3)
    static const double SAYS[NB] = { 0, 0, 0, 0, .0083, .0095, .015, .0289, .044, .0578, .0653, .0711,
                                     .0818, .0844, .0882, .0898, .0868, .0844, .0771, .0527, .0364, .0185, 0, 0 };
    constexpr int FROM = 7, TO = 19;        // where a voice has its strength, 300 Hz to 4 kHz: to tell when she sings
    const auto gain = [&](int t) { return s88m::pow(10.0, ((t < int(moved.size()) ? moved[size_t(t)] : 0) + (t == her ? more : 0)) / 10); };
    std::vector<double> loud(size_t(s.frames), 0), gains;
    for (int t = 0; t < s.nt; ++t) gains.push_back(gain(t));
    double most = 0;
    for (int f = 0; f < s.frames; ++f) {
        for (int c = 0; c < 2; ++c) for (int k = FROM; k < TO; ++k) loud[size_t(f)] += s.at(f, her, c)[k];
        most = std::max(most, loud[size_t(f)]);
    }
    double told = 0, all = 0;
    for (int f = 0; f < s.frames; ++f) {
        if (most <= 0 || loud[size_t(f)] < most * 1e-3) continue; // (between her lines)
        for (int k = 0; k < NB; ++k) {
            double hers = 0, rest = 0;
            for (int t = 0; t < s.nt; ++t) if (t == her || under[size_t(t)]) (t == her ? hers : rest) += gains[size_t(t)] * (double(s.at(f, t, 0)[k]) + s.at(f, t, 1)[k]);
            told += SAYS[k] * std::clamp((10 * s88m::log10((hers + 1e-14) / (rest + 1e-14)) + 15) / 30, 0.0, 1.0);
            all += SAYS[k];
        }
    }
    return all > 0 ? told / all : 1;
}
double Words::move(const Sight& s, const std::vector<double>& moved) const {
    double lo = -WORDS_DOWN, hi = 15;
    for (int i = 0; i < 9; ++i) { const double mid = (lo + hi) / 2; (clear(s, moved, mid) < WORDS_CLEAR ? lo : hi) = mid; }
    return (lo + hi) / 2;
}

} // namespace smart
} // namespace s88
