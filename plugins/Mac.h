// SPDX-License-Identifier: MIT
#pragma once
#include <string>
namespace native {
bool isMain();
std::string file(const char *);
void onMain(void *, void (*)(void *));
void *timer(void *, bool (*)(void *));
void stop(void *);
void *page(const std::string &, void *, std::string (*)(void *, const std::string &));
void close(void *);
void resize(void *, int, int);
void show(void *, bool);
void attach(void *, void *);
std::string encode(const void *, size_t);
} // namespace native
