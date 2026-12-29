// PIECES. The sample library, the wavetables and the cards of samples are files of many megabytes, and a song uses a
// little of each. A page keeps the files itself, and gives the engine their lists alone (WasmApi.cpp: a load with a size
// and no bytes). Then the engine says what the song reads that is not here, and the page puts those pieces in:
//
//   need()             the pieces that it lacks and has not asked for before: [id, file, at, bytes] each, AT in the file's
//                      data ("samples" and "tables": the WAV's data chunk; a card's name: its .bin; "take/<id>": the number of its part). A voice's net is a whole
//                      file, "cards/singer-soprano.bin" and the like, its bytes said as 0
//   room(id, bytes)    where a piece's bytes go; null: it is not wanted (or 0 bytes: it cannot come; it is asked for again later)
//   done()             what was put in is taken up, and the song is handed to the audio thread with it
//
// What has not come yet is silent, and sounds from when it does: nothing waits. What no song uses is kept for a while, the
// latest up to IDLE bytes of it, so that an undo or a sound tried and put back is there at once; the rest is let go.
// The app and the plug-ins read the whole files, as they always did (Sample::at and WaveSet::place are -1), and all this is idle.
#pragma once
#include "SingerList.h"
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {

struct Piece {
    int id = 0;
    std::string file;
    size_t at = 0, bytes = 0;
    bool told = false, in = false;  // (asked for; and come)
    std::vector<int16_t> pcm;       // the library's and the wavetables': 16 bits a frame
    std::vector<uint8_t> data;      // a card's
    std::shared_ptr<float> part;    // a long take's ("take/<id>": StudioStreams.cpp), or in 16 bits
    std::shared_ptr<int16_t> part16;
    uint8_t* room() { return part ? reinterpret_cast<uint8_t*>(part.get()) : part16 ? reinterpret_cast<uint8_t*>(part16.get()) : pcm.empty() ? data.data() : reinterpret_cast<uint8_t*>(pcm.data()); }
};

struct Pieces {
    static constexpr size_t IDLE = size_t(5) << 20; // (the most kept of what no song uses, in bytes)
    std::vector<Piece> out;
    int ids = 0;
    bool on = false; // (a list alone has been given: the page has the files)
    // the nets that sing and speak, megabytes each, that most songs have no use for
    static constexpr int VOX = singer::SINGERS;
    static constexpr int BRASS = VOX + 1, WIND = VOX + 2, BOW = VOX + 3, MORPH = VOX + 4;
    struct Net { const char* file = nullptr; uint32_t used = 0; bool in = false, refused = false; } nets[MORPH + 1];
    std::shared_ptr<const singer::Card> cards[VOX];
    Pieces() {
        for (int i = 0; i < VOX; ++i) nets[i].file = singer::ranges[i].file;
        nets[BRASS].file = "cards/player-brass.bin";
        nets[WIND].file = "cards/player-wind.bin";
        nets[BOW].file = "cards/player-bow.bin";
        nets[MORPH].file = "cards/neural9-morph.bin";
        nets[VOX].file = "cards/vox-ml.bin";
    }
    // what there was no memory for: not asked for again until there may be (Studio::idle)
    struct Refused { std::string file; size_t at, bytes, need; std::string name; uint32_t turn; };
    std::vector<Refused> refused;
    bool isRefused(const std::string& file, size_t at, uint32_t turn = 0) { for (auto& r : refused) if (r.at == at && r.file == file) { r.turn = std::max(r.turn, turn); return true; } return false; }
    void want(const std::string& file, size_t at, size_t bytes, uint32_t turn = 0) {
        if (isRefused(file, at, turn)) return;
        for (const Piece& p : out) if (p.at == at && p.bytes == bytes && p.file == file) return;
        out.emplace_back(); out.back().id = ++ids; out.back().file = file; out.back().at = at; out.back().bytes = bytes;
    }
};

} // namespace s88
