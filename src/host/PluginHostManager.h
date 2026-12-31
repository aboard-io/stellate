// Unified Plugin Host Manager: out-of-process POSIX sandbox worker for CLAP/crash isolation,
// crash-blacklisted plugin registry (~/Music/STELLATE 88/plugins.json), and JUCE AU/VST3 +
// native editor windows + CoreAudio/ASIO/WASAPI device config under #if S88_HAS_JUCE.
#pragma once
#include "../stellate88/ExternalNode.h"
#include "../stellate88/IoMatrix.h"
#include "../stellate88/Json.h"
#include "SandboxProtocol.h"
#include <atomic>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <set>
#include <string>
#include <vector>

namespace s88::host {

// Control-thread names for state capture and offline rendering.
std::string trackKey(int track);
std::string insertKey(const std::string& track, int slot);
std::string freezeTakeName(int track, int slot);

struct PluginRegistryEntry {
    PluginSlotSpec spec;
    bool blacklisted = false;
    std::string reason;
    int64_t mtime = 0;
};

// What an offline render needs of the live plug-ins, taken before it starts.
struct OfflineStates {
    std::map<std::string, std::pair<std::string, std::vector<uint8_t>>> live; // slot -> pluginId, state
    std::map<std::string, std::string> refs;                                  // slot -> the state as saved
    std::map<std::string, std::string> held;                                  // slot -> why it is silent
};

#if S88_HAS_POSIX_IPC
// Out-of-process plugin instance backed by `s88-plugin-worker`, POSIX shm audio exchange,
// lock-free RT doorbell wakeup with hard deadline + 3-miss hang timeout, and AF_UNIX socket control IPC.
// Crash or hang terminates only the worker child process.
class SandboxClientInstance final : public ExternalPluginInstance {
public:
    SandboxClientInstance(std::string workerExe, PluginSlotSpec spec);
    ~SandboxClientInstance() override;

    bool startAndLoad(std::string* errorOut = nullptr);
    int workerPid() const { return pid.load(std::memory_order_acquire); }
    void killHungWorker();
    void notifyWake(double graceMs = 2000.0);

    const PluginSlotSpec& spec() const override { return info; }
    void prepare(double sampleRate, int maxBlock) override;
    void reset() override;
    void process(float* const* inCh, int numIn,
                 float* const* outCh, int numOut,
                 int numSamples,
                 const ExternalMidiMsg* midi, int numMidi) override;
    void processWithContext(float* const* inCh, int numIn,
                            float* const* outCh, int numOut,
                            int numSamples,
                            const ExternalProcessContext& ctx) override;
    void setNonRealtime(bool offline) override;
    int latencySamples() const override { return latency.load(std::memory_order_acquire); }
    bool setParam(uint32_t id, float normalized01) override;
    float getParam(uint32_t id) const override;
    bool getState(std::vector<uint8_t>& out) const override;
    bool setState(const std::vector<uint8_t>& data) override;
    bool popTouch(uint32_t& id) override;
    bool popGestureEnd(uint32_t& id, float& value) override;
    bool popGestureEnd(uint32_t& id, float& value, float& startValue) override;
    bool hasEditor() const override { return editorAvailable.load(std::memory_order_acquire); }
    bool openEditor() override;
    void closeEditor() override;
    PluginState health() const override { return state.load(std::memory_order_acquire); }
    bool needsWorkerKill() const override { return killRequested.load(std::memory_order_acquire); }
    bool lastBlockMissed() const override { return missCount.load(std::memory_order_acquire) > 0; }
    bool reload() override;
    std::vector<PluginParamDesc> parameters() const override;
    std::string paramDisplayText(uint32_t id) const override;

private:
    void markCrashed(const std::string& reason);
    void teardown();
    void teardownUnlocked();
    void reapOrKillUnlocked(bool forceKill);
    bool sendAndWait(SandboxMsgType type, const void* payload, uint32_t bytes,
                     SandboxHeader& ackHdr, std::vector<uint8_t>& ackPayload);
    bool sendAndWait(SandboxMsgType type, const std::string& payload,
                     SandboxHeader& ackHdr, std::vector<uint8_t>& ackPayload);

    std::string workerPath;
    PluginSlotSpec info;
    std::atomic<int> pid { -1 };
    int clientFd = -1;
    int reqWriteFd = -1;
    int doneReadFd = -1;
    int shmFd = -1;
    ShmAudioBlock* shm = nullptr;
    std::atomic<double> preparedSr { 48000.0 };
    int preparedBlock = 512;
    std::atomic<uint64_t> seqCounter { 1 };
    std::atomic<uint64_t> lastSentJob { 0 };
    std::atomic<uint32_t> missCount { 0 };
    std::atomic<int64_t> lastCallbackNs { 0 };
    std::atomic<int64_t> wakeGraceUntilNs { 0 };
    std::atomic<int> latency { 0 };
    std::atomic<bool> nonRealtime { false };
    std::atomic<bool> killRequested { false };
    std::atomic<bool> editorAvailable { false };
    std::atomic<PluginState> state { PluginState::Empty };
    uint32_t hostGestureRd = 0;
    mutable std::mutex ipcMu;
    std::vector<uint8_t> cachedState;
};
#endif // S88_HAS_POSIX_IPC

class PluginHostManager {
public:
    PluginHostManager();
    ~PluginHostManager();

    void setWorkerPath(const std::string& path);
    std::string workerPath() const { return workerExe; }

    void setRegistryPath(const std::string& path);
    std::string registryPath() const { return regPath; }

    bool loadRegistry();
    bool saveRegistry() const;

    void blacklistPlugin(const std::string& pluginId, const std::string& reason);
    bool isBlacklisted(const std::string& pluginId) const;
    void copyRegistryFrom(const PluginHostManager& other);

    // States that came inside an opened file are held until the person approves them. They stay
    // held, or declined, on disk beside the registry, whatever the song or the app does meanwhile.
    void markStateUntrusted(const std::string& stateRef);
    void markStatesUntrusted(const std::vector<std::string>& stateRefs);
    bool isStateUntrusted(const std::string& stateRef) const;
    bool isStateDeclined(const std::string& stateRef) const;
    void approveStateRefs(const std::vector<std::string>& refs, bool allow);
    using SaveBlob = std::function<std::string(const std::vector<uint8_t>&)>;
    Json captureSlotStates(const SaveBlob& saveBlob) const;
    // For freeze and export. A held slot has the plug-in's default state, which is nobody's: it is named, not read.
    OfflineStates offlineStates(const SaveBlob& saveBlob) const;
    // Can every slot be rendered? If not, which plug-ins and why. A held slot is silent, so it cannot.
    bool offlineReady(std::string& failedSlot, std::string& failedPlugin, std::string& failedError) const;

    // Scans directories out-of-process via `s88-plugin-worker --scan` with mtime cache and 15 s timeout.
    // CANCEL set: the scan ends within a few milliseconds and the registry stays as it was.
    std::vector<PluginRegistryEntry> scanDirectories(const std::vector<std::string>& dirs,
                                                     const std::atomic<bool>* cancel = nullptr);
    Json scanDirectoriesJson(const std::vector<std::string>& dirs, const std::atomic<bool>* cancel = nullptr);
    std::vector<PluginRegistryEntry> listPlugins() const;

    // Creates a sandboxed out-of-process instance for CLAP, VST3, AU, and builtin:// probes.
    std::shared_ptr<ExternalHostSlot> loadSlot(const std::string& slotId,
                                               const PluginSlotSpec& spec,
                                               double sampleRate, int maxBlock,
                                               std::string* errorOut = nullptr);
    // New snapshot, same worker when possible. No writes to published spec strings.
    std::shared_ptr<ExternalHostSlot> resolve(const std::string& id, const PluginSlotSpec& spec,
                                              double sr, int block);
    std::vector<Json> events();
    void removeSlot(const std::string& slotId);
    std::shared_ptr<ExternalHostSlot> slot(const std::string& slotId) const;
    std::vector<std::pair<std::string, std::shared_ptr<ExternalHostSlot>>> allSlots() const;
    void reapHungWorkers();
    void notifySystemWake(double graceMs = 2000.0);
    bool reloadSlot(const std::string& slotId, std::string* errorOut = nullptr);
    bool openEditor(const std::string& slotId, std::string* errorOut = nullptr);
    void closeEditor(const std::string& slotId);

    // Unified JSON command dispatcher for native bridge endpoints:
    // host.scanPlugins, host.listPlugins, host.loadPlugin, host.getParams,
    // host.openEditor, host.closeEditor, host.reloadPlugin, host.freezeTrack,
    // io.devices, io.configure, io.pingHardware
    Json callBridge(const std::string& cmd, const Json& args, bool& handled);

    IoMatrixConfig& ioConfig() { return io; }
    const IoMatrixConfig& ioConfig() const { return io; }

    static std::string defaultRegistryPath();
    static std::vector<std::string> defaultClapDirectories();
    static std::vector<std::string> defaultPluginDirectories();

private:
    std::string workerExe;
    std::string regPath;
    mutable std::mutex mu;
    std::vector<PluginRegistryEntry> registry;
    std::map<std::string, std::shared_ptr<ExternalHostSlot>> slots;
    std::map<std::string, std::weak_ptr<ExternalPluginInstance>> notified;
    std::map<std::string, std::map<uint32_t, float>> slotBaselines;
    std::string trustPath() const;
    void loadTrustUnlocked();
    bool saveTrustUnlocked() const;
    void noteCaptured(const std::string& slotId, const std::string& ref) const;
    // What a slot's running worker has given of itself: the song naming one of these is no new state.
    mutable std::map<std::string, std::vector<std::string>> capturedRefs;
    std::set<std::string> untrustedStateRefs; // (the declined ones too)
    std::set<std::string> declinedStateRefs;
    std::set<std::string> trustedStateRefs;
    IoMatrixConfig io = IoMatrixConfig::defaultConfig();
    struct JuceHostImpl;
    std::unique_ptr<JuceHostImpl> juceImpl;
};

} // namespace s88::host
