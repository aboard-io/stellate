// THE SINGER's phrasing (SingerPhrase.h)
#include "SingerPlan.h"
#include "Maths.h"
#include <algorithm>
#include <cctype>
#include <cmath>
#include <map>

namespace s88 {
namespace singer {
namespace {
#include "SingerHabits.inc"
static_assert(sizeof STYLES / sizeof STYLES[0] == STYLES_COUNT, "a style is missing");
static_assert(sizeof CONSONANTS / sizeof CONSONANTS[0] == SOUNDS, "a sound is missing");

constexpr double REST = 0.15;               // s: a silence as long as this ends a phrase
constexpr double WAITED = 0.05;             // s: how late a long note comes
constexpr double ON_TIME = 0.25;            // of all this: what a plain singer does (100 ms off the beat was a mistake, not a manner)

double clip(double x, double a, double b) { return std::max(a, std::min(b, x)); }
double middleOf(std::vector<double> x) {
    if (x.empty()) return 0;
    std::sort(x.begin(), x.end());
    const size_t n = x.size();
    return n % 2 ? x[n / 2] : (x[n / 2 - 1] + x[n / 2]) / 2;
}
bool isLittle(const std::string& w) {
    for (const char* l : LITTLE) if (w == l) return true;
    return false;
}
// One syllable of the song, with all the notes it is sung on
struct Sung {
    double at = 0, end = 0, rest = 0, lasts = 0, midi = 0, breath = 0, held = 0;
    bool stress = false, little = false, opens = false, wordless = false;
    std::string word;
    size_t first = 0, last = 0;             // of its notes
    bool stops(size_t i, size_t n) const { return rest > 0 || breath > 0 || i + 1 == n; }
};
} // namespace

double Chance::normal() {
    double sum = 0;
    for (int i = 0; i < 12; ++i) sum += even();
    return clip(sum - 6, -3.5, 3.5);
}
Chance chanceFor(uint32_t song, Kind kind, int note) {
    uint32_t h = song ^ ((uint32_t(kind) + 1) * 0x9E3779B1u) ^ (uint32_t(note) * 0x85EBCA77u);
    h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
    h = (h ^ (h >> 12)) * 0x297A2D39u;
    return Chance(h ^ (h >> 15));
}
const Style& styleOf(int style) { return STYLES[style >= 0 && style < STYLES_COUNT ? style : 0]; }
const Consonant& consonant(int sound) { return CONSONANTS[sound >= 0 && sound < SOUNDS ? sound : 0]; }

double draw(Chance& c, const double* at, double low, double high) {
    static const double AT[] = { 0.1, 0.25, 0.5, 0.75, 0.9 };
    const double u = low + (high - low) * c.even();
    if (u <= AT[0]) return at[0];
    for (int i = 1; i < 5; ++i) if (u <= AT[i]) return at[i - 1] + (at[i] - at[i - 1]) * (u - AT[i - 1]) / (AT[i] - AT[i - 1]);
    return at[4];
}
double wayTakes(const Style& h, double size, Chance& c, double strength) {
    const double plain = 0.025 + 0.030 * std::min(1.0, std::fabs(size) / 12), far = std::max(std::fabs(size), 0.7);
    const Style::Slide* s = &h.slide[0];
    for (int i = 0; i < h.nSlides; ++i) if (h.slide[i].way == (size > 0 ? 1 : -1) && h.slide[i].from <= far && far < h.slide[i].to) { s = &h.slide[i]; break; }
    const double sung = 1.35 * draw(c, s->takes, 0.15, 0.85);
    return plain + std::min(1.0, 1.2 * strength) * (std::max(sung, plain) - plain);
}
// A consonant's length: towards what singers gave it, and never twice the same
double bySound(double lasts, int sound, bool first, bool leans, bool leads, double syllable, int style, double strength, Chance& c) {
    const Consonant& x = consonant(sound);
    double k = first ? x.first : x.last;
    if (style == PATTER && x.quick > 0 && syllable < 0.35) // (a stop cut short is another stop)
        k = (sound == P || sound == T || sound == K || sound == CH) && leads ? 1 : clip(x.quick / lasts, 0.8, 1);
    k = 1 + strength * (k - 1);
    if (leans && first) k *= 1 + 0.15 * strength;
    return lasts * k * s88m::exp(0.18 * strength * c.normal());
}

Reading atOnce(int style, double strength, uint32_t chance, int note, double over, bool stress, int again) {
    const Style& h = styleOf(style);
    Reading r;
    r.strength = float(clip(strength, 0, 1)); r.style = uint8_t(style); r.song = chance; r.note = note;
    r.leans = r.leads = stress;
    r.early = note & 1;
    r.holds = r.held = r.lasts = 1; // (s: as if she held it)
    Chance c = chanceFor(chance, K_SHAPE, note);
    const double level = h.semitone * 0.55 * over + (stress ? 0.55 : -0.55) * STRESS - std::min(again, 3) + 0.6 * c.normal();
    r.loud = clip(level, -12, 6) * strength;
    return r;
}

std::vector<Reading> readSong(const std::vector<Heard>& notes, const Habits& habits, double lead, int style, double strength, uint32_t chance, bool over) {
    std::vector<Reading> out(notes.size());
    strength = clip(strength, 0, 1);
    if (notes.empty() || strength <= 0) return out;
    const Style& h = styleOf(style);
    // ---- the song as syllables, as her plain plan has them
    Planner plain;
    plain.set(&habits, lead, Vibrato());
    std::vector<Sung> syl;
    for (size_t i = 0; i < notes.size(); ++i) {
        const Heard& n = notes[i];
        // (a tune with no words is one long ah, but each phrase of the score is a new one)
        const bool anew = n.opens && !syl.empty() && syl.back().wordless;
        if (n.carries && !anew && !syl.empty() && n.start - syl.back().end <= GAP) { syl.back().last = i; syl.back().end = n.end; continue; }
        Sung s;
        s.first = s.last = i;
        s.at = n.start; s.end = n.end; s.word = n.word; s.opens = n.opens; s.wordless = n.carries;
        for (int k = 0; n.said && k < n.said->nCore; ++k) s.stress = s.stress || n.said->core[size_t(k)].stress > 0;
        for (char& c : s.word) c = char(std::tolower(uint8_t(c)));
        s.little = isLittle(s.word);
        if (!syl.empty()) {
            Sung& b = syl.back();
            const double pause = s.at - b.end, silence = pause > GAP && n.said ? pause - plain.opening(*n.said, pause) : 0;
            if (silence >= REST) b.rest = silence;
        }
        syl.push_back(s);
    }
    const size_t count = syl.size();
    std::vector<double> longs;
    double sum = 0, weight = 0;
    for (size_t i = 0; i < count; ++i) {
        Sung& s = syl[i];
        s.lasts = i + 1 < count && s.rest <= 0 ? syl[i + 1].at - s.at : s.end - s.at;
        for (size_t n = s.first; n <= s.last; ++n) s.midi += notes[n].midi / double(s.last - s.first + 1);
        longs.push_back(s.lasts);
        sum += s.midi * s.lasts; weight += s.lasts;
    }
    const double usual = middleOf(longs), tune = sum / std::max(weight, 1e-9);
    const auto endsWord = [&](size_t i) { return i + 1 >= count || syl[i + 1].wordless || syl[i].word != syl[i + 1].word || (syl[i].stress && syl[i + 1].stress); };
    const auto lot = [&](const char* kind) { Chance c(chance); c.words(kind); return c; };

    // ---- where she breathes though no rest is written: where the score has a phrase begin, and after a long note, once
    // enough has been sung
    Chance c = lot("breath");
    double since = syl[0].at;
    for (size_t i = 0; i + 1 < count; ++i) {
        Sung& s = syl[i];
        const Sung& after = syl[i + 1];
        if (s.rest > 0) { since = after.at; continue; }
        const double sung = after.at - since, room = after.at - s.at;
        if (!endsWord(i) || (!after.opens && (s.little || room < 0.6 || sung < 1.5))) continue;
        const double want = sung / h.apart * s88m::pow(room / std::max(usual, 0.2), 0.7) * (after.little ? 0.4 : 1.0);
        if (after.opens || want > 1.9 - 0.9 * strength) { s.breath = std::min(draw(c, h.gap, 0.1, 0.5), 0.3 * room); since = after.at; }
    }
    // ---- time: what a leaning note takes, the small ones after it give back, and the phrase comes home
    c = lot("time");
    const bool patter = style == PATTER;
    const double more = 0.5 * s88m::log(STRESSED / UNSTRESSED), most = (patter ? 0.07 : 0.10) * strength + 0.02;
    std::vector<double> late(count, 0.0);
    for (size_t i = 0, begin = 0; i < count; ++i) {
        if (!syl[i].stops(i, count)) continue;
        const size_t n = i + 1 - begin;
        double midi = 0, moved = 0;
        for (size_t j = begin; j <= i; ++j) midi += syl[j].midi / double(n);
        std::vector<double> to, some;
        for (size_t j = begin; j <= i; ++j) {
            const Sung& s = syl[j];
            const bool strong = s.stress && !s.little;
            const double lean = (patter ? (s.lasts < 0.35 ? (strong ? more : -more) : 0) : strong ? 0.05 : -0.03) + 0.006 * (s.midi - midi) + 0.035 * c.normal();
            moved += s.lasts * lean * strength;
            if (j < i) to.push_back(moved);
            some.push_back(s.lasts);
        }
        for (size_t k = 0; k < to.size(); ++k) {
            const double home = to[k] - double(k + 1) / double(n - 1) * to.back() * (patter ? 1.0 : 0.7);
            const double e = s88m::exp(2 * home / most);
            late[begin + 1 + k] += most * (e - 1) / (e + 1);
        }
        const double middle = middleOf(some);
        for (size_t j = begin + 1; j <= i; ++j) { // a long note is waited for, and the small one before it is early
            if (!(syl[j].lasts > 1.7 * middle && syl[j - 1].lasts < 0.7 * syl[j].lasts)) continue;
            late[j] += strength * WAITED * (1 + 0.3 * c.normal());
            if (syl[j - 1].little && j - 1 > begin) late[j - 1] -= strength * 0.7 * WAITED * (1 + 0.3 * c.normal());
        }
        if (begin) late[begin] += strength * 0.03 * c.normal();
        begin = i + 1;
    }
    if (habits.steps > 0) for (double& x : late) x *= ON_TIME;
    // ---- how long each is held, which shake early, and the shape of each one's level
    c = lot("reads");
    bool early = c.even() < 0.5;
    int had[4] = { -1, -1, -1, -1 };
    for (size_t i = 0; i < count; ++i) {
        Sung& s = syl[i];
        for (size_t n = s.first; n <= s.last; ++n) {
            Reading& r = out[n];
            r.holds = (n < s.last ? notes[n + 1].start : s.at + s.lasts) - notes[n].start;
            if (n == s.last) r.holds = std::max(0.55 * r.holds, r.holds - 0.12) - s.breath;
            r.holds = std::round(r.holds * 1000) / 1000; // (a note of just a second is one, however it was added up)
            s.held += r.holds;
            r.early = early;
            early = early != (r.holds >= 1.0);
        }
        const int size = s.stops(i, count) && s.held >= 0.6 ? 3 : s.held < 0.6 ? 0 : s.held < 1.2 ? 1 : 2;
        double u = c.even();
        int kind = 0;
        while (kind < 3 && u > h.shape[size][kind].share) u -= h.shape[size][kind++].share;
        if (size != 0 && had[size] == kind) kind = (kind + 1) % 4;
        had[size] = kind;
        out[s.first].shape = h.shape[size][kind].at;
    }
    for (size_t i = 0; i + 1 < count; ++i) { // a breath before a long phrase is longer and louder
        if (syl[i].rest <= 0 && syl[i].breath <= 0) continue;
        double ahead = 0;
        for (size_t j = i + 1; j < count; ++j) { ahead += syl[j].lasts; if (syl[j].rest > 0 || syl[j].breath > 0) break; }
        Reading& r = out[syl[i + 1].first];
        r.inhale = draw(c, h.breath, 0.2, 0.9) * (1 + 0.25 * std::min(1.0, ahead / 6));
        r.waits = draw(c, h.before, 0.1, 0.5);
        r.inhaleLoud = draw(c, h.breathLoud, 0.1, 0.8) + 2 * std::min(1.0, ahead / 5) - 5 - 6 * (1 - strength);
    }
    // ---- level: high, long and leaning is louder, a phrase falls away, and a word sung again is not sung the same
    c = lot("level");
    struct Before { int times; size_t i; double midi, word; };
    std::map<std::string, Before> heard;
    std::vector<double> level(count, 0.0);
    double phrase = 0.8 * c.normal(), word = 0;
    for (size_t i = 0, begin = 0; i < count; ++i) {
        const Sung& s = syl[i];
        const bool last = s.stops(i, count);
        size_t end = i;
        while (end + 1 < count && syl[end].rest <= 0 && syl[end].breath <= 0) ++end;
        const double along = double(i - begin) / double(std::max<size_t>(end - begin, 1));
        if (i == 0 || endsWord(i - 1)) {
            word = 0.35 * h.leftOver * c.normal();
            const auto at = heard.find(s.word);
            int again = at != heard.end() && i - at->second.i < 12 ? at->second.times : 0;
            word -= std::min(again, 3);
            if (again && std::fabs(word - at->second.word) < 1) word = at->second.word + std::copysign(1.5, word - at->second.word);
            heard[s.word] = { again + 1, i, s.midi, word };
        }
        double lv = h.semitone * 0.55 * (s.midi - tune) + h.doubling * clip(s88m::log2(s.lasts / usual), -1.5, 1.5);
        lv += h.slope * (along - 0.5) + (last ? h.last * 0.7 : 0);
        lv += (s.stress && !s.little ? 0.55 : -0.55) * STRESS * (patter ? 1.3 : 1.0);
        level[i] = lv + phrase + word + 0.6 * c.normal();
        if (last) { begin = i + 1; phrase = 0.8 * c.normal(); }
    }
    const double middle = middleOf(level);
    for (size_t i = 0; i < count; ++i) {
        const Sung& s = syl[i];
        for (size_t n = s.first; n <= s.last; ++n) {
            Reading& r = out[n];
            r.strength = float(strength); r.style = uint8_t(style); r.song = chance; r.note = int(n);
            r.rests = s.rest > 0 || (i + 1 == count && over);
            r.ends = s.rest > 0 || s.breath > 0 || (i + 1 == count && over);
            r.goesOn = n < s.last;
            r.little = s.little; r.leans = s.stress && !s.little; r.leads = s.stress || i == 0;
            r.late = late[i]; r.breath = s.breath;
            r.loud = clip(level[i] - middle, -12, 6) * strength;
            r.held = s.held; r.lasts = s.lasts;
        }
    }
    return out;
}

} // namespace singer
} // namespace s88
