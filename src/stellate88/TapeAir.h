// THE AIR round a tape loop (docs/TAPE-MOUNTAIN.md): loudspeakers that play what its heads hear, and microphones that pick
// them up again, for a record head, for the speakers themselves (the amplifier) and for the ear. Where each one stands is the
// sound: a path of r metres comes r / 343 seconds late and 1 / r as loud, and loses its top on the way; a mountain between
// two of them bends it round the edge (Maekawa, Noise reduction by screens, 1968), and its faces send it back.
//   A loop that gains more than it loses howls, at the pitch whose wave fits its way round. What holds it is what holds a
// real one: an amplifier that gives no more than it has, and a cone that is duller the harder it is driven.
// run() goes a block along on the audio thread, sample by sample, so the block's size is not heard; no allocation there.
// Pure: tests/s88tapeair.cpp drives it with no engine. Lengths in the settings are centimetres, as on the page.
#pragma once
#include <cstdint>
#include <vector>

namespace s88 {

constexpr int airSpeakers = 4, airMics = 2, airFaces = 6;
class TapeWalk; // (TapeWalk.h: what is carried while it plays)
class TapeNight; // (TapeNight.h: Nell and Bert's live air offsets)
struct WalkSet;

struct AirSpeaker {
    bool on = false;
    float x = 0, y = 0, z = 0, turn = 0, level = 0.5f; // turn: which way it faces, in turns from x towards y
    float over[airMics] = {};                          // how much longer the way to each microphone is over what stands between
};
struct AirMic { bool on = false; float x = 0, y = 0, z = 0, level = 0.5f; };
struct AirFace { float x = 0, y = 0, z = 0, turn = 0, size = 0; }; // what sends sound back: a place, the way it faces, how much
struct AirSettings {
    AirSpeaker speakers[airSpeakers];
    AirMic mics[airMics];
    AirFace faces[airFaces];
    float amp = 0, hear = 0, echo = 0.5f; // the microphones into the speakers at once; into the mix; what the faces give back
    bool any() const { for (const auto& s : speakers) if (s.on) return true; return false; }
};

class TapeAir {
public:
    void prepare(double sr, int maxBlock);    // (off the audio thread)
    void reset();                             // clears delay ring, filters and wind phase (deterministic start)
    // on: false, and it dies away in a moment. in: what the heads hear, n of each. The microphones, after it: L, R
    void run(int n, const AirSettings& s, bool on, const float* inL, const float* inR, TapeWalk* walk = nullptr, const TapeNight* night = nullptr, const WalkSet* walkSet = nullptr, int walkOff = 0);
    bool busy() const { return power > 0; }   // something is in the air still
    std::vector<float> L, R, hearL, hearR, spk0; // what they hear, for the tape; for the ear; speaker 0 output
    float speaker[airSpeakers] = {}, mic[airMics] = {}; // the peaks, for the picture
    static float gainOf(float level) { return 4 * level * level; } // half way is one, all the way 12 dB more
    static constexpr double sound = 343;                           // metres a second

private:
    static constexpr int bits = 17, size = 1 << bits, mask = size - 1; // 2.7 s at 48 kHz: 900 m
    std::vector<float> ring; // each speaker's last `size` samples
    uint32_t at = 0;
    double sr = 48000, wind = 0;
    float sway[8] = {}; // how the air moves, kept from one block to the next
    float power = 0;
    struct Path {
        bool on = false;
        double d = 0, to = 0, was = 0; // the delay in samples: now, where it goes, and the one it fades from
        int fade = 0;
        float g = 0, want = 0, k = 1, to2 = 1, lp = 0, sway = 0, bends = 0, bent = 0; // (sway: how far the air moves it, of bends; bent: the one it fades from)
        int phase = 0;
    } P[airSpeakers][airMics][1 + airFaces];
    struct Voice { // a speaker: its amplifier and its cone
        float level = 0, env = 0, hs[2] = {}, ps[2] = {}, ls[2] = {}, give = 1;
        float lg = 0, la = 0, lb = 0;
    } V[airSpeakers];
    struct Ear { float level = 0, dc = 0; } E[airMics];
    float amp = 0, hear = 0, two = 0; // two: the microphones are a pair, left and right
    float ha = 0, hb = 0, hg = 0;     // the cone's low end
    float pg[airSpeakers] = {}, pa[airSpeakers] = {}, pb[airSpeakers] = {}; // its own colour, no two alike
    void aim(Path& p, double metres, float gain, double top, int phase, bool jumped);
    void cone(Voice& v) const;
    float read(int s, double d) const;
};

} // namespace s88
