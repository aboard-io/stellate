// The shipping forecast, measured at a real insert's output.
#include "../src/stellate88/Studio.h"
#include <cstdio>
#include <cstring>
using namespace s88;

namespace {
constexpr int rate = 48000, beat = rate / 2, length = rate * 5;
int failed = 0;
void check(bool ok, const char* name) {
    printf("%s %s\n", ok ? "ok" : "FAIL", name);
    if (!ok) ++failed;
}
float absf(float x) { return x < 0 ? -x : x; }

struct Take {
    float l[length], r[length];
    void clear() { memset(this, 0, sizeof(*this)); }
    void hit(int i, float x) { l[i] = r[i] = x; }
    void tone(int hz, float volume) {
        for (int i = 0; i < length; ++i)
            hit(i, volume * float(s88m::sin(6.283185307 * hz * i / rate)));
    }
} a, b, dry;
InsertProc fx;
InsertSlot slot;

void setup(int wind, int rain, int fog, int thunder, int far = 0) {
    fx.reset();
    slot.type = INS_WEATHER;
    slot.mix = 100;
    slot.mode = 0;
    slot.p[0] = float(wind);
    slot.p[1] = float(rain);
    slot.p[2] = float(fog);
    slot.p[3] = float(thunder);
    slot.p[4] = float(far);
    a.clear();
}

WeatherReport play(Take& out, int from, int end, int block = 128, double bpm = 120) {
    const double step = bpm / (15 * rate);
    for (int i = from; i < end; i += block) {
        const Clock clock { i * step, step, bpm, rate, true };
        fx.process(slot, out.l+i, out.r+i, i+block < end ? block : end-i, clock, 7);
    }
    return fx.weatherNow();
}
float energy(const float* x, int start, int n) {
    float sum = 0;
    for (int i = start; i < start+n; ++i) sum += x[i] * x[i];
    return sum;
}
int crossings(const float* x, int start, int n) {
    int count = 0;
    for (int i = start; i < start+n; ++i) if (x[i] <= 0 && x[i+1] > 0) ++count;
    return count;
}
}

int main() {
    fx.prepare(rate, true, true, true);
    fx.provisionRing(INS_WEATHER);
    check(insertKnobs(INS_WEATHER) == 6 && insertRinged(INS_WEATHER), "six knobs plus mix");
    setup(100, 100, 100, 100);
    play(a, 0, length);
    check(!energy(a.l, 0, length) && !energy(a.r, 0, length), "a silent sky");

    setup(100, 0, 0, 0);
    a.tone(1800, 0.24f);
    const auto gust = play(a, 0, rate / 2);
    check(gust.wind > 0.5f && energy(a.r, 18000, 6000) > 2 * energy(a.l, 18000, 6000),
          "the scarf and the pan blow right");
    check(crossings(a.l, 4800, 12000) < 449, "moving head bends pitch");
    setup(100, 0, 0, 0);
    a.tone(1800, 0.02f);
    const auto breeze = play(a, 0, rate / 2);
    check(breeze.cloud < gust.cloud && breeze.wind < gust.wind / 4, "level drives wind and cloud");

    setup(0, 100, 0, 0);
    a.hit(7123, -0.6f);
    const auto fall = play(a, 0, 18000);
    check(fall.drop > 0 && absf(fall.fall - 0.5f) < 0.001f, "halfway through the fall");
    const auto wet = play(a, 18000, beat + 300);
    check(wet.landed == -fall.forecast && wet.splash > 0 &&
          a.r[beat] < -0.2f && absf(a.l[beat]) < 0.05f,
          "negative peak inside a window starting on the eighth, opposite the umbrella");
    check(!energy(a.r, 7124, beat - 7124), "nothing lands early");
    setup(0, 100, 0, 0);
    a.hit(7123, -0.06f);
    a.hit(19000, 0.7f);
    const auto small = play(a, 0, 18000);
    slot.mode = 2;
    const auto moved = play(a, 18000, beat);
    check(small.drop < fall.drop && moved.forecast == 1 && moved.target == 1,
          "quieter peak, smaller drop, same destination after a move");
    const auto both = play(a, beat, beat + 100);
    check(both.impact == small.drop && both.landed == 1 && both.target == -1 &&
          absf(a.r[beat]) > 5 * absf(a.l[beat]), "old drop lands as the new one sets off");
    slot.mode = 1;
    const int landing = beat + beat/2;
    const auto left = play(a, beat + 100, landing + 300);
    check(left.forecast == -1 && left.landed == -1 &&
          energy(a.l, landing, 300) > 10 * energy(a.r, landing, 300),
          "the next grain sounds on the newly uncovered side");
    setup(0, 100, 0, 0);
    a.tone(9000, 0.2f);
    const auto bright = play(a, 0, 18000);
    check(bright.forecast == 1 && bright.drop > small.drop, "treble changes forecast and weight");
    for (int i = 18000; i < length; ++i) a.hit(i, 0);
    play(a, 18000, beat + 3500);
    check(energy(a.l, beat, 3500) > 10 * energy(a.r, beat, 3500), "this time the left boot sounds");

    setup(0, 100, 0, 0);
    // At 100 bpm a beat lasts 28,800 samples. The left input must
    // reach the right ear even if its neighbour is in opposite phase.
    a.l[1234] = 0.5f;
    a.r[1234] = -0.5f;
    play(a, 0, 29000, 333, 100);
    check(a.r[28800] > 0.2f && !energy(a.r, 1235, 28800-1235),
          "a stereo transient survives and follows tempo");

    setup(0, 0, 100, 0);
    a.tone(340, 0.25f);
    dry = a;
    const auto coast = play(a, 0, rate);
    check(coast.fog > 0.5f && energy(a.l, beat, beat) < energy(dry.l, beat, beat) * 0.6f,
          "dark sound closes the low pass");
    setup(0, 0, 100, 0);
    a.tone(9000, 0.25f);
    check(play(a, 0, rate).fog < coast.fog * 0.2f, "bright sound lifts fog");

    for (int far : {0, 1}) {
        setup(0, 0, 0, 100, far);
        const int flash = 2222, boom = flash + (1+far)*rate;
        a.hit(0, 0.12f);
        a.hit(flash, 0.7f);
        a.hit(flash+10, -0.5f);
        check(play(a, 0, flash).seconds == 0, "a quiet hit never flashes");
        const auto bolt = play(a, flash, flash+1);
        check(bolt.seconds == far+1 && !bolt.elapsed, "the count starts on the attack");
        slot.p[4] = float(1-far);
        const auto count = play(a, flash+1, boom);
        check(!energy(a.l, flash+11, boom-flash-11) && absf(count.elapsed - far - 1) < 0.001f,
              "distance latched through the countdown");
        const auto hat = play(a, boom, boom+21);
        check(hat.hat > 0 && a.l[boom] > 0.65f && a.l[boom] < 1.f &&
              a.l[boom+20] < -0.45f && a.l[boom+20] > -1.f,
              "loud copy on the exact sample, twice as long, below full scale");
        play(a, boom+21, length);
        check(!energy(a.r, boom+22, length-boom-22), "no feedback or retrigger");
    }

    // A note already sounding when the rest ends is no new attack.
    setup(0, 0, 0, 100);
    a.hit(0, 0.7f);
    for (int i = 9*beat; i < length; ++i) a.hit(i, 0.5f);
    check(!play(a, 0, length).seconds, "a held sound cannot book a return after the rest");

    setup(0, 0, 0, 100);
    for (int run = 1; run <= 5; ++run) {
        a.clear();
        for (int i = 0; i < length; i += beat) a.hit(i, 0.7f);
        const auto booked = play(a, 0, 1);
        check(booked.seconds == 1 && booked.storm == (run - 1) % 4 + 1,
              "four successive forecasts, one per booking");
        const auto last = play(a, 1, rate + 30720);
        check(last.hat == 1 && last.seconds == 1, "cap stays up through the last sample of the roll");
        const auto gap = play(a, rate + 30720, length);
        check(!gap.seconds && !gap.hat && gap.storm == booked.storm,
              "a steady beat leaves room for the rain");
    }
    a.clear();
    play(a, 0, length);
    a.hit(0, 0.8f);
    check(play(a, 0, 1).storm == 1, "a lull starts a fresh bulletin");

    setup(57, 80, 75, 86, 1);
    a.tone(170, 0.18f);
    for (int i = 337; i < length; i += 35001) a.hit(i, 0.9f);
    dry = a;
    play(a, 0, length, 1, 137);
    for (int n : {64, 333, 517}) {
        fx.reset();
        b = dry;
        play(b, 0, length, n, 137);
        check(!memcmp(&a, &b, sizeof(a)), "bit identical across blocks, reset and ring wrap");
    }
    fx.reset();
    slot.mix = 0;
    b = dry;
    play(b, 0, length);
    check(!memcmp(&dry, &b, sizeof(b)), "mix zero is bit dry");
    // The song reader, lazy provisioning and the very status the room reads.
    Studio studio;
    studio.prepare(rate, 128);
    check(studio.setSong(Json::parse(R"({
        "v":4, "bpm":120, "tracks":[{"name":"Pier", "mode":0, "level":80,
        "inserts":[{"type":"WEATHER","mode":2,"on":1,"p":[40,85,30,50,1],"mix":70}],
        "patch":{"algo":11,"level":90,"ops":[{"type":"OSC","level":90,"ratio":1}]},
        "patterns":[{"len":16,"notes":[{"s":0,"n":60,"l":6,"v":100}]}]}],
        "scenes":[{"name":"A","pats":[0]}],
        "sections":[{"scene":0,"bars":2,"repeat":1}]
    })")), "Weather loads as a track insert");
    studio.setTransport(1, 0, 0, -1);
    studio.command({Command::Play});
    for (int i = 0; i < 140; ++i)
        studio.engine().process(a.l, a.r, nullptr, 128);
    const auto status = Json::parse(studio.statusJson(false));
    const auto& sky = status["weather"][size_t(0)];
    check(sky["slot"].integer(-1) == 0 && sky["drop"].num(0) > 0 &&
          sky["fall"].num(0) > 0 && sky["forecast"].integer(0) == 1 &&
          sky["target"].integer(0) == -1,
          "the live report identifies the slot and the falling grain");

    // Point 1: headroom below full scale, equal-power wind pan, clickless thunder on tones.
    {
        setup(100, 100, 0, 100, 0);
        a.tone(220, 0.45f);
        for (int i = 1000; i < length; i += beat) a.hit(i, 0.95f);
        play(a, 0, length);
        float maxOut = 0;
        for (int i = 0; i < length; ++i) {
            if (absf(a.l[i]) > maxOut) maxOut = absf(a.l[i]);
            if (absf(a.r[i]) > maxOut) maxOut = absf(a.r[i]);
        }
        check(maxOut < 1.f, "max settings stay below full scale for sub-full-scale input");

        setup(100, 0, 0, 0);
        a.tone(1800, 0.24f);
        dry = a;
        play(a, 0, rate / 2);
        const float panSum = energy(a.l, 18000, 6000) + energy(a.r, 18000, 6000);
        const float drySum = energy(dry.l, 18000, 6000) + energy(dry.r, 18000, 6000);
        check(panSum > drySum * 0.85f && panSum < drySum * 1.15f,
              "wind pan keeps equal power");

        setup(0, 0, 0, 100, 0);
        for (int i = 0; i < rate / 2; ++i)
            a.hit(i, 0.5f * float(s88m::sin(6.283185307 * 180 * i / rate)));
        play(a, 0, length);
        float maxJump = 0;
        for (int i = rate - 10; i < rate + 400; ++i) {
            const float d = absf(a.l[i] - a.l[i - 1]);
            if (d > maxJump) maxJump = d;
        }
        check(maxJump < 0.08f, "thunder on a smooth tone enters without a click");
    }

    // Point 2: NaN and Inf inputs or parameters never stick.
    {
        setup(0, 50, 100, 50);
        a.tone(440, 0.2f);
        a.l[100] = 0.f / 0.f;
        a.r[101] = 1.f / 0.f;
        slot.p[2] = 0.f / 0.f;
        play(a, 0, 2048);
        slot.p[2] = 100.f;
        play(a, 2048, 4096);
        bool finite = true;
        for (int i = 0; i < 4096; ++i)
            finite = finite && std::isfinite(a.l[i]) && std::isfinite(a.r[i]);
        check(finite && energy(a.l, 3000, 500) > 0.1f, "NaN and Inf never latch");
    }

    // Point 3: partial mix with wind has no comb double-hit; wind 0 passes dry untouched.
    {
        setup(80, 0, 0, 0);
        slot.mix = 65;
        for (int i = 0; i < 12000; ++i)
            a.hit(i, 0.25f * float(s88m::sin(6.283185307 * 440 * i / rate)));
        a.hit(15000, 0.8f);
        play(a, 0, 16000);
        int peaks = 0;
        for (int i = 14990; i < 15500; ++i)
            if (absf(a.l[i]) > 0.15f && absf(a.l[i]) >= absf(a.l[i - 1]) &&
                absf(a.l[i]) > absf(a.l[i + 1])) ++peaks;
        check(peaks == 1, "partial-mix wind keeps a drum impulse as one sharp peak");

        setup(0, 0, 0, 0);
        slot.mix = 65;
        a.tone(330, 0.95f);
        dry = a;
        play(a, 0, 8192);
        check(!memcmp(a.l, dry.l, 8192 * sizeof(float)) &&
              !memcmp(a.r, dry.r, 8192 * sizeof(float)),
              "wind zero passes dry untouched sample for sample");
    }

    // Point 4: seek, loop, stop and tempo jump drop no stale rain/thunder and do not click.
    {
        setup(0, 100, 0, 100, 0);
        a.hit(7123, 0.7f);
        play(a, 0, 18000);
        const double step = 120.0 / (15.0 * rate);
        for (int i = 18000; i < rate * 3; i += 128) {
            const Clock clock { (i - 18000) * step, step, 120, rate, true };
            fx.process(slot, a.l + i, a.r + i,
                       i + 128 < rate * 3 ? 128 : rate * 3 - i, clock, 7);
        }
        check(!energy(a.l, 18000, rate * 2) && !energy(a.r, 18000, rate * 2),
              "seek back cancels falling rain and booked thunder");

        setup(0, 100, 0, 0);
        for (int i = 0; i < 12000; ++i) a.hit(i, 0.6f);
        play(a, 0, beat + 200);
        const Clock stopped { 0, step, 120, rate, false };
        fx.process(slot, a.l + beat + 200, a.r + beat + 200, 1024, stopped, 7);
        float maxJump = 0;
        for (int i = beat + 200; i < beat + 500; ++i) {
            const float d = absf(a.r[i] - a.r[i - 1]);
            if (d > maxJump) maxJump = d;
        }
        check(maxJump < 0.08f && !energy(a.r, beat + 600, 500),
              "stop mid-grain fades out without clicking");

        setup(0, 100, 0, 0);
        a.hit(7123, 0.6f);
        play(a, 0, 18000, 128, 120);
        const double fast = 200.0 / (15.0 * rate);
        for (int i = 18000; i < 40000; i += 128) {
            const Clock clock { 18000 * step + (i - 18000) * fast, fast, 200, rate, true };
            fx.process(slot, a.l + i, a.r + i,
                       i + 128 < 40000 ? 128 : 40000 - i, clock, 7);
        }
        check(!energy(a.l, 18000, 20000) && !energy(a.r, 18000, 20000),
              "tempo jump cancels stale falling rain");
    }

    // Point 5: two Weathers on one track reports the first one that is on.
    {
        Studio two;
        two.prepare(rate, 128);
        two.setSong(Json::parse(R"({
            "v":4, "bpm":120, "tracks":[{"name":"Pier", "mode":0, "level":80,
            "inserts":[
              {"type":"WEATHER","mode":0,"on":0,"p":[40,85,30,50,1,1],"mix":70},
              {"type":"WEATHER","mode":2,"on":1,"p":[40,85,30,50,1,1],"mix":70}
            ],
            "patch":{"algo":11,"level":90,"ops":[{"type":"OSC","level":90,"ratio":1}]},
            "patterns":[{"len":16,"notes":[{"s":0,"n":60,"l":6,"v":100}]}]}],
            "scenes":[{"name":"A","pats":[0]}],
            "sections":[{"scene":0,"bars":2,"repeat":1}]
        })"));
        two.setTransport(1, 0, 0, -1);
        two.command({Command::Play});
        for (int i = 0; i < 40; ++i) two.engine().process(a.l, a.r, nullptr, 128);
        const auto s1 = Json::parse(two.statusJson(false));
        check(s1["weather"][size_t(0)]["slot"].integer(-1) == 1,
              "bypassed first Weather reports the active second slot");
    }

    // Point 6: silence pin keeps issue 0; same-side pin keeps issue; unpin resets hold.
    {
        setup(0, 100, 0, 0);
        play(a, 0, 512);
        slot.mode = 2;
        const auto silentPin = play(a, 512, 1024);
        check(silentPin.issue == 0 && silentPin.forecast == 1,
              "pinning in silence does not force a correction bulletin");

        setup(0, 100, 0, 0);
        a.hit(7123, -0.5f);
        const auto first = play(a, 0, 14000);
        slot.mode = first.forecast < 0 ? 1 : 2;
        const auto samePin = play(a, 14000, 14512);
        check(samePin.issue == first.issue,
              "pinning the same side does not force a correction");

        slot.mode = 0;
        for (int i = 15000; i < 25000; ++i)
            a.hit(i, 0.25f * float(s88m::sin(6.283185307 * 9000 * i / rate)));
        const auto unpinned = play(a, 14512, 26000);
        check(unpinned.forecast == 1, "unpinning resets hold for the next active beat");
    }

    // Third change: selectable rain subdivisions (1/4, 1/8 default, 1/16).
    {
        setup(0, 100, 0, 0);
        slot.p[5] = 0; // quarters
        a.hit(7123, -0.6f);
        play(a, 0, beat * 2 + 300);
        check(!energy(a.r, 7124, beat * 2 - 7124) && a.r[beat * 2] < -0.2f,
              "quarter-note rain lands one full beat later");

        setup(0, 100, 0, 0);
        slot.p[5] = 2; // sixteenths
        a.hit(2000, -0.6f);
        play(a, 0, beat / 2 + 300);
        check(!energy(a.r, 2001, beat / 2 - 2001) && a.r[beat / 2] < -0.2f,
              "sixteenth-note rain lands on the next sixteenth");
    }
    return failed != 0;
}
