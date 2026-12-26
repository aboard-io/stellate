// Native C++17 verification for Free-Form linear tracks (Audio & MIDI),
// lifted 32-track / 8-send-bus ceilings, Group VCA gain, legacy parameter index stability,
// and ITU-R BS.1770-4 LUFS / True Peak / Stereo Phase Correlation metering.
#include "../src/stellate88/Engine.h"
#include "../src/stellate88/FreeForm.h"
#include "../src/stellate88/Master.h"
#include "../src/stellate88/Model.h"
#include "../src/stellate88/Audio.h"
#include "../src/stellate88/Maths.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <memory>
#include <string>
#include <vector>

using namespace s88;

namespace {

int checks = 0;
void expect(bool ok, const char* msg) {
    ++checks;
    if (!ok) {
        std::fprintf(stderr, "FAIL: %s\n", msg);
        std::exit(1);
    }
}

std::shared_ptr<Take> makeSineTake(double sr, double secs, double hz, float amp = 0.5f) {
    auto t = std::make_shared<Take>();
    t->rate = int(sr);
    t->n = long(std::lround(sr * secs));
    const long parts = (t->n + Take::partFrames - 1) / Take::partFrames;
    t->parts.resize(size_t(parts));
    for (long p = 0; p < parts; ++p) {
        const long count = std::min(Take::partFrames, t->n - p * Take::partFrames);
        auto buf = Take::part();
        float* ptr = buf.get();
        for (long i = 0; i < count; ++i) {
            const long f = p * Take::partFrames + i;
            const float v = float(amp * std::sin(2.0 * PI * hz * double(f) / sr));
            ptr[size_t(i * 2)] = v;
            ptr[size_t(i * 2 + 1)] = v;
        }
        t->parts[size_t(p)] = buf;
    }
    return t;
}

float rmsOf(const std::vector<float>& x, size_t a, size_t b) {
    if (b <= a || a >= x.size()) return 0.f;
    b = std::min(b, x.size());
    double s = 0;
    for (size_t i = a; i < b; ++i) s += double(x[i]) * x[i];
    return float(std::sqrt(s / double(b - a)));
}

void testHelpersAndCeilings() {
    // 1. Warp points round-trip
    std::vector<FreeWarpPt> wp = { { 0.0, 0.0 }, { 1.0, 2.0 }, { 3.0, 3.0 } };
    expect(std::fabs(FreeFormEngine::warpSrcToDst(wp, 0.5) - 1.0) < 1e-9, "warp src->dst segment 1");
    expect(std::fabs(FreeFormEngine::warpSrcToDst(wp, 2.0) - 2.5) < 1e-9, "warp src->dst segment 2");
    expect(std::fabs(FreeFormEngine::warpDstToSrc(wp, 1.0) - 0.5) < 1e-9, "warp dst->src segment 1");
    expect(std::fabs(FreeFormEngine::warpDstToSrc(wp, 2.5) - 2.0) < 1e-9, "warp dst->src segment 2");

    // 2. Fade curves
    for (int c = FADE_LINEAR; c <= FADE_EXP; ++c) {
        expect(FreeFormEngine::fadeGain(0.0, 2.0, 0.5, 0.5, c) < 1e-5f, "fade starts at 0");
        expect(std::fabs(FreeFormEngine::fadeGain(1.0, 2.0, 0.5, 0.5, c) - 1.0f) < 1e-5f, "fade sustain is 1");
        expect(FreeFormEngine::fadeGain(2.0, 2.0, 0.5, 0.5, c) < 1e-5f, "fade ends at 0");
    }
    expect(std::fabs(FreeFormEngine::fadeGain(0.25, 2.0, 0.5, 0.5, FADE_EQUAL) - std::sqrt(0.5f)) < 1e-3f, "equal-power midpoint");
    expect(std::fabs(FreeFormEngine::fadeGain(0.25, 2.0, 0.5, 0.5, FADE_SCURVE) - 0.5f) < 1e-4f, "s-curve midpoint");

    // 3. SMPTE format
    expect(FreeFormEngine::formatSmpte(61.5, 30.0) == "00:01:01:15", "SMPTE 30fps formatting");
    expect(FreeFormEngine::formatSmpte(1.25, 24.0) == "00:00:01:06", "SMPTE 24fps formatting");

    // 4. Ceilings & legacy parameter index stability (0..272)
    static_assert(numTracks == 32, "numTracks lifted to 32");
    static_assert(numFx == 8, "numFx lifted to 8");
    char id[32], nm[32];
    expect(std::string(paramInfo(240, id, nm).id) == "master", "legacy index 240 is master");
    expect(std::string(paramInfo(241, id, nm).id) == "returnA", "legacy index 241 is returnA");
    expect(std::string(paramInfo(269, id, nm).id) == "masterEqLow", "legacy index 269 is masterEqLow");
    expect(std::string(paramInfo(272, id, nm).id) == "masterEqHigh", "legacy index 272 is masterEqHigh");
    expect(paramIndex("t17_level") >= numLegacyParams, "t17_level appended after legacy params");
    expect(paramIndex("t32_level") >= numLegacyParams, "t32_level exists");
    expect(paramIndex("returnD") >= numLegacyParams && paramIndex("returnH") >= numLegacyParams, "returnD..H exist");
    expect(paramIndex("g1_vca") >= numLegacyParams && paramIndex("g4_vca") >= numLegacyParams, "g1..g4 VCA params exist");

    // 5. TempoMap round-trip across a tempo ramp 60 -> 180 BPM
    Song s;
    s.bpm = 60.0;
    s.curve.make(60.0, { { 0, 60.0, TEMPO_LINE }, { 16, 180.0, TEMPO_HOLD } }, 0.0, 64);
    for (double b : { 0.0, 1.0, 2.0, 3.5, 4.0, 6.0 }) {
        const double sec = FreeFormEngine::beatsToSeconds(s, b);
        const double b2 = FreeFormEngine::secondsToBeats(s, sec);
        expect(std::fabs(b2 - b) < 1e-4, "beats<->seconds round-trip across ramp");
    }
    expect(FreeFormEngine::beatsToSeconds(s, 4.0) < 4.0, "60->180 ramp reaches beat 4 in < 4s");
    std::printf("  helpers & ceilings: ok\n");
}

void testSimultaneousPlaybackAndVca() {
    constexpr double sr = 48000.0;
    constexpr int block = 128;

    // Build a 20-track song JSON with 6 send FX buses and a tempo ramp 60 -> 180 BPM over 4 bars
    std::string j = R"({
        "v": 4, "name": "FREEFORM TEST", "bpm": 60, "key": 0, "scale": "MAJOR", "master": 90,
        "tempo": [{"bar": 0, "bpm": 60, "to": "LINE"}, {"bar": 4, "bpm": 180, "to": "HOLD"}],
        "groups": [{"name": "STACK", "level": 100, "pan": 0, "vca": 50, "sends": [0,0,0,0,0,0]}],
        "fx": [
            {"type": "OFF", "ret": 0}, {"type": "OFF", "ret": 0}, {"type": "OFF", "ret": 0},
            {"type": "OFF", "ret": 50}, {"type": "OFF", "ret": 50}, {"type": "OFF", "ret": 50}
        ],
        "fxOrder": [0,1,2,3,4,5],
        "tracks": [)";

    for (int t = 0; t < 20; ++t) {
        if (t) j += ",";
        if (t == 0) {
            // Session pattern MIDI track playing on steps 0, 4, 8, 12
            j += R"({"name":"SESSION","mode":0,"level":80,"follow":"OFF","sends":[0,0,0,20,0,0],"sendPre":[0,0,0,1,0,0],
                "patch":{"name":"SINE","algo":11,"filter":0,"ops":[{"type":"OSC","wave":0,"level":100,"env":{"a":2,"d":120,"s":20,"r":50}}]},
                "patterns":[{"name":"A","len":16,"notes":[{"s":0,"n":60,"l":1,"v":100},{"s":4,"n":64,"l":1,"v":100},{"s":8,"n":67,"l":1,"v":100},{"s":12,"n":72,"l":1,"v":100}]}]})";
        } else if (t == 1) {
            // Free-form SECONDS MIDI track: notes at 0.25s, 0.75s, 1.25s (wall-clock, ignores tempo ramp)
            j += R"({"name":"FF SEC MIDI","mode":0,"free":1,"freeKind":"MIDI","timeBase":"SECONDS","autoMode":"TOUCH","level":80,"follow":"OFF",
                "patch":{"name":"SINE","algo":11,"filter":0,"ops":[{"type":"OSC","wave":0,"level":100,"env":{"a":1,"d":100,"s":50,"r":40}}]},
                "patterns":[{"name":"A","len":16,"notes":[]}],
                "freeClips":[{"id":"fc1","name":"SecLine","start":0.0,"dur":2.0,"rate":1.0,
                    "notes":[{"t":0.25,"dur":0.15,"pitch":60,"vel":110},{"t":0.75,"dur":0.15,"pitch":67,"vel":110},{"t":1.25,"dur":0.15,"pitch":72,"vel":110}]}]})";
        } else if (t == 2) {
            // Free-form BEATS Audio track with fade-in/out and warp points across tempo ramp
            j += R"({"name":"FF BEAT AUD","mode":4,"free":1,"freeKind":"AUDIO","timeBase":"BEATS","autoMode":"LATCH","level":100,
                "patterns":[{"name":"A","len":16,"notes":[]}],
                "freeClips":[{"id":"fa1","name":"BeatTone","start":0.5,"dur":2.0,"offset":0.05,"gainDb":0,"fadeIn":0.4,"fadeOut":0.4,"fadeCurve":"EQUAL","media":1,
                    "warpPts":[[0.0,0.0],[1.0,0.8],[2.0,2.0]]}]})";
        } else if (t == 3) {
            // Free-form SECONDS Audio track with two overlapping clips
            j += R"({"name":"FF SEC AUD","mode":4,"free":1,"freeKind":"AUDIO","timeBase":"SECONDS","autoMode":"WRITE","level":100,
                "patterns":[{"name":"A","len":16,"notes":[]}],
                "freeClips":[
                    {"id":"fa2","name":"A","start":0.1,"dur":0.8,"gainDb":0,"fadeIn":0.05,"fadeOut":0.05,"fadeCurve":"LINEAR","media":2},
                    {"id":"fa3","name":"B","start":0.3,"dur":0.8,"gainDb":-6,"fadeIn":0.05,"fadeOut":0.05,"fadeCurve":"EQUAL","media":2}
                ]})";
        } else if (t == 18) {
            // Track 19 (index 18, > 16!) routed through VCA group 1 (vca = 50%)
            j += R"({"name":"T19 VCA","mode":4,"free":1,"freeKind":"AUDIO","timeBase":"SECONDS","level":100,"vca":1,
                "patterns":[{"name":"A","len":16,"notes":[]}],
                "freeClips":[{"id":"fa18","name":"VcaTone","start":0.0,"dur":1.0,"gainDb":0,"media":2}]})";
        } else if (t == 19) {
            // Track 20 (index 19, > 16!) unity (no VCA) for ratio comparison
            j += R"({"name":"T20 UNITY","mode":4,"free":1,"freeKind":"AUDIO","timeBase":"SECONDS","level":100,"vca":0,
                "patterns":[{"name":"A","len":16,"notes":[]}],
                "freeClips":[{"id":"fa19","name":"UnityTone","start":0.0,"dur":1.0,"gainDb":0,"media":2}]})";
        } else {
            j += R"({"name":"PAD","mode":0,"level":0,"patterns":[{"name":"A","len":16,"notes":[]}]})";
        }
    }
    j += R"(],"scenes":[{"id":"s1","name":"MAIN","pats":[0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1]}],
        "sections":[{"scene":"s1","bars":8}],
        "markers":[{"id":"m1","name":"HIT","timeBase":"SECONDS","at":0.75,"color":"#ff6600"}]})";

    bool ok = false;
    Json doc = Json::parse(j, &ok);
    expect(ok, "parse 20-track free-form song JSON");

    auto snap = std::make_unique<Snapshot>();
    snap->song = songFromJson(doc);
    expect(snap->song.nTracks == 20, "song loaded all 20 tracks");
    expect(snap->song.markers.size() == 1 && snap->song.markers[0].name == "HIT", "markers parsed");
    expect(snap->song.tracks[1].free && snap->song.tracks[1].freeKind == FREE_MIDI && snap->song.tracks[1].timeBase == TB_SECONDS, "track 1 free SECONDS MIDI");
    expect(snap->song.tracks[2].free && snap->song.tracks[2].freeKind == FREE_AUDIO && snap->song.tracks[2].timeBase == TB_BEATS, "track 2 free BEATS AUDIO");
    expect(snap->song.tracks[0].sends[3] == 20.0f && ((snap->song.tracks[0].sendPre >> 3) & 1), "extended send D & sendPre bit 3");
    expect(snap->song.tracks[18].vca == 1 && snap->song.groups[0].vca == 50.0f, "VCA group assigned");

    MediaStore store;
    Media m1; m1.id = 1; m1.kind = MEDIA_AUDIO; m1.take = makeSineTake(sr, 4.0, 440.0, 0.4f);
    Media m2; m2.id = 2; m2.kind = MEDIA_AUDIO; m2.take = makeSineTake(sr, 4.0, 330.0, 0.3f);
    store.put(std::move(m1));
    store.put(std::move(m2));
    resolveAudio(snap->song, store, nullptr);
    expect(snap->song.tracks[2].freeClips[0].take != nullptr, "freeClip take resolved via MediaStore");

    auto engPtr = std::make_unique<Engine>();
    Engine& eng = *engPtr;
    eng.prepare(sr, block);
    std::vector<NoteLogEntry> log;
    log.reserve(256);
    eng.noteLog = &log;
    eng.setMode(1); // SONG mode
    eng.setSnapshot(std::move(snap));
    eng.command({ Command::Play });

    const int totalFrames = int(sr * 1.6); // 1.6 seconds
    std::vector<float> mainL(totalFrames, 0.f), mainR(totalFrames, 0.f);
    std::vector<std::vector<float>> trkL(numTracks, std::vector<float>(size_t(totalFrames)));
    std::vector<std::vector<float>> trkR(numTracks, std::vector<float>(size_t(totalFrames)));

    for (int done = 0; done < totalFrames; done += block) {
        const int n = std::min(block, totalFrames - done);
        float* outs[2 * numTracks];
        for (int t = 0; t < numTracks; ++t) {
            outs[t * 2] = trkL[size_t(t)].data() + done;
            outs[t * 2 + 1] = trkR[size_t(t)].data() + done;
        }
        eng.process(mainL.data() + done, mainR.data() + done, outs, n);
    }

    // Verify session track (0) AND free-form SECONDS MIDI track (1) both fired notes
    int sessNotes = 0, ffNotes = 0;
    for (const auto& e : log) {
        if (e.t == 0) ++sessNotes;
        if (e.t == 1) ++ffNotes;
    }
    expect(sessNotes >= 2, "session track fired notes simultaneously");
    expect(ffNotes == 3, "free-form SECONDS MIDI fired all 3 notes (0.25, 0.75, 1.25s)");

    // Verify free-form SECONDS MIDI track produced audio
    expect(rmsOf(trkL[1], size_t(sr * 0.26), size_t(sr * 0.36)) > 0.01f, "free-form SECONDS MIDI note 1 audible");
    expect(rmsOf(trkL[1], size_t(sr * 0.76), size_t(sr * 0.86)) > 0.01f, "free-form SECONDS MIDI note 2 audible");
    expect(rmsOf(trkL[1], size_t(sr * 1.26), size_t(sr * 1.36)) > 0.01f, "free-form SECONDS MIDI note 3 audible");

    // Verify free-form BEATS Audio track (2): fades in, plays strong mid, silent before start
    const float preRms = rmsOf(trkL[2], 0, size_t(sr * 0.1));
    const float midRms = rmsOf(trkL[2], size_t(sr * 1.0), size_t(sr * 1.2));
    expect(preRms < 1e-5f, "BEATS audio silent before clip start");
    expect(midRms > 0.05f, "BEATS audio audible during clip");

    // Verify free-form SECONDS Audio overlap summing (3): overlap (0.35..0.85s) louder than single tail (0.95..1.02s)
    const float overlapRms = rmsOf(trkL[3], size_t(sr * 0.4), size_t(sr * 0.7));
    const float singleRms = rmsOf(trkL[3], size_t(sr * 0.93), size_t(sr * 1.02));
    expect(overlapRms > singleRms * 1.2f, "overlapping SECONDS audio clips sum together");

    // Verify track 18 (index 18, >16) with VCA=50% is half the level of track 19 (unity)
    const float vcaRms = rmsOf(trkL[18], size_t(sr * 0.2), size_t(sr * 0.6));
    const float unityRms = rmsOf(trkL[19], size_t(sr * 0.2), size_t(sr * 0.6));
    expect(unityRms > 0.05f, "track 20 (>16) renders audio");
    expect(std::fabs(vcaRms / unityRms - 0.5f) < 0.05f, "Group VCA 50% halves routed track 19 output");

    // Verify main mix contains combined audio
    expect(rmsOf(mainL, size_t(sr * 0.4), size_t(sr * 0.8)) > 0.05f, "master bus non-silent");
    std::printf("  simultaneous playback, warp, fades, 20 tracks & VCA: ok (sess=%d ff=%d vca=%.3f unity=%.3f)\n",
                sessNotes, ffNotes, vcaRms, unityRms);
}

void testLufsTruePeakCorrelation() {
    constexpr double sr = 48000.0;
    constexpr int block = 256;
    Master master;
    master.prepare(sr);
    MixSettings mx;
    mx.monoBass = 0;
    mx.limiter = 0;
    mx.tape = 0;
    mx.glue = 0;
    mx.gain = 0;
    mx.bits = 16;
    MixStatus st;

    // 1. Stereo 1 kHz sine at -20 dBFS (amp = 0.1) in-phase -> ~ -20.0 LUFS, corr ~ +1.0
    const int nFrames = int(sr * 3.5);
    std::vector<float> L(block), R(block);
    for (int done = 0; done < nFrames; done += block) {
        const int n = std::min(block, nFrames - done);
        for (int i = 0; i < n; ++i) {
            const float s = float(0.1 * std::sin(2.0 * PI * 1000.0 * double(done + i) / sr));
            L[size_t(i)] = s;
            R[size_t(i)] = s;
        }
        master.process(L.data(), R.data(), n, mx, true, st);
    }
    expect(std::fabs(st.lufsM - (-20.0f)) < 0.8f, "BS.1770 momentary LUFS ~ -20 LUFS for -20 dBFS 1kHz stereo sine");
    expect(std::fabs(st.lufsS - (-20.0f)) < 0.8f, "BS.1770 short-term LUFS ~ -20 LUFS");
    expect(std::fabs(st.lufsI - (-20.0f)) < 0.8f, "BS.1770 integrated LUFS ~ -20 LUFS");
    expect(st.corr > 0.99f, "in-phase stereo correlation > +0.99");
    const float i20 = st.lufsI, s20 = st.lufsS, m20 = st.lufsM;

    // 2. Out-of-phase stereo 1 kHz sine -> corr < -0.99
    master.reset();
    for (int done = 0; done < int(sr * 1.0); done += block) {
        const int n = std::min(block, int(sr * 1.0) - done);
        for (int i = 0; i < n; ++i) {
            const float s = float(0.1 * std::sin(2.0 * PI * 1000.0 * double(done + i) / sr));
            L[size_t(i)] = s;
            R[size_t(i)] = -s;
        }
        master.process(L.data(), R.data(), n, mx, true, st);
    }
    expect(st.corr < -0.99f, "out-of-phase stereo correlation < -0.99");

    // 3. Inter-sample True Peak test: fs/4 sine shifted by pi/4 -> sample peak -3.01 dBFS, true peak ~ 0.0 dBTP
    master.reset();
    for (int done = 0; done < int(sr * 0.5); done += block) {
        const int n = std::min(block, int(sr * 0.5) - done);
        for (int i = 0; i < n; ++i) {
            const float s = float(std::sin(PI * 0.5 * double(done + i) + PI * 0.25));
            L[size_t(i)] = s;
            R[size_t(i)] = s;
        }
        master.process(L.data(), R.data(), n, mx, true, st);
    }
    expect(st.truePeak > -0.5f && st.truePeak < 0.5f, "True Peak catches inter-sample 0 dBTP peak (vs -3.01 dBFS sample peak)");

    std::printf("  LUFS / True Peak / Correlation: ok (-20dBFS: I=%.2f S=%.2f M=%.2f; inter-sample TP=%.2f dBTP)\n",
                i20, s20, m20, st.truePeak);
}

// two notes of one key that overlap, over a key held by hand: each ends by itself
void testWhoseNote() {
    const std::string tone = R"({"name":"T","algo":11,"filter":0,"ops":[{"type":"OSC","wave":0,"level":100,"env":{"a":1,"d":100,"s":100,"r":20}}]})";
    for (const bool alone : { false, true }) {
        bool ok = false;
        const Json doc = Json::parse(R"({"v":4,"bpm":120,"tracks":[{"name":"F","mode":0,"free":1,"freeKind":"MIDI","timeBase":"SECONDS","level":80,"follow":"OFF","patch":)" + tone +
            R"(,"patterns":[{"name":"A","len":16,"notes":[]}],"freeClips":[{"id":"c","name":"C","start":0,"dur":4,"rate":1,"notes":[{"t":0.2,"dur":1.0,"pitch":60,"vel":100},{"t":0.4,"dur":0.4,"pitch":60,"vel":100}]}]}],
            "scenes":[{"id":"s1","name":"A","pats":[0]}],"sections":[{"scene":"s1","bars":4}]})", &ok);
        expect(ok, "parse two notes of one key");
        auto snap = std::make_unique<Snapshot>();
        snap->song = songFromJson(doc);
        auto e = std::make_unique<Engine>();
        e->prepare(48000, 256);
        e->setMode(1);
        e->setSnapshot(std::move(snap));
        e->command({ Command::Play });
        std::vector<float> L(256), R(256);
        double at = 0;
        const auto to = [&](double s) { for (; at < s; at += 256 / 48000.0) e->process(L.data(), R.data(), nullptr, 256); };
        const auto held = [&] { int n = 0; const Status st = e->status(); for (int i = 0; i < numVoices; ++i) n += st.heldNotes[0][i] == 61; return n; };
        to(0.1);
        if (!alone) e->liveNoteOn(0, 60, 100);
        const int hand = alone ? 0 : 1;
        to(0.3); expect(held() == 1 + hand, "a clip's note, beside the hand's");
        to(0.6); expect(held() == 2 + hand, "and a second over it");
        to(1.0); expect(held() == 1 + hand, "the shorter ends: the longer holds, and the hand's");
        to(1.4); expect(held() == hand, "the longer ends: the hand's holds");
        if (!alone) e->liveNoteOff(0, 60, 64);
        to(1.5); expect(held() == 0, "and is let go by hand");
    }
    std::printf("  whose note it is: ok\n");
}

} // namespace

int main() {
    std::printf("s88freeform:\n");
    testWhoseNote();
    testHelpersAndCeilings();
    testSimultaneousPlaybackAndVca();
    testLufsTruePeakCorrelation();
    std::printf("ALL %d CHECKS PASSED\n", checks);
    return 0;
}
