// The shell by itself (PluginShell.cpp), with no VST3 or Audio Unit round it, so it can be given what a careful wrapper would not pass on:
// blocks longer than it was prepared for, more MIDI than it has room for, a page that is behind. plugins/check.mm does the rest, on the
// built plug-ins. Built for a few of them (plugins.cmake). Built with -fsanitize=thread it says too whether two threads touch anything unguarded.
#ifdef S88_CORE_CHECK
#include "TestCore.h"
#else
#include "PluginShell.cpp"
#endif
#include <iostream>
#include <thread>

namespace {
constexpr double RATE = 48000;
bool bad = false;
void wrong(const juce::String& s) { std::cout << "  WRONG: " << s << std::endl; bad = true; }
using Sound = juce::AudioBuffer<float>;
double level(const Sound& s, int from = 0) { double e = 0; for (int c = 0; c < 2; ++c) for (int i = from; i < s.getNumSamples(); ++i) e += double(s.getSample(c, i)) * s.getSample(c, i); return std::sqrt(e / (2. * std::max(1, s.getNumSamples() - from))); }
double apart(const Sound& a, const Sound& b) { Sound d(a); for (int c = 0; c < 2; ++c) d.addFrom(c, 0, b, c, 0, d.getNumSamples(), -1.f); return level(d) / std::max(1e-9, std::max(level(a), level(b))); }
void pump(int ms) { juce::MessageManager::getInstance()->runDispatchLoopUntil(ms); }
std::unique_ptr<ShellProcessor> made(int block) { auto p = std::make_unique<ShellProcessor>();
#ifndef S88_CORE_CHECK
    p->enableAllBuses(); p->setRateAndBufferSizeDetails(RATE, block);
#endif
    p->prepareToPlay(RATE, block); pump(60); return p; }
/** N samples, in blocks as SIZES says over and over */
Sound play(ShellProcessor& p, int n, const std::vector<int>& sizes, const juce::MidiBuffer& midi = {}, bool bypassed = false) {
    Sound out(2, n); out.clear();
    for (int at = 0, k = 0; at < n; ++k) {
        const int len = std::min(n - at, sizes[size_t(k) % sizes.size()]); Sound b(2, len); juce::MidiBuffer m; m.addEvents(midi, at, len, -at);
        for (int c = 0; c < 2; ++c) for (int i = 0; i < len; ++i) b.setSample(c, i, p.is.effect() ? float(std::fmod((at + i) * 110 / RATE, 1.) - .5) * .3f : 0.f);
        if (bypassed) p.processBlockBypassed(b, m); else p.processBlock(b, m);
        for (int c = 0; c < 2; ++c) out.copyFrom(c, at, b, c, 0, len);
        at += len;
    }
    return out;
}
juce::String state(ShellProcessor& p) { juce::MemoryBlock b; p.getStateInformation(b); return b.toBase64Encoding(); }
template <typename F> void elsewhere(F&& f) { std::thread t(f); t.join(); } // (as an audio thread does it, with nobody on the message thread meanwhile)
} // namespace

int main(int argc,char** argv) {
#ifdef S88_CORE_CHECK
    if(argc!=2)return 2;
    baked=juce::File::getCurrentWorkingDirectory().getChildFile(argv[1]);
#endif
    juce::ScopedJuceInitialiser_GUI gui;
    const auto on = [](int k, int v) { return juce::MidiMessage::noteOn(1, k, juce::uint8(v)); };
    const auto off = [](int k) { return juce::MidiMessage::noteOff(1, k); };
    const bool west = product().west(), effect = product().effect();
    const bool clock = product().id == "clockwork";
    std::cout << product().name << std::endl;
    { // prepared for 128, given anything
        juce::MidiBuffer tune; for (int k = 0; k < 6; ++k) { tune.addEvent(on(48 + k, 100), 500 + 7000 * k); tune.addEvent(off(48 + k), 5500 + 7000 * k); }
        auto a = made(128), b = made(128), c = made(128);
#ifdef S88_CORE_CHECK
        a->running = b->running = c->running = clock;
#endif
        const Sound even = play(*a, 48000, { 128 }, tune);
        const Sound shorter = play(*b, 48000, { 128, 100, 1, 37 }, tune);
        const Sound odd = play(*c, 48000, { 128, 1024, 8192, 1, 37, 2000 }, tune);
        const double own = apart(even, shorter), d = apart(even, odd); std::cout << "  blocks up to 8192 when told 128: " << d * 100 << "% apart (" << own * 100 << "% in short ones of any length), " << 20 * std::log10(level(even)) << " dB" << std::endl;
        if (d > std::max(.001, own * 1.5) || level(even) < .001) wrong("a long block is not what short ones are"); // (some engines steer their slow parts once a block)
    }
    if (!effect) for (const bool last : { false, true }) { // 6000 events in a block, or all at its last sample; the notes let go, and the pedal
        auto p = made(512); juce::MidiBuffer m; m.addEvent(juce::MidiMessage::controllerEvent(1, 64, 127), 0);
        for (int i = 0; i < 3000; ++i) m.addEvent(on(40 + i % 24, 90), last ? 511 : i / 6); for (int i = 0; i < 3000; ++i) m.addEvent(off(40 + i % 24), last ? 511 : 511 - (3000 - i) / 300);
        m.addEvent(juce::MidiMessage::controllerEvent(1, 64, 0), 511); if (west) m.addEvent(juce::MidiMessage::allNotesOff(1), 511);
        play(*p, 512, { 512 }, m); play(*p, 48000 * 8, { 512 }); const double v = level(play(*p, 9600, { 512 })); if (v > .0005) wrong("after 6000 events it still sounds, " + juce::String(v, 5));
    }
    { // a preset, and another, asked for from the audio's thread: the last one wins, and a parameter moved after it stays
        auto p = made(512), fresh = made(512); const int n = p->getNumPrograms();
        // A Loop palette preserves the deck transport and mix. Wear follows the preset.
        const int index = product().id == "loop-lab" ? 5 : 0;
        auto* k = p->params[index];
        elsewhere([&] { p->setCurrentProgram(n - 1); p->setCurrentProgram(0); }); pump(100);
        if (p->getCurrentProgram() != 0 || p->program.load() != 0) wrong("the preset asked for last is not the one it has"); for (size_t i = 0; i < p->params.size(); ++i) if (p->params[i]->get() != fresh->params[i]->get()) wrong("back at the first preset, " + p->params[i]->getName(40) + " is another's");
        const float to = k->get() > .5f ? .25f : .75f; elsewhere([&] { p->setCurrentProgram(1); k->setValueNotifyingHost(to); }); pump(100);
        if (p->program.load() != 1 || std::fabs(k->get() - to) > .001f) wrong("a parameter moved after a preset is put back by it");
        auto q = made(512);
        q->setCurrentProgram(1);
        q->params[index]->setValueNotifyingHost(to);
        pump(100);
        if (p->songText() != q->songText()) wrong("and the song does not have it");
        elsewhere([&] { k->setValueNotifyingHost(to); p->setCurrentProgram(0); });
        state(*p);
        if (p->program.load() != 0) wrong("the state saved is not of the preset asked for");
        if (k->get() != fresh->params[index]->get()) wrong("a parameter moved before a preset stays after it");
        elsewhere([&] { p->setCurrentProgram(1); }); juce::MemoryBlock s; fresh->getStateInformation(s); p->setStateInformation(s.getData(), int(s.getSize())); pump(100); if (p->program.load() != 0) wrong("a preset asked for before a state was put back comes after it");
    }
    { // a wrapper passes on a value only when the parameter has another (as JUCE's do). After a preset that is still to come, that is the preset's
        auto p = made(512); const int n = p->getNumPrograms(); int to = -1; size_t k = 0; for (int i = 1; i < n && to < 0; ++i) { auto q = made(512); q->pick(i); for (size_t j = 0; j < q->params.size() && to < 0; ++j) if (std::fabs(q->params[j]->get() - p->params[j]->get()) > .05f) { to = i; k = j; } }
        const auto host = [&](float v) { auto* q = p->getParameters()[int(k)]; if (std::fabs(q->getValue() - v) > 1e-7f) q->setValueNotifyingHost(v); };
        if (to < 0) wrong("no two presets differ"); else { const float was = p->params[k]->get(); elsewhere([&] { p->setCurrentProgram(to); host(was); }); pump(100); if (p->program.load() != to || std::fabs(p->params[k]->get() - was) > 1e-5f) wrong("automation that says what a parameter was before a preset is lost"); }
    }
    { // a host that is slow to hear of a preset, or of a knob on the page, does not hold up its audio thread
        struct Slow : juce::AudioProcessorListener { std::atomic<bool> in { false }; int left = 1; void wait() { if (juce::MessageManager::existsAndIsCurrentThread() && left-- > 0) { in = true; juce::Thread::sleep(400); } }
            void audioProcessorParameterChanged(juce::AudioProcessor*, int, float) override { wait(); } void audioProcessorChanged(juce::AudioProcessor*, const ChangeDetails& change) override { if (change.programChanged) wait(); } void audioProcessorParameterChangeGestureBegin(juce::AudioProcessor*, int) override { wait(); } };
        for (const bool knob : { false, true }) {
            auto p = made(512); Slow slow; p->addListener(&slow); std::atomic<double> took { 0 };
            std::thread t([&] { while (!slow.in) std::this_thread::yield(); const double from = juce::Time::getMillisecondCounterHiRes(); for (auto* q : p->params) q->setValueNotifyingHost(.4f); took = juce::Time::getMillisecondCounterHiRes() - from; });
            if (knob) p->turn(p->changes.load(), 0, .6f);
            else {
                // Some patches change the model alone. Exercise the slow
                // listener with the first patch that also moves a knob.
                for (int i = 1; i < p->getNumPrograms() && !slow.in; ++i) {
                    p->pick(i);
                    // A native preset notifies the host on the main timer.
                    if (!slow.in) pump(50);
                }
                if (!slow.in) { wrong("no preset notified the host"); slow.in = true; }
            }
            t.join(); p->removeListener(&slow); if (took > 200) wrong(juce::String(knob ? "a knob" : "a preset") + " holds up the audio thread for " + juce::String(took.load(), 0) + " ms");
        }
    }
#ifdef S88_CORE_CHECK
    if (clock) {
        auto p = made(512);
        Sound none(2, 0);
        juce::MidiBuffer m;
        for (int i = 0; i < 2; ++i) {
            p->running = true;
            p->processBlock(none, m);
            if (level(play(*p, 48000, {512})) < .001) wrong("a transport start was lost");
            p->running = false;
            p->processBlock(none, m);
            play(*p, 48000 * 8, {512});
            if (level(play(*p, 9600, {512})) > .0005) wrong("the clock still sounds after stop");
        }
    }
#endif
    if (!effect && !clock) { // notes in a block of no samples, and notes let go
        auto p = made(512); juce::MidiBuffer m; Sound none(2, 0); m.addEvent(on(60, 100), 0); p->processBlock(none, m); const double a = level(play(*p, 24000, { 512 })); if (a < .001) wrong("a note in a block of no samples is lost");
        m.clear(); m.addEvent(west ? juce::MidiMessage::allNotesOff(1) : off(60), 0); p->processBlock(none, m); play(*p, 48000 * 8, { 512 }); if (const double v = level(play(*p, 9600, { 512 })); v > .0005) wrong("a note let go in a block of no samples still sounds, " + juce::String(v, 5));
        m.clear(); for (int i = 0; i < 3000; ++i) m.addEvent(on(40 + i % 24, 90), 0); for (int i = 0; i < 24; ++i) m.addEvent(off(40 + i), 0); if (west) m.addEvent(juce::MidiMessage::allNotesOff(1), 0); p->processBlock(none, m); play(*p, 48000 * 8, { 512 }); if (const double v = level(play(*p, 9600, { 512 })); v > .0005) wrong("after 3000 notes in a block of no samples it still sounds, " + juce::String(v, 5));
    }
    if (!effect && !west && !clock) { // the page plays while the host does not: every key it let go is let go
        auto p = made(512); for (int k = 48; k < 60; ++k) for (int i = 0; i < 2; ++i) p->note(k, 100); for (int i = 0; i < 600; ++i) { p->note(40, 100); p->note(40, 0); } for (int k = 48; k < 60; ++k) for (int i = 0; i < 2; ++i) p->note(k, 0); const double a = level(play(*p, 24000, { 512 })); pump(100); play(*p, 48000 * 8, { 512 }); const double v = level(play(*p, 9600, { 512 })); if (a < .001 || v > .0005) wrong("a key the page let go while the queue was full still sounds, " + juce::String(v, 5));
    }
#ifdef S88_CORE_CHECK
    if (effect) {
        auto p = made(512);
        const int seen = p->changes.load();
        const auto edit = Json::parse(R"([[["tracks",0,"inserts",0,"rows"],["100_ . 20/ 80?60"]]])");
        p->pick(1);
        const auto was = state(*p);
        if (p->change(seen, edit, {}, {}) || state(*p) != was) wrong("a stale insert edit landed");
        p->turn(seen, 0, .11f);
        if (state(*p) != was) wrong("a stale insert turn landed");
        if (!p->change(p->changes.load(), edit, {}, {}) ||
            Lab::insert(Json::parse(p->songText()))["rows"].dump() != edit[0][1].dump())
            wrong("an insert edit is not kept whole");
    } else
#endif
    if (!west) { // the page: what it did to a preset that is gone is left out, sound and drawing together
        auto p = made(512); const int seen = p->changes.load(); const Json e = Json::parse("[[[\"tracks\",0,\"midiCh\"],3]]");
        p->pick(1); const juce::String was = state(*p); if (p->change(seen, e, {}, "{\"mine\":1}") || state(*p) != was) wrong("an edit of the preset before is put into this one");
        p->turn(seen, 0, .11f); if (state(*p) != was) wrong("a knob of the preset before is turned in this one");
        if (!p->change(p->changes.load(), e, {}, "{\"mine\":1}") || p->docText() != "{\"mine\":1}" || find(Json::parse(p->songText()), Json::parse("[\"tracks\",0,\"midiCh\"]"))->integer() != 3) wrong("an edit is not kept whole");
    } else {
        auto p = made(512); const std::string song = p->songText(); p->params[0]->setValueNotifyingHost(.3f); p->setWest(p->changes.load(), song, { "1" }); if (std::fabs(p->params[0]->get() - .3f) > 1e-6f) wrong("the page puts back a parameter the host has moved");
    }
    { // bypassed as long as it likes, then heard again
        auto p = made(512); const Sound a = play(*p, 4800, { 512 }, {}, true); if (!effect && level(a) > 0) wrong("bypassed, it sounds");
        if (effect) { const int late = p->getLatencySamples(); double most = 0; for (int i = late + 1; i < 4800; ++i) most = std::max(most, std::fabs(double(a.getSample(0, i)) - (std::fmod((i - late) * 110 / RATE, 1.) - .5) * .3)); if (most > 1e-6) wrong("bypassed, the input is not as late as it says"); }
    }
    if (product().kind == "drone") { // held by the page, it sounds at its Key, and at another when that is moved
        const auto held = [&](float key) { auto p = made(512); for (size_t k = 0; k < p->params.size(); ++k) if (p->is.knobs[k].name == "Key" && key >= 0) p->params[k]->setValueNotifyingHost(key); p->hold(true); pump(60); return play(*p, 48000, { 512 }); };
        const auto own = held(-1), low = held(0), high = held(1); if (level(own) < .001 || level(high) < .001 || apart(low, high) < .05) wrong("held, its Key moves nothing");
        auto p = made(512); p->hold(true); play(*p, 24000, { 512 }); for (size_t k = 0; k < p->params.size(); ++k) if (p->is.knobs[k].name == "Key") p->params[k]->setValueNotifyingHost(1.f); pump(100); const double on = level(play(*p, 48000, { 512 }), 24000); p->hold(false); play(*p, 48000 * 30, { 512 }); const double after = level(play(*p, 9600, { 512 })); if (on < .001 || after > on * .2) wrong("its Key moved while it is held, it is " + juce::String(on, 4) + ", and let go " + juce::String(after, 4));
    }
    if (product().kind == "drone") { // held by the page, it comes back after a host's reset
        auto p = made(512); p->hold(true); const double a = level(play(*p, 48000, { 512 }), 24000); p->reset(); const double cut = level(play(*p, 512, { 512 })); pump(100); const double b = level(play(*p, 48000, { 512 }), 24000); if (a < .001 || b < a * .3 || cut > a * .1) wrong("a reset does not silence it, or it does not come back: " + juce::String(a, 4) + " " + juce::String(cut, 4) + " " + juce::String(b, 4));
    }
    { // everything at once
        auto p = made(256); std::atomic<bool> going { true }; std::atomic<int> nan { 0 };
        std::thread t([&] { juce::Random r(1); while (going) { const int len = 1 + r.nextInt(600); Sound b(2, len); b.clear(); juce::MidiBuffer m; for (int k = 0; k < 6; ++k) m.addEvent(k & 1 ? off(40 + r.nextInt(30)) : on(40 + r.nextInt(30), 100), r.nextInt(len)); if (r.nextInt(30) == 0) p->setCurrentProgram(r.nextInt(p->getNumPrograms())); if (r.nextInt(50) == 0) p->reset(); p->params[size_t(r.nextInt(int(p->params.size())))]->setValueNotifyingHost(r.nextFloat()); if (r.nextInt(20) == 0) p->processBlockBypassed(b, m); else p->processBlock(b, m); for (int c = 0; c < 2; ++c) for (int i = 0; i < len; ++i) if (!std::isfinite(b.getSample(c, i))) ++nan; std::this_thread::sleep_for(std::chrono::milliseconds(1)); } });
        for (int i = 0; i < 60; ++i) { juce::MemoryBlock s; p->getStateInformation(s); p->note(50 + i % 12, i & 1 ? 100 : 0); if (west) { p->setWest(p->changes.load(), p->songText(), { "1", "4" }); p->west->strikeChannel(i % 4, 50); (void) p->west->telemetryJson(); } else { p->turn(p->changes.load(), size_t(i) % p->params.size(), .4f); (void) p->status(); } if (i % 20 == 19) p->setStateInformation(s.getData(), int(s.getSize())); if (i % 9 == 8) p->pick(i % p->getNumPrograms()); pump(15); }
        going = false; t.join(); if (nan > 0) wrong("it makes what is not a number");
    }
    std::cout << (bad ? "something is wrong" : "all is well") << std::endl;
    return bad ? 1 : 0;
}
