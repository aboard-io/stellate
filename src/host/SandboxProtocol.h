// Out-of-process plugin sandbox IPC protocol (POSIX shared memory + lock-free RT doorbell + AF_UNIX control).
// Built even when -DS88_PLUGINS=OFF so s88-plugin-worker and s88host run anywhere on POSIX.
#pragma once
#include "../stellate88/ExternalNode.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cerrno>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <string>
#include <time.h>
#include <vector>

#if defined(__unix__) || defined(__APPLE__)
#define S88_HAS_POSIX_IPC 1
#include <fcntl.h>
#include <poll.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>
#if defined(__APPLE__)
#include <mach/mach.h>
#include <mach/mach_init.h>
#include <mach/semaphore.h>
#include <mach/task.h>
#else
#include <semaphore.h>
#endif
#else
#define S88_HAS_POSIX_IPC 0
#endif

namespace s88::host {

constexpr uint32_t kSandboxMagic = 0x53383850u; // "S88P"
constexpr uint32_t kShmMagic = 0x5338384Du;     // "S88M"
constexpr uint32_t kSandboxVersion = 3u;
constexpr uint32_t kShmMaxChannels = 4u;
constexpr uint32_t kShmMaxFrames = 4096u;
constexpr uint32_t kShmMaxMidi = 256u;
constexpr uint32_t kShmMaxParams = 64u;
constexpr uint32_t kShmMaxGestures = 32u;
constexpr uint32_t kMaxConsecutiveMisses = 3u;
constexpr uint32_t kSandboxMaxMsgBytes = 16u * 1024u * 1024u;
constexpr uint32_t kSandboxStateChunkBytes = 1024u * 1024u;
constexpr uint32_t kSandboxMaxStateBytes = 64u * 1024u * 1024u;

struct ExternalGestureEvent {
    uint32_t paramId = 0;
    float value = 0.f;
};

// Coalesces gesture-less parameter changes into one commit after the knob rests.
// Parameters with real begin/end gestures commit immediately on gesture end with no duplicate.
class GestureDebouncer {
public:
    static constexpr size_t kCap = 32;
    static constexpr int64_t kDefaultRestNs = 300000000LL; // 300 ms

    explicit GestureDebouncer(int64_t restDurationNs = kDefaultRestNs)
        : restNs(std::max<int64_t>(1, restDurationNs)) {}

    void onGestureBegin(uint32_t paramId) {
        std::lock_guard<std::mutex> lock(mu);
        if (auto* s = findOrAlloc(paramId)) {
            s->inGesture = true;
            s->pending = false;
        }
    }

    template<class Emit>
    void onGestureEnd(uint32_t paramId, float value, Emit&& emit) {
        {
            std::lock_guard<std::mutex> lock(mu);
            for (auto& s : slots) {
                if (s.used && s.paramId == paramId) {
                    s = Slot {};
                    break;
                }
            }
        }
        emit(paramId, value);
    }

    // Returns true if this is a gesture-less change (pending debounce).
    bool onValueChanged(uint32_t paramId, float value, int64_t nowNs) {
        std::lock_guard<std::mutex> lock(mu);
        auto* s = findOrAlloc(paramId);
        if (!s || s->inGesture) return false;
        s->pending = true;
        s->value = value;
        s->lastChangeNs = nowNs;
        return true;
    }

    template<class Emit>
    int flush(int64_t nowNs, Emit&& emit, bool forceAll = false) {
        std::array<ExternalGestureEvent, kCap> ready {};
        size_t count = 0;
        {
            std::lock_guard<std::mutex> lock(mu);
            for (auto& s : slots) {
                if (!s.used || !s.pending || s.inGesture) continue;
                if (!forceAll && (nowNs - s.lastChangeNs) < restNs) continue;
                ready[count++] = { s.paramId, s.value };
                s = Slot {};
            }
        }
        for (size_t i = 0; i < count; ++i) emit(ready[i].paramId, ready[i].value);
        return int(count);
    }

    void clear() {
        std::lock_guard<std::mutex> lock(mu);
        for (auto& s : slots) s = Slot {};
    }

private:
    struct Slot {
        bool used = false;
        bool inGesture = false;
        bool pending = false;
        uint32_t paramId = 0;
        float value = 0.f;
        int64_t lastChangeNs = 0;
    };

    Slot* findOrAlloc(uint32_t paramId) {
        Slot* empty = nullptr;
        Slot* oldestPending = nullptr;
        for (auto& s : slots) {
            if (s.used && s.paramId == paramId) return &s;
            if (!s.used && !empty) empty = &s;
            if (s.used && s.pending && !s.inGesture) {
                if (!oldestPending || s.lastChangeNs < oldestPending->lastChangeNs) oldestPending = &s;
            }
        }
        Slot* dst = empty ? empty : oldestPending;
        if (!dst) return nullptr;
        *dst = Slot {};
        dst->used = true;
        dst->paramId = paramId;
        return dst;
    }

    int64_t restNs;
    std::mutex mu;
    std::array<Slot, kCap> slots {};
};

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
    GetParams = 37,
    ParamsAck = 38,
    GetParamText = 39,
    OpenEditor = 40,
    CloseEditor = 41,
    ParamTextAck = 42,
    SetNonRealtime = 43,
    SetNonRealtimeAck = 44,
    SetStateChunk = 45,
    GetStateChunk = 46,
    StateChunkAck = 47,
    Shutdown = 50,
    Event = 60,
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
    uint32_t midiCount = 0;
    uint32_t paramCount = 0;
    uint32_t hasSidechain = 0;
    uint32_t nonRealtime = 0;
    std::atomic<uint32_t> cmd { 0 }; // 0=Idle, 1=Process, 2=Reset, 3=Shutdown
    std::atomic<uint64_t> touch { 0 }; // high bit present, low 32 bits stable parameter ID
    std::atomic<uint32_t> gestureWr { 0 };
    std::atomic<uint32_t> gestureRd { 0 };
    ExternalGestureEvent gestures[kShmMaxGestures] {};
    std::atomic<uint32_t> latencySamples { 0 };
    std::atomic<uint32_t> state { 0 }; // 0=Idle, 1=HostReady, 2=WorkerDone, 3=Error
    std::atomic<uint64_t> jobSeq { 0 };
    std::atomic<uint64_t> doneSeq { 0 };
    ExternalTransport transport {};
    ExternalMidiMsg midi[kShmMaxMidi] {};
    ExternalParamChange params[kShmMaxParams] {};
    float in[kShmMaxChannels][kShmMaxFrames] {};
    float out[kShmMaxChannels][kShmMaxFrames] {};
#if S88_HAS_POSIX_IPC && !defined(__APPLE__)
    sem_t reqSem {};
    sem_t doneSem {};
    uint32_t usePosixSem = 0;
#endif

    void setSampleRate(double sr) {
        const float f = float(sr);
        std::memcpy(&sampleRateBits, &f, sizeof(float));
    }
    double sampleRate() const {
        float f = 48000.f;
        std::memcpy(&f, &sampleRateBits, sizeof(float));
        return double(f);
    }
    bool pushGesture(uint32_t paramId, float value) {
        const uint32_t w = gestureWr.load(std::memory_order_relaxed);
        const uint32_t next = (w + 1u) % kShmMaxGestures;
        if (next == gestureRd.load(std::memory_order_acquire)) return false;
        gestures[w] = { paramId, value };
        gestureWr.store(next, std::memory_order_release);
        return true;
    }
    bool popGesture(uint32_t& paramId, float& value) {
        const uint32_t r = gestureRd.load(std::memory_order_relaxed);
        if (r == gestureWr.load(std::memory_order_acquire)) return false;
        paramId = gestures[r].paramId;
        value = gestures[r].value;
        gestureRd.store((r + 1u) % kShmMaxGestures, std::memory_order_release);
        return true;
    }
};

inline double rtDeadlineMs(int numSamples, double sampleRate, bool nonRealtime) {
    if (nonRealtime) return 5000.0;
    const double blockMs = (sampleRate > 0.0 && numSamples > 0)
        ? (double(numSamples) * 1000.0 / sampleRate)
        : 5.0;
    return std::max(1.5, blockMs * 0.5);
}

#if S88_HAS_POSIX_IPC

#if defined(__APPLE__)
// Mach semaphore wrapper (used inside a single process or when a Mach port right is shared).
// Cross-process fork()+execv() wakeup uses inherited non-blocking pipe doorbells alongside
// ShmAudioBlock atomics so worker crashes trigger immediate POLLHUP with zero leaks.
struct MachSemaphore {
    semaphore_t sem = MACH_PORT_NULL;
    bool valid() const { return sem != MACH_PORT_NULL; }
    bool create(int initial = 0) {
        destroy();
        return semaphore_create(mach_task_self(), &sem, SYNC_POLICY_FIFO, initial) == KERN_SUCCESS;
    }
    void destroy() {
        if (sem != MACH_PORT_NULL) {
            semaphore_destroy(mach_task_self(), sem);
            sem = MACH_PORT_NULL;
        }
    }
    bool signal() const { return valid() && semaphore_signal(sem) == KERN_SUCCESS; }
    bool timedWaitMs(double ms) const {
        if (!valid()) return false;
        const int64_t ns = int64_t(std::max(0.0, ms) * 1e6);
        mach_timespec_t ts {};
        ts.tv_sec = static_cast<unsigned int>(ns / 1000000000LL);
        ts.tv_nsec = static_cast<clock_res_t>(ns % 1000000000LL);
        return semaphore_timedwait(sem, ts) == KERN_SUCCESS;
    }
};
#endif

inline void setNonBlocking(int fd) {
    const int flags = ::fcntl(fd, F_GETFL, 0);
    if (flags >= 0) ::fcntl(fd, F_SETFL, flags | O_NONBLOCK);
}

inline int64_t monotonicNowNs() {
    struct timespec ts {};
    ::clock_gettime(CLOCK_MONOTONIC, &ts);
    return int64_t(ts.tv_sec) * 1000000000LL + int64_t(ts.tv_nsec);
}

inline bool doorbellSignal(int writeFd) {
    const uint8_t b = 1;
    int flags = 0;
#ifdef MSG_NOSIGNAL
    flags |= MSG_NOSIGNAL;
#endif
    for (;;) {
        const ssize_t r = ::send(writeFd, &b, 1, flags);
        if (r == 1) return true;
        if (r < 0 && errno == EINTR) continue;
        if (r < 0 && (errno == EAGAIN || errno == EWOULDBLOCK)) return true; // already signaled
        if (r < 0 && errno == ENOTSOCK) {
            const ssize_t w = ::write(writeFd, &b, 1);
            if (w == 1) return true;
            if (w < 0 && (errno == EAGAIN || errno == EWOULDBLOCK)) return true;
            return false;
        }
        return false;
    }
}

// Returns: 1 = signaled, 0 = timed out, -1 = peer closed/error (crash).
inline int doorbellWait(int readFd, double timeoutMs) {
    const int64_t deadlineNs = monotonicNowNs() + int64_t(std::max(0.0, timeoutMs) * 1e6);
    for (;;) {
        const int64_t remNs = deadlineNs - monotonicNowNs();
        const int remMs = remNs <= 0 ? 0 : int((remNs + 999999LL) / 1000000LL);
        struct pollfd pfd {};
        pfd.fd = readFd;
        pfd.events = POLLIN;
        const int pr = ::poll(&pfd, 1, remMs);
        if (pr < 0) {
            if (errno == EINTR) continue;
            return -1;
        }
        if (pr == 0) return 0;
        if (pfd.revents & (POLLERR | POLLNVAL)) return -1;
        if (pfd.revents & POLLIN) {
            uint8_t drain[16];
            const ssize_t n = ::read(readFd, drain, sizeof(drain));
            if (n > 0) return 1;
            if (n == 0) return -1;
            if (errno == EAGAIN || errno == EWOULDBLOCK || errno == EINTR) continue;
            return -1;
        }
        if (pfd.revents & POLLHUP) return -1;
    }
}

inline void doorbellDrain(int readFd) {
    uint8_t drain[32];
    while (::read(readFd, drain, sizeof(drain)) > 0) {}
}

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

// Private mapping inherited by exactly one worker. No globally named object
// to collide on pid reuse, and no rendezvous path to clean up on a crash.
inline ShmAudioBlock* createShm(int& outFd) {
    const char* tmp = std::getenv("TMPDIR");
    std::string path = std::string(tmp && *tmp ? tmp : "/tmp") + "/s88-XXXXXX";
    outFd = ::mkstemp(path.data());
    if (outFd >= 0) {
        ::unlink(path.c_str());
        ::fcntl(outFd, F_SETFD, FD_CLOEXEC);
    }
    if (outFd < 0) return nullptr;
    if (::ftruncate(outFd, off_t(sizeof(ShmAudioBlock))) != 0) {
        ::close(outFd);
        outFd = -1;
        return nullptr;
    }
    void* ptr = ::mmap(nullptr, sizeof(ShmAudioBlock), PROT_READ | PROT_WRITE, MAP_SHARED, outFd, 0);
    if (ptr == MAP_FAILED) {
        ::close(outFd);
        outFd = -1;
        return nullptr;
    }
    auto* blk = new (ptr) ShmAudioBlock {};
    blk->magic = kShmMagic;
    blk->version = kSandboxVersion;
    blk->maxChannels = kShmMaxChannels;
    blk->maxFrames = kShmMaxFrames;
    blk->state.store(0, std::memory_order_relaxed);
    blk->latencySamples.store(0, std::memory_order_relaxed);
    blk->jobSeq.store(0, std::memory_order_relaxed);
    blk->doneSeq.store(0, std::memory_order_relaxed);
#if !defined(__APPLE__)
    if (::sem_init(&blk->reqSem, 1, 0) == 0 && ::sem_init(&blk->doneSem, 1, 0) == 0) {
        blk->usePosixSem = 1;
    }
#endif
    return blk;
}

inline ShmAudioBlock* openShm(int& outFd) {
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

inline void closeShm(ShmAudioBlock* blk, int fd, bool owner) {
#if !defined(__APPLE__)
    if (blk && owner && blk->usePosixSem) {
        ::sem_destroy(&blk->reqSem);
        ::sem_destroy(&blk->doneSem);
    }
#endif
    if (blk) ::munmap(blk, sizeof(ShmAudioBlock));
    if (fd >= 0) ::close(fd);
    (void)owner;
}

#endif // S88_HAS_POSIX_IPC

} // namespace s88::host
