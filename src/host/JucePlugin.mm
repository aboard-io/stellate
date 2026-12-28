#include "JucePlugin.h"
#include "PluginWindow.h"
#import <AudioToolbox/AudioToolbox.h>
#import <Foundation/Foundation.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include <cstdio>
#include <thread>

namespace s88::host {
namespace {

juce::AudioPluginFormatManager& formats() {
    static auto* const m = [] { auto* f = new juce::AudioPluginFormatManager(); juce::addDefaultFormatsToManager(*f); return f; }();
    return *m;
}

// ---- ids. An Audio Unit's is its three codes; a VST3's is JUCE's number for its class, which is the same everywhere
juce::String four(OSType t) { return juce::String::fromUTF8(std::array<char, 4> { char(t >> 24), char(t >> 16), char(t >> 8), char(t) }.data(), 4); }
OSType four(NSString* t) { OSType v = 0; for (NSUInteger i = 0; i < 4; ++i) v = v << 8 | (i < t.length ? OSType([t characterAtIndex:i] & 0xFF) : ' '); return v; }
bool codes(const juce::String& id, AudioComponentDescription& d) {
    const auto p = juce::StringArray::fromTokens(id, ",", "");
    if (p.size() != 3) return false;
    for (const auto& s : p) if (s.length() != 4) return false;
    d = { four(@(p[0].toRawUTF8())), four(@(p[1].toRawUTF8())), four(@(p[2].toRawUTF8())), 0, 0 };
    return true;
}
juce::String identifier(const juce::String& codes) { return "AudioUnit:Effects/" + codes; } // (JUCE reads only what is after the slash)

// An Audio Unit that is not installed, from its bundle: this process alone knows it from then on. Its id, or nothing
juce::String registered(const juce::String& path) {
    NSBundle* const b = [NSBundle bundleWithPath:@(path.toRawUTF8())];
    NSDictionary* const c = [b.infoDictionary[@"AudioComponents"] firstObject];
    if (c == nil) return {};
    const AudioComponentDescription d { four((NSString*) c[@"type"]), four((NSString*) c[@"subtype"]), four((NSString*) c[@"manufacturer"]), 0, 0 };
    const auto id = four(d.componentType) + "," + four(d.componentSubType) + "," + four(d.componentManufacturer);
    if (AudioComponentFindNext(nullptr, &d) != nullptr) return id;
    if (![b load]) return {};
    CFBundleRef cf = CFBundleCreate(nullptr, (__bridge CFURLRef) b.bundleURL);
    auto* const make = cf == nullptr ? nullptr : reinterpret_cast<AudioComponentFactoryFunction>(CFBundleGetFunctionPointerForName(cf, (__bridge CFStringRef) c[@"factoryFunction"]));
    if (cf != nullptr) CFRelease(cf);
    if (make == nullptr) return {};
    AudioComponentRegister(&d, (__bridge CFStringRef) c[@"name"], UInt32([c[@"version"] unsignedIntValue]), make);
    return id;
}

PluginSlotSpec specOf(const juce::PluginDescription& d, const std::string& path) {
    PluginSlotSpec s;
    const bool au = d.pluginFormatName == "AudioUnit";
    s.format = au ? PluginFormat::AU : PluginFormat::VST3;
    s.pluginId = (au ? d.fileOrIdentifier.fromLastOccurrenceOf("/", false, false) : "vst3-" + juce::String::toHexString(d.uniqueId)).toStdString();
    s.name = d.name.toStdString();
    s.vendor = d.manufacturerName.toStdString();
    s.bundlePath = au && !juce::String(path).endsWith(".component") ? std::string() : path;
    s.isInstrument = d.isInstrument;
    return s;
}

// ================================================================
class JucePlugin final : public ExternalPluginInstance, private juce::AudioPlayHead, private juce::AudioProcessorListener {
public:
    explicit JucePlugin(std::unique_ptr<juce::AudioPluginInstance> x, const std::string& path) : p(std::move(x)) {
        juce::PluginDescription d;
        p->fillInPluginDescription(d);
        info = specOf(d, path);
        info.state = PluginState::Live;
        for (auto* q : p->getParameters())
            if (auto* h = dynamic_cast<juce::HostedAudioProcessorParameter*>(q)) byId[uint32_t(h->getParameterID().getLargeIntValue())] = q;
        p->setPlayHead(this);
        p->addListener(this);
    }
    ~JucePlugin() override {
        window.reset(); // (before what it is the window of)
        p->removeListener(this);
        p->setPlayHead(nullptr);
        p->releaseResources();
    }
    const PluginSlotSpec& spec() const override { return info; }

    void prepare(double sr, int max) override {
        rate = sr;
        p->releaseResources();
        p->setNonRealtime(offline);
        lay();
        p->setRateAndBufferSizeDetails(sr, max);
        p->prepareToPlay(sr, max);
        told = externalNow();
        if (auto* au = p->getAudioUnitClient()) { // (JUCE does not tell an Audio Unit)
            const UInt32 yes = offline ? 1 : 0;
            AudioUnitSetProperty(au->getAudioUnitHandle(), kAudioUnitProperty_OfflineRender, kAudioUnitScope_Global, 0, &yes, sizeof yes);
        }
        sound.setSize(std::max({ 2, p->getTotalNumInputChannels(), p->getTotalNumOutputChannels() }), max);
        midi.ensureSize(16384);
        laidIn = p->getTotalNumInputChannels();
        laidOut = p->getTotalNumOutputChannels();
    }
    void setOffline(bool yes) override { offline = yes; } // (heard when it is next prepared)
    void reset() override { p->reset(); }

    // JUCE gives a plug-in its parameters at a block's start and nowhere else, so a block in which one moves is run in parts:
    // cut at every 32nd sample at the finest
    bool finish(const ExternalBlock& b) override {
        const juce::ScopedNoDenormals quiet;
        if (b.numParams > 0) wrote = externalNow();
        midi.clear();
        if (b.hush) {
            for (int c = 1; c <= 16; ++c) { midi.addEvent(juce::MidiMessage::allSoundOff(c), 0); midi.addEvent(juce::MidiMessage::allNotesOff(c), 0); }
            p->reset();
        }
        int m = 0, q = 0;
        bool well = true;
        for (int from = 0; from < b.frames;) {
            for (; q < b.numParams && (b.params[q].offset & ~31) <= from; ++q)
                if (const auto it = byId.find(b.params[q].id); it != byId.end()) it->second->setValue(b.params[q].value);
            const int to = q < b.numParams ? std::min(b.frames, b.params[q].offset & ~31) : b.frames;
            for (; m < b.numMidi && b.midi[m].offset - b.base < to; ++m) {
                const auto& e = b.midi[m];
                const int size = juce::MidiMessage::getMessageLengthFromFirstByte(e.status);
                const juce::uint8 bytes[] { e.status, e.d1, e.d2 };
                midi.addEvent(bytes, size, std::max(0, e.offset - b.base - from));
            }
            well = run(b, from, to - from) && well;
            midi.clear();
            from = to;
        }
        return well;
    }

    int latencySamples() const override { return p->getLatencySamples(); }
    bool setParam(uint32_t id, float v) override {
        const auto it = byId.find(id);
        if (it == byId.end()) return false;
        // Not from this thread, the message one: JUCE would tell a VST3's controller at once, and after that whatever the
        // audio thread had set just before and was still in its queue. From any other the last word is the last
        std::thread([&] { it->second->setValue(v); }).join();
        wrote = externalNow();
        return true;
    }
    float getParam(uint32_t id) const override { const auto it = byId.find(id); return it != byId.end() ? it->second->getValue() : 0.f; }
    std::vector<PluginParamDesc> parameters() const override {
        std::vector<PluginParamDesc> list;
        for (auto* x : p->getParameters()) {
            auto* const h = dynamic_cast<juce::HostedAudioProcessorParameter*>(x);
            if (h == nullptr) continue;
            PluginParamDesc d;
            d.id = uint32_t(h->getParameterID().getLargeIntValue());
            d.name = x->getName(64).toStdString();
            if (isController(d.name)) continue;
            d.unit = x->getLabel().toStdString();
            d.defVal = x->getDefaultValue();
            d.value = x->getValue();
            d.text = x->getCurrentValueAsText().toStdString();
            d.steps = x->isDiscrete() ? x->getNumSteps() : 0;
            d.automatable = x->isAutomatable();
            list.push_back(std::move(d));
        }
        return list;
    }
    bool getState(std::vector<uint8_t>& out) const override {
        juce::MemoryBlock m;
        p->getStateInformation(m);
        const auto* const at = static_cast<const uint8_t*>(m.getData());
        out.assign(at, at + m.getSize());
        return !out.empty();
    }
    bool setState(const std::vector<uint8_t>& data) override {
        if (data.empty()) return false;
        told = externalNow();
        p->setStateInformation(data.data(), int(data.size()));
        told = externalNow();
        return true;
    }
    bool unlaid() override { return relay.exchange(false); }
    bool touched() override { return moved.exchange(false); }
    std::string textOf(uint32_t id) const override { const auto it = byId.find(id); return it != byId.end() ? it->second->getCurrentValueAsText().toStdString() : std::string(); }

    bool openWindow(const std::string& title, bool unseen, std::string& why) override {
        if (window != nullptr) { window->front(); return true; }
        hand = -1;
        window = PluginWindow::open(*p, { title, unseen }, {
            [this] { juce::MessageManager::callAsync([this] { closeWindow(); }); }, // (we go with the process, and not before)
            [this](const std::string& k) { if (onWindow) onWindow({ PluginWindowNews::Key, 0, 0.f, k }); },
            [this] { tellHand(); },
        }, why);
        if (window != nullptr && onWindow) onWindow({ PluginWindowNews::Opened, 0, 0.f, {} });
        return window != nullptr;
    }
    void closeWindow() override {
        if (window == nullptr) return;
        window.reset();
        if (onWindow) onWindow({ PluginWindowNews::Closed, 0, 0.f, {} });
    }

private:
    // what a hand moved last, if it moved anything since the last time (it may have been heard of on the audio thread)
    void tellHand() {
        auto* const q = p->getParameters()[hand.exchange(-1)];
        auto* const h = dynamic_cast<juce::HostedAudioProcessorParameter*>(q);
        if (h == nullptr || isController(q->getName(64).toStdString()) || !onWindow) return;
        onWindow({ PluginWindowNews::Moved, uint32_t(h->getParameterID().getLargeIntValue()), q->getValue(), q->getCurrentValueAsText().toStdString() });
    }
    bool run(const ExternalBlock& b, int from, int n) {
        const int ins = p->getTotalNumInputChannels(), outs = p->getTotalNumOutputChannels();
        if (ins != laidIn || outs != laidOut) { // (another preset, or its own window, changed them: there is no room for them here)
            relay = true;
            for (float* x : b.out) std::fill_n(x + from, n, 0.f);
            return false;
        }
        for (int c = 0; c < sound.getNumChannels(); ++c) sound.clear(c, 0, n);
        const auto put = [&](int c, const float* l, const float* r, int channels) {
            if (l == nullptr || channels <= 0 || c + channels > ins) return; // (an effect without a side chain has no channels for a KEY)
            if (channels == 1) { sound.copyFrom(c, 0, l + from, n, .5f); sound.addFrom(c, 0, r + from, n, .5f); }
            else { sound.copyFrom(c, 0, l + from, n); sound.copyFrom(c + 1, 0, r + from, n); }
        };
        put(0, b.in[0], b.in[1], mainIn);
        if (info.isInstrument && keyIn == 0) put(0, b.in[2], b.in[3], mainIn); // (an instrument's one input is its side chain)
        else put(mainIn, b.in[2], b.in[3], keyIn);
        at = b.at;
        ahead = from;
        juce::AudioBuffer<float> part(sound.getArrayOfWritePointers(), sound.getNumChannels(), n);
        p->processBlock(part, midi);
        for (int c = 0; c < 2; ++c) {
            if (outs == 0) std::fill_n(b.out[c] + from, n, 0.f);
            else std::copy_n(sound.getReadPointer(std::min(c, std::max(1, mainOut) - 1)), n, b.out[c] + from);
        }
        return true;
    }
    // Stereo in and out, and a side chain if it has one; of its other outputs none. What it will not have, it is not asked twice
    void lay() {
        using Set = juce::AudioChannelSet;
        const int ins = p->getBusCount(true), outs = p->getBusCount(false);
        const auto stereo = Set::stereo(), mono = Set::mono(), none = Set::disabled();
        const std::vector<Set> two { stereo, mono }, keys { stereo, mono, none }, nothing { none };
        const auto settle = [&](bool others) {
            for (const auto& o : outs > 0 ? two : nothing) for (const auto& i : ins > 0 ? two : nothing) for (const auto& k : ins > 1 ? keys : nothing) {
                auto l = p->getBusesLayout();
                for (int x = 0; x < ins; ++x) l.inputBuses.getReference(x) = x == 0 ? i : x == 1 ? k : none;
                for (int x = 0; x < outs; ++x) if (x == 0 || others) l.outputBuses.getReference(x) = x == 0 ? o : none;
                if (p->checkBusesLayoutSupported(l) && p->setBusesLayout(l)) return true;
            }
            return false;
        };
        if (!settle(true)) settle(false);
        mainIn = ins > 0 ? p->getChannelCountOfBus(true, 0) : 0;
        keyIn = ins > 1 ? p->getChannelCountOfBus(true, 1) : 0;
        mainOut = outs > 0 ? p->getChannelCountOfBus(false, 0) : 0;
        mainIn = std::min(mainIn, 2);
        keyIn = std::min(keyIn, 2);
    }

    // ---- where the song is
    juce::Optional<PositionInfo> getPosition() const override {
        PositionInfo i;
        const double quarters = ahead * at.bpm / 60.0 / rate;
        i.setBpm(at.bpm);
        i.setTimeSignature(TimeSignature { at.num, at.den });
        i.setTimeInSamples(at.samplePos + ahead);
        i.setTimeInSeconds(double(at.samplePos + ahead) / rate);
        i.setPpqPosition(at.ppq + (at.playing != 0 ? quarters : 0.0));
        i.setPpqPositionOfLastBarStart(at.barPpq);
        i.setBarCount(int64_t(at.barPpq / 4.0));
        i.setLoopPoints(LoopPoints { at.loopFrom, at.loopTo });
        i.setIsPlaying(at.playing != 0);
        i.setIsLooping(at.looping != 0);
        return i;
    }
    // ---- its own window, or itself, moved something. A hand on a control is told as such by most, and that is sure whatever
    // else goes on. Of the others: what we have just set comes back to us, an Audio Unit's some while later, and all of it does
    // when it is given a state; and where a line of automation moves one, another that moves with it is its doing, not a hand's
    // (a hand without a gesture, just while a line plays, is therefore only heard once the line rests: the lesser harm)
    void audioProcessorParameterChanged(juce::AudioProcessor*, int i, float) override {
        auto* const q = p->getParameters()[i];
        if (q == nullptr || !q->isAutomatable()) return; // (a meter)
        const int64_t now = externalNow();
        if (now - told.load() > echo && now - wrote.load() > echo) { moved = true; hand = i; }
    }
    void audioProcessorParameterChangeGestureBegin(juce::AudioProcessor*, int i) override { moved = true; hand = i; }
    void audioProcessorParameterChangeGestureEnd(juce::AudioProcessor*, int) override { moved = true; }
    void audioProcessorChanged(juce::AudioProcessor*, const ChangeDetails& c) override {
        if ((c.programChanged || c.nonParameterStateChanged) && externalNow() - told.load() > echo) moved = true;
    }

    std::unique_ptr<juce::AudioPluginInstance> p;
    std::unique_ptr<PluginWindow> window;
    std::atomic<int> hand { -1 }; // the parameter that was moved in it last, by its place in the list
    PluginSlotSpec info;
    std::map<uint32_t, juce::AudioProcessorParameter*> byId;
    juce::AudioBuffer<float> sound;
    juce::MidiBuffer midi;
    ExternalTransport at;
    double rate = 48000.0;
    int laidIn = 0, laidOut = 0;        // its channels when it was last prepared
    std::atomic<bool> relay { false };
    int ahead = 0, mainIn = 2, keyIn = 0, mainOut = 2;
    bool offline = false;
    std::atomic<bool> moved { false };
    static constexpr int64_t echo = 700000000;
    std::atomic<int64_t> told { externalNow() }, wrote { 0 }; // when it was last given a state or prepared; and any parameter

    // JUCE gives a VST3 a hidden parameter for every controller of every channel ("MIDI CC 3|74"), some two thousand
    static bool isController(const std::string& name) {
        int channel = 0, cc = 0, end = 0;
        return std::sscanf(name.c_str(), "MIDI CC %d|%d%n", &channel, &cc, &end) == 2 && size_t(end) == name.size();
    }
};
} // namespace

void loadJucePlugin(const PluginSlotSpec& want, const Maker::Loaded& done) {
    juce::PluginDescription d;
    if (want.format == PluginFormat::AU) {
        auto id = juce::String::fromUTF8(want.pluginId.c_str());
        if (!want.bundlePath.empty()) id = registered(juce::String::fromUTF8(want.bundlePath.c_str()));
        AudioComponentDescription c {};
        if (!codes(id, c) || AudioComponentFindNext(nullptr, &c) == nullptr) { done(nullptr, "This Mac has no such Audio Unit: " + want.pluginId); return; }
        d.pluginFormatName = "AudioUnit";
        d.fileOrIdentifier = identifier(id);
    } else if (want.format == PluginFormat::VST3) {
        const auto path = juce::String::fromUTF8(want.bundlePath.c_str());
        if (!juce::File::isAbsolutePath(path) || !juce::File(path).exists()) { done(nullptr, "It is not there: " + want.bundlePath); return; }
        juce::OwnedArray<juce::PluginDescription> in; // (JUCE wants the name its maker gave it too: read from the bundle, by its id)
        for (auto* f : formats().getFormats()) if (f->getName() == "VST3") f->findAllTypesForFile(in, path);
        for (const auto* x : in) if (specOf(*x, want.bundlePath).pluginId == want.pluginId) d = *x;
        if (d.fileOrIdentifier.isEmpty()) { done(nullptr, "That bundle has no such plug-in in it: " + want.bundlePath); return; }
    } else { done(nullptr, "Neither a VST3 nor an Audio Unit"); return; }
    formats().createPluginInstanceAsync(d, 48000.0, 512, [done, path = want.bundlePath](std::unique_ptr<juce::AudioPluginInstance> x, const juce::String& error) {
        if (x == nullptr) done(nullptr, error.toStdString());
        else done(std::make_shared<JucePlugin>(std::move(x), path), {});
    });
}

std::vector<PluginSlotSpec> scanJucePlugin(const std::string& what, std::string* error) {
    const auto path = juce::String::fromUTF8(what.c_str());
    AudioComponentDescription c {};
    juce::String name = path;
    if (path.endsWith(".component")) name = identifier(registered(path));
    else if (codes(path, c)) name = identifier(path);
    juce::OwnedArray<juce::PluginDescription> found;
    for (auto* f : formats().getFormats()) if (f->fileMightContainThisPluginType(name)) f->findAllTypesForFile(found, name);
    std::vector<PluginSlotSpec> out;
    for (const auto* d : found) out.push_back(specOf(*d, what));
    if (out.empty() && error != nullptr) *error = "There is no plug-in in it that opens";
    return out;
}

std::vector<PluginSlotSpec> listAudioUnits(const std::string& maker) {
    std::vector<PluginSlotSpec> out;
    for (const OSType type : { kAudioUnitType_MusicDevice, kAudioUnitType_Effect, kAudioUnitType_MusicEffect }) {
        const AudioComponentDescription any { type, 0, maker.size() == 4 ? four(@(maker.c_str())) : 0, 0, 0 };
        for (AudioComponent c = nullptr; (c = AudioComponentFindNext(c, &any)) != nullptr;) {
            AudioComponentDescription d {};
            CFStringRef name = nullptr;
            UInt32 version = 0;
            if (AudioComponentGetDescription(c, &d) != noErr || AudioComponentCopyName(c, &name) != noErr || name == nullptr) continue;
            AudioComponentGetVersion(c, &version);
            const auto full = juce::String::fromCFString(name);
            CFRelease(name);
            PluginSlotSpec s;
            s.format = PluginFormat::AU;
            s.pluginId = (four(d.componentType) + "," + four(d.componentSubType) + "," + four(d.componentManufacturer)).toStdString();
            s.vendor = full.contains(":") ? full.upToFirstOccurrenceOf(":", false, false).trim().toStdString() : std::string();
            s.name = (full.contains(":") ? full.fromFirstOccurrenceOf(":", false, false) : full).trim().toStdString();
            s.isInstrument = type == kAudioUnitType_MusicDevice;
            s.reportedLatencySamples = int(version); // (a list's only: what the scanner knows a changed one by)
            out.push_back(std::move(s));
        }
    }
    return out;
}

} // namespace s88::host
