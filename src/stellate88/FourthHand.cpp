// THE FOURTH HAND (docs/FOURTH-HAND.md): the machine in an insert. The movement goes a step at a time just ahead of the sound,
// and each thing that happens is heard on its own sample.
#include "FourthHand.h"
#include "FxPack.h"
#include "Insert.h"
#include "Json.h"
#include "fourth/Steel.h"
#include "fourth/Train.h"

namespace s88 {
namespace fourth {

static std::atomic<uint32_t> serials { 0 };

std::shared_ptr<const Spec> read(const std::string& text) {
    bool ok = false;
    const Json all = Json::parse(text, &ok), none = Json::object(), &j = ok && all.isObject() ? all : none;
    const auto real = [](const Json& v, double rest, double lo, double hi) {
        const double x = v.num(rest);
        return std::isfinite(x) ? std::clamp(x, lo, hi) : rest;
    };
    const auto n = [&](const Json& o, const char* key, double rest, double lo, double hi) { return real(o[key], rest, lo, hi); };
    const auto list = [](const Json& o) -> Json::Array { return o.isArray() ? o.items() : Json::Array {}; };
    const auto turn = [](double v) { v -= std::floor(v); return v < 1 ? float(v) : 0.f; };
    auto s = std::make_shared<Spec>();
    s->serial = ++serials;
    Works& w = s->works;
    // the arbors, each by the gears on it; what else it carries weighs too
    w.arbors = 0;
    for (const Json& a : list(j["arbors"])) {
        if (w.arbors == ARBORS) break;
        double g = 0;
        for (const Json& t : list(a)) g += gearWeighs(int(real(t, 16, 6, 96)));
        w.weighs[w.arbors++] = float(std::max(g, gearWeighs(8)));
    }
    if (!w.arbors) { w.arbors = 1; w.weighs[0] = float(gearWeighs(16)); }
    const auto arbor = [&](const Json& v) { const int a = int(real(v, -1, -1, ARBORS)); return a < w.arbors ? a : -1; };
    const auto more = [&](int a, double g) { if (a >= 0) w.weighs[a] += float(g); };
    bool driven[ARBORS] = { true };
    for (const Json& q : list(j["links"])) {
        if (w.links == ARBORS || !q.isArray()) continue;
        const std::string kind = q[size_t(0)].str("");
        Link l;
        l.a = int8_t(arbor(q[size_t(1)]));
        l.to = int8_t(arbor(q[size_t(kind == "adder" ? 3 : 2)]));
        if (kind == "adder") {
            l.kind = ADDER;
            l.b = int8_t(arbor(q[size_t(2)]));
            l.ka = float(real(q[size_t(4)], 0.5, -1, 1));
            l.kb = float(real(q[size_t(5)], 0.5, -1, 1));
            if (l.b >= l.to) l.b = -1;
        } else if (kind == "cross") {
            l.kind = CROSS;
            l.slots = uint8_t(real(q[size_t(3)], 4, 3, 8));
            l.when = turn(real(q[size_t(4)], 0, -8, 8));
        } else {
            l.kind = kind == "chain" ? CHAIN : TEETH;
            l.ra = float(real(q[size_t(3)], 8, 3, 48));
            l.rb = float(real(q[size_t(4)], 8, 3, 48));
        }
        if (l.a < 0 || l.to < 0 || l.a >= l.to || driven[l.to]) continue; // (what drives comes before what is driven, and is one)
        driven[l.to] = true;
        w.link[w.links++] = l;
    }
    for (const Json& d : list(j["discs"])) {
        if (s->discs == DISCS) break;
        const int q = s->discs++;
        Disc& to = w.disc[q];
        to.arbor = arbor(d["arbor"]);
        more(to.arbor, 0.004);
        const Json::Array notes = list(d["notes"]);
        for (int i = 0; i < TONGUES; ++i) s->note[q][i] = float(size_t(i) < notes.size() ? real(notes[size_t(i)], 60 + i, 0, 135) : 60 + i);
        for (const Json& p : list(d["pins"])) {
            if (to.pins == PINS) break;
            if (!p.isArray()) continue;
            Pin& pin = to.pin[to.pins];
            pin.id = int16_t(to.pins++);
            pin.turn = turn(real(p[size_t(0)], 0, -1e6, 1e6));
            pin.high = float(real(p[size_t(1)], 0.2, 0.04, 0.4));
            pin.lane = int16_t(real(p[size_t(2)], 12, 0, TONGUES - 1));
        }
        std::sort(to.pin, to.pin + to.pins, [](const Pin& a, const Pin& b) { return a.turn != b.turn ? a.turn < b.turn : a.id < b.id; });
    }
    if (!s->discs) { s->discs = 1; for (int i = 0; i < TONGUES; ++i) s->note[0][i] = float(60 + i); }
    int cams = 0;
    for (const Json& c : list(j["cams"])) {
        if (cams == CAMS) break;
        Cam& to = w.cam[cams];
        auto& on = s->anvil[cams++];
        to.arbor = arbor(c["arbor"]);
        more(to.arbor, 0.004);
        to.spring = float(n(c, "spring", 100, 0, 150) / 100);
        for (const Json& p : list(c["falls"])) {
            if (to.falls == FALLS) break;
            Fall& f = to.fall[to.falls];
            f.id = int16_t(to.falls++);
            f.turn = turn(real(p[size_t(0)], 0, -1e6, 1e6));
            f.high = float(real(p[size_t(1)], 0.2, 0.04, 0.4));
        }
        std::sort(to.fall, to.fall + to.falls, [](const Fall& a, const Fall& b) { return a.turn != b.turn ? a.turn < b.turn : a.id < b.id; });
        const std::string what = c["what"].str("");
        on.what = what == "bell" ? Spec::BELL : what == "block" ? Spec::BLOCK : Spec::SKIN;
        on.hz = float(n(c, "hz", 62, 30, 4000));
        on.pad = float(n(c, "pad", 20, 0, 100) / 100);
    }
    const Json &snail = j["snail"], &comb = j["comb"], &drive = j["drive"];
    if (snail.isObject()) {
        w.snail.arbor = arbor(snail["arbor"]);
        more(w.snail.arbor, 0.004);
        w.snail.start = turn(n(snail, "start", 0, -8, 8));
        for (const Json& v : list(snail["stairs"])) if (w.snail.stairs < STAIRS) w.snail.stair[w.snail.stairs++] = int8_t(real(v, 0, -12, 12));
    }
    w.gap = n(comb, "gap", 0.04, 0, 0.3);
    w.stiff = n(comb, "stiff", 2, 0.5, 20);
    w.clamped = comb["held"].num(0) != 0;
    const double heavy = n(drive, "fly", 50, 0, 100) / 100;
    w.fly = 30 * s88m::pow(6. / 30, heavy); // (heavier is slower: 30 to 6 rad/s)
    w.wheel = 0.0005 * s88m::pow(40., heavy);
    w.late = beatError(n(drive, "error", 0, 0, 190));
    w.pull = n(drive, "weight", 1.6, 0.2, 4);
    w.plan();
    s->felt = float(n(j, "felt", 0, 0, 100) / 100);
    s->board = float(n(j, "board", 50, 0, 100) / 100);
    s->level = float(n(j, "level", 80, 0, 100) / 80);
    return s;
}

// one train and another: only their pins, steps and settings may differ, and the wheels can go on turning
static bool alike(const Works& a, const Works& b) {
    if (a.arbors != b.arbors || a.links != b.links || a.snail.arbor != b.snail.arbor) return false;
    for (int i = 0; i < a.links; ++i) {
        const Link &x = a.link[i], &y = b.link[i];
        if (x.kind != y.kind || x.a != y.a || x.b != y.b || x.to != y.to || x.slots != y.slots || x.ra != y.ra || x.rb != y.rb || x.when != y.when || x.ka != y.ka || x.kb != y.kb) return false;
    }
    for (int q = 0; q < DISCS; ++q) if (a.disc[q].arbor != b.disc[q].arbor) return false;
    for (int c = 0; c < CAMS; ++c) if (a.cam[c].arbor != b.cam[c].arbor) return false;
    return true;
}

struct Unit::State {
    static constexpr int FILM = 32;      // frames kept for the picture: two releases of them
    double sr = 48000;
    uint32_t serial = 0;                 // the last Spec that was looked at
    Works works;                         // the movement that goes, the song's own copy
    Train train;
    Frame film[FILM];
    Event past[Report::EVENTS];          // what was heard last
    int pasts = 0;
    double expect = -1, pos = 0, open = 0, roam = 0;
    bool ran = false, gate = false, fresh = true, lost = true, begun = false; // lost: the train was not kept up while nobody was at the crank
    Hand hand;                           // a finger: where it is, and (goal) where it goes
    double goal = 0, held = 0;
    float key[DISCS][TONGUES] = {}, felt = -1; // what the steel and the anvils were made for
    int combs = 0;
    struct Anvil { int what = -1; float hz = -1, pad = -1; Skin skin; Struck struck; } anvil[CAMS];
    float lastBoard = 0, stop = 0.99f, fall = 0.9997f, lend = SYMPATHY;
    Tongue steel[DISCS][TONGUES];
    Board board;
    float level = 1, wood = 0.5f, sum = 0;
    int idle = 0;
    Unit::Hit hit[Unit::HITS];           // this block's, for a rack's cords
    int hits = 0, acts = -1;             // acts: the sample that act() is at, or -1, where it goes over what has been

    // ---- its settings
    void rate(double to) {
        sr = to;
        for (auto& row : steel) for (Tongue& t : row) t = Tongue {};
        board = Board {};
        for (Anvil& a : anvil) a = Anvil {};
        felt = -1;
        halt();
    }
    void halt() {
        hush();
        ran = gate = begun = false;
        fresh = lost = true;
        open = 0;
        expect = -1;
        idle = 0;
        sum = 0;
        pasts = 0;
        hand.arbor = -1;
    }
    void hush() {
        for (auto& row : steel) for (Tongue& t : row) t.still();
        for (Anvil& a : anvil) { a.skin.still(); a.struck.still(); }
        for (Mode& m : board.mode) m.re = m.im = 0;
        lastBoard = 0;
    }
    void take(const Spec& s, const FxCtx& c) {
        if (fresh) {
            board.make(sr);
            level = s.level;
            wood = s.board;
            stop = s88m::exp(float(-1 / (0.0035 * sr)));
            fall = s88m::exp(float(-1 / (0.0694 * sr)));
            fresh = false;
        }
        bool other = s.felt != felt || s.discs != combs;
        for (int q = 0; q < s.discs; ++q) for (int i = 0; i < TONGUES; ++i) {
            const float note = s.note[q][i];
            const int near = std::clamp(int(std::floor(note + 0.5f)), 0, 127);
            const float k = c.tune && std::isfinite(c.tune[near]) ? c.tune[near] + (note - float(near)) : note;
            other |= k != key[q][i];
            key[q][i] = k;
        }
        if (other) {
            felt = s.felt;
            combs = s.discs;
            for (int q = 0; q < combs; ++q) for (int i = 0; i < TONGUES; ++i) {
                Tongue& t = steel[q][i];
                // (two combs cut from one plate are never quite alike)
                t.make(440 * s88m::exp2((key[q][i] - 69 + 0.022f * float(q)) / 12), 1 - float(i) / (TONGUES - 1), s.felt, sr);
                constexpr float SIDE[DISCS] = { -0.16f, 0.16f, -0.32f, 0.32f };
                const float side = std::clamp((float(i) / (TONGUES - 1) - 0.5f) * 0.5f + SIDE[q], -0.6f, 0.6f);
                t.left = std::sqrt(0.5f * (1 - side));
                t.right = std::sqrt(0.5f * (1 + side));
            }
            lend = lends();
        }
        for (int k = 0; k < CAMS; ++k) {
            Anvil& a = anvil[k];
            const auto& to = s.anvil[k];
            if (a.what == to.what && a.hz == to.hz && a.pad == to.pad) continue;
            if (a.what != to.what) { a.skin.still(); a.struck.still(); }
            a.what = to.what; a.hz = to.hz; a.pad = to.pad;
            if (to.what == Spec::SKIN) a.skin.make(to.hz, to.pad, sr);
            else if (to.what == Spec::BELL) a.struck.bell(to.hz, to.pad, sr);
            else a.struck.block(to.hz, to.pad, sr);
        }
    }
    // What the board may lend the tongues. Each gives it back many times over if it is on their note, and in a tuning with
    // many tongues on one note they would keep each other going for ever: half of what that takes is the most
    float lends() const {
        const float own = SYMPATHY * float(48000 / sr);
        float worst = 0;
        for (int a = 0; a < combs; ++a) for (const Tongue& t : steel[a]) {
            if (!t.used) continue;
            float all = 0;
            for (int b = 0; b < combs; ++b) for (const Tongue& o : steel[b]) {
                if (!o.used) continue;
                const float off = TURN * (o.mode[0].hz - t.mode[0].hz) / float(sr), dies = 6.9077553f / (o.mode[0].ring * float(sr));
                all += 0.5f / std::sqrt(off * off + dies * dies);
            }
            worst = std::max(worst, own * all * board.gain(t.mode[0].hz, sr));
        }
        return worst > 0.5f ? own * 0.5f / worst : own;
    }

    // ---- its movement
    // the train goes on to just before a place
    void go(double to) {
        while (double(train.at) / STEPS < to) {
            if (train.at % EVERY == 0) train.frame(works, film[size_t(train.at / EVERY) & (FILM - 1)]);
            if (hand.arbor >= 0) hand.to += (goal - hand.to) * 0.03;
            train.step(works, hand);
        }
    }
    // it begins some releases before a place from an even turn, and has forgotten that when it is there
    void begin(double p) {
        const long here = long(std::floor(p * STEPS));
        train.begin(works, here - Train::warm(works) * STEPS);
        begun = true;
        if (hand.arbor >= works.arbors) hand.arbor = -1;
    }
    void hold() { if (hand.arbor >= 0) { hand.to = goal = held = train.angle[hand.arbor]; } } // (the finger has it where it is now)
    // these works, or others. The same train goes on turning; another begins where the song is
    bool changed(const Spec& s) {
        if (s.serial == serial) return false;
        serial = s.serial;
        const bool same = alike(works, s.works);
        works = s.works;
        if (same && begun) { train.find(works); return false; }
        return true;
    }

    // The song is somewhere else. What would still ring there is made to. The last releases are gone through as they were; of those
    // before them only what each pin does alone, as far on in its ringing as it would be
    static constexpr int BEFORE = 28;
    void jump(double p, double inc) {
        hush();
        constexpr double NEVER = -1e300;
        double at[DISCS][TONGUES], blow[CAMS]; // (samples from here)
        for (auto& row : at) std::fill(row, row + TONGUES, NEVER);
        std::fill(blow, blow + CAMS, NEVER);
        const auto sample = [&](double when) { return std::ceil((when - p) / inc - 1e-5); };
        const auto on = [&](int q, int i, double to) {
            Tongue& t = steel[q][i];
            const double n = at[q][i] == NEVER ? 0 : std::max(0., to - at[q][i]);
            for (int m = 0; m < t.used; ++m) {
                t.mode[m].skip(n, sr);
                if (!t.held) continue;
                const float k = s88m::exp(float(-n / (0.0035 * sr)));
                t.mode[m].re *= k;
                t.mode[m].im *= k;
            }
            at[q][i] = to;
        };
        const auto struck = [&](int c, double to) {
            if (blow[c] != NEVER) { anvil[c].skin.skip(to - blow[c]); anvil[c].struck.skip(std::max(0., to - blow[c]), sr); }
            blow[c] = to;
        };
        const auto was = [&](const Event& v) {
            if (v.at >= p || before(v)) return;
            if (v.lane == DRUM) { if (v.kind == STRIKE || v.kind == RATTLE) { struck(v.wheel, sample(v.at)); act(v, 0); } }
            else { on(v.wheel, v.lane, sample(v.at)); act(v, 0); }
        };
        begin(p);
        // (what is long past, pin by pin)
        const double near = double(train.at) / STEPS;
        for (int q = 0; q < DISCS; ++q) {
            const Disc& d = works.disc[q];
            if (d.arbor < 0 || works.rate[d.arbor] <= 0 || !works.even[d.arbor]) continue;
            const double turns = works.rate[d.arbor] / 16;
            for (long pass = long(std::floor((near - BEFORE) * turns)); double(pass) <= near * turns; ++pass) for (int i = 0; i < d.pins; ++i) {
                Event v;
                v.meant = v.at = (double(pass) + d.pin[i].turn) / turns;
                if (v.at < near - BEFORE || v.at >= near) continue;
                v.lane = d.pin[i].lane;
                v.wheel = uint8_t(q);
                v.kind = PLUCK;
                v.how = float((d.pin[i].high - works.gap) * works.stiff / (1 + works.stiff));
                if (v.how > HEARD) was(v);
            }
        }
        // (and what is not, as it was)
        Event hair[8];
        int hairs = 0;
        while (double(train.at) / STEPS < p) {
            go(std::min(p, double(train.at) / STEPS + 0.05));
            for (int k = 0; k < train.events; ++k) {
                const Event& v = train.event[k];
                // (a pin that stands on the first beat may let go a hair before it: it is heard now, not lost)
                if (v.at < p && v.meant >= p - 1e-6 && (v.kind == PLUCK || v.kind == STRIKE)) { if (hairs < 8) hair[hairs++] = v; }
                else was(v);
            }
            int gone = 0;
            while (gone < train.events && train.event[gone].at < p) ++gone;
            train.heard(gone);
        }
        for (int q = 0; q < combs; ++q) for (int i = 0; i < TONGUES; ++i) on(q, i, 0);
        for (int c = 0; c < CAMS; ++c) struck(c, 0);
        for (int k = 0; k < hairs; ++k) { acts = 0; act(hair[k], 0); }
        acts = -1;
        hold();
    }
    // the same, with nothing made to ring: only who has which tongue
    void rejoin(double p) {
        begin(p);
        go(p);
        for (auto& row : steel) for (Tongue& t : row) t.held = false;
        int gone = 0;
        for (; gone < train.events && train.event[gone].at < p; ++gone) { const Event& v = train.event[gone]; if (v.lane != DRUM) steel[v.wheel][v.lane].held = v.kind == TOUCH; }
        train.heard(gone);
        hold();
    }
    static bool before(const Event& v) { return v.meant < -1e-6; } // (the song had not begun)
    void act(const Event& v, int) {
        const bool blow = v.kind == STRIKE || v.kind == RATTLE;
        if (acts >= 0) {
            if (hits < Unit::HITS && (v.kind == PLUCK || v.kind == STRIKE)) hit[hits++] = { acts, blow, blow ? 0.f : key[v.wheel][v.lane], v.how };
            if (v.kind != TOUCH && v.kind != LIFTED) {
                if (pasts == Report::EVENTS) { std::copy(past + 1, past + Report::EVENTS, past); --pasts; }
                past[pasts++] = v;
            }
        }
        if (blow) {
            Anvil& a = anvil[v.wheel];
            if (a.what == Spec::SKIN) a.skin.strike(v.how, v.dice); else a.struck.strike(v.how, v.dice);
            return;
        }
        if (v.lane < 0 || v.lane >= TONGUES) return;
        Tongue& t = steel[v.wheel][v.lane];
        if (v.kind == TOUCH) t.touch();
        else if (v.kind == PLUCK) t.pluck(v.how);
        else t.held = false;
    }

    // ---- sound
    void sound(const Spec& s, float* L, float* R, int n) {
        const float glide = 1 - s88m::exp(float(-1 / (0.02 * sr)));
        bool bad = false;
        for (int x = 0; x < n; ++x) {
            level += (s.level - level) * glide;
            wood += (s.board - wood) * glide;
            const float shaken = lastBoard * lend;
            float l = 0, r = 0, force = 0, d = 0;
            for (int q = 0; q < combs; ++q) for (Tongue& t : steel[q]) {
                const float v = t.run(shaken, stop);
                force += v;
                l += v * t.left;
                r += v * t.right;
            }
            for (int c = 0; c < CAMS; ++c) if (works.cam[c].arbor >= 0) d += anvil[c].what == Spec::SKIN ? anvil[c].skin.run() : anvil[c].struck.run();
            lastBoard = board.run(force + d * STAND);
            const float b = lastBoard * wood * 2.4f + d, near = 1.25f - 0.75f * wood;
            l = (l * near + b) * 0.42f * level;
            r = (r * near + b) * 0.42f * level;
            bad |= !std::isfinite(l + r);
            L[x] = bad ? 0 : l / std::sqrt(1 + 0.12f * l * l);
            R[x] = bad ? 0 : r / std::sqrt(1 + 0.12f * r * r);
            sum = std::max(std::fabs(L[x]) + std::fabs(R[x]), sum * fall);
        }
        if (bad) { hush(); sum = 0; }
    }
    // what has died away is let go of; and whether there is anything left to hear
    bool asleep(const Spec& s, int n, bool goes) {
        for (int q = 0; q < combs; ++q) for (Tongue& t : steel[q]) t.rest();
        board.rest();
        for (Anvil& a : anvil) { a.skin.rest(); a.struck.rest(); }
        if (sum < 1e-9f) sum = 0;
        if (std::fabs(s.level - level) < 1e-7f) level = s.level;
        if (std::fabs(s.board - wood) < 1e-7f) wood = s.board;
        idle = sum < 1e-6f && !goes ? std::min(idle + n, 1 << 28) : 0;
        return idle > int(sr * 0.2);
    }
    void run(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
        take(s, c);
        hits = 0;
        const bool runs = clk.running && clk.inc16 > 0;
        const int struck = c.struck ? c.struck->n : 0;
        // The crank: a note under 12, held. It stays through the gap between one note and the next. `on` is the sample it
        // is taken at in this block, `off` the one it is let go at
        int on = NONE, off = NONE;
        const int low = c.lowest >= 0 ? c.lowest : c.note;
        const bool down = c.held && low >= 0 && low < CRANK;
        if (!runs) { gate = false; open = 0; }
        else {
            bool later = false;
            for (int k = 0; k < struck; ++k) {
                const auto& q = c.struck->now[k];
                if (q.note < 0 || q.note >= CRANK) continue;
                const int at = std::max(0, q.at - c.struckFrom);
                if (at >= n) later = true; else on = std::min(on, at);
            }
            if (on == NONE && down && !later) on = 0;
            if (gate && !down) off = until(open, clk.inc16);
            else if (!gate && on != NONE && !down) off = on + until(0.3, clk.inc16);
            if (on != NONE && off < on + until(0.3, clk.inc16)) off = down ? NONE : on + until(0.3, clk.inc16);
            if (on == 0) gate = true;
            open = down ? 0.3 : off < n ? 0 : (off - n) * clk.inc16;
        }
        const bool turns = runs && (gate || on < n), other = changed(s);
        // By hand, with the song still or nobody at the crank: the clock goes at its own pace, and its escapement lets nothing go
        const bool loose = !turns && (hand.arbor >= 0 || (begun && train.moves(works)));
        const double inc = turns ? clk.inc16 : 1 / (SECONDS * sr);
        double p = turns ? clk.pos16 : roam;
        if (turns) {
            const bool jumped = !ran || std::fabs(clk.pos16 - expect) > 0.01;
            if (jumped && gate) jump(p, inc);
            else if (jumped || lost || other || !begun || train.frozen) rejoin(p);
            train.frozen = lost = false;
        } else {
            lost = true;
            if (!begun || (other && loose)) { train.begin(works, 0); std::fill(train.speed, train.speed + ARBORS, 0.); begun = true; train.frozen = true; hold(); }
            train.frozen = true;
            p = roam = std::max(roam, double(train.at - 1) / STEPS);
            if (roam > double(train.at) / STEPS + 0.01) p = roam = double(train.at) / STEPS;
        }
        if (!runs && ran) free();
        ran = runs;
        expect = clk.pos16 + clk.inc16 * n;
        pos = p;
        const bool goes = turns || loose;
        if (asleep(s, n, goes) && struck == 0 && !goes) { std::fill_n(L, n, 0.f); std::fill_n(R, n, 0.f); return; }
        if (goes) go(p + inc * n);
        // the sample something happens on, or the end of the block and more
        const auto when = [&](double at) { return int(std::clamp(std::ceil((at - p) / inc - 1e-5), -1., double(n) + 1)); };
        for (int i = 0; i < n;) {
            int to = n;
            for (int k = 0; k < struck; ++k) { // by hand
                const auto& q = c.struck->now[k];
                const int at = q.at - c.struckFrom;
                if (at == i && q.note >= CRANK) {
                    int comb = 0, lane = 0;
                    nearest(s, q.note, comb, lane);
                    steel[comb][lane].pluck(0.05f + 0.28f * (std::isfinite(c.velocity) ? std::clamp(c.velocity, 0.f, 1.f) : 0.5f));
                } else if (at > i) to = std::min(to, at);
            }
            if (turns) {
                if (i == off && gate) { gate = false; free(); }
                if (i == on) gate = true;
                if (on > i) to = std::min(to, on);
                if (off > i) to = std::min(to, off);
            }
            if (goes) {
                int gone = 0;
                for (; gone < train.events; ++gone) {
                    const Event& v = train.event[gone];
                    const int at = when(v.at);
                    if (at > i) { to = std::min(to, at); break; }
                    acts = i;
                    if ((loose || gate) && !(turns && before(v))) act(v, 0);
                    acts = -1;
                }
                train.heard(gone);
            }
            sound(s, L + i, R + i, to - i);
            i = to;
        }
        if (off == n) { gate = false; free(); }
        if (goes) pos = p + inc * n;
        if (loose) roam = pos;
    }
    // the tongue that is on a key, or the same key an octave or more away
    void nearest(const Spec& s, int note, int& comb, int& lane) const {
        for (int octave = 0; octave < 11; ++octave) for (int way = 0; way < (octave ? 2 : 1); ++way) {
            const int want = note + (way ? -12 : 12) * octave;
            for (int q = 0; q < s.discs; ++q) for (int i = 0; i < TONGUES; ++i) if (int(std::floor(s.note[q][i] + 0.5f)) == want) { comb = q; lane = i; return; }
        }
        comb = 0;
        lane = note % TONGUES;
    }
    void free() { for (auto& row : steel) for (Tongue& t : row) t.held = false; }
    static int until(double sixteenths, double inc) { return int(std::min(1e9, std::ceil(std::max(0., sixteenths) / inc - 1e-5))); }
    static constexpr int CRANK = 12, NONE = 2000000000;
    static constexpr float STAND = 0.5f; // how much of a drum or a bell the board is given: it stands on it
    // what the board lends each tongue back, unless the tuning makes that too much
    static constexpr float SYMPATHY = 0.00001f;
};

Unit::Unit() = default;
Unit::~Unit() { delete state.exchange(nullptr); }
size_t Unit::bytes() { return sizeof(State); }
void Unit::provision(const Spec&, double sr) {
    if (state.load(std::memory_order_acquire)) return;
    State* t = new State();
    t->rate(sr);
    state.store(t, std::memory_order_release);
}
void Unit::prepare(double sr) {
    State* t = state.load(std::memory_order_acquire);
    if (t) t->rate(sr);
}
void Unit::process(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
    if (State* t = state.load(std::memory_order_acquire)) t->run(s, L, R, n, clk, c);
}
void Unit::reset() {
    if (State* t = state.load(std::memory_order_acquire)) t->halt();
}
bool Unit::asleep() const {
    const State* t = state.load(std::memory_order_acquire);
    return !t || (t->idle > int(t->sr * 0.2) && !(t->ran && t->gate) && t->hand.arbor < 0);
}
void Unit::touch(bool down, int arbor, float turn, float far) {
    State* t = state.load(std::memory_order_acquire);
    if (!t) return;
    if (!down || arbor < 0 || arbor >= ARBORS) { t->hand.arbor = -1; return; }
    if (t->hand.arbor != arbor) { t->hand.arbor = arbor; t->hand.to = t->goal = t->held = t->begun ? t->train.angle[arbor] : 0; t->idle = 0; }
    t->hand.far = std::isfinite(far) ? std::clamp(double(far), 4., 40.) : 8;
    if (std::isfinite(turn)) t->goal = t->held + std::clamp(double(turn), -1000., 1000.);
}
int Unit::hits(Hit* out) const {
    const State* t = state.load(std::memory_order_acquire);
    if (!t) return 0;
    std::copy(t->hit, t->hit + t->hits, out);
    return t->hits;
}
void Unit::report(Report& r) const {
    const State* t = state.load(std::memory_order_acquire);
    r.on = t != nullptr && !t->fresh && t->begun;
    if (!r.on) return;
    r.turning = t->ran && t->gate;
    r.pos16 = t->pos;
    r.out = t->sum;
    r.arbors = t->works.arbors;
    r.owed = t->train.frozen ? 0 : float(t->train.behind(t->works) / PI_);
    r.stalled = r.turning && r.owed > 1.2f && t->train.speed[0] < 0.5 && t->hand.arbor < 0;
    std::copy(t->train.load, t->train.load + ARBORS, r.load);
    for (int c = 0; c < CAMS; ++c) r.struck[c] = std::sqrt(t->anvil[c].what == Spec::SKIN ? t->anvil[c].skin.power() : t->anvil[c].struck.power());
    for (int q = 0; q < DISCS; ++q) for (int i = 0; i < TONGUES; ++i) r.ring[q][i] = uint8_t(std::min(255.f, 512 * std::sqrt(t->steel[q][i].power())));
    // (as far as the sound has come: the movement is a block ahead of it)
    const long newest = (t->train.at - 1) / EVERY, last = std::min(newest, long(std::floor(t->pos * SEEN))), first = last - Report::FRAMES + 1;
    r.frames = 0;
    r.from16 = double(first) / SEEN;
    for (long k = first; k <= last; ++k) r.frame[r.frames++] = t->film[size_t(k) & (State::FILM - 1)];
    r.events = t->pasts;
    std::copy(t->past, t->past + t->pasts, r.event);
}

std::vector<Event> happens(const Spec& s, double from16, double to16) {
    std::vector<Event> out;
    const auto t = std::make_unique<Train>();
    const Hand none;
    t->begin(s.works, long(std::floor(from16 * STEPS)) - Train::warm(s.works) * STEPS);
    while (double(t->at) / STEPS < to16 + 0.5 && out.size() < 40000) {
        t->step(s.works, none);
        if (t->events < Train::QUEUE / 2 && t->at % STEPS) continue;
        // (one that falls between two steps may yet be told: the last few wait)
        int n = 0;
        for (; n < t->events && t->event[n].at < double(t->at - 1) / STEPS; ++n) if (t->event[n].at >= from16 && t->event[n].at < to16) out.push_back(t->event[n]);
        t->heard(n);
    }
    return out;
}

} // namespace fourth
} // namespace s88
