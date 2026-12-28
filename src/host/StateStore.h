// What a hosted plug-in saves, kept beside the song and never in it (docs/PLUGIN-HOSTING.md 3): the song has only its name,
// "sha256:" and what the bytes come to. So one state is kept once, however many songs and steps of undo have it, and a file
// that is not what its name says is not given to a plug-in. Nothing here is ever thrown away: a song in a backup, on another disk
// or in a step of undo may name it, and nobody can know them all.
#pragma once
#include "../stellate88/Json.h"
#include <cstdint>
#include <map>
#include <mutex>
#include <string>
#include <vector>

namespace s88::host {

std::string stateName(const std::vector<uint8_t>& bytes); // "sha256:<64 hex digits>"
bool isStateName(const std::string& ref);
// One larger than this is not kept, nor read; and a song's file has this much of them at most (ui/os/core/plugin-states.js)
constexpr size_t kMaxState = size_t(128) << 20, kMaxStates = size_t(256) << 20;
// how many bytes so many signs of base64 are, the last (0 to 2) of them = and nothing
constexpr size_t bytesInBase64(size_t signs, size_t none) { return signs / 4 * 3 - (signs < 4 ? 0 : none); }

class StateStore {
public:
    explicit StateStore(std::string folder = {}) : dir(std::move(folder)) {}
    void setFolder(const std::string& folder);
    std::string put(const std::vector<uint8_t>& bytes); // its name, or "" where it cannot be kept
    bool get(const std::string& ref, std::vector<uint8_t>& bytes) const;
    // One that came with a song or a project, under its name. Where the folder will not have it, it is held here until we go,
    // so that whoever saves the song again still has it. False: it is not what its name says
    bool take(const std::string& ref, const std::vector<uint8_t>& bytes);
    bool has(const std::string& ref) const { std::vector<uint8_t> b; return get(ref, b); }

private:
    std::string pathOf(const std::string& ref) const;
    mutable std::mutex mu;
    std::string dir;
    std::map<std::string, std::vector<uint8_t>> held; // take's
};

// The states a song names, each once, in its order
std::vector<std::string> statesNamed(const Json& song);
// the plug-in of SONG that has it, by its name; empty: none
std::string pluginNamed(const Json& song, const std::string& ref);

} // namespace s88::host
