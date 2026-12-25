#include "dsp.h"
#include "filter.h"

int main() {
  Osc osc;
  Lowpass lp;
  float sum = 0.0f;
  for (int i = 0; i < 64; ++i) {
    sum += lp.process(renderOsc(osc, 0.001f));
  }
  return sum > -100.0f ? 0 : 1;
}
