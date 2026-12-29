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

// Indices only. A song edit can replace the entire bank between blocks.
struct Head {
    uint64_t owner = 0;
    int region = 0, key = 0, group = 0, offBy = 0;
    double pos = 0, time = 0, lift = -1;
    float tail = 0, choke = 0, level = 0, velocity = 0, random = 0;
    float filter[2][2][4] {};
    bool wrapped = false, exitBlend = false;
    void end(float seconds);
};
struct Key {
    uint64_t at = 0;
    uint32_t turn = 0;
    float random = 0;
    int note = 0, velocity = 0;
    bool legato = false, lifted = false;
};
struct Player {
    Head heads[96];
    uint32_t turns[128] {};
    int switchKey = -1, previous = -1;
    int16_t cc[128] {}; // MIDI value + 1, zero means use the instrument's default
    bool down[128] {};
    void reset();
    void event(const Map&, Key&, uint64_t owner, int action, double held);
    float render(const Map&, const Bank&, uint64_t owner, double sr, float bend, float* l, float* r,
                 int n, float fade, float fadeStep, bool& sounding);
};
}
}
