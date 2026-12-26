// THE DRONE LAB IN A RACK (docs/RACKS.md, Whole instruments; docs/DRONE.md): the very instrument an insert plays (Drone.h), as a
// unit. It stands once for its track, as an effect does (Life::Instrument, Decl::spread): the newest note is its root, any key
// that is down is its gate, and it sounds on until it is quiet by itself.
//
// config: { drone: what the page has told the engine, as an insert's `drone` is, name: the module's, at: the mark of each set of waves
// (the engine's own: Model.cpp) }. Another text is the same
// drone going on: it is never made again. What a new effect in it needs is made off the audio thread, when the text is read
// (Decl::read), in every drone of that name that is alive: one that is only a namesake has memory it does not use, and no more.
//
// Its pitch: a step of more than half a semitone is another note, which it glides to as its own GLIDE says. Anything less is a
// bend of the note it has, and is there at once.
#include "Unit.h"
#include "Drone.h"
#include "FxPack.h"
#include "Insert.h"
#include "Maths.h"
#include "Tables.h"
#include "UnitFx.h"
#include <cmath>
#include <map>
#include <mutex>

namespace s88 {
namespace unit {
namespace {

constexpr int BLOCK = 16;

struct Alive { std::string name; double sr; std::weak_ptr<drone::Unit> body; };
std::mutex& aliveMutex() { static std::mutex m; return m; }
std::vector<Alive>& alive() { static std::vector<Alive> v; return v; } // (the message thread's, and an export's)

std::shared_ptr<const void> read(const Json& c) {
    const std::lock_guard<std::mutex> hold(aliveMutex());
    // its waves, by the marks that the song's reader put beside their names (Model.cpp, netWaves). They are the built-in ones, which
    // are never many, and each that was once asked for is kept for good: a drone that sounds may still be fading out of it
    static std::map<std::string, std::shared_ptr<const WaveSet>> sets; const TableRom* own = builtinTableRom().get();
    auto is = std::make_shared<drone::Spec>(*drone::read(c["drone"].str(""))); is->rom = own;
    std::shared_ptr<const drone::Spec> s = drone::resolve(*is, [&](const std::string& name) -> const WaveSet* {
        const std::string mark = c["at"][name].str(""); auto& w = sets[mark]; if (!w && !mark.empty()) w = keptSet(mark);
        if (w) return w.get();
        const WaveSet* q = own->find(name); if (q == nullptr) q = &own->sets[0]; q->ensure(); return q;
    }); auto& all = alive(); const std::string name = c["name"].str("");
    for (size_t i = 0; i < all.size();) {
        if (const auto body = all[i].body.lock()) { if (all[i].name == name) body->provision(*s, all[i].sr); ++i; }
        else all.erase(all.begin() + long(i));
    }
    return s;
}

struct DroneLab final : Unit {
    enum { X, Y, Z_, Feedback, Drive, Space, Level, Count };
    std::shared_ptr<drone::Unit> body;
    std::shared_ptr<const void> made;
    const drone::Spec* spec = nullptr;
    float host[8] = { 50, 50, 50, 50, 50, 50, 50, 50 }, L[BLOCK] = {}, R[BLOCK] = {};
    int at = BLOCK, since = 0, note = 60; float bend = 0; double was = -1;
    SongClock song; bool held = false, sounded = false; float vel = 1;

    void reset() override { body->reset(); at = BLOCK; since = 0; was = -1; held = sounded = false; for (int i = 0; i < BLOCK; ++i) L[i] = R[i] = 0; }
    void start(const NoteOn&) override {}
    void control(const Block& b) override {
        spec = static_cast<const drone::Spec*>(b.data != nullptr ? b.data : made.get());
        const double midi = 69 + 12 * s88m::log2(std::max(1.0, b.hz) / 440);
        if (was < 0 || (b.held && !held) || std::fabs(midi - was) > .5) note = std::min(127, std::max(0, int(std::lround(midi))));
        was = midi; bend = float(midi - note); if (std::fabs(bend) < 1e-4f) bend = 0; // (a key's own pitch is that key's)
        held = b.held; vel = b.vel; song = b.song; since = 0;
        for (int i = 0; i < Count; ++i) { const float v = 50 + 50 * b.in[i]; host[i] = std::isfinite(v) ? std::min(150.f, std::max(-50.f, v)) : 50.f; }
    }
    void run() {
        for (int i = 0; i < BLOCK; ++i) L[i] = R[i] = 0;
        if (spec == nullptr) return;
        Clock c; c.sr = sr; c.bpm = song.bpm; c.inc16 = song.step * 4; c.pos16 = (song.beat + song.step * since) * 4; c.running = song.running;
        FxCtx x; x.pos16 = c.pos16; x.inc16 = c.inc16; x.bpm = c.bpm; x.running = c.running; x.held = held; x.velocity = vel; x.note = note; x.bend = bend; x.seed = 0x5338u;
        body->process(*spec, host, L, R, BLOCK, c, x);
    }
    void end(const float*, float* out) override {
        if (at == BLOCK) { run(); at = 0; }
        out[0] = 2 * L[at]; out[1] = 2 * R[at]; ++at; ++since; // (a rack's way out halves what comes to it: as loud as the same drone is by itself on a track)
    }
    bool done() const override { return !held && body->asleep(); }

    // what its face draws (ui/os/core/rack-lab.js reads it in this order)
    void watched(bool on) override { body->look(on); }
    int says(float* o, int most) override {
        constexpr int all = 1 + drone::LFOS * (1 + drone::VOICES) + drone::VOICES * 9 + drone::NODES + drone::INSERTS + 4 + drone::BANDS;
        if (most < all) return 0;
        drone::Report r; body->report(r); float bands[drone::Unit::WATCHED] = {}; if (r.on) body->watched(bands);
        float* p = o; *p++ = r.on ? 1.f : 0.f;
        for (const auto& l : r.lfo) for (float v : l) *p++ = v;
        for (const auto& l : r.cube) for (float v : l) *p++ = v;
        for (const auto& l : r.place) for (float v : l) *p++ = v;
        for (float v : r.hz) *p++ = v;
        for (float v : r.open) *p++ = v;
        for (float v : r.turns) *p++ = v;
        for (float v : r.node) *p++ = v;
        for (float v : r.insert) *p++ = v;
        *p++ = r.out; *p++ = r.moved; *p++ = r.blend; *p++ = r.tick;
        for (int k = 0; k < drone::BANDS; ++k) *p++ = bands[drone::LFOS * drone::VOICES + k];
        return int(p - o);
    }
};

std::unique_ptr<Unit> make(const Decl& d, const Json& c, double sr, std::string*) {
    auto u = std::make_unique<DroneLab>(); u->decl = &d; u->sr = sr; u->body = std::make_shared<drone::Unit>();
    { const std::lock_guard<std::mutex> hold(aliveMutex()); alive().push_back({ c["name"].str(""), sr, u->body }); }
    u->made = read(c); u->reset(); return u;
}
In turn(const char* n, const char* tip) { return { n, "", -1, 1, 0, Rate::Control, Curve::Lin, tip }; }

} // namespace

const Decl& dronelab() {
    static const Decl d = [] {
        Decl w { "dronelab", "The Drone Lab: four voices, a circle of feedback, twelve LFOs. config: drone, what its page has told it", {
            turn("x", "Every voice's point across its cube, beside where it is"), turn("y", "Up"), turn("z", "And in depth"),
            turn("feedback", "More of the circle, or less"), turn("drive", "More drive, or less"), turn("space", "A larger room, or a smaller one"), turn("level", "Louder, or softer") },
            { { "left" }, { "right" } }, {}, { fxHeavySlots, 1, false, true }, Life::Instrument, make };
        w.shape = [](const Json& c) { return c["name"].str(""); };
        w.read = read;
        w.spread = true;
        return w;
    }();
    return d;
}
S88_UNIT(dronelab)

} // namespace unit
} // namespace s88
