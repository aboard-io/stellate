// A small JSON document model for the STELLATE 88 song: parse, edit, write.
// Objects keep their key order, so a song round-trips unchanged. A song's document is tens of thousands of these, most of
// them numbers, so one is 16 bytes: its kind, and the number or where its text, list or members are (none: empty).
#pragma once
#include <memory>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

namespace s88 {

size_t jsonValues(std::string_view text); // how many values and names a text of JSON has, or more
// the letters of it that go to one, rounded down so the reader's first block does for them all (JsonRatio.h)
inline unsigned jsonRatio(size_t text, size_t values) { return unsigned(text / (values + 4) > 1 ? text / (values + 4) : 1); }

class Json {
public:
    enum class Type : unsigned char { Null, Bool, Number, String, Array, Object };
    using Array = std::vector<Json>;
    using Object = std::vector<std::pair<std::string, Json>>;

    Json() {}
    Json(std::nullptr_t) {}
    Json(const Json& o);
    Json(Json&& o) noexcept : type_(o.type_), is(o.is) { o.type_ = Type::Null; }
    Json& operator=(Json o) noexcept { std::swap(type_, o.type_); std::swap(is, o.is); return *this; }
    ~Json() { if (type_ > Type::Number) drop(); }
    Json(bool b) : type_(Type::Bool), is(b ? 1 : 0) {}
    Json(int n) : type_(Type::Number), is(n) {}
    Json(double n) : type_(Type::Number), is(n) {}
    Json(const char* s) : Json(std::string(s)) {}
    Json(std::string s);
    static Json array() { Json j; j.type_ = Type::Array; j.is.arr = nullptr; return j; }
    static Json object() { Json j; j.type_ = Type::Object; j.is.obj = nullptr; return j; }

    Type type() const { return type_; }
    bool isNull() const { return type_ == Type::Null; }
    bool isNumber() const { return type_ == Type::Number || type_ == Type::Bool; }
    bool isString() const { return type_ == Type::String; }
    bool isArray() const { return type_ == Type::Array; }
    bool isObject() const { return type_ == Type::Object; }

    double num(double fallback = 0) const { return isNumber() ? is.num : fallback; }
    int integer(int fallback = 0) const;
    const std::string& str() const;
    std::string str(const std::string& fallback) const { return isString() ? str() : fallback; }

    // arrays
    size_t size() const { return isArray() ? items().size() : isObject() ? members().size() : 0; }
    const Json& operator[](size_t i) const;
    const Json& operator[](int i) const { return (*this)[size_t(i < 0 ? 0 : i)]; }
    Json& at(size_t i) { return items()[i]; }
    void push(Json v);
    Array& items();
    const Array& items() const;

    // objects
    const Json& operator[](const std::string& key) const;
    const Json& operator[](const char* key) const { return (*this)[std::string(key)]; }
    bool has(const std::string& key) const;
    Json& set(const std::string& key, Json v); // adds or replaces, returns the stored value
    Json* find(const std::string& key);
    const Object& members() const;
    Object& members();

    static Json parse(std::string_view text, bool* ok = nullptr);
    std::string dump() const;

private:
    void write(std::string& out) const;
    void drop();
    Type type_ = Type::Null;
    union Is {
        double num; std::string* str; Array* arr; Object* obj;
        Is(double n = 0) : num(n) {}
    } is;
};

} // namespace s88
