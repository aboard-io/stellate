// Pure-C++17 MIDI 2.0 Universal MIDI Packet (UMP) decoder & encoder.
// Supports Message Type 0x4 (64-bit MIDI 2.0 Channel Voice: Note On/Off with 16-bit velocity
// & attribute, Per-Note Pitch Bend 32-bit, Per-Note Poly Pressure 32-bit, Registered/Assignable
// Per-Note Controllers 32-bit, Channel Pitch Bend 32-bit, Control Change 32-bit, Channel Pressure
// 32-bit, Program Change) and Message Type 0x2 (32-bit MIDI 1.0 Channel Voice translation).
#pragma once
#include <cstddef>
#include <cstdint>

namespace s88::ump {

enum class MessageType : uint8_t {
    Utility = 0x0,
    System = 0x1,
    Midi1ChannelVoice = 0x2,
    Data64 = 0x3,
    Midi2ChannelVoice = 0x4,
    Data128 = 0x5,
};

enum class Opcode : uint8_t {
    None = 0xFF,
    RegisteredPerNoteCtrl = 0x0,
    AssignablePerNoteCtrl = 0x1,
    PerNotePitchBend = 0x6,
    NoteOff = 0x8,
    NoteOn = 0x9,
    PolyPressure = 0xA,
    ControlChange = 0xB,
    ProgramChange = 0xC,
    ChannelPressure = 0xD,
    PitchBend = 0xE,
};

constexpr uint32_t kCenter32 = 0x80000000u;
constexpr uint8_t kCtrlBrightness = 74; // Registered/Assignable Per-Note & CC 74 (MPE Slide / Timbre)

// Returns UMP packet size in 32-bit words (1..4) from word 0's Message Type nibble.
size_t packetWordCount(uint32_t word0) noexcept;

// Standard MIDI 2.0 bit-replication upscaling (e.g., 7->16, 7->32, 14->32).
uint32_t scaleUp(uint32_t srcVal, unsigned srcBits, unsigned dstBits) noexcept;

// Full-precision value conversions.
double unipolar32ToNormalized(uint32_t data32) noexcept;
uint32_t normalizedToUnipolar32(double norm01) noexcept;
double bipolar32ToNormalized(uint32_t data32) noexcept;
uint32_t normalizedToBipolar32(double normMinus1To1) noexcept;
double unipolar16ToNormalized(uint16_t data16) noexcept;
uint16_t normalizedToUnipolar16(double norm01) noexcept;
float unipolar32ToMidi127Centered(uint32_t data32) noexcept; // 0->0, 0x80000000->64, 0xFFFFFFFF->127
float pitchBend32ToSemitones(uint32_t data32, float rangeSemitones) noexcept;
uint32_t semitonesToPitchBend32(double semitones, float rangeSemitones) noexcept;

struct UmpMessage {
    uint8_t messageType = 0;
    uint8_t group = 0;
    uint8_t channel = 0;       // 0..15 (MIDI wire channel)
    Opcode opcode = Opcode::None;
    uint8_t index = 0;         // note number (0..127) or CC / per-note controller index
    uint8_t note = 0;          // note number (0..127) for per-note messages
    uint8_t attributeType = 0; // Note On/Off attribute type
    uint16_t velocity16 = 0;   // Note On/Off 16-bit velocity
    uint16_t attributeData = 0;// Note On/Off 16-bit attribute data
    uint32_t data32 = 0;       // 32-bit payload for CC, pressure, pitch bend, per-note controllers
    uint8_t program = 0;
    uint8_t bankMsb = 0;
    uint8_t bankLsb = 0;
    bool bankValid = false;
    bool translatedFromMidi1 = false;
    size_t wordsConsumed = 0;

    bool valid() const noexcept { return wordsConsumed > 0 && opcode != Opcode::None; }
};

// Decodes one UMP packet starting at `words[0..wordCount-1]`.
// Returns true for supported MT 0x4 / MT 0x2 channel voice packets.
// `wordsConsumed` is set to the packet's word length when `wordCount` is sufficient, or 0 if truncated.
bool decode(const uint32_t* words, size_t wordCount, UmpMessage& out) noexcept;

// Encodes MIDI 2.0 (MT 0x4, 64-bit) Channel Voice packets into `out[0..1]`.
void encodeNoteOn(uint8_t group, uint8_t ch, uint8_t note, uint16_t vel16,
                  uint8_t attrType, uint16_t attrData, uint32_t out[2]) noexcept;
void encodeNoteOff(uint8_t group, uint8_t ch, uint8_t note, uint16_t vel16,
                   uint8_t attrType, uint16_t attrData, uint32_t out[2]) noexcept;
void encodePerNotePitchBend(uint8_t group, uint8_t ch, uint8_t note,
                            uint32_t bend32, uint32_t out[2]) noexcept;
void encodePerNotePolyPressure(uint8_t group, uint8_t ch, uint8_t note,
                               uint32_t pressure32, uint32_t out[2]) noexcept;
void encodePerNoteRegController(uint8_t group, uint8_t ch, uint8_t note,
                                uint8_t controller, uint32_t data32, uint32_t out[2]) noexcept;
void encodePerNoteAssignController(uint8_t group, uint8_t ch, uint8_t note,
                                   uint8_t controller, uint32_t data32, uint32_t out[2]) noexcept;
void encodeControlChange(uint8_t group, uint8_t ch, uint8_t cc,
                         uint32_t data32, uint32_t out[2]) noexcept;
void encodeChannelPressure(uint8_t group, uint8_t ch, uint32_t pressure32, uint32_t out[2]) noexcept;
void encodeChannelPitchBend(uint8_t group, uint8_t ch, uint32_t bend32, uint32_t out[2]) noexcept;

// Encodes MIDI 1.0 (MT 0x2, 32-bit) Channel Voice packet.
uint32_t encodeMidi1(uint8_t group, uint8_t status, uint8_t data1, uint8_t data2) noexcept;

} // namespace s88::ump
