// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
#pragma once
#include "Thing.h"

namespace s88 {
namespace tabletop {
namespace dials {
struct accordion {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct agogo {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct airbed {
    enum { TAUT, LOAD, PUMP, STROKE, HOLD, VOICE, GULP, BEND, JOIN, LEAK, MARBLES, PLUG, NOISE };
    static constexpr Dial LIST[] = {
        { "TAUT", EXP, 0.25f, 2.5f, 60.f },
        { "LOAD", LINEAR, 0.f, 30.f, 20.f },
        { "PUMP", CHOICE, 0.f, 4.f, 50.f },
        { "STROKE", LINEAR, 0.f, 3.f, 40.f },
        { "HOLD", LINEAR, 0.f, 100.f, 60.f },
        { "VOICE", CHOICE, 0.f, 2.f, 50.f },
        { "GULP", EXP, 0.25f, 4.f, 50.f },
        { "BEND", LINEAR, 0.f, 6.f, 25.f },
        { "JOIN", SWITCH, 0.f, 1.f, 0.f },
        { "LEAK", EXP, 0.003f, 3.f, 10.f },
        { "MARBLES", CHOICE, 0.f, 3.f, 0.f },
        { "PLUG", SWITCH, 0.f, 1.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 25.f },
    };
};
struct alto_sax {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct anvil {
    enum { EVERY, AT, HIGH, WEIGHT, REACH, LOOSE, NOISE, THREES, WAITS };
    static constexpr Dial LIST[] = {
        { "EVERY", CHOICE, 0.f, 5.f, 60.f },
        { "AT", LINEAR, 0.f, 100.f, 0.f },
        { "HIGH", LINEAR, 10.f, 62.f, 50.f },
        { "WEIGHT", EXP, 2.f, 40.f, 50.f },
        { "REACH", LINEAR, 14.f, 90.f, 27.f },
        { "LOOSE", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 55.f },
        { "THREES", SWITCH, 0.f, 1.f, 0.f },
        { "WAITS", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct applause_hands {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct automaton {
    enum { VOWEL, JAW, BACK, TIP, LIPS, NOSE, SIZE, WEIGHT, CRANK, HEARS, LAMP, WEAR };
    static constexpr Dial LIST[] = {
        { "VOWEL", CHOICE, 0.f, 4.f, 0.f },
        { "JAW", LINEAR, -1.f, 1.f, 50.f },
        { "BACK", LINEAR, -1.f, 1.f, 50.f },
        { "TIP", LINEAR, 0.f, 100.f, 0.f },
        { "LIPS", LINEAR, 0.f, 100.f, 0.f },
        { "NOSE", LINEAR, 0.f, 100.f, 0.f },
        { "SIZE", LINEAR, 14.f, 19.f, 70.f },
        { "WEIGHT", LINEAR, 0.f, 100.f, 54.f },
        { "CRANK", LINEAR, 0.f, 5.f, 20.f },
        { "HEARS", LINEAR, 0.f, 100.f, 60.f },
        { "LAMP", SWITCH, 0.f, 1.f, 0.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct axe {
    enum { EVERY, AT, FORCE, STEP, REACH, LOOSE, NOISE, THREES, WAITS };
    static constexpr Dial LIST[] = {
        { "EVERY", CHOICE, 0.f, 6.f, 50.f },
        { "AT", LINEAR, 0.f, 100.f, 0.f },
        { "FORCE", EXP, 150.f, 1500.f, 45.f },
        { "STEP", LINEAR, 0.f, 12.f, 20.f },
        { "REACH", LINEAR, 12.f, 90.f, 28.f },
        { "LOOSE", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 45.f },
        { "THREES", SWITCH, 0.f, 1.f, 0.f },
        { "WAITS", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct baffle {
    enum { LOSS };
    static constexpr Dial LIST[] = {
        { "LOSS", LINEAR, 0.f, 100.f, 80.f },
    };
};
struct bagpipe {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct bagpipe_trumpet {
    enum { BREATH, LIPS, FIRST, SECOND, THIRD, LENGTH, LOUD };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 65.f },
        { "LIPS", LINEAR, 0.f, 100.f, 50.f },
        { "FIRST", LINEAR, -1.f, 1.f, 50.f },
        { "SECOND", LINEAR, -1.f, 1.f, 50.f },
        { "THIRD", LINEAR, -1.f, 1.f, 50.f },
        { "LENGTH", LINEAR, 100.f, 106.f, 0.f },
        { "LOUD", EXP, 0.4f, 3.6f, 50.f },
    };
};
struct ball {
    enum { BAT, PUSH, EASY, SKIN, TUNE, RING, HARD };
    static constexpr Dial LIST[] = {
        { "BAT", EXP, 0.2f, 40.f, 80.f },
        { "PUSH", LINEAR, 0.f, 100.f, 55.f },
        { "EASY", SWITCH, 0.f, 1.f, 100.f },
        { "SKIN", CHOICE, 0.f, 3.f, 0.f },
        { "TUNE", EXP, 0.5f, 2.f, 50.f },
        { "RING", EXP, 0.03f, 3.f, 45.f },
        { "HARD", LINEAR, 0.f, 100.f, 45.f },
    };
};
struct bandoneon {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct banjo {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct baritone {
    enum { LEVEL, CHEST, WEAR };
    static constexpr Dial LIST[] = {
        { "LEVEL", LINEAR, 0.f, 100.f, 50.f },
        { "CHEST", LINEAR, 0.f, 100.f, 50.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct baritone_sax {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct bass_clarinet {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct bass_viol {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct bassoon {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct bird {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct blast_barrel {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct blown_bottle {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct bongo {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct boot {
    enum { EVERY, AT, FORCE, BEAT, TOE, REACH, LOOSE, NOISE, THREES, WAITS };
    static constexpr Dial LIST[] = {
        { "EVERY", CHOICE, 0.f, 5.f, 40.f },
        { "AT", LINEAR, 0.f, 100.f, 0.f },
        { "FORCE", EXP, 120.f, 1200.f, 50.f },
        { "BEAT", CHOICE, 2.f, 12.f, 20.f },
        { "TOE", LINEAR, 0.f, 100.f, 55.f },
        { "REACH", LINEAR, 16.f, 44.f, 35.f },
        { "LOOSE", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 60.f },
        { "THREES", SWITCH, 0.f, 1.f, 0.f },
        { "WAITS", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct bow {
    enum { WEAR, WORN, NOISE, TUNE, SPEED, PRESS };
    static constexpr Dial LIST[] = {
        { "WEAR", LINEAR, 0.f, 100.f, 0.f },
        { "WORN", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 35.f },
        { "TUNE", CHOICE, 0.f, 3.f, 0.f },
        { "SPEED", LINEAR, 10.f, 100.f, 50.f },
        { "PRESS", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct bowed_cello {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct breath_mouth {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct cam {
    enum { COUNT, SHAPE, PLACE, THROW, PUSHES, SPRING, LEVEL };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 8.f, 32.f, 33.3f },
        { "SHAPE", CHOICE, 0.f, 4.f, 0.f },
        { "PLACE", LINEAR, 0.f, 100.f, 0.f },
        { "THROW", LINEAR, -100.f, 100.f, 75.f },
        { "PUSHES", CHOICE, 0.f, 2.f, 0.f },
        { "SPRING", EXP, 10.f, 3000.f, 71.8f },
        { "LEVEL", LINEAR, 0.f, 100.f, 40.f },
    };
};
struct camera {
    enum { AIM, THROUGH, LENS, HIGH, BOOM, ROUND, GEARED, PAN, TILT, LAZY, FOCUS, OPEN, LIGHT };
    static constexpr Dial LIST[] = {
        { "AIM", CHOICE, 0.f, 64.f, 0.f },
        { "THROUGH", CHOICE, 0.f, 1.f, 0.f },
        { "LENS", EXP, 14.f, 200.f, 43.f },
        { "HIGH", LINEAR, 8.f, 220.f, 36.f },
        { "BOOM", LINEAR, 0.f, 160.f, 0.f },
        { "ROUND", LINEAR, -180.f, 180.f, 50.f },
        { "GEARED", CHOICE, 1.f, 32.f, 22.6f },
        { "PAN", LINEAR, -60.f, 60.f, 50.f },
        { "TILT", LINEAR, -45.f, 45.f, 50.f },
        { "LAZY", LINEAR, 0.f, 4.f, 0.f },
        { "FOCUS", EXP, 0.25f, 4.f, 50.f },
        { "OPEN", LINEAR, 0.f, 100.f, 18.f },
        { "LIGHT", LINEAR, -2.f, 2.f, 50.f },
    };
};
struct celesta {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct cello {
    enum { BOW, FORCE, PLACE, SPEED, VIBRATO, MUTE, PEGC, PEGG, PEGD, PEGA, LOUD };
    static constexpr Dial LIST[] = {
        { "BOW", CHOICE, 0.f, 2.f, 0.f },
        { "FORCE", LINEAR, 0.f, 100.f, 76.f },
        { "PLACE", LINEAR, 0.f, 100.f, 14.f },
        { "SPEED", LINEAR, 5.f, 100.f, 50.f },
        { "VIBRATO", LINEAR, 0.f, 100.f, 35.f },
        { "MUTE", CHOICE, 0.f, 1.f, 0.f },
        { "PEGC", LINEAR, -12.f, 2.f, 85.71f },
        { "PEGG", LINEAR, -12.f, 2.f, 85.71f },
        { "PEGD", LINEAR, -12.f, 2.f, 85.71f },
        { "PEGA", LINEAR, -12.f, 2.f, 85.71f },
        { "LOUD", EXP, 0.4f, 6.4f, 50.f },
    };
};
struct chimes {
    enum { BREEZE, HAND, TUNED, DEGREE, OCTAVE, HARD, RING, LEVEL };
    static constexpr Dial LIST[] = {
        { "BREEZE", LINEAR, 0.f, 100.f, 45.f },
        { "HAND", LINEAR, -100.f, 100.f, 50.f },
        { "TUNED", CHOICE, 0.f, 2.f, 100.f },
        { "DEGREE", CHOICE, 1.f, 7.f, 0.f },
        { "OCTAVE", CHOICE, 3.f, 5.f, 0.f },
        { "HARD", LINEAR, 0.f, 100.f, 30.f },
        { "RING", LINEAR, 0.f, 100.f, 70.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 80.f },
    };
};
struct choristers {
    enum { LEVEL, CHEST, WEAR };
    static constexpr Dial LIST[] = {
        { "LEVEL", LINEAR, 0.f, 100.f, 50.f },
        { "CHEST", LINEAR, 0.f, 100.f, 50.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct clarinet {
    enum { BREATH, LIPS, REED, HUM, PARTS, WATER, LOUD, HEARS };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 82.f },
        { "LIPS", LINEAR, 0.f, 100.f, 39.f },
        { "REED", LINEAR, 0.f, 100.f, 50.f },
        { "HUM", LINEAR, 0.f, 100.f, 0.f },
        { "PARTS", CHOICE, 0.f, 3.f, 0.f },
        { "WATER", LINEAR, -6.f, 52.f, 0.f },
        { "LOUD", EXP, 0.4f, 6.4f, 50.f },
        { "HEARS", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct clav {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct clavinet {
    enum { SOFT, MEDIUM, TREBLE, BRILLIANT, BOTH, OTHER, MUTE, TIP, YARN, HEARS, KNOCK, LOUD };
    static constexpr Dial LIST[] = {
        { "SOFT", CHOICE, 0.f, 1.f, 100.f },
        { "MEDIUM", CHOICE, 0.f, 1.f, 100.f },
        { "TREBLE", CHOICE, 0.f, 1.f, 100.f },
        { "BRILLIANT", CHOICE, 0.f, 1.f, 100.f },
        { "BOTH", CHOICE, 0.f, 1.f, 0.f },
        { "OTHER", CHOICE, 0.f, 1.f, 0.f },
        { "MUTE", LINEAR, 0.f, 100.f, 0.f },
        { "TIP", LINEAR, 0.f, 100.f, 50.f },
        { "YARN", CHOICE, 0.f, 1.f, 100.f },
        { "HEARS", LINEAR, 0.f, 100.f, 100.f },
        { "KNOCK", LINEAR, 0.f, 100.f, 50.f },
        { "LOUD", EXP, 0.4f, 6.4f, 50.f },
    };
};
struct closed_hat {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct cloth {
    enum { SIZE, RISE, LEAN };
    static constexpr Dial LIST[] = {
        { "SIZE", LINEAR, 10.f, 340.f, 42.f },
        { "RISE", LINEAR, 14.f, 220.f, 40.f },
        { "LEAN", LINEAR, -45.f, 45.f, 50.f },
    };
};
struct cog {
    enum { COUNT };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 5.f, 32.f, 11.1f },
    };
};
struct comb {
    enum { COUNT, GEAR, DEGREE, OCTAVE, TEETH, RING, HARD, BOX, WORN, LEVEL, HAMMER };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 12.f, 32.f, 20.f },
        { "GEAR", CHOICE, 0.f, 7.f, 71.4f },
        { "DEGREE", CHOICE, 1.f, 7.f, 0.f },
        { "OCTAVE", CHOICE, 2.f, 6.f, 50.f },
        { "TEETH", CHOICE, 5.f, 15.f, 60.f },
        { "RING", LINEAR, 0.f, 100.f, 55.f },
        { "HARD", LINEAR, 0.f, 100.f, 45.f },
        { "BOX", LINEAR, 0.f, 100.f, 60.f },
        { "WORN", LINEAR, 0.f, 100.f, 10.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 76.f },
        { "HAMMER", SWITCH, 0.f, 1.f, 100.f },
    };
};
struct concert_vibraphone {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct conch {
    enum { LOUD, TURN };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "TURN", LINEAR, -180.f, 180.f, 50.f },
    };
};
struct conga {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct contrabassoon {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct cornett {
    enum { BREATH, LIPS, LOUD };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 65.f },
        { "LIPS", LINEAR, 0.f, 100.f, 50.f },
        { "LOUD", EXP, 0.4f, 3.6f, 50.f },
    };
};
struct cowbell {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct crash {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct crotales {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct dhol {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct double_bass {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct dulcimer {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct electric_grand {
    enum { LOUD, LATCH };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "LATCH", LINEAR, 0.f, 1.f, 0.f },
    };
};
struct electric_guitar {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct english_horn {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct erhu {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct fan {
    enum { SPEED, NEAR, SWEEP, WIDE, BLADES, WEIGHT, AIR, KEYS };
    static constexpr Dial LIST[] = {
        { "SPEED", LINEAR, 0.f, 25.f, 64.f },
        { "NEAR", LINEAR, 0.f, 100.f, 70.f },
        { "SWEEP", CHOICE, 0.f, 4.f, 0.f },
        { "WIDE", LINEAR, 0.f, 160.f, 50.f },
        { "BLADES", CHOICE, 3.f, 5.f, 0.f },
        { "WEIGHT", EXP, 0.05f, 8.f, 40.f },
        { "AIR", LINEAR, 0.f, 100.f, 15.f },
        { "KEYS", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct fiddle {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct finger_bass {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct fingers {
    enum { WEAR, WORN, NOISE, TUNE, HARD };
    static constexpr Dial LIST[] = {
        { "WEAR", LINEAR, 0.f, 100.f, 0.f },
        { "WORN", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 35.f },
        { "TUNE", CHOICE, 0.f, 2.f, 0.f },
        { "HARD", LINEAR, 5.f, 100.f, 50.f },
    };
};
struct floor_tom {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct flugelhorn {
    enum { BREATH, LIPS, FIRST, SECOND, THIRD, LENGTH, LOUD };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 65.f },
        { "LIPS", LINEAR, 0.f, 100.f, 50.f },
        { "FIRST", LINEAR, -1.f, 1.f, 50.f },
        { "SECOND", LINEAR, -1.f, 1.f, 50.f },
        { "THIRD", LINEAR, -1.f, 1.f, 50.f },
        { "LENGTH", LINEAR, 100.f, 106.f, 0.f },
        { "LOUD", EXP, 0.4f, 3.6f, 50.f },
    };
};
struct flute {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct flywheel {
    enum { HAND, WEIGHT, BEAT, SPEED, BRAKE };
    static constexpr Dial LIST[] = {
        { "HAND", LINEAR, 0.f, 24.f, 0.f },
        { "WEIGHT", EXP, 0.5f, 40.f, 56.7f },
        { "BEAT", SWITCH, 0.f, 1.f, 100.f },
        { "SPEED", LINEAR, 0.f, 240.f, 0.f },
        { "BRAKE", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct foot {
    enum { WEAR, WORN, NOISE, TUNE, FORCE, SPRING, BURY, HEAD };
    static constexpr Dial LIST[] = {
        { "WEAR", LINEAR, 0.f, 100.f, 0.f },
        { "WORN", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 35.f },
        { "TUNE", CHOICE, 0.f, 3.f, 0.f },
        { "FORCE", LINEAR, 5.f, 100.f, 50.f },
        { "SPRING", LINEAR, 0.f, 100.f, 60.f },
        { "BURY", LINEAR, 0.f, 100.f, 0.f },
        { "HEAD", CHOICE, 0.f, 100.f, 0.f },
    };
};
struct fret_hand {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct fretless_bass {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct geneva {
    enum { COUNT, PINS, ONE, TWO, THREE, FOUR, FIVE, SIX, OCTAVE, MADE, HARD, RING, LEVEL, HAMMER };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 6.f, 32.f, 38.5f },
        { "PINS", CHOICE, 1.f, 2.f, 0.f },
        { "ONE", CHOICE, 1.f, 8.f, 0.f },
        { "TWO", CHOICE, 1.f, 8.f, 57.1f },
        { "THREE", CHOICE, 1.f, 8.f, 71.4f },
        { "FOUR", CHOICE, 1.f, 8.f, 42.9f },
        { "FIVE", CHOICE, 1.f, 8.f, 0.f },
        { "SIX", CHOICE, 1.f, 8.f, 57.1f },
        { "OCTAVE", CHOICE, 3.f, 5.f, 0.f },
        { "MADE", CHOICE, 0.f, 2.f, 0.f },
        { "HARD", LINEAR, 0.f, 100.f, 45.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 82.f },
        { "HAMMER", SWITCH, 0.f, 1.f, 100.f },
    };
};
struct giant {
    enum { LEVEL, CHEST, WEAR };
    static constexpr Dial LIST[] = {
        { "LEVEL", LINEAR, 0.f, 100.f, 50.f },
        { "CHEST", LINEAR, 0.f, 100.f, 50.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct glasswheel {
    enum { PITCH, RING, HARD, TURN, THICK };
    static constexpr Dial LIST[] = {
        { "PITCH", LINEAR, 60.f, 96.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 76.f },
        { "HARD", LINEAR, 0.f, 100.f, 62.f },
        { "TURN", LINEAR, 0.f, 360.f, 4.f },
        { "THICK", LINEAR, 0.3f, 2.f, 45.f },
    };
};
struct glockenspiel {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct gong {
    enum { UP, HAND, STROKES, DEGREE, OCTAVE, PLACE, HARD, RING, LEVEL };
    static constexpr Dial LIST[] = {
        { "UP", LINEAR, 0.f, 100.f, 100.f },
        { "HAND", LINEAR, 0.f, 100.f, 0.f },
        { "STROKES", CHOICE, 1.f, 4.f, 0.f },
        { "DEGREE", CHOICE, 1.f, 7.f, 66.7f },
        { "OCTAVE", CHOICE, 2.f, 4.f, 0.f },
        { "PLACE", LINEAR, 0.f, 100.f, 55.f },
        { "HARD", LINEAR, 0.f, 100.f, 48.f },
        { "RING", LINEAR, 0.f, 100.f, 60.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 80.f },
    };
};
struct gong_ageng {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct guitar {
    enum { NAIL, PLACE, RING, CAPO, PEG1, PEG2, PEG3, PEG4, PEG5, PEG6, LOUD };
    static constexpr Dial LIST[] = {
        { "NAIL", LINEAR, 0.f, 100.f, 50.f },
        { "PLACE", LINEAR, 0.f, 100.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 60.f },
        { "CAPO", CHOICE, 0.f, 9.f, 0.f },
        { "PEG1", LINEAR, -12.f, 2.f, 85.71f },
        { "PEG2", LINEAR, -12.f, 2.f, 85.71f },
        { "PEG3", LINEAR, -12.f, 2.f, 85.71f },
        { "PEG4", LINEAR, -12.f, 2.f, 85.71f },
        { "PEG5", LINEAR, -12.f, 2.f, 85.71f },
        { "PEG6", LINEAR, -12.f, 2.f, 85.71f },
        { "LOUD", EXP, 0.4f, 6.4f, 50.f },
    };
};
struct harmonica {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct harmonium {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct harp {
    enum { BOTTLE, PRESS, SLIDE, RING, WEIGHT, COUNT, TUNED, LOW, THICK, RINGS, KEYS, HARD, DRAUGHT, TOUCH, TAPE, WOOD, HEARS };
    static constexpr Dial LIST[] = {
        { "BOTTLE", LINEAR, 0.f, 24.f, 0.f },
        { "PRESS", LINEAR, 0.f, 100.f, 100.f },
        { "SLIDE", EXP, 0.01f, 2.f, 45.f },
        { "RING", LINEAR, 2.f, 98.f, 34.f },
        { "WEIGHT", EXP, 4.f, 8000.f, 8.f },
        { "COUNT", CHOICE, 5.f, 7.f, 50.f },
        { "TUNED", CHOICE, 0.f, 3.f, 67.f },
        { "LOW", CHOICE, 2.f, 5.f, 33.f },
        { "THICK", EXP, 0.02f, 0.125f, 50.f },
        { "RINGS", EXP, 0.3f, 25.f, 70.f },
        { "KEYS", CHOICE, 0.f, 2.f, 100.f },
        { "HARD", LINEAR, 0.f, 100.f, 45.f },
        { "DRAUGHT", LINEAR, 0.f, 400.f, 0.f },
        { "TOUCH", LINEAR, 0.f, 100.f, 0.f },
        { "TAPE", LINEAR, 0.f, 60.f, 40.f },
        { "WOOD", LINEAR, 0.f, 100.f, 65.f },
        { "HEARS", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct harpsichord {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct helicopter {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct horn {
    enum { BREATH, LIPS, FIRST, SECOND, THIRD, FOURTH, LOUD };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 73.f },
        { "LIPS", LINEAR, 0.f, 100.f, 50.f },
        { "FIRST", LINEAR, -1.f, 1.f, 50.f },
        { "SECOND", LINEAR, -1.f, 1.f, 50.f },
        { "THIRD", LINEAR, -1.f, 1.f, 50.f },
        { "FOURTH", LINEAR, -1.f, 1.f, 50.f },
        { "LOUD", EXP, 0.4f, 3.6f, 86.f },
    };
};
struct jazz_kick {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct jazz_ride {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct jazz_snare {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct kaleidoscope {
    enum { PITCH, RING, HARD, TURN, MIRRORS, SLIP, BITS, LENGTH };
    static constexpr Dial LIST[] = {
        { "PITCH", LINEAR, 60.f, 96.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 76.f },
        { "HARD", LINEAR, 0.f, 100.f, 62.f },
        { "TURN", LINEAR, 0.f, 360.f, 4.f },
        { "MIRRORS", CHOICE, 2.f, 4.f, 50.f },
        { "SLIP", LINEAR, 0.f, 100.f, 64.f },
        { "BITS", CHOICE, 0.f, 16.f, 57.f },
        { "LENGTH", LINEAR, 17.f, 30.f, 62.f },
    };
};
struct kalimba {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct kendang {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct kettle {
    enum { LEVEL, CHEST, WEAR };
    static constexpr Dial LIST[] = {
        { "LEVEL", LINEAR, 0.f, 100.f, 50.f },
        { "CHEST", LINEAR, 0.f, 100.f, 50.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct kick {
    enum { PLACE, BEATER, BURY, PILLOW, FRONT, TIGHT, LUG, RING, LOUD };
    static constexpr Dial LIST[] = {
        { "PLACE", LINEAR, 0.f, 100.f, 0.f },
        { "BEATER", LINEAR, 0.f, 100.f, 20.f },
        { "BURY", LINEAR, 0.f, 100.f, 70.f },
        { "PILLOW", LINEAR, 0.f, 100.f, 60.f },
        { "FRONT", CHOICE, 0.f, 2.f, 50.f },
        { "TIGHT", LINEAR, -12.f, 12.f, 50.f },
        { "LUG", LINEAR, 0.f, 100.f, 0.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "LOUD", EXP, 0.2f, 3.2f, 50.f },
    };
};
struct koto {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct lens {
    enum { PITCH, RING, HARD, POWER };
    static constexpr Dial LIST[] = {
        { "PITCH", LINEAR, 60.f, 96.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 76.f },
        { "HARD", LINEAR, 0.f, 100.f, 62.f },
        { "POWER", LINEAR, -1.f, 2.f, 52.f },
    };
};
struct mainspring {
    enum { CLOCK, SPEED, BEAT, HAND, TICK };
    static constexpr Dial LIST[] = {
        { "CLOCK", CHOICE, 0.f, 2.f, 0.f },
        { "SPEED", LINEAR, 40.f, 240.f, 40.f },
        { "BEAT", LINEAR, 50.f, 75.f, 0.f },
        { "HAND", LINEAR, -16.f, 16.f, 50.f },
        { "TICK", LINEAR, 0.f, 1.f, 34.f },
    };
};
struct mallets {
    enum { COUNT, GEAR, DEGREE, OCTAVE, TEETH, REACH, HEADS, FORCE, WORN, NOISE, HAMMER };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 12.f, 32.f, 20.f },
        { "GEAR", CHOICE, 0.f, 7.f, 71.4f },
        { "DEGREE", CHOICE, 1.f, 7.f, 0.f },
        { "OCTAVE", CHOICE, 2.f, 6.f, 50.f },
        { "TEETH", CHOICE, 1.f, 8.f, 100.f },
        { "REACH", LINEAR, 10.f, 90.f, 31.f },
        { "HEADS", CHOICE, 0.f, 4.f, 0.f },
        { "FORCE", EXP, 70.f, 700.f, 45.f },
        { "WORN", LINEAR, 0.f, 100.f, 10.f },
        { "NOISE", LINEAR, 0.f, 100.f, 30.f },
        { "HAMMER", SWITCH, 0.f, 1.f, 100.f },
    };
};
struct mandolin {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct marbles {
    enum { COUNT, GEAR, HOPS, FALLS, FORK, LEFT, RIGHT, LEAPS, OCTAVE, MADE, RING, CUP, GATE, LEVEL };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 8.f, 32.f, 33.3f },
        { "GEAR", CHOICE, 0.f, 7.f, 71.4f },
        { "HOPS", CHOICE, 0.f, 3.f, 33.3f },
        { "FALLS", LINEAR, 0.08f, 0.4f, 18.8f },
        { "FORK", CHOICE, 0.f, 2.f, 0.f },
        { "LEFT", CHOICE, 1.f, 7.f, 0.f },
        { "RIGHT", CHOICE, 1.f, 7.f, 50.f },
        { "LEAPS", CHOICE, 0.f, 3.f, 33.3f },
        { "OCTAVE", CHOICE, 2.f, 6.f, 50.f },
        { "MADE", CHOICE, 0.f, 2.f, 0.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "CUP", SWITCH, 0.f, 1.f, 100.f },
        { "GATE", SWITCH, 0.f, 1.f, 100.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 78.f },
    };
};
struct marimba {
    enum { PLACE, HARD, RING, TUBES, CORDS, HEARS, LOUD };
    static constexpr Dial LIST[] = {
        { "PLACE", LINEAR, 0.f, 100.f, 50.f },
        { "HARD", LINEAR, 0.f, 100.f, 45.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "TUBES", LINEAR, 0.f, 100.f, 100.f },
        { "CORDS", LINEAR, 0.f, 100.f, 35.f },
        { "HEARS", LINEAR, 0.f, 100.f, 100.f },
        { "LOUD", EXP, 0.4f, 6.4f, 50.f },
    };
};
struct melodic_tom {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct mirror {
    enum { PITCH, RING, HARD, TILT };
    static constexpr Dial LIST[] = {
        { "PITCH", LINEAR, 60.f, 96.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 76.f },
        { "HARD", LINEAR, 0.f, 100.f, 62.f },
        { "TILT", LINEAR, -16.f, 16.f, 63.f },
    };
};
struct monitor {
    enum { BRIGHT, CONTRAST, HUE, HOLD };
    static constexpr Dial LIST[] = {
        { "BRIGHT", LINEAR, 0.f, 100.f, 50.f },
        { "CONTRAST", LINEAR, 0.f, 100.f, 50.f },
        { "HUE", LINEAR, 0.f, 100.f, 50.f },
        { "HOLD", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct mridangam {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct music_box {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct muted_trumpet {
    enum { LOUD, PULL };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "PULL", LINEAR, 0.f, 1.f, 0.f },
    };
};
struct needleplate {
    enum { COUNT, TIMES, SECOND, SLIP, WIDE, DEEP, LEVEL };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 16.f, 32.f, 0.f },
        { "TIMES", CHOICE, -7.f, 7.f, 78.6f },
        { "SECOND", LINEAR, 0.f, 60.f, 38.f },
        { "SLIP", LINEAR, 0.f, 100.f, 30.f },
        { "WIDE", LINEAR, 0.f, 100.f, 70.f },
        { "DEEP", LINEAR, 0.f, 100.f, 60.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 80.f },
    };
};
struct nylon_guitar {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct oboe {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct ocarina {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct open_hat {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct open_piano {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct orchestra_box {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct oud {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct overdriven_guitar {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct paired_disc {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 0.f },
    };
};
struct pan_pipes {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct pane {
    enum { PITCH, RING, HARD, COLOUR, THICK };
    static constexpr Dial LIST[] = {
        { "PITCH", LINEAR, 60.f, 96.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 76.f },
        { "HARD", LINEAR, 0.f, 100.f, 62.f },
        { "COLOUR", LINEAR, 0.f, 360.f, 49.f },
        { "THICK", LINEAR, 0.3f, 2.f, 45.f },
    };
};
struct paper {
    enum { KIND, TAUT, GAP, FAR, TEARS, HEARS, LOUD };
    static constexpr Dial LIST[] = {
        { "KIND", CHOICE, 0.f, 3.f, 33.3f },
        { "TAUT", EXP, 40.f, 900.f, 45.f },
        { "GAP", EXP, 0.01f, 1.f, 30.f },
        { "FAR", EXP, 1.f, 60.f, 25.f },
        { "TEARS", LINEAR, 0.f, 100.f, 20.f },
        { "HEARS", LINEAR, 0.f, 100.f, 60.f },
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct pedal_harp {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct pegwheel {
    enum { COUNT, GEAR, WORN, STRIKES, TUNE, RING, HARD, LEVEL, HAMMER };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 3.f, 32.f, 44.8f },
        { "GEAR", CHOICE, 0.f, 7.f, 71.4f },
        { "WORN", LINEAR, 0.f, 100.f, 12.f },
        { "STRIKES", CHOICE, 0.f, 12.f, 0.f },
        { "TUNE", LINEAR, -12.f, 12.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "HARD", LINEAR, 0.f, 100.f, 50.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 78.f },
        { "HAMMER", SWITCH, 0.f, 1.f, 100.f },
    };
};
struct pendulum {
    enum { KEEPS, LENGTH, SWING, LATE, PULLED, STRIKES, OTHER, TUNE, TUNE2, RING, LEVEL };
    static constexpr Dial LIST[] = {
        { "KEEPS", CHOICE, 0.f, 8.f, 50.f },
        { "LENGTH", EXP, 0.4f, 4.f, 47.7f },
        { "SWING", LINEAR, 0.f, 100.f, 70.f },
        { "LATE", LINEAR, 0.f, 100.f, 0.f },
        { "PULLED", LINEAR, 0.f, 100.f, 60.f },
        { "STRIKES", CHOICE, 0.f, 13.f, 46.2f },
        { "OTHER", CHOICE, 0.f, 13.f, 61.5f },
        { "TUNE", LINEAR, -12.f, 12.f, 50.f },
        { "TUNE2", LINEAR, -12.f, 12.f, 37.5f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 64.f },
    };
};
struct piano {
    enum { PEDAL, SOSTENUTO, SOFT, LID, HAMMER, LOUD, WEAR, PAPER, CATCHES, CASTORS };
    static constexpr Dial LIST[] = {
        { "PEDAL", LINEAR, 0.f, 100.f, 0.f },
        { "SOSTENUTO", LINEAR, 0.f, 100.f, 0.f },
        { "SOFT", LINEAR, 0.f, 100.f, 0.f },
        { "LID", CHOICE, 0.f, 3.f, 66.7f },
        { "HAMMER", LINEAR, 0.f, 100.f, 50.f },
        { "LOUD", EXP, 0.4f, 3.6f, 73.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
        { "PAPER", LINEAR, -2.f, 2.f, 75.f },
        { "CATCHES", SWITCH, 0.f, 1.f, 100.f },
        { "CASTORS", LINEAR, 0.f, 8.f, 0.f },
    };
};
struct piccolo {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct picks {
    enum { WEAR, WORN, NOISE, TUNE, HARD };
    static constexpr Dial LIST[] = {
        { "WEAR", LINEAR, 0.f, 100.f, 0.f },
        { "WORN", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 35.f },
        { "TUNE", CHOICE, 0.f, 2.f, 0.f },
        { "HARD", LINEAR, 5.f, 100.f, 50.f },
    };
};
struct pipe_organ {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct pipes {
    enum { HEAT, ONE, TWO, THREE, FOUR, SCREEN, KEYS, TUNED, DEGREE, OCTAVE, LEVEL };
    static constexpr Dial LIST[] = {
        { "HEAT", LINEAR, 0.f, 100.f, 75.f },
        { "ONE", LINEAR, 0.f, 100.f, 100.f },
        { "TWO", LINEAR, 0.f, 100.f, 100.f },
        { "THREE", LINEAR, 0.f, 100.f, 100.f },
        { "FOUR", LINEAR, 0.f, 100.f, 100.f },
        { "SCREEN", CHOICE, 0.f, 3.f, 0.f },
        { "KEYS", SWITCH, 0.f, 1.f, 0.f },
        { "TUNED", CHOICE, 0.f, 2.f, 100.f },
        { "DEGREE", CHOICE, 1.f, 7.f, 0.f },
        { "OCTAVE", CHOICE, 3.f, 5.f, 0.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 78.f },
    };
};
struct plate {
    enum { DRIVER, LEFT, RIGHT, DAMP, DRIVE, HEARS };
    static constexpr Dial LIST[] = {
        { "DRIVER", LINEAR, 3.f, 97.f, 42.f },
        { "LEFT", LINEAR, 3.f, 97.f, 12.f },
        { "RIGHT", LINEAR, 3.f, 97.f, 83.f },
        { "DAMP", LINEAR, 0.f, 100.f, 18.f },
        { "DRIVE", LINEAR, 0.f, 100.f, 46.f },
        { "HEARS", LINEAR, 0.f, 100.f, 0.f },
    };
};
struct plucked_cello {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct prism {
    enum { PITCH, RING, HARD, SPREAD };
    static constexpr Dial LIST[] = {
        { "PITCH", LINEAR, 60.f, 96.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 76.f },
        { "HARD", LINEAR, 0.f, 100.f, 62.f },
        { "SPREAD", LINEAR, 0.f, 100.f, 48.f },
    };
};
struct projector {
    enum { HIGH, PAN, TILT, SIZE, FOCUS, POWER };
    static constexpr Dial LIST[] = {
        { "HIGH", LINEAR, 15.f, 215.f, 40.f },
        { "PAN", LINEAR, -180.f, 180.f, 50.f },
        { "TILT", LINEAR, -80.f, 80.f, 50.f },
        { "SIZE", LINEAR, 10.f, 105.f, 35.f },
        { "FOCUS", LINEAR, 10.f, 1000.f, 24.f },
        { "POWER", LINEAR, 0.f, 100.f, 73.f },
    };
};
struct quills {
    enum { DOWN, PLACE, SPEED, GEAR, QUILLS, FIRST, SECOND, OCTAVE, KEYS, HARD, RING, LEVEL };
    static constexpr Dial LIST[] = {
        { "DOWN", LINEAR, 0.f, 100.f, 55.f },
        { "PLACE", LINEAR, 0.f, 100.f, 60.f },
        { "SPEED", LINEAR, 0.f, 4.f, 22.5f },
        { "GEAR", CHOICE, 0.f, 7.f, 57.1f },
        { "QUILLS", CHOICE, 1.f, 12.f, 45.5f },
        { "FIRST", CHOICE, 0.f, 8.f, 12.5f },
        { "SECOND", CHOICE, 0.f, 8.f, 62.5f },
        { "OCTAVE", CHOICE, 4.f, 5.f, 0.f },
        { "KEYS", SWITCH, 0.f, 1.f, 0.f },
        { "HARD", LINEAR, 0.f, 100.f, 18.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 80.f },
    };
};
struct rack {
    enum { STRIP };
    static constexpr Dial LIST[] = {
        { "STRIP", LINEAR, 0.f, 24.f, 0.f },
    };
};
struct recorder {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct reed_piano {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct robot {
    enum { STRENGTH, REACH, OIL, WINE, LEFT, RIGHT, WEAR };
    static constexpr Dial LIST[] = {
        { "STRENGTH", LINEAR, 0.f, 100.f, 50.f },
        { "REACH", LINEAR, 10.f, 30.f, 60.f },
        { "OIL", LINEAR, 0.f, 100.f, 86.f },
        { "WINE", LINEAR, 0.f, 100.f, 0.f },
        { "LEFT", LINEAR, -60.f, 60.f, 50.f },
        { "RIGHT", LINEAR, -60.f, 60.f, 50.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct room_kick {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct room_snare {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct sarangi {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct saron {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct saxophone {
    enum { BREATH, LIPS, REED, GROWL, PARTS, WATER, HEARS, LOUD };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 80.f },
        { "LIPS", LINEAR, 0.f, 100.f, 32.f },
        { "REED", LINEAR, 0.f, 100.f, 50.f },
        { "GROWL", LINEAR, 0.f, 100.f, 0.f },
        { "PARTS", CHOICE, 0.f, 3.f, 0.f },
        { "WATER", LINEAR, 0.f, 34.f, 0.f },
        { "HEARS", LINEAR, 0.f, 100.f, 50.f },
        { "LOUD", EXP, 0.4f, 6.4f, 50.f },
    };
};
struct scope {
    enum { TIME, VOLTS, LEVEL, SLOPE, FROM, MODE, DECAY, SINGLE, FIRST, LAST, CURSORS };
    static constexpr Dial LIST[] = {
        { "TIME", CHOICE, 0.f, 10.f, 40.f },
        { "VOLTS", CHOICE, 0.f, 5.f, 60.f },
        { "LEVEL", LINEAR, -1.f, 1.f, 50.f },
        { "SLOPE", CHOICE, 0.f, 1.f, 0.f },
        { "FROM", CHOICE, 0.f, 1.f, 0.f },
        { "MODE", CHOICE, 0.f, 4.f, 0.f },
        { "DECAY", CHOICE, 0.f, 2.f, 50.f },
        { "SINGLE", CHOICE, 0.f, 1.f, 0.f },
        { "FIRST", LINEAR, 0.f, 100.f, 20.f },
        { "LAST", LINEAR, 0.f, 100.f, 45.f },
        { "CURSORS", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct screen {
    enum { SHOWS, HEAD, SIZE, RISE, LEAN, BRIGHT, CONTRAST, COLOR, HOLD };
    static constexpr Dial LIST[] = {
        { "SHOWS", CHOICE, 0.f, 64.f, 0.f },
        { "HEAD", CHOICE, 0.f, 4.f, 0.f },
        { "SIZE", LINEAR, 10.f, 340.f, 11.f },
        { "RISE", LINEAR, 14.f, 180.f, 12.f },
        { "LEAN", LINEAR, -45.f, 45.f, 50.f },
        { "BRIGHT", LINEAR, 0.f, 100.f, 50.f },
        { "CONTRAST", LINEAR, 0.f, 100.f, 50.f },
        { "COLOR", LINEAR, 0.f, 100.f, 50.f },
        { "HOLD", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct shakuhachi {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct shamisen {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct shehnai {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct singer {
    enum { LEVEL, CHEST, WEAR };
    static constexpr Dial LIST[] = {
        { "LEVEL", LINEAR, 0.f, 100.f, 50.f },
        { "CHEST", LINEAR, 0.f, 100.f, 50.f },
        { "WEAR", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct singwheel {
    enum { COUNT, LEATHER, PRESS, SINGS, DEGREE, OCTAVE, APART, RING, LEVEL, TOUCHES };
    static constexpr Dial LIST[] = {
        { "COUNT", CHOICE, 8.f, 32.f, 16.7f },
        { "LEATHER", LINEAR, 5.f, 100.f, 58.f },
        { "PRESS", LINEAR, 0.f, 100.f, 50.f },
        { "SINGS", CHOICE, 0.f, 3.f, 0.f },
        { "DEGREE", CHOICE, 1.f, 7.f, 0.f },
        { "OCTAVE", CHOICE, 1.f, 5.f, 50.f },
        { "APART", LINEAR, 0.f, 4.f, 14.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 74.f },
        { "TOUCHES", SWITCH, 0.f, 1.f, 100.f },
    };
};
struct sitar {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct slide {
    enum { WEAR, WORN, NOISE, TUNE, QUICK, LOOSE, BREATH };
    static constexpr Dial LIST[] = {
        { "WEAR", LINEAR, 0.f, 100.f, 0.f },
        { "WORN", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 35.f },
        { "TUNE", CHOICE, 0.f, 3.f, 0.f },
        { "QUICK", EXP, 60.f, 600.f, 60.f },
        { "LOOSE", LINEAR, 0.f, 100.f, 10.f },
        { "BREATH", LINEAR, 5.f, 100.f, 62.f },
    };
};
struct snare {
    enum { PLACE, STICK, ROLL, TIGHT, LUG, LEVER, WIRES, RING, HEARS, LOUD };
    static constexpr Dial LIST[] = {
        { "PLACE", LINEAR, 0.f, 100.f, 25.f },
        { "STICK", LINEAR, 0.f, 100.f, 50.f },
        { "ROLL", LINEAR, 0.f, 100.f, 0.f },
        { "TIGHT", LINEAR, -14.f, 14.f, 50.f },
        { "LUG", LINEAR, 0.f, 100.f, 0.f },
        { "LEVER", CHOICE, 0.f, 1.f, 100.f },
        { "WIRES", LINEAR, 0.f, 100.f, 50.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "HEARS", LINEAR, 0.f, 100.f, 100.f },
        { "LOUD", EXP, 0.2f, 3.2f, 50.f },
    };
};
struct soprano_sax {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct speaker {
    enum { LEVEL };
    static constexpr Dial LIST[] = {
        { "LEVEL", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct springdrum {
    enum { PULL, GRIP, LENGTH, NOTE, WIRE, FEELS, LEVEL };
    static constexpr Dial LIST[] = {
        { "PULL", LINEAR, 0.f, 100.f, 30.f },
        { "GRIP", LINEAR, 0.f, 100.f, 8.f },
        { "LENGTH", EXP, 12.f, 110.f, 60.6f },
        { "NOTE", LINEAR, 45.f, 69.f, 33.3f },
        { "WIRE", LINEAR, 0.f, 100.f, 25.f },
        { "FEELS", LINEAR, 0.f, 100.f, 70.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 76.f },
    };
};
struct steel_guitar {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct steel_marimba {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct steel_pan {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct sticks {
    enum { WEAR, WORN, NOISE, TUNE, HEIGHT, PRESS, PLACE, LEVER };
    static constexpr Dial LIST[] = {
        { "WEAR", LINEAR, 0.f, 100.f, 0.f },
        { "WORN", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 35.f },
        { "TUNE", CHOICE, 0.f, 3.f, 0.f },
        { "HEIGHT", LINEAR, 10.f, 100.f, 50.f },
        { "PRESS", LINEAR, 0.f, 100.f, 20.f },
        { "PLACE", LINEAR, 0.f, 100.f, 20.f },
        { "LEVER", CHOICE, 0.f, 8.f, 0.f },
    };
};
struct surdo {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct synth {
    enum { LEVEL };
    static constexpr Dial LIST[] = {
        { "LEVEL", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct tabla {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct taiko {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct tambourine {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct tapper {
    enum { SPEED };
    static constexpr Dial LIST[] = {
        { "SPEED", EXP, 0.25f, 4.f, 50.f },
    };
};
struct telephone {
    enum { LOUD, HANDSET };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HANDSET", LINEAR, 0.f, 1.f, 0.f },
    };
};
struct tenor_sax {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct tenor_trombone {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct the_drop {
    enum { HEIGHT, DROP, LANDS, FELT, ROOT, STRINGS, RING, DRY, CRASH };
    static constexpr Dial LIST[] = {
        { "HEIGHT", LINEAR, 15.f, 180.f, 30.f },
        { "DROP", SWITCH, 0.f, 1.f, 0.f },
        { "LANDS", CHOICE, 0.f, 100.f, 0.f },
        { "FELT", CHOICE, 0.f, 4.f, 25.f },
        { "ROOT", CHOICE, 0.f, 11.f, 0.f },
        { "STRINGS", LINEAR, 0.f, 100.f, 40.f },
        { "RING", EXP, 0.5f, 20.f, 72.f },
        { "DRY", LINEAR, 0.f, 100.f, 100.f },
        { "CRASH", LINEAR, 0.f, 100.f, 70.f },
    };
};
struct timbales {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct tine_piano {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct tonewheel_organ {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct tongues {
    enum { SWEEP, TUNED, DEGREE, OCTAVE, RING, HARD, SHELL, ARMS, LEVEL };
    static constexpr Dial LIST[] = {
        { "SWEEP", LINEAR, 0.f, 100.f, 0.f },
        { "TUNED", CHOICE, 0.f, 2.f, 50.f },
        { "DEGREE", CHOICE, 1.f, 7.f, 0.f },
        { "OCTAVE", CHOICE, 2.f, 5.f, 33.3f },
        { "RING", LINEAR, 0.f, 100.f, 55.f },
        { "HARD", LINEAR, 0.f, 100.f, 35.f },
        { "SHELL", LINEAR, 0.f, 100.f, 60.f },
        { "ARMS", CHOICE, 1.f, 3.f, 0.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 78.f },
    };
};
struct trombone {
    enum { BREATH, LIPS, SLIDE, MUTE, PARTS, WATER, HAMMER, SWING, WHEEL, LOUD, HEARS };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 60.f },
        { "LIPS", LINEAR, 0.f, 100.f, 50.f },
        { "SLIDE", LINEAR, 0.f, 6.02f, 0.f },
        { "MUTE", CHOICE, 0.f, 4.f, 0.f },
        { "PARTS", CHOICE, 0.f, 3.f, 0.f },
        { "WATER", LINEAR, -10.f, 24.f, 0.f },
        { "HAMMER", CHOICE, 0.f, 5.f, 0.f },
        { "SWING", LINEAR, 0.f, 100.f, 60.f },
        { "WHEEL", CHOICE, 0.f, 3.f, 0.f },
        { "LOUD", EXP, 0.4f, 6.4f, 50.f },
        { "HEARS", LINEAR, 0.f, 100.f, 50.f },
    };
};
struct trumpet {
    enum { BREATH, LIPS, FIRST, SECOND, THIRD, LENGTH, LOUD };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 65.f },
        { "LIPS", LINEAR, 0.f, 100.f, 50.f },
        { "FIRST", LINEAR, -1.f, 1.f, 50.f },
        { "SECOND", LINEAR, -1.f, 1.f, 50.f },
        { "THIRD", LINEAR, -1.f, 1.f, 50.f },
        { "LENGTH", LINEAR, 100.f, 106.f, 0.f },
        { "LOUD", EXP, 0.4f, 3.6f, 50.f },
    };
};
struct tuba {
    enum { BREATH, LIPS, FIRST, SECOND, THIRD, FOURTH, LOUD };
    static constexpr Dial LIST[] = {
        { "BREATH", LINEAR, 0.f, 100.f, 65.f },
        { "LIPS", LINEAR, 0.f, 100.f, 50.f },
        { "FIRST", LINEAR, -1.f, 1.f, 50.f },
        { "SECOND", LINEAR, -1.f, 1.f, 50.f },
        { "THIRD", LINEAR, -1.f, 1.f, 50.f },
        { "FOURTH", LINEAR, -1.f, 1.f, 50.f },
        { "LOUD", EXP, 0.4f, 3.6f, 79.f },
    };
};
struct tubular_bells {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct tuner {
    enum { EVERY, TWIST, EACH, REACH, LOOSE, NOISE, THREES, WAITS };
    static constexpr Dial LIST[] = {
        { "EVERY", CHOICE, 0.f, 5.f, 40.f },
        { "TWIST", LINEAR, -3.f, 3.f, 30.f },
        { "EACH", CHOICE, 1.f, 6.f, 40.f },
        { "REACH", LINEAR, 12.f, 90.f, 28.f },
        { "LOOSE", LINEAR, 0.f, 100.f, 0.f },
        { "NOISE", LINEAR, 0.f, 100.f, 35.f },
        { "THREES", SWITCH, 0.f, 1.f, 0.f },
        { "WAITS", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct twelve_string {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct ukulele {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct upright_bass {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct upright_piano {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct vibraphone {
    enum { MOTOR, SHAFT, GEAR, BARREL, STROKES, SWEEP, TUNED, DEGREE, OCTAVE, HARD, RING, LEVEL };
    static constexpr Dial LIST[] = {
        { "MOTOR", LINEAR, 0.f, 8.f, 30.f },
        { "SHAFT", LINEAR, -50.f, 50.f, 50.f },
        { "GEAR", CHOICE, 0.f, 7.f, 71.4f },
        { "BARREL", CHOICE, 0.f, 5.f, 0.f },
        { "STROKES", CHOICE, 1.f, 8.f, 42.9f },
        { "SWEEP", LINEAR, 0.f, 100.f, 0.f },
        { "TUNED", CHOICE, 0.f, 2.f, 50.f },
        { "DEGREE", CHOICE, 1.f, 7.f, 0.f },
        { "OCTAVE", CHOICE, 3.f, 5.f, 50.f },
        { "HARD", LINEAR, 0.f, 100.f, 40.f },
        { "RING", LINEAR, 0.f, 100.f, 50.f },
        { "LEVEL", LINEAR, 0.f, 100.f, 80.f },
    };
};
struct videosynth {
    enum { RATE, PHASE, FREQ, BEND, MIX, HUE, GAIN, TURN, LIFT, TWIST, TEAR, BLEED };
    static constexpr Dial LIST[] = {
        { "RATE", LINEAR, 0.f, 100.f, 22.f },
        { "PHASE", LINEAR, 0.f, 100.f, 0.f },
        { "FREQ", LINEAR, 0.f, 100.f, 30.f },
        { "BEND", LINEAR, 0.f, 100.f, 18.f },
        { "MIX", LINEAR, 0.f, 100.f, 86.f },
        { "HUE", LINEAR, 0.f, 100.f, 8.f },
        { "GAIN", LINEAR, 0.f, 100.f, 32.f },
        { "TURN", LINEAR, 0.f, 100.f, 54.f },
        { "LIFT", LINEAR, 0.f, 100.f, 0.f },
        { "TWIST", LINEAR, 0.f, 100.f, 50.f },
        { "TEAR", LINEAR, 0.f, 100.f, 0.f },
        { "BLEED", LINEAR, 0.f, 100.f, 0.f },
    };
};
struct viola {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct violin {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct whistle {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct wood_hoop_snare {
    enum { LOUD, HARD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
        { "HARD", LINEAR, 0.f, 2.f, 50.f },
    };
};
struct woodblock {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
struct xylophone {
    enum { LOUD };
    static constexpr Dial LIST[] = {
        { "LOUD", EXP, 0.25f, 4.f, 50.f },
    };
};
} // namespace dials
} // namespace tabletop
} // namespace s88
