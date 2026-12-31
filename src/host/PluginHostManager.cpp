#include "../stellate88/MidiQueue.h"
#include "PluginHostManager.h"
#include "ClapHost.h"
#include <algorithm>
#include <chrono>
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

std::string trackKey(int track) {
    return "t" + std::to_string(track);
}

std::string insertKey(const std::string& track, int slot) {
    return track + ".p" + std::to_string(slot);
}

std::string freezeTakeName(int track, int slot) {
    return "FREEZE T" + std::to_string(track + 1) + " S" + std::to_string(slot + 1);
}

namespace {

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

int64_t bundleMtime(const std::string& path) {
    std::error_code ec;
    const auto ft = fs::last_write_time(path, ec);
    if (ec) return 0;
    const auto sctp = std::chrono::time_point_cast<std::chrono::seconds>(
        ft - fs::file_time_type::clock::now() + std::chrono::system_clock::now());
    return int64_t(sctp.time_since_epoch().count());
}

Json specToJson(const PluginSlotSpec& s) {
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
    o.set("bypass", s.bypass);
    o.set("latencySamples", s.reportedLatencySamples);
    if (!s.stateRef.empty()) o.set("stateRef", s.stateRef);
    o.set("frozenMediaId", s.frozenMediaId);
    o.set("frozenName", s.frozenName);
    if (!s.frozenHash.empty()) o.set("frozenHash", s.frozenHash);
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
    s.fileOrIdentifier = j["fileOrIdentifier"].str("");
    s.uniqueId = j["uniqueId"].integer(0);
    s.deprecatedUid = j["deprecatedUid"].integer(0);
    s.format = pluginFormatFrom(j["format"].str("CLAP"));
    s.isInstrument = j["isInstrument"].num(0) != 0;
    s.bypass = j["bypass"].num(0) != 0;
    s.reportedLatencySamples = j["latencySamples"].integer(0);
    s.stateRef = j["stateRef"].str("");
    s.frozenMediaId = j["frozenMediaId"].integer(0);
    s.frozenName = j["frozenName"].str("");
    s.frozenHash = j["frozenHash"].str("");
    s.preferFreeze = j["preferFreeze"].num(0) != 0;
    return s;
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

#if S88_HAS_POSIX_IPC
// Runs `<workerExe> --scan <bundlePath>` in a short-lived child with a 15 s timeout.
bool runOutOfProcessScan(const std::string& workerExe, const std::string& bundlePath,
                         std::vector<PluginRegistryEntry>& out, bool& crashed, std::string& reason) {
    crashed = false;
    int pfd[2] = { -1, -1 };
    if (::pipe(pfd) != 0) {
        reason = "pipe() failed";
        return false;
    }
    const pid_t child = ::fork();
    if (child < 0) {
        ::close(pfd[0]);
        ::close(pfd[1]);
        reason = "fork() failed";
        return false;
    }
    if (child == 0) {
        ::close(pfd[0]);
        ::dup2(pfd[1], STDOUT_FILENO);
        ::close(pfd[1]);
        const char* argv[] = { workerExe.c_str(), "--scan", bundlePath.c_str(), nullptr };
        ::execv(workerExe.c_str(), const_cast<char* const*>(argv));
        ::_exit(127);
    }
    ::close(pfd[1]);
    setNonBlocking(pfd[0]);

    std::string stdoutBuf;
    const int64_t deadlineNs = monotonicNowNs() + 15000000000LL;
    bool timedOut = false;
    for (;;) {
        char chunk[4096];
        const ssize_t r = ::read(pfd[0], chunk, sizeof(chunk));
        if (r > 0) { stdoutBuf.append(chunk, size_t(r)); continue; }
        int st = 0;
        const pid_t w = ::waitpid(child, &st, WNOHANG);
        if (w == child) {
            while (true) {
                const ssize_t tail = ::read(pfd[0], chunk, sizeof(chunk));
                if (tail > 0) stdoutBuf.append(chunk, size_t(tail));
                else break;
            }
            ::close(pfd[0]);
            if (WIFSIGNALED(st) || (WIFEXITED(st) && WEXITSTATUS(st) != 0)) {
                crashed = true;
                reason = WIFSIGNALED(st) ? ("Scanner crashed (signal " + std::to_string(WTERMSIG(st)) + ")")
                                         : ("Scanner exited " + std::to_string(WEXITSTATUS(st)));
                return false;
            }
            break;
        }
        if (monotonicNowNs() >= deadlineNs) {
            timedOut = true;
            if (child > 0 && ::waitpid(child, &st, WNOHANG) == 0) {
                ::kill(child, SIGKILL);
                while (::waitpid(child, &st, 0) < 0 && errno == EINTR) {}
            }
            ::close(pfd[0]);
            break;
        }
        struct pollfd pf {};
        pf.fd = pfd[0];
        pf.events = POLLIN;
        ::poll(&pf, 1, 20);
    }
    if (timedOut) {
        crashed = true;
        reason = "Scanner timed out (15s)";
        return false;
    }
    bool ok = false;
    const Json arr = Json::parse(stdoutBuf, &ok);
    if (!ok || !arr.isArray()) {
        reason = "Malformed scanner output";
        return false;
    }
    const int64_t mt = bundleMtime(bundlePath);
    for (const auto& ej : arr.items()) {
        if (!ej.isObject()) continue;
        PluginRegistryEntry re;
        re.spec = specFromJson(ej);
        re.mtime = ej["mtime"].isNumber() ? int64_t(ej["mtime"].num(double(mt))) : mt;
        out.push_back(std::move(re));
    }
    return true;
}
#endif

} // namespace

// =============================================================================
// SandboxClientInstance (POSIX out-of-process worker with lock-free RT doorbell)
// =============================================================================
#if S88_HAS_POSIX_IPC

SandboxClientInstance::SandboxClientInstance(std::string workerExe, PluginSlotSpec spec)
    : workerPath(std::move(workerExe)), info(std::move(spec)) {
    state.store(PluginState::Loading, std::memory_order_release);
}

SandboxClientInstance::~SandboxClientInstance() {
    teardown();
}

void SandboxClientInstance::reapOrKillUnlocked(bool forceKill) {
    const int child = pid.load(std::memory_order_acquire);
    if (child <= 0) return;
    int st = 0;
    const pid_t w = ::waitpid(pid_t(child), &st, WNOHANG);
    if (w == pid_t(child) || (w < 0 && errno == ECHILD)) {
        pid.store(-1, std::memory_order_release);
        return;
    }
    if (!forceKill || w != 0) return;
    ::kill(pid_t(child), SIGKILL);
    while (::waitpid(pid_t(child), &st, 0) < 0 && errno == EINTR) {}
    pid.store(-1, std::memory_order_release);
}

void SandboxClientInstance::notifyWake(double graceMs) {
    const int64_t until = monotonicNowNs() + int64_t(std::max(0.0, graceMs) * 1e6);
    int64_t cur = wakeGraceUntilNs.load(std::memory_order_acquire);
    while (cur < until && !wakeGraceUntilNs.compare_exchange_weak(cur, until, std::memory_order_acq_rel)) {}
}

void SandboxClientInstance::killHungWorker() {
    std::lock_guard<std::mutex> lock(ipcMu);
    reapOrKillUnlocked(true);
    if (clientFd >= 0) { ::close(clientFd); clientFd = -1; }
    // The render in flight still owns the doorbells. Close them at teardown.
    killRequested.store(false, std::memory_order_release);
    state.store(PluginState::Crashed, std::memory_order_release);
    latency.store(0, std::memory_order_release);
    info.state = PluginState::Crashed;
    if (info.lastError.empty()) info.lastError = "Worker hung and was terminated";
}

void SandboxClientInstance::teardown() {
    std::lock_guard<std::mutex> lock(ipcMu);
    teardownUnlocked();
}

void SandboxClientInstance::teardownUnlocked() {
    if (shm) {
        shm->cmd = 3u;
        if (reqWriteFd >= 0) doorbellSignal(reqWriteFd);
#if !defined(__APPLE__)
        if (shm->usePosixSem) ::sem_post(&shm->reqSem);
#endif
    }
    if (clientFd >= 0) {
        sendMsg(clientFd, SandboxMsgType::Shutdown, seqCounter.fetch_add(1));
        ::close(clientFd);
        clientFd = -1;
    }
    if (reqWriteFd >= 0) { ::close(reqWriteFd); reqWriteFd = -1; }
    if (doneReadFd >= 0) { ::close(doneReadFd); doneReadFd = -1; }
    if (const int child = pid.load(std::memory_order_acquire); child > 0) {
        int status = 0;
        for (int tries = 0; tries < 20; ++tries) {
            const pid_t r = ::waitpid(pid_t(child), &status, WNOHANG);
            if (r == pid_t(child) || (r < 0 && errno == ECHILD)) {
                pid.store(-1, std::memory_order_release);
                break;
            }
            ::usleep(5000);
        }
        reapOrKillUnlocked(true);
    }
    closeShm(shm, shmFd, true);
    shm = nullptr;
    shmFd = -1;
    lastSentJob.store(0, std::memory_order_release);
    missCount.store(0, std::memory_order_release);
    lastCallbackNs.store(0, std::memory_order_release);
    wakeGraceUntilNs.store(0, std::memory_order_release);
    killRequested.store(false, std::memory_order_release);
}

void SandboxClientInstance::markCrashed(const std::string& reason) {
    state.store(PluginState::Crashed, std::memory_order_release);
    latency.store(0, std::memory_order_release);
    info.state = PluginState::Crashed;
    info.lastError = reason;
    if (clientFd >= 0) { ::close(clientFd); clientFd = -1; }
    // The render in flight still owns the doorbells. Close them at teardown.
    reapOrKillUnlocked(false);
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
    shm = createShm(shmFd);
    if (!shm) {
        info.lastError = "Failed to allocate POSIX shared memory";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    int control[2];
    if (::socketpair(AF_UNIX, SOCK_STREAM, 0, control) != 0) {
        if (errorOut) *errorOut = "Failed to create worker control pair";
        return false;
    }
    clientFd = control[0];
    disableSigPipe(clientFd);
    const std::string controlArg = std::to_string(control[1]);
    int reqPipe[2] = { -1, -1 };
    int donePipe[2] = { -1, -1 };
    if (::socketpair(AF_UNIX, SOCK_STREAM, 0, reqPipe) != 0 || ::socketpair(AF_UNIX, SOCK_STREAM, 0, donePipe) != 0) {
        ::close(control[1]);
        if (reqPipe[0] >= 0) { ::close(reqPipe[0]); ::close(reqPipe[1]); }
        if (donePipe[0] >= 0) { ::close(donePipe[0]); ::close(donePipe[1]); }
        info.lastError = "Failed to create RT doorbell sockets";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    disableSigPipe(reqPipe[0]); disableSigPipe(reqPipe[1]);
    disableSigPipe(donePipe[0]); disableSigPipe(donePipe[1]);

    const std::string reqArg = std::to_string(reqPipe[0]);
    const std::string doneArg = std::to_string(donePipe[1]);

    for (int fd : {clientFd, control[1], reqPipe[0], reqPipe[1], donePipe[0], donePipe[1]})
        ::fcntl(fd, F_SETFD, FD_CLOEXEC);
    const pid_t child = ::fork();
    if (child < 0) {
        ::close(control[1]);
        ::close(reqPipe[0]); ::close(reqPipe[1]);
        ::close(donePipe[0]); ::close(donePipe[1]);
        info.lastError = "fork() failed for plugin worker";
        state.store(PluginState::Crashed, std::memory_order_release);
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    if (child == 0) {
        for (int fd : {control[1], reqPipe[0], donePipe[1], shmFd})
            ::fcntl(fd, F_SETFD, 0);
        ::close(reqPipe[1]);
        ::close(donePipe[0]);
        const char* argv[] = {
            workerPath.c_str(),
            "--control-fd", controlArg.c_str(),
            "--req-fd", reqArg.c_str(),
            "--done-fd", doneArg.c_str(),
            nullptr
        };
        ::execv(workerPath.c_str(), const_cast<char* const*>(argv));
        ::_exit(127);
    }
    pid.store(int(child), std::memory_order_release);
    ::close(control[1]);
    ::close(reqPipe[0]);
    ::close(donePipe[1]);
    reqWriteFd = reqPipe[1];
    doneReadFd = donePipe[0];
    setNonBlocking(reqWriteFd);
    setNonBlocking(doneReadFd);

    const timeval timeout {15, 0};
    ::setsockopt(clientFd, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout));
    ::setsockopt(clientFd, SOL_SOCKET, SO_SNDTIMEO, &timeout, sizeof(timeout));
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    Json hello = Json::object();
    hello.set("shmFd", shmFd);
    if (!sendAndWait(SandboxMsgType::Hello, hello.dump(), ack, resp) || ack.type != uint32_t(SandboxMsgType::HelloAck) ||
        !Json::parse(std::string(resp.begin(), resp.end()))["ok"].integer()) {
        markCrashed("Hello handshake failed");
        if (errorOut) *errorOut = info.lastError;
        return false;
    }

    Json loadReq = Json::object();
    loadReq.set("pluginId", info.pluginId);
    loadReq.set("name", info.name);
    loadReq.set("vendor", info.vendor);
    loadReq.set("bundlePath", info.bundlePath);
    if (!info.fileOrIdentifier.empty()) loadReq.set("fileOrIdentifier", info.fileOrIdentifier);
    if (info.uniqueId != 0) loadReq.set("uniqueId", info.uniqueId);
    if (info.deprecatedUid != 0) loadReq.set("deprecatedUid", info.deprecatedUid);
    loadReq.set("format", std::string(pluginFormatName(info.format)));
    loadReq.set("isInstrument", info.isInstrument);
    if (!sendAndWait(SandboxMsgType::Load, loadReq.dump(), ack, resp) || ack.type != uint32_t(SandboxMsgType::LoadAck)) {
        markCrashed("Load IPC failed");
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    bool ok = false;
    const Json loadAck = Json::parse(std::string(resp.begin(), resp.end()), &ok);
    if (!ok || loadAck["ok"].num(0) == 0) {
        info.lastError = ok ? loadAck["error"].str("Plugin load refused") : "Bad LoadAck";
        state.store(PluginState::Missing, std::memory_order_release);
        teardownUnlocked();
        if (errorOut) *errorOut = info.lastError;
        return false;
    }
    if (loadAck["name"].isString()) info.name = loadAck["name"].str(info.name);
    if (loadAck["vendor"].isString()) info.vendor = loadAck["vendor"].str(info.vendor);
    if (loadAck["isInstrument"].isNumber()) info.isInstrument = loadAck["isInstrument"].num(0) != 0;
    editorAvailable.store(loadAck["hasEditor"].num(0) != 0, std::memory_order_release);
    latency.store(std::max(0, loadAck["latency"].integer(0)), std::memory_order_release);
    info.reportedLatencySamples = latency.load(std::memory_order_relaxed);
    info.state = PluginState::Live;
    info.lastError.clear();
    lastSentJob.store(0, std::memory_order_release);
    missCount.store(0, std::memory_order_release);
    killRequested.store(false, std::memory_order_release);
    state.store(PluginState::Live, std::memory_order_release);
    return true;
}

void SandboxClientInstance::prepare(double sampleRate, int maxBlock) {
    preparedSr.store(sampleRate, std::memory_order_release);
    preparedBlock = std::clamp(maxBlock, 16, int(kShmMaxFrames));
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return;
    Json req = Json::object();
    req.set("sampleRate", sampleRate);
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

void SandboxClientInstance::setNonRealtime(bool offline) {
    nonRealtime.store(offline, std::memory_order_release);
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return;
    const uint8_t flag = offline ? 1u : 0u;
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!sendAndWait(SandboxMsgType::SetNonRealtime, &flag, 1, ack, resp)) {
        markCrashed("Worker died during setNonRealtime");
    }
}

void SandboxClientInstance::process(float* const* inCh, int numIn,
                                    float* const* outCh, int numOut,
                                    int numSamples,
                                    const ExternalMidiMsg* midi, int numMidi) {
    ExternalProcessContext ctx {};
    ctx.midi = midi;
    ctx.numMidi = numMidi;
    processWithContext(inCh, numIn, outCh, numOut, numSamples, ctx);
}

// Lock-free, allocation-free audio-thread processing over ShmAudioBlock + RT doorbell.
void SandboxClientInstance::processWithContext(float* const* inCh, int numIn,
                                               float* const* outCh, int numOut,
                                               int numSamples,
                                               const ExternalProcessContext& ctx) {
    auto silence = [&]() {
        for (int c = 0; c < numOut; ++c) if (outCh && outCh[c]) std::fill_n(outCh[c], numSamples, 0.f);
    };
    if (numSamples <= 0) return;
    if (state.load(std::memory_order_acquire) != PluginState::Live) {
        silence();
        return;
    }
    ShmAudioBlock* blk = shm;
    const int wFd = reqWriteFd;
    const int rFd = doneReadFd;
    if (!blk || wFd < 0 || rFd < 0) {
        silence();
        return;
    }

    const bool offline = nonRealtime.load(std::memory_order_acquire);
    const double sr = preparedSr.load(std::memory_order_acquire);
    const double deadlineMs = rtDeadlineMs(numSamples, sr, offline);
    const int64_t nowNs = monotonicNowNs();
    const int64_t prevNs = lastCallbackNs.exchange(nowNs, std::memory_order_relaxed);
    // A long gap between callbacks (> 250 ms) indicates system sleep/wake or device stall.
    // Grant a 2 s wake grace window so healthy normal-priority workers are not killed on wake.
    if (!offline && prevNs > 0 && (nowNs - prevNs) > 250000000LL) {
        const int64_t graceEnd = nowNs + 2000000000LL;
        int64_t curGrace = wakeGraceUntilNs.load(std::memory_order_acquire);
        while (curGrace < graceEnd && !wakeGraceUntilNs.compare_exchange_weak(curGrace, graceEnd, std::memory_order_acq_rel)) {}
    }
    const auto inWakeGrace = [&]() {
        return !offline && monotonicNowNs() < wakeGraceUntilNs.load(std::memory_order_acquire);
    };

    // If a previous job is still running (hung/slow worker), do not overwrite ShmAudioBlock.
    const uint64_t prevJob = lastSentJob.load(std::memory_order_acquire);
    if (blk->doneSeq.load(std::memory_order_acquire) < prevJob) {
        const int waitRes = doorbellWait(rFd, deadlineMs);
        if (waitRes < 0) {
            state.store(PluginState::Crashed, std::memory_order_release);
            latency.store(0, std::memory_order_release);
            killRequested.store(true, std::memory_order_release);
            silence();
            return;
        }
        if (blk->doneSeq.load(std::memory_order_acquire) < prevJob) {
            if (!inWakeGrace()) {
                const uint32_t misses = missCount.fetch_add(1, std::memory_order_acq_rel) + 1;
                if (misses >= kMaxConsecutiveMisses) {
                    state.store(PluginState::Crashed, std::memory_order_release);
                    latency.store(0, std::memory_order_release);
                    killRequested.store(true, std::memory_order_release);
                }
            }
            silence();
            return;
        }
        missCount.store(0, std::memory_order_release);
        wakeGraceUntilNs.store(0, std::memory_order_release);
    }

    doorbellDrain(rFd);

    const int n = std::min(numSamples, int(kShmMaxFrames));
    const int nIn = std::clamp(numIn, 0, 2);
    const int nOut = std::clamp(numOut, 0, int(kShmMaxChannels));
    const bool hasSide = (ctx.sideL != nullptr);
    blk->numIn = uint32_t(hasSide ? 4 : nIn);
    blk->numOut = uint32_t(nOut);
    blk->numFrames = uint32_t(n);
    blk->setSampleRate(sr);
    blk->hasSidechain = hasSide ? 1u : 0u;
    blk->nonRealtime = offline ? 1u : 0u;
    blk->transport = ctx.transport;
    blk->cmd = 1u;

    int mc = 0;
    if (ctx.midi) for (int i = 0; i < ctx.numMidi; ++i) queueExternal(blk->midi, mc, ctx.midi[i]);
    blk->midiCount = uint32_t(mc);

    const int pc = std::clamp(ctx.numParams, 0, int(kShmMaxParams));
    blk->paramCount = uint32_t(pc);
    if (pc > 0 && ctx.params) std::memcpy(blk->params, ctx.params, size_t(pc) * sizeof(ExternalParamChange));

    for (int c = 0; c < nIn; ++c) {
        if (inCh && inCh[c]) std::memcpy(blk->in[c], inCh[c], size_t(n) * sizeof(float));
        else std::fill_n(blk->in[c], n, 0.f);
    }
    if (hasSide) {
        std::memcpy(blk->in[2], ctx.sideL, size_t(n) * sizeof(float));
        std::memcpy(blk->in[3], ctx.sideR ? ctx.sideR : ctx.sideL, size_t(n) * sizeof(float));
    }

    const uint64_t nextJob = prevJob + 1;
    lastSentJob.store(nextJob, std::memory_order_release);
    blk->state.store(1u, std::memory_order_release);
    blk->jobSeq.store(nextJob, std::memory_order_release);

    bool signaled = false;
#if !defined(__APPLE__)
    if (blk->usePosixSem) signaled = (::sem_post(&blk->reqSem) == 0);
    else
#endif
    signaled = doorbellSignal(wFd);
    if (!signaled) {
        state.store(PluginState::Crashed, std::memory_order_release);
        latency.store(0, std::memory_order_release);
        killRequested.store(true, std::memory_order_release);
        silence();
        return;
    }

    int waitRes = 0;
#if !defined(__APPLE__)
    if (blk->usePosixSem) {
        struct timespec ts {};
        ::clock_gettime(CLOCK_REALTIME, &ts);
        const int64_t ns = int64_t(deadlineMs * 1e6);
        ts.tv_sec += ns / 1000000000LL;
        ts.tv_nsec += ns % 1000000000LL;
        if (ts.tv_nsec >= 1000000000L) { ts.tv_sec += 1; ts.tv_nsec -= 1000000000L; }
        waitRes = (::sem_timedwait(&blk->doneSem, &ts) == 0) ? 1 : (errno == ETIMEDOUT ? 0 : -1);
    } else
#endif
    waitRes = doorbellWait(rFd, deadlineMs);

    if (waitRes < 0) {
        state.store(PluginState::Crashed, std::memory_order_release);
        latency.store(0, std::memory_order_release);
        killRequested.store(true, std::memory_order_release);
        silence();
        return;
    }
    if (waitRes == 0 || blk->doneSeq.load(std::memory_order_acquire) < nextJob) {
        // Never call waitpid on the audio thread: worker death closes doneReadFd (waitRes < 0)
        // and hung workers are reaped/killed off the audio thread via reapHungWorkers().
        if (offline) {
            state.store(PluginState::Crashed, std::memory_order_release);
            latency.store(0, std::memory_order_release);
            killRequested.store(true, std::memory_order_release);
        } else if (!inWakeGrace()) {
            const uint32_t misses = missCount.fetch_add(1, std::memory_order_acq_rel) + 1;
            if (misses >= kMaxConsecutiveMisses) {
                state.store(PluginState::Crashed, std::memory_order_release);
                latency.store(0, std::memory_order_release);
                killRequested.store(true, std::memory_order_release);
            }
        }
        silence();
        return;
    }

    missCount.store(0, std::memory_order_release);
    wakeGraceUntilNs.store(0, std::memory_order_release);
    latency.store(int(blk->latencySamples.load(std::memory_order_acquire)), std::memory_order_release);
    for (int c = 0; c < nOut; ++c) {
        if (outCh && outCh[c]) std::memcpy(outCh[c], blk->out[c], size_t(n) * sizeof(float));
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

std::vector<PluginParamDesc> SandboxClientInstance::parameters() const {
    std::vector<PluginParamDesc> out;
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return out;
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!const_cast<SandboxClientInstance*>(this)->sendAndWait(SandboxMsgType::GetParams, "", ack, resp)) return out;
    bool ok = false;
    const Json arr = Json::parse(std::string(resp.begin(), resp.end()), &ok);
    if (!ok || !arr.isArray()) return out;
    for (const auto& j : arr.items()) {
        if (!j.isObject()) continue;
        PluginParamDesc p;
        p.id = uint32_t(std::max(0.0, j["id"].num(0.0)));
        p.name = j["name"].str("");
        p.minVal = float(j["min"].num(0.0));
        p.maxVal = float(j["max"].num(1.0));
        p.defVal = float(j["default"].num(0.0));
        p.value = float(j["value"].num(0.0));
        p.unit = j["unit"].str("");
        p.steps = j["steps"].integer(0);
        p.automatable = j["automatable"].num(1) != 0;
        p.displayText = j["displayText"].str("");
        out.push_back(std::move(p));
    }
    return out;
}

std::string SandboxClientInstance::paramDisplayText(uint32_t id) const {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return {};
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!const_cast<SandboxClientInstance*>(this)->sendAndWait(SandboxMsgType::GetParamText, &id, 4, ack, resp)) return {};
    return std::string(resp.begin(), resp.end());
}

bool SandboxClientInstance::getState(std::vector<uint8_t>& out) const {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) {
        out = cachedState;
        return !cachedState.empty();
    }
    auto* self = const_cast<SandboxClientInstance*>(this);
    std::vector<uint8_t> assembled;
    uint32_t offset = 0;
    for (;;) {
        uint32_t req[2] = { offset, kSandboxStateChunkBytes };
        SandboxHeader ack {};
        std::vector<uint8_t> resp;
        if (!self->sendAndWait(SandboxMsgType::GetStateChunk, req, sizeof(req), ack, resp) ||
            ack.type != uint32_t(SandboxMsgType::StateChunkAck) || resp.size() < 12) {
            self->info.lastError = "Could not read plug-in state; keeping last known state";
            out = cachedState;
            return false;
        }
        uint32_t total = 0, gotOff = 0, status = 0;
        std::memcpy(&total, resp.data(), 4);
        std::memcpy(&gotOff, resp.data() + 4, 4);
        std::memcpy(&status, resp.data() + 8, 4);
        if (status == 1u) {
            self->info.lastError = "Plug-in state exceeds 64 MiB limit (" + std::to_string(total) + " bytes); keeping last known state";
            out = cachedState;
            return false;
        }
        if (status != 0u || total > kSandboxMaxStateBytes || gotOff != offset) {
            self->info.lastError = "Plug-in refused state read; keeping last known state";
            out = cachedState;
            return false;
        }
        if (offset == 0) assembled.reserve(total);
        const size_t chunkLen = resp.size() - 12;
        if (chunkLen > 0) assembled.insert(assembled.end(), resp.begin() + 12, resp.end());
        offset += uint32_t(chunkLen);
        if (offset >= total || chunkLen == 0) break;
    }
    out = std::move(assembled);
    self->cachedState = out;
    return true;
}

bool SandboxClientInstance::setState(const std::vector<uint8_t>& data) {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (data.size() > kSandboxMaxStateBytes) {
        info.lastError = "Plug-in state too large (" + std::to_string(data.size()) +
            " bytes; limit is 64 MiB); keeping previous state";
        return false;
    }
    if (data.empty()) {
        cachedState.clear();
        return true;
    }
    if (state.load(std::memory_order_acquire) != PluginState::Live) {
        cachedState = data;
        return false;
    }
    if (data.size() <= kSandboxStateChunkBytes) {
        SandboxHeader ack {};
        std::vector<uint8_t> resp;
        if (!sendAndWait(SandboxMsgType::SetState, data.data(), uint32_t(data.size()), ack, resp)) {
            markCrashed("Worker died during setState");
            return false;
        }
        const bool ok = !resp.empty() && resp[0] == 1u;
        if (ok) cachedState = data;
        else info.lastError = "Plug-in refused state; keeping previous state";
        return ok;
    }
    // Send large states in 1 MiB chunks so payloads > 16 MiB never exceed kSandboxMaxMsgBytes.
    const uint32_t total = uint32_t(data.size());
    std::vector<uint8_t> packet;
    for (uint32_t off = 0; off < total; off += kSandboxStateChunkBytes) {
        const uint32_t len = std::min<uint32_t>(kSandboxStateChunkBytes, total - off);
        const uint32_t flags = (off + len >= total) ? 1u : 0u;
        packet.resize(12 + len);
        std::memcpy(packet.data(), &total, 4);
        std::memcpy(packet.data() + 4, &off, 4);
        std::memcpy(packet.data() + 8, &flags, 4);
        std::memcpy(packet.data() + 12, data.data() + off, len);
        SandboxHeader ack {};
        std::vector<uint8_t> resp;
        if (!sendAndWait(SandboxMsgType::SetStateChunk, packet.data(), uint32_t(packet.size()), ack, resp)) {
            markCrashed("Worker died during chunked setState");
            return false;
        }
        const uint8_t st = resp.empty() ? 0u : resp[0];
        if (st == 2u) {
            info.lastError = "Plug-in state exceeds 64 MiB limit; keeping previous state";
            return false;
        }
        if (st != 1u) {
            info.lastError = "Plug-in refused state chunk; keeping previous state";
            return false;
        }
    }
    cachedState = data;
    return true;
}

bool SandboxClientInstance::popTouch(uint32_t& id) {
    const uint64_t event = shm ? shm->touch.exchange(0) : 0;
    id = uint32_t(event);
    return event != 0;
}

bool SandboxClientInstance::popGestureEnd(uint32_t& id, float& value) {
    return shm && shm->popGesture(id, value);
}

bool SandboxClientInstance::openEditor() {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return false;
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    if (!sendAndWait(SandboxMsgType::OpenEditor, "", ack, resp)) return false;
    bool ok = false;
    const Json j = Json::parse(std::string(resp.begin(), resp.end()), &ok);
    return ok && j["ok"].num(0) != 0;
}

void SandboxClientInstance::closeEditor() {
    std::lock_guard<std::mutex> lock(ipcMu);
    if (state.load(std::memory_order_acquire) != PluginState::Live) return;
    SandboxHeader ack {};
    std::vector<uint8_t> resp;
    sendAndWait(SandboxMsgType::CloseEditor, "", ack, resp);
}

bool SandboxClientInstance::reload() {
    std::string err;
    if (!startAndLoad(&err)) return false;
    prepare(preparedSr.load(std::memory_order_acquire), preparedBlock);
    if (!cachedState.empty()) setState(cachedState);
    return state.load(std::memory_order_acquire) == PluginState::Live;
}

#endif // S88_HAS_POSIX_IPC

// =============================================================================
// JUCE Device Manager helper (VST3/AU plugins execute out-of-process via worker!)
// =============================================================================
struct PluginHostManager::JuceHostImpl {
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    juce::AudioDeviceManager deviceManager;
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

std::vector<std::string> PluginHostManager::defaultPluginDirectories() {
    std::vector<std::string> dirs = defaultClapDirectories();
#if defined(__APPLE__)
    dirs.push_back("/Library/Audio/Plug-Ins/VST3");
    dirs.push_back("/Library/Audio/Plug-Ins/Components");
    if (const char* home = std::getenv("HOME"); home && home[0]) {
        dirs.push_back(std::string(home) + "/Library/Audio/Plug-Ins/VST3");
        dirs.push_back(std::string(home) + "/Library/Audio/Plug-Ins/Components");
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
        e.mtime = int64_t(ej["mtime"].num(0.0));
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
        o.set("mtime", double(e.mtime));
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
    auto scanList = dirs.empty() ? defaultPluginDirectories() : dirs;
    std::string wpath;
    std::vector<PluginRegistryEntry> cached;
    {
        std::lock_guard<std::mutex> lock(mu);
        wpath = workerExe;
        cached = registry;
    }
    auto findCached = [&](const std::string& bundlePath, int64_t mt, bool& hitBlacklisted) -> std::vector<PluginRegistryEntry> {
        std::vector<PluginRegistryEntry> res;
        hitBlacklisted = false;
        for (const auto& e : cached) {
            if (e.spec.bundlePath == bundlePath && e.mtime == mt) {
                if (e.blacklisted) hitBlacklisted = true;
                res.push_back(e);
            }
        }
        return res;
    };

    std::vector<std::string> seenBundles;
    auto isUnderRoot = [](const std::string& file, const std::string& root) -> bool {
        if (file.empty() || root.empty()) return false;
        std::error_code ec;
        const fs::path fp = fs::weakly_canonical(file, ec);
        const fs::path rp = fs::weakly_canonical(root, ec);
        if (ec) return file.rfind(root, 0) == 0;
        const std::string fsStr = fp.string();
        const std::string rsStr = rp.string();
        if (fsStr == rsStr) return true;
        return fsStr.size() > rsStr.size() && fsStr.rfind(rsStr, 0) == 0 && fsStr[rsStr.size()] == '/';
    };

    for (const auto& dir : scanList) {
        std::error_code ec;
        if (!fs::exists(dir, ec) || !fs::is_directory(dir, ec)) continue;
        fs::recursive_directory_iterator it(dir, fs::directory_options::skip_permission_denied, ec);
        fs::recursive_directory_iterator end;
        for (; !ec && it != end; it.increment(ec)) {
            const auto& entry = *it;
            const std::string ext = entry.path().extension().string();
            const bool isBundle = (ext == ".clap" || ext == ".vst3" || ext == ".component");
            if (isBundle || ext == ".app") it.disable_recursion_pending();
            if (!isBundle) continue;
            const std::string p = entry.path().string();
            seenBundles.push_back(p);
            const int64_t mt = bundleMtime(p);
            bool hitBl = false;
            auto prev = findCached(p, mt, hitBl);
            if (!prev.empty()) {
                for (auto& e : prev) found.push_back(std::move(e));
                continue;
            }
#if S88_HAS_POSIX_IPC
            if (!wpath.empty() && fs::exists(wpath, ec)) {
                std::vector<PluginRegistryEntry> scanned;
                bool crashed = false;
                std::string reason;
                if (runOutOfProcessScan(wpath, p, scanned, crashed, reason)) {
                    for (auto& e : scanned) found.push_back(std::move(e));
                } else if (crashed) {
                    PluginRegistryEntry bl;
                    bl.spec.pluginId = p;
                    bl.spec.name = entry.path().stem().string();
                    bl.spec.bundlePath = p;
                    bl.spec.format = ext == ".component" ? PluginFormat::AU : (ext == ".vst3" ? PluginFormat::VST3 : PluginFormat::CLAP);
                    bl.spec.state = PluginState::Crashed;
                    bl.blacklisted = true;
                    bl.reason = reason;
                    bl.mtime = mt;
                    found.push_back(std::move(bl));
                }
                continue;
            }
#endif
            if (ext == ".clap") {
                std::string err;
                const auto descs = clap::scanClapBundle(p, &err);
                for (const auto& d : descs) {
                    PluginRegistryEntry re;
                    re.spec = d;
                    re.mtime = mt;
                    found.push_back(std::move(re));
                }
            }
        }
    }
    {
        std::lock_guard<std::mutex> lock(mu);
        // Prune removed bundles within scanned directories (or gone from disk on full scan).
        registry.erase(std::remove_if(registry.begin(), registry.end(), [&](const PluginRegistryEntry& e) {
            if (e.spec.bundlePath.empty()) return false;
            const bool seen = std::find(seenBundles.begin(), seenBundles.end(), e.spec.bundlePath) != seenBundles.end();
            if (seen) return false;
            for (const auto& root : scanList) {
                if (isUnderRoot(e.spec.bundlePath, root)) return true;
            }
            if (dirs.empty()) {
                std::error_code ec;
                return !fs::exists(e.spec.bundlePath, ec);
            }
            return false;
        }), registry.end());

        for (auto& nf : found) {
            bool merged = false;
            for (auto& existing : registry) {
                const bool sameId = existing.spec.pluginId == nf.spec.pluginId &&
                    existing.spec.format == nf.spec.format &&
                    existing.spec.uniqueId == nf.spec.uniqueId;
                if (sameId) {
                    existing.spec = nf.spec;
                    existing.mtime = nf.mtime;
                    existing.blacklisted = nf.blacklisted;
                    existing.reason = nf.reason;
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

Json PluginHostManager::scanDirectoriesJson(const std::vector<std::string>& dirs) {
    const auto list = scanDirectories(dirs);
    Json out = Json::array();
    for (const auto& e : list) {
        Json o = specToJson(e.spec);
        o.set("blacklisted", e.blacklisted);
        if (!e.reason.empty()) o.set("reason", e.reason);
        out.push(o);
    }
    return out;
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
        std::lock_guard<std::mutex> lock(mu);
        slots[slotId] = s;
        return s;
    }

#if S88_HAS_POSIX_IPC
    std::string wpath;
    {
        std::lock_guard<std::mutex> lock(mu);
        wpath = workerExe;
    }
    if (!wpath.empty()) {
        auto client = std::make_shared<SandboxClientInstance>(wpath, spec);
        if (!client->startAndLoad(errorOut)) {
            s->spec.state = client->health();
            s->spec.lastError = client->spec().lastError;
            s->crashed.store(client->health() == PluginState::Crashed, std::memory_order_release);
        } else {
            client->prepare(sampleRate, maxBlock);
            if (!spec.stateBlob.empty()) client->setState(spec.stateBlob);
            s->spec = client->spec();
            s->spec.stateRef = spec.stateRef;
            s->spec.frozenMediaId = spec.frozenMediaId;
            s->spec.frozenName = spec.frozenName;
            s->spec.frozenHash = spec.frozenHash;
            s->spec.preferFreeze = spec.preferFreeze;
            s->spec.macros = spec.macros;
            s->spec.macroNames = spec.macroNames;
            s->spec.macroMap = spec.macroMap;
            s->spec.state = PluginState::Live;
            s->reportedLatency.store(client->latencySamples(), std::memory_order_release);
            s->live = client;
        }
    } else {
        s->spec.state = PluginState::Missing;
        s->spec.lastError = "Worker executable path not configured";
        if (errorOut) *errorOut = s->spec.lastError;
    }
#else
    (void)sampleRate; (void)maxBlock;
    s->spec.state = PluginState::Missing;
    s->spec.lastError = "Out-of-process hosting unavailable on this platform";
    if (errorOut) *errorOut = s->spec.lastError;
#endif

    {
        std::lock_guard<std::mutex> lock(mu);
        slots[slotId] = s;
    }
    return s;
}

namespace {
void controls(ExternalPluginInstance& live, const PluginSlotSpec& spec, const PluginSlotSpec* old) {
    // When undoing back to an empty/absent param entry, restore the plug-in's default value.
    if (old) {
        std::vector<PluginParamDesc> descs;
        bool loadedDescs = false;
        for (const auto& prevKv : old->params) {
            const bool stillSet = std::any_of(spec.params.begin(), spec.params.end(),
                [&](const auto& cur) { return cur.first == prevKv.first; });
            if (stillSet) continue;
            if (!loadedDescs) { descs = live.parameters(); loadedDescs = true; }
            for (const auto& d : descs) {
                if (d.id == prevKv.first) { live.setParam(d.id, d.defVal); break; }
            }
        }
    }
    for (const auto& kv : spec.params)
        if (!old || std::find(old->params.begin(), old->params.end(), kv) == old->params.end())
            live.setParam(kv.first, kv.second);
    for (size_t i = 0; i < spec.macros.size(); ++i) {
        const auto& binding = spec.macroMap[i];
        if (!binding.bound) continue;
        if (old) {
            const auto& prev = old->macroMap[i];
            if (prev.bound && prev.paramId == binding.paramId && prev.lo == binding.lo &&
                prev.hi == binding.hi && old->macros[i] == spec.macros[i]) continue;
        }
        live.setParam(binding.paramId, binding.lo + spec.macros[i] * (binding.hi - binding.lo));
    }
}
}

std::shared_ptr<ExternalHostSlot> PluginHostManager::resolve(const std::string& id,
        const PluginSlotSpec& spec, double sr, int block) {
    auto old = slot(id);
    if (!old || old->spec.pluginId != spec.pluginId || old->spec.format != spec.format ||
        old->spec.bundlePath != spec.bundlePath || old->spec.fileOrIdentifier != spec.fileOrIdentifier ||
        old->spec.uniqueId != spec.uniqueId || old->spec.stateRef != spec.stateRef) {
        auto next = loadSlot(id, spec, sr, block);
        if (next->live && spec.stateBlob.empty()) controls(*next->live, spec, nullptr);
        return next;
    }
    auto next = std::make_shared<ExternalHostSlot>();
    next->spec = spec;
    next->live = old->live;
    next->crashed.store(old->crashed.load());
    next->reportedLatency.store(old->reportedLatency.load());
    if (next->live && next->live->health() == PluginState::Live)
        controls(*next->live, spec, &old->spec);
    std::lock_guard<std::mutex> lock(mu);
    slots[id] = next;
    return next;
}

// Control thread only. A crash remains reportable after the worker has been reaped.
std::vector<Json> PluginHostManager::events() {
    std::vector<Json> out;
    for (const auto& kv : allSlots()) {
        const auto& s = *kv.second;
        if (s.crashed.load() || (s.live && s.live->health() == PluginState::Crashed)) {
            auto it = notified.find(kv.first);
            if (it != notified.end() && it->second.lock() == s.live) continue;
            notified[kv.first] = s.live;
            Json ev = Json::object();
            ev.set("type", "crashed");
            ev.set("state", "Crashed");
            ev.set("error", s.live ? s.live->spec().lastError : s.spec.lastError);
            ev.set("slotId", kv.first);
            out.push_back(std::move(ev));
            continue;
        }
        notified.erase(kv.first);
        if (!s.live) continue;
        std::vector<PluginParamDesc> cachedParams;
        auto paramName = [&](uint32_t id) -> std::string {
            if (cachedParams.empty()) cachedParams = s.live->parameters();
            for (const auto& p : cachedParams) if (p.id == id) return p.name;
            return {};
        };
        uint32_t id = 0;
        if (s.live->popTouch(id)) {
            Json ev = Json::object();
            ev.set("type", "paramTouched");
            ev.set("paramId", double(id));
            if (const auto nm = paramName(id); !nm.empty()) ev.set("name", nm);
            ev.set("slotId", kv.first);
            out.push_back(std::move(ev));
        }
        float val = 0.f;
        while (s.live->popGestureEnd(id, val)) {
            Json ev = Json::object();
            ev.set("type", "paramCommit");
            ev.set("paramId", double(id));
            ev.set("value", double(val));
            if (const auto nm = paramName(id); !nm.empty()) ev.set("name", nm);
            ev.set("slotId", kv.first);
            out.push_back(std::move(ev));
        }
    }
    return out;
}

void PluginHostManager::removeSlot(const std::string& slotId) {
    std::lock_guard<std::mutex> lock(mu);
    notified.erase(slotId);
    slots.erase(slotId);
}

std::shared_ptr<ExternalHostSlot> PluginHostManager::slot(const std::string& slotId) const {
    std::lock_guard<std::mutex> lock(mu);
    const auto it = slots.find(slotId);
    return it == slots.end() ? nullptr : it->second;
}

std::vector<std::pair<std::string, std::shared_ptr<ExternalHostSlot>>> PluginHostManager::allSlots() const {
    std::lock_guard<std::mutex> lock(mu);
    return { slots.begin(), slots.end() };
}

void PluginHostManager::reapHungWorkers() {
#if S88_HAS_POSIX_IPC
    for (auto& kv : allSlots()) {
        auto& s = kv.second;
        if (!s || !s->live) continue;
        if (s->needsKill.exchange(false, std::memory_order_acq_rel) || s->live->needsWorkerKill()) {
            if (auto* sc = dynamic_cast<SandboxClientInstance*>(s->live.get())) {
                sc->killHungWorker();
            }
            s->crashed.store(true, std::memory_order_release);
            s->reportedLatency.store(0, std::memory_order_release);
        }
    }
#endif
}

void PluginHostManager::notifySystemWake(double graceMs) {
#if S88_HAS_POSIX_IPC
    for (auto& kv : allSlots()) {
        if (!kv.second || !kv.second->live) continue;
        if (auto* sc = dynamic_cast<SandboxClientInstance*>(kv.second->live.get())) {
            sc->notifyWake(graceMs);
        }
    }
#else
    (void)graceMs;
#endif
}

bool PluginHostManager::reloadSlot(const std::string& slotId, std::string* errorOut) {
    auto s = slot(slotId);
    if (!s) {
        if (errorOut) *errorOut = "Unknown plugin slot: " + slotId;
        return false;
    }
    // getState also returns the last successful capture after a crash. Do not
    // overwrite that editor state with the older blob from the song.
    std::vector<uint8_t> latest;
    if (s->live && s->live->getState(latest) && !latest.empty()) s->spec.stateBlob = std::move(latest);
    const bool ok = s->reload();
    if (ok) {
        notified.erase(slotId);
        if (s->spec.stateBlob.empty()) controls(*s->live, s->spec, nullptr);
    }
    if (!ok && errorOut) *errorOut = s->spec.lastError.empty() ? "Reload failed" : s->spec.lastError;
    return ok;
}

bool PluginHostManager::openEditor(const std::string& slotId, std::string* errorOut) {
    auto s = slot(slotId);
    if (!s || !s->live) {
        if (errorOut) *errorOut = "Slot has no live plugin";
        return false;
    }
    if (s->live->openEditor()) return true;
    if (errorOut) *errorOut = "Native plugin editor unavailable in this build";
    return false;
}

void PluginHostManager::closeEditor(const std::string& slotId) {
    if (auto s = slot(slotId); s && s->live) s->live->closeEditor();
}

Json PluginHostManager::callBridge(const std::string& cmd, const Json& args, bool& handled) {
    handled = true;
    if (cmd == "host.scanPlugins") {
        std::vector<std::string> dirs;
        if (args[0].isObject() && args[0]["dirs"].isArray()) {
            for (const auto& d : args[0]["dirs"].items()) if (d.isString()) dirs.push_back(d.str(""));
        }
        return scanDirectoriesJson(dirs);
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
        if (s->live) out.set("params", paramsToJson(s->live->parameters()));
        if (!err.empty()) out.set("error", err);
        return out;
    }
    if (cmd == "host.getParams") {
        const std::string slotId = args[0].isObject() ? args[0]["slotId"].str("") : args[0].str("");
        auto s = slot(slotId);
        Json out = Json::array();
        if (s && s->live) out = paramsToJson(s->live->parameters());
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
    if (cmd == "host.closeEditor") {
        const std::string slotId = args[0].isObject() ? args[0]["slotId"].str("") : args[0].str("");
        closeEditor(slotId);
        Json out = Json::object();
        out.set("ok", true);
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
        out.set("ok", false);
        out.set("track", track);
        out.set("error", "Use host.freezeSlot in standalone app");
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
        const int estSamples = std::max(0, req.isObject() && req["measuredSamples"].isNumber()
            ? req["measuredSamples"].integer(io.bufferSize * 2)
            : io.bufferSize * 2);
        Json out = Json::object();
        out.set("ok", true);
        out.set("sendBus", sendBus);
        out.set("returnBus", returnBus);
        out.set("latencySamples", estSamples);
        out.set("simulated", !(req.isObject() && req["measuredSamples"].isNumber()));
        out.set("latencyMs", io.sampleRate > 0 ? (double(estSamples) * 1000.0 / io.sampleRate) : 0.0);
        return out;
    }
    handled = false;
    return Json();
}

} // namespace s88::host
