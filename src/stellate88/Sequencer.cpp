// The sequencer: each track's patterns a bar at a time, through the pattern's mangles, onto the pending queue. In the
// song (mode 1) the sections play in order, each its scene's patterns; looping a scene (mode 0) each track plays its
// current pattern (a launched scene's, from the bar), or rests where the scene rests it.
#include "Dests.h"
#include "EngineRt.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
// Which pattern plays track step k: the track's own (looping a scene), or the one its section's scene names (the song)
bool stepSource(const Song& S, int t, int mode, int curPat, bool silent, long k, int& pat, int& local, int& pass) {
    const Track& tr = S.tracks[size_t(t)];
    const auto locate = [&](long n) {
        const int len = tr.patterns[size_t(pat)].len;
        const auto& r = tr.seq;
        const int lo = std::min(r.start, len - 1), count = std::min(r.end, len) - lo;
        pass = int(n / count);
        local = int(n % count);
        if (r.dir == 1 || (r.dir == 2 && (pass & 1))) local = count - 1 - local;
        if (r.dir == 3) local = int(hash32(S.seed, uint32_t(t), uint32_t(n), 317u) % uint32_t(count));
        local += lo;
    };
    if (mode == 0 || S.sections.empty()) {
        if (silent) return false;
        pat = std::clamp(curPat, 0, int(tr.patterns.size()) - 1);
        locate(k);
        return true;
    }
    const double D = tr.stepSize();
    const double p16 = double(k) * D;
    const long bar = long(std::floor(p16 / 16 + 1e-9));
    long into = 0;
    const int sec = S.sectionAt(bar, into);
    if (sec < 0) return false;
    pat = S.scenes[size_t(S.sections[size_t(sec)].scene)].pats[t];
    if (pat < 0 || pat >= int(tr.patterns.size())) return false;
    const long steps = tr.freeClock ? long(std::lround(p16 / D)) : long(std::lround((p16 - double(bar - into) * 16) / D)); // from the section's start (FREE: the song's)
    locate(steps);
    return true;
}

// ... and how often that pattern has played through in the sections before
long playsBefore(const Song& S, int t, int mode, long k) {
    if (mode == 0 || S.secPlays.empty()) return 0;
    long into = 0;
    const int sec = S.sectionAt(long(std::floor(double(k) * S.tracks[size_t(t)].stepSize() / 16 + 1e-9)), into);
    return sec < 0 ? 0 : S.secPlays[size_t(sec)][size_t(t)];
}

struct EngineSource : BarSource {
    const Song* S = nullptr;
    int t = 0, mode = 0, cur = 0;
    bool silent = false;
    bool step(long k, int& pat, int& local, int& pass) const override { return stepSource(*S, t, mode, cur, silent, k, pat, local, pass); }
    long before(long k) const override { return playsBefore(*S, t, mode, k); }
};

inline int barSteps(double D) { return std::max(1, int(std::lround(16 / D))); }
} // namespace

bool Engine::patternFor(int t, long k, int& pat, int& local) const {
    int pass = 0;
    return stepSource(cur->song, t, mode, trk[size_t(t)].cur, trk[size_t(t)].silent, k, pat, local, pass);
}

int Engine::sceneFor(long bar, long& sceneBar) const {
    const Song& S = cur->song;
    sceneBar = 0;
    if (mode == 1 && !S.sections.empty()) {
        long into = 0;
        const int sec = S.sectionAt(bar, into);
        if (sec >= 0) { sceneBar = into; return S.sections[size_t(sec)].scene; }
    }
    sceneBar = std::max(0L, bar - sceneOrigin);
    return loopSceneIdx >= 0 && loopSceneIdx < int(S.scenes.size()) ? loopSceneIdx : S.scenes.empty() ? -1 : 0;
}

// The scene playing ends: in SONG, where the next section begins (the section as arranged, its repeats included); in
// PATTERN, where the longest pattern playing comes round again (its cycle from where it started). A pattern, a scene
// or a locate already waiting for its bar ends it there, sooner. Stopped, there is none (-1).
double Engine::sceneEnd16() const {
    if (cur == nullptr || !playing) return -1;
    const Song& S = cur->song;
    const double p = pos16;
    double end = -1;
    const double loopLen = double(S.loop[1] - S.loop[0]) * 16;
    if (mode == 1 && !S.sections.empty() && loopLen > 0 && S.sectionStart.size() == S.sections.size() + 1) {
        double q = std::fmod(p, loopLen);
        if (q < 0) q += loopLen;
        long into = 0;
        const int sec = S.sectionAt(S.loop[0] + long(std::floor(q / 16 + 1e-9)), into);
        if (sec >= 0) end = p - q + double(S.sectionStart[size_t(sec) + 1] - S.loop[0]) * 16;
    } else {
        double cyc = 0, origin = 0;
        for (int t = 0; t < S.nTracks; ++t) {
            const TrackRt& rt = trk[size_t(t)];
            const Track& tr = S.tracks[size_t(t)];
            if (rt.silent || tr.patterns.empty()) continue;
            const int pat = std::clamp(rt.cur, 0, int(tr.patterns.size()) - 1);
            const double c = double(std::max(1, tr.patterns[size_t(pat)].len)) * tr.stepSize();
            if (c > cyc + 1e-9) { cyc = c; origin = rt.origin; }
        }
        if (cyc <= 0) { cyc = 16; origin = double(sceneOrigin) * 16; } // (nothing playing: the bar)
        end = origin + (std::floor((p - origin) / cyc + 1e-9) + 1) * cyc;
    }
    auto sooner = [&](double at) { if (at > p + 1e-9 && (end < 0 || at < end)) end = at; };
    if (songAt >= 0) sooner(songAt);
    if (sceneModeAt >= 0) sooner(sceneModeAt);
    if (scenePending >= 0) sooner(sceneAt);
    for (int t = 0; t < S.nTracks; ++t) if (trk[size_t(t)].queued != -1) sooner(trk[size_t(t)].queuedAt);
    return end;
}

void Engine::launchScene(int i) {
    if (cur == nullptr || i < 0 || i >= int(cur->song.scenes.size())) return;
    const Scene& sc = cur->song.scenes[size_t(i)];
    int8_t pats[numTracks];
    for (int t = 0; t < numTracks; ++t) pats[t] = int8_t(sc.pats[t] >= 0 ? std::min(sc.pats[t], 127) : -2);
    launchScene(i, pats, 0, 0);
}

// Playing, the song moves there at the next bar (as a launched scene does), or at a step that is said: up to it what plays plays on, a scene
// looping included, then the song from the bar asked for. Stopped: where PLAY starts.
void Engine::locate(int bar, int step, int leave) {
    if (cur == nullptr) return;
    startBar = std::max(0, bar);
    startStep = std::clamp(step, 0, 15);
    if (!playing) { if (mode != 1) { mode = 1; sceneModeAt = -1; } return; }
    songTo = double(startBar) * 16 + startStep;
    songAt = 16 * s16() > LONG_BAR * sr ? pos16 : leave > pos16 ? leave : (std::floor(pos16 / 16 + 1e-9) + 1) * 16; // (a bar of minutes: there and then)
    sceneModeAt = -1; // (a scene launched over the song waiting for the bar: the locate is the later word)
}

void Engine::enterLocatedBar() {
    autoTxSec = -1; autoTxAt = -1;
    remixer.leaveSection();
    arrivingPreview = queuedPreview;
    queuedPreview = {};
}

void Engine::songHandover() {
    enterLocatedBar();
    const double over = std::max(0.0, pos16 - songAt);
    songAt = -1;
    mode = 1;
    scenePending = -1;
    for (auto& rt : trk) { rt.queued = -1; rt.silent = false; rt.muteHold = -1; }
    pos16 = songTo;
    cameTo -= over; // (the bar's edge, wherever the block began)
    relocate(pos16); // (from the bar's first step: those already due play at the block's start)
    pos16 += over;
}

void Engine::loopScene(bool on) {
    if (cur == nullptr) return;
    const Song& S = cur->song;
    if (on) {
        if (mode == 0) return;
        long into = 0;
        const int sec = S.sectionAt(long(std::floor((playing ? pos16 : double(startBar) * 16) / 16 + 1e-9)), into);
        if (sec >= 0) launchScene(S.sections[size_t(sec)].scene); // from the bar (now, stopped)
        else { mode = 0; sceneModeAt = -1; }
        return;
    }
    if (mode == 1) return;
    mode = 1;
    sceneModeAt = -1;
    songAt = -1;
    scenePending = -1;
    for (auto& rt : trk) { rt.queued = -1; rt.silent = false; }
    if (playing) relocate(pos16);
}

void Engine::queuePattern(int t, int p) {
    if (cur == nullptr || t < 0 || t >= numTracks) return;
    const Song& S = cur->song;
    if (anyLent) for (int u = 0; u < S.nTracks; ++u) if (S.tracks[size_t(u)].joins == t) queuePattern(u, p); // (what stands in its rack goes with it)
    TrackRt& rt = trk[size_t(t)];
    p = std::clamp(p, 0, int(S.tracks[size_t(t)].patterns.size()) - 1);
    if (!playing) { rt.cur = p; rt.silent = false; rt.queued = -1; rt.barDirty = true; return; }
    const double at = (std::floor(pos16 / 16 + 1e-9) + 1) * 16;
    rt.queued = p;
    rt.queuedAt = at;
    if (mode == 1) { // a pattern launched over the arrangement: everything goes to PATTERN at the bar, in step
        for (int u = 0; u < S.nTracks; ++u) {
            if (u == t) continue;
            TrackRt& o = trk[size_t(u)];
            if (o.queued < 0) { o.queued = o.cur; o.queuedAt = at; }
        }
        sceneModeAt = at;
    }
}

void Engine::launchScene(int i, const int8_t* pats, int setMask, int mutesBefore) {
    if (cur == nullptr) return;
    const Song& S = cur->song;
    Scene sc;
    int on[numTracks];
    for (int t = 0; t < numTracks; ++t) on[t] = (setMask >> t) & 1 ? 1 : -1;
    if (!playing) { // now
        for (int t = 0; t < S.nTracks; ++t) {
            TrackRt& rt = trk[size_t(t)];
            if (pats[t] >= 0) { rt.cur = std::clamp(int(pats[t]), 0, int(S.tracks[size_t(t)].patterns.size()) - 1); rt.silent = false; }
            if (pats[t] == -2) rt.silent = true;
            rt.queued = -1;
            rt.muteHold = -1;
            rt.barDirty = true;
            if (i >= 0 && i < int(S.sceneSound.size()) && S.sceneSound[size_t(i)][size_t(t)] >= 0) rt.snd = S.sceneSound[size_t(i)][size_t(t)];
        }
        mode = 0;
        scenePending = -1;
        loopSceneIdx = i;
        sceneOrigin = long(std::floor(pos16 / 16 + 1e-9));
        return;
    }
    const double at = (std::floor(pos16 / 16 + 1e-9) + 1) * 16;
    queuedPreview = {};
    songAt = -1; // (a locate waiting for the bar: the scene is the later word)
    for (int t = 0; t < S.nTracks; ++t) {
        TrackRt& rt = trk[size_t(t)];
        if (pats[t] >= 0) { rt.queued = std::clamp(int(pats[t]), 0, int(S.tracks[size_t(t)].patterns.size()) - 1); rt.queuedAt = at; }
        else if (pats[t] == -2) { rt.queued = -2; rt.queuedAt = at; } // a rest, from the bar
        else if (mode == 1) { rt.queued = rt.cur; rt.queuedAt = at; }
        if (on[t] >= 0) {
            rt.muteHold = (mutesBefore >> t) & 1;
            schedule(at, ev::MUTE, t, 0, 0);
        }
    }
    if (setMask == 0) schedule(at, ev::MUTE, 0, 0, 0); // (no mutes to hand over: the event that says the scene has arrived)
    loopSceneIdx = i;
    sceneOrigin = long(std::lround(at / 16));
    if (mode == 1) sceneModeAt = at;
    scenePending = i;
    sceneAt = at;
}

// The take is over: PLAY, STOP, a jump, a host's loop, another song. What the transport let go rings out, and belongs to it: no note
// that begins goes on with its breath, slides from it, or is plucked on its string. The players put their hands back where they
// start: a first note comes from nowhere. (Not a track where a key is still down: somebody is playing it across the join.)
void Engine::endTake() {
    for (auto& v : voices) if (v.on && !v.held) v.over = true;
    for (int t = 0; t < numTracks; ++t) {
        TrackRt& rt = trk[size_t(t)];
        // Chord detection measures the first pluck from this performance’s start.
        rt.lastPitch = -1; rt.inChord = false; rt.slid = -1; rt.lastStartAt = performanceOrigin; rt.lastVoice = -1; rt.accRun = 0; rt.lastAccentAge = 0;
        rt.moved = false; rt.movedAt = 0; rt.moveSince = 0;
        bool held = false;
        for (int i = 0; i < numVoices; ++i) { const Voice& v = voices[size_t(t * numVoices + i)]; held = held || (v.on && v.held); }
        if (held) continue;
        if (rt.performer.sound >= 0) rt.before = rt.performer; // (what still rings is as it was let go)
        const auto arm = rt.performer.arm;
        rt.performer = {}; rt.performer.arm = arm;
        for (auto& h : rt.bowHand) h = {};
    }
}

// a performance begins, by PLAY or by a host's: the dice, the clocks and what the players remember are as they are at every start
void Engine::freshTake() {
    wentBack = 0; cameTo = -1;
    seedStreams(cur->song.seed); // a song replays the same each time
    cardOrigin = sampleClock;
    for (int g = 0; g < cur->song.nBuses; ++g) for (const InsertSlot& s : cur->song.buses[size_t(g)].inserts) if (!isLab(s.type)) if (InsertProc* p = procOf(s)) p->restart(); // (the buses' effects' oscillators too)
    if (stageRoom) stageRoom->restart(); // (and the stage's room)
    stageSec = 0.0;
    for (bool& h : insHush) h = false; // (the designs heard again)
    busHush = false;
    for (auto& v : voices) if (!v.on) v.age = 0; // (and its notes find the voices in the same order as the first time)
    endTake();
    for (auto& rt : trk) { // and what is counted since PLAY
        rt.sampler.reset();
        rt.manualPass = 0;
        rt.manualSeed = 0;
        rt.moves = 0; rt.starts = 0; rt.performer.arm = {};
        rt.haveVowel = false; rt.nSung = 0; rt.word = 0; rt.songWord = -1;
        for (double& f : rt.lastFollow) f = -1;
        for (auto& r : rt.rr) for (int& x : r) x = 0;
    }
}

void Engine::play() {
    if (playing || cur == nullptr) return;
    playing = true;
    // (the song starts at its own tempo, though it was put on in this very moment: it slid there from the last song's, for two seconds)
    if (warpTail || (bpmHold <= 0 && !(host.valid && syncToHost.load(std::memory_order_relaxed)))) { warpTail = false; bpm = bpmGoal = bpmBase = cur->song.bpm; bpmRate = 0; }
    freshTake();
    if (mode == 1) enterLocatedBar();
    else queuedPreview = {};
    pos16 = mode == 1 ? double(startBar) * 16 + startStep : 0;
    if (mode == 0) sceneOrigin = 0; // the scene looping starts with the transport
    freeForm.reset();
    if (pos16 > 0) freeForm.seek(FreeFormEngine::beatsToSeconds(cur->song, pos16 / 4.0, outsideBpm()), pos16 / 4.0);
    relocate(pos16);
    for (auto& rt : trk) if (rt.queued >= 0) rt.queuedAt = 0;
    if (sceneModeAt >= 0) sceneModeAt = 0;
    looper.transportStarted(pos16); // ---- THE LOOPER (section 60): a free loop's first bar is the transport's
}

void Engine::stop() {
    queuedPreview = arrivingPreview = {};
    remixer.leaveSection();
    autoTxSec = -1; autoTxAt = -1;
    if (!playing) return;
    playing = false;
    lanes.releaseHands(); // Stop and Play may arrive in one block.
    playUntil = 0;
    for (int t = 0; t < numTracks; ++t) stopControllers(t);
    allOffSoft(true);
    endTake();
    freeForm.reset();
    numPending = 0;
    for (auto& rt : trk) {
        rt.laneSost = rt.laneSustain = false;
        rt.laneNow = -1; rt.playStep = -1; rt.stepHits = 0; rt.nShp = 0; rt.firstShp = -1;
        rt.silent = false; // (stopped: every track on its current pattern again)
        for (float& l : rt.lane) l = -1;
        for (float& h : rt.hand) h = -1;
        rt.muteHold = -1;
        rt.barK0 = -1;
        rt.sungEnd = -1e9; // (from here, the first sung note is a phrase's)
        rt.lanePadMask = 0;
        rt.carry.clear(); for (auto& R : rt.lays()) { R.carry.clear(); R.barK0 = -1; }
    }
    if (sceneModeAt >= 0) { mode = 0; sceneModeAt = -1; }
    songAt = -1;
    scenePending = -1;
    if (rs.state == 1) rs.state = 0; // an armed resample that never started
    looper.transportStopped(pos16, s16()); // ---- THE LOOPER (section 60): a first recording ends on its last bar line
    if (ar.state == 2) runCommand({ Command::AudioRecStop }); // (section 44: a take ends where the song stops)
    else if (ar.state == 1 && ar.countLeft <= 0) ar.state = 0; // (counted in, never punched in)
}

void Engine::relocate(double pos) {
    // Play, a running locate and a host discontinuity share this entry.
    auto labs=[seeking=cameTo>=0](const InsertRow& row){
        for(const auto& s:row) if(isLab(s.type)) if(auto p=procOf(s)) p->restart(seeking);
        for(const auto& old:row.leaving) if(auto p=old.second->proc.get()) p->restart();
    };
    labs(cur->song.mix.inserts);
    for(const auto& tr:cur->song.tracks) {
        labs(tr.inserts);
        for(int g=0;g<=int(tr.sounds.size());++g)
            for(const auto& pad:tr.kitOf(g)) labs(pad.strip.inserts);
    }
    for(int g=0;g<cur->song.nBuses;++g) labs(cur->song.buses[g].inserts);
    for(const auto& row:cur->song.loss) labs(row.inserts);
    if (cameTo > pos + 1e-6) wentBack += std::round((cameTo - pos) * 96) / 96;
    cameTo = pos;
    warpSeat = true; // (a place given: on a curve, the whole sample playing up to it reaches)
    const Song& S = cur->song;
    if (numPending > 0 || pos != 0) allOffSoft(true);
    singersStop();
    endTake();
    {
        FreeMidiEvent dummy[64];
        (void)freeForm.flushActiveNotes(dummy, 64);
    }
    const double seconds = FreeFormEngine::beatsToSeconds(S, pos / 4.0, outsideBpm());
    freeForm.seek(seconds, pos / 4.0);
    for (int t = 0; t < numTracks; ++t) stopControllers(t);
    numPending = 0;
    const double loopLen = double(S.loop[1] - S.loop[0]) * 16;
    const double nextBar = std::floor(pos / 16 + 1e-9) * 16 + (std::fmod(pos, 16) > 1e-9 ? 16 : 0);
    for (int t = 0; t < numTracks; ++t) {
        TrackRt& rt = trk[size_t(t)];
        const Track& tr = S.tracks[size_t(t)];
        auto& in = trk[size_t(playsOn[t])];
        if (const auto value = freeForm.expressionAt(tr))
            in.clipExpression(S.tracks[size_t(playsOn[t])], value);
        const double D = tr.stepSize();
        rt.origin = mode == 1 ? std::floor(pos / loopLen + 1e-9) * loopLen : 0;
        rt.k = long(std::ceil((pos - rt.origin) / D - 1e-6));
        if (rt.k < 0) rt.k = 0;
        const long here = rt.k;
        const int len = tr.patterns[size_t(std::clamp(rt.cur, 0, int(tr.patterns.size()) - 1))].len;
        rt.pass = mode == 1 ? 0 : int(rt.k / len);
        if (rt.queued >= 0) rt.queuedAt = nextBar;
        if (rt.muteHold >= 0) schedule(nextBar, ev::MUTE, t, 0, 0); // a scene still waiting: at the new bar
        rt.barK0 = -1;
        rt.carry.clear(); for (auto& R : rt.lays()) { R.carry.clear(); R.barK0 = -1; }
        // A swung step, a late note or a roll begun before here may still have to sound: the steps are read from the bar's start,
        // and the last of the bar before, which has what runs over its end. And one written after here may have sounded already.
        // What was due before here is over; but a note written at this very place is why one goes there, and is played at once
        const long bar = long(std::floor((pos - rt.origin) / 16 + 1e-9)) * barSteps(D);
        const long loose = long(std::ceil(0.65 + std::fabs(double(tr.groove)) / 200 / D)); // (its offset and HUMAN, in steps; its groove)
        rt.lookTo = here; rt.lookPast = here + loose + 1; rt.lookFrom = pos;
        rt.k = std::max(0L, std::min(bar, here) - 1 - loose);
        if (mode == 1 && !tr.sounds.empty()) { // (the sound the section there plays: live notes play it too)
            long into = 0;
            const int sec = S.sectionAt(long(std::floor(pos / 16 + 1e-9)), into);
            rt.snd = sec >= 0 && sec < int(S.secSound.size()) ? S.secSound[size_t(sec)][size_t(t)] : 0;
        }
        rt.manualOrigin = sampleClock + 1;
        rt.manualFrame = uint64_t(std::round(seconds * sr));
        if (rt.manualSeed) rt.manualPass = -1;
        // A speed change can precede the first sounding key.
        if (manual(tr, tr.soundOk(rt.snd)) && !tr.rotorMoves.empty()) {
            const double beat = pos / 4;
            const double at = tr.timeBase == TB_BEATS ? beat : seconds;
            const auto& moves = tr.rotorMoves;
            const auto next = std::lower_bound(moves.begin(), moves.end(), at,
                [](const auto& a, double b) { return a.first < b; });
            if (next != moves.begin()) in.clipWheel((next - 1)->second);
        }
        rt.organ.clear();
    }
    if (sceneModeAt >= 0) sceneModeAt = nextBar;
    barNext = std::ceil(pos / 4 - 1e-9);
}

double Engine::swung(double at) const { return swungAt(at, cur->song.swing, cur->song.swingDiv); } // (Tempo.h)

static bool triplet(double D) { return std::fabs(D * 4 - std::round(D * 4)) > 1e-6; }

// Where a written place falls, in sixteenths from its track's start: the song's swing, and the track's own shuffle, which holds
// back every second sixteenth. One rule for a note's start, its end and the lanes, and no place overtakes another: with both the
// second sixteenth is held back no further than half way to the next. A triplet is played as it is written
bool Engine::even(const Track& tr) const { return tr.seq.swing != 0 ? tr.seq.swing == .5 : (cur->song.swing == 50 && tr.shuffle == 0) || triplet(tr.stepSize()); }
double Engine::swayed(const Track& tr, double at) const {
    if (tr.seq.swing != 0) {
        const double pair = 2 * tr.stepSize();
        const double u = at - pair * std::floor(at / pair);
        return at + (tr.seq.swing * 2 - 1) * std::min(u, pair - u);
    }
    return swayedAt(at, cur->song.swing, cur->song.swingDiv, tr.shuffle);
}
double Engine::place(const Track& tr, double at) const { return even(tr) || (tr.seq.swing == 0 && onThird(at)) ? at : swayed(tr, at); }

// the other way: what was written, for it to fall here (a note played live, as it is recorded)
double Engine::writtenAt(int t, double pos) const {
    const Track& tr = cur->song.tracks[size_t(t)];
    const double at = pos - trk[size_t(t)].origin - tr.groove / 100 * 0.5;
    if (even(tr)) return at;
    // The ends of a clock pair (or a song beat) stay where they are.
    const double span = tr.seq.swing != 0 ? 2 * tr.stepSize() : 4;
    double lo = std::floor(at / span) * span, hi = lo + span;
    for (int i = 0; i < 48; ++i) { const double mid = (lo + hi) / 2; (swayed(tr, mid) <= at ? lo : hi) = mid; }
    return hi;
}

double Engine::stepPos(int t, long k) const { // swing, shuffle and groove, in sixteenths
    const Track& tr = cur->song.tracks[size_t(t)];
    const double local16 = double(k) * tr.stepSize(), at = trk[size_t(t)].origin;
    return at + (even(tr) ? local16 : place(tr, local16)) + tr.groove / 100 * 0.5; // (groove: the track early, negative, or late)
}

void Engine::schedule(double pos, uint8_t type, int t, int note, int vel, int flags) {
    if (numPending >= maxPending) return;
    pend[numPending] = { pos, type, int8_t(t), uint8_t(note & 127), uint8_t(std::clamp(vel, 0, 127)), uint8_t(flags) };
    pend[numPending++].seq = queueCount++;
}

void Engine::buildTrackBar(int t, long k0) {
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    const double D = tr.stepSize();
    const int K = barSteps(D);
    MangleCtx c;
    c.song = &S; c.track = &tr; c.t = t; c.mode = tr.mode; c.steps = K; c.D = D; c.bpm = bpmNear(rt.origin + double(k0) * D);
    c.bar = mode == 1 ? S.loop[0] + long(std::floor(double(k0) * D / 16 + 1e-9)) : long(std::floor((rt.origin + double(k0) * D) / 16 + 1e-9));
    long sceneBar = 0;
    const int scene = sceneFor(c.bar, sceneBar);
    chordsForBar(S, scene, sceneBar, c);
    std::copy(std::begin(c.under), std::end(c.under), rt.barChord);
    // the pads the scene drops on a drum track (looping: the scene launched; none before one is)
    rt.barPadMask = tr.mode == MODE_DRUMS && scene >= 0 && (mode == 1 || loopSceneIdx >= 0) ? S.scenes[size_t(scene)].padMute[t] : 0;
    c.mangles = &tr.patterns[size_t(std::clamp(rt.cur, 0, int(tr.patterns.size()) - 1))].mangles; // (a bar with no pattern: the current one's, for live notes)
    // the bar before's notes still sounding: kept from when it was built (a rebuild of the same bar keeps them)
    const long prevK0 = rt.barK0;
    if (rt.barK0 != k0) {
        if (rt.barK0 == k0 - K) std::swap(rt.carry, rt.carryNext);
        else rt.carry.clear();
    }
    c.carry = &rt.carry;
    if (rt.arpStage >= 0 && rt.nheld > 0) { c.liveHeld = rt.held; c.liveVel = rt.heldV; c.nLive = rt.nheld; c.liveStage = rt.arpStage; }
    EngineSource src;
    src.S = &S; src.t = t; src.mode = mode; src.cur = rt.cur; src.silent = rt.silent;
    // the MANGLE operators' layers of the sound the bar plays (docs/STELLATE88.md 1)
    const int in = playsOn[t]; // (PLAYS INTO: the instrument's)
    const Track& ins = S.tracks[size_t(in)];
    const int ks = soundAt(in, in == t ? k0 : long(std::floor(double(k0) * D / ins.stepSize() + 1e-9)));
    const int pg = tr.mode == MODE_DRUMS ? 0 : ins.soundOk(ks >= 0 ? ks : trk[size_t(in)].snd);
    const std::vector<OpLayer>& Ls = tr.mode == MODE_DRUMS ? tr.layers : ins.layersOf(pg);
    bool follows = false;
    for (const OpLayer& L : Ls) follows = follows || L.follows;
    buildBar(c, src, k0, rt.bar, rt.carryNext, *scratch, follows && rt.layers ? &rt.layers->pre : nullptr);
    // each layer: the bar's notes (after the track's mangles, its SUBs and its follow; before the follow when the layer's
    // chain follows the chords itself) through the layer's chain, polyphonic, its own dice, the notes of its bar before
    // still sounding (an ARP holds them), the keys held into its ARP
    const int nl = tr.mode == MODE_DRUMS ? 0 : std::min(int(Ls.size()), int(rt.lays().end() - rt.lays().begin()));
    if (nl != rt.nLay || pg != rt.laySound) for (auto& R : rt.lays()) { R.carry.clear(); R.carryNext.clear(); R.barK0 = -1; }
    rt.nLay = nl;
    rt.laySound = pg;
    if (nl > 0) {
        bool plays = false;
        for (int j = 0; j < K && !plays; ++j) { int pp = 0, lo = 0, pa = 0; plays = src.step(k0 + j, pp, lo, pa); }
        for (int j = 0; j < nl; ++j) {
            const OpLayer& L = Ls[size_t(j)];
            LayerRt& R = rt.layers->at[size_t(j)];
            if (prevK0 != k0) { // (as the track's: the bar after the one built, or afresh)
                if (prevK0 == k0 - K && R.barK0 == prevK0) std::swap(R.carry, R.carryNext);
                else R.carry.clear();
            }
            R.barK0 = k0;
            const int nA = int(c.mangles->size());
            MangleCtx lc = c;
            lc.liveHeld = nullptr; lc.liveVel = nullptr; lc.nLive = 0; lc.liveStage = -1;
            if (R.live.arpStage >= nA && R.live.nheld > 0) { lc.liveHeld = R.live.held; lc.liveVel = R.live.heldV; lc.nLive = R.live.nheld; lc.liveStage = R.live.arpStage - nA; }
            layerBar(lc, L, L.follows ? rt.layers->pre : rt.bar, plays, R.carry, R.bar, R.carryNext, *scratch);
        }
    }
    rt.barK0 = k0;
    rt.barDirty = false;
}

// the sound a step plays: in the song, its section's (the sound changes chased from the start); a scene looped, as in
// the first section that plays it
int Engine::soundAt(int t, long k) const {
    const Song& S = cur->song;
    if (S.tracks[size_t(t)].sounds.empty()) return -1;
    if (mode == 1 && !S.sections.empty()) {
        const long bar = long(std::floor(double(k) * S.tracks[size_t(t)].stepSize() / 16 + 1e-9));
        long into = 0;
        const int sec = S.sectionAt(bar, into);
        return sec >= 0 && sec < int(S.secSound.size()) ? S.secSound[size_t(sec)][size_t(t)] : -1;
    }
    return loopSceneIdx >= 0 && loopSceneIdx < int(S.sceneSound.size()) ? S.sceneSound[size_t(loopSceneIdx)][size_t(t)] : -1;
}

void Engine::scheduleStep(int t, long k) {
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    const double D = tr.stepSize();
    const int K = barSteps(D);
    const long k0 = k - rtmod(k, K);
    if (rt.barK0 != k0 || rt.barDirty) buildTrackBar(t, k0);
    const int j = int(k - k0);
    // the step event: the playhead and the pattern's lanes (where it is: its step and pass); a rest clears them
    int pat = 0, local = 0, pass = 0;
    const bool plays = stepSource(S, t, mode, rt.cur, rt.silent, k, pat, local, pass);
    if (plays && mode == 1) rt.cur = pat;
    if (k >= rt.lookTo) rt.lookTo = 0;
    if (k >= rt.lookPast) rt.lookPast = 0;
    rt.looking = k < rt.lookPast;
    int step = -1;
    if (const double at = stepPos(t, k); numPending < maxPending && !(k < rt.lookTo && at < rt.lookFrom - 1e-9)) {
        schedule(at, ev::STEP, t, local & 127, 0);
        Pending& e = pend[numPending - 1];
        e.step = rt.origin + double(k) * D;
        step = numPending - 1;
        e.pat = int16_t(plays ? pat : -1); e.local = int16_t(local); e.pass = int32_t(std::min(pass, 1 << 30)); e.before = int32_t(plays ? playsBefore(S, t, mode, k) : 0);
        e.len = float(stepPos(t, k + 1) - at); // (a shaped lane moves through it)
        { // the chord under this step (JUST tunes a choir to its root)
            const Chord& ch = rt.barChord[std::clamp(int(std::floor(double(j) * D + 1e-6)), 0, 15)];
            int tones = 0;
            const KeyOctave* o = tr.oct.get(); // (in half steps, whatever the keys)
            const int home = o ? o->home(ch.root) : ch.root;
            const int root = o != nullptr ? o->half(home) : (ch.root % 12 + 12) % 12;
            for (int q = 0; q < ch.n; ++q) tones |= 1 << (o != nullptr ? (o->half(home + ch.tones[q]) - root + 12) % 12 : ((ch.tones[q] % 12) + 12) % 12);
            e.chord = uint16_t(root | (tones << 4));
        }
    }
    const bool drum = tr.mode == MODE_DRUMS;
    // a drum track's pads dropped on this step: the scene's, and the PAD n MUTE lanes' (each holds its last value at -1,
    // as lanes do; a pad's lane gone, it plays). What the mangles and SUBs made is dropped after them: a muted pad is
    // simply silent, and (never triggered) it chokes nothing
    int padDrop = 0;
    if (drum) {
        int has = 0;
        if (plays) {
            const Pattern& P = tr.patterns[size_t(pat)];
            for (const LaneDef& l : P.lanes) {
                if (!l.on || l.dst != LD_DEST || padMutePad(l.dest) < 0) continue;
                const int bit = 1 << padMutePad(l.dest), v = laneValue(l, local, pass, P.len);
                has |= bit;
                if (v >= 0) rt.lanePadMask = v >= 64 ? rt.lanePadMask | bit : rt.lanePadMask & ~bit;
            }
        }
        rt.lanePadMask &= has;
        padDrop = rt.barPadMask | rt.lanePadMask;
    }
    if (tr.seq.patched && !tr.seq.outputs) return;
    const int in = playsOn[t]; // (PLAYS INTO: the sound is the instrument's)
    const Track& ins = S.tracks[size_t(in)];
    const int snd = soundAt(in, in == t ? k : long(std::floor(double(k) * D / ins.stepSize() + 1e-9)));
    const Patch& sp = ins.sound(snd >= 0 ? snd : trk[size_t(in)].snd);
    bool singing = false; // a track that sings (a VOICE operator)
    if (!drum) for (const auto& o : sp.ops) singing = singing || isSingingOp(o);
    const int from = tr.wordsFrom >= 0 && tr.wordsFrom < S.nTracks && tr.wordsFrom != t ? tr.wordsFrom : -1;
    for (int i = 0; i < rt.bar.n; ++i) {
        const MNote& x = rt.bar.e[i];
        const int s = int(std::floor(x.t + 1e-4f));
        if (!(s == j || (j == 0 && s < 0) || (j == K - 1 && s >= K))) continue;
        if ((x.flags & MNote::FILL) && !fill) continue;
        if ((x.flags & MNote::NOFILL) && fill) continue;
        if (padDrop && (padDrop >> tr.padOf(x.n)) & 1) continue;
        scheduleNote(t, -1, rt.bar, i, k0, snd, singing, from, rt.lastFollow);
    }
    // the MANGLE operators' layers: their own bars, on their own voices (their singer's consonants early as the track's)
    for (int q = 0; q < rt.nLay && rt.layers; ++q) {
        LayerRt& R = rt.layers->at[size_t(q)];
        const auto& Ls = ins.layersOf(rt.laySound);
        if (q >= int(Ls.size())) break;
        const auto& Lq = Ls[size_t(q)];
        const bool lsings = Lq.type == OP_VOICE || (Lq.op >= 0 && Lq.op < numOps && isSingingOp(Lq.patch.ops[size_t(Lq.op)]));
        for (int i = 0; i < R.bar.n; ++i) {
            const MNote& x = R.bar.e[i];
            const int s = int(std::floor(x.t + 1e-4f));
            if (!(s == j || (j == 0 && s < 0) || (j == K - 1 && s >= K))) continue;
            if ((x.flags & MNote::FILL) && !fill) continue;
            if ((x.flags & MNote::NOFILL) && fill) continue;
            scheduleNote(t, q, R.bar, i, k0, snd, lsings, from, R.lastFollow);
        }
    }
    // a lane on the sound itself is what this step's notes are struck with: a player a little early (HUMAN, or as written) has
    // changed his hand by then, so the step lands with its first note
    if (step < 0 || !plays) return;
    const auto& patternLanes = tr.patterns[size_t(pat)].lanes;
    if (std::none_of(patternLanes.begin(), patternLanes.end(), [](const LaneDef& l) { return l.on && l.dst == LD_DEST && padMutePad(l.dest) < 0; })) return;
    double first = pend[step].pos;
    for (int i = step + 1; i < numPending; ++i) if ((pend[i].type & 7) == ev::ON && pend[i].t == t) first = std::min(first, pend[i].pos);
    pend[step].len += float(pend[step].pos - first);
    pend[step].pos = first;
}

// one note of a bar onto the pending queue (the track's, lay -1, or a MANGLE operator's layer): where it falls (swing,
// its offset, the track's humanize), what it sings, its consonants early, its sound, its OFF
// (bar, i: the note, in its bar; lastFollow: per place in a chord, the track's or the layer's own)
void Engine::scheduleNote(int t, int lay, const NoteList& bar, int i, long k0, int snd, bool singing, int from, double* lastFollow) {
    const MNote& x = bar.e[i];
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    const double D = tr.stepSize();
    const int K = barSteps(D);
    const bool drum = tr.mode == MODE_DRUMS;
    const Track& ins = S.tracks[size_t(playsOn[t])];
    const Patch& sp = ins.sound(snd >= 0 ? snd : trk[size_t(playsOn[t])].snd);
    const float speechRate = sp.speech.rate;
    float inhale = 0; // BREATH SYNC: a phrase after a rest starts with a breath in, the note started that much earlier
    bool ownBreath = true; // (BREATH SYNC set; else the style's, left out where the note cannot start early enough)
    { const auto& Ls = ins.layersOf(rt.laySound); // (a MANGLE operator's layer sings from its own patch)
      const Patch& ip = lay >= 0 && lay < int(Ls.size()) ? Ls[size_t(lay)].patch : sp;
      if (singing) for (const auto& o : ip.ops) if (isSingingOp(o)) { ownBreath = o.inhale > 0; inhale = ownBreath ? o.inhale : styleInhale(o.vstyle, voiceOf(o).buzz || voiceOf(o).unvoiced ? -1 : o.voiceType); break; } } // (0: the style's own breath)
    {
        const long ks = k0 + std::clamp(long(std::lround(x.t)), 0L, long(K)) ;
        // the step it is given out at (scheduleStep), and not the nearest: a late note at a bar's end is that bar's
        const double step = rt.origin + double(k0 + std::clamp(long(std::floor(x.t + 1e-4f)), 0L, long(K) - 1)) * D;
        const double off = double(x.t) - double(ks - k0), written = double(k0) * D + double(x.t) * D;
        const bool level = even(tr), sways = (x.flags & MNote::SWAY) != 0;
        double at = level ? stepPos(t, ks) + off * D : rt.origin + (sways ? swayed(tr, written) : place(tr, written)) + tr.groove / 100 * 0.5;
        // its end falls where a note written there would, so what was written to last until the next does. (An end on a third is
        // a triplet's only when its start stayed where it was written: a swung note's end sways with it)
        double lasts = double(x.len) * D;
        if (!level) {
            const double starts = sways ? swayed(tr, written) : place(tr, written), end = written + lasts;
            lasts = std::max(0.0, (!sways && std::fabs(starts - written) < 1e-6 ? place(tr, end) : swayed(tr, end)) - starts);
        }
        if (numPending + 3 > maxPending) return; // (its key down and its key up, or neither)
        const double start = at;
        int vel = x.v;
        humanizeNote(S, t, k0, lay < 0 ? i : i + 4096 * (lay + 1), D, tr.human, at, vel); // (a layer's own dice)
        double end = at + lasts;
        // the score player (ScorePlayer.h): each plays as loud as its part asks. (Their time together is the song's: Tempo.h)
        // By its place in the pass it is written in: a hand may bring a song's first note a little before the song
        const double pass = double(S.loop[1] - S.loop[0]) * 16;
        const float scored = S.play.on && mode == 1 ? float(std::clamp(start - rt.origin, 0.0, std::max(0.0, pass - 1e-3))) : -1;
        if (scored >= 0 && !drum) vel = std::clamp(int(std::lround(float(vel) + S.play.lean(t, scored))), 1, 127);
        // a chord's fingers do not land as one (Touch.h). The lowest leads, and each note lasts as long as it was written to
        if (lay < 0 && !drum && !singing && ins.mode == MODE_POLY && !(x.flags & MNote::G) && !sp.drv.on && sp.player > 0) {
            const double fingers = double(std::min(1.5f, .02f * sp.player) * fingersOf(sp)) * bpmNear(at) / 15;
            bool over = false;
            if (fingers > 0) for (int q = 0; q < bar.n && !over; ++q) { const MNote& y = bar.e[q]; over = std::fabs(y.t - x.t) < 1e-4f && y.n < x.n && !(y.flags & (fill ? MNote::NOFILL : MNote::FILL)); }
            if (over) {
                const double where = sharedReedPatch(sp) ? scorePlace(start) : start + wentBack;
                const uint32_t seed = hash32(S.seed, uint32_t(playsOn[t]), 0, 0x70C4u);
                const double lag = std::min(lasts / 4, fingers * double(touch::lags(seed | 1u, where, x.n)));
                at += lag;
                end += lag;
            }
        }
        if (rt.looking && at < rt.lookFrom - 1e-9) { // (it had sounded before the jump, unless it is written at the very place)
            const bool here = !(x.flags & MNote::MORE) && std::fabs(rt.origin + double(ks) * D - rt.lookFrom) < 1e-6;
            if (!here) return;
        }
        // the syllable it sings: its own, or (a choir part singing another track's words) the one sounding there when it
        // starts (the same one again: the vowel carried on)
        // its place in its chord, from the top (a part singing another track's words takes the same place's)
        int rank = 0;
        for (int q = 0; q < bar.n; ++q) { const MNote& y = bar.e[q]; if (q != i && std::fabs(y.t - x.t) < 1e-4f && (y.n > x.n || (y.n == x.n && q < i))) ++rank; }
        int u = x.u, ut = t;
        if (from >= 0) {
            ut = from;
            u = -1;
            const TrackRt& src = trk[size_t(from)];
            const TrackRt::SungAt* best = nullptr; // the same place's syllable sounding as it starts, else the top line's
            for (int round = 0; round < 2 && best == nullptr; ++round)
                for (int q = 0; q < std::min(src.nSung, 64); ++q) {
                    const auto& h = src.sungAt[q];
                    if (h.rank != (round == 0 ? rank : 0) || !(h.pos <= at + 1e-6 && h.end > at + 1e-6)) continue;
                    if (best == nullptr || h.pos > best->pos) best = &h;
                }
            double& last = lastFollow[std::min(rank, 7)];
            if (best != nullptr && best->pos != last) { u = best->u; last = best->pos; }
        }
        // a singer starts a syllable's leading consonants early, so its vowel lands on the beat: by their length (at most
        // 150 ms, 200 on a stressed syllable), or by the note's own lead; at most a step (the step is scheduled a step ahead)
        double early = 0;
        if (singing) {
            const Track& wt = S.tracks[size_t(ut)];
            const Word* wd = u >= 0 && u < int(wt.words.size()) ? &wt.words[size_t(u)] : nullptr;
            if (wd != nullptr && wd->kind == 0) {
                const double ms = x.lead >= 0 ? double(x.lead) : std::min(wd->stress == 1 ? 200.0 : 150.0, double(wd->onsetMs) * 100 / std::max(25.f, speechRate));
                early = std::min(before16(at, ms / 1000), D * 0.95);
            }
            if (from < 0) { // kept for the parts that sing these words (a layer's singer's too)
                auto& h = rt.sungAt[rt.nSung++ & 63];
                h.pos = at; h.end = at + std::max(0.05, lasts); h.u = int16_t(u); h.rank = int8_t(std::min(rank, 127));
                if (rt.nSung > (1 << 20)) rt.nSung = 64 + (rt.nSung & 63);
            }
        }
        const bool hers = singing && lay < 0 && lineOf(playsOn[t]) != nullptr && singerOf(sp) != nullptr;
        if (singing && lay < 0 && rank == 0) { // (THE SINGER hears of it now: SingerTrack.cpp)
            const Words& words = S.tracks[size_t(ut)].words;
            int chord[8] = { x.n }, notes = 1;               // (a group shares the chord: its notes from the top)
            for (int q = 0; q < bar.n && notes < 8; ++q) if (const MNote& y = bar.e[q]; std::fabs(y.t - x.t) < 1e-4f && y.n < x.n && std::find(chord, chord + notes, y.n) == chord + notes) chord[notes++] = y.n;
            std::sort(chord, chord + notes, std::greater<int>());
            singerSong(playsOn[t], t, snd, at, step, std::max(0.05, lasts), D, chord, notes, vel, x.lead, u >= 0 && u < int(words.size()) ? &words[size_t(u)] : nullptr, (x.flags & MNote::G) != 0);
        }
        int fl = (x.flags & (MNote::G | MNote::A)) | (x.j << NOTE_JOIN);
        if (singing) { // (a note after a rest is a phrase's first: BREATH SYNC breathes in before it, the note started that much early)
            // (the style's own breath only where there is time for it: not before the transport's start)
            const double br = inhale > 0 ? before16(at - early, (180 + inhale * 2.2) / 1000) : 0;
            if (at - rt.sungEnd > D * 0.9 && (ownBreath || at - early - br >= pos16 - 1e-9)) { fl |= NOTE_PHRASE; early += br; } // (Choir::start's length)
            rt.sungEnd = std::max(rt.sungEnd, at + lasts);
        }
        // a driver's hard restart (section 24): its ticks before the note (never into a slide)
        // (a layer's note restarts the layer's own voices, not the track's: section 30)
        if (!drum && ins.patch.drv.on && ins.patch.drv.hr > 0 && !(x.flags & MNote::G)) {
            const int b0 = numPending;
            schedule(at - early - before16(at - early, ins.patch.drv.hr / ins.patch.drv.tickHz(bpmNear(at))), ev::HR, t, x.n, 0);
            if (numPending > b0) { pend[numPending - 1].layer = int8_t(lay); pend[numPending - 1].step = step; }
        }
        const uint32_t own = nextStroke(); // (its key down and its key up are one stroke's)
        const int before = numPending;
        schedule(at - early, ev::ON, t, x.n, vel, fl); // (a render shows the note on its step)
        if (numPending > before) { Pending& e = pend[numPending - 1]; e.from = start; e.place = scored; e.own = own; e.upVel = uint8_t(std::clamp(int(x.rv), 0, 127)); e.u = int16_t(u); e.ut = int8_t(ut); e.lead = x.lead; e.x = x.x; e.layer = int8_t(lay); e.step = step; e.hers = hers; e.len = float(lasts) * (singing ? 1.f : -1.f); }
        if (snd >= 0 && numPending > 0 && pend[numPending - 1].type == ev::ON) pend[numPending - 1].pat = int16_t(snd + 1);
        // (a pad has no key up of its own, but the gear it plays has)
        if (!drum || ins.midiPort > 0) { const int b2 = numPending; // (never before its key is down, however short: on a curve the block sees to that)
            schedule(warpOn ? end : std::max(end - 2 / s16(), at - early + 1.5 / s16()), ev::OFF, t, x.n, x.rv); if (numPending > b2) { pend[numPending - 1].layer = int8_t(lay); pend[numPending - 1].step = step; pend[numPending - 1].from = at - early; pend[numPending - 1].len = float(start + lasts - pend[numPending - 1].pos); pend[numPending - 1].own = own; pend[numPending - 1].pat = int16_t(snd + 1); } }
    }
}

// a step: the pattern's lanes take their values there (a lane's -1 holds its last); the rest go; a lane on DECAY
// puts its value into the envelopes (shifted by a perform move), and the song's own comes back when it goes
void Engine::applyLanes(int t, int pat, int local, int pass, double at, double len) {
    if (cur == nullptr || t < 0 || t >= numTracks) return;
    Track& tr = cur->song.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    ownPedals(t);
    // the shaped lanes (section "Lane shapes"): the levels about this step, before the step lands. A lane's -1 holds the
    // level it held (not where its shape had taken it)
    {
        TrackRt::Shaped was[32];
        const int nWas = rt.nShp;
        std::copy(rt.shp, rt.shp + nWas, was);
        rt.nShp = 0; rt.firstShp = -1;
        rt.stepAt = at; rt.stepLen = std::max(1e-6, len);
        if (pat >= 0 && pat < int(tr.patterns.size())) {
            const Pattern& P = tr.patterns[size_t(pat)];
            bool firstSeen = false;
            for (const LaneDef& l : P.lanes) {
                if (!l.on) continue;
                const bool perf = performanceLane(l.dst);
                const bool dest = l.dst == LD_DEST && l.dest > 0 && rt.hasDest(l.dest) && padMutePad(l.dest) < 0;
                const bool isFirst = perf && !firstSeen;
                if (perf) firstSeen = true;
                if (l.shape == LS_STEP || (!perf && !dest) || rt.nShp >= 32) continue;
                float old = perf ? rt.lane[l.dst] : rt.laneOf(l.dest);
                for (int q = 0; q < nWas; ++q) if (was[q].dst == l.dst && was[q].dest == (perf ? -1 : l.dest)) old = was[q].cur;
                const int v = laneValue(l, local, pass, P.len);
                const float c0 = v >= 0 ? float(v) : old;
                if (c0 < 0) continue; // (nothing yet to shape)
                int l1 = local + 1, p1 = pass;
                if (l1 >= P.len) { l1 = 0; ++p1; }
                int l2 = l1 + 1, p2 = p1;
                if (l2 >= P.len) { l2 = 0; ++p2; }
                const int v1 = laneValue(l, l1, p1, P.len), v2 = laneValue(l, l2, p2, P.len);
                TrackRt::Shaped& s = rt.shp[rt.nShp];
                s.dst = int8_t(l.dst); s.dest = perf ? -1 : l.dest; s.shape = uint8_t(l.shape); s.k = float(l.intensity);
                s.cur = c0; s.prev = old >= 0 ? old : c0; s.next = v1 >= 0 ? float(v1) : c0; s.next2 = v2 >= 0 ? float(v2) : s.next;
                if (isFirst) rt.firstShp = rt.nShp;
                ++rt.nShp;
            }
        }
    }
    float next[LD_COUNT];
    for (float& v : next) v = -1;
    int first = -1;
    if (tr.nGenV > 0 || tr.genT || tr.nCodeLane > 0) { // a lane on any other destination (Dests.h): its value, held at -1, gone when it is
        int keep[64];
        int nk = 0;
        if (pat >= 0 && pat < int(tr.patterns.size()))
            for (const LaneDef& l : tr.patterns[size_t(pat)].lanes) {
                if (!l.on || l.dst != LD_DEST || l.dest <= 0 || !rt.hasDest(l.dest)) continue;
                const int v = laneValue(l, local, pass, tr.patterns[size_t(pat)].len);
                if (v >= 0) rt.laneOf(l.dest) = float(v);
                if (nk < 64) keep[nk++] = l.dest;
            }
        const auto rest = [&](std::vector<float>& g, int first) { for (size_t d = 0; d < g.size(); ++d) if (g[d] >= 0 && std::find(keep, keep + nk, first + int(d)) == keep + nk) g[d] = -1; };
        rest(rt.glane, 0);
        if (rt.more) rest(rt.more->glane, int(rt.glane.size()));
    }
    if (pat >= 0 && pat < int(tr.patterns.size())) {
        const Pattern& P = tr.patterns[size_t(pat)];
        for (const LaneDef& l : P.lanes) {
            if (!l.on || !performanceLane(l.dst)) continue;
            const int v = laneValue(l, local, pass, P.len);
            next[l.dst] = v >= 0 ? float(v) : rt.lane[l.dst];
            if (first < 0) first = int(next[l.dst]);
        }
    }
    std::copy(next, next + LD_COUNT, rt.lane);
    rt.laneNow = first;
    if (rt.nShp > 0) shapeLanes(t, at); // (its value at the step's start: RISE's starts low)
    else { sharePedals(t); lanePedals(playsOn[t]); }
    applyLaneDecay(t);
}

// Capture voices, not key numbers. A restrike under sostenuto is a new string attack.
void Engine::lanePedals(int t) {
    TrackRt& rt = trk[size_t(t)];
    const bool down = rt.lane[LD_SUSTAIN] >= 64;
    const bool catchNow = rt.lane[LD_SOSTENUTO] >= (rt.laneSost ? 48 : 64);
    if (down == rt.laneSustain && catchNow == rt.laneSost) return;
    for (int i = 0; i < 2 * numVoices; ++i) {
        Voice& v = voiceAt(t, i);
        if (!v.on) continue;
        if (catchNow != rt.laneSost) v.laneCaught = catchNow && v.held && !v.pedalWaiting;
        if (v.pedalWaiting && !down && !v.laneCaught) release(v,false);
    }
    rt.laneSustain = down;
    rt.laneSost = catchNow;
}

void Engine::shapeLanes(int t, double at16) {
    TrackRt& rt = trk[size_t(t)];
    const float x = float(std::clamp((at16 - rt.stepAt) / rt.stepLen, 0.0, 1.0));
    bool decay = false;
    ownPedals(t);
    for (int i = 0; i < rt.nShp; ++i) {
        const TrackRt::Shaped& s = rt.shp[i];
        const float v = laneShaped(s.shape, s.k, s.prev, s.cur, s.next, s.next2, x);
        if (s.dest >= 0) { if (rt.hasDest(s.dest)) rt.laneOf(s.dest) = v; }
        else { rt.lane[s.dst] = v; decay = decay || s.dst == LD_DECAY; }
        if (i == rt.firstShp) rt.laneNow = int(v + 0.5f); // NOLINT(bugprone-incorrect-roundings): a lane's value, never negative
    }
    sharePedals(t);
    lanePedals(playsOn[t]);
    if (decay) applyLaneDecay(t);
}

// a lane on DECAY puts its value into the envelopes (shifted by a perform move); the song's own comes back when it goes
void Engine::applyLaneDecay(int t) {
    Track& tr = cur->song.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    const float dec = rt.lane[LD_DECAY] >= 0 ? clampf(rt.lane[LD_DECAY] / 127 * 100 + tr.decay - tr.baseDecay, 0, 100) : -1;
    if (dec != rt.decayApplied) {
        applyDecayValue(tr, dec >= 0 ? dec : tr.decay);
        if (tr.hasLayers()) refreshLayers(tr);
        rt.decayApplied = dec;
    }
}

void Engine::sequenceTo(double p1, double limit) {
    const Song& S = cur->song;
    const double loopLen = double(S.loop[1] - S.loop[0]) * 16;
    // the tracks that sing another's words after the rest, so the words they take by time are there (spec 21.x)
    if (playUntil > 0) limit = limit < 0 ? playUntil : std::min(limit, playUntil);
    for (int t0 = 0; t0 < 2 * S.nTracks; ++t0) {
        const int t = t0 % S.nTracks;
        if (S.tracks[size_t(t)].free || S.tracks[size_t(t)].seq.stopped) continue;
        if ((S.tracks[size_t(t)].wordsFrom >= 0) != (t0 >= S.nTracks)) continue;
        TrackRt& rt = trk[size_t(t)];
        const Track& tr = S.tracks[size_t(t)];
        const double D = tr.stepSize();
        double fast = bpm; // (the fastest it is about to be)
        if (warpOn) for (double q = 0; q <= 16; q += 2) fast = std::max(fast, bpmNear(p1 + q));
        if (tempoSteps) for (int q = 0; q <= 2; ++q) fast = std::max(fast, S.bpmAt(S.loop[0] + int(std::fmod(std::floor(p1 / 16) + q, loopLen / 16))));
        rt.ahead = 0; // a singer that breathes before its phrases is scheduled as far ahead as the breath
        if (tr.mode != MODE_DRUMS && !tr.words.empty())
            for (const auto& o : S.tracks[size_t(playsOn[t])].patch.ops) if (isSingingOp(o)) { const float inh = o.inhale > 0 ? o.inhale : styleInhale(o.vstyle, voiceOf(o).buzz || voiceOf(o).unvoiced ? -1 : o.voiceType); if (inh > 0) rt.ahead = (180 + inh * 2.2 + 160) / 1000 * fast / 15; break; }
        rt.ahead = std::max(rt.ahead, singerAhead(t, fast));
        for (int guard = 0; guard < 4096; ++guard) {
            const double nominal = rt.origin + double(rt.k) * D;
            if (limit >= 0 && nominal >= limit - 1e-9) break;
            if (rt.queued != -1 && nominal >= rt.queuedAt - 1e-9) { // a queued pattern (or a rest, -2) starts at its bar
                if (rt.ahead > 0 && nominal > rt.queuedAt + D * 0.5) unschedule(t, rt.queuedAt); // (a singer's track is scheduled further ahead)
                if (rt.queued >= 0) { rt.cur = rt.queued; rt.silent = false; }
                else rt.silent = true;
                rt.queued = -1;
                rt.origin = rt.queuedAt;
                rt.k = 0;
                rt.pass = 0;
                rt.barK0 = -1;
                continue;
            }
            if (mode == 1 && double(rt.k) * D >= loopLen - 1e-9) { rt.origin += loopLen; rt.k = 0; rt.barK0 = -1; continue; }
            if (stepPos(t, rt.k) >= p1 + D + rt.ahead) break;
            scheduleStep(t, rt.k);
            rt.k++;
        }
    }
}

void Engine::sequence(double p1) {
    if (songAt >= 0) { sequenceTo(p1, songAt); return; } // a locate waiting: up to the bar (the next block hands over)
    if (sceneModeAt >= 0) { // the arrangement hands over to PATTERN at the bar: up to it, then the switch
        sequenceTo(p1, sceneModeAt);
        if (sceneModeAt >= p1) return;
        mode = 0;
        sceneModeAt = -1;
    }
    sequenceTo(p1, -1);
}

} // namespace s88
