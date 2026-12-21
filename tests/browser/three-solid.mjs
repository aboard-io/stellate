// Run against the local ui/ server. No change to the deployed browser bundle.
import {chromium, machine} from './site.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const out='build/review/three';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({args:['--use-angle=swiftshader']});
try {
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1024,height:640}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/trial/*.js',r=>{
    const name=new URL(r.request().url()).pathname.split('/').pop();
    return r.fulfill({contentType:'text/javascript',path:name==='preview.js'?'tools/three-solid.mjs':'node_modules/three/build/'+name});
  });
  await page.goto(machine());
  await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{three:'/trial/three.module.js'}})});
  await page.waitForFunction(()=>window.S88V?.ready);
  await page.waitForFunction(()=>window.S88Boot?.lines?.length && S88Boot.lines.every(l=>l.state!=='busy'));
  for(let i=0;i<40 && await page.evaluate(()=>S88BootScreen.showing());i++) {
    await page.waitForTimeout(250);
    await page.keyboard.press('Space');
  }
  console.log(await page.evaluate(async()=>{
    const gl=document.createElement('canvas').getContext('webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    await S88C.exec('transport.stop');
    await S88C.exec('song.init',{}, {confirmed:true});
    await S88C.exec('go.design');
    await S88App.splOpen('pictures/solid');
    await S88C.exec('spl.picture',{});
    await S88C.exec('spl.picture',{at:6});
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'WebGL2';
  }));
  for(const mode of ['hi','lo']) {
    if (mode==='lo') await page.evaluate(()=>{ S88C.exec('view.lores',{on:1}); S88V.lo.go('script'); });
    await page.waitForTimeout(250);
    await page.waitForFunction(id=>S88K.hits.some(h=>h.id.startsWith(id)),mode==='hi'?'sp.picture.control.light':'lo.sp.control.light',{timeout:3000});
    const result=await page.evaluate(async()=>{
      const {preview}=await import('/trial/preview.js');
      const A=S88App, MA=A.motion, d=A.pictureDraft(), sc=MA.scene(d.song,d.k);
      const gpu=preview(sc), render=MA.render;
      const reference=t=>render(d.song,d.k,t).px;
      const pot=sc.shapes.find(sh=>sh.kind==='TEAPOT').col>>4;
      const timings=[[],[]], stats=[];
      for(let i=-6;i<64;i++) {
        const at=(i+6)%64*0.5;
        const frames=[];
        for(const n of (i%2?[1,0]:[0,1])) {
          const start=performance.now();
          frames[n]=n?gpu.frame(at):reference(at);
          if (i>=0) timings[n].push(performance.now()-start);
        }
        if(i<0) continue;
        let overlap=0, union=0, error=0, count=0;
        for(let j=0;j<frames[0].length;j++) {
          const a=frames[0][j], b=frames[1][j];
          if(a===sc.bg && b===sc.bg) continue;
          union++;
          if(a!==sc.bg && b!==sc.bg && a>>4===b>>4) {
            overlap++;
            if(a>>4===pot) {error+=Math.abs(a-b); count++;}
          }
        }
        stats.push([overlap/union,error/count]);
      }
      const allowed=new Set(reference(6));
      const turned=await MA.draft(S88State.U.spl.src,S88.song,d.k,{light:100,pitch:45,turn:2});
      const alt=MA.scene(turned.song,d.k);
      if(alt.lights[0].az!==100 || alt.cam.pitch!==45) throw Error('SPL controls did not reach scene');
      const variant=preview(alt);
      for(const scene of [sc,alt]) {
        const adapter=scene===sc?gpu:variant;
        const song=scene===sc?d.song:turned.song;
        for(let t=0;t<32;t+=2) {
          for(const px of [adapter.frame(t),render(song,d.k,t).px]) {
            if(px.subarray(0,320).some(c=>c!==sc.bg) || px.subarray(-320).some(c=>c!==sc.bg))
              throw Error('Cropped scene at '+t+' pitch '+scene.cam.pitch);
          }
        }
      }
      variant.dispose();
      const colours=[...new Set(gpu.frame(6))];
      window.trial=(on)=>{
        MA.render=on ? (s,k,t)=>({...render(s,k,t),px:gpu.frame(t)}) : render;
        d.at=on?6.001:6;
        if(!on) gpu.dispose();
      };
      return {times:timings.map(ns=>{ns.sort((a,b)=>a-b);return [ns[32],ns[60]]}),
        agreement:Math.min(...stats.map(s=>s[0])), shade:Math.max(...stats.map(s=>s[1])),
        colours:colours.length, extraRows:colours.filter(c=>![...allowed].some(a=>a>>4===c>>4))};
    });
    console.log(mode,result);
    for(const on of [false,true]) {
      if(on) await page.evaluate(()=>trial(true));
      await page.waitForTimeout(200);
      await page.screenshot({path:out+'/'+mode+(on?'-three':'-chip')+'.png'});
    }
    await page.evaluate(()=>trial(false));
    assert.deepEqual(result.extraRows,[]);
    assert.ok(result.agreement>0.7 && result.shade<3);
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
