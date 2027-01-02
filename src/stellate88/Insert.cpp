#include "Insert.h"
#include "Looplab.h"
#include "LabBlocks.h"
#include "Taps.h"
#include "Net.h"
#include "NetInsert.h"
#include "Drone.h"
#include "Tabletop.h"
#include "FourthHand.h"
#include "ConsoleColor.h"
#include "Mangles.h"
#include "Ring.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

void InsertProc::prepare(double rate, bool withRing, bool lazyRing, bool lazyPack) {
    sr = rate;
    ringOk = withRing; ringLazy = lazyRing; packLazy = lazyPack;
    // (the audio thread is not running here: a ring asked for already is made at the new rate in place)
    delete ringStore.exchange(nullptr);
    const bool want = withRing && (!lazyRing || ringAsked.load(std::memory_order_acquire));
    for (auto& r : ring) r.assign(want ? size_t(sr * 3) : 0, 0);
    delete noticeStore.exchange(nullptr);
    if (noticeMade) { notices.reset(new AdvanceNotice(sr)); noticeMade = notices.get(); }
    // (the pack's programs: at once, or, lazy, at the new rate if a song has asked for them already)
    pks = packStore.load();
    if (!pks && !lazyPack) packStore.store(pks = new PackSet());
    if (pks) pks->prepare(sr, ring);
    if (!lazyPack) for (int k = 0; k < PackSet::PROGRAMS; ++k) if (!pks->has(k)) pks->make(k, sr, ring);
    if (fourth::Unit* u = fourthU.load(std::memory_order_acquire)) u->prepare(sr);
    if (mcm) mcm->prepare(sr);
    if (mc::Machine* m = mcNew.load()) m->prepare(sr);
    for (auto& store : libStore) if (auto* f = store.load()) f->prepare(sr);
    clean = false;
    reset();
}

void InsertProc::provisionRing(int t) {
    if (!insertRinged(t) || !ringOk || !ringLazy) return;
    if (ringAsked.exchange(true, std::memory_order_acq_rel)) return;
    auto* r = new RingStore();
    for (auto& c : r->ch) c.assign(size_t(sr * 3), 0);
    delete ringStore.exchange(r, std::memory_order_acq_rel);
}

// the effects that run on the pack: from Sponsor Duck, all but those that have a program of their own
bool InsertProc::packed(int t) {
    switch (t) {
    case INS_USER: case INS_EXT_HW: case INS_NOTICE: case INS_WEATHER:
    case INS_LOOPLAB: case INS_TEST_DELAY: return false;
    default: return t >= INS_LAUGH && !fxl::isLib(t);
    }
}

// Is what the slot asks for made already? (Reckon.h: then it takes nothing more.) An effect's settings are not in it, only
// what makes it another: a program, an impulse, a rack's cables, how early a shadow is
bool InsertProc::madeFor(const InsertSlot& s, const Song& song) const {
    if (s.type == INS_LOOPLAB) return looplab.load() && looplab.load()->allocated() >= Looplab::chunks(sr,song);
    if (s.type == INS_NOTICE) return noticeMade != nullptr && noticeMade->madeFor() == notice::lead(s.p[notice::EARLY], song.bpm, sr);
    if (lab::blockOf(s.type)==lab::Block::drive) {
        auto f=fuzzMade.load();
        return f && f->provided(s);
    }
    if (s.type == INS_MODLAB) { auto f=modMade.load(); return f && f->provided(s); }
    if (s.type == INS_VERBLAB) { auto f=verbMade.load(); return f && f->provided(s); }
    if (s.type == INS_DELAYLAB) {
        auto f=delayMade.load();
        return f && f->provided(s);
    }
    if (s.type != INS_USER) return true;
    if (s.drone) { const drone::Unit* u = droneU.load(std::memory_order_acquire); return u != nullptr && u->holds(*s.drone); }
    if (s.tabletop) { const tabletop::Unit* u = tabletopU.load(std::memory_order_acquire); return u != nullptr && u->lacks(*s.tabletop, sr).bytes == 0; }
    if (s.fourth) return fourthU.load(std::memory_order_acquire) != nullptr;
    if (s.net) { const NetInsert* k_ = net.load(std::memory_order_acquire); const graph::Checked c = graph::check(*s.net); return !c.ok || (k_ != nullptr && k_->madeFor() == c.prog->key); }
    if (s.prog < 0 || s.prog >= int(song.micro.size())) return true;
    const mc::Prog& p = song.micro[size_t(s.prog)];
    return !p.ok || p.hash == mcHash;
}

int InsertProc::PackSet::programOf(int t) {
    switch (t) {
    case INS_LAUGH: return DOOM;
    default: return DOOM;
    }
}
void InsertProc::PackSet::make(int k, double rate, std::vector<int16_t>* rg) {
    switch (k) {
    case DOOM: doom.prepare(rate, rg); break;
    }
    ready.fetch_or(1u << k, std::memory_order_release); // (each has reset itself)
}
void InsertProc::PackSet::reset() {
    if (has(DOOM)) doom.reset();
}

void InsertProc::provisionPack(int t) {
    if (fxl::isLib(t)) { provisionLib(t); return; }
    if (!packLazy || !packed(t)) return;
    const int k = PackSet::programOf(t);
    if (auto* packMade = packStore.load(std::memory_order_acquire)) { if (!packMade->has(k)) packMade->make(k, sr, ring); return; } // (a pad that is another effect in another kit)
    if (packAsked.exchange(true, std::memory_order_acq_rel)) return;
    auto* q = new PackSet();
    q->make(k, sr, ring);
    packStore.store(q, std::memory_order_release);
}

void InsertProc::provisionLib(int t) {
    if (!fxl::isLib(t) || libAsked[fxl::place(t)].exchange(true, std::memory_order_acq_rel)) return;
    std::unique_ptr<fxl::Fx> f = fxl::make(t);
    f->prepare(sr);
    f->reset();
    if (lab::blockOf(t)==lab::Block::drive) fuzzMade.store(f.get());
    if (t == INS_MODLAB) modMade.store(f.get());
    if (t == INS_VERBLAB) verbMade.store(f.get());
    if (t == INS_DELAYLAB) delayMade.store(f.get());
    libStore[fxl::place(t)].store(f.release(), std::memory_order_release);
}

void InsertProc::provisionSteps(const InsertSlot& s) {
    if(s.type==INS_MODLAB) {
        provisionLib(s.type);
        if(auto f=modMade.load()) f->provision(s);
    }
    if(s.type==INS_VERBLAB) {
        provisionLib(s.type);
        if(auto f=verbMade.load()) f->provision(s);
    }
    if(s.type==INS_DELAYLAB) {
        provisionLib(s.type);
        if(auto f=delayMade.load()) f->provision(s);
    }
    if(lab::blockOf(s.type)==lab::Block::drive) {
        provisionLib(s.type);
        if(auto f=fuzzMade.load()) f->provision(s);
    }
}

void InsertProc::loopPicture(LoopPicture& out) const {
    if (auto* lab = looplab.load()) lab->picture(out);
}
size_t InsertProc::loopBytes() const {
    auto* lab = looplab.load();
    return lab ? 16*Looplab::pageBlock*lab->allocated() : 0;
}

void InsertProc::loopMeters(float* dst) const {
    if (auto* lab = looplab.load()) lab->meters(dst);
    else std::fill_n(dst,16,0.f);
}

InsertProc::~InsertProc() { delete looplab.load(); letGo(); delete net.exchange(nullptr); delete droneU.exchange(nullptr); delete tabletopU.exchange(nullptr); delete fourthU.exchange(nullptr); }

void InsertProc::provisionMicro(InsertSlot& s, const Song& song) {
    if (s.type == INS_LOOPLAB) {
        const int n = Looplab::chunks(sr,song);
        if (auto* lab = looplab.load()) lab->provision(n);
        else looplab.store(new Looplab(n));
    }
    if (s.type == INS_NOTICE) {
        s.netLate = notice::late(notice::lead(s.p[notice::EARLY], song.bpm, sr), sr);
        if (!noticeMade) { noticeMade = new AdvanceNotice(sr); noticeMade->provision(s, song.bpm); noticeStore.store(noticeMade); }
        else noticeMade->provision(s, song.bpm);
    }
    if (insertCanLate(s, song, sr)) bypassLine.make(2, s.type == INS_USER && s.net ? std::max(8191, insertMostLate(s, song, sr)) : insertMostLate(s, song, sr));
    if (s.type == INS_USER && s.drone) {
        drone::Unit* k_ = droneU.load(std::memory_order_acquire); if (k_ == nullptr) k_ = new drone::Unit();
        k_->provision(*s.drone, sr); k_->had = s.drone; droneU.store(k_, std::memory_order_release); return;
    }
    if (s.type == INS_USER && s.tabletop) {
        tabletop::Unit* u = tabletopU.load(std::memory_order_acquire); if (!u) u = new tabletop::Unit();
        u->provision(*s.tabletop, sr); tabletopU.store(u, std::memory_order_release); return;
    }
    if (s.type == INS_USER && s.fourth) {
        fourth::Unit* u = fourthU.load(std::memory_order_acquire);
        if (!u) u = new fourth::Unit();
        u->provision(*s.fourth, sr);
        fourthU.store(u, std::memory_order_release);
        return;
    }
    if (s.type == INS_USER && s.net) {
        NetInsert* k_ = net.load(std::memory_order_acquire); if (k_ == nullptr) k_ = new NetInsert();
        k_->provision(s, sr); net.store(k_, std::memory_order_release); return;
    }
    if (s.type != INS_USER || s.prog < 0 || s.prog >= int(song.micro.size())) return;
    const mc::Prog& p = song.micro[size_t(s.prog)];
    if (!p.ok || p.hash == mcHash) return;
    if (p.latency > 0 || p.late.k >= 0 || p.late.lo > 0 || p.late.samples > 0) userDry.make(2, s.net ? PDC_CAP - 1 : insertMostLate(s, song, sr));
    mcHash = p.hash;
    delete mcOld.exchange(nullptr, std::memory_order_acq_rel); // (the one the audio thread let go of)
    auto* m = new mc::Machine();
    m->load(p, sr, sr);
    m->letRest();
    delete mcNew.exchange(m, std::memory_order_acq_rel); // (one made before and not yet taken up: never seen, freed)
}

void InsertProc::forget() {
    if(auto f=fuzzMade.load()) f->reclaim();
    if(auto f=delayMade.load()) f->reclaim();
    if(auto f=verbMade.load()) f->reclaim();
    if (noticeMade) noticeMade->reclaim();
    delete mcOld.exchange(nullptr, std::memory_order_acq_rel);
    if (NetInsert* q = net.load(std::memory_order_acquire)) q->forget();
    if (drone::Unit* d = droneU.load(std::memory_order_acquire)) d->forget();
}

void InsertProc::restart(bool seeking) {
    if (gridInput) *gridInput={};
    if (!isLab(type)) return;
    if(auto& f=libs[fxl::place(type)]) f->reset();
    labDry={}; labLead=-1; labFill=labArrival=0; coldBypass=false; labAsleep=false; labBridge[0]=labBridge[1]=bypassBridge[0]=bypassBridge[1]=0;
    labJoin=seeking ? 96 : 0;
    bypassFresh=true;
    if(auto line=bypassLine.get()) line->reset();
    keyHpf.reset(); keyHz=-1;
    if(bypass<1) bypass=0;
    thru=wet=0; prime=0;
}

void InsertProc::reset() {
    // A silent branch may wake for the first time halfway through
    // an input fade. Initializing its effect must not cancel the fade.
    if (!clean && gridInput) *gridInput={};
    labDry={}; labLead=-1; labFill=labArrival=0; coldBypass=false; labAsleep=false; labBridge[0]=labBridge[1]=bypassBridge[0]=bypassBridge[1]=0;
    labJoin=0; bypassFresh=true;
    userCold = false;
    userFill = 0;
    if(isLab(type)) {
        if(auto line=bypassLine.get()) line->reset();
        bypass=0; prime=0;
    }
    audition = -1;
    if (clean) return; // (its rings are half a megabyte: cleared once, not again in the callback)
    clean = true;
    weather = {};
    if (drone::Unit* k_ = droneU.load(std::memory_order_acquire)) k_->reset();
    if (tabletop::Unit* u = tabletopU.load(std::memory_order_acquire)) u->reset();
    if (fourth::Unit* u = fourthU.load(std::memory_order_acquire)) u->reset();
    type = INS_OFF;
    wet = 0;
    lat = 0;
    ramp = {};
    std::fill(ring[0].begin(), ring[0].end(), int16_t(0));
    std::fill(ring[1].begin(), ring[1].end(), int16_t(0));
    keyHpf.reset(); keyHz = -1;
    thru = 0;
    if (PdcLine* l = testLine.get()) l->reset();
    if (PdcLine* l = userDry.get()) l->reset();
    if (notices) notices->reset();
    if (pks) pks->reset();
    if (mcm) mcm->reset();
    for (auto& f : libs) if (f) f->reset();
}

// ---- PDC (section 69). A USER program's latency: the one function the frame ops' report reaches the engine through.
// verify's report (an IFFT's frame; CONV adds none), as the machine holds it, and the delay the program declares (late:
// fixed, or along a knob, at the slot's knobs now: the plan, made each block, follows the knob as the LIMITER's LOOK)
int microLatency(const mc::Prog& p, const float* knobs, double sr) { return p.ok ? std::max(0, p.latency) + mc::lateSamples(p, knobs, sr) : 0; }

// the inserts that run a curve (Shaper.h) are as late as its filters: MULTIMODE with a DRIVE, the FUZZ twice
static int bendLatency(const InsertSlot& s, double sr) {
    if(s.type==INS_PITCHLAB) return intone::listens(s.p)?intone::delay(sr):0;
    if(lab::blockOf(s.type)==lab::Block::drive) return lab::latency(s.p,sr);
    if(lab::blockOf(s.type)==lab::Block::dynamics && s.p[lab::matrixOf(s.type)+97]>=50) return 32;
    if (s.mix <= 0) return 0;
    return 0;
}
int insertLatency(const InsertSlot& s, const Song& song, double sr) {
    // (as the song was set: a lane on EARLY moves the shadows, and not what the mixer waits for)
    if (s.type == INS_NOTICE) return s.netLate > 0 ? s.netLate : notice::late(notice::lead(s.p[notice::EARLY], song.bpm, sr), sr);
    if (s.type == INS_TEST_DELAY) return std::clamp(int(std::lround(s.p[0])), 0, PDC_CAP - 1);
    if (s.type == INS_EXT_HW) return 0; // (nothing goes out to the hardware yet: the sound passes as it is, so it is not late either)
    if (s.type == INS_USER && s.net) return s.netLate; // (a rack: Net.h, look)
    if (s.type == INS_USER) return s.prog >= 0 && s.prog < int(song.micro.size()) ? microLatency(song.micro[size_t(s.prog)], s.p, sr) : 0;
    return bendLatency(s, sr); // (every other native type: see Insert.h)
}
int insertMostLate(const InsertSlot& s, const Song& song, double sr) {
    if(isLab(s.type)) return s.type==INS_PITCHLAB ? intone::delay(sr) : 32;
    int most = insertLatency(s, song, sr);
    if (s.type == INS_USER && !s.net && s.prog >= 0 && s.prog < int(song.micro.size())) {
        float least[16] = {}, full[16];
        std::fill_n(full, 16, 100.f);
        const mc::Prog& p = song.micro[size_t(s.prog)];
        most = std::max(microLatency(p, least, sr), microLatency(p, full, sr));
    }
    return std::max(most, 8); // (a curve's few samples, once it has a MIX or a DRIVE)
}
int insertKind(const InsertSlot& s, const Song& song, double sr) {
    if (s.type == INS_OFF) return 0;
    // (a USER insert is any of five things, and a rack in one needs a longer line the later it is)
    const int which = s.type != INS_USER ? 0 : s.drone ? 1 : s.tabletop ? 2 : s.fourth ? 3 : s.net ? 4 : 5;
    const int late = which == 4 ? PdcLine::room(std::max(8191, insertMostLate(s, song, sr))) : 0;
    return s.type | which << 8 | late << 12;
}
bool insertCanLate(const InsertSlot& s, const Song& song, double sr) {
    if(isLab(s.type)) return true;
    if (insertLatency(s, song, sr) > 0) return true;
    if (s.type != INS_USER || s.prog < 0 || s.prog >= int(song.micro.size())) return false;
    const mc::Prog& p = song.micro[size_t(s.prog)];
    return p.ok && (p.late.k >= 0 || p.late.lo > 0 || p.late.samples > 0); // (a knob turned from none later: the lines there already)
}

// Monitor dry minus the final, mixed output. Never pass monitor state to a program or snapshot.
// One shared scratch block. Only late slots need a history, made on the control thread.
void InsertProc::routed(float* scratch, int delay, const InsertSlot& s, float* L, float* R, int n,
                        const Clock& clk, uint32_t seed, const FxCtx* ctx, const float* key, TapGrSink* sink) {
    if(isLab(s.type)) for(int j=0;j<n;j++) {
        if(!std::isfinite(L[j])) L[j]=0;
        if(!std::isfinite(R[j])) R[j]=0;
    }
    const bool retiring=isLab(s.type) && !s.on && bypass<1;
    if (!isLab(s.type) && !delay && !difference && listening == 0 && bypass == 0 && s.on) {
        process(s, L, R, n, clk, seed, ctx, key, sink);
        return;
    }
    float *dl = scratch, *dr = scratch + n;
    std::copy_n(L, n, dl);
    std::copy_n(R, n, dr);
    if (auto* line = bypassLine.get()) {
        if(isLab(s.type) && !bypassFresh) line->run(dl,dr,n,delay);
        else line->hold(dl,dr,n,delay);
    }
    if (s.on) {
        process(s, L, R, n, clk, seed, ctx, key, sink);
        // A sleeping USER program at zero Mix still owes its delay to the rest of the mix.
        if (delay && s.type == INS_USER && s.mix <= 0 && wet == 0) {
            std::copy_n(dl, n, L);
            std::copy_n(dr, n, R);
        }
    }
    else if (bypass < 1) {
        InsertSlot active = s;
        active.on = 1;
        process(active, L, R, n, clk, seed, ctx, key, sink);
    }
    else prime = delay; // wait for a sleeping insert to refill its delay before fading it back in
    const float step = float(1 / (0.005 * sr));
    const bool banded=s.type==INS_MODLAB && labCut>0;
    const double g=banded?s88m::tan(3.141592653589793*labCut/sr):0;
    const double pole=(1-g)/(1+g);
    for (int i = 0; i < n; ++i) {
        if (s.on && prime > 0) --prime;
        else bypass += std::clamp((s.on ? 0.f : 1.f) - bypass, -step, step);
        listening += std::clamp((difference && s.on ? 1.f : 0.f) - listening, -step, step);
        auto out = [&](int ch,float dry, float mix) {
            const float heard = listening == 1 ? dry - mix : mix + listening * (dry - 2 * mix);
            if(!banded || bypass==1) bypassBridge[ch]=0;
            else {
                double turn=lab::bridge(dry-heard,pole,bypassBridge[ch]);
                return float(heard+bypass*(dry-heard)+2*bypass*(1-bypass)*turn);
            }
            return bypass == 1 ? dry : heard + bypass * (dry - heard);
        };
        L[i] = out(0,dl[i], L[i]);
        R[i] = out(1,dr[i], R[i]);
    }
    if(isLab(s.type) && n) {
        bypassFresh=false;
        // On a running seek the delay lines start empty. Join from the
        // last sample heard, never from the old effects' tails.
        for(int j=0;j<n && labJoin;++j,--labJoin) {
            const float a=std::min(1.f,float(labJoin)/64);
            L[j]+=a*(labLast[0]-L[j]);
            R[j]+=a*(labLast[1]-R[j]);
        }
        if(!labJoin) { labLast[0]=L[n-1]; labLast[1]=R[n-1]; }
    }
    if(retiring && bypass==1) {
        if(auto& f=libs[fxl::place(s.type)]) f->reset();
        keyHpf.reset(); wet=thru=0; prime=delay;
        labBridge[0]=labBridge[1]=bypassBridge[0]=bypassBridge[1]=0;
        labDry={};
    }
}

void InsertProc::process(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, uint32_t seed, const FxCtx* ctx, const float* key, TapGrSink* tapSink) {
    if(s.type==INS_OFF && isLab(type) && bypass==1 && bypassLine.get()) {
        bypassLine.get()->run(L,R,n,0);
        if(!bypassLine.get()->gliding()) { type=INS_OFF; bypass=0; }
        return;
    }
    if (s.type == INS_NOTICE) {
        if (!notices) notices.reset(noticeStore.exchange(nullptr));
        if (!notices) { lat = 0; type = INS_OFF; return; }
        if (type != INS_NOTICE) { reset(); notices->reset(); type = INS_NOTICE; }
        clean = false;
        lat = s.netLate > 0 ? s.netLate : notice::late(notice::lead(s.p[notice::EARLY], clk.bpm, sr), sr);
        notices->process(s, L, R, n, lat);
        return;
    }
    if (s.type == INS_EXT_HW) { // an effect outside the computer: nothing is sent out yet, so the sound passes as it is
        if (type != INS_EXT_HW) { reset(); type = INS_EXT_HW; }
        clean = false;
        lat = 0;
        return;
    }
    if (s.type == INS_TEST_DELAY) { // (tests: a pure delay of P1 samples, its whole output; none until its line is made)
        if (type != INS_TEST_DELAY) { reset(); type = INS_TEST_DELAY; }
        clean = false;
        wet = 1;
        lat = std::clamp(int(std::lround(s.p[0])), 0, PDC_CAP - 1);
        if (PdcLine* l = testLine.get()) l->hold(L, R, n, lat); else lat = 0;
        return;
    }
    lat = type == INS_USER && mcm ? microLatency(mcm->prog(), s.p, sr) : bendLatency(s, sr);
    if (RingStore* r = ringStore.exchange(nullptr, std::memory_order_acq_rel)) { // (a ring made for it: no allocation here)
        ring[0].swap(r->ch[0]); ring[1].swap(r->ch[1]);
        ringSpent = r; // (its vectors now the empty ones: freed with the insert. Only ever one: provisionRing asks once)
    }
    if (!pks) pks = packStore.load(std::memory_order_acquire);
    // A cold lookahead insert starts on its own clock. A live addition
    // or an initially bypassed slot already has audible input, even on
    // a bus whose first active effect would normally start at full mix.
    const bool startAtMix = s.type == INS_USER
        ? !coldBypass && (whole || (type == INS_OFF && userDry.get()))
        : whole;
    if (s.type != type) { // a new effect fades in from dry
        if (s.type != INS_OFF) {
            // Live additions and budget reprieves rejoin an audible dry
            // path. Only a cold start owes the print its silent lead-in.
            const bool resume=isLab(s.type) && (coldBypass || (labLead==0 && !whole));
            reset();
            if(resume) {
                labFill=bendLatency(s,sr);
                labLead=0;
                labArrival=PDC_FADE;
            }
            wet=0;
            type=s.type;
        } else if (!fading()) type=INS_OFF;
    }
    const float target = s.type == INS_OFF ? 0.f : clampf(s.mix, 0, 100) / 100;
    userCold = s.type == INS_USER && startAtMix;
    if (s.type != INS_OFF) {
        if (startAtMix) {
            wet = target;
            if (isLab(type)) thru = target > 0;
        }
        whole = false;
    }
    if (type != INS_OFF) clean = false;
    if (type == INS_LOOPLAB) {
        if (s.type == INS_OFF) { type = INS_OFF; wet = 0; }
        else if (auto* lab = looplab.load()) lab->process(s,clk,L,R,n,wet);
        return;
    }
    if (type == INS_WEATHER) {
        weather.process(s, clk, sr, L, R, n, ring[0].data(), ring[1].data(),
                        int(ring[0].size()), wet);
        if (s.type == INS_OFF && wet < 1e-4f) type = INS_OFF;
        return;
    }
    if (type == INS_OFF || (target == 0 && wet < 1e-4f && !isLab(type))) {
        if (fxl::isLib(type) && libs[fxl::place(type)]) libs[fxl::place(type)]->missed();
        wet = 0; type = s.type; return; }
    const float wk = float(1 - s88m::exp(-1 / (0.01 * sr)));
    if (type >= INS_LAUGH) { // the effects pack and the sends' programs (section 37)
        FxCtx c;
        if (ctx) c = *ctx;
        else { c.pos16 = clk.pos16; c.inc16 = clk.inc16; c.bpm = clk.bpm; c.running = clk.running; }
        c.seed = seed; c.late = clk.grid.late;
        c.grid = &clk.grid; // (all who go by the song's steps ask this one)
        if(isLab(type)) {
            if(s.type!=INS_OFF) std::copy_n(s.labClock,4,labClock);
            c.sendSlot=&s;
            c.labJoining=labArrival>0;
            c.labClock=labClock; c.labRecall=s.labRecall;
        }
        if (isLab(type) || (type==INS_USER && key)) c.side = key;
        if (type == INS_BEATLAB) c.beatRows = s.beatRows.get();
        pack(s, L, R, n, clk, c, target, wk, tapSink);
        if (s.type == INS_OFF && !fading()) { type=INS_OFF; bypass=0; }
        if (isLab(type)) lat=bendLatency(s,sr);
        return;
    }
}

// An effect that takes its knobs once a block has them step at every block's edge while they move (a hand's, an LFO's, a lane's).
// So it runs a few samples at a time then, each with the knobs as they are there. Still, it runs the block as ever, bit for bit.
// Those not here take them through the block by themselves
static bool rampsItself(int type) {
    switch (type) {
    case INS_USER: // (its own way: user())
#define LAB(id,name,n,price,matrix,block) case INS_##id:
#include "LabRegistry.inc"
#undef LAB

        return true;
    default: return false;
    }
}
void InsertProc::pack(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c, float target, float wk, TapGrSink* tapSink) {
    pieceAt = 0;
    if (rampsItself(type) || s.type != type) { packed(s, L, R, n, clk, c, target, wk, tapSink); return; }
    unsigned steps = 0;
    for (int q = 0; q < KnobRamp::KNOBS; ++q) steps |= unsigned(knobSteps(type, q)) << q;
    ramp.begin(s.p, steps);
    if (!ramp.moving) { packed(s, L, R, n, clk, c, target, wk, tapSink); return; }
    float* const p = const_cast<InsertSlot&>(s).p; // (the engine's own slot, or a copy of it. Put back below, to the bit)
    for (int i0 = 0; i0 < n; i0 += KnobRamp::PIECE) {
        const int m = std::min(int(KnobRamp::PIECE), n - i0);
        for (int q = 0; q < KnobRamp::KNOBS; ++q) p[q] = ramp.at(q, i0 + m, n);
        Clock k = clk;
        k.pos16 += clk.inc16 * i0;
        FxCtx x = c;
        x.pos16 += c.inc16 * i0;
        if (x.side) x.side += i0;
        x.struckFrom += i0;
        pieceAt = i0;
        packed(s, L + i0, R + i0, m, k, x, target, wk, tapSink);
    }
    pieceAt = 0;
    ramp.end();
}
void InsertProc::packed(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c, float target, float wk, TapGrSink* tapSink) {
    const float* p = s.p;
    PackSet* const activePack = this->pks && this->pks->has(PackSet::programOf(type)) ? pks : nullptr; // (null: not made yet, and it is dry)
    switch (type) {
    case INS_USER: user(s, L, R, n, clk, target, wk, c, tapSink); return;
#define LAB(id,name,n,price,matrix,block) case INS_##id:
#include "LabRegistry.inc"
#undef LAB
        lib(s, L, R, n, c, target, wk, tapSink); return;
    case INS_LAUGH:
        if (activePack) activePack->doom.process(type, p, L, R, n, c, target, wet);
        return;
    default: return;
    }
}

// The library inserts (section 71): in pieces of 256, the program's output against the track by MIX (a LIMITER has
// delayed the track in place by its look-ahead, so the two line up); MIX 100 all wet once faded in
void InsertProc::lib(const InsertSlot& s, float* L, float* R, int n, const FxCtx& c, float target, float wk, TapGrSink* tapSink) {
    const int i = fxl::place(type);
    if (!libs[i]) libs[i] = libStore[i].load(std::memory_order_acquire);
    if (!libs[i]) return; // (not made yet: dry)
    for (int i0 = 0; i0 < n; i0 += 256) {
        const int m = std::min(256, n - i0);
        float* xl = L + i0;
        float* xr = R + i0;
        FxCtx cc = c;
        cc.pos16 = c.pos16 + c.inc16 * i0;
        if(cc.waveOwner) for(int j=0;j<4;j++) cc.waveTurns[j]+=i0*cc.waveHz[j]/sr;
        cc.struckFrom = c.struckFrom + i0;
        float heard[256]; // (what it hears, through the slot's own high-pass where it has one)
        if ((isLab(type)) && c.side) {
            const float hz = s.keyHp > 0 ? float(eq::cutHz(s.keyHp)) : 0.f;
            if (hz > 0 && hz != keyHz) { if (keyHz <= 0) keyHpf.reset(); keyHpf.highpass(hz, 0.7071, sr); }
            keyHz = hz;
            for (int j = 0; j < m; ++j) heard[j] = hz > 0 ? keyHpf.run(float(lab::clean(c.side[i0+j])),0) : float(lab::clean(c.side[i0+j]));
            if (tapSink) for (int j = 0; j < m; ++j) tapSink->pushKeySample(heard[j]);
            cc.side = heard;
        }
        const bool labSlot=isLab(type);
        const int delay=labSlot?bendLatency(s,sr):0;
        const bool retiring=labSlot && s.type==INS_OFF;
        const bool closing=retiring || (labSlot && target==0 && !lab::Movement::movesMix(s.p+lab::matrixOf(type)));
        if(labSlot && !closing) labAsleep=false;
        if(labSlot) for(int j=0;j<m;j++){
            xl[j]=float(lab::clean(xl[j])); xr[j]=float(lab::clean(xr[j]));
        }
        const bool asleep=labSlot && labAsleep;
        if(asleep) libs[i]->receive();
        if(labSlot && !retiring) {
            labGain=s.gain;
            labCut=type==INS_MODLAB ? float(lab::motionCorner(s.p)) :
                type!=INS_BEATLAB && type!=INS_PITCHLAB && type!=INS_VERBLAB && type!=INS_DELAYLAB && type!=INS_FREQLAB && s.p[4]>=(lab::blockOf(type)==lab::Block::drive?37.5f:75.f) ? float(lab::scale(s.p[5],30,3000)):0;
        }
        const bool split=labSlot && !asleep && labCut>0;
        const double g=split?s88m::tan(3.141592653589793*labCut/sr):0;
        const double pole=(1-g)/(1+g);
        if (tapSink) libs[i]->setTapSink(tapSink, pieceAt + i0);
        if(!asleep) libs[i]->process(retiring?nullptr:s.p, xl, xr, tw[0], tw[1], m, cc);
        if(type==INS_LIMITLAB) labReduction=asleep?0:libs[i]->reduction()*target;
        if (tapSink) libs[i]->setTapSink(nullptr, 0);
        const auto* offset=isLab(s.type) ? libs[i]->mixOffset() : nullptr;
        const float *dl = libs[i]->lateDry(0), *dr = libs[i]->lateDry(1);
        const float gain=retiring?labGain:s.gain;
        if (!asleep && std::fabs(gain) > 1e-6f) { const float scale = float(s88m::pow(10.0, double(gain) / 20)); for (int j = 0; j < m; ++j) { tw[0][j] *= scale; tw[1][j] *= scale; } } // (spec 74: the preset's trim)
        for (int j = 0; j < m; ++j) {
            const float goal=offset && !asleep ? clampf(target+offset[j],0,1) : target;
            wet += (goal - wet) * wk;
            if (std::fabs(goal - wet) < 1e-4f) wet = goal; // (all the way: a float's glide stops 1e-5 short, and a LIMITER's dry would show)
            if(type==INS_LIMITLAB && tapSink && i0+j<tapSink->grCount && wet<.9999f) {
                auto& levels=tapSink->gr[size_t(i0+j)].db;
                for(int k=0;k<3;++k)
                    levels[k]=TapGrSink::mixedDb(s88m::exp2(levels[k]*.166096405f),wet);
            }
            if(labSlot) {
                // The dry line stays warm even asleep. On removal both paths leave with PDC.
                if(labFill>0) {
                    labDry.run(xl[j],xr[j],0);
                    --labFill;
                    continue;
                }
                auto direct=type==INS_PITCHLAB ? lab::Stereo{dl[j],dr[j]} : labDry.run(xl[j],xr[j],delay);
                float d=float(direct.l), e=float(direct.r);
                float step=retiring?1.f/PDC_FADE:float(100/sr);
                thru+=std::clamp((!retiring && (goal>0 || wet>0) ? 1.f:0.f)-thru,-step,step);
                // Original heads have their own Mix ramp. A chain of
                // banded parts must also fade in its matched dry path.

                if((type==INS_DELAYLAB || type==INS_VERBLAB) && !retiring && goal>0)
                    thru=1;
                if(thru==0 || asleep) {
                    xl[j]=d; xr[j]=e;
                    if(closing && type!=INS_PITCHLAB && !labAsleep) { labAsleep=true; libs[i]->missed(); }
                    continue;
                }
                auto mix=[&](int ch,float raw,float aligned,float processed) {
                    // At the LR crossover D and A are opposite. Bring their
                    // difference through a quarter turn during the handoff.
                    double bridge=0;
                    if(split) {
                        double diff=raw-aligned;
                        bridge=lab::bridge(diff,pole,labBridge[ch]);
                    } else labBridge[ch]=0;
                    float y=wet==1 ? processed : aligned+(processed-aligned)*wet;
                    const float heard=thru==1 ? y : float(raw+(y-raw)*thru+2*thru*(1-thru)*bridge);
                    // If removal interrupted a bypass ramp, keep its audible proportion.
                    return retiring && bypass>0 ? heard+bypass*(raw-heard) : heard;
                };
                float left=mix(0,d,dl[j],tw[0][j]), right=mix(1,e,dr[j],tw[1][j]);
                // A cold bypass carried the undelayed input. Keep it
                // through priming, then overlap the first valid samples.
                if(labArrival) {
                    float u=1-float(labArrival--)/PDC_FADE;
                    float fadeIn=u*u*(3-2*u);
                    left=xl[j]+fadeIn*(left-xl[j]);
                    right=xr[j]+fadeIn*(right-xr[j]);
                }
                xl[j]=left; xr[j]=right;
                continue;
            }
            thru += ((goal > 0 ? 1.f : 0.f) - thru) * wk;
            const float a = dl ? dl[j] : xl[j], b = dr ? dr[j] : xr[j];
            xl[j] += (a - xl[j]) * thru + (tw[0][j] - a) * wet;
            xr[j] += (b - xr[j]) * thru + (tw[1][j] - b) * wet;
        }
        // A print trims the converter's lead-in. Don't let those samples
        // excite a downstream EQ or the stage before the take starts.
        if (labSlot && labLead != 0) {
            if (labLead < 0) labLead = delay;
            const int lead = std::min(labLead, m);
            std::fill_n(xl, lead, 0.f);
            std::fill_n(xr, lead, 0.f);
            labLead -= lead;
        }
    }
}

// USER (section 49): the song's program on the track, in pieces of 256, against the track by MIX. The engine owns the
// output: a NaN or an infinity is silence, and the level is held to +-4 (+12 dBFS), whatever the program does.
void InsertProc::user(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, float target, float wk, const FxCtx& c, TapGrSink* tapSink) {
    if (s.drone) { if (drone::Unit* k_ = droneU.load(std::memory_order_acquire)) k_->process(*s.drone, s.p, L, R, n, clk, c); return; }
    if (s.tabletop) { if (tabletop::Unit* u = tabletopU.load(std::memory_order_acquire)) u->process(*s.tabletop, s.p, L, R, n, clk, c); return; }
    if (s.fourth) { if (fourth::Unit* u = fourthU.load(std::memory_order_acquire)) u->process(*s.fourth, L, R, n, clk, c); return; }
    if (s.net) {
        NetInsert* k_ = net.load(std::memory_order_acquire); if (k_ == nullptr) return;
        for (int i0 = 0; i0 < n; i0 += 256) {
            const int m = std::min(256, n - i0); Clock at = clk; at.pos16 += clk.inc16 * i0; FxCtx cc = c; if (cc.side) cc.side += i0;
            if (!k_->process(s, L + i0, R + i0, tw[0], tw[1], m, at, cc)) return;
            for (int j = 0; j < m; ++j) { wet += (target - wet) * wk; L[i0 + j] += (clampf(tw[0][j], -4, 4) - L[i0 + j]) * wet; R[i0 + j] += (clampf(tw[1][j], -4, 4) - R[i0 + j]) * wet; }
        }
        return;
    }
    // Take ownership before inspecting a program. Leave the next one pending
    // while the provisioning thread still has a retired machine to collect.
    if (!mcOld.load(std::memory_order_acquire)) {
        if (auto* m = mcNew.exchange(nullptr, std::memory_order_acq_rel)) {
            m->reset();
            mcOld.store(mcm.release(), std::memory_order_release);
            mcm.reset(m);
            ramp.have = false; // (another program: its knobs are its own)
        }
    }
    if (!mcm || !mcm->ready()) return; // (none yet: dry)
    // Set the inputs after picking up a new program, including its first block.
    mcm->setScale(c.scale, c.keyPc);
    mcm->setTrack(c.note, c.running);
    mcm->setNote(c.held ? 1 : 0, c.velocity);
    // (1r) the knobs K1..K16: a change since the last block goes through this one, a piece at a time (the machine loads its
    // knobs at each one's start). How long a piece may be is the program's (Prog::turn): one that reads a line a sample,
    // so a delay moved glides as a tape does. Held still, the block runs as ever, bit for bit
    const mc::Prog& prog = mcm->prog();
    const bool firstBlock = !ramp.have;
    ramp.begin(s.p, prog.steps | (prog.late.k >= 0 ? 1u << prog.late.k : 0u));
    const int interval = prog.automation;
    const bool moving = ramp.moving && interval != mc::Prog::STEP;
    const int piece = moving ? (interval ? interval : prog.turn) : 256;
    float kp[mc::NKNOB];
    for (int q = 0; q < mc::NKNOB; ++q) kp[q] = s.p[q];
    const int uLat = microLatency(mcm->prog(), s.p, sr);
    // Keep writing at zero delay so a later knob move has real history.
    PdcLine* dryLine = userDry.get();
    if (firstBlock) {
        // A live addition or replacement has no past. Keep passing input
        // until both paths have filled, then fade to the delayed signal.
        userFill = !userCold && dryLine && !dryLine->delay() ? uLat : 0;
        if (userFill) wet = 0;
    }
    float dryL[256], dryR[256];
    for (int i0 = 0; i0 < n; i0 += piece) {
        const int m = std::min(piece, n - i0);
        float* xl = L + i0;
        float* xr = R + i0;
        float* yl = tw[0];
        float* yr = tw[1];
        // (asleep for longer than that line is long, there is only silence in it: it can wait too)
        const bool dryRuns = dryLine && !(mcm->resting() && uRested.load(std::memory_order_relaxed) >= PDC_CAP && dryLine->delay() == uLat);
        const int fill = std::min(userFill, m);
        userFill -= fill;
        if (dryRuns) {
            std::copy_n(xl, m, dryL);
            std::copy_n(xr, m, dryR);
            // A fresh line has no earlier signal to crossfade from. Reading
            // at zero here would let the attack through ahead of the wet path.
            if (userCold && i0 == 0 && !dryLine->delay()) dryLine->hold(dryL, dryR, m, uLat);
            else {
                if (fill) dryLine->run(dryL, dryR, fill, 0);
                if (m > fill) dryLine->run(dryL + fill, dryR + fill, m - fill, uLat);
            }
        }
        mcm->setSide(c.side ? c.side + i0 : nullptr); // (its KEY, the second input: BSIDE)
        if (moving) {
            // Match the native coefficient updates at the first sample of
            // each interval. Unmarked programs keep their end-of-chunk ramp.
            const float f = interval ? float(i0 + 1) * (1.f / float(n)) : float(i0 + m) / float(n);
            for (int q = 0; q < mc::NKNOB; ++q) kp[q] = ramp.last[q] + (s.p[q] - ramp.last[q]) * f;
        }
        if (tapSink) mcm->setTapSink(tapSink, i0);
        const bool rested = mcm->process(xl, xr, yl, yr, m, kp, clk.bpm, clk.pos16 + clk.inc16 * i0, clk.inc16);
        if (tapSink) mcm->setTapSink(nullptr, 0);
        uRested.store(rested ? std::min(uRested.load(std::memory_order_relaxed) + m, PDC_CAP) : 0, std::memory_order_relaxed);
        if (rested && wet == target && !dryRuns) { // (silence, against what is as good as silence)
            if (wet >= 1) { std::fill_n(xl, m, 0.f); std::fill_n(xr, m, 0.f); }
            else for (int j = 0; j < m; ++j) { xl[j] -= xl[j] * wet; xr[j] -= xr[j] * wet; }
            continue;
        }
        for (int j = fill; j < m; ++j) {
            const float a = std::isfinite(yl[j]) ? clampf(yl[j], -4, 4) : 0.f, b = std::isfinite(yr[j]) ? clampf(yr[j], -4, 4) : 0.f;
            wet += (target - wet) * wk;
            if (std::fabs(target - wet) < 1e-4f) wet = target;
            if (tapSink && i0 + j < tapSink->grCount && wet < 0.9999f) {
                auto& db = tapSink->gr[size_t(i0 + j)].db;
                for (int ch = 0; ch < 3; ++ch) db[ch] = TapGrSink::mixedDb(s88m::exp2(db[ch] * 0.166096405f), wet);
            }
            const float dl = dryRuns ? dryL[j] : xl[j], dr = dryRuns ? dryR[j] : xr[j];
            xl[j] = dl + (a - dl) * wet;
            xr[j] = dr + (b - dr) * wet;
        }
    }
    ramp.end();
}


void TrackStrip::width(float* L, float* R, float width, int n, double sr) {
    const float target = clampf(width, 0, 200) / 100;
    const float k = float(1 - s88m::exp(-1 / (0.01 * sr))), hk = float(1 - s88m::exp(-2 * PI * 150 / sr));
    for (int i = 0; i < n; ++i) {
        wNow += (target - wNow) * k;
        const float m = (L[i] + R[i]) * 0.5f, sd = (L[i] - R[i]) * 0.5f;
        wHp += (sd - wHp) * hk; // the side's lows (a one-pole), so its highs are sd - wHp
        const float s2 = wNow <= 1 ? sd * wNow : sd + (sd - wHp) * (wNow - 1);
        L[i] = m + s2;
        R[i] = m - s2;
    }
    if (std::fabs(wNow - target) < 1e-5f) wNow = target;
    if (wNow == 1) wHp = 0; // (at rest: the next widening starts clean)
    if (std::fabs(wHp) < 1e-20f) wHp = 0;
}

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: silence, and faders that stand still
void TrackStrip::process(const float* L, const float* R, float level, float pan, bool muted, const float* sends,
                         float* mainL, float* mainR, float* const* sendL, float* const* sendR, float* outL, float* outR, int n, double sr, int pre, const float* drive, bool source, bool open) {
    const float p = clampf(pan / 100, -1, 1), lv = muted ? 0.f : clampf(level, 0, 200) / 100;
    const float tl = lv * std::min(1.f, 1 - p), tr = lv * std::min(1.f, 1 + p), to = open ? 1.f : 0.f;
    const float k = float(1 - s88m::exp(-1 / (0.004 * sr)));
    if (gl < 0) { gl = tl0 = tl; gr = tr0 = tr; gm = muted ? 0.f : 1.f; mo = to; for (int s = 0; s < numBuses; ++s) gs[s] = ts0[s] = sends[s]; }
    // the sends there are: open, or closing
    int at[numBuses], there = 0, preAt[numBuses], pres = 0;
    for (int s = 0; s < numBuses; ++s) {
        if (sendL[s] == nullptr) { gs[s] = ts0[s] = sends[s]; continue; }
        if (!(sends[s] > 0) && !(ts0[s] > 0) && !(gs[s] > 1e-5f)) { gs[s] = 0; continue; }
        at[there++] = s;
        if ((pre >> s) & 1) preAt[pres++] = s;
    }
    // a silent track whose faders stand still: silence added to everything it goes to, which is nothing (bit for bit)
    const float gl0 = gl, gr0 = gr, gm0 = gm, mo0 = mo;
    float gs0[numBuses];
    std::copy_n(gs, numBuses, gs0);
    const bool held = tl == tl0 && tr == tr0 && std::equal(sends, sends + numBuses, ts0);
    if (settled && held && mo == to && (muted ? 0.f : 1.f) == mt0) {
        float most = 0;
        bool sane = true;
        for (int i = 0; i < n; ++i) { most = std::max(most, std::max(std::fabs(L[i]), std::fabs(R[i]))); sane = sane && L[i] == L[i] && R[i] == R[i]; }
        if (sane && most == 0) { peak = 0; if (outL) std::fill_n(outL, n, 0.f); if (outR) std::fill_n(outR, n, 0.f); return; }
    }
    mt0 = muted ? 0.f : 1.f;
    // the targets glide in a line across the block (a ramp's steps join up), and a 4 ms one-pole takes off the corners
    const float inv = 1.f / float(std::max(1, n)), dl = (tl - tl0) * inv, dr = (tr - tr0) * inv;
    float ds[numBuses];
    for (int j = 0; j < there; ++j) ds[at[j]] = (sends[at[j]] - ts0[at[j]]) * inv;
    if (pres > 0) { // (section 35) a pre-fader send: the strip's input, cut only by the mute
        const float tm = muted ? 0.f : 1.f;
        for (int i = 0; i < n; ++i) {
            const float fi = float(i + 1);
            gm += (tm - gm) * k;
            for (int j = 0; j < pres; ++j) {
                const int s = preAt[j];
                gs[s] += (ts0[s] + ds[s] * fi - gs[s]) * k;
                const float g = gs[s] * gm;
                if (g > 1e-5f) { sendL[s][i] += L[i] * g; sendR[s][i] += R[i] * g; }
            }
        }
    } else gm = muted ? 0.f : 1.f;
    const bool whole = open && mo == 1;
    float pk = 0;
    for (int i = 0; i < n; ++i) {
        const float fi = float(i + 1);
        gl += (tl0 + dl * fi - gl) * k;
        gr += (tr0 + dr * fi - gr) * k;
        const float l = L[i] * gl, r = R[i] * gr;
        if (whole) {
            mainL[i] += drive ? consoleColor::encode(l, drive[i], source) : l;
            mainR[i] += drive ? consoleColor::encode(r, drive[i], source) : r;
            if (outL) outL[i] = l;
            if (outR) outR[i] = r;
        } else {
            mo += (to - mo) * k;
            const float ml = l * mo, mr = r * mo;
            mainL[i] += drive ? consoleColor::encode(ml, drive[i], source) : ml;
            mainR[i] += drive ? consoleColor::encode(mr, drive[i], source) : mr;
            if (outL) outL[i] = ml;
            if (outR) outR[i] = mr;
        }
        pk = std::max(pk, std::fabs(l) + std::fabs(r));
        for (int j = 0; j < there; ++j) {
            const int s = at[j];
            if ((pre >> s) & 1) continue;
            gs[s] += (ts0[s] + ds[s] * fi - gs[s]) * k;
            if (gs[s] > 1e-5f) { sendL[s][i] += l * gs[s]; sendR[s][i] += r * gs[s]; }
        }
    }
    if (std::fabs(mo - to) < 1e-5f) mo = to;
    peak = pk;
    constexpr float UNHEARD = 2e-6f;
    sounds = sounds || pk > UNHEARD;
    for (int i = 0; i < n && !sounds; ++i) sounds = std::fabs(L[i]) > UNHEARD || std::fabs(R[i]) > UNHEARD;
    tl0 = tl; tr0 = tr;
    for (int s = 0; s < numBuses; ++s) ts0[s] = sends[s];
    settled = held && gl == gl0 && gr == gr0 && gm == gm0 && mo == mo0 && std::equal(gs, gs + numBuses, gs0);
}
#pragma clang diagnostic pop

// a native block (section 49): one of the machine's inserts inside a program (Micro.h NATIVE), at MIX 100, its memory
// all made here, off the audio thread (its ring, its pack's programs, a send's program), as a pad strip's never are
namespace {
struct InsertNative final : mc::Native {
    InsertProc ip;
    InsertSlot s;
    double sr = 48000;
    InsertNative(int t, int mode, double rate) : sr(rate) {
        s.type = t;
        s.mode = mode;
        for (int q = 0; q < std::max(16, insertKnobs(t)); ++q) s.p[q] = insertUnset(t, q);
        // Studio studies expose the four front controls of one lab.
        if (t == INS_VERBLAB) s.p[4] = float(mode) * 100.f / 11;
        ip.prepare(rate, true, true, true); // (what its own type runs on, and no more)
        ip.provisionRing(t);
        ip.provisionPack(t);
        ip.provisionLib(t);
        ip.provisionSteps(s);
    }
    void reset() override { ip.reset(); }
    void run(float* L, float* R, int n, const float p[4], double bpm, double pos16, double inc16) override {
        for (int q = 0; q < 4; ++q) s.p[q] = p[q];
        Clock c;
        c.pos16 = pos16; c.inc16 = inc16; c.bpm = bpm; c.sr = sr; c.running = true;
        ip.process(s, L, R, n, c, 0x5338u);
    }
};
} // namespace

std::unique_ptr<mc::Native> mc::makeNative(const std::string& name, double sr) {
    int mode = 0;
    const int t = mc::nativeType(name, &mode);
    return t < 0 ? nullptr : std::unique_ptr<mc::Native>(new InsertNative(t, mode, sr));
}

// CONVOLVER (49.6): P1 PRE-DELAY 0..250 ms, P2 DECAY (100 the impulse as it is; less, its tail cut shorter: at 0 it
// falls 60 dB more in a quarter second), P3 LOW CUT 20 Hz..1 kHz, P4 HIGH CUT 1..20 kHz, both on the wet
} // namespace s88
