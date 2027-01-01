// Standalone out-of-process plugin sandbox worker executable (s88-plugin-worker).
// Communicates with the host over:
//   - POSIX shared memory (ShmAudioBlock) + dedicated lock-free RT doorbell for audio/MIDI/params/transport
//   - AF_UNIX socket for control, state, parameter descriptors, and native editor windows
// Supports CLAP, builtin:// probes (gain, latency, crash, synth, hang), and VST3/AU under S88_HAS_JUCE.
#include "ClapHost.h"
#include "SandboxProtocol.h"
#include "../stellate88/Json.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cerrno>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <memory>
#include <mutex>
#include <poll.h>
#include <string>
#include <thread>
#include <unistd.h>
#include <vector>

#if defined(__APPLE__)
#include <mach/mach.h>
#include <mach/mach_time.h>
#include <mach/thread_policy.h>
#include <pthread.h>
#include <pthread/qos.h>
#endif

#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_gui_extra/juce_gui_extra.h>
#if defined(__APPLE__)
#include <AudioToolbox/AudioToolbox.h>
#endif
#endif

namespace fs = std::filesystem;
using namespace s88;
using namespace s88::host;

namespace {

int64_t fileMtimeSec(const std::string& p) {
    std::error_code ec;
    const auto ft = fs::last_write_time(p, ec);
    if (ec) return 0;
    const auto sctp = std::chrono::time_point_cast<std::chrono::seconds>(
        ft - fs::file_time_type::clock::now() + std::chrono::system_clock::now());
    return int64_t(sctp.time_since_epoch().count());
}

[[maybe_unused]] uint32_t fnv1a32(const std::string& s) {
    uint32_t h = 2166136261u;
    for (unsigned char c : s) {
        h ^= uint32_t(c);
        h *= 16777619u;
    }
    return h;
}

// Built-in deterministic synthetic plugins used for --self-test, crash isolation,
// hang timeout recovery, and MIDI synthesis verification (zero third-party bundles required).
class BuiltinGainPlugin final : public ExternalPluginInstance {
public:
    explicit BuiltinGainPlugin(const std::string& id, bool crashMode, int fixedLatency, bool hangMode = false)
        : isCrash(crashMode), isHang(hangMode), fixedLat(fixedLatency) {
        info.pluginId = id;
        info.name = hangMode ? "Sandbox Hang Probe"
            : crashMode ? "Sandbox Crash Probe"
            : (fixedLatency > 0 ? "Sandbox Latency Probe" : "Sandbox Gain");
        info.vendor = "STELLATE";
        info.format = PluginFormat::CLAP;
        info.state = PluginState::Live;
        info.reportedLatencySamples = fixedLatency;
        info.macroNames = { "Gain", "Latency", "Crash", "", "", "", "", "" };
        delayBuf[0].assign(65536, 0.f);
        delayBuf[1].assign(65536, 0.f);
    }

    const PluginSlotSpec& spec() const override { return info; }
    void prepare(double sr, int) override { sampleRate = sr; reset(); }
    void setNonRealtime(bool offline) override { offlineMode.store(offline, std::memory_order_relaxed); }
    void reset() override {
        std::fill(delayBuf[0].begin(), delayBuf[0].end(), 0.f);
        std::fill(delayBuf[1].begin(), delayBuf[1].end(), 0.f);
        writePos = 0;
    }

    void process(float* const* inCh, int numIn, float* const* outCh, int numOut, int n,
                 const ExternalMidiMsg*, int) override {
        const float trig = trigger.load(std::memory_order_relaxed);
        if (isHang && trig >= 0.5f) {
            ::usleep(2000000);
        }
        if (isCrash && trig >= 0.5f) {
            std::fflush(stdout);
            std::fflush(stderr);
            std::raise(SIGABRT);
            std::_Exit(134);
        }
        const float g = gain.load(std::memory_order_relaxed);
        const int dynLat = dynamicLat.load(std::memory_order_relaxed);
        const int d = std::clamp(fixedLat > 0 ? fixedLat : dynLat, 0, 65535);
        for (int c = 0; c < numOut; ++c) {
            const float* src = (c < numIn && inCh[c]) ? inCh[c] : (numIn > 0 && inCh[0] ? inCh[0] : nullptr);
            float* dst = outCh[c];
            if (!dst) continue;
            if (d == 0 || c >= 2) {
                for (int i = 0; i < n; ++i) dst[i] = (src ? src[i] : 0.f) * g;
            } else {
                auto& ring = delayBuf[size_t(c)];
                size_t w = writePos;
                for (int i = 0; i < n; ++i) {
                    ring[w] = src ? src[i] : 0.f;
                    dst[i] = ring[(w + 65536 - size_t(d)) & 65535u] * g;
                    w = (w + 1) & 65535u;
                }
            }
        }
        if (fixedLat > 0 || dynLat > 0) writePos = (writePos + size_t(n)) & 65535u;
    }

    void processWithContext(float* const* inCh, int numIn, float* const* outCh, int numOut, int n,
                            const ExternalProcessContext& ctx) override {
        for (int i = 0; i < ctx.numParams; ++i) {
            if (ctx.params) setParam(ctx.params[i].paramId, ctx.params[i].value);
        }
        process(inCh, numIn, outCh, numOut, n, ctx.midi, ctx.numMidi);
    }

    int latencySamples() const override { return fixedLat > 0 ? fixedLat : dynamicLat.load(std::memory_order_relaxed); }

    bool setParam(uint32_t id, float v) override {
        v = std::clamp(v, 0.f, 1.f);
        if (id == 0) {
            gain.store(v * 2.f, std::memory_order_relaxed);
            if (isCrash || isHang) trigger.store(v, std::memory_order_relaxed);
            return true;
        }
        if (id == 1) {
            dynamicLat.store(int(std::lround(v * 65535.f)), std::memory_order_relaxed);
            return true;
        }
        if (id == 2 && (isCrash || isHang)) { trigger.store(v, std::memory_order_relaxed); return true; }
        return false;
    }

    float getParam(uint32_t id) const override {
        if (id == 0) return std::clamp(gain.load(std::memory_order_relaxed) * 0.5f, 0.f, 1.f);
        if (id == 1) return float(dynamicLat.load(std::memory_order_relaxed)) / 65535.f;
        if (id == 2) return trigger.load(std::memory_order_relaxed);
        return 0.f;
    }

    bool getState(std::vector<uint8_t>& out) const override {
        out.resize(12);
        const float g = gain.load(std::memory_order_relaxed);
        const int dl = dynamicLat.load(std::memory_order_relaxed);
        const float tr = trigger.load(std::memory_order_relaxed);
        std::memcpy(out.data(), &g, 4);
        std::memcpy(out.data() + 4, &dl, 4);
        std::memcpy(out.data() + 8, &tr, 4);
        return true;
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (data.size() < 8) return false;
        float g = 1.f, tr = 0.f;
        int dl = 0;
        std::memcpy(&g, data.data(), 4);
        std::memcpy(&dl, data.data() + 4, 4);
        if (data.size() >= 12) std::memcpy(&tr, data.data() + 8, 4);
        gain.store(g, std::memory_order_relaxed);
        dynamicLat.store(dl, std::memory_order_relaxed);
        trigger.store(tr, std::memory_order_relaxed);
        info.reportedLatencySamples = latencySamples();
        return true;
    }

    std::vector<PluginParamDesc> parameters() const override {
        const float trig = trigger.load(std::memory_order_relaxed);
        return {
            { 0, "Gain", 0.f, 1.f, 0.5f, getParam(0), "x", 0, true, paramDisplayText(0) },
            { 1, "Latency", 0.f, 1.f, 0.f, getParam(1), "smp", 65535, true, paramDisplayText(1) },
            { 2, isHang ? "Hang" : "Crash", 0.f, 1.f, 0.f, trig, "", 1, false, trig >= 0.5f ? "Armed" : "Safe" },
        };
    }

    std::string paramDisplayText(uint32_t id) const override {
        char b[48] {};
        if (id == 0) std::snprintf(b, sizeof b, "%.2f x", gain.load(std::memory_order_relaxed));
        else if (id == 1) std::snprintf(b, sizeof b, "%d smp", latencySamples());
        else if (id == 2) std::snprintf(b, sizeof b, "%s", trigger.load(std::memory_order_relaxed) >= 0.5f ? "Armed" : "Safe");
        return b;
    }

private:
    PluginSlotSpec info;
    bool isCrash = false;
    bool isHang = false;
    int fixedLat = 0;
    std::atomic<int> dynamicLat { 0 };
    std::atomic<float> gain { 1.f };
    std::atomic<float> trigger { 0.f };
    std::atomic<bool> offlineMode { false };
    double sampleRate = 48000.0;
    std::vector<float> delayBuf[2];
    size_t writePos = 0;
};

// Built-in deterministic polyphonic MIDI probe instrument (`builtin://synth`).
class BuiltinSynthPlugin final : public ExternalPluginInstance {
public:
    BuiltinSynthPlugin() {
        info.pluginId = "builtin://synth";
        info.name = "Sandbox Synth";
        info.vendor = "STELLATE";
        info.format = PluginFormat::CLAP;
        info.isInstrument = true;
        info.state = PluginState::Live;
        info.macroNames = { "Gain", "Cutoff", "Release", "Pitch", "", "", "", "" };
    }

    const PluginSlotSpec& spec() const override { return info; }
    void prepare(double sr, int) override { sampleRate = std::max(8000.0, sr); reset(); }
    void setNonRealtime(bool offline) override { offlineMode.store(offline, std::memory_order_relaxed); }
    void reset() override {
        for (auto& v : voices) v = Voice {};
        bendSemis = 0.f;
        modWheel = 0.f;
    }

    void process(float* const* inCh, int numIn, float* const* outCh, int numOut, int n,
                 const ExternalMidiMsg* midi, int numMidi) override {
        ExternalProcessContext ctx {};
        ctx.midi = midi;
        ctx.numMidi = numMidi;
        processWithContext(inCh, numIn, outCh, numOut, n, ctx);
    }

    void processWithContext(float* const*, int, float* const* outCh, int numOut, int n,
                            const ExternalProcessContext& ctx) override {
        for (int c = 0; c < numOut; ++c) if (outCh && outCh[c]) std::fill_n(outCh[c], n, 0.f);
        if (n <= 0 || numOut <= 0 || !outCh || !outCh[0]) return;
        int mi = 0, pi = 0;
        constexpr double twoPi = 6.28318530717958647692;
        for (int i = 0; i < n; ++i) {
            while (pi < ctx.numParams && ctx.params && ctx.params[pi].offset <= i) {
                setParam(ctx.params[pi].paramId, ctx.params[pi].value);
                ++pi;
            }
            while (mi < ctx.numMidi && ctx.midi && ctx.midi[mi].offset <= i) {
                const auto& m = ctx.midi[mi++];
                const uint8_t type = m.status & 0xF0;
                if (type == 0x90 && m.d2 > 0) {
                    noteOn(m.d1 & 127, float(m.d2) / 127.f);
                } else if (type == 0x80 || (type == 0x90 && m.d2 == 0)) {
                    noteOff(m.d1 & 127);
                } else if (type == 0xE0) {
                    const int v14 = int(m.d1 & 127) | (int(m.d2 & 127) << 7);
                    bendSemis = float(v14 - 8192) / 8192.f * 2.f;
                } else if (type == 0xB0 && (m.d1 & 127) == 1) {
                    modWheel = float(m.d2 & 127) / 127.f;
                } else if (type == 0xB0 && ((m.d1 & 127) == 120 || (m.d1 & 127) == 123)) {
                    for (auto& v : voices) v.active = false;
                }
            }
            float sample = 0.f;
            const float relSec = releaseSec.load(std::memory_order_relaxed);
            const float det = detuneSemis.load(std::memory_order_relaxed);
            const float br = bright.load(std::memory_order_relaxed);
            const float g = gain.load(std::memory_order_relaxed);
            const float relCoef = std::exp(-1.f / float(std::max(0.002f, relSec) * float(sampleRate)));
            for (auto& v : voices) {
                if (!v.active) continue;
                const double noteHz = 440.0 * std::pow(2.0, (double(v.note) - 69.0 + double(bendSemis) + double(det)) / 12.0);
                const float sine = std::sin(float(v.phase * twoPi));
                v.phase += noteHz / sampleRate;
                if (v.phase >= 1.0) v.phase -= 1.0;
                if (v.held) v.env = std::min(1.f, v.env + 0.01f);
                else {
                    v.env *= relCoef;
                    if (v.env < 1e-4f) { v.active = false; continue; }
                }
                const float tone = sine * (1.f - 0.15f * modWheel) + (v.phase > 0.5 ? 0.15f : -0.15f) * modWheel * br;
                sample += tone * v.env * v.vel * 0.25f;
            }
            const float y = sample * g;
            for (int c = 0; c < numOut; ++c) if (outCh[c]) outCh[c][i] = y;
        }
    }

    int latencySamples() const override { return 0; }

    bool setParam(uint32_t id, float v) override {
        v = std::clamp(v, 0.f, 1.f);
        if (id == 0) { gain.store(v * 2.f, std::memory_order_relaxed); return true; }
        if (id == 1) { bright.store(v, std::memory_order_relaxed); return true; }
        if (id == 2) { releaseSec.store(0.005f + v * 1.5f, std::memory_order_relaxed); return true; }
        if (id == 3) { detuneSemis.store((v - 0.5f) * 24.f, std::memory_order_relaxed); return true; }
        return false;
    }

    float getParam(uint32_t id) const override {
        if (id == 0) return std::clamp(gain.load(std::memory_order_relaxed) * 0.5f, 0.f, 1.f);
        if (id == 1) return bright.load(std::memory_order_relaxed);
        if (id == 2) return std::clamp((releaseSec.load(std::memory_order_relaxed) - 0.005f) / 1.5f, 0.f, 1.f);
        if (id == 3) return std::clamp(detuneSemis.load(std::memory_order_relaxed) / 24.f + 0.5f, 0.f, 1.f);
        return 0.f;
    }

    bool getState(std::vector<uint8_t>& out) const override {
        out.resize(16);
        const float g = gain.load(std::memory_order_relaxed);
        const float br = bright.load(std::memory_order_relaxed);
        const float rel = releaseSec.load(std::memory_order_relaxed);
        const float det = detuneSemis.load(std::memory_order_relaxed);
        std::memcpy(out.data(), &g, 4);
        std::memcpy(out.data() + 4, &br, 4);
        std::memcpy(out.data() + 8, &rel, 4);
        std::memcpy(out.data() + 12, &det, 4);
        return true;
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (data.size() < 16) return false;
        float g = 1.f, br = 0.5f, rel = 0.15f, det = 0.f;
        std::memcpy(&g, data.data(), 4);
        std::memcpy(&br, data.data() + 4, 4);
        std::memcpy(&rel, data.data() + 8, 4);
        std::memcpy(&det, data.data() + 12, 4);
        gain.store(g, std::memory_order_relaxed);
        bright.store(br, std::memory_order_relaxed);
        releaseSec.store(rel, std::memory_order_relaxed);
        detuneSemis.store(det, std::memory_order_relaxed);
        return true;
    }

    std::vector<PluginParamDesc> parameters() const override {
        return {
            { 0, "Gain", 0.f, 1.f, 0.5f, getParam(0), "x", 0, true, paramDisplayText(0) },
            { 1, "Brightness", 0.f, 1.f, 0.5f, bright.load(std::memory_order_relaxed), "%", 0, true, paramDisplayText(1) },
            { 2, "Release", 0.f, 1.f, 0.1f, getParam(2), "ms", 0, true, paramDisplayText(2) },
            { 3, "Tune", 0.f, 1.f, 0.5f, getParam(3), "st", 24, true, paramDisplayText(3) },
        };
    }

    std::string paramDisplayText(uint32_t id) const override {
        char b[48] {};
        if (id == 0) std::snprintf(b, sizeof b, "%.2f x", gain.load(std::memory_order_relaxed));
        else if (id == 1) std::snprintf(b, sizeof b, "%d%%", int(std::lround(bright.load(std::memory_order_relaxed) * 100.f)));
        else if (id == 2) std::snprintf(b, sizeof b, "%d ms", int(std::lround(releaseSec.load(std::memory_order_relaxed) * 1000.f)));
        else if (id == 3) std::snprintf(b, sizeof b, "%+.1f st", detuneSemis.load(std::memory_order_relaxed));
        return b;
    }

private:
    struct Voice { bool active = false; bool held = false; int note = 60; float vel = 0.f; float env = 0.f; double phase = 0.0; };
    void noteOn(int note, float vel) {
        size_t pick = 0;
        for (size_t i = 0; i < voices.size(); ++i) {
            if (!voices[i].active) { pick = i; break; }
            if (voices[i].env < voices[pick].env) pick = i;
        }
        voices[pick] = { true, true, note, vel, 0.f, 0.0 };
    }
    void noteOff(int note) {
        for (auto& v : voices) if (v.active && v.note == note) v.held = false;
    }
    PluginSlotSpec info;
    std::array<Voice, 16> voices {};
    double sampleRate = 48000.0;
    std::atomic<float> gain { 1.f };
    std::atomic<float> bright { 0.5f };
    std::atomic<float> releaseSec { 0.15f };
    std::atomic<float> detuneSemis { 0.f };
    std::atomic<bool> offlineMode { false };
    float bendSemis = 0.f;
    float modWheel = 0.f;
};

#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
struct ShmPlayHead final : public juce::AudioPlayHead {
    ExternalTransport t {};
    juce::Optional<PositionInfo> getPosition() const override {
        PositionInfo p;
        p.setIsPlaying(t.playing != 0);
        p.setIsLooping(t.looping != 0);
        p.setBpm(t.bpm > 0.0 ? t.bpm : 120.0);
        p.setPpqPosition(t.ppqPosition);
        p.setPpqPositionOfLastBarStart(t.barStartPpq);
        p.setTimeSignature(TimeSignature { std::max(1, int(t.timeSigNum)), std::max(1, int(t.timeSigDen)) });
        p.setTimeInSamples(t.samplePos);
        if (t.looping) p.setLoopPoints(LoopPoints { t.loopStartPpq, t.loopEndPpq });
        return p;
    }
};

class PluginEditorWindow final : public juce::DocumentWindow {
public:
    PluginEditorWindow(const juce::String& title, std::function<void()> onClose)
        : juce::DocumentWindow(title, juce::Colours::lightgrey, juce::DocumentWindow::closeButton),
          closeCb(std::move(onClose)) {
        setUsingNativeTitleBar(true);
        setAlwaysOnTop(true);
    }
    void closeButtonPressed() override {
        if (closeCb) closeCb();
    }
private:
    std::function<void()> closeCb;
};

class JuceWorkerPlugin final : public ExternalPluginInstance, private juce::AudioProcessorParameter::Listener {
    ShmAudioBlock* shmBlock = nullptr;
    GestureDebouncer debouncer;
    std::atomic<int> suppressHostCallbacks { 0 };
    std::atomic<int64_t> suppressUntilNs { 0 };

    void applyAudioUnitOffline(bool offline) {
#if defined(__APPLE__)
        if (!inst) return;
        if (auto* au = inst->getAudioUnitClient()) {
            const UInt32 flag = offline ? 1u : 0u;
            AudioUnitSetProperty(au->getAudioUnitHandle(), kAudioUnitProperty_OfflineRender,
                                 kAudioUnitScope_Global, 0, &flag, sizeof(flag));
        }
#else
        (void)offline;
#endif
    }

    void parameterValueChanged(int index, float newValue) override {
        if (!shmBlock || index < 0 || size_t(index) >= paramEntries.size()) return;
        auto& entry = paramEntries[size_t(index)];
        const float prevVal = entry.lastKnownVal.exchange(newValue, std::memory_order_acq_rel);
        if (suppressHostCallbacks.load(std::memory_order_acquire) > 0) return;
        const int64_t nowNs = monotonicNowNs();
        if (nowNs < suppressUntilNs.load(std::memory_order_acquire)) return;
        const int64_t setAt = entry.lastHostSetNs.load(std::memory_order_acquire);
        if (setAt > 0 && (nowNs - setAt) < 250000000LL &&
            std::fabs(newValue - entry.lastHostVal.load(std::memory_order_acquire)) < 1e-4f) {
            return;
        }
        if (debouncer.onValueChanged(entry.id, newValue, nowNs, prevVal)) {
            shmBlock->touch.store((uint64_t(1) << 32) | entry.id, std::memory_order_release);
        }
    }
    void parameterGestureChanged(int index, bool starting) override {
        if (!shmBlock || index < 0 || size_t(index) >= paramEntries.size()) return;
        auto& entry = paramEntries[size_t(index)];
        if (starting) {
            const float startVal = entry.p ? entry.p->getValue() : entry.lastKnownVal.load(std::memory_order_acquire);
            entry.lastKnownVal.store(startVal, std::memory_order_release);
            debouncer.onGestureBegin(entry.id, startVal);
            shmBlock->touch.store((uint64_t(1) << 32) | entry.id, std::memory_order_release);
        } else if (entry.p) {
            const float endVal = entry.p->getValue();
            entry.lastKnownVal.store(endVal, std::memory_order_release);
            debouncer.onGestureEnd(entry.id, endVal, [&](uint32_t id, float v, float sv) {
                shmBlock->pushGesture(id, v, sv);
            });
        }
    }
public:
    JuceWorkerPlugin(std::unique_ptr<juce::AudioPluginInstance> p, PluginSlotSpec s, ShmAudioBlock* shm)
        : shmBlock(shm), inst(std::move(p)), info(std::move(s)) {
        info.state = PluginState::Live;
        inst->setPlayHead(&playHead);
        const auto& ps = inst->getParameters();
        paramEntries.reserve(size_t(ps.size()));
        for (int i = 0; i < ps.size(); ++i) {
            uint32_t id = uint32_t(i);
            if (auto* wid = dynamic_cast<juce::AudioProcessorParameterWithID*>(ps[i])) {
                const std::string raw = wid->paramID.toStdString();
                char* end = nullptr;
                const unsigned long parsed = std::strtoul(raw.c_str(), &end, 10);
                id = (!raw.empty() && end && *end == '\0') ? uint32_t(parsed) : fnv1a32(raw);
            }
            paramEntries.emplace_back(id, ps[i]);
        }
        for (auto& e : paramEntries) e.p->addListener(this);
        buf.setSize(std::max(4, std::max(inst->getTotalNumInputChannels(), inst->getTotalNumOutputChannels())), int(kShmMaxFrames));
    }

    ~JuceWorkerPlugin() override {
        closeEditor();
        for (auto& e : paramEntries) e.p->removeListener(this);
        if (inst) inst->setPlayHead(nullptr);
    }

    const PluginSlotSpec& spec() const override { return info; }

    void prepare(double sr, int maxBlock) override {
        if (!inst) return;
        const int bs = std::clamp(maxBlock, 16, int(kShmMaxFrames));
        inst->releaseResources();
        preparedRate = sr;
        preparedBlock = bs;
        inst->enableAllBuses();
        sidePort = inst->getBusCount(true) > 1;
        if (!sideOn) for (int i = 1; i < inst->getBusCount(true); ++i) inst->getBus(true, i)->enable(false);
        inst->setNonRealtime(offlineMode);
        applyAudioUnitOffline(offlineMode);
        inst->prepareToPlay(sr, bs);
#if defined(__APPLE__)
        // JUCE connects every input of an Audio Unit, switched on or not. One that nothing is fed to is taken off.
        if (auto* au = sideOn ? nullptr : inst->getAudioUnitClient()) {
            const AURenderCallbackStruct none {};
            for (int i = 1; i < inst->getBusCount(true); ++i)
                AudioUnitSetProperty(au->getAudioUnitHandle(), kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, UInt32(i), &none, sizeof none);
        }
#endif
        midiBuf.ensureSize(kShmMaxMidi * 16);
        const int chs = std::max(4, std::max(inst->getTotalNumInputChannels(), inst->getTotalNumOutputChannels()));
        // Never shrink below kShmMaxFrames so larger blocks never drop to silence.
        buf.setSize(chs, std::max(bs, int(kShmMaxFrames)), false, false, true);
        info.reportedLatencySamples = inst->getLatencySamples();
    }

    bool sideDiffers(bool fed) const override { return sidePort && sideOn.load(std::memory_order_acquire) != fed; }
    void useSide(bool fed) override { sideOn.store(fed, std::memory_order_release); prepare(preparedRate, preparedBlock); }

    void reset() override { if (inst) inst->reset(); }

    void setNonRealtime(bool offline) override {
        offlineMode = offline;
        if (!inst) return;
        inst->setNonRealtime(offline);
        applyAudioUnitOffline(offline);
    }

    void tickGestures() override {
        if (!shmBlock) return;
        debouncer.flush(monotonicNowNs(), [&](uint32_t id, float v, float sv) {
            shmBlock->pushGesture(id, v, sv);
        });
    }

    void process(float* const* inCh, int numIn, float* const* outCh, int numOut, int n,
                 const ExternalMidiMsg* midi, int numMidi) override {
        ExternalProcessContext ctx {};
        ctx.midi = midi;
        ctx.numMidi = numMidi;
        processWithContext(inCh, numIn, outCh, numOut, n, ctx);
    }

    void processWithContext(float* const* inCh, int numIn, float* const* outCh, int numOut, int n,
                            const ExternalProcessContext& ctx) override {
        if (!inst || n <= 0) return;
        playHead.t = ctx.transport;
        const int totalIn = inst->getTotalNumInputChannels();
        const int totalOut = inst->getTotalNumOutputChannels();
        const int chs = std::max(2, std::max(std::max(numIn, numOut), std::max(totalIn, totalOut)));
        if (buf.getNumChannels() < chs || buf.getNumSamples() < n) {
            for (int c = 0; c < numOut; ++c) if (outCh && outCh[c]) std::fill_n(outCh[c], n, 0.f);
            return;
        }
        buf.clear(0, n);
        for (int c = 0; c < std::min(numIn, 2); ++c) {
            if (inCh && inCh[c]) buf.copyFrom(c, 0, inCh[c], n);
        }
        if (ctx.sideL && chs >= 4) {
            buf.copyFrom(2, 0, ctx.sideL, n);
            buf.copyFrom(3, 0, ctx.sideR ? ctx.sideR : ctx.sideL, n);
        }
        // Apply sample-offset parameter changes using 32-sample internal sub-blocks when mid-block offsets arrive.
        auto runSub = [&](int s0, int s1) {
            const int len = s1 - s0;
            if (len <= 0) return;
            midiBuf.clear();
            for (int i = 0; i < ctx.numMidi; ++i) {
                const int off = ctx.midi[i].offset;
                if (off >= s0 && off < s1) {
                    const uint8_t d[3] = { ctx.midi[i].status, ctx.midi[i].d1, ctx.midi[i].d2 };
                    midiBuf.addEvent(d, 3, off - s0);
                }
            }
            if (s0 == 0 && len == n && n == buf.getNumSamples() && chs == buf.getNumChannels()) {
                inst->processBlock(buf, midiBuf);
            } else {
                juce::AudioBuffer<float> view(buf.getArrayOfWritePointers(), chs, s0, len);
                inst->processBlock(view, midiBuf);
            }
        };
        if (ctx.numParams <= 0 || !ctx.params) {
            runSub(0, n);
        } else {
            int pi = 0;
            int pos = 0;
            while (pos < n) {
                while (pi < ctx.numParams && ctx.params[pi].offset <= pos) {
                    setParam(ctx.params[pi].paramId, ctx.params[pi].value);
                    ++pi;
                }
                int nextPos = n;
                if (pi < ctx.numParams) {
                    nextPos = std::clamp(int(ctx.params[pi].offset), pos + 1, n);
                    nextPos = std::min(nextPos, pos + 32);
                }
                runSub(pos, nextPos);
                pos = nextPos;
            }
        }
        for (int c = 0; c < numOut; ++c) {
            if (outCh && outCh[c]) {
                if (c < buf.getNumChannels()) std::memcpy(outCh[c], buf.getReadPointer(c), size_t(n) * sizeof(float));
                else std::fill_n(outCh[c], n, 0.f);
            }
        }
    }

    int latencySamples() const override { return inst ? inst->getLatencySamples() : 0; }

    bool setParam(uint32_t id, float v) override {
        const float clamped = std::clamp(v, 0.f, 1.f);
        for (auto& e : paramEntries) {
            if (e.id == id && e.p) {
                e.lastHostVal.store(clamped, std::memory_order_relaxed);
                e.lastKnownVal.store(clamped, std::memory_order_relaxed);
                e.lastHostSetNs.store(monotonicNowNs(), std::memory_order_release);
                suppressHostCallbacks.fetch_add(1, std::memory_order_acq_rel);
                e.p->setValue(clamped);
                suppressHostCallbacks.fetch_sub(1, std::memory_order_acq_rel);
                return true;
            }
        }
        return false;
    }

    float getParam(uint32_t id) const override {
        for (const auto& e : paramEntries) {
            if (e.id == id && e.p) return e.p->getValue();
        }
        return 0.f;
    }

    bool getState(std::vector<uint8_t>& out) const override {
        if (!inst) return false;
        juce::MemoryBlock mb;
        inst->getStateInformation(mb);
        out.assign(static_cast<const uint8_t*>(mb.getData()), static_cast<const uint8_t*>(mb.getData()) + mb.getSize());
        return true;
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (!inst || data.empty()) return false;
        debouncer.clear();
        suppressHostCallbacks.fetch_add(1, std::memory_order_acq_rel);
        suppressUntilNs.store(monotonicNowNs() + 250000000LL, std::memory_order_release);
        inst->setStateInformation(data.data(), int(data.size()));
        for (auto& e : paramEntries) {
            if (e.p) e.lastKnownVal.store(e.p->getValue(), std::memory_order_relaxed);
        }
        suppressHostCallbacks.fetch_sub(1, std::memory_order_acq_rel);
        return true;
    }

    bool hasEditor() const override { return inst && inst->hasEditor(); }

    bool openEditor() override {
        if (!inst || !inst->hasEditor()) return false;
        if (window) { window->toFront(true); return true; }
        auto* ed = inst->createEditorAndMakeActive();
        if (!ed) return false;
        window = std::make_unique<PluginEditorWindow>(info.name, [this] { closeEditor(); });
        window->setContentOwned(ed, true);
        window->centreWithSize(std::max(200, ed->getWidth()), std::max(120, ed->getHeight()));
        window->setVisible(true);
        return true;
    }

    void closeEditor() override {
        if (shmBlock) {
            debouncer.flush(monotonicNowNs(), [&](uint32_t id, float v, float sv) {
                shmBlock->pushGesture(id, v, sv);
            }, true);
        }
        window.reset();
    }

    std::vector<PluginParamDesc> parameters() const override {
        std::vector<PluginParamDesc> out;
        out.reserve(paramEntries.size());
        for (const auto& e : paramEntries) {
            if (!e.p) continue;
            PluginParamDesc d;
            d.id = e.id;
            d.name = e.p->getName(64).toStdString();
            d.minVal = 0.f;
            d.maxVal = 1.f;
            d.defVal = e.p->getDefaultValue();
            d.value = e.p->getValue();
            d.unit = e.p->getLabel().toStdString();
            d.steps = e.p->getNumSteps() >= 0x7fffffff ? 0 : e.p->getNumSteps();
            d.automatable = e.p->isAutomatable();
            d.displayText = e.p->getCurrentValueAsText().toStdString();
            out.push_back(std::move(d));
        }
        return out;
    }

    std::string paramDisplayText(uint32_t id) const override {
        for (const auto& e : paramEntries) {
            if (e.id == id && e.p) return e.p->getCurrentValueAsText().toStdString();
        }
        return {};
    }

private:
    struct ParamEntry {
        uint32_t id = 0;
        juce::AudioProcessorParameter* p = nullptr;
        std::atomic<float> lastHostVal { -1.f };
        std::atomic<float> lastKnownVal { 0.f };
        std::atomic<int64_t> lastHostSetNs { 0 };
        ParamEntry(uint32_t pid, juce::AudioProcessorParameter* param)
            : id(pid), p(param), lastKnownVal(param ? param->getValue() : 0.f) {}
        ParamEntry(ParamEntry&& o) noexcept
            : id(o.id), p(o.p),
              lastHostVal(o.lastHostVal.load(std::memory_order_relaxed)),
              lastKnownVal(o.lastKnownVal.load(std::memory_order_relaxed)),
              lastHostSetNs(o.lastHostSetNs.load(std::memory_order_relaxed)) {}
        ParamEntry& operator=(ParamEntry&& o) noexcept {
            id = o.id; p = o.p;
            lastHostVal.store(o.lastHostVal.load(std::memory_order_relaxed), std::memory_order_relaxed);
            lastKnownVal.store(o.lastKnownVal.load(std::memory_order_relaxed), std::memory_order_relaxed);
            lastHostSetNs.store(o.lastHostSetNs.load(std::memory_order_relaxed), std::memory_order_relaxed);
            return *this;
        }
    };
    std::unique_ptr<juce::AudioPluginInstance> inst;
    PluginSlotSpec info;
    ShmPlayHead playHead;
    std::vector<ParamEntry> paramEntries;
    juce::AudioBuffer<float> buf;
    juce::MidiBuffer midiBuf;
    std::unique_ptr<juce::DocumentWindow> window;
    bool offlineMode = false;
    std::atomic<bool> sidePort { false }, sideOn { false };
    double preparedRate = 48000.0;
    int preparedBlock = 512;
};

juce::AudioPluginFormatManager& juceFormats() {
    static juce::AudioPluginFormatManager fm;
    static bool init = false;
    if (!init) {
        init = true;
        juce::addDefaultFormatsToManager(fm);
    }
    return fm;
}

// A .component may hold many Audio Units, and JUCE reads the first alone. Each is asked for by the name the system
// knows it by. (So one that is not installed is not found: an Audio Unit is made by the system, not out of a file.)
juce::StringArray audioUnitsIn(const std::string& bundlePath) {
    juce::StringArray out;
#if JUCE_MAC
    const auto text = [](CFDictionaryRef d, CFStringRef key) {
        CFTypeRef v = CFDictionaryGetValue(d, key);
        return v && CFGetTypeID(v) == CFStringGetTypeID() ? juce::String::fromCFString(CFStringRef(v)) : juce::String();
    };
    CFURLRef url = CFURLCreateFromFileSystemRepresentation(nullptr, reinterpret_cast<const UInt8*>(bundlePath.data()), CFIndex(bundlePath.size()), true);
    CFDictionaryRef info = url ? CFBundleCopyInfoDictionaryInDirectory(url) : nullptr;
    CFTypeRef list = info ? CFDictionaryGetValue(info, CFSTR("AudioComponents")) : nullptr;
    if (list && CFGetTypeID(list) == CFArrayGetTypeID()) {
        for (CFIndex i = 0; i < CFArrayGetCount(CFArrayRef(list)); ++i) {
            CFTypeRef d = CFArrayGetValueAtIndex(CFArrayRef(list), i);
            if (!d || CFGetTypeID(d) != CFDictionaryGetTypeID()) continue;
            const auto type = text(CFDictionaryRef(d), CFSTR("type")), sub = text(CFDictionaryRef(d), CFSTR("subtype")),
                       maker = text(CFDictionaryRef(d), CFSTR("manufacturer"));
            if (type.length() == 4 && sub.length() == 4 && maker.length() == 4) out.add("AudioUnit:" + type + "," + sub + "," + maker);
        }
    }
    if (info) CFRelease(info);
    if (url) CFRelease(url);
#else
    juce::ignoreUnused(bundlePath);
#endif
    return out;
}

std::vector<PluginSlotSpec> scanJuceBundle(const std::string& bundlePath, std::string* errOut) {
    std::vector<PluginSlotSpec> out;
    auto& fm = juceFormats();
    juce::StringArray names;
    if (fs::path(bundlePath).extension() == ".component") names = audioUnitsIn(bundlePath);
    if (names.isEmpty()) names.add(juce::String(bundlePath));
    for (int i = 0; i < fm.getNumFormats(); ++i) {
        auto* fmt = fm.getFormat(i);
        juce::OwnedArray<juce::PluginDescription> descs;
        for (const auto& name : names) fmt->findAllTypesForFile(descs, name);
        for (auto* d : descs) {
            PluginSlotSpec s;
            s.pluginId = d->createIdentifierString().toStdString();
            s.name = d->name.toStdString();
            s.vendor = d->manufacturerName.toStdString();
            s.bundlePath = bundlePath;
            s.fileOrIdentifier = d->fileOrIdentifier.toStdString();
            s.uniqueId = d->uniqueId;
            s.deprecatedUid = d->deprecatedUid;
            s.isInstrument = d->isInstrument;
            s.format = d->pluginFormatName == "AudioUnit" ? PluginFormat::AU : PluginFormat::VST3;
            out.push_back(std::move(s));
        }
        if (!out.empty()) break;
    }
    if (out.empty() && errOut) *errOut = "No VST3/AU plugin descriptors found in bundle";
    return out;
}
#endif

std::vector<PluginSlotSpec> scanAnyBundle(const std::string& bundlePath, std::string* errOut) {
    if (fs::path(bundlePath).extension() == ".clap") {
        return clap::scanClapBundle(bundlePath, errOut);
    }
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    return scanJuceBundle(bundlePath, errOut);
#else
    if (errOut) *errOut = "VST3/AU scanning requires S88_HAS_JUCE";
    return {};
#endif
}

Json paramsToJson(const std::vector<PluginParamDesc>& list) {
    Json arr = Json::array();
    for (const auto& p : list) {
        Json o = Json::object();
        o.set("id", double(p.id));
        o.set("name", p.name);
        o.set("min", p.minVal);
        o.set("max", p.maxVal);
        o.set("default", p.defVal);
        o.set("value", p.value);
        o.set("unit", p.unit);
        o.set("steps", p.steps);
        o.set("automatable", p.automatable);
        o.set("displayText", p.displayText);
        arr.push(o);
    }
    return arr;
}

void processShmBlock(ShmAudioBlock* shm, ExternalPluginInstance* plugin) {
    if (!shm || !plugin) return;
    const int n = int(std::min<uint32_t>(shm->numFrames, kShmMaxFrames));
    const int nIn = int(std::min<uint32_t>(shm->numIn, kShmMaxChannels));
    const int nOut = int(std::min<uint32_t>(shm->numOut, kShmMaxChannels));
    float* inPtrs[kShmMaxChannels] = {};
    float* outPtrs[kShmMaxChannels] = {};
    for (uint32_t c = 0; c < kShmMaxChannels; ++c) {
        inPtrs[c] = shm->in[c];
        outPtrs[c] = shm->out[c];
    }
    ExternalProcessContext ctx {};
    ctx.midi = shm->midi;
    ctx.numMidi = int(std::min<uint32_t>(shm->midiCount, kShmMaxMidi));
    ctx.params = shm->params;
    ctx.numParams = int(std::min<uint32_t>(shm->paramCount, kShmMaxParams));
    if (shm->hasSidechain && nIn >= 4) {
        ctx.sideL = shm->in[2];
        ctx.sideR = shm->in[3];
    }
    ctx.transport = shm->transport;
    plugin->processWithContext(inPtrs, std::min(nIn, 2), outPtrs, nOut, n, ctx);
    shm->latencySamples.store(uint32_t(std::clamp(plugin->latencySamples(), 0, kMaxPluginLatencySamples)),
                              std::memory_order_release);
}

void applyWorkerRealtimePolicy() {
#if defined(__APPLE__)
    (void)pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0);
    mach_timebase_info_data_t tb {};
    if (mach_timebase_info(&tb) == KERN_SUCCESS && tb.numer > 0 && tb.denom > 0) {
        const double nsToAbs = double(tb.denom) / double(tb.numer);
        thread_time_constraint_policy_data_t policy {};
        policy.period = uint32_t(2666667.0 * nsToAbs);      // ~128 frames @ 48 kHz
        policy.computation = uint32_t(1000000.0 * nsToAbs); // 1.0 ms nominal compute
        policy.constraint = uint32_t(2000000.0 * nsToAbs);  // 2.0 ms deadline
        policy.preemptible = 1;
        const thread_t self = pthread_mach_thread_np(pthread_self());
        (void)thread_policy_set(self, THREAD_TIME_CONSTRAINT_POLICY,
                                reinterpret_cast<thread_policy_t>(&policy),
                                THREAD_TIME_CONSTRAINT_POLICY_COUNT);
    }
#endif
}

int runWorkerServer(int fd, int reqReadFd, int doneWriteFd) {
#if !S88_HAS_POSIX_IPC
    (void)fd; (void)reqReadFd; (void)doneWriteFd;
    std::fprintf(stderr, "s88-plugin-worker: POSIX IPC not available\n");
    return 1;
#else
    disableSigPipe(fd);
    ShmAudioBlock* shm = nullptr;
    int shmFd = -1;
    std::shared_ptr<ExternalPluginInstance> plugin;
    std::atomic<ExternalPluginInstance*> audioPlugin { nullptr };
    std::atomic<bool> audioQuiesce { false };
    std::atomic<bool> audioInBlock { false };
    std::atomic<bool> audioRunning { false };
    std::thread audioThread;

    auto stopAudioThread = [&]() {
        if (!audioRunning.exchange(false)) return;
        if (audioThread.joinable()) audioThread.join();
    };

    auto startAudioThread = [&]() {
        if (!shm || reqReadFd < 0 || doneWriteFd < 0 || audioRunning.load()) return;
        audioRunning.store(true);
        audioThread = std::thread([&]() {
            applyWorkerRealtimePolicy();
            uint64_t lastProcessedSeq = 0;
            while (audioRunning.load(std::memory_order_acquire)) {
#if !defined(__APPLE__)
                if (shm->usePosixSem) {
                    struct timespec ts {};
                    ::clock_gettime(CLOCK_REALTIME, &ts);
                    ts.tv_nsec += 10000000L;
                    if (ts.tv_nsec >= 1000000000L) { ts.tv_sec += 1; ts.tv_nsec -= 1000000000L; }
                    if (::sem_timedwait(&shm->reqSem, &ts) != 0) continue;
                } else
#endif
                {
                    const int w = doorbellWait(reqReadFd, 50.0);
                    if (w == 0) continue;
                    if (w < 0) break;
                }
                const uint32_t cmd = shm->cmd.load(std::memory_order_acquire);
                if (cmd == 3u) break;
                const uint64_t seq = shm->jobSeq.load(std::memory_order_acquire);
                // Ignore stale doorbell wakeups that do not correspond to a new job.
                if (seq == 0 || seq <= lastProcessedSeq) continue;
                // A bounce waits for the side input to be switched, so that it is the same every time.
                for (int k = 0; shm->nonRealtime && cmd != 2u && k < 2000; ++k) {
                    bool differs = true;
                    if (audioQuiesceTryEnter(audioInBlock, audioQuiesce)) {
                        ExternalPluginInstance* p = audioPlugin.load(std::memory_order_acquire);
                        differs = p && p->sideDiffers(shm->hasSidechain != 0);
                        audioQuiesceLeave(audioInBlock);
                    }
                    if (!differs) break;
                    std::this_thread::sleep_for(std::chrono::milliseconds(1));
                }
                if (audioQuiesceTryEnter(audioInBlock, audioQuiesce)) {
                    ExternalPluginInstance* p = audioPlugin.load(std::memory_order_acquire);
                    if (p) {
                        if (cmd == 2u) {
                            p->reset();
                        } else {
                            processShmBlock(shm, p);
                            uint32_t id = 0;
                            if (p->popTouch(id)) shm->touch.store((uint64_t(1) << 32) | id, std::memory_order_release);
                        }
                    }
                    audioQuiesceLeave(audioInBlock);
                } else {
                    const uint32_t n = std::min<uint32_t>(shm->numFrames, kShmMaxFrames);
                    const uint32_t nOut = std::min<uint32_t>(shm->numOut, kShmMaxChannels);
                    for (uint32_t c = 0; c < nOut; ++c) std::fill_n(shm->out[c], n, 0.f);
                }
                lastProcessedSeq = seq;
                shm->state.store(2u, std::memory_order_release);
                shm->doneSeq.store(seq, std::memory_order_release);
#if !defined(__APPLE__)
                if (shm->usePosixSem) ::sem_post(&shm->doneSem);
                else
#endif
                doorbellSignal(doneWriteFd);
            }
        });
    };

    SandboxHeader hdr {};
    std::vector<uint8_t> payload;
    std::vector<uint8_t> pendingSetState;
    std::vector<uint8_t> pendingGetState;
    bool running = true;

    // The side input follows what is fed to it. Seen twice, a few milliseconds apart, before a live sound is broken into.
    int sideSeen = 0;
    auto settleSide = [&]() {
        if (!plugin || !shm || !plugin->sideDiffers(shm->hasSidechain != 0)) { sideSeen = 0; return; }
        if (!shm->nonRealtime && ++sideSeen < 2) return;
        sideSeen = 0;
        AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
        plugin->useSide(shm->hasSidechain != 0);
        shm->latencySamples.store(uint32_t(std::max(0, plugin->latencySamples())), std::memory_order_release);
    };

    while (running) {
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
        // recvMsg alone blocks the message thread between host commands,
        // including while the editor should paint and deliver gestures.
        pollfd control { fd, POLLIN, 0 };
        if (::poll(&control, 1, 0) == 0) {
            if (!juce::MessageManager::getInstance()->runDispatchLoopUntil(5)) break;
            if (plugin) plugin->tickGestures();
            settleSide();
            continue;
        }
#else
        pollfd control { fd, POLLIN, 0 };
        if (::poll(&control, 1, 5) == 0) { settleSide(); continue; }
#endif
        if (!recvMsg(fd, hdr, payload)) break;
        const auto type = static_cast<SandboxMsgType>(hdr.type);
        const std::string body(payload.begin(), payload.end());
        switch (type) {
        case SandboxMsgType::Hello: {
            bool ok = false;
            const Json req = Json::parse(body, &ok);
            if (ok && !shm) {
                shmFd = req["shmFd"].integer(-1);
                shm = openShm(shmFd);
            }
            if (shm) startAudioThread();
            Json ack = Json::object();
            ack.set("ok", shm != nullptr);
            ack.set("pid", int(::getpid()));
            ack.set("version", int(kSandboxVersion));
            sendMsg(fd, SandboxMsgType::HelloAck, hdr.seq, ack.dump());
            break;
        }
        case SandboxMsgType::Ping:
            sendMsg(fd, SandboxMsgType::Pong, hdr.seq, "pong");
            break;
        case SandboxMsgType::Scan: {
            bool ok = false;
            const Json req = Json::parse(body, &ok);
            std::string err;
            Json list = Json::array();
            if (ok && req["path"].isString()) {
                const std::string bp = req["path"].str("");
                const int64_t mt = fileMtimeSec(bp);
                const auto found = scanAnyBundle(bp, &err);
                for (const auto& s : found) {
                    Json o = Json::object();
                    o.set("pluginId", s.pluginId);
                    o.set("name", s.name);
                    o.set("vendor", s.vendor);
                    o.set("bundlePath", s.bundlePath);
                    if (!s.fileOrIdentifier.empty()) o.set("fileOrIdentifier", s.fileOrIdentifier);
                    if (s.uniqueId != 0) o.set("uniqueId", s.uniqueId);
                    if (s.deprecatedUid != 0) o.set("deprecatedUid", s.deprecatedUid);
                    o.set("format", std::string(pluginFormatName(s.format)));
                    o.set("isInstrument", s.isInstrument);
                    o.set("mtime", double(mt));
                    list.push(o);
                }
            }
            Json ack = Json::object();
            ack.set("plugins", list);
            if (!err.empty()) ack.set("error", err);
            sendMsg(fd, SandboxMsgType::ScanResult, hdr.seq, ack.dump());
            break;
        }
        case SandboxMsgType::Load: {
            bool ok = false;
            const Json req = Json::parse(body, &ok);
            std::string err;
            const std::string id = ok ? req["pluginId"].str("") : "";
            const std::string path = ok ? req["bundlePath"].str("") : "";
            const std::string fmt = ok ? req["format"].str("") : "";
            std::shared_ptr<ExternalPluginInstance> next;
            if (id == "builtin://gain") {
                next = std::make_shared<BuiltinGainPlugin>(id, false, 0);
            } else if (id == "builtin://latency") {
                next = std::make_shared<BuiltinGainPlugin>(id, false, 512);
            } else if (id == "builtin://crash") {
                next = std::make_shared<BuiltinGainPlugin>(id, true, 0);
            } else if (id == "builtin://hang") {
                next = std::make_shared<BuiltinGainPlugin>(id, false, 0, true);
            } else if (id == "builtin://synth") {
                next = std::make_shared<BuiltinSynthPlugin>();
            }
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
            else if ((fmt == "VST3" || fmt == "AU" || fmt == "AudioUnit") && (!path.empty() || !req["fileOrIdentifier"].str("").empty())) {
                juce::PluginDescription pd;
                pd.pluginFormatName = (fmt == "AU" || fmt == "AudioUnit") ? "AudioUnit" : "VST3";
                const std::string foi = req["fileOrIdentifier"].str("");
                pd.fileOrIdentifier = foi.empty() ? path : foi;
                pd.name = req["name"].str(id);
                pd.manufacturerName = req["vendor"].str("");
                pd.isInstrument = req["isInstrument"].num(0) != 0;
                pd.uniqueId = req["uniqueId"].integer(0);
                pd.deprecatedUid = req["deprecatedUid"].integer(0);
                if (pd.uniqueId == 0 && !path.empty()) {
                    auto& fm = juceFormats();
                    for (int i = 0; i < fm.getNumFormats(); ++i) {
                        auto* f = fm.getFormat(i);
                        if (f->getName() != pd.pluginFormatName) continue;
                        juce::OwnedArray<juce::PluginDescription> descs;
                        f->findAllTypesForFile(descs, juce::String(path));
                        for (auto* d : descs) {
                            if (d->createIdentifierString().toStdString() == id ||
                                (!pd.name.isEmpty() && d->name == pd.name)) {
                                pd = *d;
                                break;
                            }
                        }
                        break;
                    }
                }
                juce::String jerr;
                auto inst = juceFormats().createPluginInstance(pd, 48000.0, 512, jerr);
                if (inst && shm) {
                    PluginSlotSpec spec;
                    spec.pluginId = id.empty() ? pd.createIdentifierString().toStdString() : id;
                    spec.name = inst->getName().toStdString();
                    spec.vendor = pd.manufacturerName.toStdString();
                    spec.bundlePath = path;
                    spec.fileOrIdentifier = pd.fileOrIdentifier.toStdString();
                    spec.uniqueId = pd.uniqueId;
                    spec.deprecatedUid = pd.deprecatedUid;
                    spec.format = pluginFormatFrom(fmt);
                    spec.isInstrument = pd.isInstrument;
                    next = std::make_shared<JuceWorkerPlugin>(std::move(inst), std::move(spec), shm);
                } else {
                    err = jerr.toStdString();
                }
            }
#endif
            else if (!path.empty()) {
                next = clap::loadClapPlugin(path, id, &err);
            } else {
                err = "Unknown plugin: " + id;
            }
            {
                AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
                audioPlugin.store(next.get(), std::memory_order_release);
                plugin = std::move(next);
            }
            Json ack = Json::object();
            ack.set("ok", plugin != nullptr);
            if (plugin) {
                ack.set("name", plugin->spec().name);
                ack.set("vendor", plugin->spec().vendor);
                ack.set("format", std::string(pluginFormatName(plugin->spec().format)));
                ack.set("latency", plugin->latencySamples());
                ack.set("isInstrument", plugin->spec().isInstrument);
                ack.set("hasEditor", plugin->hasEditor());
                ack.set("params", paramsToJson(plugin->parameters()));
            } else {
                ack.set("error", err.empty() ? "Load failed" : err);
            }
            sendMsg(fd, SandboxMsgType::LoadAck, hdr.seq, ack.dump());
            break;
        }
        case SandboxMsgType::Prepare: {
            bool ok = false;
            const Json req = Json::parse(body, &ok);
            const double sr = ok ? req["sampleRate"].num(48000.0) : 48000.0;
            const int bs = ok ? req["maxBlock"].integer(512) : 512;
            {
                AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
                if (plugin) plugin->prepare(sr, bs);
            }
            if (shm && plugin) shm->latencySamples.store(uint32_t(std::max(0, plugin->latencySamples())), std::memory_order_release);
            Json ack = Json::object();
            ack.set("ok", plugin != nullptr);
            ack.set("latency", plugin ? plugin->latencySamples() : 0);
            sendMsg(fd, SandboxMsgType::PrepareAck, hdr.seq, ack.dump());
            break;
        }
        case SandboxMsgType::Process: {
            settleSide();
            {
                AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
                if (shm && plugin) processShmBlock(shm, plugin.get());
            }
            if (shm) shm->state.store(2u, std::memory_order_release);
            const uint32_t lat = plugin ? uint32_t(std::max(0, plugin->latencySamples())) : 0u;
            sendMsg(fd, SandboxMsgType::ProcessAck, hdr.seq, &lat, sizeof(lat));
            break;
        }
        case SandboxMsgType::Reset: {
            AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
            if (plugin) plugin->reset();
            sendMsg(fd, SandboxMsgType::ResetAck, hdr.seq);
            break;
        }
        case SandboxMsgType::SetNonRealtime: {
            const bool offline = !payload.empty() && payload[0] != 0;
            AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
            if (plugin) plugin->setNonRealtime(offline);
            if (shm) shm->nonRealtime = offline ? 1u : 0u;
            sendMsg(fd, SandboxMsgType::SetNonRealtimeAck, hdr.seq);
            break;
        }
        case SandboxMsgType::SetParam: {
            if (plugin && payload.size() >= 8) {
                uint32_t id = 0;
                float val = 0.f;
                std::memcpy(&id, payload.data(), 4);
                std::memcpy(&val, payload.data() + 4, 4);
                plugin->setParam(id, val);
            }
            sendMsg(fd, SandboxMsgType::ParamAck, hdr.seq);
            break;
        }
        case SandboxMsgType::GetParam: {
            float val = 0.f;
            if (plugin && payload.size() >= 4) {
                uint32_t id = 0;
                std::memcpy(&id, payload.data(), 4);
                val = plugin->getParam(id);
            }
            sendMsg(fd, SandboxMsgType::ParamAck, hdr.seq, &val, sizeof(val));
            break;
        }
        case SandboxMsgType::GetParams: {
            Json out = Json::array();
            if (plugin) out = paramsToJson(plugin->parameters());
            sendMsg(fd, SandboxMsgType::ParamsAck, hdr.seq, out.dump());
            break;
        }
        case SandboxMsgType::GetParamText: {
            std::string txt;
            if (plugin && payload.size() >= 4) {
                uint32_t id = 0;
                std::memcpy(&id, payload.data(), 4);
                txt = plugin->paramDisplayText(id);
            }
            sendMsg(fd, SandboxMsgType::ParamTextAck, hdr.seq, txt);
            break;
        }
        case SandboxMsgType::GetState: {
            std::vector<uint8_t> st;
            if (plugin) plugin->getState(st);
            if (st.size() > kSandboxMaxMsgBytes) {
                sendMsg(fd, SandboxMsgType::Error, hdr.seq, "State exceeds single-message limit; use GetStateChunk");
            } else {
                sendMsg(fd, SandboxMsgType::StateAck, hdr.seq, st.data(), uint32_t(st.size()));
            }
            break;
        }
        case SandboxMsgType::SetState: {
            bool ok = false;
            {
                AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
                ok = plugin && plugin->setState(payload);
            }
            const uint8_t b = ok ? 1 : 0;
            sendMsg(fd, SandboxMsgType::SetStateAck, hdr.seq, &b, 1);
            break;
        }
        case SandboxMsgType::SetStateChunk: {
            uint8_t status = 0;
            if (payload.size() >= 12) {
                uint32_t totalBytes = 0, offset = 0, flags = 0;
                std::memcpy(&totalBytes, payload.data(), 4);
                std::memcpy(&offset, payload.data() + 4, 4);
                std::memcpy(&flags, payload.data() + 8, 4);
                const size_t chunkLen = payload.size() - 12;
                if (totalBytes > kSandboxMaxStateBytes) {
                    pendingSetState.clear();
                    status = 2; // too large
                } else {
                    if (offset == 0) {
                        pendingSetState.clear();
                        pendingSetState.reserve(totalBytes);
                    }
                    if (offset == pendingSetState.size() && offset + chunkLen <= totalBytes) {
                        pendingSetState.insert(pendingSetState.end(), payload.begin() + 12, payload.end());
                        if ((flags & 1u) != 0) {
                            bool ok = false;
                            if (pendingSetState.size() == totalBytes) {
                                AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
                                ok = plugin && plugin->setState(pendingSetState);
                            }
                            pendingSetState.clear();
                            pendingSetState.shrink_to_fit();
                            status = ok ? 1 : 0;
                        } else {
                            status = 1;
                        }
                    } else {
                        pendingSetState.clear();
                        status = 0;
                    }
                }
            }
            sendMsg(fd, SandboxMsgType::SetStateAck, hdr.seq, &status, 1);
            break;
        }
        case SandboxMsgType::GetStateChunk: {
            uint32_t offset = 0, maxBytes = kSandboxStateChunkBytes;
            if (payload.size() >= 8) {
                std::memcpy(&offset, payload.data(), 4);
                std::memcpy(&maxBytes, payload.data() + 4, 4);
            }
            maxBytes = std::clamp<uint32_t>(maxBytes, 1024u, kSandboxStateChunkBytes);
            if (offset == 0) {
                pendingGetState.clear();
                if (plugin && !plugin->getState(pendingGetState)) {
                    uint32_t resp[3] = { 0u, 0u, 2u }; // failed
                    sendMsg(fd, SandboxMsgType::StateChunkAck, hdr.seq, resp, sizeof(resp));
                    break;
                }
                if (pendingGetState.size() > kSandboxMaxStateBytes) {
                    const uint32_t sz = uint32_t(std::min<size_t>(pendingGetState.size(), 0xffffffffu));
                    pendingGetState.clear();
                    pendingGetState.shrink_to_fit();
                    uint32_t resp[3] = { sz, 0u, 1u }; // too large
                    sendMsg(fd, SandboxMsgType::StateChunkAck, hdr.seq, resp, sizeof(resp));
                    break;
                }
            }
            const uint32_t total = uint32_t(pendingGetState.size());
            const uint32_t start = std::min(offset, total);
            const uint32_t len = std::min(maxBytes, total - start);
            std::vector<uint8_t> resp(12 + len);
            const uint32_t stCode = 0u;
            std::memcpy(resp.data(), &total, 4);
            std::memcpy(resp.data() + 4, &start, 4);
            std::memcpy(resp.data() + 8, &stCode, 4);
            if (len > 0) std::memcpy(resp.data() + 12, pendingGetState.data() + start, len);
            if (start + len >= total) {
                pendingGetState.clear();
                pendingGetState.shrink_to_fit();
            }
            sendMsg(fd, SandboxMsgType::StateChunkAck, hdr.seq, resp.data(), uint32_t(resp.size()));
            break;
        }
        case SandboxMsgType::OpenEditor: {
            const bool ok = plugin && plugin->openEditor();
            Json ack = Json::object();
            ack.set("ok", ok);
            if (!ok) ack.set("error", "Editor unavailable");
            sendMsg(fd, SandboxMsgType::OpenEditor, hdr.seq, ack.dump());
            break;
        }
        case SandboxMsgType::CloseEditor:
            if (plugin) plugin->closeEditor();
            sendMsg(fd, SandboxMsgType::CloseEditor, hdr.seq);
            break;
        case SandboxMsgType::Shutdown:
            running = false;
            break;
        default:
            sendMsg(fd, SandboxMsgType::Error, hdr.seq, "Unsupported message");
            break;
        }
    }

    stopAudioThread();
    {
        AudioQuiesceGuard guard(audioQuiesce, audioInBlock);
        audioPlugin.store(nullptr, std::memory_order_release);
        plugin.reset();
    }
    closeShm(shm, shmFd, false);
    if (reqReadFd >= 0) ::close(reqReadFd);
    if (doneWriteFd >= 0) ::close(doneWriteFd);
    ::close(fd);
    return 0;
#endif
}

int runSelfTest() {
    BuiltinGainPlugin gain("builtin://gain", false, 0);
    gain.prepare(48000.0, 256);
    gain.setParam(0, 0.25f);
    float inL[4] = { 1.f, -0.5f, 0.25f, 0.f };
    float outL[4] = {};
    float* inP[1] = { inL };
    float* outP[1] = { outL };
    gain.process(inP, 1, outP, 1, 4, nullptr, 0);
    const bool gainOk = std::fabs(outL[0] - 0.5f) < 1e-6f && std::fabs(outL[1] + 0.25f) < 1e-6f;
    std::vector<uint8_t> blob;
    const bool stateOk = gain.getState(blob) && blob.size() >= 8;

    BuiltinSynthPlugin synth;
    synth.prepare(48000.0, 128);
    ExternalMidiMsg note { 4, 0x90, 69, 100, 0 };
    float sL[128] {}, sR[128] {};
    float* sOut[2] = { sL, sR };
    synth.process(nullptr, 0, sOut, 2, 128, &note, 1);
    float peak = 0.f;
    for (int i = 0; i < 128; ++i) peak = std::max(peak, std::fabs(sL[i]));
    const bool synthOk = peak > 0.01f && std::fabs(sL[0]) < 1e-6f;

    std::printf("{\"ok\":%s,\"gainOk\":%s,\"stateOk\":%s,\"synthOk\":%s,\"ipc\":%s}\n",
                (gainOk && stateOk && synthOk) ? "true" : "false",
                gainOk ? "true" : "false",
                stateOk ? "true" : "false",
                synthOk ? "true" : "false",
                S88_HAS_POSIX_IPC ? "true" : "false");
    return (gainOk && stateOk && synthOk) ? 0 : 1;
}

} // namespace

int main(int argc, char** argv) {
    int control = -1;
    std::string scanPath;
    bool selfTest = false;
    int reqFd = -1;
    int doneFd = -1;

    for (int i = 1; i < argc; ++i) {
        const std::string arg = argv[i];
        if (arg == "--self-test") selfTest = true;
        else if (arg == "--scan" && i + 1 < argc) scanPath = argv[++i];
        else if (arg == "--control-fd" && i + 1 < argc) control = std::atoi(argv[++i]);
        else if (arg == "--req-fd" && i + 1 < argc) reqFd = std::atoi(argv[++i]);
        else if (arg == "--done-fd" && i + 1 < argc) doneFd = std::atoi(argv[++i]);
    }

    if (selfTest) return runSelfTest();

#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    juce::ScopedJuceInitialiser_GUI juceInit;
#endif

    if (!scanPath.empty()) {
        // What a plug-in prints while it loads goes to the error output, never into the answer.
        std::fflush(stdout);
        const int answer = ::dup(STDOUT_FILENO);
        ::dup2(STDERR_FILENO, STDOUT_FILENO);
        std::string err;
        const int64_t mt = fileMtimeSec(scanPath);
        const auto list = scanAnyBundle(scanPath, &err);
        Json out = Json::array();
        for (const auto& s : list) {
            Json o = Json::object();
            o.set("pluginId", s.pluginId);
            o.set("name", s.name);
            o.set("vendor", s.vendor);
            o.set("bundlePath", s.bundlePath);
            if (!s.fileOrIdentifier.empty()) o.set("fileOrIdentifier", s.fileOrIdentifier);
            if (s.uniqueId != 0) o.set("uniqueId", s.uniqueId);
            if (s.deprecatedUid != 0) o.set("deprecatedUid", s.deprecatedUid);
            o.set("format", std::string(pluginFormatName(s.format)));
            o.set("isInstrument", s.isInstrument);
            o.set("mtime", double(mt));
            out.push(o);
        }
        const std::string said = out.dump() + "\n";
        for (size_t at = 0; at < said.size();) {
            const ssize_t n = ::write(answer, said.data() + at, said.size() - at);
            if (n < 0 && errno == EINTR) continue;
            if (n <= 0) return 1;
            at += size_t(n);
        }
        return (!list.empty() || err.empty()) ? 0 : 1;
    }

    if (control >= 0) {
        return runWorkerServer(control, reqFd, doneFd);
    }

    std::fprintf(stderr, "Usage: s88-plugin-worker [--self-test | --scan <bundle> | --control-fd N [--req-fd N --done-fd M]]\n");
    return 1;
}
