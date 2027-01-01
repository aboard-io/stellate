// OUR OWN PLUG-INS IN OUR OWN HOST. Every plug-in in a folder is found, loaded in a worker of its own, played, turned,
// saved and given back, moved to another sample rate, and killed, as a person would try it by hand.
//   s88hosttrial <folder>      nothing outside the folder is scanned, and nothing is written but a registry beside it
#include "host/PluginHostManager.h"
#include <chrono>
#include <cmath>
#include <csignal>
#include <cstdio>
#include <filesystem>
#include <map>
#include <thread>

using namespace s88;
using namespace s88::host;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 512;
int faults = 0;

struct Heard { double rms = 0, peak = 0; bool finite = true; std::vector<float> l; };

// An instrument gets a chord; an effect gets short bursts of a tone. The same every time.
Heard play(ExternalHostSlot& slot, bool instrument, int blocks = 60, double sr = SR, const float* side = nullptr) {
    Heard h;
    std::vector<float> l(BLOCK), r(BLOCK);
    for (int b = 0; b < blocks; ++b) {
        for (int i = 0; i < BLOCK; ++i) {
            const int at = b * BLOCK + i;
            const float x = instrument || at % 12000 > 2400 ? 0.f : 0.4f * float(std::sin(at * 2 * M_PI * 220 / sr));
            l[size_t(i)] = r[size_t(i)] = x;
        }
        ExternalMidiMsg m[3] = { { 0, 0x90, 60, 100, 0 }, { 0, 0x90, 64, 100, 0 }, { 0, 0x90, 67, 100, 0 } };
        if (b == 30) for (auto& q : m) q.status = 0x80;
        const bool now = instrument && (b == 0 || b == 30);
        ExternalProcessContext ctx {}; // (the song plays, as some follow it)
        ctx.midi = m;
        ctx.numMidi = now ? 3 : 0;
        ctx.sideL = ctx.sideR = side;
        ctx.transport.playing = 1;
        ctx.transport.samplePos = b * BLOCK;
        ctx.transport.ppqPosition = b * BLOCK / sr * 2;
        ctx.transport.barStartPpq = std::floor(ctx.transport.ppqPosition / 4) * 4;
        slot.processBlock(l.data(), r.data(), BLOCK, b * BLOCK, ctx);
        for (float x : l) {
            if (!std::isfinite(x)) h.finite = false;
            h.rms += double(x) * x;
            h.peak = std::max(h.peak, double(std::fabs(x)));
        }
        h.l.insert(h.l.end(), l.begin(), l.end());
        std::this_thread::sleep_for(std::chrono::microseconds(1500));
    }
    h.rms = std::sqrt(h.rms / double(h.l.size()));
    return h;
}

void fault(const std::string& who, const std::string& what) { ++faults; std::printf("  FAULT %s: %s\n", who.c_str(), what.c_str()); }
}

int main(int argc, char** argv) {
    if (argc < 2) { std::puts("usage: s88hosttrial <folder of plug-ins>"); return 2; }
    PluginHostManager mgr;
    mgr.setWorkerPath(S88_WORKER_PATH);
    mgr.setRegistryPath((std::filesystem::path(argv[1]).parent_path() / "hosttrial-registry.json").string());
    const auto t0 = std::chrono::steady_clock::now();
    const auto found = mgr.scanDirectories({ argv[1] });
    std::printf("%zu found in %.1f s\n", found.size(), std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count());
    int count[4] = {};
    for (const auto& e : found) {
        ++count[int(e.spec.format)];
        if (e.blacklisted) fault(e.spec.name, "refused by the scan: " + e.reason);
    }
    std::printf("CLAP %d, VST3 %d, AU %d\n", count[1], count[2], count[3]);

    int n = 0;
    std::map<std::string, Heard> first;
    std::vector<float> loud(BLOCK);
    for (int i = 0; i < BLOCK; ++i) loud[size_t(i)] = i % 64 < 32 ? 0.9f : -0.9f;
    for (const auto& e : found) {
        if (e.blacklisted) continue;
        const std::string who = std::string(pluginFormatName(e.spec.format)) + " " + e.spec.name, id = "t" + std::to_string(n++ % 8) + ".inst";
        std::string err;
        auto slot = mgr.loadSlot(id, e.spec, SR, BLOCK, &err);
        if (!slot || !slot->live || slot->currentState() != PluginState::Live) { fault(who, "does not load: " + err); continue; }
        slot->live->setNonRealtime(true);
        const bool inst = e.spec.isInstrument;
        const Heard a = play(*slot, inst);
        if (!a.finite) fault(who, "gives numbers that are not sound");
        if (a.rms < 1e-4) fault(who, "silent");
        if (a.peak > 4) fault(who, "far too loud: " + std::to_string(a.peak));
        // One plug-in is one sound, whatever it comes as.
        const auto was = first.emplace(e.spec.name, a).first->second;
        double off = 0, all = 1e-12;
        for (size_t i = 0; i < a.l.size(); ++i) { off += std::pow(a.l[i] - was.l[i], 2); all += std::pow(was.l[i], 2); }
        if (std::sqrt(off / all) > 0.001) fault(who, "sounds " + std::to_string(100 * std::sqrt(off / all)) + "% different from the first format of it");
        if (e.spec.name == "Effects Grid") { // (a compressor that hears its side input, when there is one)
            play(*slot, inst); // (until it has settled)
            const Heard alone = play(*slot, inst), pressed = play(*slot, inst, 60, SR, loud.data()), again = (play(*slot, inst), play(*slot, inst));
            if (pressed.rms > alone.rms * 0.97) fault(who, "does not hear its side input");
            if (std::fabs(again.rms - alone.rms) > alone.rms * 0.01) fault(who, "does not come back when its side input is taken away");
        }
        const auto params = slot->live->parameters();
        if (params.empty()) fault(who, "has no controls");

        // Turn a control, save it, and give the save to a fresh one.
        std::vector<uint8_t> state;
        std::string turned = "none";
        float want = 0;
        uint32_t pid = 0;
        for (const auto& p : params) {
            if (!p.automatable || p.steps > 0) continue;
            pid = p.id; turned = p.name;
            want = slot->live->getParam(p.id) > 0.5f ? 0.2f : 0.8f;
            slot->live->setParam(p.id, want);
            break;
        }
        play(*slot, inst, 4);
        const float got = turned == "none" ? want : slot->live->getParam(pid);
        if (std::fabs(got - want) > 0.02f) fault(who, turned + " was set to " + std::to_string(want) + " and reads " + std::to_string(got));
        if (!slot->live->getState(state) || state.empty()) fault(who, "has no state to save");
        mgr.removeSlot(id);
        slot = mgr.loadSlot(id, e.spec, SR, BLOCK, &err);
        if (!slot || !slot->live) { fault(who, "does not load a second time: " + err); continue; }
        if (!slot->live->setState(state)) fault(who, "refuses its own state");
        play(*slot, inst, 4);
        const float back = turned == "none" ? want : slot->live->getParam(pid);
        if (std::fabs(back - want) > 0.02f) fault(who, turned + " was saved at " + std::to_string(want) + " and came back at " + std::to_string(back));

        slot->live->prepare(96000, BLOCK);
        const Heard c = play(*slot, inst, 60, 96000);
        if (!c.finite || c.rms < 1e-4 || slot->currentState() != PluginState::Live) fault(who, "does not live through 96 kHz");

        auto* sc = dynamic_cast<SandboxClientInstance*>(slot->live.get());
        const int pidOf = sc ? sc->workerPid() : -1;
        if (pidOf > 0) {
            ::kill(pid_t(pidOf), SIGKILL);
            std::this_thread::sleep_for(std::chrono::milliseconds(40));
            play(*slot, inst, 2);
            if (slot->currentState() != PluginState::Crashed) fault(who, "is not seen to have died");
            mgr.reapHungWorkers();
            if (!mgr.reloadSlot(id, &err) || slot->currentState() != PluginState::Live) fault(who, "does not come back after its worker died: " + err);
        } else fault(who, "has no worker of its own");
        std::printf("%-5s %-22s %s  rms %.4f peak %.3f  %zu controls  %zu bytes  %d late  (%s)\n", pluginFormatName(e.spec.format), e.spec.name.c_str(),
                    inst ? "plays  " : "effects", a.rms, a.peak, params.size(), state.size(), slot->live ? slot->live->latencySamples() : -1, turned.c_str());
        mgr.removeSlot(id);
    }
    std::printf("%d tried, %d faults\n", n, faults);
    return faults ? 1 : 0;
}
