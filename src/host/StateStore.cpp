#include "StateStore.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <filesystem>
#include <fstream>
#include <system_error>

namespace fs = std::filesystem;

namespace s88::host {
namespace {

// SHA-256 (FIPS 180-4)
constexpr std::array<uint32_t, 64> K {
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74,
    0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d,
    0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e,
    0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5,
    0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
};

struct Sha256 {
    std::array<uint32_t, 8> h { 0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19 };

    static uint32_t turn(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }
    void block(const uint8_t* p) {
        std::array<uint32_t, 64> w {};
        for (size_t i = 0; i < 16; ++i) w[i] = uint32_t(p[i * 4]) << 24 | uint32_t(p[i * 4 + 1]) << 16 | uint32_t(p[i * 4 + 2]) << 8 | uint32_t(p[i * 4 + 3]);
        for (size_t i = 16; i < 64; ++i) {
            const uint32_t a = w[i - 15], b = w[i - 2];
            w[i] = w[i - 16] + (turn(a, 7) ^ turn(a, 18) ^ (a >> 3)) + w[i - 7] + (turn(b, 17) ^ turn(b, 19) ^ (b >> 10));
        }
        auto v = h;
        for (size_t i = 0; i < 64; ++i) {
            const uint32_t one = v[7] + (turn(v[4], 6) ^ turn(v[4], 11) ^ turn(v[4], 25)) + ((v[4] & v[5]) ^ (~v[4] & v[6])) + K[i] + w[i];
            const uint32_t two = (turn(v[0], 2) ^ turn(v[0], 13) ^ turn(v[0], 22)) + ((v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]));
            std::copy_backward(v.begin(), v.end() - 1, v.end());
            v[4] += one;
            v[0] = one + two;
        }
        for (size_t i = 0; i < 8; ++i) h[i] += v[i];
    }
    static std::string of(const std::vector<uint8_t>& x) {
        Sha256 s;
        const size_t whole = x.size() / 64 * 64;
        for (size_t at = 0; at < whole; at += 64) s.block(x.data() + at);
        std::vector<uint8_t> end(x.begin() + std::ptrdiff_t(whole), x.end());
        end.push_back(0x80);
        while (end.size() % 64 != 56) end.push_back(0);
        for (int k = 7; k >= 0; --k) end.push_back(uint8_t(uint64_t(x.size()) * 8 >> (k * 8)));
        for (size_t at = 0; at < end.size(); at += 64) s.block(end.data() + at);
        std::string out;
        for (const uint32_t v : s.h) for (int k = 28; k >= 0; k -= 4) out += "0123456789abcdef"[(v >> k) & 15];
        return out;
    }
};

const std::string prefix = "sha256:";
} // namespace

std::string stateName(const std::vector<uint8_t>& bytes) { return prefix + Sha256::of(bytes); }

// (it comes out of a song, which may be anybody's, and becomes a file's name)
bool isStateName(const std::string& ref) {
    return ref.size() == prefix.size() + 64 && ref.compare(0, prefix.size(), prefix) == 0
        && std::all_of(ref.begin() + std::ptrdiff_t(prefix.size()), ref.end(), [](char c) { return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'); });
}

void StateStore::setFolder(const std::string& folder) {
    const std::lock_guard<std::mutex> lock(mu);
    dir = folder;
}

std::string StateStore::pathOf(const std::string& ref) const {
    const std::lock_guard<std::mutex> lock(mu);
    return dir.empty() || !isStateName(ref) ? std::string() : dir + "/" + ref.substr(prefix.size()) + ".bin";
}

std::string StateStore::put(const std::vector<uint8_t>& bytes) {
    static std::atomic<int> n { 0 };
    const std::string ref = stateName(bytes), path = pathOf(ref);
    if (bytes.empty() || bytes.size() > kMaxState || path.empty()) return {};
    if (has(ref)) return ref;
    // (written beside it and then given its name: one half written is never there)
    std::error_code e;
    fs::create_directories(fs::path(path).parent_path(), e);
    const std::string part = path + ".part" + std::to_string(++n);
    {
        std::ofstream out(part, std::ios::binary | std::ios::trunc);
        out.write(reinterpret_cast<const char*>(bytes.data()), std::streamsize(bytes.size()));
        out.close();
        if (!out) { fs::remove(part, e); return {}; }
    }
    fs::rename(part, path, e);
    if (e) { fs::remove(part, e); return {}; }
    return ref;
}

bool StateStore::get(const std::string& ref, std::vector<uint8_t>& bytes) const {
    const std::string path = pathOf(ref);
    std::error_code e;
    // (its size is asked first: whatever lies there under this name, it is not read if it is too large)
    const auto size = path.empty() ? 0 : fs::file_size(path, e);
    if (!e && size > 0 && size <= kMaxState) {
        std::vector<uint8_t> got(size_t{size});
        std::ifstream in(path, std::ios::binary);
        const bool whole = bool(in.read(reinterpret_cast<char*>(got.data()), std::streamsize(got.size())));
        if (whole && stateName(got) == ref) {
            bytes = std::move(got);
            return true;
        }
    }
    const std::lock_guard<std::mutex> lock(mu);
    const auto it = held.find(ref);
    if (it == held.end()) return false;
    bytes = it->second;
    return true;
}

bool StateStore::take(const std::string& ref, const std::vector<uint8_t>& bytes) {
    if (!isStateName(ref) || bytes.empty() || bytes.size() > kMaxState || stateName(bytes) != ref) return false;
    if (!put(bytes).empty()) return true;
    const std::lock_guard<std::mutex> lock(mu);
    held[ref] = bytes;
    return true;
}

std::vector<std::string> statesNamed(const Json& song) {
    std::vector<std::string> all;
    for (const auto& t : song["tracks"].items()) for (const auto& p : t["extPlugins"].items()) {
        const std::string ref = p["stateRef"].str("");
        if (isStateName(ref) && std::find(all.begin(), all.end(), ref) == all.end()) all.push_back(ref);
    }
    return all;
}

std::string pluginNamed(const Json& song, const std::string& ref) {
    for (const auto& t : song["tracks"].items()) for (const auto& p : t["extPlugins"].items())
        if (p["stateRef"].str("") == ref) return p["name"].str(p["pluginId"].str("").c_str());
    return {};
}

} // namespace s88::host
