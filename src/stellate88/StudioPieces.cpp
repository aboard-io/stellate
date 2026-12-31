// Pieces of the big files, as a song needs them (Pieces.h)
#include "Built.h"
#include "Instrument.h"
#include "PlayerNet.h"
#include "SingerNet.h"
#include "Speech.h"
#include "Studio.h"
#include "RomNeeds.h"
#include <algorithm>
#include <cmath>
#include <set>

namespace s88 {

namespace {
// each sound of a song: its tracks', their kits', programs' and layers'
template <class F> void eachPatch(Song& s, F&& fn) {
    for (int t = 0; t < s.nTracks; ++t) {
        Track& tr = s.tracks[size_t(t)];
        fn(tr.patch);
        for (Patch& p : tr.kit) fn(p);
        for (auto& l : tr.layers) fn(l.patch);
        for (auto& sd : tr.sounds) {
            fn(sd.patch);
            for (Patch& p : sd.kit) fn(p);
            for (auto& l : sd.layers) fn(l.patch);
        }
    }
}
template<class SampleUse, class CubeUse>
void builtSources(const inst::Instrument& inst, SampleUse use, CubeUse wave) {
    for (const auto& part : inst.parts) if (part.kind == "ddsp") {
        int cube = 0; bool cubes = false; // (the first cube, when it says none; a number past them all is the last)
        for (const auto& kv : part.set) {
            const int i = int(std::lround(kv.second));
            if (kv.first == "pcmA" || kv.first == "pcmB") use(i);
            else if (kv.first == "cubeIdx") { cube = i; cubes = true; }
            else if (kv.first == "coreA" || kv.first == "coreB") cubes = cubes || i == 11;
        }
        if (cubes) wave(cube);
    }
}
// One dispatch for numbered sources, whether inspecting a bank on
// demand or stamping the pieces held by a playback snapshot.
template<class Region, class SampleUse, class CubeUse, class Voice>
void patchSources(Patch& patch, Region region, SampleUse use, CubeUse wave, Voice voice) {
    if (patch.sampler) {
        for (int i : regions::recordings(*patch.sampler)) region(i);
        return; // the display operator would request its entire group
    }
    for (auto& op : patch.ops) {
        if (op.type == OP_SAMPLE || borrowsSample(op)) use(op.sample);
        if (op.type == OP_BUILT) {
            const auto made = built::check(built::descOf(op.inst, op.wave));
            voice(op, made.inst.get());
            if (made.inst) builtSources(*made.inst, use, wave);
        } else voice(op, nullptr);
    }
}
Need netRoom(size_t file) { return { file * 5 / 2, file }; } // (the file, and what is read from it)
} // namespace

RomNeeds romNeeds(const Json& document) {
    std::unique_ptr<Song> scratch(new Song(songFromJson(document)));
    RomNeeds need;
    for (const auto& track : scratch->tracks) if (trackSinger(track)) need.singers = true;
    tableNeeds(*scratch, need);
    sampleNeeds(*scratch, need);
    auto pcm = [&](int) { need.samples = true; };
    eachPatch(*scratch, [&](Patch& patch) {
        patchSources(patch, pcm, pcm, [&](int) { need.tables = true; }, [](Op&, const inst::Instrument*) {});
    });
    return need;
}

// What a piece takes, once it is in: a set of waves is much more than its frames
Need Studio::pieceNeed(const Piece& p) const {
    if (p.file == "tables") for (const WaveSet& w : bnk.tables->sets) if (w.place == long(p.at) && w.storedBytes() == p.bytes) return { p.bytes + w.madeBytes(), w.madeBytes() };
    return { p.bytes, p.bytes };
}

// No memory for it: said, and asked for again when there may be
void Studio::refusePiece(const Piece& p, const Need& need) {
    std::string name = p.file;
    if (p.file == "tables") { for (const WaveSet& w : bnk.tables->sets) if (w.place == long(p.at)) { name = w.name; break; } }
    else if (p.file.compare(0, 6, "cards/") == 0) name = p.file == pieces.nets[Pieces::VOX].file ? "VOX ML" :
        p.file == pieces.nets[Pieces::MORPH].file ? "NEURAL 9 MORPH" : "THE SINGER";
    else for (const Sample& m : bnk.samples) if (m.at == long(p.at) && p.file == m.file()) { name = m.name; break; }
    pieces.refused.push_back({ p.file, p.at, p.bytes, need.bytes, name, lastTurn });
}

// The names in a song looked up, for the engine: its tables, samples and impulses. Then what of them is not here
void Studio::lookUp(Snapshot& s) {
    const uint32_t now = songTurn(true);
    Need coming;
    resolveTables(s.song, s.bank.tables.get());
    applySampleLoops(s.song, s.bank);
    resolveSamples(s.song, s.bank); // (and marks the impulses' samples as used)
    auto& own = bnk.samples;
    const auto use = [&](int i) { // a sample, with the others that its keys and velocities choose from
        if (i < 0 || size_t(i) >= own.size()) return;
        own[size_t(i)].used = now;
        const int g = own[size_t(i)].groupIndex;
        if (g < 0) return;
        for (const auto& z : bnk.groups[size_t(g)].zones) for (const auto& c : z.cands) for (int k : c) own[size_t(k)].used = now;
    };
    for (size_t i = 0; i < own.size() && i < s.bank.samples.size(); ++i) own[i].used = std::max(own[i].used, s.bank.samples[i].used);
    bool asked[Pieces::MORPH + 1] = {};
    const auto net = [&](int k) {
        Pieces::Net& n = pieces.nets[k];
        n.used = now;
        if (k >= Pieces::VOX) {
            const auto& registry = pnet::registry();
            if (n.refused || (k == Pieces::VOX ? registry.vox4().loaded : bool(registry.get(pnet::ROLE_MORPH)))) return;
            if (readAsset) {
                std::vector<uint8_t> bytes;
                n.in = readAsset(n.file, bytes) && pnet::registry().loadCard(bytes.data(), bytes.size());
                n.refused = !n.in;
            } else if (pieces.on) {
                pieces.want(n.file, 0, 0, now);
                if (!asked[k]) coming += netRoom(k == Pieces::VOX ? 3600 * heap::KB : 20992);
                asked[k] = true;
            }
            return;
        }
        if (!pieces.on || n.refused || pieces.cards[k]) return;
        pieces.want(n.file, 0, 0, now);
        // Reserve the resident singer weights once. Card::load keeps the
        // matrices quantized. pieceRoom checks the temporary file too.
        constexpr size_t singerBytes = 2100 * heap::KB;
        if (!asked[k]) coming += Need{ singerBytes, singerBytes };
        asked[k] = true;
    };
    for (int i = 0; i < s.song.nTracks; ++i) {
        Track& tr = s.song.tracks[size_t(i)];
        const Op* o = trackSinger(tr);
        if (!o) continue;
        const auto take = [&](singer::Who k) {
            net(k);
            auto& held = pieces.cards[k];
            if (readAsset && !held && !pieces.nets[k].refused) {
                held = singer::card(k);
                std::vector<uint8_t> bytes;
                if (!held && readAsset(pieces.nets[k].file, bytes)) held = singer::loadCard(bytes.data(), bytes.size(), k);
                pieces.nets[k].in = bool(held);
                pieces.nets[k].refused = !held;
            }
            return held;
        };
        tr.singerId = upperSinger(*o);
        tr.singerCard = take(tr.singerId);
        if (o->mixed) tr.partner = take(singer::ranges[tr.singerId].partner);
    }
    // Silence only the dependent operator in this playback snapshot. The
    // document still has the original patch for a retry or a new session.
    const auto missing = [&](int k) { return pieces.on && pieces.nets[k].refused; };
    const auto graph = [&](const auto& self, const inst::Instrument& inst, bool vox, Op& op) -> void {
        for (const auto& zone : inst.zones) if (zone.inst) self(self, *zone.inst, vox, op);
        for (const auto& part : inst.parts) if (part.kind == "ddsp") {
            int a = 0, b = 0, pa = 0, pb = 56;
            for (const auto& kv : part.set) {
                const int v = int(std::lround(kv.second));
                if (kv.first == "coreA") a = v;
                if (kv.first == "coreB") b = v;
                if (kv.first == "program") pa = v;
                if (kv.first == "morphTarget") pb = v;
            }
            if (vox && (a == 7 || b == 7)) {
                net(Pieces::VOX);
                if (missing(Pieces::VOX)) op.type = OP_OFF;
            }
            if (port::DdspExciter::learned(a, pa) || port::DdspExciter::learned(b, pb)) {
                net(Pieces::MORPH);
                if (missing(Pieces::MORPH)) op.type = OP_OFF;
            }
        }
    };
    eachPatch(s.song, [&](Patch& p) {
        patchSources(p, [&](int i) {
            if (size_t(i) < own.size()) own[size_t(i)].used = now;
        }, use, [&](int cube) {
            const auto& sets = s.bank.tables->sets;
            if (!sets.empty()) sets[size_t(std::clamp(cube, 0, int(sets.size()) - 1))].ensure();
        }, [&](Op& o, const inst::Instrument* instrument) {
            const bool vox = o.engine == SE_VOX_ML || std::count(std::begin(o.seng), std::end(o.seng), int(SE_VOX_ML)) > 0;
            if (o.type == OP_VOICE && vox) {
                net(Pieces::VOX);
                if (missing(Pieces::VOX)) o.type = OP_OFF;
            }
            if (isSinger(o) && missing(upperSinger(o))) o.type = OP_OFF;
            if (instrument) graph(graph, *instrument, vox, o);
        });
    });
    // A failed card stays quiet until it leaves the song. Reselecting
    // it starts a fresh request, without a retry loop on each publish.
    for (int k = 0; k <= Pieces::MORPH; ++k)
        if (pieces.nets[k].used != now) pieces.nets[k].refused = false;
    for (const Sample& m : own) if (m.used >= now && m.lacks()) pieces.want(m.file(), size_t(m.at), m.storedBytes(), now);
    for (const WaveSet& w : bnk.tables->sets) if (w.used >= now && w.lacks()) pieces.want("tables", size_t(w.place), w.storedBytes(), now);
    // want() has renewed shared requests. Leave explicit command reads
    // and streaming parts (turn zero) alone. Late IDs no longer match.
    pieces.out.erase(std::remove_if(pieces.out.begin(), pieces.out.end(), [&](const Piece& p) {
        return !p.in && p.used && p.used != now;
    }), pieces.out.end());
    pieces.refused.erase(std::remove_if(pieces.refused.begin(), pieces.refused.end(), [&](const auto& r) { return r.turn != now; }), pieces.refused.end()); // (the song reads it no more)
    for (const Piece& p : pieces.out) if (!p.in) coming += pieceNeed(p); // (their room is kept for them, from the song's effects)
    s.coming = coming;
    lastTurn = now;
    s.bank.turn = std::make_shared<const uint32_t>(now);
    songs.push_back(s.bank.turn);
    letGo();
    // (what was let go goes from this song's copy of the bank too)
    for (size_t i = 0; i < own.size() && i < s.bank.samples.size(); ++i) if (!own[i].data) s.bank.samples[i].data = nullptr;
}

// What no song uses any more, let go: all but the latest of it (and that too, when little is left for the songs)
void Studio::letGo() {
    dropKept(ONE_THREAD && !heap::fits(poolsSpare));
    const size_t most = heap::fits(3 * Pieces::IDLE) ? Pieces::IDLE : 0;
    const uint32_t now = songTurn();
    // the oldest song that is still held (one may play on while the next waits for its bar)
    uint32_t oldest = now;
    songs.erase(std::remove_if(songs.begin(), songs.end(), [&](const std::weak_ptr<const uint32_t>& w) {
        const auto t = w.lock();
        if (t) oldest = std::min(oldest, *t);
        return !t;
    }), songs.end());
    size_t sum = 0;
    // (each song has its own hold on its recordings, so these go at once)
    std::vector<const Sample*> idle;
    std::set<const void*> held; // (entries that share their data are one)
    for (const Sample& m : bnk.samples) if (m.at >= 0 && m.data && m.used >= lastTurn) held.insert(m.data.get());
    for (const Sample& m : bnk.samples) if (m.at >= 0 && m.data && m.used < lastTurn && held.insert(m.data.get()).second) idle.push_back(&m);
    std::sort(idle.begin(), idle.end(), [](const Sample* a, const Sample* b) { return a->used > b->used; });
    std::set<const void*> gone;
    for (const Sample* m : idle) if ((sum += m->data->bytes()) > most) gone.insert(m->data.get());
    if (!gone.empty()) for (Sample& m : bnk.samples) if (gone.count(m.data.get())) m.data = nullptr;
    // a set of waves is in one place for them all: when no song that is held has it
    std::vector<const WaveSet*> sets;
    for (const WaveSet& w : bnk.tables->sets) if (w.place >= 0 && w.used < oldest && !w.lacks()) sets.push_back(&w);
    std::sort(sets.begin(), sets.end(), [](const WaveSet* a, const WaveSet* b) { return a->used > b->used; });
    for (const WaveSet* w : sets) if ((sum += (w->mips->size() + w->raw->size()) * sizeof(float)) > most) w->go();
    for (int k = 0; k <= Pieces::VOX; ++k) {
        Pieces::Net& n = pieces.nets[k];
        if (!n.in || n.used >= oldest) continue;
        n.in = false;
        if (k == Pieces::VOX) {
#if defined(__EMSCRIPTEN__) && !defined(__EMSCRIPTEN_PTHREADS__)
            pnet::registry().speech.evict();
#endif
            continue;
        }
        // Release stale resident singer card refs so Shelf LRU eviction can actually free unused 2.1 MB cards.
        // take() reloads lazily via singer::card() or readAsset if a song selects this singer again.
        pieces.cards[k].reset();
    }
}

// A sample's frames are wanted by a command, now. False: they were not here, and are asked for; the command says that it
// lacked them, and is given again once they have come (WasmApi.cpp, s88_lacked)
bool Studio::have(int i) {
    if (i < 0 || size_t(i) >= bnk.samples.size() || !bnk.samples[size_t(i)].lacks()) return true;
    const Sample& m = bnk.samples[size_t(i)];
    m.used = songTurn(); // (not let go before it is read)
    pieces.want(m.file(), size_t(m.at), m.storedBytes());
    return !(lacked = true);
}

// A net's file can be had, after it could not (the page fetched it again)
bool Studio::netAgain(const std::string& card) {
    for (auto& n : pieces.nets) if (n.file == "cards/" + card + ".bin") { n.refused = false; publish(); return true; }
    return false;
}

std::string Studio::need(bool includePending) {
    if (!streams.empty()) stream();
    std::string s;
    for (Piece& p : pieces.out) {
        if (p.told && !includePending) continue;
        p.told = true;
        s += (s.empty() ? "[" : ",") + ("[" + std::to_string(p.id) + ",\"" + p.file + "\"," + std::to_string(p.at) + "," + std::to_string(p.bytes) + "]");
    }
    return s.empty() ? s : s + "]";
}

uint8_t* Studio::pieceRoom(int id, size_t bytes) {
    for (size_t i = 0; i < pieces.out.size(); ++i) {
        Piece& p = pieces.out[i];
        if (p.id != id) continue;
        const bool net = p.file.compare(0, 6, "cards/") == 0;
        // Complete a failed card through piecesDone too, so the snapshot
        // changes even if no other pieces arrive.
        if (bytes == 0 && net) { p.in = true; return nullptr; }
        const bool take = p.file.compare(0, 5, "take/") == 0;
        if (take && (bytes != p.bytes || !partRoom(p))) partCame(p, true), bytes = 0;
        if ((bytes != p.bytes && !net) || bytes == 0) { pieces.out.erase(pieces.out.begin() + long(i)); return nullptr; }
        if (take) { p.in = true; return p.room(); }
        eng->collectGarbage(); // (the song before, and what only it had)
        const bool card = p.file != "samples" && p.file != "tables";
        Need need = net ? netRoom(bytes) : pieceNeed(p);
        for (const Piece& q : pieces.out) if (q.in && q.file == "tables") need += { pieceNeed(q).bytes - q.bytes, pieceNeed(q).piece }; // (those that wait beside it are to be made yet)
        if (!heap::more(need.most(), need.piece)) { refusePiece(p, need); pieces.out.erase(pieces.out.begin() + long(i)); return nullptr; }
        if (card) p.data.resize(bytes); else p.pcm.resize(bytes / 2);
        p.in = true;
        return p.room();
    }
    return nullptr;
}

bool Studio::piecesDone() {
    bool any = false;
    for (Piece& p : pieces.out) {
        if (!p.in) continue;
        if (p.part || p.part16) { any |= partCame(p, false); continue; } // (the song has the take already)
        any = true;
        for (int k = 0; k <= Pieces::MORPH; ++k) if (p.file == pieces.nets[k].file) {
            if (p.data.empty()) pieces.nets[k].in = false;
            else if (k >= Pieces::VOX) pieces.nets[k].in = pnet::registry().loadCard(p.data.data(), p.data.size());
            else {
                pieces.cards[k] = singer::loadCard(p.data.data(), p.data.size(), k);
                pieces.nets[k].in = bool(pieces.cards[k]);
            }
            pieces.nets[k].refused = !pieces.nets[k].in;
        }
        if (p.file == "tables") {
            for (const WaveSet& w : bnk.tables->sets) if (w.place == long(p.at) && w.storedBytes() == p.bytes) {
                w.come(std::move(p.pcm));
                if (w.lacks()) refusePiece(p, { w.storedBytes() + w.madeBytes(), w.madeBytes() });
                break;
            }
            continue;
        }
        std::shared_ptr<const Frames> data; // (entries that share data share it here too)
        for (Sample& m : bnk.samples) {
            if (m.at != long(p.at) || m.storedBytes() != p.bytes || p.file != m.file()) continue;
            if (!data) { if (m.stored == 1) m.put(std::move(p.data)); else m.put(std::move(p.pcm)); data = m.data; }
            else m.data = data;
        }
    }
    pieces.out.erase(std::remove_if(pieces.out.begin(), pieces.out.end(), [](const Piece& p) { return p.in; }), pieces.out.end());
    if (any) publish();
    return any;
}

} // namespace s88
