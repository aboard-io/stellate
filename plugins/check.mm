// Does each built plug-in work as a host uses it? This opens a .vst3 where it was built, and installs nothing.
//   PluginCheck PLUGIN.vst3 [more ...] [--picture FOLDER] [--wav FOLDER]
// For each: every preset sounds, and no two sound the same; its state put into a new one gives the same sound; every parameter is heard
// in one preset at least (a warning: a knob may wait on another); an effect with nothing going in says nothing, and one with its mix at 0 lets the input
// through unchanged, exactly as late as it says. Then as a music program treats it while it plays, on a thread of its own: blocks longer
// than it was told of and of changing lengths, two thousand notes in a block, a note let go while it is bypassed, a preset asked for
// and then another, a parameter moved after a preset, the state asked for and put back meanwhile. With --picture it opens the window too and keeps what the page drew. A line of numbers each, and 1 when one is wrong.
#include <juce_audio_utils/juce_audio_utils.h>
#import <Cocoa/Cocoa.h>
#import <AudioToolbox/AudioToolbox.h>
#import <WebKit/WebKit.h>
#include <atomic>
#include <cmath>
#include <iostream>
#include <thread>

namespace {
constexpr double RATE = 48000;
constexpr int BLOCK = 512;
using Sound = juce::AudioBuffer<float>;

juce::String kindOf(const juce::PluginDescription& d) { return d.isInstrument ? "instrument" : "effect"; }
/** SECONDS of it: a phrase for an instrument, a chord of saws broken off half way for an effect (or silence) */
Sound render(juce::AudioPluginInstance& p, double seconds, bool effect, bool quiet = false, Sound* fed = nullptr) {
    const int n = int(seconds * RATE) / BLOCK * BLOCK;
    Sound out(2, n), block(2, BLOCK);
    if (fed) fed->setSize(2, n);
    static const int notes[] = { 36, 48, 55, 60 };
    for (int at = 0; at < n; at += BLOCK) {
        block.clear();
        juce::MidiBuffer midi;
        if (effect && !quiet) for (int i = 0; i < BLOCK; ++i) {
            const double t = double(at + i) / RATE, gate = t < seconds * 0.5 ? std::min(1., std::fmod(t, 0.5) < 0.3 ? 1. : 0.) : 0;
            double v = 0; for (double f : { 110., 164.8, 277.2 }) v += std::fmod(t * f, 1.) * 2 - 1;
            block.setSample(0, i, float(v * gate * 0.08)); block.setSample(1, i, float(v * gate * 0.07));
        }
        const bool drums = p.getName().endsWith("Machine"); // (sixteen pads, one after another; or four notes, the last struck hard)
        if (!effect && !quiet) for (int k = 0; k < (drums ? 16 : 4); ++k) {
            const double when = 0.02 + (drums ? 0.1 : 0.3) * k; const int note = drums ? 36 + k : notes[k];
            const int on = int(when * RATE), off = int((when + 0.5) * RATE);
            if (on >= at && on < at + BLOCK) midi.addEvent(juce::MidiMessage::noteOn(1, note, juce::uint8(k % 4 == 3 ? 124 : 96)), on - at);
            if (off >= at && off < at + BLOCK) midi.addEvent(juce::MidiMessage::noteOff(1, note), off - at);
        }
        if (fed) for (int c = 0; c < 2; ++c) fed->copyFrom(c, at, block, c, 0, BLOCK);
        p.processBlock(block, midi);
        for (int c = 0; c < 2; ++c) out.copyFrom(c, at, block, c, 0, BLOCK);
    }
    return out;
}
double level(const Sound& s) { double e = 0; for (int c = 0; c < 2; ++c) for (int i = 0; i < s.getNumSamples(); ++i) e += double(s.getSample(c, i)) * s.getSample(c, i); return std::sqrt(e / (2. * s.getNumSamples())); }
bool finite(const Sound& s) { for (int c = 0; c < 2; ++c) for (int i = 0; i < s.getNumSamples(); ++i) if (!std::isfinite(s.getSample(c, i))) return false; return true; }
/** how far apart two sounds are, as a part of the louder: 0 the same */
double apart(const Sound& a, const Sound& b) { Sound d(a); for (int c = 0; c < 2; ++c) d.addFrom(c, 0, b, c, 0, d.getNumSamples(), -1.f); return level(d) / std::max(1e-9, std::max(level(a), level(b))); }
double dB(double v) { return 20 * std::log10(std::max(v, 1e-9)); }

struct Check {
    juce::AudioPluginFormatManager formats;
    juce::File pictures, wavs;
    bool bad = false;
    juce::PluginDescription what;
    std::unique_ptr<juce::AudioPluginInstance> fresh() {
        juce::String error;
        auto p = formats.createPluginInstance(what, RATE, BLOCK, error);
        if (!p) { std::cout << "  " << error << "\n"; return nullptr; }
        p->setNonRealtime(true); if (auto* c = p->getAudioUnitClient()) { const UInt32 yes = 1; AudioUnitSetProperty(c->getAudioUnitHandle(), kAudioUnitProperty_OfflineRender, kAudioUnitScope_Global, 0, &yes, sizeof yes); } // (JUCE tells a VST3 that it is not played live, but not an Audio Unit)
        p->enableAllBuses(); p->prepareToPlay(RATE, BLOCK);
        return p;
    }
    /** from silence, as a render begins: the same again each time */
    std::unique_ptr<juce::AudioPluginInstance> at(const juce::MemoryBlock& state) { auto p = fresh(); if (p) { p->setStateInformation(state.getData(), int(state.getSize())); render(*p, 0.1, false, true); } return p; }
    void wrong(const juce::String& s) { std::cout << "  WRONG: " << s << "\n"; bad = true; }

    void picture(juce::AudioPluginInstance& p, const juce::String& name) {
        std::unique_ptr<juce::AudioProcessorEditor> ed(p.createEditorAndMakeActive());
        if (!ed) { wrong("no window"); return; }
        juce::DocumentWindow w(name, juce::Colours::black, 0, false);
        w.setUsingNativeTitleBar(true); w.setContentNonOwned(ed.get(), true); w.setTopLeftPosition(60, 60); w.addToDesktop(); w.setVisible(true);
        std::cout << "  window " << ed->getWidth() << " x " << ed->getHeight() << "\n";
        juce::MessageManager::getInstance()->runDispatchLoopUntil(5000);
        NSView* top = (__bridge NSView*) w.getPeer()->getNativeHandle();
        __block WKWebView* web = nil;
        __block void (^look)(NSView*) = nil;
        void (^walk)(NSView*) = ^(NSView* v) { if ([v isKindOfClass:[WKWebView class]]) web = (WKWebView*) v; for (NSView* q in v.subviews) look(q); };
        look = walk; look(top); look = nil;
        if (web == nil) for (NSWindow* q in NSApp.windows) { look = walk; look(q.contentView); look = nil; }
        if (web == nil) { wrong("no page in its window"); ed.reset(); return; }
        __block bool done = false;
        const juce::File to = pictures.getChildFile(name + ".png");
        [web evaluateJavaScript:@"JSON.stringify({w:innerWidth,h:innerHeight,ready:!!window.S88Ready,errors:window.S88Errors||[],cut:(window.S88Cut?S88Cut():[])})" completionHandler:^(id r, NSError* e) {
            const juce::String said = juce::String::fromUTF8([[r description] UTF8String] ?: "nothing");
            std::cout << "  page " << said << "\n";
            if (!said.contains("\"ready\":true") || !said.contains("\"errors\":[]") || !said.contains("\"cut\":[]")) wrong("the page");
            [web takeSnapshotWithConfiguration:nil completionHandler:^(NSImage* img, NSError*) {
                if (img != nil) { NSBitmapImageRep* rep = [NSBitmapImageRep imageRepWithData:img.TIFFRepresentation]; [[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:@(to.getFullPathName().toRawUTF8()) atomically:YES]; }
                done = true;
            }];
        }];
        for (int i = 0; i < 100 && !done; ++i) juce::MessageManager::getInstance()->runDispatchLoopUntil(50);
        // by its page: another preset, a parameter, a number in the song that is no parameter, a note
        const bool west = name == "West Distributor", effect = !what.isInstrument;
        [web evaluateJavaScript:@"S88Page.pick(1); setTimeout(() => { S88Page.turn(0, 0.3); setTimeout(() => S88Page.note(48, 100), 200); }, 900); 0" completionHandler:nil];
        juce::MessageManager::getInstance()->runDispatchLoopUntil(2000);
        const double heard = level(render(p, 1, false, true));
        juce::MemoryBlock was, now; p.getStateInformation(was);
        if (!west) [web evaluateJavaScript:@"S88Page.edit([[['tracks', 0, 'midiCh'], 7]]); 0" completionHandler:nil];
        juce::MessageManager::getInstance()->runDispatchLoopUntil(500); p.getStateInformation(now);
        const float at = p.getParameters()[0]->getValue(); const int steps = p.getParameters()[0]->getNumSteps();
        std::cout << "  by its page: preset " << p.getProgramName(p.getCurrentProgram()) << ", " << p.getParameters()[0]->getName(40) << " " << p.getParameters()[0]->getCurrentValueAsText() << (effect ? juce::String() : ", a note " + juce::String(dB(heard), 1) + " dB") << "\n";
        if (p.getCurrentProgram() != 1) wrong("its page does not change the preset"); if (std::fabs(at - 0.3f) > (steps < 20 ? 0.3f : 0.01f) && p.getParameters()[0]->getText(0.3f, 40) != p.getParameters()[0]->getText(at, 40)) wrong("its page does not turn a parameter");
        if (!effect && heard < 0.0005) wrong("its page does not play a note"); if (!west && was == now) wrong("its page does not change the song");
        if (!west) { // what it did to a preset that has gone since is not done to this one
            juce::MemoryBlock a, b; p.getStateInformation(a); [web evaluateJavaScript:@"S88Page.ask('change', S88Page.changes - 1, JSON.stringify([[['tracks', 0, 'midiCh'], 3]]), '', '{}'); 0" completionHandler:nil]; pump(300); p.getStateInformation(b); if (a != b) wrong("its page changes a preset that it was not looking at"); }
        if (name.endsWith("Machine")) pads(p, web);
        w.clearContentComponent(); ed.reset();
    }

    /** each pad of a drum machine's page, pressed low: the drum its MIDI note plays; and pressed near the top, an accent */
    void pads(juce::AudioPluginInstance& p, WKWebView* web) {
        juce::MemoryBlock st; const auto say = [&](NSString* js) { [web evaluateJavaScript:js completionHandler:nil]; juce::MessageManager::getInstance()->runDispatchLoopUntil(250); };
        p.setCurrentProgram(0); render(p, .1, false, true); juce::MessageManager::getInstance()->runDispatchLoopUntil(400); // (the first kit has no drive, which would hold an accent down)
        for (auto* q : p.getParameters()) if (q->getName(40) == "Accent") q->setValue(1.f);
        render(p, 1, false, true); p.getStateInformation(st);
        const auto print = [](const Sound& s) { std::vector<double> r; double e = 1e-12; const float* x = s.getReadPointer(0); const int n = s.getNumSamples(); for (int i = 0; i < n; ++i) e += double(x[i]) * x[i]; for (int lag : { 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233 }) { double c = 0; for (int i = lag; i < n; ++i) c += double(x[i]) * x[i - lag]; r.push_back(c / e); } double g = 0; int half = 0; while (half < n && g < .9 * e) { g += double(x[half]) * x[half]; ++half; } r.push_back(std::log10(double(std::max(1, half)) / RATE)); return r; }; // (a sound's colour and how long it is, whatever its loudness or its noise)
        const auto key = [&](int note, int velocity) { auto q = at(st); Sound b(2, BLOCK), out(2, BLOCK * 60); for (int i = 0; i < 60; ++i) { b.clear(); juce::MidiBuffer m; if (i == 0) m.addEvent(juce::MidiMessage::noteOn(1, note, juce::uint8(velocity)), 0); q->processBlock(b, m); for (int c = 0; c < 2; ++c) out.copyFrom(c, i * BLOCK, b, c, 0, BLOCK); } return out; };
        const auto press = [&](int k, double height) { render(p, 6, false, true); say([NSString stringWithFormat:@"{ const e = document.querySelectorAll('.pad')[%d], r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + 9, clientY: r.top + r.height * %f })); } 0", k, height]); return render(p, 60. * BLOCK / RATE + .0001, false, true); };
        const int n = what.name.startsWith("Boom") ? 16 : 11; std::vector<std::vector<double>> keys; for (int k = 0; k < n; ++k) keys.push_back(print(key(36 + k, 100)));
        juce::StringArray off, lifts; double least = 1e9;
        for (int k = 0; k < n; ++k) {
            const Sound low = press(k, .7), top = press(k, .1); const auto is = print(low); int best = -1; double near = 1e9;
            for (int j = 0; j < n; ++j) { double d = 0; for (size_t i = 0; i < is.size(); ++i) d += std::pow(is[i] - keys[size_t(j)][i], 2); if (d < near) { near = d; best = j; } }
            if (best != k) off.add(juce::String(k + 1) + " as " + juce::String(best + 1)); lifts.add(juce::String(dB(level(top)) - dB(level(low)), 1)); least = std::min(least, dB(level(top)) - dB(level(low)));
        }
        std::cout << "  its pads: " << (off.isEmpty() ? "each plays its own note's drum" : "WRONG DRUM " + off.joinIntoString(", ")) << "; near the top, dB louder: " << lifts.joinIntoString(" ") << "\n";
        if (!off.isEmpty()) wrong("a pad plays another drum"); if (least < 2) wrong("a pad's accent is no louder");
    }

    // ---------------------------------------------------------------- as a program plays it
    /** ready to be played live, as a program does it: told so, and with no more said of its blocks than BLOCK */
    std::unique_ptr<juce::AudioPluginInstance> playing(const juce::MemoryBlock* state = nullptr) {
        juce::String error; auto p = formats.createPluginInstance(what, RATE, BLOCK, error); if (!p) { wrong(error); return p; }
        p->setNonRealtime(false); p->enableAllBuses(); if (state) p->setStateInformation(state->getData(), int(state->getSize()));
        p->prepareToPlay(RATE, BLOCK); pump(60); return p;
    }
    static void pump(int ms) { juce::MessageManager::getInstance()->runDispatchLoopUntil(ms); }
    using Notes = std::function<void(juce::MidiBuffer&, int from, int length)>;
    /** N samples of it on a thread of its own, in blocks as SIZES says over and over, with FEED going in */
    static Sound thread(juce::AudioPluginInstance& p, int n, const std::vector<int>& sizes, const Notes& notes = {}, const Sound* feed = nullptr, bool bypassed = false) {
        Sound out(2, n); out.clear();
        std::thread t([&] {
            for (int at = 0, k = 0; at < n; ++k) {
                const int len = std::min(n - at, sizes[size_t(k) % sizes.size()]); Sound b(2, len); b.clear(); juce::MidiBuffer m;
                if (feed) for (int c = 0; c < 2; ++c) b.copyFrom(c, 0, *feed, c, at, len);
                if (notes) notes(m, at, len);
                if (bypassed) p.processBlockBypassed(b, m); else p.processBlock(b, m);
                for (int c = 0; c < 2; ++c) out.copyFrom(c, at, b, c, 0, len);
                at += len;
            }
        });
        t.join(); return out;
    }
    static Notes once(const juce::MidiMessage& msg, int at) { return [=](juce::MidiBuffer& m, int from, int len) { if (at >= from && at < from + len) m.addEvent(msg, at - from); }; }
    static Sound part(const Sound& s, int from, int n) { Sound o(2, n); for (int c = 0; c < 2; ++c) o.copyFrom(c, 0, s, c, from, n); return o; }

    void live(const juce::MemoryBlock& first) {
        const bool effect = !what.isInstrument, west = what.name == "West Distributor"; juce::StringArray said;
        Sound saws(2, 48000); for (int i = 0; i < saws.getNumSamples(); ++i) { const double t = i / RATE; const float v = float((std::fmod(t * 110, 1.) + std::fmod(t * 277.2, 1.) - 1) * .2 * (std::fmod(t, .4) < .2)); saws.setSample(0, i, v); saws.setSample(1, i, v * .8f); }
        const Notes tune = [&](juce::MidiBuffer& m, int from, int len) { if (!effect) for (int k = 0; k < 6; ++k) { once(juce::MidiMessage::noteOn(1, 48 + k, juce::uint8(100)), 500 + 7000 * k)(m, from, len); once(juce::MidiMessage::noteOff(1, 48 + k), 5500 + 7000 * k)(m, from, len); } };
        const Sound* feed = effect ? &saws : nullptr;

        { // blocks of any length up to what it was told. (Over it, JUCE's own VST3 wrapper writes past its buffer, before the shell is asked: plugins/shell-check.cpp does that)
            auto a = playing(&first), b = playing(&first); if (!a || !b) return;
            const Sound even = thread(*a, 48000, { BLOCK }, tune, feed), odd = thread(*b, 48000, { 512, 37, 1, 300, 511 }, tune, feed);
            const double d = apart(even, odd), up = dB(level(odd)) - dB(level(even)); said.add("uneven blocks " + juce::String(d * 100, 1) + "% apart, " + juce::String(up, 2) + " dB");
            if (!finite(odd) || std::fabs(up) > 3) wrong("in blocks of changing length it sounds different: " + juce::String(d * 100, 1) + "%, " + juce::String(up, 1) + " dB");
        }
        double self = 0; // (what it plays with no key down)
        if (!effect) {
            auto a = playing(&first); const Sound alone = thread(*a, 48000, { BLOCK }); self = level(alone); const float hiss = std::max(1e-6f, alone.getMagnitude(0, 48000) * 4); const double least = std::max(.0005, self * 2);
            if (self < 1e-4) { auto q = playing(&first); const Sound s = thread(*q, 4800, { BLOCK }, once(juce::MidiMessage::noteOn(1, 48, juce::uint8(110)), 500)); int i = 0; while (i < 4800 && std::fabs(s.getSample(0, i)) < hiss && std::fabs(s.getSample(1, i)) < hiss) ++i; said.add("a note at 500 begins at " + juce::String(i) + " (" + juce::String(q->getLatencySamples()) + " late)"); if (i < 500) wrong("a note begins before its sample"); if (i > 500 + q->getLatencySamples() + 480) wrong("a note begins late"); }
            const auto quiet = [&](juce::AudioPluginInstance& p, const juce::String& after) { thread(p, 48000 * 6, { BLOCK }); const double v = level(thread(p, 24000, { BLOCK })); if (v > least) wrong(after + " it still sounds, " + juce::String(dB(v), 1) + " dB"); };
            { // a note, and a pedal, let go while it is bypassed
                auto p = playing(&first); thread(*p, 9600, { BLOCK }, [&](juce::MidiBuffer& m, int f, int l) { once(juce::MidiMessage::controllerEvent(1, 64, 127), 0)(m, f, l); for (int k : { 48, 55 }) once(juce::MidiMessage::noteOn(1, k, juce::uint8(100)), 10)(m, f, l); once(juce::MidiMessage::noteOff(1, 55), 5000)(m, f, l); });
                const Sound off = thread(*p, 9600, { BLOCK }, [&](juce::MidiBuffer& m, int f, int l) { once(juce::MidiMessage::noteOff(1, 48), 900)(m, f, l); once(juce::MidiMessage::controllerEvent(1, 64, 0), 1000)(m, f, l); if (west) once(juce::MidiMessage::allNotesOff(1), 1100)(m, f, l); }, nullptr, true);
                if (level(part(off, 4800, 4800)) > 0) wrong("bypassed, it sounds"); quiet(*p, "after a note let go while bypassed");
            }
            { // two thousand notes in a block, the last of them let go
                auto p = playing(&first); thread(*p, BLOCK, { BLOCK }, [&](juce::MidiBuffer& m, int, int) { for (int i = 0; i < 1000; ++i) { m.addEvent(juce::MidiMessage::noteOn(1, 40 + i % 24, juce::uint8(90)), i / 2); m.addEvent(juce::MidiMessage::noteOff(1, 40 + i % 24), i / 2 + (i > 990 ? 1 : 0)); } if (west) m.addEvent(juce::MidiMessage::allNotesOff(1), BLOCK - 1); });
                quiet(*p, "after 2000 events in a block"); }
            if (west) { // it plays on by itself, until the host stops or resets it
                struct Head : juce::AudioPlayHead { std::atomic<bool> on { true }; juce::Optional<PositionInfo> getPosition() const override { PositionInfo i; i.setIsPlaying(on); i.setBpm(120.); i.setPpqPosition(0.); i.setTimeInSamples(juce::int64(0)); return i; } } head;
                // (JUCE, as a host, does not pass a reset on to an Audio Unit: it is asked for as a music program asks)
                const auto reset = [](juce::AudioPluginInstance& p) { if (auto* au = p.getAudioUnitClient()) AudioUnitReset(au->getAudioUnitHandle(), kAudioUnitScope_Global, 0); else p.reset(); };
                for (const bool stop : { true, false }) { auto p = playing(&first); p->setPlayHead(&head); head.on = true; const double before = level(thread(*p, 48000, { BLOCK }, once(juce::MidiMessage::noteOn(1, 48, juce::uint8(100)), 0))); if (stop) head.on = false; else reset(*p); const double after = level(thread(*p, 9600, { BLOCK })); p->setPlayHead(nullptr); if (before < .001 || after > 0) wrong(stop ? "it plays on when the host has stopped" : "it plays on after a reset"); }
                said.add("it stops with the host");
            }
        } else { // bypassed: what goes in, as late as it says
            auto p = playing(&first); thread(*p, 9600, { BLOCK }, {}, &saws); const int late = p->getLatencySamples(); const Sound off = thread(*p, 24000, { 512, 100, 333 }, {}, &saws, true);
            double most = 0; for (int c = 0; c < 2; ++c) for (int i = 1000; i < 24000; ++i) most = std::max(most, double(std::fabs(off.getSample(c, i) - saws.getSample(c, i - late)))); said.add("bypassed, the input " + juce::String(late) + " samples late, " + juce::String(most, 6) + " off"); if (most > 1e-6) wrong("bypassed, the input is changed or not as late as it says");
        }
        { // presets and parameters from the audio's own thread, with nobody on the message thread meanwhile: the last word wins
            const int n = what.numInputChannels >= 0 ? playing()->getNumPrograms() : 0; auto p = playing(); auto* knob = p->getParameters()[0]; const float to = knob->getValue() > .5f ? .25f : .75f;
            const auto ask = [&](const std::function<void()>& f) { std::thread t([&] { Sound b(2, BLOCK); b.clear(); juce::MidiBuffer m; f(); p->processBlock(b, m); }); t.join(); };
            ask([&] { p->setCurrentProgram(n - 1); }); ask([&] { p->setCurrentProgram(0); }); pump(150); ask([] {});
            if (p->getCurrentProgram() != 0) wrong("the preset asked for last is not the one it has"); if (steps(*p) != steps(*playing())) wrong("back at the first preset, another is there");
            // (JUCE's VST3 wrapper gives the plug-in a host's preset on the message thread, so after a parameter that came later: there the order is not ours to keep)
            if (what.pluginFormatName != "VST3") { ask([&] { p->setCurrentProgram(1); }); ask([&] { knob->setValue(to); }); pump(150); ask([] {}); pump(50);
            const juce::String want = knob->getText(to, 40), got = knob->getCurrentValueAsText(); if (p->getCurrentProgram() != 1 || got != want) wrong("a parameter moved after a preset is put back by it: " + got + ", not " + want); }
        }
        { // all at once: it is played on its thread while presets change, knobs turn, and the state is asked for and put back
            auto p = playing(&first); std::atomic<bool> on { true }; std::atomic<int> bad { 0 }, blocks { 0 };
            std::thread t([&] { juce::Random r(1); while (on) { const int len = 1 + r.nextInt(BLOCK); Sound b(2, len); b.clear(); juce::MidiBuffer m; if (effect) for (int i = 0; i < len; ++i) b.setSample(0, i, r.nextFloat() * .2f); for (int k = 0; k < 4; ++k) m.addEvent(juce::MidiMessage(k & 1 ? 0x80 : 0x90, 40 + r.nextInt(30), 90), r.nextInt(len)); if (r.nextInt(40) == 0) p->setCurrentProgram(r.nextInt(p->getNumPrograms())); p->getParameters()[r.nextInt(p->getParameters().size())]->setValue(r.nextFloat()); p->processBlock(b, m); for (int c = 0; c < 2; ++c) for (int i = 0; i < len; ++i) if (!std::isfinite(b.getSample(c, i))) ++bad; ++blocks; if (blocks % 8 == 0) std::this_thread::sleep_for(std::chrono::milliseconds(2)); } });
            for (int i = 0; i < 40; ++i) { juce::MemoryBlock m; p->getStateInformation(m); pump(20); if (i % 5 == 4) p->setStateInformation(m.getData(), int(m.getSize())); }
            on = false; t.join(); if (bad > 0) wrong("played while it is changed, it makes what is not a number"); said.add(juce::String(blocks.load()) + " blocks while it was changed");
        }
        std::cout << "  live: " << said.joinIntoString("; ") << "\n";
    }
    /** where all its parameters stand, as text */
    static juce::String steps(juce::AudioPluginInstance& p) { juce::String s; for (auto* q : p.getParameters()) if (!q->getName(40).startsWithIgnoreCase("MIDI CC")) s << q->getCurrentValueAsText() << " "; return s; }
    double loose = .02; // (how far apart two takes of the same may be)

    /** an Audio Unit where it was built, known to this program alone: the system need not have it installed */
    static juce::String registered(const juce::File& file) {
        NSBundle* b = [NSBundle bundleWithPath:@(file.getFullPathName().toRawUTF8())]; NSDictionary* c = [b.infoDictionary[@"AudioComponents"] firstObject];
        if (c == nil || ![b load]) return {};
        auto* make = reinterpret_cast<AudioComponentFactoryFunction>(CFBundleGetFunctionPointerForName((__bridge CFBundleRef) CFBridgingRelease(CFBundleCreate(nullptr, (__bridge CFURLRef) b.bundleURL)), (__bridge CFStringRef) c[@"factoryFunction"]));
        if (make == nullptr) return {};
        const auto code = [](NSString* t) { OSType v = 0; for (NSUInteger i = 0; i < 4; ++i) v = v << 8 | OSType([t characterAtIndex:i]); return v; };
        const AudioComponentDescription d { code(c[@"type"]), code(c[@"subtype"]), code(c[@"manufacturer"]), 0, 0 };
        AudioComponentRegister(&d, (__bridge CFStringRef) c[@"name"], UInt32([c[@"version"] unsignedIntValue]), make);
        const auto s = [](NSString* t) { return juce::String::fromUTF8([t UTF8String]); };
        return "AudioUnit:" + juce::String([c[@"type"] isEqualToString:@"aumu"] ? "Synths/" : "Effects/") + s(c[@"type"]) + "," + s(c[@"subtype"]) + "," + s(c[@"manufacturer"]);
    }

    /** a drum machine: a note at 112 or harder is an accent, as loud as its Accent knob says; offline and live, in blocks of any size */
    void accents() {
        const auto strike = [&](float knob, int velocity, int block, bool live) {
            juce::String error; auto p = formats.createPluginInstance(what, RATE, block, error); Sound out(2, int(RATE)); out.clear(); if (!p) { wrong(error); return out; }
            p->setNonRealtime(!live); if (auto* c = p->getAudioUnitClient()) { const UInt32 yes = live ? 0 : 1; AudioUnitSetProperty(c->getAudioUnitHandle(), kAudioUnitProperty_OfflineRender, kAudioUnitScope_Global, 0, &yes, sizeof yes); }
            p->enableAllBuses(); p->prepareToPlay(RATE, block);
            const auto turn = [&] { for (auto* q : p->getParameters()) if (q->getName(40) == "Accent") q->setValue(knob); };
            Sound b(2, block); juce::MidiBuffer none; turn();
            for (int i = 0; i < 8; ++i) { if (live) juce::MessageManager::getInstance()->runDispatchLoopUntil(25); b.clear(); p->processBlock(b, none); } // (live: the knob reaches the song by the plug-in's own timer)
            for (int at = 0; at + block <= out.getNumSamples(); at += block) { b.clear(); juce::MidiBuffer m; if (1034 >= at && 1034 < at + block) m.addEvent(juce::MidiMessage::noteOn(1, 37, juce::uint8(velocity)), 1034 - at); p->processBlock(b, m); for (int c = 0; c < 2; ++c) out.copyFrom(c, at, b, c, 0, block); }
            return out;
        };
        juce::StringArray said;
        for (const bool live : { false, true }) for (const int block : { 1, 64, 517 }) {
            const juce::String how = (live ? "live, " : "") + juce::String("blocks of ") + juce::String(block); const double none = level(strike(0, 120, block, live)), full = level(strike(1, 120, block, live)), soft = apart(strike(0, 111, block, live), strike(1, 111, block, live));
            said.add(how + " " + juce::String(dB(full) - dB(none), 1)); if (none < 0.0001 || dB(full) - dB(none) < 2) wrong("an accent is no louder, " + how); if (soft > 0.001) wrong("the Accent knob moves a soft note, " + how);
        }
        std::cout << "  an accent at full, dB louder: " << said.joinIntoString("; ") << "\n";
    }

    void run(const juce::File& file) {
        juce::OwnedArray<juce::PluginDescription> found;
        const juce::String name = file.hasFileExtension("component") ? registered(file) : file.getFullPathName();
        for (auto* f : formats.getFormats()) if (f->fileMightContainThisPluginType(name)) f->findAllTypesForFile(found, name);
        std::cout << file.getFileNameWithoutExtension() << "\n";
        if (found.isEmpty()) { wrong("it does not open"); return; }
        what = *found[0];
        auto p = fresh(); if (!p) { wrong("it does not open"); return; }
        const bool effect = !what.isInstrument;
        const int n = p->getNumPrograms();
        std::cout << "  " << kindOf(what) << ", version " << what.version << ", " << p->getParameters().size() << " parameters, " << n << " presets\n";
        const double secs = 3;
        std::vector<Sound> sounds; std::vector<juce::MemoryBlock> states;
        double lo = 1e9, hi = 0, worst = 0; juce::String worstAt;
        for (int i = 0; i < n; ++i) {
            auto q = fresh(); q->setCurrentProgram(i); render(*q, 0.1, false, true);
            juce::MemoryBlock st; q->getStateInformation(st);
            auto a = at(st); sounds.push_back(render(*a, secs, effect)); states.push_back(st);
            const double v = level(sounds.back()); lo = std::min(lo, v); hi = std::max(hi, v);
            const juce::String name = q->getProgramName(i);
            if (!finite(sounds.back())) wrong(name + " is not a number"); else if (v < 0.0005) wrong(name + " is silent (" + juce::String(dB(v), 1) + " dB)");
            if (sounds.back().getMagnitude(0, sounds.back().getNumSamples()) > 1.5f) wrong(name + " clips at " + juce::String(sounds.back().getMagnitude(0, sounds.back().getNumSamples()), 2));
            // (moved, then kept: what a session saves and opens again)
            q = fresh(); q->setCurrentProgram(i); auto* ps = q->getParameters()[0]; ps->setValue(ps->getValue() > 0.5f ? 0.2f : 0.8f); render(*q, 0.1, false, true);
            juce::MemoryBlock kept; q->getStateInformation(kept);
            auto b = at(kept); const double d = apart(render(*q, secs, effect), render(*b, secs, effect)); if (d > worst) { worst = d; worstAt = name; } // (the one it was taken from, and the one it was put into: both at the same moment of their lives, for what drifts by itself)
            if (b->getParameters()[0]->getCurrentValueAsText() != ps->getText(ps->getValue(), 128)) wrong(name + ": a moved parameter does not come back");
            if (wavs != juce::File()) { juce::WavAudioFormat wf; const auto to = wavs.getChildFile(what.name + " " + juce::String(i + 1).paddedLeft('0', 2) + ".wav"); to.deleteFile(); std::unique_ptr<juce::OutputStream> os = to.createOutputStream(); if (auto wr = wf.createWriterFor(os, juce::AudioFormatWriterOptions {}.withSampleRate(RATE).withNumChannels(2).withBitsPerSample(16))) wr->writeFromAudioSampleBuffer(sounds.back(), 0, sounds.back().getNumSamples()); }
        }
        std::cout << "  each preset"; for (int i = 0; i < n; ++i) std::cout << (i ? ", " : " ") << p->getProgramName(i) << " " << juce::String(dB(level(sounds[size_t(i)])), 1); std::cout << "\n";
        std::cout << "  levels "<< juce::String(dB(lo), 1) << " to " << juce::String(dB(hi), 1) << " dB; the state back again: " << juce::String(worst * 100, 3) << "% from what it was taken from\n";
        if (worst > loose) wrong("a state put back does not sound as it did: " + worstAt);
        for (int i = 0; i < n; ++i) for (int j = i + 1; j < n; ++j) if (apart(sounds[size_t(i)], sounds[size_t(j)]) < 0.02) wrong(p->getProgramName(i) + " and " + p->getProgramName(j) + " are the same");
        // the parameters a host shows first, in the presets until one hears it (plugins/settings-check.cpp moves every one there is)
        juce::StringArray deaf;
        for (int k = 0; k < std::min(16, p->getParameters().size()); ++k) {
            const auto name = p->getParameters()[k]->getName(40);
            if (name.startsWithIgnoreCase("MIDI CC") || name == "Program" || name == "Bypass") continue;
            double most = 0;
            for (int i = 0; i < n && most < 0.01; i += std::max(1, n / 8)) {
                auto a = at(states[size_t(i)]), b = at(states[size_t(i)]);
                a->getParameters()[k]->setValue(0.f); b->getParameters()[k]->setValue(1.f); render(*a, 0.1, false, true); render(*b, 0.1, false, true);
                most = std::max(most, apart(render(*a, 2, effect), render(*b, 2, effect)));
            }
            if (most < 0.01) deaf.add(name);
        }
        std::cout << "  " << (deaf.isEmpty() ? juce::String("every one of the first is heard") : "not heard: " + deaf.joinIntoString(", ")) << "\n";
        if (!effect) { auto a = at(states[0]); const double hush = level(render(*a, 4, false, true)); if (hush > 0.0005) std::cout << "  it plays by itself, " << juce::String(dB(hush), 1) << " dB\n"; }
        live(states[0]);
        if (what.name.endsWith("Machine")) accents();
        if (effect) {
            auto a = fresh(); const double hush = level(render(*a, 1, true, true)); if (hush > 0.001) wrong("it sounds with nothing going in: " + juce::String(dB(hush), 1) + " dB");
            auto b = fresh(); for (auto* q : b->getParameters()) { if (q->getName(40).endsWithIgnoreCase("mix")) q->setValue(0.f); if (q->getName(40) == "Output") q->setValue(1.f); }
            render(*b, 0.2, true, true); Sound in, out = render(*b, 2, true, false, &in); double best = 1e9; float gain = 1; int late = 0;
            for (int d = 0; d < 400; ++d) { double xy = 0, xx = 0, yy = 0; for (int i = 4800; i < 40000; ++i) { const double x = in.getSample(0, i - d), y = out.getSample(0, i); xy += x * y; xx += x * x; yy += y * y; } const double g = xy / std::max(1e-12, xx), e = std::sqrt(std::max(0., yy - g * xy) / std::max(1e-12, yy)); if (e < best) { best = e; gain = float(g); late = d; } }
            std::cout << "  the input with the mix at 0: " << juce::String(best * 100, 2) << "% changed, " << juce::String(dB(gain), 2) << " dB, " << late << " samples late (it tells the host " << b->getLatencySamples() << ")\n";
            if (late != b->getLatencySamples()) wrong("it is not as late as it tells the host");
            if (best > 0.03 || std::fabs(dB(gain)) > 1) wrong("the input does not come through unchanged");
        }
        if (pictures != juce::File()) { auto q = fresh(); q->setNonRealtime(false); picture(*q, what.name); }
    }
};
} // namespace

int main(int argc, char* argv[]) {
    juce::ScopedJuceInitialiser_GUI gui;
    [NSApplication sharedApplication]; [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
    Check c; juce::addDefaultFormatsToManager(c.formats);
    juce::Array<juce::File> files;
    for (int i = 1; i < argc; ++i) {
        const juce::String a = juce::String::fromUTF8(argv[i]);
        if (a == "--picture" && i + 1 < argc) { c.pictures = juce::File(juce::String::fromUTF8(argv[++i])); c.pictures.createDirectory(); }
        else if (a == "--wav" && i + 1 < argc) { c.wavs = juce::File(juce::String::fromUTF8(argv[++i])); c.wavs.createDirectory(); }
        else files.add(juce::File::getCurrentWorkingDirectory().getChildFile(a));
    }
    for (const auto& f : files) { c.run(f); std::cout.flush(); }
    std::cout << (c.bad ? "something is wrong\n" : "all is well\n");
    return c.bad ? 1 : 0;
}
