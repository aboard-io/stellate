// When a program of the microcode may rest (docs/machine/microcode.md 49.13). Worked out from its instructions, never
// from its name.
//
// The question asked: with silence going in and silence in everything that remembers the sound, is what comes out silence,
// whatever the program's own clocks do? Every value is followed through the program as one of two things: surely zero, or
// not (and then why not). A sum is zero when both sides are; a product when either is; a filter, a delay line, an
// envelope when what goes in and what it remembers are. An oscillator, noise, a clock or a constant never is. The memory
// is supposed zero to begin with, and the program gone round until nothing changes, so what is left holds however long it
// runs. Both outputs zero: it may rest. A tremolo may (its LFO only multiplies), a generator may not.
//
// What it says is true of any knobs, tempo and note. Whether the memory IS near zero is looked at as it runs (Machine::
// process): every filter, envelope and line that the analysis supposed zero, so a loop still turning or a tail still
// falling keeps the program awake however long it takes.
//
// One that cannot be said to be silent may still come to stand still. A fuzz with a bias has a constant in it, taken out
// again by a filter: nothing in it sounds, but its memory is not zero. Where nothing but constants reaches the output (no
// clock, no noise, no KEY), and all that is not a clock's stands where it stood, a sample ago and a fiftieth of a second ago,
// with silence coming out, then the same sample comes next, and the one after it, until a knob moves (`settles`).
//
// At rest, only what goes on by itself runs (an LFO's phase, a drift, a smoothed knob): `code`, the program with the rest
// taken out. When that too stands still nothing runs until a knob moves. So it wakes as if it had never slept.
#pragma once
#include "MicroProg.h"

namespace s88::mc {

// why a value is not zero (bits)
enum Why : uint8_t { W_CONST = 1, W_CLOCK = 2, W_NOISE = 4, W_NATIVE = 8, W_NOTE = 16, W_KEY = 32 };

struct Rest {
    bool can = false;
    uint8_t why = 0;          // (it cannot) what reaches its output
    bool settles = false;     // it rests where it comes to stand still, its memory left as it is; what it is told unchanged
    bool key = false;         // its KEY must be silent too (what the KEY brings could be heard)
    bool runs = false;        // something in it goes on by itself: `code`
    bool still = false;       //   which may come to stand still, all it keeps in registers and filters
    bool pos = false, side = false; // `code` reads the song's place; the KEY
    std::vector<Ins> code;    // as long as the program, each instruction in its place; NOP where it has nothing to do
    // what is supposed zero (or, where it settles, to stand still). To be looked at first (its memory), and to be made zero as
    // it falls asleep
    std::vector<uint8_t> lookK, zeroK, lookB, zeroB, lookS, zeroS; // scalar registers, block registers, a SAMPLE region's
    std::vector<uint8_t> q;   // biquads: the filter x 2 + its channel
    std::vector<uint8_t> v;   // vector registers
    std::vector<uint8_t> lines;
    std::vector<uint8_t> free; // the scalars that may hold anything: they go on, and one that dies away is made zero
    std::vector<uint16_t> own; // the instructions with a memory of their own
    bool frames = false;      // the spectra
};
Rest restOf(const Prog& p);
std::string whyWords(uint8_t why);

// (Micro.cpp) the scalar registers (and NK + q, a biquad's design) an instruction reads and writes
void scalarAccess(const Ins& in, int* rd, int& nr, int* wr, int& nw);

} // namespace s88::mc
