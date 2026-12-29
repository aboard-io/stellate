// Every engine command the screen sends, by name, as JSON (ui/bridge.js documents them). Plugin.cpp and
// WasmApi.cpp both come here; they add only what is theirs (files, dialogs, decoding audio files).
#include "Mangles.h"
#include "Micro.h"
#include "MicroRest.h"
#include "Kinds.h"
#include "Built.h"
#include "Studio.h"
#include "SampleImport.h"
#include "Heap.h"
#include "SingerNet.h"
#include <set>
#include "Words.h"
#include "Dests.h"
#include "AcousticModels.h"
#include "SmartMix.h"
#include "SmartListen.h"
#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdlib>
#include <cstring>

namespace s88 {

std::string base64Encode(const uint8_t* d, size_t n) {
    static const char* T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string o;
    o.reserve((n + 2) / 3 * 4);
    for (size_t i = 0; i < n; i += 3) {
        const uint32_t v = uint32_t(d[i]) << 16 | (i + 1 < n ? uint32_t(d[i + 1]) << 8 : 0) | (i + 2 < n ? d[i + 2] : 0);
        o += T[(v >> 18) & 63];
        o += T[(v >> 12) & 63];
        o += i + 1 < n ? T[(v >> 6) & 63] : '=';
        o += i + 2 < n ? T[v & 63] : '=';
    }
    return o;
}

std::vector<uint8_t> base64Decode(const std::string& s) {
    std::vector<uint8_t> o;
    o.reserve(s.size() * 3 / 4);
    uint32_t v = 0;
    int bits = 0;
    for (char c : s) {
        int x;
        if (c >= 'A' && c <= 'Z') x = c - 'A';
        else if (c >= 'a' && c <= 'z') x = c - 'a' + 26;
        else if (c >= '0' && c <= '9') x = c - '0' + 52;
        else if (c == '+' || c == '-') x = 62;
        else if (c == '/' || c == '_') x = 63;
        else continue;
        v = v << 6 | uint32_t(x);
        bits += 6;
        if (bits >= 8) { bits -= 8; o.push_back(uint8_t((v >> bits) & 255)); }
    }
    return o;
}

Json Studio::sampleMeta(int i) const {
    const Sample& s = bnk.samples[size_t(i)];
    Json o = Json::object();
    o.set("index", i);
    o.set("name", s.name);
    o.set("group", s.group);
    o.set("cat", s.cat);
    o.set("vel", s.vel);
    o.set("rr", s.rr);
    o.set("rate", s.rate);
    o.set("root", s.root);
    o.set("loop", s.loop >= 0 ? Json(s.loop) : Json());
    o.set("len", int(s.length()));
    if (s.right) o.set("channels", 2);
    o.set("user", s.user);
    o.set("lo", s.lo);
    o.set("hi", s.hi);
    o.set("tune", double(s.tune));
    o.set("loopEnd", s.loopEnd >= 0 ? Json(s.loopEnd) : Json());
    if (!s.card.empty() && s.stored == 1) o.set("card", s.card); // (a card put in: THE GM CARD, section 58)
    if (s.slices.empty()) o.set("slices", Json());
    else { Json sl = Json::array(); for (int x : s.slices) sl.push(x); o.set("slices", sl); }
    return o;
}

Json Studio::paramsJson() const {
    Json out = Json::array();
    for (int i = 0; i < numPerformTargets; ++i) {
        char id[32], nm[32];
        const ParamInfo p = paramInfo(i, id, nm);
        Json o = Json::object();
        o.set("index", i); o.set("id", std::string(p.id)); o.set("name", std::string(p.name));
        o.set("min", double(p.min)); o.set("max", double(p.max)); o.set("def", double(p.def)); o.set("host", i < numParams);
        out.push(o);
    }
    return out;
}

Json Studio::call(const std::string& cmd, const Json& a, bool& handled) {
    handled = true;
    auto I = [&](size_t k, int d = 0) { return a[k].isNumber() ? a[k].integer(d) : d; };
    auto D = [&](size_t k, double d = 0) { return a[k].isNumber() ? a[k].num(d) : d; };
    auto B = [&](size_t k) { return a[k].isNumber() ? a[k].num() != 0 : false; };
    using C = Command;
    if (cmd == "scala") return scala(a[0]);
    if (cmd == "setSong") {
        // Only the first bare setSong after Stop opens a new performance.
        // The screen specifies edit (0) or open (1) even when stopped.
        const bool reset = a.size() < 2 ? openNextSong : B(1);
        const bool ok = a[0].isString() ? setSong(a[0].str(), B(1), reset) : setSong(Json(a[0]), B(1), reset);
        if (ok) openNextSong = false;
        return ok;
    }
    if (cmd == "replaceSong") { // (at the next bar while playing: docs/STELLATE88.md 34)
        bool ok = true;
        Json j = a[0].isString() ? Json::parse(a[0].str(), &ok) : Json(a[0]);
        return ok && replaceSong(std::move(j), B(1));
    }
    if (cmd == "getSong") return songJson(true);
    if (cmd == "ownSong") { // (the song without what is only heard, for the host to save; null: there is nothing in it that is)
        bool ok = true;
        Json j = a[0].isString() ? Json::parse(a[0].str(), &ok) : Json(a[0]);
        return ok && ownSong(std::move(j));
    }
    if (cmd == "backToOwn") return backToOwn();
    if (cmd == "pageSong") return a[0].isString() && pageSong(a[0].str(), I(1, -1));
    if (cmd == "getPageSong") return pageSong();
    if (cmd == "setValues") return setValues(a[0]);
    if (cmd == "editSong") return editSong(a[0]);
    if (cmd == "knobSteps") { // (an insert's type by its number: which of its knobs go to a new place at once, the others along the way there: Turning.h)
        Json r = Json::array();
        for (int q = 0; q < insertCapacity; ++q) if (knobSteps(I(0, 0), q)) r.push(Json(double(q)));
        return r;
    }
    if (cmd == "net.units") return unit::describe(); // (Unit.h: every unit a NET patch may use, its inputs, outputs and ports)
    if (cmd == "net.check") { // {net: a patch or a cube, or its text}: whether it plays, why not, a voice's slots
        const Json& n = a[0].isObject() && a[0].has("net") ? a[0]["net"] : a[0];
        const graph::Checked c = graph::check(n.isString() ? n.str() : n.dump());
        Json r = Json::object(); r.set("ok", c.ok); r.set("why", c.why); r.set("slots", c.ok ? c.prog->cost : 0);
        return r;
    }
    if (cmd == "net.library") { Json r = Json::array(); for (int i = 0; i < graph::libraryCount(); ++i) { bool g = false; r.push(Json::parse(graph::libraryText(i), &g)); } return r; }
    if (cmd == "status") return statusJson(true);
    if (cmd == "play") { openNextSong = false; command({ C::Play, I(0), int(B(1)) }); return true; } // (a render says how many sixteenths it is: nothing written after them is played, however early; and true: for a file, Engine::sungIn)
    if (cmd == "stop") { openNextSong = true; command({ C::Stop }); return true; }
    if (cmd == "allOff") { command({ C::AllOff }); return true; }
    if (cmd == "allOffSoft") { command({ C::AllOffSoft }); return true; }
    if (cmd == "noteOn" || cmd == "liveNoteOn") { command({ cmd == "noteOn" ? C::NoteOn : C::LiveNoteOn, I(0), I(1, 60), I(2, 100), std::clamp(I(3,-1),-1,regions::maxRegions-1)+1 }); return true; }
    if (cmd == "noteOff" || cmd == "liveNoteOff") { command({ cmd == "noteOff" ? C::NoteOff : C::LiveNoteOff, I(0), I(1, 60), I(2, 64) }); return true; } // (2: the release velocity)
    if (cmd == "keyIn") { command({ C::KeyIn, I(0), I(1, 60), I(2, 100), I(3, 64) }); return true; } // (the screen's keys through the KEY ZONES: t, key, velocity (0 up), release velocity)
    if (cmd == "queuePattern") { command({ C::Queue, I(0), I(1) }); return true; }
    if (cmd == "say") { command({ C::Say, I(0) }); return true; }
    if (cmd == "transport") {
        const Json& o = a[0];
        auto field = [&](const char* k) { return o[k].isNumber() ? o[k].integer() : -1; };
        const int m = o["mode"].isString() ? (o["mode"].str() == "SONG" ? 1 : 0) : -1;
        setTransport(m, o.has("rec") ? int(o["rec"].num() != 0) : -1, o.has("metro") ? int(o["metro"].num() != 0) : -1, field("quant"));
        return true;
    }
    if (cmd == "fill") { command({ C::SetFill, int(B(0)) }); return true; }
    if (cmd == "monitor") { const Json& o = a[0]; monitorMono = o.isObject() && o.has("mono") ? o["mono"].num() != 0 : B(0); command({ C::SetMonitor, monitorMono ? 1 : 0 }); Json r = Json::object(); r.set("mono", monitorMono); return r; } // (section 35: a listen, not the song's)
    if (cmd == "modWheel") { C c { C::SetModWheel }; c.x = float(D(0)); command(c); return true; }
    if (cmd == "pitchBend") { // (t, semitones, key?: of that held key alone, or of the whole track)
        if (!a[1].isNumber() || !std::isfinite(D(1))) return false;
        C c { C::SetBend, I(0), std::clamp(I(2, -1), -1, 127) + 1 };
        c.x = float(std::clamp(D(1), -96., 96.));
        return command(c);
    }
    if (cmd == "mpe") { // (Mpe.h) {lower, upper: member channels; bend, masterBend: semitones}: what is named is set; the zones as they are
        const Json& o = a[0];
        const uint32_t now = eng->mpeNow.load();
        int lo = int(now & 15), up = int(now >> 4 & 15), bend = int(now >> 8 & 127), mb = int(now >> 16 & 127);
        if (o.isObject()) {
            if (o["lower"].isNumber()) lo = std::clamp(o["lower"].integer(0), 0, 15);
            if (o["upper"].isNumber()) up = std::clamp(o["upper"].integer(0), 0, 15);
            if (lo + up > 14 && up > 0) (o["upper"].isNumber() && !o["lower"].isNumber() ? lo : up) = std::max(0, 14 - (o["upper"].isNumber() && !o["lower"].isNumber() ? up : lo)); // (sixteen channels, two of them masters)
            if (o["bend"].isNumber()) bend = std::clamp(o["bend"].integer(48), 0, 96);
            if (o["masterBend"].isNumber()) mb = std::clamp(o["masterBend"].integer(2), 0, 96);
            if (o.has("lower") || o.has("upper") || o.has("bend") || o.has("masterBend")) {
                eng->mpeNow.store(uint32_t(lo | up << 4 | bend << 8 | mb << 16)); // (the audio thread says it again when it has it)
                C c { C::Mpe }; c.a = lo; c.b = up; c.c = bend; c.d = mb;
                command(c);
            }
        }
        Json r = Json::object();
        r.set("lower", lo); r.set("upper", up); r.set("bend", bend); r.set("masterBend", mb);
        return r;
    }
    if (cmd == "midiOut") { // (section 60) {clock: the ports the clock goes to, bit p-1 port p; offsets: [ms] a port (the plugin's delay)}
        const Json& o = a[0];
        if (o.isObject() && o["clock"].isNumber()) eng->clockOutMask = std::clamp(o["clock"].integer(0), 0, 15);
        if (o.isObject() && o["offsets"].isArray()) for (size_t p = 0; p < 4 && p < o["offsets"].size(); ++p) eng->outOffsetMs[p] = std::clamp(o["offsets"][p].integer(0), -500, 500);
        if (o.isObject() && o.has("clockIn")) eng->clockInOn = o["clockIn"].num() != 0; // (the native machine: MIDI clock in leads, section 60.4)
        Json r = Json::object(), off = Json::array();
        for (const auto& x : eng->outOffsetMs) off.push(x.load());
        r.set("clock", eng->clockOutMask.load());
        r.set("offsets", off);
        r.set("clockIn", eng->clockInOn.load());
        return r;
    }
    if (cmd == "select") { eng->selected = std::clamp(I(0), 0, numTracks - 1); return true; }
    if (cmd == "settings") {
        const Json& o = a[0];
        if (o.isObject()) {
            if (o.has("follow")) eng->follow = o["follow"].num() != 0;
            if (o.has("byChannel")) eng->byChannel = o["byChannel"].num() != 0;
            if (o.has("syncToHost")) eng->syncToHost = o["syncToHost"].num() != 0;
            if (o.has("selected")) eng->selected = std::clamp(o["selected"].integer(0), 0, numTracks - 1);
            if (o.has("pdc")) eng->pdcOn = o["pdc"].num() != 0; // (section 69: the delay compensation, a listen)

        }
        Json r = Json::object();
        r.set("follow", eng->follow.load());
        r.set("byChannel", eng->byChannel.load());
        r.set("syncToHost", eng->syncToHost.load());
        r.set("selected", eng->selected.load());
        r.set("pdc", eng->pdcOn.load());
        r.set("mode", mode == 1 ? "SONG" : "PATTERN");
        r.set("rec", rec != 0);
        r.set("metro", metro != 0);
        r.set("quant", quant);
        r.set("concertGrand", true);
        r.set("modelVoices", true);
        r.set("songVersion", songFormat); // the newest song version the engine reads (Model.h)
        r.set("maxTracks", numTracks);

        r.set("sampleRate", eng->sampleRate());
        return r;
    }
    if (cmd == "limits") { if ((a[0].isObject() || a[0].isString()) && !setLimits(a[0])) return false; return limitsJson(); } // song.limits: shown, or set (SongLimits.h)
    if (cmd == "budget") return budgetJson(); // section 22: the pool, the costs, ROM and RAM
    if (cmd == "cpu") { // MEMORY's CPU (Prof.h): the last second of audio, each part's ms of work in it (parts false: timed from now on)
        CpuReport c;
        Json r = Json::object();
        if (!eng->cpu(c) || c.blocks == 0) { r.set("ready", false); return r; }
        r.set("ready", true);
        r.set("seconds", c.seconds); r.set("blockMs", c.blockMs); r.set("blocks", c.blocks); r.set("late", c.late);
        r.set("total", c.total); r.set("peak", c.peak); r.set("parts", c.parts);
        Json v = Json::array(), in = Json::array();
        for (int t = 0; t < numTracks; ++t) { v.push(c.voices[t]); in.push(c.inserts[t]); }
        r.set("voices", v); r.set("inserts", in);
        r.set("strips", c.strips); r.set("groups", c.groups); r.set("sends", c.sends); r.set("master", c.master);
        r.set("slots", c.slots); r.set("slotsPeak", c.slotsPeak); r.set("pool", c.pool);
        r.set("sampleRate", eng->sampleRate());
#ifdef __EMSCRIPTEN__
        r.set("engine", "wasm");
#else
        r.set("engine", "native");
#endif
        return r;
    }
    if (cmd == "startResample") return startResample(I(0, -1), I(1, 2));
    if (cmd == "finishResample") { finishResample(); return true; }
    if (cmd == "grabTape") return grabTape(D(0, 4), D(1, 4));
    if (cmd == "chop") {
        // chop(si, how[, bpm, sixteenths]): how 'TRANSIENTS' (or 'AUTO'), a number of even parts (2..32), or 'GRID': a slice
        // every so many sixteenths at the tempo (section 31)
        const std::string hs = a[1].isString() ? a[1].str() : "";
        const bool grid = hs == "GRID";
        const int how = hs == "AUTO" || hs == "TRANSIENTS" ? 0 : grid ? 0 : std::clamp(a[1].isString() ? std::atoi(hs.c_str()) : I(1, 8), 2, Bank::maxSlices);
        Json out = Json::array();
        for (int x : chop(I(0), how, grid ? std::max(20.0, D(2, 120)) : 0, grid ? std::max(0.25, D(3, 1)) : 0)) out.push(x);
        return out;
    }
    if (cmd == "slicesToKit") return slicesToKit(I(0), I(1));
    if (cmd == "importPcm" || cmd == "importWav")
        return importEncoded(*this, a[0].str(), cmd == "importPcm", a);
    // A stereo bounce already at the bank rate, normalized across both
    // channels. Publish only the complete sample, never a truncated prefix.
    if (cmd == "sampleBegin") {
        const int frames = I(0), rate = I(1);
        if (upload.ticket || rate < 1000 || rate > 48000 || frames <= 0 || frames > rate * sampleSecsFree
            || size_t(frames) > ramRoom() / 2 || !heap::more(size_t(frames) * 4 + 2 * heap::MB, size_t(frames) * 2)) return -1;
        upload.ticket = ++uploadId;
        upload.frames = frames;
        upload.rate = rate;
        upload.left.reserve(size_t(frames));
        upload.right.reserve(size_t(frames));
        return upload.ticket;
    }
    if (cmd == "samplePart") {
        if (!upload.ticket || I(0) != upload.ticket || I(1, -1) != int(upload.left.size())) return false;
        const auto d = base64Decode(a[2].str(""));
        if (d.empty() || d.size() % 4 || d.size() / 4 > size_t(upload.frames) - upload.left.size()) return false;
        for (size_t i = 0; i < d.size(); i += 4) {
            upload.left.push_back(int16_t(d[i] | d[i+1] << 8));
            upload.right.push_back(int16_t(d[i+2] | d[i+3] << 8));
        }
        return true;
    }
    if (cmd == "sampleEnd") {
        if (!upload.ticket || I(0) != upload.ticket) return -1;
        SampleUpload u = std::move(upload);
        upload = {};
        if (I(1) != u.rate || int(u.left.size()) != u.frames || u.left.size() > ramRoom() / 2) return -1;
        const int i = storeSample(bnk, {std::move(u.left), std::move(u.right)}, u.rate,
                                  sampleName(a[2].str("SAMPLE")), B(3));
        samplesChanged();
        return i;
    }
    // ---- the AUDIO track and the hard-disk recorder (section 44)
    if (cmd == "audioImport") { // base64 of a WAV or AIFF, a name -> the take's id; -1 (not one: the platform decodes it, audioImportPcm)
        const std::vector<uint8_t> b = base64Decode(a[0].str(""));
        return importAudio(b.data(), b.size(), a[1].str("TAKE"));
    }
    if (cmd == "audioImportPcm") { // base64 of float32 little-endian interleaved, its rate, channels, a name -> id
        const std::vector<uint8_t> b = base64Decode(a[0].str(""));
        const int ch = std::clamp(I(2, 2), 1, 8);
        std::vector<float> x(b.size() / 4);
        if (!x.empty()) std::memcpy(x.data(), b.data(), x.size() * 4);
        return importAudioPcm(x.data(), x.size() / size_t(ch), ch, D(1, 44100), a[3].str("TAKE"));
    }
    if (cmd == "sungFind")
        return sungFind(sung.cache,med.find(a[0]["media"].integer(-1)),a[0]);
    if (cmd == "sungState") return sung.state();
    if ((cmd == "audioPeaks" || cmd == "audioPcm" || cmd == "audioHash" || cmd == "audioEdit" || cmd == "audioCubeTake" || cmd == "tablePut") && !haveTake(I(0, -1))) return Json();
    if (cmd == "audioList") {
        Json out = Json::array();
        const std::set<int> off = unloaded(), used = mediaOfSong(doc);
        for (const auto& kv : media().items) {
            const Media& m = kv.second;
            Json o = Json::object();
            o.set("id", m.id); o.set("kind", m.kind == MEDIA_CUBE ? "CUBE" : "AUDIO"); o.set("name", m.name);
            o.set("frames", double(m.frames())); o.set("bytes", double(m.bytes()));
            if (m.take) {
                o.set("rate", m.rate());
                if (!m.take->packed.empty()) o.set("pack", 1);
                if (!m.take->mono.empty() && m.take->parts.empty()) o.set("mono", 1);
                if (away(m.id)) o.set("away", 1);
            }
            if (m.bpm > 0) o.set("bpm", m.bpm);
            if (m.kind == MEDIA_CUBE) { o.set("pts", m.pts); Json d = Json::array(); for (int k = 0; k < 3; ++k) d.push(m.dims[k]); o.set("dims", d); }
            o.set("used", used.count(m.id) > 0);
            o.set("loaded", !off.count(m.id));
            out.push(std::move(o));
        }
        return out;
    }
    if (cmd == "audioReserve") return med.next++; // a take streamed directly into browser storage
    if (cmd == "audioNext") { med.next = std::max(med.next, std::clamp(I(0, 1), 1, 0x3FFFFFFF)); return med.next; } // (the ids of takes to come from here on: takes kept elsewhere have the others)
    if (cmd == "audioPeaks") { // (id, from, to, cols) -> [lo, hi, ...] a column each (both sides' extremes, -1..1)
        const Media* m = media().find(I(0, -1));
        Json out = Json::array();
        if (m == nullptr || !m->take) return out;
        const long N = m->frames(), f0 = std::clamp(long(D(1, 0)), 0L, N), f1 = std::clamp(long(D(2, double(N))), f0, N);
        const int cols = std::clamp(I(3, 256), 1, 4096);
        for (int c = 0; c < cols; ++c) {
            const long a0 = f0 + (f1 - f0) * c / cols, a1 = std::max(a0 + 1, f0 + (f1 - f0) * (c + 1) / cols);
            float lo = 0, hi = 0;
            const long stride = std::max(1L, (a1 - a0) / 512); // (a wide column is read sparsely)
            for (long i = a0; i < std::min(a1, N); i += stride) for (int k = 0; k < 2; ++k) { const float v = m->take->at(i, k); lo = std::min(lo, v); hi = std::max(hi, v); }
            out.push(double(lo)); out.push(double(hi));
        }
        return out;
    }
    if (cmd == "audioPcm") { // (id, from?, to?, bits?) -> base64 of the frames, stereo float32 (or 16-bit) little endian: a long one in pieces (a cube: its frames, 16-bit)
        const Media* m = media().find(I(0, -1));
        if (m == nullptr || m->empty()) return Json();
        const long N = m->frames();
        const long f0 = std::clamp(long(D(1, 0)), 0L, N), f1 = std::clamp(long(D(2, double(N))), f0, N);
        if (m->take) {
            std::vector<float> x(size_t(f1 - f0) * 2);
            const float* p = nullptr;
            for (long i = f0; i < f1;) { const long n = m->take->run(i, f1 - i, p); std::copy_n(p, n * 2, x.data() + (i - f0) * 2); i += n; }
            if (I(3, 32) == 16) { std::vector<int16_t> q(x.size()); for (size_t i = 0; i < q.size(); ++i) q[i] = Take::to16(x[i]); return base64Encode(reinterpret_cast<const uint8_t*>(q.data()), q.size() * 2); }
            return base64Encode(reinterpret_cast<const uint8_t*>(x.data()), x.size() * 4);
        }
        return base64Encode(reinterpret_cast<const uint8_t*>(m->cube->data() + f0 * m->pts), size_t((f1 - f0) * m->pts) * 2);
    }
    if (cmd == "audioPut") { // (id, {name, bpm, rate; more, open: a piece of it} or {kind: CUBE, name, pts, dims}, base64) -> its id: a saved take or cube back with its id
        // (the plugin's state), or (0) under a new one (a song file opened: the screen points its clips at it)
        const int id = I(0, -1);
        const std::vector<uint8_t> b = base64Decode(a[2].str(""));
        if (a[1]["kind"].str("AUDIO") != "CUBE") { // (float32, stereo interleaved: 44.12)
            const bool small = a[1]["bits"].integer(32) == 16; // (or in 16 bits: a loop of tape)
            std::vector<float> x(b.size() / (small ? 2 : 4));
            if (small) for (size_t i = 0; i < x.size(); ++i) { int16_t v; std::memcpy(&v, b.data() + i * 2, 2); x[i] = float(v) / 32768; }
            else if (!x.empty()) std::memcpy(x.data(), b.data(), x.size() * 4);
            return takePut(id, a[1], x.data(), x.size() / 2);
        }
        if (id < 0 || b.size() < 4) return -1;
        Media m;
        m.id = id;
        m.kind = MEDIA_CUBE;
        m.name = a[1]["name"].str("CUBE").substr(0, 16);
        m.pts = std::clamp(int(a[1]["pts"].integer(1024)), 64, 2048);
        for (int k = 0; k < 3; ++k) m.dims[k] = std::clamp(int(a[1]["dims"][size_t(k)].integer(1)), 1, 8);
        auto v = std::make_shared<std::vector<int16_t>>(b.size() / 2);
        std::memcpy(v->data(), b.data(), v->size() * 2);
        m.cube = std::move(v);
        const int got = id > 0 ? (mediaForRestore().put(std::move(m)), id) : mediaForRestore().add(std::move(m));
        ++mediaVer;
        publish();
        return got;
    }
    if (cmd == "audioEdit") { // (id, op name, from, to, opts) -> the new take's id, -1 refused
        const int op = a[1].isString() ? audioEditIndex(a[1].str()) : I(1, -1);
        const int r = editAudio(I(0, -1), op, long(D(2, 0)), long(D(3, 0)), a[4]);
        return r;
    }
    // ---- ADD RESYNTH's analysis kept (57.8): (sample group) -> { hop, g, n, r, a } for the operator's "rs", null if none
    if (cmd == "resynthOf") {
        const int i = bnk.findGroup(a[0].str(""));
        int rr = 0;
        const int at = i >= 0 ? bnk.pick(i, 60, 100, 0, rr, 0) : -1;
        if (!have(at) || at < 0 || size_t(at) >= bnk.samples.size() || !bnk.samples[size_t(at)].data) return Json();
        Resynth r;
        kind::analyseResynth(bnk.samples[size_t(at)], r);
        if (r.frames < 1) return Json();
        Json o = Json::object(), ra = Json::array(), fr = Json::array();
        o.set("hop", std::round(double(r.hop) * 100) / 100); o.set("g", double(r.gain)); o.set("n", double(r.noise));
        for (int h = 0; h < numPartials; ++h) ra.push(double(r.ratio[size_t(h)]));
        for (int f = 0; f < r.frames; ++f) { Json x = Json::array(); for (int h = 0; h < numPartials; ++h) x.push(double(r.amp[size_t(f)][size_t(h)])); fr.push(x); }
        o.set("r", ra); o.set("a", fr);
        return o;
    }
    // ---- RESAMPLE TO CUBE (14.9, section 46)
    if (cmd == "audioCube") return startCube(I(0, -1), a[1].str("")); // (track, name) -> started; audioCubeStatus says when it is done
    if (cmd == "audioCubeStatus") { if (cubeJob) stepCube(); return cubeStatus(); } // (a poll renders a slice too: where nothing calls idle)
    if (cmd == "audioCubeCancel") { cancelCube(); return true; }
    if (cmd == "audioCubePicture") { // (id) -> the cube's frames for the screen: base64 int8, 256 points each (a song's drawn set's form)
        Json out = Json::array();
        const Media* m = media().find(I(0, -1));
        if (m == nullptr || m->kind != MEDIA_CUBE) return out;
        auto it = cubeSets.find(m->id);
        if (it == cubeSets.end()) it = cubeSets.emplace(m->id, cubeSet(*m, m->name)).first;
        const WaveSet& w = it->second;
        if (!w.raw) return out;
        std::vector<uint8_t> b(WaveSet::points);
        for (int f = 0; f < w.frames; ++f) {
            for (int i = 0; i < WaveSet::points; ++i) b[size_t(i)] = uint8_t(int8_t(std::clamp(std::lround((*w.raw)[size_t(f) * WaveSet::points + size_t(i)] * 127.0), -127L, 127L)));
            out.push(base64Encode(b.data(), b.size()));
        }
        return out;
    }
    if (cmd == "audioCubeTake") return cubeFromTake(I(0, -1), long(D(1, 0)), long(D(2, 0)), a[3].str("")); // (id, from, to, name) -> the cube's id, -1
    if (cmd == "audioClipboard") return double(clipboard ? clipboard->n : 0); // frames on the editor's clipboard
    if (cmd == "audioRecord") return recordAudio(I(0, -1), I(1, 0), a[2].isNumber() ? I(2, -1) : -1, I(3, 1));
    if (cmd == "audioRecStop") { command({ C::AudioRecStop }); return true; }
    // ---- THE LOOPER (section 60)
    // ---- THE TAPE TABLE (StudioTape.cpp)
    if (cmd == "tableAct") { const int k = tableAct(a[0].str(""), D(1, 0)); if (k < 0) return "FULL"; return k > 0; }
    if (cmd == "insertListen") {
        const int owner = I(0, -1), slot = I(1, -1), place = I(2, -1);
        if (place < 0 || place > 3 || owner < 0 || owner >= (place == 1 ? numBuses : numTracks)
            || slot < 0 || (place == 2 && slot >= maxPads)) return false; // (place 0 a track, 1 a bus, 2 a pad, whose insert is the last number, 3 the master)
        Command k { C::InsertListen, owner, slot, place, I(3, 0) };
        k.u = uint32_t(std::max(0, I(4, 0)));
        command(k);
        return true;
    }
    if (cmd == "tabletopHits") { // (the table as text, slot, from, to in sixteenths, a note or -1) -> [at, note, how hard ...]: what that thing would strike, for printing
        const auto spec = tabletop::read(a[0].str(""));
        Json out = Json::array();
        for (const auto& h : tabletop::hits(*spec, I(1, -1), D(2, 0), D(3, 16), std::clamp(D(4, 120), 20., 400.), eng->sampleRate(), I(5, -1), true)) { out.push(h.at); out.push(h.note); out.push(double(h.how)); }
        return out;
    }
    if (cmd == "tabletopHand") { // (track, insert, slot, PLUCK FINGER or HIT, key, how far along 0..1, how hard 0..1): a hand on the strings of a thing on the Table
        const std::string what = a[3].str("");
        const int act = what == "PLUCK" ? tabletop::PLUCK : what == "FINGER" ? tabletop::FINGER : what == "HIT" ? tabletop::HIT : -1, track = I(0, -1), slot = I(1, -1), thing = I(2, -1), key = I(4, 60);
        if (act < 0 || track < 0 || track >= numTracks || slot < 0 || slot > 255 || thing < 0 || thing >= tabletop::MOST_THINGS || key < 0 || key > 127) return false;
        command({ C::TableHand, track, slot | thing << 8, act, key << 10 | int(std::clamp(D(5, 0.5), 0., 1.) * 1000), 0, float(std::clamp(D(6, 0.6), 0., 1.)) });
        return true;
    }
    if (cmd == "tabletopThrow") { // (track, insert, which: brick ball coin mallet axe 0..4, from [x, y, z], how fast [x, y, z], how it turns, how it lies [x, y, z, w], which of the song's it was or -1) -> its number, or 0
        const int track = I(0, -1), slot = I(1, -1);
        if (track < 0 || track >= numTracks || slot < 0 || slot > 255) return 0;
        const auto vec = [&](size_t k, double most) { return tabletop::Vec { float(std::clamp(a[k][0].num(0), -most, most)), float(std::clamp(a[k][1].num(0), -most, most)), float(std::clamp(a[k][2].num(0), -most, most)) }; };
        tabletop::Turn t { float(a[6][0].num(0)), float(a[6][1].num(0)), float(a[6][2].num(0)), float(a[6][3].num(1)) };
        const float d = std::sqrt(t.x * t.x + t.y * t.y + t.z * t.z + t.w * t.w);
        t = d > 0.1f && d < 10 ? tabletop::Turn { t.x / d, t.y / d, t.z / d, t.w / d } : tabletop::Turn {};
        return double(eng->tabletopThrow(track, slot, I(2, -1), { vec(3, 1800), t }, vec(4, 1100), vec(5, 100), I(7, -1)));
    }
    if (cmd == "tabletopLies") { // (track, insert, the number of a throw) -> nothing while it flies, [] when it is gone, or [on which slot, x, y, z, how it lies x, y, z, w]
        const int track = I(0, -1), slot = I(1, -1);
        Json out = Json::array();
        if (track < 0 || track >= numTracks || slot < 0 || slot > 255) return out;
        const tabletop::Unit::Lain l = eng->tabletopLies(track, slot, uint32_t(std::max(0, I(2, 0))));
        if (l.is == l.ASKED || l.is == l.FLIES) return Json();
        if (l.is == l.LIES) for (float v : { float(l.on), l.at.at.x, l.at.at.y, l.at.at.z, l.at.turn.x, l.at.turn.y, l.at.turn.z, l.at.turn.w }) out.push(double(v));
        return out;
    }
    if (cmd == "tabletopWorn") { // (track, insert, slot) -> [what, which, how ...]: how worn a thing on the Table is by now, to be written down in the song (Put::worn)
        Json out = Json::array();
        const int track = I(0, -1), slot = I(1, -1);
        if (track < 0 || track >= numTracks || slot < 0 || slot > 255) return out;
        for (float v : eng->tabletopWorn(track, slot, I(2, -1))) out.push(double(v));
        return out;
    }
    if (cmd == "tabletopBroken") { // (track, insert, slot) -> twelves (tabletop::Unit::broken): what of it is broken by now, to be written down in the song as well
        Json out = Json::array();
        const int track = I(0, -1), slot = I(1, -1);
        if (track < 0 || track >= numTracks || slot < 0 || slot > 255) return out;
        for (double v : eng->tabletopBroken(track, slot, I(2, -1))) out.push(v);
        return out;
    }
    if (cmd == "fourthTouch") { // (track, slot, arbor or -1, how far it has been drawn, radians forward; how far out, mm): a finger on a wheel of the Fourth Hand
        // (slot: the insert it is, or the name of its module in the track's rack)
        const bool rack = a[1].isString();
        const int track = I(0, -1), slot = rack ? -1 : I(1, -1);
        if (track < 0 || track >= numTracks || (!rack && slot < 0)) return false;
        if (rack) { Command k { C::FourthTouch, track, -1, I(2, -1), int(std::clamp(D(4, 8), 0., 100.) * 100), 0, float(D(3, 0)) }; k.u = RackLook::tagOf(a[1].str().c_str()) & 0xffffff; command(k); return true; }
        command({ C::FourthTouch, track, slot, I(2, -1), int(std::clamp(D(4, 8), 0., 100.) * 100), 0, float(D(3, 0)) });
        return true;
    }
    if (cmd == "fourthHits") { // (the Fourth Hand as text, from, to in sixteenths) -> [at, meant, how, wheel, pin, lane, kind ...]: what will happen (wheel: the disc or the cam)
        const auto spec = fourth::read(a[0].str(""));
        Json out = Json::array();
        for (const auto& e : fourth::happens(*spec, D(1, 0), std::min(D(2, 16), D(1, 0) + 4096)))
            for (double v : { e.at, e.meant, double(e.how), double(e.wheel), double(e.pin), double(e.lane), double(e.kind) }) out.push(v);
        return out;
    }
    if (cmd == "tablePut") return tablePut(I(0, -1), long(D(1, 0)), D(2, 0));
    if (cmd == "tableSnapshot") { // (1: a little at a time, "MORE" until it is done)
        if (I(0, 0) == 0) { if (!syncTable(true)) return "FULL"; return tableTape(); }
        if (!syncTable() ) return "FULL";
        if (saveWorn(1 << 14) == 1) return "MORE";
        if (wornFull()) return "FULL";
        return tableTape();
    } // (to save it: song.tapeTable.tape, the worn tape written)
    if (cmd == "tableMap") { // (bins, from, to, video) -> the tape from one place to another (0..1: all of it), 5 bytes a part, base64: oxide left and right, roughness, dirt, level (remaining magnetism for video)
        std::vector<uint8_t> b(size_t(std::clamp(I(0, 512), 16, 4096)) * 5);
        eng->tapeTable().map(int(b.size() / 5), b.data(), std::clamp(D(1, 0), -1., 2.), std::clamp(D(2, 1), -1., 2.), I(3, 0) != 0);
        return base64Encode(b.data(), b.size());
    }
    if (cmd == "tableBark") { // (kind, points) -> the height of a bark round its log, 0..1, each side
        const int n = std::clamp(I(1, 256), 8, 1024), kind = tapeThingKind(a[0].str("PINE"));
        Json out = Json::array();
        for (int side = 0; side < 2; ++side) for (int i = 0; i < n; ++i) out.push(std::round(TapeTable::bark(kind, double(i) / n, side) * 1000) / 1000);
        return out;
    }
    if (cmd == "loopSnapshot") {
        syncLoops(true);
        for (const auto& p : passes) if (p.full) return "FULL";
        return loopsJson();
    }
    if (cmd == "loop") return loopAct(I(0, -1), a[1].str("CYCLE"));
    if (cmd == "loopCapture") {
        const int mask = I(0);
        if (mask <= 0 || mask >= (1 << numLoops) || !(mask & (mask - 1))) return false;
        for (int k = 0; k < numLoops; ++k)
            if ((mask & (1 << k)) && !loopBuffers(k)) return false;
        command({ C::Loop, mask, LOOP_CAPTURE });
        return true;
    }
    if (cmd == "loopSet") { // (k, key, value): level 0..200 (%), fade 0..100 (%), track -1..15 (-1 the master)
        const int k = I(0, -1);
        const std::string key = a[1].str("");
        if (k < 0 || k >= numLoops) return false;
        C c { C::Loop, k };
        if (key == "level") { c.b = LOOP_LEVEL; c.x = float(std::clamp(D(2, 100), 0.0, 200.0) / 100); }
        else if (key == "fade") { c.b = LOOP_FADE; c.x = float(std::clamp(D(2, 100), 0.0, 100.0) / 100); }
        else if (key == "track") { c.b = LOOP_TRACK; c.c = std::clamp(I(2, -1), -1, numTracks - 1); }
        else return false;
        command(c);
        return true;
    }
    if (cmd == "loopSelect") { C c { C::Loop, std::clamp(I(0, 0), 0, numLoops - 1), LOOP_SELECT }; command(c); return true; }
    if (cmd == "loopCc") { C c { C::Loop, 0, LOOP_CC, std::clamp(I(0, -1), -1, 127) }; command(c); return true; }
    if (cmd == "loopLearn") { C c { C::Loop, 0, LOOP_LEARN, B(0) ? 1 : 0 }; command(c); return true; }
    if (cmd == "loopKeep") return keepLoop(I(0, -1), I(1, -1), I(2, 0));
    if (cmd == "loopIo") { // ({io: samples the interface reports, trim: ms by hand, monitor}): section 61.5; the setting as it is now
        const Json& o = a[0];
        if (o.isObject() && o["io"].isNumber()) eng->ioLatency = std::clamp(int(o["io"].integer(0)), 0, 48000);
        if (o.isObject() && o["trim"].isNumber()) eng->loopTrimMs = std::clamp(int(o["trim"].integer(0)), -100, 100);
        if (o.isObject() && o.has("monitor")) { loopMonitor = o["monitor"].num() != 0; C c { C::Loop, 0, LOOP_MONITOR, loopMonitor ? 1 : 0 }; command(c); }
        Json r = Json::object();
        r.set("io", eng->ioLatency.load()); r.set("trim", eng->loopTrimMs.load()); r.set("monitor", loopMonitor);
        return r;
    }
    if (cmd == "audioGc") { // (ids): the takes the screen's history still points at; the rest (and none the song plays) go
        std::set<int> keep = mediaOfSong(doc);
        for (int id : mediaOfSong(ownDoc)) keep.insert(id);
        for (int id : pageMedia()) keep.insert(id);
        for (int id : tableTakes()) keep.insert(id);
        for (int id : loopTakes()) keep.insert(id); // (61.5: the loops' takes)
        for (const auto& v : a[0].items()) if (v.isNumber()) keep.insert(int(v.integer(-1)));
        const size_t n0 = media().items.size();
        mediaForRestore().keepOnly(keep);
        if (media().items.size() != n0) ++mediaVer;
        return double(n0 - media().items.size());
    }
    if (cmd == "audioHash") { const Media* m = media().find(I(0, -1)); return m ? double(mediaHash(*m)) : -1.0; }
    if (cmd == "sampleFit") {
        const int bytes = I(0,-1), scratch = I(1,-1);
        return bytes>=0 && scratch>=0 && size_t(bytes)<=ramRoom()*2 &&
            heap::more(size_t(bytes)+size_t(scratch), std::max(65536,I(2)));
    }
    if (cmd == "sampleGc") {
        // Only the editor's imports. Leave indices stable for history, the
        // playing bank, and subsequent user recordings, even across a gap.
        int freed=0;
        for (const auto& x:a[0].items()) {
            const int i=x.integer(-1);
            if (size_t(i)>=bnk.samples.size()) continue;
            auto& s=bnk.samples[i];
            if (!s.user || s.cat!="SFZ") continue;
            s=Sample{};
            s.user=true;
            s.name=s.group="Unused "+std::to_string(i);
            s.cat="EMPTY";
            s.data=std::make_shared<Frames>(std::vector<int16_t>(1),FrameRef::MADE16);
            ++freed;
        }
        if (freed) {
            while (!bnk.samples.empty() && bnk.samples.back().user && bnk.samples.back().cat=="EMPTY")
                bnk.samples.pop_back();
            bnk.index();
            samplesChanged();
        }
        return freed;
    }
    if (cmd == "sampleZone") {
        // sampleZone(i, {group, root, lo, hi, vel, rr, tune, loop: [start, end], peak}): an imported sample made a zone
        // of an instrument (the instrument importer, section 42: a folder of WAVs, an SFZ, a SoundFont). Its own
        // samples only. peak: its level (0..1 of full scale), so velocity layers keep theirs (an import is normalised)
        const int i = I(0, -1);
        if (i < 0 || size_t(i) >= bnk.samples.size() || !bnk.samples[size_t(i)].user) return false;
        Sample& s = bnk.samples[size_t(i)];
        const Json& o = a[1];
        if (o["sfz"].integer()==1) s.cat="SFZ";
        if (o["group"].isString() && !o["group"].str().empty()) s.group = o["group"].str().substr(0, 24);
        s.root = std::clamp(o["root"].integer(s.root), 0, 127);
        s.lo = std::clamp(o["lo"].integer(s.lo), 0, 127);
        s.hi = std::clamp(o["hi"].integer(s.hi), s.lo, 127);
        s.vel = std::clamp(o["vel"].integer(s.vel), 1, 127);
        s.rr = std::clamp(o["rr"].integer(s.rr), 1, 127);
        s.tune = float(std::clamp(o["tune"].num(s.tune), -1200.0, 1200.0));
        const int len = int(s.length());
        if (o["loop"].isArray()) {
            const int ls = std::clamp(o["loop"][0].integer(-1), -1, len), le = std::clamp(o["loop"][1].integer(len), 0, len);
            s.loop = ls >= 0 && le - ls >= 8 ? ls : -1;
            s.loopEnd = s.loop >= 0 ? le : -1;
        } else if (o["loop"].isNull() && o.has("loop")) { s.loop = -1; s.loopEnd = -1; }
        if (o["peak"].isNumber() && s.data && len > 0) {
            float pk = 0;
            for (float v : *s.data) pk = std::max(pk, std::fabs(v));
            if (s.right) for (float v : *s.right) pk = std::max(pk, std::fabs(v));
            const float want = float(std::clamp(o["peak"].num(1), 0.0, 1.0));
            if (pk > 0 && std::fabs(want - pk) > 1e-6f) {
                if (!heap::more((s.right ? 4 : 2)*s.length(), 2*s.length())) return false;
                auto scale = [&](std::shared_ptr<const Frames>& data) {
                    std::vector<int16_t> d(s.length());
                    for (size_t k = 0; k < d.size(); ++k) d[k] = int16_t(std::round((*data)[k] * want / pk * 32767));
                    data = std::make_shared<Frames>(std::move(d), FrameRef::MADE16);
                };
                scale(s.data);
                if (s.right) scale(s.right);
            }
        }
        bnk.index();
        samplesChanged();
        return true;
    }
    // ---- THE GM CARD (section 58): put in from its files (the platform's reader; the browser loads it itself, ui/web-backend.js)
    if (cmd == "card") { // (name, on) -> {in, samples, bytes, ...} | {error}
        std::string nm = a[0].str("GM"), file;
        for (char c : nm) file += char(std::tolower((unsigned char)c));
        if (nm != "GM" && nm != "ARCHIVE") { Json r = Json::object(); r.set("error", "no such card: " + nm); return r; } // (THE ARCHIVE CARD: section 76)
        if (a[1].isNumber() && a[1].num() == 0) dropCard(nm); // (true or 1: in; false or 0: out)
        else if (!cardIn(nm)) {
            std::vector<uint8_t> j, d;
            if (!readAsset || !readAsset("cards/" + file + ".json", j) || !readAsset("cards/" + file + ".bin", d)) { Json r = Json::object(); r.set("error", "the card's files are not here (cards/" + file + ".json, .bin)"); return r; }
            if (loadCard(nm, std::string(j.begin(), j.end()), d.data(), d.size()) <= 0) { Json r = Json::object(); r.set("error", "the card could not be read"); return r; }
        }
        const Json all = cardsJson();
        if (all.has(nm)) return all[nm];
        Json r = Json::object(); r.set("in", false); return r;
    }
    if (cmd == "cards") return cardsJson();
    if (cmd == "singer") {
        Json r = Json::object(), on = Json::array(), ids = Json::array(), loaded = Json::array();
        for (int k = 0; k < singer::SINGERS; ++k) if (pieces.cards[k]) loaded.push(k);
        for (int t = 0; last && t < last->nTracks; ++t) if (const Op* o = trackSinger(last->tracks[size_t(t)])) {
            Json group = Json::array();
            group.push(int(upperSinger(*o)));
            if (o->mixed) group.push(int(singer::ranges[upperSinger(*o)].partner));
            on.push(t);
            ids.push(std::move(group));
        }
        r.set("cards", std::move(loaded)); r.set("singers", std::move(ids));
        r.set("tracks", std::move(on)); r.set("read", eng->singerReadings());
        return r;
    }
    if (cmd == "gmProgram") return gmProgram(I(0, -1), I(1, -1)); // (t, p 0..127, 128 the drum kit) -> bool: the song changed (fetch it)
    if (cmd == "getSamples") {
        Json out = Json::array();
        for (int i = 0; i < int(bnk.samples.size()); ++i) out.push(sampleMeta(i));
        return out;
    }
    if (cmd == "getSample") {
        const int i = I(0, -1);
        if (!have(i) || i < 0 || size_t(i) >= bnk.samples.size()) return Json();
        Json meta = sampleMeta(i);
        const Sample& s = bnk.samples[size_t(i)];
        const size_t start = std::min(s.length(), size_t(std::max(0, I(1))));
        const size_t count = std::min(s.length()-start, size_t(std::max(0, I(2, int(s.length())))));
        std::vector<int16_t> pcm(count);
        for (size_t k = 0; k < pcm.size(); ++k) pcm[k] = int16_t(std::lround(std::clamp((*s.data)[start+k], -1.f, 1.f) * 32767));
        meta.set("pcm", base64Encode(reinterpret_cast<const uint8_t*>(pcm.data()), pcm.size() * 2));
        if (s.right) {
            for (size_t k = 0; k < pcm.size(); ++k) pcm[k] = int16_t(std::lround((*s.right)[start + k] * 32767));
            meta.set("right", base64Encode(reinterpret_cast<const uint8_t*>(pcm.data()), pcm.size() * 2));
        }
        return meta;
    }
    if (cmd == "launchScene") { // by id or index
        int i = I(0, -1);
        if (a[0].isString()) { i = -1; if (const Json* sc = doc.find("scenes")) for (size_t k = 0; k < sc->size(); ++k) if ((*sc)[k]["id"].str("") == a[0].str()) i = int(k); }
        return launchScene(i);
    }
    if (cmd == "locate") { // a section's index, or {bar, at}: bars of sixteen steps, to the step; at: where to leave from
        int bar = -1, step = 0, leave = -1;
        if (a[0].isObject()) {
            const auto steps = [&](const char* k) { const double v = a[0][k].num(-1); return v >= 0 && v < 1e6 ? int(std::lround(v * 16)) : -1; };
            const int to = steps("bar");
            if (to >= 0) { bar = to / 16; step = to % 16; }
            leave = steps("at");
        }
        else if (a[0].isNumber()) {
            const std::unique_ptr<Song> kept(new Song(songFromJson(doc))); // (a big thing for a small stack)
            const Song& s = *kept;
            const int k = I(0, -1);
            if (k >= 0 && k + 1 < int(s.sectionStart.size())) bar = s.sectionStart[size_t(k)];
        }
        if (bar < 0) return false;
        goingTo = bar; goingAt = ticks;
        C request { C::Locate, bar, step, leave + 1 };
        if (a[0].has("preview")) {
            request.preview = transitionFromJson(a[0]["preview"]);
            if (!request.preview.count) return false;
        }
        mode = 1;
        command(request);
        return true;
    }
    if (cmd == "loopScene") { mode = B(0) ? 0 : 1; command({ C::LoopScene, -1, int(B(0)) }); return true; }
    if (cmd == "motion") { // (param, [{t (steps), v}], play: ONCE|LOOP|PINGPONG)
        const int p = a[0].isString() ? paramIndex(a[0].str()) : I(0, -1);
        if (p < 0 || p >= numPerformTargets || !a[1].isArray()) return false;
        const std::string pl = a[2].str("ONCE");
        const int play = a[2].isNumber() ? std::clamp(I(2), 0, 2) : pl == "LOOP" ? 1 : pl == "PINGPONG" || pl == "PING-PONG" ? 2 : 0;
        const int n = std::min(int(a[1].size()), 64);
        if (n == 0) return false;
        command({ C::MotionBegin, p, play, n });
        // a point is {t (steps), v}, or [ms, v] as the screen captures it (ms into steps at the song's tempo)
        const double msPerStep = 60000.0 / bpmIn(doc["bpm"].num(120)) / 4;
        auto tOf = [&](const Json& pt) { return pt.isArray() ? pt[0].num(0) / msPerStep : pt["t"].num(0); };
        auto vOf = [&](const Json& pt) { return pt.isArray() ? pt[1].num(0) : pt["v"].num(0); };
        double t0 = tOf(a[1][0]), lastT = 0;
        for (int i = 0; i < n; ++i) {
            const Json& pt = a[1][size_t(i)];
            lastT = std::max(lastT, std::clamp(tOf(pt) - t0, 0.0, 4096.0)); // times from the first, never back
            C c { C::MotionPoint, p, i, int(std::lround(lastT * 1000)) };
            c.x = float(vOf(pt));
            command(c);
        }
        command({ C::MotionGo, p });
        return true;
    }
    if (cmd == "motionStop") { command({ C::MotionStop, a[0].isString() ? paramIndex(a[0].str()) : I(0, -1) }); return true; }
    if (cmd == "recordLane") return recordLane(I(0), I(1), a[2], a[3], a[4]);
    if (cmd == "smartMixHeard") { // (opts: {song, ...}) -> {ops, report}: SMART MIX with ears (SmartListen.h). This engine
        // plays the song to itself and is left holding it: for one of its own, never the one being listened to
        const Json opts = a[0].isObject() ? a[0] : Json::object();
        const Json d = migrateSong(opts["song"].isString() ? Json::parse(opts["song"].str()) : opts["song"]);
        if (!d.isObject()) return Json();
        return smart::smartMixHeard(*this, d, opts);
    }
    if (cmd == "smartMix") { // (opts?) -> {ops, report}: SMART MIX, from the song's notes and its parts' roles (SmartMix.h); nothing rendered.
        // opts.song: a song other than the one playing (BUILD's, before the screen takes it): its ops are on that song
        const Json opts = a[0].isObject() ? a[0] : Json::object();
        Json other;
        if (opts["song"].isObject() || opts["song"].isString()) other = migrateSong(opts["song"].isString() ? Json::parse(opts["song"].str()) : opts["song"]);
        const Json& d = other.isObject() ? other : doc;
        if (!d.isObject()) return Json();
        const std::unique_ptr<Song> kept(new Song(songFromJson(d))); // (a big thing for a small stack)
        Song& s = *kept;
        resolveAudio(s, med); // (section 44: where the AUDIO tracks' clips are)
        return smart::smartMix(s, d, opts);
    }
    if (cmd == "setModelFit") { // (physId, [p0..p7]) or ("reset") -> {ok}: live physical model fit parameter override
        if (a[0].isString() && a[0].str("") == "reset") {
            acoustic::resetFits();
            Json r = Json::object(); r.set("ok", true); return r;
        }
        const int id = I(0, -1);
        float vals[acoustic::FIT_DIM] = {};
        int n = 0;
        if (a[1].isArray()) {
            for (const Json& v : a[1].items()) {
                if (n < acoustic::FIT_DIM) vals[n++] = float(v.num(0));
            }
        }
        acoustic::setFit(id, vals, n);
        Json r = Json::object(); r.set("ok", id >= 31 && id <= 54); r.set("id", id); return r;
    }
    if (cmd == "builtCheck") { // (description) -> {ok, error, slots}: a BUILT instrument checked as the engine will build it (Built.h)
        const built::Checked& c = built::check(a[0].isObject() ? a[0].dump() : a[0].str(""));
        Json r = Json::object();
        r.set("ok", Json(bool(c.inst)));
        r.set("error", Json(c.error));
        r.set("slots", Json(c.slots));
        return r;
    }
    if (cmd == "render") return render(I(0), I(1), I(2, 0))["notes"]; // the notes: the screen's ghost notes (bars 0: its cycle)
    // ---- the words (spec 21.x): what each note of a pattern sings, typed text split into syllables, a word's sounds
    if (cmd == "words") return wordsOf(I(0), I(1), a[2].isObject() ? a[2] : Json());
    if (cmd == "lyricSplit") { // (text, lang) -> [{w, ph, src, unknown, word, wph}]
        const int lang = langFromName(a[1].str("EN"));
        std::map<std::string, std::string> ex;
        if (doc["pron"].isObject()) for (const auto& kv : doc["pron"].members()) if (kv.second.isString()) ex[cleanWord(kv.first)] = kv.second.str();
        Json r = Json::array();
        for (const auto& s : splitLyric(a[0].str(""), lang, &ex)) {
            Json o = Json::object();
            o.set("w", s.w); o.set("ph", s.ph); o.set("src", std::string(1, s.src)); o.set("unknown", s.unknown); o.set("word", s.word);
            o.set("wph", s.word.empty() ? std::string() : arpabet(pronounce(s.word, lang, &ex).ph));
            r.push(o);
        }
        return r;
    }
    if (cmd == "pron") { // (word, lang) -> {word, ph, src, alts: [the dictionary's]}: its sounds as sung, and where from
        const int lang = langFromName(a[1].str("EN"));
        std::map<std::string, std::string> ex;
        if (doc["pron"].isObject()) for (const auto& kv : doc["pron"].members()) if (kv.second.isString()) ex[cleanWord(kv.first)] = kv.second.str();
        const std::string w = cleanWord(a[0].str(""));
        const Pron p = pronounce(w, lang, &ex);
        Json o = Json::object(), alts = Json::array();
        o.set("word", w); o.set("ph", arpabet(p.ph)); o.set("src", std::string(1, p.src));
        if (lang == LANG_EN)
            for (const auto& v : cmuLookup(w)) { std::string s; for (const auto& x : v) s += (s.empty() ? "" : " ") + x; alts.push(s); }
        o.set("alts", alts);
        o.set("rules", lang == LANG_EN ? arpabet(nrlRules(w)) : std::string());
        return o;
    }
    if (cmd == "adoptFollow") return adoptFollow(migrateSong(a[0].isString() ? Json::parse(a[0].str()) : a[0]), I(1, 0) != 0); // (a song in, as v3, following where it can)
    if (cmd == "spell") { // (chord, prev notes?, low?) -> notes, the bass first
        Chord c;
        double beats = 4;
        const auto oct = keyOctave(doc["tuning"], doc["key"].integer(0), doc["scale"].str("MAJOR"));
        if (!chordFromJson(a[0], doc["key"].integer(0), doc["scale"].str("MAJOR"), c, beats, oct.get())) return Json::array();
        int prev[maxTones + 1], np = 0, out[maxTones + 1];
        for (const auto& x : a[1].items()) if (np <= maxTones && x.isNumber()) prev[np++] = std::clamp(x.integer(60), 0, 127);
        const int n = spellChord(c, prev, np, std::clamp(I(2, 48), 0, 115), out, oct ? oct->per : 12);
        Json r = Json::array();
        for (int i = 0; i < n; ++i) r.push(out[i]);
        return r;
    }
    if (cmd == "ramp") {
        const int p = a[0].isString() ? paramIndex(a[0].str()) : I(0, -1);
        if (p < 0) return false;
        int sm = -1;
        if (a[2].isString()) for (int k = 0; k < numSmooth; ++k) { if (a[2].str() == SMOOTH_NAMES[k]) sm = k; }
        else if (a[2].isNumber()) sm = I(2, -1);
        C c { C::Ramp, p, sm };
        c.x = float(D(1));
        command(c);
        return true;
    }
    // ---- DSP-88 TRANSITION (REMIX in the code): remix(mode, {length, quant, mix, target, seed, slice, curve, hold, amount,
    // edit}) and remixStop(now). quant END (the default): it runs the length up to the scene's end
    if (cmd == "remix") {
        const Json& r = doc["remix"];
        const Json& o = a[1];
        auto pick = [&](const char* key, const char* const* names, int n, int def) {
            const Json& v = o.has(key) ? o[key] : r[key];
            return v.isNumber() ? std::clamp(v.integer(def), 0, n - 1) : remixIndex(names, n, v.str(""), def);
        };
        C c { C::Remix };
        const Json& mj = o.has("mode") ? o["mode"] : r["mode"];
        c.a = a[0].isNumber() ? std::clamp(I(0, 0), 0, RM_COUNT - 1) : a[0].isString() ? remixModeIndex(a[0].str(), 0)
            : mj.isNumber() ? std::clamp(mj.integer(0), 0, RM_COUNT - 1) : remixModeIndex(mj.str(""), 0);
        c.b = pick("length", REMIX_LENGTHS, numRemixLen, 2);
        c.c = pick("quant", REMIX_QUANTS, numRemixQuant, RQ_END); // (missing: a TRANSITION, up to the scene's end)
        const double mx = o.has("mix") ? o["mix"].num(100) : r["mix"].num(100);
        c.x = float(std::clamp(mx > 1 || !o.has("mix") ? mx / 100 : mx, 0.0, 1.0));
        const int target = std::clamp((o.has("target") ? o["target"] : r["target"]).integer(-1), -1, numTracks - 1);
        const int hold = (o.has("hold") ? o["hold"] : r["hold"]).integer(0) ? 1 : 0;
        const int amount = int(std::lround(std::clamp((o.has("amount") ? o["amount"] : r["amount"]).num(50), 0.0, 100.0)));
        c.d = (target + 1) | hold << 8 | pick("slice", REMIX_SLICES, numRemixSlice, 0) << 12 | pick("curve", REMIX_CURVES, numRemixCurve, 1) << 16
              | amount << 20 | pick("edit", REMIX_EDITS, numRemixEdit, 0) << 27;
        c.u = uint32_t((o.has("seed") ? o["seed"] : r["seed"]).integer(1));
        if (c.b > r["length"].integer(-1) && eng->remixLonger(REMIX_LEN16[c.b])) publish(); // (longer than any the song has, perhaps: its ring is made first)
        command(c);
        return true;
    }
    if (cmd == "remixStop") { C c { C::RemixStop, a[0].isNumber() || a[0].type() == Json::Type::Bool ? int(a[0].num(0) != 0) : 0 }; command(c); return true; }
    if (cmd == "stutter") { C c { C::Stutter, int(B(0)), I(1, 2) }; c.x = float(a[2].isNumber() ? D(2) : 1.0); if (c.x > 1) c.x /= 100; command(c); return true; }
    if (cmd == "bake") return render(I(0), I(1), 0)["notes"]; // (the old name: render's notes)
    if (cmd == "noteEval") { // (49, MANGLER DESIGN: the tests) one run of a note program: [design {kind, nm}, inputs, salt, key, scale steps, chord {root, tones}, tuning?] -> [note, vel, shift, len, more]
        const NoteProg p = noteProgFromJson(a[0]);
        if (!p.ok) return Json(nullptr);
        int32_t in[NOTE_INS] = {}, out[4] = {};
        for (int k = 0; k < NOTE_INS; ++k) in[k] = int32_t(a[1][size_t(k)].integer(0));
        std::vector<int> sc;
        for (const Json& x : a[4].items()) sc.push_back(x.integer(0));
        if (sc.empty()) sc.push_back(0);
        Chord ch; ch.root = a[5]["root"].integer(0); ch.n = 0;
        for (const Json& x : a[5]["tones"].items()) if (ch.n < maxTones) ch.tones[ch.n++] = x.integer(0);
        const auto oct = a[6].isObject() ? keyOctave(a[6], 0, "MAJOR") : nullptr;
        const bool more = noteRun(p, in, uint32_t(a[2].num(0)), I(3) % (oct ? oct->per : 12), sc, ch, out, oct.get());
        Json r = Json::array();
        for (int k = 0; k < 4; ++k) r.push(Json(double(out[k])));
        r.push(Json(more ? 1.0 : 0.0)); // (an EMIT ended the run: another copy follows, inputs[14] one more)
        return r;
    }
    if (cmd == "voiceRun") { // (52, LIVE: the tests) a voice program run a sample at a time: [program, phase, rate a sample, four knobs 0..100, gate (a sample, or one), velocity] -> L, or null (not liveOk)
        const mc::Prog p = mc::fromJson(a[0]);
        if (!mc::liveOk(p)) return Json();
        mc::Machine m;
        m.load(p, 256);
        const size_t n = a[1].items().size();
        float k[mc::NKNOB];
        for (int q = 0; q < mc::NKNOB; ++q) k[q] = float(a[3][size_t(q)].num(q < 4 ? 0 : 50)); // (P5..P16 left out: 50, as a slot's)
        Json r = Json::array();
        for (size_t i = 0; i < n; ++i) {
            m.setRate(a[2].isArray() ? a[2][i].num(256) : a[2].num(256));
            if (a[4].isArray() || a[4].isNumber()) m.setNote(a[4].isArray() ? a[4][i].num(1) : a[4].num(1), a[5].num(1)); // (THE RACKS: the gate a sample, the velocity)
            const float x = float(a[1][i].num(0));
            float l = 0, rr = 0;
            m.run(&x, &x, &l, &rr, 1, k, 120, 0, 0);
            r.push(Json(double(l)));
        }
        return r;
    }
    if (cmd == "microRest") { // (49.13: the tests) may this program rest: { can, why, key, runs, still, pos, kept (instructions that go on) }
        const mc::Prog p = mc::fromJson(a[0]);
        const mc::Rest q = mc::restOf(p);
        int kept = 0;
        for (const mc::Ins& in : q.code) kept += in.op != mc::NOP;
        Json r = Json::object();
        r.set("ok", Json(p.ok)); r.set("can", Json(q.can)); r.set("why", Json(mc::whyWords(q.why))); r.set("key", Json(q.key)); r.set("settles", Json(q.settles)); r.set("free", Json(double(q.free.size())));
        r.set("runs", Json(q.runs)); r.set("still", Json(q.still)); r.set("pos", Json(q.pos)); r.set("kept", Json(double(kept))); r.set("of", Json(double(p.code.size())));
        return r;
    }
    if (cmd == "restingNow") { // (the tests) the inserts of a track whose program is asleep: [slot...]
        const int t = std::clamp(I(0, 0), 0, numTracks - 1);
        Json r = Json::array();
        for (int k = 0; k < eng->insertCount(t); ++k) if (eng->insertResting(t, k)) r.push(Json(double(k)));
        return r;
    }
    if (cmd == "restOn") { mc::Machine::restOn = I(0, 1) != 0; return Json(true); } // (the tests: nothing rests, to compare)
    if (cmd == "microVerify") { // (49.6: the tests) a program as the engine verifies it: { ok, cost, error, latency, late }
        const mc::Prog p = mc::fromJson(a[0]);
        Json r = Json::object();
        r.set("ok", Json(p.ok)); r.set("cost", Json(double(p.cost))); r.set("error", Json(p.error)); r.set("latency", Json(double(p.latency)));
        float kn[mc::NKNOB]; // (spec 69) its declared delay at the knobs given (a[1], 0..100; 50 the rest) and the rate (a[2])
        for (int q = 0; q < mc::NKNOB; ++q) kn[q] = q < int(a[1].items().size()) ? float(a[1][size_t(q)].num(50)) : 50.f;
        r.set("late", Json(double(mc::lateSamples(p, kn, a[2].isNumber() ? D(2) : 48000.0))));
        return r;
    }
    if (cmd == "microRun") { // (49, VOICE DESIGN: the tests) a DSP-88 program run on a block: [program, left, right, four knobs 0..100, rate, scale, key, voice, gate, velocity,
                             // (49.4) the KEY (mono, or null), the track's note, the song playing, [bpm, place, sixteenths a sample]] -> [left, right]
        mc::Prog p = mc::fromJson(a[0]);
        for (const auto& m : p.irs) if (!m.name.empty() && m.name[0] != '@' && !have(bnk.findGroup(m.name))) return Json();
        resolveImpulses(p, bnk); // (spec 73: a CONV on a sample heard outside a song too)
        mc::Machine m;
        m.load(p, a[4].isNumber() ? D(4) : 48000.0);
        if (a[5].isNumber()) m.setScale(a[5].integer(0xFFF), a[6].integer(0)); // (THE RACKS: QUANT's scale and key, DRIFT's voice)
        if (a[7].isNumber()) m.setVoice(uint32_t(a[7].integer(0)));
        if (a[8].isNumber()) m.setNote(D(8), a[9].num(1)); // (THE RACKS: KNOTE's gate and velocity)
        const size_t n = a[1].items().size();
        std::vector<float> inL(n), inR(n), outL(n), outR(n);
        for (size_t i = 0; i < n; ++i) { inL[i] = float(a[1][i].num(0)); inR[i] = float(a[2][i].num(0)); }
        std::vector<float> side;
        if (a[10].isArray()) { side.resize(n); for (size_t i = 0; i < n; ++i) side[i] = float(a[10][i].num(0)); m.setSide(side.data()); }
        if (a[11].isNumber() || a[12].isNumber()) m.setTrack(a[11].integer(-1), a[12].num(1) != 0);
        float k[mc::NKNOB];
        for (int q = 0; q < mc::NKNOB; ++q) k[q] = float(a[3][size_t(q)].num(q < 4 ? 0 : 50)); // (P5..P16 left out: 50, as a slot's)
        const bool tr = a[13].isArray();
        m.run(inL.data(), inR.data(), outL.data(), outR.data(), int(n), k, tr ? a[13][0].num(120) : 120, tr ? a[13][1].num(0) : 0, tr ? a[13][2].num(0) : 0);
        Json r = Json::array(), l = Json::array(), rr = Json::array();
        for (size_t i = 0; i < n; ++i) { l.push(Json(double(outL[i]))); rr.push(Json(double(outR[i]))); }
        r.push(std::move(l)); r.push(std::move(rr));
        return r;
    }
    if (cmd == "tapWatch") { // (placeKind, index, slot, kind) -> { id, error }
        const TapPlace pl { uint8_t(std::clamp(I(0, 3), 0, 3)), int8_t(I(1, 0)), int8_t(I(2, -1)) };
        const TapKind kd = TapKind(std::clamp(I(3, 0), 0, TAP_KINDS - 1));
        std::string err;
        const int id = eng->taps().watch(pl, kd, &err);
        Json r = Json::object();
        r.set("id", Json(double(id)));
        if (!err.empty()) r.set("error", Json(err));
        return r;
    }
    if (cmd == "rackLook") { // (serial, track, op, size, asks): [after, op, reg, block], or [slot, output]. RackLook.h
        RackLook::List l;
        l.serial = I(0, 0); l.track = I(1, -1); l.op = I(2, 0); l.size = I(3, 0);
        for (size_t i = 0; i < std::min(a[4].size(), size_t(RackLook::MOST)); ++i) {
            const Json& q = a[4][i];
            RackLook::Ask& k = l.ask[l.count++];
            if (q[0].isString()) { k.unit = RackLook::tagOf(q[0].str().c_str()); k.out = RackLook::tagOf(q[1].str().c_str()); continue; }
            k.after = int16_t(std::clamp(q[0].integer(-1), -1, 32767));
            k.op = uint8_t(std::clamp(q[1].integer(0), 0, 255));
            k.reg = uint8_t(std::clamp(q[2].integer(0), 0, 255));
            k.block = q[3].integer(0) != 0;
        }
        eng->lamps().ask(l);
        return true;
    }
    if (cmd == "tapStop") { // (id) -> bool
        return eng->taps().stop(I(0, -1));
    }
    if (cmd == "tapStopAll") {
        eng->taps().stopAll();
        return true;
    }
    if (cmd == "tapPack") { // (id?) -> base64 binary tap packet
        std::vector<uint8_t> buf;
        const int id = a.size() > 0 && a[0].isNumber() ? I(0, -1) : -1;
        if (id >= 0) eng->taps().packOne(id, buf);
        else eng->taps().packAll(buf);
        return buf.empty() ? Json("") : Json(base64Encode(buf.data(), buf.size()));
    }
    if (cmd == "mangles") { bool ok = false; return Json::parse(manglesTableJson(), &ok); }
    if (cmd == "voices") { bool ok = false; return Json::parse(voiceTypesJson(), &ok); } // the factory voices, their values
    if (cmd == "params") return paramsJson();
    if (cmd == "dests") { bool ok = false; return Json::parse(destsJson(), &ok); } // everything modulatable (Dests.h; model.js M.DESTS)
    handled = false;
    return Json();
}

} // namespace s88
