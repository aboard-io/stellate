#include "filter.h"
#include "dsp.h"

float Lowpass::process(float sample) {
  state += coeff * (sample - state);
  return state;
}

float renderFiltered(Osc& osc, Lowpass& lp, float step) {
  return lp.process(renderOsc(osc, step));
}
