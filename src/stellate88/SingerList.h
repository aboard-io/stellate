// Saved singer numbers are stable. Add new voices at the end.
#pragma once
namespace s88::singer {
enum Who { SOPRANO, MEZZO, CONTRALTO, TENOR, BARITONE, BASS, SINGERS };
struct Range { const char* file; int lowest, highest; Who partner; };
inline constexpr Range ranges[] = {
    { "cards/singer-soprano.bin", 55, 76, BARITONE },
    { "cards/singer-mezzo-soprano.bin", 53, 74, TENOR },
    { "cards/singer-contralto.bin", 50, 71, BASS },
    { "cards/singer-tenor.bin", 48, 69, MEZZO },
    { "cards/singer-baritone.bin", 43, 64, SOPRANO },
    { "cards/singer-bass.bin", 38, 60, CONTRALTO }
};
static_assert(sizeof ranges / sizeof *ranges == SINGERS);
struct Card;
}
