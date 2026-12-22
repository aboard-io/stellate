// WILD's units (docs/WILD.md): a word here puts a model in every patch, as S88_UNITS in Unit.h does. (crowd is on that list.)
#include "Unit.h"

#define S88_WILD_UNITS(X) X(shout) X(syrinx) X(press) X(gears) X(scrape) X(ice) X(swarm)

namespace s88 {
namespace unit {
#define S88_ONE(name) const Decl& name();
S88_WILD_UNITS(S88_ONE)
#undef S88_ONE
const std::vector<const Decl*>& wildDecls() {
#define S88_ONE(name) &name(),
    static const std::vector<const Decl*> v = { S88_WILD_UNITS(S88_ONE) };
#undef S88_ONE
    return v;
}
} // namespace unit
} // namespace s88
