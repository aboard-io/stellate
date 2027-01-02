// THE STAGE (src/stellate88/Stage.h, docs/BANDSTAND.md): a place is heard. The block alone: a source at the left is louder
// and earlier at the left ear; a far one is softer, duller and wetter; both ears added to one lose under 3 dB; a place that
// jumps or swings makes no click; what it costs. Then in the engine: tracks, groups and a kit's drums stand there, routes,
// lanes and the faders move them, and a song that has no stage on plays as it did, bit for bit.
//   s88stage          every check
//   s88stage cost     the cost alone
#include "../src/stellate88/Stage.h"
#include "../src/stellate88/Studio.h"
#include "SpaceTest.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <functional>
#include <limits>
#include <random>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
constexpr double SR = 48000;
constexpr int B = 128;
double dB(double x) { return 20 * std::log10(std::max(1e-12, x)); }

struct Ears { std::vector<float> l, r, roomL, roomR; };
using At = std::function<float(double)>; // the seconds in: a value
At is(float v) { return [v](double) { return v; }; }
struct Set { float size = 40, walls = 40, ear = 30, mix = 100, level = 50; };

Ears stand(const std::vector<float>& in, Set q, At pan, At depth, int block = B) {
    StageSource src; src.prepare(SR);
    StageRoom room(SR, block);
    const float set[5] = { q.size, q.walls, q.ear, q.mix, q.level };
    Ears o;
    std::vector<float> L(static_cast<size_t>(block)), R(L), F(L), rl(L), rr(L);
    for (size_t i = 0; i + size_t(block) <= in.size(); i += size_t(block)) {
        const double t = double(i) / SR;
        std::copy_n(in.data() + i, block, L.data()); std::copy_n(in.data() + i, block, R.data());
        room.begin(set, block);
        src.process(room.space, pan(t), depth(t), true, L.data(), R.data(), F.data(), block);
        src.give(F.data(), 1, room.in.data(), room.in.data() + block, block);
        std::fill(rl.begin(), rl.end(), 0.f); std::fill(rr.begin(), rr.end(), 0.f);
        room.finish(rl.data(), rr.data(), block);
        o.l.insert(o.l.end(), L.begin(), L.end()); o.r.insert(o.r.end(), R.begin(), R.end());
        o.roomL.insert(o.roomL.end(), rl.begin(), rl.end()); o.roomR.insert(o.roomR.end(), rr.begin(), rr.end());
    }
    return o;
}
std::vector<float> tone(double hz, double secs = 0.6) {
    std::vector<float> v(size_t(secs * SR));
    for (size_t i = 0; i < v.size(); ++i) v[i] = float(0.5 * std::sin(2 * 3.14159265358979 * hz * double(i) / SR));
    return v;
}
std::vector<float> noise(double secs = 1.5) {
    std::mt19937 g(5); std::uniform_real_distribution<float> d(-0.3f, 0.3f);
    std::vector<float> v(size_t(secs * SR));
    for (float& x : v) x = d(g);
    return v;
}
double rms(const std::vector<float>& v, size_t from = 0) { double e = 0; for (size_t i = from; i < v.size(); ++i) e += double(v[i]) * double(v[i]); return std::sqrt(e / double(v.size() - from)); }
// the turn and the size of a tone, over its last quarter second
std::pair<double, double> turned(const std::vector<float>& v, double hz) {
    double a = 0, b = 0; const size_t n = size_t(0.25 * SR), from = v.size() - n;
    for (size_t i = from; i < v.size(); ++i) { const double w = 2 * 3.14159265358979 * hz * double(i) / SR; a += double(v[i]) * std::sin(w); b += double(v[i]) * std::cos(w); }
    return { std::atan2(b, a), 2 * std::hypot(a, b) / double(n) };
}
std::vector<float> above(std::vector<float> v, double hz) { const float k = float(1 - std::exp(-2 * 3.14159265358979 * hz / SR)); float z = 0; for (float& x : v) { z += (x - z) * k; x -= z; } return v; }
// the sharpest corner: a click's
double corner(const std::vector<float>& v, size_t from) { double m = 0; for (size_t i = from + 3; i < v.size(); ++i) m = std::max(m, std::fabs(double(v[i]) - 3 * double(v[i - 1]) + 3 * double(v[i - 2]) - double(v[i - 3]))); return m; }

// State that cannot be reached by a valid song or observed in a normal render.
void organRecovery() {
    Studio st;
    st.prepare(SR, B);
    st.setSong(std::string(R"({"v":5,"tracks":[{"patch":{"ops":[{"type":"PHYS","wave":34},{"type":"PHYS","wave":33}]}}]})"));
    auto& e = st.engine();
    float l[B], r[B];
    e.process(l, r, nullptr, B);
    auto& room = SpaceTest::organ(e);
    check(room.room != nullptr, "the pipe organ has its room");
    room.room->air[0] = room.wall[0] = std::numeric_limits<float>::quiet_NaN();
    room.echo = 100;
    SpaceTest::recover(e);
    check(!room.echo && !room.wall[0] && !room.room->air[0], "master recovery clears poisoned pipe reflections");
    room.echo = 0;
    room.load(6, 1);
    room.load(1, 4800);
    SpaceTest::relocate(e);
    check(room.pallets < 0 && !room.loss && !room.changed, "a silent locate refills the windchest");
    check(SpaceTest::emptyLoop(e), "an empty loop cannot divide the rotor pass by zero");
}

// Drive the same command and MIDI entry points as the page. Inspect between blocks.
struct ConsoleRig {
    Studio st;
    Engine& e = st.engine();
    ConsoleRig(const std::string& track, bool run = false) {
        st.prepare(SR, B);
        st.setTransport(1, 0, 0, 100);
        st.setSong(std::string(R"({"v":5,"name":"one","seed":7,"tracks":[)") + track + "]}", true);
        if (run) st.command({Command::Play});
        block();
    }
    void block(std::initializer_list<MidiEvent> events = {}) {
        float l[B], r[B];
        e.process(l, r, nullptr, B, events.begin(), int(events.size()));
        st.idle();
    }
    bool call(const char* cmd, Json args = Json::array()) {
        bool handled = false;
        auto answer = st.call(cmd, args, handled);
        block();
        return handled && answer.dump() == "true";
    }
    void hold() {
        block({{0,144,60,100},{1,176,64,127},{2,176,11,40},{3,176,1,95},{4,224,0,96}});
    }
    bool kept() {
        auto& rt = SpaceTest::track(e);
        return SpaceTest::held(e) == 1 && rt.sustain && rt.pedal == 1 &&
            rt.sampler.cc[11] == 41 && rt.modWheel > .7f && rt.bend == 1;
    }
};

void songChanges() {
    const std::string keys = R"({"midiCh":1,"patch":{"ops":[{"type":"PHYS","wave":33}]}})";
    for (bool run : {false,true}) {
        const std::string when = run ? " playing" : " stopped";
        for (const auto& field : {"name","seed","swing"}) {
            ConsoleRig r(keys,run);
            r.hold();
            Json edit = Json::parse(std::string("[[[\"") + field + "\"]," +
                (std::string(field) == "name" ? "\"two\"" : "55") + "]]");
            check(r.st.editSong(edit) && (r.block(), r.kept()), field + when);
        }
        ConsoleRig r(keys,run);
        r.hold();
        auto old = r.st.song();
        for (const auto cmd : {"setSong", "replaceSong"}) {
            auto invalid = old;
            invalid.set("tracks", Json::array());
            Json refused = Json::array();
            refused.push(invalid);
            refused.push(1);
            check(!r.call(cmd, refused) && r.st.song().dump() == old.dump() && r.kept(),
                  std::string(cmd) + " refusal preserves song, keys and controllers" + when);
        }
        auto mix = old;
        mix.set("seed", 12);
        r.st.ownSong(old);
        r.st.savedSong();
        check(r.st.replaceSong(mix,false), "queue mix");
        for (int i = 0; i < (run ? 780 : 1); ++i) r.block();
        check(r.kept(), "mix in" + when);
        r.st.replaceSong(old,false);
        for (int i = 0; i < (run ? 780 : 1); ++i) r.block();
        check(r.kept(), "undo" + when);
        check(r.call("backToOwn") && r.kept(), "back to own" + when);
        r.hold();
        auto& rt = SpaceTest::track(r.e);
        rt.manualFrame = 5000;
        Json args = Json::array(); args.push(old); args.push(1);
        check(r.call("setSong",args) && !SpaceTest::held(r.e) && !rt.sustain && !rt.modWheel &&
              !rt.bend && !rt.sampler.cc[11] && !rt.manualFrame, "same title and seed opened" + when);
    }
    ConsoleRig r(keys);
    r.call("stop");
    r.hold();
    Json args = Json::array(); args.push(r.st.song());
    check(r.call("setSong",args) && r.kept(), "bare set after Stop is an edit");
    r.hold();
    args.push(1);
    check(r.call("replaceSong",args) && !SpaceTest::held(r.e) && !SpaceTest::track(r.e).sustain,
          "explicit bar replacement opens even with identical data");
    check(SpaceTest::hostJump(r.e), "a host jump beyond elapsed frames cannot wrap the rotor clock");
    ConsoleRig next(keys,true);
    next.hold();
    const bool queued = next.st.replaceSong(next.st.song(),true) &&
        next.st.editSong(Json::parse(R"([[["swing"],55]])"));
    next.block();
    for (int i = 0; i < 746; ++i) next.block();
    const bool playingOld = next.kept(); // 749 blocks of 128 frames at 120 BPM
    for (int i = 0; i < 34; ++i) next.block();
    check(queued && playingOld && !SpaceTest::held(next.e) && !SpaceTest::track(next.e).sustain,
          "a coalesced edit keeps the pending open at the bar");
}

void controllers() {
    const std::string reed = R"("midiCh":1,"patch":{"ops":[{"type":"PHYS","wave":13}]})";
    const auto clip = [](const std::string& data) {
        return R"(,"free":1,"timeBase":"BEATS","freeClips":[{"dur":8,)" + data + "}]}";
    };
    const auto moves = clip(R"("cc":[{"cc":64,"val":127},{"cc":1,"val":120},{"cc":11,"val":3}],
        "notes":[{"pitch":72,"dur":4,"bend":4096}])");
    for (bool hand : {false,true}) {
        ConsoleRig r("{" + reed + moves);
        if (hand) r.hold();
        r.st.command({Command::Play});
        r.block(); r.block();
        auto& rt = SpaceTest::track(r.e);
        check(rt.sustain && rt.modWheel > .9 && rt.sampler.cc[11] == 4 && rt.bend == 1, "clip took control");
        if (!hand) r.block({{0,144,60,100},{8,128,60,64}});
        r.call("stop");
        check(hand ? r.kept() : (!rt.sustain && !rt.pedal && !rt.modWheel && !rt.bend &&
              !rt.sampler.cc[11] && !rt.sustained[60] && !SpaceTest::held(r.e)),
              hand ? "Stop restores the live key, wheel and pedals" : "Stop lifts only playback pedals and releases waiting keys");
    }
    ConsoleRig idle("{" + reed + "}");
    idle.hold(); idle.call("stop");
    check(idle.kept(), "idle Stop keeps bellows expression");
    {
        ConsoleRig host("{" + reed + moves);
        host.e.setExternalInstrumentSlot(0, std::make_shared<ExternalHostSlot>());
        host.block({{0,144,60,100},{1,176,1,95},{2,176,11,40},{3,224,0,80}});
        host.st.command({Command::Play});
        host.block(); host.block();
        check(SpaceTest::hostedStop(host.e), "hosted instrument receives only the score releases at Stop");
    }
    {
        ConsoleRig live("{" + reed + moves,true);
        live.hold();
        live.call("stop");
        check(live.kept(), "a live controller moved after the clip wins at Stop");
    }
    {
        ConsoleRig shared(std::string(R"({"midiCh":1,"playsInto":1)") +
            clip(R"("cc":[{"t":0.03,"cc":121,"val":0}])") +
            R"(,{"midiCh":2,"patch":{"ops":[{"type":"PHYS","wave":34}]}})", true);
        shared.hold();
        shared.block({{0,128,60,64}});
        auto& src = SpaceTest::track(shared.e);
        const bool waited = src.sustained[60] && SpaceTest::held(shared.e,1);
        for (int i = 0; i < 8; ++i) shared.block();
        check(waited && !src.sustained[60] && !SpaceTest::held(shared.e,1),
              "clip CC121 lifts a pedal on the shared instrument");
    }
    {
        ConsoleRig together(std::string(R"({"midiCh":1,"playsInto":1)") +
            clip(R"("notes":[{"pitch":60,"vel":110,"dur":4}])") +
            R"(,{"midiCh":2,"patch":{"ops":[{"type":"PHYS","wave":34}]}})", true);
        together.block({{0,145,60,40}});
        const bool one = SpaceTest::held(together.e,1) == 1;
        together.call("stop");
        const bool down = SpaceTest::held(together.e,1) == 1;
        together.block({{0,129,60,64}});
        check(one && down && !SpaceTest::held(together.e,1),
              "a shared key struck with a clip lasts until the hand lets go");
    }
    for (bool recorded : {false,true}) {
        const std::string bank = R"({"midiCh":1,"patch":{"sampler":{"regions":[{"sample":1}]}})";
        ConsoleRig r(bank + clip(R"("cc":[{"t":0.02,"cc":121,"val":0}])"),recorded);
        auto& rt = SpaceTest::track(r.e);
        r.block({{0,176,7,50},{1,176,10,20},{2,176,0,3},{3,176,20,77},{4,176,11,5},{5,176,64,127}});
        if (recorded) { for (int i = 0; i < 8; ++i) r.block(); }
        else r.block({{0,176,121,0}});
        const auto& cc = rt.sampler.cc;
        check(SpaceTest::sound(r.e).sampler && cc[7]==51 && cc[10]==21 && cc[0]==4 && cc[20]==78 &&
              !cc[11] && !cc[64], recorded ? "bank keeps mix on clip CC121" : "bank keeps mix on live CC121");
    }
    for (int cc : {64,121}) {
        ConsoleRig r("{" + reed + clip("\"cc\":[{\"t\":0.03,\"cc\":" + std::to_string(cc) + ",\"val\":0}]"),true);
        r.hold(); r.block({{0,128,60,64}});
        auto& rt = SpaceTest::track(r.e);
        const bool waited = rt.sustained[60] && SpaceTest::held(r.e);
        for (int i = 0; i < 8; ++i) r.block();
        check(waited && !rt.sustained[60] && !SpaceTest::held(r.e), "clip lifts waiting key on CC" + std::to_string(cc));
    }
    ConsoleRig r(R"({"midiCh":1,"patch":{"glide":20},"sounds":[{"patch":{"glide":123}}]})");
    SpaceTest::track(r.e).snd = 1;
    auto& sound = SpaceTest::sound(r.e);
    const float base = sound.glide;
    r.block({{0,176,5,127}});
    const bool moved = sound.glide == 1500;
    r.block({{0,176,121,0}});
    check(moved && base == 123 && sound.glide == base, "CC121 restores the active program's own glide");
    r.block({{0,176,101,0},{1,176,100,6},{2,176,6,5},{3,225,0,96},{4,209,100,0},{5,177,74,100}});
    const bool bent = !SpaceTest::memberReset(r.e);
    r.block({{0,177,121,0}});
    check(bent && SpaceTest::memberReset(r.e), "member CC121 clears bend, pressure and slide");
}

void lostPipes() {
    const std::string pipe = R"({"midiCh":1,"patch":{"algo":11,"ops":[{"type":"PHYS","wave":34)";
    const std::string layer = R"(,"mangles":[{"type":"ECHO","on":0}])";
    const std::string other = R"(},{"type":"OSC")" + layer;
    const std::string end = "}]}}";
    const std::string before[] = {pipe + layer + end, pipe + end, pipe + end,
                                  pipe + layer + other + end, pipe + other + end};
    const std::string after[] = {pipe + end, R"({"mode":4})", "{}", pipe + layer + end, pipe + end};
    const char* labels[] = {"lost layer", "audio track", "removed track", "surviving pipe layer", "direct pipes"};
    for (int k = 0; k < 5; ++k) {
        const int t = k == 2 ? 1 : 0;
        ConsoleRig r((t ? R"({"midiCh":2},)" : "") + before[k]);
        for (uint8_t n = 60; n < 66; ++n) r.block({{0,144,n,100}});
        auto& wind = SpaceTest::track(r.e,t).organ;
        const bool loaded = wind.pallets == 6 && wind.pressure(wind.changed + 48000) > 0;
        r.st.setSong(std::string(R"({"v":5,"name":"one","seed":7,"tracks":[)") +
                     after[k] + "]}", false);
        r.block();
        const bool survived = k < 3 || wind.pallets == 6;
        for (uint8_t n = 60; n < 66; ++n) r.block({{0,128,n,64}});
        check(loaded && survived && !SpaceTest::held(r.e,t) && wind.pallets <= 0 &&
              !wind.pressure(wind.changed + 48000), labels[k]);
    }
}

void places() {
    const Set dry { 40, 0, 30, 100 };
    // the left: earlier in the bass (by its phase), louder all the way up
    const Ears a = stand(tone(300), dry, is(-80), is(30)), b = stand(tone(5000), dry, is(-80), is(30)), c = stand(tone(300), dry, is(0), is(30));
    double lag = turned(a.l, 300).first - turned(a.r, 300).first;
    lag = std::remainder(lag, 2 * 3.14159265358979) / (2 * 3.14159265358979 * 300) * 1000;
    const double low = dB(turned(a.l, 300).second / turned(a.r, 300).second), high = dB(turned(b.l, 5000).second / turned(b.r, 5000).second);
    std::printf("     at PAN -80: %.2f ms earlier at the left (300 Hz); louder there by %.1f dB at 300 Hz, %.1f dB at 5 kHz\n", lag, low, high);
    check(lag > 0.1 && lag < 0.7 && low > 1 && high > low + 2, "a source at the left is earlier and louder at the left ear");
    check(std::fabs(dB(turned(c.l, 300).second / turned(c.r, 300).second)) < 0.01, "one in the middle is the same at both");
    // near and far
    const auto z = noise();
    const Ears near = stand(z, {}, is(0), is(0)), far = stand(z, {}, is(0), is(100));
    const size_t at = z.size() / 2;
    const double level = dB(rms(far.l, at) / rms(near.l, at));
    const double dull = dB(rms(above(far.l, 8000), at) / rms(far.l, at)) - dB(rms(above(near.l, 8000), at) / rms(near.l, at));
    const double wet = dB(rms(far.roomL, at) / rms(far.l, at)) - dB(rms(near.roomL, at) / rms(near.l, at));
    std::printf("     the back against the front: %.1f dB, over 8 kHz %.1f dB more; the room against it %.1f dB up (front %.1f dB, back %.1f dB)\n", level, dull, wet, dB(rms(near.roomL, at) / rms(near.l, at)), dB(rms(far.roomL, at) / rms(far.l, at)));
    check(level < -3 && dull < -1 && wet > 3, "a far one is softer, duller and wetter than a near one");
    const double par = dB(turned(stand(tone(700), dry, is(0), is(25)).l, 700).second / 0.5);
    check(std::fabs(par) < 1.5, "a quarter of the way in it is as loud as it was (" + std::to_string(par) + " dB)");
    // one speaker
    double worst = 0; std::string where;
    for (float pan : { -100.f, -60.f, -25.f, 0.f, 40.f, 80.f }) for (float depth : { 0.f, 100.f }) for (double hz : { 60., 120., 250., 400., 600., 900., 1300., 2000., 4000., 9000. }) {
        const Ears e = stand(tone(hz, 0.4), dry, is(pan), is(depth));
        std::vector<float> m(e.l.size());
        for (size_t i = 0; i < m.size(); ++i) m[i] = (e.l[i] + e.r[i]) * 0.70710678f;
        const double d = dB(turned(m, hz).second / std::hypot(turned(e.l, hz).second, turned(e.r, hz).second));
        if (std::fabs(d) > std::fabs(worst)) { worst = d; where = std::to_string(int(hz)) + " Hz at PAN " + std::to_string(int(pan)); }
    }
    std::printf("     one speaker: at most %.2f dB off (%s)\n", worst, where.c_str());
    check(std::fabs(worst) < 3, "both ears added to one stay within 3 dB, 60 Hz to 9 kHz, at every place");
    // with the walls, by its whole sound
    double wide = 0;
    for (float pan : { -100.f, -50.f, 0.f, 70.f }) for (float walls : { 40.f, 100.f }) {
        const Ears e = stand(z, { 40, walls, 30, 100 }, is(pan), is(50));
        std::vector<float> m(e.l.size());
        for (size_t i = 0; i < m.size(); ++i) m[i] = (e.l[i] + e.r[i]) * 0.70710678f;
        wide = std::max(wide, std::fabs(dB(rms(m, at) / std::hypot(rms(e.l, at), rms(e.r, at)))));
    }
    check(wide < 3, "and so with the walls' echoes (" + std::to_string(wide) + " dB)");
    // MIX at nothing is the strip as it was: a balance
    double off = 0;
    for (double hz : { 60., 700., 5000., 12000. }) {
        const Ears none = stand(tone(hz), { 40, 40, 30, 0 }, is(-50), is(80));
        off = std::max({ off, std::fabs(dB(turned(none.l, hz).second / 0.5)), std::fabs(dB(turned(none.r, hz).second / 0.25)), rms(none.roomL) * 1000 });
    }
    check(off < 0.05, "MIX at 0 is the strip's own pan and nothing else");
}

void smooth() {
    const auto s = tone(700, 1.5);
    const double still = corner(stand(s, {}, is(-90), is(0)).l, 24000);
    const auto jump = [](float a, float b) { return [a, b](double t) { return std::fmod(t, 0.2) < 0.1 ? a : b; }; };
    const auto swing = [](float mid, float by, double hz) { return [=](double t) { return mid + by * float(std::sin(2 * 3.14159265358979 * hz * t)); }; };
    const Ears j = stand(s, {}, jump(-90, 90), jump(0, 100)), w = stand(s, {}, swing(0, 100, 9), swing(50, 50, 7));
    const double jc = std::max(corner(j.l, 24000), corner(j.r, 24000)), wc = std::max(corner(w.l, 24000), corner(w.r, 24000));
    std::printf("     the sharpest corner of a 700 Hz tone: still %.5f, jumping corner to corner %.5f, swinging at 9 Hz %.5f; a cut in it would be %.2f\n", still, jc, wc, 0.5);
    check(jc < 0.02 && wc < 0.02, "a place that jumps from corner to corner, or swings fast, makes no click");
    const Ears a = stand(s, {}, jump(-90, 90), jump(0, 100), 128), b = stand(s, {}, jump(-90, 90), jump(0, 100), 64);
    (void)b;
    const Ears c = stand(s, {}, is(30), is(60), 128), d = stand(s, {}, is(30), is(60), 1024);
    double most = 0;
    for (size_t i = 0; i < std::min(c.l.size(), d.l.size()); ++i) most = std::max(most, double(std::fabs(c.l[i] - d.l[i])));
    check(most < 1e-5, "the same in blocks of 128 and of 1024 (" + std::to_string(most) + ")");
}

// what a second reader of the block found. In stereo, at any rate, at rest
struct Two { std::vector<float> l, r; };
Two rest(const std::vector<float>& l, const std::vector<float>& r, Set q, float pan, float depth, int block, double sr) {
    StageSource src; src.prepare(sr);
    StageSpace space; space.set(q.size, q.walls, q.ear, q.mix, q.level, sr);
    Two o { l, r }; std::vector<float> F(static_cast<size_t>(block));
    for (size_t i = 0; i + size_t(block) <= l.size(); i += size_t(block)) src.process(space, pan, depth, true, o.l.data() + i, o.r.data() + i, F.data(), block);
    return o;
}
void read() {
    // the farthest echo there is, at each rate: as late as its way is long, and the same however the time is cut
    for (double sr : { 44100., 48000., 96000. }) {
        const Set hall { 100, 100, 0, 100 };
        std::vector<float> click(static_cast<size_t>(sr), 0.f), hum(click.size());
        const size_t at = 128 * 64;
        click[0] = 1e-4f; click[at] = 1;
        for (size_t i = 0; i < hum.size(); ++i) hum[i] = float(0.5 * std::sin(2 * 3.14159265358979 * 440 * double(i) / sr));
        const Two e = rest(click, click, hall, 0, 0, 128, sr);
        size_t far = 0; float most = 0;
        for (size_t i = at + size_t(0.15 * sr); i < at + size_t(0.22 * sr); ++i) if (std::fabs(e.l[i]) > most) { most = std::fabs(e.l[i]); far = i - at; }
        const double want = 62. / 343 * sr;
        const Two a = rest(hum, hum, hall, 0, 0, 128, sr), b = rest(hum, hum, hall, 0, 0, 16, sr);
        double off = 0;
        for (size_t i = 0; i < a.l.size() - 256; ++i) off = std::max(off, double(std::fabs(a.l[i] - b.l[i])));
        check(std::fabs(double(far) - want) <= 2 && off < 1e-5, "the largest hall's back wall at " + std::to_string(int(sr)) + " Hz answers after its 62 m (" + std::to_string(far) + " samples, not " + std::to_string(int(want)) + "), and a block of 128 is as one of 16 (" + std::to_string(off) + ")");
    }
    // a wide sound: what it has on one side only, put hard to the other
    double worst = 1e9; std::string where;
    for (float size : { 0.f, 40.f, 100.f }) for (float ear : { 0.f, 30.f, 100.f }) for (float depth : { 0.f, 25.f, 100.f }) for (double hz : { 200., 700., 4000. }) {
        const auto t = tone(hz, 0.4); const std::vector<float> none(t.size(), 0.f);
        const Two e = rest(none, t, { size, 0, ear, 100 }, -100, depth, B, SR);
        const double d = dB(turned(e.l, hz).second / turned(e.r, hz).second);
        if (d < worst) { worst = d; where = std::to_string(int(hz)) + " Hz, size " + std::to_string(int(size)) + ", listener " + std::to_string(int(ear)) + ", depth " + std::to_string(int(depth)); }
    }
    check(worst > 0, "the right half of a wide sound, put hard left, is louder at the left (at the least " + std::to_string(worst) + " dB: " + where + ")");
    {
        const auto t = tone(700, 0.4); const std::vector<float> none(t.size(), 0.f);
        const Two e = rest(none, t, { 40, 0, 30, 100 }, 0, 25, B, SR);
        const double d = dB(turned(e.r, 700).second / turned(e.l, 700).second);
        check(d > 3, "and in the middle it still has its own two sides (" + std::to_string(d) + " dB)");
    }
    // the air: a listener who goes further off hears nobody brighter
    double up = -1e9; const auto hiss = noise(0.5); const size_t half = hiss.size() / 2;
    for (float size : { 0.f, 40.f, 100.f }) for (float depth : { 0.f, 50.f, 100.f }) for (float pan : { 0.f, -100.f }) {
        double was = 1e9;
        for (float ear : { 0.f, 30.f, 60.f, 100.f }) {
            const Two e = rest(hiss, hiss, { size, 0, ear, 100 }, pan, depth, B, SR); // (noise: a tone may fall in a hole that an echo makes)
            const double now = dB(std::hypot(rms(above(e.l, 8000), half), rms(above(e.r, 8000), half)) / std::hypot(rms(e.l, half), rms(e.r, half)));
            up = std::max(up, now - was); was = now;
        }
    }
    check(up < 0.1, "a listener further off hears nobody brighter (at most " + std::to_string(up) + " dB)");
    // a room that rests keeps nothing back for later
    {
        StageRoom room(SR, B); const float set[5] = { 0, 10, 0, 100, 50 }; std::vector<float> L(B), R(B);
        float held = 0;
        for (int b = 0; b < 3000; ++b) {
            room.begin(set, B);
            for (float& x : room.in) x += 1e-9f;
            room.finish(L.data(), R.data(), B);
            held = std::max(held, room.in[0]);
        }
        check(held <= 0, "a room that rests lets go of what comes in");
    }
}

void cost() {
    const auto z = noise(0.5);
    const auto time = [&](int sources, bool moving) {
        std::vector<StageSource> all(static_cast<size_t>(sources));
        for (auto& q : all) q.prepare(SR);
        StageRoom room(SR, B);
        const float set[5] = { 40, 40, 30, 100, 50 };
        std::vector<float> L(B), R(B), F(B), ml(B), mr(B);
        double best = 1e9;
        for (int go = 0; go < 5; ++go) {
            const auto t0 = std::chrono::steady_clock::now();
            int n = 0;
            for (size_t i = 0; i + B <= z.size(); i += B, n += B) {
                room.begin(set, B);
                for (int k = 0; k < sources; ++k) {
                    std::copy_n(z.data() + i, B, L.data()); std::copy_n(z.data() + i, B, R.data());
                    const float sway = moving ? 40 * float(std::sin(double(i) * 0.0003 + k)) : 0;
                    all[size_t(k)].process(room.space, float(k * 7 % 100 - 50) + sway, float(k * 13 % 60) + 0.5f * (sway + 40), true, L.data(), R.data(), F.data(), B);
                    all[size_t(k)].give(F.data(), 0.8f, room.in.data(), room.in.data() + B, B);
                }
                room.finish(ml.data(), mr.data(), B);
            }
            best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - t0).count() / n);
        }
        return best;
    };
    const double one = time(1, false), still = time(24, false), moving = time(24, true), source = (still - one) / 23, room = one - source;
    const double budget = 1e9 / SR; // ns a sample, of one core
    std::printf("     cost: a source %.1f ns a sample at rest, %.1f moving; the room %.1f\n", source, (moving - room) / 24, room);
    std::printf("     24 tracks and the room: %.2f%% of a core at rest, %.2f%% all moving\n", 100 * still / budget, 100 * moving / budget);
    check(moving < 0.1 * budget, "24 moving tracks and the room take under a tenth of a core");
}

// ---- in the engine
std::string track(const std::string& more, const std::string& mods = "", const std::string& lanes = "") {
    return "{\"name\":\"A\",\"mode\":0,\"level\":80,\"sends\":[0,0,0],\"follow\":\"OFF\"," + more + "\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"width\":0,"
           "\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":70,\"env\":{\"a\":5,\"d\":300,\"s\":80,\"r\":120}}],\"lfo\":[{\"shape\":0,\"rate\":60}],\"mod\":[" + mods + "]},"
           "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60,\"l\":15,\"v\":100}],\"lanes\":[" + lanes + "]}]}";
}
std::string song(const std::string& tracks, const std::string& stage, const std::string& buses = "") {
    return "{\"v\":5,\"name\":\"S\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":80," + stage + buses + "\"tracks\":[" + tracks + "],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],"
           "\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"mix\":{\"comp\":0,\"glue\":0,\"tape\":0,\"limiter\":0,\"bits\":24,\"dither\":0,\"monoBass\":0}}";
}
struct Heard { std::vector<float> l, r; };
Heard play(const std::string& s, double secs = 1.5, const std::string& then = "", double at = 0) {
    Studio st;
    st.prepare(SR, B);
    st.setSong(s);
    st.command({ Command::Play });
    Heard o; std::vector<float> L(B), R(B);
    bool turned = then.empty();
    for (int b = 0; b < int(secs * SR / B); ++b) {
        if (!turned && b * B >= at * SR) { st.setSong(then, false); turned = true; }
        st.engine().process(L.data(), R.data(), nullptr, B); st.idle();
        o.l.insert(o.l.end(), L.begin(), L.end()); o.r.insert(o.r.end(), R.begin(), R.end());
    }
    return o;
}
double apart(const Heard& a, const Heard& b) { double m = 0; for (size_t i = 0; i < std::min(a.l.size(), b.l.size()); ++i) m = std::max(m, double(std::max(std::fabs(a.l[i] - b.l[i]), std::fabs(a.r[i] - b.r[i])))); return m; }

std::string split(int count, int keys, const std::string& stage, const std::string& lane = "") {
    std::string places, notes;
    for (int i = 0; i < count; ++i) places += std::string(i ? "," : "") + R"({"x":-45,"depth":77,"height":50})";
    for (int i = 0; i < keys; ++i)
        notes += std::string(i ? "," : "") + R"({"s":0,"n":)" + std::to_string(48 + i) + R"(,"l":12,"v":84})";
    auto tr = track(R"("depth":77,"voicePlaces":[)" + places + "],", "", lane);
    const auto pos = tr.find("\"notes\":[") + 9;
    tr.replace(pos, tr.find(']', pos) - pos, notes);
    tr.replace(tr.find("\"wave\":2"), 8, "\"wave\":0");
    return song(tr, stage);
}
const std::string cube = R"("stage":{"on":1,"walls":75,"size":55},)";
void eight() {
    for (int keys : {8, 16}) {
        Studio studio;
        studio.prepare(SR, B);
        studio.setSong(split(8, keys, cube));
        studio.command({Command::Play});
        float l[B], r[B];
        auto& e = studio.engine();
        for (int i = 0; i < 80; ++i) e.process(l, r, nullptr, B);
        double best = 1e9;
        for (int run = 0; run < 5; ++run) {
            const auto start = std::chrono::steady_clock::now();
            for (int i = 0; i < 80; ++i) e.process(l, r, nullptr, B);
            best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - start).count() / (80 * B));
        }
        std::printf("eight places, %d held keys: %.1f ns/frame\n", keys, best);
    }
}

void voicePlaces() {
    bool fits = true;
    for (int rate : {8000, 11025, 16000, 22050, 32000, 44100, 48000, 64000, 88200, 96000, 176400, 192000}) {
        StageSource src;
        src.prepare(rate);
        StageSpace room;
        room.set(100, 100, 0, 100, 50, rate, 100);
        const double d = std::sqrt(42*42 + 34*34 + 13.5*13.5);
        const int direct = int(std::round(0.35 * (d-4) * rate / 343));
        const int wall = direct + int(std::round((std::sqrt(126*126 + 34*34 + 13.5*13.5) - d) * rate / 343));
        float l[B] = {1}, r[B] = {-1}, f[B];
        int first = -1;
        for (int i = 0; i <= direct + B; i += B) {
            src.process(room, 100, 100, true, l, r, f, B, 0, -100);
            for (int j = 0; j < B; ++j) if (first < 0 && (l[j] || r[j])) first = i+j;
            std::fill_n(l, B, 0.f); std::fill_n(r, B, 0.f);
        }
        fits &= first == direct && SpaceTest::fits(src, direct, wall);
    }
    check(fits, "the side impulse and far wall have their full travel at the widest, highest corner from 8 to 192 kHz");

    const auto two = split(2, 6, cube);
    check(apart(play(two), play(split(8, 6, cube))) < 2e-5, "six notes sharing two places match six identical independent places");
    Studio st;
    st.prepare(SR, B);
    auto& e = st.engine();
    float l[B], r[B];
    const auto run = [&](int blocks) { while (blocks-- > 0) { e.process(l, r, nullptr, B); st.idle(); } };
    st.setSong(two);
    st.command({Command::Play});
    run(20);
    auto& a = SpaceTest::places(e).at[0];
    const int w = SpaceTest::cursor(a);
    run(1);
    check(SpaceTest::advanced(a, w, B), "three notes at one place advance its ring by one block");
    st.command({Command::Stop});
    run(400);
    check(SpaceTest::asleep(a), "an abandoned place drains on silence and sleeps");
    st.command({Command::Play});
    run(100);
    st.setSong(split(2, 6, R"("stage":{"on":0},)"), false);
    run(40);
    check(SpaceTest::reset(a), "switching off clears the delay, filters and blend");

    const auto only = split(2, 1, cube), together = split(0, 1, cube);
    const auto out = play(only, 1.2, together, .8), in = play(together, 1.2, only, .8);
    check(corner(out.l, 24000) < .01 && corner(in.l, 24000) < .01, "live split and rejoin have no click");
    st.setSong(together, false);
    run(80);
    st.setSong(only, false);
    bool once = true, sent = false;
    for (int j = 0; j < 80; ++j) {
        run(1);
        const auto& feed = SpaceTest::places(e).feed;
        const bool wet = std::any_of(feed.begin(), feed.end(), [](float x) { return x != 0; });
        once &= !wet || !SpaceTest::together(e);
        sent |= wet;
    }
    check(once && sent, "the whole track and split sources never both send in a handover");

    const auto send = [&](int latency) {
        Studio s;
        s.prepare(SR, B);
        s.setSong(only);
        auto& engine = s.engine();
        engine.process(l, r, nullptr, B);
        if (latency) engine.testLatency(0, 0, latency);
        for (int i = 0; i < 4; ++i) engine.process(l, r, nullptr, B);
        s.command({Command::Play});
        std::vector<float> samples;
        for (int i = 0; i < 60; ++i) {
            engine.process(l, r, nullptr, B);
            const auto& f = SpaceTest::places(engine).feed;
            samples.insert(samples.end(), f.begin(), f.begin() + B);
        }
        return samples;
    };
    const auto ref = send(0), late = send(1001);
    check(rms(ref) > 0 && std::equal(ref.begin(), ref.end()-1001, late.begin()+1001), "the room waits for all 1001 samples of track latency");

    const auto moved = split(2, 1, cube, R"({"dst":"STAGE LEVEL","vals":[10,120,10,120],"play":"LOOP","on":1})");
    st.command({Command::Stop});
    run(1);
    st.setSong(moved);
    st.command({Command::Play});
    run(40);
    st.setValues(Json::parse(R"([[["stage","size"],95]])"));
    run(1);
    check(SpaceTest::sameRoom(e), "split sources hear the same smoothed room as the mixer");
    check(apart(play(only), play(moved)) > 1e-3, "a stage level lane moves the split voices");
}

void engine() {
    const std::string on = "\"stage\":{\"on\":1,\"bus\":0,\"size\":40,\"walls\":40,\"ear\":30,\"mix\":100},", off = "\"stage\":{\"on\":0,\"bus\":0},";
    const Heard plain = play(song(track("\"pan\":-60,"), ""));
    check(apart(plain, play(song(track("\"pan\":-60,\"depth\":50,"), off))) <= 0 && apart(plain, play(song(track("\"pan\":-60,"), on))) <= 0, "a stage that is off, or that a track is not on, leaves the sound as it was, bit for bit");
    const Heard left = play(song(track("\"pan\":-60,\"depth\":20,"), on)), back = play(song(track("\"pan\":-60,\"depth\":95,"), on));
    std::printf("     a track at PAN -60: left %.1f dB over right in front, %.1f dB at the back; the back %.1f dB down\n", dB(rms(left.l) / rms(left.r)), dB(rms(back.l) / rms(back.r)), dB(rms(back.l) / rms(left.l)));
    check(rms(left.l) > 1.1 * rms(left.r) && rms(back.l) < 0.8 * rms(left.l), "a track on it is heard at its PAN and its DEPTH");
    const auto route = [](const char* d) { return std::string("{\"src\":2,\"dst\":\"") + d + "\",\"amt\":60}"; };
    const auto lane = [](const char* d) { return std::string("{\"dst\":\"") + d + "\",\"vals\":[10,10,120,120,10,10,120,120,10,10,120,120,10,10,120,120],\"play\":\"LOOP\",\"on\":1}"; };
    std::string deaf;
    for (const char* d : { "PAN", "DEPTH", "STAGE SIZE", "STAGE WALLS", "STAGE LISTENER", "STAGE MIX", "STAGE LEVEL" }) {
        if (apart(left, play(song(track("\"pan\":-60,\"depth\":20,", route(d)), on))) < 1e-3) deaf += std::string(" LFO>") + d;
        if (apart(left, play(song(track("\"pan\":-60,\"depth\":20,", "", lane(d)), on))) < 1e-3) deaf += std::string(" lane>") + d;
    }
    check(deaf.empty(), "an LFO and a lane on PAN, DEPTH and the stage's five are heard" + deaf);
    // no click as it is switched off, and on, as it plays: against the note's own corners
    const std::string sine = [&] { std::string s = track("\"pan\":-60,\"depth\":80,"); const size_t i = s.find("\"wave\":2"); return s.replace(i, 8, "\"wave\":0"); }();
    const Heard go = play(song(sine, on), 1.2, song(sine, off), 0.8), come = play(song(sine, off), 1.2, song(sine, on), 0.8), rest = play(song(sine, on), 1.2);
    std::printf("     switched as it plays: the sharpest corner %.5f off, %.5f on (untouched %.5f)\n", corner(go.l, 24000), corner(come.l, 24000), corner(rest.l, 24000));
    check(corner(go.l, 24000) < 0.01 && corner(come.l, 24000) < 0.01, "switched off and on as it plays: no click");
    // a group, and what plays into a bus
    const std::string buses = "\"buses\":[{\"level\":80,\"depth\":80,\"pan\":70}],", flat = "\"buses\":[{\"level\":80,\"pan\":70}],";
    const Heard g = play(song(track("\"out\":1,"), on, buses)), h = play(song(track("\"out\":1,"), on, flat));
    check(apart(g, h) > 1e-2 && rms(g.r) > rms(g.l), "a group stands on it as one");
    check(apart(g, play(song(track("\"out\":1,", route("BUS A DEPTH")), on, buses))) > 1e-3 && apart(g, play(song(track("\"out\":1,", route("BUS A PAN")), on, buses))) > 1e-3, "and its place takes an LFO");
    const std::string inBus = "\"stage\":{\"on\":1,\"bus\":1},";
    check(apart(play(song(track("\"out\":1,\"pan\":-60,\"depth\":80,"), inBus, "\"buses\":[{\"level\":80}],")), play(song(track("\"out\":1,\"pan\":-60,"), inBus, "\"buses\":[{\"level\":80}],"))) > 1e-2, "a stage on a bus places what plays into that bus");
    // a kit's drums
    const auto kit = [](const std::string& strip, const std::string& more, const std::string& lanes) {
        std::string s = "{\"name\":\"K\",\"mode\":3,\"level\":80,\"follow\":\"OFF\"," + more + "\"patch\":{\"name\":\"P\"},\"kit\":[";
        for (int k = 0; k < 8; ++k) s += std::string(k ? "," : "") + "{\"name\":\"D\",\"algo\":11,\"ops\":[{\"type\":\"DRUM\",\"level\":90}]" + (k == 0 ? strip : "") + "}";
        return s + "],\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":0,\"l\":1,\"v\":110},{\"s\":4,\"n\":0,\"l\":1,\"v\":110},{\"s\":8,\"n\":0,\"l\":1,\"v\":110}],\"lanes\":[" + lanes + "]}]}";
    };
    const Heard dl = play(song(kit(",\"strip\":{\"pan\":-80,\"depth\":10}", "\"depth\":30,", ""), on)), dr = play(song(kit(",\"strip\":{\"pan\":80,\"depth\":90}", "\"depth\":30,", ""), on));
    std::printf("     a drum at PAN -80 in front: left %.1f dB over right; at PAN 80 at the back: %.1f dB, and %.1f dB down\n", dB(rms(dl.l) / rms(dl.r)), dB(rms(dr.l) / rms(dr.r)), dB(std::hypot(rms(dr.l), rms(dr.r)) / std::hypot(rms(dl.l), rms(dl.r))));
    check(rms(dl.l) > rms(dl.r) && rms(dr.r) > rms(dr.l) && rms(dr.r) < rms(dl.l), "a drum of a kit stands at its own place");
    check(apart(dl, play(song(kit(",\"strip\":{\"pan\":-80,\"depth\":10}", "\"depth\":30,", lane("PAD 1 DEPTH")), on))) > 1e-3, "and a lane moves it");
    // the first to be placed, as it plays: there was no stage, or no drum with a place, a moment ago
    {
        const std::string bare = [&] { std::string q = track("\"pan\":-60,"); return q.replace(q.find("\"wave\":2"), 8, "\"wave\":0"); }();
        const auto least = [](const Heard& h, double from, double to) { // the softest 5 ms
            double m = 1e9; const size_t n = size_t(0.005 * SR);
            for (size_t i = size_t(from * SR); i + n < size_t(to * SR); i += n / 2) { double e = 0; for (size_t k = 0; k < n; ++k) e += double(h.l[i + k]) * double(h.l[i + k]); m = std::min(m, std::sqrt(e / double(n))); }
            return m;
        };
        const Heard first = play(song(bare, ""), 1.2, song(sine, on), 0.8);
        const double low = dB(least(first, 0.78, 0.95) / std::min(least(first, 0.6, 0.75), least(first, 1, 1.15)));
        std::printf("     first placed as it plays: the sharpest corner %.5f, and %.1f dB at the least\n", corner(first.l, 24000), low);
        check(corner(first.l, 24000) < 0.01 && low > -6, "a stage that is made as it plays: no click and no hole");
        const auto ring = [&](const std::string& strip) {
            std::string q = kit(strip, "\"depth\":30,", ""); const std::string was = "{\"type\":\"DRUM\",\"level\":90}", to = "{\"type\":\"OSC\",\"wave\":0,\"level\":70,\"env\":{\"a\":20,\"d\":3000,\"s\":90,\"r\":3000}}";
            for (size_t i = q.find(was); i != std::string::npos; i = q.find(was)) q.replace(i, was.size(), to);
            const size_t i = q.find("\"notes\":["), e = q.find("],\"lanes\"", i);
            return q.replace(i, e - i, "\"notes\":[{\"s\":0,\"n\":0,\"l\":15,\"v\":100}");
        };
        const std::string there = ",\"strip\":{\"pan\":-40,\"depth\":80}";
        const Heard drum = play(song(ring(""), on), 1.2, song(ring(there), on), 0.8), hush = play(song(ring(""), on), 1.2);
        std::printf("     and a kit's first drum: %.5f (untouched %.5f), rms %.3f\n", corner(drum.l, 24000), corner(hush.l, 24000), rms(hush.l));
        check(rms(hush.l) > 0.01 && corner(drum.l, 24000) < 0.01 && least(drum, 0.78, 0.95) > 0.4 * std::min(least(drum, 0.6, 0.75), least(drum, 1, 1.15)), "nor as a kit's first drum gets a place");
    }
    // PLACE is not heard round a kit whose drums stand on it
    const std::string round = "\"depth\":30,\"place\":{\"render\":\"PHONES\",\"az\":120,\"dist\":6},", own = ",\"strip\":{\"pan\":-80,\"depth\":10}";
    check(apart(play(song(kit("", round, ""), off)), play(song(kit("", "\"depth\":30,", ""), off))) > 1e-3 && apart(play(song(kit(own, round, ""), on)), dl) <= 0, "a kit whose drums stand on the stage is not put round the listener as well");
    // the room's drift starts anew at PLAY: a song sounds the same however long the engine idled first (an amp's idle hiss keeps the room awake)
    {
        const auto differs = [&](int walls) {
            const auto played = [&](int idle) {
                Studio st; st.prepare(SR, B);
                st.setSong(song(track("\"pan\":-28,\"depth\":85,\"inserts\":[{\"type\":\"DRIVE\",\"mix\":80,\"p\":[48,64,55,64]}],"), "\"stage\":{\"on\":1,\"bus\":0,\"size\":70,\"walls\":" + std::to_string(walls) + ",\"ear\":30,\"mix\":100},"));
                std::vector<float> L(B), R(B), o;
                for (int k = 0; k < idle; ++k) st.engine().process(L.data(), R.data(), nullptr, B);
                st.command({ Command::Play });
                for (int b = 0; b < int(2 * SR / B); ++b) { st.engine().process(L.data(), R.data(), nullptr, B); o.insert(o.end(), L.begin(), L.end()); }
                return o;
            };
            const std::vector<float> x = played(500), y = played(1500);
            double e = 0, p = 0;
            for (size_t i = 0; i < x.size(); ++i) { e += double(x[i] - y[i]) * (x[i] - y[i]); p += double(x[i]) * x[i]; }
            return 10 * std::log10(e / p + 1e-20);
        };
        const double dry = differs(0), wet = differs(70);
        check(dry < -60 && wet < -60, "a song on the stage sounds the same each time it is played (" + std::to_string(wet) + " dB apart; with no walls " + std::to_string(dry) + ")");
    }

    // the faders, as they are dragged
    {
        Studio st; st.prepare(SR, B); st.setSong(song(track("\"pan\":-60,\"depth\":20,"), on)); st.command({ Command::Play });
        std::vector<float> L(B), R(B); bool took = true; Heard o;
        for (int b = 0; b < int(1.5 * SR / B); ++b) {
            if (b == 200) { took = st.setValues(Json::parse("[[[\"tracks\",0,\"depth\"],95],[[\"stage\",\"walls\"],90]]")); }
            st.engine().process(L.data(), R.data(), nullptr, B); st.idle();
            o.l.insert(o.l.end(), L.begin(), L.end()); o.r.insert(o.r.end(), R.begin(), R.end());
        }
        check(took && apart(left, o) > 1e-2, "a drag's own edits reach it without the song being read again");
    }
}
} // namespace

// from a click at a place: what comes in its first `ms` against what comes after, in dB
double clarity(Set q, float pan, float depth, double ms = 80) {
    std::vector<float> in(size_t(3 * SR)); in[4800] = 0.5f;
    const Ears e = stand(in, q, is(pan), is(depth));
    size_t first = 0; while (std::fabs(e.l[first]) + std::fabs(e.r[first]) < 1e-3f) ++first;
    double soon = 0, after = 0;
    for (size_t i = first; i < e.l.size(); ++i) { const double l = e.l[i] + e.roomL[i], r = e.r[i] + e.roomR[i]; (i < first + size_t(ms * 0.001 * SR) ? soon : after) += l * l + r * r; }
    return 10 * std::log10(soon / after);
}
// a song can be followed in the largest rooms (as stages.spl has them), and they are rooms still
void clear() {
    const Set church { 95, 55, 30, 100 }, hall { 70, 55, 30, 100 };
    const double singer = clarity(church, 0, 15), choir = clarity(church, 50, 32), strings = clarity(hall, -70, 15), drums = clarity(hall, -10, 50), hangs = clarity(church, 50, 32, 400);
    std::printf("     clearness: church %.1f dB in front, %.1f in the choir; orchestra %.1f in front, %.1f at the back. What hangs over the next note in the church: %.1f dB under\n", singer, choir, strings, drums, hangs);
    check(std::min(singer, choir) > 8 && std::min(strings, drums) > 8, "in a church and before an orchestra the notes come through the room");
    check(hangs > 19 && hangs < 26, "a church lets go of a note before the next, and is a church still");
}

int main(int argc, char** argv) {
    if (argc > 1 && std::string(argv[1]) == "eight") { eight(); return 0; }
    if (argc > 1 && std::string(argv[1]) == "split") { voicePlaces(); return failures != 0; }
    if (argc > 1 && std::string(argv[1]) == "organ") { organRecovery(); songChanges(); controllers(); lostPipes(); return failures != 0; }
    if (argc < 2) { organRecovery(); songChanges(); controllers(); lostPipes(); voicePlaces(); places(); smooth(); read(); clear(); engine(); }
    cost();
    std::printf("%s\n", failures ? "THE STAGE TEST FAILED" : "THE STAGE TEST PASSED");
    return failures ? 1 : 0;
}
