#include "../src/stellate88/Studio.h"
#include <cstdio>
#include <limits>
using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const char* name) {
    printf("%s %s\n", ok ? "ok" : "FAIL", name);
    if (!ok) ++failures;
}

InsertProc fx;
struct Take {
    int rate;
    std::vector<float> l, r;
    InsertSlot slot;
    explicit Take(int hz) : rate(hz), l(hz * 3), r(l) {
        slot.type = INS_AQUARIUM;
        slot.mix = 100;
        slot.p[0] = 100;
        slot.p[1] = slot.p[2] = slot.p[3] = 0;
    }
    void tone(int ms, float level, int hz = 440, int duration = 215) {
        for (int i = 0; i < duration * rate / 1000; ++i) {
            const int k = ms * rate / 1000 + i;
            l[k] = r[k] = level * float(s88m::sin(i * 6.283185307 * hz / rate));
        }
    }
    AquariumReport play(int start, int end, int block = 128, int jump = 0,
                        bool run = true, double bpm = 120) {
        if (!start) fx.reset();
        const double step = bpm / (15 * rate);
        for (int i = start; i < end; i += block) {
            Clock clk { (i + jump) * step, step, bpm, double(rate), run };
            fx.process(slot, l.data()+i, r.data()+i, std::min(block, end-i), clk, 8);
        }
        return fx.aquariumNow();
    }
    int pitch(int ms, int duration) const {
        int count = 0;
        for (int i = ms * rate / 1000; i < (ms + duration) * rate / 1000; ++i)
            if (l[i] <= 0 && l[i+1] > 0) ++count;
        return count * 1000 / duration;
    }
    double energy(int ms, int duration) const {
        double sum = 0;
        for (int i = ms * rate / 1000; i < (ms + duration) * rate / 1000; ++i)
            sum += l[i]*l[i] + r[i]*r[i];
        return sum;
    }
};

void listen(int rate) {
    fx.prepare(rate);
    Take a(rate);
    a.tone(0, .6f);
    auto dry = a;
    dry.slot.mix = 0;
    dry.play(0, 3*rate);
    check(a.l == dry.l && a.r == dry.r, "empty mix is sample exact");
    dry.slot.mix = 60;
    dry.slot.p[0] = 0;
    dry.play(0, 3*rate);
    check(a.l == dry.l && a.r == dry.r, "empty tank is sample exact");
    auto b = a;
    a.play(0, 3*rate, 1);
    b.play(0, 3*rate, 331);
    check(a.l == b.l && a.r == b.r, "one sample or 331");
    const int high = a.pitch(270, 100), mid = a.pitch(520, 100), low = a.pitch(770, 100);
    check(high < 440 && high > mid && mid > low && low > 150, "sinking pitch");
    Take bright(rate);
    bright.tone(0, .7f, 6000);
    bright.play(0, rate);
    check(bright.energy(770, 100) < .05 * bright.energy(270, 100), "treble sinks faster");
    Take air(rate);
    air.tone(0, .45f);
    air.slot.p[0] = 0;
    air.slot.p[1] = 100;
    auto s = air.play(0, rate * 4 / 10);
    check(s.count == 1 && s.fish[0].rise > 0, "air comes off one fish");
    air.play(rate * 4 / 10, rate);
    check(air.pitch(350, 42) > 440 && air.pitch(420, 42) > air.pitch(350, 42)
          && air.energy(517, 15) > .0001, "a rising shaving and a surface pop");

    Take meal(rate);
    meal.tone(0, .16f, 300, 95);
    meal.tone(135, .8f, 125, 42);
    meal.slot.p[2] = 100;
    auto empty = meal;
    empty.slot.p[2] = 0;
    auto fed = meal.play(0, rate/2);
    meal.play(rate/2, rate);
    auto unfed = empty.play(0, rate/2);
    check(fed.count == 1 && fed.meals == 1 && fed.fish[0].belly > 0 &&
          unfed.count == 2 && !unfed.meals, "the big one takes the little one");
    check(meal.pitch(490, 55) > 200 && meal.energy(490, 55) > .01,
          "the little note comes back through the big one");
    check(meal.energy(590, 30) < .0001, "no second independent little echo");

    Take eighths(rate);
    eighths.slot.p[2] = 100;
    eighths.tone(0, .14f, 330, 85);
    eighths.tone(250, .9f, 110, 130);
    check(eighths.play(0, rate).meals == 1, "a loud eighth catches the previous eighth");

    Take wet(rate);
    wet.tone(0, .8f);
    wet.slot.mix = 47;
    wet.slot.p[3] = 95;
    auto before = wet;
    wet.play(0, 3*rate);
    check(std::equal(before.l.begin(), before.l.begin()+rate/4, wet.l.begin()),
          "no short delayed copy at part mix");
    check(wet.energy(1200, 250) > .0005, "diffuse tail");
    Take loop(rate);
    for (int i = 0; i < 22; ++i)
        loop.tone(i * 125, i % 2 ? .8f : .18f, i % 2 ? 140 : 630, 90);
    loop.slot.p[1] = loop.slot.p[2] = loop.slot.p[3] = 100;
    auto copy = loop;
    const auto school = loop.play(0, 3 * rate, 73);
    const auto other = copy.play(0, 3 * rate, 1024);
    check(school.meals > 0 && school.meals == other.meals &&
          loop.l == copy.l && loop.r == copy.r, "meals and bubbles across the tape seam");

    Take loud(rate);
    for (int i = 0; i < 3*rate; ++i) loud.l[i] = loud.r[i] = .9999999f;
    loud.l[11] = loud.slot.p[1] = std::numeric_limits<float>::infinity();
    loud.r[30] = std::numeric_limits<float>::quiet_NaN();
    loud.slot.p[3] = 100;
    loud.play(0, 3*rate);
    bool clean = true;
    for (int i = 0; i < 3*rate; ++i)
        clean &= std::abs(loud.l[i]) < 1 && std::abs(loud.r[i]) < 1;
    check(clean && loud.l[11] == 0 && loud.r[30] == 0, "finite and below full scale");
}

void chord() {
    fx.prepare(48000);
    Take a(48000);
    a.tone(0, .3f);
    FxCtx ctx;
    StruckNotes notes;
    for (const int key : {60, 64, 67}) notes.add(0, key, false);
    ctx.struck = &notes;
    Clock clk {0, 8./48000, 120, 48000, true};
    fx.process(a.slot, a.l.data(), a.r.data(), 128, clk, 1, &ctx);
    const auto s = fx.aquariumNow();
    check(s.count == 3 && s.fish[0].x != s.fish[1].x && s.fish[0].x != s.fish[2].x,
          "three keys at one sample enter separately");
}

void transport() {
    fx.prepare(48000);
    for (int kind = 0; kind < 4; ++kind) {
        Take a(48000);
        a.tone(0, .6f, 200);
        a.slot.p[3] = 85;
        const int at = 17000;
        a.play(0, at);
        const bool tempo = kind == 3;
        a.play(at, 96000, 47, tempo ? -8500 : kind ? -at : 48000, kind != 2, tempo ? 240 : 120);
        check(std::abs(a.l[at] - a.l[at-1]) < .035, "no jump at transport change");
        check(tempo ? a.energy(510, 65) > .01 : a.energy(470, 800) < 1e-9,
              "tempo preserves tails, seek, loop and stop retire them");
    }
    Take a(48000);
    a.play(0, 100, 50, 0, false);
    fx.tapGlass();
    auto s = a.play(100, 1200, 16, 0, false);
    check(s.shut > 0 && s.taps == 1 && a.energy(4, 10) > .1, "tap while stopped");
}

void audit() {
    const int rate = 48000;
    fx.prepare(rate);

    // Fault 1a: a steady high-crest continuous voice must not flood the tank with false attacks.
    {
        Take drone(rate);
        const int cyc = rate / 110;
        for (int i = 0; i < rate * 2; ++i)
            drone.l[i] = drone.r[i] = (i % cyc) < (cyc / 10) ? .6f : 0.f;
        const auto s = drone.play(0, rate * 2);
        check(s.count >= 2 && s.count <= 5, "steady high-crest drone stays calm");
    }

    // Fault 1b: a slow-attack pad must not lock a tiny peak from its first 45 ms.
    {
        Take pad(rate);
        for (int i = 0; i < rate / 2; ++i) {
            const float env = i < rate / 5 ? .002f + .798f * float(i) / float(rate / 5) : .8f;
            pad.l[i] = pad.r[i] = env * float(s88m::sin(i * 6.283185307 * 220 / rate));
        }
        const auto s = pad.play(0, rate / 4);
        check(s.count == 1 && s.fish[0].size > .65f, "slow-attack pad reaches its true size");
    }

    // Fault 2a: a quiet hat on the next 16th after a loud kick must not be missed.
    {
        Take drums(rate);
        drums.tone(0, .9f, 70, 90);
        drums.tone(125, .18f, 3200, 25);
        const auto s = drums.play(0, rate / 5);
        check(s.count == 2, "drum loop catches quiet hat after loud kick");
    }

    // Fault 2b: a single decaying high-crest percussive hit must not double-trigger its tail.
    {
        Take snare(rate);
        uint32_t rng = 1234567u;
        const int dur = rate * 180 / 1000;
        for (int i = 0; i < dur; ++i) {
            rng = rng * 1664525u + 1013904223u;
            const float n = float(rng >> 8) / float(1 << 24) * 2.f - 1.f;
            const float env = .9f * float(s88m::exp(-12.0 * i / rate));
            snare.l[i] = snare.r[i] = n * n * n * env;
        }
        const auto s = snare.play(0, rate * 220 / 1000);
        check(s.count == 1, "noisy snare tail does not double-trigger");
    }

    // Fault 3a: starting a non-zero signal at sample 0 (prior == 0) must not click at echo/bubble entry.
    {
        Take start(rate);
        start.slot.p[0] = 100;
        start.slot.p[1] = 100;
        for (int i = 0; i < rate / 10; ++i) {
            const float fade = i > rate / 12 ? float(rate / 10 - i) / float(rate / 60) : 1.f;
            start.l[i] = start.r[i] = .7f * fade;
        }
        start.play(0, rate);
        float maxEchoJump = 0, maxAirJump = 0;
        for (int i = rate / 4 - 20; i < rate / 4 + 400; ++i)
            maxEchoJump = std::max(maxEchoJump, std::abs(start.l[i] - start.l[i - 1]));
        const int airAt = rate * 335 / 1000;
        for (int i = airAt - 20; i < airAt + 400; ++i)
            maxAirJump = std::max(maxAirJump, std::abs(start.l[i] - start.l[i - 1]));
        check(maxEchoJump < .05f && maxAirJump < .05f, "voice start at prior=0 does not click");
    }

    // Fault 3b: stealing when more than 12 voices enter admits the 5th chord clicklessly.
    {
        Take crowd(rate);
        FxCtx ctx;
        StruckNotes notes;
        crowd.slot.p[0] = 100;
        crowd.slot.p[3] = 0;
        for (int k = 0; k < 5; ++k) {
            const int ms = k * 140;
            // First 4 chords are quiet (12 voices); 5th chord at 560 ms is loud and high.
            crowd.tone(ms, k == 4 ? .8f : .15f, k == 4 ? 1200 : 220, 60);
            for (int n = 0; n < 3; ++n) notes.add(ms * rate / 1000, 60 + n * 4, false);
        }
        ctx.struck = &notes;
        fx.reset();
        const double step = 120.0 / (15 * rate);
        for (int i = 0; i < rate * 3 / 2; i += 128) {
            Clock clk { i * step, step, 120, double(rate), true };
            ctx.struckFrom = i;
            fx.process(crowd.slot, crowd.l.data() + i, crowd.r.data() + i, 128, clk, 8, &ctx);
        }
        // The 5th chord at 560 ms must sound at 560+250 = 810 ms (with high pitch) and steal without clicking.
        float maxJump = 0;
        const int stealAt = 560 * rate / 1000;
        for (int i = stealAt - 16; i < stealAt + 64; ++i)
            maxJump = std::max(maxJump, std::abs(crowd.l[i] - crowd.l[i - 1]));
        check(crowd.energy(820, 45) > 25.0 && crowd.pitch(820, 45) > 600 && maxJump < .25f,
              "voice stealing admits 5th chord clicklessly");
    }

    // Fault 4a: a bright quiet voice swallowed by a loud low one must still be clearly audible.
    {
        Take bright(rate);
        bright.tone(0, .14f, 3200, 90);
        bright.tone(135, .85f, 120, 42);
        bright.slot.p[2] = 100;
        bright.play(0, rate);
        check(bright.energy(490, 55) > 5.0, "bright swallowed note remains audible");
    }

    // Fault 4b: on the exact sample a meal is counted, big (slot 0) must already show belly > 0.
    {
        Take order(rate);
        order.tone(0, .85f, 120, 90);
        order.tone(135, .14f, 320, 90);
        order.slot.p[2] = 100;
        fx.reset();
        const double step = 120.0 / (15 * rate);
        bool sawMeal = false, agreed = false;
        for (int i = 0; i < rate; ++i) {
            Clock clk { i * step, step, 120, double(rate), true };
            fx.process(order.slot, order.l.data() + i, order.r.data() + i, 1, clk, 8);
            const auto r = fx.aquariumNow();
            if (r.meals > 0) {
                sawMeal = true;
                for (int f = 0; f < r.count; ++f) agreed |= r.fish[f].belly > 0;
                break;
            }
        }
        check(sawMeal && agreed, "meal count and belly agree on the swallow sample");
    }

    // Fault 4c: a short swallowed recording must not leave belly lit during silence.
    {
        Take brief(rate);
        brief.tone(0, .16f, 300, 58);
        brief.tone(60, .85f, 125, 42);
        brief.slot.p[2] = 100;
        fx.reset();
        const double step = 120.0 / (15 * rate);
        int bellySamples = 0;
        for (int i = 0; i < rate; ++i) {
            Clock clk { i * step, step, 120, double(rate), true };
            fx.process(brief.slot, brief.l.data() + i, brief.r.data() + i, 1, clk, 8);
            const auto r = fx.aquariumNow();
            for (int f = 0; f < r.count; ++f) if (r.fish[f].belly > 0) ++bellySamples;
        }
        // 60 ms at 0.8x speed is 75 ms (~3600 samples); 230 ms would be ~11000 samples.
        check(bellySamples > 0 && bellySamples < rate / 8, "belly duration matches short swallowed recording");
    }

    // Fault 5: silence after loud water wash must never emit denormals.
    {
        fx.prepare(rate);
        std::vector<float> l(rate * 8, 0.f), r(rate * 8, 0.f);
        for (int i = 0; i < rate / 5; ++i)
            l[i] = r[i] = .6f * float(s88m::sin(i * 6.283185307 * 440 / rate));
        InsertSlot slot;
        slot.type = INS_AQUARIUM;
        slot.mix = 100;
        slot.p[0] = 80; slot.p[1] = 80; slot.p[2] = 0; slot.p[3] = 100;
        const double step = 120.0 / (15 * rate);
        fx.reset();
        for (int i = 0; i < rate * 8; i += 256) {
            Clock clk { i * step, step, 120, double(rate), true };
            fx.process(slot, l.data() + i, r.data() + i, std::min(256, rate * 8 - i), clk, 8);
        }
        int subnormals = 0;
        for (int i = 0; i < rate * 8; ++i)
            if (std::fpclassify(l[i]) == FP_SUBNORMAL || std::fpclassify(r[i]) == FP_SUBNORMAL)
                ++subnormals;
        check(subnormals == 0, "no denormals in output during long silence");
    }

    // Fault 6: lazy InsertProc keeps per-instance footprint small (Aquarium allocated on demand).
    {
        InsertProc lazy;
        lazy.prepare(rate, true, true, true);
        check(!lazy.hasAquarium(), "lazy InsertProc allocates no Aquarium until asked");
        lazy.provisionRing(INS_AQUARIUM);
        check(lazy.hasAquarium(), "provisionRing allocates Aquarium off the audio thread");
        std::vector<float> l(rate, 0.f), r(rate, 0.f);
        for (int i = 0; i < rate / 5; ++i)
            l[i] = r[i] = .5f * float(s88m::sin(i * 6.283185307 * 440 / rate));
        InsertSlot slot;
        slot.type = INS_AQUARIUM; slot.mix = 100; slot.p[0] = 100;
        slot.p[1] = slot.p[2] = slot.p[3] = 0;
        const double step = 120.0 / (15 * rate);
        for (int i = 0; i < rate; i += 128) {
            Clock clk { i * step, step, 120, double(rate), true };
            lazy.process(slot, l.data() + i, r.data() + i, std::min(128, rate - i), clk, 8);
        }
        check(lazy.aquariumNow().count > 0, "lazy-provisioned Aquarium runs cleanly");
    }

    // Fault 7: TapGlass on a bypassed Aquarium must not latch and fire later on un-bypass.
    {
        Studio studio;
        studio.prepare(rate, 128);
        studio.setSong(Json::parse(R"({
            "v":4,"bpm":120,"tracks":[{"name":"Tank","mode":0,"level":80,
            "inserts":[{"type":"AQUARIUM","on":0,"mix":70}],
            "patch":{"algo":11,"level":90,"ops":[{"type":"OSC","level":90,"ratio":1}]},
            "patterns":[{"len":16,"notes":[]}]}],
            "scenes":[{"name":"A","pats":[0]}],"sections":[{"scene":0,"bars":2,"repeat":1}]
        })"));
        float l[128], r[128];
        studio.engine().process(l, r, nullptr, 128);
        bool handled = false;
        studio.call("tapGlass", Json::parse("[0,0]"), handled);
        studio.engine().process(l, r, nullptr, 128);
        studio.setSong(Json::parse(R"({
            "v":4,"bpm":120,"tracks":[{"name":"Tank","mode":0,"level":80,
            "inserts":[{"type":"AQUARIUM","on":1,"mix":70}],
            "patch":{"algo":11,"level":90,"ops":[{"type":"OSC","level":90,"ratio":1}]},
            "patterns":[{"len":16,"notes":[]}]}],
            "scenes":[{"name":"A","pats":[0]}],"sections":[{"scene":0,"bars":2,"repeat":1}]
        })"));
        studio.engine().process(l, r, nullptr, 128);
        const auto status = Json::parse(studio.statusJson(false));
        check(status["aquarium"][size_t(0)]["taps"].integer(0) == 0,
              "bypassed tank does not latch a stale tap");
    }

    // Verification of clean invariants: buffer-wrap pitch bend, bubble read-ahead, 12-fish headroom,
    // part-wet impulse sharpness, and NaN/Inf/huge-inc16 recovery.
    {
        // Pitch bend across the tape wrap seam (len = 2.75 s = 132000 samples).
        fx.prepare(rate);
        std::vector<float> l(rate * 4, 0.f), r(rate * 4, 0.f);
        const int seam = int(rate * 2.75) - 60;
        for (int i = 0; i < rate / 5; ++i)
            l[seam + i] = r[seam + i] = .5f * float(s88m::sin(i * 6.283185307 * 330 / rate));
        InsertSlot slot;
        slot.type = INS_AQUARIUM; slot.mix = 100;
        slot.p[0] = 100; slot.p[1] = 100; slot.p[2] = 0; slot.p[3] = 0;
        const double step = 120.0 / (15 * rate);
        fx.reset();
        for (int i = 0; i < rate * 4; i += 128) {
            Clock clk { i * step, step, 120, double(rate), true };
            fx.process(slot, l.data() + i, r.data() + i, std::min(128, rate * 4 - i), clk, 8);
        }
        float maxJump = 0;
        const int echo = seam + rate / 4;
        for (int i = echo; i < echo + rate / 4; ++i)
            maxJump = std::max(maxJump, std::abs(l[i] - l[i - 1]));
        check(maxJump < .08f, "pitch bend across buffer wrap does not click");

        // At 240 BPM (min period 0.14 s), bubble must never read ahead of writer.
        Take fast(rate);
        fast.slot.p[0] = 0; fast.slot.p[1] = 100;
        fast.tone(0, .4f, 440, 120);
        // Place a loud spike at 360 ms; bubble finishes at 140+85+180 = 405 ms, max air pos = 272 ms.
        fast.l[rate * 360 / 1000] = fast.r[rate * 360 / 1000] = .95f;
        fast.play(0, rate, 128, 0, true, 240);
        float maxAir = 0;
        for (int i = rate * 360 / 1000 + 4; i < rate * 405 / 1000; ++i)
            maxAir = std::max(maxAir, std::abs(fast.l[i]));
        check(maxAir < .8f, "rising bubble never reads ahead of writer");

        // NaN/Inf in audio, params, and huge inc16 never latch.
        Take bad(rate);
        bad.slot.p[0] = 80; bad.slot.p[1] = 80; bad.slot.p[2] = 80; bad.slot.p[3] = 100;
        bad.tone(100, .5f, 440, 200);
        bad.l[50] = std::numeric_limits<float>::quiet_NaN();
        bad.r[51] = std::numeric_limits<float>::infinity();
        fx.reset();
        {
            InsertSlot nanSlot = bad.slot;
            nanSlot.p[0] = nanSlot.p[3] = nanSlot.mix = std::numeric_limits<float>::quiet_NaN();
            Clock badClk { 0, 1e308, 1e-40, double(rate), true };
            fx.process(nanSlot, bad.l.data(), bad.r.data(), 128, badClk, 8);
        }
        const double st = 120.0 / (15 * rate);
        for (int i = 128; i < rate; i += 128) {
            Clock clk { i * st, st, 120, double(rate), true };
            fx.process(bad.slot, bad.l.data() + i, bad.r.data() + i, std::min(128, rate - i), clk, 8);
        }
        bool ok = true;
        for (int i = 0; i < rate; ++i) ok &= std::isfinite(bad.l[i]) && std::isfinite(bad.r[i]);
        check(ok && bad.energy(400, 150) > .01, "NaN, Inf and huge inc16 never stick");
    }
}
}

int main() {
    for (int rate : {44100, 48000, 96000}) listen(rate);
    chord();
    transport();
    audit();
    Studio studio;
    studio.prepare(48000, 128);
    check(studio.setSong(Json::parse(R"({
        "v":4,"bpm":120,"tracks":[{"name":"Tank","mode":0,"level":80,
        "inserts":[{"type":"AQUARIUM","on":0},{"type":"AQUARIUM","on":1,"mix":70}],
        "patch":{"algo":11,"level":90,"ops":[{"type":"OSC","level":90,"ratio":1}]},
        "patterns":[{"len":16,"notes":[{"s":0,"n":60,"l":6,"v":100}]}]}],
        "scenes":[{"name":"A","pats":[0]}],"sections":[{"scene":0,"bars":2,"repeat":1}]
    })")), "song loads");
    studio.setTransport(1, 0, 0, -1);
    studio.command({Command::Play});
    float l[128], r[128];
    for (int i = 0; i < 80; ++i) studio.engine().process(l, r, nullptr, 128);
    bool handled = false;
    studio.call("tapGlass", Json::parse("[0,1]"), handled);
    check(handled, "glass tap reaches the command queue");
    studio.engine().process(l, r, nullptr, 128);
    const auto status = Json::parse(studio.statusJson(false));
    const auto& tank = status["aquarium"][size_t(0)];
    check(tank["slot"].integer(-1) == 1 && tank["taps"].integer(0) == 1
          && tank["fish"][size_t(0)]["size"].num(0) > 0, "first active tank reports");
    return failures != 0;
}
