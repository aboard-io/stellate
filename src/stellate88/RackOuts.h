// A RACK'S OTHER OUTPUTS (docs/RACKS.md, Other outputs): the AUX OUTs of a modular rack, four stereo pairs, each to a GROUP
// the track chooses (Track::auxOut), so that a kick, a snare and hats of one rack have a fader, an EQ, inserts and sends
// each. What a voice leaves in them (Micro's BSEND, ports 8 to 15) goes through what its main output does on its way out
// of the voice (its loudness, the JUICE, the 5 Hz high-pass, the operator's envelope, level and pan), a voice at a time;
// the voices sum here, a bus an output. From there it has the track's high-pass, converter and preset gain, its mute and
// solo, and goes into its GROUP (Process.cpp). It passes neither the track's inserts, EQ, fader nor sends. An output with
// no GROUP is part of the main output, added in the voice (Neural9.cpp), as if its cords went there.
// One of these is made for a track off the audio thread (Engine::setSnapshot), the first time its song sends an output on.
#pragma once
#include "Converter.h"
#include "Insert.h"
#include "Juice.h"
#include "Model.h"
#include <vector>

namespace s88 {

struct RackOuts {
    static constexpr unsigned pair(int p) { return 3u << (2 * p); } // (its two bits in Prog::aux)
    // one voice's: what follows its cords (reset as its note starts), and what it said last, for a note cut short
    struct Voice {
        Juice juice[2 * auxOuts]; float x[2 * auxOuts] = {}, y[2 * auxOuts] = {}, last[2 * auxOuts + 2] = {}; bool on = false;
        void reset(const Juice& now) { for (Juice& j : juice) j = now; for (float& v : x) v = 0; for (float& v : y) v = 0; for (float& v : last) v = 0; on = true; }
    };
    std::vector<Voice> voices;          // 2 * numVoices: the track's, then its layers'
    std::vector<float> buf;             // auxOuts * 2 * maxBlock: the voices' sum
    TrackStrip strip[auxOuts];          // (at unity, for the mute's glide and the console's sum)
    isd::Converter conv[auxOuts];
    float dc[auxOuts][4] = {}, tail[2 * auxOuts + 2] = {}, gain = -1; // (tail: the last of notes cut short, dying away; the main output's two after the others')
    int model = -1;                     // the converter's (DAC_*, -1 not set yet)

    float* side(int p, int ch, int stride) { return &buf[size_t((2 * p + ch) * stride)]; }
    void silence() { for (Voice& v : voices) v.on = false; for (auto& d : dc) for (float& v : d) v = 0; for (float& v : tail) v = 0; for (auto& c : conv) c.reset(); for (auto& s : strip) s.reset(); }
};

} // namespace s88
