// SYNTH & NEURAL-DDSP PARTS FOR BUILT v2 (docs/NEXT-PLAN.md Phase 4):
// Electronic oscillators, analog filters, wavefolders, chorus, Neural-DDSP voices,
// and shared 100 Hz PlayerNet exciters that plug directly into Instrument.h's
// Port/Exciter/Radiator graph alongside every physical resonator (string, board,
// bore, tract, plate, drum, bar) — enabling classic multi-oscillator synths,
// full General MIDI 128 + Channel 10 drum kits, and electro-acoustic hybrids.
//
// Real-time guarantees: zero heap allocation after prepare(), bounded work per sample,
// deterministic PRNG, finite clamping against blow-ups.
#pragma once
#include "PlayerNet.h"
#include "PortNet.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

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
            const double k = std::exp(-4.6 / (d * sr));
            val = sustain + (val - sustain) * k;
            if (std::fabs(val - sustain) < 1e-4) { val = sustain; st = Sustain; }
            return val;
        }
        case Sustain: return sustain;
        case Release: {
            const double r = std::max(0.002, release);
            const double k = std::exp(-5.5 / (r * sr));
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
        if (pEnv > 1e-4 && std::fabs(pitchEnv) > 1e-4) pEnv *= std::exp(-4.6 / (std::max(0.002, pitchDecay) * sr));
        else pEnv = 0;
        const double f = std::clamp(hz * std::pow(2.0, (detune / 1200.0) + (pitchEnv * pEnv / 12.0)), 4.0, sr * 0.45);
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
            y = std::sin(2.0 * PI * ph);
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
        p[i++] = { "attack", "s", 0.0005, 5.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 10.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 10.0, &env.release };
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
            const double f = std::clamp(hz * std::pow(2.0, (OFF[i] * detune) / 1200.0), 4.0, sr * 0.45);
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
        p[i++] = { "attack", "s", 0.0005, 5.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 10.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 10.0, &env.release };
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
        const double k = std::exp(-4.6 / (std::max(0.003, indexDecay) * sr));
        mEnv = indexSus + (mEnv - indexSus) * k;
        const double fc = std::clamp(hz * std::pow(2.0, detune / 1200.0), 4.0, sr * 0.45);
        const double fm = std::clamp(fc * ratio, 1.0, sr * 0.45);
        phM += fm / sr; if (phM >= 1.0) phM -= 1.0;
        const double mod = std::sin(2.0 * PI * phM + feedback * 2.5 * lastM);
        lastM = mod;
        phC += fc / sr; if (phC >= 1.0) phC -= 1.0;
        const double y = std::sin(2.0 * PI * phC + index * mEnv * drive * mod);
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
        p[i++] = { "attack", "s", 0.0005, 5.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 10.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 10.0, &env.release };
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
        const double lpA = 1.0 - std::exp(-2.0 * PI * std::clamp(tone, 60.0, sr * 0.44) / sr);
        lpZ += lpA * (x - lpZ);
        const double hpR = std::exp(-2.0 * PI * std::clamp(hp, 10.0, sr * 0.4) / sr);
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
        p[i++] = { "attack", "s", 0.0005, 5.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 10.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 10.0, &env.release };
        p[i++] = { "velSens", "", 0, 1, &velSens };
        return i;
    }
};

// ---------------------------------------------------------------- Neural-DDSP Voice (Exciter)
// Driven at 100 Hz by PlayerNet (ROLE_DDSP, ui/cards/ddsp-gm.bin) + zero-aliasing recurrence
// harmonic bank + 3 formant resonances + colored noise residual. Works standalone or coupled
// into any physical resonator!
struct DdspExciter : Exciter {
    double sr = 48000, hz = 261.63, age = 0, drive = 1;
    double program = 0, bright = 0.5, breath = 0.12, warmth = 0.5, vibrato = 0.15, level = 0.9, velSens = 0.75;
    int frameCount = 0, frameLen = 480;
    bool held = false;
    Adsr env;
    pnet::Runner runner;
    pnet::DdspVoice voice;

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
        voice.prepare(sr);
    }
    void tune(double f) override { hz = std::clamp(f, 20.0, 8000.0); }
    void stepControl(bool snap) {
        const float midiNorm = float(std::clamp((69.0 + 12.0 * std::log2(std::max(20.0, hz) / 440.0) - 24.0) / 72.0, 0.0, 1.0));
        const float progNorm = float(std::clamp(program / 127.0, 0.0, 1.0));
        const float famNorm = float(std::clamp(std::floor(program / 8.0) / 15.0, 0.0, 1.0));
        const float ageNorm = float(std::min(1.0, age / 1.5));
        const int fam = std::clamp(int(program) / 8, 0, 15);
        const pnet::Model* famM = pnet::registry().get(pnet::Role(pnet::ROLE_DDSP_FAM0 + fam));
        const pnet::Model* m = famM ? famM : pnet::registry().get(pnet::ROLE_DDSP);
        pnet::DdspParams p;
        // Expressive delayed vibrato (slightly rate-modulated so it doesn't sound like a robotic LFO)
        const double vibRate = 5.15 + 0.35 * std::sin(2.0 * PI * 0.43 * age);
        const double vib = vibrato > 0.01 && age > 0.16
            ? std::sin(2.0 * PI * vibRate * age) * vibrato * 0.24 * std::min(1.0, (age - 0.16) * 2.6) : 0.0;
        // Subtle natural onset pitch bloom for bowed/blown/vocal families (strings, ensemble, brass, reed, pipe)
        const bool windOrBow = (fam >= 5 && fam <= 9);
        const double onsetScoop = (windOrBow && age < 0.09) ? -0.14 * (1.0 - age / 0.09) : 0.0;
        p.f0 = float(hz * std::pow(2.0, (vib + onsetScoop) / 12.0));
        p.amp = 1.0f;

        if (m && m->loaded && m->inDim >= 10 && m->outDim >= 28) {
            // Neural-DDSP v2: real-audio-trained 16 Bark harmonic bands + 8 Bark residual noise bands
            float x[pnet::MAX_IN] = {};
            const double sub = std::clamp(program - double(fam * 8), 0.0, 7.999);
            const double a1 = 2.0 * PI * sub / 8.0;
            const double a2 = 4.0 * PI * sub / 8.0;
            x[0] = progNorm; x[1] = famM ? float(sub / 7.0) : famNorm; x[2] = midiNorm; x[3] = float(drive);
            x[4] = ageNorm; x[5] = held ? 1.f : 0.f;
            x[6] = float(bright); x[7] = float(breath); x[8] = float(warmth); x[9] = float(vibrato);
            if (famM && m->inDim == 14) {
                x[10] = float(std::sin(a1)); x[11] = float(std::cos(a1));
                x[12] = float(std::sin(a2)); x[13] = float(std::cos(a2));
            } else if (m->inDim >= 30) {
                // Orthogonal 16-family one-hot + 4D sub-program Fourier features prevent family smearing
                x[10 + fam] = 1.f;
                x[26] = float(std::sin(a1)); x[27] = float(std::cos(a1));
                x[28] = float(std::sin(a2)); x[29] = float(std::cos(a2));
            }
            runner.step(*m, x);
            p.useBands = true;
            for (int b = 0; b < pnet::DDSP_H_BANDS; ++b) {
                // Warmth gently boosts low-mid body bands (0..4) and eases upper harshness
                const float wBoost = (b < 5) ? float(warmth - 0.5) * 4.5f : (b > 11 ? float(0.5 - warmth) * 3.0f : 0.f);
                p.hBandDb[b] = std::clamp(runner.y[b] + wBoost, -58.f, 2.f);
            }
            for (int b = 0; b < pnet::DDSP_N_BANDS; ++b) {
                p.nBandDb[b] = std::clamp(runner.y[16 + b], -66.f, -2.f);
            }
            p.amp = std::clamp(runner.y[24], 0.04f, 1.35f);
            p.oddEven = std::clamp(runner.y[25], 0.05f, 0.95f);
            p.aperiodicity = std::clamp(runner.y[26] * (0.65f + 0.7f * float(breath)), 0.03f, 0.85f);
            p.bodyMix = std::clamp(runner.y[27] * (0.75f + 0.5f * float(warmth)), 0.05f, 0.55f);
            p.brightTrimDb = float(bright - 0.5) * 10.f + float(drive - 0.75) * 3.5f;
            p.noiseAmp = std::clamp(0.45f + 1.45f * float(breath), 0.15f, 2.4f);
            p.noisePulse = windOrBow ? 0.35f : 0.15f;
            p.formantOverlay = 0.f;
        } else if (m && m->loaded && m->inDim >= 10 && m->outDim >= 9) {
            // Backward-compatible 9-output card fallback
            float x[pnet::MAX_IN] = {};
            x[0] = progNorm; x[1] = famNorm; x[2] = midiNorm; x[3] = float(drive);
            x[4] = ageNorm; x[5] = held ? 1.f : 0.f;
            x[6] = float(bright); x[7] = float(breath); x[8] = float(warmth); x[9] = float(vibrato);
            runner.step(*m, x);
            p.useBands = false;
            p.tilt = std::clamp(runner.y[0] - float(bright - 0.5) * 0.8f + float(warmth - 0.5) * 0.5f, 0.55f, 3.2f);
            p.oddEven = std::clamp(0.5f + 0.5f * runner.y[1], 0.05f, 0.95f);
            p.f[0] = std::clamp(runner.y[2] * (0.75f + 0.5f * float(bright)), 180.f, 2200.f);
            p.f[1] = std::clamp(runner.y[3] * (0.75f + 0.5f * float(bright)), 500.f, 4500.f);
            p.f[2] = std::clamp(runner.y[4], 1500.f, 6500.f);
            p.bw[0] = std::clamp(p.f[0] / std::max(1.5f, runner.y[5]), 55.f, 350.f);
            p.bw[1] = std::clamp(p.f[1] / std::max(2.0f, runner.y[6]), 70.f, 450.f);
            p.bw[2] = 240.f;
            p.formantMix = 0.72f;
            p.noiseAmp = std::clamp(runner.y[7] * (0.4f + 1.4f * float(breath)), 0.f, 0.6f);
            p.noiseHz = std::clamp(runner.y[8], 600.f, 9000.f);
        } else {
            // Deterministic analytic fallback if ddsp-gm.bin card is not yet loaded
            p.useBands = false;
            p.tilt = std::clamp(float(2.1 - 1.2 * bright + 0.5 * warmth - (fam == 7 || fam == 10 ? 0.35 : 0.0)), 0.55f, 3.2f);
            p.oddEven = (fam == 8 || fam == 9) ? 0.22f : (fam == 2 ? 0.72f : 0.5f);
            p.f[0] = float(320.0 + 480.0 * famNorm);
            p.f[1] = float(1100.0 + 1600.0 * bright);
            p.f[2] = float(2600.0 + 900.0 * bright);
            p.bw[0] = float(120.0 - 40.0 * warmth);
            p.bw[1] = 160.f; p.bw[2] = 260.f;
            p.formantMix = 0.7f;
            p.noiseAmp = float(breath * (0.25 + 0.6 * std::exp(-age * 10.0)));
            p.noiseHz = float(1800.0 + 4000.0 * bright);
        }
        voice.setFrame(p, snap);
    }
    void on(double d) override {
        drive = (1.0 - velSens) + velSens * std::clamp(d, 0.0, 1.5);
        age = 0; frameCount = 0; held = true;
        runner.reset();
        env.on();
        stepControl(true);
    }
    void off() override { held = false; env.off(); }
    double effortNow() override {
        const double e = env.tick();
        if (e <= 0) return 0;
        if (++frameCount >= frameLen) { frameCount = 0; stepControl(false); }
        age += 1.0 / sr;
        return double(voice.tick()) * e * level * drive;
    }
    double solve(const Drive&) override { return effortNow(); }
    double energy() const override { return 0; }
    double sourceWork() const override { return 0; }
    int params(Param* p) override {
        int i = 0;
        p[i++] = { "program", "", 0, 127, &program };
        p[i++] = { "bright", "", 0, 1, &bright };
        p[i++] = { "breath", "", 0, 1, &breath };
        p[i++] = { "warmth", "", 0, 1, &warmth };
        p[i++] = { "vibrato", "", 0, 1, &vibrato };
        p[i++] = { "level", "", 0, 4, &level };
        p[i++] = { "attack", "s", 0.0005, 5.0, &env.attack };
        p[i++] = { "decay", "s", 0.002, 10.0, &env.decay };
        p[i++] = { "sustain", "", 0, 1, &env.sustain };
        p[i++] = { "release", "s", 0.002, 10.0, &env.release };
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

    const char* name() const override { return "player"; }
    Domain domain() const override { return Domain::Mech; }
    End end() const override { return End::Open; }
    double Ydesign() const override { return 1.0; }
    bool explicitEffort() const override { return true; }

    void prepare(double s) override {
        sr = s > 1000 ? s : 48000;
        frameLen = std::max(64, int(std::lround(sr * 0.01)));
        frameCount = 0; age = 0; ph = 0; held = false;
        env.prepare(sr); runner.reset();
    }
    void tune(double f) override { hz = std::clamp(f, 20.0, 6000.0); }
    void stepControl() {
        const int r = std::clamp(int(std::lround(role)), 0, 3);
        const pnet::Model* m = pnet::registry().get(pnet::Role(r));
        const float midiN = float(std::clamp((69.0 + 12.0 * std::log2(std::max(20.0, hz) / 440.0) - 24.0) / 72.0, 0.0, 1.0));
        if (m && m->loaded && m->inDim >= 8 && m->outDim >= 6) {
            float x[pnet::MAX_IN] = {};
            x[0] = midiN; x[1] = float(drive * pressure); x[2] = float(std::min(1.0, age / 1.0));
            x[3] = held ? 1.f : 0.f; x[4] = float(embouchure); x[5] = float(vibrato);
            x[6] = float(std::exp(-age * 18.0)); x[7] = float(pressure);
            runner.step(*m, x);
            curAmp = std::clamp(double(runner.y[0]), 0.1, 1.5);
            curPitch = std::pow(2.0, double(runner.y[1]) / 12.0);
            curBright = std::clamp(double(runner.y[2]), 0.05, 1.0);
            curAir = std::clamp(double(runner.y[3]), 0.0, 0.6);
        } else {
            curAmp = 1.0; curPitch = 1.0; curBright = embouchure; curAir = 0.08;
        }
    }
    void on(double d) override {
        drive = std::clamp(d, 0.1, 1.5);
        age = 0; frameCount = 0; ph = 0; held = true;
        runner.reset(); env.on(); stepControl();
    }
    void off() override { held = false; env.off(); }
    double effortNow() override {
        const double e = env.tick();
        if (e <= 0) return 0;
        if (++frameCount >= frameLen) { frameCount = 0; stepControl(); }
        age += 1.0 / sr;
        const double vib = std::sin(2.0 * PI * 5.2 * age) * vibrato * 0.2 * std::min(1.0, age * 2.5);
        const double f = std::clamp(hz * curPitch * std::pow(2.0, vib / 12.0), 16.0, sr * 0.44);
        const double dt = f / sr;
        ph += dt; if (ph >= 1.0) ph -= 1.0;
        // Blend rich asymmetric reed/lip pulse with sinusoidal fundamental + expressive breath noise
        const double saw = 2.0 * ph - 1.0 - polyBlep(ph, dt);
        const double sinv = std::sin(2.0 * PI * ph);
        rng = rng * 1664525u + 1013904223u;
        const double nz = double(int32_t(rng)) * (1.0 / 2147483648.0);
        const double sig = (1.0 - curBright) * sinv + curBright * saw + curAir * nz;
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

// ---------------------------------------------------------------- 4-Pole ZDF Ladder Filter (Radiator)
struct LadderFilter : Radiator {
    double sr = 48000, hz = 261.63, s[4] = {};
    double cutoff = 1800, res = 0.25, drive = 1.2, envAmt = 2.0, envDecay = 0.25, keyTrack = 0.5;
    double fEnv = 0, vel = 1;

    void prepare(double r) override { sr = r > 1000 ? r : 48000; s[0] = s[1] = s[2] = s[3] = 0; fEnv = 0; }
    void noteOn(double f, double v) override { hz = std::clamp(f, 20.0, 12000.0); vel = std::clamp(v, 0.0, 1.5); fEnv = 1.0; }
    double run(double in) override {
        if (fEnv > 1e-4) fEnv *= std::exp(-4.6 / (std::max(0.003, envDecay) * sr));
        else fEnv = 0;
        const double kt = std::pow(hz / 261.63, keyTrack);
        const double fc = std::clamp(cutoff * kt * std::pow(2.0, envAmt * fEnv * (0.4 + 0.6 * vel)), 24.0, sr * 0.42);
        const double g = std::tan(PI * fc / sr);
        const double inv1g = 1.0 / (1.0 + g);
        const double G = g * inv1g;
        const double G2 = G * G, G3 = G2 * G, G4 = G2 * G2;
        const double k = std::clamp(res, 0.0, 0.98) * 3.8;
        const double S = (G3 * s[0] + G2 * s[1] + G * s[2] + s[3]) * inv1g;
        const double x = std::tanh(in * drive);
        double u = std::tanh((x - k * S) / (1.0 + k * G4));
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

// ---------------------------------------------------------------- Cytomic ZDF State-Variable Filter (Radiator)
// mode: 0=LP, 1=BP, 2=HP, 3=Notch
struct SvfFilter : Radiator {
    double sr = 48000, hz = 261.63, ic1 = 0, ic2 = 0;
    double mode = 0, cutoff = 2400, res = 0.2, drive = 1.0, envAmt = 1.5, envDecay = 0.25, keyTrack = 0.3;
    double fEnv = 0, vel = 1;

    void prepare(double r) override { sr = r > 1000 ? r : 48000; ic1 = ic2 = 0; fEnv = 0; }
    void noteOn(double f, double v) override { hz = std::clamp(f, 20.0, 12000.0); vel = std::clamp(v, 0.0, 1.5); fEnv = 1.0; }
    double run(double in) override {
        if (fEnv > 1e-4) fEnv *= std::exp(-4.6 / (std::max(0.003, envDecay) * sr));
        else fEnv = 0;
        const double kt = std::pow(hz / 261.63, keyTrack);
        const double fc = std::clamp(cutoff * kt * std::pow(2.0, envAmt * fEnv * (0.4 + 0.6 * vel)), 24.0, sr * 0.44);
        const double g = std::tan(PI * fc / sr);
        const double k = 2.0 - 1.92 * std::clamp(res, 0.0, 0.98);
        const double a1 = 1.0 / (1.0 + g * (g + k));
        const double a2 = g * a1;
        const double a3 = g * a2;
        const double v0 = std::tanh(in * drive);
        const double v3 = v0 - ic2;
        const double v1 = a1 * ic1 + a2 * v3;
        const double v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2.0 * v1 - ic1;
        ic2 = 2.0 * v2 - ic2;
        const int m = std::clamp(int(std::lround(mode)), 0, 3);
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
        const double folded = std::sin((in * drive + bias) * (PI * 0.5));
        const double y = in * (1.0 - mix) + folded * mix;
        const double a = 1.0 - std::exp(-2.0 * PI * std::clamp(tone, 150.0, sr * 0.44) / sr);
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

// ---------------------------------------------------------------- 3-Tap BBD Ensemble Chorus (Radiator)
struct EnsembleChorus : Radiator {
    static constexpr int BUF = 2048;
    double sr = 48000, depth = 0.5, rate = 0.7, mix = 0.45;
    double ph[3] = { 0.0, 0.3333, 0.6667 };
    double buf[BUF] = {};
    int wp = 0;
    void prepare(double r) override {
        sr = r > 1000 ? r : 48000;
        for (int i = 0; i < BUF; ++i) buf[i] = 0;
        wp = 0; ph[0] = 0.0; ph[1] = 0.3333; ph[2] = 0.6667;
    }
    double run(double in) override {
        buf[wp] = in;
        const double baseMs = 7.0, modMs = 4.5 * depth;
        double wet = 0;
        for (int t = 0; t < 3; ++t) {
            ph[t] += (rate * (1.0 + 0.13 * t)) / sr;
            if (ph[t] >= 1.0) ph[t] -= 1.0;
            const double dSamp = std::clamp((baseMs + modMs * std::sin(2.0 * PI * ph[t])) * 0.001 * sr, 2.0, double(BUF - 3));
            const double rp = double(wp) - dSamp;
            int i0 = int(std::floor(rp));
            const double fr = rp - double(i0);
            i0 = (i0 % BUF + BUF) % BUF;
            const int i1 = (i0 + 1) % BUF;
            wet += buf[i0] + (buf[i1] - buf[i0]) * fr;
        }
        wp = (wp + 1) & (BUF - 1);
        return in * (1.0 - mix * 0.5) + (wet * (1.0 / 3.0)) * mix;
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
