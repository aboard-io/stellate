#include "Insert.h"
#include "LabBlocks.h"
#include "Camshaft.h"
#include "Furnace.h"
#include "Mortar.h"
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

namespace {
inline float softClip(float x) {
    if (x > 3) return 1;
    if (x < -3) return -1;
    return x * (27 + x * x) / (27 + 9 * x * x);
}
inline double rateBeats(float idx) { return RATE_SYNC_BEATS[std::clamp(int(std::lround(idx)), 0, numRateSync - 1)]; }
inline int16_t toRing(float x) { return int16_t(std::lround(clampf(std::isfinite(x) ? x : 0.f, -1.99f, 1.99f) * 16384)); } // +-2 full scale
} // namespace

void InsertProc::prepare(double rate, bool withRing, bool lazyRing, bool lazyPack) {
    sr = rate;
    ringOk = withRing; ringLazy = lazyRing; packLazy = lazyPack;
    // (the audio thread is not running here: a ring asked for already is made at the new rate in place)
    delete ringStore.exchange(nullptr);
    const bool want = withRing && (!lazyRing || ringAsked.load(std::memory_order_acquire));
    for (auto& r : ring) r.assign(want ? size_t(sr * 3) : 0, 0);
    delete fixStore.exchange(nullptr);
    if (fixAsked.load()) fix.reset(new intone::Fix(int(sr)));
    delete noticeStore.exchange(nullptr);
    if (noticeMade) { notices.reset(new AdvanceNotice(sr)); noticeMade = notices.get(); }
    lines.reset();
    delete linesStore.exchange(nullptr);
    if (!lazyPack || linesAsked) { lines.reset(new Lines(sr)); mmf.xf.lend(lines->comb.data()); }
    else mmf.xf.lend(nullptr);
    // (the pack's programs: at once, or, lazy, at the new rate if a song has asked for them already)
    if (PackSet* q = packStore.exchange(nullptr)) pks.reset(q);
    if (!pks && !lazyPack) pks.reset(new PackSet());
    packMade = pks.get();
    if (pks) pks->prepare(sr, ring);
    if (!lazyPack) for (int k = 0; k < PackSet::PROGRAMS; ++k) if (!pks->has(k)) pks->make(k, sr, ring);
    if (host) host->prepare(sr, hostFor);
    if (fourth::Unit* u = fourthU.load(std::memory_order_acquire)) u->prepare(sr);
    if (FxSlotProc* sp = spare.load()) sp->prepare(sr, hostFor);
    if (mcm) mcm->prepare(sr);
    if (mc::Machine* m = mcNew.load()) m->prepare(sr);
    for (int i = 0; i < fxl::COUNT; ++i) { if (libs[i]) libs[i]->prepare(sr); if (fxl::Fx* f = libNew[i].load()) f->prepare(sr); }
    for (auto& b : bend) b.prepare(sr);
    clean = false;
    reset();
}

void InsertProc::provisionRing(int t) {
    if (t == INS_SURGICAL) {
        if (!surgicalAsked.exchange(true)) surgicalStore.store(new SurgicalEq());
        return;
    }
    if (t == INS_PITCHFIX) {
        if (!fixAsked.exchange(true)) fixStore.store(new intone::Fix(int(sr)));
        return;
    }
    if (!insertRinged(t) || !ringOk || !ringLazy) return;
    if (ringAsked.exchange(true, std::memory_order_acq_rel)) return;
    auto* r = new RingStore();
    for (auto& c : r->ch) c.assign(size_t(sr * 3), 0);
    delete ringStore.exchange(r, std::memory_order_acq_rel);
}

// the effects that run on the pack: past HARMONIZER, all but those that have a program of their own
bool InsertProc::packed(int t) {
    switch (t) {
    case INS_USER: case INS_CONVOLVER: case INS_EXT_HW: case INS_NOTICE: case INS_WEATHER: case INS_PITCHFIX: case INS_SURGICAL:
    case INS_MULTIMODE: case INS_TEST_DELAY: return false;
    case INS_SHOEBOX: return true;
    default: return t >= INS_HARMONIZER && !fxl::isLib(t) && insertSendFx(t) == FX_OFF;
    }
}

// Is what the slot asks for made already? (Reckon.h: then it takes nothing more.) An effect's settings are not in it, only
// what makes it another: a program, an impulse, a rack's cables, how early a shadow is
bool InsertProc::madeFor(const InsertSlot& s, const Song& song) const {
    if (s.type == INS_CONVOLVER) return cvKey == convKey(s);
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
    if (s.type == INS_CAMSHAFT) { const fxl::Fx* f = camshaftMade.load(std::memory_order_acquire); return f != nullptr && f->provided(s); }
    if (s.type != INS_USER) return true;
    if (s.drone) return droneU.load(std::memory_order_acquire) != nullptr;
    if (s.tabletop) { const tabletop::Unit* u = tabletopU.load(std::memory_order_acquire); return u != nullptr && (u->moves() || !tabletop::goes(*s.tabletop)); }
    if (s.fourth) return fourthU.load(std::memory_order_acquire) != nullptr;
    if (s.net) { const NetInsert* k_ = net.load(std::memory_order_acquire); const graph::Checked c = graph::check(*s.net); return !c.ok || (k_ != nullptr && k_->madeFor() == c.prog->key); }
    if (s.prog < 0 || s.prog >= int(song.micro.size())) return true;
    const mc::Prog& p = song.micro[size_t(s.prog)];
    return !p.ok || p.hash == mcHash;
}

// the pack's programs, for a lazy insert, the first time a song asks for one (or a doomed one, or AUTO-TALENT, or
// SHOEBOX's swell): made, prepared and reset here, off the audio thread, and taken up by process()
int InsertProc::PackSet::programOf(int t) {
    switch (t) {
    case INS_HARMONIZER: case INS_AUTOTALENT: return HARM;
    case INS_VOCODER: return VOC;
    case INS_SPRING: return SPRING;
    case INS_ROTARY: return ROT;
    case INS_SPACE: return DIM;
    case INS_RESONATOR: return RESO;
    case INS_PINGPONG2: case INS_MAILECHO: case INS_WIDER: case INS_SPONSOR: case INS_LAUGH: case INS_VHS: case INS_SHOEBOX: return DOOM;
    case INS_BBD: return BBD;
    case INS_FIRECHO: return ECHO;
    default: return PK;
    }
}
void InsertProc::PackSet::make(int k, double rate, std::vector<int16_t>* rg) {
    switch (k) {
    case PK: pk.prepare(rate, rg); break;
    case HARM: harm.prepare(rate); break;
    case VOC: voc.prepare(rate); break;
    case SPRING: spring.prepare(rate); break;
    case ROT: rot.prepare(rate); break;
    case DIM: dim.prepare(rate); break;
    case RESO: reso.prepare(rate); break;
    case DOOM: doom.prepare(rate, rg); break;
    case BBD: bbd.prepare(rate, 0.75); break;
    default: echo.prepare(rate); break;
    }
    ready.fetch_or(1u << k, std::memory_order_release); // (each has reset itself)
}
void InsertProc::PackSet::reset() {
    if (has(PK)) pk.reset();
    if (has(HARM)) harm.reset();
    if (has(VOC)) voc.reset();
    if (has(SPRING)) spring.reset();
    if (has(ROT)) rot.reset();
    if (has(DIM)) dim.reset();
    if (has(RESO)) reso.reset();
    if (has(DOOM)) doom.reset();
    if (has(BBD)) bbd.reset();
    if (has(ECHO)) echo.reset();
}

void InsertProc::provisionPack(int t) {
    if (t == INS_PITCHFIX || t == INS_SURGICAL) { provisionRing(t); return; } // pad strips too
    if (t == INS_DOUBLER || t == INS_MULTIMODE) { provisionLines(t); return; }
    if (fxl::isLib(t)) { provisionLib(t); return; }
    if (!packLazy || !packed(t)) return;
    const int k = PackSet::programOf(t);
    if (packMade != nullptr) { if (!packMade->has(k)) packMade->make(k, sr, ring); return; } // (a pad that is another effect in another kit)
    auto* q = new PackSet();
    q->make(k, sr, ring);
    packMade = q;
    delete packStore.exchange(q, std::memory_order_acq_rel);
}

InsertProc::Lines::Lines(double sr) : comb(size_t(2 * isd::XFilter::LINE), 0.f) { dbl.init(size_t(sr * 0.08)); }

void InsertProc::provisionLines(int t) {
    if ((t != INS_DOUBLER && t != INS_MULTIMODE) || !packLazy || linesAsked) return;
    linesAsked = true;
    delete linesStore.exchange(new Lines(sr), std::memory_order_acq_rel);
}

void InsertProc::takeLines() {
    if (lines) return;
    lines.reset(linesStore.exchange(nullptr, std::memory_order_acq_rel));
    if (lines) mmf.xf.lend(lines->comb.data());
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
    if (t == INS_CAMSHAFT) camshaftMade.store(f.get(), std::memory_order_release);
    delete libNew[fxl::place(t)].exchange(f.release(), std::memory_order_acq_rel);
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
    if (s.type != INS_CAMSHAFT) return;
    provisionLib(s.type);
    if (fxl::Fx* f = camshaftMade.load(std::memory_order_acquire)) f->provision(s);
}

InsertProc::~InsertProc() { letGo(); delete net.exchange(nullptr); delete droneU.exchange(nullptr); delete tabletopU.exchange(nullptr); delete fourthU.exchange(nullptr); }

void InsertProc::provisionMicro(InsertSlot& s, const Song& song) {
    if (s.type == INS_NOTICE) {
        s.netLate = notice::late(notice::lead(s.p[notice::EARLY], song.bpm, sr), sr);
        if (!noticeMade) { noticeMade = new AdvanceNotice(sr); noticeMade->provision(s, song.bpm); noticeStore.store(noticeMade); }
        else noticeMade->provision(s, song.bpm);
    }
    if (insertCanLate(s, song, sr)) bypassLine.make(2, s.type == INS_USER && s.net ? std::max(8191, insertMostLate(s, song, sr)) : insertMostLate(s, song, sr));
    if (s.type == INS_USER && s.drone) {
        drone::Unit* k_ = droneU.load(std::memory_order_acquire); if (k_ == nullptr) k_ = new drone::Unit();
        k_->provision(*s.drone, sr); droneU.store(k_, std::memory_order_release); return;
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
    m->load(p, sr);
    m->letRest();
    delete mcNew.exchange(m, std::memory_order_acq_rel); // (one made before and not yet taken up: never seen, freed)
}

void InsertProc::forget() {
    if(auto f=fuzzMade.load()) f->reclaim();
    delete mcOld.exchange(nullptr, std::memory_order_acq_rel);
    delete cvOld.exchange(nullptr, std::memory_order_acq_rel);
    delete hostSpent.exchange(nullptr, std::memory_order_acq_rel);
    if (NetInsert* q = net.load(std::memory_order_acquire)) q->forget();
}

uint64_t InsertProc::convKey(const InsertSlot& s) const {
    return (uint64_t(s.mode) + 1) * 1469598103934665603ull ^ (s.mode >= CONV_SAMPLE ? uint64_t(reinterpret_cast<uintptr_t>(s.irData.get())) + uint64_t(s.irRate) : 0) ^ uint64_t(sr);
}
void InsertProc::provisionConv(const InsertSlot& s) {
    provisionSteps(s);
    if (s.type != INS_CONVOLVER) return;
    const bool own = s.mode >= CONV_SAMPLE;
    const uint64_t key = convKey(s);
    if (key == cvKey) return;
    cvKey = key;
    std::vector<std::vector<float>> ir;
    if (!own) for (int c = 0; c < 2; ++c) ir.push_back(mc::factoryImpulse(s.mode, c, sr, mc::CONVOLVER_SECS));
    else if (s.irData && !s.irData->empty()) ir.push_back(mc::sampleImpulse(s.irData->data(), s.irData->size(), s.irRate, sr, mc::CONVOLVER_SECS));
    else ir.push_back(std::vector<float>(1, 0.f)); // (a sample not found: no wet)
    delete cvOld.exchange(nullptr, std::memory_order_acq_rel);
    auto* c = new ConvSet();
    c->cv.build(ir, 2, mc::convolverSizes(), mc::convolverUntil());
    c->pre.assign(size_t(2 * std::max(1.0, std::ceil(0.25 * sr) + 1)), 0.f);
    delete cvNew.exchange(c, std::memory_order_acq_rel);
}

void InsertProc::provision(int t) {
    const int want = insertSendFx(t);
    if (want == FX_OFF || want == hostFor) return;
    delete hostSpent.exchange(nullptr, std::memory_order_acq_rel); // (the one the audio thread let go of)
    hostFor = want;
    auto* f = new FxSlotProc();
    f->prepare(sr, want);
    delete spare.exchange(f, std::memory_order_acq_rel);
}

void InsertProc::restart(bool seeking) {
    if (host) host->restart();
    if (!isLab(type)) return;
    if(auto& f=libs[fxl::place(type)]) f->reset();
    labDry={}; labLead=-1; labFill=0; labAsleep=false; labBridge[0]=labBridge[1]=bypassBridge[0]=bypassBridge[1]=0;
    labJoin=seeking ? 96 : 0;
    bypassFresh=true;
    if(auto line=bypassLine.get()) line->reset();
    keyHpf.reset(); keyHz=-1;
    if(bypass<1) bypass=0;
    thru=wet=0; prime=0;
}

void InsertProc::reset() {
    labDry={}; labLead=-1; labFill=0; labAsleep=false; labBridge[0]=labBridge[1]=bypassBridge[0]=bypassBridge[1]=0;
    labJoin=0; bypassFresh=true;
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
    w = 0;
    for (float& x : lastP) x = 0;
    ramp = {};
    std::fill(ring[0].begin(), ring[0].end(), int16_t(0));
    std::fill(ring[1].begin(), ring[1].end(), int16_t(0));
    mmf.reset(); mmFresh = true;
    ic1[0] = ic1[1] = ic2[0] = ic2[1] = 0;
    cPk = cMs = cGr = 0; cMk = -1.f;
    cHitArmed = true;
    tA1 = tA2 = tR1 = tR2 = 0;
    gPk = 0; gGain = 1; gHold = 0; gOpen = true;
    gHitPrev = true;
    stepGatePrev = false;
    keyHpf.reset(); keyHz = -1;
    for (Biquad* b : { &fzHp1, &fzLp1, &fzHp2, &fzLp2, &fzMid, &dblLp }) b->reset();
    for (auto& b : bend) b.reset();
    thru = 0;
    fzEnv = 0;
    fzTl[0] = fzTl[1] = fzTh[0] = fzTh[1] = 0;
    for (float& f : fzLast) f = -1;
    if (lines) lines->dbl.clear();
    dblPh[0] = 0; dblPh[1] = 0.37; dblDrift = 0; dblDriftT = 0; dblNow = -1; dblRs = 0x2545F491u; dblLast = -1;
    tone.reset();
    hold[0] = hold[1] = 0;
    holdN = 0;
    gateEnv = 1;
    slice = -1;
    rd[0] = rd[1] = Reader {};
    fade = 0;
    haveLast = false;
    if (PdcLine* l = testLine.get()) l->reset();
    if (PdcLine* l = userDry.get()) l->reset();
    if (fix) fix->reset();
    if (notices) notices->reset();
    if (surgical) surgical->reset();
    phOff = 0;
    lastBeats = -1;
    if (pks) pks->reset();
    if (host) host->reset();
    if (mcm) mcm->reset();
    for (auto& f : libs) if (f) f->reset();
    if (cvs) { cvs->cv.reset(); std::fill(cvs->pre.begin(), cvs->pre.end(), 0.f); cvs->pw = 0; cvs->lo.reset(); cvs->hi.reset(); }
}

// ---- PDC (section 69). A USER program's latency: the one function the frame ops' report reaches the engine through.
// verify's report (an IFFT's frame; CONV adds none), as the machine holds it, and the delay the program declares (late:
// fixed, or along a knob, at the slot's knobs now: the plan, made each block, follows the knob as the LIMITER's LOOK)
int microLatency(const mc::Prog& p, const float* knobs, double sr) { return p.ok ? std::max(0, p.latency) + mc::lateSamples(p, knobs, sr) : 0; }

// the inserts that run a curve (Shaper.h) are as late as its filters: MULTIMODE with a DRIVE, the FUZZ twice
static int bendLatency(const InsertSlot& s, double sr) {
    if(lab::blockOf(s.type)==lab::Block::drive) return lab::latency(s.p,sr);
    if(lab::blockOf(s.type)==lab::Block::dynamics && s.p[lab::matrixOf(s.type)+97]>=50) return 32;
    if (s.mix <= 0) return 0;
    const int one = sr > 50000 ? 2 : 4;
    if (s.type == INS_FURNACE) return furnace::late(sr);
    if (s.type == INS_MORTAR) return mortar::late(sr);
    return s.type == INS_DRIVE || s.type == INS_EXCITER || s.type == INS_DIODE || s.type == INS_AMP || (s.type == INS_MULTIMODE && s.p[3] > 0) ? one : s.type == INS_FUZZ ? 2 * one - (sr > 50000 ? 0 : 1) : 0;
}
int insertLatency(const InsertSlot& s, const Song& song, double sr) {
    if (s.type == INS_PITCHFIX) return intone::Fix::delay(sr, s.p[7]);
    // (as the song was set: a lane on EARLY moves the shadows, and not what the mixer waits for)
    if (s.type == INS_NOTICE) return s.netLate > 0 ? s.netLate : notice::late(notice::lead(s.p[notice::EARLY], song.bpm, sr), sr);
    if (s.type == INS_TEST_DELAY) return std::clamp(int(std::lround(s.p[0])), 0, PDC_CAP - 1);
    if (s.type == INS_EXT_HW) return 0; // (nothing goes out to the hardware yet: the sound passes as it is, so it is not late either)
    if (s.type == INS_USER && s.net) return s.netLate; // (a rack: Net.h, look)
    if (s.type == INS_USER) return s.prog >= 0 && s.prog < int(song.micro.size()) ? microLatency(song.micro[size_t(s.prog)], s.p, sr) : 0;
    if (s.type == INS_LIMITER) return fxl::limiterLook(s.p[3], sr); // (section 71: LOOK, its look-ahead)
    return bendLatency(s, sr); // (every other native type: see Insert.h)
}
int insertMostLate(const InsertSlot& s, const Song& song, double sr) {
    if(isLab(s.type)) return 32;
    int most = insertLatency(s, song, sr);
    if (s.type == INS_PITCHFIX) for (int r = 0; r < 4; ++r) most = std::max(most, intone::Fix::delay(sr, float(r)));
    if (s.type == INS_LIMITER) most = std::max(fxl::limiterLook(0, sr), fxl::limiterLook(100, sr));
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
    else if (bypass < 1 || s.type == INS_PITCHFIX) {
        // Pitch fix keeps tracking even in bypass. Its analysis needs continuous history.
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
    if (s.type == INS_SURGICAL || (type == INS_SURGICAL && s.type == INS_OFF)) {
        if (!surgical) surgical.reset(surgicalStore.exchange(nullptr));
        if (!surgical) return;
        if (type != INS_SURGICAL) {
            reset();
            surgical->reset();
            type = INS_SURGICAL;
        }
        clean = false;
        lat = 0;
        const float hz = key && s.keyHp > 0 ? float(eq::cutHz(s.keyHp)) : 0;
        if (hz != 0 && hz != keyHz) {
            if (keyHz <= 0) keyHpf.reset();
            keyHpf.highpass(hz, .7071, sr);
        }
        keyHz = hz;
        if (hz == 0) surgical->process(s, sr, L, R, n, key, audition);
        else for (int at = 0; at < n; at += 128) {
            float filtered[128];
            const int count = std::min(n - at, 128);
            for (int j = 0; j < count; ++j) {
                filtered[j] = keyHpf.run(key[at + j], 0);
                if (tapSink) tapSink->pushKeySample(filtered[j]);
            }
            surgical->process(s, sr, L + at, R + at, count, filtered, audition);
        }
        wet = surgical->wet() ? 1.f : 0.f;
        if (s.type == INS_OFF && wet == 0) type = INS_OFF;
        return;
    }
    if (s.type == INS_PITCHFIX) {
        if (!fix) fix.reset(fixStore.exchange(nullptr));
        if (!fix) { lat = 0; type = INS_OFF; return; }
        if (type!=INS_PITCHFIX) { reset(); fix->reset(); type=INS_PITCHFIX; }
        clean=false;
        lat = s.on ? intone::Fix::delay(sr, s.p[7]) : 0;
        const FxCtx empty;
        fix->process(s, ctx ? *ctx : empty, L, R, n, tapSink);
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
    lat = type == INS_USER && mcm ? microLatency(mcm->prog(), s.p, sr)
        : s.type == INS_LIMITER && type == INS_LIMITER && libs[INS_LIMITER - INS_HALL16] ? fxl::limiterLook(s.p[3], sr) : bendLatency(s, sr); // (section 71: dry until made)
    if (RingStore* r = ringStore.exchange(nullptr, std::memory_order_acq_rel)) { // (a ring made for it: no allocation here)
        ring[0].swap(r->ch[0]); ring[1].swap(r->ch[1]);
        ringSpent = r; // (its vectors now the empty ones: freed with the insert. Only ever one: provisionRing asks once)
    }
    if (PackSet* q = packStore.exchange(nullptr, std::memory_order_acq_rel)) pks.reset(q); // (made for it; asked once, so none freed here)
    if (s.type != type) { // a new effect fades in from dry
        if (s.type != INS_OFF) {
            // A budget reprieve rejoins an audible dry path. Only a cold
            // start owes the print its silent lead-in.
            const bool resume=isLab(s.type) && labLead==0 && !whole;
            reset();
            if(resume) { labFill=bendLatency(s,sr); labLead=0; }
            wet=0;
            type=s.type;
        } else if (!fading()) type=INS_OFF;
    }
    const float target = s.type == INS_OFF ? 0.f : clampf(s.mix, 0, 100) / 100;
    if (whole && s.type != INS_OFF) { wet = target; if(isLab(type)) thru=target>0; whole = false; }
    if (type != INS_OFF) clean = false;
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
    if (type >= INS_HARMONIZER) { // the effects pack and the sends' programs (section 37)
        FxCtx c;
        if (ctx) c = *ctx;
        else { c.pos16 = clk.pos16; c.inc16 = clk.inc16; c.bpm = clk.bpm; c.running = clk.running; }
        c.seed = seed; c.late = clk.grid.late;
        c.grid = &clk.grid; // (all who go by the song's steps ask this one)
        if(isLab(type)) {
            if(s.type!=INS_OFF) std::copy_n(s.labClock,4,labClock);
            c.labClock=labClock; c.labRecall=s.labRecall;
        }
        if (type == INS_FURNACE || isLab(type)) c.side = key;
        if (type == INS_CAMSHAFT) c.cams = s.cams.get();
        pack(s, L, R, n, clk, c, target, wk, tapSink);
        if (s.type == INS_OFF && !fading()) { type=INS_OFF; bypass=0; }
        if (isLab(type)) lat=bendLatency(s,sr);
        return;
    }
    // the chopper keeps its ring running and works on the whole block
    if (type == INS_CHOPPER && ring[0].empty()) return; // (a pad strip has no CHOPPER)
    if (type == INS_CHOPPER) {
        // process wet into the buffers, mixing with dry inside
        chopper(s, L, R, n, clk, seed);
        wet += (target - wet) * (1 - s88m::pow(1 - wk, float(n)));
        if (s.type == INS_OFF && wet < 1e-4f) type = INS_OFF;
        return;
    }
    const float* p = s.p;
    // the key (section 35): through its high-pass when the slot has one (designed when it moves, a block at a time)
    const float khz = key != nullptr && s.keyHp > 0 ? float(eq::cutHz(s.keyHp)) : 0.f;
    if (khz > 0 && khz != keyHz) { if (keyHz <= 0) keyHpf.reset(); keyHpf.highpass(khz, 0.7071, sr); }
    keyHz = khz;
    auto keyAt = [&](int i) { return khz > 0 ? keyHpf.run(key[i], 0) : key[i]; };
    // moving: a parameter differs from the last block's; each glides across the block (still: exactly as ever)
    const bool moving = haveLast && (p[0] != lastP[0] || p[1] != lastP[1] || p[2] != lastP[2] || p[3] != lastP[3]);
    const float inv = 1.f / float(std::max(1, n));
    auto at = [&](int q, int i) { return lastP[q] + (p[q] - lastP[q]) * (float(i + 1) * inv); };
    // a synced rate that changes: the phase goes on from where it was (phOff), not from where the new rate would put it
    auto syncPhase = [&](double beats) {
        if (lastBeats > 0 && beats != lastBeats) phOff += clk.pos16 / (lastBeats * 4) - clk.pos16 / (beats * 4);
        lastBeats = beats;
    };
    switch (type) {
    case INS_GATE: {
        static const double RATE[3] = { 1, 2, 0.5 };
        const double step = RATE[std::clamp(int(std::lround(p[0])), 0, 2)];
        float depth = clampf(p[1], 0, 100) / 100, smooth = clampf(p[2], 0, 100) / 100, swing = clampf(p[3], 0, 100) / 100 * 0.33f;
        float att = float(1 - s88m::exp(-1 / ((0.0005 + smooth * 0.012) * sr))), rel = float(1 - s88m::exp(-1 / ((0.002 + smooth * 0.04) * sr)));
        for (int i = 0; i < n; ++i) {
            if (moving) {
                depth = clampf(at(1, i), 0, 100) / 100; swing = clampf(at(3, i), 0, 100) / 100 * 0.33f;
                if ((i & 15) == 0) { smooth = clampf(at(2, i), 0, 100) / 100; att = float(1 - s88m::exp(-1 / ((0.0005 + smooth * 0.012) * sr))); rel = float(1 - s88m::exp(-1 / ((0.002 + smooth * 0.04) * sr))); }
            }
            const double pos = clk.pos16 + clk.inc16 * i;
            const double sp = pos / step;
            const long si = long(std::floor(sp));
            double fr = sp - double(si);
            const int idx = int(((si % 16) + 16) % 16);
            bool open = (s.steps >> idx) & 1;
            if (si & 1) { if (fr < swing) open = false; fr = (fr - swing) / (1 - swing); }
            if (fr > 0.72) open = false;
            if (tapSink && tapSink->wantHits && open && !stepGatePrev) tapSink->pushHit(i, 1.f);
            stepGatePrev = open;
            const float tg = open ? 1.f : 1 - depth;
            gateEnv += (tg - gateEnv) * (tg > gateEnv ? att : rel);
            wet += (target - wet) * wk;
            const float g = 1 - wet + wet * gateEnv;
            if (tapSink) tapSink->pushSample1(g < 0.99999f ? 20.f * s88m::log10(std::max(1e-5f, g)) : 0.f);
            L[i] *= g;
            R[i] *= g;
        }
        break;
    }
    case INS_FILTER: {
        const double beats = rateBeats(p[3]);
        syncPhase(beats);
        double base = 40 * s88m::pow(2.0, clampf(p[0], 0, 100) / 100 * 8.6), depthOct = clampf(p[2], 0, 100) / 100 * 4;
        k = 2 - clampf(p[1], 0, 100) / 100 * 1.9;
        for (int i = 0; i < n; i += 16) {
            const int m = std::min(16, n - i);
            if (moving) { // (the coefficients every 16 samples, from the parameters there)
                base = 40 * s88m::pow(2.0, clampf(at(0, i), 0, 100) / 100 * 8.6); depthOct = clampf(at(2, i), 0, 100) / 100 * 4;
                k = 2 - clampf(at(1, i), 0, 100) / 100 * 1.9;
            }
            const double ph = (clk.pos16 + clk.inc16 * i) / (beats * 4) + phOff;
            const double hz = std::clamp(base * s88m::pow(2.0, depthOct * s88m::sin(2 * PI * ph)), 20.0, sr * 0.45);
            const double g = s88m::tan(PI * hz / sr);
            a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
            for (int j = i; j < i + m; ++j) {
                wet += (target - wet) * wk;
                float* io[2] = { &L[j], &R[j] };
                for (int c = 0; c < 2; ++c) {
                    const double x = *io[c], v3 = x - ic2[c], v1 = a1 * ic1[c] + a2 * v3, v2 = ic2[c] + a2 * ic1[c] + a3 * v3;
                    ic1[c] = 2 * v1 - ic1[c];
                    ic2[c] = 2 * v2 - ic2[c];
                    const double y = s.mode == 1 ? v1 * k : s.mode == 2 ? x - k * v1 - v2 : v2;
                    *io[c] = float(x + (y - x) * wet);
                }
            }
        }
        break;
    }
    case INS_DRIVE: {
        float drive = 1 + clampf(p[0], 0, 100) / 100 * 24, bias = clampf(p[2], 0, 100) / 100 * 0.4f, lev = clampf(p[3], 0, 100) / 100 * 1.6f;
        const float trim = std::fabs(s.gain) > 1e-6f ? float(s88m::pow(10.0, double(s.gain) / 20)) : 1.f;
        if (!moving) tone.lowpass(800 + clampf(p[1], 0, 100) / 100 * 16000, 0.7, sr);
        float comp = 1 / std::sqrt(drive);
        for (int i = 0; i < n; ++i) {
            if (moving) {
                drive = 1 + clampf(at(0, i), 0, 100) / 100 * 24; bias = clampf(at(2, i), 0, 100) / 100 * 0.4f; lev = clampf(at(3, i), 0, 100) / 100 * 1.6f;
                comp = 1 / std::sqrt(drive);
                if ((i & 15) == 0) tone.lowpass(800 + clampf(at(1, i), 0, 100) / 100 * 16000, 0.7, sr);
            }
            wet += (target - wet) * wk;
            thru += ((target > 0 ? 1.f : 0.f) - thru) * wk;
            float io[2] = { L[i], R[i] }, y[2], dry[2];
            bend[0].run(curve::Soft(), io, io, drive, bias, y, dry);
            const float rest = softClip(bias);
            for (int c = 0; c < 2; ++c) {
                y[c] = tone.run((y[c] - rest) * comp * 1.6f, c) * lev * trim;
                io[c] += (dry[c] - io[c]) * thru + (y[c] - dry[c]) * wet;
            }
            L[i] = io[0]; R[i] = io[1];
        }
        bend[0].flush();
        break;
    }
    case INS_CRUSHER: {
        float steps = s88m::pow(2.f, 1 + (1 - clampf(p[0], 0, 100) / 100) * 14);
        int every = 1 + int(s88m::pow(clampf(p[1], 0, 100) / 100, 2.f) * 31);
        float drive = 1 + clampf(p[2], 0, 100) / 100 * 6;
        if (!moving) tone.lowpass(1000 + clampf(p[3], 0, 100) / 100 * 17000, 0.7, sr);
        const float trim = std::fabs(s.gain) > 1e-6f ? float(s88m::pow(10.0, double(s.gain) / 20)) : 1.f;
        for (int i = 0; i < n; ++i) {
            if (moving) {
                steps = s88m::pow(2.f, 1 + (1 - clampf(at(0, i), 0, 100) / 100) * 14);
                every = 1 + int(s88m::pow(clampf(at(1, i), 0, 100) / 100, 2.f) * 31);
                drive = 1 + clampf(at(2, i), 0, 100) / 100 * 6;
                if ((i & 15) == 0) tone.lowpass(1000 + clampf(at(3, i), 0, 100) / 100 * 17000, 0.7, sr);
            }
            wet += (target - wet) * wk;
            if (--holdN <= 0) {
                holdN = every;
                hold[0] = std::round(softClip(L[i] * drive) * steps) / steps;
                hold[1] = std::round(softClip(R[i] * drive) * steps) / steps;
            }
            const float yl = tone.run(hold[0], 0) * trim, yr = tone.run(hold[1], 1) * trim;
            L[i] += (yl - L[i]) * wet;
            R[i] += (yr - R[i]) * wet;
        }
        break;
    }
    case INS_AUTOPAN: {
        const double beats = rateBeats(p[0]);
        syncPhase(beats);
        float depth = clampf(p[1], 0, 100) / 100, shape = clampf(p[2], 0, 100) / 100, off = clampf(p[3], 0, 100) / 100;
        for (int i = 0; i < n; ++i) {
            if (moving) { depth = clampf(at(1, i), 0, 100) / 100; shape = clampf(at(2, i), 0, 100) / 100; off = clampf(at(3, i), 0, 100) / 100; }
            wet += (target - wet) * wk;
            const double ph = (clk.pos16 + clk.inc16 * i) / (beats * 4) + off + phOff;
            const float sn = float(s88m::sin(2 * PI * ph));
            const float sq = clampf(sn * 6, -1, 1);
            const float pan = (sn + (sq - sn) * shape) * depth * wet; // -1..1
            const float a = (pan + 1) * float(PI) / 4;
            const float gl = s88m::cos(a) * 1.4142f, gr = s88m::sin(a) * 1.4142f;
            L[i] *= gl;
            R[i] *= gr;
        }
        break;
    }
    case INS_COMPRESSOR: {
        // Feed-forward, stereo-linked. The detector: half a peak follower (instant up, down over the release) and half a
        // 5 ms mean square, in dB; the gain computer (dyn::compGainDb: a 6 dB soft knee); the reduction smoothed with
        // the attack going down and the release coming back; auto makeup (what it takes off a -12.6 dBFS level); the
        // slot's MIX is the dry/wet: parallel ("New York") compression. Parameters glide across the block when they
        // move: the curve every sample, the times every 16.
        float thr = dyn::thresholdDb(p[0]), rat = dyn::ratio(p[1]);
        double atk = s88m::exp(-1 / (dyn::attackMs(p[2]) * 0.001 * sr)), rel = s88m::exp(-1 / (dyn::releaseMs(p[3]) * 0.001 * sr));
        // (keyed by another part, section 35, it ducks: no makeup, the part as it was between the key's hits)
        const bool duck = key != nullptr && s.key >= 0;
        float mk = duck ? 0.f : dyn::makeupDb(thr, rat);
        const double msK = 1 - s88m::exp(-1 / (0.005 * sr));
        const float mkK = float(1 - s88m::exp(-1 / (0.015 * sr)));
        if (cMk < 0.f) cMk = mk;
        if (!moving && !tapSink && cPk < 1e-7f && cMs < 1e-14f && std::fabs(cGr) < 1e-4f && std::fabs(wet - target) < 1e-5f) {
            bool silent = true;
            for (int i = 0; i < n && silent; ++i) {
                const float ax = std::max(std::fabs(L[i]), std::fabs(R[i]));
                if (!(ax < 1e-7f) || (key != nullptr && !(std::fabs(key[i]) < 1e-7f))) silent = false;
            }
            if (silent) { cMk = mk; break; }
        }
        for (int i = 0; i < n; ++i) {
            if (moving) { // the curve every sample (its makeup glides); the times every 16
                thr = dyn::thresholdDb(at(0, i)); rat = dyn::ratio(at(1, i)); mk = duck ? 0.f : dyn::makeupDb(thr, rat);
                if ((i & 15) == 0) { atk = s88m::exp(-1 / (dyn::attackMs(at(2, i)) * 0.001 * sr)); rel = s88m::exp(-1 / (dyn::releaseMs(at(3, i)) * 0.001 * sr)); }
            }
            cMk += (mk - cMk) * mkK;
            if (!std::isfinite(L[i])) L[i] = 0.f;
            if (!std::isfinite(R[i])) R[i] = 0.f;
            // the detector hears the track, or its key (section 35: another track, a pad, the track high-passed)
            const float rawK = key != nullptr ? keyAt(i) : 0.f;
            const float kx = std::isfinite(rawK) ? clampf(rawK, -16.f, 16.f) : 0.f;
            if (tapSink && key != nullptr) tapSink->pushKeySample(kx);
            const float dl = clampf(L[i], -16.f, 16.f), dr = clampf(R[i], -16.f, 16.f);
            const float x = key != nullptr ? std::fabs(kx) : std::max(std::fabs(dl), std::fabs(dr));
            cPk = x > cPk ? x : float(cPk * rel + x * (1 - rel));
            cMs += float(((key != nullptr ? kx * kx : (dl * dl + dr * dr) * 0.5f) - cMs) * msK);
            // (half the peak's dB and half the mean square's, as one logarithm of their product: 5 log10(pk^2 ms),
            // taken in base 2; the floors' product, 1e-30, is still a normal float)
            const float pk = cPk + 1e-9f, lv = 1.50514998f * s88m::log2(pk * pk * (cMs + 1e-12f));
            const float want = dyn::compGainDb(lv, thr, rat);
            cGr = want < cGr ? float(want + (cGr - want) * atk) : float(want + (cGr - want) * rel);
            const float g = s88m::exp2((cGr + cMk) * 0.166096405f); // (10^(dB/20), as a power of two: the cheaper call)
            wet += (target - wet) * wk;
            if (tapSink) {
                const float cut = duck ? g : s88m::exp2(cGr * 0.166096405f);
                const float grDb = TapGrSink::mixedDb(cut, wet);
                tapSink->pushSample1(grDb);
                if (tapSink->wantHits) {
                    if (cHitArmed && grDb < -1.f) {
                        tapSink->pushHit(i, clampf(-grDb / 24.f, 0.f, 1.f));
                        cHitArmed = false;
                    } else if (!cHitArmed && grDb > -0.3f) {
                        cHitArmed = true;
                    }
                }
            }
            L[i] += (L[i] * g - L[i]) * wet;
            R[i] += (R[i] * g - R[i]) * wet;
        }
        if (std::fabs(cPk) < 1e-20f) cPk = 0;
        if (cMs < 1e-30f) cMs = 0;
        break;
    }
    case INS_NGATE: {
        // NOISE GATE (section 35): a peak follower (instant up, 10 ms down) on the track or its key, in dB; open over the
        // threshold, closed 3 dB under it after a 15 ms hold; the gain glides open over the attack and closed over the
        // release, down to the RANGE (80 dB: shut; less: an expander's dip). Keyed, it is the gated snare and the
        // ducking trick's other half: a pad that opens only when the kick plays.
        float thr = dyn::gateThresholdDb(p[0]), floorG = s88m::pow(10.f, -dyn::gateRangeDb(p[1]) / 20);
        float atk = float(1 - s88m::exp(-1 / (dyn::gateAttackMs(p[2]) * 0.001 * sr))), rel = float(1 - s88m::exp(-1 / (dyn::gateReleaseMs(p[3]) * 0.001 * sr)));
        const float pkRel = float(s88m::exp(-1 / (0.010 * sr)));
        const int holdLen = int(dyn::GATE_HOLD_MS * 0.001 * sr);
        for (int i = 0; i < n; ++i) {
            if (moving && (i & 15) == 0) {
                thr = dyn::gateThresholdDb(at(0, i)); floorG = s88m::pow(10.f, -dyn::gateRangeDb(at(1, i)) / 20);
                atk = float(1 - s88m::exp(-1 / (dyn::gateAttackMs(at(2, i)) * 0.001 * sr))); rel = float(1 - s88m::exp(-1 / (dyn::gateReleaseMs(at(3, i)) * 0.001 * sr)));
            }
            const float kx = key != nullptr ? keyAt(i) : 0.f;
            if (tapSink && key != nullptr) tapSink->pushKeySample(kx);
            const float x = key != nullptr ? std::fabs(kx) : std::max(std::fabs(L[i]), std::fabs(R[i]));
            gPk = x > gPk ? x : gPk * pkRel;
            const float lv = 20 * s88m::log10(gPk + 1e-9f);
            if (lv > thr) { gOpen = true; gHold = holdLen; }
            else if (lv < thr - dyn::GATE_HYST_DB) { if (gHold > 0) --gHold; else gOpen = false; }
            if (tapSink && tapSink->wantHits && gOpen && !gHitPrev) {
                tapSink->pushHit(i, clampf(gPk, 0.f, 1.f));
            }
            gHitPrev = gOpen;
            const float tg = gOpen ? 1.f : floorG;
            gGain += (tg - gGain) * (tg > gGain ? atk : rel);
            wet += (target - wet) * wk;
            const float g = 1 - wet + wet * gGain;
            if (tapSink) tapSink->pushSample1(g < 0.99999f ? 20.f * s88m::log10(std::max(1e-5f, g)) : 0.f);
            L[i] *= g;
            R[i] *= g;
        }
        if (gPk < 1e-20f) gPk = 0;
        break;
    }
    case INS_TRANSIENT: {
        // The differential envelope of the SPL Transient Designer: two followers with the same release and a fast and a
        // slow attack (their ratio, in dB, is how much a sound is rising: the attack), two with the same fast attack and
        // a fast and a slow release (how much it is dying away: the sustain). ATTACK and SUSTAIN (50: none) scale those
        // into a gain, at most 18 dB either way; SPEED scales the times (x 0.5 .. 2); OUTPUT -12 .. +12 dB.
        float aAmt = dyn::transientAmount(p[0]), sAmt = dyn::transientAmount(p[1]), spd = dyn::transientSpeed(p[2]), out = dyn::outputDb(p[3]);
        auto coef = [&](float ms) { return float(s88m::exp(-1 / (double(ms) * spd * 0.001 * sr))); };
        float kFastA = coef(1), kSlowA = coef(25), kRelA = coef(60), kRelFast = coef(15), kRelSlow = coef(250);
        for (int i = 0; i < n; ++i) {
            if (moving && (i & 15) == 0) {
                aAmt = dyn::transientAmount(at(0, i)); sAmt = dyn::transientAmount(at(1, i)); out = dyn::outputDb(at(3, i));
                const float sp2 = dyn::transientSpeed(at(2, i));
                if (sp2 != spd) { spd = sp2; kFastA = coef(1); kSlowA = coef(25); kRelA = coef(60); kRelFast = coef(15); kRelSlow = coef(250); }
            }
            const float x = std::max(std::fabs(L[i]), std::fabs(R[i]));
            auto follow = [x](float& e, float up, float down) { const float k = x > e ? up : down; e = x + (e - x) * k; };
            follow(tA1, kFastA, kRelA);
            follow(tA2, kSlowA, kRelA);
            follow(tR1, kFastA, kRelFast);
            follow(tR2, kFastA, kRelSlow);
            const float attackDb = 20 * s88m::log10((tA1 + 1e-6f) / (tA2 + 1e-6f)), sustainDb = 20 * s88m::log10((tR2 + 1e-6f) / (tR1 + 1e-6f));
            const float gDb = clampf(aAmt * std::max(0.f, attackDb) + sAmt * std::max(0.f, sustainDb), -18, 18) + out;
            const float g = s88m::pow(10.f, gDb / 20);
            wet += (target - wet) * wk;
            L[i] += (L[i] * g - L[i]) * wet;
            R[i] += (R[i] * g - R[i]) * wet;
        }
        for (float* e : { &tA1, &tA2, &tR1, &tR2 }) if (*e < 1e-20f) *e = 0;
        break;
    }
    case INS_FUZZ: {
        // The two-stage fuzz pedal's circuit, by its parts: a coupling high-pass; two gain stages, each clipped by a diode pair
        // (antialiased) and rounded off by its capacitor (a low-pass), with a coupling high-pass between; the tone
        // stack, a first-order low-pass (720 Hz) and high-pass (1.8 kHz), as the circuit's resistors and capacitors make
        // them, blended by TONE (in the middle, the scoop its sound is known for), MIDS filling the scoop back with the
        // band between; the volume. SUSTAIN is the gain (each stage 2 .. 60 times), LEVEL the output. An expander at the
        // input (1:3 under -70 dBFS) keeps the fuzz from raising the converter's floor into a hiss between notes.
        if (fzLast[2] < 0) { fzLast[2] = 1; fzHp1.highpass(70, 0.6, sr); fzLp1.lowpass(5600, 0.6, sr); fzHp2.highpass(110, 0.6, sr); fzLp2.lowpass(4200, 0.6, sr); fzMid.lowpass(2500, 0.6, sr); }
        const float envUp = float(1 - s88m::exp(-1 / (0.001 * sr))), envDn = float(1 - s88m::exp(-1 / (0.08 * sr)));
        const float kLo = float(1 - s88m::exp(-2 * PI * 720 / sr)), kHi = float(1 - s88m::exp(-2 * PI * 1800 / sr)), thr = 3.1623e-4f; // (-70 dBFS)
        for (int i = 0; i < n; ++i) {
            const float sus = clampf(moving ? at(0, i) : p[0], 0, 100) / 100, tn = clampf(moving ? at(1, i) : p[1], 0, 100) / 100;
            const float mids = clampf(moving ? at(2, i) : p[2], 0, 100) / 100, lev = clampf(moving ? at(3, i) : p[3], 0, 100) / 100;
            const float g = 2 + sus * sus * 58;
            const float a = std::max(std::fabs(L[i]), std::fabs(R[i]));
            fzEnv += (a - fzEnv) * (a > fzEnv ? envUp : envDn);
            const float ex = fzEnv >= thr ? 1.f : (fzEnv / thr) * (fzEnv / thr); // 1:3 below: 2 dB down for each dB under
            wet += (target - wet) * wk;
            thru += ((target > 0 ? 1.f : 0.f) - thru) * wk;
            float io[2] = { L[i], R[i] }, a1_[2], a2_[2], dry[2];
            for (int c = 0; c < 2; ++c) a1_[c] = fzHp1.run(io[c] * ex, c);
            bend[0].run(curve::Diode(), a1_, io, g, 0, a2_, dry);
            for (int c = 0; c < 2; ++c) a1_[c] = fzHp2.run(fzLp1.run(a2_[c], c), c);
            bend[1].run(curve::Diode(), a1_, dry, g, 0, a2_, dry);
            for (int c = 0; c < 2; ++c) {
                const float x = fzLp2.run(a2_[c], c);
                fzTl[c] += (x - fzTl[c]) * kLo;
                fzTh[c] += (x - fzTh[c]) * kHi;
                const float lo = fzTl[c], hi = x - fzTh[c], mid = fzMid.run(x - lo, c);
                const float y = (lo * (1 - tn) + hi * tn + mid * mids * 0.9f) * lev * 0.5f;
                io[c] += (dry[c] - io[c]) * thru + (y - dry[c]) * wet;
            }
            L[i] = io[0]; R[i] = io[1];
        }
        if (fzEnv < 1e-20f) fzEnv = 0;
        for (auto& b : bend) b.flush();
        for (int c = 0; c < 2; ++c) { if (std::fabs(fzTl[c]) < 1e-20f) fzTl[c] = 0; if (std::fabs(fzTh[c]) < 1e-20f) fzTh[c] = 0; }
        break;
    }
    case INS_DOUBLER: {
        // ADT, the studio's double-tracking: the track (its two sides as one) a second time, 10 .. 45 ms late (TIME), its
        // speed wandering as a second tape machine's would (two slow wows and a seeded drift: DEPTH, up to about 15
        // cents), a little duller (TONE); the original towards one side and the double towards the other (SPREAD), each
        // equal-power. MIX brings the double in: at 0 the track is as it was.
        takeLines();
        if (!lines) break; // (not made yet: dry)
        DelayLine& dbl = lines->dbl;
        const uint32_t sd = seed;
        if (dblLast < 0) { dblRs = sd | 1u; dblLast = 0; }
        float tonePrev = -1, oc = 0, os = 1, dc = 1, ds = 1;
        for (int i = 0; i < n; ++i) {
            const float tm = clampf(moving ? at(0, i) : p[0], 0, 100) / 100, dp = clampf(moving ? at(1, i) : p[1], 0, 100) / 100;
            const float tn = clampf(moving ? at(3, i) : p[3], 0, 100) / 100, spread = clampf(moving ? at(2, i) : p[2], 0, 100) / 100;
            if (i == 0 || (moving && (i & 15) == 0)) {
                if (tn != tonePrev) { dblLp.lowpass(2500 + tn * 15000, 0.6, sr); tonePrev = tn; }
                // (the original as a stereo panner moves a stereo pair: the right folded into the left as it goes)
                const float xo = (1 - spread) * float(PI) / 2, ad = (1 + spread) * float(PI) / 4;
                oc = s88m::cos(xo); os = s88m::sin(xo); dc = 1.41421f * s88m::cos(ad); ds = 1.41421f * s88m::sin(ad);
            }
            const double want = (0.010 + tm * 0.035) * sr;
            if (dblNow < 0) dblNow = want;
            dblNow += (want - dblNow) * 0.0005;
            dblPh[0] += 0.43 / sr; if (dblPh[0] >= 1) dblPh[0] -= 1;
            dblPh[1] += 1.13 / sr; if (dblPh[1] >= 1) dblPh[1] -= 1;
            if (--dblDriftT <= 0) { dblRs = dblRs * 1664525u + 1013904223u; dblDriftT = sr * 0.25; }
            dblDrift += ((float(dblRs >> 8) / float(1 << 24)) * 2 - 1 - dblDrift) * 1.5e-5;
            // a wow of depth D samples at f Hz bends the pitch by 2 pi f D / sr: at DEPTH 100 about 15 cents
            const double wander = dp * sr * (0.0018 * s88m::sin(2 * PI * dblPh[0]) + 0.0005 * s88m::sin(2 * PI * dblPh[1]) + 0.004 * dblDrift);
            dbl.push((L[i] + R[i]) * 0.5f);
            const float x = dblLp.run(dbl.tap(dblNow + dp * sr * 0.0025 + wander), 0);
            // the original pans to -spread, the double to +spread (at 0 both in the middle), each at 0.72
            const float ol = L[i] + R[i] * oc, orr = R[i] * os;
            const float yl = 0.72f * (ol + x * dc), yr = 0.72f * (orr + x * ds);
            wet += (target - wet) * wk;
            L[i] += (yl - L[i]) * wet;
            R[i] += (yr - R[i]) * wet;
        }
        break;
    }
    default: break;
    }
    for (int q = 0; q < 4; ++q) lastP[q] = p[q];
    haveLast = true;
    if (s.type == INS_OFF && wet < 1e-4f) type = INS_OFF;
}

// The pack's programs and the sends' (section 37): in pieces of 256, the program's output against the track by MIX. A
// reverb or an echo: an ECHO's TIME is a division of the beat (or free: InsertSlot::sync), its wet x 1.4; a FLANGER's and a PHASER's (which carry the dry already) and an ENSEMBLE's (its lines add
// up) brought to about the track's level.
// An effect that takes its knobs once a block has them step at every block's edge while they move (a hand's, an LFO's, a lane's).
// So it runs a few samples at a time then, each with the knobs as they are there. Still, it runs the block as ever, bit for bit.
// Those not here take them through the block by themselves
static bool rampsItself(int type) {
    switch (type) {
    case INS_USER: // (its own way: user())
    case INS_FURNACE: case INS_MORTAR: case INS_SAWMILL: case INS_CAMSHAFT:
#define LAB(id,name,n,price,matrix,block) case INS_##id:
#include "LabRegistry.inc"
#undef LAB

    case INS_WAH: case INS_TREMOLO: case INS_EXCITER: case INS_FORMANT: case INS_DEESSER: case INS_RINGMOD: case INS_TAPE: case INS_LOFI: case INS_VINYL:
    case INS_HARMONIZER: case INS_VOCODER: case INS_SPRING: case INS_ROTARY: case INS_SPACE: case INS_RESONATOR: case INS_AUTOTALENT: return true;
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
    PackSet* const pks = this->pks && this->pks->has(PackSet::programOf(type)) ? this->pks.get() : nullptr; // (null: not made yet, and it is dry)
    switch (type) {
    case INS_USER: user(s, L, R, n, clk, target, wk, c, tapSink); return;
    case INS_MULTIMODE: multimode(s, L, R, n, target, wk); return;
    case INS_CONVOLVER: convolver(s, L, R, n, target, wk); return;
    case INS_FIRECHO: if (pks) pks->echo.process(s, L, R, n, target, wet); return; // (section 62)
    case INS_BBD: if (pks) pks->bbd.process(s.mode, p, L, R, n, target, wet, wk); return; // (section 66)
    case INS_HALL16: case INS_TANK: case INS_CLOUD: case INS_MULTIBAND: case INS_LIMITER: case INS_FREQSHIFT: case INS_DIODE: case INS_GRANULAR: case INS_AMP: case INS_FURNACE: case INS_MORTAR: case INS_SAWMILL: case INS_CAMSHAFT:
#define LAB(id,name,n,price,matrix,block) case INS_##id:
#include "LabRegistry.inc"
#undef LAB
        lib(s, L, R, n, c, target, wk, tapSink); return;
    case INS_WAH: case INS_TREMOLO: case INS_EXCITER: case INS_FORMANT: case INS_DEESSER: case INS_RINGMOD: case INS_TAPE: case INS_LOFI: case INS_VINYL:
        if (pks) pks->pk.process(type, p, L, R, n, c, target, wet, tapSink);
        return;
    case INS_PINGPONG2: case INS_MAILECHO: case INS_WIDER: case INS_SPONSOR: case INS_LAUGH: case INS_VHS:
        if (pks) pks->doom.process(type, p, L, R, n, c, target, wet);
        return;
    default: break;
    }
    const int fxT = insertSendFx(type);
    if (!pks && (fxT == FX_OFF || type == INS_SHOEBOX)) return; // (the pack's programs not made yet: dry)
    if (fxT != FX_OFF && hostSpent.load(std::memory_order_acquire) == nullptr)
        if (FxSlotProc* sp = spare.exchange(nullptr, std::memory_order_acq_rel)) {
            hostSpent.store(host.release(), std::memory_order_release);
            host.reset(sp); host->reset(); hosted.store(true, std::memory_order_release);
        }
    if (fxT != FX_OFF && !host) return; // (not made yet: dry)
    float g = 1;
    if (fxT != FX_OFF) {
        FxSlot fs;
        fs.type = fxT;
        for (int q = 0; q < 4; ++q) fs.p[q] = clampf(p[q], 0, 100);
        if (fxT == FX_ECHO || fxT == FX_PINGPONG || fxT == FX_TAPE) { if (s.sync != 0) { fs.sync = 1; fs.div = std::clamp(int(std::lround(p[0])), 0, numEchoSync - 1); fs.p[0] = 50; } }
        else if (s.sync > 0) { fs.sync = 1; fs.div = s.div; }
        if (type == INS_SHOEBOX) { fs.p[0] = 60 + 0.4f * clampf(p[0], 0, 100); fs.p[1] = 0; fs.p[2] = clampf(p[3], 0, 100); fs.p[3] = 80; } // (the cathedral: a big hall, SIZE 60..100)
        host->set(fs, clk.bpm);
        g = fxT == FX_FLANGER || fxT == FX_PHASER ? 0.7f : fxT == FX_ENSEMBLE ? 0.45f : 1.4f;
    }
    if (std::fabs(s.gain) > 1e-6f) g *= float(s88m::pow(10.0, double(s.gain) / 20)); // (the preset's trim)
    for (int i0 = 0; i0 < n; i0 += 256) {
        const int m = std::min(256, n - i0);
        float* xl = L + i0;
        float* xr = R + i0;
        FxCtx cc = c;
        cc.pos16 = c.pos16 + c.inc16 * i0;
        if(cc.waveOwner) for(int j=0;j<4;j++) cc.waveTurns[j]+=i0*cc.waveHz[j]/sr;
        if (c.side) cc.side = c.side + i0;
        float* yl = tw[0];
        float* yr = tw[1];
        if (fxT != FX_OFF) {
            host->setClock(cc.pos16, cc.inc16); host->setCtx(&cc); host->process(xl, xr, yl, yr, m); host->setCtx(nullptr);
            if (type == INS_SHOEBOX) pks->doom.swell(p, xl, xr, yl, yr, m);
        }
        else switch (type) {
            case INS_HARMONIZER: pks->harm.process(p, xl, xr, yl, yr, m, cc); break;
            case INS_VOCODER: pks->voc.process(p, xl, xr, yl, yr, m, cc); break;
            case INS_SPRING: pks->spring.process(p, xl, xr, yl, yr, m, cc); break;
            case INS_ROTARY: pks->rot.process(p, xl, xr, yl, yr, m, cc); break;
            case INS_SPACE: pks->dim.process(p, xl, xr, yl, yr, m, cc); break;
            case INS_RESONATOR: pks->reso.process(p, xl, xr, yl, yr, m, cc); break;
            case INS_AUTOTALENT: pks->harm.autoTalent(p, xl, xr, yl, yr, m, cc); break;
            default: return;
        }
        for (int j = 0; j < m; ++j) {
            wet += (target - wet) * wk;
            xl[j] += (yl[j] * g - xl[j]) * wet;
            xr[j] += (yr[j] * g - xr[j]) * wet;
        }
    }
}

// The library inserts (section 71): in pieces of 256, the program's output against the track by MIX (a LIMITER has
// delayed the track in place by its look-ahead, so the two line up); MIX 100 all wet once faded in
void InsertProc::lib(const InsertSlot& s, float* L, float* R, int n, const FxCtx& c, float target, float wk, TapGrSink* tapSink) {
    const int i = fxl::place(type);
    if (fxl::Fx* f = libNew[i].exchange(nullptr, std::memory_order_acq_rel)) libs[i].reset(f); // (asked once: none freed here)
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
        if ((type == INS_FURNACE || isLab(type)) && c.side) {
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
                type!=INS_VERBLAB && type!=INS_DELAYLAB && type!=INS_FREQLAB && s.p[4]>=(lab::blockOf(type)==lab::Block::drive?37.5f:75.f) ? float(lab::scale(s.p[5],30,3000)):0;
        }
        const bool split=labSlot && !asleep && labCut>0;
        const double g=split?s88m::tan(3.141592653589793*labCut/sr):0;
        const double pole=(1-g)/(1+g);
        if (tapSink) libs[i]->setTapSink(tapSink, pieceAt + i0);
        if(!asleep) libs[i]->process(retiring?nullptr:s.p, xl, xr, tw[0], tw[1], m, cc);
        if (tapSink) libs[i]->setTapSink(nullptr, 0);
        const auto* offset=isLab(s.type) ? libs[i]->mixOffset() : nullptr;
        const float *dl = libs[i]->lateDry(0), *dr = libs[i]->lateDry(1);
        const float gain=retiring?labGain:s.gain;
        if (!asleep && std::fabs(gain) > 1e-6f) { const float g = float(s88m::pow(10.0, double(gain) / 20)); for (int j = 0; j < m; ++j) { tw[0][j] *= g; tw[1][j] *= g; } } // (spec 74: the preset's trim)
        for (int j = 0; j < m; ++j) {
            const float goal=offset && !asleep ? clampf(target+offset[j],0,1) : target;
            wet += (goal - wet) * wk;
            if (std::fabs(goal - wet) < 1e-4f) wet = goal; // (all the way: a float's glide stops 1e-5 short, and a LIMITER's dry would show)
            if(labSlot) {
                // The dry line stays warm even asleep. On removal both paths leave with PDC.
                if(labFill>0) {
                    labDry.run(xl[j],xr[j],0);
                    --labFill;
                    continue;
                }
                auto direct=labDry.run(xl[j],xr[j],delay);
                float d=float(direct.l), e=float(direct.r);
                float step=retiring?1.f/PDC_FADE:float(100/sr);
                thru+=std::clamp((!retiring && (goal>0 || wet>0) ? 1.f:0.f)-thru,-step,step);
                // Original heads have their own Mix ramp. A chain of
                // banded parts must also fade in its matched dry path.
                bool original=type==INS_MODLAB && s.p[4]>=50.f/11;
                if((original || type==INS_DELAYLAB || type==INS_VERBLAB) && !retiring && goal>0)
                    thru=1;
                if(thru==0 || asleep) {
                    xl[j]=d; xr[j]=e;
                    if(closing && !labAsleep) { labAsleep=true; libs[i]->missed(); }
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
                xl[j]=mix(0,d,dl[j],tw[0][j]); xr[j]=mix(1,e,dr[j],tw[1][j]);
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
    if (mc::Machine* m = mcNew.load(std::memory_order_acquire)) { // (a new program: taken up when the old one can be handed back)
        if (mcOld.load(std::memory_order_acquire) == nullptr && mcNew.compare_exchange_strong(m, nullptr, std::memory_order_acq_rel)) {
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
    ramp.begin(s.p, prog.steps | (prog.late.k >= 0 ? 1u << prog.late.k : 0u));
    const int interval = prog.automation;
    const bool moving = ramp.moving && interval != mc::Prog::STEP;
    const int piece = moving ? (interval ? interval : prog.turn) : 256;
    float kp[mc::NKNOB];
    for (int q = 0; q < mc::NKNOB; ++q) kp[q] = s.p[q];
    const int uLat = microLatency(mcm->prog(), s.p, sr);
    PdcLine* dryLine = uLat > 0 ? userDry.get() : nullptr;
    float dryL[256], dryR[256];
    for (int i0 = 0; i0 < n; i0 += piece) {
        const int m = std::min(piece, n - i0);
        float* xl = L + i0;
        float* xr = R + i0;
        float* yl = tw[0];
        float* yr = tw[1];
        // (asleep for longer than that line is long, there is only silence in it: it can wait too)
        const bool dryRuns = dryLine && !(mcm->resting() && uRested.load(std::memory_order_relaxed) >= PDC_CAP && dryLine->delay() == uLat);
        if (dryRuns) {
            std::copy_n(xl, m, dryL);
            std::copy_n(xr, m, dryR);
            dryLine->run(dryL, dryR, m, uLat);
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
        for (int j = 0; j < m; ++j) {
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

void InsertProc::chopper(const InsertSlot& s, float* L, float* R, int n, const Clock& clk, uint32_t seed) {
    static const double SLICE[4] = { 0.5, 1, 2, 4 };
    const double sl16 = SLICE[std::clamp(int(std::lround(s.p[0])), 0, 3)];
    const double sliceSamples = sl16 / std::max(1e-9, clk.inc16);
    const size_t N = ring[0].size();
    const int FADE = int(std::max(32.0, sr * 0.003));
    const float wk = float(1 - s88m::exp(-1 / (0.01 * sr)));
    const float target = s.type == INS_OFF ? 0.f : clampf(s.mix, 0, 100) / 100;
    for (int i = 0; i < n; ++i) {
        ring[0][w] = toRing(L[i]);
        ring[1][w] = toRing(R[i]);
        const double pos = clk.pos16 + clk.inc16 * i;
        const long si = long(std::floor(pos / sl16 + 1e-9));
        if (si != slice) { // a slice boundary: what does the next one do?
            slice = si;
            rd[1] = rd[0];
            Reader r;
            const uint32_t h = hash32(seed, uint32_t(si), 77u);
            if (clk.running && hash01(h) * 100 < s.p[1]) {
                r.mode = 1;
                if (hash01(hash32(h, 1)) * 100 < s.p[2]) r.mode = 2;
                else if (hash01(hash32(h, 2)) * 100 < s.p[3]) r.mode = 3;
                r.len = beatFits(sliceSamples, double(N) / 2);
                r.start = double(w) - r.len * (1 + double(hash32(h, 3) % 2)); // the slice before (or the one before that)
            }
            rd[0] = r;
            fade = FADE;
        }
        float out[2];
        for (int c = 0; c < 2; ++c) {
            auto read = [&](Reader& r) -> float {
                switch (r.mode) {
                case 1: return ringAt(ring[c], r.start + std::fmod(r.pos, r.len));
                case 2: return ringAt(ring[c], r.start + r.len - 1 - std::fmod(r.pos, r.len));
                case 3: return ringAt(ring[c], r.start + std::fmod(r.pos * 0.5, r.len));
                default: return c ? R[i] : L[i];
                }
            };
            const float a = read(rd[0]);
            if (fade > 0) { const float b = read(rd[1]), f = float(fade) / float(FADE); out[c] = a + (b - a) * f; }
            else out[c] = a;
        }
        rd[0].pos += 1;
        rd[1].pos += 1;
        if (fade > 0) --fade;
        wet += (target - wet) * wk;
        L[i] += (out[0] - L[i]) * wet;
        R[i] += (out[1] - R[i]) * wet;
        if (++w == N) w = 0;
    }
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
    if (pres > 0) { // (section 35) a pre-fader send: the strip's input, cut only by the mute
        const float tm = muted ? 0.f : 1.f;
        for (int i = 0; i < n; ++i) {
            gm += (tm - gm) * k;
            for (int j = 0; j < pres; ++j) {
                const int s = preAt[j];
                const float g = (ts0[s] + (sends[s] - ts0[s]) * float(i + 1) / float(std::max(1, n))) * gm;
                if (g > 1e-5f) { sendL[s][i] += L[i] * g; sendR[s][i] += R[i] * g; }
            }
        }
    } else gm = muted ? 0.f : 1.f;
    // the targets glide in a line across the block (a ramp's steps join up), and a 4 ms one-pole takes off the corners
    const float inv = 1.f / float(std::max(1, n)), dl = (tl - tl0) * inv, dr = (tr - tr0) * inv;
    float ds[numBuses];
    for (int j = 0; j < there; ++j) ds[at[j]] = (sends[at[j]] - ts0[at[j]]) * inv;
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
        } else {
            mo += (to - mo) * k;
            mainL[i] += drive ? consoleColor::encode(l * mo, drive[i], source) : l * mo;
            mainR[i] += drive ? consoleColor::encode(r * mo, drive[i], source) : r * mo;
        }
        if (outL) outL[i] = l;
        if (outR) outR[i] = r;
        pk = std::max(pk, std::fabs(l) + std::fabs(r));
        for (int j = 0; j < there; ++j) {
            const int s = at[j];
            gs[s] += (ts0[s] + ds[s] * fi - gs[s]) * k;
            if (gs[s] > 1e-5f && !((pre >> s) & 1)) { sendL[s][i] += l * gs[s]; sendR[s][i] += r * gs[s]; }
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
        ip.prepare(rate, true, true, true); // (what its own type runs on, and no more)
        ip.provision(t);
        ip.provisionRing(t);
        ip.provisionPack(t);
        ip.provisionConv(s);
        ip.provisionLib(t);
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
void InsertProc::convolver(const InsertSlot& s, float* L, float* R, int n, float target, float wk) {
    if (ConvSet* c = cvNew.load(std::memory_order_acquire)) { // (a new impulse: taken up when the old one can be handed back)
        if (cvOld.load(std::memory_order_acquire) == nullptr && cvNew.compare_exchange_strong(c, nullptr, std::memory_order_acq_rel)) {
            cvOld.store(cvs.release(), std::memory_order_release);
            cvs.reset(c);
        }
    }
    if (!cvs) return; // (none yet: dry)
    ConvSet& c = *cvs;
    const float* p = s.p;
    const double decay = (100 - clampf(p[1], 0, 100)) / 100 * 6.907755278982137 / (0.25 * sr); // (ln 1000 over a quarter second)
    if (decay != c.decay) { c.cv.setDecay(decay); c.decay = decay; }
    const float loHz = float(20 * s88m::pow(50.0, double(clampf(p[2], 0, 100)) / 100)), hiHz = float(std::min(1000 * s88m::pow(20.0, double(clampf(p[3], 0, 100)) / 100), sr * 0.45));
    if (loHz != c.loHz) { c.lo.highpass(loHz, 0.7071, sr); c.loHz = loHz; }
    if (hiHz != c.hiHz) { c.hi.lowpass(hiHz, 0.7071, sr); c.hiHz = hiHz; }
    const int half = int(c.pre.size() / 2), dl = std::clamp(int(std::lround(clampf(p[0], 0, 100) / 100 * 0.25 * sr)), 0, half - 1);
    for (int j = 0; j < n; ++j) {
        c.pre[size_t(2 * c.pw)] = L[j]; c.pre[size_t(2 * c.pw + 1)] = R[j];
        int rp = c.pw - dl; if (rp < 0) rp += half;
        c.pw = c.pw + 1 == half ? 0 : c.pw + 1;
        const double x[2] = { c.pre[size_t(2 * rp)], c.pre[size_t(2 * rp + 1)] };
        double y[2];
        c.cv.tick(x, y);
        float l = c.lo.run(float(y[0]), 0), r = c.lo.run(float(y[1]), 1);
        if (hiHz < sr * 0.45 - 1) { l = c.hi.run(l, 0); r = c.hi.run(r, 1); }
        if (!std::isfinite(l) || !std::isfinite(r)) { l = r = 0; }
        wet += (target - wet) * wk;
        L[j] += (l - L[j]) * wet;
        R[j] += (r - R[j]) * wet;
    }
}

// MULTIMODE (section 50): P1 CUTOFF (20 Hz .. 20 kHz, as an octave scale), P2 RESONANCE, P3 SHAPE, P4 DRIVE (into the
// filter, tanh, its level given back); its mode the type
void InsertProc::multimode(const InsertSlot& s, float* L, float* R, int n, float target, float wk) {
    takeLines();
    const int m = std::clamp(s.mode + 1, 1, isd::FILTER_COUNT - 1);
    const float* p = s.p;
    const double fc = std::min(20 * s88m::pow(2.0, double(clampf(p[0], 0, 100)) / 100 * 9.97), sr * 0.45);
    const double res = clampf(p[1], 0, 100) / 100, shape = clampf(p[2], 0, 100) / 100;
    const float drive = 1 + clampf(p[3], 0, 100) / 100 * 7, gk = 1 / std::sqrt(drive);
    for (int i = 0; i < n; i += 16) {
        mmf.set(m, fc, res, sr, false, mmFresh ? 0 : 16, shape);
        mmFresh = false;
        for (int j = i; j < std::min(n, i + 16); ++j) {
            float l = L[j], r = R[j];
            wet += (target - wet) * wk;
            // (with DRIVE at nothing the curve is not run, and the dry is the track itself)
            const bool bent = drive > 1;
            thru += ((target > 0 && bent ? 1.f : 0.f) - thru) * wk;
            if (bent || thru > 1e-4f) {
                float io[2] = { l, r }, y[2], dry[2];
                bend[0].run(curve::Tanh(), io, io, drive, 0, y, dry);
                l = bent ? y[0] * gk : dry[0]; r = bent ? y[1] * gk : dry[1];
                L[j] += (dry[0] - L[j]) * thru; R[j] += (dry[1] - R[j]) * thru;
                if (!bent) { l = L[j]; r = R[j]; }
            }
            mmf.tick(l, r);
            L[j] += (l - L[j]) * wet;
            R[j] += (r - R[j]) * wet;
        }
    }
    mmf.flush();
    bend[0].flush();
}

} // namespace s88
