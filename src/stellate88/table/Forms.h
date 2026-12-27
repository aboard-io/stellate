// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
// the bodies that things are made of: forms::THING::NAME is its number, and LIST[that] the body itself (Bodies.h)
#pragma once
#include "Bodies.h"

namespace s88 {
namespace tabletop {
namespace forms {
namespace airbed {
    enum { HEAD, FOOT, SUITCASE };
    inline const Part head[] = {
        { { Solid::BOX, -9.f, -30.5f, -14.f, 44.f, 61.f, 14.f }, Of::RUBBER },
    };
    inline const Part foot[] = {
        { { Solid::BOX, -9.f, 17.5f, -14.f, 44.f, 35.f, 14.f }, Of::RUBBER },
    };
    inline const Part suitcase[] = {
        { { Solid::BOX, 0.f, 0.f, 0.f, 37.9f, 40.8f, 11.8f }, Of::LEATHER },
    };
    inline const Form LIST[] = {
        { "head", head, 1 },
        { "foot", foot, 1 },
        { "suitcase", suitcase, 1 },
    };
}
namespace anvil {
    enum { ANVIL };
    inline const Part anvil[] = {
        { { Solid::BOX, 0.f, 0.f, -0.5f, 0.95f, 1.5f, 0.24f }, Of::CAST_IRON },
        { { Solid::BOX, 0.f, 0.f, -0.28f, 0.5f, 0.75f, 0.42f }, Of::CAST_IRON },
        { { Solid::BOX, 0.f, 0.f, 0.14f, 0.66f, 1.7f, 0.36f }, Of::CAST_IRON },
    };
    inline const Form LIST[] = {
        { "anvil", anvil, 3 },
    };
}
namespace axe {
    enum { AXE };
    inline const Part axe[] = {
        { { Solid::BOX, 0.f, 0.f, -3.2f, 11.f, 0.8f, 6.4f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "axe", axe, 1 },
    };
}
namespace boot {
    enum { BOOT };
    inline const Part boot[] = {
        { { Solid::BOX, 0.f, 0.f, -4.f, 24.f, 9.f, 8.f }, Of::LEATHER },
    };
    inline const Form LIST[] = {
        { "boot", boot, 1 },
    };
}
namespace foot {
    enum { FELT, WOOD };
    inline const Part felt[] = {
        { { Solid::SPHERE, 0.f, 0.f, -2.4f, 2.4f }, Of::HAMMER_FELT },
    };
    inline const Part wood[] = {
        { { Solid::SPHERE, 0.f, 0.f, -2.4f, 2.4f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "felt", felt, 1 },
        { "wood", wood, 1 },
    };
}
namespace mallets {
    enum { FELT, RUBBER, WOOD, BRASS, STEEL };
    inline const Part felt[] = {
        { { Solid::SPHERE, 0.f, 0.f, -1.2f, 1.2f }, Of::HAMMER_FELT },
    };
    inline const Part rubber[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.9f, 0.9f }, Of::RUBBER },
    };
    inline const Part wood[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.8f, 0.8f }, Of::BEECH },
    };
    inline const Part brass[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.7f, 0.7f }, Of::BRASS },
    };
    inline const Part steel[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.6f, 0.6f }, Of::SPRING_STEEL },
    };
    inline const Form LIST[] = {
        { "felt", felt, 1 },
        { "rubber", rubber, 1 },
        { "wood", wood, 1 },
        { "brass", brass, 1 },
        { "steel", steel, 1 },
    };
}
namespace marbles {
    enum { STAIR };
    inline const Part stair[] = {
        { { Solid::BOX, 4.6f, -3.f, 15.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 8.1f, -3.f, 13.f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 11.6f, -3.f, 10.6f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 15.1f, -3.f, 8.2f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 18.6f, -3.f, 5.8f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 22.1f, -3.f, 3.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 4.6f, 3.f, 15.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 8.1f, 3.f, 13.f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 11.6f, 3.f, 10.6f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 15.1f, 3.f, 8.2f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 18.6f, 3.f, 5.8f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 22.1f, 3.f, 3.4f, 1.2f, 5.4f, 0.8f }, Of::ROSEWOOD },
        { { Solid::BOX, 26.6f, 0.f, 0.f, 3.4f, 12.f, 0.4f }, Of::DAMPER_FELT },
    };
    inline const Form LIST[] = {
        { "stair", stair, 13 },
    };
}
namespace piano {
    enum { LID, LEAF };
    inline const Part lid[] = {
        { { Solid::BOX, -70.f, 77.3f, 0.f, 32.f, 154.6f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -46.f, 70.4f, 0.f, 16.f, 140.8f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -30.f, 64.f, 0.f, 16.f, 128.1f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, -13.f, 58.f, 0.f, 18.f, 115.9f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 9.f, 53.1f, 0.f, 26.f, 106.3f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 41.f, 49.1f, 0.f, 38.f, 98.2f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 80.f, 45.3f, 0.f, 40.f, 90.5f, 2.f }, Of::MAPLE_PLY },
        { { Solid::BOX, 118.5f, 39.5f, 0.f, 37.f, 79.f, 2.f }, Of::MAPLE_PLY },
    };
    inline const Part leaf[] = {
        { { Solid::BOX, -101.f, 78.2f, 0.f, 30.f, 156.f, 2.f }, Of::MAPLE_PLY },
    };
    inline const Form LIST[] = {
        { "lid", lid, 8 },
        { "leaf", leaf, 1 },
    };
}
namespace sticks {
    enum { BEAD };
    inline const Part bead[] = {
        { { Solid::SPHERE, 0.f, 0.f, -0.55f, 0.55f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "bead", bead, 1 },
    };
}
namespace the_drop {
    enum { PIANO };
    inline const Part piano[] = {
        { { Solid::BOX, -46.7f, -0.9f, 0.f, 53.4f, 149.f, 23.f }, Of::BEECH },
        { { Solid::BOX, -8.f, -2.f, 0.f, 24.f, 146.f, 23.f }, Of::BEECH },
        { { Solid::BOX, 16.f, -15.f, 0.f, 24.f, 120.f, 23.f }, Of::BEECH },
        { { Solid::BOX, 44.f, -28.5f, 0.f, 32.f, 92.f, 23.f }, Of::BEECH },
        { { Solid::BOX, 67.2f, -35.7f, 0.f, 14.5f, 69.5f, 23.f }, Of::BEECH },
    };
    inline const Form LIST[] = {
        { "piano", piano, 5 },
    };
}
} // namespace forms
} // namespace tabletop
} // namespace s88
