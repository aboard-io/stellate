// Shared desk controls. Values and edits use the same units as the SPL mixer.
(()=>{
'use strict';
const DS=window.S88Studio;
function node(parent,tag,cls,text){
  const n=document.createElement(tag);
  n.className=cls;
  if(text!=null)n.textContent=text;
  parent.append(n);
  return n;
}
function key(parent,label,tip,action,on){
  const b=node(parent,'button','desk-key',label);
  b.type='button';b.onclick=action;b.title=tip;
  b.setAttribute('aria-label',tip);
  if(on!=null)b.setAttribute('aria-pressed',String(!!on));
  return b;
}
function meter(parent){
  const well=node(parent,'div','desk-meter');
  const fill=node(well,'div','');
  let last=-1;
  return value=>{
    const pct=value>0?Math.max(0,Math.min(100,Math.round(100+20*Math.log10(value)*100/54))):0;
    if(last!==pct)fill.style.clipPath='inset('+(100-pct)+'% 0 0)';
    last=pct;
  };
}
function level(parent,name,value,reset,send){
  const slider=DS.infoSlider(parent,'Level',value,0,100,send,v=>v+'%',reset);
  slider.classList.add('desk-level');
  slider.setAttribute('aria-label',name+' level');
  slider.setAttribute('aria-orientation','vertical');
}
function pan(parent,tr,send){
  const slider=DS.infoSlider(parent,'Pan',tr.pan??0,-100,100,send,v=>v?(v<0?'Left ':'Right ')+Math.abs(v):'Center',0);
  slider.classList.add('desk-pan');
  slider.setAttribute('aria-label',tr.name+' pan');
}
function consoleColor(parent,mix,control){
  let amount=mix?.consoleDrive??0;
  let enabled=!!(mix?.consoleOn??1);
  const button=key(parent,'Color','Toggle console color',()=>{
    const on=!enabled||!amount;
    control({do:'console_color',enable:on,amount:on&&!amount?45:undefined});
  },enabled&&amount>0);
  button.classList.add('desk-color');
  const canvas=node(parent,'canvas','desk-response');
  canvas.width=192;canvas.height=76;canvas.setAttribute('aria-label','Summing curve for two equal inputs');
  const context=canvas.getContext('2d');
  function draw(){
    const k=enabled?4*(amount/100)**2:0;
    context.clearRect(0,0,192,76);
    context.strokeStyle='#637d80';context.lineWidth=1;
    context.beginPath();context.moveTo(6,72);context.lineTo(186,4);context.stroke();
    context.beginPath();
    for(let i=0;i<=180;i++){
      const x=i/360,u=k*x*x;
      const sum=2*x*Math.sqrt(1+1.35*u)/(1+.35*u);
      const output=sum*Math.sqrt(2/(1+Math.sqrt(1+4*k*sum*sum)));
      context.lineTo(i+6,72-output*68);
    }
    context.strokeStyle=k?'#ffc060':'#afccc9';context.lineWidth=3;context.stroke();
    button.setAttribute('aria-pressed',String(k>0));
  }
  const slider=DS.infoSlider(parent,'Drive',amount,0,100,(v,q)=>{
    amount=v;
    const enable=enabled?undefined:true;
    enabled=true;draw();
    control({do:'console_color',amount:v,enable},v,q);
  },v=>v+'%',0);
  slider.classList.add('desk-drive');
  slider.setAttribute('aria-label','Console drive');
  draw();
}
DS.console=(root,song,{active,detail,color,select,control})=>{
  const bar=root.querySelector('.desk-bar'),bank=root.querySelector('.desk-bank');
  const eqs=[...bank.children];
  const meters=[];
  let scope;
  root.dataset.detail=detail||'';
  node(bar,'strong','','Mixer');
  function pageChannels(direction){
    const strip=bank.querySelector('.desk-strip');
    const available=bank.clientWidth-bank.querySelector('.main-out').offsetWidth;
    const count=Math.max(1,Math.floor(available/strip.offsetWidth));
    bank.scrollBy({left:direction*count*strip.offsetWidth});
  }
  key(bar,'‹','Previous channels',()=>pageChannels(-1)).classList.add('desk-page');
  key(bar,'Channels','Show channels',()=>select(active,''),!detail);
  key(bar,'Channel FX','Edit selected channel',()=>select(active,'channel'),detail==='channel');
  key(bar,'Buses + master','Edit sends, buses and master',()=>select(active,'buses'),detail==='buses');
  key(bar,'›','Next channels',()=>pageChannels(1)).classList.add('desk-page');
  const focus=node(bar,'span','desk-focus',song.tracks[active]?.name);
  focus.style.setProperty('--channel',color(active));
  function strip(tr,index){
    const master=!tr;
    const name=master?'Master':tr.name||'Track '+(index+1);
    const col=master?'#ffa83b':color(index);
    const strip=node(bank,'section','desk-strip'+(master?' main-out':active===index?' selected':''));
    strip.style.setProperty('--channel',col);
    strip.style.setProperty('--ink',col);
    strip.setAttribute('aria-label',name);
    const open=()=>select(master?active:index,master?'buses':'channel');
    const param=(action,extra={})=>(v,q)=>control({do:action,track:index,...extra},v,q);
    const title=key(strip,name,'Select '+name,master?open:()=>select(index,detail),master?detail==='buses':index===active);
    title.classList.add('desk-name');
    const rack=node(strip,'div','desk-rack');
    if(!master){
      const eq=key(rack,'','Edit '+name+' EQ',open);
      eq.classList.add('desk-scope');eq.append(eqs[index]);
      const inserts=tr.inserts?.filter(Boolean)||[];
      for(let k=0;k<3;k++){
        const fx=inserts[k];
        const slot=key(rack,fx?.type||(k===inserts.length?'+ Insert':'—'),'Edit '+name+' inserts',()=>{
          if(k===inserts.length)control({do:'mix_ins_add',track:index});
          open();
        },fx?fx.on!==0&&fx.on!==false:null);
        slot.classList.add('desk-insert');
      }
      const sends=node(rack,'div','desk-sends');
      ['A','B','C'].forEach((letter,i)=>{
        const send=DS.infoSlider(sends,letter+'  '+(song.fx?.[i]?.type||'Send'),tr.sends?.[i]??0,0,100,
          param('mix_track_send',{send:i}),v=>v+'%',0);
        send.style.setProperty('--ink',['#459add','#e59c23','#24b59d'][i]);
        send.setAttribute('aria-label',name+' send '+letter);
      });
      const position=node(strip,'div','desk-position');
      pan(position,tr,param('mix_track_pan'));
      DS.infoSlider(position,'Width',tr.width??100,0,200,param('mix_track_width'),v=>v+'%',100)
        .setAttribute('aria-label',name+' width');
      const ms=node(strip,'div','desk-ms');
      for(const action of ['mute','solo']){
        key(ms,action[0].toUpperCase(),action+' '+name,()=>control({do:'toggle_'+action,track:index}),tr[action]).classList.add(action);
      }
    }else{
      const display=node(rack,'canvas','desk-output');
      display.width=192;display.height=96;display.setAttribute('aria-label','Master waveform');
      scope=display.getContext('2d');
      consoleColor(rack,song.mix,control);
      key(rack,'Bus FX','Open bus processing',open);
      key(rack,'Master EQ','Open master processing',open);
      node(strip,'div','desk-lr','L   ·   R');
      node(strip,'div','desk-ms','OUTPUT');
    }
    const travel=node(strip,'div','desk-travel');
    const leds=node(travel,'div','desk-leds');
    if(master){
      const left=meter(leds),right=meter(leds);
      meters.push((_,lr)=>{left(lr?.[0]);right(lr?.[1]);});
    }else{
      const show=meter(leds);
      meters.push(levels=>show(levels?.[index]));
    }
    level(travel,name,master?song.master??85:tr.level??80,master?85:80,param(master?'set_master_vol':'mix_track_level'));
    if(master)key(strip,'Main out','Master routing',open).classList.add('desk-route');
    else {
      const route=node(strip,'select','desk-key desk-route');
      route.setAttribute('aria-label',name+' output');
      for(let i=0;i<=4;i++)route.add(new Option(i?'Sub '+i:'Master',String(i)));
      route.value=String(tr.out||0);
      route.onchange=()=>param('mix_track_out')(+route.value,false);
    }
  }
  song.tracks.forEach(strip);strip(null,-1);
  const pageButtons=bar.querySelectorAll('.desk-page');
  const updatePaging=()=>{
    const end=bank.scrollWidth-bank.clientWidth;
    for(const b of pageButtons)b.hidden=!!detail||end<2;
    pageButtons[0].disabled=bank.scrollLeft<1;
    pageButtons[1].disabled=bank.scrollLeft>=end-1;
  };
  bank.onscroll=updatePaging;
  requestAnimationFrame(updatePaging);
  bank.meter=(levels,lr,samples)=>{
    if(detail==='buses')return;
    meters.forEach(fn=>fn(levels,lr));
    if(!scope)return;
    scope.clearRect(0,0,192,96);
    scope.strokeStyle='#7bedcd';scope.lineWidth=2;scope.beginPath();
    for(let i=0;i<192;i++){
      const value=samples?.[Math.floor(i*samples.length/192)]||0;
      scope.lineTo(i,48-46*value);
    }
    scope.stroke();
  };
};
// Phone host reuses the live transport, keyboard, commands and tab actions.
DS.phone=(app,ui,tracks,color,refresh)=>{
  const top=app.querySelector('.ds-console'),tabs=top?.querySelector('.nav-tabs');
  if(!tabs)return;
  top.classList.add('pocket-top');
  const menu=node(app,'div','pocket-menu');
  menu.hidden=true;
  const tray=node(menu,'div','pocket-commands');
  for(const child of [...top.children]){
    if(!child.matches('.ds-transport,.energy-open,.learn-open,.nav-tabs,.ds-wordmark,.topbar-spacer'))tray.append(child);
  }
  const edit=app.querySelector('.ds-edit-strip');
  if(edit)menu.append(edit);
  const bottom=app.querySelector('.screen-bottom');
  if(bottom)menu.append(bottom);
  const keyboard=app.querySelector('.bottom-kbd');
  const dock=node(app,'nav','pocket-dock');
  dock.setAttribute('aria-label','Workspace');
  dock.append(tabs);
  const icons=['steps','env','tools','sound','filter'];
  [...tabs.children].forEach((b,i)=>{
    b.textContent=['Arrange','Lanes','Ops','Sound','Mix'][i];
    DS.icon(b,icons[i]);
  });
  if(keyboard){
    keyboard.hidden=!ui.phone_keys;
    if(!app.querySelector('.mix-desk'))key(top,'Keys','Show keyboard',()=>{
      ui.phone_keys=!ui.phone_keys;
      if(ui.phone_keys)ui.kbd_open=true;
      refresh();
    },ui.phone_keys||false);
  }
  const more=key(top,'•••','More controls',()=>{
    menu.hidden=!menu.hidden;more.setAttribute('aria-expanded',String(!menu.hidden));
  });
  more.setAttribute('aria-expanded','false');
  menu.onkeydown=e=>{if(e.key==='Escape'){menu.hidden=true;more.focus();more.setAttribute('aria-expanded','false');}};
  menu.addEventListener('click',e=>{if(e.target.closest('button')){menu.hidden=true;more.setAttribute('aria-expanded','false');}});
  if(ui.tab==='arrange'){
    key(tray,ui.phone_timeline?'Scene view':'Timeline','Switch arrangement view',()=>{
      ui.phone_timeline=!ui.phone_timeline;
      if(!ui.phone_timeline)ui.viz_open=false;
      refresh();
    });
  }
  const timeline=app.querySelector('.arrange-wrap');
  const desk=app.querySelector('.mix-desk[data-detail=channel]');
  const single=timeline && ['lanes','ops'].includes(ui.tab) && !ui.viz_open;
  if(single || desk){
    const rail=node(app,'nav','pocket-scenes channel-pick');
    (desk||timeline).before(rail);
    if(single)key(rail,'All','All tracks',()=>{ui.phone_all=true;refresh();},ui.phone_all);
    tracks.forEach((track,i)=>{
      const selected=(desk||!ui.phone_all)&&i===ui.active_track;
      const b=key(rail,track.name,'Select '+track.name,()=>{
        ui.active_track=i;ui.phone_all=false;refresh();
      },selected);
      b.classList.add('pocket-scene');
      b.classList.toggle('current',!!selected);
      b.style.setProperty('--accent-track',color(i));
    });
    if(single&&!ui.phone_all){
      timeline.classList.add('single-track');
      for(const row of timeline.querySelectorAll('.track-section[data-track-section]')){
        if(Number(row.dataset.trackSection)!==ui.active_track)row.hidden=true;
      }
    }
  }
  const scenes=app.querySelector('.pocket-scenes');
  const editor=app.querySelector('.n9-editor');
  if(editor){
    const grid=editor.querySelector('.n9-grid');
    const panels=[...grid.children];
    if(panels.length){
      const chooser=node(editor,'nav','pocket-modules');
      editor.insertBefore(chooser,grid);
      function pick(i){
        ui.phone_panel=i;
        panels.forEach((n,k)=>n.hidden=i!==k);
        [...chooser.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
      }
      const labels={sources:'Voices',links:'Links',envelope:'Env',filter:'Filter',motion:'LFO',body:'Material'};
      panels.forEach((panel,i)=>{
        const kind=Object.keys(labels).find(k=>panel.classList.contains('n9-'+k));
        const label=panel.querySelector('.n9-capture')?'Mics':panel.classList.contains('material')?'Cube':labels[kind]||'Edit';
        key(chooser,label,panel.querySelector('h3')?.textContent||label,()=>pick(i));
      });
      const mics=panels.findIndex(panel=>panel.querySelector('.n9-capture'));
      if(mics<0)ui.phone_capture=false;
      pick(mics>=0&&!ui.phone_capture ? mics : ui.phone_panel<panels.length?ui.phone_panel:0);
      ui.phone_capture=mics>=0;
    }
  }
  requestAnimationFrame(()=>{
    for(const active of [scenes?.querySelector('.current'),editor?.querySelector('.n9-tracks .chosen'),editor?.querySelector('.n9-pads .chosen')]){
      if(active)active.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  });
};
})();
