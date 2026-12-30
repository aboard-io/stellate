// The engine as a C API for WebAssembly (wasm/build.sh): the browser runs the same Studio and Engine as the plugin,
// in an AudioWorklet (ui/worklet.js). Commands are Studio::call's, as JSON text: s88_call("setSong", "[\"{...}\"]")
// returns the result as JSON text. No JUCE, no threads: calls and audio run on the worklet's thread in turn.
#include "SingerNet.h"
#include "Studio.h"
#include "MidiQueue.h"
#include "SampleImport.h"
#include "PlayerNet.h"
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <string>
#include <utility>
#include <vector>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define S88_API extern "C" EMSCRIPTEN_KEEPALIVE
EM_JS(int, inAudioWorklet, (), {
    return typeof AudioWorkletProcessor !== 'undefined';
});
EM_JS(void, sungProgress, (int percent), {
    if (globalThis.s88SungProgress) globalThis.s88SungProgress(percent);
});
#else
#define S88_API extern "C"
#endif

namespace {
std::unique_ptr<s88::Studio> studio;
std::vector<float> outL, outR, inL, inR; // (in: the microphone's, for the AUDIO track's recorder; section 44)
bool inOn = false;
s88::MidiEvent midi[256];
int midiCount = 0;
std::string result;
std::string tapErr;
std::vector<uint8_t> tapBuf;
int maxBlock = 128;
std::vector<int32_t> moutData; // (MIDI out, section 60: s88_midi_out)
std::vector<float> stems;      // (an export's: s88_stems)
} // namespace

/// Prepare one engine for this WebAssembly instance. Call before rendering.
/// @param sampleRate Audio frames per second, usually the AudioContext rate.
/// @param block Maximum frames per render call. A nonpositive value selects 128.
/// Reacquire buffer pointers after initialization.
S88_API void s88_init(double sampleRate, int block) {
    maxBlock = block > 0 ? block : 128;
    s88::heap::begin();
#ifdef __EMSCRIPTEN__
    // A lazy WebAssembly compiler can defer the MIDI, BUILT and membrane
    // render paths until the first key. Compile them before signalling ready.
    // Destroy this small session before constructing the user's studio so no
    // samples, random state, buffers or transport commands pass between them.
    if (!studio) {
        auto primer = std::make_unique<s88::Studio>();
        primer->prepare(sampleRate, 128);
        primer->setSong(std::string(R"({"v":4,"tracks":[{"mode":0,"patch":{"algo":11,"ops":[
            {"type":"BUILT","level":100,"inst":{"instrument":"head","parts":[
                {"id":"b","kind":"bus"},{"id":"d","kind":"ddsp","set":{"program":163,"morphTarget":163}},
                {"id":"f","kind":"filter.svf"}],"joins":[{"excite":"d","on":"b"}],
                "radiate":[{"from":"b","to":"f"}],"play":{"exciters":["d"]}}}]}}]})"));
        float left[128], right[128];
        const s88::MidiEvent key {0, 0x90, 60, 96};
        primer->engine().process(left, right, nullptr, 128, &key, 1);
        s88::heap::keep(0);
    }
#endif
    if (!studio) studio = std::make_unique<s88::Studio>();
    studio->prepare(sampleRate, maxBlock);
#ifdef __EMSCRIPTEN__
    const bool worklet = inAudioWorklet() != 0;
    studio->engine().live(worklet);
    if (worklet) studio->requestPieces(); // A first note can precede the sample bank listings.
#endif
    outL.assign(size_t(maxBlock), 0.f);
    outR.assign(size_t(maxBlock), 0.f);
    inL.assign(size_t(maxBlock), 0.f);
    inR.assign(size_t(maxBlock), 0.f);
    tapErr.reserve(96);
    midiCount = 0;
    moutData.reserve(size_t(s88::Engine::maxMidiOut) * 3 + 3); // (the audio thread never allocates)
}

// The sample library: samples.json's text and samples.wav's bytes, both in the heap. This, the wavetables and a card of
// samples may be given their list alone: no bytes, and the size of the file's data. s88_need then says what is wanted of it
// Whole, they are copied: 0, and what was there stays, if there is no room for that
static bool bankFits(const uint8_t* bytes, int size) { return bytes == nullptr || size <= 0 || s88::heap::fits(size_t(size) + size_t(size) / 16, size_t(size)); }
S88_API int s88_load_library(const char* json, const uint8_t* bytes, int size) {
    if (!studio) studio = std::make_unique<s88::Studio>();
    if (!bankFits(bytes, size)) return 0;
    return studio->loadLibrary(json != nullptr ? json : "[]", bytes, size_t(size > 0 ? size : 0)) ? 1 : 0;
}

// The wavetable ROM: tables.json's text and tables.wav's bytes
S88_API int s88_load_tables(const char* json, const uint8_t* bytes, int size) {
    if (!studio) studio = std::make_unique<s88::Studio>();
    if (!bankFits(bytes, size)) return 0;
    return studio->loadTables(json != nullptr ? json : "{}", bytes, size_t(size > 0 ? size : 0)) ? 1 : 0;
}

// A card of samples (THE GM CARD, section 58) or a PlayerNet neural ROM card ("S88PNET1"):
// its name, its list's text and its data's bytes (size 0: taken out).
S88_API int s88_load_card(const char* name, const char* json, const uint8_t* bytes, int size) {
    if (!studio) studio = std::make_unique<s88::Studio>();
    const std::string nm = name != nullptr ? name : "";
    if (size <= 0) { studio->dropCard(nm); return 0; }
    // A card can come back after the song has taken some of its old space.
    // Make room for the copy under the same ceiling as the song.
    const size_t length = size;
    if (bytes && !s88::heap::more(length + length / 16, length)) return 0;
    if (bytes == nullptr && studio->netAgain(nm)) return 1;
    if (bytes == nullptr) return studio->loadCard(nm, json != nullptr ? json : "{}", nullptr, size_t(size)); // (its list alone: Pieces.h)
    if (size >= 20 && (std::memcmp(bytes, "S88PNET1", 8) == 0 || std::memcmp(bytes, "S88PNET2", 8) == 0 || std::memcmp(bytes, "S88VOX4", 7) == 0)) {
        return s88::pnet::registry().loadCard(bytes, size_t(size)) ? 1 : 0;
    }
    if (s88::singer::Card::is(bytes, size_t(size))) return studio->loadSinger(bytes, size_t(size)) ? 1 : 0; // (THE SINGER's)
    return studio->loadCard(nm, json != nullptr ? json : "{}", bytes, size_t(size));
}

/// Send a command to the studio on the worklet thread.
/// @param cmd Command name, for example `setSong`.
/// @param argsJson JSON array of arguments. Invalid input behaves like `[]`.
/// @return Borrowed JSON text. Copy it before the next call. An unknown command returns `null`.
S88_API const char* s88_call(const char* cmd, const char* argsJson) {
    if (!studio) { result = "null"; return result.c_str(); }
    bool ok = false;
    result.clear();
    result.shrink_to_fit(); // the previous answer can be megabytes
    // JSON.stringify writes base64 verbatim. Borrow that field directly
    // from the caller until return, parsing only the small trailing arguments.
    if (cmd && argsJson && (!std::strcmp(cmd,"importWav") || !std::strcmp(cmd,"importPcm")) &&
        argsJson[0]=='[' && argsJson[1]=='"') {
        const char* begin=argsJson+2;
        const char* end=std::strpbrk(begin, "\"\\");
        if (end && *end=='"' && std::strlen(end)<4096) {
            const auto tail=s88::Json::parse(std::string("[null")+(end+1),&ok);
            studio->lacked=false;
            result=std::to_string(ok && tail.isArray() ? s88::importEncoded(*studio,
                {begin,size_t(end-begin)}, !std::strcmp(cmd,"importPcm"),tail) : -1);
            return result.c_str();
        }
    }
    if (const size_t n = argsJson ? std::strlen(argsJson) : 0; n > 100000) { // (a song, or a sound in letters: read only if there is room for it)
        const s88::SongNeed need = s88::songNeed(argsJson, n);
        if (!studio->makeRoom(need.doc + std::max(need.doc + need.reading(), 2 * need.song), need.piece())) { // (as Studio::songFits: said once, for all of it)
            const s88::LeftOut l { cmd && (!std::strcmp(cmd, "setSong") || !std::strcmp(cmd, "replaceSong")) ? "song" : "edit", "", "" };
            result = "{\"error\":\"" + s88::say(l) + "\"}";
            return result.c_str();
        }
    }
    s88::Json args = s88::Json::parse(argsJson != nullptr ? argsJson : "[]", &ok);
    if (!ok || !args.isArray()) args = s88::Json::array();
    // Only the main browser worklet delegates its fixed takes. Export,
    // node and offline rendering finish them before setSong returns.
    if (cmd && !std::strcmp(cmd,"sungCancel")) {
        studio->sung.cancel(args[0].integer(0));
        return "true";
    }
    if (cmd && !std::strcmp(cmd,"sungJobs")) {
        studio->sung.defer=true;
        s88::Json jobs=s88::Json::array();
        for (;;) {
            auto job=studio->sung.job();
            if (job.isNull()) break;
            jobs.push(std::move(job));
        }
        result=jobs.dump();
        return result.c_str();
    }
#ifdef __EMSCRIPTEN__
    if (cmd && !std::strcmp(cmd,"sungFind")) {
        const auto* m=studio->media().find(args[0]["media"].integer(-1));
        result=s88::sungFind(studio->sung.cache,m,args[0],sungProgress).dump();
        return result.c_str();
    }
#endif
    bool handled = false;
    studio->lacked = false;
    const s88::Json r = studio->call(cmd != nullptr ? cmd : "", args, handled);
    result = handled ? r.dump() : "null";
    if (handled && !r.isNull() && result == "null") result = "{\"error\":\"" + s88::say({ "work", "an answer as long as that", "" }) + "\"}"; // (there was no room to write it)
    return result.c_str();
}

// Pieces of the big files (Pieces.h). What the song lacks and has not asked for, as JSON: [[id, file, at, bytes], ...], or ""
S88_API const char* s88_need(int includePending) {
    static std::string need;
    need = studio ? studio->need(includePending != 0) : "";
    return need.c_str();
}
// where a piece's bytes go (0: it is not wanted now); 0 bytes: it cannot come
S88_API uint8_t* s88_piece(int id, int bytes) { return studio ? studio->pieceRoom(id, size_t(bytes > 0 ? bytes : 0)) : nullptr; }
// those put in are taken up, and the song has them
S88_API int s88_pieces_done() { return studio && studio->piecesDone() ? 1 : 0; }
// the command just given wanted sounds that are not here yet: give what s88_need says, then the command again
S88_API int s88_lacked() { return studio && std::exchange(studio->lacked, false) ? 1 : 0; }

// A MIDI message for the next block, at a frame offset in it
S88_API void s88_midi(int offset, int status, int d1, int d2) {
    s88::queueExternal(midi, midiCount, s88::MidiEvent{ offset, uint8_t(status), uint8_t(d1), uint8_t(d2) });
}

// 1: what comes now is played as it is made (Engine::live)
S88_API void s88_live(int is) { if (studio) studio->engine().live(is != 0); }
/// Render pending MIDI events into `s88_out_left()` and `s88_out_right()`.
/// @param n Frames to render, capped at the block size from `s88_init`.
/// A nonpositive count leaves the pending events in the queue.
S88_API void s88_process(int n) {
    if (!studio || n <= 0) return;
    n = n > maxBlock ? maxBlock : n;
    studio->engine().setInput(inOn ? inL.data() : nullptr, inOn ? inR.data() : nullptr);
    studio->engine().process(outL.data(), outR.data(), nullptr, n, midi, midiCount);
    midiCount = 0;
}
// MIDI out (section 60): the last block's events, 3 ints each: the frame in the block, port << 8 | bytes, and the
// bytes (b0 << 16 | b1 << 8 | b2). Returns how many; s88_midi_out_data() points at them
S88_API int s88_midi_out() {
    if (!studio) return 0;
    const s88::Engine::MidiOut* ev = nullptr;
    const int n = studio->engine().midiOut(ev);
    moutData.resize(size_t(n) * 3 + 3);
    for (int i = 0; i < n; ++i) {
        moutData[size_t(i) * 3] = ev[i].offset;
        moutData[size_t(i) * 3 + 1] = ev[i].port << 8 | ev[i].n;
        moutData[size_t(i) * 3 + 2] = ev[i].b[0] << 16 | ev[i].b[1] << 8 | ev[i].b[2];
    }
    return n;
}
S88_API int32_t* s88_midi_out_data() { return moutData.data(); }
// An outside clock (section 60: MIDI clock in, ui/clockin.js) for the next block, as the plugin's host gives it: playing,
// the tempo, the place in sixteenths; valid 0: none (the machine's own clock)
S88_API void s88_host_clock(int valid, int playing, double bpm, double pos16) {
    if (!studio) return;
    if (valid) studio->engine().setHostClock(playing != 0, bpm, pos16);
    else studio->engine().clearHostClock();
}
/// Enable stem capture before offline export. After each render block, read
/// the stereo pairs in order: tracks, buses, then the mix before the master.
/// @param on 1 captures after the faders. 2 captures before inserts and EQ. Zero releases the view.
/// @return Borrowed float buffer, or null when disabled or uninitialized.
/// Copy samples before rendering the next block. Reacquire the buffer after
/// changing capture settings. Read channel spacing with `s88_stem_layout(3)`.
S88_API float* s88_stems(int on) {
    if (!studio) return nullptr;
    stems.assign(on ? size_t(s88::Engine::stemCount) * 2 * size_t(maxBlock) : 0, 0.f);
    studio->engine().setStems(on ? stems.data() : nullptr, maxBlock, on == 2);
    return on ? stems.data() : nullptr;
}
/// Query the stem buffer layout.
/// @param k Select 0 for track count, 1 for bus count, 2 for the reserved
/// field (zero), or 3 for the stride in frames per channel.
S88_API int s88_stem_layout(int k) { return k == 0 ? s88::numTracks : k == 1 ? s88::numBuses : k == 2 ? 0 : maxBlock; }
// A take (Take.h), in and out by its bytes: a piece put in (meta: as audioPut's), its id or -1; a part's
// frames, 65536 to a part, interleaved (0: no such part), good until the next call
S88_API int s88_take_put(int id, const char* meta, const float* x, int frames) {
    if (!studio) return -1;
    bool ok = false;
    const s88::Json m = s88::Json::parse(meta ? meta : "{}", &ok);
    return ok && x != nullptr && frames >= 0 ? studio->takePut(id, m, x, size_t(frames)) : -1;
}
S88_API int s88_sung_build(int id,const char* request) {
    if (!studio) return 0;
    auto& store=studio->mediaForRestore();
    store.items.erase(-1);
    if (!request) return 0;
    const auto* m=store.find(id);
    if (!m || !m->take) return 0;
    auto take=s88::SungStore::make(studio->sung.cache,*m,s88::Json::parse(request));
    if (!take) return 0;
    store.items[-1].take=std::move(take);
    return 1;
}
S88_API const float* s88_take_part(int id, int k) {
    const s88::Media* m = studio ? studio->media().find(id) : nullptr;
    if (!m || !m->take || k < 0 || size_t(k) >= m->take->count()) return nullptr;
    if (m->take->stereo()) return m->take->parts[size_t(k)].get();
    if (studio->away(id) && !m->take->has(size_t(k))) return nullptr; // (the page has it)
    static std::vector<float> out(size_t(s88::Take::partFrames) * 2);
    for (long i = 0; i < s88::Take::partFrames; ++i) {
        const long f = k * s88::Take::partFrames + i;
        out[2*i] = m->take->at(f, 0);
        out[2*i+1] = m->take->at(f, 1);
    }
    return out.data();
}
S88_API int s88_take_part_frames(int id, int k) { // (the last part is as long as what is in it)
    const s88::Media* m = studio ? studio->media().find(id) : nullptr;
    return m && m->take && k >= 0 && size_t(k) < m->take->count() ? int(std::min(s88::Take::partFrames, m->take->n - long(k) * s88::Take::partFrames)) : 0;
}
// The input for the next block (the browser's microphone, section 44): the worklet writes n frames here and says on
S88_API float* s88_in_left() { return inL.data(); }
S88_API float* s88_in_right() { return inR.data(); }
S88_API void s88_input(int on) { inOn = on != 0; }
S88_API float* s88_out_left() { return outL.data(); }
S88_API float* s88_out_right() { return outR.data(); }

// The message thread's chores (recorded notes, ramps into the song, garbage), then the status as JSON text
S88_API const char* s88_status(int withTape) {
    if (!studio) { result = "null"; return result.c_str(); }
    studio->idle();
    static std::string text; // (its room is kept: this is made thirty times a second)
    studio->statusInto(text, withTape != 0);
    return text.c_str();
}

// The same chores, then the status in numbers: the words that have changed (Studio::statusPacket), or 0: none has
S88_API const uint32_t* s88_status_numbers(int withTape) {
    if (!studio) return nullptr;
    studio->idle();
    return studio->statusPacket(withTape != 0);
}

// Whether the engine may be left alone until it is told something (Studio::resting)
S88_API int s88_resting() { return studio && !inOn && studio->resting() ? 1 : 0; }

// (the chores alone, while nobody reads what the engine says)
S88_API void s88_idle() { if (studio) studio->idle(); }

// Engine taps (Taps.h): zero-JSON binary readout for watched places only.
S88_API int s88_tap_watch(int placeKind, int index, int slot, int kind) {
    if (!studio) { tapErr = "Engine is not ready."; return -1; }
    tapErr.clear();
    const s88::TapPlace pl { uint8_t(placeKind < 0 ? 3 : placeKind > 3 ? 3 : placeKind), int8_t(index), int16_t(slot) };
    const s88::TapKind kd = s88::TapKind(kind < 0 ? 0 : kind >= s88::TAP_KINDS ? s88::TAP_KINDS - 1 : kind);
    auto& taps = studio->engine().taps();
    const size_t bytes = (taps.activeCount() + 1) * (s88::TapBank::PACK_BYTES / s88::TapBank::MAX_WATCHERS);
    if (taps.activeCount() < s88::TapBank::MAX_WATCHERS && tapBuf.capacity() < bytes) { // (here, for s88_tap_pack is called between blocks)
        if (!s88::heap::spare(bytes, bytes)) { tapErr = "There is no memory left for a meter."; return -1; }
        tapBuf.reserve(bytes);
    }
    return taps.watch(pl, kd, &tapErr);
}
S88_API int s88_tap_stop(int id) {
    return studio && studio->engine().taps().stop(id) ? 1 : 0;
}
S88_API void s88_tap_stop_all() {
    if (studio) studio->engine().taps().stopAll();
}
S88_API int s88_tap_active() {
    return studio ? studio->engine().taps().activeCount() : 0;
}
S88_API int s88_tap_pack(int id) {
    if (!studio) return 0;
    tapBuf.clear();
    if (id >= 0) studio->engine().taps().packOne(id, tapBuf);
    else studio->engine().taps().packAll(tapBuf);
    return int(tapBuf.size());
}
S88_API const uint8_t* s88_tap_data() { return tapBuf.data(); }
S88_API const char* s88_tap_error() { return tapErr.c_str(); }
#ifdef __EMSCRIPTEN__
// What the module's memory holds, in bytes, for a test and a meter: 0 all it has ever needed (its own data and stack, and
// the heap to its highest point), 1 what is in use now of the heap, 2 its own data and stack, 3 the memory there is
#include <malloc.h>
#include <unistd.h>
extern "C" char __heap_base;
// the most the memory may ever be, in bytes (Heap.h; before s88_init). And room asked for, for a text that did not fit: 1, there is now
S88_API void s88_heap_top(double most) { s88::heap::top(size_t(std::max(0.0, most))); }
S88_API int s88_heap_ask(int bytes) { return studio && bytes > 0 && studio->makeRoom(size_t(bytes), size_t(bytes)) ? 1 : 0; }
S88_API double s88_heap(int which) {
    const double own = double(reinterpret_cast<uintptr_t>(&__heap_base));
    if (which == 3) return double(s88::heap::size());
    return which == 0 ? double(reinterpret_cast<uintptr_t>(sbrk(0))) : which == 1 ? double(mallinfo().uordblks) : own;
}
#endif
