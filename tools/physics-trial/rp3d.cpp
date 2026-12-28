#include "trial.h"
// (in kilograms: in grams it takes the matrix of a light joint for singular, and lets go of it without a word)
#include <reactphysics3d/reactphysics3d.h>
#include <vector>
using namespace reactphysics3d;
struct Mem : MemoryAllocator { void* allocate(size_t n) override { return trial_alloc(n, 16); } void release(void* p, size_t) override { trial_free(p); } };
static Mem mem; static PhysicsCommon* C; static PhysicsWorld* W; static std::vector<RigidBody*> B; static std::vector<Joint*> J; static std::vector<float> V; static float DT = 0.002f;
struct Ear : EventListener { Touch t[1024]; int n = 0;
    void onContact(const CollisionCallback::CallbackData& d) override { n = 0; for (uint32 i = 0; i < d.getNbContactPairs(); ++i) { auto p = d.getContactPair(i); if (p.getEventType() == CollisionCallback::ContactPair::EventType::ContactExit) continue; RigidBody *a = (RigidBody*)p.getBody1(), *b = (RigidBody*)p.getBody2();
        for (uint32 k = 0; k < p.getNbContactPoints() && n < 1024; ++k) { auto c = p.getContactPoint(k); Vector3 at = p.getCollider1()->getLocalToWorldTransform() * c.getLocalPointOnCollider1(), nn = c.getWorldNormal(), u = b->getLinearVelocity() + b->getAngularVelocity().cross(at - b->getTransform() * b->getLocalCenterOfMass()) - a->getLinearVelocity() - a->getAngularVelocity().cross(at - a->getTransform() * a->getLocalCenterOfMass()); float un = u.dot(nn);
            t[n++] = { int((size_t)a->getUserData()), int((size_t)b->getUserData()), { at.x, at.y, at.z }, { nn.x, nn.y, nn.z }, -1, -un, (u - un * nn).length() }; } } } };
static Ear ear;
static Vector3 v(const float* p) { return { p[0], p[1], p[2] }; }
static Quaternion q(const float* p) { return { p[0], p[1], p[2], p[3] }; }
const char* ph_name() { return "reactphysics3d"; }
void ph_open() { C = new PhysicsCommon(&mem); PhysicsWorld::WorldSettings s; s.gravity = Vector3(0, 0, -981); s.restitutionVelocityThreshold = 8; s.persistentContactDistanceThreshold = 0.1f; s.defaultSleepLinearVelocity = 1; s.defaultVelocitySolverNbIterations = 10; s.defaultTimeBeforeSleep = 0.5f; W = C->createPhysicsWorld(s); W->setEventListener(&ear); B.clear(); J.clear(); }
void ph_close() { delete C; }
void ph_step(float dt) { ear.n = 0; W->update(dt); }
int ph_body(int kind, const float* at, const float* quat) { RigidBody* b = W->createRigidBody(Transform(v(at), q(quat))); b->setType(kind == STILL ? BodyType::STATIC : kind == LED ? BodyType::KINEMATIC : BodyType::DYNAMIC); b->setUserData((void*)B.size()); B.push_back(b); return int(B.size()) - 1; }
static void add(int b, CollisionShape* s, Transform t, Stuff m) { Collider* c = B[b]->addCollider(s, t); c->getMaterial().setBounciness(m.bounce); c->getMaterial().setFrictionCoefficient(m.friction); c->getMaterial().setMassDensity(m.density * 0.001f); }
void ph_box(int b, const float* h, const float* at, const float* quat, Stuff s) { add(b, C->createBoxShape(v(h)), Transform(v(at), q(quat)), s); }
void ph_ball(int b, float r, const float* at, Stuff s) { add(b, C->createSphereShape(r), Transform(v(at), Quaternion::identity()), s); }
static Quaternion turn(Vector3 from, Vector3 to) { Vector3 c = from.cross(to); float d = from.dot(to); if (d < -0.9999f) return Quaternion(1, 0, 0, 0); Quaternion r(c.x, c.y, c.z, 1 + d); r.normalize(); return r; }
void ph_pill(int b, const float* p, const float* o, float r, Stuff s) { Vector3 d = v(o) - v(p); float l = d.length(); add(b, C->createCapsuleShape(r, l), Transform((v(o) + v(p)) * 0.5f, turn(Vector3(0, 1, 0), d / l)), s); }
void ph_hull(int b, const float* p, int n, Stuff s) { std::vector<Message> m; ConvexMesh* h = C->createConvexMesh(VertexArray(p, 12, n, VertexArray::DataType::VERTEX_FLOAT_TYPE), m); if (h) add(b, C->createConvexMeshShape(h), Transform::identity(), s); }
void ph_ready(int b) { B[b]->updateMassPropertiesFromColliders(); }
int ph_hinge(int a, int b, const float* at, const float* ax, float lo, float hi, float speed, float torque) { HingeJointInfo i(B[a], B[b], v(at), v(ax)); i.isCollisionEnabled = false; if (lo <= hi) { i.isLimitEnabled = true; i.minAngleLimit = lo > -6 ? (lo > 0 ? 0 : lo) : -6; i.maxAngleLimit = hi < 0 ? 0 : hi; } if (torque > 0) { i.isMotorEnabled = true; i.motorSpeed = speed; i.maxMotorTorque = torque * 0.001f; } J.push_back(W->createJoint(i)); return int(J.size()) - 1; }
int ph_ballpin(int a, int b, const float* at) { BallAndSocketJointInfo i(B[a], B[b], v(at)); i.isCollisionEnabled = false; J.push_back(W->createJoint(i)); return int(J.size()) - 1; }
int ph_weld(int a, int b, const float* at) { FixedJointInfo i(B[a], B[b], v(at)); i.isCollisionEnabled = false; J.push_back(W->createJoint(i)); return int(J.size()) - 1; }
int ph_load(int j, float* f, float* t) { *f = J[j]->getReactionForce(DT).length() * 1000; *t = J[j]->getReactionTorque(DT).length() * 1000; return 1; }
void ph_unjoin(int j) { W->destroyJoint(J[j]); }
void ph_push(int b, const float* a, const float* w) { B[b]->setLinearVelocity(v(a)); B[b]->setAngularVelocity(v(w)); }
void ph_at(int b, float* o) { const Transform& t = B[b]->getTransform(); Vector3 p = t.getPosition(); Quaternion r = t.getOrientation(); o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = r.x; o[4] = r.y; o[5] = r.z; o[6] = r.w; }
void ph_speed(int b, float* o) { Vector3 p = B[b]->getLinearVelocity(), w = B[b]->getAngularVelocity(); o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = w.x; o[4] = w.y; o[5] = w.z; }
int ph_touches(Touch* to, int most) { int n = ear.n < most ? ear.n : most; for (int i = 0; i < n; ++i) to[i] = ear.t[i]; return n; }
int ph_awake() { int n = 0; for (RigidBody* b : B) n += b->getType() == BodyType::DYNAMIC && !b->isSleeping(); return n; }
