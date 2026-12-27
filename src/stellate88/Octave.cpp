// AN OCTAVE THAT IS NOT TWELVE KEYS (docs/TUNING-OCTAVES.md): how a tuning lays the notes of the octave on the keys, and which
// key each note of a scale or a chord is on. A song in twelve has none of this (Song::oct and Track::oct are null), and every
// sum is by 12 as it always was. The page has the same: S88TuningLine.octave (ui/os/music/tuning-line.js); a test holds the two
// to each other (tests/tuning-octaves.test.mjs).
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdlib>

namespace s88 {
namespace {
inline int floorDiv(int a, int b) { return a >= 0 ? a / b : -((-a + b - 1) / b); }
inline int pmod(int a, int b) { return a - b * floorDiv(a, b); }
inline int nearest(double x) { return int(std::floor(x + 0.5)); }

// where a half step over a note stands in the chain of fifths, as it is mostly spelt: Db D Eb E F F# G Ab A Bb B
constexpr int FIFTHS[12] = { 0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5 };

// the cents of a key from the tuning's first, as Scala.cpp's table has it
struct Laid {
    std::vector<double> scale;
    std::vector<int> map;
    int size = 0, turn = 0;
    double of(int d) const {
        const int n = int(scale.size());
        if (size > 0) {
            int i = pmod(d, size), o = floorDiv(d, size);
            while (!map.empty() && map[size_t(i)] < 0 && i > 0) --i; // (a key that plays nothing: the one below it)
            d = o * turn + (map.empty() ? i : std::max(0, map[size_t(i)]));
        }
        const int g = pmod(d, n);
        return floorDiv(d, n) * scale.back() + (g ? scale[size_t(g - 1)] : 0.0);
    }
};
} // namespace

std::vector<double> notesFine(const std::string& s, size_t most) { // "0 1.5 3.5": as notesWritten reads them, before they go to keys
    std::vector<double> out;
    if (s.empty() || s[0] != '0') return out;
    for (const char* p = s.c_str(); *p;) {
        char* end = nullptr;
        const double v = std::strtod(p, &end);
        if (end == p || (!out.empty() && !(v > out.back())) || v > 48 || out.size() >= most || (*end && *end != ' ')) return {};
        out.push_back(v);
        for (p = end; *p == ' ';) ++p;
    }
    return out;
}

int KeyOctave::home(int pc) const { return 60 + pmod(pc - 60, per); }
double KeyOctave::pitch(int k) const { return double(at[size_t(pmod(k - 60, per))]) + period * floorDiv(k - 60, per); }
int KeyOctave::near(double x) const { // the key that sounds nearest a pitch, the lower of two as near
    int best = 60;
    double off = 1e9;
    for (int i = 0; i < per; ++i) {
        const double a = double(at[size_t(i)]);
        const int o = nearest((x - a) / period), k = 60 + i + o * per;
        const double d = std::fabs(a + period * o - x);
        if (d < off - 1e-4 || (d < off + 1e-4 && k < best)) { off = d; best = k; }
    }
    return best;
}
// how many keys a note t half steps over a key is above it. has: the half steps the chord has (bit 7 its fifth), by which it is spelt
int KeyOctave::over(int root, double t, unsigned has) const {
    const int s = nearest(t);
    if (fifth == 0 || std::fabs(t - s) > 1e-6) return near(pitch(root) + t) - root;
    const int o = floorDiv(s, 12), p = s - o * 12;
    const bool third = has >> 4 & 1, minor = has >> 3 & 1, five = has >> 7 & 1, flat = has >> 6 & 1;
    int f = FIFTHS[p];
    if (p == 3 && third) f = 9;                       // 7#9: its sharp ninth
    if (p == 6 && !five) f = -6;                      // a flat fifth; over a fifth, a sharp eleventh
    if (p == 8 && third && !five) f = 8;              // an augmented fifth
    if (p == 9 && minor && flat && !five) f = -9;     // a diminished seventh
    return f * fifth - per * floorDiv(7 * f, 12) + o * per;
}
int KeyOctave::lifted(int semis) const { return semis < 0 ? -over(60, -semis, 0) : over(60, semis, 0); }
int KeyOctave::spelt(const std::string& name) const { // 'D', 'Bb', 'C^' (a key above C), 'Ev': the key, near 60. -1: no note
    static const int PLACE[7] = { 3, 5, 0, 2, 4, -1, 1 }, HALF[7] = { 9, 11, 0, 2, 4, 5, 7 }; // A B C D E F G: in fifths, in half steps
    if (name.empty()) return -1;
    const int l = (name[0] & ~32) - 'A';
    if (l < 0 || l > 6) return -1;
    int acc = 0, by = 0;
    for (size_t i = 1; i < name.size(); ++i) { acc += name[i] == '#' ? 1 : name[i] == 'b' ? -1 : 0; by += name[i] == '^' ? 1 : name[i] == 'v' ? -1 : 0; }
    if (fifth == 0) return near(60 + HALF[l] + acc) + by;
    const int f = PLACE[l] + 7 * acc;
    return near(60) + f * fifth - per * floorDiv(7 * f, 12) + by;
}
int KeyOctave::half(int k) const { return pmod(nearest(pitch(k)), 12); }

// a scale's notes (half steps from the key) as keys over it
std::vector<int> KeyOctave::laid(const std::vector<double>& notes) const {
    static const int PLACE[7] = { 0, 2, 4, -1, 1, 3, 5 }; // the letters from the key up, in fifths
    std::vector<int> out;
    unsigned has = 0;
    for (double v : notes) has |= 1u << pmod(nearest(v), 12);
    for (size_t i = 0; i < notes.size(); ++i) {
        const int s = nearest(notes[i]);
        int k = -1;
        if (fifth != 0 && notes.size() == 7 && std::fabs(notes[i] - s) < 1e-6) // seven notes: a letter each
            for (int acc : { 0, -1, 1, -2, 2 }) { const int f = PLACE[i] + 7 * acc; if (pmod(7 * f, 12) == s) { k = f * fifth - per * floorDiv(7 * f, 12); break; } }
        if (k < 0) k = over(key, notes[i], has & ~(1u << 4)); // (a scale's third and minor third are both its thirds)
        out.push_back(pmod(k, per));
    }
    std::sort(out.begin(), out.end());
    out.erase(std::unique(out.begin(), out.end()), out.end());
    return out;
}

std::shared_ptr<const KeyOctave> keyOctave(const Json& tuning, int songKey, const std::string& scale, bool always) {
    Laid l;
    for (const auto& c : tuning["scale"].items()) l.scale.push_back(c.num(0));
    std::vector<double> notes = notesFine(scale, 48);
    while (!notes.empty() && notes.back() >= 11.5) notes.pop_back();
    if (notes.empty()) { const std::vector<int> s = scaleSteps(scale); notes.assign(s.begin(), s.end()); }
    auto o = std::make_shared<KeyOctave>();
    const bool tuned = !l.scale.empty() && l.scale.size() <= 256 && l.scale.back() > 0;
    if (!tuned && !always) return nullptr;
    int root = 60;
    if (tuned) {
        root = tuning["keyed"].integer(0) ? 60 + songKey : tuning["root"].integer(60);
        for (const auto& d : tuning["map"].items()) l.map.push_back(d.integer(-1));
        l.size = std::clamp(tuning["size"].integer(0), 0, 256);
        if (l.size == 0) l.size = int(l.map.size());
        if (!l.map.empty()) l.map.resize(size_t(l.size), -1);
        const int n = int(l.scale.size());
        l.turn = tuning["octave"].integer(0) > 0 ? tuning["octave"].integer(0) : n;
        const int keys = l.size > 0 ? l.size : n;
        const double turn = l.of(keys) - l.of(0), times = std::floor(turn / 1200 + 0.5);
        if (!(turn > 0)) return nullptr;
        const bool whole = times >= 1 && std::fabs(turn - 1200 * times) < 35;
        o->per = whole && keys % int(times) == 0 ? keys / int(times) : whole || (keys > 1 && turn >= 600) ? keys : std::clamp(nearest(1200 / turn * keys), 1, 256);
    }
    if (o->per == 12 && !always) return nullptr;
    const int per = o->per;
    o->at.resize(size_t(per));
    for (int i = 0; i < per; ++i) o->at[size_t(i)] = tuned ? float(root + l.of(60 + i - root) / 100) : float(60 + i);
    o->period = tuned ? (l.of(60 + per - root) - l.of(60 - root)) / 100 : 12;
    if (!(o->period > 0)) return nullptr;
    if (per != 12) { // spelt by fifths, where four of them make a third
        bool even = std::fabs(o->period - 12) < 0.35;
        const double step = o->period / per;
        for (int i = 0; i < per; ++i) even = even && std::fabs(double(o->at[size_t(i)]) - double(o->at[0]) - i * step) < 0.01;
        const int f = nearest(7.01955 / step), third = 4 * f - 2 * per;
        const double off = third * step - 4;
        if (even && std::fabs(off) <= 0.3 && (off <= 0 || third == nearest(4 / step)) && 7 * f > 4 * per) o->fifth = f;
    }
    static const char* const KEYS[12] = { "C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B" };
    o->key = pmod(per == 12 ? songKey : o->spelt(KEYS[pmod(songKey, 12)]), per);
    o->songKey = pmod(songKey, 12); o->seven = notes.size() == 7;
    o->steps = per == 12 ? scaleSteps(scale) : o->laid(notes);
    return o;
}

// a chord read as half steps, put on the keys. own: its notes over the root as they are written, where some lie between half steps
Chord KeyOctave::put(const Chord& c, const std::string& root, const std::string& deg, const std::string& bass, const std::string& pedal, const std::vector<double>& own, const std::vector<double>& voiced) const {
    if (per == 12) return c;
    Chord o = c;
    unsigned has = 0;
    for (int k = 0; k < c.n; ++k) has |= 1u << pmod(c.tones[k], 12);
    auto pc = [&](int s, const std::string& name) { const int k = name.empty() ? -1 : spelt(name); return k >= 0 ? k : key + over(key, pmod(s, 12), 0); };
    const int r0 = pmod(c.root - c.lift, 12), up = lifted(c.lift);
    int r = pc(r0 - songKey, root);
    if (!deg.empty()) { // a degree: the scale's own note, or the major scale's, and its signs
        static const char* const R[7] = { "VII", "III", "VI", "IV", "II", "V", "I" };
        static const int V[7] = { 6, 2, 5, 3, 1, 4, 0 };
        size_t i = 0;
        int acc = 0;
        for (; i < deg.size() && (deg[i] == 'b' || deg[i] == '#'); ++i) acc += deg[i] == '#' ? 1 : -1;
        std::string up2;
        for (size_t q = i; q < deg.size(); ++q) up2 += char(deg[q] >= 'a' && deg[q] <= 'z' ? deg[q] - 32 : deg[q]);
        for (int k = 0; k < 7; ++k) if (up2.rfind(R[k], 0) == 0) {
            const std::vector<int> sc = steps.size() == 7 && seven ? steps : laid({ 0, 2, 4, 5, 7, 9, 11 });
            if (sc.size() == 7) { r = key + sc[size_t(V[k])]; r += fifth ? acc * (7 * fifth - 4 * per) : over(r, acc, 0); }
            break;
        }
    }
    const bool fine = own.size() > 1 && own.size() <= size_t(maxTones);
    if (fine) { o.n = int(own.size()); has = 0; for (double v : own) has |= 1u << pmod(nearest(v), 12); }
    for (int k = 0; k < o.n; ++k) o.tones[k] = over(r, fine ? own[size_t(k)] : c.tones[k], has);
    for (int k = 0; k < c.nv; ++k) o.voicing[k] = over(r, k < int(voiced.size()) ? voiced[size_t(k)] : c.voicing[k], has);
    const int b0 = pmod(c.bass - c.lift, 12);
    int b = bass.empty() ? r : pc(b0 - songKey, bass);
    if (bass.empty() && b0 != r0) { b = pc(b0 - songKey, ""); for (int k = 0; k < o.n; ++k) if (pmod(r0 + (fine ? nearest(own[size_t(k)]) : c.tones[k]), 12) == b0) { b = r + o.tones[k]; break; } }
    o.lift = up;
    o.root = pmod(r + up, per);
    o.bass = pmod(b + up, per);
    if (c.pedal >= 0) o.pedal = pmod(pc(pmod(c.pedal - c.lift, 12) - songKey, pedal) + up, per);
    return o;
}

Chord bring(const Chord& c, const KeyOctave* from, const KeyOctave* to) { // a chord of the song on a track that is tuned otherwise: by ear
    if (from == to || to == nullptr) return c;
    Chord o = c;
    auto pitch = [&](int k) { return from != nullptr ? from->pitch(k) : double(k); };
    auto place = [&](int k) { return from != nullptr ? from->home(k) : 60 + k; };
    auto pc = [&](int k) { return pmod(to->near(pitch(place(k))), to->per); };
    const int home = place(c.root), r = to->near(pitch(home));
    o.root = pmod(r, to->per);
    o.bass = c.bass == c.root ? o.root : pc(c.bass);
    for (int k = 0; k < c.n; ++k) o.tones[k] = to->near(pitch(home + c.tones[k])) - r;
    for (int k = 0; k < c.nv; ++k) o.voicing[k] = to->near(pitch(home + c.voicing[k])) - r;
    o.lift = to->near(to->pitch(60) + pitch(60 + c.lift) - pitch(60)) - 60;
    if (c.pedal >= 0) o.pedal = pc(c.pedal);
    return o;
}
} // namespace s88
