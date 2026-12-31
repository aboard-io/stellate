// Read the audio thread's state between callbacks, with no instrumentation in the render loop.
#pragma once
#include "../src/stellate88/EngineRt.h"
namespace s88 {
struct SpaceTest {
    static StagePads& places(Engine& e) { return *e.stageVoices[0].get(); }
    static bool together(Engine& e) { return e.stagers[0]->standing(); }
    static bool asleep(const StageSource& s) { return s.asleep; }
    static bool reset(const StageSource& s) { return s.asleep && !s.standing() && !s.w && !s.airM; }
    static int cursor(const StageSource& s) { return s.w; }
    static bool advanced(const StageSource& s, int from, int n) { return s.w == (from + n) % int(s.mid.size()); }
    static bool fits(const StageSource& s, int direct, int wall) {
        return s.side.size() >= size_t(direct + 136) && s.mid.size() >= size_t(wall + 136) &&
               s.lagTo[0] == direct && s.lagTo[1] == wall;
    }
    static bool sameRoom(Engine& e) {
        const auto& s = places(e).at[0];
        return s.was.space[0] == e.stageRoom->space.deep && s.was.space[9] == e.stageRoom->space.gain;
    }
    static OrganConsole& organ(Engine& e) { return e.trk[0].organ; }
    static void recover(Engine& e) { e.healAll(); }
    static void relocate(Engine& e) { e.relocate(0); }
    static bool emptyLoop(Engine& e) {
        // Exercise the guard below the song reader, which enforces one bar.
        e.mode = 1;
        e.play();
        auto& song = e.cur->song;
        const int end = song.loop[1];
        song.loop[1] = song.loop[0];
        e.start(0, 0, 60, 100, song.tracks[0].patch, false);
        song.loop[1] = end;
        return e.trk[0].manualSeed && std::isfinite(e.trk[0].manualPass);
    }
    static bool offSound(Engine& e) {
        // A worker rendering a line after a program change cannot publish into Status.
        e.trk[0].snd = 1;
        e.st.speechT = -1;
        e.renderSinger(0, 0, 16);
        return e.st.speechT == -1;
    }
};
}
