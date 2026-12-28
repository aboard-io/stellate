// THE HAND ON THE TABLE (ui/table/hands.js): what a finger pushes about, shoves, tips and stands up again. The same engine as everything else that
// moves there (docs/PHYSICS.md), in a small module of its own: it has to answer within a picture, on the page's own thread, and before
// anything sounds. wasm/hand.sh builds it into ui/table/hand.wasm. Centimetres, grams, seconds, z up; numbers go through `io`.
#include "table/Shapes.h"
#include <vector>

using namespace s88::tabletop;
namespace {
constexpr uint64_t THINGS = 1, FLOOR = 2, BELTS = 4;
struct One { b3BodyId id {}; std::vector<b3ShapeId> shapes; bool fixed = false; };
b3WorldId world {};
b3BodyId belts {};
bool belted = false;
b3HullData* round_ = nullptr;
std::vector<One> all;
float io[16];

b3Quat about(float a) { return { { 0, 0, s88m::sin(a / 2) }, s88m::cos(a / 2) }; }
b3ShapeDef shape(float rubs, float dense, uint64_t is, uint64_t meets) {
    b3ShapeDef d = b3DefaultShapeDef();
    d.density = dense; d.baseMaterial.friction = rubs; d.baseMaterial.restitution = 0.05f; d.updateBodyMass = false;
    d.filter.categoryBits = is; d.filter.maskBits = meets;
    return d;
}
}
#define HAND(name) extern "C" __attribute__((export_name(#name), used))

HAND(numbers) float* numbers() { return io; }
HAND(begin) void begin() {
    if (!round_) round_ = roundHull();
    b3WorldDef d = b3DefaultWorldDef();
    d.gravity = { 0, 0, -981 }; d.maximumLinearSpeed = 1e4f; d.restitutionThreshold = 8; d.contactSpeed = 100; d.workerCount = 1;
    if (b3World_IsValid(world)) b3DestroyWorld(world);
    world = b3CreateWorld(&d);
    all.clear(); belted = false;
    b3BodyDef top = b3DefaultBodyDef(); top.position = { 0, 0, -20 };
    const b3ShapeDef s = shape(0.5f, 0, FLOOR, ~0ull);
    shapeOf(b3CreateBody(world, &top), s, Solid { Solid::BOX, 0, 0, 0, 10000, 10000, 20 }, 0, round_);
}
HAND(end) void end() { b3DestroyWorld(world); all.clear(); }
// a thing: where it stands, whether it can be moved, whether it is the one that is held. Its solids after it
HAND(thing) int thing(float x, float y, float turn, int fixed, int held) {
    b3BodyDef d = b3DefaultBodyDef();
    d.type = fixed ? b3_staticBody : b3_dynamicBody; d.position = { x, y, 0.02f }; d.rotation = about(turn);
    d.linearDamping = held ? 0 : 1.2f; d.angularDamping = held ? 0 : 2.5f; d.sleepThreshold = 1;
    One o; o.id = b3CreateBody(world, &d); o.fixed = fixed;
    all.push_back(std::move(o));
    return int(all.size()) - 1;
}
HAND(solid) void solid(int n, int what, float x, float y, float low, float a, float b, float h, float turn, float tip) {
    all[size_t(n)].shapes.push_back(shapeOf(all[size_t(n)].id, shape(0.45f, 0.001f, THINGS, ~0ull), Solid { Solid::Shape(what), x, y, low, a, b, h, turn, tip }, 0, round_));
}
// how heavy it is, how high its weight sits, and how hard it is to tip and to turn
HAND(weighs) void weighs(int n, float grams, float high, float flat, float round) {
    b3MassData m {};
    m.mass = grams; m.center = { 0, 0, high };
    m.inertia.cx.x = m.inertia.cy.y = flat; m.inertia.cz.z = round;
    b3Body_SetMassData(all[size_t(n)].id, m);
}
// held, it is carried and not dragged: it stays upright, and nothing holds it back
HAND(carried) void carried(int n, int on) {
    b3MotionLocks l {}; l.angularX = l.angularY = on;
    b3Body_SetMotionLocks(all[size_t(n)].id, l);
    for (const b3ShapeId s : all[size_t(n)].shapes) b3Shape_SetFriction(s, on ? 0 : 0.45f);
}
HAND(sends) void sends(int n, float x, float y, float z, float turning) {
    b3Body_SetAwake(all[size_t(n)].id, true);
    b3Body_SetLinearVelocity(all[size_t(n)].id, { x, y, z }); b3Body_SetAngularVelocity(all[size_t(n)].id, { 0, 0, turning });
}
HAND(put) void put(int n) { b3Body_SetTransform(all[size_t(n)].id, { io[0], io[1], io[2] }, b3NormalizeQuat({ { io[3], io[4], io[5] }, io[6] })); b3Body_SetAwake(all[size_t(n)].id, true); }
// io: where it is, how it lies (x y z w), how fast it goes and turns. true: it moves
HAND(is) int is(int n) {
    const One& o = all[size_t(n)];
    const b3Vec3 p = b3Body_GetPosition(o.id), v = b3Body_GetLinearVelocity(o.id), w = b3Body_GetAngularVelocity(o.id);
    const b3Quat q = b3Body_GetRotation(o.id);
    const float l[13] = { p.x, p.y, p.z, q.v.x, q.v.y, q.v.z, q.s, v.x, v.y, v.z, w.x, w.y, w.z };
    std::copy_n(l, 13, io);
    return !o.fixed && b3Body_IsAwake(o.id);
}
// the belts are in the way of all but what they go round
HAND(tied) void tied(int n) { for (const b3ShapeId s : all[size_t(n)].shapes) { b3Filter f = b3Shape_GetFilter(s); f.maskBits = ~BELTS; b3Shape_SetFilter(s, f, true); } }
HAND(unbelt) void unbelt() { if (belted) b3DestroyBody(belts); belted = false; }
HAND(belt) void belt(float x, float y, float low, float l, float w, float h, float turn) {
    if (!belted) { const b3BodyDef d = b3DefaultBodyDef(); belts = b3CreateBody(world, &d); belted = true; }
    shapeOf(belts, shape(0.45f, 0, BELTS, ~0ull), Solid { Solid::BOX, x, y, low, l, w, h, turn }, 0, round_);
}
HAND(step) void step(float dt) { b3World_Step(world, dt, 4); }
