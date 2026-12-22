// The joints of Joint.h: the linear ones as one small matrix, the laws against what it leaves them.
#include "Joint.h"
#include "Maths.h"
#include <cmath>

namespace s88 {
namespace unit {

int Joints::place(End e) {
    for (int i = 0; i < nP; ++i) if (ps[i].u == e.u && ps[i].port == e.port) return i;
    if (nP >= maxPorts) return -1;
    int first = nP;
    for (int i = nP; i-- > 0;) if (ps[i].u == e.u) first = ps[i].first;
    ps[nP] = { e.u, e.port, 0, 0, first };
    return nP++;
}

int Joints::add(JointKind k, End a, End b) {
    if (nJ >= maxJoints || a.u == nullptr || b.u == nullptr || (a.u == b.u && a.port == b.port)) return -1;
    auto isLaw = [](End e) { return e.u->decl->port[size_t(e.port)].role == Role::Law; };
    if (isLaw(b)) std::swap(a, b); // (a law is always the first end)
    if (isLaw(b)) return -1;
    // a law has one line: a second joint on the same law port would ask it twice in a sample
    if (isLaw(a)) for (int i = 0; i < nL; ++i) if (ls[i].u == a.u && ls[i].port == a.port) return -1;
    // (the first of a unit's ports leaves room for all of them, so their effects on each other are looked up together)
    const int need = 1 + (isLaw(a) ? 0 : 1);
    if (nP + need > maxPorts) return -1;
    J& j = js[nJ];
    j = J {};
    j.kind = k; j.law = -1;
    j.b = place(b);
    if (isLaw(a)) {
        if (nL >= maxJoints) return -1;
        j.law = nL; j.a = -1;
        ls[nL++] = { a.u, a.port, nJ, j.b, 0, 0, 0 };
    } else {
        const int rows = k == JointKind::Turn ? 2 : 1;
        if (nU + rows > maxUnknown) return -1;
        j.a = place(a); j.row = nU; nU += rows;
    }
    dirty = true;
    return nJ++;
}

void Joints::rewire(Unit* was, Unit* now) {
    for (int i = 0; i < nP; ++i) if (ps[i].u == was) ps[i].u = now;
    for (int i = 0; i < nL; ++i) if (ls[i].u == was) ls[i].u = now;
    dirty = true;
}

void Joints::set(int k, const JointSetting& s) {
    if (k < 0 || k >= nJ) return;
    J& j = js[k];
    if (j.s.amount == s.amount && j.s.ratio == s.ratio && j.s.stiff == s.stiff && j.s.loss == s.loss && j.on == (s.amount > 1e-4f)) return;
    j.s = s; j.on = s.amount > 1e-4f;
    dirty = true;
}

void Joints::build() {
    dirty = false;
    for (int i = 0; i < nP; ++i) for (int k = 0; k < nP; ++k)
        Yp[i][k] = i == k ? std::max(0.0, ps[i].u->line[ps[i].port].Y) : ps[i].u == ps[k].u ? ps[i].u->cross[ps[i].port][ps[k].port] : 0;
    for (int i = 0; i < nU; ++i) { for (int p = 0; p < nP; ++p) { rhsF[i][p] = 0; eOf[p][i] = 0; } }
    double diag[maxUnknown] = {};
    for (int k = 0; k < nJ; ++k) {
        J& j = js[k];
        const double Yb = ps[j.b].u->nominalY(ps[j.b].port);
        const double Ya = j.law >= 0 ? ls[j.law].u->nominalY(ls[j.law].port) : ps[j.a].u->nominalY(ps[j.a].port);
        const double am = std::min(1.f, std::max(0.f, j.s.amount)), rs = std::max(1e-3f, j.s.ratio);
        j.r = std::sqrt(Ya / Yb) * rs;
        j.g = am * rs / std::sqrt(Ya * Yb);
        if (j.law >= 0) { j.r *= am; continue; }
        const double Zc = 1 / Ya; // (the first end's own, which is the second's through the matched ratio)
        if (j.kind == JointKind::Turn) {
            diag[j.row] = diag[j.row + 1] = 1;
            rhsF[j.row][j.b] = j.g; rhsF[j.row + 1][j.a] = -j.g;
            eOf[j.a][j.row] = 1; eOf[j.b][j.row + 1] = 1;
            continue;
        }
        if (j.kind == JointKind::Hold) { j.rk = 0; j.sL = 1 - am + 1e-6; j.tL = am * Zc; }
        else {
            const double w = 2 * 3.14159265358979323846 * 20 * s88m::pow(1000.0, double(std::min(1.f, std::max(0.f, j.s.stiff))));
            j.rk = am * std::sqrt(Zc * w); j.sL = 1;
            j.Z = .5 * dt * j.rk * j.rk + 2 * Zc * am * j.s.loss * j.s.loss;
            j.tL = j.Z;
        }
        diag[j.row] = j.sL;
        if (j.on) { rhsF[j.row][j.a] = j.tL; rhsF[j.row][j.b] = -j.tL * j.r; }
        else diag[j.row] = 1;
        eOf[j.a][j.row] = -1; eOf[j.b][j.row] = j.r;
    }
    // M = diag - R Y E, inverted by Gauss and Jordan with a pivot: at most maxUnknown rows, in practice one to four
    double M[maxUnknown][maxUnknown];
    for (int i = 0; i < nU; ++i) for (int k = 0; k < nU; ++k) {
        double s = i == k ? diag[i] : 0;
        for (int p = 0; p < nP; ++p) if (rhsF[i][p] != 0) for (int q = ps[p].first; q < nP; ++q) if (Yp[p][q] != 0) s -= rhsF[i][p] * Yp[p][q] * eOf[q][k];
        M[i][k] = s; inv[i][k] = i == k ? 1 : 0;
    }
    for (int c = 0; c < nU; ++c) {
        int at = c;
        for (int i = c + 1; i < nU; ++i) if (std::fabs(M[i][c]) > std::fabs(M[at][c])) at = i;
        if (!(std::fabs(M[at][c]) > 1e-300)) { for (int k = 0; k < nU; ++k) inv[c][k] = 0; continue; }
        if (at != c) for (int k = 0; k < nU; ++k) { std::swap(M[at][k], M[c][k]); std::swap(inv[at][k], inv[c][k]); }
        const double d = 1 / M[c][c];
        for (int k = 0; k < nU; ++k) { M[c][k] *= d; inv[c][k] *= d; }
        for (int i = 0; i < nU; ++i) if (i != c && M[i][c] != 0) {
            const double m = M[i][c];
            for (int k = 0; k < nU; ++k) { M[i][k] -= m * M[c][k]; inv[i][k] -= m * inv[c][k]; }
        }
    }
    for (int l = 0; l < nL; ++l) {
        double fr[maxUnknown];
        for (int i = 0; i < nU; ++i) { fr[i] = 0; for (int p = 0; p < nP; ++p) fr[i] += rhsF[i][p] * Yp[p][ls[l].line]; }
        for (int i = 0; i < nU; ++i) { lawRow[l][i] = 0; for (int k = 0; k < nU; ++k) lawRow[l][i] += inv[i][k] * fr[k]; }
        for (int m = 0; m < nL; ++m) {
            double y = Yp[ls[m].line][ls[l].line];
            for (int q = 0; q < nP; ++q) if (Yp[ls[m].line][q] != 0) for (int i = 0; i < nU; ++i) y += Yp[ls[m].line][q] * eOf[q][i] * lawRow[l][i];
            Yll[m][l] = y;
        }
    }
    for (int l = 0; l < nL; ++l) ls[l].Yc = std::max(0.0, Yll[l][l]);
}

void Joints::solve() {
    if (nJ == 0) return;
    if (dirty) build();
    double f0[maxPorts], lam[maxUnknown];
    for (int p = 0; p < nP; ++p) { f0[p] = ps[p].u->line[ps[p].port].f0; ps[p].e = 0; }
    if (nU > 0) {
        double b[maxUnknown];
        for (int i = 0; i < nU; ++i) b[i] = 0;
        for (int k = 0; k < nJ; ++k) {
            const J& j = js[k];
            if (j.law >= 0) continue;
            if (j.kind == JointKind::Turn) { b[j.row] = j.g * f0[j.b]; b[j.row + 1] = -j.g * f0[j.a]; }
            else if (j.on) b[j.row] = j.tL * (f0[j.a] - j.r * f0[j.b]) + j.rk * j.y;
        }
        for (int i = 0; i < nU; ++i) { double s = 0; for (int k = 0; k < nU; ++k) s += inv[i][k] * b[k]; lam[i] = s; }
    }
    auto flowAt = [&](int p) { // with every effort found so far
        double f = f0[p];
        for (int q = ps[p].first; q < nP; ++q) if (Yp[p][q] != 0) { double e = 0; for (int i = 0; i < nU; ++i) e += eOf[q][i] * lam[i]; f += Yp[p][q] * (e + ps[q].e); }
        return f;
    };
    // the laws, in turn
    if (nL > 0) {
        for (int l = 0; l < nL; ++l) ls[l].f = flowAt(ls[l].line); // (their lines with the linear joints closed and no law)
        for (int l = 0; l < nL; ++l) {
            L& w = ls[l]; J& j = js[w.joint];
            double seen = w.f;
            for (int m = 0; m < l; ++m) seen += (Yll[l][m] + Yll[m][l]) * ls[m].e;
            if (!j.on || w.Yc <= 0) { // (apart: the law plays into a plain resistance, and what it gives is lost there)
                const double Y = w.u->nominalY(w.port), e = w.u->law(w.port, { 0, Y });
                j.heat += e * e * Y * dt; w.e = 0; j.lam = 0;
                continue;
            }
            if (j.kind == JointKind::Turn) {
                const double y = 1 / (w.Yc * j.g * j.g), f = -seen / (w.Yc * j.g), e = w.u->law(w.port, { f, y });
                w.e = j.g * (f + y * e);
            } else w.e = j.r * w.u->law(w.port, { j.r * seen, j.r * j.r * w.Yc });
            j.lam = w.e;
            j.work += w.e * (seen + w.Yc * w.e) * dt;
        }
        for (int l = 0; l < nL; ++l) {
            if (ls[l].e == 0) continue;
            ps[ls[l].line].e += ls[l].e;
            for (int i = 0; i < nU; ++i) lam[i] += lawRow[l][i] * ls[l].e;
        }
    }
    if (nU > 0) {
        double fl[maxPorts];
        for (int p = 0; p < nP; ++p) fl[p] = flowAt(p);
        for (int k = 0; k < nJ; ++k) {
            J& j = js[k];
            if (j.law >= 0) continue;
            j.lam = lam[j.row];
            if (j.kind == JointKind::Turn) { j.lam2 = lam[j.row + 1]; j.work += j.lam2 * fl[j.b] * dt; continue; }
            const double d = fl[j.a] - j.r * fl[j.b];
            j.work += j.r * j.lam * fl[j.b] * dt;
            const double y0 = j.y;
            if (j.on) j.y += dt * j.rk * d;
            if (j.kind == JointKind::Hold || !j.on) j.y = 0;
            j.heat += j.lam * d * dt - .5 * (j.y * j.y - y0 * y0);
        }
        for (int p = 0; p < nP; ++p) for (int i = 0; i < nU; ++i) ps[p].e += eOf[p][i] * lam[i];
    }
    for (int p = 0; p < nP; ++p) ps[p].u->effort[ps[p].port] = std::isfinite(ps[p].e) ? ps[p].e : 0;
}

} // namespace unit
} // namespace s88
