// Rapier, as trial.h asks it.
use rapier3d::prelude::*;
use std::alloc::{GlobalAlloc, Layout};
extern "C" { fn trial_alloc(n: usize, a: usize) -> *mut u8; fn trial_free(p: *mut u8); }
struct Mem;
unsafe impl GlobalAlloc for Mem { unsafe fn alloc(&self, l: Layout) -> *mut u8 { trial_alloc(l.size(), l.align()) } unsafe fn dealloc(&self, p: *mut u8, _: Layout) { trial_free(p) } }
#[global_allocator] static MEM: Mem = Mem;
#[repr(C)] #[derive(Clone, Copy)] pub struct Stuff { density: f32, friction: f32, bounce: f32, fast: i32 }
#[repr(C)] pub struct Touch { a: i32, b: i32, at: [f32; 3], normal: [f32; 3], impulse: f32, speed: f32, slide: f32 }
struct All { w: PhysicsWorld, b: Vec<RigidBodyHandle>, j: Vec<Option<ImpulseJointHandle>>, dt: f32 }
static mut S: Option<All> = None;
#[allow(static_mut_refs)] fn s() -> &'static mut All { unsafe { S.as_mut().unwrap() } }
unsafe fn v(p: *const f32) -> Vector { Vector::new(*p, *p.add(1), *p.add(2)) }
unsafe fn q(p: *const f32) -> Rotation { Rotation::from_xyzw(*p, *p.add(1), *p.add(2), *p.add(3)).normalize() }
#[no_mangle] pub extern "C" fn ph_name() -> *const u8 { b"rapier\0".as_ptr() }
#[no_mangle] pub extern "C" fn ph_open() { let mut w = PhysicsWorld::new(); w.gravity = Vector::new(0., 0., -981.); w.integration_parameters.length_unit = 10.; unsafe { S = Some(All { w, b: vec![], j: vec![], dt: 0.002 }) } }
#[no_mangle] pub extern "C" fn ph_close() { unsafe { S = None } }
#[no_mangle] pub extern "C" fn ph_step(dt: f32) { let a = s(); a.dt = dt; a.w.integration_parameters.dt = dt; a.w.step() }
#[no_mangle] pub unsafe extern "C" fn ph_body(kind: i32, at: *const f32, quat: *const f32) -> i32 {
    let b = match kind { 0 => RigidBodyBuilder::fixed(), 1 => RigidBodyBuilder::kinematic_velocity_based(), _ => RigidBodyBuilder::dynamic() }.pose(Pose::from_parts(v(at), q(quat)));
    let a = s(); let h = a.w.insert_body(b.user_data(a.b.len() as u128)); a.b.push(h); a.b.len() as i32 - 1
}
fn add(b: i32, c: ColliderBuilder, m: Stuff) { let a = s(); let h = a.b[b as usize]; if m.fast != 0 { a.w.bodies[h].enable_ccd(true) } a.w.insert_collider(c.density(m.density).friction(m.friction).restitution(m.bounce).restitution_combine_rule(CoefficientCombineRule::Max), Some(h)); }
#[no_mangle] pub unsafe extern "C" fn ph_box(b: i32, h: *const f32, at: *const f32, quat: *const f32, m: Stuff) { let h = v(h); add(b, ColliderBuilder::cuboid(h.x, h.y, h.z).position(Pose::from_parts(v(at), q(quat))), m) }
#[no_mangle] pub unsafe extern "C" fn ph_ball(b: i32, r: f32, at: *const f32, m: Stuff) { add(b, ColliderBuilder::ball(r).translation(v(at)), m) }
#[no_mangle] pub unsafe extern "C" fn ph_pill(b: i32, p: *const f32, o: *const f32, r: f32, m: Stuff) { add(b, ColliderBuilder::capsule_from_endpoints(v(p), v(o), r), m) }
#[no_mangle] pub unsafe extern "C" fn ph_hull(b: i32, p: *const f32, n: i32, m: Stuff) { let k: Vec<Vector> = (0..n as usize).map(|i| v(p.add(3 * i))).collect(); if let Some(c) = ColliderBuilder::convex_hull(&k) { add(b, c, m) } }
#[no_mangle] pub extern "C" fn ph_ready(b: i32) { let a = s(); let h = a.b[b as usize]; a.w.bodies[h].recompute_mass_properties_from_colliders(&a.w.colliders) }
fn join(a_: i32, b_: i32, j: impl Into<GenericJoint>) -> i32 { let a = s(); let h = a.w.insert_impulse_joint(a.b[a_ as usize], a.b[b_ as usize], j); a.j.push(Some(h)); a.j.len() as i32 - 1 }
fn local(b: i32, r: Rotation, at: Vector) -> Pose { let a = s(); a.w.bodies[a.b[b as usize]].position().inverse() * Pose::from_parts(at, r) }
#[no_mangle] pub unsafe extern "C" fn ph_hinge(a: i32, b: i32, at: *const f32, ax: *const f32, lo: f32, hi: f32, speed: f32, torque: f32) -> i32 {
    let r = Rotation::from_rotation_arc(Vector::X, v(ax)); let mut j = GenericJointBuilder::new(JointAxesMask::LOCKED_REVOLUTE_AXES).local_frame1(local(a, r, v(at))).local_frame2(local(b, r, v(at))).contacts_enabled(false);
    if lo <= hi { j = j.limits(JointAxis::AngX, [lo, hi]) } if torque > 0. { j = j.motor_velocity(JointAxis::AngX, speed, 1e6).motor_max_force(JointAxis::AngX, torque) } join(a, b, j.build())
}
#[no_mangle] pub unsafe extern "C" fn ph_ballpin(a: i32, b: i32, at: *const f32) -> i32 { let r = Rotation::IDENTITY; join(a, b, GenericJointBuilder::new(JointAxesMask::LOCKED_SPHERICAL_AXES).local_frame1(local(a, r, v(at))).local_frame2(local(b, r, v(at))).contacts_enabled(false).build()) }
#[no_mangle] pub unsafe extern "C" fn ph_weld(a: i32, b: i32, at: *const f32) -> i32 { let r = Rotation::IDENTITY; join(a, b, GenericJointBuilder::new(JointAxesMask::LOCKED_FIXED_AXES).local_frame1(local(a, r, v(at))).local_frame2(local(b, r, v(at))).contacts_enabled(false).build()) }
#[no_mangle] pub unsafe extern "C" fn ph_load(j: i32, f: *mut f32, t: *mut f32) -> i32 { let a = s(); let i = a.w.impulse_joints.get(a.j[j as usize].unwrap()).unwrap().impulses; *f = (i[0]*i[0] + i[1]*i[1] + i[2]*i[2]).sqrt() / a.dt; *t = (i[3]*i[3] + i[4]*i[4] + i[5]*i[5]).sqrt() / a.dt; 1 }
#[no_mangle] pub extern "C" fn ph_unjoin(j: i32) { let a = s(); if let Some(h) = a.j[j as usize].take() { a.w.remove_impulse_joint(h); } }
#[no_mangle] pub unsafe extern "C" fn ph_push(b: i32, l: *const f32, w: *const f32) { let a = s(); let h = a.b[b as usize]; a.w.bodies[h].set_linvel(v(l), true); a.w.bodies[h].set_angvel(v(w), true) }
#[no_mangle] pub unsafe extern "C" fn ph_at(b: i32, o: *mut f32) { let a = s(); let r = &a.w.bodies[a.b[b as usize]]; let p = r.translation(); let q = r.rotation(); for (i, x) in [p.x, p.y, p.z, q.x, q.y, q.z, q.w].iter().enumerate() { *o.add(i) = *x } }
#[no_mangle] pub unsafe extern "C" fn ph_speed(b: i32, o: *mut f32) { let a = s(); let r = &a.w.bodies[a.b[b as usize]]; let p = r.linvel(); let q = r.angvel(); for (i, x) in [p.x, p.y, p.z, q.x, q.y, q.z].iter().enumerate() { *o.add(i) = *x } }
#[no_mangle] pub unsafe extern "C" fn ph_touches(to: *mut Touch, most: i32) -> i32 {
    let a = s(); let mut n = 0;
    for p in a.w.contact_pairs() { for m in p.manifolds() { for sc in &m.data.solver_contacts {
        let (b1, b2) = match (m.data.rigid_body1, m.data.rigid_body2) { (Some(x), Some(y)) => (&a.w.bodies[x], &a.w.bodies[y]), _ => continue };
        let id = (sc.contact_id[0] & !(1u32 << 31)) as usize; if id >= m.points.len() || n >= most { continue } let i = m.points[id].data.impulse; if !(i > 0.) { continue }
        let (x, y) = m.data.solver_contact_world_points(sc, &a.w.bodies); let at = (x + y) * 0.5; let u = b2.velocity_at_point(at) - b1.velocity_at_point(at); let nn = m.data.normal; let un = u.dot(nn);
        *to.add(n as usize) = Touch { a: b1.user_data as i32, b: b2.user_data as i32, at: [at.x, at.y, at.z], normal: [nn.x, nn.y, nn.z], impulse: i, speed: -un, slide: (u - nn * un).length() }; n += 1;
    } } } n
}
#[no_mangle] pub extern "C" fn ph_awake() -> i32 { s().w.active_bodies().count() as i32 }
