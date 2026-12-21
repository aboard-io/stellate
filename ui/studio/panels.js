// Learn, Energy and the patchbay: panels with one switch each.

import { clamp, M, showToast } from './base.js';
import { live, ui } from './state.js';
import { dispatchAction, on } from './actions.js';
import { stopPlayback } from './transport.js';
import { projectBars } from './automation.js';
import { ensureBandReady } from './band.js';
import { composerSong } from './pro.js';
import { scheduleRender } from './render.js';
import { loadCustomGenres } from './library.js';
import { guideSeed, studioHost } from './host.js';

on({
  open_patchbay() {
    ui.patchbay_open = true;
    ui.cpu_open = false;
    scheduleRender();
  },

  close_patchbay() {
    ui.patchbay_open = false;
    scheduleRender();
  },

  learn_open({ s }) {
    window.S88Studio.learn({genre:studioHost.composerGenre()||s.band?.genre,stop:stopPlayback});
  },

  async energy_open({ act, s }) {
    const ready=await ensureBandReady();
    const B=M.band;
    if(ui.hub_open){ui.hub_open=false;scheduleRender();}
    const draft=live.energyDraft;
    live.energyDraft=null;
    window.S88Studio.energy({
      profiles:loadCustomGenres(),selectedProfile:act.profile,draft,
      composerGenre:studioHost.composerGenre(),composerCurve:studioHost.composerCurve,
      curves:B.CURVES,formOf:B.formOf,sectionLevels:B.sectionLevels,genreDefault:name=>B.genre(name)?.curve,
      coach:genre=>window.S88Studio.learn({room:'genres',genre,stop:stopPlayback}),
      audition:async(genre,curve,signal,position,ended)=>{
        M.start();
        const preview=await composerSong(genre,curve,guideSeed(genre));
        if(signal.aborted)return;
        stopPlayback();
        const stop=window.S88Web.previewSong(M.songForEngine(preview),position,ended);
        signal.addEventListener('abort',stop,{once:true});
      },
      creator:settings=>{
        live.energyDraft=settings;
        if(settings.profile)settings.base=B.energyBase(settings.profile);
        const idx=loadCustomGenres().findIndex(g=>'custom/'+g.id===settings.genre);
        if(idx>=0)dispatchAction({do:'hub_edit_genre',idx});
        else {
          live.editingGenreId=null;
          Object.assign(ui,{hub_genre_base:settings.base,hub_genre_name:'',hub_genre_cast:'genre',
            hub_genre_bpm:clamp(B.genre(settings.base)?.bpm||124,55,200),
            hub_genre_keys:45,hub_genre_drums:65,hub_genre_transitions:50});
        }
        if(settings.profile && idx<0){
          const g=settings.profile;
          Object.assign(ui,{hub_genre_name:g.name,hub_genre_fam:g.family,hub_genre_scale:g.scale,
            hub_genre_bpm:g.bpm,hub_genre_transitions:g.transitions,hub_genre_cast:g.cast?'saved':'genre'});
        }
        ui.hub_genre_keys=settings.keys;
        ui.hub_genre_drums=settings.drums;
        dispatchAction({do:'open_hub',tab:'genres'});
      },
      song:s, track:-1, bars:Math.ceil(projectBars(s)), guideSeed,
      genres:ready?B.genres():[], studies:ready?B.studies:[],
      arrange:studioHost.arrange,plan:studioHost.plan,dynamics:B.studyDynamics,transition:B.studyTransition,
      apply:plan=>{
        const count=studioHost.apply(plan);
        showToast('Updated '+count+' lanes · Open LNE to edit');
        scheduleRender();
      }
    });
  },
});
