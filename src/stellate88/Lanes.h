// THE SONG'S AUTOMATION, AS THE ENGINE PLAYS IT (docs/REST.md, "Automation"). A lane is a line drawn over the bars of the song that moves
// a setting. The page draws lanes, and says for each which places in the song it moves (ui/song-automation.js forEngine: the
// song's "autos"); here they are followed, at the end of each piece of a block, and no piece is longer than LANE_PIECE while
// there are any: so the page, a file and a plug-in's long blocks play the same.
//
// The song itself is not changed by them: Studio's document has what a hand set. The song that plays has where the lanes
// are, and is put back when it stops. A hand on a setting takes it over until then.
#pragma once
#include <algorithm>
#include <cstdint>
#include <vector>

namespace s88 {
class Json;
struct Song;

constexpr int LANES_MOST = 64, LANE_PLACES = 16, LANE_PIECE = 128;
constexpr double LANE_BACK = 0.03; // seconds: how long a setting takes back to where the hand had it

enum LaneKind : uint8_t { LK_NONE, LK_MIX, LK_SOUND, LK_PARAM, LK_STRIP_LEVEL, LK_STRIP_PAN, LK_STRIP_DEPTH, LK_STRIP_SEND, LK_NOTE, LK_GRIT, LK_GLIDE, LK_OP_DECAY, LK_JOIN, LK_SEND_MODE };
// where a lane goes. LK_MIX: f a MixField, a to c as SetMix has them. LK_SOUND: f as TurnKey's field; a the track, b the pad (-1:
// its own patch), c the operator. LK_PARAM: f a perform target. The rest: a, b, c as LK_SOUND's (c: a strip's send)
struct LanePlace {
    uint8_t kind = LK_NONE;
    int f = 0, a = 0, b = 0, c = 0, d = 0;
    bool operator==(const LanePlace& o) const { return kind == o.kind && f == o.f && a == o.a && b == o.b && c == o.c && d == o.d; }
};
LanePlace lanePlace(const Json& path);
LanePlace lanePlaceOfParam(int target);
LanePlace lanePlaceOfMix(int field, int a, int b, int c); // (as Command::SetMix has them)
bool laneOpensSend(const LanePlace& p); // one bus into another: A into B
bool laneRead(Song& s, const LanePlace& p, float& v); // false: it is not there, or goes in steps
void laneWrite(Song& s, const LanePlace& p, float v);

// The public dial's range and any tuning already on the program.
struct ModelRange {
    float low = 0, high = -1, offset = 0;
    float apply(float v) const { return high < low ? v : std::clamp(v, low, high) + offset; }
};

struct SongLane {
    enum Curve : uint8_t { LINEAR, EXP, LOG, SMOOTH, STEP };
    struct Point { double bar; float val; uint8_t curve; }; // (the curve goes from it to the next)
    struct Way { LanePlace to; std::vector<float> map; ModelRange control; }; // (map: the place's values at evenly spaced values of the lane; none: the same)
    uint32_t id = 0;
    float lo = 0, hi = 1, base = 0;
    bool adds = false, based = false; // (adds: what a hand set, moved by the lane's distance from its middle. based: that is BASE, not the first place's)
    std::vector<Point> points;
    std::vector<Way> ways;
    float height(double bar) const; // 0..1
};
void readLanes(Song& s, const Json& j);

// the places of a drum's strip that lanes move, where STRIP, written whole, has them elsewhere than S
void laneStrip(const Song& s, int track, int pad, const Json& strip, std::vector<LanePlace>& out);

class LaneRun {
public:
    // another copy of the song plays now: HANDS are the places that a hand has just been at in it
    void adopt(Song& s, const std::vector<LanePlace>& hands, bool another);
    void hand(const LanePlace& p);
    void hand(Song& s, const LanePlace& p, float v); // (one that may only say again where it is, as a host does)
    // N samples on, to BAR of the song (below 0: nowhere in it)
    void step(Song& s, bool playing, double bar, int n, double sr, bool turned,
              double manualBar = -1);
    void releaseHands() { for (int i = 0; i < many; ++i) runs[i].taken = false; }
    bool any() const { return many > 0; }
    bool moving() const { return left > 0; }
    bool begins = false;            // this step was the first since the song stood
    int many = 0;
    uint64_t manuals = 0;           // use the console clock even in a one-frame callback
    uint64_t on = 0;                // which move something now
    float value[LANES_MOST] = {};   // and to where, in the lane's own numbers
private:
    struct Run { uint32_t id = 0; bool taken = false, said = false; float rest[LANE_PLACES] = {}, now[LANE_PLACES] = {}; };
    Run runs[LANES_MOST], was[LANES_MOST];
    const Song* of = nullptr;
    int left = 0, back = 0;
    bool went = false;
};
} // namespace s88
