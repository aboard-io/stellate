#include "HostIo.h"
#include <algorithm>

#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
#include <juce_audio_devices/juce_audio_devices.h>
#endif

namespace s88::host {

struct HostIo::Devices {
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
    juce::AudioDeviceManager all;
#endif
};

HostIo::HostIo() = default;
HostIo::~HostIo() = default;

Json HostIo::callBridge(const std::string& cmd, const Json& args, bool& handled) {
    handled = true;
    if (cmd == "io.devices") {
        Json out = Json::object();
        Json inputs = Json::array(), outputs = Json::array(), rates = Json::array(), buffers = Json::array();
#if defined(S88_HAS_JUCE) && S88_HAS_JUCE
        if (!devices) devices = std::make_unique<Devices>();
        for (auto* type : devices->all.getAvailableDeviceTypes()) {
            type->scanForDevices();
            for (const bool in : { true, false }) for (const auto& name : type->getDeviceNames(in)) {
                Json d = Json::object();
                d.set("id", name.toStdString());
                d.set("name", name.toStdString());
                (in ? inputs : outputs).push(d);
            }
        }
#endif
        for (int r : { 44100, 48000, 88200, 96000 }) rates.push(r);
        for (int b : { 64, 128, 256, 512, 1024 }) buffers.push(b);
        out.set("inputs", inputs);
        out.set("outputs", outputs);
        out.set("sampleRates", rates);
        out.set("bufferSizes", buffers);
        out.set("config", ioMatrixToJson(io));
        return out;
    }
    if (cmd == "io.configure") {
        if (args[0].isObject()) {
            const IoMatrixConfig next = ioMatrixFromJson(args[0]);
            std::string why;
            if (!next.validate(&why)) {
                Json out = Json::object();
                out.set("ok", false);
                out.set("error", why);
                return out;
            }
            io = next;
        }
        Json out = Json::object();
        out.set("ok", true);
        out.set("config", ioMatrixToJson(io));
        return out;
    }
    if (cmd == "io.pingHardware") {
        const Json& req = args[0];
        const int sendBus = req.isObject() ? req["sendBus"].integer(0) : 0;
        const int returnBus = req.isObject() ? req["returnBus"].integer(0) : 0;
        // Native loopback ping uses actual audio device when running; offline fallback reports round-trip buffer latency.
        const int estSamples = std::max(0, req.isObject() && req["measuredSamples"].isNumber()
            ? req["measuredSamples"].integer(io.bufferSize * 2)
            : io.bufferSize * 2);
        Json out = Json::object();
        out.set("ok", true);
        out.set("sendBus", sendBus);
        out.set("returnBus", returnBus);
        out.set("latencySamples", estSamples);
        out.set("simulated", !(req.isObject() && req["measuredSamples"].isNumber())); // (two buffers, not a measurement)
        out.set("latencyMs", io.sampleRate > 0 ? (double(estSamples) * 1000.0 / io.sampleRate) : 0.0);
        return out;
    }
    handled = false;
    return Json();
}

} // namespace s88::host
