// THE FIT native CLI (docs/FIT.md): file I/O, feature cache, thread pool, and command dispatch over fit_core.h.
//   build/s88fit eval|eval-batch|eval-features|ref-features|fit|render|features|score-wav|time|probe JOB [DIR]
#include "fit_core.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <fstream>
#include <map>
#include <mutex>
#include <sstream>
#include <string>
#include <sys/stat.h>
#include <thread>
#include <vector>

using namespace s88::fitcore;

namespace {

std::vector<uint8_t> readBytes(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    return { std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>() };
}
Audio readAudioFile(const std::string& path) {
    const auto b = readBytes(path);
    return decodeAudio(b.data(), b.size());
}
void writeWavFile(const std::string& path, const std::vector<float>& x, double sr) {
    const auto b = encodeWav(x, sr);
    std::ofstream f(path, std::ios::binary);
    f.write(reinterpret_cast<const char*>(b.data()), std::streamsize(b.size()));
}

std::string cacheName(const std::string& cacheDir, const std::string& file, double a, double b, double sr, double f0, bool drum) {
    char buf[512];
    std::snprintf(buf, sizeof buf, "%s|%.4f|%.4f|%.0f|%.3f|d%d|v%d", file.c_str(), a, b, sr, f0, drum ? 1 : 0, FEAT_VERSION);
    uint64_t h = 1469598103934665603ull;
    for (const char* p = buf; *p; ++p) { h ^= uint64_t(uint8_t(*p)); h *= 1099511628211ull; }
    char out[64];
    std::snprintf(out, sizeof out, "%016llx.feat", (unsigned long long)h);
    return cacheDir + "/" + out;
}
bool loadFeat(const std::string& path, Feat& F) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return false;
    int v = 0; size_t H = 0;
    f.read(reinterpret_cast<char*>(&v), sizeof v);
    if (v != FEAT_VERSION) return false;
    f.read(reinterpret_cast<char*>(&F.wideCents), sizeof(double));
    f.read(reinterpret_cast<char*>(&F.f0), sizeof(double) * 6);
    f.read(reinterpret_cast<char*>(&H), sizeof H);
    if (H > 64) return false;
    F.harm.resize(H);
    f.read(reinterpret_cast<char*>(F.harm.data()), std::streamsize(sizeof(double) * H));
    f.read(reinterpret_cast<char*>(F.early), sizeof F.early);
    f.read(reinterpret_cast<char*>(F.att), sizeof F.att);
    f.read(reinterpret_cast<char*>(F.band), sizeof F.band);
    size_t L = 0;
    f.read(reinterpret_cast<char*>(&L), sizeof L);
    if (L > size_t(NLONG)) return false;
    F.fall.resize(L);
    f.read(reinterpret_cast<char*>(F.fall.data()), std::streamsize(sizeof(double) * L));
    F.ok = bool(f);
    return F.ok;
}
void saveFeat(const std::string& path, const Feat& F) {
    std::ofstream f(path + ".tmp", std::ios::binary);
    const size_t H = F.harm.size();
    f.write(reinterpret_cast<const char*>(&FEAT_VERSION), sizeof FEAT_VERSION);
    f.write(reinterpret_cast<const char*>(&F.wideCents), sizeof(double));
    f.write(reinterpret_cast<const char*>(&F.f0), sizeof(double) * 6);
    f.write(reinterpret_cast<const char*>(&H), sizeof H);
    f.write(reinterpret_cast<const char*>(F.harm.data()), std::streamsize(sizeof(double) * H));
    f.write(reinterpret_cast<const char*>(F.early), sizeof F.early);
    f.write(reinterpret_cast<const char*>(F.att), sizeof F.att);
    f.write(reinterpret_cast<const char*>(F.band), sizeof F.band);
    const size_t L = F.fall.size();
    f.write(reinterpret_cast<const char*>(&L), sizeof L);
    f.write(reinterpret_cast<const char*>(F.fall.data()), std::streamsize(sizeof(double) * L));
    f.close();
    std::rename((path + ".tmp").c_str(), path.c_str());
}

void loadRefs(Job& j) {
    std::map<std::string, Audio> files;
    std::mutex mu;
    if (!j.cache.empty()) mkdir(j.cache.c_str(), 0755);
    std::atomic<size_t> next { 0 };
    auto work = [&] {
        Scratch sc;
        for (size_t i; (i = next++) < j.notes.size();) {
            Note& n = j.notes[i];
            if (n.file.empty()) continue;
            const std::string cp = j.cache.empty() || j.w.count("phase") ? "" : cacheName(j.cache, n.file, n.a, n.b, j.sr, n.f0, j.drum);
            if (!cp.empty() && loadFeat(cp, n.ref)) continue;
            Audio A;
            {
                std::lock_guard<std::mutex> l(mu);
                if (!files.count(n.file)) files[n.file] = readAudioFile(n.file);
                A = files[n.file];
            }
            if (A.x.empty()) { std::fprintf(stderr, "cannot read %s\n", n.file.c_str()); continue; }
            if (std::fabs(A.sr - j.sr) > 1) { std::fprintf(stderr, "%s is at %.0f Hz, the job at %.0f\n", n.file.c_str(), A.sr, j.sr); continue; }
            const size_t a = size_t(std::max(0.0, n.a * A.sr));
            const size_t b = std::min(A.x.size(), size_t(n.b * A.sr));
            const size_t lo = std::min(a, b);
            n.ref = features(A.x.data() + lo, b - lo, A.sr, n.f0, sc, false, true, j.drum);
            if (j.w.count("phase")) attackSpectrum(A.x.data() + lo, b - lo, A.sr, sc, n.onset);
            if (!cp.empty() && n.ref.ok) saveFeat(cp, n.ref);
        }
    };
    std::vector<std::thread> pool;
    for (int t = 1; t < j.threads; ++t) pool.emplace_back(work);
    work();
    for (auto& t : pool) t.join();
}

// Parallel evaluation of candidates over the active note subset (one Scratch per worker thread, zero shared state).
std::vector<Score> scoreMany(const Job& j, const std::vector<Vals>& X, const std::vector<uint8_t>* mask = nullptr, bool cheap = false, std::vector<Feat>* firstFeats = nullptr) {
    std::vector<Score> out(X.size());
    for (auto& s : out) s.parts.resize(j.notes.size());
    if (firstFeats) firstFeats->resize(j.notes.size());
    std::vector<size_t> active;
    active.reserve(j.notes.size());
    for (size_t i = 0; i < j.notes.size(); ++i) if (!mask || (*mask)[i]) active.push_back(i);
    const size_t total = X.size() * active.size();
    if (total == 0) return out;
    std::atomic<size_t> next { 0 };
    auto work = [&] {
        Scratch sc;
        for (size_t k; (k = next++) < total;) {
            const size_t c = k / active.size(), i = active[k % active.size()];
            Feat* fp = (firstFeats && c == 0) ? &(*firstFeats)[i] : nullptr;
            out[c].parts[i] = evalNote(j, X[c], i, sc, cheap, fp);
        }
    };
    std::vector<std::thread> pool;
    const int nt = std::min<int>(j.threads, int(total));
    for (int t = 1; t < nt; ++t) pool.emplace_back(work);
    work();
    for (auto& t : pool) t.join();
    for (auto& s : out) finish(j, s, mask);
    return out;
}

int fitJob(const Job& j) {
    const auto t0 = std::chrono::steady_clock::now();
    auto elapsed = [&] { return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); };
    Vals x0(j.dims.size());
    for (size_t i = 0; i < j.dims.size(); ++i) x0[i] = j.dims[i].x0;
    const Score S0 = scoreMany(j, { x0 })[0];
    if (j.dims.empty()) {
        std::printf("{\"before\":%s,\"after\":%s,\"vals\":[],\"evals\":1,\"seconds\":%s}\n",
            scoreJson(j, S0).c_str(), scoreJson(j, S0).c_str(), numStr(elapsed()).c_str());
        return 0;
    }
    CmaSession cma;
    cma.init(j, S0);
    while (!cma.done()) {
        // Wall-clock budget is only a safety ceiling when no deterministic maxEvals cap is set.
        if (j.maxEvals <= 0 && j.budget > 0 && elapsed() > j.budget) break;
        const auto& V = cma.askCheap();
        const auto cheapSc = scoreMany(j, V, &cma.cheapMask, j.fast);
        const auto promote = cma.tellCheap(cheapSc);
        std::vector<Score> fullSc;
        if (!promote.empty()) {
            std::vector<Vals> VP;
            VP.reserve(promote.size());
            for (int idx : promote) VP.push_back(V[size_t(idx)]);
            fullSc = scoreMany(j, VP, &cma.fullFitMask, false);
        }
        cma.tellFull(promote, fullSc);
        if (std::getenv("FIT_VERBOSE")) {
            std::fprintf(stderr, "run %d gen %d lambda %d best %.3f sigma %.3f evals %d (full %d) %.2f s\n",
                cma.runs, cma.gen, cma.lambda, cma.bestCost, cma.sigma, cma.evals, cma.fullEvals, elapsed());
        }
    }
    const Vals vb = cma.bestVals();
    const Score S1 = scoreMany(j, { vb })[0];
    std::printf("{\"before\":%s,\"after\":%s,\"vals\":%s,\"evals\":%d,\"fullEvals\":%d,\"generations\":%d,\"runs\":%d,\"seconds\":%s}\n",
        scoreJson(j, S0).c_str(), scoreJson(j, S1).c_str(), valsJson(j, vb).c_str(),
        cma.evals, cma.fullEvals, cma.totalGens, cma.runs, numStr(elapsed()).c_str());
    return 0;
}

} // namespace

int main(int argc, char** argv) {
    if (argc < 3) { std::fprintf(stderr, "s88fit eval|eval-batch|eval-features|ref-features|fit|render|features|score-wav|time|probe JOB [DIR]\n"); return 1; }
    const std::string cmd = argv[1];
    if (cmd == "probe") {
        const Audio A = readAudioFile(argv[2]);
        double pk = 0;
        for (float v : A.x) pk = std::max(pk, double(std::fabs(v)));
        std::printf("%.0f Hz, %zu samples, peak %.4f\n", A.sr, A.x.size(), pk);
        return 0;
    }
    std::ifstream jf(argv[2]);
    std::stringstream ss;
    ss << jf.rdbuf();
    Job j;
    std::string err;
    if (!parseJobJson(ss.str(), j, &err)) { std::fprintf(stderr, "%s: %s\n", err.c_str(), argv[2]); return 1; }
    Vals x0(j.dims.size());
    for (size_t i = 0; i < j.dims.size(); ++i) x0[i] = j.dims[i].x0;

    if (cmd == "render") {
        const std::string dir = argc > 3 ? argv[3] : ".";
        mkdir(dir.c_str(), 0755);
        std::atomic<size_t> next { 0 };
        auto work = [&] {
            Scratch sc;
            for (size_t i; (i = next++) < j.notes.size();) {
                paramsFor(j, x0, i, sc.params);
                renderModel(j, i, sc.params, sc, sc.audio);
                writeWavFile(dir + "/" + j.notes[i].id + ".wav", sc.audio, j.sr);
            }
        };
        std::vector<std::thread> pool;
        for (int t = 1; t < j.threads; ++t) pool.emplace_back(work);
        work();
        for (auto& t : pool) t.join();
        return 0;
    }
    if (cmd != "time") loadRefs(j);
    if (cmd == "ref-features") {
        std::printf("[");
        for (size_t i = 0; i < j.notes.size(); ++i)
            std::printf("%s{\"id\":\"%s\",\"ref\":%s}", i ? ",\n" : "", j.notes[i].id.c_str(), featJson(j.notes[i].ref).c_str());
        std::printf("]\n");
        return 0;
    }
    if (cmd == "features") {
        std::vector<Feat> mf;
        scoreMany(j, { x0 }, nullptr, false, &mf);
        std::printf("[");
        for (size_t i = 0; i < j.notes.size(); ++i)
            std::printf("%s{\"id\":\"%s\",\"ref\":%s,\"model\":%s}", i ? ",\n" : "", j.notes[i].id.c_str(), featJson(j.notes[i].ref).c_str(), featJson(mf[i]).c_str());
        std::printf("]\n");
        return 0;
    }
    if (cmd == "eval-features") {
        std::vector<Feat> mf;
        const Score S = scoreMany(j, { x0 }, nullptr, false, &mf)[0];
        std::printf("{\"score\":%s,\"features\":[", scoreJson(j, S).c_str());
        for (size_t i = 0; i < j.notes.size(); ++i)
            std::printf("%s{\"id\":\"%s\",\"ref\":%s,\"model\":%s}", i ? "," : "", j.notes[i].id.c_str(), featJson(j.notes[i].ref).c_str(), featJson(mf[i]).c_str());
        std::printf("]}\n");
        return 0;
    }
    if (cmd == "eval-batch") {
        const auto sc = scoreMany(j, j.batch);
        std::printf("[");
        for (size_t i = 0; i < sc.size(); ++i)
            std::printf("%s{\"fit\":%s,\"held\":%s,\"must\":%s}", i ? "," : "", numStr(sc[i].fit).c_str(), numStr(sc[i].held).c_str(), numStr(sc[i].must).c_str());
        std::printf("]\n");
        return 0;
    }
    if (cmd == "score-wav") {
        Score S;
        S.parts.resize(j.notes.size());
        std::atomic<size_t> next { 0 };
        auto work = [&] {
            Scratch sc;
            for (size_t i; (i = next++) < j.notes.size();) {
                const Note& n = j.notes[i];
                const Audio A = readAudioFile(n.modelFile);
                const Feat m = A.x.empty() ? Feat {} : features(A.x.data(), A.x.size(), A.sr, n.f0, sc, false, true, j.drum);
                S.parts[i] = scoreNote(j, n, m, false);
            }
        };
        std::vector<std::thread> pool;
        const int nt = std::min<int>(j.threads, int(j.notes.size()));
        for (int t = 1; t < nt; ++t) pool.emplace_back(work);
        work();
        for (auto& t : pool) t.join();
        finish(j, S);
        std::printf("%s\n", scoreJson(j, S).c_str());
        return 0;
    }
    if (cmd == "eval") {
        const Score S = scoreMany(j, { x0 })[0];
        std::printf("%s\n", scoreJson(j, S).c_str());
        return 0;
    }
    if (cmd == "fit") return fitJob(j);
    if (cmd == "time") {
        const auto cpuNow = [] { timespec t; clock_gettime(CLOCK_THREAD_CPUTIME_ID, &t); return double(t.tv_sec) * 1e9 + double(t.tv_nsec); };
        Scratch sc;
        double best = 1e300;
        for (int rep = 0; rep < 2; ++rep) {
            double ns = 0, smp = 0;
            for (size_t i = 0; i < j.notes.size(); ++i) {
                paramsFor(j, x0, i, sc.params);
                const double t0 = cpuNow();
                renderModel(j, i, sc.params, sc, sc.audio);
                ns += cpuNow() - t0;
                smp += double(sc.audio.size());
            }
            best = std::min(best, ns / std::max(1.0, smp));
        }
        std::printf("{\"nsPerSample\":%s}\n", numStr(best).c_str());
        return 0;
    }
    std::fprintf(stderr, "unknown command %s\n", cmd.c_str());
    return 1;
}
