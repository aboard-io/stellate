// Auto-generated from CMU Arctic bdl studio corpus (1,132 aligned real utterances).
// Real measured median phoneme durations (ms) for connected speech timing.
#pragma once
#include <cstring>

namespace s88 {
constexpr float VOX_REAL_MEDIAN_F0 = 124.03f;

inline float realPhoneDurMs(const char* k, float fallback) {
    if (!k || !k[0]) return fallback;
    if (std::strcmp(k, "AA") == 0) return 80.0f;
    if (std::strcmp(k, "AE") == 0) return 90.0f;
    if (std::strcmp(k, "AH") == 0) return 50.0f;
    if (std::strcmp(k, "AO") == 0) return 100.0f;
    if (std::strcmp(k, "AW") == 0) return 140.0f;
    if (std::strcmp(k, "AX") == 0) return 40.0f;
    if (std::strcmp(k, "AY") == 0) return 130.0f;
    if (std::strcmp(k, "B") == 0) return 70.0f;
    if (std::strcmp(k, "CH") == 0) return 120.0f;
    if (std::strcmp(k, "D") == 0) return 50.0f;
    if (std::strcmp(k, "DH") == 0) return 50.0f;
    if (std::strcmp(k, "EH") == 0) return 60.0f;
    if (std::strcmp(k, "ER") == 0) return 100.0f;
    if (std::strcmp(k, "EY") == 0) return 110.0f;
    if (std::strcmp(k, "F") == 0) return 100.0f;
    if (std::strcmp(k, "G") == 0) return 80.0f;
    if (std::strcmp(k, "H") == 0) return 70.0f;
    if (std::strcmp(k, "IH") == 0) return 47.4f;
    if (std::strcmp(k, "IY") == 0) return 80.0f;
    if (std::strcmp(k, "J") == 0) return 110.0f;
    if (std::strcmp(k, "K") == 0) return 90.0f;
    if (std::strcmp(k, "L") == 0) return 100.0f;
    if (std::strcmp(k, "M") == 0) return 90.0f;
    if (std::strcmp(k, "N") == 0) return 70.0f;
    if (std::strcmp(k, "NG") == 0) return 100.0f;
    if (std::strcmp(k, "OH") == 0) return 110.0f;
    if (std::strcmp(k, "OY") == 0) return 180.0f;
    if (std::strcmp(k, "P") == 0) return 90.0f;
    if (std::strcmp(k, "_") == 0) return 40.0f;
    if (std::strcmp(k, "R") == 0) return 80.0f;
    if (std::strcmp(k, "S") == 0) return 110.0f;
    if (std::strcmp(k, "SH") == 0) return 130.0f;
    if (std::strcmp(k, "T") == 0) return 60.0f;
    if (std::strcmp(k, "TH") == 0) return 100.0f;
    if (std::strcmp(k, "UH") == 0) return 50.0f;
    if (std::strcmp(k, "UW") == 0) return 80.0f;
    if (std::strcmp(k, "V") == 0) return 60.0f;
    if (std::strcmp(k, "W") == 0) return 90.0f;
    if (std::strcmp(k, "Y") == 0) return 80.0f;
    if (std::strcmp(k, "Z") == 0) return 90.0f;
    if (std::strcmp(k, "ZH") == 0) return 110.0f;
    return fallback;
}
} // namespace s88
