// THE FOURTH HAND (docs/FOURTH-HAND.md): the machine in an insert. The movement is worked out a piece at a time ahead of
// the sound, and each thing that happens is heard on its own sample.
#include "FourthHand.h"
#include "FxPack.h"
#include "Insert.h"
#include "Json.h"
#include "fourth/Steel.h"

namespace s88 {
namespace fourth {

static std::atomic<uint32_t> serials { 0 };

std::shared_ptr<const Spec> read(const std::string& text) {
    bool ok = false;
    const Json all = Json::parse(text, &ok), none = Json::object(), &j = ok && all.isObject() ? all : none;
    const auto n = [](const Json& o, const char* key, double rest, double lo, double hi) {
        const double v = o[key].num(rest);
        return std::isfinite(v) ? std::clamp(v, lo, hi) : rest;
    };
    auto s = std::make_shared<Spec>();
    s->serial = ++serials;
    Works& w = s->works;
    for (int q = 0; q < WHEELS; ++q) {
        const Json& from = j["wheels"][q];
        Wheel& g = w.wheel[q];
        g.teeth = int(n(from, "teeth", 16, 5, 32));
        g.start = float(n(from, "start", 0, 0, 1));
        for (const Json& p : from["pins"].isArray() ? from["pins"].items() : Json::Array {}) {
            if (g.pins >= PINS) break;
            if (!p.isObject()) continue;
            Pin& to = g.pin[g.pins++]; // (one for each in the song, so its place in the list is its place here)
            const double turn = n(p, "turn", 0, -1e6, 1e6);
            to.turn = float(turn - std::floor(turn));
            to.high = float(n(p, "high", 0.2, 0.04, 0.4));
            to.lane = p["drum"].num(0) != 0 ? DRUM : int(n(p, "tongue", 12, 0, TONGUES - 1));
        }
    }
    const Json &comb = j["comb"], &drive = j["drive"], &hammer = j["hammer"];
    w.gap = n(comb, "gap", 0.04, 0, 0.3);
    w.stiff = n(comb, "stiff", 2, 0.5, 20);
    w.clamped = comb["held"].num(0) != 0;
    w.direct = drive["direct"].num(0) != 0;
    w.fly = 30 * s88m::pow(6. / 30, n(drive, "fly", 50, 0, 100) / 100); // (heavier is slower: 30 to 6 rad/s)
    w.late = beatError(n(drive, "error", 0, 0, 190));
    w.spring = STOCK_SPRING * n(hammer, "spring", 100, 0, 150) / 100;
    s->low = int(n(j, "low", 60, 24, 84));
    s->felt = float(n(j, "felt", 0, 0, 100) / 100);
    s->board = float(n(j, "board", 50, 0, 100) / 100);
    s->skin = float(n(hammer, "skin", 62, 42, 220));
    s->pad = float(n(hammer, "pad", 20, 0, 100) / 100);
    s->level = float(n(j, "level", 80, 0, 100) / 80);
    return s;
}

struct Unit::State {
    double sr = 48000;
    uint32_t serial = 0;                 // the last Spec that was looked at
    Works works;                         // the movement the pieces are of
    Piece piece[2];                      // the one that is heard, and the one before it (for the picture)
    int now = 0, next = 0;
    double expect = -1, pos = 0, open = 0;
    bool ran = false, gate = false, fresh = true, lost = true; // lost: the pieces were not kept up while nothing was heard
    float keys[TONGUES] = {}, felt = -1, hz = -1, pad = -1; // what the steel and the skin were made for
    float lastBoard = 0, stop = 0.99f, fall = 0.9997f, lend = SYMPATHY;
    Tongue steel[WHEELS][TONGUES];
    Board board;
    Skin skin;
    float level = 1, wood = 0.5f, sum = 0;
    int idle = 0;
    Unit::Hit hit[Unit::HITS];           // this block's, for a rack's cords
    int hits = 0, on = -1;               // on: the sample that act() is at, or -1, where it goes over what has been

    // ---- its settings
    void rate(double to) {
        sr = to;
        for (auto& row : steel) for (Tongue& t : row) t = Tongue {};
        board = Board {};
        skin = Skin {};
        felt = hz = pad = -1;
        halt();
    }
    void halt() {
        hush();
        ran = gate = false;
        fresh = lost = true;
        open = 0;
        expect = -1;
        idle = 0;
        sum = 0;
    }
    void hush() {
        for (auto& row : steel) for (Tongue& t : row) t.still();
        skin.still();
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
            const int note = std::min(127, s.low + i);
            const float key = c.tune && std::isfinite(c.tune[note]) ? c.tune[note] : float(note);
            other |= key != keys[i];
            keys[i] = key;
        }
        if (other) {
            felt = s.felt;
            for (int q = 0; q < WHEELS; ++q) for (int i = 0; i < TONGUES; ++i) {
                Tongue& t = steel[q][i];
                // (two rows cut from one plate are never quite alike)
                t.make(440 * s88m::exp2((keys[i] - 69 + (q ? 0.022f : 0)) / 12), 1 - float(i) / (TONGUES - 1), s.felt, sr);
                const float side = std::clamp((float(i) / (TONGUES - 1) - 0.5f) * 0.5f + (q ? 0.16f : -0.16f), -0.6f, 0.6f);
                t.left = std::sqrt(0.5f * (1 - side));
                t.right = std::sqrt(0.5f * (1 + side));
            }
            lend = lends();
        }
        if (s.skin != hz || s.pad != pad) skin.make(hz = s.skin, pad = s.pad, sr);
    }
    // What the board may lend the tongues. Each gives it back many times over if it is on their note, and in a tuning with
    // many tongues on one note they would keep each other going for ever: half of what that takes is the most
    float lends() const {
        const float own = SYMPATHY * float(48000 / sr);
        float worst = 0;
        for (const auto& row : steel) for (const Tongue& t : row) {
            if (!t.used) continue;
            float all = 0;
            for (const auto& others : steel) for (const Tongue& o : others) {
                if (!o.used) continue;
                const float off = TURN * (o.mode[0].hz - t.mode[0].hz) / float(sr), dies = 6.9077553f / (o.mode[0].ring * float(sr));
                all += 0.5f / std::sqrt(off * off + dies * dies);
            }
            worst = std::max(worst, own * all * board.gain(t.mode[0].hz, sr));
        }
        return worst > 0.5f ? own * 0.5f / worst : own;
    }

    // ---- its movement
    static long pieceAt(double pos) { return long(std::floor(pos / PIECE)); }
    // these works, or others: then what was worked out is no use
    bool changed(const Spec& s) {
        if (s.serial == serial) return false;
        serial = s.serial;
        if (s.works == works) return false;
        works = s.works;
        return true;
    }
    void have(long number) {
        if (piece[now].number != number) now ^= 1;
        Train::solve(works, number, piece[now]);
        next = 0;
    }
    // at a place in the piece it has: what is before it has been. Which tongues have a pin on them is found again
    void find(double p) {
        for (auto& row : steel) for (Tongue& t : row) t.held = false;
        const Piece& o = piece[now];
        for (next = 0; next < o.events && o.event[next].at < p - 1e-9; ++next) {
            const Event& v = o.event[next];
            if (v.lane != DRUM && gate) steel[v.wheel][v.lane].held = v.kind == TOUCH;
        }
    }

    // The song is somewhere else. What would still ring there is made to: each pluck of the last eight pieces, as far
    // on in its ringing as it would be. What a tongue lends its neighbours through the board is left out
    void jump(double p, double inc) {
        hush();
        constexpr double NEVER = -1e300;
        double at[WHEELS][TONGUES], drumAt = NEVER; // (samples from here)
        for (auto& row : at) std::fill(row, row + TONGUES, NEVER);
        const auto sample = [&](double when) { return std::ceil((when - p) / inc - 1e-5); };
        // (a pin that stands on the first beat may let go a hair before it: it is heard now, not lost)
        Event hair[8];
        int hairs = 0;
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
        // (the first beat's hammer may fall in the piece before the song)
        const long here = pieceAt(p), first = here < 0 ? here : std::max(-1L, here - 8);
        Train::pieces(works, first, here, [&](long) -> Piece& { return piece[now ^= 1]; }, [&](const Piece& o) {
            for (int e = 0; e < o.events; ++e) {
                const Event& v = o.event[e];
                if (v.at >= p) break;
                if (before(v)) continue;
                if (v.meant >= p - 1e-6 && (v.kind == PLUCK || v.kind == STRIKE)) {
                    if (hairs < 8) hair[hairs++] = v;
                    continue;
                }
                if (v.lane == DRUM) {
                    if (v.kind != STRIKE && v.kind != RATTLE) continue;
                    if (drumAt != NEVER) skin.skip(sample(v.at) - drumAt);
                    drumAt = sample(v.at);
                } else on(v.wheel, v.lane, sample(v.at));
                act(v);
            }
        });
        for (int q = 0; q < WHEELS; ++q) for (int i = 0; i < TONGUES; ++i) on(q, i, 0);
        if (drumAt != NEVER) skin.skip(-drumAt);
        next = 0;
        while (next < piece[now].events && piece[now].event[next].at < p) ++next;
        this->on = 0;
        for (int k = 0; k < hairs; ++k) act(hair[k]);
        this->on = -1;
    }
    static bool before(const Event& v) { return v.meant < -1e-6; } // (the song had not begun)
    void act(const Event& v) {
        if (on >= 0 && hits < Unit::HITS && (v.kind == PLUCK || v.kind == STRIKE)) hit[hits++] = { on, v.lane, v.how };
        if (v.kind == STRIKE || v.kind == RATTLE) {
            skin.strike(v.how, uint32_t(int64_t(std::floor(v.meant * 977)) + v.pin));
            return;
        }
        if (v.lane == DRUM) return;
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
            float l = 0, r = 0, force = 0;
            for (auto& row : steel) for (Tongue& t : row) {
                const float v = t.run(shaken, stop);
                force += v;
                l += v * t.left;
                r += v * t.right;
            }
            const float d = skin.run();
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
    bool asleep(const Spec& s, int n) {
        for (auto& row : steel) for (Tongue& t : row) t.rest();
        board.rest();
        skin.rest();
        if (sum < 1e-9f) sum = 0;
        if (std::fabs(s.level - level) < 1e-7f) level = s.level;
        if (std::fabs(s.board - wood) < 1e-7f) wood = s.board;
        idle = sum < 1e-6f && !(ran && gate) ? std::min(idle + n, 1 << 28) : 0;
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
        const bool turns = runs && (gate || on < n);
        if (runs) {
            const bool jumped = !ran || std::fabs(clk.pos16 - expect) > 0.01, other = changed(s);
            // (nobody at the crank: nothing need be worked out, and what is ringing may ring)
            if (!turns) lost = true;
            else if (jumped && gate) jump(clk.pos16, clk.inc16);
            else if (jumped || lost || other) { have(pieceAt(clk.pos16)); find(clk.pos16); }
            else if (piece[now].number != pieceAt(clk.pos16)) have(pieceAt(clk.pos16));
            if (turns) lost = false;
            expect = clk.pos16 + clk.inc16 * n;
        }
        if (!runs && ran) free();
        ran = runs;
        pos = clk.pos16;
        if (asleep(s, n) && struck == 0 && !turns) { std::fill_n(L, n, 0.f); std::fill_n(R, n, 0.f); return; }
        // the sample something happens on, or the end of the block and more
        const auto when = [&](double at) { return int(std::clamp(std::ceil((at - clk.pos16) / clk.inc16 - 1e-5), -1., double(n) + 1)); };
        for (int i = 0; i < n;) {
            int to = n;
            for (int k = 0; k < struck; ++k) { // by hand
                const auto& q = c.struck->now[k];
                const int at = q.at - c.struckFrom;
                if (at == i && q.note >= CRANK) {
                    int lane = q.note - s.low;
                    while (lane < 0) lane += 12;
                    while (lane >= TONGUES) lane -= 12;
                    steel[0][lane].pluck(0.05f + 0.28f * (std::isfinite(c.velocity) ? std::clamp(c.velocity, 0.f, 1.f) : 0.5f));
                } else if (at > i) to = std::min(to, at);
            }
            if (turns) {
                if (i == off && gate) { gate = false; free(); }
                if (i == on) gate = true;
                if (on > i) to = std::min(to, on);
                if (off > i) to = std::min(to, off);
                if (when(double(piece[now].number + 1) * PIECE) <= i) have(piece[now].number + 1);
                const Piece& p = piece[now];
                for (; next < p.events; ++next) {
                    const int at = when(p.event[next].at);
                    if (at > i) { to = std::min(to, at); break; }
                    this->on = i;
                    if (gate && !before(p.event[next])) act(p.event[next]);
                    this->on = -1;
                }
                const int end = when(double(p.number + 1) * PIECE);
                if (end > i) to = std::min(to, end);
            }
            sound(s, L + i, R + i, to - i);
            i = to;
        }
        if (off == n) { gate = false; free(); }
        pos = clk.pos16 + clk.inc16 * n;
    }
    void free() { for (auto& row : steel) for (Tongue& t : row) t.held = false; }
    static int until(double sixteenths, double inc) { return int(std::min(1e9, std::ceil(std::max(0., sixteenths) / inc - 1e-5))); }
    static constexpr int CRANK = 12, NONE = 2000000000;
    static constexpr float STAND = 0.5f; // how much of the drum the board is given: it stands on it
    // what the board lends each tongue back, unless the tuning makes that too much
    static constexpr float SYMPATHY = 0.00001f;
};

Unit::Unit() = default;
Unit::~Unit() { delete state.exchange(nullptr); }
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
    return !t || (t->idle > int(t->sr * 0.2) && !(t->ran && t->gate));
}
int Unit::hits(Hit* out) const {
    const State* t = state.load(std::memory_order_acquire);
    if (!t) return 0;
    std::copy(t->hit, t->hit + t->hits, out);
    return t->hits;
}
void Unit::report(Report& r) const {
    const State* t = state.load(std::memory_order_acquire);
    r.on = t != nullptr && !t->fresh;
    if (!r.on) return;
    r.turning = t->ran && t->gate;
    r.pos16 = t->pos;
    r.out = t->sum;
    r.drum = std::sqrt(t->skin.power());
    for (int q = 0; q < WHEELS; ++q) for (int i = 0; i < TONGUES; ++i) r.ring[q * TONGUES + i] = std::sqrt(t->steel[q][i].power());
    r.frames = r.events = 0;
    if (!r.turning) return;
    const Piece &is = t->piece[t->now], &was = t->piece[t->now ^ 1];
    const bool two = was.number == is.number - 1;
    const long last = long(std::floor(t->pos * SEEN / PIECE)), first = last - Report::FRAMES + 1;
    r.from16 = double(first) * PIECE / SEEN;
    for (long k = first; k <= last; ++k) {
        const long in = k - is.number * SEEN;
        const Frame none, &f = in >= 0 ? is.frame[std::min(long(SEEN), in)] : two && in >= -SEEN ? was.frame[in + SEEN] : none;
        r.frame[r.frames++] = f;
    }
    const auto add = [&](const Event& e) {
        if (e.kind == TOUCH || e.kind == LIFTED || State::before(e)) return;
        if (r.events == Report::EVENTS) { std::copy(r.event + 1, r.event + Report::EVENTS, r.event); --r.events; }
        r.event[r.events++] = e;
    };
    if (two) for (int k = 0; k < was.events; ++k) add(was.event[k]);
    for (int k = 0; k < t->next && k < is.events; ++k) add(is.event[k]);
}

std::vector<Event> happens(const Spec& s, double from16, double to16) {
    std::vector<Event> out;
    const auto p = std::make_unique<Piece>();
    for (long k = long(std::floor(from16 / PIECE)); double(k * PIECE) < to16 && out.size() < 40000; ++k) {
        Train::solve(s.works, k, *p);
        for (int i = 0; i < p->events; ++i) {
            const Event& e = p->event[i];
            if (e.at >= from16 && e.at < to16) out.push_back(e);
        }
    }
    return out;
}

} // namespace fourth
} // namespace s88
