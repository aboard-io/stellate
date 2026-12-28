// A plug-in in a process of its own, as the engine plays it (docs/PLUGIN-HOSTING.md 1): the app's side.
#pragma once
#include "SandboxBells.h"

#if S88_HAS_POSIX_IPC
#include <condition_variable>
#include <functional>
#include <map>
#include <mutex>
#include <thread>

namespace s88::host {

// Whether other makers' plug-ins may run at all in this process. They may not until somebody says so: the app does when it is
// built with S88_HOSTING, and a test for itself. Every process is begun by startWorker, which asks this first, so no way
// round it is left: a page that asks, a song that names one, a scan or a render
void allowHosting(bool yes);
bool hostingAllowed();
int workersStarted(); // since this process began

// ---- The processes we started, all in one place (SandboxClient.cpp, Workers). Whoever starts one gets a number of ours for it,
// 1, 2, 3..., never the system's: that one belongs to somebody else as soon as the process has been waited for. Whether it still
// runs, its end and the waiting for it are one thing at a time, behind one lock, so a signal goes to a child of ours that nobody has
// waited for yet, or to nobody. Nothing else in the host sends one
constexpr int noWorker = -1;
int startWorker(const std::string& exe, const std::vector<std::string>& args, const std::vector<int>& files); // with some of our files open as its 3, 4...: noWorker if it will not start
std::string howItEnded(int status);        // waitpid's, in words
bool killWorker(int worker);               // false: nothing was ended
int waitWorker(int worker, int& status);   // 1: it has ended, and status says how; 0: not yet; -1: there is none such, or it has been waited for
bool workerGone(int worker);               // it was one, and has been waited for
void leaveWorker(int worker);              // it is to go, and nobody waits: it is ended if it has not gone in two seconds
int pidOfWorker(int worker);               // to look at, as in a list of processes: -1 once it is gone. Never to be signalled

class SandboxClientInstance final : public ExternalPluginInstance {
public:
    SandboxClientInstance(std::string workerExe, PluginSlotSpec spec);
    ~SandboxClientInstance() override;
    bool startAndLoad(std::string* errorOut = nullptr);

    // ---- the audio thread's: no lock, no allocation, and no waiting. A block is sent, and what comes back is what was sent
    // delay() frames before: the longest block there is, so it has had a whole block's time. That is part of its latency.
    // What is not there by then is silence, and it is given nothing more until it has caught up. A render alone waits
    void begin(const ExternalBlock& b) override;
    bool finish(const ExternalBlock& b) override;
    int latencySamples() const override { return shm != nullptr ? delay.load(std::memory_order_relaxed) + std::max(0, int(shm->latency.load(std::memory_order_relaxed))) : 0; }
    PluginState health() const override { return state.load(std::memory_order_acquire); }

    // ---- the message thread's: each waits for the worker's answer, for some seconds at most
    const PluginSlotSpec& spec() const override { return info; }
    void prepare(double sampleRate, int maxBlock) override;
    void prepare(double sampleRate, int maxBlock, bool forRender);
    void hold() override { held = true; }
    void pause(bool yes) override;
    void reset() override;
    void setOffline(bool yes) override;
    bool setParam(uint32_t id, float normalized01) override;
    float getParam(uint32_t id) const override;
    std::vector<PluginParamDesc> parameters() const override;
    std::string textOf(uint32_t id) const override;
    bool openWindow(const std::string& title, bool unseen, std::string& why) override;
    void closeWindow() override;
    bool getState(std::vector<uint8_t>& out) const override; // a dead one's: the last that was heard of
    bool setState(const std::vector<uint8_t>& data) override;
    bool tellNow() override; // (through onState)
    std::string trouble() const override;
    void setWorkgroup(uint32_t port); // the audio device's, for its thread to join (it stays the caller's)

    void giveUp() override; // (any thread) whoever waits for it waits no more, and it is of no use from now on
    // Somebody changed it in its own window, and has let go: its state. From a thread of ours; set before it is started
    std::function<void(uint64_t serial, const std::vector<uint8_t>&)> onState;

    int workerNo() const { return worker.load(); } // noWorker: there is none
    const ShmLine* line() const { return shm; }
    bool idle() const { return shm == nullptr || shm->done.load() == shm->asked.load(); } // it has nothing left to do
    struct Count { int64_t blocks = 0, missed = 0; }; // since it was made: asked for, and not there in time
    Count count() const { return { blocks.load(std::memory_order_relaxed), missed.load(std::memory_order_relaxed) }; }
    uint32_t refusals() const { return shm != nullptr ? shm->refused.load(std::memory_order_relaxed) : 0; } // blocks its plug-in made nothing of
    static constexpr int hungWatch = 2500; // and the watcher sees none finished for so many ms, whether anything plays or not
    static constexpr int64_t hungAfter = 1000000000; // a block outstanding for so long: it will not come back
    static constexpr int64_t offlineBlock = 5000000000; // a render waits so long for one

private:
    struct Answer { bool here = false; SandboxMsgType type = SandboxMsgType::Reply; std::vector<uint8_t> bytes; };
    bool ask(SandboxMsgType type, const void* data, size_t bytes, std::vector<uint8_t>& answer, int ms) const;
    bool ask(SandboxMsgType type, const Json& j, Json& answer, int ms) const;
    void fail(const std::string& reason);
    void watch(); // its own thread: hears the worker, and sees it die or hang
    void end(bool stuck);      // whoever is in the socket comes out of it
    void keep(const ExternalBlock& b, int64_t now);
    void look();               // how far it is by now
    bool stalled(int64_t now); // (the watcher's) blocks wait, and none has come back for long
    bool wait(int64_t to);     // (a render) until it is that far

    std::string exe;
    PluginSlotSpec info;
    std::atomic<int> worker { noWorker };
    std::atomic<int> control { -1 };
    ShmLine* shm = nullptr;
    Bell go, back;
    Door door;
    std::thread watcher;
    std::atomic<PluginState> state { PluginState::Loading };
    std::atomic<bool> closing { false }, hung { false }, offline { false }, held { false };
    std::atomic<bool> over { false };        // closing, or hung: nobody waits for it any more
    std::atomic<bool> forget { false };      // it was given a state: of what it was sent before, nothing more is heard
    std::atomic<bool> inside { false };      // the audio thread is sending a block
    std::atomic<bool> fresh { false };       // it was prepared: what it did before that is not heard
    std::atomic<int> delay { 0 };            // how much later than it was sent a block is heard, in frames
    std::atomic<int> busy { 0 };             // being prepared, or given a state: it is not played meanwhile
    std::atomic<int64_t> busyUntil { 0 };    // when that last ended
    std::atomic<int64_t> blocks { 0 }, missed { 0 };
    double rate = 48000.0;
    int maxBlock = 512;

    // the audio thread's own
    struct Run { int64_t from = 0, to = 0; }; // frames that were sent, without a gap
    Run runs[8];                             // the last of them, the newest first
    uint32_t asked = 0, did = 0;             // blocks sent, and finished
    int64_t clock = 0, now_ = 0;             // the frames it was called for, and the first of this block's
    int64_t gone = 0;                        // (forget) up to here
    int64_t doneTo = 0, since = 0;           // finished up to here; and what was before since is not to be heard
    int64_t to[kShmTasks] = {}, sentAt[kShmTasks] = {}; // each block's end, and when it was sent
    int64_t last = 0;                        // when the last one was
    int stuck = 0;                           // blocks since it last finished one
    bool took = false, behind = false, oweHush = false;
    ExternalMidiMsg late[kShmMaxMidi];       // what it was not told while it was behind
    ExternalParamEvent lateParams[kShmMaxParams];
    int nLate = 0, nLateParams = 0;

    // the watcher's own
    uint32_t sawDone = 0;
    int64_t sawAt = 0;
    int waited = 0;

    mutable std::mutex mu;                   // answers, why, lastState; never the audio thread's
    mutable std::timed_mutex sending;
    mutable std::condition_variable came;
    mutable std::map<uint64_t, Answer> answers;
    mutable uint64_t seq = 0;
    std::string why;
    mutable std::vector<uint8_t> lastState;
};

} // namespace s88::host
#else
namespace s88::host { // (an iPhone's app may start no process of its own, so there is nothing to allow)
inline void allowHosting(bool) {}
inline bool hostingAllowed() { return false; }
inline int workersStarted() { return 0; }
} // namespace s88::host
#endif
