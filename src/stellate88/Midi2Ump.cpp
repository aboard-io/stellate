#include "Midi2Ump.h"
#include <algorithm>
#include <cmath>

namespace s88::ump {

namespace {

uint32_t header64(uint8_t group, uint8_t opcode, uint8_t ch, uint8_t b2, uint8_t b3) noexcept {
    return (0x4u << 28)
         | (uint32_t(group & 0x0Fu) << 24)
         | (uint32_t(opcode & 0x0Fu) << 20)
         | (uint32_t(ch & 0x0Fu) << 16)
         | (uint32_t(b2) << 8)
         | uint32_t(b3);
}

} // namespace

size_t packetWordCount(uint32_t word0) noexcept {
    const uint32_t mt = (word0 >> 28) & 0x0Fu;
    switch (mt) {
        case 0x0: case 0x1: case 0x2: case 0x6: case 0x7: return 1;
        case 0x3: case 0x4: case 0x8: case 0x9: case 0xA: return 2;
        case 0xB: case 0xC: return 3;
        case 0x5: case 0xD: case 0xE: case 0xF: return 4;
        default: return 1;
    }
}

uint32_t scaleUp(uint32_t srcVal, unsigned srcBits, unsigned dstBits) noexcept {
    if (srcBits == 0 || dstBits == 0) return 0;
    const uint32_t srcMask = (srcBits >= 32) ? 0xFFFFFFFFu : ((1u << srcBits) - 1u);
    srcVal &= srcMask;
    if (srcBits >= dstBits) return srcVal >> (srcBits - dstBits);

    const unsigned scaleBits = dstBits - srcBits;
    uint32_t dst = srcVal << scaleBits;
    const uint32_t center = 1u << (srcBits - 1);
    if (srcVal > center && srcBits > 1) {
        const unsigned repeatBits = srcBits - 1;
        const uint32_t repeatMask = (1u << repeatBits) - 1u;
        const uint32_t repeatVal = srcVal & repeatMask;
        int shift = int(scaleBits) - int(repeatBits);
        while (shift > 0) {
            dst |= repeatVal << unsigned(shift);
            shift -= int(repeatBits);
        }
        if (shift <= 0 && unsigned(-shift) < 32) {
            dst |= repeatVal >> unsigned(-shift);
        }
    }
    if (dstBits < 32) dst &= (1u << dstBits) - 1u;
    return dst;
}

double unipolar32ToNormalized(uint32_t data32) noexcept {
    return double(data32) / 4294967295.0;
}

uint32_t normalizedToUnipolar32(double norm01) noexcept {
    if (!std::isfinite(norm01)) return 0u;
    const double c = std::clamp(norm01, 0.0, 1.0);
    return uint32_t(std::llround(c * 4294967295.0));
}

double bipolar32ToNormalized(uint32_t data32) noexcept {
    if (data32 <= kCenter32) {
        return (double(data32) - 2147483648.0) / 2147483648.0;
    }
    return double(data32 - kCenter32) / 2147483647.0;
}

uint32_t normalizedToBipolar32(double normMinus1To1) noexcept {
    if (!std::isfinite(normMinus1To1)) return kCenter32;
    const double c = std::clamp(normMinus1To1, -1.0, 1.0);
    if (c <= 0.0) {
        const double v = 2147483648.0 + c * 2147483648.0;
        return uint32_t(std::clamp(std::llround(v), 0LL, 2147483648LL));
    }
    const double v = 2147483648.0 + c * 2147483647.0;
    return uint32_t(std::clamp(std::llround(v), 2147483648LL, 4294967295LL));
}

double unipolar16ToNormalized(uint16_t data16) noexcept {
    return double(data16) / 65535.0;
}

uint16_t normalizedToUnipolar16(double norm01) noexcept {
    if (!std::isfinite(norm01)) return 0u;
    const double c = std::clamp(norm01, 0.0, 1.0);
    return uint16_t(std::clamp(std::llround(c * 65535.0), 0LL, 65535LL));
}

float unipolar32ToMidi127Centered(uint32_t data32) noexcept {
    if (data32 <= kCenter32) {
        return float((double(data32) / 2147483648.0) * 64.0);
    }
    return float(64.0 + (double(data32 - kCenter32) / 2147483647.0) * 63.0);
}

float pitchBend32ToSemitones(uint32_t data32, float rangeSemitones) noexcept {
    return float(bipolar32ToNormalized(data32) * double(rangeSemitones));
}

uint32_t semitonesToPitchBend32(double semitones, float rangeSemitones) noexcept {
    if (rangeSemitones <= 0.0f) return kCenter32;
    return normalizedToBipolar32(semitones / double(rangeSemitones));
}

bool decode(const uint32_t* words, size_t wordCount, UmpMessage& out) noexcept {
    out = UmpMessage {};
    if (!words || wordCount == 0) return false;

    const uint32_t w0 = words[0];
    const size_t needed = packetWordCount(w0);
    if (wordCount < needed) return false;

    out.messageType = uint8_t((w0 >> 28) & 0x0Fu);
    out.group = uint8_t((w0 >> 24) & 0x0Fu);
    out.wordsConsumed = needed;

    if (out.messageType == uint8_t(MessageType::Midi1ChannelVoice)) {
        const uint8_t status = uint8_t((w0 >> 20) & 0x0Fu);
        const uint8_t ch = uint8_t((w0 >> 16) & 0x0Fu);
        const uint8_t d1 = uint8_t((w0 >> 8) & 0x7Fu);
        const uint8_t d2 = uint8_t(w0 & 0x7Fu);
        out.channel = ch;
        out.translatedFromMidi1 = true;

        switch (status) {
            case 0x8:
                out.opcode = Opcode::NoteOff;
                out.note = d1;
                out.index = d1;
                out.velocity16 = uint16_t(scaleUp(d2, 7, 16));
                return true;
            case 0x9:
                if (d2 == 0) {
                    out.opcode = Opcode::NoteOff;
                    out.velocity16 = 0;
                } else {
                    out.opcode = Opcode::NoteOn;
                    out.velocity16 = uint16_t(scaleUp(d2, 7, 16));
                }
                out.note = d1;
                out.index = d1;
                return true;
            case 0xA:
                out.opcode = Opcode::PolyPressure;
                out.note = d1;
                out.index = d1;
                out.data32 = scaleUp(d2, 7, 32);
                return true;
            case 0xB:
                out.opcode = Opcode::ControlChange;
                out.index = d1;
                out.data32 = scaleUp(d2, 7, 32);
                return true;
            case 0xC:
                out.opcode = Opcode::ProgramChange;
                out.program = d1;
                return true;
            case 0xD:
                out.opcode = Opcode::ChannelPressure;
                out.data32 = scaleUp(d1, 7, 32);
                return true;
            case 0xE: {
                out.opcode = Opcode::PitchBend;
                const uint32_t pb14 = (uint32_t(d2) << 7) | uint32_t(d1);
                out.data32 = scaleUp(pb14, 14, 32);
                return true;
            }
            default:
                return false;
        }
    }

    if (out.messageType == uint8_t(MessageType::Midi2ChannelVoice)) {
        const uint32_t w1 = words[1];
        const uint8_t status = uint8_t((w0 >> 20) & 0x0Fu);
        out.channel = uint8_t((w0 >> 16) & 0x0Fu);
        const uint8_t b2 = uint8_t((w0 >> 8) & 0x7Fu);
        const uint8_t b3 = uint8_t(w0 & 0xFFu);

        switch (status) {
            case 0x0:
                out.opcode = Opcode::RegisteredPerNoteCtrl;
                out.note = b2;
                out.index = b3;
                out.data32 = w1;
                return true;
            case 0x1:
                out.opcode = Opcode::AssignablePerNoteCtrl;
                out.note = b2;
                out.index = b3;
                out.data32 = w1;
                return true;
            case 0x6:
                out.opcode = Opcode::PerNotePitchBend;
                out.note = b2;
                out.index = b2;
                out.data32 = w1;
                return true;
            case 0x8:
                out.opcode = Opcode::NoteOff;
                out.note = b2;
                out.index = b2;
                out.attributeType = b3;
                out.velocity16 = uint16_t((w1 >> 16) & 0xFFFFu);
                out.attributeData = uint16_t(w1 & 0xFFFFu);
                return true;
            case 0x9:
                out.opcode = Opcode::NoteOn;
                out.note = b2;
                out.index = b2;
                out.attributeType = b3;
                out.velocity16 = uint16_t((w1 >> 16) & 0xFFFFu);
                out.attributeData = uint16_t(w1 & 0xFFFFu);
                return true;
            case 0xA:
                out.opcode = Opcode::PolyPressure;
                out.note = b2;
                out.index = b2;
                out.data32 = w1;
                return true;
            case 0xB:
                out.opcode = Opcode::ControlChange;
                out.index = b2;
                out.data32 = w1;
                return true;
            case 0xC:
                out.opcode = Opcode::ProgramChange;
                out.bankValid = (b3 & 0x01u) != 0;
                out.program = uint8_t((w1 >> 24) & 0x7Fu);
                out.bankMsb = uint8_t((w1 >> 8) & 0x7Fu);
                out.bankLsb = uint8_t(w1 & 0x7Fu);
                return true;
            case 0xD:
                out.opcode = Opcode::ChannelPressure;
                out.data32 = w1;
                return true;
            case 0xE:
                out.opcode = Opcode::PitchBend;
                out.data32 = w1;
                return true;
            default:
                return false;
        }
    }

    return false;
}

void encodeNoteOn(uint8_t group, uint8_t ch, uint8_t note, uint16_t vel16,
                  uint8_t attrType, uint16_t attrData, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::NoteOn), ch, uint8_t(note & 0x7Fu), attrType);
    out[1] = (uint32_t(vel16) << 16) | uint32_t(attrData);
}

void encodeNoteOff(uint8_t group, uint8_t ch, uint8_t note, uint16_t vel16,
                   uint8_t attrType, uint16_t attrData, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::NoteOff), ch, uint8_t(note & 0x7Fu), attrType);
    out[1] = (uint32_t(vel16) << 16) | uint32_t(attrData);
}

void encodePerNotePitchBend(uint8_t group, uint8_t ch, uint8_t note,
                            uint32_t bend32, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::PerNotePitchBend), ch, uint8_t(note & 0x7Fu), 0);
    out[1] = bend32;
}

void encodePerNotePolyPressure(uint8_t group, uint8_t ch, uint8_t note,
                               uint32_t pressure32, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::PolyPressure), ch, uint8_t(note & 0x7Fu), 0);
    out[1] = pressure32;
}

void encodePerNoteRegController(uint8_t group, uint8_t ch, uint8_t note,
                                uint8_t controller, uint32_t data32, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::RegisteredPerNoteCtrl), ch, uint8_t(note & 0x7Fu), controller);
    out[1] = data32;
}

void encodePerNoteAssignController(uint8_t group, uint8_t ch, uint8_t note,
                                   uint8_t controller, uint32_t data32, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::AssignablePerNoteCtrl), ch, uint8_t(note & 0x7Fu), controller);
    out[1] = data32;
}

void encodeControlChange(uint8_t group, uint8_t ch, uint8_t cc,
                         uint32_t data32, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::ControlChange), ch, uint8_t(cc & 0x7Fu), 0);
    out[1] = data32;
}

void encodeChannelPressure(uint8_t group, uint8_t ch, uint32_t pressure32, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::ChannelPressure), ch, 0, 0);
    out[1] = pressure32;
}

void encodeChannelPitchBend(uint8_t group, uint8_t ch, uint32_t bend32, uint32_t out[2]) noexcept {
    out[0] = header64(group, uint8_t(Opcode::PitchBend), ch, 0, 0);
    out[1] = bend32;
}

uint32_t encodeMidi1(uint8_t group, uint8_t status, uint8_t data1, uint8_t data2) noexcept {
    return (0x2u << 28)
         | (uint32_t(group & 0x0Fu) << 24)
         | (uint32_t(status & 0xFFu) << 16)
         | (uint32_t(data1 & 0x7Fu) << 8)
         | uint32_t(data2 & 0x7Fu);
}

} // namespace s88::ump
