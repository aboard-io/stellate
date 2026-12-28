// The audio devices and how the song's inputs and outputs lie on them, for the page: io.devices, io.configure, io.pingHardware.
// It has nothing to do with other makers' plug-ins, and is there with or without them.
#pragma once
#include "../stellate88/IoMatrix.h"
#include "../stellate88/Json.h"
#include <memory>
#include <string>

namespace s88::host {

class HostIo {
public:
    HostIo();
    ~HostIo();
    Json callBridge(const std::string& cmd, const Json& args, bool& handled); // the message thread's
    const IoMatrixConfig& config() const { return io; }

private:
    IoMatrixConfig io = IoMatrixConfig::defaultConfig();
    struct Devices; // (JUCE's, where the build has it: the first time they are asked for)
    std::unique_ptr<Devices> devices;
};

} // namespace s88::host
