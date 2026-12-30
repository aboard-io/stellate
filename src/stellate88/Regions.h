#pragma once
#include <cstdint>
#include <memory>
#include <vector>

namespace s88 {
class Json;
struct Bank;
namespace regions {
struct Map;
const std::vector<int>& recordings(const Map&);
std::shared_ptr<const Map> read(const Json& map);
// Share unchanged pages with the playing snapshot. Replacements and changes
// to bank-wide settings invalidate the whole map.
std::shared_ptr<const Map> edited(const Json& map, const std::shared_ptr<const Map>& previous,
                                  const Json& edits, int track);

// Indices only. A song edit can replace the entire bank between blocks.
constexpr int maxRegions = 12338;
struct Head {
    uint64_t owner = 0;
    int region = 0, key = 0, group = 0, offBy = 0;
    double pos = 0, time = 0, lift = -1;
    float tail = 0, choke = 0, level = 0, velocity = 0, random = 0;
    float filter[2][2][4] {};
    float eq[3][2][2] {};
    float last[2] {}, releaseLevel = 1, amp = 0, strength = 1;
    double exitAt = -1;
    bool wrapped = false, exitBlend = false, choked = false;
    void end(float seconds, bool choke = false);
};
struct Key {
    uint64_t at = 0;
    float random = 0;
    int note = 0, velocity = 0, preview = -1;
    bool legato = false, lifted = false;
};
struct Player {
    // Track players defer the two large arrays until Engine::tablesFor.
    explicit Player(bool ready = true) { if (ready) prepare(); }
    void prepare() { heads.resize(96); turns.resize(maxRegions); }
    std::vector<Head> heads;
    std::vector<uint16_t> turns;
    uint64_t switches[128] {};
    int implicit = -1, previous = -1, preview = -1;
    float bend = 0;
    // Interrupted heads decay on the track, independently of the next voice.
    float residual[2] {};
    int remaining = 0;
    bool pedalEvent = false;
    bool pedal(const Map&, int before, int after) const;
    void stop(uint64_t owner);
    int16_t cc[128] {}; // MIDI value + 1, zero means use the instrument's default
    bool down[128] {};
    void reset();
    void event(const Map&, Key&, uint64_t owner, int action, double held);
    float render(const Map&, const Bank&, uint64_t owner, double sr, float pitchBend, float* l, float* r,
                 int n, float fade, float fadeStep, bool& sounding, float* last);
};
}
}
