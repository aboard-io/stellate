// Pattern gestures use the same step clock and document edits as notes.
(() => {
'use strict';
const selected = new Map();
function add(parent, tag, label='') {
  const el=document.createElement(tag);
  el.textContent=label;
  parent.append(el);
  return el;
}
function matches(a,o) {
  if(o.type==='STRING_FUSE')
    return ['arco','strings','contact','damped','pickup'].includes(a.family)||a.id==='VIBRATO';
  if(o.type==='PIANO'||o.type==='GUITAR'||o.type==='STRUCK'){
    if(['arco','strings','contact','damped'].includes(a.family)||a.id==='VIBRATO')return true;
  }
  if (o.type==='PHYS' && o.wave>=9 && o.wave<=23) {
    if(a.family==='damped')return true;
    if(o.wave<=12)return ['contact','arco','strings'].includes(a.family)||a.id==='VIBRATO';
    if(o.wave<=15)return a.family==='free'||a.id==='WIND BREATH';
    return a.family==='hand'||(o.wave<=21?['skin','contact'].includes(a.family):a.family==='loose');
  }
  if(o.type==='PHYS'&&o.wave>=32)return o.wave===32&&(a.family==='free'||a.id==='WIND BREATH');
  if (a.family==='both') return ['WIND','BRASS'].includes(o.type);
  if (a.family==='trombone') return o.type==='BRASS' && o.wave===2;
  return a.family===o.type;
}
function drawLane(row, lane, label, notes, save) {
  const vals=lane.vals.slice(), n=vals.length;
  if (!n) return;
  const canvas=add(row,'canvas'), ctx=canvas.getContext('2d');
  canvas.width=1536; canvas.height=96;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',label+' · arrows select and adjust a step');
  const w=canvas.width/n, y=v=>88-80*v/127;
  const accent=getComputedStyle(row).getPropertyValue('--tr-col').trim()||'#6cdac1';
  function paint(active=-1) {
    ctx.clearRect(0,0,canvas.width,96);
    ctx.fillStyle=accent;
    ctx.globalAlpha=.3;
    for(const note of notes) ctx.fillRect(note.s*w,0,Math.max(1,note.l*w-2),5);
    ctx.globalAlpha=1;
    for(let i=0;i<n;i++) {
      ctx.fillStyle=i%4?'#ffffff10':'#ffffff32';
      ctx.fillRect(i*w,0,2,96);
    }
    ctx.fillStyle='#ffffff29'; ctx.fillRect(0,y(64),canvas.width,1);
    ctx.beginPath();
    let v=vals.findLast(v=>v>=0)??0;
    for(let i=0;i<n;i++) {
      if(vals[i]>=0)v=vals[i];
      ctx.lineTo(i*w,y(v));
      if(lane.shape==='STEP'||!lane.shape) ctx.lineTo((i+1)*w,y(v));
    }
    ctx.lineTo(n*w,y(lane.shape==='GLIDE' && vals[0]>=0?vals[0]:v));
    ctx.strokeStyle=accent; ctx.lineWidth=4; ctx.stroke();
    ctx.lineTo(n*w,96); ctx.lineTo(0,96);
    ctx.globalAlpha=.18; ctx.fillStyle=accent; ctx.fill(); ctx.globalAlpha=1;
    if(active>=0){ctx.fillStyle='#ffffff29';ctx.fillRect(active*w,0,w,96);}
  }
  paint();
  let last=-1, focus=0;
  const caption=row.querySelector('button');
  function drag(e) {
    const r=canvas.getBoundingClientRect();
    const i=Math.max(0,Math.min(n-1,Math.floor(n*(e.clientX-r.left)/r.width)));
    let v=Math.max(0,Math.min(127,Math.round((88-96*(e.clientY-r.top)/r.height)*127/80)));
    if(lane.dst==='SOSTENUTO') v=v>=64?127:0;
    if(['SLIDE','BOW SPEED'].includes(lane.dst) && Math.abs(v-64)<5)v=64;
    if(last>=0 && last!==i && lane.dst!=='SOSTENUTO') {
      for(let j=last+Math.sign(i-last);j!==i;j+=Math.sign(i-last))
        vals[j]=Math.round(vals[last]+(v-vals[last])*(j-last)/(i-last));
    } else if(last>=0 && lane.dst==='SOSTENUTO') vals.fill(v,Math.min(last,i)+1,Math.max(last,i));
    vals[i]=v; focus=last=i; paint(i);
    canvas.setAttribute('aria-valuetext',label+' '+v);
  }
  canvas.onpointerdown=e=>{e.stopPropagation();canvas.setPointerCapture(e.pointerId);drag(e)};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))drag(e)};
  canvas.onpointerup=e=>{if(last>=0){drag(e);last=-1;save(vals)}};
  canvas.onpointercancel=()=>{last=-1;vals.splice(0,n,...lane.vals);caption.textContent=label;paint()};
  canvas.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') focus=Math.max(0,Math.min(n-1,focus+(e.key==='ArrowLeft'?-1:1)));
    else vals[focus]=Math.max(0,Math.min(127,vals[focus]+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?1:8)));
    canvas.setAttribute('aria-valuetext',label+' '+vals[focus]);paint(focus);
  };
  canvas.onblur=()=>{caption.textContent=label;paint();if(vals.some((v,i)=>v!==lane.vals[i]))save(vals)};
}
window.S88Studio.articulations=(root,tr,commit)=>{
  if(!tr?.patterns?.length || tr.mode>=4)return;
  const defs=window.S88.ARTICULATIONS;
  const voices=p=>{
    if(p?.materialMode===5){
      const m=p.material, w=p.materialMix;
      return [{type:'STRING_FUSE',pos:127*(w?.[0]||0)*m[3]/100,posY:m[5]*1.27,posZ:107,
        damp:m[9],hard:m[4]*1.27,pickup:127*(w?.[15]??.25)}];
    }
    return p?.materialMode?p.ops.slice(0,1):p?.ops||[];
  };
  const ops=tr.mode===3?(tr.kit||[]).flatMap(voices):voices(tr.patch);
  const available=defs.filter(a=>ops.some(o=>matches(a,o)) && (a.family!=='PIANO'||tr.mode===0||a.id==='SOFT PEDAL'));
  const key=root.dataset.artTrack;
  const pi=Math.min(tr.patterns.length-1,Math.max(0,selected.get(key)??tr.cur??0));
  const pat=tr.patterns[pi], lanes=pat.lanes||[];
  if(!available.length&&!lanes.some(l=>defs.some(a=>a.id===l.dst)))return;
  const header=add(root,'header');
  add(header,'strong','Articulation');
  const pick=add(header,'select');
  pick.ariaLabel='Edit pattern';
  tr.patterns.forEach((p,i)=>pick.add(new Option('Pattern '+(p.name||i+1),i,false,i===pi)));
  pick.onchange=()=>{selected.set(key,+pick.value);root.replaceChildren();window.S88Studio.articulations(root,tr,commit)};
  const menu=add(header,'select');
  menu.ariaLabel='Add articulation'; menu.add(new Option('＋ Add lane',''));
  for(const a of available) if(!lanes.some(l=>l.dst===a.id))menu.add(new Option(a.label,a.id));
  menu.disabled=menu.length===1||lanes.length>=32;
  menu.onchange=()=>{
    const a=available.find(a=>a.id===menu.value);
    if(!a)return;
    const op=ops.find(o=>matches(a,o));
    const modal=op.type==='PIANO'||op.type==='GUITAR'||op.type==='STRUCK';
    const initial={
      'BOW PRESSURE':modal?0:op.pos,'BOW SPEED':modal?107:op.posZ,
      'CONTACT HARDNESS':modal?op.pos:op.hard??64,'PICKUP POSITION':op.pickup??32,
      'CONTACT DAMPING':modal?0:undefined
    };
    const v=Math.round(initial[a.id]??(a.field?(op[a.field]||0)*(['pos','posY','posZ'].includes(a.field)?1:1.27):a.id==='SLIDE'?64:0));
    const shape=a.family==='PIANO'||['HAMMER STRIKE','STRING PLUCK','WIND TONGUE','HAND STRIKE','HAND ROLL','SHAKE ENERGY'].includes(a.id)?'STEP':'GLIDE';
    commit(pi,[...lanes,{dst:a.id,vals:Array(pat.len).fill(v),on:1,play:'LOOP',shape,intensity:100}],'Add '+a.label);
  };
  add(header,'small',available.some(a=>a.family==='strings')?'Hammer and pluck fire on a rise from rest · bow speed reverses at center':'Draw across steps · repeats with pattern');
  lanes.forEach((l,i)=>{
    const a=defs.find(a=>a.id===l.dst);
    if(!a)return;
    const update=fields=>commit(pi,lanes.map((x,j)=>j===i?{...x,...fields}:x),'Edit '+a.label);
    const row=add(root,'div'), toggle=add(row,'button',a.label);
    toggle.setAttribute('aria-pressed',String(l.on!==0));
    toggle.title=available.includes(a)?'Enable or bypass '+a.label:'Inactive for this instrument or track mode';
    row.classList.toggle('inactive',l.on===0||!available.includes(a));
    toggle.onclick=()=>update({on:l.on===0?1:0});
    drawLane(row,l,a.label,pat.notes||[],vals=>update({vals}));
    const shape=add(row,'button',l.shape==='GLIDE'?'Glide':'Step');
    shape.title='Switch between stepped and continuous motion';
    shape.onclick=()=>update({shape:l.shape==='GLIDE'?'STEP':'GLIDE',intensity:100});
    const remove=add(row,'button');
    window.S88Studio.icon(remove,'trash'); remove.ariaLabel='Remove '+a.label;
    remove.onclick=()=>commit(pi,lanes.filter((_,j)=>j!==i),'Remove '+a.label);
  });
};
})();
