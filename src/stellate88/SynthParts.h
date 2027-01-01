// Oscillators, filters, wavefolders, chorus and the morphing voice for Instrument.h's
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
namespace kind { struct Model; }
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

// ---------------------------------------------------------------- The physical models, as a part
// The bridge keeps this file apart from Piano.cpp, Guitar.cpp, Brass.cpp, Reed.cpp and the fitted models: BuiltKind.cpp
// fills it in once, and a part of the kind "physical" plays any of them by its number.
struct PhysSlot {
    float buf[4096];
    alignas(16) unsigned char st[2048];
    const kind::Model* model = nullptr; // fixed at note-on, including family extensions
    int activeId = -1;
    bool alive = false;
};
struct PhysParams {
    int id = -1; // 0..3 Piano, 4..9 Guitar, 10..14 Brass, 15..18 Wind/Sax, 19..30 Drum Circuits
    double hz = 261.63, sr = 48000;
    uint32_t seed = 0;
    double age = 0;
    float variation = 0;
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

// One physical model, played from note-on to its own end. Its controls are read a hundred times a second.
struct PhysicalExciter : Exciter {
    static constexpr int MODELS = 75;
    double sr = 48000, hz = 261.63, age = 0;
    double model = 0, matter = 0, drive = 0.5, spread = 0.5, strike = 0.5, bright = 0.5, breath = 0.12, level = 0.9;
    double variation = 0, touch = 0; // a player's hand: how much no two notes are alike, and this note's share of it
    uint32_t hit = 0;
    double noteVel = 0.85;
    int frameCount = 0, frameLen = 480;
    bool held = false;
    PhysSlot slot {};

    int id() const { return std::clamp(int(std::lround(model)), 0, MODELS - 1); }
    static double gainOf(int id) {
        if (id <= 3) return 1.45;   // Piano
        if (id <= 9) return 1.35;   // Guitar / Bass
        if (id <= 14) return 1.10;  // Brass
        if (id >= 19 && id <= 30) {
            static constexpr double DRUM_GAIN[12] = {
                0.38, 0.37, 0.46, 0.46, 0.30, 0.35, 0.48, 0.42, 0.56, 0.48, 0.34, 0.40
            };
            return DRUM_GAIN[id - 19];
        }
        if (id >= 31 && id <= 38) return 0.95; // Fitted Acoustic Membrane Drums
        if (id >= 39 && id <= 42) return 2.40; // Fitted B20 Bronze Cymbals & Hats
        if (id >= 43 && id <= 45) return 1.15; // Electric pianos and clavkeys (StruckKeys.h)
        if (id >= 46 && id <= 48) return 0.64; // Fitted Organs (Pipe/B3/Combo)
        if (id >= 49 && id <= 51) return 0.78; // Fitted Bowed Strings (Violin/Cello/Chamber)
        if (id == 53 || id == 54) return 0.80; // Marimba and vibraphone (StruckKeys.h)
        if (id == 52) return 0.66;             // Fitted Flute
        return 1.20;                           // Wind / Sax
    }
    PhysParams now() const {
        PhysParams pp;
        pp.id = id();
        pp.hz = hz;
        pp.sr = sr;
        pp.vel = float(noteVel);
        pp.held = held;
        pp.p1 = float(std::clamp(matter, 0.0, 1.0));
        pp.p2 = float(std::clamp(drive, 0.0, 1.0));
        pp.p3 = float(std::clamp(spread, 0.0, 1.0));
        pp.p4 = float(std::clamp(strike, 0.0, 1.0));
        pp.p5 = float(std::clamp(bright, 0.0, 1.0));
        pp.p6 = float(std::clamp(breath, 0.0, 1.0));
        if (variation > 0) {
            pp.age = age;
            pp.seed = hit;
            pp.variation = float(variation);
            const double swell = s88m::sin(2 * PI * (1.2 + 0.4 * touch) * age)
                               + 0.55 * s88m::sin(2 * PI * (4.7 + touch) * age);
            // Small pressure changes as the player settles into the note.
            pp.p1 = std::clamp(pp.p1 + float(variation * (.046 * swell - .13 * s88m::exp(-age / .045))), 0.f, 1.f);
            pp.p4 = std::clamp(pp.p4 + float(.16 * touch), 0.f, 1.f);
        }
        return pp;
    }

    const char* name() const override { return "physical"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override {
        sr = s > 1000 ? s : 48000;
        frameLen = std::max(64, int(std::lround(sr * 0.01)));
        frameCount = 0; age = 0; held = false;
        slot.alive = false;
    }
    void tune(double f) override { hz = std::clamp(f, 20.0, 8000.0); }
    void on(double d) override {
        noteVel = std::clamp(d, 0.05, 1.0);
        age = 0; frameCount = 0; held = true;
        touch = variation * (double((hit * 2654435761u) >> 16) / 32768 - 1);
        if (physBridge().start) physBridge().start(slot, now());
    }
    void off() override {
        held = false;
        if (physBridge().block) physBridge().block(slot, now(), frameLen);
    }
    double effortNow() override { return effortMod(0.0, 0.0); }
    // extPm and extExc: what other operators send it, in radians and as a push
    double effortMod(double extPm, double extExc) override {
        const PhysBridge& br = physBridge();
        if (++frameCount >= frameLen) {
            frameCount = 0;
            if (br.block) br.block(slot, now(), frameLen);
        }
        age += 1.0 / sr;
        const float pm = float(extPm), push = float(extExc);
        const bool pushed = std::fabs(push) > 1e-6f, done = !br.done || br.done(slot);
        if (done && !pushed) return 0;
        double o = ((!done && br.tick) ? double(br.tick(slot)) * gainOf(id()) : 0.0) * level;
        if (std::fabs(pm) > 1e-4f) o = s88m::sin(o * 1.35 + double(pm) * 0.85) * 0.90;
        if (pushed) o += double(push) * 0.35 * level;
        return o;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "model", "", 0, MODELS - 1, &model };
        p[i++] = { "matter", "", 0, 1, &matter };
        p[i++] = { "drive", "", 0, 1, &drive };
        p[i++] = { "spread", "", 0, 1, &spread };
        p[i++] = { "strike", "", 0, 1, &strike };
        p[i++] = { "bright", "", 0, 1, &bright };
        p[i++] = { "breath", "", 0, 1, &breath };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "variation", "", 0, 1, &variation };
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
