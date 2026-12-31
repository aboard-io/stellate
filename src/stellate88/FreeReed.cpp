// FREE REEDS (docs/WIND.md 12): accordion, harmonica, harmonium, melodica, simulated. A brass tongue over a slot a little
// larger than itself: the air's pressure sets it swinging at its own pitch (a van der Pol limit: the swing grows from the
// first puff over a number of cycles, more of them the softer it is blown), and as it dips through the slot and out the
// other side it opens and shuts the way through. The flow is that opening's area times the root of the pressure
// (Bernoulli), held back by the air's own mass, so it rises slower than it is cut off: a train of pulses, bright and
// reedy, two a cycle when the tongue swings clear of both faces. The case, the hands or the horn after it send each
// frequency on (Radiation.h). A second bank, tuned a little apart, beats with the first (BANK).
// The mouth organs of Asia, a sho and a khaen, have one tongue in the side of a bamboo pipe for each note, and the pipe is
// tuned to the tongue: the pulses go into it and it answers at its own overtones, which are the note's, a hair sharp. So the
// low ones are lifted and the high ones slip off its peaks (PIPE). It fills over some cycles, and it goes on after the breath.
#include "Bore.h"
#include "Fit.h"
#include "Kinds.h"
#include "Model.h"
#include "Radiation.h"
#include "Touch.h"
#include <algorithm>
#include <cmath>

namespace s88::kind {
namespace {
using namespace wind;
// low, hi: the range fitted (MIDI); two: the second bank's pitch; bend: how far GAP bends the note (of its pitch);
// close: how much sooner a harder tongue is cut off; shake: how much the air shakes the tongue as it passes (the
// accordion's by its recordings: between its partials they are 60 dB down)
struct FreeDef { int low, hi; float two, bend, shake; };
const FreeDef DEFS[6] = { { 28, 108, 1.005f, .012f, .00006f }, { 48, 101, 1.12f, .115f, .0004f }, { 36, 88, 1.001f, .012f, .0004f }, { 53, 89, 1.004f, .02f, .0004f },
    { 69, 90, 1, .008f, .0002f }, { 57, 81, 1, .012f, .0003f } };
enum { SHO_REED = 4, KHAEN_REED };
constexpr int LIKE[6] = { 0, 1, 2, 3, 2, 2 }; // whose fitted tongue it has: the harmonium's, for the two nothing was fitted for
constexpr radiation::Table PIPE_RAD[2] = {
    { 3, 3.0f, { { 1, 500.f, -5.f, .7f }, { 0, 3300.f, 6.f, .9f }, { 2, 9500.f, -9.f, .7f } } },
    { 4, 2.6f, { { 1, 230.f, -4.f, .7f }, { 0, 850.f, 3.f, 1.f }, { 0, 2200.f, 5.f, 1.f }, { 2, 7000.f, -10.f, .7f } } } };

struct Tongue {
    float x, v, a, b, hzr;
    void tune(double hz, double sr) { const double w = 2 * PI * hz / sr; a = float(s88m::cos(w)); b = float(s88m::sin(w)); }
    // the swing: a rotation, its size drawn to `size` at `grow` a sample (and dying at the same rate with no air)
    float step(float size, float grow, float kick) {
        const float r2 = x * x + v * v, s2 = size * size;
        const float g = s2 > 1e-8f ? grow * (1 - r2 / s2) : -grow;
        const float k = 1 + (g < -0.3f ? -0.3f : g);
        const float nx = (a * x + b * v) * k + kick, nv = (a * v - b * x) * k;
        x = snap0(clip(nx, -8, 8)); v = snap0(clip(nv, -8, 8));
        return x;
    }
};
// A felt stop excites one short, low vibration, with no broadband impulse
// in the output. The second contact on closing is quieter.
struct Pallet {
    float a, b, x, y, impulse;
    int left, duration;
    void set(double sr, double hz, float force) {
        const double loss = s88m::exp(-1 / (.006 * sr));
        a = float(2 * loss * s88m::cos(2 * PI * hz / sr));
        b = float(loss * loss);
        impulse = force * float(s88m::sin(2 * PI * hz / sr));
        duration = int(.055 * sr);
        strike(1);
    }
    void strike(float strength) {
        y -= strength * impulse;
        left = duration;
    }
    float tick() {
        if (!left) return 0;
        --left;
        const float z = a * x - b * y;
        y = x;
        x = z;
        return z;
    }
};

struct Bank {
    Pallet pallet;
    int wait; // whole samples until the second tongue opens, negative once open
    bool speaking, started, onTrack;
    float lag, offset;
    float response, split, center, colour, colourK, shade;
    Tongue reeds[2];
    float flow[2], target, pressure, airRate, mix, mixT, rest, restT;
    float thick, leak, kUp, kDown, size, grow, rate, share, hiss;
    float dc, dcy, dcr, hp, hpK, gain, drive, ring;
    int model;
    float own, shift;    // (this reed, this time: how soon its pallet opens. own: as thrown; shift: by as much as there is a player)
    Biquad air, down, mouth;
    float mouthK;
    double pipe;         // the bamboo: once there and back, in samples; what comes back, and its losses
    float back, wall, wallK; int w;
    Rng noise;
    radiation::Radiator radi;
};
static_assert(sizeof(Bank) <= stateBytes, "the free reeds' state fits an operator's");

// Keyboard free reeds and the harmonica. Start from the same tongue and
// slot dimensions as before. Only the supply and the valves are different.
void voiceBank(Bank& s, const Ctl& c, double hz, float vel, bool first) {
    const bool mouth = s.model == 1, reservoir = s.model == 2;
    const float soft = 1 - vel, damp = clip(c.damping, 0, 1);
    const float bass = clip(float(180 / hz), .14f, 2.f);
    if (first) {
        touch::Dice d(c.gesture());
        s.noise.s = d.s;
        s.own = d.bi();
        s.response = 1 + .22f * s.own;
        // The second tongue has a longer path and a different compliance.
        // It cannot accumulate phase until the pallet clears its slot.
        const float lag = (.002f + .004f * d.uni()) * (1 + bass + soft);
        // The Table's fixed valves have no player control. Keep their whole
        // samples. On tracks keep the mean delay of the old truncation.
        s.onTrack = c.track >= 0;
        s.lag = s.onTrack ? float(c.sr * lag - .5) : float(int(c.sr * lag));
        s.reeds[1].v *= .65f + .45f * d.uni();
        // The tuning belongs to the key, independently of the stroke.
        // Parallel equal-strength banks would null whole groups of partials.
        touch::Dice key(uint32_t(c.note) * 0x53b1u + 3u);
        const float spread = .68f + .58f * key.uni();
        s.split = mouth ? 1.12f : 1 + (reservoir ? .0012f : .0039f) * spread;
        if (!mouth && c.held) {
            const float force = .034f * vel * (1 + .24f * s.own);
            s.pallet.set(c.sr, 165 + 60 * d.uni(), force);
        }
        s.speaking = c.held;
        s.colourK = float(1 - s88m::exp(-2 * PI * 1550 / c.sr));
    }
    if (s.speaking && !c.held && !mouth) s.pallet.strike(-.47f);
    s.speaking = c.held;
    const float touch = std::min(1.5f, c.touch);
    const float effort = clip(c.pos / .866f * c.supply, 0, 1.57f);
    s.target = c.held ? effort * s.share * (1 + .046f * touch * s.own) : 0;
    // A small pressure differential takes longer to clear the valve.
    // The reservoir filters pump motion even after the valve has opened.
    const float open = (.006f + .004f * bass + (mouth ? .075f : .047f) * soft * soft)
        * s.response / (.45f + .55f * effort);
    const float ramp = reservoir && s.pressure > .8f * s.target ? .105f : open;
    const float decay = (.021f + .033f * bass) / (1 + 1.6f * damp);
    s.airRate = float(1 - s88m::exp(-1 / (c.sr * (c.held ? ramp : decay))));
    s.ring = float(1 / (2 * c.sr * decay));
    // A tongue is flat until the swing is established. Extra air loads it
    // again. Both reeds follow bends, including the mouth's GAP control.
    const float full = s.size * s.size * s.target;
    const float load = (mouth ? 6.f : 4.f) * (1 - effort) + .44f * touch * s.own;
    for (int k = 0; k < 2; ++k) {
        auto& reed = s.reeds[k];
        const float radius2 = reed.x * reed.x + reed.v * reed.v;
        const float rising = c.held ? clip(1 - radius2 / (.001f + full), 0, 1) : 0;
        const double pitch = hz * (1 + .00057762 * (load - 4.8f * rising));
        reed.tune(k ? std::min(pitch * s.split, .36 * c.sr) : pitch, 2 * c.sr);
    }
    s.grow *= float(std::max(1., 78 / hz)) / s.response;
    if (s.model == 0) {
        // Keep the dry rank forward in the middle of BANK. The endpoints
        // still select either rank alone. Match power for unrelated phases.
        const float dry = s.mixT, wet = 1 - dry;
        // A single rank loses more at a soft attack. Balance the octave
        // registration against the paired ranks without changing the joins.
        const float single = (dry - wet) * (dry - wet);
        s.gain *= .94f + single * (.10f + .29f * soft);
        s.mixT += .8f * dry * wet;
        const float other = 1 - s.mixT;
        s.gain *= std::sqrt((dry * dry + wet * wet) / (s.mixT * s.mixT + other * other));
    }
    // Recover the low-pressure loss through the reservoir and mouth.
    if (reservoir) s.gain *= 1.055f + .24f * soft;
    if (mouth) s.gain *= .94f + .18f * soft;
    s.drive = clip(.48f * (1 - effort) + .23f * soft + .38f * damp, -.18f, .85f);
    if (mouth) {
        // Tongue position shortens the oral cavity. Closing the hands
        // lowers the outlet resonance and masks the direct high partials.
        const float cup = damp;
        const float center = (2350 - 1350 * c.posY) * (1 - .53f * cup);
        if (first || center != s.center) {
            s.mouth.bandpass(center, 1.25 + cup, 1, c.sr);
            s.center = center;
        }
        s.mouthK = .27f + .72f * cup;
    }
}

template<bool played> void controlBank(Mem m, const Ctl& c, bool first) {
    auto& s = state<Bank>(m);
    if (first) {
        s.model = c.wave >= PHYS_MOUTH_ORGANS ? c.wave - PHYS_MOUTH_ORGANS + SHO_REED
            : c.wave == PHYS_MELODICA ? 3 : std::clamp(c.wave - 13, 0, 2);
    }
    const bool piped = s.model >= SHO_REED;
    const FreeDef& D = DEFS[s.model];
    const double fx = double(c.note - D.low) / double(D.hi - D.low), sr2 = 2 * c.sr; // (run at twice the rate)
    const auto fit = [&](const fitted::Line (&t)[4]) { return fitted::at(t[LIKE[s.model]], fx); };
    const float gap = c.posY;
    const double hz = clip(float(c.hz), 16, float(.36 * c.sr));
    const double hz0 = hz * double(1 - D.bend * (gap - .5f));
    if (!played) {
        s.reeds[0].tune(hz0, sr2);
        s.reeds[1].tune(std::min(hz * double(D.two), .36 * c.sr), sr2);
    }
    // ---- the player's air: BREATH and the key's velocity
    // (under its threshold a tongue lies still: the softest touches keep just over it, and are shaded the rest of the way)
    const float vel0 = clip(c.vel, 0, 1), under = vel0 < .33f ? .33f - vel0 : 0.f, vel = vel0 + .9f * under;
    if (first && !played) {
        touch::Dice d(c.loose > 0 ? c.dice : c.gesture());
        s.own = .55f * d.throw_();
    }
    s.shift = !played && c.loose > 0 ? float(s88m::exp2(double(std::min(1.5f, c.loose) * s.own))) : 1.f;
    s.share = float(s88m::pow(double(.32f + .864f * vel), FITP("uv", fit(fitted::FREE_UV))));
    s.target = c.held ? clip(c.pos, 0, 1) / .866f * s.share : 0; // (BREATH 110: as fitted)
    // ---- the tongue: its rest over the slot (GAP), the slot's depth, the leak round its edges, against its swing
    s.restT = float(FITP("rest", fit(fitted::FREE_REST))) * (.6f + .8f * gap);
    s.thick = float(FITP("thick", fit(fitted::FREE_THICK)));
    s.leak = float(FITP("leakw", fit(fitted::FREE_LEAK)));
    s.size = float(FITP("size", fit(fitted::FREE_SIZE)));
    s.grow = float(FITP("grow", fit(fitted::FREE_GROW)) * hz0 / sr2);
    const double fl = FITP("mass", fit(fitted::FREE_MASS)) * hz0;
    s.kUp = float(1 - s88m::exp(-2 * PI * std::min(fl, .45 * sr2) / sr2));
    s.kDown = float(1 - s88m::exp(-2 * PI * std::min(fl * FITP("cut", fit(fitted::FREE_CUT)), .48 * sr2) / sr2));
    s.hiss = float(FITP("hiss", fit(fitted::FREE_HISS)));
    s.mixT = piped ? 1.f : c.posZ;
    if (piped) { // (the end of a pipe lets out more of the highs; the finger off its hole at once unlocks it)
        const float tuned = clip(c.posZ, 0, 1);
        s.back = (c.held ? .84f : .6f) * tuned;
        s.wallK = float(1 - s88m::exp(-2 * PI * (s.model == SHO_REED ? 5200 : 3000) / c.sr));
        const double whole = c.sr / (hz * (1 + .012 * (1.2 - tuned)));
        s.pipe = std::clamp(whole - 1 / double(s.wallK) + .5, 1., double(memLen - 4));
    }
    s.rate = float(1 - s88m::exp(-1 / (.006 * c.sr)));
    // (soft notes are leaned into: recorded, 80 to 150 ms to speak at pp, 25 to 50 at ff; the lungs slower than the bellows)
    if (!played) {
        const double lean = c.held ? (s.model == 0 ? 6 : 12) * double((1 - vel) * (1 - vel)) : 0;
        s.airRate = float(1 - s88m::exp(-1 / (.0075 * (1 + lean) * double(s.shift) * c.sr)));
    }
    // Maker's voicing, in dB per octave.
    s.gain = 1.2f * float(s88m::pow(10.0, -double(under)))
        * float(s88m::pow(double(.32f + .864f * vel), FITP("lvlv", fit(fitted::FREE_LVLV))))
        * (1 - .5f * clip(c.damping, 0, 1))
        * float(s88m::exp(.11513 * FITP("even", fit(fitted::FREE_EVEN)) * s88m::log2(hz0 / 440)));
    if (first) {
        s.radi.set(piped ? PIPE_RAD[s.model - SHO_REED] : radiation::FREE_RAD[s.model], c.sr);
        s.air.bandpass(2600, .5, 1, c.sr);
        s.down.lowpass(std::min(.42 * c.sr, 18000.), .7, sr2);
        s.hpK = float(1 - s88m::exp(-2 * PI * 5000 / c.sr));
        s.dcr = float(s88m::exp(-2 * PI * 15 / c.sr));
        s.mix = s.mixT; s.rest = s.restT;
        // (the pallet opens: the first puff bends the tongue a little, a harder key more. A slow one bends it nearly as far: a low reed given a
        // quarter of it had not begun to sing when the note was over)
        const float k = float(FITP("kick", fit(fitted::FREE_KICK))) * (.3f + .7f * vel) * (c.loose > 0 ? clip(1 / (s.shift * s.shift), .8f, 1.5f) : 1.f);
        for (auto& r : s.reeds) { r.x = 0; r.v = k; }
    }
    if (played) {
        voiceBank(s, c, hz0, vel, first);
        if (first) s.mix = s.mixT;
    }
}
template<bool played> void startBank(Mem m, const Ctl& c) {
    state<Bank>(m).noise.s = c.seed | 1;
    controlBank<played>(m, c, true);
}
template<bool played> void blockBank(Mem m, const Ctl& c) { controlBank<played>(m, c, false); }

// a corner rounded over what the tongue moves in a sample, so the pulse's edge does not alias
inline float corner(float x, float w) { return x > w ? x : x < -w ? 0.f : (x + w) * (x + w) / (4 * w); }

template<bool played> float stepBank(Mem m, float pm) {
    auto& s = state<Bank>(m);
    s.mix += (s.mixT - s.mix) * s.rate;
    s.rest += (s.restT - s.rest) * s.rate;
    const float previous = s.pressure;
    s.pressure += (s.target - s.pressure) * s.airRate;
    if (played) s.pressure = snap0(s.pressure);
    const float p = clip(s.pressure, 0, 2.5f), root = std::sqrt(p);
    const float size = p > .02f ? s.size * root : 0.f; // (the swing grows as the root of the pressure over its threshold)
    const float n = s.noise.bi(), eddy = s.air.run(n);
    float y = 0;
    const float growth = s.grow * (.35f + .65f * std::min(p, 1.5f));
    const float kick = DEFS[s.model].shake * p * n + .02f * pm;
    const bool blowing = s.speaking && p > .06f;
    int opening = -1;
    float offset = 0;
    if (played && !s.started && blowing) {
        // Locate the crossing inside this sample, then add the second
        // path's delay before splitting its time into samples and fraction.
        s.started = true;
        opening = 0;
        // (struck again with the air already up, it opens at once)
        offset = s.onTrack && previous < .06f ? (.06f - previous) / (s.pressure - previous) : 0;
        const float second = offset + s.lag;
        s.wait = int(second);
        s.offset = second - float(s.wait);
    }
    if (played && s.started && s.speaking && s.wait >= 0) {
        if (s.wait-- == 0) {
            opening = 1;
            offset = s.offset;
        }
    }
    for (int i = 0; i < 2; ++i) {
        float q = 0;
        for (int k = 0; k < 2; ++k) {
            const float w = k ? 1 - s.mix : s.mix;
            if (w < .004f) continue;
            auto& r = s.reeds[k];
            const float was = r.x;
            float x = was;
            if (!played) x = r.step(size, growth, kick);
            else if (s.started && (!k || s.wait < 0)) {
                // Let the spring run freely as the pallet shuts. Freezing
                // it below threshold would store energy for a later swell.
                const float v = r.v;
                x = blowing ? r.step(size, growth, kick) : r.step(0, s.ring, 0);
                if (k == opening) {
                    // Only the part of each half-sample after opening counts,
                    // for both the swing and the air it displaces.
                    const float skip = clip(2 * offset - float(i), 0, 1);
                    r.x = x = x + skip * (was - x);
                    r.v += skip * (v - r.v);
                }
            }
            const float h = x + s.rest, d = std::abs(x - was) * 1.2f + 1e-3f;
            const float slit = s.leak + corner(h, d) + corner(-h - s.thick, d);
            const float u = slit * root * (1 + s.hiss * eddy);
            float& f = s.flow[k];
            f += (u - f) * (u > f ? s.kUp : s.kDown);
            if (played) f = snap0(f);
            q += w * f;
        }
        y = s.down.run(q);
    }
    const float dc = y - s.dc + s.dcr * s.dcy;
    s.dc = y; s.dcy = snap0(dc);
    s.hp = snap0(s.hp + (dc - s.hp) * s.hpK); // (a small source far off is heard by its flow's rise, not its flow)
    float out = dc - s.hp;
    if (s.model >= SHO_REED) {
        const int i = int(s.pipe); const float f = float(s.pipe - i);
        const float a = m.buf[(s.w - i) & (memLen - 1)], b = m.buf[(s.w - i - 1) & (memLen - 1)];
        s.wall += s.wallK * (a + (b - a) * f - s.wall);
        const float in = snap0((1 - .75f * s.back) * out + s.back * s.wall);
        m.buf[s.w & (memLen - 1)] = in; ++s.w;
        out = in;
    }
    float o = s.radi.run(out * s.gain);
    if (played) {
        const float shade = s.drive + .36f * std::max(0.f, 1 - p * 1.6f);
        s.shade += s.rate * (shade - s.shade);
        s.colour = snap0(s.colour + s.colourK * (o - s.colour));
        o += s.shade * (s.colour - o);
        if (s.model == 1) o += s.mouthK * snap0(s.mouth.run(o));
        else o += s.pallet.tick();
    }
    return o == o ? clip(o, -4, 4) : 0.f;
}
}
// The Table supplies its own valve motion and pressure.
const Model AIRBED_REED = { "AIRBED REED", startBank<false>, blockBank<false>, stepBank<false> };
const Model ACCORDION = { "ACCORDION", startBank<true>, blockBank<true>, stepBank<true> };
const Model HARMONICA = { "HARMONICA", startBank<true>, blockBank<true>, stepBank<true> };
const Model REED_ORGAN = { "REED ORGAN", startBank<true>, blockBank<true>, stepBank<true> };
const Model SHO = { "SHO", startBank<false>, blockBank<false>, stepBank<false> };
const Model KHAEN = { "KHAEN", startBank<false>, blockBank<false>, stepBank<false> };
const Model MELODICA = { "MELODICA", startBank<false>, blockBank<false>, stepBank<false> };
}
