// Every plug-in's settings, without a music program: the shell (PluginShell.cpp) by itself, given each plug-in's baked data in turn.
//   SettingsCheck BAKED [ID ...]        ctest's plugin_settings. BAKED is the folder plugins/bake.mjs wrote
//                                       (each setting at its ends and its middle, read back, as text both ways, moved while it sounds,
//                                       saved and opened, and by a hand on the page and by the host)
//   SettingsCheck BAKED --cost [ID ...] how long each takes to open, and what it costs while nothing plays
// The shell reads what it is once, so each plug-in is a process of its own: this program starts itself again for each.
#ifdef S88_CORE_CHECK
#include "TestCore.h"
#else
#include "PluginShell.cpp"
#endif
#include <iostream>
#include <map>
#include <sys/resource.h>

namespace {
#ifndef S88_CORE_CHECK
juce::File baked; // (the folder of the one this process is)
const char* embedded(const juce::String& name, int& size) {
    static std::map<juce::String, juce::MemoryBlock> have;
    auto& b = have[name];
    if (b.isEmpty()) baked.getChildFile(name).loadFileAsData(b);
    size = int(b.getSize());
    return b.isEmpty() ? nullptr : static_cast<const char*>(b.getData());
}
#endif
constexpr double RATE = 48000;
constexpr int BLOCK = 512;
using Sound = juce::AudioBuffer<float>;
double now() { return juce::Time::getMillisecondCounterHiRes(); }
void pump(int ms) { juce::MessageManager::getInstance()->runDispatchLoopUntil(ms); }
std::unique_ptr<ShellProcessor> made(bool live = false) {
    auto p = std::make_unique<ShellProcessor>();
#ifndef S88_CORE_CHECK
    p->setNonRealtime(!live);
    p->enableAllBuses(); p->setRateAndBufferSizeDetails(RATE, BLOCK);
#endif
    p->prepareToPlay(RATE, BLOCK);
#ifdef S88_CORE_CHECK
    // Main-thread preset loads here. The offline timestamp bank is tested by lab-check.
    p->setNonRealtime(!live);
    p->running = p->is.id == "clockwork";
    if (!p->ready) throw std::runtime_error("Cannot load " + p->is.id);
#endif
    return p;
}
#ifndef S88_CORE_CHECK
#include "CheckPhrase.h"
// Render the previous processor directly. This avoids building a separate
// framework and wrapper for every row in the comparison bank.
int reference(juce::File folder) {
    if (!folder.createDirectory().wasOk()) return 1;
    const int n = made()->getNumPrograms();
    for (int i = 0; i < n; ++i) {
        auto p = made();
        p->setCurrentProgram(i);
        render(*p, .1, false, true);
        juce::MemoryBlock state;
        p->getStateInformation(state);
        auto q = made();
        q->setStateInformation(state.getData(), int(state.getSize()));
        render(*q, .1, false, true);
        if (!writeFloats(folder, q->getName(), i, render(*q, 3, product().effect()))) return 1;
    }
    return n ? 0 : 1;
}
#endif
/** what it costs: to open it, to play silence, and to stand open with nothing asked of it */
void cost() {
    std::vector<double> ms;
    for (int i = 0; i < 7; ++i) { const double from = now(); auto p = made(true); ms.push_back(now() - from); }
    const double first = ms[0]; std::sort(ms.begin(), ms.end());
    auto p = made(true); pump(300);
    Sound b(2, BLOCK); juce::MidiBuffer none;
    const auto used = [] { rusage u {}; getrusage(RUSAGE_SELF, &u); return double(u.ru_utime.tv_sec + u.ru_stime.tv_sec) * 1000 + double(u.ru_utime.tv_usec + u.ru_stime.tv_usec) / 1000; };
    double from = used(); for (int i = 0; i < 940; ++i) { b.clear(); p->processBlock(b, none); } const double play = (used() - from) / (940. * BLOCK / RATE * 1000) * 100;
    from = used(); pump(4000); const double idle = (used() - from) / 4000 * 100;
    std::cout << juce::String(product().id).paddedRight(' ', 18) << " settings " << p->params.size() << "  opens in " << juce::String(ms[3], 1) << " ms (the first " << juce::String(first, 1) << ")  playing silence " << juce::String(play, 2) << "%  standing open " << juce::String(idle, 2) << "% of a core" << std::endl;
}
#ifndef S88_ONLY_COST
bool bad = false;
void wrong(const juce::String& s) { std::cout << "  WRONG: " << s << std::endl; bad = true; }
/** a note held, a drum struck now and then, or a tone put in; BEFORE is called as each block begins */
template <typename F> Sound play(ShellProcessor& p, int blocks, F&& before) {
    Sound out(2, blocks * BLOCK), b(2, BLOCK);
    for (int i = 0; i < blocks; ++i) {
        juce::MidiBuffer m; b.clear();
        if (p.is.effect()) for (int c = 0; c < 2; ++c) for (int n = 0; n < BLOCK; ++n) b.setSample(c, n, .25f * float(std::sin((i * BLOCK + n) * 110 / RATE * juce::MathConstants<double>::twoPi)));
        else if (p.is.id == "drums" || p.is.kind == "drums") {
            if (i % 12 == 0) for (int k = 36; k < 52; ++k)
                m.addEvent(juce::MidiMessage::noteOn(1,k,100.f/127),0);
        }
        else if (i == 0) m.addEvent(juce::MidiMessage::noteOn(1, 48, juce::uint8(100)), 0);
        before(i); p.processBlock(b, m);
        for (int c = 0; c < 2; ++c) out.copyFrom(c, i * BLOCK, b, c, 0, BLOCK);
    }
    return out;
}
bool fine(const Sound& s) { for (int c = 0; c < 2; ++c) for (int i = 0; i < s.getNumSamples(); ++i) if (!std::isfinite(s.getSample(c, i)) || std::fabs(s.getSample(c, i)) > 8) return false; return true; }
/** How far the sound jumps once a block, over and above how it goes on either side of that place: a value that moves in steps, a step a
    block, is heard as a buzz of just this. Wherever in the block the step falls (what comes later in the sound may hold it back), it is at
    the same place in most of them, so the place where most of them jump furthest is taken, and there what three in four are within */
double jump(const Sound& s, int from) {
    double worst = 0;
    std::vector<double> all;
    for (int off = 0; off < BLOCK; ++off) {
        all.clear();
        for (int c = 0; c < 2; ++c) for (int at = from + off; at + 16 < s.getNumSamples(); at += BLOCK) {
            const float* x = s.getReadPointer(c); const auto d = [&](int i) { return std::fabs(double(x[i]) - x[i - 1]); };
            const double here = d(at); double near = 0; for (int j = 1; j <= 8 && near < here; ++j) near = std::max({ near, d(at - j), d(at + j) });
            all.push_back(std::max(0., here - near));
        }
        std::nth_element(all.begin(), all.begin() + long(all.size() * 3 / 4), all.end()); worst = std::max(worst, all[all.size() * 3 / 4]);
    }
    return worst;
}
struct Host : juce::AudioProcessorListener {
    std::vector<juce::String> heard;
    void audioProcessorParameterChanged(juce::AudioProcessor*, int k, float v) override { heard.push_back("=" + juce::String(k) + " " + juce::String(v, 3)); }
    void audioProcessorChanged(juce::AudioProcessor*, const ChangeDetails&) override {}
    void audioProcessorParameterChangeGestureBegin(juce::AudioProcessor*, int k) override { heard.push_back("(" + juce::String(k)); }
    void audioProcessorParameterChangeGestureEnd(juce::AudioProcessor*, int k) override { heard.push_back(")" + juce::String(k)); }
};
constexpr double JUMP = .01; // (of full scale, -40 dB)
int check() {
    const auto& is = product(); const size_t N = is.knobs.size();
    auto resident = made();
    if (N == 0 || resident->getNumPrograms() < 2) return 1;
    const auto nothing = [](int) {};
    const auto to = [](ShellProcessor& p, size_t k, float x) { p.getParameters()[int(k)]->setValue(x); };
    { // what a host is told of them
        auto p = made(); const auto& all = p->getParameters(); if (size_t(all.size()) != N) wrong("the host sees another number of them");
        const Json reads = Json::parse(baked.getChildFile("settings.txt").loadFileAsString().toStdString())["reads"];
        for (size_t k = 0; k < N; ++k) {
            auto* a = all[k];
#ifdef S88_CORE_CHECK
            const auto& q = a->is();
#else
            const auto& q = is.knobs[k];
#endif
            const auto who = q.name + ": ";
            if (q.name.isEmpty() || q.brief.isEmpty()) wrong(who + "missing parameter name");
            if (a != p->params[k]) wrong(who + "out of its order"); if (a->getName(128) != q.name || a->getName(8) != q.brief) wrong(who + "its name is cut to " + a->getName(8));
            if (a->isDiscrete() != (q.steps > 0) || (q.steps > 0 && a->getNumSteps() != q.steps)) wrong(who + "its steps");
            const double at[] = { 0, .25, .5, .8, 1 };
            for (int i = 0; i < 5; ++i) {
                const auto t = a->getText(float(at[i]), 0); const juce::String page(reads[int(k)][i].str()); if (t != page) wrong(who + "it reads \"" + t + "\" to the host and \"" + page + "\" on the page");
                a->setValue(float(at[i])); const float back = a->getValueForText(t); if (const auto u = a->getText(back, 0); u != t) wrong(who + "\"" + t + "\" typed gives \"" + u + "\"");
            }
        }
    }
    // Exercise every address in a song where its destination exists.
    std::vector<bool> checked(N);
    auto endpoints = [&](ShellProcessor& p, bool fuzz = false, bool delay = false) {
        for (const float x : { 0.f, 1.f, .5f }) {
            for (size_t k = 0; k < N; ++k) to(p, k, x);
            if (!fine(play(p, 24, nothing))) wrong("invalid sound at " + juce::String(x));
            for (size_t k = 0; k < N; ++k) {
                const auto& q = is.knobs[k];
                if (p.params[k]->get() != x) wrong(q.name + ": it does not stay at " + juce::String(x));
                double want = q.snap(x);
#ifdef S88_CORE_CHECK
                if (is.insert == "GRID") {
                    if ((q.slot == 157) != fuzz || (q.slot >= 213) != delay) continue;
                    want = p.params[k]->is().snap(x);
                }
#endif
                // A main and a detailed control can address the same field
                // on different scales. Read each as the last writer too.
                if (is.kind == "track") {
                    to(p, k, x == 0 ? 1.f : 0.f);
                    to(p, k, x);
                    if (p.params[k]->get() != x) wrong(q.name + ": turn did not stick");
                }
                const auto has = p.inSong(k);
                if (has < 0 && q.moves[0].sub.dump().find("\"id\"") != std::string::npos) continue;
                checked[k] = true;
                if (std::fabs(has - want) > .02)
                    wrong(q.name + ": at " + juce::String(want) + " the song has it at " + juce::String(has));
            }
        }
    };
    {
        auto p = made();
#ifdef S88_CORE_CHECK
        if (is.id == "drums") {
            for (int i = 0; i < p->getNumPrograms(); ++i) {
                p->pick(i);
                if (Json::parse(p->songText())["tracks"][0]["kit"].size() == 16) break;
            }
        }
        if (is.insert == "GRID") {
            for (const auto type : {"LOOPLAB", "FUZZLAB", "DELAYLAB"}) {
                for (const auto& [data, size] : is.bank) {
                    auto song = Json::parse(std::string_view(data,size))["song"];
                    auto slot = Lab::insert(song);
                    if (slot["type"].str() != type) continue;
                    auto row = Json::array();
                    for (int i = 0; i < Grid::capacity; ++i) {
                        slot.set("slotId",i);
                        slot.set("cell",i);
                        row.push(slot);
                    }
                    song.find("tracks")->at(0).set("inserts",row);
                    if (!p->change(p->changes.load(), {}, song.dump(), {})) return 1;
                    endpoints(*p, slot["type"].str() == "FUZZLAB", slot["type"].str() == "DELAYLAB");
                    break;
                }
            }
        } else
#endif
        endpoints(*p);
    }
    for (size_t k = 0; k < N; ++k)
        if (!checked[k] && is.kind != "drone") wrong(is.knobs[k].name + ": untested endpoint");
    double most = 0; juce::String which; int moved = 0;
    { // each by itself, there and back while it sounds
        auto still = made(); const auto plain = play(*still, 60, nothing); const double own = jump(plain, 16 * BLOCK);
        { auto rough = plain; for (int c = 0; c < 2; ++c) for (int i = 0; i < 60; ++i) rough.applyGain(c, i * BLOCK, BLOCK, i & 1 ? .8f : 1.f); std::cout << (jump(rough, 16 * BLOCK) > JUMP / 2 ? "" : "  (this preset is too quiet or too rough for the jump of a level by a fifth to be told: " + juce::String(jump(rough, 16 * BLOCK), 4) + ")\n"); }
        for (size_t k = 0; k < N; ++k) {
            auto p = made(); const float was = p->params[k]->get();
            const auto s = play(*p, 60, [&](int i) { if (i >= 16) { const float y = float(i - 16) / 22; to(*p, k, y < 1 ? y : std::max(0.f, 2 - y)); } });
            (void) was; if (!fine(s)) wrong(is.knobs[k].name + ": moved, it is not a sound");
            double apart = 0; for (int i = 16 * BLOCK; i < s.getNumSamples(); ++i) apart = std::max(apart, double(std::fabs(s.getSample(0, i) - plain.getSample(0, i)))); moved += apart > 1e-5; if (apart <= 1e-5 && juce::SystemStats::getEnvironmentVariable("S88_TELL", {}).isNotEmpty()) std::cout << "    (not heard: " << is.knobs[k].name << ")" << std::endl;
            const double j = jump(s, 16 * BLOCK) - own; if (juce::SystemStats::getEnvironmentVariable("S88_TELL", {}).isNotEmpty() && j > JUMP / 4) std::cout << "    (" << is.knobs[k].name << " jumps " << j << (is.knobs[k].steps ? ", in steps" : "") << ")" << std::endl;
            if (is.knobs[k].steps > 0) continue; // (a switch is a switch)
            if (j > most) { most = j; which = is.knobs[k].name; } if (j > JUMP) wrong(is.knobs[k].name + ": moved, the sound jumps by " + juce::String(j, 4) + " at each block");
        }
    }
    { // saved and opened: the same settings, the same song, the same sound
        auto p = made(); juce::Random r(7); for (size_t k = 0; k < N; ++k) to(*p, k, r.nextFloat());
        juce::MemoryBlock b; p->getStateInformation(b); auto q = made(); q->setStateInformation(b.getData(), int(b.getSize()));
        for (size_t k = 0; k < N; ++k) if (q->params[k]->get() != p->params[k]->get()) wrong(is.knobs[k].name + ": saved, it does not come back");
        if (!is.west()) { play(*q, 1, nothing); q = made(); q->setStateInformation(b.getData(), int(b.getSize())); }
        auto again = made(); again->setStateInformation(b.getData(), int(b.getSize())); const auto x = play(*q, 60, nothing), y = play(*again, 60, nothing), z = play(*p, 60, nothing);
        double two = 0, one = 0, top = 1e-9; for (int c = 0; c < 2; ++c) for (int i = 0; i < x.getNumSamples(); ++i) { top = std::max(top, double(std::fabs(z.getSample(c, i)))); one = std::max(one, double(std::fabs(x.getSample(c, i) - y.getSample(c, i)))); two = std::max(two, double(std::fabs(x.getSample(c, i) - z.getSample(c, i)))); }
        if (q->songText() != p->songText()) wrong("saved and opened, its song is another"); if (std::max(one, two) > top * .001) wrong("saved and opened, it sounds otherwise (" + juce::String(two / top, 4) + " of its loudest)");
        // one saved before a setting was there
#ifdef S88_CORE_CHECK
        auto s=Json::parse(std::string_view(static_cast<const char*>(b.getData()),b.getSize()));
        auto song=Json::parse(s["song"].str()); auto fresh=made();
#else
        auto s = juce::ValueTree::readFromData(b.getData(), b.getSize()); Json song = Json::parse(s["song"].toString().toStdString()); auto fresh = made();
#endif
        const auto drop = [](Json& in, const Json& path) { Json up = Json::array(); for (size_t i = 0; i + 1 < path.size(); ++i) up.push(path[i]); const auto last = path[path.size() - 1].str(); if (auto* o = const_cast<Json*>(find(in, up)); o != nullptr && o->isObject()) { auto& m = o->members(); m.erase(std::remove_if(m.begin(), m.end(), [&](const auto& e) { return e.first == last; }), m.end()); } };
        for (size_t k = 0; k < N; ++k) if (is.knobs[k].since > 1) {
#ifdef S88_CORE_CHECK
            drop(s, Json::parse("[\"@"+is.knobs[k].id+"\"]"));
#else
            s.removeProperty(juce::Identifier("@" + is.knobs[k].id), nullptr);
#endif
            for (const Move& m : is.knobs[k].moves) if (is.west()) drop(song, Json::parse("[\"" + m.path[0].str() + "\"]")); else if (!m.rest.isNull()) { if (!m.sub.isArray()) drop(song, m.path); else { Json text = Json::parse(find(song, m.path)->str()); drop(text, m.sub); put(song, m.path, Json(text.dump())); } }
        }
#ifdef S88_CORE_CHECK
        s.set("song",song.dump()); q=made(); if(!q->restore(s.dump()))wrong("state rejected"); play(*q,2,nothing);
#else
        s.setProperty("song", juce::String::fromUTF8(song.dump().c_str()), nullptr); juce::MemoryOutputStream os; s.writeToStream(os);
        q = made(); q->setStateInformation(os.getData(), int(os.getDataSize())); play(*q, 2, nothing);
#endif
        const s88::WestDistributor none; for (size_t k = 0; k < N; ++k) if (const auto& w = is.knobs[k]; w.since > 1 && (is.west() || !w.moves[0].rest.isNull())) {
            const double want = is.west() ? -1 : w.where(w.moves[0], w.moves[0].rest, Json()), has = q->params[k]->get(); if (!is.west() && std::fabs(has - want) > 1e-4) wrong(w.name + ": a state without it does not have it at its default, " + w.text(want) + ", but at " + w.text(has));
            if (is.west()) { const int i = s88::WestDistributor::paramAt(w.moves[0].path); if (std::fabs(q->west->getParam(i) - none.getParam(i)) > 1e-4) wrong(w.name + ": a state without it does not have it at its default"); }
        }
    }
    // Alternate untouched presets and presets with a turn, preserving the whole song.
    if (!is.west()) for (int i = 0; i < resident->getNumPrograms(); ++i) {
        auto p = made(), q = made(); p->setCurrentProgram(i); pump(5); if (i & 1) to(*p, 0, p->params[0]->get() > .5f ? .2f : .8f);
        juce::MemoryBlock b, c; p->getStateInformation(b); const auto was = p->songText(); q->setStateInformation(b.getData(), int(b.getSize())); q->getStateInformation(c); if (const auto now_ = q->songText(); now_ != was) { size_t at = 0; while (at < was.size() && at < now_.size() && was[at] == now_[at]) ++at; at = at < 60 ? 0 : at - 60; wrong(p->getProgramName(i) + ": saved and opened, its song is another: ..." + juce::String(was.substr(at, 90)) + " is ..." + juce::String(now_.substr(at, 90))); }
    }
    double late = 0;
    { // a hand on the page, and a host, one at a time: neither is told what it said itself
        auto p = made(true); pump(60); Host h; p->addListener(&h); const size_t k = N - 1; const auto n = juce::String(int(k));
        for (int i = 0; i < 5; ++i) { p->turn(p->changes.load(), k, .2f + .1f * float(i)); pump(30); } pump(600);
        if (h.heard.size() != 7 || h.heard.front() != "(" + n || h.heard.back() != ")" + n || h.heard[5] != "=" + n + " 0.600") wrong("a knob turned on the page is not one gesture: " + juce::StringArray(h.heard.data(), int(h.heard.size())).joinIntoString(" "));
        h.heard.clear(); for (int i = 0; i < 20; ++i) { p->params[k]->setValueNotifyingHost(.05f * float(i)); pump(5); } pump(300);
        if (h.heard.size() != 20) wrong("what the host moves comes back to it, " + juce::String(int(h.heard.size())) + " times for 20");
        if (!is.west()) {
            h.heard.clear();
#ifdef S88_CORE_CHECK
            if (is.effect()) {
                // Both effect faces send a captured turn for a host control.
                p->grip(k,true);
                p->turn(p->changes.load(),k,1.f);
                p->grip(k,false);
            } else
#endif
            {
                Json turned = Json::array(), one = Json::array();
                const double index = k;
                one.push(index);
                one.push(1.);
                turned.push(one);
                p->change(p->changes.load(), Json(), {}, {}, turned);
            }
            pump(600);
            if (h.heard.size() != 3 || p->params[k]->get() != 1.f)
                wrong("what a hand draws on the page is not one gesture");
        }
        std::vector<double> ms; for (int i = 0; i < 21 && !is.west(); ++i) { const float x = i & 1 ? 0.f : 1.f; const double from = now(); p->params[0]->setValueNotifyingHost(x); while (std::fabs(p->inSong(0) - x) > .01 && now() - from < 1000) std::this_thread::sleep_for(std::chrono::microseconds(100)); ms.push_back(now() - from); juce::Thread::sleep(8); }
        std::sort(ms.begin(), ms.end()); if (!ms.empty()) late = ms[ms.size() / 2];
        p->removeListener(&h);
    }
    std::cout << juce::String(is.id).paddedRight(' ', 18) << " " << N << " settings, " << moved << " heard on one note of the first preset; the largest jump " << juce::String(most, 4) << (which.isEmpty() ? juce::String() : " (" + which + ")") << (is.west() ? juce::String("; in the block it is moved in") : "; in the song " + juce::String(late, 1) + " ms after it is moved") << (bad ? "; SOMETHING IS WRONG" : "") << std::endl;
    return bad ? 1 : 0;
}
#endif
} // namespace

int main(int argc, char** argv) {
    juce::StringArray a; for (int i = 1; i < argc; ++i) a.add(argv[i]);
    const bool costs = a.contains("--cost"), one = a.contains("--one"); a.removeString("--cost"); a.removeString("--one");
    if (a.isEmpty()) { std::cerr << "SettingsCheck BAKED [--cost] [ID ...]" << std::endl; return 2; }
    const juce::File all = juce::File::getCurrentWorkingDirectory().getChildFile(a[0]); a.remove(0);
    if (!one) {
        if (a.isEmpty()) for (const auto& f : all.findChildFiles(juce::File::findDirectories, false)) if (f.getChildFile("bank.txt").existsAsFile()) a.add(f.getFileName());
        a.sort(false); int bad = a.isEmpty() ? 1 : 0;
        for (const auto& id : a) bad += std::system(("'" + juce::File::getSpecialLocation(juce::File::currentExecutableFile).getFullPathName() + "' '" + all.getFullPathName() + "' --one " + (costs ? "--cost " : "") + id).toRawUTF8()) != 0;
        if (bad) std::cout << bad << " of " << a.size() << " are wrong" << std::endl;
        return bad ? 1 : 0;
    }
    baked = all.getChildFile(a[0]);
    juce::ScopedJuceInitialiser_GUI gui;
#ifndef S88_CORE_CHECK
    // SettingsCheck BAKED --one ID --float FOLDER
    if (a.size() == 3 && a[1] == "--float")
        return reference(juce::File::getCurrentWorkingDirectory().getChildFile(a[2]));
#endif
#ifndef S88_ONLY_COST
    if (!costs) return check();
#endif
    cost();
    return 0;
}
