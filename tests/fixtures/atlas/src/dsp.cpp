#include "dsp.h"

float renderOsc(Osc& osc, float step) {
  osc.phase += step * osc.rate;
  if (osc.phase >= 1.0f) osc.phase -= 1.0f;
  return osc.phase * 2.0f - 1.0f;
}
