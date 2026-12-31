// STELLATE 88 Free-Form linear tracks (Audio & MIDI) running simultaneously alongside session/pattern tracks.
// Pure C++17, zero JUCE, zero allocation on the audio thread.
#pragma once
#include "Take.h"
#include <array>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {

class Json;
struct Song;
struct Track;

enum FreeKind { FREE_MIDI = 0, FREE_AUDIO = 1 };
enum FreeTimeBase { TB_SECONDS = 0, TB_BEATS = 1, TB_SMPTE = 2 };
enum AutoMode { AUTO_READ = 0, AUTO_TOUCH = 1, AUTO_LATCH = 2, AUTO_WRITE = 3 };
enum FadeCurve { FADE_LINEAR = 0, FADE_EQUAL = 1, FADE_SCURVE = 2, FADE_EXP = 3 };

struct FreeNote {
    double t = 0.0;      // clip-local start time (in track's timeBase units)
    double dur = 0.25;   // clip-local duration (in track's timeBase units)
    int pitch = 60;      // MIDI note 0..127
    int vel = 100;       // velocity 1..127
    int chan = 0;        // MIDI channel 0..15
    float bend = 0.0f;   // pitch bend -8192..8191
};

struct FreeCc {
    double t = 0.0;      // clip-local time
    int cc = 1;          // controller number 0..127
    int val = 0;         // value 0..127
};

struct FreeWarpPt {
    double src = 0.0;    // source media / MIDI local time
    double dst = 0.0;    // clip timeline local time (mapped onto song)
};

struct FreeClip {
    std::string id;
    std::string name;
    std::string color;
    double start = 0.0;    // continuous song start (seconds or beats)
    double dur = 4.0;      // continuous duration (seconds or beats)
    double offset = 0.0;   // non-destructive source start offset
    double rate = 1.0;     // playback rate multiplier (0.0625..16)
    float pitchSemi = 0.0f;// audio transposition in semitones (-48..48)
    float gainDb = 0.0f;   // clip gain in dB (-60..24)
    double fadeIn = 0.0;   // fade-in duration (timeBase units)
    double fadeOut = 0.0;  // fade-out duration (timeBase units)
    int fadeCurve = FADE_EQUAL;
    std::vector<FreeWarpPt> warpPts;
    int loop = 0;
    int mute = 0;
    int media = -1;
    std::shared_ptr<const Take> take;
    std::vector<FreeNote> notes;
    std::vector<FreeCc> cc;
};

struct Marker {
    std::string id;
    std::string name;
    std::string color;
    int timeBase = TB_BEATS;
    double at = 0.0;
};

// JSON helpers (called off the audio thread)
void freeClipsFromJson(Track& tr, const Json& j);
void markersFromJson(Song& s, const Json& j);
int freeKindFrom(const Json& j);
int timeBaseFrom(const Json& j);
int autoModeFrom(const Json& j);
int fadeCurveFrom(const Json& j);

struct FreeMidiEvent {
    enum Kind : uint8_t { NoteOn = 0, NoteOff = 1, Cc = 2, Bend = 3 };
    int offset = 0;
    Kind kind = NoteOn;
    int track = 0;
    int note = 0;      // pitch or CC number
    int value = 0;     // velocity or CC value
    int chan = 0;
    float bend = 0.0f;
    uint32_t own = 0; // whose note: an end lets go the start with its number (Engine::Stroke)
    double at = 0;    // a start's place in the song and its length, sixteenths, as they are written
    float len = 0;
    bool brief = false; // an end on the very sample of its own start
};

class FreeFormEngine {
public:
    static constexpr uint32_t STROKE = 0xC0000000u; // the first of its notes' numbers
    static constexpr size_t maxActiveNotes = 256;

    // Pure math helpers
    static double warpSrcToDst(const std::vector<FreeWarpPt>& pts, double src);
    static double warpDstToSrc(const std::vector<FreeWarpPt>& pts, double dst);
    static float fadeGain(double t, double dur, double fadeIn, double fadeOut, int curve);
    // (outside: another clock's tempo, which the song keeps instead of its own; 0 none)
    static double secondsToBeats(const Song& s, double sec, double outside = 0);
    static double beatsToSeconds(const Song& s, double beats, double outside = 0);
    static std::string formatSmpte(double sec, double fps);

    void reset();
    void seek(double sec, double beats);
    void advance(double sec, double beats) {
        playSec = sec;
        playBeats = beats;
    }

    int16_t expressionAt(const Track& tr) const;
    double seconds() const { return playSec; }
    double beats() const { return playBeats; }

    // Collect sample-accurate MIDI events for all free-form MIDI tracks across [sec0, sec1) / [beat0, beat1).
    // Returns number of events written (<= maxOut). Never allocates.
    int collectMidi(const Song& s, double sec0, double sec1, double beat0, double beat1,
                    int blockFrames, FreeMidiEvent* out, int maxOut, double outside = 0);

    // Pop any still-held notes when stopping or seeking so no notes hang.
    // Returns number of NoteOff events written (<= maxOut). Never allocates.
    int flushActiveNotes(FreeMidiEvent* out, int maxOut);

    // Render all unmuted audio clips on a single free-form AUDIO track into [L, R] (adds to existing buffer).
    // Never allocates.
    void renderAudioTrack(const Song& s, const Track& tr, float* L, float* R, int frames, double sr,
                          double sec0, double sec1, double beat0, double beat1) const;

    // Track per-track bend state set by free-form MIDI clips (in semitones).
    float bendSemis(int t) const {
        return (t >= 0 && t < 32) ? trackBend[size_t(t)] : 0.0f;
    }

private:
    struct ActiveNote {
        int track = -1;
        uint8_t note = 0;
        uint8_t active = 0;
        bool beats = false; // (what its end is counted in)
        int chan = 0;
        double start = 0, end = 0;
        uint32_t own = 0;
    };
    ActiveNote* freeNote();
    uint32_t strokes = 0;

    double playSec = 0.0;
    double playBeats = 0.0;
    std::array<ActiveNote, maxActiveNotes> active {};
    std::array<float, 32> trackBend {};
};

} // namespace s88
