#include "Mangles.h"
#include <map>
#include <set>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstring>
#include "Maths.h"
#include "Mix.h"
#include "MangleProgs.h"

namespace s88 {

// ====================================================================== the table (ui/model.js M.MANGLES mirrors it)
namespace {
constexpr int PO = 1, MO = 2, DR = 8, ALL = PO | MO | DR, PITCHED = PO | MO;
const char* const DIV_LIST = "1/8|1/16|1/32|1/8 T|1/16 T";
const char* const ECHO_LIST = "1/16|1/8 T|1/8|1/8 DOT|1/4 T|1/4|1/4 DOT|1/2|1 BAR";
const char* const WORDS = "AGAIN|UP|SLOW|HEAD|FLIPPED|BACKWARDS|OCTAVES|BUSIER|SPARSER|HALF|PEDAL|WALKS|EIGHTHS|GROWS|LANDS|CARRIES|ANSWER|SHORTER|LATER|LONGER|DOUBLED|PICKUP|NO PICK|PADS|RINGS|CHUGS|PICKS|HATS|RIDE|FILL|STOPS|OUT";
} // namespace

const MangleInfo MANGLES[MG_COUNT] = {
    { "EUCLID", "gen", ALL, nullptr, nullptr, nullptr, nullptr, 7, {
        { "steps", "STEPS", 1, 32, 16, nullptr, "THE CYCLE, IN STEPS (IT CAN RUN AGAINST THE BAR)" },
        { "hits", "HITS", 0, 32, 5, nullptr, "HOW MANY HITS, SPREAD AS EVENLY AS THEY GO" },
        { "rot", "ROTATE", 0, 31, 0, nullptr, "TURN THE PATTERN" },
        { "note", "NOTE", 0, 127, 36, nullptr, "THE NOTE (ON DRUMS: 36 = PAD 1, 37 = PAD 2 AND ON, OR THE PAD FROM 0)" },
        { "vel", "VELOCITY", 1, 127, 100, nullptr, "HOW HARD" },
        { "accent", "ACCENT", 0, 16, 0, nullptr, "ACCENT EVERY NTH HIT (0: NONE)" },
        { "len", "LENGTH", 1, 16, 1, nullptr, "NOTE LENGTH IN STEPS" } },
      "HITS SPREAD EVENLY OVER A CYCLE OF STEPS" },
    { "GROOVE", "gen", DR, "text", "HOUSE", "HOUSE", "A GENRE'S DRUMS (ITS LANES ARE KEPT IN lanes)", 8, {
        { "K", "KICK", 0, 15, 0, nullptr, "THE PAD THE KICK LANE PLAYS" }, { "S", "SNARE", 0, 15, 1, nullptr, "THE PAD THE SNARE LANE PLAYS" },
        { "C", "CLAP", 0, 15, 4, nullptr, "THE PAD THE CLAP LANE PLAYS" }, { "H", "HAT", 0, 15, 2, nullptr, "THE PAD THE CLOSED HAT LANE PLAYS" },
        { "O", "OPEN HAT", 0, 15, 3, nullptr, "THE PAD THE OPEN HAT LANE PLAYS" }, { "T", "TOM", 0, 15, 5, nullptr, "THE PAD THE TOM LANE PLAYS" },
        { "R", "RIDE", 0, 15, 6, nullptr, "THE PAD THE RIDE LANE PLAYS" }, { "B", "BELL", 0, 15, 7, nullptr, "THE PAD THE BELL LANE PLAYS" } },
      "A GENRE'S DRUM LANES (Kx...x... PER LANE), MAPPED TO THE KIT" },
    { "ARP", "gen", PITCHED, nullptr, nullptr, nullptr, nullptr, 5, {
        { "mode", "MODE", 0, 5, 0, "UP|DOWN|UP-DOWN|RANDOM|ORDER|CHORD", "THE ORDER IT PLAYS THE HELD NOTES IN" },
        { "rate", "RATE", 0, 4, 1, DIV_LIST, "HOW FAST" },
        { "oct", "OCTAVES", 1, 4, 1, nullptr, "OVER HOW MANY OCTAVES" },
        { "gate", "GATE", 5, 100, 60, nullptr, "NOTE LENGTH, % OF A STEP" },
        { "latch", "LATCH", 0, 1, 0, "OFF|ON", "KEEP PLAYING AFTER THE KEYS ARE LET GO" } },
      "PLAYS THE NOTES HELD (IN THE PATTERN OR FROM MIDI) ONE AT A TIME" },
    { "PROGRESSION", "gen", PO | MO, "text", "SONG", "SONG", "'SONG' FOLLOWS THE CHORD TRACK; OR ROMAN NUMERALS (i VI III VII) OR CHORDS (Dm7 Bb C/E)", 5, {
        { "bars", "BARS", 1, 8, 2, nullptr, "BARS PER CHORD (YOUR OWN TEXT)" },
        { "style", "STYLE", 0, 5, 0, "BLOCK|STAB|OFFBEAT|STRUM|PAD|ARP", "HOW THE CHORDS ARE PLAYED" },
        { "low", "LOW NOTE", 24, 84, 48, nullptr, "THE LOWEST NOTE OF THE VOICING" },
        { "spread", "SPREAD", 0, 2, 0, nullptr, "OPEN THE VOICING BY OCTAVES" },
        { "vel", "VELOCITY", 1, 127, 90, nullptr, "HOW HARD" } },
      "WRITES THE CHORDS OF A PROGRESSION (A MONO TRACK PLAYS THE ROOTS)" },
    { "ACID", "gen", MO, nullptr, nullptr, nullptr, nullptr, 8, {
        { "seed", "SEED", 1, 999, 1, nullptr, "A NEW NUMBER, A NEW LINE" },
        { "steps", "STEPS", 1, 32, 16, nullptr, "THE LINE'S LENGTH" },
        { "density", "DENSITY", 0, 100, 65, nullptr, "% OF STEPS THAT PLAY" },
        { "slide", "SLIDE", 0, 100, 25, nullptr, "% OF NOTES THAT SLIDE IN" },
        { "accent", "ACCENT", 0, 100, 25, nullptr, "% OF NOTES ACCENTED" },
        { "range", "RANGE", 1, 3, 1, nullptr, "OCTAVES" },
        { "lock", "LOCK", 0, 1, 1, "OFF|ON", "ON: THE SAME LINE EVERY BAR UNTIL THE SEED CHANGES" },
        { "note", "ROOT", 24, 72, 36, nullptr, "THE LINE'S LOWEST ROOT" } },
      "AN ACID LINE IN THE SONG'S SCALE: SLIDES AND ACCENTS" },
    { "THEME", "gen", ALL, "text", "1-..5-..3-.21-..", "Kx...x...x...x...Hx.x.x.x.x.x.x.x.", "A STELLATE THEME: . REST, - HOLD, 1..9 DEGREES, a..i DEGREES BELOW; DRUMS: Kx..X. PER LANE", 4, {
        { "note", "OCTAVE NOTE", 24, 96, 60, nullptr, "WHERE DEGREE 1 SITS" },
        { "follow", "FOLLOW", 0, 2, 0, "DEGREE|SEMITONE|NONE", "HOW IT FOLLOWS THE CHORD TRACK" },
        { "vel", "VELOCITY", 1, 127, 100, nullptr, "HOW HARD" },
        { "len", "GATE", 10, 100, 90, nullptr, "NOTE LENGTH, % OF ITS STEPS" } },
      "PLAYS A THEME IN THE STELLATE LANGUAGE OVER THE CHORD TRACK" },
    { "FOLLOW", "rew", PITCHED, nullptr, nullptr, nullptr, nullptr, 1, {
        { "how", "HOW", 0, 1, 0, "DEGREE|SEMITONE", "DEGREE: MOVE IN THE SCALE; SEMITONE: MOVE THE SHAPE" } },
      "TRANSPOSES NOTES WRITTEN ON THE KEY'S CHORD TO THE CHORD TRACK" },
    { "SCALE", "rew", PITCHED, nullptr, nullptr, nullptr, nullptr, 1, {
        { "how", "HOW", 0, 1, 0, "SNAP|DROP", "NOTES OUT OF THE SCALE: MOVED TO THE NEAREST, OR DROPPED" } },
      "KEEPS NOTES IN THE SONG'S SCALE" },
    { "CHORD", "rew", PO, nullptr, nullptr, nullptr, nullptr, 3, {
        { "kind", "KIND", 0, 7, 0, "TRIAD|SEVENTH|SUS|OPEN|OCTAVE|POWER|SIXTH|NINTH", "THE CHORD BUILT ON EACH NOTE, IN THE SCALE" },
        { "inversion", "INVERSION", 0, 3, 0, nullptr, "THE LOWEST TONES MOVED UP AN OCTAVE" },
        { "spread", "SPREAD", 0, 2, 0, nullptr, "OPEN THE CHORD BY OCTAVES" } },
      "MAKES EVERY NOTE A CHORD" },
    { "HARMONY", "rew", PO, nullptr, nullptr, nullptr, nullptr, 2, {
        { "interval", "INTERVAL", 0, 9, 5, "-OCT|-6TH|-5TH|-4TH|-3RD|+3RD|+4TH|+5TH|+6TH|+OCT", "A SECOND VOICE, IN SCALE DEGREES" },
        { "chance", "CHANCE", 0, 100, 100, nullptr, "% OF NOTES HARMONISED" } },
      "ADDS A HARMONY IN THE SCALE" },
    { "STRUM", "rew", PO, nullptr, nullptr, nullptr, nullptr, 2, {
        { "time", "TIME MS", 0, 120, 25, nullptr, "BETWEEN STRINGS" },
        { "dir", "DIRECTION", 0, 2, 0, "DOWN|UP|ALTERNATE", "LOW TO HIGH, HIGH TO LOW, OR BOTH IN TURN" } },
      "SPREADS A CHORD'S NOTES LIKE A STRUM" },
    { "OCTAVE", "rew", PITCHED, nullptr, nullptr, nullptr, nullptr, 2, {
        { "chance", "CHANCE", 0, 100, 50, nullptr, "% OF NOTES MOVED" },
        { "range", "RANGE", -2, 2, 1, nullptr, "BY HOW MANY OCTAVES (0: UP OR DOWN ONE)" } },
      "MOVES NOTES BY OCTAVES AT RANDOM" },
    { "SLIDE", "rew", MO, nullptr, nullptr, nullptr, nullptr, 2, {
        { "slide", "SLIDE", 0, 100, 30, nullptr, "% OF NOTES THAT SLIDE IN" },
        { "accent", "ACCENT", 0, 100, 25, nullptr, "% OF NOTES ACCENTED" } },
      "ADDS ACID SLIDES AND ACCENTS" },
    { "VELOCITY", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 4, {
        { "curve", "CURVE", -100, 100, 0, nullptr, "SOFTER (-) OR HARDER (+)" },
        { "every", "ACCENT EVERY", 0, 16, 4, nullptr, "ACCENT THE NOTES ON EVERY NTH STEP (0: NONE)" },
        { "amount", "ACCENT", 0, 60, 20, nullptr, "HOW MUCH LOUDER AN ACCENT IS" },
        { "random", "RANDOM", 0, 100, 0, nullptr, "% OF RANDOM VARIATION" } },
      "SHAPES HOW HARD NOTES PLAY" },
    { "HUMANIZE", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 2, {
        { "time", "TIME MS", 0, 40, 8, nullptr, "EARLY OR LATE, AT MOST" },
        { "vel", "VELOCITY %", 0, 50, 10, nullptr, "SOFTER OR HARDER, AT MOST" } },
      "PLAYS A LITTLE LIKE A PERSON" },
    { "THIN", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 2, {
        { "chance", "CHANCE", 0, 100, 30, nullptr, "% OF NOTES DROPPED" },
        { "keep", "KEEP BEATS", 0, 1, 1, "OFF|ON", "NEVER DROP A NOTE ON THE BEAT" } },
      "DROPS NOTES AT RANDOM" },
    { "ROLL", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 3, {
        { "chance", "CHANCE", 0, 100, 25, nullptr, "% OF NOTES ROLLED" },
        { "count", "COUNT", 2, 8, 3, nullptr, "HITS IN A STEP" },
        { "decay", "DECAY", 0, 100, 30, nullptr, "EACH HIT SOFTER BY" } },
      "TURNS NOTES INTO ROLLS" },
    { "ECHO", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 4, {
        { "time", "TIME", 0, 8, 3, ECHO_LIST, "BETWEEN REPEATS" },
        { "repeats", "REPEATS", 1, 8, 2, nullptr, "HOW MANY" },
        { "decay", "DECAY", 0, 100, 40, nullptr, "EACH REPEAT SOFTER BY" },
        { "pitch", "PITCH", -12, 12, 0, nullptr, "SEMITONES PER REPEAT" } },
      "REPEATS NOTES, AS MIDI" },
    { "DEVELOP", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 3, {
        { "word", "WORD", 0, 31, 0, WORDS, "WHAT HAPPENS TO THE BAR (THE STELLATE BAND'S WORDS)" },
        { "every", "EVERY", 1, 16, 4, nullptr, "A CYCLE OF THIS MANY BARS" },
        { "on", "ON BAR", 1, 16, 4, nullptr, "THE BAR OF THE CYCLE IT HAPPENS ON" } },
      "DEVELOPS THE BAR THE WAY THE STELLATE BAND DOES" },
    { "JOIN", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 3, {
        { "gap", "GAP", 0, 8, 1, nullptr, "JOIN NOTES AT MOST THIS MANY STEPS APART (0: TOUCHING)" },
        { "pitch", "PITCH", 0, 2, 0, "SAME|NEAR|ANY", "WHICH NOTES JOIN: THE SAME PITCH, WITHIN A TONE, OR ANY" },
        { "vel", "VELOCITY", 0, 1, 0, "FIRST|LOUDEST", "THE JOINED NOTE'S VELOCITY" } },
      "TIES REPEATED OR NEIGHBOURING NOTES INTO LONGER ONES" },
    { "SPLIT", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 4, {
        { "how", "HOW", 0, 1, 0, "COUNT|GRID", "INTO A COUNT OF PIECES, OR AT EVERY STEP" },
        { "count", "COUNT", 2, 8, 2, nullptr, "PIECES PER NOTE" },
        { "shape", "VELOCITY", 0, 3, 0, "FLAT|FALLING|RISING|ACCENT FIRST", "THE PIECES' VELOCITIES" },
        { "gate", "GATE", 10, 100, 80, nullptr, "EACH PIECE'S LENGTH, %" } },
      "DIVIDES EACH NOTE INTO REPEATS" },
    // (49, MANGLER DESIGN) a design of your own from MANGLER DESIGN: its program, song.micro[prog]; its four settings, as it names them
    { "USER", "rew", ALL, nullptr, nullptr, nullptr, nullptr, 4, {
        { "k1", "K1", 0, 127, 64, nullptr, "THE DESIGN'S FIRST SETTING" },
        { "k2", "K2", 0, 127, 64, nullptr, "THE DESIGN'S SECOND SETTING" },
        { "k3", "K3", 0, 127, 64, nullptr, "THE DESIGN'S THIRD SETTING" },
        { "k4", "K4", 0, 127, 64, nullptr, "THE DESIGN'S FOURTH SETTING" } },
      "A MANGLE OF YOUR OWN, MADE ON DESIGN" },
};

int mangleTypeIndex(const std::string& name) {
    for (int i = 0; i < MG_COUNT; ++i) if (name == MANGLES[i].name) return i;
    return -1;
}

namespace {
std::string q(const char* s) { return Json(std::string(s != nullptr ? s : "")).dump(); }
std::string numStr(double v) { char b[32]; std::snprintf(b, sizeof b, "%g", v); return b; }
} // namespace

std::string manglesTableJson() {
    std::string o = "[";
    for (int i = 0; i < MG_COUNT; ++i) {
        const MangleInfo& m = MANGLES[i];
        if (i) o += ',';
        o += "{\"name\":" + q(m.name) + ",\"kind\":" + q(m.kind) + ",\"modes\":[";
        bool first = true;
        for (int md : { 0, 1, 3 }) if (m.modes & (1 << md)) { if (!first) o += ','; o += std::to_string(md); first = false; }
        o += "],\"text\":";
        o += m.text ? "{\"def\":" + q(m.textDef) + ",\"drums\":" + q(m.textDrums) + ",\"help\":" + q(m.textHelp) + "}" : "null";
        o += ",\"params\":[";
        for (int k = 0; k < m.np; ++k) {
            const MangleParam& p = m.p[k];
            if (k) o += ',';
            o += "{\"id\":" + q(p.id) + ",\"label\":" + q(p.label) + ",\"min\":" + numStr(p.min) + ",\"max\":" + numStr(p.max) + ",\"def\":" + numStr(p.def);
            if (p.list) {
                o += ",\"list\":[";
                std::string s = p.list;
                size_t a = 0;
                bool f2 = true;
                while (true) {
                    const size_t b = s.find('|', a);
                    if (!f2) o += ',';
                    o += q(s.substr(a, b == std::string::npos ? std::string::npos : b - a).c_str());
                    f2 = false;
                    if (b == std::string::npos) break;
                    a = b + 1;
                }
                o += ']';
            }
            o += ",\"help\":" + q(p.help) + "}";
        }
        o += "],\"help\":" + q(m.help) + "}";
    }
    return o + "]";
}

bool mangleFromJson(const Json& j, int key, const std::string& scale, MangleDef& out, const KeyOctave* oct) {
    if (!j.isObject()) return false;
    const int type = mangleTypeIndex(j["type"].str(""));
    if (type < 0) return false;
    const MangleInfo& info = MANGLES[type];
    out.type = type;
    out.on = j["on"].integer(1) ? 1 : 0;
    const Json& p = j["p"];
    for (int k = 0; k < mangleParams; ++k) out.p[k] = k < info.np ? clampf(float(p[info.p[k].id].num(info.p[k].def)), info.p[k].min, info.p[k].max) : 0;
    out.text = info.text ? p["text"].str(p["genre"].str(j["text"].str(info.textDef))) : std::string(); // GROOVE: its genre
    out.text2 = p["lanes"].str("");
    if (type == MG_PROGRESSION && out.text != "SONG") out.chords = parseProgression(out.text, key, scale, oct);
    out.prog = type == MG_USER ? std::clamp(j["prog"].integer(-1), -1, 255) : -1;
    return true;
}

// ---- the note microcode (49, MANGLER DESIGN)
const char* noteVerify(const NoteProg& p) {
    if (p.code.empty()) return "NO INSTRUCTIONS";
    if (int(p.code.size()) > NOTE_MAX) return "MORE THAN 48 INSTRUCTIONS";
    for (const NoteInstr& q : p.code) {
        if (q.op >= NOTE_OPS) return "NO SUCH INSTRUCTION";
        const bool num = q.op != NO_CONST && q.op != NO_IN && q.op != NO_SHL && q.op != NO_SHR && q.op != NO_SEL; // (b may be the number imm)
        if (q.d >= NOTE_REGS || q.a >= NOTE_REGS || q.b > NOTE_REGS || (q.b == NOTE_REGS && !num)) return "NO SUCH REGISTER";
        if (q.op == NO_IN && (q.imm < 0 || q.imm >= NOTE_INS)) return "NO SUCH INPUT";
        if ((q.op == NO_SHL || q.op == NO_SHR) && (q.imm < 0 || q.imm > 31)) return "A SHIFT OF 0 TO 31";
        if (q.op == NO_SEL && (q.imm < 0 || q.imm >= NOTE_REGS)) return "NO SUCH REGISTER";
    }
    return "";
}
NoteProg noteProgFromJson(const Json& m) {
    NoteProg p;
    const Json& nm = m["nm"];
    if (!nm.isArray() || nm.items().size() > size_t(NOTE_MAX)) return p;
    p.gen = m["kind"].str("") == "GEN";
    for (const Json& q : nm.items()) {
        if (!q.isArray() || q.items().size() < 4) return NoteProg{};
        NoteInstr x;
        const double v[5] = { q[0].num(-1), q[1].num(-1), q[2].num(-1), q[3].num(-1), q[4].num(0) };
        for (int k = 0; k < 4; ++k) if (!(v[k] >= 0 && v[k] <= 255 && v[k] == std::floor(v[k]))) return NoteProg{};
        if (!(v[4] >= -2147483648.0 && v[4] <= 2147483647.0 && v[4] == std::floor(v[4]))) return NoteProg{};
        x.op = uint8_t(v[0]); x.d = uint8_t(v[1]); x.a = uint8_t(v[2]); x.b = uint8_t(v[3]); x.imm = int32_t(v[4]);
        p.code.push_back(x);
    }
    p.ok = noteVerify(p)[0] == 0;
    if (!p.ok) p.code.clear();
    return p;
}

// ====================================================================== helpers
void NoteList::sort() { // insertion sort: small lists, no allocation
    for (int i = 1; i < n; ++i) {
        const MNote x = e[i];
        int j = i - 1;
        while (j >= 0 && (e[j].t > x.t || (e[j].t == x.t && e[j].n > x.n))) { e[j + 1] = e[j]; --j; }
        e[j + 1] = x;
    }
}

namespace {
inline int floorDiv(int a, int b) { return a >= 0 ? a / b : -((-a + b - 1) / b); }
inline int pmod(int a, int b) { const int r = a % b; return r < 0 ? r + b : r; }

struct Scale {
    int key = 0;
    const std::vector<int>* sc = nullptr;
    int per = 12; // keys to the octave
    int len() const { return int(sc->size()); }
    int degOf(int n, int& rem) const { // the scale note at or below n, as a degree from the key's C-octave 0
        const int rel = n - key, oct = floorDiv(rel, per), pc = rel - oct * per;
        int k = 0;
        for (int i = 0; i < len(); ++i) if ((*sc)[size_t(i)] <= pc) k = i;
        rem = pc - (*sc)[size_t(k)];
        return oct * len() + k;
    }
    int note(int deg) const { const int L = len(), oct = floorDiv(deg, L); return key + oct * per + (*sc)[size_t(deg - oct * L)]; }
    bool in(int n) const { const int pc = pmod(n - key, per); for (int x : *sc) if (x == pc) return true; return false; }
    int snap(int n) const { for (int d = 0; d < per; ++d) { if (in(n - d)) return n - d; if (in(n + d)) return n + d; } return n; }
    int shift(int n, int d) const { int rem; const int g = degOf(n, rem); return note(g + d) + rem; }
};
// the key at this bar: the song's, raised by the chord track's lift (prog.lift) from its bar on
inline int liftOf(const MangleCtx& c) { return c.chord.lift; } // a lifted chord: the key goes up with it
// the key and scale in a track's own keys (Octave.cpp): the song's, and twelve to the octave, unless its tuning has another
Scale keysOf(const Song& s, const Track* tr) {
    const KeyOctave* o = tr != nullptr ? tr->oct.get() : s.oct.get();
    return o != nullptr ? Scale { o->key, &o->steps, o->per } : Scale { s.key, &s.steps, 12 };
}
Scale baseScale(const MangleCtx& c) { return keysOf(*c.song, c.track); } // the song's key, unlifted
Scale scaleOf(const MangleCtx& c) { Scale s = baseScale(c); s.key = pmod(s.key + liftOf(c), s.per); return s; }
inline int perOf(const MangleCtx& c) { return c.track != nullptr && c.track->oct != nullptr ? c.track->oct->per : 12; }
// so many half steps over a key, in the track's keys (7 a fifth, 4 a third)
inline int over(const MangleCtx& c, int n, int semis) { return c.track != nullptr && c.track->oct != nullptr ? c.track->oct->over(n, semis, 0x80) : semis; }

inline int near6(int s, int per) { s = pmod(s, per); return s > (per - 1) / 2 ? s - per : s; }
inline int clampNote(int n) { return std::clamp(n, 0, 127); }
inline uint8_t clampVel(float v) { return uint8_t(std::clamp(int(std::lround(v)), 1, 127)); }
inline int beatSteps(const MangleCtx& c) { return std::max(1, c.steps % 4 == 0 ? c.steps / 4 : c.steps / 3); }
inline float msToSteps(const MangleCtx& c, float ms) { return float(ms / 1000.0 * c.bpm / 60 * 4 / c.D); }
inline bool drums(const MangleCtx& c) { return c.mode == MODE_DRUMS; }
inline int padsOf(const MangleCtx& c) { return c.track != nullptr ? c.track->pads() : minPads; } // (its kit's length)
// a note an octave-ish near n with pitch class pc
inline int nearPc(int n, int pc, int per) { return n - pmod(n - pc, per); } // at or below n
int rootNear(const MangleCtx& c, int around) { return nearPc(around + perOf(c) / 2, c.chord.root, perOf(c)); }

// The scale degree the chord's root is on, for DEGREE following (-1 if it is not in the scale)
int chordShift(const MangleCtx& c, const Chord& ch, bool& inScale) { // (the chord's root before its lift, in the song's own key)
    const Scale s = baseScale(c);
    const int root = pmod(ch.root - ch.lift, s.per);
    int rem;
    const int g = s.degOf(root, rem) - s.degOf(s.key, rem);
    int r0;
    s.degOf(root, r0);
    inScale = r0 == 0;
    const int L = s.len(), d = pmod(g, L);
    return d > L / 2 ? d - L : d;
}

// a note written in the song's key, moved with the chord track (and up with its lift: a key change moves everything)
int followNote(const MangleCtx& c, int n, int how, float t = 0) { // how 0 DEGREE, 1 SEMITONE, 2 NONE; t: when, in the bar
    const Chord& ch = chordAtStep(c, t);
    const int lift = ch.lift;
    if (how == 2) return n + lift;
    bool in = true;
    const int s = chordShift(c, ch, in);
    if (how == 0 && in) return baseScale(c).shift(n, s) + lift;
    const Scale k = baseScale(c);
    return n + near6(ch.root - lift - k.key, k.per) + lift;
}

// the scale degree a chord's root is on (before its lift), wrapped to the nearest; whether it is in the scale
int rootDegree(const Scale& sc, const Chord& ch, bool& in) {
    int r0 = 0, rem = 0;
    const int g = sc.degOf(pmod(ch.root - ch.lift, sc.per), rem) - sc.degOf(sc.key, r0);
    in = rem == 0;
    const int L = sc.len(), d = pmod(g, L);
    return d > L / 2 ? d - L : d;
}
} // namespace

// FADE: 1000 softened by a% b times over, in whole steps (S88Note.fade the same)
static int32_t noteFade(int32_t a, int32_t b) {
    const int64_t q = 100 - std::clamp(a, 0, 100), n = std::clamp(b, 0, 64);
    int64_t f = 65536;
    for (int64_t i = 0; i < n && f; ++i) f = (f * q + 50) / 100;
    return int32_t((f * 1000 + 32768) >> 16);
}
bool noteRun(const NoteProg& p, const int32_t* in, uint32_t salt, int key, const std::vector<int>& scale, const Chord& ch, int32_t* out, const KeyOctave* oct) {
    const int per = oct ? oct->per : 12;
    int32_t R[NOTE_REGS] = {};
    if (p.gen) { R[0] = -1; R[1] = 100; R[2] = 0; R[3] = 12; }
    else { R[0] = in[NI_NOTE]; R[1] = in[NI_VEL]; R[2] = 0; R[3] = in[NI_LEN]; }
    const Scale sc { key, &scale, per };
    auto lim = [](int32_t v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : int(v); };
    const int32_t copy = in[NI_COPY];
    for (const NoteInstr& q : p.code) {
        const int32_t a = R[q.a], b = q.b == NOTE_REGS ? q.imm : R[q.b];
        const uint32_t ua = uint32_t(a), ub = uint32_t(b);
        int32_t v = 0;
        switch (q.op) {
        case NO_CONST: v = q.imm; break;
        case NO_IN: v = q.imm == NI_OCTAVE ? per : in[q.imm]; break;
        case NO_ADD: v = int32_t(ua + ub); break;
        case NO_SUB: v = int32_t(ua - ub); break;
        case NO_MUL: v = int32_t(ua * ub); break;
        case NO_DIV: v = b == 0 ? 0 : b == -1 ? int32_t(0u - ua) : a / b; break;
        case NO_MOD: if (b == 0 || b == -1) v = 0; else { v = a % b; if (v != 0 && ((v < 0) != (b < 0))) v += b; } break;
        case NO_AND: v = a & b; break;
        case NO_OR: v = a | b; break;
        case NO_XOR: v = a ^ b; break;
        case NO_SHL: v = int32_t(ua << q.imm); break;
        case NO_SHR: v = a >> q.imm; break;
        case NO_MIN: v = a < b ? a : b; break;
        case NO_MAX: v = a > b ? a : b; break;
        case NO_ABS: v = a < 0 ? int32_t(0u - ua) : a; break;
        case NO_LT: v = a < b ? 1 : 0; break;
        case NO_EQ: v = a == b ? 1 : 0; break;
        case NO_SEL: v = R[q.imm] ? a : b; break;
        case NO_HASH: v = int32_t(hash32(salt, ua, ub) % 100u); break;
        case NO_SNAP: v = sc.snap(lim(a, -128, 255)); break;
        case NO_DEG: v = sc.shift(lim(a, -128, 255), lim(b, -64, 64)); break;
        case NO_TONE: { // the chord's tone b (0 its root, up in order, on into the octaves above; below 0 down) at or above a
            const int n = std::max(1, ch.n), k = lim(b, -64, 64), o = floorDiv(k, n), i = k - o * n, a0 = lim(a, -128, 255);
            const int pc = pmod(ch.root + (ch.n > 0 ? ch.tones[i] : 0), per);
            v = a0 + pmod(pc - a0, per) + per * o;
            break;
        }
        case NO_EMIT: // (writes nothing)
            if (copy + 1 < std::min(a, int32_t(NOTE_COPIES))) { for (int k = 0; k < 4; ++k) out[k] = R[k]; return true; }
            continue;
        case NO_DIGIT: { // digit b (0..9) of a, 0 the ones
            uint32_t x = a < 0 ? 0u - ua : ua;
            for (int k = lim(b, 0, 9); k > 0; --k) x /= 10;
            v = int32_t(x % 10);
            break;
        }
        case NO_SEMIS: {
            const int offset = oct && per != 12 ? oct->over(lim(a, -128, 255), lim(b, -256, 256), 0) : b;
            v = int32_t(ua + uint32_t(offset));
            break;
        }
        case NO_FADE: v = noteFade(a, b); break;
        default: break;
        }
        R[q.d] = v;
    }
    for (int k = 0; k < 4; ++k) out[k] = R[k];
    return false;
}

const char* const FOLLOW_NAMES[4] = { "OFF", "DEGREE", "SEMITONE", "CHORD TONES" };

Chord chordOn(const Song& s, const Track* tr, const Chord& c) { return tr == nullptr || tr->oct == s.oct ? c : bring(c, s.oct.get(), tr->oct.get()); }

int followTrack(const Song& s, const Track* tr, int n, const Chord& ch, const Chord& home, int how) {
    if (how == FOLLOW_OFF) return n;
    const Scale sc = keysOf(s, tr);
    const int per = sc.per, liftD = ch.lift - home.lift;
    const int semis = near6(pmod(ch.root - ch.lift, per) - pmod(home.root - home.lift, per), per);
    if (how == FOLLOW_TONES) { // the nearest tone of the chord (the lower when two are as near)
        for (int d = 0; d <= per / 2; ++d)
            for (int sg : { -1, 1 }) {
                const int m = n + sg * d, pc = pmod(m - ch.root, per);
                for (int k = 0; k < ch.n; ++k) if (pmod(ch.tones[k], per) == pc) return m;
            }
        return n;
    }
    if (how == FOLLOW_DEGREE) {
        bool ia = true, ib = true;
        const int a = rootDegree(sc, ch, ia), b = rootDegree(sc, home, ib);
        if (ia && ib) return sc.shift(n, a - b) + liftD;
    }
    return n + semis + liftD;
}

int unfollowTrack(const Song& s, const Track* tr, int n, const Chord& ch, const Chord& home, int how) {
    if (how == FOLLOW_OFF) return n;
    if (how == FOLLOW_TONES) return followTrack(s, tr, n, ch, home, how) == n ? n : -1;
    const Scale sc = keysOf(s, tr);
    const int per = sc.per, liftD = ch.lift - home.lift;
    int w = n - liftD - near6(pmod(ch.root - ch.lift, per) - pmod(home.root - home.lift, per), per);
    if (how == FOLLOW_DEGREE) {
        bool ia = true, ib = true;
        const int a = rootDegree(sc, ch, ia), b = rootDegree(sc, home, ib);
        if (ia && ib) w = sc.shift(n - liftD, b - a);
    }
    return w >= 0 && w <= 127 && followTrack(s, tr, w, ch, home, how) == n ? w : -1;
}

namespace {
// ---------------------------------------------------------------------- lanes: "Kx...x...Hx.x." per lane letter
void lanes(const MangleCtx& c, const std::string& text, const float* map, float vel, NoteList& out, long g0) {
    static const char LETTERS[] = "KSCHOTRB";
    size_t i = 0;
    while (i < text.size()) {
        const char* L = std::strchr(LETTERS, std::toupper((unsigned char)text[i]));
        if (L == nullptr || *L == 0) { ++i; continue; }
        const int pad = std::clamp(int(map[L - LETTERS]), 0, padsOf(c) - 1);
        size_t j = i + 1;
        while (j < text.size() && (text[j] == '.' || text[j] == 'x' || text[j] == 'X' || text[j] == '-')) ++j;
        const int n = int(j - i - 1);
        if (n > 0)
            for (int s = 0; s < c.steps; ++s) {
                const char ch = text[i + 1 + size_t((g0 + s) % n)];
                if (ch != 'x' && ch != 'X') continue;
                MNote m;
                m.t = float(s); m.len = 1; m.n = int16_t(pad);
                m.v = clampVel(ch == 'X' ? 127 : vel);
                if (ch == 'X') m.flags |= MNote::A;
                out.add(m);
            }
        i = j;
    }
}

// ---------------------------------------------------------------------- generators
void euclid(const MangleDef& m, const MangleCtx& c, NoteList& io) {
    const int S = std::max(1, int(m.p[0])), H = std::min(S, int(m.p[1])), rot = int(m.p[2]);
    int note = int(m.p[3]);
    if (drums(c)) note = note < padsOf(c) ? note : pmod(note - 36, padsOf(c)); // (a pad's number, or a key from 36: Track::padOfKey)
    const int acc = int(m.p[5]);
    for (int j = 0; j < c.steps; ++j) {
        const long g = c.bar * c.steps + j;
        const int idx = int(((g % S) + S) % S);
        const int r = (idx + rot) % S;
        if (H <= 0 || (r * H) % S >= H) continue;
        const int hit = r * H / S;
        MNote x;
        x.t = float(j); x.len = m.p[6]; x.n = int16_t(note); x.v = uint8_t(m.p[4]);
        if (acc > 0 && hit % acc == 0) { x.v = 127; x.flags |= MNote::A; }
        io.add(x);
    }
}

constexpr int maxVoices = maxTones + 3; // a chord's notes, its bass, the root doubled and what is held
void chordVoicing(const Chord& ch, int low, int spread, int* out, int& n, int per) { // close, above low, opened by spread (out: room for maxVoices)
    n = 0;
    const int root = low + pmod(ch.root - low, per);
    // On a wide keyboard the requested register may not fit. Keep the class if it has a key.
    auto append = [&](int v) {
        if (per != 12) {
            if (v > 127) v = nearPc(127, v, per);
            else if (v < 0) v = pmod(v, per);
            if (v < 0 || v > 127) return;
        }
        out[n++] = v;
    };
    if (ch.nv > 0) { // the composer's own voicing: its notes from the root, as written (the bass in it)
        for (int k = 0; k < ch.nv && n < maxTones; ++k) {
            const int v = root + ch.voicing[k];
            append(per == 12 ? clampNote(v) : v);
        }
        std::sort(out, out + n);
    } else {
        for (int k = 0; k < ch.n && n < maxTones; ++k) {
            int v = root + ch.tones[k];
            while (v >= low + per + (k > 0 && ch.tones[k] > per ? per : 0) && ch.tones[k] <= per) v -= per; // fold into the octave
            v += per * ((k * spread) / 2);
            append(v);
        }
        std::sort(out, out + n);
        if (ch.bass != ch.root && n < maxTones + 1) append(nearPc(low - 1, ch.bass, per));
    }
    // the root doubled below the lowest note, then the pedal under everything
    auto under = [&](int pc) {
        const int lo = std::min(127, *std::min_element(out, out + n)), b = nearPc(lo - 1, pc, per);
        append(per == 12 ? std::max(0, b) : b);
    };
    if (n > 0 && ch.addBass && n < maxVoices) under(ch.root);
    if (n > 0 && ch.pedal >= 0 && n < maxVoices) under(ch.pedal);
}

bool sameChord(const Chord& a, const Chord& b) {
    if (a.root != b.root || a.bass != b.bass || a.n != b.n || a.lift != b.lift || a.nv != b.nv || a.addBass != b.addBass || a.pedal != b.pedal) return false;
    for (int k = 0; k < a.n; ++k) if (a.tones[k] != b.tones[k]) return false;
    for (int k = 0; k < a.nv; ++k) if (a.voicing[k] != b.voicing[k]) return false;
    return true;
}

void progression(const MangleDef& m, const MangleCtx& c, NoteList& io) {
    const bool song = m.text == "SONG" || m.chords.empty();
    const int bars = std::max(1, int(m.p[0]));
    const int per = perOf(c);
    auto written = [&](double beat) { return chordOn(*c.song, c.track, chordAt(*c.song, c.scene, beat)); };
    // the chord at a time in the bar (steps): the chord track's (a sixteenth at a time), or the mangle's own text a chord per N bars
    auto chordAtT = [&](double step) -> Chord {
        if (song) return written(double(c.sceneBar) * 4 + std::floor(step * c.D + 1e-6) / 4);
        const long nl = long(m.chords.size()), idx = ((c.bar / bars) % nl + nl) % nl;
        Chord ch = m.chords[size_t(idx)];
        const int lift = liftOf(c); // its own progression goes up with the key too
        if (lift) { ch.root = pmod(ch.root + lift, per); ch.bass = pmod(ch.bass + lift, per); ch.lift = lift; }
        return ch;
    };
    const uint8_t vel = uint8_t(m.p[4]);
    const int K = c.steps, beat = beatSteps(c);
    auto put = [&](const Chord& ch, float t, float len, float strum) {
        int v[maxVoices], n = 0;
        chordVoicing(ch, int(m.p[2]), int(m.p[3]), v, n, per);
        if (c.mode == MODE_MONO) { // the bass, or the pedal held
            const int low = int(m.p[2]);
            v[0] = low + pmod((ch.pedal >= 0 ? ch.pedal : ch.bass) - low, per);
            if (v[0] > 127) v[0] -= per;
            n = v[0] < 0 ? 0 : 1;
        }
        for (int k = 0; k < n; ++k) { MNote x; x.t = t + strum * float(k); x.len = len; x.n = int16_t(clampNote(v[k])); x.v = vel; io.add(x); }
    };
    switch (int(m.p[1])) {
    case 0: // BLOCK: struck when the chord changes, held until it changes again
        if (song) {
            const double from = double(c.sceneBar) * 4;
            const auto at = [&](int q) { return q >= 0 && q < 16 ? c.under[q] : written(from + q / 4.0); };
            for (int q = 0; q < 16; ++q) { // the bar's sixteenths
                const Chord ch = at(q);
                if (!(q == 0 && c.sceneBar == 0) && sameChord(ch, at(q - 1))) continue;
                int span = 1; // sixteenths until it changes (looking ahead, a few bars at most)
                for (int was = -2; span < 256; ++span) { // (one entry of the chord track is one chord: it is compared once)
                    int index = -1;
                    const Chord then = chordAt(*c.song, c.scene, from + (q + span) / 4.0, &index);
                    if ((index < 0 || index != was) && !sameChord(chordOn(*c.song, c.track, then), ch)) break;
                    was = index;
                }
                const float len = float(span / c.D);
                put(ch, float(q / c.D), std::max(len * 0.5f, len - 0.25f), 0);
            }
        } else if (((c.bar % bars) + bars) % bars == 0) put(chordAtT(0), 0, float(bars * K) - 0.25f, 0);
        break;
    case 1: for (int b = 0; b < K; b += beat) put(chordAtT(b), float(b), 1, 0); break;                       // STAB
    case 2: for (int b = beat / 2; b < K; b += beat) put(chordAtT(b), float(b), 1, 0); break;                // OFFBEAT
    case 3: put(chordAtT(0), 0, float(K / 2) - 0.5f, msToSteps(c, 18)); put(chordAtT(K / 2), float(K / 2), float(K / 2) - 0.5f, msToSteps(c, 18)); break; // STRUM
    case 4: put(chordAtT(0), 0, float(K) - 0.1f, 0); break;                                                   // PAD
    default: {                                                                                                 // ARP
        for (int st = 0; st < K; ++st) {
            int v[maxVoices], n = 0;
            chordVoicing(chordAtT(st), int(m.p[2]), int(m.p[3]), v, n, per);
            if (n == 0) continue;
            MNote x; x.t = float(st); x.len = 0.8f; x.n = int16_t(clampNote(v[st % n])); x.v = vel; io.add(x);
        }
    }
    }
}

void acid(const MangleDef& m, const MangleCtx& c, NoteList& io, uint32_t seed) {
    const Scale sc = baseScale(c);
    const int lift = liftOf(c);
    const int S = std::max(1, int(m.p[1])), base = int(m.p[7]), range = std::max(1, int(m.p[5]));
    const bool lock = m.p[6] >= 0.5f;
    const int tonic = base - pmod(base - sc.key, sc.per);
    static const int DEG[12] = { 0, 0, 0, 0, 7, 4, 2, 6, -1, 0, 3, 7 };
    const int first = io.n;
    for (int j = 0; j < c.steps; ++j) {
        const long g = c.bar * c.steps + j;
        const uint32_t key = lock ? uint32_t(((g % S) + S) % S) : uint32_t(g);
        const uint32_t h = hash32(seed, uint32_t(m.p[0]), key, lock ? 7u : 9u);
        if (hash01(h) * 100 >= m.p[2]) continue;
        const uint32_t h2 = hash32(h, 1), h3 = hash32(h, 2), h4 = hash32(h, 3);
        int d = DEG[h2 % 12];
        if (sc.len() != 7) d = d * sc.len() / 7;
        const int oct = int((h2 >> 8) % uint32_t(range));
        MNote x;
        x.t = float(j);
        x.n = int16_t(clampNote(sc.shift(tonic, d) + sc.per * oct + lift));
        const bool accent = hash01(h3) * 100 < m.p[4];
        x.v = accent ? 127 : 92;
        if (accent) x.flags |= MNote::A;
        if (hash01(h4) * 100 < m.p[3]) x.flags |= MNote::G;
        x.len = 0.55f;
        io.add(x);
    }
    for (int i = first; i < io.n; ++i) { // a note tied to a slide into the next one
        if (i + 1 < io.n && (io.e[i + 1].flags & MNote::G) && io.e[i + 1].t - io.e[i].t <= 1.01f) io.e[i].len = io.e[i + 1].t - io.e[i].t + 0.05f;
    }
}

void theme(const MangleDef& m, const MangleCtx& c, NoteList& io) {
    const std::string& tx = m.text;
    if (tx.empty()) return;
    if (drums(c)) {
        static const float map[8] = { 0, 1, 4, 2, 3, 5, 6, 7 };
        lanes(c, tx, map, m.p[2], io, c.bar * c.steps);
        return;
    }
    const int L = int(tx.size());
    const Scale sc = baseScale(c); // followNote lifts it
    const int base = int(m.p[0]), tonic = base - pmod(base - sc.key, sc.per);
    const long g0 = c.bar * c.steps;
    for (int s = 0; s < c.steps; ++s) {
        const char ch = tx[size_t((g0 + s) % L)];
        int deg;
        if (ch >= '1' && ch <= '9') deg = ch - '1';
        else if (ch >= 'a' && ch <= 'i') deg = -(ch - 'a') - 1;
        else continue;
        int len = 1;
        while (len < L && tx[size_t((g0 + s + len) % L)] == '-') ++len;
        MNote x;
        x.t = float(s);
        x.len = float(len) * m.p[3] / 100;
        x.n = int16_t(clampNote(followNote(c, sc.shift(tonic, deg), int(m.p[1]), float(s)))); // NOLINT(bugprone-swapped-arguments): note, how, time: in order
        x.v = uint8_t(m.p[2]);
        io.add(x);
    }
}

// ---------------------------------------------------------------------- the ARP on a bar's notes
void arpBar(const MangleDef& m, const MangleCtx& c, NoteList& io, NoteList& tmp, uint32_t seed, bool withLive) {
    tmp.clear();
    const double rate16 = DIV_STEPS[std::clamp(int(m.p[1]), 0, 4)];
    const float stepLen = float(rate16 / c.D);
    int held[64], hv[64], hu[64], nh = 0, lastHeld[64], lastV[64], nlast = 0;
    int16_t sungU[64]; int nSung = 0; // (the syllables an arp note has sung since the held notes changed: each once)
    const long ticksPerBar = long(std::floor(float(c.steps) / stepLen + 1e-6f));
    for (long k = 0; k < ticksPerBar; ++k) {
        const float at = float(k) * stepLen;
        nh = 0;
        auto take = [&](const MNote& x) {
            if (x.t <= at + 1e-4f && x.t + x.len > at + 1e-4f && nh < 64) {
                for (int q = 0; q < nh; ++q) if (held[q] == x.n) return;
                held[nh] = x.n; hu[nh] = x.u; hv[nh++] = x.v; // (hu: the syllable the held note sings, its own)
            }
        };
        for (int i = 0; i < io.n; ++i) take(io.e[i]);
        if (c.carry) for (int i = 0; i < c.carry->n; ++i) take(c.carry->e[i]);
        if (withLive && c.liveHeld != nullptr)
            for (int i = 0; i < c.nLive && nh < 64; ++i) {
                bool have = false;
                for (int q = 0; q < nh; ++q) have = have || held[q] == c.liveHeld[i];
                if (!have) { held[nh] = c.liveHeld[i]; hu[nh] = -1; hv[nh++] = c.liveVel != nullptr ? c.liveVel[i] : 100; }
            }
        if (nh == 0 && m.p[4] >= 0.5f && nlast > 0) { std::copy(lastHeld, lastHeld + nlast, held); std::copy(lastV, lastV + nlast, hv); std::fill(hu, hu + nlast, -1); nh = nlast; }
        if (nh == 0) continue;
        { bool same = nh == nlast; for (int q = 0; q < nh && same; ++q) same = held[q] == lastHeld[q]; if (!same) nSung = 0; } // (other notes held: their syllables again)
        std::copy(held, held + nh, lastHeld); std::copy(hv, hv + nh, lastV); nlast = nh;
        int out[64], ov[64], no = 0;
        arpTick(m, held, hv, nh, c.bar * ticksPerBar + k, seed, out, ov, no, perOf(c));
        for (int q = 0; q < no; ++q) {
            MNote x;
            x.t = at; x.len = stepLen * m.p[3] / 100; x.n = int16_t(clampNote(out[q])); x.v = uint8_t(ov[q]);
            // the syllable of the held note it comes from (by pitch class, the nearest), the first time; then the vowel carried on
            int from = -1;
            for (int h = 0; h < nh; ++h) if (pmod(held[h] - out[q], perOf(c)) == 0 && (from < 0 || std::abs(held[h] - out[q]) < std::abs(held[from] - out[q]))) from = h;
            if (from >= 0 && hu[from] >= 0 && std::find(sungU, sungU + nSung, int16_t(hu[from])) == sungU + nSung && nSung < 64) { x.u = int16_t(hu[from]); sungU[nSung++] = x.u; }
            tmp.add(x);
        }
    }
    io.n = 0;
    for (int i = 0; i < tmp.n; ++i) io.add(tmp.e[i]);
}

// ---------------------------------------------------------------------- rewriters
// A note program on the bar's notes (49, MANGLER DESIGN; 55): once a note (a rewriter: the notes it makes, or none) or
// once a step (a generator: notes added where it makes them), and again for each copy an EMIT asks for (COPY 0, 1 ...).
// k: its four settings. Its dice are the stage's: a bar comes out the same each time it plays. Live (a rewriter only),
// SHIFT moves a note later, never before its key; a note as long as it came is held as it came (a key: until let go),
// but a later copy moved later (an echo): that, and a note of another length, sounds for its LENGTH. A copy after the
// first does not slide.
void noteMangle(const NoteProg& p, const int32_t* k, const MangleCtx& c, NoteList& io, NoteList& tmp, uint32_t salt) {
    if (!p.ok || (p.gen && c.live)) return;
    const Scale sc = scaleOf(c);
    int32_t in[NOTE_INS] = {}, out[4];
    in[NI_BAR] = int32_t(c.bar); in[NI_STEPS] = c.steps;
    for (int q = 0; q < 4; ++q) in[NI_K0 + q] = k[q];
    auto send = [&](const MNote& x0, int cp) {
        if (out[0] < 0 || out[0] > 127 || out[1] < 1) return;
        MNote x = x0;
        x.n = int16_t(out[0]); x.v = uint8_t(std::min(out[1], 127));
        if (cp > 0) x.flags &= uint8_t(~MNote::G);
        const float len = float(std::clamp(out[3], 1, 12 * 64)) / 12;
        if (!c.live) { x.t = std::max(0.0f, x0.t + float(out[2]) / 12); x.len = len; }
        else {
            x.t = x0.t + float(std::max(0, out[2])) / 12;
            if (!(out[3] == in[NI_LEN] && (cp == 0 || out[2] <= 0))) x.len = len;
        }
        tmp.add(x);
    };
    auto each = [&](const MNote& x0, uint32_t s, const Chord& ch) {
        for (int cp = 0; cp < NOTE_COPIES && tmp.n < NoteList::cap; ++cp) {
            in[NI_COPY] = cp;
            const bool more = noteRun(p, in, s, sc.key, *sc.sc, ch, out, c.track ? c.track->oct.get() : c.song->oct.get());
            send(x0, cp);
            if (!more) break;
        }
    };
    tmp.clear();
    if (p.gen) {
        for (int i = 0; i < io.n; ++i) tmp.add(io.e[i]);
        in[NI_NOTE] = -1; in[NI_VEL] = 0; in[NI_LEN] = 12; in[NI_COUNT] = c.steps;
        for (int s = 0; s < c.steps; ++s) {
            in[NI_START] = s * 12; in[NI_INDEX] = s; in[NI_ROOT] = pmod(chordAtStep(c, float(s)).root, perOf(c)); in[NI_ACCENT] = 0;
            MNote x; x.t = float(s); x.len = 1; x.v = 100;
            each(x, hash32(salt, uint32_t(s), 0x47454Eu), chordAtStep(c, float(s)));
        }
    } else {
        io.sort();
        in[NI_COUNT] = io.n;
        for (int i = 0; i < io.n; ++i) {
            const MNote& x = io.e[i];
            in[NI_NOTE] = x.n; in[NI_VEL] = x.v; in[NI_START] = c.live ? 0 : int32_t(std::lround(x.t * 12)); in[NI_LEN] = x.len < 0 ? 12 : int32_t(std::lround(x.len * 12));
            in[NI_INDEX] = i; in[NI_ROOT] = pmod(chordAtStep(c, x.t).root, perOf(c)); in[NI_ACCENT] = (x.flags & MNote::A) ? 1 : 0;
            each(x, hash32(salt, c.live ? 0u : uint32_t(in[NI_START]) * 131u + uint32_t(x.n), uint32_t(i)), chordAtStep(c, c.live ? 0.0f : x.t));
        }
    }
    io.n = 0;
    for (int i = 0; i < tmp.n; ++i) io.add(tmp.e[i]);
}

// A USER mangle (49, MANGLER DESIGN): its design's program, its four settings
void userMangle(const MangleDef& m, const MangleCtx& c, NoteList& io, NoteList& tmp, uint32_t salt) {
    if (m.prog < 0 || size_t(m.prog) >= c.song->notes.size()) return;
    int32_t k[4];
    for (int q = 0; q < 4; ++q) k[q] = int32_t(std::lround(m.p[q]));
    noteMangle(c.song->notes[size_t(m.prog)], k, c, io, tmp, salt);
}

// The machine's own written in SPL (55): CHORD, HARMONY, ROLL, ECHO and SPLIT are ui/spl/mangles' scripts, compiled
// (MangleProgs.h, made by tools/mangle_progs.mjs); their settings are the mangle's, ECHO's PITCH from 24 (on drums, none)
const NoteProg* builtinProg(int type) {
    static const std::vector<NoteProg> progs = [] {
        std::vector<NoteProg> v(MG_COUNT);
        for (const BuiltinNoteProg& b : BUILTIN_NOTE_PROGS) {
            NoteProg& p = v[size_t(b.type)];
            p.gen = false;
            for (int i = 0; i < b.n; ++i) { NoteInstr x; x.op = uint8_t(b.code[i][0]); x.d = uint8_t(b.code[i][1]); x.a = uint8_t(b.code[i][2]); x.b = uint8_t(b.code[i][3]); x.imm = b.code[i][4]; p.code.push_back(x); }
            p.ok = noteVerify(p)[0] == 0;
        }
        return v;
    }();
    return type >= 0 && type < MG_COUNT && progs[size_t(type)].ok ? &progs[size_t(type)] : nullptr;
}
const NoteProg* const builtinAtStart = builtinProg(0); // (made before the audio thread wants it)

void rewrite(const MangleDef& m, int si, const MangleCtx& c, NoteList& io, NoteList& tmp, uint32_t salt) {
    if (m.type == MG_USER) { userMangle(m, c, io, tmp, salt); return; }
    const Scale sc = scaleOf(c);
    const bool dr = drums(c);
    if (const NoteProg* bp = builtinProg(m.type)) {
        if (dr && (m.type == MG_CHORD || m.type == MG_HARMONY)) return;
        if (m.type == MG_SPLIT && c.live) return;
        int32_t k[4];
        for (int q = 0; q < 4; ++q) k[q] = int32_t(std::lround(m.p[q]));
        if (m.type == MG_ECHO) k[3] = dr ? 24 : k[3] + 24;
        noteMangle(*bp, k, c, io, tmp, salt);
        return;
    }
    auto dice = [&](int i, int k) { return hash01(hash32(salt, uint32_t(i), uint32_t(k), uint32_t(si))); };
    auto noteKey = [&](const MNote& x) { return c.live ? 0 : int(std::lround(x.t * 16)) * 131 + x.n; };
    tmp.clear();
    switch (m.type) {
    case MG_FOLLOW:
        if (dr) return;
        for (int i = 0; i < io.n; ++i) io.e[i].n = int16_t(clampNote(followNote(c, io.e[i].n, int(m.p[0]), io.e[i].t)));
        return;
    case MG_SCALE:
        if (dr) return;
        for (int i = 0; i < io.n; ++i) {
            if (sc.in(io.e[i].n)) tmp.add(io.e[i]);
            else if (m.p[0] < 0.5f) { MNote x = io.e[i]; x.n = int16_t(sc.snap(x.n)); tmp.add(x); }
        }
        break;
    case MG_STRUM: {
        if (dr) return;
        io.sort();
        const float gap = msToSteps(c, m.p[0]);

        for (int i = 0; i < io.n;) {
            int j = i;
            while (j < io.n && std::fabs(io.e[j].t - io.e[i].t) < 0.02f) ++j;
            const bool up = int(m.p[1]) == 1 || (int(m.p[1]) == 2 && (c.live ? (salt & 1) : (int(std::floor(io.e[i].t / float(beatSteps(c)) * 2)) & 1)));
            for (int k = i; k < j; ++k) {
                MNote x = io.e[k];
                const int order = up ? (j - 1 - k) : (k - i);
                x.t += gap * float(order);
                if (x.len > 0) x.len = std::max(0.1f, x.len - gap * float(order));
                tmp.add(x);
            }
            i = j;

        }
        break;
    }
    case MG_OCTAVE:
        if (dr) return;
        for (int i = 0; i < io.n; ++i) {
            MNote x = io.e[i];
            if (dice(noteKey(x), 2) * 100 < m.p[0]) {
                const int r = int(m.p[1]);
                x.n = int16_t(clampNote(x.n + (dr ? 12 : perOf(c)) * (r != 0 ? r : (dice(noteKey(x), 3) < 0.5f ? -1 : 1))));
            }
            tmp.add(x);
        }
        break;
    case MG_SLIDE:
        if (dr) return;
        for (int i = 0; i < io.n; ++i) {
            MNote& x = io.e[i];
            if (dice(noteKey(x), 4) * 100 < m.p[0]) x.flags |= MNote::G;
            if (dice(noteKey(x), 5) * 100 < m.p[1]) { x.flags |= MNote::A; x.v = clampVel(std::max(110.f, float(x.v))); }
        }
        return;
    case MG_VELOCITY: {
        const float ex = s88m::pow(2.f, -m.p[0] / 50);
        const int every = int(m.p[1]);
        for (int i = 0; i < io.n; ++i) {
            MNote& x = io.e[i];
            float v = 127 * s88m::pow(float(x.v) / 127, ex);
            const int st = int(std::lround(x.t));
            if (every > 0 && !c.live && std::fabs(x.t - float(st)) < 0.1f && st % every == 0) { v += m.p[2]; x.flags |= MNote::A; }
            if (m.p[3] > 0) v *= 1 + (dice(noteKey(x), 6) * 2 - 1) * m.p[3] / 100 * 0.5f;
            x.v = clampVel(v);
        }
        return;
    }
    case MG_HUMANIZE: {
        const float span = msToSteps(c, m.p[0]);
        for (int i = 0; i < io.n; ++i) {
            MNote& x = io.e[i];
            const float r = dice(noteKey(x), 7) * 2 - 1;
            x.t += c.live ? std::fabs(r) * span : r * span;
            x.v = clampVel(float(x.v) * (1 + (dice(noteKey(x), 8) * 2 - 1) * m.p[1] / 100));
        }
        return;
    }
    case MG_THIN: {
        const int beat = beatSteps(c);
        for (int i = 0; i < io.n; ++i) {
            const MNote& x = io.e[i];
            const bool onBeat = !c.live && std::fabs(x.t / float(beat) - std::round(x.t / float(beat))) < 0.02f;
            if ((m.p[1] >= 0.5f && onBeat) || dice(noteKey(x), 9) * 100 >= m.p[0]) tmp.add(x);
        }
        break;
    }
    case MG_JOIN: { // in time order: a note swallows the next one it may join (its gap, its pitch rule)
        if (c.live) return; // (a live note's length is its key's: nothing to join yet)
        io.sort();
        bool gone[NoteList::cap] = {};
        const int rule = std::clamp(int(m.p[1]), 0, 2);
        for (int i = 0; i < io.n; ++i) {
            if (gone[i]) continue;
            MNote x = io.e[i];
            for (int j = i + 1; j < io.n; ++j) {
                if (gone[j]) continue;
                const MNote& y = io.e[j];
                const float end = x.t + std::max(0.f, x.len), gap = y.t - end;
                if (y.t < end - 1e-4f) continue;            // overlapping: a chord, not a line
                if (gap > m.p[0] + 1e-4f) break;            // too far (the rest are later still)
                if (rule != 2 && x.n != y.n) {
                    if (rule == 0) continue;
                    const auto* o = c.track->oct.get();
                    const double distance = o && o->per != 12 ? o->pitch(y.n) - o->pitch(x.n) : y.n - x.n;
                    if (std::abs(distance) > 2.0001) continue; // NEAR: within a tone
                }
                x.len = y.t + std::max(0.f, y.len) - x.t;
                if (m.p[2] >= 0.5f) x.v = std::max(x.v, y.v);
                gone[j] = true;
            }
            tmp.add(x);
        }
        break;
    }
    default: return;
    }
    io.n = 0;
    for (int i = 0; i < tmp.n; ++i) io.add(tmp.e[i]);
}

// ---------------------------------------------------------------------- DEVELOP: the Stellate band's words
void develop(int word, const MangleCtx& c, NoteList& io, NoteList& tmp) {
    const int K = c.steps;
    const float half = float(K) / 2;
    const bool dr = drums(c);
    const Scale sc = scaleOf(c);
    io.sort();
    tmp.clear();
    auto lowest = [&]() { int lo = 128; for (int i = 0; i < io.n; ++i) lo = std::min(lo, int(io.e[i].n)); return lo; };
    auto firstVel = [&]() { return io.n ? io.e[0].v : uint8_t(100); };
    auto replace = [&]() { io.n = 0; for (int i = 0; i < tmp.n; ++i) io.add(tmp.e[i]); };
    switch (word) {
    case DW_AGAIN: { // the last onset moved to the first free step after it, else before
        if (io.n < 1) return;
        const float last = io.e[io.n - 1].t;
        auto taken = [&](int s) { for (int i = 0; i < io.n; ++i) if (int(std::floor(io.e[i].t + 0.01f)) == s) return true; return false; };
        int to = -1;
        for (int s = int(std::floor(last)) + 1; s < K && to < 0; ++s) if (!taken(s)) to = s;
        for (int s = int(std::floor(last)) - 1; s >= 0 && to < 0; --s) if (!taken(s)) to = s;
        if (to < 0) return;
        for (int i = 0; i < io.n; ++i) if (std::fabs(io.e[i].t - last) < 0.01f) { io.e[i].t = float(to); io.e[i].len = std::min(io.e[i].len, float(K - to)); }
        io.sort();
        return;
    }
    case DW_UP:
        if (dr) return;
        for (int i = 0; i < io.n; ++i) io.e[i].n = int16_t(clampNote(sc.shift(io.e[i].n, 1)));
        return;
    case DW_SLOW: { // augmented over two bars: this bar plays half of the theme, twice as slow
        const float h = (c.bar % 2) ? half : 0;
        for (int i = 0; i < io.n; ++i) {
            MNote x = io.e[i];
            if (x.t < h || x.t >= h + half) continue;
            x.t = 2 * (x.t - h); x.len *= 2;
            tmp.add(x);
        }
        replace();
        return;
    }
    case DW_HEAD: // the head, ringing; then nothing
        for (int i = 0; i < io.n; ++i) if (io.e[i].t < half) tmp.add(io.e[i]);
        if (tmp.n && !dr) { MNote& l = tmp.e[tmp.n - 1]; l.len = float(K) - l.t; }
        replace();
        return;
    case DW_FLIPPED: { // upside down, about the first note
        if (dr || io.n == 0) return;
        int rem;
        const int p = sc.degOf(io.e[0].n, rem);
        for (int i = 0; i < io.n; ++i) { int r; const int d = sc.degOf(io.e[i].n, r); io.e[i].n = int16_t(clampNote(sc.note(2 * p - d) + r)); }
        return;
    }
    case DW_BACKWARDS:
        for (int i = 0; i < io.n; ++i) {
            MNote& x = io.e[i];
            x.t = dr ? float(K - 1) - x.t : std::max(0.f, float(K) - x.t - std::min(x.len, float(K)));
        }
        io.sort();
        return;
    case DW_OCTAVES: {
        if (dr) return;
        int g = 0;
        for (int i = 0; i < io.n; ++i) {
            if (i > 0 && std::fabs(io.e[i].t - io.e[i - 1].t) > 0.01f) ++g;
            if (g & 1) io.e[i].n = int16_t(clampNote(io.e[i].n + perOf(c)));
        }
        return;
    }
    case DW_BUSIER: {
        for (int i = 0; i < io.n; ++i) tmp.add(io.e[i]);
        for (int i = 0; i < io.n; ++i) {
            const MNote& x = io.e[i];
            const int s = int(std::lround(x.t));
            if (s % 2 != 0 || s + 1 >= K) continue;
            bool busy = false;
            for (int j = 0; j < io.n; ++j) if (int(std::lround(io.e[j].t)) == s + 1 && (dr ? io.e[j].n == x.n : true)) busy = true;
            if (busy) continue;
            MNote y = x;
            y.t = float(s + 1); y.len = std::min(x.len, 1.f); y.v = clampVel(x.v * 0.6f);
            y.flags &= uint8_t(~(MNote::G | MNote::A));
            tmp.add(y);
        }
        replace();
        io.sort();
        return;
    }
    case DW_SPARSER: {
        const int beat = beatSteps(c);
        for (int i = 0; i < io.n; ++i) {
            const float b = io.e[i].t / float(beat);
            if (i == 0 || std::fabs(b - std::round(b)) < 0.02f) tmp.add(io.e[i]);
        }
        replace();
        return;
    }
    case DW_HALF:
        for (int i = 0; i < io.n; ++i) {
            MNote x = io.e[i];
            if (x.t >= half) continue;
            x.t *= 2; x.len *= 2;
            tmp.add(x);
        }
        replace();
        return;
    case DW_PEDAL: {
        if (io.n == 0) return;
        if (dr) { // the lowest pad on every beat
            int pad = padsOf(c);
            for (int i = 0; i < io.n; ++i) pad = std::min(pad, int(io.e[i].n));
            for (int b = 0; b < K; b += beatSteps(c)) { MNote x; x.t = float(b); x.n = int16_t(pad); x.v = firstVel(); tmp.add(x); }
        } else {
            const int r = rootNear(c, lowest());
            for (int k = 0; k < 2; ++k) { MNote x; x.t = float(k) * half; x.len = half - 0.5f; x.n = int16_t(clampNote(r)); x.v = firstVel(); tmp.add(x); }
        }
        replace();
        return;
    }
    case DW_WALKS: {
        if (dr || io.n == 0) return;
        const int beat = beatSteps(c), r = rootNear(c, lowest());
        const int third = c.chord.n > 1 ? c.chord.tones[1] : over(c, r, 4), fifth = c.chord.n > 2 ? c.chord.tones[2] : over(c, r, 7);
        const int next = nearPc(r + fifth + perOf(c) / 2, c.next.root, perOf(c));
        const int ap = next + over(c, next, -1);
        const int notes[4] = { r, r + third, r + fifth, ap };
        const int beats = K / beat;
        for (int b = 0; b < beats; ++b) {
            MNote x;
            x.t = float(b * beat); x.len = float(beat) * 0.9f;
            x.n = int16_t(clampNote(notes[b == beats - 1 ? 3 : std::min(b, 2)]));
            x.v = clampVel(b ? firstVel() * 0.85f : firstVel());
            tmp.add(x);
        }
        replace();
        return;
    }
    case DW_EIGHTHS: {
        if (dr || io.n == 0) return;
        const int r = rootNear(c, lowest());
        const float e = float(K) / 8;
        for (int k = 0; k < 8; ++k) { MNote x; x.t = float(k) * e; x.len = e * 0.5f; x.n = int16_t(clampNote(r)); x.v = clampVel(k % 2 ? firstVel() * 0.8f : firstVel()); tmp.add(x); }
        replace();
        return;
    }
    // ---- the band's other words (docs/STELLATE88.md 28): the sentence's, the developing devices, the third chair's
    // jobs and the drummer's. On a drum track the pitched ones leave the bar as it is, and the drummer's on a pitched one
    case DW_GROWS: { // the sentence's DEVELOP: a note more after the first onset and after the middle one
        if (io.n < 1) return;
        for (int i = 0; i < io.n; ++i) tmp.add(io.e[i]);
        const float first = io.e[0].t, mid = io.e[io.n / 2].t;
        auto taken = [&](float t) { for (int i = 0; i < tmp.n; ++i) if (std::fabs(tmp.e[i].t - t) < 0.01f) return true; return false; };
        for (float at : { first, mid }) {
            if (at + 1 >= float(K) || taken(at + 1)) continue;
            for (int i = 0; i < io.n; ++i) if (std::fabs(io.e[i].t - at) < 0.01f) { MNote y = io.e[i]; y.t = at + 1; y.len = std::min(y.len, 1.f); y.v = clampVel(y.v * 0.8f); y.flags &= uint8_t(~(MNote::G | MNote::A)); y.u = -1; tmp.add(y); }
        }
        replace(); io.sort();
        return;
    }
    case DW_LANDS: { // the first onset alone, held to the bar's end
        if (io.n < 1) return;
        const float first = io.e[0].t;
        for (int i = 0; i < io.n; ++i) if (std::fabs(io.e[i].t - first) < 0.01f) { MNote y = io.e[i]; if (!dr) y.len = float(K) - y.t; tmp.add(y); }
        replace();
        return;
    }
    case DW_CARRIES: { // AGAIN, then without its first onset: the line carried on
        if (io.n < 2) return;
        develop(DW_AGAIN, c, io, tmp);
        tmp.clear();
        const float first = io.e[0].t;
        for (int i = 0; i < io.n; ++i) if (std::fabs(io.e[i].t - first) >= 0.01f) tmp.add(io.e[i]);
        if (tmp.n) replace();
        return;
    }
    case DW_ANSWER: { // the first half asked, the second answers it upside down about its last note (drums: asked again)
        int last = -1;
        for (int i = 0; i < io.n; ++i) if (io.e[i].t < half) { MNote y = io.e[i]; y.len = std::min(y.len, half - y.t); tmp.add(y); last = i; }
        if (last < 0) return;
        int rp = 0; const int p = dr ? 0 : sc.degOf(io.e[last].n, rp);
        for (int i = 0, n0 = tmp.n; i < n0; ++i) {
            MNote y = tmp.e[i]; y.t += half; y.u = -1;
            if (!dr) { int r; const int d = sc.degOf(y.n, r); y.n = int16_t(clampNote(sc.note(2 * p - d) + r)); }
            tmp.add(y);
        }
        replace();
        return;
    }
    case DW_SHORTER: { // the last onset gone; the one before rings to the end
        if (io.n < 2) return;
        const float last = io.e[io.n - 1].t;
        float prev = -1;
        for (int i = 0; i < io.n; ++i) if (io.e[i].t < last - 0.01f) prev = std::max(prev, io.e[i].t);
        if (prev < 0) return;
        for (int i = 0; i < io.n; ++i) if (io.e[i].t < last - 0.01f) { MNote y = io.e[i]; if (!dr && std::fabs(y.t - prev) < 0.01f) y.len = float(K) - y.t; tmp.add(y); }
        replace();
        return;
    }
    case DW_LATER: { // the whole bar later by its smallest gap (round the bar's end to its start)
        if (io.n < 1) return;
        float gap = float(K);
        for (int i = 1; i < io.n; ++i) { const float d = io.e[i].t - io.e[i - 1].t; if (d > 0.01f) gap = std::min(gap, d); }
        gap = std::max(1.f, std::floor(gap));
        if (gap >= float(K)) gap = 1;
        for (int i = 0; i < io.n; ++i) { MNote& y = io.e[i]; y.t = std::fmod(y.t + gap, float(K)); y.len = std::min(y.len, float(K) - y.t); }
        io.sort();
        return;
    }
    case DW_LONGER: { // the last onset again, a step or more later
        if (io.n < 1) return;
        const float last = io.e[io.n - 1].t, at = std::floor(last) + std::max(1.f, std::floor(std::min(float(K) - last, 2.f)));
        if (at >= float(K)) return;
        for (int i = 0, n0 = io.n; i < n0; ++i) if (std::fabs(io.e[i].t - last) < 0.01f) { io.e[i].len = std::min(io.e[i].len, at - last); MNote y = io.e[i]; y.t = at; y.len = dr ? 1 : float(K) - at; y.u = -1; io.add(y); }
        io.sort();
        return;
    }
    case DW_DOUBLED: // twice as fast, twice
        for (int i = 0; i < io.n; ++i) for (int k = 0; k < 2; ++k) { MNote y = io.e[i]; y.t = y.t / 2 + half * float(k); y.len = std::max(0.5f, y.len / 2); if (k) y.u = -1; tmp.add(y); }
        replace(); io.sort();
        return;
    case DW_PICKUP: { // a note a step under the first, just before it
        if (io.n < 1 || io.e[0].t < 1) return;
        MNote y = io.e[0];
        y.t = io.e[0].t - 1; y.len = 1; y.u = -1; y.flags &= uint8_t(~(MNote::G | MNote::A));
        if (!dr) y.n = int16_t(clampNote(sc.shift(y.n, -1)));
        y.v = clampVel(y.v * 0.85f);
        io.add(y); io.sort();
        return;
    }
    case DW_NOPICK: { // without its first onset (a line of three or more)
        int onsets = 0; for (int i = 0; i < io.n; ++i) if (i == 0 || io.e[i].t - io.e[i - 1].t > 0.01f) ++onsets;
        if (onsets < 3) return;
        const float first = io.e[0].t;
        for (int i = 0; i < io.n; ++i) if (std::fabs(io.e[i].t - first) >= 0.01f) tmp.add(io.e[i]);
        replace();
        return;
    }
    case DW_PADS: case DW_RINGS: { // the first chord held (PADS: the bar; RINGS: struck again at the half)
        if (dr || io.n < 1) return;
        const float first = io.e[0].t;
        for (int k = 0; k < (word == DW_RINGS ? 2 : 1); ++k)
            for (int i = 0; i < io.n; ++i) if (std::fabs(io.e[i].t - first) < 0.01f) { MNote y = io.e[i]; y.t = word == DW_RINGS ? half * float(k) : 0; y.len = word == DW_RINGS ? half : float(K); if (k) y.u = -1; tmp.add(y); }
        replace();
        return;
    }
    case DW_CHUGS: { // eighths on the lowest note, short and hard on the beat
        if (dr || io.n == 0) return;
        const int lo = lowest(); const float e = float(K) / 8;
        for (int k = 0; k < 8; ++k) { MNote x; x.t = float(k) * e; x.len = e * 0.45f; x.n = int16_t(lo); x.v = clampVel(k % 2 ? firstVel() * 0.8f : firstVel()); tmp.add(x); }
        replace();
        return;
    }
    case DW_PICKS: { // the first chord picked in eighths, up and down
        if (dr || io.n == 0) return;
        int ns[8], m = 0; const float first = io.e[0].t;
        for (int i = 0; i < io.n && m < 8; ++i) if (std::fabs(io.e[i].t - first) < 0.01f) ns[m++] = io.e[i].n;
        std::sort(ns, ns + m);
        static const int ARP[8] = { 0, 1, 2, 1, 2, 3, 2, 1 };
        const float e = float(K) / 8;
        const int fifth = over(c, ns[0], 7), per = perOf(c), offsets[] = { 0, fifth, per, per + fifth };
        for (int k = 0; k < 8; ++k) {
            MNote x; x.t = float(k) * e; x.len = e;
            x.n = int16_t(m > 1 ? ns[ARP[k] % m] : clampNote(ns[0] + offsets[ARP[k]]));
            x.v = clampVel(firstVel() * (k % 2 ? 0.8f : 1)); tmp.add(x);
        }
        replace();
        return;
    }
    case DW_HATS: // the drummer's hats alone (closed, open, the rim)
        if (!dr) return;
        for (int i = 0; i < io.n; ++i) { const int p = pmod(io.e[i].n, 8); if (p == 3 || p == 4 || p == 6) tmp.add(io.e[i]); }
        replace();
        return;
    case DW_RIDE: { // the hats on the beats only, the rest as it is
        if (!dr) return;
        const int beat = beatSteps(c);
        for (int i = 0; i < io.n; ++i) { const int p = pmod(io.e[i].n, 8); const float b = io.e[i].t / float(beat); if ((p != 3 && p != 4) || std::fabs(b - std::round(b)) < 0.02f) tmp.add(io.e[i]); }
        replace();
        return;
    }
    case DW_FILL: { // the second half a fill: kick and hats kept, the snare's run, two toms
        if (!dr) return;
        for (int i = 0; i < io.n; ++i) { const int p = pmod(io.e[i].n, 8); if (io.e[i].t < half || p == 0 || p == 3) tmp.add(io.e[i]); }
        const int H = K / 2;
        for (int r = 0; r < H; ++r) {
            const bool sn = K == 16 ? (0xDD >> r) & 1 : (0x2D >> r) & 1, tom = r == 1 || r == H - 3;
            if (sn) { MNote x; x.t = float(H + r); x.n = 1; x.v = clampVel(firstVel() * (0.75f + 0.25f * float(r) / float(H))); tmp.add(x); }
            if (tom) { MNote x; x.t = float(H + r); x.n = 5; x.v = firstVel(); tmp.add(x); }
        }
        replace(); io.sort();
        return;
    }
    case DW_STOPS: { // cut at the last beat: the band stops there
        const int beat = beatSteps(c);
        for (int i = 0; i < io.n; ++i) { MNote y = io.e[i]; if (y.t >= float(K - beat) - 0.01f) continue; y.len = std::min(y.len, float(K - beat) - y.t); tmp.add(y); }
        replace();
        return;
    }
    case DW_OUT: io.n = 0; return; // the bar rests
    default: return;
    }
}

uint32_t stageSalt(const MangleCtx& c, int si) {
    const uint32_t h = hash32(c.song->seed, uint32_t(c.t), uint32_t(c.bar), uint32_t(si) + 101u);
    return c.layer < 0 ? h : hash32(h, uint32_t(c.layer) + 7u, 0x4C41u); // (a layer's chain throws its own dice)
}
} // namespace

// ====================================================================== bars, live, bake
void chordsForBar(const Song& s, int scene, long sceneBar, MangleCtx& c) {
    c.home = chordOn(s, c.track, homeChord(s, scene));
    c.scene = scene;
    c.sceneBar = sceneBar;
    int was = -2;
    for (int i = 0; i < 16; ++i) {
        int index = -1;
        const Chord ch = chordAt(s, scene, double(sceneBar) * 4 + i / 4.0, &index);
        c.under[i] = i > 0 && index == was ? c.under[i - 1] : chordOn(s, c.track, ch);
        was = index;
    }
    c.chord = c.under[0];
    c.next = chordOn(s, c.track, chordAt(s, scene, double(sceneBar + 1) * 4));
}

const Chord& chordAtStep(const MangleCtx& c, float t) {
    return c.under[std::clamp(int(std::floor(double(t) * c.D + 1e-6)), 0, 15)];
}

void runMangles(const MangleCtx& c, NoteList& io, NoteList& scratch) {
    if (c.track == nullptr || c.mangles == nullptr) return;
    for (size_t i = 0; i < c.mangles->size(); ++i) {
        const MangleDef& m0 = (*c.mangles)[i];
        if (!m0.on || !(MANGLES[m0.type].modes & (1 << c.mode))) continue;
        // the pattern's lanes on this mangle's parameters: their values where the bar starts (0..127 over the range)
        MangleDef& m = const_cast<MangleDef&>(m0); // (the song's own, never const: put back below)
        float saved[mangleParams];
        bool laned = false;
        if (c.pattern != nullptr)
            for (const LaneDef& l : c.pattern->lanes) {
                if (!l.on || l.dst != LD_MANGLE || l.mangle != int(i) || l.mparam < 0 || l.mparam >= MANGLES[m.type].np) continue;
                const int v = laneValue(l, c.local0, c.pass0, c.pattern->len);
                if (v < 0) continue;
                if (!laned) { std::copy(m.p, m.p + mangleParams, saved); laned = true; }
                const MangleParam& mp = MANGLES[m.type].p[l.mparam];
                const float x = mp.min + (mp.max - mp.min) * float(v) / 127;
                m.p[l.mparam] = mp.list != nullptr || std::fabs(mp.max - mp.min) >= 2 ? std::round(x) : x;
            }
        const int si = int(i);
        const uint32_t salt = stageSalt(c, si);
        switch (m.type) {
        case MG_EUCLID: euclid(m, c, io); break;
        case MG_GROOVE: { if (c.mode != MODE_DRUMS) break; lanes(c, m.text2, m.p, 100, io, c.bar * c.steps); break; }
        case MG_ARP: arpBar(m, c, io, scratch, salt, si == c.liveStage); break;
        case MG_PROGRESSION: progression(m, c, io); break;
        case MG_ACID: acid(m, c, io, c.song->seed); break;
        case MG_THEME: theme(m, c, io); break;
        case MG_DEVELOP: {
            const int every = std::max(1, int(m.p[1])), on = (std::max(1, int(m.p[2])) - 1) % every;
            if (((c.bar % every) + every) % every == on) develop(std::clamp(int(m.p[0]), 0, DW_COUNT - 1), c, io, scratch);
            break;
        }
        default: rewrite(m, si, c, io, scratch, salt);
        }
        if (laned) std::copy(saved, saved + mangleParams, m.p);
    }
    io.sort();
}

namespace {
using RuleBits = std::array<uint8_t, 1024>;
// one pass of a variant's notes (section 19.1): the groups pick first, then each note is decided in order. A note out of
// its condition rests. A line that stops it wins over one that plays it, and that over its group's pick or its chance.
// before: what the variant's last pass played. start: the track step the pass began on, for the dice
void rulePass(const SubRules& R, uint32_t seed, uint32_t who, long pass, long start, long visit, const RuleBits& before, RuleBits& now) {
    RuleBits picked{};
    const uint32_t at = uint32_t(start);
    for (size_t g = 0; g < R.groups.size(); ++g) {
        const SubGroup& G = R.groups[g];
        const int size = int(G.notes.size());
        if (size == 0) continue;
        const int n = std::min(G.n, size);
        if (G.how == SP_RANDOM) { // each by its chance as a weight, none twice
            for (int k = 0; k < n; ++k) {
                float all = 0;
                for (int16_t m : G.notes) if (!picked[size_t(m)]) all += float(R.notes[size_t(m)].p);
                if (all <= 0) break;
                float x = hash01(hash32(seed, who + uint32_t(g) + 1u, at, 0x5B00u + uint32_t(k))) * all;
                int last = -1;
                for (int16_t m : G.notes) {
                    const SubRule& r = R.notes[size_t(m)];
                    if (picked[size_t(m)] || r.p <= 0) continue;
                    last = m; x -= float(r.p);
                    if (x < 0) break;
                }
                picked[size_t(last)] = 1;
            }
            continue;
        }
        for (int k = 0; k < n; ++k) { // on from where the last pass stopped
            const long turn = visit * n + k;
            int i = int(turn % size);
            if (G.how == SP_SHUFFLE) { // every member once, in a new order each time round
                std::array<uint8_t, 64> o;
                for (int q = 0; q < size; ++q) o[size_t(q)] = uint8_t(q);
                for (int q = size - 1; q > 0; --q) std::swap(o[size_t(q)], o[size_t(hash32(seed, who + uint32_t(g) + 1u, uint32_t(turn / size), 0x5C00u + uint32_t(q)) % uint32_t(q + 1))]);
                i = o[size_t(i)];
            }
            picked[size_t(G.notes[size_t(i)])] = 1;
        }
    }
    for (size_t i = 0; i < R.notes.size(); ++i) {
        const SubRule& r = R.notes[i];
        now[i] = 0;
        if (r.c >= 1 && r.c <= 3 && pass % (r.c + 1) != 0) continue;
        bool plays = r.group > 0 ? picked[i] != 0 : r.p >= 100 || hash01(hash32(seed, who, at, 0x5D000u + uint32_t(i))) * 100 < float(r.p);
        bool told = false, stopped = false;
        for (int l = r.line; l < r.line + r.lines; ++l) {
            const SubLine& x = R.lines[size_t(l)];
            const bool source = (x.before ? before : now)[size_t(x.from)] != 0;
            if (source == x.rests) continue;
            (x.stops ? stopped : told) = true;
        }
        now[i] = !stopped && (told || plays) ? 1 : 0;
    }
}
// ... on this pass. A line that looks back needs the passes before: the last 16 that played the variant, from silence
void ruleBits(const Pattern& P, int sub, int v, uint32_t seed, uint32_t who, long pass, long start, RuleBits& now) {
    const Sub& U = P.subs[size_t(sub)];
    const SubRules& R = U.vars[size_t(v)].rules;
    who += uint32_t(sub * 16 + v) * 64u;
    RuleBits before{};
    if (R.before) {
        long at[16];
        int n = 0;
        for (long q = pass - 1; q >= 0 && n < 16; --q) if (U.variantAt(int(q)) == v) at[n++] = q;
        while (n > 0) { const long q = at[--n]; rulePass(R, seed, who, q, start - (pass - q) * P.len, U.visits(v, q), before, now); before = now; }
    }
    rulePass(R, seed, who, pass, start, U.visits(v, pass), before, now);
}
} // namespace

namespace {
// ====================================================================== a turned chord
// C/E: the chord asks for a note other than its root at the bottom (an inversion, a slash bass, a held bass), and what
// follows it plays that. A bass plays it wherever it would have played the root. A track that plays whole chords goes
// to the chord's nearest notes, and puts the asked one lowest itself when no bass plays under it. A chord with its root
// at the bottom never comes here, so it plays note for note as it always has. Nothing is kept: it is worked out when
// such a bar is built, on the stack.
// The note at the bottom, as chordVoicing has it: a held bass is under everything, then the root doubled below, then the
// lowest of the notes placed by hand, or the inversion's.
int lowestOf(const Chord& ch, int per) {
    if (ch.pedal >= 0) return pmod(ch.pedal, per);
    if (ch.addBass) return pmod(ch.root, per);
    return pmod(ch.nv > 0 ? ch.root + *std::min_element(ch.voicing, ch.voicing + ch.nv) : ch.bass, per);
}
inline bool turned(const Chord& ch, int per) { return ch.n > 0 && lowestOf(ch, per) != pmod(ch.root, per); }

// How a track has its notes from the chords with these mangles: not at all; moved with them; or spelt out by a
// PROGRESSION, which plays the lowest note as it is written already
enum Hears { HEARS_NOT, HEARS_MOVED, HEARS_SPELT };
Hears hears(const Track& tr, const std::vector<MangleDef>* mangles) {
    if (tr.mode > MODE_MONO) return HEARS_NOT;
    bool own = false, moved = false; // (a mangle that reads the chords stands in for the track's own following)
    if (mangles != nullptr)
        for (const MangleDef& m : *mangles) {
            if (!m.on) continue;
            if (m.type == MG_PROGRESSION) return HEARS_SPELT;
            if (m.type == MG_FOLLOW) own = moved = true;
            if (m.type == MG_THEME) { own = true; moved = moved || int(m.p[1]) != 2; }
        }
    return (own ? moved : tr.follow != FOLLOW_OFF) ? HEARS_MOVED : HEARS_NOT;
}

// Who has the low notes of a scene, among the tracks that hear its chords. bass: a bass plays (Mix.h's role: said by
// the song, or read from the name and the notes). low: with no bass, the lowest of the others, a lead only if there is
// nothing else, a singer never. Muting is the mixer's and changes no notes.
struct Low { bool bass = false; int low = -1; };
Low lowIn(const Song& s, int scene) {
    Low r;
    double least = 1e9;
    for (int i = 0; i < s.nTracks; ++i) {
        const Track& tr = s.tracks[size_t(i)];
        const int p = scene >= 0 && scene < int(s.scenes.size()) ? s.scenes[size_t(scene)].pats[i] : 0;
        if (p < 0 || p >= int(tr.patterns.size()) || tr.roleNow == ROLE_VOICE) continue;
        const Pattern& P = tr.patterns[size_t(p)];
        if (hears(tr, &P.mangles) == HEARS_NOT) continue;
        double sum = 0, n = 0; // the middle of what is written, or of where its generator plays
        for (const NoteEv& e : P.notes) { sum += e.n; ++n; }
        for (const MangleDef& m : P.mangles) if (m.on && (m.type == MG_THEME || m.type == MG_PROGRESSION)) { sum += m.p[m.type == MG_THEME ? 0 : 2]; ++n; }
        if (n == 0) continue;
        r.bass = r.bass || tr.roleNow == ROLE_BASS;
        const double at = sum / n + (tr.roleNow == ROLE_LEAD ? 128 : 0);
        if (at < least) { least = at; r.low = i; }
    }
    return r;
}

// The notes v of a whole chord (n, from the lowest up) as the turned chord has them. Each goes to the nearest place
// above the one before: a note of the chord, or where it is when that is a colour (a tone away from the chord's notes,
// as a ninth is). lowest: the first is the note asked for.
void turnChord(const Chord& ch, bool lowest, const int* v, int n, int* to, int per) {
    auto tone = [&](int m) { for (int k = 0; k < ch.n; ++k) if (pmod(m - ch.root - ch.tones[k], per) == 0) return true; return false; };
    int k = 0, under = -1;
    if (lowest) { to[0] = clampNote(v[0] + near6(lowestOf(ch, per) - v[0], per)); under = to[0]; k = 1; }
    for (; k < n; ++k) {
        const int m = v[k];
        const bool colour = !tone(m - 1) && !tone(m + 1);
        to[k] = m;
        for (int d = 0; d < 3 * per; ++d) {
            const int down = m - d, up = m + d;
            if (down > under && (tone(down) || (d == 0 && colour))) { to[k] = down; break; }
            if (up > under && tone(up)) { to[k] = up; break; }
        }
        to[k] = clampNote(to[k]);
        under = std::max(under, to[k]);
    }
}

// The bar's notes (after the track has followed; in order of time) under the turned chords. root: which of them are the
// chord's root, or stand where the riff has its home's.
void playTurned(const MangleCtx& c, const bool* root, NoteList& io) {
    const Low who = lowIn(*c.song, c.scene);
    const bool bass = c.track->roleNow == ROLE_BASS, lowest = bass || !who.bass;
    const int per = perOf(c);
    auto beat = [&](int i) { return &chordAtStep(c, io.e[i].t); };
    for (int i = 0, end = 0; i < io.n; i = end) {
        const Chord* ch = beat(i);
        // what is struck together (a strum, too): each pitch once, from the lowest up
        int v[16], to[16], n = 0;
        for (end = i; end < io.n && io.e[end].t - io.e[i].t < 0.45f && sameChord(*beat(end), *ch); ++end) {
            int at = 0;
            while (at < n && v[at] < io.e[end].n) ++at;
            if ((at < n && v[at] == io.e[end].n) || n == 16) continue;
            for (int k = n++; k > at; --k) v[k] = v[k - 1];
            v[at] = io.e[end].n;
        }
        if (!turned(*ch, per)) continue;
        if (n >= 3) {
            turnChord(*ch, lowest, v, n, to, per);
            for (int j = i; j < end; ++j) for (int k = 0; k < n; ++k) if (io.e[j].n == v[k]) { io.e[j].n = int16_t(to[k]); break; }
        } else if (bass || (!who.bass && who.low == c.t)) {
            for (int j = i; j < end; ++j) if (root[j]) io.e[j].n = int16_t(clampNote(io.e[j].n + near6(lowestOf(*ch, per) - io.e[j].n, per)));
        }
    }
}
} // namespace

void buildBar(const MangleCtx& c0, const BarSource& src, long kStart, NoteList& out, NoteList& carryOut, NoteList& scratch, NoteList* preFollow) {
    out.clear();
    carryOut.clear();
    MangleCtx c = c0;
    const Track& tr = *c.track;
    RuleBits rules[8]; // the SUBs whose lines and groups choose their notes: what plays on the pass at hand
    int rulesPat = -1, rulesPass = -1;
    for (int j = 0; j < c.steps; ++j) {
        int pat = 0, local = 0, pass = 0;
        if (!src.step(kStart + j, pat, local, pass) || pat < 0 || pat >= int(tr.patterns.size())) continue;
        const Pattern& P = tr.patterns[size_t(pat)];
        if (c.pattern == nullptr) { c.pattern = &P; c.mangles = &P.mangles; c.local0 = local; c.pass0 = pass; } // the bar's mangles: its first pattern's
        const LaneDef* velLane = nullptr;
        for (const LaneDef& l : P.lanes) if (l.on && l.dst == LD_VELOCITY) velLane = &l;
        const int laneVel = velLane != nullptr ? laneValue(*velLane, local, pass, P.len) : -1;
        // the SUBs (section 19): each plays the variant its pass is on. The shown one is the pattern's own notes; another
        // takes the rectangle's notes away and puts its own there (an index past the pattern's for the chance's dice)
        int playing[8];
        bool swapped = false;
        for (size_t u = 0; u < P.subs.size() && u < 8; ++u) { playing[u] = P.subs[u].variantAt(pass); swapped = swapped || playing[u] != P.subs[u].sel; }
        if (rulesPat != pat || rulesPass != pass) {
            rulesPat = pat; rulesPass = pass;
            for (size_t u = 0; u < P.subs.size() && u < 8; ++u)
                if (!P.subs[u].vars[size_t(playing[u])].rules.notes.empty())
                    ruleBits(P, int(u), playing[u], c.song->seed, uint32_t(c.t) * 977u + uint32_t(pat) * 131072u, pass, c.bar * c.steps + j - local, rules[u]);
        }
        const size_t nOwn = P.notes.size();
        size_t nAll = nOwn;
        if (swapped) for (size_t u = 0; u < P.subs.size() && u < 8; ++u) if (playing[u] != P.subs[u].sel) nAll += P.subs[u].vars[size_t(playing[u])].notes.size();
        for (size_t ni = 0; ni < nAll; ++ni) {
            const NoteEv* np = nullptr;
            if (ni < nOwn) {
                np = &P.notes[ni];
                if (swapped) { bool gone = false; for (size_t u = 0; u < P.subs.size() && u < 8 && !gone; ++u) gone = playing[u] != P.subs[u].sel && P.subs[u].inside(*np); if (gone) continue; }
            } else {
                size_t k = ni - nOwn;
                for (size_t u = 0; u < P.subs.size() && u < 8 && np == nullptr; ++u) {
                    if (playing[u] == P.subs[u].sel) continue;
                    const auto& vn = P.subs[u].vars[size_t(playing[u])].notes;
                    if (k < vn.size()) np = &vn[k]; else k -= vn.size();
                }
                if (np == nullptr) continue;
            }
            const NoteEv& nt = *np;
            // The pattern pass carries phase through kit wraps and resets at a section boundary.
            const int length = P.loopSteps(nt.n);
            const int64_t tick = int64_t(pass) * P.len + local;
            if (nt.s != (length == P.len ? local : tick % length)) continue;
            const bool ruled = nt.rule >= 0;
            if (ruled && !rules[size_t(nt.rule / 1024)][size_t(nt.rule % 1024)]) continue;
            if (!ruled && nt.p < 100 && hash01(hash32(c.song->seed, uint32_t(c.t) * 977u + uint32_t(pat), uint32_t(c.bar) * 64u + uint32_t(j), uint32_t(ni))) * 100 >= float(nt.p)) continue;
            if (!ruled && nt.c >= 1 && nt.c <= 3 && (length == P.len ? pass : tick / length) % (nt.c + 1) != 0) continue;
            const int reps = std::max(1, nt.r);
            const bool rolls = reps > 1 && !onThird((double(j) + nt.o / 100.0) * c.D);
            for (int q = 0; q < reps; ++q) {
                MNote x;
                x.t = float(j) + nt.o / 100 + float(q) / float(reps);
                x.len = reps > 1 && q + 1 < reps ? 0.9f / float(reps) : reps > 1 ? std::max(0.9f / float(reps), float(nt.l) - float(q) / float(reps)) : float(nt.l); // (a note may be shorter than its roll: the last is as short as the rest)
                x.n = int16_t(nt.n);
                x.u = q == 0 ? nt.u : int16_t(-1); x.lead = nt.lead; // (a ratchet's repeats carry the vowel on)
                x.rv = uint8_t(nt.rv);
                x.j = uint8_t(q == 0 ? nt.j : (nt.j & ~JOIN_HOW) | JOIN_STROKE);
                x.x = nt.x; // (a ratchet's repeats each from the curves' start)
                x.v = clampVel(float(laneVel > 0 ? laneVel : nt.v) * (1 - float(q) * 0.12f));
                if (nt.g && q == 0) x.flags |= MNote::G;
                if (nt.a) x.flags |= MNote::A;
                if (rolls) x.flags |= MNote::SWAY;
                if (q > 0) x.flags |= MNote::MORE;
                if (nt.c == 4) x.flags |= MNote::FILL;
                if (nt.c == 5) x.flags |= MNote::NOFILL;
                if (q == 0 && nt.flam > 0 && c.bpm > 0) { // (the light stroke on the step, the note after it)
                    const float late = float(std::min(.9, double(nt.flam) * c.bpm / 15000 / c.D)); MNote y = x; y.len = late * .9f; y.v = clampVel(float(x.v) * .6f); y.flags &= uint8_t(~MNote::A); out.add(y);
                    x.t += late; x.len = std::max(.05f, x.len - late); x.u = -1; x.flags &= uint8_t(~MNote::G);
                }
                out.add(x);
            }
        }
        for (const Sub& U : P.subs) { // (section 19.2) a LIFE SUB: the notes of its picture that start here
            if (U.life == nullptr) continue;
            int from = 0, to = 0;
            U.life->range((src.before(kStart + j) + pass) / U.every, from, to);
            for (int i = from; i < to; ++i) {
                const LifeNote& e = U.life->notes[size_t(i)];
                const int n = U.keys[size_t(e.r)], at = e.c * U.step, length = P.loopSteps(n);
                if (U.s + at != (length == P.len ? local : (int64_t(pass) * P.len + local) % length)) continue;
                MNote x;
                x.t = float(j); x.len = float(std::min(e.len * U.step, U.len - at)); x.n = int16_t(n);
                x.v = clampVel(float(laneVel > 0 ? laneVel : e.v));
                out.add(x);
            }
        }
    }
    for (int i = 0; i < out.n; ++i)
        if (out.e[i].t + out.e[i].len > float(c.steps)) { MNote x = out.e[i]; x.t -= float(c.steps); carryOut.add(x); }
    if (c.pattern == nullptr && c.nLive == 0) { if (preFollow != nullptr) preFollow->clear(); return; } // a rest: no pattern, so none of its mangles (but an ARP's live notes)
    runMangles(c, out, scratch);
    if (preFollow != nullptr) { preFollow->n = out.n; std::copy(out.e, out.e + out.n, preFollow->e); }
    // the track follows the chords: after the mangles, each note from the home chord to the chord under it (at its beat);
    // not on drums, and not when the pattern's own mangles already read the chord track (FOLLOW, PROGRESSION, THEME)
    if (c.mode == MODE_DRUMS || c.song == nullptr) return;
    const int per = perOf(c);
    const bool turns = hears(*c.track, c.mangles) == HEARS_MOVED && std::any_of(std::begin(c.under), std::end(c.under), [&](const Chord& ch) { return turned(ch, per); });
    bool own = false, root[NoteList::cap];
    if (c.mangles != nullptr)
        for (const auto& m : *c.mangles) own = own || (m.on && (m.type == MG_FOLLOW || m.type == MG_PROGRESSION || m.type == MG_THEME));
    for (int i = 0; i < out.n; ++i) {
        MNote& x = out.e[i];
        const Chord& ch = chordAtStep(c, x.t);
        const int was = x.n;
        if (!own && c.track->follow != FOLLOW_OFF) x.n = int16_t(clampNote(followTrack(*c.song, c.track, x.n, ch, c.home, c.track->follow)));
        root[i] = pmod(x.n - ch.root, per) == 0 || (!own && pmod(was - c.home.root, per) == 0);
    }
    if (turns) playTurned(c, root, out);
}

void layerBar(const MangleCtx& c, const OpLayer& L, const NoteList& in, bool plays, const NoteList& carry, NoteList& out, NoteList& carryNext, NoteList& scratch) {
    out.n = in.n;
    std::copy(in.e, in.e + in.n, out.e);
    carryNext.clear();
    for (int i = 0; i < out.n; ++i)
        if (out.e[i].t + out.e[i].len > float(c.steps)) { MNote x = out.e[i]; x.t -= float(c.steps); carryNext.add(x); }
    if (!plays && c.nLive == 0) { out.clear(); return; }
    MangleCtx lc = c;
    lc.mode = MODE_POLY;  // (a layer is polyphonic: its chain is a POLY track's)
    lc.mangles = &L.mangles;
    lc.pattern = nullptr; // (the pattern's lanes name the pattern's mangles, not these)
    lc.carry = &carry;
    lc.layer = L.op;
    runMangles(lc, out, scratch);
}

bool mangleLive(const MangleDef& m, int index, const MangleCtx& c, NoteList& io, NoteList& scratch, uint32_t dice) {
    if (!m.on || !(MANGLES[m.type].modes & (1 << c.mode))) return true;
    if (m.type == MG_JOIN || m.type == MG_SPLIT) return true; // (they need the notes' lengths: a live note has none yet)
    if (m.type == MG_ARP) return false;
    if (m.type == MG_USER && (m.prog < 0 || size_t(m.prog) >= c.song->notes.size() || c.song->notes[size_t(m.prog)].gen)) return true;
    if (std::strcmp(MANGLES[m.type].kind, "gen") == 0 || m.type == MG_DEVELOP) return true;
    rewrite(m, index, c, io, scratch, dice);
    return true;
}

void arpTick(const MangleDef& m, const int* held, const int* heldVel, int nheld, long tick, uint32_t seed, int* out, int* outVel, int& nout, int per) {
    nout = 0;
    if (nheld <= 0) return;
    int order[64], vel[64];
    const int nh = std::min(nheld, 16);
    for (int i = 0; i < nh; ++i) { order[i] = held[i]; vel[i] = heldVel[i]; }
    const int mode = int(m.p[0]);
    if (mode != 4) // ORDER keeps the order played; the rest sort by pitch
        for (int i = 1; i < nh; ++i) for (int j = i; j > 0 && order[j - 1] > order[j]; --j) { std::swap(order[j - 1], order[j]); std::swap(vel[j - 1], vel[j]); }
    const int oct = std::clamp(int(m.p[2]), 1, 4);
    int seq[64], sv[64], L = 0;
    for (int o = 0; o < oct; ++o) for (int i = 0; i < nh && L < 64; ++i) { seq[L] = order[i] + per * o; sv[L++] = vel[i]; }
    if (mode == 5) { for (int i = 0; i < L; ++i) { out[nout] = seq[i]; outVel[nout++] = sv[i]; } return; } // CHORD
    long idx = 0;
    const long t = tick < 0 ? 0 : tick;
    switch (mode) {
    case 1: idx = L - 1 - long(t % L); break;                                      // DOWN
    case 2: { const long P2 = L > 1 ? 2 * L - 2 : 1, x = t % P2; idx = x < L ? x : P2 - x; break; } // UP-DOWN
    case 3: idx = long(hash32(seed, uint32_t(t), 33u) % uint32_t(L)); break;       // RANDOM
    default: idx = long(t % L);                                                     // UP, ORDER
    }
    out[0] = seq[idx];
    outVel[0] = sv[idx];
    nout = 1;
}


Json adoptFollow(const Json& in, bool each) {
    Json j = in;
    const std::unique_ptr<Song> kept(new Song(songFromJson(in))); // (a big thing for a small stack)
    const Song& s = *kept;
    Json* tracks = j.find("tracks");
    if (tracks == nullptr) return j;
    for (int t = 0; t < s.nTracks && t < int(tracks->size()); ++t) {
        const Track& tr = s.tracks[size_t(t)];
        Json& tj = tracks->at(size_t(t));
        if (tr.mode == MODE_DRUMS) { tj.set("follow", "OFF"); continue; }
        // what each written note must be, for every place its pattern plays (section, pass); one answer or none
        std::map<std::pair<int, int>, int> want; // (pattern, note index) -> written
        std::set<int> loose; // the patterns with no one answer (a riff heard over two chords, a mangle's)
        bool ok = true;
        const double D = DIV_STEPS[std::clamp(tr.div, 0, 4)];
        for (size_t si = 0; si < s.sections.size() && ok; ++si) {
            const int scene = s.sections[si].scene;
            if (scene < 0 || scene >= int(s.scenes.size())) continue;
            const int p = s.scenes[size_t(scene)].pats[t];
            if (p < 0 || p >= int(tr.patterns.size())) continue;
            const Pattern& P = tr.patterns[size_t(p)];
            if (loose.count(p)) continue;
            // (through mangles it cannot be undone; a SUB's other variants are not rewritten)
            if (P.len <= 0 || !P.mangles.empty() || !P.subs.empty()) { loose.insert(p); ok = each; continue; }
            const Chord home = chordOn(s, &tr, homeChord(s, scene));
            const long steps = long(std::lround(double(s.sections[si].bars * s.sections[si].repeat) * 16 / D));
            bool one = true;
            for (long k = 0; k < steps && one; ++k)
                for (size_t ni = 0; ni < P.notes.size() && one; ++ni) {
                    const NoteEv& e = P.notes[ni];
                    if (e.s != int(k % P.len)) continue;
                    const long bars = long(std::floor(double(k) * D / 16 + 1e-9));
                    const double struck = std::clamp(std::floor(std::fmod(double(k) * D, 16) + e.o / 100.0 * D + 1e-6), 0.0, 15.0); // (where it is struck, as buildBar reads it)
                    const double beat = double(bars) * 4 + struck / 4;
                    const int w = unfollowTrack(s, &tr, e.n, chordOn(s, &tr, chordAt(s, scene, beat)), home, FOLLOW_DEGREE);
                    if (w < 0) { one = false; break; }
                    auto it = want.find({ p, int(ni) });
                    if (it == want.end()) want[{ p, int(ni) }] = w;
                    else if (it->second != w) one = false;
                }
            if (!one) { loose.insert(p); ok = each; }
        }
        Json* pats = tj.find("patterns");
        // (the reader's patterns one for one with the JSON's, or the indexes would slip: a pattern it dropped or made)
        if (pats == nullptr || !pats->isArray() || pats->size() != tr.patterns.size()) ok = false;
        for (size_t p = 0; ok && pats != nullptr && p < pats->size() && p < tr.patterns.size(); ++p)
            ok = (*pats)[p]["notes"].size() == tr.patterns[p].notes.size(); // (a note the reader dropped: the indexes would slip)
        if (!ok || pats == nullptr) { tj.set("follow", "OFF"); continue; }
        for (const auto& kv : want) {
            if (size_t(kv.first.first) >= pats->size() || loose.count(kv.first.first)) continue;
            Json& pj = pats->at(size_t(kv.first.first));
            Json* notes = pj.find("notes");
            if (notes == nullptr || size_t(kv.first.second) >= notes->size()) continue;
            // (patternFrom keeps notes in order and drops none it can read: indexes match; arrays [s, n, ...] too)
            Json& nj = notes->at(size_t(kv.first.second));
            if (nj.isArray()) nj.at(1) = Json(kv.second); else nj.set("n", kv.second);
        }
        tj.set("follow", "DEGREE");
        if (!loose.empty()) tj.set("moved", int(loose.size())); // (for who asked: a song keeps no such thing)
    }
    if (Json* progs = j.find("progs")) // the home each is written against, kept when the chords are edited
        for (auto& q : progs->items()) if (q.isObject() && !q["home"].isObject() && q["chords"].size() > 0 && q["chords"][0].isObject()) q.set("home", q["chords"][0]);
    return j;
}

void humanizeNote(const Song& s, int t, long k0, int i, double D, float human, double& at, int& vel) {
    const float dyn = s.tracks[size_t(t)].dynamics; // (the track's DYNAMICS: its velocities opened out from 90, or drawn in)
    if (dyn != 100) vel = std::clamp(int(std::lround(90 + (vel - 90) * double(dyn) / 100)), 1, 127);
    const double hum = human / 100;
    if (hum <= 0) return;
    const uint32_t h = hash32(s.seed, uint32_t(t), uint32_t(k0), uint32_t(i) + 991u);
    at += (hash01(h) * 2 - 1) * hum * D * 0.15;
    vel = std::clamp(int(std::lround(vel + (hash01(hash32(h, 5)) * 2 - 1) * hum * 22)), 1, 127);
}

Json renderPattern(const Song& s, int t, int p, int bars, int scene, int& len, int layer) {
    Json notes = Json::array();
    len = 16;
    if (t < 0 || t >= numTracks) return notes;
    const Track& tr = s.tracks[size_t(t)];
    if (p < 0 || p >= int(tr.patterns.size())) return notes;
    const Pattern& P = tr.patterns[size_t(p)];
    const double D = DIV_STEPS[std::clamp(tr.div, 0, 4)];
    const int K = std::max(1, int(std::lround(16 / D)));
    if (scene < 0) for (size_t i = 0; i < s.scenes.size() && scene < 0; ++i) if (s.scenes[i].pats[t] == p) scene = int(i);
    if (scene < 0 && !s.scenes.empty()) scene = 0;
    if (bars > 0) len = std::min(bars * K, 256 * 16);
    else {
        // Bound the extra preview for mangles, but always show every editable step.
        long cycleBars = 1;
        double seqBeats = 0;
        if (scene >= 0 && scene < int(s.scenes.size()) && s.scenes[size_t(scene)].prog >= 0) seqBeats = s.progs[size_t(s.scenes[size_t(scene)].prog)].total;
        else if (!s.progs.empty()) seqBeats = s.progs[0].total;
        for (const auto& m : P.mangles) {
            if (!m.on) continue;
            if (m.type == MG_DEVELOP) cycleBars = std::max(cycleBars, long(std::max(1.f, m.p[1])));
            if (m.type == MG_PROGRESSION && m.text != "SONG") cycleBars = std::max(cycleBars, long(m.chords.size()) * long(std::max(1.f, m.p[0])));
            if ((m.type == MG_PROGRESSION && m.text == "SONG") || m.type == MG_THEME || m.type == MG_FOLLOW) cycleBars = std::max(cycleBars, long(std::ceil(seqBeats / 4 - 1e-9)));
        }
        len = std::max(P.len, int(std::min(64L, cycleBars * K)));
        for (int steps : P.padSteps) len = std::max(len, steps);
        for (const auto& lane : P.lanes) if (lane.on) len = std::max(len, int(lane.vals.size()));
    }
    auto list = std::make_unique<NoteList>(), carry = std::make_unique<NoteList>(), carry2 = std::make_unique<NoteList>(), scratch = std::make_unique<NoteList>();
    struct FixedSource : BarSource {
        const Pattern* P = nullptr;
        int pat = 0;
        bool step(long k, int& pp, int& local, int& pass) const override { pp = pat; local = int(k % P->len); pass = int(k / P->len); return true; }
    } src;
    src.P = &P;
    src.pat = p;
    MangleCtx c;
    c.song = &s; c.track = &tr; c.t = t; c.mode = tr.mode; c.steps = K; c.D = D; c.bpm = s.bpm;
    const int nb = (len + K - 1) / K;
    const OpLayer* L = layer >= 0 && layer < int(tr.layers.size()) && tr.mode != MODE_DRUMS ? &tr.layers[size_t(layer)] : nullptr;
    if (layer >= 0 && L == nullptr) return notes;
    auto pre = std::make_unique<NoteList>(), lay = std::make_unique<NoteList>(), lcarry = std::make_unique<NoteList>(), lcarry2 = std::make_unique<NoteList>();
    for (int b = 0; b < nb; ++b) {
        c.bar = b;
        chordsForBar(s, scene, b, c);
        c.carry = carry.get();
        buildBar(c, src, long(b) * K, *list, *carry2, *scratch, L != nullptr && L->follows ? pre.get() : nullptr);
        std::swap(carry, carry2);
        if (L != nullptr) { // as the engine's buildTrackBar
            layerBar(c, *L, L->follows ? *pre : *list, true, *lcarry, *lay, *lcarry2, *scratch);
            std::swap(lcarry, lcarry2);
        }
        const NoteList& out = L != nullptr ? *lay : *list;
        const long k0 = long(b) * K;
        for (int i0 = 0; i0 < out.n; ++i0) {
            const MNote& x = out.e[i0];
            const int i = L != nullptr ? i0 + 4096 * (layer + 1) : i0; // (the engine's dice for the layer's humanize)
            // as scheduleStep: the note's step, its offset, the track's humanize (timing in steps here)
            double at = double(k0) + x.t;
            int vel = x.v;
            double atD = at * D;
            humanizeNote(s, t, k0, i, D, tr.human, atD, vel);
            at = atD / D;
            if (at < 0 || at >= len) continue;
            int st = int(std::floor(at + 0.5));
            int o = int(std::lround((at - st) * 100));
            if (st >= len) { st = len - 1; o = 50; }
            Json n = Json::object();
            n.set("s", st); n.set("n", int(x.n)); n.set("l", std::max(1, int(std::lround(x.len < 0 ? 1 : x.len))));
            n.set("v", vel); n.set("p", 100);
            n.set("c", (x.flags & MNote::FILL) ? 4 : (x.flags & MNote::NOFILL) ? 5 : 0);
            n.set("r", 1); n.set("o", std::clamp(o, -50, 50));
            n.set("g", (x.flags & MNote::G) ? 1 : 0); n.set("a", (x.flags & MNote::A) ? 1 : 0);
            notes.push(std::move(n));
        }
    }
    return notes;
}

} // namespace s88
