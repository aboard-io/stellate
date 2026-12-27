// A band in the room (docs/ROOM.md): what is between the things on the Table once each has a player of its own. Tabletop.cpp has the rest.
//
//   the players   each a track of the song that stands at one thing (Stand). Its keys go down and come up on their sample, and it has its own
//                 pedals, bend and breath (World::Player). The Table's own track plays the chosen thing, if nobody else stands there
//   the near      microphone of a player is 30 cm from the thing and turned to it. What it hears goes into that track, before its effects
//   the walls     four and a ceiling: each source is heard by the pair once more from every one of them, from where it would stand behind it
//   the ears      of a thing that is moved by sound and does not listen by itself (World::heard). Far softer than an instrument, held to a
//                 limit, and once nobody plays they shut: whatever goes round among things that hear each other dies away
//
// All of it reads what the air has kept (Air), after everybody has put in what they play, so whose turn is first is not heard. What is
// too soft at a place for anybody to hear is not worked out. That is decided at the beginning of a step, by the samples alone, so a take is
// the same in blocks of any size.
#pragma once
#include "World.h"
#include "../FxPack.h"

namespace s88 {
namespace tabletop {

// one player: the track's notes, and where its near microphone's sound goes (added to it)
struct Stand {
    int slot = -1;
    const StruckNotes* notes = nullptr;
    float pedal = 0, soft = 0, bend = 0, breath = -1; // breath: -1, as the thing has it
    bool sostenuto = false, mute = false;
    float *L = nullptr, *R = nullptr;
};

// what the walls give back of a sound, and over how many hertz they swallow it
struct Wall { const char* id; float back, dull; };
constexpr Wall WALLS[] = { { "CURTAIN", 0.22f, 900 }, { "WOOD", 0.55f, 3200 }, { "PLASTER", 0.74f, 6500 }, { "STONE", 0.88f, 9500 } };
struct RoomIs {
    bool on = false;
    float w = 800, d = 600, h = 300; // cm: across, from front to back, and high. The middle of the floor is the Table's 0, 0
    int walls = 1;
    float mix = 50;                  // 0 the near microphones alone, 50 all, 100 the pair alone
    float near() const { return std::min(1.f, (100 - mix) * 0.02f); }
    float pair() const { return std::min(1.f, mix * 0.02f); }
};

class Band {
public:
    static constexpr float NEAR = 30, BESIDE = 0.5f; // cm to its own instrument; what a microphone that is turned away takes in
    static constexpr float LEAST = 3e-5f;            // -90 dB: under it nothing is worked out
    static constexpr float EAR = 0.05f, FULL = 0.5f; // how much of what is in the air moves a thing, and what it can be at the most
    static constexpr int SIDES = 5;

    void provision(double sr_) { sr = sr_; fall = float(s88m::exp(-1 / (0.05 * sr))); }
    void rest() {
        for (auto& a : ear) for (Ear& e : a) e.fresh = true;
        for (auto& a : wall) for (auto& b : a) for (Ear& e : b) e.fresh = true;
        std::fill_n(top, MOST_THINGS, 0.f); low[0] = low[1] = 0; alone = 0; fresh = true;
    }

    // ---- the players. Before a block's first sample
    void sit(World& w, const Stand* list, int n) {
        many = std::min(n, int(MOST_THINGS));
        w.band = many > 0;
        for (auto& p : w.player) p.on = false;
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k] = list[k];
            World::Player& p = w.player[s.slot];
            if (!p.on && !p.was) std::copy_n(s.notes->down, 4, p.keys);
            p.on = true; p.pedal = s.pedal; p.soft = s.soft; p.sostenuto = s.sostenuto; p.bend = s.bend; p.breath = s.breath;
            if (s.mute) for (uint32_t& d : p.keys) d = 0;
            on[k] = up[k] = 0;
        }
        for (auto& p : w.player) { if (!p.on) p = {}; p.was = p.on; }
        for (int k = 0; k < many; ++k) tell(w, stand[k].slot);
        w.turn(w.self);
    }
    // the keys that go down or come up at sample i of the block, and how many samples there are to the next. whom: who played
    int play(World& w, int from, int i, int most, uint32_t& whom) {
        int next = most;
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k];
            const StruckNotes& q = *s.notes;
            World::Player& p = w.player[s.slot];
            bool moved = false;
            for (;;) {
                const bool lifts = up[k] < q.ups && q.up[up[k]].after <= on[k];
                if (!lifts && on[k] >= q.n) break;
                const int at = (lifts ? q.up[up[k]].at : q.now[on[k]].at) - from - i;
                if (at > 0) { next = std::min(next, at); break; }
                const int note = lifts ? q.up[up[k]++].note : q.now[on[k]++].note;
                if (at < 0 || s.mute || note < 0 || note > 127) continue;
                if (lifts) { p.keys[note >> 5] &= ~(1u << (note & 31)); moved = true; continue; }
                p.note = note; p.keys[note >> 5] |= 1u << (note & 31); moved = true;
                w.turn(s.slot); alone = 0; whom |= 1u << s.slot;
                if (Thing* t = w.thing[s.slot]) t->key(w, note, q.now[on[k] - 1].vel);
            }
            if (moved) tell(w, s.slot);
        }
        return next;
    }
    // is one of its keys down that was not struck at this very sample
    uint32_t holds(const World& w, int from, int i) const {
        uint32_t to = 0;
        for (int k = 0; k < many; ++k) {
            const StruckNotes& q = *stand[k].notes;
            bool now = false;
            for (int j = 0; j < q.n; ++j) now = now || q.now[j].at == from + i;
            if (!now && w.player[stand[k].slot].held()) to |= 1u << stand[k].slot;
        }
        return to;
    }
    // after a block's last sample: as the track has them (more may have been struck in it than it could tell of)
    void settle(World& w) { for (int k = 0; k < many; ++k) if (!stand[k].mute) std::copy_n(stand[k].notes->down, 4, w.player[stand[k].slot].keys); }
    int players() const { return many; }

    // ---- the sound. At the beginning of a step: what can be heard where
    void look(World& w, const RoomIs& room, const Vec* mic, const bool* asks) {
        alone += STEP;
        const float shut = alone < sr ? 1.f : float(s88m::exp(-(alone - sr) / (3 * sr)));
        for (int i = 0; i < w.things; ++i) {
            reach[i] = 0; listens[i] = 0; aloud[i] = top[i] >= LEAST;
            if (!w.put[i].kind) continue;
            const Vec me = w.source(i);
            float most = 0;
            for (int j = 0; j < w.things; ++j) {
                if (j == i || !w.air[j].open) continue;
                const float cm = length(w.source(j) - me), g = Air::level(cm);
                gain[i][j] = g; far[i][j] = w.air[j].delay(cm, sr);
                if (top[j] * g < LEAST) continue;
                reach[i] |= 1u << j; most = std::max(most, top[j] * g);
            }
            if (asks[i] && most * EAR * shut >= LEAST) listens[i] = EAR * shut;
        }
        if (!room.on) return;
        for (int j = 0; j < w.things; ++j) {
            echoes[j] = w.air[j].open && top[j] * WALLS[room.walls].back * 0.2f >= LEAST;
            if (!echoes[j]) continue;
            const Vec q = w.source(j);
            const float x = std::max(room.w * 0.5f, std::fabs(q.x) + 20), y = std::max(room.d * 0.5f, std::fabs(q.y) + 20), h = std::max(room.h, q.z + 20); // (nothing stands behind a wall)
            const Vec from[SIDES] = { { -2 * x - q.x, q.y, q.z }, { 2 * x - q.x, q.y, q.z }, { q.x, -2 * y - q.y, q.z }, { q.x, 2 * y - q.y, q.z }, { q.x, q.y, 2 * h - q.z } };
            for (int k = 0; k < SIDES; ++k) for (int m = 0; m < 2; ++m) {
                const float cm = length(from[k] - mic[m]);
                Ear& e = wall[j][k][m];
                e.to = w.air[j].delay(cm, sr); e.want = Air::level(cm) * WALLS[room.walls].back;
            }
        }
    }
    bool hears(int i) const { return listens[i] > 0; }
    bool still(int i) const { return reach[i] == 0; } // nothing comes to it that anybody would hear
    // what thing i hears, put into where sound is led to it. A step ago at the latest
    void ears(const World& w, int i, float* l, float* r, int n) const {
        float sum[STEP] = {};
        for (int j = 0; j < w.things; ++j) if (reach[i] >> j & 1) {
            const float d = std::max(float(STEP), far[i][j]), g = gain[i][j];
            for (int x = 0; x < n; ++x) sum[x] += g * w.air[j].sample(w.next, d - float(x));
        }
        for (int x = 0; x < n; ++x) { const float v = sum[x] * listens[i], y = v / (1 + std::fabs(v) / FULL); l[x] += y; r[x] += y; }
    }
    // what thing j has just said (Air has it by now): how loud it was, for the next step
    void said(const World& w, int j, int n) {
        const Air& a = w.air[j];
        const uint32_t mask = uint32_t(a.line.size() - 1);
        float t = top[j];
        for (int x = 0; x < n; ++x) t = std::max(std::fabs(a.line[(w.next + uint32_t(x)) & mask]), t * fall);
        top[j] = t < 1e-9f ? 0 : t;
    }
    // the near microphones, into their tracks. at: where in the block; level: the room's
    void near(const World& w, const RoomIs& room, float level, int at, int n) {
        const float want = (room.on ? room.near() : 1) * level;
        if (fresh) nearNow = want;
        float g[STEP];
        for (int x = 0; x < n; ++x) g[x] = nearNow += (want - nearNow) * 0.002f;
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k];
            if (!s.L || !w.air[s.slot].open) continue;
            float sum[STEP] = {};
            Ear& own = ear[s.slot][s.slot];
            own.to = w.air[s.slot].delay(NEAR, sr); own.want = 1;
            if (aloud[s.slot]) take(w, w.air[s.slot], own, sum, n); else own.fresh = true;
            for (int j = 0; j < w.things; ++j) if (reach[s.slot] >> j & 1) {
                Ear& e = ear[s.slot][j];
                e.to = far[s.slot][j]; e.want = gain[s.slot][j] * BESIDE;
                take(w, w.air[j], e, sum, n);
            } else ear[s.slot][j].fresh = true;
            for (int x = 0; x < n; ++x) { const float v = sum[x] * g[x]; if (std::isfinite(v)) { s.L[at + x] += v; s.R[at + x] += v; } }
        }
    }
    // the walls, into the pair; and how much of the pair is wanted
    void walls(const World& w, const RoomIs& room, float* l, float* r, int n) {
        const float want = room.pair();
        if (fresh) pairNow = want;
        float to[2][STEP] = {};
        for (int j = 0; j < w.things; ++j) for (int k = 0; k < SIDES; ++k) for (int m = 0; m < 2; ++m)
            if (echoes[j]) take(w, w.air[j], wall[j][k][m], to[m], n); else wall[j][k][m].fresh = true;
        const float open = float(1 - s88m::exp(-6.2831853 * double(WALLS[room.walls].dull) / sr));
        for (int x = 0; x < n; ++x) {
            pairNow += (want - pairNow) * 0.002f;
            low[0] += (to[0][x] - low[0]) * open; low[1] += (to[1][x] - low[1]) * open;
            l[x] = (l[x] + low[0]) * pairNow; r[x] = (r[x] + low[1]) * pairNow;
        }
        World::settle(low[0]); World::settle(low[1]);
    }
    float pair() const { return pairNow; }
    void done() { fresh = false; }

private:
    // one way that a sound takes: how late, how loud, and where both are going
    struct Ear { float far = 0, gain = 0, to = 0, want = 0; bool fresh = true; };
    static void take(const World& w, const Air& a, Ear& e, float* sum, int n) {
        if (e.fresh) { e.far = e.to; e.gain = e.want; e.fresh = false; }
        for (int x = 0; x < n; ++x) {
            if (e.far != e.to) { e.far += std::clamp((e.to - e.far) * 0.002f, -0.05f, 0.05f); if (std::fabs(e.to - e.far) < 2e-3f) e.far = e.to; }
            if (e.gain != e.want) { e.gain += (e.want - e.gain) * 0.002f; if (std::fabs(e.want - e.gain) < 1e-5f) e.gain = e.want; }
            sum[x] += e.gain * a.sample(w.next + uint32_t(x) + 1, e.far + 1);
        }
    }
    static void tell(World& w, int slot) { w.turn(slot); if (Thing* t = w.thing[slot]) t->held(w, w.player[slot].held()); }

    double sr = 48000;
    float fall = 0.9996f, low[2] = {}, nearNow = 1, pairNow = 1;
    double alone = 0;                 // samples since anybody played
    bool fresh = true;
    int many = 0, on[MOST_THINGS] = {}, up[MOST_THINGS] = {};
    Stand stand[MOST_THINGS];
    float top[MOST_THINGS] = {}, listens[MOST_THINGS] = {}, gain[MOST_THINGS][MOST_THINGS] = {}, far[MOST_THINGS][MOST_THINGS] = {};
    uint32_t reach[MOST_THINGS] = {};
    bool echoes[MOST_THINGS] = {}, aloud[MOST_THINGS] = {};
    Ear ear[MOST_THINGS][MOST_THINGS], wall[MOST_THINGS][SIDES][2];
};

} // namespace tabletop
} // namespace s88
