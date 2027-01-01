// SPDX-License-Identifier: MIT
#include "App.h"
#include "Files.h"
#include "SampleImport.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <set>
#include <sys/stat.h>
#if defined(__SSE2__)
#include <immintrin.h>
#endif

namespace fs = std::filesystem;

namespace s88::app {
namespace {

// Numbers too small to hear would each cost a hundred times the work of the rest.
struct NoDenormals {
#if defined(__aarch64__)
    uint64_t was;
    NoDenormals() { __asm__ volatile("mrs %0, fpcr" : "=r"(was)); const uint64_t now = was | (1u << 24); __asm__ volatile("msr fpcr, %0" : : "r"(now)); }
    ~NoDenormals() { __asm__ volatile("msr fpcr, %0" : : "r"(was)); }
#elif defined(__SSE2__)
    unsigned was = _mm_getcsr();
    NoDenormals() { _mm_setcsr(was | 0x8040); }
    ~NoDenormals() { _mm_setcsr(was); }
#endif
};

std::string text(const Bytes& b) { return std::string(b.begin(), b.end()); }

bool readFile(const fs::path& at, Bytes& out) {
    std::FILE* f = std::fopen(at.c_str(), "rb");
    if (!f) return false;
    std::error_code bad;
    const auto size = fs::file_size(at, bad);
    bool ok = !bad;
    if (ok) {
        out.resize(size_t(size));
        ok = std::fread(out.data(), 1, out.size(), f) == out.size();
    }
    std::fclose(f);
    return ok;
}

// Whole or not at all: written beside its place, then put there.
bool writeFile(const fs::path& at, const std::function<bool(std::FILE*)>& body) {
    const fs::path part = at.string() + ".part";
    std::FILE* f = std::fopen(part.c_str(), "wb");
    if (!f) return false;
    const bool wrote = body(f);
    const bool closed = std::fclose(f) == 0;
    std::error_code bad;
    if (wrote && closed) fs::rename(part, at, bad);
    if (wrote && closed && !bad) return true;
    fs::remove(part, bad);
    return false;
}
bool writeFile(const fs::path& at, const std::string& s) {
    return writeFile(at, [&](std::FILE* f) { return std::fwrite(s.data(), 1, s.size(), f) == s.size(); });
}

bool writeTake(std::FILE* f, const Take& t) {
    for (long at = 0; at < t.n;) {
        const float* p = nullptr;
        const long n = t.run(at, Take::partFrames, p);
        if (n <= 0 || std::fwrite(p, 8, size_t(n), f) != size_t(n)) return false;
        at += n;
    }
    return true;
}
bool writeShorts(std::FILE* f, const Frames& x) {
    std::vector<int16_t> out(x.size());
    for (size_t i = 0; i < out.size(); ++i) out[i] = int16_t(std::lround(std::clamp(x[i], -1.f, 1.f) * 32767));
    return std::fwrite(out.data(), 2, out.size(), f) == out.size();
}
std::shared_ptr<const Frames> readShorts(const fs::path& at, size_t want) {
    Bytes b;
    if (!readFile(at, b) || b.size() < 2 || (want && b.size() != want * 2)) return nullptr;
    std::vector<int16_t> x(b.size() / 2);
    std::memcpy(x.data(), b.data(), x.size() * 2);
    return std::make_shared<Frames>(std::move(x), FrameRef::MADE16);
}

// a file that work.json names is beside it, whatever it says
bool plain(const std::string& name) { return !name.empty() && name[0] != '.' && name.find('/') == std::string::npos; }

double modified(const fs::path& at) {
    struct stat s {};
    return stat(at.c_str(), &s) == 0 ? double(s.st_mtime) * 1000 : 0;
}

Json list(const fs::path& dir, const char* ext) {
    std::error_code bad;
    std::vector<fs::path> found;
    for (fs::directory_iterator it(dir, bad), end; !bad && it != end; it.increment(bad))
        if (it->path().extension() == ext) found.push_back(it->path());
    std::sort(found.begin(), found.end());
    Json out = Json::array();
    for (const auto& at : found) {
        Bytes b;
        if (!readFile(at, b)) continue;
        Json o = Json::object();
        o.set("name", at.stem().string());
        o.set("modified", modified(at));
        if (std::strcmp(ext, ".json") == 0) o.set("json", Json::parse(text(b)));
        else o.set("png", base64(b.data(), b.size()));
        out.push(std::move(o));
    }
    return out;
}

bool removeFile(const fs::path& at) { std::error_code bad; return fs::remove(at, bad) && !bad; }

} // namespace

std::string base64(const uint8_t* b, size_t n) {
    static const char* set = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string out;
    out.reserve((n + 2) / 3 * 4);
    for (size_t i = 0; i < n; i += 3) {
        const uint32_t v = uint32_t(b[i]) << 16 | (i + 1 < n ? uint32_t(b[i + 1]) << 8 : 0) | (i + 2 < n ? b[i + 2] : 0);
        out += set[v >> 18];
        out += set[v >> 12 & 63];
        out += i + 1 < n ? set[v >> 6 & 63] : '=';
        out += i + 2 < n ? set[v & 63] : '=';
    }
    return out;
}

App::App(std::function<bool(const std::string&, Bytes&)> read, std::string folder) : home(std::move(folder)) {
    Bytes list, data;
    if (read("samples.json", list) && read("samples.wav", data)) studio.loadLibrary(text(list), data.data(), data.size());
    if (read("tables.json", list) && read("tables.wav", data)) studio.loadTables(text(list), data.data(), data.size());
    data = {};
    studio.readAsset = std::move(read);
    if (studio.readAsset("songs/river.json", list)) studio.setSong(text(list), true);
    studio.sung.defer = true;
    studio.engine().live(true);
    sung = std::thread([this] { makeSung(); });
}

App::~App() {
    { const std::lock_guard<std::mutex> l(lock); closing = true; }
    sungCame.notify_all();
    sung.join();
    preparing.store(true);
    while (rendering.load()) std::this_thread::yield();
}

// ------------------------------------------------------------------ the sound
void App::prepare(double r, int block) {
    const std::lock_guard<std::mutex> l(lock);
    // In this order, either the next block sees `preparing`, or this waits for the block that did not.
    preparing.store(true);
    while (rendering.load()) std::this_thread::yield();
    most = std::clamp(block, 64, 4096);
    rate.store(r);
    studio.prepare(r, most);
    preparing.store(false);
}

void App::event(const Engine::MidiOut& e) {
    const double r = rate.load(std::memory_order_relaxed);
    Timed t;
    t.at = outAt + double(e.offset + portDelay[std::clamp(int(e.port) - 1, 0, 3)]) / r;
    t.port = e.port;
    t.n = e.n;
    std::copy_n(e.b, 3, t.b);
    notes.push(t);
}

void App::render(const float* inL, const float* inR, float* L, float* R, int frames, double now, double heard) {
    if (frames <= 0) return;
    const NoDenormals fast;
    rendering.store(true);
    if (preparing.load() || most <= 0) {
        std::fill_n(L, frames, 0.f);
        std::fill_n(R, frames, 0.f);
        rendering.store(false);
        return;
    }
    Engine& e = studio.engine();
    const double r = rate.load(std::memory_order_relaxed), span = frames / r;
    // A key sounds one block after it came, so that they stay as far apart as they were played.
    int count = 0;
    for (Timed k; keys.pop(k);)
        queueExternal(events, count, MidiEvent { std::clamp(int((k.at - now + span) * r), 0, frames - 1), k.b[0], k.b[1], k.b[2] });
    int ms[4];
    for (int p = 0; p < 4; ++p) ms[p] = e.outOffsetMs[p].load(std::memory_order_relaxed);
    const int lead = std::min(PDC_CAP - 1, Engine::midiPortDelays(ms, r, portDelay));
    e.clearHostClock();
    e.setMidiSink(this);
    int next = 0;
    for (int base = 0; base < frames; base += most) {
        const int n = std::min(most, frames - base), first = next;
        while (next < count && events[next].offset < base + n) events[next++].offset -= base;
        outAt = heard + base / r;
        e.setInput(inL ? inL + base : nullptr, inR ? inR + base : inL ? inL + base : nullptr);
        e.process(L + base, R + base, nullptr, n, events + first, next - first);
        late.run(L + base, R + base, n, lead);
    }
    e.setMidiSink(nullptr);
    rendering.store(false);
}

// ------------------------------------------------------------------ the page
Json App::call(const std::string& cmd, const Json& args, bool& handled) {
    handled = true;
    const Json own = files(cmd, args, handled);
    if (handled) return own;
    const std::lock_guard<std::mutex> l(lock);
    Json r = studio.call(cmd, args, handled);
    if (!handled) return Json();
    askSung();
    if (cmd == "settings" && r.isObject()) {
        r.set("plugin", true);
        r.set("wrapper", "Standalone");
        r.set("hosting", false);
        r.set("exportAudio", false);
    }
    // (a long text inside JSON inside an event is escaped at each step, so the page takes these two in base64)
    if ((cmd == "getSong" || cmd == "getPageSong") && r.isString()) {
        const std::string& s = r.str();
        return Json(base64(reinterpret_cast<const uint8_t*>(s.data()), s.size()));
    }
    return r;
}

std::string App::folder(const char* sub) const {
    const fs::path at = fs::path(home) / sub;
    std::error_code bad;
    fs::create_directories(at, bad);
    return at.string();
}

std::string App::safeName(const std::string& name) {
    std::string out;
    for (const char c : name) if (uint8_t(c) >= 32 && !std::strchr("/\\:*?\"<>|", c)) out += c;
    const auto edge = [](char c) { return c == ' ' || c == '.'; };
    while (!out.empty() && edge(out.front())) out.erase(0, 1);
    size_t most = 180; // (bytes: a name may be 255 on the disk, with its ending)
    if (out.size() > most) {
        while (most > 0 && (uint8_t(out[most]) & 0xC0) == 0x80) --most; // (never half a letter)
        out.resize(most);
    }
    while (!out.empty() && out.back() == ' ') out.pop_back();
    return out.empty() ? "UNTITLED" : out;
}

Json App::files(const std::string& cmd, const Json& a, bool& handled) {
    const auto song = [&] { return fs::path(folder("Songs")) / (safeName(a[0].str()) + ".png"); };
    const auto presets = [&] { return fs::path(folder("Presets")) / safeName(a[0].str()); };
    const auto preset = [&] { return presets() / (safeName(a[1].str()) + ".json"); };
    if (cmd == "listSongs") return list(folder("Songs"), ".png");
    if (cmd == "createSong") return Json(createBase64File(song().string(), a[1].str()));
    if (cmd == "saveSong") return Json(writeBase64File(song().string(), a[1].str()));
    if (cmd == "deleteSong") return Json(removeFile(song()));
    if (cmd == "loadSong") { // null: the name is free. false: there is one, and it could not be read
        std::error_code bad;
        Bytes b;
        if (!fs::exists(song(), bad) && !bad) return Json();
        if (!readFile(song(), b) || b.empty()) return Json(false);
        return Json(base64(b.data(), b.size()));
    }
    if (cmd == "listPresets") return list(presets(), ".json");
    if (cmd == "savePreset") {
        std::error_code bad;
        fs::create_directories(presets(), bad);
        return Json(!bad && writeFile(preset(), a[2].isString() ? a[2].str() : a[2].dump()));
    }
    if (cmd == "deletePreset") return Json(removeFile(preset()));
    handled = false;
    return Json();
}

int App::importSample(const std::vector<float>& x, int channels, double r, const std::string& name) {
    const size_t frames = channels > 0 ? x.size() / size_t(channels) : 0;
    if (!frames || channels > 16 || !(r >= 1000 && r <= 768000) || double(frames) > r * double(sampleSecsFree)) return -1;
    const double stored = Bank::storedRate(r);
    const size_t length = size_t(double(frames) / (r / stored) + 1e-9);
    const std::lock_guard<std::mutex> l(lock);
    if (!length || length > studio.ramRoom() / (channels == 2 ? 2 : 1)) return -1;
    auto pcm = samplePcm([&](size_t at, size_t count, float* out) {
        const float* in = x.data() + at * size_t(channels);
        if (channels == 2) std::copy_n(in, count * 2, out);
        else for (size_t i = 0; i < count; ++i, in += channels) {
            float sum = 0;
            for (int c = 0; c < channels; ++c) sum += in[c];
            out[i] = sum / float(channels);
        }
        return true;
    }, frames, r, length, channels == 2);
    const int id = storeSample(studio.bankForRestore(), std::move(pcm), stored, sampleName(name));
    if (id >= 0) studio.samplesChanged();
    return id;
}

int App::importTake(const std::vector<float>& x, int channels, double r, const std::string& name) {
    if (channels < 1 || channels > 2) return -1;
    const std::lock_guard<std::mutex> l(lock);
    return studio.importAudioPcm(x.data(), x.size() / size_t(channels), channels, r, name);
}

std::string App::tick() {
    const std::lock_guard<std::mutex> l(lock);
    studio.idle();
    askSung();
    return studio.statusJson(true);
}

bool App::taps(Bytes& out) {
    const std::lock_guard<std::mutex> l(lock);
    out.clear();
    auto& t = studio.engine().taps();
    if (t.activeCount() > 0) t.packAll(out);
    return !out.empty();
}

// ------------------------------------------------------------------ sung takes
// (an edit's sound is made on a thread of its own. The take from before plays until then)
void App::askSung() {
    bool any = false;
    for (Json job = studio.sung.job(); !job.isNull(); job = studio.sung.job()) {
        sungJobs.push_back(std::move(job));
        any = true;
    }
    if (any) sungCame.notify_one();
}

void App::makeSung() {
    std::unique_lock<std::mutex> l(lock);
    for (;;) {
        sungCame.wait(l, [&] { return closing || !sungJobs.empty(); });
        if (closing) return;
        const Json job = std::move(sungJobs.front());
        sungJobs.erase(sungJobs.begin());
        const int ticket = job["ticket"].integer(0);
        const Media* m = studio.media().find(job["media"].integer(-1));
        if (!m || !m->take) { studio.sung.cancel(ticket); continue; }
        if (!studio.sung.waits(ticket)) continue; // (a later edit took its place)
        const Media media = *m;
        SungCache heard = studio.sung.cache;
        l.unlock();
        const auto made = SungStore::make(heard, media, job);
        l.lock();
        studio.sung.cache = std::move(heard);
        studio.sungMade(ticket, made);
    }
}

Json App::findNotes(const Json& opts, const std::function<void(int)>& progress) {
    Media media;
    SungCache heard;
    {
        const std::lock_guard<std::mutex> l(lock);
        if (const Media* m = studio.media().find(opts["media"].integer(-1))) media = *m;
        heard = studio.sung.cache;
    }
    Json found = sungFind(heard, &media, opts, progress);
    const std::lock_guard<std::mutex> l(lock);
    studio.sung.cache = std::move(heard); // (the edit that comes next has no need to listen again)
    return found;
}

// ------------------------------------------------------------------ the work, kept
Json App::settings() {
    const Engine& e = studio.engine();
    Json o = Json::object();
    o.set("follow", e.follow.load());
    o.set("pdc", e.pdcOn.load());
    o.set("mpe", double(e.mpeNow.load()));
    o.set("loopTrim", e.loopTrimMs.load());
    o.set("midiClock", e.clockOutMask.load());
    Json ms = Json::array();
    for (const auto& x : e.outOffsetMs) ms.push(x.load());
    o.set("midiOffsets", std::move(ms));
    o.set("selected", e.selected.load());
    o.set("mode", studio.mode);
    o.set("metro", studio.metro);
    o.set("quant", studio.quant);
    return o;
}

// another text when there is something new to keep
std::string App::mark() {
    std::string s;
    for (const size_t n : { size_t(studio.songVersion()), size_t(studio.mediaVersion()), std::hash<std::string>()(studio.pageText()), studio.bank().samples.size() })
        s += std::to_string(n) + '/';
    return s;
}

bool App::changed() {
    const std::lock_guard<std::mutex> l(lock);
    return kept != mark() + settings().dump();
}

bool App::save(const std::string& dir) {
    const std::lock_guard<std::mutex> one(saving);
    std::error_code bad;
    fs::create_directories(dir, bad);
    if (bad) return false;
    struct Write { std::string file; std::function<bool(std::FILE*)> body; Piece piece; };
    std::vector<Write> writes;
    std::set<std::string> named;
    Json work = Json::object();
    std::string now;
    {
        const std::lock_guard<std::mutex> l(lock);
        // A sound that is on the disk already stays as it is. One that has changed gets a file of its own, so the
        // work kept before this can be read until the new work.json is in place.
        const auto piece = [&](const std::shared_ptr<const void>& of, const char* ending, std::function<bool(std::FILE*)> body) {
            std::string file;
            for (const Piece& p : pieces) if (p.of.lock() == of) file = p.file;
            for (const Write& w : writes) if (w.piece.of.lock() == of) file = w.file;
            if (file.empty()) {
                file = std::to_string(++serial) + ending;
                writes.push_back({ file, std::move(body), { of, file } });
            }
            named.insert(file);
            return Json(file);
        };
        studio.syncTable(true);
        studio.syncLoops(true);
        const Json set = settings();
        now = mark() + set.dump();
        work.set("stellate", 1);
        work.set("settings", set);
        const Json song = studio.savedSong();
        work.set("song", song.dump());
        if (!studio.pageText().empty()) {
            work.set("page", studio.pageText());
            work.set("pageSent", studio.pageSent());
        }
        Json samples = Json::array();
        const auto& bank = studio.bank().samples;
        for (size_t i = 0; i < bank.size(); ++i) {
            const Sample& s = bank[i];
            if (!s.user && s.slices.empty()) continue;
            Json o = Json::object(), slices = Json::array();
            for (const int x : s.slices) slices.push(x);
            o.set("slices", std::move(slices));
            if (!s.user) o.set("index", int(i));
            else if (s.data) {
                o.set("name", s.name); o.set("group", s.group); o.set("cat", s.cat);
                o.set("lo", s.lo); o.set("hi", s.hi); o.set("vel", s.vel); o.set("rr", s.rr);
                o.set("tune", double(s.tune)); o.set("root", s.root); o.set("rate", s.rate);
                o.set("loop", s.loop); o.set("loopEnd", s.loopEnd);
                o.set("left", piece(s.data, ".pcm", [x = s.data](std::FILE* f) { return writeShorts(f, *x); }));
                if (s.right) o.set("right", piece(s.right, ".pcm", [x = s.right](std::FILE* f) { return writeShorts(f, *x); }));
            } else continue;
            samples.push(std::move(o));
        }
        work.set("samples", std::move(samples));
        std::set<int> used = mediaOfSong(song);
        for (const int id : studio.pageMedia()) used.insert(id);
        for (const int id : studio.tableTakes()) used.insert(id);
        for (const int id : studio.loopTakes()) used.insert(id);
        Json media = Json::array();
        for (const auto& [id, m] : studio.media().items) {
            if (!used.count(id) || m.empty()) continue;
            Json o = Json::object();
            o.set("id", id); o.set("name", m.name); o.set("bpm", m.bpm);
            if (m.take) {
                o.set("rate", m.take->rate);
                // (how it is kept in memory. One with parts that were written over since is kept whole)
                if (m.take->parts.empty()) { o.set("mono", !m.take->mono.empty()); o.set("pack", !m.take->packed.empty()); }
                o.set("take", piece(m.take, ".take", [x = m.take](std::FILE* f) { return writeTake(f, *x); }));
            } else {
                Json dims = Json::array();
                for (const int d : m.dims) dims.push(d);
                o.set("pts", m.pts); o.set("dims", std::move(dims));
                o.set("cube", piece(m.cube, ".cube", [x = m.cube](std::FILE* f) { return std::fwrite(x->data(), 2, x->size(), f) == x->size(); }));
            }
            media.push(std::move(o));
        }
        work.set("media", std::move(media));
        work.set("serial", serial);
    }
    for (const Write& w : writes) if (!writeFile(fs::path(dir) / w.file, w.body)) return false;
    if (!writeFile(fs::path(dir) / "work.json", work.dump())) return false;
    for (const Write& w : writes) pieces.push_back(w.piece);
    pieces.erase(std::remove_if(pieces.begin(), pieces.end(), [&](const Piece& p) { return p.of.expired() || !named.count(p.file); }), pieces.end());
    for (fs::directory_iterator it(dir, bad), end; !bad && it != end; it.increment(bad)) {
        const auto ext = it->path().extension();
        if ((ext == ".pcm" || ext == ".take" || ext == ".cube" || ext == ".part") && !named.count(it->path().filename().string())) removeFile(it->path());
    }
    const std::lock_guard<std::mutex> l(lock);
    kept = now;
    return true;
}

bool App::restore(const std::string& dir) {
    const std::lock_guard<std::mutex> one(saving);
    const fs::path at(dir), list = at / "work.json";
    Bytes b;
    std::error_code bad;
    if (!fs::exists(list, bad)) return false;
    bool ok = false;
    Json work;
    if (readFile(list, b)) work = Json::parse(text(b), &ok);
    if (!ok || work["stellate"].integer(0) != 1 || !work["song"].isString()) {
        // Never written over: someone may be able to read it yet.
        for (int i = 1; i < 1000; ++i) {
            const fs::path aside = dir + " unread " + std::to_string(i);
            if (!fs::exists(aside, bad)) { fs::rename(at, aside, bad); break; }
        }
        return false;
    }
    const std::lock_guard<std::mutex> l(lock);
    serial = work["serial"].integer(0);
    Bank& bank = studio.bankForRestore();
    for (const Json& o : work["samples"].isArray() ? work["samples"].items() : Json::array().items()) {
        std::vector<int> slices;
        for (size_t i = 0; i < o["slices"].size(); ++i) slices.push_back(o["slices"][i].integer(0));
        if (o.has("index")) {
            const int i = o["index"].integer(-1);
            if (i >= 0 && size_t(i) < bank.samples.size() && !bank.samples[size_t(i)].user) bank.samples[size_t(i)].slices = slices;
            continue;
        }
        Sample s;
        s.user = true;
        s.name = o["name"].str(); s.group = o["group"].str("U" + std::to_string(bank.samples.size())); s.cat = o["cat"].str("USER");
        s.lo = o["lo"].integer(0); s.hi = o["hi"].integer(127); s.vel = o["vel"].integer(1); s.rr = o["rr"].integer(1);
        s.tune = float(o["tune"].num(0)); s.root = o["root"].integer(60); s.rate = o["rate"].integer(32000);
        s.loop = o["loop"].integer(-1); s.loopEnd = o["loopEnd"].integer(-1);
        s.slices = std::move(slices);
        // (one whose file is gone keeps its place, silent: the song counts them)
        s.data = plain(o["left"].str()) ? readShorts(at / o["left"].str(), 0) : nullptr;
        if (s.data) pieces.push_back({ s.data, o["left"].str() });
        else s.data = std::make_shared<Frames>(std::vector<int16_t>(1), FrameRef::MADE16);
        if (plain(o["right"].str()) && (s.right = readShorts(at / o["right"].str(), s.length()))) pieces.push_back({ s.right, o["right"].str() });
        bank.samples.push_back(std::move(s));
    }
    bank.index();
    for (const Json& o : work["media"].isArray() ? work["media"].items() : Json::array().items()) {
        const int id = o["id"].integer(0);
        if (id <= 0) continue;
        if (const std::string file = o["take"].str(); plain(file)) {
            std::FILE* f = std::fopen((at / file).c_str(), "rb");
            if (!f) continue;
            std::vector<float> x(size_t(Take::partFrames) * 2);
            const auto size = long(fs::file_size(at / file, bad) / 8);
            Json meta = Json::object();
            meta.set("name", o["name"]); meta.set("bpm", o["bpm"]); meta.set("rate", o["rate"]); meta.set("mono", o["mono"]); meta.set("pack", o["pack"]);
            for (long done = 0; done < size;) {
                const size_t n = std::fread(x.data(), 8, size_t(std::min(Take::partFrames, size - done)), f);
                if (!n) break;
                meta.set("more", done > 0);
                meta.set("open", done + long(n) < size);
                done += long(n);
                if (studio.takePut(id, meta, x.data(), n) != id) break;
            }
            std::fclose(f);
            if (const Media* m = studio.media().find(id); m && m->take) pieces.push_back({ m->take, file });
        } else if (const std::string cube = o["cube"].str(); plain(cube)) {
            Bytes pcm;
            if (!readFile(at / cube, pcm) || pcm.size() < 4) continue;
            auto x = std::make_shared<std::vector<int16_t>>(pcm.size() / 2);
            std::memcpy(x->data(), pcm.data(), x->size() * 2);
            Media m;
            m.id = id;
            m.kind = MEDIA_CUBE;
            m.name = o["name"].str();
            m.pts = std::clamp(o["pts"].integer(1024), 1, 4096);
            for (int k = 0; k < 3; ++k) m.dims[k] = std::clamp(o["dims"][k].integer(1), 1, 8);
            m.cube = x;
            pieces.push_back({ x, cube });
            studio.mediaForRestore().put(std::move(m));
        }
    }
    const Json& s = work["settings"];
    Engine& e = studio.engine();
    e.follow = s["follow"].num(1) != 0;
    e.pdcOn = s["pdc"].num(1) != 0;
    if (s.has("mpe")) {
        const auto z = uint32_t(s["mpe"].num());
        Command c { Command::Mpe };
        c.a = int(z & 15); c.b = int(z >> 4 & 15); c.c = int(z >> 8 & 127); c.d = int(z >> 16 & 127);
        e.mpeNow = z;
        studio.command(c);
    }
    e.loopTrimMs = std::clamp(s["loopTrim"].integer(0), -100, 100);
    e.clockOutMask = s["midiClock"].integer(0) & 15;
    for (int p = 0; p < 4; ++p) e.outOffsetMs[p] = std::clamp(s["midiOffsets"][p].integer(0), -500, 500);
    e.selected = std::clamp(s["selected"].integer(0), 0, numTracks - 1);
    studio.setTransport(s["mode"].integer(0), 0, s["metro"].integer(0), s["quant"].integer(100));
    const bool sang = studio.restoreSong(work["song"].str());
    if (sang && work["page"].isString()) studio.restorePage(work["page"].str(), work["pageSent"].str());
    studio.samplesChanged();
    return sang;
}

} // namespace s88::app
