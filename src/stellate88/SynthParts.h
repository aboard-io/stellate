// SYNTH & NEURAL-DDSP PARTS FOR BUILT v2:
// Electronic oscillators, analog filters, wavefolders, chorus, Neural-DDSP voices,
// and shared 100 Hz PlayerNet exciters that plug directly into Instrument.h's
// Port/Exciter/Radiator graph alongside every physical resonator (string, board,
// bore, tract, plate, drum, bar) — enabling classic multi-oscillator synths,
// full General MIDI 128 + Channel 10 drum kits, and electro-acoustic hybrids.
//
// Real-time guarantees: zero heap allocation after prepare(), bounded work per sample,
// deterministic PRNG, finite clamping against blow-ups.
#pragma once
#include "Frames.h"
#include "Maths.h"
#include "PlayerNet.h"
#include "PortNet.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>

namespace s88 {
namespace port {

// ---------------------------------------------------------------- lightweight ADSR helper
struct Adsr {
    enum Stage { Idle, Attack, Decay, Sustain, Release };
    Stage st = Idle;
    double val = 0, sr = 48000;
    double attack = 0.005, decay = 0.25, sustain = 0.7, release = 0.2;

    void prepare(double s) { sr = s > 1000 ? s : 48000; st = Idle; val = 0; }
    void on() { st = Attack; }
    void off() { if (st != Idle) st = Release; }
    double tick() {
        switch (st) {
        case Idle: return 0;
        case Attack: {
            const double a = std::max(0.0005, attack);
            val += 1.0 / (a * sr);
            if (val >= 1.0) { val = 1.0; st = Decay; }
            return val;
        }
        case Decay: {
            const double d = std::max(0.001, decay);
            const double k = s88m::exp(-4.6 / (d * sr));
            val = sustain + (val - sustain) * k;
            if (std::fabs(val - sustain) < 1e-4) { val = sustain; st = Sustain; }
            return val;
        }
        case Sustain: return sustain;
        case Release: {
            const double r = std::max(0.002, release);
            const double k = s88m::exp(-5.5 / (r * sr));
            val *= k;
            if (val < 1e-5) { val = 0; st = Idle; }
            return val;
        }
        }
        return 0;
    }
};

inline double polyBlep(double t, double dt) {
    if (dt <= 0) return 0;
    if (t < dt) { const double x = t / dt; return x + x - x * x - 1.0; }
    if (t > 1.0 - dt) { const double x = (t - 1.0) / dt; return x * x + x + x + 1.0; }
    return 0;
}

// ---------------------------------------------------------------- electronic summing bus (Part)
// Receives effort from any combination of electronic/DDSP/player/physical exciters
// and passes the summed signal straight to radiators (filters, folders, chorus, body).
struct Bus : Part {
    double sr = 48000, gain = 1.0, bias = 0.0;
    double acc = 0, last = 0;
    bool damped = false;
    const char* name() const override { return "bus"; }
    Domain domain(int) const override { return Domain::Mech; }
    void prepare(double s) override { sr = s; acc = last = 0; damped = false; }
    void tune(double, End) override {}
    void begin(bool) override { acc = 0; }
    Drive line(int) const override { return { 0.0, 1.0 }; }
    void put(int, double e) override { acc += e; }
    void end() override { last = (acc + bias) * gain; }
    double out() const override { return last; }
    double energy() const override { return 0.5 * last * last; }
    double Ynom(int) const override { return 1.0; }
    void damp(bool on) override { damped = on; }
    bool tuned() const override { return false; }
    int params(Param* p) override {
        p[0] = { "gain", "", 0.01, 10.0, &gain };
        p[1] = { "bias", "", -1.0, 1.0, &bias };
        return 2;
    }
};

// ---------------------------------------------------------------- PolyBLEP Oscillator (Exciter)
// wave: 0=saw, 1=pulse, 2=tri, 3=sine. Explicit effort: multiple oscillators share one bus or physical port!
struct OscBlep : Exciter {
    double sr = 48000, hz = 261.63, ph = 0, triState = 0;
    double wave = 0, pw = 0.5, detune = 0, level = 0.7;
    double pitchEnv = 0, pitchDecay = 0.04, velSens = 0.7;
    double drive = 1, pEnv = 0;
    Adsr env;

    const char* name() const override { return "osc.blep"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override { sr = s > 1000 ? s : 48000; ph = 0; triState = 0; pEnv = 0; env.prepare(sr); }
    void tune(double f) override { hz = std::clamp(f, 8.0, 16000.0); }
    void on(double d) override {
        drive = (1.0 - velSens) + velSens * std::clamp(d, 0.0, 1.5);
        ph = 0; triState = 0; pEnv = 1.0;
        env.on();
    }
    void off() override { env.off(); }
    double effortNow() override {
        const double e = env.tick();
        if (e <= 0) return 0;
        if (pEnv > 1e-4 && std::fabs(pitchEnv) > 1e-4) pEnv *= s88m::exp(-4.6 / (std::max(0.002, pitchDecay) * sr));
        else pEnv = 0;
        const double f = std::clamp(hz * s88m::pow(2.0, (detune / 1200.0) + (pitchEnv * pEnv / 12.0)), 4.0, sr * 0.45);
        const double dt = f / sr;
        ph += dt;
        if (ph >= 1.0) ph -= 1.0;
        const int w = std::clamp(int(std::lround(wave)), 0, 3);
        double y = 0;
        if (w == 0) { // Saw
            y = 2.0 * ph - 1.0 - polyBlep(ph, dt);
        } else if (w == 1) { // Pulse
            const double p = std::clamp(pw, 0.05, 0.95);
            y = ph < p ? 1.0 : -1.0;
            y += polyBlep(ph, dt);
            double q = ph - p; if (q < 0) q += 1.0;
            y -= polyBlep(q, dt);
        } else if (w == 2) { // Integrated PolyBLEP Triangle
            double sqv = ph < 0.5 ? 1.0 : -1.0;
            sqv += polyBlep(ph, dt);
            double q = ph - 0.5; if (q < 0) q += 1.0;
            sqv -= polyBlep(q, dt);
            triState = dt * 4.0 * sqv + (1.0 - dt * 0.25) * triState;
            y = std::clamp(triState, -1.5, 1.5);
        } else { // Sine
            y = s88m::sin(2.0 * PI * ph);
        }
        return y * e * level * drive;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "wave", "", 0, 3, &wave };
        p[i++] = { "pw", "", 0.05, 0.95, &pw };
        p[i++] = { "detune", "cents", -2400, 2400, &detune };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "attack", "s", 0.0005, 20.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 30.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 30.0, &env.release };
        p[i++] = { "pitchEnv", "st", -48, 48, &pitchEnv };
        p[i++] = { "pitchDecay", "s", 0.002, 3.0, &pitchDecay };
        p[i++] = { "velSens", "", 0, 1, &velSens };
        return i;
    }
};

// ---------------------------------------------------------------- 7-Voice Detuned Supersaw (Exciter)
struct OscSupersaw : Exciter {
    static constexpr int N = 7;
    double sr = 48000, hz = 261.63, ph[N] = {};
    double detune = 28.0, mix = 0.75, level = 0.7, velSens = 0.6;
    double drive = 1;
    Adsr env;

    const char* name() const override { return "osc.supersaw"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override {
        sr = s > 1000 ? s : 48000;
        env.prepare(sr);
        for (int i = 0; i < N; ++i) ph[i] = double(i) * 0.14285714;
    }
    void tune(double f) override { hz = std::clamp(f, 8.0, 12000.0); }
    void on(double d) override {
        drive = (1.0 - velSens) + velSens * std::clamp(d, 0.0, 1.5);
        for (int i = 0; i < N; ++i) ph[i] = double((i * 37) % 100) * 0.01;
        env.on();
    }
    void off() override { env.off(); }
    double effortNow() override {
        static constexpr double OFF[N] = { -1.0, -0.62, -0.21, 0.0, 0.21, 0.62, 1.0 };
        const double e = env.tick();
        if (e <= 0) return 0;
        double sum = 0;
        const double sideG = mix / 6.0;
        for (int i = 0; i < N; ++i) {
            const double f = std::clamp(hz * s88m::pow(2.0, (OFF[i] * detune) / 1200.0), 4.0, sr * 0.45);
            const double dt = f / sr;
            ph[i] += dt; if (ph[i] >= 1.0) ph[i] -= 1.0;
            const double saw = 2.0 * ph[i] - 1.0 - polyBlep(ph[i], dt);
            sum += saw * (i == 3 ? (1.0 - 0.55 * mix) : sideG);
        }
        return sum * 1.15 * e * level * drive;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "detune", "cents", 0, 120, &detune };
        p[i++] = { "mix", "", 0, 1, &mix };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "attack", "s", 0.0005, 20.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 30.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 30.0, &env.release };
        p[i++] = { "velSens", "", 0, 1, &velSens };
        return i;
    }
};

// ---------------------------------------------------------------- 2-Op Through-Zero FM (Exciter)
struct OscFm : Exciter {
    double sr = 48000, hz = 261.63, phC = 0, phM = 0, lastM = 0;
    double ratio = 2.0, index = 2.5, feedback = 0.0, indexDecay = 0.4, indexSus = 0.15;
    double detune = 0.0, level = 0.7, velSens = 0.8;
    double drive = 1, mEnv = 0;
    Adsr env;

    const char* name() const override { return "osc.fm"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override { sr = s > 1000 ? s : 48000; phC = phM = lastM = mEnv = 0; env.prepare(sr); }
    void tune(double f) override { hz = std::clamp(f, 8.0, 12000.0); }
    void on(double d) override {
        drive = (1.0 - velSens) + velSens * std::clamp(d, 0.0, 1.5);
        phC = phM = lastM = 0; mEnv = 1.0;
        env.on();
    }
    void off() override { env.off(); }
    double effortNow() override {
        const double e = env.tick();
        if (e <= 0) return 0;
        const double k = s88m::exp(-4.6 / (std::max(0.003, indexDecay) * sr));
        mEnv = indexSus + (mEnv - indexSus) * k;
        const double fc = std::clamp(hz * s88m::pow(2.0, detune / 1200.0), 4.0, sr * 0.45);
        const double fm = std::clamp(fc * ratio, 1.0, sr * 0.45);
        phM += fm / sr; if (phM >= 1.0) phM -= 1.0;
        const double mod = s88m::sin(2.0 * PI * phM + feedback * 2.5 * lastM);
        lastM = mod;
        phC += fc / sr; if (phC >= 1.0) phC -= 1.0;
        const double y = s88m::sin(2.0 * PI * phC + index * mEnv * drive * mod);
        return y * e * level * drive;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "ratio", "", 0.125, 16.0, &ratio };
        p[i++] = { "index", "", 0, 16.0, &index };
        p[i++] = { "feedback", "", 0, 1.0, &feedback };
        p[i++] = { "indexDecay", "s", 0.003, 6.0, &indexDecay };
        p[i++] = { "indexSus", "", 0, 1.0, &indexSus };
        p[i++] = { "detune", "cents", -2400, 2400, &detune };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "attack", "s", 0.0005, 20.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 30.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 30.0, &env.release };
        p[i++] = { "velSens", "", 0, 1, &velSens };
        return i;
    }
};

// ---------------------------------------------------------------- Colored / Metallic Noise (Exciter)
// color: 0=white, 1=pink, 2=brown, 3=a drum machine's 6-square metallic cluster (hi-hats, cymbals, cowbell)
struct OscNoise : Exciter {
    double sr = 48000, hz = 440, color = 0, tone = 6000, hp = 40, level = 0.6, velSens = 0.7;
    double drive = 1, lpZ = 0, hpZ = 0, hpX = 0, b0 = 0, b1 = 0, b2 = 0, brown = 0;
    double mph[6] = {};
    uint32_t rng = 0x9E3779B9u;
    Adsr env;

    const char* name() const override { return "osc.noise"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override {
        sr = s > 1000 ? s : 48000;
        lpZ = hpZ = hpX = b0 = b1 = b2 = brown = 0;
        for (int i = 0; i < 6; ++i) mph[i] = 0;
        env.prepare(sr);
    }
    void tune(double f) override { hz = std::clamp(f, 20.0, 12000.0); }
    void on(double d) override {
        drive = (1.0 - velSens) + velSens * std::clamp(d, 0.0, 1.5);
        rng ^= 0x517CC1B7u;
        env.on();
    }
    void off() override { env.off(); }
    double effortNow() override {
        const double e = env.tick();
        if (e <= 0) return 0;
        rng = rng * 1664525u + 1013904223u;
        const double w = double(int32_t(rng)) * (1.0 / 2147483648.0);
        const int col = std::clamp(int(std::lround(color)), 0, 3);
        double x = w;
        if (col == 1) { // Pink (3-pole)
            b0 = 0.99765 * b0 + w * 0.099046;
            b1 = 0.96300 * b1 + w * 0.2965164;
            b2 = 0.57000 * b2 + w * 1.0526913;
            x = (b0 + b1 + b2 + w * 0.1848) * 0.35;
        } else if (col == 2) { // Brown
            brown = std::clamp(brown * 0.985 + w * 0.12, -1.5, 1.5);
            x = brown * 1.4;
        } else if (col == 3) { // 6 inharmonic square oscillators (a drum machine's cymbal/hat cluster)
            static constexpr double MF[6] = { 205.3, 304.4, 369.6, 522.7, 540.0, 800.0 };
            const double scale = std::clamp(tone / 6000.0, 0.35, 3.0);
            double s = 0;
            for (int i = 0; i < 6; ++i) {
                mph[i] += (MF[i] * scale) / sr;
                if (mph[i] >= 1.0) mph[i] -= 1.0;
                s += mph[i] < 0.5 ? 1.0 : -1.0;
            }
            x = s * (1.0 / 6.0) + 0.15 * w;
        }
        // Tone lowpass + highpass
        const double lpA = 1.0 - s88m::exp(-2.0 * PI * std::clamp(tone, 60.0, sr * 0.44) / sr);
        lpZ += lpA * (x - lpZ);
        const double hpR = s88m::exp(-2.0 * PI * std::clamp(hp, 10.0, sr * 0.4) / sr);
        hpZ = hpR * (hpZ + lpZ - hpX);
        hpX = lpZ;
        return hpZ * e * level * drive;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "color", "", 0, 3, &color };
        p[i++] = { "tone", "Hz", 80, 18000, &tone };
        p[i++] = { "hp", "Hz", 10, 12000, &hp };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "attack", "s", 0.0005, 20.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 30.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 30.0, &env.release };
        p[i++] = { "velSens", "", 0, 1, &velSens };
        return i;
    }
};

// ---------------------------------------------------------------- Physical-Model Bridge inside Neural9
// Keeps SynthParts.h / Instrument.h decoupled from Piano.cpp, Guitar.cpp, Brass.cpp, and Reed.cpp
// while allowing Neural9 ("ddsp") voices to run any of the 19 real C++ physical models natively
// (alone or continuously morphed with any other Neural9 core!).
struct PhysSlot {
    float buf[4096];
    alignas(16) unsigned char st[2048];
    int activeId = -1;
    bool alive = false;
};
struct PhysParams {
    int id = -1; // 0..3 Piano, 4..9 Guitar, 10..14 Brass, 15..18 Wind/Sax, 19..30 Drum Circuits
    double hz = 261.63, sr = 48000;
    float vel = 0.8f;
    bool held = true;
    float p1 = 0.5f, p2 = 0.5f, p3 = 0.5f, p4 = 0.5f, p5 = 0.5f, p6 = 0.5f;
};
struct PhysBridge {
    void (*start)(PhysSlot&, const PhysParams&) = nullptr;
    void (*block)(PhysSlot&, const PhysParams&, int n) = nullptr;
    float (*tick)(PhysSlot&) = nullptr;
    bool (*done)(PhysSlot&) = nullptr;
};
inline PhysBridge& physBridge() { static PhysBridge b; return b; }

// Decoupled PCM Sample Bank & Submix Audio Tap bridges (zero audio-thread allocs)
struct PcmView {
    FrameRef data;
    int len = 0;
    double rate = 32000;
    int root = 60;
    int loop = -1;
    int loopEnd = -1;
};
struct PcmBridge {
    PcmView (*get)(int idx) = nullptr;
};
inline PcmBridge& pcmBridge() { static PcmBridge b; return b; }

struct BusTapBridge {
    const float* (*busPtr)(int busIdx) = nullptr;
    int (*samplePos)() = nullptr;
};
inline BusTapBridge& busTapBridge() { static BusTapBridge b; return b; }

struct CubeBridge {
    float (*sample)(int cubeIdx, double phase, double x01, double y01, double z01, double inc) = nullptr;
    int (*count)() = nullptr;
};
inline CubeBridge& cubeBridge() { static CubeBridge b; return b; }

// ---------------------------------------------------------------- Unified Physical-Neural Continuum Exciter ("All Sound Is One")
// Combines our 16-family Neural-DDSP Bark spectral/noise cards with real continuous
// physical laws: onset strike/pluck/chiff transient, 8 coupled modal resonators (stiff wire <-> wood
// bar <-> bronze bell <-> gong), coupled sympathetic unison voice, nonlinear pressure-driven wave
// steepening (brassiness / bow-bite / belt), and a 4-tap Hadamard acoustic chamber — with continuous
// cross-family morphing between ANY two points in the 128-GM acoustic universe!
struct DdspExciter : Exciter {
    struct PhysDNA {
        float strike, strikeBright, inharm, modalProfile, modalMix, unison, unisonCents, brassiness, bodyDamp, singerRing;
    };
    static PhysDNA dnaFor(int prog) {
        const int p = std::clamp(prog, 0, 127);
        const int fam = p / 8;
        // Per-family physical laws (refined for iconic individual instruments)
        switch (fam) {
        case 0: // Piano & Keyboard: felt hammer strike + stiff wire (no marimba resonator bank!)
            if (p == 6 || p == 7) return { 0.72f, 0.74f, 0.26f, 0.05f, 0.0f, 0.24f, 4.5f, 0.18f, 0.56f, 0.0f }; // Harpsichord/Clav
            if (p == 4 || p == 5) return { 0.52f, 0.42f, 0.22f, 0.36f, 0.0f, 0.28f, 4.2f, 0.14f, 0.48f, 0.0f }; // EP tines
            return { 0.50f, 0.36f, 0.30f, 0.02f, 0.0f, 0.48f, 3.8f, 0.08f, 0.44f, 0.0f }; // Grand/Bright/Honky
        case 1: // Chromatic Percussion: wood bar (marimba/xylo) <-> bronze bell (vibes/glock/tubular)
            if (p == 12 || p == 13) return { 0.86f, 0.62f, 0.68f, 0.35f, 0.78f, 0.10f, 2.5f, 0.04f, 0.36f, 0.0f }; // Marimba/Xylo
            return { 0.82f, 0.80f, 0.74f, 0.68f, 0.80f, 0.26f, 5.0f, 0.06f, 0.68f, 0.0f }; // Celesta/Glock/Vibes/Bells
        case 2: // Organ: gentle key-click + lush coupled rank chorus + chapel chamber
            return { 0.14f, 0.64f, 0.05f, 0.0f, 0.0f, 0.54f, 6.2f, 0.16f, 0.55f, 0.0f };
        case 3: // Guitar: crisp plectrum/nail pluck + wood body
            if (p == 29 || p == 30) return { 0.68f, 0.76f, 0.16f, 0.04f, 0.0f, 0.34f, 6.5f, 0.72f, 0.54f, 0.0f }; // OD/Dist
            return { 0.64f, 0.64f, 0.20f, 0.08f, 0.0f, 0.22f, 3.6f, 0.12f, 0.38f, 0.0f }; // Nylon/Steel/Jazz/Clean
        case 4: // Bass: warm finger/pick thump (clean, no marimba modes!)
            return { 0.38f, (p == 34 || p == 36 || p == 37) ? 0.68f : 0.32f, 0.18f, 0.04f, 0.0f, 0.16f, 3.0f, (p >= 38 ? 0.38f : 0.16f), 0.34f, 0.0f };
        case 5: // Solo Strings & Harp: smooth rosin onset + warm wood body
            if (p == 45 || p == 46) return { 0.60f, 0.52f, 0.22f, 0.05f, 0.0f, 0.22f, 3.5f, 0.05f, 0.42f, 0.0f }; // Pizz/Harp
            if (p == 47) return { 0.88f, 0.26f, 0.78f, 0.96f, 0.76f, 0.15f, 4.0f, 0.12f, 0.30f, 0.0f }; // Timpani membrane
            return { 0.06f, 0.54f, 0.06f, 0.05f, 0.0f, 0.32f, 5.2f, 0.24f, 0.38f, 0.12f };
        case 6: // Ensemble & Choir: wide sympathetic unison + concert Singer's Formant ring on choirs
            if (p >= 52 && p <= 54) return { 0.0f, 0.42f, 0.04f, 0.0f, 0.0f, 0.76f, 11.5f, 0.14f, 0.52f, 0.62f }; // Choir
            return { 0.04f, 0.46f, 0.06f, 0.04f, 0.0f, 0.82f, 10.5f, 0.20f, 0.48f, 0.15f }; // String Ensemble
        case 7: // Brass: tongue pop + dynamic nonlinear shockwave brassiness + bell chamber
            return { 0.20f, 0.56f, 0.06f, 0.12f, 0.0f, (p == 61 || p >= 62) ? 0.68f : 0.26f, (p == 61 ? 9.0f : 4.5f), (p == 58 || p == 60) ? 0.46f : 0.68f, 0.58f, 0.22f };
        case 8: // Reed (Sax, Oboe, Clarinet): reed edge nonlinear bite + warm wood/brass bore
            return { 0.16f, 0.52f, 0.05f, 0.06f, 0.0f, 0.18f, 4.0f, (p <= 67 ? 0.52f : 0.32f), 0.44f, 0.18f };
        case 9: // Pipe (Flute, Shakuhachi, Ocarina): crisp air-jet breath chiff + open tube
            return { 0.30f, 0.82f, 0.04f, 0.10f, 0.0f, 0.16f, 3.8f, 0.10f, 0.54f, 0.08f };
        case 10: // Synth Lead: coupled supersaw/analog unison + driven edge (no marimba!)
            return { 0.05f, 0.68f, 0.06f, 0.10f, 0.0f, 0.72f, 12.0f, 0.48f, 0.56f, 0.0f };
        case 11: // Synth Pad: wide shimmering unison + smooth bloom (no mallet!)
            return { 0.0f, 0.50f, 0.18f, 0.52f, 0.0f, 0.88f, 14.0f, 0.14f, 0.64f, 0.24f };
        case 12: // Synth FX: crystalline shimmer + psychedelic hall chamber
            return { 0.22f, 0.76f, 0.62f, 0.68f, 0.0f, 0.76f, 15.0f, 0.22f, 0.72f, 0.12f };
        case 13: // Ethnic (Sitar, Koto, Kalimba, Bagpipe): strong pluck + resonant sympathetic bridge
            return { 0.72f, 0.70f, 0.36f, 0.24f, (p == 108 ? 0.62f : 0.20f), 0.44f, 7.5f, 0.28f, 0.46f, 0.10f };
        case 14: // Percussive (Steel Drums, Taiko, Agogo): struck membrane/metal modes
            return { 0.90f, 0.60f, 0.82f, 0.86f, 0.84f, 0.20f, 5.0f, 0.22f, 0.42f, 0.0f };
        default: // Sound FX
            return { 0.40f, 0.72f, 0.72f, 0.82f, 0.0f, 0.58f, 16.0f, 0.34f, 0.66f, 0.0f };
        }
    }

    double sr = 48000, hz = 261.63, age = 0, drive = 1;
    double program = 0, morphTarget = 56, morph = 0; // default morph target 56 = Trumpet for instant psychedelic morphing!
    double bright = 0.5, breath = 0.12, warmth = 0.5, vibrato = 0.15;
    double inharmCtrl = 0.0, brassCtrl = 0.5, matterB = 0.5, driveB = 0.5, unisonCtrl = 0.5, strikeCtrl = 0.5, coreA = 0.0, coreB = 0.0;
    double couple = 0.0;
    double pcmA = -1.0, pcmB = -1.0, pcmStart = 0.0, pcmLoop = 1.0, pcmRev = 0.0;
    double busIn = 0.0, busFx = 0.0;
    double cubeIdx = 0.0;
    double pcmPhA = 0.0, pcmPhB = 0.0;
    double cubePh = 0.0, addLfoPh = 0.0;
    double addPh[32] = {};
    uint32_t addRng = 0x2468ACE1u;
    bool pcmDoneA = true, pcmDoneB = true;
    double level = 0.9, velSens = 0.75, noteVel = 0.85;
    int frameCount = 0, frameLen = 480;
    bool held = false;
    Adsr env;
    pnet::Runner runner, runnerB;
    pnet::DdspVoice voice;
    std::unique_ptr<PhysSlot> physA, physB;

    static int physIdFor(double coreVal, double progVal) {
        const int c = std::clamp(int(std::lround(coreVal)), 0, 11);
        const int p = int(std::lround(progVal));
        return (c == 0 && p >= 128 && p <= 182) ? (p - 128) : -1;
    }
    static double physGain(int id) {
        if (id >= 0 && id <= 3) return 1.45;   // Piano
        if (id >= 4 && id <= 9) return 1.35;   // Guitar / Bass
        if (id >= 10 && id <= 14) return 1.10; // Brass
        if (id >= 19 && id <= 30) {
            static constexpr double DRUM_GAIN[12] = {
                0.38, 0.37, 0.46, 0.46, 0.30, 0.35, 0.48, 0.42, 0.56, 0.48, 0.34, 0.40
            };
            return DRUM_GAIN[id - 19];
        }
        if (id >= 31 && id <= 38) return 0.95; // Fitted Acoustic Membrane Drums
        if (id >= 39 && id <= 42) return 2.40; // Fitted B20 Bronze Cymbals & Hats
        if (id >= 43 && id <= 45) return 1.15; // Electric pianos and clavinet (StruckKeys.h)
        if (id >= 46 && id <= 48) return 0.64; // Fitted Organs (Pipe/B3/Combo)
        if (id >= 49 && id <= 51) return 0.78; // Fitted Bowed Strings (Violin/Cello/Chamber)
        if (id == 53 || id == 54) return 0.80; // Marimba and vibraphone (StruckKeys.h)
        if (id == 52) return 0.66;             // Fitted Flute
        return 1.20;                           // Wind / Sax
    }

    // Core 10 (ADD): 32-harmonic additive + Cathedral Pipe Organ / Tonewheel / Combo Organ
    double tickCoreAdd(double progVal, double mCtrl, double dCtrl, double uCtrl, double stCtrl, double brCtrl, double spCtrl, double extPm) {
        const int pr = std::clamp(int(std::lround(progVal)), 0, 9);
        const double invSr = 1.0 / std::max(8000.0, sr);
        auto rnd = [&]() -> float {
            addRng ^= addRng << 13; addRng ^= addRng >> 17; addRng ^= addRng << 5;
            return float(int32_t(addRng)) * (1.f / 2147483648.f);
        };
        const double sag = (pr <= 2) ? (1.0 - 0.016 * dCtrl * s88m::exp(-age / 0.09)) : 1.0;
        const double f0 = hz * sag;
        double sum = 0.0;

        if (pr <= 2) {
            // Cathedral Pipe Organ (0=Tutti, 1=Baroque Plenum, 2=Soft Flute)
            static constexpr double RANKS[10] = { 0.5, 1.0, 1.0, 2.0, 3.0, 4.0, 5.333, 6.0, 8.0, 10.667 };
            const double reg = (pr == 0 ? 0.90 : (pr == 1 ? 0.62 : 0.25)) * 0.55 + mCtrl * 0.72;
            const double det = (0.0004 + 0.0022 * uCtrl);
            for (int r = 0; r < 10; ++r) {
                const double fr = f0 * RANKS[r] * (1.0 + det * double((r % 3) - 1));
                if (fr >= sr * 0.44) continue;
                addPh[r] += fr * invSr;
                if (addPh[r] >= 1.0) addPh[r] -= 1.0;
                const double g = (r == 1) ? 0.95 : (r == 0 ? (0.35 + 0.5 * reg) : std::clamp((reg - 0.08 * r) * 1.1, 0.0, 0.85));
                const double ph = 6.283185307179586 * addPh[r] + extPm * 0.9;
                const double w = (r == 2) ? s88m::sin(ph) : (s88m::sin(ph) + 0.24 * s88m::sin(ph * 2.0));
                sum += w * g;
            }
            const double chiff = double(rnd()) * s88m::exp(-age / 0.030) * (0.12 + 0.42 * stCtrl);
            sum = sum * 0.26 + chiff * 0.28;
        } else if (pr <= 6) {
            // Tonewheel / Transistor Combo Organ (9 drawbars + harmonic percussion + key click)
            static constexpr double DBR[9] = { 0.5, 1.5, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 8.0 };
            static constexpr double PRES[4][9] = {
                { 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0 }, // 3: Jazz 888000000
                { 1.0, 1.0, 1.0, 1.0, 0.88, 1.0, 0.62, 0.75, 1.0 }, // 4: Gospel Full
                { 0.75, 0.5, 1.0, 0.88, 0.62, 0.88, 0.38, 0.5, 0.75 }, // 5: Rock
                { 0.0, 0.0, 1.0, 0.92, 0.0, 0.85, 0.0, 0.65, 0.82 }, // 6: Transistor combo
            };
            const int pidx = pr - 3;
            for (int d = 0; d < 9; ++d) {
                const double fd = f0 * DBR[d];
                if (fd >= sr * 0.44) continue;
                addPh[d] += fd * invSr;
                if (addPh[d] >= 1.0) addPh[d] -= 1.0;
                const double g = PRES[pidx][d] * (d < 3 ? 1.0 : (0.25 + 1.15 * mCtrl));
                sum += s88m::sin(6.283185307179586 * addPh[d] + extPm * 0.9) * g;
            }
            const double perc = s88m::sin(6.283185307179586 * addPh[3]) * s88m::exp(-age / 0.18) * (0.15 + 0.65 * stCtrl) * 0.45;
            const double click = double(rnd()) * s88m::exp(-age / 0.0022) * (0.06 + 0.25 * stCtrl);
            sum = sum * 0.22 + perc + click;
            const double drv = 1.0 + dCtrl * 3.0;
            sum = s88m::tanh(sum * drv) / s88m::tanh(drv);
        } else {
            // 32-Harmonic Spectral Additive (7=Harmonic Draw, 8=Odd/Even Morph, 9=Inharmonic Bell Stretch)
            const double stretch = (pr == 9) ? (0.002 + 0.014 * uCtrl) : (0.002 * uCtrl);
            const double tilt = 0.45 + 1.85 * (1.0 - brCtrl);
            for (int h = 0; h < 32; ++h) {
                const double hk = double(h + 1);
                const double fh = f0 * hk * std::sqrt(1.0 + stretch * hk * hk);
                if (fh >= sr * 0.44) break;
                addPh[h] += fh * invSr;
                if (addPh[h] >= 1.0) addPh[h] -= 1.0;
                double w = 1.0 / s88m::pow(hk, tilt);
                if (pr == 8) w *= ((h & 1) == 0 ? (1.0 - 0.65 * mCtrl) : (0.2 + 0.8 * mCtrl));
                if (pr == 9) w *= s88m::exp(-age * (0.4 + 0.18 * hk * (1.0 - mCtrl)));
                sum += s88m::sin(6.283185307179586 * addPh[h] + extPm * 0.5) * w;
            }
            sum *= 0.42 * (0.65 + 0.45 * (1.0 + dCtrl * 0.5));
            if (dCtrl > 0.02) sum = s88m::tanh(sum * (1.0 + dCtrl * 1.8)) / s88m::tanh(1.0 + dCtrl * 1.8);
        }
        // Rotary / Chamber shimmer
        addLfoPh += (pr <= 2 ? 0.8 : (1.1 + 5.2 * spCtrl)) * invSr;
        if (addLfoPh >= 1.0) addLfoPh -= 1.0;
        const double mod = 1.0 + spCtrl * 0.20 * s88m::sin(6.283185307179586 * addLfoPh);
        // Swell box brightness scaling on organs
        const double swell = (pr <= 6) ? (0.45 + 0.65 * brCtrl) : 1.0;
        return std::isfinite(sum) ? sum * mod * swell : 0.0;
    }

    // Core 11 (CUBE): Trilinear 3D Wavecube playback across ALL 93 shipped TableRom sets
    double tickCoreCube(double mCtrl, double dCtrl, double uCtrl, double stCtrl, double extPm) {
        if (!cubeBridge().sample) return 0.0;
        const double inc = hz / std::max(8000.0, sr);
        cubePh += inc;
        if (cubePh >= 1.0) cubePh -= std::floor(cubePh);
        double ph = cubePh + extPm * 0.28;
        ph -= std::floor(ph);
        const double envSweep = stCtrl * s88m::exp(-age / 0.18);
        const double x = std::clamp(mCtrl + envSweep * 0.45, 0.0, 1.0);
        const double y = std::clamp(dCtrl + envSweep * 0.30, 0.0, 1.0);
        const double z = std::clamp(uCtrl, 0.0, 1.0);
        const double s = double(cubeBridge().sample(int(std::lround(cubeIdx)), ph, x, y, z, inc));
        return std::isfinite(s) ? s * 0.82 : 0.0;
    }
    PhysParams makePhysParams(int id, bool isB) const {
        PhysParams pp;
        pp.id = id;
        pp.hz = hz;
        pp.sr = sr;
        pp.vel = float(noteVel);
        pp.held = held;
        pp.p1 = float(std::clamp(isB ? matterB : inharmCtrl, 0.0, 1.0));
        pp.p2 = float(std::clamp(isB ? driveB : brassCtrl, 0.0, 1.0));
        pp.p3 = float(std::clamp(unisonCtrl, 0.0, 1.0));
        pp.p4 = float(std::clamp(strikeCtrl, 0.0, 1.0));
        pp.p5 = float(std::clamp(bright, 0.0, 1.0));
        pp.p6 = float(std::clamp(breath, 0.0, 1.0));
        return pp;
    }

    const char* name() const override { return "ddsp"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override {
        sr = s > 1000 ? s : 48000;
        frameLen = std::max(64, int(std::lround(sr * 0.01)));
        frameCount = 0; age = 0; held = false;
        env.prepare(sr);
        runner.reset();
        runnerB.reset();
        voice.prepare(sr);
        if (physIdFor(coreA, program) >= 0) {
            if (!physA) physA.reset(new PhysSlot());
            physA->alive = false;
        } else if (physA) {
            physA->alive = false;
        }
        if (physIdFor(coreB, morphTarget) >= 0) {
            if (!physB) physB.reset(new PhysSlot());
            physB->alive = false;
        } else if (physB) {
            physB->alive = false;
        }
    }
    void tune(double f) override { hz = std::clamp(f, 20.0, 8000.0); }

    bool evalProgramModel(double progVal, pnet::Runner& rn, float midiNorm, float ageNorm, float* outY) const {
        const int fam = std::clamp(int(progVal) / 8, 0, 15);
        const pnet::Model* famM = pnet::registry().get(pnet::Role(pnet::ROLE_DDSP_FAM0 + fam));
        const pnet::Model* m = famM ? famM : pnet::registry().get(pnet::ROLE_DDSP);
        if (!m || !m->loaded || m->inDim < 10 || m->outDim < 28) return false;
        float x[pnet::MAX_IN] = {};
        const float progNorm = float(std::clamp(progVal / 127.0, 0.0, 1.0));
        const float famNorm = float(std::clamp(std::floor(progVal / 8.0) / 15.0, 0.0, 1.0));
        const double sub = std::clamp(progVal - double(fam * 8), 0.0, 7.999);
        const double a1 = 2.0 * PI * sub / 8.0;
        const double a2 = 4.0 * PI * sub / 8.0;
        x[0] = progNorm; x[1] = famM ? float(sub / 7.0) : famNorm; x[2] = midiNorm; x[3] = float(drive);
        x[4] = ageNorm; x[5] = held ? 1.f : 0.f;
        x[6] = float(bright); x[7] = float(breath); x[8] = float(warmth); x[9] = float(vibrato);
        if (famM && m->inDim == 14) {
            x[10] = float(s88m::sin(a1)); x[11] = float(s88m::cos(a1));
            x[12] = float(s88m::sin(a2)); x[13] = float(s88m::cos(a2));
        } else if (m->inDim >= 30) {
            x[10 + fam] = 1.f;
            x[26] = float(s88m::sin(a1)); x[27] = float(s88m::cos(a1));
            x[28] = float(s88m::sin(a2)); x[29] = float(s88m::cos(a2));
        }
        rn.step(*m, x);
        for (int i = 0; i < 28; ++i) outY[i] = rn.y[i];
        return true;
    }

    void stepControl(bool snap) {
        const int idA = physIdFor(coreA, program);
        const int idB = physIdFor(coreB, morphTarget);
        if (idA >= 0 && idB >= 0) return; // pure dual physical models — skip DDSP frame synthesis

        const float midiNorm = float(std::clamp((69.0 + 12.0 * s88m::log2(std::max(20.0, hz) / 440.0) - 24.0) / 72.0, 0.0, 1.0));
        const float ageNorm = float(std::min(1.0, age / 1.5));
        int progA = std::clamp(int(std::lround(program)), 0, 127);
        int progB = std::clamp(int(std::lround(morphTarget)), 0, 127);
        int cA = std::clamp(int(std::lround(coreA)), 0, 8);
        int cB = std::clamp(int(std::lround(coreB)), 0, 8);
        float mFrac = float(std::clamp(morph, 0.0, 1.0));
        double mCtrlA = inharmCtrl, dCtrlA = brassCtrl;
        double mCtrlB = matterB, dCtrlB = driveB;

        // If ONE slot holds a real C++ physical model OR lyric Choir VOX (core 7), run DDSP purely as the OTHER slot!
        const bool voxA = (cA == 7);
        const bool voxB = (cB == 7);
        if (voxA && voxB) return; // Synth.cpp renders pure Choir for VOX<->VOX
        if (idA >= 0 || voxA) {
            cA = cB; progA = progB; mFrac = 0.f;
            mCtrlA = matterB; dCtrlA = driveB;
        } else if (idB >= 0 || voxB) {
            cB = cA; progB = progA; mFrac = 0.f;
            mCtrlB = inharmCtrl; dCtrlB = brassCtrl;
        }
        const int famA = progA / 8, famB = progB / 8;

        // Blend physical DNA continuously across the 128-GM acoustic continuum!
        const PhysDNA dA = dnaFor(progA);
        const PhysDNA dB = dnaFor(progB);
        const auto mixF = [mFrac](float a, float b) { return a + (b - a) * mFrac; };
        auto coreParam = [&](int cid, double aVal, double bVal) -> float {
            if (cA == cid && cB == cid) return float(aVal + (bVal - aVal) * mFrac);
            if (cA == cid) return float(aVal);
            if (cB == cid) return float(bVal);
            return float(aVal);
        };
        const float dCtrlEff = mixF(float(dCtrlA), float(dCtrlB));
        const float dnaStrikeBr = std::clamp(mixF(dA.strikeBright, dB.strikeBright) * float(0.65 + 0.7 * bright), 0.05f, 0.98f);
        const float dnaUnison = std::clamp(mixF(dA.unison, dB.unison) * float(0.2 + 1.6 * unisonCtrl), 0.f, 1.f);
        const float dnaUniCents = mixF(dA.unisonCents, dB.unisonCents) * float(0.5 + 1.0 * unisonCtrl);
        const float dnaBrass = std::clamp(mixF(dA.brassiness, dB.brassiness) * (0.2f + 1.6f * dCtrlEff), 0.f, 1.f);
        const float dnaDamp = std::clamp(mixF(dA.bodyDamp, dB.bodyDamp) + float(bright - 0.5) * 0.25f, 0.14f, 0.84f);
        const float dnaRing = mixF(dA.singerRing, dB.singerRing);

        pnet::DdspParams p;
        const double vibRate = 5.15 + 0.35 * s88m::sin(2.0 * PI * 0.43 * age);
        const double vib = vibrato > 0.01 && age > 0.15
            ? s88m::sin(2.0 * PI * vibRate * age) * vibrato * 0.24 * std::min(1.0, (age - 0.15) * 2.6) : 0.0;
        const bool windOrBow = (famA >= 5 && famA <= 9) || (mFrac > 0.35f && famB >= 5 && famB <= 9);
        const double onsetScoop = (windOrBow && age < 0.085) ? -0.14 * (1.0 - age / 0.085) : 0.0;
        p.f0 = float(hz * s88m::pow(2.0, (vib + onsetScoop) / 12.0));
        p.amp = 1.0f;

        // Neural9 CoProcessor — 9 Unified Silicon Synthesis Cores (Core A <-> Core B continuous morph)
        const float acuWeight = (cA == 0 ? (1.f - mFrac) : 0.f) + (cB == 0 ? mFrac : 0.f);
        const float vaWeight  = (cA == 1 ? (1.f - mFrac) : 0.f) + (cB == 1 ? mFrac : 0.f);
        const float wtWeight  = (cA == 3 ? (1.f - mFrac) : 0.f) + (cB == 3 ? mFrac : 0.f);
        const float wgWeight  = (cA == 5 ? (1.f - mFrac) : 0.f) + (cB == 5 ? mFrac : 0.f);
        const float modWeight = (cA == 6 ? (1.f - mFrac) : 0.f) + (cB == 6 ? mFrac : 0.f);
        const float voxWeight = (cA == 7 ? (1.f - mFrac) : 0.f) + (cB == 7 ? mFrac : 0.f);
        const float wcWeight  = (cA == 8 ? (1.f - mFrac) : 0.f) + (cB == 8 ? mFrac : 0.f);

        // STRICTLY gate modal resonator bank (kills the marimba-on-everything bug!)
        const float acuModal = ((famA == 1 || famA == 14 || progA == 47 || progA == 108) ? dA.modalMix * (1.f - mFrac) : 0.f)
                             + ((famB == 1 || famB == 14 || progB == 47 || progB == 108) ? dB.modalMix * mFrac : 0.f);
        const float modMatter = coreParam(6, mCtrlA, mCtrlB);
        p.modalMix = std::clamp(acuModal * acuWeight + 0.88f * modWeight, 0.f, 0.94f);
        p.modalProfile = modWeight > 0.01f
            ? std::clamp(0.15f + 0.85f * modMatter, 0.f, 1.f)
            : mixF(dA.modalProfile, dB.modalProfile);
        p.inharm = modWeight > 0.01f
            ? std::clamp(0.20f + 0.80f * modMatter, 0.f, 1.f)
            : mixF(dA.inharm, dB.inharm);

        // Strictly gate percussive strike/mallet onset: zero forced mallet hit on smooth synth/pad/bowed/vocal cores!
        const float wgDrive = coreParam(5, dCtrlA, dCtrlB);
        const float percCoreW = std::clamp(
            modWeight + wcWeight * 0.7f + (wgWeight * (wgDrive <= 0.38f ? 0.85f : 0.08f)) + acuWeight * mixF(dA.strike, dB.strike),
            0.f, 1.f);
        const float synthClick = float(strikeCtrl) > 0.6f ? (float(strikeCtrl) - 0.6f) * 0.35f : 0.f;
        const float rawStrike = std::clamp(percCoreW * float(strikeCtrl) * 1.15f + (1.f - percCoreW) * synthClick, 0.f, 1.f);
        const float atkAtten = env.attack > 0.02f ? float(std::clamp(1.0 - (env.attack - 0.02) / 0.06, 0.0, 1.0)) : 1.0f;
        const float finalStrike = std::clamp(rawStrike * atkAtten, 0.f, 1.f);
        p.strike = finalStrike;
        p.strikeBright = dnaStrikeBr;
        p.unison = dnaUnison;
        p.unisonCents = dnaUniCents;
        // Stop global waveshaper brassiness from smearing clean synth cores
        p.brassiness = std::clamp(acuWeight * dnaBrass + (1.f - acuWeight) * dCtrlEff * 0.25f, 0.f, 1.f);
        p.bodyDamp = dnaDamp;
        p.singerRing = dnaRing;

        p.coreA = cA;
        p.coreB = cB;
        p.coreMix = mFrac;
        p.coupleMode = std::clamp(int(std::lround(couple)), 0, 4);
        p.matter = std::clamp(float(mCtrlA), 0.f, 1.f);
        p.drive = std::clamp(float(dCtrlA), 0.f, 1.f);
        p.matterB = std::clamp(float(mCtrlB), 0.f, 1.f);
        p.driveB = std::clamp(float(dCtrlB), 0.f, 1.f);

        if (vaWeight > 0.01f) {
            p.unison = std::max(p.unison, float(0.22 + 0.68 * unisonCtrl) * vaWeight);
            p.unisonCents = std::max(p.unisonCents, 11.f * float(0.5 + unisonCtrl));
        }
        if (voxWeight > 0.01f) {
            const float voxM = coreParam(7, mCtrlA, mCtrlB);
            const float voxD = coreParam(7, dCtrlA, dCtrlB);
            static constexpr float vF1[5] = { 730.f, 530.f, 270.f, 570.f, 300.f };
            static constexpr float vF2[5] = { 1090.f, 1840.f, 2290.f, 840.f, 870.f };
            static constexpr float vF3[5] = { 2440.f, 2480.f, 3010.f, 2410.f, 2240.f };
            const float vp = std::clamp(voxM, 0.f, 1.f) * 4.f;
            const int v0 = std::min(3, int(vp));
            const float vf = vp - float(v0);
            p.f[0] = vF1[v0] + (vF1[v0 + 1] - vF1[v0]) * vf;
            p.f[1] = vF2[v0] + (vF2[v0 + 1] - vF2[v0]) * vf;
            p.f[2] = vF3[v0] + (vF3[v0 + 1] - vF3[v0]) * vf;
            p.bw[0] = 85.f; p.bw[1] = 115.f; p.bw[2] = 165.f;
            p.formantOverlay = std::clamp(0.88f * voxWeight, 0.f, 0.95f);
            p.singerRing = std::max(dnaRing, (0.45f + 0.45f * voxD) * voxWeight);
        }

        // Skip neural Bark GRU inference completely when both active slots are pure non-Bark synth cores
        const auto needsBark = [](int c) { return c == 0 || c == 3 || c == 4 || c == 6 || c == 7; };
        const bool wantGru = needsBark(cA) || ((mFrac > 0.005f || p.coupleMode > 0) && needsBark(cB));
        float yA[28] = {}, yB[28] = {};
        const bool okA = wantGru ? evalProgramModel(double(progA), runner, midiNorm, ageNorm, yA) : false;
        const bool okB = (wantGru && mFrac > 0.005f) ? evalProgramModel(double(progB), runnerB, midiNorm, ageNorm, yB) : false;

        if (okA) {
            p.useBands = true;
            for (int b = 0; b < pnet::DDSP_H_BANDS; ++b) {
                const float rawDb = okB ? (yA[b] + (yB[b] - yA[b]) * mFrac) : yA[b];
                const float wBoost = (b < 5) ? float(warmth - 0.5) * 4.8f : (b > 11 ? float(0.5 - warmth) * 3.0f : 0.f);
                p.hBandDb[b] = std::clamp(rawDb + wBoost, -58.f, 2.f);
            }
            for (int b = 0; b < pnet::DDSP_N_BANDS; ++b) {
                const float rawN = okB ? (yA[16 + b] + (yB[16 + b] - yA[16 + b]) * mFrac) : yA[16 + b];
                p.nBandDb[b] = std::clamp(rawN, -66.f, -2.f);
            }
            const float yAmp = okB ? (yA[24] + (yB[24] - yA[24]) * mFrac) : yA[24];
            const float yOE  = okB ? (yA[25] + (yB[25] - yA[25]) * mFrac) : yA[25];
            const float yAp  = okB ? (yA[26] + (yB[26] - yA[26]) * mFrac) : yA[26];
            const float yBdy = okB ? (yA[27] + (yB[27] - yA[27]) * mFrac) : yA[27];
            const float susFloor = std::clamp(float(env.sustain), 0.f, 1.f);
            const float acuAmp = std::clamp(std::max(yAmp, 0.78f * susFloor), 0.10f, 1.35f);
            const float synthAmp = std::clamp(0.88f + 0.12f * yAmp, 0.78f, 1.25f);
            p.amp = synthAmp * (1.f - acuWeight) + acuAmp * acuWeight;
            p.oddEven = std::clamp(yOE, 0.05f, 0.95f);
            p.aperiodicity = std::clamp(yAp * (0.65f + 0.7f * float(breath)), 0.03f, 0.85f);
            p.bodyMix = std::clamp(yBdy * (0.75f + 0.55f * float(warmth)), 0.08f, 0.65f);
            p.brightTrimDb = float(bright - 0.5) * 11.f + float(drive - 0.75) * 4.0f;
            p.noiseAmp = std::clamp(0.45f + 1.45f * float(breath), 0.15f, 2.4f);
            p.noisePulse = windOrBow ? 0.38f : 0.15f;
            if (voxWeight <= 0.01f) p.formantOverlay = 0.f;
            // Core 3 (WT/PD): sculpt Bark harmonic bands with 8 morphing wavetable frames using owning core's params
            if (wtWeight > 0.01f) {
                const float wtM = coreParam(3, mCtrlA, mCtrlB);
                const float wtD = coreParam(3, dCtrlA, dCtrlB);
                const float wtPos = std::clamp(wtM * 7.f, 0.f, 7.f);
                const float phaseW = wtPos * 0.85f + wtD * 1.4f;
                for (int b = 0; b < pnet::DDSP_H_BANDS; ++b) {
                    const float fb = float(b) / 15.f;
                    const float ripple = 11.f * s88m::sin(fb * (4.5f + wtPos * 1.8f) + phaseW)
                                       + 6.f * s88m::cos(fb * (9.f + wtPos * 1.1f) - phaseW * 0.7f);
                    const float wtDb = std::clamp(-6.f - 14.f * fb + ripple, -52.f, 1.5f);
                    p.hBandDb[b] = p.hBandDb[b] * (1.f - 0.82f * wtWeight) + wtDb * (0.82f * wtWeight);
                }
            }
        } else {
            // Deterministic physical-analytic fallback if ROM cards are not loaded
            const float famNorm = float(famA) / 15.f;
            p.useBands = false;
            p.tilt = std::clamp(float(2.1 - 1.2 * bright + 0.5 * warmth - (famA == 7 || famA == 10 ? 0.35 : 0.0)), 0.55f, 3.2f);
            p.oddEven = (famA == 8 || famA == 9) ? 0.22f : (famA == 2 ? 0.72f : 0.5f);
            p.f[0] = float(320.0 + 480.0 * famNorm);
            p.f[1] = float(1100.0 + 1600.0 * bright);
            p.f[2] = float(2600.0 + 900.0 * bright);
            p.bw[0] = float(120.0 - 40.0 * warmth);
            p.bw[1] = 160.f; p.bw[2] = 260.f;
            p.formantMix = 0.7f;
            p.bodyMix = std::clamp(0.22f + 0.35f * float(warmth), 0.08f, 0.65f);
            p.noiseAmp = float(breath * (0.25 + 0.6 * s88m::exp(-age * 10.0)));
            p.noiseHz = float(1800.0 + 4000.0 * bright);
        }
        voice.setFrame(p, snap);
        if (snap) {
            if (finalStrike > 0.02f || cA == 4 || cB == 4 || cA == 5 || cB == 5 || cA == 6 || cB == 6 || cA == 8 || cB == 8) {
                voice.triggerStrike(finalStrike, dnaStrikeBr, float(drive));
            }
        }
    }
    double tickPcm(int idx, double& ph, bool& doneFlag, double extPm = 0.0) const {
        if (doneFlag || idx < 0 || !pcmBridge().get) return 0.0;
        const PcmView v = pcmBridge().get(idx);
        if (!v.data || v.len <= 1) { doneFlag = true; return 0.0; }
        const int ls = (v.loop >= 0 && v.loop < v.len - 1) ? v.loop : 0;
        const int le = (v.loopEnd > ls && v.loopEnd <= v.len) ? v.loopEnd : v.len;
        const bool doLoop = (pcmLoop >= 0.5) || (v.loop >= 0);
        const bool rev = pcmRev >= 0.5;
        if (ph < 0.0) ph = doLoop ? double(le - 1) : 0.0;
        if (ph >= double(v.len - 1)) ph = doLoop ? double(ls) : double(v.len - 1);
        double readPh = ph + extPm * 28.0;
        if (doLoop && le > ls) {
            const double span = double(le - ls);
            while (readPh >= double(le)) readPh -= span;
            while (readPh < double(ls)) readPh += span;
        } else {
            readPh = std::clamp(readPh, 0.0, double(v.len - 2));
        }
        const int i0 = std::clamp(int(readPh), 0, v.len - 2);
        const float fr = float(readPh - double(i0));
        const double out = double(v.data[i0] + (v.data[i0 + 1] - v.data[i0]) * fr);
        const double rootHz = 440.0 * s88m::pow(2.0, double(v.root - 69) / 12.0);
        const double step = (v.rate / sr) * (hz / std::max(16.0, rootHz));
        ph += rev ? -step : step;
        if (doLoop && le > ls) {
            const double span = double(le - ls);
            while (ph >= double(le)) ph -= span;
            while (ph < double(ls)) ph += span;
        } else if (ph >= double(v.len - 1) || ph < 0.0) {
            doneFlag = true;
        }
        return std::isfinite(out) ? out : 0.0;
    }
    void on(double d) override {
        noteVel = std::clamp(d, 0.05, 1.0);
        drive = (1.0 - velSens) + velSens * std::clamp(d, 0.0, 1.5);
        age = 0; frameCount = 0; held = true;
        cubePh = 0.0; addLfoPh = 0.0;
        for (int h = 0; h < 32; ++h) addPh[h] = 0.0;
        addRng = uint32_t(int(hz * 13.0) * 2654435761u) | 1u;
        runner.reset();
        runnerB.reset();
        const int pAIdx = int(std::lround(pcmA));
        const int pBIdx = int(std::lround(pcmB));
        const bool rev = pcmRev >= 0.5;
        const double st01 = std::clamp(pcmStart, 0.0, 0.98);
        auto initPcm = [&](int idx, double& ph, bool& dn) {
            if (idx < 0 || !pcmBridge().get) { ph = 0.0; dn = true; return; }
            const PcmView v = pcmBridge().get(idx);
            if (!v.data || v.len <= 1) { ph = 0.0; dn = true; return; }
            ph = rev ? (1.0 - st01) * double(v.len - 1) : st01 * double(v.len - 1);
            dn = false;
        };
        initPcm(pAIdx, pcmPhA, pcmDoneA);
        initPcm(pBIdx, pcmPhB, pcmDoneB);
        const int idA = physIdFor(coreA, program);
        const int idB = physIdFor(coreB, morphTarget);
        const PhysBridge& br = physBridge();
        if (pAIdx < 0 && idA >= 0 && physA && br.start) br.start(*physA, makePhysParams(idA, false));
        if (pBIdx < 0 && idB >= 0 && physB && br.start) br.start(*physB, makePhysParams(idB, true));
        if (idA < 0 || idB < 0 || pAIdx >= 0 || pBIdx >= 0 || busIn >= 0.5) {
            env.on();
            stepControl(true);
        }
    }
    void off() override {
        held = false;
        env.off();
        const int idA = physIdFor(coreA, program);
        const int idB = physIdFor(coreB, morphTarget);
        const PhysBridge& br = physBridge();
        if (idA >= 0 && physA && br.block) br.block(*physA, makePhysParams(idA, false), frameLen);
        if (idB >= 0 && physB && br.block) br.block(*physB, makePhysParams(idB, true), frameLen);
    }
    double effortNow() override { return effortMod(0.0, 0.0); }
    double effortMod(double extPm, double extExc) override {
        const float pmF = float(extPm);
        const float excF = float(extExc);
        const bool hasExtE = std::fabs(excF) > 1e-6f;
        const int idA = physIdFor(coreA, program);
        const int idB = physIdFor(coreB, morphTarget);
        const PhysBridge& br = physBridge();
        if (++frameCount >= frameLen) {
            frameCount = 0;
            stepControl(false);
            if (idA >= 0 && physA && br.block) br.block(*physA, makePhysParams(idA, false), frameLen);
            if (idB >= 0 && physB && br.block) br.block(*physB, makePhysParams(idB, true), frameLen);
        }
        age += 1.0 / sr;
        const float mFrac = float(std::clamp(morph, 0.0, 1.0));
        const int cMode = std::clamp(int(std::lround(couple)), 0, 4);
        const int busInIdx = std::clamp(int(std::lround(busIn)), 0, 12);
        // Submix Chip Audio Tap -> Neural9 real-time excitation / FM·PM / Ring / Envelope Follow
        if (busInIdx >= 1 && busTapBridge().busPtr && busTapBridge().samplePos) {
            const double e = env.tick();
            if (e <= 0) return 0;
            const float* bp = busTapBridge().busPtr(busInIdx - 1);
            const int si = busTapBridge().samplePos();
            const float busSig = (bp && si >= 0) ? bp[si] : 0.f;
            if (voice.coupleModeCur == 0) voice.coupleModeCur = 1; // default bus input to EXCITE when XFADE selected
            return double(voice.tick(-1.f, busSig + excF, true, pmF)) * e * level * drive;
        }
        // PCM Sample Mode inside Neural9 (standalone PCM, PCM<->PCM, or PCM coupling into ANY Neural9 core!)
        const int pAIdx = int(std::lround(pcmA));
        const int pBIdx = int(std::lround(pcmB));
        // the sound beside a recording: whatever its core is
        auto beside = [&](double core, double prog, double mCtrl, double dCtrl, int id, auto& phys) -> double {
            const int c = std::clamp(int(std::lround(core)), 0, 11);
            if (c == 10) return tickCoreAdd(prog, mCtrl, dCtrl, unisonCtrl, strikeCtrl, bright, breath, extPm);
            if (c == 11) return tickCoreCube(mCtrl, dCtrl, unisonCtrl, strikeCtrl, extPm);
            if (id >= 0) return (phys && br.tick && (!br.done || !br.done(*phys))) ? double(br.tick(*phys)) * physGain(id) : 0.0;
            return double(voice.tick(-1.f, excF, hasExtE, pmF));
        };
        if (pAIdx >= 0 || pBIdx >= 0) {
            const double e = env.tick();
            if (e <= 0) return 0;
            if (pAIdx >= 0 && pBIdx >= 0) {
                const double sA = tickPcm(pAIdx, pcmPhA, pcmDoneA, extPm);
                const double sB = tickPcm(pBIdx, pcmPhB, pcmDoneB, extPm);
                if (cMode == 3) {
                    const double ring = sA * sB * 2.2;
                    const double wR = 4.0 * mFrac * (1.0 - mFrac);
                    return (sA * (1.0 - mFrac) * (1.0 - 0.5 * wR) + sB * mFrac * (1.0 - 0.5 * wR) + ring * wR) * e * level * drive;
                }
                return ((1.0 - mFrac) * sA + mFrac * sB) * e * level * drive;
            }
            if (pAIdx >= 0) {
                const double sA = tickPcm(pAIdx, pcmPhA, pcmDoneA, extPm);
                if (cMode > 0) return double(voice.tick(-1.f, float(sA) + excF, true, pmF)) * e * level * drive;
                if (std::fabs(mFrac) < 0.005f) return (sA + double(excF) * 0.35) * e * level * drive;
                const double sB = beside(coreB, morphTarget, matterB, driveB, idB, physB);
                return ((1.0 - mFrac) * sA + mFrac * sB) * e * level * drive;
            }
            const double sA = beside(coreA, program, inharmCtrl, brassCtrl, idA, physA);
            const double sB = tickPcm(pBIdx, pcmPhB, pcmDoneB, extPm);
            return ((1.0 - mFrac) * sA + mFrac * sB) * e * level * drive;
        }
        const int cA = std::clamp(int(std::lround(coreA)), 0, 11);
        const int cB = std::clamp(int(std::lround(coreB)), 0, 11);
        // Core 10 (ADD: Additive & Organ) and Core 11 (CUBE: All 93 Trilinear 3D Wavecubes)
        if (cA == 10 || cA == 11) {
            const double e = env.tick();
            if (e <= 0) return 0;
            const double sA = (cA == 10)
                ? tickCoreAdd(program, inharmCtrl, brassCtrl, unisonCtrl, strikeCtrl, bright, breath, extPm)
                : tickCoreCube(inharmCtrl, brassCtrl, unisonCtrl, strikeCtrl, extPm);
            if (cB == cA && mFrac < 0.005f) return sA * e * level * drive;
            if (cB == 10 || cB == 11) {
                const double sB = (cB == 10)
                    ? tickCoreAdd(morphTarget, matterB, driveB, unisonCtrl, strikeCtrl, bright, breath, extPm)
                    : tickCoreCube(matterB, driveB, unisonCtrl, strikeCtrl, extPm);
                return ((1.0 - mFrac) * sA + mFrac * sB) * e * level * drive;
            }
            if (idB >= 0) {
                const bool doneB = !physB || !br.done || br.done(*physB);
                const double sB = (!doneB && br.tick) ? double(br.tick(*physB)) * physGain(idB) : 0.0;
                return ((1.0 - mFrac) * sA * e * drive + mFrac * sB) * level;
            }
            if (mFrac < 0.005f) return sA * e * level * drive;
            const double sB = double(voice.tick(-1.f, excF, hasExtE, pmF));
            return ((1.0 - mFrac) * sA + mFrac * sB) * e * level * drive;
        }
        if (cB == 10 || cB == 11) {
            const double e = env.tick();
            if (e <= 0) return 0;
            const double sB = (cB == 10)
                ? tickCoreAdd(morphTarget, matterB, driveB, unisonCtrl, strikeCtrl, bright, breath, extPm)
                : tickCoreCube(matterB, driveB, unisonCtrl, strikeCtrl, extPm);
            const double sA = (idA >= 0 && physA && br.tick && (!br.done || !br.done(*physA)))
                ? double(br.tick(*physA)) * physGain(idA)
                : double(voice.tick(-1.f, excF, hasExtE, pmF)) * drive;
            return ((1.0 - mFrac) * sA + mFrac * sB * drive) * e * level;
        }
        const bool voxA = (cA == 7);
        const bool voxB = (cB == 7);
        if (voxA && voxB) return 0; // pure Choir handled in Synth.cpp
        if (voxA) {
            if (idB >= 0) {
                const bool doneB = !physB || !br.done || br.done(*physB);
                double o = (!doneB && br.tick) ? double(br.tick(*physB)) * physGain(idB) * level : 0.0;
                if (std::fabs(pmF) > 1e-4f) o = s88m::sin(o * 1.4 + double(pmF) * 0.85) * 0.92;
                if (hasExtE) o += double(excF) * 0.35 * level;
                return o;
            }
            const double e = env.tick();
            return (e > 0) ? double(voice.tick(-1.f, excF, hasExtE, pmF)) * e * level * drive : 0.0;
        }
        if (voxB) {
            if (idA >= 0) {
                const bool doneA = !physA || !br.done || br.done(*physA);
                double o = (!doneA && br.tick) ? double(br.tick(*physA)) * physGain(idA) * level : 0.0;
                if (std::fabs(pmF) > 1e-4f) o = s88m::sin(o * 1.4 + double(pmF) * 0.85) * 0.92;
                if (hasExtE) o += double(excF) * 0.35 * level;
                return o;
            }
            const double e = env.tick();
            return (e > 0) ? double(voice.tick(-1.f, excF, hasExtE, pmF)) * e * level * drive : 0.0;
        }

        if (idA >= 0 && idB >= 0) {
            const bool doneA = !physA || !br.done || br.done(*physA);
            const bool doneB = !physB || !br.done || br.done(*physB);
            if (doneA && doneB && !hasExtE) return 0;
            const double sA = (!doneA && br.tick) ? double(br.tick(*physA)) * physGain(idA) : 0.0;
            const double sB = (!doneB && br.tick) ? double(br.tick(*physB)) * physGain(idB) : 0.0;
            double o = ((1.0 - mFrac) * sA + mFrac * sB) * level;
            if (std::fabs(pmF) > 1e-4f) o = s88m::sin(o * 1.35 + double(pmF) * 0.85) * 0.90;
            if (hasExtE) o += double(excF) * 0.35 * level;
            return o;
        }
        if (idA >= 0) {
            const double e = env.tick();
            const bool doneA = !physA || !br.done || br.done(*physA);
            if (doneA && e <= 0) return 0;
            const double sA = (!doneA && br.tick) ? double(br.tick(*physA)) * physGain(idA) : 0.0;
            if (cMode > 0 && e > 0) {
                return double(voice.tick(-1.f, float(sA) + excF, true, pmF)) * e * level;
            }
            const double sB = (e > 0) ? double(voice.tick(-1.f, excF, hasExtE, pmF)) * e * drive : 0.0;
            return ((1.0 - mFrac) * sA + mFrac * sB) * level;
        }
        if (idB >= 0) {
            const double e = env.tick();
            const bool doneB = !physB || !br.done || br.done(*physB);
            if (doneB && e <= 0) return 0;
            const double sA = (e > 0) ? double(voice.tick(-1.f, excF, hasExtE, pmF)) * e * drive : 0.0;
            const double sB = (!doneB && br.tick) ? double(br.tick(*physB)) * physGain(idB) : 0.0;
            return ((1.0 - mFrac) * sA + mFrac * sB) * level;
        }
        const double e = env.tick();
        if (e <= 0) return 0;
        return double(voice.tick(-1.f, excF, hasExtE, pmF)) * e * level * drive;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "program", "", 0, 182, &program };
        p[i++] = { "morphTarget", "", 0, 182, &morphTarget };
        p[i++] = { "morph", "", 0, 1, &morph };
        p[i++] = { "bright", "", 0, 1, &bright };
        p[i++] = { "breath", "", 0, 1, &breath };
        p[i++] = { "warmth", "", 0, 1, &warmth };
        p[i++] = { "vibrato", "", 0, 1, &vibrato };
        p[i++] = { "inharm", "", 0, 1, &inharmCtrl };
        p[i++] = { "brassiness", "", 0, 1, &brassCtrl };
        p[i++] = { "matterB", "", 0, 1, &matterB };
        p[i++] = { "driveB", "", 0, 1, &driveB };
        p[i++] = { "unison", "", 0, 1, &unisonCtrl };
        p[i++] = { "strike", "", 0, 1, &strikeCtrl };
        p[i++] = { "coreA", "", 0, 11, &coreA };
        p[i++] = { "coreB", "", 0, 11, &coreB };
        p[i++] = { "couple", "", 0, 4, &couple };
        p[i++] = { "pcmA", "", -1, 4096, &pcmA };
        p[i++] = { "pcmB", "", -1, 4096, &pcmB };
        p[i++] = { "pcmStart", "", 0, 1, &pcmStart };
        p[i++] = { "pcmLoop", "", 0, 1, &pcmLoop };
        p[i++] = { "pcmRev", "", 0, 1, &pcmRev };
        p[i++] = { "busIn", "", 0, 12, &busIn };
        p[i++] = { "busFx", "", 0, 1, &busFx };
        p[i++] = { "cubeIdx", "", 0, 255, &cubeIdx };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "attack", "s", 0.0005, 20.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 30.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 30.0, &env.release };
        p[i++] = { "velSens", "", 0, 1, &velSens };
        return i;
    }
};

// ---------------------------------------------------------------- Shared PlayerNet Coarticulation Exciter
// Uses ROLE_BRASS / ROLE_WIND / ROLE_BOW / ROLE_VOX 100 Hz int8 GRU to generate expressive
// breath/lip/bow excitation effort into physical resonators (bore, tube, string, tract, plate) or bus.
struct PlayerExciter : Exciter {
    double sr = 48000, hz = 261.63, age = 0, ph = 0, drive = 1;
    double role = 1, pressure = 0.85, embouchure = 0.5, vibrato = 0.2, level = 0.85;
    double curPitch = 1, curBright = 0.5, curAir = 0.1, curAmp = 1;
    int frameCount = 0, frameLen = 480;
    bool held = false;
    uint32_t rng = 0x13579BDFu;
    Adsr env;
    pnet::Runner runner;
    double released = 0, lastHz = 0, interval = 0, rocking = 0;
    bool joined = false;

    const char* name() const override { return "player"; }
    bool bowing() const { return std::lround(role) == pnet::ROLE_BOW; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override {
        sr = s > 1000 ? s : 48000;
        frameLen = std::max(64, int(std::lround(sr * 0.01)));
        frameCount = 0; age = 0; ph = 0; held = false;
        env.prepare(sr); runner.reset();
        released = lastHz = interval = rocking = 0;
        joined = false;
        if (bowing()) rng = 0x13579BDFu;
    }
    void tune(double f) override { hz = std::clamp(f, 20.0, 6000.0); }
    void stepControl() {
        const int r = std::clamp(int(std::lround(role)), 0, 3);
        const pnet::Model* m = pnet::registry().get(pnet::Role(r));
        const float midiN = float(std::clamp((69.0 + 12.0 * s88m::log2(std::max(20.0, hz) / 440.0) - 24.0) / 72.0, 0.0, 1.0));
        if (m && m->loaded && m->inDim >= 8 && m->outDim >= 6) {
            float x[pnet::MAX_IN] = {};
            // Same order and units as makeInstrumentPlayerSequences.
            if (r == pnet::ROLE_BOW) {
                x[0] = held;
                x[1] = joined;
                x[2] = float(interval);
                x[3] = float(std::clamp((72 * midiN - 24) / 36, 0.f, 1.f));
                x[4] = float(std::min(1., drive));
                x[5] = float(std::min(1., pressure));
                x[6] = float(std::min(1., age));
                x[7] = float(std::min(1., released * 5));
                runner.step(*m, x);
                curAmp = std::clamp(double(runner.y[0]), 0., 1.);
                curBright = std::clamp(.3 * runner.y[2] + .12 * runner.y[1], .05, .5);
                curAir = std::clamp(double(runner.y[3]), 0., 1.);
                curPitch = s88m::exp2(std::clamp(double(runner.y[4]), -.12, .12)
                                      * s88m::exp(-age * 22) / 12);
                rocking = std::clamp(double(runner.y[5]), 0., 1.);
                return;
            }
            x[0] = midiN; x[1] = float(drive * pressure); x[2] = float(std::min(1.0, age / 1.0));
            x[3] = held ? 1.f : 0.f; x[4] = float(embouchure); x[5] = float(vibrato);
            x[6] = float(s88m::exp(-age * 18.0)); x[7] = float(pressure);
            runner.step(*m, x);
            curAmp = std::clamp(double(runner.y[0]), 0.1, 1.5);
            curPitch = s88m::pow(2.0, double(runner.y[1]) / 12.0);
            curBright = std::clamp(double(runner.y[2]), 0.05, 1.0);
            curAir = std::clamp(double(runner.y[3]), 0.0, 0.6);
        } else {
            curAmp = 1.0; curPitch = 1.0; curBright = embouchure; curAir = 0.08;
        }
    }
    void on(double d) override {
        drive = std::clamp(d, 0.1, 1.5);
        joined = bowing() && lastHz > 0 && (held || released < .03);
        interval = joined ? std::clamp(s88m::log2(hz / lastHz), -.58, .58) : 0;
        lastHz = hz;
        released = age = 0;
        frameCount = 0;
        held = true;
        if (!joined) { ph = 0; runner.reset(); }
        env.on(); stepControl();
    }
    void off() override { held = false; env.off(); }
    double effortNow() override {
        const double e = env.tick();
        if (!held) released += 1 / sr;
        if (e <= 0) return 0;
        if (++frameCount >= frameLen) { frameCount = 0; stepControl(); }
        age += 1.0 / sr;
        const double wave = s88m::sin(2.0 * PI * 5.2 * age) * vibrato;
        const double vib = bowing() ? wave * .12 * rocking * std::clamp((age - .22) * 3, 0., 1.)
                                    : wave * 0.2 * std::min(1.0, age * 2.5);
        const double f = std::clamp(hz * curPitch * s88m::pow(2.0, vib / 12.0), 16.0, sr * 0.44);
        const double dt = f / sr;
        ph += dt; if (ph >= 1.0) ph -= 1.0;
        // Blend rich asymmetric reed/lip pulse with sinusoidal fundamental + expressive breath noise
        const double saw = 2.0 * ph - 1.0 - polyBlep(ph, dt);
        const double sinv = s88m::sin(2.0 * PI * ph);
        rng = rng * 1664525u + 1013904223u;
        const double nz = double(int32_t(rng)) * (1.0 / 2147483648.0);
        const double contact = bowing() ? (held && !joined ? .09 * std::max(0., 1 - 12 * age) : 0.) : 1.;
        const double sig = (1.0 - curBright) * sinv + curBright * saw + contact * curAir * nz;
        return sig * curAmp * e * level * drive * pressure;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "role", "", 0, 3, &role };
        p[i++] = { "pressure", "", 0.1, 2.0, &pressure };
        p[i++] = { "embouchure", "", 0, 1, &embouchure };
        p[i++] = { "vibrato", "", 0, 1, &vibrato };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "attack", "s", 0.001, 3.0, &env.attack };
        p[i++] = { "decay", "s", 0.005, 5.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.005, 5.0, &env.release };
        return i;
    }
};

// ---------------------------------------------------------------- 4-Pole ZDF Ladder Filter (Radiator, cached coeff)
struct LadderFilter : Radiator {
    double sr = 48000, hz = 261.63, s[4] = {};
    double cutoff = 1800, res = 0.25, drive = 1.2, envAmt = 2.0, envDecay = 0.25, keyTrack = 0.5;
    double fEnv = 0, envMul = 1.0, vel = 1;
    double kt = 1.0, lastCut = -1, lastRes = -1, lastKt = -1, lastHz = -1;
    double G = 0, G2 = 0, G3 = 0, G4 = 0, inv1g = 1, k = 0;
    int subCnt = 0;

    static inline double fastTan(double x) {
        if (x > 1.32) x = 1.32;
        const double x2 = x * x;
        return x * (15.0 - x2) / (15.0 - 6.0 * x2);
    }
    void prepare(double r) override { sr = r > 1000 ? r : 48000; s[0] = s[1] = s[2] = s[3] = 0; fEnv = 0; subCnt = 0; lastCut = -1; }
    void noteOn(double f, double v) override {
        hz = std::clamp(f, 20.0, 12000.0); vel = std::clamp(v, 0.0, 1.5); fEnv = 1.0;
        envMul = s88m::exp(-4.6 * 16.0 / (std::max(0.003, envDecay) * sr));
        kt = s88m::pow(hz / 261.63, keyTrack); lastHz = hz; lastKt = keyTrack; lastCut = -1; subCnt = 16;
    }
    double run(double in) override {
        if (++subCnt >= 16 || lastCut < 0) {
            subCnt = 0;
            if (fEnv > 1e-4) fEnv *= envMul; else fEnv = 0;
            if (hz != lastHz || keyTrack != lastKt) { kt = s88m::pow(hz / 261.63, keyTrack); lastHz = hz; lastKt = keyTrack; lastCut = -1; }
            if (fEnv > 1e-4 || cutoff != lastCut || res != lastRes) {
                lastCut = cutoff; lastRes = res;
                const double fc = std::clamp(cutoff * kt * (fEnv > 1e-4 ? s88m::pow(2.0, envAmt * fEnv * (0.4 + 0.6 * vel)) : 1.0), 24.0, sr * 0.42);
                const double g = fastTan(PI * fc / sr);
                inv1g = 1.0 / (1.0 + g);
                G = g * inv1g;
                G2 = G * G; G3 = G2 * G; G4 = G2 * G2;
                k = std::clamp(res, 0.0, 0.98) * 3.8;
            }
        }
        const double S = (G3 * s[0] + G2 * s[1] + G * s[2] + s[3]) * inv1g;
        const double x = double(pnet::fastTanh(float(in * drive)));
        double u = double(pnet::fastTanh(float((x - k * S) / (1.0 + k * G4))));
        for (int i = 0; i < 4; ++i) {
            const double v = (u - s[i]) * G;
            const double y = v + s[i];
            s[i] = y + v;
            u = y;
        }
        return u * (1.0 + 0.35 * k);
    }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "cutoff", "Hz", 24, 18000, &cutoff };
        p[i++] = { "res", "", 0, 0.98, &res };
        p[i++] = { "drive", "", 0.5, 8.0, &drive };
        p[i++] = { "envAmt", "oct", -4, 6, &envAmt };
        p[i++] = { "envDecay", "s", 0.003, 5.0, &envDecay };
        p[i++] = { "keyTrack", "", 0, 1, &keyTrack };
        return i;
    }
};

// ---------------------------------------------------------------- Cytomic ZDF State-Variable Filter (Radiator, cached coeff)
// mode: 0=LP, 1=BP, 2=HP, 3=Notch
struct SvfFilter : Radiator {
    double sr = 48000, hz = 261.63, ic1 = 0, ic2 = 0;
    double mode = 0, cutoff = 2400, res = 0.2, drive = 1.0, envAmt = 1.5, envDecay = 0.25, keyTrack = 0.3;
    double fEnv = 0, envMul = 1.0, vel = 1;
    double kt = 1.0, lastCut = -1, lastRes = -1, lastKt = -1, lastHz = -1;
    double k = 1.6, a1 = 0, a2 = 0, a3 = 0;
    int subCnt = 0;

    void prepare(double r) override { sr = r > 1000 ? r : 48000; ic1 = ic2 = 0; fEnv = 0; subCnt = 0; lastCut = -1; }
    void noteOn(double f, double v) override {
        hz = std::clamp(f, 20.0, 12000.0); vel = std::clamp(v, 0.0, 1.5); fEnv = 1.0;
        envMul = s88m::exp(-4.6 * 16.0 / (std::max(0.003, envDecay) * sr));
        kt = s88m::pow(hz / 261.63, keyTrack); lastHz = hz; lastKt = keyTrack; lastCut = -1; subCnt = 16;
    }
    double run(double in) override {
        const int m = std::clamp(int(std::lround(mode)), 0, 3);
        // Zero-cost bypass when filter is wide open, clean, low-res, and envelope has settled
        if (m == 0 && cutoff >= 13500.0 && res <= 0.15 && fEnv <= 1e-4 && drive <= 1.05) return in;
        if (++subCnt >= 16 || lastCut < 0) {
            subCnt = 0;
            if (fEnv > 1e-4) fEnv *= envMul; else fEnv = 0;
            if (hz != lastHz || keyTrack != lastKt) { kt = s88m::pow(hz / 261.63, keyTrack); lastHz = hz; lastKt = keyTrack; lastCut = -1; }
            if (fEnv > 1e-4 || cutoff != lastCut || res != lastRes) {
                lastCut = cutoff; lastRes = res;
                const double fc = std::clamp(cutoff * kt * (fEnv > 1e-4 ? s88m::pow(2.0, envAmt * fEnv * (0.4 + 0.6 * vel)) : 1.0), 24.0, sr * 0.44);
                const double g = LadderFilter::fastTan(PI * fc / sr);
                k = 2.0 - 1.92 * std::clamp(res, 0.0, 0.98);
                a1 = 1.0 / (1.0 + g * (g + k));
                a2 = g * a1;
                a3 = g * a2;
            }
        }
        const double v0 = (drive <= 1.02 && std::fabs(in) < 0.8) ? in : double(pnet::fastTanh(float(in * drive)));
        const double v3 = v0 - ic2;
        const double v1 = a1 * ic1 + a2 * v3;
        const double v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2.0 * v1 - ic1;
        ic2 = 2.0 * v2 - ic2;
        if (m == 0) return v2;
        if (m == 1) return v1;
        if (m == 2) return v0 - k * v1 - v2;
        return v0 - k * v1;
    }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "mode", "", 0, 3, &mode };
        p[i++] = { "cutoff", "Hz", 24, 18000, &cutoff };
        p[i++] = { "res", "", 0, 0.98, &res };
        p[i++] = { "drive", "", 0.5, 6.0, &drive };
        p[i++] = { "envAmt", "oct", -4, 6, &envAmt };
        p[i++] = { "envDecay", "s", 0.003, 5.0, &envDecay };
        p[i++] = { "keyTrack", "", 0, 1, &keyTrack };
        return i;
    }
};

// ---------------------------------------------------------------- West-Coast Wavefolder (Radiator)
struct WaveFolder : Radiator {
    double sr = 48000, drive = 2.5, bias = 0.0, mix = 0.8, tone = 9000, lpZ = 0;
    void prepare(double r) override { sr = r > 1000 ? r : 48000; lpZ = 0; }
    double run(double in) override {
        const double folded = s88m::sin((in * drive + bias) * (PI * 0.5));
        const double y = in * (1.0 - mix) + folded * mix;
        const double a = 1.0 - s88m::exp(-2.0 * PI * std::clamp(tone, 150.0, sr * 0.44) / sr);
        lpZ += a * (y - lpZ);
        return lpZ;
    }
    int params(Param* p) override {
        p[0] = { "drive", "", 0.5, 14.0, &drive };
        p[1] = { "bias", "", -1.0, 1.0, &bias };
        p[2] = { "mix", "", 0, 1, &mix };
        p[3] = { "tone", "Hz", 150, 18000, &tone };
        return 4;
    }
};

// ---------------------------------------------------------------- 3-Tap BBD Ensemble Chorus (Radiator, float + FastLut)
struct EnsembleChorus : Radiator {
    static constexpr int BUF = 2048;
    double sr = 48000, depth = 0.5, rate = 0.7, mix = 0.45;
    double ph[3] = { 0.0, 0.3333, 0.6667 };
    float buf[BUF] = {};
    int wp = 0, subCnt = 0;
    float dCur[3] = { 336.f, 336.f, 336.f };
    void prepare(double r) override {
        sr = r > 1000 ? r : 48000;
        std::memset(buf, 0, sizeof(buf));
        wp = 0; subCnt = 8; ph[0] = 0.0; ph[1] = 0.3333; ph[2] = 0.6667;
    }
    double run(double in) override {
        if (mix <= 0.002) return in;
        const float xf = float(in);
        buf[wp] = xf;
        if (++subCnt >= 8) {
            subCnt = 0;
            const pnet::FastLut& L = pnet::lut();
            const double baseMs = 7.0, modMs = 4.5 * depth;
            const double stepScale = 8.0 / sr;
            for (int t = 0; t < 3; ++t) {
                ph[t] += rate * (1.0 + 0.13 * t) * stepScale;
                if (ph[t] >= 1.0) ph[t] -= 1.0;
                dCur[t] = float(std::clamp((baseMs + modMs * double(L.fastSin01(ph[t]))) * 0.001 * sr, 2.0, double(BUF - 3)));
            }
        }
        float wet = 0.f;
        for (int t = 0; t < 3; ++t) {
            const float rp = float(wp) - dCur[t];
            const int ri = int(rp) - (rp < 0.f ? 1 : 0);
            const float fr = rp - float(ri);
            const int i0 = ri & (BUF - 1);
            const int i1 = (ri + 1) & (BUF - 1);
            wet += buf[i0] + (buf[i1] - buf[i0]) * fr;
        }
        wp = (wp + 1) & (BUF - 1);
        return double(xf * float(1.0 - mix * 0.5) + (wet * (1.0f / 3.0f)) * float(mix));
    }
    int params(Param* p) override {
        p[0] = { "depth", "", 0, 1, &depth };
        p[1] = { "rate", "Hz", 0.05, 8.0, &rate };
        p[2] = { "mix", "", 0, 1, &mix };
        return 3;
    }
};

} // namespace port
} // namespace s88
