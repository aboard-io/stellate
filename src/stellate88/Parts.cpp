// The parts the engine makes for a song and gives back with it (Part.h): the inserts' processors, the sends' programs,
// pads 9 to 16, a rack's AUX OUTs, and the delay compensation's lines. eachPart is the one list of them: which slot, what
// the song has there (0: nothing), and how it is made.
#include "EngineImpl.h"
#include <algorithm>
#include <type_traits>

namespace s88 {

namespace {
template <class T, class... A> std::unique_ptr<T> made(A&&... a) { return std::make_unique<T>(std::forward<A>(a)...); }
bool keyed(const InsertSlot& s) { return (insertKeyed(s.type) || s.type == INS_VOCODER || s.type == INS_USER) && s.key >= 0; } // (a USER program's KEY, its second input, 49.4)

// every kit a DRUMS track may play: its own and its programs'
template <class F> void eachKit(Track& tr, F f) { f(tr.kit); for (auto& pr : tr.sounds) f(pr.kit); }

// a pad's inserts, over those kits: one kind as a track's slot has, or, where the kits differ, one processor for them all
int padKind(Track& tr, int p, const Song& S, double sr) {
    int kind = 0;
    eachKit(tr, [&](std::vector<Patch>& kit) {
        const int k = p < int(kit.size()) ? insertKind(kit[size_t(p)].strip.insert, S, sr) : 0;
        if (k == 0 || k == kind) return;
        kind = kind == 0 ? k : int((hash32(uint32_t(kind), uint32_t(k), 0x9ADu) & 0x3FFFFFFFu) | 0x40000000u);
    });
    return kind;
}
} // namespace

constexpr int METER_BLOCK = ONE_THREAD ? 128 : 16; // (a page's blocks are 128; a host's are as it likes)

template <class F> void Engine::eachPart(Song& S, F f) {
    const auto insert = [&](Part<InsertProc>& p, int kind, bool ring) {
        f(p, kind, [&] { auto i = made<InsertProc>(); i->prepare(sr, ring, true, true); return i; }); // (each then given what its effect needs: fillInsert)
    };
    const auto slotKind = [&](const InsertSlot& s) { return insertKind(s, S, sr); };
    for (int t = 0; t < numTracks; ++t) {
        const bool here = t < S.nTracks;
        Track& tr = S.tracks[size_t(t)];
        for (int k = 0; k < maxInserts; ++k) insert(inserts[t][k], here && k < tr.nInserts ? slotKind(tr.inserts[size_t(k)]) : 0, true);
        const bool drums = here && tr.mode == MODE_DRUMS;
        f(padMore[t], drums && tr.pads() > minPads ? 1 : 0, [&] { auto m = made<PadMore>(); readyPads(*m, t); return m; });
        for (int p = 0; p < maxPads; ++p) {
            PadMore* more = p < minPads ? nullptr : padMore[t].newest();
            if (p >= minPads && more == nullptr) break;
            insert(p < minPads ? padIns[t][p] : more->at[p - minPads].ins, drums ? padKind(tr, p, S, sr) : 0, false);
        }
        f(paraLines[t], here && paraOn(tr) ? 1 : 0, [&] { return made<std::vector<float>>(size_t(4 * isd::XFilter::LINE), 0.f); });
        f(places[t], here && tr.place.render != PLACE_OFF ? 1 : 0, [&] { auto p = made<Spatial>(); p->prepare(sr); return p; });
        // what its sounds have beside their voices: MANGLE operators' layers, a grand's other strings, a sounding board
        int layers = 0;
        bool grand = false, board = false;
        const auto sounds = [&](const Patch& P) {
            for (const Op& o : P.ops) grand = grand || o.type == OP_PIANO;
            board = board || P.board > 0 || P.sympathy > 0;
        };
        if (here && tr.mode != MODE_DRUMS) {
            sounds(tr.patch);
            for (const auto& s : tr.sounds) sounds(s.patch);
            for (const Patch& p : tr.plucks.made) sounds(p);
            const Track& in = tr.into >= 0 && tr.into < S.nTracks ? S.tracks[size_t(tr.into)] : tr; // (PLAYS INTO: the instrument's)
            for (int s = 0; s <= int(in.sounds.size()); ++s) layers = std::max(layers, std::min(int(in.layersOf(s).size()), maxLayers));
        }
        TrackRt& rt = trk[size_t(t)];
        f(rt.layers, layers, [&] { return made<Layers>(layers); });
        f(rt.piano, grand ? 1 : 0, [&] { auto p = made<PianoField>(); p->prepare(sr); return p; });
        f(rt.board, board ? 1 : 0, [&] { auto b = made<Soundboard>(); b->prepare(sr); return b; });
        f(rackOuts[t], here && maxBlock > 0 && S.auxOn(tr) != 0 ? 1 : 0, [&] { auto a = made<RackOuts>(); readyOuts(*a, t); return a; });
    }
    for (int g = 0; g < numGroups; ++g)
        for (int k = 0; k < maxInserts; ++k)
            insert(groupIns[g][k], g < S.nGroups && k < S.groups[size_t(g)].nInserts ? slotKind(S.groups[size_t(g)].inserts[size_t(k)]) : 0, true);
    for (int l = 0; l < numLoops; ++l)
        for (int k = 0; k < maxInserts; ++k) insert(lossIns[l][k], k < S.loss[l].nInserts ? slotKind(S.loss[l].inserts[size_t(k)]) : 0, true);
    // THE TAPE TABLE's lines, while the song has one or a tape is on it still; its air's, with speakers round it
    using Line = std::vector<float>;
    f(tableSplice, S.table.here || table.holds.load() || table.waits.load() ? 1 : 0, [&] { return made<Line>(TapeTable::spliceRoom, 0.f); });
    f(tableAir, S.table.here && S.table.set.air.any() ? 1 : 0, [&] { return made<Line>(TapeAir::room, 0.f); });
    { // a TRANSITION's ring: kept while it is long enough, and no more than twice what is wanted
        double longest = std::max(REMIX_LEN16[std::clamp(S.remix.length, 0, numRemixLen - 1)], remixAsked), slowest = S.bpm;
        for (const Section& s : S.sections) longest = std::max(longest, s.tBeats ? s.tBeats * 4. : REMIX_LEN16[std::clamp(s.tLen, 0, numRemixLen - 1)]);
        for (const auto& t : S.tempo) slowest = std::min(slowest, t.second);
        if (!ONE_THREAD && syncToHost.load(std::memory_order_relaxed)) slowest = BPM_MIN; // (a host's tempo is not the song's to say)
        const int least = int(Remix::frames(longest, slowest * 0.95, sr)), had = remixRing.kind();
        f(remixRing, S.noRing ? 0 : had >= least && had <= 2 * least ? had : least, [&] { return made<RemixRing>(size_t(least), Remix::echoFrames(slowest * 0.95, sr)); });
    }
#ifndef S88_MOVE_SILVERFISH // (the fixed bank has no sends)
    for (int k = 0; k < numFx; ++k) {
        const int type = S.fx[size_t(k)].type;
        f(fx[k], type == FX_OFF ? 0 : type, [&] { auto x = made<FxSlotProc>(); x->prepare(sr, type); return x; });
    }
#endif
    // ---- PDC (section 69): only a song with latency has lines, and each as long as its latest path
    const int most = pdcSong(S) && !S.noDelays ? pdcMost(S) : 0, room = most > 0 ? PdcLine::room(most) : 0;
    const auto line = [&](Part<PdcLine>& p, bool want, int channels) { f(p, want ? room : 0, [&] { return made<PdcLine>(channels, room); }); };
    for (int t = 0; t < numTracks; ++t) {
        const bool here = t < S.nTracks;
        Track& tr = S.tracks[size_t(t)];
        line(pdcTrack[t], here, 2);
        for (int k = 0; k < maxInserts; ++k) line(pdcKey[t][k], here && k < tr.nInserts && keyed(tr.inserts[size_t(k)]), 1);
        for (auto& q : pdcAux[t]) line(q, here && S.auxOn(tr) != 0, 2);
        const int to = here ? S.opOuts(tr) : 0;
        for (int g = 0; g < numGroups; ++g) line(pdcOp[t][g], (to >> g) & 1, 2);
        bool late = false;
        if (here && room > 0) eachKit(tr, [&](std::vector<Patch>& kit) { for (const Patch& p : kit) late = late || insertCanLate(p.strip.insert, S, sr); });
        for (int p = 0; p < maxPads; ++p) line(pdcPad[t][p], late && p < tr.pads(), 2);
        line(pdcPad[t][maxPads], late, 2); // (the kit's own voices')
    }
    for (int g = 0; g < numGroups; ++g) {
        const bool here = g < S.nGroups;
        GroupBus& G = S.groups[size_t(g)];
        line(pdcGroup[g], here, 2);
        for (int k = 0; k < numFx; ++k) line(pdcGroupSend[g][k], here && (k < legacyFx || S.fx[size_t(k)].type != FX_OFF), 2);
        for (int k = 0; k < maxInserts; ++k) line(pdcKey[numTracks + g][k], here && k < G.nInserts && keyed(G.inserts[size_t(k)]), 1);
    }
    f(meterLag, room, [&] { return made<MeterLag<lagK>>(MeterLag<lagK>::rows(room, METER_BLOCK)); });
    line(pdcLoop, true, 2); // (last: the audio thread runs the plan once it is there)
}

// The message thread, before the song is handed over. What the song has no use for goes first, at once where nothing
// plays meanwhile (Part.h), and only then is what it needs made: opening one song after another, only one's parts are held.
void Engine::dropParts(Song& S, bool atOnce) {
    eachPart(S, [&](auto& p, int kind, auto&&) { if (p.kind() != 0 && p.kind() != kind) p.drop(atOnce); });
    if (atOnce) lendLines(); // (what was freed just now is let go of)
}

// What there is no memory for (Heap.h), taken out of the song that is handed over: its document keeps it, and it is asked
// for again with the next change. First what every track needs, then the sends, then the tracks' effects in their order
namespace {
Need partNeed(const Part<PdcLine>&, int kind) { return { size_t(kind) * 2 * sizeof(float) + 256, size_t(kind) * sizeof(float) }; }
template <int K> Need partNeed(const Part<MeterLag<K>>&, int kind) { const size_t n = MeterLag<K>::bytes(MeterLag<K>::rows(kind, METER_BLOCK)); return { n, n }; }
Need partNeed(const Part<RemixRing>&, int kind) { return { size_t(kind) * 5 * sizeof(float) / 2, size_t(kind) * sizeof(float) }; } // (and its echo)
Need partNeed(const Part<Layers>&, int kind) { return { size_t(kind) * 56 * heap::KB, size_t(kind) * 53 * heap::KB }; }
template <class T> Need partNeed(const Part<T>&, int) { return { 104 * heap::KB, 90 * heap::KB }; } // (the largest of the others: a rack's outputs)
template <class T> constexpr bool late = std::is_same_v<T, Part<PdcLine>>;
template <int K> constexpr bool late<Part<MeterLag<K>>> = true;
template <class T> constexpr bool own = !late<T> && !std::is_same_v<T, Part<InsertProc>> && !std::is_same_v<T, Part<FxSlotProc>> && !std::is_same_v<T, Part<RemixRing>>;
} // namespace

void Engine::leaveOut(Song& S) {
    Need all = coming_, lines, ring;
    eachPart(S, [&](auto& p, int kind, auto&&) {
        using P = std::decay_t<decltype(p)>;
        if (kind == 0 || p.kind() == kind) return;
        if constexpr (own<P>) all += partNeed(p, kind);
        if constexpr (late<P>) lines += partNeed(p, kind);
        if constexpr (std::is_same_v<P, Part<RemixRing>>) ring += partNeed(p, kind);
    });
    struct Ask { Need need; InsertSlot* slot; int send; LeftOut said; };
    std::vector<Ask> asks;
    if (ring.bytes > 0) asks.push_back({ ring, nullptr, -1, { "transitions", "", "" } });
    if (lines.bytes > 0) asks.push_back({ lines, nullptr, -2, { "delays", "", "" } });
#ifndef S88_MOVE_SILVERFISH
    for (int k = 0; k < numFx; ++k)
        if (const int type = S.fx[size_t(k)].type; type != FX_OFF && fx[k].kind() != type) asks.push_back({ sendNeed(type, sr), nullptr, k, { "send", FX_NAMES[type], "" } });
#endif
    const auto slot = [&](Part<InsertProc>& p, InsertSlot& s, int kind, bool pad, const std::string& where) {
        if (s.type <= INS_OFF || s.type >= INS_COUNT) return;
        const InsertProc* i = p.newest();
        if (p.kind() == kind && i != nullptr && i->madeFor(s, S)) return;
        asks.push_back({ insertNeed(s, S, sr, pad), &s, -1, { "effect", INSERT_NAMES[s.type], where } });
    };
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
        Track& tr = S.tracks[size_t(t)];
        for (int k = 0; k < std::min(maxInserts, tr.nInserts); ++k) slot(inserts[t][k], tr.inserts[size_t(k)], insertKind(tr.inserts[size_t(k)], S, sr), false, tr.name);
        if (tr.mode != MODE_DRUMS) continue;
        PadMore* more = padMore[t].newest();
        eachKit(tr, [&](std::vector<Patch>& kit) {
            for (int p = 0; p < std::min(maxPads, int(kit.size())); ++p) {
                static Part<InsertProc> none; // (pads 9 to 16, whose strips are not made yet)
                slot(p < minPads ? padIns[t][p] : more != nullptr ? more->at[p - minPads].ins : none, kit[size_t(p)].strip.insert, padKind(tr, p, S, sr), true, tr.name);
            }
        });
    }
    for (int g = 0; g < std::min(numGroups, S.nGroups); ++g)
        for (int k = 0; k < std::min(maxInserts, S.groups[size_t(g)].nInserts); ++k) slot(groupIns[g][k], S.groups[size_t(g)].inserts[size_t(k)], insertKind(S.groups[size_t(g)].inserts[size_t(k)], S, sr), false, S.groups[size_t(g)].name);
    for (int l = 0; l < numLoops; ++l)
        for (int k = 0; k < std::min(maxInserts, S.loss[l].nInserts); ++k) slot(lossIns[l][k], S.loss[l].inserts[size_t(k)], insertKind(S.loss[l].inserts[size_t(k)], S, sr), false, "LOOP " + std::to_string(l + 1));
    Need whole = all;
    for (const Ask& a : asks) whole += a.need;
    if (asks.empty() || whole.fits()) return;
    for (const Ask& a : asks) {
        Need with = all;
        with += a.need;
        if (with.fits()) { all = with; continue; }
        if (a.slot != nullptr) { a.slot->type = INS_OFF; a.slot->net.reset(); a.slot->netLate = 0; }
        else if (a.send >= 0) S.fx[size_t(a.send)].type = FX_OFF;
        else (a.send == -2 ? S.noDelays : S.noRing) = true;
        leave(a.said, a.need);
    }
    if (!all.fits()) leftSum_ += all.bytes;
    dropParts(S, false); // (one that stood where the song now has none)
}

// The message thread, before the song is handed over: what it needs is made
void Engine::makeParts(Song& S) {
    eachPart(S, [&](auto& p, int kind, auto&& make) { if (p.kind() != kind) p.put(kind, make()); });
    // what each insert's effect runs on: made with it, or later in place when the slot asks for more (a program edited)
    const auto fill = [&](Part<InsertProc>& p, InsertSlot& s, bool pad) {
        InsertProc* i = p.newest();
        if (i == nullptr) return;
        if (!pad) { i->provision(s.type); i->provisionRing(s.type); } // (a send's program; a CHOPPER's, TAPE's or VINYL's ring: a pad's strip has neither)
        i->provisionPack(s.type);
        i->provisionMicro(s, S);
        i->provisionConv(s);
        i->provisionTest(s.type);
    };
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
        Track& tr = S.tracks[size_t(t)];
        for (int k = 0; k < std::min(maxInserts, tr.nInserts); ++k) fill(inserts[t][k], tr.inserts[size_t(k)], false);
        if (tr.mode != MODE_DRUMS) continue;
        PadMore* more = padMore[t].newest();
        eachKit(tr, [&](std::vector<Patch>& kit) {
            for (int p = 0; p < std::min(more != nullptr ? maxPads : minPads, int(kit.size())); ++p)
                fill(p < minPads ? padIns[t][p] : more->at[p - minPads].ins, kit[size_t(p)].strip.insert, true);
        });
    }
    for (int g = 0; g < std::min(numGroups, S.nGroups); ++g)
        for (int k = 0; k < std::min(maxInserts, S.groups[size_t(g)].nInserts); ++k) fill(groupIns[g][k], S.groups[size_t(g)].inserts[size_t(k)], false);
    // a loop's inserts (the Loss Studio), and the copy's journal
    for (int l = 0; l < numLoops; ++l)
        for (int k = 0; k < std::min(maxInserts, S.loss[l].nInserts); ++k) {
            fill(lossIns[l][k], S.loss[l].inserts[size_t(k)], false);
            if (maxBlock > 0) lossChain[l].make(maxBlock);
        }
}

template <class T> bool Engine::take(Part<T>& p, bool hold) {
    if (!p.due()) return true;
    if (hold || spent.room() == 0) return false;
    if (T* old = p.take()) spent.push({ old, [](void* q) { delete static_cast<T*>(q); } });
    return true;
}

// What runs on a part's memory is told where it is now, or that it has none: whenever parts are taken up or freed
void Engine::lendLines() {
    for (int t = 0; t < numTracks; ++t) {
        auto& pa = trk[size_t(t)].para;
        float* const combs = paraLines[t] ? paraLines[t]->data() : nullptr;
        if (pa.flt.xf.line != combs) { pa.flt.xf.lend(combs); pa.flt2.xf.lend(combs ? combs + 2 * isd::XFilter::LINE : nullptr); }
    }
    table.lend(tableSplice ? tableSplice->data() : nullptr, tableAir ? tableAir->data() : nullptr);
    if (!remixRing) remixer.lend(nullptr);
}

// The audio thread, each block until all is done: with the newest song playing, its parts in and the last one's out.
void Engine::takeParts() {
    if (cur == nullptr || partsDone == cur->serial || cur->serial != newest.load(std::memory_order_acquire)) return;
    const Song& S = cur->song;
    bool all = true;
    // (an effect taken off while it plays fades out first, so nothing clicks)
    const auto insert = [&](Part<InsertProc>& p, bool run) { all &= take(p, run && playing && p.leaving() && p && p->fading()); };
    for (int t = 0; t < numTracks; ++t) {
        for (int k = 0; k < maxInserts; ++k) insert(inserts[t][k], t < S.nTracks && k < S.tracks[size_t(t)].nInserts);
        for (auto& p : padIns[t]) insert(p, false);
        all &= take(padMore[t]);
        if (PadMore* m = padMore[t].get()) for (auto& l : m->at) insert(l.ins, false);
        all &= take(rackOuts[t]);
        all &= take(paraLines[t]);
        all &= take(places[t]);
        all &= take(trk[size_t(t)].layers);
        all &= take(trk[size_t(t)].piano);
        all &= take(trk[size_t(t)].board);
    }
    for (int g = 0; g < numGroups; ++g) for (int k = 0; k < maxInserts; ++k) insert(groupIns[g][k], g < S.nGroups && k < S.groups[size_t(g)].nInserts);
    for (auto& l : lossIns) for (auto& p : l) insert(p, false);
    for (auto& f : fx) all &= take(f);
    all &= take(tableSplice, tableSplice.leaving() && table.active());
    all &= take(tableAir, tableAir.leaving() && table.airBusy());
    if (remixRing.due() && spent.room() > 0) { remixer.lend(remixRing.coming()); all &= take(remixRing); } // (while the one before is there to copy from)
    lendLines();
    all &= takeLines();
    if (all) partsDone = cur->serial;
}

// The delays all together: a longer or shorter line goes on from where the last one was; and lines no longer wanted
// glide to no delay before they go
bool Engine::takeLines() {
    const Song& S = cur->song;
    if (playing && pdcLoop.leaving()) {
        bool late = false;
        for (int t = 0; t < S.nTracks; ++t) if (pdcTrack[t]) late |= pdcTrack[t]->gliding();
        for (int g = 0; g < S.nGroups; ++g) if (pdcGroup[g]) late |= pdcGroup[g]->gliding();
        if (late) return false;
    }
    bool all = true;
    const auto line = [&](Part<PdcLine>& p) {
        if (PdcLine *to = p.coming(), *from = p.get(); to != nullptr && from != nullptr) to->follow(*from);
        all &= take(p);
    };
    for (auto& p : pdcTrack) line(p);
    for (auto& p : pdcGroup) line(p);
    for (auto& r : pdcGroupSend) for (auto& p : r) line(p);
    for (auto& r : pdcKey) for (auto& p : r) line(p);
    for (auto& r : pdcPad) for (auto& p : r) line(p);
    for (auto& r : pdcAux) for (auto& p : r) line(p);
    for (auto& r : pdcOp) for (auto& p : r) line(p);
    all &= take(meterLag);
    line(pdcLoop);
    return all;
}

// (audio not running) every part there at the engine's rate and block
void Engine::readyParts() {
    const auto ins = [&](Part<InsertProc>& p, bool ring) { p.each([&](InsertProc& i) { i.prepare(sr, ring, true, true); }); };
    const auto clear = [](Part<PdcLine>& p) { p.each([](PdcLine& l) { l.reset(); }); };
    for (auto& r : inserts) for (auto& p : r) ins(p, true);
    for (auto& r : groupIns) for (auto& p : r) ins(p, true);
    for (auto& r : lossIns) for (auto& p : r) ins(p, true);
    for (auto& r : padIns) for (auto& p : r) ins(p, false);
    for (int t = 0; t < numTracks; ++t) {
        padMore[t].each([&](PadMore& m) { readyPads(m, t); for (auto& l : m.at) ins(l.ins, false); });
        rackOuts[t].each([&](RackOuts& a) { readyOuts(a, t); });
        places[t].each([&](Spatial& p) { p.prepare(sr); });
        trk[size_t(t)].piano.each([&](PianoField& p) { p.prepare(sr); });
        trk[size_t(t)].board.each([&](Soundboard& b) { b.prepare(sr); });
        for (auto& p : pdcAux[t]) clear(p);
        for (auto& p : pdcOp[t]) clear(p);
        for (auto& p : pdcPad[t]) clear(p);
        clear(pdcTrack[t]);
    }
    tableSplice.each([](auto& l) { std::fill(l.begin(), l.end(), 0.f); });
    tableAir.each([](auto& l) { std::fill(l.begin(), l.end(), 0.f); });
    for (auto& f : fx) f.each([&](FxSlotProc& x) { x.prepare(sr, x.madeFor()); });
    for (auto& p : pdcGroup) clear(p);
    for (auto& r : pdcGroupSend) for (auto& p : r) clear(p);
    for (auto& r : pdcKey) for (auto& p : r) clear(p);
    clear(pdcLoop);
    meterLag.each([](MeterLag<lagK>& m) { m.clear(); });
    if (Snapshot* s = pending.load() ? pending.load() : waiting ? waiting : cur) { dropParts(s->song, false); makeParts(s->song); partsDone = 0; } // (another rate: longer lines)
}

// (a plug-in outside the engine runs in a slot that has no effect of the engine's own)
bool Engine::trackInsertRuns(int t, int k, const InsertSlot& s) {
    if (inserts[t][k]) return inserts[t][k]->inPath(s, playing);
    return s.on && externalInsertSlot(t, k) != nullptr;
}

// the latest any path of the song can be: its latest track, through every GROUP at worst
int Engine::pdcMost(const Song& S) const {
    int most = 0;
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
        const Track& tr = S.tracks[size_t(t)];
        int pads = 0, own = tr.netLate;
        const auto kit = [&](const std::vector<Patch>& k) { for (const Patch& p : k) if (p.strip.insert.type != INS_OFF) pads = std::max(pads, insertMostLate(p.strip.insert, S, sr)); };
        kit(tr.kit);
        for (const auto& pr : tr.sounds) kit(pr.kit);
        for (int k = 0; k < std::min(maxInserts, tr.nInserts); ++k) {
            if (tr.inserts[size_t(k)].type != INS_OFF) own += insertMostLate(tr.inserts[size_t(k)], S, sr);
            if (externalInsertSlot(t, k)) return PDC_CAP - 1; // (a plug-in outside says how late it is as it runs)
        }
        most = std::max(most, own + pads);
    }
    for (int g = 0; g < std::min(numGroups, S.nGroups); ++g)
        for (int k = 0; k < std::min(maxInserts, S.groups[size_t(g)].nInserts); ++k)
            if (S.groups[size_t(g)].inserts[size_t(k)].type != INS_OFF) most += insertMostLate(S.groups[size_t(g)].inserts[size_t(k)], S, sr);
    return std::clamp(most, 1, PDC_CAP - 1);
}

} // namespace s88
