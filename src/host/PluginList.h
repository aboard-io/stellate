// What plug-ins there are, by their files alone: names, Info.plist and moduleinfo.json (docs/PLUGIN-HOSTING.md 9). Nothing of a
// plug-in runs for it, so a thousand of them are listed at once, and none can put up a licence sheet. What only the plug-in
// itself can say (its id, whether it opens) is learned when somebody chooses it: PluginHostManager::choose
#pragma once
#include "../stellate88/ExternalNode.h"
#include <string>
#include <vector>

namespace s88::host {

struct PluginGlance {
    enum Kind { Unknown = -1, Effect = 0, Instrument = 1 }; // Unknown: its files do not say
    struct Place {
        PluginFormat format = PluginFormat::None;
        std::string what;              // a bundle's path, or an Audio Unit's id
        std::string file;              // the bundle it is in; empty: macOS's own
    };
    std::string name, maker, version;
    Kind kind = Unknown;
    std::vector<Place> places; // the same plug-in in all its formats and folders, the one to open first
};

// By maker, then by name. more: what else is known without opening one (Apple's own Audio Units, which have no files here)
std::vector<PluginGlance> glanceAt(const std::vector<std::string>& folders, const std::vector<PluginSlotSpec>& more = {});

// a name without what differs from file to file: case, spaces, signs
std::string plainName(const std::string& name);
bool sameMaker(const std::string& a, const std::string& b); // "Arturia", "ARTURIA Inc."

} // namespace s88::host
