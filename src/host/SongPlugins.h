// The plug-ins a song names, loaded and kept as the song has them (docs/PLUGIN-HOSTING.md 3). The song is what is wanted: undo,
// another song, a track moved or a state gone back to are all only a song that wants something else. Threads of its own open,
// prepare and close them, so nothing here makes the caller wait for a plug-in.
#pragma once
#include "PluginConsent.h"
#include "PluginHostManager.h"
#include "StateStore.h"
#include "../stellate88/Model.h"
#include <array>
#include <atomic>
#include <condition_variable>
#include <deque>
#include <functional>
#include <map>
#include <thread>

namespace s88::host {

class SongPlugins {
public:
    SongPlugins(PluginHostManager& manager, StateStore& states);
    ~SongPlugins(); // (one that is being opened is given up)

    // ---- the message thread's
    void follow(bool yes);         // until it is told to, it leaves songs alone
    bool asked() const { return begun; } // it ever was: before that there is nothing to look at, and nobody need call want or news
    // The song, often: it costs nothing where nothing has changed. A song that takes over at a bar (Studio::replaceSong) has a
    // number of its own, and until the engine plays that number the plug-ins of the one before it are left as they are; its own
    // are opened meanwhile, and those that both have just so are the same
    struct Generation { uint32_t song = 0, playing = 0; };
    void want(const Song& song, Generation g);
    void want(const Song& song) { want(song, {}); }
    void play(double rate, int maxBlock); // the engine's own, now
    void again(int track, int slot); // one that crashed or was not there: once more, with the last state it gave
    void lookAgain();              // plug-ins were found: those that were not there may be now
    // a parameter that was turned: Command::PluginParam. False: it was not taken, and is told again the next time
    std::function<bool(int track, int slot, uint32_t id, float value)> tell;

    static void setMacros(const PluginSlotSpec& want, ExternalPluginInstance& p); // where the song has them, over a state that was just given

    // How each is, for the page: {slots: [{slotId, t, slot, state, error?, name, latencySamples, window?}], states: [{t, slot, pluginId,
    // serial, song, before: [stateRef], stateRef, macros: [{index, value, was}], params: [[id, value, newer]]}]}. states: what somebody did in a plug-in's own
    // window, for the page to put into the song, with where its macros are by then (a macro follows the setting it turns; was: where the
    // song had it), and which of the settings that the song has by hand were turned after it (newer: 1). It is
    // for that song alone (its id), and only if the place has one of the states of before. The page says whether it took it
    // (host.tookStates), and is told again until it does. news: only what has changed since it was last asked, or null
    Json all() const; // (its states: those the song has not taken over yet)
    Json news();
    // Before the song is rendered or saved: what a hand did in their windows a moment ago is asked for now, instead of when it
    // has been still for half a second. As all(), and why: what could not be had, in words. It waits for them: not for the
    // message thread
    Json collect();
    // news has windows: [{slotId, what: moved | key, id, value, text}] too: what a hand did in them (PluginWindowNews)
    // host.canPlay ({plugins: a track's, as the song has them}): each that is heard is opened, and kept for a while for the song
    // to take. {ok}, or {why}: then none is. If somebody has to be asked first it waits for the answer
    // host.follow, host.slots, host.collectStates, host.params ({slotId}), host.param ({slotId, id}), host.openEditor
    // ({slotId, title}), host.closeEditor, host.reloadPlugin, host.tookStates ([{t, slot, serial, stateRef, ok}], once the song
    // has gone out with it in it), host.statesOut (refs -> [{ref, data}], in base64: what a saved song takes
    // along), host.statesHere (refs -> those that are kept here) and host.statesIn (the same back again: the names kept, and the names of those that are damaged)
    Json callBridge(const std::string& cmd, const Json& args, bool& handled);
    bool settled() const; // everything is as the song wants it

private:
    using Bytes = std::shared_ptr<const std::vector<uint8_t>>;
    struct Held { // a plug-in, and what the song said of it when the two last agreed
        bool tried = false;
        std::shared_ptr<ExternalHostSlot> slot; // null: it did not open, and why says why
        std::string pluginId, stateRef, why;
        PluginFormat format = PluginFormat::None;
        std::vector<std::pair<uint32_t, float>> params;
        std::array<float, kMaxPluginMacros> macros {};
        std::array<PluginMacroMap, kMaxPluginMacros> macroMap;
        std::array<float, kMaxPluginMacros> follow { -1, -1, -1, -1, -1, -1, -1, -1 }; // where its macros are by the state it is ahead with (-1: where they were)
        Bytes first;                   // the state it opened with, where the song has none
        // its own window changed it. The song may have any of before until the page has taken stateRef; and what the page answered
        bool ahead = false, no = false;
        std::vector<std::string> before;
        std::string took;
        // the state it is ahead with was heard at heardAt, and its settings read at readAt: what the song turned about then or
        // later (when, and macroWhen: each told at) is not in it
        std::vector<std::pair<uint32_t, int64_t>> when;
        std::array<int64_t, kMaxPluginMacros> macroWhen {};
        int64_t heardAt = 0, readAt = 0;
        bool foreign = false;          // a hand may have turned something in its window for the song before: another is opened
        PluginState failed = PluginState::Missing; // where it did not open
        int64_t said = 0;              // when the page was last told (0: not yet)
        bool lost = false;             // the state the song names was not to be had, or it would not take it
        bool shared = false;           // the song before this one has it as well, and still plays
        int64_t setAt = 0;             // when it was last given a state: what it said of itself before that is of no interest
        uint64_t prepared = 0;         // which of our playings it is prepared for
    };
    struct Place {
        bool there = false;            // the song has one here
        bool looking = false;          // which program that is, this Mac's files are asked
        bool wanted = false, busy = false, opening = false, again = false;
        PluginSlotSpec want;
        PluginConsent::Word word = PluginConsent::Word::Yes; // whether it may open
        std::vector<uint32_t> laned;   // what lines of automation move
        Held have;
    };
    struct Set { // one song's
        uint32_t generation = 0;
        std::string song, name;        // its id, and what it is called
        std::vector<Place> at = std::vector<Place>(size_t(numTracks) * size_t(maxPluginSlots));
    };
    struct Given { uint64_t who; std::vector<uint8_t> bytes; int64_t at; std::string song; };
    enum class Need { Nothing, Look, Open, Close, State, Params, Prepare };

    Set& front() const { return next ? *next : *now; } // the song the page has
    static std::string idOf(const Set& s, size_t i);
    Need need(Place& p) const; // (and where the two agree by now, it is noted)
    Need todo(const Set& s, Place& p) const; // what the threads have to do of that
    static void answered(Held& h);
    void judge(Set& s);            // which of what it has may open, as far as is known by now
    std::map<std::string, std::vector<PluginProgram>> here; // by what a song says of one (hereAs): which it is on this Mac
    struct Playing { double rate = 48000; int block = 512; uint64_t turn = 1; }; // turn: another each time, though it be back to what it was
    void another(uint32_t generation, bool begun);
    void share(const Set& from);
    void begin();                  // the song that waited plays now
    bool sweep(std::unique_lock<std::mutex>& lock);
    void work();
    using Of = std::shared_ptr<Set>;
    void open(const Of& of, const std::string& id, const PluginSlotSpec& want, Held& h, bool again, const Playing& at);
    void restore(const Of& of, const std::string& id, const Place& want, Held& h, const Playing& at);
    std::shared_ptr<ExternalHostSlot> make(const PluginSlotSpec& want, PluginSlotSpec spec, Held& h, const Held& was, bool again, const Playing& at); // spec: where it is
    // ---- opened before the song has them: a frozen track's, whose take is not to go before they play
    struct Spare { Held h; int64_t until; };
    std::vector<Spare> spares;
    bool spareFor(const PluginSlotSpec& want, Held& h, const Playing& at);
    static bool plays(ExternalPluginInstance& p, const Playing& at);
    Json canPlay(const Json& plugins);
    void put(const Of& of, const std::string& id, const std::shared_ptr<ExternalHostSlot>& s); // to the engine, if that song is still to be heard
    static void learn(const Held& h, const std::vector<uint32_t>& except); // where its settings are by now
    void keep(const Given& g);
    bool ripe(uint64_t who) const;
    void moved(Set& s);
    Json say(size_t i) const;
    Json moveOf(size_t i) const;

    void hear(uint64_t who, const std::vector<uint8_t>& bytes);
    void hearWindow(uint64_t who, const PluginWindowNews& n);

    // (a plug-in may be the engine's for a moment longer than we are here)
    struct Ear { std::mutex mu; SongPlugins* us = nullptr; };
    std::shared_ptr<Ear> ear = std::make_shared<Ear>();
    PluginHostManager& mgr;
    StateStore& store;
    mutable std::mutex mu;
    std::condition_variable due;
    std::shared_ptr<Set> now = std::make_shared<Set>(), next; // next: of a song that waits for its bar
    std::deque<std::shared_ptr<Set>> past;                    // of songs that play no more: to be closed
    std::vector<std::string> told = std::vector<std::string>(size_t(numTracks) * size_t(maxPluginSlots)); // to the page, last
    std::deque<Given> given;       // what was done in their windows, and by whose
    std::map<uint64_t, int64_t> windowed; // whose window is open (0), or when it was closed
    bool handled(const Held& h) const;    // what was done in its window may still be on its way to us
    std::vector<std::pair<uint64_t, PluginWindowNews>> heard; // what happened in them, until the page is told
    std::vector<std::thread> crew;
    bool on = false, quitting = false;
    std::atomic<bool> begun { false };
    int keeping = 0;
    Playing playing;
};

} // namespace s88::host
