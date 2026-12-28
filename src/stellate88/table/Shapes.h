// A thing's solids (Solid.h) as Box3D has them. For what sees that engine from the inside: Bodies.cpp, and the hand's own small one (wasm/hand.cpp)
#pragma once
#include "Solid.h"
#include "box3d/box3d.h"
#include "box3d/collision.h"

namespace s88 {
namespace tabletop {

inline b3Transform lies(const Solid& s, float out) { // where its middle is on the thing, and how it lies there
    const b3Quat turn = b3NormalizeQuat({ { 0, 0, 0.7071067811865f * std::copysign(std::sqrt(std::max(0.f, 1 - s.c)), s.s) }, 0.7071067811865f * std::sqrt(std::max(0.f, 1 + s.c)) });
    const float half = std::sqrt(std::max(0.f, (1 + s.across) * 0.5f));
    const b3Quat tip = { { 0, -(half > 1e-4f ? s.up / (2 * half) : 1.f), 0 }, half }; // (its nose up)
    return { { s.centre.x + out, s.centre.y, s.centre.z }, b3MulQuat(turn, b3NormalizeQuat(tip)) };
}
// a cylinder, 1 cm high and 1 cm in radius about its middle: every other is this one, stretched
inline b3HullData* roundHull() {
    b3Vec3 ring[32];
    for (int i = 0; i < 16; ++i) for (int k = 0; k < 2; ++k) ring[i * 2 + k] = { s88m::cos(float(i) * 0.39269908f), s88m::sin(float(i) * 0.39269908f), k ? 0.5f : -0.5f };
    return b3CreateHull(ring, 32, 32);
}
inline b3ShapeId shapeOf(b3BodyId to, const b3ShapeDef& d, const Solid& s, float out, const b3HullData* round, const b3Transform* mount = nullptr) {
    b3Transform x = lies(s, out);
    if (mount) x = b3MulTransforms(*mount, x);
    if (s.shape == Solid::BOX) { const b3BoxHull h = b3MakeTransformedBoxHull(std::max(0.05f, s.half.x), std::max(0.05f, s.half.y), std::max(0.05f, s.half.z), x); return b3CreateHullShape(to, &d, &h.base); }
    if (s.shape == Solid::CYLINDER) return b3CreateTransformedHullShape(to, &d, round, x, { std::max(0.05f, s.radius), std::max(0.05f, s.radius), std::max(0.1f, 2 * s.half.z) });
    if (s.shape == Solid::SPHERE) { const b3Sphere h { x.p, s.radius }; return b3CreateSphereShape(to, &d, &h); }
    if (s.shape == Solid::SHARD) {
        b3Vec3 p[6];
        for (int i = 0; i < 6; ++i) p[i] = b3TransformPoint(x, { s.corner[i % 3][0], i < 3 ? -s.half.y : s.half.y, s.corner[i % 3][1] });
        b3HullData* h = b3CreateHull(p, 6, 6);
        if (!h) return {};
        const b3ShapeId is = b3CreateHullShape(to, &d, h);
        b3DestroyHull(h);
        return is;
    }
    const b3Vec3 l = b3RotateVector(x.q, { s.half.x, 0, 0 });
    const b3Capsule h { b3Sub(x.p, l), b3Add(x.p, l), s.radius };
    return b3CreateCapsuleShape(to, &d, &h);
}

} // namespace tabletop
} // namespace s88
