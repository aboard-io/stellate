// s88-plugin-worker: the process of a CLAP plug-in, or of one of our own probes (builtin://...), with no JUCE in it
// (docs/PLUGIN-HOSTING.md 1; what it says and hears is SandboxServer.cpp's). VST3 and Audio Units have PluginHelper.mm.
#include "ClapHost.h"
#include "SandboxServer.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <thread>
#include <string>
#include <utility>
#include <vector>

using namespace s88;
using namespace s88::host;

namespace {

// Built-in deterministic synthetic plugins used for --self-test and crash-isolation verification
// (works even with -DS88_PLUGINS=OFF and zero third-party bundles installed).
enum class Fault { None, Crash, Hang };

class BuiltinGainPlugin final : public ExternalPluginInstance {
public:
    BuiltinGainPlugin(const std::string& id, Fault how, int fixedLatency)
        : fault(how), isCrash(how != Fault::None), fixedLat(fixedLatency) {
        info.pluginId = id;
        info.name = isCrash ? "Sandbox Crash Probe" : (fixedLatency > 0 ? "Sandbox Latency Probe" : "Sandbox Gain");
        info.vendor = "STELLATE";
        info.format = PluginFormat::CLAP;
        info.state = PluginState::Live;
        info.reportedLatencySamples = fixedLatency;
        info.macroNames = { "Gain", "Latency", "Crash", "", "", "", "", "" };
        delayBuf[0].assign(65536, 0.f);
        delayBuf[1].assign(65536, 0.f);
    }

    const PluginSlotSpec& spec() const override { return info; }
    void prepare(double sr, int) override {
        if (brittle) std::abort();
        sampleRate = sr;
        reset();
    }
    void reset() override {
        std::fill(delayBuf[0].begin(), delayBuf[0].end(), 0.f);
        std::fill(delayBuf[1].begin(), delayBuf[1].end(), 0.f);
        writePos = 0;
    }

    bool finish(const ExternalBlock& b) override {
        const int n = b.frames;
        for (int i = 0; i < b.numParams; ++i) setParam(b.params[i].id, b.params[i].value);
        if (isCrash && crashTrigger >= 0.5f) {
            while (fault == Fault::Hang) std::this_thread::sleep_for(std::chrono::seconds(1));
            std::abort();
        }
        if (drag > 0) std::this_thread::sleep_for(std::chrono::milliseconds(int(drag * 100)));
        const int d = std::clamp(fixedLat > 0 ? fixedLat : int(dynamicLat), 0, 65535);
        for (int c = 0; c < 2; ++c) {
            const float* src = b.in[c];
            float* dst = b.out[c];
            if (d == 0) {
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
        if (wrong) b.out[0][0] = NAN;
        if (fixedLat > 0 || dynamicLat > 0) writePos = (writePos + size_t(n)) & 65535u;
        return true;
    }

    int latencySamples() const override { return fixedLat > 0 ? fixedLat : int(dynamicLat); }

    bool setParam(uint32_t id, float v) override {
        v = std::clamp(v, 0.f, 1.f);
        if (id == 0) {
            gain = v * 2.f; // 0..1 -> 0..2x gain (0.5 = unity)
            if (isCrash) crashTrigger = v;
            return true;
        }
        if (id == 1) {
            dynamicLat = int(std::lround(v * 65535.f));
            info.reportedLatencySamples = latencySamples();
            return true;
        }
        if (id == 3) { gain = v * 2.f; byWindow = true; return true; } // (as if somebody had turned it in its own window)
        if (id == 8) { gain = v * 2.f; return true; } // (the same, by one that does not say so)
        if (id == 9) { brittle = v > 0; return true; } // (it goes as it is prepared)
        if (id == 4) { dumb = v > 0; return true; }  // (it does not say what it is set to)
        if (id == 5) { drag = v; return true; }      // (each block takes it so many tenths of a second)
        if (id == 7) { // (a moment after it said yes it stops, and hears nothing any more: a test of ours tells no process to)
            std::thread([] { std::this_thread::sleep_for(std::chrono::milliseconds(50)); ::raise(SIGSTOP); }).detach();
            return true;
        }
        if (id == 6) { wrong = v > 0; return true; } // (what comes out is no number)
        if (id == 2 && isCrash) { crashTrigger = v; return true; }
        return false;
    }

    bool touched() override { return std::exchange(byWindow, false); }
    bool openWindow(const std::string&, bool unseen, std::string& why) override { // (there is nothing to see in it)
        if (!unseen) { why = "It has no window of its own"; return false; }
        if (onWindow) onWindow({ PluginWindowNews::Opened, 0, 0.f, {} });
        return true;
    }
    void closeWindow() override { if (onWindow) onWindow({ PluginWindowNews::Closed, 0, 0.f, {} }); }

    float getParam(uint32_t id) const override {
        if (id == 0) return std::clamp(gain * 0.5f, 0.f, 1.f);
        if (id == 1) return float(dynamicLat) / 65535.f;
        if (id == 2) return crashTrigger;
        return 0.f;
    }

    bool getState(std::vector<uint8_t>& out) const override {
        if (dumb) return false;
        const float now[2] = { gain, crashTrigger };
        const int late = dynamicLat;
        out.resize(12);
        std::memcpy(out.data(), &now[0], 4);
        std::memcpy(out.data() + 4, &late, 4);
        std::memcpy(out.data() + 8, &now[1], 4);
        return true;
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (data.size() < 8) return false;
        float to = 0;
        int late = 0;
        std::memcpy(&to, data.data(), 4);
        std::memcpy(&late, data.data() + 4, 4);
        gain = to;
        dynamicLat = late;
        if (data.size() >= 12) { std::memcpy(&to, data.data() + 8, 4); crashTrigger = to; }
        info.reportedLatencySamples = latencySamples();
        return true;
    }

private:
    PluginSlotSpec info;
    Fault fault = Fault::None;
    bool isCrash = false;
    int fixedLat = 0;
    std::atomic<int> dynamicLat { 0 };
    std::atomic<float> gain { 1.f }; // (set from the main thread as well)
    bool byWindow = false, dumb = false, brittle = false;
    std::atomic<float> drag { 0.f };
    std::atomic<bool> wrong { false };
    std::atomic<float> crashTrigger { 0.f };
    double sampleRate = 48000.0;
    std::vector<float> delayBuf[2];
    size_t writePos = 0;
};

int runSelfTest() {
    BuiltinGainPlugin gain("builtin://gain", Fault::None, 0);
    gain.prepare(48000.0, 256);
    gain.setParam(0, 0.25f); // 0.5x gain
    float inL[4] = { 1.f, -0.5f, 0.25f, 0.f };
    float outL[4] = {}, outR[4] = {};
    ExternalBlock b;
    b.in[0] = b.in[1] = inL;
    b.out[0] = outL;
    b.out[1] = outR;
    b.frames = 4;
    gain.process(b);
    const bool gainOk = std::fabs(outL[0] - 0.5f) < 1e-6f && std::fabs(outL[1] + 0.25f) < 1e-6f;
    std::vector<uint8_t> blob;
    const bool stateOk = gain.getState(blob) && blob.size() >= 8;
    std::printf("{\"ok\":%s,\"gainOk\":%s,\"stateOk\":%s,\"ipc\":%s}\n",
                (gainOk && stateOk) ? "true" : "false",
                gainOk ? "true" : "false",
                stateOk ? "true" : "false",
                S88_HAS_POSIX_IPC ? "true" : "false");
    return (gainOk && stateOk) ? 0 : 1;
}

void loadOne(const PluginSlotSpec& want, const Maker::Loaded& done) {
    std::string error;
    std::shared_ptr<ExternalPluginInstance> p;
    if (want.pluginId == "builtin://gain") p = std::make_shared<BuiltinGainPlugin>(want.pluginId, Fault::None, 0);
    else if (want.pluginId == "builtin://latency") p = std::make_shared<BuiltinGainPlugin>(want.pluginId, Fault::None, 512);
    else if (want.pluginId == "builtin://crash") p = std::make_shared<BuiltinGainPlugin>(want.pluginId, Fault::Crash, 0);
    else if (want.pluginId == "builtin://slow") { // (to open)
        std::this_thread::sleep_for(std::chrono::milliseconds(800));
        p = std::make_shared<BuiltinGainPlugin>(want.pluginId, Fault::None, 0);
    } else if (want.pluginId == "builtin://stillborn") std::abort();
    else if (want.pluginId == "builtin://hang") p = std::make_shared<BuiltinGainPlugin>(want.pluginId, Fault::Hang, 0);
    else if (!want.bundlePath.empty()) p = clap::loadClapPlugin(want.bundlePath, want.pluginId, &error);
    else error = "There is no such plug-in: " + want.pluginId;
    done(std::move(p), error);
}

} // namespace

int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "";
    if (what == "--self-test") return runSelfTest();
#if S88_HAS_POSIX_IPC
    dieQuietly();
    dieWithTheApp();
    if (what == "--scan" && argc > 2) {
        std::string error;
        const auto found = clap::scanClapBundle(argv[2], &error);
        tellScan(found, error);
        std::_Exit(0);
    }
    if (what == "--serve") serve({ loadOne, [](const std::function<void()>& f) { f(); } });
#endif
    std::fprintf(stderr, "s88-plugin-worker is started by STELLATE 88 (--self-test checks it)\n");
    return 1;
}
