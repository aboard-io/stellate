// HAND's instruments, stroke by stroke (HandKind.cpp includes this; the skins are tools/pluck/skins.py's, by their place in
// StruckTables.h). A blow: { skin, place 0 the rim .. 1 the middle, dB, ms after the first, damping -.5 .. .5 more, semitones }
// A stroke: { its name, its blows, how far the hand then bends the skin (semitones) and how fast (ms) }

enum Skins { DAYAN_ = 2, BAYAN_ = 3, COWBELL_ = 25, TABLA_OPEN = 30, TABLA_SHUT, CLAP_, GUIRO_, SLEIGH_, KETTLE_, SNAP_, TOE_, HEEL_, SURDO_,
    TIMBALE_, DAGGA_, TILLI_, PAKHAWAJ_R, PAKHAWAJ_L, MRIDANGAM_R, MRIDANGAM_L, KENDANG_BIG, KENDANG_SMALL, WASHBOARD_, SARON_, GONG_ };

const Stroke CLAP_STROKES[] = {
    { "bright", { { CLAP_, .5f } } },
    { "dull", { { CLAP_, .5f, 0, 0, .1f, -9 } } },
    { "fingers", { { CLAP_, .5f, -9, 0, .2f, 5 } } },
    { "double", { { CLAP_, .5f }, { CLAP_, .5f, -1, 118 } } },
};
const Stroke SNAP_STROKES[] = {
    { "snap", { { SNAP_, .5f } } },
    { "soft", { { SNAP_, .5f, -8, 0, .15f, -3 } } },
};
const Stroke TAP_STROKES[] = {
    { "toe", { { TOE_, 0 } } },
    { "heel", { { HEEL_, 0 } } },
    { "stamp", { { HEEL_, .6f, 3 }, { TOE_, .5f, -2, 4 } } },
    { "brush", { { TOE_, 1, -8 } } },
    { "shuffle", { { TOE_, 1, -6 }, { TOE_, .8f, -2, 92, 0, 1 } } },
    { "flap", { { TOE_, 1, -7 }, { TOE_, 0, 0, 70 } } },
    { "ball change", { { TOE_, 0, -4 }, { TOE_, 0, 0, 105, 0, -1 } } },
    { "cramp roll", { { TOE_, 0, -3 }, { TOE_, 0, -3, 58, 0, 1 }, { HEEL_, 0, -2, 116 }, { HEEL_, 0, 0, 174, 0, 1 } } },
    { "scuff", { { HEEL_, 1, -5 } } },
    { "shuffle ball change", { { TOE_, 1, -6 }, { TOE_, .8f, -3, 85, 0, 1 }, { TOE_, 0, -3, 170 }, { TOE_, 0, 0, 255, 0, -1 } } },
};
// (a scrape's place is its way: 0 away from the player, 1 back; its ms are how long the stick is on the ridges, 0: while held)
const Stroke GUIRO_STROKES[] = {
    { "long", { { GUIRO_, 0, 0, 0 } } },
    { "long back", { { GUIRO_, 1, -2, 0 } } },
    { "short", { { GUIRO_, 0, 0, 125 } } },
    { "short back", { { GUIRO_, 1, -2, 110 } } },
    { "tap", { { GUIRO_, 0, 3, 1 } } },
};
const Stroke WASHBOARD_STROKES[] = {
    { "down", { { WASHBOARD_, 0, 0, 0 } } },
    { "up", { { WASHBOARD_, 1, -2, 0 } } },
    { "short", { { WASHBOARD_, 0, 0, 105 } } },
    { "short up", { { WASHBOARD_, 1, -2, 95 } } },
    { "tap", { { WASHBOARD_, 0, 4, 1 } } },
};
const Stroke SLEIGH_STROKES[] = {
    { "struck", { { SLEIGH_, 0, 0, 0 } } },
    { "shaken", { { SLEIGH_, 1, 0, 0 } } },
};
const Stroke SURDO_STROKES[] = {
    { "open", { { SURDO_, .5f } } },
    { "muted", { { SURDO_, .5f, -3, 0, .34f } } },
    { "middle", { { SURDO_, 1 } } },
    { "hand", { { SURDO_, .8f, -13, 0, .28f, 1 } } },
    { "rim", { { SURDO_, 0 } } },
};
const Stroke TIMBALE_STROKES[] = {
    { "low", { { TIMBALE_, .5f } } },
    { "low rimshot", { { TIMBALE_, .2f, 2 } } },
    { "low hand", { { TIMBALE_, 1, -9, 0, .26f } } },
    { "high", { { TIMBALE_, .5f, 0, 0, 0, 5 } } },
    { "high rimshot", { { TIMBALE_, .2f, 2, 0, 0, 5 } } },
    { "shell", { { TIMBALE_, 0 } } },
    { "bell", { { COWBELL_, 1, -2 } } },
    { "bell, closed", { { COWBELL_, 0, -4 } } },
    { "flam", { { TIMBALE_, .5f, -9, 0, 0, 5 }, { TIMBALE_, .2f, 1, 34, 0, 5 } } },
};
const Stroke DHOL_STROKES[] = {
    { "dagga", { { DAGGA_, 1 } }, 1.1f, 60 },
    { "dagga, pressed", { { DAGGA_, .6f, -4, 0, .3f, 1 } } },
    { "tilli", { { TILLI_, .5f } } },
    { "tilli, rim", { { TILLI_, 0 } } },
    { "both", { { DAGGA_, 1 }, { TILLI_, .5f, -1, 2 } }, 1.1f, 60 },
    { "tilli, twice", { { TILLI_, .5f, -6 }, { TILLI_, .4f, 0, 62 } } },
};
const Stroke TABLA_STROKES[] = {
    { "ge", { { BAYAN_, 1 } } },
    { "ke", { { BAYAN_, 0 } } },
    { "na", { { DAYAN_, 0 } } },
    { "te", { { TABLA_SHUT, 0 } } },
    { "tin", { { TABLA_OPEN, 1, -2 } } },
    { "tun", { { TABLA_OPEN, 0 } } },
    { "re", { { TABLA_SHUT, 1, -2, 0, 0, 1 } } },
    { "dha", { { BAYAN_, 1 }, { DAYAN_, 0, 0, 1 } } },
    { "tirakita", { { TABLA_SHUT, 0, -3 }, { TABLA_SHUT, .5f, -4, 68, 0, 1 }, { BAYAN_, 0, -3, 136 }, { TABLA_SHUT, 1, -2, 204 } } },
    { "dhin", { { BAYAN_, 1 }, { TABLA_OPEN, 1, -2, 1 } } },
    { "ghe, sliding up", { { BAYAN_, 1, 0, 0, -.1f, -1 } }, 6, 150 },
    { "kra", { { BAYAN_, 0, -3 }, { DAYAN_, 0, 0, 38 } } },
};
const Stroke PAKHAWAJ_STROKES[] = {
    { "ga", { { PAKHAWAJ_L, 1 } } },
    { "ka", { { PAKHAWAJ_L, 0 } } },
    { "ta", { { PAKHAWAJ_R, 0 } } },
    { "ti", { { PAKHAWAJ_R, 1 } } },
    { "din", { { PAKHAWAJ_R, .5f } } },
    { "na", { { PAKHAWAJ_R, .15f, -4, 0, .1f } } },
    { "te", { { PAKHAWAJ_R, .9f, -2, 0, .05f, -2 } } },
    { "dha", { { PAKHAWAJ_L, 1 }, { PAKHAWAJ_R, 0, 0, 1 } } },
    { "tite", { { PAKHAWAJ_R, 1, -2 }, { PAKHAWAJ_R, .9f, -1, 84, 0, -2 } } },
    { "dhin", { { PAKHAWAJ_L, 1 }, { PAKHAWAJ_R, .5f, 0, 1 } } },
    { "kat", { { PAKHAWAJ_L, 0, 2, 0, .1f }, { PAKHAWAJ_R, .9f, -4, 2 } } },
    { "dhet", { { PAKHAWAJ_R, .8f, 2, 0, .1f, -3 }, { PAKHAWAJ_L, .5f, -4, 1, .2f } } },
};
const Stroke MRIDANGAM_STROKES[] = {
    { "thom", { { MRIDANGAM_L, 1 } } },
    { "tha", { { MRIDANGAM_L, 0 } } },
    { "nam", { { MRIDANGAM_R, 0 } } },
    { "thi", { { MRIDANGAM_R, 1 } } },
    { "dhin", { { MRIDANGAM_R, .5f } } },
    { "chapu", { { MRIDANGAM_R, .3f, 1, 0, .08f, 1 } } },
    { "ki", { { MRIDANGAM_R, .9f, -3, 0, .1f, 2 } } },
    { "tham", { { MRIDANGAM_L, 1 }, { MRIDANGAM_R, 0, 0, 1 } } },
    { "thaka", { { MRIDANGAM_L, 0, -1 }, { MRIDANGAM_R, 1, -2, 80 } } },
    { "dhim", { { MRIDANGAM_L, 1 }, { MRIDANGAM_R, .5f, 0, 1 } } },
    { "gumki", { { MRIDANGAM_L, 1, 0, 0, -.1f, -1 } }, 5, 130 },
    { "arai chapu", { { MRIDANGAM_R, .4f, 0, 0, -.05f, -1 } } },
};
const Stroke KENDANG_STROKES[] = {
    { "dah", { { KENDANG_BIG, 1 } } },
    { "ket", { { KENDANG_BIG, 0, -4 } } },
    { "tak", { { KENDANG_SMALL, 0 } } },
    { "tung", { { KENDANG_SMALL, .5f } } },
    { "dhung", { { KENDANG_BIG, .5f, 0, 0, -.05f, 3 } } },
    { "lung", { { KENDANG_SMALL, .7f, -3, 0, .05f, -5 } } },
    { "tok", { { KENDANG_SMALL, .1f, -2, 0, .2f, 3 } } },
    { "ndang", { { KENDANG_BIG, 1 }, { KENDANG_SMALL, 0, 0, 2 } } },
    { "dlang", { { KENDANG_BIG, .5f, -2, 0, 0, 3 }, { KENDANG_SMALL, 0, 0, 72 } } },
    { "dlong", { { KENDANG_BIG, 1, -2 }, { KENDANG_SMALL, .7f, 0, 78, 0, -5 } } },
    { "hen", { { KENDANG_BIG, 1, -3, 0, .2f } }, 3, 45 },
};
const Stroke SARON_STROKES[] = { { "struck", { { SARON_, .5f } } } };
const Stroke KENONG_STROKES[] = { { "struck", { { KETTLE_, .5f } } } };
const Stroke GONG_STROKES[] = { { "struck", { { GONG_, 1 } } } };

// home: the note the instrument is at rest; sa: a drum with a note of its own, that can follow the song's key; pitched: the key is
// its pitch and never a stroke; mutes: let go, a hand takes hold of it
struct Kit { const Stroke* strokes; int count; int home; bool sa, pitched, mutes; };
#define S88_KIT(list, ...) { list, int(sizeof list / sizeof list[0]), __VA_ARGS__ }
const Kit KITS[] = {
    S88_KIT(CLAP_STROKES, 60, false, false, false), S88_KIT(SNAP_STROKES, 60, false, false, false), S88_KIT(TAP_STROKES, 60, false, false, false),
    S88_KIT(GUIRO_STROKES, 60, false, false, false), S88_KIT(WASHBOARD_STROKES, 60, false, false, false), S88_KIT(SLEIGH_STROKES, 60, false, false, false),
    S88_KIT(SURDO_STROKES, 36, false, false, false), S88_KIT(TIMBALE_STROKES, 57, false, false, false), S88_KIT(DHOL_STROKES, 41, false, false, false),
    S88_KIT(TABLA_STROKES, 61, true, false, false), S88_KIT(PAKHAWAJ_STROKES, 50, true, false, false), S88_KIT(MRIDANGAM_STROKES, 52, true, false, false),
    S88_KIT(KENDANG_STROKES, 50, false, false, false),
    S88_KIT(SARON_STROKES, 60, false, true, true), S88_KIT(KENONG_STROKES, 60, false, true, true), S88_KIT(GONG_STROKES, 43, false, true, false),
};
#undef S88_KIT
