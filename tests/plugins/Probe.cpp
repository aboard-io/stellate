// A plug-in that says what its host does with it, and misbehaves when told to (tests/s88pluginhost.cpp). Its sound is
//   in * Gain, Late samples late, plus the side chain, plus 0.25 while a note is down, plus the song's place where Tell says so
#include <juce_audio_processors/juce_audio_processors.h>
#include <thread>

class Probe final : public juce::AudioProcessor, private juce::Timer {
public:
    Probe() : AudioProcessor(BusesProperties().withInput("In", juce::AudioChannelSet::stereo()).withInput("Key", juce::AudioChannelSet::stereo(), false).withOutput("Out", juce::AudioChannelSet::stereo())) {
        const auto add = [&](const char* id, const char* name, float to, float def) { auto* p = new juce::AudioParameterFloat(juce::ParameterID { id, 1 }, name, 0.f, to, def); addParameter(p); return p; };
        gain = add("gain", "Gain", 2, 1);
        late = add("late", "Late", 4096, 0);
        fault = add("fault", "Fault", 3, 0); // 1: it crashes; 2: its audio thread hangs; 3: its state hangs
        load = add("load", "Load", 1000, 0); // microseconds of work a block
        tell = add("tell", "Tell", 1, 0);
        hand = add("hand", "Hand", 2, 0); // 1: somebody turns its Gain, in its window; 2: Tell moves of itself
        startTimer(50);
    }
    const juce::String getName() const override { return "Probe"; }
    void prepareToPlay(double, int) override { for (auto& r : ring) r.assign(8192, 0.f); at = 0; down = 0; setLatencySamples(int(*late)); }
    void releaseResources() override {}
    bool isBusesLayoutSupported(const BusesLayout& l) const override {
        const auto key = l.getChannelSet(true, 1);
        return l.getMainInputChannelSet() == juce::AudioChannelSet::stereo() && l.getMainOutputChannelSet() == juce::AudioChannelSet::stereo() && (key.isDisabled() || key == juce::AudioChannelSet::stereo());
    }
    void processBlock(juce::AudioBuffer<float>& b, juce::MidiBuffer& midi) override {
        const auto t0 = juce::Time::getHighResolutionTicks();
        const int f = juce::roundToInt(fault->get());
        if (f == 1) *reinterpret_cast<volatile int*>(8) = 1;
        while (f == 2) std::this_thread::sleep_for(std::chrono::milliseconds(100));
        const int n = b.getNumSamples(), d = int(*late);
        if (d != getLatencySamples()) setLatencySamples(d);
        const bool keyed = getBusCount(true) > 1 && getChannelCountOfBus(true, 1) == 2;
        double place = 0;
        if (auto* h = getPlayHead()) if (const auto p = h->getPosition()) place = p->getIsPlaying() ? double(p->getTimeInSamples().orFallback(0)) : 0;
        auto e = midi.cbegin();
        for (int i = 0; i < n; ++i, ++at) {
            for (; e != midi.cend() && (*e).samplePosition <= i; ++e) {
                const auto m = (*e).getMessage();
                if (m.isNoteOn()) ++down; else if (m.isNoteOff()) down = std::max(0, down - 1); else if (m.isAllNotesOff()) down = 0;
            }
            for (int c = 0; c < 2; ++c) {
                auto& r = ring[size_t(c)];
                r[at & 8191] = b.getSample(c, i) * gain->get();
                float x = r[(at - size_t(d)) & 8191] + (down > 0 ? .25f : 0.f);
                if (keyed) x += b.getSample(2 + c, i);
                if (*tell > .5f) x = float((place + i) / 1048576.0);
                b.setSample(c, i, x);
            }
        }
        midi.clear();
        while (juce::Time::highResolutionTicksToSeconds(juce::Time::getHighResolutionTicks() - t0) * 1e6 < load->get()) {}
    }
    struct Face final : juce::AudioProcessorEditor { // a window with nothing in it
        explicit Face(Probe& p) : AudioProcessorEditor(p) { setSize(240, 120); }
        void paint(juce::Graphics& g) override { g.fillAll(juce::Colours::darkgrey); }
    };
    juce::AudioProcessorEditor* createEditor() override { return new Face(*this); }
    bool hasEditor() const override { return true; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return 0; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram(int) override {}
    const juce::String getProgramName(int) override { return "One"; }
    void changeProgramName(int, const juce::String&) override {}
    void getStateInformation(juce::MemoryBlock& m) override {
        while (juce::roundToInt(fault->get()) == 3) std::this_thread::sleep_for(std::chrono::milliseconds(100));
        juce::MemoryOutputStream s(m, false);
        for (auto* p : { gain, late, load }) s.writeFloat(p->get()); // (never the fault: what comes back is well)
    }
    void setStateInformation(const void* d, int n) override {
        juce::MemoryInputStream s(d, size_t(n), false);
        for (auto* p : { gain, late, load }) *p = s.readFloat();
        setLatencySamples(int(*late));
    }
private:
    void timerCallback() override {
        const int h = juce::roundToInt(hand->get());
        if (h == did) return;
        did = h;
        if (h == 1) { gain->beginChangeGesture(); gain->setValueNotifyingHost(.3f); gain->endChangeGesture(); }
        if (h == 2) tell->setValueNotifyingHost(.2f);
    }
    int did = 0;
    juce::AudioParameterFloat *gain, *late, *fault, *load, *tell, *hand;
    std::vector<float> ring[2];
    size_t at = 0;
    int down = 0;
};

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new Probe(); }
