// Eight independent filters. Storage is made when the mixer provisions the slot.
#pragma once
#include <memory>

namespace s88 {
struct InsertSlot;
class SurgicalEq {
    struct State;
    std::unique_ptr<State> state;
public:
    SurgicalEq();
    ~SurgicalEq();
    void reset();
    // One ordered section in the lab, at most 32 frames of stereo.
    void section(int band, int kind, const float* p, double rate, float* l, float* r,
                 const float* key, int frames);
    float move(int band) const;
    float level(int band) const;
    bool wet() const;
    void process(const InsertSlot&, double rate, float* left, float* right, int n,
                 const float* key, int solo);
};
}
