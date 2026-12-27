// A setting turned by hand (Turning.h): which ones there are, and their way there.
#include "Camshaft.h"
#include "Furnace.h"
#include "Mortar.h"
#include "Sawmill.h"
#include "Turning.h"
#include "Engine.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace {
// a sound's settings that a hand takes slowly, by their names in the song
struct SoundField { const char* name; float PatchVoice::* at; float Track::Base::* base; };
const SoundField SOUND[] = {
    { "cut", &PatchVoice::cut, &Track::Base::cut }, { "res", &PatchVoice::res, &Track::Base::res }, { "drive", &PatchVoice::drive, &Track::Base::drive },
    { "fenv", &PatchVoice::fenv, &Track::Base::fenv }, { "fshape", &PatchVoice::fshape, nullptr }, { "cut2", &PatchVoice::cut2, nullptr },
    { "res2", &PatchVoice::res2, nullptr }, { "fenv2", &PatchVoice::fenv2, nullptr }, { "fshape2", &PatchVoice::fshape2, nullptr },
    { "push", &PatchVoice::push, nullptr }, { "keytrack", &PatchVoice::keytrack, nullptr }, { "width", &PatchVoice::width, nullptr },
    { "level", &PatchVoice::level, nullptr }, { "gain", &PatchVoice::gain, nullptr }, { "age", &PatchVoice::age, nullptr },
};
struct OpField { const char* name; float Op::* at; };
const OpField OPERATOR[] = {
    { "level", &Op::level }, { "pan", &Op::pan }, { "pw", &Op::pw }, { "bend", &Op::bend }, { "detune", &Op::detune }, { "fine", &Op::fine }, { "fb", &Op::fb },
    { "sub", &Op::sub }, { "pos", &Op::pos }, { "posY", &Op::posY }, { "posZ", &Op::posZ }, { "vowel", &Op::vowel }, { "breath", &Op::breath },
};
constexpr int OP_FIELDS = 100; // (an operator's: from here on)

float* eqPlace(EqSettings& q, int c) {
    switch (c) {
    case 1: return &q.low; case 2: return &q.lowF; case 3: return &q.mid; case 4: return &q.midF; case 5: return &q.midQ; case 6: return &q.high;
    case 7: return &q.highF; case 8: return &q.cut; case 9: return &q.mid2; case 10: return &q.mid2F; case 11: return &q.mid2Q; case 12: return &q.top;
    default: return nullptr; // (its switch)
    }
}
float* knobPlace(InsertRow& row, const Song& s, int c, int d) {
    if (!row.has(c) || d < 0 || d >= insertCapacity || knobSteps(row[size_t(c)], s, d)) return nullptr;
    return &row[size_t(c)].p[d];
}
Patch* patchAt(Song& s, const TurnKey& k) {
    if (k.b < 0 || k.b >= s.nTracks) return nullptr;
    Track& tr = s.tracks[size_t(k.b)];
    if (k.c < 0) return &tr.patch;
    return k.c < int(tr.kit.size()) ? &tr.kit[size_t(k.c)] : nullptr;
}
float* basePlace(Song& s, const TurnKey& k) { // (what a perform move is counted from: it moves too)
    const int f = k.field - TURN_SOUND;
    if (f < 0 || f >= int(std::size(SOUND)) || SOUND[f].base == nullptr || k.b < 0 || k.b >= s.nTracks || k.c >= maxPads) return nullptr;
    return &(s.tracks[size_t(k.b)].base[1 + k.c].*SOUND[f].base);
}
} // namespace

int soundField(const std::string& name, bool ofOperator) {
    if (ofOperator) { for (size_t i = 0; i < std::size(OPERATOR); ++i) if (name == OPERATOR[i].name) return TURN_SOUND + OP_FIELDS + int(i); }
    else for (size_t i = 0; i < std::size(SOUND); ++i) if (name == SOUND[i].name) return TURN_SOUND + int(i);
    return -1;
}

float* turnPlace(Song& s, const TurnKey& k) {
    if (k.field >= TURN_SOUND) {
        Patch* p = patchAt(s, k);
        const int f = k.field - TURN_SOUND;
        if (p == nullptr) return nullptr;
        if (f >= OP_FIELDS) return k.d >= 0 && k.d < numOps && size_t(f - OP_FIELDS) < std::size(OPERATOR) ? &(p->ops[size_t(k.d)].*OPERATOR[f - OP_FIELDS].at) : nullptr;
        return size_t(f) < std::size(SOUND) ? &(p->*SOUND[f].at) : nullptr;
    }
    const bool trk = k.b >= 0 && k.b < numTracks, bus = k.b >= 0 && k.b < numBuses, snd = k.c >= 0 && k.c < numBuses;
    Track* const t = trk ? &s.tracks[size_t(k.b)] : nullptr;
    MixBus* const g = bus ? &s.buses[size_t(k.b)] : nullptr;
    switch (k.field) {
    case MIX_MASTER: return &s.master;
    case MIX_CONSOLE_DRIVE: return &s.mix.consoleDrive;
    case MIX_MASTER_EQ: return eqPlace(s.mix.eq, k.c);
    case MIX_GAIN: return &s.mix.gain;
    case MIX_MONO_HZ: return &s.mix.monoHz;
    case MIX_WIDTH: return &s.mix.width;
    case MIX_GLUE: return &s.mix.glue;
    case MIX_TAPE: return &s.mix.tape;
    case MIX_CEILING: return &s.mix.ceiling;
    case MIX_BUS: { BusSettings& b = s.mix.bus; float* const at[8] = { nullptr, &b.thr, &b.ratio, &b.atk, nullptr, &b.make, &b.mix, &b.hp }; return k.c > 0 && k.c < 8 ? at[k.c] : nullptr; } // (its release's 0 is AUTO)
    case MIX_TRK_LEVEL: return t ? &t->level : nullptr;
    case MIX_TRK_PAN: return t ? &t->pan : nullptr;
    case MIX_TRK_DEPTH: return t && t->depth >= 0 ? &t->depth : nullptr; // (one that is not on the stage has no place to move)
    case MIX_BUS_DEPTH: return g && g->depth >= 0 ? &g->depth : nullptr;
    case MIX_STAGE: { float* const at[5] = { &s.stage.size, &s.stage.walls, &s.stage.ear, &s.stage.mix, &s.stage.level }; return s.stage.here && k.c >= 0 && k.c < 5 ? at[k.c] : nullptr; }
    case MIX_TRK_WIDTH: return t ? &t->width : nullptr;
    case MIX_TRK_SEND: return t && snd ? &t->sends[k.c] : nullptr;
    case MIX_TRK_VEC_X: return t ? &t->vecX : nullptr;
    case MIX_TRK_VEC_Y: return t ? &t->vecY : nullptr;
    case MIX_TRK_EQ: return t ? eqPlace(t->eq, k.c) : nullptr;
    case MIX_TRK_INS_MIX: return t && t->inserts.has(k.c) ? &t->inserts[size_t(k.c)].mix : nullptr;
    case MIX_TRK_INS_P: return t ? knobPlace(t->inserts, s, k.c, k.d) : nullptr;
    case MIX_BUS_LEVEL: return g ? &g->level : nullptr;
    case MIX_BUS_PAN: return g ? &g->pan : nullptr;
    case MIX_BUS_VCA: return g ? &g->vca : nullptr;
    case MIX_BUS_EQ: return g ? eqPlace(g->eq, k.c) : nullptr;
    case MIX_BUS_SEND: return g && snd ? &g->sends[k.c] : nullptr;
    case MIX_BUS_INS_MIX: return g && g->inserts.has(k.c) ? &g->inserts[size_t(k.c)].mix : nullptr;
    case MIX_BUS_INS_P: return g ? knobPlace(g->inserts, s, k.c, k.d) : nullptr;
    case MIX_MST_INS_MIX: return s.mix.inserts.has(k.c) ? &s.mix.inserts[size_t(k.c)].mix : nullptr;
    case MIX_MST_INS_P: return knobPlace(s.mix.inserts, s, k.c, k.d);
    default: return nullptr; // (a switch, a list, the tempo, the swing)
    }
}

// ---- what goes in steps. The effects' lists (ui/model.js has the same: tests/turns.test.mjs holds the two together), and
// those that move how late the effect is: every way through the desk is measured again for each of its values
bool knobSteps(int type, int q) {
    if (isLab(type)) return lab::steps(type, q);
    if (type == INS_FURNACE) return furnace::steps(q);
    if (type == INS_MORTAR) return mortar::steps(q);
    if (type == INS_SAWMILL) return sawmill::steps(q);
    if (type == INS_CAMSHAFT) return camshaft::steps(q);
    if (type == INS_SURGICAL) return q >= 80 ? q != 88 : q % 10 == 4 || q % 10 == 9; // (a band's channel and trigger; the page's switches, not its trim)
    unsigned m = 0;
    switch (type) {
    case INS_GATE: case INS_CHOPPER: case INS_AUTOPAN: case INS_SPRING: case INS_ROTARY: case INS_WAH: case INS_RINGMOD: case INS_SPACE: case INS_LOFI:
    case INS_ECHO: case INS_PINGPONG: case INS_TAPEECHO: case INS_MAILECHO: case INS_LAUGH: case INS_CLOUD: case INS_NOTICE: m = 1; break;
    case INS_FILTER: case INS_DEESSER: case INS_TAPE: case INS_FREQSHIFT: case INS_LIMITER: m = 8; break;
    case INS_HARMONIZER: case INS_RESONATOR: case INS_PINGPONG2: case INS_AUTOTALENT: m = 3; break;
    case INS_TREMOLO: case INS_VINYL: case INS_FIRECHO: m = 9; break;
    case INS_WIDER: case INS_EXT_HW: m = 4; break;
    case INS_SPONSOR: m = 5; break;
    case INS_GRANULAR: m = 64; break;
    case INS_AMP: m = 32; break;
    case INS_WEATHER: m = 48; break;
    case INS_PITCHFIX: m = 0x87; break;
    default: break;
    }
    return q >= 0 && q < 32 && (m >> q & 1);
}
bool knobSteps(const InsertSlot& s, const Song& song, int q) {
    if (s.type != INS_USER) return knobSteps(s.type, q);
    if (s.prog < 0 || s.prog >= int(song.micro.size())) return false;
    const mc::Prog& p = song.micro[size_t(s.prog)];
    return q == p.late.k || (q >= 0 && q < mc::NKNOB && (p.steps >> q & 1));
}
// ---- on their way
Turning::Turn* Turning::find(const TurnKey& k) {
    for (int i = 0; i < many; ++i) if (turns[i].k == k) return &turns[i];
    return nullptr;
}

void turnPut(Song& s, const TurnKey& k, float v) {
    float* p = turnPlace(s, k);
    if (p == nullptr) return;
    if (float* b = basePlace(s, k)) *b += v - *p;
    *p = v;
}

void Turning::put(Song& s, const Turn& t, float v) {
    if (t.k.field < TURN_SOUND) { applyMixField(s, t.k.field, t.k.b, t.k.c, t.k.d, v); return; }
    if (float* p = turnPlace(s, t.k)) *p = v;
    if (float* b = basePlace(s, t.k)) *b = t.base + (v - t.to);
}

void Turning::start(Song& s, const TurnKey& k, float was, float to, uint64_t now, double sr) {
    Turn* t = find(k);
    const bool on = t != nullptr; // (it is being turned: this is its next step)
    if (!on) {
        if (std::fabs(to - was) < 1e-9f || many == MOST) return; // (more at once than there are hands: it is there at once)
        t = &turns[many++];
        t->k = k; t->now = was;
    }
    // a first step in 20 ms, as quickly as a click is not heard; the next in the time since the last, and a little: the
    // page's clock is not even, and one that arrived early would stand and start again
    const double since = on ? double(now - t->at) / sr : 0;
    const double secs = on && since < 0.12 ? std::clamp(since * 1.1, 0.012, 0.12) : 0.02;
    t->to = to;
    t->left = std::max(1, int(secs * sr));
    t->at = now;
    if (const float* b = basePlace(s, k)) t->base = *b;
    put(s, *t, t->now);
}

bool Turning::turn(Song& s, const TurnKey& k, float x, uint64_t now, double sr) {
    float* p = turnPlace(s, k);
    if (p == nullptr) return false;
    const float was = *p;
    applyMixField(s, k.field, k.b, k.c, k.d, x); // (as it will be, within its range)
    start(s, k, was, *p, now, sr);
    return true;
}

void Turning::from(Song& s, const TurnKey& k, float was, uint64_t now, double sr) {
    if (const float* p = turnPlace(s, k)) start(s, k, was, *p, now, sr);
}

void Turning::step(Song& s, int n, uint64_t now, double sr) {
    for (int i = 0; i < many;) {
        Turn& t = turns[i];
        if (t.left > 0) {
            t.now = t.left <= n ? t.to : t.now + (t.to - t.now) * (float(n) / float(t.left));
            t.left = std::max(0, t.left - n);
            put(s, t, t.now);
        }
        if (t.left == 0 && double(now - t.at) > 0.12 * sr) { t = turns[--many]; continue; } // (the hand rests: its next step is a first one)
        ++i;
    }
}

void Turning::follow(Song& s, const TurnKey* next, int nexts) {
    for (int i = 0; i < many;) {
        Turn& t = turns[i];
        if (std::find(next, next + nexts, t.k) != next + nexts) { ++i; continue; }
        const float* p = turnPlace(s, t.k);
        if (p == nullptr || std::fabs(*p - t.to) > 1e-4f) { t = turns[--many]; continue; } // (the new one has it elsewhere, or not at all)
        if (const float* b = basePlace(s, t.k)) t.base = *b;
        if (t.left > 0) put(s, t, t.now);
        ++i;
    }
}
} // namespace s88
