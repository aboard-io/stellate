// Finish the two scores from workshop.mjs. The cut is 64 frames per four bars.
import {chromium,studio} from '../../tests/browser/site.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
const out=resolve(process.argv[2]||'workshop-prints');
const ff=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args],{cwd:out});
const b=await chromium.launch();
try {
  const p=await b.newPage();
  await p.goto(studio('#/open/lab/glitch'));
  await p.locator('.ws-glitch').waitFor();
  for(const moon of [false,true]){
    const slug=moon?'lunar-relay':'switchyard',duration=moon?50:40;
    for(let j=0;j<5;j++){
      const file=slug+j;
      const load=suffix=>'data:image/png;base64,'+readFileSync(join(out,file+suffix+'.png')).toString('base64');
      const data=await p.evaluate(async({clean,fault,j,moon})=>{
        const make=(w=384,h=216)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
        const image=async src=>{const img=new Image();img.src=src;await img.decode();return img;};
        const [a,b]=await Promise.all([image(clean),image(fault)]);
        const sheet=make(3072,1728),g=sheet.getContext('2d'),cut=make(),t=cut.getContext('2d'),frame=make(),f=frame.getContext('2d');
        const paint=(img,i)=>t.drawImage(img,i%8*384,(i>>3)*216,384,216,0,0,384,216);
        const ink=moon?'#ffce83':'#ff6233';
        const V=window.S88VideoEngine;
        for(let i=0;i<64;i++){
          const n=j*64+i;
          t.globalAlpha=1;
          paint(a,i);
          if(moon){
            t.globalCompositeOperation='screen';
            for(let k=1;k<=3;k++){t.globalAlpha=.23/k;paint(a,(i+64-k*2)%64);}
            t.globalCompositeOperation='source-over';
          }
          const pulse=moon?Math.pow((1-Math.cos(Math.PI*i/8))/2,3):Math.pow(1-(i%8)/8,4);
          t.globalAlpha=[.18,.64,.94,.83,.35][j]*pulse;
          paint(b,i);
          t.globalAlpha=1;
          if(j && i<9){
            const old=make();
            old.getContext('2d').drawImage(window.prior,i%8*384,(i>>3)*216,384,216,0,0,384,216);
            V.change(frame,old,cut,{mode:V.faults[(j+(moon?1:0))%3],amount:moon ? .48 : .9},(i+1)/9);
          }else f.drawImage(cut,0,0);
          f.save();
          if(n<32){
            f.globalAlpha=Math.min(1,(32-n)/8);
            f.fillStyle='#080910dc';f.fillRect(0,144,moon?257:240,53);
            f.fillStyle=ink;f.fillRect(0,144,6,53);
            f.font='bold 29px Arial';f.fillStyle='#fff6df';f.fillText(moon?'LUNAR RELAY':'SWITCHYARD',16,175);
            f.font='bold 8px monospace';f.fillStyle=ink;f.fillText(moon?'02   /   REVERSE   +   DOUBLE EXPOSURE':'01   /   PULSE   +   CONTACT PRINT',17,188);
          }else if(n>=296){
            f.globalAlpha=Math.min(1,(n-296)/6);
            f.fillStyle='#0c0b12e0';f.fillRect(0,150,384,46);
            f.fillStyle=ink;f.font='bold 10px monospace';f.fillText('STELLATE 88     /     SERIES 100   +   RADIOPHONIC WORKSHOP',16,169);
            f.fillStyle='#fffbec';f.fillText('FILM LAB     /     GLITCH LAB                         '+(moon?'02':'01'),16,184);
          }
          f.restore();
          g.drawImage(frame,i%8*384,(i>>3)*216);
        }
        window.prior=a;
        return sheet.toDataURL();
      },{clean:load(''),fault:load('-fault'),moon,j});
      writeFileSync(join(out,file+'-cut.png'),Buffer.from(data.split(',')[1],'base64'));
    }
    const list=Array.from({length:5},(_,i)=>"file '"+slug+i+".wav'").join('\n');
    writeFileSync(join(out,slug+'.txt'),list);
    const delay=moon?'aecho=0.85:0.83:469|937|1406:0.33|0.21|0.12':'aecho=0.94:0.94:188|375:0.24|0.13';
    const master=['highpass=f=32',delay,'stereotools=delay=7',moon?'volume=8.5dB':'volume=10dB',
      'alimiter=limit=0.91:level=false:latency=true','atrim=duration='+duration,'afade=t=in:d=0.06','afade=t=out:st='+(duration-2)+':d=2'].join(',');
    ff('-f','concat','-safe','0','-i',slug+'.txt','-af',master,'-c:a','pcm_s24le',slug+'.wav');
    ff('-framerate',moon?'1/10':'1/8','-i',slug+'%d-cut.png','-i',slug+'.wav',
      '-vf','untile=8x8,fps=24,tpad=stop_mode=clone:stop=12,trim=duration='+duration+',scale=1152:648:flags=neighbor,format=yuv420p,noise=alls=3:allf=t,fade=in:d=0.3,fade=out:st='+(duration-1.5)+':d=1.5',
      '-c:v','libx264','-preset','fast','-crf','17','-c:a','aac','-b:a','256k','-movflags','+faststart',slug+'.mp4');
    console.log('Finished',slug);
  }
}finally{await b.close();}
