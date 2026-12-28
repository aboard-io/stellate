// What a plug-in in a process of its own costs, on the audio device's real thread (docs/PLUGIN-HOSTING.md, risk 1):
//   s88hostcost <bundle or Audio Unit id> [--frames 64] [--seconds 60] [--way worker|alone|inside] [--chain 1]
// worker: as the app has it, its thread in the device's workgroup; alone: the same without the workgroup; inside: in this
// process, by the same code. --chain: so many of them, as a track's effects are. It plays silence on the default output, at the
// rate that has, and says how long the audio thread is kept, how long after a block was sent it was done, how much of that is
// the plug-in's own work, and how many blocks were not there when they were due, which is a block after they were sent
#include "../src/host/JucePlugin.h"
#include "../src/host/PluginScanner.h"
#include "../src/host/SandboxClient.h"
#include <CoreAudio/CoreAudio.h>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <juce_events/juce_events.h>

using namespace s88;
using namespace s88::host;

namespace {
struct Row { float call, trip, work, wake; };
struct Run {
    std::vector<std::shared_ptr<ExternalPluginInstance>> chain;
    bool instrument = false, outside = false;
    double rate = 48000;
    std::vector<Row> rows;
    std::atomic<size_t> n { 0 };
    std::atomic<int> missed { 0 }, overloads { 0 };
    std::vector<float> in[2], out[2];
    int64_t frame = 0, sent[16] = {};
} g;

OSStatus play(AudioObjectID, const AudioTimeStamp*, const AudioBufferList*, const AudioTimeStamp*, AudioBufferList* o, const AudioTimeStamp*, void*) {
    const int64_t t = externalNow();
    const int ch = std::max(1, int(o->mBuffers[0].mNumberChannels)), frames = int(o->mBuffers[0].mDataByteSize / (sizeof(float) * unsigned(ch)));
    for (UInt32 b = 0; b < o->mNumberBuffers; ++b) std::memset(o->mBuffers[b].mData, 0, o->mBuffers[b].mDataByteSize);
    const size_t row = g.n.load(std::memory_order_relaxed);
    if (frames > int(g.in[0].size()) || row >= g.rows.size()) return noErr;
    ExternalMidiMsg midi[4];
    int m = 0;
    const auto beat = int64_t(g.rate / 2);
    if (g.instrument && g.frame / beat != (g.frame + frames) / beat) { // (a chord every half second, let go at the next)
        static bool down = false;
        for (int k = 0; k < 4; ++k) midi[m++] = { 0, uint8_t(down ? 0x80 : 0x90), uint8_t(48 + k * 5), uint8_t(down ? 0 : 100), 0 };
        down = !down;
    }
    for (int i = 0; i < frames; ++i) g.in[0][size_t(i)] = g.in[1][size_t(i)] = 0.2f * float(std::sin(double(g.frame + i) * 0.03));
    Row r {};
    for (size_t k = 0; k < g.chain.size(); ++k) {
        ExternalBlock b;
        for (int c = 0; c < 2; ++c) { b.in[c] = (k == 0 ? g.in : g.out)[c].data(); b.out[c] = g.out[c].data(); }
        b.frames = frames;
        b.midi = midi;
        b.numMidi = m;
        b.at.playing = 1;
        b.at.samplePos = g.frame;
        if (const auto* w = g.outside ? static_cast<const SandboxClientInstance*>(g.chain[k].get())->line() : nullptr; w != nullptr && w->done == w->asked) { // (the last one's)
            r.trip = std::max(r.trip, float(w->doneAt.load(std::memory_order_relaxed) - g.sent[k & 15]) * 1e-3f);
            r.work = std::max(r.work, float(w->workNs.load(std::memory_order_relaxed)) * 1e-3f);
            r.wake = std::max(r.wake, float(w->wokeAt.load(std::memory_order_relaxed) - g.sent[k & 15]) * 1e-3f);
        }
        g.sent[k & 15] = externalNow();
        if (!g.chain[k]->process(b)) g.missed.fetch_add(1, std::memory_order_relaxed);
    }
    r.call = float(externalNow() - t) * 1e-3f;
    g.frame += frames;
    g.rows[row] = r;
    g.n.store(row + 1, std::memory_order_release);
    return noErr;
}
OSStatus overloaded(AudioObjectID, UInt32, const AudioObjectPropertyAddress*, void*) { ++g.overloads; return noErr; }

void pump(double s) { CFRunLoopRunInMode(kCFRunLoopDefaultMode, s, false); }
void say(const char* what, std::vector<float> v) {
    std::sort(v.begin(), v.end());
    const auto at = [&](double p) { return double(v[size_t(p * double(v.size() - 1))]); };
    std::printf("  %-22s median %7.1f  99%% %7.1f  99.9%% %7.1f  worst %7.1f us\n", what, at(.5), at(.99), at(.999), at(1));
}
} // namespace

int main(int argc, char** argv) {
    allowHosting(true);
    PluginSlotSpec want;
    int frames = 64, seconds = 60, chain = 1;
    std::string way = "worker";
    for (int i = 1; i < argc; ++i) {
        const std::string a = argv[i];
        if (a == "--frames") frames = std::atoi(argv[++i]);
        else if (a == "--seconds") seconds = std::atoi(argv[++i]);
        else if (a == "--way") way = argv[++i];
        else if (a == "--chain") chain = std::atoi(argv[++i]);
        else want.bundlePath = a;
    }
    const juce::ScopedJuceInitialiser_GUI up;
    const ScanRecord found = scanOne({ S88_HELPER_PATH, want.bundlePath, "", { "--scan", want.bundlePath } }, 15000);
    if (found.plugins.empty()) { std::printf("%s: %s\n", want.bundlePath.c_str(), found.reason.c_str()); return 1; }
    want = found.plugins[0];

    AudioDeviceID dev = 0;
    AudioObjectPropertyAddress a { kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal, kAudioObjectPropertyElementMain };
    UInt32 size = sizeof dev;
    AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, 0, nullptr, &size, &dev);
    a.mSelector = kAudioDevicePropertyNominalSampleRate;
    size = sizeof g.rate;
    AudioObjectGetPropertyData(dev, &a, 0, nullptr, &size, &g.rate);
    a.mSelector = kAudioDevicePropertyBufferFrameSize; // (this program's own size: other programs keep theirs)
    UInt32 f = UInt32(frames);
    AudioObjectSetPropertyData(dev, &a, 0, nullptr, sizeof f, &f);
    size = sizeof f;
    AudioObjectGetPropertyData(dev, &a, 0, nullptr, &size, &f);

    g.outside = way != "inside";
    g.instrument = want.isInstrument;
    for (int k = 0; k < chain; ++k) {
        std::string error;
        if (g.outside) {
            auto c = std::make_shared<SandboxClientInstance>(S88_HELPER_PATH, want);
            if (c->startAndLoad(&error)) {
                c->prepare(g.rate, int(f));
                if (way == "worker") if (const uint32_t p = deviceWorkgroupPort(""); p != 0) { c->setWorkgroup(p); mach_port_deallocate(mach_task_self(), p); }
                g.chain.push_back(c);
            }
        } else {
            bool done = false;
            loadJucePlugin(want, [&](std::shared_ptr<ExternalPluginInstance> p, const std::string& e) { done = true; error = e; if (p) { p->prepare(g.rate, int(f)); g.chain.push_back(p); } });
            for (int i = 0; i < 100 && !done; ++i) pump(0.1);
        }
        if (int(g.chain.size()) != k + 1) { std::printf("%s\n", error.c_str()); return 1; }
    }
    for (auto* v : { &g.in[0], &g.in[1], &g.out[0], &g.out[1] }) v->assign(4096, 0.f);
    const double blocks = seconds * g.rate / f;
    g.rows.resize(size_t(blocks * 1.1) + 100);
    a.mSelector = kAudioDeviceProcessorOverload;
    AudioObjectAddPropertyListener(dev, &a, overloaded, nullptr);
    AudioDeviceIOProcID proc = nullptr;
    AudioDeviceCreateIOProcID(dev, play, nullptr, &proc);
    AudioDeviceStart(dev, proc);
    pump(1); // (the first second is not counted: everything is being touched for the first time)
    const size_t from = g.n;
    const int missed0 = g.missed, over0 = g.overloads;
    for (int s = 0; s < seconds; ++s) pump(1);
    const int missed = g.missed - missed0, over = g.overloads - over0;
    const size_t to = g.n;
    AudioDeviceStop(dev, proc);
    AudioDeviceDestroyIOProcID(dev, proc);
    std::vector<float> call, trip, work, wake;
    for (size_t i = from; i < to; ++i) { call.push_back(g.rows[i].call); trip.push_back(g.rows[i].trip); work.push_back(g.rows[i].work); wake.push_back(g.rows[i].wake); }
    bool joined = false;
    if (g.outside) joined = static_cast<SandboxClientInstance*>(g.chain[0].get())->line()->inGroup.load() != 0;
    std::printf("%s (%s) x%d, %u samples at %.0f (%.2f ms), %s%s: %zu blocks, %d late, %d overloads of the device\n", want.name.c_str(), pluginFormatName(want.format), chain,
                unsigned(f), g.rate, 1000.0 * f / g.rate, way.c_str(), joined ? ", in the workgroup" : "", to - from, missed, over);
    if (!trip.empty()) {
        say("the audio thread", call);
        if (g.outside) { say("sent until done", trip); say("the plug-in's own work", work); say("until it wakes", wake); }
    }
    std::fflush(stdout);
    g.chain.clear();
    pump(0.2);
    return 0;
}
