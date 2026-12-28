// One plug-in of another maker tried for all the host does, with no window (docs/PLUGIN-HOSTING.md 9): not a test but a trial, run by
// hand on a plug-in that its owner has named. It only reads and opens it. Its list and its files are in the folder it is given.
//   s88plugintrial <bundle.vst3> <folder> [look]     look: open it and say what it is, and no more
// If anything of the worker's comes up on the screen it stops at once, closes its workers, and says so: a sign-in is its owner's.
#include "../src/host/OfflineRender.h"
#include "../src/host/PluginHostManager.h"
#include "../src/host/SandboxClient.h"
#include "../src/host/SongPlugins.h"
#include "../src/stellate88/Studio.h"
#import <AppKit/AppKit.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <unistd.h>

using namespace s88;
using namespace s88::host;
namespace fs = std::filesystem;

namespace {
int fails = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); std::fflush(stdout); if (!ok) ++fails; }
std::string dir;
std::atomic<bool> stop { false };
PluginHostManager* host_ = nullptr;
double since(int64_t t) { return double(externalNow() - t) * 1e-6; }

// what is on the screen by one of ours: "s88-plugin-host" owns every window of a plug-in it opened
void watchScreen() {
    std::thread([] {
        for (; !stop; ::usleep(100000)) @autoreleasepool {
            NSArray* const all = CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly, kCGNullWindowID));
            for (NSDictionary* w in all) if ([w[(id) kCGWindowOwnerName] isEqual:@"s88-plugin-host"]) {
                stop = true;
                std::printf("STOP something of the plug-in's came up on the screen: %s\n", [[w description] UTF8String]);
                std::fflush(stdout);
                if (host_ != nullptr) host_->giveUp();
                ::sleep(3);
                ::_exit(3);
            }
        }
    }).detach();
}

struct Sound {
    std::vector<float> l, r;
    float peak() const { float p = 0; for (float x : l) p = std::max(p, std::fabs(x)); return p; }
    size_t from() const { size_t i = 0; while (i < l.size() && std::fabs(l[i]) < 1e-4f) ++i; return i; }
    double rms(size_t a, size_t b) const { double s = 0; b = std::min(b, l.size()); for (size_t i = a; i < b; ++i) s += double(l[i]) * l[i]; return b > a ? std::sqrt(s / double(b - a)) : 0; }
    float step(size_t a, size_t b) const { float m = 0; for (size_t i = std::max<size_t>(a, 1); i < std::min(b, l.size()); ++i) m = std::max({ m, std::fabs(l[i] - l[i - 1]), std::fabs(r[i] - r[i - 1]) }); return m; }
    bool sane() const { for (size_t i = 0; i < l.size(); ++i) if (!std::isfinite(l[i]) || !std::isfinite(r[i])) return false; return true; }
};
float apart(const Sound& a, const Sound& b) { float m = 0; for (size_t i = 0; i < std::min(a.l.size(), b.l.size()); ++i) m = std::max(m, std::fabs(a.l[i] - b.l[i])); return m; }
// how alike two are by how loud they are, each 50 ms: the most it is off, in dB, where either is heard
double levels(const Sound& a, const Sound& b, double rate) {
    double most = 0;
    const size_t w = size_t(rate * .05);
    for (size_t i = 0; i + w < std::min(a.l.size(), b.l.size()); i += w) {
        const double x = a.rms(i, i + w), y = b.rms(i, i + w);
        if (std::max(x, y) > 0.003) most = std::max(most, std::fabs(20 * std::log10((x + 1e-5) / (y + 1e-5))));
    }
    return most;
}
void wav(const std::string& name, const Sound& s, int rate) {
    std::ofstream f(dir + "/" + name, std::ios::binary);
    const uint32_t bytes = uint32_t(s.l.size() * 8);
    const auto u4 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    const auto u2 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    f << "RIFF"; u4(36 + bytes); f << "WAVEfmt "; u4(16); u2(3); u2(2); u4(uint32_t(rate)); u4(uint32_t(rate) * 8); u2(8); u2(32); f << "data"; u4(bytes);
    for (size_t i = 0; i < s.l.size(); ++i) { f.write(reinterpret_cast<const char*>(&s.l[i]), 4); f.write(reinterpret_cast<const char*>(&s.r[i]), 4); }
}

// a bar of a chord, a bar of rest, a scale for a bar, and a bar for it to die away
std::string track(const PluginSlotSpec& p, const std::string& more, const std::string& notes) {
    return "{\"name\":\"P\",\"mode\":0,\"level\":80,\"pan\":0,\"extPlugins\":[{\"slot\":0,\"format\":\"VST3\",\"isInstrument\":true,\"pluginId\":\"" + p.pluginId + "\"" + more + "}],"
        "\"patterns\":[{\"name\":\"A\",\"len\":64,\"notes\":[" + notes + "]}]}";
}
std::string note(int s, int n, int l = 2) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":" + std::to_string(l) + ",\"v\":100}"; }
std::string tune(int up = 0) {
    std::string s = note(1, 60 + up, 14) + "," + note(1, 64 + up, 14) + "," + note(1, 67 + up, 14) + "," + note(1, 71 + up, 14);
    int at = 32;
    for (int n : { 60, 62, 64, 65, 67, 69, 71, 72 }) { s += "," + note(at, n + up); at += 2; }
    return s;
}
std::string song(const std::vector<std::string>& tracks, const std::string& more = "") {
    std::string t, pats;
    for (const auto& x : tracks) { t += (t.empty() ? "" : ",") + x; pats += pats.empty() ? "0" : ",0"; }
    return "{\"v\":3,\"name\":\"TRIAL\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + t + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats + "]}],"
        "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"machine\":{\"dac\":\"CLEAN\"}" + more + "}";
}

// The song in an engine, with its plug-ins kept by SongPlugins as in the app
struct Player {
    Studio studio;
    StateStore store { dir + "/states" };
    PluginHostManager mgr { dir + "/plugins.json" };
    std::vector<std::shared_ptr<ExternalHostSlot>> slots;
    std::unique_ptr<SongPlugins> plugins;
    double rate; int block;
    Player(double r, int n) : rate(r), block(n) {
        host_ = &mgr;
        mgr.setHelperPath(S88_HELPER_PATH);
        mgr.place = [this](int t, int k, const std::shared_ptr<ExternalHostSlot>& s, uint32_t g) { slots.push_back(s); studio.engine().setExternalSlot(t, k, s, g); };
        plugins = std::make_unique<SongPlugins>(mgr, store);
        plugins->tell = [this](int t, int k, uint32_t id, float v) { if (auto s = mgr.slot("t" + std::to_string(t) + ".p" + std::to_string(k)); s && s->live) s->live->setParam(id, v); return true; };
        plugins->play(rate, block);
        plugins->follow(true);
        studio.engine().setHosting(true);
        studio.prepare(rate, block);
    }
    ~Player() { host_ = nullptr; plugins.reset(); studio.engine(); slots.clear(); }
    void look() { Song s = songFromJson(studio.song()); plugins->want(s, { studio.songGeneration(), studio.engine().playingGeneration() }); studio.idle(); }
    bool sing(const std::string& text, int seconds = 60) {
        if (!studio.setSong(text)) { std::printf("the song was refused\n"); return false; }
        for (int i = 0; i < seconds * 50; ++i) { look(); if (plugins->settled()) return true; ::usleep(20000); }
        return false;
    }
    SandboxClientInstance* client(const char* id) { auto s = mgr.slot(id); return s && s->live ? static_cast<SandboxClientInstance*>(s->live.get()) : nullptr; }
    double slowest = 0; // ms for a block to come back
    Sound run(double seconds) {
        Sound s;
        std::vector<float> l(size_t(block), 0.f), r(size_t(block), 0.f);
        for (int i = 0; i < int(seconds * rate / block); ++i) {
            const int64_t t = externalNow();
            studio.engine().process(l.data(), r.data(), nullptr, block);
            for (int k = 0; k < 100000 && !std::all_of(slots.begin(), slots.end(), [](const auto& x) { return !x || !x->live || x->live->health() != PluginState::Live || static_cast<SandboxClientInstance&>(*x->live).idle(); }); ++k) ::usleep(50);
            slowest = std::max(slowest, since(t));
            s.l.insert(s.l.end(), l.begin(), l.end());
            s.r.insert(s.r.end(), r.begin(), r.end());
            if (i % 32 == 0) studio.idle();
        }
        return s;
    }
    Sound fromTop(double seconds) {
        run(.2);
        studio.engine().command({ Command::Play });
        Sound s = run(seconds);
        studio.engine().command({ Command::Stop });
        run(1);
        return s;
    }
};

std::string shell(const std::string& cmd) { std::string out; if (FILE* f = ::popen(cmd.c_str(), "r")) { char b[512]; while (std::fgets(b, sizeof b, f)) out += b; ::pclose(f); } return out; }

// what our own process does not ask: its programs and its buses, by JUCE itself, in a process of its own (this one, again)
int inside(const char* bundle) {
    [NSApplication sharedApplication];
    const juce::ScopedJuceInitialiser_GUI up;
    juce::AudioPluginFormatManager m;
    juce::addDefaultFormatsToManager(m);
    juce::OwnedArray<juce::PluginDescription> all;
    for (auto* f : m.getFormats()) if (f->getName() == "VST3") f->findAllTypesForFile(all, bundle);
    if (all.isEmpty()) return 1;
    juce::String error;
    const auto p = m.createPluginInstance(*all[0], 48000, 512, error);
    if (p == nullptr) { std::printf("%s\n", error.toRawUTF8()); return 1; }
    std::printf("     version %s, category %s, shell of %d; %d programs, now \"%s\"; buses in %d out %d; editor %d; tail %.2f s; double %d\n", all[0]->version.toRawUTF8(), all[0]->category.toRawUTF8(), all.size(),
        p->getNumPrograms(), p->getProgramName(p->getCurrentProgram()).toRawUTF8(), p->getBusCount(true), p->getBusCount(false), int(p->hasEditor()), p->getTailLengthSeconds(), int(p->supportsDoublePrecisionProcessing()));
    for (int i = 0; i < std::min(8, p->getNumPrograms()); ++i) std::printf("       %d: %s\n", i, p->getProgramName(i).toRawUTF8());
    std::fflush(stdout);
    ::_exit(0);
}
} // namespace

int main(int argc, char** argv) {
    if (argc == 3 && std::string(argv[1]) == "--inside") return inside(argv[2]);
    if (argc < 3) return 1;
    allowHosting(true); // (for this trial alone)
    const std::string bundle = argv[1];
    dir = argv[2];
    fs::create_directories(dir);
    watchScreen();
    int64_t t = externalNow();
    const ScanRecord rec = scanOne({ S88_HELPER_PATH, bundle, "", { "--scan", bundle } }, 60000, &stop);
    check(!rec.plugins.empty(), "It is looked at in " + std::to_string(since(t)) + " ms: " + rec.result + " " + rec.reason);
    if (rec.plugins.empty()) return 1;
    const PluginSlotSpec spec = rec.plugins[0];
    std::printf("     %s, %s, by %s, instrument %d, plug-ins in it %d\n", spec.pluginId.c_str(), spec.name.c_str(), spec.vendor.c_str(), int(spec.isInstrument), int(rec.plugins.size()));
    {
        Json root = Json::object(), list = Json::array();
        list.push(specToJson(spec));
        root.set("plugins", list);
        std::ofstream(dir + "/plugins.json") << root.dump();
    }
    std::printf("%s", shell("'" + std::string(argv[0]) + "' --inside '" + bundle + "' 2>&1").c_str());
    std::fflush(stdout);

    std::vector<PluginParamDesc> params;
    std::vector<uint8_t> first;
    {
        PluginHostManager mgr(dir + "/plugins.json");
        host_ = &mgr;
        mgr.setHelperPath(S88_HELPER_PATH);
        for (int i = 0; i < 2; ++i) {
            std::string err;
            t = externalNow();
            auto s = mgr.loadSlot("t0.p0", spec, 48000, 512, &err);
            const double ms = since(t);
            check(s->live != nullptr, "It opens in the worker in " + std::to_string(ms) + " ms " + err);
            if (!s->live) return 1;
            if (i == 0) continue;
            t = externalNow();
            params = s->live->parameters();
            const double asked = since(t);
            t = externalNow();
            s->live->getState(first);
            int fixed = 0, steps = 0, unnamed = 0;
            std::set<std::string> names;
            for (const auto& p : params) { fixed += !p.automatable; steps += p.steps > 0; unnamed += p.name.empty(); names.insert(p.name); }
            std::printf("     %d parameters (asked in %.0f ms), %d not to be automated, %d in steps, %d without a name, %d names twice; lateness %d of which ours 512; state %zu bytes in %.0f ms\n", int(params.size()), asked,
                fixed, steps, unnamed, int(params.size() - names.size()), s->live->latencySamples(), first.size(), since(t));
            std::ofstream f(dir + "/params.txt");
            for (const auto& p : params) f << p.id << '\t' << p.name << '\t' << p.value << '\t' << p.text << '\t' << p.unit << '\t' << p.steps << '\t' << p.automatable << '\n';
            ::sleep(3);
            const int no = static_cast<SandboxClientInstance*>(s->live.get())->workerNo(), pid = pidOfWorker(no); // (to look at)
            std::printf("     what it has open:\n%s", shell("lsof -nP -p " + std::to_string(pid) + " | awk '$5!=\"txt\" && $5!=\"KQUEUE\" {print \"       \" $5, $8, $9, $10, $11}' | sort | uniq -c | sort -rn | head -40").c_str());
            std::printf("     memory: %s", shell("ps -o rss= -p " + std::to_string(pid)).c_str());
        }
        host_ = nullptr;
    }
    std::fflush(stdout);
    if (argc > 3 && std::string(argv[3]) == "look") return fails;
    const bool stateOnly = argc > 3;

    // ---- a chord and a scale, at two rates and four block sizes
    std::map<int, Sound> base;
    if (!stateOnly) for (const int rate : { 44100, 48000 }) for (const int n : { 512, 32, 128, 1000 }) {
        Player p(rate, n);
        if (!p.sing(song({ track(spec, "", tune()) }))) { check(false, "the song settles"); continue; }
        Sound s = p.fromTop(9), again = p.fromTop(9);
        const int late = p.studio.engine().pdcDelay();
        const std::string name = std::to_string(rate) + "-" + std::to_string(n);
        s.l.erase(s.l.begin(), s.l.begin() + long(s.from())); s.r.erase(s.r.begin(), s.r.begin() + long(s.r.size() - s.l.size()));
        again.l.erase(again.l.begin(), again.l.begin() + long(again.from())); again.r.erase(again.r.begin(), again.r.begin() + long(again.r.size() - again.l.size()));
        if (n == 512) { base[rate] = s; }
        wav("tune-" + name + ".wav", s, rate);
        check(s.sane() && s.peak() > .01f && levels(base[rate], s, rate) < 3, name + ": peak " + std::to_string(s.peak()) + ", late " + std::to_string(late) + "; against 512 " + std::to_string(apart(base[rate], s)) + " apart, levels within " + std::to_string(levels(base[rate], s, rate))
            + " dB; played twice " + std::to_string(apart(s, again)) + " apart, " + std::to_string(levels(s, again, rate)) + " dB; slowest block " + std::to_string(p.slowest) + " ms");
    }
    // ---- two at once
    {
        Player a(48000, 256), b(48000, 256), both(48000, 256);
        const std::string one = track(spec, "", tune()), two = track(spec, "", tune(12)), none = "{\"name\":\"N\",\"mode\":0,\"level\":80,\"pan\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}";
        a.sing(song({ one, none })); b.sing(song({ none, two })); both.sing(song({ one, two }));
        const Sound x = a.fromTop(9), y = b.fromTop(9), z = both.fromTop(9);
        const auto* c = both.client("t0.p0"); const auto* d = both.client("t1.p0");
        check(c && d && c->workerNo() != d->workerNo() && z.rms(0, z.l.size()) > std::max(x.rms(0, x.l.size()), y.rms(0, y.l.size())), "Two at once are heard together: " + std::to_string(x.rms(0, x.l.size())) + " and " + std::to_string(y.rms(0, y.l.size())) + " make " + std::to_string(z.rms(0, z.l.size())));
        wav("two.wav", z, 48000);
    }
    // ---- its state, in a new worker
    std::string ref;
    {
        Sound was, is, twice, third;
        std::vector<uint8_t> st;
        std::vector<PluginParamDesc> then, now;
        int turned = 0;
        {
            Player p(48000, 256);
            p.sing(song({ track(spec, "", tune()) }));
            auto* const c = p.client("t0.p0");
            for (size_t i = 0; i < params.size() && turned < 12; i += 7) {
                const auto& q = params[i];
                if (!q.automatable || q.name.find("olume") != std::string::npos || q.name.find("evel") != std::string::npos) continue;
                c->setParam(q.id, q.value > .5f ? q.value - .2f : q.value + .2f); ++turned;
            }
            p.run(.5);
            then = c->parameters();
            c->getState(st); // (before it has played, as the other will not have: many a synthesizer is another each time it plays the same)
            ref = StateStore(dir + "/states").put(st);
            was = p.fromTop(9);
            twice = p.fromTop(9);
        }
        Player p(48000, 256);
        const bool ok = p.sing(song({ track(spec, ",\"stateRef\":\"" + ref + "\"", tune()) }));
        now = p.client("t0.p0")->parameters();
        int off = 0;
        for (size_t i = 0; i < std::min(then.size(), now.size()); ++i) if (std::fabs(then[i].value - now[i].value) > 2e-3f) { if (off < 12) std::printf("     %s: %f, then %f\n", then[i].name.c_str(), then[i].value, now[i].value); ++off; }
        p.run(.5);
        is = p.fromTop(9);
        {
            Player q(48000, 256);
            q.sing(song({ track(spec, ",\"stateRef\":\"" + ref + "\"", tune()) }));
            q.run(.5);
            third = q.fromTop(9);
        }
        const auto loud = [](const Sound& s) { return 20 * std::log10(s.rms(0, s.l.size()) + 1e-9); };
        std::printf("     whole level: %.2f dB, played again %.2f, in a new worker %.2f, in another %.2f; the first two are %.2f dB apart at most in 50 ms, the two new ones %.2f\n",
            loud(was), loud(twice), loud(is), loud(third), levels(was, twice, 48000), levels(is, third, 48000));
        wav("state-was.wav", was, 48000); wav("state-is.wav", is, 48000);
        check(ok && off == 0 && levels(was, is, 48000) < std::max(2., levels(was, twice, 48000) * 1.2) && std::fabs(loud(was) - loud(is)) < 1, "Its state (" + std::to_string(st.size()) + " bytes, " + std::to_string(turned) + " settings turned) in a new worker: " + std::to_string(off) + " settings differ, sound " + std::to_string(apart(was, is)) + " apart, levels within " + std::to_string(levels(was, is, 48000)) + " dB; heard " + std::to_string(is.peak()));
    }
    if (stateOnly) return fails;
    // ---- killed in the middle of a note, by the pid that we started; and opened again
    {
        Player p(48000, 256);
        p.sing(song({ track(spec, ",\"stateRef\":\"" + ref + "\"", tune()) }));
        p.run(.2);
        p.studio.engine().command({ Command::Play });
        const Sound before = p.run(1);
        const int worker = p.client("t0.p0")->workerNo();
        const bool sent = killWorker(worker);
        Sound after = p.run(1);
        for (int i = 0; i < 100 && !workerGone(worker); ++i) ::usleep(20000);
        check(sent && workerGone(worker) && after.sane() && before.peak() > .01f && after.rms(24000, 48000) < 1e-4, "Killed in a note it is silent, and the engine plays on (steps " + std::to_string(before.step(24000, 48000)) + " before, " + std::to_string(after.step(0, 4800)) + " after)");
        std::printf("     it says: %s\n", p.client("t0.p0") ? p.client("t0.p0")->trouble().c_str() : "");
        p.plugins->again(0, 0);
        for (int i = 0; i < 500; ++i) { p.look(); if (p.plugins->settled() && p.client("t0.p0") && p.client("t0.p0")->health() == PluginState::Live) break; ::usleep(20000); }
        p.studio.engine().command({ Command::Stop });
        p.run(.5);
        check(p.fromTop(3).peak() > .01f, "Opened again it plays");
    }
    // ---- frozen: rendered by an engine of its own, played from the take, and the plug-in back again
    {
        Player p(48000, 128);
        const std::string live = song({ track(spec, ",\"stateRef\":\"" + ref + "\"", tune()) });
        p.sing(live);
        const Sound was = p.fromTop(8);
        RenderJob job;
        job.song = Json::parse(live);
        for (int i = 0; i <= 64; ++i) job.times.push_back(i * .125);
        job.to = 64; job.tail = 10; job.take = { 0 };
        const RenderMade made = OfflineRender(p.mgr, p.store).run(job, {});
        check(made.take != nullptr, "It is rendered offline: " + std::to_string(made.seconds) + " s in " + std::to_string(made.took) + " s " + made.error);
        if (made.take) {
            Sound take;
            const float* q = nullptr;
            for (long i = 0; i < made.take->n;) { const long m = made.take->run(i, made.take->n - i, q); for (long k = 0; k < m; ++k) { take.l.push_back(q[k * 2]); take.r.push_back(q[k * 2 + 1]); } i += m; }
            wav("frozen.wav", take, 48000);
            wav("live.wav", was, 48000);
            check(take.sane() && take.peak() > .01f, "The take is heard, from " + std::to_string(take.from()) + ", peak " + std::to_string(take.peak()) + ", " + std::to_string(double(take.l.size()) / 48000) + " s");
            // (the page plays a take as a clip on the track, with its plug-ins out of the song that plays: ui/bridge.js)
            p.sing(song({ "{\"name\":\"P\",\"mode\":0,\"level\":80,\"pan\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}" }));
            check(p.client("t0.p0") == nullptr, "Frozen, its worker is let go");
            p.sing(live);
            const Sound back = p.fromTop(8);
            check(levels(was, back, 48000) < 2, "Unfrozen it is as it was: levels within " + std::to_string(levels(was, back, 48000)) + " dB");
        }
    }
    // ---- every setting moved by automation while a note is held
    {
        Player p(48000, 256);
        p.sing(song({ track(spec, "", note(0, 60, 64)) }));
        auto* const c = p.client("t0.p0");
        std::vector<uint8_t> clean;
        c->getState(clean);
        std::ofstream f(dir + "/automation.txt");
        ExternalTransport at;
        std::vector<float> l(256), r(256);
        const auto slot = p.mgr.slot("t0.p0");
        int64_t pos = 0;
        const auto block = [&](const std::vector<ExternalMidiMsg>& m, const std::vector<ExternalParamEvent>& e, Sound& to) {
            ExternalBlock b;
            b.out[0] = l.data(); b.out[1] = r.data(); b.frames = 256; b.midi = m.data(); b.numMidi = int(m.size()); b.params = e.data(); b.numParams = int(e.size());
            b.at = at; b.at.samplePos = pos; pos += 256;
            const int64_t t0 = externalNow();
            const bool came = c->process(b);
            for (int k = 0; k < 40000 && !c->idle() && c->health() == PluginState::Live; ++k) ::usleep(50);
            if (came) { to.l.insert(to.l.end(), l.begin(), l.end()); to.r.insert(to.r.end(), r.begin(), r.end()); }
            return since(t0);
        };
        int stalls = 0, clicks = 0, mad = 0, silent = 0, done = 0;
        double worst = 0;
        for (const auto& q : params) {
            if (!q.automatable || c->health() != PluginState::Live) continue;
            Sound was, moving, tail;
            for (int k = 0; k < 40; ++k) block(k == 0 ? std::vector<ExternalMidiMsg> { { 0, 0x90, 60, 100, 0 } } : std::vector<ExternalMidiMsg> {}, {}, was);
            double slow = 0;
            for (int k = 0; k < 48; ++k) { // up and down again, eight moves a block
                std::vector<ExternalParamEvent> e;
                for (int j = 0; j < 8; ++j) { const float x = float(k * 8 + j) / 384.f; e.push_back({ j * 32, q.id, x < .5f ? x * 2 : 2 - x * 2 }); }
                slow = std::max(slow, block({}, e, moving));
            }
            const float a = was.step(4096, was.l.size()), b = moving.step(0, moving.l.size());
            block({ { 0, 0x80, 60, 0, 0 } }, { { 0, q.id, q.value } }, tail);
            const bool stall = slow > 5.33, click = b > std::max(.05f, a * 6);
            stalls += stall; clicks += click; mad += !moving.sane(); silent += moving.peak() < 1e-4f; ++done;
            worst = std::max(worst, slow);
            f << q.name << "\tstep " << a << " -> " << b << "\tslowest " << slow << " ms\tpeak " << moving.peak() << (stall ? "\tSTALL" : "") << (click ? "\tCLICK" : "") << '\n';
            for (int k = 0; k < 30; ++k) block({}, {}, tail);
            if (q.steps > 0 || done % 20 == 0) c->setState(clean);
        }
        check(c->health() == PluginState::Live && mad == 0, std::to_string(done) + " settings moved by automation: " + std::to_string(stalls) + " with a block over its 5.33 ms, worst " + std::to_string(worst) + " ms; " + std::to_string(clicks) + " with a step six times what the note has; " + std::to_string(mad) + " not a number; " + std::to_string(silent) + " silent");
    }
    // ---- at a device's pace: how many blocks come too late
    for (const int n : { 32, 128, 512 }) {
        Player p(48000, n);
        p.sing(song({ track(spec, "", tune()), track(spec, "", tune(12)) }));
        std::vector<float> l(size_t(n), 0.f), r(size_t(n), 0.f);
        p.studio.engine().command({ Command::Play });
        int64_t due = externalNow();
        for (int i = 0; i < int(8 * 48000 / n); ++i) {
            p.studio.engine().process(l.data(), r.data(), nullptr, n);
            due += int64_t(1e9 * n / 48000);
            if (const int64_t left = due - externalNow(); left > 0) ::usleep(useconds_t(left / 1000));
        }
        const auto a = p.client("t0.p0")->count(), b = p.client("t1.p0")->count();
        check(a.missed + b.missed == 0, "Two at a device's pace, blocks of " + std::to_string(n) + ": " + std::to_string(a.missed) + " and " + std::to_string(b.missed) + " of " + std::to_string(a.blocks) + " late");
    }
    stop = true;
    std::printf("%s\n", fails == 0 ? "ALL WELL" : (std::to_string(fails) + " FAILED").c_str());
    return fails == 0 ? 0 : 1;
}
