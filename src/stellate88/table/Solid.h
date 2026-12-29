// The same centimetres as ui/table/solid.js. Work in the standing thing's frame,
// then in each part's own axes. The normal points out towards the loose ball.
#pragma once
#include "Thing.h"

namespace s88 {
namespace tabletop {

struct Contact {
    Vec normal;
    float depth = 0;
};

struct Solid {
    enum Shape { BOX, CYLINDER, SPHERE, CAPSULE, SHARD };
    Shape shape;
    Vec centre, half;
    float radius, c, s, up, across;
    float corner[3][2] = {};         // SHARD: along and up, from its middle

    Solid(Shape what, float x, float y, float low, float a, float b = 0,
          float h = 0, float turn = 0, float tip = 0) : shape(what) {
        constexpr float rad = 0.01745329252f;
        c = s88m::cos(turn * rad); s = s88m::sin(turn * rad);
        up = s88m::sin(tip * rad); across = s88m::cos(tip * rad);
        radius = shape == BOX ? 0 : a;
        if (shape == BOX) half = { a / 2, b / 2, h / 2 };
        if (shape == CYLINDER) half.z = b / 2;
        if (shape == CAPSULE) half.x = b / 2;
        centre = { x, y, low + (shape == BOX ? std::fabs(up) * half.x +
            std::fabs(across) * half.z : shape == CYLINDER ? half.z : radius) };
    }

    // a triangle cut out of a plate that stands upright, so thick. Its middle is where its weight is, and `half` how far it goes from there
    Solid(Shape what, float, float y, float, float, float thick, float, float x1, float z1, float x2, float z2, float x3, float z3) :
          shape(what), centre { (x1 + x2 + x3) / 3, y, (z1 + z2 + z3) / 3 }, half { 0, thick / 2, 0 }, radius(0), c(1), s(0), up(0), across(1),
          corner { { x1 - centre.x, z1 - centre.z }, { x2 - centre.x, z2 - centre.z }, { x3 - centre.x, z3 - centre.z } } {
        for (const auto& p : corner) { half.x = std::max(half.x, std::fabs(p[0])); half.z = std::max(half.z, std::fabs(p[1])); }
    }

    // A hollow member has less stock than its collision envelope.
    float grams = 0;
    Solid weighed(float g) const { Solid heavy = *this; heavy.grams = g; return heavy; }
    float mass(Of of) const { return grams > 0 ? grams : volume() * made(of).dense; }

    // Smooth side contact for a loose cylindrical member. Inset the
    // end centers so the rounded edges still fit the measured length.
    bool pipe() const { return shape == CYLINDER && half.z > radius; }
    float bore() const { return half.z - radius; }
    float rollingRadius(Of material) const {
        if (pipe() && material == Of::ALUMINIUM) return radius;
        const bool shell = material == Of::MAPLE_PLY || material == Of::CALFSKIN || material == Of::BRONZE;
        return shell && shape == BOX && half.x == half.y && half.x > 10 && half.z < half.x ? half.x : 0.f;
    }

    // cubic cm
    float volume() const {
        constexpr float pi = 3.14159265f;
        if (shape == SHARD) return half.y * std::fabs((corner[1][0] - corner[0][0]) * (corner[2][1] - corner[0][1]) - (corner[1][1] - corner[0][1]) * (corner[2][0] - corner[0][0]));
        if (shape == BOX) return 8 * half.x * half.y * half.z;
        const float ends = 4 * pi / 3 * radius * radius * radius;
        return shape == SPHERE ? ends : 2 * pi * radius * radius * (shape == CYLINDER ? half.z : half.x) + (shape == CAPSULE ? ends : 0);
    }

    // Turn about the upright, then tip the nose of a box up.
    Vec local(Vec p) const {
        const Vec d = p - centre;
        const float x = c * d.x + s * d.y;
        return { across * x + up * d.z, c * d.y - s * d.x, across * d.z - up * x };
    }
    Vec normal(Vec n) const {
        const float x = across * n.x - up * n.z;
        return { c * x - s * n.y, s * x + c * n.y, up * n.x + across * n.z };
    }

    // How high a vertical pour first meets this part. Negative if it misses.
    float roof(Vec p) const {
        p.z = centre.z;
        Vec q = local(p);
        if (shape == BOX) {
            if (std::fabs(q.y) > half.y) return -1;
            float lo = -1e6f, hi = 1e6f;
            const auto slab = [&](float x, float v, float r) {
                if (std::fabs(v) < 1e-6f) return std::fabs(x) <= r;
                const float a = (-r - x) / v, b = (r - x) / v;
                lo = std::max(lo, std::min(a, b));
                hi = std::min(hi, std::max(a, b));
                return lo <= hi;
            };
            return slab(q.x, up, half.x) && slab(q.z, across, half.z) ? centre.z + hi : -1;
        }
        q.x -= std::clamp(q.x, -half.x, half.x);
        const float left = radius * radius - dot(q, q);
        if (left < 0) return -1;
        return centre.z + (shape == CYLINDER ? half.z : std::sqrt(left));
    }

    void touch(Vec p, float r, Contact& best) const {
        const Vec q = local(p);
        if (std::fabs(q.x) > half.x + radius + r ||
            std::fabs(q.y) > half.y + radius + r ||
            std::fabs(q.z) > half.z + radius + r) return;
        Vec d = q - Vec { std::clamp(q.x, -half.x, half.x),
                           std::clamp(q.y, -half.y, half.y),
                           std::clamp(q.z, -half.z, half.z) };
        float reach = r;
        if (shape == CYLINDER) {
            const float side = std::sqrt(q.x * q.x + q.y * q.y);
            if (side <= radius && std::fabs(q.z) <= half.z) {
                const float wall = radius - side, lid = half.z - std::fabs(q.z);
                if (r + std::min(wall, lid) <= best.depth) return;
                const Vec away = side > 0 ? Vec { q.x / side, q.y / side, 0 } : Vec { 1, 0, 0 };
                const Vec cap { 0, 0, std::copysign(1.f, q.z) };
                best = { normal(wall < lid ? away : cap), r + std::min(wall, lid) };
                return;
            }
            const float k = side > radius ? 1 - radius / side : 0;
            d.x *= k; d.y *= k;
        } else reach += radius;
        const float dist = length(d);
        if (dist > 0) {
            if (reach - dist > best.depth) best = { normal(d * (1 / dist)), reach - dist };
            return;
        }
        // Centre on or inside the part. Leave by its nearest face.
        const float x = half.x - std::fabs(q.x), y = half.y - std::fabs(q.y);
        const float z = half.z - std::fabs(q.z), least = std::min({ x, y, z });
        if (reach + least <= best.depth) return;
        Vec n;
        if (least == x) n.x = std::copysign(1.f, q.x);
        else if (least == y) n.y = std::copysign(1.f, q.y);
        else n.z = std::copysign(1.f, q.z);
        best = { normal(n), reach + least };
    }
};

} // namespace tabletop
} // namespace s88
