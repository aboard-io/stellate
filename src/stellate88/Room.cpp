// The room a song's voices need (VoicePool.h, Lender.h): how much of it, made off the audio thread as the song is handed
// over, and how the audio thread shares it out. A voice borrows what its note uses. When all of it is lent, the
// voices that have stopped give theirs back, then the fades, then the quietest voice sounding: a note is never refused for
// want of a string while an older one could stop, and nothing here allocates.
#include "EngineImpl.h"
#include "Glottis.h"
#include "OscLib.h"
#include "Kernels.h"

namespace s88 {
using namespace eng;

static bool borrowsMem(const Op& o) {
    const kernels::Kernel k = kernels::program(o.type);
    return k == kernels::Kernel::String || k == kernels::Kernel::Model || k == kernels::Kernel::Graph;
}

// notes of it ring on when their keys are up, over the notes after them: struck and plucked, and not one player's breath or bow
static bool ringsOn(const Patch& p) {
    return !soloBlown(p) && !bowedOnly(p) && std::any_of(p.ops.begin(), p.ops.end(), [](const Op& o) { return borrowsMem(o) && kind::ownsEnvelope(o.type); });
}

Engine::Room Engine::roomFor(const Song& s) const {
    Room r;
    r.voices = 8;
    int extraFours = 0;
    for (int t = 0; t < std::min(numTracks, s.nTracks); ++t) {
        const Track& tr = s.tracks[size_t(t)];
        if (tr.mode == MODE_AUDIO) continue;
        const bool drums = tr.mode == MODE_DRUMS;
        const bool longTail = !drums && tr.mode == MODE_POLY && std::any_of(tr.patch.ops.begin(), tr.patch.ops.end(), [](const Op& o) { return o.type != OP_OFF && o.env.r >= 4000.f; });
        r.voices += drums ? (tr.pads() + 3) / 4 : tr.mode == MODE_MONO ? 1 : 4;
        if (longTail) extraFours += 3;
        // what the most demanding of its sounds asks for, of the notes it is likely to hold at once
        Room most;
        const auto ask = [&](const Patch& p, int notes, Room& at) {
            int mems = 0, mics = 0, live = 0, sung = 0, hers = 0, vox = 0, tube = 0;
            for (const Op& o : p.ops) {
                if (o.type == OP_OFF) continue;
                mems += borrowsMem(o);
                mics += p.micPair && Capture::supports(o.type);
                live += o.liveProg >= 0;
                // The formant choir uses the pulse bank without a speech voice.
                if (o.type == OP_FORMANT && o.wave == 4) sing::pulseTables();
                if (!isSingingOp(o)) continue;
                if (singerOf(p) == &o) { ++hers; continue; } // (THE SINGER has a line of her own: these are for SAY, and until her card is here)
                ++sung;
                const auto any = [&](int e) { return o.engine == e || std::any_of(o.seng, o.seng + 4, [&](int x) { return x == e; }); };
                vox += o.type == OP_BUILT || any(SE_VOX_ML);
                tube += any(SE_TUBE);
            }
            mems += isd::XFilter::combs(p.filter) + isd::XFilter::combs(p.filter2);
            at.mems += mems * notes;
            at.mics += mics * (notes > 8 ? numVoices : notes); // (small, and a piano under its pedal holds every voice)
            at.racks += live > 0 ? notes : 0;
            at.choirs += sung * notes + hers * std::min(notes, 3); at.voxes += vox * notes; at.throats += tube * notes;
            at.words += sung > 0 ? notes : hers > 0 ? std::min(notes, 3) : 0;
        };
        const auto sound = [&](const Patch& p, const std::vector<Patch>& kit, const std::vector<OpLayer>& layers) {
            Room at;
            if (drums) for (const Patch& pad : kit) ask(pad, 1, at);
            else {
                // (two: the one that fades out as the next starts. A piano's dampers take most of a second, so sixteenths at 160 have 26
                // notes in the air, and a pedal has more)
                const int notes = tr.mode == MODE_MONO ? 2 : p.voices > 0 ? std::min(p.voices + 2, 12) : ringsOn(p) ? numVoices : 12;
                ask(p, notes, at);
                for (const auto& l : layers) ask(l.patch, 8, at);
            }
            for (int Room::* k : { &Room::mems, &Room::mics, &Room::racks, &Room::choirs, &Room::voxes, &Room::throats, &Room::words }) most.*k = std::max(most.*k, at.*k);
        };
        sound(tr.patch, tr.kit, tr.layers);
        for (const auto& g : tr.sounds) sound(g.patch, g.kit, g.layers);
        for (int Room::* k : { &Room::mems, &Room::mics, &Room::racks, &Room::choirs, &Room::voxes, &Room::throats, &Room::words }) r.*k += most.*k;
        if (tr.hasLayers()) r.voices += 2;
        if (tr.nGenV > 0) { r.moveds += drums ? tr.pads() : tr.mode == MODE_MONO ? 1 : numVoices; r.moved = &tr.patch; }
        if (!tr.exprs.empty()) r.curves += 12;
        if (!tr.allSegs.empty() && most.words > 0) r.lyrics = 1; // (SAY says one track's at a time)
    }
    r.voices = std::min(r.voices, VoicePool<Voice>::MOST);
    r.mems = std::min(r.mems, 96); r.mems += std::min(8, (r.mems + 2) / 3); // (and those that spareMems keeps free)
    r.mics = std::min(r.mics, 160);
    r.moveds = std::min(r.moveds, 96); r.curves = std::min(r.curves, 64);
    r.racks = std::min(r.racks, 24);
    r.choirs = std::min(r.choirs, 48); r.words = std::min(r.words, 48);
    r.voxes = std::min(r.voxes, 8); r.throats = std::min(r.throats, 24);
    // Extra release tails must not cause fitRoom to cut the original
    // voice budget or an unrelated instrument's strings and singers.
    const int base = r.voices;
    r.voices = std::min(base + extraFours, VoicePool<Voice>::MOST);
    while (r.voices > base && !roomNeed(r).fits()) --r.voices;
    return r;
}

// the oscillator library's waves the song has (OscLib.h): its operators', and those a driver's WAVE table steps to
void Engine::needWaves(const Song& s) {
    const auto patch = [](const Patch& p) {
        bool osc = false;
        for (const Op& o : p.ops) if (o.type == OP_OSC) { osc = true; oscLib().need(o.wave); }
        if (osc && p.drv.on && p.drv.tab[DT_WAVE].n > 0) for (const DrvRow& w : p.drv.tab[DT_WAVE].rows) oscLib().need(oscWave(w.v));
    };
    const auto sound = [&](const Patch& p, const std::vector<Patch>& kit, const std::vector<OpLayer>& layers) {
        patch(p);
        for (const Patch& q : kit) patch(q);
        for (const OpLayer& l : layers) patch(l.patch);
    };
    for (int t = 0; t < std::min(numTracks, s.nTracks); ++t) {
        const Track& tr = s.tracks[size_t(t)];
        sound(tr.patch, tr.kit, tr.layers);
        for (const auto& g : tr.sounds) sound(g.patch, g.kit, g.layers);
    }
}

Need Engine::roomNeed(const Room& r) const {
    Need n = coming_;
    const auto more = [&](int want, int made, size_t each) { if (want > made) n += Need(size_t(want - made) * (each + 32), each); };
    more(r.voices, voices.made(), 4 * sizeof(Voice));
    more(r.mems, lent->mems.made(), sizeof(OpMem));
    more(r.mics, lent->mics.made(), sizeof(eng::Capture));
    more(r.moveds, lent->moveds.made(), sizeof(Patch) + 2 * heap::KB);
    more(r.curves, lent->curves.made(), sizeof(NoteExpr));
    more(r.racks, lent->racks.made(), sizeof(mc::Machine) + 180 * heap::KB + size_t(mc::ringAtRate(sr) - mc::RING) * sizeof(float));
    more(r.choirs, lent->choirs.made(), sizeof(Choir));
    more(r.voxes, lent->voxes.made(), sizeof(Choir::Vox));
    more(r.voxes > 0, lent->desks.made(), sizeof(Choir::Desk));
    more(r.throats, lent->throats.made(), sizeof(Tube));
    more(r.words, lent->words.made(), sizeof(Voice::Word));
    more(r.lyrics, lent->lyrics.made(), sizeof(Voice::Lyric));
    return n;
}

// With less than that, the notes share what there is (lendMem, seat): fewer sound at once
bool Engine::fitRoom(Room& r) const {
    bool cut = false;
    while (!roomNeed(r).fits()) {
        const Room was = r;
        for (int Room::* k : { &Room::voices, &Room::mems, &Room::mics, &Room::racks, &Room::moveds, &Room::curves, &Room::choirs, &Room::words, &Room::voxes, &Room::throats })
            r.*k = std::max(std::min(r.*k, 2), r.*k * 3 / 4);
        cut = true;
        if (roomNeed(r).bytes != roomNeed(was).bytes) continue;
        r.voices = voices.made(); r.mems = lent->mems.made(); r.mics = lent->mics.made(); r.moveds = lent->moveds.made(); // (nothing more at all: those made already)
        r.curves = lent->curves.made(); r.racks = lent->racks.made(); r.choirs = lent->choirs.made(); r.voxes = std::min(lent->voxes.made(), lent->desks.made() * 99);
        r.throats = lent->throats.made(); r.words = lent->words.made(); r.lyrics = lent->lyrics.made();
        break;
    }
    return cut;
}

void Engine::provide(const Room& r) {
    if (r.choirs > 0) sing::pulseTables(); // (a singer's glottal tables, made here and never on the audio thread)
    voices.room(r.voices);
    lent->mems.room(r.mems);
    lent->mics.room(r.mics);
    lent->moveds.room(r.moveds, [&](Patch& p) {
        // (its names have their room before the audio thread copies one in: any patch's, not this one's alone)
        const auto longest = [](std::string& s) { s.reserve(96); };
        longest(p.name);
        for (Op& o : p.ops) { longest(o.sampleName); longest(o.table); }
        for (Lfo& l : p.lfo) longest(l.table);
        if (r.moved != nullptr) static_cast<PatchVoice&>(p) = *r.moved;
    });
    lent->curves.room(r.curves);
    lent->racks.room(r.racks, [&](mc::Machine& m) { m.reserveLive(sr); });
    lent->racks.resting([&](mc::Machine& m) { m.lineRoom(sr); }); // (one made at a lower rate)
    lent->choirs.room(r.choirs);
    lent->voxes.room(r.voxes);
    lent->desks.room(r.voxes > 0);
    lent->throats.room(r.throats);
    lent->words.room(r.words);
    lent->lyrics.room(r.lyrics);
}

void Engine::reclaim(const Room& r) {
    voices.trim(r.voices);
    lent->mems.trim(r.mems);
    lent->mics.trim(r.mics);
    lent->moveds.trim(r.moveds);
    lent->curves.trim(r.curves);
    lent->racks.trim(r.racks);
    lent->choirs.trim(r.choirs);
    lent->voxes.trim(r.voxes);
    lent->desks.trim(r.voxes > 0);
    lent->throats.trim(r.throats);
    lent->words.trim(r.words);
    lent->lyrics.trim(r.lyrics);
}

// A voice's own copy of its patch holds on to that song's instruments, and it stays as it is until another note borrows it:
// a rack's voices, seven megabytes, for as long as that takes
bool Engine::forget() {
    if (ONE_THREAD) lent->moveds.sweep();
    const int sounding = lent->moveds.resting([](Patch& p) {
        for (Op& o : p.ops) { o.netUse.reset(); o.built.reset(); o.net.reset(); o.alt.reset(); o.rs.reset(); }
    });
    netPools.letGo();
    const auto row = [](Row& r) { for (auto& p : r) p->proc.each([](InsertProc& x) { x.forget(); }); };
    for (Row& r : rows.track) row(r);
    for (Row& r : rows.group) row(r);
    for (Row& r : rows.loop) row(r);
    for (auto& t : rows.pad) for (Row& r : t) row(r);
    row(rows.master);
    if (ONE_THREAD && cur != nullptr && pending.load() == nullptr && waiting == nullptr) { // (the song that plays is the newest)
        for (int k = 0; k < numLoops; ++k) if (rows.loop[k].empty()) lossChain[k].drop(looper.memory(k));
        tablesFor(cur->song.nTracks);
    }
    const auto now = publishedClock.load(std::memory_order_relaxed);
    const bool built = builtPools.others(now), net = netPools.others(now);
    return sounding == 0 && !built && !net;
}

// ---------------------------------------------------------------------- the audio thread's
size_t Engine::placeOf(const Voice& v) {
    const bool layers = v.slot >= numVoices;
    return size_t(((layers ? numTracks : 0) + v.t) * numVoices + (layers ? v.slot - numVoices : v.slot));
}

bool Engine::seat(int place, bool countMiss) {
    const auto fresh = [](Voice& v, int at) {
        const int run = at / numVoices;
        v.t = run % numTracks; v.slot = at % numVoices + (run < numTracks ? 0 : numVoices);
        v.card = isd::VoiceCard::make(v.t, v.slot); // this place's own tolerances
    };
    if (voices.seat(place, fresh)) return true;
    voicesUp(true); // (fours whose voices all rest go to where one is needed)
    if (voices.seat(place, fresh)) return true;
    if (countMiss) ++trk[size_t(place / numVoices % numTracks)].stolen;
    return false;
}

void Engine::letGo(Voice& v) {
    for (int k = 0; k < numOps; ++k) {
        lent->mems.give(v.ops[k].mem);
        lent->mics.give(v.ops[k].mic);
        v.ops[k].hold();
        v.ops[k].live = nullptr;
        lent->choirs.give(v.choirs[k]);
        lent->voxes.give(v.vox[k]);
        lent->throats.give(v.throats[k]);
    }
    for (auto& c : v.combs) lent->mems.give(c);
    v.flt.xf.lend(nullptr); v.flt2.xf.lend(nullptr);
    lent->curves.give(v.xc);
    lent->moveds.give(v.mp);
    v.gen = v.genStarted = false;
    lent->racks.give(v.rack);
    lent->words.give(v.word);
    lent->lyrics.give(v.lyric);
    v.segs = nullptr;
}

void Engine::voicesUp(bool any) { voices.up(any, [this](Voice& v) { letGo(v); }); }

// (as a block begins: the voices of the song before leave as they fall silent, and there are a few pieces for the sounds that change
// under a held note, whose voices render side by side in the plugin and cannot call any in)
void Engine::tidy() {
    if (voices.leaves()) voicesUp(false);
    spareMems();
    lent->mics.ready(4);
}

// A new note's string must be there as it is struck, so a note that gives way for it has to be out of the way before. A few pieces are
// kept free: when there are fewer, the quietest note let go (by its key, if only the pedal has it) fades out over 12 ms, and is gone
// long before its string is wanted. A key a finger holds down gives way only when almost nothing is left. Small stocks (a mono
// line's, a kit's) keep fewer free, or none
void Engine::spareMems() {
    const int few = std::min(8, lent->mems.made() / 4);
    int free = lent->mems.ready(std::max(4, few));
    if (free >= few) return;
    const auto has = [](const Voice& v) {
        int n = int(v.combs[0] != nullptr) + int(v.combs[1] != nullptr);
        for (const auto& o : v.ops) n += o.mem != nullptr;
        return n;
    };
    for (const Voice& v : ghosts) if (v.on) free += has(v);
    for (const Voice& v : voices) if (v.on && v.fadeStep > 0) free += has(v);
    while (free < few) {
        Voice* least = nullptr;
        float best = 1e30f;
        for (Voice& v : voices) {
            if (!v.on || v.fadeStep > 0 || has(v) == 0) continue;
            const float at = v.heard + (v.held && !v.pedalWaiting ? 1e6f : 0);
            if (at < best) { best = at; least = &v; }
        }
        if (least == nullptr || (best >= 1e6f && free >= 2)) return;
        free += has(*least);
        giveWay(*least, 12);
    }
}

// (its last sample goes on from where it stood and dies away in 2 ms, on its track: a step there would be a click)
void Engine::cutShort(Voice& v) {
    if (!v.ghost && v.gesture.slot >= 0) {
        const auto now = sampleClock + uint64_t(std::max(0, blockPos));
        trk[size_t(v.t)].performer.lift(now, sr, v.snd, v.gesture.slot);
    }
    if (v.on && !v.player && v.pad < 0) for (int c = 0; c < 2; ++c) trk[size_t(v.t)].cut[c] += v.last[c];
    v.stop(); v.held = false;
    letGo(v);
}

bool Engine::lendMem(Voice& v, OpState& s) {
    while (!lend(lent->mems, s.mem, v.on)) { // all lent, and no voice that has stopped holds one
        Voice* least = nullptr;
        double best = 1e300;
        const auto look = [&](Voice& w, double from) {
            if (!w.on || &w == &v) return;
            const bool has = w.combs[0] != nullptr || w.combs[1] != nullptr || std::any_of(w.ops, w.ops + numOps, [](const OpState& o) { return o.mem != nullptr; });
            if (const double at = from + double(w.heard); has && at < best) { best = at; least = &w; }
        };
        for (Voice& w : ghosts) look(w, -16);
        for (Voice& w : voices) look(w, w.fadeStep > 0 ? -8 : w.held && !w.pedalWaiting ? 4 : 0);
        if (least == nullptr) return false;
        if (!least->ghost && least->fadeStep <= 0) ++trk[size_t(least->t)].stolen; // (the others have been counted)
        cutShort(*least);
    }
    s.hold();
    return true;
}
} // namespace s88
