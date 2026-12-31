// Notes through the whole engine, natively (docs/FIT.md 9): what a preset sounds like, not a kind alone.
//   build/s88play JOBS.json [threads]
// JOBS is { sr, jobs: [{ out, patch, mono, secs, notes: [[t, key, vel, off, marks?], ...], cc: [[t, number, value], ...],
// bends: [[t, semitones], ...] }] }: each job's patch on one track of a fresh engine with the mix left flat, its left
// channel (or, by "chan", the "right" or the "mid", half their sum) written as a float WAV. Prints, a job a line, its CPU time as ns a sample a sounding voice.
#include "Json.h"
#include "Net.h"
#include "Studio.h"
#include <algorithm>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <fstream>
#include <iostream>
#include <memory>
#include <mutex>
#include <sstream>
#include <thread>

using namespace s88;
#ifdef S88_FIT // (s88playfit: a job's "set" { name: value } answers FITP, Fit.h)
#include "Fit.h"
namespace s88 { namespace fitp {
thread_local int gen = 0;
thread_local std::vector<std::pair<std::string, double>> vals;
double get(const char* name, double def) { for (const auto& [n, v] : vals) if (n == name) return v; return def; }
} }
#endif
namespace {
constexpr int BLOCK = 128;
void writeWav(const std::string& path, const std::vector<float>& x, double sr) {
    std::ofstream f(path, std::ios::binary);
    const auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    const auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    f.write("RIFF", 4); u32(uint32_t(36 + x.size() * 4)); f.write("WAVEfmt ", 8); u32(16); u16(3); u16(1); u32(uint32_t(sr)); u32(uint32_t(sr * 4)); u16(4); u16(32);
    f.write("data", 4); u32(uint32_t(x.size() * 4)); f.write(reinterpret_cast<const char*>(x.data()), std::streamsize(x.size() * 4));
}
std::string render(const Json& job, double sr, std::vector<float>* keep) {
#ifdef S88_FIT
    fitp::vals.clear(); ++fitp::gen;
    for (const auto& [k, v] : job["set"].members()) fitp::vals.push_back({ k, v.num() });
#endif
    auto st = std::make_unique<Studio>();
    st->prepare(sr, BLOCK);
    const std::string song = "{\"v\":5,\"mix\":{\"monoBass\":0,\"comp\":0,\"tape\":0,\"limiter\":0,\"dither\":0},\"tracks\":[{\"mode\":" + std::string(job["mono"].num() > 0 ? "1" : "0") +
        ",\"midiCh\":1,\"sends\":[0,0,0],\"patch\":" + job["patch"].dump() + "}],\"machine\":{\"dac\":\"CLEAN\"}}";
    if (!st->setSong(song, true)) return "the song does not load";
    for (const Json& o : job["patch"]["ops"].items()) { // (a NET that cannot be played is silent in a song: here it is said why)
        if (o["net"].isNull()) continue;
        const auto c = graph::check(o["net"].isObject() ? o["net"].dump() : o["net"].str(""));
        if (!c.ok) std::fprintf(stderr, "a NET patch is refused: %s\n", c.why.c_str());
    }
    struct Ev { double t; MidiEvent m; int flags = -1; }; // (flags: a note with a pattern's marks, 1 a slide into it, 2 an accent)
    std::vector<Ev> ev;
    double sounding = 0;
    const auto midi = [](int s, int a, int b) { return MidiEvent { 0, uint8_t(s), uint8_t(a), uint8_t(b) }; };
    for (const Json& n : job["notes"].items()) {
        const int flags = n.items().size() > 4 ? n[4].integer(0) : -1;
        ev.push_back({ n[0].num(), midi(0x90, n[1].integer(60), n[2].integer(100)), flags });
        ev.push_back({ n[3].num(), midi(0x80, n[1].integer(60), 64), flags });
        sounding += n[3].num() - n[0].num();
    }
    for (const Json& c : job["cc"].items()) ev.push_back({ c[0].num(), midi(0xB0, c[1].integer(1), c[2].integer(0)) });
    for (const Json& b : job["bends"].items()) { const int v = std::clamp(int(8192 + b[1].num() / 2 * 8192), 0, 16383); ev.push_back({ b[0].num(), midi(0xE0, v & 127, v >> 7) }); }
    std::stable_sort(ev.begin(), ev.end(), [](const Ev& a, const Ev& b) { return a.t < b.t; });
    const long total = long(job["secs"].num(2) * sr / BLOCK) * BLOCK;
    std::vector<float> out(static_cast<size_t>(total)), L(BLOCK), R(BLOCK);
    std::vector<MidiEvent> now; std::vector<Ev> marked;
    const std::string chan = job["chan"].str("");
    timespec a, b;
    for (int i = 0; i < 16; ++i) st->engine().process(L.data(), R.data(), nullptr, BLOCK);
    clock_gettime(CLOCK_THREAD_CPUTIME_ID, &a);
    size_t e = 0;
    for (long i = 0; i < total; i += BLOCK) {
        now.clear(); marked.clear();
        while (e < ev.size() && ev[e].t * sr < double(i + BLOCK)) { if (ev[e].flags >= 0) { marked.push_back(ev[e++]); continue; } MidiEvent m = ev[e].m; m.offset = int(std::clamp(ev[e].t * sr - double(i), 0.0, BLOCK - 1.0)); now.push_back(m); ++e; }
        int done = 0;
        for (const Ev& m : marked) { // (played straight, each at its sample)
            const int at = std::clamp(int(m.t * sr - double(i)), done, BLOCK);
            if (at > done) st->engine().process(L.data() + done, R.data() + done, nullptr, at - done);
            done = at;
            if ((m.m.status & 0xF0) == 0x90) st->engine().noteOn(0, m.m.d1, m.m.d2, m.flags); else st->engine().noteOff(0, m.m.d1);
        }
        if (done < BLOCK) st->engine().process(L.data() + done, R.data() + done, nullptr, BLOCK - done, now.data(), int(now.size()));
        for (int k = 0; k < BLOCK; ++k) out[size_t(i + k)] = chan == "mid" ? .5f * (L[size_t(k)] + R[size_t(k)]) : chan == "right" ? R[size_t(k)] : L[size_t(k)];
    }
    clock_gettime(CLOCK_THREAD_CPUTIME_ID, &b);
    if (keep) *keep = out;
    if (!job["out"].str().empty()) writeWav(job["out"].str(), out, sr);
    char s[64];
    std::snprintf(s, sizeof s, "%.0f ns", (double(b.tv_sec - a.tv_sec) * 1e9 + double(b.tv_nsec - a.tv_nsec)) / std::max(1.0, sounding * sr));
    return s;
}
} // namespace

int main(int argc, char** argv) {
    if (argc < 2) { std::fprintf(stderr, "s88play JOBS.json|- [threads]\n"); return 1; }
    const bool pipe = std::string(argv[1]) == "-"; // (the jobs on stdin, the samples as floats on stdout, job after job)
    std::ifstream f;
    if (!pipe) f.open(argv[1]);
    std::stringstream ss; ss << (pipe ? static_cast<std::istream&>(std::cin) : f).rdbuf();
    bool ok = false;
    const Json J = Json::parse(ss.str(), &ok);
    if (!ok) { std::fprintf(stderr, "the jobs are not JSON\n"); return 1; }
    const auto& jobs = J["jobs"].items();
    const double sr = J["sr"].num(48000);
    std::atomic<size_t> next { 0 };
    std::mutex mu;
    std::vector<std::vector<float>> kept(pipe ? jobs.size() : 0);
    const auto work = [&] { for (size_t i; (i = next++) < jobs.size();) { const std::string r = render(jobs[i], sr, pipe ? &kept[i] : nullptr); if (pipe) continue; std::lock_guard<std::mutex> l(mu); std::printf("%s\t%s\n", jobs[i]["out"].str().c_str(), r.c_str()); } };
    std::vector<std::thread> pool;
    for (int t = 1; t < (argc > 2 ? std::atoi(argv[2]) : 4); ++t) pool.emplace_back(work);
    work();
    for (auto& t : pool) t.join();
    for (const auto& x : kept) std::fwrite(x.data(), 4, x.size(), stdout);
    return 0;
}
