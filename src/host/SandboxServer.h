// A plug-in's own process, whatever its format: the worker's side of SandboxProtocol.h. s88-plugin-worker (CLAP and our own
// probes, no JUCE) and s88-plugin-host.app (VST3 and Audio Units) are each a main() round this.
#pragma once
#include "SandboxProtocol.h"
#include <functional>

namespace s88::host {

struct Maker {
    using Loaded = std::function<void(std::shared_ptr<ExternalPluginInstance>, const std::string& error)>;
    std::function<void(const PluginSlotSpec&, Loaded)> load;       // it may answer later, on the same thread
    std::function<void(std::function<void()>)> onMain;             // runs it where the plug-in wants to be spoken to
};

// Serves the app until it goes, then ends the process. Not on the thread that onMain runs things on, unless it runs them at once
[[noreturn]] void serve(const Maker& maker);

// What a scan found, on kScanFd
void tellScan(const std::vector<PluginSlotSpec>& found, const std::string& error);

// A deadly signal ends the process at once, with an exit code that names it: the app says what happened, not the system
void dieQuietly();
// The app is gone, however it went: so is this process, whatever it is in the middle of. Every worker's first act
void dieWithTheApp();

} // namespace s88::host
