#include "trial.h"
#include <Jolt/Jolt.h>
#include <Jolt/RegisterTypes.h>
#include <Jolt/Core/Factory.h>
#include <Jolt/Core/TempAllocator.h>
#include <Jolt/Core/JobSystemSingleThreaded.h>
#include <Jolt/Physics/PhysicsSettings.h>
#include <Jolt/Physics/PhysicsSystem.h>
#include <Jolt/Physics/Body/BodyCreationSettings.h>
#include <Jolt/Physics/Collision/EstimateCollisionResponse.h>
#include <Jolt/Physics/Collision/Shape/BoxShape.h>
#include <Jolt/Physics/Collision/Shape/SphereShape.h>
#include <Jolt/Physics/Collision/Shape/CapsuleShape.h>
#include <Jolt/Physics/Collision/Shape/ConvexHullShape.h>
#include <Jolt/Physics/Collision/Shape/StaticCompoundShape.h>
#include <Jolt/Physics/Constraints/HingeConstraint.h>
#include <Jolt/Physics/Constraints/PointConstraint.h>
#include <Jolt/Physics/Constraints/FixedConstraint.h>
#include <vector>
using namespace JPH;
struct BP final : BroadPhaseLayerInterface { uint GetNumBroadPhaseLayers() const override { return 2; } BroadPhaseLayer GetBroadPhaseLayer(ObjectLayer l) const override { return BroadPhaseLayer(uint8(l)); } };
struct OB final : ObjectVsBroadPhaseLayerFilter { bool ShouldCollide(ObjectLayer a, BroadPhaseLayer b) const override { return a == 1 || b.GetValue() == 1; } };
struct OO final : ObjectLayerPairFilter { bool ShouldCollide(ObjectLayer a, ObjectLayer b) const override { return a == 1 || b == 1; } };
struct Ear final : ContactListener { Touch t[1024]; int n = 0;
    void hear(const Body& a, const Body& b, const ContactManifold& m, ContactSettings& s) {
        CollisionEstimationResult r; EstimateCollisionResponse(a, b, m, r, s.mCombinedFriction, s.mCombinedRestitution, 8, 5);
        for (uint i = 0; i < m.mRelativeContactPointsOn1.size() && n < 1024; ++i) { Vec3 at = m.GetWorldSpaceContactPointOn1(i), u = b.GetPointVelocity(at) - a.GetPointVelocity(at); float un = u.Dot(m.mWorldSpaceNormal); if (r.mContactImpulse[i] <= 0) continue;
            t[n++] = { int(a.GetUserData()), int(b.GetUserData()), { at.GetX(), at.GetY(), at.GetZ() }, { m.mWorldSpaceNormal.GetX(), m.mWorldSpaceNormal.GetY(), m.mWorldSpaceNormal.GetZ() }, r.mContactImpulse[i], -un, (u - un * m.mWorldSpaceNormal).Length() }; } }
    void OnContactAdded(const Body& a, const Body& b, const ContactManifold& m, ContactSettings& s) override { hear(a, b, m, s); }
    void OnContactPersisted(const Body& a, const Body& b, const ContactManifold& m, ContactSettings& s) override { hear(a, b, m, s); } };
static BP bp; static OB ob; static OO oo; static Ear ear; static PhysicsSystem* W; static TempAllocatorImpl* T; static JobSystemSingleThreaded* K; static float DT = 0.002f;
struct Part { BodyCreationSettings s; StaticCompoundShapeSettings* c; Body* b; }; static std::vector<Part> B; static std::vector<Ref<TwoBodyConstraint>> J; static std::vector<int> kinds;
static Vec3 v(const float* p) { return { p[0], p[1], p[2] }; }
static Quat q(const float* p) { return Quat(p[0], p[1], p[2], p[3]).Normalized(); }
const char* ph_name() { return "jolt"; }
void ph_open() {
    static bool once = false; if (!once) { once = true; Allocate = [](size_t n) { return trial_alloc(n, 16); }; Free = trial_free; AlignedAllocate = [](size_t n, size_t a) { return trial_alloc(n, a); }; AlignedFree = trial_free;
        Reallocate = [](void* p, size_t o, size_t n) { void* r = trial_alloc(n, 16); if (p) { memcpy(r, p, o < n ? o : n); trial_free(p); } return r; }; Factory::sInstance = new Factory; RegisterTypes(); }
    T = new TempAllocatorImpl(4 << 20); K = new JobSystemSingleThreaded(256); W = new PhysicsSystem; W->Init(512, 0, 2048, 2048, bp, ob, oo); W->SetGravity({ 0, 0, -981 }); W->SetContactListener(&ear);
    PhysicsSettings s; s.mPenetrationSlop = 0.02f; s.mSpeculativeContactDistance = 0.05f; s.mMinVelocityForRestitution = 8; s.mManifoldTolerance = 0.01f; s.mBodyPairCacheMaxDeltaPositionSq = 1e-4f; s.mContactPointPreserveLambdaMaxDistSq = 0.01f; s.mPointVelocitySleepThreshold = 1; W->SetPhysicsSettings(s); B.clear(); J.clear();
}
void ph_close() { for (auto& j : J) if (j) W->RemoveConstraint(j); J.clear(); for (Part& p : B) if (p.b) { W->GetBodyInterface().RemoveBody(p.b->GetID()); W->GetBodyInterface().DestroyBody(p.b->GetID()); } B.clear(); delete W; delete K; delete T; }
void ph_step(float dt) { DT = dt; ear.n = 0; W->Update(dt, 1, T, K); }
int ph_body(int kind, const float* at, const float* quat) { Part p; p.c = new StaticCompoundShapeSettings; p.b = nullptr; p.s.mPosition = v(at); p.s.mRotation = q(quat); p.s.mMotionType = kind == STILL ? EMotionType::Static : kind == LED ? EMotionType::Kinematic : EMotionType::Dynamic; p.s.mObjectLayer = kind == STILL ? 0 : 1; p.s.mLinearDamping = p.s.mAngularDamping = 0; p.s.mMaxLinearVelocity = 1e4f; p.s.mMaxAngularVelocity = 1000; B.push_back(p); return int(B.size()) - 1; }
static void add(int b, ConvexShapeSettings* s, Vec3 at, Quat r, Stuff m) { s->SetDensity(m.density); B[b].c->AddShape(at, r, s); B[b].s.mFriction = m.friction; B[b].s.mRestitution = m.bounce; if (m.fast) B[b].s.mMotionQuality = EMotionQuality::LinearCast; }
void ph_box(int b, const float* h, const float* at, const float* quat, Stuff s) { add(b, new BoxShapeSettings(v(h), min(0.02f, 0.5f * min(h[0], min(h[1], h[2])))), v(at), q(quat), s); }
void ph_ball(int b, float r, const float* at, Stuff s) { add(b, new SphereShapeSettings(r), v(at), Quat::sIdentity(), s); }
void ph_pill(int b, const float* p, const float* o, float r, Stuff s) { Vec3 d = v(o) - v(p); float l = d.Length(); add(b, new CapsuleShapeSettings(l / 2, r), (v(o) + v(p)) / 2, Quat::sFromTo(Vec3::sAxisY(), d / l), s); }
void ph_hull(int b, const float* p, int n, Stuff s) { Array<Vec3> a; for (int i = 0; i < n; ++i) a.push_back(v(p + 3 * i)); add(b, new ConvexHullShapeSettings(a, 0.02f), Vec3::sZero(), Quat::sIdentity(), s); }
void ph_ready(int b) { Part& p = B[b]; ShapeSettings::ShapeResult r = p.c->mSubShapes.size() == 1 && p.c->mSubShapes[0].mPosition.IsNearZero() && p.c->mSubShapes[0].mRotation == Quat::sIdentity() ? p.c->mSubShapes[0].mShape->Create() : p.c->Create(); p.s.SetShape(r.Get()); p.s.mUserData = uint64(b); p.b = W->GetBodyInterface().CreateBody(p.s); W->GetBodyInterface().AddBody(p.b->GetID(), EActivation::Activate); }
static int join(TwoBodyConstraint* c) { W->AddConstraint(c); J.push_back(c); return int(J.size()) - 1; }
int ph_hinge(int a, int b, const float* at, const float* ax, float lo, float hi, float speed, float torque) { HingeConstraintSettings s; s.mPoint1 = s.mPoint2 = v(at); s.mHingeAxis1 = s.mHingeAxis2 = v(ax); s.mNormalAxis1 = s.mNormalAxis2 = v(ax).GetNormalizedPerpendicular(); if (lo <= hi) { s.mLimitsMin = min(0.f, lo); s.mLimitsMax = max(0.f, hi); } if (torque > 0) s.mMotorSettings.SetTorqueLimit(torque);
    HingeConstraint* c = static_cast<HingeConstraint*>(s.Create(*B[a].b, *B[b].b)); if (torque > 0) { c->SetMotorState(EMotorState::Velocity); c->SetTargetAngularVelocity(speed); } return join(c); }
int ph_ballpin(int a, int b, const float* at) { PointConstraintSettings s; s.mPoint1 = s.mPoint2 = v(at); return join(static_cast<TwoBodyConstraint*>(s.Create(*B[a].b, *B[b].b))); }
int ph_weld(int a, int b, const float* at) { FixedConstraintSettings s; s.mPoint1 = s.mPoint2 = v(at); return join(static_cast<TwoBodyConstraint*>(s.Create(*B[a].b, *B[b].b))); }
int ph_load(int j, float* f, float* t) { TwoBodyConstraint* c = J[j]; Vec3 p = Vec3::sZero(), r = Vec3::sZero(); if (c->GetSubType() == EConstraintSubType::Fixed) { p = static_cast<FixedConstraint*>(c)->GetTotalLambdaPosition(); r = static_cast<FixedConstraint*>(c)->GetTotalLambdaRotation(); } else if (c->GetSubType() == EConstraintSubType::Hinge) p = static_cast<HingeConstraint*>(c)->GetTotalLambdaPosition(); else p = static_cast<PointConstraint*>(c)->GetTotalLambdaPosition(); *f = p.Length() / DT; *t = r.Length() / DT; return 1; }
void ph_unjoin(int j) { W->GetBodyInterface().ActivateBody(J[j]->GetBody1()->GetID()); W->GetBodyInterface().ActivateBody(J[j]->GetBody2()->GetID()); W->RemoveConstraint(J[j]); J[j] = nullptr; }
void ph_push(int b, const float* a, const float* w) { W->GetBodyInterface().SetLinearAndAngularVelocity(B[b].b->GetID(), v(a), v(w)); }
void ph_at(int b, float* o) { Vec3 p = B[b].b->GetPosition(); Quat r = B[b].b->GetRotation(); o[0] = p.GetX(); o[1] = p.GetY(); o[2] = p.GetZ(); o[3] = r.GetX(); o[4] = r.GetY(); o[5] = r.GetZ(); o[6] = r.GetW(); }
void ph_speed(int b, float* o) { if (B[b].b->IsStatic()) { for (int i = 0; i < 6; ++i) o[i] = 0; return; } Vec3 p = B[b].b->GetLinearVelocity(), w = B[b].b->GetAngularVelocity(); o[0] = p.GetX(); o[1] = p.GetY(); o[2] = p.GetZ(); o[3] = w.GetX(); o[4] = w.GetY(); o[5] = w.GetZ(); }
int ph_touches(Touch* to, int most) { int n = ear.n < most ? ear.n : most; for (int i = 0; i < n; ++i) to[i] = ear.t[i]; return n; }
int ph_awake() { return int(W->GetNumActiveBodies(EBodyType::RigidBody)); }
