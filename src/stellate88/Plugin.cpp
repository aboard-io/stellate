// STELLATE 88: the workstation as an instrument plugin. The sound is the JUCE-free engine in this
// folder; the screen is the HTML in ui/, shown in a WebBrowserComponent and talking to the engine through
// ui/bridge.js (the protocol is at the top of that file). Engine commands go to Studio::call (Commands.cpp), the
// same code the browser's WebAssembly build runs; this file adds what is the plugin's: the host (parameters,
// MIDI, the playhead, outputs), the window, files and dialogs, and decoding audio files.
#include "Files.h"
#include "Studio.h"
#include "OfflineRender.h"
#include "SampleImport.h"
#include "MidiQueue.h"
#include "PluginMidiOutput.h"
#include "SingerNet.h"
#include "Pdc.h"
#include "../host/PluginHostManager.h"
#include "libMTSClient.h" // MTS-ESP (third_party/mts-esp, 0BSD): the DAW's tuning, 2b.4
#include <juce_audio_formats/juce_audio_formats.h>
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_gui_extra/juce_gui_extra.h>
#include <cstring>
#include <map>
#include <mutex>
#include <set>
#include <thread>

int (*s88DeviceLatency)() = nullptr;
void (*s88AppOpened)() = nullptr; // set by AppInput.cpp, which only the app has
void (*s88RegisterWakeCallback)(void (*)(void*), void*) = nullptr; // set by MacWake.mm
void (*s88UnregisterWakeCallback)(void*) = nullptr;
#if JUCE_IOS
#include "IosWebView.h"
#endif

namespace {
constexpr int screenW = 1024, screenH = 640; // logical pixels; the page draws crisp at any size

juce::File bundleResources() {
    auto exe = juce::File::getSpecialLocation(juce::File::currentExecutableFile); // the plugin's own binary
    for (int up = 0; up < 4; ++up) {
        exe = exe.getParentDirectory();
        if (exe.getFileName() == "Contents") return exe.getChildFile("Resources");
    }
    return juce::File::getSpecialLocation(juce::File::currentExecutableFile).getParentDirectory();
}

// Where the pages are (a folder "ui", cmake/app-pages.cmake): in the bundle's Resources; on iOS (flat bundles,
// cmake/ios.cmake) in the app's own folder, and for the AUv3 extension (STELLATE 88.app/PlugIns/X.appex) in the app
// around it, which holds the one copy
juce::Array<juce::File> pageFolders() {
    juce::Array<juce::File> dirs { bundleResources() };
#if JUCE_IOS
    const auto bundle = juce::File::getSpecialLocation(juce::File::currentExecutableFile).getParentDirectory();
    dirs.addIfNotAlreadyThere(bundle);
    if (bundle.hasFileExtension("appex")) dirs.add(bundle.getParentDirectory().getParentDirectory());
#endif
    return dirs;
}

// A file of the pages by its path in ui/ ("os/hires/pages/v-mangle.js", "samples.wav")
bool readResource(const juce::String& file, juce::MemoryBlock& out) {
    if (file.isEmpty() || file.contains("..") || juce::File::isAbsolutePath(file)) return false; // (the pages, and nothing else on the disk)
    for (const auto& dir : pageFolders()) {
        const auto f = dir.getChildFile("ui").getChildFile(file);
        if (f.existsAsFile() && f.loadFileAsData(out)) return true;
    }
    return false;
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
juce::File userFolder(const juce::String& sub) {
#if JUCE_IOS
    auto f = juce::File::getSpecialLocation(juce::File::userDocumentsDirectory).getChildFile(sub);
#else
    auto f = juce::File::getSpecialLocation(juce::File::userMusicDirectory).getChildFile("STELLATE 88").getChildFile(sub);
#endif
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

std::string sha256Hex(const uint8_t* data, size_t len) {
    static constexpr uint32_t K[64] = {
        0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
        0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
        0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
        0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
        0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
        0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
        0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
        0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
    };
    auto rotr = [](uint32_t x, uint32_t n) { return (x >> n) | (x << (32 - n)); };
    uint32_t h[8] = {
        0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
        0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
    };
    auto block = [&](const uint8_t blk[64]) {
        uint32_t w[64] {};
        for (int i = 0; i < 16; ++i) {
            const size_t p = size_t(i * 4);
            w[i] = (uint32_t(blk[p]) << 24) | (uint32_t(blk[p + 1]) << 16) | (uint32_t(blk[p + 2]) << 8) | uint32_t(blk[p + 3]);
        }
        for (int i = 16; i < 64; ++i) {
            const uint32_t s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
            const uint32_t s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16] + s0 + w[i - 7] + s1;
        }
        uint32_t a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
        for (int i = 0; i < 64; ++i) {
            const uint32_t S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            const uint32_t ch = (e & f) ^ ((~e) & g);
            const uint32_t t1 = hh + S1 + ch + K[i] + w[i];
            const uint32_t S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            const uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
            const uint32_t t2 = S0 + maj;
            hh = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;
        }
        h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    };
    size_t off = 0;
    for (; off + 64 <= len; off += 64) block(data + off);
    uint8_t tail[128] {};
    const size_t rem = len - off;
    if (rem > 0) std::memcpy(tail, data + off, rem);
    tail[rem] = 0x80u;
    const size_t totalTail = rem < 56 ? 64 : 128;
    const uint64_t bitLen = uint64_t(len) * 8ull;
    for (int i = 0; i < 8; ++i) tail[totalTail - 8 + size_t(i)] = uint8_t((bitLen >> ((7 - i) * 8)) & 0xffu);
    block(tail);
    if (totalTail == 128) block(tail + 64);
    static constexpr char HEX[] = "0123456789abcdef";
    std::string out(64, '0');
    for (int i = 0; i < 8; ++i) {
        for (int j = 0; j < 8; ++j) out[size_t(i * 8 + j)] = HEX[(h[i] >> ((7 - j) * 4)) & 0xfu];
    }
    return out;
}

bool validStateRef(const std::string& ref, std::string& hexOut) {
    if (ref.rfind("sha256:", 0) != 0 || ref.size() != 7 + 64) return false;
    for (size_t i = 7; i < ref.size(); ++i) {
        const char ch = ref[i];
        const bool ok = (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f');
        if (!ok) return false;
    }
    hexOut = ref.substr(7);
    return true;
}

std::string saveStateBlob(const std::vector<uint8_t>& blob) {
    if (blob.empty() || blob.size() > s88::host::kSandboxMaxStateBytes) return {};
    const std::string hex = sha256Hex(blob.data(), blob.size());
    const auto f = userFolder("States").getChildFile(juce::String(hex) + ".bin");
    if (!f.existsAsFile() && !f.replaceWithData(blob.data(), blob.size())) return {};
    return "sha256:" + hex;
}

bool loadStateBlob(const std::string& ref, std::vector<uint8_t>& out) {
    std::string hex;
    if (!validStateRef(ref, hex)) return false;
    const auto f = userFolder("States").getChildFile(juce::String(hex) + ".bin");
    if (!f.existsAsFile()) return false;
    juce::MemoryBlock mb;
    if (!f.loadFileAsData(mb) || mb.getSize() == 0) return false;
    const auto* p = static_cast<const uint8_t*>(mb.getData());
    if (sha256Hex(p, mb.getSize()) != hex) return false;
    out.assign(p, p + mb.getSize());
    return true;
}

#ifndef S88_HOSTING_DEFAULT
#define S88_HOSTING_DEFAULT 0
#endif

bool hostingOptIn() {
    if (const char* v = std::getenv("S88_HOSTING")) return std::strcmp(v, "1") == 0;
    return S88_HOSTING_DEFAULT != 0;
}

std::string findWorkerExecutable() {
    auto exe = juce::File::getSpecialLocation(juce::File::currentExecutableFile);
    auto dir = exe.getParentDirectory();
    const juce::File candidates[] = {
        dir.getParentDirectory().getChildFile("Helpers/s88-plugin-host.app/Contents/MacOS/s88-plugin-host"),
        dir.getParentDirectory().getChildFile("Helpers/s88-plugin-worker"),
        dir.getChildFile("s88-plugin-worker"),
    };
    for (const auto& c : candidates) {
        if (c.existsAsFile()) return c.getFullPathName().toStdString();
    }
    return {};
}

bool writeWavFile(const juce::File& file, const float* L, const float* R, int frames, double sr, int bits) {
    if (frames <= 0) return false;
    file.deleteFile();
    std::unique_ptr<juce::FileOutputStream> stream(file.createOutputStream());
    if (!stream || !stream->openedOk()) return false;
    juce::WavAudioFormat wav;
    std::unique_ptr<juce::AudioFormatWriter> writer(wav.createWriterFor(
        stream.get(), sr, 2, bits == 32 ? 32 : (bits == 16 ? 16 : 24), {}, 0));
    if (!writer) return false;
    stream.release();
    juce::AudioBuffer<float> buf(2, frames);
    std::memcpy(buf.getWritePointer(0), L, size_t(frames) * sizeof(float));
    std::memcpy(buf.getWritePointer(1), R, size_t(frames) * sizeof(float));
    return writer->writeFromAudioSampleBuffer(buf, 0, frames);
}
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
        }
        loadLibrary();
        if (hostingEnabled()) {
            if (const std::string wp = findWorkerExecutable(); !wp.empty()) hostManager.setWorkerPath(wp);
            studio.resolvePlugin = [this](const std::string& id, s88::PluginSlotSpec spec) {
                if (freshSongOpen) hostManager.removeSlot(id);
                if (!spec.stateRef.empty()) {
                    loadStateBlob(spec.stateRef, spec.stateBlob);
                    if (hostManager.isStateUntrusted(spec.stateRef)) spec.untrustedState = true;
                }
                auto slot = hostManager.resolve(id, spec, studio.engine().sampleRate(), std::clamp(getBlockSize(), 64, 4096));
                songSlots[id] = slot;
                return slot;
            };
        }
        studio.setSong(resourceString("songs/river.json"), true);
        lastParam.fill(std::numeric_limits<float>::quiet_NaN());
#if S88_HAS_JUCE && defined(__APPLE__)
        studio.engine().setAudioWorkgroupSync(&Processor::syncWorkerWorkgroup, this);
#endif
        studio.sung.defer = true;
        if (wrapperType == wrapperType_Standalone && s88RegisterWakeCallback != nullptr) {
            s88RegisterWakeCallback([](void* ctx) {
                static_cast<Processor*>(ctx)->hostManager.notifySystemWake(2000.0);
            }, this);
        }
        startTimerHz(30);
    }
    ~Processor() override {
        if (s88UnregisterWakeCallback != nullptr) s88UnregisterWakeCallback(this);
        stopTimer();
        sungPool.removeAllJobs(true, -1);
        preparing.store(true);
        while (rendering.load()) std::this_thread::yield();
#if S88_HAS_JUCE && defined(__APPLE__)
        studio.engine().setParallelTracks(false);
        studio.engine().setAudioWorkgroupSync(nullptr, nullptr);
        studio.engine().setAudioWorkgroup(nullptr);
#endif
        if (mts != nullptr) MTS_DeregisterClient(mts);
    }

    // The one place the sample library and the wavetable ROM are loaded: samples.json + samples.wav, tables.json +
    // tables.wav, among the pages
    void loadLibrary() {
        juce::MemoryBlock wav, tables;
        readResource("samples.wav", wav);
        studio.loadLibrary(resourceString("samples.json"), static_cast<const uint8_t*>(wav.getData()), wav.getSize());
        readResource("tables.wav", tables);
        studio.loadTables(resourceString("tables.json"), static_cast<const uint8_t*>(tables.getData()), tables.getSize());
        // Read on first use, including MORPH. Keep decoded cards only.
        studio.readAsset = [](const std::string& path, std::vector<uint8_t>& out) {
            juce::MemoryBlock b;
            if (!readResource(juce::String(path), b) || !b.getSize()) return false;
            const auto* data = static_cast<const uint8_t*>(b.getData());
            out.assign(data, data + b.getSize());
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
        const int frames = std::max(64, block);
        juce::AudioBuffer<float> nextScratch(4, frames);
        // Studio::prepare rebuilds the engine's own working storage. Let
        // the final render finish before touching it. Only control waits.
        preparing.store(true);
        const juce::ScopeGuard resume { [this] { preparing.store(false); } };
        while (rendering.load()) std::this_thread::yield();
        for (const auto& kv : hostManager.allSlots()) {
            kv.second->frozen.outputRate = sampleRate;
            if (kv.second->live) kv.second->live->prepare(sampleRate, frames);
        }
        studio.prepare(sampleRate, frames);
        scratch = std::move(nextScratch);
        midiOutput.prepare(wrapperType == wrapperType_Standalone);
        if (leadLines.empty()) for (int i = 0; i <= s88::numTracks; ++i) leadLines.push_back(std::make_unique<s88::PdcLine>(2)); // (60.3: a negative port offset's lead)
        for (auto& l : leadLines) l->reset();
        setLatencySamples(studio.engine().latencySamples() + midiLead()); // ---- MXA-88: the true-peak limiter's lookahead, the PDC's delay (section 69), a negative MIDI offset's lead (60.3)
        lastParam.fill(std::numeric_limits<float>::quiet_NaN());
    }
    void releaseResources() override {
        const std::lock_guard<std::mutex> lock(studioLock);
        preparing.store(true);
        const juce::ScopeGuard resume { [this] { preparing.store(false); } };
        while (rendering.load()) std::this_thread::yield();
        midiOutput.release();
#if S88_HAS_JUCE && defined(__APPLE__)
        studio.engine().setParallelTracks(false);
        inbox.clear();
#endif
    }

#if S88_HAS_JUCE && defined(__APPLE__)
    void audioWorkgroupContextChanged(const juce::AudioWorkgroup& workgroup) override {
        if (inbox.post(workgroup)) studio.engine().notifyAudioWorkgroupChanged();
    }

    static bool syncWorkerWorkgroup(void* ctx, int workerIndex, bool leaving) {
        auto* self = static_cast<Processor*>(ctx);
        if (self == nullptr || workerIndex < 0 || workerIndex > s88::kMaxDagWorkers) return false;
        const auto worker = size_t(workerIndex);
        auto& token = self->workgroupTokens[worker];
        token = {};
        self->inbox.leave(worker);
        if (leaving) return false;
        const auto* wg = self->inbox.pin(worker);
        if (wg && *wg) wg->join(token);
        if (!token) self->inbox.leave(worker);
        return bool(token);
    }
#endif

    void processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) override {
        juce::ScopedNoDenormals noDenormals;
        const int n = buffer.getNumSamples(), channels = buffer.getNumChannels();
        if (n <= 0) { midi.clear(); return; }
        // Sequential consistency ensures either prepare sees this block
        // or this block sees prepare. Never wait on the audio thread.
        rendering.store(true);
        const juce::ScopeGuard done { [this] { rendering.store(false); } };
        if (preparing.load()) { buffer.clear(); midi.clear(); return; }
        auto& e = studio.engine();
        for (int i = 0; i < s88::numParams; ++i) { // host automation into the song
            const float v = params[size_t(i)]->get();
            if (!(std::abs(v - lastParam[size_t(i)]) < 1e-6f)) { lastParam[size_t(i)] = v; e.setParam(i, v); } // NaN at first: always set
        }
        // the host's tempo and position: synced mangles, effects and ramps follow it, loops and jumps included
        bool hostPlaying = false;
        double tempo = 0, position = 0;
        if (auto* ph = getPlayHead())
            if (auto pos = ph->getPosition()) {
                const auto ppq = pos->getPpqPosition();
                const auto bpm = pos->getBpm();
                if (bpm && *bpm > 0) { hostPlaying = pos->getIsPlaying(); tempo = s88::bpmIn(*bpm); position = ppq ? *ppq * 4 : 0; }
            }
        if (tempo <= 0) e.clearHostClock();
        // MTS-ESP (2b.4): a master's tuning, or one sent as MIDI Tuning Standard SysEx, where the song has none
        const bool songTuned = e.current() != nullptr && e.current()->song.retuned;
        for (const auto meta : midi) if (mts && meta.numBytes > 4 && meta.data[0] == 0xF0) MTS_ParseMIDIDataU(mts, meta.data, meta.numBytes);
        const bool dawTuned = mts != nullptr && (MTS_HasMaster(mts) || MTS_HasReceivedMTSSysEx(mts));
        if (dawTuned) {
            double hz[128];
            for (int k = 0; k < 128; ++k) hz[k] = MTS_NoteToFrequency(mts, char(k), -1);
            e.setHostTuning(hz, MTS_GetScaleName(mts));
        } else e.setHostTuning(nullptr);

        int nm = 0;
        for (const auto meta : midi) {
            if (meta.numBytes < 2) continue;
            const uint8_t s = meta.data[0];
            if (s < 0x80 || s >= 0xF0) continue;
            if (dawTuned && !songTuned && (s & 0xF0) == 0x90 && meta.numBytes > 2 && meta.data[2] > 0 && MTS_ShouldFilterNote(mts, char(meta.data[1]), -1)) continue; // (a key the DAW's map leaves out)
            // (full: a release takes the place of a press, never the other way round)
            s88::queueExternal(midiEvents, nm, s88::MidiEvent{ std::clamp(meta.samplePosition, 0, n - 1), s, meta.data[1], meta.numBytes > 2 ? meta.data[2] : uint8_t(0) });
        }

        bool tracks[s88::numTracks] {};
        for (int t = 0; t < s88::numTracks && t + 1 < getBusCount(false); ++t)
            tracks[t] = getBus(false, t + 1)->isEnabled();
        int offMs[4], portDelay[4];
        for (int p = 0; p < 4; ++p) offMs[p] = e.outOffsetMs[p].load(std::memory_order_relaxed);
        const double rate = getSampleRate() > 0 ? getSampleRate() : 48000;
        const int lead = std::min(s88::PDC_CAP - 1, s88::Engine::midiPortDelays(offMs, rate, portDelay));

        const bool offline = isNonRealtime();
        midiOutput.begin(midi, offline, n, portDelay);
        e.setMidiSink(&midiOutput.queue);
        e.live(!offline);
        s88::renderPluginBlocks(buffer.getArrayOfWritePointers(), channels, getTotalNumInputChannels(), tracks, n,
                                scratch.getArrayOfWritePointers(), scratch.getNumSamples(), midiEvents, nm,
                                [&](const s88::PluginBlock& block) {
            midiOutput.queue.base = block.base;
            e.setInput(block.inL, block.inR);
            if (tempo > 0) e.setHostClock(hostPlaying, tempo, block.position16(hostPlaying, position, tempo, rate));
            e.process(block.left, block.right, block.hasTracks ? block.tracks : nullptr, block.size, block.events, block.count);
            if (!leadLines.empty()) {
                leadLines[0]->run(block.left, block.right, block.size, lead);
                for (int t = 0; t < s88::numTracks; ++t) if (block.tracks[t * 2])
                    leadLines[size_t(t + 1)]->run(block.tracks[t * 2], block.tracks[t * 2 + 1], block.size, lead);
            }
        });
        e.setMidiSink(nullptr);
        midiOutput.finish();
    }

    // ------------------------------------------------------------------ state
    void getStateInformation(juce::MemoryBlock& dest) override {
        const std::lock_guard<std::mutex> lock(studioLock);
        studio.syncTable(true);
        studio.syncLoops(true); // (61.5: the loops as takes, saved with the song's)
        const auto capturedAll = captureStates();
        const auto captured = capturedAll["refs"].isObject() ? capturedAll["refs"] : s88::Json::object();
        std::set<std::string> refs;
        auto song = studio.savedSong();
        stampStates(song, captured, refs); // (without a rack that is only looked at, or a pattern that is only tried)
        juce::ValueTree state("stellate88");
        state.setProperty("song", juce::String(song.dump()), nullptr);
        if (!studio.pageText().empty()) { // (all of it, as the page has it: Studio::pageSong)
            const auto stamped = [&](const std::string& text) {
                if (!captured.size()) return text;
                auto page = s88::Json::parse(text);
                if (!page["tracks"].isArray()) return text;
                stampStates(page, captured, refs);
                return page.dump();
            };
            state.setProperty("page", juce::String(stamped(studio.pageText())), nullptr);
            if (const auto sent = studio.pageSent(); !sent.empty()) state.setProperty("pageSent", juce::String(stamped(sent)), nullptr);
        }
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
                v.setProperty("group", juce::String(s.group), nullptr);
                v.setProperty("cat", juce::String(s.cat), nullptr);
                v.setProperty("lo", s.lo, nullptr);
                v.setProperty("hi", s.hi, nullptr);
                v.setProperty("vel", s.vel, nullptr);
                v.setProperty("rr", s.rr, nullptr);
                v.setProperty("tune", s.tune, nullptr);
                v.setProperty("loopEnd", s.loopEnd, nullptr);
                v.setProperty("root", s.root, nullptr);
                v.setProperty("loop", s.loop, nullptr);
                v.setProperty("rate", s.rate, nullptr);
                juce::MemoryBlock pcm(s.length() * 2);
                auto* d = static_cast<int16_t*>(pcm.getData());
                for (size_t k = 0; k < s.length(); ++k) d[k] = int16_t(juce::roundToInt(juce::jlimit(-1.f, 1.f, (*s.data)[k]) * 32767));
                v.setProperty("pcm", pcm, nullptr);
                if (s.right) {
                    juce::MemoryBlock right(s.length()*2);
                    auto* out = static_cast<int16_t*>(right.getData());
                    for (size_t k = 0; k < s.length(); ++k) out[k] = int16_t(juce::roundToInt((*s.right)[k] * 32767));
                    v.setProperty("right", right, nullptr);
                }
            }
            samples.appendChild(v, nullptr);
        }
        state.appendChild(samples, nullptr);
        // ---- the takes and cubes the song plays (section 44), with their ids
        juce::ValueTree media("media");
        std::set<int> used = s88::mediaOfSong(song);
        for (int id : studio.pageMedia()) used.insert(id);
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
        // Out-of-line hosted plug-in state blobs referenced by sha256:<hex>.
        juce::ValueTree extStates("extStates");
        for (const auto& ref : refs) {
            std::vector<uint8_t> blob;
            if (!loadStateBlob(ref, blob) || blob.empty()) continue;
            juce::ValueTree ev("blob");
            ev.setProperty("ref", juce::String(ref), nullptr);
            ev.setProperty("data", juce::MemoryBlock(blob.data(), blob.size()), nullptr);
            extStates.appendChild(ev, nullptr);
        }
        state.appendChild(extStates, nullptr);
        juce::MemoryOutputStream stream(dest, false);
        state.writeToStream(stream);
    }

    void setStateInformation(const void* data, int size) override {
        const auto state = juce::ValueTree::readFromData(data, size_t(size));
        if (!state.hasType("stellate88")) return;
        const std::lock_guard<std::mutex> lock(studioLock);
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
            s.group = v.getProperty("group", juce::String("U") + juce::String(int(bank.samples.size()))).toString().toStdString();
            s.cat = v.getProperty("cat", "USER").toString().toStdString();
            s.lo = v.getProperty("lo", 0);
            s.hi = v.getProperty("hi", 127);
            s.vel = v.getProperty("vel", 1);
            s.rr = v.getProperty("rr", 1);
            s.tune = v.getProperty("tune", 0.f);
            s.loopEnd = v.getProperty("loopEnd", -1);
            s.user = true;
            s.root = v.getProperty("root", 60);
            s.loop = v.getProperty("loop", -1);
            s.rate = v.getProperty("rate", 32000);
            std::vector<int16_t> d(pcm != nullptr ? pcm->getSize() / 2 : 0);
            if (pcm != nullptr) std::memcpy(d.data(), pcm->getData(), d.size() * 2);
            s.data = std::make_shared<s88::Frames>(std::move(d), s88::FrameRef::MADE16);
            if (auto* right = v.getProperty("right").getBinaryData(); right && right->getSize() == s.length()*2) {
                std::vector<int16_t> other(s.length());
                std::memcpy(other.data(), right->getData(), right->getSize());
                s.right = std::make_shared<s88::Frames>(std::move(other), s88::FrameRef::MADE16);
            }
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
        for (const auto& v : state.getChildWithName("extStates")) {
            const auto ref = v.getProperty("ref").toString().toStdString();
            const auto property = v.getProperty("data");
            const auto* bd = property.getBinaryData();
            std::string hex;
            if (!bd || bd->getSize() == 0 || !validStateRef(ref, hex)) continue;
            const auto f = userFolder("States").getChildFile(juce::String(hex) + ".bin");
            if (sha256Hex(static_cast<const uint8_t*>(bd->getData()), bd->getSize()) == hex && !f.existsAsFile())
                f.replaceWithData(bd->getData(), bd->getSize());
        }
        // Reopening the same reference must discard unsaved native editor edits too.
        for (const auto& kv : hostManager.allSlots()) hostManager.removeSlot(kv.first);
        if (studio.restoreSong(state.getProperty("song").toString().toStdString()))
            studio.restorePage(state.getProperty("page").toString().toStdString(), state.getProperty("pageSent").toString().toStdString());
        studio.samplesChanged();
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

    // The document and host map belong to the control thread (studioLock).
    // Save from the live instance once, then stamp the same refs on both song representations.
    // Never drop state silently: if a live slot cannot yield its state or saveStateBlob fails,
    // report an error entry in both branches and preserve the last known state blob/ref.
    s88::Json captureStates() {
        return hostManager.captureSlotStates(saveStateBlob);
    }

    void stampStates(s88::Json& song, const s88::Json& refs, std::set<std::string>& used) {
        auto* tracks = song.find("tracks");
        if (!tracks || !tracks->isArray()) return;
        int t = 0;
        for (auto& tr : tracks->items()) {
            const auto key = s88::host::trackKey(t++);
            auto stamp = [&](s88::Json& desc, const std::string& fallbackId) {
                const auto uid = desc["uid"].str();
                const std::string id = uid.empty() ? fallbackId : uid;
                const auto slot = hostManager.slot(id);
                if (slot && slot->spec.pluginId == desc["pluginId"].str() && refs[id].isString())
                    desc.set("stateRef", refs[id]);
                if (!desc["stateRef"].str().empty()) used.insert(desc["stateRef"].str());
            };
            if (auto* list = tr.find("extPlugins")) {
                s88::Json* chosen = nullptr;
                for (auto& desc : list->items()) {
                    if (!desc.isObject()) continue;
                    if (desc["isInstrument"].integer(0) != 0 || desc["slot"].integer(-1) == 0) { chosen = &desc; break; }
                    if (!chosen) chosen = &desc;
                }
                for (auto& desc : list->items()) {
                    if (&desc == chosen) stamp(desc, key + ".inst");
                    else if (desc["stateRef"].isString() && !desc["stateRef"].str().empty()) used.insert(desc["stateRef"].str());
                }
            }
            if (auto* row = tr.find("inserts")) {
                int k = 0;
                for (auto& item : row->items()) {
                    if (auto* desc = item.find("ext")) stamp(*desc, s88::host::insertKey(key, k));
                    ++k;
                }
            }
        }
    }

    struct BounceSnapshot {
        s88::Bank bank;
        s88::MediaStore media;
        decltype(s88::Studio::readAsset) readAsset;
        s88::Json song;
        double liveRate = 48000.0;
        std::string workerPath;
        std::shared_ptr<s88::host::PluginHostManager> registrySource;
        std::map<std::string, std::pair<std::string, std::vector<uint8_t>>> liveStates;
        std::map<std::string, std::string> liveStateRefs;
    };

    // Snapshot under studioLock so export and freeze render off the message thread.
    BounceSnapshot captureBounceSnapshot() {
        BounceSnapshot snap;
        snap.bank = studio.bank();
        snap.media = studio.media();
        snap.readAsset = studio.readAsset;
        snap.song = studio.savedSong();
        snap.liveRate = studio.engine().sampleRate();
        snap.workerPath = hostManager.workerPath();
        snap.registrySource = std::make_shared<s88::host::PluginHostManager>();
        snap.registrySource->copyRegistryFrom(hostManager);
        for (const auto& kv : hostManager.allSlots()) {
            auto& slot = *kv.second;
            if (!slot.live) continue;
            std::vector<uint8_t> blob;
            if (slot.live->getState(blob) && !blob.empty()) {
                const auto ref = saveStateBlob(blob);
                if (!ref.empty()) snap.liveStateRefs[kv.first] = ref;
                snap.liveStates[kv.first] = { slot.spec.pluginId, std::move(blob) };
            }
        }
        return snap;
    }

    static bool checkBounceWorkers(const s88::host::PluginHostManager& workers,
                                   std::string& failedSlot, std::string& failedPlugin, std::string& failedError) {
        for (const auto& kv : workers.allSlots()) {
            const auto& slot = *kv.second;
            if (slot.spec.bypass || slot.usingFreeze()) continue;
            if (slot.crashed.load(std::memory_order_acquire) || !slot.live ||
                slot.live->health() != s88::PluginState::Live) {
                failedSlot = kv.first;
                failedPlugin = slot.spec.name.empty() ? slot.spec.pluginId : slot.spec.name;
                if (slot.live && !slot.live->spec().lastError.empty()) failedError = slot.live->spec().lastError;
                else if (!slot.spec.lastError.empty()) failedError = slot.spec.lastError;
                else failedError = "Plug-in crashed or stopped responding";
                return false;
            }
        }
        return true;
    }

    // The cloned studio gets its own offline workers even at the device's sample rate.
    static bool openBounceFromSnapshot(const BounceSnapshot& snap, s88::OfflineRender& bounce,
                                       s88::host::PluginHostManager& workers, double rate,
                                       const std::string& forceLiveSlotId,
                                       std::string& failedSlot, std::string& failedPlugin, std::string& failedError) {
        workers.setWorkerPath(snap.workerPath);
        if (snap.registrySource) workers.copyRegistryFrom(*snap.registrySource);
        const bool opened = bounce.openSnapshot(snap.bank, snap.media, snap.readAsset, snap.song, rate,
            [&](const std::string& id, s88::PluginSlotSpec spec) {
                if (!forceLiveSlotId.empty() && id == forceLiveSlotId) spec.preferFreeze = false;
                if (const auto it = snap.liveStates.find(id);
                    it != snap.liveStates.end() && it->second.first == spec.pluginId) {
                    spec.stateBlob = it->second.second;
                }
                if (spec.stateBlob.empty() && !spec.stateRef.empty()) loadStateBlob(spec.stateRef, spec.stateBlob);
                auto slot = workers.resolve(id, spec, rate, 256);
                if (!slot->spec.bypass && !slot->usingFreeze()) {
                    if (slot->live && slot->live->health() == s88::PluginState::Live) {
                        slot->live->setNonRealtime(true);
                    }
                    if (!slot->live || slot->live->health() != s88::PluginState::Live ||
                        slot->crashed.load(std::memory_order_acquire)) {
                        if (failedSlot.empty()) {
                            failedSlot = id;
                            failedPlugin = spec.name.empty() ? spec.pluginId : spec.name;
                            failedError = !slot->spec.lastError.empty() ? slot->spec.lastError
                                : (slot->live && !slot->live->spec().lastError.empty() ? slot->live->spec().lastError
                                : "Plug-in failed to load for offline render");
                        }
                    }
                }
                return slot;
            });
        if (!opened) return false;
        if (!failedSlot.empty()) return false;
        return checkBounceWorkers(workers, failedSlot, failedPlugin, failedError);
    }

    struct FreezeWorkResult {
        bool ok = false;
        bool cancelled = false;
        int track = 0;
        int slot = 0;
        int frames = 0;
        double sampleRate = 48000.0;
        std::string error;
        std::string failedPlugin;
        std::string failedSlot;
        std::string stateRef;
        std::vector<float> interleaved;
    };

    static FreezeWorkResult runFreezeWork(const BounceSnapshot& snap, const s88::Json& req,
                                          const std::shared_ptr<std::atomic<bool>>& cancel,
                                          const std::function<void(double)>& onProgress) {
        FreezeWorkResult res;
        res.track = req["track"].integer(0);
        res.slot = req["slot"].integer(0);
        const bool isInstrument = req["isInstrument"].integer(0) != 0;
        const double tailSec = std::clamp(req["tail"].num(2.0), 0.0, 30.0);
        const double sr = snap.liveRate > 0.0 ? snap.liveRate : 48000.0;
        res.sampleRate = sr;

        const auto key = s88::host::trackKey(res.track);
        std::string instKey = key + ".inst";
        std::string insKey = s88::host::insertKey(key, res.slot);
        if (snap.song["tracks"].isArray() && res.track >= 0 && size_t(res.track) < snap.song["tracks"].size()) {
            const auto& tr = snap.song["tracks"][size_t(res.track)];
            if (tr["extPlugins"].isArray()) {
                for (const auto& ep : tr["extPlugins"].items()) {
                    if (ep["isInstrument"].integer(0) != 0 || ep["slot"].integer(-1) == 0) {
                        if (!ep["uid"].str().empty()) instKey = ep["uid"].str();
                        break;
                    }
                }
            }
            if (tr["inserts"].isArray() && res.slot >= 0 && size_t(res.slot) < tr["inserts"].size()) {
                const auto& ext = tr["inserts"][size_t(res.slot)]["ext"];
                if (ext.isObject() && !ext["uid"].str().empty()) insKey = ext["uid"].str();
            }
        }
        const std::string targetId = isInstrument ? instKey : insKey;
        if (const auto it = snap.liveStateRefs.find(targetId); it != snap.liveStateRefs.end()) {
            res.stateRef = it->second;
        }

        s88::host::PluginHostManager workers;
        auto bounce = std::make_unique<s88::OfflineRender>();
        std::string failedSlot, failedPlugin, failedError;
        if (!openBounceFromSnapshot(snap, *bounce, workers, sr, targetId, failedSlot, failedPlugin, failedError)) {
            res.failedSlot = failedSlot;
            res.failedPlugin = failedPlugin;
            res.error = !failedPlugin.empty()
                ? ("Freeze stopped: plug-in \"" + failedPlugin + "\" failed (" + failedError + ")")
                : "Cannot prepare freeze";
            return res;
        }

        const auto inst = workers.slot(instKey);
        const auto insert = workers.slot(insKey);
        const bool useInst = isInstrument || (!insert && inst && inst->spec.slot == res.slot);
        auto slot = useInst ? inst : insert;
        if (!slot || !slot->live || slot->spec.bypass || slot->live->health() != s88::PluginState::Live) {
            res.error = "Freeze needs an active slot";
            return res;
        }
        const auto r = bounce->resolveRange(req);
        const int length = bounce->framesForRange(r.fromBar, r.toBar);
        const int tail = int(std::ceil(tailSec * sr));
        const int produced = length + tail;
        const int captureDrop = bounce->engine().externalSlotLatency(res.track, res.slot, useInst);

        res.interleaved.assign(size_t(produced) * 2, 0.f);
        slot->capture = res.interleaved.data();
        slot->captureFrames = produced;
        slot->captureSkip = captureDrop;
        slot->captureWritten = 0;

        bool workerDied = false;
        const bool done = bounce->renderRange(r.fromBar, r.toBar, length, tail, false,
            [](int, float, float) {},
            [](int, auto) {},
            [&] {
                if (cancel && cancel->load(std::memory_order_acquire)) return true;
                if (!checkBounceWorkers(workers, failedSlot, failedPlugin, failedError)) {
                    workerDied = true;
                    return true;
                }
                return false;
            },
            [&](double p) { if (onProgress) onProgress(p); },
            captureDrop);
        slot->capture = nullptr;

        if (cancel && cancel->load(std::memory_order_acquire)) {
            res.cancelled = true;
            res.error = "Freeze cancelled";
            res.interleaved.clear();
            return res;
        }
        if (!done || workerDied || !checkBounceWorkers(workers, failedSlot, failedPlugin, failedError)) {
            res.failedSlot = failedSlot;
            res.failedPlugin = failedPlugin;
            res.error = !failedPlugin.empty()
                ? ("Freeze stopped: plug-in \"" + failedPlugin + "\" crashed or stopped responding")
                : "Freeze worker failed";
            res.interleaved.clear();
            return res;
        }
        res.ok = true;
        res.frames = produced;
        return res;
    }

    static s88::Json runExportWork(const BounceSnapshot& snap, const s88::Json& req,
                                   const std::shared_ptr<std::atomic<bool>>& cancel,
                                   const std::function<void(double)>& onProgress) {
        s88::Json out = s88::Json::object();
        out.set("ok", false);
        const bool wantMix = req["mix"].num(1) != 0;
        const bool wantStems = req["stems"].num(0) != 0;
        const double sr = req["rate"].num(48000.0);
        const int bits = req["format"].str("24") == "16" ? 16 : (req["format"].str("24") == "32f" ? 32 : 24);
        const double tailSec = std::clamp(req["tail"].num(2.0), 0.0, 30.0);

        s88::host::PluginHostManager workers;
        auto bounce = std::make_unique<s88::OfflineRender>();
        std::string failedSlot, failedPlugin, failedError;
        if (!openBounceFromSnapshot(snap, *bounce, workers, sr, "", failedSlot, failedPlugin, failedError)) {
            if (!failedPlugin.empty()) {
                out.set("failedPlugin", failedPlugin);
                out.set("failedSlot", failedSlot);
                out.set("error", "Export stopped: plug-in \"" + failedPlugin + "\" failed (" + failedError + ")");
            } else {
                out.set("error", "Invalid rate or song");
            }
            return out;
        }
        const auto& song = bounce->song();
        const auto r = bounce->resolveRange(req);
        const int length = bounce->framesForRange(r.fromBar, r.toBar);
        const int tail = int(std::ceil(tailSec * sr));
        const int produced = length + tail;
        std::vector<float> mixL(size_t(produced), 0.f), mixR(size_t(produced), 0.f);
        std::vector<std::vector<float>> stemL, stemR;
        if (wantStems) {
            stemL.assign(size_t(song.nTracks), std::vector<float>(size_t(produced), 0.f));
            stemR = stemL;
        }
        bool workerDied = false;
        const bool done = bounce->renderRange(r.fromBar, r.toBar, length, tail, wantStems,
            [&](int i, float l, float rSample) {
                mixL[size_t(i)] = l;
                mixR[size_t(i)] = rSample;
            },
            [&](int i, auto channel) {
                for (int t = 0; t < song.nTracks; ++t) {
                    stemL[size_t(t)][size_t(i)] = channel(2 * t);
                    stemR[size_t(t)][size_t(i)] = channel(2 * t + 1);
                }
            },
            [&] {
                if (cancel && cancel->load(std::memory_order_acquire)) return true;
                if (!checkBounceWorkers(workers, failedSlot, failedPlugin, failedError)) {
                    workerDied = true;
                    return true;
                }
                return false;
            },
            [&](double p) { if (onProgress) onProgress(p); });

        if (cancel && cancel->load(std::memory_order_acquire)) {
            out.set("cancelled", true);
            return out;
        }
        if (!done || workerDied || !checkBounceWorkers(workers, failedSlot, failedPlugin, failedError)) {
            out.set("failedPlugin", failedPlugin);
            out.set("failedSlot", failedSlot);
            out.set("error", !failedPlugin.empty()
                ? ("Export stopped: plug-in \"" + failedPlugin + "\" crashed or stopped responding")
                : "Export stopped: plug-in worker failed");
            return out;
        }

        const auto envDir = s88::exportDirFromEnv();
        const auto dir = envDir.empty() ? userFolder("Exports") : juce::File(juce::String(envDir));
        dir.createDirectory();
        const auto base = safeName(juce::String(song.name));
        s88::Json files = s88::Json::array();
        if (wantMix) {
            const auto f = dir.getChildFile(base + ".wav");
            if (writeWavFile(f, mixL.data(), mixR.data(), produced, sr, bits)) files.push(f.getFileName().toStdString());
        }
        if (wantStems) {
            for (int t = 0; t < song.nTracks; ++t) {
                const auto f = dir.getChildFile(base + "-" + safeName(juce::String(song.tracks[size_t(t)].name)) + ".wav");
                if (writeWavFile(f, stemL[size_t(t)].data(), stemR[size_t(t)].data(), produced, sr, bits)) files.push(f.getFileName().toStdString());
            }
        }
        out.set("ok", files.size() > 0);
        if (files.size() == 0) out.set("error", "Could not write export WAV file");
        out.set("name", files.size() > 0 ? files[0].str("") : std::string());
        out.set("files", files);
        out.set("frames", produced);
        out.set("sampleRate", sr);
        out.set("fromBar", r.fromBar);
        out.set("toBar", r.toBar);
        return out;
    }

    s88::Json hostCall(const std::string& cmd, const s88::Json& args, bool& handled) {
        if (cmd != "host.reloadPlugin") return hostManager.callBridge(cmd, args, handled);
        // A reload tears down the shared mapping. Only control waits for the last processBlock.
        preparing.store(true);
        const juce::ScopeGuard resume { [this] { preparing.store(false); } };
        while (rendering.load()) std::this_thread::yield();
        return hostManager.callBridge(cmd, args, handled);
    }

    bool hostingEnabled() const {
        return wrapperType == wrapperType_Standalone && hostingOptIn();
    }

    bool freshSongOpen = false;
    s88::Studio studio;
    s88::host::PluginHostManager hostManager;
    std::map<std::string, std::weak_ptr<s88::ExternalHostSlot>> songSlots;
    std::function<void(const s88::Json&)> onPluginEvent;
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
        if (s88DeviceLatency && wrapperType == wrapperType_Standalone)
            studio.engine().ioLatency.store(s88DeviceLatency(), std::memory_order_relaxed);
#if S88_HAS_JUCE && defined(__APPLE__)
        if (inbox.reclaim()) studio.engine().notifyAudioWorkgroupChanged();
#endif
        studio.idle();
        makeSung();
        // Release a removed song slot once the last snapshot retires. Leave
        // workers opened directly by host.loadPlugin alone, even on ID reuse.
        for (auto it = songSlots.begin(); it != songSlots.end();) {
            if (it->second.use_count() > 1) { ++it; continue; }
            if (auto slot = it->second.lock(); slot && hostManager.slot(it->first) == slot)
                hostManager.removeSlot(it->first);
            it = songSlots.erase(it);
        }
        hostManager.reapHungWorkers();
        if (onPluginEvent) for (const auto& event : hostManager.events()) onPluginEvent(event);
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
    s88::MidiEvent midiEvents[1024] {};
    std::atomic<bool> preparing {false}, rendering {false};
    juce::AudioBuffer<float> scratch { 4, 4096 };
    s88::PluginMidiOutput midiOutput;
#if S88_HAS_JUCE && defined(__APPLE__)
    s88::WorkgroupInbox<juce::AudioWorkgroup> inbox;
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
        juce::Component::SafePointer<Editor> safeSelf(this);
        proc.onPluginEvent = [safeSelf](const s88::Json& ev) {
            if (safeSelf && safeSelf->pageReady) {
                safeSelf->web.emitEventIfBrowserIsVisible("s88plugin", juce::var(juce::String(ev.dump())));
            }
        };
        startTimerHz(30);
    }

    ~Editor() override {
        if (bounceCancel) bounceCancel->store(true, std::memory_order_release);
        bouncePool.removeAllJobs(true, -1);
        analysis.removeAllJobs(true, -1);
        proc.onPluginEvent = nullptr;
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
        const unsigned channels = r->numChannels;
        const double rate = r->sampleRate, kept = s88::Bank::storedRate(rate);
        if (!channels || channels > 16 || !(rate >= 1000 && rate <= 768000) ||
            r->lengthInSamples > rate * s88::sampleSecsFree) return -1;
        const size_t frames = size_t(r->lengthInSamples);
        const size_t len = size_t(double(frames) / (rate / kept) + 1e-9);
        if (!len || len > proc.studio.ramRoom() / (channels == 2 ? 2 : 1)) return -1;
        juce::AudioBuffer<float> buf(int(channels), 8192);
        auto read = [&](size_t at, size_t count, float* out) {
            if (!r->read(&buf, 0, int(count), juce::int64(at), true, true)) return false;
            for (int i = 0; i < int(count); ++i) {
                if (channels == 2) {
                    *out++ = buf.getSample(0, i);
                    *out++ = buf.getSample(1, i);
                } else {
                    float sum = 0;
                    for (int c = 0; c < int(channels); ++c) sum += buf.getSample(c, i);
                    *out++ = sum / float(channels);
                }
            }
            return true;
        };
        auto pcm = s88::samplePcm(read, frames, rate, len, channels == 2);
        const int id = s88::storeSample(proc.studio.bankForRestore(), std::move(pcm), kept, s88::sampleName(name.toStdString()));
        if (id >= 0) proc.studio.samplesChanged();
        return id;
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
    juce::ThreadPool bouncePool { 1 };
    std::shared_ptr<std::atomic<bool>> bounceCancel = std::make_shared<std::atomic<bool>>(false);
    std::shared_ptr<std::atomic<bool>> bounceBusy = std::make_shared<std::atomic<bool>>(false);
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

    void scanPluginsAsync(const s88::Json& opts, Done done) {
        if (!proc.hostingEnabled()) { done(toVar(s88::Json::array())); return; }
        std::vector<std::string> dirs;
        if (opts.isObject() && opts["dirs"].isArray()) {
            for (const auto& d : opts["dirs"].items()) if (d.isString()) dirs.push_back(d.str(""));
        }
        // Never dereference Component::SafePointer on a worker thread: capture hostManager here,
        // and only inspect `page` inside callAsync on the JUCE message thread.
        auto* hostMgr = &proc.hostManager;
        juce::Component::SafePointer<Editor> page(this);
        analysis.addJob([page, hostMgr, dirs = std::move(dirs), done = std::move(done)] {
            const auto out = hostMgr->scanDirectoriesJson(dirs);
            juce::MessageManager::callAsync([page, out, done = std::move(done)] {
                if (!page) return;
                done(toVar(out));
                s88::Json ev = s88::Json::object();
                ev.set("type", "scanComplete");
                ev.set("count", int(out.size()));
                page->web.emitEventIfBrowserIsVisible("s88plugin", juce::var(juce::String(ev.dump())));
            });
        });
    }

    void exportAudioAsync(const s88::Json& req, Done done) {
        if (!proc.hostingEnabled()) {
            s88::Json err = s88::Json::object();
            err.set("ok", false);
            err.set("error", "Native audio export is off");
            done(toVar(err));
            return;
        }
        if (bounceBusy->exchange(true, std::memory_order_acq_rel)) {
            s88::Json err = s88::Json::object();
            err.set("ok", false);
            err.set("error", "An export or freeze is already running");
            done(toVar(err));
            return;
        }
        auto cancel = std::make_shared<std::atomic<bool>>(false);
        bounceCancel = cancel;
        auto busy = bounceBusy;
        Processor::BounceSnapshot snap;
        {
            const std::lock_guard<std::mutex> lock(proc.studioLock);
            snap = proc.captureBounceSnapshot();
        }
        juce::Component::SafePointer<Editor> page(this);
        bouncePool.addJob([page, snap = std::move(snap), req, cancel, busy, done = std::move(done)] {
            auto lastProgress = std::chrono::steady_clock::now() - std::chrono::milliseconds(50);
            auto emitProg = [&](double p) {
                const auto now = std::chrono::steady_clock::now();
                if (p < 1.0 && std::chrono::duration_cast<std::chrono::milliseconds>(now - lastProgress).count() < 33) return;
                lastProgress = now;
                juce::MessageManager::callAsync([page, p] {
                    if (!page || !page->pageReady) return;
                    s88::Json ev = s88::Json::object();
                    ev.set("type", "exportProgress");
                    ev.set("progress", std::clamp(p, 0.0, 1.0));
                    page->web.emitEventIfBrowserIsVisible("s88plugin", juce::var(juce::String(ev.dump())));
                });
            };
            auto result = Processor::runExportWork(snap, req, cancel, emitProg);
            busy->store(false, std::memory_order_release);
            juce::MessageManager::callAsync([page, result = std::move(result), done = std::move(done)] {
                if (!page) return;
                done(toVar(result));
            });
        });
    }

    void freezeSlotAsync(const s88::Json& req, Done done) {
        if (!proc.hostingEnabled()) {
            s88::Json err = s88::Json::object();
            err.set("ok", false);
            err.set("error", "Hosting is off");
            done(toVar(err));
            return;
        }
        if (bounceBusy->exchange(true, std::memory_order_acq_rel)) {
            s88::Json err = s88::Json::object();
            err.set("ok", false);
            err.set("error", "An export or freeze is already running");
            done(toVar(err));
            return;
        }
        auto cancel = std::make_shared<std::atomic<bool>>(false);
        bounceCancel = cancel;
        auto busy = bounceBusy;
        Processor::BounceSnapshot snap;
        {
            const std::lock_guard<std::mutex> lock(proc.studioLock);
            snap = proc.captureBounceSnapshot();
        }
        juce::Component::SafePointer<Editor> page(this);
        bouncePool.addJob([page, snap = std::move(snap), req, cancel, busy, done = std::move(done)] {
            const int tr = req["track"].integer(0);
            const int sl = req["slot"].integer(0);
            auto lastProgress = std::chrono::steady_clock::now() - std::chrono::milliseconds(50);
            auto emitProg = [&](double p) {
                const auto now = std::chrono::steady_clock::now();
                if (p < 1.0 && std::chrono::duration_cast<std::chrono::milliseconds>(now - lastProgress).count() < 33) return;
                lastProgress = now;
                juce::MessageManager::callAsync([page, tr, sl, p] {
                    if (!page || !page->pageReady) return;
                    s88::Json ev = s88::Json::object();
                    ev.set("type", "freezeProgress");
                    ev.set("track", tr);
                    ev.set("slot", sl);
                    ev.set("progress", std::clamp(p, 0.0, 1.0));
                    page->web.emitEventIfBrowserIsVisible("s88plugin", juce::var(juce::String(ev.dump())));
                });
            };
            auto work = std::make_shared<Processor::FreezeWorkResult>(
                Processor::runFreezeWork(snap, req, cancel, emitProg));
            busy->store(false, std::memory_order_release);
            juce::MessageManager::callAsync([page, work, done = std::move(done)] {
                if (!page) return;
                s88::Json out = s88::Json::object();
                out.set("ok", false);
                if (work->cancelled) {
                    out.set("cancelled", true);
                    out.set("error", work->error);
                    done(toVar(out));
                    return;
                }
                if (!work->ok) {
                    out.set("error", work->error);
                    if (!work->failedPlugin.empty()) out.set("failedPlugin", work->failedPlugin);
                    if (!work->failedSlot.empty()) out.set("failedSlot", work->failedSlot);
                    done(toVar(out));
                    return;
                }
                int mediaId = -1;
                {
                    const std::lock_guard<std::mutex> lock(page->proc.studioLock);
                    const std::string takeName = s88::host::freezeTakeName(work->track, work->slot);
                    mediaId = page->proc.studio.importAudioPcm(
                        work->interleaved.data(), size_t(work->frames), 2, work->sampleRate, takeName);
                }
                if (mediaId <= 0) {
                    out.set("error", "Could not store frozen stem take");
                    done(toVar(out));
                    return;
                }
                const std::string pcmHash = "sha256:" + sha256Hex(
                    reinterpret_cast<const uint8_t*>(work->interleaved.data()),
                    work->interleaved.size() * sizeof(float));
                out.set("ok", true);
                out.set("track", work->track);
                out.set("slot", work->slot);
                out.set("frozenMediaId", mediaId);
                out.set("frozenHash", pcmHash);
                if (!work->stateRef.empty()) out.set("stateRef", work->stateRef);
                out.set("frames", work->frames);
                out.set("sampleRate", work->sampleRate);
                done(toVar(out));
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
                                 [this, name, b64, done](const juce::FileChooser& fc) {
                                     dialogOpen = false;
                                     auto f = fc.getResult();
                                     const auto ext = name.fromLastOccurrenceOf(".", false, false);
                                     if (f != juce::File() && ext.isNotEmpty() && !f.hasFileExtension(ext)) f = f.withFileExtension(ext);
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
        if (cmd == "host.scanPlugins") { scanPluginsAsync(a.size() > 1 ? toJson(a[1]) : s88::Json::object(), std::move(done)); return; }
        if (cmd == "host.exportAudio") { exportAudioAsync(a.size() > 1 ? toJson(a[1]) : s88::Json::object(), std::move(done)); return; }
        if (cmd == "host.freezeSlot") { freezeSlotAsync(a.size() > 1 ? toJson(a[1]) : s88::Json::object(), std::move(done)); return; }
        if (cmd == "host.cancelExport" || cmd == "host.cancelBounce") {
            if (bounceCancel) bounceCancel->store(true, std::memory_order_release);
            done(juce::var(true));
            return;
        }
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
        s88::Json args = s88::Json::array();
        for (int k = 1; k < a.size(); ++k) args.push(a[k].isString() ? s88::Json(a[k].toString().toStdString()) : toJson(a[k]));
        bool handled = false;
        const std::string cmdName = cmd.toStdString();
        if (cmdName == "host.captureStates") return toVar(proc.captureStates());
        if (cmdName == "host.loadStateBlob") {
            const std::string ref = args[0].isString() ? args[0].str("") : (args[0].isObject() ? args[0]["ref"].str("") : "");
            std::vector<uint8_t> bytes;
            if (!loadStateBlob(ref, bytes) || bytes.empty()) return juce::var("");
            return juce::Base64::toBase64(bytes.data(), bytes.size());
        }
        if (cmdName == "host.saveStateBlob") {
            if (!args[0].isString()) return juce::var("");
            juce::MemoryOutputStream bytes;
            if (!juce::Base64::convertFromBase64(bytes, juce::String(args[0].str()))) return juce::var("");
            const auto* p = static_cast<const uint8_t*>(bytes.getData());
            return juce::var(juce::String(saveStateBlob(std::vector<uint8_t>(p, p + bytes.getDataSize()))));
        }
        if (cmdName.rfind("host.", 0) == 0 || cmdName.rfind("io.", 0) == 0) {
            const s88::Json hr = proc.hostCall(cmdName, args, handled);
            if (handled) {
                if (cmdName == "io.configure" && hr["ok"].num(0)) {
                    const auto& io = proc.hostManager.ioConfig();
                    st.engine().setLowLatencyMode(io.lowLatencyActive, io.lowLatencyLimitMs);
                }
                return hr.isString() ? juce::var(juce::String(hr.str())) : toVar(hr);
            }
        }
        const bool isFreshOpen = (cmdName == "setSong" || cmdName == "replaceSong") && args.size() > 1 && args[1].num(0) != 0;
        proc.freshSongOpen = isFreshOpen;
        const juce::ScopeGuard clearFresh { [this] { proc.freshSongOpen = false; } };
        const s88::Json r = st.call(cmdName, args, handled);
        if (!handled) return juce::var();
        proc.makeSung();
        if (cmd == "settings") {
            juce::var v = toVar(r);
            if (auto* o = v.getDynamicObject()) {
                o->setProperty("plugin", true);
                o->setProperty("wrapper", juce::String(juce::AudioProcessor::getWrapperTypeDescription(proc.wrapperType)));
                const bool allowHosting = proc.hostingEnabled();
                o->setProperty("hosting", allowHosting && !proc.hostManager.workerPath().empty());
                o->setProperty("exportAudio", allowHosting);
            }
            return v;
        }
        // JUCE escapes every quote in nested JSON by repeatedly copying the entire message.
        // A single UTF-8 base64 payload keeps the transfer linear, including large SPL sources.
        if ((cmd == "getSong" || cmd == "getPageSong") && r.isString()) {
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
        {
            const std::lock_guard<std::mutex> lock(proc.studioLock);
            s = proc.studio.statusJson(true);
            if (proc.studio.engine().taps().activeCount() > 0) {
                proc.studio.engine().taps().packAll(tapPackBuf);
                hasTaps = !tapPackBuf.empty();
            }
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
