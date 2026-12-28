// The two faces use the desk's drawing, ray hit test and command hand.
// All positions are in the plane of the silk screen, in centimetres.
(function (W) {
'use strict';
const { S88:M, S88App:A, S88Tabletop:T } = W;
const text = k => W.S88L10n?.t('seq-'+k) || k;
const roll = .32, pose = {y:94,z:0,roll}, orange = [1,.22,.012];
const blue = '#94bdde', milk = '#fff2d2', brass = '#dfb87d';
const banks = new Map();
const point = (x,z,h=0) => [x,94-z*Math.sin(roll)+h*Math.cos(roll),z*Math.cos(roll)+h*Math.sin(roll)];
const ports = grid => [['clock-in',18],['clock-out',24],['note-out',30],
  ...(grid ? [] : [['control',12]])];
const playing = t => A.playing() && M.playSteps?.[t] >= 0 ? M.playSteps[t] : -1;
const pattern = t => playing(t) >= 0 && M.status?.cur?.[t] >= 0 ? M.status.cur[t] : A.patternIndex(t);

function panel(o) {
  const grid = o.kind === 'drumgrid', slot = o.slot, seq = o.seq || {}, t = seq.track ?? -1;
  const tr = M.song.tracks[t], pi = tr ? pattern(t) : 0, pat = tr?.patterns[pi];
  const p = W.S88RoomDesk.board(o.kind,74,pose), first = (seq.page || 0)*16;
  const at = {track:t,pattern:pi}, controls = p.controls;
  const set = (key,value) => ['seq.set',{slot,key,value}];
  const knob = (x,z,r,c,label,v,min,max,def,edit,extra={}) =>
    p.knob(x,z,r,c,label,...edit(v),v,def,{min,max,step:1,edit,at,...extra});
  const key = (x,z,label,on,cmd,more={}) =>
    p.button(x,z,1.38,'#ff8628',label,...cmd,on,{at,...(z>21 && {strip:true,bare:true,legend:label}),...more});
  p.plate(0,0,70,49,grid ? '#343937':'#373435');
  p.plate(0,-18.6,69.8,11,'#242628');
  p.word(T.kind(o.kind).title,-24,-20.7,1.38,17.5);
  p.word(tr?.name || text('note-out'),-24,-17.9,.83,17);
  for (const [name,x] of ports(grid)) p.word(text(name),x,-16.6,.62,5.55);
  const length = pat?.len || 16;
  knob(-13,-20,1.5,milk,text('length'),length,1,256,16,v=>['pattern.length',{value:v}]);
  knob(-8,-20,1.5,brass,text('rate'),tr?.div ?? 1,0,4,1,v=>['track.div',{value:v}],{names:M.DIVS});
  knob(-3,-20,1.5,brass,text('divide'),seq.divDen || 1,1,16,1,v=>set('divDen',v));
  if (grid) knob(2.7,-20,1.5,milk,text('shuffle'),tr?.shuffle || 0,0,100,0,v=>['track.shuffle',{value:v}]);
  else knob(2.7,-20,1.5,milk,text('direction'),seq.dir || 0,0,3,0,v=>set('dir',v),{names:['→','←','↔','?']});
  key(7.5,-20,text('pattern'),pi>0,['pattern.launch',{i:(pi+1)%(tr?.patterns.length || 1)}]);
  const field = ['v','l','cv'][seq.rowMode || 0], row = text(({v:'velocity',l:'gate',cv:'lane'})[field]);
  const lane = pat?.lanes.find(l=>l.dst === 'RACK 1');
  const pads = tr && grid ? M.padsOf(tr) : 8;
  const offset = pads>8 && seq.rows ? 8 : 0;
  const selected = Math.min(seq.pad || 0,pads-1);
  const hits = grid ? pat?.notes.filter(n=>n.n===selected) || [] : [];
  if (grid) {
    for (let j=0;j<8;j++) {
      const pad = j+offset, z = 4*j-10;
      const mute = A.padBit?.(tr,'padMute',pad), solo = A.padBit?.(tr,'padSolo',pad);
      key(-33.23,z,String(pad+1),mute || solo,['pad.mute',{pad,t}],{
        bare:true,strip:true,r:1.03,legend:String(pad+1),rowKey:true,disabled:pad>=pads
      });
      const n = pat?.padSteps?.[pad] || length;
      knob(33.6,z,1.03,brass,text('length'),n,1,16,16,v=>['drum.length',{pad,value:v}],{bare:true,disabled:pad>=pads});
    }
  } else {
    for (const [z,label] of [[-8,text('pitch')],[1,row],[12,text('gate')]])
      p.word(label,-33.20,z,.57,2.28);
  }
  for (let i=0;i<16;i++) {
    const x = 4*i-30, s = i+first;
    p.plate(x,5,3.94,32,i%8<4 ? '#464849':'#383a3b');
    p.word(s+1,x,grid ? -12.5 : 17,.77,2.65);
    p.lamps.push({x,z:grid ? 20.4 : 8.4,r:.46,c:orange,hot:()=>+(playing(t)===s)});
    for (let j=0;j<(grid?8:1);j++) {
      const pad = offset+j;
      const index = () => M.song.tracks[t]?.patterns[pi]?.notes.findIndex(n=>n.s===s && (!grid || n.n===pad)) ?? -1;
      const n = pat?.notes[index()], loop = grid && pat?.padSteps?.[pad] || length;
      const edit = (k,v) => {
        const i = index();
        if (k === 'cv') {
          const j = pat?.lanes.indexOf(lane) ?? -1;
          if (j>=0) return ['lane.set',{j,s:s%lane.vals.length,v}];
          const vals = Array(length).fill(-1); vals[s] = v;
          return ['lane.draw',{dst:'RACK 1',vals}];
        }
        if (i<0) return ['note.add',{notes:[{s,n:60,[k]:v}]}];
        return k==='n' ? ['note.edit',{i,n:v}] : ['notes.set',{to:[[i,{[k]:v}]]}];
      };
      if (!grid) {
        knob(x,-7.3,1.48,blue,text('pitch'),n?.n ?? 60,0,127,60,v=>edit('n',v),{bare:true});
        const gate = field === 'l', cv = field === 'cv';
        const v = cv ? lane?.vals[s%lane.vals.length] : n?.[field];
        const def = gate ? 1 : cv ? 64 : 100;
        knob(x,1.4,1.34,milk,row,v>=0?v:def,gate ? .05 : cv?0:1,gate?4:127,def,v=>edit(field,v),{bare:true,step:gate ? .05 : 1});
      }
      const toggle = on => grid ? ['drum.hit',{pad,s,on}] : on ?
        ['note.add',{notes:[{s,n:60}]}] : ['note.remove',{i:index()}];
      key(x,grid ? 4*j-10 : 12.6,String(s+1),n,toggle(!n),{
        bare:true,r:1.75,cell:true,s,pad,grid,toggle,editNote:edit,n,
        disabled:s>=loop || (grid && pad>=pads),
        read:()=>!!n, hot:()=>playing(t)%loop===s && !!(M.status?.stepHits?.[t] & (grid ? 1<<pad : 65535))
      });
    }
  }
  for (const sign of [-1,1]) {
    key(sign*4,22.4,sign<0?'9-16':'1-8',false,['room.look',{slot,at:'near'}],{bank:sign<0?1:0});
    key(sign*12,22.4,'P'+(first/16+1),first>0,set('page',(first/16+1)%Math.ceil(length/16)));
    if (grid && (pads<=8 || sign>0)) {
      key(sign*20,22.4,text('rotate'),false,['drum.euclid',{pad:selected,hits:hits.length,
        turn:((hits[0]?.s || 0)+1)%length}]);
    } else key(sign*20,22.4,grid ? text('rows') : row,grid ? offset : seq.rowMode,
      grid ? set('rows',+!offset) : set('rowMode',((seq.rowMode||0)+1)%3));
  }
  if (grid) {
    knob(-28,22.5,1.05,brass,text('row'),selected,0,pads-1,0,v=>set('pad',v),{format:v=>String(v+1)});
    knob(28,22.5,1.05,blue,text('hits'),hits.length,0,Math.min(16,pat?.padSteps?.[selected]||length),0,
      v=>['drum.euclid',{pad:selected,hits:v}]);
  }
  for (const q of controls) {
    if (q.z < -18) q.span = 4.36;
    if (q.z > 21 && q.kind === 'knob') q.side = true;
    q.key += ':'+q.x+':'+q.z;
    if (q.command.startsWith('seq.') || q.bank != null) q.at = null;
    else if (!tr) q.disabled = true;
  }
  return p;
}
function look(kind) {
  return {front:true,ends:{in:[],out:[]},shapes:W.S88ConsoleLook.shapes,more:W.S88ConsoleLook.more,
    near(o) {
      const bank = banks.get(o.slot) || 0;
      return {at:point(0,0),wide:78,high:54,down:65,from:0,lean:Math.PI/2-roll,
        phone:{at:point(bank?17.15:-17.15,0,.55),wide:32,high:54,down:90-roll*180/Math.PI-5.73}};
    },
    draw(P,o) {
      const keep = o.keep || {}, t = o.seq?.track, pi = t>=0 ? pattern(t) : 0;
      if (!keep.body || keep.song!==M.song || keep.pi!==pi) {
        keep.body = W.S88SynthLook.make(kind,panel({...o,kind}));
        keep.song = M.song; keep.pi = pi;
      }
      if (o.slot>=0) W.S88RoomDesk.laid.set(o.slot,keep);
      keep.body.draw(P,o);
    }};
}
W.S88RoomSeq = {look, panel, ports, point, banks, playing};
})(window);
