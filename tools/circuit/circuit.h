// A small circuit solver, for measuring by: every node's voltage found at every step from the parts between them (nodal analysis,
// Newton's method, the trapezoidal rule). Slow, and never in the engine. It is what the engine's circuits are held against.
#pragma once
#include <algorithm>
#include <cmath>
#include <vector>

namespace circuit {
constexpr double VT = .02585; // 27 degrees

struct Circuit {
    struct R { int a, b; double g; };
    struct C { int a, b; double c, v = 0, i = 0; };
    struct Q { int c, b, e; double is, bf, br, va; double vbe = .55, vbc = -1; }; // an NPN: Ebers-Moll, with the Early effect
    struct I { int from, to; double* amps; };
    std::vector<double> v, held; std::vector<bool> fixed; std::vector<R> rs; std::vector<C> cs; std::vector<Q> qs; std::vector<I> is;
    std::vector<int> row; std::vector<double> A, b; int n = 0, worst = 0;

    int node(double guess = 0) { v.push_back(guess); fixed.push_back(false); return int(v.size()) - 1; }
    int source(double volts) { const int k = node(volts); fixed[size_t(k)] = true; return k; } // a node held at v[k]
    void r(int a, int b2, double ohms) { rs.push_back({ a, b2, 1 / ohms }); }
    void c(int a, int b2, double farads) { cs.push_back({ a, b2, farads }); }
    void npn(int c2, int b2, int e, double sat, double beta, double early) { qs.push_back({ c2, b2, e, sat, beta, 2, early }); }
    void current(int from, int to, double* amps) { is.push_back({ from, to, amps }); }

    void put(int r2, int c2, double g) { if (row[size_t(r2)] < 0) return; if (row[size_t(c2)] < 0) b[size_t(row[size_t(r2)])] -= g * v[size_t(c2)]; else A[size_t(row[size_t(r2)] * n + row[size_t(c2)])] += g; }
    void in(int k, double amps) { if (row[size_t(k)] >= 0) b[size_t(row[size_t(k)])] += amps; }
    void between(int p, int q, double g) { put(p, p, g); put(p, q, -g); put(q, q, g); put(q, p, -g); }

    // one step of dt; dt = 0 finds where it rests
    bool step(double dt, bool blunt = false) {
        if (row.size() != v.size()) { row.assign(v.size(), -1); n = 0; for (size_t i = 0; i < v.size(); ++i) if (!fixed[i]) row[i] = n++; }
        const int most = dt > 0 ? 60 : 4000; int it = 0; bool done = false;
        for (; it < most && !done; ++it) {
            A.assign(size_t(n * n), 0); b.assign(size_t(n), 0);
            for (int k = 0; k < n; ++k) A[size_t(k * n + k)] += 1e-12;
            for (const R& x : rs) between(x.a, x.b, x.g);
            if (dt > 0) for (const C& x : cs) { const double g = (blunt ? 1 : 2) * x.c / dt, j = g * x.v + (blunt ? 0 : x.i); between(x.a, x.b, g); in(x.a, j); in(x.b, -j); }
            for (const I& x : is) { in(x.from, -*x.amps); in(x.to, *x.amps); }
            for (Q& q : qs) {
                auto hold = [&](double to, double& was) { const double most2 = .05; if (to > was + most2 && to > .4) to = was + most2; was = to; }; // (an exponential is climbed, not leapt)
                hold(v[size_t(q.b)] - v[size_t(q.e)], q.vbe); hold(v[size_t(q.b)] - v[size_t(q.c)], q.vbc);
                const double f = q.is * std::exp(q.vbe / VT), r2 = q.is * std::exp(std::min(q.vbc, .8) / VT), gf = f / VT, gr = r2 / VT, w = q.va > 0 ? std::max(.2, 1 - q.vbc / q.va) : 1, dw = q.va > 0 && w > .2 ? -1 / q.va : 0;
                const double ic = (f - r2) * w - (r2 - q.is) / q.br, ib = (f - q.is) / q.bf + (r2 - q.is) / q.br;
                const double cE = gf * w, cC = -gr * w + (f - r2) * dw - gr / q.br, bE = gf / q.bf, bC = gr / q.br;
                const double i0 = ic - cE * q.vbe - cC * q.vbc, j0 = ib - bE * q.vbe - bC * q.vbc;
                put(q.c, q.b, cE + cC); put(q.c, q.e, -cE); put(q.c, q.c, -cC); in(q.c, -i0);
                put(q.b, q.b, bE + bC); put(q.b, q.e, -bE); put(q.b, q.c, -bC); in(q.b, -j0);
                put(q.e, q.b, -(cE + cC + bE + bC)); put(q.e, q.e, cE + bE); put(q.e, q.c, cC + bC); in(q.e, i0 + j0);
            }
            if (!solve()) return false;
            done = true; for (size_t i = 0; i < v.size(); ++i) if (row[i] >= 0) { const double x = b[size_t(row[i])]; if (std::fabs(x - v[i]) > 1e-10) done = false; v[i] = dt > 0 ? x : v[i] + std::clamp(x - v[i], -.2, .2); }
        }
        worst = std::max(worst, it);
        for (C& x : cs) { const double now = v[size_t(x.a)] - v[size_t(x.b)]; if (dt > 0) { const double g = (blunt ? 1 : 2) * x.c / dt; x.i = g * (now - x.v) - (blunt ? 0 : x.i); } else x.i = 0; x.v = now; }
        return done;
    }
    bool solve() { // Gauss, choosing the largest
        for (int k = 0; k < n; ++k) {
            int p = k; for (int i = k + 1; i < n; ++i) if (std::fabs(A[size_t(i * n + k)]) > std::fabs(A[size_t(p * n + k)])) p = i;
            if (std::fabs(A[size_t(p * n + k)]) < 1e-30) return false;
            if (p != k) { for (int j = k; j < n; ++j) std::swap(A[size_t(p * n + j)], A[size_t(k * n + j)]); std::swap(b[size_t(p)], b[size_t(k)]); }
            for (int i = k + 1; i < n; ++i) { const double f = A[size_t(i * n + k)] / A[size_t(k * n + k)]; if (f == 0) continue; for (int j = k; j < n; ++j) A[size_t(i * n + j)] -= f * A[size_t(k * n + j)]; b[size_t(i)] -= f * b[size_t(k)]; }
        }
        for (int k = n - 1; k >= 0; --k) { for (int j = k + 1; j < n; ++j) b[size_t(k)] -= A[size_t(k * n + j)] * b[size_t(j)]; b[size_t(k)] /= A[size_t(k * n + k)]; }
        return true;
    }
};
} // namespace circuit
