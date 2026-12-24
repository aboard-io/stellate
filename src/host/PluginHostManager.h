// Unified Plugin Host Manager: out-of-process POSIX sandbox worker for CLAP/crash isolation,
// crash-blacklisted plugin registry (~/Music/STELLATE 88/plugins.json), and JUCE AU/VST3 +
// native editor windows + CoreAudio/ASIO/WASAPI device config under #if S88_HAS_JUCE.
#pragma once
#include "../stellate88/ExternalNode.h"
#include "../stellate88/IoMatrix.h"
#include "../stellate88/Json.h"
#include "SandboxProtocol.h"
#include <atomic>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace s88::host {

struct PluginRegistryEntry {
    PluginSlotSpec spec;
    bool blacklisted = false;
    std::string reason;
};

#if S88_HAS_POSIX_IPC
// Out-of-process plugin instance backed by `s88-plugin-worker`, POSIX shm audio exchange,
// and AF_UNIX socket control IPC. Crash terminates only the worker child process.
class SandboxClientInstance final : public ExternalPluginInstance {
public:
    SandboxClientInstance(std::string workerExe, PluginSlotSpec spec);
    ~SandboxClientInstance() override;

    bool startAndLoad(std::string* errorOut = nullptr);
    int workerPid() const { return pid; }

    const PluginSlotSpec& spec() const override { return info; }
    void prepare(double sampleRate, int maxBlock) override;
    void reset() override;
    void process(float* const* inCh, int numIn,
                 float* const* outCh, int numOut,
                 int numSamples,
                 const ExternalMidiMsg* midi, int numMidi) override;
    int latencySamples() const override { return latency.load(std::memory_order_acquire); }
    bool setParam(uint32_t id, float normalized01) override;
    float getParam(uint32_t id) const override;
    bool getState(std::vector<uint8_t>& out) const override;
    bool setState(const std::vector<uint8_t>& data) override;
    PluginState health() const override { return state.load(std::memory_order_acquire); }
    bool reload() override;

private:
    void markCrashed(const std::string& reason);
    void teardown();
    bool sendAndWait(SandboxMsgType type, const void* payload, uint32_t bytes,
                     SandboxHeader& ackHdr, std::vector<uint8_t>& ackPayload);
    bool sendAndWait(SandboxMsgType type, const std::string& payload,
                     SandboxHeader& ackHdr, std::vector<uint8_t>& ackPayload);

    std::string workerPath;
    PluginSlotSpec info;
    int pid = -1;
    int listenFd = -1;
    int clientFd = -1;
    std::string sockPath;
    std::string shmName;
    int shmFd = -1;
    ShmAudioBlock* shm = nullptr;
    double preparedSr = 48000.0;
    int preparedBlock = 512;
    std::atomic<uint64_t> seqCounter { 1 };
    std::atomic<int> latency { 0 };
    std::atomic<PluginState> state { PluginState::Empty };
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

    // Scans directories for .clap bundles (plus AU/VST3 when S88_HAS_JUCE is enabled).
    std::vector<PluginRegistryEntry> scanDirectories(const std::vector<std::string>& dirs);
    std::vector<PluginRegistryEntry> listPlugins() const;

    // Creates a sandboxed CLAP/builtin instance (or JUCE AU/VST3 instance under S88_HAS_JUCE).
    std::shared_ptr<ExternalHostSlot> loadSlot(const std::string& slotId,
                                               const PluginSlotSpec& spec,
                                               double sampleRate, int maxBlock,
                                               std::string* errorOut = nullptr);
    std::shared_ptr<ExternalHostSlot> slot(const std::string& slotId) const;
    bool reloadSlot(const std::string& slotId, std::string* errorOut = nullptr);
    bool openEditor(const std::string& slotId, std::string* errorOut = nullptr);
    void closeEditor(const std::string& slotId);

    // Unified JSON command dispatcher for native bridge endpoints:
    // host.scanPlugins, host.listPlugins, host.loadPlugin, host.openEditor,
    // host.reloadPlugin, host.freezeTrack, io.devices, io.configure, io.pingHardware
    Json callBridge(const std::string& cmd, const Json& args, bool& handled);

    IoMatrixConfig& ioConfig() { return io; }
    const IoMatrixConfig& ioConfig() const { return io; }

    static std::string defaultRegistryPath();
    static std::vector<std::string> defaultClapDirectories();

private:
    std::string workerExe;
    std::string regPath;
    mutable std::mutex mu;
    std::vector<PluginRegistryEntry> registry;
    std::map<std::string, std::shared_ptr<ExternalHostSlot>> slots;
    IoMatrixConfig io = IoMatrixConfig::defaultConfig();
    struct JuceHostImpl;
    std::unique_ptr<JuceHostImpl> juceImpl;
};

} // namespace s88::host
