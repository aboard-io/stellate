// STELLATE Standalone Self-Contained Mac VST3 / AU Plugin Shell
// One reusable JUCE 9 AudioProcessor + WKWebView wrapper compiled per instrument
// target via plugins/plugins.cmake. Statically embeds s88_engine + ONLY that
// instrument's UI & preset JSON (zero shared runtime dependency, rock-solid
// DAW session recall).
//
// Supported modes (compile-time S88_PLUGIN_MODE):
//   "west"    -> s88::WestDistributor native C++ quadraphonic DSP + hand-drawn UI
//   "drone"   -> s88::Studio playing Drone.cpp + Drone Lab UI
//   "modeled" -> s88::Studio playing physical model (PIANO/GUITAR/PHYS/BRASS/WIND/STRUCK)
#include "BinaryData.h"
#include "Json.h"
#include "Studio.h"
#include "WestDistributor.h"
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_gui_extra/juce_gui_extra.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <mutex>

#ifndef S88_PLUGIN_ID
#define S88_PLUGIN_ID "west-distributor"
#endif
#ifndef S88_PLUGIN_NAME
#define S88_PLUGIN_NAME "West Distributor"
#endif
#ifndef S88_PLUGIN_MODE
#define S88_PLUGIN_MODE "west"
#endif
#ifndef S88_PLUGIN_OP_TYPE
#define S88_PLUGIN_OP_TYPE "PIANO"
#endif
#ifndef S88_PLUGIN_DEFAULT_PATCH
#define S88_PLUGIN_DEFAULT_PATCH "Grand piano, model"
#endif
#ifndef S88_PLUGIN_ENTRY
#define S88_PLUGIN_ENTRY "west-plugin.html"
#endif
#ifndef S88_PLUGIN_W
#define S88_PLUGIN_W 880
#endif
#ifndef S88_PLUGIN_H
#define S88_PLUGIN_H 560
#endif

namespace {
constexpr const char* kPluginId = S88_PLUGIN_ID;
constexpr const char* kPluginName = S88_PLUGIN_NAME;
constexpr const char* kPluginMode = S88_PLUGIN_MODE;
constexpr const char* kOpType = S88_PLUGIN_OP_TYPE;
constexpr const char* kDefaultPatch = S88_PLUGIN_DEFAULT_PATCH;
constexpr const char* kEntryHtml = S88_PLUGIN_ENTRY;
constexpr int kWinW = S88_PLUGIN_W;
constexpr int kWinH = S88_PLUGIN_H;

const bool kIsWest = std::strcmp(kPluginMode, "west") == 0;
const bool kIsDrone = std::strcmp(kPluginMode, "drone") == 0;
const bool kIsModeled = std::strcmp(kPluginMode, "modeled") == 0;

const char* findBinaryData(const juce::String& name, int& size) {
    for (int i = 0; i < BinaryData::namedResourceListSize; ++i) {
        if (name == BinaryData::originalFilenames[i])
            return BinaryData::getNamedResource(BinaryData::namedResourceList[i], size);
    }
    size = 0;
    return nullptr;
}

bool readEmbeddedResource(const juce::String& relPath, juce::MemoryBlock& out) {
    if (relPath.isEmpty() || relPath.contains("..")) return false;
    // Try flattened ("kit__labs.js") and basename ("west-plugin.html")
    const juce::String flat = relPath.replace("/", "__");
    int size = 0;
    const char* d = findBinaryData(flat, size);
    if (d == nullptr) d = findBinaryData(relPath.fromLastOccurrenceOf("/", false, false), size);
    if (d == nullptr) return false;
    out.replaceAll(d, size_t(size));
    return true;
}

juce::String mimeForPath(const juce::String& path) {
    const auto ext = path.fromLastOccurrenceOf(".", false, false).toLowerCase();
    if (ext == "html" || ext == "htm") return "text/html";
    if (ext == "js" || ext == "mjs") return "text/javascript";
    if (ext == "css") return "text/css";
    if (ext == "json") return "application/json";
    if (ext == "png") return "image/png";
    if (ext == "svg") return "image/svg+xml";
    if (ext == "jpg") return "image/jpeg";
    if (ext == "mp4") return "video/mp4";
    if (ext == "wasm") return "application/wasm";
    if (ext == "webp") return "image/webp";
    if (ext == "woff2") return "font/woff2";
    return "application/octet-stream";
}

// Build a clean single-track s88::Json song wrapping a physical model preset
s88::Json makeModeledSong(const s88::Json& patchObj) {
    s88::Json song = s88::Json::object();
    song.set("v", 3);
    song.set("name", std::string(kPluginName));
    song.set("bpm", 120);
    song.set("swing", 0);
    song.set("key", 0);
    song.set("scale", "MAJOR");
    s88::Json tr = s88::Json::object();
    tr.set("name", std::string(kOpType));
    tr.set("color", "RED");
    tr.set("mode", 1); // polyphonic synth/model
    tr.set("level", 100);
    tr.set("pan", 0);
    tr.set("mute", false);
    tr.set("solo", false);
    tr.set("patch", patchObj);
    tr.set("patterns", s88::Json::array());
    s88::Json tracks = s88::Json::array();
    tracks.push(tr);
    song.set("tracks", tracks);
    return song;
}

s88::Json findModeledPatch(const std::string& patchName, const std::string& opType) {
    juce::MemoryBlock mb;
    if (!readEmbeddedResource("presets/patches.json", mb)) {
        // Fallback minimal patch object
        s88::Json p = s88::Json::object();
        p.set("name", patchName);
        p.set("algo", 11);
        p.set("level", 95);
        p.set("cut", 110);
        p.set("res", 10);
        s88::Json op = s88::Json::object();
        op.set("type", opType);
        op.set("level", 100);
        op.set("pos", 64);
        op.set("damp", 45);
        s88::Json ops = s88::Json::array();
        ops.push(op);
        p.set("ops", ops);
        return p;
    }
    bool ok = false;
    const s88::Json root = s88::Json::parse(std::string(static_cast<const char*>(mb.getData()), mb.getSize()), &ok);
    const s88::Json& list = root.isArray() ? root : (root.has("patches") ? root["patches"] : root);
    s88::Json firstMatch;
    if (ok && list.isArray()) {
        for (size_t i = 0; i < list.size(); ++i) {
            const auto& item = list[i];
            if (!item.isObject() || !item.has("patch")) continue;
            const auto& p = item["patch"];
            if (p.has("ops") && p["ops"].isArray() && p["ops"].size() > 0 && p["ops"][0]["type"].str() == opType) {
                if (firstMatch.isNull()) firstMatch = p;
                if (item["name"].str() == patchName || p["name"].str() == patchName) return p;
            }
        }
    }
    return firstMatch;
}
} // namespace

// =============================================================================== Processor
class StellateInstrumentProcessor : public juce::AudioProcessor {
public:
    StellateInstrumentProcessor()
        : AudioProcessor(BusesProperties().withOutput("Output", juce::AudioChannelSet::stereo(), true)) {
        // Expose 12 clean host automation parameters tailored to plugin mode
        static const char* const kWestNames[12] = {
            "Master", "Spring", "Ch1 259 Level", "Ch2 258 Level", "Ch3 292 Level", "Ch4 266 Level",
            "Ch1 Rate", "Ch2 Rate", "Ch3 Rate", "Ch4 Rate", "259 Fold", "259 FM Mod"
        };
        static const char* const kDroneNames[12] = {
            "Drive", "Space", "Level", "Feedback", "Voice 1", "Voice 2",
            "Voice 3", "Voice 4", "Orbit Speed", "Pulse Tempo", "Tuning", "Filter Mix"
        };
        static const char* const kModNames[12] = {
            "Tone", "Damp", "Exciter", "Resonance", "Attack", "Decay",
            "Sustain", "Release", "Drive", "Space", "Width", "Level"
        };
        const char* const* names = kIsWest ? kWestNames : (kIsDrone ? kDroneNames : kModNames);
        const float defs[12] = { 0.72f, 0.42f, 0.78f, 0.72f, 0.74f, 0.62f, 0.22f, 0.16f, 0.34f, 0.11f, 0.56f, 0.78f };

        for (int i = 0; i < 12; ++i) {
            auto id = juce::String("p") + juce::String(i);
            auto* p = new juce::AudioParameterFloat(juce::ParameterID { id, 1 }, names[i],
                juce::NormalisableRange<float>(0.0f, 1.0f), defs[i]);
            params[size_t(i)] = p;
            addParameter(p);
        }

        if (kIsModeled) {
            currentPatch = findModeledPatch(kDefaultPatch, kOpType);
            studio.setSong(makeModeledSong(currentPatch));
        } else if (kIsDrone) {
            s88::Json song = s88::Json::object();
            song.set("v", 3);
            song.set("name", "Drone Lab");
            song.set("bpm", 120);
            song.set("tracks", s88::Json::array());
            studio.setSong(song);
        }
    }

    const juce::String getName() const override { return kPluginName; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    bool supportsMPE() const override { return kIsModeled; }
    double getTailLengthSeconds() const override { return 4.5; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram(int) override {}
    const juce::String getProgramName(int) override { return {}; }
    void changeProgramName(int, const juce::String&) override {}
    bool hasEditor() const override { return true; }

    bool isBusesLayoutSupported(const BusesLayout& l) const override {
        return l.getMainOutputChannelSet() == juce::AudioChannelSet::stereo();
    }

    void prepareToPlay(double sampleRate, int samplesPerBlock) override {
        const std::lock_guard<std::mutex> lk(mu);
        west.prepare(sampleRate);
        studio.prepare(sampleRate, std::max(64, samplesPerBlock));
        lastParams.fill(-1.0f);
    }

    void releaseResources() override {}

    void processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) override {
        juce::ScopedNoDenormals noDenormals;
        const int n = buffer.getNumSamples();
        float* outL = buffer.getWritePointer(0);
        float* outR = buffer.getNumChannels() > 1 ? buffer.getWritePointer(1) : outL;

        if (kIsWest) {
            for (int i = 0; i < 12; ++i) {
                const float v = params[size_t(i)]->get();
                if (std::fabs(v - lastParams[size_t(i)]) > 1e-5f) {
                    lastParams[size_t(i)] = v;
                    west.setParam(i, v);
                }
            }
            for (const auto meta : midi) {
                if (meta.numBytes < 2) continue;
                const uint8_t st = meta.data[0] & 0xF0;
                if (st == 0x90 && meta.numBytes > 2 && meta.data[2] > 0)
                    west.noteOn(meta.data[1], float(meta.data[2]) / 127.0f);
                else if (st == 0x80 || (st == 0x90 && meta.numBytes > 2 && meta.data[2] == 0))
                    west.noteOff(meta.data[1]);
            }
            west.process(outL, outR, n);
            vuOut.store(0.0f, std::memory_order_relaxed); // West reads telemetryJson().vu
            return;
        }

        // Drone Lab or Modeled instrument via native s88::Studio engine
        int nm = 0;
        for (const auto meta : midi) {
            if (nm >= int(midiEvents.size()) || meta.numBytes < 2) continue;
            const uint8_t s = meta.data[0];
            if (s < 0x80 || s >= 0xF0) continue;
            midiEvents[size_t(nm++)] = { meta.samplePosition, s, meta.data[1], meta.numBytes > 2 ? meta.data[2] : uint8_t(0) };
        }
        studio.engine().process(outL, outR, nullptr, n, midiEvents.data(), nm);
        float acc = 0.0f;
        for (int i = 0; i < n; ++i) acc += 0.5f * (outL[i] * outL[i] + outR[i] * outR[i]);
        const float rms = n > 0 ? std::sqrt(acc / float(n)) : 0.0f;
        vuOut.store(std::clamp(rms * 3.4f, 0.0f, 1.0f), std::memory_order_relaxed);
    }

    void setModeledParam(int idx, float norm) {
        const float v = std::clamp(norm, 0.0f, 1.0f);
        if (idx >= 0 && idx < 12) params[size_t(idx)]->setValueNotifyingHost(v);
        if (!kIsModeled) return;
        const std::lock_guard<std::mutex> lk(mu);
        if (currentPatch.isNull()) return;
        if (idx == 0) currentPatch.set("cut", int(24 + v * 103));
        else if (idx == 1) { if (auto* ops = currentPatch.find("ops"); ops && ops->size() > 0) ops->at(0).set("damp", int(v * 100)); }
        else if (idx == 2) { if (auto* ops = currentPatch.find("ops"); ops && ops->size() > 0) ops->at(0).set("pos", int(v * 127)); }
        else if (idx == 3) { if (auto* ops = currentPatch.find("ops"); ops && ops->size() > 0) ops->at(0).set("breath", int(v * 100)); }
        else if (idx == 4) { auto e = currentPatch["menv"]; if (!e.isObject()) e = s88::Json::object(); e.set("a", int(v * 800)); currentPatch.set("menv", e); }
        else if (idx == 5) { auto e = currentPatch["menv"]; if (!e.isObject()) e = s88::Json::object(); e.set("d", int(20 + v * 2000)); currentPatch.set("menv", e); }
        else if (idx == 6) { auto e = currentPatch["menv"]; if (!e.isObject()) e = s88::Json::object(); e.set("s", int(v * 100)); currentPatch.set("menv", e); }
        else if (idx == 7) { auto e = currentPatch["menv"]; if (!e.isObject()) e = s88::Json::object(); e.set("r", int(30 + v * 2400)); currentPatch.set("menv", e); }
        else if (idx == 8) currentPatch.set("drive", int(v * 100));
        else if (idx == 10) currentPatch.set("width", int(v * 100));
        else if (idx == 11) currentPatch.set("level", int(v * 120));
        studio.setSong(makeModeledSong(currentPatch));
    }

    void loadModeledPresetByName(const std::string& name) {
        if (!kIsModeled) return;
        const std::lock_guard<std::mutex> lk(mu);
        const auto p = findModeledPatch(name, kOpType);
        if (!p.isNull()) {
            currentPatch = p;
            studio.setSong(makeModeledSong(currentPatch));
        }
    }

    void getStateInformation(juce::MemoryBlock& dest) override {
        const std::lock_guard<std::mutex> lk(mu);
        juce::ValueTree vt("stellate_vst");
        vt.setProperty("pluginId", juce::String(kPluginId), nullptr);
        for (int i = 0; i < 12; ++i)
            vt.setProperty("p" + juce::String(i), double(params[size_t(i)]->get()), nullptr);
        if (kIsWest) vt.setProperty("westState", juce::String(west.stateJson()), nullptr);
        else if (kIsDrone) vt.setProperty("droneState", juce::String(droneState), nullptr);
        else vt.setProperty("song", juce::String(studio.songJson(false)), nullptr);
        juce::MemoryOutputStream os(dest, false);
        vt.writeToStream(os);
    }

    void setStateInformation(const void* data, int size) override {
        const auto vt = juce::ValueTree::readFromData(data, size_t(size));
        if (!vt.hasType("stellate_vst")) return;
        const std::lock_guard<std::mutex> lk(mu);
        for (int i = 0; i < 12; ++i) {
            const auto key = "p" + juce::String(i);
            if (vt.hasProperty(key)) params[size_t(i)]->setValueNotifyingHost(float(double(vt.getProperty(key))));
        }
        if (kIsWest && vt.hasProperty("westState")) west.loadStateJson(vt.getProperty("westState").toString().toStdString());
        else if (kIsDrone && vt.hasProperty("droneState")) droneState = vt.getProperty("droneState").toString().toStdString();
        else if (vt.hasProperty("song")) studio.setSong(vt.getProperty("song").toString().toStdString());
    }

    juce::AudioProcessorEditor* createEditor() override;

    s88::WestDistributor west;
    s88::Studio studio;
    s88::Json currentPatch;
    std::string droneState;
    std::mutex mu;
    std::array<juce::AudioParameterFloat*, 12> params {};
    std::array<float, 12> lastParams {};
    std::array<s88::MidiEvent, 512> midiEvents {};
    std::atomic<float> vuOut { 0.0f };
};

// =============================================================================== Editor
class StellateInstrumentEditor : public juce::AudioProcessorEditor {
public:
    explicit StellateInstrumentEditor(StellateInstrumentProcessor& p)
        : AudioProcessorEditor(p), proc(p), web(makeOptions()) {
        addAndMakeVisible(web);
        web.goToURL(juce::WebBrowserComponent::getResourceProviderRoot() + kEntryHtml);
        setResizable(true, true);
        setResizeLimits(kWinW / 2, kWinH / 2, kWinW * 2, kWinH * 2);
        setSize(kWinW, kWinH);
    }

    void resized() override { web.setBounds(getLocalBounds()); }

private:
    using Args = juce::Array<juce::var>;
    using Done = juce::WebBrowserComponent::NativeFunctionCompletion;

    juce::WebBrowserComponent::Options makeOptions() {
        return juce::WebBrowserComponent::Options {}
            .withNativeIntegrationEnabled()
            .withKeepPageLoadedWhenBrowserIsHidden()
            .withResourceProvider([](const juce::String& url) { return provideResource(url); })
            .withNativeFunction("s88", [this](const Args& a, Done done) { handleCall(a, std::move(done)); });
    }

    static std::optional<juce::WebBrowserComponent::Resource> provideResource(const juce::String& url) {
        auto path = url.upToFirstOccurrenceOf("?", false, false).upToFirstOccurrenceOf("#", false, false);
        if (path.contains("://")) path = path.fromFirstOccurrenceOf("://", false, false).fromFirstOccurrenceOf("/", false, false);
        path = juce::URL::removeEscapeChars(path.trimCharactersAtStart("/"));
        if (path.isEmpty()) path = kEntryHtml;
        juce::MemoryBlock mb;
        if (!readEmbeddedResource(path, mb)) return std::nullopt;
        juce::WebBrowserComponent::Resource res;
        res.data.resize(mb.getSize());
        std::memcpy(res.data.data(), mb.getData(), mb.getSize());
        res.mimeType = mimeForPath(path);
        return res;
    }

    void handleCall(const Args& a, Done done) {
        const juce::String cmd = a.size() > 0 ? a[0].toString() : juce::String();
        auto S = [&](int i) { return a.size() > i ? a[i].toString() : juce::String(); };

        // West Distributor native bridge
        if (cmd == "wdGetState") { done(juce::String(proc.west.stateJson())); return; }
        if (cmd == "wdSetState") { proc.west.loadStateJson(S(1).toStdString()); done(true); return; }
        if (cmd == "wdStrike") { proc.west.strikeChannel(int(a[1]), a.size() > 2 ? int(a[2]) : -1); done(true); return; }
        if (cmd == "wdNote") { proc.west.noteOn(int(a[1]), a.size() > 2 ? float(double(a[2])) : 0.85f); done(true); return; }
        if (cmd == "wdTelemetry") { done(juce::String(proc.west.telemetryJson())); return; }

        // Drone Lab native bridge
        if (cmd == "droneSetState") {
            const std::lock_guard<std::mutex> lk(proc.mu);
            proc.droneState = S(1).toStdString();
            done(true);
            return;
        }

        // Modeled Instrument native bridge
        if (cmd == "getMeta") {
            auto* o = new juce::DynamicObject();
            o->setProperty("id", juce::String(kPluginId));
            o->setProperty("name", juce::String(kPluginName));
            o->setProperty("opType", juce::String(kOpType));
            juce::Array<juce::var> ps;
            for (int i = 0; i < 12; ++i) ps.add(double(proc.params[size_t(i)]->get()));
            o->setProperty("params", ps);
            done(juce::var(o));
            return;
        }
        if (cmd == "setParam") {
            proc.setModeledParam(int(a[1]), float(double(a[2])));
            done(true);
            return;
        }
        if (cmd == "loadPreset") {
            proc.loadModeledPresetByName(S(1).toStdString());
            done(true);
            return;
        }
        if (cmd == "noteOn") {
            s88::Command c { s88::Command::NoteOn };
            c.a = 0; c.b = int(a[1]); c.c = a.size() > 2 ? int(a[2]) : 100;
            proc.studio.command(c);
            done(true);
            return;
        }
        if (cmd == "noteOff") {
            s88::Command c { s88::Command::NoteOff };
            c.a = 0; c.b = int(a[1]);
            proc.studio.command(c);
            done(true);
            return;
        }
        if (cmd == "getVu") {
            done(double(proc.vuOut.load(std::memory_order_relaxed)));
            return;
        }

        // Pass through any general s88::Studio commands (used by Drone Lab UI)
        bool handled = false;
        s88::Json jArgs = s88::Json::array();
        for (int i = 1; i < a.size(); ++i) {
            bool ok = false;
            jArgs.push(s88::Json::parse(juce::JSON::toString(a[i], true).toStdString(), &ok));
        }
        const std::lock_guard<std::mutex> lk(proc.mu);
        const s88::Json res = proc.studio.call(cmd.toStdString(), jArgs, handled);
        if (handled) done(juce::JSON::parse(juce::String(res.dump())));
        else done(juce::var());
    }

    StellateInstrumentProcessor& proc;
    juce::WebBrowserComponent web;
};

juce::AudioProcessorEditor* StellateInstrumentProcessor::createEditor() {
    return new StellateInstrumentEditor(*this);
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() {
    return new StellateInstrumentProcessor();
}
