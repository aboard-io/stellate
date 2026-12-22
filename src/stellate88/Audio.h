// The AUDIO track and the hard-disk recorder (docs/STELLATE88.md section 44): the machine's takes (stereo, 16-bit at
// audioRate) and cubes made on it, kept by id (MediaStore: RAM, or the EXPANDED card's disk), what reads them (WAV and
// AIFF here; FLAC and the rest by the platform), the destructive editor, and the clips' playback on the song's bars.
// No JUCE, no allocation in renderClip (the audio thread).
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
// a take (kind AUDIO: ch 2, interleaved, at audioRate) or a cube (kind CUBE: frames of pts points, a lattice of dims)
struct Media {
    int id = 0, kind = MEDIA_AUDIO;
    std::string name;
    int ch = 2, rate = audioRate;
    int pts = 1024, dims[3] = { 8, 4, 8 };
    double bpm = 0; // a take: the tempo it was recorded (or imported) at, 0 unknown
    std::shared_ptr<const std::vector<int16_t>> pcm;
    std::shared_ptr<const Take> wave; // ... or a take in floating point, at its own rate (44.12); then pcm is null
    long frames() const { return wave ? wave->n : pcm ? long(pcm->size()) / (kind == MEDIA_CUBE ? std::max(1, pts) : std::max(1, ch)) : 0; }
    long bytes() const { return wave ? wave->bytes() : pcm ? long(pcm->size()) * 2 : 0; }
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
// FNV-1a of a take's bytes (tests, and the screen's check that undo returned them)
uint32_t mediaHash(const Media& m);

// ---- reading files: a WAV (PCM 8, 16, 24, 32 bit, float 32 or 64; WAVE_FORMAT_EXTENSIBLE) or an AIFF / AIFC (PCM, sowt,
// fl32). Interleaved floats, its channels and rate; false if it is neither
bool decodeAudioFile(const uint8_t* b, size_t n, std::vector<float>& x, int& ch, double& rate);
// interleaved audio of ch channels at rate, as a take: stereo (a mono file both sides; past two, the first two), 16-bit,
// resampled to audioRate (a windowed sinc), at most maxFrames (0: no limit)
// (outRate: another rate than audioRate, as a saved loop goes back to the engine's rate)
std::vector<int16_t> toTake(const float* x, size_t frames, int ch, double rate, size_t maxFrames = 0, double outRate = audioRate);

// ---- the destructive editor: a region [from, to) of frames of a take (stereo int16), each op making a new take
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
// in: the take; clip: the editor's clipboard (CUT and COPY fill it, PASTE reads it); gainDb for GAIN. Returns the new take
// (empty when the edit makes nothing: a CUT of all of it, a PASTE of nothing)
std::vector<int16_t> editTake(const std::vector<int16_t>& in, int op, long from, long to, std::vector<int16_t>& clip, float gainDb = 0, const EffectSpec* fx = nullptr);
// STRETCH (Stretch.cpp): the region made `by` times longer (1..stretchMost) at its own pitch, in windows of `window` frames
// (rounded up to a power of two, 1024..65536: longer is smoother), its loudness kept. Empty where the region would pass
// stretchFrames or the take maxFrames (0: no limit)
constexpr double stretchMost = 1000;
constexpr long stretchFrames = long(audioRate) * 300;
std::vector<int16_t> stretchTake(const std::vector<int16_t>& in, long from, long to, double by, int window, long maxFrames = 0);
// an insert (or the EQ) rendered over interleaved stereo floats at audioRate, as the track's slot would play it
void renderEffect(float* L, float* R, long n, const EffectSpec& fx);

// ---- playback (the audio thread): clip c over n output samples at sample rate sr, from song position s0 (sixteenths
// from the song's first bar) advancing ds a sample; secPerStep: a sixteenth's seconds now (a free clip's speed). Adds
// into L and R. Sample-exact on the grid: a clip at a sixteenth starts on the sample the song reaches it, its first frame.
// A stretched clip's grains (WSOLA): each starts within 10 ms of where the song is, where it lines up best with the grain
// before it (so the overlaps add in phase and the pitch holds). The last two grains' starts are kept here, a track's,
// for the clip that last stretched (by its take and place); after a jump the grain before is taken where the song was.
// bend: the song's tempo curve, its places the song's (null: a steady tempo, ds and secPerStep say it). A free clip then
// runs from its own start by the samples since; a locked one is placed by the map, stretched unless the tempo over the
// whole of it is steady and its own.
struct StretchRt { int media = -1; double at = -1; long j[2] = { -1, -1 }; double a[2] = { 0, 0 }; };
void renderClip(const Clip& c, double s0, double ds, int n, double sr, double secPerStep, float* L, float* R, StretchRt* st = nullptr, const TempoClock* bend = nullptr);
// the clip's length on the song, in sixteenths (free: at secPerStep)
double clipSteps(const Clip& c, double secPerStep);
// every clip of the song's AUDIO tracks pointed at its take (null when the machine has none of that id, or when room
// says it does not fit: room[id] false); the song's cubes' sets made (their mips built once, kept in cache by id)
// pools: each track's memories for its warped clips, made when first needed (null: those clips are silent)
using WarpPools = std::array<std::shared_ptr<WarpPool>, numTracks>;
void resolveAudio(Song& s, const MediaStore& m, const std::set<int>* unloaded = nullptr, WarpPools* pools = nullptr);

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
