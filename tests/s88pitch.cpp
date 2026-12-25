#include "../src/stellate88/SungTake.h"
#define S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Insert.h"
#include <chrono>
#include "../src/stellate88/Pitch.h"
#include "../src/stellate88/Audio.h"
#include "../src/stellate88/Maths.h"
#include <cstdio>
#include <fstream>
using namespace s88;
using namespace s88::pitch;
namespace {
constexpr double tau = 6.283185307179586;
int failures = 0;
void check(bool ok, const char* name) {
    if (!ok) {
        ++failures;
        printf("FAIL %s\n", name);
    }
}
float mag(float a) {
    return a < 0 ? -a : a;
}
enum { Low, High, Glide, Vibrato, Creak, Trap, Breath, Noise, Stops, Step, Attack, Fifth, TwoTones };
float truth(int test, double t) {
    if (test == Low) return 50;
    if (test == High) return 1600;
    if (test == Glide) return 150 + 130 * t;
    if (test == Vibrato) return 220 + 6 * s88m::sin(5 * t * tau);
    if (test == Step && t > .5) return 246.94f;
    if (test == Noise || (test == Stops && t > .3 && t < .65)) return 0;
    return 220;
}
std::vector<float> voice(int test, int sr) {
    std::vector<float> x(sr);
    unsigned seed = 1;
    double phase = 0;
    float old = 0;
    for (int i = 0; i < sr; ++i) {
        double t = double(i) / sr;
        float hz = truth(test, t);
        phase += tau * hz / sr;
        float noise = float(seed = seed * 1664525 + 1013904223u) / 2147483648.f - 1;
        float v = s88m::sin(phase) + .35 * s88m::sin(2 * phase) + .2 * s88m::sin(3 * phase);
        if (test == Trap) v = .22 * s88m::sin(phase) + s88m::sin(2 * phase);
        if (test == Creak) v *= 1 + .23 * s88m::sin(phase / 2);
        if (test == Breath) v += .4 * noise;
        if (test == Attack) v *= std::min(1.f, mag(float(t - .5)) * 35 + .04f);
        if (test == Fifth) v += s88m::sin(tau * 330 * t);
        if (test == TwoTones) v += s88m::sin(tau * 277.18 * t);
        if (!hz) v = test == Noise ? noise : t < .52 ? noise - old : i == int(.61 * sr);
        x[i] = v * (test <= High ? .00316f : .32f);
        old = noise;
    }
    return x;
}
void earTest(int test, int sr) {
    auto x = voice(test, sr);
    auto c = listen(*makeTake(x.data(), x.size(), 1, sr));
    Ear ear(sr);
    float error = 0, live = 0, chords = 0;
    int scored = 0;
    int wrong = 0, falseOn = 0, valid = 0, missed = 0;
    for (int i = 0; i < sr; ++i) {
        if (!ear.push(x[i])) continue;
        int k = (i + 1 - ear.half) / ear.hop;
        if (k < 5) continue;
        auto p = c.points[k];
        float hz = truth(test, double(k * ear.hop) / sr);
        ++scored;
        chords += p.chords;
        if (!hz) {
            falseOn += p.period > 0 || ear.last.period > 0;
            continue;
        }
        if (!p.period || !ear.last.period) {
            ++missed;
            continue;
        }
        float note = 69 + 12 * s88m::log2(hz / 440);
        float a = 100 * mag(note - p.semis), b = 100 * mag(note - ear.last.semis);
        wrong += std::max(a, b) > 700;
        error += a;
        live += b;
        ++valid;
    }
    error /= std::max(1, valid);
    live /= std::max(1, valid);
    const char* names[] = {"low",   "high", "glide", "vibrato", "creak", "trap", "breath",
                           "noise", "S/T",  "step",  "attack",  "fifth", "chord"};
    // A chord has no single reference pitch.
    if (test >= Fifth) {
        printf("%d %-8s chord score %.2f\n", sr, names[test], chords / scored);
        check(chords > 90, "chord");
        return;
    }
    printf("%d %-8s %6.2f %6.2f %3d %3d %3d %3zu %.2f\n", sr, names[test], live, error, wrong, falseOn, missed,
           c.notes.size(), chords / scored);
    check(!wrong && falseOn <= 4 && missed < 12, "voicing");
    if (test <= Breath) check(error < 3 && live < 3 && c.notes.size() == 1, "steady note");
    if (test >= Stops) check(c.notes.size() == 2, "split");
}
float peak(const std::vector<float>& x, int sr, int lo, int hi) {
    double best = 0;
    int hz = 0;
    for (int f = lo; f <= hi; f += 5) {
        double a = 0, b = 0;
        for (int i = sr / 4; i < 3 * sr / 4; ++i) {
            a += x[i] * s88m::sin(tau * i * f / sr);
            b += x[i] * s88m::cos(tau * i * f / sr);
        }
        if (a * a + b * b > best) {
            best = a * a + b * b;
            hz = f;
        }
    }
    return hz;
}
void shiftTest(int sr) {
    auto x = voice(Vibrato, sr);
    for (int i = 0; i < sr; ++i) {
        double p = tau * i * 200 / sr;
        x[i] = .3 * s88m::sin(p) + .45 * s88m::sin(5 * p) + .15 * s88m::sin(4 * p);
    }
    auto c = listen(*makeTake(x.data(), x.size(), 1, sr));
    for (float throat : {1.f, 1.5f}) {
        Shifter sh;
        std::vector<float> y(sr);
        auto read = [&](double at) {
            int i = std::clamp(int(at), 0, sr - 2);
            float v = x[i] + float(at - i) * (x[i + 1] - x[i]);
            return Pair{v, v};
        };
        auto near = [&](double at) {
            auto it = std::lower_bound(c.marks.begin(), c.marks.end(), at);
            if (it == c.marks.end()) return c.marks.back();
            return it != c.marks.begin() && at - it[-1] < *it - at ? it[-1] : *it;
        };
        float click = 0;
        for (int i = 0; i < sr; ++i) {
            float p = c.points[i / c.hop].period;
            y[i] = sh.run(i, i, p, 1.25f, throat, 1, 200.f / sr, read, near).l;
            if (i > sr / 10 && i < sr * 9 / 10) click = std::max(click, mag(y[i] - y[i - 1]));
        }
        float f = peak(y, sr, 150, 350), formant = peak(y, sr, 700, 1800);
        printf("200 -> %.0f Hz, formant 1000 -> %.0f Hz, max step %.3f\n", f, formant, click);
        check(f == 250 && formant == 1000 * throat && click < .25, "grains");
    }
}
void insertTest() {
    constexpr int sr = 48000, delay = 2640;
    std::vector<float> x(sr);
    for (int i = 0; i < sr; ++i) x[i] = .3 * s88m::sin(tau * i * 215 / sr);
    auto process = [&](int type, int block, float mix, int follow = -1, bool tuned = false) {
        InsertProc proc;
        proc.prepare(sr, true, true, true);
        proc.provisionRing(type);
        proc.provisionPack(type);
        InsertSlot slot;
        slot.type = type;
        slot.mix = mix;
        FxCtx ctx;
        float tuning[128];
        for (int i = 0; i < 128; ++i) tuning[i] = float(i) + .4f;
        if (tuned) ctx.tune = tuning;
        StruckNotes struck;
        struck.add(0, follow, false);
        const StruckNotes* notes[] = {&struck};
        ctx.trackCount = 1;
        ctx.tracks = notes;
        if (type == INS_PITCHFIX) {
            float params[] = {0, 1, follow >= 0 ? 1.f : 0.f, 0, 100, 0, 50};
            std::copy_n(params, 7, slot.p);
            check(insertLatency(slot, *std::make_unique<Song>(), sr) == delay, "planned latency");
        }
        auto l = x, r = x;
        using Timer = std::chrono::steady_clock;
        auto then = Timer::now();
        {
            s88test::ScopedNoAlloc guard;
            for (int i = 0; i < sr; i += block)
                proc.process(slot, l.data() + i, r.data() + i, std::min(block, sr - i), Clock{}, 1, &ctx);
            check(!guard.allocCount() && !guard.freeCount(), "no allocation");
        }
        if (type == INS_PITCHFIX) check(proc.latency() == delay, "actual latency");
        if (block == 128)
            printf("%s %.2f us / 128\n", INSERT_NAMES[type],
                   std::chrono::duration<double>(Timer::now() - then).count() * 1e6 * 128 / sr);
        return l;
    };
    auto y = process(INS_PITCHFIX, 128, 100);
    check(peak(y, sr, 180, 260) == 220, "robot");
    check(y == process(INS_PITCHFIX, 1, 100) && y == process(INS_PITCHFIX, 4096, 100), "blocks");
    auto dry = process(INS_PITCHFIX, 37, 0);
    check(std::equal(dry.begin() + delay, dry.end(), x.begin()), "dry alignment");
    auto follow = process(INS_PITCHFIX, 37, 100, 60);
    check(peak(follow, sr, 200, 300) == 260, "follow");
    auto retuned = process(INS_PITCHFIX, 37, 100, 57, true);
    check(peak(retuned, sr, 200, 250) == 225, "tuning");
    process(INS_MOTH, 128, 100);
    for (int i = 0; i < sr; ++i) x[i] = .3 * s88m::sin(tau * i * 220 / sr);
    auto unity = process(INS_PITCHFIX, 31, 100);
    check(std::equal(unity.begin() + delay + sr / 10, unity.end(), x.begin() + sr / 10), "already in tune");
    x = voice(Noise, sr);
    auto noise = process(INS_PITCHFIX, 17, 100);
    check(std::equal(noise.begin() + delay, noise.end(), x.begin()), "unvoiced pass");
    EffectSpec fx;
    fx.ins.type = INS_PITCHFIX;
    fx.ins.mix = 0;
    auto in = makeTake(x.data(), x.size(), 1, sr);
    TakePtr clipboard;
    auto out = editTake(*in, AE_EFFECT, 0, sr, clipboard, 0, &fx);
    bool aligned = out && out->n == sr;
    for (int i = 0; i < sr && aligned; ++i) aligned = x[i] == out->at(i, 0);
    check(aligned, "printing delay");
}
void fixedTest() {
    const int rate = 48000, part = 65536;
    std::vector<float> x(3 * part);
    for (int i = 0; i < 3 * part; ++i) x[i] = .35 * s88m::sin(tau * i * 220 / rate);
    MediaStore media;
    Media m;
    m.take = makeTake(x.data(), x.size(), 1, rate);
    int id = media.add(m);
    auto song = std::make_unique<Song>();
    auto& tr = song->tracks[0];
    song->nTracks = 1;
    tr.mode = MODE_AUDIO;
    SungStore store;
    auto resolve = [&](const char* notes) {
        auto data = Json::parse(std::string("[{\"media\":1,\"sung\":{\"v\":1,\"notes\":[") + notes + "]}}]");
        clipsFromJson(tr, data);
        resolveAudio(*song, media, nullptr, &store);
        return tr.clips[0].take;
    };
    const char* one = R"({"a":3000,"b":60000,"was":57,"to":60})";
    const char* both = R"({"a":3000,"b":60000,"was":57,"to":60},{"a":140000,"b":170000,"was":57,"gain":-6})";
    auto raw = resolve(R"({"a":0,"b":50000,"was":57},{"a":-1,"b":1e80,"was":57,"to":3})");
    check(raw == m.take && store.bytes() == 0, "identity");
    auto a = resolve(one);
    check(a != raw && a->n == raw->n && store.bytes() == 8 * part, "fixed take size");
    check(a->parts[1] == raw->parts[1] && a->parts[2] == raw->parts[2], "shared parts");
    for (int i = 0; i < part; ++i)
        if (i < 3000 || i >= 60000) check(a->at(i, 0) == raw->at(i, 0), "unchanged samples");
    auto c = listen(*a);
    check(mag(c.points[100].semis - 60) < .04, "fixed pitch");
    auto b = resolve(both);
    check(b->parts[0] == a->parts[0] && b->parts[2] != raw->parts[2], "incremental");
    check(mag(b->at(150011, 0) - raw->at(150011, 0) * .501187f) < .0001f, "gain");
    check(resolve(one)->parts[2] == raw->parts[2], "undo");
    auto moved = resolve(R"({"a":3000,"b":60000,"was":57,"start":67000,"end":124000})");
    check(moved->at(10100, 0) == 0 && moved->at(74100, 0) == raw->at(10100, 0), "time move");
    check(moved->parts[2] == raw->parts[2], "time move leaves other parts alone");
    a = resolve(one);
    store.defer = true;
    auto playing = resolve(both);
    Json job = store.job();
    check(playing->parts[0] == a->parts[0] && job["parts"].size() == 1, "old until ready");
    auto fixed = store.make(*media.find(id), job);
    int ticket = job["ticket"].integer(0);
    check(store.accept(ticket, 2, fixed->parts[2].get(), part), "worker publish");
    check(resolve(both)->at(150011, 0) == b->at(150011, 0), "worker matches offline");
    resolve("");
    check(store.bytes() == 0 && !store.accept(ticket, 2, nullptr, 0), "release and stale reply");
    TakeWriter loop(rate, true);
    loop.add(*raw, 0, raw->n);
    auto packed = loop.done();
    media.items[id].take = packed;
    store.defer = false;
    auto corrected = resolve(one);
    check(store.bytes() == 8 * part && corrected->packed[1] == packed->packed[1] && !corrected->parts[1],
          "packed loop shares untouched parts");
    check(corrected->at(21000, 0) != packed->at(21000, 0), "packed loop plays correction");
}
} // namespace
int main() {
    fixedTest();
    insertTest();
    shiftTest(48000);
    puts("rate case live offline octave false missed notes chords");
    for (int rate : {44100, 48000, 96000})
        for (int i = 0; i <= TwoTones; ++i) earTest(i, rate);
    std::ifstream file("ui/recordings/to-the-river.mp3", std::ios::binary);
    if (file) {
        std::vector<uint8_t> data((std::istreambuf_iterator<char>(file)), {});
        int ch;
        double sr;
        std::vector<float> x;
        if (decodeAudioFile(data.data(), data.size(), x, ch, sr)) {
            auto c = listen(*makeTake(x.data(), x.size() / ch, ch, sr));
            printf("Speech: %zu notes, %zu marks\n", c.notes.size(), c.marks.size());
            check(!c.notes.empty(), "speech");
        }
    }
    return failures != 0;
}
