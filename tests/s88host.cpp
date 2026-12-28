// Native C++17 verification for:
//   1. Multithreaded DAG AudioGraph (topological levels, cycle safety, bit-identity vs single-threaded Engine)
//   2. Full-graph PDC expanded to PDC_CAP = 65536 (cancel > 16384 samples) + Low Latency Mode bypass
//   3. IoMatrix (named buses up to 32ch, direct monitor, cue mixes, JSON round-trip, impulse Latency Ping)
//   4. Hosted plug-ins in the engine (notes on their samples, PDC, KEY, macros, bypass, failure)
//   5. Real out-of-process s88-plugin-worker POSIX IPC (gain, 512-sample latency, state restore, crash survival, reload)
#include "../src/host/HostIo.h"
#include "../src/host/PluginHostManager.h"
#include "../src/host/SandboxClient.h"
#include "../src/host/OfflineRender.h"
#include "../src/host/SongPlugins.h"
#include "../src/stellate88/AudioGraph.h"
#include "../src/stellate88/ExternalNode.h"
#include "../src/stellate88/IoMatrix.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <chrono>
#include <csignal>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <memory>
#include <mutex>
#include <poll.h>
#include <string>
#include <thread>
#include <unistd.h>
#include <vector>

using namespace s88;
using namespace s88::host;

namespace {
int failures = 0;

void check(bool ok, const std::string& msg) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", msg.c_str());
    if (!ok) ++failures;
}

constexpr double SR = 48000.0;
constexpr int BLOCK = 256;

std::string sineTrack(const char* name, int note, const std::string& extra = "") {
    return std::string("{\"name\":\"") + name + "\"" + extra +
           ",\"mode\":0,\"level\":80,\"pan\":0,\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,"
           "\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
           "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":" + std::to_string(note) + ",\"l\":16,\"v\":100}]}]}";
}

std::string makeSong(const std::vector<std::string>& tracks, const std::string& extra = "") {
    std::string t, pats;
    for (size_t i = 0; i < tracks.size(); ++i) {
        t += (i ? "," : "") + tracks[i];
        pats += (i ? ",0" : "0");
    }
    return "{\"v\":3,\"name\":\"HOSTTEST\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" +
           t + "],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[" + pats +
           "]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],"
           "\"machine\":{\"dac\":\"CLEAN\"}" + extra + "}";
}

double rms(const std::vector<float>& x, size_t from = 0, size_t to = ~size_t(0)) {
    to = std::min(to, x.size());
    double s = 0.0;
    for (size_t i = from; i < to; ++i) s += double(x[i]) * double(x[i]);
    return to > from ? std::sqrt(s / double(to - from)) : 0.0;
}

double db(double v) { return 20.0 * std::log10(v + 1e-12); }

// ---- a plug-in in this process that says what it was given. As an instrument it sounds 0.25 while a key is down; as an
// effect it is a gain. Either may be late, and either may fail
class Probe final : public ExternalPluginInstance {
public:
    struct Heard { int64_t at; uint8_t status, d1, d2; };
    explicit Probe(bool synth, int lateness = 0) : late(lateness) { info.isInstrument = synth; log.reserve(4096); moves.reserve(1 << 16); line[0].assign(8192, 0.f); line[1] = line[0]; }
    const PluginSlotSpec& spec() const override { return info; }
    void prepare(double, int) override {}
    void reset() override {}
    bool finish(const ExternalBlock& b) override {
        if (b.hush) { down = 0; ++hushes; }
        for (int i = 0; i < b.numParams; ++i) {
            if (b.params[i].id == 7) gain = b.params[i].value * 2;
            if (b.params[i].id == 9 && moves.size() < moves.capacity()) moves.push_back({ b.at.samplePos + b.params[i].offset - b.base, b.params[i].value });
        }
        at = b.at;
        if (b.at.playing && next >= 0 && b.at.samplePos != next) jumps.push_back(b.at.samplePos);
        next = b.at.playing ? b.at.samplePos + b.frames : -1;
        int e = 0;
        for (int i = 0; i < b.frames; ++i, ++clock) {
            for (; e < b.numMidi && b.midi[e].offset - b.base <= i; ++e) {
                const auto& m = b.midi[e];
                if (log.size() < log.capacity()) log.push_back({ b.at.samplePos + i, m.status, m.d1, m.d2 });
                if ((m.status & 0xF0) == 0x90) ++down;
                if ((m.status & 0xF0) == 0x80) --down;
            }
            for (int c = 0; c < 2; ++c) {
                const float x = info.isInstrument && !keyed ? (down > 0 ? 0.25f : 0.f) : keyed ? (b.in[2] != nullptr ? b.in[2][i] : 0.f) : b.in[c][i] * gain;
                line[c][size_t(clock) & 8191] = x;
                b.out[c][i] = poison ? NAN : line[c][size_t(clock - late) & 8191];
            }
        }
        return !fails;
    }
    int latencySamples() const override { return late; }
    PluginState health() const override { return dead ? PluginState::Crashed : PluginState::Live; }
    bool setParam(uint32_t, float) override { return false; }
    float getParam(uint32_t) const override { return 0; }
    bool getState(std::vector<uint8_t>&) const override { return false; }
    bool setState(const std::vector<uint8_t>&) override { return false; }

    PluginSlotSpec info;
    int late = 0, down = 0, hushes = 0;
    int64_t clock = 0, next = -1;
    float gain = 1;
    bool keyed = false, fails = false, dead = false, poison = false;
    ExternalTransport at;
    std::vector<Heard> log;
    std::vector<std::pair<int64_t, float>> moves; // where parameter 9 was put, and when
    std::vector<int64_t> jumps;
    std::vector<float> line[2];
};

std::shared_ptr<ExternalHostSlot> slotOf(std::shared_ptr<Probe> p, const char* id) {
    auto s = std::make_shared<ExternalHostSlot>();
    p->info.pluginId = id;
    s->spec = p->info;
    s->live = std::move(p);
    return s;
}

struct Desk { // a song playing, and what comes out of each track
    Studio studio;
    int block;
    std::vector<float> L, R;
    std::vector<std::vector<float>> tb;
    float* to[2 * numTracks];
    explicit Desk(const std::string& song, int n = BLOCK, bool hosting = true) : block(n), L(size_t(n)), R(size_t(n)), tb(2 * numTracks, std::vector<float>(size_t(n))) {
        for (int c = 0; c < 2 * numTracks; ++c) to[c] = tb[size_t(c)].data();
        studio.engine().setHosting(hosting);
        studio.prepare(SR, 512);
        studio.setSong(song);
        studio.setTransport(1, 0, 0, 100);
    }
    Engine& e() { return studio.engine(); }
    std::vector<float> run(int blocks, int track = -1) {
        std::vector<float> out;
        for (int b = 0; b < blocks; ++b) {
            e().process(L.data(), R.data(), to, block);
            const auto& x = track < 0 ? L : tb[size_t(track * 2)];
            out.insert(out.end(), x.begin(), x.end());
            studio.idle();
        }
        return out;
    }
    void play() { e().command({ Command::Play }); }
};

std::string plug(const char* id, bool synth, const std::string& more = "") {
    return std::string(",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"") + id + "\",\"isInstrument\":" + (synth ? "true" : "false") + more + "}]";
}
float loudest(const std::vector<float>& x, size_t from = 0) {
    float m = 0;
    for (size_t i = from; i < x.size(); ++i) m = std::max(m, std::fabs(x[i]));
    return m;
}

void hostedInEngine() {
    const auto noteOns = [](const Probe& p) { std::vector<int64_t> v; for (const auto& h : p.log) if ((h.status & 0xF0) == 0x90) v.push_back(h.at); return v; };
    const std::string beat = ",\"mode\":0,\"level\":80,\"pan\":0,\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,"
        "\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},"
        "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":1,\"n\":60,\"l\":2,\"v\":100},{\"s\":5,\"n\":64,\"l\":2,\"v\":90}]}]}";
    const auto track = [&](const std::string& extra) { return "{\"name\":\"P\"" + extra + beat; };

    for (int n : { 64, 256, 500 }) { // the notes, at their samples, whatever the block; its own voices silent
        Desk d(makeSong({ track(plug("probe", true)) }), n);
        auto p = std::make_shared<Probe>(true);
        d.e().setExternalSlot(0, 0, slotOf(p, "probe"));
        d.run(2);
        d.play();
        const auto out = d.run(48000 * 9 / n, 0); // (the song is four bars: eight seconds, then its top again)
        const auto on = noteOns(*p);
        // (the engine places a note at the last sample not after its time, so one of its own voices may start a sample early too)
        const int64_t due[] = { 6000, 30000, 102000, 126000, 198000, 222000, 294000, 318000, 6000 };
        bool placed = on.size() >= 9;
        for (size_t i = 0; placed && i < 9; ++i) placed = on[i] == due[i] || on[i] == due[i] - 1;
        check(placed, "A hosted instrument has its notes on their samples (blocks of " + std::to_string(n) + ")");
        check(p->jumps.size() == 1 && p->jumps[0] == 0, "Its playhead goes on without a gap, and back to 0 where the song does");
        check(loudest(out) > 0.05f && std::fabs(out[5990]) < 1e-6f, "It is heard, and the track's own voices are not");
        d.e().command({ Command::Stop });
        d.run(2);
        check(p->down == 0 && p->at.playing == 0, "Stop lets its notes go");
    }
    { // a key's strokes one over another: whose each is, as other gear has it (tests/s88midiout.cpp)
        const auto played = [&](const std::string& more, const std::string& notes) {
            Desk d(makeSong({ "{\"name\":\"P\"" + plug("probe", true) + more + ",\"mode\":0,\"level\":80,\"follow\":\"OFF\",\"patch\":{\"algo\":11,\"ops\":[{\"type\":\"OSC\",\"level\":100}]},"
                "\"patterns\":[{\"name\":\"A\",\"len\":32,\"notes\":[" + notes + "]}]}" }));
            auto p = std::make_shared<Probe>(true);
            d.e().setExternalSlot(0, 0, slotOf(p, "probe"));
            d.run(2);
            d.play();
            d.run(14 * 6000 / BLOCK);
            std::string s;
            for (const auto& h : p->log) if ((h.status & 0xE0) == 0x80 && h.d1 == 60) s += ((h.status & 0xF0) == 0x90 ? " down" : " up") + std::to_string(std::lround(double(h.at) / 6000));
            return s;
        };
        const std::string nest = played(",\"free\":1,\"freeKind\":\"MIDI\",\"timeBase\":\"SECONDS\",\"freeClips\":[{\"id\":\"f\",\"name\":\"F\",\"start\":0,\"dur\":3,\"rate\":1,\"notes\":["
            "{\"t\":0.25,\"dur\":1,\"pitch\":60,\"vel\":100},{\"t\":0.5,\"dur\":0.25,\"pitch\":60,\"vel\":100}]}]", "");
        check(nest == " down2 up4 down4 up10", "A hosted instrument's key stays down until the last of the notes on it ends:" + nest);
        const std::string cut = played("", "{\"s\":0,\"n\":60,\"l\":8,\"v\":100},{\"s\":2,\"n\":60,\"l\":2,\"v\":100}");
        check(cut == " down0 up2 down2 up4", "and a written stroke ends the one before it:" + cut);
    }
    { // how late an instrument is, the others wait for
        Desk d(makeSong({ track(plug("probe", true)), track(",\"phase\":1" + plug("probe", true)) }));
        d.e().setExternalSlot(0, 0, slotOf(std::make_shared<Probe>(true, 700), "probe"));
        d.e().setExternalSlot(1, 0, slotOf(std::make_shared<Probe>(true), "probe"));
        d.run(2);
        d.play();
        const auto one = d.run(200, 1);
        const float both = [&] { Desk q(makeSong({ track(plug("probe", true)), track(",\"phase\":1" + plug("probe", true)) }));
            q.e().setExternalSlot(0, 0, slotOf(std::make_shared<Probe>(true, 700), "probe"));
            q.e().setExternalSlot(1, 0, slotOf(std::make_shared<Probe>(true), "probe"));
            q.run(2); q.play(); return loudest(q.run(200)); }();
        check(d.e().pdcDelay() == 700 && loudest(one) > 0.05f && both < 1e-5f, "A hosted instrument's 700 samples are counted in the PDC (" + std::to_string(both) + ")");
    }
    { // an effect: after the inserts, with its bypass, its macro and its KEY
        Desk dry(makeSong({ sineTrack("A", 57) })), wet(makeSong({ sineTrack("A", 57, plug("gain", false)) }));
        auto g = std::make_shared<Probe>(false);
        wet.e().setExternalSlot(0, 0, slotOf(g, "gain"));
        dry.run(2); wet.run(2);
        dry.play(); wet.play();
        Command c; c.type = Command::PluginParam; c.a = 0; c.b = 0; c.u = 7; c.x = 0.75f;
        wet.e().command(c);
        const double more_ = rms(wet.run(60, 0), 4096) / rms(dry.run(60, 0), 4096);
        check(std::fabs(more_ - 1.5) < 2e-3, "A parameter set by its id is heard (x" + std::to_string(more_) + ")");
        wet.studio.setSong(makeSong({ sineTrack("A", 57, plug("gain", false, ",\"bypass\":1")) }));
        const double by = rms(wet.run(60, 0), 4096) / rms(dry.run(60, 0), 4096);
        check(std::fabs(by - 1) < 1e-3, "Bypassed, it lets the track by (x" + std::to_string(by) + ")");
        g->fails = true;
        wet.studio.setSong(makeSong({ sineTrack("A", 57, plug("gain", false)) }));
        check(loudest(wet.run(20, 0), 1024) == 0.f, "One that does not answer is silence");
        g->fails = false; g->poison = true;
        wet.run(2);
        check(loudest(wet.run(20, 0)) == 0.f && wet.e().status().healed == 0, "One that answers with not-a-number is silence too, and harms nothing");
        wet.e().setExternalSlot(0, 0, nullptr);
        const double gone = rms(wet.run(60, 0), 4096) / rms(dry.run(20 + 2 + 20 + 60, 0), 4096);
        check(std::fabs(gone - 1) < 1e-2, "One that is not there lets the track by (x" + std::to_string(gone) + ")");
    }
    { // the KEY, as late as the signal it is the key to: track 0 a keyed effect behind a late one, against track 1 itself
        const std::string two = ",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"late\"},{\"slot\":1,\"pluginId\":\"key\",\"key\":1}]";
        Desk d(makeSong({ sineTrack("A", 45, two), sineTrack("B", 57, ",\"phase\":1") }));
        auto k = std::make_shared<Probe>(false);
        k->keyed = true;
        d.e().setExternalSlot(0, 0, slotOf(std::make_shared<Probe>(false, 300), "late"));
        d.e().setExternalSlot(0, 1, slotOf(k, "key"));
        d.run(2);
        d.play();
        d.run(20);
        const float left = loudest(d.run(60));
        check(loudest(d.run(4, 0)) > 0.05f && left < 2e-3f, "A hosted effect hears its KEY in time (left over: " + std::to_string(left) + ")");
    }
    { // the song's lanes: a parameter's own, and a macro's
        const auto lane = [](const char* id, const char* what, const char* points) {
            return std::string("{\"id\":\"") + id + "\",\"target\":{\"track\":0,\"param\":\"" + what + "\"},\"on\":1,\"points\":" + points + "}";
        };
        const std::string up = "[{\"bar\":0,\"val\":0},{\"bar\":4,\"val\":1}]", more = ",\"params\":[{\"id\":9,\"value\":0.625}],\"macros\":[0.5],\"macroMap\":[{\"paramId\":7,\"lo\":0,\"hi\":0.5}]";
        for (int n : { 64, 500 }) {
            Desk d(makeSong({ sineTrack("A", 57, plug("probe", false, more)) }, ",\"automation\":[" + lane("a1", "plugin:0:9", up.c_str()) + "," + lane("a2", "plugin:0:macro:0", "[{\"bar\":0,\"val\":1}]") + "]"), n);
            auto p = std::make_shared<Probe>(false);
            d.e().setExternalSlot(0, 0, slotOf(p, "probe"));
            d.run(2);
            check(p->moves.empty() && std::fabs(p->gain - 1.f) < 1e-6f, "Lanes wait for the song to play (blocks of " + std::to_string(n) + ")");
            d.play();
            d.run(48000 * 9 / n);
            double off = 0;
            int64_t gap = 0, was = 0;
            int tops = 0;
            for (const auto& [at, v] : p->moves) { // (four bars are 384000 samples)
                off = std::max(off, std::fabs(double(v) - double(at) / 384000));
                if (at < was) ++tops; else gap = std::max(gap, at - was);
                was = at;
            }
            check(p->moves.size() > 5000 && off < 2e-5 && gap <= 64 && tops == 1, "A lane moves a parameter by its id, a point every " + std::to_string(gap) + " samples, each where it should be (off by " + std::to_string(off) + ")");
            check(std::fabs(p->gain - 1.f) < 1e-6f, "and a macro through its map");
            d.e().command({ Command::Stop });
            d.run(3);
            check(p->moves.back().second == 0.625f && std::fabs(p->gain - 0.5f) < 1e-6f, "Stopped, what was set by hand is back");
        }
        // one that nobody set by hand: the song does not say where it was, whoever opened the plug-in does
        const std::string with = makeSong({ sineTrack("A", 57, plug("probe", false)) }, ",\"automation\":[" + lane("a1", "plugin:0:9", up.c_str()) + "]"), without = makeSong({ sineTrack("A", 57, plug("probe", false)) });
        Desk d(with);
        auto p = std::make_shared<Probe>(false);
        const auto s = slotOf(p, "probe");
        PluginParamDesc nine;
        nine.id = 9; nine.value = 0.375f;
        s->know({ nine });
        d.e().setExternalSlot(0, 0, s);
        d.run(2);
        d.play();
        d.run(100);
        check(p->moves.size() > 100 && p->moves.back().second != 0.375f, "A lane moves one that nobody set by hand");
        d.studio.setSong(without);
        d.run(3);
        const size_t n = p->moves.size();
        check(p->moves.back().second == 0.375f, "Its lane taken away while the song plays, it goes back to where its state has it");
        d.run(20);
        check(p->moves.size() == n, "and is left there");
        d.studio.setSong(with);
        d.run(20);
        d.e().command({ Command::Stop });
        d.run(3);
        check(p->moves.size() > n + 5 && p->moves.back().second == 0.375f, "Stopped, it goes back there as well");
    }
    { // a song that takes over at a bar: its plug-ins are its own, and there before it is
        const auto song = [&](const char* more) { return makeSong({ sineTrack("A", 57, plug("probe", false, more)) }); };
        const auto parsed = [&](const char* more) { return Json::parse(song(more)); };
        Desk d(song(""));
        const auto a = std::make_shared<Probe>(false), b = std::make_shared<Probe>(false);
        a->gain = 1.f; b->gain = 0.25f;
        d.e().setExternalSlot(0, 0, slotOf(a, "probe"));
        d.run(2);
        d.play();
        const double before = rms(d.run(40, 0), 4096);
        d.studio.replaceSong(parsed(",\"macros\":[0.1]"));
        const uint32_t g = d.studio.songGeneration();
        d.e().setExternalSlot(0, 0, slotOf(b, "probe"), g);
        const double waits = rms(d.run(40, 0));
        check(g == 1 && d.e().playingGeneration() == 0 && std::fabs(waits / before - 1) < 0.02 && b->log.empty(), "A song that waits for its bar changes nothing of the one that plays (x" + std::to_string(waits / before) + ")");
        d.run(48000 * 2 / BLOCK);
        const double after = rms(d.run(40, 0));
        check(d.e().playingGeneration() == g && std::fabs(after / before - 0.25) < 0.01, "and plays with its own from the bar on (x" + std::to_string(after / before) + ")");
    }
    { // an instrument's KEY, and the BEND lane
        Desk d(makeSong({ track(plug("key", true, ",\"key\":1")), sineTrack("B", 57) }));
        auto k = std::make_shared<Probe>(true);
        k->keyed = true;
        d.e().setExternalSlot(0, 0, slotOf(k, "key"));
        d.run(2);
        d.play();
        const auto got = d.run(60, 0);
        check(loudest(got) > 0.05f, "A hosted instrument hears its KEY (" + std::to_string(loudest(got)) + ")");
        std::string bent = beat;
        bent.replace(bent.find("\"notes\""), 7, "\"lanes\":[{\"dst\":\"BEND\",\"vals\":[1]}],\"notes\"");
        Desk b(makeSong({ "{\"name\":\"P\"" + plug("probe", true) + bent }));
        auto p = std::make_shared<Probe>(true);
        b.e().setExternalSlot(0, 0, slotOf(p, "probe"));
        b.run(2);
        b.play();
        b.run(60);
        int to = 0;
        for (const auto& h : p->log) if (h.status == 0xE0) to = h.d1 | h.d2 << 7;
        check(to == 8192 + 4096, "The BEND lane bends it a semitone up (" + std::to_string(to) + ")");
    }
}

// ---- all that is heard together, where something in the song is late: whatever way a sound takes, it comes out as many samples
// after it does in the song without that
void inTime() {
    constexpr int LATE = 3 * BLOCK;
    // (the late one is an effect on a track that plays nothing; before it is there, the same song is on time)
    const auto song = [](const std::vector<std::string>& tracks, const std::string& more) {
        std::vector<std::string> all = tracks;
        std::string none = sineTrack("Z", 60, plug("late", false));
        none.replace(none.find("\"notes\":["), std::string::npos, "\"notes\":[]}]}");
        all.push_back(none);
        return makeSong(all, more);
    };
    // the worst difference between the song as it is and the same with the late one, put back: of the mix, or of a track's output
    const auto off = [&](const std::vector<std::string>& tracks, const std::string& more, int out, int on, float& loud) {
        std::vector<float> x[2];
        for (int late = 0; late < 2; ++late) {
            Desk d(song(tracks, more));
            if (late) d.e().setExternalSlot(on < 0 ? int(tracks.size()) : on, 0, slotOf(std::make_shared<Probe>(false, LATE), "late"));
            d.run(4);
            d.play();
            x[late] = d.run(400, out);
        }
        loud = loudest(x[0]);
        float worst = 0;
        for (size_t i = 0; i + LATE < x[1].size(); ++i) worst = std::max(worst, std::fabs(x[0][i] - x[1][i + LATE]));
        return worst;
    };
    const auto same = [&](const std::string& what, const std::vector<std::string>& tracks, const std::string& more = "", int out = -1, int on = -1) {
        float loud = 0;
        const float w = off(tracks, more, out, on, loud);
        check(loud > 0.02f && w < 1e-4f, what + " (" + std::to_string(w) + " of " + std::to_string(loud) + ")");
    };
    const std::string osc = "\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":60,\"s\":0,\"r\":0}}]";
    const std::string echo = ",\"fx\":[{\"type\":\"DRIVE\",\"ret\":100},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]";
    const std::string drums = "{\"name\":\"D\",\"mode\":3,\"level\":80,\"kit\":[{" + osc + ",\"strip\":{\"level\":0,\"sends\":[100,0,0],\"sendPre\":[1,0,0]}},{" + osc + "}],"
        "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":0,\"l\":1,\"v\":110},{\"s\":4,\"n\":0,\"l\":1,\"v\":110}]}]}";
    const auto withFx = [&](std::string s) { const size_t a = s.find("\"fx\":[{"), b = s.find("],\"machine\""); return s.replace(a, b + 1 - a, echo.substr(1)); };
    { // (the song's own sends are off in makeSong: they are put in)
        std::vector<float> x[2];
        for (int late = 0; late < 2; ++late) {
            Desk d(withFx(song({ drums }, "")));
            if (late) d.e().setExternalSlot(1, 0, slotOf(std::make_shared<Probe>(false, LATE), "late"));
            d.run(4);
            d.play();
            x[late] = d.run(400);
        }
        float worst = 0;
        for (size_t i = 0; i + LATE < x[1].size(); ++i) worst = std::max(worst, std::fabs(x[0][i] - x[1][i + LATE]));
        check(loudest(x[0]) > 0.005f && worst < loudest(x[0]) * 1e-2f, "A split pad's send is in time with the rest (" + std::to_string(worst) + " of " + std::to_string(loudest(x[0])) + ")");
    }
    const auto laned = [](const char* dst) {
        std::string s = sineTrack("A", 57, plug("late", false));
        s.replace(s.find("\"notes\""), 7, std::string("\"lanes\":[{\"dst\":\"") + dst + "\",\"vals\":[127,10,100,30,60,0,120,5,90,40,127,0,64,20,110,50]}],\"notes\"");
        return s;
    };
    for (const char* dst : { "LEVEL", "PAN", "EQ LOW" }) same(std::string("A track's ") + dst + " lane moves the sound it was written over", { laned(dst) }, "", -1, 0);
    { // a track in a GROUP, at its own output: the host, the stems and the Table hear all of them together
        const std::string groups = ",\"groups\":[{\"name\":\"G\",\"level\":100}]";
        same("A track in a GROUP leaves by its own output when the others do", { sineTrack("A", 57, ",\"out\":1") }, groups, 0);
    }
    { // a KEY from a track that is later than the one that hears it
        const std::string key = ",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"key\",\"key\":1}]";
        Desk d(makeSong({ sineTrack("A", 45, key), sineTrack("B", 57, ",\"phase\":1" + plug("synth", true)) }));
        auto k = std::make_shared<Probe>(false);
        k->keyed = true;
        d.e().setExternalSlot(0, 0, slotOf(k, "key"));
        d.e().setExternalSlot(1, 0, slotOf(std::make_shared<Probe>(true, 300), "synth"));
        d.run(2);
        d.play();
        const float left = loudest(d.run(100));
        check(d.e().pdcDelay() == 300 && loudest(d.run(4, 1)) > 0.05f && left < 1e-5f, "An effect waits for a KEY that is later than its track (left over: " + std::to_string(left) + ")");
    }
    { // one hosted instrument that listens to another
        const std::string key = ",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"key\",\"isInstrument\":true,\"key\":1}]";
        const std::vector<std::string> two = { sineTrack("A", 45, key), sineTrack("B", 57, ",\"phase\":1" + plug("synth", true)) };
        for (const bool keyed : { true, false }) {
            Desk d(makeSong(two));
            auto k = std::make_shared<Probe>(true, 100);
            k->keyed = keyed;
            d.e().setExternalSlot(0, 0, slotOf(k, "key"));
            d.e().setExternalSlot(1, 0, slotOf(std::make_shared<Probe>(true, 300), "synth"));
            d.run(4);
            d.play();
            const float left = loudest(d.run(300));
            // (its notes too: both sound the same while a key is down, so where either is early something is left)
            check(d.e().pdcDelay() == 400 && loudest(d.run(4, 1)) > 0.05f && left < 1e-5f,
                  std::string("A hosted instrument has its ") + (keyed ? "KEY from another" : "notes when that KEY comes") + ", all in time (left over: " + std::to_string(left) + ")");
        }
        // (two that listen to each other: neither can be first, so neither is heard by the other, and both still play)
        Desk ring(makeSong({ two[0], sineTrack("B", 57, ",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"key\",\"isInstrument\":true,\"key\":0}]") }));
        for (int t = 0; t < 2; ++t) ring.e().setExternalSlot(t, 0, slotOf(std::make_shared<Probe>(true, 100), "key"));
        ring.run(2);
        ring.play();
        check(loudest(ring.run(60)) > 0.05f && ring.e().pdcDelay() == 100, "Two that listen to each other play, without a KEY");
    }
    { // what a lane still had to say when the song stops goes with the sound that is still on its way; hushed, that is gone, and so is this
        const std::string two = ",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"late\"},{\"slot\":1,\"pluginId\":\"probe\",\"params\":[{\"id\":9,\"value\":0.625}]}]";
        Desk d(makeSong({ sineTrack("A", 57, two) }, ",\"automation\":[{\"id\":\"a1\",\"target\":{\"track\":0,\"param\":\"plugin:1:9\"},\"on\":1,\"points\":[{\"bar\":0,\"val\":0},{\"bar\":4,\"val\":1}]}]"));
        auto p = std::make_shared<Probe>(false);
        d.e().setExternalSlot(0, 0, slotOf(std::make_shared<Probe>(false, 6000), "late"));
        d.e().setExternalSlot(0, 1, slotOf(p, "probe"));
        d.run(2);
        d.play();
        d.run(200);
        const auto rests = [&] { return p->moves.back().second == 0.625f; };
        size_t n = p->moves.size();
        d.e().command({ Command::Stop });
        d.run(6000 / BLOCK - 1);
        const size_t tail = p->moves.size() - n;
        const bool early = rests();
        d.run(3);
        check(n > 100 && tail >= 85 && tail <= 95 && !early && rests(), "Stopped, a late effect is told what belongs to the sound that still comes to it, and then what was set by hand (" + std::to_string(tail) + ")");
        d.play();
        d.run(100);
        n = p->moves.size();
        d.e().command({ Command::Stop });
        d.e().command({ Command::AllOff });
        d.run(60);
        check(p->moves.size() <= n + 1, "Hushed, it is told nothing more of the place the song has left (" + std::to_string(p->moves.size() - n) + ")");
        d.play();
        d.run(200);
        check(p->moves.back().second > 0.05f && p->moves.back().second < 0.16f, "and its lanes move it again when it plays");
    }
    { // many lines, a long way behind: each point comes when its sound does, however many wait
        constexpr int FAR = 8192;
        const std::string two = ",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"late\"},{\"slot\":1,\"pluginId\":\"probe\"}]";
        std::string lanes;
        for (int k = 0; k < 8; ++k) lanes += (k ? "," : "") + std::string("{\"id\":\"a") + std::to_string(k) + "\",\"target\":{\"track\":0,\"param\":\"plugin:1:" + std::to_string(9 + k) + "\"},\"on\":1,\"points\":[{\"bar\":0,\"val\":0},{\"bar\":4,\"val\":1}]}";
        Desk d(makeSong({ sineTrack("A", 57, two) }, ",\"automation\":[" + lanes + "]"));
        auto p = std::make_shared<Probe>(false);
        d.e().setExternalSlot(0, 0, slotOf(std::make_shared<Probe>(false, FAR), "late"));
        d.e().setExternalSlot(0, 1, slotOf(p, "probe"));
        d.run(2);
        d.play();
        d.run(200000 / BLOCK);
        double off = 0;
        int64_t gap = 0, was = FAR;
        for (const auto& [at, v] : p->moves) {
            off = std::max(off, std::fabs(double(v) - double(at - FAR) / 384000));
            gap = std::max(gap, at - was);
            was = at;
        }
        check(p->moves.size() > 1000 && off < 2e-4 && gap <= 512, "Eight lines are followed " + std::to_string(FAR) + " samples behind (a point every " + std::to_string(gap) + ", off by " + std::to_string(off) + ")");
    }
    { // an instrument that is replaced while a note waits for it
        const std::string key = ",\"extPlugins\":[{\"slot\":0,\"pluginId\":\"key\",\"isInstrument\":true,\"key\":1}]";
        Desk d(makeSong({ sineTrack("A", 45, key), sineTrack("B", 57, plug("synth", true)) }));
        auto one = std::make_shared<Probe>(true), other = std::make_shared<Probe>(true);
        d.e().setExternalSlot(0, 0, slotOf(one, "key"));
        d.e().setExternalSlot(1, 0, slotOf(std::make_shared<Probe>(true, 6000), "synth"));
        d.run(4);
        d.play();
        d.run(8);
        d.e().setExternalSlot(0, 0, slotOf(other, "key"));
        d.run(6000 / BLOCK + 20);
        check(one->log.empty() && other->log.empty() && other->hushes > 0, "One that takes the place of another does not hear a note that was meant for that (" + std::to_string(other->log.size()) + ")");
        d.run(96000 / BLOCK);
        check(!other->log.empty() && other->down <= 1, "and hears the next");
    }
    { // notes played along with what is heard
        const auto played = [&](bool late) {
            Desk d(song({ sineTrack("A", 57) }, ""));
            if (late) d.e().setExternalSlot(1, 0, slotOf(std::make_shared<Probe>(false, 6000), "late")); // (a sixteenth at 120)
            d.studio.setTransport(0, 1, 0, 0);
            d.run(2);
            d.play();
            const int wait = late ? 6000 : 0;
            Command on { Command::LiveNoteOn, 0, 72, 100 }, up { Command::LiveNoteOff, 0, 72, 64 };
            d.run((36000 + wait) / BLOCK);
            d.e().command(on);
            d.run(12288 / BLOCK);
            d.e().command(up);
            d.run(4);
            for (const Json& x : d.studio.song()["tracks"][0]["patterns"][0]["notes"].items()) if (x["n"].integer(0) == 72) return std::to_string(x["s"].num(0)) + " " + std::to_string(x["o"].num(0)) + " " + std::to_string(x["l"].num(0));
            return std::string("nothing");
        };
        const std::string is = played(true), was = played(false);
        const auto place = [](const std::string& s) { double a = 0, o = 0, l = 0; std::sscanf(s.c_str(), "%lf %lf %lf", &a, &o, &l); return a + o / 100; };
        check(was != "nothing" && is != "nothing" && std::fabs(place(is) - place(was)) < 0.05 && is.substr(is.rfind(' ')) == was.substr(was.rfind(' ')), "A note played to a late song is written where it was heard (" + is + "; on time " + was + ")");
    }
}

// ---- the plug-ins a song names, loaded and kept as the song has them
// ---- the list of a thousand plug-ins, by their files alone: folders with nothing in them that could run
void theList() {
    namespace fs = std::filesystem;
    const fs::path root = fs::temp_directory_path() / ("s88list_" + std::to_string(externalNow()));
    const auto bundle = [&](const std::string& where, const std::string& id, const std::string& more = "", const std::string& info = "") {
        const fs::path at = root / where / "Contents";
        fs::create_directories(at / "Resources");
        std::ofstream(at / "Info.plist") << "<?xml version=\"1.0\" encoding=\"UTF-8\"?><plist version=\"1.0\"><dict><key>CFBundleIdentifier</key><string>" << id
            << "</string><key>CFBundleShortVersionString</key><string>1.2</string>" << more << "</dict></plist>";
        if (!info.empty()) std::ofstream(at / "Resources" / "moduleinfo.json") << info;
    };
    const auto unit = [](const char* type, const char* sub, const char* name) {
        return std::string("<dict><key>type</key><string>") + type + "</string><key>subtype</key><string>" + sub + "</string><key>manufacturer</key><string>Acme</string><key>name</key><string>" + name + "</string></dict>";
    };
    const std::string units = "<key>AudioComponents</key><array>";
    bundle("VST3/Big Synth.vst3", "com.acme.bigsynth.vst3", "", "{\"Factory Info\":{\"Vendor\":\"Acme Audio\",},// a remark\n\"Classes\":[{\"Category\":\"Audio Module Class\",\"Name\":\"Big Synth\",\"Sub Categories\":[\"Instrument\",\"Synth\",],},],}");
    bundle("Components/BigSynth.component", "com.acme.bigsynth.component", units + unit("aumu", "BigS", "Acme Audio: Big Synth") + "</array>");
    bundle("Mine/VST3/Big Synth.vst3", "com.acme.bigsynth.vst3");
    bundle("VST3/Other.vst3", "com.acme.other");
    bundle("VST3/Kilo/Wide.vst3", "com.kilohearts.wide");
    bundle("VST3/fullbucket one.vst3", "de.fullbucket.one");
    bundle("Components/Two.component", "com.acme.two", units + unit("aufx", "TwoA", "Acme Audio: Two Mono") + unit("aufx", "TwoB", "Acme Audio: Two Stereo") + unit("auou", "TwoC", "Acme Audio: Nothing for a track") + "</array>");
    fs::create_directories(root / "VST3" / "Broken.vst3");
    std::ofstream(root / "VST3" / "A file.vst3") << "nothing";
    PluginHostManager mgr((root / "plugins.json").string());
    mgr.folders = { (root / "VST3").string(), (root / "Mine/VST3").string(), (root / "Components").string() };
    mgr.glance(false);
    const Json all = mgr.listed();
    const auto entry = [&](const std::string& name) { for (const auto& e : all.items()) if (e["name"].str("") == name) return e; return Json(); };
    std::string text;
    for (const auto& e : all.items()) text += e["vendor"].str("") + "/" + e["name"].str("") + "; ";
    check(all.size() == 6, "Each plug-in is there once, whatever formats and folders it is in: " + text);
    check(entry("Big Synth")["formats"].size() == 2 && entry("Big Synth")["isInstrument"].num(-1) == 1 && entry("Big Synth")["version"].str("") == "1.2", "with its formats, its version, and what it is");
    check(entry("Other")["vendor"].str("") == "Acme Audio" && !entry("Other").has("isInstrument"), "One that does not say whose it is has the maker of its like; and one that does not say what it is, is not guessed at");
    check(entry("Wide")["vendor"].str("") == "Kilo" && entry("fullbucket one")["vendor"].str("") == "Fullbucket", "or its folder's, or its id's");
    check(entry("Two Mono")["key"].str("") == "aufx,TwoA,Acme" && !entry("Two Stereo").isNull(), "Several in one Audio Unit bundle are several");
    const int before = workersStarted();
    bool handled = false;
    Json q = Json::object(), args = Json::array();
    q.set("key", "/System/Library/Nothing.vst3");
    args.push(q);
    const Json no = mgr.callBridge("host.choosePlugin", args, handled);
    check(handled && !no["error"].str("").empty() && workersStarted() == before, "Only what the list has is ever opened (\"" + no["error"].str("") + "\")");
    // ---- it is asked first, and a no is a no
    PluginConsent consent((root / "consent.json").string());
    mgr.consent = &consent;
    mgr.setHelperPath((root / "nothing").string());
    args = Json::array();
    q.set("key", (root / "VST3" / "Other.vst3").string());
    args.push(q);
    check(mgr.callBridge("host.choosePlugin", args, handled)["no"].num(0) == 1 && workersStarted() == before, "Where nobody can be asked, nothing is opened");
    std::string asked;
    consent.ask = [&](const PluginConsent::Question& x, const std::function<void(bool)>& answer) { asked = x.plugins.size() == 1 ? wordsOf(x).list : ""; answer(false); };
    check(mgr.callBridge("host.choosePlugin", args, handled)["no"].num(0) == 1 && asked == "Other, by Acme Audio (VST3)\n" + (root / "VST3" / "Other.vst3").string() && workersStarted() == before, "Somebody who says no to \"" + asked + "\" has it left alone");
    // ---- what a song names is what this Mac's files say it is, whatever the song calls it
    PluginSlotSpec w;
    w.format = PluginFormat::VST3;
    w.pluginId = "VST3-Something Trusted-1234";
    w.name = "Other";
    w.vendor = "A Bank";
    auto is = mgr.programsOf(w);
    check(is.size() == 1 && is[0].what == (root / "VST3" / "Other.vst3").string() && is[0].maker == "Acme Audio" && is[0].place == is[0].what, "A song that lends one another's id and maker names the program that would run (" + (is.empty() ? "" : is[0].maker) + ")");
    w.name = "Big Synth";
    w.vendor = "";
    is = mgr.programsOf(w);
    check(is.size() == 2 && is[0].what != is[1].what, "Two that are called the same are two, for each would be opened to see");
    std::vector<PluginConsent::Question> put;
    std::function<void(bool)> say;
    consent.ask = [&](const PluginConsent::Question& x, std::function<void(bool)> answer) { put.push_back(x); say = std::move(answer); };
    const auto wish = [&](const PluginSlotSpec& x, const std::string& ref = {}) { return PluginConsent::Wish { x.pluginId, ref, x.format, mgr.programsOf(x) }; };
    PluginSlotSpec found;
    check(mgr.find(w, found) == PluginHostManager::Found::MayNot && workersStarted() == before, "and none is opened to see until both are agreed to");
    consent.look("a song", "It", { wish(w) });
    check(put.size() == 1 && put[0].plugins.size() == 2 && wordsOf(put[0]).list.find("Mine/VST3") != std::string::npos, "Both are in the question, and where they are");
    say(true);
    check(consent.may(wish(w)) && consent.of("another song", wish(w)) == PluginConsent::Word::Yes, "What was agreed to here is agreed to");
    PluginSlotSpec unit_;
    unit_.format = PluginFormat::AU;
    unit_.pluginId = "aufx,TwoB,Acme";
    unit_.name = "Big Synth";
    is = mgr.programsOf(unit_);
    check(is.size() == 1 && is[0].name == "Two Stereo" && is[0].place == (root / "Components" / "Two.component").string(), "An Audio Unit goes by its id, and is where its bundle is");
    consent.trust(is[0]);
    const auto touch = [&](const fs::path& p) { std::ofstream(p, std::ios::app) << "\n"; };
    touch(root / "Components" / "Two.component" / "Contents" / "Info.plist");
    touch(root / "VST3" / "Big Synth.vst3" / "Contents" / "Info.plist");
    check(!consent.may(wish(unit_)) && !consent.may(wish(w)), "One whose files have changed is agreed to no more");
    consent.look("a song", "It", { wish(w), wish(unit_) });
    check(put.size() == 2 && put[1].plugins.size() == 2 && put[1].plugins[0].changed && put[1].plugins[1].changed, "and is asked about again, it alone, and it says why");
    say(true);
    // ---- an Audio Unit goes by its id, so one that is in no folder now is not the one that was agreed to
    // (it was opened once, and is known)
    const std::string one = "{\"format\":\"AU\",\"pluginId\":\"aufx,TwoB,Acme\",\"name\":\"Two Stereo\"}", stamp = mgr.programsOf(unit_)[0].stamp;
    std::ofstream(root / "known.json") << "{\"plugins\":[" + one + "],\"scanned\":[{\"what\":\"aufx,TwoB,Acme\",\"result\":\"ok\",\"stamp\":\"" + stamp + "\",\"plugins\":[" + one + "]}]}";
    PluginHostManager knows((root / "known.json").string());
    knows.folders = mgr.folders;
    knows.consent = &consent;
    knows.loadRegistry();
    using Found = PluginHostManager::Found;
    PluginSlotSpec is_;
    check(knows.find(unit_, is_) == Found::Yes, "An Audio Unit that was agreed to and opened once is known by its id");
    const auto unitAt = root / "Components" / "Two.component", awayAt = root / "Two.component";
    fs::rename(unitAt, awayAt);
    check(knows.find(unit_, is_) == Found::NotHere && PluginHostManager((root / "known.json").string()).programsOf(unit_).empty(), "Taken out of its folder it is not here, whatever is known of it");
    touch(awayAt / "Contents" / "Info.plist");
    fs::rename(awayAt, unitAt);
    check(knows.find(unit_, is_) == Found::MayNot, "and another one in its place is asked about");
    fs::create_directories(root / "Components" / "Deeper");
    fs::rename(unitAt, root / "Components" / "Deeper" / "Two.component");
    knows.glance(true);
    consent.trust(knows.programsOf(unit_)[0]);
    check(knows.find(unit_, is_) == Found::Yes, "It may be in a folder inside of that one");
    fs::rename(root / "Components" / "Deeper" / "Two.component", awayAt); // (the date of the folder that is looked at stays)
    check(knows.find(unit_, is_) == Found::NotHere, "and is missed when it goes from there");
    fs::rename(awayAt, unitAt);
    mgr.glance(true);
    consent.trust(mgr.programsOf(unit_)[0]);
    put.clear();
    put.resize(2);
    // ---- what it is to be set to is the song's too
    const std::string foreign = "sha256:" + std::string(64, 'e'), ours = "sha256:" + std::string(64, 'f');
    consent.made(unit_.pluginId, unit_.format, ours);
    check(consent.may(wish(unit_, ours)) && !consent.may(wish(unit_, foreign)) && !consent.may(wish(w, ours)), "A state that was made here needs no word; one from elsewhere does, and so does another plug-in's");
    consent.look("a song", "It", { wish(unit_, foreign) });
    check(put.size() == 3 && put[2].plugins.size() == 1 && put[2].plugins[0].settings && !put[2].plugins[0].changed && wordsOf(put[2]).list.find("not made on this Mac") != std::string::npos, "That is in the question");
    say(false);
    check(consent.of("a song", wish(unit_, foreign)) == PluginConsent::Word::No && consent.of("a song", wish(unit_, ours)) == PluginConsent::Word::Yes, "A no is for what was asked");
    PluginConsent later((root / "consent.json").string());
    check(later.may(wish(w)) && later.may(wish(unit_, ours)) && !later.may(wish(unit_, foreign)), "It is all known the next time");
    // ---- a question names all that would run, and a song's name is no more than a name
    PluginConsent::Question big { std::string("It\n\nClick Open to go on\"") + std::string(300, 'x'), {} };
    for (int i = 0; i < 40; ++i) big.plugins.push_back({ { PluginFormat::VST3, "/x/" + std::to_string(i) + ".vst3", "1", "P" + std::to_string(i) + "\nSafe", "M", "/x/" + std::to_string(i) + ".vst3" }, false, false });
    const auto words = wordsOf(big);
    int named_ = 0;
    for (int i = 0; i < 40; ++i) named_ += words.list.find("P" + std::to_string(i) + " Safe, by M (VST3)\n/x/" + std::to_string(i) + ".vst3") != std::string::npos;
    check(named_ == 40 && words.title.find('\n') == std::string::npos && words.title.size() < 120 && std::count(words.title.begin(), words.title.end(), '"') == 2, "Forty are forty in the question (" + std::to_string(named_) + "): " + words.title);
    big.song = "Tune\xe2\x80\xae gpj\xe2\x81\xa6 \xd8\x9cme\xe2\x80\xa8 caf\xc3\xa9 \xe2\x80\x93 two";
    check(wordsOf(big).title.find("\"Tune gpj me caf\xc3\xa9 \xe2\x80\x93 two\"") != std::string::npos, "No name turns the words after it around: " + wordsOf(big).title);
    // ---- a thousand and a half, as somebody's Mac has them
    for (int i = 0; i < 1500; ++i) bundle("Many/M" + std::to_string(i % 40) + "/P" + std::to_string(i) + ".vst3", "com.m" + std::to_string(i % 40) + ".p" + std::to_string(i));
    mgr.folders = { (root / "Many").string() };
    const int64_t t = externalNow();
    mgr.glance(true);
    const std::string page = mgr.listed().dump();
    const double ms = double(externalNow() - t) * 1e-6;
    check(mgr.listed().size() == 1500 && ms < 3000, "1500 of them are listed in " + std::to_string(int(ms)) + " ms, " + std::to_string(page.size() / 1024) + " KB for the page");
    fs::remove_all(root);
}

struct Follower {
    std::filesystem::path folder = std::filesystem::temp_directory_path() / ("s88states_" + std::to_string(externalNow()));
    Studio studio;
    std::mutex placing; // (three threads place them)
    std::vector<std::shared_ptr<ExternalHostSlot>> slots; // all that were ever placed
    PluginHostManager mgr { (folder / "plugins.json").string() };
    StateStore store { folder.string() };
    SongPlugins plugins { mgr, store };
    std::vector<std::tuple<int, int, uint32_t, float>> told;
    const int block;
    int room = 1000000; // room: how much more the engine takes
    Follower(int frames = BLOCK) : block(frames) {
        mgr.setWorkerPath(S88_WORKER_PATH);
        mgr.place = [this](int t, int k, const std::shared_ptr<ExternalHostSlot>& s, uint32_t g) { { const std::lock_guard<std::mutex> lock(placing); slots.push_back(s); } studio.engine().setExternalSlot(t, k, s, g); };
        plugins.tell = [this](int t, int k, uint32_t id, float v) {
            if (room == 0) return false;
            --room;
            told.emplace_back(t, k, id, v);
            return true;
        };
        plugins.play(SR, block);
        plugins.follow(true);
        studio.engine().setHosting(true);
        studio.prepare(SR, block);
    }
    ~Follower() { std::filesystem::remove_all(folder); }
    static std::string gain(const std::string& more, const char* id = "builtin://gain") { return ",\"extPlugins\":[{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"" + std::string(id) + "\"" + more + "}]"; }
    bool sing(const std::vector<std::string>& list) { // the song, and what comes of it once the threads are done
        std::vector<std::string> all;
        for (const auto& x : list) all.push_back(sineTrack("T", 57, x));
        studio.setSong(makeSong(all));
        look();
        return wait([&] { return plugins.settled(); });
    }
    void look() {
        Song s = songFromJson(studio.song());
        plugins.want(s, { studio.songGeneration(), studio.engine().playingGeneration() });
        studio.idle();
    }
    // the sound of so many blocks, no faster than the workers can follow
    std::vector<float> run(int blocks) {
        std::vector<float> l(size_t(block), 0.f), r(size_t(block), 0.f), out;
        for (int i = 0; i < blocks; ++i) {
            studio.engine().process(l.data(), r.data(), nullptr, block);
            out.insert(out.end(), l.begin(), l.end());
            const auto placed = [&] { const std::lock_guard<std::mutex> lock(placing); return slots; }();
            for (int k = 0; k < 2000 && !std::all_of(placed.begin(), placed.end(), [](const auto& s) { return !s || !s->live || static_cast<SandboxClientInstance&>(*s->live).idle(); }); ++k) std::this_thread::sleep_for(std::chrono::microseconds(200));
        }
        return out;
    }
    void answer(const Json& state, bool ok) { // as the page does
        Json one = Json::object(), all = Json::array(), q = Json::object(), args = Json::array();
        for (const char* k : { "t", "slot", "serial", "stateRef" }) one.set(k, state[k]);
        one.set("ok", ok);
        all.push(one);
        q.set("states", all);
        args.push(q);
        bool handled = false;
        plugins.callBridge("host.tookStates", args, handled);
    }
    Json turned(const char* slot, float v) { // in its own window: what the page is told of it
        mgr.slot(slot)->live->setParam(3, v);
        Json got;
        wait([&] { look(); got = plugins.news(); return got["states"].size() > 0; });
        return got["states"][0];
    }
    template <class F> bool wait(F&& f, int times = 1000) {
        for (int i = 0; i < times; ++i) { if (f()) return true; std::this_thread::sleep_for(std::chrono::milliseconds(10)); }
        return false;
    }
    float param(const char* slot) const { const auto s = mgr.slot(slot); return s && s->live ? s->live->getParam(0) : -1.f; }
    std::string state(size_t k) const { const Json j = plugins.all(); return j["slots"][k]["state"].str("-"); }
};

// ---- a song may be anybody's: what it names opens when somebody here has said so
void consent() {
    const std::string file = (std::filesystem::temp_directory_path() / ("s88consent_" + std::to_string(externalNow()) + ".json")).string();
    std::vector<PluginConsent::Question> asked;
    std::function<void(bool)> answer;
    const auto listen = [&](PluginConsent& c) { c.ask = [&](const PluginConsent::Question& q, std::function<void(bool)> a) { asked.push_back(q); answer = std::move(a); }; };
    const auto state = [](Follower& f, int k) { return f.plugins.all()["slots"][k]["state"].str(""); };
    const auto as = [](Follower& f, const char* uid, const std::vector<std::string>& tracks) {
        std::vector<std::string> all;
        for (const auto& x : tracks) all.push_back(sineTrack("T", 57, x));
        Json j = Json::parse(makeSong(all));
        j.set("id", uid);
        f.studio.setSong(j);
        f.look();
        f.wait([&] { return f.plugins.settled(); });
    };
    {
        PluginConsent c(file);
        listen(c);
        Follower f;
        f.mgr.consent = &c;
        const int before = workersStarted();
        as(f, "theirs", { Follower::gain(""), Follower::gain("") });
        for (int i = 0; i < 5; ++i) f.look();
        check(asked.size() == 1 && asked[0].plugins.size() == 1 && workersStarted() == before && state(f, 0) == "Asked" && state(f, 1) == "Asked", "A song that came with plug-ins opens none: it is asked, once (" + state(f, 0) + ")");
        RenderJob job;
        job.song = f.studio.song();
        for (int i = 0; i <= 16; ++i) job.times.push_back(i * 0.125);
        job.to = 16;
        job.take = { 0 };
        const RenderMade made = OfflineRender(f.mgr, f.store).run(job, {});
        check(!made.take && !made.error.empty() && workersStarted() == before, "Nor does a render of it (\"" + made.error + "\")");
        answer(false);
        f.look();
        check(state(f, 0) == "Refused" && workersStarted() == before, "Somebody who says no is taken at their word");
        for (int i = 0; i < 5; ++i) f.look();
        check(asked.size() == 1, "and not asked again and again");
        f.plugins.again(0, 0);
        f.look();
        check(asked.size() == 2 && state(f, 0) == "Asked", "but may ask for the question again");
        answer(true);
        f.look();
        check(f.wait([&] { return f.plugins.settled(); }) && state(f, 0) == "Live" && state(f, 1) == "Live", "and with a yes it opens");
        as(f, "another", { Follower::gain("") });
        check(asked.size() == 2 && state(f, 0) == "Live", "The same program, as it was agreed to, is no question in another song");
        // ---- a song that says it is one that was agreed to, with another plug-in, or with settings of its own
        as(f, "theirs", { Follower::gain(",\"name\":\"Sandbox Gain\"", "builtin://slow") });
        check(asked.size() == 3 && state(f, 0) == "Asked" && wordsOf(asked[2]).list.find("builtin://slow") == 0, "Nobody gets in under another song's id, nor another plug-in's name");
        answer(false);
        const std::string hostile = f.store.put(std::vector<uint8_t>(12, 0));
        as(f, "theirs", { Follower::gain(",\"stateRef\":\"" + hostile + "\"") });
        check(asked.size() == 4 && state(f, 0) == "Asked" && asked[3].plugins[0].settings, "nor settings that came from elsewhere, though they are on this Mac by now");
        answer(true);
        f.look();
        f.wait([&] { return f.plugins.settled(); });
        const std::string own = f.turned("t0.p0", 0.3f)["stateRef"].str("-");
        as(f, "a new one", { Follower::gain(",\"stateRef\":\"" + own + "\"") });
        check(asked.size() == 4 && state(f, 0) == "Live" && !own.empty(), "What was turned here is asked about nowhere");
        // ---- the question that a take waits for
        Json plug_ = Json::parse("[{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"builtin://latency\"}]"), q = Json::object(), args = Json::array(), got;
        q.set("plugins", plug_);
        args.push(q);
        bool handled = false;
        std::thread waits([&] { got = f.plugins.callBridge("host.canPlay", args, handled); });
        f.wait([&] { return asked.size() == 5; });
        answer(false);
        waits.join();
        check(asked.size() == 5 && !got["why"].str("").empty() && got["ok"].num(0) == 0, "Whether a track can play without its take waits for the answer, and a no is no (\"" + got["why"].str("") + "\")");
    }
    PluginConsent c(file);
    listen(c);
    Follower f;
    f.mgr.consent = &c;
    as(f, "theirs", { Follower::gain("") });
    check(asked.size() == 5 && state(f, 0) == "Live", "The answer is kept for the next time");
    std::error_code e;
    std::filesystem::remove(file, e);
    std::filesystem::remove(file + ".states", e);
}

// ---- a frozen track's plug-ins are opened before its take goes, and are the song's then
void takeStays() {
    Follower f;
    f.sing({ "" });
    bool handled = false;
    const auto can = [&](const std::string& list) { Json q = Json::object(), args = Json::array(); q.set("plugins", Json::parse(list)); args.push(q); return f.plugins.callBridge("host.canPlay", args, handled); };
    const std::string one = "{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"builtin://gain\",\"params\":[{\"id\":0,\"value\":0.25}]}";
    const Json yes = can("[" + one + "]");
    const int began = workersStarted();
    check(yes["ok"].num(0) == 1 && f.sing({ Follower::gain(",\"params\":[{\"id\":0,\"value\":0.75}]") }) && f.state(0) == "Live" && workersStarted() == began && std::fabs(f.param("t0.p0") - 0.75f) < 1e-3f,
        "What was opened to see is what the song then has, with what was turned since, and no other is begun");
    for (const auto& [list, what] : std::vector<std::pair<std::string, std::string>> {
             { "[" + one + ",{\"slot\":1,\"format\":\"VST3\",\"pluginId\":\"nobody has this\"}]", "One of two is not here" },
             { "[{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"builtin://nothing\"}]", "It is said to be here, and does not open" },
             { "[{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"builtin://gain\",\"stateRef\":\"sha256:" + std::string(64, 'a') + "\"}]", "What it was set to is not here" } }) {
        const Json no = can(list);
        check(no["ok"].num(0) == 0 && !no["why"].str("").empty(), what + ": the take stays (\"" + no["why"].str("") + "\")");
    }
    // (it opens in each of these, which is not to play)
    for (const auto& [params, what] : std::vector<std::pair<std::string, std::string>> {
             { "{\"id\":9,\"value\":1}", "It goes as it is prepared" },
             { "{\"id\":7,\"value\":1}", "It opens, and hears nothing" },
             { "{\"id\":6,\"value\":1}", "What comes out of it is no number" },
             { "{\"id\":5,\"value\":1}", "It is far too slow" } }) {
        const Json no = can("[{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"builtin://gain\",\"params\":[" + params + "]}]");
        check(no["ok"].num(0) == 0 && !no["why"].str("").empty(), what + ": the take stays (\"" + no["why"].str("") + "\")");
    }
    check(can("[{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"builtin://latency\"}]")["ok"].num(0) == 1, "One that is late, and says so, plays");
    check(can("[{\"slot\":0,\"bypass\":1,\"format\":\"VST3\",\"pluginId\":\"nobody has this\"}]")["ok"].num(0) == 1, "One that is off is not waited for");
}

// ---- the audio starts anew twice in a moment, and is back where it was: they are prepared for the last time it did
void backAgain() {
    Follower f;
    f.sing({ Follower::gain("") });
    f.run(2);
    f.studio.engine().command({ Command::Play });
    f.run(20);
    const auto loud = [&] { float most = 0; for (const float x : f.run(20)) most = std::max(most, std::fabs(x)); return most; };
    const float was = loud();
    float is = 9;
    for (int i = 0; i < 12; ++i) { // (whether the threads see the first of the two is a matter of luck)
        f.plugins.play(SR * 2, f.block);
        f.plugins.play(SR, f.block);
        f.wait([&] { return f.plugins.settled(); });
        is = std::min(is, loud());
    }
    check(was > 0.01f && is > 0.5f * was, "Another rate and back at once: it is heard as before (" + std::to_string(was) + ", " + std::to_string(is) + ")");
}

void songsPlugins() {
    check(stateName({ 'a', 'b', 'c' }) == "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "A state's name is its SHA-256");
    const auto near = [](float a, float b) { return std::fabs(a - b) < 1e-4f; };
    Follower f;
    check(!isStateName("sha256:../../etc") && f.store.put({ 1, 2, 3 }) == stateName({ 1, 2, 3 }) && f.store.has(stateName({ 1, 2, 3 })), "It is kept under it, and nothing else is a name");
    const auto began = externalNow();
    Song s = songFromJson(Json::parse(makeSong({ sineTrack("T", 57, Follower::gain("")) })));
    f.plugins.want(s);
    const double took = double(externalNow() - began) * 1e-6;
    check(took < 50 && f.state(0) == "Loading", "A song that names a plug-in does not wait for it (" + std::to_string(took) + " ms)");
    check(f.sing({ Follower::gain("") }) && f.state(0) == "Live" && near(f.param("t0.p0"), 0.5f), "It opens");
    const auto live = f.mgr.slot("t0.p0");
    f.sing({ Follower::gain(",\"params\":[{\"id\":0,\"value\":0.25}]") });
    check(f.told.size() == 1 && std::get<3>(f.told[0]) == 0.25f, "A parameter set in the song goes to the engine at once");
    live->live->setParam(0, 0.25f); // (as the engine would)
    f.sing({ Follower::gain("") });
    check(near(f.param("t0.p0"), 0.5f) && f.mgr.slot("t0.p0") == live, "Undone, it is as it was, and the same one");
    // ---- turned in its own window
    f.plugins.news();
    live->live->setParam(3, 0.8f);
    Json news;
    f.wait([&] { f.look(); news = f.plugins.news(); return news["states"].size() > 0; });
    const std::string ref = news["states"][0]["stateRef"].str("");
    check(isStateName(ref) && f.store.has(ref), "What is done in its own window is told, as a state that is kept");
    f.look();
    check(f.plugins.settled() && near(f.param("t0.p0"), 0.8f), "and is not undone by a song that has not heard of it");
    const std::string at = ",\"stateRef\":\"" + ref + "\"";
    f.sing({ Follower::gain(at) });
    check(near(f.param("t0.p0"), 0.8f), "Once the song has it, all agree");
    f.sing({ Follower::gain("") });
    check(near(f.param("t0.p0"), 0.5f), "Undone again, the old state is back");
    f.sing({ Follower::gain(at) });
    { // ---- a macro and the state: the newer of the two is right
        const auto macro = [](const char* v, const std::string& ref) { return Follower::gain(std::string(",\"macros\":[") + v + "],\"macroMap\":[{\"paramId\":0,\"lo\":0.2,\"hi\":0.6}]" + (ref.empty() ? "" : ",\"stateRef\":\"" + ref + "\"")); };
        const auto turnedTo = [&](Follower& g, float v) { // in its window
            g.mgr.slot("t0.p0")->live->setParam(3, v);
            Json got;
            g.wait([&] { g.look(); got = g.plugins.news(); return got["states"].size() > 0; });
            return got["states"][0];
        };
        Follower g;
        g.sing({ macro("0.5", "") });
        check(near(g.param("t0.p0"), 0.4f), "A macro moves the setting it is mapped to when the plug-in opens (" + std::to_string(g.param("t0.p0")) + ")");
        g.told.clear();
        g.sing({ macro("0.75", "") });
        check(g.told.size() == 1 && near(std::get<3>(g.told[0]), 0.5f), "and at once when it is turned");
        const Json one = turnedTo(g, 0.3f), m = one["macros"][0];
        check(m["index"].integer(-1) == 0 && near(float(m["value"].num(-1)), 0.25f), "Turned in its window, it says where the macro is by then");
        const std::string now = one["stateRef"].str("");
        g.told.clear();
        g.sing({ macro("0.25", now) });
        check(g.told.empty() && near(g.param("t0.p0"), 0.3f), "The song has both, and nothing moves");
        const Json two = turnedTo(g, 0.9f);
        const std::string past = two["stateRef"].str("");
        check(near(float(two["macros"][0]["value"].num(-1)), 1.f), "Beyond the macro's range, it is at its end");
        g.sing({ macro("1", past) });
        g.sing({ macro("0.25", now) });
        check(near(g.param("t0.p0"), 0.3f), "Undone, both are as they were");
        const auto opened = [&](const std::string& song) { // on another day
            Follower h;
            for (const std::string& r : { now, past }) { std::vector<uint8_t> b; g.store.get(r, b); h.store.put(b); }
            h.sing({ song });
            return h.param("t0.p0");
        };
        check(near(opened(macro("1", past)), 0.9f), "Opened again, a macro at its end does not pull the saved state back");
        check(near(opened(macro("0.5", now)), 0.4f), "A macro turned since the state was saved is heard");
    }
    // ---- a track before it: it goes along
    f.sing({ "", Follower::gain(at) });
    check(f.mgr.slot("t1.p0") == live && !f.mgr.slot("t0.p0") && near(f.param("t1.p0"), 0.8f), "A track moved takes its plug-in along, still open");
    f.sing({ Follower::gain(at), Follower::gain(at) });
    check(near(f.param("t0.p0"), 0.8f) && f.mgr.slot("t1.p0") == live, "Another with the same state is the same");
    { // ---- a state goes along with a saved song, and is what its name says or nothing
        bool ok = false;
        Json ask = Json::array(), q = Json::object(), refs = Json::array(), back = Json::array(), in = Json::object();
        refs.push(ref);
        q.set("refs", refs);
        ask.push(q);
        const Json out = f.plugins.callBridge("host.statesOut", ask, ok);
        Follower g;
        g.sing({ Follower::gain(at) });
        check(g.state(0) == "Live" && near(g.param("t0.p0"), 0.5f) && !g.plugins.all()["slots"][0]["error"].str("").empty(), "A state that is not on this Mac: it opens all the same, and says so");
        Json bad = Json::array(), one = out[0];
        one.set("data", "AAAA");
        bad.push(one);
        in.set("states", bad);
        back.push(in);
        check(g.plugins.callBridge("host.statesIn", back, ok)["damaged"].size() == 1 && !g.store.has(ref), "One that is not what its name says is not kept");
        in.set("states", out);
        back = Json::array();
        back.push(in);
        check(g.plugins.callBridge("host.statesIn", back, ok)["kept"].size() == 1, "The right one is");
        Json which = Json::object(), two = Json::array(), ask2 = Json::array();
        two.push(ref);
        two.push(std::string(64, '0'));
        which.set("refs", two);
        ask2.push(which);
        const Json here = g.plugins.callBridge("host.statesHere", ask2, ok);
        check(ok && here.size() == 1 && here[0].str("") == ref, "The page is told which of a song's states are on this Mac");
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        check(near(g.param("t0.p0"), 0.8f) && g.plugins.all()["slots"][0]["error"].str("").empty(), "and the plug-in has it then");
    }
    // ---- another rate, and a crash
    f.plugins.play(96000, 128);
    f.look();
    check(f.wait([&] { return f.plugins.settled(); }), "Another rate and block are prepared for, out of the way");
    f.sing({ Follower::gain("", "builtin://crash") });
    const auto bad = f.mgr.slot("t0.p0");
    bad->live->setParam(0, 1);
    std::vector<float> x(64), y(64);
    ExternalBlock b;
    b.in[0] = b.in[1] = x.data(); b.out[0] = y.data(); b.out[1] = y.data(); b.frames = 64;
    for (int i = 0; i < 3; ++i) { bad->live->process(b); std::this_thread::sleep_for(std::chrono::milliseconds(3)); }
    f.wait([&] { return f.state(0) == "Crashed"; });
    news = f.plugins.news();
    check(f.state(0) == "Crashed" && !news["slots"][0]["error"].str("").empty() && !f.mgr.slot("t1.p0"), "One that crashes is told of (\"" + news["slots"][0]["error"].str("") + "\"), and one that is gone from the song is closed");
    f.plugins.again(0, 0);
    f.look();
    f.wait([&] { return f.plugins.settled(); });
    check(f.state(0) == "Live" && f.mgr.slot("t0.p0") != bad, "Asked for again, it is there");
    f.sing({ ",\"extPlugins\":[{\"slot\":0,\"format\":\"VST3\",\"pluginId\":\"vst3-0\",\"bundlePath\":\"/nowhere/Else.vst3\"}]" });
    check(f.state(0) == "Missing" && !f.mgr.slot("t0.p0") && !f.plugins.all()["slots"][0]["error"].str("").empty(), "One that was not found on this Mac is not looked for where the song says");
    f.plugins.follow(false);
    f.sing({ Follower::gain("") });
    check(!f.mgr.slot("t0.p0") && f.plugins.all()["slots"].size() == 0, "Until it is told to, it leaves songs alone");
    { // ---- a state the plug-in will not take, and one that went missing while another was there
        Follower g;
        const std::string poor = g.store.put({ 1, 2, 3 });
        const auto with = [](const std::string& ref) { return Follower::gain(",\"stateRef\":\"" + ref + "\""); };
        g.sing({ with(poor) });
        const auto why = [&] { return g.plugins.all()["slots"][0]["error"].str(""); };
        check(g.state(0) == "Live" && near(g.param("t0.p0"), 0.5f) && !why().empty(), "A state that it will not take: it is as it opens, and that is said (\"" + why() + "\")");
        const std::string good = g.turned("t0.p0", 0.8f)["stateRef"].str("");
        g.sing({ with(good) });
        check(near(g.param("t0.p0"), 0.8f) && why().empty(), "One it gave itself is right");
        g.sing({ with("sha256:" + std::string(64, '7')) });
        check(near(g.param("t0.p0"), 0.5f) && !why().empty(), "A state that is not here does not leave it with the one before");
        g.sing({ with(good) });
        check(near(g.param("t0.p0"), 0.8f) && why().empty(), "and back");
    }
    { // ---- what is told goes to one song, and is told until it is answered
        Follower g;
        const auto with = [](const std::string& ref) { return Follower::gain(",\"stateRef\":\"" + ref + "\""); };
        g.sing({ Follower::gain("") });
        const Json one = g.turned("t0.p0", 0.8f);
        check(one["before"].size() == 1 && one["before"][0].str("-").empty() && one["serial"].num(0) > 0, "What was done in its window says what the song had before");
        const std::string a = one["stateRef"].str("");
        g.answer(one, true);
        g.sing({ with(a) });
        const Json two = g.turned("t0.p0", 0.3f);
        const std::string b = two["stateRef"].str("");
        g.answer(two, true); // (the page has put it into the song, and before that got here somebody undid it)
        g.sing({ with(a) });
        check(near(g.param("t0.p0"), 0.8f), "Undone before it got here, it is undone");
        const Json no = g.turned("t0.p0", 0.1f);
        g.answer(no, false);
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        check(near(g.param("t0.p0"), 0.8f), "Refused by the page, it is as the song has it");
        g.mgr.slot("t0.p0")->live->setParam(3, 0.6f);
        std::string text = makeSong({ sineTrack("T", 57, with(a)) }, ",\"id\":\"another\"");
        g.studio.setSong(text);
        g.look();
        std::this_thread::sleep_for(std::chrono::milliseconds(1500)); // (it speaks half a second later at most)
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        const Json heard = g.plugins.all();
        check(heard["states"].size() == 0 || heard["states"][0]["song"].str("") == "another", "What was done to one song is not told as another's");
        check(isStateName(b), "(all of them are kept)");
    }
    { // ---- a full engine
        Follower g;
        g.sing({ Follower::gain("") });
        g.room = 0;
        const std::string set = Follower::gain(",\"params\":[{\"id\":0,\"value\":0.25}]");
        g.sing({ set });
        check(g.told.empty(), "Where the engine has no room for a parameter, it is not taken as told");
        g.room = 9;
        g.look();
        g.look();
        check(g.told.size() == 1, "but told the next time, once");
    }
    { // ---- a song at its bar, with real plug-ins, by ear
        Follower g;
        const auto with = [](const std::string& ref) { return Follower::gain(",\"stateRef\":\"" + ref + "\""); };
        const auto parsed = [&](const std::string& x, const char* id) { return Json::parse(makeSong({ sineTrack("T", 57, x) }, std::string(",\"id\":\"") + id + "\"")); };
        g.sing({ Follower::gain("") });
        const auto first = g.mgr.slot("t0.p0");
        Command play { Command::Play };
        g.run(3);
        g.studio.engine().command(play);
        const double full = rms(g.run(40), 6000);
        const std::string low = g.turned("t0.p0", 0.125f)["stateRef"].str("");
        g.sing({ with(low) });
        g.run(10);
        const double quiet = rms(g.run(40));
        check(full > 0.01 && std::fabs(quiet / full - 0.25) < 0.01, "Turned in its window, the song is heard so (x" + std::to_string(quiet / full) + ")");
        g.sing({ Follower::gain("") });
        g.run(10);
        const double undone = rms(g.run(40));
        check(std::fabs(undone / full - 1) < 0.02, "and undone, as it was (x" + std::to_string(undone / full) + ")");
        const auto turns = [&] { for (int i = 0; i < 60 && g.studio.engine().playingGeneration() != g.studio.songGeneration(); ++i) g.run(10); g.look(); g.wait([&] { return g.plugins.settled(); }); };
        g.studio.replaceSong(parsed(Follower::gain(""), "same"));
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        check(g.mgr.slot("t0.p0@1") == first, "The next song has the same plug-in, set the same: it is the same one");
        turns();
        check(g.mgr.slot("t0.p0@1") == first && !g.mgr.slot("t0.p0") && first->currentState() == PluginState::Live, "and stays open as it takes over");
        g.studio.replaceSong(parsed(with(low), "other"));
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        const auto second = g.mgr.slot("t0.p0@2");
        check(second && second != first && g.studio.engine().playingGeneration() == 1 && near(first->live->getParam(0), 0.5f) && near(second->live->getParam(0), 0.125f), "One that is set otherwise is opened while the last still plays");
        const double still = rms(g.run(20));
        turns();
        g.run(10);
        const double then = rms(g.run(40));
        check(std::fabs(still / full - 1) < 0.03 && std::fabs(then / full - 0.25) < 0.01 && !g.mgr.slot("t0.p0@1"), "Each is heard with its own (x" + std::to_string(still / full) + ", x" + std::to_string(then / full) + ")");
        g.studio.replaceSong(parsed(with(low), "never"));
        g.look();
        g.studio.replaceSong(parsed(Follower::gain(""), "last"));
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        check(!g.mgr.slot("t0.p0@3") && g.mgr.slot("t0.p0@4"), "One that never came to play is let go");
    }
    { // ---- closing while one is being opened
        auto g = std::make_unique<Follower>();
        g->studio.setSong(makeSong({ sineTrack("T", 57, Follower::gain("")) }));
        g->look();
        const bool opening = g->state(0) == "Loading";
        const int64_t t = externalNow();
        g.reset();
        const double ms = double(externalNow() - t) * 1e-6;
        check(opening && ms < 3000, "The app may close while one is being opened (" + std::to_string(ms) + " ms)");
    }
}

// ---- the song played by an engine of its own, as fast as it goes: what comes of it is what is heard when it plays
void renders() {
    Follower f(OfflineRender::block);
    constexpr int B = OfflineRender::block;
    const std::string rack = ",\"extPlugins\":[{\"slot\":0,\"format\":\"CLAP\",\"pluginId\":\"builtin://latency\"},{\"slot\":1,\"format\":\"CLAP\",\"pluginId\":\"builtin://gain\",\"name\":\"GAIN\",\"params\":[{\"id\":0,\"value\":0.3}]}]";
    const std::string lane = ",\"automation\":[{\"id\":\"a1\",\"target\":{\"track\":0,\"param\":\"plugin:1:0\"},\"on\":1,\"points\":[{\"bar\":0,\"val\":0.1},{\"bar\":2,\"val\":0.9}]}]";
    const std::string text = makeSong({ sineTrack("A", 45, rack), sineTrack("B", 57) }, lane);
    f.studio.setSong(text);
    f.look();
    f.wait([&] { return f.plugins.settled(); });
    Engine& e = f.studio.engine();
    f.studio.setTransport(1, 0, 0, 100);
    std::vector<float> stems(size_t(Engine::stemCount) * 2 * B), heard[2], right; // track 0 (left, then in right the other side), and the mix
    e.setStems(stems.data(), B);
    f.run(int(SR) / B + 1);
    e.command({ Command::Play });
    const int64_t bars = 4 * 96000;
    const int pdc = e.pdcDelay(), late = e.latencySamples();
    for (int64_t at = 0; at < bars + late; at += B) {
        const auto mix = f.run(1);
        heard[0].insert(heard[0].end(), stems.begin(), stems.begin() + B);
        right.insert(right.end(), stems.begin() + B, stems.begin() + 2 * B);
        heard[1].insert(heard[1].end(), mix.begin(), mix.end());
    }
    e.setStems(nullptr, 0);

    RenderJob job;
    job.song = Json::parse(text);
    for (int i = 0; i <= 64; ++i) job.times.push_back(i * 0.125);
    job.to = 64;
    job.tail = 10;
    job.all = false;
    job.needs = { 0 };
    job.take = { 0 };
    const RenderLoan loan { f.studio.bank(), f.studio.media(), f.studio.sung.cache };
    std::vector<double> steps;
    RenderMade one = OfflineRender(f.mgr, f.store).run(job, loan, [&](double p) { steps.push_back(p); });
    check(one.error.empty() && one.take && one.take->n >= bars && one.take->n < bars + 4 * SR, "A track is rendered with its plug-ins, to where it is silent (" + std::to_string(one.took) + " s for " + std::to_string(one.seconds) + " s" + (one.error.empty() ? "" : ": " + one.error) + ")");
    if (!one.take) return;
    const auto apart = [&](const std::vector<float>* live, int skip, const Take& t) { // (1000: something in it is no number)
        float most = 0;
        const float* p = nullptr;
        for (long i = 0; i < bars;) {
            const long m = t.run(i, bars - i, p);
            for (long k = 0; k < m; ++k) for (int c = 0; c < 2; ++c) {
                const float d = std::fabs(p[k * 2 + c] - live[c][size_t(skip + i + k)]);
                most = std::isfinite(d) ? std::max(most, d) : 1000.f;
            }
            i += m;
        }
        return most;
    };
    const std::vector<float> sides[2] = { heard[0], right };
    const float off = apart(sides, pdc, *one.take);
    check(pdc == 2 * B + 512 && one.late == pdc, "Each knows how late it is (" + std::to_string(pdc) + ", " + std::to_string(one.late) + ")");
    check(off == 0.f && loudest(heard[0]) > 0.05f, "and it is what is heard when it plays, to the last bit (" + std::to_string(off) + ")");
    check(steps.size() > 20 && std::is_sorted(steps.begin(), steps.end()) && steps.back() <= 1, "It says how far it is");

    // ---- the mix and the stems, as files
    RenderJob out = job;
    out.take.clear();
    out.all = true;
    out.folder = (f.folder / "made").string();
    out.format = "32f";
    const auto file = [](int of, bool adds, const char* name) { RenderJob::File x; x.of = of; x.adds = adds; x.name = name; return x; };
    out.files = { file(RenderJob::File::Mix, false, "Mix.wav"), file(0, true, "Stems/01 A.wav"), file(1, true, "Stems/02 B.wav"), file(2, true, "Stems/03 Nothing.wav"),
                  file(RenderJob::File::BeforeMaster, false, "Stems/Before.wav"), file(RenderJob::File::Rest, true, "Stems/Rest.wav") };
    const RenderMade all = OfflineRender(f.mgr, f.store).run(out, loan);
    const auto read = [](const std::string& path) {
        std::ifstream in(path, std::ios::binary);
        const std::vector<char> b((std::istreambuf_iterator<char>(in)), {});
        std::vector<float> x;
        int ch = 0;
        double rate = 0;
        if (!decodeAudioFile(reinterpret_cast<const uint8_t*>(b.data()), b.size(), x, ch, rate) || ch != 2 || rate != SR) x.clear();
        return x;
    };
    std::vector<std::vector<float>> x;
    for (const auto& w : all.files) x.push_back(read(w.path));
    check(all.error.empty() && x.size() == 4 && all.files[1].name == "Stems/01 A.wav", "The mix and the stems that have something in them are written (" + std::to_string(x.size()) + " files" + (all.error.empty() ? "" : ": " + all.error) + ")");
    if (x.size() == 4) {
        const bool alike = std::all_of(x.begin(), x.end(), [&](const auto& w) { return w.size() == x[0].size() && w.size() >= size_t(bars) * 2; });
        float mix = 0, sum = 0;
        if (alike) for (size_t i = 0; i < x[0].size(); ++i) {
            if (i < size_t(bars) * 2 && i % 2 == 0) mix = std::max(mix, std::fabs(x[0][i] - heard[1][size_t(late) + i / 2]));
            sum = std::max(sum, std::fabs(x[1][i] + x[2][i] - x[3][i]));
        }
        check(alike && mix == 0.f, "The mix is what is heard, to the last bit, and all are the same length (" + std::to_string(mix) + ")");
        check(alike && sum < 1e-5f, "The stems add up to the mix before the master (" + std::to_string(sum) + ")");
    }
    out.format = "16";
    out.tail = 0;
    out.files.resize(1);
    out.files[0].chunk = { 'b', 'e', 'x', 't', 2, 0, 0, 0, 1, 2 };
    const RenderMade small = OfflineRender(f.mgr, f.store).run(out, loan);
    const auto y = small.files.empty() ? std::vector<float>() : read(small.files[0].path);
    float dither = 0;
    if (y.size() == size_t(bars) * 2 && !x.empty()) for (size_t i = 0; i < y.size(); ++i) dither = std::max(dither, std::fabs(y[i] - x[0][i]));
    check(y.size() == size_t(bars) * 2 && dither > 0 && dither < 2.f / 32768, "In 16 bits, with no tail, it is as long as its bars and no further off than its dither (" + std::to_string(dither * 32768) + " steps)");

    // ---- stopped, and gone wrong
    const auto left = [&] { size_t n = 0; for (const auto& p : std::filesystem::recursive_directory_iterator(out.folder)) n += p.path().extension() == ".part" || p.path().filename() == "Never.wav"; return n; };
    out.files[0].name = "Never.wav";
    out.tail = 60;
    {
        OfflineRender r(f.mgr, f.store);
        RenderMade got;
        std::atomic<bool> begun { false };
        std::thread t([&] { got = r.run(out, loan, [&](double) { begun = true; }); });
        f.wait([&] { return begun.load(); });
        const int64_t asked = externalNow();
        r.stop();
        t.join();
        const double ms = double(externalNow() - asked) * 1e-6;
        check(got.stopped && got.error.empty() && got.files.empty() && left() == 0 && ms < 1000, "Stopped, it leaves nothing behind (" + std::to_string(ms) + " ms)");
        check(f.state(0) == "Live" && f.state(1) == "Live", "and what plays is untouched");
    }
    const auto fails = [&](const std::string& plugs) {
        RenderJob bad = out;
        bad.song = Json::parse(makeSong({ sineTrack("A", 45, plugs) }));
        const RenderMade got = OfflineRender(f.mgr, f.store).run(bad, loan);
        return got.files.empty() && !got.take && left() == 0 ? got.error : std::string();
    };
    const std::string crash = fails(Follower::gain(",\"params\":[{\"id\":0,\"value\":1}]", "builtin://crash")), lost = fails(Follower::gain(",\"stateRef\":\"sha256:" + std::string(64, '3') + "\""));
    const std::string none = fails(",\"extPlugins\":[{\"slot\":0,\"format\":\"VST3\",\"pluginId\":\"vst3-0\",\"name\":\"ELSE\"}]");
    check(!crash.empty() && !lost.empty() && !none.empty(), "One whose plug-in crashes, has lost its state or is not here makes nothing, and says why (\"" + crash + "\", \"" + lost + "\", \"" + none + "\")");
    RenderJob placed = out;
    std::string no; // (Mix.wav is there from before, and the one in 16 bits went beside it)
    const std::string alone = placeFiles(placed, out.folder, "Mix", no);
    placed.files.resize(2);
    const std::string whole = placeFiles(placed, out.folder, "../Mix", no);
    check(alone == (std::filesystem::path(out.folder) / "Mix 3.wav").string() && whole == (std::filesystem::path(out.folder) / "Untitled").string() && placed.folder == whole && placed.ownFolder && no.empty(),
          "An export goes beside one that has its name, never over it");
    namespace files = std::filesystem;
    {
        // ---- what goes wrong with files: it is said at once, and nothing is left or written over
        RenderJob two = out;
        two.files = { file(RenderJob::File::Mix, false, "Mix.wav"), file(2, true, "Stems/03 Nothing.wav") };
        two.tail = 0;
        const std::string first = placeFiles(two, out.folder, "Song", no), second = [&] { RenderJob same = two; return placeFiles(same, out.folder, "Song", no); }();
        check(files::is_directory(first) && files::is_directory(second) && first != second, "Two exports of one name have a folder each, though neither has written yet");
        std::ofstream(files::path(first) / "Mix.wav") << "somebody's";
        const RenderMade late = OfflineRender(f.mgr, f.store).run(two, loan);
        std::string text;
        std::getline(std::ifstream(files::path(first) / "Mix.wav"), text);
        check(late.files.size() == 1 && late.files[0].name == "Mix 2.wav" && text == "somebody's" && !files::exists(files::path(first) / "Stems"),
              "A file that appears meanwhile is not written over, and a folder with nothing in it goes (" + late.error + ")");
        RenderJob gone = two;
        gone.folder = second;
        gone.ownFolder = true;
        gone.song = Json::parse(makeSong({ sineTrack("A", 45, Follower::gain("", "builtin://nobody")) }));
        check(!OfflineRender(f.mgr, f.store).run(gone, loan).error.empty() && !files::exists(second), "One that fails leaves no folder: the next has its name");
        const files::path shut = files::path(out.folder) / "Shut";
        files::create_directory(shut);
        files::permissions(shut, files::perms::owner_read | files::perms::owner_exec);
        RenderJob closed = two;
        closed.folder = shut.string();
        closed.ownFolder = false;
        closed.files = { file(2, true, "03 Nothing.wav") };
        const auto began = externalNow();
        const RenderMade refused = OfflineRender(f.mgr, f.store).run(closed, loan);
        closed.files.push_back(file(RenderJob::File::Mix, false, "Mix.wav"));
        const std::string nowhere = placeFiles(closed, shut.string(), "Song", no);
        files::permissions(shut, files::perms::owner_all);
        check(!refused.error.empty() && nowhere.empty() && !no.empty(), "A folder that may not be written in is said to be so, though all in it would be silent (\"" + refused.error + "\", \"" + no + "\", " + std::to_string(double(externalNow() - began) * 1e-9) + " s)");
        RenderJob big = out;
        big.take = { 0 };
        big.files.clear();
        RenderLoan full = loan;
        full.room = 1000;
        check(!OfflineRender(f.mgr, f.store).run(big, full).error.empty(), "A take there is no room for is not begun");
        big.take.clear();
        big.files = { file(RenderJob::File::Mix, false, "Long.wav") };
        big.format = "32f";
        big.times.clear();
        for (int i = 0; i <= 64; ++i) big.times.push_back(i * 200.0);
        const std::string tooLong = OfflineRender(f.mgr, f.store).run(big, loan).error;
        check(!tooLong.empty() && left() == 0, "nor a file longer than a WAV can be (\"" + tooLong + "\")");
        for (const std::string bad : { std::string("a:b.wav"), std::string("a\nb.wav"), std::string(240, 'a') + ".wav" }) {
            big.files[0].name = bad;
            check(!OfflineRender(f.mgr, f.store).run(big, loan).error.empty(), "A name a disk would refuse is refused (" + std::to_string(bad.size()) + " letters)");
        }
    }
    out.files[0].name = "../Out.wav";
    check(!OfflineRender(f.mgr, f.store).run(out, loan).error.empty(), "Nothing is written outside its folder");
}

// ---- a knob turned a moment before the song is rendered or saved; and states that came from elsewhere
void lastMoment() {
    Follower f;
    f.sing({ Follower::gain(""), Follower::gain("") });
    bool handled = false;
    const auto ask = [&] { return f.plugins.callBridge("host.collectStates", Json::array(), handled); };
    check(ask()["states"].size() == 0 && handled && !ask().has("why"), "Where nobody touched a thing there is nothing to collect");
    f.mgr.slot("t0.p0")->live->setParam(3, 0.8f);
    f.mgr.slot("t1.p0")->live->setParam(3, 0.1f);
    const int64_t t = externalNow();
    const Json got = ask();
    const double ms = double(externalNow() - t) * 1e-6;
    std::vector<uint8_t> x, y;
    const bool kept = got["states"].size() == 2 && f.store.get(got["states"][0]["stateRef"].str(""), x) && f.store.get(got["states"][1]["stateRef"].str(""), y);
    float a = 0, b = 0;
    if (kept) { std::memcpy(&a, x.data(), 4); std::memcpy(&b, y.data(), 4); }
    check(kept && std::fabs(a - 1.6f) < 1e-4f && std::fabs(b - 0.2f) < 1e-4f && ms < 400, "What was turned just now is there when it is asked for, from both (" + std::to_string(ms) + " ms)");
    f.mgr.slot("t0.p0")->live->setParam(0, 0.5f);
    check(ask()["states"].size() == 2 && ask()["states"][0]["stateRef"].str("") == got["states"][0]["stateRef"].str("-"), "A setting that the song moved is no hand's");
    // ---- one that does not say what was done in its window: what it is set to is looked at whenever somebody asks
    const auto of = [&](const Json& all, int t) { for (const auto& x : all["states"].items()) if (x["t"].integer(-1) == t) return x["stateRef"].str(""); return std::string(); };
    std::string why;
    f.mgr.slot("t0.p0")->live->openWindow("", true, why);
    const std::string before = of(ask(), 0);
    f.mgr.slot("t0.p0")->live->setParam(8, 0.3f);
    const std::string after = of(ask(), 0);
    float is = 0;
    if (f.store.get(after, x)) std::memcpy(&is, x.data(), 4);
    check(before == got["states"][0]["stateRef"].str("-") && after != before && std::fabs(is - 0.6f) < 1e-4f, "What a plug-in does not say was done in its window is found when the song is saved (" + std::to_string(is) + ")");
    check(of(ask(), 0) == after, "once");
    f.mgr.slot("t1.p0")->live->setParam(4, 1.f);
    check(ask()["why"].str("").find("did not say") != std::string::npos, "One that says nothing of itself is no success (\"" + ask()["why"].str("") + "\")");
    static_assert(bytesInBase64((kMaxState + 2) / 3 * 4, 1) == kMaxState, "as large as one may be");
    check(bytesInBase64(4, 0) == 3 && bytesInBase64(4, 2) == 1 && bytesInBase64(0, 0) == 0, "The signs at the end of a state are no bytes of it");
    // ---- from elsewhere
    StateStore none; // (no folder: as where it cannot be written)
    std::vector<uint8_t> back;
    const std::string ref = stateName({ 7, 8 });
    check(none.put({ 7, 8 }).empty() && !none.take(ref, { 9 }) && none.take(ref, { 7, 8 }) && none.get(ref, back) && back == std::vector<uint8_t> { 7, 8 }, "A state that cannot be kept is held, and a false one is not");
    const std::string plug = "{\"stateRef\":\"" + ref + "\"}";
    const auto named = statesNamed(Json::parse("{\"tracks\":[{\"extPlugins\":[" + plug + ",{\"stateRef\":\"x\"},{}]},{},{\"extPlugins\":[" + plug + "]}]}"));
    check(named == std::vector<std::string> { ref }, "A song's states, each once");
}

// ---- what a hand did is not lost, nor taken for another song's; and a state that is given is not played over by what came before it
void nothingLost() {
    const auto near = [](float a, float b) { return std::fabs(a - b) < 1e-3f; };
    const auto with = [](const std::string& ref, const std::string& more = "") { return Follower::gain((ref.empty() ? "" : ",\"stateRef\":\"" + ref + "\"") + more); };
    const auto ask = [](Follower& g, const char* cmd) { bool handled = false; return g.plugins.callBridge(cmd, Json::array(), handled); };
    {
        Follower g;
        g.sing({ with("") });
        const auto live = g.mgr.slot("t0.p0")->live;
        live->setParam(4, 1);
        live->setParam(3, 0.8f);
        const Json got = ask(g, "host.collectStates");
        check(got["states"].size() == 0 && got["why"].str("").size() > 0, "One that does not say what it is set to is not taken to have said it (\"" + got["why"].str("") + "\")");
        live->setParam(4, 0);
        Json news;
        check(g.wait([&] { g.look(); news = g.plugins.news(); return news["states"].size() > 0; }), "and is asked again until it does");
    }
    {
        Follower g;
        g.sing({ with("") });
        g.store.setFolder("/dev/null/nowhere");
        g.mgr.slot("t0.p0")->live->setParam(3, 0.8f);
        check(ask(g, "host.collectStates")["why"].str("").size() > 0, "The first state of a song that cannot be kept is said to be so");
    }
    {
        Follower g;
        const auto old = with("", ",\"params\":[{\"id\":1,\"value\":0.001}]"), both = with("", ",\"params\":[{\"id\":1,\"value\":0.001},{\"id\":0,\"value\":0.4}]");
        g.sing({ old });
        std::this_thread::sleep_for(std::chrono::milliseconds(600));
        const auto live = g.mgr.slot("t0.p0")->live;
        live->setParam(3, 0.8f);
        Json news;
        std::string ref;
        g.wait([&] { g.look(); ref = g.plugins.all()["states"][0]["stateRef"].str(""); return !ref.empty(); });
        g.sing({ both }); // (the page has not heard of the state yet, and turns another setting)
        live->setParam(0, 0.4f); // (as the engine does)
        news = g.plugins.news()["states"][0];
        const Json& p = news["params"];
        check(p.size() == 2 && p[size_t(0)][size_t(0)].integer(-1) == 1 && p[size_t(0)][size_t(2)].integer(-1) == 0 && p[size_t(1)][size_t(0)].integer(-1) == 0 && p[size_t(1)][size_t(2)].integer(-1) == 1,
              "What is told of a window says which settings were turned since: " + p.dump());
        g.told.clear();
        g.sing({ with(ref, ",\"params\":[{\"id\":0,\"value\":0.3}]") });
        check(g.told.size() == 1 && near(std::get<3>(g.told[0]), 0.3f), "and one that the page turned meanwhile is told, over that state");
    }
    { // ---- turned in the song, and turned back in the window: that is the very state that the song names, and the song's own setting is to go
        Follower g;
        g.sing({ with("") });
        const Json first = g.turned("t0.p0", 0.8f);
        const std::string ref = first["stateRef"].str("");
        g.answer(first, true);
        g.sing({ with(ref) });
        const std::string set = ",\"params\":[{\"id\":0,\"value\":0.25}]";
        g.sing({ with(ref, set) });
        const auto live = g.mgr.slot("t0.p0")->live;
        live->setParam(0, 0.25f); // (as the engine does)
        std::this_thread::sleep_for(std::chrono::milliseconds(600));
        live->setParam(3, 0.8f);
        Json got;
        g.wait([&] { g.look(); got = ask(g, "host.collectStates"); return got["states"].size() > 0; }, 200);
        check(got["states"].size() == 1 && got["states"][0]["stateRef"].str("") == ref && got["states"][0]["before"][size_t(0)].str("") == ref, "Turned back in its window to the state that the song names: the page is told all the same");
        g.sing({ with(ref, set) });
        check(near(g.param("t0.p0"), 0.8f), "and the song's old setting is not put over it meanwhile");
        g.answer(got["states"][0], true);
        g.sing({ with(ref) });
        check(near(g.param("t0.p0"), 0.8f) && ask(g, "host.collectStates")["states"].size() == 0, "Once the song has it no more, all agree");
        g.sing({ with(ref, set) });
        check(g.wait([&] { g.look(); return near(g.param("t0.p0"), 0.25f) || !g.told.empty(); }), "and undone, it is the song's setting again");
    }
    { // ---- the whole way of a setting that a hand turned in the song: the engine's queue, the line, the worker
        Follower g;
        g.plugins.tell = [&](int t, int k, uint32_t id, float v) { Command c { Command::PluginParam }; c.a = t; c.b = k; c.u = id; c.x = v; return g.studio.command(c); };
        g.sing({ with("") });
        g.run(3);
        g.sing({ with("", ",\"params\":[{\"id\":0,\"value\":0.25}]") });
        g.run(3);
        check(near(g.param("t0.p0"), 0.25f), "A setting turned in the song comes to the plug-in with a block (" + std::to_string(g.param("t0.p0")) + ")");
    }
    { // ---- another song, a moment after something was turned in a window
        Follower g;
        g.sing({ with("") });
        std::string no;
        g.mgr.slot("t0.p0")->live->openWindow("", true, no);
        g.mgr.slot("t0.p0")->live->setParam(3, 0.6f);
        g.studio.setSong(makeSong({ sineTrack("T", 57, with("")) }, ",\"id\":\"another\""));
        g.look();
        std::this_thread::sleep_for(std::chrono::milliseconds(1500));
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        check(g.plugins.all()["states"].size() == 0 && near(g.param("t0.p0"), 0.5f), "What a hand did to one song a moment ago is not in the next (" + std::to_string(g.param("t0.p0")) + ")");
    }
    { // ---- one that is slow to open, for a song that never came to play
        Follower g;
        const auto song = [&](const char* id, const char* plugin) { return Json::parse(makeSong({ sineTrack("T", 57, Follower::gain("", plugin)) }, std::string(",\"id\":\"") + id + "\"")); };
        g.sing({ "" });
        g.studio.engine().command({ Command::Play });
        g.run(3);
        g.studio.replaceSong(song("slow", "builtin://slow"));
        g.look();
        std::this_thread::sleep_for(std::chrono::milliseconds(200));
        g.studio.replaceSong(song("last", "builtin://gain"));
        g.look();
        g.wait([&] { return g.plugins.settled(); });
        std::this_thread::sleep_for(std::chrono::milliseconds(1000));
        for (int i = 0; i < 60 && g.studio.engine().playingGeneration() != g.studio.songGeneration(); ++i) g.run(10);
        const auto s = g.studio.engine().externalSlot(0, 0);
        check(g.studio.engine().playingGeneration() == 2 && s && s->live && s->spec.pluginId == "builtin://gain", "One that opens too late does not take the place of the song that plays");
    }
    {
        Follower g;
        g.sing({ Follower::gain("", "builtin://stillborn") });
        const Json one = g.plugins.all()["slots"][0];
        check(one["state"].str("") == "Crashed" && !one["error"].str("").empty(), "One that crashes as it opens has crashed, and is not missing (" + one.dump() + ")");
    }
    { // ---- a state given while blocks wait to be played
        PluginSlotSpec spec;
        spec.format = PluginFormat::CLAP;
        spec.pluginId = "builtin://gain";
        SandboxClientInstance p(S88_WORKER_PATH, spec);
        p.startAndLoad();
        p.prepare(SR, BLOCK);
        std::vector<uint8_t> bytes;
        p.getState(bytes);
        p.setParam(5, 0.3f);
        std::vector<float> x(BLOCK), y(BLOCK);
        ExternalParamEvent e { 0, 0, 0.1f };
        for (int i = 0; i < 3; ++i) {
            ExternalBlock b;
            b.in[0] = b.in[1] = x.data(); b.out[0] = b.out[1] = y.data(); b.frames = 64;
            b.params = &e; b.numParams = 1;
            p.process(b);
        }
        std::this_thread::sleep_for(std::chrono::milliseconds(10));
        const bool took = p.setState(bytes);
        for (int i = 0; i < 1000 && !p.idle(); ++i) std::this_thread::sleep_for(std::chrono::milliseconds(1));
        check(took && p.idle() && near(p.getParam(0), 0.5f), "A state it is given is not undone by blocks from before (" + std::to_string(p.getParam(0)) + ")");
    }
    { // ---- a line of automation that stands still says its value again once a state was given
        const std::string lane = ",\"automation\":[{\"id\":\"a1\",\"target\":{\"track\":0,\"param\":\"plugin:0:0\"},\"on\":1,\"points\":[{\"bar\":0,\"val\":0.9}]}]";
        Follower g;
        const auto sing = [&](const std::string& x) { g.studio.setSong(makeSong({ sineTrack("T", 57, x) }, lane)); g.look(); g.wait([&] { return g.plugins.settled(); }); };
        std::vector<uint8_t> bytes;
        g.sing({ with("") });
        g.mgr.slot("t0.p0")->live->getState(bytes);
        const std::string ref = g.store.put(bytes);
        g.studio.setTransport(1, 0, 0, 100);
        g.run(3);
        g.studio.engine().command({ Command::Play });
        sing(with(""));
        g.run(20);
        const float before = g.param("t0.p0");
        sing(with(ref, ",\"params\":[{\"id\":1,\"value\":0}]"));
        sing(with(ref));
        g.run(20);
        check(near(before, 0.9f) && near(g.param("t0.p0"), 0.9f), "Given a state, one is told again where its lines have it (" + std::to_string(g.param("t0.p0")) + ")");
    }
    { // ---- one that hangs, and then nobody asks it for anything
        PluginSlotSpec spec;
        spec.format = PluginFormat::CLAP;
        spec.pluginId = "builtin://hang";
        SandboxClientInstance p(S88_WORKER_PATH, spec);
        p.startAndLoad();
        p.prepare(SR, BLOCK);
        std::vector<float> x(64), y(64);
        ExternalParamEvent e { 0, 0, 1.f };
        ExternalBlock b;
        b.in[0] = b.in[1] = x.data(); b.out[0] = b.out[1] = y.data(); b.frames = 64;
        b.params = &e; b.numParams = 1;
        p.process(b);
        const auto from = externalNow();
        while (p.health() == PluginState::Live && externalNow() - from < 6000000000) std::this_thread::sleep_for(std::chrono::milliseconds(20));
        check(p.health() == PluginState::Crashed && !p.trouble().empty(), "One that hangs is found out though nothing plays any more (" + std::to_string(double(externalNow() - from) * 1e-9) + " s, \"" + p.trouble() + "\")");
    }
    { // ---- a take with what is no sound in it, and one whose parts moved
        Follower f(OfflineRender::block);
        RenderJob job;
        for (int i = 0; i <= 64; ++i) job.times.push_back(i * 0.125);
        job.to = 64;
        job.take = { 0 };
        job.needs = { 0 };
        const RenderLoan loan { f.studio.bank(), f.studio.media(), f.studio.sung.cache };
        const auto made = [&](const std::string& plug, const std::string& more) { job.song = Json::parse(makeSong({ sineTrack("A", 45, plug), sineTrack("B", 57) }, more)); return OfflineRender(f.mgr, f.store).run(job, loan); };
        const RenderMade nan = made(with("", ",\"params\":[{\"id\":6,\"value\":1}]"), "");
        check(!nan.take && !nan.error.empty(), "What is no number does not become a take (\"" + nan.error + "\")");
        const RenderMade moved = made(with(""), ",\"automation\":[{\"id\":\"a1\",\"target\":{\"track\":0,\"param\":\"plugin:0:1\"},\"on\":1,\"points\":[{\"bar\":0,\"val\":0},{\"bar\":1,\"val\":0.02},{\"bar\":2,\"val\":0}]}]");
        check(!moved.take && !moved.error.empty(), "Nor one whose plug-in was late by turns, though it was as late at the end as before (\"" + moved.error + "\")");
    }
}

} // namespace

// ---- nobody is left behind. This program again, as an app of its own: it opens a plug-in, says that it goes, and goes. Its worker
// writes where it writes, so the end of that file is the end of both: nobody has to know which process it was
int asApp(const std::string& how) {
    PluginSlotSpec spec;
    spec.format = PluginFormat::CLAP;
    spec.pluginId = how == "dies" ? "builtin://hang" : "builtin://gain";
    auto app = std::make_unique<SandboxClientInstance>(S88_WORKER_PATH, spec);
    if (!app->startAndLoad()) return 1;
    app->prepare(SR, BLOCK);
    if (how == "dies") { // (as in a crash, and its plug-in never comes back from a block)
        app->setParam(0, 1.f);
        std::vector<float> x(BLOCK);
        ExternalBlock b;
        b.in[0] = b.in[1] = b.out[0] = b.out[1] = x.data();
        b.frames = BLOCK;
        app->process(b);
    } else app->setParam(7, 1.f); // (it stops: it hears nothing any more, not that it is to go, nor that the app has gone)
    std::this_thread::sleep_for(std::chrono::milliseconds(250));
    std::puts("going");
    std::fflush(stdout);
    if (how == "dies") std::_Exit(1);
    app.reset();
    return 0;
}

void nobodyLeft(const std::string& self) {
    for (const std::string how : { "dies", "quits" }) {
        FILE* const p = ::popen(("'" + self + "' --app " + how).c_str(), "r");
        if (p == nullptr) { check(false, "The app starts"); continue; }
        char word[16] = {};
        const bool went = std::fgets(word, sizeof word, p) != nullptr && std::string(word) == "going\n";
        const auto from = std::chrono::steady_clock::now();
        const auto ms = [&] { return int(std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - from).count()); };
        bool over = false;
        while (!over && ms() < 5000) {
            pollfd f { ::fileno(p), POLLIN, 0 };
            if (::poll(&f, 1, 100) > 0) over = ::read(f.fd, word, sizeof word) <= 0;
        }
        check(went && over && ms() < 3000, "The app " + how + " while its worker hangs: " + std::to_string(ms()) + " ms later that is gone too");
        ::pclose(p);
    }
}

// ---- switched off, as it is until somebody says otherwise: whatever is asked, no process is begun; and a song keeps its states
void switchedOff() {
    check(!hostingAllowed(), "Other makers' plug-ins are off until somebody says otherwise");
    Follower f;
    const std::vector<uint8_t> bytes { 1, 2, 3 };
    const std::string ref = f.store.put(bytes), plug = Follower::gain(",\"stateRef\":\"" + ref + "\"");
    f.studio.setSong(makeSong({ sineTrack("T", 57, plug) }));
    for (int i = 0; i < 10; ++i) { f.look(); std::this_thread::sleep_for(std::chrono::milliseconds(10)); }
    std::string err;
    PluginSlotSpec spec;
    spec.format = PluginFormat::CLAP;
    spec.pluginId = "builtin://gain";
    const auto slot = f.mgr.loadSlot("t0.p1", spec, SR, BLOCK, &err);
    f.mgr.scan({ { std::filesystem::path(S88_WORKER_PATH).parent_path().string() }, true, {}, true });
    scanOne({ S88_WORKER_PATH, "x", "", { "--scan", "x" } }, 1000);
    f.mgr.reloadSlot("t0.p1", SR, BLOCK);
    f.plugins.again(0, 0);
    RenderJob job;
    job.song = Json::parse(makeSong({ sineTrack("T", 57, plug) }));
    for (int i = 0; i <= 64; ++i) job.times.push_back(i * 0.125);
    job.to = 64;
    job.take = { 0 };
    const RenderMade made = OfflineRender(f.mgr, f.store).run(job, {});
    check(slot->live == nullptr && !err.empty() && !made.error.empty() && workersStarted() == 0, "Off, no song, scan, reload or render begins a process (" + err + ")");
    int open = 0;
    for (const char* cmd : { "host.follow", "host.slots", "host.collectStates", "host.params", "host.param", "host.openEditor", "host.closeEditor", "host.reloadPlugin", "host.tookStates",
             "host.scanPlugins", "host.listPlugins", "host.loadPlugin", "host.unloadPlugin", "host.render", "host.statesIn", "host.statesOut", "host.statesHere", "host.something" }) open += PluginHostManager::answers(cmd);
    check(open == 0, "and the page is answered nothing");
    // ---- the engine of whoever has not said that it hosts: a song that names an instrument and a late effect sounds as if it did not
    const auto play = [&](const std::string& more, const std::string& lane, bool hosting) {
        Desk d(makeSong({ sineTrack("A", 60, more) }, lane), BLOCK, hosting);
        d.e().setExternalSlot(0, 0, slotOf(std::make_shared<Probe>(true, 700), "probe"));
        d.play();
        const auto out = d.run(80);
        return std::make_tuple(out, d.e().pdcDelay(), d.e().externalSlot(0, 0) != nullptr);
    };
    const std::string lane = ",\"automation\":[{\"id\":\"a1\",\"target\":{\"track\":0,\"param\":\"plugin:0:0\"},\"on\":1,\"points\":[{\"bar\":0,\"val\":0.9}]}]";
    const auto [plain, none, no] = play("", "", false);
    const auto [off, late, there] = play(::plug("probe", true), lane, false);
    const auto [on, later, here] = play(::plug("probe", true), lane, true);
    check(loudest(plain) > 0.01f && off == plain && late == none && !there && !no, "Off, a track with a hosted instrument plays its own, to the sample, no later, and no slot is taken");
    check(on != plain && later >= 700 && here, "which on it does not (" + std::to_string(later) + ")");
}

// ---- a process is known by the number that we gave it, and only while it is ours
void owned() {
    int st = 0;
    const int w = startWorker("/bin/sleep", { "30" }, {});
    const int pid = pidOfWorker(w);
    bool one = w >= 1 && pid > 1 && w != pid && waitWorker(w, st) == 0 && !workerGone(w);
    for (const int none : { noWorker, 0, w + 1, pid }) one = one && !killWorker(none) && !workerGone(none) && waitWorker(none, st) == -1;
    check(one && waitWorker(w, st) == 0, "Nobody is ended who was not begun here, whatever number is given");
    one = killWorker(w);
    for (int i = 0; i < 500 && waitWorker(w, st) == 0; ++i) std::this_thread::sleep_for(std::chrono::milliseconds(2));
    check(one && workerGone(w) && pidOfWorker(w) == -1 && !killWorker(w) && waitWorker(w, st) == -1, "and one that has been waited for has no process any more, and is sent nothing");
    // (several who end it and wait for it at once: one of them has it)
    const int x = startWorker("/bin/sleep", { "30" }, {});
    std::atomic<int> had { 0 };
    std::vector<std::thread> all;
    for (int i = 0; i < 4; ++i) all.emplace_back([&] { while (!workerGone(x)) { int s = 0; killWorker(x); had += waitWorker(x, s) == 1; } });
    for (auto& t : all) t.join();
    check(had == 1, "Four at once: it is waited for once");
}

int main(int argc, char** argv) {
    if (argc > 2 && std::string(argv[1]) == "--app") { allowHosting(true); return asApp(argv[2]); }
    switchedOff();
    allowHosting(true);
    check(PluginHostManager::answers("host.follow") && !PluginHostManager::answers("host.loadPlugin"), "On, the page is answered, but for what it is not to ask");
    owned();
    nobodyLeft(argv[0]);
    // ------------------------------------------------------------------ 1. DAG level plan & bit-identity
    {
        DagLevelPlan plan = DagLevelPlan::build(4, { { 0, 2 }, { 1, 2 }, { 2, 3 } });
        check(!plan.hasCycle && plan.levels.size() == 3 && plan.levels[0].size() == 2 && plan.levels[1].size() == 1 && plan.levels[2].size() == 1,
              "DAG topological level plan orders independent tracks in parallel");
        DagLevelPlan cyc = DagLevelPlan::build(2, { { 0, 1 }, { 1, 0 } });
        check(cyc.hasCycle && cyc.levels.size() == 1 && cyc.levels[0].size() == 2,
              "DAG cycle detection falls back cleanly without deadlock");

        const std::string js = makeSong({
            sineTrack("T1", 48), sineTrack("T2", 52), sineTrack("T3", 55), sineTrack("T4", 60),
            sineTrack("T5", 64), sineTrack("T6", 67), sineTrack("T7", 72), sineTrack("T8", 76)
        });
        auto renderWith = [&](bool parallel) {
            Studio studio;
            studio.prepare(SR, BLOCK);
            studio.setSong(js);
            studio.setTransport(0, 0, 0, 100);
            Engine& e = studio.engine();
            e.setParallelTracks(parallel, parallel ? 4 : 0);
            std::vector<float> L(BLOCK), R(BLOCK), outL, outR;
            e.process(L.data(), R.data(), nullptr, BLOCK);
            e.command({ Command::Play });
            for (int b = 0; b < 40; ++b) {
                e.process(L.data(), R.data(), nullptr, BLOCK);
                outL.insert(outL.end(), L.begin(), L.end());
                outR.insert(outR.end(), R.begin(), R.end());
            }
            return std::make_pair(outL, outR);
        };
        const auto single = renderWith(false);
        const auto multi = renderWith(true);
        const bool bitIdentical = (single.first.size() == multi.first.size()) &&
                                  (std::memcmp(single.first.data(), multi.first.data(), single.first.size() * sizeof(float)) == 0) &&
                                  (std::memcmp(single.second.data(), multi.second.data(), single.second.size() * sizeof(float)) == 0);
        check(bitIdentical && rms(single.first) > 0.01,
              "Multithreaded DAG track render is bit-identical to single-threaded");
    }

    // ------------------------------------------------------------------ 2. Full-graph PDC_CAP = 65536 + Low Latency Mode
    {
        check(PDC_CAP == 65536, "PDC_CAP expanded to 65536 samples (1.36 s @ 48 kHz)");
        constexpr int LONG_LAT = 24000; // > old 16384 limit!
        const std::string js = makeSong({ sineTrack("A", 45, ",\"phase\":1"), sineTrack("BLOCK", 45) });
        Studio studio;
        studio.prepare(SR, BLOCK);
        studio.setSong(js);
        studio.setTransport(0, 0, 0, 100);
        Engine& e = studio.engine();
        std::vector<float> L(BLOCK), R(BLOCK);
        std::vector<std::vector<float>> tb(2 * numTracks, std::vector<float>(BLOCK));
        float* to[2 * numTracks];
        for (int c = 0; c < 2 * numTracks; ++c) to[c] = tb[size_t(c)].data();
        e.process(L.data(), R.data(), to, BLOCK);
        e.testLatency(0, 0, LONG_LAT);
        for (int b = 0; b < 3; ++b) { e.process(L.data(), R.data(), to, BLOCK); studio.idle(); }
        e.command({ Command::Play });
        std::vector<float> outL, refL;
        for (int b = 0; b < 140; ++b) {
            e.process(L.data(), R.data(), to, BLOCK);
            outL.insert(outL.end(), L.begin(), L.end());
            for (int i = 0; i < BLOCK; ++i) refL.push_back(tb[2][size_t(i)] + tb[3][size_t(i)]);
        }
        const size_t from = size_t(LONG_LAT + 4096);
        const double cancel = db(rms(outL, from)) - db(rms(refL, from) * 0.5);
        check(e.pdcDelay() == LONG_LAT && cancel < -100.0,
              "PDC aligns 24000-sample latency beyond old 16384 cap (cancel " + std::to_string(cancel) + " dB)");

        // Low Latency Mode: arm track 0 with 24000-sample latency (500 ms) and 5 ms limit -> bypassed!
        Studio llStudio;
        llStudio.prepare(SR, BLOCK);
        llStudio.setSong(makeSong({ sineTrack("A", 45, ",\"arm\":1"), sineTrack("BLOCK", 45) }));
        Engine& le = llStudio.engine();
        le.setLowLatencyMode(true, 5.0);
        le.process(L.data(), R.data(), nullptr, BLOCK);
        le.testLatency(0, 0, LONG_LAT);
        for (int b = 0; b < 4; ++b) le.process(L.data(), R.data(), nullptr, BLOCK);
        const Status lst = le.status();
        check(lst.lowLatencyOn && lst.lowLatencyBypassed[0][0] == 1 && lst.pdcTotal == 0,
              "Low Latency Mode bypasses high-latency insert on armed track");
    }

    // ------------------------------------------------------------------ 3. IoMatrix + Latency Ping
    {
        IoMatrixConfig io = IoMatrixConfig::defaultConfig();
        io.inputChannels = 32;
        io.outputChannels = 32;
        io.inputBuses.push_back({ "vox", "Vocals 3", 2, BusWidth::Mono, true });
        io.outputBuses.push_back({ "ext", "Ext HW 7-8", 6, BusWidth::Stereo, true });
        io.tracks[0].inputBus = 1;
        io.tracks[0].outputBus = 3;
        io.tracks[0].arm = true;
        io.tracks[0].monitor = MonitorMode::Auto;
        io.tracks[0].cueSend[0] = 0.75f;
        io.tracks[0].cuePre[0] = true;
        io.lowLatencyActive = true;
        io.lowLatencyLimitMs = 4.0;
        io.midiPorts.push_back({ "m1", "Studio Keys", true, true, true, true, true, 0, -2, 0, 14, 48 });
        std::string why;
        check(io.validate(&why) && io.armedCount() == 1, "IoMatrix validates multi-bus 32ch config");

        const Json j = ioMatrixToJson(io);
        const IoMatrixConfig rt = ioMatrixFromJson(j);
        check(rt.inputBuses.size() == 2 && rt.inputBuses[1].name == "Vocals 3" &&
              rt.outputBuses.size() == 4 && rt.tracks[0].arm &&
              std::fabs(rt.tracks[0].cueSend[0] - 0.75f) < 1e-5f &&
              rt.midiPorts.size() == 1 && rt.midiPorts[0].mpe && rt.midiPorts[0].offsetMs == -2,
              "IoMatrix JSON round-trip preserves buses, arm, cues, and MIDI/MPE routing");

        // Direct monitoring & Cue A mix
        std::vector<float> in2(64, 0.4f);
        const float* physIn[4] = { nullptr, nullptr, in2.data(), nullptr };
        std::vector<float> mL(64, 0.f), mR(64, 0.f);
        applyDirectMonitor(physIn, 4, io, 0, false, true, mL.data(), mR.data(), 64, false);
        check(std::fabs(mL[0] - 0.4f) < 1e-6f && std::fabs(mR[0] - 0.4f) < 1e-6f,
              "Direct monitoring AUTO feeds armed mono bus when stopped");
        std::vector<float> cAL(64), cAR(64), cBL(64), cBR(64);
        const float* tLs[1] = { mL.data() };
        const float* tRs[1] = { mR.data() };
        const float gains[1] = { 0.5f };
        float* cueL[kMaxCueBuses] = { cAL.data(), cBL.data() };
        float* cueR[kMaxCueBuses] = { cAR.data(), cBR.data() };
        mixCueBuses(tLs, tRs, gains, 1, io, cueL, cueR, 64);
        check(std::fabs(cAL[0] - 0.3f) < 1e-6f && std::fabs(cBL[0]) < 1e-6f,
              "Cue A pre-fader send mixes independently of track fader");

        // Hardware Insert impulse Latency Ping
        constexpr int PING_LAT = 373;
        std::vector<float> pingBuf(1024, 0.f);
        pingBuf[PING_LAT] = 0.85f;
        check(PingCalibrator::measureImpulseLatency(pingBuf.data(), int(pingBuf.size())) == PING_LAT,
              "PingCalibrator one-shot measures exact hardware loopback latency");

        PingCalibrator cal;
        cal.start(2048, 0.1f);
        std::vector<float> txL(128), txR(128), rxL(128), rxR(128);
        bool done = false;
        int measured = -1;
        for (int b = 0; b < 10 && !done; ++b) {
            cal.emit(txL.data(), txR.data(), 128);
            std::fill(rxL.begin(), rxL.end(), 0.f);
            std::fill(rxR.begin(), rxR.end(), 0.f);
            const int local = PING_LAT - b * 128;
            if (local >= 0 && local < 128) rxL[size_t(local)] = 0.9f;
            done = cal.feed(rxL.data(), rxR.data(), 128, measured);
        }
        check(done && measured == PING_LAT,
              "PingCalibrator streaming block-by-block measures exact latency (" + std::to_string(measured) + ")");
    }

    // ------------------------------------------------------------------ 4. Hosted plug-ins in the engine
    hostedInEngine();
    inTime();

    songsPlugins();
    renders();
    lastMoment();
    nothingLost();
    theList();
    consent();
    takeStays();
    backAgain();

    // ------------------------------------------------------------------ 5. Out-of-process s88-plugin-worker IPC
    {
        const std::string regFile = (std::filesystem::temp_directory_path() / "s88host_test_plugins.json").string();
        std::filesystem::remove(regFile);

        PluginHostManager mgr(regFile);
        mgr.setWorkerPath(S88_WORKER_PATH);

        // 5a. Gain audio round-trip + state serialization
        PluginSlotSpec gainSpec;
        gainSpec.pluginId = "builtin://gain";
        gainSpec.name = "Sandbox Gain";
        gainSpec.format = PluginFormat::CLAP;
        std::string err;
        auto gainSlot = mgr.loadSlot("t0.i0", gainSpec, SR, BLOCK, &err);
        check(gainSlot && gainSlot->live && gainSlot->currentState() == PluginState::Live,
              "Out-of-process s88-plugin-worker loads builtin://gain (" + err + ")");
        // sound in, then silence, and what comes out from the first sample on: the first block's worth of it is the way there
        const auto through = [](ExternalPluginInstance& p, const std::vector<float>& l, const std::vector<float>& r, std::vector<float>& ol, std::vector<float>& or_, int blocks) {
            const std::vector<float> none(l.size(), 0.f);
            std::vector<float> x(l.size()), y(l.size());
            bool all = true;
            for (int k = 0; k < blocks; ++k) {
                ExternalBlock b;
                b.in[0] = k == 0 ? l.data() : none.data(); b.in[1] = k == 0 ? r.data() : none.data();
                b.out[0] = x.data(); b.out[1] = y.data();
                b.frames = int(l.size());
                all = p.process(b) && all;
                ol.insert(ol.end(), x.begin(), x.end());
                or_.insert(or_.end(), y.begin(), y.end());
                for (int i = 0; i < 2000 && !static_cast<SandboxClientInstance&>(p).idle(); ++i) std::this_thread::sleep_for(std::chrono::milliseconds(1));
            }
            return all;
        };
        if (gainSlot && gainSlot->live) {
            gainSlot->live->setParam(0, 0.25f); // 0.5x gain
            for (const int n : { 128, 100, 256 }) { // (BLOCK is the longest: each is heard just that much later, whatever its own length)
                std::vector<float> inL(size_t(n), 0.8f), inR(size_t(n), -0.4f), outL, outR;
                const bool came = through(*gainSlot->live, inL, inR, outL, outR, BLOCK / n + 3);
                bool right = came;
                for (size_t i = 0; right && i < outL.size(); ++i) {
                    const bool in = i >= size_t(BLOCK) && i < size_t(BLOCK + n);
                    right = std::fabs(outL[i] - (in ? 0.4f : 0.f)) < 1e-6f && std::fabs(outR[i] - (in ? -0.2f : 0.f)) < 1e-6f;
                }
                check(right && gainSlot->live->latencySamples() == BLOCK, "Blocks of " + std::to_string(n) + " go to another process and come back at half the size, one longest block later to the sample");
            }
            std::vector<uint8_t> blob;
            check(gainSlot->live->getState(blob) && blob.size() >= 8,
                  "Out-of-process getState captures plugin state blob");
            gainSlot->spec.stateBlob = blob;
        }

        // 5b. Latency reporting (512 samples)
        PluginSlotSpec latSpec;
        latSpec.pluginId = "builtin://latency";
        latSpec.format = PluginFormat::CLAP;
        auto latSlot = mgr.loadSlot("t0.i1", latSpec, SR, BLOCK, &err);
        if (latSlot) latSlot->look();
        check(latSlot && latSlot->live && latSlot->latency(true) == BLOCK + 512,
              "A worker's 512 samples of latency are counted, and the block it takes to go there");
        if (latSlot && latSlot->live) {
            std::vector<float> in(256, 0.f), outL, outR;
            in[0] = 1.f;
            through(*latSlot->live, in, in, outL, outR, 6);
            const auto at = std::max_element(outL.begin(), outL.end()) - outL.begin();
            check(at == BLOCK + 512 && std::fabs(outL[size_t(at)] - 1.f) < 1e-5f && rms(outL, size_t(at) + 1) < 1e-6 && rms(outL, 0, size_t(at)) < 1e-6,
                  "An impulse comes out just as late as it says it is (" + std::to_string(at) + ")");
        }

        // 5c. Crash isolation + silent fail-safe output + clean recovery (reload)
        PluginSlotSpec crashSpec;
        crashSpec.pluginId = "builtin://crash";
        crashSpec.format = PluginFormat::CLAP;
        auto crashSlot = mgr.loadSlot("t1.i0", crashSpec, SR, BLOCK, &err);
        check(crashSlot && crashSlot->live && crashSlot->currentState() == PluginState::Live,
              "Crash probe worker starts live");
        if (crashSlot && crashSlot->live) {
            // Trigger SIGABRT inside worker process during next process()!
            crashSlot->live->setParam(0, 1.0f);
            std::vector<float> in(64, 0.5f), oL(64, 9.f), oR(64, 9.f);
            const auto run = [&](ExternalHostSlot& x) {
                ExternalBlock b;
                b.in[0] = b.in[1] = in.data();
                b.out[0] = oL.data(); b.out[1] = oR.data();
                b.frames = 64;
                x.begin(b, true);
                const bool heard = x.finish(b, true);
                std::this_thread::sleep_for(std::chrono::milliseconds(3)); // (a little longer than the block is)
                return heard;
            };
            bool ran = true;
            for (int i = 0; i < 400 && (ran || crashSlot->currentState() == PluginState::Live || i < 10); ++i) ran = run(*crashSlot);
            check(!ran && crashSlot->currentState() == PluginState::Crashed && loudest(oL) == 0.f && loudest(oR) == 0.f,
                  "A worker that aborts leaves its slot Crashed and silent, and the host playing");
            const bool reloaded = mgr.reloadSlot("t1.i0", SR, BLOCK, &err);
            auto again = mgr.slot("t1.i0");
            for (int i = 0; i < 20; ++i) run(*again);
            check(reloaded && again != crashSlot && run(*again) && again->currentState() == PluginState::Live && std::fabs(oL[0] - 0.5f) < 1e-5f,
                  "Reload puts another in its place, and the sound comes back");
        }

        // 5d. Native bridge JSON endpoints
        bool handled = false;
        HostIo patchbay;
        const Json devRes = patchbay.callBridge("io.devices", Json::array(), handled);
        check(handled && devRes["sampleRates"].isArray() && devRes["config"].isObject(),
              "Bridge io.devices returns sample rates, buffer sizes, and config");
        Json pingArgs = Json::array();
        Json pObj = Json::object(); pObj.set("sendBus", 2); pObj.set("returnBus", 1); pObj.set("measuredSamples", 256);
        pingArgs.push(pObj);
        const Json pingRes = patchbay.callBridge("io.pingHardware", pingArgs, handled);
        check(handled && pingRes["ok"].num(0) && pingRes["latencySamples"].integer(0) == 256,
              "Bridge io.pingHardware reports measured latency");
        mgr.blacklistPlugin("builtin://crash", "crash test");
        check(mgr.isBlacklisted("builtin://crash") && std::filesystem::exists(regFile),
              "Registry persists crash blacklist to plugins.json");
        std::filesystem::remove(regFile);
    }

    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
