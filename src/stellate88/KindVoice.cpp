// The kinds of section 57 in a voice (Kinds.h): what the engine tells a kind's model at a note's start and once a
// control block. The model's memory is the operator's string (OpState::pl.buf), its state OpState::kind.
#include "StringTuning.h"
#include "EngineImpl.h"
#include "Dests.h"
#include "Turning.h"
#include "Rotor.h"
#include "Tables.h"
#include "Hand.h"
#include "RomNeeds.h"
#include "StruckKeys.h"

namespace s88 {

namespace {
// the operator's sample and wavetable set, for the kinds that read one
void lend(kind::Ctl& c, const Op& o, const Bank& bank, int note) {
    c.op = &o;
    c.wave = o.wave;
    if (borrowsSample(o)) { // (the zone under the key, as a SAMPLE's)
        int rr = 0;
        const int at = bank.pick(o.sample, note, 100, 0, rr, 0);
        const Sample* sm = at >= 0 && size_t(at) < bank.samples.size() ? &bank.samples[size_t(at)] : nullptr;
        c.smp = sm != nullptr && sm->data != nullptr && sm->length() >= 2 ? sm : nullptr;
    }
    if (o.type == OP_VECTOR || o.type == OP_SPECTRA) c.tab = o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0];
}
// its unison (57.2): nu copies, spread as an oscillator's (DETUNE's cents about the note, its routes' det added), or by
// CHORUS's ratio (from the note to it)
void spread(kind::Ctl& c, const Op& o, int nu, float det) {
    c.nu = nu < 1 ? 1 : nu > 8 ? 8 : nu;
    for (int u = 0; u < c.nu; ++u) {
        const double x = c.nu > 1 ? double(u) / (c.nu - 1) : 0;
        c.mult[u] = c.nu == 1 ? 1 : o.chorus > 0 ? s88m::pow(double(o.chorus), x) : s88m::pow(2.0, double(o.detune + det) * (2 * x - 1) / 1200);
    }
}
} // namespace

// the instrument's one LFO a voice's FM6 or FM4 reads (section 70.1): its track's at its place; a drum pad's, a layer's
// keep their own
kind::Lfo* Engine::kindLfo(const OpState& s, const Op& o, const Voice& v) {
    if ((o.type != OP_FM6 && o.type != OP_FM4) || v.pad >= 0 || v.layer >= 0 || v.t < 0 || size_t(v.t) >= trk.size()) return nullptr;
    const ptrdiff_t k = &s - v.ops;
    return k >= 0 && k < numOps ? &trk[size_t(v.t)].fmLfo[k] : nullptr;
}

// this track's dice (Touch.h), from the song's seed; and the note's place in the song and its length, as written
Throw Engine::throwFor(int t, int flags) const {
    const TrackRt& rt = trk[size_t(t)];
    const float rate = float(std::max(1.0, rt.nextPos >= 0 && playing ? bpmNear(rt.nextPos) : double(bpm)) / 15);
    const double place = rt.nextPos < 0 ? -1
        : rt.nextPlace >= 0 ? double(rt.nextPlace) : scorePlace(rt.nextPos);
    return { hash32(cur->song.seed, uint32_t(t), 0, 0x70C4u) | 1u, std::fabs(rt.nextLen) / rate, rate, rt.nextPos >= 0 ? rt.nextPos + wentBack : -1,
        place >= 0 ? leaning(t, place) : 0.f, uint8_t(flags >> NOTE_JOIN & 3),
        std::min(1.f, scoring()), false, place };
}
// By the place the song has come to; with the song stopped, by the clock. No key has a say in it
const Chest& Engine::windOf(int t, uint64_t now) {
    const bool sync = host.valid && syncToHost.load(std::memory_order_relaxed);
    const float rate = float(std::max(1.0, double(bpm)) / 15), settled = sync ? rate : float(std::max(1.0, double(cur->song.bpm)) / 15);
    const double at = playing ? beatAt(now) * 4 + wentBack : double(int64_t(now - cardOrigin)) / sr * double(settled);
    return trk[size_t(t)].performer.bellows(hash32(cur->song.seed, uint32_t(t), 0, 0xBE11u) | 1u, at, rate, settled, now);
}
// what the score asks of a held note at a place in the song, in decibels (ScorePlayer.h)
float Engine::leaning(int t, double pos) const { return cur->song.play.on && playing && mode == 1 ? cur->song.play.push(t, pos) : 0.f; }
float Engine::scoring() const { return cur->song.play.on && playing && mode == 1 ? cur->song.play.amount : 0.f; }
double Engine::scorePlace(double pos) const {
    // (a pass begins where the tracks' own does: a song that took another's place part way began before the transport did)
    const double L = double(cur->song.loop[1] - cur->song.loop[0]) * 16, from = pos - trk[0].origin;
    return std::max(0.0, from - std::floor(from / L + 1e-12) * L);
}

// Transfer differences from the unedited A profile, preserving its tuning,
// player and native defaults. Per-note gestures are applied afterwards.
static void qualities(kind::Ctl& c,const Op& o,const material::Settings& p) {
    using namespace material;
    if(!p.anchored)return;
    c.material=&p;
    auto move=[](float& v,float d){v=kind::clip(v+d,0,1);};
    if(o.type==OP_PIANO || o.type==OP_GUITAR || o.type==OP_STRUCK){
        move(c.pos,p.delta(Hardness));
        move(c.posY,.67f*p.delta(Position));
        move(c.posZ,.72f*p.delta(Stiffness));
        move(c.vel,.4f*p.delta(Force));
    }else if(o.type==OP_WIND || o.type==OP_BRASS){
        move(c.pos,.38f*p.delta(Force));
        move(c.posY,.23f*p.delta(Stiffness));
        move(c.posZ,.45f*p.delta(Shape));
    }else if(o.type==OP_PHYS || o.type==OP_BUILT){
        move(c.pos,.7f*p.delta(Force));
        move(c.posY,.65f*p.delta(Position));
        move(c.posZ,.4f*p.delta(Hardness));
    }
}
// A voice owns the onset. Only shared reservoirs read current track state.
// Apply before articulate() so a drawn lane always owns its physical dimension.
// A held breath is never still. tools/model_lab/unsteady.py on 400 recorded notes: the level drifts .2 to .4 dB under 3 Hz
// and trembles .1 dB over it, the pitch 1 to 1.8 cents and .5. Two slow noises off the note's seed and the clock.
using bow::restless;
// How each family's strokes differ (Touch.h). Measured where there were recordings (docs/PLAYER.md): the guitars, the basses, the
// pianos, the pans and the drums; the rest are the nearest of those.
static const touch::Ways* waysOf(const Op& o) {
    using touch::Ways;
    static constexpr Ways PIANO_ { .050f, .10f, .055f, 1.5f, -.035f, -.05f, .02f, .016f, 0, -.09f };
    static constexpr Ways KEYS { .050f, .075f, .06f, 1.6f, -.035f, -.03f, 0, .014f, 0, -.13f };
    static constexpr Ways BELLS { .024f, .050f, .04f, 1.8f, -.035f, -.03f, 0, .014f, .13f };       // (a celesta: a keyboard on bars)
    static constexpr Ways QUILLS { .020f, .06f, .02f, 1.3f, 0, 0, 0, .014f, 0 };            // (a jack plucks as it plucks)
    static constexpr Ways WORKS { .012f, .02f, .01f, .7f, 0, 0, 0, 0, .10f };               // (a music box: a pin has no arm)
    static constexpr Ways MALLETS { .044f, .080f, .16f, 2.1f, -.045f, -.07f, .12f, .010f, .22f, -.07f };
    // Provenance note: PANS spread values originally drew on drums/steelpan-jlearman (source id "pan"),
    // whose Unlicense file covers software without an explicit audio grant (tools/sources/sources.json).
    // Define S88_OPEN_ONLY_TOUCH to substitute generic metallic-bar spread derived strictly from open sources.
#ifdef S88_OPEN_ONLY_TOUCH
    static constexpr Ways PANS { .020f, .060f, .10f, 1.9f, -.040f, -.06f, .10f, .010f, .14f };
#else
    static constexpr Ways PANS { .012f, .055f, .10f, 2.1f, -.035f, -.06f, .10f, .010f, .14f };
#endif
    static constexpr Ways THUMBS { .055f, .10f, .08f, 1.8f, -.05f, .05f, .05f, .010f, .08f };
    static constexpr Ways PICKS { .042f, .08f, .050f, 1.2f, -.060f, .10f, .03f, 0, 0, .05f };
    static constexpr Ways SKINS { .060f, .10f, .055f, 1.6f, -.070f, -.08f, .05f, 0, 0 };
    static constexpr Ways STEEP { .034f, .10f, .055f, 1.6f, -.040f, -.08f, .05f, 0, 0, .23f };    // (a block, an agogo and a surdo climb nearly twice as fast with a blow: the same arm, in dB)
    if (o.type == OP_PIANO) return &PIANO_;
    if (o.type == OP_GUITAR) return o.wave == 22 ? nullptr : &PICKS;                          // (the guqin has a player of its own)
    if (o.type == OP_STRUCK) return o.wave == 4 ? &QUILLS : o.wave == 13 ? &WORKS : o.wave == 14 ? &THUMBS : o.wave == 15 ? &PANS : o.wave == 10 ? &BELLS : o.wave >= 6 && o.wave <= 12 ? &MALLETS : &KEYS;
    if ((o.type == OP_PHYS && (o.wave == 29 || o.wave == kind::PHYS_AGOGO)) || (o.type == OP_HAND && o.wave == kind::HAND_SURDO)) return &STEEP;
    if (o.type == OP_PHYS && ((o.wave >= 16 && o.wave <= 31 && o.wave != 18 && o.wave != 19 && o.wave != material::ModelIndex) || (o.wave >= kind::PHYS_AGOGO && o.wave < kind::PHYS_FIDDLES))) return &SKINS;
    if (o.type == OP_HAND) return o.wave == kind::HAND_SARON || o.wave == kind::HAND_KENONG ? &PANS : ((o.wave >= kind::HAND_SURDO && o.wave <= kind::HAND_KENDANG && o.wave != kind::HAND_TABLA) || o.wave == kind::HAND_JANGGU) ? &SKINS : nullptr;
    return nullptr;
}
static constexpr float REEDS_FINGERS = .028f;
float Engine::fingersOf(const Patch& P) {
    float most = 0;
    for (const Op& o : P.ops) {
        const touch::Ways* w = waysOf(o);
        most = std::max(most, w ? w->fingers : o.type == OP_PHYS && kind::freeReed(o.wave) ? REEDS_FINGERS : 0.f);
    }
    return most;
}
static bool bagged(const Op& o) { return o.type == OP_WIND && (o.wave == 16 || o.wave == 18 || o.wave == 25); }             // (a bag has no breath of its own)
static bool piped(const Op& o) { return o.type == OP_WIND && (o.wave >= 10 && o.wave <= 24 && o.wave != 17); } // (flutes: a thin breath whispers instead of singing softly, so they lean the other way)
static float surely(const Op& o, float vel) { return std::clamp((vel - (piped(o) ? .42f : .2f)) * 2.5f, 0.f, 1.f); }        // (near its softest a pipe stops speaking: the breath only leans up)
// (so it leans up by less there too, or all its soft notes would be louder; brass sounds at any breath)
static float leaning(const Op& o, float vel) { return o.type == OP_BRASS ? 1.f : .4f + .6f * surely(o, vel); }
static bool onBow(const Op& o) { return o.type == OP_PHYS && (kind::bowedOf(o.wave) >= 0 || kind::sectionOf(o.wave)); }
// How much harder than written a stroke is, in velocity, for a natural player.
static float harder(const Op& o, const touch::Stroke& s, float vel) {
    const float off = s.turn;
    if (const touch::Ways* w = waysOf(o)) return (.45f + .7f * vel) * (w->force * (s.force - w->under) + w->weakForce * off);
    if (o.type == OP_WIND || o.type == OP_BRASS) {
        if (bagged(o)) return 0;
        const float d = (.12f + 1.05f * vel) * ((piped(o) ? .040f : .055f) * s.force - .025f * off);
        return d * (d < 0 ? surely(o, vel) : leaning(o, vel));
    }
    // (a reed blown so softly that it hardly speaks is blown with care: a little under and it is not there)
    if (o.type == OP_PHYS && kind::freeReed(o.wave)) return (.4f + .7f * vel) * (.075f * s.force - .03f * off) * (.35f + .65f * surely(o, vel));
    // (many bows are steadier than one, and what stands out in a section is the accent that is written)
    return onBow(o) ? (.4f + .7f * vel) * (.05f * s.force - .025f * off) * (kind::sectionOf(o.wave) ? .5f : 1.f) : 0.f;
}
static float strike(const Op& o, const touch::Stroke& s, float vel, float k) { return kind::clip(vel + k * harder(o, s, vel), .02f, 1); }
// The same stroke for other gear. The player is asked on a copy of him: his own turn comes as the voice starts
int Engine::struckAs(int t, int note, int vel, const Patch& P, int pg, int flags) const {
    if (P.player <= 0) return vel;
    const Op* most = nullptr; // (the operator heard most)
    for (const Op& o : P.ops) if ((waysOf(o) || o.type == OP_WIND || o.type == OP_BRASS || (o.type == OP_PHYS && (kind::freeReed(o.wave) || onBow(o)))) && (!most || o.level > most->level)) most = &o;
    if (!most) return vel;
    Performer p = trk[size_t(t)].performer;
    const auto g = p.press(sampleClock + uint64_t(std::max(0, blockPos)), sr, pg, 31, note, float(vel) / 127, false, false, throwFor(t, flags));
    return std::clamp(int(std::lround(127 * strike(*most, g.hit, float(vel) / 127, P.player * .01f * (onBow(*most) ? 1.f : 2.f)))), 1, 127);
}
static void struckBy(kind::Ctl& c, const Op& o, const touch::Stroke& s) {
    const touch::Ways* w = waysOf(o);
    if (!w) return;
    const float k = c.touch, weak = s.turn;
    c.vel = strike(o, s, c.vel, k);
    c.pos = kind::clip(c.pos + k * (w->hard * s.hard + w->weakHard * weak), 0, 1);
    // A ten percent shift of the strike point on a string. Mallets
    // already span more of the bar. A clockwork pin stays on its track.
    const float place = struckkeys::carries(o)
        ? std::max(.085f, w->place) : w->place;
    c.posY = kind::clip(c.posY + k * (place * s.place + w->weakPlace * weak), 0, 1);
    c.loose = k * w->loose * (1 + .8f * s.wet);
    c.pairs = std::min(.3f, k * w->pairs);
    c.wet = std::min(1.f, k) * s.wet;
}
static bool hasBellows(const Op& o) {
    return o.type == OP_PHYS && o.wave == kind::PHYS_MOUTH_ORGANS;
}
static float dB(float x) { return s88m::exp(.1151293f * x); }
// Between two notes (a slide, a bend, a tube changing length) nothing holds the sound as a settled note does: the pressure eases
// and the tone darkens by up to 2 dB, back as it arrives.
static float between(const kind::Ctl& c) {
    if (c.hz <= 0) return 0;
    const float off = std::fabs(12 * s88m::log2(float(c.hz) / 440) + 69 - float(c.note));
    return off > 12 ? 0.f : -2.f * std::clamp((off - .35f) * .8f, 0.f, 1.f);
}
// winds and brass: the tongue, stroke by stroke, and the breath
// How a horn is held. LEANS: how far the breath's push goes, OPENS: dB the tone opens for each of its dB, WANDERS: and how far it
// goes of itself; GIVEN: how much louder a horn is for each dB its tone opens, which is taken off again: the colour is meant. The
// cornett is as it was heard and approved
static constexpr float LEANS[6] = { .65f, .65f, .5f, .45f, .6f, .75f }, OPENS[6] = { 3.6f, 3.4f, 4.f, 3.4f, 3.6f, 1.7f }, WANDERS[6] = { 6, 5, 6, 3.5f, 7, 1.4f };
static constexpr float GIVEN[6] = { .4f, .4f, .4f, .3f, .25f, 0 };
// The same for the reeds and the flutes, whose breath and vibrato were right: only the tone stood still, and was the same at each
// tonguing (recorded, one note to the next: a flute and a clarinet 2.2 dB, a bassoon 1.4, an oboe .8, a saxophone .6; ours .4 to .7).
// each: dB from note to note, wanders: over a held one, shivers: dB eight to eighteen times a second, trembles: cents as fast
struct Tone { float each, wanders, shivers, trembles, given, aim; };
static constexpr Tone SAX { .8f, 3.2f, .5f, .7f, .3f, 0 }, OBOE { 1.8f, 5, 1.6f, 1.4f, .3f, 0 }, BASSOON { 3, 4.5f, 1.2f, 0, .3f, 0 }, CLARINET { 4.5f, 3.4f, .5f, .4f, .3f, 0 }, FLUTE { 3, 3, .4f, 0, .3f, .1f };
static const Tone& toneOf(const Op& o) { return piped(o) ? FLUTE : o.wave < 4 ? SAX : o.wave < 6 || o.wave == 17 ? OBOE : o.wave < 8 ? BASSOON : CLARINET; }
static void blownBy(kind::Ctl& c, const Op& o, const touch::Stroke& s, float time) {
    const float k = c.touch, weak = s.turn;
    const touch::Held h = touch::held(s, time);
    const bool brass = o.type == OP_BRASS, pipe = piped(o), loose = brass && o.wave != 5;
    const int horn = std::clamp(o.wave, 0, 5);
    if (bagged(o)) return;
    float push = h.push + between(c) + c.lean;
    const float sure = surely(o, c.vel);
    push *= push < 0 ? sure : leaning(o, c.vel);
    c.vel = strike(o, s, c.vel, k);
    // (a brass player's breath is steadier than a reed's, and the tone is what wanders: below)
    c.air *= dB(k * push * (brass ? LEANS[horn] : .85f));
    if (pipe) c.vel = kind::clip(c.vel * dB(k * .7f * push), .02f, 1); // (a jet's loudness is more in its width than in its speed, which is the pitch)
    // How hard the lips and the reed are held is the player's too: the tone opens and shuts by as much as the loudness does, or more
    // (measured: .5 to 1 dB over the third partial for each dB; a flute and a clarinet move it freely), and each tonguing sets it anew.
    static constexpr float OPEN[10] = { 1.f, 1.f, 1.f, 1.f, .6f, .6f, .6f, .6f, 1.3f, 1.3f };
    const float in = std::clamp((time - .06f) * 5, 0.f, 1.f), much = brass ? OPENS[horn] : pipe ? .9f : OPEN[std::min(o.wave, 9)];
    float colour = in * ((brass ? WANDERS[horn] : toneOf(o).wanders) * bow::restless(s.dice ^ 0x2b5u, .9 * double(time)) + (loose ? .9f : .5f) * bow::restless(s.dice ^ 0x6c1u, 4.6 * double(time)));
    if (loose) {
        // No two tongued notes of one pitch are blown alike: recorded (tools/listen/spread.py repeats), each is 1.5 to 2.6 dB brighter
        // or duller than its neighbours, about as loud, and 9 to 13 cents off them, of which half is kept here. The ear puts a long one right
        const float settles = .4f + .6f * float(s88m::exp(-4 * double(time)));
        colour += (horn == 3 ? 2.8f : 4.2f) * settles * touch::Dice(s.dice ^ 0x4e1du).throw_();
        c.hz *= s88m::exp2(std::min(1.f, k) * 4.5f * settles * std::clamp(touch::Dice(s.dice ^ 0x7ab3u).throw_(), -2.f, 2.f) / 1200);
        c.loud = dB(-k * (GIVEN[horn] * (colour + much * push) + (horn < 2 ? .5f : 0.f)));
    }
    if (!brass) {
        const Tone& tone = toneOf(o);
        const float quick = bow::restless(s.dice ^ 0x7d5u, 27 * double(time));
        colour += tone.each * (.4f + .6f * float(s88m::exp(-4 * double(time)))) * std::clamp(touch::Dice(s.dice ^ 0x4e1du).throw_(), -2.f, 1.5f) + in * tone.shivers * quick;
        c.hz *= s88m::exp2(std::min(1.f, k) * in * tone.trembles * bow::restless(s.dice ^ 0x9b1u, 29 * double(time)) / 1200);
        if (pipe) { // (a flute's second partial is the jet's aim, which the lip sets anew each time)
            colour *= sure;
            c.posY = kind::clip(c.posY + k * sure * tone.aim * (std::clamp(touch::Dice(s.dice ^ 0x55e1u).throw_(), -2.f, 2.f) + in * bow::restless(s.dice ^ 0x2c7u, 1.1 * double(time))), 0, 1);
        }
        c.loud = dB(-k * tone.given * colour);
    }
    c.tilt = k * (much * push + 1.6f * s.hard * sure - .4f * weak * sure + colour);
    if (brass && (o.wave == 3 || o.wave == 4) && time < .1f) c.tilt += 2 * k * (1 - time / .1f) * touch::Dice(s.dice ^ 0x1f7u).throw_();
    if (brass ? o.wave != 3 && o.wave != 4 : o.wave < 4) { // (a saxophone's jaw, a trumpeter's hand, once the note is settled; the trumpets' own LFO has the pitch)
        const float shake = k * touch::shake(s, time, 14, brass ? 5.4f : 5.1f);
        if (!brass || o.wave == 2) c.hz *= s88m::exp2(shake * (brass ? .25f : 1.f) / 1200);
        c.tilt += .09f * shake; c.air *= dB((loose ? .01f : .04f) * shake); // (a brass player's shake is the lips', and hardly a loudness: more is a wah-wah)
    }
    c.hz *= s88m::exp2(k * h.cents / 1200);
    if (!pipe) c.posY = kind::clip(c.posY + k * .012f * s.place, 0, 1);
    const float firm = pipe ? sure : 1.f;
    c.loose = k * s.hard * firm; c.wet = weak * firm; // (the tongue: harder or softer than the last)
    touch::Dice d(s.dice ^ 0x3C6EF372u);
    c.shakeWait = .25f + std::min(1.f, k) * (.5f * d.uni() - .08f); c.shakeRate = 1 + .10f * k * bow::restless(s.dice ^ 0x1f3u, .8 * double(time)); c.shakeDeep = 1 + std::min(1.f, k) * (.9f * d.uni() - .5f);
}
// The melodica and bamboo mouth organs retain their own breath.
static void reedsBy(kind::Ctl& c, const Op& o, const touch::Bellows& b, const touch::Stroke& s, float time) {
    const float k = c.touch;
    float push, cents;
    if (!hasBellows(o)) { const touch::Held h = touch::held(s, time); push = h.push + c.lean; cents = h.cents; }
    else {
        const touch::Held h = touch::held(s, time);
        push = (o.wave == 13 ? 1.f : .45f) * b.push + .45f * h.push + c.lean; cents = (b.in ? -.8f : .8f) - .5f * push; // (a reed blown harder is a little flat)
    }
    c.pos = kind::clip(c.pos * dB(k * .8f * push), 0, 1);
    c.vel = strike(o, s, c.vel, k);
    c.hz *= s88m::exp2(k * cents / 1200);
    c.tilt = k * (.7f * push + 1.1f * s.hard);
    c.loose = k;
}
// bows: the arm and the hand on it
// fresh: how much of a new stroke it is, 1 from rest .. 0 a finger under a bow that goes on
static void bowedBy(kind::Ctl& c, const Op& o, const touch::Stroke& s, float time, float fresh) {
    const float k = c.touch;
    touch::Held h = touch::held(s, time);
    h.push += between(c) + c.lean;
    // In a score a long note gives way by a couple of decibels once it is there, and the parts that move under it are heard; not where
    // the note is to grow by more than that.
    if (s.length > 1.2f && c.scored > 0) {
        const float x = std::clamp((time - .5f) / 1.1f, 0.f, 1.f), free = std::clamp(2 - .5f * c.lean, 0.f, 1.f);
        h.push -= 2.5f * std::min(1.f, c.scored) * free * x * x * (3 - 2 * x);
    }
    c.vel = strike(o, s, c.vel, k);
    c.posY = kind::clip(c.posY + k * (.05f * s.place - .012f * h.push), 0, 1);
    if (!kind::sectionOf(o.wave)) c.bowMotion *= dB(k * .35f * h.push);
    c.pos = kind::clip(c.pos * dB(k * .5f * h.push), 0, 1);
    c.loose = k; c.wet = s.weak ? 1.f : 0.f;
    const int which = kind::bowedOf(o.wave);
    const bool one = which >= 0 && which < 4, upper = one && which < 3; // (upper: the violin, the viola and the cello)
    // Where a score asks a note to grow or to fade, the arm does that and wanders half as much: else one swell in four was lost in it.
    const float own = 1 - .5f * std::min(1.f, c.scored) * std::min(1.f, .4f * std::fabs(c.lean));
    c.tilt = k * (.6f * h.push + 1.3f * s.hard - .4f * s.turn + (upper ? 2.4f * own : 1.1f) * bow::restless(s.dice ^ 0x2b5u, (upper ? 1.6 : .9) * double(time)));
    if (upper) c.posY = kind::clip(c.posY + k * .045f * own * bow::restless(s.dice ^ 0x2b9u, 1.45 * double(time)), 0, 1);
    if (upper && time < .12f && fresh > 0) c.tilt += k * fresh * (1 - time / .12f) * (1 + 2 * touch::Dice(s.dice ^ 0x1f7u).throw_()); // (the bite: more or less of the top)
    c.tilt += 2.5f * c.sings; // (the tune is played nearer the bridge)
    // (what a bow that turns, and a hand that rocks, take from each or give it, dB: with it a hundred strokes are as loud as the bare string's)
    static constexpr float GIVES[4] = { -.08f, .65f, -.55f, .95f };
    c.air = dB(k * .6f * h.push);
    c.loud = dB((one ? k * GIVES[which] : 0.f) + (c.scored > 0 ? .5f * c.lean + c.scored * (one ? bow::even(which, c.note) : 0.f) : 0.f)
        + (upper ? k * fresh * (touch::comes(s, time, 9, c.brisk) + .6f * (c.vel - .6f)) : 0.f));
}
// Bow position follows the arm across pitches. Each player has a
// preferred contact point and weight, drifting over several strokes.
static void drawBow(kind::Ctl& c, const Gesture& g, const Op& o, float time) {
    const uint32_t arm = g.arm ^ (uint32_t(int(o.pan) + 65) * 7919u);
    const float habit = restless(arm, 0);
    const float phrase = restless(arm ^ 0x149u, .32 * c.clock);
    const float along = 2 * g.bowPosition(time) - 1;
    const float k = std::min(c.player, 1.f);
    const float u = g.length > 0 ? kind::clip(time / g.length, 0, 1) : 0;
    const float attack = kind::clip(1 - time * 26, 0, 1);
    const float bite = g.join == JOIN_STROKE ? kind::clip((c.vel - .62f) * 5, 0, 1) : 0;
    float spring = c.brisk;
    if (kind::bowedOf(o.wave)==0 && g.join==JOIN_ANY && g.travel==0) {
        // Release pressure near the end of a longer violin stroke. Leave
        // explicit joins and accents alone. For a held live key taper
        // the grip only, never lift the bow ahead of the musician.
        const float gap = g.interval>0 ? g.interval : .25f;
        const float span = g.length>0 ? g.length : gap;
        const float carry = .08f*float(s88m::log2(4*kind::clip(gap,.07f,2.f)))
                          -1.30f*float(s88m::log2(4*kind::clip(span,.07f,2.f)));
        const float taper = g.length>0 ? u*u : kind::clip(time*3,0,1);
        c.bowMotion *= 1 + k*taper*kind::clip(.052f*carry,-.18f,.08f);
    }
    const float arc = 4 * u * (1 - u);
    const float speed = .08f * phrase - .06f * along + spring * (.23f * arc - .12f * u);
    c.bowMotion *= 1 + k * (speed + bite * .22f * attack);
    c.air *= 1 + k * speed;
    // The bow lands already in motion. A change on the string has
    // its own deceleration in the contact solver.
    if (g.join == JOIN_LIFTED) {
        // Allow the bow to turn between strokes before giving the bounce its full speed.
        const float landing = g.previous < 0 ? 1.f : 1 - attack;
        c.bowMotion *= 1 + .4f * k * (1 - u) * landing;
    }
    c.posY = kind::clip(c.posY + k * (.028f * habit + .024f * phrase + .035f * along), 0, 1);
    const float weight = .07f * habit - .09f * along + .06f * phrase;
    c.grip = 1 + k * (weight + bite * .42f * attack + .16f * spring * arc);
    // The hair rebounds while the finger still holds the pitch.
    const float rebound = std::min(.085f, g.length * (.33f + .07f * habit + .04f * phrase));
    const float leave = 1 - k * spring * rebound / std::max(.05f, g.length);
    if (spring > 0 && u >= leave && g.length > 0) c.held = false;
    if (spring > 0) {
        const float lift = kind::clip(1 - (leave - u) * g.length / .012f, 0, 1);
        c.grip *= 1 - .6f * lift;
    }
}
// Causal version of tools/performer/fit_touch.py. Center at a quarter
// second. A written duration estimates the next gap. Live notes follow
// the last interval. No lookahead, change of pitch or scheduled note-off.
static void pluckedTouch(kind::Ctl& c, const Gesture& g, bool oud) {
    const float k = kind::clip(2*c.player,0,1);
    const float before = g.interval > 0 ? g.interval : .25f;
    const float after = g.length > 0 ? g.length : before;
    if (oud) {
        const auto oct = [](float seconds){ return float(s88m::log2(4*kind::clip(seconds,.07f,2.f))); };
        const float a = oct(before), b = oct(after);
        const float accent = kind::clip(3.5f*(-.23f*a-1.11f*b),-12,12);
        c.vel = kind::clip(c.vel + k*accent/127,1.f/127,1);
        c.stringRing = 1 + k*kind::clip(.052f*(.66f*a-4.13f*b),-.28f,.15f);
    } else {
        // Two index nails. Relax the returning finger during quick
        // alternation and let isolated courses ring through a reply.
        const float run = kind::clip((.32f-before)/.22f,0,1);
        const float side = g.side*run;
        c.pos = kind::clip(c.pos+k*(.033f*side-.052f*run),0,1);
        c.posY = kind::clip(c.posY+k*.026f*side,0,1);
        c.vel = kind::clip(c.vel*(1+k*(.043f*side-.028f*run)),0,1);
        c.stringRing = 1 + k*(.12f-.24f*run);
    }
}
static void perform(kind::Ctl& c,const Op& o,const Performer& p,const Chest& wind,const Gesture& g,
                    const Patch& patch,const float* lanes) {
    if (pipes(o) && g.slot >= 0 && !c.drum) {
        c.supply = 1 - .5f * p.chest(p.seconds(c.now, c.sr));
        return;
    }
    if (o.type==OP_BUILT) c.lanes=lanes;
    if (sharedReed(o) && g.slot >= 0 && !c.drum) {
        const float touch = std::min(1.5f, patch.player * .02f);
        const float since = c.now > p.attack ? float(double(c.now - p.attack) / c.sr) : 0;
        c.touch = touch;
        c.supply *= p.reeds.pressure(c.now, c.sr, p.seconds(c.now, c.sr), since,
                                    o.wave, touch);
        if (c.lean != 0) c.supply *= dB(.75f * touch * c.lean);
        if (o.wave == 13) c.hz *= 1 + .00034 * touch * p.reeds.direction;
        return;
    }
    if (patch.player<=0 || g.slot<0 || c.drum) return;
    // Keep the player's breath and lip steadier on the shortest shehnai
    // fingerings, where small pressure changes move the pitch most.
    const bool highShehnai = o.type == OP_WIND && o.wave == 17 && c.note >= 85;
    const float amount = patch.player * .01f * (highShehnai ? .3f : 1.f);
    // (the bowed family's presets stand at 100, the rest at 50: each its natural player)
    c.touch=g.hit.on ? amount*(onBow(o)?1.f:2.f) : 0.f;
    c.dice=g.hit.dice;
    c.handling=amount*patch.handling*.02f;
    const float time=c.now>g.start ? float((double(c.now-g.start))/c.sr) : 0;
    c.player=amount;
    c.lifts=kind::clip(2*amount,0,1);
    c.previous=g.previous;
    c.brisk = onBow(o) ? g.brisk() : 0;
    if (g.join != JOIN_LIFTED) c.brisk *= g.join == JOIN_STROKE ? .62f : .2f;
    c.connection=amount*g.connection;
    const float dt=p.seconds(c.now,c.sr);
    const float movement=g.previous<0 ? 0.f : kind::clip(float(std::abs(c.note-g.previous))/9.f,0,1);
    c.shift=movement*c.connection;
    const float touch=amount*(g.touch+.65f*g.phrase);
    const float attack=amount*(1-.8f*g.connection)*(1-.25f*g.phrase);
    const auto fittedOnset=[&](int model){
        return attack*(onsetProfile(model,c.vel,time)-1);
    };
    if (c.touch>0) struckBy(c,o,g.hit);
    if (o.type==OP_PIANO) {
        const float high=kind::clip((float(c.note-60))/24.f,0,1);
        c.pos=kind::clip(c.pos+.035f*touch-.105f*amount*high+.066f*c.handling*high*(.4f+.6f*c.vel),0,1);
        c.posY=kind::clip(c.posY+.018f*touch,0,1);
        const float leverage=(g.finger<0?0.f:.016f*(float(2-g.finger)))-.038f*g.reach;
        c.vel=kind::clip(c.vel*(1+amount*leverage+.042f*touch-.054f*c.connection*(1-movement)),0,1);
    } else if (o.type==OP_GUITAR) {
        if (g.neck>=0) c.posZ=g.neck;
        c.pos=kind::clip(c.pos+.045f*fittedOnset(9)+.048f*touch-.032f*c.connection,0,1);
        c.posY=kind::clip(c.posY+.044f*touch+.041f*amount,0,1);
        if (c.n == 0 && (o.wave==11 || o.wave==24)) pluckedTouch(c,g,o.wave==11);
    } else if (const int bowed=o.type==OP_PHYS ? kind::bowedOf(o.wave) : -1; bowed>=0) {
        c.posY=kind::clip(c.posY+.026f*touch,0,1);
        c.pos=kind::clip(c.pos*(1+.21f*fittedOnset(kind::bowedLike(bowed))+.035f*touch-.075f*c.shift),0,1);
        const auto h=bow::hold(bowed,kind::bowedLike(bowed),c.note,c.vel,g.arm,c.clock,time,amount,c.sings,g.travel>0 ? g.connection : 0);
        c.bowMotion=h.speed;
        // Keep expressive rocking on mapped scales, but give the
        // written pitch more weight. Explicit bend lanes remain intact.
        c.hz *= stringTuning::alteredIntervals(c.keys) ? 1. + .35*(h.pitch-1.) : h.pitch;
    }
    if (o.type==OP_PHYS && lanes[LD_BOW_SPEED]<0) {
        // Reverse over the last fraction of each stroke. A slur consumes
        // the remaining bow instead of re-starting from the frog.
        const float path=g.bowPath(time);
        const int pass=int(path);
        const float edge=std::min(path-float(pass),1-(path-float(pass)));
        const bool solo = kind::bowedOf(o.wave) >= 0;
        const float steady = solo ? c.bowMotion : 1.f;
        const float near = solo && pass == 0 && g.travel == 0 && g.previous < 0 ?
            std::min(1 - path, .002f + time * (.58f + .8f * c.brisk)) : solo && pass == 0 ? 1 - path : edge;
        const float turn = kind::clip(near * (solo ? 100 : 45), 0, 1);
        c.bowMotion = steady * g.stroke * (pass % 2 ? -1.f : 1.f) * (1 - std::min(1.f, amount) * (1 - turn));
    }
    if (o.type==OP_BUILT || o.type==OP_WIND || o.type==OP_BRASS || o.type==OP_PHYS) {
        const float onset=std::max(0.f,1-time*22);
        const float air=p.air(dt);
        // Paired reeds are especially sensitive to the pressure ramp at
        // register breaks. Let the fitted attack establish the bore first.
        const bool paired=o.type==OP_WIND && o.wave>=4 && o.wave<8;
        const float fatigue=std::max(0.f,air-.12f);
        const float low=kind::clip((air-.78f)/.22f,0,1);
        c.air=1-amount*kind::clip(.14f*fatigue*fatigue+.90f*low*low
            +(paired?0.f:.035f*onset*(1-g.connection)),0,1);
        if(!paired)c.air*=1+.024f*amount*g.phrase;
        c.supply=1-amount*p.chest(dt);
        c.attackTime=time;
        c.attackDepth=attack;
        if(o.type==OP_WIND || o.type==OP_BRASS){
            // Keep the fitted paired reed attack intact through register lock.
            const float depth=paired?.035f*kind::clip((time-.12f)*8,0,1):.042f;
            c.air*=1+depth*fittedOnset(o.type==OP_BRASS?6:paired?5:4);
        }
        if(o.type==OP_WIND || o.type==OP_BRASS){
            const double t=c.clock;
            const float hold=amount*kind::clip((time-.05f)*5,0,1);
            const float reach=o.type==OP_BRASS ? .034f : .060f;
            c.air*=1+hold*reach*(restless(c.seed,1.7*t)+.8f*restless(c.seed^0x5bd1u,9*t));
            c.hz*=s88m::exp2(hold*.0030f*(restless(c.seed^0x77u,1.6*t)+.8f*restless(c.seed^0xa11u,8*t)));
            // An orchestral double reed is not held straight: a slow pulse of the breath, once the note is settled.
            if(paired && o.wave<7){
                const float swell=amount*kind::clip((time-.35f)*2.2f,0,1);
                const float pulse=s88m::sin(6.2831853f*(5.2f*time+.35f*restless(c.seed^0x3c1u,.9*t)));
                c.air*=1+.060f*swell*pulse;
                c.hz*=s88m::exp2(.0125f*swell*pulse);
            }
        }
        if(o.type==OP_PHYS && o.wave==material::ModelIndex){
            c.air*=1+.08f*fittedOnset(7);
            if(lanes[LD_BOW_SPEED]<0)c.bowMotion*=1+.18f*fittedOnset(2);
            c.vel=kind::clip(c.vel*(1+.045f*touch),0,1);
        }
        if (c.touch>0 && (o.type==OP_WIND || o.type==OP_BRASS)) blownBy(c,o,g.hit,time);
        if (o.type==OP_WIND || o.type==OP_BRASS) {
            c.pos*=c.air;
            if (!paired) c.posY=kind::clip(c.posY+touch*.009f-c.shift*onset*.024f,0,1);
            if (!paired || g.connection>0 || c.touch>0)
                c.tongue=kind::clip(o.cons*.01f*(1-(paired?.18f:.58f)*c.connection)+(paired?0.f:.04f*touch)+(paired?.6f:1.f)*(.10f*c.loose-.06f*std::min(1.5f,c.touch)*c.wet),0,1);
        } else if (o.type == OP_PHYS && o.wave == kind::PHYS_MELODICA) c.pos *= c.air;
        if (c.touch>0 && o.type==OP_PHYS && kind::freeReed(o.wave)) reedsBy(c,o,wind,g.hit,time);
    }
    if (c.touch > 0 && onBow(o)) {
        bowedBy(c, o, g.hit, time, g.travel > 0 ? 0.f : 1 - .6f * kind::clip((g.connection - .7f) * 3.3f, 0, 1));
        if (!kind::pluckedSection(o.wave) && lanes[LD_BOW_SPEED] < 0 && lanes[LD_BOW_FORCE] < 0)
            drawBow(c, g, o, time);
    }
}
static void articulate(kind::Ctl& c, const Op& o, const float* lanes) {
    if (o.type == OP_PIANO || o.type == OP_GUITAR || o.type == OP_STRUCK || (o.type==OP_PHYS && kind::bowedOf(o.wave)>=0))
        c.lanes=lanes;
    if (o.type == OP_PIANO || o.type == OP_GUITAR || o.type == OP_STRUCK) {
        if (lanes[LD_CONTACT]>=0) c.posY=lanes[LD_CONTACT]/127.f;
        if (lanes[LD_HARDNESS]>=0) c.pos=lanes[LD_HARDNESS]/127.f;
        if (lanes[LD_VIBRATO]>0 && c.n)
            c.hz *= s88m::exp2(.032*lanes[LD_VIBRATO]/127.*s88m::sin(33.3*c.clock));
    }
    if (o.type == OP_PIANO) c.soft = std::max(c.soft, lanes[LD_SOFT]/127.f);
    if (o.type == OP_PHYS && ((o.wave >= 9 && o.wave <= kind::PHYS_MELODICA && o.wave != material::ModelIndex) || kind::bowedOf(o.wave) >= 0 || kind::freeReed(o.wave))) {
        const auto read = [&](int dst, float fallback) {
            return lanes[dst] >= 0 ? lanes[dst]/127.f : fallback;
        };
        c.damping = read(LD_DAMPING, kind::clip(o.damp/100,0,1));
        if (kind::bowedOf(o.wave) >= 0) {
            c.pos = read(LD_BOW_FORCE,c.pos);
            c.posY = read(LD_CONTACT,c.posY);
            c.posZ = read(LD_BOW_SPEED,c.posZ);
            if (lanes[LD_VIBRATO]>0)
                c.hz *= s88m::exp2(.032*lanes[LD_VIBRATO]/127.*s88m::sin(33.3*c.clock));
        } else if (kind::freeReed(o.wave)) {
            c.pos = read(LD_BREATH,c.pos);
            c.posY = read(LD_GAP,c.posY);
            c.posZ = read(LD_BANK,c.posZ);
        } else {
            c.pos = read(LD_STRIKE,c.pos);
            c.posY = read(LD_CONTACT,c.posY);
            c.posZ = read(LD_PRESS,c.posZ);
            c.motion = read(o.wave==22 || o.wave==23 ? LD_SHAKE : LD_ROLL,-1);
        }
        return;
    }
    if (o.type != OP_WIND && o.type != OP_BRASS) return;
    if (lanes[LD_BREATH] >= 0) c.pos = lanes[LD_BREATH]/127.f;
    if (lanes[LD_LIP] >= 0) c.posY = lanes[LD_LIP]/127.f;
    if (lanes[LD_TONGUE]>=0) c.tongue = lanes[LD_TONGUE]/127.f;
    c.growl = lanes[LD_GROWL]/127.f;
    c.flutter = lanes[LD_FLUTTER]/127.f;
    c.brassMute = lanes[LD_MUTE_BRASS]/127.f;
    // The key determines the partial. Only the moving slide changes the bore.
    if (o.type == OP_BRASS && o.wave == 2 && lanes[LD_SLIDE] >= 0 && c.n)
        c.hz *= s88m::exp2((lanes[LD_SLIDE]-64.0)/128.0);
    if (lanes[LD_VIBRATO] > 0)
        c.posY = kind::clip(c.posY + .12f*lanes[LD_VIBRATO]/127.f*float(s88m::sin(33.3*c.clock)),0,1);
}

// the note's finger (Expr.h): bend, pressure, slide and lift, the channel's and the note's own together (Mpe.cpp)
ExprValues Engine::expression(const Voice& v) const { return noteValues(v); }

// what a patch of units may hear besides the note (Graph.h): the instrument's knobs, and the track named in
// Neural 9's inputs, as it was mixed a block ago, before its fader and its mute (TRACK IN)
void Engine::tell(kind::Ctl& c, const Op& o, const Voice& v) const {
    c.x = expression(v);
    if (sharedReed(o) && v.t >= 0 && v.t < numTracks) {
        const auto& track = trk[size_t(v.t)];
        const int cc = track.sampler.cc[11];
        const float pedal = cc ? float(cc - 1) / 127 : 1.f;
        const float wheel = std::max(track.modWheel, modWheelUi);
        c.supply = pedal * (1 + .23f * wheel + .28f * c.x.press);
    }
    c.over = overKey(v); // (every block: the second finger comes down, or goes, while the note sounds)
    const int i = int(c.now - sampleClock);
    c.wide = kind::ownsEnvelope(o.type) && (o.env.over || o.env.m.n > 0);
    const Patch& p = patchOf(v); c.rack = (v.fresh || o.type == OP_BUILT) ? p.rack : v.rackNow;
    int from = -1; for (size_t k = 0; k < size_t(numOps); ++k) if (&p.ops[k] == &o) { from = p.n9Input[k].track; c.look = looksAt(v, int(k)); }
    if (o.type == OP_NET && from >= 0 && i >= 0 && i + 16 <= tapFrames) c.side = &subTapBuf[(size_t(numBuses) + size_t(from)) * size_t(maxBlock) + size_t(i)];
}

// ---- a rack's lamps (RackLook.h) follow one voice of its track: the newest whose key is down, else the newest there is
void Engine::lookBegin() {
    rackLook.take();
    rackLook.voice = -1;
    const int t = rackLook.list().track;
    if (t < 0 || t >= numTracks || !tapBank.trackWatched(t)) return;
    if (!tapBank.placeNeeds({ TAP_PLACE_TRACK, int8_t(t), -1 }, TAP_RACK)) return;
    const Voice* best = nullptr;
    for (int i = t * numVoices; i < (t + 1) * numVoices; ++i) {
        const Voice& v = voices[size_t(i)];
        if (!v.on || v.fadeStep > 0) continue;
        if (best && (best->held != v.held ? best->held : best->age > v.age)) continue;
        best = &v;
        rackLook.voice = i;
    }
}
RackLook* Engine::looksAt(const Voice& v, int op) const {
    if (rackLook.voice < 0 || &v != &voices[size_t(rackLook.voice)]) return nullptr;
    return op == rackLook.list().op ? &rackLook : nullptr;
}

void Engine::hears(kind::Ctl& c, const Voice& v) const {
    c.voice = v.pad >= 0 ? v.pad : v.layer >= 0 ? 0 : v.slot;
    c.accent = v.accent; c.slid = v.slid; c.struck = v.struck; c.played = v.played; c.circuit = v.circuit; c.muted = v.muted; c.stays = v.snd >= Track::PLUCKED;
}

// One player has one pair of drums: an operator of one sound (every pad of a kit that has its tabla there), or of one MANGLE
// layer of it. A track keeps eight pairs; the one longest unused gives way.
kind::Laid* Engine::drumsOf(const Voice& v, int op, uint64_t now) {
    if (v.t < 0 || v.t >= numTracks) return nullptr;
    const int key = (v.snd * (maxLayers + 1) + v.layer + 1) * numOps + op;
    kind::Laid* at = nullptr;
    for (auto& l : trk[size_t(v.t)].laid) {
        if (l.key == key) { at = &l; break; }
        if (at == nullptr || l.used < at->used) at = &l;
    }
    if (at->key != key) { at->clear(); at->key = key; }
    at->used = now + 1;
    return at;
}

// Advance only the recorded speed changes since the last key. A seek
// back or an edit reconstructs the same history from the beginning.
static unit::RotorStart rotorAt(RotorHistory& history, Snapshot& snapshot, int t,
                                int pg, int slot, int knob, double end, double sr,
                                double outside) {
    auto& song = snapshot.song;
    const auto& track = song.tracks[size_t(t)];
    const auto& patch = track.sound(pg);
    if (knob == 0 || end <= 0) return {};
    const bool rack = knob > 0;
    const auto* dial = rack ? &patch.rack[knob - 1] : &patch.ops[size_t(slot)].posZ;
    const SongLane* lane = nullptr;
    const SongLane::Way* way = nullptr;
    for (const auto& line : song.autos) for (const auto& w : line.ways) {
        const auto& d = w.to;
        if (d.kind == LK_SOUND && turnPlace(song, {d.f, d.a, d.b, d.c}) == dial) {
            lane = &line;
            way = &w;
        }
    }
    // CC1 on the stock rack goes to its effect's X control. Only
    // routes to ROTARY can change the speed of a tonewheel unit.
    float amount = 0;
    if (!track.rotorMoves.empty()) for (const auto& r : patch.mod) {
        if (r.src != 7 || r.via || r.dst <= 0) continue;
        const auto& d = dests()[size_t(r.dst)];
        if (rack ? d.field == F_RACK && d.op == knob - 1
                 : r.code == 22 || (d.field == F_OP_Z && d.op == slot))
            amount += r.amt / 100;
    }
    if (!lane && amount == 0) return {};

    const auto sample = [&](double beat) {
        return std::round(FreeFormEngine::beatsToSeconds(song, beat, outside) * sr);
    };
    const float base = lane ? 0.f : *dial;
    if (history.serial != snapshot.serial || pg != history.sound || history.at > end ||
        history.outside != outside || history.base != base || history.sr != sr) {
        history = {};
        history.serial = snapshot.serial;
        history.sound = pg;
        history.sr = sr;
        history.outside = outside;
        history.base = base;
        history.horn.rate = 1 - s88m::exp(-1 / (.45 * sr));
        history.drum.rate = 1 - s88m::exp(-1 / (1.8 * sr));
    }
    auto& horn = history.horn;
    auto& drum = history.drum;
    auto& at = history.at;
    auto& cc = history.cc;
    auto& turn = history.turn;
    const float top = rack ? 100.f : 127.f;
    while (at < end) {
        double until = end;
        while (amount != 0 && cc < track.rotorMoves.size()) {
            const auto& point = track.rotorMoves[cc];
            const double frame = track.timeBase == TB_BEATS ? sample(point.first)
                : std::round(point.first * sr);
            if (frame > at) { until = std::min(until, frame); break; }
            history.mod = point.second * amount;
            ++cc;
        }
        float value = *dial;
        if (lane) {
            // Same endpoint as LaneRun, even for a split host callback.
            const double next = 16 * (std::floor(at / 16) + 1);
            const double beat = FreeFormEngine::secondsToBeats(song, next / sr, outside);
            const double bar = song.loop[0] + beat * .25 + 1e-10;
            const float h = lane->height(bar), range = lane->hi - lane->lo;
            value = way->control.apply(lane->adds ? lane->base + (h - .5f) * range
                                                  : lane->lo + h * range);
            const auto& points = lane->points;
            const auto after = std::upper_bound(points.begin(), points.end(), bar,
                [](double b, const SongLane::Point& q) { return b < q.bar; });
            if (after != points.end()) {
                double edge = next;
                if (after == points.begin() || (after - 1)->curve == SongLane::STEP) {
                    const double frame = sample((after->bar - song.loop[0]) * 4);
                    edge = std::max(next, 16 * (std::ceil(frame / 16) - 1));
                }
                until = std::min(until, edge);
            }
        }
        const float z = std::clamp(value / top + history.mod, 0.f, 1.f);
        const double h = rotorHz(z) / sr;
        const float on = z < .02f ? 0.f : 1.f;
        if (at == 0) {
            history.initial = z;
            horn.speed = h;
            drum.speed = h * .86;
            turn = on;
        }
        history.changed |= z != history.initial;
        const double n = until - at;
        horn.advance(h, n);
        drum.advance(h * .86, n);
        const float step = float(n * 100 / sr);
        turn += std::clamp(on - turn, -step, step);
        at = until;
    }
    // The unmodified start path preserves the original float rounding.
    if (!history.changed && history.initial == std::clamp(*dial / top + history.mod, 0.f, 1.f))
        return {};
    const auto wrap = [](double x) { return float(x - std::floor(x)); };
    return {wrap(horn.turns), wrap(-drum.turns), float(horn.speed), float(drum.speed), turn};
}

void Engine::kindStart(OpState& s, const Op& o, const Voice& v, int note, float vel, uint32_t seed, uint64_t now) {
    kind::Ctl c;
    c.lfo = kindLfo(s, o, v);
    c.now = now; c.clock = double(int64_t(now - cardOrigin)) / sr;
    tell(c, o, v);
    if (o.type==OP_PHYS && o.wave==material::ModelIndex) {
        c.material=&patchOf(v).body;
        if (v.t>=0 && v.t<numTracks) c.lanes=trk[size_t(v.t)].lane;
    }
    const int registeredNote = v.pad >= 0 ? note : reg(v.t, note);
    lend(c, o, cur->bank, registeredNote);
    const bool tuned = v.pad < 0 && v.t >= 0 && v.t < numTracks &&
        (cur->song.tracks[size_t(v.t)].oct || (o.type == OP_GUITAR && keyTable(v.t)));
    c.key = noteHz(tuned ? keyPitch(v.t, note) : note);
    c.hz = o.fixed ? double(o.hz) : c.key * RATIOS[o.ratio] * s88m::pow(2.0, (double(o.coarse) * 100.0 + double(o.fine)) / 1200.0);
    c.sr = sr;
    c.bpm = bpmSong; c.pace = bpm;
    c.beat = beatAt(now);
    c.running = playing;
    c.root = cur->song.key; c.keys = keyTable(v.t);
    c.note = registeredNote;
    c.vel = vel;
    hears(c, v);
    c.seed = seed;
    if (v.t >= 0 && v.t < numTracks) {
        // (two operators, or two pads, struck by one note are two players: alike they would add up as one twice as loud)
        const uint32_t which = uint32_t(&s - v.ops) + 4 * uint32_t(v.pad + 1);
        auto& track = trk[size_t(v.t)];
        const uint32_t salt = 0x6E57u + uint32_t(note) + 128 * which;
        if (playing && rotary(o) && v.pad < 0) {
            const double beat = mode == 1 ? scorePlace(c.beat * 4) / 4 : c.beat;
            const double time = FreeFormEngine::beatsToSeconds(cur->song, beat, outsideBpm());
            const double frame = std::round(time * sr);
            // The graph owns a local clock. Direct wheels used the engine
            // clock, including the silence before PLAY on the first pass.
            if (wheel(o)) c.now = cardOrigin + uint64_t(frame);
            const auto& tr = cur->song.tracks[size_t(v.t)];
            if (!tr.rotorMoves.empty() || lanes.manuals)
                c.rotor = rotorAt(track.rotor[which], *cur, v.t, v.snd, int(which),
                                  o.rotaryKnob, frame, sr, outsideBpm());
            if (o.type == OP_NET) c.rotor.origin = track.manualOrigin;
        }
        if (pipes(o)) {
            const double place = scorePlace(c.beat * 4);
            if (playing) {
                const double time = FreeFormEngine::beatsToSeconds(cur->song, place / 4, outsideBpm());
                c.clock = std::round(time * sr) / sr;
                c.seed = hash32(cur->song.seed, uint32_t(v.t), touch::tick(place), salt);
            } else c.seed = diceAt(v.t, track.starts, salt);
        }
        if (sharedReed(o) && track.nextPos >= 0) {
            const uint32_t place = touch::tick(scorePlace(track.nextPos));
            c.who = hash32(cur->song.seed, uint32_t(v.t), place, salt) | 1u;
        } else c.who = diceAt(v.t, track.starts, salt) | 1u;
    }
    // The track RNG also feeds control-rate modulators. A split host
    // block must not change the next hair contact or pluck.
    if (o.type == OP_PHYS && kind::woodOf(o.wave) >= 0) c.seed = c.who;
    c.soft = v.t >= 0 && v.t < numTracks ? trk[size_t(v.t)].soft : 0.f; // (THE PEDALS: the soft pedal as the note starts)
    c.pos = kind::clip(o.pos / 127, 0, 1);
    c.posY = kind::clip(o.posY / 127, 0, 1);
    c.posZ = kind::clip(o.posZ / 127, 0, 1);
    c.drum = (v.pad >= 0);
    c.track = v.t;
    if (patchOf(v).body.anchored) qualities(c,o,patchOf(v).body);
    if (v.t >= 0 && v.t < numTracks) {
        const auto& rt=trk[size_t(v.t)];
        if (!v.over && v.gesture.slot>=0 && !c.drum && scoring()>0) {
            c.sings=cur->song.play.sings(v.t,scorePlace(4*c.beat)); c.scored=scoring();
        }
        perform(c,o,rt.performer,hasBellows(o)&&patchOf(v).player>0&&v.gesture.slot>=0?windOf(v.t,now):Chest{},v.gesture,patchOf(v),rt.lane);
        articulate(c,o,rt.lane);
    }
    // Only the direct kettle-drum preset, never the standalone KETTLE operator.
    // Vary a new blow, not a bend or a slur that retunes the same head.
    // Velocity and strike radius are judgments (docs/STRUCK.md).
    if (o.type == OP_BUILT && o.wave == 9 && patchOf(v).source == PatchVoice::Source::Direct) {
        touch::Dice hand(c.who);
        const float range = float(std::min(1., 220 / c.hz));
        c.vel = kind::clip(c.vel + .08f * range * hand.bi(), 0, 1);
        c.posY = kind::clip(c.posY + .012f * range * hand.throw_(), 0, 1);
    }
    spread(c, o, unisonOf(o), 0);
    if (o.type == OP_HAND) c.laid = drumsOf(v, int(&s - v.ops), now);
    if (v.layer < 0 && !c.drum && c.track >= 0) { c.hand = &trk[size_t(v.t)].bowHand[&s - v.ops]; c.hand->taken = false; }
    s.kind.open = false;
    s.kind.shelf(c, true);
    kind::noteOn(s.kind, s.pl.buf, c);
    // (the bow was moving already: the note is as loud as the one it left)
    if(c.hand!=nullptr && c.hand->taken && !o.env.m.n)s.env=std::max(s.env,c.hand->env);
}

void Engine::kindBlock(OpState& s, const Op& o, const Voice& v, double hz, int n, float pos, float posY, float posZ, int nu, float det, uint64_t now, double key, bool fed) {
    kind::Ctl c;
    c.lfo = kindLfo(s, o, v);
    c.now = now; c.clock = double(int64_t(now - cardOrigin)) / sr;
    tell(c, o, v);
    if (o.type==OP_PHYS && o.wave==material::ModelIndex) {
        c.material=&patchOf(v).body;
        if (v.t>=0 && v.t<numTracks) c.lanes=trk[size_t(v.t)].lane;
    }
    const int registeredNote = v.pad >= 0 ? v.note : reg(v.t, v.note);
    lend(c, o, cur->bank, registeredNote);
    c.hz = hz;
    c.key = key;
    c.fed = fed;
    c.sr = sr;
    c.bpm = bpmSong; c.pace = bpm;
    c.beat = beatAt(now);
    c.running = playing;
    c.root = cur->song.key; c.keys = keyTable(v.t);
    c.n = n;
    c.way = v.pitch - v.pitchTarget;
    c.note = registeredNote;
    c.vel = v.vel;
    hears(c, v);
    c.seed = v.seed;
    c.pos = pos;
    c.posY = posY;
    c.posZ = posZ;
    c.env = kind::ownsEnvelope(o.type) ? (s.done ? 0.f : 1.f) : s.env; // (one laid over it is not the model's to know)
    c.held = s.st == 1 || s.st == 2 || (s.st == 4 && o.env.ring && !s.fast);
    c.drum = (v.pad >= 0);
    c.track = v.t;
    if (patchOf(v).body.anchored) qualities(c,o,patchOf(v).body);
    if (v.t >= 0 && v.t < numTracks) {
        const auto& rt=trk[size_t(v.t)];
        if (!v.over && v.gesture.slot>=0 && !c.drum && scoring()>0) {
            c.sings=cur->song.play.sings(v.t,scorePlace(4*c.beat)); c.scored=scoring();
        }
        if (!v.over && v.gesture.slot>=0 && c.held && !c.drum && !(o.type == OP_PHYS && kind::pluckedSection(o.wave))) {
            // Leave room for a written crescendo on top of the bow's phrase.
            const auto& loud = cur->song.play.loud;
            const bool hairpin = size_t(v.t) < loud.size() && loud[size_t(v.t)].size() > 1;
            const float limit = hairpin && onBow(o) ? 12.f : 9.f;
            c.lean=std::clamp(leaning(v.t,scorePlace(4*c.beat))-v.gesture.lean,-limit,limit);
        }
        perform(c,o,v.over ? rt.before : rt.performer,hasBellows(o)&&patchOf(v).player>0&&v.gesture.slot>=0?windOf(v.t,now):Chest{},v.gesture,patchOf(v),rt.lane);
        if (pipes(o) && rt.organ.pallets >= 0)
            c.supply = 1 - .5f * rt.organ.pressure(now);
        articulate(c,o,rt.lane);
        // Clear a neighbouring course to resolve a microtonal step.
        // Ordinary tuning keeps the instrument's own release.
        if (!c.held && !v.held && !c.drum && !o.fixed && c.player > 0 && microtonal(v.t) &&
            (o.type == OP_GUITAR || (o.type == OP_PHYS && kind::woodOf(o.wave) >= 0))) {
            for (int j = 0; j < numVoices; ++j) {
                const Voice& next = voices[size_t(v.t * numVoices + j)];
                if (!next.on || !next.held || next.age <= v.age || next.snd != v.snd || next.layer != v.layer) continue;
                if (next.gesture.start <= v.gesture.start + uint64_t(.012 * sr)) continue; // chord attack
                const int step = std::abs(next.note - v.note);
                if (step > 0 && step <= 5) { c.nextString = true; break; }
            }
        }
    }
    spread(c, o, nu, det);
    // (a note that was taken away and is fading, or that a take which is over left ringing, is no longer in anyone's hands: it left
    // a cuica's thumb where it had been)
    if (v.layer < 0 && !c.drum && c.track >= 0 && v.fadeStep <= 0 && !v.over) c.hand = &trk[size_t(v.t)].bowHand[&s - v.ops];
    s.kind.shelf(c);
    kind::control(s.kind, s.pl.buf, c);
}

} // namespace s88
