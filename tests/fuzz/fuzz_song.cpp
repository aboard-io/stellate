// A song, however broken: songFromJson, a snapshot swap into the engine, play with MIDI from the input's dice, a
// perform ramp and a stutter, a second swap while playing, a bake of every pattern. The audio stays finite and in
// bounds, and nothing crashes.
#include "fuzz_common.h"
#include "../../src/stellate88/Mangles.h"

extern "C" int LLVMFuzzerTestOneInput(const uint8_t* data, size_t size) {
    if (size > 200000) return 0;
    const std::string text(reinterpret_cast<const char*>(data), size);
    bool ok = false;
    const s88::Json j = s88::Json::parse(text, &ok);
    if (!ok) return 0;
    s88::Studio& st = fz::studio();
    fz::Dice d(fz::hash(data, size));
    // the model alone, and a bake of each pattern (the mangles a bar at a time)
    {
        const s88::Song s = s88::songFromJson(j);
        for (int t = 0; t < s.nTracks; ++t)
            for (int p = 0; p < int(s.tracks[size_t(t)].patterns.size()) && p < 4; ++p) { int len = 0; (void)s88::renderPattern(s, t, p, 0, -1, len); }
    }
    fz::takes(st);
    if (!st.setSong(j)) { fz::settle(st); return 0; }
    st.setTransport(d.upTo(2), 0, d.upTo(2), 100);
    st.command({ s88::Command::Play });
    fz::playBlocks(st, d, 4);
    s88::Command r { s88::Command::Ramp, d.upTo(s88::numPerformTargets), d.upTo(7) - 1 };
    r.x = float(d.upTo(200)) - 20;
    st.command(r);
    s88::Command s { s88::Command::Stutter, 1, d.upTo(6) };
    s.x = 0.7f;
    if (d.upTo(3) == 0) st.command(s);
    fz::playBlocks(st, d, 3);
    // song version 3 on the transport: a scene launched, a section located, back to the song, a motion
    bool h = false;
    s88::Json a1 = s88::Json::array(); a1.push(d.upTo(4)); st.call("launchScene", a1, h);
    s88::Json a2 = s88::Json::array(); a2.push(d.upTo(6)); st.call("locate", a2, h);
    fz::playBlocks(st, d, 2);
    s88::Json a3 = s88::Json::array(); a3.push(false); st.call("loopScene", a3, h);
    st.setSong(j); // the same song again: a swap while the transport runs
    st.engine().liveNoteOn(d.upTo(16), d.upTo(128), 1 + d.upTo(127));
    fz::playBlocks(st, d, 3);
    st.statusJson(false);
    fz::settle(st);
    return 0;
}
