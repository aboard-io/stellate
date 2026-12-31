// What things take, before they are made (Reckon.h). The sizes were measured at 48 kHz, with a tenth more on them; what is a
// length of sound goes with the rate.
#include "Reckon.h"
#include "AdvanceNotice.h"
#include "Graph.h"
#include "Drone.h"
#include "FxLib.h"
#include "Insert.h"
#include "LabImpulses.h"
#include "Json.h"
#include "Looplab.h"
#include "MicroFrame.h"
#include "MicroProg.h"
#include "Model.h"
#include "Micro.h"
#include "Net.h"
#include "Pdc.h"
#include "Tabletop.h"
#include "table/Bodies.h"
#include <cmath>
#include <cstring>

namespace s88 {
using heap::KB;
using heap::MB;

namespace {
double longer(double sr) { return std::max(1.0, sr / 48000); }
Need kb(double n, double piece, double sr) { return { size_t(n * longer(sr) * KB), size_t(piece * longer(sr) * KB) }; }

// a program of the library's (FxLib.h)
Need libNeed(int type, double sr) {
    if(isLab(type)) {
        Need n(96*KB,96*KB);
        if(type==INS_MODLAB) n+=kb(256,48,sr);
        if(type==INS_BEATLAB) n+=kb(4300,1510,sr); // 11.27 stereo seconds in total, largest contiguous ring 4 s + 16 frames
        if(type==INS_VERBLAB) n+=kb(1560,390,sr);
        if(type==INS_DELAYLAB) n+=kb(sr>50000 ? 3840 : 2520,1260,sr); // (its lines are powers of two: over 48 kHz they are half as long again)
        if(type==INS_FREQLAB) n+=Need(2*sizeof(mc::Machine)+48*KB,2*sizeof(mc::Machine)+48*KB);
        if(lab::blockOf(type)==lab::Block::filter) {
            size_t line=2048;
            while(double(line)<sr/20+3) line*=2;
            n+=Need(4*line*sizeof(float)+16*KB,2*line*sizeof(float));
        }
        return n;
    }
    switch (type) {
    default: return kb(24, 8, sr);
    }
}
// one of the pack's programs (Insert.h, PackSet), and the set that it stands in
Need packNeed(int type, double sr) {
    switch (type) {
    default: return kb(32, 16, sr);
    }
}
Need convolverNeed(const InsertSlot& s, double sr, bool verblab = false) {
    const bool own = s.mode >= (verblab ? lab::VERBLAB_IR_SAMPLE : CONV_SAMPLE);
    double secs = own ? s.irData && s.irRate > 0 ? double(s.irData->size()) / s.irRate : 0 : (verblab ? lab::verblabIrSecs(s.mode) : mc::impulseSecs(s.mode));
    secs = std::min(secs, mc::CONVOLVER_SECS);
    size_t piece = 0;
    const size_t bytes = mc::insertConvolverBytes(long(secs * sr) + 1, own ? 1 : 2, 2, piece);
    // Verblab already owns its pre-delay. The temporary reverb that
    // prints a room is gone before the spectra are built (LabSpace.h).
    // Keep room for the impulse and allocator rounding on long spectra.
    Need n(bytes + bytes / 10, piece);
    n.brief = size_t(secs * sr) * (own ? 4 : 16);
    n.piece = std::max(n.piece, size_t(secs * sr) * 8);
    return n;
}
} // namespace

Need sendNeed(int type, double sr) {
    switch (type) {
    case FX_HALL: case FX_PLATE: case FX_ROOM: case FX_GATED: case FX_SHIMMER: return kb(820, 52, sr);
    case FX_REVERSE: return kb(530, 230, sr);
    default: return kb(60, 26, sr);
    }
}

Need programNeed(const mc::Prog& p, double sr) {
    Need n(sizeof(mc::Machine) + 80 * KB + p.code.size() * 2 * KB, 64 * KB);
    for (double secs : p.lines) n += Need(size_t(std::max(0.0, secs) * sr + 256) * sizeof(float), size_t(~0u));
    for (const auto& name : p.natives) {
        int mode = 0;
        InsertSlot s;
        s.type = mc::nativeType(name, &mode);
        s.mode = mode;
        if (s.type > INS_OFF && s.type != INS_USER) n += insertNeed(s, Song(), sr);
    }
    for (const auto& i : p.irs) n += Need(size_t(i.secs * sr) * 80 + 32 * KB, 256 * KB);
    for (int size : p.frames) n += Need(size_t(size) * 200, 64 * KB);
    return n;
}

Need rackNeed(const graph::Program& p, double sr) {
    if (p.voiceBytes > 0) return { p.voiceBytes, std::max(p.voiceBytes / 8, size_t(64 * KB)) }; // (made once, to see if it can be: NetKind.cpp)
    Need n(16 * KB, 16 * KB);
    for (const auto& s : p.slots) {
        const std::string& name = s.d != nullptr ? s.d->name : s.name;
        InsertSlot of;
        if (name.compare(0, 3, "fx:") == 0) for (int t = 1; t < INS_COUNT; ++t) if (name.compare(3, std::string::npos, INSERT_NAMES[t]) == 0) of.type = t;
        if(name=="fx:lab") {
            of.type=insertTypeIndex(s.config["lab"].str(""));
            if(!isLab(of.type)) of.type=INS_OFF;
            for(int i=0;i<insertKnobs(of.type);i++) of.p[i]=float(s.config["p"][size_t(i)].num(insertUnset(of.type,i)));
            for(const auto& k:s.config["cv"].items()) if(k.integer(-1)==157) of.labReturn=true;
        }
        if (name == "dronelab") {
            n += kb(9400, 1240, sr);
            n += drone::Unit::insertsNeed(*drone::read(s.config["drone"].str("")), nullptr, sr);
            continue;
        }
        n += of.type != INS_OFF ? insertNeed(of, Song(), sr) : Need(48 * KB, 24 * KB);
    }
    return n;
}

Need tabletop::bodiesNeed() { return { Bodies::needs(false), Bodies::needs(true) }; }
Need insertNeed(const InsertSlot& s, const Song& song, double sr) {
    Need n(sizeof(InsertProc) + 2 * KB, sizeof(InsertProc));
    const int t = s.type;
    if (t == INS_OFF || t >= INS_COUNT) return t == INS_OFF ? Need() : n;
    if (insertWide(t)) n += Need(sizeof(GridFade), sizeof(GridFade));
    if (insertRinged(t)) n += kb(620, 300, sr);
    if (fxl::isLib(t)) n += libNeed(t, sr);
    if ((t==INS_VERBLAB || t==INS_DELAYLAB) && s.send.canHold())
        n+=Need((size_t(sr*2.01)+4)*8+256,size_t(sr*2.01)*8+32);
    if(t==INS_VERBLAB) {
        switch(int(lab::norm(s.p[4])*11+.5)) {
        case 5: n+=sendNeed(FX_REVERSE,sr); break;
        case 6: n+=kb(70,18,sr); break;
        case 8: case 9: n+=kb(320,45,sr); break;
        case 11: n+=kb(212,0,sr); break;
        case 10: {
            auto ir=s;
            ir.mode=int(lab::norm(s.p[53])*lab::VERBLAB_IR_SAMPLE+.5);
            n+=convolverNeed(ir,sr,true);
            break;
        }
        }
    }
    if(lab::needsReturn(s)) n+=kb(380,380,sr);
    else if (InsertProc::packed(t)) n += packNeed(t, sr);
    if (insertCanLate(s, song, sr)) n += Need(size_t(PdcLine::room(insertMostLate(s, song, sr))) * 2 * sizeof(float), 256 * KB);
    switch (t) {
    case INS_PITCHLAB: n += kb(2000, 400, sr); break; // (the same whatever it is set to)
    case INS_LOOPLAB: n += Need(16 * Looplab::pageBlock * Looplab::chunks(sr,song) + sizeof(Looplab) + 128 * KB, Looplab::pageBlock); break;
    case INS_NOTICE: n += Need(size_t(2450 * KB) + size_t(notice::lead(s.p[notice::EARLY], song.bpm, sr)) * 160, 520 * KB); break;
    case INS_USER:
        if (s.drone) { n += kb(9400, 1240, sr); n += drone::Unit::insertsNeed(*s.drone, nullptr, sr); } // (both its sides, its echo and its hall; and its own effects)
        else if (s.tabletop) { n += tabletop::roomNeed(*s.tabletop, sr); if (tabletop::goes(*s.tabletop)) n += tabletop::bodiesNeed(); } // (its things, each made once, and what goes about among them)
        else if (s.fourth) n += kb(140, 96, sr);
        else if (s.net) {
            if (const graph::Checked c = graph::check(*s.net); c.ok) {
                n += rackNeed(*c.prog, sr);
                if (c.prog->anyShared) n += Need(c.prog->sharedBytes, c.prog->sharedBytes / 4);
            }
        } else if (s.prog >= 0 && s.prog < int(song.micro.size()) && song.micro[size_t(s.prog)].ok) {
            const mc::Prog& p = song.micro[size_t(s.prog)];
            n += programNeed(p, sr);
            if (p.latency > 0 || p.late.k >= 0 || p.late.lo > 0 || p.late.samples > 0) n += Need(size_t(PdcLine::room(insertMostLate(s, song, sr))) * 2 * sizeof(float), 256 * KB);
        }
        break;
    default: break;
    }
    return n;
}

// ---------------------------------------------------------------- a song
// A value is 16 bytes in its list, or with its name 28 in the module (Json.h); a list grows by doubling, so some of it is
// empty. A text over 10 letters is somewhere else.
namespace {
constexpr size_t VALUE = 24, MEMBER = 44, TEXT = 24;
struct Count { size_t values = 0, members = 0, texts = 0, letters = 0, patches = 0, tracks = 0, patterns = 0, objects = 0, regions = 0; }; // (objects: most of a song's are its notes)
// what the song is made with, from the document's places: its sounds are much the most
SongNeed of(const Count& c, size_t text) {
    SongNeed n;
    n.text = text;
    n.doc = c.values * VALUE + c.members * MEMBER + c.texts * TEXT + c.letters;
    // Compiled DSP state, modulation, velocity response and selection masks.
    n.song = c.regions * 2048 + sizeof(Song) + 180 * KB + c.patches * sizeof(Patch) + c.tracks * sizeof(Track) + c.patterns * sizeof(Pattern) + c.objects * (sizeof(NoteEv) + 24) + c.values * 8 + c.letters;
    return n;
}
void walk(const Json& j, const std::string& key, Count& c, int deep) {
    if (j.isString()) { ++c.values; if (j.str().size() > 10) ++c.texts, c.letters += j.str().size() + 1; return; }
    if (j.isArray()) {
        c.values += 1 + j.size() / 2;
        if (key == "patterns") c.patterns += j.size();
        if (key == "tracks") c.tracks += j.size();
        if (key == "regions") c.regions += j.size();
        if (key == "kit") c.patches += j.size();
        if (key == "sounds" || key == "layers" || key == "presets") c.patches += j.size();
        for (const Json& x : j.items()) walk(x, key == "patterns" || key == "tracks" ? std::string() : key, c, deep + 1);
        return;
    }
    if (j.isObject()) {
        ++c.objects;
        if (key == "patch") ++c.patches;
        for (const auto& m : j.members()) { ++c.members; if (m.first.size() > 10) ++c.texts; walk(m.second, m.first, c, deep + 1); }
        return;
    }
    ++c.values;
}
} // namespace

SongNeed songNeed(const Json& doc) { Count c; walk(doc, "", c, 0); return of(c, 0); }

// (of the text alone: its commas and brackets counted, and the names that make a sound or a pattern)
SongNeed songNeed(const char* s, size_t size) {
    Count c;
    bool in = false;
    size_t from = 0;
    for (size_t i = 0; i < size; ++i) {
        const char x = s[i];
        if (in) {
            if (x == '\\') { ++i; continue; }
            if (x != '"') continue;
            in = false;
            const size_t n = i - from;
            if (n > 10) ++c.texts, c.letters += n + 1;
            if (i + 1 < size && s[i + 1] == ':') {
                ++c.members;
                const auto is = [&](const char* k) { return n == std::strlen(k) && std::strncmp(s + from, k, n) == 0; };
                if (is("ops")) ++c.patches;       // (every sound has its operators)
                else if (is("notes")) ++c.patterns;
                else if (is("patterns")) ++c.tracks;
            }
            continue;
        }
        if (x == '"') { in = true; from = i + 1; }
        else if (x == '{') ++c.values, ++c.objects;
        else if (x == ',' || x == '[') ++c.values;
    }
    SongNeed n = of(c, size);
    n.values = jsonValues({ s, size });
    return n;
}

std::string say(const LeftOut& l) {
    const std::string on = l.where.empty() ? std::string() : " on " + l.where, goes = ". The song plays without it.";
    if (l.kind == "effect" || l.kind == "send") return "There is no memory left for the " + l.what + on + goes;
    if (l.kind == "instrument") return "There is no memory left for the instrument" + on + ". It is silent.";
    if (l.kind == "notes") return "There is less memory left than the song's notes want. Fewer of them sound at once.";
    if (l.kind == "transitions") return "There is no memory left for the transitions" + goes;
    if (l.kind == "delays") return "There is no memory left to line the tracks up behind a late effect. The song plays without that.";
    if (l.kind == "sound") return "There is no memory left for the sound " + l.what + ". It is silent.";
    if (l.kind == "take") return "There is no memory left for the recording " + l.what + ".";
    if (l.kind == "work") return "There is no memory left for " + l.what + ".";
    if (l.kind == "loopLength") return "Not enough memory for longer loops" + on + ". Your takes are safe. Try a shorter length.";
    if (l.kind == "loop") return "There is no memory left for another loop.";
    if (l.kind == "song") return "This song is too large for the memory there is. The one before it plays on.";
    return "There is no memory left for this change. The song plays on as it was.";
}

} // namespace s88
