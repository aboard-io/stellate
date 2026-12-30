// Sample memory: the library (16-bit, at each sample's own rate) plus samples made on the machine,
// and the wavetable ROM. A Bank is copied cheaply (sample data is shared), so the audio thread can be
// handed a new one.
#pragma once
#include "Frames.h"
#include "Tables.h"
#include <cstdint>
#include <memory>
#include <set>
#include <string>
#include <vector>

namespace s88 {

struct Song;
class Json;

struct Sample {
    std::string name, group, cat;
    int vel = 1, rr = 1, rate = 32000, root = 60, loop = -1; // loop: start of the loop, -1 for none
    int loopEnd = -1;                                         // its end (exclusive), -1 for the sample's end
    float tune = 0;                                           // cents the recording sits above its root (pitch correction)
    int lo = 0, hi = 127;  // the keys this sample's zone covers (multi-zone instruments)
    std::string zone;      // samples with the same zone (or the same lo..hi) are one zone's layers and round robins
    std::string card;      // a ROM card's (section 41): its own memory, not the 16 MB ROM's
    int stored = 2;        // bytes a frame where it is kept: 2, or 1 on a card of companded samples (THE GM CARD, 58)
    bool user = false;
    std::shared_ptr<const Frames> data, right;
    std::vector<int> slices; // empty until chopped
    int groupIndex = -1;
    // (Pieces.h) where its frames are in their file's data, in bytes, when they were left there: they come when a song uses the
    // sample and go when none does. -1: they came with the rest, or were made here. Until they come DATA is null and it is silent
    long at = -1;
    size_t frames = 0;     // how many there are, here or there
    mutable uint32_t used = 0; // the turn (songTurn) a song last had it
    size_t length() const { return data ? data->size() : frames; }
    const char* file() const { return stored == 1 ? card.c_str() : "samples"; }
    size_t storedBytes() const { return frames * size_t(stored); }
    bool lacks() const { return at >= 0 && !data; }
    void put(std::vector<uint8_t>&& bytes); // a card's frames come (mu-law)
    void put(std::vector<int16_t>&& pcm);   // the library's
};

struct SampleZone { // velocity layers, then round robin candidates in each
    int lo = 0, hi = 127;
    std::vector<int> layers;
    std::vector<std::vector<int>> cands;
};

struct SampleGroup {
    std::vector<SampleZone> zones; // in key order; one zone (0..127) for a single-sample instrument
    int size = 0;
    const SampleZone& zoneFor(int note) const; // the zone holding the note, else the nearest
};

struct Bank {
    std::vector<Sample> samples;
    std::vector<SampleGroup> groups;
    std::shared_ptr<const TableRom> tables = builtinTableRom();
    std::shared_ptr<const uint32_t> turn; // (a song's copy: its songTurn, held as long as the song is)
    size_t romSampleBytes = 0; // the library's sample data as the ROM holds it (entries may share it)

    // Reads samples.json + samples.wav (16-bit mono PCM; offset and len count samples). Returns false
    // (and adds a synthetic BLIP) if they don't parse. No WAV but a size: that many bytes of data are elsewhere (Pieces.h),
    // and this is the list alone; so with a card's.
    bool loadLibrary(const std::string& json, const uint8_t* wav, size_t size);
    // A card of samples put in (THE GM CARD, section 58): its list (JSON: {samples: [...]}) and its data (mu-law, a byte
    // a frame). Returns how many samples it added (0: nothing read); dropCard takes a card's out again
    int loadCard(const std::string& name, const Json& meta, const uint8_t* data, size_t size);
    int dropCard(const std::string& name, bool reindex = true);
    bool hasCard(const std::string& name) const;
    // the names of every card's samples once put in (kept when it is out: a song that names one plays it silent, not as
    // the ROM's first sample; THE ARCHIVE CARD's, section 76, have no prefix of their own as THE GM CARD's "GM " is)
    std::set<std::string> cardNames;
    // Reads tables.json + tables.wav (256-point frames); keeps the built-in sets if they don't parse.
    bool loadTables(const std::string& json, const uint8_t* wav, size_t size);
    void index(); // rebuild groups after adding samples
    int find(const std::string& name) const;
    int findGroup(const std::string& group) const; // a sample of the group (or of that name), -1 if none
    int numUser() const;
    // the sample to play for a note: zone by key, layer by velocity, then round robin
    // (rrMode 0 ONE SAMPLE, 1 ROUND ROBIN with the counter rr, 2 RANDOM with the number rnd)
    int pick(int sample, int note, int vel, int rrMode, int& rr, uint32_t rnd) const;

    // Slices (section 31): at the transients (how 0), into how many even parts (2..32), or with gridFrames a slice every so
    // many frames (a note length at the song's tempo). At most maxSlices. Stores and returns them (the first is 0).
    static constexpr int maxSlices = 32;
    const std::vector<int>& chop(int si, int how, double gridFrames = 0);

    // Adds a sample made from audio at any rate: kept at its own rate (storedRate), normalised, 16-bit. maxLen: the most
    // frames it may hold, at the rate it is kept at. Returns its index.
    static constexpr double maxRate = 48000;
    static double sourceRate(double rate) { return rate >= 1000 && rate <= 768000 ? rate : 32000; } // (nonsense: as the library's)
    static double storedRate(double rate) { return sourceRate(rate) > maxRate ? maxRate : sourceRate(rate); }
    int addSample(const float* data, size_t n, double rate, const std::string& name, size_t maxLen = 0, const float* right = nullptr);
    static std::string labelFor(const std::string& base, int n); // "TAPE 3", up to 14 characters
};

// Points every SAMPLE operator that names a library group at a sample of it.
void resolveSamples(Song& s, const Bank& b);
// (62.5) The song's moved loops (song.sampleLoops) put on its copy of the bank: a library sample of that name loops there.
// Before resolveSamples, so CODEC and XFADE copy the moved loop.
void applySampleLoops(const Song& s, Bank& b);
// (49.6, spec 73) a program's impulses that name a sample, found in the library: a song's (resolveSamples) and one run
// outside a song (the DESIGN page's, the tests' microRun) alike
namespace mc { struct Prog; }
void resolveImpulses(mc::Prog& p, const Bank& b);

} // namespace s88
