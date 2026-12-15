// BRASS measured alone (docs/WIND.md 9.5): one note of one model, its start, blocks and ticks run as the engine runs
// them (a control block of 32 samples), no engine around it, the samples to stdout as float32. For the fits and the
// measurements of docs/WIND.md 9; tests/brass-model.test.mjs checks the same through the wasm engine.
//   c++ -std=c++17 -O2 -ffp-contract=off -Isrc/stellate88 tools/brass_play.cpp build/libs88_engine.a build/libs88_musl_math.a -o build/brass_play
//   build/brass_play model=2 note=53 secs=2 off=1.5 pos=90 posY=64 posZ=0 damp=50 snap=0 cons=60 breath=0 vel=100 sr=48000 \
//     'ramp=posY:0.5:1.5:64:127' 'slur=0.8:58' 'ramp=bend:0.5:1.3:0:-2' 'vib=5:20' > x.f32
// ramp=<pos|posY|posZ|bend>:t0:t1:v0:v1 (bend in semitones on the key's pitch; the fields 0..127), slur=t:note (a MONO
// legato: the key changes, the breath goes on), vib=hz:cents (a pitch LFO); time=1 prints ns a sample to stderr, probe=1
// the lips' and the mouthpiece's ranges over the held part
#define BRASS_FIT
double brassFitLipr = 0, brassFitTune = -1e9, brassFitR2 = 0, brassFitK2 = -1e9, brassFitKick = -1e9, brassFitKickT = 0, brassFitQ = 0, brassFitHvn = 0.15, brassFitUp = 0;
#include "Brass.cpp" // (the model compiled here: a change to it needs no new library; its symbols take the library's place)
#include "Kinds.h"
#include "Model.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

using namespace s88;

struct Ramp { std::string f; double t0, t1, v0, v1; };
int main(int argc, char** argv) {
    double sr = 48000, secs = 2, off = 1.5, vel = 100, vibHz = 0, vibC = 0;
    int model = 0, note = 60;
    bool timeIt = false, probe = false;
    int inside = 0; // (1: the output is the mouthpiece pressure, 2 the lips' flow, 3 the throat's flow, 4 the wave leaving into the bore, not the sound)
    Op o;
    o.type = OP_BRASS;
    o.pos = 90; o.posY = 64; o.posZ = 0; o.damp = 50; o.snap = 0; o.cons = 70; o.breath = 0;
    o.env = Env(30, 400, 100, 120);
    std::vector<Ramp> ramps;
    std::vector<std::pair<double, int>> slurs;
    for (int i = 1; i < argc; ++i) {
        std::string a = argv[i];
        const size_t eq = a.find('=');
        if (eq == std::string::npos) continue;
        const std::string k = a.substr(0, eq), v = a.substr(eq + 1);
        const double x = std::atof(v.c_str());
        if (k == "model") model = int(x);
        else if (k == "note") note = int(x);
        else if (k == "secs") secs = x;
        else if (k == "off") off = x;
        else if (k == "sr") sr = x;
        else if (k == "vel") vel = x;
        else if (k == "pos") o.pos = float(x);
        else if (k == "posY") o.posY = float(x);
        else if (k == "posZ") o.posZ = float(x);
        else if (k == "damp") o.damp = float(x);
        else if (k == "snap") o.snap = float(x);
        else if (k == "cons") o.cons = float(x);
        else if (k == "breath") o.breath = float(x);
        else if (k == "a") o.env.a = float(x);
        else if (k == "r") o.env.r = float(x);
        else if (k == "time") timeIt = x > 0;
        else if (k == "probe") probe = x > 0;
        else if (k == "inside") inside = int(x);
        else if (k == "lipr") brassFitLipr = x;
        else if (k == "tune") brassFitTune = x;
        else if (k == "r2") brassFitR2 = x;
        else if (k == "k2") brassFitK2 = x;
        else if (k == "kick") brassFitKick = x;
        else if (k == "kickT") brassFitKickT = x;
        else if (k == "q") brassFitQ = x;
        else if (k == "hvn") brassFitHvn = x;
        else if (k == "up") brassFitUp = x;
        else if (k == "ramp") { Ramp r; char f[16] = {}; std::sscanf(v.c_str(), "%15[^:]:%lf:%lf:%lf:%lf", f, &r.t0, &r.t1, &r.v0, &r.v1); r.f = f; ramps.push_back(r); }
        else if (k == "slur") { double t; int n; std::sscanf(v.c_str(), "%lf:%d", &t, &n); slurs.push_back({ t, n }); }
        else if (k == "vib") std::sscanf(v.c_str(), "%lf:%lf", &vibHz, &vibC);
    }
    o.wave = model;
    std::vector<float> buf(kind::memLen);
    kind::State st;
    kind::Ctl c;
    c.op = &o;
    c.wave = model;
    c.sr = sr;
    c.note = note;
    c.vel = float(vel / 127);
    c.seed = 12345;
    const auto hzOf = [](double n) { return 440 * std::pow(2.0, (n - 69) / 12); };
    const auto at = [&](const std::string& f, double t, double base) {
        double v = base;
        for (const Ramp& r : ramps) if (r.f == f && t >= r.t0) v = t >= r.t1 ? r.v1 : r.v0 + (r.v1 - r.v0) * (t - r.t0) / (r.t1 - r.t0);
        return v;
    };
    int key = note;
    const auto set = [&](double t) {
        for (const auto& s : slurs) if (t >= s.first) key = s.second;
        c.note = key;
        c.hz = hzOf(key + at("bend", t, 0)) * std::pow(2.0, vibC * std::sin(2 * M_PI * vibHz * t) / 1200);
        c.pos = kind::clip(float(at("pos", t, o.pos)) / 127, 0, 1);
        c.posY = kind::clip(float(at("posY", t, o.posY)) / 127, 0, 1);
        c.posZ = kind::clip(float(at("posZ", t, o.posZ)) / 127, 0, 1);
        c.held = t < off;
    };
    set(0);
    kind::noteOn(st, buf.data(), c);
    const int N = int(secs * sr), B = 32;
    std::vector<float> out(size_t(N), 0.f);
    double pr[10] = { 1e9, -1e9, 1e9, -1e9, 1e9, -1e9, 0, 0, 0, 0 };
    const auto t0 = std::chrono::steady_clock::now();
    for (int i = 0; i < N; i += B) {
        set(i / sr);
        c.n = B;
        kind::control(st, buf.data(), c);
        for (int j = 0; j < B && i + j < N; ++j) {
            out[size_t(i + j)] = kind::tickCopy(st, buf.data(), 0, 0);
            if (inside > 0) { const kind::Brass& S = kind::state<kind::Brass>({ buf.data(), st.st }); out[size_t(i + j)] = inside == 1 ? S.pc : inside == 2 ? S.u1 : inside == 4 ? S.q1 + S.ut : S.ut; }
            if (probe && i + j >= int(0.5 * sr) && i + j < int(off * sr)) { // the lips and the mouthpiece over the held part
                const kind::Brass& S = kind::state<kind::Brass>({ buf.data(), st.st });
                pr[0] = std::min(pr[0], double(S.pc)); pr[1] = std::max(pr[1], double(S.pc));
                pr[2] = std::min(pr[2], double(S.x)); pr[3] = std::max(pr[3], double(S.x));
                pr[4] = std::min(pr[4], double(S.u1)); pr[5] = std::max(pr[5], double(S.u1));
                pr[6] += S.x <= 0 ? 1 : 0; pr[7] += 1; pr[8] = double(S.pm * S.env); pr[9] = double(S.lipHz);
            }
        }
    }
    if (probe) std::fprintf(stderr, "pc %.2f..%.2f kPa, x %.3f..%.3f mm, u %.3f..%.3f, shut %.0f%%, pm %.2f kPa, lip %.1f Hz\n", pr[0], pr[1], pr[2], pr[3], pr[4], pr[5], 100 * pr[6] / (pr[7] + 1e-9), pr[8], pr[9]);
    if (timeIt) std::fprintf(stderr, "%.1f ns a sample\n", std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / N);
    std::fwrite(out.data(), sizeof(float), out.size(), stdout);
    return 0;
}
