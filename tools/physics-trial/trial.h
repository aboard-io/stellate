// What each engine on trial has to answer (docs/PHYSICS.md). Centimetres, grams, seconds, z up; an impulse is in g cm/s (1e-5 N s).
// One file for each engine says it in that engine's words; scenes.cpp asks the same of all of them.
#pragma once
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif
enum { STILL, LED, FREE };           // does not move; moves as it is told; moves as it must
typedef struct { float density, friction, bounce; int fast; } Stuff; // fast: may not pass through what is thin
typedef struct { int a, b; float at[3], normal[3], impulse, speed, slide; } Touch; // impulse -1: the engine does not say
const char* ph_name(void);
void ph_open(void);
void ph_close(void);
void ph_step(float dt);
int ph_body(int kind, const float* at, const float* quat);            // x y z, and x y z w
void ph_box(int b, const float* half, const float* at, const float* quat, Stuff s);
void ph_ball(int b, float r, const float* at, Stuff s);
void ph_pill(int b, const float* from, const float* to, float r, Stuff s);
void ph_hull(int b, const float* points, int n, Stuff s);
void ph_ready(int b);                                                 // all its shapes are there
int ph_hinge(int a, int b, const float* at, const float* axis, float lo, float hi, float speed, float torque); // lo > hi: no limits. torque 0: no motor
int ph_ballpin(int a, int b, const float* at);
int ph_weld(int a, int b, const float* at);
int ph_load(int j, float* force, float* torque);                      // in dyn and dyn cm. 0: it does not say
void ph_unjoin(int j);
void ph_push(int b, const float* v, const float* w);                  // its speed from now on
void ph_at(int b, float* seven);
void ph_speed(int b, float* six);
int ph_touches(Touch* to, int most);                                  // of the last step
int ph_awake(void);
void* trial_alloc(size_t size, size_t align);
void trial_free(void* p);
#ifdef __cplusplus
}
#endif
