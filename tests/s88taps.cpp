// Engine taps tests (src/stellate88/Taps.h, docs/PLUGIN-STANDARD.md):
//   - Known sounds: level peak dB, 96-band log spectrum + shared FFT, exact internal gain reduction
//     for COMPRESSOR, NOISE GATE, LIMITER, MULTIBAND (3 bands), DEESSER, channel/group/master
//     dynamics, and SPL (USER) live registers; never inferred from in vs out.
//   - PDC-aligned key tap and key high-pass.
//   - Hits for track notes, noise gate, compressor, and SPL trigger variable.
//   - 8-watcher cap with sentence refusal and immediate drop.
//   - Parallel track rendering and bit-for-bit audio identity (0 vs 8 watchers).
//   - Multi-threaded lifecycle + slow reader (ThreadSanitizer target).
//   - Cost benchmark beside a 32-track song (0, 1 of each kind, 8 watchers).
#include "Engine.h"
#include "Micro.h"
#include "Pitch.h"
#include "Maths.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <cstdlib>
#include <new>
#include <memory>
#include <string>
#include <thread>
#include <vector>

static thread_local bool counting = false;
static thread_local int allocations = 0;

void* operator new(std::size_t n) {
    if (counting) ++allocations;
    if (void* p = std::malloc(n ? n : 1)) return p;
    throw std::bad_alloc();
}
void* operator new[](std::size_t n) { return operator new(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t) noexcept { std::free(p); }

extern "C" {
void s88_init(double, int);
void s88_process(int);
int s88_tap_watch(int, int, int, int);
int s88_tap_pack(int);
void s88_tap_stop_all();
}

using namespace s88;

namespace {

int failures = 0;
#define CHECK(cond, ...) do { if (!(cond)) { std::fprintf(stderr, "FAIL [%s:%d]: ", __FILE__, __LINE__); std::fprintf(stderr, __VA_ARGS__); std::fprintf(stderr, "\n"); ++failures; } } while (0)

/** a hall on bus B, at that level */
void hallOn(Song& s, int b, float level) {
    MixBus& q = s.buses[size_t(b)];
    q.level = level; q.inserts.size(1);
    q.inserts[0].type = INS_VERBLAB; q.inserts[0].on = 1; q.inserts[0].mix = 100;
}
std::unique_ptr<Song> makeToneSong(int nTracks = 2) {
    auto sp = std::make_unique<Song>();
    Song& s = *sp;
    s.nTracks = nTracks;
    s.tracks.size(nTracks);
    s.nBuses = 2;
    s.orderBuses();
    s.bpm = 120;
    s.master = 100;
    s.mix.gain = 0;
    s.mix.limiter = 0;
    s.mix.glue = 0;
    s.mix.tape = 0;
    s.mix.monoBass = 0;
    s.mix.bus.on = 0;
    s.mix.eq.on = 0;
    for (int t = 0; t < nTracks; ++t) {
        auto& tr = s.tracks[size_t(t)];
        tr.level = 100;
        tr.patterns.resize(1);
        tr.baseLevel = 100;
        tr.pan = 0;
        tr.basePan = 0;
        tr.mute = 0;
        tr.solo = 0;
        tr.inserts.size(0);
        tr.out = 0;
        tr.eq.on = 0;
        // Pure sine patch at unity envelope (ALGO_LAYER: all operators are carriers)
        tr.patch = Patch();
        tr.patch.algo = ALGO_LAYER;
        tr.patch.filter = 0;
        tr.patch.cut = 127;
        tr.patch.ops[0].type = OP_OSC;
        tr.patch.ops[0].wave = 0;
        tr.patch.ops[0].level = 100;
        tr.patch.ops[0].env.a = 0;
        tr.patch.ops[0].env.d = 100;
        tr.patch.ops[0].env.s = 100;
        tr.patch.ops[0].env.r = 50;
        tr.patch.ops[0].ratio = 3;
        for (int k = 1; k < numOps; ++k) {
            tr.patch.ops[size_t(k)].type = OP_OFF;
            tr.patch.ops[size_t(k)].level = 0;
        }
    }
    return sp;
}

void installSong(Engine& eng, const Song& s) {
    auto snap = std::make_unique<Snapshot>();
    snap->song = s;
    eng.setSnapshot(std::move(snap));
    float L[128] = {}, R[128] = {};
    eng.process(L, R, nullptr, 128);
    eng.collectGarbage();
}

// Feed an exact stereo sine into track 0 via AUDIO input mode (or direct test helper via track 0 AUDIO take/input?
// Track 0 with INS_OFF on audio input passes input through Engine::setInput when track 0 is AUDIO track? Even simpler:
// use an INS_USER sine generator or AUDIO live input? Let's check: a 1-instruction SPL/microcode program can output
// an exact known sine wave on track 0 at any amplitude and frequency, OR we can drive track 0 from a tiny microcode
// source insert in slot 0 so slot 1 sees the EXACT mathematical waveform!).
mc::Prog makeSineSourceProg(double hz, float amp, bool burst = false) {
    // Microcode v4: generates amp * sin(2*pi*hz*t) into B0 and B1 (or bursts when phase < 0.25)
    // Uses K[8] as phase accumulator, K[9] = inc = hz / sr (computed in pre from K[6] = 1/sr).
    Json j = Json::object();
    j.set("mc", Json(4.0));
    j.set("name", Json("TEST_SINE"));
    Json lines = Json::array();
    j.set("lines", lines);
    Json init = Json::array();
    for (int i = 0; i < 12; ++i) init.push(Json(0.0));
    j.set("init", init);
    Json code = Json::array();
    auto push = [&](const char* op, int d, int a, int b, double imm = 0) {
        Json ins = Json::array();
        ins.push(Json(op)); ins.push(Json(double(d))); ins.push(Json(double(a))); ins.push(Json(double(b))); ins.push(Json(imm));
        code.push(ins);
    };
    // K[6] = 1/sr (built-in input). K[9] = hz * K[6]
    push("KMULI", 9, 6, 0, hz);
    push("SAMPLE", 0, 0, 0, 0);
    // K[8] = K[8] + K[9]; wrap [0,1)
    push("KADD", 8, 8, 9, 0);
    push("KFLOOR", 10, 8, 0, 0);
    push("KSUB", 8, 8, 10, 0);
    // K[11] = sin(2*pi*K[8]) via KFN imm=4
    push("KFN", 11, 8, 0, 4); // sin(2*pi*turns)
    push("KMULI", 11, 11, 0, double(amp));
    if (burst) {
        // Only output during first 512 samples (K[7] counts samples)
        push("KADDI", 7, 7, 0, 1.0);
        push("KSET", 10, 0, 0, 512.0);
        push("KCMP", 10, 7, 10, 0); // K[7] < 512
        push("KMUL", 11, 11, 10, 0);
    }
    push("BK", 0, 11, 0, 0);
    push("BK", 1, 11, 0, 0);
    push("END", 0, 0, 0, 0);
    j.set("code", code);
    return mc::fromJson(j);
}

mc::Prog makeLiveGrSplProg() {
    // SPL microcode program that applies +6 dB makeup (2x output) while reporting exact -9.5 dB GR in K[8]
    // and firing a trigger in K[9] when input peak exceeds 0.1.
    // Proves GR comes from live.gainK, NEVER from out/in (here out > in!).
    Json j = Json::object();
    j.set("mc", Json(4.0));
    j.set("name", Json("TEST_LIVE_GR"));
    j.set("lines", Json::array());
    Json init = Json::array();
    for (int i = 0; i < 12; ++i) init.push(Json(0.0));
    j.set("init", init);
    Json live = Json::object();
    live.set("gainK", Json(8.0));
    live.set("hitK", Json(9.0));
    j.set("live", live);
    Json code = Json::array();
    auto push = [&](const char* op, int d, int a, int b, double imm = 0) {
        Json ins = Json::array();
        ins.push(Json(op)); ins.push(Json(double(d))); ins.push(Json(double(a))); ins.push(Json(double(b))); ins.push(Json(imm));
        code.push(ins);
    };
    push("KSET", 8, 0, 0, -9.5);
    push("KSET", 9, 0, 0, 0.85);
    push("BMULI", 0, 0, 0, 2.0); // +6 dB output > input!
    push("BMULI", 1, 1, 0, 2.0);
    j.set("code", code);
    return mc::fromJson(j);
}

void testWorkletApi() {
    s88_init(48000, 128);
    const int id = s88_tap_watch(TAP_PLACE_MASTER, 0, -1, TAP_LEVEL);
    CHECK(id >= 0, "worklet watch failed");
    CHECK(s88_tap_pack(id) == 24 && s88_tap_pack(id) == 24, "packOne appended old records");
    CHECK(s88_tap_pack(-1) == 24, "unexpected packet");
    s88_tap_watch(TAP_PLACE_MASTER, 0, -1, TAP_SPECTRUM);
    s88_tap_watch(TAP_PLACE_MASTER, 0, -1, TAP_GAIN);
    s88_tap_watch(TAP_PLACE_TRACK, 0, -1, TAP_HITS);
    allocations = 0;
    for (int i = 0; i < 32; ++i) {
        s88_process(128);
        counting = true;
        s88_tap_pack(-1);
        counting = false;
    }
    CHECK(!allocations, "worklet packet allocations %d", allocations);
    s88_tap_stop_all();
}

void testCompressorMix() {
    auto ins = std::make_unique<InsertProc>();
    ins->prepare(48000);
    InsertSlot slot;
    slot.type = INS_LIMITLAB;
    slot.mix = 50;
    slot.key = 1; // no makeup
    slot.p[0] = 50; // -30 dB
    slot.p[1] = 100; // 20:1
    slot.p[2] = 0;
    float l[128], r[128], key[128];
    std::fill_n(key, 128, 0.5f);
    TapBank bank;
    bank.prepare(48000, 128);
    int id = bank.watch({}, TAP_GAIN);
    for (int i = 0; i < 64; ++i) {
        std::fill_n(l, 128, 1.f);
        std::fill_n(r, 128, 1.f);
        bank.beginBlock(128 * i, 1);
        auto& sink = bank.grSink();
        sink.reset(0, 1, false, false);
        ins->process(slot, l, r, 128, {}, 0, nullptr, key, &sink);
        bank.capturePair({}, l, r, l, r, 128, nullptr, &sink);
        bank.endBlock();
    }
    TapReadout result;
    bank.read(id, result);
    const float actual = 20 * s88m::log10(l[127]);
    const float measured = result.values.back();
    std::printf("compressor audio %.4f dB, meter %.4f dB\n", actual, measured);
    CHECK(std::fabs(actual - measured) < 0.1, "parallel compression off by %.2f", measured - actual);
}

void testThreeBands() {
    for (int band = 0; band < 3; ++band) {
        auto eng = std::make_unique<Engine>();
        eng->prepare(48000, 128);
        auto s = makeToneSong();
        const int hz[] = { 60, 900, 10000 };
        s->micro.push_back(makeSineSourceProg(hz[band], 0.7f));
        auto& tr = s->tracks[0];
        tr.inserts.size(2);
        tr.inserts[0].type = INS_USER;
        tr.inserts[0].prog = 0;
        auto& mb = tr.inserts[1];
        mb.type = INS_LIMITLAB;
        mb.p[0] = 40;
        mb.p[1] = mb.p[2] = 80;
        installSong(*eng, *s);
        int id = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        float l[128], r[128];
        for (int i = 0; i < 120; ++i) eng->process(l, r, nullptr, 128);
        TapReadout result;
        eng->taps().read(id, result);
        CHECK(result.bands == 3, "missing bands");
        if (result.bands != 3) continue;
        auto last = [&](int b) { return result.values[size_t(result.count * (b + 1) - 1)]; };
        std::printf("%d Hz GR %.2f %.2f %.2f\n", hz[band], last(0), last(1), last(2));
        for (int b = 0; b < 3; ++b)
            if (b != band) CHECK(last(band) + 6 < last(b), "wrong band at %d Hz", hz[band]);
    }
}

void testPlaceChanges() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 128);
    auto s = makeToneSong();
    s->micro.push_back(makeLiveGrSplProg());
    auto& tr = s->tracks[1];
    tr.inserts.size(1);
    tr.inserts[0].on = 1;
    tr.inserts[0].type = INS_USER;
    tr.inserts[0].prog = 0;
    auto& bank = eng->taps();
    int a = bank.watch({ TAP_PLACE_TRACK, 1, 0 }, TAP_GAIN);
    int b = bank.watch({ TAP_PLACE_TRACK, 1, 1 }, TAP_GAIN);
    auto check = [&](float x, float y) {
        installSong(*eng, *s);
        TapReadout r;
        for (int id : { a, b }) {
            CHECK(bank.read(id, r), "slot lost");
            if (s->nTracks == 1) CHECK(!r.fresh, "removed track still live");
            else CHECK(r.count == 2 && r.values.back() == (id == a ? x : y),
                       "wrong slot %d got %d %.2f expected %.2f", id, r.count,
                       r.count ? r.values.back() : 100.f, id == a ? x : y);
        }
    };
    check(-9.5f, 0);
    tr.inserts.size(2);
    std::swap(tr.inserts[0], tr.inserts[1]);
    check(0, -9.5f);
    tr.inserts[1].type = INS_OFF;
    check(0, 0);
    tr.inserts.size(0);
    check(0, 0);
    s->nTracks = 1;
    check(0, 0);
}

void testMidiClock() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 128);
    auto s = makeToneSong();
    installSong(*eng, *s);
    eng->testLatency(1, 0, 256);
    float l[128], r[128];
    for (int i = 0; i < 8; ++i) eng->process(l, r, nullptr, 128);
    int id = eng->taps().watch({ TAP_PLACE_TRACK, 0, -1 }, TAP_HITS);
    MidiEvent midi[] = { { 9, 0x90, 60, 80 }, { 90, 0x90, 64, 115 } };
    eng->process(l, r, nullptr, 128, midi, 2);
    TapReadout hits;
    eng->taps().read(id, hits);
    CHECK(hits.count == 2, "expected two MIDI hits, got %d", hits.count);
    if (hits.count == 2) {
        const double at = hits.hits[0].at * 6000 - 9 * 128;
        CHECK(std::fabs(at - 9) < 0.001, "event clock %.3f", at);
        double spacing = (hits.hits[1].at - hits.hits[0].at) * 6000;
        CHECK(std::fabs(spacing - 81) < 0.001, "hit spacing %.2f", spacing);
    }
    int first = -1;
    for (int b = 0; b < 8; ++b) {
        for (int i = 0; i < 128; ++i)
            if (first < 0 && l[i] != 0) first = b * 128 + i;
        eng->process(l, r, nullptr, 128);
    }
    const int latency = eng->latencySamples();
    std::printf("MIDI sample 9, first output %d, latency %d\n", first, latency);
    CHECK(latency >= 256 && first >= latency + 9 && first <= latency + 12, "output timing");
}

void testBoundaries() {
    TapBank bank;
    bank.prepare(48000, 256);
    const TapPlace place {};
    int gain = bank.watch(place, TAP_GAIN);
    int level = bank.watch(place, TAP_LEVEL);
    TapReadout r;
    int start = 0;
    for (int n : { 31, 64, 33 }) {
        bank.beginBlock(start, 1);
        auto& sink = bank.grSink();
        sink.reset(start, 1, true, false);
        for (int i = 0; i < n; ++i) {
            const bool pulse = start + i == 64;
            sink.pushSample1(pulse ? -6.0206f : 0.f);
            sink.pushKeySample(pulse ? 0.5f : 0.f);
        }
        bank.capturePair(place, nullptr, nullptr, nullptr, nullptr, n, nullptr, &sink);
        bank.endBlock();
        start += n;
        for (int id : { gain, level }) {
            bank.read(id, r);
            if (start < 64) continue;
            const bool first = start < 128;
            const float expected = first ? (id == gain ? 0.f : -120.f) : -6.0206f;
            CHECK(r.count == 1 && r.at == (first ? 64 : 128) &&
                  std::fabs(r.values.back() - expected) < 0.1,
                  "hop %d at %.0f got %.3f expected %.3f", id, r.at, r.values.back(), expected);
        }
    }
    bank.stopAll();
    for (int i = 0; i < 3000; ++i) {
        int id = bank.watch(place, TAP_SPECTRUM);
        CHECK(id >= 0, "paused churn refused at %d", i);
        if (id < 0) break;
        bank.stop(id);
    }
    int slow = bank.watch(place, TAP_LEVEL);
    bank.beginBlock(0, 1);
    for (int i = 0; i < 300; ++i)
        bank.capturePair(place, nullptr, nullptr, nullptr, nullptr, 256, nullptr, nullptr);
    bank.endBlock();
    CHECK(bank.read(slow, r) && !r.fresh, "overrun reported stale data as live");
    bank.beginBlock(76800, 1);
    bank.capturePair(place, nullptr, nullptr, nullptr, nullptr, 64, nullptr, nullptr);
    bank.endBlock();
    CHECK(bank.read(slow, r) && r.fresh && r.at == 76864, "reader did not recover");
}

void testTones() {
    for (int rate : { 44100, 48000, 96000 }) {
        for (int bin : { 12, 46, 300 }) {
            TapBank bank;
            bank.prepare(rate, 4096);
            int id = bank.watch({}, TAP_SPECTRUM);
            float x[4096];
            for (int i = 0; i < 4096; ++i)
                x[i] = float(0.5 * s88m::sin(6.283185307179586 * bin * i / 2048));
            bank.beginBlock(0, 1);
            bank.capturePair({}, x, x, x, x, 4096, nullptr, nullptr);
            bank.endBlock();
            TapReadout r;
            CHECK(bank.read(id, r) && r.fresh, "missing spectrum");
            double hz = bin * rate / 2048.0;
            int b = int(95 * s88m::log10(hz / 20) / 3 + 0.5);
            for (int offset : { 0, 96 }) {
                float peak = r.values[size_t(offset + b)];
                CHECK(std::fabs(peak + 6.0206) < 0.1, "%d Hz %.1f band %d %.2f", rate, hz, b, peak);
            }
        }
    }
}

// The note an effect heard and the one it gave. A voice slides from A3 to
// B3 and is put on the nearest key: what is told is held to the voice that
// went in, and to the sound that comes out.
void testPitchTold(int rate, float range) {
    TapBank bank;
    bank.prepare(rate, 256);
    const TapPlace place { TAP_PLACE_TRACK, 0, 1 };
    const int id = bank.watch(place, TAP_PITCH), gain = bank.watch(place, TAP_GAIN);
    InsertProc told,alone;
    for(auto* p : {&told,&alone}) {
        p->prepare(rate,true,true,true);
        p->provisionPack(INS_PITCHLAB);
    }
    InsertSlot s;
    s.type = INS_PITCHLAB;
    s.on = 1;
    s.mix = 100;
    for(int i=0;i<insertKnobs(s.type);i++) s.p[i]=insertUnset(s.type,i);
    s.p[1]=100; s.p[2]=s.p[5]=0; s.p[4]=67;
    FxCtx c;
    const int late = intone::delay(rate), len = rate * 2 / 256 * 256;
    const auto note = [&](double t) { return 57 + std::clamp(t - .5, 0., 1.) * 2; };
    std::vector<float> out(static_cast<size_t>(len));
    TapReadout r;
    double phase = 0, worst = 0, off = 0;
    int points = 0, silent = 0;
    for (int at = 0; at < len; at += 256) {
        float x[256], y[256], z[256];
        for (int i = 0; i < 256; ++i) {
            const double hz = 440 * s88m::exp2((note(double(at + i) / rate) - 69) / 12);
            phase += 6.283185307179586 * hz / rate;
            x[i] = y[i] = z[i] = float(.3 * s88m::sin(phase) + .1 * s88m::sin(2 * phase));
        }
        bank.beginBlock(at, 1);
        CHECK(bank.placeNeedsPitch(place) && bank.placeNeedsSink(place), "nobody asked for the note");
        auto& sink = bank.grSink();
        sink.reset(at, 1, false, false, true);
        told.process(s,x,y,256,Clock{},1,&c,nullptr,&sink);
        bank.capturePair(place, nullptr, nullptr, x, y, 256, nullptr, &sink);
        bank.endBlock();
        std::vector<float> w(z, z + 256);
        alone.process(s,w.data(),z,256,Clock{},1,&c);
        CHECK(!std::memcmp(x, w.data(), sizeof x), "telling the note changed the sound");
        std::copy(x, x + 256, out.begin() + at);
        CHECK(bank.read(gain, r) && r.count == 4 && r.values[0] == 0, "the note went into the gain");
        CHECK(bank.read(id, r) && r.count == 4 && r.fresh && r.at == at + 256, "%d points at %.0f", r.count, r.at);
        for (int j = 0; j < r.count; ++j) {
            const double t = double(at + 64 * (j + 1) - late) / rate;
            const float heard = r.values[size_t(j)], given = r.values[size_t(r.count + j)];
            if (t < .1) continue;
            if (heard == 0) { ++silent; continue; }
            ++points;
            worst = std::max(worst, std::fabs(heard - note(t)));
            // (within a frame of where one key gives way to the next, it is on its way)
            const double part = std::fabs(note(t) - std::floor(note(t)) - .5);
            if (part > .2) off = std::max(off, double(std::fabs(given - std::round(note(t)))));
        }
    }
    CHECK(points > 100 && silent == 0, "%d points, %d without a note", points, silent);
    CHECK(worst < .06 && off < .06, "%d Hz: heard %.3f off, given %.3f off", rate, worst, off);
    // The sound itself, once it rests: B3, counted by its rises.
    int rises = 0, first = 0, last = 0;
    for (int i = int(1.7 * rate); i < len; ++i)
        if (out[size_t(i - 1)] < 0 && out[size_t(i)] >= 0) { if (!rises++) first = i; last = i; }
    const double sung = 69 + 12 * s88m::log2(double(rises - 1) * rate / (last - first) / 440);
    CHECK(std::fabs(sung - r.values.back()) < .05, "told %.3f, sounds %.3f", r.values.back(), sung);
    std::printf("  pitch %d Hz, range %.0f: heard within %.1f cents, given within %.1f\n", rate, range, worst * 100, off * 100);
}
void testPitch() {
    for (int rate : { 44100, 48000, 96000 }) testPitchTold(rate, 0);
    // Where nothing listens for a note there is nothing to say, and the face
    // must not call that live.
    TapBank bank;
    bank.prepare(48000, 256);
    const int id = bank.watch({}, TAP_PITCH);
    TapReadout r;
    for (int b = 0; b < 4; ++b) {
        bank.beginBlock(b * 256, 1);
        auto& sink = bank.grSink();
        sink.reset(b * 256, 1, false, false, true);
        for (const TapGrSink* q : { static_cast<const TapGrSink*>(nullptr), static_cast<const TapGrSink*>(&sink) })
            bank.capturePair({}, nullptr, nullptr, nullptr, nullptr, 256, nullptr, q);
        bank.endBlock();
    }
    CHECK(bank.read(id, r) && !r.fresh && r.count == 0, "pitch from nowhere");
}
// The same through the whole engine, on a track and as a packet.
void testPitchOnTrack() {
    auto song = makeToneSong(1);
    song->micro.push_back(makeSineSourceProg(446, .4f));
    auto& tr = song->tracks[0];
    tr.inserts.size(2);
    tr.inserts[0].type = INS_USER;
    tr.inserts[0].prog = 0;
    tr.inserts[1].type = INS_PITCHLAB;
    for(int i=0;i<insertKnobs(INS_PITCHLAB);i++) tr.inserts[1].p[i]=insertUnset(INS_PITCHLAB,i);
    tr.inserts[1].p[1]=100; tr.inserts[1].p[5]=0;
    for (int k = 0; k < 2; ++k) { tr.inserts[size_t(k)].on = 1; tr.inserts[size_t(k)].mix = 100; }
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    installSong(*eng, *song);
    const int id = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_PITCH);
    std::vector<float> L(256), R(256);
    TapReadout r;
    for (int b = 0; b < 200; ++b) { eng->process(L.data(), R.data(), nullptr, 256); eng->taps().read(id, r); }
    const double truth = 69 + 12 * s88m::log2(446. / 440);
    CHECK(r.fresh && r.values.size() >= 2 && std::fabs(r.values.front() - truth) < .03 && std::fabs(r.values.back() - 69) < .03,
          "on a track: heard %.3f, given %.3f", r.values.empty() ? 0.f : r.values.front(), r.values.empty() ? 0.f : r.values.back());
    eng->process(L.data(), R.data(), nullptr, 256);
    std::vector<uint8_t> packet;
    eng->taps().packOne(id, packet);
    CHECK(packet.size() >= 32 && packet[4] == TAP_PITCH && (packet[6] & 1), "no packet");
}

void testSampleRegisters(const char* src = R"({
        "mc":4,"lines":[],"init":[0,0,0,0,0,0,0,0,0,0],
        "live":{"gainK":8,"hitK":9},
        "code":[["SAMPLE",0,0,0],["KMULI",9,9,0,-1],["KADDI",9,9,0,1],
                ["KMULI",8,9,0,-6.0206],["END",0,0,0]]
    })") {
    auto p = mc::fromJson(Json::parse(src));
    mc::Machine machine;
    CHECK(machine.load(p, 96000), "load: %s", p.error.c_str());
    TapBank bank;
    bank.prepare(96000, 3200);
    int gain = bank.watch({}, TAP_GAIN);
    int hits = bank.watch({}, TAP_HITS);
    bank.beginBlock(0, 1);
    auto& sink = bank.grSink();
    sink.reset(0, 1, false, true);
    machine.setTapSink(&sink);
    float x[3200] = {}, knobs[mc::NKNOB] = {};
    machine.run(x, x, x, x, 3200, knobs, 120, 0, 1);
    bank.capturePair({}, x, x, x, x, 3200, nullptr, &sink);
    bank.endBlock();
    TapReadout r;
    bank.read(gain, r);
    CHECK(r.count == 50 && std::fabs(r.values[0] + 6.0206) < 0.1, "missed short SPL gain");
    bank.read(hits, r);
    CHECK(r.count == 1600, "got %d of 1600 SPL edges", r.count);
    for (int i = 0; i < r.count; ++i)
        CHECK(r.hits[size_t(i)].at == i * 2, "edge %d misplaced", i);
}

void testLevelAndSpectrumSharedFft() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    auto sp = makeToneSong(2); Song& s = *sp;
    s.micro.push_back(makeSineSourceProg(1000.0, 0.5f)); // -6.02 dBFS 1 kHz sine
    s.tracks[0].inserts.size(2);
    s.tracks[0].inserts[0].type = INS_USER;
    s.tracks[0].inserts[0].prog = 0;
    s.tracks[0].inserts[0].on = 1;
    s.tracks[0].inserts[0].mix = 100;
    s.tracks[0].inserts[1].type = INS_OFF;
    s.tracks[0].inserts[1].on = 0;
    installSong(*eng, s);

    const TapPlace pl { TAP_PLACE_TRACK, 0, 1 };
    std::string err;
    const int idLv = eng->taps().watch(pl, TAP_LEVEL, &err);
    const int idSp1 = eng->taps().watch(pl, TAP_SPECTRUM, &err);
    const int idSp2 = eng->taps().watch(pl, TAP_SPECTRUM, &err);
    CHECK(idLv >= 0 && idSp1 >= 0 && idSp2 >= 0, "watch failed: %s", err.c_str());

    std::vector<float> L(256), R(256);
    const uint64_t fftBefore = eng->taps().fftRuns();
    for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256); // 4096 samples = 64 hops

    TapReadout lv;
    CHECK(eng->taps().read(idLv, lv) && lv.fresh, "level tap should have fresh data");
    CHECK(lv.count == 64, "expected 64 level hops (4096/64), got %d", lv.count);
    CHECK(!lv.hasKey, "unkeyed slot should have hasKey == false");
    // Check steady-state peak dB (~ -6.02 dB for amp=0.5)
    const float lastIn = lv.values[size_t(lv.count - 1)];
    const float lastOut = lv.values[size_t(lv.count * 2 - 1)];
    CHECK(std::fabs(lastIn - (-6.02f)) < 0.35f, "expected in ~ -6.02 dB, got %.2f", lastIn);
    CHECK(std::fabs(lastOut - (-6.02f)) < 0.35f, "expected out ~ -6.02 dB, got %.2f", lastOut);

    TapReadout sp1, sp2;
    CHECK(eng->taps().read(idSp1, sp1) && sp1.fresh, "spectrum 1 should be fresh");
    CHECK(eng->taps().read(idSp2, sp2) && sp2.fresh, "spectrum 2 should be fresh");
    const uint64_t fftDelta = eng->taps().fftRuns() - fftBefore;
    CHECK(fftDelta == 1, "shared FFT should run ONCE for 2 watchers of same place, ran %llu", (unsigned long long)fftDelta);
    CHECK(sp1.count == 96 && sp2.count == 96, "spectrum must have 96 bands");
    // Peak band should be near 1000 Hz
    int bestB = 0;
    for (int b = 1; b < 96; ++b) if (sp1.values[size_t(b)] > sp1.values[size_t(bestB)]) bestB = b;
    const float bestHz = TapBank::bandFreqHz(bestB);
    CHECK(bestHz > 850.f && bestHz < 1180.f, "1 kHz sine peak band at %.1f Hz (bin %d)", bestHz, bestB);
    CHECK(sp1.values[size_t(bestB)] > -15.f, "1 kHz peak dB too low: %.2f", sp1.values[size_t(bestB)]);
    // Both watchers read identical spectrum values
    for (int b = 0; b < 192; ++b) CHECK(sp1.values[size_t(b)] == sp2.values[size_t(b)], "shared spectrum mismatch at %d", b);

    eng->taps().stopAll();
}

void testAllDynamicsGainAndHits() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    std::vector<float> L(256), R(256);

    // 1. COMPRESSOR (with auto makeup so out > in, proving GR comes from gain computer!)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.5f)); // -6 dBFS
        s.tracks[0].inserts.size(2);
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& comp = s.tracks[0].inserts[1];
        comp.type = INS_LIMITLAB; comp.on = 1; comp.mix = 100;
        comp.p[0] = 50; // threshold = -30 dB -> ~24 dB over!
        comp.p[1] = 80; // high ratio
        comp.p[2] = 5;  // fast attack
        comp.p[3] = 30; // release
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        const int idL = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
        const int idH = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
        const int idChan = eng->taps().watch({ TAP_PLACE_TRACK, 0, -1 }, TAP_GAIN);
        for (int b = 0; b < 12; ++b) eng->process(L.data(), R.data(), nullptr, 256);

        TapReadout rG, rL, rH, rChan;
        CHECK(eng->taps().read(idG, rG) && rG.fresh && rG.count > 0, "comp gain missing");
        CHECK(eng->taps().read(idL, rL) && rL.fresh, "comp level missing");
        CHECK(eng->taps().read(idH, rH) && rH.fresh && !rH.hits.empty(), "comp should emit engage hit");
        CHECK(eng->taps().read(idChan, rChan) && rChan.fresh, "channel dynamics gain missing");
        const float gr = rG.values.back();
        const float chGr = rChan.values.back();
        CHECK(gr < -8.f && gr <= 0.f, "comp internal GR should be < -8 dB, got %.2f", gr);
        CHECK(std::fabs(chGr - gr) < 0.25f, "channel GR (%.2f) should match comp GR (%.2f)", chGr, gr);
        eng->taps().stopAll();
    }

    // 2. NOISE GATE (closed on quiet -> deep negative GR; opens on loud -> GR ~ 0 + hit)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.0005f)); // -66 dBFS (under gate thr)
        s.micro.push_back(makeSineSourceProg(440.0, 0.5f));    // -6 dBFS (over gate thr)
        s.tracks[0].inserts.size(2);
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& ng = s.tracks[0].inserts[1];
        ng.type = INS_NGATE; ng.on = 1; ng.mix = 100;
        ng.p[0] = 60; // thr = -32 dB
        ng.p[1] = 80; // range = 64 dB
        ng.p[2] = 5;  // fast attack
        ng.p[3] = 5;  // fast release
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        const int idH = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
        for (int b = 0; b < 20; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "ngate closed gain missing");
        CHECK(rG.values.back() < -15.f, "ngate closed should reduce < -15 dB, got %.2f", rG.values.back());

        // Now send loud signal so gate opens!
        s.tracks[0].inserts[0].prog = 1;
        installSong(*eng, s);
        for (int b = 0; b < 10; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG2, rH;
        CHECK(eng->taps().read(idG, rG2) && rG2.fresh, "ngate open gain missing");
        CHECK(rG2.values.back() > -1.0f, "ngate open should approach 0 dB, got %.2f", rG2.values.back());
        CHECK(eng->taps().read(idH, rH) && rH.fresh && !rH.hits.empty(), "ngate opening should emit hit");
        eng->taps().stopAll();
    }

    // 3. LIMITER
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.8f));
        s.tracks[0].inserts.size(2);
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& lim = s.tracks[0].inserts[1];
        lim.type = INS_LIMITLAB; lim.on = 1; lim.mix = 100;
        lim.p[0] = 50; // +12 dB input drive
        lim.p[1] = 75; // -6 dB ceiling
        lim.p[2] = 20;
        lim.p[3] = 20;
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        for (int b = 0; b < 12; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "limiter gain missing");
        CHECK(rG.values.back() < -6.f, "limiter should reduce < -6 dB, got %.2f", rG.values.back());
        eng->taps().stopAll();
    }

    // 4. MULTIBAND (3 bands: low 80 Hz tone compresses band 0 more than band 2)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(80.0, 0.7f));
        s.tracks[0].inserts.size(2);
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& mb = s.tracks[0].inserts[1];
        mb.type = INS_LIMITLAB; mb.on = 1; mb.mix = 100;
        mb.p[0] = 40; // -30 dB thr
        mb.p[1] = 80; // strong ratio
        mb.p[2] = 80; // fast
        mb.p[3] = 50; // split ~170 Hz / 2.4 kHz
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "multiband gain missing");
        CHECK(rG.bands == 3, "multiband must report 3 bands, got %d", rG.bands);
        const float b0 = rG.values[size_t(rG.count - 1)];
        const float b2 = rG.values[size_t(rG.count * 3 - 1)];
        CHECK(b0 < -6.f, "multiband low band should compress 80 Hz tone, got %.2f", b0);
        CHECK(b2 > b0 + 4.f, "multiband high band (%.2f) should compress far less than low (%.2f)", b2, b0);
        eng->taps().stopAll();
    }

    // 5. DEESSER (7 kHz sibilant tone)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(7000.0, 0.8f));
        s.tracks[0].inserts.size(2);
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        auto& ds = s.tracks[0].inserts[1];
        ds.type = INS_LIMITLAB; ds.on = 1; ds.mix = 100;
        ds.p[0] = 60; // ~7 kHz freq
        ds.p[1] = 20; // low threshold
        ds.p[2] = 90; // strong depth
        ds.p[3] = 0;
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256);
        TapReadout rG;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "deesser gain missing");
        CHECK(rG.values.back() < -1.5f, "deesser should reduce 7 kHz tone, got %.2f", rG.values.back());
        eng->taps().stopAll();
    }

    // 6. SPL effect with `live` registers (outputs +6 dB louder than input, yet reports exact -9.5 dB GR + hit)
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(440.0, 0.25f));
        s.micro.push_back(makeLiveGrSplProg());
        s.tracks[0].inserts.size(2);
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        s.tracks[0].inserts[1].type = INS_USER; s.tracks[0].inserts[1].prog = 1; s.tracks[0].inserts[1].on = 1; s.tracks[0].inserts[1].mix = 100;
        installSong(*eng, s);

        const int idG = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
        const int idL = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
        const int idH = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
        for (int b = 0; b < 8; ++b) eng->process(L.data(), R.data(), nullptr, 256);

        TapReadout rG, rL, rH;
        CHECK(eng->taps().read(idG, rG) && rG.fresh, "SPL live gain missing");
        CHECK(eng->taps().read(idL, rL) && rL.fresh, "SPL level missing");
        CHECK(eng->taps().read(idH, rH) && rH.fresh && !rH.hits.empty(), "SPL live hit missing");
        const float inDb = rL.values[size_t(rL.count - 1)];
        const float outDb = rL.values[size_t(rL.count * 2 - 1)];
        CHECK(outDb > inDb + 4.f, "SPL test output (%.2f) should be louder than input (%.2f)", outDb, inDb);
        CHECK(std::fabs(rG.values.back() - (-9.5f)) < 0.05f, "SPL live GR should be -9.5 dB, got %.2f", rG.values.back());
        CHECK(std::fabs(rH.hits[0].level - 0.85f) < 0.05f, "SPL live hit level should be 0.85, got %.2f", rH.hits[0].level);
        eng->taps().stopAll();
    }

    // 7. Master dynamics (bus comp + 3-band glue + limiter) + a bus + a send
    {
        auto sp = makeToneSong(2); Song& s = *sp;
        s.micro.push_back(makeSineSourceProg(220.0, 0.9f));
        s.tracks[0].inserts.size(1);
        s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
        s.tracks[0].out = 1; // into the first bus, and sent to the second
        s.tracks[0].sends[1] = 80;
        s.buses[0].level = 100;
        s.buses[0].inserts.size(1);
        s.buses[0].inserts[0].type = INS_LIMITLAB; s.buses[0].inserts[0].on = 1; s.buses[0].inserts[0].mix = 100;
        s.buses[0].inserts[0].p[0] = 50; s.buses[0].inserts[0].p[1] = 70; s.buses[0].inserts[0].p[2] = 5; s.buses[0].inserts[0].p[3] = 20;
        hallOn(s, 1, 60);
        s.mix.bus.on = 1; s.mix.bus.thr = -24; s.mix.bus.ratio = 4; s.mix.bus.mix = 100; s.mix.bus.atk = 1;
        s.mix.glue = 80;
        s.mix.limiter = 1; s.mix.ceiling = -6;
        installSong(*eng, s);

        const int idM = eng->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN);
        const int idG = eng->taps().watch({ TAP_PLACE_BUS, 0, 0 }, TAP_GAIN);
        const int idFx = eng->taps().watch({ TAP_PLACE_BUS, 1, -1 }, TAP_LEVEL);
        for (int b = 0; b < 16; ++b) eng->process(L.data(), R.data(), nullptr, 256);

        TapReadout rM, rG, rFx;
        CHECK(eng->taps().read(idM, rM) && rM.fresh && rM.bands == 3, "master dynamics with glue should report 3 bands");
        CHECK(rM.values[size_t(rM.count - 1)] < -4.f, "master GR should be < -4 dB, got %.2f", rM.values[size_t(rM.count - 1)]);
        CHECK(eng->taps().read(idG, rG) && rG.fresh && rG.values.back() < -3.f, "the bus's compressor's GR missing");
        CHECK(eng->taps().read(idFx, rFx) && rFx.fresh && rFx.values[size_t(rFx.count - 1)] > -30.f, "the level of the bus it sends to missing");
        eng->taps().stopAll();
    }
}

void testAlignedKeyAndTrackHits() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 128);
    auto sp = makeToneSong(2); Song& s = *sp;
    // Track 0: slot 0 = INS_TEST_DELAY(256 samples), slot 1 = INS_LIMITLAB keyed by track 1 (key = 1)
    // Track 1: plays a burst of 512 samples right from sample 0
    s.micro.push_back(makeSineSourceProg(440.0, 0.5f, true)); // burst for first 512 samples
    s.tracks[0].inserts.size(2);
    s.tracks[0].inserts[0].type = INS_TEST_DELAY;
    s.tracks[0].inserts[0].on = 1;
    s.tracks[0].inserts[0].mix = 100;
    s.tracks[0].inserts[0].p[0] = 256; // 256-sample delay!
    s.tracks[0].inserts[1].type = INS_LIMITLAB;
    s.tracks[0].inserts[1].on = 1;
    s.tracks[0].inserts[1].mix = 100;
    s.tracks[0].inserts[1].key = 1; // keyed by track 1
    s.tracks[0].inserts[1].p[0] = 50;
    s.tracks[0].inserts[1].p[1] = 80;
    s.tracks[0].inserts[1].p[2] = 5;
    s.tracks[0].inserts[1].p[3] = 20;
    // Track 1 has the burst in slot 0? Note: keyTap reads Track 1 BEFORE Track 1's inserts!
    // So drive Track 1 with a real noteOn so keyBuf[1] gets Track 1's voice!
    s.tracks[1].inserts.size(0);

    auto snap = std::make_unique<Snapshot>();
    snap->song = s;
    eng->setSnapshot(std::move(snap));
    eng->pdcOn.store(true);
    std::vector<float> L(128), R(128);
    // Warm up PDC lines with silence
    for (int b = 0; b < 4; ++b) eng->process(L.data(), R.data(), nullptr, 128);

    const int idKey = eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
    const int idHit = eng->taps().watch({ TAP_PLACE_TRACK, 1, -1 }, TAP_HITS);

    // Trigger note on track 1 inside process() via audio-thread command
    eng->command({ Command::NoteOn, 1, 60, 100 });
    for (int b = 0; b < 6; ++b) eng->process(L.data(), R.data(), nullptr, 128);

    TapReadout rKey, rHit;
    CHECK(eng->taps().read(idKey, rKey) && rKey.fresh && rKey.hasKey, "keyed slot must report hasKey == true");
    CHECK(rKey.count == 12, "expected 12 hops (6*128/64), got %d", rKey.count);
    // First 4 hops (256 samples) of key should be silent because PDC aligns track 1's key to slot 0's 256-sample delay!
    // Hops 4..11 (samples 256..767) should carry the loud aligned key!
    float earlyKey = -120.f, lateKey = -120.f;
    for (int i = 0; i < 4; ++i) earlyKey = std::max(earlyKey, rKey.values[size_t(rKey.count * 2 + i)]);
    for (int i = 4; i < rKey.count; ++i) lateKey = std::max(lateKey, rKey.values[size_t(rKey.count * 2 + i)]);
    CHECK(earlyKey < -60.f, "PDC-aligned key should still be silent during first 256 samples, got %.2f dB", earlyKey);
    CHECK(lateKey > -30.f, "PDC-aligned key should arrive after 256 samples, got %.2f dB", lateKey);

    CHECK(eng->taps().read(idHit, rHit) && rHit.fresh && !rHit.hits.empty(), "track noteOn should emit hit");
    CHECK(std::fabs(rHit.hits[0].level - 100.f / 127.f) < 0.02f, "hit level mismatch: %.3f", rHit.hits[0].level);
    eng->taps().stopAll();
}

void testCapAndBitIdenticalAndParallel() {
    auto eng0 = std::make_unique<Engine>();
    auto eng8 = std::make_unique<Engine>();
    eng0->prepare(48000, 256);
    eng8->prepare(48000, 256);

    auto sp = makeToneSong(4); Song& s = *sp;
    for (int t = 0; t < 4; ++t) {
        s.tracks[size_t(t)].inserts.size(2);
        s.tracks[size_t(t)].inserts[0].type = INS_LIMITLAB; s.tracks[size_t(t)].inserts[0].on = 1; s.tracks[size_t(t)].inserts[0].mix = 100;
        s.tracks[size_t(t)].inserts[0].p[0] = 55; s.tracks[size_t(t)].inserts[0].p[1] = 60;
        s.tracks[size_t(t)].inserts[1].type = (t % 2 == 0) ? INS_LIMITLAB : INS_LIMITLAB;
        s.tracks[size_t(t)].inserts[1].on = 1; s.tracks[size_t(t)].inserts[1].mix = 100;
        s.tracks[size_t(t)].sends[0] = 30;
    }
    hallOn(s, 0, 50);
    s.mix.glue = 50; s.mix.limiter = 1; s.mix.bus.on = 1;

    installSong(*eng0, s);
    installSong(*eng8, s);

    // Test 8-watcher cap + refusal sentence
    std::string err;
    int ids[8];
    ids[0] = eng8->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN, &err);
    ids[1] = eng8->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN, &err);
    ids[2] = eng8->taps().watch({ TAP_PLACE_TRACK, 1, 0 }, TAP_LEVEL, &err);
    ids[3] = eng8->taps().watch({ TAP_PLACE_TRACK, 1, 1 }, TAP_SPECTRUM, &err);
    ids[4] = eng8->taps().watch({ TAP_PLACE_TRACK, 2, -1 }, TAP_HITS, &err);
    ids[5] = eng8->taps().watch({ TAP_PLACE_TRACK, 3, -1 }, TAP_LEVEL, &err);
    ids[6] = eng8->taps().watch({ TAP_PLACE_BUS, 0, -1 }, TAP_SPECTRUM, &err);
    ids[7] = eng8->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN, &err);
    for (int i = 0; i < 8; ++i) CHECK(ids[i] >= 0, "watcher %d should succeed", i);
    const int ninth = eng8->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_LEVEL, &err);
    CHECK(ninth < 0, "9th watcher must be refused");
    CHECK(err.size() > 12 && err.find('.') != std::string::npos, "9th refusal must be a sentence, got: '%s'", err.c_str());

    // Stop one -> immediately frees a slot
    const int old = ids[7];
    CHECK(eng8->taps().stop(ids[7]), "stop should succeed");
    CHECK(eng8->taps().activeCount() == 7, "activeCount should drop immediately to 7");
    ids[7] = eng8->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN, &err);
    CHECK(ids[7] >= 0, "re-adding 8th watcher after stop should succeed");

    CHECK(!eng8->taps().stop(old), "old stop took a different watcher");

    // Trigger identical notes on both engines and verify BIT-FOR-BIT identical audio!
    for (int t = 0; t < 4; ++t) {
        eng0->noteOn(t, 48 + t * 5, 110);
        eng8->noteOn(t, 48 + t * 5, 110);
    }
    std::vector<float> L0(256), R0(256), L8(256), R8(256);
    allocations = 0;
    std::vector<float> stems0(Engine::stemCount * 512), stems8(stems0);
    for (int b = 0; b < 48; ++b) {
        if (b == 24) {
            eng0->setStems(stems0.data(), 256);
            eng8->setStems(stems8.data(), 256);
        }
        eng0->process(L0.data(), R0.data(), nullptr, 256);
        counting = true;
        eng8->process(L8.data(), R8.data(), nullptr, 256);
        counting = false;
        if (b >= 24) CHECK(!std::memcmp(stems0.data(), stems8.data(), stems0.size() * sizeof(float)),
                           "export stems differ at block %d", b);
        CHECK(std::memcmp(L0.data(), L8.data(), 256 * sizeof(float)) == 0, "left audio differs at block %d", b);
        CHECK(std::memcmp(R0.data(), R8.data(), 256 * sizeof(float)) == 0, "right audio differs at block %d", b);
    }

    CHECK(!allocations, "watched process allocations %d", allocations);
    CHECK(*std::max_element(stems8.begin(), stems8.end()) > 0, "empty stem capture");

    // Parallel track rendering (4 workers) with active watchers
    auto engPar = std::make_unique<Engine>();
    engPar->prepare(48000, 256);
    installSong(*engPar, s);
    engPar->setParallelTracks(true, 4);
    const int pId0 = engPar->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN);
    const int pId1 = engPar->taps().watch({ TAP_PLACE_TRACK, 1, 1 }, TAP_LEVEL);
    const int pId2 = engPar->taps().watch({ TAP_PLACE_TRACK, 2, -1 }, TAP_SPECTRUM);
    const int pId3 = engPar->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_GAIN);
    for (int t = 0; t < 4; ++t) engPar->noteOn(t, 48 + t * 5, 110);
    std::vector<float> Lp(256), Rp(256);
    for (int b = 0; b < 16; ++b) engPar->process(Lp.data(), Rp.data(), nullptr, 256);
    TapReadout rp0, rp1, rp2, rp3;
    CHECK(engPar->taps().read(pId0, rp0) && rp0.fresh, "parallel track 0 gain missing");
    CHECK(engPar->taps().read(pId1, rp1) && rp1.fresh, "parallel track 1 level missing");
    CHECK(engPar->taps().read(pId2, rp2) && rp2.fresh, "parallel track 2 spectrum missing");
    CHECK(engPar->taps().read(pId3, rp3) && rp3.fresh, "parallel master gain missing");
    engPar->setParallelTracks(false, 0);
    engPar->taps().stopAll();
}

void testConcurrentLifecycleAndSlowReader() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    auto sp = makeToneSong(4); Song& s = *sp;
    s.tracks[0].inserts.size(1);
    s.tracks[0].inserts[0].type = INS_LIMITLAB; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
    s.tracks[0].inserts[0].p[0] = 50; s.tracks[0].inserts[0].p[1] = 75;
    s.mix.glue = 60; s.mix.limiter = 1;
    installSong(*eng, s);
    for (int t = 0; t < 4; ++t) eng->noteOn(t, 52 + t * 4, 115);

    eng->setParallelTracks(true, 4);
    std::atomic<bool> done { false };
    std::thread ctrl([&]() {
        std::vector<uint8_t> pkt;
        TapReadout rd;
        for (int iter = 0; iter < 4000; ++iter) {
            const int a = eng->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_GAIN);
            const int b = eng->taps().watch({ TAP_PLACE_TRACK, 0, 0 }, TAP_LEVEL);
            const int c = eng->taps().watch({ TAP_PLACE_MASTER, 0, -1 }, TAP_SPECTRUM);
            const int d = eng->taps().watch({ TAP_PLACE_TRACK, 0, -1 }, TAP_HITS);
            CHECK(a >= 0 && b >= 0 && c >= 0 && d >= 0, "churn refused at %d", iter);
            if (iter % 10 == 0) std::this_thread::sleep_for(std::chrono::microseconds(100));
            eng->taps().read(a, rd);
            eng->taps().read(b, rd);
            eng->taps().packAll(pkt);
            eng->taps().stop(b);
            eng->taps().stop(c);
            eng->taps().read(d, rd);
            eng->taps().stop(a);
            eng->taps().stop(d);
        }
        eng->taps().stopAll();
        done.store(true);
    });

    std::vector<float> L(256), R(256);
    for (int b = 0; !done.load(); ++b) {
        if (b % 32 == 0) eng->noteOn(0, 60, 100);
        eng->process(L.data(), R.data(), nullptr, 256);

    }
    eng->setParallelTracks(false, 0);
    ctrl.join();
    CHECK(eng->taps().activeCount() == 0, "all watchers should be stopped after stress test");
}

void run32TrackBenchmark() {
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 128);
    auto sp = makeToneSong(32); Song& s = *sp;
    for (int t = 0; t < 32; ++t) {
        s.tracks[size_t(t)].inserts.size(2);
        s.tracks[size_t(t)].inserts[0].type = INS_LIMITLAB;
        s.tracks[size_t(t)].inserts[0].on = 1;
        s.tracks[size_t(t)].inserts[0].mix = 100;
        s.tracks[size_t(t)].inserts[0].p[0] = 55;
        s.tracks[size_t(t)].inserts[0].p[1] = 60;
        s.tracks[size_t(t)].inserts[1].type = (t % 3 == 0) ? INS_LIMITLAB : (t % 3 == 1) ? INS_LIMITLAB : INS_LIMITLAB;
        s.tracks[size_t(t)].inserts[1].on = 1;
        s.tracks[size_t(t)].inserts[1].mix = 100;
        s.tracks[size_t(t)].sends[0] = 20;
    }
    hallOn(s, 0, 40);
    s.mix.bus.on = 1; s.mix.glue = 50; s.mix.limiter = 1;
    installSong(*eng, s);
    for (int t = 0; t < 32; ++t) eng->noteOn(t, 40 + (t % 24), 100);

    std::vector<float> L(128), R(128);
    for (int b = 0; b < 1200; ++b) {
        if (b % 50 == 0) eng->command({ Command::NoteOn, 0, 60, 100 });
        eng->process(L.data(), R.data(), nullptr, 128);
    }

    constexpr int rounds = 24, blocks = 250;
    const char* labels[] = { "none", "gain", "level", "spectrum", "hits", "eight" };
    double us[6][rounds];
    std::vector<uint8_t> pkt;
    pkt.reserve(TapBank::PACK_BYTES);
    auto& bank = eng->taps();
    for (int r = 0; r < rounds; ++r) {
        for (int j = 0; j < 6; ++j) {
            const int k = (r / 2 + (r % 2 ? 5 - j : j)) % 6;
            bank.stopAll();
            if (k == 5) {
                for (int t = 0; t < 8; ++t) {
                    const auto kind = TapKind(t % 4);
                    bank.watch({ TAP_PLACE_TRACK, int8_t(t), int8_t(kind == TAP_HITS ? -1 : 0) }, kind);
                }
            } else if (k) {
                bank.watch({ TAP_PLACE_TRACK, 0, int8_t(k == 4 ? -1 : 0) }, TapKind(k - 1));
            }
            CHECK(bank.activeCount() == (k == 5 ? 8 : k > 0), "benchmark missing watchers");
            auto run = [&](int count) {
                int frames = 0;
                for (int b = 0; b < count; ++b) {
                    if (b % 50 == 0) eng->command({ Command::NoteOn, 0, 60, 100 });
                    eng->process(L.data(), R.data(), nullptr, 128);
                    frames += 128;
                    if (frames >= 1600) {
                        frames -= 1600;
                        if (k) bank.packAll(pkt);
                    }
                }
            };
            run(50);
            auto t = std::chrono::steady_clock::now();
            run(blocks);
            auto elapsed = std::chrono::steady_clock::now() - t;
            us[k][r] = std::chrono::duration<double, std::micro>(elapsed).count() / blocks;
        }
    }
    for (int k = 0; k < 6; ++k) {
        auto& v = us[k];
        std::sort(v, v + rounds);
        std::printf("%s us/block median %.2f IQR %.2f..%.2f\n",
                    labels[k], (v[11] + v[12]) / 2, v[5], v[18]);
    }
}

void dumpSamplePacketBase64() {
    static const char* B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    auto eng = std::make_unique<Engine>();
    eng->prepare(48000, 256);
    auto sp = makeToneSong(2); Song& s = *sp;
    s.micro.push_back(makeSineSourceProg(1000.0, 0.5f));
    s.tracks[0].inserts.size(2);
    s.tracks[0].inserts[0].type = INS_USER; s.tracks[0].inserts[0].prog = 0; s.tracks[0].inserts[0].on = 1; s.tracks[0].inserts[0].mix = 100;
    auto& comp = s.tracks[0].inserts[1];
    comp.type = INS_LIMITLAB; comp.on = 1; comp.mix = 100;
    comp.p[0] = 50; comp.p[1] = 80; comp.p[2] = 5; comp.p[3] = 25;
    installSong(*eng, s);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_GAIN);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_LEVEL);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_SPECTRUM);
    eng->taps().watch({ TAP_PLACE_TRACK, 0, 1 }, TAP_HITS);
    std::vector<float> L(256), R(256);
    for (int b = 0; b < 12; ++b) eng->process(L.data(), R.data(), nullptr, 256);
    std::vector<uint8_t> pkt;
    eng->taps().packAll(pkt);
    std::string out;
    out.reserve((pkt.size() + 2) / 3 * 4);
    for (size_t i = 0; i < pkt.size(); i += 3) {
        const uint32_t v = (uint32_t(pkt[i]) << 16) | (i + 1 < pkt.size() ? uint32_t(pkt[i + 1]) << 8 : 0u) | (i + 2 < pkt.size() ? uint32_t(pkt[i + 2]) : 0u);
        out.push_back(B64[(v >> 18) & 63]);
        out.push_back(B64[(v >> 12) & 63]);
        out.push_back(i + 1 < pkt.size() ? B64[(v >> 6) & 63] : '=');
        out.push_back(i + 2 < pkt.size() ? B64[v & 63] : '=');
    }
    std::printf("%s\n", out.c_str());
}

} // namespace

static void testTrace() {
    TapBank bank;
    bank.prepare(48000, 128);
    const TapPlace place { TAP_PLACE_TRACK, 1, 0 };
    const int trace = bank.watch(place, TAP_TRACE), mono = bank.watch(place, TAP_WAVE);
    float left[] = { 1, 1, 0, 0 }, right[] = { -1, -1, 0, 0 }, dry[] = { 1, 1, 1, 1 };
    for (int i = 0; i < 4; i += 2) {
        bank.beginBlock(0, 0.001);
        bank.capturePre(place, dry+i, left+i, 2);
        bank.capturePost(place, left+i, right+i, 2, nullptr, nullptr);
        bank.endBlock();
    }
    TapReadout r;
    CHECK(bank.read(trace, r) && r.count == 1 && r.bands == 4 &&
          r.values == std::vector<float>({.5f, -.5f, 1.f, .5f}), "stereo before and after across blocks");
    CHECK(bank.read(mono, r) && r.values == std::vector<float>({0.f}), "mono stays mono");
}

int main(int argc, char** argv) {
    testTrace();
    if (argc > 1 && std::strcmp(argv[1], "--trace") == 0) return failures ? 1 : 0;
    if (argc > 2 && std::strcmp(argv[1], "--spl") == 0) {
        testSampleRegisters(argv[2]);
        return failures ? 1 : 0;
    }
    if (argc > 1 && std::strcmp(argv[1], "--dump-packet") == 0) {
        dumpSamplePacketBase64();
        return 0;
    }
    std::printf("[1/5] level + spectrum + shared FFT\n"); std::fflush(stdout);
    testWorkletApi();
    testCompressorMix();
    testThreeBands();
    testPlaceChanges();
    testMidiClock();
    testBoundaries();
    testTones();
    testPitch();
    testPitchOnTrack();
    testSampleRegisters();
    testLevelAndSpectrumSharedFft();
    std::printf("[2/5] dynamics GR + hits\n"); std::fflush(stdout);
    testAllDynamicsGainAndHits();
    std::printf("[3/5] aligned key + track hits\n"); std::fflush(stdout);
    testAlignedKeyAndTrackHits();
    std::printf("[4/5] cap + bit-identical + parallel\n"); std::fflush(stdout);
    testCapAndBitIdenticalAndParallel();
    std::printf("[5/5] concurrent lifecycle + slow reader\n"); std::fflush(stdout);
    testConcurrentLifecycleAndSlowReader();
    if (argc > 1 && std::strcmp(argv[1], "--bench") == 0) {
        std::printf("[bench] 32-track cost\n"); std::fflush(stdout);
        run32TrackBenchmark();
    }
    if (failures > 0) {
        std::fprintf(stderr, "s88taps: %d failure(s)\n", failures);
        return 1;
    }
    std::printf("s88taps: ALL PASS\n");
    return 0;
}
