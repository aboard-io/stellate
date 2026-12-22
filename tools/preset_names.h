// A preset by the name it has or one it had (docs/PRESET-LIBRARY.md), as ui/library.js looks one up: case does not count.
#pragma once
#include <cctype>
#include <string>
#include "../src/stellate88/Json.h"

namespace s88 {
inline bool sameName(const std::string& a, const std::string& b) {
    if (a.size() != b.size()) return false;
    for (size_t i = 0; i < a.size(); ++i) if (std::tolower(static_cast<unsigned char>(a[i])) != std::tolower(static_cast<unsigned char>(b[i]))) return false;
    return true;
}
inline bool presetIs(const Json& preset, const std::string& name) {
    if (sameName(preset["name"].str(""), name)) return true;
    if (preset["was"].isArray()) for (const auto& w : preset["was"].items()) if (sameName(w.str(""), name)) return true;
    return false;
}
} // namespace s88
