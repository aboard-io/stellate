// The Mac plug-ins of STELLATE 88: one shell, built once for each entry of plugins/catalog.json (plugins/plugins.cmake).
// What a plug-in is comes with it as data, baked by plugins/bake.mjs: its parameters (which numbers of the song each one
// moves), its presets (each a song for the engine, or a West Distributor's state) and its page (plugins/ui). So the shell
// knows no instrument. An effect is the same song, with the host's audio put into its track before the inserts.
//
// The song is the Studio's (Studio.h), which belongs to one thread at a time: `mu`. The audio thread never takes it, but for
// a render that is not in real time, where a parameter must be heard in the very block it moved in.
//
// A parameter's id is its own for good, whatever its name or place becomes: plugins/param-ids.json.
#ifndef S88_BAKED
#include "BinaryData.h"
#endif
#include "Json.h"
#include "Studio.h"
#include "WestDistributor.h"
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_gui_extra/juce_gui_extra.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <bitset>
#include <cmath>
#include <cstring>
#include <deque>
#include <dispatch/dispatch.h>
#include <map>
#include <memory>
#include <mutex>
#include <string_view>
#include <thread>
#include <vector>

namespace {
using s88::Json;

#ifdef S88_BAKED // (plugins/settings-check.cpp is one program for every plug-in: it reads what was baked from a folder)
const char* embedded(const juce::String& name, int& size);
#else
const char* embedded(const juce::String& name, int& size) {
    for (int i = 0; i < BinaryData::namedResourceListSize; ++i)
        if (name == BinaryData::originalFilenames[i]) return BinaryData::getNamedResource(BinaryData::namedResourceList[i], size);
    size = 0;
    return nullptr;
}
#endif
/** a file of the page: its folders are in its name ("kit/parts.js" is kept as "kit__parts.js") */
const char* pageFile(const juce::String& path, int& size) { return embedded(path.replace("/", "__"), size); }

const char* mimeOf(const juce::String& path) {
    const auto ext = path.fromLastOccurrenceOf(".", false, false).toLowerCase();
    static const std::pair<const char*, const char*> kinds[] = { { "html", "text/html" }, { "js", "text/javascript" }, { "css", "text/css" }, { "json", "application/json" },
        { "png", "image/png" }, { "svg", "image/svg+xml" }, { "webp", "image/webp" }, { "woff2", "font/woff2" } };
    for (const auto& k : kinds) if (ext == k.first) return k.second;
    return "application/octet-stream";
}

// ------------------------------------------------------------------ places in a song
/** a step into AT: a name, a number, or { id }: the item with that id */
const Json* step(const Json* at, const Json& k) {
    if (k.isNumber()) { const int i = k.integer(); return at->isArray() && i >= 0 && size_t(i) < at->size() ? &(*at)[size_t(i)] : nullptr; }
    if (k.isObject()) { if (at->isArray()) for (const auto& x : at->items()) if (x["id"].num(-1) == k["id"].num()) return &x; return nullptr; }
    return at->isObject() && at->has(k.str()) ? &(*at)[k.str()] : nullptr;
}
const Json* find(const Json& root, const Json& path) {
    const Json* at = &root;
    for (const auto& k : path.items()) if (at = step(at, k); at == nullptr) return nullptr;
    return at;
}
/** VALUE put at PATH in ROOT, where the last name may be new. False: there is no such place */
bool put(Json& root, const Json& path, Json value) {
    Json* at = &root;
    for (size_t i = 0; i < path.size(); ++i) {
        if (i + 1 == path.size() && path[i].isString() && at->isObject()) { at->set(path[i].str(), std::move(value)); return true; }
        at = const_cast<Json*>(step(at, path[i]));
        if (at == nullptr) return false;
    }
    *at = std::move(value);
    return true;
}
/** whether PATH leads to, or through, what WHOLE leads to: how much of it is left, or -1 */
int restOf(const Json& whole, const Json& path) {
    if (whole.size() > path.size()) return -1;
    for (size_t i = 0; i < whole.size(); ++i) if (whole[i].isNumber() ? whole[i].num() != path[i].num(-1) : whole[i].str() != path[i].str()) return -1;
    return int(path.size() - whole.size());
}

/** a number that is whole but for the arithmetic, whole */
double whole(double v) { const double n = std::round(v); return std::fabs(v - n) < 1e-6 ? n : v; }

// A parameter and what it moves: plugins/ui/moves.js says the same to the page and to plugins/bake.mjs, and what each part is
struct Move { // one place of the song that a parameter moves
    Json path, sub;         // (sub: inside a text of the song that is JSON itself, the Drone Lab's)
    std::vector<double> t;  // its value at even steps from 0 to 1
    std::vector<Json> words; // (or what is written there for each choice: a word, or a list)
    Json by;                // ({ of, most }: how far it goes depends on what is written at OF)
    Json rest;              // what it is where the song does not say
    bool as = false;        // between the ends of T it goes the parameter's own way
};
std::vector<Move> movesOf(const Json& sets) {
    std::vector<Move> out;
    for (const auto& s : sets.items()) {
        Move m { s["path"], s["sub"], {}, {}, s["by"], s["or"], s.has("as") };
        for (const auto& v : s["t"].items()) m.t.push_back(v.num());
        for (const auto& w : s["words"].items()) m.words.push_back(w);
        out.push_back(std::move(m));
    }
    return out;
}

struct Knob {
    juce::String id, key, name, brief, group, unit, none;
    int since = 1; // (which list of parameters it came with: an Audio Unit's host asks)
    double lo = 0, hi = 1;
    int curve = 0; // 0 even, 1 by octaves, 2 by squares, 3 by cubes
    int steps = 0; // (how many places it has, or 0: it turns freely)
    juce::StringArray names;
    std::vector<Move> moves;
    double real(double x) const { return curve == 1 ? lo * std::pow(hi / lo, x) : curve == 2 ? lo + (hi - lo) * x * x : curve == 3 ? lo + (hi - lo) * x * x * x : lo + (hi - lo) * x; }
    double norm(double v) const {
        v = std::clamp(v, std::min(lo, hi), std::max(lo, hi));
        return curve == 1 ? std::log(v / lo) / std::log(hi / lo) : curve == 2 ? std::sqrt((v - lo) / (hi - lo)) : curve == 3 ? std::cbrt((v - lo) / (hi - lo)) : (v - lo) / (hi - lo);
    }
    double snap(double x) const { x = std::clamp(x, 0., 1.); return steps > 1 ? std::round(x * (steps - 1)) / (steps - 1) : x; }
    /** what is written at M when it is at X. FROM: the thing M.sub is in */
    Json value(const Move& m, double x, const Json& from) const {
        x = snap(x);
        if (!m.words.empty()) return m.words[size_t(std::lround(x * double(m.words.size() - 1)))];
        if (const double most = reach(m, from); most > 0) return Json(std::round(x * most));
        if (m.as) x = (real(x) - lo) / (hi - lo);
        const double p = std::clamp(x, 0., 1.) * double(m.t.size() - 1);
        const size_t i = std::min(size_t(p), m.t.size() - 2);
        return Json(whole(m.t[i] + (m.t[i + 1] - m.t[i]) * (p - double(i))));
    }
    /** where it is when V is written at M, or -1 when that does not say */
    double where(const Move& m, const Json& v, const Json& from) const {
        if (!m.words.empty()) { for (size_t i = 0; i < m.words.size(); ++i) if (v.isString() ? v.str() == m.words[i].str() : v.dump() == m.words[i].dump()) return double(i) / double(m.words.size() - 1); return -1; }
        if (!v.isNumber()) return -1;
        const double n = v.num();
        if (const double most = reach(m, from); most > 0) return std::clamp(n / most, 0., 1.);
        double best = 0, off = 1e300;
        for (size_t i = 0; i + 1 < m.t.size(); ++i) {
            const double a = m.t[i], b = m.t[i + 1], x = a == b ? 0 : std::clamp((n - a) / (b - a), 0., 1.), e = std::fabs(a + (b - a) * x - n);
            if (e < off - 1e-12) { off = e; best = (double(i) + x) / double(m.t.size() - 1); }
        }
        return m.as ? norm(lo + best * (hi - lo)) : best;
    }
    juce::String text(double x) const {
        x = snap(x);
        const double v = real(x), a = std::floor(std::fabs(v) * 1e4 + .5) / 1e4;
        const juce::String plus = lo < 0 && juce::String(fixed(v, 2)).getDoubleValue() > 0 ? "+" : "";
        if (names.size() > 0) return names[std::clamp(int(std::lround(v - lo)), 0, names.size() - 1)];
        if (none.isNotEmpty() && std::lround(v) == 0) return none;
        if (unit == "keys") { const int k = int(std::lround(v)); return NOTES[k % 12] + juce::String(k / 12 - 1); }
        if (unit == "pan") { const int k = int(std::lround(a)); return k ? (v < 0 ? "L " : "R ") + juce::String(k) : juce::String("Center"); }
        if (unit == "s" || unit == "ms") {
            const double m = unit == "s" ? v * 1000 : v;
            return m == 0 ? "0 ms" : m < 10 ? fixed(m, 1) + " ms" : m < 1000 ? fixed(m, 0) + " ms" : m < 10000 ? fixed(m / 1000, 2) + " s" : m < 120000 ? fixed(m / 1000, 1) + " s" : fixed(m / 60000, 1) + " min";
        }
        if (unit == "Hz") return a >= 1000 ? fixed(v / 1000, 2) + " kHz" : fixed(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3) + " Hz";
        const juce::String after = unit.isEmpty() ? juce::String() : " " + unit;
        if (steps > 0) return (lo < 0 && v > 0 ? "+" : "") + fixed(v, 0) + after;
        if (unit == "%") return plus + fixed(v, hi - lo <= 20 ? 1 : 0) + "%";
        if (unit == juce::String::fromUTF8("\xc2\xb0")) return fixed(v, 0) + unit;
        return plus + fixed(v, unit == "cm" ? 0 : unit == "cents" || unit == "dB" || unit == "m" || unit == "/min" || (unit.isEmpty() && hi - lo > 5) ? 1 : 2) + after;
    }
    /** where it is by what was typed: a word, or a number with its unit or without. Without, it is in the unit the knob shows at NOW */
    double typed(const juce::String& s, double now) const {
        const auto word = s.trim().toLowerCase(), t = word.replaceCharacter(',', '.');
        if (t.isEmpty()) return now;
        for (int i = 0; i < names.size(); ++i) if (names[i].toLowerCase() == word) return norm(lo + i);
        for (int i = 0; i < names.size(); ++i) if (names[i].toLowerCase().startsWith(word)) return norm(lo + i);
        if (names.size() > 0 && steps == 0) return now;
        if (none.isNotEmpty() && none.toLowerCase() == t) return norm(0);
        const int from = t.indexOfAnyOf("0123456789");
        if (unit == "keys" && !juce::CharacterFunctions::isDigit(t[0])) {
            for (int k = 11; k >= 0; --k) if (from > 0 && (t.startsWith(juce::String(NOTES[k]).toLowerCase()) || (juce::String(NOTES[k]).length() == 2 && t.startsWith(juce::String(NOTES[(k + 1) % 12]).toLowerCase() + "b")))) return norm(k + 12 * (t.substring(t.indexOfAnyOf("-0123456789")).getIntValue() + 1));
            return now;
        }
        if (unit == "pan" && t.startsWithChar('c')) return norm(0);
        if (from < 0) return now;
        double v = t.substring(from > 0 && t[from - 1] == '.' ? from - 1 : from).getDoubleValue();
        const auto after = [](const juce::String& x) { return x.fromLastOccurrenceOf(x.retainCharacters("0123456789").getLastCharacters(1), false, false).trim(); };
        if (t.substring(0, from).contains("-") || (unit == "pan" && t.containsChar('l'))) v = -v;
        juce::String u = after(t); if (u.isEmpty()) u = after(text(now).toLowerCase());
        if (unit == "Hz" && u.startsWith("k")) v *= 1000;
        if (unit == "s" || unit == "ms") v *= (u.startsWith("ms") ? 1. : u.startsWith("m") ? 60000. : 1000.) / (unit == "s" ? 1000. : 1.);
        return snap(norm(v));
    }

private:
    static constexpr const char* NOTES[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
    static juce::String fixed(double v, int d) { const double p = std::pow(10., d), n = std::floor(std::fabs(v) * p + .5) / p; return (v < 0 && n > 0 ? "-" : "") + (d > 0 ? juce::String(n, d) : juce::String(int64_t(n))); }
    static double reach(const Move& m, const Json& from) { if (!m.by.isObject()) return 0; const Json* w = find(from, m.by["of"]); return w == nullptr ? 0 : m.by["most"][w->str()].num(0); }
};

/** what this plug-in is, read once */
struct Product {
    juce::String id, name, kind;
    int width = 980, height = 640, root = 48;
    std::vector<Knob> knobs;
    juce::StringArray presets;
    std::vector<std::pair<const char*, size_t>> bank; // (a line of the bank each)
    std::vector<std::vector<float>> stands;           // (and where each parameter stands in it: the end of the line)
    Product() {
        int size = 0;
        const char* d = embedded("plugin.json", size);
        const Json j = Json::parse(std::string(d, size_t(size)));
        id = j["id"].str(); name = j["name"].str(); kind = j["kind"].str();
        width = j["size"][0].integer(width); height = j["size"][1].integer(height); root = j["root"].integer(root);
        for (const auto& p : j["params"].items()) {
            Knob k;
            const auto word = [&](const char* q) { return juce::String::fromUTF8(p[q].str().c_str()); };
            k.id = word("id"); k.since = p["since"].integer(1); k.key = word("key"); k.name = word("name"); k.brief = word("short"); k.group = word("group"); k.unit = word("unit"); k.none = word("none");
            k.lo = p["min"].num(0); k.hi = p["max"].num(1);
            const std::string c = p["curve"].str(); k.curve = c == "log" ? 1 : c == "square" ? 2 : c == "cube" ? 3 : 0;
            for (const auto& n : p["names"].items()) k.names.add(juce::String::fromUTF8(n.str().c_str()));
            k.steps = p.has("between") ? 0 : k.names.size() > 0 ? k.names.size() : p["steps"].integer(0);
            k.moves = movesOf(p["sets"]);
            knobs.push_back(std::move(k));
        }
        for (const auto& n : j["presets"].items()) presets.add(juce::String::fromUTF8(n.str().c_str()));
        d = embedded("bank.txt", size);
        for (const char *p = d, *end = d + size; p < end;) { const char* q = std::find(p, end, '\n'); if (q > p) bank.push_back({ p, size_t(q - p) }); p = q + 1; }
        for (const auto& b : bank) {
            const std::string_view line(b.first, b.second);
            const size_t from = line.rfind("\"p\":") + 4, to = line.rfind(']') + 1;
            stands.emplace_back(knobs.size(), 0.f);
            const Json p = Json::parse(std::string(line.substr(from, to - from)));
            for (size_t k = 0; k < knobs.size(); ++k) stands.back()[k] = float(p[k].num());
        }
    }
    bool west() const { return kind == "west"; }
    bool effect() const { return kind == "effect"; }
};
const Product& product() { static const Product p; return p; }
} // namespace

// =============================================================================== the processor
class ShellProcessor : public juce::AudioProcessor, private juce::Timer {
public:
    static BusesProperties buses() {
        const auto stereo = juce::AudioChannelSet::stereo();
        BusesProperties b;
        if (product().effect()) b = b.withInput("Input", stereo, true);
        if (product().id == "surgical-eq") b = b.withInput("Hears", stereo, false);
        return b.withOutput("Output", stereo, true);
    }
    ShellProcessor() : AudioProcessor(buses()), is(product()) {
        done.assign(is.knobs.size(), 0.f); held.assign(is.knobs.size(), 0); moved = std::vector<Moved>(is.knobs.size()); said = std::vector<Said>(is.knobs.size());
        juce::AudioProcessorParameterGroup tree; juce::AudioProcessorParameterGroup* group = nullptr; // (a group is a module of the page: plugins/bake.mjs keeps each together)
        for (size_t i = 0; i < is.knobs.size(); ++i) {
            const Knob& k = is.knobs[i];
            auto p = std::make_unique<Param>(*this, i, juce::ParameterID { k.id, k.since }, k.name, juce::NormalisableRange<float>(0.f, 1.f), is.stands[0][i], juce::AudioParameterFloatAttributes());
            params.push_back(p.get());
            if (group == nullptr || group->getName() != k.group) { auto g = std::make_unique<juce::AudioProcessorParameterGroup>("g-" + k.group.toLowerCase().retainCharacters("abcdefghijklmnopqrstuvwxyz0123456789"), k.group, " "); group = g.get(); tree.addChild(std::move(g)); }
            group->addChild(std::move(p));
            if (is.west()) paths.push_back(s88::WestDistributor::paramAt(k.moves[0].path));
        }
        setParameterTree(std::move(tree));
        if (is.west()) { west = std::make_unique<s88::WestDistributor>(); west->setPower(false); } else studio = std::make_unique<s88::Studio>();
        load(0, ++clock);
        startTimerHz(60);
        if (studio) mover = std::thread([this] { run(); });
    }
    ~ShellProcessor() override {
        stopTimer(); ending.store(true); dispatch_semaphore_signal(stir);
        if (mover.joinable()) mover.join();
        dispatch_release(stir);
    }

    const juce::String getName() const override { return is.name; }
    bool acceptsMidi() const override { return !is.effect(); }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return is.kind == "drone" ? 12 : 6; }
    int getNumPrograms() override { return int(is.bank.size()); }
    int getCurrentProgram() override { return asked.load(); } // (the last one asked for, though it may not be in yet)
    /** A host asks for it from any thread, and again after a state is put back. The last one asked for is the one it gets */
    void setCurrentProgram(int i) override {
        if (i < 0 || i >= getNumPrograms() || asked.exchange(i) == i) return;
        const uint32_t now = ++clock;
        const bool here = juce::MessageManager::existsAndIsCurrentThread() || isNonRealtime();
        if (!here) wanted.store(uint64_t(now) << 32 | uint32_t(i + 1));
        aim(i, now);
        if (here) load(i, now);
    }
    const juce::String getProgramName(int i) override { return is.presets[i]; }
    void changeProgramName(int, const juce::String&) override {}
    bool hasEditor() const override { return true; }
    juce::AudioProcessorEditor* createEditor() override;
    bool isBusesLayoutSupported(const BusesLayout& l) const override {
        const auto stereo = juce::AudioChannelSet::stereo(), mono = juce::AudioChannelSet::mono();
        if (l.inputBuses.size() > 1) {
            const auto& side = l.inputBuses[1];
            if (!side.isDisabled() && side != mono && side != stereo) return false;
        }
        return l.getMainOutputChannelSet() == stereo && (!is.effect() || l.getMainInputChannelSet() == stereo || l.getMainInputChannelSet() == mono);
    }

    void prepareToPlay(double rate, int block) override {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        room = std::max(64, block);
        input.setSize(getBusCount(true) > 1 ? 3 : 2, room);
        for (auto& d : dry) d.assign(DRY, 0.f);
        dryAt = 0; wet = -1; rolling = false; late.clear(); early = 0;
        if (west) { west->prepare(rate); return; }
        studio->prepare(rate, room);
        if (is.kind == "drums") studio->engine().hardAccent.store(112); // (a hard note is an accent, as in other drum plug-ins: how much, the ACCENT knob says)
        if (is.effect()) { // (the input is put into the first track, before its inserts)
            bool ok = false;
            studio->call("loopSet", Json::parse("[0,\"track\",0]"), ok);
            studio->call("loopSelect", Json::parse("[0]"), ok);
            studio->call("loopIo", Json::parse("[{\"monitor\":1}]"), ok);
        }
        studio->idle();
        report(studio->engine().latencySamples());
        if (holding.load()) note(ground, 100);
    }
    void releaseResources() override {}
    /** silent from the next block on, and nothing left of what came before (any thread) */
    void reset() override {
        if (west) west->reset(); else studio->engine().hush();
        clean.store(true);
        if (holding.load()) again.store(true); // (the drone's own note is not a key: it comes back)
    }

    void processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) override { play(buffer, midi, false); }
    /** Bypassed, it plays on unheard, so a key or a pedal let go meanwhile is let go. An effect's input goes through as late as the host
        was told it would be */
    void processBlockBypassed(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) override { play(buffer, midi, true); }

    /** the host's ears. We keep them too, and tell them ourselves (say) */
    void addListener(juce::AudioProcessorListener* l) override { AudioProcessor::addListener(l); const std::lock_guard<std::mutex> lock(earsMu); if (std::find(ears.begin(), ears.end(), l) == ears.end()) ears.push_back(l); }
    void removeListener(juce::AudioProcessorListener* l) override { AudioProcessor::removeListener(l); const std::lock_guard<std::mutex> lock(earsMu); ears.erase(std::remove(ears.begin(), ears.end(), l), ears.end()); }

    // ---------------------------------------------------------------- the song and its knobs
    /** A preset of the bank, whole, as it was asked for at WHEN. One asked for since is not overridden, and a parameter the host has moved
        since stays where the host put it */
    void load(int i, uint32_t when) {
        {
            const std::lock_guard<std::recursive_mutex> lock(mu);
            if (int32_t(when - loadedAt) <= 0) return;
            const Json j = Json::parse(std::string(is.bank[size_t(i)].first, is.bank[size_t(i)].second));
            if (!take(j["song"], j["doc"], j["map"])) {
                int expected = i;
                if (asked.compare_exchange_strong(expected, program.load())) {
                    const bool was = ours();
                    ours() = true;
                    for (size_t k = 0; k < params.size(); ++k) if (!since(k, when)) set(k, done[k]);
                    ours() = was;
                }
                return;
            }
            loadedAt = when;
            for (size_t k = 0; k < params.size(); ++k) {
                const float v = is.stands[size_t(i)][k];
                if (since(k, when)) done[k] = v; else stand(k, v);
                if (since(k, when)) own(k, moved[k].to.load()); // (moved while it was being put there, perhaps: the host's word is the later)
            }
            program.store(i);
            ++changes;
        }
        nudge();
        updateHostDisplay(ChangeDetails().withProgramChanged(true));
    }
    void pick(int i) { asked.store(i); const uint32_t now = ++clock; aim(i, now); load(i, now); }
    /** What the page changed, all at once: places in the song (or the song whole), and the page's own copy of it. OF is the count of
        `changes` the page last saw: what it did to a song that is no longer here is not done to this one. TURNED: the parameters a hand moved
        by it, and where to ([[which, 0..1], ...]); every other stands where the host has it, whatever the page thought. MAP: where a patch
        bay's settings are now, when a cord has moved */
    bool change(int of, const Json& edits, const std::string& song, const std::string& copy, const Json& turned = Json::array(), const Json& map = {}) {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (!studio || of != changes.load()) return false;
        if (!song.empty()) {
            if (!studio->setSong(filled(Json::parse(song)), false)) return false;
            if (map.isObject()) learn(map);
            Reader read { studio->song(), {} };
            for (size_t k = 0; k < params.size(); ++k) check(read, k);
        }
        else if (edits.size() > 0 && studio->setValues(edits))
        {
            if (map.isObject()) learn(map);
            Reader read { studio->song(), {} };
            for (size_t k = 0; k < params.size(); ++k) if (std::any_of(moves(k).begin(), moves(k).end(), [&](const Move& m) { return std::any_of(edits.items().begin(), edits.items().end(), [&](const Json& e) { return restOf(e[0], m.path) >= 0; }); })) check(read, k);
        }
        if (map.isObject()) learn(map);
        for (const auto& t : turned.items()) if (const int k = t[0].integer(-1); k >= 0 && size_t(k) < params.size()) hand(size_t(k), float(t[1].num()));
        if (!copy.empty()) doc = copy;
        nudge();
        return true;
    }
    /** its state from its page (whether it plays is asked for by itself), and the knobs a hand turned there: the rest are the host's */
    bool setWest(int of, const std::string& state, const juce::StringArray& turned) {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (of != changes.load()) return false;
        west->loadStateJson(state, false);
        for (const auto& t : turned) if (const int k = t.getIntValue(); k >= 0 && size_t(k) < params.size()) hand(size_t(k), westAt(size_t(k)));
        follow();
        return true;
    }
    /** a knob turned on the page: the host is told a hand is on it, until it has been still for a moment */
    void turn(int of, size_t k, float v) { if (k < params.size() && of == changes.load()) { touch(k); set(k, v); say(k, v); } }

    // A captured grip can pause for longer than the knob inactivity timer.
    void grip(size_t k, bool down) {
        if (k >= held.size()) return;
        if (down) {
            touch(k);
            held[k] = -1;
        } else if (held[k] < 0) {
            held[k] = 0;
            tell([&](auto& l) { l.audioProcessorParameterChangeGestureEnd(this, int(k)); });
        }
    }
    void getStateInformation(juce::MemoryBlock& dest) override {
        settle(); // (a preset asked for a moment ago is the one to save)
        const std::lock_guard<std::recursive_mutex> lock(mu);
        follow();
        juce::ValueTree s("stellate");
        s.setProperty("id", is.id, nullptr);
        s.setProperty("program", program.load(), nullptr);
        s.setProperty("preset", is.presets[program.load()], nullptr);
        s.setProperty("song", juce::String::fromUTF8((west ? west->stateJson() : studio->songJson(false)).c_str()), nullptr);
        s.setProperty("doc", juce::String::fromUTF8(doc.c_str()), nullptr);
        if (!mapped.empty()) s.setProperty("map", juce::String::fromUTF8(mapped.c_str()), nullptr);
        s.setProperty("hold", holding.load(), nullptr);
        s.setProperty("width", width, nullptr);
        for (size_t k = 0; k < params.size(); ++k) s.setProperty("@" + is.knobs[k].id, double(params[k]->get()), nullptr);
        juce::MemoryOutputStream os(dest, false);
        s.writeToStream(os);
    }
    void setStateInformation(const void* data, int size) override {
        const auto s = juce::ValueTree::readFromData(data, size_t(size));
        if (!s.hasType("stellate") || s["id"].toString() != is.id) return;
        {
            const std::lock_guard<std::recursive_mutex> lock(mu);
            const uint32_t when = ++clock;
            const std::string song = s["song"].toString().toStdString();
            const Json now = west ? Json() : filled(Json::parse(song));
            if (west) {
                west->loadStateJson(s88::WestDistributor().stateJson(), false);
                west->loadStateJson(song);
            } else if (!studio->setSong(now, true)) return;
            loadedAt = when;
            doc = s["doc"].toString().toStdString();
            learn(Json::parse(s["map"].toString().toStdString()));
            Reader read { now, {} };
            for (size_t k = 0; k < params.size(); ++k) { // (one that a state does not have yet stands where the song has it)
                const juce::Identifier id("@" + is.knobs[k].id);
                if (s.hasProperty(id)) { own(k, float(double(s[id]))); if (west) done[k] = -1; else check(read, k); } else if (west) stand(k, westAt(k)); else { const float v = where(read, k); stand(k, v >= 0 ? v : is.stands[0][k]); }
            }
            const int named = is.presets.indexOf(s["preset"].toString());
            program.store(named >= 0 ? named : std::clamp(int(s["program"]), 0, getNumPrograms() - 1));
            asked.store(program.load());
            width = int(s["width"]);
            ++changes;
        }
        nudge();
        hold(bool(s["hold"]));
    }

    // ---------------------------------------------------------------- the page's
    /** While a host plays nothing the engine's queue may be full: a note is left out then, but one let go is not (lift) */
    void note(int key, int velocity) {
        if (key < 0 || key > 127) return;
        const std::lock_guard<std::recursive_mutex> lock(mu); // (the engine's commands come from one thread at a time)
        if (west) { if (velocity > 0) { west->setPower(true); west->noteOn(key, float(velocity) / 127.f); } return; }
        const bool drums = is.kind == "drums"; // (a drum's key counts from 36, as a MIDI note's does)
        s88::Command c { velocity > 0 ? drums ? s88::Command::LiveNoteOn : s88::Command::NoteOn : drums ? s88::Command::LiveNoteOff : s88::Command::NoteOff };
        c.b = key; c.c = velocity > 0 ? velocity : 64;
        lift();
        if (velocity > 0) { if (ups[size_t(key)] == 0 && !studio->command(c) && holding.load() && key == ground) again.store(true); }
        else if (ups[size_t(key)] > 0 || !studio->command(c)) ++ups[size_t(key)];
    }
    /** the drone's own note, held with no key down: its Key and its Octave */
    void hold(bool on) {
        if (is.kind != "drone") return;
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (holding.load() == on) return;
        if (on) ground = root(); // (before it is said to be held: an engine's timer looks at both)
        holding.store(on); note(ground, on ? 100 : 0);
    }
    int root() const {
        int key = is.root;
        for (const char* name : { "root", "oct" }) for (size_t k = 0; k < params.size(); ++k) if (const Json& sub = is.knobs[k].moves[0].sub; sub.size() == 1 && sub[0].str() == name) {
            const int v = int(std::lround(is.knobs[k].value(is.knobs[k].moves[0], params[k]->get(), Json()).num())); key = name[0] == 'r' ? key / 12 * 12 + v : (v + 1) * 12 + key % 12; }
        return std::clamp(key, 0, 127);
    }
    std::string mapText() { const std::lock_guard<std::recursive_mutex> lock(mu); return mapped; }
    std::string docText() { const std::lock_guard<std::recursive_mutex> lock(mu); return doc; }
    std::string songText() { const std::lock_guard<std::recursive_mutex> lock(mu); return west ? west->stateJson() : studio->songJson(false); }
    /** where the song has parameter K, 0 to 1, or -1: it has no such place (the check's: plugins/settings-check.cpp) */
    float inSong(size_t k) { const std::lock_guard<std::recursive_mutex> lock(mu); if (west) return westAt(k); Reader r { studio->song(), {} }; return where(r, k); }
    std::string status() { const std::lock_guard<std::recursive_mutex> lock(mu); return studio ? studio->statusJson(false) : std::string("null"); }

    const Product& is;
    std::unique_ptr<s88::WestDistributor> west;
    std::unique_ptr<s88::Studio> studio;
    std::vector<juce::AudioParameterFloat*> params;
    std::atomic<int> program { 0 }, asked { 0 }, changes { 0 }; // (the preset that is in, the one last asked for, and how many times another song has come)
    std::atomic<bool> holding { false };
    int ground = is.root; // (the key it is held at)
    std::atomic<float> loud { 0 };
    int width = 0; // (of the window, as it was last left; 0: as it comes)
    // the last of what was heard, for the page to draw
    static constexpr int SCOPE = 32768;
    std::array<std::array<float, SCOPE>, 2> heard {};
    std::atomic<uint32_t> heardAt { 0 };

private:
    bool take(const Json& song, const Json& d, const Json& map) {
        if (west) west->loadStateJson(song.dump(), false);
        else if (!studio->setSong(song, true)) return false;
        learn(map);
        doc = d.isNull() ? std::string() : d.dump();
        return true;
    }
    /** what the host was told last, or a page's hand: a knob moved by us alone is not in it */
    struct Moved { std::atomic<uint32_t> at { 0 }; std::atomic<float> to { 0 }; Moved() = default; Moved(const Moved&) {} };
    static bool& ours() { static thread_local bool b = false; return b; }
    struct Param : juce::AudioParameterFloat {
        template <typename... A> Param(ShellProcessor& p, size_t i, A&&... a) : AudioParameterFloat(std::forward<A>(a)...), proc(p), k(i) {}
        const Knob& is() const { return proc.is.knobs[k]; }
        void valueChanged(float v) override { if (ours()) return; proc.moved[k].to.store(v); proc.said[k].to.store(v); proc.moved[k].at.store(++proc.clock); proc.nudge(); }
        /** a small display asks for a short name */
        juce::String getName(int most) const override { return is().name.length() <= most ? is().name : most <= 16 && is().brief.length() <= most ? is().brief : is().name.substring(0, most); }
        juce::String getText(float x, int most) const override { const auto t = is().text(x); return most > 0 ? t.substring(0, most) : t; }
        float getValueForText(const juce::String& t) const override { return float(is().typed(t, get())); }
        int getNumSteps() const override { return is().steps > 0 ? is().steps : AudioProcessorParameter::getDefaultNumParameterSteps(); }
        bool isDiscrete() const override { return is().steps > 0; }
        bool isBoolean() const override { return is().steps == 2; }
        ShellProcessor& proc; const size_t k;
    };
    /** JUCE's own setValueNotifyingHost holds a lock of the parameter's for as long as the host takes to hear of it, and the audio thread
        takes that lock for each automated value. So a value is set by itself, and the host is told with no lock held. */
    void set(size_t k, float v) { static_cast<juce::AudioProcessorParameter*>(params[k])->setValue(v); }
    template <typename F> void tell(F&& f) { std::vector<juce::AudioProcessorListener*> to; { const std::lock_guard<std::mutex> lock(earsMu); to = ears; } for (auto* l : to) f(*l); }
    void say(size_t k, float v) { tell([&](auto& l) { l.audioProcessorParameterChanged(this, int(k), v); }); }
    bool since(size_t k, uint32_t when) const { const uint32_t at = moved[k].at.load(); return at != 0 && int32_t(at - when) > 0; }
    /** a knob moved by us: the host hears of it if that is not where it has it */
    void own(size_t k, float v) { const bool was = ours(); ours() = true; set(k, v); if (said[k].to.exchange(v) != v) say(k, v); ours() = was; }
    /** The parameters at once where preset I has them, though it is loaded later: a wrapper passes on only a value that is another than the
        parameter has, so what the host says next is measured against this preset. Any thread, and no lock */
    void aim(int i, uint32_t when) {
        const bool was = ours(); ours() = true;
        for (size_t k = 0; k < params.size() && int32_t(when - loadedAt.load()) > 0; ++k) {
            if (!since(k, when)) set(k, is.stands[size_t(i)][k]);
            if (since(k, when)) set(k, moved[k].to.load());
        }
        ours() = was;
    }
    /** the notes let go that the queue had no room for (with mu) */
    void lift() {
        for (size_t k = 0; k < ups.size(); ++k) while (ups[k] > 0) {
            s88::Command c { is.kind == "drums" ? s88::Command::LiveNoteOff : s88::Command::NoteOff };
            c.b = int(k); c.c = 64;
            if (!studio->command(c)) return;
            --ups[k];
        }
    }
    /** a knob put where the song has it already */
    void stand(size_t k, float v) { own(k, v); done[k] = v; }
    /** a song, and those of its texts that have been read */
    struct Reader {
        const Json& song;
        std::deque<std::pair<const Json*, Json>> texts;
        const Json& in(const Move& m) { // (the thing M.sub is in, or the song)
            if (!m.sub.isArray()) return song;
            for (const auto& t : texts) if (restOf(*t.first, m.path) == 0 && t.first->size() == m.path.size()) return t.second;
            const Json* v = find(song, m.path);
            texts.push_back({ &m.path, v == nullptr ? Json() : Json::parse(v->str()) });
            return texts.back().second;
        }
    };
    /** what knob K moves: where the baked plug-in says, or where this song's own map does */
    const std::vector<Move>& moves(size_t k) const { return mine.empty() || mine[k].empty() ? is.knobs[k].moves : mine[k]; }
    void learn(const Json& map) {
        mine.clear(); mapped.clear();
        if (!map.isObject()) return;
        mapped = map.dump(); mine.resize(is.knobs.size());
        for (size_t k = 0; k < is.knobs.size(); ++k) if (const auto key = is.knobs[k].key.toStdString(); map.has(key)) mine[k] = movesOf(map[key]);
    }
    /** where the song has a knob, or -1 */
    float where(Reader& r, size_t k) const {
        const Move& m = moves(k)[0];
        const Json &in = r.in(m), *v = find(in, m.sub.isArray() ? m.sub : m.path);
        return v == nullptr && m.rest.isNull() ? -1.f : float(is.knobs[k].where(m, v == nullptr ? m.rest : *v, in));
    }
    /** a song with every setting said: one of an older plug-in leaves out what was not there yet, and that is at its default */
    Json filled(Json song) const {
        for (size_t k = 0; k < is.knobs.size(); ++k) for (const Move& m : is.knobs[k].moves) if (!m.rest.isNull() && !m.sub.isArray() && find(song, m.path) == nullptr) put(song, m.path, m.rest);
        return song;
    }
    float westAt(size_t k) const { const Knob& q = is.knobs[k]; const Move& m = q.moves[0]; const double v = west->getParam(paths[k]); return float(m.words.empty() ? q.where(m, Json(v), Json()) : v / double(m.words.size() - 1)); }
    void toWest(size_t k) { const Knob& q = is.knobs[k]; const Move& m = q.moves[0]; const double x = q.snap(params[k]->get()); west->setParam(paths[k], float(m.words.empty() ? m.t.front() + (m.t.back() - m.t.front()) * x : x * double(m.words.size() - 1))); } // (each of its moves is even)
    /** Is parameter K in the song where it stands? Then what the song has is left as it was written, to its last digit; if not, it is put there */
    void check(Reader& read, size_t k) { const float v = where(read, k), x = params[k]->get(); done[k] = v >= 0 && std::fabs(is.knobs[k].snap(v) - is.knobs[k].snap(x)) < 2e-6 ? x : -1.f; }
    void touch(size_t k) { if (held[k] == 0) tell([&](auto& l) { l.audioProcessorParameterChangeGestureBegin(this, int(k)); }); if (held[k] >= 0) held[k] = 20; }
    void hand(size_t k, float v) { if (std::fabs(params[k]->get() - v) < 1e-5f) { done[k] = v; return; } touch(k); stand(k, v); }
    /** something was moved: the mover is woken, from any thread, the audio one too */
    void nudge() { if (!stirred.exchange(true)) dispatch_semaphore_signal(stir); }
    /** What a host moves is put in the song by a thread of its own, at once, but no more often than every GAP ms however fast it comes. It
        costs nothing while nothing moves. (A render that is not in real time does it itself, in the block) */
    void run() {
        while (true) {
            dispatch_semaphore_wait(stir, DISPATCH_TIME_FOREVER);
            if (ending.load()) return;
            stirred.store(false);
            if (isNonRealtime()) continue;
            { const std::lock_guard<std::recursive_mutex> lock(mu); follow(); }
            std::this_thread::sleep_for(std::chrono::milliseconds(GAP));
        }
    }
    /** the knobs a host has moved, put in the song (with the lock held) */
    void follow() {
        if (west) { for (size_t k = 0; k < params.size(); ++k) toWest(k); return; }
        Json edits = Json::array();
        std::vector<Text*> written;
        for (size_t k = 0; k < params.size(); ++k) if (std::fabs(params[k]->get() - done[k]) >= 2e-6f && moves(k)[0].sub.isArray() && !moves(k)[0].words.empty())
            for (size_t q = 0; q < params.size(); ++q) if (const Json& by = moves(q)[0].by; by.isObject() && by["of"].dump() == moves(k)[0].sub.dump()) done[q] = -1; // (another tuning: each pitch as high in it as it was)
        for (size_t k = 0; k < params.size(); ++k) {
            const float v = params[k]->get();
            if (std::fabs(v - done[k]) < 2e-6f) continue;
            done[k] = v;
            for (const Move& m : moves(k)) {
                const Json* at = find(studio->song(), m.path);
                if (at == nullptr) continue; // (this song has no such place)
                if (!m.sub.isArray()) { Json e = Json::array(); e.push(m.path); e.push(is.knobs[k].value(m, v, Json())); edits.push(std::move(e)); continue; }
                Text* text = nullptr;
                for (auto& t : texts) if (t.path.size() == m.path.size() && restOf(t.path, m.path) == 0) text = &t;
                if (text == nullptr) { texts.push_back({ m.path, {}, {} }); text = &texts.back(); }
                if (text->was != at->str()) { text->was = at->str(); text->tree = Json::parse(text->was); } // (read once, for as long as nobody else writes it)
                put(text->tree, m.sub, is.knobs[k].value(m, v, text->tree));
                if (std::find(written.begin(), written.end(), text) == written.end()) written.push_back(text);
            }
        }
        for (Text* t : written) { t->was = t->tree.dump(); Json e = Json::array(); e.push(t->path); e.push(t->was); edits.push(std::move(e)); }
        if (edits.size() > 0) studio->setValues(edits);
        if (holding.load()) if (const int to = root(); to != ground) { const int from = ground; ground = to; note(to, 100); note(from, 0); } // (another key for the drone that is held)
    }
    /** the preset last asked for from another thread, if it is not in yet */
    void settle() { if (const uint64_t w = wanted.exchange(0); w != 0) load(int(uint32_t(w)) - 1, uint32_t(w >> 32)); }
    void report(int samples) { told.store(samples); if (samples != getLatencySamples()) setLatencySamples(samples); }
    void timerCallback() override {
        settle();
        for (size_t k = 0; k < held.size(); ++k) if (held[k] > 0 && --held[k] == 0) tell([&](auto& l) { l.audioProcessorParameterChangeGestureEnd(this, int(k)); });
        if (!studio) return;
        const std::lock_guard<std::recursive_mutex> lock(mu);
        follow();
        studio->idle();
        lift();
        if (again.exchange(false) && holding.load()) note(ground, 100);
        report(studio->engine().latencySamples());
    }

    // ---------------------------------------------------------------- the audio thread's
    /** Notes let go and pedals lifted that a block had no room for (more than EVENTS at its last sample): first in the next. */
    struct Late {
        std::bitset<128> up;
        std::array<int, 3> pedal { -1, -1, -1 }; // (64, 66, 67)
        bool all = false, any = false;
        void clear() { *this = {}; }
        void add(const s88::MidiEvent& e) {
            if (e.status == 0x80 || (e.status == 0x90 && e.d2 == 0)) { up.set(e.d1 & 127); any = true; }
            else if (e.status == 0xB0 && (e.d1 == 120 || e.d1 == 123)) all = any = true;
            else if (e.status == 0xB0) for (size_t i = 0; i < 3; ++i) if (e.d1 == 64 + int(i) + (i > 0)) { pedal[i] = e.d2; any = true; }
        }
    };
    /** a channel message as the engine takes it: every channel plays the one track */
    static bool read(const juce::MidiMessageMetadata& m, s88::MidiEvent& e) {
        if (m.numBytes < 2 || m.data[0] < 0x80 || m.data[0] >= 0xF0) return false;
        e = { m.samplePosition, uint8_t(m.data[0] & 0xF0), m.data[1], m.numBytes > 2 ? m.data[2] : uint8_t(0) };
        return true;
    }

    void forget() { clean.store(false); for (auto& d : dry) std::fill(d.begin(), d.end(), 0.f); late.clear(); early = 0; }
    /** One block, of any length: it is played in pieces no longer than the host said they would be, each with its own events. */
    void play(juce::AudioBuffer<float>& buffer, const juce::MidiBuffer& midi, bool bypassed) {
        juce::ScopedNoDenormals noDenormals;
        const int n = buffer.getNumSamples();
        const bool drone = is.kind == "drone", nothing = n == 0 || buffer.getNumChannels() < 2;
        if (room == 0) { buffer.clear(); return; } // (never prepared)
        if (nothing) { // (a host may give notes with no sound to make: they are the next block's)
            if (clean.load()) forget();
            for (const auto m : midi) if (s88::MidiEvent e; read(m, e)) {
                e.offset = 0;
                if (early < int(first.size())) { first[size_t(early++)] = e; continue; }
                for (int i = 0; i < early; ++i) late.add(first[size_t(i)]); // (too many: what was let go is kept)
                early = 0; late.add(e);
            }
            return;
        }
        if (isNonRealtime()) {
            settle();
            const std::lock_guard<std::recursive_mutex> lock(mu);
            follow();
            if (studio) { studio->idle(); lift(); if (again.exchange(false) && holding.load()) note(ground, 100); }
        }
        if (clean.load()) forget();
        if (wet < 0) wet = bypassed ? 0.f : 1.f; // (it begins as it is; after that a bypass takes a moment, and does not click)
        bool rolls = false; double bpm = 0, sixteenth = 0;
        if (auto* head = getPlayHead()) if (const auto pos = head->getPosition()) { rolls = pos->getIsPlaying(); bpm = pos->getBpm().orFallback(0); sixteenth = pos->getPpqPosition().orFallback(0) * 4; }
        const bool stopped = rolling && !rolls;
        rolling = rolls;
        float *l = buffer.getWritePointer(0), *r = buffer.getWritePointer(1);
        if (west) paper(l, r, n, midi, stopped);
        else {
            auto& e = studio->engine();
            auto next = midi.begin(); const auto last = midi.end();
            for (int at = 0; at < n;) {
                int len = std::min(n - at, room), nm = 0;
                if (late.any) {
                    if (late.all) events[size_t(nm++)] = { 0, 0xB0, 123, 0 };
                    for (int k = 0; k < 128; ++k) if (late.up[size_t(k)]) events[size_t(nm++)] = { 0, 0x80, uint8_t(k), 64 };
                    for (size_t i = 0; i < 3; ++i) if (late.pedal[i] >= 0) events[size_t(nm++)] = { 0, 0xB0, uint8_t(64 + int(i) + (i > 0)), uint8_t(late.pedal[i]) };
                    late.clear();
                }
                for (int i = 0; i < early; ++i) events[size_t(nm++)] = first[size_t(i)];
                early = 0;
                for (s88::MidiEvent ev; next != last; ++next) {
                    if (!read(*next, ev)) continue;
                    ev.offset = std::max(0, ev.offset - at);
                    if (ev.offset >= len && at + len < n) break;
                    if (drone && ev.offset >= 16 && (ev.status & 0xE0) == 0x80 && at + ev.offset < n) { len = std::min(len, ev.offset); break; } // (the drone is an insert, which takes its note at the head of a block)
                    if (nm < int(events.size())) { events[size_t(nm++)] = ev; continue; }
                    if (const int cut = std::max(1, ev.offset); at + cut < n) { len = std::min(len, cut); break; } // (no room for more: the rest are in the next piece, which begins here)
                    late.add(ev);
                }
                if (bpm > 0) e.setHostClock(rolls, bpm, sixteenth + double(at) / getSampleRate() * bpm / 15); else e.clearHostClock();
                if (is.effect()) {
                    input.copyFrom(0, 0, buffer, 0, at, len);
                    input.copyFrom(1, 0, buffer, getMainBusNumInputChannels() > 1 ? 1 : 0, at, len);
                    for (size_t c = 0; c < 2; ++c) for (int i = 0; i < len; ++i) dry[c][(dryAt + uint32_t(i)) % DRY] = input.getSample(int(c), i);
                    // Copy before writing either output. With a mono main input,
                    // the second output can share storage with the sidechain.
                    const auto side = getBusCount(true) > 1 ? getChannelCountOfBus(true, 1) : 0;
                    if (side) {
                        const int firstKey = getMainBusNumInputChannels();
                        input.copyFrom(2, 0, buffer, firstKey, at, len);
                        if (side == 2) {
                            input.addFrom(2, 0, buffer, firstKey + 1, at, len);
                            input.applyGain(2, 0, len, .5f);
                        }
                    }
                    e.setInput(input.getReadPointer(0), input.getReadPointer(1),
                               side ? input.getReadPointer(2) : nullptr);
                }
                e.process(l + at, r + at, nullptr, len, events.data(), nm);
                if (is.effect()) e.setInput(nullptr, nullptr);
                pass(l + at, r + at, len, bypassed);
                dryAt += uint32_t(len); at += len;
            }
        }
        if (west) pass(l, r, n, bypassed);
        meter(l, r, n);
    }
    /** The West Distributor, which plays on by itself from a first note: it stops when the host does, or says all notes off */
    void paper(float* l, float* r, int n, const juce::MidiBuffer& midi, bool stopped) {
        for (size_t k = 0; k < params.size(); ++k) toWest(k);
        if (stopped) west->stopNow();
        int at = 0;
        const auto take = [&](const s88::MidiEvent& e) {
            const bool on = e.status == 0x90 && e.d2 > 0, off = e.status == 0xB0 && (e.d1 == 120 || e.d1 == 123);
            if (!on && !off) return;
            if (const int to = std::clamp(e.offset, at, n); to > at) { west->process(l + at, r + at, to - at); at = to; }
            if (on) { west->setPower(true); west->noteNow(e.d1, float(e.d2) / 127.f); } else west->stopNow();
        };
        if (late.all) west->stopNow();
        late.clear();
        for (int i = 0; i < early; ++i) take(first[size_t(i)]);
        early = 0;
        for (const auto m : midi) if (s88::MidiEvent e; read(m, e)) take(e);
        if (at < n) west->process(l + at, r + at, n - at);
    }
    /** what comes out, or while it is bypassed what came in, as late (an instrument: nothing) */
    void pass(float* l, float* r, int n, bool bypassed) {
        const float to = bypassed ? 0.f : 1.f;
        if (wet == 1 && !bypassed) return;
        const uint32_t behind = uint32_t(std::clamp(told.load(), 0, int(DRY) - 1));
        for (int i = 0; i < n; ++i) {
            wet += std::clamp(to - wet, -1.f / 256, 1.f / 256);
            const uint32_t from = (dryAt + uint32_t(i) - behind) % DRY;
            const float a = is.effect() ? dry[0][from] : 0.f, b = is.effect() ? dry[1][from] : 0.f;
            l[i] = wet == 0 ? a : a + (l[i] - a) * wet; r[i] = wet == 0 ? b : b + (r[i] - b) * wet;
        }
    }
    void meter(const float* l, const float* r, int n) {
        float top = 0;
        uint32_t at = heardAt.load(std::memory_order_relaxed);
        for (int i = 0; i < n; ++i, ++at) { top = std::max({ top, std::fabs(l[i]), std::fabs(r[i]) }); heard[0][at % SCOPE] = l[i]; heard[1][at % SCOPE] = r[i]; }
        heardAt.store(at, std::memory_order_release);
        loud.store(std::max(top, loud.load(std::memory_order_relaxed) * 0.9f), std::memory_order_relaxed);
    }

    std::recursive_mutex mu; // (a host may ask for the state from inside a knob it is told of)
    std::string doc; // (the page's own copy of the song, where the page needs more than the engine does: a rack's panel, the drone's desk)
    std::vector<float> done;  // where the song has each knob (with mu)
    struct Text { Json path; std::string was; Json tree; };
    std::deque<Text> texts;   // the song's own texts that have knobs in them, read (with mu)
    std::vector<std::vector<Move>> mine; // where the knobs of a patch bay are in this song, if not where the plug-in's first has them (with mu)
    std::string mapped;       // (and as text)
    std::vector<int> paths;   // (the West Distributor's own number for each)
    std::vector<int> held;    // how many ticks more a hand is taken to be on it
    std::vector<Moved> moved; // when each was last moved by the host or a hand, and to what
    struct Said { std::atomic<float> to { -1 }; Said() = default; Said(const Said&) {} };
    std::vector<Said> said;   // where the host has each, by the last that either of us said
    static constexpr int GAP = 2;
    std::thread mover;
    dispatch_semaphore_t stir = dispatch_semaphore_create(0);
    std::atomic<bool> stirred { false }, ending { false };
    std::atomic<uint32_t> clock { 0 }; // (counts what was asked for and moved, to tell which came later)
    std::atomic<uint32_t> loadedAt { 0 }; // when the song that is in was asked for (written with mu)
    std::atomic<uint64_t> wanted { 0 }; // a preset asked for on another thread: when, and which + 1
    std::mutex earsMu;
    std::vector<juce::AudioProcessorListener*> ears; // (who hears of a parameter)
    std::array<int, 128> ups {}; // how often the page let each key go that the engine has not heard of yet (with mu)
    std::atomic<bool> again { false }, clean { false };
    std::atomic<int> told { 0 }; // the latency the host was told
    // the audio thread's own
    static constexpr int EVENTS = 4096;
    std::array<s88::MidiEvent, EVENTS> events {};
    Late late;
    std::array<s88::MidiEvent, 1024> first {}; // what came with no samples to play it in
    int early = 0;
    juce::AudioBuffer<float> input;
    static constexpr uint32_t DRY = 65536; // (samples kept of what came in, for the bypass)
    std::array<std::vector<float>, 2> dry;
    uint32_t dryAt = 0;
    int room = 0;       // the longest piece the engine is ready for
    float wet = -1;     // 1 heard, 0 bypassed
    bool rolling = false;
};

// =============================================================================== the window
class ShellEditor : public juce::AudioProcessorEditor {
public:
    explicit ShellEditor(ShellProcessor& p) : AudioProcessorEditor(p), proc(p), web(options()) {
        setOpaque(true);
        addAndMakeVisible(web);
        web.goToURL(juce::WebBrowserComponent::getResourceProviderRoot() + "plugin.html");
        const int w = proc.is.width, h = proc.is.height;
        setResizable(true, true);
        getConstrainer()->setFixedAspectRatio(double(w) / double(h)); // (the page is drawn at one size and scaled: nothing is ever cut off)
        const int least = proc.is.effect() || proc.is.kind == "model" ? w * 3 / 5 : w * 4 / 5; // (a panel of small knobs is no use smaller)
        const int now = proc.width > 0 ? std::clamp(proc.width, least, w * 2) : w; // (asked before the limits are set, which sizes it)
        setResizeLimits(least, juce::roundToInt(double(least) * h / w), w * 2, h * 2);
        setSize(now, juce::roundToInt(double(now) * h / w));
    }
    ~ShellEditor() override {
        for (size_t k = 0; k < proc.is.knobs.size(); ++k) proc.grip(k, false);
        if (proc.studio) proc.studio->engine().taps().stopAll();
        if (proc.studio && proc.is.id == "surgical-eq")
            proc.studio->command({ s88::Command::InsertListen, 0, 0, 0, 0 });
    }
    void paint(juce::Graphics& g) override { g.fillAll(juce::Colour(0xfff4f1ea)); }
    void resized() override { web.setBounds(getLocalBounds()); proc.width = getWidth(); }

private:
    using Args = juce::Array<juce::var>;
    using Done = juce::WebBrowserComponent::NativeFunctionCompletion;

    juce::WebBrowserComponent::Options options() {
        return juce::WebBrowserComponent::Options {}.withNativeIntegrationEnabled().withKeepPageLoadedWhenBrowserIsHidden()
            .withResourceProvider([](const juce::String& url) { return resource(url); })
            .withNativeFunction("s88", [this](const Args& a, Done done) { done(answer(a)); });
    }
    static std::optional<juce::WebBrowserComponent::Resource> resource(const juce::String& url) {
        auto path = url.upToFirstOccurrenceOf("?", false, false).upToFirstOccurrenceOf("#", false, false);
        if (path.contains("://")) path = path.fromFirstOccurrenceOf("://", false, false).fromFirstOccurrenceOf("/", false, false);
        path = juce::URL::removeEscapeChars(path.trimCharactersAtStart("/"));
        int size = 0;
        const char* d = pageFile(path.isEmpty() ? juce::String("plugin.html") : path, size);
        if (d == nullptr) return std::nullopt;
        juce::WebBrowserComponent::Resource res;
        res.data.resize(size_t(size));
        std::memcpy(res.data.data(), d, size_t(size));
        res.mimeType = mimeOf(path.isEmpty() ? juce::String("plugin.html") : path);
        return res;
    }
    static juce::String utf8(const std::string& s) { return juce::String::fromUTF8(s.c_str(), int(s.size())); }

    /** what the page asks. A song, a document and an edit are JSON text both ways */
    juce::var answer(const Args& a) {
        const juce::String cmd = a.size() > 0 ? a[0].toString() : juce::String();
        const auto text = [&](int i) { return a.size() > i ? a[i].toString().toStdString() : std::string(); };
        const auto num = [&](int i, double d) { return a.size() > i ? double(a[i]) : d; };
        const auto stands = [&] { juce::Array<juce::var> v; for (const auto* p : proc.params) v.add(double(p->get())); return v; };
        if (cmd == "look") { // (30 times a second: where the knobs stand is said when one of them has moved)
            auto* o = new juce::DynamicObject();
            bool moved = seen.size() != proc.params.size(); seen.resize(proc.params.size());
            for (size_t k = 0; k < seen.size(); ++k) if (const float v = proc.params[k]->get(); v != seen[k] || moved) { seen[k] = v; moved = true; }
            if (moved) o->setProperty("p", stands()); o->setProperty("program", proc.program.load()); o->setProperty("changes", proc.changes.load());
            if (proc.studio && proc.is.id == "surgical-eq") {
                o->setProperty("rate", proc.getSampleRate());
                const auto st = proc.studio->engine().status();
                if (st.insertNowCount > 0) {
                    const auto& now = st.insertNow[0];
                    juce::Array<juce::var> row;
                    row.add(now.track);
                    row.add(now.slot);
                    row.add(double(now.mix));
                    for (int i = 0; i < now.count; ++i) row.add(double(now.p[i]));
                    o->setProperty("row", juce::var(row));
                }
            }
            o->setProperty("loud", double(proc.loud.load())); o->setProperty("hold", proc.holding.load());
            return juce::var(o);
        }
        if (cmd == "open") {
            auto* o = new juce::DynamicObject();
            seen.clear();
            o->setProperty("map", utf8(proc.mapText())); o->setProperty("song", utf8(proc.songText())); o->setProperty("doc", utf8(proc.docText()));
            o->setProperty("changes", proc.changes.load()); o->setProperty("p", stands()); o->setProperty("program", proc.program.load());
            return juce::var(o);
        }
        if (cmd == "grip") { proc.grip(size_t(num(1, 0)), num(2, 0) != 0); return true; }
        if (cmd == "turn") { proc.turn(int(num(3, -1)), size_t(num(1, 0)), float(num(2, 0))); return true; }
        if (cmd == "preset") { proc.pick(std::clamp(int(num(1, 0)), 0, proc.getNumPrograms() - 1)); return true; }
        if (cmd == "change") { const auto json = [&](int i) { const std::string t = text(i); return t.empty() ? Json() : Json::parse(t); }; return proc.change(int(num(1, -1)), json(2), text(3), text(4), json(5), json(6)); }
        if (cmd == "note") { proc.note(int(num(1, 60)), int(num(2, 0))); return true; }
        if (cmd == "hold") { proc.hold(num(1, 0) != 0); return true; }
        if (cmd == "status") return utf8(proc.status());
        if (cmd == "insertListen" && proc.studio && proc.is.effect()) {
            const int mode = std::clamp(int(num(1, 0)), 0, 9);
            return proc.studio->command({ s88::Command::InsertListen, 0, 0, 0, mode });
        }
        if (cmd == "tapWatch") {
            auto* o = new juce::DynamicObject();
            if (!proc.studio) {
                o->setProperty("id", -1);
                o->setProperty("error", "This plug-in has no audio engine taps.");
                return juce::var(o);
            }
            const s88::TapPlace pl { uint8_t(std::clamp(int(num(1, 3)), 0, 3)), int8_t(num(2, 0)), int8_t(num(3, -1)) };
            const s88::TapKind kd = s88::TapKind(std::clamp(int(num(4, 0)), 0, s88::TAP_KINDS - 1));
            std::string err;
            const int id = proc.studio->engine().taps().watch(pl, kd, &err);
            o->setProperty("id", id);
            if (!err.empty()) o->setProperty("error", utf8(err));
            return juce::var(o);
        }
        if (cmd == "tapStop") {
            if (!proc.studio) return false;
            return proc.studio->engine().taps().stop(int(num(1, -1)));
        }
        if (cmd == "tapPoll") {
            if (!proc.studio) return juce::String();
            proc.studio->engine().taps().packAll(tapPackBuf);
            return tapPackBuf.empty() ? juce::String() : juce::Base64::toBase64(tapPackBuf.data(), tapPackBuf.size());
        }
        if (cmd == "heard") { // (the last N samples of each side, as bytes)
            const int n = std::clamp(int(num(1, 1024)), 64, ShellProcessor::SCOPE / 2), side = std::clamp(int(num(2, 0)), 0, 2); // (2: the two together)
            const uint32_t end = proc.heardAt.load(std::memory_order_acquire);
            juce::MemoryBlock b(size_t(n) * 2);
            for (int i = 0; i < n; ++i) { const size_t at = (end - uint32_t(n - i)) % ShellProcessor::SCOPE; const float x = side == 2 ? (proc.heard[0][at] + proc.heard[1][at]) * 0.5f : proc.heard[size_t(side)][at]; const auto v = int16_t(std::clamp(x, -1.f, 1.f) * 32767.f); std::memcpy(static_cast<char*>(b.getData()) + i * 2, &v, 2); }
            return juce::Base64::toBase64(b.getData(), b.getSize());
        }
        if (proc.west) { // (the paper page's own words: ui/west-distributor.js)
            if (cmd == "wdGetState") return utf8(proc.west->stateJson());
            if (cmd == "wdSetState") return proc.setWest(int(num(2, -1)), text(1), juce::StringArray::fromTokens(a.size() > 3 ? a[3].toString() : juce::String(), false));
            if (cmd == "wdPower") { proc.west->setPower(num(1, 0) != 0); return true; }
            if (cmd == "wdStrike") { proc.west->setPower(true); proc.west->strikeChannel(int(num(1, 0)), int(num(2, -1))); return true; }
            if (cmd == "wdNote") { proc.west->setPower(true); proc.west->noteOn(int(num(1, 48)), float(num(2, 0.85))); return true; }
            if (cmd == "wdTelemetry") return utf8(proc.west->telemetryJson());
        }
        return {};
    }

    ShellProcessor& proc;
    std::vector<float> seen; // (where the page was last told that each knob stands)
    std::vector<uint8_t> tapPackBuf;
    juce::WebBrowserComponent web;
};

juce::AudioProcessorEditor* ShellProcessor::createEditor() { return new ShellEditor(*this); }
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new ShellProcessor(); }
