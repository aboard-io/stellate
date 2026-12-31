#include "Studio.h"
#include "Tempo.h"
#include "SampleImport.h"
#include "NumText.h"
#include "SingerNet.h"
#include "Words.h"
#include "Mangles.h"
#include <algorithm>
#include <chrono>
#include <optional>
#include <cmath>
#include <cctype>
#include <cstdio>
#include <cstring>
#include "Maths.h"

namespace s88 {

Studio::Studio() : eng(std::make_unique<Engine>()) {}

bool Studio::loadLibrary(const std::string& json, const uint8_t* wav, size_t size) {
    const bool ok = bnk.loadLibrary(json, wav, size);
    ++samplesVer;
    if (wav == nullptr) pieces.on = true, publish(); // (the list alone: what the song has of it is asked for)
    return ok;
}

bool Studio::loadTables(const std::string& json, const uint8_t* wav, size_t size) {
    const bool ok = bnk.loadTables(json, wav, size);
    pieces.on = pieces.on || wav == nullptr;
    publish();
    return ok;
}

void Studio::prepare(double sampleRate, int maxBlock) {
    eng->prepare(sampleRate, maxBlock);
    warpPools.rate = sampleRate;
    publish();
    // (61.5) the engine's loops emptied: the song's back, at the engine's rate now
    for (int& m : loopMedia) m = 0;
    for (auto& p : passes) p = {};
    loopsFromSong(Json());
    tapeReels.clear(); tapeMedia = tapeWorn = 0; tapeKept = -1; // (the engine holds none now)
    tableFromSong(Json());
}

bool Studio::publish(bool atBar, bool fresh, Json* incoming) {
    if (!incoming && (!doc.isObject() || !editFits())) return false;
    auto s = std::make_unique<Snapshot>();
    s->atBar = atBar;
    nextKept();
    if (!incoming) last.reset();
    const size_t before = heap::used();
    s->song = std::move(*std::unique_ptr<Song>(new Song(songFromJson(incoming ? *incoming : doc))));
    auto raw = std::make_unique<Song>(s->song);
    const size_t bytes = heap::used() - before;

    // A fixed take can still exceed its budget. Finish it before changing
    // the document, host controls, card requests or the queued performance.
    if (incoming) {
        auto takes = sung;
        auto pools = warpPools;
        resolveAudio(s->song, med, &pools, &takes, takeRoom());
        if (takes.failed) return false;
        sung = std::move(takes);
        warpPools = std::move(pools);
        *incoming = change(std::move(*incoming));
        lacks.clear();
        pieces.refused.clear();
        tries = 4;
    } else {
        resolveAudio(s->song, med, &warpPools, &sung, takeRoom());
        if (sung.failed) return false;
    }
    last = std::move(raw);
    songBytes = bytes;
    heap::keep(songBytes);
    s->bank = bnk;
    const std::set<int> out = unloaded();
    addCubes(s->song, out);
    lookUp(*s);
    streamsOf(s->song);
    noteCardsUsed(s->song);

    if (fresh) {
        if (eng->status().loopSong == loopSong)
            for (int k = 0; k < numLoops; ++k) {
                playingMedia[k] = loopMedia[k];
                playingPasses[k] = passes[k];
            }
        ++loopSong;
    }
    handOver(std::move(s));
    return true;
}

void Studio::handOver(std::unique_ptr<Snapshot> s) {
    s->performance = loopSong;
    for (int k = 0; k < numLoops; ++k) if (loopMem[size_t(k)] && s->song.loss[k].on) loopBuffers(k); // (a copy put on a loop that is there)
    const bool opening = ONE_THREAD && !s->atBar && (!eng->current() || eng->current()->performance != loopSong);
    s->turned = std::move(turns);
    turns.clear();
    s->hands = std::move(hands);
    hands.clear();
    auto attach = [&](int t, const PluginSlotSpec& spec, int insert = -1) {
        // Key hosted slots by their stable descriptor uid (never by track/insert position),
        // falling back to legacy positional keys for older songs without uid.
        const auto id = !spec.uid.empty()
            ? spec.uid
            : ("t" + std::to_string(t) + (insert < 0 ? ".inst" : ".p" + std::to_string(insert)));
        auto slot = resolvePlugin ? resolvePlugin(id, spec) : nullptr;
        if (!slot) {
            slot = std::make_shared<ExternalHostSlot>();
            slot->spec = spec;
        }
        const auto* m = med.find(spec.frozenMediaId);
        if (m && m->take) slot->frozen = {nullptr, nullptr, m->frames(), double(m->rate()), m->take, eng->sampleRate()};
        return slot;
    };
    for (int t = 0; t < s->song.nTracks; ++t) {
        auto& tr = s->song.tracks[size_t(t)];
        if (tr.extInst) tr.hosted = attach(t, *tr.extInst);
        for (int k = 0; k < tr.inserts.size(); ++k) {
            auto& ins = tr.inserts[size_t(k)];
            if (ins.ext) ins.hosted = attach(t, *ins.ext, k);
        }
    }
    if (bindControls) bindControls(*s, doc);
    eng->setSnapshot(std::move(s));
    eng->collectGarbage();
    // Reserve the missing voices, effects and incoming ROMs before the first note, even on a reused engine.
    if (opening && eng->leftAll() && heap::canGrow() && heap::raise(eng->leftAll())) publish();
}

// ---------------------------------------------------------------- the memory there is (Heap.h)
std::vector<LeftOut> Studio::leftOut() const {
    std::vector<LeftOut> all = lacks;
    for (const auto& r : pieces.refused) all.push_back({ "sound", r.name, "" });
    for (int k = 0; k <= Pieces::VOX; ++k) {
        const auto& n = pieces.nets[k];
        if (lastTurn && n.used == lastTurn && n.refused) all.push_back({ "sound", k == Pieces::VOX ? "VOX ML" : "THE SINGER", "" });
    }
    if (growing()) { all.erase(std::remove_if(all.begin(), all.end(), [](const LeftOut& l) { return l.kind == "edit"; }), all.end()); return all; }
    for (const LeftOut& l : eng->leftOut()) if (std::find(all.begin(), all.end(), l) == all.end()) all.push_back(l);
    return all;
}

bool Studio::lack(const char* kind, const std::string& what, const std::string& where) {
    const LeftOut l { kind, what, where };
    if (std::find(lacks.begin(), lacks.end(), l) == lacks.end()) lacks.push_back(l);
    if (lacks.size() > 16) lacks.erase(lacks.begin());
    return false;
}

// Is there room to read the song again, and hand a copy over? (heap::keep holds it.) If not, what plays goes on as it was
bool Studio::editFits() {
    if (songBytes == 0 || heap::spare(songBytes)) { lacksNo("edit"); return true; }
    eng->collectGarbage();
    letGo();
    if (heap::spare(songBytes) || heap::more(songBytes)) { lacksNo("edit"); return true; }
    return lack("edit");
}

// A song that is opened is read while the one before it plays on: its document (twice as long as it is read), then the song
// made of it and a copy
bool Studio::songFits(const SongNeed& n) {
    const size_t all = n.doc + std::max(n.doc + n.reading(), 2 * n.song), piece = n.piece();
    return makeRoom(all, piece) || lack("song");
}

bool Studio::makeRoom(size_t bytes, size_t piece) {
    if (heap::spare(bytes, piece)) return true;
    eng->collectGarbage();
    letGo();
    return heap::spare(bytes, piece) || heap::more(bytes, piece);
}

size_t Studio::leftAll() const {
    size_t n = eng->leftAll();
    for (const LeftOut& l : lacks) if (l.kind == "edit") n += songBytes;
    for (const auto& r : pieces.refused) n += r.need;
    return n;
}
bool Studio::growing() const { return tries > 0 && heap::canGrow() && leftAll() > 0; }

// (idle) What was left out, asked for again. As soon as the song before is gone with all it had, all of it: if it does not fit
// even then, this song needs more memory than there is, and gets it (Heap.h). At the top, once a second, when some of it could
// be had: an effect was taken off, say. Not for ever: a song may want more than there is however often it asks
void Studio::askAgain() {
    if (tries <= 0) return;
    if (const size_t all = leftAll(); all > 0 && heap::canGrow() && eng->alone()) {
        letGo();
        if (!heap::fits(all)) heap::raise(all);
        --tries;
        pieces.refused.clear();
        publish();
        return;
    }
    if (ticks % 30 != 0) return;
    bool some = eng->leftFits() || (std::any_of(lacks.begin(), lacks.end(), [](const LeftOut& l) { return l.kind == "edit"; }) && heap::spare(songBytes));
    for (const auto& r : pieces.refused) some = some || heap::fits(r.need, r.need);
    if (!some) return;
    --tries;
    pieces.refused.clear();
    publish();
}

// The ROM cards (section 41) a sound of the song reads, from the song as resolved for the engine: worked out here, as
// the song changes, so the budget (asked for every second, in the browser on the audio thread) need not read the whole
// song again (it did, 6 to 9 ms a time: a click a second)
void Studio::noteCardsUsed(const Song& sg) {
    cardsUsed.clear();
    auto patch = [&](const Patch& pa) {
        if (pa.sampler) for (int i : regions::recordings(*pa.sampler))
            if (size_t(i) < bnk.samples.size() && !bnk.samples[size_t(i)].card.empty())
                cardsUsed.insert(bnk.samples[size_t(i)].card);
        for (const Op& o : pa.ops) {
            if (o.type == OP_TABLE && o.tab != nullptr && !o.tab->card.empty()) cardsUsed.insert(o.tab->card);
            if (o.type == OP_VOICE && o.cube != nullptr && !o.cube->card.empty()) cardsUsed.insert(o.cube->card); // (CUBE: section 47)
            if (o.type == OP_SAMPLE && o.sample >= 0 && o.sample < int(bnk.samples.size()) && !bnk.samples[size_t(o.sample)].card.empty())
                cardsUsed.insert(bnk.samples[size_t(o.sample)].card);
        }
    };
    for (int t = 0; t < sg.nTracks; ++t) {
        const Track& tr = sg.tracks[size_t(t)];
        patch(tr.patch);
        for (const Patch& pa : tr.kit) patch(pa);
        for (const auto& pr : tr.sounds) { patch(pr.patch); for (const Patch& pa : pr.kit) patch(pa); for (const auto& l : pr.layers) patch(l.patch); }
        for (const auto& l : tr.layers) patch(l.patch);
    }
}

namespace {
int eqFieldIndex(const std::string& k) {
    if (k == "on") return 0;
    if (k == "low") return 1;
    if (k == "lowF") return 2;
    if (k == "mid") return 3;
    if (k == "midF") return 4;
    if (k == "midQ") return 5;
    if (k == "high") return 6;
    if (k == "highF") return 7;
    if (k == "cut") return 8;
    if (k == "mid2") return 9;
    if (k == "mid2F") return 10;
    if (k == "mid2Q") return 11;
    if (k == "top") return 12;
    return -1;
}

} // namespace

bool parseMixEdit(const Json& path, const Json& val, Command& outCmd) { // (Lanes.cpp asks too)
    if (!val.isNumber()) return false;
    const float x = float(val.num(0));
    const size_t n = path.size();
    const std::string p0 = path[size_t(0)].str("");
    auto make = [&](int f, int b = 0, int c = 0, int d = 0) {
        outCmd = Command {};
        outCmd.type = Command::SetMix;
        outCmd.a = f; outCmd.b = b; outCmd.c = c; outCmd.d = d; outCmd.x = x;
        return true;
    };
    if (n == 1) {
        if (p0 == "master") return make(MIX_MASTER);
        if (p0 == "bpm") return make(MIX_BPM);
        if (p0 == "swing") return make(MIX_SWING);
        return false;
    }
    if (p0 == "stage" && n == 2) {
        static const char* const STAGE[6] = { "size", "walls", "ear", "mix", "level", "aspect" };
        for (int k = 0; k < 6; ++k) if (path[size_t(1)].str("") == STAGE[k]) return make(MIX_STAGE, 0, k);
        return false;
    }
    if (p0 == "mix" && n == 2) {
        const auto key = path[size_t(1)].str("");
        if (key == "consoleDrive") return make(MIX_CONSOLE_DRIVE);
        if (key == "consoleOn") return make(MIX_CONSOLE_ON);
        if (key == "gain") return make(MIX_GAIN);
        if (key == "monoBass") return make(MIX_MONO_BASS);
        if (key == "monoHz") return make(MIX_MONO_HZ);
        if (key == "width") return make(MIX_WIDTH);
        if (key == "comp") return make(MIX_COMP);
        if (key == "glue") return make(MIX_GLUE);
        if (key == "tape") return make(MIX_TAPE);
        static const char* const BUS[8] = { "bus", "busThr", "busRatio", "busAtk", "busRel", "busMake", "busMix", "busHp" };
        for (int k = 0; k < 8; ++k) if (key == BUS[k]) return make(MIX_BUS, 0, k);
        if (key == "limiter") return make(MIX_LIMITER);
        if (key == "ceiling") return make(MIX_CEILING);
        if (key == "bits") return make(MIX_BITS);
        if (key == "dither") return make(MIX_DITHER);
    }
    if (p0 == "mix" && n == 3 && path[size_t(1)].str("") == "eq" && path[size_t(2)].isString()) {
        const int ei = eqFieldIndex(path[size_t(2)].str(""));
        if (ei >= 0) return make(MIX_MASTER_EQ, 0, ei);
    }
    if (p0 == "tracks" && n >= 3 && path[size_t(1)].isNumber()) {
        const int t = path[size_t(1)].integer(-1);
        if (t < 0 || t >= numTracks) return false;
        const std::string p2 = path[size_t(2)].str("");
        if (n == 5 && p2 == "patch" && path[size_t(3)].str("") == "materialMix") {
            const int k=path[size_t(4)].integer(-1);
            return k>=0 && k<material::MixCount && make(MIX_MATERIAL,t,material::Count+k);
        }
        if (n == 5 && p2 == "patch" && path[size_t(3)].str("") == "material") {
            const int k = path[size_t(4)].integer(-1);
            return k >= 0 && k < material::Count && make(MIX_MATERIAL,t,k);
        }
        if (n == 3) {
            if (p2 == "level") return make(MIX_TRK_LEVEL, t);
            if (p2 == "pan") return make(MIX_TRK_PAN, t);
            if (p2 == "width") return make(MIX_TRK_WIDTH, t);
            if (p2 == "depth") return make(MIX_TRK_DEPTH, t);
            if (p2 == "height") return make(MIX_TRK_HEIGHT, t);
            if (p2 == "mute") return make(MIX_TRK_MUTE, t);
            if (p2 == "solo") return make(MIX_TRK_SOLO, t);
            if (p2 == "phase") return make(MIX_TRK_PHASE, t);
            if (p2 == "vecOn") return make(MIX_TRK_VEC_ON, t);
            if (p2 == "vecX") return make(MIX_TRK_VEC_X, t);
            if (p2 == "vecY") return make(MIX_TRK_VEC_Y, t);
            if (p2 == "vecOrbit") return make(MIX_TRK_VEC_ORBIT, t);
        } else if (n == 4 && p2 == "sends" && path[size_t(3)].isNumber()) {
            const int s = path[size_t(3)].integer(-1);
            if (s >= 0 && s < numBuses) return make(MIX_TRK_SEND, t, s);
        } else if (n == 4 && p2 == "eq" && path[size_t(3)].isString()) {
            const int ei = eqFieldIndex(path[size_t(3)].str(""));
            if (ei >= 0) return make(MIX_TRK_EQ, t, ei);
        } else if (n == 5 && p2 == "inserts" && path[size_t(3)].isNumber()) {
            const int k = path[size_t(3)].integer(-1);
            const std::string p4 = path[size_t(4)].str("");
            if (k >= 0) {
                if (p4 == "mix") return make(MIX_TRK_INS_MIX, t, k);
                if (p4 == "on") return make(MIX_TRK_INS_ON, t, k);
            }
        } else if (n == 6 && p2 == "inserts" && path[size_t(3)].isNumber() && path[size_t(4)].str("") == "p" && path[size_t(5)].isNumber()) {
            const int k = path[size_t(3)].integer(-1), pi = path[size_t(5)].integer(-1);
            if (k >= 0 && pi >= 0 && pi < insertCapacity) return make(MIX_TRK_INS_P, t, k, pi);
        }
        return false;
    }
    if (p0 == "buses" && n >= 3 && path[size_t(1)].isNumber()) {
        const int g = path[size_t(1)].integer(-1);
        if (g < 0 || g >= numBuses) return false;
        const std::string p2 = path[size_t(2)].str("");
        if (n == 3) {
            if (p2 == "level") return make(MIX_BUS_LEVEL, g);
            if (p2 == "pan") return make(MIX_BUS_PAN, g);
            if (p2 == "vca") return make(MIX_BUS_VCA, g);
            if (p2 == "depth") return make(MIX_BUS_DEPTH, g);
            if (p2 == "height") return make(MIX_BUS_HEIGHT, g);
            if (p2 == "fbLoop") return make(MIX_BUS_FBLOOP, g);
            if (p2 == "mute") return make(MIX_BUS_MUTE, g);
            if (p2 == "solo") return make(MIX_BUS_SOLO, g);
        } else if (n == 4 && p2 == "sends" && path[size_t(3)].isNumber()) {
            const int s = path[size_t(3)].integer(-1);
            if (s >= 0 && s < numBuses) return make(MIX_BUS_SEND, g, s);
        } else if (n == 4 && p2 == "eq" && path[size_t(3)].isString()) {
            const int ei = eqFieldIndex(path[size_t(3)].str(""));
            if (ei >= 0) return make(MIX_BUS_EQ, g, ei);
        } else if (n == 5 && p2 == "inserts" && path[size_t(3)].isNumber()) {
            const int k = path[size_t(3)].integer(-1);
            const std::string p4 = path[size_t(4)].str("");
            if (k >= 0) {
                if (p4 == "mix") return make(MIX_BUS_INS_MIX, g, k);
                if (p4 == "on") return make(MIX_BUS_INS_ON, g, k);
            }
        } else if (n == 6 && p2 == "inserts" && path[size_t(3)].isNumber() && path[size_t(4)].str("") == "p" && path[size_t(5)].isNumber()) {
            const int k = path[size_t(3)].integer(-1), pi = path[size_t(5)].integer(-1);
            if (k >= 0 && pi >= 0 && pi < insertCapacity) return make(MIX_BUS_INS_P, g, k, pi);
        }
        return false;
    }
    if (p0 == "mix" && n >= 4 && path[size_t(1)].str("") == "inserts" && path[size_t(2)].isNumber()) {
        const int k = path[size_t(2)].integer(-1), pi = n == 5 ? path[size_t(4)].integer(-1) : -1;
        const std::string p3 = path[size_t(3)].str("");
        if (k >= 0 && n == 4 && p3 == "mix") return make(MIX_MST_INS_MIX, 0, k);
        if (k >= 0 && n == 4 && p3 == "on") return make(MIX_MST_INS_ON, 0, k);
        if (k >= 0 && p3 == "p" && pi >= 0 && pi < insertCapacity) return make(MIX_MST_INS_P, 0, k, pi);
        return false;
    }
    return false;
}

// a sound's setting that goes from one end to the other without a step, as the engine knows it (Turning.h): tracks.t.patch.cut,
// tracks.t.patch.ops.k.level, and a pad's, tracks.t.kit.p....; false: any other
static bool turnOf(const Json& path, TurnKey& k) {
    if (path.size() < 4 || path[size_t(0)].str("") != "tracks" ||
        (path[2].str("") != "patch" && path[2].str("") != "kit")) return false;
    size_t at = 3;
    k = {};
    k.b = path[size_t(1)].integer(-1);
    k.c = k.d = -1;
    if (path[size_t(2)].str("") == "kit") k.c = path[at++].integer(-2);
    if (k.b < 0 || k.c < -1) return false;
    if (path[at].str("") == "rack" && path.size() == at + 2) {
        k.field = TURN_RACK;
        k.d = path[at + 1].integer(-1);
        return k.d >= 0 && k.d < 12;
    }
    const bool op = path[at].str("") == "ops";
    if (op) { k.d = path[at + 1].integer(-1); if (k.d < 0) return false; at += 2; }
    if (path.size() != at + 1) return false;
    k.field = soundField(path[at].str(""), op);
    return k.field >= 0;
}

// the song's lanes leave alone what a hand sets, until it stops
void Studio::handsAt(const Json& edits) {
    hands.clear();
    turns.clear();
    if (!last) return;
    for (const Json& e : edits.items()) {
        const Json& path = e[size_t(0)];
        if (e.size() < 2 || !path.isArray()) continue;
        if (e[size_t(1)].isNumber()) {
            const Json bound = modelPath(doc, path);
            const Json& place = bound.isArray() ? bound : path;
            TurnKey k;
            if (turnOf(place, k)) turns.push_back(k);
            if (!last->autos.empty()) {
                const LanePlace p = lanePlace(place);
                if (p.kind != LK_NONE) hands.push_back(p);
            }
        }
        else if (path.size() == 5 && path[size_t(4)].str("") == "strip") laneStrip(*last, path[size_t(1)].integer(-1), path[size_t(3)].integer(-1), e[size_t(1)], hands);
    }
}

static bool editItem(const Json& in, const Json& key) {
    return key.isNumber() && in.isArray() && key.num() >= 0 && key.num() < double(in.size());
}

// Borrow the slot and the edit values for the duration of admission. The
// cost and routing checks need the final knobs together, never the insert's
// other state (which can include a whole Drone Lab or Tape Table).
struct LabEdit {
    const Json* type;
    const Json* params;
    const Json* knobs[insertCapacity]{};

    bool checkAll;
    explicit LabEdit(const Json& slot, bool whole = true)
        : type(&slot["type"]), params(&slot["p"]), checkAll(whole) {}
    void apply(const Json& e, size_t field) {
        const auto& path = e[0];
        if (path.size() == field) {
            *this = LabEdit(e[1]);
        } else if (path.size() == field+1) {
            checkAll = true;
            if (path[field].str() == "type") type = &e[1];
            else {
                params = &e[1];
                std::fill_n(knobs, insertCapacity, nullptr);
            }
        } else if (path.size() == field+2 && path[field].str() == "p" &&
                   e.size() > 1 && editItem(*params, path[field+1]) && path[field+1].num() < insertCapacity)
            knobs[size_t(path[field+1].num())] = &e[1];
    }
};
static bool admittedLab(const LabEdit& slot) {
    const int type=insertTypeIndex(slot.type->str());
    if(!isLab(type)) return true;
    // The price depends on the full settings. The old values and routes
    // were admitted already unless the type or parameter list changed.
    float p[insertCapacity]{};
    const int offset=lab::matrixOf(type);
    bool routing=slot.checkAll;
    for(int k=0;k<insertKnobs(type);k++) {
        const auto& value = slot.knobs[k] ? *slot.knobs[k] : (*slot.params)[size_t(k)];
        p[k]=float(value.num(insertUnset(type,k)));
        if(!slot.checkAll && !slot.knobs[k]) continue;
        if(!(p[k]>=0 && p[k]<=100)) return false;
        if(k>=offset && k<offset+96) routing=true;
    }
    if(lab::cost(type,p)>1536) return false;
    if(!routing) return true;
    for(int row=0;row<32;row++) {
        unsigned seen=0;
        for(int j=row;j>=0 && j<32;) {
            const float* r=p+offset+3*j;
            int source=int(r[0]+.5f);
            if(source>=64 || !(source%8)) break;
            if(seen&(1u<<j)) return false;
            seen|=1u<<j;
            j=r[1]==std::floor(r[1]) ? int(r[1])-64 : -1;
        }
    }
    return true;
}
static bool admittedRow(const Json& row) {
    for(const auto& slot:row.items()) if(!admittedLab(LabEdit(slot))) return false;
    return true;
}
bool admittedInstrument(const Json& patch); // Model.cpp, beside the voice catalogue
static bool admittedPatch(const Bank& bank, const Json& patch) {
    if (!admittedInstrument(patch)) return false;
    for (const auto& op : patch["ops"].items()) {
        const auto& sample = op["sample"];
        if (sample.type() == Json::Type::Number && sample.num() != -1 &&
            (sample.num() < 0 || sample.num() != sample.integer() ||
             sample.integer() >= std::distance(bank.samples.begin(), bank.samples.end()))) return false;
        const double wave = op["wave"].num();
        if (op["type"].str() == "OSC" && wave >= 8 && wave <= 10) return false;
        const auto& db = op["fmDb"];
        if (op.has("fmDb") && (db.type() != Json::Type::Number || (db.num() != 0 && db.num() != 1))) return false;
        if (!op.has("fmWave")) continue;
        const auto& waves = op["fmWave"];
        if (!waves.isArray() || waves.size() != 6) return false;
        for (const auto& w : waves.items())
            if (w.type() != Json::Type::Number || w.num() < 0 || w.num() > 8 || w.num() != std::floor(w.num())) return false;
    }
    return true;
}

static bool admittedSound(const Bank& bank, const Json& sound, bool top = true) {
    if (top && sound.has("mode")) {
        const auto& mode = sound["mode"];
        if (mode.type() != Json::Type::Number ||
            (mode.num() != 0 && mode.num() != 1 && mode.num() != 3 && mode.num() != 4)) return false;
    }
    if (!admittedPatch(bank, sound["patch"]) || !admittedRow(sound["inserts"])) return false;
    for (const auto& unit : sound["units"].members())
        if (!admittedSound(bank, unit.second)) return false;
    for (const auto& pad : sound["kit"].items())
        if (!admittedPatch(bank, pad) || !admittedRow(pad["strip"]["inserts"])) return false;
    for (auto key : {"sounds", "layers"}) for (const auto& nested : sound[key].items())
        if (!admittedSound(bank, nested, false)) return false;
    return true;
}

static bool admittedFader(const std::string& key, const Json& value) {
    if (key != "pan" && key != "level" && key != "width") return true;
    return value.type() == Json::Type::Number && value.num() >= (key == "pan" ? -100 : 0)
        && value.num() <= (key == "width" ? 200 : 100);
}
static bool admittedTrack(const Bank& bank, const Json& tr) {
    for (auto key : {"pan", "level", "width"})
        if (tr.has(key) && !admittedFader(key, tr[key])) return false;
    if (!tr.isObject() || !admittedSound(bank, tr)) return false;
    for (const auto& p : tr["patterns"].items()) {
        if (p.has("notes") && !p["notes"].isArray()) return false;
        if (p.has("subs") && !p["subs"].isArray()) return false;
        for (const auto& sub : p["subs"].items()) for (const auto& var : sub["vars"].items())
            if (var.has("notes") && !var["notes"].isArray()) return false;
    }
    return true;
}

// Page hosts, including the studios registered lazily in ui/os/core/hosts.js.
static bool admittedHost(const Json& host, bool& room) {
    if (!host.isObject()) return true;
    const auto& id = host["id"].str();
    if (id == "tabletop") {
        const auto& things = host["state"]["things"];
        if (room || (things.isArray() && things.size() > 64)) return false;
        room = true;
        return true;
    }
    for (auto known : {"rack", "drums", "drone", "builder", "s85", "acid", "pulse", "drum-and-bass",
                       "dub-cartridge", "perform-desk", "synth-drop-lab", "tonnetz-lattice", "harmony-lab",
                       "chords", "melody", "stand"})
        if (id == known) return true;
    return false;
}

// The document schema measures text in UTF-16 code units, including two
// for each code point encoded with four bytes in the engine's UTF-8.
static bool fitsText(const Json& value, size_t limit) {
    if (!value.isString()) return false;
    size_t units = 0;
    for (unsigned char c : value.str()) {
        if ((c & 0xc0) != 0x80) units += c >= 0xf0 ? 2 : 1;
        if (units > limit) return false;
    }
    return true;
}
static bool admittedSetting(const std::string& key, const Json& v) {
    const bool number = v.type() == Json::Type::Number;
    if (key == "bpm") return !number || (v.num() >= BPM_MIN && v.num() <= BPM_MAX);
    if (key == "swing") return number && v.num() >= 50 && v.num() <= 75;
    if (key == "swingDiv") return number && (v.num() == 8 || v.num() == 16);
    if (key == "master") return v.isNull() || (number && v.num() >= 0 && v.num() <= 100);
    if (key == "swell") return number && v.num() >= -50 && v.num() <= 50;
    if (key == "key") return v.isNull() || (number && v.num() >= 0 && v.num() <= 11 && v.num() == v.integer());
    if (key == "name") return !v.isString() || fitsText(v, 24);
    if (key == "note") return fitsText(v, 2000);
    if (key == "id") return fitsText(v, 64);
    return true;
}
static bool admittedDocument(const Bank& bank, const Json& doc) {
    if (!currentSong(doc)) return false;
    for (const auto& entry : doc.members())
        if (!admittedSetting(entry.first, entry.second)) return false;
    const auto& tracks = doc["tracks"];
    if (!tracks.isArray() || !tracks.size() || tracks.size() > numTracks) return false;
    if (doc["labs"].has("fourth") || !admittedRow(doc["mix"]["inserts"])) return false;
    bool room = false;
    for (const auto& tr : tracks.items())
        if (!admittedTrack(bank, tr) || !admittedHost(tr["host"], room)) return false;
    for (auto name : {"buses", "loss"}) for (const auto& tr : doc[name].items())
        if (!admittedSound(bank, tr)) return false;
    return true;
}

// A slider changes no effects, voice pools or recording dependencies.
// Replace just its immutable map between blocks on single-threaded engines.
// Native hosts still publish a snapshot, sharing all the unaffected pages.
static bool localRows(const Json& edits, const Song* song) {
    if (!ONE_THREAD || !song || !edits.size() || edits.size()>16) return false;
    const int track=edits[0][0][1].integer(-1);
    if (track<0 || track>=song->nTracks || !song->tracks[track].patch.sampler) return false;
    for (const auto& e:edits.items()) {
        const auto& p=e[0];
        if (p[0].str()!="tracks" || p[1].integer(-1)!=track || p[2].str()!="patch" ||
            p[3].str()!="sampler" || p[4].str()!="regions" || !p[5].isNumber()) return false;
    }
    return true;
}
static bool replaceRows(const Json& edits, const Json& doc, Song& last, Engine& engine) {
    const int t=edits[0][0][1].integer(-1);
    auto& prior=last.tracks[t].patch.sampler;
    Song* live=engine.betweenBlocks();
    if (!live || t>=live->nTracks || live->tracks[t].patch.sampler!=prior) return false;
    auto map=regions::edited(doc["tracks"][t]["patch"]["sampler"],prior,edits,t);
    if (!map || regions::recordings(*prior)!=regions::recordings(*map)) return false;
    for (Song* song:{&last,live}) {
        auto& track=song->tracks[t];
        for (auto& sound:track.sounds) if (sound.patch.sampler==prior) sound.patch.sampler=map;
    }
    live->tracks[t].patch.sampler=prior=std::move(map);
    return true;
}

// Walk again for each change: one may have replaced the parent of the next.
static Json* editParent(Json& root, const Json& path, size_t start = 0) {
    Json* at = &root;
    for (size_t i = start; at && i+1 < path.size(); ++i) {
        const auto& key = path[i];
        if (key.isString() && at->isObject()) at = at->find(key.str());
        else if (editItem(*at, key)) at = &at->at(size_t(key.num()));
        else return nullptr;
    }
    return at;
}
static void applyEdit(Json& root, const Json& e, size_t start = 0) {
    const auto& path = e[0];
    Json* in = editParent(root, path, start);
    if (!in) return;
    const auto& key = path[path.size()-1];
    if (key.isString() && in->isObject()) {
        if (e.size() > 1) in->set(key.str(), e[1]);
        else {
            auto& m = in->members();
            m.erase(std::remove_if(m.begin(), m.end(), [&](const auto& kv) { return kv.first == key.str(); }), m.end());
        }
    } else if (editItem(*in, key) && e.size() > 1) in->at(size_t(key.num())) = e[1];
}
static bool soundField(const std::string& field) {
    return field == "patch" || field == "kit" || field == "sounds" || field == "layers" || field == "units";
}
// Check a batch as a whole: an operator can change kind and wave together.
// Stage only affected tracks, never a song for an ordinary slider move.
static bool admittedEdits(const Bank& bank, const Json& doc, const Json& edits) {
    if (!edits.isArray()) return false;
    // Whole mixer rows and legacy lab metadata can affect other edits in the batch.
    bool whole = false, replacesTrack = false, replacesRow = false, changesType = false;
    for (const auto& e : edits.items()) {
        const auto& path = e[0];
        const auto& root = path[0].str();
        const size_t at = root == "mix" ? 1 : 2;
        if (path[at].str() == "inserts") {
            replacesRow |= path.size() == at+1;
            changesType |= path.size() == at+2 || path[at+2].str() == "type";
        }
        if (root == "v") return false;
        if (root == "tracks" && (path.size() < 2 || !editItem(doc["tracks"], path[1]))) return false;
        if (root == "tracks" && path.size() == 2) replacesTrack = true;
        // Only stage an out-of-range slider if a later edit could correct it.
        if (e.size() > 1 && ((path.size() == 1 && !admittedSetting(root, e[1])) ||
            (root == "tracks" && path.size() == 3 && !admittedFader(path[2].str(), e[1])))) {
            if (edits.size() == 1) return false;
            whole = true;
        }
        if ((root == "mix" && path.size() == 1) ||
            (root == "labs" && (path.size() == 1 || path[1].str() == "fourth")) ||
            ((root == "buses" || root == "loss") && (path.size() <= 2 || soundField(path[2].str()))))
            whole = true;
    }
    if (whole) {
        Json staged = doc;
        for (const auto& e : edits.items()) applyEdit(staged, e);
        return admittedDocument(bank, staged);
    }
    // Only structural replacements need staged rows. For ordinary edits
    // keep the first slot on the stack, even for a batch of knobs.
    const Json* first = nullptr;
    std::optional<LabEdit> single;
    std::map<const Json*, LabEdit> others;
    std::map<const Json*, Json> rows;
    std::map<size_t, Json> changed;
    bool hosts = false;
    for (const auto& e : edits.items()) {
        const auto& path = e[0];
        const auto& root = path[0].str();
        const size_t fieldAt = root == "mix" ? 1 : 2;
        if (path[fieldAt].str() == "inserts" &&
            (root == "mix" || root == "buses" || root == "loss" || (root == "tracks" && !replacesTrack))) {
            if (root != "mix" && !editItem(doc[root], path[1])) return false;
            const auto& parent = root == "mix" ? doc[root] : doc[root][size_t(path[1].num())];
            const size_t field = fieldAt+2;
            if (path.size() > field && path[field].str() != "type" && path[field].str() != "p") continue;
            if (!replacesRow) {
                const auto& row = parent["inserts"];
                if (!editItem(row, path[field-1])) return false;
                const auto& slot = row[size_t(path[field-1].num())];
                if (!changesType && !isLab(insertTypeIndex(slot["type"].str()))) continue;
                if (!first) { first = &slot; single.emplace(slot, false); }
                auto& edit = first == &slot ? *single : others.try_emplace(&slot, slot, false).first->second;
                edit.apply(e, field);
                continue;
            }
            auto& row = rows.try_emplace(&parent, parent["inserts"]).first->second;
            if (path.size() == fieldAt + 1) row = e[1];
            else applyEdit(row, e, fieldAt + 1);
            continue;
        }
        if (root != "tracks") continue;
        const auto& field = path[2].str();
        if (path.size() > 2 && !soundField(field) && field != "inserts" && field != "host" && field != "mode" && field != "patterns") continue;
        const auto t = size_t(path[1].num());
        if (field == "patch" && path.size() > 3) {
            const auto& key = path[3].str();
            if (key != "instrument" && key != "ops" && key != "algo" && key != "n9Mat" && key != "n9Input") continue;
            // A dial needs only its patch, even on a track with thousands of notes.
            if (edits.size() == 1) {
                Json patch = doc["tracks"][t]["patch"];
                applyEdit(patch, e, 3);
                return admittedPatch(bank, patch);
            }
        }
        hosts |= path.size() == 2 || field == "host";
        auto& track = changed.try_emplace(t, doc["tracks"][t]).first->second;
        if (path.size() == 2) track = e[1];
        else applyEdit(track, e, 2);
    }
    if (single && !admittedLab(*single)) return false;
    for (const auto& item : others) if (!admittedLab(item.second)) return false;
    for (const auto& row : rows) if (!admittedRow(row.second)) return false;
    for (const auto& row : changed) if (!admittedTrack(bank, row.second)) return false;
    if (hosts) {
        bool room = false;
        for (size_t t = 0; t < doc["tracks"].size(); ++t) {
            const auto it = changed.find(t);
            const auto& tr = it == changed.end() ? doc["tracks"][t] : it->second;
            if (!admittedHost(tr["host"], room)) return false;
        }
    }
    return true;
}
bool Studio::setValues(const Json& edits) {
    if (refusedHost.isObject() || !admittedEdits(bnk, doc, edits)) return false;
    if (!doc.isObject() || !edits.isArray()) return false;
    // every path first: there, a value where a value is (no new keys, no new array items)
    std::vector<Json*> at;
    std::vector<int> tracks, designs, sets, drawn; // (drawn: the tracks with a pattern written whole)
    std::vector<Command> mixCmds;
    std::vector<std::pair<int, int>> tabletops; // (and the Table's, likewise)
    std::vector<std::pair<int, int>> fourths;   // (and the Fourth Hand's)
    std::vector<std::pair<int, int>> drones; // (a Drone Lab's whole state, as text: its track and its insert)
    bool patchOnly = true, tapeOnly = true, mixOnly = true;
    for (const Json& e : edits.items()) {
        const Json& path = e[size_t(0)];
        if (!path.isArray() || path.size() == 0 || e.size() < 2) return false;
        Json* j = &doc;
        for (const Json& k : path.items()) {
            if (k.isString() && j->isObject()) j = j->find(k.str());
            else if (k.isNumber() && j->isArray() && k.num(-1) >= 0 && size_t(k.num(-1)) < j->size()) j = &j->at(size_t(k.num(0)));
            else j = nullptr;
            if (j == nullptr) return false;
        }
        // (a design's or a set's part may be written whole: a cable changes how many numbers there are)
        const std::string p0 = path[size_t(0)].str("");
        const bool part = path.size() >= 2 && path[size_t(1)].isNumber() && (p0 == "micro" || p0 == "tables");
        const bool pattern = path.size() == 4 && p0 == "tracks" && path[size_t(1)].isNumber() && path[size_t(2)].str("") == "patterns" && e[size_t(1)].isObject();
        if (!part && !pattern && (j->isObject() || j->isArray())) return false;
        at.push_back(j);
        if (part) { auto& to = p0 == "micro" ? designs : sets; const int i = path[size_t(1)].integer(-1); if (std::find(to.begin(), to.end(), i) == to.end()) to.push_back(i); }
        const bool inPatch = path.size() >= 4 && path[size_t(0)].str("") == "tracks" && path[size_t(1)].isNumber() &&
                             (path[size_t(2)].str("") == "patch" || path[size_t(2)].str("") == "kit");
        if (p0 != "tapeTable" || path[size_t(1)].str("") == "tape") tapeOnly = false;
        if (mixOnly) {
            Command mc;
            if (parseMixEdit(path, e[size_t(1)], mc)) mixCmds.push_back(mc);
            else mixOnly = false;
        }
        if (part) continue;
        if (pattern) { const int t = path[size_t(1)].integer(-1); if (std::find(drawn.begin(), drawn.end(), t) == drawn.end()) drawn.push_back(t); continue; }
        if (path.size() == 5 && p0 == "tracks" && path[size_t(2)].str("") == "inserts" && path[size_t(4)].str("") == "drone" && e[size_t(1)].isString()) { drones.push_back({ path[size_t(1)].integer(-1), path[size_t(3)].integer(-1) }); continue; }
        if (path.size() == 5 && p0 == "tracks" && path[size_t(2)].str("") == "inserts" && path[size_t(4)].str("") == "tabletop" && e[size_t(1)].isString()) { tabletops.push_back({ path[size_t(1)].integer(-1), path[size_t(3)].integer(-1) }); continue; }
        if (path.size() == 5 && p0 == "tracks" && path[size_t(2)].str("") == "inserts" && path[size_t(4)].str("") == "fourth" && e[size_t(1)].isString()) { fourths.push_back({ path[size_t(1)].integer(-1), path[size_t(3)].integer(-1) }); continue; }
        if (!inPatch) patchOnly = false;
        else if (std::find(tracks.begin(), tracks.end(), path[size_t(1)].integer(-1)) == tracks.end()) tracks.push_back(path[size_t(1)].integer(-1));
    }
    // A mix command would turn the sounding deck immediately. Fold the
    // edit into its snapshot until the new performance has taken over.
    if (mixOnly && last && eng->status().loopSong != loopSong) return editAdmitted(edits);
    // Replan latency and storage before the new choice or Return is audible.
    bool replan = false, labOnly = true;
    if(mixOnly && last) for(const Command& m:mixCmds) {
        // A slower clock can need more recording pages. Replan on the
        // control thread, before the next take can be armed.
        if (m.a==MIX_BPM && m.x<last->bpm)
            for (int t=0;t<last->nTracks;t++)
                for (const auto& slot:last->tracks[t].inserts)
                    if (slot.type==INS_LOOPLAB) return editSong(edits);
        const InsertRow* row=nullptr;
        if(m.a==MIX_TRK_INS_P && m.b>=0 && m.b<last->nTracks) row=&last->tracks[m.b].inserts;
        if(m.a==MIX_BUS_INS_P && m.b>=0 && m.b<last->nBuses) row=&last->buses[m.b].inserts;
        if(m.a==MIX_MST_INS_P) row=&last->mix.inserts;
        if (!row || !row->has(m.c) || !isLab((*row)[m.c].type)) labOnly = false;
        else if (lab::steps((*row)[m.c].type,m.d) || m.d==157 || m.d==3) replan = true;
    }
    if (replan) {
        // Publish the changed knobs together. Re-reading a track here would
        // parse even unchanged USER instruments beside the Lab.
        if (!labOnly || onParamFromSong) return editAdmitted(edits);
        if (!currentSong(doc) || !editFits()) return false;
        tries = 4;
    }
    if (!mixOnly || replan) handsAt(edits); // (a mix move says it to the engine itself)
    if (mixOnly && last != nullptr && !mixCmds.empty()) {
        for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
        // a send opened or closed: the buses may be mixed in another order, and what waits for what is late is made (Parts.cpp)
        const auto open = [&](const Command& mc) { return mc.a == MIX_TRK_SEND ? (mc.b < last->nTracks ? last->tracks[size_t(mc.b)].sends[mc.c] : 0.f) : last->buses[size_t(mc.b)].sends[mc.c]; };
        bool routes = false;
        for (const Command& mc : mixCmds) {
            if ((mc.a == MIX_TRK_SEND || mc.a == MIX_BUS_SEND) && (open(mc) > 0) != (mc.x > 0)) routes = routes || mc.a == MIX_BUS_SEND || eng->pdcSong(*last);
            applyMixField(*last, mc.a, mc.b, mc.c, mc.d, mc.x);
            if (replan) continue; // no command ahead of its prepared snapshot
            eng->turned(*last, mc);
            eng->command(mc);
            if (onParamFromSong) {
                int pi = -1;
                if (mc.a == MIX_MASTER) pi = P_MASTER;
                else if (mc.a == MIX_TRK_LEVEL) pi = trackParam(mc.b, TP_LEVEL);
                else if (mc.a == MIX_TRK_PAN) pi = trackParam(mc.b, TP_PAN);
                else if (mc.a == MIX_TRK_SEND) pi = mc.c < 3 ? trackParam(mc.b, TP_SENDA + mc.c) : -1;
                else if (mc.a == MIX_BUS_LEVEL) pi = P_BUS + mc.b * BP_COUNT + BP_LEVEL;
                else if (mc.a == MIX_BUS_PAN) pi = P_BUS + mc.b * BP_COUNT + BP_PAN;
                else if (mc.a == MIX_BUS_VCA) pi = P_BUS + mc.b * BP_COUNT + BP_VCA;
                if (pi >= 0) onParamFromSong(pi, paramFromSong(*last, pi));
            }
        }
        if (routes || replan) {
            if (routes) last->orderBuses();
            auto snap = std::make_unique<Snapshot>();
            snap->song = *last;
            snap->bank = bnk;
            lookUp(*snap);
            resolveAudio(snap->song, med, &warpPools, &sung, takeRoom());
            handOver(std::move(snap));
        }
        return true;
    }
    tries = 4;
    if (tapeOnly && last != nullptr && editFits()) { // (a hand on the table: only the table is read)
        for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
        tapeFromJson(*last, doc["tapeTable"]);
        auto snap = std::make_unique<Snapshot>();
        snap->song = *last;
        snap->bank = bnk;
        lookUp(*snap);
        resolveAudio(snap->song, med, &warpPools, &sung, takeRoom());
        noteCardsUsed(snap->song);
        handOver(std::move(snap));
        return true;
    }
    if (localRows(edits,last.get())) return editAdmitted(edits);
    if (!editFits()) return false;
    if (!patchOnly || last == nullptr) { // the whole song again, as setSong
        if (last) for (int t=0;t<last->nTracks;++t) if (last->tracks[t].patch.sampler)
            return editAdmitted(edits);
        Json before = doc;
        for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
        Json edited = std::move(doc);
        doc = std::move(before); // (setSong compares the host parameters with the song before)
        return setSong(std::move(edited), false);
    }
    for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
    const std::unique_ptr<Song> kept(new Song(*last)); // (a big thing for a small stack)
    Song& s = *kept;
    for (const auto& [t, k] : drones) { // (a knob of the lab moved, by hand or by a lane: only its own text is read)
        if (t >= s.nTracks || !s.tracks[size_t(t)].inserts.has(k) || s.tracks[size_t(t)].inserts[size_t(k)].drone == nullptr) { publish(); return true; }
        s.tracks[size_t(t)].inserts[size_t(k)].drone = drone::read(doc["tracks"][size_t(t)]["inserts"][size_t(k)]["drone"].str());
    }
    for (const auto& [t, k] : fourths) {
        if (t >= s.nTracks || !s.tracks[size_t(t)].inserts.has(k)) { publish(); return true; }
        auto& was = s.tracks[size_t(t)].inserts[size_t(k)].fourth;
        if (!was) { publish(); return true; }
        was = fourth::read(doc["tracks"][size_t(t)]["inserts"][size_t(k)]["fourth"].str());
    }
    for (const auto& [t, k] : tabletops) {
        if (t >= s.nTracks || !s.tracks[size_t(t)].inserts.has(k) || s.tracks[size_t(t)].inserts[size_t(k)].tabletop == nullptr) { publish(); return true; }
        s.tracks[size_t(t)].inserts[size_t(k)].tabletop = tabletop::read(doc["tracks"][size_t(t)]["inserts"][size_t(k)]["tabletop"].str());
    }
    if (!patchesFromJson(s, doc, tracks, edits) || !designsFromJson(s, doc, designs, sets) || !patternsFromJson(s, doc, drawn)) { publish(); return true; }
    pluckStrings(s); // (when both the sounds and the notes are read)
    if (onParamFromSong) // the host parameters a patch holds (CUTOFF, RES, DRIVE, ENV, AGE)
        for (int t : tracks)
            for (int k = 0; k < TP_COUNT; ++k) {
                const int i = trackParam(t, k);
                const float v = paramFromSong(s, i);
                if (std::fabs(v - paramFromSong(*last, i)) > 1e-4f) onParamFromSong(i, v);
            }
    *last = s;
    auto snap = std::make_unique<Snapshot>();
    snap->song = std::move(s);
    snap->bank = bnk;
    lookUp(*snap);
    bool clips = false;
    for (int t = 0; t < snap->song.nTracks; ++t) clips = clips || !snap->song.tracks[size_t(t)].clips.empty();
    if (clips) resolveAudio(snap->song, med, &warpPools, &sung, takeRoom()); // (*last has the clips, not their takes)
    noteCardsUsed(snap->song);
    handOver(std::move(snap));
    return true;
}

// What the engine never reads: the pictures, the screen's own notes and colours. Kept in the document and no more
static bool heard(const Json& path) {
    const std::string p0 = path[size_t(0)].str("");
    for (const char* k : { "automation", "mixWas", "band", "paths", "console", "prog", "id", "videoLab", "drawings" }) if (p0 == k) return false;
    if (p0 == "tracks" && path.size() == 3) { const std::string p2 = path[size_t(2)].str(""); return p2 != "color" && p2 != "kindWas"; }
    return true;
}

// Any change to the song as the places it is at: a value put there ([path, value]), or taken out ([path]). The document is
// changed where it is and read from there, so the song is neither written as text nor read back from it, which was half
// the time a whole song took. False, and nothing changed: a place that is not there (the page sends the song whole)
bool Studio::editSong(const Json& edits) {
    return !refusedHost.isObject() && admittedEdits(bnk, doc, edits) && editAdmitted(edits);
}
bool Studio::editAdmitted(const Json& edits) {
    if (!doc.isObject() || !edits.isArray() || !currentSong(doc)) return false;
    std::vector<int> tracks;
    bool any = false, buses = false, progs = false, whole = false, lanes = false; // (what is read again)
    for (const Json& e : edits.items()) {
        const Json& path = e[size_t(0)];
        if (!path.isArray() || path.size() == 0) return false;
        const std::string p0 = path[size_t(0)].str("");
        if (p0 == "loops" || p0 == "tapeTable" || p0 == "v") return false; // (recordings go with these: setSong looks for them)
        if (p0 == "tracks" && path.size() == 1) return false; // (nor every track at once)
        const Json* in = editParent(doc, path);
        const Json& last_ = path[path.size() - 1];
        if (in == nullptr || !(last_.isString() ? in->isObject() : editItem(*in, last_) && e.size() > 1)) return false;
        if (!heard(path)) continue;
        any = true;
        const int t = p0 == "tracks" ? path[size_t(1)].integer(-1) : -1;
        if (t >= 0) { if (std::find(tracks.begin(), tracks.end(), t) == tracks.end()) tracks.push_back(t); }
        else if (p0 == "buses") buses = true;
        else if (p0 == "progs") progs = true;
        else if (p0 == "autos") lanes = true;
        else whole = true;
    }
    // The previous snapshot's reserve cannot price a newly installed map.
    // Budget its document copy and compiled pages before changing the song.
    size_t maps=0, copies=0;
    for (const auto& e:edits.items()) {
        const auto& path=e[0];
        if (path[0].str()!="tracks" || path.size()>5) continue;
        const auto& v=e[1];
        const auto& rows=path.size()==2?v["patch"]["sampler"]["regions"]:
            path.size()==3?v["sampler"]["regions"]:path.size()==4?v["regions"]:v;
        if (!rows.isArray() || (path.size()==5 && path[4].str()!="regions")) continue;
        if (rows.size()>regions::maxRegions) return false;
        maps+=rows.size()*2048;
        copies+=songNeed(v).doc;
    }
    if (maps && !makeRoom(songBytes+maps+copies, 256*heap::KB)) return lack("edit");
    const bool local=localRows(edits,last.get()) && heap::spare(512*heap::KB);
    if (any && !local && !editFits()) return false;
    // Keep the original rows until the in-place replacement succeeds or
    // we know the full publication fits. Multiple edits can touch one row.
    std::vector<std::pair<Json*, Json>> rollback;
    if (local) {
        auto& track = doc.find("tracks")->at(size_t(edits[0][0][1].integer()));
        auto& rows = track.find("patch")->find("sampler")->find("regions")->items();
        for (const auto& e : edits.items()) {
            auto& row = rows[size_t(e[0][5].integer())];
            rollback.emplace_back(&row, row);
        }
    }
    std::vector<float> was;
    if (any && onParamFromSong) for (int i = 0; i < numParams; ++i) was.push_back(paramFromJson(doc, i));
    for (const auto& e : edits.items()) applyEdit(doc, e);
    if (!any) return true;
    if (local && replaceRows(edits,doc,*last,*eng)) return true;
    if (local && !editFits()) {
        for (auto& entry : rollback) *entry.first = std::move(entry.second);
        return false;
    }
    handsAt(edits);
    tries = 4;
    if (maps) {
        songBytes=std::max(songBytes,songNeed(doc).song);
        heap::keep(songBytes);
    }
    for (size_t i = 0; i < was.size(); ++i) if (const float v = paramFromJson(doc, int(i)); std::fabs(v - was[i]) > 1e-4f) onParamFromSong(int(i), v);
    // the parts that changed read alone. (Under a host, whose hand on a parameter is in the document only, all of it is)
    std::unique_ptr<Song> part; // (a big thing for a small stack)
    if (!whole && last != nullptr && !onParamFromSong && int(tracks.size()) * 2 <= last->nTracks + 1 && (part.reset(new Song(*last)), partsFromJson(*part, doc, tracks, buses, progs, lanes, edits))) {
        Song& s = *part;
        *last = s;
        auto snap = std::make_unique<Snapshot>();
        snap->song = std::move(s);
        snap->bank = bnk;
        lookUp(*snap);
        resolveAudio(snap->song, med, &warpPools, &sung, takeRoom());
        noteCardsUsed(snap->song);
        handOver(std::move(snap));
        return true;
    }
    publish();
    return true;
}

bool Studio::setSong(const std::string& json, bool fresh) {
    if (!songFits(songNeed(json))) return false;
    bool ok = false;
    Json j = Json::parse(json, &ok);
    if (!ok || !j.isObject()) return false;
    return setSong(std::move(j), fresh);
}

// The document is J from here; what is left of the one before is what the new one's loops and tape table are compared
// with (the two whole, with the songs made of them, were the most memory that opening a song took)
Json Studio::change(Json j) {
    if (onParamFromSong)
        for (int i = 0; i < numParams; ++i) {
            const float v = paramFromJson(j, i);
            if (!doc.isObject() || std::fabs(v - paramFromJson(doc, i)) > 1e-4f) onParamFromSong(i, v);
        }
    Json old = Json::object();
    for (const char* k : { "loops", "tapeTable" }) if (Json* was = doc.find(k)) old.set(k, std::move(*was));
    doc = std::move(j);
    return old;
}

bool Studio::setSong(Json j, bool fresh) { return openSong(std::move(j), fresh, false); }

bool Studio::replaceSong(Json j, bool fresh) { return openSong(std::move(j), fresh, true); }

bool Studio::openSong(Json j, bool fresh, bool atBar) {
    if (!j.isObject() || !j["tracks"].isArray() || j["tracks"].size() < 1) return false;
    if (refusedHost.isObject() && !fresh) return false;
    if (!admittedDocument(bnk, j) || !songFits({ 0, 0, songNeed(j).song })) return false;
    if (!publish(atBar, fresh, &j)) return false;
    const Json& old = j; // change kept the outgoing loops and tape here
    if (refusedHost.isObject()) {
        refusedHost = Json();
        ownPage.clear();
        ownPageOf.clear();
    }
    if (fresh) {
        loopMonitor = false;
        for (int k = 0; k < numLoops; ++k) {
            loopMedia[k] = 0;
            failedLoopVer[k] = loopVer[k] = 0;
            passes[k] = {};
        }
        loopsFromSong(Json());
    } else loopsFromSong(old);
    tableFromSong(old);
    return true;
}

bool Studio::paramFromHost(int i, float v) {
    if (!doc.isObject() || std::fabs(paramFromJson(doc, i) - v) < 1e-4f) return false;
    paramToJson(doc, i, v); // the engine already has it; this keeps the document (and the screen) in step
    if (ownDoc.isObject()) paramToJson(ownDoc, i, v);
    return true;
}

// ---------------------------------------------------------------- what is only heard
bool Studio::ownSong(Json song) {
    if (song.isNull()) { ownDoc = Json(); return true; }
    if (refusedHost.isObject() || !admittedDocument(bnk, song)) return false;
    ownDoc = std::move(song);
    return true;
}

Json Studio::savedSong() const { return refusedHost.isObject() ? refusedHost : playingNow(ownDoc.isObject() ? ownDoc : doc); }

bool Studio::backToOwn() {
    if (!ownDoc.isObject()) return false;
    Json song = savedSong();
    if (!setSong(std::move(song), false)) return false;
    ownDoc = Json();
    return true;
}

bool Studio::restoreSong(const std::string& json) {
    if (!setSong(json, true)) {
        // restoreSong acknowledges receipt of the session (including its
        // separate page). Do not publish an unsupported song to audio.
        Json original = Json::parse(json);
        if (!original.isObject() || !original.has("tracks")) return false;
        refusedHost = std::move(original);
    }
    ownDoc = Json();
    ownPage.clear();
    ownPageOf.clear();
    ++restoredVer;
    return true;
}

// ---------------------------------------------------------------- the page's own song
bool Studio::pageSong(std::string text, int seen) {
    if (seen != songVer || !doc.isObject() || refusedHost.isObject() || !admittedDocument(bnk, Json::parse(text))) return false;
    ownPage = std::move(text);
    ownPageOf = (ownDoc.isObject() ? ownDoc : doc).dump();
    return true;
}

void Studio::restorePage(std::string text, std::string sent) {
    // An unsupported page must survive a host save, just like a refused playback song.
    if (!refusedHost.isObject() && !text.empty() && !admittedDocument(bnk, Json::parse(text)))
        refusedHost = savedSong();
    ownPage = std::move(text);
    if (refusedHost.isObject()) { ownPageOf = std::move(sent); return; }
    ownPageOf = ownPage.empty() ? std::string() : !sent.empty() ? std::move(sent) : (ownDoc.isObject() ? ownDoc : doc).dump();
}

std::string Studio::pageSent() const {
    if (refusedHost.isObject()) return ownPageOf;
    return ownPage.empty() || (ownDoc.isObject() ? ownDoc : doc).dump() == ownPageOf ? std::string() : ownPageOf;
}

std::string Studio::pageSong() const {
    if (refusedHost.isObject()) return R"({"refused":true})";
    if (ownPage.empty()) return "null";
    const std::string sent = pageSent();
    return "{\"song\":" + ownPage + (sent.empty() ? "" : ",\"sent\":" + sent) + "}";
}

std::set<int> Studio::pageMedia() const {
    bool ok = false;
    const Json page = ownPage.empty() ? Json() : Json::parse(ownPage, &ok);
    return ok ? mediaOfSong(page) : std::set<int>();
}

template <class Write> void Studio::inBoth(const std::vector<Json>& path, Write&& write) {
    const auto at = [&](Json& song) {
        Json* j = &song;
        for (const Json& k : path) {
            if (k.isString()) j = j->find(k.str());
            else j = j->isArray() && size_t(k.integer(0)) < j->size() ? &j->at(size_t(k.integer(0))) : nullptr;
            if (j == nullptr) break;
        }
        return j;
    };
    Json* const heard = at(doc);
    if (heard == nullptr) return;
    Json* const saved = ownDoc.isObject() ? at(ownDoc) : nullptr;
    const bool alike = saved != nullptr && saved->dump() == heard->dump();
    write(*heard);
    if (alike) *saved = *heard;
}

std::string Studio::songJson(bool withRuntime) const { return refusedHost.isObject() ? refusedHost.dump() : withRuntime ? playingNow(doc).dump() : doc.dump(); }

Json Studio::playingNow(Json j) const {
    if (!j.isObject()) return j;
    const auto& s = eng->status();
    if (Json* tr = j.find("tracks"))
        for (size_t t = 0; t < tr->size() && t < size_t(numTracks); ++t)
            if (size_t(std::max(0, s.cur[t])) < std::max<size_t>(1, tr->at(t)["patterns"].size())) tr->at(t).set("cur", Json(s.cur[t]));
    { Json lp = loopsJson(); if (lp.size() > 0 || j.has("loops")) j.set("loops", std::move(lp)); }
    if (Json* tt = j.find("tapeTable")) if (Json tp = tableTape(); tt->isObject() && tp.isObject()) tt->set("tape", std::move(tp)); // (61.5: the loops as they are)
    return j;
}

void Studio::setTransport(int m, int r, int me, int q) {
    if (m >= 0) { mode = m; eng->command({ Command::SetMode, m }); }
    if (r >= 0) { rec = r; eng->command({ Command::SetRec, r }); }
    if (me >= 0) { metro = me; eng->command({ Command::SetMetro, me }); }
    if (q >= 0) { quant = q; eng->command({ Command::SetQuant, q }); }
}

bool Studio::launchScene(int i) {
    const Json* scenes = doc.find("scenes");
    if (scenes == nullptr || i < 0 || size_t(i) >= scenes->size()) return false;
    eng->command({ Command::LoopScene, i }); // the engine's own snapshot has the scene: from the bar, then it loops
    const bool playing = eng->status().playing;
    if (!playing) { // stopped: the song's current patterns are the scene's now
        Json* tracks = doc.find("tracks");
        const Json& sc = (*scenes)[size_t(i)];
        for (size_t t = 0; tracks != nullptr && t < tracks->size(); ++t)
            if (sc["pats"][t].integer(-1) >= 0) tracks->at(t).set("cur", sc["pats"][t].integer(0));
    }
    doc.set("curScene", i); // (the schema's: an index)
    mode = 0;
    publish();
    return true;
}

Json Studio::render(int t, int p, int bars) {
    Json out = Json::object();
    if (!doc.isObject()) return out;
    const std::unique_ptr<Song> kept(new Song(songFromJson(doc))); // (a big thing for a small stack)
    const Song& s = *kept;
    int len = 16;
    out.set("notes", renderPattern(s, t, p, bars, -1, len));
    out.set("len", len);
    return out;
}

// What each note of pattern p of track t sings (the screen's syllables, the phoneme lane): an entry per note, in the
// pattern's order. A track that sings another's words takes them by time from that track's pattern (opts.from: which;
// else the one it plays now): the syllable sounding where each onset starts, the same one again a melisma.
Json Studio::wordsOf(int t, int p, const Json& opts) {
    Json out = Json::array();
    if (!doc.isObject()) return out;
    const std::unique_ptr<Song> kept(new Song(songFromJson(doc))); // (a big thing for a small stack)
    const Song& s = *kept;
    if (t < 0 || t >= s.nTracks) return out;
    const Track& tr = s.tracks[size_t(t)];
    if (p < 0 || p >= int(tr.patterns.size())) return out;
    const Pattern& P = tr.patterns[size_t(p)];
    const int from = tr.wordsFrom >= 0 && tr.wordsFrom < s.nTracks ? tr.wordsFrom : -1;
    const Track& wt = s.tracks[size_t(from >= 0 ? from : t)];
    std::vector<int> us(P.notes.size(), -1);
    if (from < 0) for (size_t i = 0; i < P.notes.size(); ++i) us[i] = P.notes[i].u;
    else {
        const auto& es = eng->status(); // (the pattern the source plays now; stopped: the one it shows)
        const int sp = std::clamp(opts["from"].isNumber() ? opts["from"].integer(0) : es.playing ? es.cur[from] : wt.cur, 0, int(wt.patterns.size()) - 1);
        const Pattern& Q = wt.patterns[size_t(sp)];
        const double k = DIV_STEPS[tr.div] / DIV_STEPS[wt.div]; // a step of this track in the source's steps
        auto at = [](const NoteEv& e) { return double(e.s) + double(e.o) / 100; };
        // each note's place in its chord, from the top (the engine's Sequencer: the same place's syllable, else the top's)
        auto ranks = [&](const std::vector<NoteEv>& ns) {
            std::vector<int> r(ns.size(), 0);
            for (size_t a2 = 0; a2 < ns.size(); ++a2)
                for (size_t b2 = 0; b2 < ns.size(); ++b2)
                    if (a2 != b2 && std::fabs(at(ns[a2]) - at(ns[b2])) < 1e-6 && (ns[b2].n > ns[a2].n || (ns[b2].n == ns[a2].n && b2 < a2))) ++r[a2];
            return r;
        };
        const std::vector<int> rp = ranks(P.notes), rq = ranks(Q.notes);
        std::vector<int> order(P.notes.size());
        for (size_t i = 0; i < order.size(); ++i) order[i] = int(i);
        std::stable_sort(order.begin(), order.end(), [&](int a2, int b2) { return at(P.notes[size_t(a2)]) < at(P.notes[size_t(b2)]); });
        double took[8] = { -1, -1, -1, -1, -1, -1, -1, -1 }; // (each place's source note last taken)
        for (int i : order) {
            const double x = std::fmod(at(P.notes[size_t(i)]) * k, double(Q.len));
            const int myRank = rp[size_t(i)];
            const NoteEv* best = nullptr;
            for (int round = 0; round < 2 && best == nullptr; ++round)
                for (size_t q = 0; q < Q.notes.size(); ++q) {
                    const NoteEv& e = Q.notes[q];
                    if (rq[q] != (round == 0 ? myRank : 0) || !(at(e) <= x + 1e-6 && at(e) + e.l > x + 1e-6)) continue;
                    if (best == nullptr || at(e) > at(*best)) best = &e;
                }
            int u = -1;
            double& l = took[std::min(myRank, 7)];
            if (best != nullptr && at(*best) != l) { u = best->u; l = at(*best); }
            us[size_t(i)] = u;
        }
    }
    for (size_t i = 0; i < P.notes.size(); ++i) {
        Json o = Json::object();
        const int u = us[i];
        const Word* w = u >= 0 && u < int(wt.words.size()) ? &wt.words[size_t(u)] : nullptr;
        o.set("w", w != nullptr ? w->word : std::string("-"));
        o.set("kind", w != nullptr ? w->kind : 1);
        o.set("src", std::string(1, w != nullptr ? w->src : '-'));
        o.set("unknown", w != nullptr && w->unknown);
        o.set("word", w != nullptr ? w->whole : std::string());
        o.set("wph", w != nullptr ? w->wholePh : std::string());
        o.set("onset", w != nullptr && w->kind == 0 ? double(std::lround(w->onsetMs)) : 0.0);
        o.set("stress", w != nullptr ? w->stress : 0);
        o.set("lead", P.notes[i].lead);
        Json ev = Json::array();
        std::string ph;
        if (w != nullptr)
            for (const auto& e : w->ev) {
                Json x = Json::array();
                x.push(std::string(phoneName(e.ph)));
                x.push(int(e.stress)); x.push(int(e.flags)); x.push(double(std::lround(e.start))); x.push(double(std::lround(e.dur)));
                ev.push(x);
                if (e.ph != PH_NONE) { if (!ph.empty()) ph += ' '; ph += phoneName(e.ph); if (phoneVowel(e.ph) && e.ph != PH_AX) ph += char('0' + e.stress); }
            }
        o.set("ph", ph);
        o.set("ev", ev);
        if (from >= 0) o.set("from", from);
        out.push(o);
    }
    return out;
}

Json Studio::recordLane(int t, int p, const Json& dst, const Json& vals, const Json& play) {
    const Json& pat = doc["tracks"][size_t(std::max(0, t))]["patterns"][size_t(std::max(0, p))];
    if (!pat.isObject() || t < 0 || p < 0) return Json();
    Json lane = Json::object();
    lane.set("dst", dst);
    Json v = Json::array();
    const int len = std::clamp(pat["len"].integer(16), 1, 1024);
    for (int i = 0; i < len; ++i) v.push(vals[size_t(i)].isNumber() ? std::clamp(vals[size_t(i)].integer(-1), -1, 127) : -1);
    lane.set("vals", v);
    const std::string pl = play.str("LOOP");
    lane.set("play", pl == "ONCE" || pl == "PINGPONG" ? pl : std::string("LOOP"));
    lane.set("on", 1);
    Json path = Json::array();
    path.push("tracks"); path.push(t); path.push("patterns"); path.push(p); path.push("lanes");
    Json op = Json::object();
    const Json& lanes = pat["lanes"];
    for (size_t k = 0; k < lanes.size(); ++k)
        if (lanes[k]["dst"].dump() == dst.dump()) {
            for (const char* key : { "shape", "intensity" }) if (!lanes[k][key].isNull()) lane.set(key, lanes[k][key]); // (a lane recorded over keeps its shape)
            path.push(int(k));
            op.set("op", "set"); op.set("path", path); op.set("value", lane);
            return op;
        }
    op.set("op", "splice"); op.set("path", path); op.set("at", int(lanes.size())); op.set("n", 0);
    Json items = Json::array();
    items.push(lane);
    op.set("items", items);
    return op;
}

// ---------------------------------------------------------------- recording
void Studio::applyRecord(const RecordEvent& e) {
    if (e.prog >= 0) { // a MIDI program change (section 58): the GM program, with the card in; channel 10 is the drum kit
        if (cardIn("GM")) gmProgram(e.t, e.n == 10 ? 128 : e.prog, false);
        return;
    }
    const std::array<int, 5> key { e.t, e.pat, e.s, e.n, e.src };
    if (e.dim >= 0) { if ((gestures.size() < 256 || gestures.count(key)) && e.dim < XD_COUNT) gestures[key][size_t(e.dim)].push_back({ e.at, e.x }); return; } // (written when its note ends)
    if (e.on) gestures.erase(key); // (its first values come after it)
    Json* tracks = doc.find("tracks");
    if (tracks == nullptr || size_t(e.t) >= tracks->size()) return;
    Json* pats = tracks->at(size_t(e.t)).find("patterns");
    if (pats == nullptr || size_t(e.pat) >= pats->size()) return;
    inBoth({ "tracks", e.t, "patterns", e.pat }, [&](Json& pattern) { writeNote(e, pattern); });
}

void Studio::writeNote(const RecordEvent& e, Json& pattern) {
    const std::array<int, 4> place { e.t, e.pat, e.s, e.n };
    const std::array<int, 5> key { e.t, e.pat, e.s, e.n, e.src };
    Json* notes = pattern.find("notes");
    if (notes == nullptr) notes = &pattern.set("notes", Json::array());
    auto& items = notes->items();
    const auto here = [&](const Json& n) { return n["s"].integer(-1) == e.s && n["n"].integer(-1) == e.n; };
    if (e.on) {
        // a new note takes the place of what was written there, but not of one another finger holds down now: it goes beside that
        if (fingers.size() > 256) fingers.clear();
        auto& at = fingers[place];
        if (std::none_of(at.begin(), at.end(), [&](const auto& f) { return f.second && f.first != e.src; })) {
            items.erase(std::remove_if(items.begin(), items.end(), here), items.end());
            at.clear();
        }
        at.push_back({ e.src, true });
        Json n = Json::object();
        n.set("s", e.s); n.set("n", e.n); n.set("l", 1); n.set("v", e.v); n.set("p", 100); n.set("c", 0); n.set("r", 1); n.set("o", e.o);
        items.push_back(std::move(n));
    } else {
        // (the note of this finger: they are in the order they went down)
        size_t mine = 0;
        if (const auto f = fingers.find(place); f != fingers.end()) {
            const auto me = std::find(f->second.begin(), f->second.end(), std::pair<int, bool>(e.src, true));
            if (me != f->second.end()) { mine = size_t(me - f->second.begin()); me->second = false; }
        }
        for (auto& n : items)
            if (here(n) && mine-- == 0) {
                n.set("l", e.l);
                if (e.rv != 64 || n.find("rv") != nullptr) n.set("rv", e.rv); // (its release velocity, 64 when absent: section 57.7)
                if (const auto g = gestures.find(key); g != gestures.end()) { const Json x = noteExprJson(g->second.data()); if (!x.isNull()) n.set("x", x); }
            }
        gestures.erase(key);
    }
}

void Studio::idle() {
    eng->collectGarbage();
    ++ticks;
    if (ticks % 30 == 0) heap::tidy();
    askAgain();
    dropKept();
    if (songs.size() > 1) letGo(); // (a song that has gone since may have been the last with its waves)
    // perform ramps: their values into the song and back to the host's controls
    for (int i = 0; i < numPerformTargets; ++i) {
        float v;
        if (!eng->takeParam(i, v)) continue;
        paramToJson(doc, i, v);
        if (ownDoc.isObject()) paramToJson(ownDoc, i, v);
        if (i < numParams && onParamFromSong) onParamFromSong(i, v);
    }
    RecordEvent e;
    bool changed = false, progs = false;
    while (eng->popRecord(e)) { applyRecord(e); if (e.dim < 0) (e.prog >= 0 ? progs : changed) = true; } // (a program change counts its own version)
    if (changed) ++songVer;
    if (changed || progs) publish();
    size_t len = 0;
    int track = -1;
    takeRecorded();
    { double b = 0; if (eng->status().loopSong == loopSong && eng->looperTempo(b)) { doc.set("bpm", b); if (ownDoc.isObject()) ownDoc.set("bpm", b); ++songVer; publish(); } } // (THE LOOPER: a free loop set the tempo)
    syncTable();
    syncLoops(); // (61.5: a loop that settled, its take written)
    if (cubeJob) stepCube();
    if (eng->resampleDone(len, track) && rsBuf) {
        rsActive = false;
        if (len > 0) {
            std::string label = "MIX";
            if (track >= 0) label = doc["tracks"][size_t(track)]["name"].str("TRACK");
            const size_t room = size_t(double(sampleRoom(Bank::storedRate(eng->sampleRate()))) * eng->sampleRate() / Bank::storedRate(eng->sampleRate())); // (in the engine's frames)
            if (room > 0) {
                bnk.addSample(rsBuf->data(), std::min(len, room), eng->sampleRate(), Bank::labelFor(label, bnk.numUser() + 1));
                samplesChanged();
            }
        }
        rsBuf.reset();
    }
}

// ---------------------------------------------------------------- THE GM CARD (section 58)
bool Studio::cardRoom(const std::string& name, size_t bytes, size_t piece) {
    const LeftOut card{"sound", name, ""};
    lacks.erase(std::remove(lacks.begin(), lacks.end(), card), lacks.end());
    // The caller still owns the input buffer when we publish the new bank.
    return makeRoom(bytes + bytes / 16 + songBytes, piece) || lack("sound", name);
}

int Studio::loadCard(const std::string& name, const std::string& json, const uint8_t* data, size_t size) {
    if (name.empty()) return 0;
    // Retired songs can still own the previous card. Free them before reading its list.
    eng->collectGarbage();
    letGo();
    bool ok = false;
    const Json meta = Json::parse(json, &ok);
    if (!ok || !meta.isObject()) return 0;
    size_t longest = 0;
    for (const auto& sample : meta["samples"].items()) {
        const size_t offset = std::max(0, sample["offset"].integer(0));
        const size_t length = std::max(0, sample["len"].integer(0));
        if (offset <= size && length <= size - offset) longest = std::max(longest, length);
    }
    if (!longest || !cardRoom(name, data ? size : 0, longest)) return 0;
    const int n = bnk.loadCard(name, meta, data, size);
    if (doc.isObject() && !publish()) {
        bnk.dropCard(name);
        cardMeta.erase(name);
        lack("sound", name);
        return 0;
    }
    ++samplesVer;
    if (n > 0) {
        Json keep = Json::object(); // (what the card says of itself, less its list of samples)
        for (const auto& kv : meta.members()) if (kv.first != "samples") keep.set(kv.first, kv.second);
        cardMeta[name] = std::move(keep);
    }
    return n;
}

bool Studio::loadSinger(const uint8_t* data, size_t size) {
    auto c = singer::loadCard(data, size);
    if (!c) return false;
    auto& slot = pieces.cards[c->who];
    slot.swap(c);
    eng->prepareSingers();
    if (doc.isObject() && !publish()) {
        slot.swap(c);
        return false;
    }
    ++samplesVer;
    return true;
}

bool Studio::dropCard(const std::string& name) {
    const LeftOut card{"sound", name, ""};
    lacks.erase(std::remove(lacks.begin(), lacks.end(), card), lacks.end());
    cardMeta.erase(name);
    const bool any = bnk.dropCard(name) > 0;
    samplesChanged();
    return any;
}

Json Studio::cardsJson() const {
    Json r = Json::object();
    for (const auto& kv : cardMeta) {
        Json c = kv.second;
        int n = 0;
        double bytes = 0;
        std::set<std::pair<const void*, long>> seen; // (here, or where in the card)
        for (const auto& sm : bnk.samples) if (sm.card == kv.first && sm.stored == 1) { ++n; if (seen.insert({ sm.data.get(), sm.at }).second) bytes += double(sm.length()); }
        c.set("in", n > 0);
        c.set("samples", n);
        c.set("bytes", bytes);
        r.set(kv.first, std::move(c));
    }
    for (const auto& l : lacks) if (l.kind == "sound") {
        Json refused = Json::object();
        refused.set("in", false);
        refused.set("error", "memory");
        r.set(l.what, std::move(refused));
    }
    return r;
}

Json Studio::gmPatch(int p, const Json& from) const {
    auto it = cardMeta.find("GM");
    if (it == cardMeta.end()) return Json();
    const Json& meta = it->second;
    const Json& pr = p == 128 ? meta["drums"] : meta["programs"][size_t(std::clamp(p, 0, 127))];
    if (!pr.isObject()) return Json();
    Json pa = from.isObject() ? from : Json::object();
    const std::string nm = p == 128 ? "GM DRUMS" : "GM " + pr["name"].str("");
    pa.set("name", nm.substr(0, 24));
    // the program as it is on the card: no filter, nothing added, nothing routed
    pa.set("filter", 0); pa.set("drive", 0); pa.set("grit", 0); pa.set("fenv", 0); pa.set("bits", 16); pa.set("rate", 0); pa.set("crush", 0);
    pa.set("age", 0); pa.set("glide", 0); pa.set("level", 90); pa.set("gain", 0); pa.set("panMode", 0);
    Json op = Json::object();
    op.set("type", "SAMPLE"); op.set("sample", pr["group"].str("")); op.set("rrMode", 0); op.set("slice", -1); op.set("start", 0); op.set("rev", 0);
    op.set("keytrack", 1); op.set("level", 100); op.set("vel", 70); op.set("unison", 1); op.set("pan", 0); op.set("ratio", 3); op.set("fine", 0);
    op.set("env", pr["env"]);
    Json ops = Json::array();
    ops.push(std::move(op));
    for (int k = 1; k < 4; ++k) { Json off = Json::object(); off.set("type", "OFF"); ops.push(std::move(off)); }
    pa.set("ops", ops);
    Json mod = Json::array();
    for (int k = 0; k < 6; ++k) { Json m = Json::object(); m.set("src", 0); m.set("dst", "OFF"); m.set("amt", 0); mod.push(std::move(m)); }
    pa.set("mod", mod);
    return pa;
}

bool Studio::gmProgram(int t, int p, bool publishNow) {
    Json* tracks = doc.find("tracks");
    if (!cardIn("GM") || tracks == nullptr || t < 0 || size_t(t) >= tracks->size() || p < 0 || p > 128) return false;
    Json& tr = tracks->at(size_t(t));
    const int mode_ = tr["mode"].integer(0);
    if (mode_ == 3 || mode_ == 4) return false; // (a DRUMS track's pads and an AUDIO track's clips are not a program's)
    Json pa = gmPatch(p, tr["patch"]);
    if (!pa.isObject()) return false;
    tr.set("patch", std::move(pa));
    ++songVer;
    if (publishNow) publish();
    return true;
}

// ---------------------------------------------------------------- capture
bool Studio::startResample(int track, int bars) {
    if (rsActive) return false;
    const double bpm = eng->status().bpm > 0 ? eng->status().bpm : doc["bpm"].num(120);
    const size_t cap = size_t(beatFits(eng->sampleRate() * 60 / bpm / 4 * 16 * std::clamp(bars, 1, 16), eng->sampleRate() * 192)); // (16 bars at 20 BPM; at 1 BPM they are an hour)
    if (!heap::more(2 * cap * sizeof(float), cap * sizeof(float))) return lack("work", "a sample as long as that"); // (it, and the sample made of it)
    rsBuf = std::make_unique<std::vector<float>>(cap);
    rsActive = true;
    Command c { Command::StartResample, std::clamp(track, -1, numTracks - 1) };
    c.buf = rsBuf->data();
    c.cap = cap;
    eng->command(c);
    return true;
}

void Studio::finishResample() { eng->command({ Command::FinishResample }); }

int Studio::grabTape(double secsBack, double secsLen) {
    std::vector<float> data;
    eng->readTape(secsBack, secsLen, data);
    const size_t room = size_t(double(sampleRoom(Bank::storedRate(eng->sampleRate()))) * eng->sampleRate() / Bank::storedRate(eng->sampleRate()));
    if (data.empty() || room == 0) return -1; // (no room)
    const int i = bnk.addSample(data.data(), std::min(data.size(), room), eng->sampleRate(), Bank::labelFor("TAPE", bnk.numUser() + 1));
    samplesChanged();
    return i;
}

std::vector<int> Studio::chop(int si, int how, double bpm, double sixteenths) {
    if (!have(si)) return {};
    const double rate = si >= 0 && size_t(si) < bnk.samples.size() ? bnk.samples[size_t(si)].rate : 32000;
    std::vector<int> s = bnk.chop(si, how, bpm > 0 && sixteenths > 0 ? sixteenths * 15 / bpm * rate : 0);
    samplesChanged();
    return s;
}

bool Studio::slicesToKit(int t, int si) { // a chopped sample becomes a drum track, and a pattern that plays it in order
    if (si < 0 || size_t(si) >= bnk.samples.size() || bnk.samples[size_t(si)].slices.empty()) return false;
    Json* tracks = doc.find("tracks");
    if (tracks == nullptr || t < 0 || size_t(t) >= tracks->size()) return false;
    const Sample& s = bnk.samples[size_t(si)];
    const int nsl = int(s.slices.size());
    Json& tr = tracks->at(size_t(t));
    tr.set("mode", 3);
    Json kit = Json::array();
    for (int k = 0; k < 8; ++k) {
        Json op = Json::object();
        op.set("type", "SAMPLE"); op.set("sample", si); op.set("slice", k % nsl); op.set("keytrack", 0); op.set("rrMode", 0);
        Json sl = Json::array(); // (the chop goes with the song: section 31)
        for (int x : s.slices) sl.push(x);
        op.set("slices", sl);
        Json env = Json::object();
        env.set("a", 0); env.set("d", 4000); env.set("s", 100); env.set("r", 60);
        op.set("env", env);
        Json p = Json::object();
        p.set("name", s.name.substr(0, 6) + " " + std::to_string(k + 1));
        Json ops = Json::array();
        ops.push(op);
        p.set("ops", ops);
        p.set("filter", 0);
        kit.push(p);
    }
    tr.set("kit", kit);
    const int per = std::max(1, int(std::lround(16.0 / std::min(8, nsl))));
    Json pat = Json::object();
    pat.set("name", "CHOP");
    pat.set("len", 16);
    Json notes = Json::array();
    for (int k = 0; k < std::min(8, nsl); ++k) {
        Json n = Json::object();
        n.set("s", k * per); n.set("n", k); n.set("l", 1); n.set("v", 100); n.set("p", 100); n.set("c", 0); n.set("r", 1); n.set("o", 0);
        notes.push(n);
    }
    pat.set("notes", notes);
    Json lane = Json::object();
    lane.set("dst", 0);
    Json vals = Json::array();
    for (int k = 0; k < 16; ++k) vals.push(-1);
    lane.set("vals", vals);
    pat.set("lane", lane);
    Json* pats = tr.find("patterns");
    if (pats == nullptr || !pats->isArray()) pats = &tr.set("patterns", Json::array());
    pats->push(pat);
    tr.set("cur", int(pats->size()) - 1);
    ++songVer;
    publish();
    return true;
}

int Studio::importSample(const float* mono, size_t n, double rate, const std::string& name, const float* right, bool wrap) {
    // Internal recordings can fill the remaining RAM. File imports and
    // streamed uploads check the entire length before publishing.
    const size_t room = std::min(sampleRoom(Bank::storedRate(rate)), ramRoom() / (right ? 2 : 1));
    if (!room || !n) return -1;
    const int i = bnk.addSample(mono, n, rate, sampleName(name), room, right);
    if (wrap && i >= 0) {
        auto& sample = bnk.samples[size_t(i)];
        sample.loop = 0;
        sample.loopEnd = int(sample.length());
    }
    samplesChanged();
    return i;
}

std::string sampleName(const std::string& name) {
    std::string nm;
    for (char c : name) nm += char(std::toupper((unsigned char)c));
    const size_t dot = nm.find_last_of('.');
    if (dot != std::string::npos && dot > 0) nm = nm.substr(0, dot);
    nm = nm.substr(0, 14);
    return nm.empty() ? "SAMPLE" : nm;
}

MemoryTally Studio::memory() const {
    MemoryTally m;
    m.size[MEM_ROM] = romBytes;
    m.size[MEM_RAM] = memoryPool(doc);
    for (const auto& s : bnk.samples) if (s.user) m.add(MK_USER_SAMPLES, long(s.length()) * (s.right ? 4 : 2));
    m.add(MK_LIBRARY, long(bnk.romSampleBytes));
    if (bnk.tables) for (const auto& w : bnk.tables->sets) if (w.card.empty()) m.add(MK_TABLES_ROM, long(w.frames) * long(w.pts) * 2); // (a card is its own memory)
    for (const auto& t : doc["tables"].items()) m.add(MK_TABLES_DRAWN, long(t["frames"].size()) * 256);
    for (int id : mediaOfSong(doc)) if (const Media* md = med.find(id)) if (md->kind == MEDIA_CUBE) m.add(MK_CUBES, md->bytes()); // (section 46)
    return m;
}

// ---------------------------------------------------------------- the AUDIO track (section 44)
size_t Studio::sampleRoom(double rate) const {
    return std::min({ ramRoom(), size_t(rate * double(sampleSecsFree)), heap::room() / 4 }); // (16 bits a frame, and the same again while it is made)
}

long Studio::cubeRoom() const { return memory().room(MEM_RAM); }

std::set<int> Studio::unloaded() const {
    std::set<int> out;
    const std::set<int> ids = mediaOfSong(doc);
    if (ids.empty()) return out;
    MemoryTally m = memory();
    long used = m.used[MEM_RAM] - m.kind[MK_CUBES]; // (everything else first: the cubes fill what is left, oldest first)
    for (int id : ids) {
        const Media* md = med.find(id);
        if (md == nullptr || md->kind != MEDIA_CUBE) continue; // (the takes have a room of their own: takeRoom)
        if (used + md->bytes() > m.size[MEM_RAM]) out.insert(id);
        else used += md->bytes();
    }
    return out;
}

int Studio::importAudio(const uint8_t* file, size_t n, const std::string& name) {
    std::vector<float> x;
    int ch = 0;
    double rate = 0;
    const bool wav = n > 4 && (std::memcmp(file, "RIFF", 4) == 0 || std::memcmp(file, "FORM", 4) == 0);
    if (!heap::more(n * (wav ? 4 : 24), n * (wav ? 2 : 12))) { lack("take", name); return -1; } // (as floats, twice: an MP3 is a twelfth of that)
    if (!decodeAudioFile(file, n, x, ch, rate)) return -1;
    return importAudioPcm(x.data(), x.size() / size_t(ch), ch, rate, name);
}

int Studio::editAudio(int id, int op, long from, long to, const Json& opts) {
    const Media* md = med.find(id);
    if (md == nullptr || !md->take || op < 0 || op >= AE_COUNT) return -1;
    const Take& in = *md->take;
    if (op == AE_COPY) { editTake(in, op, from, to, clipboard); return id; }
    EffectSpec fx;
    if (op == AE_EFFECT) {
        const Json& e = opts["effect"];
        const int t = std::clamp(int(opts["track"].integer(0)), 0, numTracks - 1);
        if (e["eq"].isObject()) { fx.eq = true; eqFromJson(e["eq"], fx.eqs); }
        else { insertSlotFromJson(e, fx.ins); if (fx.ins.type == INS_OFF) return -1; }
        fx.bpm = doc["bpm"].num(120);
        fx.pos16 = opts["at"].num(0);
        fx.key = int(doc["key"].integer(0));
        fx.scale = doc["scale"].str("MAJOR");
        if (last && t<last->nTracks && last->tracks[size_t(t)].retuned)
            fx.tuning=last->tracks[size_t(t)].tune.data();
        fx.seed = hash32(uint32_t(doc["seed"].integer(1)), uint32_t(t), 0x1A5u); // (as the track's first insert slot plays)
    }
    // (what there is room for, an hour at most)
    const long most = std::min(takeRoom() / 8, long(in.rate) * takeSecsMost);
    const double pasted = op == AE_PASTE && clipboard ? double(clipboard->n) * in.rate / clipboard->rate : 0;
    if (op != AE_CROP && op != AE_CUT && op != AE_STRETCH && double(in.n) + pasted > double(most)) return -1;
    TakePtr clip = clipboard;
    TakePtr out = op == AE_STRETCH ? (most < 1 ? nullptr : stretchTake(in, from, to, opts["by"].num(8), int(std::clamp(opts["window"].num(16384), 1024.0, 65536.0)), most))
                                   : editTake(in, op, from, to, clip, float(opts["gain"].num(0)), op == AE_EFFECT ? &fx : nullptr);
    if (!out) return -1;
    if (op == AE_CUT) clipboard = std::move(clip);
    return addTake(std::move(out), md->name, md->bpm);
}

bool Studio::recordAudio(int t, int in, int out, int count) {
    if (arSink || t < 0 || t >= numTracks || doc["tracks"][size_t(t)]["mode"].integer(0) != MODE_AUDIO) return false;
    const double sr = eng->sampleRate();
    const long parts = std::min(takeRoom() / (Take::partFrames * 8), long(sr * takeSecsMost) / Take::partFrames + 1);
    if (parts < 1) return false;
    arSink = std::make_unique<TakeSink>(int(std::lround(sr)), parts);
    Command c { Command::AudioRec, t, std::max(0, in), out, std::clamp(count, 0, 4) };
    c.sink = arSink.get();
    c.cap = size_t(sr * takeSecsMost);
    eng->command(c);
    return true;
}

void Studio::takeRecorded() {
    size_t frames = 0;
    int t = -1, in = 0;
    if (arSink) arSink->supply();
    if (!eng->audioRecDone(frames, t, in) || !arSink) return;
    const std::unique_ptr<TakeSink> sink = std::move(arSink);
    if (frames == 0 || t < 0 || t >= int(doc["tracks"].size())) return;
    const double bpm = doc["bpm"].num(120);
    takeOnTrack(addTake(sink->take(), doc["tracks"][size_t(t)]["name"].str("TAKE"), bpm), t, in, bpm);
}

void Studio::takeOnTrack(int id, int t, int in, double bpm) {
    if (id < 0) return;
    Json c = Json::object();
    c.set("media", id); c.set("at", double(in) * 16); c.set("lock", eng->audioRecBent() ? 0 : 1); c.set("bpm", bpm); // (under a tempo curve it has no one tempo: free)
    if (const auto p = eng->audioRecPasses(); !p.empty()) { Json l = Json::array(); for (uint32_t f : p) l.push(double(f)); c.set("passes", std::move(l)); } // (round a loop: where each pass after the first begins, 44.11)
    addClip(t, c);
    ++songVer;
    publish();
}

void Studio::addClip(int t, const Json& clip) {
    for (Json* song : { &doc, &ownDoc }) {
        Json* tracks = song->find("tracks");
        if (tracks == nullptr || size_t(t) >= tracks->size()) continue;
        if (Json& tr = tracks->at(size_t(t)); !tr["clips"].isArray()) tr.set("clips", Json::array());
    }
    inBoth({ "tracks", t, "clips" }, [&](Json& clips) { clips.push(clip); });
}

// ---------------------------------------------------------------- THE LOOPER (section 60)
bool Studio::loopAct(int k, const std::string& act) {
    const int a = loopActIndex(act.c_str());
    if (k < 0 || k >= numLoops || a < 0) return false;
    if ((a == LA_REC || a == LA_CYCLE) && !loopBuffers(k)) return false; // (its buffers, the first time it records)
    if (!eng->command({ Command::Loop, k, a })) return false;
    return true;
}

// What a loop leaves free: the song is still to be edited, and an effect put on, while it plays
constexpr size_t loopLeaves = 8 * heap::MB;

bool Studio::loopBuffers(int k, double secs) {
    if (k < 0 || k >= numLoops) return false;
    // (a loop that is to be so many steps long is known before it is recorded; a little over, for a tempo that moves)
    const Json& r = doc["loss"][size_t(k)];
    const int set = r["on"].integer(0) ? r["length"].integer(16) : 0, steps = set > 0 ? set : r["inputSteps"].integer(0);
    const double known = steps > 0 ? steps * 15 / bpmIn(doc["bpm"].num(120)) * 1.1 : 0;
    const auto lend = [&] {
        Command c { Command::Loop, k, LOOP_BUFFERS };
        c.pcm = reinterpret_cast<int16_t*>(loopMem[size_t(k)].get());
        c.cap = size_t(loopCap[k]);
        eng->command(c);
    };
    if (loopGoing[k]) { // (it was on its way back: the looper has it again)
        loopGoing[k] = false;
        lend();
        if (lossMem[size_t(k)]) lendPages(k);
    }
    if (!loopMem[size_t(k)]) {
        // (as long a loop as there is room for: half a minute, or less. secs: one that is to be put back is so long)
        // (a known one: with room for its eight layers of UNDO, which DOUBLE can have instead)
        double most = ONE_THREAD && known > 0 && secs == 0 ? std::min(double(loopSecs), known * loopUndoLayers) : loopSecs;
        const double least = std::max(secs, std::min(4.0, most));
        size_t words = 0;
        long cap = 0;
        for (const double whole = most;; most *= 0.66) {
            const bool small = most < least; // (not even the shortest: the memory is made larger, and it is a whole one again)
            if (small) most = whole;
            cap = long(eng->sampleRate() * most);
            words = Looper::plainBytes(cap) / 8 + 1;
            if (small) { if (heap::more(words * 8 + loopLeaves, words * 8)) break; return lack("loop"); }
            if (heap::fits(words * 8 + (secs > 0 ? 0 : loopLeaves), words * 8)) break;
        }
        loopMem[size_t(k)].reset(new uint64_t[words]());
        loopCap[k] = cap;
        lend();
        lacksNo("loop");
    }
    if (doc["loss"][size_t(k)]["on"].integer(0) && !lossMem[size_t(k)]) {
        lossPages(k, long((secs > 0 ? secs : known) * eng->sampleRate()));
    }
    return true;
}

// The pages a copy of loop k is made on (LOSS), 2 1/2 times the memory of the loop: for LEN frames, or, when nobody knows
// yet how long the loop will be, for as long a one as half of what is free has room for. A loop that turns out longer has
// them made at its length when it closes (syncLoops), and its copy starts the next time round.
void Studio::lossPages(int k, long len) {
    const size_t i = size_t(k);
    long cap = loopCap[k];
    if (len > 0 && ONE_THREAD) cap = std::min(cap, len + 64);
    for (size_t words = 0;; cap = long(double(cap) * 0.66)) {
        if (len == 0 && cap < long(eng->sampleRate())) return; // (when it closes, at its length)
        if (cap < len && heap::more(Looper::pageBytes(len + 64) + 8, Looper::pageBytes(len + 64) + 8)) cap = len + 64;
        if (cap < len) { lack("work", "a copy of loop " + std::to_string(k + 1)); return; } // (the loop itself plays)
        words = Looper::pageBytes(cap) / 8 + 1;
        if (!heap::fits(len > 0 ? words * 8 : words * 16 + loopLeaves, words * 8)) continue;
        lossOld[i] = std::move(lossMem[i]); // (what is being written on, until the looper has the new ones: kept to the next time)
        lossMem[i].reset(new uint64_t[words]());
        break;
    }
    lossCap[k] = cap;
    lendPages(k);
}
void Studio::lendPages(int k) {
    Command c { Command::Loop, k, LOOP_PAGES };
    c.pcm = reinterpret_cast<int16_t*>(lossMem[size_t(k)].get());
    c.cap = size_t(lossCap[k]);
    eng->command(c);
}

// A loop that was cleared gives its memory back, a moment later: asked for first, and freed when the looper says it has
// let go (it has not, if the loop began again meanwhile).
void Studio::loopRest(int k, const LoopStatus& l) {
    const size_t i = size_t(k);
    if (loopGoing[k]) {
        if (!l.ready) { loopMem[i].reset(); lossMem[i].reset(); loopCap[k] = lossCap[k] = lossShort[k] = 0; loopGoing[k] = false; }
        else if (l.state != LP_EMPTY) loopGoing[k] = false;
        return;
    }
    if (!loopMem[i] || !l.ready || l.state != LP_EMPTY || l.pend >= 0 || l.canUndo || l.canRedo) return;
    loopGoing[k] = true;
    eng->command({ Command::Loop, k, LOOP_BUFFERS });
}

// ---- (61.5) the loops saved with the song. A loop whose frames settled (playing or stopped, no UNDO swapping) since
// its take was written: written again, under the same id, so the song (and its history) keeps pointing at it
void Studio::Passes::write(Json& o) const {
    if (!count) return;
    o.set("firstMedia", first); o.set("latestMedia", latest);
    o.set("passCount", count); o.set("passPhase", phase);
}

// Checkpoint a stable comparison once, never on every turn of a short loop.
// Explicit file saves can also capture the most recent completed generation.
void Studio::syncPasses(int k, const LoopStatus& l, bool saving) {
    auto& p = passes[k];
    if (!l.generation || !loopMedia[k]) { p = {}; return; }
    if (l.state != LP_PLAY && l.state != LP_STOP) return;
    const auto& route = doc["loss"][size_t(k)];
    if (!route["on"].integer(0)) { p = {}; return; }
    if (p.loading && unsigned(p.count) == l.generation) {
        p.loading = false;
        p.revision = l.copyRevision;
    }
    if (p.revision == l.copyRevision && p.count && !p.full) {
        if (saving || l.state == LP_STOP) p.phase = l.lfoPhase;
        return;
    }
    if (!saving && ((l.state == LP_PLAY && route["copy"].integer(0) == 2) ||
                    (p.full && p.revision == l.copyRevision))) return;
    const Media* dry = med.find(loopMedia[k]);
    if (!dry || !dry->take) return;
    const TakePtr dryTake = dry->take;
    const double bpm = dry->bpm;
    const int count = int(std::min(l.generation, 0x7fffffffu));
    if (dryTake->bytes() * (count == 1 ? 1 : 2) > takeRoom()) { p.full = true; p.revision = l.copyRevision; return; }
    std::vector<float> x;
    auto take = [&](bool first) {
        Media m;
        if (!eng->lossCopy(k, l.copyRevision, first, x)) return m;
        m.name = "LOOP " + std::to_string(k+1) + (first ? " FIRST" : " LATEST");
        m.bpm = bpm;
        m.take = makeTake(x.data(), x.size()/2, 2, eng->sampleRate());
        return m;
    };
    // A reset changes the revision without adding a generation. Only reuse
    // First when the two counters advanced together since the last save.
    const bool reuse = p.count && !p.full && p.count < count &&
        l.copyRevision - p.revision == unsigned(count - p.count) && med.find(p.first);
    Media first = reuse ? Media{} : take(true), latest;
    if (count > 1) latest = take(false);
    if ((!reuse && !first.take) || (count > 1 && !latest.take)) return;
    const int a = reuse ? p.first : med.add(std::move(first));
    const int b = count == 1 ? a : med.add(std::move(latest));
    p = {a, b, count, l.copyRevision, l.lfoPhase};
    ++mediaVer;
}

void Studio::syncLoops(bool saving) {
    if (eng->status().loopSong != loopSong) return;
    const unsigned done = eng->loopLoads.load(std::memory_order_acquire);
    loopLoading.erase(std::remove_if(loopLoading.begin(), loopLoading.end(), [&](const LoopLoad& l) { return int(done - l.seq) >= 0; }), loopLoading.end());
    const auto& st = eng->status();
    const double sr = eng->sampleRate();
    for (int k = 0; k < numLoops; ++k) {
        const LoopStatus& l = st.loops[k];
        lossOld[size_t(k)].reset();
        loopRest(k, l);
        if ((l.state == LP_PLAY || l.state == LP_STOP) && l.frames > lossCap[k] && l.frames != lossShort[k] && doc["loss"][size_t(k)]["on"].integer(0)) { lossShort[k] = l.frames; lossPages(k, l.frames); }
        if (std::any_of(loopLoading.begin(), loopLoading.end(), [&](const LoopLoad& ld) { return ld.k == k; })) continue; // (one going in)
        if (l.ver == loopVer[k]) { syncPasses(k, l, saving); continue; }
        if (l.ver == failedLoopVer[k] && !saving && l.state != LP_EMPTY) continue;
        passes[k] = {};
        if (l.state == LP_EMPTY) { loopMedia[k] = 0; loopVer[k] = l.ver; continue; }
        if (l.state != LP_PLAY && l.state != LP_STOP) continue; // (recording, overdubbing: when it settles)
        std::vector<float> x;
        double steps = 0;
        if (!eng->loopCopy(k, x, steps) || steps <= 0 || x.size() < 4) continue;
        const Media* old = loopMedia[k] > 0 ? med.find(loopMedia[k]) : nullptr;
        TakePtr take = long(x.size()) * 4 > takeRoom() + (old != nullptr ? old->bytes() : 0) ? nullptr : makeTake(x.data(), x.size() / 2, 2, sr);
        if (!take) {
            failedLoopVer[k] = l.ver;
            passes[k].full = true;
            continue;
        }
        failedLoopVer[k] = 0;
        Media m;
        m.name = "LOOP " + std::to_string(k + 1);
        m.bpm = bpmIn(steps / 4 * 60 / (double(x.size() / 2) / sr));
        m.take = std::move(take);
        loopVer[k] = l.ver;
        if (old != nullptr) { m.id = loopMedia[k]; med.put(std::move(m)); }
        else loopMedia[k] = med.add(std::move(m));
        syncPasses(k, l, saving);
        ++mediaVer;
    }
}

// song.loops as the engine has them: {k, media, steps, at, level, fade, track, stop}
Json Studio::loopsJson() const {
    if (eng->status().loopSong != loopSong) return doc["loops"].isArray() ? doc["loops"] : Json::array();
    Json out = Json::array();
    const auto& st = eng->status();
    for (int k = 0; k < numLoops; ++k) {
        const LoopStatus& l = st.loops[k];
        if (loopMedia[k] <= 0 || med.find(loopMedia[k]) == nullptr) continue;
        if (l.state == LP_EMPTY || l.steps <= 0) { // (going in: the song's entry as it is)
            for (const auto& e : doc["loops"].items()) if (e.isObject() && e["k"].integer(-1) == k && e["media"].integer(-1) == loopMedia[k]) out.push(e);
            continue;
        }
        Json o = Json::object();
        o.set("k", k); o.set("media", loopMedia[k]); o.set("steps", l.steps); o.set("at", l.at);
        o.set("level", std::round(l.level * 100)); o.set("fade", std::round(l.fade * 100)); o.set("track", l.track);
        o.set("stop", l.state == LP_STOP ? 1 : 0);
        passes[k].write(o);
        out.push(std::move(o));
    }
    return out;
}

std::set<int> Studio::loopTakes() const {
    std::set<int> ids;
    for (int m : loopMedia) if (m > 0) ids.insert(m);
    for (const auto& p : passes) if (p.count) { ids.insert(p.first); ids.insert(p.latest); }
    return ids;
}

namespace {
const Json* loopEntry(const Json& song, int k) {
    if (!song.isObject()) return nullptr;
    for (const auto& e : song["loops"].items()) if (e.isObject() && e["k"].integer(-1) == k) return &e;
    return nullptr;
}
} // namespace

// the song's loops into the engine: one whose take it does not have, loaded (at the engine's rate); one the song had and
// no longer has (another song, an undo), cleared. A loop the song never had (being recorded) is left alone
void Studio::loopsFromSong(const Json& old) {
    for (int k = 0; k < numLoops; ++k) {
        const Json* ne = loopEntry(doc, k);
        const Json* oe = loopEntry(old, k);
        if (ne == nullptr) {
            if (oe != nullptr && loopMedia[k] > 0 && (*oe)["media"].integer(-1) == loopMedia[k]) { eng->command({ Command::Loop, k, LA_CLEAR }); loopMedia[k] = 0; passes[k] = {}; }
            continue;
        }
        const Json& e = *ne;
        auto set = [&](int what, const char* key, double def, double scale, bool always) {
            if (!always && oe != nullptr && std::fabs((*oe)[key].num(def) - e[key].num(def)) < 1e-9) return;
            Command c { Command::Loop, k, what };
            if (what == LOOP_TRACK) c.c = std::clamp(int(e[key].integer(-1)), -1, numTracks - 1);
            else c.x = float(e[key].num(def) * scale);
            eng->command(c);
        };
        const int id = int(e["media"].integer(0));
        const bool load = id > 0 && id != loopMedia[k];
        if (load) {
            const Media* md = med.find(id);
            const double steps = e["steps"].num(0);
            if (md == nullptr || !md->take || md->take->n < 2 || steps < 1 || !haveTake(id)) continue;
            const double sr = eng->sampleRate();
            // (the looper keeps its loops in 16 bits: these are its own frames back, bit for bit, at the rate they were made)
            auto frames16 = [&](const Media& m) {
                const std::vector<float> x = takeFrames(m.take, int(std::lround(sr)), size_t(sr * loopSecs));
                std::vector<int16_t> o(x.size());
                for (size_t i = 0; i < x.size(); ++i) o[i] = int16_t(std::lround(std::clamp(x[i], -1.f, 1.f) * 32767));
                return o;
            };
            LoopLoad ld;
            ld.seq = ++loopLoadSeq;
            ld.k = k;
            ld.pcm = std::make_unique<std::vector<int16_t>>(frames16(*md));
            ld.at = std::make_unique<float[]>(1);
            ld.at[0] = float(e["at"].num(0));
            if (ld.pcm->size() < 4) continue;
            if (!loopBuffers(k, double(ld.pcm->size() / 2) / sr)) continue;
            Command c { Command::Loop, k, LOOP_LOAD };
            c.pcm = ld.pcm->data();
            c.cap = ld.pcm->size() / 2;
            c.x = float(steps);
            c.d = e["stop"].integer(0) != 0 ? 1 : 0;
            c.u = 0x80000000u | ld.seq; // (its version: what the take holds, so it is not written again)
            c.buf = ld.at.get();
            passes[k] = {};
            const int count = e["passCount"].integer(0);
            const int first = e["firstMedia"].integer(0), latest = e["latestMedia"].integer(0);
            if (count > 0 && first > 0 && latest > 0 && doc["loss"][size_t(k)]["on"].integer(0)) {
                auto read = [&](int key) {
                    const Media* m = med.find(key);
                    if (!m || !m->take) return std::vector<int16_t>{};
                    auto o = frames16(*m);
                    // (made at another rate than the loop itself, it may round to a frame more or less: complete it from its start)
                    const size_t want = ld.pcm->size(), got = o.size();
                    if (got < 4 || got > want + 4 || want > got + 4) return std::vector<int16_t>{};
                    o.resize(want);
                    for (size_t i = got; i < want; ++i) o[i] = o[i - got];
                    return o;
                };
                auto r = std::make_unique<LossRecall>();
                r->first = read(first);
                if (count > 1) r->latest = read(latest);
                if (r->first.size() == ld.pcm->size() && (count == 1 || r->latest.size() == ld.pcm->size())) {
                    r->generation = unsigned(count);
                    r->phase = std::clamp(e["passPhase"].num(0), 0., 1.);
                    r->measure(*ld.pcm);
                    passes[k] = {first, latest, count, 0, r->phase, true};
                    c.recall = r.get();
                    ld.recall = std::move(r);
                }
            }
            eng->command(c);
            loopVer[k] = c.u;
            loopMedia[k] = id;
            loopLoading.push_back(std::move(ld));
        }
        set(LOOP_LEVEL, "level", 100, 0.01, load);
        set(LOOP_FADE, "fade", 100, 0.01, load);
        set(LOOP_TRACK, "track", -1, 1, load);
    }
}

int Studio::keepLoop(int k, int t, int bar) {
    if (eng->status().loopSong != loopSong) return -1;
    if (t < 0 || t >= int(doc["tracks"].size()) || doc["tracks"][size_t(t)]["mode"].integer(0) != MODE_AUDIO) return -1;
    std::vector<float> x;
    double steps = 0;
    if (!eng->loopCopy(k, x, steps, true) || steps <= 0) return -1;
    const size_t frames = x.size() / 2;
    const double sr = eng->sampleRate(), bpm = bpmIn(steps / 4 * 60 / (double(frames) / sr)); // (the tempo its bars were played at)
    const int id = addTake(long(frames) * 8 > takeRoom() ? nullptr : makeTake(x.data(), frames, 2, sr), "LOOP " + std::to_string(k + 1), bpm);
    if (id < 0) return -1;
    if (doc["tracks"][size_t(t)]["clips"].size() >= 256) return -1;
    Json c = Json::object();
    c.set("media", id); c.set("at", double(std::max(0, bar)) * 16); c.set("lock", 1); c.set("bpm", bpm);
    addClip(t, c);
    ++songVer;
    publish();
    return id;
}

// ---------------------------------------------------------------- RESAMPLE TO CUBE (roadmap 14.9, section 46)
namespace {
// Z: the moments after the note starts that each frame is read at (tools/make_cube.py's TIMES)
constexpr double cubeTimes[8] = { 0.004, 0.025, 0.07, 0.16, 0.35, 0.7, 1.4, 2.8 };
constexpr double cubeRate = 48000, cubeSecs = 3.0;
constexpr int cubePts = 1024, cubeCells = 32; // (8 keys x 4 velocities; each read at the 8 moments)
double etHz(double n) { return 440 * s88m::pow(2.0, (n - 69) / 12); }
} // namespace

// X: the preset routes KEY to TABLE X at 29 over a point of 64, so a key k sits at X = 64 + 127 x 0.29 x (k - 60) / 24;
// frame x of 8 is at X = 127 x / 7: its key is that solved for k (18, 30, 42, 53, 65, 77, 89, 101)
int Studio::cubeKey(int x) { return int(std::lround(60 + (x * 127.0 / 7 - 64) / (127.0 * 0.29 / 24))); }

struct Studio::CubeJob {
    std::unique_ptr<Engine> e;
    std::string name;
    int cell = 0, slice = 0;
    double fundamental = 0;
    size_t at = 0;
    bool sounding = false;
    std::vector<float> buf;                 // the note being read: mono, cubeSecs at cubeRate
    std::vector<std::vector<float>> frames; // x + 8 (y + 4 z)
};

Studio::~Studio() = default; // (here: the job's type complete)
int Studio::cubing() const { return cubeJob ? cubeJob->cell : -1; }

bool Studio::startCube(int t, const std::string& name) {
    if (cubeJob || t < 0 || t >= int(doc["tracks"].size())) return false;
    const Json& tr = doc["tracks"][size_t(t)];
    const int md = int(tr["mode"].integer(0));
    if (md != MODE_POLY && md != MODE_MONO) return false;
    // a song of that track alone, dry (no sends, no master colour): the sound itself
    Json one = tr;
    one.set("level", 100); one.set("pan", 0); one.set("mute", 0); one.set("solo", 0);
    Json s = Json::object();
    s.set("v", doc["v"].integer(songFormat)); s.set("bpm", doc["bpm"].num(120));
    Json ts = Json::array(); ts.push(one); s.set("tracks", ts);
    s.set("buses", Json::array());
    Json mach = Json::object(); mach.set("dac", "CLEAN"); s.set("machine", mach);
    s.set("master", 80);
    Json mix = Json::object(); mix.set("glue", 0); mix.set("tape", 0); mix.set("limiter", 0); mix.set("monoBass", 0); s.set("mix", mix);
    if (doc["tables"].isArray()) s.set("tables", doc["tables"]);
    if (doc["cubes"].isArray()) s.set("cubes", doc["cubes"]);
    if (!heap::more(8 * heap::MB, heap::MB)) return lack("work", "a cube of this track");
    auto job = std::make_unique<CubeJob>();
    job->e = std::make_unique<Engine>();
    job->e->prepare(cubeRate, 256);
    auto snap = std::make_unique<Snapshot>();
    snap->song = std::move(*std::unique_ptr<Song>(new Song(songFromJson(s)))); // (a big thing for a small stack)
    snap->bank = bnk;
    addCubes(snap->song, unloaded());
    lookUp(*snap);
    if ((lacked = waiting())) return false; // (its sounds are on their way: asked again when they are in)
    job->e->setSnapshot(std::move(snap));
    job->name = name.empty() ? tr["name"].str("TRACK") : name;
    job->frames.assign(size_t(cubeCells * 8), {});
    job->buf.assign(size_t(cubeSecs * cubeRate), 0.f);
    cubeJob = std::move(job);
    cubeLast = 0;
    return true;
}

void Studio::cancelCube() { cubeJob.reset(); }

void Studio::stepCube() {
    CubeJob& j = *cubeJob;
    const auto t0 = std::chrono::steady_clock::now();
#ifdef __EMSCRIPTEN__
    const auto budget = std::chrono::microseconds(1000); // (in the browser this runs between the worklet's blocks)
#else
    const auto budget = std::chrono::microseconds(4000);
#endif
    float L[256], R[256];
    while (j.cell < cubeCells) {
        const int x = j.cell % 8, y = j.cell / 8, key = cubeKey(x);
        if (j.slice) {
            const int z = j.slice - 1;
            j.frames[size_t(x + 8 * (y + 4 * z))] = cubeFrame(j.buf.data(), j.buf.size(), cubeRate, j.fundamental, cubeTimes[z], cubePts);
            if (++j.slice > 8) { j.slice = 0; ++j.cell; }
            return;
        }
        if (j.sounding && j.at >= j.buf.size()) { // a note heard whole: read (a slice of its own)
            j.e->noteOff(0, key);
            j.sounding = false;
            // its pitch measured where it has settled (a sound with none: the key's own)
            const double et = etHz(key), from = 0.3 * cubeRate;
            double f0 = pitchOf(j.buf.data() + size_t(from), size_t(cubeRate), cubeRate, et);
            if (!(f0 > 0) || std::fabs(s88m::log2(f0 / et)) > 0.5) f0 = et;
            j.fundamental = f0;
            j.slice = 1;
            return;
        }
        if (!j.sounding) { // (the voices before let go and rung out, then the next note)
            j.e->allOff();
            for (int b = 0; b < 8; ++b) j.e->process(L, R, nullptr, 256);
            j.e->noteOn(0, key, cubeVels[y]);
            j.sounding = true;
            j.at = 0;
        }
        const size_t n = std::min<size_t>(256, j.buf.size() - j.at);
        j.e->process(L, R, nullptr, int(n));
        for (size_t i = 0; i < n; ++i) j.buf[j.at + i] = 0.5f * (L[i] + R[i]);
        j.at += n;
        if (j.at >= j.buf.size() || std::chrono::steady_clock::now() - t0 > budget) return; // (a slice: the rest next time)
    }
    Media m;
    m.kind = MEDIA_CUBE;
    m.name = j.name.substr(0, 16);
    m.pts = cubePts;
    m.dims[0] = 8; m.dims[1] = 4; m.dims[2] = 8;
    m.cube = std::make_shared<const std::vector<int16_t>>(cubePcm(j.frames));
    cubeJob.reset();
    if (m.bytes() > cubeRoom()) { cubeLast = -1; return; } // (no room where cubes go)
    cubeLast = med.add(std::move(m));
    ++mediaVer;
}

int Studio::cubeFromTake(int id, long from, long to, const std::string& name) {
    const Media* md = med.find(id);
    if (md == nullptr || !md->take) return -1;
    const long N = md->frames();
    from = std::clamp(from, 0L, N); to = to <= from ? N : std::clamp(to, from, N);
    const int rate = md->take->rate;
    to = std::min(to, from + 10L * rate); // (its moments are in the first three seconds)
    const size_t n = size_t(to - from);
    if (n < size_t(rate / 20)) return -1; // (a twentieth of a second at least)
    std::vector<float> mono(n);
    for (size_t i = 0; i < n; ++i) mono[i] = 0.5f * (md->take->at(from + long(i), 0) + md->take->at(from + long(i), 1));
    const size_t skip = std::min(n / 4, size_t(rate / 10)); // (past the attack, where it has a pitch)
    const double f0 = pitchOf(mono.data() + skip, n - skip, rate, 0);
    if (!(f0 > 0)) return -1;
    // its moments: the 8 of make_cube.py squeezed into the region when it is shorter than 2.8 s and four periods
    const double dur = double(n) / rate, k = std::min(1.0, std::max(0.0, dur - 4 / f0 - 0.005) / cubeTimes[7]);
    std::vector<std::vector<float>> frames(size_t(cubeCells * 8));
    for (int z = 0; z < 8; ++z)
        for (int y = 0; y < 4; ++y) {
            const std::vector<float> f = cubeFrame(mono.data(), n, rate, f0, cubeTimes[z] * k, cubePts, 1 - cubeVels[y] / 127.0);
            for (int x = 0; x < 8; ++x) frames[size_t(x + 8 * (y + 4 * z))] = f;
        }
    Media m;
    m.kind = MEDIA_CUBE;
    m.name = (name.empty() ? md->name : name).substr(0, 16);
    m.pts = cubePts;
    m.dims[0] = 8; m.dims[1] = 4; m.dims[2] = 8;
    m.cube = std::make_shared<const std::vector<int16_t>>(cubePcm(frames));
    if (m.bytes() > cubeRoom()) return -1;
    const int nid = med.add(std::move(m));
    ++mediaVer;
    return nid;
}

Json Studio::cubeStatus() const {
    Json r = Json::object();
    r.set("state", cubeJob ? 1 : 0);
    r.set("done", cubeJob ? cubeJob->cell : 0);
    r.set("of", cubeCells);
    r.set("id", cubeLast);
    return r;
}

void Studio::addCubes(Song& s, const std::set<int>& out) {
    for (auto it = cubeSets.begin(); it != cubeSets.end();) { // (one that the song has no more: its waves are megabytes, and quickly made again)
        bool has = false;
        for (const auto& c : doc["cubes"].items()) has = has || int(c["media"].integer(-1)) == it->first;
        it = has ? std::next(it) : cubeSets.erase(it);
    }
    for (const auto& c : doc["cubes"].items()) {
        const int id = int(c["media"].integer(-1));
        const Media* md = med.find(id);
        if (md == nullptr || md->kind != MEDIA_CUBE || out.count(id)) continue;
        auto it = cubeSets.find(id);
        if (it == cubeSets.end()) it = cubeSets.emplace(id, cubeSet(*md, md->name)).first;
        if (it->second.frames <= 0) continue;
        WaveSet w = it->second;
        w.name = c["name"].str(md->name);
        s.tables.push_back(std::move(w));
    }
}

// song.limits as they stand, what is used of each, and the presets. A limit left out is free
Json Studio::limitsJson() const {
    const auto& s = eng->status();
    const Json now = limitsClean(doc["limits"]);
    Json r = Json::object(), use = Json::object(), presets = Json::array(), silent = Json::array(), over = Json::array();
    r.set("limits", now);
    const MemoryTally m = memory();
    const int tracks = int(doc["tracks"].size()), most = now["tracks"].integer(0);
    int slotsUsed = 0; // the last operator any patch of the song has
    auto count = [&](const Json& p) { const Json& o = p["ops"]; for (int k = 0; k < std::min(numOps, int(o.size())); ++k) if (o[size_t(k)].isObject() && o[size_t(k)]["type"].str("OFF") != "OFF") slotsUsed = std::max(slotsUsed, k + 1); };
    for (const auto& tj : doc["tracks"].items()) {
        count(tj["patch"]);
        for (const auto& k : tj["kit"].items()) count(k);
        for (const auto& q : tj["sounds"].items()) { count(q["patch"]); for (const auto& k : q["kit"].items()) count(k); }
    }
    const double used[numLimitFields] = { double(tracks), double(s.voices), double(s.slots), double(slotsUsed), double(s.dspLoad), eng->sampleRate(), 24, double((m.used[MEM_RAM] + 1023) >> 10) };
    const double free[numLimitFields] = { double(numTracks), double(2 * numTracks * numVoices), double(operatorsFree), double(numOps), double(effectsFree), eng->sampleRate(), 24, double(memoryFree >> 10) };
    for (int i = 0; i < numLimitFields; ++i) {
        const LimitField& f = LIMIT_FIELDS[i];
        const bool set = now.has(f.key), quality = f.at == &Limits::rate || f.at == &Limits::bits; // (the rate and the bits: what is heard, not a sum)
        const double limit = set ? now[f.key].num(0) : 0;
        Json u = Json::object();
        u.set("used", quality && set ? std::min(limit, used[i]) : used[i]); u.set("limit", limit); u.set("most", free[i]); u.set("unit", f.unit);
        use.set(f.key, std::move(u));
        if (set && !quality && used[i] > limit) over.push(f.key);
    }
    for (int t = most; most > 0 && t < tracks; ++t) silent.push(t);
    r.set("use", use);
    r.set("over", over);              // what the song has more of than its limit
    r.set("silent", silent);          // the tracks past the limit
    r.set("bypassed", s.dspBypassed); // the inserts that did not fit
    Json lost = Json::array(); for (int id : unloaded()) lost.push(id);
    r.set("unloaded", lost);          // the takes and cubes that did not fit
    for (int i = 0; i < numLimitPresets; ++i) {
        Json p = Json::object();
        p.set("name", LIMIT_PRESETS[i].name); p.set("about", LIMIT_PRESETS[i].about); p.set("limits", Json::parse(LIMIT_PRESETS[i].json));
        presets.push(std::move(p));
    }
    r.set("presets", presets);
    return r;
}

// a preset's name (the whole of it), or an object: each limit it names set, 0 or null freeing it, the rest left
bool Studio::setLimits(const Json& what) {
    if (!doc.isObject()) return false;
    Json to;
    if (what.isString()) {
        const LimitPreset* p = limitPreset(what.str(""));
        if (p == nullptr) return false;
        to = Json::parse(p->json);
    } else if (what.isObject()) {
        to = limitsClean(doc["limits"]);
        for (const auto& f : LIMIT_FIELDS) if (what.has(f.key)) to.set(f.key, what[f.key].isNumber() ? what[f.key] : Json(0));
        if (what.has("converter")) to.set("converter", what["converter"].isString() ? what["converter"] : Json(0));
    } else return false;
    doc.set("limits", limitsClean(to));
    ++songVer;
    publish();
    return true;
}

Json Studio::budgetJson() const {
    Json r = Json::object();
    const auto& s = eng->status();
    r.set("limits", limitsJson());
    // (the pool of the song as it is: the engine's own takes it at its next block)
    const int lim = limitsFromJson(doc["limits"]).operators;
    const int ov = eng->poolOverride.load(std::memory_order_relaxed);
    r.set("pool", ov > 0 ? ov : lim > 0 ? lim : operatorsFree);
    r.set("slots", s.slots);
    Json c = Json::object();
    for (int k = 0; k < OP_TYPE_COUNT; ++k) c.set(OP_TYPE_NAMES[k], OP_COST[k]);
    r.set("costs", c);
    const MemoryTally m = memory();
    r.set("rom", double(m.size[MEM_ROM]));
    r.set("romUsed", double(m.used[MEM_ROM]));
    r.set("ram", double(m.size[MEM_RAM]));
    r.set("ramUsed", double(m.used[MEM_RAM]));
    Json k = Json::object();
    static const char* const KIND[MK_KINDS] = { "library", "tablesRom", "userSamples", "tablesDrawn", "cubes" };
    for (int i = 0; i < MK_KINDS; ++i) k.set(KIND[i], double(m.kind[i]));
    r.set("kinds", k);
    // ---- the MEMORY page (roadmap 14.6, section 45): what is where, item by item
    static const char* const STORE[MEM_STORES] = { "rom", "ram" };
    Json items = Json::array();
    auto item = [&](MemKind kd, const std::string& name, long bytes) {
        Json it = Json::object();
        it.set("kind", KIND[kd]); it.set("name", name); it.set("bytes", double(bytes));
        it.set("store", STORE[memStoreOf(kd)]);
        items.push(std::move(it));
    };
    for (const auto& sm : bnk.samples) if (sm.user) item(MK_USER_SAMPLES, sm.name, long(sm.length()) * (sm.right ? 4 : 2));
    for (const auto& t : doc["tables"].items()) if (t["frames"].size() > 0) item(MK_TABLES_DRAWN, t["name"].str("TABLE"), long(t["frames"].size()) * 256);
    const std::set<int> out = unloaded();
    Json gone = Json::array();
    for (int id : mediaOfSong(doc)) if (const Media* md = med.find(id); md != nullptr && md->kind == MEDIA_CUBE) {
        item(MK_CUBES, md->name, md->bytes());
        if (out.count(id)) { Json g = Json::object(); g.set("id", id); g.set("name", md->name); g.set("bytes", double(md->bytes())); gone.push(std::move(g)); }
    }
    r.set("items", items);
    { Json tk = Json::object(); const double room = double(takeRoom()); tk.set("used", double(takesUsed())); tk.set("room", room); r.set("takes", tk); } // (the takes: a room of their own, 44.12)
    r.set("unloaded", gone);
    // the ROM cards (section 41) in their slots: each its own memory; used when a sound of the song reads it (noteCardsUsed)
    const std::set<std::string>& used = cardsUsed;
    std::map<std::string, Json> cards;
    auto card = [&](const std::string& nm) -> Json& {
        auto it = cards.find(nm);
        if (it == cards.end()) {
            Json c0 = Json::object();
            c0.set("name", nm); c0.set("bytes", 0.0); c0.set("sets", 0); c0.set("samples", 0); c0.set("used", used.count(nm) > 0);
            it = cards.emplace(nm, std::move(c0)).first;
        }
        return it->second;
    };
    std::set<std::pair<const void*, long>> seen;
    for (const auto& sm : bnk.samples) if (!sm.card.empty()) {
        Json& c0 = card(sm.card);
        c0.set("samples", c0["samples"].integer(0) + 1);
        if (sm.length() > 0 && seen.insert({ sm.data.get(), sm.at }).second) c0.set("bytes", c0["bytes"].num(0) + double(sm.length()) * sm.stored);
    }
    if (bnk.tables) for (const auto& w : bnk.tables->sets) if (!w.card.empty()) {
        Json& c0 = card(w.card);
        c0.set("sets", c0["sets"].integer(0) + 1);
        c0.set("bytes", c0["bytes"].num(0) + double(w.frames) * double(w.pts) * 2);
    }
    Json cj = Json::array();
    for (auto& kv : cards) cj.push(std::move(kv.second));
    r.set("cards", cj);
    return r;
}

} // namespace s88
