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
// Each block holds mono floats or interleaved pairs. Only the final shorts
// survive the second pass, with one peak for the entire recording.
using SampleRead = std::function<bool(size_t at, size_t count, float* out)>;
struct SamplePcm { std::vector<int16_t> left, right; };
SamplePcm samplePcm(const SampleRead&, size_t frames, double rate, size_t length, bool stereo);
int storeSample(Bank&, SamplePcm pcm, double rate, const std::string& name, bool wrap = false);
std::string sampleName(const std::string& name);
int importEncoded(Studio&, std::string_view encoded, bool pcm, const Json& args);
}
