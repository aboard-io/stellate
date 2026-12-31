// What is behind table/Bodies.h: Box3D (third_party/box3d), the memory it lives in, and what is made of its contacts (docs/PHYSICS.md).
// Nothing else in the engine includes it.
#include "table/Bonds.h"
#include "table/Crush.h"
#include "table/Forms.h"
#include "table/Rings.h"
#include "table/Shapes.h"
#include "table/Thrown.h"
#include "table/World.h"
#include <cstring>
#include <mutex>
#include <tuple>

extern "C" { void* s88_b3World(b3WorldId id, size_t* bytes); void* s88_b3Scratch(const void* world); int s88_b3Shapes(const void* world); }

namespace s88 {
namespace tabletop {
namespace {

// ------------------------------------------------------------------------------------------------ its memory
// One stretch, taken once. What is given back is given out again to whoever wants as much. Nothing in it says where it lies but the
// engine's own pointers, and it never moves: a copy put back is the world as it was.
constexpr size_t PLAIN = 3u << 18, ALBUM = 3u << 20;
// What new bodies may use ends SPARE before the end of it; what is there goes on moving in what is left. Past GRAINS there is a last stretch, so that
// the engine is never without: who had to go into that is full(), and is put there anew before the next step
struct Arena {
    static constexpr size_t GRAIN = 64, BYTES = 4u << 20, LAST = 1u << 19, GRAINS = BYTES / GRAIN, END = (BYTES + LAST) / GRAIN, SIZES = 64;
    struct Head { uint32_t top = 0, most = 0, lost = 0, free[SIZES] = {}, loft = 0, lofts = 0; uint8_t tag = 0; } head; // (free: a grain's number and one. loft: in a picture, where the scratch was that it leaves out)
    std::vector<uint8_t> tags = std::vector<uint8_t>(END);
    std::unique_ptr<unsigned char[]> raw { new unsigned char[BYTES + LAST + GRAIN] };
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
        if (head.top + n > GRAINS && !head.free[what]) for (uint32_t k = what + 1; k < SIZES; ++k) if (head.free[k]) { what = k; break; } // (one that is too large will do)
        if (head.free[what]) { at = head.free[what] - 1; std::memcpy(&head.free[what], base + at * GRAIN, 4); }
        else if (head.top + n <= END) { at = head.top; head.top += n; head.most = std::max(head.most, head.top); }
        else { ++head.lost; return nullptr; }
        tags[at] = uint8_t(what);
        return base + at * GRAIN;
    }
    // where that lies, and how large it is, in grains
    std::pair<uint32_t, uint32_t> grains(const void* p) const {
        const uint32_t at = uint32_t((static_cast<const unsigned char*>(p) - base) / GRAIN), what = tags[at];
        if (what < 8) return { at, what + 1 };
        return { at, ((what - 8) % 4 + 5) << ((what - 8) / 4 + 1) };
    }
    void put(void* p) {
        const uint32_t at = uint32_t((static_cast<unsigned char*>(p) - base) / GRAIN), what = tags[at];
        std::memcpy(p, &head.free[what], 4);
        head.free[what] = at + 1;
    }
};
thread_local Arena* here = nullptr; // whose turn it is on this thread: the engine has one allocator for all its worlds
struct Turned { Arena* was; explicit Turned(Arena& a) : was(here) { here = &a; } ~Turned() { here = was; } };
// A late-destroyed world (e.g. WasmApi's native studio) keeps the lock alive through destruction.
std::shared_ptr<std::mutex> making() { static auto lock = std::make_shared<std::mutex>(); return lock; }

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
constexpr uint32_t SPARE = (3u << 18) / Arena::GRAIN; // Bodies::fits
constexpr uint64_t FREE = 1ull << 60, FLOOR = 1ull << 61, TILE = 1ull << 62, COARSE = (1ull << 24) - 1;
// Three banks of eight. Any two digits identify a slot, so excluding
// two slots (past) still leaves a bit of every other slot in the mask.
static_assert(MOST_THINGS <= 64);
uint64_t coarse(int slot) {
    const int x = slot & 7, y = slot >> 3;
    return (1ull << x) | (1ull << (8 + y)) | (1ull << (16 + (x ^ y)));
}
// Finer shapes meet only their own loose bodies. Box3D checks the
// mask both ways, so match the column one way and the row the other.
uint64_t finer(int slot) { return 1ull << (24 + (slot & 7)); }
uint64_t rowOf(int slot) { return slot < 0 ? 0 : 1ull << (32 + (slot >> 3)); }
int count(uint32_t bits_) { int n = 0; for (; bits_; bits_ &= bits_ - 1) ++n; return n; }
// the first step of the engine's that does not begin before that
double starts(double secs) { return std::ceil(secs / Bodies::DT - 1e-9) * Bodies::DT; }
constexpr float ROLLS = 0.002f; // what a castor holds against the floor: with the other stuff's, some 3 %
constexpr uint64_t WALL = 1ull << 59;
constexpr int JOIN = 128; // a mounted form, then five bits for its board
// Box3D stores cooked hulls as aligned, pointer-free records.
struct PieceHull { const char* data[3]; };
struct Cut {
    const Part* part;
    const PieceHull* hull;
    uint32_t visible;
};
#include "table/PieceHulls.inc"

const Cut* cutOf(const Form& form) {
    for (const auto& cut : cuts) if (cut.part == form.part) return &cut;
    return nullptr;
}

uint32_t looseParts(const Form& form) {
    const auto cut = cutOf(form);
    return cut ? cut->visible : bonds::whole(form);
}

int looseShapes(const Form& form, uint32_t mask) {
    int shapes = count(mask);
    if (auto cut = cutOf(form)) {
        for (int i = 0; i < form.parts; ++i) if (mask >> i & 1) {
            const auto& data = cut->hull[i].data;
            shapes += (data[1] != nullptr) + (data[2] != nullptr);
        }
    }
    return shapes;
}

struct List { b3ShapeId id[128]; int many; explicit List(b3BodyId body) : many(b3Body_GetShapes(body, id, 128)) {} const b3ShapeId* begin() const { return id; } const b3ShapeId* end() const { return id + many; } };

} // namespace

struct Bodies::Engine {
    std::shared_ptr<std::mutex> worldLock = making();
    Arena arena;
    int delivered = 0;
    // All the pieces hit in one step often share the same form.
    // The bonds and masses belong to that form, even after it splits.
    const Form* form = nullptr;
    bonds::Bond bond[bonds::MOST];
    float grams[bonds::MOST_PARTS];
    int many = 0;

    void prepare(const Form& f) {
        if (form == &f) return;
        form = &f;
        many = bonds::all(f, bond);
        if (!many) bond[0] = {};
        for (int i = 0; i < std::min(f.parts, bonds::MOST_PARTS); ++i)
            grams[i] = f.part[i].solid.mass(f.part[i].of);
        nextImpact = 0;
    }

    // Copies of a form hit together can receive the same load in
    // local coordinates. Only reuse a solve with identical inputs.
    struct Impact {
        bonds::Load load;
        uint32_t parts;
        uint64_t before, after;
        uint8_t tired[bonds::MOST], left[bonds::MOST];
        float energy, how, remaining;
        bool gave;
    };
    static constexpr unsigned IMPACTS = 4;
    Impact impact[IMPACTS];
    unsigned nextImpact = 0;

    bool blow(Now::Wound& wound, const bonds::Load& load,
              float& energy, float how) {
        for (unsigned j = 0; j < std::min(nextImpact, IMPACTS); ++j) {
            const Impact& i = impact[j];
            if (i.parts != wound.parts || i.before != wound.bonds ||
                i.energy != energy || i.how != how || i.load.part != load.part ||
                std::memcmp(&i.load.at, &load.at, sizeof(Vec)) ||
                std::memcmp(&i.load.force, &load.force, sizeof(Vec)) ||
                std::memcmp(i.tired, wound.tired, many)) continue;
            energy = i.remaining;
            wound.bonds = i.after;
            std::memcpy(wound.tired, i.left, many);
            return i.gave;
        }
        Impact& i = impact[nextImpact++ % IMPACTS];
        i.parts = wound.parts;
        i.before = wound.bonds;
        i.load = load;
        i.energy = energy;
        i.how = how;
        std::memcpy(i.tired, wound.tired, many);
        i.gave = bonds::blow(*form, bond, many, wound.parts, wound.bonds,
                             wound.tired, grams, load, energy, how);
        i.after = wound.bonds;
        i.remaining = energy;
        std::memcpy(i.left, wound.tired, many);
        return i.gave;
    }
    b3WorldId id {};
    unsigned char* self = nullptr;  // the world's own struct
    size_t selfs = 0;
    b3HullData* round = nullptr;
    std::vector<unsigned char> none, plain, album; // pictures: with nothing in it, and with what stands on the table
    bool has = false;

    // a picture: all of the memory but what is only for the length of a step
    size_t size() const { return sizeof(Now) + sizeof(Arena::Head) + selfs + (arena.head.top - arena.grains(s88_b3Scratch(self)).second) * (1 + Arena::GRAIN); }
    template <class F> static void each(const Arena::Head& h, F&& f) { f(0u, h.loft); f(h.loft + h.lofts, h.top - h.loft - h.lofts); }
    void keep(unsigned char* to, const Now& state) const {
        const auto put = [&](const void* p, size_t n) { std::memcpy(to, p, n); to += n; };
        Arena::Head h = arena.head;
        std::tie(h.loft, h.lofts) = arena.grains(s88_b3Scratch(self)); h.tag = arena.tags[h.loft];
        put(&h, sizeof h); put(&state, sizeof(Now)); put(self, selfs);
        each(h, [&](uint32_t from, uint32_t n) { put(arena.tags.data() + from, n); put(arena.base + from * Arena::GRAIN, n * Arena::GRAIN); });
    }
    void back(const unsigned char* from, Now& state) {
        const auto get = [&](void* p, size_t n) { std::memcpy(p, from, n); from += n; };
        const uint32_t most = arena.head.most, lost = arena.head.lost;
        get(&arena.head, sizeof arena.head); get(static_cast<void*>(&state), sizeof(Now)); get(self, selfs);
        each(arena.head, [&](uint32_t from_, uint32_t n) { get(arena.tags.data() + from_, n); get(arena.base + from_ * Arena::GRAIN, n * Arena::GRAIN); });
        arena.tags[arena.head.loft] = arena.head.tag;
        arena.head.most = std::max(arena.head.most, most); arena.head.lost = std::max(arena.head.lost, lost);
    }

    void shape(b3BodyId to, const Solid& s, Of of, int part, float out, uint64_t is, uint64_t meets, float springs, float dense,
               const b3Transform* mount = nullptr, const PieceHull* loose = nullptr, bool rolls = false) {
        const Stuff m = made(of);
        b3ShapeDef d = b3DefaultShapeDef();
        d.density = dense > 0 ? dense : s.grams > 0 ? s.grams / s.volume() : m.dense;
        d.baseMaterial.friction = m.slides; d.baseMaterial.restitution = springs >= 0 ? springs : m.springs;
        d.baseMaterial.userMaterialId = uint64_t(of);
        d.updateBodyMass = false; d.userData = say(part, of);
        d.filter.categoryBits = is; d.filter.maskBits = meets;
        if (rolls && s.shape == Solid::BOX) {
            // A square envelope is used while the hoop is mounted.
            // Retain its mass in the circular detached hull.
            const Solid hoop(Solid::CYLINDER, s.centre.x, s.centre.y,
                s.centre.z - s.half.z, s.half.x, 2 * s.half.z);
            d.density *= 1.0261722f * s.volume() / hoop.volume();
            d.baseMaterial.rollingResistance = .018f;
            shapeOf(to,d,hoop,out,round,mount);
            return;
        }
        if (rolls && s.pipe()) {
            const b3Vec3 axis = b(s.normal({0, 0, s.bore()}));
            const b3Vec3 center = b(s.centre);
            const b3Capsule tube { b3Sub(center, axis), b3Add(center, axis), s.radius };
            d.density *= s.half.z / (s.bore() + 2 * s.radius / 3);
            d.baseMaterial.rollingResistance = .008f;
            b3CreateCapsuleShape(to, &d, &tube);
            return;
        }
        // Only a detached part changes shape. Keep the mass from the
        // stock used by the bonds, even for a bowed rib enclosing air.
        if (loose && loose->data[0]) {
            const auto hull = [](const char* p) {
                return reinterpret_cast<const b3HullData*>(p);
            };
            float volume = 0;
            for (auto p : loose->data) if (p) volume += hull(p)->volume;
            d.density *= s.volume() / volume;
            for (auto p : loose->data) if (p) b3CreateHullShape(to, &d, hull(p));
            return;
        }
        if (s.shape == Solid::CYLINDER) d.density *= 1.0261722f; // (the engine's has sixteen sides, and weighs as much as the round one)
        if (s.shape != Solid::BOX) d.baseMaterial.rollingResistance = 0.006f + 0.3f * m.loses;
        shapeOf(to, d, s, out, round, mount);
    }
};

Bodies::Bodies() : now(new Now) {}
void Bodies::make() {
    if (exists()) return;
    std::lock_guard<std::mutex> one(*making());
    if (exists()) return;                                       // (two asked at once)
    static const bool once = (b3SetAllocator([](int32_t n, int32_t) -> void* { return here ? here->get(size_t(n)) : nullptr; }, [](void* p) { if (here) here->put(p); }), true);
    (void)once;
    auto next = std::make_unique<Engine>();
    Engine& e = *next;
    Turned turn(e.arena);
    b3WorldDef d = b3DefaultWorldDef(); // (a unit is a centimetre, so its slop of 0.005 is half a tenth of a millimetre)
    d.gravity = { 0, 0, -G }; d.maximumLinearSpeed = 1e4f; d.restitutionThreshold = 8; d.contactSpeed = 100; d.contactHertz = 120; d.workerCount = 1;
    d.frictionCallback = friction; d.restitutionCallback = bounce;
    d.capacity = { 64, 64, 32, 32, 128 };
    e.id = b3CreateWorld(&d);
    if (!e.id.index1) return; // (it has only so many worlds: then nothing goes about on this one)
    e.self = static_cast<unsigned char*>(s88_b3World(e.id, &e.selfs));
    b3World_SetPreSolveCallback(e.id, [](b3ShapeId a, b3ShapeId b, b3Pos, b3Vec3, void* data) {
        const auto& state = *static_cast<Now*>(data);
        const auto x = b3StoreShapeId(a), y = b3StoreShapeId(b);
        for (int i = 0; i < state.overlaps; ++i) {
            const auto p = state.overlap[i];
            if ((p.a == x && p.b == y) || (p.a == y && p.b == x)) return false;
        }
        return true;
    }, now.get());
    e.round = roundHull();
    { // Free the temporary state before allocating the album.
        const auto blank = std::make_unique<Now>();
        e.none.resize(e.size()); e.keep(e.none.data(), *blank);
    }
    e.plain.reserve(PLAIN); e.album.resize(ALBUM);
    owned.store(next.release(), std::memory_order_release);
}
size_t Bodies::needs(bool block) { return block ? Arena::BYTES + Arena::LAST : Arena::BYTES + Arena::LAST + ALBUM + 2 * PLAIN + sizeof(Engine) + Arena::END; }
bool Bodies::adopt() { return !engine && (engine = owned.load(std::memory_order_acquire)); }
Bodies::~Bodies() {
    Engine* e = owned.load();
    if (!e) return;
    const auto lock = e->worldLock;
    std::lock_guard<std::mutex> one(*lock);
    { Turned turn(e->arena); b3DestroyWorld(e->id); }
    delete e;
}
// (what one step may ask for beside what is there: all contacts and their manifolds at once, and every list of the engine's as large again. tests/table/bodies.cpp has the worst there can be)
bool Bodies::full() const { return engine && engine->arena.head.top > Arena::GRAINS; }
bool Bodies::fits(int shapes) const { return engine && s88_b3Shapes(engine->self) + shapes <= MOST_SHAPES && engine->arena.head.top <= Arena::GRAINS - SPARE; }

// ------------------------------------------------------------------------------------------------ pictures of it
size_t Bodies::size() const { return engine ? engine->size() : 0; }
size_t Bodies::room() const { return !engine ? 0 : engine->arena.head.lost ? Arena::BYTES + Arena::LAST + 1 : engine->arena.head.most * Arena::GRAIN; }
unsigned char* Bodies::album() const { return engine ? engine->album.data() : nullptr; }
size_t Bodies::pages() const { return engine ? engine->album.size() : 0; }
void Bodies::keep(unsigned char* to) const { if (engine) engine->keep(to, *now); }
void Bodies::back(const unsigned char* from) { if (engine) engine->back(from, *now); }

// ------------------------------------------------------------------------------------------------ what stands there
static void owns(const Put& p, const Kind* k, float (&to)[6]) {
    if (!k) return;
    const float own[] = { p.w, p.d, p.h, p.horn[0], p.horn[1], p.horn[2] };
    std::copy_n(own, 6, to);
}
// the solids of what stands in a slot, where it stands by now. True if anything had to be done
bool Bodies::stands(const World& w, int slot, bool always) {
    Stands& s = now->stands[slot];
    const Put& p = w.put[slot];
    const Kind* k = slot < w.things ? p.kind : nullptr;
    if (flying(slot)) return false;
    Stands to = k ? Stands { k, p.x, p.y, p.turn, k->gear.step > 0 ? p.arm() : 0, k->gear.step > 0 ? p.rim() : 0 } : Stands {};
    owns(p, k, to.own);
    const bool other = !std::equal(to.own, to.own + 6, s.own) || to.kind != s.kind || std::fabs(to.arm - s.arm) > 0.01f || std::fabs(to.rim - s.rim) > 0.01f;
    if (!always && !other && std::fabs(to.x - s.x) + std::fabs(to.y - s.y) + 50 * std::fabs(to.turn - s.turn) < 1e-3f) return false;
    const Stands was = s;
    s = to;
    uint64_t& id = now->stand[slot + 1];
    if (id && now->hung[slot] >= 0) { // (it has come down, and is carried as it hangs)
        Moving& m = now->body[now->hung[slot]];
        const Turn back_ = about({ 0, 0, 1 }, to.turn - was.turn);
        m.is = { Vec { to.x, to.y, 0 } + along(back_, m.is.at - Vec { was.x, was.y, 0 }), after(back_, m.is.turn) };
        b3Body_SetTransform(b3LoadBodyId(id), b(m.is.at), b(m.is.turn));
        return true;
    }
    if (id && !other) { b3Body_SetTransform(b3LoadBodyId(id), { p.x, p.y, 0 }, b(about({ 0, 0, 1 }, p.turn))); return true; }
    if (id) { b3DestroyBody(b3LoadBodyId(id)); id = 0; }
    if (!k) return true;
    if (!fits(p.solids() + 1)) return true;                    // (there is no room for it: what goes about goes through it)
    b3BodyDef d = b3DefaultBodyDef();
    d.position = { p.x, p.y, 0 }; d.rotation = b(about({ 0, 0, 1 }, p.turn)); d.userData = whose(MOST_BODIES + 2 + slot);
    const b3BodyId body = b3CreateBody(engine->id, &d);
    int part = 0;
    p.each([&](const Solid& q_, float out) { if (part >= 64 || !((k->moves | now->off[slot]) >> part & 1)) engine->shape(body, q_, k->madeOf(part), part, out, coarse(slot), FREE, -1, 0); ++part; });
    if (waiting(slot)) b3Body_Disable(body);
    id = b3StoreBodyId(body);
    return true;
}
void Bodies::bare(const World& w) {
    if (!engine) return;
    Turned turn(engine->arena);
    bool same = engine->has;
    for (int i = 0; i < MOST_THINGS && same; ++i) {
        const Put& p = w.put[i]; const Kind* k = i < w.things ? p.kind : nullptr; const Stands& s = plainly[i];
        float own[6] = {}; owns(p, k, own);
        same = s.kind == k && std::equal(own, own + 6, s.own) && (!k || (s.x == p.x && s.y == p.y && s.turn == p.turn && (k->gear.step <= 0 || (s.arm == p.arm() && s.rim == p.rim()))));
    }
    const double next = w.now > 0 ? starts(double(w.now) * STEP / sr) : 0; // (nobody has to go through the time in which nothing was there)
    if (same) { back(engine->plain.data()); now->next = next; return; }
    back(engine->none.data());
    b3BodyDef d = b3DefaultBodyDef(); // the table: it has no end, as far as anything ever rolls
    d.position = { 0, 0, -20 }; d.userData = whose(MOST_BODIES + 1);
    const b3BodyId top = b3CreateBody(engine->id, &d);
    engine->shape(top, Solid { Solid::BOX, 0, 0, 0, 4000, 4000, 20 }, Of::OAK, 0, 0, FLOOR, FREE | COARSE, -1, 0);
    now->stand[0] = b3StoreBodyId(top);
    for (int i = 0; i < MOST_THINGS; ++i) stands(w, i, true);
    std::copy_n(now->stands, MOST_THINGS, plainly);
    engine->has = size() <= engine->plain.capacity();
    if (engine->has) { engine->plain.resize(size()); keep(engine->plain.data()); }
    now->next = next;
}

// ------------------------------------------------------------------------------------------------ bodies
static Solid larger(Solid s, float big) { s.centre = s.centre * big; s.half = s.half * big; s.radius *= big; return s; }
int Bodies::add(const World& w, Moving m, uint64_t id, float late, bool ejected) {
    int n = 0;
    while (n < MOST_BODIES && now->body[n].on) ++n;
    const b3BodyId body = b3LoadBodyId(id);
    if (w.rings) w.rings->forget(n);
    b3Body_SetUserData(body, whose(n + 1));
    m.on = m.awake = now->used = true; m.slot = w.self;
    // Keys ejected by the action start on the audio clock. A fracture
    // is already at the solver's time and must not advance twice.
    const bool split = m.piece && !ejected;
    if (m.held == Held::FREE && !split) { // (the engine is a step or two ahead of what is heard: it is put where it will be by then)
        const double begins = double(w.now) * STEP / sr + double(late) / sr;
        if (!now->moving && now->waits == 0) while (now->next > begins + DT) now->next -= DT;
        const float t = float(std::max(0., now->next - begins));
        m.is.at = m.is.at + m.v * t - Vec { 0, 0, 0.5f * G * t * t };
        m.v.z -= G * t;
        b3Body_SetTransform(body, b(m.is.at), b(m.is.turn));
        b3Body_SetLinearVelocity(body, b(m.v + Vec { 0, 0, float(AWAY) * G }));
        b3Body_SetAngularVelocity(body, b(m.spin));
    }
    if (split) {
        b3Body_SetLinearVelocity(body, b(m.v));
        b3Body_SetAngularVelocity(body, b(m.spin));
    }
    now->body[n] = m; now->id[n] = id; now->lead[n] = { m.is, m.is, false, 0 };
    ++now->many; now->high = std::max(now->high, n + 1); if (m.held != Held::STILL) now->moving = true; if (m.held == Held::FREE) ++now->free;
    return n;
}
// what those parts of a form weigh
static float weigh(const Form& f, uint32_t parts, float big = 1) { float all = 0; for (int i = 0; i < f.parts; ++i) if (i > 31 || (parts >> i & 1)) all += f.part[i].solid.mass(f.part[i].of); return all * big * big * big; }
int Bodies::put(const World& w, const Form& f, Pose at, Held how, Vec v_, Vec spin, float late, float big) {
    if (now->many >= MOST_BODIES || !fits(f.parts) || !fine(at.at) || !fine(at.turn) || !fine(v_) || !fine(spin)) return -1;
    Turned turn(engine->arena);
    if (!now->many) for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false); // (nobody has looked since)
    b3BodyDef d = b3DefaultBodyDef();
    d.type = how == Held::STILL ? b3_staticBody : how == Held::LED ? b3_kinematicBody : b3_dynamicBody;
    d.position = b(at.at); d.rotation = b(at.turn); d.sleepThreshold = 1;
    const b3BodyId body = b3CreateBody(engine->id, &d);
    const uint64_t own = w.self >= 0 ? coarse(w.self) : 0, near = w.self >= 0 ? finer(w.self) : 0; // (nobody's: it meets everyone)
    const uint64_t is = how == Held::FREE ? FREE | rowOf(w.self) : near, meets = how == Held::FREE ? FREE | FLOOR | (COARSE & ~own) | near : rowOf(w.self);
    Moving m;
    if (const Kind* k = w.self >= 0 ? w.put[w.self].kind : nullptr; k && k->form && &f >= k->form && &f < k->form + k->forms) m.form = int(&f - k->form);
    if (how != Held::FREE && m.form >= 0) if (const Now::Wound* q_ = wound(w.self, m.form, -1, false)) m.parts = q_->parts; // (it was broken when it was last there)
    for (int i = 0; i < f.parts; ++i) if (i > 31 || (m.parts >> i & 1)) engine->shape(body, larger(f.part[i].solid, big), f.part[i].of, i, 0, is, meets, -1, 0);
    if (how == Held::FREE) b3Body_ApplyMassFromShapes(body);
    m.held = how; m.is = at; m.v = v_; m.spin = spin; m.like = &f; m.big = big; m.grams = how == Held::FREE ? b3Body_GetMass(body) : weigh(f, m.parts, big); // (who holds it does not change what it weighs)
    m.alone = f.parts == 1 && f.part[0].solid.shape == Solid::SPHERE;
    if (m.alone) m.r = f.part[0].solid.radius * big;
    return add(w, m, b3StoreBodyId(body), late);
}
int Bodies::ball(const World& w, float r, float grams, Of of_, Vec at, Vec v_, Vec spin, float late) {
    if (now->many >= MOST_BODIES || !fits(1) || !fine(at) || !fine(v_) || !fine(spin) || !(r > 0.01f && r < 100) || !(grams > 0 && grams < 1e9f)) return -1;
    Turned turn(engine->arena);
    if (!now->many) for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false); // (nobody has looked since)
    b3BodyDef d = b3DefaultBodyDef();
    d.type = b3_dynamicBody; d.position = b(at); d.sleepThreshold = 1;
    const b3BodyId body = b3CreateBody(engine->id, &d);
    engine->shape(body, Solid { Solid::SPHERE, 0, 0, -r, r }, of_, 0, 0, FREE | rowOf(w.self), FREE | FLOOR | (w.self >= 0 ? COARSE & ~coarse(w.self) : COARSE) | (w.self >= 0 ? finer(w.self) : 0), -1, grams / (4.18879f * r * r * r));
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
    if (now->body[n].whole) {
        const int slot = now->body[n].slot;
        now->airborne &= ~(Some(1) << slot);
        if (!now->airborne) now->heavy = false;
        now->creep[slot] = 0;
        for (auto& hit : now->recent[slot]) hit = {};
        now->foot[slot] = {};
        now->hung[slot] = -1; now->thrownFrames &= ~(Some(1) << slot);
        now->stand[slot + 1] = 0;
        now->stands[slot] = {};
        now->off[slot] = 0;
    }
    for (Now::Wound& q_ : now->wound) if (q_.body == n) q_ = {};
    now->body[n] = {}; now->id[n] = now->joint[n] = 0; now->lead[n] = {}; --now->many;
    while (now->high && !now->body[now->high - 1].on) --now->high;
    int left = engine->delivered;
    for (int i = left; i < now->waits; ++i) {
        const auto& s = now->wait[i].s;
        if (s.body != n && s.other != n) now->wait[left++] = now->wait[i];
    }
    now->waits = left;
}
void Bodies::gather(int slot) {
    for (int i = 0; i < MOST_BODIES; ++i) if (now->body[i].on && now->body[i].slot == slot) take(i);
    if (slot < 0) return;
    for (Now::Wound& q_ : now->wound) if (q_.slot == slot) q_ = {};
    std::fill_n(now->mounted[slot], 64, 0);
    now->stress[slot] = {};
    now->restore[slot] = {};
    if (!engine || !now->off[slot]) return;
    Turned turn(engine->arena);
    if (now->stand[slot + 1]) b3DestroyBody(b3LoadBodyId(now->stand[slot + 1]));
    now->off[slot] = 0; now->stand[slot + 1] = 0; now->stands[slot] = {};
}
void Bodies::sends(int n, Vec v_, Vec spin) {
    if (!there(n) || !fine(v_) || !fine(spin)) return;
    Turned turn(engine->arena);
    now->body[n].v = v_; now->body[n].spin = spin; now->body[n].awake = now->moving = true;
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3Body_SetAwake(body, true); b3Body_SetLinearVelocity(body, b(v_)); b3Body_SetAngularVelocity(body, b(spin));
}
void Bodies::sends(const Strike& s, Vec v_) {
    if (!there(s.body) || !fine(v_)) return;
    Turned turn(engine->arena);
    Moving& m = now->body[s.body];
    const float t = s.ago;
    m.is.at = s.from + v_ * t - Vec { 0, 0, 0.5f * G * t * t };
    v_.z -= G * t;
    b3Body_SetTransform(b3LoadBodyId(now->id[s.body]), b(m.is.at), b(m.is.turn));
    sends(s.body, v_ + Vec { 0, 0, float(AWAY) * G }, m.spin);
}
void Bodies::push(int n, Vec impulse, Vec at, Vec turns) {
    if (!there(n) || !fine(impulse) || !fine(at) || !fine(turns)) return;
    Turned turn(engine->arena);
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3Body_ApplyLinearImpulse(body, b(impulse), b(at), true);
    if (dot(turns, turns) > 0) b3Body_ApplyAngularImpulse(body, b(turns), true);
    now->body[n].v = v(b3Body_GetLinearVelocity(body)); now->body[n].spin = v(b3Body_GetAngularVelocity(body)); now->body[n].awake = now->moving = true;
}
void Bodies::scheduled(int n, int order, bool clearing) {
    if (there(n)) now->body[n].scheduled = unsigned(order);
    // Leave space for a break. Only retire a spent projectile on the
    // floor or an old resting 9 g coin. Live throws are never candidates.
    while (now->many >= (clearing ? MOST_BODIES - 100 : MOST_BODIES - 56)) {
        int oldest = -1;
        for (int i = 0; i < now->high; ++i) {
            const Moving& q = of(i);
            if (!q.on || !q.scheduled || q.scheduled + (clearing ? 0 : 12) > unsigned(order)) continue;
            // A pile can stay awake as a unit even with a coin long
            // stationary in it. Check the support and both velocities.
            if (q.awake && (dot(q.v, q.v) > 1 || dot(q.spin, q.spin) > .01f || !q.supported)) continue;
            if (q.form != thrown::COIN && (q.is.at.z > (clearing ? 12 : 6) || under(i) >= 0)) continue;
            if (oldest < 0 || q.scheduled < of(oldest).scheduled) oldest = i;
        }
        if (oldest < 0) break;
        take(oldest);
    }
}
void Bodies::thrown(int n, int what, float most) {
    if (!there(n)) return;
    now->body[n].flung = true; now->body[n].form = what;
    if (most <= 0) return;
    Turned turn(engine->arena);
    b3ShapeId of_[64];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 64);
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
    return m.tile ? m.part : m.slot >= 0 && (m.whole || m.held != Held::FREE) ? m.slot : under(on - 1, deep + 1);
}
void Bodies::leaves(int n) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    b3ShapeId of_[64];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 64);
    b3Filter f = b3DefaultFilter(); f.categoryBits = FREE; f.maskBits = FREE | FLOOR | COARSE;
    for (int i = 0; i < many; ++i) b3Shape_SetFilter(of_[i], f, true);
}
void Bodies::faces(int n) {
    if (!there(n) || now->body[n].slot < 0) return;
    Turned turn(engine->arena);
    now->body[n].faces = true;
    if (waiting(now->body[n].slot)) b3Body_Disable(b3LoadBodyId(now->id[n]));
    if (now->body[n].held == Held::FREE) return;              // (it meets everyone as it is)
    b3ShapeId of_[64];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 64);
    b3Filter f = b3DefaultFilter(); f.categoryBits = coarse(now->body[n].slot); f.maskBits = FREE;
    for (int i = 0; i < many; ++i) b3Shape_SetFilter(of_[i], f, true);
}
void Bodies::drags(int n, float how, float springs, int kind) {
    if (!there(n)) return;
    now->body[n].drag = how; now->body[n].kind = kind;
    if (springs < 0) return;
    Turned turn(engine->arena);
    b3ShapeId of_[64];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 64);
    for (int i = 0; i < many; ++i) b3Shape_SetRestitution(of_[i], springs);
}
void Bodies::grips(int n, float friction_) {
    if (!there(n) || !(friction_ >= 0 && friction_ < 100)) return;
    Turned turn(engine->arena);
    for (b3ShapeId s : List(b3LoadBodyId(now->id[n]))) b3Shape_SetFriction(s, friction_);
}
void Bodies::weighs(int n, float grams, float arm) {
    if (!there(n) || !(grams > 0 && grams < 1e9f) || !std::isfinite(arm)) return;
    Turned turn(engine->arena);
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3Body_ApplyMassFromShapes(body);                         // (from the beginning: it may be on another arm by now)
    b3MassData m = b3Body_GetMassData(body);
    if (!(m.mass > 0)) return;                                // (it stands, or is led: nothing pushes it)
    // (a fifth of what is felt at the end of an arm is the arm's)
    const float own = arm > 0 ? 0.8f * grams : grams, more = arm > 0 ? 0.25f * own * arm * arm : 0.f;
    m.inertia = b3MulSM(own / m.mass, m.inertia); m.mass = own;
    m.inertia.cx.x += more; m.inertia.cy.y += more; m.inertia.cz.z += more;
    b3Body_SetMassData(body, m); now->body[n].grams = grams; now->body[n].arm = arm;
}
void Bodies::balanced(int n, float gravity) { if (there(n) && std::isfinite(gravity)) b3Body_SetGravityScale(b3LoadBodyId(now->id[n]), gravity); }
void Bodies::upright(int n) { if (there(n)) { Turned turn(engine->arena); b3MotionLocks l {}; l.angularX = l.angularY = l.angularZ = true; b3Body_SetMotionLocks(b3LoadBodyId(now->id[n]), l); } }
void Bodies::sleeps(int n) {
    if (!there(n)) return;
    Turned turn(engine->arena);
    b3Body_SetAwake(b3LoadBodyId(now->id[n]), false); now->body[n].awake = false; now->body[n].v = now->body[n].spin = {};
    now->moving = false;
    for (const Moving& m : now->body) if (m.on && m.held == Held::FREE && m.awake) now->moving = true;
}
bool Bodies::again(int n, int what, double time, float secs, int remember) {
    if (!there(n)) return false;
    Head& h = now->body[n].head;
    int old = 0;
    for (int i = 0; i < remember; ++i) { // (the last three that it hit: with one end on one of them and one on another it comes down on both, and is told of to each)
        if (h.on_[i] == what && time >= h.last[i] && time - h.last[i] < double(std::max(0.003f, secs))) return true;
        if (h.on_[i] == what) { old = i; break; }
        if (h.last[i] < h.last[old]) old = i;
    }
    h.on_[old] = what; h.last[old] = time;
    return false;
}
void Bodies::hits(int n, const Head& h) {
    if (!there(n)) return;
    const bool was = now->body[n].head.on;
    now->body[n].head = h; now->body[n].head.on = true;
    if (was) return;
    Turned turn(engine->arena);
    b3ShapeId of_[64];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 64);
    for (int i = 0; i < many; ++i) { b3Filter f = b3Shape_GetFilter(of_[i]); f.groupIndex = -(now->body[n].slot + 1); b3Shape_SetFilter(of_[i], f, true); }
}
void Bodies::loose(int n) {
    if (!there(n) || !now->joint[n]) return;
    Turned turn(engine->arena);
    b3DestroyJoint(b3LoadJointId(now->joint[n]), true); now->joint[n] = 0;
}
static void without(b3BodyId, uint64_t, bool, float);
void Bodies::swing(int n, float angle) {
    if (!there(n) || !of(n).joined || !of(n).parts) return;
    Moving& lid = now->body[n];
    const int parent = now->hung[lid.slot];
    if (!of(parent).collapsed) return;
    Turned turn(engine->arena);
    Moving& frame = now->body[parent];
    const auto top = b3LoadBodyId(now->id[parent]), panel = b3LoadBodyId(now->id[n]);
    for (auto shape : List(top)) {
        const int p = said(b3Shape_GetUserData(shape)).part - JOIN - n * 32;
        if (p >= 0 && p < 32) b3DestroyShape(shape, false);
    }
    const Vec centre = v(b3Body_GetWorldCenterOfMass(top));
    lid.joined = false;
    lid.held = Held::FREE;
    ++now->free;
    lid.is = carried(frame.is, now->lead[n].was);
    b3Body_SetTransform(panel, b(lid.is.at), b(lid.is.turn));
    b3Body_SetType(panel, b3_dynamicBody);
    b3Body_Enable(panel);
    b3Filter filter = b3DefaultFilter();
    filter.categoryBits = FREE; filter.maskBits = FREE | COARSE | FLOOR | WALL;
    for (auto shape : List(panel)) b3Shape_SetFilter(shape, filter, true);
    b3Body_ApplyMassFromShapes(panel);
    lid.grams = b3Body_GetMass(panel);
    frame.grams = std::max(1.f, frame.grams - lid.grams);
    without(top, 0, true, frame.grams);
    const Vec arm = v(b3Body_GetWorldCenterOfMass(panel)) - centre;
    sends(n, frame.v + cross(frame.spin, arm), frame.spin);
    frame.v = v(b3Body_GetLinearVelocity(top));
    release(n);
    hinge(n, lid.is.at, along(frame.is.turn, {1,0,0}), parent);
    const auto joint = b3LoadJointId(now->joint[n]);
    b3RevoluteJoint_SetLimits(joint, -angle, 1.f - angle);
    b3RevoluteJoint_EnableLimit(joint, true);
}
void Bodies::hinge(int n, Vec at, Vec axis, int parent) {
    if (!there(n) || !fine(at) || !fine(axis)) return;        // (what was let in may have what it hangs on)
    loose(n);
    Turned turn(engine->arena);
    const b3BodyId body = b3LoadBodyId(now->id[n]), top = b3LoadBodyId(parent < 0 ? now->stand[0] : now->id[parent]);
    // (it turns about the z of its two frames)
    const Vec c { -axis.y, axis.x, 0 }; const float half = std::sqrt(std::max(0.f, (1 + axis.z) * 0.5f));
    const b3Quat up = half > 1e-3f ? b3NormalizeQuat({ { c.x / (2 * half), c.y / (2 * half), 0 }, half }) : b3Quat { { 1, 0, 0 }, 0 };
    b3RevoluteJointDef d = b3DefaultRevoluteJointDef();
    d.base.bodyIdA = top; d.base.bodyIdB = body; d.base.collideConnected = parent < 0;
    d.base.localFrameA = { b3Body_GetLocalPoint(top, b(at)), b3InvMulQuat(b3Body_GetRotation(top), up) };
    d.base.localFrameB = { b3Body_GetLocalPoint(body, b(at)), b3InvMulQuat(b3Body_GetRotation(body), up) };
    now->joint[n] = b3StoreJointId(b3CreateRevoluteJoint(engine->id, &d));
}
void Bodies::springs(int n, float hertz, float damping, float to, float least) {
    if (!there(n) || !now->joint[n] || !std::isfinite(hertz + damping + to + least)) return;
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
    if (!there(n) || !fine(from) || !std::isfinite(length)) return;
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
    if (!there(n) || !fine(at.at) || !fine(at.turn) || !fine(v_) || !fine(spin)) return;
    Turned turn(engine->arena);
    now->next = ahead(w) + double(w.now) * STEP / sr;
    now->body[n].is = at;
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3Body_SetTransform(body, b(at.at), b(at.turn));
    sends(n, v_ + Vec { 0, 0, float(AWAY) * G * b3Body_GetGravityScale(body) }, spin);
}
bool Bodies::touches(int n, Pose at) const {
    if (!there(n)) return false;
    Turned turn(engine->arena);
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    b3ShapeId of_[64];
    const int many = b3Body_GetShapes(body, of_, 64);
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
    b3ShapeId of_[64];
    const int many = b3Body_GetShapes(b3LoadBodyId(now->id[n]), of_, 64);
    const uint64_t to = FREE | FLOOR | TILE | (COARSE & ~coarse(now->body[n].slot) & ~(slot >= 0 ? coarse(slot) : 0));
    for (int i = 0; i < many; ++i) { b3Filter f = b3Shape_GetFilter(of_[i]); if (f.maskBits == to) continue; f.maskBits = to; b3Shape_SetFilter(of_[i], f, true); }
}
int Bodies::tile(const World& w, int head, int slot, Vec at, Vec normal) {
    if (!there(head) || slot < 0 || slot >= w.things || now->many >= MOST_BODIES || !fits(1) || !fine(at) || !fine(normal)) return -1;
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
        if (!m.on || m.whole || m.held != Held::FREE) continue;
        const float d = length(m.is.at - at);
        if (d > far) continue;
        // A loaded board cannot hop off its support from a neighbour's
        // knock. A change to the stand (hop == 0) must still wake it.
        if (hop > 0 && (heavy() || now->packed) && m.supported && (m.piece || m.scheduled)) continue;
        const float up = hop * (1 - d / far) * BOARD / (BOARD + m.grams); // (so what comes down never throws itself up again as high)
        if (up > 0.5f && std::fabs(m.v.z) < 1) sends(i, m.v + Vec { 0, 0, up }, m.spin);
        else if (!m.awake) sends(i, m.v, m.spin);
    }
}

// ------------------------------------------------------------------------------------------------ time
float Bodies::joules(int n) const {
    if (!there(n)) return 0;
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    const float z = b3Body_GetWorldCenterOfMass(body).z;
    return float(1e-7 * (energy(n) + b3Body_GetMass(body) * G * z));
}
double Bodies::energy(int n) const {
    if (!there(n)) return 0;
    const b3BodyId body = b3LoadBodyId(now->id[n]);
    const b3Vec3 u = b3Body_GetLinearVelocity(body), w_ = b3InvRotateVector(b3Body_GetRotation(body), b3Body_GetAngularVelocity(body));
    const b3MassData m = b3Body_GetMassData(body);
    return 0.5 * double(m.mass * b3Dot(u, u) + b3Dot(w_, b3MulMV(m.inertia, w_)));
}
void Bodies::waits(double time, const Strike& s) {
    if (now->waits >= MOST_WAITS) { if (s.rub) return; now->waits = MOST_WAITS - 1; }
    int i = now->waits++;
    const int end = i;
    while (i && now->wait[i - 1].time > time) --i;
    if (i < end) std::memmove(now->wait + i + 1, now->wait + i, (end - i) * sizeof(Waits));
    now->wait[i] = { time, s };
}
void Bodies::step(World& w) {
    if (engine) engine->form = nullptr;
    const double from = double(w.now) * STEP / sr, to = from + w.span / sr;
    if (now->next < from - DT) now->next = starts(from);      // (never the whole of a round at once)
    if (now->used && engine && empty()) {                     // (all is gone again: as if nothing had been there, in its memory too)
        Turned turn(engine->arena);
        const double next = now->next;
        if (engine->has) back(engine->plain.data()); else bare(w);
        now->next = next;
    }
    if (now->many) {
        Turned turn(engine->arena);
        bool moved = false;
        for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) moved = stands(w, i, false) || moved;
        if (moved) wake({}, 1e9f);
        // A small bearing under sustained shear gives way. Once its grip
        // has gone only sliding friction remains. Gravity does the work.
        if (now->airborne) for (int i = 0; i < w.things; ++i) {
            const Foot& f = foot(i);
            const int n = now->hung[i];
            if (n < 0 || of(n).awake) continue;
            if (now->creep[i] >= 1) {
                if (w.put[i].original) continue;
                uint64_t feet = 0;
                for (int k = 0; const Form* q = formOf(i, k); ++k)
                    if (q->stands) feet |= q->solids;
                for (auto shape : List(b3LoadBodyId(now->id[n]))) {
                    const Said part = said(b3Shape_GetUserData(shape));
                    const bool rolls = part.part < 64 && (feet >> part.part & 1);
                    b3Shape_SetFriction(shape, rolls ? ROLLS : made(part.of).slides);
                }
                now->creep[i] = 0;
                continue;
            }
            // Creep is a foot slipping on a small bearing. After collapse
            // the solver already has the broken surfaces in sliding contact.
            if (now->packed || of(n).collapsed || now->stress[i].level >= BROKEN) continue;
            if (f.on < 0) { if (!w.put[i].original) now->creep[i] = 0; continue; }
            const float load = f.load / (of(n).grams * G * float(now->interval));
            now->creep[i] += w.dt * std::min(1.f, load) * std::max(0.f, f.slope - 0.05f);
            if (now->creep[i] >= 1) {
                const auto id = b3LoadBodyId(now->id[n]);
                b3Body_Disable(id);
                grips(n, 0.025f);
                b3Body_Enable(id);
                b3Body_SetAwake(id, true);
                now->body[n].awake = now->moving = true;
            }
        }
        if (now->free) { for (int i = 0; i < now->high; ++i) if (now->lead[i].on || now->lead[i].goes) now->moving = true; }
        else { // (nothing is there that they could meet: they are put where they are to be)
            for (int i = 0; i < now->high; ++i) if (now->lead[i].on) { now->lead[i].on = false; now->lead[i].goes = 0; now->lead[i].was = now->lead[i].to; now->body[i].is = now->lead[i].to; b3Body_SetTransform(b3LoadBodyId(now->id[i]), b(now->lead[i].to.at), b(now->lead[i].to.turn)); }
            now->moving = false;
        }
        while (now->next - DT < to) {
            // In a dense pile refresh manifolds every six milliseconds.
            // The contact solver still integrates at 2 ms or better.
            now->interval = heavy() && now->many > 2*MOST_BODIES/3 ? 3*DT : DT;
            if (now->moving) tick(w);
            now->next += now->interval;
        }
    } else while (now->next - DT < to) now->next += DT;
    // A busy step can deliver the whole queue. Move its tail once.
    // take() may remove later strikes while tell() is running.
    if (!now->waits) return;
    int& first = engine->delivered;
    while (first < now->waits && now->wait[first].time < to) {
        const auto& next = now->wait[first++];
        Strike s = next.s;
        s.when = std::clamp(float((next.time - from) * sr), 0.f, float(STEP) - .01f);
        s.ago = float(now->next - next.time);
        tell(w, s);
    }
    if (first) {
        now->waits -= first;
        std::memmove(now->wait, now->wait + first, now->waits * sizeof(Waits));
        first = 0;
    }
}

// Boards and mounting plates are convex hulls. Test the actual hull, since the bounding
// boxes of two tilted boards can overlap long before the boards meet.
static b3ShapeProxy panelProxy(b3ShapeId shape, b3Vec3* points) {
    const auto x = b3Body_GetTransform(b3Shape_GetBody(shape));
    if (b3Shape_GetType(shape) == b3_capsuleShape) {
        const auto c = b3Shape_GetCapsule(shape);
        points[0] = b3TransformWorldPoint(x,c.center1);
        points[1] = b3TransformWorldPoint(x,c.center2);
        return {points, 2, c.radius};
    }
    const auto* h = b3Shape_GetHull(shape);
    for (int i = 0; i < h->vertexCount; ++i)
        points[i] = b3TransformWorldPoint(x, b3GetHullPoints(h)[i]);
    return { points, h->vertexCount, 0 };
}
void Bodies::release(int n) {
    const auto body = b3LoadBodyId(now->id[n]);
    const List shapes(body);
    // A crushed frame may already have sunk past the mounting point
    // of a newly detached fitting. Resolve its initial overlap on the
    // upper face of the floor, before finding the faces it broke from.
    // A rotated hull's bounding box includes empty space at its corners.
    float low = 0;
    for (auto shape : shapes) {
        if (b3Shape_GetAABB(shape).lowerBound.z >= 0) continue;
        if (b3Shape_GetType(shape) == b3_hullShape) {
            b3Vec3 points[B3_MAX_SHAPE_CAST_POINTS];
            const auto proxy = panelProxy(shape, points);
            for (int i = 0; i < proxy.count; ++i) low = std::min(low, points[i].z);
        } else low = std::min(low, b3Shape_GetAABB(shape).lowerBound.z + B3_SPECULATIVE_DISTANCE);
    }
    if (low < -B3_LINEAR_SLOP) {
        Pose& pose = now->body[n].is;
        pose.at.z -= low;
        b3Body_SetTransform(body, b(pose.at), b(pose.turn));
    }
    for (auto shape : shapes) {
        if (b3Shape_GetType(shape) != b3_hullShape && b3Shape_GetType(shape) != b3_capsuleShape) continue;
        b3Vec3 points[B3_MAX_SHAPE_CAST_POINTS];
        const auto proxy = panelProxy(shape, points);
        struct Query { Now& state; b3BodyId body; b3ShapeId shape; };
        Query query { *now, body, shape };
        auto filter = b3DefaultQueryFilter();
        filter.categoryBits = FREE;
        filter.maskBits = FREE | COARSE;
        const int before = now->overlaps;
        b3World_OverlapShape(engine->id, {}, &proxy, filter, [](b3ShapeId other, void* data) {
            auto& q = *static_cast<Query*>(data);
            auto& s = q.state;
            if (B3_ID_EQUALS(b3Shape_GetBody(other), q.body)) return true;
            if (s.overlaps == 256) return false;
            s.overlap[s.overlaps++] = { b3StoreShapeId(q.shape), b3StoreShapeId(other) };
            return true;
        }, &query);
        if (now->overlaps > before) b3Shape_EnablePreSolveEvents(shape, true);
    }
}
static bool together(b3ShapeId a, b3ShapeId b) {
    if (!b3Shape_IsValid(a) || !b3Shape_IsValid(b)) return false;
    // The relative pose cannot change while both bodies sleep.
    const auto other = b3Shape_GetBody(b);
    if (!b3Body_IsAwake(other) && !b3Body_IsAwake(b3Shape_GetBody(a))) return true;
    b3Vec3 points[B3_MAX_SHAPE_CAST_POINTS];
    const auto proxy = panelProxy(a, points);
    const auto x = b3Body_GetTransform(other);
    switch (b3Shape_GetType(b)) {
    case b3_hullShape: return b3OverlapHull(b3Shape_GetHull(b), x, &proxy);
    case b3_sphereShape: {
        const auto s = b3Shape_GetSphere(b);
        return b3OverlapSphere(&s, x, &proxy);
    }
    case b3_capsuleShape: {
        const auto s = b3Shape_GetCapsule(b);
        return b3OverlapCapsule(&s, x, &proxy);
    }
    default: return false;
    }
}

// a step of the engine's: from `next` on
void Bodies::tick(World& w) {
    ++ticks;
    // Let a hand projectile tip the assembly with its true inertia.
    // A falling cabinet loads the grounded foot like any other standing
    // frame, until the clamp gives way in shock().
    for (int slot = 0; slot < w.things; ++slot) {
        const Put& p = w.put[slot];
        if (!p.kind || !hasHolder(*p.kind) || hangs(slot) || waiting(slot)) continue;
        for (int i = 0; i < now->high; ++i) {
            const auto& m = now->body[i];
            if (!m.on || !m.awake || !m.flung) continue;
            const Vec d = p.local(m.is.at);
            constexpr float reach = 40.f;
            if (std::abs(d.x) > p.wide()/2 + reach || std::abs(d.y) > p.deep()/2 + reach ||
                d.z > p.high() + reach) continue;
            const Vec rest {};
            hang(w, slot, stood(w, slot), &rest, {}, 0, true);
            if (hangs(slot)) {
                now->body[now->hung[slot]].collapsed = true;
                sleeps(now->hung[slot]);
            }
            break;
        }
    }
    static_assert(std::is_trivially_copyable_v<Moving>);
    alignas(Moving) unsigned char room_[sizeof(Moving) * MOST_BODIES]; // (as they were. Only so many are written as there are)
    Moving* was = reinterpret_cast<Moving*>(room_);
    const float dt = float(now->interval), ahead = float(now->next + now->interval - double(w.now) * STEP / sr), since = float(double(w.now - now->led) * STEP / sr);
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
    // When a crush has exhausted the supply of dynamic contacts, a
    // pair may first be solved well inside each other. Limit correction
    // to one gravity step instead of driving the pile apart at 1 m/s.
    // Keep the softer limit until there is room for the dropped pairs
    // again. Otherwise each contact freed can switch the bias back on.
    const int contacts = b3World_GetCounters(engine->id).contactCount;
    const bool packed = contacts >= (now->packed ? S88_DYNAMIC_CONTACTS * 3 / 4 : S88_DYNAMIC_CONTACTS);
    if (packed != now->packed) {
        now->packed = packed;
        b3World_SetContactTuning(engine->id, 120, 10, packed ? G * dt : 100.f);
    }
    b3World_SetContactRecycleDistance(engine->id, now->interval > DT ? .4f : B3_CONTACT_RECYCLE_DISTANCE);
    b3World_Step(engine->id, dt, now->interval > DT ? 3 : 2);
    for (int i = now->overlaps; i-- > 0;) {
        const auto p = now->overlap[i];
        if (!together(b3LoadShapeId(p.a), b3LoadShapeId(p.b)))
            now->overlap[i] = now->overlap[--now->overlaps];
    }
    now->moving = false;
    for (int i = 0; i < now->high; ++i) {
        Moving& m = now->body[i];
        if (!m.on || m.joined || m.held == Held::STILL) continue;
        const b3BodyId body = b3LoadBodyId(now->id[i]);
        m.awake = b3Body_IsAwake(body);
        if (!m.awake && !was[i].awake) continue;
        if (!m.awake && m.launched) now->stress[m.slot].landing = -1;
        m.is = { v(b3Body_GetPosition(body)), q(b3Body_GetRotation(body)) };
        m.v = v(b3Body_GetLinearVelocity(body)); m.spin = v(b3Body_GetAngularVelocity(body));
        if (m.held == Held::FREE) {
            now->moving = now->moving || m.awake;
            const Vec went = m.is.at - was[i].is.at;
            m.rolled += length(went);
            // (stopped short at a surface, so that it does not go through: what is left of that step it has lost)
            const float fast = dot(m.v, m.v), part = fast > 400 ? dot(went, m.v) / (fast * dt) : 1.f;
            m.lost = part < 0.98f && !m.piece && !m.whole ? std::min(4 * dt, was[i].lost + dt * std::clamp(1 - part, 0.f, 1.f)) : 0.f;
        }
    }
    for (int i = 0; i < now->high; ++i) if (now->body[i].on && now->body[i].held == Held::FREE) {
        // (off the table, through it, or nowhere: a number that is none is not less than anything. Before anybody reckons with it)
        const Vec p = now->body[i].piece || now->body[i].launched ? v(b3Body_GetWorldCenterOfMass(b3LoadBodyId(now->id[i]))) : now->body[i].is.at;
        if (!(std::fabs(p.x) < 1900 && std::fabs(p.y) < 1900 && p.z > -30 && p.z < 1e5f && fine(now->body[i].v) && fine(now->body[i].spin) && fine(now->body[i].is.turn))) {
            if (now->body[i].launched) now->hidden |= Some(1) << now->body[i].slot;
            take(i);
        }
    }
    meets(w, was);
}

// what met in the step that has just been taken, and when
void Bodies::meets(const World& w, const Moving* was) {
    const float dt = float(now->interval);
    b3ContactData list[24];
    struct Other { int body, slot; };
    const auto other = [](int n) { return n <= MOST_BODIES ? Other { n - 1, -1 } : Other { -1, n - MOST_BODIES - 2 }; };
    for (int i = 0; i < now->high; ++i) {
        Moving& m = now->body[i];
        if (!m.on || m.held != Held::FREE || !(m.awake || was[i].awake)) continue;
        const int many = b3Body_GetContactData(b3LoadBodyId(now->id[i]), list, 24);
        const Vec middle = v(b3Body_GetWorldCenterOfMass(b3LoadBodyId(now->id[i])));
        // Rolling loss at a loaded contact. Do not brake an airborne
        // piece at the top of its arc. Box3D still sleeps entire islands.
        // Heavy rolling frames keep their momentum. A light instrument
        // rocking on its metalwork and a grand on a broken support
        // dissipate the last of their swing through those contacts.
        const bool broken = m.slot >= 0 && now->stress[m.slot].level >= BROKEN;
        // A torn-off hand or a key can be a free body without being
        // a shard. Its bearing on the pile dissipates motion too.
        const bool loose = (heavy() || now->packed) && broken && !m.launched && !m.piece;
        const bool light = (m.launched || m.piece) && (w.put[m.slot].kind->grams < 20000 ||
            (broken && w.put[m.slot].kind->grams < 50000));
        const bool wreck = m.launched && !w.put[m.slot].original &&
            ((w.put[m.slot].kind->grams >= 300000 && now->off[m.slot]) || light);
        if ((m.piece && (!w.put[m.slot].original || m.frail == 0)) || wreck || m.scheduled || loose) {
            bool supported = false;
            for (int j = 0; j < many; ++j) for (int k = 0; k < list[j].manifoldCount; ++k) {
                const auto& f = list[j].manifolds[k];
                for (int p = 0; p < f.pointCount; ++p) supported |= f.points[p].totalNormalImpulse > 0;
            }
            const auto id = b3LoadBodyId(now->id[i]);
            // With several hundred kilos on a thin board, contact
            // correction alone can exceed 3 cm/s at its far corner.
            if (wreck && m.grams > 200000) b3Body_SetSleepThreshold(id, 8);
            // On a 4.5 mm rib even a fraction of a millimetre of
            // correction every 2 ms looks fast at the far corner.
            // Require a loaded contact for the relaxed threshold.
            const bool rocking = light && many && dot(m.v, m.v) < 900;
            if (light) b3Body_SetSleepThreshold(id, rocking ? 12.f : 3.f);
            now->body[i].supported = supported;
            if ((heavy() || now->packed) && supported) b3Body_SetSleepThreshold(id, rocking ? 12.f : 8.f);
            if ((m.piece || loose) && supported && !w.silent && w.rings) w.rings->rests(i);
            if (light && wreck && dot(m.v, m.v) >= 3600) supported = false;
            // A loose thin panel has considerably more air resistance per
            // gram than an intact case. Estimate drag from the residual mass.
            // A thrown frame has its broad face exposed. A crushed
            // one is partly shielded by the pile on top of it.
            const float area = m.grams >= 1000 ? 1.f : m.collapsed ? 1.25f : 1.5f;
            const float drag = broken && light && m.launched ?
                area * std::min(2.f, 40.f / std::sqrt(std::max(m.grams, 1.f))) : 0;
            if (m.rim > 0) {
                // Let tangential impulses establish rolling. Broadside
                // support damps the nutation of a hoop as it tips flat.
                const float tilt = std::fabs(along(m.is.turn, {0,0,1}).z);
                b3Body_SetSleepThreshold(id, 3);
                b3Body_SetAngularDamping(id, supported && tilt > .7f ? 4.f : .09f);
                b3Body_SetLinearDamping(id, .06f);
                if (supported && tilt < .95f) {
                    const float surface = m.rim * std::fabs(dot(m.spin, along(m.is.turn, {0,0,1})));
                    const float speed = std::min(surface, s88m::hypot(m.v.x, m.v.y));
                    if (speed > 3 && w.rings && !w.silent) w.rings->rolling(i, m, middle, speed, dt);
                }
            } else {
                b3Body_SetAngularDamping(id, rocking ? 38.f : supported ? (wreck ? 9.f : 6.f) : m.piece ? .6f : drag);
                b3Body_SetLinearDamping(id, rocking ? 24.f : supported ? (wreck ? 2.5f : 3.f) : drag);
            }
        }
        const Vec went = m.is.at - was[i].is.at;
        if (m.launched) {
            now->foot[m.slot] = {};
            std::fill_n(now->bearing[m.slot], 64, 0.f);
        }
        float struck = 0; Strike hit; double hitTime = 0; int hits = 0; float apart_ = 0;
        for (int c = 0; c < many; ++c) {
            const int a = whose(b3Body_GetUserData(b3Shape_GetBody(list[c].shapeIdA))), z = whose(b3Body_GetUserData(b3Shape_GetBody(list[c].shapeIdB)));
            const bool first = a == i + 1;
            const Other o = other(first ? z : a);
            const Moving* with = o.body >= 0 ? &now->body[o.body] : nullptr;
            const bool second = with && with->held == Held::FREE &&
                (m.whole == with->whole ? o.body < i : m.whole);
            if (second && !m.launched) continue; // (told of already; or by the other, whose blow it is on what has come down)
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
                if (m.launched && s.normal.z > .55f && unsigned(mine.part) < 64)
                    now->bearing[m.slot][mine.part] += push_ * s.normal.z / dt;
                if (m.launched && s.slot >= 0 && s.slot != m.slot && s.normal.z > 0.55f) {
                    Foot& bearing = now->foot[m.slot];
                    const float load = push_ * s.normal.z;
                    if (load > bearing.load)
                        bearing = { s.slot, at, load, length(v(f.frictionImpulse)) / push_ };
                }
                if (second) continue;
                // The closing speed from falling through a millimetre is
                // 14 cm/s. Smaller returns on debris are surface motion,
                // including the solver's gravity and penetration impulses.
                const bool debris = loose || m.piece || m.whole || (with && (with->piece || with->whole)) ||
                    (m.scheduled && (heavy() || now->packed));
                if (w.rings && !w.silent && m.grams > 1600 && m.rim == 0 &&
                    (thrownFrame(m.slot) || (m.slot >= 0 && level(m.slot) == CRUSHED)) && speed < 20) {
                    const Vec u = m.v + cross(m.spin, at-middle) -
                        v(b3Body_GetWorldPointVelocity(b3Shape_GetBody(first ? list[c].shapeIdB : list[c].shapeIdA), b(at)));
                    const float slip = length(u - s.normal * dot(u,s.normal));
                    if (slip > 3) {
                        const bool iron = mine.of == Of::CAST_IRON || its.of == Of::CAST_IRON;
                        w.rings->scrape(i,at,slip,push_*1e-5f/dt,iron,dt);
                    }
                }
                if (debris && speed < 14) continue;
                // A loaded contact can carry the entire stack. Only the
                // momentum of the approaching body is a fresh blow.
                if (debris && speed < 85 && was[i].supported)
                    s.push = push_ = std::min(push_, 2 * m.grams * speed);
                for (int p = 0; p < f.pointCount; ++p) for (int o_ = 0; o_ < p; ++o_) s.wide = std::max(s.wide, length(v(first ? f.points[p].anchorA : f.points[p].anchorB) - v(first ? f.points[o_].anchorA : f.points[o_].anchorB)));
                const float ball = std::max(m.r, with && with->r > 0 ? with->r : 0.f);
                s.r = ball > 0 ? m.r > 0 && with && with->r > 0 ? m.r * with->r / (m.r + with->r) : ball : 0.3f; // (an edge is as round as a pencil)
                if (speed > 4) {
                    const b3SurfaceMaterial one = b3Shape_GetSurfaceMaterial(list[c].shapeIdA), two = b3Shape_GetSurfaceMaterial(list[c].shapeIdB);
                    s.back = speed > 8 ? bounce(one.restitution, one.userMaterialId, two.restitution, two.userMaterialId) : 0; // (as the engine itself has it, b3WorldDef::restitutionThreshold and all)
                    const Moving& w_ = was[i];
                    const double time = now->next + double(std::clamp(gap / speed, -dt, dt) - w_.lost);
                    s.grams = push_ / (speed * (1 + s.back));
                    s.secs = lasts(s.grams, s.r, speed, made(s.of), made(s.stuff));
                    s.from = w_.is.at + w_.v * float(time - now->next); s.v = w_.v;
                    ++hits;
                    if (push_ > struck) { struck = push_; hit = s; hitTime = time; apart_ = gap; }
                    waits(time, s);
                    continue;
                }
                // it lies there, slides or rolls: over every bump it goes up a little, and comes down, with as much behind it as lies on that place
                const Vec u = m.v - v(b3Body_GetWorldPointVelocity(b3Shape_GetBody(first ? list[c].shapeIdB : list[c].shapeIdA), b(at))), flat = u - s.normal * dot(u, s.normal);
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
                    s.grams = 0.5f * std::min(m.grams, push_ / (G * dt)); s.push = s.grams * s.speed; s.secs = lasts(s.grams, s.r, s.speed, x, y); s.from = m.is.at; s.v = m.v;
                    waits(now->next + now->interval * double(std::clamp(1 - (was_ - float(b_)) * apart / (goes * dt), 0.f, 0.999f)), s);
                }
            }
        }
        if (hits) m.lost = 0;
        // a ball that has bounced once: the engine gives it its speed back at the end of the step. It had it from the moment of the blow
        if (!m.alone || hits != 1 || struck == 0 || (hit.other >= 0 && now->body[hit.other].held == Held::FREE)) continue;
        const Vec n = hit.normal;
        const float g = G * n.z, since = float(now->next + now->interval - hitTime), before = float(now->next - hitTime);
        const Vec its_ = hit.other >= 0 ? now->body[hit.other].v + cross(now->body[hit.other].spin, hit.at - now->body[hit.other].is.at) : Vec {};
        const float came = hit.speed + (float(AWAY) - before) * g, back_ = came * hit.back;
        if (came < 8 || back_ * since < 0.5f * g * since * since) continue;
        const float is = apart_ + dot(went, n) - dot(its_, n) * dt, should = back_ * since - 0.5f * g * since * since;
        if (should - is > 0.5f * m.r && touches(i, { m.is.at + n * (should - is), m.is.turn })) continue; // (something else is in the way there)
        m.is.at = m.is.at + n * (should - is);
        m.v = m.v + n * (back_ - g * since - dot(m.v - its_, n));
        b3Body_SetTransform(b3LoadBodyId(now->id[i]), b(m.is.at), b(m.is.turn));
        b3Body_SetLinearVelocity(b3LoadBodyId(now->id[i]), b(m.v + n * (n.z * float(AWAY) * G))); // (only along the way that it was given anew: what goes past a wall has it already)
    }
}

// The main joints have failed. Separate the faces of a sound box at
// the glue lines, retaining the boards of each course together. All
// fragments start in their own frame with its solved rigid velocity.
void Bodies::disassemble(World& w, int level) {
    const int slot = w.self, parent = now->hung[slot];
    Moving& frame = now->body[parent];
    const auto id = b3LoadBodyId(now->id[parent]);
    const Kind& k = *w.me().kind;
    bool rack = false;
    for (int i = 0; i < k.forms; ++i) {
        const Form& f = k.form[i];
        if (f.stands) return; // leg plates and case have their own cuts
        if (f.bundled()) rack = true;
    }
    if (rack && level < CRUSHED) return;
    for (int n = 0; n < now->high; ++n) {
        Moving& board = now->body[n];
        if (!board.joined || board.slot != slot || !board.parts || !board.like || board.like->grain < 0) continue;
        const Form& f = *board.like;
        const int group = level == CRUSHED ? 3 : 6;
        if (!room((f.parts + group - 1) / group, f.parts, f.parts)) continue;
        auto* joint = wound(slot, board.form, -1, true);
        if (!joint) continue;
        const Vec centre = v(b3Body_GetWorldCenterOfMass(id));
        const Pose pose = carried(frame.is, now->lead[n].was);
        for (int j = 0; j < f.parts; j += group) {
            const uint32_t mask = board.parts & (((1u << group) - 1) << j);
            if (!mask) continue;
            const int p = fork(w, slot, board.form, mask, 0, pose, {}, frame.spin, 0);
            const Vec at = v(b3Body_GetWorldCenterOfMass(b3LoadBodyId(now->id[p])));
            sends(p, frame.v + cross(frame.spin, at - centre), frame.spin);
            release(p);
            frame.grams = std::max(1.f, frame.grams - of(p).grams);
        }
        for (auto shape : List(id)) {
            const int part = said(b3Shape_GetUserData(shape)).part - JOIN - 32 * n;
            if (part >= 0 && part < 32) b3DestroyShape(shape, false);
        }
        joint->bonds = ~uint64_t(0);
        joint->parts = board.parts = 0;
        without(id, 0, true, frame.grams);
        frame.v = v(b3Body_GetLinearVelocity(id));
    }
    float grams = 0;
    for (int i = 0; i < k.forms; ++i) {
        const Form& f = k.form[i];
        if ((frame.intact & f.solids) && f.members()) grams += weigh(f, looseParts(f));
    }
    if (grams <= 0) return;
    const float share = hasHolder(k) ? 1.f : (rack ? .18f : .85f) * frame.grams / grams;
    for (int i = 0; i < k.forms; ++i) {
        const Form& f = k.form[i];
        if (!(frame.intact & f.solids) || !f.members()) continue;
        if (w.me().brassOnly() && !frame.collapsed && std::strcmp(f.name, "wreckbrass")) continue;
        const int group = std::max(level == CRUSHED ? 1 : 2, (f.parts + 9) / 10);
        spill(w, i, 1, group, share);
    }
}

void Bodies::damage(const World& w, int slot, float* row) const {
    const Put& p = w.put[slot];
    if (!p.kind) return;
    const auto& d = now->stress[slot];
    const auto k = Strength::of(*p.kind, p.brassOnly() && flying(slot) && !of(now->hung[slot]).collapsed);
    row[0] = float(d.level); row[1] = d.peak;
    row[2] = k.marked; row[3] = k.hurt; row[4] = k.broken; row[5] = k.crushed;
}

// Work lost in compression and restitution. A leg, a rim and the lid
// can all strike in one blow. Sum solved normal impulses before grading,
// even when the later contacts would be suppressed for sound.
void Bodies::shock(World& w, const Strike& s, const Moving& m, const Moving& o) {
    if (!(m.launched || m.flung || o.launched || o.flung)) return;
    // Version-one performances are replays of the original contact law.
    if (!heavy() && ((m.launched && w.put[m.slot].original) || (s.slot >= 0 && w.put[s.slot].original))) return;
    const int a = m.launched ? m.slot : -1;
    const int b = s.other < 0 || o.faces ? s.slot : -1;
    if (a == b || (a < 0 && b < 0)) return;
    const auto stock = [&](int i, Of material, float grams) {
        if (i >= 0 && w.put[i].kind) return Strength::of(*w.put[i].kind, flying(i) && w.put[i].brassOnly() && !of(now->hung[i]).collapsed);
        const float k = Strength::springOf(made(material)) * Strength::scale(.001f * grams);
        return Strength { 0, 0, 0, 0, k };
    };
    // Take the mass of floor set in motion to match the load on it.
    const Strength x = stock(a, s.of, m.grams);
    const Strength y = stock(b, s.stuff, s.other < 0 ? m.grams : o.grams);
    // The lower frame bends across its supports as well as at the
    // contact. Estimate three equal compliances in series.
    const float ka = x.stiffness / (1 + 2 * std::max(0.f, -s.normal.z));
    // Broad floor boarding spreads load across adjacent joists.
    const float kb = b < 0 && s.other < 0 ? 2.4f * y.stiffness :
        y.stiffness / (1 + 2 * std::max(0.f, s.normal.z));
    const float loss = budget * 1e-7f;
    const double time = (double(w.now) * STEP + s.when) / sr;
    const auto apply = [&](int slot, int other, const Strength& k, float share, Vec way) {
        if (slot < 0 || slot >= w.things || !w.put[slot].kind) return;
        auto& d = now->stress[slot];
        // Grade the first landing of a throw. Once it has landed on
        // another instrument, its tumble to the floor is a local blow
        // (still heard and applied to the joints in tell).
        if (slot == a && !m.collapsed && s.normal.z > .5f) {
            // Direct compression against a rigid floor shunts panel
            // motion into the floor wave. Count it once across all feet.
            if (s.other < 0 && b < 0 && d.peak == 0)
                d.ground = .5e-7f * m.grams * s.v.z*s.v.z;
            if (b >= 0 && d.landing < 0) d.landing = time;
            if (s.other < 0 && b < 0 && d.landing >= 0 && time - d.landing > .05) return;
        }
        auto* hit = d.load;
        for (auto& q : d.load) {
            if (q.other == other) { hit = &q; break; }
            if (q.time < hit->time) hit = &q;
        }
        if (hit->other != other || time < hit->time || time - hit->time > .05) *hit = { other, time };
        hit->joules += loss * share;
        hit->push += s.push;
        d.peak = std::max(d.peak, hit->joules);
        const int level = k.level(d.peak);
        if (level <= d.level) return;
        now->hurt = true;
        d.level = level;
        const Kind& kind = *w.put[slot].kind;
        if (level < (hasHolder(kind) ? HURT : BROKEN)) return;
        // A free-standing pane is itself the fracture mesh. Its clips
        // transmit the impulse into the existing shard solver.
        if (slot == b && o.like && o.like->part[0].solid.shape == Solid::SHARD) return;
        Turned turn(engine->arena);
        const int was = w.self;
        w.self = slot;
        const Vec rest {};
        if (!hangs(slot)) {
            hang(w, slot, stood(w, slot), &rest, {}, 0, true);
            if (hangs(slot)) now->body[now->hung[slot]].collapsed = true;
        }
        // Release the holder in one piece. The sounding member keeps
        // the slot and can still fracture on landing.
        if (hasHolder(kind) && hangs(slot)) spill(w, kind.forms-1, 1, 24, 1.f);
        if (level < BROKEN) { w.self = was; return; }
        Blow q;
        q.at = s.at; q.way = way; q.push = hit->push; q.speed = s.speed;
        q.grams = 2e7f * hit->joules / (s.speed * s.speed);
        q.secs = s.secs; q.when = s.when;
        budget = hit->joules * 1e7f;
        if (w.thing[slot]) w.thing[slot]->fails(w, q, level);
        if (hangs(slot)) disassemble(w, level);
        w.self = was;
    };
    apply(b, s.body, y, ka / (ka + kb), s.normal * -1);
    apply(a, s.other < 0 ? MOST_BODIES + 1 + b : s.other, x, kb / (ka + kb), s.normal);
    budget = loss * 1e7f;
}

// who is told of it: whose the body is, and whose the other
void Bodies::tell(World& w, const Strike& s) {
    const int was = w.self;
    when = s.when;
    // (what the two do not part with again is all that there is for breaking either, whoever asks for it first)
    tried = triedSlot = triedForm = -1;
    budget = s.rub ? -1 : 0.5f * s.grams * s.speed * s.speed * (1 - s.back * s.back);
    struct Over { float &q, &e; ~Over() { q = 0; e = -1; } } over { when, budget };
    const Moving m = now->body[s.body];
    const Moving o = of(s.other);
    if (!s.rub && w.rings && !w.unheard(int(s.when)) && (thrownFrame(m.slot) || thrownFrame(s.slot)))
        w.rings->collision(w, s, m, o, budget * 1e-7f);
    if (!s.rub && s.speed >= 14) shock(w, s, m, o);
    if (m.launched || o.launched) {
        // A single solved contact. Give each instrument the opposite normal,
        // the other surface and the same remaining fracture energy.
        if (m.slot >= 0 && m.slot == s.slot) return;
        // A slow, loaded foot can move the floor without cracking
        // another board. Use even the returns below the damage gate.
        if (w.rings && !w.unheard(int(s.when))) w.rings->bears(s, m, thrownFrame(m.slot));
        if (!s.rub && !w.unheard(int(s.when)) && s.push * 1e-5f > 18.f) w.heavy = true;
        if (s.rub || s.speed < 14) {
            if (!w.unheard(int(s.when))) w.sounds(s, m, m.launched, o.launched);
            return;
        }
        const int slot_ = m.launched ? m.slot : o.slot;
        const int loose = m.launched ? s.other : s.body;
        const int face = !s.on ? 0 : s.normal.x > .5f ? 1 :
                         s.normal.x < -.5f ? 2 : s.normal.y > 0 ? 3 : 4;
        const int other = loose >= 0 ? loose + MOST_THINGS :
                          s.slot >= 0 ? s.slot : MOST_THINGS + MOST_BODIES + face;
        const double time = (double(w.now) * STEP + s.when) / sr;
        // Reproduce the old contact sequence when playing to an existing film.
        if (w.put[slot_].original) {
            if (again(m.launched ? s.body : s.other, m.launched ? s.slot : m.slot, time, 0.012f, 1)) return;
        } else {
            auto& recent = now->recent[slot_];
            auto* oldest = recent;
            for (auto& hit : recent) {
                if (hit.other == other) {
                    if (time >= hit.time && time - hit.time < 0.012 && s.push < 3 * hit.push) return;
                    oldest = &hit;
                    break;
                }
                if (hit.time < oldest->time) oldest = &hit;
            }
            *oldest = { other, s.push, time };
        }
        if (!w.put[slot_].original && of(loose).piece)
            cracks(w, loose, s.at, s.normal * (m.launched ? -1.f : 1.f),
                   s.push, s.secs, budget, of(loose).frail);
        const auto strike = [&](int slot, int body, int part, Vec way, Of stuff, bool met = false) {
            if (slot < 0 || slot >= w.things || !w.thing[slot]) return false;
            const int otherBody = slot == m.slot ? s.other : s.body;
            const Moving& otherPart = of(otherBody);
            const auto h = otherPart.launched ? thrown::hits(thrown::SLOT + otherPart.slot, 0, stuff) :
                otherPart.flung ? thrown::hits(otherPart.form, slot == m.slot ? s.on : s.part, stuff) : thrown::surface(stuff);
            Blow b;
            b.body = otherBody;
            b.at = s.at; b.way = way; b.grams = s.grams; b.speed = s.speed;
            b.when = s.when; b.secs = s.secs; b.push = s.push;
            b.sharp = h.sharp; b.with = h.with; b.wide = std::clamp(s.wide, 2.f, 30.f);
            b.n = uint32_t(w.now) * 7919u + uint32_t(part);
            w.self = slot == m.slot ? s.slot : m.slot;
            if (!met) w.blow(b, slot);
            w.self = slot;
            if (thrownFrame(slot) && !w.unheard(int(s.when))) {
                const float dv = s.push / std::max(1.f, w.me().kind->grams);
                if (dv > 2) {
                    const Pose pose = stood(w, slot);
                    w.put[slot].moving = &pose;
                    w.thing[slot]->transmitted(w,b,dv / std::sqrt(dv*dv + 180*180));
                    w.put[slot].moving = nullptr;
                }
            }
            if (part >= JOIN) body = (part - JOIN) / 32;
            const float how = w.thing[slot]->frail(w);
            if (how > 0 && of(body).like && of(body).like->grain >= 0)
                cracks(w, body, s.at, way, s.push, s.secs, budget, how);
            else if (how > 0 && part >= 0 && part < 64) {
                for (int i = 0; const Form* f = formOf(slot, i); ++i)
                    if (f->solids >> part & 1) {
                        cracks(w, slot, i, s.at, way, s.push, s.secs, budget, how);
                        break;
                    }
            }
            return true;
        };
        w.self = m.slot;
        const bool met = m.launched && s.other < 0 && s.slot < 0 && w.thing[m.slot] && w.thing[m.slot]->met(w, s);
        const bool target = (s.other < 0 || o.faces) && strike(s.slot, s.other, s.on, s.normal * -1, s.of);
        const bool source = m.launched && strike(m.slot, s.body, s.part, s.normal, s.stuff, met);
        // Carry a small share down the bearing contacts. Never return a
        // knock to either end, even where two frames interlock.
        if (m.launched && o.launched) {
            Some seen = (Some(1) << m.slot) | (Some(1) << o.slot);
            float how = std::min(1.f, s.push / 1200000);
            int below = s.normal.z > 0 ? o.slot : m.slot;
            while (how > 0.01f && flying(below)) {
                const Foot& f = foot(below);
                below = f.on;
                if (below < 0 || (seen >> below & 1) || !w.thing[below]) break;
                seen |= Some(1) << below;
                w.self = below;
                w.thing[below]->borne(w, how);
                how *= 0.45f;
            }
        }
        if (s.other < 0 && s.slot < 0 && !s.on && !(met && w.put[m.slot].original))
            w.knockAt(s.at.x, s.at.y, std::min(1.f, s.push / 60000), m.slot, 0, false, s.push);
        w.self = was;
        if (!w.unheard(int(s.when))) w.sounds(s, m, source, target);
        return;
    }
    // The compression path can go through a broken panel or a brick
    // lying on the case. Estimate half the energy lost at each interface.
    if (!s.rub && s.speed > 80 && s.other >= 0 && (m.flung || o.flung) && (m.piece || o.piece || (m.flung && o.flung))) {
        const bool down = s.normal.z > .5f && m.flung;
        if (down || (s.normal.z < -.5f && o.flung)) {
            const int support = under(down ? s.other : s.body);
            if (support >= 0 && support < w.things && w.thing[support] && !w.put[support].original) {
                Blow load;
                load.at = s.at; load.speed = s.speed; load.grams = s.grams * .5f;
                load.push = s.push * .5f; load.secs = s.secs;
                w.self = support;
                w.thing[support]->pressed(w, load);
                w.self = was;
            }
        }
    }
    bool mine = false, its = false;
    if (m.slot >= 0 && m.slot < w.things && w.thing[m.slot]) { w.self = m.slot; mine = w.thing[m.slot]->met(w, s); }
    const bool all = mine && m.faces && !m.whole && s.other < 0 && s.slot < 0; // (a thing that came down itself, and says how that sounds, the wood under it too, and how the table feels it)
    if (there(s.body) && !all) its = w.strikes(s, now->body[s.body]);
    w.self = was;
    if (!all && !w.unheard(int(s.when))) w.sounds(s, m, mine, its);
    // and what it was too much for. (Whoever sees to its own breaking says 0)
    if (s.rub || s.speed < 14) return;
    const auto frail = [&](int slot) { return slot >= 0 && slot < w.things && w.thing[slot] ? (w.self = slot, w.thing[slot]->frail(w)) : 0.f; };
    if (s.other >= 0 && there(s.other)) { if (const Moving& otherBody = now->body[s.other]; otherBody.like && otherBody.like->grain >= 0) if (const float how = otherBody.piece ? otherBody.frail : frail(otherBody.slot); how > 0) cracks(w, s.other, s.at, s.normal * -1, s.push, s.secs, budget, how); }
    else if (s.slot >= 0) for (int i = 0; const Form* f = formOf(s.slot, i); ++i) if (f->solids >> s.on & 1) { if (const float how = frail(s.slot); how > 0) cracks(w, s.slot, i, s.at, s.normal * -1, s.push, s.secs, budget, how); break; }
    if (there(s.body) && now->body[s.body].piece && now->body[s.body].like->grain >= 0) cracks(w, s.body, s.at, s.normal, s.push, s.secs, budget, now->body[s.body].frail);
    w.self = was;
}

// ------------------------------------------------------------------------------------------------ what breaks
const Form* Bodies::formOf(int slot, int form) const {
    const Kind* k = slot >= 0 && slot < MOST_THINGS ? static_cast<const Kind*>(now->stands[slot].kind) : nullptr;
    return k && form >= 0 && form < k->forms ? k->form + form : nullptr;
}
Bodies::Now::Wound* Bodies::wound(int slot, int form, int body, bool make) {
    Now::Wound* free_ = nullptr;
    for (Now::Wound& q_ : now->wound) {
        if (q_.slot == slot && q_.form == form && q_.body == body) return &q_;
        if (q_.slot < 0 && !free_) free_ = &q_;
    }
    const Form* f = make && free_ ? formOf(slot, form) : nullptr;
    if (!f) return nullptr;
    *free_ = {}; free_->slot = slot; free_->form = form; free_->body = body; free_->parts = bonds::whole(*f);
    now->hurt = now->used = true;
    if (body < 0 && form < 64)
        now->mounted[slot][form] = uint8_t(1 + (free_ - now->wound));
    return free_;
}
bool Bodies::spill(World& w, int first, int rows, int group, float massFraction) {
    const int slot = w.self, parent = now->hung[slot];
    if (parent < 0 || group < 1 || group > 31) return false;
    int pieces = 0, shapes = 0;
    uint64_t solids = 0;
    for (int i = first; i < first + rows; ++i) {
        const Form* f = formOf(slot, i);
        if (!f || !f->parts || f->parts > 32) return false;
        solids |= f->solids;
        shapes += looseShapes(*f, looseParts(*f));
        const int singles = group > 1 && f->part[0].solid.pipe() && f->part[0].of == Of::ALUMINIUM ? std::min(4, f->parts) : 0;
        pieces += singles + (f->parts - singles + group - 1) / group;
    }
    if ((now->off[slot] & solids) || !room(pieces, shapes, group == 1 ? 0 : pieces)) return false;
    Turned turn(engine->arena);
    Moving& frame = now->body[parent];
    const Vec com = v(b3Body_GetWorldCenterOfMass(b3LoadBodyId(now->id[parent])));
    for (int i = first; i < first + rows; ++i) {
        const Form& f = *formOf(slot, i);
        // Some coarse stand solids belonged to fittings already taken
        // by the soundbox. They have no separate piece to leave behind.
        const uint32_t visible = looseParts(f);
        for (int j = 0; j < f.parts;) {
            const bool tube = f.part[0].solid.pipe() && f.part[0].of == Of::ALUMINIUM;
            // In a crowded pile free the long, exposed resonators first.
            // The shorter pipes stay strapped together under the bars.
            const int count = tube && group > 1 ?
                (j < 4 ? 1 : std::min(group, f.parts - j)) : group;
            const uint32_t mask = visible & (((1u << count) - 1) << j);
            j += count;
            if (!mask) continue;
            const int n = fork(w, slot, i, mask, 0, frame.is, {}, frame.spin, 0);
            const Vec centre = v(b3Body_GetWorldCenterOfMass(b3LoadBodyId(now->id[n])));
            sends(n, frame.v + cross(frame.spin, centre - com), frame.spin);
            const float fill = massFraction * (w.thing[slot] ? w.thing[slot]->fraction(i, mask) : 1.f);
            weighs(n, of(n).grams * fill);
            if (cutOf(f)) release(n);
            frame.grams -= of(n).grams;
        }
    }
    sheds(slot, solids, frame.grams);
    return true;
}
float Bodies::bearing(int slot, int form) const {
    if (!flying(slot) || settled(slot)) return 0;
    const Form* f = formOf(slot, form);
    if (!f || (now->off[slot] & f->solids)) return 0;
    float load = 0;
    for (uint64_t mask = f->solids; mask; mask &= mask-1)
        load += now->bearing[slot][__builtin_ctzll(mask)];
    return load;
}

void Bodies::tires(World& w, int form, float share) {
    if (!engine) return;
    Turned turn(engine->arena);
    for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false);
    const Form* f = formOf(w.self, form);
    if (Now::Wound* q_ = f && f->holds ? wound(w.self, form, -1, true) : nullptr) { bonds::Bond k[bonds::MOST]; for (int i = bonds::all(*f, k) - f->holds, n = i + f->holds; i < n; ++i) q_->tired[i] = uint8_t(std::clamp(share, 0.f, 0.99f) * 255); }
}
float Bodies::tired(int slot, int form) const {
    const auto* q = mounted(slot, form);
    return q ? *std::max_element(q->tired, q->tired + 64) / 255.f : 0;
}
const Bodies::Now::Wound* Bodies::mounted(int slot, int form) const {
    static_assert(MOST_WOUNDS <= 255);
    if (unsigned(slot) >= MOST_THINGS || form < 0) return nullptr;
    if (form < 64) {
        const int n = now->mounted[slot][form];
        return n ? now->wound + n - 1 : nullptr;
    }
    for (const auto& q : now->wound)
        if (q.slot == slot && q.form == form && q.body < 0) return &q;
    return nullptr;
}
uint64_t Bodies::gave(int slot, int form) const { const auto* q = mounted(slot, form); return q ? q->bonds : 0; }
uint32_t Bodies::parts(int slot, int form) const { const auto* q = mounted(slot, form); return q ? q->parts : ~0u; }
Pose Bodies::stood(const World& w, int slot) const {
    if (now->hung[slot] >= 0) return now->body[now->hung[slot]].is;
    return { { w.put[slot].x, w.put[slot].y, 0 }, about({ 0, 0, 1 }, w.put[slot].turn) };
}
bool Bodies::room(int bodies, int shapes, int wounds) const {
    int lie = 0, free_ = 0;
    for (int i = 0; i < now->high; ++i) lie += now->body[i].on && now->body[i].piece;
    for (const Now::Wound& q_ : now->wound) free_ += q_.slot < 0;
    return lie + bodies <= MOST_PIECES && now->many + bodies <= MOST_BODIES - 4 && free_ >= wounds && fits(shapes);
}
int Bodies::fork(const World& w, int slot, int form, uint32_t parts_, uint64_t bonds_, Pose at, Vec v_, Vec spin, float frail, bool ejected) {
    const Form* f = formOf(slot, form);
    if (!f || now->many >= MOST_BODIES) return -1;
    b3BodyDef d = b3DefaultBodyDef();
    d.type = b3_dynamicBody; d.position = b(at.at); d.rotation = b(at.turn); d.sleepThreshold = 5; // cm/s at the fastest corner for half a second, including constraint correction
    if (w.put[slot].original && frail != 0) d.sleepThreshold = 1.5f;
    else {
        if (flying(slot) && w.put[slot].kind->grams >= 300000) d.sleepThreshold = 8;
        d.angularDamping = .6f;
    }
    const b3BodyId body = b3CreateBody(engine->id, &d);
    const Cut* cut = cutOf(*f);
    float rim = 0;
    for (int i = 0; i < f->parts; ++i) if (parts_ >> i & 1) {
        const Part& part = f->part[i];
        // A strapped tube has the same round hull as a free one.
        // Only the single member rolls about its own axis.
        const float radius = thrownFrame(slot) ? part.solid.rollingRadius(part.of) : 0;
        if (!(parts_ & (parts_ - 1))) rim = radius;
        engine->shape(body, part.solid, part.of, i, 0, FREE,
                      FREE | FLOOR | COARSE, -1, 0, nullptr, cut ? cut->hull + i : nullptr, rim > 0 || (radius > 0 && part.solid.pipe()));
    }
    if (f->stands) for (b3ShapeId s : List(body)) if (b3Shape_GetType(s) == b3_sphereShape) b3Shape_SetFriction(s, ROLLS); // (its castor)
    b3Body_ApplyMassFromShapes(body);
    Moving m;
    m.is = at; m.v = v_; m.spin = spin; m.like = f; m.form = form; m.grams = b3Body_GetMass(body); m.parts = parts_ & bonds::whole(*f); m.piece = true; m.frail = frail; m.rim = rim;
    const int n = add(w, m, b3StoreBodyId(body), 0, ejected);
    now->body[n].slot = slot;
    if (parts_ & (parts_ - 1)) if (Now::Wound* q_ = wound(slot, form, n, true)) { q_->parts = m.parts; q_->bonds = bonds_; }
    return n;
}
// takes those solids or parts out of a body
static void without(b3BodyId body, uint64_t parts, bool moves, float grams) {
    const List all(body);
    for (b3ShapeId s : all) if (const int p = said(b3Shape_GetUserData(s)).part; p < 64 && (parts >> p & 1)) b3DestroyShape(s, false);
    if (!moves) return;
    b3Body_ApplyMassFromShapes(body);
    if (!(grams > 0)) return;
    b3MassData m = b3Body_GetMassData(body);
    if (m.mass > 0) m.inertia = b3MulSM(grams / m.mass, m.inertia);
    else { m.center = {}; m.inertia = {}; m.inertia.cx.x = m.inertia.cy.y = m.inertia.cz.z = 100 * grams; } // (nothing of it is left that could be hit: a lump, ten centimetres about its middle)
    m.mass = grams; b3Body_SetMassData(body, m);
}
static void rollingRim(Moving& frame, b3BodyId id) {
    if (frame.intact != 1 || !frame.frame) return;
    for (auto shape : List(id)) {
        const auto part = said(b3Shape_GetUserData(shape));
        if (!part.part) frame.rim = frame.frame->rollingRadius(part.of);
    }
}
void Bodies::sheds(int slot, uint64_t solids, float grams) {
    if (flying(slot)) now->body[now->hung[slot]].intact &= ~solids;
    now->off[slot] |= solids; now->hurt = now->used = true;
    if (!now->stand[slot + 1]) return;
    const auto id = b3LoadBodyId(now->stand[slot + 1]);
    without(id, solids, now->hung[slot] >= 0, grams);
    if (thrownFrame(slot) && hangs(slot)) rollingRim(now->body[now->hung[slot]],id);
    if (solids == 1) for (int i = 0; const Form* f = formOf(slot, i); ++i) {
        if (std::strcmp(f->name, "footing")) continue;
        const auto& foot = f->part[0];
        engine->shape(id, foot.solid, foot.of, 0, 0, FREE, FREE | FLOOR | COARSE, -1, 0);
        if (hangs(slot)) without(id, 0, true, grams);
    }
    if (hangs(slot)) now->body[now->hung[slot]].v = v(b3Body_GetLinearVelocity(id));
}
// what the thing itself weighs by now, without what has come off it
float Bodies::stays(const World& w, int slot) {
    const float all = w.put[slot].brassOnly() ? 1500.f : w.put[slot].kind->grams;
    float left = all;
    for (const auto& o : now->body) if (o.joined && o.slot == slot && o.like)
        left -= weigh(*o.like, bonds::whole(*o.like) & ~o.parts);
    for (int i = 0; const Form* f = formOf(slot, i); ++i) if (f->solids && (now->off[slot] & f->solids) == f->solids) {
        const uint32_t parts = looseParts(*f);
        const float fill = w.thing[slot] ? w.thing[slot]->fraction(i, parts) : 1.f;
        left -= fill * weigh(*f, parts);
    }
    left = std::max(left, 0.1f * all);
    if (now->hung[slot] >= 0) now->body[now->hung[slot]].grams = left;
    return left;
}
void Bodies::wings(Some slots, float width, float depth) {
    if (!engine) return;
    Turned turn(engine->arena);
    now->hidden = slots;
    for (int i = 0; i < MOST_THINGS; ++i) if (waiting(i)) {
        if (now->stand[i + 1]) b3Body_Disable(b3LoadBodyId(now->stand[i + 1]));
        for (int n = 0; n < now->high; ++n)
            if (of(n).slot == i && of(n).faces) b3Body_Disable(b3LoadBodyId(now->id[n]));
    }
    if (now->walls || width <= 0 || !fits(4) || !now->stand[0]) return;
    now->walls = true;
    const auto floor = b3LoadBodyId(now->stand[0]);
    for (float side : { -1.f, 1.f }) {
        engine->shape(floor, { Solid::BOX, side * (width / 2 + 10), 0, 20, 20, depth, 2000 },
                      Of::OAK, 1, 0, WALL, FREE, -1, 0);
        engine->shape(floor, { Solid::BOX, 0, side * (depth / 2 + 10), 20, width, 20, 2000 },
                      Of::OAK, 1, 0, WALL, FREE, -1, 0);
    }
}

void Bodies::launch(World& w, int slot, Pose from, Vec speed, Vec spin, float late) {
    if (!engine || slot < 0 || slot >= w.things || !w.thing[slot] || hangs(slot)) return;
    Turned turn(engine->arena);
    stands(w, slot, false);
    const Pose start = stood(w, slot);
    if (from.turn.w == 0) from.at = start.at; // no place given
    from.turn = start.turn;
    hang(w, slot, from, &speed, spin, late);
    if (flying(slot)) now->thrownFrames |= Some(1) << slot;
}

void Bodies::hang(const World& w, int slot, Pose at, const Vec* speed, Vec spin, float late, bool collapse) {
    if (now->hung[slot] >= 0 || !now->stand[slot + 1] || now->many >= MOST_BODIES) return;
    const b3BodyId body = b3LoadBodyId(now->stand[slot + 1]);
    if (speed) {
        int extra = 0;
        for (const auto& o : now->body)
            if (o.slot == slot && o.faces && o.like && o.held != Held::FREE) extra += o.like->parts;
        if (!fits(extra) || w.put[slot].solids() + extra > 128) return;
        now->heavy |= w.put[slot].kind->grams >= 300000;
        now->airborne |= Some(1) << slot;
        now->hidden &= ~(Some(1) << slot);
        const Put& p = w.put[slot];
        // Free the circular cymbal with its actual rim. While on its
        // stand the coarse envelope is kept for old performances.
        if (!collapse && p.kind->parts && p.kind->madeOf(0) == Of::BRONZE &&
            p.kind->solids[0].rollingRadius(Of::BRONZE) > 0) {
            for (auto shape : List(body)) if (said(b3Shape_GetUserData(shape)).part == 0) {
                b3DestroyShape(shape, false);
                engine->shape(body, p.kind->solids[0], Of::BRONZE, 0, 0, FREE, FLOOR | FREE | COARSE, -1, 0, nullptr, nullptr, true);
                break;
            }
        }
        if (p.brassOnly() && !collapse) without(body, ~(uint64_t(0x7ff) << 7), false, 0);
        if (!p.original && !std::strcmp(p.kind->id, "cello")) {
            // Thin-walled bow support. Its collision envelope is mostly air.
            for (auto shape : List(body)) {
                const int part = said(b3Shape_GetUserData(shape)).part;
                if (part >= 9 && part < 14) b3Shape_SetDensity(shape, 0.12f, false);
            }
        }
        b3Body_SetTransform(body, b(at.at), b(at.turn));
        if (!b3Body_IsEnabled(body)) b3Body_Enable(body);
    }
    if (!speed) b3Body_SetTransform(body, b(at.at), b(at.turn));
    b3Body_SetType(body, b3_dynamicBody);
    b3Filter f = b3DefaultFilter(); f.categoryBits = coarse(slot); f.maskBits = FREE | FLOOR;
    if (speed) { f.categoryBits = FREE; f.maskBits |= (COARSE & ~coarse(slot)) | WALL; }
    uint64_t feet = 0; for (int i = 0; const Form* q_ = formOf(slot, i); ++i) if (q_->stands) feet |= q_->solids;
    for (b3ShapeId s : List(body)) {
        b3Shape_SetFilter(s, f, true);
        if (const int p = said(b3Shape_GetUserData(s)).part; p < 64 && (feet >> p & 1)) b3Shape_SetFriction(s, ROLLS); // (it stands on castors)
    }
    // Fuse the led boards into the same inertia. Keep their original numbers
    // and bonds for the instrument, with no second collision surface.
    if (speed) for (int i = 0; i < now->high; ++i) {
        Moving& o = now->body[i];
        if (o.slot != slot || !o.faces || !o.like || o.held == Held::FREE) continue;
        const auto id = b3LoadBodyId(now->id[i]);
        if (b3Body_IsEnabled(id)) b3Body_Disable(id);
        const Pose base = stood(w, slot);
        const Turn back_ = inverse(base.turn);
        const Pose mount { along(back_, o.is.at - base.at), after(back_, o.is.turn) };
        o.joined = true;
        now->lead[i] = { mount, mount };
        const b3Transform local { b(mount.at), b(mount.turn) };
        for (int k = 0; k < o.like->parts; ++k) if (k < 32 && (o.parts >> k & 1)) {
            const Part& p = o.like->part[k];
            engine->shape(body, p.solid, p.of, JOIN + i * 32 + k, 0, f.categoryBits, f.maskBits, -1, 0, &local);
        }
    }
    // The frame yields well before the material at its surface does.
    if (speed) for (auto shape : List(body)) {
        auto mat = b3Shape_GetSurfaceMaterial(shape);
        mat.userMaterialId |= BITES;
        mat.restitution = 0.12f;
        b3Shape_SetSurfaceMaterial(shape, mat);
    }
    const float grams = collapse && w.put[slot].brassOnly() ? w.put[slot].kind->grams : stays(w, slot);
    without(body, 0, true, grams);
    b3MotionLocks l {}; l.linearX = l.linearY = l.angularZ = true; // (its feet slip, and it stays where it was put)
    if (!speed) b3Body_SetMotionLocks(body, l);
    b3Body_SetSleepThreshold(body, speed ? 3.f : 1.5f);
    Moving m;
    m.is = at; m.grams = grams; m.whole = m.faces = true;
    if (speed) {
        const Kind& k = *w.put[slot].kind;
        m.frame = k.solids;
        m.intact = (k.parts == 64 ? ~uint64_t(0) : (uint64_t(1) << k.parts) - 1) & ~now->off[slot] & ~k.moves;
        if (!collapse && w.put[slot].brassOnly()) m.intact &= uint64_t(0x7ff) << 7;
        m.launched = true; m.v = *speed; m.spin = spin; }
    const int n = add(w, m, now->stand[slot + 1], late);
    now->body[n].slot = slot; now->hung[slot] = n;
}
void Bodies::hang(World& w, Pose at) {
    if (!engine || w.self < 0 || !fine(at.at) || !fine(at.turn)) return;
    Turned turn(engine->arena);
    for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false);
    const Turn turn_ = about({ 0, 0, 1 }, w.me().turn);
    hang(w, w.self, { w.me().place(at.at), after(turn_, at.turn) });
    // An already broken instrument starts at rest, as in a restored pose.
    if (hangs(w.self)) sleeps(now->hung[w.self]);
}
int Bodies::drops(World& w, int form, Pose at, bool still, Vec v_, Vec spin) {
    if (!engine) return -1;
    Turned turn(engine->arena);
    if (!now->many) for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false);
    const int slot = w.self;
    const Form* f = formOf(slot, form);
    if (!f || !fine(at.at) || !fine(at.turn) || !fine(v_) || !fine(spin) || !room(!f->holds && !f->solids ? 1 + FEW : 1, f->parts, f->parts > 1)) return -1; // (then it stays where it is)
    if (f->solids) { now->off[slot] |= f->solids; sheds(slot, f->solids, stays(w, slot)); }
    const Pose base = still ? Pose { {w.me().x,w.me().y,0}, about({0,0,1},w.me().turn) } : stood(w, slot);
    const Moving& frame = of(now->hung[slot]);
    const Vec velocity = along(base.turn, v_) + (still ? Vec {} : frame.v);
    const int n = fork(w, slot, form, bonds::whole(*f), 0, carried(base, at), velocity, along(base.turn, spin) + (still ? Vec {} : frame.spin), 1, !still);
    if (still) sleeps(n);
    else if (n >= 0) release(n);
    return n;
}
int Bodies::splits(World& w, Now::Wound& q_, const Form& f, int body, Pose at, Vec hit, Vec way, float push, float secs, float& energy, float how) {
    engine->prepare(f);
    const auto* k = engine->bond;
    const auto* grams = engine->grams;
    const int many = engine->many, parts = std::min(f.parts, bonds::MOST_PARTS);
    const Turn back_ { -at.turn.x, -at.turn.y, -at.turn.z, at.turn.w };
    bonds::Load l; float near = 1e9f;
    l.at = along(back_, hit - at.at); l.force = along(back_, way) * (1.5708f * push / std::max(k[0].runs ? 0.0005f : 0.003f, secs)); // (half a sine; and nothing this large feels it any shorter: a leg or a board. A pane does, in which a bend runs forty centimetres in that time)
    for (int i = 0; i < parts; ++i) {
        if (!(q_.parts >> i & 1)) continue;
        const float d = bonds::far(f.part[i].solid, l.at);
        if (d < near) { near = d; l.part = i; }
    }
    if (near > 900) return 0;                                 // (there is nothing of it left there)
    const uint64_t was = q_.bonds;
    const float had = energy;
    if (!engine->blow(q_, l, energy, how)) return 0;
    // what hangs together by now
    const bool piece = body >= 0 && now->body[body].piece;
    uint32_t left = q_.parts, bit[bonds::MOST_PARTS], stays = 0; int bits = 0; float heavy = -1; int heaviest = -1;
    while (left) {
        int first = 0; while (!(left >> first & 1)) ++first;
        bool held; const uint32_t in = bonds::with(k, many, q_.parts, q_.bonds, first, held);
        left &= ~in;
        if (held && !piece) { stays |= in; continue; }
        float all = 0; for (int i = 0; i < parts; ++i) if (in >> i & 1) all += grams[i];
        if (all > heavy) { heavy = all; heaviest = bits; }
        bit[bits++] = in;
    }
    if (piece) { stays = bit[heaviest]; bit[heaviest] = bit[--bits]; }
    else if (body < 0 && bits && stays) { bit[bits++] = stays; stays = 0; } // (a piece of the thing itself goes as a whole: what is left on its hold comes down with the rest)
    const auto springs = [&](int n, uint32_t in, float share, float all, Vec middle, bool still) { // (what was stretched springs back: a tenth of what tore it is heard in what came off)
        if (!w.rings || w.silent) return;
        // Opening a joint on a falling frame is already in its fracture
        // and recoil. Do not excite the standing board again.
        if (thrownFrame(q_.slot)) return;
        Strike s; s.body = n; s.at = middle; s.when = when; s.secs = 0.0004f; s.push = std::sqrt(0.2f * (had - energy) * share * all);
        Vec size; float most = 0;
        for (int i = 0; i < parts; ++i) if (in >> i & 1) { const bonds::Bounds o = bonds::bounds(f.part[i].solid); const Vec h = o.hi - o.lo; size = { std::max(size.x, h.x), std::max(size.y, h.y), std::max(size.z, h.z) }; if (grams[i] > most) { most = grams[i]; s.of = f.part[i].of; } }
        w.rings->strike(s, n, size, all, s.of, still);
    };
    if (!bits) { if (body >= 0) springs(body, 1u << l.part, 1, grams[l.part], hit, true); return 0; } // (a crack, and everything still hangs together)
    int wounds = 0; for (int p = 0; p < bits; ++p) wounds += (bit[p] & (bit[p] - 1)) != 0;
    if (!room(bits, looseShapes(f, q_.parts), wounds)) {
        q_.bonds = was;
        energy = had;
        return 0;
    }
    const int slot = q_.slot, form = q_.form;
    const uint64_t gone = q_.bonds;
    const int parent = !piece && (body < 0 || of(body).joined) && flying(slot) ? now->hung[slot] : -1;
    const int moving = parent >= 0 ? parent : body;
    // A swinging panel has already taken the impulse, just like a free
    // shard. Its hinge origin can be a metre from its centre of mass.
    const bool free = moving >= 0 && of(moving).held == Held::FREE;
    const auto source = free ? b3LoadBodyId(now->id[moving]) : b3BodyId {};
    const Vec v0 = free ? v(b3Body_GetLinearVelocity(source)) : of(moving).v;
    const Vec spin0 = free ? v(b3Body_GetAngularVelocity(source)) : of(moving).spin;
    const Vec middle0 = free ? v(b3Body_GetWorldCenterOfMass(source)) : at.at;
    if (parent >= 0 && body >= 0) {
        Moving& owner = now->body[parent];
        const auto id = b3LoadBodyId(now->id[parent]);
        for (auto shape : List(id)) {
            const int part = said(b3Shape_GetUserData(shape)).part - JOIN - 32 * body;
            if (part >= 0 && part < 32 && !(stays >> part & 1)) b3DestroyShape(shape, false);
        }
        owner.grams = std::max(1.f, owner.grams - weigh(f, q_.parts & ~stays));
        without(id, 0, true, owner.grams);
    }
    q_.parts = stays;
    if (body >= 0) {
        const auto id = b3LoadBodyId(now->id[body]);
        const bool isFree = of(body).held == Held::FREE;
        without(id, ~uint64_t(stays), isFree && stays, 0);
        now->body[body].parts = stays;
        if (isFree && stays) now->body[body].grams = b3Body_GetMass(id);
        if (isFree && !stays) { loose(body); b3Body_Disable(id); }
    }
    if (free) now->body[moving].v = v(b3Body_GetLinearVelocity(source));
    // A tongue sits inside its socket. Lid boards may also be inside
    // the surface that broke them. Neither can push off that overlap.
    const bool mounted = f.stands || cutOf(f);
    int came[bonds::MOST_PARTS]; float over = 0, rest = 0; // (the rest of the push, and the weight of those that were not hit themselves)
    for (int p = 0; p < bits; ++p) {
        const int n = came[p] = fork(w, slot, form, bit[p], gone, at, {}, spin0, how);
        if (n < 0) continue;
        const auto id = b3LoadBodyId(now->id[n]);
        const Vec middle = v(b3Body_GetWorldCenterOfMass(id));
        sends(n, v0 + cross(spin0, middle - middle0), spin0);
        const float all = weigh(f, bit[p]);
        if (!(bit[p] >> l.part & 1)) rest += all;
        if (mounted) release(n);
        if (!free && bit[p] >> l.part & 1) {
            // (what was held did not give way, as the engine had it, and this did: it has the push now, as far as the energy goes that was not spent on tearing it off, and it goes
            // no faster than what hit it came. A piece that lay loose has had it from the engine already)
            const Vec arm = hit - v(b3Body_GetWorldCenterOfMass(id));
            const b3Vec3 off = b(cross(arm, way));
            const float light = 1 / now->body[n].grams + b3Dot(off, b3MulMV(b3Body_GetWorldInverseRotationalInertia(id), off));
            const float has = std::min({ push, std::sqrt(2 * energy / light), 2 * had / std::max(1.f, push) / light });
            this->push(n, way * has, hit);
            over = push - has; energy = std::max(0.f, energy - 0.5f * has * has * light);
        }
        springs(n, bit[p], 1 / float(bits), all, middle, false);
    }
    // (a crack runs through a pane while it is still being pushed: what the shard that was hit could not take goes into the others, and none of them goes faster than what hit it)
    if (k[0].runs && over > 0 && rest > 0) {
        const float fast = std::min({ over / rest, 2 * had / std::max(1.f, push), std::sqrt(2 * energy / rest) }); // (nor have they more between them than is left)
        for (int p = 0; p < bits; ++p) if (came[p] >= 0 && !(bit[p] >> l.part & 1))
            this->push(came[p], way * (now->body[came[p]].grams * fast), v(b3Body_GetWorldCenterOfMass(b3LoadBodyId(now->id[came[p]]))));
        energy = std::max(0.f, energy - 0.5f * rest * fast * fast);
    }
    return bits;
}
int Bodies::cracks(World& w, int n, Vec at, Vec way, float push, float secs, float energy, float how) {
    if (!there(n) || !(how > 0) || !fine(at) || !fine(way) || !std::isfinite(push + secs + energy) || !now->body[n].like || now->body[n].like->grain < 0) return 0;
    const Moving m = now->body[n];
    if (budget >= 0) {
        if (tried == n && (m.slot < 0 || !w.put[m.slot].original)) return 0;
        tried = n;
    }
    if (m.piece && !(m.parts & (m.parts - 1))) return 0;
    Turned turn(engine->arena);
    if (budget >= 0) energy = std::min(energy, budget);
    Now::Wound* q_ = energy > 0 ? wound(m.slot, m.form, m.piece ? n : -1, true) : nullptr;
    if (!q_) return 0;
    const float had = energy;
    const Pose pose = m.joined ? carried(stood(w, m.slot), now->lead[n].was) : m.is;
    const int off = splits(w, *q_, *m.like, n, pose, at, way, push, secs, energy, how);
    if (budget >= 0) budget = std::max(0.f, budget - (had - energy));
    return off;
}
int Bodies::cracks(World& w, int slot, int form, Vec at, Vec way, float push, float secs, float energy, float how, bool release) {
    if (!engine || slot < 0 || slot >= w.things || !fine(at) || !fine(way) || !std::isfinite(push + secs + energy)) return 0;
    Turned turn(engine->arena);
    if (!now->many) for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false);
    const Form* f = formOf(slot, form);
    if (!f || !f->solids || f->holder() || f->members() || f->bundled() || (now->off[slot] & f->solids) || !(how > 0) || !now->stand[slot + 1]) return 0; // (there was no room for it: nothing meets it, and nothing breaks it)
    if (budget >= 0) {
        energy = std::min(energy, budget);
        if (triedSlot == slot && triedForm == form) return 0;
        triedSlot = slot;
        triedForm = form;
    }
    Now::Wound* q_ = energy > 0 ? wound(slot, form, -1, true) : nullptr;
    if (!q_) return 0;
    const Pose is = stood(w, slot);
    const float had = energy;
    const int off = splits(w, *q_, *f, -1, is, at, way, push, secs, energy, how);
    if (budget >= 0) budget = std::max(0.f, budget - (had - energy));
    if (!off) return 0;
    *q_ = {};
    if (form < 64) now->mounted[slot][form] = 0;
    now->off[slot] |= f->solids;
    sheds(slot, f->solids, stays(w, slot));
    if (f->stands && !hangs(slot)) {
        // A sheared mounting frees the castors. Keep the stops for
        // a standing fixture (e.g. a machine kicking the same foot).
        if (budget >= 0 && (heavy() || release)) {
            const Vec rest {};
            hang(w, slot, is, &rest);
            if (hangs(slot)) now->body[now->hung[slot]].collapsed = true;
        } else hang(w, slot, is);
    }
    return 1;
}
int Bodies::broken(const World& w, const Put* placed, Shard* to, int most) const {
    int n = 0;
    // Save relative to the song's placement. The live stand may already
    // have turned on its castors by the time a mounting gives way.
    const auto own = [&](int slot, Pose p) {
        const Put& base = placed[slot];
        const Turn back = about({ 0, 0, 1 }, -base.turn);
        return Pose { along(back, p.at - Vec { base.x, base.y, 0 }), after(back, p.turn) };
    };
    for (int s = 0; s < w.things && n < most; ++s) if (now->off[s] || now->stress[s].level) {
        const Moving& frame = of(now->hung[s]);
        // Form -1 has no part mask. Use its low bits for the mounting
        // (0 for the original fixed feet, 1 thrown, 2 collapsed).
        const uint32_t state = frame.launched ? (frame.collapsed ? 2u : 1u) | (w.thing[s] ? w.thing[s]->frameState() << 2 : 0) : 0;
        to[n++] = { s, -1, state | (uint32_t(now->stress[s].level) << 24), now->off[s], now->hung[s] >= 0, now->hung[s] >= 0 ? own(s, frame.is) : Pose {}, frame.grams,
                    now->stress[s].peak, now->stress[s].ground };
    }
    for (const Now::Wound& q_ : now->wound) if (n < most && q_.slot >= 0 && q_.body < 0 && q_.bonds) to[n++] = { q_.slot, q_.form, q_.parts, q_.bonds, false, {} };
    for (int i = 0; i < now->high && n < most; ++i) if (const Moving& m = now->body[i]; m.on && m.piece) {
        uint64_t bonds_ = 0; for (const Now::Wound& q_ : now->wound) if (q_.body == i) bonds_ = q_.bonds;
        to[n++] = { m.slot, m.form, m.parts, bonds_, true, own(m.slot, m.is) };
    }
    return n;
}
void Bodies::restore(World& w) {
    const int slot = w.self;
    auto& pending = now->restore[slot];
    if (!pending.state || !engine) return;
    Turned turn(engine->arena);
    const Vec rest {};
    hang(w, slot, pending.at, &rest, {}, 0, pending.state & 2);
    if (hangs(slot)) {
        if (pending.grams > 0) weighs(now->hung[slot], pending.grams);
        auto& frame = now->body[now->hung[slot]];
        frame.collapsed = pending.state & 2;
        if (thrownFrame(slot)) rollingRim(frame,b3LoadBodyId(now->stand[slot+1]));
        sleeps(now->hung[slot]);
    }
    pending = {};
}
void Bodies::breaks(World& w, const Shard* all, int many, int slot) {
    if (!engine || slot < 0 || slot >= w.things || std::none_of(all, all + many, [&](const Shard& q_) { return q_.slot == slot; })) return;
    Turned turn(engine->arena);
    for (int i = 0; i < MOST_THINGS; ++i) if (i < w.things || now->stands[i].kind) stands(w, i, false);
    if (!now->stand[slot + 1]) return;
    const auto of_ = [&](const Shard& q_) -> const Form* { const Form* f = q_.slot == slot && q_.form >= 0 ? formOf(slot, q_.form) : nullptr; return f && f->grain >= 0 ? f : nullptr; };
    int pieces = 0, shapes = 0, wounds = 0;
    for (int i = 0; i < many; ++i) if (const Shard& q_ = all[i]; q_.slot == slot) {
        if (!fine(q_.at.at) || !fine(q_.at.turn)) return;
        const Form* f = of_(q_); const uint32_t in = f ? q_.parts & bonds::whole(*f) : 0;
        if (!f) continue;
        if (!q_.free) ++wounds;
        else if (in) {
            ++pieces;
            shapes += looseShapes(*f, in);
            wounds += (in & (in - 1)) != 0;
        }
    }
    if (!room(pieces, shapes, wounds)) return;                // (then it stands there whole: better that than with half of it nowhere)
    const int was = w.self; w.self = slot;
    for (int i = 0; i < many; ++i) if (const Shard& q_ = all[i]; q_.slot == slot) {
        const Pose at { w.me().place(q_.at.at), after(about({ 0, 0, 1 }, w.me().turn), q_.at.turn) };
        if (q_.form < 0) {
            uint64_t may = 0; for (int k = 0; const Form* f = formOf(slot, k); ++k) may |= f->solids;
            if (now->hung[slot] >= 0) continue;               // (a song may say it twice)
            // Restore the mounting before fork chooses the detached hulls.
            if (q_.free && (q_.parts & 1)) now->thrownFrames |= Some(1) << slot;
            now->stress[slot].level = std::min(4u, q_.parts >> 24);
            now->stress[slot].peak = q_.peak;
            now->stress[slot].ground = q_.ground;
            sheds(slot, q_.bonds & may, 0);
            if (q_.free && (q_.parts & 3)) now->restore[slot] = { at, q_.parts & 0xffffffu, q_.grams };
            else if (q_.free) { hang(w, slot, at); if (now->hung[slot] >= 0) sleeps(now->hung[slot]); }
        } else if (const Form* f = of_(q_)) {
            const uint32_t in = q_.parts & bonds::whole(*f);
            if (!q_.free) { if (Now::Wound* o = wound(slot, q_.form, -1, true)) { o->parts = in; o->bonds = q_.bonds; } }
            else if (in) sleeps(fork(w, slot, q_.form, in, q_.bonds, at, {}, {}, w.thing[slot] ? std::max(0.f, w.thing[slot]->frail(w)) : 1));
        }
    }
    w.self = was;
}

bool World::strikes(const Strike& s, const Moving& m) {
    if (s.rub) return false;
    if (m.head.on && s.slot >= 0 && s.slot < things && (s.other < 0 || bodies->of(s.other).tile || bodies->of(s.other).faces)) { // what a machine hits with: a blow, in the instrument's own words
        if (bodies->again(s.body, s.slot, (double(now) * STEP + double(s.when)) / sr, s.secs)) return true;
        Blow b;
        const float fast = length(s.v);
        b.way = fast > 1 ? s.v * (1 / fast) : s.normal * -1; b.grams = s.grams; b.speed = std::max(fast, s.speed);
        b.when = s.when; b.secs = s.secs; b.push = s.push;
        b.at = s.from + b.way * dot(s.at - s.from, b.way); // (whichever edge of it is there first, it goes on where it goes)
        b.sharp = m.head.sharp; b.wide = m.head.wide; b.lies = m.head.lies; b.with = m.head.with; b.n = m.head.n;
        self = m.slot;
        blow(b, s.slot);
        return true;
    }
    if ((m.flung || m.piece) && s.speed >= 14 && s.slot >= 0 && s.slot < things && thing[s.slot] && (s.other < 0 || bodies->of(s.other).faces)) { // thrown there: a blow as well, by whichever part of it was in front
        const bool film = put[s.slot].original;
        if (bodies->again(s.body, film ? s.slot : s.slot + 64 * (s.on + 1),
                          (double(now) * STEP + double(s.when)) / sr, 0.03f, film ? 1 : 3)) return true;
        const thrown::Hits h = m.piece ? thrown::Hits { 0.25f, WOOD } : thrown::hits(m.form, s.part);
        const Vec out = tabletop::along(m.is.turn, { 1, 0, 0 });
        Blow b;
        b.at = s.at; b.way = s.normal * -1; b.grams = s.grams; b.speed = s.speed; b.when = s.when; b.secs = s.secs; b.push = s.push;
        if (const float fast = length(s.v); fast > 1 && dot(s.v, s.normal) < 0) b.way = s.v * (1 / fast);
        b.sharp = h.sharp; b.with = h.with; b.lies = s88m::atan2(out.y, out.x);
        b.wide = std::clamp(s.wide, m.piece ? 1.f : m.form == thrown::BALL ? 2.4f : m.form == thrown::COIN ? 0.6f : 1.6f, 30.f);
        b.body = s.body;
        b.n = uint32_t(int(s.at.x * 8)) * 977u + uint32_t(int(s.at.y * 8)) * 7919u + uint32_t(s.part) * 131u;
        if (!unheard(int(s.when)) && s.push * 1e-5f > 22.f) heavy = true;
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
    if (s.slot < 0) { if (const float how = std::min(1.f, s.push / 60000); how > 0.002f) knockAt(s.at.x, s.at.y, how, -1, 0, false, s.push); return false; }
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
void World::crush(Vec at, float load) const { if (rings) rings->crush(at, load); }
void World::fracture(Vec at, float strain, Vec size, bool splinters) const { if (rings) rings->fracture(at, strain, size, splinters); }
void World::creak(Vec at, float load) const { if (rings) rings->creak(at, load); }
void World::tear(Vec at, float force, bool action) const { if (rings) rings->tear(at, force, action); }

void World::sounds(const Strike& strike, const Moving& m, bool myContact, bool its) const {
    Strike s = strike;
    if (!rings || s.push < 1) return;
    if ((bodies->thrownFrame(m.slot) || bodies->thrownFrame(s.slot)) && !m.flung && !bodies->of(s.other).flung) {
        // The loose washer is independent of the rack's frame modes.
        if (m.launched && bodies->level(m.slot) < BROKEN && m.grams < 300000) rings->loosen(s,m);
        return;
    }
    const Moving& other = bodies->of(s.other);
    const bool loosePiece = m.piece || other.piece;
    if (loosePiece && !rings->debris(s, (double(now) * STEP + s.when) / sr)) return;
    if (m.launched) rings->loosen(s, m);
    if (s.other >= 0) rings->loosen(s, bodies->of(s.other));
    // What meets the floor, or hardly moves, is damped by what bears it. Two that meet in the air ring free
    const bool lies = s.speed < 85 || (s.other < 0 && s.slot < 0) ||
        (loosePiece && (m.supported || other.supported));
    const auto size = [](const Solid& q_) -> Vec {
        if (q_.shape == Solid::BOX || q_.shape == Solid::SHARD) return q_.half * 2;
        const float r = q_.radius * 1.7320508f; // (a round bar bends like a square one of that side)
        return q_.shape == Solid::CYLINDER ? Vec { r, r, 2 * q_.half.z } : Vec { 2 * q_.half.x + r, r, r };
    };
    // (what is glued of parts rings as one, all that is still together of it; what is only put together, a hammer or a barrow, by the part that was hit)
    const auto all = [&](const Moving& o, int part) -> Vec {
        if (o.like->grain < 0) return size(o.like->part[part].solid) * o.big;
        Vec lo { 1e9f, 1e9f, 1e9f }, hi = lo * -1;
        for (int i = 0; i < o.like->parts; ++i) if (i > 31 || (o.parts >> i & 1)) { const bonds::Bounds q_ = bonds::bounds(o.like->part[i].solid); lo = { std::min(lo.x, q_.lo.x), std::min(lo.y, q_.lo.y), std::min(lo.z, q_.lo.z) }; hi = { std::max(hi.x, q_.hi.x), std::max(hi.y, q_.hi.y), std::max(hi.z, q_.hi.z) }; }
        return hi.x > lo.x ? (hi - lo) * o.big : size(o.like->part[part].solid) * o.big;
    };
    if (s.rub && myContact && its && m.launched && s.other >= 0) {
        for (int id : { s.body, s.other }) {
            const auto& v = bodies->of(id);
            const auto& k = *put[v.slot].kind;
            rings->strike(s, id, { k.w, k.h, std::min(3.f, k.d) },
                          v.grams, id == s.body ? s.of : s.stuff, true);
        }
    }
    if (!myContact) {
        if (m.like && !m.alone) rings->strike(s, s.body, all(m, s.part), m.grams, s.of, lies || m.head.on); // (what sits on an arm is held)
        rings->pushes(s, m.grams, m.grams / made(s.of).dense);
    }
    if (its) return;
    if (s.other >= 0) { // (as heavy as it is, and as large as the part that was hit)
        const Moving& o = bodies->of(s.other);
        if (o.on && o.like && !o.alone) rings->strike(s, s.other, all(o, s.on), o.grams, s.stuff, o.held != Held::FREE || lies);
        else if (o.on && o.held == Held::FREE) rings->pushes(s, o.grams, o.grams / made(s.stuff).dense);
    } else if (s.slot < 0) {
        if (!s.on) rings->onTable(s);
        else rings->strike(s, 999, { 120, 90, 3 }, 22000, s.stuff, true);
    }
    else if (const Kind* k = put[s.slot].kind; k && s.on < k->parts) { // a case: its sides, as thick as what it weighs allows
        const Vec b_ = size(k->solids[s.on]);
        const float partMass = k->grams / float(std::max(1, k->parts)), l = std::max({ b_.x, b_.y, b_.z }), t = std::min({ b_.x, b_.y, b_.z }), w_ = b_.x + b_.y + b_.z - l - t;
        rings->strike(s, 1000 + s.slot * 64 + s.on, { l, w_, std::clamp(partMass / (made(s.stuff).dense * l * w_ * 2), 0.2f, t) }, partMass, s.stuff, true);
    }
}

} // namespace tabletop
} // namespace s88
