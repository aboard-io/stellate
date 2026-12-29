#include "Dests.h"
#include "Json.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include "Maths.h"

namespace s88 {

namespace {
constexpr int TABLED = 100; // (of an insert's settings: the first hundred stand together, the rest at the end)
// one row a parameter; the operator rows are made for A, B, C, D ('OP A ' + name, group 'OP A')
struct Row { const char* id; const char* group; int scope, curve; float lo, hi; int field, op, sub, code; bool isInt; const char* need; };
const Row OP_ROWS[] = {
    { "PITCH", "", DS_VOICE, DC_LIN, -24, 24, F_OP_PITCH, 0, 0, 0, false, "" },
    { "FINE", "", DS_VOICE, DC_LIN, -100, 100, F_OP_FINE, 0, 0, 0, false, "" },
    { "RATIO", "", DS_VOICE, DC_LIN, 0, 9, F_OP_RATIO, 0, 0, 0, true, "" },
    { "HZ", "", DS_VOICE, DC_LOG, 1, 20000, F_OP_HZ, 0, 0, 0, false, "FIXED" },
    { "LEVEL", "", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 7, false, "" }, // (7..10: the old OP A..D LEVEL)
    { "FB", "", DS_VOICE, DC_LIN, 0, 127, F_OP_FB, 0, 0, 0, false, "FM" },
    { "DETUNE", "", DS_VOICE, DC_LIN, 0, 100, F_OP_DETUNE, 0, 0, 0, false, "UNISON" },
    { "PAN", "", DS_VOICE, DC_LIN, -100, 100, F_OP_PAN, 0, 0, 0, false, "UNISON" },
    { "PW", "", DS_VOICE, DC_LIN, 0, 100, F_OP_PW, 0, 0, 0, false, "PULSE" },
    { "BEND", "", DS_VOICE, DC_LIN, 0, 127, F_OP_BEND, 0, 0, 0, false, "" },
    { "TABLE X", "", DS_VOICE, DC_LIN, 0, 127, F_OP_X, 0, 0, 0, false, "TABLE" },
    { "TABLE Y", "", DS_VOICE, DC_LIN, 0, 127, F_OP_Y, 0, 0, 0, false, "CUBE" },
    { "TABLE Z", "", DS_VOICE, DC_LIN, 0, 127, F_OP_Z, 0, 0, 0, false, "CUBE" },
    { "SAMPLE START", "", DS_VOICE, DC_LIN, 0, 100, F_OP_START, 0, 0, 0, false, "SAMPLE" },
    { "VELOCITY", "", DS_VOICE, DC_LIN, 0, 100, F_OP_VEL, 0, 0, 0, false, "" },
    { "VOWEL", "", DS_VOICE, DC_LIN, -100, 100, F_OP_VOWEL, 0, 0, 0, false, "VOICE" },
    { "CONSONANTS", "", DS_VOICE, DC_LIN, 0, 100, F_OP_CONS, 0, 0, 0, false, "VOICE" },
    { "BREATH", "", DS_VOICE, DC_LIN, 0, 100, F_OP_BREATH, 0, 0, 0, false, "VOICE" },
    { "DAMP", "", DS_VOICE, DC_LIN, 0, 100, F_OP_DAMP, 0, 0, 0, false, "PLUCK" },
    { "SNAP", "", DS_VOICE, DC_LIN, 0, 100, F_OP_SNAP, 0, 0, 0, false, "DRUM" },
    { "ENV A", "", DS_VOICE, DC_LOG, 0, 60000, F_OP_EA, 0, 0, 0, false, "" },
    { "ENV D", "", DS_VOICE, DC_LOG, 0, 60000, F_OP_ED, 0, 0, 0, false, "" },
    { "ENV S", "", DS_VOICE, DC_LIN, 0, 100, F_OP_ES, 0, 0, 0, false, "" },
    { "ENV R", "", DS_VOICE, DC_LOG, 0, 60000, F_OP_ER, 0, 0, 0, false, "" },
};
const Row ROWS[] = {
    // the whole voice (every operator at once): the old destinations, then the new
    { "PITCH", "VOICE", DS_VOICE, DC_LIN, -24, 24, F_CODE, 0, 0, 1, false, "" },
    { "BEND", "VOICE", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 13, false, "" },
    { "DETUNE", "VOICE", DS_VOICE, DC_LIN, 0, 50, F_CODE, 0, 0, 14, false, "UNISON" },
    { "FM AMOUNT", "VOICE", DS_VOICE, DC_LIN, 0, 2, F_CODE, 0, 0, 6, false, "FM" },
    { "TABLE X", "VOICE", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 5, false, "TABLE" },
    { "TABLE Y", "VOICE", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 21, false, "CUBE" },
    { "TABLE Z", "VOICE", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 22, false, "CUBE" },
    { "PULSE WIDTH", "VOICE", DS_VOICE, DC_LIN, -50, 50, F_CODE, 0, 0, 18, false, "PULSE" },
    { "SAMPLE START", "VOICE", DS_VOICE, DC_LIN, 0, 1, F_CODE, 0, 0, 15, false, "SAMPLE" },
    { "VOWEL", "VOICE", DS_VOICE, DC_LIN, -1, 1, F_CODE, 0, 0, 19, false, "VOICE" },
    { "VOICE PAN", "VOICE", DS_VOICE, DC_LIN, -1, 1, F_CODE, 0, 0, 11, false, "" },
    { "VOICE VOLUME", "VOICE", DS_VOICE, DC_LIN, 0, 2, F_CODE, 0, 0, 12, false, "" },
    { "VEC X", "VOICE", DS_VOICE, DC_LIN, -100, 100, F_CODE, 0, 0, 29, false, "" },
    { "VEC Y", "VOICE", DS_VOICE, DC_LIN, -100, 100, F_CODE, 0, 0, 30, false, "" },
    { "GLIDE", "VOICE", DS_VOICE, DC_LOG, 0, 5000, F_GLIDE, 0, 0, 0, false, "GLIDE" },
    { "WIDTH", "VOICE", DS_VOICE, DC_LIN, 0, 100, F_WIDTH, 0, 0, 0, false, "UNISON" },
    { "ACCENT", "VOICE", DS_VOICE, DC_LIN, 0, 100, F_ACCENT, 0, 0, 0, false, "ACCENT" },
    { "SLOP", "VOICE", DS_VOICE, DC_LIN, 0, 100, F_SLOP, 0, 0, 0, false, "" },
    // the filter and the amp
    { "CUTOFF", "FILTER", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 2, false, "" },
    { "RESONANCE", "FILTER", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 3, false, "" },
    { "DRIVE", "FILTER", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 4, false, "" },
    { "ENV", "FILTER", DS_VOICE, DC_LIN, -127, 127, F_FENV, 0, 0, 0, false, "" },
    { "KEYTRACK", "FILTER", DS_VOICE, DC_LIN, 0, 100, F_KEYTRACK, 0, 0, 0, false, "" },
    { "GRIT", "FILTER", DS_VOICE, DC_LIN, 0, 127, F_GRIT, 0, 0, 0, true, "" },
    { "PATCH LEVEL", "AMP", DS_VOICE, DC_LIN, 0, 127, F_PATCH_LEVEL, 0, 0, 0, false, "" },
    // the envelopes: the amp's is every operator's own
    { "AMP ENV A", "ENVELOPES", DS_VOICE, DC_LOG, 0, 60000, F_AMP_A, 0, 0, 0, false, "" },
    { "AMP ENV D", "ENVELOPES", DS_VOICE, DC_LOG, 0, 60000, F_AMP_D, 0, 0, 0, false, "" },
    { "AMP ENV S", "ENVELOPES", DS_VOICE, DC_LIN, 0, 100, F_AMP_S, 0, 0, 0, false, "" },
    { "AMP ENV R", "ENVELOPES", DS_VOICE, DC_LOG, 0, 60000, F_AMP_R, 0, 0, 0, false, "" },
    { "MOD ENV A", "ENVELOPES", DS_VOICE, DC_LOG, 0, 60000, F_MENV_A, 0, 0, 0, false, "MENV" },
    { "MOD ENV D", "ENVELOPES", DS_VOICE, DC_LOG, 0, 60000, F_MENV_D, 0, 0, 0, false, "MENV" },
    { "MOD ENV S", "ENVELOPES", DS_VOICE, DC_LIN, 0, 100, F_MENV_S, 0, 0, 0, false, "MENV" },
    { "MOD ENV R", "ENVELOPES", DS_VOICE, DC_LOG, 0, 60000, F_MENV_R, 0, 0, 0, false, "MENV" },
    // the LFOs
    { "LFO 1 RATE", "LFOS", DS_VOICE, DC_LIN, -64, 64, F_CODE, 0, 0, 16, false, "LFO1" },
    { "LFO 2 RATE", "LFOS", DS_VOICE, DC_LIN, -64, 64, F_CODE, 1, 0, 17, false, "LFO2" },
    { "LFO 3 RATE", "LFOS", DS_VOICE, DC_LIN, -64, 64, F_CODE, 2, 0, 23, false, "LFO3" },
    { "LFO 4 RATE", "LFOS", DS_VOICE, DC_LIN, -64, 64, F_CODE, 3, 0, 24, false, "LFO4" },
    { "LFO 1 SHAPE", "LFOS", DS_VOICE, DC_LIN, -127, 127, F_CODE, 0, 0, 25, false, "LFO1" },
    { "LFO 2 SHAPE", "LFOS", DS_VOICE, DC_LIN, -127, 127, F_CODE, 1, 0, 26, false, "LFO2" },
    { "LFO 3 SHAPE", "LFOS", DS_VOICE, DC_LIN, -127, 127, F_CODE, 2, 0, 27, false, "LFO3" },
    { "LFO 4 SHAPE", "LFOS", DS_VOICE, DC_LIN, -127, 127, F_CODE, 3, 0, 28, false, "LFO4" },
    { "LFO 1 AMOUNT", "LFOS", DS_VOICE, DC_LIN, 0, 100, F_LFO_AMOUNT, 0, 0, 0, false, "LFO1" },
    { "LFO 2 AMOUNT", "LFOS", DS_VOICE, DC_LIN, 0, 100, F_LFO_AMOUNT, 1, 0, 0, false, "LFO2" },
    { "LFO 3 AMOUNT", "LFOS", DS_VOICE, DC_LIN, 0, 100, F_LFO_AMOUNT, 2, 0, 0, false, "LFO3" },
    { "LFO 4 AMOUNT", "LFOS", DS_VOICE, DC_LIN, 0, 100, F_LFO_AMOUNT, 3, 0, 0, false, "LFO4" },
    { "LFO 1 DELAY", "LFOS", DS_VOICE, DC_LIN, 0, 5000, F_LFO_DELAY, 0, 0, 0, false, "LFO1" },
    { "LFO 2 DELAY", "LFOS", DS_VOICE, DC_LIN, 0, 5000, F_LFO_DELAY, 1, 0, 0, false, "LFO2" },
    { "LFO 3 DELAY", "LFOS", DS_VOICE, DC_LIN, 0, 5000, F_LFO_DELAY, 2, 0, 0, false, "LFO3" },
    { "LFO 4 DELAY", "LFOS", DS_VOICE, DC_LIN, 0, 5000, F_LFO_DELAY, 3, 0, 0, false, "LFO4" },
    // the DAC
    { "AGE", "DAC", DS_VOICE, DC_LIN, 0, 127, F_CODE, 0, 0, 20, false, "" },
    { "BITS", "DAC", DS_VOICE, DC_LIN, 8, 16, F_BITS, 0, 0, 0, true, "" },
    { "RATE", "DAC", DS_VOICE, DC_LIN, 0, 3, F_RATE, 0, 0, 0, true, "" },
    { "CRUSH", "DAC", DS_VOICE, DC_LIN, 0, 100, F_CRUSH, 0, 0, 0, false, "" },
    // the singer
    { "SPEECH RATE", "SPEECH", DS_VOICE, DC_LIN, 10, 400, F_SP_RATE, 0, 0, 0, false, "SING" },
    { "SPEECH SIZE", "SPEECH", DS_VOICE, DC_LIN, 10, 400, F_SP_SIZE, 0, 0, 0, false, "SING" },
    { "SPEECH VIB", "SPEECH", DS_VOICE, DC_LIN, 0, 100, F_SP_VIB, 0, 0, 0, false, "SING" },
    { "SPEECH GLIDE", "SPEECH", DS_VOICE, DC_LIN, 0, 100, F_SP_GLIDE, 0, 0, 0, false, "SING" },
    // the singing voice (section 21): its first VOICE operator's
    { "TRACT LENGTH", "SINGER", DS_VOICE, DC_LIN, 13, 19, F_SG_LEN, 0, 0, 0, false, "SING" },
    { "RD", "SINGER", DS_VOICE, DC_LIN, 0.3f, 2.7f, F_SG_RD, 0, 0, 0, false, "SING" },
    { "EFFORT", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_EFFORT, 0, 0, 0, false, "SING" },
    { "RING", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_RING, 0, 0, 0, false, "SING" },
    { "OPEN", "SINGER", DS_VOICE, DC_LIN, -100, 100, F_SG_OPEN, 0, 0, 0, false, "SING" },
    { "TONGUE", "SINGER", DS_VOICE, DC_LIN, -100, 100, F_SG_TONGUE, 0, 0, 0, false, "SING" },
    { "NASAL", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_NASAL, 0, 0, 0, false, "SING" },
    { "GROWL", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_GROWL, 0, 0, 0, false, "SING" },
    { "FRY", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_FRY, 0, 0, 0, false, "SING" },
    { "VIB RATE", "SINGER", DS_VOICE, DC_LIN, 3, 9, F_SG_VIBRATE, 0, 0, 0, false, "SING" },
    { "VIB ONSET", "SINGER", DS_VOICE, DC_LIN, 0, 2000, F_SG_VIBDELAY, 0, 0, 0, false, "SING" },
    { "VIB REGULARITY", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_VIBREG, 0, 0, 0, false, "SING" },
    { "SCOOP", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_SCOOP, 0, 0, 0, false, "SING" },
    { "OVERSHOOT", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_OVERSHOOT, 0, 0, 0, false, "SING" },
    { "DICTION", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_DICTION, 0, 0, 0, false, "SING" },
    { "LEGATO", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_LEGATO, 0, 0, 0, false, "SING" },
    { "SHAPE", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_SHAPE, 0, 0, 0, false, "SING" },
    { "ENGINE", "SINGER", DS_VOICE, DC_LIN, 0, 2, F_SG_ENGINE, 0, 0, 0, true, "SING" },
    { "VOWEL PULL", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_VSQ, 0, 0, 0, false, "SING" },
    { "BREATH SYNC", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_INHALE, 0, 0, 0, false, "SING" },
    { "WHISTLE", "SINGER", DS_VOICE, DC_LIN, 0, 100, F_SG_WHISTLE, 0, 0, 0, false, "SING" },
    { "WHISTLE N", "SINGER", DS_VOICE, DC_LIN, 2, 16, F_SG_WHARM, 0, 0, 0, false, "WHISTLE" },
    // the choir director's (the singers together)
    { "PURE", "CHOIR", DS_VOICE, DC_LIN, 0, 100, F_SG_JUST, 0, 0, 0, false, "CHOIR" },
    { "SCATTER", "CHOIR", DS_VOICE, DC_LIN, 0, 100, F_SG_SCATTER, 0, 0, 0, false, "CHOIR" },
    { "SPREAD", "CHOIR", DS_VOICE, DC_LIN, 0, 100, F_SG_SPREAD, 0, 0, 0, false, "CHOIR" },
    { "BLEND", "CHOIR", DS_VOICE, DC_LIN, 0, 100, F_SG_BLEND, 0, 0, 0, false, "CHOIR" },
    { "STAGE", "CHOIR", DS_VOICE, DC_LIN, 0, 100, F_SG_STAGE, 0, 0, 0, false, "CHOIR" },
    // the track's strip
    { "LEVEL", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 100, F_T_LEVEL, 0, 0, 0, false, "" },
    { "PAN", "TRACK/MIX", DS_TRACK, DC_LIN, -100, 100, F_T_PAN, 0, 0, 0, false, "" },
    { "SEND A", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 100, F_T_SEND, 0, 0, 0, false, "" },
    { "SEND B", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 100, F_T_SEND, 1, 0, 0, false, "" },
    { "SEND C", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 100, F_T_SEND, 2, 0, 0, false, "" },
    { "EQ LOW", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 127, F_T_EQ, 0, 0, 0, false, "" },
    { "EQ MID", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 127, F_T_EQ, 1, 0, 0, false, "" },
    { "EQ MID FREQ", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 127, F_T_EQ, 2, 0, 0, false, "" },
    { "EQ HIGH", "TRACK/MIX", DS_TRACK, DC_LIN, 0, 127, F_T_EQ, 3, 0, 0, false, "" },
};
// the music driver (section 24), after the inserts (the numbering before holds)
const Row DRIVER_ROWS[] = {
    { "DRIVER SPEED", "DRIVER", DS_VOICE, DC_LOG, 10, 1000, F_DRV_SPEED, 0, 0, 0, false, "DRIVER" },
    { "VIB DEPTH", "DRIVER", DS_VOICE, DC_LIN, 0, 1200, F_DRV_VIB_DEPTH, 0, 0, 0, false, "DRIVER" },
    { "VIB SPEED", "DRIVER", DS_VOICE, DC_LIN, 1, 64, F_DRV_VIB_SPEED, 0, 0, 0, false, "DRIVER" },
    { "VIB DELAY", "DRIVER", DS_VOICE, DC_LIN, 0, 255, F_DRV_VIB_DELAY, 0, 0, 0, false, "DRIVER" },
    { "PORTAMENTO", "DRIVER", DS_VOICE, DC_LIN, 0, 400, F_DRV_PORTA, 0, 0, 0, false, "DRIVER" },
};

// section 31, after the driver's (the numbering before holds): an operator's SUB, DENSITY and PITCH MOD (A..D), an LFO's GLIDE
const Row OP31_ROWS[] = {
    { "SUB", "", DS_VOICE, DC_LIN, 0, 100, F_OP_SUB, 0, 0, 0, false, "OSC" },
    { "DENSITY", "", DS_VOICE, DC_LIN, 0, 100, F_OP_DENS, 0, 0, 0, false, "NOISE" },
    { "PITCH MOD", "", DS_VOICE, DC_LIN, 0, 200, F_OP_PMOD, 0, 0, 0, false, "PMOD" },
};

std::vector<DestDef> build() {
    std::vector<DestDef> d;
    DestDef off;
    off.id = "OFF"; off.group = ""; off.field = F_NONE;
    d.push_back(off);
    auto put = [&](const Row& r, const std::string& id, const std::string& group, int op, int code) {
        DestDef x;
        x.id = id; x.group = group; x.scope = r.scope; x.curve = r.curve; x.lo = r.lo; x.hi = r.hi;
        x.field = r.field; x.op = op; x.sub = r.sub; x.code = code; x.isInt = r.isInt; x.need = r.need;
        d.push_back(x);
    };
    for (int k = 0; k < numOps; ++k) {
        const std::string g = std::string("OP ") + char('A' + k);
        for (const Row& r : OP_ROWS) put(r, g + " " + r.id, g, k, r.code ? r.code + k : 0);
    }
    for (const Row& r : ROWS) put(r, r.id, r.group, r.op, r.code);
    for (int i = 0; i < destsTabled; ++i) { // the inserts: their four parameters and their mix
        const std::string g = "INSERT " + std::to_string(i + 1);
        for (int q = 0; q < 4; ++q) put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_INS, 0, q, 0, false, "INSERT" }, g + " P" + std::to_string(q + 1), "INSERTS", i, 0);
        put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_INSMIX, 0, 0, 0, false, "INSERT" }, g + " MIX", "INSERTS", i, 0);
    }
    // a DRUMS track's pads, each muted by a lane (appended: the indexes above hold)
    auto padMute = [&](int k) { put({ "", "", DS_TRACK, DC_LIN, 0, 1, F_T_PADMUTE, 0, 0, 0, true, "DRUMS" }, "PAD " + std::to_string(k + 1) + " MUTE", "PADS", k, 0); };
    for (int k = 0; k < 8; ++k) padMute(k);
    for (const Row& r : DRIVER_ROWS) put(r, r.id, r.group, r.op, r.code);
    for (int k = 0; k < numOps; ++k) {
        const std::string g = std::string("OP ") + char('A' + k);
        for (const Row& r : OP31_ROWS) put(r, g + " " + r.id, g, k, 0);
    }
    for (int k = 0; k < 4; ++k)
        put({ "", "", DS_VOICE, DC_LIN, 0, 100, F_LFO_GLIDE, 0, 0, 0, false, "" }, "LFO " + std::to_string(k + 1) + " GLIDE", "LFOS", k, 0), d.back().need = "LFO" + std::to_string(k + 1) + "G";
    // (s88-voicebatch-sample) a SAMPLE operator's COARSE transpose, semitones, for A..D (appended: the indexes above hold)
    for (int k = 0; k < numOps; ++k) {
        const std::string g = std::string("OP ") + char('A' + k);
        put({ "", "", DS_VOICE, DC_LIN, -48, 48, F_OP_COARSE, 0, 0, 0, true, "SAMPLE" }, g + " COARSE", g, k, 0);
    }
    // the strip's width (appended: the indexes above hold)
    put({ "", "", DS_TRACK, DC_LIN, 0, 200, F_T_WIDTH, 0, 0, 0, false, "" }, "TRACK WIDTH", "TRACK/MIX", 0, 0);
    // the first four parameters of a bus's first effect (section 37; appended: the indexes above hold)
    for (int k = 0; k < 3; ++k)
        for (int q = 0; q < 4; ++q) put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_FXP, 0, q, 0, false, "" }, std::string("FX ") + char('A' + k) + " P" + std::to_string(q + 1), "EFFECTS", k, 0);
    // the MXA-88 desk (section 35; appended, the indexes above hold): each insert's key high-pass, and a DRUMS track's
    // pad strips: each pad's LEVEL, PAN and SEND A..C
    for (int i = 0; i < destsTabled; ++i)
        put({ "", "", DS_TRACK, DC_LIN, 0, 127, F_T_KEYHP, 0, 0, 0, false, "KEY" }, "INSERT " + std::to_string(i + 1) + " KEY HP", "INSERTS", i, 0);
    auto padStrip = [&](int k) {
        const std::string g = "PAD " + std::to_string(k + 1);
        put({ "", "", DS_TRACK, DC_LIN, 0, 127, F_T_PADLEVEL, 0, 0, 0, false, "DRUMS" }, g + " LEVEL", "PADS", k, 0);
        put({ "", "", DS_TRACK, DC_LIN, -100, 100, F_T_PADPAN, 0, 0, 0, false, "DRUMS" }, g + " PAN", "PADS", k, 0);
        for (int s = 0; s < 3; ++s)
            put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_PADSEND, 0, s, 0, false, "DRUMS" }, g + " SEND " + char('A' + s), "PADS", k, 0);
    };
    for (int k = 0; k < 8; ++k) padStrip(k);
    // the filter's SHAPE (section 50; appended, the indexes above hold)
    put({ "", "", DS_VOICE, DC_LIN, 0, 127, F_FSHAPE, 0, 0, 0, false, "SHAPE" }, "FILTER SHAPE", "FILTER", 0, 0);
    // PLACE (section 67; appended, the indexes above hold): where the track sits around the listener
    put({ "", "", DS_TRACK, DC_LIN, -180, 180, F_T_PLACE, 0, 0, 0, false, "" }, "TRACK AZIMUTH", "TRACK/MIX", 0, 0);
    put({ "", "", DS_TRACK, DC_LIN, -90, 90, F_T_PLACE, 0, 0, 0, false, "" }, "TRACK ELEVATION", "TRACK/MIX", 1, 0);
    put({ "", "", DS_TRACK, DC_LIN, 0.5f, 50, F_T_PLACE, 0, 0, 0, false, "" }, "TRACK DISTANCE", "TRACK/MIX", 2, 0);
    // (spec 73) a USER insert's knobs 5 to 16 (spec 72), each insert's twelve (appended, the indexes above hold)
    for (int i = 0; i < destsTabled; ++i)
        for (int q = 4; q < 16; ++q) put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_INS, 0, q, 0, false, "USER" }, "INSERT " + std::to_string(i + 1) + " P" + std::to_string(q + 1), "INSERTS", i, 0);
    // VIDEO (appended, the indexes above hold): the picture moved by the same routes and lanes as the sound (Paul,
    // 2026-12-12: "I should be able to send mods to video as well as to audio"). Each an offset from the channel's own
    // value, a route at 100 moving it by its whole range either way
    {
        static const char* const VP[8] = { "FADER", "ZOOM", "X", "Y", "ROT X", "ROT Y", "ROT Z", "SPEED" };
        static const float VR[8] = { 255, 512, 320, 200, 360, 360, 360, 128 };
        for (int ch = 0; ch < 4; ++ch)
            for (int p = 0; p < 8; ++p)
                put({ "", "", DS_TRACK, DC_LIN, -VR[p], VR[p], F_T_VID, 0, p, 0, false, "" }, "VID " + std::to_string(ch + 1) + " " + VP[p], "VIDEO", ch, 0);
    }
    // (docs/CUBE.md part two; appended, the indexes above hold) a cube operator's ORIGIN, A..D: moved apart from its point
    for (int k = 0; k < numOps; ++k) {
        const std::string g = std::string("OP ") + char('A' + k);
        for (int a = 0; a < 3; ++a) put({ "", "", DS_VOICE, DC_LIN, -127, 127, F_OP_OX + a, 0, 0, 0, false, a ? "CUBE" : "TABLE" }, g + " ORIGIN " + char('X' + a), g, k, 0); // (Y and Z heard on a cube, as TABLE Y and Z)
    }
    // Neural 9's patch matrix (appended, the indexes above hold): what of each operator reaches each other one
    for (int k = 0; k < numOps; ++k) {
        const std::string g = std::string("OP ") + char('A' + k);
        for (int q = 0; q < numOps; ++q) if (q != k) put({ "", "", DS_VOICE, DC_LIN, -100, 100, F_OP_FROM, 0, q, 0, false, "MATRIX" }, g + " FROM " + char('A' + q), g, k, 0);
    }
    // (docs/STUDIO-INSTRUMENTS.md; appended, the indexes above hold) a rack's twelve parameters
    for (int k = 0; k < 12; ++k) put({ "", "", DS_VOICE, DC_LIN, 0, 100, F_RACK, 0, 0, 0, false, "RACK" }, "RACK " + std::to_string(k + 1), "RACK", k, 0);
    // a kit of more than 8 pads (appended, the indexes above hold): pads 9 to 16, muted by a lane, and their strips; then
    // what each of the 16 adds to its DRUM operators as they sound: semitones, TONE, SNAP, and DECAY, whose 100 is three
    // doublings of the time
    for (int k = 8; k < maxPads; ++k) padMute(k);
    for (int k = 8; k < maxPads; ++k) padStrip(k);
    for (int k = 0; k < maxPads; ++k) {
        static const char* const DP[4] = { "TUNE", "TONE", "SNAP", "DECAY" };
        static const float DR[4] = { 24, 127, 100, 100 };
        for (int q = 0; q < 4; ++q) put({ "", "", DS_TRACK, DC_LIN, -DR[q], DR[q], F_T_PADDRUM, 0, q, 0, false, "DRUMS" }, "PAD " + std::to_string(k + 1) + " " + DP[q], "PADS", k, 0);
    }
    // the second filter (docs/SIGNAL-CHAIN.md; appended, the indexes above hold)
    put({ "", "", DS_VOICE, DC_LIN, 0, 127, F_CUT2, 0, 0, 0, false, "FILTER2" }, "FILTER 2 CUTOFF", "FILTER", 0, 0);
    put({ "", "", DS_VOICE, DC_LIN, 0, 127, F_RES2, 0, 0, 0, false, "FILTER2" }, "FILTER 2 RESONANCE", "FILTER", 0, 0);
    put({ "", "", DS_VOICE, DC_LIN, -127, 127, F_FENV2, 0, 0, 0, false, "FILTER2" }, "FILTER 2 ENV", "FILTER", 0, 0);
    put({ "", "", DS_VOICE, DC_LIN, 0, 127, F_FSHAPE2, 0, 0, 0, false, "FILTER2" }, "FILTER 2 SHAPE", "FILTER", 0, 0);
    put({ "", "", DS_VOICE, DC_LIN, -24, 24, F_PUSH, 0, 0, 0, false, "FILTER2" }, "FILTER 2 PUSH", "FILTER", 0, 0);
    // Append so the destinations of existing songs keep their numbers.
    for (int i = 0; i < destsTabled; ++i)
        for (int q = 16; q < TABLED; ++q)
            put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_INS, 0, q, 0, false, "INSERT" },
                "INSERT " + std::to_string(i + 1) + " P" + std::to_string(q + 1), "INSERTS", i, 0);
    // an LFO's place in its cube, Y and Z (its X is LFO n SHAPE), and the middle and the start of its turn (appended, as ever)
    for (int k = 0; k < 4; ++k) {
        const std::string g = "LFO " + std::to_string(k + 1), need = "LFO" + std::to_string(k + 1);
        put({ "", "", DS_VOICE, DC_LIN, 0, 127, F_LFO_Y, 0, 0, 0, false, "" }, g + " Y", "LFOS", k, 0); d.back().need = need;
        put({ "", "", DS_VOICE, DC_LIN, 0, 127, F_LFO_Z, 0, 0, 0, false, "" }, g + " Z", "LFOS", k, 0); d.back().need = need;
        put({ "", "", DS_VOICE, DC_LIN, -100, 100, F_LFO_SKEW, 0, 0, 0, false, "" }, g + " SKEW", "LFOS", k, 0); d.back().need = need;
        put({ "", "", DS_VOICE, DC_LIN, -360, 360, F_LFO_PHASE, 0, 0, 0, false, "" }, g + " PHASE", "LFOS", k, 0); d.back().need = need;
    }
    // the buses past the third (appended, the indexes above hold)
    for (int k = 3; k < numBuses; ++k) put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_SEND, 0, 0, 0, false, "" }, std::string("SEND ") + char('A' + k), "TRACK/MIX", k, 0);
    for (int k = 3; k < numBuses; ++k)
        for (int q = 0; q < 4; ++q) put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_FXP, 0, q, 0, false, "" }, std::string("FX ") + char('A' + k) + " P" + std::to_string(q + 1), "EFFECTS", k, 0);
    // an insert's settings past the hundredth (appended, the indexes above hold)
    for (int i = 0; i < destsTabled; ++i)
        for (int q = TABLED; q < insertCapacity; ++q)
            put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_INS, 0, q, 0, false, "INSERT" }, "INSERT " + std::to_string(i + 1) + " P" + std::to_string(q + 1), "INSERTS", i, 0);
    // THE STAGE (Stage.h; appended, the indexes above hold): how far back a strip stands, the stage's four, and where the buses and the pads stand
    static const char* const STAGE[5] = { "DEPTH", "STAGE SIZE", "STAGE WALLS", "STAGE LISTENER", "STAGE MIX" };
    for (int k = 0; k < 5; ++k) put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_STAGE, 0, 0, 0, false, "STAGE" }, STAGE[k], k ? "EFFECTS" : "TRACK/MIX", k, 0);
    for (int k = 0; k < numBuses; ++k) {
        const std::string g = std::string("BUS ") + char('A' + k);
        put({ "", "", DS_TRACK, DC_LIN, -100, 100, F_T_BUSPLACE, 0, 0, 0, false, "STAGE" }, g + " PAN", "EFFECTS", k, 0);
        put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_BUSPLACE, 0, 1, 0, false, "STAGE" }, g + " DEPTH", "EFFECTS", k, 0);
    }
    for (int k = 0; k < maxPads; ++k) put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_PADDEPTH, 0, 0, 0, false, "DRUMS" }, "PAD " + std::to_string(k + 1) + " DEPTH", "PADS", k, 0);
    put({ "", "", DS_TRACK, DC_LIN, 0, 100, F_T_STAGE, 0, 0, 0, false, "STAGE" }, "STAGE LEVEL", "EFFECTS", 5, 0);
    return d;
}
} // namespace

const std::vector<DestDef>& dests() {
    static const std::vector<DestDef> d = build();
    return d;
}

int destIndex(const std::string& id) {
    const auto& d = dests();
    for (size_t i = 0; i < d.size(); ++i) if (d[i].id == id) return int(i);
    return id.rfind("INSERT ", 0) == 0 ? destInsert(id) : -1;
}

const int destsAnInsert = insertCapacity + 2;

const DestDef& destAt(int d) {
    static const std::vector<DestDef> more = [] {
        std::vector<DestDef> m(size_t(destsAnInsert), dests()[size_t(insertDest(0, 0))]);
        for (int q = 0; q < insertCapacity; ++q) m[size_t(q)].sub = q;
        m[insertCapacity] = dests()[size_t(insertDest(0, DI_MIX))];
        m[insertCapacity + 1] = dests()[size_t(insertDest(0, DI_KEYHP))];
        for (DestDef& x : m) x.id.clear();
        return m;
    }();
    const auto& t = dests();
    if (d <= 0) return t[0];
    return size_t(d) < t.size() ? t[size_t(d)] : more[(size_t(d) - t.size()) % size_t(destsAnInsert)];
}

int insertDest(int slot, int part) {
    static const int p1 = destIndex("INSERT 1 P1"), p5 = destIndex("INSERT 1 P5"), p17 = destIndex("INSERT 1 P17"), p101 = destIndex("INSERT 1 P101"), hp = destIndex("INSERT 1 KEY HP"), end = int(dests().size());
    if (slot >= destsTabled) return end + (slot - destsTabled) * destsAnInsert + (part >= 0 ? part : part == DI_MIX ? insertCapacity : insertCapacity + 1);
    if (part == DI_KEYHP) return hp + slot;
    if (part == DI_MIX) return p1 + slot * 5 + 4;
    return part < 4 ? p1 + slot * 5 + part : part < 16 ? p5 + slot * 12 + part - 4 : part < TABLED ? p17 + slot * (TABLED - 16) + part - 16 : p101 + slot * (insertCapacity - TABLED) + part - TABLED;
}

int destInsert(const std::string& id) {
    std::string s;
    for (char c : id) if (c != ' ' && c != '_') s += char(std::toupper(static_cast<unsigned char>(c)));
    int slot = 0, part = 0, end = 0;
    if (s.size() > 20 || std::sscanf(s.c_str(), "INSERT%6d%n", &slot, &end) != 1 || slot < 1) return -1;
    const std::string rest = s.substr(size_t(end));
    if (rest == "MIX") return insertDest(slot - 1, DI_MIX);
    if (rest == "KEYHP") return insertDest(slot - 1, DI_KEYHP);
    end = 0;
    if (std::sscanf(rest.c_str(), "P%3d%n", &part, &end) != 1 || size_t(end) != rest.size() || part < 1 || part > insertCapacity) return -1;
    return insertDest(slot - 1, part - 1);
}

int destSlot(int d) { const int n = int(dests().size()); return d < n ? -1 : destsTabled + (d - n) / destsAnInsert; }

int sendDest(int bus) {
    static const int first = destIndex("SEND A"), more = destIndex("SEND D");
    return bus < 3 ? first + bus : more + bus - 3;
}

int fxpDest(int bus) {
    static const int first = destIndex("FX A P1"), more = destIndex("FX D P1");
    return bus < 3 ? first + bus * 4 : more + (bus - 3) * 4;
}

int padMuteDest(int pad) {
    static const int first = destIndex("PAD 1 MUTE"), more = destIndex("PAD 9 MUTE");
    return pad < 8 ? first + std::max(pad, 0) : more + std::min(pad, maxPads - 1) - 8;
}

int padMutePad(int dest) {
    const int a = dest - padMuteDest(0), b = dest - padMuteDest(8);
    return a >= 0 && a < 8 ? a : b >= 0 && b < maxPads - 8 ? b + 8 : -1;
}

int padStripDest(int pad) {
    static const int first = destIndex("PAD 1 LEVEL"), more = destIndex("PAD 9 LEVEL");
    return pad < 8 ? first + std::max(pad, 0) * 5 : more + (std::min(pad, maxPads - 1) - 8) * 5;
}

int stageDest(int k) { static const int first = destIndex("DEPTH"), level = destIndex("STAGE LEVEL"); return k == 5 ? level : first + k; }
int busPlaceDest(int bus) { static const int first = destIndex("BUS A PAN"); return first + bus * 2; }
int padDepthDest(int pad) { static const int first = destIndex("PAD 1 DEPTH"); return first + std::clamp(pad, 0, maxPads - 1); }

int padDrumDest(int pad) {
    static const int first = destIndex("PAD 1 TUNE");
    return first + std::clamp(pad, 0, maxPads - 1) * 4;
}

int destOfNumber(int code) {
    static const std::vector<int> map = [] {
        std::vector<int> m(numModDsts, 0);
        const auto& d = dests();
        for (size_t i = 0; i < d.size(); ++i) if (d[i].code > 0 && d[i].code < numModDsts) m[size_t(d[i].code)] = int(i);
        return m;
    }();
    return code > 0 && code < numModDsts ? map[size_t(code)] : 0;
}

std::string destsJson() {
    Json a = Json::array();
    for (const DestDef& x : dests()) {
        Json o = Json::object();
        o.set("id", x.id); o.set("group", x.group); o.set("scope", x.scope == DS_TRACK ? "track" : "voice");
        auto r6 = [](float v) { char b[32]; std::snprintf(b, sizeof b, "%.6g", double(v)); return std::atof(b); }; // (RD's 0.3, as model.js has it)
        o.set("min", r6(x.lo)); o.set("max", r6(x.hi)); o.set("curve", x.curve == DC_LOG ? "log" : "lin");
        o.set("code", x.code); o.set("int", x.isInt ? 1 : 0); o.set("need", x.need);
        a.push(o);
    }
    return a.dump();
}

float destMove(const DestDef& d, float base, float x) {
    if (x == 0) return base;
    if (d.curve == DC_LOG) return std::max(1.f, base) * s88m::exp2(x * 8); // (a route at 100: eight octaves either way)
    return base + x * (d.hi - d.lo) * (d.lo < 0 ? 0.5f : 1.f);
}

float destFromLane(const DestDef& d, float lane) {
    const float f = clampf(lane / 127, 0, 1);
    if (d.curve == DC_LOG) { const float lo = std::max(1.f, d.lo); return lo * s88m::pow(d.hi / lo, f); }
    return d.lo + (d.hi - d.lo) * f;
}

namespace {
float* fieldOf(const DestDef& d, Patch& p, int op) {
    Op& o = p.ops[size_t(std::clamp(op, 0, numOps - 1))];
    switch (d.field) {
    case F_OP_PITCH: case F_OP_FINE: return &o.fine;
    case F_OP_HZ: return &o.hz;
    case F_OP_FB: return &o.fb;
    case F_OP_DETUNE: return &o.detune;
    case F_OP_PAN: return &o.pan;
    case F_OP_PW: return &o.pw;
    case F_OP_BEND: return &o.bend;
    case F_OP_X: return &o.pos;
    case F_OP_Y: return &o.posY;
    case F_OP_Z: return &o.posZ;
    case F_OP_OX: return &o.origin[0];
    case F_OP_OY: return &o.origin[1];
    case F_OP_OZ: return &o.origin[2];
    case F_OP_FROM: return &p.n9Mat[size_t(std::clamp(d.sub, 0, numOps - 1))][size_t(std::clamp(d.op, 0, numOps - 1))].amt;
    case F_OP_START: return &o.start;
    case F_OP_VEL: return &o.vel;
    case F_OP_VOWEL: return &o.vowel;
    case F_OP_CONS: return &o.cons;
    case F_OP_BREATH: return &o.breath;
    case F_OP_DAMP: return &o.damp;
    case F_OP_SNAP: return &o.snap;
    case F_OP_EA: case F_AMP_A: return &o.env.a;
    case F_OP_ED: case F_AMP_D: return &o.env.d;
    case F_OP_ES: case F_AMP_S: return &o.env.s;
    case F_OP_ER: case F_AMP_R: return &o.env.r;
    case F_GLIDE: return &p.glide;
    case F_WIDTH: return &p.width;
    case F_ACCENT: return &p.accent;
    case F_SLOP: return &p.slop;
    case F_FSHAPE: return &p.fshape;
    case F_CUT2: return &p.cut2;
    case F_RES2: return &p.res2;
    case F_FENV2: return &p.fenv2;
    case F_FSHAPE2: return &p.fshape2;
    case F_PUSH: return &p.push;
    case F_RACK: return &p.rack[std::clamp(d.op, 0, 11)];
    case F_PATCH_LEVEL: return &p.level;
    case F_KEYTRACK: return &p.keytrack;
    case F_FENV: return &p.fenv;
    case F_MENV_A: return &p.menv.a;
    case F_MENV_D: return &p.menv.d;
    case F_MENV_S: return &p.menv.s;
    case F_MENV_R: return &p.menv.r;
    case F_LFO_DELAY: return &p.lfo[size_t(std::clamp(d.op, 0, 3))].delay;
    case F_LFO_GLIDE: return &p.lfo[size_t(std::clamp(d.op, 0, 3))].glide;
    case F_LFO_Y: return &p.lfo[size_t(std::clamp(d.op, 0, 3))].posY;
    case F_LFO_Z: return &p.lfo[size_t(std::clamp(d.op, 0, 3))].posZ;
    case F_LFO_SKEW: return &p.lfo[size_t(std::clamp(d.op, 0, 3))].skew;
    case F_LFO_PHASE: return &p.lfo[size_t(std::clamp(d.op, 0, 3))].phase;
    case F_OP_SUB: return &o.sub;
    case F_OP_DENS: return &o.dens;
    case F_OP_PMOD: return &o.pmod;
    case F_CRUSH: return &p.crush;
    case F_SP_RATE: return &p.speech.rate;
    case F_SP_SIZE: return &p.speech.size;
    case F_SP_VIB: return &p.speech.vib;
    case F_SP_GLIDE: return &p.speech.glide;
    case F_DRV_SPEED: return &p.drv.speed;
    case F_DRV_VIB_DEPTH: return &p.drv.vibDepth;
    case F_DRV_VIB_SPEED: return &p.drv.vibSpeed;
    case F_DRV_VIB_DELAY: return &p.drv.vibDelay;
    case F_DRV_PORTA: return &p.drv.porta;
    default: break;
    }
    if (d.field >= F_SG_LEN && d.field <= F_SG_WHARM) { // the singer's: the first VOICE operator
        Op* v = nullptr;
        for (Op& x : p.ops) if (x.type == OP_VOICE) { v = &x; break; }
        if (v == nullptr) return nullptr;
        switch (d.field) {
        case F_SG_LEN: return &v->len;
        case F_SG_RD: return &v->rd;
        case F_SG_EFFORT: return &v->effort;
        case F_SG_RING: return &v->singRing;
        case F_SG_OPEN: return &v->open;
        case F_SG_TONGUE: return &v->tongue;
        case F_SG_NASAL: return &v->nasal;
        case F_SG_GROWL: return &v->growl;
        case F_SG_FRY: return &v->fry;
        case F_SG_VIBRATE: return &v->vibRate;
        case F_SG_VIBDELAY: return &v->vibDelay;
        case F_SG_VIBREG: return &v->vibReg;
        case F_SG_SCOOP: return &v->scoop;
        case F_SG_OVERSHOOT: return &v->overshoot;
        case F_SG_DICTION: return &v->diction;
        case F_SG_LEGATO: return &v->legato;
        case F_SG_SHAPE: return &v->shape;
        case F_SG_VSQ: return &v->vsq;
        case F_SG_JUST: return &v->just;
        case F_SG_SCATTER: return &v->scatter;
        case F_SG_SPREAD: return &v->spread;
        case F_SG_BLEND: return &v->blend;
        case F_SG_STAGE: return &v->stage;
        case F_SG_INHALE: return &v->inhale;
        case F_SG_WHISTLE: return &v->whistle;
        case F_SG_WHARM: return &v->wharm;
        default: return nullptr;
        }
    }
    return nullptr;
}
int* intFieldOf(const DestDef& d, Patch& p) {
    switch (d.field) {
    case F_OP_RATIO: return &p.ops[size_t(std::clamp(d.op, 0, numOps - 1))].ratio;
    case F_OP_COARSE: return &p.ops[size_t(std::clamp(d.op, 0, numOps - 1))].coarse;
    case F_GRIT: return &p.grit;
    case F_BITS: return &p.bits;
    case F_RATE: return &p.rate;
    case F_SG_ENGINE: for (Op& x : p.ops) if (x.type == OP_VOICE) return &x.engine; return nullptr;
    default: return nullptr;
    }
}
} // namespace

// (AMP ENV is every operator's: the base is operator A's, each operator moved from its own: destApply)
float destBase(const DestDef& d, const Patch& p) {
    Patch& q = const_cast<Patch&>(p);
    if (d.field == F_OP_PITCH) return 0; // (semitones on top of the fine tuning)
    if (d.field == F_LFO_AMOUNT) return p.lfo[size_t(std::clamp(d.op, 0, 3))].depth; // (its depth: 100 unless set, section 31)
    if (d.field == F_SG_LEN) { for (const Op& x : p.ops) if (x.type == OP_VOICE) return x.len >= 13 ? x.len : voiceOf(x).len; return 17.5f; }
    if (const float* f = fieldOf(d, q, d.op)) return *f;
    if (const int* i = intFieldOf(d, q)) return float(*i);
    return 0;
}

void destWrite(const DestDef& d, Patch& p, float v) {
    v = d.isInt ? std::round(clampf(v, d.lo, d.hi)) : clampf(v, d.lo, d.hi);
    if (int* i = intFieldOf(d, p)) { *i = int(v); return; }
    if (float* f = fieldOf(d, p, d.op)) *f = v;
    if (d.op == 0) p.followTrumpet();
}

float destApplyVoice(const DestDef& d, Patch& mp, const Patch& base, float lane, float x) {
    if (d.field == F_OP_PITCH) { // semitones over the operator's fine tuning
        const float semis = clampf(destMove(d, lane >= 0 ? destFromLane(d, lane) : 0.f, x), -48, 48);
        const size_t k = size_t(std::clamp(d.op, 0, numOps - 1));
        mp.ops[k].fine = base.ops[k].fine + semis * 100;
        if (!k) mp.followTrumpet();
        return semis;
    }
    if (d.field == F_LFO_AMOUNT) return clampf(destMove(d, lane >= 0 ? destFromLane(d, lane) : destBase(d, base), x), 0, 100) / 100;
    if (d.field == F_AMP_A || d.field == F_AMP_D || d.field == F_AMP_S || d.field == F_AMP_R) { // every operator, each from its own
        float v = 0;
        for (int k = 0; k < numOps; ++k) {
            float* f = fieldOf(d, mp, k);
            const float b = lane >= 0 ? destFromLane(d, lane) : *fieldOf(d, const_cast<Patch&>(base), k);
            v = clampf(destMove(d, b, x), d.lo, d.hi);
            *f = v;
        }
        return v;
    }
    const float b = lane >= 0 ? destFromLane(d, lane) : destBase(d, base);
    const float v = destMove(d, b, x);
    destWrite(d, mp, v);
    return v;
}

void resolveDests(Track& tr) {
    tr.nGenV = 0;
    tr.genT = tr.labMoves = false;
    tr.sendMoves = tr.busMoves = tr.placeMoves = 0;
    tr.stageMoves = false;
    tr.nCodeLane = 0;
    tr.genSimd = true;
    tr.moreDests = 0;
    auto slotOf = [&](int d) -> int {
        if (d <= 0) return -1;
        const DestDef& D = destAt(d);
        if (D.code || D.field == F_T_PADMUTE) return -1; // (a pad's mute: the sequencer reads its lane, Sequencer.cpp)
        const int extended = destSlot(d);
        if (extended >= 0) { // (one the track has not got moves nothing)
            if (!tr.inserts.has(extended)) return -1;
            tr.moreDests = std::max(tr.moreDests, (extended - destsTabled + 1) * destsAnInsert);
        }
        if (D.field == F_T_INS || D.field == F_T_INSMIX || D.field == F_T_KEYHP) {
            const int k = extended < 0 ? D.op : extended;
            if (tr.inserts.has(k) && isLab(tr.inserts[k].type)) {
                // An imported Mix lane keeps its old block cadence. Cutting
                // the whole song into 16s here also changes the voices.
                if (D.field!=F_T_INSMIX || tr.inserts[k].type!=INS_VERBLAB || tr.inserts[k].p[54]<50)
                    tr.labMoves = true;
                if (D.field == F_T_INS && D.sub == 157) tr.inserts[k].labReturn = true;
            }
        }
        if (D.scope == DS_TRACK) { tr.genT = true; if (D.field == F_T_SEND) tr.sendMoves |= 1u << D.op; if (D.field == F_T_FXP) tr.busMoves |= 1u << D.op; if (D.field == F_T_BUSPLACE) tr.placeMoves |= 1u << D.op; if (D.field == F_T_STAGE && D.op > 0) tr.stageMoves = true; return -1; }
        for (int j = 0; j < tr.nGenV; ++j) if (tr.genV[j] == d) return j;
        if (tr.nGenV >= Track::maxGen) return -1;
        // the SIMD lanes read an operator's FB and X (an FM operator's shape) and the patch's WIDTH from one voice's patch
        // for all four: a voice that moves one of them runs alone
        if (D.field == F_OP_FB || D.field == F_OP_X || D.field == F_WIDTH || D.field == F_OP_SUB || (D.field >= F_OP_OX && D.field <= F_OP_OZ)) tr.genSimd = false; // (SUB: which operators run in lanes)
        tr.genV[tr.nGenV] = int16_t(d);
        return tr.nGenV++;
    };
    auto patch = [&](Patch& p) {
        for (Route& r : p.mod) {
            r.slot = -1;
            if (r.dst > 0 && r.amt != 0 && r.src != 0) r.slot = slotOf(r.dst);
        }
    };
    for (int g = 0; g <= int(tr.sounds.size()); ++g) { // (every sound's routes: section 22)
        patch(tr.sound(g));
        for (Patch& p : tr.kitOf(g)) patch(p);
    }
    for (Pattern& P : tr.patterns)
        for (LaneDef& l : P.lanes) {
            l.slot = -1;
            if (l.on && l.dst >= LD_SENDA && l.dst <= LD_SENDC) tr.sendMoves |= 1u << (l.dst - LD_SENDA);
            if (l.dst != LD_DEST || !l.on) continue;
            if (destAt(l.dest).code) { bool have = false; for (int j = 0; j < tr.nCodeLane; ++j) have = have || tr.codeLane[j] == l.dest; if (!have && tr.nCodeLane < 8) tr.codeLane[tr.nCodeLane++] = int16_t(l.dest); }
            else l.slot = slotOf(l.dest);
        }
    refreshLayers(tr); // (the layers' routes: the track's patch's, as slotted here)
}

} // namespace s88
