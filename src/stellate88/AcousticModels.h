// AcousticModels.h: Zero-alloc C++ physical & modal acoustic instruments for Stellate 88 Neural9 (physId 31..54).
// Covers:
//   31..38: Fitted Acoustic Membrane Drums (Jazz Kick, Room Kick, Jazz Snare, Room Snare, Brush Snare, Jazz Tom, Floor Tom, Side Stick)
//   39..42: Fitted B20 Bronze Cymbals & Hats (Jazz Closed Hat, Jazz Open Hat, Jazz Ride, Acoustic Crash)
//   43..45: Fitted Electric Pianos (Tine EP, Reed EP, Clav)
//   46..48: Fitted Organs (Cathedral Church Pipe Organ, Tonewheel Organ, Baroque Positive Organ)
//   49..51: Fitted Bowed Strings (Solo Violin, Solo Cello, Chamber Strings)
//   52..54: Fitted Concert Flute & Mallets (Concert Flute, Concert Marimba, Motor Vibraphone)
//
// Every voice struct fits strictly inside PhysSlot::st (2048 bytes) and runs live with zero heap allocations.
#pragma once
#include "Maths.h"
#include "AcousticFitTables.h"
#include "SynthParts.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace acoustic {

constexpr double TAU_2PI = 6.28318530717958647692;

// Live mutable table initialized from generated DEFAULT_ACOUSTIC_FITS (for real-time fitting via setModelFit).
inline ModelFitRow* mutableFits() {
    static ModelFitRow rows[24] = {
        DEFAULT_ACOUSTIC_FITS[0],  DEFAULT_ACOUSTIC_FITS[1],  DEFAULT_ACOUSTIC_FITS[2],  DEFAULT_ACOUSTIC_FITS[3],
        DEFAULT_ACOUSTIC_FITS[4],  DEFAULT_ACOUSTIC_FITS[5],  DEFAULT_ACOUSTIC_FITS[6],  DEFAULT_ACOUSTIC_FITS[7],
        DEFAULT_ACOUSTIC_FITS[8],  DEFAULT_ACOUSTIC_FITS[9],  DEFAULT_ACOUSTIC_FITS[10], DEFAULT_ACOUSTIC_FITS[11],
        DEFAULT_ACOUSTIC_FITS[12], DEFAULT_ACOUSTIC_FITS[13], DEFAULT_ACOUSTIC_FITS[14], DEFAULT_ACOUSTIC_FITS[15],
        DEFAULT_ACOUSTIC_FITS[16], DEFAULT_ACOUSTIC_FITS[17], DEFAULT_ACOUSTIC_FITS[18], DEFAULT_ACOUSTIC_FITS[19],
        DEFAULT_ACOUSTIC_FITS[20], DEFAULT_ACOUSTIC_FITS[21], DEFAULT_ACOUSTIC_FITS[22], DEFAULT_ACOUSTIC_FITS[23],
    };
    return rows;
}
inline const ModelFitRow& fitOf(int physId) {
    return mutableFits()[std::clamp(physId - 31, 0, 23)];
}
inline void setFit(int physId, const float* vals, int n) {
    if (physId < 31 || physId > 54 || !vals) return;
    ModelFitRow& r = mutableFits()[physId - 31];
    const int k = std::clamp(n, 0, FIT_DIM);
    for (int i = 0; i < k; ++i) {
        if (std::isfinite(vals[i])) r.p[i] = vals[i];
    }
}
inline void resetFits() {
    ModelFitRow* rows = mutableFits();
    for (int i = 0; i < 24; ++i) rows[i] = DEFAULT_ACOUSTIC_FITS[i];
}

// Fast deterministic PRNG (xorshift32) -> [-1, 1]
inline float nextNoise(uint32_t& s) {
    s ^= s << 13;
    s ^= s >> 17;
    s ^= s << 5;
    return float(int32_t(s)) * (1.f / 2147483648.f);
}

// Simple 1-pole / 2-pole SVF for shell body, snare wire bed, room tone, and swell box
struct MiniSvf {
    float ic1 = 0.f, ic2 = 0.f;
    float a1 = 0.f, a2 = 0.f, a3 = 0.f, k = 1.f;
    void set(double hz, double q, double sr) {
        const double fc = std::clamp(hz, 20.0, sr * 0.43);
        const double g = s88m::tan(3.14159265358979323846 * fc / sr);
        k = float(1.0 / std::max(0.25, q));
        a1 = float(1.0 / (1.0 + g * (g + double(k))));
        a2 = float(g) * a1;
        a3 = float(g) * a2;
    }
    inline void step(float x, float& lp, float& bp, float& hp) {
        const float v3 = x - ic2;
        const float v1 = a1 * ic1 + a2 * v3;
        const float v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2.f * v1 - ic1;
        ic2 = 2.f * v2 - ic2;
        lp = v2;
        bp = v1;
        hp = x - k * v1 - v2;
    }
};

// ---------------------------------------------------------------- 1. Fitted Acoustic Drums & B20 Cymbals (physId 31..42)
struct AcousticDrumVoice {
    int id = 31;
    double sr = 48000, dt = 1.0 / 48000.0, age = 0, tuneRatio = 1.0;
    float vel = 0.8f, strikePos = 0.35f, snareAmt = 0.5f, openAmt = 0.5f, stickHard = 0.5f, bright = 0.5f, roomAmt = 0.3f;
    double ph[12] = {};
    float mAmp[12] = {};
    float mDecay[12] = {};
    float mRatio[12] = {};
    MiniSvf shellF, wireF, brightF;
    // Overlapping groups of short-lived plate resonances. Their shared
    // energy can decay slowly without leaving one sinusoid ringing.
    MiniSvf bands[12];
    float tipEnv=0, tipDecay=0, rise=0, riseDecay=0, scatter=0;
    double bandTune=0;
    float bandOpen=-1;
    void tuneWash(const ModelFitRow& f) {
        const bool crash=id==42;
        const float spread=std::clamp(f.p[1],.85f,1.35f);
        const float tau=std::max(.012f,f.p[2]*.001f)*
            (id==39 ? .29f+.48f*openAmt : crash ? .32f+.49f*openAmt : .24f+.55f*openAmt);
        for(int i=0;i<12;++i){
            const float u=float(i)/11;
            if(bandTune!=tuneRatio){
                const double center=f.p[0]*(crash?4.6:5.2)*s88m::pow(tuneRatio,.48)
                    *s88m::pow(crash?10.5:6.1,double(u*spread))*mRatio[i];
                bands[i].set(center,3.0+2.1*u,sr);
            }
            // High bands fade earlier. Keep a floor under the hiss until
            // the remaining bands have also fallen below audibility.
            mDecay[i]=s88m::exp(-float(dt)*(1+.84f*u*u)/tau);
        }
        bandTune=tuneRatio;
        bandOpen=openAmt;
    }
    float wash(const ModelFitRow& f) {
        const bool crash=id==42;
        const float shimmer=std::clamp(f.p[3]*(.5f+.85f*vel),0.f,1.5f);
        const float shared=nextNoise(rng);
        scatter+=.035f*(shared-scatter);
        float plate=0;
        for(int i=0;i<12;++i){
            const float u=float(i)/11;
            const float weight=.62f+u*(.22f+.62f*strikePos)+(1-u)*f.p[4]*.55f;
            const float drive=.32f*shared+.86f*nextNoise(rng);
            float lp,bp,hp;
            bands[i].step(drive,lp,bp,hp);
            plate+=bp*mAmp[i]*weight;
            mAmp[i]*=mDecay[i];
        }
        const float bloom=1-(crash?.68f:.18f)*rise;
        const float air=shared*mAmp[4]*(.24f+.24f*shimmer);
        const float stick=nextNoise(rng)*tipEnv*(.25f+.85f*stickHard)*f.p[6]*vel;
        const float metal=plate*(.43f+.15f*shimmer)*(1+shimmer*scatter);
        tipEnv*=tipDecay;
        rise*=riseDecay;
        float lp,bp,hp;
        brightF.step(bloom*(metal+air)+stick,lp,bp,hp);
        if(mAmp[0]<1e-4f && tipEnv<1e-5f)done=true;
        // Match the kit balance after replacing the sparse plate partials.
        const float level=crash ? .36f : id==39 ? .42f : .49f;
        return level*(hp*(.78f+.28f*bright)+bp*(crash ? .65f : .36f))*(.44f+.2f*roomAmt);
    }
    uint32_t rng = 0x9E3779B9u;
    float tailEnv = 0.f;
    bool isCymbal = false;
    bool isBrush = false;
    bool done = false;

    void configureParams(const port::PhysParams& pp) {
        sr = pp.sr > 1000.0 ? pp.sr : 48000.0;
        dt = 1.0 / sr;
        tuneRatio = std::clamp(pp.hz / 261.6255653, 0.35, 3.0);
        strikePos = std::clamp(pp.p1, 0.f, 1.f);
        snareAmt = std::clamp(pp.p2, 0.f, 1.f);
        openAmt = std::clamp(pp.p3, 0.f, 1.f);
        stickHard = std::clamp(pp.p4, 0.f, 1.f);
        bright = std::clamp(pp.p5, 0.f, 1.f);
        roomAmt = std::clamp(pp.p6, 0.f, 1.f);
        const ModelFitRow& f = fitOf(id);
        if (isCymbal) {
            if(id!=41 && bandTune>0 && (bandTune!=tuneRatio || bandOpen!=openAmt))tuneWash(f);
            brightF.set(double(f.p[5]) * (0.55 + 0.9 * bright), 0.72, sr);
        } else {
            shellF.set(double(f.p[5]) * tuneRatio, id == 38 ? 3.8 : 2.1, sr);
            wireF.set(double(f.p[7]) * (0.45 + 0.95 * bright), 0.85, sr);
        }
    }

    void start(const port::PhysParams& pp) {
        std::memset(this, 0, sizeof(*this));
        id = pp.id;
        vel = std::clamp(pp.vel, 0.05f, 1.f);
        isCymbal = (id >= 39 && id <= 42);
        isBrush = (id == 35);
        rng = uint32_t(id * 7919 + int(pp.hz) * 131 + int(vel * 997.f)) | 1u;
        configureParams(pp);
        const ModelFitRow& f = fitOf(id);
        age = 0.0;
        done = false;
        tailEnv = 1.f;

        if (isCymbal) {
            if(id!=41){
                for(int i=0;i<12;++i){
                    mRatio[i]=1+.043f*nextNoise(rng);
                    mAmp[i]=vel*(1+.28f*(vel-.5f)*float(i)/11);
                }
                tipEnv=rise=1;
                tipDecay=s88m::exp(-float(dt)/.0028f);
                riseDecay=s88m::exp(-float(dt)/(id==42?.019f:.002f));
                tuneWash(f);
                return;
            }
            // The ride keeps its distinct tuned tip ping.
            static constexpr float CYM_RATIOS[12] = {
                1.000f, 1.483f, 2.091f, 2.714f, 3.382f, 4.117f,
                4.926f, 5.839f, 6.912f, 8.145f, 9.573f, 11.24f
            };
            const float spread = std::clamp(f.p[1], 0.85f, 1.35f);
            const float bellMix = std::clamp(f.p[4] * (0.35f + 1.35f * strikePos), 0.05f, 1.f);
            const float baseTau = std::max(0.015f, f.p[2] * 0.001f) * (0.35f + 1.3f * openAmt);
            for (int m = 0; m < 12; ++m) {
                ph[m] = double((nextNoise(rng) * 0.5f + 0.5f));
                mRatio[m] = s88m::pow(CYM_RATIOS[m], spread) * (1.f + 0.012f * nextNoise(rng));
                const float posW = (m < 4) ? (0.45f + 0.75f * bellMix) : (0.95f - 0.35f * bellMix);
                const float velW = s88m::pow(vel, 0.75f + 0.06f * float(m));
                mAmp[m] = posW * velW * (1.f / (1.f + 0.14f * float(m)));
                const float tauM = baseTau / (1.f + 0.18f * float(m));
                mDecay[m] = s88m::exp(-float(dt) / std::max(0.006f, tauM));
            }
        } else {
            // 6 coupled circular membrane Bessel eigenmodes: (0,1), (1,1), (2,1), (0,2), (3,1), (1,2)
            static constexpr float MEM_RATIOS[6] = { 1.000f, 1.593f, 2.136f, 2.295f, 2.653f, 2.917f };
            const float baseTau = std::max(0.012f, f.p[3] * 0.001f) * (0.40f + 1.25f * openAmt);
            // Center strikes favor axisymmetric (0,1) and (0,2); edge strikes excite higher nodal modes
            const float edge = strikePos;
            const float weights[6] = {
                1.00f - 0.42f * edge,
                0.28f + 0.78f * edge,
                0.18f + 0.62f * edge,
                0.55f - 0.25f * edge,
                0.14f + 0.52f * edge,
                0.22f + 0.42f * edge
            };
            for (int m = 0; m < 6; ++m) {
                ph[m] = 0.0;
                mRatio[m] = MEM_RATIOS[m];
                mAmp[m] = weights[m] * s88m::pow(vel, 0.85f + 0.07f * float(m));
                const float tauM = baseTau / (1.f + 0.42f * float(m) * (isBrush ? 1.4f : 1.f));
                mDecay[m] = s88m::exp(-float(dt) / std::max(0.004f, tauM));
            }
        }
    }

    void block(const port::PhysParams& pp, int /*n*/) {
        configureParams(pp);
    }

    float tick() {
        if (done) return 0.f;
        const ModelFitRow& f = fitOf(id);
        age += dt;
        float out = 0.f;
        float energy = 0.f;

        if (isCymbal) {
            if(id!=41)return wash(f);
            float sum = 0.f;
            for (int m = 0; m < 12; ++m) {
                const double freq = double(f.p[0]) * tuneRatio * double(mRatio[m]);
                if (freq > sr * 0.44) { mAmp[m] *= 0.5f; continue; }
                ph[m] += freq * dt;
                if (ph[m] >= 1.0) ph[m] -= 1.0;
                sum += s88m::sin(float(TAU_2PI * ph[m])) * mAmp[m];
                mAmp[m] *= mDecay[m];
                energy += mAmp[m];
            }
            // Nonlinear B20 shimmer bloom + stick tip transient
            const float shim = std::clamp(f.p[3] * (0.4f + 0.9f * vel), 0.f, 1.5f);
            const float bronze = sum + 0.35f * shim * s88m::tanh(sum * 1.9f);
            const float washN = nextNoise(rng) * s88m::exp(-float(age) / std::max(0.015f, f.p[2] * 0.00055f * (0.35f + 1.3f * openAmt))) * (0.22f + 0.38f * shim) * vel;
            const float click = nextNoise(rng) * s88m::exp(-float(age) / 0.0028f) * (0.25f + 0.85f * stickHard) * f.p[6] * vel;
            float lp, bp, hp;
            brightF.step(bronze * 0.42f + washN + click, lp, bp, hp);
            out = hp * (0.85f + 0.25f * bright) + bp * (0.42f * (0.6f + 0.8f * strikePos));
            out *= (0.44f + 0.20f * roomAmt);
            if (energy < 1e-4f && age > 0.08) done = true;
        } else {
            const float bend = f.p[1] * (0.5f + 0.8f * vel) * s88m::exp(-float(age) / std::max(0.003f, f.p[2] * 0.001f));
            const double f0 = double(f.p[0]) * tuneRatio * (1.0 + double(bend));
            float mem = 0.f;
            for (int m = 0; m < 6; ++m) {
                const double fm = f0 * double(mRatio[m]);
                if (fm > sr * 0.44) continue;
                ph[m] += fm * dt;
                if (ph[m] >= 1.0) ph[m] -= 1.0;
                mem += s88m::sin(float(TAU_2PI * ph[m])) * mAmp[m];
                mAmp[m] *= mDecay[m];
                energy += mAmp[m];
            }
            // Coupled shell cavity resonance
            float slp, sbp, shp;
            shellF.step(mem, slp, sbp, shp);
            const float body = mem * 0.68f + (slp * 0.45f + sbp * 0.38f);
            // Stick / beater click
            const float click = nextNoise(rng) * s88m::exp(-float(age) / (id == 38 ? 0.0018f : 0.0032f)) * f.p[6] * (0.3f + 0.9f * stickHard) * vel;
            // Nonlinear coupled snare wire bed / brush swish
            float wire = 0.f;
            if (f.p[4] > 0.01f) {
                const float wTau = isBrush ? (0.14f + 0.22f * openAmt) : (0.045f + 0.11f * openAmt);
                const float wEnv = s88m::exp(-float(age) / wTau);
                const float wExc = nextNoise(rng) * wEnv * (isBrush ? 1.1f : (0.55f + 0.75f * std::fabs(mem)));
                float wlp, wbp, whp;
                wireF.step(wExc, wlp, wbp, whp);
                wire = (wbp * 0.65f + whp * 0.55f) * f.p[4] * (0.25f + 1.25f * snareAmt) * vel;
                energy += wEnv * f.p[4] * 0.25f;
            }
            out = (body + click * 0.55f + wire * 0.78f) * (0.55f + 0.18f * roomAmt);
            out = s88m::tanh(out * 1.15f) * 0.85f;
            if (energy < 1e-4f && age > 0.06) done = true;
        }
        return std::isfinite(out) ? out : 0.f;
    }
};
static_assert(sizeof(AcousticDrumVoice) <= 2048, "AcousticDrumVoice fits in PhysSlot::st");

// ---------------------------------------------------------------- 2. Fitted Electric Pianos (physId 43..45: tine, reed, clav)
struct AcousticEpVoice {
    int id = 43;
    double sr = 48000, dt = 1.0 / 48000.0, hz = 261.63, age = 0, tremPh = 0;
    float vel = 0.8f, p1 = 0.5f, p2 = 0.5f, p3 = 0.5f, p4 = 0.5f, p5 = 0.5f, p6 = 0.5f;
    double ph[5] = {};
    float env[5] = {};
    bool held = true, done = false;
    MiniSvf toneF;
    uint32_t rng = 0x51A7C31Fu;

    void configureParams(const port::PhysParams& pp) {
        sr = pp.sr > 1000.0 ? pp.sr : 48000.0;
        dt = 1.0 / sr;
        hz = std::clamp(pp.hz, 27.5, 4200.0);
        held = pp.held;
        p1 = std::clamp(pp.p1, 0.f, 1.f);
        p2 = std::clamp(pp.p2, 0.f, 1.f);
        p3 = std::clamp(pp.p3, 0.f, 1.f);
        p4 = std::clamp(pp.p4, 0.f, 1.f);
        p5 = std::clamp(pp.p5, 0.f, 1.f);
        p6 = std::clamp(pp.p6, 0.f, 1.f);
        const ModelFitRow& f = fitOf(id);
        toneF.set(double(f.p[7]) * (0.35 + 1.25 * p5), 0.72, sr);
    }

    void start(const port::PhysParams& pp) {
        std::memset(this, 0, sizeof(*this));
        id = pp.id;
        vel = std::clamp(pp.vel, 0.05f, 1.f);
        rng = uint32_t(id * 3571 + int(pp.hz) * 97) | 1u;
        configureParams(pp);
        age = 0.0;
        done = false;
        for (int i = 0; i < 5; ++i) { ph[i] = 0.0; env[i] = 1.f; }
    }
    void block(const port::PhysParams& pp, int /*n*/) { configureParams(pp); }

    float tick() {
        if (done) return 0.f;
        const ModelFitRow& f = fitOf(id);
        age += dt;
        const float relMul = held ? 1.f : s88m::exp(-float(dt) / 0.055f);
        float out = 0.f;
        const float decScale = 0.4f + 1.4f * p3;
        const float tineTau = std::max(0.02f, f.p[2] * 0.001f) * decScale;
        const float bodyTau = std::max(0.18f, f.p[5] * 0.001f) * decScale;

        const float f0 = float(hz);
        const float rTine = f.p[0];
        const float ratios[5] = {
            1.0f,
            (id == 45) ? (2.0f + 0.01f * p1) : (2.0f + 0.002f),
            rTine,
            (id == 45) ? (4.0f + 0.03f * p1) : (rTine * 2.79f),
            3.0f
        };
        const float taus[5] = { bodyTau, bodyTau * 0.65f, tineTau, tineTau * 0.25f, bodyTau * 0.45f };
        for (int i = 0; i < 5; ++i) {
            const double fi = double(f0 * ratios[i]);
            if (fi >= sr * 0.44) { env[i] = 0.f; continue; }
            ph[i] += fi * dt;
            if (ph[i] >= 1.0) ph[i] -= 1.0;
            env[i] *= s88m::exp(-float(dt) / std::max(0.01f, taus[i])) * relMul;
        }
        const float bellW = f.p[1] * (0.4f + 1.1f * p1) * s88m::pow(vel, 0.7f);
        const float hammerClick = nextNoise(rng) * s88m::exp(-float(age) / 0.0045f) * f.p[4] * (0.25f + 0.9f * p4) * vel;
        float sig = s88m::sin(float(TAU_2PI * ph[0])) * env[0] * 0.78f
                  + s88m::sin(float(TAU_2PI * ph[1])) * env[1] * (id == 45 ? 0.52f : 0.22f)
                  + s88m::sin(float(TAU_2PI * ph[2])) * env[2] * bellW
                  + s88m::sin(float(TAU_2PI * ph[3])) * env[3] * (bellW * 0.28f * vel)
                  + s88m::sin(float(TAU_2PI * ph[4])) * env[4] * (id == 44 ? 0.34f : 0.12f)
                  + hammerClick * 0.22f;
        if (id == 45) {
            // Clav pickup comb notch based on strike/pickup position p1
            sig *= 0.85f + 0.25f * s88m::sin(float(TAU_2PI * ph[0] * (1.0 + 3.0 * p1)));
        }
        // Asymmetric magnetic / electrostatic pickup bark nonlinearity
        const float drv = f.p[3] * (0.35f + 1.35f * p2) * (0.55f + 0.95f * vel);
        const float driven = (s88m::tanh((sig + 0.09f * drv * sig * sig) * (1.f + drv * 0.65f))) / s88m::tanh(1.f + drv * 0.65f);
        // Classic suitcase tremolo / vibrato
        tremPh += (id == 44 ? 5.6 : 4.2) * dt;
        if (tremPh >= 1.0) tremPh -= 1.0;
        const float trem = 1.f - f.p[6] * p6 * 0.55f * (0.5f + 0.5f * s88m::sin(float(TAU_2PI * tremPh)));
        float lp, bp, hp;
        toneF.step(driven * trem, lp, bp, hp);
        out = lp * 0.78f + driven * trem * 0.22f;
        if (env[0] < 1e-4f && !held && age > 0.08) done = true;
        return std::isfinite(out) ? out * 0.72f : 0.f;
    }
};
static_assert(sizeof(AcousticEpVoice) <= 2048, "AcousticEpVoice fits in PhysSlot::st");

// ---------------------------------------------------------------- 3. Fitted Organs (physId 46..48: Cathedral Pipe, Tonewheel, Baroque Combo)
struct AcousticOrganVoice {
    int id = 46;
    double sr = 48000, dt = 1.0 / 48000.0, hz = 261.63, age = 0, rotorPhase = 0;
    float vel = 0.8f, p1 = 0.5f, p2 = 0.5f, p3 = 0.5f, p4 = 0.5f, p5 = 0.7f, p6 = 0.4f;
    double ph[12] = {};
    float gate = 0.f, relEnv = 1.f;
    bool held = true, done = false;
    MiniSvf swellF, chiffF;
    float contact;
    uint32_t rng = 0x31415927u;

    void configureParams(const port::PhysParams& pp) {
        sr = pp.sr > 1000.0 ? pp.sr : 48000.0;
        dt = 1.0 / sr;
        hz = std::clamp(pp.hz, 32.7, 4186.0);
        held = pp.held;
        p1 = std::clamp(pp.p1, 0.f, 1.f);
        p2 = std::clamp(pp.p2, 0.f, 1.f);
        p3 = std::clamp(pp.p3, 0.f, 1.f);
        p4 = std::clamp(pp.p4, 0.f, 1.f);
        p5 = std::clamp(pp.p5, 0.f, 1.f);
        p6 = std::clamp(pp.p6, 0.f, 1.f);
        const ModelFitRow& f = fitOf(id);
        swellF.set(350.0 + double(f.p[5]) * s88m::pow(double(p5), 1.35) * 1.65, 0.68, sr);
        chiffF.set(std::clamp(hz * 2.5, 450.0, 6200.0), 1.4, sr);
    }

    void start(const port::PhysParams& pp) {
        std::memset(this, 0, sizeof(*this));
        id = pp.id;
        vel = std::clamp(pp.vel, 0.05f, 1.f);
        rng = pp.seed ? pp.seed : uint32_t(id * 6133 + int(pp.hz) * 53) | 1u;
        if (pp.variation > 0) {
            contact = pp.variation;
            // The tonewheels and rotary speaker are already turning at key down.
            for (double& p : ph) p = .5 + .5 * nextNoise(rng);
            rotorPhase = .5 + .5 * nextNoise(rng);
        }
        configureParams(pp);
        age = 0.0; gate = 0.f; relEnv = 1.f; done = false;
    }
    void block(const port::PhysParams& pp, int /*n*/) { configureParams(pp); }

    float tick() {
        if (done) return 0.f;
        const ModelFitRow& f = fitOf(id);
        age += dt;
        // Pipe speech attack (cathedral pipes speak over ~22..45 ms; B3 is instant)
        const float atkTau = (id == 46) ? (0.018f + 0.025f * (1.f - p4)) : 0.0025f;
        gate += (1.f - gate) * float(dt / std::max(0.001, double(atkTau)));
        if (!held) relEnv *= s88m::exp(-float(dt) / (id == 46 ? 0.14f : 0.018f));

        // Windchest pressure sag / bloom on pipe organ attack
        const float sag = 1.f - f.p[1] * p2 * 0.022f * s88m::exp(-float(age) / 0.09f);
        const double f0 = hz * double(sag);

        float sum = 0.f;
        if (id == 46) {
            // Cathedral Pipe Organ: 8 real ranks morphing via p1 (Flute 8' -> Principal -> Baroque Plenum -> Trumpet -> Full Tutti)
            static constexpr float RANKS[10] = { 0.5f, 1.0f, 1.0f, 2.0f, 3.0f, 4.0f, 5.333f, 6.0f, 8.0f, 10.667f };
            const float det = f.p[2] * (0.25f + 1.5f * p3) * 0.00058f;
            const float stopG[10] = {
                0.35f + 0.48f * std::max(0.f, p1 - 0.35f),         // 16' Subbass
                0.92f,                                              // 8' Principal
                0.55f * (1.f - 0.3f * p1),                          // 8' Bourdon (warm)
                0.22f + 0.65f * p1,                                 // 4' Octave
                0.08f + 0.42f * std::max(0.f, p1 - 0.18f),          // 2-2/3' Nazard
                0.05f + 0.48f * std::max(0.f, p1 - 0.25f),          // 2' Fifteenth
                f.p[4] * 0.34f * std::max(0.f, p1 - 0.4f),          // Mixture IV (fifth)
                f.p[4] * 0.28f * std::max(0.f, p1 - 0.45f),         // Mixture IV (octave)
                f.p[3] * 0.32f * std::max(0.f, p1 - 0.55f),         // 8' Trumpet Reed upper
                f.p[4] * 0.18f * std::max(0.f, p1 - 0.72f),         // Full Tutti brilliance
            };
            for (int r = 0; r < 10; ++r) {
                const float dtune = 1.f + det * float(((r % 3) - 1));
                const double fr = f0 * double(RANKS[r] * dtune);
                if (fr >= sr * 0.44) continue;
                ph[r] += fr * dt;
                if (ph[r] >= 1.0) ph[r] -= 1.0;
                const float pSin = s88m::sin(float(TAU_2PI * ph[r]));
                // Principal & reed ranks carry harmonic edge, Bourdon stays round
                const float tone = (r == 2) ? pSin : (r >= 8 ? s88m::tanh(pSin * 2.1f) * 0.7f : (pSin + 0.22f * s88m::sin(float(TAU_2PI * 2.0 * ph[r]))));
                sum += tone * stopG[r];
            }
            // Air-jet pipe speech chiff burst at note onset
            const float chiff = nextNoise(rng) * s88m::exp(-float(age) / 0.032f) * f.p[0] * (0.3f + 1.3f * p4);
            float clp, cbp, chp;
            chiffF.step(chiff, clp, cbp, chp);
            sum = sum * 0.38f + cbp * 0.55f;
        } else {
            // Tonewheel Organ / Baroque Combo: 9 drawbars + harmonic percussion + key click + rotary
            static constexpr float DB_RATIOS[9] = { 0.5f, 1.5f, 1.0f, 2.0f, 3.0f, 4.0f, 5.0f, 6.0f, 8.0f };
            static constexpr float B3_REGS[4][9] = {
                { 1.00f, 1.00f, 1.00f, 0.00f, 0.00f, 0.00f, 0.00f, 0.00f, 0.00f }, // Jazz 888000000
                { 1.00f, 1.00f, 1.00f, 0.88f, 0.25f, 0.50f, 0.00f, 0.25f, 0.38f }, // Soul
                { 1.00f, 1.00f, 1.00f, 1.00f, 0.88f, 1.00f, 0.62f, 0.75f, 1.00f }, // Gospel Full
                { 0.75f, 0.50f, 1.00f, 0.88f, 0.62f, 0.88f, 0.38f, 0.50f, 0.75f }, // Rock / Baroque
            };
            const float pos = p1 * 3.f;
            const int i0 = std::clamp(int(pos), 0, 2);
            const float fr = pos - float(i0);
            for (int d = 0; d < 9; ++d) {
                const double fd = f0 * double(DB_RATIOS[d]);
                if (fd >= sr * 0.44) continue;
                ph[d] += fd * dt;
                if (ph[d] >= 1.0) ph[d] -= 1.0;
                const float g = B3_REGS[i0][d] + (B3_REGS[i0 + 1][d] - B3_REGS[i0][d]) * fr;
                sum += s88m::sin(float(TAU_2PI * ph[d])) * g;
            }
            // Classic 2nd/3rd harmonic percussion decay + key click
            const float perc = s88m::sin(float(TAU_2PI * ph[id == 48 ? 4 : 3])) * s88m::exp(-float(age) / 0.19f) * (0.25f + 0.75f * p3) * (id == 47 ? 0.58f : 0.38f);
            const float click = nextNoise(rng) * s88m::exp(-float(age) / 0.0022f) * f.p[0] * (0.3f + 1.2f * p4);
            sum = (sum * 0.28f + perc * 0.42f + click * (.32f + 2.6f * contact));
            const float drv = 1.f + f.p[3] * p2 * 3.2f;
            sum = s88m::tanh(sum * drv) / s88m::tanh(drv);
        }

        // Rotary horn and drum modulation (tonewheel, combo) or gentle cathedral air shimmer
        rotorPhase += ((id == 46 ? 0.85 : (1.1 + 5.6 * p6))) * dt;
        if (rotorPhase >= 1.0) rotorPhase -= 1.0;
        const float mod = 1.f + f.p[6] * p6 * (0.22f + .4f * contact) * s88m::sin(float(TAU_2PI * rotorPhase));

        float lp, bp, hp;
        swellF.step(sum * gate * relEnv * mod, lp, bp, hp);
        const float out = lp * (0.72f + 0.28f * p5) + sum * gate * relEnv * (0.28f * p5);
        if (!held && relEnv < 1e-3f) done = true;
        return std::isfinite(out) ? out * (0.52f + 0.26f * vel) : 0.f;
    }
};
static_assert(sizeof(AcousticOrganVoice) <= 2048, "AcousticOrganVoice fits in PhysSlot::st");

// ---------------------------------------------------------------- 4. Fitted Bowed Strings (physId 49..51: Violin, Cello, Chamber Strings)
struct AcousticBowedVoice {
    int id = 49;
    double sr = 48000, dt = 1.0 / 48000.0, hz = 293.66, age = 0, vibPh = 0;
    float vel = 0.8f, p1 = 0.35f, p2 = 0.55f, p3 = 0.35f, p4 = 0.5f, p5 = 0.6f, p6 = 0.25f;
    double ph[4] = {};
    float env = 0.f;
    bool held = true, done = false;
    MiniSvf a0F, b1F, hillF;
    uint32_t rng = 0x7F4A7C15u;

    void configureParams(const port::PhysParams& pp) {
        sr = pp.sr > 1000.0 ? pp.sr : 48000.0;
        dt = 1.0 / sr;
        hz = std::clamp(pp.hz, 55.0, 3520.0);
        held = pp.held;
        p1 = std::clamp(pp.p1, 0.f, 1.f);
        p2 = std::clamp(pp.p2, 0.f, 1.f);
        p3 = std::clamp(pp.p3, 0.f, 1.f);
        p4 = std::clamp(pp.p4, 0.f, 1.f);
        p5 = std::clamp(pp.p5, 0.f, 1.f);
        p6 = std::clamp(pp.p6, 0.f, 1.f);
        const ModelFitRow& f = fitOf(id);
        a0F.set(double(f.p[2]), 3.1, sr);
        b1F.set(double(f.p[3]), 2.6, sr);
        hillF.set(id == 50 ? 1150.0 : 2450.0, 1.4, sr);
    }

    void start(const port::PhysParams& pp) {
        std::memset(this, 0, sizeof(*this));
        id = pp.id;
        vel = std::clamp(pp.vel, 0.05f, 1.f);
        rng = uint32_t(id * 4099 + int(pp.hz) * 71) | 1u;
        configureParams(pp);
        age = 0.0; env = 0.f; done = false;
    }
    void block(const port::PhysParams& pp, int /*n*/) { configureParams(pp); }

    float tick() {
        if (done) return 0.f;
        const ModelFitRow& f = fitOf(id);
        age += dt;
        const float atkMs = std::max(8.f, f.p[6] * (1.35f - 0.9f * p4));
        const float target = held ? 1.f : 0.f;
        const float k = held ? float(dt / (atkMs * 0.001f)) : float(dt / (id == 51 ? 0.36 : 0.16));
        env += (target - env) * std::min(1.f, k);

        // Delayed expressive vibrato
        const float vibAmt = f.p[5] * (0.25f + 1.5f * p3) * std::min(1.f, float(age) / 0.32f) * 0.0085f;
        vibPh += (id == 50 ? 5.1 : 5.7) * dt;
        if (vibPh >= 1.0) vibPh -= 1.0;
        const double f0 = hz * (1.0 + double(vibAmt * s88m::sin(float(TAU_2PI * vibPh))));

        // Helmholtz stick-slip sawtooth-harmonic ensemble (4 detuned voices for chamber richness)
        const int nV = (id == 51) ? 4 : 1;
        const float det[4] = { 0.f, 0.0038f, -0.0042f, 0.0075f };
        float bow = 0.f;
        for (int v = 0; v < nV; ++v) {
            ph[v] += f0 * double(1.f + det[v] * (0.5f + p6)) * dt;
            if (ph[v] >= 1.0) ph[v] -= 1.0;
            // Bow position p1 shapes saw slope (sul tasto smooth -> sul ponticello bright)
            const float x = float(ph[v]);
            const float bp = 0.18f + 0.55f * (1.f - p1);
            const float helm = (x < bp) ? (x / bp) : (1.f - (x - bp) / (1.f - bp));
            const float saw = (2.f * helm - 1.f);
            bow += s88m::tanh(saw * (1.2f + f.p[0] * (0.4f + 1.8f * p2)));
        }
        bow /= float(nV);
        const float rosin = nextNoise(rng) * f.p[4] * (0.25f + 0.8f * p2) * 0.24f;
        const float raw = (bow + rosin) * env * (0.45f + 0.55f * vel);

        float lp1, bp1, hp1, lp2, bp2, hp2, lp3, bp3, hp3;
        a0F.step(raw, lp1, bp1, hp1);
        b1F.step(raw, lp2, bp2, hp2);
        hillF.step(raw, lp3, bp3, hp3);
        const float body = raw * 0.36f + (bp1 * 0.38f + bp2 * 0.42f + bp3 * (0.22f + 0.45f * p5)) * f.p[1];
        if (!held && env < 1e-3f) done = true;
        return std::isfinite(body) ? body * 0.56f : 0.f;
    }
};
static_assert(sizeof(AcousticBowedVoice) <= 2048, "AcousticBowedVoice fits in PhysSlot::st");

// ---------------------------------------------------------------- 5. Fitted Concert Flute & Mallets (physId 52..54: Flute, Marimba, Vibraphone)
struct AcousticFluteMalletVoice {
    int id = 52;
    double sr = 48000, dt = 1.0 / 48000.0, hz = 523.25, age = 0, vibPh = 0;
    float vel = 0.8f, p1 = 0.5f, p2 = 0.5f, p3 = 0.4f, p4 = 0.5f, p5 = 0.6f, p6 = 0.3f;
    double ph[4] = {};
    float env[4] = {};
    float gate = 0.f;
    bool held = true, done = false;
    MiniSvf airF, toneF;
    uint32_t rng = 0xB5297A4Du;

    void configureParams(const port::PhysParams& pp) {
        sr = pp.sr > 1000.0 ? pp.sr : 48000.0;
        dt = 1.0 / sr;
        hz = std::clamp(pp.hz, pp.variation > 0 ? 20.0 : 82.4, 4186.0);
        held = pp.held;
        p1 = std::clamp(pp.p1, 0.f, 1.f);
        p2 = std::clamp(pp.p2, 0.f, 1.f);
        p3 = std::clamp(pp.p3, 0.f, 1.f);
        p4 = std::clamp(pp.p4, 0.f, 1.f);
        p5 = std::clamp(pp.p5, 0.f, 1.f);
        p6 = std::clamp(pp.p6, 0.f, 1.f);
        const ModelFitRow& f = fitOf(id);
        airF.set(std::clamp(hz * 2.0, 600.0, 8000.0), 1.6, sr);
        toneF.set(double(f.p[5]) * (0.45 + 1.15 * p5), 0.72, sr);
    }

    void start(const port::PhysParams& pp) {
        std::memset(this, 0, sizeof(*this));
        id = pp.id;
        vel = std::clamp(pp.vel, 0.05f, 1.f);
        rng = pp.seed ? pp.seed : (uint32_t(id * 8191 + int(pp.hz) * 43) | 1u);
        configureParams(pp);
        age = 0.0; gate = 0.f; done = false;
        for (int i = 0; i < 4; ++i) { ph[i] = 0.0; env[i] = 1.f; }
    }
    void block(const port::PhysParams& pp, int /*n*/) { configureParams(pp); }

    float tick() {
        if (done) return 0.f;
        const ModelFitRow& f = fitOf(id);
        age += dt;
        float out = 0.f;

        if (id == 52) {
            // Concert Flute: air-jet edge-tone + breathy chiff + octave overblow
            const float atk = 0.018f + 0.032f * (1.f - p4);
            gate += ((held ? 1.f : 0.f) - gate) * float(dt / (held ? double(atk) : 0.09));
            vibPh += 5.2 * dt;
            if (vibPh >= 1.0) vibPh -= 1.0;
            const double f0 = hz * (1.0 + 0.0065 * double(p3) * std::min(1.0, age / 0.28) * s88m::sin(TAU_2PI * vibPh));
            ph[0] += f0 * dt;
            ph[1] += f0 * 2.0 * dt;
            ph[2] += f0 * 3.0 * dt;
            if (ph[0] >= 1.0) ph[0] -= 1.0;
            if (ph[1] >= 1.0) ph[1] -= 1.0;
            if (ph[2] >= 1.0) ph[2] -= 1.0;
            const float over = 0.14f + 0.42f * p2 * vel;
            const float pipe = s88m::sin(float(TAU_2PI * ph[0])) * 0.85f
                             + s88m::sin(float(TAU_2PI * ph[1])) * over
                             + s88m::sin(float(TAU_2PI * ph[2])) * (0.08f + 0.14f * p1);
            const float breathEnv = (0.28f + 0.72f * s88m::exp(-float(age) / 0.045f));
            const float chiff = nextNoise(rng) * breathEnv * f.p[1] * (0.3f + 1.1f * p4);
            float alp, abp, ahp;
            airF.step(chiff, alp, abp, ahp);
            out = (pipe * 0.65f + abp * 0.68f) * gate * (0.45f + 0.55f * vel);
            if (!held && gate < 1e-3f) done = true;
        } else {
            // Arch-tuned Marimba / Motor Vibraphone bars
            const float ratios[4] = { 1.0f, f.p[3], (id == 53 ? 9.96f : 9.88f), 17.8f };
            const float baseTau = std::max(0.08f, f.p[2] * 0.001f) * (0.45f + 1.15f * p3);
            const float relMul = held ? 1.f : s88m::exp(-float(dt) / (id == 54 ? 0.35f : 0.14f));
            float sum = 0.f;
            for (int m = 0; m < 4; ++m) {
                const double fm = hz * double(ratios[m]);
                if (fm >= sr * 0.44) { env[m] = 0.f; continue; }
                ph[m] += fm * dt;
                if (ph[m] >= 1.0) ph[m] -= 1.0;
                const float tauM = baseTau / (1.f + 2.4f * float(m * m));
                env[m] *= s88m::exp(-float(dt) / std::max(0.005f, tauM)) * relMul;
                const float w = (m == 0) ? 0.92f : (m == 1 ? f.p[4] * (0.35f + 1.1f * p4) : (0.12f * p4));
                sum += s88m::sin(float(TAU_2PI * ph[m])) * env[m] * w;
            }
            const float mallet = nextNoise(rng) * s88m::exp(-float(age) / 0.0028f) * f.p[1] * (0.25f + 1.1f * p4) * vel;
            vibPh += (id == 54 ? (3.5 + 4.0 * p6) : 0.0) * dt;
            if (vibPh >= 1.0) vibPh -= 1.0;
            const float fan = (id == 54) ? (1.f - f.p[6] * p6 * 0.55f * (0.5f + 0.5f * s88m::sin(float(TAU_2PI * vibPh)))) : 1.f;
            float lp, bp, hp;
            toneF.step((sum + mallet * 0.25f) * fan * vel, lp, bp, hp);
            out = lp * 0.85f + sum * fan * vel * 0.15f;
            if (env[0] < 1e-4f && age > 0.08) done = true;
        }
        return std::isfinite(out) ? out * 0.72f : 0.f;
    }
};
static_assert(sizeof(AcousticFluteMalletVoice) <= 2048, "AcousticFluteMalletVoice fits in PhysSlot::st");

} // namespace acoustic
} // namespace s88
