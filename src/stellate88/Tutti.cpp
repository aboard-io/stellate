// TUTTI (docs/WILD.md): the orchestra hit. An orchestra struck all at once is a record, and has been played as one since the
// first samplers: its size, its throat and its length go with the key. So the engine keeps that record, and it is our own:
// tools/wild/tutti.mjs has players and sections, every one a model of ours, make one stroke together, and writes four parts of it
// (strings and winds, brass, the low end, metal) to TuttiRecord.inc. Here they are played back.
//
// There are two. The stroke is a whole scored chord. The octaves are one note in five of them, and CHORD's other chords are the
// same people again, a third and a fifth up. The low end stays on the key's own note, so a chord is not mud.
// A record slowed to a quarter is a yawn and one hurried four times is an insect. Past an octave and a half from middle C a key is
// therefore played by two copies an octave apart: both records are the same chord an octave up, so it is still that chord.
//
// AGE is the record and the sampler it was put in: louder, flatter, one ear. GRIT is that sampler's converter. It looks at the
// sound so many times a turn of the record, so its steps, and the images they leave above the sound, go up and down with the key.
#include "Wild.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

#include "TuttiRecord.inc"

enum { STRINGS, BRASS = 2, FLOOR = 4, AIR = 5 }; // (the tracks: the first two have a left and a right)
constexpr int HALVES = 4;                        // the record, and as it is at half the rate, a quarter and an eighth

// The record unpacked, once, as the program loads: its eight bits opened out, and the halved copies a hurried one is read from.
struct Reel {
    short all[RECORDS * TRACKS][2 * FRAMES + 4 * HALVES];  // (each copy with a silent frame before it and three after)
    static constexpr int from(int half) { return 2 * FRAMES - (2 * FRAMES >> half) + 4 * half; }
    const short* frame(int half, int track) const { return all[track] + from(half); }
    Reel() {
        float open[128];
        for (int i = 0; i < 128; ++i) open[i] = (s88m::exp(float(i) / 127 * 5.545177f) - 1) / 255; // (MU 255)
        for (int t = 0; t < RECORDS * TRACKS; ++t) {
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
    int first, octave, voices; float apart;      // the record's first track; the lower copy's octaves from the key, and how much is the other's
    Ramp strings, brass, floor, air, loud, wide, drive;
    float t, rise, blow, ebb, len, left, shut, fade;        // coming in, and LENGTH: how long until it is stopped, and how quickly
    Svf tone[2]; Pole low[2], last[2]; float split, shine;
    float every, due, steps, held[2];            // the converter: how often it looks, and how finely
    NoDc out[2];
    bool said, silent;
};
// CHORD: the octaves alone, a fifth, major, minor, a suspended fourth, diminished, two fourths. The last is the stroke, as it was scored
constexpr int CHORDS = 8, STROKE = 7;
constexpr int CHORD[CHORDS][VOICES] = { { 0, 0, 0 }, { 0, 7, 0 }, { 0, 4, 7 }, { 0, 3, 7 }, { 0, 5, 7 }, { 0, 3, 6 }, { 0, 5, 10 }, { 0, 0, 0 } };
constexpr int NOTES[CHORDS] = { 1, 2, 3, 3, 3, 3, 3, 1 };

float percent(float v) { return clip(v / 100, 0, 1); }

void setTutti(Mem m, const Ctl& c) {
    Tutti& s = big<Tutti>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), key = s88m::log(float(c.hz) / 261.63f) / 0.693147f;
    const float force = clip(c.pos, 0, 1) * (0.15f + 0.85f * c.vel), age = percent(o.snap);
    const int chord = std::clamp(int(percent(o.cons) * (CHORDS - 0.01f)), 0, CHORDS - 1), record = chord == STROKE ? 0 : 1;
    if (!s.said) {
        // how far the speed follows the key: all the way for an octave and a half, then less and less
        const float far = std::max(0.f, std::fabs(key) - 1.5f);
        const float left = (key < 0 ? -0.75f : 0.6f) * far;      // (the octaves the speed does not make up)
        s.octave = int(std::floor(left)); s.apart = left - float(s.octave);
        s.voices = NOTES[chord]; s.first = record * TRACKS;
        const float share = 1 / std::sqrt(1 + 0.6f * float(s.voices - 1));
        for (int v = 0; v < s.voices; ++v) for (int k = 0; k < 2; ++k) {
            Head& h = s.head[v][k];
            h.gain = share * (v ? 0.8f : 1.f) * std::sqrt(k ? s.apart : 1 - s.apart);
            h.half = -1;
        }
        s.said = true; s.shut = s.blow = 1;
    }
    for (int v = 0; v < s.voices; ++v) for (int k = 0; k < 2; ++k) {
        Head& h = s.head[v][k];
        float step = s88m::exp2(key - float(s.octave + k) + float(CHORD[chord][v]) / 12) * RATE / sr;
        int half = 0;
        while (half < HALVES - 1 && step > 1.06f) { step *= 0.5f; ++half; }
        if (h.half >= 0 && half != h.half) h.at *= s88m::exp2(float(h.half - half));
        h.half = half; h.step = step;
    }
    const float turn = s88m::exp2(key - float(s.octave)); // how fast the record turns, against middle C
    // harder is not only louder: the brass and the drums come forward, and everything opens
    const float seats = clip(c.posY, 0, 1), low = 2 * percent(o.dens), top = 2 * percent(o.breath);
    const float* const most = TOP[record];
    s.strings.to(most[0] * std::min(1.f, 2 * (1 - seats)), c.n);
    s.brass.to(most[1] * std::min(1.f, 2 * seats) * (0.35f + 0.75f * force), c.n);
    s.floor.to(most[2] * low * low * (0.4f + 0.7f * force) * (1 - 0.6f * clip(key, -2, 0)), c.n); // (slowed, most of it goes under what can be heard)
    s.air.to(most[3] * top * top * (0.1f + 1.1f * force * force), c.n);
    // AGE: the desk and the record drive it into its own ceiling, so that the body stands as high as the blow
    s.wide.to(1 - 0.9f * age, c.n);
    s.drive.to((2.2f + 12 * age * age) / 32000, c.n);
    s.loud.to((0.3f + 0.7f * force * force) * (1.7f - 1.08f * age), c.n);
    s.split = poleK(260, sr); s.shine = poleK(15000 * std::min(turn, 1.f), sr); // (slowed, a sampler is as dark as it is slow)
    s.rise = 1 / ((0.0002f + 0.010f * (1 - force) * (1 - force)) * sr);
    s.ebb = s88m::exp(-turn / (0.06f * sr));
    // LENGTH, in the record's own time, so a low key is a long one
    const float len = (0.05f + 0.8f * percent(o.damp)) / turn * sr;
    s.left += len - s.len; s.len = len; // (moved while it sounds, it is moved by that much)
    s.fade = s88m::exp(-1 / ((0.010f + 0.05f * percent(o.damp)) / std::sqrt(turn) * sr));
    // GRIT: eight bits of a curve, down to four, and from every frame of the record to one in four
    const float grit = clip(c.posZ, 0, 1), looks = RATE * turn * s88m::exp2(-2 * grit);
    s.steps = grit > 0 ? 127 * s88m::exp2(-4 * grit) : 0;
    s.every = grit > 0 ? std::max(1.f, sr / looks) : 1;
    const float open = std::min(1300 * s88m::exp2(4.8f * force), grit > 0 ? 0.5f * looks : sr);
    for (auto& f : s.tone) f.set(open, 1.4f * open, sr);
}
void startTutti(Mem m, const Ctl& c) { setTutti(m, c); }

// the converter's curve: its steps are fine near silence and coarse at the top (MU 255, the record's own)
float coarse(float x, float steps) {
    const float a = s88m::log(1 + 255 * std::min(std::fabs(x), 1.f)) / 5.545177f;
    const float b = (s88m::exp(std::floor(a * steps + 0.5f) / steps * 5.545177f) - 1) / 255;
    return x < 0 ? -b : b;
}

float shoulder(float x) { const float q = std::min(x * x, 9.f); return clip(x * (27 + q) / (27 + 9 * q), -1, 1); } // (a tape's: never over 1)

float tickTutti(Mem m, float pm) {
    Tutti& s = big<Tutti>(m);
    const float strings = s.strings.next(), brass = s.brass.next(), floor = s.floor.next(), air = s.air.next();
    const float loud = s.loud.next(), wide = s.wide.next(), drive = s.drive.next();
    if (s.silent) return 0;
    float ear[2] = { 0, 0 };
    bool any = false;
    const double lean = 1 + 0.05 * double(push(pm)); // (what feeds it leans on the reel)
    for (int v = 0; v < s.voices; ++v) for (int k = 0; k < 2; ++k) {
        Head& h = s.head[v][k];
        if (h.gain <= 0 || h.over()) continue;
        any = true;
        for (int e = 0; e < 2; ++e) ear[e] += h.gain * (strings * h.read(s.first + STRINGS + e) + brass * h.read(s.first + BRASS + e));
        if (v == 0) {
            const float mid = 0.7071f * h.gain * (floor * h.read(s.first + FLOOR) + air * h.read(s.first + AIR));
            ear[0] += mid; ear[1] += mid;
        }
        h.at = std::max(0., h.at + h.step * lean);
    }
    s.t += s.rise * (1 - s.t);
    if (s.left > 0) s.left -= 1; else s.shut *= s.fade;
    if (!any || s.shut < 1e-4f) s.silent = true;
    const float mid = 0.5f * (ear[0] + ear[1]), side = 0.5f * wide * (ear[1] - ear[0]);
    float two[2] = { mid - side, mid + side };
    for (int e = 0; e < 2; ++e) {
        // (the low end is held on its own, and more gently: a wave squared by what is under it rattles, and the master's
        // mono bass, which turns the lows against the rest, would make spikes of it)
        const float x = s.tone[e].low(two[e] * drive), low = s.low[e].low(x, s.split);
        two[e] = 0.68f * shoulder(0.8f * low) + 0.6f * shoulder(1.4f * (x - low));
    }
    if (s.steps > 0) { // (a look falls between two of our frames, so this frame is part the last step and part the next)
        s.due -= 1;
        const float part = clip(-s.due, 0, 1);
        const bool looks = s.due <= 0;
        if (looks) s.due += s.every;
        for (int e = 0; e < 2; ++e) {
            const float last = s.held[e];
            if (looks) s.held[e] = coarse(two[e], s.steps);
            two[e] = looks ? last + part * (s.held[e] - last) : last;
        }
    }
    s.blow *= s.ebb;
    const float gate = s.t * loud * s.shut * (0.7f + 0.3f * s.blow); // (the blow stands a little over what it holds)
    const float l = knee(s.out[0].high(s.last[0].low(two[0] * gate, s.shine))), r = knee(s.out[1].high(s.last[1].low(two[1] * gate, s.shine)));
    if (m.side != nullptr) *m.side = 0.5f * (r - l);
    return 0.5f * (l + r);
}
} // namespace

const Model WILD_TUTTI = { "TUTTI", startTutti, setTutti, tickTutti };

} // namespace kind
} // namespace s88
