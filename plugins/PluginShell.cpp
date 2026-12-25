// The Mac plug-ins of STELLATE 88: one shell, built once for each entry of plugins/catalog.json (plugins/plugins.cmake).
// What a plug-in is comes with it as data, baked by plugins/bake.mjs: its parameters (which numbers of the song each one
// moves), its presets (each a song for the engine, or a West Distributor's state) and its page (plugins/ui). So the shell
// knows no instrument. An effect is the same song, with the host's audio put into its track before the inserts.
//
// The song is the Studio's (Studio.h), which belongs to one thread at a time: `mu`. The audio thread never takes it, but for
// a render that is not in real time, where a parameter must be heard in the very block it moved in.
#include "BinaryData.h"
#include "Json.h"
#include "Studio.h"
#include "WestDistributor.h"
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_gui_extra/juce_gui_extra.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstring>
#include <memory>
#include <mutex>
#include <vector>

namespace {
using s88::Json;

const char* embedded(const juce::String& name, int& size) {
    for (int i = 0; i < BinaryData::namedResourceListSize; ++i)
        if (name == BinaryData::originalFilenames[i]) return BinaryData::getNamedResource(BinaryData::namedResourceList[i], size);
    size = 0;
    return nullptr;
}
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
const Json* find(const Json& root, const Json& path) {
    const Json* at = &root;
    for (const auto& k : path.items()) {
        if (k.isNumber()) { const int i = k.integer(); if (!at->isArray() || i < 0 || size_t(i) >= at->size()) return nullptr; at = &(*at)[size_t(i)]; }
        else { if (!at->isObject() || !at->has(k.str())) return nullptr; at = &(*at)[k.str()]; }
    }
    return at;
}
bool put(Json& root, const Json& path, Json value) {
    Json* at = &root;
    for (const auto& k : path.items()) {
        if (k.isNumber()) { const int i = k.integer(); if (!at->isArray() || i < 0 || size_t(i) >= at->size()) return false; at = &at->at(size_t(i)); }
        else { at = at->find(k.str()); if (at == nullptr) return false; }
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

struct Move { // one number of the song that a parameter moves
    Json path, sub;         // (sub: inside a text of the song that is JSON itself, the Drone Lab's)
    std::vector<double> t;  // its value at even steps from 0 to 1
    double at(double x) const {
        const double p = std::clamp(x, 0., 1.) * double(t.size() - 1);
        const size_t i = std::min(size_t(p), t.size() - 2);
        return t[i] + (t[i + 1] - t[i]) * (p - double(i));
    }
    double where(double v) const {
        double best = 0, off = 1e300;
        for (size_t i = 0; i + 1 < t.size(); ++i) {
            const double a = t[i], b = t[i + 1], x = a == b ? 0 : std::clamp((v - a) / (b - a), 0., 1.), e = std::fabs(a + (b - a) * x - v);
            if (e < off - 1e-12) { off = e; best = (double(i) + x) / double(t.size() - 1); }
        }
        return best;
    }
};

struct Knob {
    juce::String name, unit;
    double lo = 0, hi = 1;
    int curve = 0; // 0 even, 1 by octaves, 2 by squares
    juce::StringArray names;
    std::vector<Move> moves;
    double real(double x) const { return curve == 1 ? lo * std::pow(hi / lo, x) : curve == 2 ? lo + (hi - lo) * x * x : lo + (hi - lo) * x; }
    double norm(double v) const {
        v = std::clamp(v, lo, hi);
        return curve == 1 ? std::log(v / lo) / std::log(hi / lo) : curve == 2 ? std::sqrt((v - lo) / (hi - lo)) : (v - lo) / (hi - lo);
    }
    juce::String text(double x) const {
        const double v = real(x);
        if (names.size() > 0) return names[std::clamp(int(std::lround(v - lo)), 0, names.size() - 1)];
        const double a = std::fabs(v);
        return juce::String(v, a >= 100 || hi - lo >= 100 && a < 0.05 ? 0 : a >= 10 ? 1 : a >= 1 || hi - lo > 20 ? 2 : 3);
    }
};

/** what this plug-in is, read once */
struct Product {
    juce::String id, name, kind;
    int width = 980, height = 640, root = 48;
    std::vector<Knob> knobs;
    juce::StringArray presets;
    std::vector<std::pair<const char*, size_t>> bank; // (a line of the bank each)
    Product() {
        int size = 0;
        const char* d = embedded("plugin.json", size);
        const Json j = Json::parse(std::string(d, size_t(size)));
        id = j["id"].str(); name = j["name"].str(); kind = j["kind"].str();
        width = j["size"][0].integer(width); height = j["size"][1].integer(height); root = j["root"].integer(root);
        for (const auto& p : j["params"].items()) {
            Knob k;
            k.name = juce::String::fromUTF8(p["name"].str().c_str()); k.unit = p["unit"].str(); k.lo = p["min"].num(0); k.hi = p["max"].num(1);
            k.curve = p["curve"].str() == "log" ? 1 : p["curve"].str() == "square" ? 2 : 0;
            for (const auto& n : p["names"].items()) k.names.add(juce::String::fromUTF8(n.str().c_str()));
            for (const auto& s : p["sets"].items()) {
                Move m { s["path"], s["sub"], {} };
                for (const auto& v : s["t"].items()) m.t.push_back(v.num());
                k.moves.push_back(std::move(m));
            }
            knobs.push_back(std::move(k));
        }
        for (const auto& n : j["presets"].items()) presets.add(juce::String::fromUTF8(n.str().c_str()));
        d = embedded("bank.txt", size);
        for (const char *p = d, *end = d + size; p < end;) { const char* q = std::find(p, end, '\n'); if (q > p) bank.push_back({ p, size_t(q - p) }); p = q + 1; }
    }
    bool west() const { return kind == "west"; }
    bool effect() const { return kind == "effect"; }
};
const Product& product() { static const Product p; return p; }
} // namespace

// =============================================================================== the processor
class ShellProcessor : public juce::AudioProcessor, private juce::Timer {
public:
    ShellProcessor() : AudioProcessor(product().effect() ? BusesProperties().withInput("Input", juce::AudioChannelSet::stereo(), true).withOutput("Output", juce::AudioChannelSet::stereo(), true)
                                                         : BusesProperties().withOutput("Output", juce::AudioChannelSet::stereo(), true)), is(product()) {
        const Json first = Json::parse(std::string(is.bank[0].first, is.bank[0].second));
        for (size_t i = 0; i < is.knobs.size(); ++i) {
            const Knob& k = is.knobs[i];
            auto range = juce::NormalisableRange<float>(0.f, 1.f, k.names.size() > 1 ? 1.f / float(k.names.size() - 1) : 0.f);
            auto* p = new juce::AudioParameterFloat(juce::ParameterID { "p" + juce::String(int(i)), 1 }, k.name, range, float(first["p"][i].num()),
                juce::AudioParameterFloatAttributes().withLabel(k.unit).withStringFromValueFunction([&k](float x, int) { return k.text(x); })
                    .withValueFromStringFunction([&k](const juce::String& s) { const int n = k.names.indexOf(s.trim(), true); return float(k.norm(n >= 0 ? k.lo + n : s.getDoubleValue())); }));
            params.push_back(p);
            addParameter(p);
        }
        done.assign(params.size(), 0.f); held.assign(params.size(), 0);
        if (is.west()) { west = std::make_unique<s88::WestDistributor>(); west->setPower(false); } else studio = std::make_unique<s88::Studio>();
        load(0);
        startTimerHz(60);
    }
    ~ShellProcessor() override { stopTimer(); }

    const juce::String getName() const override { return is.name; }
    bool acceptsMidi() const override { return !is.effect(); }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return is.kind == "drone" ? 12 : 6; }
    int getNumPrograms() override { return int(is.bank.size()); }
    int getCurrentProgram() override { return program.load(); }
    void setCurrentProgram(int i) override { // (a host asks for it from any thread, and again after a state is put back)
        if (i == program.load() || i < 0 || i >= getNumPrograms()) return;
        if (juce::MessageManager::existsAndIsCurrentThread() || isNonRealtime()) load(i); else wanted.store(i);
    }
    const juce::String getProgramName(int i) override { return is.presets[i]; }
    void changeProgramName(int, const juce::String&) override {}
    bool hasEditor() const override { return true; }
    juce::AudioProcessorEditor* createEditor() override;
    bool isBusesLayoutSupported(const BusesLayout& l) const override {
        const auto stereo = juce::AudioChannelSet::stereo(), mono = juce::AudioChannelSet::mono();
        return l.getMainOutputChannelSet() == stereo && (!is.effect() || l.getMainInputChannelSet() == stereo || l.getMainInputChannelSet() == mono);
    }

    void prepareToPlay(double rate, int block) override {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        input.setSize(2, std::max(64, block));
        if (west) { west->prepare(rate); return; }
        studio->prepare(rate, std::max(64, block));
        if (is.kind == "drums") studio->engine().hardAccent.store(112); // (a hard note is an accent, as in other drum plug-ins: how much, the ACCENT knob says)
        if (is.effect()) { // (the input is put into the first track, before its inserts)
            bool ok = false;
            studio->call("loopSet", Json::parse("[0,\"track\",0]"), ok);
            studio->call("loopSelect", Json::parse("[0]"), ok);
            studio->call("loopIo", Json::parse("[{\"monitor\":1}]"), ok);
        }
        studio->idle();
        setLatencySamples(studio->engine().latencySamples());
        if (holding.load()) { s88::Command c { s88::Command::NoteOn }; c.b = is.root; c.c = 100; studio->command(c); }
    }
    void releaseResources() override {}
    void reset() override { if (studio) studio->command({ s88::Command::AllOff }); }

    void processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) override {
        juce::ScopedNoDenormals noDenormals;
        const int n = buffer.getNumSamples();
        if (n == 0) return;
        if (isNonRealtime()) { if (const int w = wanted.exchange(-1); w >= 0) load(w); const std::lock_guard<std::recursive_mutex> lock(mu); follow(); if (studio) studio->idle(); }
        float *l = buffer.getWritePointer(0), *r = buffer.getWritePointer(1);
        if (west) {
            for (size_t i = 0; i < params.size(); ++i) if (const float v = params[i]->get(); std::fabs(v - done[i]) > 1e-6f) { done[i] = v; west->setParam(int(i), v); }
            for (const auto m : midi) if (m.numBytes > 2 && (m.data[0] & 0xF0) == 0x90 && m.data[2] > 0) { west->setPower(true); west->noteOn(m.data[1], float(m.data[2]) / 127.f); }
                else if (m.numBytes > 2 && (m.data[0] & 0xF0) == 0xB0 && (m.data[1] == 120 || m.data[1] == 123)) west->setPower(false); // (it plays on by itself from a first note: all notes off, as a host sends when it stops, stops it)
            west->process(l, r, n);
            meter(l, r, n);
            return;
        }
        auto& e = studio->engine();
        bool clock = false;
        if (auto* head = getPlayHead())
            if (const auto pos = head->getPosition()) if (const auto bpm = pos->getBpm(); bpm && *bpm > 0) { const auto ppq = pos->getPpqPosition(); e.setHostClock(pos->getIsPlaying(), *bpm, ppq ? *ppq * 4 : 0); clock = true; }
        if (!clock) e.clearHostClock();
        int nm = 0;
        for (const auto m : midi) if (nm < int(events.size()) && m.numBytes > 1 && m.data[0] >= 0x80 && m.data[0] < 0xF0)
            events[size_t(nm++)] = { m.samplePosition, uint8_t(m.data[0] & 0xF0), m.data[1], m.numBytes > 2 ? m.data[2] : uint8_t(0) }; // (every channel plays the one track)
        if (is.effect() && input.getNumSamples() >= n) {
            input.copyFrom(0, 0, buffer, 0, 0, n);
            input.copyFrom(1, 0, buffer, getMainBusNumInputChannels() > 1 ? 1 : 0, 0, n);
            e.setInput(input.getReadPointer(0), input.getReadPointer(1));
        }
        e.process(l, r, nullptr, n, events.data(), nm);
        meter(l, r, n);
    }

    // ---------------------------------------------------------------- the song and its knobs
    /** a preset of the bank, whole */
    void load(int i) {
        {
            const std::lock_guard<std::recursive_mutex> lock(mu);
            const Json j = Json::parse(std::string(is.bank[size_t(i)].first, is.bank[size_t(i)].second));
            const bool on = playing(); // (another preset while it plays: it plays on)
            take(j["song"], j["doc"]);
            if (on) west->setPower(true);
            for (size_t k = 0; k < params.size(); ++k) stand(k, float(j["p"][k].num()));
            program.store(i);
            ++changes;
        }
        updateHostDisplay(ChangeDetails().withProgramChanged(true));
    }
    /** what the page changed, put in the song; and the knobs it moved, brought to where they stand now */
    void edit(const Json& edits) {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (!studio || !studio->setValues(edits)) return;
        for (const auto& e : edits.items()) for (size_t k = 0; k < params.size(); ++k) {
            const Move& m = is.knobs[k].moves[0];
            if (restOf(e[0], m.path) < 0) continue;
            Json rest = Json::array(); for (size_t i = e[0].size(); i < m.path.size(); ++i) rest.push(m.path[i]);
            const Json* v = find(e[1], rest);
            Json text; if (v != nullptr && m.sub.isArray()) { text = Json::parse(v->str()); v = find(text, m.sub); }
            if (v != nullptr && v->isNumber()) hand(k, float(m.where(v->num())));
        }
    }
    void setSong(const std::string& song) { const std::lock_guard<std::recursive_mutex> lock(mu); if (studio) studio->setSong(song); }
    bool playing() const { return west && Json::parse(west->telemetryJson())["power"].num() != 0; }
    void setWest(const std::string& state) {
        west->loadStateJson(state);
        for (size_t k = 0; k < params.size(); ++k) hand(k, west->getParam(int(k)));
    }
    /** a knob turned on the page: the host is told a hand is on it, until it has been still for a moment */
    void turn(size_t k, float v) { if (k < params.size()) { touch(k); params[k]->setValueNotifyingHost(v); } }

    void getStateInformation(juce::MemoryBlock& dest) override {
        const std::lock_guard<std::recursive_mutex> lock(mu);
        if (!west) follow();
        juce::ValueTree s("stellate");
        s.setProperty("id", is.id, nullptr);
        s.setProperty("program", program.load(), nullptr);
        s.setProperty("song", juce::String::fromUTF8((west ? west->stateJson() : studio->songJson(false)).c_str()), nullptr);
        s.setProperty("doc", juce::String::fromUTF8(doc.c_str()), nullptr);
        s.setProperty("hold", holding.load(), nullptr);
        s.setProperty("width", width, nullptr);
        for (size_t k = 0; k < params.size(); ++k) s.setProperty("p" + juce::String(int(k)), double(params[k]->get()), nullptr);
        juce::MemoryOutputStream os(dest, false);
        s.writeToStream(os);
    }
    void setStateInformation(const void* data, int size) override {
        const auto s = juce::ValueTree::readFromData(data, size_t(size));
        if (!s.hasType("stellate") || s["id"].toString() != is.id) return;
        {
            const std::lock_guard<std::recursive_mutex> lock(mu);
            const std::string song = s["song"].toString().toStdString();
            if (west) west->loadStateJson(song); else studio->setSong(song);
            doc = s["doc"].toString().toStdString();
            for (size_t k = 0; k < params.size(); ++k) if (const auto id = "p" + juce::String(int(k)); s.hasProperty(id)) stand(k, float(double(s[id])));
            program.store(std::clamp(int(s["program"]), 0, getNumPrograms() - 1));
            wanted.store(-1);
            width = int(s["width"]);
            ++changes;
        }
        hold(bool(s["hold"]));
    }

    // ---------------------------------------------------------------- the page's
    void note(int key, int velocity) {
        if (west) { if (velocity > 0) { west->setPower(true); west->noteOn(key, float(velocity) / 127.f); } return; }
        const bool drums = is.kind == "drums"; // (a drum's key counts from 36, as a MIDI note's does)
        s88::Command c { velocity > 0 ? drums ? s88::Command::LiveNoteOn : s88::Command::NoteOn : drums ? s88::Command::LiveNoteOff : s88::Command::NoteOff };
        c.b = key; c.c = velocity > 0 ? velocity : 64;
        studio->command(c);
    }
    /** the drone's own note, held with no key down */
    void hold(bool on) { if (is.kind != "drone" || holding.exchange(on) == on) return; note(is.root, on ? 100 : 0); }
    std::string docText() { const std::lock_guard<std::recursive_mutex> lock(mu); return doc; }
    void setDoc(std::string d) { const std::lock_guard<std::recursive_mutex> lock(mu); doc = std::move(d); }
    std::string songText() { const std::lock_guard<std::recursive_mutex> lock(mu); return west ? west->stateJson() : studio->songJson(false); }
    std::string status() { const std::lock_guard<std::recursive_mutex> lock(mu); return studio ? studio->statusJson(false) : std::string("null"); }

    const Product& is;
    std::unique_ptr<s88::WestDistributor> west;
    std::unique_ptr<s88::Studio> studio;
    std::vector<juce::AudioParameterFloat*> params;
    std::atomic<int> program { 0 }, changes { 0 };
    std::atomic<bool> holding { false };
    std::atomic<float> loud { 0 };
    int width = 0; // (of the window, as it was last left; 0: as it comes)
    // the last of what was heard, for the page to draw
    static constexpr int SCOPE = 32768;
    std::array<std::array<float, SCOPE>, 2> heard {};
    std::atomic<uint32_t> heardAt { 0 };

private:
    void take(const Json& song, const Json& d) {
        if (west) west->loadStateJson(song.dump()); else studio->setSong(song);
        doc = d.isNull() ? std::string() : d.dump();
    }
    /** a knob put where the song has it already */
    void stand(size_t k, float v) { params[k]->setValueNotifyingHost(v); done[k] = params[k]->get(); }
    void touch(size_t k) { if (held[k] == 0) params[k]->beginChangeGesture(); held[k] = 20; }
    void hand(size_t k, float v) { if (std::fabs(params[k]->get() - v) < 1e-5f) { done[k] = params[k]->get(); return; } touch(k); stand(k, v); }
    /** the knobs a host has moved, put in the song (with the lock held) */
    void follow() {
        if (!studio) return;
        Json edits = Json::array();
        std::vector<std::pair<const Json*, Json>> texts;
        for (size_t k = 0; k < params.size(); ++k) {
            const float v = params[k]->get();
            if (std::fabs(v - done[k]) < 1e-6f) continue;
            done[k] = v;
            for (const Move& m : is.knobs[k].moves) {
                if (!m.sub.isArray()) { Json e = Json::array(); e.push(m.path); e.push(m.at(v)); edits.push(std::move(e)); continue; }
                Json* text = nullptr;
                for (auto& t : texts) if (restOf(*t.first, m.path) == 0) text = &t.second;
                if (text == nullptr) { const Json song = Json::parse(studio->songJson(false)); const Json* at = find(song, m.path); if (at == nullptr) continue; texts.push_back({ &m.path, Json::parse(at->str()) }); text = &texts.back().second; }
                put(*text, m.sub, m.at(v));
            }
        }
        for (auto& t : texts) { Json e = Json::array(); e.push(*t.first); e.push(t.second.dump()); edits.push(std::move(e)); }
        if (edits.size() > 0) studio->setValues(edits);
    }
    void timerCallback() override {
        if (const int w = wanted.exchange(-1); w >= 0) load(w);
        for (size_t k = 0; k < held.size(); ++k) if (held[k] > 0 && --held[k] == 0) params[k]->endChangeGesture();
        if (!studio) return;
        const std::lock_guard<std::recursive_mutex> lock(mu);
        follow();
        studio->idle();
        if (const int late = studio->engine().latencySamples(); late != getLatencySamples()) setLatencySamples(late);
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
    std::vector<float> done;  // where each knob stood when the song last had it
    std::vector<int> held;    // how many ticks more a hand is taken to be on it
    std::atomic<int> wanted { -1 };
    std::array<s88::MidiEvent, 512> events {};
    juce::AudioBuffer<float> input;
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
        if (cmd == "look") { // (30 times a second)
            auto* o = new juce::DynamicObject();
            o->setProperty("p", stands()); o->setProperty("program", proc.program.load()); o->setProperty("changes", proc.changes.load());
            o->setProperty("loud", double(proc.loud.load())); o->setProperty("hold", proc.holding.load());
            return juce::var(o);
        }
        if (cmd == "open") {
            auto* o = new juce::DynamicObject();
            o->setProperty("song", utf8(proc.songText())); o->setProperty("doc", utf8(proc.docText()));
            o->setProperty("changes", proc.changes.load()); o->setProperty("p", stands()); o->setProperty("program", proc.program.load());
            return juce::var(o);
        }
        if (cmd == "turn") { proc.turn(size_t(num(1, 0)), float(num(2, 0))); return true; }
        if (cmd == "preset") { proc.load(std::clamp(int(num(1, 0)), 0, proc.getNumPrograms() - 1)); return true; }
        if (cmd == "edit") { proc.edit(Json::parse(text(1))); return true; }
        if (cmd == "song") { proc.setSong(text(1)); return true; }
        if (cmd == "doc") { proc.setDoc(text(1)); return true; }
        if (cmd == "note") { proc.note(int(num(1, 60)), int(num(2, 0))); return true; }
        if (cmd == "hold") { proc.hold(num(1, 0) != 0); return true; }
        if (cmd == "status") return utf8(proc.status());
        if (cmd == "heard") { // (the last N samples of each side, as bytes)
            const int n = std::clamp(int(num(1, 1024)), 64, ShellProcessor::SCOPE / 2), side = std::clamp(int(num(2, 0)), 0, 2); // (2: the two together)
            const uint32_t end = proc.heardAt.load(std::memory_order_acquire);
            juce::MemoryBlock b(size_t(n) * 2);
            for (int i = 0; i < n; ++i) { const size_t at = (end - uint32_t(n - i)) % ShellProcessor::SCOPE; const float x = side == 2 ? (proc.heard[0][at] + proc.heard[1][at]) * 0.5f : proc.heard[size_t(side)][at]; const auto v = int16_t(std::clamp(x, -1.f, 1.f) * 32767.f); std::memcpy(static_cast<char*>(b.getData()) + i * 2, &v, 2); }
            return juce::Base64::toBase64(b.getData(), b.getSize());
        }
        if (proc.west) { // (the paper page's own words: ui/west-distributor.js)
            if (cmd == "wdGetState") return utf8(proc.west->stateJson());
            if (cmd == "wdSetState") { const bool on = proc.playing(); proc.setWest(text(1)); proc.west->setPower(on); return true; } // (the page's copy may be older than the last note: whether it plays is asked for by itself)
            if (cmd == "wdPower") { proc.west->setPower(num(1, 0) != 0); return true; }
            if (cmd == "wdStrike") { proc.west->setPower(true); proc.west->strikeChannel(int(num(1, 0)), int(num(2, -1))); return true; }
            if (cmd == "wdNote") { proc.west->setPower(true); proc.west->noteOn(int(num(1, 48)), float(num(2, 0.85))); return true; }
            if (cmd == "wdTelemetry") return utf8(proc.west->telemetryJson());
        }
        return {};
    }

    ShellProcessor& proc;
    juce::WebBrowserComponent web;
};

juce::AudioProcessorEditor* ShellProcessor::createEditor() { return new ShellEditor(*this); }
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new ShellProcessor(); }
