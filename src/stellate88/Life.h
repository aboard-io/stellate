// The cellular automata a LIFE SUB plays (docs/machine/song.md 19.2). ui/os/music/automata.js is the same machine for the
// screen, and says what each rule's text means; tests/s88life.cpp holds this one to the pictures it wrote.
#pragma once
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {

constexpr int lifeCells = 4096, lifeRows = 64, lifeCols = 256; // the most a picture holds
enum LifeEnd { LE_AGAIN, LE_NEW, LE_HOLD };                    // when it dies or settles: the first picture again, a new one, or stay

struct LifeSpec {
    std::string rule = "B3/S23";
    int rows = 8, cols = 16, wrap = 1, fill = 30, end = LE_AGAIN;
    uint32_t seed = 1;
    bool drawn = false;     // cells is the first picture; without, the seed makes one
    std::vector<int> cells; // each its column + 256 rows + 65536 states
};
// how cells become notes: at most `most` at once; join: cells side by side are one note; v their velocity, less for the
// quieter ones unless flat; fresh: only the cells that are new
struct LifeVoice { int most = 4, join = 1, v = 100, flat = 0, fresh = 0; };
struct LifeNote { int16_t c = 0, r = 0, len = 1; uint8_t v = 100; };
struct LifePicture { std::vector<uint8_t> cells, loud; };

// The pictures of a run, up to `most` of them (0: as many as it holds before it starts again). ended: it starts again (or
// holds) after the last
std::vector<LifePicture> lifePictures(const LifeSpec& s, int most, bool& ended);
void lifeNotes(const LifePicture& p, int rows, int cols, const LifeVoice& o, std::vector<LifeNote>& out);

// Every note of a run, made off the audio thread as a song is read
struct LifeRun {
    std::vector<LifeNote> notes;
    std::vector<int> first; // where each picture's notes start, then the end
    bool holds = false;     // it stays on its last picture
    // picture g's notes: [from, to)
    void range(long g, int& from, int& to) const {
        const long n = long(first.size()) - 1;
        const long k = n <= 0 ? 0 : g < 0 ? 0 : g < n ? g : holds ? n - 1 : g % n;
        from = n <= 0 ? 0 : first[size_t(k)]; to = n <= 0 ? 0 : first[size_t(k) + 1];
    }
};
std::shared_ptr<const LifeRun> lifeRun(const LifeSpec& s, const LifeVoice& o); // (the last few are kept, so an edit elsewhere costs nothing)

} // namespace s88
