// THE STELLATE 85 IN A RACK (docs/RACKS.md, Whole instruments; docs/STELLATE-85.md): four tracks of the engine's own, CHIP, FM, SPEECH
// and DRUMS, played by the song as any track is and lent to the rack they stand in (UnitTrack.cpp is one such track; this is four, on
// one desk). Their sound comes out here in the very samples it is made in, each at the volume its page has.
//
// The keys of the track that the rack is on play the part, or the parts, that config says: a key is passed on as a note of theirs,
// sixteen samples late, a third of a millisecond, whatever the block. With a cord in GATE it plays one note, the one that PITCH says.
//
// config: { parts: [{ track, gain, lo, hi, keys, pads }], name }. lo..hi: the keys it has; pads: how many of them are drums, from C1.
// Another text is the same machine going on.
#include "Unit.h"
#include "FxPack.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

constexpr int PARTS = 4, KEYS = 128, FIRST = 36, WAVE = 64, EACH = 12; // WAVE, EACH: the line its page draws: so many points, that many samples apart
const int BEHIND = 16;                                                  // (the engine has played its tracks up to there)

struct Desk {
    struct Part { int track = -1, lo = 0, hi = KEYS - 1, pads = 0; float gain = 0; bool keys = false; } part[PARTS];
};
std::shared_ptr<const void> read(const Json& c) {
    auto d = std::make_shared<Desk>();
    for (int k = 0; k < PARTS; ++k) {
        const Json& j = c["parts"][size_t(k)]; Desk::Part& p = d->part[k];
        p.track = j["track"].integer(-1); p.gain = std::clamp(float(j["gain"].num(0)), 0.f, 100.f); p.keys = j["keys"].integer(0) != 0;
        p.lo = std::clamp(j["lo"].integer(0), 0, KEYS - 1); p.hi = std::clamp(j["hi"].integer(KEYS - 1), 0, KEYS - 1); p.pads = std::clamp(j["pads"].integer(0), 0, 16);
    }
    return d;
}

struct Eighty final : Unit {
    enum { Level, Count };
    std::shared_ptr<const void> made;
    const Desk* desk = nullptr;
    int i = 0, n = 0, wait = 0, put = 0; float loud = 0, slide = 0;
    const float* side[PARTS][2] = {};
    float gain[PARTS] = {}, peak[PARTS] = {}, wave[WAVE] = {}; bool fresh = true;
    // what it holds down, by the key that did: the note it became and the tracks it was sent to
    struct Down { int16_t note = -1; int16_t track[PARTS] = { -1, -1, -1, -1 }; } down[KEYS];
    int one = -1; // (the key a cord in GATE holds)

    void reset() override {
        i = n = wait = put = 0; one = -1; fresh = true; for (Down& d : down) d = Down {};
        for (int k = 0; k < PARTS; ++k) { side[k][0] = side[k][1] = nullptr; gain[k] = peak[k] = 0; }
        std::fill_n(wave, WAVE, 0.f);
    }
    void start(const NoteOn&) override {}
    void press(Neighbours& near, int key, int note, int at) {
        Down& d = down[key]; if (d.note >= 0 && d.note != note) lift(near, key, at);
        d.note = int16_t(note);
        for (int k = 0; k < PARTS; ++k) {
            const Desk::Part& p = desk->part[k]; d.track[k] = -1;
            if (!p.keys || p.track < 0 || (p.pads == 0 && (note < p.lo || note > p.hi))) continue;
            d.track[k] = int16_t(p.track); near.strike(p.track, p.pads ? ((note - FIRST) % p.pads + p.pads) % p.pads : note, at, true);
        }
    }
    void lift(Neighbours& near, int key, int at) {
        Down& d = down[key]; if (d.note < 0) return;
        for (int k = 0; k < PARTS; ++k) if (d.track[k] >= 0) { const int pads = desk->part[k].pads; near.strike(d.track[k], pads ? ((d.note - FIRST) % pads + pads) % pads : d.note, at, false); }
        d = Down {};
    }
    void hands(const Block& b, Neighbours& near) {
        const int at = b.song.at + BEHIND; bool just[KEYS] = {};
        const auto to = [](int k) { return std::min(KEYS - 1, std::max(0, k)); };
        if (b.song.struck == nullptr) { // (a cord's)
            for (int k = 0; k < KEYS; ++k) if (k != one) lift(near, k, at);
            const int key = b.held ? to(int(std::lround(69 + 12 * s88m::log2(std::max(1.0, b.hz) / 440)))) : -1;
            if (one >= 0 && key < 0) { lift(near, one, at); one = -1; }
            else if (one < 0 && key >= 0) { one = key; press(near, key, key, at); } // (its pitch is the one it began with, as a key's is)
            return;
        }
        if (one >= 0) { lift(near, one, at); one = -1; }
        const int shift = int(std::lround(12 * b.oct));
        for (int k = 0; k < b.song.struck->n; ++k) {
            const auto& q = b.song.struck->now[k];
            if (q.at < b.song.at || q.at >= b.song.at + BEHIND || q.note < 0 || q.note >= KEYS) continue;
            press(near, q.note, to(q.note + shift), q.at + BEHIND); just[q.note] = true;
        }
        uint64_t held[2] = {}; near.held(b.song.track, held);
        for (int k = 0; k < KEYS; ++k) {
            const bool on = held[k >> 6] >> (k & 63) & 1;
            if (on && down[k].note < 0) press(near, k, to(k + shift), at); else if (!on && !just[k]) lift(near, k, at);
        }
    }
    void control(const Block& b) override {
        desk = static_cast<const Desk*>(b.data != nullptr ? b.data : made.get()); n = b.n; i = 0;
        const float l = b.in[Level]; loud = std::isfinite(l) ? std::min(2.f, std::max(0.f, 1 + l)) : 1;
        Neighbours* near = b.song.near;
        for (int k = 0; k < PARTS; ++k) for (int c = 0; c < 2; ++c) side[k][c] = near && desk->part[k].track >= 0 ? near->sound(desk->part[k].track, -1, c) + b.song.at : nullptr;
        if (near != nullptr) hands(b, *near);
        if (fresh) { fresh = false; slide = float(1 - s88m::exp(-1 / (.004 * sr))); for (int k = 0; k < PARTS; ++k) gain[k] = desk->part[k].gain * loud; }
    }
    void end(const float*, float* out) override {
        float L = 0, R = 0;
        for (int k = 0; k < PARTS; ++k) {
            const float* const* s = side[k]; const bool on = s[0] != nullptr && i < n;
            gain[k] += (desk->part[k].gain * loud - gain[k]) * slide;
            const float l = on ? s[0][i] * gain[k] : 0.f, r = on ? s[1][i] * gain[k] : 0.f;
            peak[k] = std::max(peak[k], std::max(std::fabs(l), std::fabs(r))); out[2 + k] = .5f * (l + r);
            if (!((heard >> (2 + k)) & 1)) { L += l; R += r; } // (one with a cord of its own is not in the rest)
        }
        out[0] = L; out[1] = R; ++i;
        if (++wait >= EACH) { wait = 0; wave[put] = .5f * (L + R); put = (put + 1) % WAVE; }
    }
    bool done() const override { return false; }

    // what its page draws (ui/os/core/rack-lab.js reads it in this order): how loud each part has been since it was last asked, and the line
    int says(float* o, int most) override {
        if (most < 1 + PARTS + WAVE) return 0;
        *o++ = 1; for (float& p : peak) { *o++ = p; p = 0; }
        for (int k = 0; k < WAVE; ++k) *o++ = wave[(put + k) % WAVE];
        return 1 + PARTS + WAVE;
    }
};

std::unique_ptr<Unit> make(const Decl& d, const Json& c, double sr, std::string*) {
    auto u = std::make_unique<Eighty>(); u->decl = &d; u->sr = sr; u->made = read(c); u->desk = static_cast<const Desk*>(u->made.get()); u->reset(); return u;
}

} // namespace

const Decl& eightyfive() {
    static const Decl d = [] {
        Decl w { "eightyfive", "The STELLATE 85's four tracks on one desk: a chip, FM, a voice and drums, played by the song. config: parts, the engine's tracks they are", {
            { "level", "", -1, 1, 0, Rate::Control, Curve::Lin, "Louder, or softer" } },
            { { "left" }, { "right" }, { "chip", "CHIP by itself: while a cord is here it is not in the rest" }, { "fm", "FM by itself, as CHIP" }, { "speech", "SPEECH by itself, as CHIP" }, { "drums", "DRUMS by itself, as CHIP" } }, {},
            { 1, 1, false, true }, Life::Instrument, make };
        w.shape = [](const Json& c) { return c["name"].str(""); };
        w.read = read;
        w.spread = true;
        return w;
    }();
    return d;
}
S88_UNIT(eightyfive)

} // namespace unit
} // namespace s88
