#pragma once

struct Osc {
  float phase = 0.0f;
  float rate = 440.0f;
};

float renderOsc(Osc& osc, float step);
