// SMART MIX's EQ and dynamics (docs/STELLATE88.md 17.3): like the levels, from the notes and the roles alone, by an
// engineer's rules. No sound's make-up is looked into. (With SmartListen.h, a compressor's threshold is set from what was heard.)
//   the EQ         the low end has one or two owners (the kick, the bass; with neither, the part that goes lowest); the
//                  genre (or, failing it, how low the bass goes) says which wins under 60 Hz. Every other part is cut
//                  under its lowest note, and one that plays under 125 Hz with the owners is shelved there. A lesser part
//                  (keys, pad, another) whose range crosses the lead's or the voice's, while both play, is dipped where
//                  the lead's notes carry (their second harmonic). Presence and air by role and genre. Where three or
//                  more parts crowd 125-500 Hz with their notes, the two with most notes there are dipped. Small moves
//                  (6 dB at most), relative to what is there: run twice, the second run changes nothing.
//   the dynamics   a COMPRESSOR's threshold from the part's level by rule (a levelled sound at -20 LUFS, its velocities
//                  and chords), its ratio by role, its attack by role, its release from the notes' spacing and the
//                  tempo; TRANSIENT's attack and sustain by role and genre; a COMPRESSOR added where the velocities
//                  spread wide and the genre allows it. Never a character effect (DRIVE, CRUSHER, a gate).
#pragma once
#include "Eq.h"
#include "Json.h"
#include "Model.h"
#include <vector>

namespace s88 {
namespace smart {

struct Parts;

// octave bands: 32-64 Hz .. 8-16 kHz (the first takes what is under it, the last what is over), their edges a quarter
// tone between B and C, so no note's fundamental sits on one
constexpr int NB = 9;
constexpr double BAND0 = 31.772; // (B0 30.87 Hz and C1 32.70 Hz, between)
inline double bandLo(int b) { return BAND0 * double(1 << b); }
inline double bandMid(int b) { return bandLo(b) * 1.4142135623730951; }
int bandOf(double hz);
extern const char* const BAND_NAMES[NB]; // "31", "63", "125", "250", "500", "1K", "2K", "4K", "8K"
// the strip EQ as a power gain in a band (the mean over the band)
double eqBandPower(const EqSettings& e, int b);

// the plans: on `after` (a copy of the song, changed in place) with their ops (on the song's JSON, doc), and a report
// per track ({t, eq: [{what, from, to, why}], inserts: [...]}); offsetDb: each track's place (its role's, dB)
struct PlanIn {
    const Song& s;
    const Json& doc;
    const Parts& p;
    const Json& profile;           // opts.profile ({eq: {...}, dyn: {...}} from the band's genre; absent: the defaults)
    std::vector<double> offsetDb;  // each track's place in the mix (dB, relative)
};
// the inserts first (the EQ is after them), then the EQ. notes: the song's (the low end's owners, the crowding)
void dynPlan(const PlanIn& in, Song& after, Json& ops, std::vector<Json>& perTrack);
void eqPlan(const PlanIn& in, Song& after, Json& ops, std::vector<Json>& perTrack, Json& notes);

// a track's EQ as a song has it, with a bell (dB, Hz, Q) in its MID; and the bell in words, for the report
Json eqWithBell(const EqSettings& e, double db, double hz, double q);
Json bellNote(double db, double hz, const std::string& why);

} // namespace smart
} // namespace s88
