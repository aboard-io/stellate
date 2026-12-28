#include "PluginHostManager.h"
#include "SandboxClient.h"
#include "HostFiles.h"
#include "PluginConsent.h"
#include <algorithm>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <filesystem>

#if defined(__APPLE__) && S88_HAS_POSIX_IPC
#include <mach/mach.h>
#endif

namespace fs = std::filesystem;

namespace s88::host {

// =============================================================================
// PluginHostManager
// =============================================================================
PluginHostManager::PluginHostManager(std::string registry)
    : regPath(std::move(registry)) {
    loadRegistry();
}

PluginHostManager::~PluginHostManager() = default;

void PluginHostManager::setWorkerPath(const std::string& path) {
    std::lock_guard<std::mutex> lock(mu);
    workerExe = path;
}

void PluginHostManager::setHelperPath(const std::string& path) {
    std::lock_guard<std::mutex> lock(mu);
    helperExe = path;
}

ScanTools PluginHostManager::tools() const {
    std::lock_guard<std::mutex> lock(mu);
    ScanTools t;
    t.stop = &closing;
    t.worker = workerExe;
    t.helper = helperExe;
    return t;
}

std::string PluginHostManager::defaultRegistryPath() {
    const char* home = std::getenv("HOME");
    if (home && home[0]) {
        return std::string(home) + "/Music/STELLATE 88/plugins.json";
    }
    return "plugins.json";
}

std::vector<std::string> PluginHostManager::defaultDirectories() { // (Audio Units are asked for by id: the system knows them)
    std::vector<std::string> dirs;
    const char* const h = std::getenv("HOME");
    const std::string home = h != nullptr ? h : "";
#if defined(__APPLE__)
    for (const char* kind : { "CLAP", "VST3" }) {
        dirs.push_back(std::string("/Library/Audio/Plug-Ins/") + kind);
        if (!home.empty()) dirs.push_back(home + "/Library/Audio/Plug-Ins/" + kind);
    }
#elif defined(__linux__)
    dirs = { "/usr/lib/clap", "/usr/local/lib/clap" };
    if (!home.empty()) dirs.push_back(home + "/.clap");
#endif
    return dirs;
}

bool PluginHostManager::loadRegistry() {
    std::lock_guard<std::mutex> lock(mu);
    registry.clear();
    scanned.clear();
    if (regPath.empty()) return false;
    const std::string txt = slurpFile(regPath);
    if (txt.empty()) return false;
    bool ok = false;
    const Json root = Json::parse(txt, &ok);
    if (!ok || !root.isObject()) return false;
    for (const auto& ej : root["plugins"].items()) {
        if (!ej.isObject()) continue;
        PluginRegistryEntry e;
        e.spec = specFromJson(ej);
        e.blacklisted = ej["blacklisted"].num(0) != 0;
        e.reason = ej["reason"].str("");
        registry.push_back(std::move(e));
    }
    for (const auto& j : root["scanned"].items()) {
        ScanRecord r { j["what"].str(""), j["stamp"].str(""), j["result"].str(""), j["reason"].str(""), {} };
        for (const auto& p : j["plugins"].items()) r.plugins.push_back(specFromJson(p));
        scanned.push_back(std::move(r));
    }
    for (const auto& u : root["used"].items()) used[u["key"].str("")] = int64_t(u["at"].num(0));
    return true;
}

bool PluginHostManager::saveRegistry() const {
    std::lock_guard<std::mutex> lock(mu);
    if (regPath.empty()) return false;
    Json root = Json::object();
    Json arr = Json::array();
    for (const auto& e : registry) {
        Json o = specToJson(e.spec);
        o.set("blacklisted", e.blacklisted);
        if (!e.reason.empty()) o.set("reason", e.reason);
        arr.push(o);
    }
    root.set("plugins", arr);
    Json seen = Json::array();
    for (const auto& r : scanned) {
        Json o = Json::object(), list = Json::array();
        o.set("what", r.what);
        o.set("stamp", r.stamp);
        o.set("result", r.result);
        if (!r.reason.empty()) o.set("reason", r.reason);
        for (const auto& p : r.plugins) list.push(specToJson(p));
        o.set("plugins", list);
        seen.push(o);
    }
    root.set("scanned", seen);
    Json late = Json::array();
    for (const auto& [key, at] : used) {
        Json u = Json::object();
        u.set("key", key);
        u.set("at", double(at));
        late.push(u);
    }
    root.set("used", late);
    return writeFile(regPath, root.dump());
}

void PluginHostManager::blacklistPlugin(const std::string& pluginId, const std::string& reason) {
    {
        std::lock_guard<std::mutex> lock(mu);
        bool found = false;
        for (auto& e : registry) {
            if (e.spec.pluginId == pluginId) {
                e.blacklisted = true;
                e.reason = reason;
                found = true;
                break;
            }
        }
        if (!found) {
            PluginRegistryEntry e;
            e.spec.pluginId = pluginId;
            e.spec.name = pluginId;
            e.spec.state = PluginState::Crashed;
            e.blacklisted = true;
            e.reason = reason;
            registry.push_back(std::move(e));
        }
    }
    saveRegistry();
}

bool PluginHostManager::isBlacklisted(const std::string& pluginId) const {
    std::lock_guard<std::mutex> lock(mu);
    for (const auto& e : registry) {
        if (e.spec.pluginId == pluginId && e.blacklisted) return true;
    }
    return false;
}

// What was found once and is on this Mac no more (mu is held): a song that has it is to play its take, not to wait for it.
// allUnits: jobs has every Audio Unit there is
void PluginHostManager::forget(const std::vector<ScanJob>& jobs, bool allUnits) {
    const auto isPath = [](const std::string& what) { return !what.empty() && what[0] == '/'; };
    const auto there = [](const std::string& path) { std::error_code e; return std::filesystem::exists(path, e); };
    allUnits = allUnits && std::any_of(jobs.begin(), jobs.end(), [&](const ScanJob& j) { return !isPath(j.what); }); // (none at all: they could not be asked for)
    const auto gone = [&](const ScanRecord& r) {
        if (isPath(r.what)) return !there(r.what);
        return allUnits && std::none_of(jobs.begin(), jobs.end(), [&](const ScanJob& j) { return j.what == r.what; });
    };
    std::vector<PluginSlotSpec> lost;
    for (const auto& r : scanned) if (gone(r)) lost.insert(lost.end(), r.plugins.begin(), r.plugins.end());
    scanned.erase(std::remove_if(scanned.begin(), scanned.end(), gone), scanned.end());
    for (const auto& p : lost) {
        const auto at = std::find_if(registry.begin(), registry.end(), [&](const PluginRegistryEntry& e) { return e.spec.pluginId == p.pluginId && e.spec.format == p.format; });
        if (at == registry.end()) continue;
        const PluginSlotSpec* other = nullptr; // (the same one in another folder)
        for (const auto& r : scanned) for (const auto& q : r.plugins) if (q.pluginId == p.pluginId && q.format == p.format) other = &q;
        if (other != nullptr) at->spec = *other;
        else if (!at->blacklisted) registry.erase(at);
    }
}

// what came of opening one (mu is held)
void PluginHostManager::learn(const ScanRecord& r) {
    const auto old = std::find_if(scanned.begin(), scanned.end(), [&](const ScanRecord& x) { return x.what == r.what; });
    // (a plug-in that this bundle had, and has no more, is gone from the list)
    if (old != scanned.end()) {
        for (const auto& p : old->plugins) registry.erase(std::remove_if(registry.begin(), registry.end(), [&](const PluginRegistryEntry& e) {
            return !e.blacklisted && e.spec.pluginId == p.pluginId && e.spec.format == p.format; }), registry.end());
        *old = r;
    } else scanned.push_back(r);
    for (const auto& p : r.plugins) {
        const auto at = std::find_if(registry.begin(), registry.end(), [&](const PluginRegistryEntry& e) { return e.spec.pluginId == p.pluginId && e.spec.format == p.format; });
        if (at != registry.end()) at->spec = p;
        else { PluginRegistryEntry e; e.spec = p; registry.push_back(std::move(e)); }
    }
}

// =============================================================================
// What there is, by its files; and one of them opened because somebody chose it
// =============================================================================
void PluginHostManager::glance(bool again) {
    std::lock_guard<std::mutex> one(looking);
    auto dirs = folders;
    if (dirs.empty()) {
        dirs = defaultDirectories();
#if defined(__APPLE__)
        for (const auto& d : defaultDirectories()) if (fs::path(d).filename() == "VST3") dirs.push_back((fs::path(d).parent_path() / "Components").string());
#endif
    }
    // (a bundle that was put in one of them, taken out or replaced since is seen by the folder's own date)
    std::string as;
    for (const auto& d : dirs) as += stampOf(d) + "\n";
    {
        std::lock_guard<std::mutex> lock(mu);
        if (glanced && !again && as == seenAs) return;
    }
    std::vector<PluginSlotSpec> apple;
#if S88_HAS_POSIX_IPC
    // (Apple's own have no files where the others are. The helper asks the system for their names, and opens none)
    if (const ScanTools with = tools(); folders.empty() && !with.helper.empty()) apple = scanOne({ with.helper, "", "", { "--units", "appl" } }, with.limitMs, with.stop).plugins;
#endif
    auto all = glanceAt(dirs, apple);
    std::lock_guard<std::mutex> lock(mu);
    seen = std::move(all);
    seenAs = std::move(as);
    glanced = true;
}

namespace {
const ScanRecord* recordOf(const std::vector<ScanRecord>& all, const std::string& what) {
    const auto r = std::find_if(all.begin(), all.end(), [&](const ScanRecord& x) { return x.what == what; });
    return r == all.end() ? nullptr : &*r;
}
} // namespace

// [{key, name, vendor, version?, formats: [], isInstrument? (where it is known), opened? with pluginId, format, bundlePath...,
// reason? (none of its places opened), used? (seconds)}]. key: what choose() is told
Json PluginHostManager::listed() const {
    std::lock_guard<std::mutex> lock(mu);
    Json out = Json::array();
    for (const auto& g : seen) {
        Json formats = Json::array();
        PluginFormat last = PluginFormat::None;
        const ScanRecord* well = nullptr;
        std::string bad;
        size_t tried = 0;
        for (const auto& p : g.places) {
            if (p.format != last) formats.push(pluginFormatName(p.format));
            last = p.format;
            const ScanRecord* const r = recordOf(scanned, p.what);
            if (r == nullptr) continue;
            ++tried;
            if (well == nullptr && r->result == "ok") well = r;
            if (bad.empty() && r->result != "ok") bad = r->reason.empty() ? "It does not open" : r->reason;
        }
        const auto row = [&](Json o) {
            o.set("key", g.places[0].what);
            o.set("formats", formats);
            if (!o.has("version") && !g.version.empty()) o.set("version", g.version);
            if (const auto u = used.find(g.places[0].what); u != used.end()) o.set("used", double(u->second));
            out.push(o);
        };
        if (well != nullptr) {
            for (const auto& p : well->plugins) {
                Json o = specToJson(p);
                if (!g.maker.empty()) o.set("vendor", g.maker); // (one spelling for all of one maker's)
                o.set("opened", 1);
                row(o);
            }
            continue;
        }
        Json o = Json::object();
        o.set("name", g.name);
        o.set("vendor", g.maker);
        if (g.kind != PluginGlance::Unknown) o.set("isInstrument", g.kind == PluginGlance::Instrument ? 1 : 0);
        if (tried == g.places.size()) o.set("reason", bad);
        row(o);
    }
    return out;
}

// Whether an Audio Unit is in one of the folders, or is macOS's own. It is opened by its id, and the system says which one that
// is: one that is in no folder now has nothing to be known by, whatever it was when it was agreed to
bool PluginHostManager::unitThere(const std::string& id) {
    for (const bool again : { false, true }) {
        glance(again);
        bool there = false, gone = false;
        std::lock_guard<std::mutex> lock(mu);
        for (const auto& g : seen) for (const auto& at : g.places) {
            if (at.format != PluginFormat::AU || at.what != id) continue;
            std::error_code ec;
            there = true;
            gone = gone || (!at.file.empty() && !fs::exists(at.file, ec));
        }
        if (!gone) return there; // (one that was in a folder inside of these, and went, is looked for once more)
    }
    return false;
}

// What is at that place, as its files have it now
PluginProgram PluginHostManager::programAt(PluginFormat format, const std::string& what) const {
    PluginProgram p { format, what, {}, {}, {}, {} };
    std::vector<std::string> files;
    bool in = false;
    {
        std::lock_guard<std::mutex> lock(mu);
        for (const auto& g : seen) for (const auto& at : g.places) {
            if (at.format != format || at.what != what) continue;
            if (!in) { p.name = g.name; p.maker = g.maker; }
            in = true;
            if (!at.file.empty()) files.push_back(at.file); // (an Audio Unit may be in two places, and the system takes the one it likes)
        }
        if (const auto* r = recordOf(scanned, what); r != nullptr && !in && !r->plugins.empty()) { // (it was opened once, and said so itself)
            p.name = r->plugins[0].name;
            p.maker = r->plugins[0].vendor;
        }
    }
    if (what[0] == '/') files = { what };
    if (p.name.empty()) p.name = fs::path(what).stem().string();
    if (!files.empty()) p.stamp.clear();
    std::sort(files.begin(), files.end());
    for (const auto& f : files) { p.stamp += stampOf(f); p.place += (p.place.empty() ? "" : ", ") + f; }
    if (files.empty()) p.place = what.size() > 5 && what.compare(what.size() - 5, 5, ",appl") == 0 ? "macOS" : what;
    if (p.stamp.empty()) p.stamp = p.place;
    return p;
}

std::vector<PluginProgram> PluginHostManager::programsOf(const PluginSlotSpec& want) {
    if (!hostingAllowed()) return {};
    PluginSlotSpec is;
    const bool here = known(want.pluginId, want.format, is);
    if (here && is.pluginId.rfind("builtin://", 0) == 0) return { { is.format, is.pluginId, "ours", is.pluginId, "STELLATE 88", {} } };
    glance(false);
    if (here) {
        const std::string what = is.bundlePath.empty() ? is.pluginId : is.bundlePath;
        if (what[0] != '/' && !unitThere(what)) return {}; // (until it is seen again, as what it is then)
        return { programAt(is.format, what) };
    }
    std::vector<std::string> all, his;
    {
        std::lock_guard<std::mutex> lock(mu);
        const std::string name = plainName(want.name);
        for (const auto& g : seen) for (const auto& p : g.places) {
            if (p.format != want.format) continue;
            const bool it = p.format == PluginFormat::AU ? p.what == want.pluginId : !name.empty() && (plainName(g.name) == name || plainName(fs::path(p.what).stem().string()) == name);
            if (!it || std::find(all.begin(), all.end(), p.what) != all.end()) continue;
            all.push_back(p.what);
            if (sameMaker(g.maker, want.vendor)) his.push_back(p.what);
        }
    }
    std::vector<PluginProgram> out;
    for (const auto& what : his.empty() ? all : his) {
        auto p = programAt(want.format, what);
        std::lock_guard<std::mutex> lock(mu);
        if (const auto* r = recordOf(scanned, what); r != nullptr && r->stamp == p.stamp) continue; // (it was opened, and is not this one, or does not open)
        out.push_back(std::move(p));
    }
    return out;
}

Json PluginHostManager::choose(const std::string& key) {
    Json out = Json::object();
    const auto no = [&](const std::string& why) { out.set("error", why); return out; };
    if (!hostingAllowed()) return no("Other makers' plug-ins are switched off here");
    glance(false);
    PluginGlance g;
    {
        std::lock_guard<std::mutex> lock(mu);
        const auto x = std::find_if(seen.begin(), seen.end(), [&](const PluginGlance& s) { return s.places[0].what == key; });
        if (x == seen.end()) return no("It is not on this Mac"); // (only what we found ourselves is ever opened, whatever the page names)
        g = *x;
    }
    // Its places in turn until one opens. Each is a program of its own, and is asked about as what it is; and only what was
    // agreed to, opened, and is still the same is trusted from then on
    std::string why;
    ScanRecord got;
    const auto jobAt = [&](const PluginProgram& p) { ScanJob j = jobFor(p.what, p.format == PluginFormat::AU, tools()); j.stamp = p.stamp; return j; };
    const auto wellAt = [&](const PluginProgram& p) { // (as it was last time, if it is the same one still)
        std::lock_guard<std::mutex> lock(mu);
        const auto* r = recordOf(scanned, p.what);
        return r != nullptr && r->result == "ok" && r->stamp == p.stamp ? *r : ScanRecord();
    };
    std::vector<PluginProgram> in;
    for (const auto& p : g.places) if (p.format != PluginFormat::AU || unitThere(p.what)) in.push_back(programAt(p.format, p.what));
    std::stable_partition(in.begin(), in.end(), [&](const PluginProgram& p) { return wellAt(p).result == "ok"; });
    for (const auto& p : in) {
        const ScanJob j = jobAt(p);
        if (j.exe.empty()) continue;
        if (consent != nullptr && !consent->trusts(p) && !consent->mayChoose(p)) { out.set("no", 1); return out; }
        if (programAt(p.format, p.what).stamp != p.stamp) return no("It was changed while you were asked");
        got = wellAt(p);
        if (got.result != "ok") {
            got = scanOne(j, chooseLimitMs, &closing);
            if (closing) return no("The app is closing");
            std::lock_guard<std::mutex> lock(mu);
            learn(got);
        }
        if (got.result == "ok") { if (consent != nullptr) consent->trust(p); break; }
        if (why.empty()) why = got.reason.empty() ? "It does not open" : got.reason;
    }
    if (got.result == "ok") {
        std::lock_guard<std::mutex> lock(mu);
        used[key] = int64_t(std::time(nullptr));
    }
    saveRegistry();
    if (got.result != "ok") return no(why.empty() ? "There is nothing here to open it with" : why);
    Json all = Json::array();
    for (const auto& p : got.plugins) all.push(specToJson(p));
    out.set("plugins", all);
    return out;
}

PluginHostManager::Found PluginHostManager::find(const PluginSlotSpec& want, PluginSlotSpec& found) {
    const auto programs = programsOf(want);
    if (programs.empty()) return Found::NotHere;
    if (consent != nullptr && !consent->may({ want.pluginId, want.stateRef, want.format, programs })) return Found::MayNot;
    if (known(want.pluginId, want.format, found)) return Found::Yes;
    for (const auto& p : programs) {
        ScanJob j = jobFor(p.what, p.format == PluginFormat::AU, tools());
        j.stamp = p.stamp;
        if (j.exe.empty()) continue;
        const ScanRecord got = scanOne(j, chooseLimitMs, &closing);
        if (closing) return Found::NotHere;
        {
            std::lock_guard<std::mutex> lock(mu);
            learn(got);
        }
        saveRegistry();
        if (known(want.pluginId, want.format, found)) return Found::Yes;
    }
    return Found::NotHere;
}

std::vector<PluginRegistryEntry> PluginHostManager::scan(const ScanAsk& ask) {
    if (!hostingAllowed()) return listPlugins();
    const ScanTools with = tools();
    auto jobs = bundlesIn(ask.dirs, with);
    if (ask.units) for (auto& j : audioUnits(ask.maker, with)) jobs.push_back(std::move(j));
    auto may = jobs;
    if (consent != nullptr) may.erase(std::remove_if(may.begin(), may.end(), [&](const ScanJob& j) { // (nobody is asked here: only what may run does)
        const std::string kind = fs::path(j.what).extension().string();
        return !consent->trusts(programAt(j.what[0] != '/' || kind == ".component" ? PluginFormat::AU : kind == ".vst3" ? PluginFormat::VST3 : PluginFormat::CLAP, j.what));
    }), may.end());
    const auto found = scanAll(may, ask.again ? std::vector<ScanRecord>() : scanRecords(), with);
    if (closing) return listPlugins(); // (cut short: what was not reached is not bad)
    {
        std::lock_guard<std::mutex> lock(mu);
        for (const auto& r : found) learn(r);
        forget(jobs, ask.units && ask.maker.empty());
    }
    saveRegistry();
    return listPlugins();
}

std::vector<ScanRecord> PluginHostManager::scanRecords() const {
    std::lock_guard<std::mutex> lock(mu);
    return scanned;
}

std::vector<PluginRegistryEntry> PluginHostManager::listPlugins() const {
    std::lock_guard<std::mutex> lock(mu);
    return registry;
}

std::shared_ptr<ExternalHostSlot> PluginHostManager::loadSlot(const std::string& slotId,
                                                              const PluginSlotSpec& spec,
                                                              double sampleRate, int maxBlock,
                                                              std::string* errorOut) {
    auto s = make(spec, { sampleRate, maxBlock, false, {} }, errorOut);
    if (!closing) put(slotId, s);
    return s;
}

std::shared_ptr<ExternalHostSlot> PluginHostManager::make(const PluginSlotSpec& spec, const Making& how, std::string* errorOut, bool* refused) {
    auto s = std::make_shared<ExternalHostSlot>();
    s->spec = spec;
    s->spec.stateBlob = {}; // (the plug-in has it from here on: one copy of a large thing is enough)
    if (refused != nullptr) *refused = false;
    if (isBlacklisted(spec.pluginId)) {
        s->spec.state = PluginState::Crashed;
        s->spec.lastError = "Plugin is blacklisted";
        if (errorOut) *errorOut = s->spec.lastError;
        return s;
    }

#if S88_HAS_POSIX_IPC
    const ScanTools with = tools();
    const bool ours = spec.format == PluginFormat::CLAP || spec.pluginId.rfind("builtin://", 0) == 0;
    auto client = std::make_shared<SandboxClientInstance>(ours ? with.worker : with.helper, spec);
    client->onState = onState;
    if (onWindow) client->onWindow = [tell = onWindow, who = client->serial](const PluginWindowNews& n) { tell(who, n); };
    {
        std::lock_guard<std::mutex> lock(mu);
        if (closing) return s;
        opening.erase(std::remove_if(opening.begin(), opening.end(), [](const auto& w) { return w.expired(); }), opening.end());
        opening.push_back(client);
    }
    if (how.born) how.born(client);
    if (client->startAndLoad(errorOut)) {
        // (before it is prepared: what it says of its latency is then right)
        if (!spec.stateBlob.empty() && !client->setState(spec.stateBlob) && refused != nullptr) *refused = true;
        for (const auto& [id, v] : spec.params) client->setParam(id, v);
        client->prepare(how.rate, how.maxBlock, how.offline);
        s->spec = client->spec();
        if (client->health() != PluginState::Live) { // (it opened, and went as it was set or prepared)
            s->spec.state = client->health();
            s->spec.lastError = client->trouble();
            if (errorOut) *errorOut = s->spec.lastError;
            return s;
        }
        s->live = client;
        const std::string on = [&] { std::lock_guard<std::mutex> lock(mu); return inDevice ? device : std::string(); }();
        if (!on.empty() && !how.offline) if (const uint32_t port = deviceWorkgroupPort(on); port != 0) {
            client->setWorkgroup(port);
#if defined(__APPLE__)
            mach_port_deallocate(mach_task_self(), port);
#endif
        }
    } else {
        s->spec.state = client->health();
        s->spec.lastError = client->trouble();
    }
#else
    (void) how;
    s->spec.state = PluginState::Missing;
    s->spec.lastError = "Plug-ins cannot be hosted here";
    if (errorOut) *errorOut = s->spec.lastError;
#endif
    return s;
}

void PluginHostManager::put(const std::string& slotId, const std::shared_ptr<ExternalHostSlot>& s) {
    {
        std::lock_guard<std::mutex> lock(mu);
        if (s) slots[slotId] = s;
        else slots.erase(slotId);
    }
    int t = -1, p = -1;
    unsigned generation = 0;
    if (place && std::sscanf(slotId.c_str(), "t%d.p%d@%u", &t, &p, &generation) >= 2) place(t, p, s, generation);
}

std::pair<double, int> PluginHostManager::playing(double otherwise, int otherBlock) const {
    std::lock_guard<std::mutex> lock(mu);
    return { rate > 0 ? rate : otherwise, block > 0 ? block : otherBlock };
}

void PluginHostManager::prepareAll(double sampleRate, int maxBlock) {
    std::vector<std::shared_ptr<ExternalHostSlot>> all;
    {
        std::lock_guard<std::mutex> lock(mu);
        rate = sampleRate;
        block = maxBlock;
        for (const auto& [id, s] : slots) if (s->live) all.push_back(s);
    }
    for (const auto& s : all) s->live->prepare(sampleRate, maxBlock);
}

bool PluginHostManager::known(const std::string& pluginId, PluginFormat format, PluginSlotSpec& found) const {
    std::lock_guard<std::mutex> lock(mu);
    if (!workerExe.empty() && pluginId.rfind("builtin://", 0) == 0) { // (the probes in our own worker)
        found.pluginId = pluginId;
        found.format = PluginFormat::CLAP;
        return true;
    }
    for (const auto& e : registry) {
        if (e.spec.pluginId != pluginId || e.spec.format != format) continue;
        found = e.spec;
        return true;
    }
    return false;
}

void PluginHostManager::moveSlots(const std::vector<std::pair<std::string, std::shared_ptr<ExternalHostSlot>>>& to) {
    for (const auto& [id, s] : to) put(id, nullptr); // (first: a plug-in is never in two places)
    for (const auto& [id, s] : to) if (s) put(id, s);
}

void PluginHostManager::giveUp() {
    closing = true;
#if S88_HAS_POSIX_IPC
    std::vector<std::shared_ptr<ExternalPluginInstance>> all;
    {
        std::lock_guard<std::mutex> lock(mu);
        for (const auto& w : opening) if (auto x = w.lock()) all.push_back(std::move(x));
        for (const auto& [id, s] : slots) if (s->live) all.push_back(s->live);
    }
    for (const auto& x : all) if (auto* c = dynamic_cast<SandboxClientInstance*>(x.get())) c->giveUp();
#endif
}

void PluginHostManager::unloadSlot(const std::string& slotId) { put(slotId, nullptr); }

void PluginHostManager::joinDevice(const std::string& deviceName) {
#if defined(__APPLE__) && S88_HAS_POSIX_IPC
    std::vector<std::shared_ptr<ExternalHostSlot>> all;
    {
        std::lock_guard<std::mutex> lock(mu);
        device = deviceName;
        inDevice = true;
        for (const auto& [id, s] : slots) if (s->live) all.push_back(s);
    }
    if (all.empty()) return;
    const uint32_t port = deviceWorkgroupPort(deviceName);
    if (port == 0) return;
    for (const auto& s : all) if (auto* c = dynamic_cast<SandboxClientInstance*>(s->live.get())) c->setWorkgroup(port);
    mach_port_deallocate(mach_task_self(), port);
#else
    (void) deviceName;
#endif
}

std::shared_ptr<ExternalHostSlot> PluginHostManager::slot(const std::string& slotId) const {
    std::lock_guard<std::mutex> lock(mu);
    const auto it = slots.find(slotId);
    return it == slots.end() ? nullptr : it->second;
}

bool PluginHostManager::reloadSlot(const std::string& slotId, double sampleRate, int maxBlock, std::string* errorOut) {
    auto s = slot(slotId);
    if (!s) {
        if (errorOut) *errorOut = "Unknown plugin slot: " + slotId;
        return false;
    }
    // another in its place, with the state the last one gave: the engine may still be playing the old one, which goes when
    // nothing has it any more
    PluginSlotSpec spec = s->spec;
    if (std::vector<uint8_t> state; s->live && s->live->getState(state)) spec.stateBlob = std::move(state);
    spec.state = PluginState::Empty;
    spec.lastError.clear();
    const auto next = loadSlot(slotId, spec, sampleRate, maxBlock, errorOut);
    return next->live != nullptr;
}

bool PluginHostManager::answers(const std::string& cmd) {
    if (cmd == "host.loadPlugin" || cmd == "host.unloadPlugin") return false; // (what is loaded is what the song has, however the page asks)
    return hostingAllowed();
}

Json PluginHostManager::callBridge(const std::string& cmd, const Json& args, bool& handled) {
    handled = true;
    if (cmd == "host.scanPlugins") {
        glance(true);
        {
            std::lock_guard<std::mutex> lock(mu);
            forget({}, false);
        }
        saveRegistry();
        return listed();
    }
    if (cmd == "host.listPlugins") {
        glance(false);
        return listed();
    }
    if (cmd == "host.choosePlugin") return choose(args[0]["key"].str("")); // it is opened, if whoever sits here agrees: {plugins}, {no}, or {error}
    if (cmd == "host.loadPlugin") {
        const Json& req = args[0];
        const std::string slotId = req["slotId"].str("default");
        const PluginSlotSpec spec = specFromJson(req);
        const auto [sr, bs] = playing(req["sampleRate"].num(48000), req["maxBlock"].integer(512));
        std::string err;
        auto s = loadSlot(slotId, spec, sr, bs, &err);
        Json out = specToJson(s->spec);
        if (const std::string why = s->live ? s->live->trouble() : ""; !why.empty()) out.set("lastError", why);
        out.set("ok", s->live != nullptr && s->currentState() == PluginState::Live);
        out.set("slotId", slotId);
        if (!err.empty()) out.set("error", err);
        return out;
    }
    if (cmd == "host.params") { // what an open one has to turn, and where each is now (it is asked: not for a thread that must not wait)
        const auto s = slot(args[0]["slotId"].str(""));
        Json out = Json::array();
        if (s && s->live) for (const auto& p : s->live->parameters()) {
            Json o = Json::object();
            o.set("id", double(p.id));
            o.set("name", p.name);
            o.set("value", s->live->getParam(p.id));
            out.push(o);
        }
        return out;
    }
    if (cmd == "host.unloadPlugin") {
        unloadSlot(args[0].isObject() ? args[0]["slotId"].str("") : args[0].str(""));
        Json out = Json::object();
        out.set("ok", true);
        return out;
    }
    if (cmd == "host.reloadPlugin") {
        const std::string slotId = args[0].isObject() ? args[0]["slotId"].str("") : args[0].str("");
        std::string err;
        const auto [sr, bs] = playing(48000, 512);
        const bool ok = reloadSlot(slotId, sr, bs, &err);
        Json out = Json::object();
        out.set("ok", ok);
        if (!err.empty()) out.set("error", err);
        return out;
    }
    handled = false;
    return Json();
}

} // namespace s88::host
