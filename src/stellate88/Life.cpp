#include "Life.h"
#include "Mangles.h"
#include <algorithm>
#include <cstdlib>
#include <mutex>

namespace s88 {

namespace {
constexpr int LINE = 31, WORK = 262144, SETTLES = 12, SKIPS = 32;
enum Kind { LK_LIFE, LK_LTL, LK_LINE, LK_CYC, LK_FLOW, LK_WIRE, LK_ANT, LK_BLOCK, LK_SAND, LK_FIRE };

struct Rule {
    int kind = LK_LIFE, n = 2, born = 1 << 3, stay = 1 << 2 | 1 << 3;
    int r = 1, s0 = 0, s1 = 0, b0 = 0, b1 = 0; // LTL
    int code = 0;                              // LINE
    bool back = false, four = false, table = false;
    int at = 1, add = 0, ants = 1, grow = 0, struck = 0;
    int tab[16] = {}; // an ant's turns, or its table; the blocks'
};

// reads a rule's text (automata.js parse): the word it starts with, then its numbers
struct Reader {
    const std::string& t;
    size_t i = 0;
    bool is(const char* w) { const std::string s = w; if (t.compare(i, s.size(), s) != 0) return false; i += s.size(); return true; }
    bool num(int& v, int digits) { const size_t from = i; v = 0; while (i < t.size() && i - from < size_t(digits) && t[i] >= '0' && t[i] <= '9') v = v * 10 + (t[i++] - '0'); return i > from; }
    int bits() { int m = 0; while (i < t.size() && t[i] >= '0' && t[i] <= '8') m |= 1 << (t[i++] - '0'); return m; }
    bool done() const { return i == t.size(); }
};
bool ruleFrom(const std::string& text, Rule& R) {
    Reader q{ text };
    if (text == "WIRE") { R.kind = LK_WIRE; return true; }
    if (text == "SAND") { R.kind = LK_SAND; return true; }
    if (q.is("BLOCK ")) {
        R.kind = LK_BLOCK;
        for (int& v : R.tab) { if (q.done()) return false; const char c = text[q.i++]; if (c >= '0' && c <= '9') v = c - '0'; else if (c >= 'A' && c <= 'F') v = c - 'A' + 10; else return false; }
        return q.done();
    }
    if (q.is("LTL ")) { R.kind = LK_LTL; return q.num(R.r, 1) && R.r >= 1 && R.r <= 4 && q.is(" S") && q.num(R.s0, 3) && q.is("-") && q.num(R.s1, 3) && q.is(" B") && q.num(R.b0, 3) && q.is("-") && q.num(R.b1, 3) && q.done(); }
    if (q.is("CYC ")) { R.kind = LK_CYC; if (!q.num(R.n, 2) || R.n < 3 || R.n > 24 || !q.is(" ") || !q.num(R.at, 1) || R.at < 1 || R.at > 8) return false; R.four = q.is(" N"); return q.done(); }
    if (q.is("FLOW ")) { R.kind = LK_FLOW; return q.num(R.add, 3) && R.add >= 1 && R.add < 256 && q.done(); }
    if (q.is("FIRE ")) { R.kind = LK_FIRE; return q.num(R.grow, 3) && R.grow <= 100 && q.is(" ") && q.num(R.struck, 3) && q.done(); }
    if (q.is("ANT ")) {
        R.kind = LK_ANT; R.n = 0;
        while (q.i < text.size() && R.n < 16) { const char c = text[q.i]; const int v = c == 'N' ? 0 : c == 'R' ? 1 : c == 'U' ? 2 : c == 'L' ? 3 : -1; if (v < 0) break; R.tab[R.n++] = v; ++q.i; }
        return R.n >= 2 && q.is(" ") && q.num(R.ants, 1) && R.ants >= 1 && R.ants <= 4 && q.done();
    }
    if (q.is("TUR ")) {
        R.kind = LK_ANT; R.table = true;
        for (int k = 0; k < 12; ++k) { if (q.done()) return false; const int v = text[q.i++] - '0'; if (v < 0 || v > (k % 3 == 1 ? 3 : 1)) return false; R.tab[k] = v; }
        return q.done();
    }
    if (q.is("W")) { R.kind = LK_LINE; if (!q.num(R.code, 3) || R.code > 255) return false; R.back = q.is("R"); return q.done(); }
    if (q.is("T")) { R.kind = LK_LINE; R.n = 3; return q.num(R.code, 4) && R.code < 2187 && q.done(); }
    if (q.is("B")) { R.born = q.bits(); if (!q.is("/S")) return false; R.stay = q.bits(); if (q.is("/C") && (!q.num(R.n, 2) || R.n < 2 || R.n > 64)) return false; return q.done(); }
    return false;
}

struct Ant { int c = 0, r = 0, d = 0, s = 0; };

// automata.js begin(), line for line
struct Machine {
    const LifeSpec& o;
    Rule R;
    const int rows, cols, N, W, off;
    const bool wrap;
    std::vector<uint8_t> cells, next, loud, line, side;
    std::vector<Ant> ants;
    std::vector<uint32_t> ring;
    int gen = 0, epoch = 0, digits[7] = {};
    bool flips = false;

    explicit Machine(const LifeSpec& s) : o(s), rows(s.rows), cols(s.cols), N(s.rows * s.cols), W(std::max(s.rows, LINE)), off((W - s.rows) >> 1), wrap(s.wrap != 0),
                                          cells(size_t(N)), next(size_t(N)), loud(size_t(N)), side(size_t(2 * W)) {
        if (!ruleFrom(s.rule, R)) R = Rule();
        if (R.kind == LK_LINE) line.assign(size_t(W * cols), 0);
        flips = R.kind == LK_BLOCK && R.tab[0] == 15;
        for (int k = 0, d = R.code; k < 7; ++k, d /= 3) digits[k] = d % 3;
    }
    uint32_t dice() const { return o.seed + uint32_t(epoch) * 7919u; }
    int at(int r, int c) const {
        if (wrap) return cells[size_t(((r + rows) % rows) * cols + (c + cols) % cols)];
        return r < 0 || c < 0 || r >= rows || c >= cols ? 0 : cells[size_t(r * cols + c)];
    }
    template <class F> int near8(int r, int c, F f) const { int n = 0; for (int y = -1; y <= 1; ++y) for (int x = -1; x <= 1; ++x) if ((x || y) && f(at(r + y, c + x), x, y)) ++n; return n; }

    void show(int i, int v, int was) { cells[size_t(i)] = uint8_t(v); loud[size_t(i)] = uint8_t(v == 0 ? 0 : R.n == 3 ? (v == 2 ? 100 : 65) : was ? 70 : 100); }
    void grow(int from, const std::vector<uint8_t>* only) {
        for (int c = from; c < cols; ++c) {
            auto a = [&](int r) { return int(c > 0 ? line[size_t(r * cols + c - 1)] : side[size_t(r)]); };
            auto b = [&](int r) { return int(c > 1 ? line[size_t(r * cols + c - 2)] : c > 0 ? side[size_t(r)] : side[size_t(W + r)]); };
            auto near = [&](int r) { return wrap ? a((r + W) % W) : r < 0 || r >= W ? 0 : a(r); };
            for (int r = 0; r < W; ++r) {
                const int x = near(r - 1), y = a(r), z = near(r + 1), q = r - off;
                int v = R.n == 3 ? digits[x + y + z] : R.code >> (4 * x + 2 * y + z) & 1;
                if (R.back) v ^= b(r);
                if (only != nullptr && q >= 0 && q < rows && (*only)[size_t(q * cols + c)]) v = (*only)[size_t(q * cols + c)];
                line[size_t(r * cols + c)] = uint8_t(v);
                if (q >= 0 && q < rows) show(q * cols + c, v, y);
            }
        }
    }
    int states() const { return R.kind == LK_WIRE || R.kind == LK_SAND ? 4 : R.kind == LK_FIRE ? 3 : R.kind == LK_FLOW ? 256 : R.kind == LK_LTL || R.kind == LK_BLOCK ? 2 : R.n; }
    void start() {
        gen = 0; ring.clear();
        std::fill(cells.begin(), cells.end(), uint8_t(0)); std::fill(loud.begin(), loud.end(), uint8_t(0)); std::fill(side.begin(), side.end(), uint8_t(0));
        const bool drawn = epoch == 0 && o.drawn, full = R.kind == LK_CYC || R.kind == LK_FLOW || R.kind == LK_SAND;
        if ((!drawn || full) && R.kind != LK_LINE)
            for (int r = 0; r < rows; ++r)
                for (int c = 0; c < cols; ++c) {
                    const uint32_t h = hash32(dice(), uint32_t(c + r * 256), 0x11FE), x = h / 128;
                    uint8_t& v = cells[size_t(r * cols + c)];
                    if (R.kind == LK_CYC) v = uint8_t(x % uint32_t(R.n));
                    else if (R.kind == LK_FLOW) v = uint8_t(x & 255);
                    else if (R.kind == LK_SAND) v = uint8_t(x % 4);
                    else if (int(h % 100) < o.fill) v = uint8_t(R.kind == LK_WIRE ? (x % 6 == 0 ? 1 : 3) : R.kind == LK_ANT ? 1 + x % uint32_t(R.n - 1) : 1);
                }
        if (drawn)
            for (int v : o.cells) {
                const int c = v & 255, r = v >> 8 & 255; int s = v >> 16 & 255;
                if (s == 0) s = R.kind == LK_WIRE || R.kind == LK_SAND ? 3 : 1;
                if (c < cols && r < rows) cells[size_t(r * cols + c)] = uint8_t(std::min(s, states() - 1));
            }
        ants.clear();
        if (R.kind == LK_ANT) for (int i = 0; i < R.ants; ++i) { Ant a; a.c = (2 * i + 1) * cols / (2 * R.ants); a.r = rows >> 1; a.d = i & 3; ants.push_back(a); }
        if (R.kind == LK_LINE) {
            const std::vector<uint8_t> only = cells;
            std::fill(line.begin(), line.end(), uint8_t(0));
            for (int r = 0; r < W; ++r) {
                const uint32_t h = hash32(dice(), uint32_t(r), 0x11FE);
                const int q = r - off, v = drawn ? (q >= 0 && q < rows ? only[size_t(q * cols)] : 0) : int(h % 100) < o.fill ? (R.n == 3 ? 1 + int(h / 128 % 2) : 1) : 0;
                line[size_t(r * cols)] = uint8_t(v);
                if (q >= 0 && q < rows) show(q * cols, v, 0);
            }
            grow(1, &only);
            return;
        }
        if (R.kind == LK_FIRE) strike();
        for (size_t i = 0; i < size_t(N); ++i) {
            const int v = cells[i];
            loud[i] = uint8_t(R.kind == LK_CYC || R.kind == LK_WIRE ? (v == 1 ? 100 : 0) : R.kind == LK_FLOW ? (v < 32 ? 100 : 0) : R.kind == LK_SAND ? (v == 3 ? 60 : 0) : R.kind == LK_FIRE ? (v == 2 ? 100 : 0) : v ? 100 : 0);
        }
        for (const Ant& a : ants) loud[size_t(a.r * cols + a.c)] = 100;
    }
    void strike() {
        if (std::find(cells.begin(), cells.end(), uint8_t(2)) != cells.end()) return;
        const int from = int(hash32(dice(), uint32_t(gen), 0xF19E) % uint32_t(N));
        for (int k = 0; k < N; ++k) { uint8_t& v = cells[size_t((from + k) % N)]; if (v == 1) { v = 2; return; } }
    }
    void step() {
        ++gen;
        switch (R.kind) {
        case LK_LIFE:
            for (int r = 0; r < rows; ++r) for (int c = 0; c < cols; ++c) {
                const size_t i = size_t(r * cols + c); const int v = cells[i];
                const int n = v <= 1 ? near8(r, c, [](int q, int, int) { return q == 1; }) : 0;
                next[i] = uint8_t(v == 0 ? R.born >> n & 1 : v == 1 && (R.stay >> n & 1) ? 1 : (v + 1) % R.n);
                loud[i] = uint8_t(next[i] != 1 ? 0 : v == 1 ? 70 : 100);
            }
            cells.swap(next); break;
        case LK_LTL:
            for (int r = 0; r < rows; ++r) for (int c = 0; c < cols; ++c) {
                const size_t i = size_t(r * cols + c); const int v = cells[i]; int n = 0;
                for (int y = -R.r; y <= R.r; ++y) for (int x = -R.r; x <= R.r; ++x) if (x || y) n += wrap ? cells[size_t(((r + y + 4 * rows) % rows) * cols + (c + x + 4 * cols) % cols)] : at(r + y, c + x);
                next[i] = v ? n >= R.s0 && n <= R.s1 : n >= R.b0 && n <= R.b1;
                loud[i] = uint8_t(!next[i] ? 0 : v ? 70 : 100);
            }
            cells.swap(next); break;
        case LK_LINE:
            for (int r = 0; r < W; ++r) { const uint8_t last = line[size_t(r * cols + cols - 1)]; side[size_t(W + r)] = cols > 1 ? line[size_t(r * cols + cols - 2)] : side[size_t(r)]; side[size_t(r)] = last; }
            grow(0, nullptr); break;
        case LK_CYC:
            for (int r = 0; r < rows; ++r) for (int c = 0; c < cols; ++c) {
                const size_t i = size_t(r * cols + c); const int v = cells[i], to = (v + 1) % R.n;
                const int n = near8(r, c, [&](int q, int x, int y) { return q == to && !(R.four && x && y) && (wrap || (r + y >= 0 && r + y < rows && c + x >= 0 && c + x < cols)); });
                next[i] = uint8_t(n >= R.at ? to : v); loud[i] = next[i] == 1 && v != 1 ? 100 : 0;
            }
            cells.swap(next); break;
        case LK_FLOW:
            for (int r = 0; r < rows; ++r) for (int c = 0; c < cols; ++c) {
                const size_t i = size_t(r * cols + c); int n = 0;
                for (int y = -1; y <= 1; ++y) for (int x = -1; x <= 1; ++x) n += at(r + y, c + x);
                const int v = n / 9 + R.add; next[i] = uint8_t(v & 255); loud[i] = v > 255 ? 100 : 0;
            }
            cells.swap(next); break;
        case LK_WIRE:
            for (int r = 0; r < rows; ++r) for (int c = 0; c < cols; ++c) {
                const size_t i = size_t(r * cols + c); const int v = cells[i];
                const int n = v == 3 ? near8(r, c, [](int q, int, int) { return q == 1; }) : 0;
                next[i] = uint8_t(v == 1 ? 2 : v == 2 ? 3 : v == 3 && (n == 1 || n == 2) ? 1 : v); loud[i] = next[i] == 1 ? 100 : 0;
            }
            cells.swap(next); break;
        case LK_ANT:
            std::fill(loud.begin(), loud.end(), uint8_t(0));
            for (int k = 0; k < cols; ++k) for (Ant& a : ants) {
                static const int DR[4] = { 1, 0, -1, 0 }, DC[4] = { 0, 1, 0, -1 };
                const size_t i = size_t(a.r * cols + a.c); const int v = cells[i]; int turn, to;
                if (R.table) { const int q = 3 * (2 * a.s + v); to = R.tab[q]; turn = R.tab[q + 1]; a.s = R.tab[q + 2]; } else { turn = R.tab[v]; to = (v + 1) % R.n; }
                cells[i] = uint8_t(to); loud[i] = to ? 100 : 70; a.d = (a.d + turn) & 3;
                int r = a.r + DR[a.d], c = a.c + DC[a.d];
                if (wrap) { r = (r + rows) % rows; c = (c + cols) % cols; } else if (r < 0 || c < 0 || r >= rows || c >= cols) { a.d = (a.d + 2) & 3; r = a.r; c = a.c; }
                a.r = r; a.c = c;
            }
            break;
        case LK_BLOCK: {
            next = cells;
            const int o1 = gen & 1 ? 0 : 1; const bool turn = flips && !(gen & 1);
            for (int r = o1; r < rows; r += 2) for (int c = o1; c < cols; c += 2) {
                int r1 = r + 1, c1 = c + 1;
                if (r1 >= rows) { if (!wrap || (rows & 1)) continue; r1 = 0; }
                if (c1 >= cols) { if (!wrap || (cols & 1)) continue; c1 = 0; }
                const int p[4] = { r * cols + c, r * cols + c1, r1 * cols + c, r1 * cols + c1 }; int v = 0;
                for (int k = 0; k < 4; ++k) v |= (cells[size_t(p[k])] & 1) << k;
                const int w = flips ? (turn ? R.tab[15 - v] : 15 - R.tab[v]) : R.tab[v];
                for (int k = 0; k < 4; ++k) next[size_t(p[k])] = uint8_t(w >> k & 1);
            }
            for (size_t i = 0; i < size_t(N); ++i) loud[i] = uint8_t(!next[i] ? 0 : cells[i] ? 70 : 100);
            cells.swap(next); break;
        }
        case LK_SAND: {
            std::fill(loud.begin(), loud.end(), uint8_t(0));
            bool fell = false;
            for (int drop = 0; drop < 64 && !fell; ++drop) {
                cells[size_t(hash32(dice(), uint32_t(gen), uint32_t(drop), 0x5A4D) % uint32_t(N))]++;
                for (bool more = true; more;) {
                    more = false;
                    for (int i = 0; i < N; ++i) if (cells[size_t(i)] >= 4) {
                        cells[size_t(i)] = uint8_t(cells[size_t(i)] - 4); more = fell = true;
                        loud[size_t(i)] = uint8_t(std::min(100, (loud[size_t(i)] ? loud[size_t(i)] : 45) + 15));
                        const int r = i / cols, c = i % cols;
                        if (r > 0) cells[size_t(i - cols)]++;
                        if (r < rows - 1) cells[size_t(i + cols)]++;
                        if (c > 0) cells[size_t(i - 1)]++; else if (wrap) cells[size_t(i + cols - 1)]++;
                        if (c < cols - 1) cells[size_t(i + 1)]++; else if (wrap) cells[size_t(i - cols + 1)]++;
                    }
                }
            }
            break;
        }
        case LK_FIRE:
            for (int r = 0; r < rows; ++r) for (int c = 0; c < cols; ++c) {
                const size_t i = size_t(r * cols + c); const int v = cells[i]; const uint32_t h = hash32(dice(), uint32_t(gen), uint32_t(i), 0xF14E);
                const bool hot = v == 1 && near8(r, c, [](int q, int, int) { return q == 2; }) > 0;
                next[i] = uint8_t(v == 2 ? 0 : v == 1 ? (hot || int(h % 1000) < R.struck ? 2 : 1) : int(h % 100) < R.grow ? 1 : 0);
            }
            cells.swap(next); strike();
            for (size_t i = 0; i < size_t(N); ++i) loud[i] = cells[i] == 2 ? 100 : 0;
            break;
        }
    }
    bool sounds() const { return std::any_of(loud.begin(), loud.end(), [](uint8_t v) { return v > 0; }); }
    bool wake() { for (int k = 0; !sounds(); ++k) { if (k == SKIPS) return false; step(); } return true; }
    uint32_t mark() const {
        uint32_t h = 2166136261u;
        auto eat = [&](int v) { h = (h ^ uint32_t(v)) * 16777619u; };
        for (uint8_t v : R.kind == LK_LINE ? line : cells) eat(v);
        for (uint8_t v : side) eat(v);
        for (const Ant& a : ants) { eat(a.c); eat(a.r); eat(a.d); eat(a.s); }
        if (R.kind == LK_BLOCK) eat(gen & 1);
        return h;
    }
    bool settled() {
        if (R.kind == LK_SAND || R.kind == LK_FIRE) return false;
        const uint32_t m = mark();
        const bool was = std::find(ring.begin(), ring.end(), m) != ring.end();
        ring.push_back(m);
        if (int(ring.size()) > SETTLES) ring.erase(ring.begin());
        return was;
    }
    bool renew() { for (int k = 0; k < 16; ++k) { ++epoch; start(); if (wake()) return true; } return false; }
};
} // namespace

std::vector<LifePicture> lifePictures(const LifeSpec& s0, int most, bool& ended) {
    LifeSpec s = s0;
    s.rows = std::clamp(s.rows, 1, lifeRows); s.cols = std::clamp(s.cols, 1, lifeCols);
    const int all = std::max(64, std::min(1024, WORK / (s.rows * s.cols)));
    if (most <= 0 || most > all) most = all;
    std::vector<LifePicture> out;
    Machine m(s);
    ended = false;
    auto keep = [&] { out.push_back({ m.cells, m.loud }); };
    m.start();
    if (!m.wake()) { m.start(); if (s.end != LE_NEW || !m.renew()) { keep(); ended = true; return out; } }
    m.settled(); keep();
    while (int(out.size()) < most) {
        m.step();
        const bool alive = m.wake(), still = m.settled();
        if (alive && (!still || s.end == LE_HOLD)) { keep(); continue; }
        if (s.end != LE_NEW || !m.renew()) { ended = true; return out; }
        m.settled(); keep();
    }
    return out;
}

void lifeNotes(const LifePicture& p, int rows, int cols, const LifeVoice& o, std::vector<LifeNote>& out) {
    const int most = std::max(1, o.most);
    std::vector<int> open(size_t(rows), -1), on;
    std::vector<uint8_t> pick(size_t(rows), 0);
    for (int c = 0; c < cols; ++c) {
        on.clear();
        std::fill(pick.begin(), pick.end(), uint8_t(0));
        for (int r = 0; r < rows; ++r) if (p.loud[size_t(r * cols + c)] >= (o.fresh ? 100 : 1)) on.push_back(r);
        const int n = int(on.size());
        if (n <= most) for (int r : on) pick[size_t(r)] = 1;
        else if (most == 1) pick[size_t(on[size_t(n - 1)])] = 1;
        else for (int i = 0; i < most; ++i) pick[size_t(on[size_t(i * (n - 1) / (most - 1))])] = 1;
        for (int r = 0; r < rows; ++r) {
            if (!pick[size_t(r)]) { open[size_t(r)] = -1; continue; }
            if (o.join && open[size_t(r)] >= 0) { out[size_t(open[size_t(r)])].len++; continue; }
            open[size_t(r)] = int(out.size());
            LifeNote x;
            x.c = int16_t(c); x.r = int16_t(r);
            x.v = uint8_t(std::clamp(o.flat ? o.v : o.v * p.loud[size_t(r * cols + c)] / 100, 1, 127));
            out.push_back(x);
        }
    }
}

std::shared_ptr<const LifeRun> lifeRun(const LifeSpec& s0, const LifeVoice& o) {
    LifeSpec s = s0;
    s.rows = std::clamp(s.rows, 1, lifeRows); s.cols = std::clamp(s.cols, 1, lifeCols);
    std::string key = s.rule;
    for (int v : { s.rows, s.cols, s.wrap, s.fill, s.end, int(s.seed), int(s.drawn), o.most, o.join, o.v, o.flat, o.fresh }) key += ' ' + std::to_string(v);
    for (int v : s.cells) key += ',' + std::to_string(v);
    static std::mutex lock;
    static std::vector<std::pair<std::string, std::shared_ptr<const LifeRun>>> kept; // the newest last
    {
        const std::lock_guard<std::mutex> hold(lock);
        for (const auto& k : kept) if (k.first == key) return k.second;
    }
    auto run = std::make_shared<LifeRun>();
    bool ended = false;
    for (const LifePicture& p : lifePictures(s, 0, ended)) { run->first.push_back(int(run->notes.size())); lifeNotes(p, s.rows, s.cols, o, run->notes); }
    run->first.push_back(int(run->notes.size()));
    run->holds = ended && s.end == LE_HOLD;
    const std::lock_guard<std::mutex> hold(lock);
    kept.emplace_back(key, run);
    if (kept.size() > 32) kept.erase(kept.begin());
    return run;
}

} // namespace s88
