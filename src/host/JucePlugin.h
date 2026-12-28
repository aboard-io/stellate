// A VST3 or an Audio Unit in this process, through JUCE. Only s88-plugin-host.app has it, and the measurement that compares
// the two ways (tests/s88hostcost.mm): the app itself never loads one.
#pragma once
#include "SandboxServer.h"

namespace s88::host {

// On the message thread; done is called there too, perhaps later
void loadJucePlugin(const PluginSlotSpec& want, const Maker::Loaded& done);

// What a bundle has in it, or the Audio Unit of one id ("aufx,dely,appl")
std::vector<PluginSlotSpec> scanJucePlugin(const std::string& what, std::string* error);

// The Audio Units this Mac knows of, by name alone: none is opened. maker: only that one's (its four letters)
std::vector<PluginSlotSpec> listAudioUnits(const std::string& maker);

} // namespace s88::host
