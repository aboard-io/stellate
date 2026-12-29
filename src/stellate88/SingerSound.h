// THE SINGER's sound (docs/SINGER.md, "In the engine"): frames and a pitch to samples, at any rate.
// tools/sing/vocoder is its other half. Every sound is made here: harmonics whose phase never jumps, and shaped noise.
// Between frames the pitch moves in a straight line, and so do a harmonic's size and phase. A band of noise moves in
// dB, but for a sudden rise, a burst, which waits and is up in a millisecond.
#pragma once
#include "SingerNet.h"

namespace s88 {
namespace singer {

constexpr float FLOOR = -120.f;             // dB: silence
constexpr int PARTIALS = 176;               // the most harmonics (11 kHz over 62 Hz)

struct Frame {
    float env[BINS] = {};                   // dB
    float noise[BANDS] = {};                // dB
    float voiced = 0, hz = 200, gain = 1;
    float spread = 0;                       // 0..1: how far the harmonics over 400 Hz are out of step
};

// What every singer shares at one sample rate: the noise of each band, and how an envelope says its phases.
// Made off the audio thread, once
struct Studio {
    explicit Studio(double rate);
    double rate;
    float phase[BINS][BINS];                // an envelope in dB, times this: radians at each of its levels
    std::vector<int16_t> grain[BANDS];      // each band's noise, coming round again after its own time
    float loud[BANDS];                      // from a grain's whole numbers to a power of one
};
double binOf(double hz);                    // and the other way
double levelHz(int bin);                    // the frequency of an envelope's level
double edgeHz(int band);                    // and the lower edge of a band (band BANDS: the top one's upper edge)

class Sound {
public:
    void reset(uint32_t seed);
    // the frame that comes next. It is called for the first frame too, and from then on once a frame
    void next(const Studio& s, const Frame& f);
    // n samples, added to out. The first stands `into` samples (0 or a part of one) past the frame that is sounding.
    // A frame's samples may be asked for in pieces: `into` is then where the piece begins
    void add(const Studio& s, const Pulse& card, float* out, int n, double into);
    bool silent() const { return quiet; }
    int parts = 3;                          // 1 the harmonics, 2 the noise, 3 both (for the tests)
private:
    struct Set {
        float size[PARTIALS + 4] = {}, phase[PARTIALS + 4] = {};
        float level[BANDS] = {};
        float voiced = 0, hz = 200, gain = 1;
        int count = 0;
    };
    void measure(const Studio& s, const Frame& f, Set& to) const;
    Set a, b;                               // the frame that sounds, and the one it moves to
    double cycle = 0;                       // the voice's phase at a, in cycles
    uint64_t spun[BANDS] = {};              // where each band's grain is
    bool quiet = true, heard = false;
};

} // namespace singer
} // namespace s88
