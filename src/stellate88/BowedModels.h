// Which of PHYS's models are a bowed string, for whoever must know without the kinds (Kinds.h).
#pragma once

namespace s88 {
namespace kind {
// the bowed strings, one line of them: 0 violin, 1 viola, 2 cello, 3 double bass, 4 viol, 5 sarangi, 6 jinghu, 7 erhu; -1 not one
constexpr int PHYS_FIDDLES = 46, BOWED_ALL = 8;
inline constexpr int bowedOf(int wave) { return wave >= 9 && wave <= 12 ? wave - 9 : wave >= PHYS_FIDDLES && wave < PHYS_FIDDLES + 4 ? wave - PHYS_FIDDLES + 4 : -1; }
// the fitted one of the first four whose hand and string it borrows
inline int bowedLike(int bowed) { constexpr int like[BOWED_ALL] = { 0, 1, 2, 3, 2, 1, 0, 0 }; return like[bowed & 7]; }
} // namespace kind
} // namespace s88
