// WHAT THE STATUS IS WRITTEN INTO (docs/REST.md). StudioStatus.cpp walks over what the engine has to say, once, in one order. What it
// walks with decides what comes of it:
//   StatusText     the JSON text that the plugin and the tests read
//   StatusNumbers  the numbers alone, each in its own place in a row of words of 32 bits, thirty times a second
//   StatusLayout   what stands at each place: the same text with a mark where a number was. It is made only when the walk took another
//                  way than before (another number of tracks, an effect that has more to say), and ui/status.js reads the numbers by it
// So the text, the numbers and the layout cannot differ in what they hold. The marks (Mark) are read in ui/status.js alone.
#pragma once
#include "Json.h"
#include "NumText.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <string>
#include <unordered_map>
#include <vector>

namespace s88::status {

enum Mark : char {
    M_NUM = 1,    // a number, 32 bits
    M_BIG = 2,    // one of 64, in two places
    M_YES = 3,    // true or false
    M_SAID = 4,   // a number that is compared with one of the song's: to four digits, as the text has it
    M_NTH = 5,    // <n>; a whole number, to be divided by n
    M_NAME = 6,   // [names] which of them; none (-1): null
    M_WORD = 7,   // the number of a text that was sent
    M_JSON = 8,   // the number of a text of JSON that was sent
    M_MAYBE = 14, // whether it is there, then what it is: null when it is not
    M_ROWS = 15,  // <most>; how many there are, then room for the most
    M_EACH = 16,  // <n>; always as many
    M_OPTION = 17 // before a member's name: whether the object has it
};

inline double sane(double v) { return std::isfinite(v) ? v : 0; }

struct StatusText {
    std::string& o;
    char b[96];
    bool full; // (the tape's picture is wanted)
    StatusText(std::string& out, bool tape) : o(out), full(tape) {}
    void operator+=(char c) { o += c; }
    void operator+=(const char* s) { o += s; }
    void num(double v) { o.append(b, size_t(text::number(b, v) - b)); }
    void said(double v) { num(v); }
    void whereabouts(double v) { num(v); }
    void level(double v) { num(v); }
    void db(float v, int n) { nth(v, n); }
    void whole(double v) { o += std::to_string((long long) v); }
    void figures(double v, int digits) { o.append(b, size_t(text::general(b, v, digits) - b)); }
    void thousandths(double v) { o.append(b, size_t(text::thousandths(b, v) - b)); }
    void yes(bool v) { o += v ? "true" : "false"; }
    void nth(double v, int n) { num(std::round(v * n) / n); }
    void nth(float v, int n) { num(std::round(v * float(n)) / float(n)); }
    template <class Names> void name(int i, const Names& names, int) { if (i < 0) { o += "null"; return; } o += '"'; o += names[size_t(i)]; o += '"'; }
    void words(const std::string& w) { // (letters that need no care, as nearly all are, without a document of JSON)
        if (std::all_of(w.begin(), w.end(), [](char c) { return c >= ' ' && c <= '~' && c != '"' && c != '\\'; })) { o += '"'; o += w; o += '"'; }
        else o += Json(w).dump();
    }
    void json(const std::string& j) { o += j; }
    template <class F> void maybe(bool on, F&& f) { if (on) f(); else o += "null"; }
    template <class F> void rows(int n, int, F&& f) { o += '['; for (int i = 0; i < n; ++i) { if (i) o += ','; f(i); } o += ']'; }
    template <class F> void each(int n, F&& f) { rows(n, n, f); }
    template <class F> void option(bool on, const char* key, F&& f) { if (!on) return; o += ",\""; o += key; o += "\":"; f(); }
    // (what is said only now and then: the text leaves it out, the numbers keep what was said last)
    template <class F> void sometimes(bool on, const char* key, F&& f) { option(on, key, f); }
};

/** the texts that were sent, each by its number */
struct StatusWords {
    std::unordered_map<std::string, int> known;
    std::string fresh; // (those not sent yet: number, '\x1f', text, '\x1e' each)
    int of(const std::string& w) {
        const auto it = known.find(w);
        if (it != known.end()) return it->second;
        const int n = int(known.size()) + 1;
        known.emplace(w, n);
        fresh += std::to_string(n); fresh += '\x1f'; fresh += w; fresh += '\x1e';
        return n;
    }
};

struct StatusNumbers {
    std::vector<uint32_t>& to;
    StatusWords& texts;
    bool full;
    size_t at = 0;
    int mute = 0;
    uint64_t shape = 1469598103934665603ull; // (the way it took: by the lengths of the words between the numbers, and how many there are of each)
    StatusNumbers(std::vector<uint32_t>& t, StatusWords& w, bool tape) : to(t), texts(w), full(tape) {}
    void way(uint64_t x) { shape = (shape ^ x) * 1099511628211ull; }
    void operator+=(char) { way(1); }
    void operator+=(const char* s) { way(std::strlen(s) + 1); }
    void put(uint32_t w) {
        if (at >= to.size()) to.resize(at + 256, 0);
        if (!mute) to[at] = w;
        ++at;
    }
    void num(double v) { const float f = float(sane(v)) + 0.f; uint32_t w; std::memcpy(&w, &f, 4); put(w); }
    void big(double v) { v = sane(v) + 0.; uint32_t w[2]; std::memcpy(w, &v, 8); put(w[0]); put(w[1]); }
    void said(double v) { num(v); }
    void whereabouts(double v) { big(v); } // (a place in the song, which grows as it plays)
    void level(double v) { num(v < 1e-5 ? 0 : v); } // (a peak falls for ever: below -100 dB it is nothing)
    void db(float v, int n) { nth(v < -100.f ? -100.f : v, n); }
    void whole(double v) { big(v); }
    void figures(double v, int digits) { if (digits > 5) big(v); else num(v); }
    void thousandths(double v) { nth(v, 1000); }
    void yes(bool v) { put(v ? 1u : 0u); }
    void nth(double v, int n) { num(std::round(v * n)); }
    void nth(float v, int n) { num(std::round(v * float(n))); }
    template <class Names> void name(int i, const Names&, int) { num(i); }
    void words(const std::string& w) { num(mute ? 0 : texts.of(w)); }
    void json(const std::string& j) { words(j); }
    template <class F> void held(bool on, F&& f) { if (!on) ++mute; f(); if (!on) --mute; }
    template <class F> void maybe(bool on, F&& f) { yes(on); held(on, f); }
    template <class F> void rows(int n, int most, F&& f) {
        n = std::min(n, most); way(uint64_t(most) + 1000);
        num(n);
        for (int i = 0; i < most; ++i) held(i < n, [&] { f(i); });
    }
    template <class F> void each(int n, F&& f) { way(uint64_t(n) + 100000); for (int i = 0; i < n; ++i) f(i); }
    template <class F> void option(bool on, const char* key, F&& f) { *this += key; maybe(on, f); }
    template <class F> void sometimes(bool on, const char* key, F&& f) { *this += key; yes(true); held(on, f); }
};

struct StatusLayout {
    std::string& o;
    bool full = true;
    explicit StatusLayout(std::string& out) : o(out) {}
    void operator+=(char c) { o += c; }
    void operator+=(const char* s) { o += s; }
    void mark(Mark m) { o += char(m); }
    void mark(Mark m, int n) { mark(m); o += std::to_string(n); o += ';'; }
    void num(double) { mark(M_NUM); }
    void said(double) { mark(M_SAID); }
    void whereabouts(double) { mark(M_BIG); }
    void level(double) { mark(M_NUM); }
    void db(double, int n) { mark(M_NTH, n); }
    void whole(double) { mark(M_BIG); }
    void figures(double, int digits) { mark(digits > 5 ? M_BIG : M_NUM); }
    void thousandths(double) { mark(M_NTH, 1000); }
    void yes(bool) { mark(M_YES); }
    void nth(double, int n) { mark(M_NTH, n); }
    template <class Names> void name(int, const Names& names, int n) {
        mark(M_NAME); o += '[';
        for (int i = 0; i < n; ++i) { if (i) o += ','; o += '"'; o += names[size_t(i)]; o += '"'; }
        o += ']';
    }
    void words(const std::string&) { mark(M_WORD); }
    void json(const std::string&) { mark(M_JSON); }
    template <class F> void maybe(bool, F&& f) { mark(M_MAYBE); f(); }
    template <class F> void rows(int, int most, F&& f) { mark(M_ROWS, most); f(0); }
    template <class F> void each(int n, F&& f) { mark(M_EACH, n); if (n > 0) f(0); }
    template <class F> void option(bool, const char* key, F&& f) { o += ','; mark(M_OPTION); o += '"'; o += key; o += "\":"; f(); }
    template <class F> void sometimes(bool, const char* key, F&& f) { option(true, key, f); }
};

} // namespace s88::status
