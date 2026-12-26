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
static void perform(kind::Ctl& c,const Op& o,const Performer& p,const Gesture& g,
                    const Patch& patch,const float* lanes) {
    if (o.type==OP_BUILT) c.lanes=lanes;
    if (patch.player<=0 || g.slot<0 || c.drum) return;
    const float amount=patch.player*.01f;
    c.handling=amount*patch.handling*.02f;
    const float time=c.now>g.start ? float((double(c.now-g.start))/c.sr) : 0;
    c.player=amount;
    c.previous=g.previous;
    c.connection=amount*g.connection;
    const float dt=p.seconds(c.now,c.sr);
    const float movement=g.previous<0 ? 0.f : kind::clip(float(std::abs(c.note-g.previous))/9.f,0,1);
    c.shift=movement*c.connection;
    const float touch=amount*(g.touch+.65f*g.phrase);
    const float attack=amount*(1-.8f*g.connection)*(1-.25f*g.phrase);
    const auto fittedOnset=[&](int model){
        return attack*(onsetProfile(model,c.vel,time)-1);
    };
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
    } else if (const int bowed=o.type==OP_PHYS ? kind::bowedOf(o.wave) : -1; bowed>=0) {
        c.posY=kind::clip(c.posY+.026f*touch,0,1);
        c.pos=kind::clip(c.pos*(1+.21f*fittedOnset(kind::bowedLike(bowed))+.035f*touch-.075f*c.shift),0,1);
        const auto h=bow::hold(kind::bowedLike(bowed),c.note,c.vel,c.seed,c.clock,time,amount);
        c.bowMotion=h.speed;
        c.hz*=h.pitch;
    }
    if (o.type==OP_PHYS && lanes[LD_BOW_SPEED]<0) {
        // Reverse over the last fraction of each stroke. A slur consumes
        // the remaining bow instead of re-starting from the frog.
        const float path=g.bowPath(time);
        const int pass=int(path);
        const float edge=std::min(path-float(pass),1-(path-float(pass)));
        const float steady=kind::bowedOf(o.wave)>=0 ? c.bowMotion : 1.f;
        c.bowMotion=steady*g.stroke*(pass%2 ? -1.f:1.f)*
            (1-amount*(1-kind::clip(edge*45,0,1)));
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
        if (o.type==OP_WIND || o.type==OP_BRASS) {
            c.pos*=c.air;
            if (!paired) c.posY=kind::clip(c.posY+touch*.009f-c.shift*onset*.024f,0,1);
            if (!paired || g.connection>0)
                c.tongue=kind::clip(o.cons*.01f*(1-(paired?.18f:.58f)*c.connection)+(paired?0.f:.04f*touch),0,1);
        } else if (o.type==OP_PHYS && ((o.wave>=13 && o.wave<=15) || o.wave==kind::PHYS_MELODICA)) c.pos*=o.wave==14||o.wave==kind::PHYS_MELODICA?c.air:c.supply;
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
    const int i = int(c.now - sampleClock);
    const Patch& p = patchOf(v); c.rack = v.fresh ? p.rack : v.rackNow;
    int from = -1; for (size_t k = 0; k < size_t(numOps); ++k) if (&p.ops[k] == &o) { from = p.n9Input[k].track; c.look = looksAt(v, int(k)); }
    if (o.type == OP_NET && from >= 0 && i >= 0 && i + 16 <= tapFrames) c.side = &subTapBuf[(size_t(numGroups) + size_t(from)) * size_t(maxBlock) + size_t(i)];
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
    c.accent = v.accent; c.slid = v.slid; c.struck = v.struck; c.played = v.played;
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

void Engine::kindStart(OpState& s, const Op& o, const Voice& v, int note, float vel, uint32_t seed, uint64_t now) {
    kind::Ctl c;
    c.lfo = kindLfo(s, o, v);
    c.now = now; c.clock = double(int64_t(now - cardOrigin)) / sr;
    tell(c, o, v);
    if (o.type==OP_PHYS && o.wave==material::ModelIndex) {
        c.material=&patchOf(v).body;
        if (v.t>=0 && v.t<numTracks) c.lanes=trk[size_t(v.t)].lane;
    }
    lend(c, o, cur->bank, note);
    c.key = noteHz(note);
    c.hz = o.fixed ? double(o.hz) : c.key * RATIOS[o.ratio] * s88m::pow(2.0, (double(o.coarse) * 100.0 + double(o.fine)) / 1200.0);
    c.sr = sr;
    c.bpm = bpm;
    c.beat = beatAt(now);
    c.running = playing;
    c.root = cur->song.key;
    c.note = note;
    c.vel = vel;
    hears(c, v);
    c.seed = seed;
    if (v.t >= 0 && v.t < numTracks) {
        // (two operators, or two pads, struck by one note are two players: alike they would add up as one twice as loud)
        const uint32_t which = uint32_t(&s - v.ops) + 4 * uint32_t(v.pad + 1);
        c.who = diceAt(v.t, trk[size_t(v.t)].starts, 0x6E57u + uint32_t(note) + 128 * which) | 1u;
    }
    c.soft = v.t >= 0 && v.t < numTracks ? trk[size_t(v.t)].soft : 0.f; // (THE PEDALS: the soft pedal as the note starts)
    c.pos = kind::clip(o.pos / 127, 0, 1);
    c.posY = kind::clip(o.posY / 127, 0, 1);
    c.posZ = kind::clip(o.posZ / 127, 0, 1);
    c.drum = (v.pad >= 0);
    c.track = v.t;
    c.x = expression(v);
    if (patchOf(v).body.anchored) qualities(c,o,patchOf(v).body);
    if (v.t >= 0 && v.t < numTracks) {
        const auto& rt=trk[size_t(v.t)];
        perform(c,o,rt.performer,v.gesture,patchOf(v),rt.lane);
        articulate(c,o,rt.lane);
    }
    spread(c, o, unisonOf(o), 0);
    if (o.type == OP_HAND) c.laid = drumsOf(v, int(&s - v.ops), now);
    if (v.layer < 0 && !c.drum && c.track >= 0) { c.hand = &trk[size_t(v.t)].bowHand[&s - v.ops]; c.hand->taken = false; }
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
    lend(c, o, cur->bank, v.note);
    c.hz = hz;
    c.key = key;
    c.fed = fed;
    c.sr = sr;
    c.bpm = bpm;
    c.beat = beatAt(now);
    c.running = playing;
    c.root = cur->song.key;
    c.n = n;
    c.way = v.pitch - v.pitchTarget;
    c.note = v.note;
    c.vel = v.vel;
    hears(c, v);
    c.seed = uint32_t(v.number * 2654435761u + 1);
    c.pos = pos;
    c.posY = posY;
    c.posZ = posZ;
    c.env = s.env;
    c.held = s.st == 1 || s.st == 2;
    c.drum = (v.pad >= 0);
    c.track = v.t;
    c.x = expression(v);
    if (patchOf(v).body.anchored) qualities(c,o,patchOf(v).body);
    if (v.t >= 0 && v.t < numTracks) {
        const auto& rt=trk[size_t(v.t)];
        perform(c,o,v.over ? rt.before : rt.performer,v.gesture,patchOf(v),rt.lane);
        articulate(c,o,rt.lane);
    }
    spread(c, o, nu, det);
    // (a note that was taken away and is fading, or that a take which is over left ringing, is no longer in anyone's hands: it left
    // a cuica's thumb where it had been)
    if (v.layer < 0 && !c.drum && c.track >= 0 && v.fadeStep <= 0 && !v.over) c.hand = &trk[size_t(v.t)].bowHand[&s - v.ops];
    kind::control(s.kind, s.pl.buf, c);
}

} // namespace s88
