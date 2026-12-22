#include "Studio.h"
#include "Words.h"
#include "Mangles.h"
#include <algorithm>
#include <chrono>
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
    return ok;
}

bool Studio::loadTables(const std::string& json, const uint8_t* wav, size_t size) {
    const bool ok = bnk.loadTables(json, wav, size);
    publish();
    return ok;
}

void Studio::prepare(double sampleRate, int maxBlock) {
    eng->prepare(sampleRate, maxBlock);
    publish();
    // (61.5) the engine's loops emptied: the song's back, at the engine's rate now
    for (int& m : loopMedia) m = 0;
    for (auto& p : passes) p = {};
    loopsFromSong(Json());
}

void Studio::publish(bool atBar) {
    if (!doc.isObject()) return;
    auto s = std::make_unique<Snapshot>();
    s->atBar = atBar;
    s->song = songFromJson(doc);
    last = std::make_unique<Song>(s->song);
    s->bank = bnk;
    const std::set<int> out = unloaded();
    addCubes(s->song, out); // (14.9: the song's cubes, before the operators look their tables up)
    resolveTables(s->song, s->bank.tables.get());
    applySampleLoops(s->song, s->bank);
    resolveSamples(s->song, s->bank);
    resolveAudio(s->song, med, &out); // (section 44: what does not fit plays nothing)
    noteCardsUsed(s->song);
    eng->setSnapshot(std::move(s));
    eng->collectGarbage();
}

// The ROM cards (section 41) a sound of the song reads, from the song as resolved for the engine: worked out here, as
// the song changes, so the budget (asked for every second, in the browser on the audio thread) need not read the whole
// song again (it did, 6 to 9 ms a time: a click a second)
void Studio::noteCardsUsed(const Song& sg) {
    cardsUsed.clear();
    auto patch = [&](const Patch& pa) {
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
    return -1;
}

bool parseMixEdit(const Json& path, const Json& val, Command& outCmd) {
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
    if (p0 == "mix" && n == 2) {
        const auto key = path[size_t(1)].str("");
        if (key == "consoleDrive") return make(MIX_CONSOLE_DRIVE);
        if (key == "consoleOn") return make(MIX_CONSOLE_ON);
        if (key == "gain") return make(MIX_GAIN);
        if (key == "monoBass") return make(MIX_MONO_BASS);
        if (key == "monoHz") return make(MIX_MONO_HZ);
        if (key == "comp") return make(MIX_COMP);
        if (key == "glue") return make(MIX_GLUE);
        if (key == "tape") return make(MIX_TAPE);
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
            if (p2 == "mute") return make(MIX_TRK_MUTE, t);
            if (p2 == "solo") return make(MIX_TRK_SOLO, t);
            if (p2 == "phase") return make(MIX_TRK_PHASE, t);
            if (p2 == "vecOn") return make(MIX_TRK_VEC_ON, t);
            if (p2 == "vecX") return make(MIX_TRK_VEC_X, t);
            if (p2 == "vecY") return make(MIX_TRK_VEC_Y, t);
            if (p2 == "vecOrbit") return make(MIX_TRK_VEC_ORBIT, t);
        } else if (n == 4 && p2 == "sends" && path[size_t(3)].isNumber()) {
            const int s = path[size_t(3)].integer(-1);
            if (s >= 0 && s < numFx) return make(MIX_TRK_SEND, t, s);
        } else if (n == 4 && p2 == "eq" && path[size_t(3)].isString()) {
            const int ei = eqFieldIndex(path[size_t(3)].str(""));
            if (ei >= 0) return make(MIX_TRK_EQ, t, ei);
        } else if (n == 5 && p2 == "inserts" && path[size_t(3)].isNumber()) {
            const int k = path[size_t(3)].integer(-1);
            const std::string p4 = path[size_t(4)].str("");
            if (k >= 0 && k < maxInserts) {
                if (p4 == "mix") return make(MIX_TRK_INS_MIX, t, k);
                if (p4 == "on") return make(MIX_TRK_INS_ON, t, k);
            }
        } else if (n == 6 && p2 == "inserts" && path[size_t(3)].isNumber() && path[size_t(4)].str("") == "p" && path[size_t(5)].isNumber()) {
            const int k = path[size_t(3)].integer(-1), pi = path[size_t(5)].integer(-1);
            if (k >= 0 && k < maxInserts && pi >= 0 && pi < 16) return make(MIX_TRK_INS_P, t, k, pi);
        }
        return false;
    }
    if (p0 == "groups" && n >= 3 && path[size_t(1)].isNumber()) {
        const int g = path[size_t(1)].integer(-1);
        if (g < 0 || g >= numGroups) return false;
        const std::string p2 = path[size_t(2)].str("");
        if (n == 3) {
            if (p2 == "level") return make(MIX_GRP_LEVEL, g);
            if (p2 == "pan") return make(MIX_GRP_PAN, g);
            if (p2 == "fbLoop") return make(MIX_GRP_FBLOOP, g);
            if (p2 == "mute") return make(MIX_GRP_MUTE, g);
            if (p2 == "solo") return make(MIX_GRP_SOLO, g);
        } else if (n == 4 && p2 == "sends" && path[size_t(3)].isNumber()) {
            const int s = path[size_t(3)].integer(-1);
            if (s >= 0 && s < numFx) return make(MIX_GRP_SEND, g, s);
        } else if (n == 5 && p2 == "inserts" && path[size_t(3)].isNumber()) {
            const int k = path[size_t(3)].integer(-1);
            const std::string p4 = path[size_t(4)].str("");
            if (k >= 0 && k < maxInserts) {
                if (p4 == "mix") return make(MIX_GRP_INS_MIX, g, k);
                if (p4 == "on") return make(MIX_GRP_INS_ON, g, k);
            }
        } else if (n == 6 && p2 == "inserts" && path[size_t(3)].isNumber() && path[size_t(4)].str("") == "p" && path[size_t(5)].isNumber()) {
            const int k = path[size_t(3)].integer(-1), pi = path[size_t(5)].integer(-1);
            if (k >= 0 && k < maxInserts && pi >= 0 && pi < 16) return make(MIX_GRP_INS_P, g, k, pi);
        }
        return false;
    }
    if (p0 == "fx" && n >= 3 && path[size_t(1)].isNumber()) {
        const int k = path[size_t(1)].integer(-1);
        if (k < 0 || k >= numFx) return false;
        const std::string p2 = path[size_t(2)].str("");
        if (n == 3) {
            if (p2 == "ret") return make(MIX_FX_RET, k);
            if (p2 == "feed") return make(MIX_FX_FEED, k);
        } else if (n == 4 && p2 == "p" && path[size_t(3)].isNumber()) {
            const int pi = path[size_t(3)].integer(-1);
            if (pi >= 0 && pi < 4) return make(MIX_FX_P, k, pi);
        }
        return false;
    }
    return false;
}
} // namespace

bool Studio::setValues(const Json& edits) {
    if (!doc.isObject() || !edits.isArray()) return false;
    // every path first: there, a value where a value is (no new keys, no new array items)
    std::vector<Json*> at;
    std::vector<int> tracks;
    std::vector<Command> mixCmds;
    bool patchOnly = true, videoOnly = true, mixOnly = true; // (the video, section 43: the VSE-88 in the page reads it, never the engine)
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
        if (j->isObject() || j->isArray()) return false;
        at.push_back(j);
        const bool inPatch = path.size() >= 4 && path[size_t(0)].str("") == "tracks" && path[size_t(1)].isNumber() &&
                             (path[size_t(2)].str("") == "patch" || path[size_t(2)].str("") == "kit");
        if (path[size_t(0)].str("") != "video") videoOnly = false;
        if (mixOnly) {
            Command mc;
            if (parseMixEdit(path, e[size_t(1)], mc)) mixCmds.push_back(mc);
            else mixOnly = false;
        }
        if (!inPatch) patchOnly = false;
        else if (std::find(tracks.begin(), tracks.end(), path[size_t(1)].integer(-1)) == tracks.end()) tracks.push_back(path[size_t(1)].integer(-1));
    }
    if (videoOnly) { // the document kept in step, the engine's song as it is (a VIDEO fader's drag read the song each step)
        for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
        return true;
    }
    if (mixOnly && last != nullptr && !mixCmds.empty()) {
        for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
        for (const Command& mc : mixCmds) {
            applyMixField(*last, mc.a, mc.b, mc.c, mc.d, mc.x);
            eng->command(mc);
            if (onParamFromSong) {
                int pi = -1;
                if (mc.a == MIX_MASTER) pi = P_MASTER;
                else if (mc.a == MIX_TRK_LEVEL) pi = trackParam(mc.b, TP_LEVEL);
                else if (mc.a == MIX_TRK_PAN) pi = trackParam(mc.b, TP_PAN);
                else if (mc.a == MIX_TRK_SEND) pi = trackParam(mc.b, TP_SENDA + mc.c);
                else if (mc.a == MIX_FX_RET) pi = P_RETURN + mc.b;
                else if (mc.a == MIX_GRP_LEVEL) pi = P_GROUP + mc.b * GP_COUNT + GP_LEVEL;
                else if (mc.a == MIX_GRP_PAN) pi = P_GROUP + mc.b * GP_COUNT + GP_PAN;
                else if (mc.a == MIX_GRP_SEND) pi = P_GROUP + mc.b * GP_COUNT + GP_SENDA + mc.c;
                if (pi >= 0) onParamFromSong(pi, paramFromSong(*last, pi));
            }
        }
        return true;
    }
    if (!patchOnly || last == nullptr) { // the whole song again, as setSong
        Json before = doc;
        for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
        Json edited = std::move(doc);
        doc = std::move(before); // (setSong compares the host parameters with the song before)
        return setSong(std::move(edited));
    }
    for (size_t k = 0; k < at.size(); ++k) *at[k] = edits[k][size_t(1)];
    Song s = *last;
    if (!patchesFromJson(s, doc, tracks)) { publish(); return true; }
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
    resolveTables(snap->song, snap->bank.tables.get());
    applySampleLoops(snap->song, snap->bank);
    resolveSamples(snap->song, snap->bank);
    noteCardsUsed(snap->song);
    eng->setSnapshot(std::move(snap));
    eng->collectGarbage();
    return true;
}

bool Studio::setSong(const std::string& json) {
    bool ok = false;
    Json j = Json::parse(json, &ok);
    if (!ok || !j.isObject()) return false;
    return setSong(std::move(j));
}

bool Studio::setSong(Json j) {
    if (!j.isObject() || !j["tracks"].isArray() || j["tracks"].size() < 1) return false;
    // a version 1 song is read as one (songFromJson migrates it each time); the screen migrates its copy (M.loadSong)
    const Json old = std::move(doc);
    doc = std::move(j);
    if (onParamFromSong)
        for (int i = 0; i < numParams; ++i) {
            const float v = paramFromJson(doc, i);
            if (!old.isObject() || std::fabs(v - paramFromJson(old, i)) > 1e-4f) onParamFromSong(i, v);
        }
    publish();
    loopsFromSong(old);
    return true;
}

bool Studio::replaceSong(Json j) {
    if (!j.isObject() || !j["tracks"].isArray() || j["tracks"].size() < 1) return false;
    const Json old = std::move(doc);
    doc = std::move(j);
    if (onParamFromSong)
        for (int i = 0; i < numParams; ++i) {
            const float v = paramFromJson(doc, i);
            if (!old.isObject() || std::fabs(v - paramFromJson(old, i)) > 1e-4f) onParamFromSong(i, v);
        }
    publish(true);
    loopsFromSong(old);
    return true;
}

bool Studio::paramFromHost(int i, float v) {
    if (!doc.isObject() || std::fabs(paramFromJson(doc, i) - v) < 1e-4f) return false;
    paramToJson(doc, i, v); // the engine already has it; this keeps the document (and the screen) in step
    return true;
}

std::string Studio::songJson(bool withRuntime) const {
    if (!withRuntime || !doc.isObject()) return doc.dump();
    Json j = doc;
    const Status s = eng->status();
    if (Json* tr = j.find("tracks"))
        for (size_t t = 0; t < tr->size() && t < size_t(numTracks); ++t) tr->at(t).set("cur", Json(s.cur[t]));
    { Json lp = loopsJson(); if (lp.size() > 0 || j.has("loops")) j.set("loops", std::move(lp)); } // (61.5: the loops as they are)
    return j.dump();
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
    const Song s = songFromJson(doc);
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
    const Song s = songFromJson(doc);
    if (t < 0 || t >= s.nTracks) return out;
    const Track& tr = s.tracks[size_t(t)];
    if (p < 0 || p >= int(tr.patterns.size())) return out;
    const Pattern& P = tr.patterns[size_t(p)];
    const int from = tr.wordsFrom >= 0 && tr.wordsFrom < s.nTracks ? tr.wordsFrom : -1;
    const Track& wt = s.tracks[size_t(from >= 0 ? from : t)];
    std::vector<int> us(P.notes.size(), -1);
    if (from < 0) for (size_t i = 0; i < P.notes.size(); ++i) us[i] = P.notes[i].u;
    else {
        const Status es = eng->status(); // (the pattern the source plays now; stopped: the one it shows)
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
    const std::array<int, 4> key { e.t, e.pat, e.s, e.n };
    if (e.dim >= 0) { if ((gestures.size() < 256 || gestures.count(key)) && e.dim < XD_COUNT) gestures[key][size_t(e.dim)].push_back({ e.at, e.x }); return; } // (written when its note ends)
    if (e.on) gestures.erase(key); // (its first values come after it)
    Json* tracks = doc.find("tracks");
    if (tracks == nullptr || size_t(e.t) >= tracks->size()) return;
    Json* pats = tracks->at(size_t(e.t)).find("patterns");
    if (pats == nullptr || size_t(e.pat) >= pats->size()) return;
    Json* notes = pats->at(size_t(e.pat)).find("notes");
    if (notes == nullptr) notes = &pats->at(size_t(e.pat)).set("notes", Json::array());
    auto& items = notes->items();
    if (e.on) {
        items.erase(std::remove_if(items.begin(), items.end(), [&](const Json& n) { return n["s"].integer(-1) == e.s && n["n"].integer(-1) == e.n; }), items.end());
        Json n = Json::object();
        n.set("s", e.s); n.set("n", e.n); n.set("l", 1); n.set("v", e.v); n.set("p", 100); n.set("c", 0); n.set("r", 1); n.set("o", e.o);
        items.push_back(std::move(n));
    } else {
        for (auto& n : items)
            if (n["s"].integer(-1) == e.s && n["n"].integer(-1) == e.n) {
                n.set("l", e.l);
                if (e.rv != 64 || n.find("rv") != nullptr) n.set("rv", e.rv); // (its release velocity, 64 when absent: section 57.7)
                if (const auto g = gestures.find(key); g != gestures.end()) { const Json x = noteExprJson(g->second.data()); if (!x.isNull()) n.set("x", x); }
            }
        gestures.erase(key);
    }
}

void Studio::idle() {
    eng->collectGarbage();
    // perform ramps: their values into the song and back to the host's controls
    for (int i = 0; i < numPerformTargets; ++i) {
        float v;
        if (!eng->takeParam(i, v)) continue;
        paramToJson(doc, i, v);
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
    { double b = 0; if (eng->looperTempo(b)) { doc.set("bpm", b); ++songVer; publish(); } } // (THE LOOPER: a free loop set the tempo)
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
int Studio::loadCard(const std::string& name, const std::string& json, const uint8_t* data, size_t size) {
    const int n = bnk.loadCard(name, json, data, size);
    if (n > 0) {
        bool ok = false;
        Json meta = Json::parse(json, &ok);
        Json keep = Json::object(); // (what the card says of itself, less its list of samples)
        if (ok && meta.isObject()) for (const auto& kv : meta.members()) if (kv.first != "samples") keep.set(kv.first, kv.second);
        cardMeta[name] = std::move(keep);
    }
    samplesChanged();
    return n;
}

bool Studio::dropCard(const std::string& name) {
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
        std::set<const void*> seen;
        for (const auto& sm : bnk.samples) if (sm.card == kv.first && sm.stored == 1) { ++n; if (sm.data && seen.insert(sm.data.get()).second) bytes += double(sm.length()); }
        c.set("in", n > 0);
        c.set("samples", n);
        c.set("bytes", bytes);
        r.set(kv.first, std::move(c));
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
    const int mode = tr["mode"].integer(0);
    if (mode == 3 || mode == 4) return false; // (a DRUMS track's pads and an AUDIO track's clips are not a program's)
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
    const size_t cap = size_t(eng->sampleRate() * 60 / bpm / 4 * 16 * std::clamp(bars, 1, 16));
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
    if (data.empty() || room == 0) return -1; // (RAM is full, and the disk)
    const int i = bnk.addSample(data.data(), std::min(data.size(), room), eng->sampleRate(), Bank::labelFor("TAPE", bnk.numUser() + 1));
    samplesChanged();
    return i;
}

std::vector<int> Studio::chop(int si, int how, double bpm, double sixteenths) {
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

int Studio::importSample(const float* mono, size_t n, double rate, const std::string& name) {
    // mono, at its own rate (Bank::addSample), as long as there is room for (sampleRoom), named after the file
    std::string nm;
    for (char c : name) nm += char(std::toupper((unsigned char)c));
    const size_t dot = nm.find_last_of('.');
    if (dot != std::string::npos && dot > 0) nm = nm.substr(0, dot);
    nm = nm.substr(0, 14);
    if (nm.empty()) nm = "SAMPLE";
    const size_t room = sampleRoom(Bank::storedRate(rate));
    if (room == 0 || n == 0) return -1; // (RAM is full, and the disk)
    const int i = bnk.addSample(mono, n, rate, nm, room);
    samplesChanged();
    return i;
}

MemoryTally Studio::memory() const {
    const MemoryRules rule = memoryRules(doc);
    const bool ex = rule.disk;
    MemoryTally m;
    m.size[MEM_ROM] = romBytes;
    m.size[MEM_RAM] = rule.ram;
    m.size[MEM_DISK] = rule.diskBytes;
    for (const auto& s : bnk.samples) if (s.user) m.add(long(s.length()) > longSampleFrames ? MK_LONG_SAMPLES : MK_USER_SAMPLES, long(s.length()) * 2, ex);
    m.add(MK_LIBRARY, long(bnk.romSampleBytes), ex);
    if (bnk.tables) for (const auto& w : bnk.tables->sets) if (w.card.empty()) m.add(MK_TABLES_ROM, long(w.frames) * long(w.pts) * 2, ex); // (a card is its own memory)
    for (const auto& t : doc["tables"].items()) m.add(MK_TABLES_DRAWN, long(t["frames"].size()) * 256, ex);
    for (int id : mediaOfSong(doc)) if (const Media* md = med.find(id)) m.add(md->kind == MEDIA_CUBE ? MK_CUBES : MK_AUDIO, md->bytes(), ex); // (sections 44, 46)
    return m;
}

// ---------------------------------------------------------------- the AUDIO track (section 44)
size_t Studio::sampleRoom(double rate) const {
    const MemoryRules rule = memoryRules(doc);
    const MemoryTally m = memory();
    const size_t ram = size_t(m.room(MEM_RAM) / 2);
    if (!rule.disk) return std::min(ram, size_t(rate * rule.sampleSecs));
    return std::max(std::min(ram, size_t(longSampleFrames)), std::min(size_t(m.room(MEM_DISK) / 2), size_t(rate * rule.sampleSecs)));
}

long Studio::audioRoom() const { return memory().room(memStoreOf(MK_AUDIO, memoryRules(doc).disk)); }

std::set<int> Studio::unloaded() const {
    std::set<int> out;
    const std::set<int> ids = mediaOfSong(doc);
    if (ids.empty()) return out;
    MemoryTally m = memory();
    const MemStore st = memStoreOf(MK_AUDIO, memoryRules(doc).disk);
    long used = m.used[st] - m.kind[MK_AUDIO] - m.kind[MK_CUBES]; // (everything else in the store first: the takes and cubes fill what is left, oldest first)
    for (int id : ids) {
        const Media* md = med.find(id);
        if (md == nullptr) continue;
        if (used + md->bytes() > m.size[st]) out.insert(id);
        else used += md->bytes();
    }
    return out;
}

namespace {
std::string takeName(const std::string& name) {
    std::string nm;
    for (char c : name) nm += char(std::toupper((unsigned char)c));
    const size_t dot = nm.find_last_of('.');
    if (dot != std::string::npos && dot > 0) nm = nm.substr(0, dot);
    nm = nm.substr(0, 16);
    return nm.empty() ? "TAKE" : nm;
}
} // namespace

int Studio::addTake(std::vector<int16_t> pcm, const std::string& name, double bpm) {
    if (pcm.size() < 2) return -1;
    if (long(pcm.size()) * 2 > audioRoom()) return -1; // (it does not fit: the screen says so)
    Media m;
    m.kind = MEDIA_AUDIO;
    m.name = takeName(name);
    m.bpm = bpm;
    m.pcm = std::make_shared<const std::vector<int16_t>>(std::move(pcm));
    const int id = med.add(std::move(m));
    ++mediaVer;
    return id;
}

int Studio::importAudioPcm(const float* x, size_t frames, int ch, double rate, const std::string& name) {
    if (x == nullptr || frames == 0 || ch < 1 || rate < 1000) return -1;
    const size_t room = size_t(std::max(0L, audioRoom()) / 4); // (frames that fit)
    if (room == 0) return -1;
    return addTake(toTake(x, frames, ch, rate, room), name, 0);
}

int Studio::importAudio(const uint8_t* file, size_t n, const std::string& name) {
    std::vector<float> x;
    int ch = 0;
    double rate = 0;
    if (!decodeAudioFile(file, n, x, ch, rate)) return -1;
    return importAudioPcm(x.data(), x.size() / size_t(ch), ch, rate, name);
}

int Studio::editAudio(int id, int op, long from, long to, const Json& opts) {
    const Media* md = med.find(id);
    if (md == nullptr || md->kind != MEDIA_AUDIO || !md->pcm || op < 0 || op >= AE_COUNT) return -1;
    if (op == AE_COPY) { std::vector<int16_t> tmp = editTake(*md->pcm, op, from, to, clipboard); return id; }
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
        fx.seed = hash32(uint32_t(doc["seed"].integer(1)), uint32_t(t), 0x1A5u); // (as the track's first insert slot plays)
    }
    std::vector<int16_t> clip = clipboard;
    std::vector<int16_t> out = op == AE_STRETCH ? stretchTake(*md->pcm, from, to, opts["by"].num(8), int(std::clamp(opts["window"].num(16384), 1024.0, 65536.0)), md->frames() + std::max(0L, audioRoom()) / 4) : editTake(*md->pcm, op, from, to, clip, float(opts["gain"].num(0)), op == AE_EFFECT ? &fx : nullptr);
    if (out.empty()) return -1;
    const long grow = long(out.size()) - long(md->pcm->size());
    if (grow > 0 && grow * 2 + md->bytes() > audioRoom() + md->bytes()) return -1; // (a paste that does not fit)
    Media m = *md;
    m.pcm = std::make_shared<const std::vector<int16_t>>(std::move(out));
    if (op == AE_CUT) clipboard = std::move(clip);
    const int nid = med.add(std::move(m));
    ++mediaVer;
    return nid;
}

bool Studio::recordAudio(int t, int in, int out, int count) {
    if (arBuf || t < 0 || t >= numTracks || doc["tracks"][size_t(t)]["mode"].integer(0) != MODE_AUDIO) return false;
    const double sr = eng->sampleRate();
    // (as long as fits where takes go, at the engine's rate, five minutes at most)
    const size_t cap = size_t(std::min(double(std::max(0L, audioRoom()) / 4) * sr / audioRate, sr * 300));
    if (cap < size_t(sr * 0.1)) return false;
    arBuf = std::make_unique<std::vector<int16_t>>(cap * 2);
    Command c { Command::AudioRec, t, std::max(0, in), out, std::clamp(count, 0, 4) };
    c.pcm = arBuf->data();
    c.cap = cap;
    eng->command(c);
    return true;
}

void Studio::takeRecorded() {
    size_t frames = 0;
    int t = -1, in = 0;
    if (!eng->audioRecDone(frames, t, in) || !arBuf) return;
    std::unique_ptr<std::vector<int16_t>> buf = std::move(arBuf);
    if (frames == 0 || t < 0 || t >= int(doc["tracks"].size())) return;
    std::vector<float> x(frames * 2);
    for (size_t i = 0; i < frames * 2; ++i) x[i] = float((*buf)[i]) / 32768.f;
    buf.reset();
    const double bpm = doc["bpm"].num(120);
    const int id = addTake(toTake(x.data(), frames, 2, eng->sampleRate()), doc["tracks"][size_t(t)]["name"].str("TAKE"), bpm);
    if (id < 0) return;
    Json* tr = &doc.find("tracks")->at(size_t(t));
    if (!(*tr)["clips"].isArray()) tr->set("clips", Json::array());
    Json c = Json::object();
    c.set("media", id); c.set("at", double(in) * 16); c.set("lock", eng->audioRecBent() ? 0 : 1); c.set("bpm", bpm); // (under a tempo curve it has no one tempo: free)
    tr->find("clips")->push(std::move(c));
    ++songVer;
    publish();
}

// ---------------------------------------------------------------- THE LOOPER (section 60)
bool Studio::loopAct(int k, const std::string& act) {
    const int a = loopActIndex(act.c_str());
    if (k < 0 || k >= numLoops || a < 0) return false;
    if (a == LA_REC || a == LA_CYCLE) loopBuffers(k); // (its buffers, the first time it records)
    eng->command({ Command::Loop, k, a });
    return true;
}

bool Studio::loopBuffers(int k) {
    if (k < 0 || k >= numLoops) return false;
    if (loopMem[size_t(k)]) return true;
    const long cap = long(eng->sampleRate() * loopSecs);
    const size_t words = Looper::bytes(cap) / 8 + 1;
    loopMem[size_t(k)].reset(new uint64_t[words]());
    Command c { Command::Loop, k, LOOP_BUFFERS };
    c.pcm = reinterpret_cast<int16_t*>(loopMem[size_t(k)].get());
    c.cap = size_t(cap);
    eng->command(c);
    return true;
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
void Studio::syncPasses(int k, const LoopStatus& l, bool saving, long& reserved) {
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
    if (!dry || !dry->pcm) return;
    const int count = int(std::min(l.generation, 0x7fffffffu));
    const long need = dry->bytes() * (count == 1 ? 1 : 2);
    long replaced = 0;
    const auto& entries = doc["loops"].items();
    for (const auto& e : entries) if (e["k"].integer(-1) == k) {
        if (const auto* m = med.find(e["firstMedia"].integer(0))) replaced += m->bytes();
        if (e["latestMedia"].integer(0) != e["firstMedia"].integer(0))
            if (const auto* m = med.find(e["latestMedia"].integer(0))) replaced += m->bytes();
    }
    if (need - replaced > audioRoom() - reserved) { p.full = true; p.revision = l.copyRevision; return; }
    std::vector<float> x;
    auto take = [&](bool first) {
        Media m;
        if (!eng->lossCopy(k, l.copyRevision, first, x)) return m;
        auto pcm = toTake(x.data(), x.size()/2, 2, eng->sampleRate());
        // Conversion to the device rate and back rounds down twice. Complete
        // any fractional end frame with the corresponding start of the loop.
        if (pcm.size() < 4 || pcm.size() > dry->pcm->size() || dry->pcm->size()-pcm.size() > 16) return m;
        const size_t frames = pcm.size();
        while (pcm.size() < dry->pcm->size()) {
            const int16_t sample = pcm[pcm.size() % frames];
            pcm.push_back(sample);
        }
        m.name = "LOOP " + std::to_string(k+1) + (first ? " FIRST" : " LATEST");
        m.bpm = dry->bpm;
        m.pcm = std::make_shared<const std::vector<int16_t>>(std::move(pcm));
        return m;
    };
    // A reset changes the revision without adding a generation. Only reuse
    // First when the two counters advanced together since the last save.
    const bool reuse = p.count && !p.full && p.count < count &&
        l.copyRevision - p.revision == unsigned(count - p.count) && med.find(p.first);
    Media first = reuse ? Media{} : take(true), latest;
    if (count > 1) latest = take(false);
    if ((!reuse && !first.pcm) || (count > 1 && !latest.pcm)) return;
    const int a = reuse ? p.first : med.add(std::move(first));
    const int b = count == 1 ? a : med.add(std::move(latest));
    p = {a, b, count, l.copyRevision, l.lfoPhase};
    reserved += need - replaced;
    ++mediaVer;
}

void Studio::syncLoops(bool saving) {
    const unsigned done = eng->loopLoads.load(std::memory_order_acquire);
    loopLoading.erase(std::remove_if(loopLoading.begin(), loopLoading.end(), [&](const LoopLoad& l) { return int(done - l.seq) >= 0; }), loopLoading.end());
    const Status st = eng->status();
    const double sr = eng->sampleRate();
    long reserved = 0;
    for (int k = 0; k < numLoops; ++k) {
        const LoopStatus& l = st.loops[k];
        if (std::any_of(loopLoading.begin(), loopLoading.end(), [&](const LoopLoad& ld) { return ld.k == k; })) continue; // (one going in)
        if (l.ver == loopVer[k]) { syncPasses(k, l, saving, reserved); continue; }
        if (l.ver == failedLoopVer[k] && !saving && l.state != LP_EMPTY) continue;
        passes[k] = {};
        if (l.state == LP_EMPTY) { loopMedia[k] = 0; loopVer[k] = l.ver; continue; }
        if (l.state != LP_PLAY && l.state != LP_STOP) continue; // (recording, overdubbing: when it settles)
        std::vector<float> x;
        double steps = 0;
        if (!eng->loopCopy(k, x, steps) || steps <= 0 || x.size() < 4) continue;
        std::vector<int16_t> pcm = toTake(x.data(), x.size() / 2, 2, sr);
        const Media* old = loopMedia[k] > 0 ? med.find(loopMedia[k]) : nullptr;
        if (long(pcm.size()) * 2 > audioRoom() - reserved + (old != nullptr ? long(old->bytes()) : 0)) {
            failedLoopVer[k] = l.ver;
            passes[k].full = true;
            continue;
        }
        failedLoopVer[k] = 0;
        Media m;
        m.kind = MEDIA_AUDIO;
        m.name = "LOOP " + std::to_string(k + 1);
        m.bpm = std::clamp(steps / 4 * 60 / (double(x.size() / 2) / sr), 20.0, 300.0);
        m.pcm = std::make_shared<const std::vector<int16_t>>(std::move(pcm));
        reserved += m.bytes() - (old ? old->bytes() : 0);
        loopVer[k] = l.ver;
        if (old != nullptr) { m.id = loopMedia[k]; med.put(std::move(m)); }
        else loopMedia[k] = med.add(std::move(m));
        syncPasses(k, l, saving, reserved);
        ++mediaVer;
    }
}

// song.loops as the engine has them: {k, media, steps, at, level, fade, track, stop}
Json Studio::loopsJson() const {
    Json out = Json::array();
    const Status st = eng->status();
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
            if (md == nullptr || md->kind != MEDIA_AUDIO || !md->pcm || md->pcm->size() < 4 || steps < 1) continue;
            const size_t n = md->pcm->size() / 2;
            std::vector<float> x(n * 2);
            for (size_t i = 0; i < n * 2; ++i) x[i] = float((*md->pcm)[i]) / 32767.f;
            const double sr = eng->sampleRate();
            LoopLoad ld;
            ld.seq = ++loopLoadSeq;
            ld.k = k;
            ld.pcm = std::make_unique<std::vector<int16_t>>(toTake(x.data(), n, 2, md->rate > 0 ? md->rate : audioRate, size_t(sr * loopSecs), sr));
            ld.at = std::make_unique<float[]>(1);
            ld.at[0] = float(e["at"].num(0));
            if (ld.pcm->size() < 4) continue;
            loopBuffers(k);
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
                    if (!m || m->kind != MEDIA_AUDIO || !m->pcm || m->pcm->size() != n*2)
                        return std::vector<int16_t>{};
                    for (size_t i = 0; i < n*2; ++i) x[i] = (*m->pcm)[i] / 32767.f;
                    return toTake(x.data(), n, 2, audioRate, size_t(sr * loopSecs), sr);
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
    if (t < 0 || t >= int(doc["tracks"].size()) || doc["tracks"][size_t(t)]["mode"].integer(0) != MODE_AUDIO) return -1;
    std::vector<float> x;
    double steps = 0;
    if (!eng->loopCopy(k, x, steps, true) || steps <= 0) return -1;
    const size_t frames = x.size() / 2;
    const double sr = eng->sampleRate(), bpm = std::clamp(steps / 4 * 60 / (double(frames) / sr), 20.0, 300.0); // (the tempo its bars were played at)
    const int id = addTake(toTake(x.data(), frames, 2, sr), "LOOP " + std::to_string(k + 1), bpm);
    if (id < 0) return -1;
    Json* tr = &doc.find("tracks")->at(size_t(t));
    if (!(*tr)["clips"].isArray()) tr->set("clips", Json::array());
    if ((*tr)["clips"].size() >= 256) return -1;
    Json c = Json::object();
    c.set("media", id); c.set("at", double(std::max(0, bar)) * 16); c.set("lock", 1); c.set("bpm", bpm);
    tr->find("clips")->push(std::move(c));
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
    int cell = 0;
    size_t at = 0;
    bool sounding = false;
    std::vector<float> buf;                 // the note being read: mono, cubeSecs at cubeRate
    std::vector<std::vector<float>> frames; // x + 8 (y + 4 z)
};

Studio::~Studio() = default; // (here: the job's type complete)

bool Studio::startCube(int t, const std::string& name) {
    if (cubeJob || t < 0 || t >= int(doc["tracks"].size())) return false;
    const Json& tr = doc["tracks"][size_t(t)];
    const int md = int(tr["mode"].integer(0));
    if (md != MODE_POLY && md != MODE_MONO) return false;
    // a song of that track alone, dry (no sends, no master colour): the sound itself
    Json one = tr;
    one.set("level", 100); one.set("pan", 0); one.set("mute", 0); one.set("solo", 0);
    Json s = Json::object();
    s.set("v", doc["v"].integer(3)); s.set("bpm", doc["bpm"].num(120));
    Json ts = Json::array(); ts.push(one); s.set("tracks", ts);
    Json fx = Json::array(); for (int k = 0; k < 3; ++k) { Json f = Json::object(); f.set("type", "OFF"); fx.push(f); } s.set("fx", fx);
    Json mach = Json::object(); mach.set("dac", "CLEAN"); s.set("machine", mach);
    s.set("master", 80);
    Json mix = Json::object(); mix.set("glue", 0); mix.set("tape", 0); mix.set("limiter", 0); mix.set("monoBass", 0); s.set("mix", mix);
    if (doc["tables"].isArray()) s.set("tables", doc["tables"]);
    if (doc["cubes"].isArray()) s.set("cubes", doc["cubes"]);
    auto job = std::make_unique<CubeJob>();
    job->e = std::make_unique<Engine>();
    job->e->prepare(cubeRate, 256);
    auto snap = std::make_unique<Snapshot>();
    snap->song = songFromJson(s);
    snap->bank = bnk;
    addCubes(snap->song, unloaded());
    resolveTables(snap->song, snap->bank.tables.get());
    applySampleLoops(snap->song, snap->bank);
    resolveSamples(snap->song, snap->bank);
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
        if (j.sounding && j.at >= j.buf.size()) { // a note heard whole: read (a slice of its own)
            j.e->noteOff(0, key);
            j.sounding = false;
            // its pitch measured where it has settled (a sound with none: the key's own)
            const double et = etHz(key), from = 0.3 * cubeRate;
            double f0 = pitchOf(j.buf.data() + size_t(from), size_t(cubeRate), cubeRate, et);
            if (!(f0 > 0) || std::fabs(s88m::log2(f0 / et)) > 0.5) f0 = et;
            for (int z = 0; z < 8; ++z) j.frames[size_t(x + 8 * (y + 4 * z))] = cubeFrame(j.buf.data(), j.buf.size(), cubeRate, f0, cubeTimes[z], cubePts);
            ++j.cell;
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
    m.pcm = std::make_shared<const std::vector<int16_t>>(cubePcm(j.frames));
    cubeJob.reset();
    if (m.bytes() > audioRoom()) { cubeLast = -1; return; } // (no room where cubes go)
    cubeLast = med.add(std::move(m));
    ++mediaVer;
}

int Studio::cubeFromTake(int id, long from, long to, const std::string& name) {
    const Media* md = med.find(id);
    if (md == nullptr || md->kind != MEDIA_AUDIO || !md->pcm) return -1;
    const long N = md->frames();
    from = std::clamp(from, 0L, N); to = to <= from ? N : std::clamp(to, from, N);
    const size_t n = size_t(to - from);
    if (n < size_t(audioRate / 20)) return -1; // (a twentieth of a second at least)
    std::vector<float> mono(n);
    const int16_t* p = md->pcm->data() + size_t(from) * 2;
    for (size_t i = 0; i < n; ++i) mono[i] = (float(p[2 * i]) + float(p[2 * i + 1])) / 65536.f;
    const size_t skip = std::min(n / 4, size_t(audioRate / 10)); // (past the attack, where it has a pitch)
    const double f0 = pitchOf(mono.data() + skip, n - skip, audioRate, 0);
    if (!(f0 > 0)) return -1;
    // its moments: the 8 of make_cube.py squeezed into the region when it is shorter than 2.8 s and four periods
    const double dur = double(n) / audioRate, k = std::min(1.0, std::max(0.0, dur - 4 / f0 - 0.005) / cubeTimes[7]);
    std::vector<std::vector<float>> frames(size_t(cubeCells * 8));
    for (int z = 0; z < 8; ++z)
        for (int y = 0; y < 4; ++y) {
            const std::vector<float> f = cubeFrame(mono.data(), n, audioRate, f0, cubeTimes[z] * k, cubePts, 1 - cubeVels[y] / 127.0);
            for (int x = 0; x < 8; ++x) frames[size_t(x + 8 * (y + 4 * z))] = f;
        }
    Media m;
    m.kind = MEDIA_CUBE;
    m.name = (name.empty() ? md->name : name).substr(0, 16);
    m.pts = cubePts;
    m.dims[0] = 8; m.dims[1] = 4; m.dims[2] = 8;
    m.pcm = std::make_shared<const std::vector<int16_t>>(cubePcm(frames));
    if (m.bytes() > audioRoom()) return -1;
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

// song.limits as they stand, what is used of each, and the presets. "set": the song has limits (else "limits" is what it
// plays under: the rules before them). A limit left out is free
Json Studio::limitsJson() const {
    const Status s = eng->status();
    const Json now = limitsBefore(doc);
    Json r = Json::object(), use = Json::object(), presets = Json::array(), silent = Json::array(), over = Json::array();
    r.set("set", doc["limits"].isObject());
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
    const double used[numLimitFields] = { double(tracks), double(s.voices), double(s.slots), double(slotsUsed), double(s.dspLoad), eng->sampleRate(), 24, double((m.used[MEM_RAM] + m.used[MEM_DISK] + 1023) >> 10) };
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

// a preset's name (the whole of it), or an object: each limit it names set, 0 or null freeing it, the rest left. The
// first on a song without limits starts from the rules it had, so nothing else about it changes
bool Studio::setLimits(const Json& what) {
    if (!doc.isObject()) return false;
    Json to;
    if (what.isString()) {
        const LimitPreset* p = limitPreset(what.str(""));
        if (p == nullptr) return false;
        to = Json::parse(p->json);
    } else if (what.isObject()) {
        to = limitsBefore(doc);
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
    const Status s = eng->status();
    const int exTier = std::clamp(int(doc["machine"]["expanded"].integer(0)), 0, 2);
    const bool ex = memoryRules(doc).disk;
    r.set("expanded", exTier);
    r.set("limits", limitsJson());
    // (the pool of the song as it is: the engine's own takes it at its next block)
    const Json before = limitsBefore(doc);
    const int ov = eng->poolOverride.load(std::memory_order_relaxed);
    r.set("pool", ov > 0 ? ov : before["operators"].integer(0) > 0 ? before["operators"].integer(0) : operatorsFree);
    r.set("poolPeriod", poolSmall);
    r.set("poolExpanded", poolMedium);
    r.set("poolUltra", poolLarge);
    r.set("slots", s.slots);
    Json c = Json::object();
    for (int k = 0; k < OP_TYPE_COUNT; ++k) c.set(OP_TYPE_NAMES[k], OP_COST[k]);
    r.set("costs", c);
    const MemoryTally m = memory();
    r.set("rom", double(m.size[MEM_ROM]));
    r.set("romUsed", double(m.used[MEM_ROM]));
    r.set("ram", double(m.size[MEM_RAM]));
    r.set("ramUsed", double(m.used[MEM_RAM]));
    r.set("disk", double(m.size[MEM_DISK]));
    r.set("diskUsed", double(m.used[MEM_DISK]));
    Json k = Json::object();
    static const char* const KIND[MK_KINDS] = { "library", "tablesRom", "userSamples", "tablesDrawn", "audio", "longSamples", "cubes" };
    for (int i = 0; i < MK_KINDS; ++i) k.set(KIND[i], double(m.kind[i]));
    r.set("kinds", k);
    // ---- the MEMORY page (roadmap 14.6, section 45): what is where, item by item (ex: the song's machine, above)
    static const char* const STORE[MEM_STORES] = { "rom", "ram", "disk" };
    Json items = Json::array();
    auto item = [&](MemKind kd, const std::string& name, long bytes) {
        Json it = Json::object();
        it.set("kind", KIND[kd]); it.set("name", name); it.set("bytes", double(bytes));
        it.set("store", STORE[memStoreOf(kd, ex)]);
        items.push(std::move(it));
    };
    for (const auto& sm : bnk.samples) if (sm.user) item(long(sm.length()) > longSampleFrames ? MK_LONG_SAMPLES : MK_USER_SAMPLES, sm.name, long(sm.length()) * 2);
    for (const auto& t : doc["tables"].items()) if (t["frames"].size() > 0) item(MK_TABLES_DRAWN, t["name"].str("TABLE"), long(t["frames"].size()) * 256);
    const std::set<int> out = unloaded();
    Json gone = Json::array();
    for (int id : mediaOfSong(doc)) if (const Media* md = med.find(id)) {
        item(md->kind == MEDIA_CUBE ? MK_CUBES : MK_AUDIO, md->name, md->bytes());
        if (out.count(id)) { Json g = Json::object(); g.set("id", id); g.set("name", md->name); g.set("bytes", double(md->bytes())); gone.push(std::move(g)); }
    }
    r.set("items", items);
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
    std::set<const void*> seen;
    for (const auto& sm : bnk.samples) if (!sm.card.empty()) {
        Json& c0 = card(sm.card);
        c0.set("samples", c0["samples"].integer(0) + 1);
        if (sm.data && seen.insert(sm.data.get()).second) c0.set("bytes", c0["bytes"].num(0) + double(sm.length()) * sm.stored);
    }
    if (bnk.tables) for (const auto& w : bnk.tables->sets) if (!w.card.empty()) {
        Json& c0 = card(w.card);
        c0.set("sets", c0["sets"].integer(0) + 1);
        c0.set("bytes", c0["bytes"].num(0) + double(w.frames) * double(w.pts) * 2);
    }
    Json cj = Json::array();
    for (auto& kv : cards) cj.push(std::move(kv.second));
    r.set("cards", cj);
    // without the card (section 45): what the song holds that the small machine (machine.expanded 0) would not
    Json per = Json::object();
    long ramUse = 0;
    for (int i = 0; i < MK_KINDS; ++i) if (memStoreOf(MemKind(i), false) == MEM_RAM) ramUse += m.kind[i];
    Json pout = Json::array();
    long fill = ramUse - m.kind[MK_AUDIO] - m.kind[MK_LONG_SAMPLES] - m.kind[MK_CUBES]; // (the short things first, as it loads them)
    for (size_t i = 0; i < items.size(); ++i) {
        const Json& it = items[i];
        const std::string kd = it["kind"].str("");
        if (kd != "audio" && kd != "longSamples" && kd != "cubes") continue;
        const long b = long(it["bytes"].num(0));
        const bool tooLong = kd == "longSamples" && b / 2 > 32000L * sampleSecsSmall; // (past the 12 s it makes)
        if (tooLong || fill + b > ramSmall) {
            Json o = Json::object(); o.set("kind", kd); o.set("name", it["name"].str("")); o.set("bytes", double(b));
            o.set("why", tooLong ? "long" : "ram");
            pout.push(std::move(o));
        } else fill += b;
    }
    per.set("ram", double(ramSmall)); per.set("ramUsed", double(ramUse));
    per.set("pool", poolSmall);
    per.set("over", ramUse > ramSmall);
    per.set("out", pout);
    r.set("period", per);
    return r;
}

// ---------------------------------------------------------------- status for the screen
std::string Studio::statusJson(bool withTape) const {
    const Status s = eng->status();
    std::string o;
    o.reserve(4096);
    char b[96];
    auto num = [&](double v) {
        if (!std::isfinite(v)) v = 0;
        std::snprintf(b, sizeof b, "%.4g", v);
        o += b;
    };
    const int nt = std::clamp(s.nTracks, 1, numTracks);
    o += "{\"tracks\":"; num(nt);
    o += ",\"meters\":[";
    for (int i = 0; i < nt; ++i) { num(s.meters[i]); o += ','; }
    num(s.meters[numTracks]);
    o += "],\"masterLR\":["; num(s.masterLR[0]); o += ','; num(s.masterLR[1]);
    o += ']';
    if (s.hostClock) o += ",\"hostClock\":1"; // (section 60: an outside clock leads)
    if (s.hostTuned) { o += ",\"mts\":\""; for (const char* c = s.hostTuning; *c; ++c) if (*c != '"' && *c != '\\' && *c >= 32) o += *c; o += '"'; } // (MTS-ESP's scale, when the DAW's tuning plays)
    o += ",\"activity\":[";
    for (int t = 0; t < nt; ++t) {
        if (t) o += ',';
        o += '[';
        for (int v = 0; v < numVoices; ++v) { if (v) o += ','; num(s.activity[t][v]); }
        o += ']';
    }
    o += "],\"heldNotes\":[";
    for (int t = 0; t < nt; ++t) {
        if (t) o += ',';
        o += '[';
        bool first = true;
        for (auto n : s.heldNotes[t]) if (n) {
            if (!first) o += ',';
            num(n - 1);
            first = false;
        }
        o += ']';
    }
    o += "],\"keyIn\":" + std::to_string(eng->keySeen.load(std::memory_order_relaxed)); // (KEY ZONES' LEARN: the last key down, section 59)
    o += ",\"pool\":[";
    for (int t = 0; t < nt; ++t) { if (t) o += ','; num(s.pool[t]); }
    o += "],\"slots\":"; num(s.slots);
    o += ",\"slotsMax\":"; num(s.slotsMax);
    o += ",\"voices\":"; num(s.voices);
    o += ",\"stolen\":[";
    for (int t = 0; t < nt; ++t) { if (t) o += ','; num(double(s.stolen[t])); }
    o += "],\"sound\":[";
    for (int t = 0; t < nt; ++t) { if (t) o += ','; num(s.snd[t]); }
    o += "],\"transport\":{\"playing\":";
    o += s.playing ? "true" : "false";
    o += ",\"posSteps\":"; num(s.posSteps);
    o += ",\"bar\":"; num(s.bar);
    o += ",\"rec\":"; o += s.rec ? "true" : "false";
    o += ",\"mode\":\""; o += s.mode == 1 ? "SONG" : "PATTERN";
    o += "\",\"metro\":"; o += s.metro ? "true" : "false";
    o += ",\"bpm\":"; num(s.bpm);
    o += "},\"audioRec\":{\"state\":"; num(s.audioRec); // ---- the AUDIO track's recorder (section 44)
    o += ",\"track\":"; num(s.audioRecTrack);
    o += ",\"in\":"; num(s.audioRecIn);
    o += ",\"frames\":"; num(double(s.audioRecFrames));
    o += ",\"input\":"; num(s.inPeak);
    o += ",\"armed\":"; o += arBuf ? "true" : "false";
    o += ",\"media\":"; num(mediaVer);
    if (s.clockIn) { o += "},\"clockIn\":{\"lock\":"; o += s.clockInLock ? "true" : "false"; o += ",\"bpm\":"; num(s.clockInBpm); } // (60.4: the native machine's MIDI clock in)
    o += "},\"looper\":{\"sel\":"; num(s.loopSel); // ---- THE LOOPER (section 60)
    o += ",\"cc\":"; num(s.loopCc);
    o += ",\"learn\":"; o += s.loopLearn ? "true" : "false";
    o += ",\"monitor\":"; o += s.loopMonitor ? "true" : "false"; // (61.5: MONITOR, the round trip and its trim)
    o += ",\"io\":"; num(eng->ioLatency.load());
    o += ",\"trim\":"; num(eng->loopTrimMs.load());
    o += ",\"late\":"; num(std::round(double(eng->loopLate()) * 1000 / std::max(1.0, eng->sampleRate())));
    o += ",\"loops\":[";
    for (int k = 0; k < numLoops; ++k) {
        const LoopStatus& l = s.loops[k];
        if (k) o += ',';
        o += "{\"state\":\""; o += LOOP_STATE_NAMES[std::clamp(l.state, 0, 5)];
        o += "\",\"pend\":"; if (l.pend >= 0) { o += '"'; o += LOOP_STATE_NAMES[std::clamp(l.pend, 0, 5)]; o += '"'; } else o += "null";
        o += ",\"frames\":"; o += std::to_string(l.frames);
        o += ",\"steps\":"; num(l.steps);
        o += ",\"pos\":"; num(l.pos);
        o += ",\"level\":"; num(std::round(l.level * 100));
        o += ",\"fade\":"; num(std::round(l.fade * 100));
        o += ",\"generation\":"; o += std::to_string(l.generation);
        o += ",\"lfoPhase\":"; num(l.lfoPhase);
        o += ",\"lfoValue\":"; num(l.lfoValue);
        o += ",\"copyPeak\":"; num(l.copyPeak);
        if (l.armBar) o += ",\"armBar\":true";
        o += ",\"inputPeak\":"; num(l.inputPeak);
        o += ",\"peak\":"; num(l.peak);
        o += ",\"track\":"; num(l.track);
        o += ",\"rev\":"; o += l.rev ? "true" : "false";
        o += ",\"undo\":"; o += l.canUndo ? "true" : "false";
        o += ",\"redo\":"; o += l.canRedo ? "true" : "false";
        o += ",\"ready\":"; o += l.ready ? "true" : "false";
        o += ",\"layers\":"; num(l.layers);
        o += ",\"at\":"; num(l.at);
        o += ",\"media\":"; num(loopMedia[k]);
        const auto& p = passes[k];
        if (p.count) {
            o += ",\"firstMedia\":"; num(p.first);
            o += ",\"latestMedia\":"; num(p.latest);
            o += ",\"passCount\":"; num(p.count);
            o += ",\"passPhase\":"; num(p.phase);
        }
        if (p.full) o += ",\"passFull\":true";
        o += '}';
    }
    o += ']';
    o += "},\"cube\":{\"state\":"; num(cubeJob ? 1 : 0); // ---- RESAMPLE TO CUBE (section 46)
    o += ",\"done\":"; num(cubeJob ? cubeJob->cell : 0);
    o += ",\"id\":"; num(cubeLast);
    o += "},\"fill\":"; o += s.fill ? "true" : "false";
    o += ",\"playStep\":[";
    for (int t = 0; t < nt; ++t) { if (t) o += ','; num(s.playStep[t]); }
    o += "],\"playPass\":[";
    for (int t = 0; t < nt; ++t) { if (t) o += ','; num(s.playPass[t]); }
    o += "],\"cur\":[";
    for (int t = 0; t < nt; ++t) { if (t) o += ','; num(s.cur[t]); }
    o += "],\"queued\":[";
    for (int t = 0; t < nt; ++t) { if (t) o += ','; num(s.queued[t]); }
    o += "],\"tablePos\":[";
    for (int t = 0; t < nt; ++t) {
        if (t) o += ',';
        if (!s.tableOn[t]) { o += "null"; continue; }
        o += '['; num(s.tablePos[t][0]); o += ','; num(s.tablePos[t][1]); o += ','; num(s.tablePos[t][2]); o += ']';
    }
    o += "],\"cubePos\":[";
    for (int t = 0; t < nt; ++t) {
        if (t) o += ',';
        o += '[';
        for (int k = 0; k < 4; ++k) { if (k) o += ','; if (!s.cubeOn[t][k]) { o += "null"; continue; } o += '['; num(s.cubePos[t][k][0]); o += ','; num(s.cubePos[t][k][1]); o += ','; num(s.cubePos[t][k][2]); o += ']'; }
        o += ']';
    }
    o += "],\"performance\":[";
    for(int t=0;t<nt;++t){
        if(t)o+=',';
        const auto& p=s.performance[t];
        if(!p.count){o+="null";continue;}
        o+="{\"bow\":";num(p.bow);
        o+=",\"air\":";num(p.air);
        o+=",\"pressure\":";num(p.pressure);
        o+=",\"phrase\":";num(p.phrase);
        o+=",\"contacts\":[";
        for(int i=0;i<p.count;++i){
            const auto& c=p.contacts[i];
            if(i)o+=',';
            o+='[';num(c.key);o+=',';num(c.hand);o+=',';num(c.finger);o+=',';num(c.course);o+=',';num(c.fret);o+=']';
        }
        o+="]}";
    }
    o += "],\"lfoPos\":[";
    for (int t = 0; t < nt; ++t) { // (docs/CUBE.md, the LFO cube) [t][k]: [x, y] where LFO k reads its set now, or null
        if (t) o += ',';
        o += '[';
        for (int k = 0; k < 4; ++k) { if (k) o += ','; if (!s.lfoOn[t][k]) { o += "null"; continue; } o += '['; num(s.lfoPos[t][k][0]); o += ','; num(s.lfoPos[t][k][1]); o += ','; num(s.lfoPos[t][k][2]); o += ']'; }
        o += ']';
    }
    o += "],\"lfoNow\":["; // [t]: four of [where in its cycle, its value], or null with no voice playing
    for (int t = 0; t < nt; ++t) {
        if (t) o += ',';
        if (!s.lfoRun[t]) { o += "null"; continue; }
        o += '[';
        for (int k = 0; k < 4; ++k) { if (k) o += ','; o += '['; num(s.lfoNow[t][k][0]); o += ','; num(s.lfoNow[t][k][1]); o += ']'; }
        o += ']';
    }
    o += "],\"filtPos\":[";
    for (int t = 0; t < nt; ++t) { // (the filter cube) [t]: [cut, res, env] where the newest voice's filter is now, or null
        if (t) o += ',';
        if (!s.filtOn[t]) { o += "null"; continue; }
        o += '['; num(s.filtPos[t][0]); o += ','; num(s.filtPos[t][1]); o += ','; num(s.filtPos[t][2]); o += ']';
    }
    o += "],\"pathPos\":[";
    for (int t = 0; t < nt; ++t) { // (docs/CUBE.md part two) [t][path]: [x, y, z, from, to, f] or null
        if (t) o += ',';
        o += '[';
        for (int q = 0; q < numPaths; ++q) { if (q) o += ','; if (!s.pathOn[t][q]) { o += "null"; continue; } o += '['; for (int i = 0; i < 6; ++i) { if (i) o += ','; num(s.pathPos[t][q][i]); } o += ']'; }
        o += ']';
    }
    o += "],\"playPos\":[";
    for (int t = 0; t < nt; ++t) { // where the sounding voices read: [{op, kind, sample, pos, loop, rev, voice}] or null
        if (t) o += ',';
        if (s.nPlayPos[t] <= 0) { o += "null"; continue; }
        o += '[';
        for (int m = 0; m < s.nPlayPos[t]; ++m) {
            const Status::PlayPos& p = s.playPos[t][m];
            if (m) o += ',';
            o += "{\"op\":"; num(p.op);
            o += ",\"voice\":"; num(p.voice);
            if (p.kind == 1) {
                o += ",\"kind\":\"SAMPLE\",\"sample\":";
                std::string nm = p.smp >= 0 && size_t(p.smp) < bnk.samples.size() ? bnk.samples[size_t(p.smp)].name : "";
                o += Json(nm).dump();
                o += ",\"pos\":"; num(p.pos);
                o += ",\"loop\":";
                if (p.loopA >= 0) { o += '['; num(p.loopA); o += ','; num(p.loopB); o += ']'; } else o += "null";
                o += ",\"rev\":"; o += p.rev ? "true" : "false";
            } else {
                o += ",\"kind\":\"TABLE\",\"pos\":"; num(p.pos);
                o += ",\"frame\":"; num(p.frame);
            }
            o += '}';
        }
        o += ']';
    }
    o += "],\"drvRow\":[";
    for (int t = 0; t < nt; ++t) { // the music driver (sections 24, 38): [arp, wave, pulse, filter rows, pad, ticks, wave, width] of the newest driven voice, or null
        if (t) o += ',';
        if (!s.drvOn[t]) { o += "null"; continue; }
        o += '['; for (int k = 0; k < 4; ++k) { num(s.drvRow[t][k]); o += ','; } num(s.drvPad[t]);
        o += ','; num(s.drvTick[t]); o += ','; num(s.drvWave[t]); o += ','; num(s.drvPw[t]); o += ']';
    }
    o += "],\"chipTick\":["; // CHIP (section 63): [ticks, pad] of the newest chip voice, or null
    for (int t = 0; t < nt; ++t) {
        if (t) o += ',';
        if (s.chipTick[t] < 0) { o += "null"; continue; }
        o += '['; num(s.chipTick[t]); o += ','; num(s.chipPad[t]); o += ']';
    }
    o += "],\"eq\":[";
    for (int t = 0; t < nt; ++t) { // the strip EQ as heard (lanes applied): [low, mid, midF, high] 0..127, null when flat
        if (t) o += ',';
        if (!s.eqOn[t]) { o += "null"; continue; }
        o += '['; num(s.eqNow[t][0]); o += ','; num(s.eqNow[t][1]); o += ','; num(s.eqNow[t][2]); o += ','; num(s.eqNow[t][3]); o += ']';
    }
    o += "],\"scenePending\":"; num(s.scenePending);
    o += ",\"section\":"; num(s.section);
    o += ",\"scene\":"; num(s.scene);
    o += ",\"chordProg\":"; num(s.playing ? s.chordProg : -1);
    o += ",\"chordIndex\":"; num(s.playing ? s.chordIndex : -1);
    o += ",\"loopScene\":"; o += s.mode == 0 ? "true" : "false";
    o += ",\"stutter\":"; o += s.stutter ? "true" : "false";
    o += ",\"reduction\":"; num(s.reduction);
    o += ",\"healed\":"; num(float(s.healed));
    if (s.vidModOn) { o += ",\"vidMod\":["; for (int i = 0; i < 32; ++i) { if (i) o += ","; num(s.vidMod[i]); } o += "]"; }
    // ---- MXA-88 hook: the MIX page's bands and master meters; the TRANSITION (`remix`)
    {
        const MixStatus& m = s.mix;
        o += ",\"mix\":{\"bands\":[";
        for (int t = 0; t < nt; ++t) {
            if (t) o += ',';
            o += '[';
            for (int b2 = 0; b2 < numBands; ++b2) { if (b2) o += ','; num(std::round(m.bands[t][b2] * 10) / 10); }
            o += ']';
        }
        o += "],\"comp\":[";
        for (int t = 0; t < nt; ++t) { if (t) o += ','; num(std::round(m.comp[t] * 100) / 100); }
        o += "],\"role\":[";
        for (int t = 0; t < nt; ++t) { if (t) o += ','; o += '"'; o += ROLE_NAMES[std::clamp(m.role[t], 0, ROLE_COUNT - 1)]; o += '"'; }
        o += "],\"lufsM\":"; num(std::round(m.lufsM * 10) / 10);
        o += ",\"lufsS\":"; num(std::round(m.lufsS * 10) / 10);
        o += ",\"lufsI\":"; num(std::round(m.lufsI * 10) / 10);
        o += ",\"truePeak\":"; num(std::round(m.truePeak * 10) / 10);
        o += ",\"limiter\":"; num(std::round(m.limiterGr * 100) / 100);
        o += ",\"glue\":["; num(std::round(m.glueGr[0] * 100) / 100); o += ','; num(std::round(m.glueGr[1] * 100) / 100); o += ','; num(std::round(m.glueGr[2] * 100) / 100);
        o += "],\"tape\":"; num(std::round(m.tapeDb * 10) / 10);
        o += ",\"latency\":"; num(eng->latencySamples());
        // ---- PDC (section 69): on, the delay it adds now, each track's and GROUP's latency (samples), the rate
        o += ",\"pdc\":{\"on\":"; o += s.pdcOn ? "true" : "false";
        o += ",\"total\":"; num(s.pdcTotal);
        o += ",\"tracks\":[";
        for (int t = 0; t < nt; ++t) { if (t) o += ','; num(s.pdcTrack[t]); }
        o += "],\"groups\":[";
        for (int g = 0; g < numGroups; ++g) { if (g) o += ','; num(s.pdcGroup[g]); }
        o += "],\"rate\":"; num(eng->sampleRate());
        o += '}';
        // ---- the MXA-88 desk (section 35): the phase meter, each strip's dynamics, the groups', the pad strips' meters
        o += ",\"corr\":"; num(std::round(m.corr * 100) / 100);
        o += ",\"mid\":"; num(std::round(m.midDb * 10) / 10);
        o += ",\"side\":"; num(std::round(m.sideDb * 10) / 10);
        o += ",\"masterEq\":"; o += m.masterEq ? "true" : "false";
        o += ",\"dyn\":[";
        for (int t = 0; t < nt; ++t) { if (t) o += ','; num(std::round(m.dynGr[t] * 10) / 10); }
        o += "],\"userLevels\":[";
        bool firstLevel = true;
        for (int t = 0; t < nt; ++t) for (int k = 0; k < maxInserts; ++k) {
            const auto& level = m.userLevels[t][k];
            if (level.prog < 0) continue;
            if (!firstLevel) o += ',';
            firstLevel = false;
            o += '['; num(t); o += ','; num(k); o += ','; num(level.prog);
            o += ','; num(std::round(level.input * 10000) / 10000);
            o += ','; num(std::round(level.output * 10000) / 10000); o += ']';
        }
        o += "],\"groups\":[";
        for (int g = 0; g < numGroups; ++g) { if (g) o += ','; o += "{\"peak\":"; num(std::round(m.groupPeak[g] * 1000) / 1000); o += ",\"dyn\":"; num(std::round(m.groupGr[g] * 10) / 10); o += '}'; }
        o += "],\"pads\":[";
        for (int t = 0; t < nt; ++t) {
            if (t) o += ',';
            o += '[';
            for (int p = 0; p < 8; ++p) { if (p) o += ','; num(std::round(m.padPeak[t][p] * 1000) / 1000); }
            o += ']';
        }
        o += ']';
        o += "},\"remix\":{\"state\":\"";
        static const char* const RS[4] = { "IDLE", "ARMED", "RUNNING", "ENDING" };
        o += RS[std::clamp(s.remix.state, 0, 3)];
        o += "\",\"mode\":";
        if (s.remix.mode >= 0 && s.remix.mode < RM_COUNT) { o += '"'; o += REMIX_MODES[s.remix.mode]; o += '"'; } else o += "null";
        o += ",\"target\":"; num(s.remix.target);
        o += ",\"progress\":"; num(std::round(s.remix.progress * 1000) / 1000);
        o += ",\"preview\":"; o += s.remix.preview ? "true" : "false";
        o += ",\"transition\":"; o += s.remix.transition ? "true" : "false";
        o += ",\"startIn\":"; num(std::round(s.remix.startIn * 100) / 100); // (sixteenths: armed, until it starts)
        o += ",\"left\":"; num(std::round(s.remix.left * 100) / 100);       // (running, until it ends)
        o += '}';
    }
    o += ",\"speechNow\":{\"k\":";
    o += Json(std::string(s.speechK, strnlen(s.speechK, sizeof s.speechK))).dump();
    o += ",\"word\":";
    o += Json(std::string(s.speechWord, strnlen(s.speechWord, sizeof s.speechWord))).dump();
    o += ",\"f1\":"; num(s.speechF1);
    o += ",\"f2\":"; num(s.speechF2);
    o += ",\"t\":"; num(s.speechT);
    o += ",\"area\":[";
    for (int j = 0; j < 44; ++j) { if (j) o += ','; num(std::round(s.speechArea[j] * 100) / 100); }
    o += "],\"velum\":"; num(std::round(s.speechVelum * 100) / 100);
    o += ",\"voice\":"; num(std::round(s.speechVoice * 100) / 100);
    o += "},\"resample\":"; num(s.resample);
    o += ",\"samplesVersion\":"; num(samplesVer);
    o += ",\"songVersion\":"; num(songVer);
    o += ",\"params\":[";
    for (int i = 0; i < numParams; ++i) { if (i) o += ','; num(paramFromJson(doc, i)); }
    o += ']';
    if (withTape) {
        float env[256];
        eng->tapeEnvelope(env, 256);
        o += ",\"tape\":[";
        for (int i = 0; i < 256; ++i) { if (i) o += ','; std::snprintf(b, sizeof b, "%.3f", double(env[i])); o += b; }
        o += "],\"tapeSecs\":";
        num(double(eng->tapeLength()) / eng->sampleRate());
    }
    o += '}';
    return o;
}

} // namespace s88
