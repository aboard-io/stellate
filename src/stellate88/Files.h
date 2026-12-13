// STELLATE 88: files the screen sends out (an exported floppy PNG). The plugin's save dialog decides where; this is
// the writing, kept apart from JUCE so it is tested (tests/s88test.cpp) without a dialog no one can click.
#pragma once
#include <string>
#include <vector>
#include <cstdint>

namespace s88 {
// standard base64 (what btoa makes), whitespace ignored; false if it is not base64
bool decodeBase64(const std::string& in, std::vector<uint8_t>& out);
// the bytes, written whole to path (a temporary next to it, then renamed); false if anything failed
bool writeBase64File(const std::string& path, const std::string& base64);
// A new song copy must never replace another writer's file.
bool createBase64File(const std::string& path, const std::string& base64);
// S88_EXPORT_DIR, when set: exports go there without a dialog (for tests and for scripted use); "" when not set
std::string exportDirFromEnv();
} // namespace s88
