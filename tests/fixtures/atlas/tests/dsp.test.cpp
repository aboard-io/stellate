#include "dsp.h"

int testOsc() {
  Osc o;
  float a = renderOsc(o, 0.001f);
  float b = renderOsc(o, 0.001f);
  return b > a ? 0 : 1;
}
