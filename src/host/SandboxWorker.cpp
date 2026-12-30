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
#include <cmath>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <unistd.h>
#include <vector>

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
    void reset() override {
        std::fill(delayBuf[0].begin(), delayBuf[0].end(), 0.f);
        std::fill(delayBuf[1].begin(), delayBuf[1].end(), 0.f);
        writePos = 0;
    }

    void process(float* const* inCh, int numIn, float* const* outCh, int numOut, int n,
                 const ExternalMidiMsg*, int) override {
        if (isHang && trigger >= 0.5f) {
            ::usleep(2000000);
        }
        if (isCrash && trigger >= 0.5f) {
            std::fflush(stdout);
            std::fflush(stderr);
            std::raise(SIGABRT);
            std::_Exit(134);
        }
        const int d = std::clamp(fixedLat > 0 ? fixedLat : dynamicLat, 0, 65535);
        for (int c = 0; c < numOut; ++c) {
            const float* src = (c < numIn && inCh[c]) ? inCh[c] : (numIn > 0 && inCh[0] ? inCh[0] : nullptr);
            float* dst = outCh[c];
            if (!dst) continue;
            if (d == 0 || c >= 2) {
                for (int i = 0; i < n; ++i) dst[i] = (src ? src[i] : 0.f) * gain;
            } else {
                auto& ring = delayBuf[size_t(c)];
                size_t w = writePos;
                for (int i = 0; i < n; ++i) {
                    ring[w] = src ? src[i] : 0.f;
                    dst[i] = ring[(w + 65536 - size_t(d)) & 65535u] * gain;
                    w = (w + 1) & 65535u;
                }
            }
        }
        if (fixedLat > 0 || dynamicLat > 0) writePos = (writePos + size_t(n)) & 65535u;
    }

    void processWithContext(float* const* inCh, int numIn, float* const* outCh, int numOut, int n,
                            const ExternalProcessContext& ctx) override {
        for (int i = 0; i < ctx.numParams; ++i) {
            if (ctx.params) setParam(ctx.params[i].paramId, ctx.params[i].value);
        }
        process(inCh, numIn, outCh, numOut, n, ctx.midi, ctx.numMidi);
    }

    int latencySamples() const override { return fixedLat > 0 ? fixedLat : dynamicLat; }

    bool setParam(uint32_t id, float v) override {
        v = std::clamp(v, 0.f, 1.f);
        if (id == 0) {
            gain = v * 2.f;
            if (isCrash || isHang) trigger = v;
            return true;
        }
        if (id == 1) {
            dynamicLat = int(std::lround(v * 65535.f));
            info.reportedLatencySamples = latencySamples();
            return true;
        }
        if (id == 2 && (isCrash || isHang)) { trigger = v; return true; }
        return false;
    }

    float getParam(uint32_t id) const override {
        if (id == 0) return std::clamp(gain * 0.5f, 0.f, 1.f);
        if (id == 1) return float(dynamicLat) / 65535.f;
        if (id == 2) return trigger;
        return 0.f;
    }

    bool getState(std::vector<uint8_t>& out) const override {
        out.resize(12);
        std::memcpy(out.data(), &gain, 4);
        std::memcpy(out.data() + 4, &dynamicLat, 4);
        std::memcpy(out.data() + 8, &trigger, 4);
        return true;
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (data.size() < 8) return false;
        std::memcpy(&gain, data.data(), 4);
        std::memcpy(&dynamicLat, data.data() + 4, 4);
        if (data.size() >= 12) std::memcpy(&trigger, data.data() + 8, 4);
        info.reportedLatencySamples = latencySamples();
        return true;
    }

    std::vector<PluginParamDesc> parameters() const override {
        return {
            { 0, "Gain", 0.f, 1.f, 0.5f, getParam(0), "x", 0, true, paramDisplayText(0) },
            { 1, "Latency", 0.f, 1.f, 0.f, getParam(1), "smp", 65535, true, paramDisplayText(1) },
            { 2, isHang ? "Hang" : "Crash", 0.f, 1.f, 0.f, trigger, "", 1, false, trigger >= 0.5f ? "Armed" : "Safe" },
        };
    }

    std::string paramDisplayText(uint32_t id) const override {
        char b[48] {};
        if (id == 0) std::snprintf(b, sizeof b, "%.2f x", gain);
        else if (id == 1) std::snprintf(b, sizeof b, "%d smp", latencySamples());
        else if (id == 2) std::snprintf(b, sizeof b, "%s", trigger >= 0.5f ? "Armed" : "Safe");
        return b;
    }

private:
    PluginSlotSpec info;
    bool isCrash = false;
    bool isHang = false;
    int fixedLat = 0;
    int dynamicLat = 0;
    float gain = 1.f;
    float trigger = 0.f;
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
            const float relCoef = std::exp(-1.f / float(std::max(0.002f, releaseSec) * float(sampleRate)));
            for (auto& v : voices) {
                if (!v.active) continue;
                const double noteHz = 440.0 * std::pow(2.0, (double(v.note) - 69.0 + double(bendSemis) + double(detuneSemis)) / 12.0);
                const float sine = std::sin(float(v.phase * twoPi));
                v.phase += noteHz / sampleRate;
                if (v.phase >= 1.0) v.phase -= 1.0;
                if (v.held) v.env = std::min(1.f, v.env + 0.01f);
                else {
                    v.env *= relCoef;
                    if (v.env < 1e-4f) { v.active = false; continue; }
                }
                const float tone = sine * (1.f - 0.15f * modWheel) + (v.phase > 0.5 ? 0.15f : -0.15f) * modWheel * bright;
                sample += tone * v.env * v.vel * 0.25f;
            }
            const float y = sample * gain;
            for (int c = 0; c < numOut; ++c) if (outCh[c]) outCh[c][i] = y;
        }
    }

    int latencySamples() const override { return 0; }

    bool setParam(uint32_t id, float v) override {
        v = std::clamp(v, 0.f, 1.f);
        if (id == 0) { gain = v * 2.f; return true; }
        if (id == 1) { bright = v; return true; }
        if (id == 2) { releaseSec = 0.005f + v * 1.5f; return true; }
        if (id == 3) { detuneSemis = (v - 0.5f) * 24.f; return true; }
        return false;
    }

    float getParam(uint32_t id) const override {
        if (id == 0) return std::clamp(gain * 0.5f, 0.f, 1.f);
        if (id == 1) return bright;
        if (id == 2) return std::clamp((releaseSec - 0.005f) / 1.5f, 0.f, 1.f);
        if (id == 3) return std::clamp(detuneSemis / 24.f + 0.5f, 0.f, 1.f);
        return 0.f;
    }

    bool getState(std::vector<uint8_t>& out) const override {
        out.resize(16);
        std::memcpy(out.data(), &gain, 4);
        std::memcpy(out.data() + 4, &bright, 4);
        std::memcpy(out.data() + 8, &releaseSec, 4);
        std::memcpy(out.data() + 12, &detuneSemis, 4);
        return true;
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (data.size() < 16) return false;
        std::memcpy(&gain, data.data(), 4);
        std::memcpy(&bright, data.data() + 4, 4);
        std::memcpy(&releaseSec, data.data() + 8, 4);
        std::memcpy(&detuneSemis, data.data() + 12, 4);
        return true;
    }

    std::vector<PluginParamDesc> parameters() const override {
        return {
            { 0, "Gain", 0.f, 1.f, 0.5f, getParam(0), "x", 0, true, paramDisplayText(0) },
            { 1, "Brightness", 0.f, 1.f, 0.5f, bright, "%", 0, true, paramDisplayText(1) },
            { 2, "Release", 0.f, 1.f, 0.1f, getParam(2), "ms", 0, true, paramDisplayText(2) },
            { 3, "Tune", 0.f, 1.f, 0.5f, getParam(3), "st", 24, true, paramDisplayText(3) },
        };
    }

    std::string paramDisplayText(uint32_t id) const override {
        char b[48] {};
        if (id == 0) std::snprintf(b, sizeof b, "%.2f x", gain);
        else if (id == 1) std::snprintf(b, sizeof b, "%d%%", int(std::lround(bright * 100.f)));
        else if (id == 2) std::snprintf(b, sizeof b, "%d ms", int(std::lround(releaseSec * 1000.f)));
        else if (id == 3) std::snprintf(b, sizeof b, "%+.1f st", detuneSemis);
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
    float gain = 1.f;
    float bright = 0.5f;
    float releaseSec = 0.15f;
    float detuneSemis = 0.f;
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

class JuceWorkerPlugin final : public ExternalPluginInstance, private juce::AudioProcessorParameter::Listener {
    std::atomic<uint64_t>& touch;
    void parameterValueChanged(int, float) override {}
    void parameterGestureChanged(int index, bool starting) override {
        if (starting && index >= 0 && size_t(index) < paramEntries.size())
            touch.store((uint64_t(1) << 32) | paramEntries[size_t(index)].id);
    }
public:
    JuceWorkerPlugin(std::unique_ptr<juce::AudioPluginInstance> p, PluginSlotSpec s, std::atomic<uint64_t>& event)
        : touch(event), inst(std::move(p)), info(std::move(s)) {
        info.state = PluginState::Live;
        inst->setPlayHead(&playHead);
        const auto& ps = inst->getParameters();
        for (int i = 0; i < ps.size(); ++i) {
            uint32_t id = uint32_t(i);
            if (auto* wid = dynamic_cast<juce::AudioProcessorParameterWithID*>(ps[i])) {
                const std::string raw = wid->paramID.toStdString();
                char* end = nullptr;
                const unsigned long parsed = std::strtoul(raw.c_str(), &end, 10);
                id = (!raw.empty() && end && *end == '\0') ? uint32_t(parsed) : fnv1a32(raw);
            }
            paramEntries.push_back({ id, ps[i] });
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
        inst->enableAllBuses();
        inst->prepareToPlay(sr, bs);
        midiBuf.ensureSize(kShmMaxMidi * 16);
        buf.setSize(std::max(4, std::max(inst->getTotalNumInputChannels(), inst->getTotalNumOutputChannels())), bs, false, false, true);
        info.reportedLatencySamples = inst->getLatencySamples();
    }

    void reset() override { if (inst) inst->reset(); }

    void setNonRealtime(bool offline) override {
        if (!inst) return;
        inst->setNonRealtime(offline);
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
        for (auto& e : paramEntries) {
            if (e.id == id && e.p) {
                e.p->setValue(std::clamp(v, 0.f, 1.f));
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
        inst->setStateInformation(data.data(), int(data.size()));
        return true;
    }

    bool hasEditor() const override { return inst && inst->hasEditor(); }

    bool openEditor() override {
        if (!inst || !inst->hasEditor()) return false;
        if (window) { window->toFront(true); return true; }
        auto* ed = inst->createEditorAndMakeActive();
        if (!ed) return false;
        window = std::make_unique<juce::DocumentWindow>(
            info.name, juce::Colours::lightgrey, juce::DocumentWindow::closeButton);
        window->setUsingNativeTitleBar(true);
        window->setContentOwned(ed, true);
        window->setAlwaysOnTop(true);
        window->centreWithSize(std::max(200, ed->getWidth()), std::max(120, ed->getHeight()));
        window->setVisible(true);
        return true;
    }

    void closeEditor() override { window.reset(); }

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
    struct ParamEntry { uint32_t id = 0; juce::AudioProcessorParameter* p = nullptr; };
    std::unique_ptr<juce::AudioPluginInstance> inst;
    PluginSlotSpec info;
    ShmPlayHead playHead;
    std::vector<ParamEntry> paramEntries;
    juce::AudioBuffer<float> buf;
    juce::MidiBuffer midiBuf;
    std::unique_ptr<juce::DocumentWindow> window;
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

std::vector<PluginSlotSpec> scanJuceBundle(const std::string& bundlePath, std::string* errOut) {
    std::vector<PluginSlotSpec> out;
    auto& fm = juceFormats();
    for (int i = 0; i < fm.getNumFormats(); ++i) {
        auto* fmt = fm.getFormat(i);
        juce::OwnedArray<juce::PluginDescription> descs;
        fmt->findAllTypesForFile(descs, juce::String(bundlePath));
        for (auto* d : descs) {
            PluginSlotSpec s;
            s.pluginId = d->createIdentifierString().toStdString();
            s.name = d->name.toStdString();
            s.vendor = d->manufacturerName.toStdString();
            s.bundlePath = d->fileOrIdentifier.toStdString();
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
    shm->latencySamples.store(uint32_t(std::max(0, plugin->latencySamples())), std::memory_order_release);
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
    std::mutex audioMu;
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
                const uint32_t cmd = shm->cmd;
                if (cmd == 3u) break;
                const uint64_t seq = shm->jobSeq.load(std::memory_order_acquire);
                {
                    std::lock_guard<std::mutex> lock(audioMu);
                    if (cmd == 2u) {
                        if (plugin) plugin->reset();
                    } else if (plugin) {
                        processShmBlock(shm, plugin.get());
                        uint32_t id;
                        if (plugin->popTouch(id)) shm->touch.store((uint64_t(1) << 32) | id);
                    }
                }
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
    bool running = true;

    while (running) {
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
        // recvMsg alone blocks the message thread between host commands,
        // including while the editor should paint and deliver gestures.
        pollfd control { fd, POLLIN, 0 };
        if (::poll(&control, 1, 0) == 0) {
            if (!juce::MessageManager::getInstance()->runDispatchLoopUntil(5)) break;
            continue;
        }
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
            else if ((fmt == "VST3" || fmt == "AU" || fmt == "AudioUnit") && !path.empty()) {
                juce::PluginDescription pd;
                pd.pluginFormatName = (fmt == "AU" || fmt == "AudioUnit") ? "AudioUnit" : "VST3";
                pd.fileOrIdentifier = path;
                pd.name = req["name"].str(id);
                pd.manufacturerName = req["vendor"].str("");
                pd.isInstrument = req["isInstrument"].num(0) != 0;
                juce::String jerr;
                auto inst = juceFormats().createPluginInstance(pd, 48000.0, 512, jerr);
                if (inst && shm) {
                    PluginSlotSpec spec;
                    spec.pluginId = id;
                    spec.name = inst->getName().toStdString();
                    spec.vendor = pd.manufacturerName.toStdString();
                    spec.bundlePath = path;
                    spec.format = pluginFormatFrom(fmt);
                    spec.isInstrument = pd.isInstrument;
                    next = std::make_shared<JuceWorkerPlugin>(std::move(inst), std::move(spec), shm->touch);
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
                std::lock_guard<std::mutex> lock(audioMu);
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
                std::lock_guard<std::mutex> lock(audioMu);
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
            {
                std::lock_guard<std::mutex> lock(audioMu);
                if (shm && plugin) processShmBlock(shm, plugin.get());
            }
            if (shm) shm->state.store(2u, std::memory_order_release);
            const uint32_t lat = plugin ? uint32_t(std::max(0, plugin->latencySamples())) : 0u;
            sendMsg(fd, SandboxMsgType::ProcessAck, hdr.seq, &lat, sizeof(lat));
            break;
        }
        case SandboxMsgType::Reset: {
            std::lock_guard<std::mutex> lock(audioMu);
            if (plugin) plugin->reset();
            sendMsg(fd, SandboxMsgType::ResetAck, hdr.seq);
            break;
        }
        case SandboxMsgType::SetNonRealtime: {
            const bool offline = !payload.empty() && payload[0] != 0;
            std::lock_guard<std::mutex> lock(audioMu);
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
                std::lock_guard<std::mutex> lock(audioMu);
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
                std::lock_guard<std::mutex> lock(audioMu);
                val = plugin->getParam(id);
            }
            sendMsg(fd, SandboxMsgType::ParamAck, hdr.seq, &val, sizeof(val));
            break;
        }
        case SandboxMsgType::GetParams: {
            Json out = Json::array();
            {
                std::lock_guard<std::mutex> lock(audioMu);
                if (plugin) out = paramsToJson(plugin->parameters());
            }
            sendMsg(fd, SandboxMsgType::ParamsAck, hdr.seq, out.dump());
            break;
        }
        case SandboxMsgType::GetParamText: {
            std::string txt;
            if (plugin && payload.size() >= 4) {
                uint32_t id = 0;
                std::memcpy(&id, payload.data(), 4);
                std::lock_guard<std::mutex> lock(audioMu);
                txt = plugin->paramDisplayText(id);
            }
            sendMsg(fd, SandboxMsgType::ParamTextAck, hdr.seq, txt);
            break;
        }
        case SandboxMsgType::GetState: {
            std::vector<uint8_t> st;
            {
                std::lock_guard<std::mutex> lock(audioMu);
                if (plugin) plugin->getState(st);
            }
            sendMsg(fd, SandboxMsgType::StateAck, hdr.seq, st.data(), uint32_t(st.size()));
            break;
        }
        case SandboxMsgType::SetState: {
            bool ok = false;
            {
                std::lock_guard<std::mutex> lock(audioMu);
                ok = plugin && plugin->setState(payload);
            }
            const uint8_t b = ok ? 1 : 0;
            sendMsg(fd, SandboxMsgType::SetStateAck, hdr.seq, &b, 1);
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
        std::lock_guard<std::mutex> lock(audioMu);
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
            o.set("format", std::string(pluginFormatName(s.format)));
            o.set("isInstrument", s.isInstrument);
            o.set("mtime", double(mt));
            out.push(o);
        }
        std::printf("%s\n", out.dump().c_str());
        return (!list.empty() || err.empty()) ? 0 : 1;
    }

    if (control >= 0) {
        return runWorkerServer(control, reqFd, doneFd);
    }

    std::fprintf(stderr, "Usage: s88-plugin-worker [--self-test | --scan <bundle> | --control-fd N [--req-fd N --done-fd M]]\n");
    return 1;
}
