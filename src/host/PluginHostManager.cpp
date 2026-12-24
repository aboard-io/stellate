#include "PluginHostManager.h"
#include "ClapHost.h"
#include <algorithm>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <sstream>

#if S88_HAS_POSIX_IPC
#include <csignal>
#include <sys/select.h>
#include <sys/wait.h>
#endif

#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
#include <juce_audio_devices/juce_audio_devices.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_gui_extra/juce_gui_extra.h>
#endif

namespace fs = std::filesystem;

namespace s88::host {

namespace {
std::atomic<uint64_t> gNextSandboxId { 1 };

std::string slurpFile(const std::string& path) {
    std::ifstream in(path);
    if (!in) return {};
    std::stringstream ss;
    ss << in.rdbuf();
    return ss.str();
}

bool writeFile(const std::string& path, const std::string& content) {
    try {
        const fs::path p(path);
        if (p.has_parent_path()) fs::create_directories(p.parent_path());
        std::ofstream out(path, std::ios::trunc);
        if (!out) return false;
        out << content;
        return out.good();
    } catch (...) {
        return false;
    }
}

Json specToJson(const PluginSlotSpec& s) {
    Json o = Json::object();
    o.set("pluginId", s.pluginId);
    o.set("name", s.name);
    o.set("vendor", s.vendor);
    o.set("bundlePath", s.bundlePath);
    o.set("format", std::string(pluginFormatName(s.format)));
    o.set("isInstrument", s.isInstrument);
    o.set("bypass", s.bypass);
    o.set("latencySamples", s.reportedLatencySamples);
    o.set("frozenMediaId", s.frozenMediaId);
    o.set("frozenName", s.frozenName);
    o.set("preferFreeze", s.preferFreeze);
    o.set("state", std::string(pluginStateName(s.state)));
    if (!s.lastError.empty()) o.set("lastError", s.lastError);
    return o;
}

PluginSlotSpec specFromJson(const Json& j) {
    PluginSlotSpec s;
    if (!j.isObject()) return s;
    s.pluginId = j["pluginId"].str("");
    s.name = j["name"].str(s.pluginId);
    s.vendor = j["vendor"].str("");
    s.bundlePath = j["bundlePath"].str("");
    s.format = pluginFormatFrom(j["format"].str("CLAP"));
    s.isInstrument = j["isInstrument"].num(0) != 0;
    s.bypass = j["bypass"].num(0) != 0;
    s.reportedLatencySamples = j["latencySamples"].integer(0);
    s.frozenMediaId = j["frozenMediaId"].integer(0);
    s.frozenName = j["frozenName"].str("");
    s.preferFreeze = j["preferFreeze"].num(0) != 0;
    return s;
}

} // namespace

// =============================================================================
// SandboxClientInstance (POSIX out-of-process worker)
// =============================================================================
#if S88_HAS_POSIX_IPC

SandboxClientInstance::SandboxClientInstance(std::string workerExe, PluginSlotSpec spec)
    : workerPath(std::move(workerExe)), info(std::move(spec)) {
    state.store(PluginState::Loading, std::memory_order_release);
}

SandboxClientInstance::~SandboxClientInstance() {
    teardown();
}

void SandboxClientInstance::teardown() {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (clientFd >= 0) {
        sendMsg(clientFd, SandboxMsgType::Shutdown, seqCounter.fetch_add(1));
        ::close(clientFd);
        clientFd = -1;
    }
    if (listenFd >= 0) {
        ::close(listenFd);
        listenFd = -1;
    }
    if (pid > 0) {
        int status = 0;
        for (int tries = 0; tries < 20; ++tries) {
            const pid_t r = ::waitpid(pid, &status, WNOHANG);
            if (r == pid || r < 0) { pid = -1; break; }
            ::usleep(5000);
        }
        if (pid > 0) {
            ::kill(pid, SIGKILL);
            ::waitpid(pid, &status, 0);
            pid = -1;
        }
    }
    if (!sockPath.empty()) {
        ::unlink(sockPath.c_str());
        sockPath.clear();
    }
    closeShm(shm, shmFd, shmName, true);
    shm = nullptr;
    shmFd = -1;
    shmName.clear();
}

void SandboxClientInstance::markCrashed(const std::string& reason) {
    state.store(PluginState::Crashed, std::memory_order_release);
    latency.store(0, std::memory_order_release);
    info.state = PluginState::Crashed;
    info.lastError = reason;
    if (clientFd >= 0) { ::close(clientFd); clientFd = -1; }
    if (pid > 0) {
        int st = 0;
        const pid_t r = ::waitpid(pid, &st, WNOHANG);
        if (r == pid) pid = -1;
    }
}

bool SandboxClientInstance::sendAndWait(SandboxMsgType type, const void* payload, uint32_t bytes,
                                        SandboxHeader& ackHdr, std::vector<uint8_t>& ackPayload) {
    if (clientFd < 0) return false;
    const uint64_t seq = seqCounter.fetch_add(1);
    if (!sendMsg(clientFd, type, seq, payload, bytes)) return false;
    if (!recvMsg(clientFd, ackHdr, ackPayload)) return false;
    return ackHdr.seq == seq;
}

bool SandboxClientInstance::sendAndWait(SandboxMsgType type, const std::string& payload,
                                        SandboxHeader& ackHdr, std::vector<uint8_t>& ackPayload) {
    return sendAndWait(type, payload.data(), uint32_t(payload.size()), ackHdr, ackPayload);
}

bool SandboxClientInstance::startAndLoad(std::string* errorOut) {
    teardown();
    std::lock_guard<std::mutex> lock(ipcMu);
    if (workerPath.empty() || !fs::exists(workerPath)) {
        info.lastError = "Worker executable not found: " + workerPath;
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    const uint64_t uid = gNextSandboxId.fetch_add(1);
    shmName = makeShortShmName(uid);
    shm = createShm(shmName, shmFd);
    if (!shm) {
        info.lastError = "Failed to allocate POSIX shared memory";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    sockPath = "/tmp/s88p_" + std::to_string(uint32_t(::getpid())) + "_" + std::to_string(uid) + ".sock";
    ::unlink(sockPath.c_str());

    listenFd = ::socket(AF_UNIX, SOCK_STREAM, 0);
    if (listenFd < 0) {
        info.lastError = "Failed to create AF_UNIX socket";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    sockaddr_un addr {};
    addr.sun_family = AF_UNIX;
    std::strncpy(addr.sun_path, sockPath.c_str(), sizeof(addr.sun_path) - 1);
    if (::bind(listenFd, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) != 0 || ::listen(listenFd, 1) != 0) {
        info.lastError = "Failed to bind/listen AF_UNIX socket";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }

    const pid_t child = ::fork();
    if (child < 0) {
        info.lastError = "fork() failed for plugin worker";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    if (child == 0) {
        ::close(listenFd);
        const char* argv[] = { workerPath.c_str(), "--socket", sockPath.c_str(), nullptr };
        ::execv(workerPath.c_str(), const_cast<char* const*>(argv));
        ::_exit(127);
    }
    pid = int(child);

    // Wait up to 3 seconds for worker to connect.
    fd_set rfds;
    FD_ZERO(&rfds);
    FD_SET(listenFd, &rfds);
    timeval tv { 3, 0 };
    if (::select(listenFd + 1, &rfds, nullptr, nullptr, &tv) <= 0) {
        info.lastError = "Plugin worker timed out connecting";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    clientFd = ::accept(listenFd, nullptr, nullptr);
    ::close(listenFd);
    listenFd = -1;
    if (clientFd < 0) {
        info.lastError = "Failed to accept plugin worker connection";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    disableSigPipe(clientFd);

    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    Json hello = Json::object();
    hello.set("shm", shmName);
    if (!sendAndWait(SandboxMsgType::Hello, hello.dump(), ack, resp) || ack.type != uint32_t(SandboxMsgType::HelloAck)) {
        markCrashed("Hello handshake failed");
        if (errorOut) *errorOut = info.lastError;
        return false;
    }

    Json loadReq = Json::object();
    loadReq.set("pluginId", info.pluginId);
    loadReq.set("bundlePath", info.bundlePath);
    if (!sendAndWait(SandboxMsgType::Load, loadReq.dump(), ack, resp) || ack.type != uint32_t(SandboxMsgType::LoadAck)) {
        markCrashed("Load IPC failed");
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    bool ok = false;
    const Json loadAck = Json::parse(std::string(resp.begin(), resp.end()), &ok);
    if (!ok || !loadAck["ok"].num(0)) {
        info.lastError = ok ? loadAck["error"].str("Plugin load refused") : "Bad LoadAck";
        state.store(PluginState::Missing, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    if (loadAck["name"].isString()) info.name = loadAck["name"].str(info.name);
    if (loadAck["vendor"].isString()) info.vendor = loadAck["vendor"].str(info.vendor);
    latency.store(std::max(0, loadAck["latency"].integer(0)), std::memory_order_release);
    info.reportedLatencySamples = latency.load(std::memory_order_relaxed);
    info.state = PluginState::Live;
    info.lastError.clear();
    state.store(PluginState::Live, std::memory_order_release);
    return true;
}

void SandboxClientInstance::prepare(double sampleRate, int maxBlock) {
    preparedSr = sampleRate;
    preparedBlock = std::clamp(maxBlock, 16, int(kShmMaxFrames));
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return;
    Json req = Json::object();
    req.set("sampleRate", preparedSr);
    req.set("maxBlock", preparedBlock);
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!sendAndWait(SandboxMsgType::Prepare, req.dump(), ack, resp)) {
        markCrashed("Worker died during prepare");
        return;
    }
    bool ok = false;
    const Json j = Json::parse(std::string(resp.begin(), resp.end()), &ok);
    if (ok && j["latency"].isNumber()) {
        const int lat = std::max(0, j["latency"].integer(0));
        latency.store(lat, std::memory_order_release);
        info.reportedLatencySamples = lat;
    }
}

void SandboxClientInstance::reset() {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return;
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!sendAndWait(SandboxMsgType::Reset, "", ack, resp)) {
        markCrashed("Worker died during reset");
    }
}

void SandboxClientInstance::process(float* const* inCh, int numIn,
                                    float* const* outCh, int numOut,
                                    int numSamples,
                                    const ExternalMidiMsg* midi, int numMidi) {
    auto silence = [&]() {
        for (int c = 0; c < numOut; ++c) if (outCh && outCh[c]) std::fill_n(outCh[c], numSamples, 0.f);
    };
    if (numSamples <= 0) return;
    if (state.load(std::memory_order_acquire) != PluginState::Live) {
        silence();
        return;
    }
    std::lock_guard<std::mutex> lock(ipcMu);
    if (!shm || clientFd < 0 || state.load(std::memory_order_acquire) != PluginState::Live) {
        silence();
        return;
    }
    const int n = std::min(numSamples, int(kShmMaxFrames));
    const int nIn = std::clamp(numIn, 0, int(kShmMaxChannels));
    const int nOut = std::clamp(numOut, 0, int(kShmMaxChannels));
    shm->numIn = uint32_t(nIn);
    shm->numOut = uint32_t(nOut);
    shm->numFrames = uint32_t(n);
    shm->setSampleRate(preparedSr);
    const int mc = std::clamp(numMidi, 0, int(kShmMaxMidi));
    shm->midiCount = uint32_t(mc);
    if (mc > 0 && midi) std::memcpy(shm->midi, midi, size_t(mc) * sizeof(ExternalMidiMsg));
    for (int c = 0; c < nIn; ++c) {
        if (inCh && inCh[c]) std::memcpy(shm->in[c], inCh[c], size_t(n) * sizeof(float));
        else std::fill_n(shm->in[c], n, 0.f);
    }
    shm->state.store(1, std::memory_order_release);
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!sendAndWait(SandboxMsgType::Process, "", ack, resp) || ack.type != uint32_t(SandboxMsgType::ProcessAck)) {
        markCrashed("Worker crashed during process");
        silence();
        return;
    }
    if (resp.size() >= 4) {
        uint32_t lat = 0;
        std::memcpy(&lat, resp.data(), 4);
        latency.store(int(lat), std::memory_order_release);
        info.reportedLatencySamples = int(lat);
    }
    for (int c = 0; c < nOut; ++c) {
        if (outCh && outCh[c]) std::memcpy(outCh[c], shm->out[c], size_t(n) * sizeof(float));
    }
    for (int c = nOut; c < numOut; ++c) {
        if (outCh && outCh[c]) std::fill_n(outCh[c], numSamples, 0.f);
    }
}

bool SandboxClientInstance::setParam(uint32_t id, float normalized01) {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return false;
    uint8_t buf[8];
    const float v = std::clamp(normalized01, 0.f, 1.f);
    std::memcpy(buf, &id, 4);
    std::memcpy(buf + 4, &v, 4);
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!sendAndWait(SandboxMsgType::SetParam, buf, sizeof(buf), ack, resp)) {
        markCrashed("Worker died during setParam");
        return false;
    }
    return true;
}

float SandboxClientInstance::getParam(uint32_t id) const {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return 0.f;
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!const_cast<SandboxClientInstance*>(this)->sendAndWait(SandboxMsgType::GetParam, &id, 4, ack, resp) || resp.size() < 4) {
        return 0.f;
    }
    float v = 0.f;
    std::memcpy(&v, resp.data(), 4);
    return v;
}

bool SandboxClientInstance::getState(std::vector<uint8_t>& out) const {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) {
        out = cachedState;
        return !cachedState.empty();
    }
    SandboxHeader ack {};
    if (!const_cast<SandboxClientInstance*>(this)->sendAndWait(SandboxMsgType::GetState, "", ack, out)) {
        out = cachedState;
        return false;
    }
    const_cast<SandboxClientInstance*>(this)->cachedState = out;
    return true;
}

bool SandboxClientInstance::setState(const std::vector<uint8_t>& data) {
    std::lock_guard<std::mutex> lock(ipcMu);
    cachedState = data;
    if (state.load(std::memory_order_acquire) != PluginState::Live) return false;
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!sendAndWait(SandboxMsgType::SetState, data.data(), uint32_t(data.size()), ack, resp)) {
        markCrashed("Worker died during setState");
        return false;
    }
    return !resp.empty() && resp[0] != 0;
}

bool SandboxClientInstance::reload() {
    std::string err;
    if (!startAndLoad(&err)) return false;
    prepare(preparedSr, preparedBlock);
    if (!cachedState.empty()) setState(cachedState);
    return state.load(std::memory_order_acquire) == PluginState::Live;
}

#endif // S88_HAS_POSIX_IPC

// =============================================================================
// JUCE AU / VST3 / Device Manager integration (enabled when S88_HAS_JUCE=1)
// =============================================================================
struct PluginHostManager::JuceHostImpl {
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    juce::AudioPluginFormatManager formatManager;
    juce::AudioDeviceManager deviceManager;
    std::map<std::string, std::unique_ptr<juce::DocumentWindow>> editors;

    JuceHostImpl() {
        juce::addDefaultFormatsToManager(formatManager);
    }

    struct JucePluginWrapper final : public ExternalPluginInstance {
        std::unique_ptr<juce::AudioPluginInstance> inst;
        PluginSlotSpec info;
        juce::AudioBuffer<float> buf;
        juce::MidiBuffer midiBuf;

        JucePluginWrapper(std::unique_ptr<juce::AudioPluginInstance> p, PluginSlotSpec s)
            : inst(std::move(p)), info(std::move(s)) {
            info.state = PluginState::Live;
        }
        const PluginSlotSpec& spec() const override { return info; }
        void prepare(double sr, int maxBlock) override {
            if (!inst) return;
            inst->prepareToPlay(sr, maxBlock);
            buf.setSize(std::max(2, inst->getTotalNumOutputChannels()), maxBlock);
            info.reportedLatencySamples = inst->getLatencySamples();
        }
        void reset() override { if (inst) inst->reset(); }
        void process(float* const* inCh, int numIn, float* const* outCh, int numOut,
                     int n, const ExternalMidiMsg* midi, int numMidi) override {
            if (!inst || n <= 0) return;
            buf.setSize(std::max(2, std::max(numIn, numOut)), n, false, false, true);
            buf.clear();
            for (int c = 0; c < numIn; ++c) if (inCh && inCh[c]) buf.copyFrom(c, 0, inCh[c], n);
            midiBuf.clear();
            for (int i = 0; i < numMidi; ++i) {
                const uint8_t d[3] = { midi[i].status, midi[i].d1, midi[i].d2 };
                midiBuf.addEvent(d, 3, std::max(0, midi[i].offset));
            }
            inst->processBlock(buf, midiBuf);
            for (int c = 0; c < numOut; ++c) if (outCh && outCh[c]) std::memcpy(outCh[c], buf.getReadPointer(c), size_t(n) * sizeof(float));
        }
        int latencySamples() const override { return inst ? inst->getLatencySamples() : 0; }
        bool setParam(uint32_t id, float v) override {
            if (!inst) return false;
            auto& ps = inst->getParameters();
            if (int(id) < 0 || int(id) >= ps.size()) return false;
            ps[int(id)]->setValueNotifyingHost(std::clamp(v, 0.f, 1.f));
            return true;
        }
        float getParam(uint32_t id) const override {
            if (!inst) return 0.f;
            auto& ps = inst->getParameters();
            if (int(id) < 0 || int(id) >= ps.size()) return 0.f;
            return ps[int(id)]->getValue();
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
    };
#endif
};

// =============================================================================
// PluginHostManager
// =============================================================================
PluginHostManager::PluginHostManager()
    : regPath(defaultRegistryPath()), juceImpl(std::make_unique<JuceHostImpl>()) {
    loadRegistry();
}

PluginHostManager::~PluginHostManager() = default;

void PluginHostManager::setWorkerPath(const std::string& path) {
    std::lock_guard<std::mutex> lock(mu);
    workerExe = path;
}

void PluginHostManager::setRegistryPath(const std::string& path) {
    std::lock_guard<std::mutex> lock(mu);
    regPath = path;
}

std::string PluginHostManager::defaultRegistryPath() {
    const char* home = std::getenv("HOME");
    if (home && home[0]) {
        return std::string(home) + "/Music/STELLATE 88/plugins.json";
    }
    return "plugins.json";
}

std::vector<std::string> PluginHostManager::defaultClapDirectories() {
    std::vector<std::string> dirs;
#if defined(__APPLE__)
    dirs.push_back("/Library/Audio/Plug-Ins/CLAP");
    if (const char* home = std::getenv("HOME"); home && home[0]) {
        dirs.push_back(std::string(home) + "/Library/Audio/Plug-Ins/CLAP");
    }
#elif defined(__linux__)
    dirs.push_back("/usr/lib/clap");
    dirs.push_back("/usr/local/lib/clap");
    if (const char* home = std::getenv("HOME"); home && home[0]) {
        dirs.push_back(std::string(home) + "/.clap");
    }
#endif
    return dirs;
}

bool PluginHostManager::loadRegistry() {
    std::lock_guard<std::mutex> lock(mu);
    if (regPath.empty()) return false;
    const std::string txt = slurpFile(regPath);
    if (txt.empty()) return false;
    bool ok = false;
    const Json root = Json::parse(txt, &ok);
    if (!ok || !root.isObject()) return false;
    registry.clear();
    for (const auto& ej : root["plugins"].items()) {
        if (!ej.isObject()) continue;
        PluginRegistryEntry e;
        e.spec = specFromJson(ej);
        e.blacklisted = ej["blacklisted"].num(0) != 0;
        e.reason = ej["reason"].str("");
        registry.push_back(std::move(e));
    }
    return true;
}

bool PluginHostManager::saveRegistry() const {
    std::lock_guard<std::mutex> lock(mu);
    if (regPath.empty()) return false;
    Json root = Json::object();
    Json arr = Json::array();
    for (const auto& e : registry) {
        Json o = specToJson(e.spec);
        o.set("blacklisted", e.blacklisted);
        if (!e.reason.empty()) o.set("reason", e.reason);
        arr.push(o);
    }
    root.set("plugins", arr);
    return writeFile(regPath, root.dump());
}

void PluginHostManager::blacklistPlugin(const std::string& pluginId, const std::string& reason) {
    {
        std::lock_guard<std::mutex> lock(mu);
        bool found = false;
        for (auto& e : registry) {
            if (e.spec.pluginId == pluginId) {
                e.blacklisted = true;
                e.reason = reason;
                found = true;
                break;
            }
        }
        if (!found) {
            PluginRegistryEntry e;
            e.spec.pluginId = pluginId;
            e.spec.name = pluginId;
            e.spec.state = PluginState::Crashed;
            e.blacklisted = true;
            e.reason = reason;
            registry.push_back(std::move(e));
        }
    }
    saveRegistry();
}

bool PluginHostManager::isBlacklisted(const std::string& pluginId) const {
    std::lock_guard<std::mutex> lock(mu);
    for (const auto& e : registry) {
        if (e.spec.pluginId == pluginId && e.blacklisted) return true;
    }
    return false;
}

std::vector<PluginRegistryEntry> PluginHostManager::scanDirectories(const std::vector<std::string>& dirs) {
    std::vector<PluginRegistryEntry> found;
    auto scanList = dirs.empty() ? defaultClapDirectories() : dirs;
    for (const auto& dir : scanList) {
        std::error_code ec;
        if (!fs::exists(dir, ec) || !fs::is_directory(dir, ec)) continue;
        for (const auto& entry : fs::directory_iterator(dir, ec)) {
            const std::string p = entry.path().string();
            if (entry.path().extension() == ".clap") {
                std::string err;
                const auto descs = clap::scanClapBundle(p, &err);
                for (const auto& d : descs) {
                    PluginRegistryEntry re;
                    re.spec = d;
                    found.push_back(std::move(re));
                }
            }
        }
    }
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    if (juceImpl) {
        for (int i = 0; i < juceImpl->formatManager.getNumFormats(); ++i) {
            auto* fmt = juceImpl->formatManager.getFormat(i);
            const auto paths = fmt->getDefaultLocationsToSearch();
            for (const auto& file : fmt->searchPathsForPlugins(paths, true, false)) {
                juce::OwnedArray<juce::PluginDescription> descs;
                fmt->findAllTypesForFile(descs, file);
                for (auto* d : descs) {
                    PluginRegistryEntry re;
                    re.spec.pluginId = d->createIdentifierString().toStdString();
                    re.spec.name = d->name.toStdString();
                    re.spec.vendor = d->manufacturerName.toStdString();
                    re.spec.bundlePath = d->fileOrIdentifier.toStdString();
                    re.spec.isInstrument = d->isInstrument;
                    re.spec.format = d->pluginFormatName == "AudioUnit" ? PluginFormat::AU : PluginFormat::VST3;
                    found.push_back(std::move(re));
                }
            }
        }
    }
#endif
    {
        std::lock_guard<std::mutex> lock(mu);
        for (auto& nf : found) {
            bool merged = false;
            for (auto& existing : registry) {
                if (existing.spec.pluginId == nf.spec.pluginId && existing.spec.format == nf.spec.format) {
                    existing.spec = nf.spec;
                    merged = true;
                    break;
                }
            }
            if (!merged) registry.push_back(nf);
        }
    }
    saveRegistry();
    return listPlugins();
}

std::vector<PluginRegistryEntry> PluginHostManager::listPlugins() const {
    std::lock_guard<std::mutex> lock(mu);
    return registry;
}

std::shared_ptr<ExternalHostSlot> PluginHostManager::loadSlot(const std::string& slotId,
                                                              const PluginSlotSpec& spec,
                                                              double sampleRate, int maxBlock,
                                                              std::string* errorOut) {
    auto s = std::make_shared<ExternalHostSlot>();
    s->spec = spec;
    if (isBlacklisted(spec.pluginId)) {
        s->spec.state = PluginState::Crashed;
        s->spec.lastError = "Plugin is blacklisted";
        s->crashed.store(true, std::memory_order_release);
        if (errorOut) *errorOut = s->spec.lastError;
        return s;
    }

#if S88_HAS_POSIX_IPC
    if (spec.format == PluginFormat::CLAP || spec.pluginId.rfind("builtin://", 0) == 0) {
        std::string wpath;
        {
            std::lock_guard<std::mutex> lock(mu);
            wpath = workerExe;
        }
        auto client = std::make_shared<SandboxClientInstance>(wpath, spec);
        if (!client->startAndLoad(errorOut)) {
            s->spec.state = client->health();
            s->spec.lastError = client->spec().lastError;
            s->crashed.store(client->health() == PluginState::Crashed, std::memory_order_release);
        } else {
            client->prepare(sampleRate, maxBlock);
            if (!spec.stateBlob.empty()) client->setState(spec.stateBlob);
            s->spec = client->spec();
            s->spec.state = PluginState::Live;
            s->reportedLatency.store(client->latencySamples(), std::memory_order_release);
            s->live = client;
        }
    }
#endif

#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    if (!s->live && juceImpl && (spec.format == PluginFormat::AU || spec.format == PluginFormat::VST3)) {
        juce::PluginDescription pd;
        pd.pluginFormatName = spec.format == PluginFormat::AU ? "AudioUnit" : "VST3";
        pd.fileOrIdentifier = spec.bundlePath;
        pd.name = spec.name;
        pd.manufacturerName = spec.vendor;
        pd.isInstrument = spec.isInstrument;
        juce::String err;
        auto inst = juceImpl->formatManager.createPluginInstance(pd, sampleRate, maxBlock, err);
        if (inst) {
            auto wrap = std::make_shared<JuceHostImpl::JucePluginWrapper>(std::move(inst), spec);
            wrap->prepare(sampleRate, maxBlock);
            s->live = wrap;
            s->spec.state = PluginState::Live;
            s->reportedLatency.store(wrap->latencySamples(), std::memory_order_release);
        } else {
            s->spec.state = PluginState::Missing;
            s->spec.lastError = err.toStdString();
            if (errorOut) *errorOut = s->spec.lastError;
        }
    }
#endif

    {
        std::lock_guard<std::mutex> lock(mu);
        slots[slotId] = s;
    }
    return s;
}

std::shared_ptr<ExternalHostSlot> PluginHostManager::slot(const std::string& slotId) const {
    std::lock_guard<std::mutex> lock(mu);
    const auto it = slots.find(slotId);
    return it == slots.end() ? nullptr : it->second;
}

bool PluginHostManager::reloadSlot(const std::string& slotId, std::string* errorOut) {
    auto s = slot(slotId);
    if (!s) {
        if (errorOut) *errorOut = "Unknown plugin slot: " + slotId;
        return false;
    }
    const bool ok = s->reload();
    if (!ok && errorOut) *errorOut = s->spec.lastError.empty() ? "Reload failed" : s->spec.lastError;
    return ok;
}

bool PluginHostManager::openEditor(const std::string& slotId, std::string* errorOut) {
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    auto s = slot(slotId);
    if (!s || !s->live) {
        if (errorOut) *errorOut = "Slot has no live plugin";
        return false;
    }
    auto* wrap = dynamic_cast<JuceHostImpl::JucePluginWrapper*>(s->live.get());
    if (!wrap || !wrap->inst || !wrap->inst->hasEditor()) {
        if (errorOut) *errorOut = "Plugin has no native editor";
        return false;
    }
    if (auto* ed = wrap->inst->createEditorIfNeeded()) {
        auto win = std::make_unique<juce::DocumentWindow>(
            s->spec.name, juce::Colours::lightgrey, juce::DocumentWindow::closeButton);
        win->setUsingNativeTitleBar(true);
        win->setContentOwned(ed, true);
        win->centreWithSize(ed->getWidth(), ed->getHeight());
        win->setVisible(true);
        juceImpl->editors[slotId] = std::move(win);
        return true;
    }
#endif
    (void)slotId;
    if (errorOut) *errorOut = "Native plugin editor unavailable in this build";
    return false;
}

void PluginHostManager::closeEditor(const std::string& slotId) {
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    if (juceImpl) juceImpl->editors.erase(slotId);
#else
    (void)slotId;
#endif
}

Json PluginHostManager::callBridge(const std::string& cmd, const Json& args, bool& handled) {
    handled = true;
    if (cmd == "host.scanPlugins") {
        std::vector<std::string> dirs;
        if (args[0].isObject() && args[0]["dirs"].isArray()) {
            for (const auto& d : args[0]["dirs"].items()) if (d.isString()) dirs.push_back(d.str(""));
        }
        const auto list = scanDirectories(dirs);
        Json out = Json::array();
        for (const auto& e : list) {
            Json o = specToJson(e.spec);
            o.set("blacklisted", e.blacklisted);
            out.push(o);
        }
        return out;
    }
    if (cmd == "host.listPlugins") {
        const auto list = listPlugins();
        Json out = Json::array();
        for (const auto& e : list) {
            Json o = specToJson(e.spec);
            o.set("blacklisted", e.blacklisted);
            if (!e.reason.empty()) o.set("reason", e.reason);
            out.push(o);
        }
        return out;
    }
    if (cmd == "host.loadPlugin") {
        const Json& req = args[0];
        const std::string slotId = req["slotId"].str("default");
        const PluginSlotSpec spec = specFromJson(req);
        const double sr = req["sampleRate"].num(io.sampleRate);
        const int bs = req["maxBlock"].integer(io.bufferSize);
        std::string err;
        auto s = loadSlot(slotId, spec, sr, bs, &err);
        Json out = specToJson(s->spec);
        out.set("ok", s->live != nullptr && s->currentState() == PluginState::Live);
        out.set("slotId", slotId);
        if (!err.empty()) out.set("error", err);
        return out;
    }
    if (cmd == "host.openEditor") {
        const std::string slotId = args[0].isObject() ? args[0]["slotId"].str("") : args[0].str("");
        std::string err;
        const bool ok = openEditor(slotId, &err);
        Json out = Json::object();
        out.set("ok", ok);
        if (!err.empty()) out.set("error", err);
        return out;
    }
    if (cmd == "host.reloadPlugin") {
        const std::string slotId = args[0].isObject() ? args[0]["slotId"].str("") : args[0].str("");
        std::string err;
        const bool ok = reloadSlot(slotId, &err);
        Json out = Json::object();
        out.set("ok", ok);
        if (!err.empty()) out.set("error", err);
        return out;
    }
    if (cmd == "host.freezeTrack") {
        const int track = args[0].isObject() ? args[0]["track"].integer(0) : args[0].integer(0);
        Json out = Json::object();
        out.set("ok", false); // (nothing renders the stem yet)
        out.set("track", track);
        out.set("error", "Freezing a plug-in is not built yet");
        return out;
    }
    if (cmd == "io.devices") {
        Json out = Json::object();
        Json inputs = Json::array(), outputs = Json::array(), rates = Json::array(), buffers = Json::array();
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
        if (juceImpl) {
            for (auto* type : juceImpl->deviceManager.getAvailableDeviceTypes()) {
                type->scanForDevices();
                for (const auto& nm : type->getDeviceNames(true)) {
                    Json d = Json::object(); d.set("id", nm.toStdString()); d.set("name", nm.toStdString()); inputs.push(d);
                }
                for (const auto& nm : type->getDeviceNames(false)) {
                    Json d = Json::object(); d.set("id", nm.toStdString()); d.set("name", nm.toStdString()); outputs.push(d);
                }
            }
        }
#endif
        for (int r : { 44100, 48000, 88200, 96000 }) rates.push(r);
        for (int b : { 64, 128, 256, 512, 1024 }) buffers.push(b);
        out.set("inputs", inputs);
        out.set("outputs", outputs);
        out.set("sampleRates", rates);
        out.set("bufferSizes", buffers);
        out.set("config", ioMatrixToJson(io));
        return out;
    }
    if (cmd == "io.configure") {
        if (args[0].isObject()) {
            const IoMatrixConfig next = ioMatrixFromJson(args[0]);
            std::string why;
            if (!next.validate(&why)) {
                Json out = Json::object();
                out.set("ok", false);
                out.set("error", why);
                return out;
            }
            io = next;
        }
        Json out = Json::object();
        out.set("ok", true);
        out.set("config", ioMatrixToJson(io));
        return out;
    }
    if (cmd == "io.pingHardware") {
        const Json& req = args[0];
        const int sendBus = req.isObject() ? req["sendBus"].integer(0) : 0;
        const int returnBus = req.isObject() ? req["returnBus"].integer(0) : 0;
        // Native loopback ping uses actual audio device when running; offline fallback reports round-trip buffer latency.
        const int estSamples = std::max(0, req.isObject() && req["measuredSamples"].isNumber()
            ? req["measuredSamples"].integer(io.bufferSize * 2)
            : io.bufferSize * 2);
        Json out = Json::object();
        out.set("ok", true);
        out.set("sendBus", sendBus);
        out.set("returnBus", returnBus);
        out.set("latencySamples", estSamples);
        out.set("simulated", !(req.isObject() && req["measuredSamples"].isNumber())); // (two buffers, not a measurement)
        out.set("latencyMs", io.sampleRate > 0 ? (double(estSamples) * 1000.0 / io.sampleRate) : 0.0);
        return out;
    }
    handled = false;
    return Json();
}

} // namespace s88::host
