// THE FOURTH HAND (docs/FOURTH-HAND.md): the machine in an insert. The movement goes a step at a time just ahead of the sound,
// and each thing that happens is heard on its own sample.
#include "FourthHand.h"
#include <map>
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
    // (whose an arbor, a hammer or a bellows is: a word of the page's, or its place)
    const auto named = [](const Json& v, int place) {
        const std::string t = v.str("");
        if (t.empty()) return uint32_t(place + 1);
        uint32_t h = 2166136261u;
        for (char c : t) h = (h ^ uint8_t(c)) * 16777619u;
        return h | 0x80000000u;
    };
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
    for (int i = 0; i < w.arbors; ++i) w.name[i] = named(j["names"][size_t(i)], i);
    const auto arbor = [&](const Json& v) { const int a = int(real(v, -1, -1, ARBORS)); return a < w.arbors ? a : -1; };
    const auto more = [&](int a, double g) { if (a >= 0) w.weighs[a] += float(g); };
    bool driven[ARBORS] = { true };
    double rate[ARBORS] = { 1 };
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
        } else if (kind == "oval") {
            l.kind = OVAL;
            l.lean = float(real(q[size_t(3)], 0.2, 0, 0.5));
            l.when = turn(real(q[size_t(4)], 0, -8, 8));
        } else if (kind == "clutch") {
            l.kind = CLUTCH;
            l.slots = uint8_t(real(q[size_t(3)], 4, 2, 16));
            l.hold = uint8_t(real(q[size_t(4)], 1, 1, l.slots));
            const double from = real(q[size_t(5)], 0, -64, 64); // (which of the turns it takes hold at)
            l.when = float(from - std::floor(from / l.slots) * l.slots);
            l.grip = float(0.32 * real(q[size_t(6)], 50, 5, 100));
        } else {
            l.kind = kind == "chain" ? CHAIN : TEETH;
            l.ra = float(real(q[size_t(3)], 8, 3, 48));
            l.rb = float(real(q[size_t(4)], 8, 3, 48));
        }
        if (l.a < 0 || l.to < 0 || l.a >= l.to || driven[l.to]) continue; // (what drives comes before what is driven, and is one)
        // (what would turn faster than the works can follow stands still: the page says so where it is put)
        const double fast = ratio(l, rate);
        if (std::fabs(fast) > QUICK * (1 + 1e-6)) continue;
        rate[l.to] = fast;
        driven[l.to] = true;
        if (l.kind == CLUTCH || l.kind == CROSS) { more(l.a, DRUMS); more(l.to, DRUMS); }
        w.link[w.links++] = l;
    }
    const auto track = [&](const Json& o) { return int(n(o, "to", -1, -1, 999)); };
    const Json& box = j["box"];
    if (box.isObject()) {
        Disc& to = w.disc[0];
        to.arbor = arbor(box["arbor"]);
        more(to.arbor, 0.006);
        s->low = int(n(box, "low", 48, 12, 84));
        s->to = track(box);
        for (const Json& p : list(box["pins"])) {
            if (to.pins == PINS) break;
            if (!p.isArray()) continue;
            Pin& pin = to.pin[to.pins];
            pin.id = int16_t(to.pins++);
            pin.turn = turn(real(p[size_t(0)], 0, -1e6, 1e6));
            pin.high = float(real(p[size_t(1)], 0.2, 0.04, 0.4));
            pin.lane = int16_t(real(p[size_t(2)], 12, 0, TONGUES - 1));
            pin.len = float(real(p[size_t(3)], 0.05, 0.001, 1));
        }
        std::sort(to.pin, to.pin + to.pins, [](const Pin& a, const Pin& b) { return a.turn != b.turn ? a.turn < b.turn : a.id < b.id; });
    }
    int cams = 0;
    for (const Json& c : list(j["cams"])) {
        if (cams == CAMS) break;
        Cam& to = w.cam[cams];
        auto& on = s->anvil[cams++];
        to.arbor = arbor(c["arbor"]);
        to.name = named(c["name"], cams);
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
        static constexpr const char* WHAT[] = { "skin", "snare", "bell", "block", "cowbell", "hat", "openhat", "crash", "ride", "tambourine" };
        for (int i = 0; i < int(std::size(WHAT)); ++i) if (what == WHAT[i]) on.what = Spec::Anvil(i);
        on.hz = float(n(c, "hz", 62, 30, 4000));
        on.to = track(c);
        on.note = int(n(c, "note", 48, 0, 127));
        on.drum = c["drum"].num(0) != 0;
        on.pad = float(n(c, "pad", 20, 0, 100) / 100);
    }
    int airs = 0;
    for (const Json& c : list(j["bellows"])) {
        if (airs == BELLOWS) break;
        Bellow& to = w.bellow[airs];
        auto& on = s->bellow[airs++];
        to.arbor = arbor(c["arbor"]);
        to.name = named(c["name"], airs);
        more(to.arbor, 0.004);
        on.to = track(c);
        on.low = int(n(c, "low", 48, 24, 84));
        on.voices = int(n(c, "voices", 3, 1, REEDS));
        for (const Json& p : list(c["falls"])) {
            if (to.falls == FALLS) break;
            Fall& f = to.fall[to.falls++];
            f.turn = turn(real(p[size_t(0)], 0, -1e6, 1e6));
            f.high = float(real(p[size_t(1)], 0.2, 0.04, 0.4));
            f.len = float(real(p[size_t(2)], 0.25, 0.01, 0.98));
        }
        std::sort(to.fall, to.fall + to.falls, [](const Fall& a, const Fall& b) { return a.turn < b.turn; });
        // (a lift is over before the next begins)
        for (int i = 0; i < to.falls; ++i) {
            const float next = i + 1 < to.falls ? to.fall[i + 1].turn : to.fall[0].turn + 1;
            to.fall[i].id = int16_t(i);
            to.fall[i].len = std::max(0.01f, std::min(to.fall[i].len, next - to.fall[i].turn - 0.004f));
        }
    }
    const Json &rod = j["rod"], &comb = j["comb"], &drive = j["drive"];
    if (rod.isObject()) {
        w.rod.arbor = arbor(rod["arbor"]);
        w.rod.when = turn(n(rod, "when", 0, -8, 8));
        more(w.rod.arbor, 0.004);
    }
    const std::string lock = j["lock"].str("");
    s->lock = lock == "SCALE" ? Spec::SCALE : lock == "CHORD" ? Spec::CHORD : Spec::FREE;
    w.gap = n(comb, "gap", 0.04, 0, 0.3);
    w.stiff = n(comb, "stiff", 2, 0.5, 20);
    w.clamped = comb["held"].num(0) != 0;
    const double heavy = n(drive, "fly", 50, 0, 100) / 100;
    w.fly = 30 * s88m::pow(6. / 30, heavy); // (heavier is slower: 30 to 6 rad/s)
    w.wheel = 0.0005 * s88m::pow(40., heavy);
    w.late = beatError(n(drive, "error", 0, 0, 190));
    w.pull = n(drive, "weight", 1.6, 0.2, 8);
    w.plan();
    s->felt = float(n(j, "felt", 0, 0, 100) / 100);
    s->board = float(n(j, "board", 50, 0, 100) / 100);
    s->level = float(n(j, "level", 80, 0, 100) / 80);
    return s;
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
    float key[TONGUES] = {}, felt = -1; // what the steel and the anvils were made for
    // what a hammer falls on: a skin, a thing with a few modes, or a plate; a snare has its wires beside the skin
    struct Anvil {
        int what = -1;
        float hz = -1, pad = -1;
        Skin skin; Struck struck; Plate plate; Hiss wires;
        bool skins() const { return what <= Spec::SNARE; }
        bool plates() const { return what >= Spec::COWBELL; }
        void still() { live = false; skin.still(); struck.still(); plate.still(); wires.still(); }
        void make(int to, float f, float p, double sampleRate) {
            still();
            what = to; hz = f; pad = p;
            if (to == Spec::SKIN) skin.make(f, p, 1, 0.03f, sampleRate);
            else if (to == Spec::SNARE) { skin.make(f, std::max(0.4f, p), 1.5f, 0.05f, sampleRate); wires.make(1700, 5200, 0.15f * (1 - 0.7f * p), sampleRate); }
            else if (to == Spec::BELL) struck.bell(f, p, sampleRate);
            else if (to == Spec::BLOCK) struck.block(f, p, sampleRate);
            else if (to == Spec::COWBELL) plate.cowbell(f, p, sampleRate);
            else if (to == Spec::HAT) plate.cymbal(f * 2.2f, f * 28, 40, 0.16f, 0.35f, 0.1f, 0.03f, 6200, p * 0.5f, sampleRate);
            else if (to == Spec::OPENHAT) plate.cymbal(f * 2.2f, f * 28, 40, 1.1f, 0.4f, 0.08f, 0.2f, 5400, p, sampleRate);
            else if (to == Spec::CRASH) plate.cymbal(f, f * 34, 44, 2.6f, 0.36f, 0.12f, 0.4f, 4600, p, sampleRate);
            else if (to == Spec::RIDE) plate.cymbal(f, f * 20, 40, 2.8f, 0.4f, 0.05f, 0.2f, 3100, p, sampleRate);
            else plate.cymbal(f, f * 3.4f, 18, 0.2f, 0.3f, 0.12f, 0.06f, 0, p, sampleRate);
        }
        bool live = false;                   // it rings
        void strike(float how, float spot, uint32_t dice) {
            live = true;
            if (skins()) skin.strike(how, spot, dice);
            else if (plates()) plate.strike(how, spot, dice);
            else struck.strike(how, spot);
            if (what == Spec::SNARE) { wires.dice = dice | 1; wires.left += 0.32f * std::min(1.6f, how / 400) * (1 - 0.25f * spot); }
        }
        // (they are of one loudness on a machine: what a hammer gives a cymbal is not what it gives a drum)
        float loud() const { constexpr float L[] = { 1, 1.8f, 1, 1.4f, 1.3f, 1.9f, 1.1f, 0.6f, 1.5f, 3.2f }; return what < 0 ? 1 : L[what]; }
        float run() { return live ? loud() * sound() : 0; }
        float sound() { return plates() ? plate.run() : !skins() ? struck.run() : what == Spec::SNARE ? snare() : skin.run(); }
        // (the wires lie on the lower skin, and rattle as it comes to them)
        float snare() { const float v = skin.run(); return v * 0.9f + wires.run() * (0.45f + 0.55f * skin.bows()); }
        void rest() { if (!live) return; skin.rest(); struck.rest(); plate.rest(); wires.rest(); live = power() > SILENT * SILENT; if (!live) still(); }
        void skip(double n, double sampleRate) { skin.skip(n); struck.skip(std::max(0., n), sampleRate); plate.skip(std::max(0., n), sampleRate); wires.skip(n); }
        float power() const { return plates() ? plate.power() : !skins() ? struck.power() : skin.power() + wires.left * wires.left; }
    } anvil[CAMS];
    Reed reed[BELLOWS][REEDS];
    // a clutch's faces as they slip, dry on dry; and the knock of the heart piece in its notch
    struct Rub {
        float goal = 0, much = 0, low = 0, band = 0, knock = 0, cut = 0.3f, swell = 0.004f, dies = 0.98f;
        int left = 0;                        // (whoever forgets it: it is over in two seconds)
        uint32_t dice = 1;
        void start(float fast, uint32_t seed, float sampleRate) {
            goal = 0.05f * std::sqrt(std::min(fast, 4.f));
            left = int(2 * sampleRate);
            dice = seed * 2654435761u | 1;
            cut = float(2 * s88m::sin(PI_ * std::min(0.14, 2100. / sampleRate)));
            swell = 1 - s88m::exp(-1 / (0.006f * sampleRate));
            dies = s88m::exp(-1 / (0.0012f * sampleRate));
        }
        void grips(float much_) { goal = 0; knock = 0.35f * std::sqrt(std::min(much_, 4.f)); }
        float run() {
            if (goal <= 0 && much < 1e-6f && knock < 1e-6f) return much = knock = low = band = 0;
            if (--left < 0) goal = 0;
            much += (goal - much) * swell;
            dice = dice * 1664525u + 1013904223u;
            low += cut * band;
            band += cut * (float(int32_t(dice)) * (1 / 2147483648.f) * much - low - 0.9f * band);
            knock *= dies;
            return band + knock;
        }
    } rub;
    float flow[BELLOWS] = { 1, 1 };          // how much air each bellows' own wheel pumps
    float air = 1;                           // and the first wheel, by what it runs at
    // what the block that comes has been given already (ahead): how the crank is, and where the works are
    struct Turn { int on = 0, off = 0; bool turns = false, loose = false; double inc = 0, p = 0; } now;
    bool moved = false, wasHeld = false;
    // what is held on other tracks, and the key that ends it (Train.h, OVER). SRC: 0 the box, a hammer's place + 1, -1 - a bellows'
    struct Key { uint32_t key; int to, note, src; };
    static constexpr int KEYS = 96;
    Key keys[KEYS];
    int keyed = 0;
    bool drop = false;                       // all of them are let go at the start of the block
    Key left[KEYS];                          // what the last change of the plate let go
    int gone = 0;
    struct Air { int to = -1, low = 48, voices = 3; } airs[BELLOWS]; // (as they were when the reeds last spoke)
    int8_t under[TONGUES];                   // the tongue that a pin of each lane touches, or -1: the chord may be another when it lets go
    double rodAt = 0;
    float lastBoard = 0, stop = 0.99f, fall = 0.9997f, lend = SYMPATHY;
    Tongue steel[TONGUES];
    Board board;
    float level = 1, wood = 0.5f, sum = 0;
    int idle = 0;
    Unit::Hit hit[Unit::HITS];           // this block's, for a rack's cords
    int hits = 0, acts = -1;             // acts: the sample that act() is at, or -1, where it goes over what has been

    // ---- its settings
    void rate(double to) {
        sr = to;
        for (Tongue& t : steel) t = Tongue {};
        for (auto& row : reed) for (Reed& o : row) o = Reed {};
        board = Board {};
        for (Anvil& a : anvil) a = Anvil {};
        felt = -1;
        halt();
    }
    void halt() {
        hush();
        ran = gate = begun = moved = wasHeld = false;
        drop = true;
        std::fill(under, under + TONGUES, int8_t(-1));
        fresh = lost = true;
        open = 0;
        expect = -1;
        idle = 0;
        sum = 0;
        pasts = 0;
        hand.arbor = -1;
    }
    void hush() {
        for (Tongue& t : steel) t.still();
        for (auto& row : reed) for (Reed& o : row) o.wind = o.goal = 0;
        for (Anvil& a : anvil) a.still();
        rub = Rub {};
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
        bool other = s.felt != felt;
        for (int i = 0; i < TONGUES; ++i) {
            const float k = tuned(c, s.low + i);
            other |= k != key[i];
            key[i] = k;
        }
        if (other) {
            felt = s.felt;
            for (int i = 0; i < TONGUES; ++i) {
                Tongue& t = steel[i];
                const float up = float(i) / (TONGUES - 1), side = (up - 0.5f) * 0.6f;
                t.make(440 * s88m::exp2((key[i] - 69) / 12), 1 - up, s.felt, sr);
                t.left = std::sqrt(0.5f * (1 - side));
                t.right = std::sqrt(0.5f * (1 + side));
            }
            lend = lends();
        }
        for (int k = 0; k < CAMS; ++k) {
            const auto& to = s.anvil[k];
            if (s.works.cam[k].arbor < 0) continue; // (one that is gone rings out)
            if (anvil[k].what != to.what || anvil[k].hz != to.hz || anvil[k].pad != to.pad) anvil[k].make(to.what, to.hz, to.pad, sr);
        }
    }
    static float tuned(const FxCtx& c, int note) {
        const int near = std::clamp(note, 0, 127);
        return c.tune && std::isfinite(c.tune[near]) ? c.tune[near] + float(note - near) : float(note);
    }
    // What the board may lend the tongues. Each gives it back many times over if it is on their note, and in a tuning with
    // many tongues on one note they would keep each other going for ever: half of what that takes is the most
    float lends() const {
        const float own = SYMPATHY * float(48000 / sr);
        float worst = 0;
        for (const Tongue& t : steel) {
            if (!t.used) continue;
            float all = 0;
            for (const Tongue& o : steel) {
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
        begun = drop = true;
        std::fill(under, under + TONGUES, int8_t(-1));
        if (hand.arbor >= works.arbors) hand.arbor = -1;
    }
    void hold() { if (hand.arbor >= 0) { hand.to = goal = held = train.angle[hand.arbor]; } } // (the finger has it where it is now)
    // These works, or others. The train goes on turning through any change of the plate: only what is new is laid where it goes
    void changed(const Spec& s) {
        if (s.serial == serial) return;
        serial = s.serial;
        Train::From from;
        if (begun) {
            train.graft(works, s.works, from);
            // the finger, the pictures and what is ringing go with the wheel, the hammer and the bellows they are of
            if (hand.arbor >= 0) {
                int to = -1;
                for (int i = 0; i < s.works.arbors; ++i) if (from.arbor[i] == hand.arbor) to = i;
                hand.arbor = to;
                if (to >= 0 && !from.goes[to]) { const double off = train.angle[to] - hand.to; hand.to += off; goal += off; held += off; }
            }
            for (Frame& f : film) {
                Frame x = f;
                for (int i = 0; i < ARBORS; ++i) if (i >= s.works.arbors) x.turn[i] = 0; else if (from.goes[i]) x.turn[i] = f.turn[from.arbor[i]]; else { const double u = train.angle[i] / ROUND; x.turn[i] = uint16_t(int((u - std::floor(u)) * 65536) & 65535); }
                for (int c = 0; c < CAMS; ++c) x.hammer[c] = from.cam[c] >= 0 ? f.hammer[from.cam[c]] : int16_t(0);
                for (int b = 0; b < BELLOWS; ++b) x.air[b] = from.bellow[b] >= 0 ? f.air[from.bellow[b]] : int16_t(0);
                f = x;
            }
            order(anvil, from.cam);
            order(reed, from.bellow);
            order(airs, from.bellow);
        }
        // a part that plays another track now, or others of its keys, lets go of the ones it has
        int kept = 0;
        for (int k = 0; k < keyed; ++k) {
            Key q = keys[k];
            bool goes = begun && (q.src != 0 || (s.to == q.to && s.works.disc[0].arbor >= 0 && s.works.disc[0].pins));
            if (q.src > 0) { int to = -1; for (int c = 0; c < CAMS; ++c) if (begun && from.cam[c] == q.src - 1) to = c; goes = to >= 0 && s.anvil[to].to == q.to; q.src = to + 1; }
            if (q.src < 0) { int to = -1; for (int b = 0; b < BELLOWS; ++b) if (begun && from.bellow[b] == -1 - q.src) to = b; goes = to >= 0 && same(s, to); q.src = -1 - to; }
            if (goes) keys[kept++] = q; else if (gone < KEYS) left[gone++] = q;
        }
        keyed = kept;
        for (int b = 0; b < BELLOWS; ++b) if (!begun || from.bellow[b] < 0 || !same(s, b) || s.works.bellow[b].arbor < 0 || !s.works.bellow[b].falls) {
            for (Reed& o : reed[b]) o.goal = 0; // (whoever breathed here is gone, though the next has the same keys)
            airs[b] = { s.bellow[b].to, s.bellow[b].low, s.bellow[b].voices };
        }
        if (s.to >= 0) for (Tongue& t : steel) t.held = false;
        works = s.works;
    }
    bool same(const Spec& s, int b) const { return airs[b].to == s.bellow[b].to && airs[b].low == s.bellow[b].low && airs[b].voices == s.bellow[b].voices; }
    // each to its new place, where it stands: what has none takes one that is free
    template <class T, int N> static void order(T (&list)[N], const int8_t* from) {
        int is[N], at[N]; // is: whose is in a place now. at: the place of each
        for (int i = 0; i < N; ++i) is[i] = at[i] = i;
        for (int i = 0; i < N; ++i) {
            if (from[i] < 0 || at[from[i]] == i) continue;
            const int k = at[from[i]], a = is[i], b = is[k];
            std::swap(list[i], list[k]);
            is[i] = b; is[k] = a; at[a] = k; at[b] = i;
        }
    }

    // The song is somewhere else. What would still ring there is made to. The last releases are gone through as they were; of those
    // before them only what each pin does alone, as far on in its ringing as it would be
    static constexpr int BEFORE = 28;
    void jump(const Spec& s, const FxCtx& c, double p, double inc) {
        hush();
        constexpr double NEVER = -1e300;
        double at[TONGUES], blow[CAMS]; // (samples from here)
        std::fill(at, at + TONGUES, NEVER);
        std::fill(blow, blow + CAMS, NEVER);
        const auto sample = [&](double when) { return std::ceil((when - p) / inc - 1e-5); };
        const auto on = [&](int i, double to) {
            Tongue& t = steel[i];
            const double n = at[i] == NEVER ? 0 : std::max(0., to - at[i]);
            for (int m = 0; m < t.used; ++m) {
                t.mode[m].skip(n, sr);
                if (!t.held) continue;
                const float k = s88m::exp(float(-n / (0.0035 * sr)));
                t.mode[m].re *= k;
                t.mode[m].im *= k;
            }
            at[i] = to;
        };
        const auto struck = [&](int k, double to) {
            if (blow[k] != NEVER) anvil[k].skip(to - blow[k], sr);
            blow[k] = to;
        };
        const auto was = [&](const Event& e) {
            if (e.at >= p || before(e) || e.kind >= OVER) return;
            const Event v = drawn(s, c, e);
            if (v.lane == DRUM) { if (v.kind == STRIKE || v.kind == RATTLE) { struck(v.wheel, sample(v.at)); act(s, c, v); } }
            else if (v.kind == BREATH || v.kind == SHUT) act(s, c, v);
            else { on(v.lane, sample(v.at)); act(s, c, v); }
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
                if (v.at < p && v.meant >= p - 1e-6 && (v.kind == PLUCK || v.kind == STRIKE || v.kind == BREATH)) { if (hairs < 8) hair[hairs++] = v; }
                else was(v);
            }
            int consumed = 0;
            while (consumed < train.events && train.event[consumed].at < p) ++consumed;
            train.heard(consumed);
        }
        for (int i = 0; i < TONGUES; ++i) on(i, 0);
        for (int k = 0; k < CAMS; ++k) struck(k, 0);
        for (auto& row : reed) for (int i = 0; i < REEDS; ++i) { row[i].wind = row[i].goal; row[i].at = 0.37f * float(i); }
        std::fill(flow, flow + BELLOWS, 1.f); air = 1;
        // (they are heard on the block's first sample)
        for (int k = hairs; k-- > 0;) train.sooner(hair[k], p);
        hold();
    }
    // the same, with nothing made to ring: only who has which tongue
    void rejoin(const Spec& s, const FxCtx& c, double p) {
        begin(p);
        go(p);
        free();
        int consumed = 0;
        for (; consumed < train.events && train.event[consumed].at < p; ++consumed) {
            const Event v = drawn(s, c, train.event[consumed]);
            if (v.lane != DRUM && v.kind <= MISS) { let(train.event[consumed], v); steel[v.lane].held = v.kind == TOUCH && s.to < 0; }
        }
        train.heard(consumed);
        hold();
    }
    static bool before(const Event& v) { return v.meant < -1e-6; } // (the song had not begun)
    // ---- the lock: which tongue a pin is on. It goes by the song's place where the pin stands, so what touches a tongue is what plucks it
    static uint16_t chord(const FxCtx& c, double at, int& root) {
        root = c.keyPc;
        const uint16_t m = c.chordAt ? c.chordAt(c.chordOf, std::max(0., at + 1e-6), root) : 0;
        if (m) return m;
        // (a song with no chords: the key's own)
        root = c.keyPc;
        const int third = c.scale & 16 ? 4 : c.scale & 8 ? 3 : 5, fifth = c.scale & 128 ? 7 : c.scale & 64 ? 6 : 8;
        return uint16_t(1 << root | 1 << (root + third) % 12 | 1 << (root + fifth) % 12);
    }
    static int locked(const Spec& s, const FxCtx& c, double at, int note) {
        if (s.lock == Spec::FREE) return note;
        int root = 0;
        uint16_t m = 0;
        if (s.lock == Spec::CHORD) m = chord(c, at, root);
        else for (int i = 0; i < 12; ++i) if (c.scale >> i & 1) m = uint16_t(m | 1 << (c.keyPc + i) % 12);
        for (int d = 0; d <= 6; ++d) for (int way : { -d, d }) if (m >> ((note + way + 120) % 12) & 1) return note + way;
        return note;
    }
    // the place whose chord it has: where it stands on its wheel, but for one that comes much too late, which has the chord it comes to
    static double place(const Event& v) { return v.at - v.meant > 0.25 ? v.at : v.meant; }
    // a pin of this lane is off the tongue it touched, or on one now
    void let(const Event& raw, const Event& v) {
        int8_t& on = under[std::clamp(int(raw.lane), 0, TONGUES - 1)];
        if (v.kind != TOUCH && on >= 0 && on != v.lane) steel[on].held = false;
        on = v.kind == TOUCH ? int8_t(v.lane) : int8_t(-1);
    }
    static Event drawn(const Spec& s, const FxCtx& c, const Event& e) {
        Event v = e;
        if (v.kind > MISS || v.lane == DRUM) return v;
        int lane = locked(s, c, place(v), s.low + v.lane) - s.low;
        if (lane < 0) lane += 12; else if (lane >= TONGUES) lane -= 12;
        v.lane = int16_t(lane);
        return v;
    }
    // the chord that a bellows has, from its lowest key up
    static int chorus(const Spec& s, const FxCtx& c, const Event& v, int* out) {
        const auto& b = s.bellow[v.wheel];
        int root = 0, n = 0;
        const uint16_t m = chord(c, place(v), root);
        if (b.voices == 1) { out[0] = b.low + (root - b.low % 12 + 12) % 12; return 1; }
        for (int k = b.low; n < b.voices && k < 120; ++k) if (m >> (k % 12) & 1) out[n++] = k;
        return n;
    }
    // an event as notes for another track; how many
    int posts(const Spec& s, const FxCtx& c, const Event& v, int in, Unit::Note* out) const {
        const auto loud = [](double x) { return int(std::clamp(std::lround(127 * x), 1L, 127L)); };
        if (v.kind == PLUCK) {
            if (s.to < 0) return 0;
            const double high = v.how * (works.clamped ? 1 : (1 + works.stiff) / works.stiff) + works.gap;
            out[0] = { s.to, s.low + v.lane, loud(high / 0.4), in };
            return 1;
        }
        if (v.kind == STRIKE) {
            const auto& a = s.anvil[v.wheel];
            if (a.to < 0) return 0;
            out[0] = { a.to, a.drum ? a.note : locked(s, c, place(v), a.note), loud(std::sqrt(v.how / 640)), in };
            return 1;
        }
        if (v.kind != BREATH || s.bellow[v.wheel].to < 0) return 0;
        int reedKeys[REEDS];
        const int n = chorus(s, c, v, reedKeys);
        for (int i = 0; i < n; ++i) out[i] = { s.bellow[v.wheel].to, reedKeys[i], loud(0.25 + 0.6 * v.how), in };
        return n;
    }
    void act(const Spec& s, const FxCtx& c, const Event& v) {
        const bool blow = v.kind == STRIKE || v.kind == RATTLE, airEvent = v.kind == BREATH || v.kind == SHUT;
        if (acts >= 0) {
            // Use the same tuned keys and mechanical velocity curves as
            // posts(). Rack cords still receive raw force in Hit.
            if (c.strikeOut && (v.kind == PLUCK || v.kind == STRIKE)) {
                const auto& a = s.anvil[blow ? v.wheel : 0];
                const int note = !blow ? s.low + v.lane : a.drum ? a.note : locked(s, c, place(v), a.note);
                const double struck = blow ? std::sqrt(v.how / 640) :
                    (v.how * (works.clamped ? 1 : (1 + works.stiff) / works.stiff) + works.gap) / .4;
                c.strikeOut(c.strikeTarget, c.struckFrom + acts, note, float(std::clamp(struck, 1./127, 1.)));
            }
            if (hits < Unit::HITS && (v.kind == PLUCK || v.kind == STRIKE)) hit[hits++] = { acts, blow, blow ? 0.f : key[v.lane], v.how };
            if (v.kind != TOUCH && v.kind != LIFTED && v.kind < OVER) {
                if (pasts == Report::EVENTS) { std::copy(past + 1, past + Report::EVENTS, past); --pasts; }
                past[pasts++] = v;
            }
        }
        if (v.kind == OVER) return;
        if (v.kind == SLIP) { rub.start(v.how, v.dice, float(sr)); return; }
        if (v.kind == GRIPS) { rub.grips(v.how); return; }
        if (blow) {
            const auto& to = s.anvil[v.wheel];
            if (to.to >= 0) return;
            anvil[v.wheel].strike(v.how, v.spot, v.dice);
            // (one pair of hats: shut, it ends what rang when it was open)
            if (to.what == Spec::HAT) for (Anvil& a : anvil) if (a.what == Spec::OPENHAT) a.plate.choked = true;
            return;
        }
        if (airEvent) {
            for (Reed& o : reed[v.wheel]) o.goal = 0;
            if (v.kind == SHUT || s.bellow[v.wheel].to >= 0) return;
            int reedKeys[REEDS];
            const int n = chorus(s, c, v, reedKeys);
            for (int i = 0; i < n; ++i) {
                Reed& o = reed[v.wheel][i];
                const float hz = 440 * s88m::exp2((tuned(c, reedKeys[i]) - 69) / 12);
                o.step = std::min(0.4f, hz / float(sr));
                o.soft = 1 - s88m::exp(-TURN * (500 + 2.2f * hz) / float(sr));
                o.goal = 0.4f + 0.6f * v.how;
            }
            return;
        }
        if (v.lane < 0 || v.lane >= TONGUES) return;
        Tongue& t = steel[v.lane];
        if (v.kind == TOUCH) { if (s.to < 0) t.touch(); }
        else if (v.kind == PLUCK) { if (s.to < 0) t.pluck(v.how); }
        else t.held = false;
    }

    // ---- sound
    void sound(const Spec& s, float* L, float* R, int n) {
        const float glide = 1 - s88m::exp(float(-1 / (0.02 * sr)));
        const float swell = 1 - s88m::exp(float(-1 / (0.06 * sr))), ebb = 1 - s88m::exp(float(-1 / (0.16 * sr)));
        // (a wheel at a third of its pace pumps all its bellows need; one that stands, behind a clutch or a finger, none)
        float pumps[BELLOWS] = {};
        for (int k = 0; k < BELLOWS; ++k) if (const int a = works.bellow[k].arbor; a >= 0)
            pumps[k] = std::clamp(float(train.speed[a] * FIRST / (0.3 * PACE * std::max(1e-3, std::fabs(works.rate[a])))), 0.f, 1.f);
        const float lag = 1 - s88m::exp(float(-1 / (0.3 * sr)));
        bool bad = false;
        for (int x = 0; x < n; ++x) {
            for (int k = 0; k < BELLOWS; ++k) flow[k] += (pumps[k] - flow[k]) * lag;
            level += (s.level - level) * glide;
            wood += (s.board - wood) * glide;
            const float shaken = lastBoard * lend;
            float l = 0, r = 0, force = 0, d = 0;
            for (Tongue& t : steel) {
                const float v = t.run(shaken, stop);
                force += v;
                l += v * t.left;
                r += v * t.right;
            }
            for (int c = 0; c < CAMS; ++c) d += anvil[c].run();
            d += rub.run();
            for (int k = 0; k < BELLOWS; ++k) for (Reed& o : reed[k]) if (o.wind > 0 || o.goal > 0) d += 0.15f * o.run(swell, ebb, flow[k]);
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
        for (Tongue& t : steel) t.rest();
        board.rest();
        for (Anvil& a : anvil) a.rest();
        if (sum < 1e-9f) sum = 0;
        if (std::fabs(s.level - level) < 1e-7f) level = s.level;
        if (std::fabs(s.board - wood) < 1e-7f) wood = s.board;
        idle = sum < 1e-6f && !goes ? std::min(idle + n, 1 << 28) : 0;
        return idle > int(sr * 0.2);
    }
    // the works go on to the end of a block, and the crank with them
    void move(const Spec& s, int n, const Clock& clk, const FxCtx& c) {
        if (moved) train.heard(train.events); // (a block that was never sounded)
        moved = true;
        take(s, c);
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
        const bool turns = runs && (gate || on < n);
        changed(s);
        // By hand, with the song still or nobody at the crank: the clock goes at its own pace, and its escapement lets nothing go
        const bool loose = !turns && (hand.arbor >= 0 || (begun && train.moves(works)));
        const double inc = turns ? clk.inc16 : 1 / (SECONDS * sr);
        double p = turns ? clk.pos16 : roam;
        if (turns) {
            const bool jumped = !ran || std::fabs(clk.pos16 - expect) > 0.01;
            if (jumped && gate) jump(s, c, p, inc);
            else if (jumped || lost || !begun || train.frozen) rejoin(s, c, p);
            train.frozen = lost = false;
        } else {
            lost = true;
            if (!begun) { train.begin(works, 0); std::fill(train.speed, train.speed + ARBORS, 0.); begun = true; train.frozen = true; hold(); }
            train.frozen = true;
            p = roam = std::max(roam, double(train.at - 1) / STEPS);
            if (roam > double(train.at) / STEPS + 0.01) p = roam = double(train.at) / STEPS;
        }
        if (!runs && ran) { free(); drop = true; }
        // (a wheel that stands pumps no air and lets nothing go: what it holds is let go too)
        const float runs_ = std::clamp(float(train.speed[0] * FIRST / (0.3 * PACE)), 0.f, 1.f);
        air += (runs_ - air) * (1 - s88m::exp(float(-n / (0.3 * sr))));
        if ((!turns && !loose) || air < 0.05f) drop = true;
        ran = runs;
        expect = clk.pos16 + clk.inc16 * n;
        pos = p;
        now = { on, off, turns, loose, inc, p };
        if (turns || loose) go(p + inc * n);
        rodAt = works.rod.arbor >= 0 ? s88m::cos(train.angle[works.rod.arbor] - ROUND * works.rod.when) : 0;
    }
    // the sample something happens on, or the end of the block and more
    int when(double at, int n) const { return int(std::clamp(std::ceil((at - now.p) / now.inc - 1e-5), -1., double(n) + 1)); }
    bool heard(const Event& v) const { return !(now.turns && before(v)); }
    int ahead(const Spec& s, int n, const Clock& clk, const FxCtx& c, Unit::Note* notes) {
        move(s, n, clk, c);
        int out = 0;
        const auto off = [&](const Key& q, int in) { if (out < Unit::NOTES) notes[out++] = { q.to, q.note, 0, in }; };
        const auto all = [&](int in) { for (int k = 0; k < keyed; ++k) off(keys[k], in); keyed = 0; };
        for (int k = 0; k < gone; ++k) off(left[k], 0);
        gone = 0;
        if (drop) all(0);
        drop = false;
        if (!now.turns && !now.loose) return out;
        for (int k = 0; k < train.events; ++k) {
            const Event& e = train.event[k];
            const int at = std::max(0, when(e.at, n));
            if (at >= n) break;
            if (now.turns && at >= now.off) break;
            if (!(now.loose || gate || at >= now.on) || !heard(e)) continue;
            if (e.kind == OVER || e.kind == SHUT) {
                int kept = 0;
                for (int q = 0; q < keyed; ++q) if (keys[q].key == e.key) off(keys[q], at); else keys[kept++] = keys[q];
                keyed = kept;
                continue;
            }
            Unit::Note some[REEDS];
            const int most = posts(s, c, drawn(s, c, e), at, some);
            for (int q = 0; q < most; ++q) {
                if (out + KEYS + 1 >= Unit::NOTES) break; // (room is kept to let all of them go)
                // (a key that is down is pressed again: it comes up first, and is held for as long as the new note says, as in a pattern)
                for (int d = 0; d < keyed; ++d) if (keys[d].to == some[q].to && keys[d].note == some[q].note) { off(keys[d], at); keys[d] = keys[--keyed]; break; }
                if (keyed == KEYS) break;
                notes[out++] = some[q];
                keys[keyed++] = { e.key, some[q].to, some[q].note, e.kind == PLUCK ? 0 : e.kind == STRIKE ? e.wheel + 1 : -1 - e.wheel };
            }
        }
        if (now.turns && now.off <= n) all(std::min(now.off, n - 1));
        return out;
    }
    void run(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
        hits = 0;
        if (!moved) move(s, n, clk, c);
        moved = false;
        const int struck = c.struck ? c.struck->n : 0, low = c.lowest >= 0 ? c.lowest : c.note;
        wasHeld = c.held && low >= 0 && low < CRANK;
        const auto [on, off, turns, loose, inc, p] = now;
        const bool goes = turns || loose;
        if (asleep(s, n, goes) && struck == 0 && !goes) { std::fill_n(L, n, 0.f); std::fill_n(R, n, 0.f); return; }
        for (int i = 0; i < n;) {
            int to = n;
            for (int k = 0; k < struck; ++k) { // by hand
                const auto& q = c.struck->now[k];
                const int at = q.at - c.struckFrom;
                if (at == i && q.note >= CRANK) {
                    steel[nearest(s, q.note)].pluck(0.05f + 0.28f * (std::isfinite(c.velocity) ? std::clamp(c.velocity, 0.f, 1.f) : 0.5f));
                } else if (at > i) to = std::min(to, at);
            }
            if (turns) {
                if (i == off && gate) { gate = false; free(); }
                if (i == on) gate = true;
                if (on > i) to = std::min(to, on);
                if (off > i) to = std::min(to, off);
            }
            if (goes) {
                int consumed = 0;
                for (; consumed < train.events; ++consumed) {
                    const Event& v = train.event[consumed];
                    const int at = when(v.at, n);
                    if (at > i) { to = std::min(to, at); break; }
                    acts = i;
                    if ((loose || gate) && heard(v)) { const Event w = drawn(s, c, v); if (v.kind <= MISS && v.lane != DRUM) let(v, w); act(s, c, w); }
                    acts = -1;
                }
                train.heard(consumed);
            }
            sound(s, L + i, R + i, to - i);
            i = to;
        }
        if (off == n) { gate = false; free(); }
        if (goes) pos = p + inc * n;
        if (loose) roam = pos;
    }
    // the tongue that is on a key, or the same key an octave or more away
    static int nearest(const Spec& s, int note) {
        int lane = note - s.low;
        while (lane < 0) lane += 12;
        while (lane >= TONGUES) lane -= 12;
        return lane;
    }
    void free() { rub.goal = 0; for (Tongue& t : steel) t.held = false; for (auto& row : reed) for (Reed& o : row) o.goal = 0; }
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
    if (State* t = state.load(std::memory_order_acquire)) {
        t->run(s, L, R, n, clk, c);
    }
}
int Unit::ahead(const Spec& s, int n, const Clock& clk, const FxCtx& c, Note* notes) {
    State* t = state.load(std::memory_order_acquire);
    if (!t) return 0;
    // (what the track's voices will say of its keys is not known yet: what they said last, and the keys that fall in this block)
    FxCtx x = c;
    x.held = t->wasHeld || c.held;
    for (int k = 0; c.struck && k < c.struck->n; ++k) if (c.struck->now[k].note < State::CRANK) x.held = true;
    if (c.lowest == LET) x.held = false;
    x.note = x.lowest = x.held ? 0 : -1;
    return t->ahead(s, n, clk, x, notes);
}
float Unit::rod() const {
    const State* t = state.load(std::memory_order_acquire);
    return t ? float(t->rodAt) : 0;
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
    for (int c = 0; c < CAMS; ++c) r.struck[c] = std::sqrt(t->anvil[c].power());
    r.rod = float(t->rodAt);
    for (int i = 0; i < TONGUES; ++i) r.ring[i] = uint8_t(std::min(255.f, 512 * std::sqrt(t->steel[i].power())));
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
    std::map<uint32_t, Event> open; // (what is over says whose it was)
    const Hand none;
    t->begin(s.works, long(std::floor(from16 * STEPS)) - Train::warm(s.works) * STEPS);
    while (double(t->at) / STEPS < to16 + 0.5 && out.size() < 40000) {
        t->step(s.works, none);
        if (t->events < Train::QUEUE / 2 && t->at % STEPS) continue;
        // (one that falls between two steps may yet be told: the last few wait)
        int n = 0;
        for (; n < t->events && t->event[n].at < double(t->at - 1) / STEPS; ++n) {
            Event e = t->event[n];
            if (e.kind == PLUCK || e.kind == STRIKE || e.kind == BREATH) open[e.key] = e;
            else if (e.kind == OVER || e.kind == SHUT) {
                const auto o = open.find(e.key);
                if (o == open.end()) continue;
                e.pin = o->second.pin; e.lane = o->second.lane; e.wheel = o->second.wheel; e.meant = o->second.meant;
                open.erase(o);
            }
            if (e.at >= from16 && e.at < to16) out.push_back(e);
        }
        t->heard(n);
    }
    return out;
}

} // namespace fourth
} // namespace s88
