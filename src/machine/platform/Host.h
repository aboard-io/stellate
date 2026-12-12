// The platform layer: what the machine needs from the computer it runs on, beyond SDL3 (which gives it the window,
// input, touch and pen, and audio everywhere): folders, the open and save dialogs, decoding an audio file, the menu
// bar, MIDI in. platform/mac/MacHost.mm on a Mac (Cocoa, CoreMIDI, AudioToolbox); platform/generic/Host.cpp elsewhere;
// an iPad layer (platform/ios/: UIDocumentPicker, the app's Documents, CoreMIDI) sits beside them. Nothing else in
// src/machine/ includes a platform header.
#pragma once
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace s88m::host {

// ~/Music/STELLATE 88/<sub>, made if missing (S88_HOME, when set, stands in for ~/Music/STELLATE 88: tests use it)
std::string userFolder(const std::string& sub);
// where the machine keeps its own things (localStorage): ~/Library/Application Support/STELLATE 88 (or S88_HOME)
std::string supportFolder();
// the app bundle's Resources folder ("" when not in a bundle)
std::string resourcesDir();
// THE way the machine finds its read-only files: rel ("ui", "ui/songs/river.json", "js/host.js") in the bundle's
// Resources, else in the source tree (a build run in place). Defined once, in Stellate88.cpp, on resourcesDir.
std::string resourcePath(const std::string& rel);
// modal dialogs; false when cancelled
bool saveDialog(const std::string& title, const std::string& dir, const std::string& name, std::string& path);
bool openDialog(const std::string& title, const std::string& dir, const std::vector<std::string>& exts, std::string& path);
// an audio file (WAV, AIFF, MP3, CAF, M4A ...) to mono floats; at most maxSecs
bool decodeAudio(const std::vector<uint8_t>& bytes, double maxSecs, std::vector<float>& mono, double& rate);
// the menu bar: File (New, Open, Save, Export Floppy), Edit (Undo, Redo), View (scale, fullscreen); each item calls
// onItem with its name ("file.new", "edit.undo", "view.scale2", "view.fullscreen" ...)
void installMenu(std::function<void(const std::string&)> onItem);
// every MIDI source, in; the callback runs on the MIDI thread
void startMidi(std::function<void(uint8_t, uint8_t, uint8_t)> in);
// MIDI out (spec 60): the computer's MIDI destinations by name, and a message (n bytes) to one by its name, sent to be
// there at ns on the steady clock (s88m::steadyNs; past: now). Generic: none (no MIDI library on this host)
std::vector<std::string> midiDestinations();
void midiSend(const std::string& dest, const uint8_t* bytes, int n, int64_t ns);

} // namespace s88m::host
