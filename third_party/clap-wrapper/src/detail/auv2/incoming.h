// Stellate, MIT. MIDI and scheduled automation can arrive on different
// threads. No producer touches an adapter, even during a restart.
#pragma once
#include <array>
#include <atomic>
#include <cstdint>

namespace Clap::AUv2
{
template <class T, uint32_t N> class Incoming
{
  static_assert((N & (N - 1)) == 0 && N > 0);
  static_assert(std::atomic<uint32_t>::is_always_lock_free);
  struct Slot
  {
    T event{};
    std::atomic<bool> ready{false};
  };
  std::array<Slot, N> slots{};
  std::atomic<uint32_t> read{0}, write{0};

public:
  bool push(T event)
  {
    auto at = write.load();
    for (unsigned tries = 0; tries < 16; ++tries)
    {
      if (at - read.load() >= N) return false;
      if (!write.compare_exchange_strong(at, at + 1)) continue;
      auto &slot = slots[at % N];
      slot.event = event;
      slot.ready.store(true);
      return true;
    }
    return false;
  }

  // One consumer. A preempted producer can finish on the next block.
  template <class F> void drain(F consume)
  {
    const auto end = write.load();
    for (auto at = read.load(); at != end; ++at)
    {
      auto &slot = slots[at % N];
      if (!slot.ready.load()) break;
      consume(slot.event);
      slot.ready.store(false);
      read.store(at + 1);
    }
  }
};
}
