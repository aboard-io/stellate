// WEST DISTRIBUTOR — Native real-time C++17 West Coast quadraphonic DSP engine.
// Matches ui/west-distributor-dsp.js: 4 West Coast voices x 3 mixer inputs (12),
// 4 coupled vactrol LPGs, 4x5 spatial matrix (A..E folded to stereo + rear LP +
// spring reverb tank), 4x5 quincunx pots, 4 compass orbits, and 20 patchable leads.
// Zero audio-thread heap allocations; state/telemetry serialize via s88::Json.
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

class WestDistributor {
public:
    struct Lead {
        int fromCh = 0;
        int fromOut = 0;
        int toKind = 0; // 0 = dist, 1 = mix
        int toCh = 0;
        int toIdx = 0;
    };

    struct State {
        bool power = true;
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

    WestDistributor() {
        applyStateToAudio(state_);
    }

    void prepare(double sampleRate) {
        sr_ = std::max(8000.0, sampleRate);
        invSr_ = 1.0 / sr_;
        // Clear spring comb & allpass buffers
        for (auto& d : comb_) d.fill(0.0f);
        for (auto& d : ap_) d.fill(0.0f);
        combPos_.fill(0);
        apPos_.fill(0);
        rearLpL_ = rearLpR_ = 0.0f;
        lpgLpState_.fill(0.0f);
        c2Bp1_ = c2Bp2_ = c3Nlp_ = 0.0f;
        ctrlCounter_ = 0;
    }

    void setPower(bool on) {
        std::lock_guard<std::mutex> lk(mu_);
        state_.power = on;
        activePower_.store(on, std::memory_order_relaxed);
    }

    void setParam(int index, float val) {
        std::lock_guard<std::mutex> lk(mu_);
        const float v = std::clamp(val, 0.0f, 1.0f);
        switch (index) {
            case 0: state_.master = v; break;
            case 1: state_.spring = v; break;
            case 2: state_.distLevel[0] = v; break;
            case 3: state_.distLevel[1] = v; break;
            case 4: state_.distLevel[2] = v; break;
            case 5: state_.distLevel[3] = v; break;
            case 6: state_.rates[0] = v; break;
            case 7: state_.rates[1] = v; break;
            case 8: state_.rates[2] = v; break;
            case 9: state_.rates[3] = v; break;
            case 10: state_.mixer[0][1] = v; break; // 259 Wavefold
            case 11: state_.mixer[0][2] = v; break; // 259 FM Mod
            default: break;
        }
        applyStateToAudio(state_);
    }

    float getParam(int index) const {
        std::lock_guard<std::mutex> lk(mu_);
        switch (index) {
            case 0: return state_.master;
            case 1: return state_.spring;
            case 2: return state_.distLevel[0];
            case 3: return state_.distLevel[1];
            case 4: return state_.distLevel[2];
            case 5: return state_.distLevel[3];
            case 6: return state_.rates[0];
            case 7: return state_.rates[1];
            case 8: return state_.rates[2];
            case 9: return state_.rates[3];
            case 10: return state_.mixer[0][1];
            case 11: return state_.mixer[0][2];
            default: return 0.0f;
        }
    }

    void strikeChannel(int ch, int midi = -1) {
        if (ch < 0 || ch > 3) return;
        strikeMask_.fetch_or(1 << ch, std::memory_order_relaxed);
        if (midi >= 0 && midi <= 127)
            midiNote_[ch].store(midi, std::memory_order_relaxed);
    }

    void noteOn(int midi, float vel) {
        const float v = std::clamp(vel, 0.0f, 1.0f);
        midiVel_.store(v, std::memory_order_relaxed);
        midiNote_[0].store(std::clamp(midi, 24, 96), std::memory_order_relaxed);
        midiNote_[1].store(std::clamp(midi + 7, 24, 96), std::memory_order_relaxed);
        midiNote_[2].store(std::clamp(midi + 12, 24, 104), std::memory_order_relaxed);
        midiNote_[3].store(std::clamp(midi - 12, 24, 84), std::memory_order_relaxed);
        strikeMask_.fetch_or(0x07, std::memory_order_relaxed);
        if (v > 0.72f) strikeMask_.fetch_or(0x08, std::memory_order_relaxed);
    }

    void noteOff(int /*midi*/) {
        // Vactrol LPGs naturally ring out exponentially
    }

    // Lock-free parameter snapshot copy into audio thread at control rate
    void loadStateJson(const std::string& jsonStr) {
        bool ok = false;
        const Json j = Json::parse(jsonStr, &ok);
        if (!ok || !j.isObject()) return;
        std::lock_guard<std::mutex> lk(mu_);
        if (j.has("power")) state_.power = j["power"].num() != 0;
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
                state_.rates[ch] = std::clamp(float(j["rates"][ch].num()), 0.0f, 2.0f);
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
        applyStateToAudio(state_);
    }

    std::string stateJson() const {
        std::lock_guard<std::mutex> lk(mu_);
        Json j = Json::object();
        j.set("power", state_.power);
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
        const bool run = activeRunning_.load(std::memory_order_relaxed);
        const float master = activeMaster_.load(std::memory_order_relaxed);
        const float springAmt = activeSpring_.load(std::memory_order_relaxed);
        const int rootMidi = activeRoot_.load(std::memory_order_relaxed);
        const int scaleId = activeScale_.load(std::memory_order_relaxed);
        const int* sc = scaleId == 1 ? scaleJust : scaleId == 2 ? scaleDor : scaleId == 3 ? scaleLyd : scaleId == 4 ? scaleChr : scalePent;

        // Drain any pending MIDI / UI strike triggers
        const int sm = strikeMask_.exchange(0, std::memory_order_relaxed);
        if (sm) {
            for (int ch = 0; ch < 4; ++ch) {
                if (sm & (1 << ch)) {
                    lpg_[ch] = 0.96f;
                    flash_[ch] = 1.0f;
                    const int mn = midiNote_[ch].load(std::memory_order_relaxed);
                    if (mn > 0) pitch_[ch] = float(mn);
                }
            }
        }

        if (!pwr) {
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

        float rmsAcc = 0.0f;
        for (int i = 0; i < numSamples; ++i) {
            // Update control orbits & matrix every 32 samples (~1.5 kHz control rate)
            if (ctrlCounter_ <= 0) {
                ctrlCounter_ = 32;
                const float dt = float(32.0 * invSr_);
                driftPhase_ += dt * 0.45f;
                float vsMat[4][5];
                for (int ch = 0; ch < 4; ++ch) {
                    const float rate = activeRate_[ch].load(std::memory_order_relaxed);
                    float cx = activeCompX_[ch].load(std::memory_order_relaxed);
                    float cy = activeCompY_[ch].load(std::memory_order_relaxed);
                    if (run && rate > 0.005f) {
                        angle_[ch] = std::fmod(angle_[ch] + dt * rate * twoPi, twoPi);
                        const float rMod = 0.72f + 0.18f * s88m::sin(driftPhase_ * (0.7f + ch * 0.37f) + float(ch));
                        cx = s88m::cos(angle_[ch]) * rMod;
                        cy = s88m::sin(angle_[ch]) * rMod;
                        const int quad = int(std::fmod(angle_[ch] + twoPi, twoPi) / (twoPi * 0.25f)) & 3;
                        if (quad != quad_[ch]) {
                            quad_[ch] = quad;
                            lpg_[ch] = std::clamp(0.68f + 0.32f * activeDist_[ch].load(std::memory_order_relaxed), 0.35f, 1.0f);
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
                        vsMat[ch][q] = smth * activeVs_[ch][q].load(std::memory_order_relaxed);
                    }
                }
                for (int ch = 0; ch < 4; ++ch)
                    for (int o = 0; o < 5; ++o)
                        distGain_[ch][o] = activeBias_[ch][o].load(std::memory_order_relaxed);
                for (int li = 0; li < 20; ++li) {
                    const Lead ld = activeLeads_[li];
                    const float v = std::clamp(vsMat[ld.fromCh][ld.fromOut], 0.0f, 1.0f);
                    telLead_[li].store(v, std::memory_order_relaxed);
                    if (ld.toKind == 0 && ld.toCh >= 0 && ld.toCh < 4 && ld.toIdx >= 0 && ld.toIdx < 5)
                        distGain_[ld.toCh][ld.toIdx] = std::clamp(distGain_[ld.toCh][ld.toIdx] + v * 0.95f, 0.0f, 1.0f);
                }
                for (int ch = 0; ch < 4; ++ch) {
                    hz_[ch] = 440.0f * s88m::pow(2.0f, (pitch_[ch] - 69.0f) / 12.0f);
                }
            }
            --ctrlCounter_;

            // Synthesize 4 West Coast voices
            float chOut[4];
            // Ch 0: 259 Complex Oscillator (sine + FM + sine wavefolder)
            const float f0 = hz_[0];
            const float fmIdx = activeMix_[0][2].load(std::memory_order_relaxed) * (0.6f + 1.8f * lpg_[0]);
            const float m0 = s88m::sin(ph_[0][1] * twoPi);
            ph_[0][1] = wrap01(ph_[0][1] + f0 * (1.5f + 0.5f * telCompX_[0].load(std::memory_order_relaxed)) * float(invSr_));
            const float s0 = s88m::sin(ph_[0][0] * twoPi + m0 * fmIdx * 2.2f);
            ph_[0][0] = wrap01(ph_[0][0] + f0 * float(invSr_));
            const float foldAmt = 1.0f + activeMix_[0][1].load(std::memory_order_relaxed) * 4.2f;
            const float f0w = s88m::sin(s0 * foldAmt * 1.9f) * 0.85f;
            const float raw0 = s0 * activeMix_[0][0].load(std::memory_order_relaxed) * 0.35f +
                               f0w * activeMix_[0][1].load(std::memory_order_relaxed) * 0.35f +
                               m0 * activeMix_[0][2].load(std::memory_order_relaxed) * 0.22f;
            chOut[0] = applyLpg(0, raw0, lpg_[0]) * activeDist_[0].load(std::memory_order_relaxed);

            // Ch 1: 258 Dual Oscillator + Ring Mod
            const float f1 = hz_[1];
            const float a1 = ph_[1][0] * 2.0f - 1.0f;
            const float b1 = ph_[1][1] < 0.5f ? 1.0f : -1.0f;
            ph_[1][0] = wrap01(ph_[1][0] + f1 * float(invSr_));
            ph_[1][1] = wrap01(ph_[1][1] + f1 * (1.498f + 0.25f * telCompY_[1].load(std::memory_order_relaxed)) * float(invSr_));
            const float raw1 = a1 * activeMix_[1][0].load(std::memory_order_relaxed) * 0.28f +
                               b1 * activeMix_[1][1].load(std::memory_order_relaxed) * 0.22f +
                               (a1 * b1) * activeMix_[1][2].load(std::memory_order_relaxed) * 0.34f;
            chOut[1] = applyLpg(1, raw1, lpg_[1]) * activeDist_[1].load(std::memory_order_relaxed);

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
            const float raw2 = t2 * activeMix_[2][0].load(std::memory_order_relaxed) * 0.36f +
                               p2 * activeMix_[2][1].load(std::memory_order_relaxed) * 0.26f +
                               c2Bp2_ * activeMix_[2][2].load(std::memory_order_relaxed) * 0.48f;
            chOut[2] = applyLpg(2, raw2, lpg_[2]) * activeDist_[2].load(std::memory_order_relaxed);

            // Ch 3: 266 Uncertainty (Noise + Fluctuating Sub + Quantized Chime)
            const float nz = (float(int32_t(rngNext())) / 2147483648.0f);
            const float nCut = std::clamp(0.05f + (0.5f + 0.5f * telCompX_[3].load(std::memory_order_relaxed)) * 0.38f, 0.02f, 0.65f);
            c3Nlp_ += nCut * (nz - c3Nlp_);
            const float f3 = hz_[3];
            const float fl3 = s88m::sin(ph_[3][0] * twoPi);
            const float st3 = s88m::sin(ph_[3][1] * twoPi);
            ph_[3][0] = wrap01(ph_[3][0] + f3 * (1.0f + 0.03f * s88m::sin(driftPhase_)) * float(invSr_));
            ph_[3][1] = wrap01(ph_[3][1] + f3 * 4.0f * float(invSr_));
            const float raw3 = c3Nlp_ * activeMix_[3][0].load(std::memory_order_relaxed) * 0.36f +
                               fl3 * activeMix_[3][1].load(std::memory_order_relaxed) * 0.32f +
                               st3 * activeMix_[3][2].load(std::memory_order_relaxed) * 0.22f;
            chOut[3] = applyLpg(3, raw3, lpg_[3]) * activeDist_[3].load(std::memory_order_relaxed);

            // Route 4 channels through 4x5 Distributor matrix into A..E spatial buses
            float busL = 0.0f, busR = 0.0f, wetIn = 0.0f;
            float rearL = 0.0f, rearR = 0.0f;
            float outLv[5] = {};
            for (int o = 0; o < 5; ++o) {
                float sum = 0.0f;
                for (int ch = 0; ch < 4; ++ch) sum += chOut[ch] * distGain_[ch][o];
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
            const float rev = processSpring(wetIn * 0.24f) * springAmt * 0.75f;
            const float l = s88m::tanh((busL + rev) * 0.75f) * master * 0.8f;
            const float r = s88m::tanh((busR - rev * 0.92f) * 0.75f) * master * 0.8f;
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

    void applyStateToAudio(const State& s) {
        activePower_.store(s.power, std::memory_order_relaxed);
        activeRunning_.store(s.running, std::memory_order_relaxed);
        activeMaster_.store(s.master, std::memory_order_relaxed);
        activeSpring_.store(s.spring, std::memory_order_relaxed);
        activeRoot_.store(s.rootMidi, std::memory_order_relaxed);
        const int scId = s.scale == "JUST" ? 1 : s.scale == "DOR" ? 2 : s.scale == "LYD" ? 3 : s.scale == "CHR" ? 4 : 0;
        activeScale_.store(scId, std::memory_order_relaxed);
        for (int ch = 0; ch < 4; ++ch) {
            for (int k = 0; k < 3; ++k) activeMix_[ch][k].store(s.inputMute[ch][k] ? 0.0f : s.mixer[ch][k], std::memory_order_relaxed);
            activeDist_[ch].store(s.distLevel[ch], std::memory_order_relaxed);
            activeRate_[ch].store(s.rates[ch], std::memory_order_relaxed);
            activeCompX_[ch].store(s.compassX[ch], std::memory_order_relaxed);
            activeCompY_[ch].store(s.compassY[ch], std::memory_order_relaxed);
            for (int o = 0; o < 5; ++o) {
                activeVs_[ch][o].store(s.vsKnobs[ch][o], std::memory_order_relaxed);
                activeBias_[ch][o].store(s.matrixBias[ch][o], std::memory_order_relaxed);
            }
        }
        for (int i = 0; i < 20; ++i) activeLeads_[i] = s.leads[i];
    }

    mutable std::mutex mu_;
    State state_;

    double sr_ = 48000.0;
    double invSr_ = 1.0 / 48000.0;

    std::atomic<bool> activePower_ { true };
    std::atomic<bool> activeRunning_ { true };
    std::atomic<float> activeMaster_ { 0.72f };
    std::atomic<float> activeSpring_ { 0.42f };
    std::atomic<int> activeRoot_ { 48 };
    std::atomic<int> activeScale_ { 0 };
    std::atomic<float> activeMix_[4][3];
    std::atomic<float> activeDist_[4];
    std::atomic<float> activeRate_[4];
    std::atomic<float> activeCompX_[4];
    std::atomic<float> activeCompY_[4];
    std::atomic<float> activeVs_[4][5];
    std::atomic<float> activeBias_[4][5];
    Lead activeLeads_[20];

    std::atomic<int> strikeMask_ { 0 };
    std::atomic<int> midiNote_[4] = {};
    std::atomic<float> midiVel_ { 0.8f };

    // Audio-thread state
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
