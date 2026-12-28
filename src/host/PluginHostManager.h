// Other makers' plug-ins, each in a process of its own (docs/PLUGIN-HOSTING.md 1), the list of those found
// (~/Music/STELLATE 88/plugins.json).
#pragma once
#include "../stellate88/ExternalNode.h"
#include "../stellate88/Json.h"
#include "PluginList.h"
#include "PluginScanner.h"
#include <atomic>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace s88::host {

class PluginConsent;
struct PluginProgram;

struct PluginRegistryEntry {
    PluginSlotSpec spec;
    bool blacklisted = false;
    std::string reason;
};

class PluginHostManager {
public:
    // registry: the file with the list of what was found; it is read here. A test gives its own, so the user's is never opened
    explicit PluginHostManager(std::string registry = defaultRegistryPath());
    ~PluginHostManager();

    // the programs that host: one for CLAP and our own probes, one for VST3 and Audio Units. Without its own a format cannot be loaded
    void setWorkerPath(const std::string& path);
    void setHelperPath(const std::string& path);
    ScanTools tools() const;

    // where a slot goes once it is made ("t0.p1": track 1, slot 1; "t0.p1@3": in the song of generation 3), or null when it is
    // taken away: Engine::setExternalSlot
    std::function<void(int track, int slot, std::shared_ptr<ExternalHostSlot>, uint32_t generation)> place;
    // the audio device's workgroup, by the device's name, for every worker there is and will be
    void joinDevice(const std::string& deviceName);

    std::string registryPath() const { return regPath; }

    bool loadRegistry();
    bool saveRegistry() const;

    void blacklistPlugin(const std::string& pluginId, const std::string& reason);
    bool isBlacklisted(const std::string& pluginId) const;

    // What is in these folders, and the Audio Units this Mac knows if units says so (maker: that one's only). Each in a process of its own (PluginScanner.h); again: also those already known, crashed ones too.
    // It takes its time: not for the message thread once there are many
    struct ScanAsk { std::vector<std::string> dirs; bool units = false; std::string maker; bool again = false; };
    std::vector<PluginRegistryEntry> scan(const ScanAsk& ask);
    std::vector<PluginRegistryEntry> scanDirectories(const std::vector<std::string>& dirs) { return scan({ dirs, false, {}, false }); }

    // ---- the library's list: every plug-in there is, by its files, so none is opened for it (PluginList.h), and what was
    // learned of those that were
    void glance(bool again);       // (it reads some thousand small files: not for the message thread)
    Json listed() const;
    Json choose(const std::string& key); // one of the list, because somebody here wants it. It waits for the answer, and for the plug-in
    // Which programs of this Mac a song's plug-in may be: by its id, where one is known to have it, else all those that have the
    // name it gives. This Mac's files say what they are, and are read for it. None: it is not here
    std::vector<PluginProgram> programsOf(const PluginSlotSpec& want);
    // The one of them that it is, just before it is opened. Where that is not known they are opened to see: so nothing is done
    // unless each is agreed to as it is now. MayNot: it has to be asked again
    enum class Found { Yes, NotHere, MayNot };
    Found find(const PluginSlotSpec& want, PluginSlotSpec& found);
    std::vector<std::string> folders;    // where to look (a test's); none: where a Mac keeps them
    PluginConsent* consent = nullptr;    // whose word it takes. The app always has one
    static constexpr int chooseLimitMs = 60000; // (somebody waits for this one, and the first time a plug-in runs it may have much to do)

    std::vector<ScanRecord> scanRecords() const;
    std::vector<PluginRegistryEntry> listPlugins() const;

    // A plug-in in a process of its own, ready for Engine::setExternalSlot; without one, a slot that says why.
    std::shared_ptr<ExternalHostSlot> loadSlot(const std::string& slotId,
                                               const PluginSlotSpec& spec,
                                               double sampleRate, int maxBlock,
                                               std::string* errorOut = nullptr);
    // The same in two parts, for who has more to do in between: made, and in no place yet. refused: it opened, and would not take
    // its state. offline: for a render, which may take its time (never for one that is to be played live)
    // born: told of it before it is opened, so that whoever has to may give it up
    struct Making { double rate = 48000; int maxBlock = 512; bool offline = false; std::function<void(const std::shared_ptr<ExternalPluginInstance>&)> born {}; };
    std::shared_ptr<ExternalHostSlot> make(const PluginSlotSpec& spec, const Making& how, std::string* errorOut = nullptr, bool* refused = nullptr);
    void put(const std::string& slotId, const std::shared_ptr<ExternalHostSlot>& s);
    std::shared_ptr<ExternalHostSlot> slot(const std::string& slotId) const;
    // the engine plays at another rate, or in other blocks: so does every plug-in, and each one loaded from now on
    void prepareAll(double sampleRate, int maxBlock);
    void unloadSlot(const std::string& slotId);
    // What is known of a plug-in that a song names, from the list: a song's own word for where it is on the disk is not taken,
    // since a song may be anybody's. False: it has not been found on this Mac
    bool known(const std::string& pluginId, PluginFormat format, PluginSlotSpec& found) const;
    // slots that are somewhere else now (null: nothing is there any more)
    void moveSlots(const std::vector<std::pair<std::string, std::shared_ptr<ExternalHostSlot>>>& to);
    std::function<void(uint64_t serial, const std::vector<uint8_t>&)> onState; // SandboxClient.h's, for each one loaded
    std::function<void(uint64_t serial, const PluginWindowNews&)> onWindow;             // and what happens in its window
    void giveUp(); // the app is closing: nobody waits for a plug-in any more, nor is another begun
    bool reloadSlot(const std::string& slotId, double sampleRate, int maxBlock, std::string* errorOut = nullptr);

    // Whether the page may ask this of the native side: with hosting off, nothing
    static bool answers(const std::string& cmd);

    // Unified JSON command dispatcher for native bridge endpoints:
    // host.scanPlugins (the files looked at again), host.listPlugins, host.choosePlugin, host.loadPlugin,
    // host.reloadPlugin
    Json callBridge(const std::string& cmd, const Json& args, bool& handled);

    static std::string defaultRegistryPath();
    static std::vector<std::string> defaultDirectories();

private:
    void learn(const ScanRecord& r);
    PluginProgram programAt(PluginFormat format, const std::string& what) const;
    bool unitThere(const std::string& id);
    void forget(const std::vector<ScanJob>& jobs, bool allUnits);
    std::pair<double, int> playing(double otherwise, int otherBlock) const; // the engine's rate and block, once known

    std::string workerExe, helperExe;
    double rate = 0;          // prepareAll's
    int block = 0;
    std::atomic<bool> closing { false };
    std::vector<std::weak_ptr<ExternalPluginInstance>> opening;
    std::string device;       // whose workgroup: joinDevice's
    [[maybe_unused]] bool inDevice = false; // (a Mac's)
    std::vector<ScanRecord> scanned;
    std::vector<PluginGlance> seen;
    std::map<std::string, int64_t> used; // by key: when it was last chosen
    bool glanced = false;
    std::string seenAs; // the folders' own dates, when they were looked at
    std::mutex looking;
    std::string regPath;
    mutable std::mutex mu;
    std::vector<PluginRegistryEntry> registry;
    std::map<std::string, std::shared_ptr<ExternalHostSlot>> slots;
};

} // namespace s88::host
