#pragma once

class Lowpass {
public:
  float state = 0.0f;
  float coeff = 0.25f;
  float process(float sample);
};
