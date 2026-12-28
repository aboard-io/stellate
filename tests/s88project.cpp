// What a music program keeps of us (Plugin.cpp's getStateInformation and setStateInformation), with songs that name other
// makers' plug-ins. It is the plug-in itself, with no window and nothing hosted, as it is inside of any other program.
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <juce_audio_processors/juce_audio_processors.h>
#include <string>
#include <thread>
#include <vector>

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter();

namespace {
int failures = 0;

void check(bool ok, const std::string& msg) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", msg.c_str());
    if (!ok) ++failures;
}

const juce::Identifier states { "pluginStates" }, missing { "pluginStatesMissing" };

std::string ref(char c) { return "sha256:" + std::string(64, c); }

// A project whose song has a plug-in for each of REFS, and which brings the states of those in WITH
juce::MemoryBlock project(const std::string& name, const std::string& refs, const std::string& with) {
    std::string plugins;
    for (size_t i = 0; i < refs.size(); ++i)
        plugins += (i ? "," : "") + std::string("{\"slot\":") + std::to_string(i) + ",\"format\":\"VST3\",\"pluginId\":\"VST3-" + refs[i] + "\",\"name\":\"Synth " + refs[i] + "\",\"stateRef\":\"" + ref(refs[i]) + "\"}";
    const std::string song = "{\"v\":4,\"name\":\"" + name + "\",\"tracks\":[{\"name\":\"T\",\"extPlugins\":[" + plugins + "]}]}";
    juce::ValueTree all("stellate88"), carried(states);
    all.setProperty("song", juce::String(song), nullptr);
    all.setProperty("written", juce::String(song), nullptr);
    for (const char c : with) {
        juce::ValueTree v("state");
        juce::MemoryBlock b(1000);
        b.fillWith(uint8_t(c));
        v.setProperty("ref", juce::String(ref(c)), nullptr);
        v.setProperty("bytes", b, nullptr);
        carried.appendChild(v, nullptr);
    }
    all.appendChild(carried, nullptr);
    juce::MemoryBlock out;
    { juce::MemoryOutputStream to(out, false); all.writeToStream(to); }
    return out;
}

juce::ValueTree saved(juce::AudioProcessor& p) {
    juce::MemoryBlock b;
    p.getStateInformation(b);
    return juce::ValueTree::readFromData(b.getData(), b.getSize());
}

std::string refsOf(const juce::ValueTree& all) { // "ab"
    std::string s;
    for (const auto& v : all) s += v.getProperty("ref").toString().substring(7, 8).toStdString();
    return s;
}

// ---- a project is saved on one thread while another is opened on a second one: each has the states that its own song names
void atOnce(juce::AudioProcessor& p) {
    const auto one = project("ONE", "ab", "ab"), two = project("TWO", "cd", "cd");
    p.setStateInformation(one.getData(), int(one.getSize()));
    std::atomic<bool> done { false };
    std::thread opens([&] {
        for (int i = 0; i < 60; ++i) {
            const auto& x = i % 2 ? one : two;
            p.setStateInformation(x.getData(), int(x.getSize()));
        }
        done = true;
    });
    int all = 0, wrong = 0, ones = 0;
    while (!done) {
        const auto v = saved(p);
        const bool isOne = v.getProperty("song").toString().contains(ref('a'));
        ++all;
        ones += isOne;
        wrong += refsOf(v.getChildWithName(states)) != (isOne ? "ab" : "cd") || v.getChildWithName(missing).isValid();
    }
    opens.join();
    check(all > 5 && ones > 0 && ones < all && wrong == 0, "Saved while another is opened, a project has the states of its own song (" + std::to_string(wrong) + " of " + std::to_string(all) + " had not)");
}

// ---- a music program takes no "no": what a project has to be saved without is written into it, by name, and stays there
void whatIsMissing(juce::AudioProcessor& p) {
    const auto whole = project("WHOLE", "ab", "ab"), part = project("PART", "abc", "b");
    p.setStateInformation(whole.getData(), int(whole.getSize()));
    check(!saved(p).getChildWithName(missing).isValid(), "A project with all of its states says nothing of any that are missing");
    p.setStateInformation(part.getData(), int(part.getSize()));
    auto v = saved(p);
    auto m = v.getChildWithName(missing);
    check(refsOf(v.getChildWithName(states)) == "b" && refsOf(m) == "ac" && m.getChild(0).getProperty("plugin").toString() == "Synth a", "One that lacks two says which, and whose they are (" + refsOf(m) + ")");
    juce::MemoryBlock again;
    { juce::MemoryOutputStream to(again, false); v.writeToStream(to); }
    p.setStateInformation(again.getData(), int(again.getSize()));
    check(refsOf(saved(p).getChildWithName(missing)) == "ac", "and says so again when it was opened and is saved once more");
}
} // namespace

int main() {
    const juce::ScopedJuceInitialiser_GUI juce;
    {
        const std::unique_ptr<juce::AudioProcessor> p(createPluginFilter());
        p->prepareToPlay(48000, 256);
        atOnce(*p);
        whatIsMissing(*p);
        p->releaseResources();
    }
    std::printf("%s\n", failures ? "FAILED" : "ALL PASSED");
    return failures != 0;
}
