#include "Stellate88.h"
#include "Host.h"
#include "Model.h"
#include <cmath>
#include <cstdio>
#include <filesystem>

#ifndef S88_UI_DIR
#define S88_UI_DIR "ui"
#endif
#ifndef S88_HOSTJS_DIR
#define S88_HOSTJS_DIR "src/machine/js"
#endif

namespace s88m {

std::string host::resourcePath(const std::string& rel) {
    const std::string res = resourcesDir();
    if (!res.empty() && std::filesystem::exists(res + "/" + rel)) return res + "/" + rel;
    // a build run from the tree: ui/ and src/machine/js/
    if (rel == "ui" || rel.rfind("ui/", 0) == 0) return std::string(S88_UI_DIR) + rel.substr(2);
    if (rel == "js" || rel.rfind("js/", 0) == 0) return std::string(S88_HOSTJS_DIR) + rel.substr(2);
    return rel;
}

static std::string mb(size_t n) { // bytes as the start-up screen says them (ui/model.js M.bytesText)
    char b[32];
    if (n >= (1u << 20)) std::snprintf(b, sizeof b, n >= (10u << 20) ? "%.0f MB" : "%.1f MB", double(n) / (1 << 20));
    else if (n >= 1024) std::snprintf(b, sizeof b, "%d KB", int(std::lround(n / 1024.0)));
    else std::snprintf(b, sizeof b, "%d BYTES", int(n));
    return b;
}
static size_t count(const std::vector<uint8_t>& json) {
    if (json.empty()) return 0;
    const s88::Json j = s88::Json::parse(std::string(json.begin(), json.end()));
    return j.size();
}

BootLine& Stellate88::logBoot(const std::string& id, const std::string& label, const std::string& detail, const std::string& icon, double t, double ms) {
    BootLine l; l.id = id; l.label = label; l.detail = detail; l.icon = icon; l.t = t; l.ms = ms;
    bootLog.push_back(l);
    return bootLog.back();
}

std::string Stellate88::bootLogJson() const {
    s88::Json a = s88::Json::array();
    for (const auto& l : bootLog) {
        s88::Json o = s88::Json::object();
        o.set("id", l.id); o.set("label", l.label); o.set("detail", l.detail); o.set("icon", l.icon);
        o.set("t", l.t); o.set("ms", l.ms); o.set("state", l.ok ? "ok" : "fail"); o.set("machine", true);
        if (!l.ok) { o.set("why", l.why); o.set("fix", l.fix); }
        a.push(o);
    }
    return a.dump();
}

Stellate88::Stellate88(const Paths& p, bool headless) : paths(p), fdc(studio), snd(studio, io.midi, io.out), seq(studio, fdc) {
    fdc.headless = headless;
    // the devices as they were built (the stamps between them, Stellate88.h), then CPU A
    logBoot("dev:snd", "SOUND CHIPS", "ISD-88 x" + std::to_string(s88::numTracks) + ", DSP-88, MXA-88", "bt:isd", m0.t, m1.t - m0.t);
    logBoot("dev:io", "IO-88", "KEYS, POINTER, MIDI", "bt:io", m1.t, m2.t - m1.t);
    logBoot("dev:vdp", "VDP-88", std::to_string(Vdp88::W) + " X " + std::to_string(Vdp88::H) + ", " + mb(size_t(Vdp88::W) * Vdp88::H) + ", 256 COLOURS", "bt:vdp", m2.t, m3.t - m2.t);
    logBoot("dev:fdc", "FDC-88", headless ? "NO DIALOGS" : "~/MUSIC/STELLATE 88", "bt:fdc", m3.t, m4.t - m3.t);
    logBoot("dev:seq", "CPU B", "SEQ-88, THE COMMAND PORT", "bt:cpu", m5.t, m6.t - m5.t);
    const double t = steadyMs();
    cpuA = std::make_unique<CpuA>(vdp, seq, io, p.ui, p.js, p.store);
    logBoot("dev:cpua", "CPU A", "QUICKJS, DMAOS'S PROCESSOR", "bt:cpu", t, steadyMs() - t);
    cpuA->machineLog = [this] { return bootLogJson(); };
    cpuA->machineLogVersion = [this] { return int(bootLog.size()); };
    // the wiring: vblank and the status page are CPU A's interrupts; input reaches it through the IO-88
    vdp.onVblank = [this](Time t) { cpuA->vblank(t); };
    seq.onStatus = [this](const std::string& s) { cpuA->status(s); };
    seq.audioInput = [this](bool on) { return snd.input(on); };
    io.toCpu = [this](const InputEvent& e) { cpuA->input(e); };
    // on the scheduler: the inputs first, then the processors, the video, the sound
    sched.add(&io);
    sched.add(&seq);
    sched.add(cpuA.get());
    sched.add(&vdp);
    sched.add(&snd);
    sched.add(&fdc);
}

bool Stellate88::powerOn() {
    // the sound chips' ROMs: the sample library and the wavetables (as the plugin's loadLibrary)
    std::vector<uint8_t> wav, tables, json, tjson, river;
    double t = steadyMs();
    Fdc88::readFile(paths.ui + "/samples.wav", wav);
    Fdc88::readFile(paths.ui + "/samples.json", json);
    const bool lib = studio.loadLibrary(json.empty() ? "[]" : std::string(json.begin(), json.end()), wav.data(), wav.size());
    BootLine& sl = logBoot("dev:srom", "SAMPLE ROM", mb(wav.size()) + ", " + std::to_string(count(json)) + " SAMPLES", "bt:srom", t, steadyMs() - t);
    if (!lib || wav.empty()) { sl.ok = false; sl.why = "The sample library (samples.wav) could not be read"; sl.fix = "Sounds made from samples will be silent. Reinstall the app."; }
    t = steadyMs();
    Fdc88::readFile(paths.ui + "/tables.wav", tables);
    Fdc88::readFile(paths.ui + "/tables.json", tjson);
    studio.loadTables(tjson.empty() ? "{}" : std::string(tjson.begin(), tjson.end()), tables.data(), tables.size());
    studio.readAsset = [ui = paths.ui](const std::string& path, std::vector<uint8_t>& out) { return Fdc88::readFile(ui + "/" + path, out); }; // (a card's files, when it is put in: section 58)
    logBoot("dev:trom", "WAVETABLE ROM", mb(tables.size()) + ", " + std::to_string(count(tjson)) + " SETS", "bt:trom", t, steadyMs() - t);
    t = steadyMs();
    studio.prepare(Snd88::kRate, Snd88::kBlock);
    seq.sampleRate = Snd88::kRate;
    logBoot("dev:prep", "SAMPLE CLOCK", std::to_string(Snd88::kRate) + " HZ, " + std::to_string(Snd88::kBlock) + " FRAMES A BLOCK", "bt:isd", t, steadyMs() - t);
    // the song it starts with: RIVER, as the plugin and the browser do
    t = steadyMs();
    if (Fdc88::readFile(paths.ui + "/songs/river.json", river)) {
        studio.setSong(std::string(river.begin(), river.end()));
        logBoot("dev:river", "CPU B", "RIVER, " + mb(river.size()) + ", INTO THE CHIPS", "bt:song", t, steadyMs() - t);
    }
    t = steadyMs();
    const bool ok = cpuA->boot();
    logBoot("dev:dmaos", "DMAOS", std::to_string(cpuA->bootFiles) + " FILES, " + mb(cpuA->bootBytes) + " INTO CPU A", "bt:os", t, steadyMs() - t);
    return ok;
}

void Stellate88::audioOpened(bool ok) {
    const double t = steadyMs();
    BootLine& l = logBoot("dev:audio", "AUDIO OUT", ok ? "SDL3, " + std::to_string(Snd88::kRate) + " HZ" : "NO OUTPUT", "bt:audio", t, 0);
    if (!ok) { l.ok = false; l.why = "No audio output was found"; l.fix = "Plug in headphones or speakers, then open the STELLATE 88 again."; }
}

bool Stellate88::openFloppy(const std::string& path) {
    std::vector<uint8_t> b;
    if (!Fdc88::readFile(path, b)) return false;
    cpuA->openFloppy(std::filesystem::path(path).filename().string(), b);
    return true;
}

int Stellate88::openFiles(const std::vector<std::string>& paths) {
    std::vector<std::string> names;
    std::vector<std::vector<uint8_t>> bytes;
    for (const auto& p : paths) {
        std::vector<uint8_t> b;
        if (!Fdc88::readFile(p, b)) continue;
        names.push_back(std::filesystem::path(p).filename().string());
        bytes.push_back(std::move(b));
    }
    if (!names.empty()) cpuA->openFiles(names, bytes);
    return int(names.size());
}

} // namespace s88m
