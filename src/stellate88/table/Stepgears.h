// The step gears (ui/table/things/stepgears). In C++ and not in SPL because there is nothing to say: they make no sound and keep nothing: how far each arbor goes is worked out with
// the rest of the train by the page (S88Tabletop.trains), so a wheel standing at one is told its own speed.
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Stepgears : public Thing {};

} // namespace tabletop
} // namespace s88
