// Finding plug-ins (docs/PLUGIN-HOSTING.md 1). None is opened in the app: each bundle and each Audio Unit has a child process
// of its own and so many seconds. What came of it is kept with the bundle's date, so that it is looked at once, and one that
// crashed or hung is not tried again until it is another.
#pragma once
#include "SandboxProtocol.h"
#include <atomic>

namespace s88::host {

struct ScanRecord {
    std::string what;                    // a bundle's path, or an Audio Unit's id
    std::string stamp;                   // which one it was: its dates, or its version
    std::string result;                  // ok, crashed, hung, none (nothing in it opens)
    std::string reason;
    std::vector<PluginSlotSpec> plugins;
    bool bad() const { return result == "crashed" || result == "hung"; }
};

struct ScanJob { std::string exe, what, stamp; std::vector<std::string> args; };

struct ScanTools { std::string worker, helper; int limitMs = 15000, atOnce = 4; const std::atomic<bool>* stop = nullptr; }; // the program for CLAP; the one for VST3 and Audio Units

// What there is to look at: bundles in these folders and theirs; and the Audio Units this Mac knows (maker: only that one's)
std::vector<ScanJob> bundlesIn(const std::vector<std::string>& folders, const ScanTools& tools);
std::vector<ScanJob> audioUnits(const std::string& maker, const ScanTools& tools);

std::string stampOf(const std::string& bundle); // its files' dates and sizes: an update changes one of them
ScanJob jobFor(const std::string& what, bool unit, const ScanTools& tools); // a bundle, or an Audio Unit by its id
ScanRecord scanOne(const ScanJob& job, int limitMs, const std::atomic<bool>* stop = nullptr); // stop: once it is true, no more of this
// Those that known has not (or has with another stamp), some at once
std::vector<ScanRecord> scanAll(const std::vector<ScanJob>& jobs, const std::vector<ScanRecord>& known, const ScanTools& tools);

} // namespace s88::host
