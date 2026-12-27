// A tensioned steel sheet. Native because SPL cannot hold the bending modes
// and independently sample the same moving surface at two pickup locations.
#pragma once
#include "World.h"

namespace s88::tabletop {
class Plate : public Thing {
    using D = dials::plate;
    static constexpr float PI = 3.14159265f;
    // Sparse high partials keep the cost bounded. Coordinates run from the
    // left and lower edges. The sheet is 1.50 x .90 m, 1 mm thick.
    static constexpr int NX = 16, NY = 10;
    static constexpr int X[NX] = {1,2,3,4,5,6,7,8,10,13,17,21,26,32,39,47};
    static constexpr int Y[NY] = {1,2,3,4,5,7,10,14,19,25};
    struct Mode {
        float c, s, loss, airA, airB;
        float x = 0, v = 0, drive = 0, left = 0, right = 0;
    } modes[NX*NY] {};
    float sr = 48000, driver = -1, left = -1, right = -1, damp = -1, peak = 0;
    bool live = false;
    static float shape(int i, float u, float v) {
        return s88m::sin(PI*X[i%NX]*u) * s88m::sin(PI*Y[i/NX]*v);
    }
    void hit(float u, float v, float amount) {
        for (int i=0; i<NX*NY; ++i)
            modes[i].v += std::clamp(amount, 0.f, 1.f)*shape(i,u,v);
        live = true;
    }
public:
    void provision(double rate) override {
        sr = float(rate);
        // Simply supported modes, omega² = (tension k² + rigidity k⁴) / areal mass.
        constexpr float rigidity = 200e9f*1e-9f/(12*(1-.3f*.3f)), mass = 7.85f;
        for (int i=0; i<NX*NY; ++i) {
            auto& m = modes[i];
            const float a = PI*X[i%NX]/1.50f, b = PI*Y[i/NX]/.90f, k = a*a+b*b;
            const float omega = std::sqrt((18000 + rigidity*k)*k/mass);
            m.c = s88m::cos(omega/sr); m.s = s88m::sin(omega/sr);
            m.loss = float(std::exp(-(1.15f + omega*.00022f)/sr));
            m.airA = shape(i,.23f,.54f);
            m.airB = shape(i,.74f,.38f);
        }
    }
    void reset() override {
        for (auto& m : modes) m.x = m.v = 0;
        live = false; peak = 0; driver = left = right = damp = -1;
    }
    void key(World&, int note, float amount) override {
        hit(std::clamp((note-32)/56.f,.04f,.96f),.46f,amount);
    }
    void knocked(World&, float how) override { hit(.06f,.92f,how*.09f); }
    bool struck(World& w, const Blow& q) override {
        const Vec p = w.me().local(q.met.at);
        if (std::fabs(p.y)>75 || p.z<14 || p.z>104) return false;
        hit(.5f+p.y/150,(p.z-14)/90,std::sqrt(q.joules()));
        return true;
    }
    bool quiet() const override { return !live; }
    int tell(float* t) const override { t[0]=peak; return 1; }
    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float d=w.dial(D::DRIVER)*.01f, l=w.dial(D::LEFT)*.01f, r=w.dial(D::RIGHT)*.01f;
        const float drive=w.dial(D::DRIVE)*.001f, ears=w.dial(D::HEARS)*.00015f;
        const float felt=w.dial(D::DAMP)*.01f;
        const float loss=1-65*felt*felt/sr;
        if (damp<0) damp=loss;
        std::array<float,STEP> a {}, b {};
        if (ears>0) {
            a=w.heard(w.me().place({0,-40.5f,62.6f}),.5f);
            b=w.heard(w.me().place({0,36,48.2f}),.5f);
        }
        float energy=0;
        if (!live) {
            for (int j=0;j<n;++j) if (a[j] || b[j] || in.l[0][j] || in.r[0][j]) live=true;
            if (!live) return;
        }
        float decay[STEP];
        for (int j=0;j<n;++j) decay[j]=damp+=(loss-damp)*.01f;
        // Integrate each independent oscillator through this step. The two
        // electrical channels sample its velocity at different nodal weights.
        for (int i=0;i<NX*NY;++i) {
            Mode& m=modes[i];
            if (driver!=d) m.drive=shape(i,d,.49f);
            if (left!=l) m.left=shape(i,l,.71f);
            if (right!=r) m.right=shape(i,r,.28f);
            float x=m.x, v=m.v;
            for (int j=0;j<n;++j) {
                v += drive*m.drive*(in.l[0][j]+in.r[0][j]) + ears*(a[j]*m.airA+b[j]*m.airB);
                const float g=m.loss*decay[j], next=g*(m.c*x + m.s*v);
                v=g*(m.c*v - m.s*x); x=next;
                out.l[0][j]+=v*m.left; out.r[0][j]+=v*m.right;
            }
            m.x=x; m.v=v; energy+=x*x+v*v;
        }
        driver=d; left=l; right=r;
        for (int j=0;j<n;++j) {
            for (float* channel : {out.l[0],out.r[0]}) {
                const float u=channel[j]*.035f;
                channel[j]=u/std::sqrt(1+u*u);
            }
        }
        peak=std::min(1.f,std::sqrt(energy)*.16f);
        if (energy<1e-12f || !std::isfinite(energy)) reset();
    }
};
} // namespace s88::tabletop
