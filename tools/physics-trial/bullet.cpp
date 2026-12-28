#include "trial.h"
#include "btBulletDynamicsCommon.h"
#include <vector>
static btDefaultCollisionConfiguration* C; static btCollisionDispatcher* D; static btDbvtBroadphase* P; static btSequentialImpulseConstraintSolver* S; static btDiscreteDynamicsWorld* W;
struct Body { btRigidBody* b; btCompoundShape* s; int kind; std::vector<btScalar> m; Stuff stuff; btTransform at; };
static std::vector<Body> B; struct Join { btTypedConstraint* c; btJointFeedback f; }; static std::vector<Join*> J;
static float DT;
static btVector3 v(const float* p) { return { p[0], p[1], p[2] }; }
static btQuaternion q(const float* p) { return { p[0], p[1], p[2], p[3] }; }
const char* ph_name() { return "bullet"; }
void ph_open() {
    btAlignedAllocSetCustomAligned([](size_t n, int a) { return trial_alloc(n, a); }, trial_free);
    C = new btDefaultCollisionConfiguration; D = new btCollisionDispatcher(C); P = new btDbvtBroadphase; S = new btSequentialImpulseConstraintSolver; W = new btDiscreteDynamicsWorld(D, P, S, C);
    W->setGravity({ 0, 0, -981 }); W->getSolverInfo().m_restitutionVelocityThreshold = 8; W->getSolverInfo().m_splitImpulse = true; B.clear(); J.clear();
}
void ph_close() { for (Join* j : J) if (j) { W->removeConstraint(j->c); delete j->c; delete j; } for (Body& b : B) if (b.b) { W->removeRigidBody(b.b); delete b.b->getMotionState(); delete b.b; for (int i = 0; i < b.s->getNumChildShapes(); ++i) delete b.s->getChildShape(i); delete b.s; } delete W; delete S; delete P; delete D; delete C; }
void ph_step(float dt) { DT = dt; W->stepSimulation(dt, 0, dt); }
int ph_body(int kind, const float* at, const float* quat) { B.push_back({ nullptr, new btCompoundShape, kind, {}, {}, btTransform(q(quat), v(at)) }); return int(B.size()) - 1; }
static void add(int b, btConvexInternalShape* s, btTransform at, float volume, Stuff t) { s->setMargin(s->getShapeType() == BOX_SHAPE_PROXYTYPE || s->getShapeType() == CONVEX_HULL_SHAPE_PROXYTYPE ? 0.02f : s->getMargin()); B[b].s->addChildShape(at, s); B[b].m.push_back(volume * t.density); B[b].stuff = t; }
void ph_box(int b, const float* h, const float* at, const float* quat, Stuff s) { add(b, new btBoxShape(v(h)), btTransform(q(quat), v(at)), 8 * h[0] * h[1] * h[2], s); }
void ph_ball(int b, float r, const float* at, Stuff s) { add(b, new btSphereShape(r), btTransform(btQuaternion::getIdentity(), v(at)), 4.18879f * r * r * r, s); }
void ph_pill(int b, const float* p, const float* o, float r, Stuff s) { btVector3 d = v(o) - v(p); float l = d.length(); add(b, new btCapsuleShapeZ(r, l), btTransform(shortestArcQuat(btVector3(0, 0, 1), d.normalized()), (v(o) + v(p)) / 2), 3.14159f * r * r * (l + 4 * r / 3), s); }
void ph_hull(int b, const float* p, int n, Stuff s) { btConvexHullShape* h = new btConvexHullShape(p, n, 12); btVector3 lo, hi; h->getAabb(btTransform::getIdentity(), lo, hi); btVector3 d = hi - lo; add(b, h, btTransform::getIdentity(), d.x() * d.y() * d.z() * 0.6f, s); }
void ph_ready(int b) {
    Body& o = B[b]; btTransform prin = btTransform::getIdentity(); btVector3 in(0, 0, 0); float mass = 0;
    if (o.kind == FREE) { for (float m : o.m) mass += m; o.s->calculatePrincipalAxisTransform(o.m.data(), prin, in); for (int i = 0; i < o.s->getNumChildShapes(); ++i) o.s->updateChildTransform(i, prin.inverse() * o.s->getChildTransform(i)); }
    btRigidBody::btRigidBodyConstructionInfo ci(mass, new btDefaultMotionState(o.at, prin.inverse()), o.s, in); ci.m_friction = o.stuff.friction; ci.m_restitution = o.stuff.bounce; ci.m_linearSleepingThreshold = 1; ci.m_angularSleepingThreshold = 0.2f;
    o.b = new btRigidBody(ci); o.b->setUserIndex(b); if (o.kind == LED) { o.b->setCollisionFlags(btCollisionObject::CF_KINEMATIC_OBJECT); o.b->setActivationState(DISABLE_DEACTIVATION); }
    if (o.stuff.fast) { o.b->setCcdMotionThreshold(0.05f); o.b->setCcdSweptSphereRadius(0.04f); }
    W->addRigidBody(o.b);
}
static int join(btTypedConstraint* c) { Join* j = new Join { c, {} }; c->setJointFeedback(&j->f); c->enableFeedback(true); W->addConstraint(c, true); J.push_back(j); return int(J.size()) - 1; }
static btTransform in(int b, btTransform t) { return B[b].b->getWorldTransform().inverse() * t; }
int ph_hinge(int a, int b, const float* at, const float* ax, float lo, float hi, float speed, float torque) {
    btTransform t(shortestArcQuat(btVector3(0, 0, 1), v(ax)), v(at)); auto* c = new btHingeConstraint(*B[a].b, *B[b].b, in(a, t), in(b, t));
    if (lo <= hi) c->setLimit(lo, hi); if (torque > 0) c->enableAngularMotor(true, -speed, torque * DT); return join(c);
}
int ph_ballpin(int a, int b, const float* at) { btTransform t(btQuaternion::getIdentity(), v(at)); return join(new btPoint2PointConstraint(*B[a].b, *B[b].b, in(a, t).getOrigin(), in(b, t).getOrigin())); }
int ph_weld(int a, int b, const float* at) { btTransform t(btQuaternion::getIdentity(), v(at)); return join(new btFixedConstraint(*B[a].b, *B[b].b, in(a, t), in(b, t))); }
int ph_load(int j, float* f, float* t) { *f = J[j]->f.m_appliedForceBodyA.length(); *t = J[j]->f.m_appliedTorqueBodyA.length(); return 1; }
void ph_unjoin(int j) { W->removeConstraint(J[j]->c); J[j]->c->getRigidBodyA().activate(); J[j]->c->getRigidBodyB().activate(); delete J[j]->c; delete J[j]; J[j] = nullptr; }
void ph_push(int b, const float* a, const float* w) { B[b].b->setLinearVelocity(v(a)); B[b].b->setAngularVelocity(v(w)); B[b].b->activate(true); }
void ph_at(int b, float* o) { btTransform t; B[b].b->getMotionState()->getWorldTransform(t); if (B[b].kind == FREE) { btTransform c; c = static_cast<btDefaultMotionState*>(B[b].b->getMotionState())->m_centerOfMassOffset; t = B[b].b->getWorldTransform() * c; } btVector3 p = t.getOrigin(); btQuaternion r = t.getRotation(); o[0] = p.x(); o[1] = p.y(); o[2] = p.z(); o[3] = r.x(); o[4] = r.y(); o[5] = r.z(); o[6] = r.w(); }
void ph_speed(int b, float* o) { btVector3 p = B[b].b->getLinearVelocity(), w = B[b].b->getAngularVelocity(); o[0] = p.x(); o[1] = p.y(); o[2] = p.z(); o[3] = w.x(); o[4] = w.y(); o[5] = w.z(); }
int ph_touches(Touch* to, int most) {
    int n = 0;
    for (int i = 0; i < D->getNumManifolds(); ++i) { btPersistentManifold* m = D->getManifoldByIndexInternal(i); const btRigidBody *a = btRigidBody::upcast(m->getBody0()), *b = btRigidBody::upcast(m->getBody1());
        for (int k = 0; k < m->getNumContacts(); ++k) { const btManifoldPoint& p = m->getContactPoint(k); if (!(p.getAppliedImpulse() > 0) || n >= most) continue; btVector3 at = p.getPositionWorldOnB(), u = b->getVelocityInLocalPoint(at - b->getCenterOfMassPosition()) - a->getVelocityInLocalPoint(at - a->getCenterOfMassPosition()), nn = p.m_normalWorldOnB; float un = u.dot(nn);
            to[n++] = { a->getUserIndex(), b->getUserIndex(), { at.x(), at.y(), at.z() }, { nn.x(), nn.y(), nn.z() }, p.getAppliedImpulse(), un, (u - nn * un).length() }; } }
    return n;
}
int ph_awake() { int n = 0; for (Body& b : B) n += b.kind == FREE && b.b->isActive(); return n; }
