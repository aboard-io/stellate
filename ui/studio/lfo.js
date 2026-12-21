// LFOs: their pictures on the page, and the box they are edited in.

import { clamp, clone, Doc, M, O, showToast, song, SPL } from './base.js';
import { getTrackSoundState } from './state.js';
import { fmtMs } from './format.js';
import { saveUiStateSync } from './save.js';
import { cleanAutoPoints, projectBars } from './automation.js';
import { clampGridDiv } from './row-ops.js';
import { activePatchFor, setPatchField } from './sound.js';
import { closeN9MatrixPopup, N9_LFO_SRCS, setPatchModRoute } from './mod-matrix.js';
import { commitTransforms, getOrCreateTfState } from './transforms.js';
import { scheduleRender } from './render.js';

export const MSEG_PRESETS = {
  pluck:  { pts: [[8, 100, -40], [260, 12, -55], [480, 0, -35]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 300 },
  swell:  { pts: [[1800, 100, -25], [2200, 68, 15], [3500, 0, -30]], sus: 1, ls: -1, le: -1, loop: 'NONE', r: 4200 },
  tail30: { pts: [[40, 100, -50], [2500, 72, -10], [8000, 42, -15], [19000, 0, -35]], sus: 1, ls: -1, le: -1, loop: 'NONE', r: 28000 },
  pulse:  { pts: [[10, 100, 0], [180, 15, -45], [10, 100, 0], [180, 15, -45], [320, 0, -20]], sus: -1, ls: 0, le: 2, loop: 'REPEAT', r: 450 },
  bounce: { pts: [[10, 100, -30], [240, 0, 50], [180, 72, -30], [200, 0, 50], [140, 46, -30], [220, 0, 0]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 220 },
  stair:  { pts: [[15, 100, -85], [320, 70, -85], [320, 42, -85], [320, 18, -85], [450, 0, 0]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 380 },
};

const LFO_SHAPE_TAGS = M.LFO_SHAPES;

export function lfoFreqHz(lfo,bpm) {
  const beats=M._internal.LFO_DIV_BEATS[lfo.div];
  return beats ? (bpm||120)/(60*beats) : .02*2**(12*(lfo.rate??50)/127);
}

// Sample the same shape used by the editor, including custom and cube shapes.
// Document edits replace the LFO object, invalidating only its own table.
const lfoPictures = new WeakMap();

export function previewLfo(lfo,phase) {
  let values=lfoPictures.get(lfo);
  if(!values){
    values=M.lfoPicture(lfo,[6,7,12].includes(lfo.shape)?4:1,256);
    lfoPictures.set(lfo,values);
  }
  const value=values[Math.floor((phase-Math.floor(phase))*256)];
  return lfo.uni?(value+1)*.5:value;
}

export const LFO_COLORS = ['#38d9ff', '#ffba33', '#cc66ee', '#62dbc2'];

const defaultPreviewLfo = M.lfo();

export function drawAllLfoCanvases(nowMs) {
  const nodes = document.querySelectorAll('canvas[data-lfo-cvs]');
  if (!nodes.length) return;
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;
  nodes.forEach(cvs => {
    const key = cvs.getAttribute('data-lfo-cvs') || '';
    const parts = key.split(':');
    const ti = Number(parts[0]);
    const li = clamp(Number(parts[1]) || 0, 0, 3);
    const tr = s.tracks[ti];
    if (!tr) return;
    const tSt = getTrackSoundState(ti);
    const patch = activePatchFor(tr, tr.mode === 3 ? (tSt.pad || 0) : 0);
    const lfo = patch?.lfo?.[li] || defaultPreviewLfo;
    const moving = window.S88Studio.lfoActive(patch,li);
    if(!cvs.getClientRects().length)return;
    const keyframe = moving ? null : lfo;
    if (!moving && cvs.staticFrame === keyframe) return;
    cvs.staticFrame = keyframe;
    const ctx = cvs.getContext && cvs.getContext('2d');
    if (!ctx) return;
    const w = cvs.width || 54;
    const h = cvs.height || 22;
    const col = LFO_COLORS[li] || '#38d9ff';
    const uni = !!lfo.uni;
    const depth = clamp(Number(lfo.depth != null ? lfo.depth : 100), 0, 100) / 100;
    const hz = lfoFreqHz(lfo, bpm);
    const phNow = ((tSec * hz + li * 0.23 + ti * 0.11) % 1 + 1) % 1;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070c14';
    ctx.fillRect(0, 0, w, h);

    // Axis line
    const midY = uni ? h - 3 : h * 0.5;
    ctx.strokeStyle = 'rgba(120, 165, 205, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const amp = uni ? (h - 6) * depth : (h * 0.5 - 3) * depth;
    const cycles = w >= 120 ? 2 : 1;
    const mapY = val => uni ? (h - 3 - val * amp) : (h * 0.5 - val * amp);

    // Waveform fill
    ctx.beginPath();
    const steps = Math.min(84, Math.max(28, w));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const y = mapY(previewLfo(lfo, u * cycles));
      if (i === 0) ctx.moveTo(x, midY);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, midY);
    ctx.closePath();
    ctx.fillStyle = col + '28';
    ctx.fill();

    // Waveform stroke
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const y = mapY(previewLfo(lfo, u * cycles));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = w >= 120 ? 1.8 : 1.4;
    ctx.stroke();

    if (!moving) return;
    ctx.globalAlpha = .55;
    // Moving phase cursor + dot riding waveform
    const cx = phNow * w;
    const cy = mapY(previewLfo(lfo, phNow * cycles));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, w >= 120 ? 2 : 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

export function closeN9LfoPopup() {
  const old = document.getElementById('n9-lfo-pop');
  if (old) old.remove();

}

export function openN9LfoPopup(trackIdx, lfoIdx, anchorEl) {
  closeN9MatrixPopup();
  closeN9LfoPopup();
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr) return;
  const padIdx = tr.mode === 3 ? clamp((getTrackSoundState(trackIdx).pad) || 0, 0, 7) : 0;
  const patch = activePatchFor(tr, padIdx);
  if (!patch) return;
  const li = clamp(Math.round(lfoIdx) || 0, 0, 3);
  const lfos = Array.isArray(patch.lfo) ? patch.lfo : [];
  const lfo = M.lfo(lfos[li]);
  const srcCode = N9_LFO_SRCS[li];

  const pop = document.createElement('div');
  pop.id = 'n9-lfo-pop';
  pop.className = 'n9-mat-pop n9-lfo-pop';

  // One tab per LFO
  const hdr = document.createElement('div');
  hdr.className = 'n9-mat-pop-hdr';
  const tabs = document.createElement('div');
  tabs.className = 'n9-lfo-pop-tabs';
  for (let i = 0; i < N9_LFO_SRCS.length; i++) {
    const tb = document.createElement('button');
    tb.type = 'button';
    tb.className = 'n9-lfo-pop-tab' + (i === li ? ' active' : '');
    tb.style.borderColor = i === li ? LFO_COLORS[i] : '';
    tb.style.color = i === li ? LFO_COLORS[i] : '';
    tb.textContent = 'L' + (i + 1);
    tb.onclick = () => openN9LfoPopup(trackIdx, i, anchorEl);
    tabs.appendChild(tb);
  }
  const title = document.createElement('span');
  title.className = 'n9-lfo-pop-title';
  title.textContent = (tr.name || ('TRK ' + (trackIdx + 1))) + ' · LFO ' + (li + 1);
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'n9-mat-pop-x';
  closeBtn.textContent = '×';
  closeBtn.onclick = closeN9LfoPopup;
  hdr.appendChild(tabs);
  hdr.appendChild(title);
  hdr.appendChild(closeBtn);
  pop.appendChild(hdr);

  // Large live waveform canvas
  const cvs = document.createElement('canvas');
  cvs.id = 'n9-lfo-pop-cvs';
  cvs.className = 'n9-lfo-pop-cvs';
  cvs.width = 276;
  cvs.height = 58;
  cvs.setAttribute('data-lfo-cvs', trackIdx + ':' + li);
  pop.appendChild(cvs);

  let repaintCube;
  const writeLfoField = (field, val, quiet) => {
    const curTr = song() && song().tracks && song().tracks[trackIdx];
    const curP = activePatchFor(curTr, padIdx);
    const curArr = (curP && Array.isArray(curP.lfo)) ? clone(curP.lfo) : [{}, {}, {}];
    while (curArr.length <= li) curArr.push({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 });
    curArr[li][field] = val;
    lfo[field] = val;
    if(field==='depth'||field==='uni')repaintCube?.();
    setPatchField(trackIdx, padIdx, ['lfo'], curArr, 'LFO ' + (li + 1) + ' ' + field.toUpperCase(), 'lfopop:' + trackIdx + ':' + li + ':' + field, !!quiet);
  };

  const chooser=document.createElement('select');
  chooser.setAttribute('aria-label','LFO shape or wavecube');
  const cubes=M.TABLE_ROM.filter(set=>set.frames?.length);
  LFO_SHAPE_TAGS.slice(0,13).forEach((tag,i)=>chooser.add(new Option(tag,'shape/'+i)));
  cubes.forEach(set=>chooser.add(new Option(set.name,'cube/'+set.name)));
  chooser.value=lfo.shape===13?'cube/'+lfo.table:'shape/'+lfo.shape;
  pop.appendChild(chooser);
  const map=document.createElement('div');
  pop.appendChild(map);
  function changeShape(fields,quiet){
    Object.assign(lfo,M.lfo({...lfo,...fields}));
    const current=activePatchFor(song().tracks[trackIdx],padIdx);
    const bank=Array.from({length:M.NUM_LFOS},(_,i)=>M.lfo(i===li?lfo:current.lfo?.[i]));
    setPatchField(trackIdx,padIdx,['lfo'],bank,'LFO '+(li+1)+' SHAPE','lfo-shape:'+trackIdx+':'+padIdx+':'+li,quiet);
  }
  function refreshCube(){
    repaintCube=null;
    map.replaceChildren();
    const set=cubes.find(c=>c.name===lfo.table);
    if(!set || (lfo.shape!==13 && M.lfoPlace(lfo.shape)<0))return;
    repaintCube=window.S88Studio.wavecube(map,{
      set,modulation:lfo,point:[lfo.pos,lfo.posY,lfo.posZ],preview:()=>M.lfoPicture(lfo,1,192),
      onMove:([pos,posY,posZ])=>{
        chooser.value='cube/'+set.name;
        changeShape({shape:13,pos,posY,posZ},true);
      },
      onCommit:scheduleRender
    });
  }
  chooser.onchange=()=>{
    changeShape(chooser.value.startsWith('shape/')?{shape:+chooser.value.slice(6)}:
      {shape:13,table:chooser.value.slice(5),pos:0,posY:0,posZ:0},false);
    refreshCube();
  };
  refreshCube();

  // Sync + Retrig + Uni row
  const optRow = document.createElement('div');
  optRow.className = 'n9-lfo-opt-row';
  const divSel = document.createElement('select');
  divSel.className = 'sig-sel sm';
  const divLabels = (M.LFO_DIVS || ['FREE', '1/16', '1/16D', '1/8', '1/8D', '1/4', '1/4D', '1/2', '1/2D', '1/1', '1.5', '2/1', '3/1', '4/1']);
  divLabels.forEach((dl, di) => {
    const o = document.createElement('option');
    o.value = String(di);
    o.textContent = di === 0 ? 'FREE' : ('SYNC ' + dl);
    if (di === (lfo.div | 0)) o.selected = true;
    divSel.appendChild(o);
  });
  divSel.onchange = () => { lfo.div = Number(divSel.value) | 0; writeLfoField('div', lfo.div, false); };
  const retBtn = document.createElement('button');
  retBtn.type = 'button';
  retBtn.className = 'n9-mini-btn' + (lfo.retrig ? ' active' : '');
  retBtn.textContent = 'RETRIG';
  retBtn.onclick = () => { lfo.retrig = lfo.retrig ? 0 : 1; retBtn.classList.toggle('active', !!lfo.retrig); writeLfoField('retrig', lfo.retrig, false); };
  const uniBtn = document.createElement('button');
  uniBtn.type = 'button';
  uniBtn.className = 'n9-mini-btn' + (lfo.uni ? ' active' : '');
  uniBtn.textContent = lfo.uni ? 'UNI' : 'BI';
  uniBtn.onclick = () => { lfo.uni = lfo.uni ? 0 : 1; uniBtn.classList.toggle('active', !!lfo.uni); uniBtn.textContent = lfo.uni ? 'UNI' : 'BI'; writeLfoField('uni', lfo.uni, false); };
  optRow.appendChild(divSel);
  optRow.appendChild(retBtn);
  optRow.appendChild(uniBtn);
  pop.appendChild(optRow);

  const slider=window.S88Studio.infoSlider;
  const rate=slider(pop,'Rate',lfo.rate,0,127,(v,q)=>writeLfoField('rate',v,q),v=>{
    const hz=lfoFreqHz({rate:v,div:0},s.bpm||120);
    return hz.toFixed(hz<1?2:1)+' Hz';
  },50);
  rate.hidden=!!lfo.div;
  divSel.addEventListener('change',()=>{rate.hidden=!!lfo.div;});
  slider(pop,'Depth',lfo.depth,0,100,(v,q)=>writeLfoField('depth',v,q),v=>v+'%',100);
  slider(pop,'Delay',lfo.delay||0,0,5000,(v,q)=>writeLfoField('delay',v,q),fmtMs,0);

  // Active routes for this LFO
  const rtWrap = document.createElement('div');
  rtWrap.className = 'n9-lfo-routes';
  const curMods = Array.isArray(patch.mod) ? patch.mod.filter(r => r && r.src === srcCode && r.amt !== 0) : [];
  if (curMods.length) {
    curMods.forEach(r => {
      const rr = document.createElement('div');
      rr.className = 'n9-lfo-rt-row';
      slider(rr,r.dst,r.amt,-100,100,(v,q)=>setPatchModRoute(trackIdx,padIdx,li,r.dst,v,q),
        v=>(v>0?'+':'')+v+'%',0);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'n9-mat-pop-x';
      del.textContent = '×';
      del.setAttribute('aria-label','Remove '+r.dst+' route');
      del.onclick = () => {
        setPatchModRoute(trackIdx, padIdx, li, r.dst, 0, false);
        openN9LfoPopup(trackIdx, li, anchorEl);
      };
      rr.appendChild(del);
      rtWrap.appendChild(rr);
    });
  } else {
    const empty = document.createElement('div');
    empty.className = 'n9-lfo-rt-empty';
    empty.textContent = 'Drag L' + (li + 1) + ' onto a control or tap a target below:';
    rtWrap.appendChild(empty);
  }
  const addRow = document.createElement('div');
  addRow.className = 'n9-lfo-add-row';
  ['VEC X', 'VEC Y', 'CUTOFF', 'RESONANCE', 'DRIVE', 'PITCH', 'VOICE PAN', 'VOICE VOLUME'].forEach(dst => {
    const ab = document.createElement('button');
    ab.type = 'button';
    ab.className = 'n9-mini-btn';
    ab.textContent = '+' + dst.replace('RESONANCE', 'RES').replace('VOICE ', 'V.');
    ab.onclick = () => {
      setPatchModRoute(trackIdx, padIdx, li, dst, 55, false);
      if ((dst === 'VEC X' || dst === 'VEC Y') && !tr.vecOn) {
        Doc.dispatch([O.set(['tracks', trackIdx, 'vecOn'], 1)], { label: 'VECTOR XY ON' });
      }
      openN9LfoPopup(trackIdx, li, anchorEl);
    };
    addRow.appendChild(ab);
  });
  rtWrap.appendChild(addRow);
  pop.appendChild(rtWrap);

  document.body.appendChild(pop);
  // Clamp strictly inside viewport and strictly above #screen-bottom
  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: 180, top: 120, right: 240, bottom: 160 };
  const botEl = document.getElementById('screen-bottom');
  const maxBot = (botEl ? botEl.getBoundingClientRect().top : window.innerHeight) - 8;
  const pw = pop.offsetWidth || 292;
  const ph = pop.offsetHeight || 310;
  let x = Math.round(rect.right + 8);
  if (x + pw > window.innerWidth - 8) x = Math.max(8, Math.round(rect.left - pw - 8));
  if (x + pw > window.innerWidth - 8) x = Math.max(8, window.innerWidth - pw - 8);
  let y = Math.round(rect.top - 10);
  if (y + ph > maxBot) y = Math.max(8, maxBot - ph);
  if (y < 8) y = 8;
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  drawAllLfoCanvases(performance.now());
}

// A drop prints one cycle of the selected shape into the visible lane.
// It stays editable with the same grid, lock, cycle and undo semantics as drawing.
export async function stampLfo(payload,tgt){
  const s=song(),source=s.tracks[payload.ti];
  const patch=activePatchFor(source,getTrackSoundState(payload.ti).pad||0);
  const lfo=M.lfo(patch?.lfo?.[payload.lfo]);
  const shape=count=>M.lfoPicture(lfo,[6,7,12].includes(lfo.shape)?4:1,count)
    .map(v=>clamp(.5+.5*v*(lfo.depth??100)/100,0,1));
  if(tgt.hasAttribute('data-auto-track')){
    const lanes=clone(s.automation||[]);
    const ti=Number(tgt.dataset.autoTrack);
    let lane=lanes.find(l=>l.id===tgt.dataset.laneId);
    if(!lane){
      lane={id:'lfo-'+Date.now(),name:s.tracks[ti].name+' PAN',
        target:{track:ti,param:'pan',label:'Pan',lo:-100,hi:100},mode:'override',on:1};
      lanes.push(lane);
    }
    const bars=projectBars(s),count=Math.min(255,Math.ceil(bars*4));
    lane.points=cleanAutoPoints(shape(count).map((val,i)=>({bar:i*bars/count,val})));
    Doc.dispatch([O.set(['automation'],lanes)],{label:'DRAW LFO CURVE'});
  }else{
    const ti=Number(tgt.dataset.track),sec=Number(tgt.dataset.sec),key=tgt.dataset.laneKey;
    const lane=SPL.meta.lanes.find(l=>l.op===tgt.dataset.laneOp);
    if(!lane)return;
    const st=getOrCreateTfState(s,sec,ti);
    const div=clampGridDiv(st.grids?.[key]||1),n=Math.max(1,Math.ceil(st.nBars*div));
    const period=Math.min(n,Math.round((st.cycle[key]||0)*div)||n);
    const values=shape(period),next=st.lanes[key].slice();
    for(let i=0;i<period;i++){
      const value=await SPL.laneF2V(lane,values[i]);
      for(let j=i;j<n;j+=period)if(!st.locked?.includes(Math.floor(j/div)))next[j]=value;
    }
    if(song()!==s||!tgt.isConnected)return;
    st.lanes[key]=next;
    await commitTransforms(sec,ti,st,null,'DRAW LFO '+lane.name);
    M.flush?.();
    saveUiStateSync();
  }
  scheduleRender();
  showToast('LFO '+(payload.lfo+1)+' shape drawn · Undo to restore');
}
