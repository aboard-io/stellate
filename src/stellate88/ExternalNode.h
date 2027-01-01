// External plugin slot interface (pure C++17, JUCE-free).
// Supports CLAP, VST3, and AU plugins hosted natively or out-of-process, with
// Auto-Freeze stem fallback so songs containing desktop plugins play seamlessly
// on Web/WASM or machines where the plugin is unavailable or crashed.
#pragma once
#include "Take.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {

enum class PluginFormat : uint8_t {
    None = 0,
    CLAP,
    VST3,
    AU,
};

enum class PluginState : uint8_t {
    Empty = 0,
    Live,
    Frozen,
    Crashed,
    Loading,
    Missing,
};

constexpr int kMaxPluginMacros = 8;
constexpr int kMaxPluginLatencySamples = 65535;

inline const char* pluginFormatName(PluginFormat f) {
    switch (f) {
    case PluginFormat::CLAP: return "CLAP";
    case PluginFormat::VST3: return "VST3";
    case PluginFormat::AU:   return "AU";
    default:                 return "NONE";
    }
}

inline PluginFormat pluginFormatFrom(const std::string& s) {
    if (s == "CLAP" || s == "clap") return PluginFormat::CLAP;
    if (s == "VST3" || s == "vst3") return PluginFormat::VST3;
    if (s == "AU" || s == "au" || s == "AudioUnit") return PluginFormat::AU;
    return PluginFormat::None;
}

inline const char* pluginStateName(PluginState st) {
    switch (st) {
    case PluginState::Live:    return "Live";
    case PluginState::Frozen:  return "Frozen";
    case PluginState::Crashed: return "Crashed";
    case PluginState::Loading: return "Loading";
    case PluginState::Missing: return "Missing";
    default:                   return "Empty";
    }
}

struct PluginParamDesc {
    uint32_t id = 0;
    std::string name;
    float minVal = 0.f;
    float maxVal = 1.f;
    float defVal = 0.f;
    float value = 0.f;
    std::string unit;
    int steps = 0;
    bool automatable = true;
    std::string displayText;
};

struct ExternalMidiMsg {
    int32_t offset = 0;
    uint8_t status = 0;
    uint8_t d1 = 0;
    uint8_t d2 = 0;
    uint8_t pad = 0;
};

struct ExternalParamChange {
    int32_t offset = 0;
    uint32_t paramId = 0;
    float value = 0.f;
};

struct ExternalTransport {
    uint32_t playing = 0;
    uint32_t looping = 0;
    double bpm = 120.0;
    double ppqPosition = 0.0;
    double barStartPpq = 0.0;
    int32_t timeSigNum = 4;
    int32_t timeSigDen = 4;
    int64_t samplePos = 0;
    double loopStartPpq = 0.0;
    double loopEndPpq = 0.0;
};

struct ExternalProcessContext {
    const ExternalMidiMsg* midi = nullptr;
    int numMidi = 0;
    const ExternalParamChange* params = nullptr;
    int numParams = 0;
    const float* sideL = nullptr;
    const float* sideR = nullptr;
    ExternalTransport transport {};
};

struct PluginMacroBinding {
    uint32_t paramId = 0;
    std::string name;
    float lo = 0.f;
    float hi = 1.f;
    bool bound = false;
};

struct PluginSlotSpec {
    std::vector<std::pair<uint32_t, float>> params;
    int slot = 0;
    std::string uid;
    std::string pluginId;
    std::string name;
    std::string vendor;
    std::string bundlePath;
    std::string fileOrIdentifier;
    int uniqueId = 0;
    int deprecatedUid = 0;
    PluginFormat format = PluginFormat::None;
    bool isInstrument = false;
    bool bypass = false;
    int reportedLatencySamples = 0;
    std::array<float, kMaxPluginMacros> macros { 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f };
    std::array<std::string, kMaxPluginMacros> macroNames;
    std::array<PluginMacroBinding, kMaxPluginMacros> macroMap {};
    std::vector<uint8_t> stateBlob;
    std::string stateRef;
    bool untrustedState = false;
    // Auto-Freeze fallback: media ID of the pre-rendered stem for Web/WASM or missing-plugin playback.
    int frozenMediaId = 0;
    std::string frozenName;
    std::string frozenHash;
    bool preferFreeze = false;
    PluginState state = PluginState::Empty;
    std::string lastError;

    bool empty() const { return pluginId.empty() && name.empty() && frozenMediaId <= 0; }

    PluginState effectiveState(bool hasLiveInstance) const {
        if (empty()) return PluginState::Empty;
        if (state == PluginState::Crashed) return PluginState::Crashed;
        if (preferFreeze && frozenMediaId > 0) return PluginState::Frozen;
        if (hasLiveInstance) return PluginState::Live;
        if (frozenMediaId > 0) return PluginState::Frozen;
        return state == PluginState::Loading ? PluginState::Loading : PluginState::Missing;
    }
};

// JUCE-free abstract runtime instance of a hosted plugin (in-process or sandboxed out-of-process).
class ExternalPluginInstance {
public:
    virtual ~ExternalPluginInstance() = default;
    virtual const PluginSlotSpec& spec() const = 0;
    virtual void prepare(double sampleRate, int maxBlock) = 0;
    virtual void reset() = 0;
    virtual void process(float* const* inCh, int numIn,
                         float* const* outCh, int numOut,
                         int numSamples,
                         const ExternalMidiMsg* midi, int numMidi) = 0;
    virtual void processWithContext(float* const* inCh, int numIn,
                                    float* const* outCh, int numOut,
                                    int numSamples,
                                    const ExternalProcessContext& ctx) {
        process(inCh, numIn, outCh, numOut, numSamples, ctx.midi, ctx.numMidi);
    }
    virtual void setNonRealtime(bool) {}
    virtual int latencySamples() const = 0;
    virtual bool setParam(uint32_t id, float normalized01) = 0;
    virtual float getParam(uint32_t id) const = 0;
    virtual bool getState(std::vector<uint8_t>& out) const = 0;
    virtual bool setState(const std::vector<uint8_t>& data) = 0;
    virtual bool popTouch(uint32_t&) { return false; }
    virtual bool popGestureEnd(uint32_t&, float&) { return false; }
    virtual bool popGestureEnd(uint32_t& id, float& value, float& startValue) {
        startValue = -1.f;
        return popGestureEnd(id, value);
    }
    virtual void tickGestures() {}
#ifndef __EMSCRIPTEN__ // (a page has no workers, and its engine stays as it is)
    // The side input is switched on only while something is fed to it: an effect that hears it, hears silence otherwise.
    virtual bool sideDiffers(bool /*fed*/) const { return false; }
    virtual void useSide(bool /*fed*/) {}   // prepares again, so never while a block plays
#endif
    virtual bool hasEditor() const { return false; }
    virtual bool openEditor() { return false; }
    virtual void closeEditor() {}
    virtual PluginState health() const { return PluginState::Live; }
    virtual bool needsWorkerKill() const { return false; }
    virtual bool lastBlockMissed() const { return false; }
    virtual bool reload() { return false; }
    virtual std::vector<PluginParamDesc> parameters() const { return {}; }
    virtual std::string paramDisplayText(uint32_t) const { return {}; }
};

// Read-only view of a frozen stem buffer owned outside the audio thread.
struct FrozenStemBuffer {
    const float* L = nullptr;
    const float* R = nullptr;
    int64_t frames = 0;
    double sampleRate = 48000.0;

    std::shared_ptr<const Take> take;
    double outputRate = 48000;
    bool valid() const { return (take || L) && frames > 0; }
};

// Renders a frozen stem slice into planar stereo output buffers (zero allocation).
inline void renderFrozenFallback(const FrozenStemBuffer& stem,
                                 int64_t playFrame,
                                 float* outL, float* outR,
                                 int numSamples,
                                 bool addToOutput = false) {
    const double ratio = (stem.outputRate > 0.0 && stem.sampleRate > 0.0) ? (stem.sampleRate / stem.outputRate) : 1.0;
    for (int i = 0; i < numSamples; ++i) {
        const int64_t idx = playFrame + i;
        float sL = 0.f, sR = 0.f;
        if (stem.take && idx >= 0) {
            const double x = double(idx) * ratio;
            const long at = long(x);
            const float f = float(x - double(at));
            auto read = [&](int c) { return (1-f)*stem.take->at(at,c) + f*stem.take->at(at+1,c); };
            sL = read(0);
            sR = read(1);
        } else if (stem.L && idx >= 0) {
            const double x = double(idx) * ratio;
            const int64_t at = int64_t(x);
            if (at >= 0 && at < stem.frames) {
                const float f = float(x - double(at));
                const int64_t at1 = std::min(at + 1, stem.frames - 1);
                sL = (1.f - f) * stem.L[at] + f * stem.L[at1];
                const float* R = stem.R != nullptr ? stem.R : stem.L;
                sR = (1.f - f) * R[at] + f * R[at1];
            }
        }
        if (addToOutput) {
            outL[i] += sL;
            outR[i] += sR;
        } else {
            outL[i] = sL;
            outR[i] = sR;
        }
    }
}

// Combined runtime slot managing live execution, crash isolation, and Auto-Freeze fallback.
struct ExternalHostSlot {
    static constexpr int kCrashFadeSamples = 64;

    std::shared_ptr<ExternalPluginInstance> live;
    PluginSlotSpec spec;
    FrozenStemBuffer frozen;
    std::atomic<bool> crashed { false };
    std::atomic<bool> needsKill { false };
    std::atomic<bool> lowLatencyBypass { false };
    std::atomic<bool> stateAwaitingApproval { false };
    std::atomic<bool> stateDeclined { false };
    std::atomic<int> reportedLatency { 0 };
    // Audio-thread-only state for click-free 64-sample crash/hang fade and bypass MIDI silence.
    int fadeRemaining = 0;
    float lastOutL = 0.f;
    float lastOutR = 0.f;
    bool needsMidiSilence = false;
    uint16_t activeMidiChannels = 0;

    // A clone may capture one slot before its downstream inserts, fader and sends.
    float* capture = nullptr;
    int captureFrames = 0;
    int captureSkip = 0;
    int captureWritten = 0;
    void record(const float* L, const float* R, int n) {
        if (!capture || n <= 0) return;
        int i = 0;
        if (captureSkip > 0) {
            const int drop = std::min(captureSkip, n);
            captureSkip -= drop;
            i += drop;
        }
        while (i < n && captureWritten < captureFrames) {
            capture[2 * captureWritten] = L[i];
            capture[2 * captureWritten + 1] = R[i];
            ++captureWritten;
            ++i;
        }
    }
    bool usingFreeze() const {
        if (spec.preferFreeze && frozen.valid()) return true;
        if (stateAwaitingApproval.load(std::memory_order_acquire) ||
            stateDeclined.load(std::memory_order_acquire)) return frozen.valid();
        if (crashed.load(std::memory_order_acquire)) return frozen.valid();
        if (!live || live->health() == PluginState::Crashed) return frozen.valid();
        return false;
    }

    int effectiveLatencySamples() const {
        if (spec.bypass || lowLatencyBypass.load(std::memory_order_relaxed) || usingFreeze()) return 0;
        if (stateAwaitingApproval.load(std::memory_order_acquire) ||
            stateDeclined.load(std::memory_order_acquire)) return 0;
        if (crashed.load(std::memory_order_acquire)) return 0;
        if (!live || live->health() != PluginState::Live) return 0;
        return std::clamp(live->latencySamples(), 0, kMaxPluginLatencySamples);
    }

    PluginState currentState() const {
        if (crashed.load(std::memory_order_acquire)) {
            return frozen.valid() ? PluginState::Frozen : PluginState::Crashed;
        }
        if (stateAwaitingApproval.load(std::memory_order_acquire) ||
            stateDeclined.load(std::memory_order_acquire)) {
            return (frozen.valid() || spec.frozenMediaId > 0) ? PluginState::Frozen : PluginState::Missing;
        }
        if (spec.preferFreeze && frozen.valid()) return PluginState::Frozen;
        if (live) {
            const PluginState h = live->health();
            if (h == PluginState::Crashed) return frozen.valid() ? PluginState::Frozen : PluginState::Crashed;
            return h;
        }
        if (frozen.valid() || spec.frozenMediaId > 0) return PluginState::Frozen;
        return spec.empty() ? PluginState::Empty : PluginState::Missing;
    }

    void renderFailSafe(float* L, float* R, int n, int64_t playFrame, bool forceSilence) {
        if (frozen.valid()) {
            renderFrozenFallback(frozen, playFrame, L, R, n, false);
        } else if (forceSilence) {
            std::fill_n(L, n, 0.f);
            std::fill_n(R, n, 0.f);
        }
        if (fadeRemaining > 0) {
            const int take = std::min(n, fadeRemaining);
            for (int i = 0; i < take; ++i) {
                const float w = float(fadeRemaining) / float(kCrashFadeSamples);
                L[i] = lastOutL * w + L[i] * (1.f - w);
                R[i] = lastOutR * w + R[i] * (1.f - w);
                --fadeRemaining;
            }
        }
    }

    // Processes one block in-place for inserts (or generating into L/R for instruments).
    // Returns true if the live plugin executed, false if bypassed/frozen/fail-safe silence.
    // Audio-thread safe: zero heap allocations, zero locks.
    bool processBlock(float* L, float* R, int n, int64_t playFrame,
                      const ExternalProcessContext& ctx) {
        if (spec.bypass) return false;
        if (stateAwaitingApproval.load(std::memory_order_acquire) ||
            stateDeclined.load(std::memory_order_acquire)) {
            fadeRemaining = 0;
            renderFailSafe(L, R, n, playFrame, true);
            return false;
        }
        if (spec.preferFreeze && frozen.valid()) {
            fadeRemaining = 0;
            renderFrozenFallback(frozen, playFrame, L, R, n, false);
            return false;
        }
        ExternalPluginInstance* inst = live.get();
        const bool isLive = inst && !crashed.load(std::memory_order_acquire) && inst->health() == PluginState::Live;
        if (isLive) {
            float* io[2] = { L, R };
            inst->processWithContext(io, 2, io, 2, n, ctx);
            if (inst->health() == PluginState::Crashed) {
                crashed.store(true, std::memory_order_release);
                reportedLatency.store(0, std::memory_order_release);
                needsKill.store(true, std::memory_order_release);
                fadeRemaining = kCrashFadeSamples;
                renderFailSafe(L, R, n, playFrame, true);
                return false;
            }
            if (n > 0 && !inst->lastBlockMissed()) {
                lastOutL = L[n - 1];
                lastOutR = R[n - 1];
            }
            fadeRemaining = 0;
            reportedLatency.store(std::clamp(inst->latencySamples(), 0, kMaxPluginLatencySamples), std::memory_order_release);
            record(L, R, n);
            return true;
        }
        // Fail-safe fallback when crashed or unavailable (e.g. Web/WASM).
        renderFailSafe(L, R, n, playFrame, crashed.load(std::memory_order_acquire) || spec.isInstrument);
        return false;
    }

    bool processBlock(float* L, float* R, int n, int64_t playFrame,
                      const ExternalMidiMsg* midi = nullptr, int numMidi = 0) {
        ExternalProcessContext ctx {};
        ctx.midi = midi;
        ctx.numMidi = numMidi;
        return processBlock(L, R, n, playFrame, ctx);
    }

    // Recovers a crashed slot by reloading its live instance and restoring state.
    bool reload() {
        if (!live) return false;
        const bool ok = live->reload();
        if (ok && live->health() == PluginState::Live) {
            if (!spec.stateBlob.empty()) live->setState(spec.stateBlob);
            crashed.store(false, std::memory_order_release);
            needsKill.store(false, std::memory_order_release);
            fadeRemaining = 0;
            lastOutL = lastOutR = 0.f;
            spec.state = PluginState::Live;
            spec.lastError.clear();
            reportedLatency.store(std::clamp(live->latencySamples(), 0, kMaxPluginLatencySamples), std::memory_order_release);
            return true;
        }
        crashed.store(true, std::memory_order_release);
        spec.state = PluginState::Crashed;
        return false;
    }
};

} // namespace s88
