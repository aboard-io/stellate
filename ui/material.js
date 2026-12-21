// Instrument Wavecube and shared body. The host supplies the document and note lifecycle.
(() => {
'use strict';
const DS=window.S88Studio;
const groups=[
  ['Excitation','Force','Hardness','Position','Duration'],
  ['Material','Stiffness','Density','Damping','Nonlinearity'],
  ['Geometry','Length','Width','Shape','Openness'],
  ['Interaction','Coupling','Feedback','Sympathy','Radiation']
];
const choices=[
  ['Contact','Strike','Swell','Follower','Pluck'],
  ['String','Membrane','Bar','Bell','Air column'],
  ['Soundboard','Enclosed','Opening','Pickup']
];
function surface(names,colors,scope,anchor){
  return (g,w,h,x,y,z)=>{
    const left=Math.min(50,w*.1),top=Math.min(34,h*.24);
    const width=w-left*2,height=h-top*2;
    const px=left+width*x,py=top+height*(1-y);
    g.lineWidth=1;
    g.font='600 12px system-ui';
    for(let i=0;i<4;++i){
      const u=i%2,v=i>>1;
      const cx=left+u*width,cy=top+(1-v)*height;
      const weight=anchor&&i===0?1:Math.sqrt((u?x:1-x)*(v?y:1-y));
      const wash=g.createRadialGradient(cx,cy,0,cx,cy,width*.66);
      wash.addColorStop(0,colors[i]);wash.addColorStop(1,'transparent');
      g.globalAlpha=.09+weight*.21;g.fillStyle=wash;g.fillRect(0,0,w,h);
      g.globalAlpha=.25+.75*weight;g.strokeStyle=colors[i];
      g.beginPath();g.moveTo(cx,cy);g.lineTo(px,py);g.stroke();
      g.beginPath();g.arc(cx,cy,3+weight*6,0,Math.PI*2);g.fillStyle=colors[i];g.fill();
      g.globalAlpha=1;g.textAlign=u?'right':'left';
      g.fillText('ABCD'[i]+'  '+names[i],u?w-10:10,v?16:h-7,w*.46);
    }
    const samples=scope?.();
    if(samples){
      g.strokeStyle='#dbfff9aa';g.beginPath();
      for(let i=0;i<256;i++){
        const amplitude=samples[Math.floor(i*samples.length/256)];
        g.lineTo(left+width*i/255,h*.5-Math.tanh(5*amplitude)*height*.36);
      }
      g.stroke();
    }
    // Nested projected outlines show how far the contact enters the resonator.
    for(let i=1;i<=4;++i){
      g.strokeStyle=i<=z*4?'#ffffff55':'#ffffff19';
      g.beginPath();g.ellipse(px,py,9+i*4,9+i*2,0,0,Math.PI*2);g.stroke();
    }
    g.fillStyle='#fff';g.beginPath();g.arc(px,py,5,0,Math.PI*2);g.fill();
    return {left,top,width,height};
  };
}
// Independent contacts on one resonator. The diagram shows where the
// string is driven and where motion is sensed, even while audio is stopped.
function stringPanel(parent,mix,values,send,moveContact,el){
  const rack=el(parent,'div','ds-string-rack');
  const diagram=el(rack,'canvas','');
  diagram.width=504;diagram.height=110;
  diagram.setAttribute('aria-label','String contact and magnetic pickup');
  const g=diagram.getContext('2d');
  diagram.title='Drag above the string to move the contact, below it to move the pickup';
  let pickupSlider,drag;
  function move(e,quiet){
    if(!drag||e.pointerId!==drag.id)return;
    const r=diagram.getBoundingClientRect();
    const x=((e.clientX-r.left)*504/r.width-14)/476;
    const normalized=drag.pickup?(x-.035)/.465:(x-.04)/.42;
    const value=Math.max(0,Math.min(100,Math.round(100*normalized)));
    if(drag.pickup){
      mix[15]=value/100;
      pickupSlider.setInfoValue(value);
      paint();
      send([[['materialMix',15],mix[15]]],quiet);
    }else moveContact(value,quiet);
  }
  diagram.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    e.preventDefault();
    const r=diagram.getBoundingClientRect();
    drag={id:e.pointerId,pickup:e.clientY>r.top+r.height*.56};
    diagram.setPointerCapture(e.pointerId);
    move(e,true);
  };
  diagram.onpointermove=e=>move(e,true);
  diagram.onpointerup=e=>{if(drag?.id===e.pointerId){move(e,false);drag=null;}};
  diagram.onpointercancel=e=>{
    if(drag?.id!==e.pointerId)return;
    if(drag.pickup)send([[['materialMix',15],mix[15]]],false);
    else moveContact(values[5],false);
    drag=null;
  };
  function paint(){
    const x=14+476*(.04+.42*values[5]/100), y=55;
    const pickup=14+476*(.035+.465*mix[15]);
    const pull=27*mix[13], hit=23*mix[1], bow=32*mix[0];
    g.clearRect(0,0,504,110);
    g.fillStyle='#3b8cb2';g.globalAlpha=.18+.82*mix[12];
    g.fillRect(pickup-14,74,28,24);
    g.fillRect(pickup-9,64,6,10);g.fillRect(pickup+3,64,6,10);
    g.globalAlpha=1;g.strokeStyle='#245153';g.lineWidth=3;
    g.beginPath();g.moveTo(14,y);g.lineTo(x,y+pull);g.lineTo(490,y);g.stroke();
    for(const end of [14,490]){g.beginPath();g.arc(end,y,6,0,2*Math.PI);g.fillStyle='#245153';g.fill();}
    if(hit){g.fillStyle='#d37b20';g.fillRect(x-14,23-hit/2,28,hit);g.fillRect(x-4,1,8,22);}
    if(bow){g.strokeStyle='#198774';g.lineWidth=5;g.beginPath();g.moveTo(x-bow,y+pull+15);g.lineTo(x+bow,y+pull-15);g.stroke();}
    if(pull){g.fillStyle='#b75369';g.beginPath();g.arc(x,y+pull,6,0,2*Math.PI);g.fill();}
  }
  for(const [index,label,ink] of [[1,'Hammer','#d37b20'],[13,'Pluck','#b75369'],[0,'Bow','#198774'],[12,'Pickup','#3b8cb2'],[15,'Pickup point','#3b8cb2']]){
    const slider=DS.infoSlider(rack,label,Math.round(mix[index]*100),0,100,(v,q)=>{
      mix[index]=v/100;
      const fields=[[['materialMix',index],mix[index]]];
      if(index===12){
        mix[9]=1-mix[12];
        fields.push([['materialMix',9],mix[9]]);
      }
      paint();
      send(fields,q);
    },String,index===15?25:0);
    if(index===15)pickupSlider=slider;
    slider.style.setProperty('--ink',ink);
  }
  paint();
  return paint;
}
function mount(box,controls,{values,mix:savedMix,operation=0,mode,ops,corners,names,colors,scope,change,begin,end,menu,el}){
  const kit=window.S88ModelKit;
  const {materialCorners:rows}=kit.makeCube(ops,values,corners);
  const defaults=kit.makeCube(ops).materialCorners;
  const sliders=[],selectors=[];
  const pinned=operation===5&&savedMix?.[14]===1;
  const manual=pinned?[...savedMix]:null;
  let paintString;
  const anchor=operation>0&&operation<5;
  const arithmetic=operation>=2&&operation<=4;
  const bar=el(box,'div','ds-material-mode');
  menu(bar,'Material operation',kit.operations.map((name,i)=>[i,name]),operation,value=>{
    mode({...kit.point(rows,...v.slice(0,3),Number(value)),materialCorners:rows});
  });
  const a='A · '+names[0];
  const help=[
    'All four voices play at their corner weights.',
    a+' plays with the qualities of B, C and D.',
    a+' plays. Other corners scale its qualities.',
    a+' plays. Other corners reduce its qualities.',
    a+' plays. Other corners increase its qualities.',
    pinned?'The cube shapes the string. Mix the contacts below.':'One new instrument shares contact forces and resonances.'
  ];
  el(bar,'span','',help[operation]);
  const trim=kit.blend(rows,values[0],values[1],operation).map((n,j)=>arithmetic?values[3+j]-n:0);
  const all=values.map((_,k)=>k);
  function morph(){
    const settings=kit.blend(rows,v[0],v[1],operation).map((n,j)=>Math.max(0,Math.min(100,n+trim[j])));
    kit.blend(defaults,v[0],v[1],operation).slice(0,16).forEach((val,j)=>sliders[j].setInfoDefault(val));
    settings.forEach((val,j)=>{
      if(v[j+3]===val)return;
      v[j+3]=val;
      if(j<16)sliders[j].setInfoValue(val);
      else selectors[j-16].value=String(val);
    });
  }
  const v=[...values];
  let playing=false;
  function edit(indices,quiet){
    const fields=indices.map(k=>[['material',k],v[k]]);
    if(indices[0]>=3){
      for(const k of indices){
        if(arithmetic&&k<19)trim[k-3]=v[k]-kit.blend(rows,v[0],v[1],operation)[k-3];
        else kit.setAt(rows,v[0],v[1],k-3,v[k]);
      }
      if(!quiet&&(!arithmetic||indices[0]>=19))fields.push([['materialCorners'],rows.map(row=>[...row])]);
    }
    paintString?.();
    if(operation && !pinned && (indices[0]===0||indices[0]>=19)){
      const mix=kit.physics(rows,v[0],v[1]);
      showMix(mix);
      mix.forEach((val,k)=>fields.push([['materialMix',k],val]));
    }
    send(fields,quiet);
  }
  function send(fields,quiet){
    change(fields,quiet);
    if(quiet&&!playing){playing=true;begin();}
    if(!quiet&&playing){playing=false;end();}
  }
  const redraw=DS.wavecube(box,{
    set:{name:'Instrument Wavecube',dims:[2,2,2],axes:['Across','Up','Body depth']},
    surface:surface(names,colors,scope,anchor), point:v.slice(0,3).map(n=>n*1.27),
    onMove:point=>{point.forEach((n,i)=>v[i]=Math.round(n/1.27));morph();edit(all,true);},
    onCommit:()=>edit(all,false)
  });
  if(scope){
    let last=0;
    const frame=now=>{
      if(!box.isConnected)return;
      if(now-last>33){redraw();last=now;}
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  const modes=el(controls,'header','');
  const toggle=el(modes,'button','ds-string-button',pinned?'Follow cube':'Mix string contacts');
  toggle.type='button';
  toggle.title=pinned?'Restore the cube’s excitation, resonator and output':'Fuse hammer, pluck and bow on one string';
  toggle.onclick=()=>{
    const next=kit.point(rows,...v.slice(0,3),5);
    if(!pinned)next.materialMix=kit.stringMix(next.materialMix);
    mode({...next,materialCorners:rows});
  };
  const labels=operation===5?[['Bow','Hammer','Air','Reed','Pluck'],...choices.slice(1)]:choices;
  function showMix(mix){
    for(const [i,offset] of [0,4,9].entries()){
      const select=selectors[i],names=labels[i];
      const parts=names.filter((_,j)=>mix[i===0&&j===4?13:offset+j]>.00001);
      const option=select.querySelector('option[value="mix"]');
      if(parts.length>1){
        const item=option||new Option('','mix');
        item.disabled=true;
        item.textContent=parts.join(' + ');
        if(!option)select.prepend(item);
        select.value='mix';
      }else{
        option?.remove();
        select.value=String(names.indexOf(parts[0]));
      }
      select.title=parts.join(' + ');
    }
  }
  for(const [i,title] of ['Exciter','Resonator','Output'].entries()){
    selectors[i]=menu(modes,title,labels[i].map((name,j)=>[j,name]),v[19+i],value=>{
      v[19+i]=Number(value);edit([19+i],false);
    });
  }
  if(pinned){
    modes.classList.add('ds-contact-header');
    for(const select of selectors)select.remove();
    el(modes,'strong','','String · soundboard to pickup');
    paintString=stringPanel(controls,manual,v,send,(value,quiet)=>{
      v[5]=value;
      sliders[2].setInfoValue(value);
      edit([5],quiet);
    },el);
  }else if(operation)showMix(kit.physics(rows,v[0],v[1]));
  const grid=el(controls,'div','ds-material');
  groups.forEach(([title,...labels],i)=>{
    const group=el(grid,'div','');
    group.style.setProperty('--ink',colors[i]);
    el(group,'strong','',title);
    labels.forEach((label,j)=>{
      const k=3+i*4+j;
      sliders[k-3]=DS.infoSlider(group,label,v[k],0,100,(value,quiet)=>{
        v[k]=value;edit([k],quiet);
      },String,kit.blend(defaults,v[0],v[1],operation)[k-3]);
    });
  });
}
DS.material=mount;
})();
