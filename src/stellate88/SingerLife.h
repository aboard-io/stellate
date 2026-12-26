// THE SINGER's life: what a living singer does that no plan writes down (tools/sing/learned/life.py says why, and how
// much; its numbers are on the card). Her pitch and her level stray a little, a phrase begins and ends softer and its
// end is breathier, no two frames of a high harmonic are quite alike, and a breath is taken in a long rest.
//
// Python knows the whole phrase. Here its end is known a second and more before it comes in a song, and not at all by
// hand: she grows softer over what is known of it.
#pragma once
#include "SingerSound.h"

namespace s88 {
namespace singer {

void prepareLife();                         // what is worked out once, before any sound

class Life {
public:
    void reset(uint32_t seed);
    // Time goes on by a frame. Frames are asked for in order
    void next(const Card& c, int frame, const Vibrato& v);
    float stray(const Card& c) const { return walk[0] * c.life.quick + walk[1] * c.life.slow; } // cents
    const Swing& swing() const { return vibrato; }
    // the frame as she sings it then. `near` is the plan's sound at the frame; `rested`: there is time to take a breath
    void breathe(const Card& c, const Planner& plan, int near, int frame, bool rested, Frame& f);
    // On a note higher than her vowel's first resonance she opens her mouth, and takes the resonance up to the note.
    // `env` is the envelope SOON frames on, before life; it changes f, the frame that is sung now
    static constexpr int SOON = 8;
    void opens(const float* env, int sound, Frame& f);
private:
    static constexpr int WIDE = 2 * SOON + 1;
    std::array<float, WIDE> firsts {}, open {}, hums {}; // the resonance; does the sound ring; is it an M, N or NG
    bool opened = false;
    static constexpr int STRAYS = 5;
    std::array<float, STRAYS> walk {};
    std::array<float, BINS> flick {};
    float level = 0, airy = 0;
    Swing vibrato;
    uint32_t seed = 1;
    double begins = 0;                      // where this phrase began
};

} // namespace singer
} // namespace s88
