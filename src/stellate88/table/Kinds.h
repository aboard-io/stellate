// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
#pragma once
#include "Forms.h"
#include "World.h"
#include "BagpipeTrumpetParts.h"
#include "BassoonParts.h"
#include "CelestaParts.h"
#include "ClosedHatParts.h"
#include "CornettParts.h"
#include "CrashParts.h"
#include "FloorTomParts.h"
#include "FlugelhornParts.h"
#include "FluteParts.h"
#include "HornParts.h"
#include "JazzKickParts.h"
#include "JazzRideParts.h"
#include "JazzSnareParts.h"
#include "MelodicTomParts.h"
#include "OboeParts.h"
#include "OpenHatParts.h"
#include "OpenPianoParts.h"
#include "OverdrivenGuitarParts.h"
#include "PairedDiscParts.h"
#include "PluckedCelloParts.h"
#include "RoomKickParts.h"
#include "RoomSnareParts.h"
#include "SteelGuitarParts.h"
#include "SteelMarimbaParts.h"
#include "TapperParts.h"
#include "TrumpetParts.h"
#include "TubaParts.h"
#include "ViolinParts.h"
#include "WoodHoopSnareParts.h"
#include "Airbed.h"
#include "Anvil.h"
#include "Automaton.h"
#include "Axe.h"
#include "Trumpet.h"
#include "Ball.h"
#include "Baritone.h"
#include "Fitted.h"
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
#include "Speaker.h"
#include "Springdrum.h"
#include "Stepgears.h"
#include "Sticks.h"
#include "Synth.h"
#include "Tape.h"
#include "Actuator.h"
#include "TheDrop.h"
#include "Tongues.h"
#include "Trombone.h"
#include "Tuner.h"
#include "Vibraphone.h"

namespace s88 {
namespace tabletop {
constexpr int KINDS = 105;
inline const Kind KIND[KINDS] = {
    { "airbed", dials::airbed::LIST, 13, 62.f, 96.f, 38.f, 3800.f, 0, 1,
      airbed_parts, 10, []() -> Thing* { return new Airbed(); }, {}, {},
      airbed_of, forms::airbed::LIST, 4, true, false, 0x5ull },
    { "anvil", dials::anvil::LIST, 9, 19.f, 19.f, 178.f, 30000.f, 0, 1,
      anvil_parts, 4, []() -> Thing* { return new Anvil(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      anvil_of, forms::anvil::LIST, 2, true, false },
    { "automaton", dials::automaton::LIST, 12, 56.f, 37.f, 198.f, 38000.f, 0, 1,
      automaton_parts, 5, []() -> Thing* { return new Automaton(); }, { 3.6f, 16.f, 32.f, -1, 0u, false, true, 9.2f }, { true, { 19.f, 0.f, 169.f }, { 0.85749f, 0.5145f, 0.f }, 4.f, 70.f },
      automaton_of, forms::automaton::LIST, 1, true, true },
    { "axe", dials::axe::LIST, 9, 27.f, 19.f, 132.f, 9000.f, 0, 1,
      axe_parts, 4, []() -> Thing* { return new Axe(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      axe_of, forms::axe::LIST, 2, true, false },
    { "baffle", dials::baffle::LIST, 1, 42.f, 110.f, 160.f, 22000.f, 0, 0,
      baffle_parts, 3, nullptr, {}, {},
      baffle_of, forms::baffle::LIST, 1, false, false },
    { "bagpipe-trumpet", dials::bagpipe_trumpet::LIST, 7, 79.f, 36.f, 224.f, 4274.f, 0, 1,
      bagpipe_trumpet_parts, 21, []() -> Thing* { return new Trumpet<parts::BagpipeTrumpetParts>(); }, {}, { true, { 39.46284f, -2.75f, 146.f }, { 1.f, 0.f, 0.f }, 6.2f, 45.f },
      bagpipe_trumpet_of, forms::bagpipe_trumpet::LIST, 2, true, true },
    { "ball", dials::ball::LIST, 7, 20.f, 20.f, 40.f, 1900.f, 0, 1,
      ball_parts, 5, []() -> Thing* { return new Ball(); }, {}, {},
      ball_of, forms::ball::LIST, 3, true, false },
    { "baritone", dials::baritone::LIST, 3, 42.f, 58.f, 80.f, 12500.f, 0, 1,
      baritone_parts, 5, []() -> Thing* { return new Baritone(); }, {}, { true, { 14.f, 0.f, 69.f }, { 1.f, 0.f, 0.f }, 7.f, 65.f },
      baritone_of, forms::baritone::LIST, 1, false, true },
    { "bassoon", dials::bassoon::LIST, 1, 66.f, 29.f, 170.f, 3218.f, 0, 1,
      bassoon_parts, 11, []() -> Thing* { return new Fitted<parts::BassoonParts>(); }, {}, { true, { 30.31173f, -0.24095f, 168.3178f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      bassoon_of, forms::bassoon::LIST, 2, true, true },
    { "boot", dials::boot::LIST, 10, 19.f, 19.f, 64.f, 4200.f, 0, 1,
      boot_parts, 5, []() -> Thing* { return new Boot(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      boot_of, forms::boot::LIST, 2, true, false },
    { "bow", dials::bow::LIST, 6, 30.f, 34.f, 62.f, 5600.f, 0, 1,
      bow_parts, 6, []() -> Thing* { return new Bow(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      bow_of, forms::bow::LIST, 1, false, true },
    { "cam", dials::cam::LIST, 7, 18.f, 18.f, 12.f, 900.f, 0, 1,
      cam_parts, 2, []() -> Thing* { return new Cam(); }, { 3.6f, 12.6f, 0.f, 0, 3u, false, false, 6.6f }, {},
      cam_of, forms::cam::LIST, 1, false, false },
    { "camera", dials::camera::LIST, 13, 12.f, 12.f, 60.f, 5200.f, 0, 0,
      camera_parts, 1, []() -> Thing* { return new Cog(); }, { 3.6f, 6.f, 10.f, -1, 0u, false, false, 9.2f }, {},
      camera_of, forms::camera::LIST, 2, false, false },
    { "celesta", dials::celesta::LIST, 1, 82.f, 52.f, 94.f, 23497.f, 0, 1,
      celesta_parts, 18, []() -> Thing* { return new Fitted<parts::CelestaParts>(); }, {}, {},
      celesta_of, forms::celesta::LIST, 1, false, true },
    { "cello", dials::cello::LIST, 11, 116.f, 44.f, 126.f, 4000.f, 1, 1,
      cello_parts, 14, []() -> Thing* { return new Cello(); }, {}, { true, { 0.f, 7.f, 45.f }, { 0.f, 1.f, 0.f }, 15.f, 90.f },
      cello_of, forms::cello::LIST, 2, true, false, 0x1cull },
    { "chimes", dials::chimes::LIST, 8, 27.f, 27.f, 95.f, 4200.f, 0, 1,
      chimes_parts, 5, []() -> Thing* { return new Chimes(); }, {}, {},
      chimes_of, forms::chimes::LIST, 1, false, false },
    { "choristers", dials::choristers::LIST, 3, 26.f, 100.f, 78.f, 9100.f, 0, 1,
      choristers_parts, 3, []() -> Thing* { return new Choristers(); }, {}, { true, { 6.f, 0.f, 51.f }, { 1.f, 0.f, 0.f }, 6.f, 92.f },
      choristers_of, forms::choristers::LIST, 1, false, true },
    { "clarinet", dials::clarinet::LIST, 8, 26.f, 24.f, 90.f, 9000.f, 2, 1,
      clarinet_parts, 36, []() -> Thing* { return new Clarinet(); }, {}, {},
      clarinet_of, forms::clarinet::LIST, 2, false, false },
    { "clavinet", dials::clavinet::LIST, 12, 39.f, 120.f, 76.f, 31000.f, 1, 1,
      clavinet_parts, 12, []() -> Thing* { return new Clavinet(); }, {}, {},
      clavinet_of, forms::clavinet::LIST, 1, true, false },
    { "closed-hat", dials::closed_hat::LIST, 2, 36.f, 51.f, 113.f, 2945.f, 0, 1,
      closed_hat_parts, 5, []() -> Thing* { return new Fitted<parts::ClosedHatParts>(); }, {}, { true, { 0.f, -7.45f, 104.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      closed_hat_of, forms::closed_hat::LIST, 2, true, true, 0, 4200 },
    { "cog", dials::cog::LIST, 1, 9.f, 9.f, 14.f, 260.f, 0, 0,
      cog_parts, 0, []() -> Thing* { return new Cog(); }, { 3.6f, 14.f, 0.f, 0, 0u, false, false, 9.2f }, {},
      cog_of, nullptr, 0, false, false },
    { "comb", dials::comb::LIST, 11, 36.f, 18.f, 15.f, 2100.f, 0, 1,
      comb_parts, 2, []() -> Thing* { return new Comb(); }, { 3.6f, 15.f, 0.f, 0, 3u, false, true, 6.8f }, {},
      comb_of, forms::comb::LIST, 1, false, false },
    { "cornett", dials::cornett::LIST, 3, 64.f, 34.f, 149.f, 2332.f, 0, 1,
      cornett_parts, 7, []() -> Thing* { return new Trumpet<parts::CornettParts>(); }, {}, { true, { 31.02723f, 0.f, 132.86946f }, { 0.91304f, 0.f, -0.40788f }, 1.3f, 45.f },
      cornett_of, forms::cornett::LIST, 2, true, true },
    { "crash", dials::crash::LIST, 2, 41.f, 53.f, 113.f, 3370.f, 0, 1,
      crash_parts, 5, []() -> Thing* { return new Fitted<parts::CrashParts>(); }, {}, { true, { 0.f, -6.2f, 104.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      crash_of, forms::crash::LIST, 2, true, true, 0, 4200 },
    { "desk", nullptr, 0, 120.f, 90.f, 106.f, 90000.f, 0, 0,
      desk_parts, 4, nullptr, {}, {},
      desk_of, forms::desk::LIST, 1, false, false },
    { "drumgrid", nullptr, 0, 74.f, 50.f, 106.f, 19000.f, 0, 0,
      drumgrid_parts, 4, nullptr, {}, {},
      drumgrid_of, forms::drumgrid::LIST, 1, false, false },
    { "fan", dials::fan::LIST, 8, 22.f, 30.f, 42.f, 2400.f, 1, 1,
      fan_parts, 3, []() -> Thing* { return new Fan(); }, {}, {},
      fan_of, forms::fan::LIST, 1, false, false },
    { "fingers", dials::fingers::LIST, 5, 24.f, 24.f, 108.f, 6100.f, 0, 1,
      fingers_parts, 4, []() -> Thing* { return new Fingers(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      fingers_of, forms::fingers::LIST, 1, false, true },
    { "floor-tom", dials::floor_tom::LIST, 2, 43.f, 54.f, 77.f, 4479.f, 0, 1,
      floor_tom_parts, 6, []() -> Thing* { return new Fitted<parts::FloorTomParts>(); }, {}, { true, { 0.f, -5.77f, 70.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      floor_tom_of, forms::floor_tom::LIST, 2, true, true, 0, 4200 },
    { "flugelhorn", dials::flugelhorn::LIST, 7, 54.f, 40.f, 154.f, 4008.f, 0, 1,
      flugelhorn_parts, 19, []() -> Thing* { return new Trumpet<parts::FlugelhornParts>(); }, {}, { true, { 26.7438f, -2.3f, 146.f }, { 1.f, 0.f, 0.f }, 7.6f, 45.f },
      flugelhorn_of, forms::flugelhorn::LIST, 2, true, true },
    { "flute", dials::flute::LIST, 1, 67.f, 37.f, 149.f, 2547.f, 0, 1,
      flute_parts, 9, []() -> Thing* { return new Fitted<parts::FluteParts>(); }, {}, { true, { 33.5f, -0.71338f, 146.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      flute_of, forms::flute::LIST, 2, true, true },
    { "flywheel", dials::flywheel::LIST, 5, 20.f, 18.f, 21.f, 6000.f, 0, 0,
      flywheel_parts, 4, []() -> Thing* { return new Flywheel(); }, { 3.6f, 16.f, 14.f, -1, 0u, true, false, 9.2f }, {},
      flywheel_of, forms::flywheel::LIST, 1, false, false },
    { "foot", dials::foot::LIST, 8, 74.f, 24.f, 56.f, 5200.f, 0, 1,
      foot_parts, 8, []() -> Thing* { return new Foot(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      foot_of, forms::foot::LIST, 3, true, true },
    { "geneva", dials::geneva::LIST, 14, 46.f, 56.f, 32.f, 4200.f, 0, 1,
      geneva_parts, 3, []() -> Thing* { return new Geneva(); }, { 3.6f, 13.f, 0.f, 0, 7u, false, true, 9.2f }, {},
      geneva_of, forms::geneva::LIST, 1, false, false },
    { "giant", dials::giant::LIST, 3, 56.f, 56.f, 114.f, 27000.f, 0, 1,
      giant_parts, 7, []() -> Thing* { return new Giant(); }, {}, { true, { 22.f, 0.f, 87.f }, { 1.f, 0.f, 0.f }, 9.f, 70.f },
      giant_of, forms::giant::LIST, 1, false, true },
    { "glasswheel", dials::glasswheel::LIST, 5, 51.f, 51.f, 151.f, 7600.f, 0, 1,
      glasswheel_parts, 2, []() -> Thing* { return new Glass(); }, { 3.6f, 16.f, 44.f, -1, 0u, false, false, 9.2f }, {},
      glasswheel_of, forms::glasswheel::LIST, 1, true, false },
    { "gong", dials::gong::LIST, 9, 30.f, 73.f, 105.f, 60000.f, 0, 1,
      gong_parts, 8, []() -> Thing* { return new Gong(); }, {}, {},
      gong_of, forms::gong::LIST, 1, false, false },
    { "guitar", dials::guitar::LIST, 11, 39.f, 24.f, 108.f, 3000.f, 0, 1,
      guitar_parts, 9, []() -> Thing* { return new Guitar(); }, {}, { true, { 0.f, 4.6f, 35.f }, { 0.f, 1.f, 0.f }, 14.f, 90.f },
      guitar_of, forms::guitar::LIST, 2, true, false, 0x38ull },
    { "harp", dials::harp::LIST, 17, 20.f, 66.f, 14.f, 2100.f, 1, 1,
      harp_parts, 5, []() -> Thing* { return new Harp(); }, {}, {},
      harp_of, forms::harp::LIST, 1, false, false },
    { "horn", dials::horn::LIST, 7, 61.f, 44.f, 152.f, 3646.f, 0, 1,
      horn_parts, 16, []() -> Thing* { return new Trumpet<parts::HornParts>(); }, {}, { true, { 30.45f, -1.45f, 118.82543f }, { 1.f, 0.f, 0.f }, 15.5f, 45.f },
      horn_of, forms::horn::LIST, 2, true, true },
    { "in", nullptr, 0, 14.f, 12.f, 20.f, 1800.f, 0, 1,
      in_parts, 1, nullptr, {}, {},
      in_of, forms::in::LIST, 2, false, false },
    { "jazz-kick", dials::jazz_kick::LIST, 2, 48.f, 66.f, 45.f, 5304.f, 0, 1,
      jazz_kick_parts, 4, []() -> Thing* { return new Fitted<parts::JazzKickParts>(); }, {}, {},
      jazz_kick_of, forms::jazz_kick::LIST, 1, false, true, 0, 4200 },
    { "jazz-ride", dials::jazz_ride::LIST, 2, 51.f, 59.f, 113.f, 4401.f, 0, 1,
      jazz_ride_parts, 5, []() -> Thing* { return new Fitted<parts::JazzRideParts>(); }, {}, { true, { 0.f, -3.65f, 104.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      jazz_ride_of, forms::jazz_ride::LIST, 2, true, true, 0, 4200 },
    { "jazz-snare", dials::jazz_snare::LIST, 2, 38.f, 52.f, 77.f, 2884.f, 0, 1,
      jazz_snare_parts, 6, []() -> Thing* { return new Fitted<parts::JazzSnareParts>(); }, {}, { true, { 0.f, -7.02f, 70.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      jazz_snare_of, forms::jazz_snare::LIST, 2, true, true, 0, 4200 },
    { "kaleidoscope", dials::kaleidoscope::LIST, 8, 42.f, 42.f, 38.f, 3200.f, 0, 1,
      kaleidoscope_parts, 1, []() -> Thing* { return new Glass(); }, { 3.6f, 16.f, 36.f, -1, 0u, false, false, 9.2f }, {},
      kaleidoscope_of, forms::kaleidoscope::LIST, 4, true, false },
    { "kettle", dials::kettle::LIST, 3, 38.f, 28.f, 40.f, 1900.f, 0, 1,
      kettle_parts, 4, []() -> Thing* { return new Kettle(); }, {}, { true, { 18.f, 0.f, 23.f }, { 1.f, 0.f, 0.f }, 3.f, 58.f },
      kettle_of, forms::kettle::LIST, 1, false, true },
    { "kick", dials::kick::LIST, 9, 66.f, 70.f, 57.f, 9000.f, 1, 1,
      kick_parts, 13, []() -> Thing* { return new Kick(); }, {}, {},
      kick_of, forms::kick::LIST, 1, false, false },
    { "lens", dials::lens::LIST, 4, 35.f, 14.f, 40.f, 4200.f, 0, 1,
      lens_parts, 2, []() -> Thing* { return new Glass(); }, {}, {},
      lens_of, forms::lens::LIST, 1, true, false },
    { "machine", nullptr, 0, 66.f, 52.f, 155.f, 90000.f, 0, 0,
      machine_parts, 1, nullptr, {}, {},
      machine_of, forms::machine::LIST, 2, false, false },
    { "mainspring", dials::mainspring::LIST, 5, 13.f, 13.f, 27.f, 1900.f, 0, 1,
      mainspring_parts, 1, []() -> Thing* { return new Mainspring(); }, { 3.6f, 6.f, 10.f, -1, 0u, true, false, 9.2f }, {},
      mainspring_of, forms::mainspring::LIST, 2, false, false },
    { "mallets", dials::mallets::LIST, 11, 19.f, 24.f, 134.f, 5200.f, 0, 1,
      mallets_parts, 3, []() -> Thing* { return new Mallets(); }, { 3.6f, 7.f, 0.f, 0, 0u, false, true, 9.2f }, {},
      mallets_of, forms::mallets::LIST, 6, true, false },
    { "marbles", dials::marbles::LIST, 14, 60.f, 18.f, 29.f, 2600.f, 0, 1,
      marbles_parts, 6, []() -> Thing* { return new Marbles(); }, { 3.6f, 15.f, 0.f, 0, 63u, false, true, 6.6f }, {},
      marbles_of, forms::marbles::LIST, 2, true, false },
    { "marimba", dials::marimba::LIST, 7, 142.f, 78.f, 98.f, 26000.f, 1, 1,
      marimba_parts, 14, []() -> Thing* { return new Marimba(); }, {}, { true, { 0.f, 0.f, 86.6f }, { 0.f, 0.f, 1.f }, 20.f, 110.f },
      marimba_of, forms::marimba::LIST, 5, true, false },
    { "melodic-tom", dials::melodic_tom::LIST, 1, 33.f, 49.f, 77.f, 2806.f, 0, 1,
      melodic_tom_parts, 6, []() -> Thing* { return new Fitted<parts::MelodicTomParts>(); }, {}, { true, { 0.f, -8.3f, 70.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      melodic_tom_of, forms::melodic_tom::LIST, 2, true, true },
    { "mirror", dials::mirror::LIST, 4, 46.f, 12.f, 39.f, 4600.f, 0, 1,
      mirror_parts, 2, []() -> Thing* { return new Glass(); }, {}, {},
      mirror_of, forms::mirror::LIST, 1, true, false },
    { "monitor", dials::monitor::LIST, 4, 52.f, 38.f, 43.f, 17500.f, 0, 0,
      monitor_parts, 1, nullptr, {}, {},
      monitor_of, forms::monitor::LIST, 2, false, false },
    { "needleplate", dials::needleplate::LIST, 7, 18.f, 18.f, 17.f, 1600.f, 1, 1,
      needleplate_parts, 1, []() -> Thing* { return new Needleplate(); }, { 3.6f, 6.f, 0.f, 0, 0u, false, false, 9.2f }, {},
      needleplate_of, forms::needleplate::LIST, 2, false, false },
    { "oboe", dials::oboe::LIST, 1, 37.f, 29.f, 147.f, 1991.f, 0, 1,
      oboe_parts, 9, []() -> Thing* { return new Fitted<parts::OboeParts>(); }, {}, { true, { 16.04576f, -0.13983f, 91.53945f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      oboe_of, forms::oboe::LIST, 2, true, true },
    { "open-hat", dials::open_hat::LIST, 2, 36.f, 51.f, 113.f, 2945.f, 0, 1,
      open_hat_parts, 5, []() -> Thing* { return new Fitted<parts::OpenHatParts>(); }, {}, { true, { 0.f, -7.45f, 104.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      open_hat_of, forms::open_hat::LIST, 2, true, true, 0, 4200 },
    { "open-piano", dials::open_piano::LIST, 1, 96.f, 50.f, 686.f, 48205.f, 0, 1,
      open_piano_parts, 18, []() -> Thing* { return new Fitted<parts::OpenPianoParts>(); }, {}, {},
      open_piano_of, forms::open_piano::LIST, 1, false, true },
    { "out", nullptr, 0, 9.f, 6.f, 5.f, 600.f, 1, 0,
      out_parts, 1, nullptr, {}, {},
      out_of, forms::out::LIST, 2, false, false },
    { "overdriven-guitar", dials::overdriven_guitar::LIST, 1, 97.f, 32.f, 97.f, 7101.f, 0, 1,
      overdriven_guitar_parts, 17, []() -> Thing* { return new Fitted<parts::OverdrivenGuitarParts>(); }, {}, { true, { 22.37361f, 0.38f, 76.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      overdriven_guitar_of, forms::overdriven_guitar::LIST, 2, true, true, 0, 4200 },
    { "paired-disc", dials::paired_disc::LIST, 1, 38.f, 52.f, 113.f, 2959.f, 0, 1,
      paired_disc_parts, 5, []() -> Thing* { return new Fitted<parts::PairedDiscParts>(); }, {}, { true, { 0.f, -6.85f, 104.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      paired_disc_of, forms::paired_disc::LIST, 2, true, true },
    { "pane", dials::pane::LIST, 5, 46.f, 12.f, 39.f, 3800.f, 0, 1,
      pane_parts, 6, []() -> Thing* { return new Glass(); }, {}, {},
      pane_of, forms::pane::LIST, 2, true, false, 0x2ull },
    { "paper", dials::paper::LIST, 7, 16.f, 34.f, 108.f, 2600.f, 1, 1,
      paper_parts, 6, []() -> Thing* { return new Sheet(); }, {}, {},
      paper_of, forms::paper::LIST, 1, false, false },
    { "pegwheel", dials::pegwheel::LIST, 9, 36.f, 19.f, 17.f, 1500.f, 0, 1,
      pegwheel_parts, 3, []() -> Thing* { return new Pegwheel(); }, { 3.6f, 17.f, 0.f, 0, 7u, false, true, 9.2f }, {},
      pegwheel_of, forms::pegwheel::LIST, 1, false, false },
    { "pendulum", dials::pendulum::LIST, 11, 40.f, 14.f, 44.f, 1500.f, 0, 1,
      pendulum_parts, 7, []() -> Thing* { return new Pendulum(); }, {}, {},
      pendulum_of, forms::pendulum::LIST, 1, true, false },
    { "piano", dials::piano::LIST, 10, 274.f, 156.f, 101.f, 480000.f, 1, 1,
      piano_parts, 59, []() -> Thing* { return new PreparedPiano(); }, {}, { true, { 0.f, 0.f, 72.f }, { 0.f, 0.f, 1.f }, 30.f, 110.f, 76.f },
      piano_of, forms::piano::LIST, 11, true, true },
    { "picks", dials::picks::LIST, 5, 22.f, 22.f, 52.f, 4300.f, 0, 1,
      picks_parts, 4, []() -> Thing* { return new Picks(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      picks_of, forms::picks::LIST, 1, false, true },
    { "pipes", dials::pipes::LIST, 11, 27.f, 27.f, 149.f, 5200.f, 0, 1,
      pipes_parts, 4, []() -> Thing* { return new Pipes(); }, {}, {},
      pipes_of, forms::pipes::LIST, 1, false, false },
    { "plate", dials::plate::LIST, 6, 38.f, 166.f, 114.f, 46300.f, 1, 1,
      plate_parts, 17, []() -> Thing* { return new Plate(); }, {}, { true, { 0.f, 0.f, 59.f }, { 1.f, 0.f, 0.f }, 30.f, 105.f },
      plate_of, forms::plate::LIST, 1, false, false },
    { "plucked-cello", dials::plucked_cello::LIST, 1, 117.f, 39.f, 100.f, 6042.f, 0, 1,
      plucked_cello_parts, 17, []() -> Thing* { return new Fitted<parts::PluckedCelloParts>(); }, {}, { true, { 21.1738f, 3.1f, 76.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      plucked_cello_of, forms::plucked_cello::LIST, 2, true, true },
    { "prism", dials::prism::LIST, 4, 40.f, 16.f, 36.f, 10800.f, 0, 1,
      prism_parts, 2, []() -> Thing* { return new Glass(); }, {}, {},
      prism_of, forms::prism::LIST, 1, true, false },
    { "quills", dials::quills::LIST, 12, 68.f, 27.f, 30.f, 1900.f, 0, 1,
      quills_parts, 7, []() -> Thing* { return new Quills(); }, {}, {},
      quills_of, forms::quills::LIST, 1, false, false },
    { "rack", dials::rack::LIST, 1, 48.f, 56.f, 90.f, 36000.f, 0, 0,
      rack_parts, 1, nullptr, {}, {},
      rack_of, forms::rack::LIST, 2, false, false },
    { "robot", dials::robot::LIST, 7, 60.f, 106.f, 138.f, 46000.f, 0, 1,
      robot_parts, 6, []() -> Thing* { return new Robot(); }, {}, {},
      robot_of, forms::robot::LIST, 1, true, true },
    { "room-kick", dials::room_kick::LIST, 2, 58.f, 66.f, 50.f, 6474.f, 0, 1,
      room_kick_parts, 4, []() -> Thing* { return new Fitted<parts::RoomKickParts>(); }, {}, {},
      room_kick_of, forms::room_kick::LIST, 1, false, true, 0, 4200 },
    { "room-snare", dials::room_snare::LIST, 2, 38.f, 52.f, 77.f, 3010.f, 0, 1,
      room_snare_parts, 6, []() -> Thing* { return new Fitted<parts::RoomSnareParts>(); }, {}, { true, { 0.f, -7.02f, 70.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      room_snare_of, forms::room_snare::LIST, 2, true, true, 0, 4200 },
    { "saxophone", dials::saxophone::LIST, 8, 52.f, 30.f, 112.f, 7000.f, 2, 1,
      saxophone_parts, 15, []() -> Thing* { return new Saxophone(); }, {}, { true, { 14.6f, 0.f, 66.f }, { 0.34894f, 0.f, 0.93715f }, 6.1f, 60.f },
      saxophone_of, forms::saxophone::LIST, 1, false, false },
    { "scope", dials::scope::LIST, 11, 62.f, 42.f, 42.f, 16300.f, 2, 0,
      scope_parts, 1, nullptr, {}, {},
      scope_of, forms::scope::LIST, 2, false, false },
    { "screen", dials::screen::LIST, 5, 48.f, 20.f, 49.f, 9000.f, 0, 0,
      screen_parts, 3, nullptr, {}, {},
      screen_of, forms::screen::LIST, 1, false, false },
    { "singer", dials::singer::LIST, 3, 34.f, 34.f, 84.f, 5000.f, 0, 1,
      singer_parts, 4, []() -> Thing* { return new Singer(); }, {}, { true, { 11.f, 0.f, 68.f }, { 1.f, 0.f, 0.f }, 5.5f, 65.f },
      singer_of, forms::singer::LIST, 1, false, true },
    { "singwheel", dials::singwheel::LIST, 10, 30.f, 17.f, 15.f, 1700.f, 0, 1,
      singwheel_parts, 2, []() -> Thing* { return new Singwheel(); }, { 3.6f, 12.f, 0.f, 0, 1u, false, false, 4.5f }, {},
      singwheel_of, forms::singwheel::LIST, 1, false, false },
    { "slide", dials::slide::LIST, 7, 20.f, 24.f, 206.f, 9200.f, 0, 1,
      slide_parts, 5, []() -> Thing* { return new Slide(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      slide_of, forms::slide::LIST, 1, false, true },
    { "snare", dials::snare::LIST, 10, 84.f, 46.f, 88.f, 5000.f, 1, 1,
      snare_parts, 7, []() -> Thing* { return new Snare(); }, {}, { true, { 0.f, 0.f, 72.f }, { 0.f, 0.f, 1.f }, 17.8f, 110.f },
      snare_of, forms::snare::LIST, 3, true, false },
    { "speaker", dials::speaker::LIST, 1, 30.f, 34.f, 118.f, 14000.f, 0, 1,
      speaker_parts, 3, []() -> Thing* { return new Speaker(); }, {}, { true, { 13.f, 0.f, 94.f }, { 1.f, 0.f, 0.f }, 11.f, 80.f },
      speaker_of, forms::speaker::LIST, 1, false, false },
    { "springdrum", dials::springdrum::LIST, 7, 46.f, 20.f, 20.f, 1700.f, 1, 1,
      springdrum_parts, 4, []() -> Thing* { return new Springdrum(); }, {}, {},
      springdrum_of, forms::springdrum::LIST, 1, false, false },
    { "steel-guitar", dials::steel_guitar::LIST, 1, 102.f, 38.f, 98.f, 3669.f, 0, 1,
      steel_guitar_parts, 19, []() -> Thing* { return new Fitted<parts::SteelGuitarParts>(); }, {}, { true, { 26.52444f, 2.53f, 76.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      steel_guitar_of, forms::steel_guitar::LIST, 2, true, true },
    { "steel-marimba", dials::steel_marimba::LIST, 1, 134.f, 94.f, 95.f, 91092.f, 0, 1,
      steel_marimba_parts, 18, []() -> Thing* { return new Fitted<parts::SteelMarimbaParts>(); }, {}, {},
      steel_marimba_of, forms::steel_marimba::LIST, 1, false, true },
    { "stepgears", nullptr, 0, 33.f, 31.f, 29.f, 2600.f, 0, 0,
      stepgears_parts, 15, []() -> Thing* { return new Stepgears(); }, { 3.6f, 6.f, 6.f, -1, 0u, false, false, 9.2f }, {},
      stepgears_of, forms::stepgears::LIST, 1, false, false },
    { "stepseq", nullptr, 0, 74.f, 50.f, 106.f, 19000.f, 0, 0,
      stepseq_parts, 4, nullptr, {}, {},
      stepseq_of, forms::stepseq::LIST, 1, false, false },
    { "sticks", dials::sticks::LIST, 8, 26.f, 26.f, 98.f, 6400.f, 0, 1,
      sticks_parts, 4, []() -> Thing* { return new Sticks(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      sticks_of, forms::sticks::LIST, 2, true, true },
    { "synth", dials::synth::LIST, 1, 60.f, 38.f, 14.f, 9000.f, 0, 1,
      synth_parts, 1, []() -> Thing* { return new Synth(); }, {}, {},
      synth_of, forms::synth::LIST, 2, false, false },
    { "tape", nullptr, 0, 11.f, 15.f, 7.f, 1500.f, 1, 1,
      tape_parts, 1, []() -> Thing* { return new Tape(); }, {}, {},
      tape_of, forms::tape::LIST, 2, false, false },
    { "tapper", dials::tapper::LIST, 1, 66.f, 12.f, 80.f, 1766.f, 0, 0,
      tapper_parts, 3, []() -> Thing* { return new Actuator<parts::TapperParts>(); }, {}, {},
      tapper_of, forms::tapper::LIST, 1, false, true },
    { "the-drop", dials::the_drop::LIST, 9, 150.f, 148.f, 240.f, 290000.f, 1, 1,
      the_drop_parts, 9, []() -> Thing* { return new TheDrop(); }, {}, {},
      the_drop_of, forms::the_drop::LIST, 1, true, false, 0x1feull },
    { "tongues", dials::tongues::LIST, 9, 28.f, 28.f, 14.f, 2300.f, 0, 1,
      tongues_parts, 4, []() -> Thing* { return new Tongues(); }, {}, {},
      tongues_of, forms::tongues::LIST, 1, false, false },
    { "trombone", dials::trombone::LIST, 11, 86.f, 38.f, 178.f, 220000.f, 2, 1,
      trombone_parts, 28, []() -> Thing* { return new Trombone(); }, {}, { true, { 7.f, 0.f, 115.f }, { 0.f, 0.f, -1.f }, 10.8f, 45.f },
      trombone_of, forms::trombone::LIST, 2, false, false },
    { "trumpet", dials::trumpet::LIST, 7, 60.f, 39.f, 154.f, 3963.f, 0, 1,
      trumpet_parts, 19, []() -> Thing* { return new Trumpet<parts::TrumpetParts>(); }, {}, { true, { 29.81284f, -0.7f, 146.f }, { 1.f, 0.f, 0.f }, 6.2f, 45.f },
      trumpet_of, forms::trumpet::LIST, 2, true, true },
    { "tuba", dials::tuba::LIST, 7, 81.f, 43.f, 188.f, 10880.f, 0, 1,
      tuba_parts, 17, []() -> Thing* { return new Trumpet<parts::TubaParts>(); }, {}, { true, { 18.6f, 0.f, 187.98381f }, { 0.f, 0.f, 1.f }, 21.5f, 45.f },
      tuba_of, forms::tuba::LIST, 2, true, true },
    { "tuner", dials::tuner::LIST, 8, 19.f, 30.f, 130.f, 3100.f, 0, 1,
      tuner_parts, 4, []() -> Thing* { return new Tuner(); }, { 3.6f, 6.f, 16.f, -1, 0u, false, false, 9.2f }, {},
      tuner_of, forms::tuner::LIST, 1, false, false },
    { "vibraphone", dials::vibraphone::LIST, 12, 38.f, 48.f, 80.f, 9000.f, 0, 1,
      vibraphone_parts, 6, []() -> Thing* { return new Vibraphone(); }, {}, { true, { 0.f, 0.f, 74.f }, { 0.f, 0.f, 1.f }, 14.f, 110.f },
      vibraphone_of, forms::vibraphone::LIST, 1, true, false },
    { "videosynth", dials::videosynth::LIST, 12, 56.f, 34.f, 11.f, 7200.f, 0, 0,
      videosynth_parts, 1, nullptr, {}, {},
      videosynth_of, forms::videosynth::LIST, 2, false, false },
    { "violin", dials::violin::LIST, 1, 60.f, 75.f, 149.f, 3007.f, 0, 1,
      violin_parts, 15, []() -> Thing* { return new Fitted<parts::ViolinParts>(); }, {}, { true, { 11.79838f, 0.f, 139.47059f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      violin_of, forms::violin::LIST, 2, true, true },
    { "wood-hoop-snare", dials::wood_hoop_snare::LIST, 2, 39.f, 53.f, 77.f, 2928.f, 0, 1,
      wood_hoop_snare_parts, 6, []() -> Thing* { return new Fitted<parts::WoodHoopSnareParts>(); }, {}, { true, { 0.f, -6.65f, 70.f }, { 1.f, 0.f, 0.f }, 3.f, 0.f },
      wood_hoop_snare_of, forms::wood_hoop_snare::LIST, 2, true, true, 0, 4200 },
};
} // namespace tabletop
} // namespace s88
