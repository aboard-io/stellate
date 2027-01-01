// Scalar playback for direct instruments and Neural9. The vector backend
// in VoiceSimd.cpp consumes the same compiled operator programs.
#include "Neural9Pcm.h"
#include "Maths.h"
#include "Piano.h"
#include "StruckKeys.h"

namespace s88 {
using namespace eng;
void s88SetBlockSampleIdx(int idx);

// LAW COMPAND: the word holds mu-law (mu 255, as the telephone's and the 8-bit samplers' words): fine steps
// near zero, coarse ones near full scale, so a quiet tail keeps its detail at 8 bits and a loud one wears the grit
static float compand(float x, float steps) {
    constexpr float MU = 255, LN = 5.5451774f; // ln(1 + mu)
    const float a = std::min(std::fabs(x), 1.f);
    const float c = std::round(s88m::log1p(MU * a) / LN * steps) / steps;
    const float y = s88m::expm1(c * LN) / MU + (std::fabs(x) - a); // (beyond full scale: as it was)
    return x < 0 ? -y : y;
}

// a control block's samples, one voice at a time (the reference; VoiceSimd.cpp runs four voices at once)
float Engine::renderScalar(Voice& v, const VoiceBlock& blk, int i, float* place) {
    Engine& engine = *this;
    using K = n9::Kernel;
    using n9::PcmRead;
    const int n = blk.n;
    const Patch& P = engine.patchOf(v);
    const bool direct = P.source == PatchVoice::Source::Direct;
    const int sourcesInVoice = direct ? 1 : numOps;
    const Algo A = direct ? Algo{} : algoOf(P);
    float* outL = place ? place : engine.currentVoiceOut() != nullptr ? engine.currentVoiceOut() : &engine.trackBuf[size_t(v.t * 2 * engine.maxBlock)]; // (a split pad: its own strip, section 35)
    float* outR = outL + engine.maxBlock;
    float* outv = v.outv;
    const float* opLv = blk.opLv;
    const float* opPan = blk.opPan;
    const int* nus = blk.nus;
    const float* fbScale = blk.fbScale;
    const int* plD = blk.plD;
    const float *plC = blk.plC, *plG = blk.plG, *plS = blk.plS, *plBow = blk.plBow;
    const DrumParams* dp = blk.dp;
    const float fm = blk.fm, drive = blk.drive, vlev = blk.vlev, bits = blk.bits, hr = blk.hr;
    const double dacInc = blk.dacInc;
    const int crush = blk.crush, filt = blk.filt, filt2 = blk.filt2;
    for (int k = 0; k < 2; ++k) { // (a comb's lines, the first time the note needs them)
        auto& f = k ? v.flt2 : v.flt;
        if (isd::XFilter::combs(k ? filt2 : filt) && f.xf.line == nullptr && engine.lent->mems.take(v.combs[k], v.on)) f.xf.lend(v.combs[k]->buf);
    }
    if (filt) v.flt.set(filt, blk.fc, blk.rr, engine.sr, blk.grit, blk.ramp, blk.shape);
    if (filt2) v.flt2.set(filt2, blk.fc2, blk.rr2, engine.sr, blk.grit, blk.ramp, blk.shape2);
    if (crush) v.crushLp.set(engine.sr / (2.0 * (crush + 1)), engine.sr); // the crush's anti-alias filter, at its Nyquist
    float peak = 0;
    const bool tricks = blk.tricks;
    bool wrapped[4] = {}; // the chip tricks: which operators' phase came round (this sample, or the last for a later one)
    // ---- CHIP (section 63): the operators played as chip voices, and whether they are summed through the console's mixer
    bool chipOp[4] = {};
    const bool cOn = v.chip.on && P.chip.on;
    for (int k = 0; k < numOps; ++k) chipOp[k] = blk.program[k] == K::Chip;
    const bool console = cOn && P.chip.mix == CM_CONSOLE && (chipOp[0] || chipOp[1] || chipOp[2] || chipOp[3]);
    const bool onBus = console && engine.currentVoiceOut() == nullptr && engine.cur->song.tracks[size_t(v.t)].console; // (63.1: the CONSOLE bus)
    material::Body body;
    if (P.body.on) body.prepare(P.body, blk.baseHz, engine.sr);
    auto& organ = engine.trk[size_t(v.t)].organ;
    auto& plate=engine.trk[size_t(v.t)].stringBody;
    float notch[4]={}, opW[4]={};
    int stringKind[4]={};
    const bool woodSend = engine.currentVoiceOut() == nullptr && v.pad < 0 && Engine::woodOps(P) == 2;
    if (plate.family) for (int k = 0; k < sourcesInVoice; ++k) {
        const Op& ok=P.ops[size_t(k)];
        stringKind[k]=strings::Body::profile(P,ok);
        if(stringKind[k]){
            notch[k]=strings::Body::notch(stringKind[k],engine.reg(v.t,v.note));
            opW[k]=(ok.type==OP_PHYS && ok.wave==material::ModelIndex) ? clampf(P.body.mix[4],0.f,1.f) : 1.f;
        }
    }
    const bool n9MatAny = P.n9MatAny;
    const float n9EnvK = n9MatAny ? float(1.0 - s88m::exp(-1.0 / (0.004 * engine.sr))) : 0.f;
    for (int k = 0; k < sourcesInVoice; ++k) {
        auto& mic=v.ops[k].mic;
        const auto type=P.ops[k].type;
        if (!Capture::supports(type) || !(P.micPair || (mic && mic->ready))) continue;
        if (!mic && engine.lent->mics.take(mic,v.on)) mic->ready=false;
        if (mic) mic->prepare(P,type,P.ops[k].wave,engine.reg(v.t,v.note),float(engine.sr));
    }
    // (RackOuts.h) the AUX OUTs of the rack this voice plays that go to a bus: a bit each, and the voice's part of their buses
    const int auxGo = !direct && engine.currentVoiceOut() == nullptr && v.pad < 0 ? engine.auxRoute[v.t] : 0;
    RackOuts::Voice* av = auxGo ? engine.auxVoice(v) : nullptr;
    RackOuts* auxBus = av ? engine.rackOuts[v.t].get() : nullptr;
    if (av && av->on) for (int k = 0; k < 4; ++k) if (blk.program[k] == K::LiveTable) for (Juice& q : av->juice) q.set(engine.cur->song.waveJuice[size_t(P.ops[size_t(k)].liveProg)], float(engine.sr));
    // what each sample would ask of the patch and get the same answer, asked once for them all
    bool forced[4], sings[4], aside[4], miked[4];
    PcmRead pcm[4];
    // plain: an oscillator, a table, a sample, a drum or a choir in every slot, and nothing that ties the operators to one another
    // but the algorithm. The loop below is built twice, once with the rest known to be absent: it is most of a song's voices
    struckkeys::Output* keys[4] = {};
    bool plain = !n9MatAny && !P.body.on && !tricks;
    for (int k = 0; k < sourcesInVoice; ++k) {
        const Op& o = P.ops[size_t(k)];
        const K kernel = blk.program[k];
        if (kernel == K::PCM) pcm[k].open(v.ops[k], o, blk.smp[k]);
        // Wind and bowed models already interpret their modulation
        // input as pressure or force. Keep it separate from ring gain.
        forced[k] = (o.type == OP_PHYS && ((o.wave >= 9 && o.wave <= material::ModelIndex) || kind::bowedOf(o.wave) >= 0))
            || (o.type == OP_WIND && o.wave >= 4) || o.type == OP_WILD || o.type == OP_HAND;
        sings[k] = isSingingOp(o);
        miked[k] = v.ops[k].mic && v.ops[k].mic->ready && Capture::supports(o.type);
        plain = plain && !miked[k] && (n9::vectorizable(kernel) || kernel == K::Choir || kernel == K::Drum);
        auto& state = v.ops[k];
        if (state.mem && state.kind.opType == OP_STRUCK && state.kind.model != struckkeys::CLAV &&
            state.kind.model != struckkeys::VIBRAPHONE && state.kind.nu == 1) {
            auto& controls = struckkeys::output(state.pl.buf);
            if (!controls.ready) {
                controls.pan = opPan[k];
                controls.gain = vlev;
                controls.ready = true;
            }
            controls.defer = miked[k] || n9MatAny;
            keys[k] = &controls;
        }
        // an operator that goes to a bus by itself (Engine::mixOps)
        aside[k] = o.out > 0 && o.out <= engine.cur->song.nBuses && engine.currentVoiceOut() == nullptr && ((engine.opRoute[v.t] >> (o.out - 1)) & 1);
    }
    const auto sendRoom = [&](int k, int j, float l, float r) {
        if (!pipes(P.ops[size_t(k)]) || place || engine.currentVoiceOut() || !organ.room) return;
        organ.fed = true;
        const float gain = .3f * vlev * (v.fadeStep > 0 ? v.fade : 1.f);
        organ.room->input[size_t(i + j)] += .5f * (l + r) * gain;
    };
    const bool chain = filt || filt2 || P.drive > 0;
    const float gk = (filt || filt2) && hr <= 1 ? 1.4f / std::sqrt(drive) * hr : 1 / std::sqrt(drive) * hr, di = drive / hr; // (a singer's sum in the straight part wants no lift)
    // Both model paths exchange energy with the same bridge. A direct
    // instrument has no modulation input, ring gain or feedback to resolve.
    auto tickModel = [&](int k, int j, float reaction, float excitation, float ringGain, float sign, float& wide) {
        OpState& s = v.ops[k];
        kind::Mem mem{s.pl.buf, s.kind.st, reaction};
        mem.side = &wide;
        float incident = 0;
        if (stringKind[k]) {
            auto& f = plate.frame(i + j);
            mem.returning = f.centre + notch[k] * f.rock;
            mem.incident = &incident;
        }
        float mono = s.kind.tick ? s.kind.tick(mem, excitation) * ringGain * sign : 0.f;
        if (s.kind.open) mono = s.kind.opened(mono);
        if (mem.incident && opLv[k] > 0 && opW[k] > 0 && std::isfinite(incident))
            plate.couple(i + j, clampf(incident, -2, 2), notch[k], opW[k]);
        return mono;
    };
    // Hand edits arrive once per host block. Bound the remaining step
    // between samples even for a full throw at low pitch.
    const float slew = float(1 / (.005 * engine.sr));
    auto glide = [slew](float& value, float target) {
        if (target != value) value += std::clamp(target - value, -slew, slew);
        return value;
    };
    auto panSource = [&](int k, int j, float mono, float level, float wide, bool ring, float ringIn,
                         float sign, float& left, float& right) {
        const float out = mono * level, pan = keys[k] ? glide(keys[k]->pan, opPan[k]) : opPan[k];
        if (miked[k]) {
            OpState& s = v.ops[k];
            const Op& o = P.ops[size_t(k)];
            const bool grand = o.type == OP_PIANO;
            const float action = grand && s.kind.tick && !ring && !n9MatAny ? piano::actionTap(s.pl.buf) * sign : 0.f;
            if (grand && P.micPair && !o.out && !engine.currentVoiceOut())
                engine.bridgeBuf[size_t(v.t * engine.maxBlock + i + j)] += out * vlev * .3f * (v.fadeStep > 0 ? v.fade : 1.f);
            s.mic->tick(mono, action, grand, left, right);
            left *= level * (1 - pan);
            right *= level * (1 + pan);
            if (wide != 0 && !n9MatAny && Capture::wide(o.type)) {
                const float w = wide * level * (ring ? ringIn : 1.f) * sign;
                left -= w * (1 - pan);
                right += w * (1 + pan);
            }
        } else {
            left = out * (1 - pan);
            right = out * (1 + pan);
            if (wide != 0 && !n9MatAny) {
                const float w = wide * level * (ring ? ringIn : 1.f) * sign;
                left -= w * (1 - pan);
                right += w * (1 + pan);
            }
        }
        if (keys[k] && keys[k]->defer && keys[k]->swing != 0) {
            const float side = keys[k]->swing, mid = std::sqrt(1 - side * side);
            left *= mid - side;
            right *= mid + side;
        }
    };
    // Select once per control block. Keep a single DAC, filter and fade path.
    enum class Mode { Plain, Patched, Direct };
    const auto samples = [&](auto mode) {
    constexpr bool PLAIN = decltype(mode)::value == Mode::Plain;
    constexpr bool DIRECT = decltype(mode)::value == Mode::Direct;
    constexpr bool PATCHED = decltype(mode)::value == Mode::Patched;
    int slots[4] = { 0, 1, 2, 3 }, nSlots = 4;
    for (int j = 0; j < n; ++j) {
        if (!PLAIN) s88SetBlockSampleIdx(i + j);
        const float at = float(v.bowAt + j + 1) / float(blk.bowStep ? CTL : n);
        float L = 0, R = 0;
        int auxed = 0;          // (this sample: the outputs with something of their own)
        float ax[2 * auxOuts];
        float curRaw[4] = {}, contact[4] = {};
        if constexpr (DIRECT) {
            OpState& voice = v.ops[0];
            if (opLv[0] != 0 || !voice.done) {
                float wide = 0;
                const float mono = P.ops.front().type == OP_DRUM
                    ? drumSample(voice.dr, dp[0], 0.f)
                    : tickModel(0, j, 0, 0, 1, 1, wide);
                const float level = blk.opLv0[0] + (opLv[0] - blk.opLv0[0]) * at;
                panSource(0, j, mono, level, wide, false, 1, 1, L, R);
                sendRoom(0, j, L, R);
            }
        } else for (int slot = 0; slot < nSlots; ++slot) {
            const int k = slots[slot];
            const Op& o = P.ops[size_t(k)];
            OpState& s = v.ops[k];
            const K kernel = blk.program[k];
            wrapped[k] = false;
            if (kernel == K::Silent || (opLv[k] == 0 && s.done)) { outv[k] = 0; curRaw[k] = 0; continue; }
            const int wv = blk.wave[k];
            float rsign = 1;
            eng::Sync sync;
            double master_ = 0; // (a unison's sync: its master's step; each copy has a master of its own, as far off its pitch)
            if (!PLAIN && tricks) { // (section 24) the test bit holds it at zero; hard sync restarts it; STELLATE 84 ring flips its sign
                if (blk.test[k]) {
                    for (int u = 0; u < 8; ++u) s.ph[u] = s.prev[u] = 0;
                    s.lfsr = 0x7FFFF;
                    s.nph = 0;
                    s.o2 = s.o1;
                    s.o1 = 0;
                    outv[k] = 0;
                    curRaw[k] = 0;
                    continue;
                }
                sync.on = false;
                if (const int m = blk.syncSrc[k]; m >= 0 && m != k) {
                    // where the master is at this sample (one that comes after this operator has not moved yet)
                    const double step = blk.inc[m][0];
                    if (n9::turns(blk.program[m], blk.wave[m]) && !blk.test[m] && !(opLv[m] == 0 && v.ops[m].done) && step > 1e-9 && step < 0.5) {
                        double phase = v.ops[m].ph[0];
                        bool round = wrapped[m];
                        if (m > k) { phase += step; round = phase >= 1; phase -= std::floor(phase); }
                        sync.on = eng::syncClean(o, wv, k, blk);
                        if (nus[k] > 1) { master_ = blk.base[m]; round = false; }
                        sync.since = phase / step;
                        sync.every = 1 / step;
                        if (round) for (int u = 0; u < 8; ++u) s.ph[u] = (sync.since - 1) * blk.inc[k][u]; // (it moves on by one below)
                    }
                }
                if (blk.ringSrc[k] >= 0) rsign = v.ops[blk.ringSrc[k]].ph[0] < 0.5 ? 1.f : -1.f;
            }
            float pm = 0, n9Pm = 0, n9Exc = 0;
            for (int m = 0; m < A.numMods[k]; ++m) pm += outv[A.mods[k][m]];
            pm *= fm;
            // Track feeds use the completed mix, so reciprocal routes never depend on render order.
            const auto& input = P.n9Input[size_t(k)];
            const int sources = numOps + (input.track >= 0);
            float feed = 0.f;
            if (!PLAIN && input.track >= 0 && i + j < engine.tapFrames) {
                const auto offset = (numBuses + input.track) * engine.maxBlock + i + j;
                const float x = engine.subTapBuf[size_t(offset)];
                if (std::isfinite(x)) feed = clampf(x, -1.f, 1.f);
            }
            if (!PLAIN && n9MatAny) {
                for (int src = 0; src < sources; ++src) {
                    if (src == k) continue;
                    const N9Patch& np = src == numOps ? input.route : P.n9Mat[size_t(src)][size_t(k)];
                    if (np.mode == N9P_OFF) continue;
                    const float d = np.amt * 0.01f;
                    const float ss = src == numOps ? feed : src < k ? curRaw[src] : v.n9Prev[src];
                    if (np.mode == N9P_FM) n9Pm += ss * d * 7.5f;
                    else if (np.mode == N9P_EXCITE) n9Exc += ss * d * 2.4f;
                }
                n9Pm = clampf(n9Pm, -18.f, 18.f);
                n9Exc = clampf(n9Exc, -4.f, 4.f);
            }
            // Native single-core programs and A/B graphs share the same patch
            // matrix. Graphs take excitation at the exciter, strings at the
            // delay line, other native sources at their pre-envelope output.
            const bool graph_ = !PLAIN && (kernel == K::Graph || kernel == K::VocalGraph);
            const float reaction = !PLAIN && P.body.on ? v.body.reaction[k] : 0.f;
            if (!PLAIN && (graph_ || kernel == K::String))
                n9Exc = clampf(n9Exc + reaction, -4.f, 4.f);
            const bool acoustic = !PLAIN && forced[k];
            const float pressure = acoustic ? clampf(reaction + n9Exc, -4.f, 4.f)
                : (o.type == OP_WIND || o.type == OP_BRASS || (o.type == OP_PHYS && o.wave <= 2)) ? reaction : 0.f;
            // The excitation already enters the physical solver. Do not mix
            // the source into the output again as a dry signal.
            if (acoustic) n9Exc = 0;
            const bool ring = A.ring[k];
            const float ringIn = pm / 2.2f;
            if (ring) pm = 0;
            if (!graph_) pm += n9Pm;
            const float fbk = o.fb != 0 && kernel != K::FM ? (s.o1 + s.o2) * 0.5f * fbScale[k] : 0;
            const int nu = nus[k];
            float sumL = 0, sumR = 0, mono = 0;
            float wide = 0; // (57.11: a model stereo by itself, half its right less its left)
            if (kernel == K::Choir || (!PLAIN && kernel == K::VocalGraph)) {
                float choirL = 0, choirR = 0;
                if (v.choirs[k]) v.choirs[k]->run((graph_ ? pm + n9Pm * 0.25f : pm) + reaction, choirL, choirR);
                sumL = choirL;
                sumR = choirR;
                if (graph_ && o.builtVoxMask != 3) {
                    const float mix = clampf(o.pos / 127.f, 0.f, 1.f);
                    const float weight = o.builtVoxMask == 1 ? 1.f - mix : mix;
                    const float other = weight < 0.995f && s.kind.tick
                        ? kind::tickBuilt(s.kind, s.pl.buf, (ring ? 0.f : pm + fbk) + n9Pm, n9Exc) * (ring ? ringIn : 1.f) * rsign
                        : 0.f;
                    sumL = choirL * weight + other * (1.f - weight);
                    sumR = choirR * weight + other * (1.f - weight);
                }
                mono = (sumL + sumR) * 0.5f;
            } else if (!PLAIN && kernel == K::String) {
                PluckState& pl = s.pl;
                const int D = plD[k];
                const float x = pl.buf[(pl.w - D) & (pluckLen - 1)];
                const float lp = (1 - plS[k]) * x + plS[k] * pl.x1; // the loop's low-pass
                pl.x1 = x;
                const float ap = plC[k] * (lp - pl.apY) + pl.apX; // the fractional delay (first-order allpass)
                pl.apX = lp;
                pl.apY = ap;
                float in = pm * 0.25f + n9Exc;
                if (plBow[k] > 0 && s.st && s.st < 4) in += (float(engine.throwOf(v) >> 8) / float(1 << 24) * 2 - 1) * plBow[k] * (0.4f + 0.6f * s.env);
                const float y = ap * plG[k] + in;
                pl.buf[pl.w & (pluckLen - 1)] = std::fabs(y) < 1e-20f ? 0.f : y; // no denormals in the string
                pl.w = (pl.w + 1) & (pluckLen - 1);
                // a DC blocker on the way out
                const float dc = y - pl.dc + 0.995f * pl.dcY;
                pl.dc = y;
                pl.dcY = dc;
                mono = dc;
            } else if (!PLAIN && kernel == K::LiveTable) {
                // (52, LIVE) the design run on this sample: IN its phase (phase modulation and feedback added, as an
                // oscillator's), its rate the samples a cycle (an LFO at 3 Hz the third harmonic at any pitch), KNOB 1
                // SHAPE (the table's X), 2 to 4 its settings; as loud as its print, its average let go (a 5 Hz high-pass)
                const double inc = blk.inc[k][0];
                double ph = s.ph[0] += inc;
                if (ph >= 1) { ph -= std::floor(ph); s.ph[0] = ph; wrapped[k] = true; }
                const float x = float(wrap(ph + pm + fbk));
                const auto& ks = engine.cur->song.waveSet[size_t(o.liveProg)];
                const float kn[mc::NKNOB] = { s.liveShape * 100, ks[0], ks[1], ks[2], 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50 };
                s.live->setRate(inc > 1e-9 ? 1 / inc : 1e9);
                float l = 0, r = 0;
                s.live->run(&x, &x, &l, &r, 1, kn, 120, 0, 0);
                if (const unsigned has = s.live->prog().aux) {
                    const float* q = s.live->auxOut + 8;
                    for (int p = 0; p < auxOuts; ++p) {
                        if (!(has & RackOuts::pair(p))) continue;
                        if (av && ((auxGo >> p) & 1) && A.out[k] && !ring) { ax[2 * p] = q[2 * p]; ax[2 * p + 1] = q[2 * p + 1]; auxed |= 1 << p; }
                        else { if (std::isfinite(q[2 * p])) l += q[2 * p]; if (std::isfinite(q[2 * p + 1])) r += q[2 * p + 1]; } // (no bus: into the main output)
                    }
                }
                const float loud = engine.cur->song.waveGain[size_t(o.liveProg)];
                s.liveG = s.liveG < 0 ? loud : s.liveG + (loud - s.liveG) * 0.0008f; // (a rack made as loud as it was: no step)
                if (auxed) { // (as the main output below, each with a hardware and a high-pass of its own)
                    if (!av->on) av->reset(s.juice);
                    const bool two = engine.cur->song.waves[size_t(o.liveProg)].wide;
                    const float down = float(1 - 2 * PI * 5 / engine.sr);
                    const float lv = blk.opLv0[k] + (opLv[k] - blk.opLv0[k]) * at; // (in a line across the block, as the main output's)
                    for (int c = 0; c < 2 * auxOuts; ++c) {
                        if (!((auxed >> (c >> 1)) & 1)) continue;
                        if (!two && (c & 1)) { av->juice[c] = av->juice[c - 1]; av->x[c] = av->x[c - 1]; av->y[c] = av->y[c - 1]; }
                        else {
                            const float w = av->juice[c].tick(std::isfinite(ax[c]) ? clampf(ax[c] * s.liveG, -4, 4) : 0.f), h = w - av->x[c] + av->y[c] * down;
                            av->x[c] = w; av->y[c] = std::fabs(h) < 1e-20f ? 0.f : h;
                        }
                        ax[c] = av->y[c] * lv * ((c & 1) ? 1 + opPan[k] : 1 - opPan[k]);
                    }
                }
                const bool parting = !s.liveWide && r != l && engine.cur->song.waves[size_t(o.liveProg)].wide;
                if (parting) { s.liveWide = true; s.juiceR = s.juice; s.liveXR = s.liveX; s.liveYR = s.liveY; } // (the same as the left until the first sample that differs)
                const float y = s.juice.tick(std::isfinite(l) ? clampf(l * s.liveG, -4, 4) : 0.f);
                const float hp = y - s.liveX + s.liveY * float(1 - 2 * PI * 5 / engine.sr);
                s.liveX = y; s.liveY = std::fabs(hp) < 1e-20f ? 0.f : hp;
                mono = s.liveY;
                if (s.liveWide) {
                    const float yr = s.juiceR.tick(std::isfinite(r) ? clampf(r * s.liveG, -4, 4) : 0.f);
                    const float hpR = yr - s.liveXR + s.liveYR * float(1 - 2 * PI * 5 / engine.sr);
                    s.liveXR = yr; s.liveYR = std::fabs(hpR) < 1e-20f ? 0.f : hpR;
                    mono = (s.liveY + s.liveYR) * 0.5f; // (the patch matrix and the feedback hear the middle)
                    wide = (s.liveYR - s.liveY) * 0.5f;
                }
            } else if (!PLAIN && chipOp[k]) { // (section 63: a chip voice)
                mono = chipSample(v.chip, P.chip, k);
                if (ring) mono *= ringIn;
            } else if (kernel == K::Drum) {
                mono = drumSample(s.dr, dp[k], pm);
            } else if (!PLAIN && kernel == K::Graph && nu == 1) {
                mono = s.kind.tick != nullptr ? kind::tickBuilt(s.kind, s.pl.buf, (ring ? 0.f : pm + fbk) + n9Pm, n9Exc) * (ring ? ringIn : 1.f) * rsign : 0.f;
            } else if (!PLAIN && kernel == K::Model && nu == 1) { // (section 57: a kind's model, a sample at a time)
                mono = tickModel(k, j, reaction, (ring ? 0.f : pm + fbk) + pressure, ring ? ringIn : 1.f, rsign, wide);
            } else for (int u = 0; u < nu; ++u) {
                float w = 0, side = 0;
                if (!PLAIN && master_ > 0) {
                    const double step = std::min(master_ * blk.umul[k][u], 0.5);
                    double& sampleAt = s.sm[u];
                    sampleAt += step;
                    if (sampleAt >= 1) { sampleAt -= std::floor(sampleAt); s.ph[u] = (sampleAt / step - 1) * blk.inc[k][u]; }
                    sync.since = sampleAt / step;
                    sync.every = 1 / step;
                }
                if (kernel == K::PCM) {
                    w = pcm[k].tick(s, u, blk.srate[k][u], pm, &side);
                    if (nu == 1) wide = side;
                } else if (!PLAIN && kernel == K::Model && stringKind[k] && s.kind.tick != nullptr) {
                    kind::Mem mem = kind::copyMem(s.kind, s.pl.buf, u);
                    float incident = 0;
                    auto& f = plate.frame(i + j);
                    mem.reaction = reaction;
                    mem.returning = f.centre + notch[k] * f.rock;
                    mem.incident = &incident;
                    w = s.kind.tick(mem, (ring ? 0.f : pm + fbk) + pressure);
                    if (opLv[k] > 0 && opW[k] > 0 && std::isfinite(incident)) {
                        const float share = 1.f / float(nu);
                        plate.couple(i + j, clampf(incident, -2.f, 2.f) * share, notch[k], opW[k] * share);
                    }
                } else if (!PLAIN && (kernel == K::Model || kernel == K::Graph)) w = s.kind.tick != nullptr ? kind::tickCopy(s.kind, s.pl.buf, u, ring ? 0.f : pm + fbk) : 0.f; // (57.2: a kind's unison, a copy of its model a voice)
                else if (!PLAIN && sync.on) w = syncedWave(s, o, wv, k, u, blk, pm, fbk, j, wrapped[k], sync);
                else w = opWave(s, o, wv, k, u, blk, pm, fbk, j, wrapped[k]); // (VoiceDsp.h: the lanes' too)
                if (ring) w *= ringIn;
                if (!PLAIN && tricks) w *= rsign;
                mono += w;
                if (nu > 1) {
                    const float pp = clampf(opPan[k] + blk.side[k][u], -1, 1);
                    sumL += (w - side) * (1 - pp);
                    sumR += (w + side) * (1 + pp);
                }
            }
            if (ring && (kernel == K::Choir || kernel == K::String || kernel == K::Drum)) mono *= ringIn;
            if (!PLAIN && tricks && (kernel == K::Choir || kernel == K::String || kernel == K::Drum)) mono *= rsign;
            if (!PLAIN && !graph_ && kernel != K::String && n9Exc != 0) {
                mono += n9Exc * float(nu);
                if (nu > 1 || kernel == K::Choir) { const float x = nu > 1 ? n9Exc / blk.uni[k] : n9Exc; sumL += x; sumR += x; }
            }
            // Apply raw pre-patch sample into Neural9 matrix memory before post-operators (avoid runaway feedback)
            if (!PLAIN && n9MatAny) {
                const float rawNow = std::isfinite(mono) ? clampf(mono, -2.5f, 2.5f) : 0.f;
                for (int src = 0; src < sources; ++src) {
                    if (src == k) continue;
                    const N9Patch& np = src == numOps ? input.route : P.n9Mat[size_t(src)][size_t(k)];
                    if (np.mode <= N9P_FM || np.mode == N9P_EXCITE) continue;
                    const float d = std::fabs(np.amt) * 0.01f;
                    const float ss = src == numOps ? feed : src < k ? curRaw[src] : v.n9Prev[src];
                    if (src == numOps) v.n9InEnv[k] += (std::fabs(feed) - v.n9InEnv[k]) * n9EnvK;
                    auto applyPost = [&](float x) -> float {
                        if (np.mode == N9P_RING) return x * (1.f - d) + (x * ss * 2.6f) * d;
                        if (np.mode == N9P_SUB)  return x * (1.f - 0.55f * d * std::fabs(ss)) - ss * d * 0.85f;
                        if (np.mode == N9P_FOLD) return x * (1.f - d) + s88m::sin((x * (1.f + 2.2f * d) + ss * 2.8f * d) * 1.5707963f) * d;
                        if (np.mode == N9P_MASK) {
                            const float ev = src == numOps ? v.n9InEnv[k] : v.n9Env[src];
                            return np.amt >= 0.f
                                ? x * ((1.f - d) + d * std::min(1.8f, ev * 3.5f))
                                : x * std::max(0.f, 1.f - d * std::min(1.f, ev * 3.2f));
                        }
                        return x;
                    };
                    mono = applyPost(mono);
                    // The console consumes the unipolar DAC input separately.
                    if (console && chipOp[k]) v.chip.uni[k] = clampf(applyPost(v.chip.uni[k]), 0.f, 1.f);
                    if (sings[k] || nu > 1) { sumL = applyPost(sumL); sumR = applyPost(sumR); }
                }
                curRaw[k] = rawNow;
                v.n9Env[k] += (std::fabs(rawNow) - v.n9Env[k]) * n9EnvK;
            }
            // (what modulates and feeds back is the copies' mean, so its depth does not grow with them; what is heard keeps its loudness)
            const float lv2 = blk.opLv0[k] + (opLv[k] - blk.opLv0[k]) * at, mean = nu == 1 ? mono : mono / float(nu), outm = mean * lv2;
            s.o2 = s.o1;
            s.o1 = mean;
            outv[k] = outm * 2.2f;
            if (A.out[k] && (PLAIN || !(console && chipOp[k]))) {
                float ol = 0.f, or_ = 0.f;
                if (sings[k]) { const float pp = opPan[k]; if (ring) { sumL *= ringIn; sumR *= ringIn; } ol = sumL * lv2 * (1 - pp); or_ = sumR * lv2 * (1 + pp); }
                else if (nu > 1) { ol = sumL * blk.uni[k] * lv2; or_ = sumR * blk.uni[k] * lv2; }
                else if (kernel == K::PCM && pcm[k].right) {
                    const float d = wide * lv2 * (ring ? ringIn : 1.f) * rsign;
                    ol = (outm - d) * (1 - opPan[k]); or_ = (outm + d) * (1 + opPan[k]);
                }
                else if constexpr (PLAIN) { ol = outm * (1 - opPan[k]); or_ = outm * (1 + opPan[k]); }
                else panSource(k, j, mono, lv2, wide, ring, ringIn, rsign, ol, or_);
                if (!PLAIN && !aside[k]) sendRoom(k, j, ol, or_);
                if (!PLAIN && woodSend && o.type == OP_PHYS && o.out == 0 && kind::woodOf(o.wave) >= 0) { // (one sound among others: to its own body, Engine::renderWood)
                    engine.woodBuf[size_t((v.t * numOps + k) * engine.maxBlock + i + j)] += .5f * (ol + or_) * vlev * .3f * (v.fadeStep > 0 ? v.fade : 1.f);
                    // (a section's players sit left and right: what differs between the ears stays, past the wood)
                    const float apart = kind::sectionOf(o.wave) && !n9MatAny ? wide * lv2 * (ring ? ringIn : 1.f) * rsign : 0.f;
                    ol = -apart; or_ = apart;
                }
                if (aside[k]) {
                    const float sg = vlev * 0.3f * (v.fadeStep > 0 ? v.fade : 1.f);
                    float* gL = engine.opSide(v.t, o.out - 1);
                    const int gix = i + j;
                    gL[gix] += ol * sg;
                    gL[gix + engine.maxBlock] += or_ * sg;
                } else {
                    if (!PLAIN && P.body.on) contact[k] = .5f*(ol+or_);
                    L += ol;
                    R += or_;
                }
            }
        }
        if (PLAIN && j == 0) { // (the silent ones have said so once)
            nSlots = 0;
            for (int k = 0; k < 4; ++k) if (blk.program[k] != K::Silent) slots[nSlots++] = k;
        }
        if (PATCHED && n9MatAny) { for (int q = 0; q < 4; ++q) v.n9Prev[q] = curRaw[q]; }
        if (PATCHED && onBus) { // (63.1: on the CONSOLE bus, its DACs' inputs there, at the voice's level; Engine::consoleBus mixes them)
            float pu, tr, nz;
            chipConsoleIn(v.chip, P.chip, opLv, chipOp, pu, tr, nz);
            const float g = vlev * (v.fadeStep > 0 ? v.fade : 1.f);
            const size_t q = size_t(v.t * engine.maxBlock + i + j);
            engine.busP[q] += pu * g;
            engine.busT[q] += (tr / 8227.f + nz / 12241.f) * g;
        } else if (PATCHED && console) { const float m = chipConsole(v.chip, P.chip, opLv, chipOp, engine.sr); L += m; R += m; } // (section 63: the console's mixer)
        if (PATCHED && P.body.on) body.tick(v.body,contact,L,R);
        // the DAC
        // the voice's word clock (RATE): a hold at its own rate, the voice's samples taken at its ticks (no
        // anti-alias filter, as a sampler's pitched-down sample) and its steps band-limited (polyBLEP, a sample
        // late): the images are a real hold's, not the engine's sample grid's. The chip's filter does not follow
        // the rate (Converter.h): the images above the word's Nyquist stay, as on the 12-bit drum samplers
        if (dacInc > 0) {
            float oL = v.dacY[0], oR = v.dacY[1], nL = v.dacL, nR = v.dacR;
            v.dacPh += dacInc;
            if (v.dacPh >= 1) {
                v.dacPh -= std::floor(v.dacPh);
                const float a = std::min(1.f, float(v.dacPh / dacInc)), b1 = 1 - a; // the tick was a samples ago
                const float hL = L - a * (L - v.dacX[0]), hR = R - a * (R - v.dacX[1]);
                const float dL = hL - v.dacL, dR = hR - v.dacR;
                oL += dL * 0.5f * a * a; oR += dR * 0.5f * a * a;
                nL = hL - dL * 0.5f * b1 * b1; nR = hR - dR * 0.5f * b1 * b1;
                v.dacL = hL; v.dacR = hR;
            }
            v.dacX[0] = L; v.dacX[1] = R;
            v.dacY[0] = nL; v.dacY[1] = nR;
            L = oL;
            R = oR;
        }
        if (bits > 0) {
            auto convert = [&](float x, float steps) {
                return blk.law ? compand(x, steps) : std::round(x * steps) / steps;
            };
            auto worn = [&](float x) {
                const float y = convert(x, bits);
                if (blk.wearMix == 1) return y;
                const float dry = blk.cleanBits > 0 ? convert(x, blk.cleanBits) : x;
                return dry + blk.wearMix * (y - dry);
            };
            L = worn(L);
            R = worn(R);
        }
        // a voice in the middle (left = right, so far this note) runs the crush, drive and filter once;
        // the first sample that differs hands the left channel's state to the right
        if (!v.stereo && L != R) {
            v.stereo = true;
            v.crushLp.s[1][0] = v.crushLp.s[0][0];
            v.crushLp.s[1][1] = v.crushLp.s[0][1];
            v.sat[1] = v.sat[0];
            v.flt.split();
            v.flt2.split();
        }
        if (crush) { // an anti-alias filter before the sample-and-hold
            L = v.crushLp.run(0, L);
            R = v.stereo ? v.crushLp.run(1, R) : L;
            if (v.crushN-- <= 0) { v.crushN = crush; v.crushL = L; v.crushR = R; }
            L = v.crushL;
            R = v.crushR;
        }
        // with a second filter, the first comes before the drive
        if (filt && filt2) { if (v.stereo) v.flt.tick(L, R); else L = R = v.flt.tickMono(L); }
        // the drive (tanh, anti-aliased by its antiderivative), into the filter; at DRIVE 0 the sound as it is
        if (chain) {
            const float curve = blk.curve0 + (blk.curve - blk.curve0) * at;
            const float push = blk.push0 + (blk.push - blk.push0) * at, lift = blk.lift0 + (blk.lift - blk.lift0) * at;
            const auto driven = [&](int c, float x) {
                if (curve <= 0) return x * (di * gk);
                const float in = x * di * push;
                if (j == 0 && blk.curve0 == 0) v.sat[c].take(in); // (it takes up from here)
                const float y = v.sat[c].run(in) * gk * lift;
                return curve >= 1 ? y : x * (di * gk) * (1 - curve) + y * curve;
            };
            L = driven(0, L);
            R = v.stereo ? driven(1, R) : L;
            if (isd::Filter* last = filt2 ? &v.flt2 : filt ? &v.flt : nullptr) { if (v.stereo) last->tick(L, R); else L = R = last->tickMono(L); }
        }
        float gain = (DIRECT && keys[0] ? glide(keys[0]->gain, vlev) : vlev) * 0.3f;
        if (v.fadeStep > 0) { // a stolen voice, fading out (Engine::steal)
            v.fade -= v.fadeStep;
            if (v.fade <= 0) { v.fade = 0; v.stop(); }
            gain *= v.fade;
        }
        L *= gain;
        R *= gain;
        const int ix = i + j;
        if (std::fabs(L) < 1e-20f) L = 0;
        if (std::fabs(R) < 1e-20f) R = 0;
        outL[ix] += L;
        outR[ix] += R;
        if (j == n - 1) { v.last[0] = L; v.last[1] = R; }
        if (PATCHED && auxed) {
            for (int c = 0; c < 2 * auxOuts; ++c) av->last[c] = 0;
            for (int p = 0; p < auxOuts; ++p) if ((auxed >> p) & 1)
                for (int c = 0; c < 2; ++c) { const float q = ax[2 * p + c] * gain; av->last[2 * p + c] = q; auxBus->side(p, c, engine.maxBlock)[ix] += q; }
            av->last[2 * auxOuts] = L; av->last[2 * auxOuts + 1] = R;
        }
        const float a = std::fabs(L) + std::fabs(R);
        if (a > peak) peak = a;
    }
    };
    if (direct) samples(std::integral_constant<Mode, Mode::Direct>{});
    else if (plain) { samples(std::integral_constant<Mode, Mode::Plain>{}); s88SetBlockSampleIdx(i + n - 1); }
    else samples(std::integral_constant<Mode, Mode::Patched>{});
    v.heard = std::max(peak, v.heard * std::max(0.f, 1 - float(n / (0.02 * engine.sr))));
    return peak;
}

} // namespace s88
