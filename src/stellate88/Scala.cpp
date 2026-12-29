// The only translation unit that knows Surge. Both the keyboard and synth
// request the same table. The document holds plain data, never library types.
#include "Model.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <sstream>
#include <Tunings.h>

namespace s88 {
namespace {
using namespace Tunings;
using Notes = std::array<float,128>;

void require(bool ok, const char* message) {
    if (!ok) throw TuningError(message);
}

Scale scaleOf(const Json& j) {
    Scale s;
    for (const auto& c : j["scale"].items()) {
        Tone t{};
        t.lineno = -1;
        t.cents = c.num(-1);
        t.floatValue = 1 + t.cents / 1200;
        t.type = Tone::kToneCents;
        s.tones.push_back(t);
    }
    s.count = int(s.tones.size());
    return s;
}

KeyboardMapping mapOf(const Json& j, int key) {
    const int root = j["keyed"].integer(0) ? 60 + key : j["root"].integer(60);
    const bool ref = j["ref"].integer(-1) >= 0 && j["hz"].num(0) > 0;
    KeyboardMapping m;
    m.tuningConstantNote = ref ? j["ref"].integer(69) : root;
    m.tuningFrequency = ref ? j["hz"].num(440) : noteHz(root);
    m.tuningPitch = m.tuningFrequency / MIDI_0_FREQ;
    m.middleNote = root;
    m.firstMidi = j["first"].integer(0);
    m.lastMidi = j["last"].integer(127);
    m.octaveDegrees = j["octave"].integer(0);
    for (const auto& d : j["map"].items()) m.keys.push_back(d.integer(-1));
    const int size = j["size"].integer(0);
    require(size >= 0 && size <= 256, "Check the map size.");
    if (size && m.keys.empty()) for (int i=0; i<size; ++i) m.keys.push_back(i);
    if (size) m.keys.resize(size_t(size),-1);
    m.count = int(m.keys.size());
    return m;
}

void table(const Scale& s, KeyboardMapping m, Notes& notes, std::array<bool,128>* plays = nullptr) { // (plays: which keys have a note of their own)
    require(s.count > 0 && s.count <= 256 && s.tones.back().cents > 0, "Choose a scale with 1 to 256 steps.");
    for (const auto& t : s.tones) require(t.cents >= 0 && t.cents <= 100000, "Check the scale degrees.");
    require(m.firstMidi >= 0 && m.firstMidi <= m.lastMidi && m.lastMidi <= 127 &&
            m.middleNote >= 0 && m.middleNote <= 127 && m.tuningConstantNote >= 0 && m.tuningConstantNote <= 127 &&
            m.tuningFrequency > 0 && m.tuningFrequency <= 20000, "Check the keyboard range and reference pitch.");
    require(m.count >= 0 && m.count <= 256 && m.octaveDegrees >= 0 && m.octaveDegrees <= 256, "Check the map size and period.");
    for (int d : m.keys) require(d >= -1 && d <= 255, "Check the mapped degrees.");
    // A map is laid out here, by Scala's own rule, as the page has it (keyPitch in ui/os/music/tuning-line.js): a whole pattern of keys moves
    // by `octaveDegrees` steps of the scale, whatever that is beside the scale's length. Surge's table takes only some of such maps
    // (it moves by the whole scale, or refuses), and none whose pitch is given to a key that plays nothing.
    std::vector<double> mapped; // (the cents over the first step, of each key from FROM; NAN: it plays nothing)
    const int from = -256;
    if (m.count) {
        const int turn = m.octaveDegrees ? m.octaveDegrees : s.count;
        require(std::any_of(m.keys.begin(), m.keys.end(), [](int d) { return d >= 0; }), "Map at least one key.");
        for (int k=from; k<128; ++k) {
            const int i = ((k - m.middleNote) % m.count + m.count) % m.count, d = m.keys[size_t(i)];
            const int deg = (k - m.middleNote - i) / m.count * turn + d, in = (deg % s.count + s.count) % s.count;
            mapped.push_back(d < 0 ? double(NAN) : double((deg - in) / s.count) * s.tones.back().cents + (in ? s.tones[size_t(in - 1)].cents : 0));
        }
    }
    const auto cents = [&](int k) { return mapped[size_t(k - from)]; };
    const bool fixed = m.count && !std::isnan(cents(m.tuningConstantNote)); // (else the first step stands at its own key's pitch)
    const double base = fixed ? 69 + 12 * s88m::log2(m.tuningFrequency / 440) - cents(m.tuningConstantNote) / 100 : m.middleNote;
    const Tuning tuning = m.count ? Tuning() : Tuning(s,m);
    const auto played = [&](int k) { return m.count ? !std::isnan(cents(k)) : tuning.isMidiNoteMapped(k); };
    int previous = 0;
    while (previous > from && !played(previous)) --previous;
    for (int k=0; k<128; ++k) {
        const bool own = played(k);
        if (own) previous = k;
        if (plays != nullptr) (*plays)[size_t(k)] = own;
        notes[size_t(k)] = k < m.firstMidi || k > m.lastMidi ? float(k)
            : m.count ? float(base + cents(previous) / 100) : float(12 * tuning.logScaledFrequencyForMidiNote(previous));
    }
}
} // namespace

bool tuningTable(const Json& j, int key, std::array<float,128>& out) {
    if (!j.isObject()) return false;
    try { table(scaleOf(j),mapOf(j,key),out); return true; }
    catch (const std::exception&) { return false; }
}

namespace {
// Every key moved so that the one nearest the reference's note sounds at its pitch. Which one that is, is asked of the whole tuning,
// past the edge that `first` and `last` give it, and never of a key that has no note (os/music/tuning-line.js: shift, keyNear).
// Keys past the edge are plain ones, and go with the reference as plain ones do.
bool referred(const Json& ref, const Json& tuning, int key, bool tuned, Notes& t) {
    const double note = ref["n"].num(69), hz = ref["hz"].num(0);
    if (!ref.isObject() || !(hz >= 1 && hz <= 20000) || !(note >= 0 && note <= 127)) return tuned;
    if (!tuned) for (int k=0; k<128; ++k) t[size_t(k)] = float(k);
    Notes all = t;
    std::array<bool,128> plays;
    plays.fill(true);
    int first = 0, last = 127;
    if (tuned) {
        KeyboardMapping m = mapOf(tuning, key);
        first = m.firstMidi; last = m.lastMidi;
        m.firstMidi = 0; m.lastMidi = 127;
        table(scaleOf(tuning), m, all, &plays);
    }
    int at = -1;
    for (int k=0; k<128; ++k) if (plays[size_t(k)] && (at < 0 || std::fabs(all[size_t(k)]-note) < std::fabs(all[size_t(at)]-note))) at = k;
    if (at < 0) return tuned;
    const double asked = 69 + 12 * s88m::log2(hz / 440), by = asked - double(all[size_t(at)]);
    const double plain = first > 0 || last < 127 ? asked - note : by;
    if (std::fabs(by) < 1e-6 && std::fabs(plain) < 1e-6) return tuned; // (A 440: not a sample moves)
    for (int k=0; k<128; ++k) t[size_t(k)] = float(double(t[size_t(k)]) + (k < first || k > last ? plain : by));
    return true;
}
}
bool songTable(const Json& song, int key, Notes& out) { const bool on = tuningTable(song["tuning"], key, out); return referred(song["ref"], song["tuning"], key, on, out); }
bool trackTable(const Json& song, const Json& tuning, int key, Notes& out) {
    const bool on = tuningTable(tuning, key, out);
    return on && tuning["ref"].integer(-1) >= 0 && tuning["hz"].num(0) > 0 ? true : referred(song["ref"], tuning, key, on, out);
}

Json scala(const Json& args) {
    Json result = Json::object();
    try {
        Json j = args["tuning"];
        const auto& text = args["text"].str();
        require(text.size() <= 65536, "Choose a Scala file under 64 KiB.");
        if (args["format"].str()=="scl") {
            const auto s = Tunings::parseSCLData(text);
            j = Json::object();
            j.set("name", s.description);
            Json scale = Json::array();
            for (const auto& t : s.tones) scale.push(t.cents);
            j.set("scale", std::move(scale));
            j.set("root",60);
        } else if (args["format"].str()=="kbm") {
            require(j.isObject(),"Open a scale before its keyboard map.");
            // Surge reads the count with atoi, which silently truncates a fractional size.
            std::istringstream lines(text);
            std::string line;
            while (std::getline(lines,line)) {
                if (!line.empty() && line.front()=='!') continue;
                require(line.find('.')==std::string::npos, "The map size must be a whole number.");
                break;
            }
            const auto m = Tunings::parseKBMData(text);
            // A file has an explicit reference. Validate it before mapOf can supply a default.
            require(m.tuningConstantNote >= 0 && m.tuningFrequency > 0, "Check the keyboard reference pitch.");
            j.set("keyed",0);
            j.set("root",m.middleNote);
            j.set("first",m.firstMidi);
            j.set("last",m.lastMidi);
            j.set("ref",m.tuningConstantNote);
            j.set("hz",m.tuningFrequency);
            j.set("octave",m.octaveDegrees);
            j.set("size",m.count);
            Json map = Json::array();
            for (int d : m.keys) map.push(d);
            j.set("map",std::move(map));
        }
        Notes notes{};
        table(scaleOf(j),mapOf(j,args["key"].integer(0)),notes);
        Json values = Json::array();
        for (float pitch : notes) values.push(double(pitch));
        result.set("notes",std::move(values));
        result.set("tuning",std::move(j));
    } catch (const std::exception& e) { result.set("problem",e.what()); }
    return result;
}
} // namespace s88
