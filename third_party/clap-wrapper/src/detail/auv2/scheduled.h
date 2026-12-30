// SPDX-License-Identifier: MIT
#pragma once
#include <AudioToolbox/AudioToolbox.h>
#include <algorithm>
#include <cmath>

namespace Clap::AUv2 {
  struct Change
  {
    AudioUnitParameterID id;
    float value;
    UInt32 offset;
    float start = 0;
    SInt32 from = 0;
    UInt32 duration = 0;
  };

  inline OSStatus decode(const AudioUnitParameterEvent &e, Change &c)
  {
    if (e.scope != kAudioUnitScope_Global || e.element) return kAudio_ParamError;
    c = {e.parameter, 0, 0};
    if (e.eventType == kParameterEvent_Immediate)
    {
      c.value = e.eventValues.immediate.value;
      c.offset = e.eventValues.immediate.bufferOffset;
    }
    else if (e.eventType == kParameterEvent_Ramped)
    {
      auto &r = e.eventValues.ramp;
      c = {e.parameter, r.endValue, UInt32(std::max(0, r.startBufferOffset)),
           r.startValue, r.startBufferOffset, r.durationInFrames};
    }
    else return kAudio_ParamError;
    if (!std::isfinite(c.value) || !std::isfinite(c.start)) return kAudio_ParamError;
    return noErr;
  }

  template<class Adapter>
  void apply(const Change &c, Adapter &adapter, UInt32 frames)
  {
      // AU supplies the ramp intersecting this slice, possibly starting
      // before it. Deliver both ends of the audible interval as one unit.
      if (c.duration && frames)
      {
        auto at = [&](int64_t frame) {
          double x = std::clamp(double(frame - c.from) / c.duration, 0., 1.);
          adapter.addParameterEvent(c.id, c.start + x * (double(c.value) - c.start),
                                    UInt32(std::min<int64_t>(frames - 1, frame)));
        };
        at(std::max<int64_t>(0, c.from));
        at(std::clamp<int64_t>(int64_t(c.from) + c.duration, 0, frames));
      }
      else adapter.addParameterEvent(c.id, c.value, c.offset);
  }
}
