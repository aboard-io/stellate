#pragma once
#include <cstdint>
#include <functional>
#include <string>
#include <string_view>
#include <vector>

namespace s88 {
class Studio;
class Json;
struct Bank;

// Sequential reads in source frames, starting at zero again for normalization.
using SampleRead = std::function<bool(size_t at, size_t count, float* mono)>;
std::vector<int16_t> samplePcm(const SampleRead&, size_t frames, double rate, size_t length);
int storeSample(Bank&, std::vector<int16_t> pcm, double rate, const std::string& name);
std::string sampleName(const std::string& name);
int importEncoded(Studio&, std::string_view encoded, bool pcm, const Json& args);
}
