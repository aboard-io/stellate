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
    static auto& track(Engine& e, int t = 0) { return e.trk[size_t(t)]; }
    static bool hostedStop(Engine& e) {
        // Inspect what Stop queues before the hosted instrument consumes it.
        e.runCommand({Command::Stop});
        const auto& q = e.extEv[0];
        bool up = false, wheel = false, pedal = false, expression = false, bend = false;
        for (int i = 0; i < q.nMidi; ++i) {
            const auto& m = q.midi[i];
            if (m.status == 128 && m.d1 == 72) up = true;
            else if (m.status == 176 && m.d1 == 1 && m.d2 == 95) wheel = true;
            else if (m.status == 176 && m.d1 == 64 && m.d2 == 0) pedal = true;
            else if (m.status == 176 && m.d1 == 11 && m.d2 == 40) expression = true;
            else if (m.status == 224 && m.d1 == 0 && m.d2 == 80) bend = true;
            else return false;
        }
        return up && wheel && pedal && expression && bend;
    }
    static auto& sound(Engine& e) { return e.cur->song.tracks[0].sound(track(e).snd); }
    static int held(Engine& e, int t = 0) {
        int count = 0;
        for (int i = 0; i < 2 * numVoices; ++i) {
            auto& v = e.voiceAt(t, i);
            if (v.on && v.held) ++count;
        }
        return count;
    }
    static bool memberReset(Engine& e) {
        const auto& c = e.mpe.ch[2];
        return e.mpe.member(2) && !c[XD_BEND] && !c[XD_PRESS] && c[XD_SLIDE] == SLIDE_REST;
    }
    static bool hostJump(Engine& e) {
        e.mode = 1;
        e.play();
        e.spanP0 = 24;
        auto& rt = track(e);
        rt.manualPass = -1;
        e.start(0, 0, 60, 100, sound(e), false);
        rt.manualPass = 10;
        e.start(0, 1, 62, 100, sound(e), false);
        return rt.manualOrigin <= e.sampleClock + 1;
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
