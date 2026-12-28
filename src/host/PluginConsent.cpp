#include "PluginConsent.h"
#include "HostFiles.h"
#include "../stellate88/Json.h"
#include <fstream>
#include <sstream>

namespace s88::host {

namespace {
std::string statesFile(const std::string& path) { return path + ".states"; } // (a line each: one is added with most turns of a knob)
std::string keyOf(const PluginProgram& p) { return std::string(pluginFormatName(p.format)) + " " + p.what; }
} // namespace

PluginConsent::PluginConsent(std::string file) : path(std::move(file)) {
    ear->us = this;
    const Json all = Json::parse(slurpFile(path));
    for (const auto& x : all["programs"].items()) if (!x["stamp"].str("").empty()) trusted[x["what"].str("")] = x["stamp"].str("");
    std::istringstream in(slurpFile(statesFile(path)));
    for (std::string line; std::getline(in, line);) if (!line.empty()) states.insert(line);
}

PluginConsent::~PluginConsent() {
    close();
    const std::lock_guard<std::mutex> lock(ear->mu);
    ear->us = nullptr;
}

void PluginConsent::save() const { // (mu is held)
    if (path.empty()) return;
    Json all = Json::object(), some = Json::array();
    for (const auto& [what, stamp] : trusted) {
        Json p = Json::object();
        p.set("what", what);
        p.set("stamp", stamp);
        some.push(p);
    }
    all.set("programs", some);
    writeFile(path, all.dump());
}

void PluginConsent::keepState(const std::string& key) { // (mu is held)
    if (key.empty() || !states.insert(key).second || path.empty()) return;
    std::error_code e;
    std::filesystem::create_directories(std::filesystem::path(path).parent_path(), e);
    std::ofstream(statesFile(path), std::ios::app) << key << "\n"; // (one that is lost is one question more)
}

std::string PluginConsent::stateOf(const Wish& w) {
    if (w.stateRef.empty()) return {};
    std::string s = std::string(pluginFormatName(w.format)) + " " + w.pluginId + " " + w.stateRef;
    for (auto& c : s) if (static_cast<unsigned char>(c) < ' ') c = '?'; // (the words are a song's: they stay on their line)
    return s;
}

bool PluginConsent::may(const Wish& w) const {
    const std::lock_guard<std::mutex> lock(mu);
    Asked its;
    return !open(w, its, nullptr);
}

bool PluginConsent::open(const Wish& w, Asked& out, std::vector<Line>* lines) const {
    if (w.programs.empty()) return false; // (it is not here: there is nothing to agree to)
    const std::string state = stateOf(w);
    const bool settings = !state.empty() && states.count(state) == 0;
    bool any = settings;
    if (settings) out.states.insert(state);
    for (const auto& p : w.programs) {
        const auto had = trusted.find(keyOf(p));
        const bool yes = had != trusted.end() && had->second == p.stamp;
        any = any || !yes;
        if (yes && !settings) continue;
        if (!yes) out.programs[keyOf(p)] = p.stamp;
        if (lines == nullptr) continue;
        Line* at = nullptr;
        for (auto& l : *lines) if (keyOf(l.program) == keyOf(p)) at = &l;
        if (at == nullptr) { lines->push_back({ p, had != trusted.end() && !yes, false }); at = &lines->back(); }
        at->settings = at->settings || settings;
    }
    return any;
}

PluginConsent::Word PluginConsent::of(const std::string& song, const Wish& w) const {
    const std::lock_guard<std::mutex> lock(mu);
    if (const auto no = refused.find(song); no != refused.end()) { // (whatever another song was told since)
        for (const auto& p : w.programs) if (const auto x = no->second.programs.find(keyOf(p)); x != no->second.programs.end() && x->second == p.stamp) return Word::No;
        if (no->second.states.count(stateOf(w)) != 0) return Word::No;
    }
    Asked its;
    return open(w, its, nullptr) ? Word::Asked : Word::Yes;
}

void PluginConsent::look(const std::string& song, const std::string& name, const std::vector<Wish>& wishes) {
    Question q { name.empty() ? "This song" : name, {} };
    Asked what;
    for (const auto& w : wishes) {
        if (of(song, w) != Word::Asked) continue;
        const std::lock_guard<std::mutex> lock(mu);
        open(w, what, &q.plugins);
    }
    if (q.plugins.empty()) return;
    {
        const std::lock_guard<std::mutex> lock(mu);
        if (closed || !ask || asking.count(song) != 0) return;
        asking[song] = what;
    }
    ask(q, [ear = ear, song, what](bool yes) {
        const std::lock_guard<std::mutex> lock(ear->mu);
        if (ear->us != nullptr) ear->us->answered(song, what, yes);
    });
}

void PluginConsent::answered(const std::string& song, const Asked& what, bool yes) {
    const std::lock_guard<std::mutex> lock(mu);
    if (asking.erase(song) == 0) return; // (once)
    said.notify_all();
    if (!yes) {
        auto& no = refused[song];
        for (const auto& [p, stamp] : what.programs) no.programs[p] = stamp;
        no.states.insert(what.states.begin(), what.states.end());
        return;
    }
    for (const auto& [p, stamp] : what.programs) trusted[p] = stamp;
    for (const auto& s : what.states) keepState(s);
    if (!what.programs.empty()) save();
}

bool PluginConsent::agreed(const std::string& song, const std::string& name, const std::vector<Wish>& wishes) {
    for (;;) {
        bool all = true;
        for (const auto& w : wishes) {
            const Word x = of(song, w);
            if (x == Word::No) return false;
            all = all && x == Word::Yes;
        }
        if (all) return true;
        look(song, name, wishes);
        std::unique_lock<std::mutex> lock(mu);
        if (!ask) return false;
        said.wait(lock, [&] { return closed || asking.count(song) == 0; }); // (it may have been asked about something else: then once more)
        if (closed) return false;
    }
}

void PluginConsent::again(const std::string& song) {
    const std::lock_guard<std::mutex> lock(mu);
    refused.erase(song);
}

bool PluginConsent::mayChoose(const PluginProgram& p) {
    struct Answer { bool here = false, yes = false; };
    const auto a = std::make_shared<Answer>();
    Question q;
    {
        const std::lock_guard<std::mutex> lock(mu);
        if (closed || !ask) return false;
        q.plugins.push_back({ p, trusted.count(keyOf(p)) != 0, false });
    }
    ask(q, [ear = ear, a](bool yes) {
        const std::lock_guard<std::mutex> lock(ear->mu);
        if (ear->us == nullptr) return;
        const std::lock_guard<std::mutex> its(ear->us->mu);
        *a = { true, yes };
        ear->us->said.notify_all();
    });
    std::unique_lock<std::mutex> lock(mu);
    said.wait(lock, [&] { return closed || a->here; });
    return a->here && a->yes;
}

void PluginConsent::trust(const PluginProgram& p) {
    const std::lock_guard<std::mutex> lock(mu);
    auto& stamp = trusted[keyOf(p)];
    if (stamp == p.stamp) return;
    stamp = p.stamp;
    save();
}

bool PluginConsent::trusts(const PluginProgram& p) const {
    const std::lock_guard<std::mutex> lock(mu);
    const auto x = trusted.find(keyOf(p));
    return x != trusted.end() && x->second == p.stamp;
}

void PluginConsent::made(const std::string& pluginId, PluginFormat f, const std::string& stateRef) {
    const std::lock_guard<std::mutex> lock(mu);
    keepState(stateOf({ pluginId, stateRef, f, {} }));
}

PluginQuestionWords wordsOf(const PluginConsent::Question& q) {
    // The marks that turn the way of writing around, in UTF-8: with one of them a name could make the words after it read as others.
    const auto turns = [](const std::string& s, size_t i) -> size_t {
        const auto at = [&](size_t k) { return k < s.size() ? static_cast<unsigned char>(s[k]) : 0; };
        if (at(i) == 0xd8 && at(i + 1) == 0x9c) return 2; // U+061C
        if (at(i) != 0xe2) return 0;
        const int b = at(i + 1), c = at(i + 2);
        // U+200E and F, U+2028 to 202E (two of them ends of lines), U+2066 to 2069
        return (b == 0x80 && (c == 0x8e || c == 0x8f || (c >= 0xa8 && c <= 0xae))) || (b == 0x81 && c >= 0xa6 && c <= 0xa9) ? 3 : 0;
    };
    const auto plain = [&](const std::string& all, size_t most) { // (no line of its own, no marks of ours, no end that is not there)
        std::string s, out;
        for (size_t i = 0; i < all.size();) if (const size_t n = turns(all, i)) i += n; else s += all[i++];
        for (const char c : s) out += static_cast<unsigned char>(c) < ' ' || c == 127 ? ' ' : c == '"' ? '\'' : c;
        if (out.size() <= most) return out;
        while (most > 0 && (out[most] & 0xc0) == 0x80) --most; // (not in the middle of a letter)
        return out.substr(0, most) + "...";
    };
    PluginQuestionWords w;
    const size_t n = q.plugins.size();
    const std::string count = n == 1 ? "a plug-in" : std::to_string(n) + " plug-ins";
    w.title = q.song.empty() ? "Open this plug-in?" : "Open " + count + " for \"" + plain(q.song, 60) + "\"?";
    w.about = std::string(n == 1 ? "It is another maker's program, and runs" : "They are other makers' programs, and run") + " on this Mac with your rights.";
    if (!q.song.empty()) w.about += std::string(" Without ") + (n == 1 ? "it" : "them") + " the song plays its frozen tracks.";
    w.no = q.song.empty() ? "Don't open" : "Not in this song";
    for (const auto& l : q.plugins) {
        const auto& p = l.program;
        if (!w.list.empty()) w.list += "\n\n";
        w.list += plain(p.name, 200) + (p.maker.empty() ? "" : ", by " + plain(p.maker, 200)) + " (" + pluginFormatName(p.format) + ")\n" + plain(p.place, 2000);
        if (l.changed) w.list += "\nIt has changed since you agreed to it.";
        if (l.settings) w.list += "\nThe song brings settings for it that were not made on this Mac.";
    }
    return w;
}

void PluginConsent::close() {
    const std::lock_guard<std::mutex> lock(mu);
    closed = true;
    said.notify_all();
}

} // namespace s88::host
