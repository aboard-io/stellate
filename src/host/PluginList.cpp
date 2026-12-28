#include "PluginList.h"
#include "../stellate88/Json.h"
#include <algorithm>
#include <cctype>
#include <filesystem>
#include <fstream>
#include <map>
#include <set>
#include <sstream>

#if defined(__APPLE__)
#include <CoreFoundation/CoreFoundation.h>
#endif

namespace fs = std::filesystem;

namespace s88::host {
namespace {

std::string slurp(const fs::path& p, size_t most = 4u << 20) {
    std::error_code e;
    const auto size = fs::file_size(p, e);
    if (e || size > most) return {};
    std::ifstream in(p, std::ios::binary);
    std::stringstream s;
    s << in.rdbuf();
    return s.str();
}

std::string lower(std::string s) {
    for (auto& c : s) c = char(std::tolower(static_cast<unsigned char>(c)));
    return s;
}
std::string trim(const std::string& s) {
    const size_t a = s.find_first_not_of(" \t\r\n"), b = s.find_last_not_of(" \t\r\n");
    return a == std::string::npos ? std::string() : s.substr(a, b - a + 1);
}

// one file's, or one Audio Unit's of a bundle that has several
struct Seen {
    std::string name, file, maker, folder, id, version; // folder: the one it lies in, id: whose bundle it is ("com.arturia")
    PluginGlance::Kind kind = PluginGlance::Unknown;
    PluginGlance::Place place;
};

// ---- Info.plist
struct Plist {
    std::string id, version;
    struct Unit { std::string name, id; bool instrument = false; };
    std::vector<Unit> units;
};
#if defined(__APPLE__)
std::string text(CFTypeRef v) {
    if (v == nullptr || CFGetTypeID(v) != CFStringGetTypeID()) return {};
    const auto s = static_cast<CFStringRef>(v);
    std::string out(size_t(CFStringGetMaximumSizeForEncoding(CFStringGetLength(s), kCFStringEncodingUTF8)) + 1, 0);
    if (!CFStringGetCString(s, out.data(), CFIndex(out.size()), kCFStringEncodingUTF8)) return {};
    out.resize(std::char_traits<char>::length(out.c_str()));
    return out;
}
Plist plistOf(const fs::path& bundle) {
    Plist p;
    const std::string bytes = slurp(bundle / "Contents" / "Info.plist");
    if (bytes.empty()) return p;
    const CFDataRef data = CFDataCreate(nullptr, reinterpret_cast<const UInt8*>(bytes.data()), CFIndex(bytes.size()));
    const CFPropertyListRef all = CFPropertyListCreateWithData(nullptr, data, kCFPropertyListImmutable, nullptr, nullptr);
    CFRelease(data);
    if (all == nullptr) return p;
    if (CFGetTypeID(all) == CFDictionaryGetTypeID()) {
        const auto d = static_cast<CFDictionaryRef>(all);
        p.id = text(CFDictionaryGetValue(d, CFSTR("CFBundleIdentifier")));
        p.version = text(CFDictionaryGetValue(d, CFSTR("CFBundleShortVersionString")));
        const CFTypeRef units = CFDictionaryGetValue(d, CFSTR("AudioComponents"));
        if (units != nullptr && CFGetTypeID(units) == CFArrayGetTypeID()) for (CFIndex i = 0; i < CFArrayGetCount(static_cast<CFArrayRef>(units)); ++i) {
            const CFTypeRef u = CFArrayGetValueAtIndex(static_cast<CFArrayRef>(units), i);
            if (CFGetTypeID(u) != CFDictionaryGetTypeID()) continue;
            const auto get = [&](CFStringRef k) { return text(CFDictionaryGetValue(static_cast<CFDictionaryRef>(u), k)); };
            const std::string type = get(CFSTR("type")), sub = get(CFSTR("subtype")), by = get(CFSTR("manufacturer"));
            if (sub.size() != 4 || by.size() != 4 || (type != "aufx" && type != "aumf" && type != "aumu")) continue; // (nothing that could go on a track)
            p.units.push_back({ get(CFSTR("name")), type + "," + sub + "," + by, type == "aumu" });
        }
    }
    CFRelease(all);
    return p;
}
#else
Plist plistOf(const fs::path&) { return {}; }
#endif

// ---- moduleinfo.json, which is JSON5 as its makers write it: a comma after the last of a list, and remarks
std::string strict(const std::string& s) {
    std::string out;
    out.reserve(s.size());
    bool in = false;
    for (size_t i = 0; i < s.size(); ++i) {
        const char c = s[i];
        if (in) {
            out += c;
            if (c == '\\' && i + 1 < s.size()) out += s[++i];
            else if (c == '"') in = false;
            continue;
        }
        if (c == '/' && i + 1 < s.size() && s[i + 1] == '/') { while (i < s.size() && s[i] != '\n') ++i; continue; }
        if (c == '/' && i + 1 < s.size() && s[i + 1] == '*') { i = s.find("*/", i + 2); if (i == std::string::npos) break; ++i; continue; }
        if (c == '}' || c == ']') { // (the comma before it)
            size_t k = out.size();
            while (k > 0 && std::isspace(static_cast<unsigned char>(out[k - 1]))) --k;
            if (k > 0 && out[k - 1] == ',') out.erase(k - 1, 1);
        }
        in = c == '"';
        out += c;
    }
    return out;
}
void moduleOf(const fs::path& bundle, Seen& s) {
    std::string t = slurp(bundle / "Contents" / "Resources" / "moduleinfo.json");
    if (t.empty()) t = slurp(bundle / "Contents" / "moduleinfo.json"); // (where it was at first)
    if (t.empty()) return;
    bool ok = false;
    const Json j = Json::parse(strict(t), &ok);
    if (!ok) return;
    s.maker = trim(j["Factory Info"]["Vendor"].str(""));
    int n = 0;
    bool instrument = false, effect = false;
    std::string name, maker;
    for (const auto& c : j["Classes"].items()) {
        if (c["Category"].str("") != "Audio Module Class") continue;
        ++n;
        name = trim(c["Name"].str(""));
        if (const std::string v = trim(c["Vendor"].str("")); !v.empty()) maker = v;
        bool is = false;
        for (const auto& k : c["Sub Categories"].items()) is = is || k.str("") == "Instrument";
        (is ? instrument : effect) = true;
    }
    if (!maker.empty()) s.maker = maker;
    if (n == 1 && !name.empty()) s.name = name; // (one with many is called as its file is)
    if (instrument != effect) s.kind = instrument ? PluginGlance::Instrument : PluginGlance::Effect;
}

// ---- who made it
// "com.Arturia.DX7-V.vst3" -> "com.arturia"; a land's second name counts too: "jp.co.korg"
std::vector<std::string> idParts(const std::string& id) {
    std::vector<std::string> parts;
    std::stringstream in(id);
    for (std::string p; std::getline(in, p, '.');) parts.push_back(p);
    return parts;
}
size_t makerPart(const std::vector<std::string>& p) { return p.size() > 3 && p[0].size() == 2 && (lower(p[1]) == "co" || lower(p[1]) == "com") ? 2 : 1; }
std::string whose(const std::string& id) {
    const auto p = idParts(id);
    const size_t n = makerPart(p);
    if (p.size() <= n + 1 && p.size() < 3) return {};
    static const std::set<std::string> nobody { "yourcompany", "company", "plugin", "vst3", "vst", "audio" };
    return nobody.count(lower(p[n])) != 0 ? std::string() : lower(p[0] + "." + p[n]);
}
std::string makerKey(const std::string& maker) {
    std::string out, word;
    const auto add = [&] {
        static const std::set<std::string> firm { "inc", "ltd", "llc", "gmbh", "corporation", "corp", "co", "ag", "sa", "srl", "limited" };
        if (firm.count(word) == 0 || out.empty()) out += word;
        word.clear();
    };
    for (const char c : lower(maker)) if (std::isalnum(static_cast<unsigned char>(c)) || (c & 0x80) != 0) word += c; else add();
    add();
    return out;
}
using Votes = std::map<std::string, int>;
std::string most(const Votes& v) {
    const auto x = std::max_element(v.begin(), v.end(), [](const auto& a, const auto& b) { return a.second < b.second; });
    return x == v.end() ? std::string() : x->first;
}

void look(const fs::path& root, const fs::path& at, int depth, std::vector<Seen>& out) {
    std::error_code e;
    for (const auto& f : fs::directory_iterator(at, fs::directory_options::skip_permission_denied, e)) {
        const std::string kind = f.path().extension().string();
        if (kind != ".vst3" && kind != ".component" && kind != ".clap") {
            if (depth > 0 && f.is_directory(e)) look(root, f.path(), depth - 1, out);
            continue;
        }
        Seen s;
        s.file = s.name = f.path().stem().string();
        if (at != root) s.folder = fs::relative(at, root, e).begin()->string();
        if (!fs::exists(f.path() / "Contents", e)) continue; // (what is left of one, or something else with such a name)
        const Plist p = plistOf(f.path());
        s.id = whose(p.id);
        s.version = p.version;
        if (kind == ".component") {
            for (const auto& u : p.units) {
                Seen one = s;
                if (const size_t c = u.name.find(':'); c != std::string::npos) { one.maker = trim(u.name.substr(0, c)); one.name = trim(u.name.substr(c + 1)); }
                else if (!u.name.empty()) one.name = trim(u.name);
                if (p.units.size() > 1) one.file.clear(); // (it is the name of none of them)
                one.kind = u.instrument ? PluginGlance::Instrument : PluginGlance::Effect;
                one.place = { PluginFormat::AU, u.id, f.path().string() };
                out.push_back(one);
            }
            continue;
        }
        if (kind == ".vst3") moduleOf(f.path(), s);
        s.place = { kind == ".vst3" ? PluginFormat::VST3 : PluginFormat::CLAP, f.path().string(), f.path().string() };
        out.push_back(s);
    }
}
int rank(PluginFormat f) { return f == PluginFormat::VST3 ? 0 : f == PluginFormat::AU ? 1 : 2; }
} // namespace

std::string plainName(const std::string& name) {
    std::string out;
    for (const char c : lower(name)) if (std::isalnum(static_cast<unsigned char>(c)) || (c & 0x80) != 0 || c == '+' || c == '-' || c == '#') { if (c != '-') out += c; }
    return out;
}

bool sameMaker(const std::string& a, const std::string& b) { return makerKey(a) == makerKey(b); }

std::vector<PluginGlance> glanceAt(const std::vector<std::string>& folders, const std::vector<PluginSlotSpec>& more) {
    std::vector<Seen> all;
    for (const auto& f : folders) look(f, f, 3, all);
    for (const auto& m : more) {
        Seen s;
        s.name = s.file = m.name;
        s.maker = m.vendor;
        s.kind = m.isInstrument ? PluginGlance::Instrument : PluginGlance::Effect;
        s.place = { m.format, m.pluginId, {} };
        all.push_back(s);
    }
    // whose each is: as it says itself; else as others with the same id say, or the folder they are in; else by the id
    std::map<std::string, Votes> byId, spelled;
    for (const auto& s : all) if (!s.id.empty()) {
        if (!s.maker.empty()) byId[s.id][s.maker] += 100;
        else if (!s.folder.empty()) ++byId[s.id][s.folder];
    }
    for (auto& s : all) {
        if (!s.maker.empty()) continue;
        if (const auto x = byId.find(s.id); x != byId.end()) s.maker = most(x->second);
        else if (!s.folder.empty()) s.maker = s.folder;
        else if (!s.id.empty()) {
            s.maker = s.id.substr(s.id.find('.') + 1);
            s.maker[0] = char(std::toupper(static_cast<unsigned char>(s.maker[0])));
        }
    }
    for (const auto& s : all) ++spelled[makerKey(s.maker)][s.maker];
    // the same one in other formats and folders
    std::stable_sort(all.begin(), all.end(), [](const Seen& a, const Seen& b) { return rank(a.place.format) < rank(b.place.format); });
    std::vector<PluginGlance> out;
    std::map<std::string, size_t> had;
    for (const auto& s : all) {
        const std::string by = makerKey(s.maker) + "|";
        std::vector<std::string> keys;
        for (const auto& n : { s.name, s.file }) if (!plainName(n).empty()) keys.push_back(by + plainName(n));
        if (keys.empty()) keys.push_back(by + s.name);
        size_t at = out.size();
        for (const auto& k : keys) if (const auto x = had.find(k); x != had.end()) { at = x->second; break; }
        if (at == out.size()) out.push_back({ s.name, most(spelled[makerKey(s.maker)]), s.version, s.kind, {} });
        auto& g = out[at];
        if (g.kind == PluginGlance::Unknown) g.kind = s.kind;
        g.places.push_back(s.place);
        for (const auto& k : keys) had.emplace(k, at);
    }
    std::sort(out.begin(), out.end(), [](const PluginGlance& a, const PluginGlance& b) {
        const std::string x = makerKey(a.maker), y = makerKey(b.maker);
        return x != y ? x < y : lower(a.name) != lower(b.name) ? lower(a.name) < lower(b.name) : a.places[0].what < b.places[0].what;
    });
    return out;
}

} // namespace s88::host
