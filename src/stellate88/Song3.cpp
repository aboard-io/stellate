// Arrangement playback and scene naming (ui/os/doc/names.js).
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <map>
#include <utility>
#include "Maths.h"

namespace s88 {

// as the screen's schema names them (ui/os/doc/schema.js S.LANE.DSTS); a mangle's parameter is 'MANGLE <index> <param id>'
const char* const LANE_DST_NAMES[LD_COUNT] = { "", "LEVEL", "PAN", "CUTOFF", "RESONANCE", "DRIVE", "ENV", "DECAY", "AGE", "SEND A", "SEND B",
                                               "SEND C", "TABLE X", "TABLE Y", "TABLE Z", "FM AMOUNT", "BEND", "VOWEL", "EQ LOW", "EQ MID", "EQ MID FREQ", "EQ HIGH",
                                               "VELOCITY", "MANGLE", "DEST", "WIND BREATH", "EMBOUCHURE", "WIND TONGUE", "SLIDE", "WIND GROWL",
                                               "FLUTTER", "BRASS MUTE", "VIBRATO", "SUSTAIN PEDAL", "SOSTENUTO", "SOFT PEDAL", "BOW PRESSURE", "BOW SPEED",
                                               "CONTACT POINT", "CONTACT DAMPING", "REED BANK", "REED GAP", "HAND STRIKE", "HEAD PRESSURE",
                                               "HAND ROLL", "SHAKE ENERGY", "HAMMER STRIKE", "STRING PLUCK", "CONTACT HARDNESS", "PICKUP POSITION" };

const char* const LANE_SHAPE_NAMES[LS_COUNT] = { "STEP", "GLIDE", "CURVE", "RISE", "FALL" };

float laneShaped(int shape, float intensity, float prev, float cur, float next, float next2, float x) {
    const float k = std::clamp(intensity, 0.f, 100.f) / 100, u = std::clamp(x, 0.f, 1.f);
    switch (shape) {
    case LS_GLIDE: { // the step's level, then a straight slide into the next over the last k of the step
        if (k <= 0 || u < 1 - k) return cur;
        return cur + (next - cur) * (u - (1 - k)) / k;
    }
    case LS_CURVE: { // a straight line to the next step (k 0) rounded into a 4-point cubic curve through the steps (k 1)
        const float lin = cur + (next - cur) * u;
        const float u2 = u * u, u3 = u2 * u;
        const float cr = 0.5f * (2 * cur + (next - prev) * u + (2 * prev - 5 * cur + 4 * next - next2) * u2 + (3 * cur - prev - 3 * next + next2) * u3);
        return std::clamp(lin + (cr - lin) * k, 0.f, 127.f);
    }
    case LS_RISE: return cur * (1 - k * (1 - u));    // from k of the way down to nothing, up to the level; then the next snaps in
    case LS_FALL: {                                  // the level, then falling away as a pluck does, k of the way to nothing
        constexpr float R = 4, E = 0.98168436f;      // (E: 1 - e^-R)
        return cur * (1 - k * (1 - s88m::exp(-R * u)) / E);
    }
    default: return cur;
    }
}

int laneValue(const LaneDef& l, int local, int pass, int len) {
    const int n = int(l.vals.size());
    if (n <= 0 || len <= 0 || local < 0) return -1;
    // The lane counts from the same launch as the notes. Wrap and reverse on its own pass.
    const int64_t tick = int64_t(pass) * len + local;
    const int64_t cycle = n == len ? pass : tick / n;
    local = int(tick % n);
    if (l.play == LP_ONCE && cycle > 0) { // the first pass, then its last value held
        for (int i = n - 1; i >= 0; --i) if (l.vals[size_t(i)] >= 0) return l.vals[size_t(i)];
        return -1;
    }
    if (l.play == LP_PINGPONG && (cycle & 1)) local = n - 1 - local;
    return l.vals[size_t(local)];
}

int Song::sectionAt(long barIndex, long& into) const {
    into = 0;
    if (sections.empty() || sectionStart.size() != sections.size() + 1) return -1;
    const long total = std::max(1, sectionStart.back());
    barIndex = ((barIndex % total) + total) % total;
    for (size_t i = 0; i < sections.size(); ++i)
        if (barIndex < sectionStart[i + 1]) { into = barIndex - sectionStart[i]; return int(i); }
    return int(sections.size()) - 1;
}

int Song::sceneIndex(const std::string& id) const {
    for (size_t i = 0; i < scenes.size(); ++i) if (scenes[i].id == id) return int(i);
    return -1;
}

Chord homeChord(const Song& s, int scene) {
    const ChordSeq* q = nullptr;
    if (scene >= 0 && scene < int(s.scenes.size()) && s.scenes[size_t(scene)].prog >= 0 && s.scenes[size_t(scene)].prog < int(s.progs.size()))
        q = &s.progs[size_t(s.scenes[size_t(scene)].prog)];
    else if (!s.progs.empty()) q = &s.progs[0];
    if (q != nullptr && q->hasHome) return q->home;
    return chordAt(s, scene, 0);
}

Chord chordAt(const Song& s, int scene, double beat, int* index, int* prog) {
    if (index) *index = -1;
    if (prog) *prog = -1;
    const int requested = scene >= 0 && scene < int(s.scenes.size()) ? s.scenes[size_t(scene)].prog : -1;
    const int p = requested >= 0 && requested < int(s.progs.size()) ? requested : 0;
    const ChordSeq* q = s.progs.empty() ? nullptr : &s.progs[size_t(p)];
    if (q != nullptr && !q->chords.empty() && q->total > 0) {
        if (prog) *prog = p;
        double b = std::fmod(beat, q->total);
        if (!(b >= 0)) b = b < 0 ? b + q->total : 0;
        for (size_t i = 0; i < q->chords.size(); ++i) {
            if (b < q->beats[i] - 1e-9) {
                if (index) *index = int(i);
                return q->chords[i];
            }
            b -= q->beats[i];
        }
        if (index) *index = int(q->chords.size()) - 1;
        return q->chords.back();
    }
    Chord c; // the key's tonic chord, stacked in the scale
    if (s.oct != nullptr) {
        const KeyOctave& o = *s.oct;
        c.root = c.bass = o.key;
        c.n = 3;
        if (o.steps.size() == 7) { c.tones[1] = o.steps[2]; c.tones[2] = o.steps[4]; }
        else {
            const auto& w = s.steps;
            const bool minor = std::find(w.begin(), w.end(), 3) != w.end() && std::find(w.begin(), w.end(), 4) == w.end();
            c.tones[1] = o.over(o.key, minor ? 3 : 4, 0x80); c.tones[2] = o.over(o.key, 7, 0x80);
        }
        return c;
    }
    const auto& sc = s.steps;
    c.root = c.bass = s.key;
    c.n = 3;
    if (sc.size() == 7) { c.tones[1] = sc[2]; c.tones[2] = sc[4]; }
    else {
        const bool minor = std::find(sc.begin(), sc.end(), 3) != sc.end() && std::find(sc.begin(), sc.end(), 4) == sc.end();
        c.tones[1] = minor ? 3 : 4; c.tones[2] = 7;
    }
    return c;
}

// ---- what a new scene is called (docs/STELLATE88.md section 11, "Scene names"): ui/os/doc/names.js, the same algorithm
namespace {
struct SceneMusic { int n = 0, fill = 0; bool drums = false; }; // tracks playing notes; their notes per step x64; drums among them
SceneMusic sceneMusic(const Json& song, const Json& sc) {
    SceneMusic m;
    const Json& tracks = song["tracks"];
    const Json& pats = sc["pats"];
    for (size_t t = 0; t < pats.size(); ++t) {
        const int p = pats[t].integer(-1);
        const Json& tr = tracks[t];
        if (p < 0 || !tr.isObject() || !tr["patterns"].isArray() || !tr["patterns"][size_t(p)].isObject()) continue;
        const Json& q = tr["patterns"][size_t(p)];
        const int notes = q["notes"].isArray() ? int(q["notes"].size()) : 0;
        if (!notes) continue;
        ++m.n;
        m.fill += int(std::floor(double(notes) * 64.0 / double(std::max(1, q["len"].integer(16)))));
        if (tr["mode"].integer(0) == 3) m.drums = true;
    }
    return m;
}
std::string peakWord(const Json& song) {
    const Json& form = song["band"]["form"];
    bool drop = false, chorus = false;
    for (const auto& f : form.items()) { const std::string r = f["role"].str(""); drop = drop || r == "DROP"; chorus = chorus || r == "CHORUS"; }
    return drop ? "DROP" : chorus ? "CHORUS" : form.size() ? "PEAK" : "CHORUS";
}
} // namespace

std::vector<std::string> sceneNames(const Json& song, const std::vector<std::string>& ids) {
    const Json& scenes = song["scenes"];
    auto sceneById = [&](const std::string& id) -> const Json* { for (const auto& sc : scenes.items()) if (sc.isObject() && sc["id"].str("") == id) return &sc; return nullptr; };
    auto want = [&](const std::string& id) { return std::find(ids.begin(), ids.end(), id) != ids.end(); };
    std::vector<const Json*> secs; // the sections whose scene is there
    for (const auto& x : song["sections"].items()) if (x.isObject() && x["scene"].isString() && sceneById(x["scene"].str())) secs.push_back(&x);
    std::vector<std::string> extra; // the ids in no section
    for (const auto& id : ids) { bool in = false; for (const auto& x : song["sections"].items()) in = in || (x.isObject() && x["scene"].str("") == id); if (!in) extra.push_back(id); }
    std::vector<SceneMusic> m, em;
    for (const Json* x : secs) m.push_back(sceneMusic(song, *sceneById((*x)["scene"].str())));
    for (const auto& id : extra) { const Json* sc = sceneById(id); em.push_back(sc ? sceneMusic(song, *sc) : SceneMusic {}); }
    int maxN = 0, maxF = 0;
    bool anyDrums = false;
    for (const auto* v : { &m, &em }) for (const auto& x : *v) { maxN = std::max(maxN, x.n); maxF = std::max(maxF, x.fill); anyDrums = anyDrums || x.drums; }
    const std::string peak = peakWord(song);
    std::vector<std::string> distinctIds;
    for (const Json* x : secs) if (std::find(distinctIds.begin(), distinctIds.end(), (*x)["scene"].str()) == distinctIds.end()) distinctIds.push_back((*x)["scene"].str());
    auto len = [&](size_t k) { return std::max(1, (*secs[k])["bars"].integer(1)) * std::max(1, (*secs[k])["repeat"].integer(1)); };
    bool anyLong = false;
    for (size_t k = 0; k < secs.size(); ++k) anyLong = anyLong || len(k) > 1;
    auto less = [](const SceneMusic& a, const SceneMusic& b) { return a.n < b.n || (a.n == b.n && a.fill < b.fill); };
    std::vector<SceneMusic> order = m;
    std::sort(order.begin(), order.end(), less);
    const SceneMusic mid = order.empty() ? SceneMusic {} : order[(order.size() - 1) / 2];
    auto dense = [&](const SceneMusic& x) { return x.n > 0 && x.n * 4 >= maxN * 3 && x.fill * 8 >= maxF * 7 && less(mid, x); };
    auto sparse = [&](const SceneMusic& x) { return x.n * 2 <= maxN; };
    auto near = [&](int k, int d) { int first = -1; for (int j = k + d; j >= 0 && j < int(secs.size()); j += d) { if (first < 0) first = j; if (len(size_t(j)) > 1) return j; } return first; };
    std::vector<std::string> role(secs.size());
    for (int k = 0; k < int(secs.size()); ++k) {
        const SceneMusic& me = m[size_t(k)];
        const int last = int(secs.size()) - 1, p = near(k, -1), nx = near(k, 1);
        std::string& r = role[size_t(k)];
        if (distinctIds.size() <= 1 && extra.empty()) r = "LOOP";
        else if (maxN == 0) r = "VERSE";
        else if (k == 0 && nx >= 0 && less(me, m[size_t(nx)])) r = "INTRO";
        else if (k == last && p >= 0 && (sparse(me) || less(me, m[size_t(p)]) || (len(size_t(k)) == 1 && anyLong))) r = "OUTRO";
        else if (k > 0 && len(size_t(k)) == 1 && anyLong) r = "FILL";
        else if (dense(me)) r = peak;
        else if (p >= 0 && nx >= 0 && less(m[size_t(p)], me) && less(me, m[size_t(nx)]) && (sparse(m[size_t(p)]) || dense(m[size_t(nx)]))) r = "BUILD";
        else if (anyDrums && !me.drums) r = "BREAKDOWN";
        else if (sparse(me)) r = "BREAK";
        else r = "VERSE";
    }
    auto byMusic = [&](const SceneMusic& x) -> std::string { return maxN == 0 ? "VERSE" : dense(x) ? peak : anyDrums && !x.drums ? "BREAKDOWN" : sparse(x) ? "BREAK" : "VERSE"; };
    std::vector<std::string> base(ids.size());
    for (size_t i = 0; i < ids.size(); ++i) {
        for (size_t k = 0; k < secs.size() && base[i].empty(); ++k) if ((*secs[k])["scene"].str() == ids[i]) base[i] = role[k];
        if (base[i].empty()) {
            const size_t e = size_t(std::find(extra.begin(), extra.end(), ids[i]) - extra.begin());
            base[i] = e < extra.size() ? (secs.empty() && scenes.size() <= 1 ? "LOOP" : byMusic(em[e])) : "VERSE";
        }
    }
    std::vector<std::string> used, out;
    for (const auto& sc : scenes.items()) if (sc.isObject() && !want(sc["id"].str(""))) used.push_back(sc["name"].isString() ? sc["name"].str() : "");
    auto taken = [&](const std::string& n) { return std::find(used.begin(), used.end(), n) != used.end(); };
    for (size_t i = 0; i < ids.size(); ++i) {
        std::string name = base[i];
        for (int k = 2; taken(name); ++k) name = (base[i] + " " + std::to_string(k)).substr(0, 16);
        used.push_back(name);
        out.push_back(name);
    }
    return out;
}

} // namespace s88
