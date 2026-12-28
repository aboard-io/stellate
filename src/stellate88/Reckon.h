// How much memory a thing of the song's takes, before it is made (Heap.h), and what was left out for want of it. Each is a
// little more than what it turns out to be, never less: tests/s88room.cpp makes every one and compares.
#pragma once
#include "Heap.h"
#include "Json.h"
#include <algorithm>
#include <string>
#include <vector>

namespace s88 {
struct InsertSlot;
struct Song;
class Json;
namespace mc { struct Prog; }
namespace graph { struct Program; }

constexpr size_t poolsSpare = 10 * heap::MB; // less than that, and the voices of an instrument that is in no song are let go at once

struct Need {
    size_t bytes = 0, piece = 0, brief = 0; // (piece: its largest block. brief: what it takes besides, only while it is made; one is made at a time)
    Need() = default;
    Need(size_t b, size_t p) : bytes(b), piece(std::min(b, p)) {}
    Need& operator+=(const Need& n) { bytes += n.bytes; piece = std::max(piece, n.piece); brief = std::max(brief, n.brief); return *this; }
    size_t most() const { return bytes + brief; }
    bool fits() const { return heap::fits(most(), piece); }
};

Need insertNeed(const InsertSlot& s, const Song& song, double sr); // an effect in a slot
namespace tabletop { struct Spec; Need roomNeed(const Spec& s, double sr); Need bodiesNeed(); }                                          // what goes about on a table (table/Bodies.h)
Need sendNeed(int fxType, double sr);                                               // a send's program
Need programNeed(const mc::Prog& p, double sr);                                     // a design of the song's own
Need rackNeed(const graph::Program& p, double sr);                                  // a rack, for one voice

// Text of a song: the values made of it, and then the song itself. Reckoned before either
struct SongNeed {
    size_t text = 0, doc = 0, song = 0, values = 0;
    // the reader's own while it reads: a copy of the text, and a block of 16 bytes a value (JsonRatio.h); and the larger
    size_t reading() const { return text + block(); }
    size_t piece() const { return std::max(text, block()); }
    size_t block() const { return text > 0 ? text / jsonRatio(text, values) * 16 + 1024 : 0; }
};
SongNeed songNeed(const char* json, size_t length);
inline SongNeed songNeed(const std::string& json) { return songNeed(json.data(), json.size()); }
SongNeed songNeed(const Json& doc);

// What the song asks for and does not get. The page says it in the reader's language (ui/room-left.js); say() is for a
// host and a terminal
struct LeftOut {
    std::string kind;  // "effect", "send", "instrument", "notes", "transitions", "delays", "sound", "take", "loop", "work", "song", "edit"
    std::string what;  // its name ("CONVOLVER"), if it has one
    std::string where; // the track, the group or the loop it is on
    bool operator==(const LeftOut& o) const { return kind == o.kind && what == o.what && where == o.where; }
};
std::string say(const LeftOut& l);

} // namespace s88
