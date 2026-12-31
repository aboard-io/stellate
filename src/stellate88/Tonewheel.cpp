// The contacts belong to a key. Scanner, amplifier and motors belong to
// the console. A wheel shared by two keys starts at the same shaft angle.
#include "OrganConsole.h"
#include "Turning.h"
#include "Performer.h"
#include <algorithm>

namespace s88 {
namespace kind {
namespace {
using namespace wind;
// the gears: a wheel's turns for the shaft's 20 a second, C to B
constexpr double GEAR[] = {
    85./104, 71./82, 67./73, 105./108, 103./100, 84./77,
    74./64, 98./80, 96./74, 88./64, 67./46, 108./70
};
// wheel 1 is the C of 32.7 Hz; two teeth, doubling an octave; the top seven have 192
double wheelHz(int n) {
    const int i = n - 1;
    if (i >= 84) return 20 * 192 * GEAR[i - 84 + 5];
    return 20 * double(2 << (i / 12)) * GEAR[i % 12];
}
const int BARS[9] = { -12, 7, 0, 12, 19, 24, 28, 31, 36 }; // 16', 5 1/3', 8', 4', 2 2/3', 2', 1 3/5', 1 1/3', 1'
// registrations, the drawbars 0 to 8: a ballad's, jazz, a shout, gospel, all out
constexpr float SETS[5][9] = {
    { 0, 0, 8, 4, 0, 0, 0, 0, 0 },
    { 8, 8, 8, 0, 0, 0, 0, 0, 0 },
    { 8, 8, 8, 6, 4, 3, 2, 2, 2 },
    { 8, 6, 8, 8, 5, 6, 4, 5, 6 },
    { 8, 8, 8, 8, 8, 8, 8, 8, 8 }
};

struct Wheels {
    double ph[9], inc[9];
    float g[9], goal[9], wait[9];
    float close, release, slew, perc, decay, strike, amount, amountTo, out;
    bool held;
    int attack;
    int harmonic;
};
static_assert(sizeof(Wheels) <= stateBytes);

void control(Mem m, const Ctl& c, bool first) {
    auto& a = state<Wheels>(m);
    const Op& o = *c.op;
    const bool rock = o.construction == Op::Construction::Rock;
    const auto knob = [&](int i, float x) {
        return clip(rock && c.rack ? c.rack[i] * .01f : x, 0, 1);
    };
    const double sr = c.sr;
    int key = c.note;
    while (key < 36) key += 12;
    while (key > 96) key -= 12;
    const double bend = c.hz / (440 * s88m::exp2((c.note - 69) / 12.0));
    const float reg = knob(0, c.pos) * 4;
    const int r = std::min(3, int(reg));
    const float fraction = reg - float(r);
    const float percussion = knob(1, c.posY);
    Rng rng;
    rng.s = c.seed | 1;
    for (int i = 0; i < 9; ++i) {
        int n = key - 23 + BARS[i];
        while (n > 91) n -= 12;
        while (n < 1 || (n < 13 && i == 0)) n += 12;
        const double hz = wheelHz(n);
        const double f = hz * bend;
        a.inc[i] = f < sr * .45 ? f / sr : 0;
        const float bar = SETS[r][i] + (SETS[r+1][i] - SETS[r][i]) * fraction;
        // Fade the last contact into the percussion circuit. Also taper
        // the bottom of a drawbar instead of stepping from zero to -24 dB.
        float gain = float(s88m::exp2((bar - 8.) / 2) / (1 + f / 7000));
        if (i == 8) gain *= std::max(0.f, 1 - percussion * 8);
        a.goal[i] = a.inc[i] > 0 ? gain * std::min(1.f, bar) : 0;
        if (first) {
            const double turns = c.clock * hz;
            a.ph[i] = turns - std::floor(turns);
            a.wait[i] = float(sr * (.00018 * i + .0028 * rng.uni()));
        }
    }
    a.held = c.held;
    a.amountTo = 1.3f * percussion;
    if (!first) return;
    const auto rate = [sr](double seconds) {
        return float(1 - s88m::exp(-1 / (sr * seconds)));
    };
    const double soft = 1 - knob(2, o.damp / 100);
    a.attack = int(.015 * sr);
    a.close = rate(.000035 + .009 * soft * soft * soft * soft);
    a.release = rate(.0007 + .001 * rng.uni());
    a.slew = rate(.005);
    a.amount = a.amountTo;
    a.harmonic = o.cons >= 50 ? 4 : 3;
    a.perc = c.firstContact ? 1.f : 0.f;
    a.decay = 1 - rate(o.cons >= 25 && o.cons < 75 ? .28 : .10);
    a.out = .5f * (.88f + .12f * c.vel);
    // Registration trims include the scanner mix. Preserve the original
    // rock touch gain and the GM program's separately applied trim.
    a.out *= rock ? .93f * c.vel : o.cons >= 50 ? .76f : .825f;
}

void start(Mem m, const Ctl& c) { control(m, c, true); }
void block(Mem m, const Ctl& c) { control(m, c, false); }

float tick(Mem m, float pm) {
    auto& a = state<Wheels>(m);
    float x = 0;
    for (int i = 0; i < 9; ++i) {
        a.ph[i] += a.inc[i];
        if (a.ph[i] >= 1) a.ph[i] -= 1;
        if (a.wait[i] > 0) { --a.wait[i]; continue; }
        const float k = !a.held ? a.release : a.attack > 0 ? a.close : a.slew;
        const float goal = a.held ? a.goal[i] : 0;
        a.g[i] += (goal - a.g[i]) * k;
        if (a.g[i] < 1e-6f) continue;
        const float s = s88m::sin(2 * float(PI) * (float(a.ph[i]) + pm * .05f));
        x += a.g[i] * (s + .012f * s * s);
    }
    if (a.attack > 0) --a.attack;
    if (a.perc > 1e-4f) {
        a.amount += (a.amountTo - a.amount) * a.slew;
        a.strike += ((a.held ? 1.f : 0.f) - a.strike) * a.release;
        x += a.perc * a.amount * a.strike * s88m::sin(2 * float(PI) * float(a.ph[a.harmonic]));
        a.perc *= a.decay;
    }
    return x * a.out;
}
} // namespace
const Model TONEWHEEL = { "TONEWHEEL", start, block, tick };
} // namespace kind

namespace {
using namespace wind;
constexpr Line scanLine {0, 255}, hornLine {256, 511}, drumLine {768, 511};
double wrap(double x) { return x - std::floor(x); }
}

float OrganConsole::pressure(uint64_t now) const {
    if (pallets < 0 || now < changed) return 0;
    const float dt = float(double(now - changed) / sr);
    if (!pallets && dt > .8f) return 0;
    return Performer::chestDrop(unsigned(pallets), loss, dt);
}

void OrganConsole::load(int keys, uint64_t now) {
    if (keys == pallets) return;
    loss = pressure(now);
    changed = now;
    pallets = keys;
}

void OrganConsole::prepare(double rate, int block) {
    sr = rate;
    input.assign(size_t(block), {});
    air.resize(size_t(sr * .25));
    horn.rate = 1 - s88m::exp(-1 / (.45 * sr));
    drum.rate = 1 - s88m::exp(-1 / (1.8 * sr));
    slew = float(1 - s88m::exp(-1 / (.008 * sr)));
    supplyRate = float(1 - s88m::exp(-1 / (.045 * sr)));
    constexpr double times[] = {.0113, .0157, .0199, .0233};
    int total = 0;
    for (int i = 0; i < 4; ++i) {
        returnLength[i] = int(times[i] * sr);
        total += returnLength[i];
    }
    reflections.resize(size_t(total));
    clear();
}

void OrganConsole::clear() {
    pallets = -1;
    loss = 0;
    tail = echo = w = 0;
    target = -1;
    silenceSpeaker();
    std::fill(air.begin(), air.end(), 0.f);
    for (int i = 0; i < 4; ++i) { wall[i] = 0; tap[i] = 0; }
    cab.lowpass(5200, .6, sr);
    bass.lowpass(800, .5, sr);
    auto highpass = [&](wind::Biquad& filter, double hz, double q) {
        const double w0 = 2 * PI * hz / sr;
        const double c = s88m::cos(w0), a = s88m::sin(w0) / (2 * q);
        filter.set((1+c)/2, -1-c, (1+c)/2, 1+a, -2*c, 1-a);
    };
    highpass(treble, 800, .5);
    highpass(coupling, 58, .7071);
}

// Sum the geometric series of speeds. A locate crosses a whole interval
// of constant throttle in one operation, with exactly the playing inertia.
void OrganConsole::Motor::skip(double samples) {
    const double keep = s88m::pow(1 - rate, samples);
    phase = wrap(phase + samples * target + (speed - target) * (1 - rate) * (1 - keep) / rate);
    speed = target + (speed - target) * keep;
}

float OrganConsole::Motor::step() {
    speed += (target - speed) * rate;
    phase += speed;
    if (phase >= 1) phase -= 1;
    if (phase < 0) phase += 1;
    return float(phase);
}

void OrganConsole::speed(float z) {
    z = std::clamp(z, 0.f, 1.f);
    if (target == z) return;
    const double pedal = std::max(0., (z - .3) / .7);
    const double hz = z < .06f ? 0 : .7 + 6 * pedal * pedal * pedal;
    horn.target = hz / sr;
    drum.target = -.86 * horn.target;
    brake = std::min(1.f, z * 40);
    if (target < 0) {
        horn.phase = .1;
        drum.phase = scanner = 0;
        horn.speed = horn.target;
        drum.speed = drum.target;
        turn = brake;
        drive = driveTo;
        chorus = chorusTo;
    }
    target = z;
}

void OrganConsole::locate(Song& song, int track, int pg,
                          double beats, double outside, float& mod) {
    const Track& tr = song.tracks[size_t(track)];
    const double seconds = FreeFormEngine::beatsToSeconds(song, beats, outside);
    clear();
    const auto& p = tr.sound(pg);
    const Op* o = manual(tr, pg);
    if (!o) return;
    if (!tr.rotorMoves.empty()) mod = 0;
    settings(p, *o, 0, -1);
    const SongLane* throttle = nullptr;
    const float* dial = rock ? &p.rack[4] : &o->posZ;
    for (const auto& line : song.autos) {
        for (const auto& way : line.ways) {
            const auto& dest = way.to;
            if (dest.kind == LK_SOUND &&
                turnPlace(song, {dest.f, dest.a, dest.b, dest.c}) == dial)
                throttle = &line;
        }
    }
    // Replay the panel at its control interval. The first target is the
    // position of the dial before the first key, including a drawn lane.
    const auto automate = [&](double frame) {
        const double beat = FreeFormEngine::secondsToBeats(song, frame / sr, outside);
        const float h = throttle->height(song.loop[0] + beat * .25 + 1e-10);
        const float range = throttle->hi - throttle->lo;
        const float value = throttle->adds ? throttle->base + (h - .5f) * range
                                          : throttle->lo + h * range;
        const float z = rock ? .3f + .007f * value : value / 127;
        speed(z + mod);
    };
    if (throttle) {
        target = -1;
        automate(0);
    }
    double at = 0;
    auto coast = [&](double n) {
        horn.skip(n);
        drum.skip(n);
        turn += std::clamp(brake - turn, -float(n * 100 / sr), float(n * 100 / sr));
        at += n;
    };
    auto advance = [&](double time) {
        const double end = std::round(time * sr);
        if (!throttle) { coast(end - at); return; }
        while (at < end) {
            const double next = 16 * (std::floor(at / 16) + 1);
            automate(next);
            // Skip rests and constant steps in one go. Only a drawn
            // acceleration needs the intermediate throttle values.
            const double bar = song.loop[0] +
                FreeFormEngine::secondsToBeats(song, next / sr, outside) * .25;
            const auto& points = throttle->points;
            const auto after = std::upper_bound(points.begin(), points.end(), bar + 1e-10,
                [](double b, const SongLane::Point& q) { return b < q.bar; });
            double until = next;
            if (after == points.end()) until = end;
            else if (after == points.begin() || (after - 1)->curve == SongLane::STEP) {
                const double beat = (after->bar - song.loop[0]) * 4;
                const double frame = FreeFormEngine::beatsToSeconds(song, beat, outside) * sr;
                until = std::max(next, 16 * (std::ceil(frame / 16 - 1e-8) - 1));
            }
            coast(std::min(end, until) - at);
        }
    };
    for (const auto& point : tr.rotorMoves) {
        const double time = tr.timeBase == TB_BEATS
            ? FreeFormEngine::beatsToSeconds(song, point.first, outside) : point.first;
        if (time >= seconds) break;
        advance(time);
        mod = point.second;
        settings(p, *o, mod, -1);
    }
    advance(seconds);
    scanner = wrap(at * 6.9 / sr);
}

void OrganConsole::settings(const Patch& p, const Op& o, float mod, float lane) {
    rock = o.construction == Op::Construction::Rock;
    chorusTo = (rock ? p.rack[5] : o.breath) * .01f;
    driveTo = (rock ? p.rack[3] : o.snap) * .01f;
    const float z = rock ? p.rack[4] * .01f : o.posZ / 127;
    speed((rock ? .3f + .7f * z : z) + mod + (lane < 0 ? 0.f : (lane - 64) / 127));
}

// The dial sets grid voltage, independently of output level. Rock's
// input stage has more gain. Leave room for several simultaneous keys.
static float valve(float x, float push) {
    const float u = push * x;
    return x / std::sqrt(1 + u * u);
}

void OrganConsole::silenceSpeaker() {
    for (auto* filter : {&cab, &bass, &coupling, &treble})
        filter->z1 = filter->z2 = 0;
    previous = shaped = loadPower = 0;
    std::fill_n(delay, 2048, 0.f);
    std::fill_n(returnTap, 4, 0);
    std::fill(reflections.begin(), reflections.end(), 0.f);
}

void OrganConsole::speaker(float x, float& l, float& r) {
    using namespace wind;
    const float rate = float(sr);
    drive += slew * (driveTo - drive);
    chorus += slew * (chorusTo - chorus);
    // Scanner vibrato, then chorus. Centre the straight tap in the
    // sweep so the mixed setting doesn't comb out the upper manual.
    wr(delay, scanLine, w, x);
    const float centre = 3 + rate * .00009f;
    const float sweep = s88m::sin(2 * float(PI) * float(scanner));
    const float depth = std::min(1.f, 2 * chorus);
    const float wet = lagrange(delay, scanLine, w, centre + (centre - 3) * depth * sweep);
    const float dry = lagrange(delay, scanLine, w, centre);
    x = wet + std::max(0.f, chorus - .5f) * (dry - wet);
    scanner = wrap(scanner + 6.9 / sr);

    // Block DC and sub-bass before the shared nonlinearity. Evaluate
    // the valve at twice the rate and low-pass before decimation.
    x = coupling.run(x);
    const float push = drive * ((rock ? 1.9f : .4f) + drive);
    const float mid = valve(.5f * (previous + x), push);
    const float end = valve(x, push);
    previous = x;
    // A heavily loaded supply sags over tens of milliseconds. This
    // lets the first contacts through and avoids clipping each crest.
    loadPower += supplyRate * (x * x - loadPower);
    const float sag = 1 / (1 + .135f * loadPower);
    const float makeup = 1 + .52f * std::max(0.f, chorus - .5f);
    const float gain = ((rock ? .68f : .605f) + drive * (.18f - .22f * drive))
                     * makeup * sag;
    x = cab.run(.25f * gain * (shaped + 2 * mid + end));
    shaped = end;

    // Second-order Linkwitz-Riley. Invert the horn to sum flat
    // through 800 Hz, with equal mean propagation times.
    wr(delay, hornLine, w, -treble.run(x));
    wr(delay, drumLine, w, bass.run(x));
    const float h = 2 * float(PI) * horn.step();
    const float d = 2 * float(PI) * drum.step();
    const float ch = s88m::cos(h), sh = s88m::sin(h);
    const float cd = s88m::cos(d), sd = s88m::sin(d);
    const float step = 100 / rate;
    turn += std::clamp(brake - turn, -step, step);
    // Two microphones at +/-45 degrees. Approximate the centroid of
    // the direct and scattered arrivals, with a quarter of the horn's
    // 20 cm travel. The bass driver is fixed behind a turning baffle.
    const float samplesPerMetre = rate / 343;
    // Fade in the mean path from the stationary tap at the brake.
    const float mean = 3 + .05f * samplesPerMetre * turn;
    const float bottom = lagrange(delay, drumLine, w, mean);
    auto mic = [&](float side) {
        const float a = .70710678f * turn * (ch + side * sh);
        const float b = .70710678f * turn * (cd + side * sd);
        const float top = lagrange(delay, hornLine, w, mean - .05f * samplesPerMetre * a);
        return top * (1 + .20f * a) + bottom * (1 + .07f * b);
    };
    const float left = mic(-1), right = mic(1);

    // Short room return. Scatter the four arrivals with an orthogonal
    // reflection and lose about 5 dB on each trip.
    float* path[4];
    float sum = 0;
    int base = 0;
    for (int i = 0; i < 4; ++i) {
        path[i] = &reflections[size_t(base + returnTap[i])];
        if (++returnTap[i] >= returnLength[i]) returnTap[i] = 0;
        base += returnLength[i];
        sum += *path[i];
    }
    l += .27f * (left + .07f * (*path[0] + *path[2]));
    r += .27f * (right + .07f * (*path[1] + *path[3]));
    for (int i = 0; i < 4; ++i)
        *path[i] = (i & 1 ? right : left) + .56f * (*path[i] - .5f * sum);
    w = (w + 1) & 511;
}

// Four unequal paths, mixed by a lossless reflection before wall losses.
// Only pipes enter this return. Their direct sound keeps the normal strip.
void OrganConsole::church(float in, float& l, float& r) {
    constexpr double distance[] = {.0317, .0431, .0533, .0619};
    int pos[4], base = 0;
    float sum = 0;
    for (int i = 0; i < 4; ++i) {
        const int length = int(distance[i] * sr);
        pos[i] = base + tap[i];
        if (++tap[i] >= length) tap[i] = 0;
        base += length;
        wall[i] += .48f * (air[size_t(pos[i])] - wall[i]);
        sum += wall[i];
    }
    for (int i = 0; i < 4; ++i)
        air[size_t(pos[i])] = in + .72f * (wall[i] - .5f * sum);
    l += .105f * (wall[0] + wall[2]);
    r += .105f * (wall[1] + wall[3]);
}

bool OrganConsole::mix(float* left, float* right, int from, int to) {
    bool ringing = tail || echo;
    for (int i = from; i < to; ++i) {
        auto& f = input[size_t(i)];
        if (f.keys != 0) tail = int(.52 * sr);
        if (f.room != 0) echo = int(1.65 * sr);
        if (echo) {
            church(f.room, left[i], right[i]);
            if (--echo == 0) {
                for (float& v : wall) v = 0;
                std::fill(air.begin(), air.end(), 0.f);
            }
        }
        if (tail) {
            speaker(f.keys / .27f, left[i], right[i]);
            if (--tail == 0) silenceSpeaker();
        } else if (target >= 0) {
            horn.step();
            drum.step();
            scanner = wrap(scanner + 6.9 / sr);
            const float step = float(100 / sr);
            turn += std::clamp(brake - turn, -step, step);
        }
        f = {};
    }
    fed = false;
    return ringing || tail || echo;
}
} // namespace s88
