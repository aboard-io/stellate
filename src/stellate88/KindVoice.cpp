// The kinds of section 57 in a voice (Kinds.h): what the engine tells a kind's model at a note's start and once a
// control block. The model's memory is the operator's string (OpState::pl.buf), its state OpState::kind.
#include "EngineImpl.h"
#include "Tables.h"

namespace s88 {

namespace {
// the operator's sample and wavetable set, for the kinds that read one
void lend(kind::Ctl& c, const Op& o, const Bank& bank, int note) {
    c.op = &o;
    c.wave = o.wave;
    if (o.type == OP_ADD || o.type == OP_SPECTRA || o.type == OP_SPLICE || o.type == OP_FORMANT) { // (the zone under the key, as a SAMPLE's)
        int rr = 0;
        const int at = bank.pick(o.sample, note, 100, 0, rr, 0);
        const Sample* sm = at >= 0 && size_t(at) < bank.samples.size() ? &bank.samples[size_t(at)] : nullptr;
        c.smp = sm != nullptr && sm->data != nullptr && sm->length() >= 2 ? sm : nullptr;
    }
    if (o.type == OP_VECTOR) c.tab = o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0];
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

void Engine::kindStart(OpState& s, const Op& o, const Voice& v, int note, float vel, uint32_t seed, uint64_t now) {
    kind::Ctl c;
    c.lfo = kindLfo(s, o, v);
    c.now = now;
    lend(c, o, cur->bank, note);
    c.hz = o.fixed ? double(o.hz) : noteHz(note) * RATIOS[o.ratio] * s88m::pow(2.0, (double(o.coarse) * 100.0 + double(o.fine)) / 1200.0);
    c.sr = sr;
    c.bpm = bpm;
    c.note = note;
    c.vel = vel;
    c.seed = seed;
    c.soft = v.t >= 0 && v.t < numTracks ? trk[size_t(v.t)].soft : 0.f; // (THE PEDALS: the soft pedal as the note starts)
    c.pos = kind::clip(o.pos / 127, 0, 1);
    c.posY = kind::clip(o.posY / 127, 0, 1);
    c.posZ = kind::clip(o.posZ / 127, 0, 1);
    c.drum = (v.pad >= 0);
    spread(c, o, unisonOf(o), 0);
    kind::noteOn(s.kind, s.pl.buf, c);
}

void Engine::kindBlock(OpState& s, const Op& o, const Voice& v, double hz, int n, float pos, float posY, float posZ, int nu, float det, uint64_t now) {
    kind::Ctl c;
    c.lfo = kindLfo(s, o, v);
    c.now = now;
    lend(c, o, cur->bank, v.note);
    c.hz = hz;
    c.sr = sr;
    c.bpm = bpm;
    c.n = n;
    c.note = v.note;
    c.vel = v.vel;
    c.seed = uint32_t(v.age * 2654435761u + 1);
    c.pos = pos;
    c.posY = posY;
    c.posZ = posZ;
    c.env = s.env;
    c.held = s.st == 1 || s.st == 2;
    c.drum = (v.pad >= 0);
    spread(c, o, nu, det);
    kind::control(s.kind, s.pl.buf, c);
}

} // namespace s88
