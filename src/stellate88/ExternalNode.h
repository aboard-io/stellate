// External plugin slot interface (pure C++17, JUCE-free).
// Supports CLAP, VST3, and AU plugins hosted natively or out-of-process, with
// Auto-Freeze stem fallback so songs containing desktop plugins play seamlessly
// on Web/WASM or machines where the plugin is unavailable or crashed.
#pragma once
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
};

struct ExternalMidiMsg {
    int32_t offset = 0;
    uint8_t status = 0;
    uint8_t d1 = 0;
    uint8_t d2 = 0;
    uint8_t pad = 0;
};

struct PluginSlotSpec {
    std::string pluginId;
    std::string name;
    std::string vendor;
    std::string bundlePath;
    PluginFormat format = PluginFormat::None;
    bool isInstrument = false;
    bool bypass = false;
    int reportedLatencySamples = 0;
    std::array<float, kMaxPluginMacros> macros { 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f };
    std::array<std::string, kMaxPluginMacros> macroNames;
    std::vector<uint8_t> stateBlob;
    // Auto-Freeze fallback: media ID of the pre-rendered stem for Web/WASM or missing-plugin playback.
    int frozenMediaId = 0;
    std::string frozenName;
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
    virtual int latencySamples() const = 0;
    virtual bool setParam(uint32_t id, float normalized01) = 0;
    virtual float getParam(uint32_t id) const = 0;
    virtual bool getState(std::vector<uint8_t>& out) const = 0;
    virtual bool setState(const std::vector<uint8_t>& data) = 0;
    virtual bool hasEditor() const { return false; }
    virtual bool openEditor() { return false; }
    virtual void closeEditor() {}
    virtual PluginState health() const { return PluginState::Live; }
    virtual bool reload() { return false; }
    virtual std::vector<PluginParamDesc> parameters() const { return {}; }
};

// Read-only view of a frozen stem buffer owned outside the audio thread.
struct FrozenStemBuffer {
    const float* L = nullptr;
    const float* R = nullptr;
    int64_t frames = 0;
    double sampleRate = 48000.0;

    bool valid() const { return L != nullptr && frames > 0; }
};

// Renders a frozen stem slice into planar stereo output buffers (zero allocation).
inline void renderFrozenFallback(const FrozenStemBuffer& stem,
                                 int64_t playFrame,
                                 float* outL, float* outR,
                                 int numSamples,
                                 bool addToOutput = false) {
    for (int i = 0; i < numSamples; ++i) {
        const int64_t idx = playFrame + i;
        float sL = 0.f, sR = 0.f;
        if (stem.valid() && idx >= 0 && idx < stem.frames) {
            sL = stem.L[idx];
            sR = stem.R != nullptr ? stem.R[idx] : sL;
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
    std::shared_ptr<ExternalPluginInstance> live;
    PluginSlotSpec spec;
    FrozenStemBuffer frozen;
    std::atomic<bool> crashed { false };
    std::atomic<int> reportedLatency { 0 };

    bool usingFreeze() const {
        if (spec.preferFreeze && frozen.valid()) return true;
        if (crashed.load(std::memory_order_acquire)) return frozen.valid();
        if (!live || live->health() == PluginState::Crashed) return frozen.valid();
        return false;
    }

    int effectiveLatencySamples() const {
        if (spec.bypass || usingFreeze()) return 0;
        if (crashed.load(std::memory_order_acquire)) return 0;
        if (!live || live->health() != PluginState::Live) return 0;
        return std::max(0, live->latencySamples());
    }

    PluginState currentState() const {
        if (crashed.load(std::memory_order_acquire)) {
            return frozen.valid() ? PluginState::Frozen : PluginState::Crashed;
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

    // Processes one block in-place for inserts (or generating into L/R for instruments).
    // Returns true if the live plugin executed, false if bypassed/frozen/fail-safe silence.
    bool processBlock(float* L, float* R, int n, int64_t playFrame,
                      const ExternalMidiMsg* midi = nullptr, int numMidi = 0) {
        if (spec.bypass) return false;
        if (spec.preferFreeze && frozen.valid()) {
            renderFrozenFallback(frozen, playFrame, L, R, n, false);
            return false;
        }
        const bool isLive = live && !crashed.load(std::memory_order_acquire) && live->health() == PluginState::Live;
        if (isLive) {
            float* io[2] = { L, R };
            live->process(io, 2, io, 2, n, midi, numMidi);
            if (live->health() == PluginState::Crashed) {
                crashed.store(true, std::memory_order_release);
                reportedLatency.store(0, std::memory_order_release);
                spec.state = PluginState::Crashed;
                if (frozen.valid()) renderFrozenFallback(frozen, playFrame, L, R, n, false);
                else { std::fill_n(L, n, 0.f); std::fill_n(R, n, 0.f); }
                return false;
            }
            reportedLatency.store(std::max(0, live->latencySamples()), std::memory_order_release);
            return true;
        }
        // Fail-safe fallback when crashed or unavailable (e.g. Web/WASM).
        if (frozen.valid()) {
            renderFrozenFallback(frozen, playFrame, L, R, n, false);
        } else if (crashed.load(std::memory_order_acquire) || spec.isInstrument) {
            std::fill_n(L, n, 0.f);
            std::fill_n(R, n, 0.f);
        }
        return false;
    }

    // Recovers a crashed slot by reloading its live instance and restoring state.
    bool reload() {
        if (!live) return false;
        const bool ok = live->reload();
        if (ok && live->health() == PluginState::Live) {
            if (!spec.stateBlob.empty()) live->setState(spec.stateBlob);
            crashed.store(false, std::memory_order_release);
            spec.state = PluginState::Live;
            spec.lastError.clear();
            reportedLatency.store(std::max(0, live->latencySamples()), std::memory_order_release);
            return true;
        }
        crashed.store(true, std::memory_order_release);
        spec.state = PluginState::Crashed;
        return false;
    }
};

} // namespace s88
