// WHAT ONE THROWS (docs/TABLE.md): a brick, a tennis ball, a coin, a mallet and an axe. Bodies like any other (Bodies.h), of what they are made of,
// about their own middle: x is along the thing, z up as it lies in the hand. What they do on their way is the engine's, and what they hit is told
// of it as of any blow (World::strikes). ui/table/throw-hand.js draws them, and knows them by the same numbers
#pragma once
#include "Bodies.h"
#include "Thing.h"

namespace s88 {
namespace tabletop {
namespace thrown {

constexpr int SLOT = 100;
enum What { BRICK, BALL, COIN, MALLET, AXE, SHOT, WHATS };

inline const Part brick[] = { { { Solid::BOX, 0, 0, -3.25f, 21.5f, 10.2f, 6.5f }, Of::BRICK } };
inline const Part ball[] = { { { Solid::SPHERE, 0, 0, -3.3f, 3.3f }, Of::RUBBER } };
// A hollow steel shot keeps the training weight and diameter.
inline const Part shot[] = { { { Solid::SPHERE, 0, 0, -3.3f, 3.3f }, Of::SPRING_STEEL } };
inline const Part coin[] = { { { Solid::CYLINDER, 0, 0, -0.1f, 1.25f, 0.2f }, Of::COPPER } };
inline const Part mallet[] = { { { Solid::BOX, -6, 0, -0.75f, 26, 1.5f, 1.5f }, Of::BEECH }, { { Solid::BOX, 8.5f, 0, -2.9f, 6.4f, 10.5f, 5.8f }, Of::BEECH } };
// its haft, the back of its head, and its edge: only that cuts
inline const Part axe[] = { { { Solid::BOX, -7, 0, -1.1f, 46, 3, 2.2f }, Of::BEECH }, { { Solid::BOX, 18, 0.3f, -1.3f, 7.6f, 11.6f, 2.6f }, Of::SPRING_STEEL }, { { Solid::BOX, 18, 7.3f, -0.25f, 12.4f, 2.4f, 0.5f }, Of::SPRING_STEEL } };
inline const Form LIST[WHATS] = { { "brick", brick, 1 }, { "ball", ball, 1 }, { "coin", coin, 1 }, { "mallet", mallet, 2 }, { "axe", axe, 3 }, { "shot", shot, 1 } };

inline constexpr float GRAMS[WHATS] = { 2300, 58, 9, 430, 1720, 400 }; // shot: weighted training ball, same diameter
inline constexpr float SPRINGS[WHATS] = { 0.08f, 0.78f, 0.45f, 0.3f, 0.12f, 0.36f }; // (clay crumbles where it lands, and an axe bites)
struct Hits { float sharp; int with; };                       // as an instrument hears it (Blow)
inline Hits surface(Of of) {
    const Stuff s = made(of);
    return { std::clamp(s.hard / (s.hard + 120), 0.08f, 0.8f),
             s.stiff < 1 ? tabletop::RUBBER : s.stiff < 40 ? WOOD : s.stiff < 150 ? tabletop::BRASS : STEEL };
}
inline Hits hits(int what, int part, Of material = Of::BEECH) {
    if (what >= SLOT) return surface(material);
    switch (what) {
    case BRICK: return { 0.45f, tabletop::BRASS };
    case SHOT: return surface(shot[0].of);
    case BALL: return { 0.05f, tabletop::RUBBER };
    case COIN: return { 0.7f, STEEL };
    case MALLET: return { 0.3f, WOOD };
    default: return part == 0 ? Hits { 0.2f, WOOD } : part == 1 ? Hits { 0.3f, STEEL } : Hits { 0.95f, STEEL };
    }
}

// puts one there. It is nobody's
inline int put(const World& w, Bodies& to, int what, Pose at, Vec v = {}, Vec spin = {}, float late = 0, bool launched = true) {
    const int body = to.put(w, LIST[what], at, Held::FREE, v, spin, late);
    if (body < 0) return body;
    to.weighs(body, GRAMS[what]);
    to.drags(body, what == BALL ? 0.16f : 0, what == BALL ? SPRINGS[what] : -1);
    to.thrown(body, what, what == BALL ? 0 : SPRINGS[what], launched);
    return body;
}

} // namespace thrown
} // namespace tabletop
} // namespace s88
