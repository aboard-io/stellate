// A CHOIR, member by member: what part each sings of the note that is played, and with whose voice (docs/SINGER.md).
#pragma once
#include "SingerList.h"
#include <algorithm>
#include <array>
#include <cstdlib>
#include <vector>

namespace s88 {
namespace singer { inline constexpr int CHOIR = 8; }

// sings: 1 the tune itself, 3 a third over it, -3 a third under, 8 an octave over, 10 an octave and a third
struct ChoirMember {
    int sings = 1;
    singer::Who voice = singer::SOPRANO;
};
using ChoirMembers = std::array<ChoirMember, singer::CHOIR>;

// Semitones from note `n` to its part, in the key: of a third's two sizes the one that is in it. `steps`: the key's notes, over `key`
inline int choirInterval(int sings, int n, int key, const std::vector<int>* steps) {
    const int size = std::abs(sings) - 1;
    if (size < 1) return 0;
    // the usual one first, and what else it can be
    static constexpr int WAYS[7][3] = { { 0, 0, 0 }, { 2, 1, 3 }, { 4, 3, 5 }, { 5, 6, 4 }, { 7, 6, 8 }, { 9, 8, 10 }, { 11, 10, 9 } };
    const int way = sings < 0 ? -1 : 1, octaves = size / 7 * 12;
    const int* const ways = WAYS[size % 7];
    if (steps != nullptr) for (int k = 0; k < 3; ++k) {
        const int pc = ((n + way * ways[k] - key) % 12 + 12) % 12;
        if (std::find(steps->begin(), steps->end(), pc) != steps->end()) return way * (octaves + ways[k]);
    }
    return way * (octaves + ways[0]);
}
} // namespace s88
