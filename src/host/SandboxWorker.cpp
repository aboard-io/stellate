// Standalone out-of-process plugin sandbox worker executable (s88-plugin-worker).
// Communicates with the host over an AF_UNIX socket for control and POSIX shared memory
// for zero-copy planar audio exchange. If a hosted plugin crashes, only this process dies.
#include "ClapHost.h"
#include "SandboxProtocol.h"
#include "../stellate88/Json.h"
#include <algorithm>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

using namespace s88;
using namespace s88::host;

namespace {

// Built-in deterministic synthetic plugins used for --self-test and crash-isolation verification
// (works even with -DS88_PLUGINS=OFF and zero third-party bundles installed).
class BuiltinGainPlugin final : public ExternalPluginInstance {
public:
    explicit BuiltinGainPlugin(const std::string& id, bool crashMode, int fixedLatency)
        : isCrash(crashMode), fixedLat(fixedLatency) {
        info.pluginId = id;
        info.name = crashMode ? "Sandbox Crash Probe" : (fixedLatency > 0 ? "Sandbox Latency Probe" : "Sandbox Gain");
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
        if (isCrash && crashTrigger >= 0.5f) {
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

    int latencySamples() const override { return fixedLat > 0 ? fixedLat : dynamicLat; }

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
        if (id == 2 && isCrash) { crashTrigger = v; return true; }
        return false;
    }

    float getParam(uint32_t id) const override {
        if (id == 0) return std::clamp(gain * 0.5f, 0.f, 1.f);
        if (id == 1) return float(dynamicLat) / 65535.f;
        if (id == 2) return crashTrigger;
        return 0.f;
    }

    bool getState(std::vector<uint8_t>& out) const override {
        out.resize(12);
        std::memcpy(out.data(), &gain, 4);
        std::memcpy(out.data() + 4, &dynamicLat, 4);
        std::memcpy(out.data() + 8, &crashTrigger, 4);
        return true;
    }

    bool setState(const std::vector<uint8_t>& data) override {
        if (data.size() < 8) return false;
        std::memcpy(&gain, data.data(), 4);
        std::memcpy(&dynamicLat, data.data() + 4, 4);
        if (data.size() >= 12) std::memcpy(&crashTrigger, data.data() + 8, 4);
        info.reportedLatencySamples = latencySamples();
        return true;
    }

private:
    PluginSlotSpec info;
    bool isCrash = false;
    int fixedLat = 0;
    int dynamicLat = 0;
    float gain = 1.f;
    float crashTrigger = 0.f;
    double sampleRate = 48000.0;
    std::vector<float> delayBuf[2];
    size_t writePos = 0;
};

int runWorkerServer(const std::string& sockPath) {
#if !S88_HAS_POSIX_IPC
    (void)sockPath;
    std::fprintf(stderr, "s88-plugin-worker: POSIX IPC not available\n");
    return 1;
#else
    const int fd = ::socket(AF_UNIX, SOCK_STREAM, 0);
    if (fd < 0) return 2;
    disableSigPipe(fd);
    sockaddr_un addr {};
    addr.sun_family = AF_UNIX;
    if (sockPath.size() >= sizeof(addr.sun_path)) { ::close(fd); return 3; }
    std::strncpy(addr.sun_path, sockPath.c_str(), sizeof(addr.sun_path) - 1);
    if (::connect(fd, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) != 0) {
        ::close(fd);
        return 4;
    }

    ShmAudioBlock* shm = nullptr;
    int shmFd = -1;
    std::string shmName;
    std::shared_ptr<ExternalPluginInstance> plugin;

    SandboxHeader hdr {};
    std::vector<uint8_t> payload;
    bool running = true;

    while (running && recvMsg(fd, hdr, payload)) {
        const auto type = static_cast<SandboxMsgType>(hdr.type);
        const std::string body(payload.begin(), payload.end());
        switch (type) {
        case SandboxMsgType::Hello: {
            bool ok = false;
            const Json req = Json::parse(body, &ok);
            if (ok && req["shm"].isString()) {
                shmName = req["shm"].str("");
                shm = openShm(shmName, shmFd);
            }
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
                const auto found = clap::scanClapBundle(req["path"].str(""), &err);
                for (const auto& s : found) {
                    Json o = Json::object();
                    o.set("pluginId", s.pluginId);
                    o.set("name", s.name);
                    o.set("vendor", s.vendor);
                    o.set("bundlePath", s.bundlePath);
                    o.set("format", std::string(pluginFormatName(s.format)));
                    o.set("isInstrument", s.isInstrument);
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
            if (id == "builtin://gain") {
                plugin = std::make_shared<BuiltinGainPlugin>(id, false, 0);
            } else if (id == "builtin://latency") {
                plugin = std::make_shared<BuiltinGainPlugin>(id, false, 512);
            } else if (id == "builtin://crash") {
                plugin = std::make_shared<BuiltinGainPlugin>(id, true, 0);
            } else if (!path.empty()) {
                plugin = clap::loadClapPlugin(path, id, &err);
            } else {
                err = "Unknown plugin: " + id;
            }
            Json ack = Json::object();
            ack.set("ok", plugin != nullptr);
            if (plugin) {
                ack.set("name", plugin->spec().name);
                ack.set("vendor", plugin->spec().vendor);
                ack.set("format", std::string(pluginFormatName(plugin->spec().format)));
                ack.set("latency", plugin->latencySamples());
                ack.set("isInstrument", plugin->spec().isInstrument);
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
            if (plugin) plugin->prepare(sr, bs);
            Json ack = Json::object();
            ack.set("ok", plugin != nullptr);
            ack.set("latency", plugin ? plugin->latencySamples() : 0);
            sendMsg(fd, SandboxMsgType::PrepareAck, hdr.seq, ack.dump());
            break;
        }
        case SandboxMsgType::Process: {
            if (shm && plugin) {
                const int n = int(std::min<uint32_t>(shm->numFrames, kShmMaxFrames));
                const int nIn = int(std::min<uint32_t>(shm->numIn, kShmMaxChannels));
                const int nOut = int(std::min<uint32_t>(shm->numOut, kShmMaxChannels));
                float* inPtrs[kShmMaxChannels] = {};
                float* outPtrs[kShmMaxChannels] = {};
                for (int c = 0; c < kShmMaxChannels; ++c) {
                    inPtrs[c] = shm->in[c];
                    outPtrs[c] = shm->out[c];
                }
                const int mc = int(std::min<uint32_t>(shm->midiCount, kShmMaxMidi));
                plugin->process(inPtrs, nIn, outPtrs, nOut, n, shm->midi, mc);
                shm->latencySamples = uint32_t(std::max(0, plugin->latencySamples()));
                shm->state.store(2, std::memory_order_release);
            }
            const uint32_t lat = plugin ? uint32_t(std::max(0, plugin->latencySamples())) : 0u;
            sendMsg(fd, SandboxMsgType::ProcessAck, hdr.seq, &lat, sizeof(lat));
            break;
        }
        case SandboxMsgType::Reset:
            if (plugin) plugin->reset();
            sendMsg(fd, SandboxMsgType::ResetAck, hdr.seq);
            break;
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
        case SandboxMsgType::GetState: {
            std::vector<uint8_t> st;
            if (plugin) plugin->getState(st);
            sendMsg(fd, SandboxMsgType::StateAck, hdr.seq, st.data(), uint32_t(st.size()));
            break;
        }
        case SandboxMsgType::SetState: {
            const bool ok = plugin && plugin->setState(payload);
            const uint8_t b = ok ? 1 : 0;
            sendMsg(fd, SandboxMsgType::SetStateAck, hdr.seq, &b, 1);
            break;
        }
        case SandboxMsgType::Shutdown:
            running = false;
            break;
        default:
            sendMsg(fd, SandboxMsgType::Error, hdr.seq, "Unsupported message");
            break;
        }
    }

    plugin.reset();
    closeShm(shm, shmFd, shmName, false);
    ::close(fd);
    return 0;
#endif
}

int runSelfTest() {
    BuiltinGainPlugin gain("builtin://gain", false, 0);
    gain.prepare(48000.0, 256);
    gain.setParam(0, 0.25f); // 0.5x gain
    float inL[4] = { 1.f, -0.5f, 0.25f, 0.f };
    float outL[4] = {};
    float* inP[1] = { inL };
    float* outP[1] = { outL };
    gain.process(inP, 1, outP, 1, 4, nullptr, 0);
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

} // namespace

int main(int argc, char** argv) {
    for (int i = 1; i < argc; ++i) {
        const std::string arg = argv[i];
        if (arg == "--self-test") return runSelfTest();
        if (arg == "--scan" && i + 1 < argc) {
            std::string err;
            const auto list = clap::scanClapBundle(argv[i + 1], &err);
            Json out = Json::array();
            for (const auto& s : list) {
                Json o = Json::object();
                o.set("pluginId", s.pluginId);
                o.set("name", s.name);
                o.set("vendor", s.vendor);
                o.set("bundlePath", s.bundlePath);
                o.set("format", std::string(pluginFormatName(s.format)));
                o.set("isInstrument", s.isInstrument);
                out.push(o);
            }
            std::printf("%s\n", out.dump().c_str());
            return 0;
        }
        if (arg == "--socket" && i + 1 < argc) {
            return runWorkerServer(argv[i + 1]);
        }
    }
    std::fprintf(stderr, "Usage: s88-plugin-worker [--self-test | --scan <bundle.clap> | --socket <unix-path>]\n");
    return 1;
}
