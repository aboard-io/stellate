// A VERY LONG GOODNIGHT (docs/GOODNIGHT.md): the director for Nell and Bert beside the Tape Table.
// Pure C++17, zero allocation on the audio thread, deterministic from song seed and sixteenth index.
#include "TapeNight.h"
#include "Maths.h"
#include "TapeTable.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {

namespace {
constexpr double PI = 3.141592653589793;
constexpr double PI2 = 6.283185307179586;

const char* const TRICK_NAMES[TN_COUNT] = {
    "NEARER", "AWAY", "STEPS", "AFTERYOU", "WINDING", "POLISH", "MOTH", "BASKET"
};

uint32_t mix32(uint32_t x) {
    x ^= x >> 16; x *= 0x7feb352du;
    x ^= x >> 15; x *= 0x846ca68bu;
    return x ^ (x >> 16);
}
double nearer1(double d) {
    d = std::fmod(d, 1.0);
    return d > 0.5 ? d - 1.0 : d < -0.5 ? d + 1.0 : d;
}
float clamp01(float v) { return v < 0.f ? 0.f : v > 1.f ? 1.f : v; }
} // namespace

const char* nightTrickName(int id) {
    return id >= 0 && id < TN_COUNT ? TRICK_NAMES[id] : "";
}

int nightTrickIndex(const char* name) {
    if (!name) return TN_NONE;
    for (int i = 0; i < TN_COUNT; ++i)
        if (std::strcmp(name, TRICK_NAMES[i]) == 0) return i;
    return TN_NONE;
}

bool TapeNight::isNell(int id) {
    return id == TN_AWAY || id == TN_WINDING || id == TN_MOTH;
}

uint32_t TapeNight::hash(uint32_t seed, int64_t step, uint32_t salt) {
    return mix32(seed * 2654435761u ^ uint32_t(step) * 2246822519u ^ salt * 3266489917u);
}

float TapeNight::envelope(int trick, float u) {
    if (u <= 0.f || u >= 1.f) return 0.f;
    if (trick == TN_WINDING) {
        // Pitch climbs until 0.85 while Nell winds the line, then lets go and settles.
        if (u < 0.85f) { const float x = u / 0.85f; return x * x; }
        return 0.5f + 0.5f * float(s88m::cos(PI * double((u - 0.85f) / 0.15f)));
    }
    if (trick == TN_MOTH) {
        // Reaches out until 0.45, closes hands and holds through 0.90, then lets go.
        if (u < 0.45f) return 0.5f - 0.5f * float(s88m::cos(PI * double(u / 0.45f)));
        if (u > 0.90f) return 0.5f + 0.5f * float(s88m::cos(PI * double((u - 0.90f) / 0.10f)));
        return 1.f;
    }
    if (u < 0.15f) return 0.5f - 0.5f * float(s88m::cos(PI * double(u / 0.15f)));
    if (u > 0.80f) return 0.5f + 0.5f * float(s88m::cos(PI * double((u - 0.80f) / 0.20f)));
    return 1.f;
}

void TapeNight::prepare(double rate) {
    sr = std::max(8000.0, rate);
    wasOn = false;
    lastSeed = 7;
    reset();
}

void TapeNight::reset(bool keepQueued) {
    const int savedManual = keepQueued ? pendingManual : TN_NONE;
    const int savedKnock = keepQueued ? knockAt : -1;
    curStep = freeStep = 0;
    lastQ = -1;
    stepDue = false;
    sampleIdx = 0;
    laps = 0;
    clockMin = 0;
    asleep = false;
    nell = Actor {};
    bert = Actor {};
    lastStartStep = -100;
    for (double& c : cooldownUntil) c = 0;
    pendingManual = savedManual;
    dress = 0;
    dressLap = 0;
    bertIn = true;
    bertQuietSteps = 0;
    dyingEcho = false;
    silentEchoSteps = 0;
    hasStone = false;
    stoneCm = 0;
    stepsStopCount = 0;
    lastStepsStopX = 125;
    manualTail = false;
    mothHolding = false;
    mothPos = 0;
    for (float& e : mothEnv) e = 1.f;
    mothBin = -1;
    for (float& v : binPeak) v = 0;
    lapBinSum = 0; lapBinCount = 0; lapMean = 0;
    for (uint8_t& c : accentStreak) c = 0;
    mothCandidate = -1;
    polishEffect = 0;
    polishBase = 0;
    polishCleaned = false;
    pegResidual = 0;
    pegResidualHead = 2;
    knockAt = savedKnock;
    qSamples = 0; qFbSq = qMicSq = qSpkSq = 0;
    for (double& v : qHeadSq) v = 0;
    sent = heard = prevReply = replyAcc = 0;
    replyTick = 0;
    louderStreak = sustainStreak = bothHeadsHits = bothHeadsQuiet = faintStreak = 0;
    for (float& v : howlBuf) v = 0;
    howlAt = 0; howlHalf = false; howlAcc = 0;
    howlHz = prevHowlHz = 0; howlStreak = 0;
    live = NightOutputs {};
    for (float& v : smHeadShift) v = 0;
    smSpeedPull = smLossLevel = smSpkTurn = smMicDx = smMicDy = 0;
    smNellDx = smNellDy = smNellTurn = smBertDx = smBertDy = smBertTurn = 0;
    secondPlayHead = 2;
    lapStepsNow = 64;
    snap = NightStatus {};
    snapWalkN = 0;
}

void TapeNight::triggerNow(int trickId) {
    if (trickId >= 0 && trickId < TN_COUNT) pendingManual = trickId;
}

void TapeNight::knock() {
    knockAt = 0;
    bertIn = false;
    bertQuietSteps = 0;
}

float TapeNight::knockSample() {
    if (knockAt < 0) return 0.f;
    const double t = double(knockAt) / sr;
    const double dur = 0.045;
    if (++knockAt >= knockLen || t >= dur) { knockAt = -1; return 0.f; }
    const double atk = t < 0.0015 ? t / 0.0015 : 1.0;
    const double endFade = 1.0 - s88m::pow(t / dur, 4.0);
    const double m1 = 0.56 * s88m::exp(-t / 0.0115) * s88m::sin(PI2 * 330.0 * t);
    const double m2 = 0.34 * s88m::exp(-t / 0.0065) * s88m::sin(PI2 * 760.0 * t);
    const double m3 = 0.16 * s88m::exp(-t / 0.0022) * s88m::sin(PI2 * 2150.0 * t);
    return float(0.62 * atk * endFade * (m1 + m2 + m3));
}

// While Nell holds the caught accent between her fingers, smoothly duck that spot out of playback.
// When she lets go, the accent comes straight back with no click added.
float TapeNight::mothGain(double headPhase, int headIdx, const NightSettings& cfg) {
    if (headIdx < 0 || headIdx >= 4) return 1.f;
    if (!cfg.on || (cfg.stay && !manualActive())) {
        mothEnv[headIdx] = 1.f;
        return 1.f;
    }
    const double halfWidth = 2.5 / double(mothBins);
    const bool caught = mothHolding && std::fabs(nearer1(headPhase - mothPos)) < halfWidth;
    const float target = caught ? 0.f : 1.f;
    const float kg = 1.f - float(s88m::exp(-1.0 / (0.004 * sr)));
    float& e = mothEnv[headIdx];
    e += (target - e) * kg;
    if (std::fabs(e - target) < 1e-5f) e = target;
    return e;
}

void TapeNight::stepSample(const NightSettings& cfg, const SampleIn& in) {
    if (!cfg.on) {
        if (wasOn) { reset(false); wasOn = false; }
        live = NightOutputs {};
        return;
    }
    if (!wasOn) {
        reset(true);
        wasOn = true;
        lastSeed = cfg.seed;
    }
    lastSeed = cfg.seed;
    homeSpkX = in.baseSpkX; homeSpkY = in.baseSpkY;
    homeMicX = in.baseMicX; homeMicY = in.baseMicY;
    lapStepsNow = std::max(4.0, in.lapSteps);

    // Advance sixteenth timeline (song's clock while playing, tempo-paced while stopped)
    if (in.playing) {
        curStep = in.step;
        freeStep = curStep;
    } else {
        freeStep += 1.0 / std::max(1.0, in.sps);
        curStep = freeStep;
    }
    const int64_t q = int64_t(std::floor(curStep + 1e-9));
    if (q != lastQ) {
        if (lastQ < 0 || q > lastQ) stepDue = true;
        lastQ = q;
    }

    // Track laps and the kitchen clock: five minutes a lap, so five o'clock (540) is lap 108.
    if (!cfg.stay) {
        laps += in.travelDelta;
        const int mins = std::min(540, int(std::floor(laps * 5.0)));
        if (mins > clockMin) clockMin = mins;
        if (clockMin >= 540) {
            asleep = true;
            bertIn = false;
            // At five both Nell and Bert stop their own tricks.
            if (nell.trick != TN_NONE && !nell.manual) { nell.trick = TN_NONE; nell.amount = 0.f; }
            if (bert.trick != TN_NONE && !bert.manual) { bert.trick = TN_NONE; bert.amount = 0.f; }
        }
        // Residual AFTERYOU peg offset returns gradually over ~4 laps.
        if (pegResidual > 0.f && bert.trick != TN_AFTERYOU) {
            const float stepBack = float(0.5 / std::max(4.0, lapStepsNow)) / 4.0f;
            pegResidual = std::max(0.f, pegResidual - float(in.travelDelta) * stepBack);
        }
    }

    // Track loop phase bins for MOTH (same loud accent 4 times round; repeatable later in the night)
    if (!cfg.stay && cfg.tricks[TN_MOTH] && nell.trick != TN_MOTH) {
        const int b = int(std::floor(in.playPhase * mothBins)) & (mothBins - 1);
        if (b != mothBin) {
            if (mothBin >= 0) {
                const float pk = binPeak[mothBin];
                lapBinSum += pk;
                if (++lapBinCount >= mothBins) {
                    lapMean = lapBinSum / float(mothBins);
                    lapBinSum = 0; lapBinCount = 0;
                }
                const float ref = lapMean > 0.005f ? lapMean : (lapBinCount > 0 ? lapBinSum / float(lapBinCount) : 0.f);
                if (pk > 0.10f && pk > ref * 1.40f) {
                    if (accentStreak[mothBin] < 10) ++accentStreak[mothBin];
                    if (accentStreak[mothBin] >= 4 && mothCandidate < 0) mothCandidate = mothBin;
                } else {
                    accentStreak[mothBin] = 0;
                    if (mothCandidate == mothBin) mothCandidate = -1;
                }
                binPeak[mothBin] = 0.f;
            }
            mothBin = b;
        }
        if (in.fbPeak > binPeak[b]) binPeak[b] = in.fbPeak;
    }

    // Accumulate sixteenth RMS meters
    qSamples += 1.0;
    qFbSq += double(in.fbPeak) * double(in.fbPeak);
    for (int h = 0; h < 4; ++h) qHeadSq[h] += double(in.headAbs[h]) * double(in.headAbs[h]);

    // Identify the second TH_PLAY head (for AFTERYOU)
    int playFound = 0;
    secondPlayHead = -1;
    for (int h = 0; h < 4; ++h) {
        if (in.headKind[h] == TH_PLAY) {
            if (playFound == 1) { secondPlayHead = h; break; }
            ++playFound;
        }
    }
    ++sampleIdx;
}

void TapeNight::observeAir(const NightSettings& cfg, float spkOut, float micL, float micR) {
    if (!cfg.on) return;
    const float m = 0.5f * (micL + micR);
    qSpkSq += double(spkOut) * double(spkOut);
    qMicSq += double(m) * double(m);
    // 2x downsampled mic ring buffer for autocorrelation howl detection
    if (!howlHalf) {
        howlAcc = m;
        howlHalf = true;
    } else {
        howlBuf[howlAt] = 0.5f * (howlAcc + m);
        howlAt = (howlAt + 1) & (howlN - 1);
        howlHalf = false;
    }
}

float TapeNight::measureHowl() const {
    const double sr2 = sr * 0.5;
    constexpr int W = 256;
    const int minLag = std::max(8, int(sr2 / 2400.0));
    const int maxLag = std::min(howlN - W - 2, int(sr2 / 100.0));
    if (maxLag <= minLag) return 0.f;

    auto at = [&](int ago) { return howlBuf[(howlAt - 1 - ago) & (howlN - 1)]; };
    double e0 = 0;
    for (int i = 0; i < W; ++i) { const double x = at(i); e0 += x * x; }
    if (std::sqrt(e0 / W) < 0.012) return 0.f;

    float corr[howlN / 2] = {};
    float maxC = 0.f;
    for (int L = minLag; L <= maxLag; ++L) {
        double dot = 0, eL = 0;
        for (int i = 0; i < W; ++i) {
            const double a = at(i), b = at(i + L);
            dot += a * b;
            eL += b * b;
        }
        const float c = float(dot / std::sqrt(e0 * eL + 1e-18));
        corr[L] = c;
        if (c > maxC) maxC = c;
    }
    if (maxC < 0.78f) return 0.f;

    // First strong local maximum >= 90% of maxC avoids octave-down subharmonic errors.
    int bestL = -1;
    const float thresh = std::max(0.78f, maxC * 0.90f);
    for (int L = minLag + 1; L < maxLag; ++L) {
        if (corr[L] >= thresh && corr[L] >= corr[L - 1] && corr[L] >= corr[L + 1]) {
            bestL = L;
            break;
        }
    }
    if (bestL < 0) return 0.f;
    const double a = corr[bestL - 1], b = corr[bestL], c = corr[bestL + 1];
    const double denom = a - 2.0 * b + c;
    const double shift = std::fabs(denom) > 1e-9 ? std::clamp(0.5 * (a - c) / denom, -0.5, 0.5) : 0.0;
    return float(sr2 / (double(bestL) + shift));
}

void TapeNight::startActor(Actor& a, int id, double step, double dur, bool manual) {
    a.trick = id;
    a.since = step;
    a.duration = dur;
    a.amount = 0.f;
    a.manual = manual;
    if (!manual) lastStartStep = step;
}

// Bert puts on one thing more, spread across the night: at least 16 laps apart,
// and the hat (6th garment) never before four o'clock (clock 480).
void TapeNight::putOn() {
    if (dress >= 6 || laps < dressLap) return;
    if (dress == 5 && clockMin < 480) return;
    ++dress;
    dressLap = laps + 16.0;
}

void TapeNight::onSixteenth(const NightSettings& cfg, const SampleIn& in) {
    const double step = std::floor(curStep + 1e-9);
    const double n = std::max(1.0, qSamples);
    const float fbRms = float(std::sqrt(qFbSq / n));
    const float micRms = float(std::sqrt(qMicSq / n));
    const float spkRms = float(std::sqrt(qSpkSq / n));
    float headRms[4] = {};
    for (int h = 0; h < 4; ++h) headRms[h] = float(std::sqrt(qHeadSq[h] / n));
    qSamples = 0; qFbSq = qMicSq = qSpkSq = 0;
    for (double& v : qHeadSq) v = 0;

    // Gentle decay of polishEffect over ~45 seconds so heads can gradually gather oxide again
    if (polishEffect > 0.f && bert.trick != TN_POLISH) polishEffect = std::max(0.f, polishEffect - 0.0025f);

    // Handle manual trigger (night.do) even when stay is on
    if (pendingManual != TN_NONE) {
        const int id = pendingManual;
        pendingManual = TN_NONE;
        static constexpr double DURS[TN_COUNT] = { 20, 20, 24, 24, 16, 14, 18, 20 };
        Actor& who = isNell(id) ? nell : bert;
        startActor(who, id, curStep, DURS[id], true);
        if (cfg.stay) manualTail = true;
        if (!isNell(id)) { bertIn = false; bertQuietSteps = 0; }
        if (id == TN_MOTH) {
            // Aim at the spot that reaches playback right when she closes her hands (~10 sixteenths ahead)
            double spot = in.playPhase + (in.way >= 0 ? 1.0 : -1.0) * (10.0 / std::max(4.0, lapStepsNow));
            spot -= std::floor(spot);
            mothPos = spot;
            mothHolding = false;
        }
        if (id == TN_POLISH) {
            polishCleaned = false;
            polishBase = polishEffect;
        }
    }

    // With stay on, do nothing automatically (clear any non-manual actor cleanly)
    if (cfg.stay) {
        if (nell.trick != TN_NONE && !nell.manual) nell.trick = TN_NONE;
        if (bert.trick != TN_NONE && !bert.manual) bert.trick = TN_NONE;
        howlHz = 0.f;
        if (bert.trick == TN_NONE && knockAt < 0 && !asleep) {
            if (++bertQuietSteps >= 6) bertIn = true;
        }
        return;
    }

    // Update sent / heard meters (calibrate mic level across the 3 m hump so a fresh reply reads ~0.55 * sent)
    const float sendNow = clamp01(std::max(spkRms * 1.4f, fbRms * 1.2f));
    const float replyNow = clamp01(in.hasAir ? micRms * 2.2f : fbRms * 1.2f);
    if (sendNow > sent) sent += (sendNow - sent) * 0.65f;
    else sent *= (replyNow < 0.001f ? 0.985f : 0.994f);
    if (sent < 1e-4f) sent = 0.f;
    heard += (replyNow - heard) * (replyNow > heard ? 0.55f : 0.35f);
    if (heard < 1e-4f) heard = 0.f;

    // Track whether Bert is indoors with his door shut
    if (asleep || bert.trick != TN_NONE || knockAt >= 0 || heard > 0.025f || sent > 0.04f) {
        bertIn = false;
        bertQuietSteps = 0;
    } else if (heard < 0.012f && sent < 0.025f) {
        if (++bertQuietSteps >= 6) bertIn = true;
    }

    // Track dying echo -> revived -> Bert dresses (only if playback itself genuinely revives, never on unrevived fadeout)
    if (sent > 0.04f && heard > 0.001f && heard < 0.25f * sent && fbRms < 0.26f * sent) {
        dyingEcho = true;
        silentEchoSteps = 0;
    } else if (dyingEcho && fbRms > std::max(0.30f * sent, 0.045f)) {
        dyingEcho = false;
        silentEchoSteps = 0;
        putOn();
    } else if (dyingEcho && fbRms < 0.005f && heard < 0.005f) {
        if (++silentEchoSteps >= 4) { dyingEcho = false; silentEchoSteps = 0; }
    }

    // Track 3 consecutive louder replies (AWAY)
    replyAcc = std::max(replyAcc, replyNow);
    const int winSteps = std::max(2, std::min(4, int(std::round(lapStepsNow / 8.0))));
    if (++replyTick >= winSteps) {
        if (prevReply > 0.012f && replyAcc > prevReply * 1.04f && replyAcc > 0.03f) {
            ++louderStreak;
        } else if (replyAcc <= prevReply * 1.01f) {
            louderStreak = 0;
        }
        prevReply = replyAcc;
        replyAcc = 0.f;
        replyTick = 0;
    }

    // Track sustained sound > 2 beats (8 sixteenths) for WINDING
    if (fbRms > 0.025f) ++sustainStreak;
    else sustainStreak = 0;

    // Track two playback heads sounding together for AFTERYOU (rhythmic hits within a bar count)
    int hA = -1, hB = -1;
    for (int h = 0; h < 4; ++h) if (in.headKind[h] == TH_PLAY) { if (hA < 0) hA = h; else if (hB < 0) hB = h; }
    if (hA >= 0 && hB >= 0 && headRms[hA] > 0.02f && headRms[hB] > 0.02f) {
        const float lo = std::min(headRms[hA], headRms[hB]), hi = std::max(headRms[hA], headRms[hB]);
        if (lo > hi * 0.15f) { ++bothHeadsHits; bothHeadsQuiet = 0; }
        else if (++bothHeadsQuiet > 16) bothHeadsHits = 0;
    } else if (++bothHeadsQuiet > 16) {
        bothHeadsHits = 0;
    }

    // Track steady howl for STEPS
    howlHz = in.hasAir ? measureHowl() : 0.f;
    if (howlHz > 0.f && prevHowlHz > 0.f && std::fabs(howlHz - prevHowlHz) / prevHowlHz < 0.08f) {
        ++howlStreak;
    } else if (howlHz > 0.f) {
        howlStreak = 1;
    } else {
        howlStreak = 0;
    }
    prevHowlHz = howlHz;

    // Oxide on playback head for POLISH: never by itself on a silent tape
    const bool tapeHasSound = fbRms > 0.015f || heard > 0.015f || sent > 0.03f;
    const float effMicrons = in.playCaked + in.playDirt * 24.f * (1.f - polishEffect);
    const double gapFrames = TapeTable::lossFrames(effMicrons, std::max(2.0, in.speed), sr);
    const bool needsPolish = tapeHasSound && gapFrames >= 0.45 && effMicrons >= 2.0f;

    // Dying (NEARER) vs nearly worn away (BASKET): NEARER always wins on a fading reply; BASKET waits for nearly gone / worn
    if (sent > 0.03f && heard < 0.16f * sent) {
        if (faintStreak < 64) ++faintStreak;
    } else if (heard >= 0.18f * sent || sent <= 0.02f) {
        faintStreak = 0;
    }
    const bool dying = sent > 0.04f && heard > 0.001f && heard < 0.25f * sent;
    const bool nearlyWorn = (in.left < 0.85f && sent > 0.02f)
                         || (sent > 0.03f && heard > 0.0002f && heard < 0.16f * sent && faintStreak >= 3);

    const auto canRun = [&](int id) {
        return cfg.tricks[id] != 0 && step >= cooldownUntil[id];
    };

    // Nell's turn (at most one trick at a time, with rest; stops at 5:00)
    if (!asleep && nell.trick == TN_NONE && step >= nell.restUntil && step >= lastStartStep + 4.0) {
        bool mothReady = false;
        double mothSpot = 0.0;
        if (canRun(TN_MOTH) && mothCandidate >= 0) {
            mothSpot = (double(mothCandidate) + 0.5) / double(mothBins);
            double ahead = in.way >= 0 ? (mothSpot - in.playPhase) : (in.playPhase - mothSpot);
            ahead -= std::floor(ahead);
            const double sa = ahead * lapStepsNow;
            // Time the start so the accent reaches playback right while her hands are closed (u in [0.45, 0.90] of 18 = 8.1..16.2)
            mothReady = (sa >= 8.5 && sa <= 14.5) || (sa + lapStepsNow >= 8.5 && sa + lapStepsNow <= 14.5);
        }
        if (mothReady) {
            mothPos = mothSpot;
            mothHolding = false;
            mothCandidate = -1;
            for (uint8_t& c : accentStreak) c = 0;
            startActor(nell, TN_MOTH, step, 18.0, false);
        } else if (canRun(TN_AWAY) && louderStreak >= 3 && in.hasAir) {
            louderStreak = 0;
            startActor(nell, TN_AWAY, step, 20.0, false);
        } else if (canRun(TN_WINDING) && sustainStreak > 8) {
            sustainStreak = 0;
            startActor(nell, TN_WINDING, step, 16.0, false);
        }
    }

    // Bert's turn (at most one trick at a time, with rest, staggered from Nell; stops at 5:00 too)
    if (!asleep && bert.trick == TN_NONE && step >= bert.restUntil && step >= lastStartStep + 4.0) {
        if (canRun(TN_STEPS) && howlStreak >= 4 && in.hasAir) {
            howlStreak = 0;
            bertIn = false;
            startActor(bert, TN_STEPS, step, 24.0, false);
        } else if (canRun(TN_POLISH) && needsPolish) {
            polishCleaned = false;
            polishBase = polishEffect;
            bertIn = false;
            startActor(bert, TN_POLISH, step, 14.0, false);
        } else if (canRun(TN_AFTERYOU) && bothHeadsHits >= 2 && secondPlayHead >= 0) {
            bothHeadsHits = 0; bothHeadsQuiet = 0;
            bertIn = false;
            startActor(bert, TN_AFTERYOU, step, 24.0, false);
        } else if (canRun(TN_NEARER) && dying && in.hasAir) {
            bertIn = false;
            startActor(bert, TN_NEARER, step, 20.0, false);
        } else if (canRun(TN_BASKET) && nearlyWorn) {
            bertIn = false;
            startActor(bert, TN_BASKET, step, 20.0, false);
        }
    }
}

void TapeNight::updateTargets(const NightSettings& cfg, const SampleIn& in) {
    auto advance = [&](Actor& a, uint32_t salt) {
        if (a.trick == TN_NONE) { a.amount = 0.f; return; }
        const double elapsed = curStep - a.since;
        const float u = a.duration > 0 ? float(elapsed / a.duration) : 1.f;
        if (u >= 1.f) {
            const int finished = a.trick;
            const bool wasManual = a.manual;
            a.trick = TN_NONE;
            a.amount = 0.f;
            a.manual = false;
            if (!wasManual) {
                const uint32_t r = hash(cfg.seed, int64_t(curStep), salt);
                a.restUntil = curStep + 8.0 + double(r % 9u);
                cooldownUntil[finished] = curStep + 24.0;
            }
            if (finished == TN_MOTH) mothHolding = false;
            if (finished == TN_STEPS) {
                ++stepsStopCount;
                if (stepsStopCount >= 2 && !hasStone) {
                    hasStone = true;
                    stoneCm = float(std::round(lastStepsStopX * 10.0) / 10.0);
                }
            }
            return;
        }
        a.amount = envelope(a.trick, u);
    };

    advance(nell, 11u);
    advance(bert, 23u);

    // Compute raw target outputs from active actors
    float tHead[4] = {};
    if (!cfg.stay && pegResidual > 0.f && pegResidualHead >= 0 && pegResidualHead < 4) {
        tHead[pegResidualHead] = pegResidual;
    }
    float tSpeed = 0.f;
    float tLoss = 0.f;
    float tSpkTurn = 0.f;
    float tMicDx = 0.f, tMicDy = 0.f;
    float tNellDx = 0.f, tNellDy = 0.f, tNellTurn = 0.f;
    float tBertDx = 0.f, tBertDy = 0.f, tBertTurn = 0.f;
    bool nellMoves = false, bertMoves = false;
    mothHolding = false;

    if (!cfg.stay || manualActive()) {
        // Nell's actions
        if (nell.trick == TN_AWAY) {
            tSpkTurn += 0.5f * nell.amount; // turns pram to empty countryside (+180 deg)
            nellMoves = nell.amount > 0.02f && nell.amount < 0.98f;
        } else if (nell.trick == TN_WINDING) {
            tSpeed = 0.20f * nell.amount; // pitch climbs until 0.85, then lets go and settles
            tNellDx = -12.f * nell.amount;
            nellMoves = nell.amount > 0.02f;
        } else if (nell.trick == TN_MOTH) {
            const float u = nell.duration > 0 ? std::clamp(float((curStep - nell.since) / nell.duration), 0.f, 1.f) : 0.f;
            mothHolding = (u >= 0.45f && u < 0.92f);
            tNellDx = 15.f * nell.amount;
            nellMoves = nell.amount > 0.02f;
        }

        // At 5:00 AM Nell sleeps beside the pram (on the left) and Bert turns the horn away from her (300 deg)
        if (asleep && !cfg.stay) {
            const float awayFromNell = 300.f / 360.f;
            tSpkTurn = float(nearer1(double(awayFromNell) - double(in.baseSpkTurn)));
        }

        // Bert's actions
        if (bert.trick == TN_NEARER) {
            const float dx = in.baseSpkX - in.baseMicX;
            const float dy = in.baseSpkY - in.baseMicY;
            const float dist = std::max(1.f, float(s88m::hypot(dx, dy)));
            const float pull = std::min(dist * 0.32f, 75.f) * bert.amount;
            tMicDx = (dx / dist) * pull;
            tMicDy = (dy / dist) * pull;
            tBertDx = tMicDx * 0.85f;
            tBertDy = tMicDy * 0.85f;
            bertMoves = bert.amount > 0.02f;
        } else if (bert.trick == TN_STEPS) {
            const float u = bert.duration > 0 ? std::clamp(float((curStep - bert.since) / bert.duration), 0.f, 1.f) : 0.f;
            const int idx = std::min(3, int(u * 4.f));
            static constexpr float SX[4] = { -16.f, 18.f, -32.f, 24.f };
            static constexpr float SY[4] = { 14.f, -14.f, 22.f, -18.f };
            const float edge = std::min(1.f, std::min(u * 8.f, (1.f - u) * 8.f));
            tMicDx = SX[idx] * edge;
            tMicDy = SY[idx] * edge;
            tBertDx = tMicDx;
            tBertDy = tMicDy;
            lastStepsStopX = in.baseMicX + SX[3];
            bertMoves = edge > 0.05f;
        } else if (bert.trick == TN_AFTERYOU && secondPlayHead >= 0 && secondPlayHead < 4) {
            // Slide Bert's playback peg along by one sixteenth; leave it a little moved afterwards.
            const float full = float(1.0 / std::max(4.0, lapStepsNow));
            if (!cfg.stay && bert.amount > 0.7f) {
                pegResidual = full * 0.5f;
                pegResidualHead = secondPlayHead;
            }
            tHead[secondPlayHead] = std::max(cfg.stay ? 0.f : pegResidual, full * bert.amount);
            tBertDx = -18.f * bert.amount;
            bertMoves = bert.amount > 0.02f && bert.amount < 0.98f;
        } else if (bert.trick == TN_POLISH) {
            // Clears the head from 0.65, while he rubs, not before he lifts his shirt.
            const float u = bert.duration > 0 ? std::clamp(float((curStep - bert.since) / bert.duration), 0.f, 1.f) : 0.f;
            if (u >= 0.65f) {
                if (!polishCleaned) { live.cleanHeads = true; polishCleaned = true; }
                const float w = std::clamp((u - 0.65f) / 0.25f, 0.f, 1.f);
                polishEffect = std::max(polishEffect, polishBase + (1.f - polishBase) * w);
            }
            tBertDx = -35.f * bert.amount;
            bertMoves = bert.amount > 0.02f;
        } else if (bert.trick == TN_BASKET) {
            tLoss = 0.85f * bert.amount;
            tBertDx = -22.f * bert.amount;
            bertMoves = bert.amount > 0.02f && bert.amount < 0.98f;
        }
    }

    // Grid-rate smoothing (~20 ms time constant -> zero clicks, exact across any block size)
    const float kg = 1.f - float(s88m::exp(-double(grid) / (0.022 * sr)));
    for (int h = 0; h < 4; ++h) {
        smHeadShift[h] += (tHead[h] - smHeadShift[h]) * kg;
        live.headShift[h] = std::fabs(smHeadShift[h]) < 1e-6f ? 0.f : smHeadShift[h];
    }
    smSpeedPull += (tSpeed - smSpeedPull) * kg;
    live.speedPull = std::fabs(smSpeedPull) < 1e-6f ? 0.f : smSpeedPull;
    smLossLevel += (tLoss - smLossLevel) * kg;
    live.lossLevel = std::fabs(smLossLevel) < 1e-6f ? 0.f : smLossLevel;
    live.dirtScale = 1.f - polishEffect;
    smSpkTurn += (tSpkTurn - smSpkTurn) * kg;
    smMicDx += (tMicDx - smMicDx) * kg;
    smMicDy += (tMicDy - smMicDy) * kg;
    live.speakerTurnOff = std::fabs(smSpkTurn) < 1e-5f ? 0.f : smSpkTurn;
    live.micDx = std::fabs(smMicDx) < 1e-4f ? 0.f : smMicDx;
    live.micDy = std::fabs(smMicDy) < 1e-4f ? 0.f : smMicDy;
    live.airActive = live.speakerTurnOff != 0.f || live.micDx != 0.f || live.micDy != 0.f;

    smNellDx += (tNellDx - smNellDx) * kg;
    smNellDy += (tNellDy - smNellDy) * kg;
    smNellTurn += (tNellTurn - smNellTurn) * kg;
    smBertDx += (tBertDx - smBertDx) * kg;
    smBertDy += (tBertDy - smBertDy) * kg;
    smBertTurn += (tBertTurn - smBertTurn) * kg;
    if (std::fabs(smNellDx) < 1e-3f) smNellDx = 0.f;
    if (std::fabs(smNellDy) < 1e-3f) smNellDy = 0.f;
    if (std::fabs(smBertDx) < 1e-3f) smBertDx = 0.f;
    if (std::fabs(smBertDy) < 1e-3f) smBertDy = 0.f;
    live.nellDx = smNellDx; live.nellDy = smNellDy; live.nellTurnOff = smNellTurn;
    live.bertDx = smBertDx; live.bertDy = smBertDy; live.bertTurnOff = smBertTurn;
    live.nellMoving = nellMoves; live.bertMoving = bertMoves;

    // Under Stay, keep the night path alive until a manual trick's smooth release has completely settled.
    if (manualTail && nell.trick == TN_NONE && bert.trick == TN_NONE && pendingManual == TN_NONE) {
        bool anyShift = false;
        for (float v : live.headShift) if (v != 0.f) anyShift = true;
        bool anyMoth = false;
        for (float e : mothEnv) if (e < 0.9999f) anyMoth = true;
        if (!live.airActive && live.speedPull == 0.f && live.lossLevel == 0.f && !anyShift && !anyMoth
            && live.nellDx == 0.f && live.nellDy == 0.f && live.bertDx == 0.f && live.bertDy == 0.f
            && polishEffect <= 0.f) {
            manualTail = false;
        }
    }
}

void TapeNight::tickGrid(const NightSettings& cfg, const SampleIn& in) {
    if (!cfg.on) return;
    live.cleanHeads = false;
    if (stepDue || pendingManual != TN_NONE) {
        stepDue = false;
        onSixteenth(cfg, in);
    }
    updateTargets(cfg, in);
}

void TapeNight::standAir(const WalkSet* walk, const AirSettings& base, AirSpeaker* speakers, AirMic* mics) const {
    if (!live.airActive) return;
    if (speakers[0].on) {
        double t = speakers[0].turn + live.speakerTurnOff;
        t -= std::floor(t);
        speakers[0].turn = float(t);
    }
    if (mics[0].on && (live.micDx != 0.f || live.micDy != 0.f)) {
        mics[0].x += live.micDx;
        mics[0].y += live.micDy;
        if (walk && walk->hilly) {
            mics[0].z = float(walk->ground(mics[0].x, mics[0].y) + TapeWalk::micHigh);
        }
    }
    // Recompute diffraction over the hill between moved speaker/mic pair
    if (walk && walk->hilly && speakers[0].on && mics[0].on) {
        const double a[3] = { speakers[0].x, speakers[0].y, speakers[0].z };
        const double b[3] = { mics[0].x, mics[0].y, mics[0].z };
        speakers[0].over[0] = float(walk->over(a, b));
    }
    (void)base;
}

void TapeNight::snapshot(const NightSettings& cfg, const WalkSet* walk, const AirSettings& air, double syncNow) {
    status(cfg, snap);
    if (syncNow >= 0.0) snap.now = syncNow;
    snapWalkN = 0;
    if (!cfg.on) return;
    auto push = [&](int slot, float x, float y, float turnDeg, float moving) {
        if (snapWalkN >= 4) return;
        float* w = snapWalk[snapWalkN++];
        w[0] = float(slot); w[1] = x; w[2] = y; w[3] = turnDeg; w[4] = moving;
    };
    auto wrapDeg = [](float d) { d = std::fmod(d, 360.f); return d < 0.f ? d + 360.f : d; };
    // Walk slots read by the page: 0..3 speakers, 4..5 mics, 6.. things (6 = Nell's wheel, 7 = Bert's wheel).
    if (air.speakers[0].on && live.speakerTurnOff != 0.f) {
        const float turn = wrapDeg((air.speakers[0].turn + live.speakerTurnOff) * 360.f);
        push(0, air.speakers[0].x, air.speakers[0].y, turn, live.nellMoving ? 2.f : 1.f);
    }
    if (air.mics[0].on && (live.micDx != 0.f || live.micDy != 0.f)) {
        push(walkMics, air.mics[0].x + live.micDx, air.mics[0].y + live.micDy, 0.f, live.bertMoving ? 2.f : 1.f);
    }
    if (live.nellDx != 0.f || live.nellDy != 0.f || live.nellMoving) {
        const WalkSpot h = (walk && walk->there[walkWheels]) ? walk->home[walkWheels] : WalkSpot { -155.f, 0.f, 0.f };
        push(walkWheels, h.x + live.nellDx, h.y + live.nellDy, wrapDeg(h.turn + live.nellTurnOff), live.nellMoving ? 2.f : 1.f);
    }
    if (live.bertDx != 0.f || live.bertDy != 0.f || live.bertMoving) {
        const WalkSpot h = (walk && walk->there[walkWheels + 1]) ? walk->home[walkWheels + 1] : WalkSpot { 155.f, 0.f, 0.f };
        push(walkWheels + 1, h.x + live.bertDx, h.y + live.bertDy, wrapDeg(h.turn + live.bertTurnOff), live.bertMoving ? 2.f : 1.f);
    }
}

void TapeNight::readStatus(TapeStatus& st) const {
    st.night = snap;
    for (int k = 0; k < snapWalkN; ++k) {
        const int slot = int(snapWalk[k][0]);
        bool found = false;
        for (int i = 0; i < st.walkers; ++i) {
            if (int(st.walk[i][0]) == slot) {
                for (int j = 1; j < 5; ++j) st.walk[i][j] = snapWalk[k][j];
                found = true;
                break;
            }
        }
        if (!found && st.walkers < walkSlots) {
            float* w = st.walk[st.walkers++];
            for (int j = 0; j < 5; ++j) w[j] = snapWalk[k][j];
        }
    }
}

void TapeNight::status(const NightSettings& cfg, NightStatus& out) const {
    out = NightStatus {};
    if (!cfg.on) return;
    out.on = true;
    out.stay = cfg.stay;
    out.now = curStep;
    out.clock = clockMin;
    out.dress = dress;
    out.asleep = asleep;
    out.nell = { nell.trick, nell.since, nell.duration, nell.amount, false };
    out.bert = { bert.trick, bert.since, bert.duration, bert.amount, bertIn };
    out.hasStone = hasStone;
    out.stone = stoneCm;
    out.heard = clamp01(heard);
    out.sent = clamp01(sent);
    out.howl = howlHz;
    out.laps = laps;
}

} // namespace s88
