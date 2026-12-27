// Everything modulatable (docs/STELLATE88.md section 15): one namespace of destinations for mod routes and lanes. Each
// continuous parameter has an address ('OP A FINE', 'CUTOFF', 'MOD ENV D', 'INSERT 2 P3'), a group (the MOD page's
// clusters), a scope (voice: per voice at the control rate; track: once a block for the track), a range and a curve.
// The table is generated from one row per parameter (the operator rows once for A..D); ui/model.js builds M.DESTS the
// same way and tests compare them. Two kinds: the voice's own destinations (PITCH, CUTOFF, OP A LEVEL ...), `code` set,
// moved by the voice's own switch (Synth.cpp's moveByCode, a few multiplies); and the general ones, `code` 0, which move a
// field of the voice's own copy of its patch (a slot each, Track::genV). `code` is also the destination's number in a
// song saved before destinations had names (M.MOD_DSTS 0..24).
#pragma once
#include <string>
#include <vector>

namespace s88 {

struct Patch;

enum DestScope { DS_VOICE, DS_TRACK };
enum DestCurve { DC_LIN, DC_LOG }; // LOG: a route moves it by octaves (times, frequencies); a lane spreads it log
// what a destination moves (the generic ones: the voice's copy of its patch, or the track's strip)
enum DestField {
    F_NONE, F_CODE,
    // an operator's (op = 0..3)
    F_OP_PITCH, F_OP_FINE, F_OP_RATIO, F_OP_HZ, F_OP_FB, F_OP_DETUNE, F_OP_PAN, F_OP_PW, F_OP_BEND, F_OP_X, F_OP_Y, F_OP_Z,
    F_OP_START, F_OP_VEL, F_OP_VOWEL, F_OP_CONS, F_OP_BREATH, F_OP_DAMP, F_OP_SNAP, F_OP_EA, F_OP_ED, F_OP_ES, F_OP_ER,
    // the voice's
    F_GLIDE, F_WIDTH, F_ACCENT, F_SLOP, F_PATCH_LEVEL, F_KEYTRACK, F_FENV, F_GRIT,
    F_MENV_A, F_MENV_D, F_MENV_S, F_MENV_R, F_AMP_A, F_AMP_D, F_AMP_S, F_AMP_R,
    F_LFO_AMOUNT, F_LFO_DELAY, // (op: the LFO, 0..3)
    F_BITS, F_RATE, F_CRUSH, F_SP_RATE, F_SP_SIZE, F_SP_VIB, F_SP_GLIDE,
    // the singing voice's (the patch's first VOICE operator: spec section 21)
    F_SG_LEN, F_SG_RD, F_SG_EFFORT, F_SG_RING, F_SG_OPEN, F_SG_TONGUE, F_SG_NASAL, F_SG_GROWL, F_SG_FRY, F_SG_VIBRATE, F_SG_VIBDELAY,
    F_SG_VIBREG, F_SG_SCOOP, F_SG_OVERSHOOT, F_SG_DICTION, F_SG_LEGATO, F_SG_SHAPE, F_SG_ENGINE, F_SG_VSQ, F_SG_JUST, F_SG_SCATTER,
    F_SG_SPREAD, F_SG_BLEND, F_SG_STAGE, F_SG_INHALE, F_SG_WHISTLE, F_SG_WHARM,
    F_DRV_SPEED, F_DRV_VIB_DEPTH, F_DRV_VIB_SPEED, F_DRV_VIB_DELAY, F_DRV_PORTA, // the music driver's (section 24)
    F_OP_SUB, F_OP_DENS, F_OP_PMOD, F_LFO_GLIDE, // section 31: an operator's SUB, DENSITY and PITCH MOD; an LFO's GLIDE
    F_LFO_Y, F_LFO_Z, F_LFO_SKEW, F_LFO_PHASE, // a CUBE LFO's other two ways; where the middle of its turn is, and where it starts
    // the track's
    F_T_LEVEL, F_T_PAN, F_T_SEND, F_T_EQ, F_T_INS, F_T_INSMIX, // (op: the bus 0.., the EQ band 0..3, the insert 0..2; sub: its parameter)
    F_T_PADMUTE, // a DRUMS track's pad (op: 0..15) silent from a step on: a lane's value 64 and up mutes it (Sequencer.cpp); no route moves it
    F_OP_COARSE, // (s88-voicebatch-sample) a SAMPLE operator's COARSE, semitones (op: 0..3)
    F_T_WIDTH,   // the strip's WIDTH (0..200)
    F_T_FXP,     // the first effect of a bus (op: the bus, sub: its parameter 0..3; section 37), song-wide: every track's move adds
    F_T_KEYHP, F_T_PADLEVEL, F_T_PADPAN, F_T_PADSEND, // the MXA-88 desk (section 35): an insert's key high-pass (op: the insert); a pad strip's (op: the pad; sub: the send)
    F_FSHAPE, // the filter's SHAPE (section 50)
    F_CUT2, F_RES2, F_FENV2, F_FSHAPE2, F_PUSH, // the second filter's, and the gain into the drive before it
    F_T_PLACE, // PLACE (section 67): the track's azimuth, elevation, distance (op 0..2)
    F_OP_OX, F_OP_OY, F_OP_OZ, // (docs/CUBE.md part two) a cube operator's ORIGIN (op: 0..3), added to its point
    F_OP_FROM, // Neural 9's patch matrix: how much of operator sub reaches operator op (a connection the patch has)
    F_RACK,    // (docs/STUDIO-INSTRUMENTS.md) a rack's RACK 1..12 (op: 0..11): KNOBs 5 to 16 of the patch's LIVE design
    F_T_PADDRUM, // a pad's DRUM operators (op: the pad; sub: 0 TUNE, 1 TONE, 2 SNAP, 3 DECAY), added to each one's own as it sounds (Synth.cpp, Kernel::Drum)
    F_T_STAGE, // THE STAGE (Stage.h): op 0 the strip's own DEPTH; 1..5 the stage's SIZE, WALLS, LISTENER, MIX, LEVEL, song-wide as FX A P1 is
    F_T_BUSPLACE, F_T_PADDEPTH, // where a bus stands (op: the bus; sub: 0 PAN, 1 DEPTH), song-wide; a pad's DEPTH (op: the pad)
    F_T_VID    // the VSE-88's channels (op: the channel 0..3, sub: FADER ZOOM X Y ROT X ROT Y ROT Z SPEED): moved, not kept; summed over the tracks into the status (vidMod), the picture adds it
};
// (pads 1 to 8 stand where they always did, 9 to 16 after everything else: these know where)
int padMuteDest(int pad);  // PAD n MUTE's index (pad 0..15)
int padMutePad(int dest);  // the pad a PAD n MUTE destination mutes; -1: another destination
int padStripDest(int pad); // PAD n LEVEL's index; PAN, SEND A, B and C are the four after it
int sendDest(int bus);    // SEND A.. for a bus (0..)
int fxpDest(int bus);     // FX A P1 for a bus; its P2 to P4 are the three after it
int stageDest(int k);     // DEPTH, then STAGE SIZE, WALLS, LISTENER, MIX, LEVEL
int busPlaceDest(int bus); // BUS A PAN for a bus; its DEPTH is the one after it
int padDepthDest(int pad); // PAD n DEPTH's index
int padDrumDest(int pad);  // PAD n TUNE's index; TONE, SNAP and DECAY are the three after it

struct DestDef {
    std::string id, group;
    int scope = DS_VOICE, curve = DC_LIN;
    float lo = 0, hi = 127;
    int field = F_NONE, op = 0, sub = 0;
    int code = 0;   // the voice's own code for it (1..24, its number in a song from before names); 0 a general one
    bool isInt = false;
    std::string need; // the operator type it needs to be heard ('TABLE', 'SAMPLE' ...), for tests and the screen
};

const std::vector<DestDef>& dests();       // [0] is OFF
int destIndex(const std::string& id);      // -1 if none
// A track has as many inserts as anybody likes, and the table has the first three's destinations. The others' follow it, each
// insert's together: its P1, P2 ..., its MIX, its KEY HP. destAt reads them all (one past the table has no id of its own)
constexpr int destsTabled = 3;             // the inserts in the table
extern const int destsAnInsert;
const DestDef& destAt(int d);              // OFF for one there is not
enum { DI_MIX = -1, DI_KEYHP = -2 };
int insertDest(int slot, int part);        // INSERT slot + 1's P part + 1, or its DI_MIX, DI_KEYHP
int destInsert(const std::string& id);     // 'INSERT 7 P3', spaces or none, any number: its destination, or -1
int destSlot(int d);                       // the insert a destination past the table moves, from 0 (-1: it is in the table)
int destOfNumber(int code);              // the old numeric destination's entry
std::string destsJson();                   // [{id, group, scope, min, max, curve, code, int, need}] (model.js's M.DESTS)

// a generic voice destination's value in the patch (the base a route moves from)
float destBase(const DestDef& d, const Patch& p);
// and written into the voice's copy (clamped, rounded for an integer)
void destWrite(const DestDef& d, Patch& p, float v);
// a value moved by x (a route's sum; 1 is the whole range, the half each way of a range through 0; LOG: x * octaves)
float destMove(const DestDef& d, float base, float x);
// a lane's 0..127 across the range
float destFromLane(const DestDef& d, float lane);
// a generic voice destination into the voice's copy of its patch: from the patch as written (base), set by a lane
// (lane >= 0, 0..127) and moved by the routes' sum x. Returns the value (LFO n AMOUNT: the LFO's scale, 0..1)
float destApplyVoice(const DestDef& d, Patch& mp, const Patch& base, float lane, float x);

} // namespace s88
