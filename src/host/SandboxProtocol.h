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
#include <thread>
#include <time.h>
#include <type_traits>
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
    float startValue = -1.f;
};

// Dekker-style mutual exclusion between the worker's control thread and its audio thread.
// Both sides MUST use seq_cst on their entry store and peer-flag load to prevent store-load reordering.
struct AudioQuiesceGuard {
    std::atomic<bool>& req;
    std::atomic<bool>& active;
    AudioQuiesceGuard(std::atomic<bool>& r, std::atomic<bool>& a) : req(r), active(a) {
        req.store(true, std::memory_order_seq_cst);
        while (active.load(std::memory_order_seq_cst)) std::this_thread::yield();
    }
    ~AudioQuiesceGuard() {
        req.store(false, std::memory_order_release);
    }
};

inline bool audioQuiesceTryEnter(std::atomic<bool>& active, const std::atomic<bool>& req) {
    active.store(true, std::memory_order_seq_cst);
    if (req.load(std::memory_order_seq_cst)) {
        active.store(false, std::memory_order_release);
        return false;
    }
    return true;
}

inline void audioQuiesceLeave(std::atomic<bool>& active) {
    active.store(false, std::memory_order_release);
}

// Coalesces gesture-less parameter changes into one commit after the knob rests.
// Parameters with real begin/end gestures commit immediately on gesture end with no duplicate.
// Keeps the value at gesture start so undoing the first turn restores the pre-gesture value.
class GestureDebouncer {
public:
    static constexpr size_t kCap = 32;
    static constexpr int64_t kDefaultRestNs = 300000000LL; // 300 ms

    explicit GestureDebouncer(int64_t restDurationNs = kDefaultRestNs)
        : restNs(std::max<int64_t>(1, restDurationNs)) {}

    void onGestureBegin(uint32_t paramId, float startValue = -1.f) {
        std::lock_guard<std::mutex> lock(mu);
        if (auto* s = findOrAlloc(paramId)) {
            if (!s->inGesture && !s->pending) s->startValue = startValue;
            s->inGesture = true;
            s->pending = false;
        }
    }

    template<class Emit>
    void onGestureEnd(uint32_t paramId, float value, Emit&& emit) {
        float startVal = -1.f;
        {
            std::lock_guard<std::mutex> lock(mu);
            for (auto& s : slots) {
                if (s.used && s.paramId == paramId) {
                    startVal = s.startValue;
                    s = Slot {};
                    break;
                }
            }
        }
        invokeEmit(emit, paramId, value, startVal);
    }

    // Returns true if this is a gesture-less change (pending debounce).
    bool onValueChanged(uint32_t paramId, float value, int64_t nowNs, float prevValue = -1.f) {
        std::lock_guard<std::mutex> lock(mu);
        auto* s = findOrAlloc(paramId);
        if (!s || s->inGesture) return false;
        if (!s->pending) s->startValue = prevValue;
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
                ready[count++] = { s.paramId, s.value, s.startValue };
                s = Slot {};
            }
        }
        for (size_t i = 0; i < count; ++i) invokeEmit(emit, ready[i].paramId, ready[i].value, ready[i].startValue);
        return int(count);
    }

    void clear() {
        std::lock_guard<std::mutex> lock(mu);
        for (auto& s : slots) s = Slot {};
    }

private:
    template<class Emit>
    static void invokeEmit(Emit&& emit, uint32_t paramId, float value, float startValue) {
        if constexpr (std::is_invocable_v<Emit, uint32_t, float, float>) {
            emit(paramId, value, startValue);
        } else {
            emit(paramId, value);
        }
    }

    struct Slot {
        bool used = false;
        bool inGesture = false;
        bool pending = false;
        uint32_t paramId = 0;
        float value = 0.f;
        float startValue = -1.f;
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
    bool pushGesture(uint32_t paramId, float value, float startValue = -1.f) {
        const uint32_t w = gestureWr.load(std::memory_order_relaxed);
        const uint32_t r = gestureRd.load(std::memory_order_acquire);
        if (w >= kShmMaxGestures || r >= kShmMaxGestures) return false;
        const uint32_t next = (w + 1u) % kShmMaxGestures;
        if (next == r) return false;
        gestures[w] = { paramId, value, startValue };
        gestureWr.store(next, std::memory_order_release);
        return true;
    }
    bool popGesture(uint32_t& paramId, float& value, float& startValue) {
        const uint32_t r = gestureRd.load(std::memory_order_relaxed);
        const uint32_t w = gestureWr.load(std::memory_order_acquire);
        if (r >= kShmMaxGestures || w >= kShmMaxGestures || r == w) return false;
        const ExternalGestureEvent ev = gestures[r];
        paramId = ev.paramId;
        value = std::isfinite(ev.value) ? std::clamp(ev.value, 0.f, 1.f) : 0.f;
        startValue = (std::isfinite(ev.startValue) && ev.startValue >= 0.f) ? std::clamp(ev.startValue, 0.f, 1.f) : -1.f;
        gestureRd.store((r + 1u) % kShmMaxGestures, std::memory_order_release);
        return true;
    }
    bool popGesture(uint32_t& paramId, float& value) {
        float ignoredStart = -1.f;
        return popGesture(paramId, value, ignoredStart);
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

enum class RecvStatus {
    Ok,
    TimeoutIdle,
    Broken,
};

inline RecvStatus recvAllStatus(int fd, void* data, size_t bytes, bool allowIdleTimeout) {
    auto* p = static_cast<uint8_t*>(data);
    size_t got = 0;
    while (got < bytes) {
        const ssize_t r = ::recv(fd, p + got, bytes - got, 0);
        if (r > 0) { got += size_t(r); continue; }
        if (r < 0 && errno == EINTR) continue;
        if (r < 0 && (errno == EAGAIN || errno == EWOULDBLOCK)) {
            return (got == 0 && allowIdleTimeout) ? RecvStatus::TimeoutIdle : RecvStatus::Broken;
        }
        return RecvStatus::Broken;
    }
    return RecvStatus::Ok;
}

inline bool recvAll(int fd, void* data, size_t bytes) {
    return recvAllStatus(fd, data, bytes, false) == RecvStatus::Ok;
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

inline RecvStatus recvMsgStatus(int fd, SandboxHeader& outHeader, std::vector<uint8_t>& outPayload,
                                uint32_t maxPayload = kSandboxMaxMsgBytes) {
    const RecvStatus hs = recvAllStatus(fd, &outHeader, sizeof(outHeader), true);
    if (hs != RecvStatus::Ok) return hs;
    if (outHeader.magic != kSandboxMagic || outHeader.version != kSandboxVersion) return RecvStatus::Broken;
    if (outHeader.payloadBytes > maxPayload) return RecvStatus::Broken;
    outPayload.resize(outHeader.payloadBytes);
    if (outHeader.payloadBytes > 0) {
        if (recvAllStatus(fd, outPayload.data(), outHeader.payloadBytes, false) != RecvStatus::Ok) {
            return RecvStatus::Broken;
        }
    }
    return RecvStatus::Ok;
}

inline bool recvMsg(int fd, SandboxHeader& outHeader, std::vector<uint8_t>& outPayload, uint32_t maxPayload = 16u * 1024u * 1024u) {
    return recvMsgStatus(fd, outHeader, outPayload, maxPayload) == RecvStatus::Ok;
}

// Sends one control request and waits for the reply with matching seq.
// Late replies from an earlier idle timeout (ackHdr.seq < seq) are dropped cleanly.
// A timeout mid-message or framing error sets connectionLost = true so the caller tears down the link.
inline bool sendAndWaitControl(int fd, std::atomic<uint64_t>& seqCounter,
                               SandboxMsgType type, const void* payload, uint32_t bytes,
                               SandboxHeader& ackHdr, std::vector<uint8_t>& ackPayload,
                               bool& connectionLost, int maxDrops = 64) {
    connectionLost = false;
    if (fd < 0) { connectionLost = true; return false; }
    const uint64_t seq = seqCounter.fetch_add(1);
    if (!sendMsg(fd, type, seq, payload, bytes)) {
        connectionLost = true;
        return false;
    }
    for (int drops = 0; drops <= maxDrops; ++drops) {
        const RecvStatus st = recvMsgStatus(fd, ackHdr, ackPayload);
        if (st == RecvStatus::Broken) {
            connectionLost = true;
            return false;
        }
        if (st == RecvStatus::TimeoutIdle) {
            return false;
        }
        if (ackHdr.seq < seq) continue; // drop stale answer from an earlier timed-out request
        if (ackHdr.seq == seq) return true;
        connectionLost = true;
        return false;
    }
    connectionLost = true;
    return false;
}

// Reads chunked plug-in state over the control channel. Refuses truncated reads (zero-length chunk before total),
// changing totals, or oversized replies, leaving cachedOut untouched on any failure.
template<class SendFn>
inline bool readChunkedStateControl(SendFn&& sendReq, std::vector<uint8_t>& out,
                                    std::vector<uint8_t>& cachedState, std::string& errorOut) {
    std::vector<uint8_t> assembled;
    uint32_t offset = 0;
    bool haveTotal = false;
    uint32_t expectedTotal = 0;
    for (;;) {
        uint32_t req[2] = { offset, kSandboxStateChunkBytes };
        SandboxHeader ack {};
        std::vector<uint8_t> resp;
        if (!sendReq(SandboxMsgType::GetStateChunk, req, uint32_t(sizeof(req)), ack, resp) ||
            ack.type != uint32_t(SandboxMsgType::StateChunkAck) || resp.size() < 12) {
            errorOut = "Could not read plug-in state; keeping last known state";
            out = cachedState;
            return false;
        }
        uint32_t total = 0, gotOff = 0, status = 0;
        std::memcpy(&total, resp.data(), 4);
        std::memcpy(&gotOff, resp.data() + 4, 4);
        std::memcpy(&status, resp.data() + 8, 4);
        if (status == 1u) {
            errorOut = "Plug-in state exceeds 64 MiB limit (" + std::to_string(total) + " bytes); keeping last known state";
            out = cachedState;
            return false;
        }
        if (status != 0u || total > kSandboxMaxStateBytes || gotOff != offset) {
            errorOut = "Plug-in refused state read; keeping last known state";
            out = cachedState;
            return false;
        }
        if (!haveTotal) {
            expectedTotal = total;
            haveTotal = true;
            assembled.reserve(expectedTotal);
        } else if (total != expectedTotal) {
            errorOut = "Plug-in state size changed during read; keeping last known state";
            out = cachedState;
            return false;
        }
        const size_t chunkLen = resp.size() - 12;
        if (uint64_t(offset) + uint64_t(chunkLen) > uint64_t(expectedTotal)) {
            errorOut = "Plug-in state chunk exceeded declared total; keeping last known state";
            out = cachedState;
            return false;
        }
        if (chunkLen == 0) {
            if (expectedTotal == 0 && offset == 0) break;
            errorOut = "Plug-in state read ended early (truncated); keeping last known state";
            out = cachedState;
            return false;
        }
        assembled.insert(assembled.end(), resp.begin() + 12, resp.end());
        offset += uint32_t(chunkLen);
        if (offset == expectedTotal) break;
    }
    if (assembled.size() != expectedTotal) {
        errorOut = "Plug-in state length mismatch; keeping last known state";
        out = cachedState;
        return false;
    }
    out = std::move(assembled);
    cachedState = out;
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
