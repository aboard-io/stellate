// THE STATUS: how the engine stands, for the screen. One walk over all of it (tell), written as a text or as numbers (StatusOut.h).
#include "Studio.h"
#include "StatusOut.h"
#include "Words.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>

namespace s88 {

namespace {
const char* const TAPE_STATES[] = { "EMPTY", "ARMED", "REC", "PLAY" };
const char* const TRANSITION_STATES[] = { "IDLE", "ARMED", "RUNNING", "ENDING" };
const char* const PLAY_MODES[] = { "PATTERN", "SONG" };
const char* const READ_KINDS[] = { "TABLE", "SAMPLE" };
} // namespace

// What stands between two numbers is JSON as it is sent. A list whose length changes as it plays is `rows`, with the most it can have, and
// what comes and goes is `maybe` or `option`: they keep their places, so that the numbers behind them stay where they are. What comes and
// goes seldom (an effect that has much to say) is written or left out, and moves the rest.
template <class Out> void Studio::tell(Out& o) const {
    const auto& s = eng->status();
    const auto num = [&](double v) { o.num(v); };
    const auto yes = [&](bool v) { o.yes(v); };
    const auto field = [&](const char* k, double v) { o += k; o.num(v); };
    const auto truth = [&](const char* k, bool v) { o += k; o.yes(v); };
    const auto list = [&](const char* k, const auto* v, int n) { o += k; o.each(n, [&](int i) { o.num(double(v[i])); }); };
    const auto more = [&](double v) { o += ','; o.num(v); };
    const int nt = std::clamp(s.nTracks, 1, numTracks);
    o += "{\"tracks\":"; num(nt);
    o += ",\"meters\":"; o.each(nt + 1, [&](int i) { o.level(s.meters[i < nt ? i : numTracks]); });
    o += ",\"masterLR\":"; o.each(2, [&](int i) { o.level(s.masterLR[i]); });
    o.option(s.hostClock, "hostClock", [&] { num(1); }); // (section 60: an outside clock leads)
    o.option(s.hostTuned, "mts", [&] { // (MTS-ESP's scale, when the DAW's tuning plays)
        std::string w;
        for (const char* c = s.hostTuning; *c; ++c) if (*c != '"' && *c != '\\' && *c >= 32) w += *c;
        o.words(w);
    });
    o += ",\"activity\":"; o.each(nt, [&](int t) { o.each(numVoices, [&](int v) { o.level(s.activity[t][v]); }); });
    o += ",\"heldNotes\":"; o.each(nt, [&](int t) {
        std::array<uint8_t, size_t(2 * numVoices)> held {};
        int n = 0;
        for (auto k : s.heldNotes[t]) if (k) held[size_t(n++)] = uint8_t(k - 1);
        o.rows(n, 2 * numVoices, [&](int i) { num(held[size_t(i)]); });
    });
    field(",\"keyIn\":", eng->keySeen.load(std::memory_order_relaxed)); // (KEY ZONES' LEARN: the last key down, section 59)
    list(",\"pool\":", s.pool, nt);
    field(",\"slots\":", s.slots);
    field(",\"slotsMax\":", s.slotsMax);
    field(",\"voices\":", s.voices);
    list(",\"stolen\":", s.stolen, nt);
    list(",\"sound\":", s.snd, nt);
    { const size_t n = heap::grown(); o.option(n > 0, "grown", [&] { num(double(n / heap::MB)); }); } // (the song needed more memory than the engine begins with)
    { // (no memory for these: the song plays without them)
        const auto left = leftOut();
        o.option(!left.empty(), "left", [&] {
            Json all = Json::array();
            for (const LeftOut& l : left) { Json j = Json::object(); j.set("kind", l.kind); j.set("what", l.what); j.set("where", l.where); j.set("say", say(l)); all.push(std::move(j)); }
            o.json(all.dump());
        });
    }
    truth(",\"transport\":{\"playing\":", s.playing);
    o += ",\"posSteps\":"; o.whereabouts(s.posSteps);
    field(",\"bar\":", s.bar);
    o += ",\"autos\":"; o.each(s.autos, [&](int i) { o.maybe(s.autosOn >> i & 1, [&] { num(s.autosAt[i]); }); }); // (null: it moves nothing now)
    truth(",\"rec\":", s.rec);
    o += ",\"mode\":"; o.name(s.mode == 1 ? 1 : 0, PLAY_MODES, 2);
    truth(",\"metro\":", s.metro);
    field(",\"bpm\":", s.bpm);
    field("},\"audioRec\":{\"state\":", s.audioRec); // ---- the AUDIO track's recorder (section 44)
    field(",\"track\":", s.audioRecTrack);
    field(",\"in\":", s.audioRecIn);
    o += ",\"frames\":"; o.whereabouts(double(s.audioRecFrames));
    o += ",\"input\":"; o.level(s.inPeak);
    truth(",\"armed\":", arSink != nullptr);
    field(",\"media\":", mediaVer);
    o += '}';
    o.option(s.clockIn, "clockIn", [&] { truth("{\"lock\":", s.clockInLock); field(",\"bpm\":", s.clockInBpm); o += '}'; }); // (60.4: the native machine's MIDI clock in)
    { // ---- THE TAPE TABLE
        const TapeStatus& t = s.table;
        o += ",\"tapeTable\":{\"state\":"; o.name(std::clamp(t.state, 0, 3), TAPE_STATES, 4);
        truth(",\"dub\":", t.dub);
        const auto put = [&](const char* k, double v, int digits = 6) { o += k; o.figures(v, digits); };
        const auto row = [&](const char* k, const float* v, int n, int most) { o += k; o.rows(n, most, [&](int i) { o.figures(double(v[i]), 5); }); };
        const auto some = [&](const char* k, const float* v, int n, int most) { o.option(n > 0, k, [&] { row("", v, n, most); }); };
        o += ",\"frames\":"; o.whole(double(t.frames));
        put(",\"steps\":", t.steps); put(",\"laps\":", t.laps); put(",\"speed\":", t.speed); put(",\"pos\":", t.pos, 10); put(",\"later\":", t.later);
        o += ",\"whole\":"; o.whole(double(t.whole));
        put(",\"done\":", t.done); put(",\"input\":", t.input); put(",\"peak\":", t.peak); put(",\"left\":", t.left);
        truth(",\"dry\":", t.dry);
        row(",\"heads\":", t.heads, tapeHeads, tapeHeads);
        row(",\"works\":", &t.works[0][0], tapeHeads * 4, tapeHeads * 4);
        row(",\"speakers\":", t.speakers, airSpeakers, airSpeakers);
        row(",\"mics\":", t.mics, airMics, airMics);
        int m = tapeThings;
        while (m > 1 && t.turns[m - 1] == 0 && t.swings[m - 1] == 0 && t.taking[m - 1] == 0) --m;
        row(",\"turns\":", t.turns, m, tapeThings); row(",\"swings\":", t.swings, m, tapeThings); row(",\"taking\":", t.taking, m, tapeThings);
        for (m = tapeThings; m > 0 && t.moves[m - 1][0] == 0 && t.moves[m - 1][1] == 0 && t.moves[m - 1][2] == 0;) --m;
        row(",\"moves\":", &t.moves[0][0], m * 4, tapeThings * 4);
        for (m = tapeKnocks; m > 0 && t.knocks[m - 1][0] == 0;) --m;
        row(",\"knocks\":", &t.knocks[0][0], m * 3, tapeKnocks * 3);
        some("rubs", t.rubs, t.rubN, tapeRubs); some("rubbing", t.rubbing, t.rubN, tapeRubs);
        some("sways", t.sways, t.hungN, tapeHung);
        for (m = tapeThings; m > 0 && t.melt[m - 1] == 0;) --m;
        row(",\"melt\":", t.melt, m, tapeThings);
        put(",\"flicked\":", t.flicked); put(",\"rocked\":", t.floor); put(",\"leans\":", t.leans);
        o += ",\"tape\":";
        const Json tp = tableTape();
        o.maybe(tp.isObject(), [&] { o.json(tp.isObject() ? tp.dump() : std::string()); });
    }
    field("},\"looper\":{\"sel\":", s.loopSel); // ---- THE LOOPER (section 60)
    field(",\"cc\":", s.loopCc);
    truth(",\"learn\":", s.loopLearn);
    truth(",\"monitor\":", s.loopMonitor); // (61.5: MONITOR, the round trip and its trim)
    field(",\"io\":", eng->ioLatency.load());
    field(",\"trim\":", eng->loopTrimMs.load());
    field(",\"late\":", std::round(double(eng->loopLate()) * 1000 / std::max(1.0, eng->sampleRate())));
    o += ",\"loops\":"; o.each(numLoops, [&](int k) {
        const LoopStatus& l = s.loops[k];
        o += "{\"state\":"; o.name(std::clamp(l.state, 0, 5), LOOP_STATE_NAMES, 6);
        o += ",\"pend\":"; o.name(std::min(l.pend, 5), LOOP_STATE_NAMES, 6);
        o += ",\"frames\":"; o.whole(double(l.frames));
        field(",\"steps\":", l.steps);
        field(",\"pos\":", l.pos);
        field(",\"level\":", std::round(l.level * 100));
        field(",\"fade\":", std::round(l.fade * 100));
        o += ",\"generation\":"; o.whole(double(l.generation));
        field(",\"lfoPhase\":", l.lfoPhase);
        field(",\"lfoValue\":", l.lfoValue);
        o += ",\"copyPeak\":"; o.level(l.copyPeak);
        o.option(l.armBar, "armBar", [&] { yes(true); });
        o += ",\"inputPeak\":"; o.level(l.inputPeak);
        o += ",\"peak\":"; o.level(l.peak);
        field(",\"track\":", l.track);
        truth(",\"rev\":", l.rev);
        truth(",\"undo\":", l.canUndo);
        truth(",\"redo\":", l.canRedo);
        truth(",\"ready\":", l.ready);
        field(",\"layers\":", l.layers);
        field(",\"at\":", l.at);
        field(",\"media\":", loopMedia[k]);
        const auto& p = passes[k];
        o.option(p.count != 0, "firstMedia", [&] { num(p.first); });
        o.option(p.count != 0, "latestMedia", [&] { num(p.latest); });
        o.option(p.count != 0, "passCount", [&] { num(p.count); });
        o.option(p.count != 0, "passPhase", [&] { num(p.phase); });
        o.option(p.full, "passFull", [&] { yes(true); });
        o += '}';
    });
    field("},\"cube\":{\"state\":", cubing() < 0 ? 0 : 1); // ---- RESAMPLE TO CUBE (section 46)
    field(",\"done\":", std::max(0, cubing()));
    field(",\"id\":", cubeLast);
    truth("},\"fill\":", s.fill);
    list(",\"playStep\":", s.playStep, nt);
    list(",\"playPass\":", s.playPass, nt);
    list(",\"playBefore\":", s.playBefore, nt);
    list(",\"cur\":", s.cur, nt);
    list(",\"queued\":", s.queued, nt);
    o += ",\"tablePos\":"; o.each(nt, [&](int t) { o.maybe(s.tableOn[t], [&] { list("", s.tablePos[t], 3); }); });
    o += ",\"cubePos\":"; o.each(nt, [&](int t) { o.each(4, [&](int k) { o.maybe(s.cubeOn[t][k], [&] { list("", s.cubePos[t][k], 3); }); }); });
    o += ",\"performance\":"; o.each(nt, [&](int t) {
        const auto& p = s.performance[t];
        o.maybe(p.count > 0, [&] {
            field("{\"bow\":", p.bow); field(",\"air\":", p.air); field(",\"pressure\":", p.pressure); field(",\"phrase\":", p.phrase);
            o += ",\"contacts\":"; o.rows(p.count, numVoices, [&](int i) {
                const auto& c = p.contacts[i];
                field("[", c.key); more(c.hand); more(c.finger); more(c.course); more(c.fret); o += ']';
            });
            o += '}';
        });
    });
    // (docs/CUBE.md, the LFO cube) [t][k]: [x, y, z] where LFO k reads its set now, or null
    o += ",\"lfoPos\":"; o.each(nt, [&](int t) { o.each(4, [&](int k) { o.maybe(s.lfoOn[t][k], [&] { list("", s.lfoPos[t][k], 3); }); }); });
    // [t]: four of [where in its cycle, its value], or null with no voice playing
    o += ",\"lfoNow\":"; o.each(nt, [&](int t) { o.maybe(s.lfoRun[t], [&] { o.each(4, [&](int k) { list("", s.lfoNow[t][k], 2); }); }); });
    // ---- the effects and instruments that have much to say: null, or all of it (told only of a track that has one)
    const auto tracks = [&](const char* k, auto&& there, auto&& f) { o += k; o += '['; for (int t = 0; t < nt; ++t) { if (t) o += ','; if (there(t)) f(t); else o += "null"; } o += ']'; };
    tracks(",\"aquarium\":", [&](int t) { return s.aquarium[t].slot >= 0; }, [&](int t) {
        const auto& a = s.aquarium[t];
        field("{\"slot\":", a.slot); field(",\"taps\":", a.taps); field(",\"shut\":", a.shut); field(",\"meals\":", a.meals);
        o += ",\"fish\":"; o.rows(a.count, AquariumReport::limit, [&](int i) {
            const auto& f = a.fish[i];
            field("{\"x\":", f.x); field(",\"depth\":", f.depth); field(",\"side\":", f.side); field(",\"size\":", f.size); field(",\"belly\":", f.belly);
            field(",\"rise\":", f.rise); field(",\"airX\":", f.airX); field(",\"airY\":", f.airY); field(",\"pulse\":", f.pulse);
            o += '}';
        });
        o += '}';
    });
    tracks(",\"weather\":", [&](int t) { return s.weather[t].slot >= 0; }, [&](int t) {
        const auto& w = s.weather[t];
        field("{\"slot\":", w.slot); field(",\"issue\":", w.issue); field(",\"forecast\":", w.forecast); field(",\"target\":", w.target);
        field(",\"landed\":", w.landed); field(",\"impact\":", w.impact); field(",\"cloud\":", w.cloud); field(",\"wind\":", w.wind);
        field(",\"fog\":", w.fog); field(",\"drop\":", w.drop); field(",\"fall\":", w.fall); field(",\"splash\":", w.splash);
        field(",\"seconds\":", w.seconds); field(",\"storm\":", w.storm); field(",\"elapsed\":", w.elapsed); field(",\"hat\":", w.hat);
        o += '}';
    });
    tracks(",\"moth\":", [&](int t) { return s.moth[t].slot >= 0; }, [&](int t) {
        const auto& m = s.moth[t];
        field("{\"slot\":", m.slot); field(",\"light\":", m.light); field(",\"lamp\":", m.lamp); field(",\"flight\":", m.flight);
        field(",\"wing\":", m.wing); field(",\"awake\":", m.awake); field(",\"wild\":", m.wild); field(",\"chew\":", m.chew);
        field(",\"fray\":", m.fray); field(",\"bites\":", m.bites); field(",\"starts\":", m.starts);
        list(",\"wool\":", m.wool, MothReport::ribs);
        std::array<int, size_t(MothReport::places)> open {};
        int n = 0;
        for (int k = 0; k < MothReport::places; ++k) if (!(m.holes[k].depth < 0.001f)) open[size_t(n++)] = k;
        o += ",\"holes\":"; o.rows(n, MothReport::places, [&](int i) { const auto& h = m.holes[open[size_t(i)]]; field("[", h.hz); more(h.depth); o += ']'; });
        o += '}';
    });
    // the Drone Lab sounding there: lfo [place, its value for each voice], cube [x, y, z] 0..1, hz, node and insert levels
    tracks(",\"drone\":", [&](int t) { return s.drone[t].on; }, [&](int t) {
        const drone::Report& d = s.drone[t];
        o += "{\"lfo\":"; o.each(drone::LFOS, [&](int k) { list("", d.lfo[k], 1 + drone::VOICES); });
        o += ",\"cube\":"; o.each(drone::VOICES, [&](int k) { list("", d.cube[k], 3); });
        o += ",\"place\":"; o.each(drone::VOICES, [&](int k) { list("", d.place[k], 3); });
        list(",\"hz\":", d.hz, drone::VOICES); list(",\"node\":", d.node, drone::NODES); list(",\"insert\":", d.insert, drone::INSERTS);
        field(",\"out\":", d.out); field(",\"moved\":", d.moved); field(",\"blend\":", d.blend); field(",\"tick\":", d.tick);
        list(",\"open\":", d.open, drone::VOICES); list(",\"turns\":", d.turns, drone::VOICES);
        o += '}';
    });
    // the Fourth Hand there: { pos, on, from, owed, stalled, load [each arbor], frames [[each arbor's turn, 65536ths] ...],
    // parts [comb, shaft, slid, hammers ... a frame], events [at, meant, how, wheel, pin, lane, kind ...], ring [each comb], struck, out }
    tracks(",\"fourth\":", [&](int t) { return s.fourth[t].on; }, [&](int t) {
        const fourth::Report& d = s.fourth[t];
        constexpr int hammers = int(std::size(fourth::Frame {}.hammer)), wide = 3 + hammers, F = fourth::Report::FRAMES, E = fourth::Report::EVENTS;
        o += "{\"pos\":"; o.whereabouts(d.pos16); field(",\"on\":", d.turning); o += ",\"from\":"; o.whereabouts(d.from16);
        field(",\"owed\":", d.owed); field(",\"stalled\":", d.stalled); field(",\"out\":", d.out);
        list(",\"load\":", d.load, d.arbors);
        const int arbors = std::max(1, d.arbors);
        o += ",\"frames\":"; o.rows(d.frames * d.arbors, F * arbors, [&](int i) { num(d.frame[i / arbors].turn[i % arbors]); });
        o += ",\"parts\":"; o.rows(d.frames * wide, F * wide, [&](int i) {
            const fourth::Frame& f = d.frame[i / wide];
            const int k = i % wide;
            num(k == 0 ? double(f.comb) : k == 1 ? double(f.shaft) : k == 2 ? double(f.slid) : double(f.hammer[k - 3]));
        });
        o += ",\"events\":"; o.rows(d.events * 7, E * 7, [&](int i) {
            const fourth::Event& e = d.event[i / 7];
            const int k = i % 7;
            o.whereabouts(k == 0 ? double(e.at) : k == 1 ? double(e.meant) : k == 2 ? double(e.how) : k == 3 ? double(e.wheel) : k == 4 ? double(e.pin) : k == 5 ? double(e.lane) : double(e.kind));
        });
        list(",\"ring\":", &d.ring[0][0], int(sizeof d.ring));
        list(",\"struck\":", d.struck, int(std::size(d.struck)));
        o += '}';
    });
    o += ",\"tabletop\":"; // THE TABLE (docs/TABLE.md): { t, things: [slot -> [loud, windX, windY, what it tells...]], loose: [[from, x, y, z, r, rolled]], bodies: [[number, slot, form, x, y, z, qx, qy, qz, qw, vx, vy, vz, r, of a piece which parts of its form it has, or -1]], out, thump, pos }
    if (s.tabletopTrack < 0 || !s.tabletop.on) o += "null";
    else {
        const tabletop::Report& d = s.tabletop;
        field("{\"t\":", s.tabletopTrack);
        o += ",\"things\":"; o.each(d.things, [&](int i) {
            field("[", d.loud[i]); more(d.wind[i][0]); more(d.wind[i][1]);
            for (int k = 0; k < tabletop::MOST_TOLD; ++k) more(d.told[i][k]);
            o += ']';
        });
        constexpr int most = int(std::size(tabletop::Report {}.loose));
        std::array<int, size_t(most)> there {};
        int n = 0;
        for (int k = 0; k < most; ++k) if (d.loose[k][0] >= 0) there[size_t(n++)] = k;
        o += ",\"loose\":"; o.rows(n, most, [&](int i) { list("", d.loose[there[size_t(i)]], 6); });
        std::array<int, size_t(tabletop::MOST_BODIES)> bodies {};
        int m = 0;
        for (int k = 0; k < tabletop::MOST_BODIES; ++k) if (d.body[k][0] >= 0) bodies[size_t(m++)] = k;
        o += ",\"bodies\":"; o.rows(m, tabletop::MOST_BODIES, [&](int i) { list("", d.body[bodies[size_t(i)]], 15); });
        field(",\"out\":", d.out); field(",\"thump\":", d.thump); o += ",\"pos\":"; o.whereabouts(d.pos16);
        constexpr int told = int(std::size(tabletop::Report {}.more));
        o.option(d.whose >= 0, "more", [&] { o.rows(1 + d.many, 1 + told, [&](int i) { num(i == 0 ? double(d.whose) : double(d.more[i - 1])); }); });
        o.option(d.others > 0, "also", [&] { o.rows(d.others, tabletop::MOST_ALSO, [&](int i) { num(double(d.also[i])); }); });
        o += '}';
    }
    // a POST OFFICE there (docs/POST-OFFICE.md)
    tracks(",\"post\":", [&](int t) { return s.post[t].on; }, [&](int t) {
        const post::Report& d = s.post[t];
        const auto later = [&](double v) { o += ','; o.whereabouts(v); };
        const auto doing = [&](const char* who, const post::Report::Doing& a) { o += who; o.words(post::mistakeName(a.what)); later(a.since); more(a.length); o += ']'; };
        o += "{\"now\":"; o.whereabouts(d.now); field(",\"hole\":", d.hole);
        o += ",\"letters\":"; o.rows(d.n, post::LETTERS, [&](int k) {
            const auto& q = d.items[k];
            field("[", q.id); later(q.due); more(q.row); more(q.weight); more(q.times); more(q.eaten); more(q.flags); o += ']';
        });
        field(",\"snail\":[", d.snailRow); more(d.snailCol); more(d.snailSize); more(d.snailOut ? 1 : 0);
        field("],\"ate\":", d.ate);
        doing(",\"frith\":[", d.frith); doing(",\"len\":[", d.len);
        field(",\"shut\":", d.shut ? 1 : 0);
        field(",\"weighed\":[", d.weighed); later(d.weighedAt); more(d.weight);
        o += "],\"rung\":"; o.whereabouts(d.rungAt); field(",\"lost\":", d.lost ? 1 : 0); field(",\"bar\":", d.bar); field(",\"quiet\":", d.quiet);
        o += '}';
    });
    // (the filter cube) [t]: [cut, res, env] where the newest voice's filter is now, or null
    o += ",\"filtPos\":"; o.each(nt, [&](int t) { o.maybe(s.filtOn[t], [&] { list("", s.filtPos[t], 3); }); });
    // (docs/CUBE.md part two) [t][path]: [x, y, z, from, to, f] or null
    o += ",\"pathPos\":"; o.each(nt, [&](int t) { o.each(numPaths, [&](int q) { o.maybe(s.pathOn[t][q], [&] { list("", s.pathPos[t][q], 6); }); }); });
    // where the sounding voices read: [{op, kind, sample, pos, loop, rev, voice}] or null
    o += ",\"playPos\":"; o.each(nt, [&](int t) { o.maybe(s.nPlayPos[t] > 0, [&] { o.rows(s.nPlayPos[t], Status::maxPlayPos, [&](int m) {
        const Status::PlayPos& p = s.playPos[t][m];
        const bool sample = p.kind == 1;
        field("{\"op\":", p.op);
        field(",\"voice\":", p.voice);
        o += ",\"kind\":"; o.name(sample ? 1 : 0, READ_KINDS, 2);
        o.option(sample, "sample", [&] { o.words(sample && p.smp >= 0 && size_t(p.smp) < bnk.samples.size() ? bnk.samples[size_t(p.smp)].name : std::string()); });
        field(",\"pos\":", p.pos);
        o.option(sample, "loop", [&] { o.maybe(p.loopA >= 0, [&] { field("[", p.loopA); more(p.loopB); o += ']'; }); });
        o.option(sample, "rev", [&] { yes(p.rev); });
        o.option(!sample, "frame", [&] { num(p.frame); });
        o += '}';
    }); }); });
    // the music driver (sections 24, 38): [arp, wave, pulse, filter rows, pad, ticks, wave, width] of the newest driven voice, or null
    o += ",\"drvRow\":"; o.each(nt, [&](int t) { o.maybe(s.drvOn[t], [&] {
        o += '['; for (int k = 0; k < 4; ++k) { num(s.drvRow[t][k]); o += ','; }
        num(s.drvPad[t]); more(s.drvTick[t]); more(s.drvWave[t]); more(s.drvPw[t]); o += ']';
    }); });
    // CHIP (section 63): [ticks, pad] of the newest chip voice, or null
    o += ",\"chipTick\":"; o.each(nt, [&](int t) { o.maybe(s.chipTick[t] >= 0, [&] { field("[", s.chipTick[t]); more(s.chipPad[t]); o += ']'; }); });
    // the strip EQ as heard (lanes applied): [low, mid, midF, high] 0..127, null when flat
    o += ",\"eq\":"; o.each(nt, [&](int t) { o.maybe(s.eqOn[t], [&] { list("", s.eqNow[t], 4); }); });
    field(",\"scenePending\":", s.scenePending);
    field(",\"section\":", s.section);
    field(",\"scene\":", s.scene);
    field(",\"chordProg\":", s.playing ? s.chordProg : -1);
    field(",\"chordIndex\":", s.playing ? s.chordIndex : -1);
    truth(",\"loopScene\":", s.mode == 0);
    truth(",\"stutter\":", s.stutter);
    field(",\"reduction\":", s.reduction);
    field(",\"healed\":", float(s.healed));
    o.option(s.vidModOn, "vidMod", [&] { list("", s.vidMod, 32); });
    { // ---- MXA-88 hook: the MIX page's bands and master meters; the TRANSITION (`remix`)
        const MixStatus& m = s.mix;
        const auto nth = [&](const char* k, float v, int n) { o += k; o.nth(v, n); };
        const auto nths = [&](const char* k, const float* v, int count, int n) { o += k; o.each(count, [&](int i) { o.nth(v[i], n); }); };
        o += ",\"mix\":{\"bands\":"; o.each(nt, [&](int t) { nths("", m.bands[t], numBands, 10); });
        nths(",\"comp\":", m.comp, nt, 100);
        o += ",\"role\":"; o.each(nt, [&](int t) { o.name(std::clamp(m.role[t], 0, ROLE_COUNT - 1), ROLE_NAMES, ROLE_COUNT); });
        const auto db = [&](const char* k, float v) { o += k; o.db(v, 10); };
        db(",\"lufsM\":", m.lufsM); db(",\"lufsS\":", m.lufsS); db(",\"lufsI\":", m.lufsI); db(",\"truePeak\":", m.truePeak);
        nth(",\"limiter\":", m.limiterGr, 100); nths(",\"glue\":", m.glueGr, 3, 100); nth(",\"bus\":", m.busGr, 100); nth(",\"tape\":", m.tapeDb, 10);
        field(",\"latency\":", eng->latencySamples());
        // ---- PDC (section 69): on, the delay it adds now, each track's and GROUP's latency (samples), the rate
        truth(",\"pdc\":{\"on\":", s.pdcOn); field(",\"total\":", s.pdcTotal);
        list(",\"tracks\":", s.pdcTrack, nt); list(",\"buses\":", s.pdcBus, last != nullptr ? last->nBuses : 0);
        field(",\"rate\":", eng->sampleRate());
        // ---- the MXA-88 desk (section 35): the phase meter, each strip's dynamics, the groups', the pad strips' meters
        nth("},\"corr\":", m.corr, 100); db(",\"mid\":", m.midDb); db(",\"side\":", m.sideDb);
        truth(",\"masterEq\":", m.masterEq);
        nths(",\"dyn\":", m.dynGr, nt, 10);
        o += ",\"insertNow\":["; // (each as long as its effect has settings)
        for (int i = 0; i < s.insertNowCount; ++i) {
            const auto& now = s.insertNow[i];
            field(i ? ",[" : "[", now.track); more(now.slot); more(now.mix);
            for (int j = 0; j < now.count; ++j) nth(",", now.p[j], 10);
            o += ']';
        }
        o += "],\"userLevels\":[";
        const char* comma = "";
        for (int t = 0; t < nt; ++t) for (int k = 0; k < eng->insertCount(t); ++k) {
            const InsertPlace& level = *eng->insertPlace(t, k);
            const int prog = level.prog.load(std::memory_order_relaxed);
            if (prog < 0) continue;
            o += comma; comma = ",";
            field("[", t); more(k); more(prog); nth(",", level.input, 10000); nth(",", level.output, 10000); o += ']';
        }
        o += "],\"buses\":"; o.each(last != nullptr ? last->nBuses : 0, [&](int g) { nth("{\"peak\":", m.busPeak[g], 1000); nth(",\"dyn\":", m.busDyn[g], 10); o += '}'; });
        o += ",\"pads\":["; // (each as many as its kit has)
        for (int t = 0; t < nt; ++t) nths(t ? "," : "", m.padPeak[t], std::max(minPads, m.pads[t]), 1000);
        o += "]},\"remix\":{\"state\":"; o.name(std::clamp(s.remix.state, 0, 3), TRANSITION_STATES, 4);
        o += ",\"mode\":"; o.name(s.remix.mode < RM_COUNT ? s.remix.mode : -1, REMIX_MODES, RM_COUNT);
        field(",\"target\":", s.remix.target);
        nth(",\"progress\":", float(s.remix.progress), 1000);
        truth(",\"preview\":", s.remix.preview);
        truth(",\"transition\":", s.remix.transition);
        nth(",\"startIn\":", float(s.remix.startIn), 100); // (sixteenths: armed, until it starts)
        nth(",\"left\":", float(s.remix.left), 100);       // (running, until it ends)
        o += '}';
    }
    o += ",\"speechNow\":{\"k\":"; o.words(std::string(s.speechK, strnlen(s.speechK, sizeof s.speechK)));
    o += ",\"word\":"; o.words(std::string(s.speechWord, strnlen(s.speechWord, sizeof s.speechWord)));
    field(",\"f1\":", s.speechF1); field(",\"f2\":", s.speechF2); field(",\"t\":", s.speechT);
    o += ",\"area\":"; o.each(44, [&](int j) { o.nth(s.speechArea[j], 100); });
    o += ",\"velum\":"; o.nth(s.speechVelum, 100);
    o += ",\"voice\":"; o.nth(s.speechVoice, 100);
    field("},\"resample\":", s.resample);
    field(",\"samplesVersion\":", samplesVer);
    field(",\"songVersion\":", songVer);
    field(",\"restored\":", restoredVer);
    { // the host's parameters
        float now[numParams];
        paramsFromJson(doc, now);
        o += ",\"params\":"; o.each(numParams, [&](int i) { o.said(now[i]); });
    }
    o.sometimes(o.full, "tape", [&] {
        float env[256] = {};
        if (o.full) eng->tapeEnvelope(env, 256);
        o.each(256, [&](int i) { o.thousandths(double(env[i])); });
    });
    o.sometimes(o.full, "tapeSecs", [&] { num(double(eng->tapeLength()) / eng->sampleRate()); });
    o += '}';
}

void Studio::statusInto(std::string& o, bool withTape) const {
    o.clear();
    o.reserve(8192);
    status::StatusText out(o, withTape);
    tell(out);
}

bool Studio::resting() const {
    const auto& s = eng->status();
    if (s.playing || s.rec || s.voices > 0 || s.audioRec != 0 || s.resample != 0 || arSink || rsActive || s.scenePending >= 0 || s.stutter || s.remix.state != 0) return false;
    if (s.hostClock || s.clockIn || s.loopLearn || s.loopMonitor || s.inPeak > 0) return false;
    if (s.table.state != TS_EMPTY || (s.tabletopTrack >= 0 && s.tabletop.on)) return false;
    for (const LoopStatus& l : s.loops) if ((l.state != LP_EMPTY && l.state != LP_STOP) || l.pend >= 0) return false;
    for (int t = 0; t < numTracks; ++t) if (s.pool[t] > 0 || s.drone[t].on || s.fourth[t].turning || s.post[t].on || s.aquarium[t].slot >= 0 || s.weather[t].slot >= 0 || s.moth[t].slot >= 0) return false;
    if (cubeJob || tapeSave || !loopLoading.empty() || waiting() || lacked || (tries > 0 && leftAll() > 0)) return false;
    return !eng->moving() && eng->hushed();
}

// ---------------------------------------------------------------- as numbers
// Six words at the head (S88 'status' of the page, ui/status.js): how many words the whole is, the layout's number, how many places there
// are, how many blocks of sixteen come, the bytes of the text behind them, whether the layout is in it. Then each block that is not as it
// was, its number first. Then the text: the layout, '\x1d', and the words that are new.
struct Studio::Said {
    std::vector<uint32_t> now, last, out;
    status::StatusWords words;
    std::unordered_map<uint64_t, int> layouts;
    uint64_t shape = 0;
    int layout = 0;
};

const uint32_t* Studio::statusPacket(bool withTape) {
    constexpr size_t B = 16, HEAD = 6;
    if (!said) said = std::make_shared<Said>();
    Said& S = *said;
    size_t places = 0;
    const auto walk = [&](bool tape) { status::StatusNumbers n(S.now, S.words, tape); tell(n); places = n.at; return n.shape; };
    uint64_t shape = walk(withTape);
    std::string text;
    bool fresh = false;
    if (shape != S.shape) { // (everything stands somewhere else)
        std::fill(S.now.begin(), S.now.end(), 0u);
        S.shape = shape = walk(true);
        const auto known = S.layouts.find(shape);
        fresh = known == S.layouts.end();
        if (fresh) {
            status::StatusLayout l(text);
            tell(l);
            S.layout = int(S.layouts.size()) + 1;
            S.layouts.emplace(shape, S.layout);
        } else S.layout = known->second;
        S.last.clear();
    }
    const size_t blocks = (places + B - 1) / B;
    if (S.now.size() < blocks * B) S.now.resize(blocks * B, 0u);
    const bool all = S.last.size() != blocks * B;
    if (all) S.last.assign(blocks * B, 0u);
    S.out.resize(HEAD);
    uint32_t came = 0;
    for (size_t b = 0; b < blocks; ++b) {
        const uint32_t* a = S.now.data() + b * B;
        uint32_t* was = S.last.data() + b * B;
        if (!all && std::memcmp(a, was, B * 4) == 0) continue;
        std::memcpy(was, a, B * 4);
        S.out.push_back(uint32_t(b));
        S.out.insert(S.out.end(), a, a + B);
        ++came;
    }
    if (!came && S.words.fresh.empty()) return nullptr;
    if (fresh || !S.words.fresh.empty()) { text += '\x1d'; text += S.words.fresh; S.words.fresh.clear(); }
    const size_t at = S.out.size();
    S.out.resize(at + (text.size() + 3) / 4, 0u);
    if (!text.empty()) std::memcpy(S.out.data() + at, text.data(), text.size());
    S.out[0] = uint32_t(S.out.size()); S.out[1] = uint32_t(S.layout); S.out[2] = uint32_t(places);
    S.out[3] = came; S.out[4] = uint32_t(text.size()); S.out[5] = fresh ? 1u : 0u;
    return S.out.data();
}

} // namespace s88
