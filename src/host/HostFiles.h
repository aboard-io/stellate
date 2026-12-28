// A small file read whole, and written whole or not at all: the lists the host keeps
#pragma once
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>

namespace s88::host {

inline std::string slurpFile(const std::string& path) {
    std::ifstream in(path, std::ios::binary);
    if (!in) return {};
    std::stringstream ss;
    ss << in.rdbuf();
    return ss.str();
}

// Whole, or as it was before: written beside it and then given its name
inline bool writeFile(const std::string& path, const std::string& content) {
    namespace fs = std::filesystem;
    const std::string part = path + ".part";
    std::error_code e;
    if (const fs::path p(path); p.has_parent_path()) fs::create_directories(p.parent_path(), e);
    {
        std::ofstream out(part, std::ios::binary | std::ios::trunc);
        out << content;
        out.close();
        if (!out) { fs::remove(part, e); return false; }
    }
    fs::rename(part, path, e);
    if (!e) return true;
    std::error_code none;
    fs::remove(part, none);
    return false;
}

} // namespace s88::host
