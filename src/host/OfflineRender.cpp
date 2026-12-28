#include "OfflineRender.h"
#include "PluginConsent.h"
#include "SandboxClient.h"
#include "SongPlugins.h"
#include "../stellate88/Files.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <cerrno>
#include <map>
#if !defined(_WIN32)
#include <unistd.h>
#endif

namespace fs = std::filesystem;
namespace s88::host {
namespace {

constexpr float silent = 3.2e-5f; // -90 dB: a tail is over once it has been under this for a while

constexpr uint64_t wavMost = 0xFFFFFFFFu; // (its sizes are 32 bits)
constexpr int namesMost = 10000;          // "Song 2", "Song 3"... until one is free

std::string numbered(const std::string& name, int k) {
    const fs::path p(name);
    return k < 2 ? name : (p.parent_path() / (p.stem().string() + " " + std::to_string(k) + p.extension().string())).string();
}

// Gives a file its name if nothing has that name yet; errno says why not. One step, so that nobody comes in between
bool nameIt(const std::string& from, const std::string& to) {
#if defined(__APPLE__)
    if (::renamex_np(from.c_str(), to.c_str(), RENAME_EXCL) == 0) return true;
    if (errno != ENOTSUP && errno != EINVAL) return false; // (a disk of another make cannot)
#elif !defined(_WIN32)
    if (::link(from.c_str(), to.c_str()) == 0) { ::unlink(from.c_str()); return true; }
    if (errno != EPERM && errno != ENOTSUP && errno != EOPNOTSUPP) return false;
#endif
    std::error_code e;
    if (fs::exists(fs::symlink_status(to, e))) { errno = EEXIST; return false; }
    return ::rename(from.c_str(), to.c_str()) == 0;
}

// ---- a WAV file as it is written: under another name until it is whole, so that one half written is never taken for one
class WavOut {
public:
    WavOut(const std::string& folder, const RenderJob::File& f, double r, const std::string& format)
        : path((fs::path(folder) / f.name).string()), bits(format == "16" ? 16 : format == "32f" ? 32 : 24), rate(uint32_t(std::lround(r))), chunk(f.chunk), dither(f.seed) {
        std::error_code e;
        fs::create_directories(fs::path(path).parent_path(), e);
        part = path + "." + std::to_string(externalNow()) + ".part"; // (another copy of the app may be at the same song)
        out = std::fopen(part.c_str(), "wbx");
        head(0);
    }
    ~WavOut() {
        if (out != nullptr) std::fclose(out);
        std::error_code e;
        if (!whole && !part.empty()) fs::remove(part, e);
    }
    void add(const float* l, const float* r, int n) {
        bytes.clear();
        for (int i = 0; i < n; ++i) for (const float x : { l[i], r[i] }) {
            peak = std::max(peak, std::fabs(x));
            if (bits == 32) { uint32_t u; std::memcpy(&u, &x, 4); put(u, 4); continue; }
            const double full = bits == 16 ? 32768 : 8388608;
            double q = double(x) * full;
            if (bits == 16) { const double a = chance(); q += a - chance(); } // (two steps wide, a triangle: a quiet sound fades into hiss and not into distortion)
            q = std::floor(q + 0.5);
            if (!(q <= full - 1 && q >= -full)) { ++over; q = q < 0 ? -full : full - 1; }
            put(uint32_t(int32_t(q)), size_t(bits) / 8);
        }
        well = well && out != nullptr && std::fwrite(bytes.data(), 1, bytes.size(), out) == bytes.size();
        frames += n;
        well = well && headed + uint64_t(frames) * uint64_t(bits / 4) < wavMost;
    }
    bool ok() const { return well; }
    bool end(int64_t keep) { // cut to so many frames, and given its name
        frames = std::min(frames, keep);
        if (well) { std::fseek(out, 0, SEEK_SET); head(frames); }
        if (out != nullptr) well = std::fclose(out) == 0 && well;
        out = nullptr;
        std::error_code e;
        if (well) fs::resize_file(part, uintmax_t(headed) + uintmax_t(frames) * uintmax_t(bits / 4), e);
        if (!well || e) return false;
        const std::string wanted = path;
        for (int k = 1; k < namesMost; ++k) { // (another export took its name while this one was made)
            path = numbered(wanted, k);
            if (nameIt(part, path)) return whole = true;
            if (errno != EEXIST) return false;
        }
        return false;
    }
    std::string path;
    float peak = 0;
    long over = 0;

private:
    void put(uint32_t v, size_t n) { for (size_t k = 0; k < n; ++k) bytes.push_back(uint8_t(v >> 8 * k)); }
    void put(const char* four) { bytes.insert(bytes.end(), four, four + 4); }
    void head(int64_t n) {
        const bool real = bits == 32;
        const uint32_t data = uint32_t(n * bits / 4), extra = (real ? 14u : 0u) + uint32_t(chunk.size());
        bytes.clear();
        put("RIFF"); put(36 + extra + data, 4); put("WAVE");
        put("fmt "); put(real ? 18 : 16, 4); put(real ? 3 : 1, 2); put(2, 2); put(rate, 4); put(rate * uint32_t(bits / 4), 4); put(uint32_t(bits / 4), 2); put(uint32_t(bits), 2);
        if (real) { put(0, 2); put("fact"); put(4, 4); put(uint32_t(n), 4); }
        bytes.insert(bytes.end(), chunk.begin(), chunk.end());
        put("data"); put(data, 4);
        headed = bytes.size();
        well = well && out != nullptr && std::fwrite(bytes.data(), 1, bytes.size(), out) == bytes.size();
    }
    double chance() { dither ^= dither << 13; dither ^= dither >> 17; dither ^= dither << 5; return dither / 4294967296.0; }
    const int bits;
    const uint32_t rate;
    const std::vector<uint8_t> chunk;
    uint32_t dither;
    std::FILE* out = nullptr;
    std::string part;
    std::vector<uint8_t> bytes;
    size_t headed = 0;
    int64_t frames = 0;
    bool well = true, whole = false;
};

// ---- the page's automation. "setText" changes values inside a text of the song that is JSON itself (a studio's state)
class Told {
public:
    Told(Studio& s, const RenderJob& j) : studio(s), list(j.automation), times(j.times) {}
    void upTo(double seconds) {
        const double pos = place(seconds);
        for (; at < list.size() && list[at][0].num(0) <= pos + 1e-6; ++at) say(list[at]);
    }
private:
    double place(double t) const { // seconds from the song's start, as sixteenths
        const size_t n = times.size() - 1;
        if (t >= times[n]) return double(n) + (t - times[n]) / std::max(1e-9, times[n] - times[n - 1]);
        const size_t lo = size_t(std::max<ptrdiff_t>(0, std::upper_bound(times.begin(), times.end(), t) - times.begin() - 1));
        return double(lo) + (t - times[lo]) / std::max(1e-12, times[lo + 1] - times[lo]);
    }
    template <class J> static J* step(J& o, const Json& k) {
        if (!k.isNumber()) { for (auto& [name, v] : o.members()) if (name == k.str()) return &v; return nullptr; }
        const int i = k.integer(-1);
        return i >= 0 && size_t(i) < o.items().size() ? &o.items()[size_t(i)] : nullptr;
    }
    void call(const std::string& cmd, const Json& args) { bool handled = false; studio.call(cmd, args, handled); }
    void say(const Json& x) {
        const std::string cmd = x[1].str("");
        Json args = Json::array();
        if (cmd != "setText") {
            if (cmd == "setSong" || cmd == "setValues") texts.clear();
            for (size_t i = 2; i < x.size(); ++i) args.push(x[i]);
            call(cmd, args);
            return;
        }
        const std::string key = x[2].dump();
        auto t = texts.find(key);
        if (t == texts.end()) {
            const Json* o = &studio.song();
            for (const auto& k : x[2].items()) if (o != nullptr) o = step(*o, k);
            if (o == nullptr) return;
            t = texts.emplace(key, Json::parse(o->str(""))).first;
        }
        for (const auto& e : x[3].items()) {
            Json* o = &t->second;
            for (size_t i = 0; o != nullptr && i + 1 < e[0].size(); ++i) o = step(*o, e[0][i]);
            if (o == nullptr || e[0].size() == 0) continue;
            const Json& last = e[0][e[0].size() - 1];
            if (Json* const v = step(*o, last)) *v = e[1];
            else if (!last.isNumber() && o->isObject()) o->set(last.str(), e[1]);
        }
        Json one = Json::array(), all = Json::array();
        one.push(x[2]);
        one.push(t->second.dump());
        all.push(one);
        args.push(all);
        call("setValues", args);
    }
    Studio& studio;
    const Json& list;
    const std::vector<double>& times;
    std::map<std::string, Json> texts;
    size_t at = 0;
};

bool safeName(const std::string& name) { // (the page's, and it becomes a path)
    if (name.empty() || fs::path(name).is_absolute()) return false;
    const fs::path p(name); // (a path's parts are its own: what this makes must outlive the walk through it)
    return std::none_of(p.begin(), p.end(), [](const fs::path& x) {
        const std::string s = x.string();
        const bool odd = std::any_of(s.begin(), s.end(), [](char c) { return uint8_t(c) < 32 || c == 127 || c == ':' || c == '\\'; });
        return s.empty() || s == ".." || s == "." || odd || s.size() > 200; // (a disk has 255 bytes for a name, and this may add to it)
    });
}
} // namespace

RenderJob renderJobFrom(const Json& j) {
    RenderJob r;
    r.song = j["song"].isString() ? Json::parse(j["song"].str()) : j["song"];
    r.rate = std::clamp(j["rate"].num(48000), 8000.0, 384000.0);
    for (const auto& t : j["times"].items()) r.times.push_back(t.num(0));
    r.from = j["from"].integer(0);
    r.to = j["to"].integer(0);
    r.tail = std::clamp(j["tail"].num(10), 0.0, 120.0);
    r.automation = j["automation"];
    r.all = !j["needs"].isArray();
    for (const auto& t : j["needs"].items()) r.needs.insert(t.integer(-1));
    for (const auto& k : j["take"].items()) r.take.push_back(k.integer(-1));
    for (const auto& f : j["files"].items()) {
        RenderJob::File x;
        x.of = f["of"].integer(RenderJob::File::Mix);
        x.adds = f["adds"].num(0) != 0;
        x.name = f["name"].str("");
        x.seed = uint32_t(f["seed"].num(1));
        decodeBase64(f["chunk"].str(""), x.chunk);
        r.files.push_back(std::move(x));
    }
    r.format = j["format"].str("24");
    return r;
}

std::string placeFiles(RenderJob& job, const std::string& under, const std::string& name, std::string& error) {
    const bool one = job.files.size() == 1 && !fs::path(job.files[0].name).has_parent_path();
    const std::string base = safeName(name) && !fs::path(name).has_parent_path() ? name : "Untitled";
    std::error_code e;
    fs::create_directories(under, e);
    for (int k = 1; !e && k < namesMost; ++k) {
        const std::string as = base + (k > 1 ? " " + std::to_string(k) : "");
        const fs::path to = fs::path(under) / (one ? as + ".wav" : as);
        // (a folder is made in the same step that finds its name free; a file is given its name so when it is whole)
        const bool free = one ? !fs::exists(fs::symlink_status(to, e)) : !fs::exists(fs::symlink_status(to, e)) && fs::create_directory(to, e);
        if (e.value() == ENOENT) e.clear(); // (that it is not there is what was hoped for)
        if (!free) continue;
        job.folder = one ? under : to.string();
        job.ownFolder = !one;
        if (one) job.files[0].name = as + ".wav";
        return to.string();
    }
    error = "Nothing can be written in " + under + (e ? ": " + e.message() : std::string());
    return {};
}

void OfflineRender::stop() {
    stopping = true;
    std::vector<std::shared_ptr<ExternalPluginInstance>> all;
    {
        const std::lock_guard<std::mutex> lock(mu);
        for (const auto& w : made_) if (auto p = w.lock()) all.push_back(std::move(p));
    }
    for (const auto& p : all) p->giveUp();
}

// Every plug-in that would be heard, as the song has it. One that cannot be is no reason for a silent take that looks like a
// good one: there is none then, and it says why
bool OfflineRender::open(Studio& studio, std::string& error) {
    std::vector<std::tuple<int, std::string, PluginSlotSpec>> want;
    std::string uid;
    studio.withSong([&](const Song& s) {
        uid = s.uid;
        for (int t = 0; t < s.nTracks; ++t) for (const auto& p : s.tracks[size_t(t)].plugins) if (!p.bypass) want.emplace_back(t, s.tracks[size_t(t)].name, p);
    });
    for (const auto& [t, track, p] : want) {
        const std::string name = (p.name.empty() ? p.pluginId : p.name) + " (" + track + ")";
        PluginSlotSpec spec;
        const bool no = mgr.consent != nullptr && mgr.consent->of(uid, { p.pluginId, p.stateRef, p.format, mgr.programsOf(p) }) != PluginConsent::Word::Yes;
        const auto is = no ? PluginHostManager::Found::MayNot : mgr.find(p, spec);
        if (is == PluginHostManager::Found::MayNot) { error = "You have not agreed yet that this song opens " + name; return false; }
        if (is == PluginHostManager::Found::NotHere) { error = name + " is not on this Mac"; return false; }
        if (!p.stateRef.empty() && !store.get(p.stateRef, spec.stateBlob)) { error = "What " + name + " was set to is not on this Mac"; return false; }
        spec.params = p.params;
        bool refused = false;
        std::string why;
        PluginHostManager::Making how { studio.engine().sampleRate(), block, true, {} };
        how.born = [this](const std::shared_ptr<ExternalPluginInstance>& x) {
            {
                const std::lock_guard<std::mutex> lock(mu);
                made_.push_back(x);
            }
            if (stopping) x->giveUp();
        };
        const auto slot = mgr.make(spec, how, &why, &refused);
        if (stopping) return false;
        if (!slot->live || refused) { error = name + (refused ? " would not take what it was set to" : " did not open: " + (why.empty() ? slot->spec.lastError : why)); return false; }
        SongPlugins::setMacros(p, *slot->live);
        slot->know(slot->live->parameters());
        opened.push_back({ name, slot });
        studio.engine().setExternalSlot(t, p.slot, slot);
    }
    return true;
}

std::string OfflineRender::wrong() const {
    for (const auto& o : opened) {
        if (o.slot->live->health() != PluginState::Live) return o.name + ": " + o.slot->live->trouble();
        if (o.slot->spoiled()) return o.name + " gave back what is no sound";
        if (o.moves >= 0 && o.slot->lateMoves() != o.moves) return o.name + " changed how late it is while the song was rendered, so the parts would not be together";
#if S88_HAS_POSIX_IPC
        if (const auto* const c = dynamic_cast<const SandboxClientInstance*>(o.slot->live.get()); c != nullptr) {
            if (c->count().missed > 0) return o.name + " did not answer in time";
            if (int64_t(c->refusals()) > o.refused && o.refused >= 0) return o.name + " did not play a part of it";
        }
#endif
    }
    return {};
}

// (what was begun and came to nothing leaves nothing: not a file, nor the folders that were made for them)
RenderMade OfflineRender::run(const RenderJob& job, const RenderLoan& loan, const std::function<void(double)>& progress) {
    RenderMade made = make(job, loan, progress);
    if (!job.ownFolder) return made;
    std::error_code e;
    for (const auto& f : job.files) for (fs::path p = fs::path(f.name).parent_path(); !p.empty(); p = p.parent_path()) fs::remove(fs::path(job.folder) / p, e);
    fs::remove(job.folder, e); // (each only if it is empty)
    return made;
}

RenderMade OfflineRender::make(const RenderJob& job, const RenderLoan& loan, const std::function<void(double)>& progress) {
    RenderMade made;
    const int64_t began = externalNow();
    if (stopping) { made.stopped = true; return made; } // (while it waited its turn)
    const bool range = job.from >= 0 && job.to > job.from && size_t(job.to) < job.times.size();
    if (!range || !job.song["tracks"].isArray()) { made.error = "There is nothing to render"; return made; }
    for (const auto& f : job.files) if (!safeName(f.name) || f.of < RenderJob::File::Rest || f.of >= Engine::stemCount - 1) { made.error = "That is no name for a file: " + f.name; return made; }
    for (const int k : job.take) if (k < 0 || k >= Engine::stemCount - 1) { made.error = "There is no such stem"; return made; }

    const auto studio = std::make_unique<Studio>();
    studio->engine().setHosting(true);
    studio->sungNow(true); // (a sung take is made before it is needed, not after)
    studio->sung.cache = loan.sung;
    studio->bankForRestore() = loan.bank;
    studio->mediaForRestore() = loan.media;
    studio->prepare(job.rate, block);
    Json song = job.song;
    if (!job.all) if (Json* const tracks = song.find("tracks")) // (a track that is not heard needs no plug-in opened)
        for (size_t t = 0; t < tracks->size(); ++t) if (job.needs.count(int(t)) == 0) tracks->at(t).set("extPlugins", Json::array());
    if (!studio->setSong(std::move(song))) { made.error = "The engine would not take the song"; return made; }
    if (open(*studio, made.error)) play(*studio, job, loan, progress, made);
    if (made.error.empty()) made.error = wrong();
    if (stopping) { made.stopped = true; made.error.clear(); }
    if (made.stopped || !made.error.empty()) {
        std::error_code e;
        for (const auto& f : made.files) fs::remove(f.path, e);
        made.files.clear();
        made.take = nullptr;
    }
    opened.clear();
    made.took = double(externalNow() - began) * 1e-9;
    return made;
}

void OfflineRender::play(Studio& studio, const RenderJob& job, const RenderLoan& loan, const std::function<void(double)>& progress, RenderMade& made) {
    Engine& e = studio.engine();
    const double rate = job.rate;
    const auto call = [&](const char* cmd, Json arg) { Json a = Json::array(); if (!arg.isNull()) a.push(std::move(arg)); bool handled = false; studio.call(cmd, a, handled); };
    std::vector<float> L(block), R(block), stems(size_t(Engine::stemCount) * 2 * block), sum[2];
    for (auto& x : sum) x.assign(block, 0.f);
    e.setStems(stems.data(), block);
    // a second of silence: an engine new to a song glides to its tempo, and hears how late its plug-ins are
    for (int i = 0; i < int(rate) && !stopping; i += block) { e.process(L.data(), R.data(), nullptr, block); if (i % (block * 64) == 0) studio.idle(); }

    for (auto& o : opened) { // (from here on each is to stay as it is)
        o.moves = o.slot->lateMoves();
#if S88_HAS_POSIX_IPC
        if (const auto* const c = dynamic_cast<const SandboxClientInstance*>(o.slot->live.get()); c != nullptr) o.refused = int64_t(c->refusals());
#endif
    }
    const int pdc = e.pdcDelay(), late = e.latencySamples(); // (its stems are not as late as its mix: the master is after them)
    made.late = job.take.empty() ? late : pdc;
    const int64_t stopAt = std::llround((job.times[size_t(job.to)] - job.times[size_t(job.from)]) * rate), most = stopAt + std::llround(job.tail * rate);
    const int more = std::max(late, pdc); // (what is sounding is that much behind what is played)
    const int64_t quietFor = std::llround(job.take.empty() ? rate / 2 : rate * 3) + more;
    // (what cannot come to anything is said now, and not after the song has been played through)
    const uint64_t frameBytes = job.format == "16" ? 4 : job.format == "32f" ? 8 : 6;
    if (!job.take.empty() && (double(stopAt) > rate * takeSecsMost || stopAt * 8 > loan.room)) { made.error = "There is no room for another take so long"; return; }
    if (!job.files.empty()) {
        if (uint64_t(stopAt) * frameBytes >= wavMost) { made.error = "That is longer than a WAV file can be"; return; }
        std::error_code no;
        const auto disk = fs::space(job.ownFolder ? fs::path(job.folder) : fs::path(job.folder).empty() ? fs::path(".") : fs::path(job.folder), no);
        if (!no && disk.available < uint64_t(stopAt) * frameBytes * job.files.size()) { made.error = "There is not enough room on the disk"; return; }
    }
    TakeWriter take { int(std::lround(rate)) };
    std::vector<std::unique_ptr<WavOut>> files;
    int rest = -1;
    for (size_t i = 0; i < job.files.size(); ++i) {
        files.push_back(std::make_unique<WavOut>(job.folder, job.files[i], rate, job.format));
        if (job.files[i].of == RenderJob::File::Rest) rest = int(i);
        if (!files.back()->ok()) { made.error = "It cannot be written: " + files.back()->path; return; }
    }
    const auto stem = [&](int k, int c) { return stems.data() + size_t(k * 2 + c) * block; };
    std::vector<float> both(block * 2);

    call("transport", [] { Json o = Json::object(); o.set("mode", "SONG"); o.set("rec", false); o.set("metro", false); return o; }());
    call("locate", [&] { Json o = Json::object(); o.set("bar", job.from / 16); return o; }());
    call("play", {});
    Told told(studio, job);
    int64_t done = 0, chores = 0, quiet = 0, end = stopAt;
    bool stopped = false, room = true;
    while (!stopping) {
        if (!stopped && done >= stopAt) { call("stop", {}); stopped = true; }
        const bool tail = job.tail > 0;
        if (stopped && done >= (tail ? most : stopAt) + more) { end = tail ? most : stopAt; break; }
        told.upTo(job.times[size_t(job.from)] + double(done) / rate);
        const int n = int(std::min<int64_t>(block, stopped ? (tail ? most : stopAt) + more - done : stopAt - done));
        e.process(L.data(), R.data(), nullptr, n);
        // (frame i of this block is frame done - late + i of what is kept)
        const auto part = [&](int by) { return std::pair<int, int> { int(std::clamp<int64_t>(by - done, 0, n)), n }; };
        float pk = 0;
        if (!job.take.empty()) {
            for (int c = 0; c < 2; ++c) {
                std::fill(sum[c].begin(), sum[c].end(), 0.f);
                for (const int k : job.take) for (int i = 0; i < n; ++i) sum[c][size_t(i)] += stem(k, c)[i];
                for (int i = 0; i < n; ++i) { both[size_t(i * 2 + c)] = sum[c][size_t(i)]; pk = std::max(pk, std::fabs(sum[c][size_t(i)])); }
            }
            const auto [a, b] = part(pdc);
            if (b > a) room = take.add(both.data() + a * 2, b - a) && take.frames() * 8 <= loan.room && double(take.frames()) <= rate * (takeSecsMost + 4);
        } else for (int i = 0; i < n; ++i) pk = std::max({ pk, std::fabs(L[size_t(i)]), std::fabs(R[size_t(i)]) });
        if (rest >= 0) for (int c = 0; c < 2; ++c) {
            std::copy_n(stem(Engine::stemCount - 1, c), n, sum[c].begin());
            for (const auto& f : job.files) if (f.of >= 0 && f.adds) for (int i = 0; i < n; ++i) sum[c][size_t(i)] -= stem(f.of, c)[i];
        }
        for (size_t k = 0; k < files.size(); ++k) {
            const auto& f = job.files[k];
            const bool mix = f.of == RenderJob::File::Mix;
            const auto [a, b] = part(mix ? late : pdc);
            if (b <= a) continue;
            const int s = f.of >= 0 ? f.of : Engine::stemCount - 1;
            const float* const l = mix ? L.data() : int(k) == rest ? sum[0].data() : stem(s, 0);
            const float* const r = mix ? R.data() : int(k) == rest ? sum[1].data() : stem(s, 1);
            files[k]->add(l + a, r + a, b - a);
            if (!files[k]->ok()) { made.error = "It could not be written (the disk may be full): " + files[k]->path; return; }
        }
        if (!room) { made.error = "There is no room for another take so long"; return; }
        if (!wrong().empty()) return; // (at once: each block it does not answer takes seconds)
        done += n;
        if (stopped && tail) {
            quiet = pk < silent ? quiet + n : 0;
            if (quiet >= quietFor) { end = std::max(stopAt, done - more); break; }
        }
        if (double(done - chores) >= rate / 30) { // (as often as the page has them done)
            chores = done;
            studio.idle();
            if (progress) progress(std::min(1.0, double(done) / std::max(1.0, double(stopAt) + (tail ? rate : 0.0))));
        }
    }
    if (stopping) return;
    if (e.pdcDelay() != pdc) { made.error = "A plug-in changed how late it is while the song was rendered, so the parts would not be together"; return; }
    made.seconds = double(end) / rate;
    if (!job.take.empty()) {
        take.cut(long(end));
        made.take = take.done();
        if (!made.take) { made.error = "There is nothing in the take"; return; }
    }
    for (size_t k = 0; k < files.size(); ++k) {
        const auto& f = job.files[k];
        if (f.of >= 0 ? files[k]->peak <= 0 : f.of == RenderJob::File::Rest && files[k]->peak <= 1e-5f) continue; // (nothing in it: under -100 dB the rest is only the rounding of the sum)
        if (!files[k]->end(end)) { made.error = "It could not be written: " + files[k]->path; return; }
        std::error_code none;
        made.bytes += fs::file_size(files[k]->path, none);
        made.files.push_back({ (fs::path(f.name).parent_path() / fs::path(files[k]->path).filename()).string(), files[k]->path, files[k]->peak, files[k]->over, f.adds });
    }
}

} // namespace s88::host
