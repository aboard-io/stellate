// The parts the engine makes for a song and gives back with it (Part.h): the inserts' processors, the buses,
// pads 9 to 16, a rack's AUX OUTs, and the delay compensation's lines. eachPart is the one list of them: which slot, what
// the song has there (0: nothing), and how it is made.
#include "EngineImpl.h"
#include "BeatRows.h"
#include <algorithm>
#include <cstring>
#include <type_traits>

namespace s88 {

namespace {
template <class T, class... A> std::unique_ptr<T> made(A&&... a) { return std::make_unique<T>(std::forward<A>(a)...); }
bool keyed(const InsertSlot& s) { return (insertKeyed(s.type) || s.type == INS_USER) && s.key >= 0; } // (a USER program's KEY, its second input, 49.4)

// every kit a DRUMS track may play: its own and its programs'
template <class F> void eachKit(Track& tr, F f) { f(tr.kit); for (auto& pr : tr.sounds) f(pr.kit); }

// a pad's inserts, over those kits: one kind as a track's slot has, or, where the kits differ, one processor for them all
template <class F> void eachPadRow(Track& tr, int p, F f) { eachKit(tr, [&](std::vector<Patch>& kit) { if (p < int(kit.size())) f(kit[size_t(p)].strip.inserts); }); }
int padKind(Track& tr, int p, int slot, const Song& S, double sr) {
    int kind = 0;
    eachPadRow(tr, p, [&](InsertRow& row) {
        const int k = row.has(slot) ? insertKind(row[size_t(slot)], S, sr) : 0;
        if (k == 0 || k == kind) return;
        kind = kind == 0 ? k : int((hash32(uint32_t(kind), uint32_t(k), 0x9ADu) & 0x3FFFFFFFu) | 0x40000000u);
    });
    return kind;
}
// what an insert is set to, in one number: how one that was moved is known again
uint64_t setTo(const InsertSlot& s) {
    uint64_t h = 1469598103934665603ull;
    const auto in = [&](uint64_t v) { h = (h ^ v) * 1099511628211ull; };
    for (float v : s.p) { uint32_t b; std::memcpy(&b, &v, sizeof b); in(b); }
    if (s.beatRows) {
        for (auto k : s.beatRows->source) in(k);
        for (const auto& lane : s.beatRows->at) for (const auto& step : lane) {
            uint32_t bits;
            std::memcpy(&bits, &step.much, sizeof bits);
            in(bits);
            in(step.likely | step.tied << 8 | step.glides << 9 | step.present << 10);
        }
    }
    for (int v : { s.type, s.mode, s.key, s.keyPad, s.prog }) in(uint64_t(int64_t(v)));
    in(s.netKey);
    if (s.ext) in(std::hash<std::string>()(s.ext->pluginId));
    in(std::hash<std::string>()(s.ir));
    return h;
}
} // namespace

// The message thread, with a song about to be handed over: each of its inserts takes the place of the one it was, if it
// was in the row before: the same effect set the same, wherever it now stands; or the same effect in the same place, set
// otherwise; or the nearest of its kind. The rest have places of their own, new, or what stood there before.
void Engine::seatRow(Row& row, int n, const std::function<std::pair<int, uint64_t>(int)>& what, bool atOnce, bool fade) {
    Row was;
    was.swap(row);
    row.resize(size_t(n));
    std::vector<std::pair<int, uint64_t>> want;
    want.reserve(size_t(n));
    for (int k = 0; k < n; ++k) want.push_back(what(k));
    const auto give = [&](int k, size_t from) { row[size_t(k)] = std::move(was[from]); was[from].reset(); };
    const auto here = [&](int k) { return size_t(k) < was.size() && was[size_t(k)] != nullptr; };
    const auto look = [&](auto same) { // (first where it stood, then anywhere)
        for (int k = 0; k < n; ++k) if (!row[size_t(k)] && here(k) && same(*was[size_t(k)], want[size_t(k)])) give(k, size_t(k));
        for (int k = 0; k < n; ++k)
            for (size_t j = 0; !row[size_t(k)] && j < was.size(); ++j) if (was[j] && same(*was[j], want[size_t(k)])) give(k, j);
    };
    look([](const InsertPlace& p, const auto& w) { return p.sum == w.second; });
    look([](const InsertPlace& p, const auto& w) { return w.first != 0 && p.proc.kind() == w.first; });
    for (int k = 0; k < n; ++k) {
        if (!row[size_t(k)] && here(k)) give(k, size_t(k));
        if (!row[size_t(k)]) row[size_t(k)] = std::make_shared<InsertPlace>();
        row[size_t(k)]->sum = want[size_t(k)].second;
    }
    auto& leaving = row.leaving;
    if (atOnce || !fade) leaving.clear();
    else {
        // Another snapshot may arrive before the audio thread has
        // finished with a removed slot. It hands the processor back last.
        leaving.erase(std::remove_if(leaving.begin(), leaving.end(),
            [](const auto& old) { return !old.second->proc.get(); }), leaving.end());
        int removed = 0;
        for (size_t k = 0; k < was.size(); ++k) {
            auto& old = was[k];
            if (!old || !isLab(old->proc.kind())) continue;
            old->proc.drop(false);
            leaving.emplace_back(std::min(n, int(k) - removed++), std::move(old));
        }
    }
    // (what is left goes with the last song that has it; where nothing plays meanwhile, now)
    if (atOnce) for (auto& p : was) if (p) { p->proc.drop(true); p->key.drop(true); }
}

void Engine::seat(Song& S, bool atOnce, bool opening) {
    const auto grid=[&](Row& row,InsertRow& r) {
        if (atOnce) { row.memory.reset(); row.transition.reset(); }
        if (r.size() && !row.transition) row.transition=std::make_shared<GridFade>();
        r.transition=row.transition;
        r.memory.reset();
        if (!r.parallel()) { row.memory.reset(); return; }
    };
    const auto rowOf = [&](int whose) -> Row& { return whose >= 0 ? rows.track[whose] : whose == ON_MASTER ? rows.master : whose <= ON_LOOP ? rows.loop[ON_LOOP - whose] : rows.group[-1 - whose]; };
    eachInsert(S, [&](InsertRow& r, int whose) {
        Row& row = rowOf(whose);
        // A take belongs to one performance. Retire through Part before
        // matching slots, including identical reloads and queued edits.
        if (opening) for (auto& place : row)
            if (place && place->proc.kind()==INS_LOOPLAB) place->proc.drop(atOnce);
        seatRow(row, r.size(), [&](int k) { return std::pair(insertKind(r[size_t(k)], S, sr), setTo(r[size_t(k)])); }, atOnce, whose > ON_LOOP);
        if (whose>ON_LOOP) grid(row,r);
        r.leaving = row.leaving;
        for (int k = 0; k < r.size(); ++k) r[size_t(k)].at = row[size_t(k)];
    });
    const auto none = [&](Row& row) { if (!row.empty() || !row.leaving.empty()) seatRow(row, 0, {}, atOnce); };
    for (int t = S.nTracks; t < numTracks; ++t) none(rows.track[t]);
    for (int g = S.nBuses; g < numBuses; ++g) none(rows.group[g]);
    for (int t = 0; t < numTracks; ++t) {
        Track& tr = S.tracks[size_t(t)];
        const bool drums = t < S.nTracks && tr.mode == MODE_DRUMS;
        for (int p = 0; p < maxPads; ++p) {
            Row& row = rows.pad[t][p];
            if (!drums || p >= std::max(minPads, tr.pads())) { none(row); continue; }
            int n = 0;
            eachPadRow(tr, p, [&](InsertRow& r) { n = std::max(n, r.size()); });
            seatRow(row, n, [&](int k) {
                uint64_t sum = 0;
                eachPadRow(tr, p, [&](InsertRow& r) { sum = sum * 1099511628211ull + (r.has(k) ? setTo(r[size_t(k)]) : 0); });
                return std::pair(padKind(tr, p, k, S, sr), sum);
            }, atOnce, true);
            eachPadRow(tr, p, [&](InsertRow& r) {
                grid(row,r);
                r.leaving = row.leaving;
                for (int k=0;k<r.size();++k) r[k].at=row[k];
            });
            // A kit change must not withdraw Hold storage from a
            // different program using this same processor.
            for (int k=0;k<n;++k) {
                bool hold=false;
                eachPadRow(tr,p,[&](InsertRow& r){ if (r.has(k) && r[k].send.canHold()) hold=true; });
                if (hold) eachPadRow(tr,p,[&](InsertRow& r){ if (r.has(k)) r[k].send.automated=true; });
            }
            // The kits share one processor. A later, dry kit must not
            // withdraw the Return provisioned for another program.
            for(int k=0;k<n;++k) {
                bool need=false;
                eachPadRow(tr,p,[&](InsertRow& r){ if(r.has(k) && lab::needsReturn(r[k])) need=true; });
                if(need) eachPadRow(tr,p,[&](InsertRow& r){
                    if(r.has(k) && r[k].type==INS_FUZZLAB) r[k].labReturn=true;
                });
            }
        }
    }
    for (size_t i = 0; i < outsideWaits.size();) { // (a plug-in outside the engine that was named before its slot was here)
        Outside& o = outsideWaits[i];
        Row& row = rows.track[o.t];
        if (o.k >= int(row.size())) { ++i; continue; }
        publishExternal(row[size_t(o.k)]->outside, std::move(o.slot));
        outsideWaits.erase(outsideWaits.begin() + long(i));
    }
}

// a knob turned in the song that plays (SetMix): the place knows its insert by how it is set now
void Engine::turned(const Song& S, const Command& c) {
    const auto known = [&](Row& row, const InsertRow& r) { if (r.has(c.c) && c.c < int(row.size())) row[size_t(c.c)]->sum = setTo(r[size_t(c.c)]); };
    if (c.a == MIX_TRK_INS_P && c.b >= 0 && c.b < S.nTracks) known(rows.track[c.b], S.tracks[size_t(c.b)].inserts);
    if (c.a == MIX_BUS_INS_P && c.b >= 0 && c.b < S.nBuses) known(rows.group[c.b], S.buses[size_t(c.b)].inserts);
    if (c.a == MIX_MST_INS_P) known(rows.master, S.mix.inserts);
}

// What may have to wait on its way (Buses.h): for each track and bus, every two places it plays into or sends to, where the first may
// want its sound earlier than the second, which has something late between it and the master
namespace {
struct LatePair { int from, to; bool sent; };
std::vector<LatePair> latePairs(const Song& S, double sr) {
    bool late[busPlaces] = {}; // (place, 0 the master: is there anything late from there on?)
    for (int at = S.nBuses - 1; at >= 0; --at) {
        const int b = S.busOrder[at];
        const MixBus& B = S.buses[size_t(b)];
        bool any = late[S.outOfBus(b)];
        for (const InsertSlot& s : B.inserts) any = any || insertCanLate(s, S, sr);
        for (int k = 0; k < S.nBuses; ++k) any = any || (B.sends[k] > 0 && S.feeds(b, k) && late[k + 1]);
        late[b + 1] = any;
    }
    // A send that a line over the song opens is not known here, so where few buses are late each track has its way to them ready
    uint32_t lates = 0; int many = 0;
    for (int k = 0; k < S.nBuses; ++k) if (late[k + 1]) { lates |= 1u << k; ++many; }
    if (many > 3) lates = 0;
    std::vector<LatePair> all;
    const auto pairs = [&](int out, uint32_t sends) { // (out: played into; sends: a bit each)
        const auto to = [&](int from, int place, bool sent) {
            if (from == place || !late[from]) return;
            for (const LatePair& p : all) if (p.from == from && p.to == place && p.sent == sent) return;
            all.push_back({ from, place, sent });
        };
        const auto each = [&](int from) { to(from, out, false); for (int k = 0; k < S.nBuses; ++k) if ((sends >> k) & 1) to(from, k + 1, true); };
        each(out);
        for (int k = 0; k < S.nBuses; ++k) if ((sends >> k) & 1) each(k + 1);
    };
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        if (const uint32_t sends = S.sendsOf(tr) | lates) pairs(S.outOf(tr), sends);
    }
    for (int b = 0; b < S.nBuses; ++b) {
        if (const uint32_t sends = S.sendsOf(b)) pairs(S.outOfBus(b), sends);
    }
    return all;
}
} // namespace

// (what kind of BusLates: how many, each of 2^size samples, and which)
int latesKind(int many, int size, uint32_t which) { return int((which & 0x7FFu) << 20) | (size << 15) | std::min(many, 0x7FFF); }
constexpr int METER_BLOCK = ONE_THREAD ? 128 : 16; // (a page's blocks are 128; a host's are as it likes)

template <class F> void Engine::eachPart(Song& S, F f) {
    const auto insert = [&](Part<InsertProc>& p, int kind) {
        f(p, kind, [&] {
            auto i = made<InsertProc>();
            i->prepare(sr, true, true, true);
            // A mixed kit slot (high bit in padKind) can also hold a Lab.
            if (insertWide(kind) || (kind & 0x40000000)) i->gridInput=made<GridFade>();
            return i;
        }); // (each then given what its effect needs: makeParts)
    };
    const auto slotKind = [&](const InsertSlot& s) { return insertKind(s, S, sr); };
    for (int t = 0; t < numTracks; ++t) {
        const bool here = t < S.nTracks;
        Track& tr = S.tracks[size_t(t)];
        if (here) for (InsertSlot& s : tr.inserts) insert(s.at->proc, slotKind(s));
        const bool drums = here && tr.mode == MODE_DRUMS;
        f(padMore[t], drums && tr.pads() > minPads ? 1 : 0, [&] { auto m = made<PadMore>(); readyPads(*m, t); return m; });
        for (int p = 0; p < maxPads; ++p) {
            Row& row = rows.pad[t][p];
            for (int k = 0; drums && k < int(row.size()); ++k) insert(row[size_t(k)]->proc, padKind(tr, p, k, S, sr));
        }
        f(paraLines[t], here && paraOn(tr) ? 1 : 0, [&] { return made<std::vector<float>>(size_t(4 * isd::XFilter::LINE), 0.f); });
        { // THE STAGE (Stage.h): kept while the song has a stage that the track plays straight into, on it or not, so that it steps up and down with no click
            const bool stands = here && maxBlock > 0 && S.stage.here && S.outOf(tr) == S.stage.bus;
            bool apart = false;
            if (stands) eachKit(tr, [&](std::vector<Patch>& kit) { for (const Patch& p : kit) apart = apart || p.strip.depth >= 0; });
            f(stagers[t], stands ? 1 : 0, [&] { auto p = made<StageSource>(); p->prepare(sr); return p; });
            f(stagePads[t], stands && drums && apart ? tr.pads() : 0, [&] { auto p = made<StagePads>(); p->at.resize(size_t(tr.pads())); for (auto& q : p->at) q.prepare(sr); p->feed.assign(size_t(2 * maxBlock), 0.f); return p; });
            f(stageVoices[t], stands ? tr.nVoicePlaces : 0, [&] {
                auto p = made<StageVoices>();
                p->prepare(sr, maxBlock, tr.nVoicePlaces);
                return p;
            });
        }
        f(places[t], here && tr.place.render != PLACE_OFF ? 1 : 0, [&] { auto p = made<Spatial>(); p->prepare(sr); return p; });
        // what its sounds have beside their voices: MANGLE operators' layers, a grand's other strings, a sounding board, a pipe organ's room
        int layers = 0;
        bool grand = false, board = false, pipe = false;
        const auto sounds = [&](const Patch& P) {
            for (const Op& o : P.ops) { grand = grand || o.type == OP_PIANO; pipe = pipe || pipes(o); }
            board = board || P.board > 0 || P.sympathy > 0;
        };
        if (here && tr.mode != MODE_DRUMS) {
            sounds(tr.patch);
            for (const auto& s : tr.sounds) sounds(s.patch);
            for (const Patch& p : tr.plucks.made) sounds(p);
            const Track& in = tr.into >= 0 && tr.into < S.nTracks ? S.tracks[size_t(tr.into)] : tr; // (PLAYS INTO: the instrument's)
            for (int s = 0; s <= int(in.sounds.size()); ++s) {
                layers = std::max(layers, std::min(int(in.layersOf(s).size()), maxLayers));
                for (const OpLayer& l : in.layersOf(s)) sounds(l.patch);
            }
        }
        TrackRt& rt = trk[size_t(t)];
        f(rt.more, here ? tr.moreDests : 0, [&] { return made<TrackRt::Moves>(size_t(tr.moreDests)); });
        f(rt.layers, layers, [&] { return made<Layers>(layers); });
        f(rt.piano, grand ? 1 : 0, [&] { auto p = made<PianoField>(); p->prepare(sr); return p; });
        f(rt.board, board ? 1 : 0, [&] { auto b = made<Soundboard>(); b->prepare(sr); return b; });
        f(rt.organRoom, pipe && maxBlock > 0 ? 1 : 0, [&] { auto r = made<OrganConsole::Room>(); r->prepare(sr, maxBlock); return r; });
        f(rackOuts[t], here && maxBlock > 0 && S.auxOn(tr) != 0 ? 1 : 0, [&] { auto a = made<RackOuts>(); readyOuts(*a, t); return a; });
    }
    eachInsert(S, [&](InsertRow& r, int whose) { if (whose < 0) for (InsertSlot& s : r) insert(s.at->proc, slotKind(s)); });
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
    for (int k = 0; k < numBuses; ++k) f(stagers[numTracks + k], S.stage.here && k < S.nBuses && S.outOfBus(k) == S.stage.bus && k + 1 != S.stage.bus ? 1 : 0, [&] { auto p = made<StageSource>(); p->prepare(sr); return p; });
    f(stageRoom, S.stage.here && maxBlock > 0 ? 1 : 0, [&] { return made<StageRoom>(sr, maxBlock); });
    for (int k = 0; k < numBuses; ++k) f(busRuns[k], k < S.nBuses && maxBlock > 0 ? 1 : 0, [&] { return made<BusRun>(sr, maxBlock); });
    // ---- PDC (section 69): only a song with latency has lines, and each as long as its latest path
    const int most = pdcSong(S) && !S.noDelays ? pdcMost(S) : 0, delayRoom = most > 0 ? PdcLine::room(most) : 0;
    const auto line = [&](Part<PdcLine>& p, bool want, int channels) { f(p, want ? delayRoom : 0, [&] { return made<PdcLine>(channels, delayRoom); }); };
    for (int t = 0; t < numTracks; ++t) {
        const bool here = t < S.nTracks;
        Track& tr = S.tracks[size_t(t)];
        line(pdcTrack[t], here, 2);
        line(pdcVoiceSend[t], here && tr.nVoicePlaces > 0 && S.stage.here, 2);
        for (auto& q : pdcAux[t]) line(q, here && S.auxOn(tr) != 0, 2);
        const int to = here ? S.opOuts(tr) : 0;
        f(opOuts[t], to != 0 && maxBlock > 0 ? 1 : 0, [&] { return made<OpOuts>(maxBlock); });
        for (int g = 0; g < numBuses; ++g) line(pdcOp[t][g], (to >> g) & 1, 2);
        bool late = false;
        if (here && delayRoom > 0) eachKit(tr, [&](std::vector<Patch>& kit) { for (const Patch& p : kit) for (const InsertSlot& s : p.strip.inserts) late = late || insertCanLate(s, S, sr); });
        for (int p = 0; p < maxPads; ++p) line(pdcPad[t][p], late && p < tr.pads(), 2);
        line(pdcPad[t][maxPads], late, 2); // (the kit's own voices')
    }
    {
        const std::vector<LatePair> pairs = delayRoom > 0 ? latePairs(S, sr) : std::vector<LatePair>();
        uint32_t which = 0;
        for (const LatePair& p : pairs) which = hash32(which, uint32_t(p.from * 64 + p.to), p.sent ? 0xB05u : 0xB06u);
        int size = 0;
        while ((1 << size) < delayRoom) ++size;
        f(busLates, pairs.empty() ? 0 : latesKind(int(pairs.size()), size, which), [&] { auto l = made<BusLates>(); for (const LatePair& p : pairs) l->all.push_back(std::make_unique<BusLate>(p.from, p.to, p.sent, delayRoom, maxBlock)); return l; });
    }
    eachInsert(S, [&](InsertRow& r, int whose) { if (whose > ON_LOOP) for (InsertSlot& s : r) line(s.at->key, keyed(s), 1); });
    f(meterLag, delayRoom, [&] { return made<MeterLag<lagK>>(MeterLag<lagK>::rows(delayRoom, METER_BLOCK)); });
    line(pdcLoop, true, 2); // (last: the audio thread runs the plan once it is there)
}

// The message thread, before the song is handed over. What the song has no use for goes first, at once where nothing
// plays meanwhile (Part.h), and only then is what it needs made: opening one song after another, only one's parts are held.
void Engine::dropParts(Song& S, bool atOnce) {
    eachPart(S, [&](auto& p, int kind, auto&&) {
        if (!p.kind() || p.kind() == kind) return;
        // Layer key ownership transfers at adoption, even in a stopped worklet.
        p.drop(atOnce && !std::is_same_v<decltype(p), Part<Layers>&>);
    });
    if (atOnce) lendLines(); // (what was freed just now is let go of)
}

// What there is no memory for (Heap.h), taken out of the song that is handed over: its document keeps it, and it is asked
// for again with the next change. First what every track needs, then the buses' effects, then the tracks' in their order
namespace {
Need partNeed(const Part<PdcLine>&, int kind) { return { size_t(kind) * 2 * sizeof(float) + 256, size_t(kind) * sizeof(float) }; }
Need partNeed(const Part<BusRun>&, int) { return { 5 * heap::KB, 3 * heap::KB }; }
Need partNeed(const Part<OpOuts>&, int) { return { 24 * heap::KB, 17 * heap::KB }; }
Need partNeed(const Part<BusLates>&, int kind) {
    const size_t many = size_t(kind & 0x7FFF), one = (size_t(1) << ((kind >> 15) & 31)) * sizeof(float);
    return { many * (2 * one + 2 * heap::KB), one }; // (and a block of each)
}
template <int K> Need partNeed(const Part<MeterLag<K>>&, int kind) { const size_t n = MeterLag<K>::bytes(MeterLag<K>::rows(kind, METER_BLOCK)); return { n, n }; }
Need partNeed(const Part<RemixRing>&, int kind) { return { size_t(kind) * 5 * sizeof(float) / 2, size_t(kind) * sizeof(float) }; } // (and its echo)
Need partNeed(const Part<Layers>&, int kind) { return { size_t(kind) * 56 * heap::KB, size_t(kind) * 53 * heap::KB }; }
Need movesNeed(int kind) { return { size_t(kind) * 4 * sizeof(float) + 256, size_t(kind) * sizeof(float) }; }
template <class T> Need partNeed(const Part<T>&, int) { return { 104 * heap::KB, 90 * heap::KB }; } // (the largest of the others: a rack's outputs)
template <class T> constexpr bool late = std::is_same_v<T, Part<PdcLine>>;
template <int K> constexpr bool late<Part<MeterLag<K>>> = true;
template <> constexpr bool late<Part<BusLates>> = true;
template <class T> constexpr bool own = !late<T> && !std::is_same_v<T, Part<InsertProc>> && !std::is_same_v<T, Part<RemixRing>>;
} // namespace

void Engine::leaveOut(Song& S) {
    // Admit grid storage first. Its actual bytes then count against
    // every subsequent fits() call, including the insert reservations.
    auto prepare=[&](Row& row,InsertRow& r) {
        if (!r.parallel()) return;
        GridMemory::Plan plan(r,[&](const InsertSlot& s) {
            if (auto external=outsideOf(s)) return external->effectiveLatencySamples();
            if (s.type==INS_USER && !s.net && s.prog>=0) return insertMostLate(s,S,sr);
            return insertLatency(s,S,sr);
        });
        auto& m=row.memory;
        if (!m || m->shape!=r.shape || m->block<maxBlock || !plan.same(m->plan)) {
            Need need=plan.need(maxBlock);
            if (!need.fits() && !heap::more(need.most(),need.piece)) {
                leave({"effect","grid",""},need);
                for (auto& slot:r) {
                    // An unavailable routing buffer must not retire a take.
                    if (slot.type==INS_LOOPLAB && slot.at && slot.at->proc.kind()==INS_LOOPLAB)
                        slot.on=0;
                    else slot.type=INS_OFF;
                }
                r.order.clear();
                return;
            }
            m=std::make_shared<GridMemory>(r,maxBlock,plan,m.get());
        }
        r.memory=m;
    };
    eachInsert(S,[&](InsertRow& r,int whose) {
        if (whose>ON_LOOP) prepare(whose>=0 ? rows.track[whose] :
            whose==ON_MASTER ? rows.master : rows.group[-1-whose],r);
    });
    for (int t=0;t<S.nTracks;++t) if (S.tracks[t].mode==MODE_DRUMS)
        for (int p=0;p<maxPads;++p)
            eachPadRow(S.tracks[t],p,[&](InsertRow& r){ prepare(rows.pad[t][p],r); });
    Need all = coming_, lines, ring;
    eachPart(S, [&](auto& p, int kind, auto&&) {
        using P = std::decay_t<decltype(p)>;
        if (kind == 0 || p.kind() == kind) return;
        if constexpr (std::is_same_v<P, Part<TrackRt::Moves>>) all += movesNeed(kind);
        else if constexpr (own<P>) all += partNeed(p, kind);
        if constexpr (late<P>) lines += partNeed(p, kind);
        if constexpr (std::is_same_v<P, Part<RemixRing>>) ring += partNeed(p, kind);
    });
    struct Ask { Need need; InsertSlot* slot; bool ring; LeftOut said; const drone::Unit* lab = nullptr; bool growth = false; };
    std::vector<Ask> asks;
    if (ring.bytes > 0) asks.push_back({ ring, nullptr, true, { "transitions", "", "" } });
    if (lines.bytes > 0) asks.push_back({ lines, nullptr, false, { "delays", "", "" } });
    const auto slot = [&](Part<InsertProc>& p, InsertSlot& s, int kind, const std::string& where) {
        if (s.type <= INS_OFF || s.type >= INS_COUNT) return;
        s.loopLimited=false;
        const InsertProc* i = p.newest();
        if (p.kind() == kind && i != nullptr && i->madeFor(s, S)) return;
        if (s.type == INS_LOOPLAB && p.kind() == kind && i && i->loopBytes()) {
            auto need = insertNeed(s,S,sr);
            need.bytes -= i->loopBytes();
            asks.push_back({need,&s,false,{"loopLength","LOOPLAB",where},nullptr,true});
            return;
        }
        // (a table that is there already wants what is new on it, and no more)
        const tabletop::Unit* more = p.kind() == kind && i != nullptr && s.type == INS_USER && s.tabletop ? i->tabletopUnit() : nullptr;
        // (a Drone Lab that is there already wants its new effects' memory)
        const drone::Unit* lab = p.kind() == kind && i != nullptr && s.type == INS_USER && s.drone ? i->droneUnit() : nullptr;
        if (p.kind()==kind && i && (s.type==INS_VERBLAB || s.type==INS_DELAYLAB)
            && s.send.canHold()) {
            auto plain=s;
            plain.send={};
            if (i->madeFor(plain,S)) {
                auto need=insertNeed(s,S,sr);
                need.bytes-=insertNeed(plain,S,sr).bytes;
                need.piece=need.bytes;
                asks.push_back({need,&s,false,{"effect","Hold",where}});
                return;
            }
        }
        asks.push_back({ lab ? drone::Unit::insertsNeed(*s.drone, lab, sr) : more ? more->lacks(*s.tabletop, sr) : insertNeed(s, S, sr), &s, false, { "effect", INSERT_NAMES[s.type], where }, lab });
    };
    eachInsert(S, [&](InsertRow& r, int whose) {
        if (whose >= 0) return;
        const std::string where = whose == ON_MASTER ? "MASTER" : whose <= ON_LOOP ? "LOOP " + std::to_string(ON_LOOP - whose + 1) : S.buses[size_t(-1 - whose)].name;
        for (InsertSlot& s : r) slot(s.at->proc, s, insertKind(s, S, sr), where);
    });
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
        Track& tr = S.tracks[size_t(t)];
        for (InsertSlot& s : tr.inserts) slot(s.at->proc, s, insertKind(s, S, sr), tr.name);
        if (tr.mode != MODE_DRUMS) continue;
        for (int p = 0; p < maxPads; ++p)
            eachPadRow(tr, p, [&](InsertRow& r) { for (int k = 0; k < r.size(); ++k) if (r[size_t(k)].at) slot(r[size_t(k)].at->proc, r[size_t(k)], padKind(tr, p, k, S, sr), tr.name); });
    }
    Need whole = all;
    bool openingLooplab = false;
    for (const Ask& a : asks) {
        whole += a.need;
        openingLooplab |= a.slot && a.slot->type == INS_LOOPLAB;
    }
    // Reserve the four decks on the control thread before admission. A live
    // add must not wait for the later retry after an effect has been omitted.
    if (openingLooplab && !whole.fits()) heap::more(whole.most(), whole.piece);
    if (asks.empty() || whole.fits()) return;
    // (a lab that plays is not taken out to make room for one more effect in it: the memory is made larger now)
    if (std::any_of(asks.begin(), asks.end(), [](const Ask& a) { return a.lab != nullptr; }) && heap::more(whole.most(), whole.piece)) return;
    for (const Ask& a : asks) {
        Need with = all;
        with += a.need;
        if (with.fits()) { all = with; continue; }
        if (a.growth) a.slot->loopLimited=true;
        else if (a.lab && a.lab->had) a.slot->drone = a.lab->had; // (it plays on as it was, without what was put in)
        else if (a.slot != nullptr) { a.slot->type = INS_OFF; a.slot->net.reset(); a.slot->netLate = 0; }
        else (a.ring ? S.noRing : S.noDelays) = true;
        leave(a.said, a.need);
    }
    if (!all.fits()) leftSum_ += all.bytes;
    dropParts(S, false); // (one that stood where the song now has none)
}

// The message thread, before the song is handed over: what it needs is made
void Engine::makeParts(Song& S) {
    eachPart(S, [&](auto& p, int kind, auto&& make) { if (p.kind() != kind) p.put(kind, make()); });
    // what each insert's effect runs on: made with it, or later in place when the slot asks for more (a program edited)
    const auto fillInsert = [&](Part<InsertProc>& p, InsertSlot& s) {
        InsertProc* i = p.newest();
        if (i == nullptr) return;
        i->provisionRing(s.type); // (a CHOPPER's, TAPE's or VINYL's)
        i->provisionPack(s.type);
        if (!s.loopLimited) i->provisionMicro(s, S);
        i->provisionSteps(s);
        i->provisionTest(s.type);
    };
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
        Track& tr = S.tracks[size_t(t)];
        if (tr.mode != MODE_DRUMS) continue;
        for (int p = 0; p < maxPads; ++p) eachPadRow(tr, p, [&](InsertRow& r) { for (InsertSlot& s : r) if (s.at) fillInsert(s.at->proc, s); });
    }
    eachInsert(S, [&](InsertRow& r, int whose) {
        for (InsertSlot& s : r) fillInsert(s.at->proc, s);
        if (whose <= ON_LOOP && r.size() > 0 && maxBlock > 0) lossChain[ON_LOOP - whose].make(maxBlock); // (the Loss Studio's: the copy's journal)
    });
}

template <class T> bool Engine::take(Part<T>& p, bool hold) { return take(p, hold, [](T&, const T&) {}); }
template <class T, class F> bool Engine::take(Part<T>& p, bool hold, F onTake) {
    if (!p.due()) return true;
    if (hold || spent.room() == 0) return false;
    if (T* old = p.take(onTake)) spent.push({ old, [](void* q) { delete static_cast<T*>(q); } });
    return true;
}

// What runs on a part's memory is told where it is now, or that it has none: whenever parts are taken up or freed
void Engine::lendLines() {
    for (int t = 0; t < numTracks; ++t) {
        auto& pa = trk[size_t(t)].para;
        float* const combs = paraLines[t] ? paraLines[t]->data() : nullptr;
        if (pa.flt.xf.line != combs) { pa.flt.xf.lend(combs); pa.flt2.xf.lend(combs ? combs + 2 * isd::XFilter::LINE : nullptr); }
        trk[size_t(t)].organ.room = trk[size_t(t)].organRoom.get();
    }
    table.lend(tableSplice ? tableSplice->data() : nullptr, tableAir ? tableAir->data() : nullptr);
    if (!remixRing) remixer.lend(nullptr);
}

// The audio thread, each block until all is done: with the newest song playing, its parts in and the last one's out.
void Engine::takeParts() {
    if (cur == nullptr || partsDone == cur->serial || cur->serial != newest.load(std::memory_order_acquire)) return;
    Song& S = cur->song;
    bool all = true;
    // (an effect taken off while it plays fades out first, so nothing clicks)
    const auto stand = [&](auto& p, auto each) { const bool made = p.coming() != nullptr; all &= take(p); if (made && !p.due() && p && sampleClock > 0) each(*p.get()); };
    const auto joins = [](StageSource& q) { q.join(); };
    const auto insert = [&](Part<InsertProc>& p, bool run) {
        const bool arriving = p.coming() != nullptr;
        all &= take(p, run && playing && p.leaving() && p && p->fading());
        // Only a live addition has audible dry sound to keep through
        // lookahead. A print still needs silence before its first sample.
        if (arriving && !p.due() && p && playing && sampleClock>0) p->joinDry();
    };
    const auto takeRow = [&](InsertRow& r, bool run, bool pad=false) {
        for (const auto& old:r.leaving) insert(old.second->proc,run);
        for (InsertSlot& s:r) if(s.at) insert(s.at->proc,run && (!pad || s.type==INS_OFF));
    };
    for (int t = 0; t < numTracks; ++t) {
        if (t < S.nTracks && S.tracks[size_t(t)].mode == MODE_DRUMS)
            for (int p = 0; p < maxPads; ++p) eachPadRow(S.tracks[size_t(t)], p, [&](InsertRow& r) { takeRow(r,true,true); });
        all &= take(padMore[t]);
        TrackRt& rt = trk[size_t(t)];
        all &= take(rt.more, false, [](auto& to, const auto& from) { to.follow(from); });
        all &= take(rackOuts[t]);
        all &= take(paraLines[t]);
        all &= take(places[t]);
        stand(stagers[t], joins);
        stand(stagePads[t], [](StagePads& q) { for (auto& at : q.at) at.join(); });
        // Keep the old positions through the fade, including on removal.
        auto& split = stageVoices[t];
        const bool fading = split && split->active && (split->blend > 0 || split->pending > 0) && t < S.nTracks &&
            S.stage.here && S.outOf(S.tracks[size_t(t)]) == S.stage.bus;
        all &= take(split, fading && split.due());
        // A resize keeps the live output lists of the surviving layers.
        all &= take(rt.layers, false, [&](Layers& to, const Layers& from) {
            for (size_t j = 0; j < std::min(to.at.size(), from.at.size()); ++j)
                std::swap(to.at[j].live, rt.layers->at[j].live);
        });
        all &= take(trk[size_t(t)].piano);
        all &= take(trk[size_t(t)].board);
        all &= take(trk[size_t(t)].organRoom);
    }
    eachInsert(S, [&](InsertRow& r, int whose) { takeRow(r,whose > ON_LOOP); });
    for (auto& r : busRuns) all &= take(r);
    for (int k = 0; k < numBuses; ++k) stand(stagers[numTracks + k], joins);
    all &= take(stageRoom);
    for (auto& o : opOuts) all &= take(o);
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
    Song& S = cur->song;
    if (playing && pdcLoop.leaving()) {
        bool late = false;
        for (int t = 0; t < S.nTracks; ++t) if (pdcTrack[t]) late |= pdcTrack[t]->gliding();
        if (busLates) for (const auto& l : busLates->all) late |= l->to <= S.nBuses && l->line.gliding(); // (one to a bus that is gone runs no more)
        if (late) return false;
    }
    bool all = true;
    const auto goOn = [](auto& to, const auto& from) { to.follow(from); };
    const auto line = [&](Part<PdcLine>& p) { all &= take(p, false, goOn); };
    for (auto& p : pdcTrack) line(p);
    for (int t = 0; t < numTracks; ++t) {
        if (stageVoices[t].leaving() && stageVoices[t] && stageVoices[t]->active && pdcVoiceSend[t].leaving()) all = false;
        else line(pdcVoiceSend[t]);
    }
    all &= take(busLates, false, goOn);
    eachInsert(S, [&](InsertRow& r, int) { for (InsertSlot& s : r) line(s.at->key); });
    for (auto& r : pdcPad) for (auto& p : r) line(p);
    for (auto& r : pdcAux) for (auto& p : r) line(p);
    for (auto& r : pdcOp) for (auto& p : r) line(p);
    all &= take(meterLag);
    line(pdcLoop);
    return all;
}

// (audio not running) every part there at the engine's rate and block
void Engine::readyParts() {
    const auto ins = [&](Part<InsertProc>& p) { p.each([&](InsertProc& i) { i.prepare(sr, true, true, true); }); };
    const auto clear = [](Part<PdcLine>& p) { p.each([](PdcLine& l) { l.reset(); }); };
    const auto stand = [&](Row& r) { for (auto& p : r) { ins(p->proc); clear(p->key); } };
    for (auto& r : rows.track) stand(r);
    for (auto& r : rows.group) stand(r);
    for (auto& r : rows.loop) stand(r);
    stand(rows.master);
    for (auto& t : rows.pad) for (auto& r : t) stand(r);
    for (int t = 0; t < numTracks; ++t) {
        padMore[t].each([&](PadMore& m) { readyPads(m, t); });
        rackOuts[t].each([&](RackOuts& a) { readyOuts(a, t); });
        places[t].each([&](Spatial& p) { p.prepare(sr); });
        stagePads[t].each([&](StagePads& p) { for (auto& q : p.at) q.prepare(sr); p.feed.assign(size_t(2 * maxBlock), 0.f); });
        stageVoices[t].each([&](StageVoices& p) { p.prepare(sr, maxBlock, int(p.at.size())); });
        trk[size_t(t)].piano.each([&](PianoField& p) { p.prepare(sr); });
        trk[size_t(t)].board.each([&](Soundboard& b) { b.prepare(sr); });
        trk[size_t(t)].organRoom.each([&](OrganConsole::Room& r) { r.prepare(sr, maxBlock); });
        for (auto& p : pdcAux[t]) clear(p);
        for (auto& p : pdcOp[t]) clear(p);
        for (auto& p : pdcPad[t]) clear(p);
        clear(pdcTrack[t]);
        clear(pdcVoiceSend[t]);
    }
    tableSplice.each([](auto& l) { std::fill(l.begin(), l.end(), 0.f); });
    tableAir.each([](auto& l) { std::fill(l.begin(), l.end(), 0.f); });
    for (auto& r : busRuns) r.each([&](BusRun& x) { x.prepare(sr, maxBlock); });
    for (auto& q : stagers) q.each([&](StageSource& x) { x.prepare(sr); });
    stageRoom.each([&](StageRoom& x) { x.prepare(sr, maxBlock); });
    for (auto& o : opOuts) o.each([&](OpOuts& x) { x.prepare(maxBlock); });
    busLates.each([&](BusLates& l) { for (auto& q : l.all) { q->line.reset(); q->buf.assign(size_t(2 * maxBlock), 0.f); } });
    clear(pdcLoop);
    meterLag.each([](MeterLag<lagK>& m) { m.clear(); });
    if (Snapshot* s = pending.load() ? pending.load() : waiting ? waiting : cur) { dropParts(s->song, false); makeParts(s->song); partsDone = 0; } // (another rate: longer lines)
}

// (a plug-in outside the engine runs in a slot that has no effect of the engine's own)
bool Engine::trackInsertRuns(const InsertSlot& s) const {
    if (InsertProc* p = procOf(s)) return p->inPath(s, playing);
    return s.on && outsideOf(s) != nullptr;
}

// the latest any path of the song can be: its latest track, through every bus at worst
int Engine::pdcMost(const Song& S) const {
    int most = 0;
    for (int t = 0; t < std::min(numTracks, S.nTracks); ++t) {
        const Track& tr = S.tracks[size_t(t)];
        if (tr.hosted && tr.hosted->live) return PDC_CAP - 1;
        int pads = 0, own = tr.netLate;
        const auto kit = [&](const std::vector<Patch>& k) { for (const Patch& p : k) { int late = 0; for (const InsertSlot& s : p.strip.inserts) if (s.type != INS_OFF) late += insertMostLate(s, S, sr); pads = std::max(pads, late); } };
        kit(tr.kit);
        for (const auto& pr : tr.sounds) kit(pr.kit);
        for (const InsertSlot& s : tr.inserts) {
            if (s.type != INS_OFF) own += insertMostLate(s, S, sr);
            if (outsideOf(s)) return PDC_CAP - 1; // (a plug-in outside says how late it is as it runs)
        }
        most = std::max({most, own + pads, tr.printDelay});
    }
    for (int g = 0; g < std::min(numBuses, S.nBuses); ++g)
        for (const InsertSlot& s : S.buses[size_t(g)].inserts) if (s.type != INS_OFF) most += insertMostLate(s, S, sr);
    for (const InsertSlot& s : S.mix.inserts) if (s.type != INS_OFF) most += insertMostLate(s, S, sr);
    return std::clamp(most, 1, PDC_CAP - 1);
}

} // namespace s88
