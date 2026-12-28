// The song played by an engine of its own, with plug-ins of its own, faster than it sounds: a track as a take (FREEZE, BOUNCE),
// or the mix and its stems as files (docs/PLUGIN-HOSTING.md 2). It is what ui/export-core.js is in a browser, for a song that has
// plug-ins no browser can open, and it goes by the same rules: when it starts, how late the engine is, and where it ends.
// It has a thread to itself, and nothing that plays is touched.
#pragma once
#include "PluginHostManager.h"
#include "StateStore.h"
#include "../stellate88/Studio.h"
#include <atomic>
#include <functional>
#include <set>

namespace s88::host {

struct RenderJob {
    struct File {
        enum Of { Mix = -1, BeforeMaster = -2, Rest = -3 }; // Rest: what of the mix before the master is in no stem that adds up to it
        int of = Mix;                // or a stem, as Engine::setStems has them: the tracks, the groups, the sends
        bool adds = false;           // it is a part of that mix
        std::string name;            // under the folder: "Stems/01 Bass.wav"
        std::vector<uint8_t> chunk;  // what goes in before the sound (a broadcast file's own)
        uint32_t seed = 1;           // of its dither
    };
    Json song;
    double rate = 48000;
    std::vector<double> times;       // the seconds at each sixteenth of the song, and at its end
    int from = 0, to = 0;            // sixteenths, on the bars
    double tail = 10;                // seconds after the last bar at most
    Json automation;                 // the page's: [[sixteenth, command, arguments...]]
    bool all = true;                 // every track's plug-ins; else only those of needs
    std::set<int> needs;
    std::vector<int> take;           // these stems together, as a take
    std::vector<File> files;
    std::string folder, format = "24"; // 16, 24 or 32f
    bool ownFolder = false;          // the folder was made for these files: with none of them in it, it goes
};
// Where the files go: one by itself, or a folder of the song's name, made here, and never one that was there. The place, for the
// page; or nothing, and why
std::string placeFiles(RenderJob& job, const std::string& under, const std::string& name, std::string& error);
RenderJob renderJobFrom(const Json& j); // as ui/native-render.js writes it, but for the folder

// what the studio on the message thread has, that one of its own would need: all of it is shared, not copied
struct RenderLoan {
    Bank bank;
    MediaStore media;
    SungCache sung;
    long room = takeBytesMost;       // what a take may fill
};

struct RenderMade {
    bool stopped = false;
    std::string error;               // why there is nothing, in words for a person
    std::shared_ptr<const Take> take;
    struct File { std::string name, path; float peak = 0; long over = 0; bool adds = false; }; // over: samples past full scale
    std::vector<File> files;
    uint64_t bytes = 0;              // of all of them
    double seconds = 0, took = 0;
    int late = 0;                    // how much later than its first sample the engine was
};

class OfflineRender {
public:
    static constexpr int block = 128;
    OfflineRender(PluginHostManager& manager, const StateStore& states) : mgr(manager), store(states) {}
    RenderMade run(const RenderJob& job, const RenderLoan& loan, const std::function<void(double)>& progress = {});
    void stop(); // (any thread) as soon as it may: at the next block, or in the middle of a plug-in's opening

private:
    bool open(Studio& studio, std::string& error);
    RenderMade make(const RenderJob& job, const RenderLoan& loan, const std::function<void(double)>& progress);
    std::string wrong() const; // a plug-in that did not play all it was given
    void play(Studio& studio, const RenderJob& job, const RenderLoan& loan, const std::function<void(double)>& progress, RenderMade& made);

    PluginHostManager& mgr;
    const StateStore& store;
    std::atomic<bool> stopping { false };
    std::mutex mu;
    std::vector<std::weak_ptr<ExternalPluginInstance>> made_; // for stop()
    struct Open { std::string name; std::shared_ptr<ExternalHostSlot> slot; int moves = -1; int64_t refused = -1; }; // (the last two as they were when the song began)
    std::vector<Open> opened;
};

} // namespace s88::host
