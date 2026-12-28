// A hosted plug-in as the engine sees it (docs/PLUGIN-HOSTING.md): what a slot is, what it is given each block, and what
// is heard when the plug-in is not there, stops answering or dies. Nothing here knows how a plug-in is hosted: that is
// src/host/, which only the Mac app has. The engine alone has this.
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <memory>
#include <string>
#include <utility>
#include <vector>

namespace s88 {

enum class PluginFormat : uint8_t {
    None = 0,
    CLAP,
    VST3,
    AU,
};

enum class PluginState : uint8_t {
    Empty = 0,
    Live,
    Crashed,
    Loading,
    Missing,
};

constexpr int kMaxPluginMacros = 8;
constexpr int maxPluginSlots = 4; // a track's (song.tracks[t].extPlugins)
constexpr int maxPluginLanes = 64; // a song has no more lanes than that

inline const char* pluginFormatName(PluginFormat f) {
    switch (f) {
    case PluginFormat::CLAP: return "CLAP";
    case PluginFormat::VST3: return "VST3";
    case PluginFormat::AU:   return "AU";
    default:                 return "NONE";
    }
}

inline PluginFormat pluginFormatFrom(const std::string& s) {
    if (s == "CLAP" || s == "clap") return PluginFormat::CLAP;
    if (s == "VST3" || s == "vst3") return PluginFormat::VST3;
    if (s == "AU" || s == "au" || s == "AudioUnit") return PluginFormat::AU;
    return PluginFormat::None;
}

inline const char* pluginStateName(PluginState st) {
    switch (st) {
    case PluginState::Live:    return "Live";
    case PluginState::Crashed: return "Crashed";
    case PluginState::Loading: return "Loading";
    case PluginState::Missing: return "Missing";
    default:                   return "Empty";
    }
}

struct PluginParamDesc {
    uint32_t id = 0;
    std::string name;
    float minVal = 0.f;
    float maxVal = 1.f;
    float defVal = 0.f;
    float value = 0.f;
    std::string unit;
    std::string text;        // where it is, as the plug-in says it: "-6.0", "Saw"
    int steps = 0;           // how many places it has (0: it goes smoothly)
    bool automatable = true;
};

struct ExternalMidiMsg {
    int32_t offset = 0; // the frame it falls on, counted from the start of the whole block (ExternalBlock::base)
    uint8_t status = 0;
    uint8_t d1 = 0;
    uint8_t d2 = 0;
    uint8_t pad = 0;
};

// A parameter moved: its id is the maker's own (VST3's ParamID, an Audio Unit's AudioUnitParameterID), never a place in a list
struct ExternalParamEvent {
    int32_t offset = 0; // as ExternalMidiMsg's
    uint32_t id = 0;
    float value = 0.f;  // 0..1
};

// Where the song is at the block's first frame. A song is always in 4/4
struct ExternalTransport {
    double bpm = 120.0;
    double ppq = 0.0;       // quarter notes from the song's first bar
    double barPpq = 0.0;    // where this bar began
    double loopFrom = 0.0, loopTo = 0.0;
    int64_t samplePos = 0;  // frames from the song's first bar: it goes on without a gap until the song jumps
    uint8_t playing = 0, looping = 0;
    uint8_t num = 4, den = 4;
};

// What a slot is given for one block. The audio thread owns all of it, and none of it outlives the call
struct ExternalBlock {
    const float* in[4] = {}; // the track, left and right; then the side chain, left and right (null: there is none)
    float* out[2] = {};
    int frames = 0;
    int base = 0;            // this block's first frame, in the frames its events are counted in (a loop's end cuts a block in two)
    const ExternalMidiMsg* midi = nullptr;
    int numMidi = 0;
    const ExternalParamEvent* params = nullptr;
    int numParams = 0;
    ExternalTransport at;
    bool hush = false;       // let go of every note and forget what rings, before this block
};

// a clock for how long a plug-in takes: nanoseconds, from no particular time
inline int64_t externalNow() {
    return std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count();
}

// A macro's parameter, and how far the macro moves it
struct PluginMacroMap {
    bool on = false;
    uint32_t id = 0;
    float lo = 0.f, hi = 1.f;

    float at(float macro) const { return lo + (hi - lo) * macro; } // the parameter, for the macro
    float of(float value) const { // and back: the macro as near as it can say it. -1: it turns nothing, so any place will do
        return lo == hi ? -1.f : std::clamp((value - lo) / (hi - lo), 0.f, 1.f);
    }
    bool same(const PluginMacroMap& m) const { return on == m.on && (!on || (id == m.id && lo == m.lo && hi == m.hi)); }
};

// A slot as the song has it (Model.cpp reads it), and as a host makes a plug-in from it
struct PluginSlotSpec {
    int slot = 0;                // 0..maxPluginSlots - 1: a track's effects run in this order
    int key = -1, keyPad = -1;   // the side chain: another track, or one drum of it (InsertSlot's)
    std::string pluginId;
    std::string name;
    std::string vendor;
    std::string bundlePath;
    PluginFormat format = PluginFormat::None;
    bool isInstrument = false;
    bool bypass = false;
    int reportedLatencySamples = 0;
    std::array<float, kMaxPluginMacros> macros { 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f, 0.5f };
    std::array<std::string, kMaxPluginMacros> macroNames;
    std::array<PluginMacroMap, kMaxPluginMacros> macroMap;
    std::string stateRef;        // its state, by what it is: "sha256:..." (src/host/StateStore.h has the bytes)
    std::vector<std::pair<uint32_t, float>> params; // and what was set by hand since that state, by id
    std::vector<uint8_t> stateBlob; // (a host's: the bytes themselves)
    // Auto-Freeze fallback: media ID of the pre-rendered stem for Web/WASM or missing-plugin playback.
    PluginState state = PluginState::Empty;
    std::string lastError;

    bool empty() const { return pluginId.empty() && name.empty(); }
};

// What happens in a plug-in's own window, for the page: a setting that a hand is on (Learn), a key the plug-in had no use
// for ("space", "undo", "redo"), and whether it is open
struct PluginWindowNews {
    enum What { Opened, Closed, Moved, Key } what = Opened;
    uint32_t id = 0;
    float value = 0.f;
    std::string text; // Moved: how it reads; Key: which
};

// A hosted plug-in while it runs. One that fails is never mended in place: another is made and takes its slot
// (Engine::setExternalSlot), so the audio thread never meets one that is half torn down.
class ExternalPluginInstance {
public:
    ExternalPluginInstance() { static std::atomic<uint64_t> made { 0 }; serial = ++made; }
    virtual ~ExternalPluginInstance() = default;
    uint64_t serial = 0; // no two alike (an address may be: another has it once this one is gone)
    virtual const PluginSlotSpec& spec() const = 0;
    virtual void prepare(double sampleRate, int maxBlock) = 0;
    virtual void reset() = 0;

    // The audio thread's, in two halves, so that several plug-ins may work at once: begin hands the block over, finish has
    // back what there is by now, which may be an earlier block's: latencySamples() says how much earlier. Neither locks,
    // allocates or waits, but for a render's (setOffline). False: nothing came of it, and out says nothing
    virtual void begin(const ExternalBlock&) {}
    virtual bool finish(const ExternalBlock& b) = 0;
    bool process(const ExternalBlock& b) { begin(b); return finish(b); }

    virtual int latencySamples() const = 0; // (any thread)
    virtual PluginState health() const { return PluginState::Live; } // (any thread)

    // the message thread's
    virtual void hold() {} // it is about to be prepared anew: silent from now until it is
    virtual void pause(bool) {} // it is given nothing to play between the two, and has what it missed told after (they nest)
    virtual void setOffline(bool) {} // a render that may take as long as it likes
    virtual void giveUp() {}         // (any thread) whoever waits for it waits no more, and it is of no use from now on
    virtual std::string trouble() const { return {}; } // why it is not Live, in words
    virtual bool setParam(uint32_t id, float normalized01) = 0;
    virtual float getParam(uint32_t id) const = 0;
    virtual bool getState(std::vector<uint8_t>& out) const = 0;
    virtual bool setState(const std::vector<uint8_t>& data) = 0;
    virtual bool keeps() const { return true; } // it has something to say of what it is set to: a few have not, ever
    virtual bool touched() { return false; } // what it would save was changed by its own window since this was last asked
    virtual bool unlaid() { return false; }  // it has other channels than it was prepared with: it is silent until it is again
    virtual bool tellNow() { return true; } // what its own window did and nobody has been told of yet is told before this returns
    virtual std::vector<PluginParamDesc> parameters() const { return {}; }
    virtual std::string textOf(uint32_t) const { return {}; } // PluginParamDesc's text, for one
    // its maker's own window. title: whose it is. unseen: a test's, which nobody wants on his screen. False: why says why not
    virtual bool openWindow(const std::string& /*title*/, bool /*unseen*/, std::string& why) { why = "It has no window of its own"; return false; }
    virtual void closeWindow() {}
    std::function<void(const PluginWindowNews&)> onWindow; // from whatever thread; set before there is one
};

// One slot: the plug-in, what plays when it cannot, and the way from one to the other without a click. The message thread
// makes it whole and gives it to the engine; from then on only the audio thread's own part of it changes.
struct ExternalHostSlot {
    ExternalHostSlot() { static std::atomic<uint64_t> made { 0 }; serial = ++made; }
    uint64_t serial = 0; // no two alike
    std::shared_ptr<ExternalPluginInstance> live;
    PluginSlotSpec spec;

    // Where each of its parameters stands when no line of automation moves it: what a line gives back when it ends. Whoever
    // opened the plug-in asks it, and keeps this right; the first time is before the engine has the slot. Any thread reads it
    void know(const std::vector<PluginParamDesc>& list) {
        std::vector<std::pair<uint32_t, float>> all;
        for (const auto& p : list) all.emplace_back(p.id, p.value);
        std::sort(all.begin(), all.end());
        rests = std::make_unique<Rest[]>(all.size());
        nRests = int(all.size());
        for (int i = 0; i < nRests; ++i) { rests[size_t(i)].id = all[size_t(i)].first; rests[size_t(i)].value = all[size_t(i)].second; }
    }
    void rest(uint32_t id, float value) { if (Rest* const r = find(id)) r->value.store(value, std::memory_order_relaxed); }
    float restOf(uint32_t id, float otherwise) const { const Rest* const r = find(id); return r != nullptr ? r->value.load(std::memory_order_relaxed) : otherwise; }

    PluginState currentState() const {
        return live ? live->health() : spec.empty() ? PluginState::Empty
            : spec.state == PluginState::Crashed || spec.state == PluginState::Loading ? spec.state : PluginState::Missing;
    }

    // how late it makes the track now: only a plug-in that is heard does
    int latency(bool on) const {
        return on && currentState() == PluginState::Live ? lateNow.load(std::memory_order_relaxed) : 0;
    }
    // At a block's start, on the audio thread: it is as late as it says now for all of the block, whoever asks
    void look() {
        const int l = live ? std::clamp(live->latencySamples(), 0, 1 << 20) : 0;
        if (l != lateNow.exchange(l, std::memory_order_relaxed)) moves.fetch_add(1, std::memory_order_relaxed);
    }
    int lateMoves() const { return moves.load(std::memory_order_relaxed); } // how often that was another than before
    bool spoiled() const { return bad.load(std::memory_order_relaxed); }    // what came out of it was once no number: a render is worth nothing then

    // It was given a state, so what the song's lines had told it is gone (any thread; the audio thread looks at how often)
    void restated() { stated.fetch_add(1, std::memory_order_release); }
    uint32_t states() const { return stated.load(std::memory_order_acquire); }

    // ---- the audio thread. on: not bypassed. begin and finish as the instance's; finish leaves in out what is heard
    void begin(const ExternalBlock& b, bool on) {
        ran = currentState() == PluginState::Live && (on || was == Heard::Plugin || (fade > 0 && from == Heard::Plugin));
        if (ran) live->begin(b);
    }
    bool running() const { return ran; } // since the last begin
    // true when the plug-in is what is heard
    bool finish(const ExternalBlock& b, bool on) {
        bool came = ran && live->finish(b);
        if (came && !finite(b)) { came = false; bad.store(true, std::memory_order_relaxed); }
        const PluginState st = currentState();
        const Heard now = !on ? resting() : came ? Heard::Plugin
            : st == PluginState::Live || st == PluginState::Crashed ? Heard::Nothing : resting();
        if (!begun) { begun = true; was = resting(); }
        if (now != was) { from = was; was = now; fade = FADE; }
        const auto sound = [&](Heard h, int c, int i) -> float {
            switch (h) {
            case Heard::Plugin: return came ? b.out[c][i] : last[c];
            case Heard::Dry: return b.in[c] != nullptr ? b.in[c][i] : 0.f;
            default: return 0.f;
            }
        };
        for (int i = 0; i < b.frames; ++i) {
            const float g = fade > 0 ? 1.f - float(fade) / float(FADE) : 1.f;
            for (int c = 0; c < 2; ++c) {
                const float x = sound(was, c, i);
                if (came) last[c] = b.out[c][i]; // (what a plug-in that then says nothing fades from)
                b.out[c][i] = fade > 0 ? sound(from, c, i) * (1.f - g) + x * g : x;
            }
            if (fade > 0) --fade;
        }
        return was == Heard::Plugin;
    }

private:
    struct Rest { uint32_t id = 0; std::atomic<float> value { 0.f }; };
    std::unique_ptr<Rest[]> rests; // by id
    std::atomic<int> lateNow { 0 }, moves { 0 };
    std::atomic<uint32_t> stated { 0 };
    std::atomic<bool> bad { false };
    int nRests = 0;
    Rest* find(uint32_t id) const {
        Rest* const end = rests.get() + nRests;
        Rest* const r = std::lower_bound(rests.get(), end, id, [](const Rest& x, uint32_t i) { return x.id < i; });
        return r != end && r->id == id ? r : nullptr;
    }
    enum class Heard : uint8_t { Nothing, Dry, Plugin };
    static constexpr int FADE = 64; // samples from one to the next
    Heard was = Heard::Nothing, from = Heard::Nothing;
    int fade = 0;
    float last[2] = {};
    bool ran = false, begun = false;

    // an effect that is not there lets the track through; an instrument that is not there is silent
    Heard resting() const { return spec.isInstrument ? Heard::Nothing : Heard::Dry; }
    static bool finite(const ExternalBlock& b) { // (x * 0 is 0, or not a number)
        float s = 0.f;
        for (const float* x : b.out) for (int i = 0; i < b.frames; ++i) s += x[i] * 0.f;
        return s == 0.f;
    }
};

} // namespace s88
