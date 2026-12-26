// THE FOURTH HAND IN A RACK (docs/RACKS.md, Whole instruments; docs/FOURTH-HAND.md): the very instrument an insert plays
// (FourthHand.h), as a unit. It stands once for its track, as an effect does. While the song runs and the track has a pattern to
// play, somebody is at the crank: the train goes with the song's own place, with no key down (Decl::self). A cord in CRANK is at it
// instead. A key plucks a tongue by hand; a cord in GATE does it instead, on the tongue that PITCH says.
//
// It gives what it plays, too: at each pluck GATE goes up for half a sixteenth and PITCH is that tongue's, in octaves from middle C
// (the highest, of those that let go together), and DRUM goes up at each blow. So a watch can play the rack it stands in.
//
// config: { fourth: the machine as an insert's `fourth` is, name: the module's }. Another text is the same machine going on.
#include "Unit.h"
#include "FourthHand.h"
#include "FxPack.h"
#include "Insert.h"
#include "Maths.h"
#include "UnitFx.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

constexpr int BLOCK = 16, FREE = 48; // FREE: how long a gate that is up goes down before the next, a millisecond

std::shared_ptr<const void> read(const Json& c) { return fourth::read(c["fourth"].str("")); }

struct Gate {
    int on = 0, off = 0; // the samples it is still up, and before that down
    void hit(int len) { off = on > 0 ? FREE : off; on = std::max(on > 0 ? FREE + 1 : 1, len); }
    float run() { if (off > 0) { --off; return 0; } if (on > 0) { --on; return 1; } return 0; }
};

struct FourthHand final : Unit {
    enum { Crank, Wood, Level, Count };
    fourth::Unit body;
    std::shared_ptr<const void> made;
    std::shared_ptr<fourth::Spec> turned; // its own copy, which the cords turn
    const fourth::Spec* spec = nullptr; uint32_t serial = 0;
    float L[BLOCK] = {}, R[BLOCK] = {};
    int at = BLOCK, since = 0, key = 60, shift = 0; bool held = false, down = false, cranked = false;
    float vel = 1, pitch = 0, wood = 0, loud = 0;
    SongClock song; fourth::Unit::Hit hit[fourth::Unit::HITS]; int hits = 0, next = 0; Gate gate, drum;

    void reset() override { body.reset(); at = BLOCK; since = 0; held = down = cranked = false; hits = next = 0; gate = drum = Gate {}; for (int i = 0; i < BLOCK; ++i) L[i] = R[i] = 0; }
    void start(const NoteOn&) override {}
    void control(const Block& b) override {
        spec = static_cast<const fourth::Spec*>(b.data != nullptr ? b.data : made.get());
        key = std::min(127, std::max(0, int(std::lround(69 + 12 * s88m::log2(std::max(1.0, b.hz) / 440)))));
        shift = int(std::lround(12 * b.oct)); held = b.held; vel = b.vel; song = b.song; since = 0;
        const auto way = [](float v) { return std::isfinite(v) ? std::min(2.f, std::max(-2.f, v)) : 0.f; };
        wood = way(b.in[Wood]); loud = way(b.in[Level]);
    }
    void run(float crank) {
        cranked = song.running && (plug(Crank) ? crank > .5f : song.part);
        for (int i = 0; i < BLOCK; ++i) L[i] = R[i] = 0;
        hits = next = 0;
        if (spec == nullptr) return;
        // (its numbers and no more: the movement is told from its serial, and that stays)
        if (turned == nullptr || serial != spec->serial) { if (turned == nullptr) return; *turned = *spec; serial = spec->serial; }
        turned->board = std::min(1.f, std::max(0.f, spec->board + wood * .5f)); turned->level = std::min(2.f, std::max(0.f, spec->level * (1 + loud)));
        Clock c; c.sr = sr; c.bpm = song.bpm; c.inc16 = song.step * 4; c.pos16 = (song.beat + song.step * since) * 4; c.running = song.running;
        FxCtx x; x.pos16 = c.pos16; x.inc16 = c.inc16; x.bpm = c.bpm; x.running = c.running; x.held = cranked; x.lowest = x.note = cranked ? 0 : -1; x.velocity = vel; x.tune = song.tune; x.seed = 0x5338u;
        StruckNotes hand;
        if (song.struck != nullptr) { for (int k = 0; k < song.struck->n; ++k) { const auto& q = song.struck->now[k]; const int i = q.at - song.at; if (i >= 0 && i < BLOCK && q.note >= 12) hand.add(i, std::max(12, q.note + shift), false); } }
        else if (held && !down) hand.add(0, std::max(12, key), false);
        down = held; x.struck = &hand;
        body.process(*turned, L, R, BLOCK, c, x);
        hits = body.hits(hit);
    }
    void end(const float* in, float* out) override {
        if (at == BLOCK) { run(in[Crank]); at = 0; }
        for (float most = -1; next < hits && hit[next].at <= at; ++next) {
            const int len = std::min(int(sr), std::max(FREE, int(.125 / std::max(1e-9, song.step)))); // (half a sixteenth)
            if (hit[next].blow) { drum.hit(len); continue; }
            if (hit[next].note > most) { most = hit[next].note; pitch = (most - 60) / 12; }
            if (gate.off != FREE && gate.on != len) gate.hit(len);
        }
        out[0] = 2 * L[at]; out[1] = 2 * R[at]; // (a rack's way out halves what comes to it)
        out[2] = pitch; out[3] = gate.run(); out[4] = drum.run(); ++at; ++since;
    }
    bool done() const override { return !cranked && !held && body.asleep() && gate.on <= 0 && drum.on <= 0; }

    /** a finger on a wheel: the arbor or -1, how far it has been drawn, how far out */
    void hear(const float* in, int n) override { if (n > 2) body.touch(in[0] >= 0, int(in[0]), in[1], in[2]); }

    // what its face draws (ui/os/core/rack-lab.js reads it in this order). Places are told from the first frame's, which is a whole
    // number of them: a float has not the room for the song's
    int says(float* o, int most) override {
        using R = fourth::Report;
        R r; body.report(r); float* p = o;
        const int combs = turned != nullptr ? turned->discs : 1, all = 11 + r.arbors + r.frames * (r.arbors + 3 + fourth::CAMS) + r.events * 7 + combs * fourth::TONGUES + fourth::CAMS;
        if (most < all) return 0;
        const double first = r.on ? r.from16 : std::floor(r.pos16);
        *p++ = r.on ? 1.f : 0.f; *p++ = r.turning ? 1.f : 0.f; *p++ = float(std::lround(first * fourth::SEEN)); *p++ = float(r.pos16 - first);
        *p++ = float(r.frames); *p++ = float(r.events); *p++ = float(r.arbors); *p++ = float(combs); *p++ = r.owed; *p++ = r.stalled ? 1.f : 0.f; *p++ = r.out;
        for (int i = 0; i < r.arbors; ++i) *p++ = r.load[i];
        for (int k = 0; k < r.frames; ++k) { const fourth::Frame& f = r.frame[k]; for (int i = 0; i < r.arbors; ++i) *p++ = float(f.turn[i]); *p++ = float(f.comb); *p++ = float(f.shaft); *p++ = float(f.slid); for (int16_t v : f.hammer) *p++ = float(v); }
        for (int k = 0; k < r.events; ++k) { const fourth::Event& e = r.event[k]; *p++ = float(e.at - first); *p++ = float(e.meant - first); *p++ = e.how; *p++ = float(e.wheel); *p++ = float(e.pin); *p++ = float(e.lane); *p++ = float(e.kind); }
        for (int q = 0; q < combs; ++q) for (uint8_t v : r.ring[q]) *p++ = float(v);
        for (float v : r.struck) *p++ = v;
        return int(p - o);
    }
};

std::unique_ptr<Unit> make(const Decl& d, const Json& c, double sr, std::string*) {
    auto u = std::make_unique<FourthHand>(); u->decl = &d; u->sr = sr; u->made = read(c);
    const auto* s = static_cast<const fourth::Spec*>(u->made.get()); u->turned = std::make_shared<fourth::Spec>(*s); u->serial = s->serial;
    u->body.provision(*s, sr); u->reset(); return u;
}
In turn(const char* n, const char* tip, Rate rate = Rate::Control) { return { n, "", -1, 1, 0, rate, Curve::Lin, tip }; }

} // namespace

const Decl& fourthhand() {
    static const Decl d = [] {
        Decl w { "fourthhand", "The Fourth Hand: a clockwork that plays, by the song's own time. config: fourth, what its page has told it", {
            turn("crank", "With a cord here, its wheels turn while this is over a half. Without one, while the track plays", Rate::Audio), turn("wood", "More of the board, or less"), turn("level", "Louder, or softer") },
            { { "left" }, { "right" }, { "pitch", "The tongue it plucked last, in octaves from middle C" }, { "gate", "Up for half a sixteenth at each pluck" }, { "drum", "And at each blow of the hammer" } }, {},
            { fxHeavySlots, 1, false, true }, Life::Instrument, make };
        w.shape = [](const Json& c) { return c["name"].str(""); };
        w.read = read;
        w.spread = true;
        w.self = true;
        return w;
    }();
    return d;
}
S88_UNIT(fourthhand)

} // namespace unit
} // namespace s88
