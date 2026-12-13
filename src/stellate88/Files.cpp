#include "Files.h"
#include <cstdio>
#include <cstdlib>
#ifdef _WIN32
#include <windows.h>
#endif

namespace s88 {
bool decodeBase64(const std::string& in, std::vector<uint8_t>& out) {
    out.clear(); out.reserve(in.size() * 3 / 4);
    uint32_t acc = 0; int bits = 0, pad = 0;
    for (char ch : in) {
        int v;
        if (ch >= 'A' && ch <= 'Z') v = ch - 'A';
        else if (ch >= 'a' && ch <= 'z') v = ch - 'a' + 26;
        else if (ch >= '0' && ch <= '9') v = ch - '0' + 52;
        else if (ch == '+' || ch == '-') v = 62;
        else if (ch == '/' || ch == '_') v = 63;
        else if (ch == '=') { ++pad; continue; }
        else if (ch == ' ' || ch == '\n' || ch == '\r' || ch == '\t') continue;
        else return false;
        if (pad) return false; // data after padding
        acc = (acc << 6) | uint32_t(v); bits += 6;
        if (bits >= 8) { bits -= 8; out.push_back(uint8_t((acc >> bits) & 0xFF)); }
    }
    return pad <= 2;
}

bool writeBase64File(const std::string& path, const std::string& base64) {
    std::vector<uint8_t> bytes;
    if (path.empty() || !decodeBase64(base64, bytes) || bytes.empty()) return false;
    const std::string tmp = path + ".part";
    std::FILE* f = std::fopen(tmp.c_str(), "wb");
    if (!f) return false;
    const bool ok = std::fwrite(bytes.data(), 1, bytes.size(), f) == bytes.size();
    if (std::fclose(f) != 0 || !ok) { std::remove(tmp.c_str()); return false; }
#ifdef _WIN32
    const bool replaced = MoveFileExA(tmp.c_str(), path.c_str(), MOVEFILE_REPLACE_EXISTING) != 0;
#else
    const bool replaced = std::rename(tmp.c_str(), path.c_str()) == 0;
#endif
    if (!replaced) { std::remove(tmp.c_str()); return false; }
    return true;
}

bool createBase64File(const std::string& path, const std::string& base64) {
    std::vector<uint8_t> bytes;
    if (path.empty() || !decodeBase64(base64, bytes) || bytes.empty()) return false;
    std::FILE* f = std::fopen(path.c_str(), "wbx");
    if (!f) return false;
    const bool ok = std::fwrite(bytes.data(), 1, bytes.size(), f) == bytes.size();
    if (std::fclose(f) != 0 || !ok) { std::remove(path.c_str()); return false; }
    return true;
}

std::string exportDirFromEnv() {
    const char* d = std::getenv("S88_EXPORT_DIR");
    return d ? std::string(d) : std::string();
}
} // namespace s88
