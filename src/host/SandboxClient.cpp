#include "SandboxClient.h"

#if S88_HAS_POSIX_IPC
#include <algorithm>
#include <cerrno>
#include <csignal>
#include <cstring>
#include <fcntl.h>
#include <functional>
#include <spawn.h>
#include <sys/socket.h>
#include <sys/wait.h>
#include <unistd.h>

extern char** environ;

namespace s88::host {

namespace {
std::atomic<bool> allowed { false };
std::atomic<int> started { 0 };

// Every child that is ours and has not been waited for, by a number of our own. One lock is held over the look at whether one still
// runs, the signal to it, and the waiting for it: between them nobody else can have waited for it, so its pid is still its own.
// Who was told to go is waited for here, by one thread and out of everybody's way. When the app quits, those that are left have
// half a second between them all
class Workers {
public:
    static Workers& all() { static Workers w; return w; }

    int begin(const std::function<int()>& spawn) {
        const std::lock_guard<std::mutex> lock(mu);
        const int pid = spawn();
        if (pid <= 1) return noWorker;
        ++started;
        list.push_back({ ++last, pid });
        return last;
    }
    bool end(int worker) {
        const std::lock_guard<std::mutex> lock(mu);
        const auto x = find(worker);
        return x != list.end() && end(*x);
    }
    int wait(int worker, int& status) {
        const std::lock_guard<std::mutex> lock(mu);
        const auto x = find(worker);
        return x == list.end() ? -1 : wait(x, status);
    }
    bool gone(int worker) {
        const std::lock_guard<std::mutex> lock(mu);
        return worker >= 1 && worker <= last && find(worker) == list.end();
    }
    int pidOf(int worker) {
        const std::lock_guard<std::mutex> lock(mu);
        const auto x = find(worker);
        return x == list.end() ? -1 : x->pid;
    }
    void leave(int worker) {
        const std::lock_guard<std::mutex> lock(mu);
        const auto x = find(worker);
        if (x == list.end()) return;
        x->leaving = true;
        x->until = externalNow() + 2000000000;
        if (!crew.joinable()) crew = std::thread([this] { work(); });
        more.notify_all();
    }

private:
    struct One { int no; int pid; bool leaving = false, told = false; int64_t until = 0; };
    using At = std::vector<One>::iterator;
    Workers() = default;
    ~Workers() {
        {
            const std::lock_guard<std::mutex> lock(mu);
            quit = true;
            const int64_t soon = externalNow() + 500000000;
            for (auto& x : list) x.until = std::min(x.until, soon);
            more.notify_all();
        }
        if (crew.joinable()) crew.join();
    }
    // (all of these with mu held)
    At find(int worker) { return std::find_if(list.begin(), list.end(), [&](const One& x) { return x.no == worker; }); }
    static bool end(const One& x) {
        siginfo_t s {};
        int r;
        do r = ::waitid(P_PID, id_t(x.pid), &s, WEXITED | WNOHANG | WNOWAIT); while (r != 0 && errno == EINTR); // (it is left to be waited for)
        return r == 0 && ::kill(x.pid, SIGKILL) == 0; // (not a child of ours any more, whoever waited for it: r is not 0)
    }
    int wait(At x, int& status) {
        int r;
        do r = int(::waitpid(x->pid, &status, WNOHANG)); while (r < 0 && errno == EINTR);
        if (r == 0) return 0;
        list.erase(x);
        return r > 0 ? 1 : -1;
    }
    void work() {
        std::unique_lock<std::mutex> lock(mu);
        for (;;) {
            bool any = false;
            for (size_t i = 0; i < list.size();) {
                One& x = list[i];
                int st = 0;
                if (!x.leaving) { ++i; continue; }
                if (wait(list.begin() + long(i), st) != 0) continue; // (it went, and is out of the list)
                if (externalNow() > x.until) { // (its death is certain, but may take the system a moment)
                    if (quit && x.told) { list.erase(list.begin() + long(i)); continue; } // (nobody can do more, and the app is to close)
                    x.told = true;
                    end(x);
                    x.until = externalNow() + 1000000000;
                }
                any = true;
                ++i;
            }
            if (any) more.wait_for(lock, std::chrono::milliseconds(20));
            else if (quit) return;
            else more.wait(lock);
        }
    }
    std::mutex mu;
    std::condition_variable more;
    std::vector<One> list;
    int last = 0;
    bool quit = false;
    std::thread crew; // (the first time somebody is told to go)
};

int spawnIt(const std::string& exe, const std::vector<std::string>& args, const std::vector<int>& files) {
    posix_spawn_file_actions_t fa;
    posix_spawnattr_t at;
    posix_spawn_file_actions_init(&fa);
    posix_spawnattr_init(&at);
    std::vector<int> high; // (copies well out of the way, so that giving it 3 does not close what is to be 4)
    for (const int f : files) high.push_back(::fcntl(f, F_DUPFD_CLOEXEC, 32));
    const bool room = std::none_of(high.begin(), high.end(), [](int f) { return f < 0; }); // (or we have too many files open)
    posix_spawn_file_actions_addopen(&fa, 0, "/dev/null", O_RDONLY, 0);
    posix_spawn_file_actions_adddup2(&fa, 1, 1);
    posix_spawn_file_actions_adddup2(&fa, 2, 2);
    for (size_t i = 0; i < high.size(); ++i) posix_spawn_file_actions_adddup2(&fa, high[i], 3 + int(i));
    short flags = POSIX_SPAWN_SETSIGDEF | POSIX_SPAWN_SETSIGMASK;
#ifdef POSIX_SPAWN_CLOEXEC_DEFAULT
    flags |= POSIX_SPAWN_CLOEXEC_DEFAULT; // (it is born with those files and no other of ours)
#endif
    sigset_t all, none;
    sigfillset(&all);
    sigemptyset(&none);
    posix_spawnattr_setsigdefault(&at, &all);
    posix_spawnattr_setsigmask(&at, &none);
    posix_spawnattr_setflags(&at, flags);
    std::vector<char*> argv { const_cast<char*>(exe.c_str()) };
    for (const auto& a : args) argv.push_back(const_cast<char*>(a.c_str()));
    argv.push_back(nullptr);
    pid_t pid = -1;
    const int r = room ? ::posix_spawn(&pid, exe.c_str(), &fa, &at, argv.data(), environ) : EMFILE;
    for (const int f : high) if (f >= 0) ::close(f);
    posix_spawn_file_actions_destroy(&fa);
    posix_spawnattr_destroy(&at);
    return r == 0 ? int(pid) : -1;
}
} // namespace

void allowHosting(bool yes) { allowed = yes; }
bool hostingAllowed() { return allowed; }
int workersStarted() { return started; }
int startWorker(const std::string& exe, const std::vector<std::string>& args, const std::vector<int>& files) {
    return hostingAllowed() ? Workers::all().begin([&] { return spawnIt(exe, args, files); }) : noWorker;
}
bool killWorker(int worker) { return Workers::all().end(worker); }
int waitWorker(int worker, int& status) { return Workers::all().wait(worker, status); }
bool workerGone(int worker) { return Workers::all().gone(worker); }
void leaveWorker(int worker) { Workers::all().leave(worker); }
int pidOfWorker(int worker) { return Workers::all().pidOf(worker); }

std::string howItEnded(int status) {
    // (the worker turns a deadly signal into an exit of 128 + it, so that the system shows no window about it)
    const int sig = WIFSIGNALED(status) ? WTERMSIG(status) : WIFEXITED(status) && WEXITSTATUS(status) > 128 ? WEXITSTATUS(status) - 128 : 0;
    if (sig == 0) return "It quit by itself";
    const char* const s = ::strsignal(sig);
    return std::string("It crashed (") + (s != nullptr ? s : "signal") + ")";
}

SandboxClientInstance::SandboxClientInstance(std::string workerExe, PluginSlotSpec spec) : exe(std::move(workerExe)), info(std::move(spec)) {
    if (hostingAllowed()) Workers::all(); // (made before any static that holds one of us, so that it goes after)
}

SandboxClientInstance::~SandboxClientInstance() {
    closing = true;
    if (control >= 0 && !over) sendMsg(control, SandboxMsgType::Shutdown, 0, nullptr, 0, { 200 }); // (it may tidy up)
    end(false);
    if (watcher.joinable()) watcher.join();
    leaveWorker(worker.exchange(noWorker));
    if (control >= 0) ::close(control);
    unmapShm(shm);
}

void SandboxClientInstance::fail(const std::string& reason) {
    {
        const std::lock_guard<std::mutex> lock(mu);
        if (why.empty()) why = reason; // (the first is the cause of the rest)
    }
    state.store(PluginState::Crashed, std::memory_order_release);
    came.notify_all();
}

void SandboxClientInstance::end(bool stuck_) {
    if (stuck_) hung = true;
    over = true;
    if (const int f = control; f >= 0) ::shutdown(f, SHUT_RDWR); // (it is closed when we go, and not before)
}

void SandboxClientInstance::giveUp() {
    closing = true;
    end(false);
    fail("It was closed");
}

std::string SandboxClientInstance::trouble() const {
    const std::lock_guard<std::mutex> lock(mu);
    return why;
}

bool SandboxClientInstance::startAndLoad(std::string* errorOut) {
    const auto no = [&](const std::string& reason) {
        fail(reason);
        info.lastError = trouble();
        info.state = health();
        if (errorOut != nullptr) *errorOut = info.lastError;
        return false;
    };
    if (!hostingAllowed()) return no("Other makers' plug-ins are switched off here");
    if (exe.empty() || ::access(exe.c_str(), X_OK) != 0) return no("The plug-in host is not there: " + exe);
    const int file = newShm();
    shm = file >= 0 ? mapShm(file) : nullptr;
    int ends[2] = { -1, -1 };
    if (shm == nullptr || ::socketpair(AF_UNIX, SOCK_STREAM, 0, ends) != 0 || !door.open()) {
        if (file >= 0) ::close(file);
        return no("No memory to share with the plug-in host");
    }
    shm->magic = kSandboxMagic;
    shm->version = kSandboxVersion;
#if defined(__APPLE__)
    const bool bells = go.make() && back.make();
#else
    const bool bells = ::sem_init(&shm->go, 1, 0) == 0 && ::sem_init(&shm->back, 1, 0) == 0;
    go.sem = &shm->go;
    back.sem = &shm->back;
#endif
    for (const int f : ends) { ::fcntl(f, F_SETFD, FD_CLOEXEC); quietPipe(f); }
    control = ends[0];
    worker = bells ? startWorker(exe, { "--serve" }, { ends[1], file }) : noWorker;
    ::close(ends[1]);
    ::close(file);
    if (worker == noWorker) return no("The plug-in host does not start");
    watcher = std::thread([this] { watch(); });

    Json hello = Json::object(), said;
    hello.set("door", door.name);
    // (asked from here and answered below: between the two it wants the bells)
    std::thread bellman([this] {
#if defined(__APPLE__)
        for (int i = 0; i < 200 && health() != PluginState::Crashed; ++i) if (door.meet(100)) { door.send(go.port); door.send(back.port); return; }
#endif
    });
    const bool met = ask(SandboxMsgType::Hello, hello, said, 20000) && said["ok"].num(0) != 0;
    if (!met) fail("The plug-in host does not answer");
    bellman.join();
    if (!met) return no("The plug-in host does not answer");
    if (!ask(SandboxMsgType::Load, specToJson(info), said, 60000)) return no("It did not open");
    info.stateBlob.clear(); // (whoever loads it gives it that: one copy is enough)
    info.stateBlob.shrink_to_fit();
    if (said["ok"].num(0) == 0) {
        no(said["error"].str("It did not open"));
        state.store(PluginState::Missing, std::memory_order_release);
        info.state = PluginState::Missing;
        return false;
    }
    info.name = said["name"].str(info.name);
    info.vendor = said["vendor"].str(info.vendor);
    info.isInstrument = said["isInstrument"].num(0) != 0;
    info.state = PluginState::Live;
    info.lastError.clear();
    state.store(PluginState::Live, std::memory_order_release);
    return true;
}

// ================================================================ the audio thread
// What a block brings while it is not to be sent: it is still behind, or being set up. A note that would come much too late is
// left out; what lets a note go never is
void SandboxClientInstance::keep(const ExternalBlock& b, int64_t now) {
    const bool old = now - last > 50000000;
    if (b.hush) { oweHush = true; nLate = 0; }
    for (int i = 0; i < b.numMidi; ++i) {
        ExternalMidiMsg m = b.midi[i];
        if (old && (m.status & 0xF0) == 0x90 && m.d2 > 0) continue;
        if (nLate == kShmMaxMidi) { oweHush = true; nLate = 0; }
        m.offset = 0;
        late[nLate++] = m;
    }
    for (int i = 0; i < b.numParams; ++i) {
        const ExternalParamEvent& p = b.params[i];
        auto* const end = lateParams + nLateParams;
        auto* const at = std::find_if(lateParams, end, [&](const ExternalParamEvent& q) { return q.id == p.id; });
        if (at == end && nLateParams == kShmMaxParams) continue;
        *at = { 0, p.id, p.value };
        if (at == end) ++nLateParams;
    }
}

void SandboxClientInstance::look() {
    const uint32_t d = shm->done.load(std::memory_order_seq_cst);
    if (d == did || asked - d > uint32_t(kShmTasks)) return; // (more than there were: it is not to be believed)
    did = d;
    stuck = 0;
    if (d > 0) doneTo = to[(d - 1) % kShmTasks];
    if (did == asked) behind = false;
}

// The bell is rung only for somebody who says that he waits, or it would have been rung a million times by the end of an evening
bool SandboxClientInstance::wait(int64_t until) {
    const int64_t end = externalNow() + offlineBlock;
    for (look(); doneTo < until && did != asked; look()) {
        if (health() != PluginState::Live || externalNow() > end) return false;
        shm->waiting.store(1, std::memory_order_seq_cst);
        if (shm->done.load(std::memory_order_seq_cst) == did) back.wait(100000000);
        shm->waiting.store(0, std::memory_order_seq_cst);
    }
    return doneTo >= until;
}

void SandboxClientInstance::begin(const ExternalBlock& b) {
    took = false;
    if (shm == nullptr || b.frames <= 0 || b.frames > kShmMaxFrames || health() != PluginState::Live) return;
    took = true;
    now_ = clock;
    clock += b.frames;
    const int64_t now = externalNow();
    if (forget.exchange(false, std::memory_order_acquire)) gone = now_;
    struct Inside { std::atomic<bool>& x; ~Inside() { x.store(false, std::memory_order_release); } } in { inside }; // (pause waits for the end of it)
    inside.store(true, std::memory_order_seq_cst);
    if (held.load(std::memory_order_acquire) || busy.load(std::memory_order_seq_cst) > 0) { keep(b, now); return; }
    look();
    if (fresh.exchange(false, std::memory_order_acquire) || b.hush) since = now_;
    const bool render = offline.load(std::memory_order_relaxed);
    const auto room = [&] { return asked - did < uint32_t(kShmTasks) && (did == asked || clock - doneTo <= kShmRing); };
    if (render && !room()) wait(now_ + b.frames - kShmRing / 2);
    if (did != asked && now - std::max(sentAt[did % kShmTasks], busyUntil.load(std::memory_order_relaxed)) > hungAfter && ++stuck > 8) {
        // (the watcher puts an end to it; here it is silent from now on. Not at the first block: the Mac may have been asleep)
        hung.store(true, std::memory_order_release);
        over.store(true, std::memory_order_release);
        state.store(PluginState::Crashed, std::memory_order_release);
    }
    if ((behind && !render) || !room()) { behind = true; keep(b, now); return; }

    ShmTask& s = shm->tasks[asked % kShmTasks];
    s.from = now_;
    s.frames = b.frames;
    s.at = b.at;
    // the notes: those it missed, then this block's. Where there is no room for them all it lets every note go instead of
    // losing the end of one
    const bool crowded = nLate + b.numMidi > kShmMaxMidi;
    if (b.hush || crowded) nLate = 0;
    s.hush = b.hush || oweHush || crowded;
    oweHush = false;
    std::copy_n(late, nLate, s.midi);
    int n = nLate;
    for (int i = 0; i < b.numMidi && n < kShmMaxMidi; ++i) {
        s.midi[n] = b.midi[i];
        s.midi[n++].offset = std::clamp(b.midi[i].offset - b.base, 0, b.frames - 1);
    }
    s.numMidi = n;
    nLate = 0;
    // the settings: those it missed as far as there is room before this block's, the rest with the next
    const int fits = std::min(nLateParams, kShmMaxParams - std::min(b.numParams, kShmMaxParams));
    std::copy_n(lateParams, fits, s.params);
    std::copy(lateParams + fits, lateParams + nLateParams, lateParams);
    nLateParams -= fits;
    n = fits;
    for (int i = 0; i < b.numParams && n < kShmMaxParams; ++i) {
        s.params[n] = b.params[i];
        s.params[n++].offset = std::clamp(b.params[i].offset - b.base, 0, b.frames - 1);
    }
    s.numParams = n;
    s.sound = b.in[0] != nullptr;
    s.key = b.in[2] != nullptr;
    const int at = int(now_ % kShmRing), first = std::min(b.frames, kShmRing - at);
    for (int c = 0; c < 4; ++c) if (b.in[c] != nullptr) {
        std::copy_n(b.in[c], first, shm->in[c] + at);
        std::copy_n(b.in[c] + first, b.frames - first, shm->in[c]);
    }
    if (runs[0].to == now_) runs[0].to = clock;
    else {
        std::copy_backward(runs, runs + 7, runs + 8);
        runs[0] = { now_, clock };
    }
    to[asked % kShmTasks] = clock;
    sentAt[asked % kShmTasks] = last = now;
    shm->asked.store(++asked, std::memory_order_seq_cst);
    go.ring();
}

bool SandboxClientInstance::finish(const ExternalBlock& b) {
    if (!took) return false;
    took = false;
    const int64_t from = now_ - delay.load(std::memory_order_relaxed), end = from + b.frames;
    const int early = int(std::clamp<int64_t>(since - from, 0, b.frames)); // (frames from before there was anything)
    for (float* x : b.out) std::fill_n(x, early, 0.f);
    if (early == b.frames) return true;
    blocks.fetch_add(1, std::memory_order_relaxed);
    if (from + early < gone) return false; // (the slot fades out)
    const bool sent = std::any_of(std::begin(runs), std::end(runs), [&](const Run& r) { return r.from <= from + early && end <= r.to; });
    if (sent && offline.load(std::memory_order_relaxed)) wait(end);
    else look();
    if (!sent || doneTo < end) {
        behind = behind || sent;
        missed.fetch_add(1, std::memory_order_relaxed);
        return false;
    }
    const int n = b.frames - early, at = int((from + early) % kShmRing), first = std::min(n, kShmRing - at);
    for (int c = 0; c < 2; ++c) {
        std::copy_n(shm->out[c] + at, first, b.out[c] + early);
        std::copy_n(shm->out[c], n - first, b.out[c] + early + first);
    }
    return true;
}

// ================================================================ the watcher
// The audio thread finds one that hangs when it sends it the next block; but there may be none: the song was stopped with the
// device, or the slot is bypassed. The time counted is what this thread was awake for, so a Mac that slept proves nothing
bool SandboxClientInstance::stalled(int64_t now) {
    const uint32_t d = shm->done.load(std::memory_order_acquire);
    const int ms = int(std::min<int64_t>((now - sawAt) / 1000000, 200));
    sawAt = now;
    if (d != sawDone || d == shm->asked.load(std::memory_order_acquire) || busy > 0) { sawDone = d; waited = 0; return false; }
    waited += ms;
    return waited > (offline ? int(offlineBlock / 1000000) + hungWatch : hungWatch);
}

void SandboxClientInstance::watch() {
    SandboxHeader h;
    std::vector<uint8_t> bytes;
    while (!closing) {
        const Got g = over ? Got::Gone : recvMsg(control, h, bytes, 100, { 20000, &over });
        if (hung.load(std::memory_order_acquire)) {
            fail("It stopped answering");
            const int w = worker.exchange(noWorker);
            killWorker(w);
            leaveWorker(w);
            break;
        }
        if (stalled(externalNow())) { hung = true; over = true; continue; }
        if (g == Got::Nothing) continue;
        if (g == Got::Gone) {
            if (closing) break;
            int st = 0, r = 0;
            for (int i = 0; i < 40 && (r = waitWorker(worker, st)) == 0; ++i) ::usleep(25000);
            if (const int w = worker.exchange(noWorker); r == 0) { killWorker(w); leaveWorker(w); } // (it hung up, and lives)
            fail(r > 0 ? howItEnded(st) : "It is gone");
            break;
        }
        const auto type = SandboxMsgType(h.type);
        if (type == SandboxMsgType::StateNow) {
            { const std::lock_guard<std::mutex> lock(mu); lastState = bytes; }
            if (h.seq != 0 && onState) onState(serial, bytes);
            continue;
        }
        if (type == SandboxMsgType::WindowNow) {
            if (onWindow) onWindow(windowFromJson(Json::parse(std::string(bytes.begin(), bytes.end()))));
            continue;
        }
        const std::lock_guard<std::mutex> lock(mu);
        if (const auto it = answers.find(h.seq); it != answers.end()) {
            it->second = { true, type, std::move(bytes) };
            came.notify_all();
        }
    }
}

// ================================================================ the message thread
bool SandboxClientInstance::ask(SandboxMsgType type, const void* data, size_t n, std::vector<uint8_t>& answer, int ms) const {
    if (over || health() == PluginState::Crashed || health() == PluginState::Missing) return false;
    const auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds(ms); // (the whole of it: there and back)
    const auto left = [&] { return int(std::max<int64_t>(1, std::chrono::duration_cast<std::chrono::milliseconds>(until - std::chrono::steady_clock::now()).count())); };
    uint64_t me = 0;
    {
        const std::lock_guard<std::mutex> lock(mu);
        answers[me = ++seq];
    }
    bool sent = false;
    if (std::unique_lock<std::timed_mutex> lock(sending, until); lock) sent = sendMsg(control, type, me, data, n, { left(), &over });
    const auto off = [&] { return over || health() == PluginState::Crashed; };
    std::unique_lock<std::mutex> lock(mu);
    if (sent) came.wait_until(lock, until, [&] { return answers[me].here || off(); });
    Answer got = std::move(answers[me]);
    answers.erase(me);
    lock.unlock();
    const bool right = got.here && got.type == (type == SandboxMsgType::GetState ? SandboxMsgType::Blob : SandboxMsgType::Reply);
    if (right) answer = std::move(got.bytes);
    else if (!off()) { // (its message thread is stuck, or what it says makes no sense: it is of no more use)
        auto* const self = const_cast<SandboxClientInstance*>(this);
        self->fail(got.here ? "It answered something else" : "It stopped answering");
        self->end(true);
    }
    return right;
}

bool SandboxClientInstance::ask(SandboxMsgType type, const Json& j, Json& answer, int ms) const {
    const std::string s = j.dump();
    std::vector<uint8_t> bytes;
    if (!ask(type, s.data(), s.size(), bytes, ms)) return false;
    bool ok = false;
    answer = Json::parse(std::string(bytes.begin(), bytes.end()), &ok);
    return ok;
}

// between the two the audio thread leaves the plug-in alone, and keeps for it what it misses
void SandboxClientInstance::pause(bool yes) {
    if (yes) {
        ++busy;
        while (inside.load(std::memory_order_seq_cst)) std::this_thread::yield(); // (a block that was on its way when that was said)
        return;
    }
    busyUntil = externalNow();
    --busy;
}

namespace {
struct Busy {
    SandboxClientInstance& x;
    explicit Busy(SandboxClientInstance& c) : x(c) { x.pause(true); }
    ~Busy() { x.pause(false); }
};
} // namespace

void SandboxClientInstance::prepare(double sampleRate, int max) {
    rate = sampleRate;
    maxBlock = std::clamp(max, 16, kShmMaxFrames);
    const Busy b(*this);
    Json q = Json::object(), a;
    q.set("sampleRate", rate);
    q.set("maxBlock", maxBlock);
    q.set("offline", offline.load());
    ask(SandboxMsgType::Prepare, q, a, 20000);
    delay = maxBlock;
    fresh = true;
    held = false;
    info.reportedLatencySamples = latencySamples();
}

void SandboxClientInstance::prepare(double sampleRate, int max, bool forRender) {
    offline = forRender;
    prepare(sampleRate, max);
}

void SandboxClientInstance::setOffline(bool yes) {
    if (offline.exchange(yes) != yes) prepare(rate, maxBlock);
}

void SandboxClientInstance::reset() {
    const Busy b(*this);
    Json a;
    ask(SandboxMsgType::Reset, Json::object(), a, 10000);
    fresh = true;
}

bool SandboxClientInstance::setParam(uint32_t id, float v) {
    Json q = Json::object(), a;
    q.set("id", double(id));
    q.set("value", std::clamp(v, 0.f, 1.f));
    return ask(SandboxMsgType::SetParam, q, a, 10000) && a["ok"].num(0) != 0;
}

float SandboxClientInstance::getParam(uint32_t id) const {
    Json q = Json::object(), a;
    q.set("id", double(id));
    return ask(SandboxMsgType::GetParam, q, a, 10000) ? float(a["value"].num(0)) : 0.f;
}

std::string SandboxClientInstance::textOf(uint32_t id) const {
    Json q = Json::object(), a;
    q.set("id", double(id));
    return ask(SandboxMsgType::GetParam, q, a, 10000) ? a["text"].str("") : std::string();
}

bool SandboxClientInstance::openWindow(const std::string& title, bool unseen, std::string& why) {
    Json q = Json::object(), a;
    q.set("title", title);
    q.set("unseen", unseen);
    if (!ask(SandboxMsgType::OpenWindow, q, a, 30000)) { why = trouble().empty() ? "It is not open" : trouble(); return false; }
    why = a["error"].str("");
    return a["ok"].num(0) != 0;
}

void SandboxClientInstance::closeWindow() {
    Json a;
    ask(SandboxMsgType::CloseWindow, Json::object(), a, 10000);
}

std::vector<PluginParamDesc> SandboxClientInstance::parameters() const {
    Json a;
    return ask(SandboxMsgType::Params, Json::object(), a, 10000) ? paramsFromJson(a) : std::vector<PluginParamDesc>();
}

bool SandboxClientInstance::getState(std::vector<uint8_t>& out) const {
    std::vector<uint8_t> bytes;
    const bool here = ask(SandboxMsgType::GetState, nullptr, 0, bytes, 20000);
    const std::lock_guard<std::mutex> lock(mu);
    if (here && !bytes.empty()) lastState = std::move(bytes); // (one that will not say is as it last said)
    out = lastState;
    return !out.empty();
}

bool SandboxClientInstance::tellNow() {
    Json a;
    return ask(SandboxMsgType::TellNow, Json::object(), a, 20000) && a["ok"].num(0) != 0;
}

bool SandboxClientInstance::setState(const std::vector<uint8_t>& data) {
    const Busy b(*this);
    forget = true;
    std::vector<uint8_t> a;
    if (!ask(SandboxMsgType::SetState, data.data(), data.size(), a, 30000)) return false;
    info.reportedLatencySamples = latencySamples();
    if (Json::parse(std::string(a.begin(), a.end()))["ok"].num(0) == 0) return false;
    const std::lock_guard<std::mutex> lock(mu);
    lastState = data; // (now that it has it: a crash goes back to what it was, not to what it would not have)
    return true;
}

void SandboxClientInstance::setWorkgroup(uint32_t port) {
#if defined(__APPLE__)
    if (port == 0 || health() != PluginState::Live || !door.send(port)) return;
    Json a;
    ask(SandboxMsgType::Workgroup, Json::object(), a, 10000);
#else
    (void) port;
#endif
}

} // namespace s88::host
#endif
