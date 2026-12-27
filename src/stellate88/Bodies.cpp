// What is behind table/Bodies.h: Box3D (third_party/box3d), the memory it lives in, and what is made of its contacts (docs/PHYSICS.md).
// Nothing else in the engine includes it.
#include "table/Rings.h"
#include "table/Thrown.h"
#include "table/World.h"
#include "box3d/box3d.h"
#include "box3d/collision.h"
#include <cstring>
#include <mutex>

extern "C" void* s88_b3World(b3WorldId id, size_t* bytes);

namespace s88 {
namespace tabletop {
namespace {

// ------------------------------------------------------------------------------------------------ its memory
// One stretch, taken once. What is given back is given out again to whoever wants as much. Nothing in it says where it lies but the
// engine's own pointers, and it never moves: a copy put back is the world as it was.
struct Arena {
    static constexpr size_t GRAIN = 64, BYTES = 3u << 20, GRAINS = BYTES / GRAIN, SIZES = 64;
    struct Head { uint32_t top = 0, most = 0, lost = 0, free[SIZES] = {}, loft = 0, lofts = 0; } head; // (free: a grain's number and one. loft: where what is only for the length of a step is reckoned, which no picture needs)
    std::vector<uint8_t> tags = std::vector<uint8_t>(GRAINS);
    std::unique_ptr<unsigned char[]> raw { new unsigned char[BYTES + GRAIN] };
    unsigned char* base = reinterpret_cast<unsigned char*>((reinterpret_cast<uintptr_t>(raw.get()) + GRAIN - 1) & ~uintptr_t(GRAIN - 1));

    static uint32_t size(uint32_t n, uint32_t& what) { // eight sizes, and from there four to a doubling
        if (n <= 8) { what = n - 1; return n; }
        uint32_t shift = 0;
        while (((n - 1) >> shift) > 7) ++shift;
        const uint32_t q = ((n - 1) >> shift) + 1;
        what = 8 + (shift - 1) * 4 + (q - 5);
        return q << shift;
    }
    void* get(size_t bytes) {
        uint32_t what, n = size(uint32_t((bytes + GRAIN - 1) / GRAIN), what), at;
        if (head.free[what]) { at = head.free[what] - 1; std::memcpy(&head.free[what], base + at * GRAIN, 4); }
        else if (head.top + n <= GRAINS) { at = head.top; head.top += n; head.most = std::max(head.most, head.top); }
        else { ++head.lost; return nullptr; }
        tags[at] = uint8_t(what);
        if (bytes == 128 * 1024 && !head.lofts) { head.loft = at; head.lofts = n; }
        return base + at * GRAIN;
    }
    // what of it is worth a copy: f(from which grain, how many)
    template <class F> void each(F&& f) const { if (head.lofts) { f(0u, head.loft); f(head.loft + head.lofts, head.top - head.loft - head.lofts); } else f(0u, head.top); }
    void put(void* p) {
        const uint32_t at = uint32_t((static_cast<unsigned char*>(p) - base) / GRAIN), what = tags[at];
        std::memcpy(p, &head.free[what], 4);
        head.free[what] = at + 1;
    }
};
thread_local Arena* here = nullptr; // whose turn it is on this thread: the engine has one allocator for all its worlds
struct Turned { Arena* was; explicit Turned(Arena& a) : was(here) { here = &a; } ~Turned() { here = was; } };
std::mutex making;                  // (and one list of them. Worlds are made and thrown away off the audio thread only)

b3Vec3 b(Vec v) { return { v.x, v.y, v.z }; }
b3Quat b(Turn q) { return { { q.x, q.y, q.z }, q.w }; }
Vec v(b3Vec3 p) { return { p.x, p.y, p.z }; }
Turn q(b3Quat r) { return { r.v.x, r.v.y, r.v.z, r.s }; }

// what a shape and a body say of themselves
struct Said { int part; Of of; };
void* say(int part, Of of) { return reinterpret_cast<void*>(uintptr_t(uint32_t(part) << 8 | uint32_t(of))); }
Said said(void* p) { const uint32_t u = uint32_t(reinterpret_cast<uintptr_t>(p)); return { int(u >> 8), Of(u & 255) }; }
void* whose(int n) { return reinterpret_cast<void*>(uintptr_t(n)); } // 1..MOST_BODIES: a body and one. Over that: a slot's own solids, the table first
int whose(void* p) { return int(reinterpret_cast<uintptr_t>(p)); }

float friction(float a, uint64_t, float c, uint64_t) { return std::sqrt(a * c); }
constexpr uint64_t BITES = 256; // (beside its stuff: however well that on which it lands springs, it goes no better than so)
float bounce(float a, uint64_t of, float c, uint64_t on) {
    const Stuff x = made(Of(of & 255)), y = made(Of(on & 255));
    const float both_ = bounces(of & BITES ? x.springs : a, x, on & BITES ? y.springs : c, y);
    return std::min(both_, std::min(of & BITES ? a : 1.f, on & BITES ? c : 1.f));
}

// who meets whom: the solids that everyone sees of what stands in a slot; its finer ones, which only its own see; and what goes about
constexpr uint64_t FREE = 1ull << 60, FLOOR = 1ull << 61, TILE = 1ull << 62, COARSE = (1ull << 24) - 1, FINE = COARSE << 24;
uint64_t coarse(int slot) { return 1ull << slot; }
uint64_t fine(int slot) { return 1ull << (24 + slot); }

} // namespace

struct Bodies::Engine {
    Arena arena;
    b3WorldId id {};
    unsigned char* self = nullptr;  // the world's own struct
    size_t selfs = 0;
    b3HullData* round = nullptr;    // a cylinder, 1 cm high and 1 cm in radius about its middle: every other is this one, stretched

    static b3Transform at(const Solid& s, float out) { // where its middle is on the thing, and how it lies there
        const b3Quat turn = b3NormalizeQuat({ { 0, 0, 0.7071067811865f * std::copysign(std::sqrt(std::max(0.f, 1 - s.c)), s.s) }, 0.7071067811865f * std::sqrt(std::max(0.f, 1 + s.c)) });
        const float half = std::sqrt(std::max(0.f, (1 + s.across) * 0.5f));
        const b3Quat tip = { { 0, -(half > 1e-4f ? s.up / (2 * half) : 1.f), 0 }, half }; // (its nose up)
        return { { s.centre.x + out, s.centre.y, s.centre.z }, b3MulQuat(turn, b3NormalizeQuat(tip)) };
    }
    void shape(b3BodyId to, const Solid& s, Of of, int part, float out, uint64_t is, uint64_t meets, float springs, float dense) {
        const Stuff m = made(of);
        b3ShapeDef d = b3DefaultShapeDef();
        d.density = dense > 0 ? dense : m.dense;
        d.baseMaterial.friction = m.slides; d.baseMaterial.restitution = springs >= 0 ? springs : m.springs;
        d.baseMaterial.userMaterialId = uint64_t(of);
        d.updateBodyMass = false; d.userData = say(part, of);
        d.filter.categoryBits = is; d.filter.maskBits = meets;
        const b3Transform x = at(s, out);
        if (s.shape != Solid::BOX) d.baseMaterial.rollingResistance = 0.006f + 0.3f * m.loses;
        if (s.shape == Solid::BOX) { const b3BoxHull h = b3MakeTransformedBoxHull(std::max(0.05f, s.half.x), std::max(0.05f, s.half.y), std::max(0.05f, s.half.z), x); b3CreateHullShape(to, &d, &h.base); }
        else if (s.shape == Solid::CYLINDER) b3CreateTransformedHullShape(to, &d, round, x, { std::max(0.05f, s.radius), std::max(0.05f, s.radius), std::max(0.1f, 2 * s.half.z) });
        else if (s.shape == Solid::SPHERE) { const b3Sphere h { x.p, s.radius }; b3CreateSphereShape(to, &d, &h); }
        else { const b3Vec3 l = b3RotateVector(x.q, { s.half.x, 0, 0 }); const b3Capsule h { b3Sub(x.p, l), b3Add(x.p, l), s.radius }; b3CreateCapsuleShape(to, &d, &h); }
    }
};

Bodies::Bodies() : now(new Now), engine(new Engine) {
    std::lock_guard<std::mutex> one(making);
    static const bool once = (b3SetAllocator([](int32_t n, int32_t) -> void* { return here ? here->get(size_t(n)) : nullptr; }, [](void* p) { if (here) here->put(p); }), true);
    (void)once;
    Engine& e = *engine;
    Turned turn(e.arena);
    b3WorldDef d = b3DefaultWorldDef(); // (a unit is a centimetre, so its slop of 0.005 is half a tenth of a millimetre)
    d.gravity = { 0, 0, -G }; d.maximumLinearSpeed = 1e4f; d.restitutionThreshold = 8; d.contactSpeed = 100; d.contactHertz = 120; d.workerCount = 1;
    d.frictionCallback = friction; d.restitutionCallback = bounce;
    d.capacity = { 64, 64, 32, 32, 128 };
    e.id = b3CreateWorld(&d);
    e.self = static_cast<unsigned char*>(s88_b3World(e.id, &e.selfs));
    b3Vec3 ring[32];
    for (int i = 0; i < 16; ++i) for (int k = 0; k < 2; ++k) ring[i * 2 + k] = { s88m::cos(float(i) * 0.39269908f), s88m::sin(float(i) * 0.39269908f), k ? 0.5f : -0.5f };
    e.round = b3CreateHull(ring, 32, 32);
    none.resize(size());
    keep(none.data());
    plain.reserve(1u << 19);
}
Bodies::~Bodies() {
    std::lock_guard<std::mutex> one(making);
    Turned turn(engine->arena);
    b3DestroyWorld(engine->id);
}

// ------------------------------------------------------------------------------------------------ pictures of it
size_t Bodies::size() const { return sizeof(Now) + sizeof(Arena::Head) + engine->selfs + (engine->arena.head.top - engine->arena.head.lofts) * (1 + Arena::GRAIN); }
size_t Bodies::room() const { return engine->arena.head.lost ? Arena::BYTES + 1 : engine->arena.head.most * Arena::GRAIN; }
void Bodies::keep(unsigned char* to) const {
    const auto put = [&](const void* p, size_t n) { std::memcpy(to, p, n); to += n; };
    const Arena& a = engine->arena;
    put(&a.head, sizeof a.head); put(now.get(), sizeof(Now)); put(engine->self, engine->selfs);
    a.each([&](uint32_t from, uint32_t n) { put(a.tags.data() + from, n); put(a.base + from * Arena::GRAIN, n * Arena::GRAIN); });
}
void Bodies::back(const unsigned char* from) {
    const auto get = [&](void* p, size_t n) { std::memcpy(p, from, n); from += n; };
    Arena& a = engine->arena;
    const uint32_t most = a.head.most, lost = a.head.lost;
    get(&a.head, sizeof a.head); get(static_cast<void*>(now.get()), sizeof(Now)); get(engine->self, engine->selfs);
    a.each([&](uint32_t from_, uint32_t n) { get(a.tags.data() + from_, n); get(a.base + from_ * Arena::GRAIN, n * Arena::GRAIN); });
    a.head.most = std::max(a.head.most, most); a.head.lost = std::max(a.head.lost, lost);
}

// ------------------------------------------------------------------------------------------------ what stands there
// the solids of what stands in a slot, where it stands by now. True if anything had to be done
bool Bodies::stands(const World& w, int slot, bool always) {
    Stands& s = now->stands[slot];
    const Put& p = w.put[slot];
    const Kind* k = slot < w.things ? p.kind : nullptr;
    const Stands to = k ? Stands { k, p.x, p.y, p.turn, k->gear.step > 0 ? p.arm() : 0, k->gear.step > 0 ? p.rim() : 0 } : Stands {};
    const bool other = to.kind != s.kind || std::fabs(to.arm - s.arm) > 0.01f || std::fabs(to.rim - s.rim) > 0.01f;
    if (!always && !other && std::fabs(to.x - s.x) + std::fabs(to.y - s.y) + 50 * std::fabs(to.turn - s.turn) < 1e-3f) return false;
    s = to;
    uint64_t& id = now->stand[slot + 1];
    if (id && !other) { b3Body_SetTransform(b3LoadBodyId(id), { p.x, p.y, 0 }, b(about({ 0, 0, 1 }, p.turn))); return true; }
    if (id) { b3DestroyBody(b3LoadBodyId(id)); id = 0; }
    if (!k) return true;
    b3BodyDef d = b3DefaultBodyDef();
    d.position = { p.x, p.y, 0 }; d.rotation = b(about({ 0, 0, 1 }, p.turn)); d.userData = whose(MOST_BODIES + 2 + slot);
    const b3BodyId body = b3CreateBody(engine->id, &d);
    int part = 0;
    p.each([&](const Solid& q_, float out) { if (part >= 64 || !(k->moves >> part & 1)) engine->shape(body, q_, k->madeOf(part), part, out, coarse(slot), FREE, -1, 0); ++part; });
    id = b3StoreBodyId(body);
    return true;
}
void Bodies::bare(const World& w) {
    Turned turn(engine->arena);
    bool same = has;
    for (int i = 0; i < 24 && same; ++i) {
        const Put& p = w.put[i]; const Kind* k = i < w.things ? p.kind : nullptr; const Stands& s = plainly[i];
        same = s.kind == k && (!k || (s.x == p.x && s.y == p.y && s.turn == p.turn && (k->gear.step <= 0 || (s.arm == p.arm() && s.rim == p.rim()))));
    }
    if (same) { back(plain.data()); return; }
    back(none.data());
    b3BodyDef d = b3DefaultBodyDef(); // the table: it has no end, as far as anything ever rolls
    d.position = { 0, 0, -20 }; d.userData = whose(MOST_BODIES + 1);
    const b3BodyId top = b3CreateBody(engine->id, &d);
    engine->shape(top, Solid { Solid::BOX, 0, 0, 0, 4000, 4000, 20 }, Of::OAK, 0, 0, FLOOR, FREE, -1, 0);
    now->stand[0] = b3StoreBodyId(top);
    for (int i = 0; i < 24; ++i) stands(w, i, true);
    std::copy_n(now->stands, 24, plainly);
    has = size() <= plain.capacity();
    if (has) { plain.resize(size()); keep(plain.data()); }
}

// ------------------------------------------------------------------------------------------------ bodies
static Solid larger(Solid s, float big) { s.centre = s.centre * big; s.half = s.half * big; s.radius *= big; return s; }
int Bodies::add(const World& w, Moving m, uint64_t id, float late) {
    int n = 0;
    while (n < MOST_BODIES && now->body[n].on) ++n;
    const b3BodyId body = b3LoadBodyId(id);
    b3Body_SetUserData(body, whose(n + 1));
    m.on = m.awake = true; m.slot = w.self;
    if (m.held == Held::FREE) { // (the engine is a step or two ahead of what is heard: it is put where it will be by then)
        const double begins = double(w.now) * STEP / sr + double(late) / sr;
        if (!now->moving && now->waits == 0) while (now->next > begins + DT) now->next -= DT;
        const float t = float(std::max(0., now->next - begins));
        m.is.at = m.is.at + m.v * t - Vec { 0, 0, 0.5f * G * t * t };
        m.v.z -= G * t;
        b3Body_SetTransform(body, b(m.is.at), b(m.is.turn));
        b3Body_SetLinearVelocity(body, b(m.v + Vec { 0, 0, 0.0005f * G })); // (its steps of a thousandth fall half a step too far)
        b3Body_SetAngularVelocity(body, b(m.spin));
    }
    now->body[n] = m; now->id[n] = id; now->lead[n] = { m.is, m.is, false, 0 };
    ++now->many; now->high = std::max(now->high, n + 1); if (m.held != Held::STILL) now->moving = true; if (m.held == Held::FREE) ++now->free;
    return n;
}
int Bodies::put(const World& w, const Form& f, Pose at, Held how, Vec v_, Vec spin, float late, float big) {
    if (now->many >= MOST_BODIES || engine->arena.head.top > Arena::GRAINS / 2) return -1;
    Turned turn(engine->arena);
    if (!now->many) for (int i = 0; i < 24; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false); // (nobody has looked since)
    b3BodyDef d = b3DefaultBodyDef();
    d.type = how == Held::STILL ? b3_staticBody : how == Held::LED ? b3_kinematicBody : b3_dynamicBody;
    d.position = b(at.at); d.rotation = b(at.turn); d.sleepThreshold = 1;
    const b3BodyId body = b3CreateBody(engine->id, &d);
    const uint64_t own = w.self >= 0 ? coarse(w.self) : 0, near = w.self >= 0 ? fine(w.self) : 0; // (nobody's: it meets everyone)
    const uint64_t is = how == Held::FREE ? FREE : near, meets = how == Held::FREE ? FREE | FLOOR | (COARSE & ~own) | near : FREE;
    for (int i = 0; i < f.parts; ++i) engine->shape(body, larger(f.part[i].solid, big), f.part[i].of, i, 0, is, meets, -1, 0);
    if (how == Held::FREE) b3Body_ApplyMassFromShapes(body);
    Moving m;
    m.held = how; m.is = at; m.v = v_; m.spin = spin; m.like = &f; m.big = big; m.grams = b3Body_GetMass(body);
    m.alone = f.parts == 1 && f.part[0].solid.shape == Solid::SPHERE;
    if (m.alone) m.r = f.part[0].solid.radius * big;
    if (const Kind* k = w.self >= 0 ? w.put[w.self].kind : nullptr; k && k->form && &f >= k->form && &f < k->form + k->forms) m.form = int(&f - k->form);
    return add(w, m, b3StoreBodyId(body), late);
}
int Bodies::ball(const World& w, float r, float grams, Of of_, Vec at, Vec v_, Vec spin, float late) {
    if (now->many >= MOST_BODIES || engine->arena.head.top > Arena::GRAINS / 2) return -1;
    Turned turn(engine->arena);
    if (!now->many) for (int i = 0; i < 24; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false); // (nobody has looked since)
    b3BodyDef d = b3DefaultBodyDef();
    d.type = b3_dynamicBody; d.position = b(at); d.sleepThreshold = 1;
    const b3BodyId body = b3CreateBody(engine->id, &d);
    engine->shape(body, Solid { Solid::SPHERE, 0, 0, -r, r }, of_, 0, 0, FREE, FREE | FLOOR | (w.self >= 0 ? COARSE & ~coarse(w.self) : COARSE) | (w.self >= 0 ? fine(w.self) : 0), -1, grams / (4.18879f * r * r * r));
    b3Body_ApplyMassFromShapes(body);
    Moving m;
    m.is.at = at; m.v = v_; m.spin = spin; m.grams = grams; m.r = r; m.alone = true;
    return add(w, m, b3StoreBodyId(body), late);
}
void Bodies::take(int n) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    b3DestroyBody(b3LoadBodyId(now->id[n]));
    if (now->body[n].held == Held::FREE) --now->free;
    now->body[n] = {}; now->id[n] = now->joint[n] = 0; now->lead[n] = {}; --now->many;
    while (now->high && !now->body[now->high - 1].on) --now->high;
    int left = 0;
    for (int i = 0; i < now->waits; ++i) if (now->wait[i].s.body != n && now->wait[i].s.other != n) now->wait[left++] = now->wait[i];
    now->waits = left;
}
void Bodies::gather(int slot) { for (int i = 0; i < MOST_BODIES; ++i) if (now->body[i].on && now->body[i].slot == slot) take(i); }
void Bodies::sends(int n, Vec v_, Vec spin) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    now->body[n].v = v_; now->body[n].spin = spin; now->body[n].awake = now->moving = true;
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3Body_SetAwake(body, true); b3Body_SetLinearVelocity(body, b(v_)); b3Body_SetAngularVelocity(body, b(spin));
}
void Bodies::sends(const Strike& s, Vec v_) {
    if (!there(s.body)) return;
    Moving& m = now->body[s.body];
    const float t = s.ago;
    m.is.at = s.from + v_ * t - Vec { 0, 0, 0.5f * G * t * t };
    v_.z -= G * t;
    b3Body_SetTransform(b3LoadBodyId(now->id[s.body]), b(m.is.at), b(m.is.turn));
    sends(s.body, v_ + Vec { 0, 0, 0.0005f * G }, m.spin);
}
void Bodies::push(int n, Vec impulse, Vec at) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3Body_ApplyLinearImpulse(body, b(impulse), b(at), true);
    now->body[n].v = v(b3Body_GetLinearVelocity(body)); now->body[n].spin = v(b3Body_GetAngularVelocity(body)); now->body[n].awake = now->moving = true;
}
void Bodies::thrown(int n, int what, float most) {
    if (!there(n)) return;
    now->body[n].flung = true; now->body[n].form = what;
    if (most <= 0) return;
    b3ShapeId of_[32];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 32);
    for (int i = 0; i < many; ++i) { b3SurfaceMaterial m = b3Shape_GetSurfaceMaterial(of_[i]); m.restitution = most; m.userMaterialId |= BITES; b3Shape_SetSurfaceMaterial(of_[i], m); }
}
int Bodies::under(int n, int deep) const {
    if (!there(n) || deep > 3) return -1;
    Turned turn(engine->arena);
    b3ContactData list[24];
    const int many = b3Body_GetContactData(b3LoadBodyId(now->id[n]), list, 24);
    float most = 0; int on = -1;
    for (int c = 0; c < many; ++c) {
        const int a = whose(b3Body_GetUserData(b3Shape_GetBody(list[c].shapeIdA))), z = whose(b3Body_GetUserData(b3Shape_GetBody(list[c].shapeIdB))), o = a == n + 1 ? z : a;
        for (int k = 0; k < list[c].manifoldCount; ++k) {
            const b3Manifold& f = list[c].manifolds[k];
            float up = 0;
            for (int p = 0; p < f.pointCount; ++p) up += f.points[p].totalNormalImpulse;
            up *= f.normal.z * (a == n + 1 ? -1.f : 1.f);
            if (up > most) { most = up; on = o; }
        }
    }
    if (on > MOST_BODIES) return on - MOST_BODIES - 2;
    if (on < 1) return -1;
    const Moving& m = now->body[on - 1];
    return m.tile ? m.part : m.slot >= 0 && m.held != Held::FREE ? m.slot : under(on - 1, deep + 1);
}
void Bodies::leaves(int n) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    b3ShapeId of_[32];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 32);
    b3Filter f = b3DefaultFilter(); f.categoryBits = FREE; f.maskBits = FREE | FLOOR | COARSE;
    for (int i = 0; i < many; ++i) b3Shape_SetFilter(of_[i], f, true);
}
void Bodies::faces(int n) {
    if (!there(n) || now->body[n].slot < 0) return;
    Turned turn(engine->arena);
    now->body[n].faces = true;
    b3ShapeId of_[32];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 32);
    b3Filter f = b3DefaultFilter(); f.categoryBits = coarse(now->body[n].slot); f.maskBits = FREE;
    for (int i = 0; i < many; ++i) b3Shape_SetFilter(of_[i], f, true);
}
void Bodies::drags(int n, float how, float springs, int kind) {
    if (!there(n)) return;
    now->body[n].drag = how; now->body[n].kind = kind;
    if (springs < 0) return;
    now->body[n].bounce = springs;
    b3ShapeId of_[32];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 32);
    for (int i = 0; i < many; ++i) b3Shape_SetRestitution(of_[i], springs);
}
void Bodies::weighs(int n, float grams, float arm) {
    if (!there(n) || !(grams > 0)) return;
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3MassData m = b3Body_GetMassData(body);
    // (a fifth of what is felt at the end of an arm is the arm's)
    const float own = arm > 0 ? 0.8f * grams : grams, more = arm > 0 ? 0.25f * own * arm * arm : 0.f;
    m.inertia = b3MulSM(own / m.mass, m.inertia); m.mass = own;
    m.inertia.cx.x += more; m.inertia.cy.y += more; m.inertia.cz.z += more;
    b3Body_SetMassData(body, m); now->body[n].grams = grams; now->body[n].arm = arm;
}
void Bodies::balanced(int n, float gravity) { if (there(n)) b3Body_SetGravityScale(b3LoadBodyId(now->id[n]), gravity); }
void Bodies::upright(int n) { if (there(n)) { b3MotionLocks l {}; l.angularX = l.angularY = l.angularZ = true; b3Body_SetMotionLocks(b3LoadBodyId(now->id[n]), l); } }
void Bodies::sleeps(int n) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    b3Body_SetAwake(b3LoadBodyId(now->id[n]), false); now->body[n].awake = false; now->body[n].v = now->body[n].spin = {};
    now->moving = false;
    for (const Moving& m : now->body) if (m.on && m.held == Held::FREE && m.awake) now->moving = true;
}
bool Bodies::again(int n, int slot, double time, float secs) {
    Head& h = now->body[n].head;
    const bool same = h.on_ == slot && time >= h.last && time - h.last < double(std::max(0.003f, secs));
    if (!same) { h.on_ = slot; h.last = time; }
    return same;
}
void Bodies::hits(int n, const Head& h) {
    if (!there(n)) return;
    const bool was = now->body[n].head.on;
    now->body[n].head = h; now->body[n].head.on = true;
    if (was) return;
    Turned turn(engine->arena);
    b3ShapeId of_[32];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 32);
    for (int i = 0; i < many; ++i) { b3Filter f = b3Shape_GetFilter(of_[i]); f.groupIndex = -(now->body[n].slot + 1); b3Shape_SetFilter(of_[i], f, true); }
}
void Bodies::loose(int n) {
    if (!there(n) || !now->joint[n]) return;
    Turned turn(engine->arena);
    b3DestroyJoint(b3LoadJointId(now->joint[n]), true); now->joint[n] = 0;
}
void Bodies::hinge(int n, Vec at, Vec axis) {
    if (!there(n)) return;
    loose(n);
    Turned turn(engine->arena);
    const b3BodyId body = b3LoadBodyId(now->id[n]), top = b3LoadBodyId(now->stand[0]);
    // (it turns about the z of its two frames)
    const Vec c { -axis.y, axis.x, 0 }; const float half = std::sqrt(std::max(0.f, (1 + axis.z) * 0.5f));
    const b3Quat up = half > 1e-3f ? b3NormalizeQuat({ { c.x / (2 * half), c.y / (2 * half), 0 }, half }) : b3Quat { { 1, 0, 0 }, 0 };
    b3RevoluteJointDef d = b3DefaultRevoluteJointDef();
    d.base.bodyIdA = top; d.base.bodyIdB = body; d.base.collideConnected = true;
    d.base.localFrameA = { b3Body_GetLocalPoint(top, b(at)), up };
    d.base.localFrameB = { b3Body_GetLocalPoint(body, b(at)), b3InvMulQuat(b3Body_GetRotation(body), up) };
    now->joint[n] = b3StoreJointId(b3CreateRevoluteJoint(engine->id, &d));
}
void Bodies::springs(int n, float hertz, float damping, float to, float least) {
    if (!there(n) || !now->joint[n]) return;
    Turned turn(engine->arena);
    const b3JointId j = b3LoadJointId(now->joint[n]);
    b3RevoluteJoint_EnableSpring(j, hertz > 0);
    b3RevoluteJoint_EnableLimit(j, least > -3); if (least > -3) b3RevoluteJoint_SetLimits(j, std::min(least, 0.f), 3);
    // (it reckons with how hard the body is to turn about its own middle. Out on an arm it is harder)
    const b3MassData d = b3Body_GetMassData(b3LoadBodyId(now->id[n]));
    const Vec arm = v(b3Joint_GetLocalFrameB(j).p) - v(d.center);
    const float own = (d.inertia.cx.x + d.inertia.cy.y + d.inertia.cz.z) / 3, k = std::sqrt(1 + d.mass * dot(arm, arm) / std::max(1e-6f, own));
    if (hertz > 0) { b3RevoluteJoint_SetSpringHertz(j, hertz * k); b3RevoluteJoint_SetSpringDampingRatio(j, damping * k); b3RevoluteJoint_SetTargetAngle(j, to); b3Body_SetAwake(b3LoadBodyId(now->id[n]), true); now->body[n].awake = now->moving = true; }
}
void Bodies::rope(int n, Vec from, float length) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    length = std::max(0.5f, length);
    if (now->joint[n]) b3DistanceJoint_SetLengthRange(b3LoadJointId(now->joint[n]), 0.1f, length);
    else {
        const b3BodyId body = b3LoadBodyId(now->id[n]), top = b3LoadBodyId(now->stand[0]);
        b3DistanceJointDef d = b3DefaultDistanceJointDef();
        d.base.bodyIdA = top; d.base.bodyIdB = body; d.base.collideConnected = true;
        d.base.localFrameA = { b3Body_GetLocalPoint(top, b(from)), b3Quat_identity };
        d.base.localFrameB = b3Transform_identity;
        d.length = length; d.enableLimit = true; d.minLength = 0.1f; d.maxLength = length;
        d.enableSpring = true; d.hertz = 0; d.dampingRatio = 0; // (a rope: it pulls, and does not push)
        now->joint[n] = b3StoreJointId(b3CreateDistanceJoint(engine->id, &d));
    }
    b3Body_SetAwake(b3LoadBodyId(now->id[n]), true); now->body[n].awake = now->moving = true;
}
double Bodies::ahead(const World& w) const {
    double next = now->next; const double begins = double(w.now) * STEP / sr;
    if (!now->moving && now->waits == 0) while (next >= begins + DT - 1e-9) next -= DT;
    return next - begins;
}
void Bodies::flies(const World& w, int n, Pose at, Vec v_, Vec spin) {
    if (!there(n)) return;
    now->next = ahead(w) + double(w.now) * STEP / sr;
    now->body[n].is = at;
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3Body_SetTransform(body, b(at.at), b(at.turn));
    sends(n, v_ + Vec { 0, 0, 0.0005f * G * b3Body_GetGravityScale(body) }, spin);
}
bool Bodies::touches(int n, Pose at) const {
    if (!there(n)) return false;
    Turned turn(engine->arena);
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3ShapeId of_[32];
    const int many = b3Body_GetShapes(body, of_, 32);
    const b3Transform x { b(at.at), b(at.turn) };
    bool any = false;
    for (int i = 0; i < many && !any; ++i) {
        const b3Filter f = b3Shape_GetFilter(of_[i]);
        b3QueryFilter q_ = b3DefaultQueryFilter(); q_.categoryBits = f.categoryBits; q_.maskBits = f.maskBits & ~FREE;
        b3Vec3 p[64]; b3ShapeProxy like { p, 0, 0 };
        switch (b3Shape_GetType(of_[i])) {
        case b3_sphereShape: { const b3Sphere s = b3Shape_GetSphere(of_[i]); p[0] = s.center; like.count = 1; like.radius = s.radius; break; }
        case b3_capsuleShape: { const b3Capsule s = b3Shape_GetCapsule(of_[i]); p[0] = s.center1; p[1] = s.center2; like.count = 2; like.radius = s.radius; break; }
        case b3_hullShape: { const b3HullData* h = b3Shape_GetHull(of_[i]); const b3Vec3* c = b3GetHullPoints(h); like.count = std::min(64, int(h->vertexCount)); std::copy_n(c, like.count, p); break; }
        default: continue;
        }
        for (int k = 0; k < like.count; ++k) p[k] = b3TransformPoint(x, p[k]);
        b3World_OverlapShape(engine->id, {}, &like, q_, [](b3ShapeId, void* to) { *static_cast<bool*>(to) = true; return false; }, &any);
    }
    return any;
}
void Bodies::past(int n, int slot) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    b3ShapeId of_[32];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 32);
    const uint64_t to = FREE | FLOOR | TILE | (COARSE & ~coarse(now->body[n].slot) & ~(slot >= 0 ? coarse(slot) : 0));
    for (int i = 0; i < many; ++i) { b3Filter f = b3Shape_GetFilter(of_[i]); if (f.maskBits == to) continue; f.maskBits = to; b3Shape_SetFilter(of_[i], f, true); }
}
int Bodies::tile(const World& w, int head, int slot, Vec at, Vec normal) {
    if (!there(head) || slot < 0 || now->many >= MOST_BODIES) return -1;
    Turned turn(engine->arena);
    const float half = std::sqrt(std::max(0.f, (1 + normal.z) * 0.5f));
    b3BodyDef d = b3DefaultBodyDef();
    d.position = b(at); d.rotation = half > 1e-3f ? b3NormalizeQuat({ { -normal.y / (2 * half), normal.x / (2 * half), 0 }, half }) : b3Quat { { 1, 0, 0 }, 0 };
    const b3BodyId body = b3CreateBody(engine->id, &d);
    const Kind* k = w.put[slot].kind;
    engine->shape(body, Solid { Solid::BOX, 0, 0, -1, 24, 24, 1 }, k ? k->madeOf(0) : Of::BEECH, 0, 0, TILE, FREE, -1, 0);
    past(head, slot);
    Moving m;
    m.held = Held::STILL; m.is.at = at; m.tile = true;
    const int n = add(w, m, b3StoreBodyId(body), 0);
    now->body[n].part = slot;
    return n;
}
void Bodies::wake(Vec at, float far, float hop) {
    for (int i = 0; i < MOST_BODIES; ++i) {
        Moving& m = now->body[i];
        if (!m.on || m.held != Held::FREE) continue;
        const float d = length(m.is.at - at);
        if (d > far) continue;
        const float up = hop * (1 - d / far);
        if (up > 0.5f && std::fabs(m.v.z) < 1) sends(i, m.v + Vec { 0, 0, up }, m.spin);
        else if (!m.awake) sends(i, m.v, m.spin);
    }
}

// ------------------------------------------------------------------------------------------------ time
void Bodies::waits(double time, const Strike& s) {
    if (now->waits >= MOST_WAITS) { if (s.rub) return; now->waits = MOST_WAITS - 1; }
    int i = now->waits++;
    for (; i > 0 && now->wait[i - 1].time > time; --i) now->wait[i] = now->wait[i - 1];
    now->wait[i] = { time, s };
}
void Bodies::step(World& w) {
    const double from = double(w.now) * STEP / sr, to = from + w.span / sr;
    if (now->many) {
        Turned turn(engine->arena);
        bool moved = false;
        for (int i = 0; i < 24; ++i) if (i < w.things || now->stands[i].kind) moved = stands(w, i, false) || moved;
        if (moved) wake({}, 1e9f);
        if (now->free) { for (int i = 0; i < now->high; ++i) if (now->lead[i].on || now->lead[i].goes) now->moving = true; }
        else { // (nothing is there that they could meet: they are put where they are to be)
            for (int i = 0; i < now->high; ++i) if (now->lead[i].on) { now->lead[i].on = false; now->lead[i].goes = 0; now->lead[i].was = now->lead[i].to; now->body[i].is = now->lead[i].to; b3Body_SetTransform(b3LoadBodyId(now->id[i]), b(now->lead[i].to.at), b(now->lead[i].to.turn)); }
            now->moving = false;
        }
        while (now->next - DT < to) { if (now->moving) tick(w); now->next += DT; }
    } else while (now->next - DT < to) now->next += DT;
    int n = 0;
    while (n < now->waits && now->wait[n].time < to) ++n;
    if (!n) return;
    // (told of one, a thing may take a body away, and with it what else that had met)
    while (now->waits && now->wait[0].time < to) {
        Strike s = now->wait[0].s;
        s.when = std::clamp(float((now->wait[0].time - from) * sr), 0.f, float(STEP) - 0.01f);
        s.ago = float(now->next - now->wait[0].time);
        for (int i = 1; i < now->waits; ++i) now->wait[i - 1] = now->wait[i];
        --now->waits;
        tell(w, s);
    }
}

// a step of the engine's: from `next` on, two milliseconds
void Bodies::tick(World& w) {
    ++ticks;
    static_assert(std::is_trivially_copyable_v<Moving>);
    alignas(Moving) unsigned char room_[sizeof(Moving) * MOST_BODIES]; // (as they were. Only so many are written as there are)
    Moving* was = reinterpret_cast<Moving*>(room_);
    const float dt = float(DT), ahead = float(now->next + DT - double(w.now) * STEP / sr), since = float(double(w.now - now->led) * STEP / sr);
    now->led = w.now;
    for (int i = 0; i < now->high; ++i) {
        Moving& m = now->body[i];
        was[i] = m;
        if (!m.on) continue;
        const b3BodyId body = b3LoadBodyId(now->id[i]);
        if (m.held == Held::LED) { // where it will be then, if it goes on as it does
            Lead& q_ = now->lead[i];
            if (!q_.on && !q_.goes) continue;
            Pose p = q_.to;
            if (q_.on && since > 0 && since < 4 * dt) {
                const float k = std::clamp(ahead / since, 0.f, 3.f);
                p.at = q_.to.at + (q_.to.at - q_.was.at) * k;
                const b3Quat by = b3InvMulQuat(b(q_.was.turn), b(q_.to.turn));
                const float s = b3Length(by.v);
                if (s > 1e-6f) p.turn = q(b3NormalizeQuat(b3MulQuat(b(q_.to.turn), b(about(v(b3MulSV((by.s < 0 ? -1 : 1) / s, by.v)), 2 * s * k)))));
            }
            q_.was = q_.to; q_.goes = q_.on ? 2 : q_.goes - 1; q_.on = false; // (told nothing new, it is brought to where it is, and stands)
            b3Body_SetTargetTransform(body, { b(p.at), b(p.turn) }, dt, true);
        } else if (m.held == Held::FREE && m.drag > 0) {
            const Vec air = w.wind(m.is.at), rel = air - m.v;
            if (!m.awake && length(air) < 60) continue;
            m.v = m.v + rel * std::min(0.5f, m.drag * length(rel) * 0.0012f * dt); // (a table tennis ball falls no faster than 9 m a second)
            b3Body_SetAwake(body, true); b3Body_SetLinearVelocity(body, b(m.v));
            was[i].v = m.v;
        }
    }
    b3World_Step(engine->id, dt, 2);
    now->moving = false;
    for (int i = 0; i < now->high; ++i) {
        Moving& m = now->body[i];
        if (!m.on || m.held == Held::STILL) continue;
        const b3BodyId body = b3LoadBodyId(now->id[i]);
        m.awake = b3Body_IsAwake(body);
        if (!m.awake && !was[i].awake) continue;
        m.is = { v(b3Body_GetPosition(body)), q(b3Body_GetRotation(body)) };
        m.v = v(b3Body_GetLinearVelocity(body)); m.spin = v(b3Body_GetAngularVelocity(body));
        if (m.held == Held::FREE) {
            now->moving = now->moving || m.awake;
            const Vec went = m.is.at - was[i].is.at;
            m.rolled += length(went);
            // (stopped short at a surface, so that it does not go through: what is left of that step it has lost)
            const float fast = dot(m.v, m.v), part = fast > 400 ? dot(went, m.v) / (fast * dt) : 1.f;
            m.lost = part < 0.98f ? std::min(4 * dt, was[i].lost + dt * std::clamp(1 - part, 0.f, 1.f)) : 0.f;
        }
    }
    meets(w, was);
    for (int i = 0; i < now->high; ++i) if (const Vec p = now->body[i].is.at; now->body[i].on && now->body[i].held == Held::FREE && (std::fabs(p.x) > 1900 || std::fabs(p.y) > 1900 || p.z < -30)) take(i);
}

// what met in the step that has just been taken, and when
void Bodies::meets(const World&, const Moving* was) {
    const float dt = float(DT);
    b3ContactData list[24];
    struct Other { int body, slot; };
    const auto other = [](int n) { return n <= MOST_BODIES ? Other { n - 1, -1 } : Other { -1, n - MOST_BODIES - 2 }; };
    for (int i = 0; i < now->high; ++i) {
        Moving& m = now->body[i];
        if (!m.on || m.held != Held::FREE || !(m.awake || was[i].awake)) continue;
        const int many = b3Body_GetContactData(b3LoadBodyId(now->id[i]), list, 24);
        const Vec middle = v(b3Body_GetWorldCenterOfMass(b3LoadBodyId(now->id[i])));
        const Vec went = m.is.at - was[i].is.at;
        float struck = 0; Strike hit; double when = 0; int hits = 0; float apart_ = 0;
        for (int c = 0; c < many; ++c) {
            const int a = whose(b3Body_GetUserData(b3Shape_GetBody(list[c].shapeIdA))), z = whose(b3Body_GetUserData(b3Shape_GetBody(list[c].shapeIdB)));
            const bool first = a == i + 1;
            const Other o = other(first ? z : a);
            const Moving* with = o.body >= 0 ? &now->body[o.body] : nullptr;
            if (with && with->held == Held::FREE && o.body < i) continue; // (told of already)
            const Said mine = said(b3Shape_GetUserData(first ? list[c].shapeIdA : list[c].shapeIdB)), its = said(b3Shape_GetUserData(first ? list[c].shapeIdB : list[c].shapeIdA));
            for (int k = 0; k < list[c].manifoldCount; ++k) {
                const b3Manifold& f = list[c].manifolds[k];
                float push_ = 0, speed = 0, gap = 1e9f; Vec at;
                for (int p = 0; p < f.pointCount; ++p) {
                    const b3ManifoldPoint& t = f.points[p];
                    push_ += t.totalNormalImpulse; speed -= t.totalNormalImpulse * t.normalVelocity; gap = std::min(gap, t.separation);
                    at = at + v(first ? t.anchorA : t.anchorB) * t.totalNormalImpulse;
                }
                if (!(push_ > 0)) continue;
                speed /= push_; at = at * (1 / push_) + middle - (m.is.at - was[i].is.at);
                Strike s;
                s.body = i; s.other = o.body; s.slot = with ? with->tile ? with->part : with->slot : o.slot; s.part = mine.part; s.on = its.part; s.of = mine.of; s.stuff = its.of;
                s.at = at; s.normal = v(f.normal) * (first ? -1.f : 1.f); s.push = push_; s.speed = speed;
                for (int p = 0; p < f.pointCount; ++p) for (int o_ = 0; o_ < p; ++o_) s.wide = std::max(s.wide, length(v(first ? f.points[p].anchorA : f.points[p].anchorB) - v(first ? f.points[o_].anchorA : f.points[o_].anchorB)));
                const float ball = std::max(m.r, with && with->r > 0 ? with->r : 0.f);
                s.r = ball > 0 ? m.r > 0 && with && with->r > 0 ? m.r * with->r / (m.r + with->r) : ball : 0.3f; // (an edge is as round as a pencil)
                if (speed > 4) {
                    const Moving& w_ = was[i];
                    const double time = now->next + double(std::clamp(gap / speed, -dt, dt) - w_.lost);
                    s.grams = push_ / (speed * (1 + bounces(m.bounce >= 0 ? m.bounce : made(s.of).springs, made(s.of), with && with->bounce >= 0 ? with->bounce : made(s.stuff).springs, made(s.stuff))));
                    if (m.head.on) { // (it may take the engine two steps to turn it back. All that is behind it was behind the blow)
                        const float back_ = s.push / s.grams;
                        s.grams = with && with->held == Held::FREE ? m.grams * with->grams / (m.grams + with->grams) : m.grams;
                        s.push = s.grams * back_;
                    }
                    if (m.flung) { // (struck off its middle it turns away, and less of its weight is behind the blow. The engine may share that out over two steps, or two solids)
                        const b3BodyId id = b3LoadBodyId(now->id[i]);
                        const b3Vec3 off = b(cross(at - middle, s.normal));
                        const float back_ = s.push / s.grams;
                        s.grams = 1 / (1 / m.grams + b3Dot(off, b3MulMV(b3Body_GetWorldInverseRotationalInertia(id), off)) + (with && with->held == Held::FREE ? 1 / with->grams : 0));
                        s.push = s.grams * back_;
                    }
                    s.secs = lasts(s.grams, s.r, speed, made(s.of), made(s.stuff));
                    s.from = w_.is.at + w_.v * float(time - now->next); s.v = w_.v;
                    ++hits;
                    if (push_ > struck) { struck = push_; hit = s; when = time; apart_ = gap; }
                    waits(time, s);
                    continue;
                }
                // it lies there, slides or rolls: over every bump it goes up a little, and comes down
                const Vec u = m.v - (with ? with->v : Vec {}), flat = u - s.normal * dot(u, s.normal);
                const Vec arm = at - middle, slip = flat + cross(m.spin, arm) - s.normal * dot(cross(m.spin, arm), s.normal);
                const float goes = std::max(length(flat), length(slip));
                if (goes < 2) continue;
                const Stuff x = made(mine.of), y = made(its.of);
                const float apart = std::max(x.grain, y.grain) * 0.1f, high = std::sqrt(x.rough * x.rough + y.rough * y.rough) * 1e-4f;
                const float was_ = m.rolled / apart;
                const int from = int((m.rolled - goes * dt) / apart), to = int(was_);
                for (int b_ = std::max(from + 1, to - 3); b_ <= to; ++b_) {
                    const uint32_t n = uint32_t(b_) * 7919u + uint32_t(i) * 104729u;
                    const float tall = World::some(n);
                    s.rub = true; s.speed = goes * std::min(0.3f, 1.5f * high / apart) * tall * tall;
                    s.grams = m.grams * 0.5f; s.push = s.grams * s.speed; s.secs = lasts(s.grams, s.r, s.speed, x, y); s.from = m.is.at; s.v = m.v;
                    waits(now->next + DT * double(std::clamp(1 - (was_ - float(b_)) * apart / (goes * dt), 0.f, 0.999f)), s);
                }
            }
        }
        if (hits) m.lost = 0;
        // a ball that has bounced once: the engine gives it its speed back at the end of the step. It had it from the moment of the blow
        if (!m.alone || hits != 1 || !struck || (hit.other >= 0 && now->body[hit.other].held == Held::FREE)) continue;
        const Vec n = hit.normal;
        const float g = G * n.z, since = float(now->next + DT - when), before = float(now->next - when);
        const Vec its_ = hit.other >= 0 ? now->body[hit.other].v + cross(now->body[hit.other].spin, hit.at - now->body[hit.other].is.at) : Vec {};
        const Stuff x = made(hit.of), y = made(hit.stuff);
        const float came = hit.speed + (0.0005f - before) * g, back_ = came * bounces(m.bounce >= 0 ? m.bounce : x.springs, x, y.springs, y);
        if (came < 8 || back_ * since < 0.5f * g * since * since) continue;
        const float is = apart_ + dot(went, n) - dot(its_, n) * dt, should = back_ * since - 0.5f * g * since * since;
        m.is.at = m.is.at + n * (should - is);
        m.v = m.v + n * (back_ - g * since - dot(m.v - its_, n));
        b3Body_SetTransform(b3LoadBodyId(now->id[i]), b(m.is.at), b(m.is.turn));
        b3Body_SetLinearVelocity(b3LoadBodyId(now->id[i]), b(m.v + Vec { 0, 0, 0.0005f * G }));
    }
}

// who is told of it: whose the body is, and whose the other
void Bodies::tell(World& w, const Strike& s) {
    const int was = w.self;
    const Moving m = now->body[s.body];
    bool mine = false, its = false;
    if (m.slot >= 0 && m.slot < w.things && w.thing[m.slot]) { w.self = m.slot; mine = w.thing[m.slot]->met(w, s); }
    if (there(s.body)) its = w.strikes(s, now->body[s.body]);
    w.self = was;
    if (!w.unheard(int(s.when))) w.sounds(s, m, mine, its);
}

bool World::strikes(const Strike& s, const Moving& m) {
    if (s.rub) return false;
    if (m.head.on && s.slot >= 0 && s.slot < things && (s.other < 0 || bodies->of(s.other).tile || bodies->of(s.other).faces)) { // what a machine hits with: a blow, in the instrument's own words
        if (bodies->again(s.body, s.slot, (double(now) * STEP + double(s.when)) / sr, s.secs)) return true;
        Blow b;
        const float fast = length(s.v);
        b.way = fast > 1 ? s.v * (1 / fast) : s.normal * -1; b.grams = s.grams; b.speed = std::max(fast, s.speed);
        b.at = s.from + b.way * dot(s.at - s.from, b.way); // (whichever edge of it is there first, it goes on where it goes) b.when = s.when;
        b.sharp = m.head.sharp; b.wide = m.head.wide; b.lies = m.head.lies; b.with = m.head.with; b.n = m.head.n;
        self = m.slot;
        blow(b, s.slot);
        return true;
    }
    if (m.flung && s.speed >= 14 && s.slot >= 0 && s.slot < things && thing[s.slot] && (s.other < 0 || bodies->of(s.other).faces)) { // thrown there: a blow as well, by whichever part of it was in front
        if (bodies->again(s.body, s.slot, (double(now) * STEP + double(s.when)) / sr, 0.03f)) return true;
        const thrown::Hits h = thrown::hits(m.form, s.part);
        const Vec out = tabletop::along(m.is.turn, { 1, 0, 0 });
        Blow b;
        b.at = s.at; b.way = s.normal * -1; b.grams = s.grams; b.speed = s.speed; b.when = s.when;
        if (const float fast = length(s.v); fast > 1 && dot(s.v, s.normal) < 0) b.way = s.v * (1 / fast);
        b.sharp = h.sharp; b.with = h.with; b.lies = s88m::atan2(out.y, out.x);
        b.wide = std::clamp(s.wide, m.form == thrown::BALL ? 2.4f : m.form == thrown::COIN ? 0.6f : 1.6f, 30.f);
        b.n = uint32_t(int(s.at.x * 8)) * 977u + uint32_t(int(s.at.y * 8)) * 7919u + uint32_t(s.part) * 131u;
        self = -1;
        blow(b, s.slot);
        return true;
    }
    if (s.other >= 0 && !bodies->of(s.other).faces) { // somebody's own: the same blow, as that one sees it
        const Moving o = bodies->of(s.other);
        if (o.slot < 0 || o.slot >= things || !thing[o.slot]) return false;
        Strike t = s;
        t.body = s.other; t.other = s.body; t.slot = m.slot; t.part = s.on; t.on = s.part; t.of = s.stuff; t.stuff = s.of;
        t.normal = s.normal * -1; t.from = o.is.at; t.v = o.v; t.ago = 0;
        self = o.slot;
        return thing[self]->met(*this, t);
    }
    if (s.slot < 0) { if (const float how = std::min(1.f, s.push / 60000); how > 0.002f) knockAt(s.at.x, s.at.y, how, -1); return false; }
    if (s.slot >= things || !thing[s.slot]) return false;
    self = s.slot;
    for (Loose& q : loose) if (q.on && q.body == s.body) { // a ball: whoever has a place for it says what becomes of it
        q.at = s.from; q.v = s.v; // (a moment before)
        const bool dealt = thing[self]->meets(*this, q);
        if (!q.on) { bodies->take(s.body); return true; }
        const Vec more = q.v - s.v;
        if (dealt && dot(more, more) > 1e-3f) { bodies->sends(s, q.v); return true; }
        if (dealt) return true;
    }
    if (const float how = std::min(1.f, s.push / 20000); how > 0.002f) thing[self]->knocked(*this, how);
    return false;
}
void World::sounds(const Strike& s, const Moving& m, bool mine, bool its) const {
    if (!rings || s.push < 1) return;
    const bool lies = s.speed < 40;
    const auto size = [](const Solid& q_) -> Vec {
        if (q_.shape == Solid::BOX) return q_.half * 2;
        const float r = q_.radius * 1.7320508f; // (a round bar bends like a square one of that side)
        return q_.shape == Solid::CYLINDER ? Vec { r, r, 2 * q_.half.z } : Vec { 2 * q_.half.x + r, r, r };
    };
    if (!mine) {
        if (m.like && !m.alone) rings->strike(s, s.body, size(m.like->part[s.part].solid) * m.big, m.grams, s.of, lies || m.head.on); // (what sits on an arm is held)
        rings->pushes(s, m.grams, m.grams / made(s.of).dense);
    }
    if (its) return;
    if (s.other >= 0) { // (as heavy as it is, and as large as the part that was hit)
        const Moving& o = bodies->of(s.other);
        if (o.on && o.like && !o.alone) rings->strike(s, s.other, size(o.like->part[s.on].solid), o.held == Held::FREE ? o.grams : 0.f, s.stuff, o.held != Held::FREE || lies);
        else if (o.on && o.held == Held::FREE) rings->pushes(s, o.grams, o.grams / made(s.stuff).dense);
    } else if (s.slot < 0) rings->onTable(s);
    else if (const Kind* k = put[s.slot].kind; k && s.on < k->parts) { // a case: its sides, as thick as what it weighs allows
        const Vec b_ = size(k->solids[s.on]);
        const float all = k->grams / float(std::max(1, k->parts)), l = std::max({ b_.x, b_.y, b_.z }), t = std::min({ b_.x, b_.y, b_.z }), w_ = b_.x + b_.y + b_.z - l - t;
        rings->strike(s, 1000 + s.slot * 64 + s.on, { l, w_, std::clamp(all / (made(s.stuff).dense * l * w_ * 2), 0.2f, t) }, all, s.stuff, true);
    }
}

} // namespace tabletop
} // namespace s88
