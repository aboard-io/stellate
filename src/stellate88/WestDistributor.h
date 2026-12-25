// WEST DISTRIBUTOR — Native real-time C++17 West Coast quadraphonic DSP engine.
// Matches ui/west-distributor-dsp.js: 4 West Coast voices x 3 mixer inputs (12),
// 4 coupled vactrol LPGs, 4x5 spatial matrix (A..E folded to stereo + rear LP +
// spring reverb tank), 4x5 quincunx pots, 4 compass orbits, and 20 patchable leads.
// Zero audio-thread heap allocations; state/telemetry serialize via s88::Json.
// Two sides. The message side (JSON, the page's notes) works on state_ under mu_, and publishes a finished Live. The audio side
// (process, noteNow, stopNow) takes no lock: it picks up the newest Live, and what it works with is its own. The
// parameters (every number and switch of the State: only its cords are in a Live) and the power are single atomics, set from either side.
// A level that jumps gets there in a few milliseconds (EASE), so that no knob clicks.
#pragma once
#include "Maths.h"
#include "Json.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <mutex>
#include <string>

namespace s88 {

struct WestMotion { // where a West Distributor's dials, oscillators and noise are (the audio thread's)
    int ctrlCounter_ = 0;
    uint32_t rng_ = 0x19660828u;
    float driftPhase_ = 0.0f;
    float angle_[4] = { 0.6f, 2.1f, 3.8f, 5.1f };
    int quad_[4] = { 0, 1, 2, 3 };
    float lpg_[4] = { 0.5f, 0.4f, 0.5f, 0.3f };
    float flash_[4] = {};
    float pitch_[4] = { 48.0f, 55.0f, 63.0f, 43.0f };
    float hz_[4] = { 130.8f, 196.0f, 311.1f, 98.0f };
    float ph_[4][2] = {};
    float distGain_[4][5] = {};
};

class WestDistributor : private WestMotion {
public:
    struct Lead {
        int fromCh = 0;
        int fromOut = 0;
        int toKind = 0; // 0 = dist, 1 = mix
        int toCh = 0;
        int toIdx = 0;
    };

    struct State {
        bool running = true;
        std::string preset = "sf1966";
        std::string scale = "PENT";
        int rootMidi = 48;
        float master = 0.72f;
        float spring = 0.42f;
        float mixer[4][3] = {
            { 0.72f, 0.58f, 0.34f },
            { 0.54f, 0.42f, 0.48f },
            { 0.64f, 0.36f, 0.30f },
            { 0.24f, 0.44f, 0.46f },
        };
        bool inputMute[4][3] = {};
        float distLevel[4] = { 0.82f, 0.74f, 0.76f, 0.62f };
        float vsKnobs[4][5] = {
            { 0.92f, 0.85f, 0.82f, 0.88f, 0.45f },
            { 0.80f, 0.90f, 0.74f, 0.86f, 0.38f },
            { 0.88f, 0.76f, 0.92f, 0.78f, 0.55f },
            { 0.66f, 0.72f, 0.80f, 0.68f, 0.84f },
        };
        float compassX[4] = { -0.62f, 0.60f, 0.48f, -0.44f };
        float compassY[4] = { -0.44f, -0.48f, 0.56f, 0.48f };
        float rates[4] = { 0.22f, 0.16f, 0.34f, 0.11f };
        float matrixBias[4][5] = {
            { 0.10f, 0.00f, 0.00f, 0.00f, 0.15f },
            { 0.00f, 0.10f, 0.00f, 0.00f, 0.00f },
            { 0.00f, 0.00f, 0.12f, 0.00f, 0.20f },
            { 0.00f, 0.00f, 0.00f, 0.10f, 0.18f },
        };
        Lead leads[20];
        State() {
            for (int ch = 0; ch < 4; ++ch)
                for (int o = 0; o < 5; ++o)
                    leads[ch * 5 + o] = { ch, o, 0, ch, o };
        }
    };

    /** master, spring, four levels, four rates, 259 fold, 259 FM; the other mixer knobs, the twelve mutes, the twenty dials' knobs, the
        compasses' x and then their y, what always goes to each output, the root (a MIDI note), the scale (its place in SCALES), whether they turn */
    static constexpr int PARAMS = 85, FIRST = 12, MUTES = 22, DIALS = 34, ACROSS = 54, ALONG = 58, ALWAYS = 62, ROOT = 82, SCALE = 83, RUNNING = 84;
    static constexpr const char* SCALES[5] = { "PENT", "JUST", "DOR", "LYD", "CHR" };
    /** the parameter that a place in the state's JSON is, or -1: ["mixer", 1, 0] */
    static int paramAt(const Json& path) {
        const std::string k = path[0].str(); const int c = path[1].integer(0), o = path[2].integer(0);
        if (k == "master") return 0; if (k == "spring") return 1; if (k == "distLevel") return 2 + c; if (k == "rates") return 6 + c;
        if (k == "mixer") return c == 0 ? (o == 0 ? FIRST : 9 + o) : FIRST + 1 + (c - 1) * 3 + o;
        if (k == "inputMute") return MUTES + c * 3 + o; if (k == "vsKnobs") return DIALS + c * 5 + o; if (k == "matrixBias") return ALWAYS + c * 5 + o;
        if (k == "compass") return (path[2].str() == "x" ? ACROSS : ALONG) + c;
        return k == "rootMidi" ? ROOT : k == "scale" ? SCALE : k == "running" ? RUNNING : -1;
    }

    WestDistributor() {
        takeParams();
        publish();
    }

    void prepare(double sampleRate) {
        sr_ = std::max(8000.0, sampleRate);
        invSr_ = 1.0 / sr_;
        begin();
    }

    /** silent and back at the start, from the next process() on (any thread) */
    void reset() {
        activePower_.store(false, std::memory_order_relaxed);
        reset_.store(true, std::memory_order_release);
    }

    void setPower(bool on) { activePower_.store(on, std::memory_order_relaxed); } // (any thread)
    bool power() const { return activePower_.load(std::memory_order_relaxed); }

    void setParam(int index, float val) { // (any thread)
        if (index < 0 || index >= PARAMS) return;
        const bool xy = index >= ACROSS && index < ALWAYS;
        param_[index].store(index == ROOT ? std::clamp(val, 24.0f, 72.0f) : index == SCALE ? std::clamp(val, 0.0f, 4.0f) : std::clamp(val, xy ? -1.0f : 0.0f, 1.0f), std::memory_order_relaxed);
    }

    float getParam(int index) const { return index >= 0 && index < PARAMS ? param_[index].load(std::memory_order_relaxed) : 0.0f; }

    // Notes from the message side: each waits its turn, and is heard from the next process() on
    void strikeChannel(int ch, int midi = -1) {
        if (ch < 0 || ch > 3) return;
        Strike s;
        s.on[ch] = true;
        s.note[ch] = midi >= 0 && midi <= 127 ? midi : -1;
        push(s);
    }

    void noteOn(int midi, float vel) { push(strikeOf(midi, vel)); }

    // The audio thread's own: at once, so before the next sample that process() makes
    void noteNow(int midi, float vel) noexcept { settle(); strike(strikeOf(midi, vel)); }
    void stopNow() noexcept { activePower_.store(false, std::memory_order_relaxed); }

    void noteOff(int /*midi*/) {
        // Vactrol LPGs naturally ring out exponentially
    }

    /** a state, whole; WITHPOWER: whether it plays too, or that stays as it is */
    void loadStateJson(const std::string& jsonStr, bool withPower = true) {
        bool ok = false;
        const Json j = Json::parse(jsonStr, &ok);
        if (!ok || !j.isObject()) return;
        std::lock_guard<std::mutex> lk(mu_);
        giveParams(); // (what the state does not say stays as it is)
        if (withPower && j.has("power")) setPower(j["power"].num() != 0);
        if (j.has("running")) state_.running = j["running"].num() != 0;
        if (j.has("preset")) state_.preset = j["preset"].str(state_.preset);
        if (j.has("scale")) state_.scale = j["scale"].str(state_.scale);
        if (j.has("rootMidi")) state_.rootMidi = std::clamp(j["rootMidi"].integer(state_.rootMidi), 24, 72);
        if (j.has("master")) state_.master = std::clamp(float(j["master"].num()), 0.0f, 1.0f);
        if (j.has("spring")) state_.spring = std::clamp(float(j["spring"].num()), 0.0f, 1.0f);
        if (j.has("mixer") && j["mixer"].isArray()) {
            for (int ch = 0; ch < 4 && ch < int(j["mixer"].size()); ++ch)
                for (int k = 0; k < 3 && k < int(j["mixer"][ch].size()); ++k)
                    state_.mixer[ch][k] = std::clamp(float(j["mixer"][ch][k].num()), 0.0f, 1.0f);
        }
        if (j.has("inputMute") && j["inputMute"].isArray()) {
            for (int ch = 0; ch < 4 && ch < int(j["inputMute"].size()); ++ch)
                for (int k = 0; k < 3 && k < int(j["inputMute"][ch].size()); ++k)
                    state_.inputMute[ch][k] = j["inputMute"][ch][k].num() != 0;
        }
        if (j.has("distLevel") && j["distLevel"].isArray()) {
            for (int ch = 0; ch < 4 && ch < int(j["distLevel"].size()); ++ch)
                state_.distLevel[ch] = std::clamp(float(j["distLevel"][ch].num()), 0.0f, 1.0f);
        }
        if (j.has("vsKnobs") && j["vsKnobs"].isArray()) {
            for (int ch = 0; ch < 4 && ch < int(j["vsKnobs"].size()); ++ch)
                for (int q = 0; q < 5 && q < int(j["vsKnobs"][ch].size()); ++q)
                    state_.vsKnobs[ch][q] = std::clamp(float(j["vsKnobs"][ch][q].num()), 0.0f, 1.0f);
        }
        if (j.has("compass") && j["compass"].isArray()) {
            for (int ch = 0; ch < 4 && ch < int(j["compass"].size()); ++ch) {
                state_.compassX[ch] = std::clamp(float(j["compass"][ch]["x"].num()), -1.0f, 1.0f);
                state_.compassY[ch] = std::clamp(float(j["compass"][ch]["y"].num()), -1.0f, 1.0f);
            }
        }
        if (j.has("rates") && j["rates"].isArray()) {
            for (int ch = 0; ch < 4 && ch < int(j["rates"].size()); ++ch)
                state_.rates[ch] = std::clamp(float(j["rates"][ch].num()), 0.0f, 1.0f);
        }
        if (j.has("matrixBias") && j["matrixBias"].isArray()) {
            for (int ch = 0; ch < 4 && ch < int(j["matrixBias"].size()); ++ch)
                for (int o = 0; o < 5 && o < int(j["matrixBias"][ch].size()); ++o)
                    state_.matrixBias[ch][o] = std::clamp(float(j["matrixBias"][ch][o].num()), 0.0f, 1.0f);
        }
        if (j.has("leads") && j["leads"].isArray()) {
            for (int i = 0; i < 20 && i < int(j["leads"].size()); ++i) {
                const auto& ld = j["leads"][i];
                state_.leads[i].fromCh = std::clamp(ld["fromCh"].integer(i / 5), 0, 3);
                state_.leads[i].fromOut = std::clamp(ld["fromOut"].integer(i % 5), 0, 4);
                state_.leads[i].toKind = ld["toKind"].str() == "mix" ? 1 : 0;
                state_.leads[i].toCh = std::clamp(ld["toCh"].integer(i / 5), 0, 3);
                state_.leads[i].toIdx = std::clamp(ld["toIdx"].integer(i % 5), 0, 4);
            }
        }
        takeParams();
        publish();
    }

    std::string stateJson() {
        std::lock_guard<std::mutex> lk(mu_);
        giveParams();
        Json j = Json::object();
        j.set("power", power());
        j.set("running", state_.running);
        j.set("preset", state_.preset);
        j.set("scale", state_.scale);
        j.set("rootMidi", state_.rootMidi);
        j.set("master", double(state_.master));
        j.set("spring", double(state_.spring));
        Json mix = Json::array();
        Json mute = Json::array();
        Json dl = Json::array();
        Json vs = Json::array();
        Json comp = Json::array();
        Json rates = Json::array();
        Json mb = Json::array();
        for (int ch = 0; ch < 4; ++ch) {
            Json mr = Json::array(), mur = Json::array();
            for (int k = 0; k < 3; ++k) { mr.push(double(state_.mixer[ch][k])); mur.push(state_.inputMute[ch][k]); }
            mix.push(mr); mute.push(mur); dl.push(double(state_.distLevel[ch]));
            Json vr = Json::array(), mbr = Json::array();
            for (int o = 0; o < 5; ++o) { vr.push(double(state_.vsKnobs[ch][o])); mbr.push(double(state_.matrixBias[ch][o])); }
            vs.push(vr); mb.push(mbr);
            Json cp = Json::object(); cp.set("x", double(state_.compassX[ch])); cp.set("y", double(state_.compassY[ch]));
            comp.push(cp); rates.push(double(state_.rates[ch]));
        }
        Json lds = Json::array();
        for (int i = 0; i < 20; ++i) {
            Json ld = Json::object();
            ld.set("fromCh", state_.leads[i].fromCh);
            ld.set("fromOut", state_.leads[i].fromOut);
            ld.set("toKind", state_.leads[i].toKind == 1 ? "mix" : "dist");
            ld.set("toCh", state_.leads[i].toCh);
            ld.set("toIdx", state_.leads[i].toIdx);
            lds.push(ld);
        }
        j.set("mixer", mix); j.set("inputMute", mute); j.set("distLevel", dl);
        j.set("vsKnobs", vs); j.set("compass", comp); j.set("rates", rates);
        j.set("matrixBias", mb); j.set("leads", lds);
        return j.dump();
    }

    std::string telemetryJson() const {
        Json j = Json::object();
        j.set("power", activePower_.load(std::memory_order_relaxed));
        j.set("vu", double(telVu_.load(std::memory_order_relaxed)));
        Json lv = Json::array();
        for (int i = 0; i < 20; ++i) lv.push(double(telLead_[i].load(std::memory_order_relaxed)));
        Json ol = Json::array(), lpg = Json::array(), pf = Json::array(), cp = Json::array();
        for (int o = 0; o < 5; ++o) ol.push(double(telOut_[o].load(std::memory_order_relaxed)));
        for (int ch = 0; ch < 4; ++ch) {
            lpg.push(double(telLpg_[ch].load(std::memory_order_relaxed)));
            pf.push(double(telFlash_[ch].load(std::memory_order_relaxed)));
            Json c = Json::object();
            c.set("x", double(telCompX_[ch].load(std::memory_order_relaxed)));
            c.set("y", double(telCompY_[ch].load(std::memory_order_relaxed)));
            cp.push(c);
        }
        j.set("leadVolt", lv);
        j.set("outLevel", ol);
        j.set("lpg", lpg);
        j.set("pulseFlash", pf);
        j.set("compass", cp);
        return j.dump();
    }

    // Zero-allocation real-time stereo processing
    void process(float* outL, float* outR, int numSamples) noexcept {
        constexpr float twoPi = 6.28318530717958647692f;
        constexpr float qPos[5][2] = { { -0.78f, -0.78f }, { 0.78f, -0.78f }, { 0.78f, 0.78f }, { -0.78f, 0.78f }, { 0.0f, 0.0f } };
        constexpr float outPan[5] = { -0.88f, 0.88f, 0.62f, -0.62f, 0.0f };
        constexpr bool outRear[5] = { false, false, true, true, false };
        constexpr float outWet[5] = { 0.14f, 0.14f, 0.62f, 0.62f, 0.28f };
        constexpr int scalePent[8] = { 0, 3, 5, 7, 10, 12, 15, 19 };
        constexpr int scaleJust[8] = { 0, 2, 4, 7, 9, 12, 14, 19 };
        constexpr int scaleDor[8]  = { 0, 2, 3, 5, 7, 9, 10, 12 };
        constexpr int scaleLyd[8]  = { 0, 2, 4, 6, 7, 9, 11, 14 };
        constexpr int scaleChr[8]  = { 0, 1, 3, 6, 7, 9, 10, 13 };
        constexpr int baseOct[4] = { 0, 0, 12, -12 };

        const bool pwr = activePower_.load(std::memory_order_relaxed);
        if (fresh_.load(std::memory_order_relaxed) & 4) front_ = fresh_.exchange(front_, std::memory_order_acq_rel) & 3;
        const Live& now = live_[front_];
        const bool run = getParam(RUNNING) >= 0.5f;
        const float rates[4] = { getParam(6), getParam(7), getParam(8), getParam(9) };
        Levels to; // (where the levels are going)
        to.v[Levels::MASTER] = getParam(0); to.v[Levels::SPRING] = getParam(1);
        for (int ch = 0; ch < 4; ++ch) {
            to.v[Levels::DIST + ch] = getParam(2 + ch);
            for (int k = 0; k < 3; ++k) to.v[Levels::MIX + ch * 3 + k] = getParam(MUTES + ch * 3 + k) >= 0.5f ? 0.0f : getParam(ch == 0 ? (k == 0 ? FIRST : 9 + k) : FIRST + 1 + (ch - 1) * 3 + k);
        }
        const float* const dist = to.v + Levels::DIST;
        const int rootMidi = int(std::lround(getParam(ROOT)));
        const int scaleId = int(std::lround(getParam(SCALE)));
        const int* sc = scaleId == 1 ? scaleJust : scaleId == 2 ? scaleDor : scaleId == 3 ? scaleLyd : scaleId == 4 ? scaleChr : scalePent;

        settle();
        if (pwr && !sounding_) hush(); // (on again: not with the end of what was cut off)
        sounding_ = pwr;
        for (uint32_t at = read_.load(std::memory_order_relaxed); at != written_.load(std::memory_order_acquire); read_.store(++at, std::memory_order_release)) strike(waiting_[at % WAITING]);

        if (!eased_) { eased_ = true; for (int i = 0; i < Levels::GAINS; ++i) level_.v[i] = to.v[i]; } // (it begins where it stands)
        if (!pwr) {
            for (int i = 0; i < Levels::GAINS; ++i) level_.v[i] = to.v[i];
            float decay = 0.992f;
            for (int i = 0; i < numSamples; ++i) {
                outL[i] = 0.0f;
                outR[i] = 0.0f;
                envVu_ *= decay;
            }
            telVu_.store(envVu_, std::memory_order_relaxed);
            for (int o = 0; o < 5; ++o) telOut_[o].store(0.0f, std::memory_order_relaxed);
            return;
        }

        for (int ch = 0; ch < 4; ++ch) for (int o = 0; o < 5; ++o) to.v[Levels::GAINS + ch * 5 + o] = distGain_[ch][o];
        const float ease = float(1.0 - s88m::exp(-invSr_ / EASE));
        float rmsAcc = 0.0f;
        for (int i = 0; i < numSamples; ++i) {
            // Update control orbits & matrix every 32 samples (~1.5 kHz control rate)
            if (ctrlCounter_ <= 0) {
                ctrlCounter_ = 32;
                const float dt = float(32.0 * invSr_);
                driftPhase_ += dt * 0.45f;
                float vsMat[4][5];
                for (int ch = 0; ch < 4; ++ch) {
                    const float rate = rates[ch];
                    float cx = getParam(ACROSS + ch);
                    float cy = getParam(ALONG + ch);
                    if (run && rate > 0.005f) {
                        angle_[ch] = std::fmod(angle_[ch] + dt * rate * twoPi, twoPi);
                        const float rMod = 0.72f + 0.18f * s88m::sin(driftPhase_ * (0.7f + ch * 0.37f) + float(ch));
                        cx = s88m::cos(angle_[ch]) * rMod;
                        cy = s88m::sin(angle_[ch]) * rMod;
                        const int quad = int(std::fmod(angle_[ch] + twoPi, twoPi) / (twoPi * 0.25f)) & 3;
                        if (quad != quad_[ch]) {
                            quad_[ch] = quad;
                            lpg_[ch] = std::clamp(0.68f + 0.32f * dist[ch], 0.35f, 1.0f);
                            flash_[ch] = 1.0f;
                            const int idx = (ch == 3 ? int(rngNext() & 7u) : (quad + ch * 2)) & 7;
                            pitch_[ch] = float(std::clamp(rootMidi + baseOct[ch] + sc[idx], 28, 92));
                        }
                    }
                    telCompX_[ch].store(cx, std::memory_order_relaxed);
                    telCompY_[ch].store(cy, std::memory_order_relaxed);

                    const float dec = ch == 2 ? 4.4f : (ch == 3 ? 1.8f : 2.5f);
                    const float floor = (run && rate > 0.005f) ? (ch == 2 ? 0.08f : 0.22f) : 0.65f;
                    lpg_[ch] = floor + (lpg_[ch] - floor) * s88m::exp(-dt * dec);
                    flash_[ch] *= s88m::exp(-dt * 5.2f);
                    telLpg_[ch].store(lpg_[ch], std::memory_order_relaxed);
                    telFlash_[ch].store(flash_[ch], std::memory_order_relaxed);

                    for (int q = 0; q < 5; ++q) {
                        const float dx = cx - qPos[q][0], dy = cy - qPos[q][1];
                        const float rad = q == 4 ? 0.92f : 1.48f;
                        const float p = std::clamp(1.0f - std::sqrt(dx * dx + dy * dy) / rad, 0.0f, 1.0f);
                        const float smth = p * p * (3.0f - 2.0f * p);
                        vsMat[ch][q] = smth * getParam(DIALS + ch * 5 + q);
                    }
                }
                for (int ch = 0; ch < 4; ++ch)
                    for (int o = 0; o < 5; ++o)
                        distGain_[ch][o] = getParam(ALWAYS + ch * 5 + o);
                for (int li = 0; li < 20; ++li) {
                    const Lead ld = now.leads[li];
                    const float v = std::clamp(vsMat[ld.fromCh][ld.fromOut], 0.0f, 1.0f);
                    telLead_[li].store(v, std::memory_order_relaxed);
                    if (ld.toKind == 0 && ld.toCh >= 0 && ld.toCh < 4 && ld.toIdx >= 0 && ld.toIdx < 5)
                        distGain_[ld.toCh][ld.toIdx] = std::clamp(distGain_[ld.toCh][ld.toIdx] + v * 0.95f, 0.0f, 1.0f);
                }
                for (int ch = 0; ch < 4; ++ch) {
                    hz_[ch] = 440.0f * s88m::pow(2.0f, (pitch_[ch] - 69.0f) / 12.0f);
                }
                for (int ch = 0; ch < 4; ++ch) for (int o = 0; o < 5; ++o) to.v[Levels::GAINS + ch * 5 + o] = distGain_[ch][o];
                if (!sent_) { sent_ = true; for (int k = Levels::GAINS; k < Levels::COUNT; ++k) level_.v[k] = to.v[k]; }
            }
            --ctrlCounter_;
            for (int k = 0; k < Levels::COUNT; ++k) level_.v[k] += ease * (to.v[k] - level_.v[k]);
            const float (*const mix)[3] = reinterpret_cast<const float (*)[3]>(level_.v + Levels::MIX);

            // Synthesize 4 West Coast voices
            float chOut[4];
            // Ch 0: 259 Complex Oscillator (sine + FM + sine wavefolder)
            const float f0 = hz_[0];
            const float fmIdx = mix[0][2] * (0.6f + 1.8f * lpg_[0]);
            const float m0 = s88m::sin(ph_[0][1] * twoPi);
            ph_[0][1] = wrap01(ph_[0][1] + f0 * (1.5f + 0.5f * telCompX_[0].load(std::memory_order_relaxed)) * float(invSr_));
            const float s0 = s88m::sin(ph_[0][0] * twoPi + m0 * fmIdx * 2.2f);
            ph_[0][0] = wrap01(ph_[0][0] + f0 * float(invSr_));
            const float foldAmt = 1.0f + mix[0][1] * 4.2f;
            const float f0w = s88m::sin(s0 * foldAmt * 1.9f) * 0.85f;
            const float raw0 = s0 * mix[0][0] * 0.35f +
                               f0w * mix[0][1] * 0.35f +
                               m0 * mix[0][2] * 0.22f;
            chOut[0] = applyLpg(0, raw0, lpg_[0]) * level_.v[Levels::DIST];

            // Ch 1: 258 Dual Oscillator + Ring Mod
            const float f1 = hz_[1];
            const float a1 = ph_[1][0] * 2.0f - 1.0f;
            const float b1 = ph_[1][1] < 0.5f ? 1.0f : -1.0f;
            ph_[1][0] = wrap01(ph_[1][0] + f1 * float(invSr_));
            ph_[1][1] = wrap01(ph_[1][1] + f1 * (1.498f + 0.25f * telCompY_[1].load(std::memory_order_relaxed)) * float(invSr_));
            const float raw1 = a1 * mix[1][0] * 0.28f +
                               b1 * mix[1][1] * 0.22f +
                               (a1 * b1) * mix[1][2] * 0.34f;
            chOut[1] = applyLpg(1, raw1, lpg_[1]) * level_.v[Levels::DIST + 1];

            // Ch 2: 292 Mallet / Resonant Bandpass
            const float f2 = hz_[2];
            const float t2 = 1.0f - 4.0f * std::fabs(ph_[2][0] - 0.5f);
            const float p2 = s88m::sin(ph_[2][1] * twoPi);
            ph_[2][0] = wrap01(ph_[2][0] + f2 * float(invSr_));
            ph_[2][1] = wrap01(ph_[2][1] + f2 * 2.828f * float(invSr_));
            const float bpCut = std::clamp(float((260.0f + lpg_[2] * 2400.0f) * twoPi * invSr_), 0.01f, 0.7f);
            const float bpErr = t2 - c2Bp1_ - 0.24f * c2Bp2_;
            c2Bp2_ += bpCut * bpErr;
            c2Bp1_ += bpCut * c2Bp2_;
            const float raw2 = t2 * mix[2][0] * 0.36f +
                               p2 * mix[2][1] * 0.26f +
                               c2Bp2_ * mix[2][2] * 0.48f;
            chOut[2] = applyLpg(2, raw2, lpg_[2]) * level_.v[Levels::DIST + 2];

            // Ch 3: 266 Uncertainty (Noise + Fluctuating Sub + Quantized Chime)
            const float nz = (float(int32_t(rngNext())) / 2147483648.0f);
            const float nCut = std::clamp(0.05f + (0.5f + 0.5f * telCompX_[3].load(std::memory_order_relaxed)) * 0.38f, 0.02f, 0.65f);
            c3Nlp_ += nCut * (nz - c3Nlp_);
            const float f3 = hz_[3];
            const float fl3 = s88m::sin(ph_[3][0] * twoPi);
            const float st3 = s88m::sin(ph_[3][1] * twoPi);
            ph_[3][0] = wrap01(ph_[3][0] + f3 * (1.0f + 0.03f * s88m::sin(driftPhase_)) * float(invSr_));
            ph_[3][1] = wrap01(ph_[3][1] + f3 * 4.0f * float(invSr_));
            const float raw3 = c3Nlp_ * mix[3][0] * 0.36f +
                               fl3 * mix[3][1] * 0.32f +
                               st3 * mix[3][2] * 0.22f;
            chOut[3] = applyLpg(3, raw3, lpg_[3]) * level_.v[Levels::DIST + 3];

            // Route 4 channels through 4x5 Distributor matrix into A..E spatial buses
            float busL = 0.0f, busR = 0.0f, wetIn = 0.0f;
            float rearL = 0.0f, rearR = 0.0f;
            float outLv[5] = {};
            for (int o = 0; o < 5; ++o) {
                float sum = 0.0f;
                for (int ch = 0; ch < 4; ++ch) sum += chOut[ch] * level_.v[Levels::GAINS + ch * 5 + o];
                outLv[o] = std::fabs(sum);
                const float gL = s88m::cos((outPan[o] + 1.0f) * 0.78539816f);
                const float gR = s88m::sin((outPan[o] + 1.0f) * 0.78539816f);
                if (outRear[o]) {
                    rearL += sum * gL;
                    rearR += sum * gR;
                } else {
                    busL += sum * gL;
                    busR += sum * gR;
                }
                wetIn += sum * outWet[o];
            }
            // Rear 2.6 kHz darkening
            const float rCoef = std::clamp(float(2600.0 * twoPi * invSr_), 0.05f, 0.75f);
            rearLpL_ += rCoef * (rearL - rearLpL_);
            rearLpR_ += rCoef * (rearR - rearLpR_);
            busL += rearLpL_;
            busR += rearLpR_;

            // Metallic Spring Reverb tank (4 parallel combs -> 2 series allpasses)
            const float rev = processSpring(wetIn * 0.24f) * level_.v[Levels::SPRING] * 0.75f;
            const float l = s88m::tanh((busL + rev) * 0.75f) * level_.v[Levels::MASTER] * 0.8f;
            const float r = s88m::tanh((busR - rev * 0.92f) * 0.75f) * level_.v[Levels::MASTER] * 0.8f;
            outL[i] = l;
            outR[i] = r;
            rmsAcc += 0.5f * (l * l + r * r);
            if (i == numSamples - 1) {
                for (int o = 0; o < 5; ++o) telOut_[o].store(std::clamp(outLv[o] * 2.2f, 0.0f, 1.0f), std::memory_order_relaxed);
            }
        }
        const float rms = numSamples > 0 ? std::sqrt(rmsAcc / float(numSamples)) : 0.0f;
        envVu_ = envVu_ * 0.82f + std::clamp(rms * 3.4f, 0.0f, 1.0f) * 0.18f;
        telVu_.store(envVu_, std::memory_order_relaxed);
    }

private:
    static float wrap01(float p) noexcept { return p - std::floor(p); }

    uint32_t rngNext() noexcept {
        rng_ ^= rng_ << 13;
        rng_ ^= rng_ >> 17;
        rng_ ^= rng_ << 5;
        return rng_;
    }

    float applyLpg(int ch, float x, float lpg) noexcept {
        const float cutHz = 110.0f + s88m::pow(std::clamp(lpg, 0.0f, 1.0f), 1.7f) * (ch == 3 ? 4200.0f : 5400.0f);
        const float coef = std::clamp(float(cutHz * 6.2831853 * invSr_), 0.008f, 0.85f);
        lpgLpState_[ch] += coef * (x - lpgLpState_[ch]);
        return lpgLpState_[ch] * lpg;
    }

    float processSpring(float x) noexcept {
        constexpr int cLen[4] = { 1116, 1356, 1617, 1919 };
        constexpr int aLen[2] = { 225, 556 };
        float sum = 0.0f;
        for (int c = 0; c < 4; ++c) {
            int p = combPos_[c];
            float y = comb_[c][p];
            comb_[c][p] = x + y * 0.78f;
            if (++p >= cLen[c]) p = 0;
            combPos_[c] = p;
            sum += y;
        }
        float out = sum * 0.25f;
        for (int a = 0; a < 2; ++a) {
            int p = apPos_[a];
            float buf = ap_[a][p];
            float y = -out + buf;
            ap_[a][p] = out + buf * 0.5f;
            if (++p >= aLen[a]) p = 0;
            apPos_[a] = p;
            out = y;
        }
        return out;
    }

    // ---- the message side
    struct Live { Lead leads[20]; }; // (the cords: all else is a parameter)
    static float valueOf(const State& s, int i) {
        const int k = i >= FIRST ? i - FIRST + (i > FIRST ? 2 : 0) : i - 9; // (a mixer knob, counted along its rows)
        if (i == 0) return s.master; if (i == 1) return s.spring; if (i < 6) return s.distLevel[i - 2]; if (i < 10) return s.rates[i - 6];
        if (i < MUTES) return s.mixer[k / 3][k % 3]; if (i < DIALS) return s.inputMute[(i - MUTES) / 3][(i - MUTES) % 3] ? 1.0f : 0.0f;
        if (i < ACROSS) return s.vsKnobs[(i - DIALS) / 5][(i - DIALS) % 5]; if (i < ALONG) return s.compassX[i - ACROSS]; if (i < ALWAYS) return s.compassY[i - ALONG];
        if (i < ROOT) return s.matrixBias[(i - ALWAYS) / 5][(i - ALWAYS) % 5]; if (i == ROOT) return float(s.rootMidi); if (i == RUNNING) return s.running ? 1.0f : 0.0f;
        for (int n = 0; n < 5; ++n) if (s.scale == SCALES[n]) return float(n);
        return 0.0f;
    }
    static void valueTo(State& s, int i, float v) {
        const int k = i >= FIRST ? i - FIRST + (i > FIRST ? 2 : 0) : i - 9;
        if (i == 0) s.master = v; else if (i == 1) s.spring = v; else if (i < 6) s.distLevel[i - 2] = v; else if (i < 10) s.rates[i - 6] = v;
        else if (i < MUTES) s.mixer[k / 3][k % 3] = v; else if (i < DIALS) s.inputMute[(i - MUTES) / 3][(i - MUTES) % 3] = v >= 0.5f;
        else if (i < ACROSS) s.vsKnobs[(i - DIALS) / 5][(i - DIALS) % 5] = v; else if (i < ALONG) s.compassX[i - ACROSS] = v; else if (i < ALWAYS) s.compassY[i - ALONG] = v;
        else if (i < ROOT) s.matrixBias[(i - ALWAYS) / 5][(i - ALWAYS) % 5] = v; else if (i == ROOT) s.rootMidi = int(std::lround(v)); else if (i == RUNNING) s.running = v >= 0.5f;
        else s.scale = SCALES[std::clamp(int(std::lround(v)), 0, 4)];
    }
    void giveParams() { for (int i = 0; i < PARAMS; ++i) valueTo(state_, i, getParam(i)); }
    void takeParams() { for (int i = 0; i < PARAMS; ++i) setParam(i, valueOf(state_, i)); }

    /** state_'s cords to the audio side (with mu_ held): written where nobody reads, then exchanged for the one in the middle */
    void publish() {
        for (int i = 0; i < 20; ++i) live_[back_].leads[i] = state_.leads[i];
        back_ = fresh_.exchange(back_ | 4, std::memory_order_acq_rel) & 3;
    }

    struct Strike { bool on[4] = {}; int note[4] = { -1, -1, -1, -1 }; };
    static Strike strikeOf(int midi, float vel) noexcept {
        Strike s;
        s.on[0] = s.on[1] = s.on[2] = true;
        s.on[3] = std::clamp(vel, 0.0f, 1.0f) > 0.72f;
        s.note[0] = std::clamp(midi, 24, 96);
        s.note[1] = std::clamp(midi + 7, 24, 96);
        s.note[2] = std::clamp(midi + 12, 24, 104);
        s.note[3] = std::clamp(midi - 12, 24, 84);
        return s;
    }
    void push(const Strike& s) {
        std::lock_guard<std::mutex> lk(mu_); // (one writer at a time)
        const uint32_t at = written_.load(std::memory_order_relaxed);
        if (at - read_.load(std::memory_order_acquire) >= WAITING) return; // (nothing is being played: it would all come at once)
        waiting_[at % WAITING] = s;
        written_.store(at + 1, std::memory_order_release);
    }

    // ---- the audio side
    void strike(const Strike& s) noexcept {
        for (int ch = 0; ch < 4; ++ch) if (s.on[ch]) {
            lpg_[ch] = 0.96f;
            flash_[ch] = 1.0f;
            if (s.note[ch] > 0) { pitch_[ch] = float(s.note[ch]); hz_[ch] = 440.0f * s88m::pow(2.0f, (pitch_[ch] - 69.0f) / 12.0f); }
        }
    }
    void settle() noexcept { if (reset_.exchange(false, std::memory_order_acquire)) begin(); }
    /** what still rings, gone */
    void hush() noexcept {
        for (auto& d : comb_) d.fill(0.0f);
        for (auto& d : ap_) d.fill(0.0f);
        combPos_.fill(0);
        apPos_.fill(0);
        rearLpL_ = rearLpR_ = 0.0f;
        lpgLpState_.fill(0.0f);
        c2Bp1_ = c2Bp2_ = c3Nlp_ = 0.0f;
    }
    /** and the dials, the oscillators and the noise where they first were: the same again each time */
    void begin() noexcept {
        hush();
        eased_ = sent_ = false;
        static_cast<WestMotion&>(*this) = WestMotion {};
    }

    mutable std::mutex mu_;
    State state_;

    double sr_ = 48000.0;
    double invSr_ = 1.0 / 48000.0;

    std::atomic<bool> activePower_ { true }, reset_ { false };
    std::atomic<float> param_[PARAMS] = {};
    Live live_[3];               // the writer's, the newest finished one, the reader's
    int back_ = 0, front_ = 2;
    std::atomic<int> fresh_ { 1 }; // (the middle one; | 4: not yet picked up)

    static constexpr uint32_t WAITING = 64;
    std::array<Strike, WAITING> waiting_ {};
    std::atomic<uint32_t> written_ { 0 }, read_ { 0 };
    bool sounding_ = false, eased_ = false, sent_ = false; // (whether the levels, and then the gains, have been put where they start)
    static constexpr double EASE = 0.004; // (seconds a level takes to go two thirds of the way)
    struct Levels { enum { MASTER, SPRING, DIST, MIX = DIST + 4, GAINS = MIX + 12, COUNT = GAINS + 20 }; float v[COUNT] = {}; } level_;

    std::array<float, 4> lpgLpState_ = {};
    float c2Bp1_ = 0.0f, c2Bp2_ = 0.0f, c3Nlp_ = 0.0f;
    float rearLpL_ = 0.0f, rearLpR_ = 0.0f;
    std::array<std::array<float, 1920>, 4> comb_ = {};
    std::array<std::array<float, 560>, 2> ap_ = {};
    std::array<int, 4> combPos_ = {};
    std::array<int, 2> apPos_ = {};
    float envVu_ = 0.0f;

    // Lock-free telemetry
    std::atomic<float> telVu_ { 0.0f };
    std::atomic<float> telLead_[20] = {};
    std::atomic<float> telOut_[5] = {};
    std::atomic<float> telLpg_[4] = {};
    std::atomic<float> telFlash_[4] = {};
    std::atomic<float> telCompX_[4] = {};
    std::atomic<float> telCompY_[4] = {};
};

} // namespace s88
