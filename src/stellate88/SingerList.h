// Saved singer numbers are stable. Add new voices at the end.
#pragma once
namespace s88::singer {
enum Who { SOPRANO, MEZZO, CONTRALTO, TENOR, BARITONE, BASS, SINGERS };
struct Range { const char* file; int lowest, highest; };
inline constexpr Range ranges[] = {
    { "cards/singer-soprano.bin", 55, 76 },
    { "cards/singer-mezzo-soprano.bin", 53, 74 },
    { "cards/singer-contralto.bin", 50, 71 },
    { "cards/singer-tenor.bin", 48, 69 },
    { "cards/singer-baritone.bin", 43, 64 },
    { "cards/singer-bass.bin", 38, 60 }
};
static_assert(sizeof ranges / sizeof *ranges == SINGERS);
struct Card;
}
