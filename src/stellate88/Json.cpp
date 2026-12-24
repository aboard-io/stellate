#include "Json.h"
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

bool hasBareNegZero(const std::string& text) {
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
        return yyjson_mut_strn(doc, j.str().data(), j.str().size());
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
            yyjson_mut_val* k = yyjson_mut_strn(doc, kv.first.data(), kv.first.size());
            yyjson_mut_val* v = toYyjson(doc, kv.second, depth + 1);
            yyjson_mut_obj_add(obj, k, v);
        }
        return obj;
    }
    }
    return yyjson_mut_null(doc);
}
} // namespace

int Json::integer(int fallback) const {
    if (!isNumber() || !std::isfinite(num_)) return fallback;
    if (num_ >= 2147483647.0) return 2147483647; // (lround of a huge number, then int: undefined)
    if (num_ <= -2147483648.0) return -2147483647 - 1;
    return int(std::lround(num_));
}

const Json& Json::operator[](size_t i) const { return isArray() && i < arr_.size() ? arr_[i] : nullJson; }

void Json::push(Json v) {
    if (type_ != Type::Array) { *this = array(); }
    arr_.push_back(std::move(v));
}

const Json& Json::operator[](const std::string& key) const {
    if (!isObject()) return nullJson;
    for (const auto& kv : obj_) if (kv.first == key) return kv.second;
    return nullJson;
}

bool Json::has(const std::string& key) const {
    if (!isObject()) return false;
    for (const auto& kv : obj_) if (kv.first == key) return true;
    return false;
}

Json* Json::find(const std::string& key) {
    if (!isObject()) return nullptr;
    for (auto& kv : obj_) if (kv.first == key) return &kv.second;
    return nullptr;
}

Json& Json::set(const std::string& key, Json v) {
    if (type_ != Type::Object) *this = object();
    for (auto& kv : obj_) if (kv.first == key) { kv.second = std::move(v); return kv.second; }
    obj_.emplace_back(key, std::move(v));
    return obj_.back().second;
}

Json Json::parse(const std::string& text, bool* ok) {
    yyjson_read_err err {};
    // YYJSON_READ_NOFLAG enforces strict RFC 8259 (rejects trailing junk, comments, NaN/Inf, malformed UTF-8).
    // When a bare "-0" appears, keep the raw validated number token so "-0.0"'s sign bit matches strtod().
    const yyjson_read_flag flg = hasBareNegZero(text) ? YYJSON_READ_NUMBER_AS_RAW : YYJSON_READ_NOFLAG;
    yyjson_doc* doc = yyjson_read_opts(const_cast<char*>(text.data()), text.size(), flg, nullptr, &err);
    if (doc == nullptr) {
        if (ok != nullptr) *ok = false;
        return {};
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
    char* text = yyjson_mut_write_opts(doc, YYJSON_WRITE_ALLOW_INVALID_UNICODE, nullptr, &len, &err);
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
