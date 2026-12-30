// SPDX-License-Identifier: MIT
#pragma once
#include <array>
#include <atomic>
#include <cstdint>

namespace Clap::AUv2
{
// Publish *after* filling the slot. A suspended writer costs one slot, but
// cannot hold back later MIDI. One consumer reverses each finite batch.
// Tag free-list heads because another producer can recycle the same index
// between our load and CAS. Links are atomic for those speculative reads.
template <class T, uint32_t N> class Incoming
{
  static_assert(std::atomic<uint64_t>::is_always_lock_free);
  static_assert(N > 0 && N < 65536);
  struct Slot
  {
    T event{};
    std::atomic<uint32_t> next{};
  };
  std::array<Slot, N> slots{};
  std::atomic<uint64_t> available{0};
  std::atomic<uint32_t> pending{N};
  static uint32_t index(uint64_t head) { return head & 65535; }
  static uint64_t tag(uint64_t head) { return (head | 65535) + 1; }

public:
  Incoming()
  {
    for (uint32_t i = 0; i < N; ++i) slots[i].next = i + 1;
  }
  bool push(const T &event)
  {
    auto head = available.load();
    uint32_t i;
    do
    {
      i = index(head);
      if (i == N) return false;
    } while (!available.compare_exchange_strong(head, tag(head) | slots[i].next.load()));
    slots[i].event = event;
    auto last = pending.load();
    do { slots[i].next = last; } while (!pending.compare_exchange_strong(last, i));
    return true;
  }
  template <class F> void drain(F consume) { drain(consume, [] {}); }
  template <class F, class Start> void drain(F consume, Start start)
  {
    uint32_t first = N;
    for (auto i = pending.exchange(N); i != N;)
    {
      const auto next = slots[i].next.load();
      slots[i].next = first;
      first = i;
      i = next;
    }
    start();
    while (first != N)
    {
      auto i = first;
      first = slots[i].next.load();
      consume(slots[i].event);
      auto head = available.load();
      do { slots[i].next = index(head); }
      while (!available.compare_exchange_strong(head, tag(head) | i));
    }
  }
};
}
