// Shared resonating body for the four Neural9 sources. Complex rotations keep
// stored energy bounded even during a sweep. No allocation on the audio thread.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <array>
#include <cmath>

namespace s88::material {
// Patch wire order, percentages except the last three selectors.
enum Param { X, Y, Depth, Force, Hardness, Position, Duration, Stiffness, Density,
    Damping, Nonlinearity, Length, Width, Shape, Openness, Coupling, Feedback,
    Sympathy, Radiation, Excitation, Resonator, Output, Count };
// Continuous contact, mode-family and radiation weights, in UI menu order.
// Preserve existing indices. Pluck is an additional contact. The editor
// can pin a string setup independently of the four interpolated corners.
constexpr int Pluck=13, StringLock=14, PickupPoint=15, MixCount=16;
constexpr int ModelIndex=24;
struct Settings {
    bool physical=false, anchored=false;
    std::array<float,16> origin {};
    float delta(Param k) const { return (values[k]-origin[size_t(k-Force)])*.01f; }
    std::array<float,MixCount> mix {};
    bool on = false;
    std::array<float, Count> values {};
    float operator[](Param i) const { return values[i] * .01f; }
    int choice(Param i) const { return std::clamp(int(values[i]), 0, i==Resonator ? 4 : 3); }
};
struct State {
    float re[8] {}, im[8] {}, smooth = 0, prev = 0, low = 0, depth = -1;
    float reaction[4] {}, outputMix[4] {}, excitationMix[4] {};
    float pressure = 0, last = 0, contact = 1;
};
struct Body {
    float cs[8], sn[8], gain[4][8], loss[8];
    float force, edge, attack, decay, color, couple, feedback, nonlinear, radiation, wet, slew;
    float transfer;
    float excite[4],radiate[4];
    void prepare(const Settings& p, double hz, double sr) {
        // Relative frequencies for a string, open membrane, bar and bell.
        static constexpr float ratios[4][8] = {
            {1,2,3,4,5,6,7,8}, {1,1.594f,2.136f,2.296f,2.653f,2.918f,3.156f,3.5f},
            {1,2.756f,5.404f,8.933f,13.34f,18.64f,24.81f,31.87f},
            {.5f,1,1.2f,1.5f,2,2.51f,3.01f,4.18f}
        };
        constexpr double pi = 3.141592653589793;
        const int resonator = p.choice(Resonator);
        const bool pipe = resonator == 4;
        const auto& r = ratios[pipe ? 0 : resonator];
        const double root = hz * s88m::exp2(1.5*(.5-p[Length]) + .5*(.5-p[Density]));
        for(int j=0;j<4;++j){
            excite[j]=p.anchored ? p.mix[size_t(j)] : float(j==p.choice(Excitation));
            radiate[j]=p.anchored ? p.mix[size_t(9+j)] : float(j==p.choice(Output));
        }
        if (p.anchored) excite[0]+=p.mix[Pluck];
        else if (int(p.values[Excitation])==4) { excite[3]=0; excite[0]=1; }
        wet = p[Depth];
        slew = float(1-s88m::exp(-150/sr));
        force = .25f + 2*p[Force];
        edge = float(1-s88m::exp(-2*pi*(250+15000*p[Hardness]*p[Hardness])/sr));
        attack = float(1-s88m::exp(-1/(sr*(.001+.12*p[Duration]))));
        decay = float(s88m::exp(-1/(sr*(.005+.8*p[Duration]*p[Duration]))));
        color = float(1-s88m::exp(-2*pi*(150+8200*p[Openness]*p[Openness])/sr));
        couple = p[Coupling]*float(230/sr);
        feedback = .82f*p[Feedback];
        transfer = p[Coupling]*p[Sympathy];
        nonlinear = 8*p[Nonlinearity];
        radiation = .25f+1.8f*p[Radiation];
        for (int i=0; i<8; ++i) {
            // A stopped pipe favors odd modes. Opening the end brings
            // the spacing back toward the full harmonic series.
            double ratio = pipe ? 1+i*(2.-p[Openness]) : r[i]*(1+.002*p[Stiffness]*i*i) +
                (i%2 ? .3*(p[Width]-.5) : 0) + .16*i*(p[Shape]-.5);
            if(p.anchored){
                double eigen=0;
                for(int k=0;k<4;++k)eigen+=ratios[k][i]*p.mix[size_t(4+k)];
                ratio=eigen*(1+.002*p[Stiffness]*i*i)+p.mix[8]*(1+i*(2.-p[Openness]))+
                    (i%2 ? .3*(p[Width]-.5) : 0)+.16*i*(p[Shape]-.5);
            }
            const double f = root*ratio;
            const double phase = 2*pi*std::min(.46, f/sr);
            const double drag = (12 + 330*p[Damping]*p[Damping])*(1+.12*i*(1-p[Openness]));
            const double radius = s88m::exp(-drag/sr);
            cs[i] = float(radius*s88m::cos(phase));
            sn[i] = float(radius*s88m::sin(phase));
            loss[i] = float(1-radius);
            for (int k=0;k<4;++k) {
                const double point = .04+.44*p[Position]+k*.12*p[Sympathy];
                const double air=p.anchored ? p.mix[8] : double(pipe);
                const double mode = air*s88m::cos(.5*pi*ratio*point)
                                    +(1-air)*s88m::sin(pi*(i+1)*point);
                const double radiationGain = (1+.4*i*p[Hardness])/(1+.35*i);
                gain[k][i] = f < .45*sr ? float(mode*radiationGain) : 0.f;
            }
        }
    }
    void tick(State& s, const float* src, float& left, float& right) const {
        if (s.depth < 0) {
            s.depth = wet;
            for(int j=0;j<4;++j){s.outputMix[j]=radiate[j];s.excitationMix[j]=excite[j];}
        }
        // Keep the body ringing when a drag crosses a mode boundary.
        for (int j=0;j<4;++j) {
            s.outputMix[j] += slew*(radiate[j]-s.outputMix[j]);
            s.excitationMix[j] += slew*(excite[j]-s.excitationMix[j]);
        }
        s.depth += slew*(wet-s.depth);
        s.pressure += attack*(1-s.pressure);
        s.contact *= decay;
        const float drive = force*(s.excitationMix[0]*(.7f+.3f*s.contact) + s.excitationMix[1]*s.contact +
            s.excitationMix[2]*s.pressure + s.excitationMix[3]*(.5f+std::abs(s.last)));
        float sum = 0;
        for (float x : s.re) sum += x;
        float body = 0, reaction[4] {};
        for (int i=0;i<8;++i) {
            float in = 0;
            for (int k=0;k<4;++k) in += src[k]*gain[k][i];
            // Reciprocal scattering toward the mean is a contraction. The
            // recirculated portion is limited to a fraction of modal losses.
            const float x = s.re[i]+couple*(.125f*sum-s.re[i]);
            const float y = s.im[i];
            const float u = drive*in + feedback*s.last;
            s.re[i] = cs[i]*x-sn[i]*y + loss[i]*u/(1+nonlinear*std::abs(u));
            s.im[i] = sn[i]*x+cs[i]*y;
            body += s.re[i];
            // Read the same spatial mode shapes back at each contact.
            for (int k=0;k<4;++k) reaction[k] += s.re[i]*gain[k][i];

        }
        for (int k=0;k<4;++k) {
            const float x = reaction[k]*s.depth*transfer;
            s.reaction[k] = .12f*x/(1+std::abs(x));
        }
        s.last = .125f*body;
        s.smooth += edge*(body-s.smooth);
        s.low += color*(s.smooth-s.low);
        float out = s.outputMix[0]*(.65f*s.smooth+.35f*s.low) + s.outputMix[1]*s.low +
                    s.outputMix[2]*2*(s.smooth-s.low) + s.outputMix[3]*6*(s.smooth-s.prev);
        s.prev = s.smooth;
        out *= radiation*2.8f;
        out /= 1+std::abs(out);
        const float dry = 1-.86f*s.depth;
        left = dry*left+s.depth*out;
        right = dry*right+s.depth*out;
    }
};
}
