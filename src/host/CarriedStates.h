// What the hosted plug-ins of a song are set to, inside what a music program saves of our whole-studio plug-in: its project may
// be opened on another Mac, or years later, where the states' folder (StateStore.h) has nothing of them. They are held here just as
// they came. Without hosting that is all that is done with them: nothing is read, written or made sure of, and what the song
// still names goes back into the project as it was.
#pragma once
#include "StateStore.h"
#include <algorithm>
#include <juce_data_structures/juce_data_structures.h>
#include <memory>
#include <mutex>

namespace s88::host {

// (a project may be larger than a song's file, but the whole of what we save is one block, of 2 GB at most)
constexpr size_t kMaxCarried = size_t(1) << 30;

class CarriedStates {
public:
    struct State { std::string ref; std::shared_ptr<const juce::MemoryBlock> bytes; };
    // All of one project's. It is never changed, so a song and its states can be taken at one moment, and written later
    using All = std::shared_ptr<const std::vector<State>>;
    struct Lack { std::string ref, plugin; bool room = false; }; // one that is nowhere, or that there is no room for; and whose it is

    static All read(const juce::ValueTree& project) { // the whole of what was saved, or a song that came with none
        auto all = std::make_shared<std::vector<State>>();
        for (const auto& v : project.getChildWithName(tag()))
            if (const auto* const b = v.getProperty("bytes").getBinaryData()) all->push_back({ v.getProperty("ref").toString().toStdString(), std::make_shared<const juce::MemoryBlock>(*b) });
        return all;
    }
    All now() const {
        const std::lock_guard<std::mutex> lock(mu);
        return held;
    }
    void are(All all) {
        const std::lock_guard<std::mutex> lock(mu);
        held = std::move(all);
    }

    // Hosting: into the folder, those of ALL that the song names, each once and as much as a project may have. What the folder
    // has is held here no more: what is left is what this returns
    static All into(StateStore& store, const All& all, const std::vector<std::string>& refs, size_t most = kMaxCarried, int* took = nullptr) {
        auto left = std::make_shared<std::vector<State>>(*all);
        size_t sum = 0;
        for (const auto& ref : refs) {
            const auto v = std::find_if(left->begin(), left->end(), [&](const State& s) { return s.ref == ref; });
            if (v == left->end() || v->bytes->getSize() > kMaxState || (sum += v->bytes->getSize()) > most) continue;
            const auto* const at = static_cast<const uint8_t*>(v->bytes->getData());
            if (!store.take(ref, { at, at + v->bytes->getSize() })) continue;
            left->erase(v);
            if (took != nullptr) ++*took;
        }
        return left;
    }

    // For a project that is saved now: those that the song names, from the folder (null: there is no hosting) or else as they came
    static juce::ValueTree out(const All& held, const std::vector<std::string>& refs, const StateStore* store, std::vector<Lack>* lacks = nullptr, size_t most = kMaxCarried) {
        juce::ValueTree all(tag());
        std::vector<uint8_t> bytes;
        size_t sum = 0;
        for (const auto& ref : refs) {
            juce::MemoryBlock b;
            const bool folder = store != nullptr && store->get(ref, bytes);
            const State* const s = folder ? nullptr : of(held, ref);
            const size_t size = folder ? bytes.size() : s != nullptr ? s->bytes->getSize() : 0;
            if ((!folder && s == nullptr) || sum + size > most) {
                if (lacks != nullptr) lacks->push_back({ ref, {}, folder || s != nullptr });
                continue;
            }
            sum += size;
            juce::ValueTree v("state");
            v.setProperty("ref", juce::String(ref), nullptr);
            v.setProperty("bytes", folder ? juce::MemoryBlock(bytes.data(), bytes.size()) : *s->bytes, nullptr);
            all.appendChild(v, nullptr);
        }
        return all;
    }

    // ---- What a project had to be saved without. Whoever saves it (a music program) takes no "no" from us, so it is written into
    // the project itself, by the plug-ins' names, and is said on the page then and whenever the project is opened
    static juce::ValueTree mark(const std::vector<Lack>& lacks) {
        juce::ValueTree all(missing());
        for (const auto& l : lacks) {
            juce::ValueTree v("state");
            v.setProperty("ref", juce::String(l.ref), nullptr);
            v.setProperty("plugin", juce::String::fromUTF8(l.plugin.c_str()), nullptr);
            v.setProperty("room", l.room, nullptr);
            all.appendChild(v, nullptr);
        }
        return all;
    }
    // What the song names of a project that was opened, and is nowhere here. room: it was too large to go in
    static std::vector<Lack> lacksOf(const juce::ValueTree& project, const All& held, const std::vector<std::string>& refs, const StateStore* store) {
        const auto marked = project.getChildWithName(missing());
        std::vector<Lack> all;
        for (const auto& ref : refs) {
            if (of(held, ref) != nullptr || (store != nullptr && store->has(ref))) continue;
            const auto m = marked.getChildWithProperty("ref", juce::String(ref));
            all.push_back({ ref, m.getProperty("plugin").toString().toStdString(), bool(m.getProperty("room", false)) });
        }
        return all;
    }

    // host.statesOut for a page inside a music program, where nothing is hosted: a song's own file takes along what the project has
    Json asked(const Json& refs) const {
        const All all = now();
        Json list = Json::array();
        size_t sum = 0;
        for (const auto& r : refs.items()) {
            const State* const s = of(all, r.str(""));
            if (s == nullptr || (sum += s->bytes->getSize()) > kMaxStates) continue;
            Json x = Json::object();
            x.set("ref", r.str(""));
            x.set("data", juce::Base64::toBase64(s->bytes->getData(), s->bytes->getSize()).toStdString());
            list.push(x);
        }
        return list;
    }

private:
    static juce::Identifier tag() { return "pluginStates"; }
    static juce::Identifier missing() { return "pluginStatesMissing"; }
    static const State* of(const All& all, const std::string& ref) {
        const auto s = std::find_if(all->begin(), all->end(), [&](const State& x) { return x.ref == ref; });
        return s == all->end() ? nullptr : &*s;
    }
    mutable std::mutex mu; // (a music program saves on whatever thread it likes)
    All held = std::make_shared<const std::vector<State>>();
};

} // namespace s88::host
