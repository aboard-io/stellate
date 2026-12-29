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
    // One of a group: a vibrato that goes round at another time than the first's (in turns), and is that much smaller (0..1)
    void apart(double turns, double less) { vibrato.turns = vibrato.strays = turns; calmer = less; }
    // Time goes on by a frame. Frames are asked for in order
    void next(const Card& c, int frame, const Vibrato& v);
    float leans(const Card& c) const { return 0.35f * (level + 2 * walk[2] * c.life.sway); } // of effort, with the level
    float stray(const Card& c) const { return walk[0] * c.life.quick + walk[1] * c.life.slow; } // cents
    const Swing& swing() const { return vibrato; }
    // the frame as she sings it then. `near` is the plan's sound at the frame; `rested`: there is time to take a breath
    void breathe(const Card& c, const Planner& plan, int near, int frame, bool rested, Frame& f);
    // What women do with a vowel as they climb: the card's table, on the frame that is sung now (f). An open sound is
    // whatever vowels of hers it is like, not what it is called. `env` is the envelope SOON frames on, before life
    static constexpr int SOON = 8;
    void climbs(const Card& c, const float* env, int sound, Frame& f);
    // A held vowel brought `much` of the way to the card's own shape of it, so that he is one man on all his notes
    static void home(const Card& c, int sound, float opens, float much, Frame& f);
private:
    void colours(int frame, Frame& f, float amount);
    void inhales(const Card& c, const Planner& plan, int near, double t, double start, double end, double loud, Frame& f) const;
    static constexpr int WIDE = 2 * SOON + 1;
    std::array<std::array<float, KEYS>, WIDE> shares {}; // how much of each sound a frame is, SOON either side of now
    bool opened = false;
    static constexpr int STRAYS = 5;
    std::array<float, STRAYS> walk {};
    std::array<float, BINS> flick {};
    std::array<float, BINS + 1> pushed {}, turned {}; // his colour (colours), and what pushes it. The last: all the top at once
    float level = 0, airy = 0;
    Swing vibrato;
    double calmer = 0;
    uint32_t seed = 1;
    double begins = 0;                      // where this phrase began
};

} // namespace singer
} // namespace s88
