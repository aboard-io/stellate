// The only translation unit that knows Surge. Both the keyboard and synth
// request the same table. The document holds plain data, never library types.
#include "Model.h"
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
        Tone t;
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

void table(const Scale& s, KeyboardMapping m, Notes& notes) {
    require(s.count > 0 && s.count <= 256 && s.tones.back().cents > 0, "Choose a scale with 1 to 256 steps.");
    for (const auto& t : s.tones) require(t.cents >= 0 && t.cents <= 100000, "Check the scale degrees.");
    require(m.firstMidi >= 0 && m.firstMidi <= m.lastMidi && m.lastMidi <= 127 &&
            m.middleNote >= 0 && m.middleNote <= 127 && m.tuningConstantNote >= 0 && m.tuningConstantNote <= 127 &&
            m.tuningFrequency > 0 && m.tuningFrequency <= 20000, "Check the keyboard range and reference pitch.");
    require(m.count >= 0 && m.count <= 256 && m.octaveDegrees >= 0 && m.octaveDegrees <= 256, "Check the map size and period.");
    for (int d : m.keys) require(d >= -1 && d <= 255, "Check the mapped degrees.");
    if (m.count) {
        // Give Surge the equivalent full cycle for a map that repeats partway through a scale.
        if (!m.octaveDegrees) m.octaveDegrees = s.count;
        if (m.octaveDegrees < s.count && s.count % m.octaveDegrees == 0) {
            const int repeats = s.count / m.octaveDegrees;
            require(repeats * m.count <= 256, "The expanded map exceeds 256 keys.");
            for (int r=1; r<repeats; ++r)
                for (int i=0; i<m.count; ++i) {
                    const int d = m.keys[size_t(i)];
                    m.keys.push_back(d < 0 ? -1 : d + r*m.octaveDegrees);
                }
            m.count *= repeats;
            m.octaveDegrees = s.count;
        }
    }
    const Tuning tuning(s,m);
    int previous = 0;
    while (previous > -256 && !tuning.isMidiNoteMapped(previous)) --previous;
    for (int k=0; k<128; ++k) {
        if (tuning.isMidiNoteMapped(k)) previous = k;
        notes[size_t(k)] = k < m.firstMidi || k > m.lastMidi ? float(k)
            : float(12 * tuning.logScaledFrequencyForMidiNote(previous));
    }
}
} // namespace

bool tuningTable(const Json& j, int key, std::array<float,128>& out) {
    if (!j.isObject()) return false;
    try { table(scaleOf(j),mapOf(j,key),out); return true; }
    catch (const std::exception&) { return false; }
}

namespace {
bool referred(const Json& ref, bool tuned, Notes& t) {
    const double note = ref["n"].num(69), hz = ref["hz"].num(0);
    if (!ref.isObject() || !(hz >= 1 && hz <= 20000) || !(note >= 0 && note <= 127)) return tuned;
    if (!tuned) for (int k=0; k<128; ++k) t[size_t(k)] = float(k);
    int at = 0;
    for (int k=1; k<128; ++k) if (std::fabs(t[size_t(k)]-note) < std::fabs(t[size_t(at)]-note)) at = k;
    const double by = 69 + 12 * std::log2(hz / 440) - double(t[size_t(at)]);
    if (std::fabs(by) < 1e-6) return tuned; // (A 440: not a sample moves)
    for (float& p : t) p = float(double(p) + by);
    return true;
}
}
bool songTable(const Json& song, int key, Notes& out) { return referred(song["ref"], tuningTable(song["tuning"], key, out), out); }
bool trackTable(const Json& song, const Json& tuning, int key, Notes& out) {
    const bool on = tuningTable(tuning, key, out);
    return on && tuning["ref"].integer(-1) >= 0 && tuning["hz"].num(0) > 0 ? true : referred(song["ref"], on, out);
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
