// A standalone speaker in the room (ui/table/things/speaker). In C++ because its input is the standing track's
// voices in this same audio block, which SPL cannot read. The track keeps its own instrument.
#pragma once
#include "Loudspeaker.h"

namespace s88 {
namespace tabletop {

class Speaker : public Loudspeaker<dials::speaker> {
public:
    bool voices() const override { return true; }
};

} // namespace tabletop
} // namespace s88
