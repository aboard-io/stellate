#include "Json.h"
#include "JsonRatio.h"
unsigned s88_json_ratio = 6;
#include <cmath>
#include <clocale>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

#if defined(__clang__)
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wshadow"
#pragma clang diagnostic ignored "-Wconversion"
#pragma clang diagnostic ignored "-Wsign-conversion"
#pragma clang diagnostic ignored "-Wunused-parameter"
#elif defined(__GNUC__)
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wshadow"
#pragma GCC diagnostic ignored "-Wconversion"
#pragma GCC diagnostic ignored "-Wsign-conversion"
#pragma GCC diagnostic ignored "-Wunused-parameter"
#endif

#include "../../third_party/yyjson/yyjson.h"

#if defined(__clang__)
#pragma clang diagnostic pop
#elif defined(__GNUC__)
#pragma GCC diagnostic pop
#endif

namespace s88 {

namespace {
const Json nullJson;
constexpr int kMaxJsonDepth = 200;

double parseRawNumber(const char* raw, size_t len, bool& ok) {
    char buf[64];
    std::string big;
    char* text = buf;
    if (len >= sizeof buf) {
        big.assign(raw, len);
        text = &big[0];
    } else {
        std::memcpy(buf, raw, len);
        buf[len] = '\0';
    }
    const char dp = (std::localeconv() != nullptr && std::localeconv()->decimal_point != nullptr)
        ? std::localeconv()->decimal_point[0]
        : '.';
    if (dp != '.' && dp != '\0') {
        for (size_t k = 0; k < len; ++k) {
            if (text[k] == '.') text[k] = dp;
        }
    }
    const double d = std::strtod(text, nullptr);
    if (!std::isfinite(d)) {
        ok = false;
        return 0.0;
    }
    return d > 1e12 ? 1e12 : d < -1e12 ? -1e12 : d;
}

bool hasBareNegZero(std::string_view text) {
    const size_t n = text.size();
    for (size_t i = 0; i + 1 < n; ++i) {
        if (text[i] == '-' && text[i + 1] == '0') {
            const char next = (i + 2 < n) ? text[i + 2] : '\0';
            if (next != '.' && next != 'e' && next != 'E' && (next < '0' || next > '9')) {
                return true;
            }
        }
    }
    return false;
}

// the bytes of the UTF-8 character at p (n left), or 0 where they are not one
size_t utf8At(const char* p, size_t n) {
    const auto b = [p](size_t i) { return static_cast<unsigned char>(p[i]); };
    const auto more = [&](size_t i) { return (b(i) & 0xC0) == 0x80; };
    if (b(0) < 0x80) return 1;
    if (b(0) >= 0xC2 && b(0) < 0xE0) return n >= 2 && more(1) ? 2 : 0;
    if (b(0) >= 0xE0 && b(0) < 0xF0) {
        if (n < 3 || !more(1) || !more(2) || (b(0) == 0xE0 && b(1) < 0xA0) || (b(0) == 0xED && b(1) >= 0xA0)) return 0;
        return 3;
    }
    if (b(0) >= 0xF0 && b(0) < 0xF5) {
        if (n < 4 || !more(1) || !more(2) || !more(3) || (b(0) == 0xF0 && b(1) < 0x90) || (b(0) == 0xF4 && b(1) >= 0x90)) return 0;
        return 4;
    }
    return 0;
}

bool isUtf8(const std::string& s) {
    for (size_t i = 0; i < s.size();) {
        const size_t len = utf8At(s.data() + i, s.size() - i);
        if (len == 0) return false;
        i += len;
    }
    return true;
}

// S with every stray byte the replacement character
std::string cleanUtf8(const std::string& s) {
    std::string out;
    out.reserve(s.size() + 8);
    for (size_t i = 0; i < s.size();) {
        const size_t len = utf8At(s.data() + i, s.size() - i);
        if (len == 0) { out += "\xEF\xBF\xBD"; ++i; } else { out.append(s, i, len); i += len; }
    }
    return out;
}

int hex4(const std::string& s, size_t at) { // (-1: not four digits)
    if (at + 4 > s.size()) return -1;
    int v = 0;
    for (size_t i = at; i < at + 4; ++i) {
        const char c = s[i];
        const int d = c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : c >= 'A' && c <= 'F' ? c - 'A' + 10 : -1;
        if (d < 0) return -1;
        v = v * 16 + d;
    }
    return v;
}

// A text the strict reader refused, its words made good, so a song with half an emoji, a stray byte or a bare tab in a name
// still opens: half a surrogate pair and a stray byte are the replacement character, a bare control character its escape.
// What is wrong outside a string stays wrong.
std::string mendStrings(const std::string& text) {
    const std::string s = isUtf8(text) ? text : cleanUtf8(text);
    std::string out;
    out.reserve(s.size() + 16);
    bool in = false;
    for (size_t i = 0; i < s.size(); ++i) {
        const char c = s[i];
        if (c == '"') { in = !in; out += c; continue; }
        if (!in) { out += c; continue; }
        if (static_cast<unsigned char>(c) < 0x20) { char b[8]; std::snprintf(b, sizeof b, "\\u%04x", unsigned(c)); out += b; continue; }
        if (c != '\\' || i + 1 >= s.size()) { out += c; continue; }
        const int u = s[i + 1] == 'u' ? hex4(s, i + 2) : -1;
        if (u >= 0xD800 && u < 0xE000) {
            const int low = u < 0xDC00 && i + 7 < s.size() && s[i + 6] == '\\' && s[i + 7] == 'u' ? hex4(s, i + 8) : -1;
            if (low >= 0xDC00 && low < 0xE000) { out.append(s, i, 12); i += 11; } else { out += "\\ufffd"; i += 5; }
            continue;
        }
        out += c; out += s[++i];
    }
    return out;
}

Json fromYyjson(yyjson_val* v, int depth, bool& ok) {
    if (v == nullptr || depth > kMaxJsonDepth) {
        ok = false;
        return {};
    }
    switch (yyjson_get_type(v)) {
    case YYJSON_TYPE_NULL:
        return {};
    case YYJSON_TYPE_BOOL:
        return Json(yyjson_get_bool(v));
    case YYJSON_TYPE_RAW:
        return Json(parseRawNumber(yyjson_get_raw(v), yyjson_get_len(v), ok));
    case YYJSON_TYPE_NUM: {
        const double d = yyjson_get_num(v);
        if (!std::isfinite(d)) {
            ok = false;
            return {};
        }
        // Keep parsed numbers in the same safe range as the legacy parser.
        return Json(d > 1e12 ? 1e12 : d < -1e12 ? -1e12 : d);
    }
    case YYJSON_TYPE_STR:
        return Json(std::string(yyjson_get_str(v), yyjson_get_len(v)));
    case YYJSON_TYPE_ARR: {
        Json a = Json::array();
        const size_t n = yyjson_arr_size(v);
        a.items().reserve(n);
        size_t idx = 0, max = 0;
        yyjson_val* el = nullptr;
        yyjson_arr_foreach(v, idx, max, el) {
            a.items().push_back(fromYyjson(el, depth + 1, ok));
            if (!ok) break;
        }
        return a;
    }
    case YYJSON_TYPE_OBJ: {
        Json o = Json::object();
        const size_t n = yyjson_obj_size(v);
        o.members().reserve(n);
        size_t idx = 0, max = 0;
        yyjson_val* key = nullptr;
        yyjson_val* val = nullptr;
        yyjson_obj_foreach(v, idx, max, key, val) {
            std::string k(yyjson_get_str(key), yyjson_get_len(key));
            o.members().emplace_back(std::move(k), fromYyjson(val, depth + 1, ok));
            if (!ok) break;
        }
        return o;
    }
    default:
        ok = false;
        return {};
    }
}

// (text that is not UTF-8 is written clean: every reader takes what is written here)
yyjson_mut_val* words(yyjson_mut_doc* doc, const std::string& s) {
    if (isUtf8(s)) return yyjson_mut_strn(doc, s.data(), s.size());
    const std::string clean = cleanUtf8(s);
    return yyjson_mut_strncpy(doc, clean.data(), clean.size());
}

yyjson_mut_val* toYyjson(yyjson_mut_doc* doc, const Json& j, int depth) {
    if (doc == nullptr || depth > kMaxJsonDepth) return yyjson_mut_null(doc);
    switch (j.type()) {
    case Json::Type::Null:
        return yyjson_mut_null(doc);
    case Json::Type::Bool:
        return yyjson_mut_bool(doc, j.num(0) != 0);
    case Json::Type::Number: {
        const double num = j.num(0);
        if (!std::isfinite(num)) return yyjson_mut_null(doc);
        if (num == std::floor(num) && std::fabs(num) < 1e15) {
            return yyjson_mut_sint(doc, static_cast<int64_t>(num));
        }
        // yyjson emits the shortest exact IEEE-754 decimal round-trip representation,
        // preserving full double precision for filter coefficients in saved songs.
        return yyjson_mut_real(doc, num);
    }
    case Json::Type::String:
        return words(doc, j.str());
    case Json::Type::Array: {
        yyjson_mut_val* arr = yyjson_mut_arr(doc);
        if (arr == nullptr) return nullptr;
        for (const auto& el : j.items()) {
            yyjson_mut_arr_append(arr, toYyjson(doc, el, depth + 1));
        }
        return arr;
    }
    case Json::Type::Object: {
        yyjson_mut_val* obj = yyjson_mut_obj(doc);
        if (obj == nullptr) return nullptr;
        for (const auto& kv : j.members()) {
            yyjson_mut_val* k = words(doc, kv.first);
            yyjson_mut_val* v = toYyjson(doc, kv.second, depth + 1);
            yyjson_mut_obj_add(obj, k, v);
        }
        return obj;
    }
    }
    return yyjson_mut_null(doc);
}
} // namespace

Json::Json(std::string s) : type_(Type::String) { is.str = s.empty() ? nullptr : new std::string(std::move(s)); }
Json::Json(const Json& o) : is(o.is) {
    if (o.type_ == Type::String && is.str) is.str = new std::string(*is.str);
    else if (o.type_ == Type::Array && is.arr) is.arr = new Array(*is.arr);
    else if (o.type_ == Type::Object && is.obj) is.obj = new Object(*is.obj);
    type_ = o.type_;
}
void Json::drop() {
    if (type_ == Type::String) delete is.str;
    else if (type_ == Type::Array) delete is.arr;
    else delete is.obj;
}

namespace {
// what a number is read or written as when it is taken for a list: empty, and forgotten
template <class T> T& none() { static thread_local T t; t.clear(); return t; }
}
const std::string& Json::str() const { static const std::string empty; return isString() && is.str ? *is.str : empty; }
const Json::Array& Json::items() const { static const Array empty; return isArray() && is.arr ? *is.arr : empty; }
const Json::Object& Json::members() const { static const Object empty; return isObject() && is.obj ? *is.obj : empty; }
Json::Array& Json::items() {
    if (!isArray()) return none<Array>();
    if (!is.arr) is.arr = new Array;
    return *is.arr;
}
Json::Object& Json::members() {
    if (!isObject()) return none<Object>();
    if (!is.obj) is.obj = new Object;
    return *is.obj;
}

int Json::integer(int fallback) const {
    if (!isNumber() || !std::isfinite(is.num)) return fallback;
    const double num_ = is.num;
    if (num_ >= 2147483647.0) return 2147483647; // (lround of a huge number, then int: undefined)
    if (num_ <= -2147483648.0) return -2147483647 - 1;
    return int(std::lround(num_));
}

const Json& Json::operator[](size_t i) const { return i < items().size() ? items()[i] : nullJson; }

void Json::push(Json v) {
    if (type_ != Type::Array) { *this = array(); }
    items().push_back(std::move(v));
}

const Json& Json::operator[](const std::string& key) const {
    if (!isObject()) return nullJson;
    for (const auto& kv : members()) if (kv.first == key) return kv.second;
    return nullJson;
}

const Json& Json::operator[](const char* key) const { // (no string is made to look one up)
    if (!isObject()) return nullJson;
    const std::string_view k(key);
    for (const auto& kv : members()) if (kv.first == k) return kv.second;
    return nullJson;
}

bool Json::has(const std::string& key) const {
    if (!isObject()) return false;
    for (const auto& kv : members()) if (kv.first == key) return true;
    return false;
}

Json* Json::find(const std::string& key) {
    if (!isObject()) return nullptr;
    for (auto& kv : members()) if (kv.first == key) return &kv.second;
    return nullptr;
}

Json& Json::set(const std::string& key, Json v) {
    if (type_ != Type::Object) *this = object();
    for (auto& kv : members()) if (kv.first == key) { kv.second = std::move(v); return kv.second; }
    members().emplace_back(key, std::move(v));
    return members().back().second;
}

size_t jsonValues(std::string_view text) {
    size_t n = 1;
    bool in = false;
    for (size_t i = 0; i < text.size(); ++i) {
        const char c = text[i];
        if (in) { if (c == '\\') ++i; else if (c == '"') in = false; }
        else if (c == '"') in = true;
        else n += c == ',' || c == ':' || c == '{' || c == '[';
    }
    return n;
}

Json Json::parse(std::string_view text, bool* ok) {
#ifdef __EMSCRIPTEN__
    s88_json_ratio = text.size() < 4096 ? 6 : jsonRatio(text.size(), jsonValues(text));
#endif
    yyjson_read_err err {};
    // YYJSON_READ_NOFLAG is strict RFC 8259: trailing junk, comments, NaN and Inf are refused.
    // When a bare "-0" appears, keep the raw validated number token so "-0.0"'s sign bit matches strtod().
    const yyjson_read_flag flg = hasBareNegZero(text) ? YYJSON_READ_NUMBER_AS_RAW : YYJSON_READ_NOFLAG;
    yyjson_doc* doc = yyjson_read_opts(const_cast<char*>(text.data()), text.size(), flg, nullptr, &err);
    if (doc == nullptr) { // (its words, not its shape: once more with them made good)
        const std::string mended = err.code == YYJSON_READ_ERROR_MEMORY_ALLOCATION ? std::string() : mendStrings(std::string(text));
        if (!mended.empty() && mended != text) doc = yyjson_read_opts(const_cast<char*>(mended.data()), mended.size(), flg, nullptr, &err);
        if (doc == nullptr) {
            if (ok != nullptr) *ok = false;
            return {};
        }
    }
    bool good = true;
    Json out = fromYyjson(yyjson_doc_get_root(doc), 0, good);
    yyjson_doc_free(doc);
    if (ok != nullptr) *ok = good;
    return good ? out : Json();
}

std::string Json::dump() const {
    yyjson_mut_doc* doc = yyjson_mut_doc_new(nullptr);
    if (doc == nullptr) return "null";
    yyjson_mut_val* root = toYyjson(doc, *this, 0);
    yyjson_mut_doc_set_root(doc, root);
    size_t len = 0;
    yyjson_write_err err {};
    char* text = yyjson_mut_write_opts(doc, YYJSON_WRITE_NOFLAG, nullptr, &len, &err);
    std::string out;
    if (text != nullptr) {
        out.assign(text, len);
        std::free(text);
    } else {
        out = "null";
    }
    yyjson_mut_doc_free(doc);
    return out;
}

void Json::write(std::string& out) const {
    out += dump();
}

} // namespace s88
