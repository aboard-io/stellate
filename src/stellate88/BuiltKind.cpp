// BUILT (Built.h; docs/INSTRUMENT.md 11): the modelled instrument as an operator kind. The descriptions checked and
// priced, the library, the pools, and the kind's three functions over a pooled voice.
#define S88_BUILT_LIB_TEXT
#include "Maths.h"
#include "Built.h"
#include "BowPlayer.h"
#include "Performer.h"
#include "Struck.h"
#include "Touch.h"
#include "BuiltLib.h"
#include "AcousticModels.h"
#include "Drums.h"
#include "Instrument.h"
#include "Kinds.h"
#include "Model.h"
#include "Part.h"
#include "Reckon.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <map>
#include <mutex>
#include <new>
#include <set>

namespace s88 {
namespace built {

// ---------------------------------------------------------------- Physical & drum models embedded inside Neural9
namespace {
struct DrumWrap {
    DrumState st;
    DrumParams dp;
};
static_assert(sizeof(DrumWrap) <= 2048, "DrumWrap fits in PhysSlot::st");

void fillDrumParams(const port::PhysParams& pp, DrumParams& dp) {
    dp.model = pp.id - 19;
    dp.sr = pp.sr > 1000.0 ? pp.sr : 48000.0;
    dp.tune = float(std::clamp(pp.hz / 261.6255653, 0.25, 4.0)); // C4 = 1.0x native pitch
    dp.tone = std::clamp(pp.p1, 0.f, 1.f);
    dp.snap = std::clamp(pp.p2, 0.f, 1.f);
    dp.decay = 0.2f + 1.6f * std::clamp(pp.p3, 0.f, 1.f);
    dp.accent = std::clamp(pp.vel * 0.65f + pp.p4 * 0.55f, 0.f, 1.f);
}

const kind::Model* physModelOf(int id) {
    static const kind::Model* const MODELS[19] = {
        &kind::GRAND_3, &kind::GRAND_3, &kind::GRAND_3, &kind::GRAND_3,
        &kind::GUITAR_NYLON, &kind::GUITAR_STEEL, &kind::GUITAR_ELECTRIC,
        &kind::GUITAR_BASS, &kind::GUITAR_PICKED, &kind::GUITAR_UPRIGHT,
        &kind::BRASS_TRUMPET, &kind::BRASS_FLUGEL, &kind::BRASS_TROMBONE,
        &kind::BRASS_HORN, &kind::BRASS_TUBA,
        &kind::SAX_SOPRANO, &kind::SAX_ALTO, &kind::SAX_TENOR, &kind::SAX_BARITONE,
    };
    switch (id) { // (the struck keyboards and bars: StruckKeys.h)
    case 43: return &kind::STRUCK_TINE;
    case 44: return &kind::STRUCK_REED;
    case 45: return &kind::STRUCK_CLAVINET;
    case 53: return &kind::STRUCK_MARIMBA;
    case 54: return &kind::STRUCK_VIBES;
    case 55: return &kind::STRUCK_HARPSICHORD;
    case 56: return &kind::STRUCK_CHIMES;
    case 57: return &kind::STRUCK_KALIMBA;
    case 58: return &kind::GUITAR_HARP;
    case 59: return &kind::GUITAR_KOTO;
    case 60: return &kind::GUITAR_SITAR;
    case 61: return &kind::SECTION_MODELS[4];
    case 62: return &kind::BELL;
    case 63: return &kind::BONGO;
    default: break;
    }
    return (id >= 0 && id < 19) ? MODELS[id] : nullptr;
}
void fillPhysCtl(const port::PhysParams& pp, Op& op, kind::Ctl& c, int n) {
    const int note = std::clamp(int(std::lround(69.0 + 12.0 * s88m::log2(std::max(pp.hz, 20.0) / 440.0))), 21, 108);
    op = Op {};
    c = kind::Ctl {};
    c.op = &op;
    c.hz = pp.hz;
    c.sr = pp.sr > 1000.0 ? pp.sr : 48000.0;
    c.bpm = 120.0;
    c.n = n;
    c.note = note;
    c.vel = std::clamp(pp.vel, 0.05f, 1.0f);
    c.held = pp.held;
    c.seed = pp.seed ? pp.seed : (uint32_t(note) * 2654435761u | 1u);
    if (pp.variation > 0 && pp.id >= 49 && pp.id <= 51) {
        op.type = OP_PHYS;
        c.dice = c.seed;
        c.clock = pp.age;
        c.loose = c.player = pp.variation;
        if (pp.id == 49) {
            op.wave = 9;
            c.pos = pp.p1; c.posY = pp.p2; c.posZ = pp.p5;
            c.handling = pp.p4;
            c.bowMotion = 1 + .12f * bow::restless(c.seed, 3 * pp.age);
            c.hz *= s88m::exp2(.45 * bow::rocking(0, c.vel, c.seed, pp.age, float(pp.age), pp.p3, 0) / 1200);
        } else {
            op.wave = kind::PHYS_SECTIONS + (pp.id == 50 ? 2 : 0);
            // Keep the seating and tuning of a desk between strokes.
            c.dice = uint32_t(note) * 2654435761u | 1u;
            c.pos = pp.p1; c.posY = pp.p2; c.posZ = pp.p5;
            op.cons = 100; op.detune = 2; op.damp = pp.p3 * 100;
            c.grip = .7f + pp.p4;
        }
    } else if (pp.id >= 0 && pp.id <= 3) {
        op.type = OP_PIANO; op.wave = 0; c.soft = pp.id == 1 ? 1.f : 0.f; op.vel = 0; op.dens = 50; op.detune = 12;
        c.pos = pp.p1; c.posY = pp.p2; c.posZ = pp.p5;
        op.damp = pp.p3 * 100.f; op.snap = pp.p4 * 100.f; op.sub = (1.f - pp.p6) * 100.f;
    } else if (pp.id >= 61) {
        op.type = OP_PHYS; op.wave = pp.id == 61 ? kind::PHYS_PIZZ : pp.id == 62 ? 3 : 17;
        c.pos = pp.p1; c.posY = pp.p2; c.posZ = pp.p5;
        op.damp = pp.p3 * 100.f; op.snap = pp.p4 * 100.f; op.cons = 100;
        if (pp.id == 61 && pp.variation > 0) {
            c.seed = uint32_t(note) * 2654435761u | 1u;
            // A small change in bite, keeping the pluck point clear of
            // the phase reversal where the other strings cancel it.
            c.pos += .024f * bow::restless(pp.seed, 0);
        }
        op.dens = 50; op.detune = 12 - 8 * pp.variation; op.breath = pp.p6 * 100.f;
    } else if ((pp.id >= 4 && pp.id <= 9) || (pp.id >= 58 && pp.id <= 60)) {
        c.doubleCourse = pp.id == 5 && pp.variation > 0;
        c.player = c.loose = pp.variation;
        c.dice = c.seed;
        if (c.doubleCourse) c.seed = uint32_t(note) * 2654435761u | 1u;
        static constexpr int plucks[] = {6, 12, 9};
        op.type = OP_GUITAR; op.wave = pp.id >= 58 ? plucks[pp.id - 58] : pp.id - 4; op.vel = 0; op.dens = 50;
        c.pos = pp.p1; c.posY = pp.p2; c.posZ = pp.p5;
        op.damp = pp.p3 * 100.f; op.snap = pp.p4 * 100.f; op.cons = pp.p6 * 100.f;
    } else if (pp.id >= 10 && pp.id <= 14) {
        op.type = OP_BRASS; op.wave = pp.id - 10;
        c.pos = 0.44f + 0.56f * pp.p1; c.posY = pp.p2;
        if (pp.id == 13 && pp.variation > 0) {
            c.touch = pp.variation;
            // Keep the upper slots centred, without a half valve or lip bend.
            c.posY = .5f;
            c.dice = c.seed;
            c.sectionRate = true;
            op.sub = 67; // lead and two other horns
            c.seed = uint32_t(note) * 2654435761u | 1u;
        }
        if (pp.id == 10 && pp.variation > 0 && note >= 72) {
            c.posY = .5f;
            c.pos = std::min(.72f, c.pos);
        }
        // Half-valve mixes the adjacent fingering into every note.
        c.posZ = pp.variation > 0 ? 0.f : 0.5f;
        op.damp = pp.p3 * 100.f; op.cons = pp.p4 * 100.f; op.snap = pp.p5 * 100.f; op.breath = pp.p6 * 100.f;
    } else if (pp.id >= 43 && pp.id <= 45) { // (what each knob did to the voices these replaced: bell, bark, decay, click, tone, tremolo)
        op.type = OP_STRUCK; op.vel = 0; op.wave = pp.id == 45 ? 3 : pp.id - 43;
        c.pos = pp.p1; c.posZ = pp.p2; c.posY = pp.p5;
        op.damp = pp.p3 * 100.f; op.snap = pp.p4 * 100.f; op.cons = pp.id == 45 ? 0.f : pp.p6 * 100.f;
    } else if (pp.id >= 53 && pp.id <= 57) {
        if (pp.variation > 0) {
            c.tunedBars = true;
            c.touch = c.loose = pp.variation;
            c.dice = c.seed;
            if (pp.id == 56) {
                c.seed = uint32_t(note) * 2654435761u | 1u;
                c.loose *= .3f;
                c.pairs = .08f; // slightly split bending modes
            }
        }
        static constexpr int struckKeys[] = {6, 7, 4, 12, 14};
        op.type = OP_STRUCK; op.vel = 0; op.wave = struckKeys[pp.id - 53];
        c.pos = pp.p5; c.posY = pp.p1; c.posZ = pp.p2;
        op.damp = pp.p3 * 100.f; op.snap = pp.p4 * 100.f; op.cons = pp.id == 54 ? pp.p6 * 100.f : 0.f;
    } else {
        op.type = OP_WIND; op.wave = pp.id - 15;
        // Below the tenor's bottom Bb use the next bore in the family.
        if (pp.id == 17 && pp.variation > 0 && note < 44) op.wave = 3;
        c.pos = 0.44f + 0.54f * pp.p1; c.posY = pp.p2; c.posZ = pp.p5;
        op.damp = pp.p3 * 100.f; op.cons = pp.p4 * 100.f; op.breath = pp.p6 * 45.f; op.snap = pp.p6 * 25.f;
    }
    c.wave = op.wave;
}
// The acoustic kit (31 to 42) as struck instruments (Struck.h): the skins 8 to 19. One not fitted yet (the brushes: no
// recording of them) keeps its old voice, AcousticDrumVoice
const struck::Skin* kitSkin(int id) {
    if (id < 31 || id > 42) return nullptr;
    const struck::Skin& s = struck::skinOf(8 + id - 31);
    return s.nStroke > 0 && (s.nMode > 0 || s.band[0][8] < 0) ? &s : nullptr;
}
// where each kit pad's dials sit in the kits that ship: there the skin plays as it was recorded
constexpr float KIT_AT[12][5] = { // the place, the wires, the ring, the stick, the brightness
    { .283f, .094f, .52f, .58f, .48f }, { .331f, .110f, .56f, .64f, .54f }, { .331f, .535f, .46f, .64f, .60f },
    { .362f, .583f, .54f, .68f, .64f }, { .457f, .646f, .62f, .32f, .52f }, { .346f, .063f, .56f, .48f, .52f },
    { .315f, .079f, .64f, .52f, .46f }, { .535f, 0.f, .32f, .86f, .62f }, { .283f, .236f, .24f, .62f, .64f },
    { .362f, .378f, .68f, .54f, .66f }, { .378f, .409f, .78f, .72f, .60f }, { .488f, .567f, .86f, .64f, .68f },
};
struck::Play kitPlay(const port::PhysParams& pp) {
    const float* at = KIT_AT[std::clamp(pp.id - 31, 0, 11)];
    struck::Play p;
    p.sr = pp.sr > 1000 ? pp.sr : 48000; p.tune = std::clamp(pp.hz / 261.6255653, .35, 3.);
    p.vel = std::clamp(pp.vel, .03f, 1.f);
    p.place = std::clamp(.5f - .8f * (pp.p1 - at[0]), 0.f, 1.f);      // (the old dial: the middle to the edge)
    p.noise = std::clamp(.5f + .6f * (pp.p2 - at[1]), 0.f, 1.f);      // (the wires)
    p.damp = std::clamp(.5f - .7f * (pp.p3 - at[2]), 0.f, 1.f);
    p.hard = std::clamp(.5f + .6f * (pp.p4 - at[3]) + .35f * (pp.p5 - at[4]), 0.f, 1.f);
    p.held = pp.held; p.seed = uint32_t(pp.id * 7919) + uint32_t(pp.vel * 100000);
    return p;
}
// Physical circular Bessel membrane drum voice (port::Drum + port::Mallet from PortNet.h), zero-alloc inside PhysSlot::buf.
// Replaces the AcousticDrumVoice fallback for BRUSH SNARE (id 35) and provides direct physical drum-head profiles for id 64..74
// (kick, snare, brush-snare, rack-tom, floor-tom, conga, bongo, frame-drum, surdo, taiko, timbale; skin 29 TOM is untouched).
struct BesselDrumMeta {
    port::Drum* drum = nullptr;
    port::Mallet* mallet = nullptr;
    // Fixed simulation clock keeps contact, bend and the seeded brush identical across devices.
    static constexpr double sr = 48000;
    double age = 0, envGain = 1.0, step = 1, phase = 9;
    double history[16] {};
    float vel = 0.8f;
    bool brush = false;
    bool done = false;
    float quietSec = 0.f;
};
static_assert(sizeof(BesselDrumMeta) <= 2048, "BesselDrumMeta fits in PhysSlot::st");
static_assert(sizeof(port::Drum) + sizeof(port::Mallet) + 32 <= sizeof(port::PhysSlot::buf),
              "port::Drum + port::Mallet fit in PhysSlot::buf");

inline const port::DrumHeadProfile* besselProfileForId(int id) {
    if (id == 35) return port::drumHeadProfileById(35);
    int n = 0;
    const port::DrumHeadProfile* list = port::drumHeadProfiles(n);
    if (id >= 64 && id < 64 + n) return &list[id - 64];
    return nullptr;
}
inline bool isBesselDrumId(int id) { return besselProfileForId(id) != nullptr; }

inline void besselDrumPlace(port::PhysSlot& slot, BesselDrumMeta& meta) {
    uintptr_t base = reinterpret_cast<uintptr_t>(slot.buf);
    base = (base + 15u) & ~uintptr_t(15u);
    meta.drum = reinterpret_cast<port::Drum*>(base);
    uintptr_t mbase = (base + sizeof(port::Drum) + 15u) & ~uintptr_t(15u);
    meta.mallet = reinterpret_cast<port::Mallet*>(mbase);
}

void besselDrumConfigure(BesselDrumMeta& meta, const port::PhysParams& pp, const port::DrumHeadProfile& prof) {
    port::Drum& d = *meta.drum;
    d.r0 = std::clamp(double(pp.p1), 0.0, 0.92);
    if (prof.snareGain > 0) d.snareGain = prof.snareGain * (0.25 + 1.25 * std::clamp(double(pp.p2), 0.0, 1.0));
    // The soft brush excites more wires near the hoop as the head gets louder.
    if (prof.brush) d.snareGain *= 0.6 + 0.9 * d.r0;
    const double ring = 0.45 + 1.35 * std::clamp(double(pp.p3), 0.0, 1.0);
    d.b1 = prof.b1 / ring;
    d.snareTau = prof.snareTau * ring;
    d.snareHz = prof.snareHz * (0.65 + 0.75 * std::clamp(double(pp.p5), 0.0, 1.0));
    d.shellGain = prof.shellGain * (0.4 + 0.9 * std::clamp(double(pp.p6), 0.0, 1.0));
    d.rimGain = prof.rimGain * (0.5 + 0.9 * std::clamp(double(pp.p4), 0.0, 1.0));
}

void besselDrumStart(port::PhysSlot& slot, const port::PhysParams& pp, const port::DrumHeadProfile& prof) {
    std::memset(slot.st, 0, sizeof slot.st);
    auto* meta = new (slot.st) BesselDrumMeta {};
    besselDrumPlace(slot, *meta);
    new (meta->drum) port::Drum();
    new (meta->mallet) port::Mallet();
    meta->step = meta->sr / (pp.sr > 1000.0 ? pp.sr : 48000.0);
    meta->vel = std::clamp(pp.vel, 0.03f, 1.0f);
    meta->brush = prof.brush;
    port::Drum& d = *meta->drum;
    port::Mallet& m = *meta->mallet;
    d.applyProfile(prof);
    // The brush bed supplies the highs. Keep the nine lowest membrane modes.
    if (prof.brush) d.maxRatio = 3.6;
    besselDrumConfigure(*meta, pp, prof);
    const double hz = pp.hz > 15.0 ? std::clamp(pp.hz * (prof.f01 / 261.6255653), 24.0, 1200.0) : prof.f01;
    d.prepare(meta->sr);
    d.tune(hz, port::End::Open);
    d.triggerStrike(meta->vel, uint32_t(pp.id * 7919 + int(hz * 13.0) + int(meta->vel * 997.0)) | 1u);
    m.M = prof.malletM;
    m.baseK = prof.malletK * (0.45 + 1.45 * std::clamp(double(pp.p4), 0.0, 1.0));
    m.K = m.baseK;
    m.p = prof.malletP;
    m.vmax = prof.malletVmax;
    m.hardTilt = prof.brush ? 0.25 : 0.75;
    m.prepare(meta->sr);
    m.on(meta->vel);
    meta->envGain = prof.brush ? 0.42 : 0.34;
    meta->age = 0;
    meta->quietSec = 0;
    meta->done = false;
    slot.activeId = pp.id;
    slot.alive = true;
}

void besselDrumBlock(port::PhysSlot& slot, const port::PhysParams& pp, const port::DrumHeadProfile& prof) {
    BesselDrumMeta* meta = reinterpret_cast<BesselDrumMeta*>(slot.st);
    if (!meta->drum) return;
    besselDrumConfigure(*meta, pp, prof);
}

inline float headStep(BesselDrumMeta* meta) {
    if (!meta->drum || !meta->mallet || meta->done) return 0.f;
    port::Drum& d = *meta->drum;
    port::Mallet& m = *meta->mallet;
    const port::Drive drv = d.drive();
    double F = 0;
    if (!m.detached()) F = m.solve(drv);
    d.commit(F);
    const double y = d.out() * meta->envGain;
    const double dt = 1.0 / meta->sr;
    meta->age += dt;
    if (std::fabs(y) < 1e-4 && d.snEnv < 1e-4 && meta->age > 0.08) {
        meta->quietSec += float(dt);
        if (meta->quietSec > 0.04f) meta->done = true;
    } else {
        meta->quietSec = 0;
    }
    const float out = float(s88m::tanh(y));
    return std::isfinite(out) && std::fabs(out) > 1e-30f ? out : 0.f;
}

float besselDrumTick(port::PhysSlot& slot) {
    auto* meta = reinterpret_cast<BesselDrumMeta*>(slot.st);
    if (meta->step == 1) return headStep(meta);
    while (meta->phase >= 1) {
        std::move(meta->history + 1, meta->history + 16, meta->history);
        meta->history[15] = headStep(meta);
        meta->phase -= 1;
    }
    const int phase = int(meta->phase * 128 + .5);
    meta->phase += meta->step;
    // Cardinal samples are exact. Avoid leaking rounding noise from sinc(k)
    // into the attack at the original sample times.
    if (phase == 0 || phase == 128) return float(meta->history[phase == 0 ? 7 : 8]);
    const auto& coeff = port::headDelay[phase];
    double y = 0;
    for (int i = 0; i < 16; ++i) y += coeff[i] * meta->history[i];
    return std::fabs(y) < 1e-30 ? 0.f : float(y);
}

bool besselDrumDone(const port::PhysSlot& slot) {
    return reinterpret_cast<const BesselDrumMeta*>(slot.st)->done;
}

void physStart(port::PhysSlot& slot, const port::PhysParams& pp) {
    slot.model = physModelOf(pp.id);
    if (pp.variation > 0) {
        // Keep legacy oscillator programs intact on saved patches.
        switch (pp.id) {
        case 49: slot.model = &kind::VIOLIN; break;
        case 50: slot.model = &kind::SECTION_MODELS[2]; break;
        case 51: slot.model = &kind::SECTION_MODELS[0]; break;
        case 17:
            if (pp.hz < 440 * s88m::exp2((43.5 - 69) / 12)) slot.model = &kind::SAX_BARITONE;
            break;
        }
    }
    if (const port::DrumHeadProfile* prof = besselProfileForId(pp.id)) {
        besselDrumStart(slot, pp, *prof);
        return;
    }
    if (const struck::Skin* s = kitSkin(pp.id)) {
        struck::start(slot.buf, *s, kitPlay(pp));
        slot.activeId = pp.id;
        slot.alive = true;
        return;
    }
    if (pp.id >= 31 && pp.id <= 42) {
        std::memset(slot.st, 0, sizeof slot.st);
        reinterpret_cast<acoustic::AcousticDrumVoice*>(slot.st)->start(pp);
        slot.activeId = pp.id;
        slot.alive = true;
        return;
    }
    if (pp.id >= 46 && pp.id <= 48) {
        std::memset(slot.st, 0, sizeof slot.st);
        reinterpret_cast<acoustic::AcousticOrganVoice*>(slot.st)->start(pp);
        slot.activeId = pp.id;
        slot.alive = true;
        return;
    }
    if (!slot.model && pp.id >= 49 && pp.id <= 51) {
        std::memset(slot.st, 0, sizeof slot.st);
        reinterpret_cast<acoustic::AcousticBowedVoice*>(slot.st)->start(pp);
        slot.activeId = pp.id;
        slot.alive = true;
        return;
    }
    if (pp.id == 52) {
        std::memset(slot.st, 0, sizeof slot.st);
        reinterpret_cast<acoustic::AcousticFluteMalletVoice*>(slot.st)->start(pp);
        slot.activeId = pp.id;
        slot.alive = true;
        return;
    }
    if (pp.id >= 19 && pp.id <= 30) {
        std::memset(slot.st, 0, sizeof slot.st);
        DrumWrap* w = reinterpret_cast<DrumWrap*>(slot.st);
        *w = DrumWrap {};
        fillDrumParams(pp, w->dp);
        const uint32_t seed = uint32_t(pp.id * 7919 + int(pp.hz) * 131) | 1u;
        w->st.start(seed);
        slot.activeId = pp.id;
        slot.alive = true;
        return;
    }
    const kind::Model* m = slot.model;
    if (!m) { slot.alive = false; slot.activeId = -1; return; }
    std::memset(slot.buf, 0, sizeof slot.buf);
    std::memset(slot.st, 0, sizeof slot.st);
    Op op; kind::Ctl c;
    fillPhysCtl(pp, op, c, 0);
    m->start({ slot.buf, slot.st }, c);
    slot.activeId = pp.id;
    slot.alive = true;
}
void physBlock(port::PhysSlot& slot, const port::PhysParams& pp, int n) {
    if (!slot.alive || slot.activeId != pp.id) return;
    if (const port::DrumHeadProfile* prof = besselProfileForId(slot.activeId)) { besselDrumBlock(slot, pp, *prof); return; }
    if (const struck::Skin* s = kitSkin(slot.activeId)) { struck::control(slot.buf, *s, kitPlay(pp)); return; }
    if (slot.activeId >= 31 && slot.activeId <= 42) { reinterpret_cast<acoustic::AcousticDrumVoice*>(slot.st)->block(pp, n); return; }
    if (slot.activeId >= 46 && slot.activeId <= 48) { reinterpret_cast<acoustic::AcousticOrganVoice*>(slot.st)->block(pp, n); return; }
    if (!slot.model && slot.activeId >= 49 && slot.activeId <= 51) { reinterpret_cast<acoustic::AcousticBowedVoice*>(slot.st)->block(pp, n); return; }
    if (slot.activeId == 52) { reinterpret_cast<acoustic::AcousticFluteMalletVoice*>(slot.st)->block(pp, n); return; }
    if (slot.activeId >= 19 && slot.activeId <= 30) {
        DrumWrap* w = reinterpret_cast<DrumWrap*>(slot.st);
        fillDrumParams(pp, w->dp);
        return;
    }
    const kind::Model* m = slot.model;
    if (!m || !m->block) return;
    Op op; kind::Ctl c;
    fillPhysCtl(pp, op, c, n);
    m->block({ slot.buf, slot.st }, c);
}
float physTick(port::PhysSlot& slot) {
    if (!slot.alive) return 0.f;
    if (isBesselDrumId(slot.activeId)) return besselDrumTick(slot);
    if (kitSkin(slot.activeId)) return struck::tick(slot.buf);
    if (slot.activeId >= 31 && slot.activeId <= 42) { const float y = reinterpret_cast<acoustic::AcousticDrumVoice*>(slot.st)->tick(); return std::isfinite(y) ? kind::clip(y, -4.f, 4.f) : 0.f; }
    if (slot.activeId >= 46 && slot.activeId <= 48) { const float y = reinterpret_cast<acoustic::AcousticOrganVoice*>(slot.st)->tick(); return std::isfinite(y) ? kind::clip(y, -4.f, 4.f) : 0.f; }
    if (!slot.model && slot.activeId >= 49 && slot.activeId <= 51) { const float y = reinterpret_cast<acoustic::AcousticBowedVoice*>(slot.st)->tick(); return std::isfinite(y) ? kind::clip(y, -4.f, 4.f) : 0.f; }
    if (slot.activeId == 52) { const float y = reinterpret_cast<acoustic::AcousticFluteMalletVoice*>(slot.st)->tick(); return std::isfinite(y) ? kind::clip(y, -4.f, 4.f) : 0.f; }
    if (slot.activeId >= 19 && slot.activeId <= 30) {
        DrumWrap* w = reinterpret_cast<DrumWrap*>(slot.st);
        const float y = drumSample(w->st, w->dp, 0.f);
        return std::isfinite(y) ? kind::clip(y, -4.f, 4.f) : 0.f;
    }
    const kind::Model* m = slot.model;
    if (!m || !m->tick) return 0.f;
    const float y = m->tick({ slot.buf, slot.st }, 0.f);
    return std::isfinite(y) ? kind::clip(y, -4.f, 4.f) : 0.f;
}
bool physDone(port::PhysSlot& slot) {
    if (!slot.alive) return true;
    if (isBesselDrumId(slot.activeId)) return besselDrumDone(slot);
    if (kitSkin(slot.activeId)) return struck::done(slot.buf);
    if (slot.activeId >= 31 && slot.activeId <= 42) return reinterpret_cast<const acoustic::AcousticDrumVoice*>(slot.st)->done;
    if (slot.activeId >= 46 && slot.activeId <= 48) return reinterpret_cast<const acoustic::AcousticOrganVoice*>(slot.st)->done;
    if (!slot.model && slot.activeId >= 49 && slot.activeId <= 51) return reinterpret_cast<const acoustic::AcousticBowedVoice*>(slot.st)->done;
    if (slot.activeId == 52) return reinterpret_cast<const acoustic::AcousticFluteMalletVoice*>(slot.st)->done;
    if (slot.activeId >= 19 && slot.activeId <= 30) {
        const DrumWrap* w = reinterpret_cast<const DrumWrap*>(slot.st);
        return w->st.done;
    }
    const kind::Model* m = slot.model;
    if (!m) return true;
    return m->done ? m->done({ slot.buf, slot.st }) : false;
}
void registerPhysBridge() {
    port::PhysBridge& b = port::physBridge();
    b.start = physStart;
    b.block = physBlock;
    b.tick = physTick;
    b.done = physDone;
}
} // namespace

double estimateNs(const inst::Instrument& I) { return inst::estimateNs(I); }

Checked check(const std::string& json) {
    static std::mutex mu;
    static std::map<std::string, Checked> seen;
    const std::lock_guard<std::mutex> lock(mu);
    const auto it = seen.find(json);
    if (it != seen.end()) return it->second;
    if (seen.size() > 64) seen.clear(); // (a user trying script after script: the ones before let go; pools keep theirs)
    Checked c;
    auto I = std::make_shared<inst::Instrument>();
    std::string err;
    if (json.empty()) c.error = "No instrument";
    else if (!inst::Instrument::load(json, *I, &err)) c.error = "The instrument cannot be built: " + err + ".";
    else {
        c.ns = inst::estimateNs(*I);
        c.slots = int(std::ceil(c.ns / 10));
        if (c.slots > maxSlots)
            c.error = "The instrument is too heavy: about " + std::to_string(c.slots) + " slots a voice, and a voice may take " + std::to_string(maxSlots) + ".";
        else c.inst = I;
    }
    return seen.emplace(json, std::move(c)).first->second;
}

int libraryCount() { return int(sizeof(LIB) / sizeof(LIB[0])); }
const char* libraryJson(int i) { return LIB[i < 0 ? 0 : i >= libraryCount() ? libraryCount() - 1 : i]; }
const std::string& descOf(const std::string& own, int wave) {
    static std::vector<std::string> lib;
    static std::once_flag once;
    std::call_once(once, [] { for (int i = 0; i < libraryCount(); ++i) lib.emplace_back(LIB[i]); });
    if (!own.empty()) return own;
    return lib[size_t(wave < 0 ? 0 : wave >= libraryCount() ? libraryCount() - 1 : wave)];
}

// ---------------------------------------------------------------- the pools
Bank::~Bank() { for (auto* v : voice) delete v; }

void Bank::add(inst::Voice* v) {
    const int i = made++;
    voice[i] = v;
    free.fetch_or(uint64_t(1) << i, std::memory_order_release);
}

std::shared_ptr<Pool> roomVoice(const std::string& key, double sr) {
    const Checked& c = check(key);
    if (!c.inst || !Need(size_t(700 * sr / 48000) * heap::KB, 200 * heap::KB).fits()) return {};
    auto pool = std::make_shared<Pool>();
    pool->inst = c.inst;
    pool->key = key;
    pool->sr = sr;
    pool->slots = c.slots;
    pool->bank = std::make_shared<Bank>();
    pool->bank->add(new inst::Voice(*c.inst, sr));
    return pool;
}

Slot* Pool::claim(const void* owner, uint64_t now) {
    Slot* best = nullptr;
    // Bounded even if a worker returns and immediately reclaims a voice.
    // Nobody reads another track's owner, generation or choke state.
    uint64_t candidates = bank->free.load(std::memory_order_relaxed);
    while (candidates) {
        const int i = __builtin_ctzll(candidates);
        const uint64_t bit = uint64_t(1) << i;
        if (bank->free.fetch_and(~bit, std::memory_order_acquire) & bit) {
            best = &slot[i];
            best->v = bank->voice[i];
            break;
        }
        candidates &= ~bit;
    }
    if (!best) {
        const auto still = [now](const Slot& s) { return now > s.used + 512; };
        for (Slot& s : slot) if (s.owner &&
            (!best || (still(s) != still(*best) ? still(s) : s.taken < best->taken))) best = &s;
        if (!best) return nullptr;
    }
    playing.fetch_add(1, std::memory_order_relaxed);
    best->chokeGroup = 0;
    best->choke = false;
    best->owner = owner;
    best->gen++;
    best->used = best->taken = now;
    return best;
}

namespace {
// the voices a song may ask of an instrument at once, as the engine hands them out (Engine::noteOn): a drum's pad has one,
// a track that is not POLY has one, a sound of so many circuits that many, any other the track's all (and the layers as many
// again); each as often as one sound has the instrument in it. And those that a new note has pushed out, while they fade
int voicesWanted(const Track& tr, const std::string& key) {
    int most = 0; // (in one sound)
    const auto in = [&](const Patch& p) {
        int n = 0;
        for (const Op& o : p.ops) if (o.type == OP_BUILT && descOf(o.inst, o.wave) == key) ++n;
        most = std::max(most, n);
        return n;
    };
    int notes = 0, layers = 0;
    if (tr.mode == MODE_DRUMS) {
        int pads[maxPads] = {}; // (another kit's pad takes the voice of this one's)
        const auto kit = [&](const std::vector<Patch>& k) { for (size_t p = 0; p < k.size() && p < size_t(maxPads); ++p) pads[p] = std::max(pads[p], in(k[p])); };
        kit(tr.kit);
        for (const auto& sd : tr.sounds) kit(sd.kit);
        for (int n : pads) notes += n;
    } else {
        const auto sound = [&](const Patch& p) { notes = std::max(notes, in(p) * (tr.mode != MODE_POLY ? 1 : p.voices > 0 ? p.voices : numVoices)); };
        sound(tr.patch);
        for (const auto& sd : tr.sounds) sound(sd.patch);
    }
    for (const auto& l : tr.layers) layers = std::max(layers, in(l.patch) * numVoices);
    for (const auto& sd : tr.sounds) for (const auto& l : sd.layers) layers = std::max(layers, in(l.patch) * numVoices);
    return std::min(maxVoices, notes + layers + most * numGhosts);
}
} // namespace

void Registry::provision(Song& s, double sr, uint64_t clock) {
    // Shared by every instance. Never rewrite callbacks while another
    // worker is provisioning a song or a voice is playing.
    static std::once_flag registered;
    std::call_once(registered, registerPhysBridge);
    std::vector<Pool*> wanted;
    std::map<Bank*, int> demand;
    auto each = [&](auto&& fn) {
        for (int t = 0; t < s.nTracks && t < numTracks; ++t) {
            Track& tr = s.tracks[size_t(t)];
            auto patch = [&](Patch& p) { for (Op& o : p.ops) if (o.type == OP_BUILT) fn(o, t); };
            patch(tr.patch);
            for (Patch& p : tr.kit) patch(p);
            for (auto& sd : tr.sounds) { patch(sd.patch); for (Patch& p : sd.kit) patch(p); for (auto& l : sd.layers) patch(l.patch); }
            for (auto& l : tr.layers) patch(l.patch);
        }
    };
    silent.clear(); fewer = false; lacked = 0;
    if (ONE_THREAD && !heap::fits(poolsSpare)) { // (little is left: a pool of an instrument no longer in a song waits for nothing once it is quiet)
        std::set<std::pair<int, std::string>> keys;
        each([&](Op& o, int t) { keys.emplace(t, descOf(o.inst, o.wave)); });
        pools.erase(std::remove_if(pools.begin(), pools.end(), [&](const std::shared_ptr<Pool>& p) { return p.use_count() == 1 && !p->playing.load(std::memory_order_acquire) && !keys.count({p->track, p->key}) && p->used.load(std::memory_order_relaxed) + 4096 < clock; }), pools.end());
    }
    each([&](Op& o, int t) {
        o.built.reset();
        o.builtVoxMask = 0;
        const std::string& key = descOf(o.inst, o.wave);
        const Checked& c = check(key);
        o.builtSlots = c.slots > 0 ? c.slots : OP_COST[OP_BUILT];
        if (!c.inst) return; // (refused: it plays nothing; design.instrument said why)
        for (const auto& pt : c.inst->parts) {
            if (pt.kind != "ddsp") continue;
            for (const auto& kv : pt.set) {
                if (kv.first == "coreA" && int(std::lround(kv.second)) == 7) o.builtVoxMask |= 1;
                if (kv.first == "coreB" && int(std::lround(kv.second)) == 7) o.builtVoxMask |= 2;
            }
        }
        std::shared_ptr<Pool> pool;
        for (auto& p : pools) if (p->track == t && p->sr == sr && p->key == key) { pool = p; break; }
        if (!pool) {
            pool = std::make_shared<Pool>();
            pool->track = t; pool->inst = c.inst; pool->key = key; pool->sr = sr; pool->slots = c.slots;
            for (const auto& p : pools) if (p->sr == sr && p->key == key) { pool->bank = p->bank; break; }
            if (!pool->bank) pool->bank = std::make_shared<Bank>();
            pools.push_back(pool);
        }
        o.built = pool;
        if (std::find(wanted.begin(), wanted.end(), pool.get()) != wanted.end()) return;
        auto& bank = *pool->bank;
        auto& want = demand[&bank];
        const int prior = want;
        want = std::min(maxVoices, want + std::max(1, voicesWanted(s.tracks[size_t(t)], key)));
        while (bank.made < want) {
            const size_t bytes = bank.each ? bank.each : size_t(700 * sr / 48000) * heap::KB;
            if (!Need(bytes, 200 * heap::KB).fits()) {
                if (!bank.made) silent.push_back(t); else fewer = true;
                lacked += size_t(want - std::max(prior, bank.made)) * (bytes + bytes / 16);
                break;
            }
            const size_t before = bank.each ? 0 : heap::used();
            bank.add(new inst::Voice(*pool->inst, sr));
            if (!bank.each) bank.each = heap::used() - before;
        }
        wanted.push_back(pool.get());
    });
    // a pool no song holds (only this list does) and no note has played for two seconds (a note from a song before
    // may still be sounding on it): let go
    const auto now = std::chrono::steady_clock::now();
    for (size_t i = 0; i < pools.size();) {
        Pool& p = *pools[i];
        const uint64_t u = p.used.load(std::memory_order_relaxed);
        if (u != p.seenUsed) { p.seenUsed = u; p.seenAt = now; }
        const bool held = std::find(wanted.begin(), wanted.end(), &p) != wanted.end() || pools[i].use_count() > 1;
        if (held) p.seenAt = now;
        if (!held && !p.playing.load(std::memory_order_acquire) && now - p.seenAt > std::chrono::seconds(2)) pools.erase(pools.begin() + long(i));
        else ++i;
    }
}

bool Registry::others(uint64_t clock) {
    const auto loose = [](const std::shared_ptr<Pool>& p) { return p.use_count() == 1; };
    pools.erase(std::remove_if(pools.begin(), pools.end(), [&](const std::shared_ptr<Pool>& p) { return loose(p) && !p->playing.load(std::memory_order_acquire) && p->used.load(std::memory_order_relaxed) + 4096 < clock; }), pools.end());
    return std::any_of(pools.begin(), pools.end(), loose);
}

} // namespace built

// ---------------------------------------------------------------- the kind
namespace kind {
namespace {

struct St {
    built::Pool* pool;
    built::Slot* slot;
    uint32_t gen;
    double sr, hz0, ratio, ph, zoneRate;
    float o0, o1, peak, level;
    bool airDriven, fixedSupply, flute;
    float ctl[inst::maxControls];
    int nctl, quiet, samples;
    bool held, dead, drum, skin;
};
static_assert(sizeof(St) <= stateBytes, "BUILT's note state fits a kind's state");

// the operator's fields as the instrument's controls, 0..1 (X, Y and Z with what moves them; the rest as set)
// the card's seven knobs: each at its middle (64 of 127, 50 of 100) is the control at the value its description gives
// (the instrument as it was built and tuned), down to the control's low end at 0 and up to its high end at the top
float around(double x, double mid, double value) {
    x = clip(float(x), 0, 1);
    return float(x <= mid ? value * x / mid : value + (1 - value) * (x - mid) / (1 - mid));
}
void fields(const Ctl& c, const inst::Instrument& I, float* v) {
    const Op& o = *c.op;
    const double raw[inst::maxControls] = { c.pos, c.posY, c.posZ, o.damp / 100, o.snap / 100, o.cons / 100, o.breath / 100 };
    for (size_t k = 0; k < I.controls.size() && k < inst::maxControls; ++k) v[k] = around(raw[k], k < 3 ? 64.0 / 127 : 0.5, I.controls[k].def);
}
void applyEnv(inst::Voice* v, const Ctl& c) {
    if (!v || !c.op) return;
    const Env& e = c.op->env;
    if (c.wide && (!c.drum || e.over)) {
        // (an envelope is laid over it: its own exciter stays open, and Synth.cpp shapes the note)
        v->setEnvelope(0.002, 0.01, 1.0, 30.0);
    } else {
        const double sus = c.drum ? 0.0 : clip(float(e.s / 100.0), 0.0, 1.0);
        const double att = c.drum ? clip(float(e.a / 1000.0), 0.001f, 5.0) : clip(float(e.a / 1000.0), 0.001f, 20.0);
        const double dec = c.drum ? clip(float(e.d / 1000.0), 0.005f, 1.2f) : clip(float(e.d / 1000.0), 0.005f, 30.0);
        const double rel = c.drum ? clip(float(e.r / 1000.0), 0.005f, 0.5) : clip(float(e.r / 1000.0), 0.005f, 30.0);
        v->setEnvelope(v->ddspCached ? att * v->ddspCached->attackScale : att, dec, sus, rel);
    }
    // Independent Core B Sculpt parameters carried on Op::pw (MATTER B) and Op::fb (DRIVE B)
    v->setCoreB(
        clip(float(c.op->pw / 100.0), 0.0, 1.0),
        clip(float(c.op->fb / 100.0), 0.0, 1.0));
}
inst::Voice* voiceOf(St& S) { return S.slot != nullptr && !S.dead && S.slot->gen == S.gen ? S.slot->v : nullptr; }

// the pitches its parts can be tuned to; past them the voice is run faster or slower
double tunable(double hz) { return std::clamp(hz, 8., 8000.); }

void strike(St& S, float* buf, const Ctl& c, const inst::ZoneDesc& z) {
    touch::Dice hand(c.gesture());
    S.level *= 1 + .09f * z.player * hand.throw_();
    S.skin = buf && z.skin >= 0 && z.skin < struck::skins();
    if (!S.skin) {
        S.zoneRate += .007 * z.player * hand.bi();
        return;
    }
    struck::Play p;
    p.sr = c.sr;
    p.tune = z.tune;
    p.damp = z.damp;
    p.vel = clip(c.vel, .02f, 1);
    p.hard = .1f + .8f * p.vel;
    p.noise = .25f + .30f * p.vel;
    p.loose = 1.6f * z.player;
    p.hit = p.seed = c.gesture();
    struck::start(buf, struck::skinOf(z.skin), p);
    S.slot->chokeGroup = z.chokeGroup;
    if (z.chokeGroup <= 0) return;
    for (auto& other : S.pool->slot) {
        if (&other != S.slot && other.owner &&
            other.chokeGroup == z.chokeGroup) other.choke = true;
    }
}

void begin(St& S, float* buf, const Ctl& c, bool fresh) {
    inst::Voice* v = voiceOf(S);
    if (v == nullptr) return;
    if (fresh) v->reset();
    fields(c, v->I, S.ctl);
    S.nctl = int(v->I.controls.size());
    for (int k = 0; k < S.nctl; ++k) v->setControl(size_t(k), S.ctl[k]);
    // the voice is played at its key's own pitch, as the tuning pass played it (a jet near the edge of a register
    // answers a hair's difference with another note); what the engine asks besides, a bend or a tuning, is the rate
    S.hz0 = tunable(c.hz);
    const double key = std::round(69 + 12 * s88m::log2(S.hz0 / 440)), at = 440 * s88m::pow(2.0, (key - 69) / 12);
    if (std::fabs(1200 * s88m::log2(S.hz0 / at)) < 20) S.hz0 = at;
    S.ratio = c.hz / S.hz0; S.ph = 0; S.o0 = S.o1 = 0;
    if (auto* dd = v->ddspCached; dd && dd->variation > 0) {
        dd->hit = c.gesture() | 1u;
        touch::Dice hand(dd->hit);
        dd->attackScale = 1 + dd->variation * (.42 * hand.bi() + .55 * (.65 - c.vel));
    }
    applyEnv(v, c);
    // More jet pressure alone can reduce output near the register break.
    // Keep fixed-pressure organ pipes independent of key velocity.
    const bool jet = !v->I.parts.empty() && v->I.parts.front().kind == "jet.flute";
    S.flute=jet;
    S.airDriven=jet || (!v->I.parts.empty() && v->I.parts.front().kind=="reed");
    S.fixedSupply=jet && v->I.soft==v->I.loud;
    S.level = jet && v->I.soft != v->I.loud ? .22f + clip(c.vel, 0, 1) : 1.f;
    if (v->ddspCached && v->ddspCached->variation > 0)
        S.level *= float(1 + v->ddspCached->variation * (c.vel - .65));
    v->noteOn(S.hz0, clip(c.vel, 0, 1));
    S.zoneRate = 1;
    S.skin = S.slot->choke = false;
    S.slot->chokeGroup = 0;
    if (v->activeZone >= 0) {
        const auto& z = v->I.zones[size_t(v->activeZone)];
        if (z.skin >= 0 || z.player > 0) strike(S, buf, c, z);
        const int pair = z.rackPair;
        if (pair >= 0 && c.rack) {
            S.level *= c.rack[2 * pair] / 50.f;
            // Tune the complete hit after key selection, including unpitched
            // cymbal modes. The center setting keeps the original sample path.
            const double pitch = c.rack[2 * pair + 1] - 50.;
            if (pitch != 0) S.zoneRate *= s88m::exp2(pitch / 150.);
        }
        S.ratio *= S.zoneRate;
    }
}

void start(Mem m, const Ctl& c) {
    St& S = state<St>(m);
    S = St {};
    S.sr = c.sr; S.held = true; S.ratio = 1; S.drum = c.drum; S.samples = 0;
    built::Pool* pool = c.op != nullptr ? c.op->built.get() : nullptr;
    if (pool == nullptr || pool->sr != c.sr) { S.dead = true; return; }
    S.pool = pool;
    S.slot = pool->claim(m.st, c.now);
    if (S.slot == nullptr) { S.dead = true; return; }
    S.gen = S.slot->gen;
    begin(S, m.buf, c, true);
}

void drop(St& S, const void* owner) {
    if (S.slot) S.pool->release(S.slot, owner, S.gen);
    S.slot = nullptr;
    S.pool = nullptr;
    S.dead = true;
}

void block(Mem m, const Ctl& c) {
    St& S = state<St>(m);
    if (c.op == nullptr || c.op->built.get() != S.pool) {
        drop(S, m.st);
        return;
    }
    inst::Voice* v = voiceOf(S);
    if (v == nullptr) return;
    S.slot->used = c.now;
    S.pool->used.store(c.now, std::memory_order_relaxed);
    // the key let go: the exciters stop, the dampers fall (after the description's delay)
    if (S.held && !c.held) v->noteOff();
    S.held = c.held;
    // the fields: a control moved
    float now[inst::maxControls];
    fields(c, v->I, now);
    for (int k = 0; k < S.nctl; ++k) if (std::fabs(now[k] - S.ctl[k]) > 1e-4f) { S.ctl[k] = now[k]; v->setControl(size_t(k), now[k]); }
    applyEnv(v, c);
    // the pitch: bends, glides and vibrato by the voice's own rate (it is run faster or slower and read between its
    // samples); a new note far from the one it was tuned to (a slur on a MONO track) tunes it again
    // (measured against what it can be tuned to: a key above that began again at every block)
    const double r = c.hz / S.hz0, far = tunable(c.hz) / S.hz0;
    // A bend changes playback rate, never which drum was struck.
    if (v->I.zones.empty() && (far > 1.19 || far < 0.84)) { begin(S, m.buf, c, false); if (!c.held) v->noteOff(); }
    else S.ratio = r * S.zoneRate;
    if (S.airDriven) {
        float pressure=S.fixedSupply ? c.supply : c.air;
        if (!S.fixedSupply && c.attackDepth>0)
            pressure*=1+.09f*c.attackDepth*(onsetProfile(S.flute?7:8,c.vel,c.attackTime)-1);
        if (!S.fixedSupply && c.lanes) {
            if (c.lanes[LD_BREATH]>=0) pressure=c.lanes[LD_BREATH]/127.f;
            if (c.lanes[LD_TONGUE]>0) pressure*=1-.9f*c.lanes[LD_TONGUE]/127.f;
        }
        for (int id:v->I.players) v->exciters[size_t(id)]->supply(pressure);
    }
}

float tickImpl(Mem m, float pm, float exc) {
    St& S = state<St>(m);
    inst::Voice* v = voiceOf(S);
    if (v == nullptr) { S.quiet = 1 << 30; return 0; }
    if (S.skin && S.slot->choke) {
        struck::choke(m.buf, 600);
        S.slot->choke = false;
    }
    const auto next = [&]() -> double {
        if (!S.skin) return v->tick(double(pm), double(exc));
        return struck::tick(m.buf);
    };
    float o = 0.f;
    if (std::fabs(S.ratio - 1.0) < 1e-6) {
        const double raw = next();
        if (!std::isfinite(raw) || std::fabs(raw) > 64) { v->reset(); S.dead = true; S.quiet = 1 << 30; return 0; }
        o = S.o1 = float(raw);
    } else {
        S.ph += S.ratio;
        while (S.ph >= 1) {
            S.ph -= 1;
            S.o0 = S.o1;
            const double raw = next();
            if (!std::isfinite(raw) || std::fabs(raw) > 64) { v->reset(); S.dead = true; S.quiet = 1 << 30; return 0; }
            S.o1 = float(raw);
        }
        o = S.o0 + (S.o1 - S.o0) * float(S.ph);
    }
    o *= S.level;
    { const float ao = o < 0 ? -o : o; if (ao > 2) { const float x = (ao - 2) * 2; o = (o < 0 ? -1.f : 1.f) * (2 + 0.5f * x / (1 + x)); } }
    // A pad or a struck skin has no held sustain beyond the attack.
    ++S.samples;
    const float ao = o < 0 ? -o : o;
    const bool canEnd = !S.held || ((S.drum || S.skin) && S.samples > int(S.sr * 0.03));
    const float quietThr = S.drum ? 1e-4f : 5e-6f;
    S.quiet = (canEnd && ao < quietThr) ? S.quiet + 1 : 0;
    return o;
}

float tick(Mem m, float pm) { return tickImpl(m, pm, 0.f); }

bool done(Mem m) {
    St& S = state<St>(m);
    const int quietNeed = int(S.sr * ((S.drum || S.skin) ? 0.03 : 0.12));
    const bool over = S.dead || voiceOf(S) == nullptr || S.quiet > quietNeed;
    if (over) drop(S, m.st);
    return over;
}
} // namespace

void dropBuilt(Play& s) {
    if (s.opType != OP_BUILT || !s.st) return;
    drop(state<St>({nullptr, s.st}), s.st);
    s.opType = -1;
    s.tick = nullptr;
}

float tickBuilt(Play& s, float* buf, float pm, float exc) {
    return tickImpl({ buf, s.st }, pm, exc);
}

#define S88_BUILT_MODEL(name) { name, start, block, tick, false, done },
const Model BUILT_MODELS[] = { S88_BUILT_MODEL_NAMES(S88_BUILT_MODEL) };
#undef S88_BUILT_MODEL

} // namespace kind
} // namespace s88
