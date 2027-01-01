// THE SINGER on a track (docs/SINGER.md, "In the engine"): what the engine gives her line, and where her sound goes.
//
// She is VOICE's seventh engine (Speech.h, SE_SINGER). A track has one of her, however many keys are down: her line
// (SingerLine.h) is sung beside the track's voices and goes into the track before its inserts. The voices still start
// and end as ever, for the operators beside her and for what the screen shows, but her operator is silent in them.
// The newest key supplies the filter envelope, lanes and modulation. A second SINGER in a patch, a MANGLE's layer, SAY IT, and
// an engine without her card sing with SUNG instead (singerOf in Model.h; `singer` in Commands.cpp says which it is).
//
// The first sound that asks selects the numbered singer for the track.
// Or it has a group (the operator's `choir`). A line is then sung by up to eight, each apart from the first a little in
// time, tune, breath and voice. Each has a part of their own over or under a single note (ChoirParts.h); a chord is shared
// among them. Every kind of voice in the group is a line of its own, the highest first, and takes that much of a chord.
#include "VoiceDsp.h"
#include "Tract.h"
#include "EngineRt.h"
#include "SingerLine.h"
#include <mutex>

namespace s88 {
namespace singer { int evictUnusedCards(uint32_t inUseMask, int keepUnused); }

// One filter history per continuous line, never on the track sum (which also contains
// already-filtered operators). Targets are sparse, at the first sample of each control
// block. Space for even one-sample blocks and comb delays is made with the line.
struct singer::TrackLine : Line {
    struct Target {
        int type = 0;
        double hz = 0, res = 0, shape = 0;
    };
    struct Step {
        uint64_t at = UINT64_MAX;
        int ramp = 0;
        bool grit = false;
        Target a, b;
    };
    std::vector<Step> steps;
    struct Stage {
        isd::Filter filter;
        float delay[2 * isd::XFilter::LINE];
        Stage() { filter.xf.lend(delay); }
        void clear() {
            if (filter.mode) { filter.reset(); filter.mode = 0; }
        }
        void set(const Target& t, double rate, bool grit, int ramp) {
            if (t.type) filter.set(t.type, t.hz, t.res, rate, grit, ramp, t.shape);
            else clear();
        }
    };
    struct Path {
        Stage first, second;
        uint64_t until = 0;
        void clear() { first.clear(); second.clear(); until = 0; }
    } plain;
    using Paths = std::array<Path, maxVoicePlaces>;
    std::unique_ptr<Paths> madePaths;
    std::atomic<Paths*> paths { nullptr };
    void split() {
        if (!madePaths) {
            madePaths = std::make_unique<Paths>();
            paths.store(madePaths.get(), std::memory_order_release);
        }
    }
    TrackLine(double rate, int count, int block) : Line(rate, count), steps(size_t(block)) {}
    void clear() {
        plain.clear();
        if (auto* p = paths.load(std::memory_order_acquire)) for (auto& path : *p) path.clear();
    }
};

struct Engine::Singers {
    // A line for each track, and then the second of each, and so on, one for every kind of voice there is. The song that needs
    // one keeps it as well (Track::lines), so it is there for as long as any song that the audio thread may still read
    static constexpr size_t ALL = size_t(singer::SINGERS * numTracks);
    std::array<std::shared_ptr<singer::TrackLine>, ALL> own;
    // The audio thread's: the line it has in hand. It keeps one that its song no longer needs until that is silent. `held`
    // tells the others so
    std::array<singer::TrackLine*, ALL> line {};
    std::array<std::atomic<bool>, ALL> held {};
    std::array<singer::Who, ALL> voice {};
    std::atomic<uint32_t> songCards { 0 }, liveCards { 0 };
    unsigned performance = 0;
    struct Level { float l = 0, r = 0; };
    std::array<Level, ALL> level {};
    static singer::TrackLine* needed(const Song& s, size_t k) { return s.tracks[k % numTracks].lines[k / numTracks].get(); }
    // the line of place k now: the song's, or the one that is still to fall silent
    singer::TrackLine* at(const Song& s, size_t k) const { singer::TrackLine* l = needed(s, k); return l != nullptr ? l : line[k]; }
    std::atomic<const singer::Studio*> studio { nullptr };
    const Op plain;                                             // what she sings by when her patch has gone
    struct Read { uint64_t key = 0; double bpm = 120; std::shared_ptr<const std::vector<singer::Reading>> her; };
    std::array<Read, numTracks> read;                           // each track's phrases, and what they were worked out from
    std::atomic<int> readings { 0 };                            // how many times any were
};
void Engine::SingersGone::operator()(Singers* s) const { delete s; }
std::unique_ptr<Engine::Singers, Engine::SingersGone> Engine::makeSingers() { return std::unique_ptr<Singers, SingersGone>(new Singers()); }

namespace {
// what brings her as loud as the engine's other singers, before the card's own gain
constexpr float LEVEL = 1.5f;

// What every singer at one rate shares is made once for all the engines there are, and kept
const singer::Studio* studioFor(double rate) {
    static std::mutex one;
    static std::vector<std::unique_ptr<const singer::Studio>> all;
    const std::lock_guard<std::mutex> lock(one);
    for (const auto& s : all) if (s->rate == rate) return s.get();
    all.push_back(std::make_unique<const singer::Studio>(rate));
    return all.back().get();
}
static_assert(singer::CHOIR == singer::CHORUS);
const singer::Card* cardFor(const Track& t, int p = 0) { return t.cards[size_t(p)].get(); }
const singer::Range& rangeOf(const Track& t, int p) { return singer::ranges[t.who[size_t(p)]]; }
// Which of the track's lines one of a group sings in. (Another sound of the track may name a voice that has no line here: the first)
int lineOfMember(const Track& t, const Op& o, int i) {
    for (int p = 1; p < t.voices; ++p) if (t.who[size_t(p)] == o.members[size_t(i)].voice) return p;
    return 0;
}
int singersIn(const Track& t, const Op& o, int p) {
    if (o.choir < 2) return p == 0;
    int n = 0;
    for (int i = 0; i < o.choir; ++i) n += lineOfMember(t, o, i) == p;
    return n;
}
bool allUnison(const Op& o) {
    return std::all_of(o.members.begin(), o.members.begin() + o.choir, [](const ChoirMember& m) { return m.sings == 1; });
}
// Whole octaves, as few as will do: a tune that mostly fits is left alone
int octaves(const Track& t, int line) {
    const auto home = rangeOf(t, line);
    const auto place = [](const Pattern& p, const NoteEv& n, int& notes) {
        int over = 0;
        notes = 0;
        for (const NoteEv& x : p.notes) if (x.s == n.s) { ++notes; over += x.n > n.n; }
        return over;
    };
    int most = -1, best = 0;
    for (int o : { 0, 1, -1, 2, -2 }) {
        int fit = 0, all = 0;
        for (const Pattern& p : t.patterns) for (const NoteEv& n : p.notes) {
            int notes = 0;
            if (t.voices > 1) { const int at = place(p, n, notes); if (!singer::sungBy(at, notes, line, t.voices)) continue; }
            ++all; fit += n.n + 12 * o >= home.lowest && n.n + 12 * o <= home.highest;
        }
        if (all == 0) return 0;
        if (o == 0 && fit * 10 >= all * 8) return 0;
        if (fit > most) { most = fit; best = o; }
    }
    return best;
}
// What a thing was made from, in one number: the same number, and it need not be made again
struct Mark {
    uint64_t h = 14695981039346656037ull;
    void of(const void* p, size_t n) { for (size_t i = 0; i < n; ++i) h = (h ^ static_cast<const unsigned char*>(p)[i]) * 1099511628211ull; }
    void text(const std::string& s) { num(double(s.size())); of(s.data(), s.size()); }
    void num(double x) { of(&x, sizeof x); }
    template <class... X> void all(X... x) { (num(double(x)), ...); }
    uint64_t made() const { return h == 0 ? 1 : h; }
};
void markNotes(Mark& m, const Track& t) {
    m.all(t.div, t.patterns.size(), t.words.size());
    for (const Pattern& p : t.patterns) {
        m.all(p.len, p.notes.size());
        for (const NoteEv& n : p.notes) m.all(n.s, n.n, n.l, n.v, n.p, n.c, n.r, n.o, n.g, n.a, n.u, n.lead);
    }
    for (const Word& w : t.words) {
        m.text(w.word); m.text(w.whole);
        m.num(w.kind);
        for (const SungEvent& e : w.ev) m.all(e.ph, e.stress, e.flags, e.note, e.start, e.dur);
    }
}
// How she phrases a track's patterns, each a song of its own: HER_TAKES readings of it, so that a pattern that comes
// round is not sung the same. All of it is worked out here, off the audio thread
constexpr int HER_TAKES = 4;
constexpr double QUICK = 0.22;              // s: words that go by as fast as this are patter, in any style
constexpr double PATTER_LESS = 0.5;         // and patter wants half as much
// The steps of a pattern at which the score player (ScorePlayer.h) has a phrase begin, wherever the song plays it. All
// the players wait together before one, and she takes a breath
std::vector<double> phraseSteps(const Song& s, int t, int pat) {
    std::vector<double> at;
    if (!s.play.on || s.play.amount <= 0 || s.sections.empty()) return at;
    const Track& tr = s.tracks[size_t(t)];
    const double D = DIV_STEPS[tr.div];
    for (size_t i = 1; i + 1 < s.play.phrases.size(); ++i) {
        const double p = s.play.phrases[i].at;
        long into = 0;
        const long bar = long(std::floor(p / 16 + 1e-6));
        const int sec = s.sectionAt(bar, into);
        if (sec < 0 || s.scenes[size_t(s.sections[size_t(sec)].scene)].pats[t] != pat) continue;
        at.push_back(std::fmod((tr.freeClock ? p : p - double(bar - into) * 16) / D, tr.patterns[size_t(pat)].len));
    }
    return at;
}
uint64_t readFrom(const Song& s, const Track& t, const Op& o) {
    Mark m;
    const singer::Card* card = cardFor(t);
    m.of(&card, sizeof card);
    m.all(s.bpm, o.phrasing, o.phraseAs, o.cons);
    for (int p = 0; p < t.voices; ++p) m.num(t.who[size_t(p)]);
    markNotes(m, t);
    if (s.play.on && s.play.amount > 0) {
        for (const auto& p : s.play.phrases) m.num(p.at);
        for (const Scene& x : s.scenes) m.num(x.pats[&t - s.tracks.data()]);
        for (const Section& x : s.sections) m.all(x.scene, x.bars, x.repeat);
    }
    return m.made();
}
std::vector<singer::Reading> readTrack(const Song& s, const Track& t, const Op& o) {
    std::vector<singer::Reading> her;
    her.resize(t.words.size() * size_t(HER_TAKES));
    const double step = DIV_STEPS[t.div] * 15 / std::max(BPM_MIN, double(s.bpm));
    for (const Pattern& p : t.patterns) {
        const std::vector<double> begins = phraseSteps(s, int(&t - s.tracks.data()), int(&p - t.patterns.data()));
        double before = 0;                          // the step of the note before
        std::vector<singer::Heard> notes;
        std::vector<singer::Syllable> said(p.sung.size());
        std::vector<std::pair<int, int>> whose;     // its word, and the step it stands at
        for (const int16_t u : p.sung) {
            const NoteEv* top = nullptr;
            for (const NoteEv& n : p.notes) if (n.u == u && (top == nullptr || n.n > top->n)) top = &n;
            const Word& w = t.words[size_t(u)];
            if (top == nullptr || w.kind == 2) continue;
            singer::Heard h;
            singer::Syllable& x = said[whose.size()];
            h.start = (top->s + double(top->o) / 100) * step;
            h.end = h.start + std::max(0.05, double(top->l) * step);
            h.midi = top->n;
            h.carries = !singer::syllableOf(w.ev, x) || w.kind == 1;
            h.word = w.whole.empty() ? w.word : w.whole;
            h.said = &x;
            const double here = top->s + double(top->o) / 100;
            for (const double b : begins) h.opens = h.opens || (b > before + 0.3 && b < here + 0.3);
            before = here;
            if (!notes.empty() && h.start < notes.back().start + 0.02) continue;
            if (!notes.empty() && h.start - notes.back().end < 0.15) notes.back().end = h.start; // (Line::give)
            notes.push_back(h);
            whose.push_back({ u, top->s });
        }
        if (notes.empty()) continue;
        std::vector<double> long_;
        for (size_t i = 0; i < notes.size(); ++i) if (!notes[i].carries) long_.push_back(notes[i].end - notes[i].start);
        std::nth_element(long_.begin(), long_.begin() + long(long_.size() / 2), long_.end());
        const bool quick = !long_.empty() && long_[long_.size() / 2] < QUICK;
        const int style = quick ? singer::PATTER : o.phraseAs;
        const double strength = double(o.phrasing) / 100 * (style == singer::PATTER ? PATTER_LESS : 1);
        const bool over = p.len * step - notes.back().end + notes[0].start > 0.3; // (else it runs on into the next)
        singer::Chance words(2166136261u);
        for (const singer::Heard& h : notes) words.words(h.word + " " + std::to_string(int(h.midi)) + " ");
        for (int take = 0; take < HER_TAKES; ++take) {
            singer::Chance chance = words;
            chance.words("take " + std::to_string(take) + " ");
            const auto read = singer::readSong(notes, cardFor(t)->habits, double(o.cons) / 50, style, strength, chance.s, over);
            for (size_t i = 0; i < read.size(); ++i) {
                singer::Reading& r = her[size_t(take) * t.words.size() + size_t(whose[i].first)];
                r = read[i];
                r.step = whose[i].second; r.round = p.len;
            }
        }
    }
    return her;
}
float loudness(int vel, const Op& o) { return s88m::pow(float(std::max(1, vel)) / 100, o.vel / 100); }
// Brings each note of a group's chord into the voices' reach by octaves, and puts them in order from the top, each once
int intoReach(float* notes, int count, const singer::Range& range) {
    for (int i = 0; i < count; ++i) {
        while (notes[i] < float(range.lowest - 3)) notes[i] += 12;
        while (notes[i] > float(range.highest + 3)) notes[i] -= 12;
    }
    std::sort(notes, notes + count, std::greater<float>());
    return int(std::unique(notes, notes + count, [](float a, float b) { return std::fabs(a - b) < 0.05f; }) - notes);
}
// What line p of a group sings of the chord `all`, its notes from the top: the first one's note, and in `under` the others'
// from it. One note alone is what each makes of it: the tune in their own octave, or a part over or under where the first
// line has it. A part that lies far outside a voice is sung an octave nearer
float partOf(const Song& s, const Track& t, const Op& o, const float* all, int notes, int p, singer::Under& under) {
    const auto& range = rangeOf(t, p);
    const auto octave = [&](int line) { return o.singCoarse != 0 ? 0.f : float(12 * t.octaves[size_t(line)]); };
    if (notes > 1 || allUnison(o)) {
        float own[singer::CHOIR] = {};
        int count = 0;
        for (int i = 0; i < notes; ++i) if (singer::sungBy(i, notes, p, t.voices)) own[count++] = all[i] + octave(p);
        count = intoReach(own, count, range);
        under = singer::shared(own, count, singersIn(t, o, p));
        return own[0];
    }
    constexpr int FAR = 7;
    float first = all[0] + octave(p);
    int k = 0;
    under = {};
    for (int i = 0; i < o.choir; ++i) if (lineOfMember(t, o, i) == p) {
        const int sings = o.members[size_t(i)].sings;
        float n = all[0] + octave(p);
        if (sings != 1) {
            n = all[0] + octave(0) + float(choirInterval(sings, int(std::lround(all[0])), s.key, &s.steps));
            while (n < float(range.lowest - FAR)) n += 12;
            while (n > float(range.highest + FAR)) n -= 12;
        }
        if (k == 0) first = n;
        under[size_t(k++)] = n - first;
    }
    return first;
}
singer::Line::Kind kindOf(const Word* w) {
    return w == nullptr || w->kind == 1 ? singer::Line::CARRY : w->kind == 2 ? singer::Line::BREATH : singer::Line::WORD;
}
} // namespace

// ---- made here, off the audio thread: what all share when the engine or the card is new, a line the first time a track
// asks for her. Without a card there is nothing to make
void Engine::prepareSingers() {
    if (maxBlock <= 0) return;
    bool loaded = false;
    for (int k = 0; k < singer::SINGERS && !loaded; ++k) loaded = bool(singer::card(singer::Who(k)));
    if (!loaded) return;
    singer::prepareLine();
    for (auto& line : singers->own) if (line) { line->room(sr); line->steps.resize(size_t(maxBlock)); }
    singers->studio.store(studioFor(sr), std::memory_order_release);
}
// (a new rate: what was under way was at the old one)
void Engine::singersReset() {
    for (auto& line : singers->own) if (line) { line->reset(); line->clear(); }
}
// (the message thread) No song here or on its way needs it, and the audio thread is done with it: it goes, all 0.4 MB
void Engine::singersLetGo() {
    for (size_t k = 0; k < singers->own.size(); ++k)
        if (singers->own[k] && singers->own[k].use_count() == 1 && !singers->held[k].load(std::memory_order_acquire)) singers->own[k].reset();
    // Retain at most 2 LRU unused cards in Shelf::kept so opening many singing songs never pins all 6 cards
    // and constructing a fresh idle Engine does not immediately drop the last active card.
    const uint32_t inUse = singers->songCards.load(std::memory_order_acquire) | singers->liveCards.load(std::memory_order_acquire);
    singer::evictUnusedCards(inUse, 2);
}
int Engine::singersKept() const { return int(std::count_if(singers->own.begin(), singers->own.end(), [](const auto& l) { return l != nullptr; })); }
int Engine::singerReadings() const { return singers->readings.load(std::memory_order_relaxed); }
void Engine::provisionSingers(Song& s) {
    s.singers = 0;
    uint32_t cardMask = 0;
    for (int t = 0; t < std::min(numTracks, s.nTracks); ++t) {
        Track& tr = s.tracks[size_t(t)];
        tr.lines = {};
        const Op* wanted = trackSinger(tr);
        if (wanted == nullptr) { singers->read[size_t(t)] = {}; continue; }
        tr.voices = voicesOf(*wanted, tr.who);
        // A standalone engine can also have cards held directly by its host.
        for (int p = 0; p < tr.voices; ++p) if (!tr.cards[size_t(p)]) tr.cards[size_t(p)] = singer::card(tr.who[size_t(p)]);
        if (cardFor(tr) == nullptr) continue;
        for (int p = 0; p < tr.voices; ++p) tr.octaves[size_t(p)] = octaves(tr, p);
        if (singers->studio.load(std::memory_order_acquire) == nullptr) prepareSingers();
        if (singers->studio.load(std::memory_order_acquire) == nullptr) continue;
        s.singers += tr.voices;
        for (int p = 0; p < tr.voices; ++p) if (const auto* card = cardFor(tr, p)) cardMask |= 1u << uint32_t(card->who);
        auto& read = singers->read[size_t(t)];
        if (wanted->phrasing <= 0 || tr.words.empty()) read = {};
        else if (const uint64_t key = readFrom(s, tr, *wanted); key != read.key) {
            read = { key, std::max(BPM_MIN, double(s.bpm)), std::make_shared<const std::vector<singer::Reading>>(readTrack(s, tr, *wanted)) };
            singers->readings.fetch_add(1, std::memory_order_relaxed);
        }
        tr.her = read.her; tr.herBpm = read.bpm;
        bool group = wanted->choir > 1;
        for (const auto& sound : tr.sounds) if (const Op* o = singerOf(sound.patch)) group = group || o->choir > 1;
        for (int p = 0; p < tr.voices; ++p) {
            auto& own = singers->own[size_t(p * numTracks + t)];
            if (!own) own = std::make_shared<singer::TrackLine>(sr, group ? singer::CHORUS : 1, maxBlock);
            else if (group) own->company();
            if (group && tr.nVoicePlaces) own->split();
            tr.lines[size_t(p)] = own;
        }
    }
    for (int t = 0; t < std::min(numTracks, s.nTracks); ++t) { // (any track she may hear of: hers, her words', one that plays into hers)
        Track& tr = s.tracks[size_t(t)];
        tr.herNotes = 0;
        if (s.singers == 0 || tr.mode == MODE_DRUMS || tr.mode == MODE_AUDIO) continue;
        Mark m;
        markNotes(m, tr);
        const auto markSinger = [&](const Patch& patch) {
            const Op* o = singerOf(patch);
            m.num(o != nullptr);
            if (!o) return;
            m.all(o->vowel, o->choir, o->singCoarse == 0);
            for (int i = 0; i < o->choir; ++i) m.all(o->members[size_t(i)].sings, o->members[size_t(i)].voice);
        };
        markSinger(tr.patch);
        for (const auto& sound : tr.sounds) markSinger(sound.patch);
        for (int p = 0; p < tr.voices; ++p) m.num(tr.who[size_t(p)]);
        m.all(s.swing, s.swingDiv, tr.shuffle, tr.groove, tr.human, tr.wordsFrom, tr.into);
        for (const Scene& x : s.scenes) m.num(x.pats[t]);
        for (const Section& x : s.sections) m.all(x.scene, x.bars, x.repeat);
        tr.herNotes = m.made();
    }
    singers->songCards.store(cardMask, std::memory_order_release);
}

// The line made for track t, or null: she has no card, or the track has no notes for her
singer::Line* Engine::lineOf(int t) const {
    if (cur == nullptr || t < 0 || t >= numTracks || singers->studio.load(std::memory_order_acquire) == nullptr) return nullptr;
    const Track& tr = cur->song.tracks[size_t(t)];
    if (cardFor(tr) == nullptr) return nullptr;
    return tr.mode == MODE_DRUMS || tr.mode == MODE_AUDIO ? nullptr : singers->at(cur->song, size_t(t));
}
// Line p of the kinds of voice that sing on track t, if its card is here. (0: the first)
singer::Line* Engine::lineBeside(int t, int p) const {
    singer::Line* first = lineOf(t);
    if (first == nullptr || p == 0) return first;
    const Track& tr = cur->song.tracks[size_t(t)];
    return p < tr.voices && cardFor(tr, p) != nullptr ? singers->at(cur->song, size_t(p * numTracks + t)) : nullptr;
}
// The line that sings what is played on track t now
singer::Line* Engine::singerOn(int t) const {
    singer::Line* line = lineOf(t);
    return line != nullptr && singerOf(cur->song.tracks[size_t(t)].sound(cur->song.tracks[size_t(t)].soundOk(trk[size_t(t)].snd))) != nullptr ? line : nullptr;
}
// Is this operator of a voice's patch hers, and so silent in the voice?
bool Engine::hers(const Voice& v, const Patch& P, const Op& o) const {
    return isSinger(o) && v.byHer && v.layer < 0 && !v.says && singerOf(P) == &o && lineOf(v.t) != nullptr;
}

// How far ahead, in sixteenths, a track is scheduled for her: hers, with any of its sounds, or one whose words she sings
double Engine::singerAhead(int t, double tempo) const {
    const auto sings = [this](int u) {
        const Track& tr = cur->song.tracks[size_t(u)];
        bool any = singerOf(tr.patch) != nullptr;
        for (const auto& sound : tr.sounds) any = any || singerOf(sound.patch) != nullptr;
        return any && lineOf(u) != nullptr;
    };
    bool on = sings(playsOn[t]);
    for (int u = 0; u < cur->song.nTracks && !on; ++u) on = cur->song.tracks[size_t(u)].wordsFrom == t && sings(playsOn[u]);
    return on ? (singer::AHEAD + 0.2) * tempo / 15 : 0;
}

// (COARSE and FINE are added as she sings. COARSE at 0: the tune is brought to her by whole octaves. Moved by hand, it is
// where it is put)
float Engine::singerPitch(int t, int note, const Op& o) const {
    return float(keyPitch(t, note)) + float(o.singCoarse == 0 ? 12 * cur->song.tracks[size_t(t)].octaves[0] : 0);
}

double Engine::clockOf(double pos) const {
    if (warpOn) return std::floor(double(sampleClock - performanceOrigin) + double(warpFrame(pos)) + 0.501);
    if (tempoSteps) { // (another tempo from a bar on, at once: bar by bar to the place)
        const Song& S = cur->song;
        const double bars = double(S.loop[1] - S.loop[0]);
        double at = pos16, clock = double(sampleClock - performanceOrigin);
        for (double bar = std::floor(pos16 / 16 + 1e-9);; ++bar) {
            const double beat = sr * 15 / S.bpmAt(S.loop[0] + int(std::fmod(bar, bars)));
            if (pos <= (bar + 1) * 16) return std::floor(clock + (pos - at) * beat + 0.501);
            clock += ((bar + 1) * 16 - at) * beat;
            at = (bar + 1) * 16;
        }
    }
    singer::Pace p;
    p.clock = double(sampleClock - performanceOrigin); p.pos = pos16; p.unit = sr * 15;
    p.bpm = bpm; p.goal = bpmGoal;
    p.slope = bpmGoal > bpm ? bpmRate : bpmGoal < bpm ? -bpmRate : 0;
    if (p.slope == 0) p.goal = bpm;
    return std::floor(p.clockAt(pos) + 0.501);
}
struct Engine::SongClock : singer::Clock {
    explicit SongClock(const Engine& e) : engine(e) {}
    double at(double place) const override { return engine.clockOf(place); }
    const Engine& engine;
};
// Each block, before its notes: where the song is and which hands are muted
void Engine::singersHeed() {
    if (singers->performance != cur->performance) {
        singers->performance = cur->performance;
        singers->level = {};
        for (auto*& line : singers->line) {
            if (line) { line->reset(); line->clear(); line = nullptr; }
        }
    }
    uint32_t muted = 0;
    for (int t = 0; t < cur->song.nTracks; ++t) if (shared(t) && handMuted(t)) muted |= 1u << t;
    const SongClock clock(*this);
    uint32_t activeMask = 0;
    for (size_t k = 0; k < singers->line.size(); ++k) {
        singer::TrackLine*& line = singers->line[k];
        if (singer::TrackLine* needed = Singers::needed(cur->song, k)) {
            const Track& tr = cur->song.tracks[k % numTracks];
            const auto id = tr.who[k / numTracks];
            // A line's queued frames and vowel belong to the previous card.
            if (line && singers->voice[k] != id) { needed->reset(); needed->clear(); }
            singers->voice[k] = id;
            line = needed;
        }
        else if (line != nullptr) { // (this song has nothing for her: she goes once she is silent, or if her track is no more)
            const int t = int(k % numTracks);
            const bool heard = t < cur->song.nTracks && cur->song.tracks[size_t(t)].mode != MODE_DRUMS
                && cur->song.tracks[size_t(t)].mode != MODE_AUDIO;
            if (!heard || !line->busy()) { line->reset(); line = nullptr; }
        }
        singers->held[k].store(line != nullptr, std::memory_order_release);
        if (line != nullptr) activeMask |= 1u << uint32_t(singers->voice[k]);
        if (line != nullptr && playing) line->heed(clock, double(sampleClock - performanceOrigin), muted); // (idle too: she may wake in this block)
    }
    singers->liveCards.store(activeMask, std::memory_order_release);
}

// ---- a song's note, as it is scheduled: track `from`'s, for `snd` of the track t it plays on
void Engine::singerSong(int t, int from, int snd, double at, double step, double len, double D, const int* chord, int notes, int vel, int lead, const Word* w, bool slides) {
    singer::Line* line = lineOf(t);
    const Track& tr = cur->song.tracks[size_t(t)];
    if (line == nullptr || (tr.midiPort >= 1 && !tr.midiLocal)) return; // (LOCAL OFF: other gear sings it)
    const int g = tr.soundOk(snd >= 0 ? snd : trk[size_t(t)].snd);
    const Op* o = singerOf(tr.sound(g));
    if (o == nullptr) return;
    singer::Line::Note n;
    n.place = at; n.step = step; n.length = len; n.track = from;
    n.level = loudness(vel, *o);
    n.kind = kindOf(w);
    if (w != nullptr && !singer::syllableOf(w->ev, n.s) && n.kind == singer::Line::WORD) n.kind = singer::Line::CARRY;
    if (const Track& own = cur->song.tracks[size_t(from)]; w != nullptr && &own == &tr && tr.her != nullptr && w >= tr.words.data() && w < tr.words.data() + tr.words.size()) {
        const size_t u = size_t(w - tr.words.data());
        const singer::Reading& first = (*tr.her)[u];
        const long round = first.round > 0 ? long(std::floor((step / D - first.step) / first.round + 1e-6)) : 0;
        n.s.read = (*tr.her)[size_t(((round % HER_TAKES) + HER_TAKES) % HER_TAKES) * tr.words.size() + u];
    }
    if (n.s.read.on()) { // (its lengths were worked out at the song's tempo, and here it may be another)
        const SongClock clock(*this);
        const double other = (clock.at(at + len) - clock.at(at)) / sr / (len * 15 / tr.herBpm);
        if (std::fabs(other - 1) > 0.01) { n.s.read.holds *= other; n.s.read.held *= other; n.s.read.lasts *= other; }
    }
    n.s.note = g;
    n.s.slides = slides;
    if (lead >= 0) n.s.lead = lead / 1000.0;
    if (o->choir < 2) {
        n.midi = singerPitch(t, chord[0], *o);
        line->sung(n, SongClock(*this));
        return;
    }
    float all[8] = {};
    for (int i = 0; i < notes; ++i) all[i] = float(keyPitch(t, chord[i]));
    for (int p = 0; p < tr.voices; ++p) {
        singer::Line* const who = lineBeside(t, p);
        if (who == nullptr || singersIn(tr, *o, p) == 0) continue;
        n.midi = partOf(cur->song, tr, *o, all, notes, p, n.s.under);
        who->sung(n, SongClock(*this));
    }
}
// ---- a key: it takes the next syllable. The syllable's number, for the voice that shows it
int Engine::singerPress(int t, int note, int vel) {
    singer::Line* line = singerOn(t);
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = cur->song.tracks[size_t(t)];
    const int g = tr.soundOk(rt.snd);
    const Op& o = *singerOf(tr.sound(g));
    const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
    const bool together = line->holds() && now - rt.herKeyAt < uint64_t(0.03 * sr); // (a chord: one syllable)
    if (!together) {
        rt.nextU = -2;
        const Word* w = sungWord(t);
        rt.herWord = w != nullptr ? int(w - tr.words.data()) : -1;
        rt.herKeyAt = now;
    }
    const int u = rt.herWord < int(tr.words.size()) ? rt.herWord : -1; // (the words may have changed since)
    const Word* w = u >= 0 ? &tr.words[size_t(u)] : nullptr;
    singer::Syllable s;
    singer::Line::Kind kind = kindOf(w);
    if (w != nullptr && !singer::syllableOf(w->ev, s) && kind == singer::Line::WORD) kind = singer::Line::CARRY;
    s.note = g;
    const float at = float(keyPitch(t, note));
    for (int p = 0; p < tr.voices; ++p) {
        singer::Line* const who = lineBeside(t, p);
        if (who == nullptr || singersIn(tr, o, p) == 0) continue;
        const float tune = at + float(o.singCoarse == 0 ? 12 * tr.octaves[size_t(p)] : 0);
        float midi = tune;
        if (o.choir > 1 && !allUnison(o)) midi = partOf(cur->song, tr, o, &at, 1, p, s.under); // (one key is a chord, as one note of the song is)
        s.part = midi - tune;
        who->press(note, midi, loudness(vel, o), kind, s);
    }
    return u;
}
void Engine::singerLift(int t, int note) {
    for (size_t k = size_t(t); k < Singers::ALL; k += numTracks) if (singer::Line* line = singers->at(cur->song, k)) line->lift(note);
}
// Every key of a track comes up (now: all sound off, and she is silent at once)
void Engine::singerRelease(int t, bool now) {
    if (cur == nullptr) return;
    for (size_t k = size_t(t); k < Singers::ALL; k += numTracks) {
        singer::Line* line = singers->at(cur->song, k);
        if (line == nullptr) continue;
        if (now) line->hush(); else line->letGo();
    }
}
void Engine::restTract() {
    st.speechT = -1;
    st.speechVoice = st.speechVelum = 0;
    st.speechF1 = 500;
    st.speechF2 = 1500;
    std::fill_n(st.speechArea, 44, 0.f);
    std::fill_n(st.speechK, sizeof st.speechK, char(0));
}

// Workers own their track's picture. Publish just one complete picture
// after dispatch, in the same track order as a serial render.
void Engine::publishTract() {
    for (int t = cur->song.nTracks - 1; t >= 0; --t) {
        const auto& pic = picture[t];
        if (!pic.ready) continue;
        st.speechT = t;
        st.speechVoice = pic.voice;
        st.speechVelum = pic.velum;
        st.speechF1 = pic.f1;
        st.speechF2 = pic.f2;
        std::copy_n(pic.area, 44, st.speechArea);
        std::memcpy(st.speechK, pic.phone, sizeof pic.phone);
        return;
    }
    if (st.speechT >= 0) restTract();
}

void Engine::singersStop() {
    restTract();
    if (cur == nullptr) return;
    for (size_t k = 0; k < singers->line.size(); ++k) if (singer::Line* line = singers->at(cur->song, k)) line->stop();
}
// What a track (-1: all) had scheduled from `step` on is not to be played after all: another pattern or song starts there.
// (A note that is down already, by its consonants or a loose hand, keeps its end)
void Engine::unschedule(int t, double step) {
    const auto goes = [&](const Pending& p) {
        const int type = p.type & 7;
        return (type == ev::ON || type == ev::OFF || type == ev::HR || type == ev::STEP) && (t < 0 || p.t == t) && p.step >= step - 1e-6;
    };
    for (int i = 0; i < numPending; ++i) if (goes(pend[i]) && (pend[i].type & 7) == ev::OFF) {
        pend[i].isDown = true;
        for (int j = 0; j < numPending && pend[i].isDown; ++j) pend[i].isDown = (pend[j].type & 7) != ev::ON || pend[j].own != pend[i].own;
    }
    for (int i = 0; i < numPending;) {
        if (goes(pend[i]) && !((pend[i].type & 7) == ev::OFF && pend[i].isDown)) pend[i] = pend[--numPending];
        else ++i;
    }
    for (size_t u = 0; u < Singers::ALL; ++u)
        if (singer::Line* line = singers->at(cur->song, u); line != nullptr && (t < 0 || playsOn[t] == int(u % numTracks))) line->forget(step, t);
}

// What track t had given her from a place on is given again: the notes, the words or the swing have changed, and the band
// plays the new ones already. Not a note she has begun, nor one that is nearly there
void Engine::singAgain(int t, double from) {
    TrackRt& rt = trk[size_t(t)];
    const Song& S = cur->song;
    const double D = DIV_STEPS[S.tracks[size_t(t)].div], loopLen = double(S.loop[1] - S.loop[0]) * 16;
    if (rt.ahead <= 0) return;
    for (int p = 0; p < singer::SINGERS; ++p) if (const singer::Line* line = lineBeside(playsOn[t], p)) from = std::max(from, line->begunAt(t) + D * 0.5);
    double origin = rt.origin;
    if (mode == 1 && from < origin - 1e-6) origin -= loopLen; // (it had gone on to the next time round)
    const long k = std::max(0L, long(std::ceil((from - origin) / D - 1e-6)));
    const double edge = origin + double(k) * D;
    if (edge >= rt.origin + double(rt.k) * D - 1e-6) return;
    unschedule(t, edge);
    rt.origin = origin;
    rt.k = k;
    rt.barK0 = -1;
    rt.sungEnd = std::min(rt.sungEnd, edge);
    // Only syllables still scheduled before the rewind can be carried.
    const auto rewind = [edge](auto& part) {
        for (double& pos : part.lastFollow) if (pos >= edge - 1e-6) pos = -1;
    };
    rewind(rt);
    for (auto& layer : rt.lays()) rewind(layer);
    for (auto& h : rt.sungAt) if (h.pos >= edge - 1e-6) h.end = h.pos; // (no longer sung there)
}
// PLAY from inside a song, for a file: it is as if the song had come here
void Engine::singOn() {
    sungIn = pos16 > 0;
    if (!sungIn) return;
    const Song& S = cur->song;
    for (int t = 0; t < S.nTracks; ++t) {
        singer::Line* line = lineOf(playsOn[t]);
        const Track& tr = S.tracks[size_t(t)];
        const long here = long(pos16 / DIV_STEPS[tr.div]);
        bool sang = false;
        for (long k = 0; line != nullptr && k < here && !sang; ++k) {
            int pat = 0, local = 0;
            if (!patternFor(t, k, pat, local)) continue;
            for (const NoteEv& n : tr.patterns[size_t(pat)].notes) sang = sang || n.s == local;
        }
        for (int p = 0; sang && p < singer::SINGERS; ++p) if (singer::Line* own = lineBeside(playsOn[t], p)) own->resumes();
    }
}
void Engine::singAgain() {
    for (int t = 0; t < cur->song.nTracks; ++t) singAgain(t, pos16 + before16(pos16, 0.06));
}

// ---- her sound
bool Engine::singerFilter(const Voice& v, int i, const VoiceBlock& b) {
    auto* line = cur->song.tracks[size_t(v.t)].lines[0].get();
    if (!line) return false;
    auto& step = line->steps[size_t(i)];
    step = { sampleClock + uint64_t(i), b.ramp, b.grit,
             { b.filt, b.fc, b.rr, b.shape }, { b.filt2, b.fc2, b.rr2, b.shape2 } };
    for (int p = 0; p < singer::SINGERS; ++p) if (const auto* own = lineBeside(v.t, p); own != nullptr && own->busy()) return true;
    return false;
}

bool Engine::renderSinger(int t, int i0, int i1) {
    bool any = false;
    for (int p = 0; p < singer::SINGERS; ++p) any |= renderSingers(t, p, i0, i1);
    return any;
}
bool Engine::renderSingers(int t, int p, int i0, int i1) {
    const size_t slot = size_t(p * numTracks + t);
    auto& level = singers->level[slot];
    singer::TrackLine* line = singers->at(cur->song, slot);
    if (!line) return false;
    if (!line->busy()) { line->clear(); return false; }
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = cur->song.tracks[size_t(t)];
    const singer::Card* card = cardFor(tr, p);
    const auto& studio = *singers->studio.load(std::memory_order_acquire);
    float *L = &trackBuf[size_t(t * 2 * maxBlock)], *R = L + maxBlock;
    if (!card || !Singers::needed(cur->song, slot)) {
        // The old snapshot can already be gone. The line kept only its final pulse.
        line->release(studio, L + i0, R + i0, i1 - i0, level.l, level.r);
        return true;
    }
    // the patch she sings by: as the sounding note has it, moved by its lanes and routes
    const Voice* v = rt.lastVoice >= 0 ? &voices[size_t(t * numVoices + rt.lastVoice)] : nullptr;
    const int snd = tr.soundOk(line->singsWith());
    const Patch& P = v && v->on && v->layer < 0 && v->snd == snd && !v->says ? patchOf(*v) : tr.sound(snd);
    const Op* o = singerOf(P);
    if (o == nullptr) { // (she was taken out of the patch: what she had to sing with it is over, not another sound's)
        bool other = singerOf(tr.patch) != nullptr;
        for (const auto& sound : tr.sounds) other = other || singerOf(sound.patch) != nullptr;
        if (!other) line->stop();
        o = &singers->plain;
    }
    singer::Manners m;
    m.precise = microtonal(t);
    m.vowel = o->vowel;
    m.breath = (o->breath - 50) * 0.24f;    // 50: as she is; 12 dB either way
    m.effort = (o->effort - 50) / 10 * card->stronger;  // 50: as the card has it
    m.air = o->singRing / 100;
    // Singer controls are neutral at zero. Bundled scores store zero
    // explicitly so any chosen length (including 14.8 cm) remains usable.
    const float baseLen = voiceTypeLen(o->voiceType);
    m.throat = o->len > 0.5f && baseLen > 0.5f ? clampf(o->len / baseLen, 0.72f, 1.35f) : 1.f;
    float open = clampf(o->open / 100.f, -1.f, 1.f), tongue = clampf(o->tongue / 100.f, -1.f, 1.f);
    if (o->vsq > 0.f) {
        float q1 = 0, q2 = 0, f6[6];
        tract::squareToQ(o->pos, o->posY, q1, q2);
        tract::formantsAt(q1, q2, f6);
        const float pull = clampf(o->vsq / 100.f, 0.f, 1.f);
        const float sqOpen = clampf(float(s88m::log2(std::max(150.f, f6[0]) / 500.f)) / 0.85f, -1.f, 1.f);
        const float sqTongue = clampf(float(s88m::log2(std::max(400.f, f6[1]) / 1500.f)) / 0.85f, -1.f, 1.f);
        open = clampf(open + sqOpen * pull, -1.f, 1.f);
        tongue = clampf(tongue + sqTongue * pull, -1.f, 1.f);
    }
    m.open = open;
    m.tongue = tongue;
    m.nasal = clampf(o->nasal / 100.f, 0.f, 1.f);
    m.lead = double(o->cons) / 50;
    m.bend = float(rt.bend) + (v && v->on && v->held && v->layer < 0 && !v->says && v->byHer && v->x.mode != VoiceExpr::NONE ? v->x.now[XD_BEND] : 0.f) + o->singCoarse + o->singFine / 100;
    m.vibrato = { o->vibRate, P.speech.vib / 2, o->vibDelay / 1000 }; // (100: half a semitone either way)
    m.style = o->phraseAs;
    m.clean = card->who != singer::SOPRANO || o->choir > 1;
    m.opens = o->choir > 1 ? 0.5f : card->opens;
    m.one = card->home;
    m.spread = card->spread;
    m.phrasing = o->phrasing / 100 * (m.style == singer::PATTER ? float(PATTER_LESS) : 1.f);
    float share = 1;
    if (o->choir > 1) {
        m.singers = std::max(1, singersIn(tr, *o, p));
        m.line = p; m.lines = tr.voices;
        if (tr.voices > 1) share = std::sqrt(2.f * float(m.singers) / float(o->choir)); // (each line is evened by itself: two halves are as loud as ever)
        m.scatter = m.precise ? 0.f : o->scatter / 100; m.detune = o->detune; m.unlike = 2 - o->blend / 50; m.wide = std::min(1.f, o->stage / 50);
    }
    float left = 1 - clampf(o->pan / 64, -1, 1), right = 2 - left;
    const float gain = s88m::pow(10.f, card->gain / 20) * LEVEL * share * o->level / 100 * P.level / 100;
    left = std::min(left, 1.f) * gain; right = std::min(right, 1.f) * gain;
    level = { left, right };
    auto* vp = stageVoices[t].get();
    if (vp && !vp->active) vp = nullptr;
    auto* paths = vp ? line->paths.load(std::memory_order_acquire) : nullptr;
    singer::VoiceSpatial parts;
    if (paths) {
        parts.count = int(vp->at.size());
        int k = 0;
        for (int i = 0; i < o->choir && o->choir > 1; ++i) if (lineOfMember(tr, *o, i) == p) parts.place[size_t(k++)] = uint8_t(i);
        m.spatial = &parts;
    }
    // A soloist needs only the normal filter path. For a choir the dry
    // mix keeps its own history through a handover. Each place gets the
    // same two filter targets, with independent memory for each line.
    const auto filter = [&](singer::TrackLine::Path& path, float* x, float* y, int i, int n, float* dest) {
        if (path.until != sampleClock + uint64_t(i)) path.clear();
        const auto rest = [&](auto& stage, int type, float cut, float res, float shape) {
            stage.set({ type, std::min(20 * s88m::pow(2.0, double(cut) / 127 * 9.8), sr * 0.45),
                        res / 127, shape / 127 }, sr, P.grit, stage.filter.mode == type ? i1 - i0 : 0);
        };
        if (i == i0 && (!tr.lines[0] || tr.lines[0]->steps[size_t(i)].at != sampleClock + uint64_t(i))) {
            rest(path.first, P.filter, P.cut, P.res, P.fshape);
            rest(path.second, P.filter2, P.cut2, P.res2, P.fshape2);
        }
        path.until = sampleClock + uint64_t(i + n);
        for (int j = 0; j < n; ++j) {
            if (tr.lines[0]) {
                const auto& step = tr.lines[0]->steps[size_t(i + j)];
                if (step.at == sampleClock + uint64_t(i + j)) {
                    path.first.set(step.a, sr, step.grit, step.ramp);
                    path.second.set(step.b, sr, step.grit, step.ramp);
                }
            }
            if (path.first.filter.mode) path.first.filter.tick(x[j], y[j]);
            if (path.second.filter.mode) path.second.filter.tick(x[j], y[j]);
            dest[i + j] += x[j] * left;
            dest[maxBlock + i + j] += y[j] * right;
            peaks[t] = std::max(peaks[t], std::max(std::fabs(x[j]), std::fabs(y[j])) * gain);
        }
        if (i + n == i1) { path.first.filter.flush(); path.second.filter.flush(); }
    };
    float x[256], y[256], mono[maxVoicePlaces][256];
    for (int i = i0; i < i1; i += 256) {
        const int n = std::min(256, i1 - i);
        for (int k = 0; k < parts.count; ++k) {
            parts.mono[k] = mono[k];
            std::fill_n(mono[k], n, 0.f);
        }
        std::fill_n(x, n, 0.f); std::fill_n(y, n, 0.f);
        line->add(*card, studio, m, x, y, n, sampleClock - performanceOrigin + uint64_t(i), cur->song.singers, sungIn);
        filter(line->plain, x, y, i, n, vp ? vp->plain.data() : L);
        if (paths) {
            for (int k = 0; k < parts.count; ++k) {
                std::copy_n(mono[k], n, y);
                filter((*paths)[size_t(k)], mono[k], y, i, n, vp->slot(k));
            }
        } else if (vp) {
            float* dest = vp->slot(0);
            for (int j = 0; j < n; ++j) {
                dest[i + j] += x[j] * left;
                dest[maxBlock + i + j] += y[j] * right;
            }
        }
    }
    if (p == 0) {
        uint8_t sndCode = singer::PAU;
        float voiced = 0, f1 = 500, f2 = 1500;
        auto& pic = picture[t];
        if (line->sightNow(m, sndCode, voiced, f1, f2, pic.area, pic.velum)) {
            pic.ready = true;
            pic.f1 = f1;
            pic.f2 = f2;
            pic.voice = voiced;
            const char* nm = singer::nameOf(sndCode);
            std::strncpy(pic.phone, nm ? nm : "", sizeof pic.phone - 1);
            pic.phone[sizeof pic.phone - 1] = 0;
        }
    }
    return true;
}

tabletop::VoiceCues Engine::singerCues(int t, int n) const {
    tabletop::VoiceCues out;
    if (cur == nullptr || t < 0 || t >= cur->song.nTracks) return out;
    const Track& tr = cur->song.tracks[size_t(t)];
    if (singer::Line* line = lineOf(t)) {
        singer::Line::Cue tmp[tabletop::VoiceCues::MOST];
        const int k = line->cues(sampleClock - performanceOrigin, n, cardFor(tr), tmp, tabletop::VoiceCues::MOST);
        if (k > 0) {
            for (int i = 0; i < k; ++i) out.span[i] = { tmp[i].sound, tmp[i].flags, tmp[i].t0, tmp[i].t1 };
            out.n = k; out.active = true;
            return out;
        }
    }
    const Voice* best = nullptr;
    for (int i = 0; i < numVoices; ++i) {
        const Voice& v = voices[size_t(t * numVoices + i)];
        const Choir* ch = v.choirs[v.choirOp < 0 ? 0 : v.choirOp];
        if (v.on && v.spOn && v.segs != nullptr && v.nsegs > 0 && ch != nullptr && ch->active() && (best == nullptr || v.age > best->age))
            best = &v;
    }
    if (best != nullptr) {
        const Choir* ch = best->choirs[best->choirOp < 0 ? 0 : best->choirOp];
        const Singer& sg = ch->singer(0);
        const int idx = std::clamp(ch->segIndex(), 0, best->nsegs - 1);
        const Seg& g = best->segs[idx];
        const int snd = sg.wait > 0 ? singer::PAU : singer::soundOfName(g.ph[0] ? g.ph : g.k);
        const uint8_t flags = uint8_t((g.stress > 0 ? 2 : 0) | (g.av > 0.1f ? 4 : 0) | (sg.wait > 0 ? 1 : 0));
        const float elapsed = float(sg.t * 0.001), dur = float(std::max(1.f, g.dur) * 0.001f);
        out.span[0] = { uint8_t(snd < 0 ? singer::PAU : snd), flags, -elapsed, dur - elapsed };
        out.n = 1; out.active = true;
    }
    return out;
}

} // namespace s88
