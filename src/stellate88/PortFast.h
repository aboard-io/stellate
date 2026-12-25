// THE DETACHED FAST PATH (docs/INSTRUMENT.md 9.1): a modal string that runs the join's exact trapezoidal step in
// doubles while an exciter is on its port, and, once the exciter has left (Exciter::detached), runs each mode as a
// complex phasor in floats, culling the modes that have fallen 100 dB under the loudest the note has been.
//
// The phasor is not an approximation of the attached step: the trapezoidal update of a free mode is a linear map of
// (x, v) whose eigenvalues are lambda and its conjugate, so x_n = Re(C lambda^n) exactly, with C set from (x, v) when the
// exciter leaves. |lambda|^2 = (2m + k dt^2 / 2 - r dt) / D < 1 for every mode with loss: a free mode only loses energy,
// and in floats lambda is rounded toward zero so that stays true. Going back (a new blow, a damper) recovers (x, v) from
// the phasor in doubles. The kernel steps every live mode a sample (four multiplies and two adds each, modes inner,
// eight partial sums), which the compiler vectorises.
#pragma once
#include "Maths.h"
#include "Port.h"

namespace s88 {
namespace port {

struct FastString : ModalString {
    // the phasor state: z (x = Re z), lambda, w the output's weight; act[] the live modes' indices
    alignas(16) float yr[MAXM + 8], yi[MAXM + 8], lr[MAXM + 8], li[MAXM + 8];
    float wz[MAXM + 8];
    int act[MAXM + 8];
    int nact = 0;
    bool phasor = false;
    double peak = 0;       // the loudest the phasors have been (sum |y|^2), for culling
    double cullDb = -100;  // a mode is dropped once its |y|^2 is this far under the peak
    int sinceCull = 0;
    double listen = 0;     // 0: out() the bridge's force; a fraction of the length: the displacement there (a pickup's)
    double lastOut = 0;
    int culled = 0;        // (how many modes the note has dropped, for the record)
    const char* name() const override { return "fstring"; }

    void tune(double hz, End e) override {
        leave();
        ModalString::tune(hz, e);
        if (listen > 0) {
            for (int i = 0; i < n; ++i) wout[i] = s88m::sin((i + 1) * PI * listen);
            outGain = 1;
        }
    }
    // the free map of mode i: x' = (1 - dt b) x + dt a v, v' = -2 b x + (2a - 1) v; its eigenvalue lambda
    void lambda(int i, double& re, double& im) const {
        const double T = 2 * a[i] - dt * b[i], D = 2 * a[i] - 1 + dt * b[i];
        re = T / 2;
        im = std::sqrt(std::max(1e-30, D - re * re));
    }
    // (x, v) -> phasors
    void enter() {
        if (phasor) return;
        phasor = true;
        nact = 0;
        peak = 0;
        for (int i = 0; i < n; ++i) {
            double lre, lim;
            lambda(i, lre, lim);
            const double x0 = x[i], x1 = (1 - dt * b[i]) * x0 + dt * a[i] * v[i];
            const double zr = x0, zi = (x0 * lre - x1) / lim;
            const double w = wout[i] * outGain;
            float fr = float(lre), fi = float(lim);
            // rounded toward zero: |lambda| in floats never above the double's
            const double mag = std::sqrt(lre * lre + lim * lim), fm = std::sqrt(double(fr) * fr + double(fi) * fi);
            if (fm > mag) { const double s = mag / fm * (1 - 1e-7); fr = float(fr * s); fi = float(fi * s); }
            yr[nact] = float(zr); yi[nact] = float(zi); lr[nact] = fr; li[nact] = fi; wz[nact] = float(w);
            act[nact] = i;
            peak += sq(w * zr) + sq(w * zi);
            ++nact;
        }
        for (int j = nact; j < nact + 8; ++j) { yr[j] = yi[j] = lr[j] = li[j] = 0; wz[j] = 0; act[j] = -1; }
        sinceCull = 0;
    }
    // phasors -> (x, v), in doubles
    void leave() {
        if (!phasor) return;
        phasor = false;
        for (int i = 0; i < n; ++i) x[i] = v[i] = 0;
        for (int j = 0; j < nact; ++j) {
            const int i = act[j];
            const double zr = yr[j], zi = yi[j];
            const double x0 = zr, x1 = zr * lr[j] - zi * li[j]; // Re(z lambda), with the float lambda the phasor ran
            const double vm = (x1 - x0) / dt;                   // v_mid of the step from x0 to x1
            x[i] = x0;
            v[i] = (vm + b[i] * x0) / a[i];
        }
    }
    void cull() {
        double tot = 0;
        for (int j = 0; j < nact; ++j) tot += sq(double(wz[j])) * (double(yr[j]) * yr[j] + double(yi[j]) * yi[j]);
        peak = std::max(peak, tot);
        const double thr = peak * s88m::pow(10.0, cullDb / 10);
        for (int j = 0; j < nact;) {
            if (sq(double(wz[j])) * (double(yr[j]) * yr[j] + double(yi[j]) * yi[j]) < thr) {
                --nact; ++culled;
                yr[j] = yr[nact]; yi[j] = yi[nact]; lr[j] = lr[nact]; li[j] = li[nact]; wz[j] = wz[nact]; act[j] = act[nact];
                yr[nact] = yi[nact] = lr[nact] = li[nact] = 0; wz[nact] = 0; act[nact] = -1;
            } else ++j;
        }
    }
    // the kernel: n samples of the free string into out (added), the modes inner
    void runFree(float* out, int ns) {
        enter();
        const int m8 = (nact + 7) & ~7;
        for (int s = 0; s < ns; ++s) {
            float acc[8] = { 0, 0, 0, 0, 0, 0, 0, 0 };
            for (int j = 0; j < m8; j += 8)
                for (int k = 0; k < 8; ++k) {
                    const float r = lr[j + k] * yr[j + k] - li[j + k] * yi[j + k];
                    const float i2 = lr[j + k] * yi[j + k] + li[j + k] * yr[j + k];
                    yr[j + k] = r; yi[j + k] = i2;
                    acc[k] += wz[j + k] * r;
                }
            const float o = ((acc[0] + acc[1]) + (acc[2] + acc[3])) + ((acc[4] + acc[5]) + (acc[6] + acc[7]));
            out[s] += o;
            lastOut = o;
            if (++sinceCull >= 64) { sinceCull = 0; cull(); }
        }
    }
    bool silent() const { return phasor && nact == 0; }

    // the attached path: back to (x, v) first if the phasors were running
    Drive drive() override { leave(); return ModalString::drive(); }
    void commit(double F) override { ModalString::commit(F); lastOut = ModalBank::out(); }
    double out() const override { return phasor ? lastOut : ModalBank::out(); }
    void freeRun() override { float o = 0; runFree(&o, 1); }
    double portDisp() override { leave(); return ModalBank::portDisp(); }
    void damp(bool on) override {
        if (on == damped) return;
        const bool was = phasor;
        leave();
        ModalBank::damp(on);
        if (was) enter();
    }
    // its energy: from the phasors in doubles while they run (only a test asks)
    double energy() const override {
        if (!phasor) return ModalBank::energy();
        double E = 0;
        for (int j = 0; j < nact; ++j) {
            const int i = act[j];
            const double zr = yr[j], zi = yi[j];
            const double x0 = zr, x1 = zr * lr[j] - zi * li[j];
            const double vm = (x1 - x0) / dt, vv = (vm + b[i] * x0) / a[i];
            E += 0.5 * (m[i] * vv * vv + kk[i] * x0 * x0);
        }
        return E;
    }
};

} // namespace port
} // namespace s88
