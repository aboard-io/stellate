// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
#pragma once
#include "World.h"
#include "Airbed.h"
#include "Anvil.h"
#include "Automaton.h"
#include "Axe.h"
#include "Ball.h"
#include "Baritone.h"
#include "Boot.h"
#include "Bow.h"
#include "Cam.h"
#include "Cog.h"
#include "Cello.h"
#include "Chimes.h"
#include "Choristers.h"
#include "Clarinet.h"
#include "Clavinet.h"
#include "Comb.h"
#include "Fan.h"
#include "Fingers.h"
#include "Flywheel.h"
#include "Foot.h"
#include "Geneva.h"
#include "Giant.h"
#include "Glass.h"
#include "Gong.h"
#include "Guitar.h"
#include "Harp.h"
#include "Kettle.h"
#include "Kick.h"
#include "Mainspring.h"
#include "Mallets.h"
#include "Marbles.h"
#include "Marimba.h"
#include "Needleplate.h"
#include "Sheet.h"
#include "Pegwheel.h"
#include "Pendulum.h"
#include "PreparedPiano.h"
#include "Picks.h"
#include "Pipes.h"
#include "Plate.h"
#include "Quills.h"
#include "Robot.h"
#include "Saxophone.h"
#include "Singer.h"
#include "Singwheel.h"
#include "Slide.h"
#include "Snare.h"
#include "Springdrum.h"
#include "Stepgears.h"
#include "Sticks.h"
#include "Synth.h"
#include "Tape.h"
#include "TheDrop.h"
#include "Tongues.h"
#include "Trombone.h"
#include "Tuner.h"
#include "Vibraphone.h"

namespace s88 {
namespace tabletop {
inline const Solid airbed_parts[] = {
    { Solid::BOX, -9.f, 0.f, 0.f, 45.6f, 96.f, 15.2f },
    { Solid::BOX, -9.f, 48.9f, 4.f, 3.6f, 2.4f, 4.f },
    { Solid::BOX, -7.4f, -13.f, 0.f, 37.9f, 40.8f, 26.8f },
    { Solid::BOX, 23.4f, -7.5f, 2.6f, 28.8f, 13.6f, 18.4f },
    { Solid::BOX, 21.7f, 7.f, 3.4f, 24.6f, 11.6f, 15.8f },
    { Solid::BOX, 20.4f, 19.f, 3.9f, 21.f, 10.f, 13.6f },
    { Solid::CYLINDER, -9.f, 20.f, 0.f, 1.9f, 16.5f },
    { Solid::BOX, 15.1f, 35.9f, 2.8f, 10.2f, 21.4f, 7.9f },
    { Solid::BOX, 23.f, -39.f, 0.f, 15.f, 13.4f, 8.7f },
    { Solid::BOX, 18.3f, -26.2f, 0.f, 17.f, 14.6f, 4.4f },
};
inline const Solid anvil_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.4f, 171.f },
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, -8.f, -0.8f, 6.f, 15.f, 7.4f, 19.f },
    { Solid::BOX, -2.6f, 0.f, 88.f, 6.f, 2.f, 88.f },
};
inline const Solid automaton_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 17.f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 3.f, 15.f },
    { Solid::BOX, 0.f, 0.f, 20.f, 26.f, 22.f, 58.f },
    { Solid::BOX, 0.f, 0.f, 78.f, 38.f, 32.f, 57.f },
    { Solid::BOX, 0.f, 0.f, 135.f, 56.f, 26.f, 63.f },
};
inline const Solid axe_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.f, 120.f },
    { Solid::BOX, -4.4f, 0.f, 5.4f, 5.f, 4.f, 4.f },
    { Solid::BOX, -4.f, -1.8f, 6.f, 3.f, 7.6f, 117.f },
    { Solid::BOX, -2.f, -1.f, 43.f, 35.f, 6.4f, 89.f },
};
inline const Solid baffle_parts[] = {
    { Solid::BOX, 0.f, 0.f, 6.f, 8.f, 110.f, 154.f },
    { Solid::BOX, 0.f, -45.f, 0.f, 42.f, 6.f, 6.f },
    { Solid::BOX, 0.f, 45.f, 0.f, 42.f, 6.f, 6.f },
};
inline const Solid ball_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.5f, 12.4f },
    { Solid::BOX, -13.f, 0.f, 0.f, 7.2f, 13.2f, 1.6f },
    { Solid::CYLINDER, -13.f, 0.f, 0.f, 0.9f, 58.5f },
    { Solid::CYLINDER, 0.f, 0.f, 12.f, 7.9f, 45.f },
    { Solid::BOX, -9.6f, 1.4f, 12.f, 9.f, 5.8f, 46.f },
};
inline const Solid baritone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 28.f, 48.f, 13.f },
    { Solid::BOX, 1.8f, 0.f, 12.5f, 37.6f, 56.f, 47.f },
    { Solid::BOX, 20.f, 0.f, 32.f, 3.2f, 10.f, 8.f },
    { Solid::CYLINDER, 0.f, 0.f, 59.f, 14.f, 20.f },
    { Solid::BOX, 13.f, 0.f, 59.f, 9.f, 21.f, 15.f },
};
inline const Solid boot_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 50.f },
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 58.f },
    { Solid::BOX, 4.4f, 7.f, 0.f, 28.4f, 11.8f, 32.f },
    { Solid::BOX, 1.f, 2.2f, 41.f, 18.f, 13.2f, 22.f },
};
inline const Solid bow_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 26.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 34.f },
    { Solid::BOX, 0.f, -1.6f, 31.6f, 3.f, 5.f, 3.f },
    { Solid::BOX, 0.f, -7.f, 0.f, 6.f, 14.f, 2.4f },
    { Solid::BOX, 0.f, -12.7f, 0.f, 5.f, 4.f, 13.8f },
};
inline const Solid cam_parts[] = {
    { Solid::BOX, 4.6f, 0.f, 0.f, 3.f, 5.f, 11.f },
    { Solid::BOX, 6.4f, 0.f, 6.6f, 18.2f, 2.4f, 2.4f },
};
inline const Solid camera_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.2f, 40.f },
};
inline const Solid cello_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 15.4f, 2.f },
    { Solid::CYLINDER, 0.f, 0.f, 2.f, 1.8f, 10.f },
    { Solid::BOX, 0.f, -1.f, 11.6f, 46.f, 17.4f, 33.4f },
    { Solid::BOX, 0.f, -1.f, 45.f, 30.6f, 17.4f, 11.f },
    { Solid::BOX, 0.f, -1.f, 56.f, 36.4f, 17.4f, 31.6f },
    { Solid::BOX, 0.f, 11.2f, 14.5f, 10.4f, 9.9f, 69.f },
    { Solid::BOX, 0.f, 4.f, 83.f, 7.f, 14.f, 30.f },
    { Solid::BOX, 0.f, 1.f, 109.f, 5.f, 8.f, 16.6f },
    { Solid::BOX, 0.f, 3.f, 111.4f, 19.f, 2.6f, 8.4f },
    { Solid::CYLINDER, 0.f, -13.f, 0.f, 1.1f, 107.5f },
    { Solid::BOX, 0.f, -5.f, 86.6f, 6.f, 19.f, 3.f },
    { Solid::CYLINDER, -52.f, -6.f, 0.f, 5.7f, 2.f },
    { Solid::CYLINDER, -52.f, -6.f, 0.f, 1.5f, 96.8f },
    { Solid::BOX, -52.f, -3.5f, 94.2f, 2.4f, 6.6f, 2.6f },
};
inline const Solid chimes_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 13.3f, 1.7f },
    { Solid::BOX, -12.2f, 0.f, 0.f, 1.8f, 1.8f, 94.f },
    { Solid::BOX, -4.8f, 0.f, 89.f, 16.4f, 1.8f, 5.2f },
    { Solid::CYLINDER, 0.f, 0.f, 1.7f, 12.5f, 9.f },
    { Solid::CYLINDER, 0.f, 0.f, 10.7f, 10.f, 80.f },
};
inline const Solid choristers_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 23.f, 96.f, 20.f },
    { Solid::BOX, 0.f, 0.f, 20.f, 14.f, 94.f, 43.f },
    { Solid::BOX, 0.f, -23.f, 63.f, 14.f, 46.f, 14.f },
};
inline const Solid clarinet_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 11.4f, 1.8f },
    { Solid::CYLINDER, 9.6f, 0.f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 9.13f, 2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 7.77f, 5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 5.64f, 7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 2.97f, 9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 0.f, 9.6f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -2.97f, 9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -5.64f, 7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -7.77f, 5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -9.13f, 2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -9.6f, 0.f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -9.13f, -2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -7.77f, -5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -5.64f, -7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, -2.97f, -9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 0.f, -9.6f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 2.97f, -9.13f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 5.64f, -7.77f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 7.77f, -5.64f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 9.13f, -2.97f, 1.8f, 1.5f, 61.f },
    { Solid::CYLINDER, 0.f, 0.f, 1.8f, 4.f, 12.f },
    { Solid::CYLINDER, 0.f, 0.f, 13.8f, 3.1f, 55.f },
    { Solid::CYLINDER, 6.4f, 4.6f, 1.8f, 1.f, 65.f },
    { Solid::CYLINDER, -6.4f, 4.6f, 1.8f, 1.f, 65.f },
    { Solid::CYLINDER, 4.6f, -4.8f, 1.8f, 1.f, 65.f },
    { Solid::BOX, 3.4f, 2.f, 34.f, 8.f, 8.f, 14.f },
    { Solid::BOX, -3.4f, 2.f, 21.f, 10.f, 8.f, 16.6f },
    { Solid::BOX, 0.f, -4.f, 44.f, 8.f, 5.f, 5.f },
    { Solid::BOX, 0.f, -3.4f, 63.f, 15.f, 18.f, 5.f },
    { Solid::CYLINDER, -12.2f, 0.f, 0.f, 1.1f, 70.f },
    { Solid::CYLINDER, -12.2f, 0.f, 68.f, 2.8f, 2.4f },
    { Solid::BOX, -10.2f, 0.f, 64.f, 6.f, 1.8f, 4.f },
    { Solid::CYLINDER, 0.f, -11.6f, 0.f, 1.1f, 88.6f },
    { Solid::BOX, 0.f, -7.4f, 85.f, 1.8f, 10.f, 2.4f },
    { Solid::BOX, 0.f, 0.f, 68.f, 8.6f, 8.6f, 17.f },
};
inline const Solid clavinet_parts[] = {
    { Solid::BOX, 0.f, 0.f, 60.f, 39.f, 120.f, 6.4f },
    { Solid::BOX, -11.8f, 0.f, 66.4f, 13.6f, 84.f, 7.4f },
    { Solid::BOX, 0.f, 0.f, 66.4f, 9.6f, 84.f, 5.6f },
    { Solid::BOX, 7.f, 0.f, 66.4f, 23.f, 118.f, 4.4f },
    { Solid::BOX, -7.5f, -50.6f, 66.4f, 24.f, 18.4f, 10.4f },
    { Solid::BOX, -7.5f, 50.6f, 66.4f, 24.f, 18.4f, 10.4f },
    { Solid::BOX, 18.9f, 0.f, 66.4f, 1.4f, 120.f, 8.4f },
    { Solid::BOX, -9.f, 45.2f, 74.6f, 5.f, 1.8f, 4.f },
    { Solid::CYLINDER, -15.2f, -56.f, 0.f, 3.6f, 60.f },
    { Solid::CYLINDER, -15.2f, 56.f, 0.f, 3.6f, 60.f },
    { Solid::CYLINDER, 15.2f, -56.f, 0.f, 3.6f, 60.f },
    { Solid::CYLINDER, 15.2f, 56.f, 0.f, 3.6f, 60.f },
};
inline const Solid cog_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 0.01f, 0.01f, 0.01f },
};
inline const Solid comb_parts[] = {
    { Solid::BOX, 4.8f, 0.f, 0.f, 8.6f, 17.f, 8.6f },
    { Solid::BOX, 1.6f, 0.f, 7.f, 5.4f, 13.f, 6.5f },
};
inline const Solid fan_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 10.8f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.f, 16.f },
    { Solid::CYLINDER, 0.f, 0.f, 11.4f, 16.7f, 31.1f },
};
inline const Solid fingers_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 90.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 92.f },
    { Solid::BOX, 2.6f, 0.f, 94.6f, 7.4f, 20.8f, 10.4f },
};
inline const Solid flywheel_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 5.f, 20.f },
    { Solid::BOX, -10.4f, 1.8f, 0.f, 4.f, 4.8f, 17.f },
    { Solid::BOX, -15.f, 1.5f, 12.f, 12.8f, 2.f, 5.f },
    { Solid::BOX, 9.7f, 0.f, 5.8f, 2.4f, 3.f, 3.6f },
};
inline const Solid foot_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 36.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 40.f },
    { Solid::BOX, 3.f, -1.6f, 40.f, 9.f, 5.6f, 8.6f },
    { Solid::BOX, 21.f, 0.f, 0.f, 24.f, 8.f, 1.6f },
    { Solid::BOX, 29.f, 0.f, 1.6f, 5.f, 3.f, 10.f },
    { Solid::BOX, 27.6f, 5.7f, 0.f, 8.6f, 1.2f, 13.f },
    { Solid::BOX, 27.6f, -5.7f, 0.f, 8.6f, 1.2f, 13.f },
};
inline const Solid geneva_parts[] = {
    { Solid::BOX, 15.f, 0.f, 0.f, 24.f, 50.f, 30.f },
    { Solid::BOX, 1.5f, 0.f, 12.f, 26.f, 4.f, 18.f },
    { Solid::BOX, -0.8f, 14.5f, 8.f, 15.f, 4.4f, 8.f, 50.f },
};
inline const Solid giant_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 24.f, 21.f },
    { Solid::CYLINDER, 0.f, 0.f, 21.f, 27.5f, 46.f },
    { Solid::BOX, -8.f, -23.5f, 46.f, 14.f, 10.f, 43.f },
    { Solid::BOX, -8.f, 23.5f, 46.f, 14.f, 10.f, 43.f },
    { Solid::CYLINDER, 0.f, 0.f, 67.f, 21.f, 41.f },
    { Solid::BOX, 18.f, 0.f, 72.f, 14.f, 30.f, 30.f },
    { Solid::CYLINDER, 0.f, 0.f, 108.f, 10.f, 6.f },
};
inline const Solid glasswheel_parts[] = {
    { Solid::CYLINDER, 0.f, -4.f, 16.f, 2.f, 113.f },
    { Solid::BOX, 0.f, -2.f, 105.f, 46.f, 11.f, 46.f },
};
inline const Solid gong_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 29.6f, 62.6f, 38.f },
    { Solid::BOX, 0.f, -33.f, 0.f, 26.f, 2.4f, 1.8f },
    { Solid::BOX, 0.f, 33.f, 0.f, 26.f, 2.4f, 1.8f },
    { Solid::BOX, 0.f, -33.f, 0.f, 3.6f, 2.2f, 102.f },
    { Solid::BOX, 0.f, 33.f, 0.f, 3.6f, 2.2f, 102.f },
    { Solid::BOX, 3.6f, 0.f, 38.f, 19.6f, 60.f, 62.f },
    { Solid::BOX, 0.f, -36.6f, 92.f, 13.f, 5.f, 12.f },
    { Solid::CYLINDER, 0.f, 33.f, 102.f, 2.6f, 3.2f },
};
inline const Solid guitar_parts[] = {
    { Solid::BOX, 0.f, -2.f, 0.f, 30.f, 20.f, 8.4f },
    { Solid::CYLINDER, 0.f, -10.f, 0.f, 1.6f, 94.2f },
    { Solid::BOX, 0.f, -6.f, 88.f, 2.4f, 9.6f, 3.4f },
    { Solid::BOX, 0.f, 0.f, 6.6f, 38.f, 10.f, 24.4f },
    { Solid::BOX, 0.f, 0.f, 31.f, 28.f, 10.f, 8.f },
    { Solid::BOX, 0.f, 0.f, 39.f, 29.f, 10.f, 17.6f },
    { Solid::BOX, 0.f, 7.f, 21.f, 17.6f, 4.6f, 36.f },
    { Solid::BOX, 0.f, 3.2f, 52.6f, 14.6f, 12.2f, 38.f },
    { Solid::BOX, 0.f, 1.8f, 90.4f, 15.f, 8.f, 17.f },
};
inline const Solid harp_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 17.6f, 63.4f, 9.f },
    { Solid::BOX, 0.9f, 0.f, 0.f, 20.2f, 24.f, 12.8f },
    { Solid::BOX, 0.f, -21.4f, 0.f, 19.2f, 4.f, 12.8f },
    { Solid::BOX, 0.f, 27.4f, 0.f, 18.f, 5.6f, 14.2f },
    { Solid::CYLINDER, 9.3f, -26.f, 0.f, 1.8f, 8.6f },
};
inline const Solid in_parts[] = {
    { Solid::BOX, 0.05f, 0.f, 0.f, 13.1f, 12.1f, 20.1f },
};
inline const Solid kaleidoscope_parts[] = {
    { Solid::BOX, 0.f, 0.f, 13.f, 21.f, 36.f, 25.f },
};
inline const Solid kettle_parts[] = {
    { Solid::BOX, -3.f, 0.f, 0.f, 23.f, 20.f, 8.f },
    { Solid::CYLINDER, -3.f, 0.f, 6.f, 13.f, 20.f },
    { Solid::BOX, 12.f, 0.f, 11.f, 15.f, 12.f, 18.f },
    { Solid::BOX, -3.f, 0.f, 26.f, 5.f, 22.f, 13.f },
};
inline const Solid kick_parts[] = {
    { Solid::BOX, 0.f, 0.f, 21.6f, 57.4f, 47.4f, 13.6f, 0.f, 0.f },
    { Solid::BOX, 0.f, 0.f, 11.13f, 57.4f, 47.4f, 13.6f, 0.f, 22.5f },
    { Solid::BOX, 0.f, 0.f, 3.3f, 57.4f, 47.4f, 13.6f, 0.f, 45.f },
    { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 67.5f },
    { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 90.f },
    { Solid::BOX, 0.f, 0.f, 0.f, 57.4f, 47.4f, 13.6f, 0.f, 112.5f },
    { Solid::BOX, 0.f, 0.f, 3.3f, 57.4f, 47.4f, 13.6f, 0.f, 135.f },
    { Solid::BOX, 0.f, 0.f, 11.13f, 57.4f, 47.4f, 13.6f, 0.f, 157.5f },
    { Solid::BOX, -28.f, -12.f, 0.f, 7.f, 11.f, 30.f },
    { Solid::BOX, 28.f, -12.f, 0.f, 7.f, 11.f, 30.f },
    { Solid::BOX, 3.f, 24.f, 0.f, 12.6f, 9.f, 8.f },
    { Solid::BOX, 2.f, -28.f, 0.f, 27.f, 15.f, 13.f },
    { Solid::BOX, 3.f, 26.f, 0.f, 5.6f, 13.f, 33.f },
};
inline const Solid lens_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 26.f, 14.f, 4.f },
    { Solid::BOX, 0.f, 0.f, 4.f, 35.f, 7.f, 36.f },
};
inline const Solid mainspring_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 5.1f, 21.f },
};
inline const Solid mallets_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 2.f, 126.f },
    { Solid::BOX, 4.2f, 0.f, 6.f, 12.6f, 19.f, 35.f },
    { Solid::BOX, 2.2f, 0.f, 41.f, 7.f, 24.6f, 93.f },
};
inline const Solid marbles_parts[] = {
    { Solid::BOX, 15.6f, 0.f, 0.f, 26.6f, 13.f, 4.2f },
    { Solid::BOX, 7.f, 0.f, 4.f, 9.f, 12.f, 14.f },
    { Solid::BOX, 15.5f, 0.f, 4.f, 10.f, 12.4f, 8.f },
    { Solid::BOX, 3.2f, 0.f, 0.f, 4.6f, 8.6f, 28.f },
    { Solid::BOX, 9.5f, 0.f, 16.f, 8.5f, 8.6f, 7.5f },
    { Solid::BOX, 18.8f, 0.f, 11.f, 10.6f, 8.6f, 9.f },
};
inline const Solid marimba_parts[] = {
    { Solid::BOX, 0.f, -1.f, 81.8f, 120.f, 72.f, 6.8f },
    { Solid::BOX, 0.f, -1.f, 19.f, 120.f, 40.4f, 66.2f },
    { Solid::BOX, -62.5f, 0.f, 0.f, 4.8f, 40.6f, 84.6f },
    { Solid::BOX, 62.5f, 0.f, 0.f, 4.8f, 40.6f, 84.6f },
    { Solid::BOX, 0.f, -1.f, 76.f, 128.f, 59.f, 9.4f },
    { Solid::BOX, 0.f, 0.f, 11.f, 122.f, 2.6f, 6.f },
    { Solid::BOX, 0.f, 37.f, 92.5f, 141.f, 2.6f, 3.f },
    { Solid::BOX, -69.f, 25.5f, 78.4f, 3.f, 25.f, 16.6f },
    { Solid::BOX, 69.f, 25.5f, 78.4f, 3.f, 25.f, 16.6f },
    { Solid::BOX, -65.8f, 14.f, 78.4f, 8.6f, 3.4f, 3.4f },
    { Solid::BOX, 65.8f, 14.f, 78.4f, 8.6f, 3.4f, 3.4f },
    { Solid::BOX, 64.f, 37.f, 93.f, 4.f, 4.f, 4.f },
    { Solid::BOX, -65.6f, 20.4f, 43.f, 3.8f, 2.8f, 45.f },
    { Solid::BOX, -65.6f, -1.f, 75.f, 3.8f, 46.f, 12.4f },
};
inline const Solid mirror_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 46.f, 12.f, 3.f },
    { Solid::BOX, 0.f, 0.f, 3.f, 46.f, 12.f, 36.f },
};
inline const Solid monitor_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 52.f, 38.f, 43.f },
};
inline const Solid needleplate_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 8.8f, 10.6f },
};
inline const Solid out_parts[] = {
    { Solid::BOX, -0.3f, 0.f, 0.f, 9.8f, 6.5f, 5.8f },
};
inline const Solid pane_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 46.f, 12.f, 3.f },
    { Solid::BOX, 0.f, 0.f, 3.f, 44.f, 3.f, 36.f },
};
inline const Solid paper_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.f, 2.f },
    { Solid::CYLINDER, 1.6f, -14.6f, 2.f, 1.f, 104.f },
    { Solid::CYLINDER, 1.6f, 14.6f, 2.f, 1.f, 104.f },
    { Solid::BOX, 0.f, 0.f, 74.f, 2.4f, 32.f, 28.f },
    { Solid::CYLINDER, 0.f, 0.f, 102.f, 1.3f, 4.6f },
    { Solid::BOX, -1.f, 15.f, 93.4f, 8.f, 1.8f, 2.4f },
};
inline const Solid pegwheel_parts[] = {
    { Solid::CYLINDER, 8.2f, 0.f, 0.f, 7.4f, 14.f },
    { Solid::BOX, 17.4f, 0.f, 0.f, 2.4f, 4.f, 13.f },
    { Solid::BOX, 4.4f, 0.f, 7.5f, 26.4f, 1.f, 5.5f },
};
inline const Solid pendulum_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 38.f, 12.f, 2.f },
    { Solid::BOX, 0.f, -4.6f, 1.6f, 5.f, 2.f, 41.f },
    { Solid::BOX, -14.f, 0.f, 1.6f, 10.f, 10.f, 14.f },
    { Solid::BOX, 14.f, 0.f, 1.6f, 10.f, 10.f, 14.f },
    { Solid::BOX, 0.f, -2.f, 29.8f, 2.2f, 6.f, 2.4f },
    { Solid::BOX, 0.f, 0.f, 30.f, 7.6f, 2.8f, 11.6f },
    { Solid::BOX, 0.f, 1.f, 6.f, 22.f, 3.4f, 7.f },
};
inline const Solid piano_parts[] = {
    { Solid::BOX, -127.5f, 0.f, 61.8f, 19.f, 156.f, 13.6f },
    { Solid::BOX, -126.f, -70.3f, 61.8f, 22.5f, 16.f, 19.4f },
    { Solid::BOX, -126.f, 70.3f, 61.8f, 22.5f, 16.f, 19.4f },
    { Solid::BOX, -110.f, 0.f, 61.8f, 16.f, 156.f, 29.7f },
    { Solid::BOX, -106.6f, 0.f, 91.f, 12.f, 146.f, 6.f },
    { Solid::BOX, -81.5f, -3.1f, 61.8f, 43.4f, 143.9f, 30.3f },
    { Solid::BOX, -52.f, -8.5f, 61.8f, 16.4f, 132.9f, 30.3f },
    { Solid::BOX, -37.f, -14.2f, 61.8f, 14.4f, 121.7f, 30.3f },
    { Solid::BOX, -22.f, -20.f, 61.8f, 16.4f, 110.1f, 30.3f },
    { Solid::BOX, -4.f, -24.6f, 61.8f, 20.4f, 100.9f, 30.3f },
    { Solid::BOX, 18.f, -27.9f, 61.8f, 24.4f, 94.2f, 30.3f },
    { Solid::BOX, 43.f, -30.6f, 61.8f, 26.4f, 88.9f, 30.3f },
    { Solid::BOX, 70.f, -33.3f, 61.8f, 28.4f, 83.1f, 30.3f },
    { Solid::BOX, 94.f, -33.9f, 61.8f, 20.4f, 74.3f, 30.3f },
    { Solid::BOX, 108.5f, -33.6f, 61.8f, 9.4f, 67.2f, 30.3f },
    { Solid::BOX, 116.5f, -32.8f, 61.8f, 7.4f, 58.8f, 30.3f },
    { Solid::BOX, 123.f, -32.2f, 61.8f, 6.4f, 48.2f, 30.3f },
    { Solid::BOX, 128.5f, -33.2f, 61.8f, 5.4f, 31.4f, 30.3f },
    { Solid::BOX, -21.f, -73.f, 61.8f, 191.6f, 10.6f, 38.8f },
    { Solid::BOX, 78.9f, -72.9f, 61.8f, 11.6f, 10.6f, 38.8f, 1.1f },
    { Solid::BOX, 87.5f, -72.4f, 61.8f, 9.6f, 10.6f, 38.8f, 5.7f },
    { Solid::BOX, 95.f, -71.3f, 61.8f, 9.8f, 10.6f, 38.8f, 11.3f },
    { Solid::BOX, 101.9f, -69.5f, 61.8f, 9.f, 10.6f, 38.8f, 18.9f },
    { Solid::BOX, 108.4f, -66.8f, 61.8f, 9.3f, 10.6f, 38.8f, 25.2f },
    { Solid::BOX, 114.5f, -63.1f, 61.8f, 10.4f, 10.6f, 38.8f, 37.1f },
    { Solid::BOX, 120.4f, -57.8f, 61.8f, 10.2f, 10.6f, 38.8f, 45.5f },
    { Solid::BOX, 125.3f, -51.7f, 61.8f, 11.f, 10.6f, 38.8f, 58.f },
    { Solid::BOX, 129.1f, -43.7f, 61.8f, 12.f, 10.6f, 38.8f, 69.8f },
    { Solid::BOX, 131.1f, -34.8f, 61.8f, 12.1f, 10.6f, 38.8f, 84.6f },
    { Solid::BOX, 131.3f, -26.4f, 61.8f, 9.6f, 10.6f, 38.8f, 94.3f },
    { Solid::BOX, 130.f, -19.8f, 61.8f, 9.4f, 10.6f, 38.8f, 108.f },
    { Solid::BOX, 126.3f, -13.3f, 61.8f, 12.5f, 10.6f, 38.8f, 127.2f },
    { Solid::BOX, 120.4f, -7.1f, 61.8f, 10.5f, 10.6f, 38.8f, 141.7f },
    { Solid::BOX, 113.3f, -2.7f, 61.8f, 11.6f, 10.6f, 38.8f, 154.2f },
    { Solid::BOX, 104.f, 0.9f, 61.8f, 13.1f, 10.6f, 38.8f, 162.4f },
    { Solid::BOX, 91.8f, 4.3f, 61.8f, 16.f, 10.6f, 38.8f, 166.5f },
    { Solid::BOX, 77.f, 7.6f, 61.8f, 18.f, 10.6f, 38.8f, 168.f },
    { Solid::BOX, 60.1f, 11.f, 61.8f, 19.9f, 10.6f, 38.8f, 169.1f },
    { Solid::BOX, 43.f, 14.3f, 61.8f, 17.9f, 10.6f, 38.8f, 168.7f },
    { Solid::BOX, 26.8f, 17.9f, 61.8f, 18.1f, 10.6f, 38.8f, 166.5f },
    { Solid::BOX, 11.6f, 22.f, 61.8f, 16.2f, 10.6f, 38.8f, 163.4f },
    { Solid::BOX, -2.4f, 26.9f, 61.8f, 15.7f, 10.6f, 38.8f, 157.7f },
    { Solid::BOX, -15.f, 33.1f, 61.8f, 14.3f, 10.6f, 38.8f, 149.7f },
    { Solid::BOX, -26.f, 40.3f, 61.8f, 14.f, 10.6f, 38.8f, 143.5f },
    { Solid::BOX, -36.1f, 48.2f, 61.8f, 14.5f, 10.6f, 38.8f, 141.f },
    { Solid::BOX, -46.1f, 56.1f, 61.8f, 14.3f, 10.6f, 38.8f, 142.1f },
    { Solid::BOX, -55.8f, 63.1f, 61.8f, 13.6f, 10.6f, 38.8f, 146.1f },
    { Solid::BOX, -65.1f, 68.5f, 61.8f, 12.7f, 10.6f, 38.8f, 154.6f },
    { Solid::BOX, -74.6f, 71.7f, 61.8f, 12.9f, 10.6f, 38.8f, 167.6f },
    { Solid::BOX, -97.5f, 72.9f, 61.8f, 38.6f, 10.6f, 38.8f, 179.7f },
    { Solid::CYLINDER, -114.f, -67.4f, 0.f, 6.8f, 11.f },
    { Solid::BOX, -114.f, -67.4f, 8.f, 13.6f, 13.6f, 54.f },
    { Solid::CYLINDER, -114.f, 67.4f, 0.f, 6.8f, 11.f },
    { Solid::BOX, -114.f, 67.4f, 8.f, 13.6f, 13.6f, 54.f },
    { Solid::CYLINDER, 99.f, -26.f, 0.f, 6.8f, 11.f },
    { Solid::BOX, 99.f, -26.f, 8.f, 13.6f, 13.6f, 54.f },
    { Solid::BOX, -98.f, 0.f, 3.2f, 16.f, 39.f, 59.f },
    { Solid::BOX, -70.f, 0.f, 9.f, 46.f, 30.f, 53.f },
    { Solid::BOX, -110.f, 0.f, 3.f, 14.5f, 18.f, 7.f },
};
inline const Solid picks_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 42.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 42.f },
    { Solid::BOX, 2.f, 0.f, 44.f, 6.f, 6.f, 7.f },
};
inline const Solid pipes_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 13.2f, 1.8f },
    { Solid::BOX, -11.4f, 0.f, 0.f, 1.6f, 2.2f, 45.f },
    { Solid::CYLINDER, 0.f, 0.f, 1.8f, 9.4f, 146.f },
    { Solid::CYLINDER, 10.3f, 0.f, 1.7f, 1.7f, 1.8f },
};
inline const Solid plate_parts[] = {
    { Solid::BOX, 0.f, 0.f, 14.f, 0.1f, 150.f, 90.f },
    { Solid::BOX, 0.f, -76.f, 14.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, 0.f, 76.f, 14.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, 0.f, -76.f, 102.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, 0.f, 76.f, 102.3f, 1.4f, 4.f, 1.4f },
    { Solid::BOX, -1.8f, 0.f, 25.5f, 3.5f, 138.f, 67.f },
    { Solid::BOX, -3.3f, 0.f, 28.f, 2.5f, 160.f, 2.f },
    { Solid::BOX, -3.3f, 0.f, 88.f, 2.5f, 160.f, 2.f },
    { Solid::BOX, 2.9f, 0.f, 75.4f, 3.8f, 154.f, 5.f },
    { Solid::BOX, 2.9f, 0.f, 55.6f, 3.8f, 154.f, 5.f },
    { Solid::BOX, 2.9f, 0.f, 36.7f, 3.8f, 154.f, 5.f },
    { Solid::BOX, 3.4f, 0.f, 16.4f, 1.5f, 154.f, 1.2f },
    { Solid::BOX, 0.f, -80.f, 0.f, 6.f, 6.f, 114.f },
    { Solid::BOX, 0.f, 80.f, 0.f, 6.f, 6.f, 114.f },
    { Solid::BOX, 0.f, 0.f, 108.f, 6.f, 154.f, 6.f },
    { Solid::BOX, 0.f, -80.f, 0.f, 38.f, 6.f, 4.f },
    { Solid::BOX, 0.f, 80.f, 0.f, 38.f, 6.f, 4.f },
};
inline const Solid prism_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 40.f, 16.f, 3.f },
    { Solid::BOX, 0.f, 0.f, 3.f, 36.f, 14.f, 33.f },
};
inline const Solid quills_parts[] = {
    { Solid::CYLINDER, -14.f, 0.f, 0.f, 13.2f, 8.6f },
    { Solid::BOX, 8.f, 0.f, 0.f, 44.f, 9.f, 9.f },
    { Solid::BOX, 28.6f, 0.f, 0.f, 2.6f, 10.f, 25.f },
    { Solid::BOX, -3.f, 0.f, 8.f, 62.f, 3.f, 14.f },
    { Solid::BOX, -8.f, 0.f, 8.f, 21.f, 10.8f, 14.f },
    { Solid::CYLINDER, 28.6f, 0.f, 25.f, 2.6f, 3.4f },
    { Solid::CYLINDER, -31.5f, 0.f, 0.f, 4.4f, 20.f },
};
inline const Solid rack_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 48.f, 56.f, 90.f },
};
inline const Solid robot_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 35.f, 58.f, 48.f },
    { Solid::BOX, 0.f, 0.f, 48.f, 23.f, 30.f, 58.f },
    { Solid::BOX, 3.f, 0.f, 100.f, 14.f, 104.f, 10.f },
    { Solid::BOX, 6.f, 0.f, 110.f, 22.f, 19.f, 28.f },
    { Solid::BOX, 23.f, -20.f, 74.f, 30.f, 19.f, 24.f },
    { Solid::BOX, 23.f, 20.f, 74.f, 30.f, 19.f, 24.f },
};
inline const Solid saxophone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 50.f, 28.f, 1.8f },
    { Solid::CYLINDER, 5.2f, -5.f, 1.8f, 1.4f, 33.f },
    { Solid::CYLINDER, -8.4f, 5.6f, 1.8f, 1.4f, 88.f },
    { Solid::CYLINDER, -23.5f, -6.f, 1.8f, 1.f, 108.f },
    { Solid::CYLINDER, 22.f, -7.f, 1.8f, 1.f, 82.f },
    { Solid::BOX, 5.2f, 0.f, 34.f, 15.f, 8.4f, 8.f },
    { Solid::BOX, 2.6f, -4.f, 32.f, 7.f, 6.f, 50.f },
    { Solid::CYLINDER, 0.f, 0.f, 42.f, 3.6f, 50.f },
    { Solid::CYLINDER, 10.6f, 0.f, 39.f, 4.8f, 18.f },
    { Solid::CYLINDER, 13.4f, 0.f, 55.f, 6.4f, 13.f },
    { Solid::BOX, -8.6f, 0.f, 90.f, 21.f, 3.8f, 10.f },
    { Solid::BOX, -4.2f, 3.f, 41.f, 2.8f, 2.4f, 47.f },
    { Solid::BOX, 18.f, -2.6f, 76.f, 8.f, 6.4f, 6.f },
    { Solid::BOX, 22.f, -7.f, 81.5f, 4.6f, 4.6f, 2.4f },
    { Solid::BOX, -23.4f, 0.f, 90.f, 6.4f, 6.4f, 21.f },
};
inline const Solid scope_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 62.f, 42.f, 42.f },
};
inline const Solid screen_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.f, 1.6f },
    { Solid::CYLINDER, 0.f, 0.f, 1.6f, 1.6f, 18.f },
    { Solid::BOX, 0.f, 0.5f, 19.6f, 48.f, 19.5f, 29.f },
};
inline const Solid singer_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 14.f, 6.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 7.f, 36.f },
    { Solid::BOX, -5.f, 0.f, 42.f, 16.f, 5.f, 31.f },
    { Solid::BOX, 1.f, 0.f, 53.f, 24.f, 32.f, 31.f },
};
inline const Solid singwheel_parts[] = {
    { Solid::BOX, 4.2f, 0.f, 0.f, 8.4f, 17.f, 15.f },
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 1.8f, 15.f },
};
inline const Solid slide_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 104.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 176.f },
    { Solid::BOX, 0.f, 0.f, 116.f, 5.f, 5.f, 3.f },
    { Solid::BOX, 2.f, 0.f, 177.f, 5.f, 5.f, 7.f },
};
inline const Solid snare_parts[] = {
    { Solid::CYLINDER, 0.f, -1.f, 0.f, 21.3f, 60.f },
    { Solid::CYLINDER, 0.f, 0.f, 57.4f, 19.6f, 17.8f },
    { Solid::BOX, -14.f, 14.f, 59.f, 4.4f, 4.4f, 9.f },
    { Solid::CYLINDER, -34.f, 21.f, 0.f, 7.f, 2.6f },
    { Solid::CYLINDER, -34.f, 21.f, 0.f, 1.5f, 86.f },
    { Solid::CYLINDER, 34.f, 21.f, 0.f, 7.f, 2.6f },
    { Solid::CYLINDER, 34.f, 21.f, 0.f, 1.5f, 86.f },
};
inline const Solid springdrum_parts[] = {
    { Solid::BOX, -11.9f, 0.f, 0.f, 12.6f, 18.6f, 19.6f },
    { Solid::BOX, 5.6f, 0.f, 7.f, 23.f, 5.f, 6.f },
    { Solid::BOX, 20.5f, 0.f, 0.f, 7.6f, 8.4f, 14.f },
    { Solid::CYLINDER, 5.f, 7.5f, 0.f, 2.2f, 13.f },
};
inline const Solid stepgears_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.2f, 1.6f },
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 7.6f, 17.f },
    { Solid::CYLINDER, 9.f, 0.f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, 4.5f, 7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, -4.5f, 7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, -9.f, 0.f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, -4.5f, -7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, 4.5f, -7.794f, 0.f, 3.3f, 17.f },
    { Solid::CYLINDER, 0.f, 0.f, 17.f, 11.8f, 12.f },
    { Solid::CYLINDER, 9.f, 0.f, 17.f, 3.4f, 12.f },
    { Solid::CYLINDER, 4.5f, 7.794f, 17.f, 4.8f, 12.f },
    { Solid::CYLINDER, -4.5f, 7.794f, 17.f, 5.7f, 12.f },
    { Solid::CYLINDER, -9.f, 0.f, 17.f, 6.3f, 12.f },
    { Solid::CYLINDER, -4.5f, -7.794f, 17.f, 6.8f, 12.f },
    { Solid::CYLINDER, 4.5f, -7.794f, 17.f, 7.6f, 12.f },
};
inline const Solid sticks_parts[] = {
    { Solid::BOX, 0.f, -4.4f, 5.4f, 4.f, 5.f, 4.f },
    { Solid::BOX, 1.f, -2.6f, 6.f, 9.f, 4.6f, 80.f },
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 86.f },
    { Solid::BOX, 2.6f, 0.f, 84.f, 8.f, 24.f, 11.f },
};
inline const Solid synth_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 60.f, 38.f, 14.f },
};
inline const Solid tape_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 10.9f, 14.1f, 7.9f },
};
inline const Solid the_drop_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 38.2f, 36.2f, 3.f },
    { Solid::BOX, -46.7f, -0.9f, 3.f, 53.4f, 149.f, 840.f },
    { Solid::BOX, -14.f, -1.2f, 3.f, 12.f, 148.4f, 840.f },
    { Solid::BOX, -2.f, -3.1f, 3.f, 12.f, 144.6f, 840.f },
    { Solid::BOX, 10.f, -10.7f, 3.f, 12.f, 129.4f, 840.f },
    { Solid::BOX, 22.f, -19.7f, 3.f, 12.f, 111.4f, 840.f },
    { Solid::BOX, 36.f, -26.1f, 3.f, 16.f, 98.6f, 840.f },
    { Solid::BOX, 52.f, -30.9f, 3.f, 16.f, 84.2f, 840.f },
    { Solid::BOX, 67.25f, -35.75f, 3.f, 14.5f, 69.5f, 840.f },
};
inline const Solid tongues_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 0.f, 9.f, 2.f },
    { Solid::CYLINDER, 0.f, 0.f, 2.f, 14.f, 6.4f },
    { Solid::CYLINDER, 0.f, 0.f, 8.f, 10.2f, 2.8f },
    { Solid::CYLINDER, 0.f, 0.f, 9.f, 1.8f, 5.f },
};
inline const Solid trombone_parts[] = {
    { Solid::BOX, 7.5f, 0.f, 0.f, 67.f, 35.6f, 1.8f },
    { Solid::BOX, 7.5f, 17.f, 1.8f, 66.f, 0.9f, 140.4f },
    { Solid::BOX, 7.5f, -17.6f, 1.8f, 66.f, 2.f, 178.f },
    { Solid::BOX, -25.f, 0.f, 1.8f, 0.9f, 34.f, 140.4f },
    { Solid::BOX, 40.f, 0.f, 1.8f, 0.9f, 34.f, 140.4f },
    { Solid::BOX, -1.8f, 0.f, 140.6f, 3.4f, 36.f, 3.4f },
    { Solid::BOX, -1.8f, 12.7f, 137.6f, 4.f, 4.6f, 6.f },
    { Solid::CYLINDER, 7.f, 0.f, 113.6f, 11.6f, 3.6f },
    { Solid::CYLINDER, 7.f, 0.f, 117.2f, 6.6f, 3.4f },
    { Solid::CYLINDER, 7.f, 0.f, 120.6f, 4.4f, 6.f },
    { Solid::CYLINDER, 7.f, 0.f, 126.6f, 2.6f, 43.f },
    { Solid::CYLINDER, -16.f, 0.f, 64.f, 1.3f, 78.f },
    { Solid::CYLINDER, -7.f, 0.f, 64.f, 1.3f, 106.f },
    { Solid::BOX, -11.5f, 0.f, 58.6f, 11.6f, 3.4f, 9.f },
    { Solid::BOX, -11.5f, 0.f, 121.6f, 12.f, 7.f, 5.f },
    { Solid::BOX, -11.5f, 0.f, 132.6f, 11.6f, 3.4f, 7.f },
    { Solid::BOX, 0.f, 0.f, 154.f, 16.f, 2.8f, 24.f },
    { Solid::BOX, -4.6f, -2.2f, 157.f, 5.2f, 5.4f, 6.f },
    { Solid::BOX, -16.f, 0.f, 140.6f, 9.4f, 9.4f, 21.4f },
    { Solid::BOX, -14.5f, -6.6f, 160.f, 6.f, 16.f, 10.8f },
    { Solid::CYLINDER, -11.5f, -13.2f, 1.6f, 1.4f, 175.f },
    { Solid::BOX, -9.f, -6.6f, 148.8f, 6.4f, 14.6f, 2.4f },
    { Solid::BOX, -9.f, -6.6f, 162.8f, 6.4f, 14.6f, 2.4f },
    { Solid::BOX, -11.5f, -6.6f, 122.f, 4.f, 14.6f, 4.f },
    { Solid::BOX, 18.f, -14.f, 153.f, 21.f, 6.f, 21.f },
    { Solid::BOX, 38.8f, 13.f, 149.f, 8.8f, 6.f, 5.6f },
    { Solid::CYLINDER, 41.6f, 13.f, 0.f, 1.1f, 147.f },
    { Solid::BOX, 36.f, -1.f, 150.f, 1.2f, 29.f, 2.f },
};
inline const Solid tuner_parts[] = {
    { Solid::CYLINDER, 0.f, 0.f, 6.f, 1.8f, 120.f },
    { Solid::BOX, 0.f, -11.f, 5.4f, 4.f, 13.6f, 4.f },
    { Solid::BOX, -3.f, -16.4f, 6.f, 8.6f, 2.8f, 124.f },
    { Solid::BOX, -4.2f, 0.f, 36.f, 12.4f, 32.f, 94.f },
};
inline const Solid vibraphone_parts[] = {
    { Solid::BOX, 0.f, 0.f, 66.f, 37.5f, 38.f, 14.2f },
    { Solid::BOX, 0.f, 0.f, 5.f, 6.4f, 34.f, 61.f },
    { Solid::BOX, 0.f, 19.6f, 66.f, 6.f, 4.f, 7.f },
    { Solid::BOX, -17.2f, 0.f, 0.f, 2.f, 30.f, 66.f },
    { Solid::BOX, 17.2f, 0.f, 0.f, 2.f, 30.f, 66.f },
    { Solid::CYLINDER, 21.6f, 0.f, 60.f, 2.8f, 14.f },
};
inline const Solid videosynth_parts[] = {
    { Solid::BOX, 0.f, 0.f, 0.f, 56.f, 34.f, 11.f },
};
constexpr int KINDS = 71;
inline const Kind KIND[KINDS] = {
    { "airbed", dials::airbed::LIST, 13, 62.f, 96.f, 38.f, 3800.f, 0, 1,
      airbed_parts, 10, []() -> Thing* { return new Airbed(); } },
    { "anvil", dials::anvil::LIST, 9, 19.f, 19.f, 178.f, 30000.f, 0, 1,
      anvil_parts, 4, []() -> Thing* { return new Anvil(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "automaton", dials::automaton::LIST, 12, 56.f, 37.f, 198.f, 38000.f, 0, 1,
      automaton_parts, 5, []() -> Thing* { return new Automaton(); }, { 3.6f, 16.f, 32.f, -1, 0u, false, true, 9.2f }, { true, { 19.f, 0.f, 169.f }, { 0.85749f, 0.5145f, 0.f }, 4.f, 70.f } },
    { "axe", dials::axe::LIST, 9, 27.f, 19.f, 132.f, 9000.f, 0, 1,
      axe_parts, 4, []() -> Thing* { return new Axe(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "baffle", dials::baffle::LIST, 1, 42.f, 110.f, 160.f, 22000.f, 0, 0,
      baffle_parts, 3, nullptr },
    { "ball", dials::ball::LIST, 7, 20.f, 20.f, 40.f, 1900.f, 0, 1,
      ball_parts, 5, []() -> Thing* { return new Ball(); } },
    { "baritone", dials::baritone::LIST, 3, 42.f, 58.f, 80.f, 12500.f, 0, 1,
      baritone_parts, 5, []() -> Thing* { return new Baritone(); }, {}, { true, { 14.f, 0.f, 69.f }, { 1.f, 0.f, 0.f }, 7.f, 65.f } },
    { "boot", dials::boot::LIST, 10, 19.f, 19.f, 64.f, 4200.f, 0, 1,
      boot_parts, 5, []() -> Thing* { return new Boot(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "bow", dials::bow::LIST, 6, 30.f, 34.f, 62.f, 5600.f, 0, 1,
      bow_parts, 6, []() -> Thing* { return new Bow(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "cam", dials::cam::LIST, 7, 18.f, 18.f, 12.f, 900.f, 0, 1,
      cam_parts, 2, []() -> Thing* { return new Cam(); }, { 3.6f, 12.6f, 0.f, 0, 3u, false, false, 6.6f } },
    { "camera", dials::camera::LIST, 13, 12.f, 12.f, 60.f, 5200.f, 0, 0,
      camera_parts, 1, []() -> Thing* { return new Cog(); }, { 3.6f, 6.f, 10.f, -1, 0u, false, false, 9.2f } },
    { "cello", dials::cello::LIST, 11, 116.f, 44.f, 126.f, 4000.f, 1, 1,
      cello_parts, 14, []() -> Thing* { return new Cello(); }, {}, { true, { 0.f, 7.f, 45.f }, { 0.f, 1.f, 0.f }, 15.f, 90.f } },
    { "chimes", dials::chimes::LIST, 8, 27.f, 27.f, 95.f, 4200.f, 0, 1,
      chimes_parts, 5, []() -> Thing* { return new Chimes(); } },
    { "choristers", dials::choristers::LIST, 3, 26.f, 100.f, 78.f, 9100.f, 0, 1,
      choristers_parts, 3, []() -> Thing* { return new Choristers(); }, {}, { true, { 6.f, 0.f, 51.f }, { 1.f, 0.f, 0.f }, 6.f, 92.f } },
    { "clarinet", dials::clarinet::LIST, 8, 26.f, 24.f, 90.f, 9000.f, 2, 1,
      clarinet_parts, 36, []() -> Thing* { return new Clarinet(); } },
    { "clavinet", dials::clavinet::LIST, 12, 39.f, 120.f, 76.f, 31000.f, 1, 1,
      clavinet_parts, 12, []() -> Thing* { return new Clavinet(); } },
    { "cog", dials::cog::LIST, 1, 9.f, 9.f, 14.f, 260.f, 0, 0,
      cog_parts, 0, []() -> Thing* { return new Cog(); }, { 3.6f, 14.f, 0.f, 0, 0u, false, false, 9.2f } },
    { "comb", dials::comb::LIST, 11, 36.f, 18.f, 15.f, 2100.f, 0, 1,
      comb_parts, 2, []() -> Thing* { return new Comb(); }, { 3.6f, 15.f, 0.f, 0, 3u, false, true, 6.8f } },
    { "fan", dials::fan::LIST, 8, 22.f, 30.f, 42.f, 2400.f, 1, 1,
      fan_parts, 3, []() -> Thing* { return new Fan(); } },
    { "fingers", dials::fingers::LIST, 5, 24.f, 24.f, 108.f, 6100.f, 0, 1,
      fingers_parts, 4, []() -> Thing* { return new Fingers(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "flywheel", dials::flywheel::LIST, 5, 20.f, 18.f, 21.f, 6000.f, 0, 0,
      flywheel_parts, 4, []() -> Thing* { return new Flywheel(); }, { 3.6f, 16.f, 14.f, -1, 0u, true, false, 9.2f } },
    { "foot", dials::foot::LIST, 8, 74.f, 24.f, 56.f, 5200.f, 0, 1,
      foot_parts, 8, []() -> Thing* { return new Foot(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "geneva", dials::geneva::LIST, 14, 46.f, 56.f, 32.f, 4200.f, 0, 1,
      geneva_parts, 3, []() -> Thing* { return new Geneva(); }, { 3.6f, 13.f, 0.f, 0, 7u, false, true, 9.2f } },
    { "giant", dials::giant::LIST, 3, 56.f, 56.f, 114.f, 27000.f, 0, 1,
      giant_parts, 7, []() -> Thing* { return new Giant(); }, {}, { true, { 22.f, 0.f, 87.f }, { 1.f, 0.f, 0.f }, 9.f, 70.f } },
    { "glasswheel", dials::glasswheel::LIST, 5, 51.f, 51.f, 151.f, 7600.f, 0, 1,
      glasswheel_parts, 2, []() -> Thing* { return new Glass(); }, { 3.6f, 16.f, 44.f, -1, 0u, false, false, 9.2f } },
    { "gong", dials::gong::LIST, 9, 30.f, 73.f, 105.f, 60000.f, 0, 1,
      gong_parts, 8, []() -> Thing* { return new Gong(); } },
    { "guitar", dials::guitar::LIST, 11, 39.f, 24.f, 108.f, 3000.f, 0, 1,
      guitar_parts, 9, []() -> Thing* { return new Guitar(); }, {}, { true, { 0.f, 4.6f, 35.f }, { 0.f, 1.f, 0.f }, 14.f, 90.f } },
    { "harp", dials::harp::LIST, 17, 20.f, 66.f, 14.f, 2100.f, 1, 1,
      harp_parts, 5, []() -> Thing* { return new Harp(); } },
    { "in", nullptr, 0, 14.f, 12.f, 20.f, 1800.f, 0, 1,
      in_parts, 1, nullptr },
    { "kaleidoscope", dials::kaleidoscope::LIST, 8, 42.f, 42.f, 38.f, 3200.f, 0, 1,
      kaleidoscope_parts, 1, []() -> Thing* { return new Glass(); }, { 3.6f, 16.f, 36.f, -1, 0u, false, false, 9.2f } },
    { "kettle", dials::kettle::LIST, 3, 38.f, 28.f, 40.f, 1900.f, 0, 1,
      kettle_parts, 4, []() -> Thing* { return new Kettle(); }, {}, { true, { 18.f, 0.f, 23.f }, { 1.f, 0.f, 0.f }, 3.f, 58.f } },
    { "kick", dials::kick::LIST, 9, 66.f, 70.f, 57.f, 9000.f, 1, 1,
      kick_parts, 13, []() -> Thing* { return new Kick(); } },
    { "lens", dials::lens::LIST, 4, 35.f, 14.f, 40.f, 4200.f, 0, 1,
      lens_parts, 2, []() -> Thing* { return new Glass(); } },
    { "mainspring", dials::mainspring::LIST, 5, 13.f, 13.f, 27.f, 1900.f, 0, 1,
      mainspring_parts, 1, []() -> Thing* { return new Mainspring(); }, { 3.6f, 6.f, 10.f, -1, 0u, true, false, 9.2f } },
    { "mallets", dials::mallets::LIST, 11, 19.f, 24.f, 134.f, 5200.f, 0, 1,
      mallets_parts, 3, []() -> Thing* { return new Mallets(); }, { 3.6f, 7.f, 0.f, 0, 0u, false, true, 9.2f } },
    { "marbles", dials::marbles::LIST, 14, 60.f, 18.f, 29.f, 2600.f, 0, 1,
      marbles_parts, 6, []() -> Thing* { return new Marbles(); }, { 3.6f, 15.f, 0.f, 0, 63u, false, true, 6.6f } },
    { "marimba", dials::marimba::LIST, 7, 142.f, 78.f, 98.f, 26000.f, 1, 1,
      marimba_parts, 14, []() -> Thing* { return new Marimba(); }, {}, { true, { 0.f, 0.f, 86.6f }, { 0.f, 0.f, 1.f }, 20.f, 110.f } },
    { "mirror", dials::mirror::LIST, 4, 46.f, 12.f, 39.f, 4600.f, 0, 1,
      mirror_parts, 2, []() -> Thing* { return new Glass(); } },
    { "monitor", dials::monitor::LIST, 4, 52.f, 38.f, 43.f, 17500.f, 0, 0,
      monitor_parts, 1, nullptr },
    { "needleplate", dials::needleplate::LIST, 7, 18.f, 18.f, 17.f, 1600.f, 1, 1,
      needleplate_parts, 1, []() -> Thing* { return new Needleplate(); }, { 3.6f, 6.f, 0.f, 0, 0u, false, false, 9.2f } },
    { "out", nullptr, 0, 9.f, 6.f, 5.f, 600.f, 1, 0,
      out_parts, 1, nullptr },
    { "pane", dials::pane::LIST, 5, 46.f, 12.f, 39.f, 3800.f, 0, 1,
      pane_parts, 2, []() -> Thing* { return new Glass(); } },
    { "paper", dials::paper::LIST, 7, 16.f, 34.f, 108.f, 2600.f, 1, 1,
      paper_parts, 6, []() -> Thing* { return new Sheet(); } },
    { "pegwheel", dials::pegwheel::LIST, 9, 36.f, 19.f, 17.f, 1500.f, 0, 1,
      pegwheel_parts, 3, []() -> Thing* { return new Pegwheel(); }, { 3.6f, 17.f, 0.f, 0, 7u, false, true, 9.2f } },
    { "pendulum", dials::pendulum::LIST, 11, 40.f, 14.f, 44.f, 1500.f, 0, 1,
      pendulum_parts, 7, []() -> Thing* { return new Pendulum(); } },
    { "piano", dials::piano::LIST, 10, 274.f, 156.f, 101.f, 480000.f, 1, 1,
      piano_parts, 59, []() -> Thing* { return new PreparedPiano(); }, {}, { true, { 0.f, 0.f, 72.f }, { 0.f, 0.f, 1.f }, 30.f, 110.f, 76.f } },
    { "picks", dials::picks::LIST, 5, 22.f, 22.f, 52.f, 4300.f, 0, 1,
      picks_parts, 4, []() -> Thing* { return new Picks(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "pipes", dials::pipes::LIST, 11, 27.f, 27.f, 149.f, 5200.f, 0, 1,
      pipes_parts, 4, []() -> Thing* { return new Pipes(); } },
    { "plate", dials::plate::LIST, 6, 38.f, 166.f, 114.f, 46300.f, 1, 1,
      plate_parts, 17, []() -> Thing* { return new Plate(); }, {}, { true, { 0.f, 0.f, 59.f }, { 1.f, 0.f, 0.f }, 30.f, 105.f } },
    { "prism", dials::prism::LIST, 4, 40.f, 16.f, 36.f, 10800.f, 0, 1,
      prism_parts, 2, []() -> Thing* { return new Glass(); } },
    { "quills", dials::quills::LIST, 12, 68.f, 27.f, 30.f, 1900.f, 0, 1,
      quills_parts, 7, []() -> Thing* { return new Quills(); } },
    { "rack", dials::rack::LIST, 1, 48.f, 56.f, 90.f, 36000.f, 0, 0,
      rack_parts, 1, nullptr },
    { "robot", dials::robot::LIST, 7, 60.f, 106.f, 138.f, 46000.f, 0, 1,
      robot_parts, 6, []() -> Thing* { return new Robot(); } },
    { "saxophone", dials::saxophone::LIST, 8, 52.f, 30.f, 112.f, 7000.f, 2, 1,
      saxophone_parts, 15, []() -> Thing* { return new Saxophone(); }, {}, { true, { 14.6f, 0.f, 66.f }, { 0.34894f, 0.f, 0.93715f }, 6.1f, 60.f } },
    { "scope", dials::scope::LIST, 11, 62.f, 42.f, 42.f, 16300.f, 2, 0,
      scope_parts, 1, nullptr },
    { "screen", dials::screen::LIST, 5, 48.f, 20.f, 49.f, 9000.f, 0, 0,
      screen_parts, 3, nullptr },
    { "singer", dials::singer::LIST, 3, 34.f, 34.f, 84.f, 5000.f, 0, 1,
      singer_parts, 4, []() -> Thing* { return new Singer(); }, {}, { true, { 11.f, 0.f, 68.f }, { 1.f, 0.f, 0.f }, 5.5f, 65.f } },
    { "singwheel", dials::singwheel::LIST, 10, 30.f, 17.f, 15.f, 1700.f, 0, 1,
      singwheel_parts, 2, []() -> Thing* { return new Singwheel(); }, { 3.6f, 12.f, 0.f, 0, 1u, false, false, 4.5f } },
    { "slide", dials::slide::LIST, 7, 20.f, 24.f, 206.f, 9200.f, 0, 1,
      slide_parts, 5, []() -> Thing* { return new Slide(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "snare", dials::snare::LIST, 10, 84.f, 46.f, 88.f, 5000.f, 1, 1,
      snare_parts, 7, []() -> Thing* { return new Snare(); }, {}, { true, { 0.f, 0.f, 72.f }, { 0.f, 0.f, 1.f }, 17.8f, 110.f } },
    { "springdrum", dials::springdrum::LIST, 7, 46.f, 20.f, 20.f, 1700.f, 1, 1,
      springdrum_parts, 4, []() -> Thing* { return new Springdrum(); } },
    { "stepgears", nullptr, 0, 33.f, 31.f, 29.f, 2600.f, 0, 0,
      stepgears_parts, 15, []() -> Thing* { return new Stepgears(); }, { 3.6f, 6.f, 6.f, -1, 0u, false, false, 9.2f } },
    { "sticks", dials::sticks::LIST, 8, 26.f, 26.f, 98.f, 6400.f, 0, 1,
      sticks_parts, 4, []() -> Thing* { return new Sticks(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "synth", dials::synth::LIST, 1, 60.f, 38.f, 14.f, 9000.f, 0, 1,
      synth_parts, 1, []() -> Thing* { return new Synth(); } },
    { "tape", nullptr, 0, 11.f, 15.f, 7.f, 1500.f, 1, 1,
      tape_parts, 1, []() -> Thing* { return new Tape(); } },
    { "the-drop", dials::the_drop::LIST, 9, 150.f, 148.f, 240.f, 290000.f, 1, 1,
      the_drop_parts, 9, []() -> Thing* { return new TheDrop(); } },
    { "tongues", dials::tongues::LIST, 9, 28.f, 28.f, 14.f, 2300.f, 0, 1,
      tongues_parts, 4, []() -> Thing* { return new Tongues(); } },
    { "trombone", dials::trombone::LIST, 11, 86.f, 38.f, 178.f, 220000.f, 2, 1,
      trombone_parts, 28, []() -> Thing* { return new Trombone(); }, {}, { true, { 7.f, 0.f, 115.f }, { 0.f, 0.f, -1.f }, 10.8f, 45.f } },
    { "tuner", dials::tuner::LIST, 8, 19.f, 30.f, 130.f, 3100.f, 0, 1,
      tuner_parts, 4, []() -> Thing* { return new Tuner(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f } },
    { "vibraphone", dials::vibraphone::LIST, 12, 38.f, 48.f, 80.f, 9000.f, 0, 1,
      vibraphone_parts, 6, []() -> Thing* { return new Vibraphone(); }, {}, { true, { 0.f, 0.f, 74.f }, { 0.f, 0.f, 1.f }, 14.f, 110.f } },
    { "videosynth", dials::videosynth::LIST, 12, 56.f, 34.f, 11.f, 7200.f, 0, 0,
      videosynth_parts, 1, nullptr },
};
} // namespace tabletop
} // namespace s88
