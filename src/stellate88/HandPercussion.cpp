// PHYS's hand drums and small percussion: each a struck instrument (Struck.h) fitted to recordings (tools/pluck/skins.py).
// STRIKE is the blow, a soft hand to a hard one; PLACE where it lands, the rim to the middle, over the strokes the
// instrument was recorded at; PRESS the hand leaning on the skin: tighter and deader; DAMP how soon it dies; ROLL and
// SHAKE repeated strokes while the key is held.
#include "Struck.h"
#include "Model.h"

namespace s88::kind {
namespace {
struct Which { int at; };
constexpr int FIRST = 16, LATER = 25, KIT = 20, LAST = 27; // (the skins 0 to 7 are models 16 to 23; 20 on, the models past MATERIAL; 27 on, from AGOGO)
int skinFor(int wave) { return wave < LATER ? wave - FIRST : wave < PHYS_AGOGO ? KIT + wave - LATER : LAST + wave - PHYS_AGOGO; }
struck::Play play(const Ctl& c, const struck::Skin& s) {
    struck::Play p;
    p.loose = c.loose; p.hit = c.dice;
    p.sr = c.sr; p.vel = c.vel; p.hard = c.pos; p.place = c.posY; p.press = c.posZ;
    p.damp = std::max(0.f, c.damping);
    p.roll = c.motion >= 0 ? c.motion : c.op->snap / 100;
    p.held = c.held; p.seed = c.seed;
    p.tune = c.hz / (440 * s88m::pow(2.0, (s.key - 69) / 12));
    return p;
}
void startDrum(Mem m, const Ctl& c) { const auto& s = struck::skinOf(state<Which>(m).at = skinFor(c.wave)); struck::start(m.buf, s, play(c, s)); }
void setDrum(Mem m, const Ctl& c) { const auto& s = struck::skinOf(state<Which>(m).at); struck::control(m.buf, s, play(c, s)); }
float stepDrum(Mem m, float pm) { return struck::tick(m.buf, .002f * pm); } // (what feeds it, and the string body's reaction)
}
#define SKIN(id, name) const Model id = { name, startDrum, setDrum, stepDrum }
SKIN(CONGA, "CONGA"); SKIN(BONGO, "BONGO"); SKIN(DAYAN, "DAYAN"); SKIN(BAYAN, "BAYAN"); SKIN(DJEMBE, "DJEMBE");
SKIN(FRAME, "FRAME DRUM"); SKIN(SHAKER, "SHAKER"); SKIN(TAMBOURINE, "TAMBOURINE"); SKIN(TIMPANI, "TIMPANI");
SKIN(DARBUKA, "DARBUKA"); SKIN(CAJON, "CAJON"); SKIN(CLAVES, "CLAVES"); SKIN(WOODBLOCK, "WOODBLOCK");
SKIN(COWBELL, "COWBELL"); SKIN(TRIANGLE, "TRIANGLE");
SKIN(AGOGO, "AGOGO"); SKIN(TAIKO, "TAIKO"); SKIN(TOM, "TOM");
#undef SKIN
}
