// A synth in the room (ui/table/things/synth). In C++ and not in SPL because it makes no sound by itself: it is the loudspeaker of the track that
// stands at it, whatever rack or machine that track is. The track's own voices were made before the room (Engine::mix), so they are here
// without a delay, and cost what they cost on any track.
//
//   the cone    is a round one in a closed box, beside the case. Its place is the song's (Put::horn), and Bell says where it points
//   muted       its track is cut off in five thousandths of a second, and the room rings on
//   knocked     the spring in the back of the box is shaken: it is heard, a little
#pragma once
#include "Loudspeaker.h"

namespace s88 {
namespace tabletop {

class Synth : public Loudspeaker<dials::synth> {};

} // namespace tabletop
} // namespace s88
