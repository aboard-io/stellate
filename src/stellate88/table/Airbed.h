// The airbed (ui/table/things/airbed). In C++ and not in SPL because its notes share one body of air: each valve is an
// instrument of the engine's own that runs on what the others have left, and SPL's voices cannot take from each other.
//
//   the reeds   FreeReed.cpp's accordion, whole: they speak later the lower and the softer they are blown
//   the horns   Brass.cpp's trombone, whole, and its trumpet over that. Nobody's lips are in them but the valve's own rubber ones, so they
//               go sharp when they are blown hard and flat as the air goes, and under a third of a kilopascal they say nothing
//
// The chest is worked out in litres and kilopascals. Air over what just fills it stretches it: STRETCH litres to a
// kilopascal. What goes out goes as the root of the pressure (Bernoulli). A suitcase on it is a body of the
// engine's (Bodies.h) that the pressure pushes up at its four corners, each by how deep it lies: it sinks, it bobs some three times a second, it leans
// where something lands on it, and while it sinks it holds the pressure up, as the weights on an organ's bellows do.
#pragma once
#include "World.h"
#include "../Bore.h"
#include "../Kinds.h"
#include "../Model.h"
#include <memory>
#include <vector>

namespace s88 {
namespace tabletop {

class Airbed : public Thing {
    using D = dials::airbed;
    static constexpr int VALVES = 6, MOST_IN = 3;          // the valves, and the marbles there is room for
    static constexpr float STRETCH = 3.5f, FULL = 60;      // litres a kilopascal, litres that just fill it
    static constexpr float SHEET = 0.05f, SAFE = 3.2f;     // kPa: what the empty bed weighs on itself, and where the valve gives
    static constexpr float CASE = 0.135f, SINK = 13;       // square metres of suitcase; centimetres down to the floor
    static constexpr float BAG = 6;                        // litres in the regulator
    static constexpr float TOP = 15, LONG = 48, NEAR = -31, FAR = 13; // cm: how high the bed is, and its edges along and across

    struct Body {
        float air = 0;                      // litres over what just fills it
        float kpa = 0, was = 0;             // its pressure now, and a step ago
        float sunk = 0;                     // the suitcase: cm down in its middle
        float up = 0, kg = 0; int calm = 0, fresh = 0;         // what pushed it up when it came to rest; what it weighs
        float bag = 0, foot = 0;            // litres in the regulator; the foot, 0 up, 1 down
        float slosh = 0, sloshV = 0;        // the air going to and fro in the tubes after a blow
        float taut = 0, wet = 0;            // as TAUT was a step ago; grams of water in the valves
        float puff = 0, hiss = 0;           // litres a second through the pump, and through the plug and the leak
        double beat = 0;                    // how far the marbles have rattled
        int marbles = 0, asked = 0, out = 0; // inside, as the dial had it, and steps until the next can leave
        int plug = 0, filling = 0, taps = 0, stuck = -1; // taps: how often a marble has struck; the first one's valve
        struct Valve { int note = -1, down = 0, horn = 0; uint32_t id = 0; long since = 0; float how = 0, open = 0, way = 0, before = 0; } v[VALVES];
        uint32_t many = 0;                  // notes so far
        int top[3] = { -1, -1, -1 };        // its two panels and the suitcase, as bodies
        float down[2] = {}, springy = -1;   // as they lie: come down, sunk; and how it bounces
        long last = -100000;                // when the newest was struck
    } b;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }

    void provision(double sr_) override {
        sr = sr_;
        voice.reset(new Voice[VALVES]);
        rush.bandpass(2300, 0.5, 1, sr);
        pin.bandpass(5600, 0.9, 1, sr);
        plastic.bandpass(1750, 6, 1, sr);
        slew = float(1 / (0.005 * sr));
        soft = float(1 - s88m::exp(-1 / (0.012 * sr)));
        reset();
    }
    void reset() override {
        if (voice) for (int i = 0; i < VALVES; ++i) { voice[i].on = false; voice[i].gain = 0; }
        for (wind::Biquad* q : { &rush, &pin, &plastic }) q->z1 = q->z2 = 0;
        gust = whine = ring = 0;
        b = {};
        grain = 1;
        heard = 0;
    }

    // ---- movement
    // at the top of every round it is as it was first blown up. The keys that are held are the player's, and stay held
    void begin(World& w) override {
        const Body had = b;
        b = {};
        b.many = had.many;
        b.taps = had.taps;
        // Only a held key survives a continuous boundary. Rebase the
        // ages once, even when that key lasts several rounds.
        for (int i = 0; i < VALVES; ++i) if (had.v[i].down) {
            b.v[i] = had.v[i];
            b.v[i].since -= had.last;
            b.last = 0;
        }
        b.taut = w.dial(D::TAUT);
        b.air = STRETCH * b.taut;
        b.bag = BAG;
        b.asked = b.marbles = int(w.dial(D::MARBLES));
        b.plug = w.dial(D::PLUG) > 0;
        b.foot = foot(w);
        const float kg = w.dial(D::LOAD);
        if (const float need = kg * 0.00981f / CASE; kg > LIGHT) { // it was blown up with the suitcase on, and that has come to rest
            if (need < b.taut) { b.sunk = EDGE * need / b.taut; b.air -= takes(b.sunk); }
            else b.sunk = std::min(SINK, EDGE + STRETCH * (need - b.taut) / (10 * CASE));
            if (need >= b.taut) b.air -= takes(EDGE);
        }
        b.kpa = b.was = pressure();
    }

    void step(World& w) override {
        const float dt = w.dt, taut = w.dial(D::TAUT), hold = w.dial(D::HOLD) * 0.01f;
        b.was = b.kpa;
        // blown harder, or let down a little, by whoever turned the dial
        b.air += STRETCH * (taut - b.taut);
        b.taut = taut;

        // the foot. It cannot push into what is hard already
        const float at = foot(w), push = std::max(0.f, at - b.foot) * w.dial(D::STROKE) / dt;
        // (and its flap shuts late: as the foot comes up, some of it comes back)
        const float back = std::max(0.f, b.foot - at) * w.dial(D::STROKE) / dt * 0.4f * (1 - hold) * std::min(1.f, b.kpa * 4);
        b.foot = at;
        const float straight = push * (1 - hold) * std::clamp((1.3f * taut - b.kpa) / (0.3f * taut), 0.f, 1.f);
        const float saved = std::min(push * hold, (BAG - b.bag) / dt);
        float in = straight;
        b.bag += saved * dt;
        b.puff = straight + saved;
        // the regulator lets in what is missing, for as long as it has any
        const float lack = std::min(std::clamp(30 * hold * (taut - b.kpa), 0.f, 14.f), b.bag / dt);
        b.bag -= lack * dt;
        in += lack - 4 * hold * std::max(0.f, b.kpa - 1.01f * taut); // (and what is too much it lets go, slowly)
        if (b.filling) { in += 28; if (b.kpa >= taut) b.filling = 0; }

        // what goes out: the notes, the leak, the plug
        const float root = std::sqrt(b.kpa), gulp = w.dial(D::GULP);
        marbles(w, root);
        float out = 0;
        if (w.crushed(w.self)) { in = b.bag = 0; out = 40; } // (burst)
        for (auto& v : b.v) {
            v.before = v.way;
            // (the room behind a reed has to fill before it speaks: the bigger, and the softer the bed, the longer)
            const float fills = 0.009f * s88m::exp2(std::max(0.f, float(60 - v.note)) / 14) / std::max(0.2f, root);
            v.open = v.down ? std::min(1.f, v.open + dt / fills) : std::max(0.f, v.open - dt / 0.045f);
            out += drinks(v) * gulp * v.open * root;
        }
        chatter(w, root);
        const float leak = w.dial(D::LEAK) * root, plug = b.plug ? 9 * root : 0;
        b.hiss += (leak + plug - b.hiss) * std::min(1.f, dt * 60);
        const float safe = b.kpa > SAFE ? 40 * (b.kpa - SAFE) : 0;
        b.air = std::max(-FULL, b.air + (in - out - leak - plug - safe - back) * dt);
        if (b.wet > 0) b.wet = std::max(0.f, b.wet - 6 * out * dt - 0.02f * dt);

        suitcase(w, dt);
        // the air goes to and fro in the tubes for a second after a blow
        b.sloshV -= (900 * b.slosh + 7 * b.sloshV) * dt;
        b.slosh += b.sloshV * dt;
        if (std::fabs(b.slosh) + std::fabs(b.sloshV) < 1e-5f) b.slosh = b.sloshV = 0;
        b.kpa = std::max(0.f, pressure() * (1 + b.slosh));
        tops(w);
    }

    // ---- the five questions
    void knocked(World& w, float how) override { b.sloshV += 9 * how; if (b.top[2] >= 0) w.bodies->push(b.top[2], { 0, 0, -25 * how * w.bodies->of(b.top[2]).grams }, w.bodies->of(b.top[2]).is.at); }
    void wetted(World&, float grams) override { b.wet = std::min(60.f, b.wet + std::max(0.f, grams)); }
    // out of the plug comes a jet: as fast as the pressure drives it at the hole, slower as it widens
    Vec blows(World& w, Vec p) const override {
        if (!b.plug || b.kpa < 0.02f) return {};
        const float c = s88m::cos(w.me().turn), s = s88m::sin(w.me().turn);
        const float along = p.y * c - p.x * s - LONG, side = p.x * c + p.y * s - PLUG_AT, up = p.z - PLUG_HIGH - 0.2f * along;
        if (along < 1) return {};
        const float broad = 0.8f + 0.12f * along, off = (side * side + up * up) / (broad * broad);
        if (off > 5) return {};
        const float u = 4000 * std::sqrt(b.kpa) * std::min(1.f, 10 / along) * s88m::exp(-off);
        return { -s * u, c * u, 0.2f * u };
    }
    // what falls on it bounces as high as the bed is hard, rolls down to where the suitcase is, and may find the filling valve
    void builds(World& w) override {
        for (int i = 0; i < 2; ++i) { b.top[i] = w.bodies->put(w, forms::airbed::LIST[i], lies(w, i), Held::LED); w.bodies->faces(b.top[i]); }
        if (w.dial(D::LOAD) >= LIGHT) packed(w);
        b.springy = -1;
    }
    void packed(World& w) { // the suitcase is put there, as deep as it lies by now
        if ((b.top[2] = w.bodies->put(w, forms::airbed::LIST[2], lies(w, 2))) < 0) return;
        b.fresh = 1; w.bodies->faces(b.top[2]); w.bodies->drags(b.top[2], 0, 0.1f); w.bodies->weighs(b.top[2], b.kg = 1000 * w.dial(D::LOAD));
    }
    bool met(World& w, const Strike& s) override { // (the floor, through the bed)
        if (s.body == b.top[2] && s.slot < 0 && s.other < 0 && !s.rub && s.speed > 12) w.knock(std::min(0.5f, s.grams * s.speed * 1e-3f / 3000));
        return false;
    }
    bool fills(const World& w, const Loose& q) const { // (the valve is open, and as wide as three fingers)
        const Vec p = w.me().local(q.at);
        return q.r < 1.3f && b.marbles < MOST_IN && (p.x - FILL_X) * (p.x - FILL_X) + (p.y - FILL_Y) * (p.y - FILL_Y) < 9 && p.z < TOP + 1.5f + q.r + 1 && p.z > TOP - low() - 5;
    }
    bool meets(World& w, Loose& q) override {
        if (q.v.z < 0 && fills(w, q)) { ++b.marbles; q.on = 0; return true; }
        b.sloshV += std::min(3.f, q.grams * std::max(0.f, -q.v.z) * 2e-5f);
        return false;
    }

    // ---- played: notes struck together are a chord. A later one takes over, or joins them if they pile up
    void key(World& w, int note, float how) override {
        if (w.now - b.last > long(0.03f / w.dt) && w.dial(D::JOIN) <= 0) for (auto& v : b.v) v.down = 0;
        b.last = w.now;
        static constexpr int HOME[VALVES] = { 38, 45, 52, 59, 66, 73 }; // (the big valves have the low notes)
        int best = 0;
        float least = 1e9f;
        for (int i = 0; i < VALVES; ++i) {
            const auto& v = b.v[i];
            float bad = float(std::abs(note - HOME[i]));
            if (v.down) bad += v.note == note ? -1000.f : 1000 - 1e-3f * float(w.now - v.since);
            else if (v.open > 0) bad += 200;
            if (bad < least) { least = bad; best = i; }
        }
        auto& v = b.v[best];
        const int kind = int(w.dial(D::VOICE));
        v.note = std::clamp(note, 12, 108); v.how = std::clamp(how, 0.f, 1.f); v.down = 1; v.since = w.now; v.id = ++b.many;
        v.horn = kind == 2 || (kind == 1 && note < 57);
    }
    void held(World&, bool down) override { if (!down) for (auto& v : b.v) v.down = 0; }

    // ---- sound
    void play(World& w, const Sound&, Sound& out, int n) override {
        float *L = out.l[0], *R = out.r[0];
        std::fill_n(L, n, 0.f);
        std::fill_n(R, n, 0.f);
        for (int i = 0; i < VALVES; ++i) one(w, i, L, R, n);
        noises(w, L, R, n);
    }
    bool quiet() const override {
        if (gust > 1e-6f || whine > 1e-6f || ring > 1e-6f || b.taps != heard) return false;
        for (int i = 0; i < VALVES; ++i) if (b.v[i].open > 0 || (voice && voice[i].on)) return false;
        return true;
    }
    int tell(float* t) const override {
        t[0] = b.kpa; t[1] = low(); t[2] = b.sunk; t[3] = b.foot; t[4] = b.bag / BAG;
        t[5] = float(b.marbles) + 0.1f * float(b.stuck + 1);
        for (int i = 0; i < VALVES; ++i) t[6 + i] = b.v[i].way * std::min(1.f, b.kpa);
        return 6 + VALVES;
    }

private:
    static constexpr float LIGHT = 0.3f, EDGE = 2;                  // kg that are nothing; cm it sinks before all of it presses
    static constexpr float CASE_X = -9, CASE_Y = -13;               // where the suitcase lies, from the middle, as the look has it
    static constexpr float FILL_X = -9, FILL_Y = 20;                // the filling valve, on top
    static constexpr float PLUG_AT = -9, PLUG_HIGH = 6;             // and the plug, at the far end

    // litres of the bed that the suitcase takes up, sunk so far. It presses with more of itself as it goes in
    static float takes(float cm) { return 10 * CASE * (cm < EDGE ? cm * cm / (2 * EDGE) : cm - EDGE / 2); }
    float pressure() const { return std::max(b.air > -FULL ? SHEET : 0.f, (b.air + takes(b.sunk)) / STRETCH); }
    // how far the top has come down for want of air, cm
    float low() const { return std::max(0.f, -b.air) * ((TOP - 2) / FULL); }
    // litres a second at one kilopascal
    static float drinks(const Body::Valve& v) { return (v.horn ? 0.26f : 0.12f) * s88m::exp2(float(60 - v.note) / 24) * (0.6f + 0.6f * v.how); }

    // down in the first half of its time and up in the next third. It rests a moment before it comes down again
    static float foot(const World& w) {
        static constexpr float EVERY[] = { 0, 16, 8, 4, 2 };
        const float every = EVERY[std::clamp(int(w.dial(D::PUMP)), 0, 4)];
        if (every <= 0) return 0;
        const float f = float(std::fmod(w.pos16, double(every))) / every;
        return f < 0.45f ? round(f / 0.45f) : f < 0.85f ? round((0.85f - f) / 0.4f) : 0;
    }
    static float round(float u) { return u * u * (3 - 2 * u); }

    void suitcase(World& w, float dt) {
        const float kg = w.dial(D::LOAD);
        if (kg < LIGHT) { b.sunk = std::max(0.f, b.sunk - 40 * dt); return; }
        const int n = b.top[2];
        if (!w.bodies->there(n)) return;
        const Moving& m = w.bodies->of(n);
        const float c = s88m::cos(w.me().turn), t = s88m::sin(w.me().turn), most = pressure() * CASE * 0.25f * 1e8f;  // dyn, for a quarter of it
        const float loss = 50 * std::sqrt(kg * CASE * CASE * 1e6f / STRETCH);                                          // (a tenth of what would stop it bobbing: dyn for a cm a second, a quarter of it)
        const float secs = dt + (b.kg > 0 && b.fresh ? float(w.bodies->ahead(w)) : 0.f); b.fresh = 0; // (just put there, it has fallen for so long already)
        const Vec home = w.me().place({ CASE_X + 1.6f, CASE_Y, 0 });
        Vec push, about_; float up = 0, sunk = 0;
        for (int i = 0; i < 4; ++i) {
            const Vec corner { i & 1 ? 14.f : -14.f, i & 2 ? 15.f : -15.f, 0 }, arm = along(m.is.turn, corner), at = m.is.at + arm, v = m.v + cross(m.spin, arm);
            const float deep = TOP - at.z; sunk += 0.25f * deep;
            if (deep <= 0) continue;
            const float hold = std::min(1.f, deep / EDGE);
            // (the rubber holds it where it lies: it gives a little to a side, and swings back)
            const Vec off = at - home - Vec { corner.x * c - corner.y * t, corner.x * t + corner.y * c, 0 };
            const Vec f { (-60 * off.x - 4 * v.x) * hold * m.grams, (-60 * off.y - 4 * v.y) * hold * m.grams, std::max(0.f, most * hold - loss * hold * v.z) };
            push = push + f; about_ = about_ + cross(arm, f); up += f.z;
        }
        b.sunk = std::clamp(sunk, 0.f, SINK);
        if (b.kg != 1000 * kg) { b.calm = 0; w.bodies->weighs(n, b.kg = 1000 * kg); }
        // (at rest the engine puts it to sleep, and it costs nothing until the air or somebody moves it)
        if (!m.awake) {
            if (!b.calm) { b.calm = 1; b.up = up; }
            if (std::fabs(up - b.up) < 0.001f * m.grams * 981) return;
        }
        b.calm = 0;
        w.bodies->push(n, push * secs, m.is.at, about_ * secs);
    }

    // in, out by the plug, and put back
    void marbles(World& w, float root) {
        const int asked = int(w.dial(D::MARBLES)), plug = w.dial(D::PLUG) > 0;
        if (b.plug && !plug) b.filling = 1;
        b.plug = plug;
        Loose q;
        for (; asked > b.asked; ++b.asked) b.marbles = std::min(MOST_IN, b.marbles + 1);
        for (; asked < b.asked; --b.asked) if (b.marbles > 0) --b.marbles; else w.takeBack(q);
        if (b.out > 0) { --b.out; return; }
        if (plug && b.marbles > 0 && root > 0.2f) {
            // Clear the lip of the plug. It turns the jet upwards so a
            // marble can fly over a raised edge without going through it.
            const float c = s88m::cos(w.me().turn), s = s88m::sin(w.me().turn);
            const float y = LONG + 3, speed = 1.06f * (40 + 150 * root);
            const float u = 0.6f * speed, aside = 16 * w.drift(5, b.marbles * 1.7);
            q.at = { w.me().x + PLUG_AT * c - y * s, w.me().y + PLUG_AT * s + y * c, PLUG_HIGH };
            q.v = { -u * s + aside * c, u * c + aside * s, 0.8f * speed };
            q.r = 0.8f; q.grams = 5.4f; q.bounce = 0.55f; q.drag = 0.02f;
            if (w.letGo(q)) { --b.marbles; ++b.taps; }
            b.out = int(0.18f / w.dt);
        } else if (!plug && b.marbles < b.asked && w.takeBack(q)) { ++b.marbles; ++b.taps; b.out = int(0.15f / w.dt); }
    }

    // each marble is drawn to the valve that drinks most, shuts it, and is let go as the pull stops: the pea in a whistle.
    // Water does the same to all of them, less evenly
    void chatter(World& w, float root) {
        bool taken[VALVES] = {};
        b.stuck = -1;
        for (auto& v : b.v) v.way = v.open;
        const double was = b.beat;
        bool any = false;
        for (int m = 0; m < b.marbles; ++m) {
            int to = -1;
            float most = 0.02f;
            for (int i = 0; i < VALVES; ++i) if (const float q = drinks(b.v[i]) * b.v[i].open; !taken[i] && b.v[i].down && q > most) { most = q; to = i; }
            if (to < 0 || root < 0.2f) break;
            taken[to] = any = true;
            if (m == 0) b.stuck = to;
            const double at = was * (1 + 0.23 * m) + 0.37 * m;
            const float f = float(at - std::floor(at)), shut = f < 0.42f ? round(std::min(1.f, 3 * std::min(f, 0.42f - f) / 0.42f)) : 0;
            b.v[to].way *= 1 - 0.92f * shut;
        }
        if (any) {
            b.beat += double(w.dt) * (7 + 8 * root) * (1 + 0.18 * w.drift(31, double(w.now) * double(w.dt) * 5));
            if (std::floor(b.beat) > std::floor(was)) ++b.taps;
        }
        if (b.wet > 0.01f) for (int i = 0; i < VALVES; ++i)
            b.v[i].way *= 1 - std::min(0.85f, b.wet * 0.04f) * (0.5f + 0.5f * w.drift(200 + 64 * uint32_t(i), double(w.now) * double(w.dt) * (17 + i)));
    }

    // ---- its top, as it lies by now: 0 and 1 the panels from its ends down to the suitcase, 2 the suitcase
    Pose lies(const World& w, int i) const {
        const float high = TOP - low(), sag = std::clamp(b.sunk - low(), 0.f, high - 1);
        const Turn way = about({ 0, 0, 1 }, w.me().turn);
        if (i == 2) return { w.me().place({ CASE_X + 1.6f, CASE_Y, TOP - b.sunk }), way };
        const float tip = sag / (i ? LONG + CASE_Y : LONG - CASE_Y);
        return { w.me().place({ 0, i ? -LONG : LONG, high }), after(way, about({ 1, 0, 0 }, i ? -tip : tip)) };
    }
    void tops(World& w) {
        if (const bool has = b.top[2] >= 0; has != (w.dial(D::LOAD) >= LIGHT)) {
            if (has) { w.bodies->take(b.top[2]); b.top[2] = -1; }
            else packed(w);
        }
        if (std::fabs(low() - b.down[0]) + std::fabs(b.sunk - b.down[1]) > 0.002f) {
            b.down[0] = low(); b.down[1] = b.sunk;
            for (int i = 0; i < 2; ++i) if (b.top[i] >= 0) w.bodies->lead(b.top[i], lies(w, i));
        }
        if (const float spring = 0.3f + 0.45f * std::min(1.f, b.kpa); std::fabs(spring - b.springy) > 0.01f) {
            b.springy = spring;
            for (int i = 0; i < 2; ++i) if (b.top[i] >= 0) w.bodies->drags(b.top[i], 0, spring);
        }
        for (Loose& q : w.loose) if (q.on && q.v.z < 5 && fills(w, q)) { ++b.marbles; q.on = 0; w.bodies->take(q.body); }
    }

    // ---- sound: a valve, and what is in it
    struct Voice {
        alignas(16) unsigned char state[kind::stateBytes];
        float string[kind::memLen];
        const kind::Model* model = nullptr;
        uint32_t id = 0;
        bool on = false, fresh = false;
        int note = 60, horn = 0;
        float gain = 0, how = 0;
        Op op;
        kind::Mem mem() { return { string, state }; }
    };
    std::unique_ptr<Voice[]> voice;
    double sr = 48000;
    wind::Biquad rush, pin, plastic;
    float slew = 0.005f, soft = 0.01f, gust = 0, whine = 0, ring = 0;
    int heard = 0;
    uint32_t grain = 1;

    void told(World& w, Voice& o, const Body::Valve& v, bool first) {
        const float p = std::max(0.f, b.kpa), out = w.dial(D::BEND) * (1 - p / std::max(0.05f, b.taut));
        const float in = p * (v.id == o.id ? v.open : 0.f); // (what has come through to it by now)
        // a free reed goes flat when it is blown hard, and sharp as the air goes; rubber lips go slack. Cents
        const float cents = std::clamp(o.horn ? -26 * out : 16 * out, -220.f, 220.f);
        kind::Ctl c;
        c.op = &o.op;
        c.sr = sr; c.note = o.note; c.wave = o.op.wave; c.n = first ? 0 : 4 * STEP;
        c.key = 440 * s88m::exp2(double(o.note - 69) / 12);
        c.hz = c.key * s88m::exp2(double(cents) / 1200);
        c.pos = std::min(1.f, o.horn ? 0.85f * std::sqrt(in) : 0.72f * std::max(0.f, in - 0.03f));
        c.posY = 0.5f;
        c.posZ = o.horn ? 0.f : 0.82f; // (a reed's second bank, a little of it)
        c.vel = 0.5f + 0.4f * o.how;
        c.held = v.id == o.id && v.down;
        c.seed = 77u + uint32_t(&o - voice.get()) * 31u;
        if (first) o.model->start(o.mem(), c); else o.model->block(o.mem(), c);
    }
    void one(World& w, int i, float* L, float* R, int n) {
        const auto& v = b.v[i];
        Voice& o = voice[i];
        const bool mine = o.on && o.id == v.id && o.note == v.note;
        if (!mine && v.open > 0 && o.gain <= 0 && w.into == 0) {
            std::fill_n(o.state, size_t(kind::stateBytes), uint8_t(0));
            std::fill_n(o.string, size_t(kind::memLen), 0.f);
            o.on = o.fresh = true; o.id = v.id; o.note = v.note; o.horn = v.horn; o.how = v.how;
            const bool low = v.note < 77; // (a slide follows the air down. The trumpet's bore would not, so it has only what is over the trombone)
            o.model = !v.horn ? &kind::AIRBED_REED : low ? &kind::BRASS_TROMBONE : &kind::BRASS_TRUMPET;
            o.op.type = v.horn ? OP_BRASS : OP_PHYS;
            o.op.wave = v.horn ? (low ? 2 : 0) : 13;
            o.op.env = Env(12, 100, 100, 60);
            o.op.cons = 55; o.op.breath = 0; o.op.snap = 0;
            told(w, o, v, true);
        } else if (o.on && w.into == 0 && (w.now & 3) == (i & 3)) told(w, o, v, false);
        if (!o.on) return;
        const bool same = o.id == v.id && o.note == v.note;
        const float level = o.horn ? 1.1f : 0.42f, left = 0.8f - 0.09f * float(i), right = 0.35f + 0.09f * float(i);
        const kind::Mem m = o.mem();
        for (int k = 0; k < n; ++k) {
            const float way = same ? v.before + (v.way - v.before) * (float(w.into + k + 1) * (1.f / STEP)) : 0.f;
            o.gain += std::clamp(way - o.gain, -slew, slew);
            const float y = o.model->tick(m, 0) * o.gain * level;
            L[k] += y * left;
            R[k] += y * right;
        }
        if (o.gain <= 0 && (!same || v.open <= 0)) { o.on = false; o.gain = 0; }
    }
    // the pump and the plug rush, the leak whines, a marble clacks on the plastic
    void noises(World& w, float* L, float* R, int n) {
        const float loud = w.dial(D::NOISE) * 0.01f, wide = b.plug ? 1.f : 0.f;
        const float to = loud * (0.05f * b.puff + 0.09f * b.hiss * wide), thin = loud * 0.09f * std::max(0.f, b.hiss - 0.004f) * (1 - wide);
        if (b.taps != heard) { heard = b.taps; ring = loud; plastic.z1 += 0.12f * loud; }
        for (int k = 0; k < n; ++k) {
            if (to < 1e-6f && gust < 1e-6f) gust = 0;
            if (thin < 1e-6f && whine < 1e-6f) whine = 0;
            if (gust <= 0 && whine <= 0 && to <= 0 && thin <= 0 && ring <= 0) return;
            gust += (to - gust) * soft;
            whine += (thin - whine) * soft;
            ring *= 0.9985f;
            const float x = w.some(++grain) * 2 - 1;
            const float y = rush.run(x) * gust + pin.run(x) * whine + (ring > 0 ? plastic.run(0) : 0);
            L[k] += y;
            R[k] += y;
            if (ring < 1e-6f) { ring = 0; plastic.z1 = plastic.z2 = 0; }
        }
    }
};

} // namespace tabletop
} // namespace s88
