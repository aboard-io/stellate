#include "trial.h"
#include "box3d/box3d.h"
#include "box3d/collision.h"
#include <vector>
static b3WorldId W; static std::vector<b3BodyId> B; static std::vector<b3JointId> J;
static b3Vec3 v(const float* p) { return { p[0], p[1], p[2] }; }
static b3Quat q(const float* p) { return { { p[0], p[1], p[2] }, p[3] }; }
static b3ShapeDef def(int b, Stuff s) { b3ShapeDef d = b3DefaultShapeDef(); d.density = s.density; d.baseMaterial.friction = s.friction; d.baseMaterial.restitution = s.bounce; d.updateBodyMass = false; d.userData = (void*)(size_t)b; return d; }
const char* ph_name() { return "box3d"; }
void ph_open() {
    static bool once = (b3SetAllocator([](int32_t n, int32_t a) { return trial_alloc(n, a); }, trial_free), true); (void)once;
    b3WorldDef d = b3DefaultWorldDef(); // (a unit is a centimetre, so its slop of 0.005 is half a tenth of a millimetre)
    d.gravity = { 0, 0, -981 }; d.maximumLinearSpeed = 1e4f; d.restitutionThreshold = 8; d.contactSpeed = 100; d.contactHertz = 120; d.workerCount = 1; d.capacity = { 64, 256, 64, 256, 1024 };
    W = b3CreateWorld(&d); B.clear(); J.clear();
}
void ph_close() { b3DestroyWorld(W); }
void ph_step(float dt) { b3World_Step(W, dt, 2); }
int ph_body(int kind, const float* at, const float* quat) { b3BodyDef d = b3DefaultBodyDef(); d.type = kind == STILL ? b3_staticBody : kind == LED ? b3_kinematicBody : b3_dynamicBody; d.position = v(at); d.rotation = q(quat); d.sleepThreshold = 1; B.push_back(b3CreateBody(W, &d)); return int(B.size()) - 1; }
void ph_box(int b, const float* h, const float* at, const float* quat, Stuff s) { b3ShapeDef d = def(b, s); b3BoxHull x = b3MakeTransformedBoxHull(h[0], h[1], h[2], { v(at), q(quat) }); b3CreateHullShape(B[b], &d, &x.base); if (s.fast) b3Body_SetBullet(B[b], true); }
void ph_ball(int b, float r, const float* at, Stuff s) { b3ShapeDef d = def(b, s); b3Sphere x { v(at), r }; b3CreateSphereShape(B[b], &d, &x); if (s.fast) b3Body_SetBullet(B[b], true); }
void ph_pill(int b, const float* p, const float* o, float r, Stuff s) { b3ShapeDef d = def(b, s); b3Capsule x { v(p), v(o), r }; b3CreateCapsuleShape(B[b], &d, &x); if (s.fast) b3Body_SetBullet(B[b], true); }
void ph_hull(int b, const float* p, int n, Stuff s) { b3ShapeDef d = def(b, s); b3HullData* h = b3CreateHull((const b3Vec3*)p, n, n); b3CreateHullShape(B[b], &d, h); b3DestroyHull(h); }
void ph_ready(int b) { b3Body_ApplyMassFromShapes(B[b]); }
static void base(b3JointDef& d, int a, int b, const float* at, b3Quat r) {
    d.constraintHertz = 120; d.constraintDampingRatio = 2; d.bodyIdA = B[a]; d.bodyIdB = B[b];
    d.localFrameA = { b3Body_GetLocalPoint(B[a], v(at)), b3InvMulQuat(b3Body_GetRotation(B[a]), r) };
    d.localFrameB = { b3Body_GetLocalPoint(B[b], v(at)), b3InvMulQuat(b3Body_GetRotation(B[b]), r) };
}
int ph_hinge(int a, int b, const float* at, const float* axis, float lo, float hi, float speed, float torque) {
    b3RevoluteJointDef d = b3DefaultRevoluteJointDef(); base(d.base, a, b, at, b3ComputeQuatBetweenUnitVectors({ 0, 0, 1 }, v(axis)));
    d.enableLimit = lo <= hi; if (d.enableLimit) { d.lowerAngle = lo; d.upperAngle = hi; }
    d.enableMotor = torque > 0; d.motorSpeed = speed; d.maxMotorTorque = torque;
    J.push_back(b3CreateRevoluteJoint(W, &d)); return int(J.size()) - 1;
}
int ph_ballpin(int a, int b, const float* at) { b3SphericalJointDef d = b3DefaultSphericalJointDef(); base(d.base, a, b, at, b3Quat_identity); J.push_back(b3CreateSphericalJoint(W, &d)); return int(J.size()) - 1; }
int ph_weld(int a, int b, const float* at) { b3WeldJointDef d = b3DefaultWeldJointDef(); base(d.base, a, b, at, b3Quat_identity); J.push_back(b3CreateWeldJoint(W, &d)); return int(J.size()) - 1; }
int ph_load(int j, float* f, float* t) { *f = b3Length(b3Joint_GetConstraintForce(J[j])); *t = b3Length(b3Joint_GetConstraintTorque(J[j])); return 1; }
void ph_unjoin(int j) { b3DestroyJoint(J[j], true); }
void ph_push(int b, const float* a, const float* w) { b3Body_SetLinearVelocity(B[b], v(a)); b3Body_SetAngularVelocity(B[b], v(w)); }
void ph_at(int b, float* o) { b3Pos p = b3Body_GetPosition(B[b]); b3Quat r = b3Body_GetRotation(B[b]); o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = r.v.x; o[4] = r.v.y; o[5] = r.v.z; o[6] = r.s; }
void ph_speed(int b, float* o) { b3Vec3 p = b3Body_GetLinearVelocity(B[b]), w = b3Body_GetAngularVelocity(B[b]); o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = w.x; o[4] = w.y; o[5] = w.z; }
int ph_touches(Touch* to, int most) {
    int n = 0; static b3ContactData c[256];
    for (int b = 0; b < int(B.size()); ++b) {
        if (b3Body_GetType(B[b]) != b3_dynamicBody || !b3Body_IsAwake(B[b])) continue;
        const int k = b3Body_GetContactData(B[b], c, 256);
        for (int i = 0; i < k; ++i) {
            const int x = int((size_t)b3Shape_GetUserData(c[i].shapeIdA)), y = int((size_t)b3Shape_GetUserData(c[i].shapeIdB));
            if (x != b && b3Body_GetType(B[x]) == b3_dynamicBody && x < b) continue;
            if (y != b && b3Body_GetType(B[y]) == b3_dynamicBody && y < b) continue;
            for (int m = 0; m < c[i].manifoldCount; ++m) for (int p = 0; p < c[i].manifolds[m].pointCount; ++p) {
                const b3Manifold& h = c[i].manifolds[m]; const b3ManifoldPoint& o = h.points[p];
                if (!(o.totalNormalImpulse > 0) || n >= most) continue;
                const b3Pos at = b3Add(b3Body_GetWorldCenterOfMass(B[x]), o.anchorA);
                const b3Vec3 u = b3Sub(b3Body_GetWorldPointVelocity(B[y], at), b3Body_GetWorldPointVelocity(B[x], at));
                const float un = b3Dot(u, h.normal);
                to[n++] = { x, y, { at.x, at.y, at.z }, { h.normal.x, h.normal.y, h.normal.z }, o.totalNormalImpulse, -o.normalVelocity, b3Length(b3Sub(u, b3MulSV(un, h.normal))) };
            }
        }
    }
    return n;
}
int ph_awake() { return b3World_GetAwakeBodyCount(W); }
