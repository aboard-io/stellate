// wavetables: sets of 1 to 64 single-cycle frames (256 points as stored), kept band-limited
// as mip levels so a TABLE operator does not alias at any pitch. A set is a lattice of dims [nx, ny, nz]
// (nx * ny * nz = frames; a plain set is [frames, 1, 1]): frame (x, y, z) is frames[x + nx * (y + ny * z)], and a
// TABLE operator reads it at a point inside the lattice by trilinear interpolation of the eight frames around it.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {

class Json;

struct WaveSet {
    // a drawn set (a song's own) and the classic ROM's: up to 64 frames; a card's cube up to 512 (8 x 8 x 8)
    static constexpr int maxFrames = 64, maxCardFrames = 512;
    static constexpr int points = 256; // raw's frame: as stored (a card's longer frame band-limited to 256 points)

    std::string name, cat;
    std::string card; // the ROM card a set is on (section 41), or empty: the machine's own ROM
    // a set whose frames are worked out, not read (the one oscillator, docs/CUBE.md): exact at any pitch, one slot when
    // it stands on a frame. X is the shape (its frames), Y a setting of it (a pulse's width, a PD wave's DCW)
    int gen = 0;
    int design = -1;  // a song's set printed from a voice design: its place in song.micro (52, LIVE); -1 drawn
    int frames = 0;
    int dims[3] = { 0, 1, 1 }; // nx, ny, nz
    // a frame as stored: 256 points (128 harmonics: 8 mip levels) or a card's 1024 or 2048 (512 or 1024 harmonics)
    int pts = 256, h0 = 128, nlev = 8;
    // the band-limited mip levels: level l keeps harmonics 1..(h0 >> l) in size(l) points (8x oversampled, at least 64).
    // loff: frames * nlev, where each level starts in mips (a long frame's levels above its own top harmonic share its top)
    mutable std::shared_ptr<const std::vector<float>> mips;
    mutable std::shared_ptr<const std::vector<uint32_t>> loff;
    mutable std::shared_ptr<const std::vector<float>> raw; // frames * 256, as drawn or stored (for the screen and tests)
    struct Pending;                    // a card's set: its frames as stored, worked out when a song first uses it
    std::shared_ptr<Pending> pending;
    void ensure() const;               // (from resolveTables, off the audio thread; once)
    void ensureRaw() const;            // its frames alone, for an LFO: of a set that is worked out, a tenth of the memory
    bool ready() const { return mips != nullptr; }
    // (Pieces.h) where its frames are in tables.wav's data, in bytes, when they were left there: they are asked for when a
    // song uses the set, let go once its mips are made, and the mips when no song has it. -1: they came with the rest
    long place = -1;
    size_t storedBytes() const { return size_t(frames) * size_t(pts) * 2; }
    size_t madeBytes() const; // and its waves, at most (a long frame's are some of that: Heap.h is asked again when it is known)
    mutable uint32_t used = 0;         // the turn (songTurn) a song last asked for it
    bool lacks() const;                // its frames are elsewhere: until they come it is silent
    // its frames come, and its waves let go, where the set is (what reads it holds its place): between two blocks only, on the thread
    // that makes them, as a browser's engine is. The app's and the plug-ins' sets have all their frames and do neither
    void come(std::vector<int16_t>&& pcm) const;
    void go() const;

    // (a long frame's small levels at least 256 points: a few strong harmonics, read linearly, fold back 60 dB down)
    int size(int l) const { return std::max(pts > points ? 256 : 64, (8 * h0) >> l); }
    // the mip level to use for a phase increment (cycles per sample)
    int levelFor(double inc) const {
        const double h = 0.6 / (inc > 1e-9 ? inc : 1e-9); // harmonics that stay under ~1.2x Nyquist
        int l = 0;
        while (l < nlev - 1 && (h0 >> l) > h) ++l;
        return l;
    }
    // a 256-point set's levels sit at fixed places (perFrame floats a frame); a long frame's where loff says
    static constexpr int perFrame = 1024 + 512 + 256 + 128 + 64 * 4;
    static int offset256(int l) { int o = 0; for (int k = 0; k < l; ++k) o += std::max(64, 1024 >> k); return o; }
    const float* level(int frame, int l) const {
        return loff ? mips->data() + (*loff)[size_t(frame) * size_t(nlev) + size_t(l)] : mips->data() + size_t(frame) * perFrame + offset256(l);
    }
    // the level a frame really holds for l: a long frame keeps none above its own top harmonic's, and those read its
    // top (the same place, but its size: reading l's longer size ran into the next frame, or off the end)
    int stored(int frame, int l) const {
        if (!loff) return l;
        const uint32_t* o = loff->data() + size_t(frame) * size_t(nlev);
        while (l < nlev - 1 && o[l] == o[l + 1]) ++l;
        return l;
    }
    // one frame at a level, linear interpolation; phase in [0, 1)
    float at(int frame, int l, double phase) const {
        l = stored(frame, l);
        const int n = size(l);
        const float* t = level(frame, l);
        const double x = phase * n;
        int i = int(x);
        const float f = float(x - i);
        i &= n - 1;
        return t[i] + (t[(i + 1) & (n - 1)] - t[i]) * f;
    }
    // that frame at that level, found once for as long as a voice reads it
    struct Frame {
        const float* t = nullptr;
        int mask = 0;
        double n = 0;
        float at(double phase) const { // (as WaveSet::at, to the bit)
            const double x = phase * n;
            int i = int(x);
            const float f = float(x - i);
            i &= mask;
            return t[i] + (t[(i + 1) & mask] - t[i]) * f;
        }
    };
    Frame read(int frame, int l) const { l = stored(frame, l); const int n = size(l); return { level(frame, l), n - 1, double(n) }; }
    int frameAt(int x, int y, int z) const { return x + dims[0] * (y + dims[1] * z); }
    // a frame's lattice point (x, y, z), each in 0..dims-1
    void latticeOf(int frame, float* p) const {
        frame = std::clamp(frame, 0, std::max(0, frames - 1));
        p[0] = float(frame % dims[0]);
        p[1] = float((frame / dims[0]) % dims[1]);
        p[2] = float(frame / (dims[0] * dims[1]));
    }
};

// The generated sets (WaveSet::gen), by name: BASICS (SINE TRIANGLE SAW PULSE; Y the width), COMBINED (the AND-ed
// waves; Y the width), PD (the eight phase-distortion shapes; Y the DCW). 0: a set of stored frames
enum { GEN_NONE, GEN_BASICS, GEN_COMBINED, GEN_PD, GEN_NOISE }; // (GEN_NOISE, a meta cube: a generator, noise, at one end and a wave at the other)
int genOf(const std::string& name);
// a generated set's Y (0..127) as a pulse's width, 0..1: 64 is the square
inline float genWidth(float y) { return std::clamp(50 + (y - 64) * 0.75f, 2.f, 98.f) / 100; }
// how near a frame (in lattice units) a point counts as on it: 0..127 in whole numbers lands on every frame
constexpr float genSnap = 0.03f;

// The eight frames around a point of a set's lattice (p in lattice units, clamped) and their weights; weights that are
// zero are left out (a plain set needs two frames, a square one four). Returns how many.
// wrap (bits 1 X, 2 Y, 4 Z; docs/CUBE.md part two): that axis is a circle of dims frames, p taken round it (0..dims,
// dims is 0 again) and the last frame mixed with the first, where an axis with ends clamps
struct Corners { int frame[8]; float w[8]; int n = 0; };
void cornersOf(const WaveSet& s, const float* p, Corners& out, int wrap = 0);
// a point (0..127) on an axis of n frames as lattice units: on a wrapped axis one turn is 128 (frame k at 128 k / n),
// taken round into 0..n; else 0..127 is 0..n-1, clamped
inline float latticeOf(float v, int n, bool wrapped) {
    n = std::max(1, n);
    if (wrapped) { const float u = v / 128 * float(n); return u - float(n) * std::floor(u / float(n)); }
    return std::clamp(v / 127, 0.f, 1.f) * float(n - 1);
}

// Builds a set from raw frames (each 256 points, any scale: normalised here).
// a cube's set from its frames as stored (pts points each, 16-bit; a song's cube resampled on the machine, 14.9), its mips
// built now (call it off the audio thread)
WaveSet cubeWaveSet(const std::string& name, const std::string& cat, int pts, const int* dims, const std::vector<int16_t>& pcm);
WaveSet makeWaveSet(const std::string& name, const std::string& cat, const std::vector<std::vector<float>>& frames, const int* dims = nullptr);
// dims from JSON ([nx, ny, nz]) for a set of `frames`: used when their product is frames, else [frames, 1, 1]
void dimsFor(const Json& j, int frames, int* dims);

// The ROM: ui/tables.json + ui/tables.wav, or the built-in SAW, SQUARE and DRAWN sets if they are missing.
struct TableRom {
    std::vector<WaveSet> sets;
    const WaveSet* find(const std::string& name) const;
};
// (no WAV but a size: that many bytes of data are elsewhere, and this is the list alone, Pieces.h)
std::shared_ptr<const TableRom> loadTableRom(const std::string& json, const uint8_t* wav, size_t size);
std::shared_ptr<const TableRom> builtinTableRom();
uint32_t songTurn(bool next = false); // a number for each song made ready for the engine, to tell what was used lately

// A drawn set from the song: frames are base64 strings of 256 signed bytes (or arrays of numbers), dims as above.
WaveSet waveSetFromJson(const Json& j);

// The sets that units read (UnitCube.cpp). A unit knows no song and no ROM, only its config, so where a song's names are looked up
// (resolveTables) the set is kept here under a mark of what is in it, and the mark is what the config says. Off the audio thread
std::string keepSet(const WaveSet& w);
std::shared_ptr<const WaveSet> keptSet(const std::string& mark); // or null
void nextKept(); // another song is about to be read
void dropKept(bool atOnce = false); // those that no unit has had for ten seconds, let go. At once: all that no unit has and this song did not ask for

// The old 24 raw tables (8 saw, 8 square, 8 drawn), for the LFO's DRAWN shape.
const float* table(int i);

// Reads the data chunk of a 16-bit (or 8-bit) mono PCM WAV. Returns false if it is not one.
bool wavData(const uint8_t* bytes, size_t size, const uint8_t*& data, size_t& len, int& bits, int& channels, int& rate);

} // namespace s88
