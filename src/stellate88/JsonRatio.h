// How many letters of the text yyjson is reading go to one value: it makes its first block for so many, and a bigger one if
// they are not enough. Its own guess is six, so a recording (one value, megabytes long) had 2.7 times its length made for
// nothing. In the browser's engine the text's own are counted first (Json::parse); wasm/build.sh puts this into yyjson.c.
#pragma once
#ifdef __cplusplus
extern "C"
#else
extern
#endif
unsigned s88_json_ratio;
