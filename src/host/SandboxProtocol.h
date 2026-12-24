// Out-of-process plugin sandbox IPC protocol (POSIX shared memory + AF_UNIX socket).
// Built even when -DS88_PLUGINS=OFF so s88-plugin-worker and s88host run anywhere on POSIX.
#pragma once
#include "../stellate88/ExternalNode.h"
#include <algorithm>
#include <atomic>
#include <cerrno>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#if defined(__unix__) || defined(__APPLE__)
#define S88_HAS_POSIX_IPC 1
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>
#else
#define S88_HAS_POSIX_IPC 0
#endif

namespace s88::host {

constexpr uint32_t kSandboxMagic = 0x53383850u; // "S88P"
constexpr uint32_t kShmMagic = 0x5338384Du;     // "S88M"
constexpr uint32_t kSandboxVersion = 1u;
constexpr uint32_t kShmMaxChannels = 4u;
constexpr uint32_t kShmMaxFrames = 4096u;
constexpr uint32_t kShmMaxMidi = 128u;

enum class SandboxMsgType : uint32_t {
    Hello = 1,
    HelloAck = 2,
    Ping = 3,
    Pong = 4,
    Scan = 10,
    ScanResult = 11,
    Load = 20,
    LoadAck = 21,
    Prepare = 22,
    PrepareAck = 23,
    Process = 24,
    ProcessAck = 25,
    Reset = 26,
    ResetAck = 27,
    SetParam = 30,
    GetParam = 31,
    ParamAck = 32,
    GetState = 33,
    StateAck = 34,
    SetState = 35,
    SetStateAck = 36,
    OpenEditor = 40,
    CloseEditor = 41,
    Shutdown = 50,
    Error = 99,
};

struct SandboxHeader {
    uint32_t magic = kSandboxMagic;
    uint32_t version = kSandboxVersion;
    uint32_t type = 0;
    uint32_t payloadBytes = 0;
    uint64_t seq = 0;
};

struct ShmAudioBlock {
    uint32_t magic = kShmMagic;
    uint32_t version = kSandboxVersion;
    uint32_t maxChannels = kShmMaxChannels;
    uint32_t maxFrames = kShmMaxFrames;
    uint32_t numIn = 2;
    uint32_t numOut = 2;
    uint32_t numFrames = 0;
    uint32_t sampleRateBits = 0;
    uint32_t latencySamples = 0;
    uint32_t midiCount = 0;
    std::atomic<uint32_t> state { 0 }; // 0=Idle, 1=HostReady, 2=WorkerDone, 3=Error
    ExternalMidiMsg midi[kShmMaxMidi] {};
    float in[kShmMaxChannels][kShmMaxFrames] {};
    float out[kShmMaxChannels][kShmMaxFrames] {};

    void setSampleRate(double sr) {
        const float f = float(sr);
        std::memcpy(&sampleRateBits, &f, sizeof(float));
    }
    double sampleRate() const {
        float f = 48000.f;
        std::memcpy(&f, &sampleRateBits, sizeof(float));
        return double(f);
    }
};

#if S88_HAS_POSIX_IPC

inline void disableSigPipe(int fd) {
#ifdef SO_NOSIGPIPE
    const int one = 1;
    setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof(one));
#else
    (void)fd;
#endif
}

inline bool sendAll(int fd, const void* data, size_t bytes) {
    const auto* p = static_cast<const uint8_t*>(data);
    size_t sent = 0;
    int flags = 0;
#ifdef MSG_NOSIGNAL
    flags |= MSG_NOSIGNAL;
#endif
    while (sent < bytes) {
        const ssize_t r = ::send(fd, p + sent, bytes - sent, flags);
        if (r > 0) { sent += size_t(r); continue; }
        if (r < 0 && errno == EINTR) continue;
        return false;
    }
    return true;
}

inline bool recvAll(int fd, void* data, size_t bytes) {
    auto* p = static_cast<uint8_t*>(data);
    size_t got = 0;
    while (got < bytes) {
        const ssize_t r = ::recv(fd, p + got, bytes - got, 0);
        if (r > 0) { got += size_t(r); continue; }
        if (r < 0 && errno == EINTR) continue;
        return false;
    }
    return true;
}

inline bool sendMsg(int fd, SandboxMsgType type, uint64_t seq, const void* payload, uint32_t payloadBytes) {
    SandboxHeader h;
    h.type = static_cast<uint32_t>(type);
    h.payloadBytes = payloadBytes;
    h.seq = seq;
    if (!sendAll(fd, &h, sizeof(h))) return false;
    if (payloadBytes > 0 && payload != nullptr) {
        return sendAll(fd, payload, payloadBytes);
    }
    return true;
}

inline bool sendMsg(int fd, SandboxMsgType type, uint64_t seq, const std::string& payload = {}) {
    return sendMsg(fd, type, seq, payload.data(), uint32_t(payload.size()));
}

inline bool recvMsg(int fd, SandboxHeader& outHeader, std::vector<uint8_t>& outPayload, uint32_t maxPayload = 16u * 1024u * 1024u) {
    if (!recvAll(fd, &outHeader, sizeof(outHeader))) return false;
    if (outHeader.magic != kSandboxMagic || outHeader.version != kSandboxVersion) return false;
    if (outHeader.payloadBytes > maxPayload) return false;
    outPayload.resize(outHeader.payloadBytes);
    if (outHeader.payloadBytes > 0) {
        if (!recvAll(fd, outPayload.data(), outHeader.payloadBytes)) return false;
    }
    return true;
}

inline std::string makeShortShmName(uint64_t seq) {
    // Keep strictly under macOS PSHMNAMLEN (31 chars including leading slash).
    return "/s88p_" + std::to_string(uint32_t(::getpid() % 100000)) + "_" + std::to_string(uint32_t(seq % 100000));
}

inline ShmAudioBlock* createShm(const std::string& name, int& outFd) {
    ::shm_unlink(name.c_str());
    outFd = ::shm_open(name.c_str(), O_CREAT | O_RDWR, 0600);
    if (outFd < 0) return nullptr;
    if (::ftruncate(outFd, off_t(sizeof(ShmAudioBlock))) != 0) {
        ::close(outFd);
        ::shm_unlink(name.c_str());
        outFd = -1;
        return nullptr;
    }
    void* ptr = ::mmap(nullptr, sizeof(ShmAudioBlock), PROT_READ | PROT_WRITE, MAP_SHARED, outFd, 0);
    if (ptr == MAP_FAILED) {
        ::close(outFd);
        ::shm_unlink(name.c_str());
        outFd = -1;
        return nullptr;
    }
    auto* blk = static_cast<ShmAudioBlock*>(ptr);
    std::memset(blk, 0, sizeof(ShmAudioBlock));
    blk->magic = kShmMagic;
    blk->version = kSandboxVersion;
    blk->maxChannels = kShmMaxChannels;
    blk->maxFrames = kShmMaxFrames;
    blk->state.store(0, std::memory_order_relaxed);
    return blk;
}

inline ShmAudioBlock* openShm(const std::string& name, int& outFd) {
    outFd = ::shm_open(name.c_str(), O_RDWR, 0600);
    if (outFd < 0) return nullptr;
    void* ptr = ::mmap(nullptr, sizeof(ShmAudioBlock), PROT_READ | PROT_WRITE, MAP_SHARED, outFd, 0);
    if (ptr == MAP_FAILED) {
        ::close(outFd);
        outFd = -1;
        return nullptr;
    }
    auto* blk = static_cast<ShmAudioBlock*>(ptr);
    if (blk->magic != kShmMagic || blk->version != kSandboxVersion) {
        ::munmap(ptr, sizeof(ShmAudioBlock));
        ::close(outFd);
        outFd = -1;
        return nullptr;
    }
    return blk;
}

inline void closeShm(ShmAudioBlock* blk, int fd, const std::string& name, bool unlinkName) {
    if (blk) ::munmap(blk, sizeof(ShmAudioBlock));
    if (fd >= 0) ::close(fd);
    if (unlinkName && !name.empty()) ::shm_unlink(name.c_str());
}

#endif // S88_HAS_POSIX_IPC

} // namespace s88::host
