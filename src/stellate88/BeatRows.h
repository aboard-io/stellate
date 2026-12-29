#pragma once
#include <cstdint>
#include <algorithm>
#include <array>
#include <cmath>
#include <string>

namespace s88::rhythm {
enum { LEVEL, FILTER, CRUSH, PITCH, PAN, ECHO, ROOM, LANES };
constexpr int STEPS=16;
// a step: how much (0..100; the pitch -24..24, the pan -100..100), how likely, held on into the next, or gliding to it
struct Step { float much = 0; uint8_t likely = 100; bool tied = false, glides = false, present = false; };
struct Rows {
    // An optional eighth string is a play order, using one-based slice numbers.
    int source[32]{};
    void arrange(const std::string& text) {
        auto s=text.c_str();
        for(int& k:source) {
            while(*s==' ') ++s;
            if(!*s) break;
            while(*s>='0' && *s<='9') k=std::min(32,10*k+*s++-'0');
            while(*s && *s!=' ') ++s;
        }
    }
    std::array<std::array<Step, STEPS>, LANES> at {};
    // Writing sixteen rests is different from leaving the lane blank.
    bool has(int lane) const { return at[lane][0].present; }
};
// a row as the song has it: steps apart by spaces, "80", "." for none, "60?50" half the time, "80_" held on, "20/" gliding
inline void readRow(const std::string& text, int lane, std::array<Step, STEPS>& out) {
    out = {};
    const char* c = text.c_str();
    const float least = lane == PITCH ? -24.f : lane == PAN ? -100.f : 0.f, most = lane == PITCH ? 24.f : 100.f;
    const auto number = [&](float lo, float hi) { // (no strtof: the language's decimal sign is not the song's)
        float x = 0, part = 1; const bool minus = *c == '-'; if (minus) ++c;
        for (; *c >= '0' && *c <= '9'; ++c) x = std::min(x * 10 + float(*c - '0'), 1e4f);
        if (*c == '.' && c[1] >= '0' && c[1] <= '9') for (++c; *c >= '0' && *c <= '9'; ++c) { part /= 10; x += part * float(*c - '0'); }
        return std::clamp(minus ? -x : x, lo, hi);
    };
    for (Step& s : out) {
        while (*c == ' ') ++c;
        if (!*c) return;
        s.present = true;
        if (*c == '.') ++c; else s.much = number(least, most);
        for (; *c && *c != ' ';) {
            if (*c == '?') { ++c; s.likely = uint8_t(std::lround(number(0, 100))); }
            else { s.tied = s.tied || *c == '_'; s.glides = s.glides || *c == '/'; ++c; }
        }
    }
}
}
