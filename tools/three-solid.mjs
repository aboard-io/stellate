// Experimental preview for pictures/solid. Loaded only by the comparison tool.
import * as T from 'three';

const rad = T.MathUtils.degToRad;
const threshold = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];

export function preview(sc) {
  const {S88Motion:MO,S88Solid:SO} = window;
  const {W,H} = MO;
  const gpu = new T.WebGLRenderer({antialias:false});
  const target = new T.WebGLRenderTarget(W,H);
  const raw = new Uint8Array(W*H*4);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(2*Math.atan(H/(2*sc.cam.eye))*180/Math.PI,W/H,8,5000);
  camera.position.z = sc.cam.eye;
  // The chip's positive Z points away from the viewer.
  const stage = new T.Group();
  scene.add(stage);
  stage.scale.z = -1;
  const view = new T.Group();
  stage.add(view);
  view.rotation.set(-rad(sc.cam.pitch),-rad(sc.cam.yaw),0,'YXZ');
  scene.add(new T.AmbientLight(0xffffff, Math.PI*sc.amb/100));
  for (const l of sc.lights) {
    const lamp = new T.DirectionalLight(0xffffff,Math.PI*l.level/100);
    const a=rad(l.az), e=rad(l.el);
    lamp.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
    stage.add(lamp);
  }
  // Store brightness in red and an unlit object ID in green. Palette lookup
  // happens after the depth test, before presenting the frame to the editor.
  const objects = sc.shapes.map((sh,i)=>{
    const m=SO.mesh(sh), id=(i+1)/255;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(m.v.flat(),3));
    let object;
    if (sh.shade==='WIRE') {
      geometry.setIndex(m.e.flat());
      object=new T.LineSegments(geometry,new T.LineBasicMaterial({color:new T.Color(0,id,0)}));
    } else {
      geometry.setAttribute('normal',new T.Float32BufferAttribute(m.vn.flat(),3));
      geometry.setIndex(m.f.flatMap(f=>f.slice(2).flatMap((v,j)=>[f[0],f[j+1],v])));
      object=new T.Mesh(geometry,new T.MeshLambertMaterial({
        color:0xff0000, emissive:new T.Color(0,id,0), flatShading:sh.shade==='FLAT'
      }));
    }
    view.add(object);
    return object;
  });
  return {
    frame(at) {
      objects.forEach((object,i)=>{
        const sh=sc.shapes[i], p=MO.poseAt(sh,at);
        object.position.set(p.x-W/2,H/2-p.y,p.z);
        object.scale.setScalar(sh.w*p.s/200);
        object.rotation.set(-rad(p.rx),rad(p.ry),-rad(p.r),'YXZ');
      });
      gpu.setRenderTarget(target);
      gpu.render(scene,camera);
      gpu.readRenderTargetPixels(target,0,0,W,H,raw);
      const px=new Uint8Array(W*H);
      for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
        const i=((H-1-y)*W+x)*4, sh=sc.shapes[raw[i+1]-1];
        const bias=sh?.dither ? threshold[(y&3)*4+(x&3)]/16 : 0.5;
        px[y*W+x]=!sh ? sc.bg : sh.shade==='WIRE' ? sh.col : SO.ramp(sh.col)+Math.floor(15*raw[i]/255+bias);
      }
      return px;
    },
    dispose() {
      for(const obj of objects) { obj.geometry.dispose(); obj.material.dispose(); }
      target.dispose(); gpu.dispose(); gpu.forceContextLoss();
    }
  };
}
