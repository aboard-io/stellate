// The AUDIO track and the recorder (docs/machine/recording.md section 44): the machine's takes (Take.h) and the cubes made on
// it, kept by id (MediaStore), what reads them (WAV and AIFF here; FLAC and the rest by the platform), and the editor
// that makes a new take of an old one (TakeEdit.cpp, Stretch.cpp). Playing the clips is Warp.h's.
#pragma once
#include "Model.h"
#include "Take.h"
#include "Warp.h"
#include <map>
#include <memory>
#include <set>
#include <string>
#include <vector>

namespace s88 {
struct Bank;

enum MediaKind { MEDIA_AUDIO = 0, MEDIA_CUBE = 1 };
// a take (kind AUDIO) or a cube (kind CUBE: frames of pts points, a lattice of dims, 16-bit)
struct Media {
    int id = 0, kind = MEDIA_AUDIO;
    std::string name;
    double bpm = 0; // a take: the tempo it was recorded (or imported) at, 0 unknown
    std::shared_ptr<const Take> take;
    int pts = 1024, dims[3] = { 8, 4, 8 };
    std::shared_ptr<const std::vector<int16_t>> cube;
    bool empty() const { return kind == MEDIA_CUBE ? !cube : !take; }
    int rate() const { return take ? take->rate : 0; }
    long frames() const { return take ? take->n : cube ? long(cube->size()) / std::max(1, pts) : 0; }
    long bytes() const { return take ? take->bytes() : cube ? long(cube->size()) * 2 : 0; }
};

// The machine's media by id. An edit never changes a take: it makes a new one (the song's clip points at it), so the
// song's history (undo) finds the old bytes where they were.
class MediaStore {
public:
    int add(Media m) { m.id = next++; const int id = m.id; items[id] = std::move(m); return id; }
    void put(Media m) { next = std::max(next, m.id + 1); items[m.id] = std::move(m); } // (restored: its own id)
    const Media* find(int id) const { auto it = items.find(id); return it == items.end() ? nullptr : &it->second; }
    void keepOnly(const std::set<int>& ids) { for (auto it = items.begin(); it != items.end();) it = ids.count(it->first) ? std::next(it) : items.erase(it); }
    std::map<int, Media> items;
    int next = 1;
};

// the media a song names: its AUDIO tracks' clips' takes, and its cubes (song.cubes[k].media: 14.9)
std::set<int> mediaOfSong(const Json& song);
// a hash of its sound (tests, and the screen's check that undo returned it)
uint32_t mediaHash(const Media& m);

// ---- reading files: WAV (via dr_wav), FLAC (via dr_flac), MP3 (via dr_mp3), or AIFF / AIFC (PCM, sowt, fl32).
// Interleaved floats, its channels and rate; false if none of them match.
bool decodeAudioFile(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate);
// Same as decodeAudioFile(), plus offline r8brain resampling when targetRate > 0 differs from the file's rate.
bool decodeAudioFile(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate, double targetRate);

// ---- the editor: a region [from, to) of a take's frames, each op making a new take
enum AudioEdit { AE_CUT, AE_COPY, AE_PASTE, AE_SILENCE, AE_REVERSE, AE_NORMALISE, AE_FADE_IN, AE_FADE_OUT, AE_GAIN, AE_CROP, AE_EFFECT, AE_STRETCH, AE_COUNT };
extern const char* const AUDIO_EDIT_NAMES[AE_COUNT]; // "CUT" .. "STRETCH"
int audioEditIndex(const std::string& name);
// What an edit renders an effect with: an insert (any of the machine's, the FX pack's and the sends-as-inserts), or the
// strip EQ (SMART EQ's, or as set); the song's tempo and where the region sits (sixteenths), its key, the seed the track's
// insert slot plays with, so it renders as the insert sounds live on the track
struct EffectSpec {
    bool eq = false;
    InsertSlot ins;
    EqSettings eqs;
    double bpm = 120, pos16 = 0;
    int key = 0;
    std::string scale = "MAJOR";
    uint32_t seed = 1;
};
using TakePtr = std::shared_ptr<const Take>;
// clip: the editor's clipboard (CUT and COPY fill it, PASTE reads it, at the take's rate); gainDb for GAIN. The new take
// (null when the edit makes none: a COPY, a CUT of all of it, a PASTE of nothing, no memory)
TakePtr editTake(const Take& in, int op, long from, long to, TakePtr& clip, float gainDb = 0, const EffectSpec* fx = nullptr);
// STRETCH (Stretch.cpp): the region made `by` times longer (1..stretchMost) at its own pitch, in windows of `window` frames
// (rounded up to a power of two, 1024..65536: longer is smoother), its loudness kept. Null where the take would pass
// maxFrames (0: no limit)
constexpr double stretchMost = 1000;
TakePtr stretchTake(const Take& in, long from, long to, double by, int window, long maxFrames = 0);

// every clip of the song's AUDIO tracks pointed at its take (null when the machine has none of that id)
// pools: each track's memories for its warped clips, made when first needed (null: those clips are silent)
using WarpPools = std::array<std::shared_ptr<WarpPool>, numTracks>;
void resolveAudio(Song& s, const MediaStore& m, WarpPools* pools = nullptr);

// ---- 14.9: a cube from audio. Frames of pts points from a held tone, read pitch-synchronously as tools/make_cube.py
// does: four periods at f0 under a Hann window, harmonics 1..pts/2-1 to 20 kHz, one set of low-peak phases (a quadratic law) for every
// frame, each frame normalised to 0.95. mono at rate; t: seconds into it
// soft (0..1): the upper partials rolled off as a softer strike does (make_cube.py's tilt: harmonic h times h^(-1.1 soft))
std::vector<float> cubeFrame(const float* mono, size_t n, double rate, double f0, double t, int pts = 1024, double soft = 0);
// the pitch of a held tone (autocorrelation around expectHz, 0: anywhere 40..2000 Hz)
double pitchOf(const float* mono, size_t n, double rate, double expectHz = 0);
// frames (each pts points, any scale) as a cube's stored pcm: 16-bit
std::vector<int16_t> cubePcm(const std::vector<std::vector<float>>& frames);
// a set from a cube on the machine (its mips built here: off the audio thread)
WaveSet cubeSet(const Media& m, const std::string& name);

} // namespace s88
