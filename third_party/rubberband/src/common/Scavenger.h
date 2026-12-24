/* -*- c-basic-offset: 4 indent-tabs-mode: nil -*-  vi:set ts=8 sts=4 sw=4: */

/*
    Rubber Band Library
    An audio time-stretching and pitch-shifting library.
    Copyright 2007-2024 Particular Programs Ltd.

    This program is free software; you can redistribute it and/or
    modify it under the terms of the GNU General Public License as
    published by the Free Software Foundation; either version 2 of the
    License, or (at your option) any later version.  See the file
    COPYING included with this distribution for more information.

    Alternatively, if you have a valid commercial licence for the
    Rubber Band Library obtained by agreement with the copyright
    holders, you may redistribute and/or modify it under the terms
    described in that licence.

    If you wish to distribute code using the Rubber Band Library
    under terms other than those of the GNU General Public License,
    you must obtain a valid commercial licence before doing so.
*/

#ifndef RUBBERBAND_SCAVENGER_H
#define RUBBERBAND_SCAVENGER_H

#include <vector>
#include <list>
#include <utility>
#include <atomic>
#include <iostream>

#ifndef _MSC_VER
#include <sys/time.h>
#endif

#include "Thread.h"
#include "sysutils.h"
#include "Allocators.h"

//#define DEBUG_SCAVENGER 1

namespace RubberBand {

/**
 * A very simple class that facilitates running things like plugins
 * without locking, by collecting unwanted objects and deleting them
 * after a delay so as to be sure nobody's in the middle of using
 * them.  Requires scavenge() to be called regularly from a non-RT
 * thread.
 *
 * This is currently not at all suitable for large numbers of objects
 * -- it's just a quick hack for use with things like plugins.
 */

template <typename T>
class Scavenger
{
public:
    Scavenger(int sec = 2, int defaultObjectListSize = 200);
    ~Scavenger();

    /**
     * Call from an RT thread etc., to pass ownership of t to us.
     * Only one thread should be calling this on any given scavenger.
     */
    void claim(T *t);

    /**
     * Call from a non-RT thread.
     * Only one thread should be calling this on any given scavenger.
     */
    void scavenge(bool clearNow = false);

protected:
    struct ObjectTimePair {
        std::atomic<T *> object;
        std::atomic<int> time;
        ObjectTimePair() : object(nullptr), time(0) { }
    };
    typedef std::vector<ObjectTimePair> ObjectTimeList;
    ObjectTimeList m_objects;
    int m_sec;

    // Fixed size and preallocated, so that claim() never allocates
    typedef std::vector<T *> ObjectList;
    ObjectList m_excess;
    std::atomic<size_t> m_excessHead;
    std::atomic<size_t> m_excessTail;
    std::atomic<int> m_lastExcess;
    void pushExcess(T *);
    void clearExcess(int);

    std::atomic<unsigned int> m_claimed;
    std::atomic<unsigned int> m_scavenged;
    std::atomic<unsigned int> m_asExcess;
};


/**
 * A wrapper to permit arrays allocated with new[] to be scavenged.
 */

template <typename T>
class ScavengerArrayWrapper
{
public:
    ScavengerArrayWrapper(T *array) : m_array(array) { }
    ~ScavengerArrayWrapper() { delete[] m_array; }

private:
    T *m_array;
};


/**
 * A wrapper to permit arrays allocated with the Allocators functions
 * to be scavenged.
 */

template <typename T>
class ScavengerAllocArrayWrapper
{
public:
    ScavengerAllocArrayWrapper(T *array) : m_array(array) { }
    ~ScavengerAllocArrayWrapper() { deallocate<T>(m_array); }

private:
    T *m_array;
};


template <typename T>
Scavenger<T>::Scavenger(int sec, int defaultObjectListSize) :
    m_objects(defaultObjectListSize),
    m_sec(sec),
    m_excess(64, nullptr),
    m_excessHead(0),
    m_excessTail(0),
    m_lastExcess(0),
    m_claimed(0),
    m_scavenged(0),
    m_asExcess(0)
{
}

template <typename T>
Scavenger<T>::~Scavenger()
{
    for (size_t i = 0; i < m_objects.size(); ++i) {
        T *ot = m_objects[i].object.exchange(nullptr);
        if (ot) {
            delete ot;
            ++m_scavenged;
        }
    }

    clearExcess(0);
}

template <typename T>
void
Scavenger<T>::claim(T *t)
{
    struct timeval tv;
    (void)gettimeofday(&tv, 0);
    int sec = tv.tv_sec;

    for (size_t i = 0; i < m_objects.size(); ++i) {
        ObjectTimePair &pair = m_objects[i];
        if (pair.object.load(std::memory_order_relaxed) != nullptr) {
            continue;
        }
        // Be sure to set time first
        pair.time.store(sec, std::memory_order_relaxed);
        T *expected = nullptr;
        if (pair.object.compare_exchange_strong(expected, t,
                                                std::memory_order_release,
                                                std::memory_order_relaxed)) {
            ++m_claimed;
            return;
        }
    }

#ifdef DEBUG_SCAVENGER
    std::cerr << "WARNING: Scavenger::claim(" << t << "): run out of slots (at "
              << m_objects.size() << "), using excess list" << std::endl;
#endif
    pushExcess(t);
}

template <typename T>
void
Scavenger<T>::scavenge(bool clearNow)
{
#ifdef DEBUG_SCAVENGER
    std::cerr << "Scavenger::scavenge: claimed " << m_claimed << ", scavenged " << m_scavenged << ", cleared as excess " << m_asExcess << std::endl;
#endif

    if (m_scavenged.load() >= m_claimed.load()) return;

    struct timeval tv;
    (void)gettimeofday(&tv, 0);
    int sec = tv.tv_sec;
    bool anything = false;

    for (size_t i = 0; i < m_objects.size(); ++i) {
        ObjectTimePair &pair = m_objects[i];
        if (pair.object.load(std::memory_order_acquire) == nullptr) {
            continue;
        }
        if (clearNow || pair.time.load(std::memory_order_relaxed) + m_sec < sec) {
            T *ot = pair.object.exchange(nullptr, std::memory_order_acquire);
            if (ot) {
                delete ot;
                ++m_scavenged;
                anything = true;
            }
        }
    }

    if (clearNow || anything || (sec > m_lastExcess.load() + m_sec)) {
        clearExcess(sec);
    }
}

template <typename T>
void
Scavenger<T>::pushExcess(T *t)
{
    struct timeval tv;
    (void)gettimeofday(&tv, 0);
    m_lastExcess.store(tv.tv_sec, std::memory_order_relaxed);

    size_t head = m_excessHead.load(std::memory_order_relaxed);
    size_t tail = m_excessTail.load(std::memory_order_acquire);
    if (head - tail < m_excess.size()) {
        m_excess[head % m_excess.size()] = t;
        m_excessHead.store(head + 1, std::memory_order_release);
    } else {
        // no room left
        delete t;
        ++m_asExcess;
    }
}

template <typename T>
void
Scavenger<T>::clearExcess(int sec)
{
#ifdef DEBUG_SCAVENGER
    std::cerr << "Scavenger::clearExcess: excess now "
              << (m_excessHead.load() - m_excessTail.load()) << std::endl;
#endif

    size_t tail = m_excessTail.load(std::memory_order_relaxed);
    size_t head = m_excessHead.load(std::memory_order_acquire);
    while (tail != head) {
        delete m_excess[tail % m_excess.size()];
        ++m_asExcess;
        ++tail;
        m_excessTail.store(tail, std::memory_order_release);
    }
    m_lastExcess.store(sec, std::memory_order_relaxed);
}

}

#endif
