// The MXA-88 / DSP-88 measurements, before and after (docs/STELLATE88.md section 12): per demo song its loudness
// (integrated LUFS, max short-term), sample and true peak; masking (how much of the bass's sub band collides with the
// kick, and of the pads' presence band with the voice or lead); per reverb its RT60, echo density and the tail's
// modal smoothness; CPU. Only the engine's public API, so the same file builds against an older engine.
//   cmake --build build --target s88mixmeasure && build/s88mixmeasure ui [seconds]
#include "../src/stellate88/Studio.h"
#include "../tests/Loudness.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <dirent.h>
#include <fstream>
#include <sstream>
#include <string>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 512;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }

// what a track is, by its mode, name and notes (the tool's own guess, so it works on any engine)
enum Role { R_OTHER, R_DRUMS, R_BASS, R_LEAD, R_VOICE, R_PAD };
const char* ROLE[] = { "OTHER", "DRUMS", "BASS", "LEAD", "VOICE", "PAD" };
Role roleOf(const Json& t) {
    const std::string nm = t["name"].str("");
    auto has = [&](const char* w) { return nm.find(w) != std::string::npos; };
    const int mode = t["mode"].integer(0);
    if (mode == 3) return R_DRUMS;
    bool voice = false;
    for (const auto& o : t["patch"]["ops"].items()) voice = voice || o["type"].str("") == "VOICE";
    if (voice && !t["lyric"].str("").empty()) return R_VOICE;
    if (has("BASS") || has("SUB") || has("ACID")) return R_BASS;
    std::vector<int> notes;
    for (const auto& p : t["patterns"].items()) for (const auto& n : p["notes"].items()) notes.push_back(n["n"].integer(60));
    std::sort(notes.begin(), notes.end());
    const int med = notes.empty() ? 60 : notes[notes.size() / 2];
    if (med < 48) return R_BASS;
    if (has("LEAD") || mode == 1) return R_LEAD;
    return R_PAD;
}

struct SongResult { std::string name; double lufs, stMax, peakDb, tpDb, kickBass, voicePad, kbDip, vpDip; int nk, nb, nv, np; double cpu; };

SongResult measureSong(Studio& st, const std::string& path, double maxSecs) {
    bool ok = false;
    Json song = Json::parse(readFile(path), &ok);
    SongResult r {};
    r.name = song["name"].str("?");
    st.setSong(song, true);
    Engine& e = st.engine();
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> to(2 * numTracks, std::vector<float>(BLOCK));
    float* outs[2 * numTracks];
    for (int c = 0; c < 2 * numTracks; ++c) outs[c] = to[size_t(c)].data();
    e.allOff();
    for (int b = 0; b < 8; ++b) e.process(L.data(), R.data(), outs, BLOCK);
    st.setTransport(1, 0, 0, -1);
    st.command({ Command::Play });
    const int bars = song["loop"][1].integer(16) - song["loop"][0].integer(0);
    const double secs = std::min(maxSecs, bars * 4 * 60.0 / song["bpm"].num(120));
    const int blocks = int(secs * SR / BLOCK);
    const int nt = int(song["tracks"].size());
    std::vector<float> ml, mr;
    std::vector<std::vector<float>> tm(static_cast<size_t>(nt));
    double used = 0;
    for (int b = 0; b < blocks; ++b) {
        const auto t0 = std::chrono::steady_clock::now();
        e.process(L.data(), R.data(), outs, BLOCK);
        used += std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
        ml.insert(ml.end(), L.begin(), L.end());
        mr.insert(mr.end(), R.begin(), R.end());
        for (int t = 0; t < nt; ++t) for (int i = 0; i < BLOCK; ++i) tm[size_t(t)].push_back(to[size_t(2 * t)][size_t(i)] + to[size_t(2 * t + 1)][size_t(i)]);
    }
#ifdef S88_MIX_STATUS // the engine's own view (MXA-88 engines only)
    {
        const MixStatus& m = e.status().mix;
        std::printf("    [%s] engine: LUFS-I %.1f S %.1f M %.1f, dBTP %.1f, limiter %.1f dB, glue %.1f/%.1f/%.1f dB, tape %.1f dB; trims:",
                    r.name.c_str(), m.lufsI, m.lufsS, m.lufsM, m.truePeak, m.limiterGr, m.glueGr[0], m.glueGr[1], m.glueGr[2], m.tapeDb);
        for (int t = 0; t < nt; ++t) std::printf(" %s %+.1f", ROLE_NAMES[m.role[t]], m.comp[t]);
        std::printf("\n");
    }
#endif
    st.command({ Command::Stop });
    for (int b = 0; b < 40; ++b) e.process(L.data(), R.data(), nullptr, BLOCK);
    r.cpu = used / secs;
    const auto lu = meas::loudness(ml, mr, SR);
    r.lufs = lu.integrated;
    r.stMax = lu.shortMax;
    double pk = 0;
    for (size_t i = 0; i < ml.size(); ++i) pk = std::max(pk, double(std::max(std::fabs(ml[i]), std::fabs(mr[i]))));
    r.peakDb = 20 * std::log10(std::max(pk, 1e-9));
    r.tpDb = std::max(meas::truePeakDb(ml), meas::truePeakDb(mr));
    // masking
    const size_t frame = size_t(SR * 0.01);
    std::vector<double> kick, bass, vox, pad;
    auto add = [&](std::vector<double>& acc, const std::vector<double>& e2) { if (acc.empty()) acc.assign(e2.size(), 0); for (size_t i = 0; i < e2.size(); ++i) acc[i] += e2[i]; };
    for (int t = 0; t < nt; ++t) {
        const Json& tj = song["tracks"][size_t(t)];
        const Role ro = roleOf(tj);
        if (ro == R_DRUMS) { add(kick, meas::bandFrames(tm[size_t(t)], SR, 0, 120, frame)); ++r.nk; }
        if (ro == R_BASS) { add(bass, meas::bandFrames(tm[size_t(t)], SR, 0, 120, frame)); ++r.nb; }
        if (ro == R_VOICE || ro == R_LEAD) { add(vox, meas::bandFrames(tm[size_t(t)], SR, 2000, 5000, frame)); ++r.nv; }
        if (ro == R_PAD) { add(pad, meas::bandFrames(tm[size_t(t)], SR, 2000, 5000, frame)); ++r.np; }
    }
    r.kickBass = kick.empty() || bass.empty() ? -1 : meas::overlap(kick, bass);
    r.voicePad = vox.empty() || pad.empty() ? -1 : meas::overlap(vox, pad);
    r.kbDip = kick.empty() || bass.empty() ? 0 : meas::dipDb(kick, bass);
    r.vpDip = vox.empty() || pad.empty() ? 0 : meas::dipDb(vox, pad);
    return r;
}

} // namespace

int main(int argc, char** argv) {
    const std::string ui = argc > 1 ? argv[1] : "ui";
    const double maxSecs = argc > 2 ? std::atof(argv[2]) : 60;
    Studio st;
    const std::string lib = readFile(ui + "/samples.json"), wav = readFile(ui + "/samples.wav");
    const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    st.loadLibrary(lib, reinterpret_cast<const uint8_t*>(wav.data()), wav.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    std::vector<std::string> files;
    DIR* d = opendir((ui + "/songs").c_str());
    for (dirent* en; d && (en = readdir(d));) { std::string n = en->d_name; if (n.size() > 5 && n.substr(n.size() - 5) == ".json" && n != "index.json" && n != "init.json") files.push_back(n); }
    if (d) closedir(d);
    std::sort(files.begin(), files.end());
    std::printf("%-18s %7s %7s %7s %7s  %-27s %-27s %6s\n", "song", "LUFS-I", "ST-max", "peak", "dBTP", "kick/bass sub: overlap dip", "voice/pad pres: overlap dip", "CPU%");
    double lmin = 1e9, lmax = -1e9;
    for (const auto& f : files) { // (seconds 0: the reverbs only)
        if (maxSecs <= 0) break;
        const SongResult r = measureSong(st, ui + "/songs/" + f, maxSecs);
        char kb[32] = "-", vp[32] = "-";
        if (r.kickBass >= 0) std::snprintf(kb, sizeof kb, "%5.1f%% %+5.1f dB", r.kickBass * 100, r.kbDip);
        if (r.voicePad >= 0) std::snprintf(vp, sizeof vp, "%5.1f%% %+5.1f dB", r.voicePad * 100, r.vpDip);
        std::printf("%-18s %7.1f %7.1f %7.2f %7.2f  %-27s %-27s %6.2f\n", r.name.c_str(), r.lufs, r.stMax, r.peakDb, r.tpDb, kb, vp, r.cpu * 100);
        lmin = std::min(lmin, r.lufs); lmax = std::max(lmax, r.lufs);
    }
    std::printf("loudness spread across songs: %.1f LU (%.1f .. %.1f)\n\n", lmax - lmin, lmin, lmax);
    return 0;
}
