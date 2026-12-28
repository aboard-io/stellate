// Any track in the room, with its own sound (ui/table/things/speaker): a synth's loudspeaker (Synth.h) that has no synth beside it.
#pragma once
#include "Synth.h"

namespace s88 {
namespace tabletop {

class Speaker : public Synth {
public:
    bool voices() const override { return true; }
};

} // namespace tabletop
} // namespace s88
