// The Studio as a host of the energy and arranging controls (docs/STUDIO_HOSTS.md): what they read, and how they edit.

import { Doc, M, O, song } from './base.js';
import { ui } from './state.js';
import { clearLoop, stopPlayback } from './transport.js';
import { scheduleRender } from './render.js';

export const studioHost=window.S88Control.createHost({
  read:()=>song(),band:M.band,
  storage:{getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)},
  replace:(next,label)=>{
    stopPlayback();
    clearLoop();
    Doc.load(next,{undoable:true,label});
    ui.active_track=0;
    ui.selected_sec=0;
    ui.row_views={};
    ui.tab='arrange';
    scheduleRender();
  },
  set:(path,value,label)=>Doc.dispatch([O.set(path,value)],{label})
});

export const {guideSeed}=studioHost;
