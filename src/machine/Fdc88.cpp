#include "Fdc88.h"
#include "Files.h"
#include "Host.h"
#include "Studio.h"
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <filesystem>

namespace fs = std::filesystem;

namespace s88m {

std::string toBase64(const uint8_t* p, size_t n) {
    static const char* T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string o;
    o.reserve((n + 2) / 3 * 4);
    size_t i = 0;
    for (; i + 2 < n; i += 3) {
        const uint32_t v = uint32_t(p[i]) << 16 | uint32_t(p[i + 1]) << 8 | p[i + 2];
        o += T[v >> 18]; o += T[(v >> 12) & 63]; o += T[(v >> 6) & 63]; o += T[v & 63];
    }
    if (i + 1 == n) { const uint32_t v = uint32_t(p[i]) << 16; o += T[v >> 18]; o += T[(v >> 12) & 63]; o += "=="; }
    else if (i + 2 == n) { const uint32_t v = uint32_t(p[i]) << 16 | uint32_t(p[i + 1]) << 8; o += T[v >> 18]; o += T[(v >> 12) & 63]; o += T[(v >> 6) & 63]; o += '='; }
    return o;
}

std::string safeName(const std::string& s) { // as Plugin.cpp's: no path characters, trimmed, at most 64
    std::string n;
    for (char c : s) if (std::string("/\\:*?\"<>|").find(c) == std::string::npos) n += c;
    const size_t a = n.find_first_not_of(" \t\r\n"), b = n.find_last_not_of(" \t\r\n");
    n = a == std::string::npos ? "" : n.substr(a, b - a + 1);
    return n.empty() ? "UNTITLED" : n.substr(0, 64);
}

bool Fdc88::readFile(const std::string& path, std::vector<uint8_t>& out) {
    out.clear();
    std::FILE* f = std::fopen(path.c_str(), "rb");
    if (!f) return false;
    std::fseek(f, 0, SEEK_END);
    const long n = std::ftell(f);
    std::fseek(f, 0, SEEK_SET);
    out.resize(size_t(std::max(0L, n)));
    const bool ok = n >= 0 && std::fread(out.data(), 1, out.size(), f) == out.size();
    std::fclose(f);
    return ok;
}

bool Fdc88::writeFile(const std::string& path, const std::vector<uint8_t>& bytes) {
    const std::string tmp = path + ".part";
    std::FILE* f = std::fopen(tmp.c_str(), "wb");
    if (!f) return false;
    const bool ok = std::fwrite(bytes.data(), 1, bytes.size(), f) == bytes.size();
    if (std::fclose(f) != 0 || !ok) { std::remove(tmp.c_str()); return false; }
    std::error_code ec;
    fs::rename(tmp, path, ec);
    return !ec;
}

static double modifiedMs(const fs::path& p) {
    std::error_code ec;
    const auto t = fs::last_write_time(p, ec);
    if (ec) return 0;
    const auto sys = std::chrono::time_point_cast<std::chrono::milliseconds>(t - fs::file_time_type::clock::now() + std::chrono::system_clock::now());
    return double(sys.time_since_epoch().count());
}

static s88::Json listDir(const std::string& dir, const std::string& ext) {
    s88::Json out = s88::Json::array();
    std::vector<fs::path> files;
    std::error_code ec;
    for (const auto& e : fs::directory_iterator(dir, ec))
        if (e.is_regular_file() && e.path().extension() == ext) files.push_back(e.path());
    std::sort(files.begin(), files.end());
    for (const auto& p : files) {
        std::vector<uint8_t> b;
        if (!Fdc88::readFile(p.string(), b)) continue;
        s88::Json o = s88::Json::object();
        o.set("name", p.stem().string());
        o.set("modified", modifiedMs(p));
        if (ext == ".json") { bool ok = false; o.set("json", s88::Json::parse(std::string(b.begin(), b.end()), &ok)); }
        else o.set("png", toBase64(b.data(), b.size()));
        out.push(o);
    }
    return out;
}

bool Fdc88::call(const std::string& cmd, const s88::Json& args, s88::Json& result) {
    auto S = [&](size_t k) { return args.size() > k && args[k].isString() ? args[k].str() : std::string(); };
    if (cmd == "listSongs") { result = listDir(host::userFolder("Songs"), ".png"); return true; }
    if (cmd == "createSong") { result = s88::createBase64File(host::userFolder("Songs") + "/" + safeName(S(0)) + ".png", S(1)); return true; }
    if (cmd == "saveSong") { result = s88::writeBase64File(host::userFolder("Songs") + "/" + safeName(S(0)) + ".png", S(1)); return true; }
    if (cmd == "loadSong") {
        std::vector<uint8_t> b;
        const auto path = host::userFolder("Songs") + "/" + safeName(S(0)) + ".png";
        std::error_code error;
        if (!fs::exists(path, error) && !error) result = s88::Json();
        else if (fs::is_regular_file(path, error) && readFile(path, b) && !b.empty()) result = s88::Json(toBase64(b.data(), b.size()));
        else result = s88::Json(false); // unreadable, so the name is not available
        return true;
    }
    if (cmd == "deleteSong") { std::error_code ec; result = fs::remove(host::userFolder("Songs") + "/" + safeName(S(0)) + ".png", ec); return true; }
    if (cmd == "listPresets") { result = listDir(host::userFolder("Presets/" + safeName(S(0))), ".json"); return true; }
    if (cmd == "savePreset") {
        const std::string dir = host::userFolder("Presets/" + safeName(S(0)));
        const std::string json = args.size() > 2 && !args[2].isString() ? args[2].dump() : S(2);
        result = writeFile(dir + "/" + safeName(S(1)) + ".json", std::vector<uint8_t>(json.begin(), json.end()));
        return true;
    }
    if (cmd == "deletePreset") { std::error_code ec; result = fs::remove(host::userFolder("Presets/" + safeName(S(0))) + "/" + safeName(S(1)) + ".json", ec); return true; }
    if (cmd == "exportFile") { // a save dialog; S88_EXPORT_DIR (or headless) writes without one. -> the path, or ""
        const std::string name = safeName(S(0)), b64 = S(1), dir = s88::exportDirFromEnv();
        std::string path;
        if (!dir.empty()) path = dir + "/" + name;
        else if (headless || !host::saveDialog("Export Floppy", host::userFolder("Exports"), name, path)) { result = ""; return true; }
        if (fs::path(path).extension().empty()) path += ".png";
        result = s88::writeBase64File(path, b64) ? s88::Json(path) : s88::Json("");
        if (result.str() != "") lastExport = path;
        return true;
    }
    if (cmd == "importFile") { // an open dialog -> {name, base64} | null
        std::vector<std::string> exts;
        if (args.size() > 0 && args[0].isArray()) for (const auto& e : args[0].items()) exts.push_back(e.str(""));
        std::string path;
        std::vector<uint8_t> b;
        if (headless || !host::openDialog("Open", host::userFolder(""), exts, path) || !readFile(path, b)) { result = s88::Json(); return true; }
        s88::Json o = s88::Json::object();
        o.set("name", fs::path(path).filename().string());
        o.set("base64", toBase64(b.data(), b.size()));
        result = o;
        return true;
    }
    if (cmd == "importSample") { // any audio file the computer reads, mono, to the engine -> index | -1
        std::vector<uint8_t> bytes;
        std::vector<float> mono;
        double rate = 0;
        if (!s88::decodeBase64(S(0), bytes) || !host::decodeAudio(bytes, 12.0, mono, rate) || mono.empty()) { result = -1; return true; }
        result = studio.importSample(mono.data(), mono.size(), rate, S(1).empty() ? "SAMPLE" : S(1));
        return true;
    }
    return false;
}

} // namespace s88m
