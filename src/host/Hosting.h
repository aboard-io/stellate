// All that the app needs to have other makers' plug-ins (docs/PLUGIN-HOSTING.md), in one piece. Only a build with S88_HOSTING
// makes one, and only as the Mac app: anywhere else there is no manager, no list or permission read from a file, no folder of
// states and no thread of any of them.
#pragma once
#include "OfflineRender.h"
#include "PluginConsent.h"
#include "PluginHostManager.h"
#include "SongPlugins.h"
#include "StateStore.h"
#include <juce_core/juce_core.h>

#ifndef S88_HOSTING
#define S88_HOSTING 0
#endif

namespace s88::host {

struct Hosting {
    struct Files { std::string plugins, agreed, states; }; // the list, whose word was given, and the folder
    explicit Hosting(const Files& f) : manager(f.plugins), consent(f.agreed), states(f.states) { manager.consent = &consent; }
    ~Hosting() {
        stopRenders();
        renderPool.removeAllJobs(true, -1);
        consent.close();
        manager.giveUp();
        pool.removeAllJobs(true, -1);
    }
    void stopRenders(int id = 0) { // 0: all of them
        const std::lock_guard<std::mutex> lock(renderLock);
        for (const auto& [k, r] : renders) if (id == 0 || k == id) r->stop();
    }

    PluginHostManager manager;
    PluginConsent consent;
    StateStore states;
    SongPlugins plugins { manager, states };
    std::mutex renderLock;
    std::map<int, std::shared_ptr<OfflineRender>> renders; // by the page's number for each
    juce::ThreadPool renderPool { 1 }; // the song rendered beside what plays, one after another
    juce::ThreadPool pool { 3 };       // for what is asked of the plug-ins and may take its time: a scan, a list of parameters
};

} // namespace s88::host
