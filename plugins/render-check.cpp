// Every plug-in, played: the same notes and settings into a plug-in made with the app's engine (32 tracks) and into one
// made with the plug-ins' own (one track), sample against sample. It is built twice, once with each (plugins/plugins.cmake).
//   RenderCheckFull BAKED DIR           plays every plug-in, keeps the sound, the saved states and the numbers in DIR
//   RenderCheck BAKED DIR [ID ...]      plays them again and says where they differ from what is in DIR
// Each plug-in is a process of its own, as in settings-check.cpp, so its memory is its own too.
#include "PluginShell.cpp"
#include <fstream>
#include <iostream>
#include <mach/mach.h>
#include <map>

namespace {
juce::File baked, kept;
const char* embedded(const juce::String& name, int& size) {
    static std::map<juce::String, juce::MemoryBlock> have;
    auto& b = have[name];
    if (b.isEmpty()) baked.getChildFile(name).loadFileAsData(b);
    size = int(b.getSize());
    return b.isEmpty() ? nullptr : static_cast<const char*>(b.getData());
}

constexpr double RATE = 48000;
constexpr int BLOCK = 256, BLOCKS = 750; // (four seconds of each preset)
constexpr bool full = s88::numTracks > 1; // (this program is the one that keeps, not the one that compares)
using Midi = juce::MidiMessage;

double now() { return juce::Time::getMillisecondCounterHiRes(); }
/** the memory this process answers for, in MB: what Activity Monitor shows */
double memory() {
    task_vm_info_data_t info {};
    mach_msg_type_number_t n = TASK_VM_INFO_COUNT;
    task_info(mach_task_self(), TASK_VM_INFO, reinterpret_cast<task_info_t>(&info), &n);
    return double(info.phys_footprint) / (1 << 20);
}
std::unique_ptr<ShellProcessor> made(bool live = false) {
    auto p = std::make_unique<ShellProcessor>();
    p->enableAllBuses();
    p->setNonRealtime(!live); // (so a setting is heard in the very block it moves in, the same each time)
    p->setRateAndBufferSizeDetails(RATE, BLOCK);
    p->prepareToPlay(RATE, BLOCK);
    return p;
}

/** what a hand does in block I of a take: chords with the pedal, runs, bends, the wheel, pressure, and more notes than there are voices */
void hands(juce::MidiBuffer& m, int i, const juce::String& kind) {
    const auto on = [&](int k, int v, int at = 0) { m.addEvent(Midi::noteOn(1, k, juce::uint8(v)), at); };
    const auto off = [&](int k, int at = 0) { m.addEvent(Midi::noteOff(1, k, juce::uint8(50)), at); };
    if (kind == "drums") {
        if (i % 10 == 0) for (int k = 36; k < 52; k += 1 + i / 10 % 4) on(k, 60 + i % 67, (i * 7) % BLOCK);
        return;
    }
    if (i == 0) for (int k : { 48, 55, 64 }) on(k, 100);
    if (i == 60) m.addEvent(Midi::controllerEvent(1, 64, 127), 10);
    if (i == 80) for (int k : { 48, 55, 64 }) off(k, 31);
    if (i > 100 && i < 300 && i % 8 == 0) { const int k = 50 + i / 8 % 5 * 3; on(k, 40 + i % 80, i % 97); off(k, 200); }
    if (i > 150 && i < 260) m.addEvent(Midi::pitchWheel(1, 8192 + (i - 205) * 100), 64);
    if (i > 200 && i < 320) m.addEvent(Midi::controllerEvent(1, 1, i - 200), 5);
    if (i > 260 && i < 380 && i % 3 == 0) m.addEvent(Midi::channelPressureChange(1, (i - 260)), 9);
    if (i == 350) m.addEvent(Midi::controllerEvent(1, 64, 0), 10);
    if (i == 400) for (int k = 30; k < 78; ++k) on(k, 90, k); // (48 at once)
    if (i == 480) for (int k = 30; k < 78; ++k) off(k, k);
}

/** PASS of a take: four seconds, with settings moving when TURNS */
std::vector<float> take(ShellProcessor& p, bool turns) {
    std::vector<float> out;
    juce::Random r(11);
    const int channels = std::max(p.getTotalNumInputChannels(), p.getTotalNumOutputChannels());
    juce::AudioBuffer<float> b(channels, BLOCK);
    for (int i = 0; i < BLOCKS; ++i) {
        juce::MidiBuffer m;
        b.clear();
        if (!p.is.effect()) hands(m, i, p.is.kind);
        else if (i < BLOCKS * 3 / 5) for (int c = 0; c < channels; ++c) for (int n = 0; n < BLOCK; ++n) // (a tone, a noise on its right, a stop: the tail)
            b.setSample(c, n, .3f * float(std::sin((i * BLOCK + n) * (110 + 110 * c) / RATE * 6.283185307179586)) + (r.nextFloat() - .5f) * (i / 40 % 2 ? .3f : 0.f));
        if (turns && i % 25 == 0) for (int j = 0; j < 4; ++j) static_cast<juce::AudioProcessorParameter*>(p.params[size_t(r.nextInt(int(p.params.size())))])->setValue(r.nextFloat());
        p.processBlock(b, m);
        for (int c = 0; c < p.getTotalNumOutputChannels(); ++c) out.insert(out.end(), b.getReadPointer(c), b.getReadPointer(c) + BLOCK);
    }
    return out;
}

template <typename T> void keep(const juce::File& f, const std::vector<T>& v) { f.replaceWithData(v.data(), v.size() * sizeof(T)); }
/** how many samples of NAME are not what was kept, to the last bit, and by how much at most */
int against(const juce::String& name, const std::vector<float>& v, float& most, int& first) {
    juce::MemoryBlock m;
    if (!kept.getChildFile(name).loadFileAsData(m) || m.getSize() != v.size() * sizeof(float)) return -1;
    const auto* was = static_cast<const float*>(m.getData());
    int n = 0;
    for (size_t i = 0; i < v.size(); ++i) if (std::memcmp(&v[i], &was[i], sizeof(float)) != 0) { if (n++ == 0) first = int(i / size_t(2 * BLOCK)); most = std::max(most, std::fabs(v[i] - was[i])); }
    return n;
}

/** the most notes it has sounding at once, with every key of the piano held: the main voices, and with them the layers' */
int notes() {
    if (product().effect() || product().west()) return 0;
    int most = 0;
    for (int preset = 0; preset < int(product().bank.size()); ++preset) {
        auto p = made();
        p->setCurrentProgram(preset);
        juce::AudioBuffer<float> b(2, BLOCK);
        for (int i = 0; i < 24; ++i) {
            juce::MidiBuffer m;
            b.clear();
            if (i < 22) for (int k = 21 + i * 4; k < 25 + i * 4; ++k) m.addEvent(Midi::noteOn(1, k, juce::uint8(100)), 0);
            p->processBlock(b, m);
            most = std::max(most, p->studio->engine().status().voices);
        }
    }
    return most;
}

int one() {
    const auto& is = product();
    const double before = memory(), from = now();
    auto first = made(true);
    const double opens = now() - from, open = memory() - before;
    { juce::AudioBuffer<float> b(std::max(first->getTotalNumInputChannels(), 2), BLOCK); juce::MidiBuffer none; for (int i = 0; i < 40; ++i) { b.clear(); first->processBlock(b, none); } }
    const double played = memory() - before;
    juce::String ids;
    for (auto* p : first->getParameters()) ids << static_cast<juce::AudioProcessorParameterWithID*>(p)->paramID << "\n";
    first.reset();
    int takes = 0, apart = 0, again = 0;
    juce::String said;
    const int presets = int(is.bank.size());
    const auto compare = [&](const juce::String& name, const std::vector<float>& v) {
        ++takes;
        if (full) return keep(kept.getChildFile(name), v);
        float most = 0; int at = 0;
        const int n = against(name, v, most, at);
        if (n != 0) { ++apart; said << "    " << name << ": " << n << " samples of " << int(v.size()) << " differ, by " << juce::String(most, 9) << " at most, from block " << at << "\n"; }
    };
    for (int k = 0; k < presets * 2; ++k) { // (every preset as it is, then with settings moving)
        const int preset = k % presets;
        if (k >= presets && preset % 4) continue;
        auto p = made();
        p->setCurrentProgram(preset);
        const auto name = is.id + "." + juce::String(preset) + (k >= presets ? ".moved" : "");
        const auto v = take(*p, k >= presets);
        if (preset == 0) { auto q = made(); again += std::memcmp(v.data(), take(*q, k >= presets).data(), v.size() * 4) != 0; } // (is it the same twice, by itself?)
        compare(name, v);
        juce::MemoryBlock state;
        p->getStateInformation(state);
        const auto file = kept.getChildFile(name + ".state");
        if (full) file.replaceWithData(state.getData(), state.getSize());
        else { juce::MemoryBlock was; file.loadFileAsData(was); if (was != state) { ++apart; said << "    " << name << ": it saves another state\n"; } }
        if (preset % 8 == 0) { // (and a state the full one saved, opened)
            juce::MemoryBlock was; file.loadFileAsData(was);
            auto q = made();
            q->setStateInformation(was.getData(), int(was.getSize()));
            compare(name + ".opened", take(*q, false));
        }
    }
    const auto list = kept.getChildFile(is.id + ".ids");
    if (full) list.replaceWithText(ids, false, false, "\n"); else if (list.loadFileAsString() != ids) { ++apart; said << "    its settings' ids are others\n"; }
    std::cout << is.id.paddedRight(' ', 18) << " " << s88::numTracks << " tracks  opens in " << juce::String(opens, 0).paddedLeft(' ', 4) << " ms  " << juce::String(open, 1).paddedLeft(' ', 6) << " MB, playing "
              << juce::String(played, 1).paddedLeft(' ', 6) << " MB  notes at once " << notes() << "  takes " << takes;
    if (!full) std::cout << "  differ " << apart;
    if (again) std::cout << "  (not the same twice by itself)";
    std::cout << "\n" << said << std::flush;
    return apart ? 1 : 0;
}
} // namespace

int main(int argc, char** argv) {
    juce::StringArray a;
    for (int i = 1; i < argc; ++i) a.add(argv[i]);
    const bool single = a.contains("--one");
    a.removeString("--one");
    if (a.size() < 2) { std::cerr << "RenderCheck BAKED DIR [ID ...]" << std::endl; return 2; }
    const auto here = juce::File::getCurrentWorkingDirectory();
    const juce::File all = here.getChildFile(a[0]);
    kept = here.getChildFile(a[1]);
    kept.createDirectory();
    a.removeRange(0, 2);
    if (single) { baked = all.getChildFile(a[0]); juce::ScopedJuceInitialiser_GUI gui; return one(); }
    if (a.isEmpty()) for (const auto& f : all.findChildFiles(juce::File::findDirectories, false)) if (f.getChildFile("bank.txt").existsAsFile()) a.add(f.getFileName());
    a.sort(false);
    const auto me = juce::File::getSpecialLocation(juce::File::currentExecutableFile).getFullPathName();
    int bad = a.isEmpty() ? 1 : 0;
    for (const auto& id : a) bad += std::system(("'" + me + "' '" + all.getFullPathName() + "' '" + kept.getFullPathName() + "' --one " + id).toRawUTF8()) != 0;
    if (bad) std::cout << bad << " of " << a.size() << " differ" << std::endl;
    return bad ? 1 : 0;
}
