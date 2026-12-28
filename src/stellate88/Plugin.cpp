// STELLATE 88: the workstation as an instrument plugin. The sound is the JUCE-free engine in this
// folder; the screen is the HTML in ui/, shown in a WebBrowserComponent and talking to the engine through
// ui/bridge.js (the protocol is at the top of that file). Engine commands go to Studio::call (Commands.cpp), the
// same code the browser's WebAssembly build runs; this file adds what is the plugin's: the host (parameters,
// MIDI, the playhead, outputs), the window, files and dialogs, and decoding audio files.
#include "Files.h"
#include "BinaryData.h"
#include "Studio.h"
#include "Pdc.h"
#include "../host/CarriedStates.h"
#include "../host/HostIo.h"
#include "../host/Hosting.h"
#include "../host/SandboxClient.h"
#include "libMTSClient.h" // MTS-ESP (third_party/mts-esp, 0BSD): the DAW's tuning, 2b.4
#include <juce_audio_formats/juce_audio_formats.h>
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_gui_extra/juce_gui_extra.h>
#include <map>
#include <mutex>
#include <set>

void (*s88AppOpened)() = nullptr; // set by AppInput.cpp, which only the app has
juce::String (*s88AppDevice)() = nullptr; // likewise: the audio device it plays on
#if JUCE_IOS
#include "IosWebView.h"
#endif

namespace {
constexpr int screenW = 1024, screenH = 640; // logical pixels; the page draws crisp at any size

const char* findResource(const juce::String& file, int& size) {
    for (int i = 0; i < BinaryData::namedResourceListSize; ++i)
        if (file == BinaryData::originalFilenames[i]) return BinaryData::getNamedResource(BinaryData::namedResourceList[i], size);
    size = 0;
    return nullptr;
}

// Large data (samples.wav, tables.wav) lives in the bundle's Resources folder, not in the binary
juce::File bundleResources() {
    auto exe = juce::File::getSpecialLocation(juce::File::currentExecutableFile); // the plugin's own binary
    for (int up = 0; up < 4; ++up) {
        exe = exe.getParentDirectory();
        if (exe.getFileName() == "Contents") return exe.getChildFile("Resources");
    }
    return juce::File::getSpecialLocation(juce::File::currentExecutableFile).getParentDirectory();
}

// Where to look for them: the bundle's Resources; on iOS (flat bundles, cmake/ios.cmake) the app's own folder, and
// for the AUv3 extension (STELLATE 88.app/PlugIns/X.appex) the app around it, which holds the one copy
juce::Array<juce::File> resourceDirs() {
    juce::Array<juce::File> dirs { bundleResources() };
#if JUCE_IOS
    const auto bundle = juce::File::getSpecialLocation(juce::File::currentExecutableFile).getParentDirectory();
    dirs.addIfNotAlreadyThere(bundle);
    if (bundle.hasFileExtension("appex")) dirs.add(bundle.getParentDirectory().getParentDirectory());
#endif
    return dirs;
}

// A ui/ file by its path in ui/ ("os/hires/pages/v-mangle.js"): from the bundle's Resources if it is there (the big WAVs),
// else from BinaryData (which has it as "os__views__v-mangle.js")
bool readResource(const juce::String& file, juce::MemoryBlock& out) {
    if (file.isEmpty() || file.contains("..")) return false;
    for (const auto& dir : resourceDirs()) {
        const auto f = dir.getChildFile(file);
        if (f.existsAsFile() && f.loadFileAsData(out)) return true;
    }
    int size = 0;
    const char* d = findResource(file.replace("/", "__"), size);
    if (d == nullptr) return false;
    out.replaceAll(d, size_t(size));
    return true;
}

std::string resourceString(const char* file) {
    juce::MemoryBlock b;
    return readResource(file, b) ? std::string(static_cast<const char*>(b.getData()), b.getSize()) : std::string();
}

juce::String mimeFor(const juce::String& path) {
    const auto ext = path.fromLastOccurrenceOf(".", false, false).toLowerCase();
    if (ext == "html" || ext == "htm") return "text/html";
    if (ext == "js" || ext == "mjs") return "text/javascript";
    if (ext == "css") return "text/css";
    if (ext == "json") return "application/json";
    if (ext == "png") return "image/png";
    if (ext == "svg") return "image/svg+xml";
    if (ext == "jpg") return "image/jpeg";
    if (ext == "webp") return "image/webp";
    if (ext == "mp4") return "video/mp4";
    if (ext == "woff2") return "font/woff2";
    if (ext == "woff") return "font/woff";
    if (ext == "ttf") return "font/ttf";
    if (ext == "wav") return "audio/wav";
    if (ext == "wasm") return "application/wasm";
    if (ext == "webmanifest") return "application/manifest+json";
    return "application/octet-stream";
}

// Songs, presets and exports: ~/Music/STELLATE 88 on a desktop; on iOS the app's Documents, which the Files app shows
// as On My iPhone > STELLATE 88 (the AUv3 has a Documents of its own, which only it sees)
juce::File userPlace(const juce::String& sub) { // (which may not be there yet)
#if JUCE_IOS
    auto f = juce::File::getSpecialLocation(juce::File::userDocumentsDirectory).getChildFile(sub);
#else
    auto f = juce::File::getSpecialLocation(juce::File::userMusicDirectory).getChildFile("STELLATE 88").getChildFile(sub);
#endif
    return f;
}
juce::File userFolder(const juce::String& sub) {
    const auto f = userPlace(sub);
    f.createDirectory();
    return f;
}

juce::String safeName(const juce::String& s) {
    auto n = s.removeCharacters("/\\:*?\"<>|").trim();
    return n.isEmpty() ? juce::String("UNTITLED") : n.substring(0, 64);
}

bool saveSongFile(const juce::File& folder, const juce::String& name, const juce::String& b64) {
    juce::MemoryOutputStream bytes;
    if (!juce::Base64::convertFromBase64(bytes, b64) || !bytes.getDataSize()) return false;
    return folder.getChildFile(safeName(name) + ".png").replaceWithData(bytes.getData(), bytes.getDataSize());
}

// null means an unused name. A failed read must not bypass the replacement prompt.
juce::var loadSongFile(const juce::File& folder, const juce::String& name) {
    const auto file = folder.getChildFile(safeName(name) + ".png");
    if (!file.exists()) return {};
    juce::MemoryBlock bytes;
    if (!file.loadFileAsData(bytes) || !bytes.getSize()) return false;
    return juce::Base64::toBase64(bytes.getData(), bytes.getSize());
}

s88::Json toJson(const juce::var& v) {
    bool ok = false;
    return s88::Json::parse(juce::JSON::toString(v, true).toStdString(), &ok);
}
juce::var toVar(const s88::Json& j) { return juce::JSON::parse(juce::String(j.dump())); }
} // namespace

class Processor : public juce::AudioProcessor, private juce::Timer {
public:
    Processor() : AudioProcessor(buses()) {
        for (int i = 0; i < s88::numParams; ++i) {
            char id[32], name[32];
            const auto info = s88::paramInfo(i, id, name);
            const float step = i == s88::P_STUTTER || i == s88::P_STUTTER_LEN || i == s88::P_REMIX_MODE || i == s88::P_REMIX_LEN ? 1.f : 0.f;
            auto* p = new juce::AudioParameterFloat(juce::ParameterID { id, 1 }, name, juce::NormalisableRange<float>(info.min, info.max, step), info.def);
            params[size_t(i)] = p;
            addParameter(p);
        }
        studio.onParamFromSong = [this](int i, float v) {
            if (auto* p = params[size_t(i)]; p != nullptr && std::abs(p->get() - v) > 1e-4f) p->setValueNotifyingHost(p->convertTo0to1(v));
        };
        if (wrapperType == wrapperType_Standalone) { // the standalone app: every output on, to the device's channels (1-2 the mix, 3-4 track 1, ...)
            auto l = getBusesLayout();
            for (auto& b : l.outputBuses) b = juce::AudioChannelSet::stereo();
            for (auto& b : l.inputBuses) b = juce::AudioChannelSet::stereo(); // (the input, for the AUDIO track's recorder)
            setBusesLayout(l);
            hostPlugins();
        }
        loadLibrary();
        studio.setSong(resourceString("songs/river.json"));
        lastParam.fill(std::numeric_limits<float>::quiet_NaN());
#if S88_HAS_JUCE && defined(__APPLE__)
        studio.engine().setAudioWorkgroupSync(&Processor::syncWorkerWorkgroup, this);
#endif
        studio.sung.defer = true;
        startTimerHz(30);
    }
    ~Processor() override {
        stopTimer();
        hosting.reset(); // (what it still has to do, it does with the studio)
        sungPool.removeAllJobs(true, -1);
#if S88_HAS_JUCE && defined(__APPLE__)
        studio.engine().setParallelTracks(false);
        studio.engine().setAudioWorkgroupSync(nullptr, nullptr);
        studio.engine().setAudioWorkgroup(nullptr);
#endif
        if (mts != nullptr) MTS_DeregisterClient(mts);
    }

    // Other makers' plug-ins (docs/PLUGIN-HOSTING.md): the app alone has them, each in a process of the helper inside its bundle, and
    // only when it is built to (-DS88_HOSTING=ON). Else none of this is there (src/host/Hosting.h), and no process can begin
    void hostPlugins() {
#if S88_HOSTING && S88_HAS_POSIX_IPC
        const auto place = [](const char* name) { return userPlace(name).getFullPathName().toStdString(); };
        s88::host::allowHosting(true);
        studio.engine().setHosting(true);
        hosting = std::make_unique<s88::host::Hosting>(s88::host::Hosting::Files { s88::host::PluginHostManager::defaultRegistryPath(), place("plugins-agreed.json"), place("Plug-in States") });
        auto& hostManager = hosting->manager;
        const auto app = juce::File::getSpecialLocation(juce::File::currentApplicationFile);
        hostManager.setHelperPath(app.getChildFile("Contents/Helpers/s88-plugin-host.app/Contents/MacOS/s88-plugin-host").getFullPathName().toStdString());
        hostManager.place = [this](int t, int s, std::shared_ptr<s88::ExternalHostSlot> slot, uint32_t generation) { studio.engine().setExternalSlot(t, s, std::move(slot), generation); };
        // The question is the app's own window: the page cannot answer it, nor a script in it
        hosting->consent.ask = [](const s88::host::PluginConsent::Question& q, std::function<void(bool)> answer) {
            const auto words = s88::host::wordsOf(q);
            const auto utf8 = [](const std::string& s) { return juce::String::fromUTF8(s.c_str()); };
            juce::MessageManager::callAsync([title = utf8(words.title), about = utf8(words.about), list = utf8(words.list), no = utf8(words.no), answer = std::move(answer)] {
                auto* const w = new juce::AlertWindow(title, about, juce::MessageBoxIconType::QuestionIcon);
                auto* const every = new juce::TextEditor; // (each that would run is in it, however many: it scrolls)
                every->setMultiLine(true);
                every->setReadOnly(true);
                every->setCaretVisible(false);
                every->setText(list, false);
                every->setSize(560, juce::jlimit(60, 300, 24 + 18 * juce::StringArray::fromLines(list).size()));
                w->addCustomComponent(every);
                w->addButton("Open", 1);
                w->addButton(no, 0, juce::KeyPress(juce::KeyPress::escapeKey), juce::KeyPress(juce::KeyPress::returnKey));
                w->enterModalState(true, juce::ModalCallbackFunction::create([answer, list_ = std::unique_ptr<juce::Component>(every)](int button) { answer(button == 1); }), true);
            });
        };
        hosting->plugins.tell = [this](int t, int s, uint32_t id, float v) { // (from the timer: the studio's lock is held)
            s88::Command c { s88::Command::PluginParam };
            c.a = t; c.b = s; c.u = id; c.x = v;
            return studio.command(c); // (false: there is no room for it just now)
        };
#endif
    }

    // The one place the sample library and the wavetable ROM are loaded: samples.json + samples.wav, tables.json +
    // tables.wav (the WAVs from the bundle's Resources folder, BinaryData if they are not there)
    void loadLibrary() {
        juce::MemoryBlock wav, tables;
        readResource("samples.wav", wav);
        studio.loadLibrary(resourceString("samples.json"), static_cast<const uint8_t*>(wav.getData()), wav.getSize());
        readResource("tables.wav", tables);
        studio.loadTables(resourceString("tables.json"), static_cast<const uint8_t*>(tables.getData()), tables.getSize());
        // a card's files (THE GM CARD, section 58: cards/gm.json, cards/gm.bin), read when it is put in
        studio.readAsset = [](const std::string& path, std::vector<uint8_t>& out) {
            juce::MemoryBlock b;
            if (!readResource(juce::String(path), b)) return false;
            out.assign(static_cast<const uint8_t*>(b.getData()), static_cast<const uint8_t*>(b.getData()) + b.getSize());
            return true;
        };
    }

    static BusesProperties buses() {
        // the input (section 44: what the AUDIO track records): off until the host (or the app) turns it on
        auto b = BusesProperties().withInput("Input", juce::AudioChannelSet::stereo(), false).withOutput("Main", juce::AudioChannelSet::stereo(), true);
        for (int t = 0; t < s88::numTracks; ++t) b = b.withOutput("Track " + juce::String(t + 1), juce::AudioChannelSet::stereo(), false);
        return b;
    }
    bool isBusesLayoutSupported(const BusesLayout& l) const override {
        if (l.getMainOutputChannelSet() != juce::AudioChannelSet::stereo()) return false;
        // The standalone app keeps every output on: JUCE's player would turn the track outputs off (it opens one
        // bus as wide as the device), so it is refused that, and the app opens 34 channels (CMakeLists.txt); a device
        // with fewer plays the first ones (the mix on 1-2).
        if (wrapperType == wrapperType_Standalone) {
            if (l.outputBuses.size() != s88::numTracks + 1) return false;
            for (const auto& b : l.outputBuses) if (b != juce::AudioChannelSet::stereo()) return false;
        } else
            for (int i = 1; i < l.outputBuses.size(); ++i)
                if (!l.outputBuses[i].isDisabled() && l.outputBuses[i] != juce::AudioChannelSet::stereo()) return false;
        for (const auto& b : l.inputBuses) if (!b.isDisabled() && b != juce::AudioChannelSet::stereo() && b != juce::AudioChannelSet::mono()) return false;
        return l.inputBuses.size() <= 1;
    }

    void prepareToPlay(double sampleRate, int block) override {
        const std::lock_guard<std::mutex> lock(studioLock);
        studio.prepare(sampleRate, std::max(64, block));
        if (hosting) hosting->plugins.play(sampleRate, std::max(64, block)); // (they are silent until they have been told, which nobody waits for)
        if (leadLines.empty()) for (int i = 0; i <= s88::numTracks; ++i) leadLines.push_back(std::make_unique<s88::PdcLine>(2)); // (60.3: a negative port offset's lead)
        for (auto& l : leadLines) l->reset();
        setLatencySamples(studio.engine().latencySamples() + midiLead()); // ---- MXA-88: the true-peak limiter's lookahead, the PDC's delay (section 69), a negative MIDI offset's lead (60.3)
        lastParam.fill(std::numeric_limits<float>::quiet_NaN());
    }
    void releaseResources() override {}

#if S88_HAS_JUCE && defined(__APPLE__)
    void audioWorkgroupContextChanged(const juce::AudioWorkgroup& workgroup) override {
        {
            const std::lock_guard<std::mutex> lock(workgroupLock);
            activeWorkgroup = workgroup;
        }
        studio.engine().notifyAudioWorkgroupChanged();
        deviceChanged = true;
    }

    static bool syncWorkerWorkgroup(void* ctx, int workerIndex, bool leaving) {
        auto* self = static_cast<Processor*>(ctx);
        if (self == nullptr || workerIndex < 0 || workerIndex > s88::kMaxDagWorkers) return false;
        auto& token = self->workgroupTokens[size_t(workerIndex)];
        if (leaving) {
            token = {};
            return false;
        }
        juce::AudioWorkgroup wg;
        {
            const std::lock_guard<std::mutex> lock(self->workgroupLock);
            wg = self->activeWorkgroup;
        }
        token = {};
        if (!wg) return false;
        wg.join(token); // (it says nothing: the token does)
        return bool(token);
    }
#endif

    void processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) override {
        juce::ScopedNoDenormals noDenormals;
        auto& e = studio.engine();
        const int n = buffer.getNumSamples();
        for (int i = 0; i < s88::numParams; ++i) { // host automation into the song
            const float v = params[size_t(i)]->get();
            if (!(std::abs(v - lastParam[size_t(i)]) < 1e-6f)) { lastParam[size_t(i)] = v; e.setParam(i, v); } // NaN at first: always set
        }
        // the host's tempo and position: synced mangles, effects and ramps follow it, loops and jumps included
        bool clock = false;
        if (auto* ph = getPlayHead())
            if (auto pos = ph->getPosition()) {
                const auto ppq = pos->getPpqPosition();
                const auto bpm = pos->getBpm();
                if (bpm && *bpm > 0) { e.setHostClock(pos->getIsPlaying(), *bpm, ppq ? *ppq * 4 : 0); clock = true; }
            }
        if (!clock) e.clearHostClock();
        // MTS-ESP (2b.4): a master's tuning, or one sent as MIDI Tuning Standard SysEx, where the song has none
        const bool songTuned = e.current() != nullptr && e.current()->song.retuned;
        for (const auto meta : midi) if (meta.numBytes > 4 && meta.data[0] == 0xF0) MTS_ParseMIDIDataU(mts, meta.data, meta.numBytes);
        const bool dawTuned = mts != nullptr && (MTS_HasMaster(mts) || MTS_HasReceivedMTSSysEx(mts));
        if (dawTuned) {
            double hz[128];
            for (int k = 0; k < 128; ++k) hz[k] = MTS_NoteToFrequency(mts, char(k), -1);
            e.setHostTuning(hz, MTS_GetScaleName(mts));
        } else e.setHostTuning(nullptr);

        int nm = 0;
        for (const auto meta : midi) {
            if (nm >= int(midiEvents.size()) || meta.numBytes < 2) continue;
            const uint8_t s = meta.data[0];
            if (s < 0x80 || s >= 0xF0) continue;
            if (dawTuned && !songTuned && (s & 0xF0) == 0x90 && meta.numBytes > 2 && meta.data[2] > 0 && MTS_ShouldFilterNote(mts, char(meta.data[1]), -1)) continue; // (a key the DAW's map leaves out)
            midiEvents[size_t(nm++)] = { meta.samplePosition, s, meta.data[1], meta.numBytes > 2 ? meta.data[2] : uint8_t(0) };
        }

        // the input (section 44): read before the outputs are written (they may share the host's buffers)
        const bool hasIn = getBusCount(true) > 0 && getBus(true, 0)->isEnabled() && getBusBuffer(buffer, true, 0).getNumChannels() > 0;
        if (hasIn) {
            auto in = getBusBuffer(buffer, true, 0);
            inCopy.setSize(2, n, false, false, true);
            inCopy.copyFrom(0, 0, in, 0, 0, n);
            inCopy.copyFrom(1, 0, in, in.getNumChannels() > 1 ? 1 : 0, 0, n);
            e.setInput(inCopy.getReadPointer(0), inCopy.getReadPointer(1));
        } else e.setInput(nullptr, nullptr);
        auto main = getBusBuffer(buffer, false, 0);
        float* outs[2 * s88::numTracks] = {};
        bool anyTrack = false;
        for (int t = 0; t < s88::numTracks; ++t) {
            if (t + 1 >= getBusCount(false) || !getBus(false, t + 1)->isEnabled()) continue;
            // (a device with fewer channels than the app's 34 gives a buffer with fewer: a track past its end has nowhere to go)
            if (getChannelIndexInProcessBlockBuffer(false, t + 1, 1) >= buffer.getNumChannels()) continue;
            auto b = getBusBuffer(buffer, false, t + 1);
            if (b.getNumChannels() < 2) continue;
            outs[t * 2] = b.getWritePointer(0);
            outs[t * 2 + 1] = b.getWritePointer(1);
            anyTrack = true;
        }
        e.process(main.getWritePointer(0), main.getWritePointer(1), anyTrack ? outs : nullptr, n, midiEvents.data(), nm);
        // (60.3) a port with a negative offset: every other port and the audio later by it instead (the lead, reported to
        // the host as latency), so that port's notes go out early against what is heard
        int offMs[4], portDelay[4];
        for (int p = 0; p < 4; ++p) offMs[p] = e.outOffsetMs[p].load(std::memory_order_relaxed);
        const double rate = getSampleRate() > 0 ? getSampleRate() : 48000;
        const int lead = std::min(s88::PDC_CAP - 1, s88::Engine::midiPortDelays(offMs, rate, portDelay));
        if (!leadLines.empty()) {
            leadLines[0]->run(main.getWritePointer(0), main.getWritePointer(1), n, lead);
            for (int t = 0; t < s88::numTracks; ++t) if (outs[t * 2] != nullptr) leadLines[size_t(t + 1)]->run(outs[t * 2], outs[t * 2 + 1], n, lead);
        }

        // ---- MIDI out (section 60): the tracks' notes and the clock, the plugin's MIDI output for the host to route.
        // Every port (A..D) goes to it, each later by its offset; what falls past this block waits for its block
        midi.clear();
        const uint64_t now = outFrame;
        outFrame += uint64_t(n);
        int keep = 0;
        for (int i = 0; i < nLate; ++i) {
            if (late[size_t(i)].at < outFrame) midi.addEvent(late[size_t(i)].e.b, late[size_t(i)].e.n, int(std::max<uint64_t>(late[size_t(i)].at, now) - now));
            else late[size_t(keep++)] = late[size_t(i)];
        }
        nLate = keep;
        const s88::Engine::MidiOut* ev = nullptr;
        const int k = e.midiOut(ev);
        for (int i = 0; i < k; ++i) {
            const int at = ev[i].offset + portDelay[std::clamp(int(ev[i].port) - 1, 0, 3)];
            if (at < n) midi.addEvent(ev[i].b, ev[i].n, at);
            else if (nLate < int(late.size())) late[size_t(nLate++)] = { now + uint64_t(at), ev[i] };
        }
    }

    // ------------------------------------------------------------------ state
    void getStateInformation(juce::MemoryBlock& dest) override {
        std::unique_lock<std::mutex> lock(studioLock);
        studio.syncTable(true);
        studio.syncLoops(true); // (61.5: the loops as takes, saved with the song's)
        juce::ValueTree state("stellate88");
        state.setProperty("song", juce::String(studio.songJson(true)), nullptr);
        // (the song as the page has it, where the engine is sent another: a frozen track's instrument is only in this one)
        if (!written.empty()) state.setProperty("written", juce::String::fromUTF8(written.data(), int(written.size())), nullptr);
        state.setProperty("loopTrim", studio.engine().loopTrimMs.load(), nullptr); // (61.5: the round trip's hand trim)
        state.setProperty("follow", studio.engine().follow.load(), nullptr);
        state.setProperty("mpe", int(studio.engine().mpeNow.load()), nullptr); // (the zones and their bend ranges: Mpe.h)
        state.setProperty("syncToHost", studio.engine().syncToHost.load(), nullptr);
        state.setProperty("pdc", studio.engine().pdcOn.load(), nullptr); // (section 69)
        state.setProperty("midiClock", studio.engine().clockOutMask.load(), nullptr); // (section 60: the clock's ports, each port's offset)
        juce::String offs;
        for (const auto& o : studio.engine().outOffsetMs) offs << o.load() << ' ';
        state.setProperty("midiOffsets", offs.trim(), nullptr);

        state.setProperty("selected", studio.engine().selected.load(), nullptr);
        state.setProperty("mode", studio.mode, nullptr);
        state.setProperty("quant", studio.quant, nullptr);
        state.setProperty("metro", studio.metro, nullptr);
        juce::ValueTree samples("samples");
        const auto& bank = studio.bank();
        for (size_t i = 0; i < bank.samples.size(); ++i) {
            const auto& s = bank.samples[i];
            juce::String slices;
            for (int x : s.slices) slices << x << ' ';
            if (!s.user && s.slices.empty()) continue;
            juce::ValueTree v(s.user ? "user" : "chopped");
            v.setProperty("index", int(i), nullptr);
            v.setProperty("slices", slices.trim(), nullptr);
            if (s.user) {
                v.setProperty("name", juce::String(s.name), nullptr);
                v.setProperty("root", s.root, nullptr);
                v.setProperty("loop", s.loop, nullptr);
                v.setProperty("rate", s.rate, nullptr);
                juce::MemoryBlock pcm(s.length() * 2);
                auto* d = static_cast<int16_t*>(pcm.getData());
                for (size_t k = 0; k < s.length(); ++k) d[k] = int16_t(juce::roundToInt(juce::jlimit(-1.f, 1.f, (*s.data)[k]) * 32767));
                v.setProperty("pcm", pcm, nullptr);
            }
            samples.appendChild(v, nullptr);
        }
        state.appendChild(samples, nullptr);
        // ---- the takes and cubes the song plays (section 44), with their ids
        juce::ValueTree media("media");
        const s88::Json asWritten = written.empty() ? s88::Json() : s88::Json::parse(written);
        std::set<int> used = s88::mediaOfSong(studio.song());
        for (int id : s88::mediaOfSong(asWritten)) used.insert(id);
        for (int id : studio.tableTakes()) used.insert(id);
        for (int id : studio.loopTakes()) used.insert(id);
        for (const auto& kv : studio.media().items) {
            const s88::Media& m = kv.second;
            if (!used.count(m.id) || m.empty()) continue;
            juce::ValueTree v("take");
            v.setProperty("id", m.id, nullptr);
            v.setProperty("kind", m.kind, nullptr);
            v.setProperty("name", juce::String(m.name), nullptr);
            v.setProperty("bpm", m.bpm, nullptr);
            v.setProperty("pts", m.pts, nullptr);
            v.setProperty("dims", juce::String(m.dims[0]) + " " + juce::String(m.dims[1]) + " " + juce::String(m.dims[2]), nullptr);
            if (m.take) { // (its frames as they are, 44.12)
                const std::vector<float> x = s88::takeFrames(m.take);
                juce::MemoryBlock b(x.data(), x.size() * 4);
                v.setProperty("rate", m.take->rate, nullptr);
                v.setProperty("f32", b, nullptr);
            } else v.setProperty("pcm", juce::MemoryBlock(m.cube->data(), m.cube->size() * 2), nullptr);
            media.appendChild(v, nullptr);
        }
        state.appendChild(media, nullptr);
        auto named = s88::host::statesNamed(studio.song());
        for (const auto& ref : s88::host::statesNamed(asWritten)) if (std::find(named.begin(), named.end(), ref) == named.end()) named.push_back(ref);
        // (the song and what came with it at one moment: another project may be opened from here on)
        const auto held = carried.now();
        const int project = projects;
        const auto nameOf = [&, song = named.empty() ? s88::Json() : studio.song()](const std::string& ref) {
            const std::string is = s88::host::pluginNamed(asWritten, ref);
            return is.empty() ? s88::host::pluginNamed(song, ref) : is;
        };
        lock.unlock();
        // ---- what the song's hosted plug-ins are set to: nothing outside this block is needed to have the song again
        std::vector<s88::host::CarriedStates::Lack> lacks;
        if (!named.empty()) state.appendChild(s88::host::CarriedStates::out(held, named, hosting ? &hosting->states : nullptr, &lacks), nullptr);
        for (auto& l : lacks) l.plugin = nameOf(l.ref);
        if (!lacks.empty()) state.appendChild(s88::host::CarriedStates::mark(lacks), nullptr);
        lock.lock();
        if (project == projects) lacking.say(lacks, "saved");
        lock.unlock();
        juce::MemoryOutputStream stream(dest, false);
        state.writeToStream(stream);
    }

    void setStateInformation(const void* data, int size) override {
        const auto state = juce::ValueTree::readFromData(data, size_t(size));
        if (!state.hasType("stellate88")) return;
        auto came = s88::host::CarriedStates::read(state);
        std::vector<std::string> refs; // (what neither the song nor what the page wrote of it names is not looked at)
        std::vector<s88::Json> songs;
        for (const char* const song : { "written", "song" }) {
            songs.push_back(s88::Json::parse(state.getProperty(song).toString().toStdString()));
            for (auto& ref : s88::host::statesNamed(songs.back()))
                if (std::find(refs.begin(), refs.end(), ref) == refs.end()) refs.push_back(std::move(ref));
        }
        int took = 0;
        if (hosting) came = s88::host::CarriedStates::into(hosting->states, came, refs, s88::host::kMaxCarried, &took);
        auto lacks = s88::host::CarriedStates::lacksOf(state, came, refs, hosting ? &hosting->states : nullptr);
        for (auto& l : lacks) for (const auto& song : songs) if (l.plugin.empty()) l.plugin = s88::host::pluginNamed(song, l.ref);
        // (the song and what came with it change at one moment, for whoever saves meanwhile)
        const std::lock_guard<std::mutex> lock(studioLock);
        carried.are(std::move(came));
        auto& bank = studio.bankForRestore();
        bank.samples.erase(std::remove_if(bank.samples.begin(), bank.samples.end(), [](const s88::Sample& s) { return s.user; }), bank.samples.end());
        for (auto& s : bank.samples) s.slices.clear();
        for (const auto& v : state.getChildWithName("samples")) {
            std::vector<int> slices;
            for (const auto& tok : juce::StringArray::fromTokens(v.getProperty("slices").toString(), " ", "")) if (tok.isNotEmpty()) slices.push_back(tok.getIntValue());
            if (v.hasType("chopped")) {
                const int i = v.getProperty("index");
                if (i >= 0 && size_t(i) < bank.samples.size() && !bank.samples[size_t(i)].user) bank.samples[size_t(i)].slices = slices;
                continue;
            }
            const auto* pcm = v.getProperty("pcm").getBinaryData();
            s88::Sample s;
            s.name = v.getProperty("name").toString().toStdString();
            s.group = "U" + std::to_string(bank.samples.size());
            s.cat = "USER";
            s.user = true;
            s.root = v.getProperty("root", 60);
            s.loop = v.getProperty("loop", -1);
            s.rate = v.getProperty("rate", 32000);
            auto d = std::make_shared<std::vector<float>>(pcm != nullptr ? pcm->getSize() / 2 : 0);
            if (pcm != nullptr) {
                const auto* p = static_cast<const int16_t*>(pcm->getData());
                for (size_t k = 0; k < d->size(); ++k) (*d)[k] = float(p[k]) / 32767.f;
            }
            s.data = std::move(d);
            s.slices = slices;
            bank.samples.push_back(std::move(s));
        }
        bank.index();
        auto& md = studio.mediaForRestore();
        md.items.clear();
        for (const auto& v : state.getChildWithName("media")) {
            if (const auto* f32 = v.getProperty("f32").getBinaryData()) {
                s88::Json meta = s88::Json::object();
                meta.set("name", v.getProperty("name").toString().toStdString());
                meta.set("bpm", double(v.getProperty("bpm", 0.0)));
                meta.set("rate", int(v.getProperty("rate", 48000)));
                if (int(v.getProperty("id", 0)) > 0) studio.takePut(v.getProperty("id", 0), meta, static_cast<const float*>(f32->getData()), f32->getSize() / 8);
                continue;
            }
            const auto* pcm = v.getProperty("pcm").getBinaryData();
            if (pcm == nullptr || pcm->getSize() < 4) continue;
            s88::Media m;
            m.id = v.getProperty("id", 0);
            m.kind = s88::MEDIA_CUBE;
            m.name = v.getProperty("name").toString().toStdString();
            m.pts = v.getProperty("pts", 1024);
            const auto dims = juce::StringArray::fromTokens(v.getProperty("dims").toString(), " ", "");
            for (int k = 0; k < 3 && k < dims.size(); ++k) m.dims[k] = juce::jlimit(1, 8, dims[k].getIntValue());
            auto d = std::make_shared<std::vector<int16_t>>(pcm->getSize() / 2);
            std::memcpy(d->data(), pcm->getData(), d->size() * 2);
            m.cube = std::move(d);
            if (m.id > 0) md.put(std::move(m));
        }
        auto& e = studio.engine();
        e.follow = bool(state.getProperty("follow", true));
        if (state.hasProperty("mpe")) { // (Mpe.h)
            const auto z = uint32_t(int(state.getProperty("mpe")));
            s88::Command c { s88::Command::Mpe };
            c.a = int(z & 15); c.b = int(z >> 4 & 15); c.c = int(z >> 8 & 127); c.d = int(z >> 16 & 127);
            e.mpeNow = z;
            studio.command(c);
        }
        e.syncToHost = bool(state.getProperty("syncToHost", true));
        e.pdcOn = bool(state.getProperty("pdc", true));
        e.loopTrimMs = juce::jlimit(-100, 100, int(state.getProperty("loopTrim", 0)));
        e.clockOutMask = int(state.getProperty("midiClock", 0));
        {
            const auto offs = juce::StringArray::fromTokens(state.getProperty("midiOffsets").toString(), " ", "");
            for (int p = 0; p < 4; ++p) e.outOffsetMs[p] = p < offs.size() ? juce::jlimit(-500, 500, offs[p].getIntValue()) : 0;
        }

        e.selected = int(state.getProperty("selected", 0));
        studio.setTransport(state.getProperty("mode", 0), 0, state.getProperty("metro", 0), state.getProperty("quant", 100));
        studio.setSong(state.getProperty("song").toString().toStdString());
        written = state.getProperty("written").toString().toStdString();
        ++projects;
        lacking = {};
        lacking.say(lacks, "opened");
        studio.samplesChanged();
        if (took > 0) hosting->plugins.lookAgain();
    }

    // ------------------------------------------------------------------ the rest
    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }
    const juce::String getName() const override { return "STELLATE 88"; }
    bool acceptsMidi() const override { return true; }
    bool supportsMPE() const override { return true; } // (Mpe.h: a zone set by the MPE Configuration Message, or the mpe command)
    bool producesMidi() const override { return true; } // (section 60: the tracks' MIDI out and the clock)
    double getTailLengthSeconds() const override { return 6; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram(int) override {}
    const juce::String getProgramName(int) override { return {}; }
    void changeProgramName(int, const juce::String&) override {}

    s88::Studio studio;
    std::string written; // the song as the page has it, where that is not what the engine is sent (ui/bridge.js tellWritten); "": it is
    int projects = 0;    // how many times a song came with a project, so that a page knows when its own is another
    s88::host::HostIo io;             // the audio devices, for the patchbay
    s88::host::CarriedStates carried; // what other makers' plug-ins were set to in the project that was opened
    // What the project had to be saved without, or came without: the page asks for it, and says it once (n: another each time)
    struct Lacking {
        int n = 0;
        s88::Json is; // {n, when: "saved" | "opened", plugins: [name], room: 1 if it was too large}; null: nothing
        void say(const std::vector<s88::host::CarriedStates::Lack>& lacks, const char* when) {
            std::vector<std::string> as;
            for (const auto& l : lacks) as.push_back(l.ref);
            std::sort(as.begin(), as.end());
            if (as == refs) return; // (a music program may save every minute)
            refs = std::move(as);
            static std::atomic<int> count { 0 };
            n = ++count;
            is = s88::Json();
            if (lacks.empty()) return;
            is = s88::Json::object();
            s88::Json names = s88::Json::array();
            bool room = true;
            for (const auto& l : lacks) {
                room = room && l.room;
                const auto known = names.items();
                if (std::none_of(known.begin(), known.end(), [&](const s88::Json& x) { return x.str("") == l.plugin; })) names.push(l.plugin);
            }
            is.set("n", n);
            is.set("when", std::string(when));
            is.set("plugins", names);
            is.set("room", room ? 1 : 0);
        }
        std::vector<std::string> refs;
    } lacking; // (with studioLock)
    std::unique_ptr<s88::host::Hosting> hosting; // null wherever nothing is hosted
    MTSClient* mts = MTS_RegisterClient(); // (MTS-ESP: answers equal temperament unless the user has it installed)
    std::mutex studioLock; // between the message thread and hosts that save or load state on other threads; never on the audio thread
    juce::Point<int> editorSize { screenW, screenH };

    // The fixed takes that an edit asked for, made on a thread of their own.
    // The studio's lock is held by the caller, and by the thread only to
    // look and to hand over. The take from before plays until then.
    void makeSung() {
        for (;;) {
            const s88::Json job = studio.sung.job();
            if (job.isNull()) return;
            const int ticket = job["ticket"].integer(0);
            const s88::Media* m = studio.media().find(job["media"].integer(-1));
            if (m == nullptr || !m->take) { studio.sung.cancel(ticket); continue; }
            sungPool.addJob([this, job, ticket, media = *m] {
                s88::SungCache heard;
                {
                    const std::lock_guard<std::mutex> lock(studioLock);
                    if (!studio.sung.waits(ticket)) return; // (a later edit took its place)
                    heard = studio.sung.cache;
                }
                const auto made = s88::SungStore::make(heard, media, job);
                const std::lock_guard<std::mutex> lock(studioLock);
                studio.sung.cache = std::move(heard);
                studio.sungMade(ticket, made);
            });
        }
    }
    // A host that renders faster than life must never be given the old take.
    void setNonRealtime(bool offline) noexcept override {
        juce::AudioProcessor::setNonRealtime(offline);
        const std::lock_guard<std::mutex> lock(studioLock);
        studio.sungNow(offline);
    }

private:
    juce::ThreadPool sungPool { 1 };
    void timerCallback() override {
        const std::lock_guard<std::mutex> lock(studioLock);
        for (int i = 0; i < s88::numParams; ++i) studio.paramFromHost(i, params[size_t(i)]->get());
        studio.idle();
        makeSung();
        if (hosting && hosting->plugins.asked()) studio.withSong([this](const s88::Song& song) { hosting->plugins.want(song, { studio.songGeneration(), studio.engine().playingGeneration() }); });
#if S88_HAS_JUCE && defined(__APPLE__)
        if (hosting && hosting->plugins.asked() && s88AppDevice != nullptr && deviceChanged.exchange(false))
            hosting->pool.addJob([h = hosting.get(), name = s88AppDevice().toStdString()] { h->manager.joinDevice(name); });
#endif
        // (section 69) the output's latency moves with the inserts (PDC): the host told when it does
        const int lat = studio.engine().latencySamples() + midiLead();
        if (lat != getLatencySamples()) setLatencySamples(lat);
    }
    // (60.3) the lead a negative MIDI port offset adds to everything else (samples)
    int midiLead() {
        int ms[4], d[4];
        for (int p = 0; p < 4; ++p) ms[p] = studio.engine().outOffsetMs[p].load(std::memory_order_relaxed);
        return std::min(s88::PDC_CAP - 1, s88::Engine::midiPortDelays(ms, getSampleRate() > 0 ? getSampleRate() : 48000, d));
    }
    std::vector<std::unique_ptr<s88::PdcLine>> leadLines; // (the main bus, then each track's)

    std::array<juce::AudioParameterFloat*, s88::numParams> params {};
    std::array<float, s88::numParams> lastParam {};
    std::array<s88::MidiEvent, 1024> midiEvents {};
    struct LateOut { uint64_t at = 0; s88::Engine::MidiOut e; }; // (MIDI out held for a later block by its port's offset)
    std::array<LateOut, 1024> late {};
    int nLate = 0;
    uint64_t outFrame = 0;
    juce::AudioBuffer<float> inCopy { 2, 4096 };
#if S88_HAS_JUCE && defined(__APPLE__)
    std::mutex workgroupLock;
    juce::AudioWorkgroup activeWorkgroup;
    std::atomic<bool> deviceChanged { false }; // (for the hosted plug-ins' processes: they are told by the timer)
    std::array<juce::WorkgroupToken, s88::kMaxDagWorkers + 1> workgroupTokens {};
#endif
};

// =============================================================================== editor
class Editor : public juce::AudioProcessorEditor, private juce::Timer {
public:
    explicit Editor(Processor& p) : AudioProcessorEditor(p), proc(p), web(options()) {
        addAndMakeVisible(web);
        web.goToURL(juce::WebBrowserComponent::getResourceProviderRoot());
#if JUCE_IOS
        // iOS: the app's window is the whole screen and an AUv3's view is the host's to size; the page fits the
        // screen into whatever it is given (and a phone's opens in LO-RES), so no aspect ratio is forced here
        setResizable(true, false);
        setSize(screenW, screenH);
#else
        constrainer.setFixedAspectRatio(double(screenW) / screenH);
        constrainer.setSizeLimits(screenW / 2, screenH / 2, screenW * 4, screenH * 4);
        setConstrainer(&constrainer);
        setResizable(true, true);
        setSize(proc.editorSize.x, proc.editorSize.y);
#endif
        if (s88AppOpened != nullptr) s88AppOpened(); // (the app alone: AppInput.cpp)
        startTimerHz(30);
    }

    ~Editor() override {
        const std::lock_guard<std::mutex> lock(proc.studioLock);
        proc.studio.engine().taps().stopAll();
    }

    void paint(juce::Graphics& g) override { g.fillAll(juce::Colour(0xffe4e7e7)); } // (the page's colour, until it is up)

    void resized() override {
#if JUCE_IOS
        web.setBounds(getLocalBounds().withTrimmedLeft(juce::roundToInt(edges.left))
                                      .withTrimmedRight(juce::roundToInt(edges.right)));
#else
        web.setBounds(getLocalBounds());
#endif
        proc.editorSize = { getWidth(), getHeight() };
    }

private:
    using Args = juce::Array<juce::var>;
    using Done = juce::WebBrowserComponent::NativeFunctionCompletion;

    juce::WebBrowserComponent::Options options() {
        return juce::WebBrowserComponent::Options {}
#if JUCE_WINDOWS
            .withBackend(juce::WebBrowserComponent::Options::Backend::webview2)
            .withWinWebView2Options(juce::WebBrowserComponent::Options::WinWebView2 {}.withUserDataFolder(
                juce::File::getSpecialLocation(juce::File::tempDirectory).getChildFile("STELLATE 88")))
#endif
            .withNativeIntegrationEnabled()
            .withKeepPageLoadedWhenBrowserIsHidden()
            .withResourceProvider([](const juce::String& url) { return resource(url); })
            .withNativeFunction("s88", [this](const Args& a, Done done) { call(a, std::move(done)); });
    }

    static std::optional<juce::WebBrowserComponent::Resource> resource(const juce::String& url) {
        // a whole address (juce://juce.backend/os/toolkit/gfx.js, https://juce.backend/...) or, from WKWebView (macOS and
        // iOS), only its path (/os/toolkit/gfx.js)
        auto path = url.upToFirstOccurrenceOf("?", false, false).upToFirstOccurrenceOf("#", false, false);
        if (path.contains("://")) path = path.fromFirstOccurrenceOf("://", false, false).fromFirstOccurrenceOf("/", false, false); // past the host
        path = path.trimCharactersAtStart("/");
        if (path.isEmpty()) path = "index.html";
        juce::MemoryBlock b;
        path = juce::URL::removeEscapeChars(path);
        if (!readResource(path, b)) return std::nullopt;
        juce::WebBrowserComponent::Resource r;
        r.data.resize(b.getSize());
        std::memcpy(r.data.data(), b.getData(), b.getSize());
        r.mimeType = mimeFor(path);
        return r;
    }

    // ---------------------------------------------------------------------- the platform's commands
    static juce::var fileList(const juce::File& dir, const juce::String& pattern, bool withData) {
        juce::Array<juce::var> out;
        auto files = dir.findChildFiles(juce::File::findFiles, false, pattern);
        files.sort();
        for (const auto& f : files) {
            auto* o = new juce::DynamicObject();
            o->setProperty("name", f.getFileNameWithoutExtension());
            o->setProperty("modified", double(f.getLastModificationTime().toMilliseconds()));
            if (withData) {
                juce::MemoryBlock b;
                f.loadFileAsData(b);
                if (f.hasFileExtension("json")) o->setProperty("json", juce::JSON::parse(b.toString()));
                else o->setProperty("png", juce::Base64::toBase64(b.getData(), b.getSize()));
            }
            out.add(juce::var(o));
        }
        return out;
    }

    int importAudio(const juce::String& b64, const juce::String& name) { // decode any audio file the host can read
        juce::MemoryOutputStream bytes;
        if (!juce::Base64::convertFromBase64(bytes, b64)) return -1;
        juce::AudioFormatManager fm;
        fm.registerBasicFormats();
        std::unique_ptr<juce::AudioFormatReader> r(fm.createReaderFor(std::make_unique<juce::MemoryInputStream>(bytes.getMemoryBlock(), false)));
        if (r == nullptr || r->lengthInSamples <= 0) return -1;
        const int len = int(std::min<juce::int64>(r->lengthInSamples, juce::int64(r->sampleRate * 12) + 16));
        juce::AudioBuffer<float> buf(int(r->numChannels), len);
        r->read(&buf, 0, len, 0, true, true);
        std::vector<float> mono(size_t(len), 0.f);
        for (int c = 0; c < buf.getNumChannels(); ++c)
            for (int i = 0; i < len; ++i) mono[size_t(i)] += buf.getSample(c, i) / float(buf.getNumChannels());
        return proc.studio.importSample(mono.data(), mono.size(), r->sampleRate, name.toStdString());
    }

    // the AUDIO track's import (section 44): WAV and AIFF by the engine; anything else the host reads (FLAC, MP3 ...)
    int importTake(const juce::String& b64, const juce::String& name) {
        bool ok = false;
        s88::Json args = s88::Json::array();
        args.push(b64.toStdString());
        args.push(name.toStdString());
        const s88::Json r = proc.studio.call("audioImport", args, ok);
        if (r.integer(-1) >= 0) return int(r.integer(-1));
        juce::MemoryOutputStream bytes;
        if (!juce::Base64::convertFromBase64(bytes, b64)) return -1;
        juce::AudioFormatManager fm;
        fm.registerBasicFormats();
        std::unique_ptr<juce::AudioFormatReader> rd(fm.createReaderFor(std::make_unique<juce::MemoryInputStream>(bytes.getMemoryBlock(), false)));
        if (rd == nullptr || rd->lengthInSamples <= 0) return -1;
        const int len = int(std::min<juce::int64>(rd->lengthInSamples, juce::int64(rd->sampleRate * s88::takeSecsMost)));
        const int ch = int(std::min(2u, rd->numChannels));
        juce::AudioBuffer<float> buf(int(rd->numChannels), len);
        rd->read(&buf, 0, len, 0, true, true);
        std::vector<float> x(size_t(len) * size_t(ch));
        for (int i = 0; i < len; ++i) for (int c = 0; c < ch; ++c) x[size_t(i * ch + c)] = buf.getSample(c, i);
        return proc.studio.importAudioPcm(x.data(), size_t(len), ch, rd->sampleRate, name.toStdString());
    }

    // Hold the immutable take, never the studio lock, while listening.
    juce::ThreadPool analysis { 1 };
    void findNotes(const s88::Json& opts, Done done) {
        s88::Media media;
        auto cache = std::make_shared<s88::SungCache>();
        {
            const std::lock_guard<std::mutex> lock(proc.studioLock);
            if (auto m=proc.studio.media().find(opts["media"].integer(-1))) media=*m;
            *cache = proc.studio.sung.cache;
        }
        juce::Component::SafePointer<Editor> page(this);
        analysis.addJob([page,cache,media,opts,done=std::move(done)] {
            auto progress=[page,id=media.id](int percent) {
                juce::MessageManager::callAsync([page,id,percent] {
                    if (!page) return;
                    auto event=s88::Json::object();
                    event.set("media",id);
                    event.set("progress",percent*.01);
                    page->web.emitEventIfBrowserIsVisible("sungProgress",juce::String(event.dump()));
                });
            };
            auto result=toVar(s88::sungFind(*cache,&media,opts,progress));
            // The edit that follows Find can reuse this very analysis.
            juce::MessageManager::callAsync([page,done,result,heard=*cache] {
                if (!page) return;
                {
                    const std::lock_guard<std::mutex> lock(page->proc.studioLock);
                    page->proc.studio.sung.cache=heard;
                }
                done(result);
            });
        });
    }

    static s88::Json argsOf(const Args& a) {
        s88::Json args = s88::Json::array();
        for (int k = 1; k < a.size(); ++k) args.push(a[k].isString() ? s88::Json(a[k].toString().toStdString()) : toJson(a[k]));
        return args;
    }

    // What the page asks of the hosted plug-ins: never under the studio's lock, and on a thread of its own, since a plug-in
    // may take its time to answer. Only the app has any, and what is loaded is what the song has: nothing else is, however
    // the page asks
    void askHost(const std::string& cmd, const Args& a, Done done) {
        if (!proc.hosting) { // (inside a music program none is opened, but a song's own file takes along what the project has of them)
            done(S88_HOSTING && cmd == "host.statesOut" ? toVar(proc.carried.asked(argsOf(a)[0]["refs"])) : juce::var());
            return;
        }
        if (!s88::host::PluginHostManager::answers(cmd)) { done(juce::var()); return; }
        juce::Component::SafePointer<Editor> page(this);
        proc.hosting->pool.addJob([h = proc.hosting.get(), page, cmd, args = argsOf(a), done = std::move(done)] {
            bool handled = false;
            s88::Json r = h->plugins.callBridge(cmd, args, handled);
            if (!handled) r = h->manager.callBridge(cmd, args, handled);
            if (cmd == "host.scanPlugins" || cmd == "host.choosePlugin") h->plugins.lookAgain();
            const juce::var v = handled ? toVar(r) : juce::var();
            juce::MessageManager::callAsync([page, done, v] { if (page) done(v); });
        });
    }

    // A track as a take, or the mix and its stems as files in the Exports folder (src/host/OfflineRender.h), on a thread of its
    // own. The studio's lock is held only to lend what it has and to keep the take
    void render(const Args& a, Done done) {
        using namespace s88::host;
        Hosting* const h = proc.hosting.get();
        if (h == nullptr) { done(juce::var()); return; }
        const s88::Json args = argsOf(a);
        const int id = args[0]["id"].integer(0);
        const auto maker = std::make_shared<OfflineRender>(h->manager, h->states);
        auto loan = std::make_shared<RenderLoan>();
        {
            const std::lock_guard<std::mutex> lock(proc.studioLock);
            *loan = { proc.studio.bank(), proc.studio.media(), proc.studio.sung.cache, proc.studio.takeRoom() };
        }
        {
            const std::lock_guard<std::mutex> lock(h->renderLock);
            h->renders[id] = maker;
        }
        const std::string env = s88::exportDirFromEnv(), under = env.empty() ? userFolder("Exports").getFullPathName().toStdString() : env;
        juce::Component::SafePointer<Editor> page(this);
        h->renderPool.addJob([h, page, id, maker, loan, under, args, done = std::move(done)] {
            RenderJob job = renderJobFrom(args[0]);
            std::string no, where = job.files.empty() ? std::string() : placeFiles(job, under, args[0]["name"].str(""), no);
            double told = 0;
            RenderMade made;
            if (!no.empty()) made.error = no;
            else made = maker->run(job, *loan, [&](double x) {
                if (x - told < 0.01) return;
                told = x;
                juce::MessageManager::callAsync([page, id, x] {
                    s88::Json e = s88::Json::object();
                    e.set("id", id);
                    e.set("progress", x);
                    if (page) page->web.emitEventIfBrowserIsVisible("s88render", juce::var(juce::String(e.dump())));
                });
            });
            {
                const std::lock_guard<std::mutex> lock(h->renderLock);
                h->renders.erase(id);
            }
            if (!job.ownFolder && made.files.size() == 1) where = made.files[0].path; // (its name may have been taken meanwhile)
            s88::Json r = s88::Json::object();
            if (made.stopped) r.set("stopped", 1);
            if (!made.error.empty()) r.set("error", made.error);
            r.set("name", juce::File(juce::String(where)).getFileName().toStdString());
            r.set("where", where);
            r.set("size", double(made.bytes));
            r.set("took", made.took);
            s88::Json files = s88::Json::array();
            long over = 0;
            for (const auto& f : made.files) { files.push(f.name); over += f.over; }
            r.set("files", files);
            r.set("over", double(over));
            juce::MessageManager::callAsync([page, done, r, take = made.take, title = args[0]["title"].str(""), bpm = job.song["bpm"].num(0)]() mutable {
                if (!page) return;
                if (take) {
                    const std::lock_guard<std::mutex> lock(page->proc.studioLock);
                    const bool room = take->bytes() <= page->proc.studio.takeRoom();
                    const int media = room ? page->proc.studio.addTake(take, title, bpm) : -1;
                    if (media > 0) r.set("media", media);
                    else r.set("error", "There is no room for another take");
                }
                done(toVar(r));
            });
        });
    }

    void call(const Args& a, Done done) {
        pageReady = true; // (the page is up and talking: the status can go to it)
        const juce::String cmd = a.size() > 0 ? a[0].toString() : juce::String();
        auto S = [&](int k) { return a.size() > k ? a[k].toString() : juce::String(); };
        // the dialogs answer later, without the lock
        // A save dialog (attached to this window, so it is not lost behind the host's), answered when the person picks
        // or cancels: the path written, or "" (cancelled or not written). With S88_EXPORT_DIR set, no dialog: the file
        // goes there (how the write path is tested without a dialog no one can click). One dialog at a time: a second
        // export while one is open is answered "" at once, never left hanging.
        if (cmd == "exportFile") {
            const auto name = safeName(S(1));
            const std::string b64 = S(2).toStdString();
            const auto dir = s88::exportDirFromEnv();
            if (!dir.empty()) {
                const auto f = juce::File(juce::String(dir)).getChildFile(name);
                done(s88::writeBase64File(f.getFullPathName().toStdString(), b64) ? juce::var(f.getFullPathName()) : juce::var(""));
                return;
            }
            if (dialogOpen) { done(juce::var("")); return; }
            dialogOpen = true;
#if JUCE_IOS
            // iOS: the file is written to Documents/Exports first (the Files app shows it there even if the person
            // cancels), then the system's document picker offers to save a copy anywhere (iCloud Drive, a USB
            // stick, another app's folder)
            {
                const auto f = userFolder("Exports").getChildFile(name);
                if (!s88::writeBase64File(f.getFullPathName().toStdString(), b64)) { dialogOpen = false; done(juce::var("")); return; }
                chooser = std::make_unique<juce::FileChooser>("Export", f, "*." + f.getFileExtension().trimCharactersAtStart("."), true, false, this);
                chooser->launchAsync(juce::FileBrowserComponent::saveMode | juce::FileBrowserComponent::canSelectFiles, [this, f, done](const juce::FileChooser& fc) {
                    dialogOpen = false;
                    const auto u = fc.getURLResult();
                    done(u.isEmpty() ? juce::var("") : juce::var(u.getFileName().isNotEmpty() ? juce::URL::removeEscapeChars(u.getFileName()) : f.getFileName()));
                });
            }
#else
            chooser = std::make_unique<juce::FileChooser>("Export", userFolder("Exports").getChildFile(name), "*." + name.fromLastOccurrenceOf(".", false, false), true, false, this);
            chooser->launchAsync(juce::FileBrowserComponent::saveMode | juce::FileBrowserComponent::canSelectFiles | juce::FileBrowserComponent::warnAboutOverwriting,
                                 [this, b64, done](const juce::FileChooser& fc) {
                                     dialogOpen = false;
                                     auto f = fc.getResult();
                                     if (f != juce::File() && !f.hasFileExtension("png")) f = f.withFileExtension("png");
                                     done(f != juce::File() && s88::writeBase64File(f.getFullPathName().toStdString(), b64) ? juce::var(f.getFullPathName()) : juce::var(""));
                                 });
#endif
            return;
        }
        if (cmd == "importFile") {
            juce::StringArray pats;
            if (a.size() > 1 && a[1].isArray()) for (const auto& x : *a[1].getArray()) pats.add("*." + x.toString());
            if (dialogOpen) { done(juce::var()); return; }
            dialogOpen = true;
            chooser = std::make_unique<juce::FileChooser>("Import", userFolder(""), pats.isEmpty() ? "*" : pats.joinIntoString(";"), true, false, this);
            chooser->launchAsync(juce::FileBrowserComponent::openMode | juce::FileBrowserComponent::canSelectFiles, [this, done](const juce::FileChooser& fc) {
                dialogOpen = false;
                juce::MemoryBlock b;
#if JUCE_IOS
                // iOS: the document picker gives a URL outside the app's sandbox (iCloud Drive, another app's files),
                // readable only through it (JUCE keeps its security-scoped bookmark)
                const auto u = fc.getURLResult();
                std::unique_ptr<juce::InputStream> in;
                if (!u.isEmpty()) in = u.createInputStream(juce::URL::InputStreamOptions(juce::URL::ParameterHandling::inAddress));
                if (in == nullptr || in->readIntoMemoryBlock(b) <= 0) { done(juce::var()); return; }
                const auto fileName = juce::URL::removeEscapeChars(u.getFileName());
#else
                const auto f = fc.getResult();
                if (f == juce::File() || !f.loadFileAsData(b)) { done(juce::var()); return; }
                const auto fileName = f.getFileName();
#endif
                auto* o = new juce::DynamicObject();
                o->setProperty("name", fileName);
                o->setProperty("base64", juce::Base64::toBase64(b.getData(), b.getSize()));
                done(juce::var(o));
            });
            return;
        }
        if (cmd == "importFiles") { // several at once (an instrument: its WAVs, an SFZ with its samples): [{name, base64}]
            juce::StringArray pats;
            if (a.size() > 1 && a[1].isArray()) for (const auto& x : *a[1].getArray()) pats.add("*." + x.toString());
            if (dialogOpen) { done(juce::var()); return; }
            dialogOpen = true;
            chooser = std::make_unique<juce::FileChooser>("Import", userFolder(""), pats.isEmpty() ? "*" : pats.joinIntoString(";"), true, false, this);
            chooser->launchAsync(juce::FileBrowserComponent::openMode | juce::FileBrowserComponent::canSelectFiles | juce::FileBrowserComponent::canSelectMultipleItems,
                                 [this, done](const juce::FileChooser& fc) {
                dialogOpen = false;
                juce::Array<juce::var> out;
                for (const auto& u : fc.getURLResults()) {
                    juce::MemoryBlock b;
                    std::unique_ptr<juce::InputStream> in(u.isLocalFile() ? u.getLocalFile().createInputStream().release()
                                                                        : u.createInputStream(juce::URL::InputStreamOptions(juce::URL::ParameterHandling::inAddress)).release());
                    if (in == nullptr || in->readIntoMemoryBlock(b) <= 0) continue;
                    auto* o = new juce::DynamicObject();
                    o->setProperty("name", juce::URL::removeEscapeChars(u.getFileName()));
                    o->setProperty("base64", juce::Base64::toBase64(b.getData(), b.getSize()));
                    out.add(juce::var(o));
                }
                done(out.isEmpty() ? juce::var() : juce::var(out));
            });
            return;
        }
        // the keyboard and the clipboard (on the message thread, as the native functions are called; no lock)
        if (cmd == "clipboardSet") { juce::SystemClipboard::copyTextToClipboard(S(1)); done(juce::var(true)); return; }
        if (cmd == "clipboardGet") { done(juce::var(juce::SystemClipboard::getTextFromClipboard())); return; }
        if (cmd == "keyFocus") { if (a.size() > 1 && bool(a[1])) takeKeys(); done(juce::var(true)); return; }
        if (cmd == "sungFind" && a.size()>1) { findNotes(toJson(a[1]),std::move(done)); return; }
        if (cmd == "host.render") { render(a, std::move(done)); return; }
        if (cmd == "host.renderStop") { if (const int id = argsOf(a)[0]["id"].integer(0); id > 0 && proc.hosting) proc.hosting->stopRenders(id); done(juce::var(true)); return; }
        if (cmd == "host.stemLayout") {
            s88::Json lay = s88::Json::object();
            lay.set("tracks", s88::numTracks);
            lay.set("groups", s88::numGroups);
            lay.set("sends", s88::numFx);
            done(toVar(lay));
            return;
        }
        if (cmd.startsWith("host.")) { askHost(cmd.toStdString(), a, std::move(done)); return; }
        done(callNow(a));
    }

    // A text field opened on the screen: the editor takes the keyboard's focus. A host keeps keys for its own shortcuts
    // (the space bar starts its transport) unless the plugin's view is the first responder: the plugin's window made
    // key, then the editor and the web view given the focus afresh (JUCE then makes the WKWebView the first responder,
    // juce_WebBrowserComponent_mac.mm; on Windows WebView2 takes it)
    void takeKeys() {
        if (auto* peer = getPeer()) peer->grabFocus();
        setWantsKeyboardFocus(true);
        grabKeyboardFocus();
        web.setWantsKeyboardFocus(true);
        web.grabKeyboardFocus();
    }

    // Every call the screen makes, by name: see ui/bridge.js.
    juce::var callNow(const Args& a) {
        const std::lock_guard<std::mutex> lock(proc.studioLock);
        auto& st = proc.studio;
        const juce::String cmd = a.size() > 0 ? a[0].toString() : juce::String();
        auto S = [&](int k) { return a.size() > k ? a[k].toString() : juce::String(); };
        if (cmd == "songWritten") {
            if (a.size() > 1 && a[1].isString()) { proc.written = S(1).toStdString(); return true; }
            auto* const o = new juce::DynamicObject();
            const juce::var r(o);
            o->setProperty("n", proc.projects);
            if (a.size() > 1 && int(a[1].getProperty("since", -1)) != proc.projects) o->setProperty("song", juce::Base64::toBase64(proc.written.data(), proc.written.size()));
            return r;
        }
        if (cmd == "projectLacks") return toVar(proc.lacking.is);
        if (cmd == "importSample") return importAudio(S(1), S(2));
        if (cmd == "audioImport") return importTake(S(1), S(2));
        if (cmd == "listSongs") return fileList(userFolder("Songs"), "*.png", true);
        if (cmd == "createSong") return s88::createBase64File(userFolder("Songs").getChildFile(safeName(S(1)) + ".png").getFullPathName().toStdString(), S(2).toStdString());
        if (cmd == "saveSong") return saveSongFile(userFolder("Songs"), S(1), S(2));
        if (cmd == "loadSong") return loadSongFile(userFolder("Songs"), S(1));
        if (cmd == "deleteSong") return userFolder("Songs").getChildFile(safeName(S(1)) + ".png").deleteFile();
        if (cmd == "listPresets") return fileList(userFolder("Presets").getChildFile(safeName(S(1))), "*.json", true);
        if (cmd == "savePreset") {
            auto dir = userFolder("Presets").getChildFile(safeName(S(1)));
            dir.createDirectory();
            const auto json = a.size() > 3 && !a[3].isString() ? juce::JSON::toString(a[3]) : S(3);
            return dir.getChildFile(safeName(S(2)) + ".json").replaceWithText(json);
        }
        if (cmd == "deletePreset") return userFolder("Presets").getChildFile(safeName(S(1))).getChildFile(safeName(S(2)) + ".json").deleteFile();
        // the engine's: the same code as the browser's
        const s88::Json args = argsOf(a);
        bool handled = false;
        const std::string cmdName = cmd.toStdString();
        if (cmdName.rfind("io.", 0) == 0) {
            const s88::Json hr = proc.io.callBridge(cmdName, args, handled);
            if (handled) {
                if (cmdName == "io.configure" && hr["ok"].num(0)) {
                    const auto& io = proc.io.config();
                    st.engine().setLowLatencyMode(io.lowLatencyActive, io.lowLatencyLimitMs);
                }
                return hr.isString() ? juce::var(juce::String(hr.str())) : toVar(hr);
            }
        }
        const s88::Json r = st.call(cmdName, args, handled);
        if (!handled) return juce::var();
        proc.makeSung();
        if (cmd == "settings") {
            juce::var v = toVar(r);
            if (auto* o = v.getDynamicObject()) {
                o->setProperty("plugin", true);
                o->setProperty("wrapper", juce::String(juce::AudioProcessor::getWrapperTypeDescription(proc.wrapperType)));
                // (the Mac app alone opens other makers' plug-ins: M.host.here, ui/bridge.js)
                o->setProperty("hosts", proc.hosting != nullptr);
            }
            return v;
        }
        // JUCE escapes every quote in nested JSON by repeatedly copying the entire message.
        // A single UTF-8 base64 payload keeps the transfer linear, including large SPL sources.
        if (cmd == "getSong" && r.isString()) {
            const auto& json = r.str();
            return juce::Base64::toBase64(json.data(), json.size());
        }
        if (r.isString()) return juce::String(r.str());
        return toVar(r);
    }

#if JUCE_IOS
    // the phone was turned, folded or opened: the page's sides, and the room its top bar leaves for a camera
    void keepClear() {
        auto* peer = getPeer();
        if (peer == nullptr) return;
        const bool app = proc.wrapperType == juce::AudioProcessor::wrapperType_Standalone;
        const auto now = s88IosEdges(peer->getNativeHandle(), app);
        if (!now.sameAs(edges)) {
            edges = now;
            edgesSent = false;
            resized();
        }
        // A page that was loaded again has forgotten: it is told again every two seconds or so.
        if (!pageReady || (edgesSent && edgeTick % 64 != 0)) return;
        edgesSent = true;
        const auto set = [](const char* name, float px) {
            return "document.documentElement.style.setProperty('" + juce::String(name) + "','" + juce::String(px, 1) + "px');";
        };
        web.evaluateJavascript(set("--cam-l", edges.camLeft) + set("--cam-r", edges.camRight));
    }
#endif

    int lacksTold = 0; // (Processor::Lacking)
    void timerCallback() override {
#if JUCE_IOS
        if (!webViewTuned)
            if (auto* peer = getPeer()) webViewTuned = s88TuneIosWebView(peer->getNativeHandle());
        if (++edgeTick % 8 == 0) keepClear(); // (four times a second is soon enough for a turned phone)
#endif
        // nothing to send before the page has loaded (WebKit would be asked to run it on an empty page)
        if (!pageReady) return;
        std::string s;
        bool hasTaps = false;
        int lacks = 0;
        {
            const std::lock_guard<std::mutex> lock(proc.studioLock);
            s = proc.studio.statusJson(true);
            lacks = proc.lacking.is.isNull() ? 0 : proc.lacking.n;
            if (proc.studio.engine().taps().activeCount() > 0) {
                proc.studio.engine().taps().packAll(tapPackBuf);
                hasTaps = !tapPackBuf.empty();
            }
        }
        // (what is said once is said only where it is heard: a page that comes later asks for host.slots)
        if (web.isShowing() && proc.hosting && proc.hosting->plugins.asked()) if (const s88::Json news = proc.hosting->plugins.news(); !news.isNull())
            web.emitEventIfBrowserIsVisible("s88host", juce::var(juce::String(news.dump())));
        if (web.isShowing() && lacks != lacksTold) {
            lacksTold = lacks;
            if (lacks != 0) web.emitEventIfBrowserIsVisible("s88project", juce::var(lacks));
        }
        web.emitEventIfBrowserIsVisible("s88status", juce::var(juce::String(s)));
        if (hasTaps) {
            web.emitEventIfBrowserIsVisible("s88tap", juce::var(juce::Base64::toBase64(tapPackBuf.data(), tapPackBuf.size())));
        }
    }

    Processor& proc;
    std::vector<uint8_t> tapPackBuf;
    juce::ComponentBoundsConstrainer constrainer;
    juce::WebBrowserComponent web;
    std::unique_ptr<juce::FileChooser> chooser;
    bool dialogOpen = false;
    bool pageReady = false;
#if JUCE_IOS
    bool webViewTuned = false;
    S88IosEdges edges;
    bool edgesSent = false;
    unsigned edgeTick = 0;
#endif
};

juce::AudioProcessorEditor* Processor::createEditor() { return new Editor(*this); }

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new Processor(); }
