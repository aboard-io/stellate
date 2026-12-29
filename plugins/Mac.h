#pragma once
#include <string>
namespace native {
std::string file(const char *);
void *timer(void *, void (*)(void *));
void stop(void *);
void *page(void *, std::string (*)(void *, const std::string &));
void close(void *);
void resize(void *, int, int);
void show(void *, bool);
void attach(void *, void *);
std::string encode(const void *, size_t);
} // namespace native
