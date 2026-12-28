#include "PluginScanner.h"
#include "SandboxClient.h"
#include <algorithm>
#include <filesystem>
#include <thread>

#if S88_HAS_POSIX_IPC
#include <cerrno>
#include <poll.h>
#include <unistd.h>
#endif

namespace fs = std::filesystem;

namespace s88::host {

#if S88_HAS_POSIX_IPC
std::string stampOf(const std::string& path) {
    const fs::path bundle(path);
    std::error_code ec;
    std::string s;
    const auto add = [&](const fs::path& p) {
        const auto t = fs::last_write_time(p, ec);
        if (ec) return;
        s += std::to_string(std::chrono::duration_cast<std::chrono::milliseconds>(t.time_since_epoch()).count());
        if (const auto size = fs::file_size(p, ec); !ec) s += ":" + std::to_string(size); // (a folder has none)
        s += ".";
    };
    add(bundle);
    add(bundle / "Contents" / "Info.plist");
    std::vector<fs::path> programs;
    for (const auto& f : fs::directory_iterator(bundle / "Contents" / "MacOS", ec)) programs.push_back(f.path());
    std::sort(programs.begin(), programs.end()); // (a folder gives them in no order)
    for (const auto& p : programs) add(p);
    return s;
}

namespace {
void look(const fs::path& folder, const ScanTools& tools, int depth, std::vector<ScanJob>& jobs) {
    std::error_code ec;
    for (const auto& e : fs::directory_iterator(folder, fs::directory_options::skip_permission_denied, ec)) {
        const std::string kind = e.path().extension().string(), path = e.path().string();
        const std::string& exe = kind == ".clap" ? tools.worker : tools.helper;
        if (kind == ".clap" || kind == ".vst3" || kind == ".component") {
            if (!exe.empty()) jobs.push_back({ exe, path, stampOf(path), { "--scan", path } });
        } else if (depth > 0 && e.is_directory(ec)) look(e.path(), tools, depth - 1, jobs);
    }
}
} // namespace

std::vector<ScanJob> bundlesIn(const std::vector<std::string>& folders, const ScanTools& tools) {
    std::vector<ScanJob> jobs;
    for (const auto& f : folders) look(f, tools, 3, jobs);
    return jobs;
}

ScanJob jobFor(const std::string& what, bool unit, const ScanTools& tools) {
    return { fs::path(what).extension() == ".clap" ? tools.worker : tools.helper, what, unit ? std::string() : stampOf(what), { "--scan", what } };
}

std::vector<ScanJob> audioUnits(const std::string& maker, const ScanTools& tools) {
    std::vector<ScanJob> jobs;
    if (tools.helper.empty()) return jobs;
    const ScanRecord list = scanOne({ tools.helper, "", "", { "--units", maker } }, tools.limitMs, tools.stop);
    for (const auto& s : list.plugins) jobs.push_back({ tools.helper, s.pluginId, std::to_string(s.reportedLatencySamples), { "--scan", s.pluginId } });
    return jobs;
}

ScanRecord scanOne(const ScanJob& job, int limitMs, const std::atomic<bool>* stop) {
    ScanRecord r { job.what, job.stamp, "none", {}, {} };
    int ends[2] = { -1, -1 };
    if (::pipe(ends) != 0) return r;
    const int worker = startWorker(job.exe, job.args, { ends[1] });
    ::close(ends[1]);
    std::string said;
    bool late = false;
    const int64_t until = externalNow() + int64_t(limitMs) * 1000000;
    while (worker != noWorker) { // (to the end of what it says: its last words, or its death)
        const int64_t left = (until - externalNow()) / 1000000;
        pollfd p { ends[0], POLLIN, 0 };
        const bool off = stop != nullptr && *stop;
        const int n = left > 0 && !off ? ::poll(&p, 1, int(std::min<int64_t>(left, 100))) : 0;
        if ((n < 0 && errno == EINTR) || (n == 0 && left > 100 && !off)) continue;
        if (n <= 0) { late = true; break; }
        char part[4096];
        const ssize_t got = ::read(ends[0], part, sizeof part);
        if (got < 0 && errno == EINTR) continue;
        if (got <= 0) break;
        said.append(part, size_t(got));
        if (said.size() > 16u << 20) { late = true; break; } // (no plug-in has so much to say)
    }
    ::close(ends[0]);
    if (worker == noWorker) { r.reason = "The plug-in host does not start"; return r; }
    int st = 0;
    bool ended = false;
    while (!late && !(ended = waitWorker(worker, st) != 0)) { // (one may shut its mouth, and still not go)
        if (externalNow() > until || (stop != nullptr && *stop)) late = true;
        else ::usleep(2000);
    }
    if (!ended) { killWorker(worker); leaveWorker(worker); } // (one that will not even die keeps nobody waiting)
    bool ok = false;
    const Json j = Json::parse(said, &ok);
    if (late) { r.result = "hung"; r.reason = "It did not answer in " + std::to_string(limitMs / 1000) + " s"; }
    else if (!ok) { r.result = "crashed"; r.reason = howItEnded(st); }
    else {
        for (const auto& p : j["plugins"].items()) r.plugins.push_back(specFromJson(p));
        r.reason = j["error"].str("");
        if (!r.plugins.empty()) r.result = "ok";
    }
    return r;
}

std::vector<ScanRecord> scanAll(const std::vector<ScanJob>& jobs, const std::vector<ScanRecord>& known, const ScanTools& tools) {
    std::vector<ScanRecord> out(jobs.size());
    std::atomic<size_t> next { 0 };
    const auto work = [&] {
        for (size_t i; (i = next++) < jobs.size() && !(tools.stop != nullptr && *tools.stop);) {
            const auto old = std::find_if(known.begin(), known.end(), [&](const ScanRecord& r) { return r.what == jobs[i].what && r.stamp == jobs[i].stamp; });
            out[i] = old != known.end() ? *old : scanOne(jobs[i], tools.limitMs, tools.stop);
        }
    };
    std::vector<std::thread> crew;
    for (int i = 1; i < std::min(tools.atOnce, int(jobs.size())); ++i) crew.emplace_back(work);
    work();
    for (auto& t : crew) t.join();
    return out;
}

#else
std::string stampOf(const std::string&) { return {}; }
std::vector<ScanJob> bundlesIn(const std::vector<std::string>&, const ScanTools&) { return {}; }
std::vector<ScanJob> audioUnits(const std::string&, const ScanTools&) { return {}; }
ScanJob jobFor(const std::string& what, bool, const ScanTools&) { return { {}, what, {}, {} }; }
ScanRecord scanOne(const ScanJob& job, int, const std::atomic<bool>*) { return { job.what, job.stamp, "none", {}, {} }; }
std::vector<ScanRecord> scanAll(const std::vector<ScanJob>&, const std::vector<ScanRecord>&, const ScanTools&) { return {}; }
#endif

} // namespace s88::host
