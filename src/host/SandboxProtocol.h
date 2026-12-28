// How the app and a plug-in's own process talk (docs/PLUGIN-HOSTING.md 1). Two ways, and they never meet:
//   the line       a piece of shared memory with the blocks on their way, each with its sound, notes and parameters, and what
//                  came of them, and two bells: go and back. The app's audio thread puts a block in and never waits for it
//   the control    a socket pair: load, prepare, state, parameters. No audio thread touches it
// No JUCE here, and nothing of a plug-in's format.
#pragma once
#include "../stellate88/ExternalNode.h"
#include "../stellate88/Json.h"
#include <atomic>
#include <cstdint>
#include <string>
#include <vector>

#if defined(__APPLE__)
#include <TargetConditionals.h>
#endif
#if (defined(__APPLE__) && !TARGET_OS_IPHONE) || (defined(__linux__) && !defined(__EMSCRIPTEN__))
#define S88_HAS_POSIX_IPC 1 // (an iPhone's app may start no process of its own)
#else
#define S88_HAS_POSIX_IPC 0
#endif

#if S88_HAS_POSIX_IPC && defined(__linux__)
#include <semaphore.h>
#endif

namespace s88::host {

constexpr uint32_t kSandboxMagic = 0x53383850u; // "S88P"
constexpr uint32_t kSandboxVersion = 5u;
constexpr int kShmMaxFrames = 4096;
constexpr int kShmMaxMidi = 512;
constexpr int kShmMaxParams = 256;
constexpr int kShmTasks = 64;     // blocks on their way at once
constexpr int kShmRing = 16384;   // frames of each channel that are kept: a power of two, and room for a whole block three times over
constexpr int kControlFd = 3, kShmFd = 4; // the worker's, from birth
constexpr int kScanFd = 3;                // a scanning worker's answer (its standard output is the plug-in's to write on)

enum class SandboxMsgType : uint32_t {
    Hello = 1,      // {door, audio}: where to fetch the bells
    Reply = 2,      // to whatever was asked, by its seq: JSON
    Blob = 3,       // the same, but bytes
    Load = 20,      // {pluginId, bundlePath, format}
    Prepare = 22,   // {sampleRate, maxBlock, offline}
    Reset = 26,
    SetParam = 30,  // {id, value}
    GetParam = 31,  // {id}
    Params = 32,    // the list of them
    GetState = 33,
    SetState = 35,  // bytes
    OpenWindow = 37, // {title, unseen}: its maker's window, or in front if it is there
    CloseWindow = 38,
    TellNow = 36,   // what was done in its own window and not told of yet: a StateNow comes before the answer
    Workgroup = 40, // another audio workgroup is at the door
    Shutdown = 50,
    StateNow = 60,  // from the worker, unasked: the state, once it has been still for a moment (kept for a reload). seq 1: by its own window
    WindowNow = 61, // from the worker, unasked: {what, id, value, text}, PluginWindowNews
};

struct SandboxHeader {
    uint32_t magic = kSandboxMagic;
    uint32_t version = kSandboxVersion;
    uint32_t type = 0;
    uint32_t payloadBytes = 0;
    uint64_t seq = 0;
};

// One block for the worker: the app's to write until it has counted it in asked, and from then on until it is counted in done
// nobody's to change
struct ShmTask {
    int64_t from;                  // its first frame, counted since the plug-in was made: its place in the rings
    int32_t frames, numMidi, numParams;
    uint8_t hush, sound, key, pad; // sound, key: there is some coming in
    ExternalTransport at;
    ExternalMidiMsg midi[kShmMaxMidi];
    ExternalParamEvent params[kShmMaxParams];
};

struct ShmLine {
    uint32_t magic, version;
    std::atomic<uint32_t> asked;   // how many blocks there have been: the last is tasks[(asked - 1) % kShmTasks]
    std::atomic<uint32_t> waiting; // somebody (a render) sleeps until the bell rings
    ShmTask tasks[kShmTasks];
    float in[4][kShmRing];
    // ---- the worker's
    alignas(128) std::atomic<uint32_t> done; // how many it has finished
    std::atomic<int32_t> latency;
    std::atomic<uint32_t> refused;           // blocks its plug-in made nothing of: silence went back for them
    std::atomic<int32_t> inGroup;            // its audio thread is in the device's workgroup
    std::atomic<int64_t> workNs;             // how long the last block took it, when it woke for it and when it was done:
    std::atomic<int64_t> wokeAt, doneAt;     // externalNow()'s clock
    float out[2][kShmRing];
#if defined(__linux__)
    sem_t go, back; // (SandboxBells.h)
#endif
};
static_assert(std::atomic<uint32_t>::is_always_lock_free && std::atomic<int64_t>::is_always_lock_free, "one clock and one counter in two processes");

#if S88_HAS_POSIX_IPC

// the control socket. Nobody is stuck in it: a message has so long to go through whole, and stop ends the wait at once or
// nearly (it is looked at every tenth of a second). After a message that did not go through there is no telling where the
// next begins, so that is the end of the talk
struct Limit {
    int ms = 20000;
    const std::atomic<bool>* stop = nullptr;
};
enum class Got { Message, Nothing, Gone };
bool sendMsg(int fd, SandboxMsgType type, uint64_t seq, const void* payload, size_t bytes, const Limit& limit);
// ms: how long to wait for one to begin
Got recvMsg(int fd, SandboxHeader& h, std::vector<uint8_t>& payload, int ms, const Limit& limit);
void quietPipe(int fd); // a write to one who has gone is an error, not a signal

ShmLine* mapShm(int fd);
void unmapShm(ShmLine* b);
int newShm(); // a file of one line with no name

#endif

// ---- what both sides say of a plug-in
Json specToJson(const PluginSlotSpec& s);
PluginSlotSpec specFromJson(const Json& j);
Json paramsToJson(const std::vector<PluginParamDesc>& list);
std::vector<PluginParamDesc> paramsFromJson(const Json& j);
Json windowToJson(const PluginWindowNews& n);
PluginWindowNews windowFromJson(const Json& j);

} // namespace s88::host
