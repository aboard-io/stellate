// PROFILES (docs/PIANO.md 9.14): the grands besides the reference, as the model's tables. Included by Piano.cpp only,
// inside its tables' namespace, after the reference grand's tables: each profile is a namespace holding only the tables
// its own fit wrote (tools/piano_profile.mjs, through tools/piano_fit.mjs --profile NAME --write), and BC, its B curve.
// PIANO_PROFILE, written inside the namespace, finds those first and the reference grand's for the rest. Generated:
// edit by hand only between fits, and say so in docs/PIANO.md
// clang-format off

// ---- PROFILE second_grand: SECOND GRAND (30 keys, minor thirds A0 to C8; layers v4, v12 and v16 as pp, mf and ff)
namespace second_grand {
const Profile PROFILE = PIANO_PROFILE;
} // namespace second_grand
// ---- (end of second_grand)

// ---- PROFILE third_grand: THIRD GRAND (38 keys, A#0 to C8; layers v2, v3 and v4 as pp, mf and ff)
namespace third_grand {
const Profile PROFILE = PIANO_PROFILE;
} // namespace third_grand
// ---- (end of third_grand)
