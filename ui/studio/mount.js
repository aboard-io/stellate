// A tree of nodes from SPL, made into DOM and SVG.

import { appEl, song, SPL, SVG_NS } from './base.js';
import { ui } from './state.js';
import { attachDrag, dispatchAction } from './actions.js';
import { buildHostContext, buildSongSnapshot } from './context.js';
import { formatInfoSliderVal } from './format.js';
import { attachPicker } from './picker.js';
import { scheduleRender } from './render.js';

// Reuse the SPL renderer for just the active strip. Leave the pointer target
// mounted and coalesce moves while a previous frame is in flight.
let pendingStrip=null,paintingStrip=false;

function previewRow(el){
  const row=el.closest('.row-track,.desk-detail>.lane-body-sig');
  if(!row?.querySelector('svg:not(.ds-icon)'))return;
  pendingStrip=row;
  if(paintingStrip)return;
  paintingStrip=true;
  requestAnimationFrame(async ()=>{
    const root=pendingStrip;
    pendingStrip=null;
    try{
      if(!root.isConnected)return;
      const s=song(),snap=buildSongSnapshot(s),ctx=buildHostContext(s);
      const id=root.dataset.track??root.dataset.sigTrack,ti=Number(id);
      const fn=({submix:'render_submix_row',fxrack:'render_fx_rack_row',master:'render_master_mix_row'})[id];
      const channel=root.matches('.desk-detail>.lane-body-sig');
      const body=fn||channel?root:root.querySelector('.lane-body-sig');
      if(!body)return;
      const tree=fn?await SPL.call(fn,snap,ui,ctx):
        await SPL.call(root.dataset.rowView==='sound'?'render_sound_row':'render_mix_row',snap,snap.tracks[ti],ti,channel?{...ui,compact_all:false,compact_rows:{}}:ui,ctx);
      if(!body.isConnected)return;
      const previews=[];
      function visit(node){
        if(node?.t==='svg' && !node.c?.includes('ds-icon'))previews.push(node);
        else node?.ch?.forEach(visit);
      }
      visit(tree);
      const old=body.querySelectorAll('svg:not(.ds-icon)');
      if(old.length===previews.length)old.forEach((svg,i)=>svg.replaceWith(mountNode(previews[i],true)));
      if(channel){
        const eq=body.querySelector('.eq-oled-wrap svg');
        const mini=appEl.querySelector('.desk-strip.selected .desk-eq');
        if(eq && mini)mini.replaceChildren(eq.cloneNode(true));
      }
    }finally{
      paintingStrip=false;
      if(pendingStrip)previewRow(pendingStrip);
    }
  });
}

// what a slider needs of the page
const sliderHost = { formatInfoSliderVal, dispatchAction, scheduleRender, preview: previewRow };

export function mountNode(node, parentSvg = false) {
  if (node == null) return null;
  if (node.t === 'frag') {
    const frag = document.createDocumentFragment();
    for (const child of node.ch || []) {
      const el = mountNode(child, parentSvg);
      if (el) frag.appendChild(el);
    }
    return frag;
  }
  const isSvg = !!(node.svg || parentSvg);
  const el = isSvg ? document.createElementNS(SVG_NS, node.t) : document.createElement(node.t);

  if (node.c) {
    if (isSvg) el.setAttribute('class', node.c);
    else el.className = node.c;
  }
  if (node.a) {
    for (const [k, val] of Object.entries(node.a)) {
      if (val === false || val == null) continue;
      if (val === true) {
        if (!isSvg && (k === 'disabled' || k === 'selected' || k === 'readonly' || k === 'checked')) {
          el[k === 'readonly' ? 'readOnly' : k] = true;
        } else {
          el.setAttribute(k, '');
        }
      } else {
        el.setAttribute(k, String(val));
      }
    }
  }
  if (node.s) {
    for (const [k, val] of Object.entries(node.s)) {
      if (k.startsWith('--')) el.style.setProperty(k, String(val));
      else el.style[k] = String(val);
    }
  }
  if (node.txt != null) el.textContent = String(node.txt);
  if (node.infoSlider) window.S88Studio.infoSlider = window.S88Studio.infoSliderFactory(node.infoSlider,mountNode);
  if (node.icon) window.S88Studio.icon(el, node.icon);

  if (Array.isArray(node.ch)) {
    for (const child of node.ch) {
      const cEl = mountNode(child, isSvg);
      if (cEl) el.appendChild(cEl);
    }
  }
  if (node.v != null && !isSvg) el.value = String(node.v);

  if (node.on) {
    for (const [evName, act] of Object.entries(node.on)) {
      const opts = evName === 'wheel' ? { passive: false } : undefined;
      el.addEventListener(evName, ev => {
        if (act.stop) ev.stopPropagation();
        if (act.prevent || evName === 'wheel' || evName === 'contextmenu') ev.preventDefault();
        if (act.do && act.do !== 'noop') dispatchAction(act, ev, el);
      }, opts);
    }
  }
  if (node.drag) {
    if (node.drag.kind === 'infoslider') window.S88Studio.attachInfoSlider(el, node.drag, sliderHost);
    else attachDrag(el, node.drag);
  }
  if (node.picker) attachPicker(el, node.picker);
  return el;
}
