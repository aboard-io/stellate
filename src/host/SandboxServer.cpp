#include "SandboxServer.h"
#include "SandboxBells.h"

#if S88_HAS_POSIX_IPC
#include <algorithm>
#include <csignal>
#include <mutex>
#include <thread>
#include <unistd.h>
#include <utility>

namespace s88::host {

void dieQuietly() {
    for (const int s : { SIGSEGV, SIGBUS, SIGILL, SIGFPE, SIGABRT, SIGTRAP, SIGSYS }) ::signal(s, [](int n) { ::_exit(128 + n); });
    ::signal(SIGPIPE, SIG_IGN);
}

// A line that breaks is not enough: one that hangs in its plug-in's code never comes back to look at it
void dieWithTheApp() {
    std::thread([app = ::getppid()] {
        while (app > 1 && ::getppid() == app) ::usleep(500000);
        ::_exit(0);
    }).detach();
}

void tellScan(const std::vector<PluginSlotSpec>& found, const std::string& error) {
    Json o = Json::object(), list = Json::array();
    for (const auto& s : found) list.push(specToJson(s));
    o.set("plugins", list);
    if (!error.empty()) o.set("error", error);
    const std::string s = o.dump();
    for (size_t at = 0; at < s.size();) {
        const ssize_t r = ::write(kScanFd, s.data() + at, s.size() - at);
        if (r <= 0) break;
        at += size_t(r);
    }
}

namespace {
struct Server {
    const Maker& maker;
    ShmLine* const shm = mapShm(kShmFd);
    Bell go, back;
    Door door;
    std::shared_ptr<ExternalPluginInstance> plugin;
    std::atomic<bool> ready { false };
    // the main thread has the plug-in to itself while it is prepared or given a state: the audio thread stands aside between two
    // blocks. No lock, so that it never waits for the main thread in the middle of one
    std::atomic<uint32_t> aside { 0 }, stood { 0 }, back_ { 0 }; // asked to for the nth time; it does; it need not any more
    std::mutex writing;             // one message at a time: the socket's thread and the main one both have things to say
    std::atomic<uint32_t> group { 0 };
    std::atomic<int> pace { 0 };    // changed: the thread asks for its priority again
    double rate = 48000.0;
    int maxBlock = 512;
    std::atomic<bool> render { false }; // it is to be as fast as it can, not on time
    std::vector<float> in[4], out[2]; // the block it is at work on, in one piece
    bool changed = false, byHand = false; // since its state was last told; and in its own window
    // Not every plug-in says what was done in its window. So what it is set to when that opens is kept (last), and looked at
    // again when somebody asks (all: its window has been open since), and when it has closed (shut), if the song moved nothing meanwhile
    bool all = false;
    std::atomic<bool> shut { false }, moved { false };
    std::vector<uint8_t> last;
    std::atomic<uint32_t> from { 0 };     // the blocks before this one were for the state that it had then
    bool owes = false;                    // (the audio thread's) notes were in them, so whatever sounds is let go
    std::thread audio;

    explicit Server(const Maker& m) : maker(m) {
        for (auto& x : in) x.assign(size_t(kShmMaxFrames), 0.f);
        for (auto& x : out) x.assign(size_t(kShmMaxFrames), 0.f);
    }

    void send(SandboxMsgType type, uint64_t seq, const void* data, size_t bytes) {
        const std::lock_guard<std::mutex> lock(writing);
        if (!sendMsg(kControlFd, type, seq, data, bytes, { 60000 })) ::_exit(0); // (the app is gone, or will not hear any more)
    }
    void reply(uint64_t seq, const Json& j) { const std::string x = j.dump(); send(SandboxMsgType::Reply, seq, x.data(), x.size()); }
    template <class F> void alone(F&& f) {
        const uint32_t n = ++aside;
        go.ring(); // (it may be asleep)
        while (audio.joinable() && stood != n) ::usleep(200); // (one that hangs is not waited for longer than the app does)
        f();
        back_ = n;
    }
    void yes(uint64_t seq, bool ok) { Json j = Json::object(); j.set("ok", ok); reply(seq, j); }

    // ---- its audio thread
    void play() {
        Membership member;
        int paced = -1;
        for (;;) {
            if (const uint32_t n = aside; n != back_) {
                stood = n;
                while (back_ != n) ::usleep(200);
            }
            if (const int p = pace.load(); p != paced) {
                paced = p;
                if (!render) audioThreadPriority(rate, maxBlock); // (one that never rests has no business before the audio that plays)
            }
            if (const uint32_t g = group.exchange(0); g != 0) shm->inGroup = member.join(g);
            const uint32_t next = shm->done.load(std::memory_order_relaxed);
            if (next == shm->asked.load(std::memory_order_acquire)) { go.wait(100000000); continue; }
            const int64_t woke = externalNow();
            shm->wokeAt.store(woke, std::memory_order_relaxed);
            if (int32_t(next - from.load(std::memory_order_acquire)) < 0) drop(shm->tasks[next % kShmTasks]);
            else block(shm->tasks[next % kShmTasks]);
            const int64_t end = externalNow();
            shm->workNs.store(end - woke, std::memory_order_relaxed);
            shm->doneAt.store(end, std::memory_order_relaxed);
            shm->done.store(next + 1, std::memory_order_seq_cst);
            if (shm->waiting.load(std::memory_order_seq_cst) != 0) back.ring();
        }
    }
    void drop(const ShmTask& t) { // (the app does not listen to what comes of it: SandboxClientInstance::forget)
        owes = owes || t.numMidi > 0 || t.hush != 0;
        const int n = std::clamp(int(t.frames), 0, kShmMaxFrames), at = int(uint64_t(t.from) % kShmRing), first = std::min(n, kShmRing - at);
        for (auto& x : shm->out) { std::fill_n(x + at, first, 0.f); std::fill_n(x, n - first, 0.f); }
    }
    void block(const ShmTask& t) {
        ExternalBlock b;
        b.frames = std::clamp(int(t.frames), 0, kShmMaxFrames);
        const int at = int(uint64_t(t.from) % kShmRing), first = std::min(b.frames, kShmRing - at);
        for (int c = 0; c < 4; ++c) {
            if (!(c < 2 ? t.sound : t.key)) continue;
            std::copy_n(shm->in[c] + at, first, in[c].data());
            std::copy_n(shm->in[c], b.frames - first, in[c].data() + first);
            b.in[c] = in[c].data();
        }
        for (int c = 0; c < 2; ++c) b.out[c] = out[c].data();
        b.midi = t.midi;
        b.numMidi = std::clamp(int(t.numMidi), 0, kShmMaxMidi);
        b.params = t.params;
        b.numParams = std::clamp(int(t.numParams), 0, kShmMaxParams);
        if (b.numParams > 0) moved = true;
        b.at = t.at;
        b.hush = t.hush != 0 || std::exchange(owes, false);
        if (!ready || b.frames > maxBlock || !plugin->process(b)) {
            for (float* x : b.out) std::fill_n(x, b.frames, 0.f);
            shm->refused.fetch_add(1, std::memory_order_relaxed);
        }
        for (int c = 0; c < 2; ++c) {
            std::copy_n(out[c].data(), first, shm->out[c] + at);
            std::copy_n(out[c].data() + first, b.frames - first, shm->out[c]);
        }
        if (ready) shm->latency.store(plugin->latencySamples(), std::memory_order_relaxed);
    }

    // ---- what the app asks, on the main thread
    void hear(SandboxMsgType type, uint64_t seq, const std::vector<uint8_t>& bytes) {
        const Json q = type == SandboxMsgType::SetState || bytes.empty() ? Json() : Json::parse(std::string(bytes.begin(), bytes.end()));
        if (type == SandboxMsgType::Hello) { yes(seq, hello(q["door"].str(""))); return; }
        if (type == SandboxMsgType::Load) {
            maker.load(specFromJson(q), [this, seq](std::shared_ptr<ExternalPluginInstance> p, const std::string& error) {
                plugin = std::move(p);
                if (plugin) plugin->onWindow = [this](const PluginWindowNews& n) {
                    if (n.what == PluginWindowNews::Closed) shut = true;
                    const std::string s = windowToJson(n).dump();
                    send(SandboxMsgType::WindowNow, 0, s.data(), s.size());
                };
                Json a = plugin ? specToJson(plugin->spec()) : Json::object();
                a.set("ok", plugin != nullptr);
                if (!plugin) a.set("error", error.empty() ? std::string("It did not open") : error);
                reply(seq, a);
            });
            return;
        }
        if (plugin == nullptr) { yes(seq, false); return; }
        switch (type) {
        case SandboxMsgType::Prepare: {
            alone([&] {
                rate = q["sampleRate"].num(48000.0);
                maxBlock = std::clamp(q["maxBlock"].integer(512), 1, kShmMaxFrames);
                render = q["offline"].num(0) != 0;
                plugin->setOffline(render);
                plugin->prepare(rate, maxBlock);
                shm->latency = plugin->latencySamples();
                ready = true;
                ++pace;
            });
            yes(seq, true);
            break;
        }
        case SandboxMsgType::Reset: {
            alone([&] { plugin->reset(); });
            yes(seq, true);
            break;
        }
        case SandboxMsgType::SetParam:
            changed = moved = true;
            yes(seq, plugin->setParam(uint32_t(q["id"].num(0)), float(q["value"].num(0))));
            break;
        case SandboxMsgType::GetParam: {
            Json a = Json::object();
            a.set("value", plugin->getParam(uint32_t(q["id"].num(0))));
            a.set("text", plugin->textOf(uint32_t(q["id"].num(0))));
            reply(seq, a);
            break;
        }
        case SandboxMsgType::Params: reply(seq, paramsToJson(plugin->parameters())); break;
        case SandboxMsgType::GetState: {
            std::vector<uint8_t> st;
            state(st);
            send(SandboxMsgType::Blob, seq, st.data(), st.size());
            break;
        }
        case SandboxMsgType::OpenWindow: {
            std::string why;
            Json a = Json::object();
            if (!all) state(last);
            if (!all) moved = false;
            all = true;
            shut = false;
            a.set("ok", plugin->openWindow(q["title"].str(""), q["unseen"].num(0) != 0, why));
            if (!why.empty()) a.set("error", why);
            reply(seq, a);
            break;
        }
        case SandboxMsgType::CloseWindow:
            plugin->closeWindow();
            yes(seq, true);
            break;
        case SandboxMsgType::TellNow:
            yes(seq, rest(true));
            break;
        case SandboxMsgType::SetState: {
            bool ok = false;
            alone([&] { from = shm->asked.load(std::memory_order_acquire); ok = plugin->setState(bytes); shm->latency = plugin->latencySamples(); });
            plugin->touched(); // (what it had not told of yet is gone with the state that it was in)
            changed = true;
            byHand = false;
            if (all) { state(last); moved = false; }
            yes(seq, ok);
            break;
        }
        default: yes(seq, false);
        }
    }
    bool hello(const std::string& name) {
        if (shm == nullptr || shm->magic != kSandboxMagic || shm->version != kSandboxVersion || !door.knock(name)) return false;
#if defined(__APPLE__)
        go.take(door.receive(5000));
        back.take(door.receive(5000));
        if (go.port == MACH_PORT_NULL || back.port == MACH_PORT_NULL) return false;
#else
        go.sem = &shm->go;
        back.sem = &shm->back;
#endif
        audio = std::thread([this] { play(); });
        return true;
    }
    // Once what the user did to it has been still for half a second, the app is told the state: if it dies, that is what comes back
    // (atOnce: what a hand did, without the half second. Somebody is about to render the song, or to save it. Then it is asked
    // whatever it said of itself.) False: it would not say
    bool rest(bool atOnce = false) {
        if (plugin == nullptr) return true;
        if (plugin->unlaid()) alone([&] { plugin->prepare(rate, maxBlock); shm->latency = plugin->latencySamples(); });
        if (plugin->touched()) {
            changed = byHand = true;
            if (!atOnce) return true;
        }
        if (!plugin->keeps()) return true;
        const bool compare = all && (atOnce || (shut && !moved));
        if (!atOnce && !changed && !compare) return true;
        std::vector<uint8_t> st;
        if (!state(st)) return false;
        if (compare && st != last) byHand = true;
        const bool tell = byHand || (changed && !atOnce);
        if (tell) send(SandboxMsgType::StateNow, byHand ? 1 : 0, st.data(), st.size());
        if (all && (byHand || compare)) { last = std::move(st); moved = false; if (shut) all = false; }
        if (tell) changed = byHand = false;
        return true;
    }
    bool state(std::vector<uint8_t>& st) const { return plugin->getState(st) && !st.empty(); }
};
} // namespace

void serve(const Maker& maker) {
    static Server* const s = new Server(maker); // (never destroyed: the process ends with it)
    quietPipe(kControlFd);
    SandboxHeader h;
    std::vector<uint8_t> bytes;
    constexpr int64_t every = 500000000; // (by the clock, however much the app has to ask meanwhile)
    static std::atomic<bool> resting { false };
    for (int64_t look = externalNow() + every;;) {
        const Got g = recvMsg(kControlFd, h, bytes, std::clamp(int((look - externalNow()) / 1000000), 0, 500), { 60000 });
        if (g == Got::Gone || (g == Got::Message && SandboxMsgType(h.type) == SandboxMsgType::Shutdown)) break;
        if (externalNow() >= look) {
            look = externalNow() + every;
            if (!resting.exchange(true)) maker.onMain([] { s->rest(); resting = false; }); // (a busy main thread has one to do, not a hundred)
        }
        if (g == Got::Nothing) continue;
        if (SandboxMsgType(h.type) == SandboxMsgType::Workgroup) { // (here, not on the main thread: a port waits at the door)
#if defined(__APPLE__)
            const uint32_t p = s->door.receive(1000);
            if (const uint32_t old = s->group.exchange(p); old != 0) mach_port_deallocate(mach_task_self(), old);
#endif
            s->yes(h.seq, true);
            continue;
        }
        auto all = std::make_shared<std::vector<uint8_t>>(std::move(bytes)); // (it may be a hundred megabytes: not copied)
        bytes = {};
        maker.onMain([type = SandboxMsgType(h.type), seq = h.seq, all] { s->hear(type, seq, *all); });
    }
    // the app is gone, or wants this no more: the plug-in may tidy up, but it is not waited for
    std::atomic<bool> gone { false };
    maker.onMain([&gone] {
        if (s->shm != nullptr) s->alone([] { s->ready = false; });
        s->plugin.reset();
        gone = true;
    });
    for (int i = 0; i < 100 && !gone; ++i) ::usleep(10000);
    ::_exit(0);
}

} // namespace s88::host
#endif
