// Other makers' plug-ins in processes of their own (docs/PLUGIN-HOSTING.md 1), with s88-plugin-host.app itself: our probe as
// a VST3 and as an Audio Unit, two bundles that go wrong when they are scanned, our own Bucket and Silverfish where they are
// built, and Apple's Audio Units by their ids. Nothing of the user's is opened, and nothing is installed.
#include "../src/host/CarriedStates.h"
#include "../src/host/OfflineRender.h"
#include "../src/host/PluginConsent.h"
#include "../src/host/PluginHostManager.h"
#include "../src/host/SandboxClient.h"
#include "../src/stellate88/Studio.h"
#include <atomic>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <mutex>
#include <unistd.h>

using namespace s88;
using namespace s88::host;
namespace fs = std::filesystem;

namespace {
constexpr double SR = 48000;
constexpr int N = 256;
int fails = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    std::fflush(stdout);
    if (!ok) ++fails;
}

// a slot played by hand, as the engine plays it. What a run brings back is the block before it (N is the longest block there is):
// play() is a block and what came of it
struct Rig {
    std::shared_ptr<ExternalHostSlot> slot;
    std::vector<float> in[4], out[2];
    int n;
    int64_t pos = 0;
    ExternalTransport at;
    std::vector<ExternalMidiMsg> midi;
    std::vector<ExternalParamEvent> params;
    bool live = false;      // by the clock, as a device would. Else each block is done before the next, however busy the Mac
    int64_t due = 0;
    double took = 0, worst = 0;
    explicit Rig(std::shared_ptr<ExternalHostSlot> s, int frames = N) : slot(std::move(s)), n(frames) {
        for (auto& x : in) x.assign(size_t(n), 0.f);
        for (auto& x : out) x.assign(size_t(n), 0.f);
    }
    bool run(bool key = false) {
        ExternalBlock b;
        for (int c = 0; c < (key ? 4 : 2); ++c) b.in[c] = in[c].data();
        for (int c = 0; c < 2; ++c) b.out[c] = out[c].data();
        b.frames = n;
        b.midi = midi.data(); b.numMidi = int(midi.size());
        b.params = params.data(); b.numParams = int(params.size());
        b.at = at;
        b.at.samplePos = pos;
        const int64_t t = externalNow();
        slot->begin(b, true);
        const bool ok = slot->finish(b, true);
        took = double(externalNow() - t) * 1e-6;
        worst = std::max(worst, took);
        midi.clear(); params.clear();
        pos += n;
        if (live) {
            due = std::max(due, t - 20000000) + int64_t(1e9 * n / SR);
            if (const int64_t left = due - externalNow(); left > 0) ::usleep(useconds_t(left / 1000));
        } else if (slot->live) {
            const auto* const c = static_cast<const SandboxClientInstance*>(slot->live.get());
            for (int i = 0; i < 20000 && !c->idle() && c->health() == PluginState::Live; ++i) ::usleep(100);
        }
        return ok;
    }
    bool play(bool key = false) { run(key); return run(key); }
    float peak() const { float p = 0; for (const auto& x : out) for (float v : x) p = std::max(p, std::fabs(v)); return p; }
    void fill(float v) { for (int c = 0; c < 2; ++c) std::fill(in[c].begin(), in[c].end(), v); }
};

uint32_t idOf(const std::shared_ptr<ExternalHostSlot>& s, const std::string& name) {
    for (const auto& p : s->live->parameters()) if (p.name == name) return p.id;
    return ~0u;
}
// the number of the slot's worker (SandboxClient.h), or 0 where there is none that lives
int workerOf(const std::shared_ptr<ExternalHostSlot>& s) {
    auto* const c = s && s->live ? dynamic_cast<SandboxClientInstance*>(s->live.get()) : nullptr;
    return c != nullptr && c->health() == PluginState::Live ? std::max(0, c->workerNo()) : 0;
}
bool goneSoon(int worker) { for (int i = 0; i < 150 && !workerGone(worker); ++i) ::usleep(20000); return workerGone(worker); }
bool near(float a, float b, float by = 1e-4f) { return std::fabs(a - b) < by; }

void probe(PluginHostManager& mgr, PluginSlotSpec spec, const std::string& kind) {
    std::string err;
    auto s = mgr.loadSlot("t0.p0", spec, SR, N, &err);
    check(s->live != nullptr, kind + ": it opens in a process of its own " + err);
    if (!s->live) return;
    const auto params = s->live->parameters();
    const uint32_t gain = idOf(s, "Gain"), late = idOf(s, "Late"), fault = idOf(s, "Fault"), tell = idOf(s, "Tell"), load = idOf(s, "Load");
    check(gain != ~0u && late != ~0u && params.size() >= 5, kind + ": its parameters come with their own ids (" + std::to_string(params.size()) + ")");
    {
        Rig r(s);
        r.fill(0.5f);
        r.run(); r.run();
        check(near(r.out[0][100], 0.5f), kind + ": sound goes there and comes back");
        r.params = { { 128, gain, 0.25f } };
        r.play();
        const bool stepped = near(r.out[0][120], 0.5f) && near(r.out[0][130], 0.25f);
        check(stepped, kind + ": a parameter moves inside a block, at its sample (" + std::to_string(r.out[0][120]) + ", " + std::to_string(r.out[0][130]) + ")");
        r.params = { { 0, gain, 0.5f } };
        r.fill(0);
        r.midi = { { 100, 0x90, 60, 100, 0 }, { 200, 0x80, 60, 0, 0 } };
        r.play();
        check(near(r.out[0][99], 0) && near(r.out[0][100], 0.25f) && near(r.out[1][199], 0.25f) && near(r.out[0][200], 0), kind + ": notes begin and end on their samples");
        std::fill(r.in[2].begin(), r.in[2].end(), 0.125f);
        std::fill(r.in[3].begin(), r.in[3].end(), 0.0625f);
        r.play(true);
        check(near(r.out[0][50], 0.125f) && near(r.out[1][50], 0.0625f), kind + ": its side chain is heard (" + std::to_string(r.out[0][50]) + ", " + std::to_string(r.out[1][50]) + ")");
        r.params = { { 0, tell, 1.f } };
        r.at.playing = 1;
        r.at.bpm = 100;
        r.pos = 480000;
        r.play();
        check(near(r.out[0][10], float((480000 + 10) / 1048576.0), 2e-6f), kind + ": it knows where the song is");
        r.at.playing = 0;
        r.params = { { 0, tell, 0.f }, { 0, late, 0.25f } };
        for (int i = 0; i < 100 && s->live->latencySamples() != N + 1024; ++i) { r.run(); ::usleep(5000); } // (an Audio Unit says so a little later)
        check(s->live->latencySamples() == N + 1024, kind + ": a latency that changes while it plays is known (" + std::to_string(s->live->latencySamples()) + ")");
    }
    { // ---- a hand on it while a line of automation moves something else, and what only comes along with that
        std::atomic<int> byHand { 0 };
        const auto before = mgr.onState;
        mgr.onState = [&byHand](uint64_t, const std::vector<uint8_t>&) { ++byHand; };
        const auto h = mgr.loadSlot("t0.p3", spec, SR, N, &err); // (one of its own: it is told where to report as it is loaded)
        const uint32_t hand = idOf(h, "Hand");
        Rig r(h);
        r.live = true;
        const auto lined = [&](float to, double seconds) { // Load, moved all the time; and Hand once
            const int blocks = int(seconds * SR / N);
            for (int i = 0; i < blocks; ++i) {
                r.params = { { 0, load, float(i % 100) * 1e-5f } };
                if (i == blocks / 3) r.params.push_back({ 0, hand, to });
                r.run();
            }
        };
        lined(1.f, 2.5); // (two of these are the whole range: 1 is "2", moves of itself)
        const int itself = byHand.exchange(0);
        lined(0.5f, 2.5);
        check(hand != ~0u && itself == 0 && byHand > 0 && near(h->live->getParam(gain), 0.3f), kind + ": a hand on it is known from what moves by the song's doing (" + std::to_string(itself) + ", " + std::to_string(byHand.load()) + ")");
        mgr.onState = before;
        mgr.unloadSlot("t0.p3");
    }
    // ---- the state, there and back into another process
    std::vector<uint8_t> state;
    s->live->setParam(gain, 0.75f);
    { Rig r(s); r.run(); }
    { // ---- its maker's window: made and not shown, since nobody wants a test's on his screen
        std::mutex mu;
        std::vector<PluginWindowNews> news;
        mgr.onWindow = [&](uint64_t, const PluginWindowNews& n) { const std::lock_guard<std::mutex> lock(mu); news.push_back(n); };
        const auto w = mgr.loadSlot("t2.p0", spec, SR, N);
        const auto had = [&](PluginWindowNews::What what) {
            for (int i = 0; i < 100; ++i, ::usleep(20000)) {
                const std::lock_guard<std::mutex> lock(mu);
                for (const auto& n : news) if (n.what == what) return n;
            }
            PluginWindowNews none;
            none.text = "nothing came";
            return none;
        };
        std::string why;
        check(w->live && w->live->openWindow("Probe", true, why) && had(PluginWindowNews::Opened).text.empty(), kind + ": its window opens " + why);
        uint32_t turn = 0;
        for (const auto& p : params) if (p.name == "Hand") turn = p.id;
        w->live->setParam(turn, .5f); // (somebody turns its Gain)
        const auto m = had(PluginWindowNews::Moved);
        check(m.what == PluginWindowNews::Moved && m.id == gain && near(m.value, .3f, 1e-3f) && m.text == w->live->textOf(gain), kind + ": and says which setting a hand is on (" + m.text + ")");
        w->live->closeWindow();
        check(had(PluginWindowNews::Closed).what == PluginWindowNews::Closed && w->live->health() == PluginState::Live, kind + ": it closes, and the plug-in plays on");
        mgr.unloadSlot("t2.p0");
        mgr.onWindow = nullptr;
    }
    check(s->live->getState(state) && !state.empty(), kind + ": it gives its state (" + std::to_string(state.size()) + " bytes)");
    spec.stateBlob = state;
    auto again = mgr.loadSlot("t0.p1", spec, SR, N, &err);
    check(again->live && near(again->live->getParam(gain), 0.75f, 1e-3f) && again->live->latencySamples() == N + 1024, kind + ": another one with that state is the same");
    // ---- one that is too slow is silent for that block, and is back by itself
    if (again->live) {
        again->live->setParam(late, 0);
        again->live->setOffline(true);
        {
            Rig r(again, 32);
            r.live = true; // (it is not given the time it needs: a render takes it)
            r.fill(0.5f);
            r.params = { { 0, load, 1.f } };
            int all = 0;
            bool right = true;
            for (int i = 0; i < 100; ++i) { all += r.run(); if (i > N / 32 + 2) right = right && near(r.out[0][16], 0.75f, 1e-3f); }
            check(all == 100 && right, kind + ": a render waits for every block");
            r.params = { { 0, load, 0.f } };
            r.run();
        }
        again->live->setOffline(false);
        Rig r(again);
        r.live = true;
        r.fill(0.5f);
        for (int i = 0; i < 5; ++i) r.run();
        r.params = { { 0, load, 1.f } }; // (a thousandth of a second of work in every five: in time)
        int came = 0;
        for (int i = 0; i < 100; ++i) came += r.run();
        check(came >= 95, kind + ": work that takes a fifth of a block's time is done in time (" + std::to_string(came) + " of 100)");
        Rig q(again, 32); // (and now it has more to do than there is time for)
        q.live = true;
        q.fill(0.5f);
        int gone = 0;
        for (int i = 0; i < 1000; ++i) gone += !q.run();
        check(gone > 100 && again->currentState() == PluginState::Live && q.worst < 5, kind + ": one that is too slow is silent while it is behind, and the host never waits (" + std::to_string(gone) + " of 1000 blocks, " + std::to_string(q.worst) + " ms at the worst)");
        r.params = { { 0, load, 0.f } };
        r.due = 0;
        for (int i = 0; i < 40; ++i) r.run();
        check(near(r.out[0][200], 0.75f, 1e-3f), kind + ": and then it is heard again (" + std::to_string(r.out[0][200]) + ")");
    }
    mgr.unloadSlot("t0.p1");
    // ---- it crashes; it hangs; its state hangs. The app plays on, says why, and puts it back as it was
    const auto back = [&](const std::string& how) {
        const bool ok = mgr.reloadSlot("t0.p0", SR, N, &err);
        s = mgr.slot("t0.p0");
        const bool here = ok && workerOf(s) != 0;
        check(here && near(s->live->getParam(gain), 0.75f, 1e-3f) && s->live->latencySamples() == N + 1024, kind + ": after " + how + " it is loaded again with its state");
        return here;
    };
    {
        Rig r(s);
        r.fill(0.5f);
        r.run(); r.run();
        r.params = { { 0, fault, 1.f / 3.f } };
        r.live = true;
        for (int i = 0; i < 100; ++i) r.run();
        check(s->currentState() == PluginState::Crashed && r.peak() == 0.f && r.worst < 5, kind + ": one that crashes is silence (\"" + s->live->trouble() + "\")");
        if (!back("a crash")) return;
    }
    {
        Rig r(s);
        r.fill(0.5f);
        r.run(); r.run();
        r.params = { { 0, fault, 2.f / 3.f } };
        r.live = true;
        r.worst = 0;
        const int worker = workerOf(s);
        check(worker != 0, kind + ": it has a process");
        if (worker == 0) return;
        for (int i = 0; i < 280; ++i) r.run();
        ::usleep(300000);
        check(s->currentState() == PluginState::Crashed && r.peak() == 0.f && r.worst < 5, kind + ": one that hangs is silence, then given up (\"" + s->live->trouble() + "\", at worst " + std::to_string(r.worst) + " ms)");
        check(goneSoon(worker), kind + ": and its process is put an end to");
        if (!back("a hang")) return;
        // ---- its state hangs: whoever asks is told so in its time, and it is put an end to as well
        const int stuck = workerOf(s);
        { Rig x(s); x.params = { { 0, fault, 1.f } }; x.run(); x.run(); }
        const int64_t t = externalNow();
        std::vector<uint8_t> none;
        const bool had = s->live->getState(none); // (the last that was heard of it)
        const double secs = double(externalNow() - t) * 1e-9;
        check(had && secs > 1 && secs < 25 && s->currentState() == PluginState::Crashed && goneSoon(stuck), kind + ": one whose state hangs is given up after " + std::to_string(secs) + " s, and what it last said of itself is still known");
        if (!back("a state that hangs")) return;
        check(workerOf(s) != stuck, kind + ": in another process");
        const int was = workerOf(s);
        s->live->setParam(gain, 0.5f); // (nobody asks for its state now: it tells of its own accord)
        ::usleep(1600000);
        const int next = workerOf(s);
        check(next != 0 && next == was && killWorker(next), kind + ": one is ended from outside");
        if (next == 0) return;
        for (int i = 0; i < 100 && s->currentState() == PluginState::Live; ++i) ::usleep(20000);
        const bool ok = s->currentState() == PluginState::Crashed && mgr.reloadSlot("t0.p0", SR, N, &err);
        s = mgr.slot("t0.p0");
        check(ok && workerOf(s) != 0 && near(s->live->getParam(gain), 0.5f, 1e-3f), kind + ": what was last changed is kept without being asked for");
    }
    mgr.unloadSlot("t0.p0");
}

void apple(PluginHostManager& mgr) {
    for (const auto& [id, name] : { std::pair("aufx,dely,appl", "AUDelay"), std::pair("aufx,lpas,appl", "AULowpass"), std::pair("aumu,dls ,appl", "DLSMusicDevice") }) {
        PluginSlotSpec want;
        want.format = PluginFormat::AU;
        want.pluginId = id;
        std::string err;
        auto s = mgr.loadSlot("t2.p0", want, SR, N, &err);
        check(s->live != nullptr, std::string("Apple's ") + name + " opens by its id " + err);
        if (!s->live) continue;
        Rig r(s);
        float loud = 0;
        for (int b = 0; b < 200; ++b) {
            for (int i = 0; i < N; ++i) r.in[0][size_t(i)] = r.in[1][size_t(i)] = 0.3f * float(std::sin(0.02 * (b * N + i)));
            if (b == 4) r.midi = { { 0, 0x90, 60, 110, 0 } };
            r.run();
            if (b > 20) loud = std::max(loud, r.peak());
            if (s->spec.isInstrument) ::usleep(500); // (it loads its sounds as it goes)
        }
        std::vector<uint8_t> st;
        check(loud > 0.01f && s->live->getState(st), std::string("Apple's ") + name + " is heard (" + std::to_string(loud) + "), " + (s->spec.isInstrument ? "an instrument" : "an effect") + ", " + std::to_string(s->live->parameters().size()) + " parameters, a state of " + std::to_string(st.size()) + " bytes");
        if (s->spec.isInstrument) continue;
        std::fill(r.in[2].begin(), r.in[2].end(), 0.5f);
        r.in[3] = r.in[2];
        for (int b = 0; b < 20; ++b) r.run(true);
        check(s->currentState() == PluginState::Live, std::string("Apple's ") + name + " has no side chain, and one that is sent to it does no harm " + s->live->trouble());
    }
    mgr.unloadSlot("t2.p0");
}

void ours(PluginHostManager& mgr, const std::vector<PluginRegistryEntry>& found) {
    for (const auto& e : found) {
        if (e.spec.name != "Bucket" && e.spec.name != "Silverfish") continue;
        const std::string kind = e.spec.name + " (" + pluginFormatName(e.spec.format) + ")";
        std::string err;
        const int64_t t = externalNow();
        auto s = mgr.loadSlot("t3.p0", e.spec, SR, N, &err);
        const double secs = double(externalNow() - t) * 1e-9;
        check(s->live != nullptr, kind + " opens in " + std::to_string(secs) + " s " + err);
        if (!s->live) continue;
        Rig r(s);
        float loud = 0;
        for (int b = 0; b < 300; ++b) {
            if (!s->spec.isInstrument) for (int i = 0; i < N; ++i) r.in[0][size_t(i)] = r.in[1][size_t(i)] = b % 40 < 10 ? 0.3f * float(std::sin(0.03 * (b * N + i))) : 0.f;
            if (b % 100 == 20) r.midi = { { 17, 0x90, 60, 110, 0 } };
            if (b % 100 == 90) r.midi = { { 17, 0x80, 60, 0, 0 } };
            r.at.playing = 1;
            r.run();
            ::usleep(2000);
            if (b > 20) loud = std::max(loud, r.peak());
        }
        std::vector<uint8_t> st, back;
        s->live->getState(st);
        PluginSlotSpec same = e.spec;
        same.stateBlob = st;
        auto two = mgr.loadSlot("t3.p1", same, SR, N, &err);
        const bool kept = two->live && two->live->getState(back);
        const auto a = s->live->parameters(), b2 = two->live ? two->live->parameters() : a;
        bool alike = a.size() == b2.size();
        for (size_t i = 0; alike && i < a.size(); ++i) alike = near(a[i].value, b2[i].value, 2e-3f);
        // what we turn is not taken for somebody at its window; and the hidden controllers of a VST3 are not its settings
        std::atomic<int> byHand { 0 };
        const auto before = mgr.onState;
        mgr.onState = [&byHand](uint64_t, const std::vector<uint8_t>&) { ++byHand; };
        if (auto three = mgr.loadSlot("t3.p2", e.spec, SR, N, &err); three->live && !a.empty()) {
            for (int k = 0; k < 20; ++k) { three->live->setParam(a[0].id, float(k) / 20); ::usleep(20000); }
            ::usleep(2500000);
        }
        mgr.unloadSlot("t3.p2");
        mgr.onState = before;
        check(byHand == 0 && std::none_of(a.begin(), a.end(), [](const auto& p) { return p.name.rfind("MIDI CC", 0) == 0; }), kind + " says nothing of what we turned ourselves, and has only settings of its own");
        check(loud > 0.003f && kept && alike, kind + " is heard (" + std::to_string(loud) + "), " + (s->spec.isInstrument ? "an instrument" : "an effect") + ", " + std::to_string(a.size()) + " parameters, and has its state again (" + std::to_string(st.size()) + " bytes)");
        mgr.unloadSlot("t3.p1");
    }
    mgr.unloadSlot("t3.p0");
}
// The whole way: a song that names the plug-in, the engine that plays it, and the plug-in in its process
void inSong(PluginHostManager& mgr, const PluginSlotSpec& spec) {
    Studio st;
    st.engine().setHosting(true);
    st.prepare(SR, N);
    mgr.place = [&](int t, int k, std::shared_ptr<ExternalHostSlot> x, uint32_t g) { st.engine().setExternalSlot(t, k, std::move(x), g); };
    const std::string song = "{\"v\":3,\"name\":\"HOSTTEST\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"P\",\"mode\":0,\"level\":80,\"pan\":0,"
        "\"extPlugins\":[{\"slot\":1,\"format\":\"VST3\",\"isInstrument\":true,\"pluginId\":\"" + spec.pluginId + "\"}],"
        "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":1,\"n\":60,\"l\":2,\"v\":100}]}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],"
        "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"machine\":{\"dac\":\"CLEAN\"}}";
    check(st.setSong(song), "A song names a plug-in");
    std::string err;
    const auto s = mgr.loadSlot("t0.p1", spec, SR, N, &err);
    std::vector<float> L(N), R(N), t0(N), t1(N);
    std::vector<float*> to(size_t(2 * numTracks), nullptr);
    std::vector<float> got;
    const auto play = [&](int blocks) {
        for (int b = 0; b < blocks; ++b) {
            to[0] = t0.data(); to[1] = t1.data();
            st.engine().process(L.data(), R.data(), to.data(), N);
            got.insert(got.end(), t0.begin(), t0.end());
            st.idle();
            ::usleep(3000);
        }
    };
    play(4);
    got.clear();
    st.engine().command({ Command::Play });
    play(60);
    size_t from = 0;
    while (from < got.size() && std::fabs(got[from]) < 1e-4f) ++from;
    const auto c = static_cast<SandboxClientInstance*>(s->live.get())->count();
    // (the way to the plug-in and back is a block, which the whole song waits for: Pdc.h)
    check(from >= 5999 + N && from <= 6000 + N && st.engine().pdcDelay() == N, "and the engine plays it, its first note on its sample (" + std::to_string(from) + "; " + std::to_string(c.missed) + " of " + std::to_string(c.blocks) + " blocks late)");
    mgr.unloadSlot("t0.p1");
    play(2);
    got.clear();
    play(4);
    float left = 0;
    for (float x : got) left = std::max(left, std::fabs(x));
    check(left == 0.f, "Taken away, it is silent");
    mgr.place = nullptr;
}
// The same, by an engine and a process of its own, as fast as it goes
void offline(PluginHostManager& mgr, const std::vector<PluginRegistryEntry>& found) {
    const StateStore none;
    for (const auto& e : found) {
        RenderJob job;
        job.song = Json::parse("{\"v\":3,\"name\":\"R\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"P\",\"mode\":0,\"level\":80,\"pan\":0,"
            "\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
            "\"extPlugins\":[{\"slot\":0,\"format\":\"" + std::string(e.spec.format == PluginFormat::AU ? "AU" : "VST3") + "\",\"isInstrument\":" + (e.spec.isInstrument ? "true" : "false") + ",\"pluginId\":\"" + e.spec.pluginId + "\"}],"
            "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":1,\"n\":60,\"l\":2,\"v\":100}]}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],"
            "\"sections\":[{\"scene\":\"s1\",\"bars\":8}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"machine\":{\"dac\":\"CLEAN\"}}");
        for (int i = 0; i <= 128; ++i) job.times.push_back(i * 0.125);
        job.to = 128;
        job.take = { 0 };
        const RenderMade a = OfflineRender(mgr, none).run(job, {}), b = OfflineRender(mgr, none).run(job, {});
        const std::string name = e.spec.name + (e.spec.format == PluginFormat::AU ? " (Audio Unit)" : " (VST3)");
        check(a.take && b.take, name + " is rendered offline " + a.error + b.error);
        if (!a.take || !b.take) continue;
        long from = -1;
        float loud = 0, apart = 0, again = 0;
        bool sane = true;
        const float *p = nullptr, *q = nullptr;
        for (long i = 0; i < std::min(a.take->n, b.take->n); ++i) {
            a.take->run(i, 1, p);
            b.take->run(i, 1, q);
            for (int c = 0; c < 2; ++c) sane = sane && std::isfinite(p[c]) && std::isfinite(q[c]);
            loud = std::max(loud, std::fabs(p[0]));
            again = std::max(again, std::fabs(q[0]));
            apart = std::max(apart, std::fabs(p[0] - q[0]));
            if (from < 0 && std::fabs(p[0]) > 1e-4f) from = i;
        }
        // (a plug-in with noise or a free oscillator in it is not the same twice, and need not be)
        check(sane && loud > 0.001f && from >= 5990 && from < 8400 && again > loud * 0.7f && again < loud * 1.4f, name + " is heard, from " + std::to_string(from) + ", " + std::to_string(a.seconds) + " s in " + std::to_string(a.took) + " s; twice, it differs by " + std::to_string(apart));
    }
}

// ---- how large what they save is: every change of theirs is one more in the states' folder, which only grows
void sizes(PluginHostManager& mgr, const std::vector<PluginRegistryEntry>& found) {
    std::vector<PluginSlotSpec> all;
    for (const auto& e : found) all.push_back(e.spec);
    for (const char* id : { "aumu,dls ,appl", "aumu,samp,appl", "aufx,nbeq,appl", "aufx,mrev,appl", "aufx,dcmp,appl", "aufx,dely,appl" }) {
        PluginSlotSpec s;
        s.format = PluginFormat::AU;
        s.pluginId = s.name = id;
        all.push_back(s);
    }
    StateStore store(fs::path(mgr.registryPath()).parent_path().string() + "/states"), other;
    for (const auto& s : all) {
        std::vector<uint8_t> b;
        const auto slot = mgr.loadSlot("t7.p0", s, SR, N);
        if (!slot->live || !slot->live->getState(b)) continue;
        std::printf("     %-16s saves %zu bytes\n", s.name.c_str(), b.size());
        store.put(b);
    }
    mgr.unloadSlot("t7.p0");
    // ---- and all of them inside what a music program keeps of our plug-in
    std::vector<std::string> refs;
    for (const auto& f : fs::directory_iterator(fs::path(mgr.registryPath()).parent_path() / "states")) refs.push_back("sha256:" + f.path().stem().string());
    const CarriedStates::All none = CarriedStates().now();
    const auto through = [](const juce::ValueTree& all) { // a project's file
        juce::ValueTree project("project");
        project.appendChild(all, nullptr);
        juce::MemoryBlock block;
        { juce::MemoryOutputStream out(block, false); project.writeToStream(out); }
        return juce::ValueTree::readFromData(block.getData(), block.getSize());
    };
    CarriedStates::into(other, CarriedStates::read(through(CarriedStates::out(none, refs, &store))), refs);
    int same = 0;
    for (const auto& r : refs) { std::vector<uint8_t> x, y; same += store.get(r, x) && other.get(r, y) && x == y; }
    check(refs.size() > 3 && same == int(refs.size()), "What they are set to goes into a project and comes out of it on a Mac that has none of it (" + std::to_string(same) + ")");
    // ---- where nothing is hosted they are carried as they came, unread, unwritten and unchecked, and only those that the song names
    const auto named = [](const juce::ValueTree& v) { std::string all; for (const auto& x : v) all += x.getProperty("ref").toString().substring(7, 9).toStdString() + " "; return all; };
    const std::string a = "sha256:" + std::string(64, 'a'), b = "sha256:" + std::string(64, 'b'), c = "sha256:" + std::string(64, 'c'), well = stateName({ 1, 2, 3 });
    juce::ValueTree whole("pluginStates");
    const auto add = [&](const std::string& ref, std::vector<uint8_t> x) { juce::ValueTree v("state"); v.setProperty("ref", juce::String(ref), nullptr); v.setProperty("bytes", juce::MemoryBlock(x.data(), x.size()), nullptr); whole.appendChild(v, nullptr); };
    add(a, { 9, 9, 9 }); // (it is not what its name says, which is for whoever hosts it to find out)
    add(b, { 8 });
    add(well, { 1, 2, 3 });
    CarriedStates carried;
    carried.are(CarriedStates::read(through(whole)));
    std::vector<CarriedStates::Lack> lacks;
    const auto out = CarriedStates::out(carried.now(), { a, well, c }, nullptr, &lacks);
    check(named(out) == "aa " + well.substr(7, 2) + " " && lacks.size() == 1 && lacks[0].ref == c && !lacks[0].room && out.getChild(0).getProperty("bytes").getBinaryData()->getSize() == 3, "Without hosting a project's states go back into it as they came, and one that is not there is known (" + named(out) + ")");
    lacks.clear();
    check(CarriedStates::out(carried.now(), { a, well }, nullptr, &lacks, 4).getNumChildren() == 1 && lacks.size() == 1 && lacks[0].room && carried.asked(Json::parse("[\"" + well + "\"]"))[0]["data"].str("") == "AQID", "as many as there is room for; and a song's file has them too");
    // ---- hosting: into the folder only what the song names, is what its name says, and has room; and what is not in the folder is still carried
    const std::string dir = fs::path(mgr.registryPath()).parent_path().string() + "/taken";
    StateStore taken(dir);
    int first = 0, then = 0;
    carried.are(CarriedStates::into(taken, carried.now(), { b, a, well }, 3, &first));
    const auto before = carried.now();
    carried.are(CarriedStates::into(taken, before, { a, well }, kMaxCarried, &then));
    check(first == 0 && then == 1 && before->size() == carried.now()->size() + 1 && taken.has(well) && !taken.has(a) && !taken.has(b), "A project fills no folder with what its song does not name");
    check(CarriedStates::out(carried.now(), { a, well }, &taken).getNumChildren() == 2, "What the folder would not have is not lost to the project");
    carried.are(CarriedStates::read(juce::ValueTree("project")));
    check(CarriedStates::out(carried.now(), { a }, nullptr).getNumChildren() == 0, "Another project has nothing of the last one's");
}
} // namespace

int main() {
    allowHosting(true);
    std::string folder = (fs::temp_directory_path() / "s88plugins_XXXXXX").string();
    if (::mkdtemp(folder.data()) == nullptr) return 1;
    fs::create_directory(folder + "/more");
    fs::create_directory(folder + "/gone");
    std::vector<std::string> bundles { S88_PROBE_VST3, S88_PROBE_AU, S88_BAD_CRASH, S88_BAD_HANG };
    for (const char* n : { "Bucket", "Silverfish" }) for (const char* kind : { ".vst3", ".component" })
        if (const std::string p = std::string(S88_BUNDLES) + "/" + n + kind; fs::exists(p)) bundles.push_back(p);
    for (const auto& b : bundles) fs::copy(b, folder + "/more/" + fs::path(b).filename().string(), fs::copy_options::recursive);
    PluginHostManager mgr(folder + "/plugins.json"); // (never the user's)
    check(mgr.listPlugins().empty() && mgr.registryPath() == folder + "/plugins.json", "The list is this test's own, and empty");
    mgr.setHelperPath(S88_HELPER_PATH);
    // ---- the scan
    ScanTools quick = mgr.tools();
    int64_t t = externalNow();
    auto found = mgr.scan({ { folder }, false, {}, false });
    const double first = double(externalNow() - t) * 1e-9;
    const auto record = [&](const std::string& part) { for (const auto& r : mgr.scanRecords()) if (r.what.find(part) != std::string::npos) return r; return ScanRecord(); };
    PluginSlotSpec vst3, au;
    for (const auto& e : found) if (e.spec.name == "s88 Probe") (e.spec.format == PluginFormat::AU ? au : vst3) = e.spec;
    std::printf("     %d bundles, %d plug-ins, %.1f s\n", int(bundles.size()), int(found.size()), first);
    check(found.size() == bundles.size() - 2 && !vst3.pluginId.empty() && !au.pluginId.empty(), "The scan finds what opens: " + vst3.pluginId + ", " + au.pluginId);
    check(record("Crash").result == "crashed" && record("Hang").result == "hung", "One that crashes and one that hangs are told apart, and stop nothing (\"" + record("Crash").reason + "\", \"" + record("Hang").reason + "\")");
    t = externalNow();
    mgr.scan({ { folder }, false, {}, false });
    const double second = double(externalNow() - t) * 1e-9;
    PluginHostManager other(folder + "/plugins.json");
    other.setHelperPath(S88_HELPER_PATH);
    t = externalNow();
    const auto kept = other.scan({ { folder }, false, {}, false });
    const double third = double(externalNow() - t) * 1e-9;
    check(second < 0.5 && third < 0.5 && kept.size() == found.size(), "None is looked at twice, nor by the next app, and the bad ones are remembered (" + std::to_string(second) + " s)");
    fs::last_write_time(record("Crash").what, fs::file_time_type::clock::now() + std::chrono::hours(1));
    const std::string was = record("Crash").stamp;
    mgr.scan({ { folder }, false, {}, false });
    check(record("Crash").stamp != was, "One that has changed is tried again");
    // ---- the library's list: the same bundles by their files, and one of them opened because somebody chose it
    {
        PluginHostManager shelf(folder + "/shelf.json");
        shelf.setHelperPath(S88_HELPER_PATH);
        shelf.folders = { folder + "/more" };
        PluginConsent consent(folder + "/agreed.json");
        std::string asked;
        int questions = 0;
        consent.ask = [&](const PluginConsent::Question& q, const std::function<void(bool)>& answer) { asked = wordsOf(q).list; ++questions; answer(true); };
        shelf.consent = &consent;
        shelf.glance(false);
        const auto entry = [&](const std::string& name) { const Json all = shelf.listed(); for (const auto& e : all.items()) if (e["name"].str("") == name) return e; return Json(); };
        const Json before = entry("s88 Probe");
        check(before["formats"].size() == 2 && !before.has("opened") && shelf.scanRecords().empty(), "The list has one entry for the probe's two formats, and opened neither");
        bool handled = false;
        const auto choose = [&](const std::string& key) { Json q = Json::object(), a = Json::array(); q.set("key", key); a.push(q); return shelf.callBridge("host.choosePlugin", a, handled); };
        const Json got = choose(before["key"].str(""));
        check(got["plugins"][0]["pluginId"].str("") == vst3.pluginId && !asked.empty() && entry("s88 Probe")["opened"].num(0) == 1 && entry("s88 Probe")["used"].num(0) > 0, "Chosen, it is asked about (\"" + asked + "\"), opened, and known from then on");
        asked.clear();
        choose(before["key"].str(""));
        check(asked.empty(), "and not asked about again");
        // (the same file with a newer date is another program: it is asked about, and opened to see what it is by now)
        const std::string at = before["key"].str("");
        fs::last_write_time(at, fs::file_time_type::clock::now() + std::chrono::hours(1));
        PluginSlotSpec now_;
        check(shelf.find(vst3, now_) == PluginHostManager::Found::MayNot, "One that was changed since does not open");
        choose(at);
        check(asked.find("changed since") != std::string::npos && shelf.find(vst3, now_) == PluginHostManager::Found::Yes, "until somebody agreed to it as it is now");
        const std::string crash = fs::path(S88_BAD_CRASH).stem().string();
        const Json bad = choose(entry(crash)["key"].str(""));
        check(!bad["error"].str("").empty() && !entry(crash)["reason"].str("").empty(), "One that crashes says so in the list (\"" + entry(crash)["reason"].str("") + "\")");
        PluginHostManager later(folder + "/shelf.json");
        later.folders = shelf.folders;
        later.glance(false);
        const Json all = later.listed();
        check(std::any_of(all.items().begin(), all.items().end(), [](const Json& e) { return e["opened"].num(0) == 1 && e["used"].num(0) > 0; }), "What was learned is there the next time");
        PluginHostManager fresh(folder + "/fresh.json");
        fresh.setHelperPath(S88_HELPER_PATH);
        fresh.folders = shelf.folders;
        PluginSlotSpec want = vst3, is; // (an Audio Unit goes by its id, which the system has to know: this one it does not)
        check(fresh.find(want, is) == PluginHostManager::Found::Yes && is.pluginId == vst3.pluginId && fresh.scanRecords().size() == 1, "A song's plug-in that nobody has chosen here yet is found by its name, and nothing else is opened for it");
    }
    // ---- a plug-in that was taken off this Mac, and one that only went to another folder
    fs::copy(S88_PROBE_VST3, folder + "/gone/twice.vst3", fs::copy_options::recursive);
    fs::rename(folder + "/more/" + fs::path(S88_BAD_CRASH).filename().string(), folder + "/gone/Crash.vst3");
    mgr.scan({ { folder }, false, {}, false });
    fs::remove_all(folder + "/gone");
    const auto left = mgr.scan({ { folder }, false, {}, false });
    PluginSlotSpec where;
    check(left.size() == found.size() && record("gone").what.empty() && mgr.known(vst3.pluginId, PluginFormat::VST3, where) && fs::exists(where.bundlePath),
        "One that is there twice is found where it still is (" + where.bundlePath + ")");
    fs::rename(folder + "/more/" + fs::path(S88_PROBE_AU).filename().string(), folder + ".aside");
    const auto fewer = mgr.scan({ { folder }, false, {}, false });
    check(!mgr.known(au.pluginId, PluginFormat::AU, where) && fewer.size() + 1 == left.size(), "One whose bundle is gone is on the list no more, so a song that has it plays its take");
    fs::rename(folder + ".aside", folder + "/more/" + fs::path(S88_PROBE_AU).filename().string());
    mgr.scan({ { folder }, false, {}, false });
    check(mgr.known(au.pluginId, PluginFormat::AU, where), "and is again when it is back");
    // ---- Apple's Audio Units, by name and maker: nobody else's is asked for
    const auto units = audioUnits("appl", quick);
    check(units.size() > 10, "Apple's Audio Units are listed without opening one (" + std::to_string(units.size()) + ")");
    const ScanRecord delay = scanOne({ S88_HELPER_PATH, "aufx,dely,appl", "", { "--scan", "aufx,dely,appl" } }, 15000);
    check(delay.result == "ok" && delay.plugins.size() == 1 && delay.plugins[0].pluginId == "aufx,dely,appl", "One of them is scanned by its id: " + (delay.plugins.empty() ? delay.reason : delay.plugins[0].name));

    if (!vst3.pluginId.empty()) probe(mgr, vst3, "VST3");
    if (!au.pluginId.empty()) probe(mgr, au, "Audio Unit");
    if (!vst3.pluginId.empty()) inSong(mgr, vst3);
    offline(mgr, found);
    apple(mgr);
    ours(mgr, found);
    sizes(mgr, found);
    PluginSlotSpec none;
    none.format = PluginFormat::VST3;
    none.pluginId = "vst3-1";
    none.bundlePath = folder + "/None.vst3";
    std::string err;
    check(mgr.loadSlot("t4.p0", none, SR, N, &err)->currentState() == PluginState::Missing, "One that is not there is Missing (\"" + err + "\")");
    fs::remove_all(folder);
    ::usleep(500000);
    std::printf("%s\n", fails != 0 ? (std::to_string(fails) + " FAILED").c_str() : "ALL PASSED");
    return fails != 0;
}
