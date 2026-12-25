// TUTTI (docs/WILD.md): the orchestra hit. An orchestra struck all at once is a record, and has been played as one since the
// first samplers: its size, its throat and its length go with the key. So the engine keeps that record. It is our own:
// tools/wild/tutti.mjs seats some fifty players and sections, every one a model of ours, has them play one short C in five octaves,
// and writes four parts of it (strings and winds, brass, the low end, a cymbal) to TuttiRecord.inc. Here they are played back.
//
// The chord is the same people again, a third and a fifth up. The low end stays on the key's own note, so a chord is not mud.
// A record slowed to a quarter is a yawn and one hurried four times is an insect. Past an octave from the middle C it was made
// at, a key is therefore played by two copies an octave apart: everything in it is octaves, so it is still that note.
#include "Wild.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

#include "TuttiRecord.inc"

enum { STRINGS, BRASS = 2, FLOOR = 4, AIR = 5 }; // (the tracks: the first two have a left and a right)
constexpr float CENTRE = 0.009f;                 // seconds into the record to the middle of the attack (tutti.mjs's AT)
constexpr int HALVES = 4;                        // the record, and as it is at half the rate, a quarter and an eighth

// The record unpacked, once, as the program loads: its eight bits opened out, and the halved copies a hurried one is read from.
struct Reel {
    short all[TRACKS][2 * FRAMES + 4 * HALVES];  // (each copy with a silent frame before it and three after)
    static constexpr int from(int half) { return 2 * FRAMES - (2 * FRAMES >> half) + 4 * half; }
    const short* frame(int half, int track) const { return all[track] + from(half); }
    Reel() {
        float open[128];
        for (int i = 0; i < 128; ++i) open[i] = (s88m::exp(float(i) / 127 * 5.545177f) - 1) / 255; // (MU 255)
        for (int t = 0; t < TRACKS; ++t) {
            for (int i = 0; i < FRAMES; ++i) {
                const int v = TAPE[t][i];
                all[t][i + 1] = short(32000 * (v < 0 ? -open[-v] : open[v]));
            }
            for (int h = 1; h < HALVES; ++h) halve(all[t] + from(h - 1), all[t] + from(h), FRAMES >> h);
        }
    }
    static void halve(const short* x, short* to, int n) { // (a half-band filter of nineteen taps)
        static const float TAP[5] = { 0.31487f, -0.09409f, 0.04323f, -0.01821f, 0.00420f };
        const int last = 2 * n;
        for (int i = 0; i < n; ++i) {
            float y = 0.5f * x[2 * i + 1];
            for (int k = 0; k < 5; ++k) {
                const int d = 2 * k + 1, a = 2 * i + 1 - d, b = 2 * i + 1 + d;
                y += TAP[k] * float((a >= 0 ? x[a] : 0) + (b <= last ? x[b] : 0));
            }
            to[i + 1] = short(clip(y, -32000, 32000));
        }
    }
};
const Reel REEL {};

struct Head {
    double at, step; int half; float gain;
    // one track where the head is, by a cubic through four frames
    float read(int track) const {
        const int i = int(at); const float f = float(at - i);
        const short* p = REEL.frame(half, track) + i;
        const float a = p[0], b = p[1], c = p[2], d = p[3];
        return b + 0.5f * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    }
    bool over() const { return at >= double((FRAMES >> half) - 1); }
};
constexpr int VOICES = 3;
struct Tutti {
    Head head[VOICES][2];
    int octave, voices; float apart;             // the lower copy's octaves away from the key, and how much is the other's
    Ramp strings, brass, floor, air, loud;
    float t, rise, len, left, shut, fade;        // coming in, and LENGTH: how long until it is stopped, and how quickly
    Svf tone[2];
    float every, due, steps, held[2];            // the converter: how often it looks, and how finely
    NoDc out[2];
    bool said, silent;
};
// CHORD: nothing but octaves, a fifth, major, minor, a suspended fourth, diminished, two fourths
constexpr int CHORDS = 7, CHORD[CHORDS][VOICES] = { { 0, 0, 0 }, { 0, 7, 0 }, { 0, 4, 7 }, { 0, 3, 7 }, { 0, 5, 7 }, { 0, 3, 6 }, { 0, 5, 10 } };
constexpr int NOTES[CHORDS] = { 1, 2, 3, 3, 3, 3, 3 };

float percent(float v) { return clip(v / 100, 0, 1); }

void setTutti(Mem m, const Ctl& c) {
    Tutti& s = big<Tutti>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), key = s88m::log(float(c.hz) / 261.63f) / 0.693147f;
    const float force = clip(c.pos, 0, 1) * (0.15f + 0.85f * c.vel);
    const int chord = std::clamp(int(percent(o.cons) * (CHORDS - 0.01f)), 0, CHORDS - 1);
    if (!s.said) {
        // how far the speed follows the key: all the way for an octave, then less and less
        const float far = std::max(0.f, std::fabs(key) - 1);
        const float left = (key < 0 ? -0.75f : 0.6f) * far;      // (the octaves the speed does not make up)
        s.octave = int(std::floor(left)); s.apart = left - float(s.octave);
        s.voices = NOTES[chord];
        const float share = 1 / std::sqrt(1 + 0.6f * float(s.voices - 1));
        for (int v = 0; v < s.voices; ++v) for (int k = 0; k < 2; ++k) {
            Head& h = s.head[v][k];
            h.gain = share * (v ? 0.8f : 1.f) * std::sqrt(k ? s.apart : 1 - s.apart);
            h.half = -1;
        }
        s.said = true; s.shut = 1;
    }
    for (int v = 0; v < s.voices; ++v) for (int k = 0; k < 2; ++k) {
        Head& h = s.head[v][k];
        const float speed = s88m::exp2(key - float(s.octave + k) + float(CHORD[chord][v]) / 12);
        float step = speed * float(RATE) / sr;
        int half = 0;
        while (half < HALVES - 1 && step > 1.06f) { step *= 0.5f; ++half; }
        // (however slow it runs, the blow lands within 8 ms of the key)
        if (h.half < 0) h.at = std::max(0.f, CENTRE - 0.008f * speed) * float(RATE) / float(1 << half);
        else if (half != h.half) h.at *= s88m::exp2(float(h.half - half));
        h.half = half; h.step = step;
    }
    // harder is not only louder: the brass and the drums come forward, and everything opens
    const float seats = clip(c.posY, 0, 1), low = 2 * percent(o.dens), top = 2 * percent(o.breath);
    s.strings.to(TOP[0] * std::min(1.f, 2 * (1 - seats)), c.n);
    s.brass.to(TOP[1] * std::min(1.f, 2 * seats) * (0.35f + 0.75f * force), c.n);
    s.floor.to(TOP[2] * low * low * (0.4f + 0.7f * force), c.n);
    s.air.to(TOP[3] * top * top * (0.1f + 1.1f * force * force), c.n);
    s.loud.to((0.9f + 2.1f * force * force) / 32000, c.n);
    for (auto& f : s.tone) f.set(1300 * s88m::exp2(4.8f * force), 1950 * s88m::exp2(4.8f * force), sr);
    s.rise = 1 / ((0.0015f + 0.010f * (1 - force) * (1 - force)) * sr);
    // LENGTH, in the record's time as far as the key has it
    const float len = (0.05f + 0.9f * percent(o.damp)) * s88m::exp2(-0.4f * clip(key, -3, 3)) * sr;
    s.left += len - s.len; s.len = len; // (moved while it sounds, it is moved by that much)
    s.fade = s88m::exp(-1 / ((0.012f + 0.05f * percent(o.damp)) * sr));
    // GRIT: twelve bits at the record's own rate, down to five at a few thousand a second
    const float grit = clip(c.posZ, 0, 1);
    s.steps = grit > 0 ? s88m::exp2(12 - 7 * grit) : 0;
    s.every = grit > 0 ? std::max(1.f, sr / (32000 * s88m::exp2(-2.6f * grit))) : 1;
}
void startTutti(Mem m, const Ctl& c) { setTutti(m, c); }
float tickTutti(Mem m, float pm) {
    Tutti& s = big<Tutti>(m);
    const float strings = s.strings.next(), brass = s.brass.next(), floor = s.floor.next(), air = s.air.next(), loud = s.loud.next();
    if (s.silent) return 0;
    float ear[2] = { 0, 0 };
    bool any = false;
    const double lean = 1 + 0.05 * double(push(pm)); // (what feeds it leans on the reel)
    for (int v = 0; v < s.voices; ++v) for (int k = 0; k < 2; ++k) {
        Head& h = s.head[v][k];
        if (h.gain <= 0 || h.over()) continue;
        any = true;
        for (int e = 0; e < 2; ++e) ear[e] += h.gain * (strings * h.read(STRINGS + e) + brass * h.read(BRASS + e));
        if (v == 0) {
            const float under = 0.7071f * floor * h.gain * h.read(FLOOR), shine = 0.7071f * air * h.gain * h.read(AIR);
            ear[0] += under + shine; ear[1] += under + shine;
        }
        h.at = std::max(0., h.at + h.step * lean);
    }
    s.t += s.rise * (1 - s.t);
    if (s.left > 0) s.left -= 1; else s.shut *= s.fade;
    const float gate = s.t * loud * s.shut;
    float side[2];
    for (int e = 0; e < 2; ++e) {
        const float x = s.tone[e].low(ear[e] * gate);
        side[e] = x * (27 + x * x) / (27 + 9 * std::min(x * x, 9.f)); // (a tape's shoulder)
    }
    if (!any || s.shut < 1e-4f) s.silent = true;
    if (s.steps > 0) {
        if ((s.due -= 1) <= 0) { s.due += s.every; for (int e = 0; e < 2; ++e) s.held[e] = std::floor(side[e] * s.steps + 0.5f) / s.steps; }
        for (int e = 0; e < 2; ++e) side[e] = s.held[e];
    }
    const float l = knee(s.out[0].high(side[0])), r = knee(s.out[1].high(side[1]));
    if (m.side != nullptr) *m.side = 0.5f * (r - l);
    return 0.5f * (l + r);
}
} // namespace

const Model WILD_TUTTI = { "TUTTI", startTutti, setTutti, tickTutti };

} // namespace kind
} // namespace s88
