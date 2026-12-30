// The two faces use the desk's drawing, ray hit test and command hand.
// All positions are in the plane of the silk screen, in centimetres.
(function (W) {
'use strict';
const { S88:M, S88App:A, S88Tabletop:T } = W;
/** @type {Record<string, string>} */
const SEQ_TEXT = {
  shuffle: 'seq-shuffle', direction: 'seq-direction', length: 'seq-length', rate: 'seq-rate', divide: 'seq-divide',
  pattern: 'seq-pattern', 'clock-in': 'seq-clock-in', 'clock-out': 'seq-clock-out', 'note-out': 'seq-note-out',
  control: 'seq-control', page: 'seq-page', velocity: 'seq-velocity', gate: 'seq-gate', lane: 'seq-lane',
  mute: 'seq-mute', rows: 'seq-rows', len: 'seq-len', pitch: 'seq-pitch', row: 'seq-row', hits: 'seq-hits', rotate: 'seq-rotate',
};
const text = k => { const sk = Object.hasOwn(SEQ_TEXT, k) ? SEQ_TEXT[k] : ''; return (sk && W.S88L10n?.t(sk)) || k; };
const roll = .32, pose = {y:94,z:0,roll}, orange = [1,.22,.012];
const milk = '#fff2d2', brass = '#dfb87d';
const banks = new Map();
const point = (x,z,h=0) => [x,94-z*Math.sin(roll)+h*Math.cos(roll),z*Math.cos(roll)+h*Math.sin(roll)];
const ports = grid => [['clock-in',16],['clock-out',23],['note-out',30],
  ...(grid ? [] : [['control',10]])];
const playing = t => A.playing() && M.playSteps?.[t] >= 0 ? M.playSteps[t] : -1;
const pattern = t => playing(t) >= 0 && M.status?.cur?.[t] >= 0 ? M.status.cur[t] : A.patternIndex(t);

function panel(o,phone=false) {
  const bank = banks.get(o.slot) || 0;
  const centre = phone ? (bank ? 16 : -16) : 0;
  const grid = o.kind === 'drumgrid', slot = o.slot, seq = o.seq || {}, t = seq.track ?? -1;
  const tr = M.song.tracks[t], pi = tr ? pattern(t) : 0, pat = tr?.patterns[pi];
  const p = W.S88RoomDesk.board(o.kind,74,pose), first = (seq.page || 0)*16;
  const at = {track:t,pattern:pi};
  const set = (key,value) => ['seq.set',{slot,key,value}];
  const knob = (x,z,r,c,label,v,min,max,def,edit,extra={}) =>
    p.knob(x,z,r,c,label,...edit(v),v,def,{min,max,step:1,edit,at,bare:true,...extra});
  const key = (x,z,label,on,cmd,more={}) =>
    p.button(x,z,1.38,'#ff8628',label,...cmd,on,{at,bare:true,...more});
  const button = (x,z,label,on,cmd,width,extra={}) =>
    key(x,z,label,on,cmd,{strip:true,legend:label,width,...extra});
  p.plate(0,0,70,49,grid ? '#343937':'#373435');
  p.plate(0,-19.9,69.8,9,'#242628');
  const length = pat?.len || 16;
  const header = -20.15;
  if (!phone || !bank) {
    p.word(T.kind(o.kind).title,-23,-23.25,1.25,18);
    p.word(String(tr?.name || '').slice(0,14),-7,-23.25,1.04,12);
    const mode = text(grid ? 'shuffle' : 'direction');
    const labels = [text('length'),text('rate'),text('divide'),mode,text('pattern')];
    const positions = [-29,-23,-17,-10.55,-3.25];
    labels.forEach((label,i)=>p.word(label,positions[i],-17.25,1,i===3?6.25:5.35));
    knob(-29,header,1.38,milk,labels[0],length,1,256,16,v=>['pattern.length',{value:v}]);
    knob(-23,header,1.38,brass,labels[1],tr?.div ?? 1,0,4,1,
      v=>['track.div',{value:v}],{names:M.DIVS});
    knob(-17,header,1.38,brass,labels[2],seq.divDen || 1,1,16,1,v=>set('divDen',v));
    if (grid) knob(-10.55,header,1.38,milk,mode,tr?.shuffle || 0,0,100,0,
      v=>['track.shuffle',{value:v}]);
    else knob(-10.55,header,1.38,milk,mode,seq.dir || 0,0,3,0,
      v=>set('dir',v),{names:['→','←','↔','?']});
    const prefix = pi<26 ? '' : String.fromCharCode(64+Math.floor(pi/26));
    const letter = prefix+String.fromCharCode(65+pi%26);
    button(-3.25,header,letter,pi>0,['pattern.launch',{i:(pi+1)%(tr?.patterns.length || 1)}],4);
  }
  if (!phone || bank) {
    for (const [name,x] of ports(grid)) p.word(text(name),x,-17.25,1,6.32);
    button(4,header,'P'+(first/16+1),first>0,
      set('page',(first/16+1)%Math.ceil(length/16)),4.45);
    p.word(text('page'),4,-17.25,1,4.8);
  }
  const field = ['v','l','cv'][seq.rowMode || 0], row = text(({v:'velocity',l:'gate',cv:'lane'})[field]);
  const lane = pat?.lanes.find(l=>l.dst === 'RACK 1');
  const pads = tr && grid ? M.padsOf(tr) : 8;
  const offset = pads>8 && seq.rows ? 8 : 0;
  const selected = Math.min(offset+(seq.pad || 0)%8,pads-1);
  const hits = grid ? pat?.notes.filter(n=>n.n===selected) || [] : [];
  const zRow = j => 4*j-(phone ? 11 : 10);
  const foot = phone ? 21.45 : 22.25;
  function rowControls(pad,x,z,u) {
    const mute = A.padBit?.(tr,'padMute',pad), solo = A.padBit?.(tr,'padSolo',pad);
    const n = pat?.padSteps?.[pad] || length;
    button(x,z,phone ? text('mute') : String(pad+1),mute || solo,
      ['pad.mute',{pad,t}],phone ? 4.65 : 2.35,{rowKey:true,disabled:pad>=pads});
    knob(u,z,phone ? 1.25 : 1.03,brass,text('length'),n,1,16,16,
      v=>['drum.length',{pad,value:v}],{disabled:pad>=pads});
  }
  if (grid) {
    if (pads>8 && (!phone || bank)) button(10,header,text('rows'),offset,set('rows',+!offset),5);
    if (!phone) {
      p.word(text('len'),33.4,-13.45,.92,2.6);
      for (let j=0;j<8;j++) rowControls(j+offset,-33.4,zRow(j),33.4);
    }
  } else {
    for (const [z,label] of [[-11.6,text('pitch')],[-2.8,row],[6,text('gate')]])
      p.word(label,centre,z,1.1,9);
  }
  for (let i=0;i<16;i++) {
    const x = 4*i-30, s = i+first;
    if (phone && (i>>3)!==bank) continue;
    p.plate(x,grid ? 4 : 5,3.94,grid ? 32 : 31,i%8<4 ? '#464849':'#383a3b');
    p.word(s+1,x,grid ? (phone ? -14.2 : -13.4) : 17,1.04,2.65);
    p.lamps.push({x,z:grid ? zRow(7)+2.32 : 8.4,r:.46,c:orange,
      hot:()=>+(playing(t)===s)});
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
        knob(x,-7.3,1.48,brass,text('pitch'),n?.n ?? 60,0,127,60,v=>edit('n',v));
        const gate = field === 'l', cv = field === 'cv';
        const v = cv ? lane?.vals[s%lane.vals.length] : n?.[field];
        const def = gate ? 1 : cv ? 64 : 100;
        knob(x,1.4,1.34,milk,row,v>=0?v:def,gate ? .05 : cv?0:1,gate?4:127,def,
          v=>edit(field,v),{step:gate ? .05 : 1});
      }
      const toggle = on => grid ? ['drum.hit',{pad,s,on}] : on ?
        ['note.add',{notes:[{s,n:60}]}] : ['note.remove',{i:index()}];
      key(x,grid ? zRow(j) : 12.6,String(s+1),n,toggle(!n),{
        bare:true,r:1.75,cell:true,s,pad,grid,toggle,editNote:edit,n,
        disabled:s>=loop || (grid && pad>=pads),
        read:()=>!!n,
        hot() {
          const step = playing(t), pass = M.status?.playPass?.[t] || 0;
          return step >= 0 && (pass*length+step)%loop === s &&
            !!(M.status?.stepHits?.[t] & (grid ? 1<<pad : 65535));
        }
      });
    }
  }
  if (grid) {
    const x = centre-13, y = x+5;
    const label = (name,u) => p.word(text(name),u,phone ? 23.47 : 22.25,.96,4.5);
    label('row',phone ? x : x-4);
    label('hits',phone ? y : y+4);
    knob(x,foot,1.21,brass,text('row'),selected,offset,Math.min(offset+7,pads-1),offset,
      v=>set('pad',v),
      {format:v=>String(v+1)});
    const steps = pat?.padSteps?.[selected] || length;
    knob(y,foot,1.21,brass,text('hits'),hits.length,0,Math.min(16,steps),0,
      v=>['drum.euclid',{pad:selected,hits:v}]);
    button(phone ? centre-2 : 3,foot,text('rotate'),false,
      ['drum.euclid',{pad:selected,hits:hits.length,turn:((hits[0]?.s || 0)+1)%steps}],6.18);
    if (phone) {
      rowControls(selected,centre+3.8,foot,centre+8.4);
      label('len',centre+8.4);
    }
    p.word(selected+1,phone ? centre-10.5 : -21,foot,1.12,1.55);
  } else button(centre,foot,row,seq.rowMode,set('rowMode',((seq.rowMode||0)+1)%3),9);
  if (phone) button(centre+13.3,foot,bank?'1-8':'9-16',false,
    ['room.look',{slot,at:'near'}],4.9,{bank:1-bank});
  for (const q of p.controls) {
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
        phone:{at:point(bank?16:-16,0,.55),wide:31.6,high:54,down:90-roll*180/Math.PI-5.73}};
    },
    draw(P,o) {
      const keep = o.keep || {}, t = o.seq?.track, pi = t>=0 ? pattern(t) : 0;
      const size = P.room?.state;
      const phone = size && size.w/size.h < .95 && o.px>7;
      const bank = phone ? banks.get(o.slot) || 0 : -1;
      if (!keep.body || keep.song!==M.song || keep.pi!==pi || keep.bank!==bank) {
        keep.bank = bank;
        keep.body = W.S88SynthLook.make(kind,panel({...o,kind},phone));
        keep.song = M.song; keep.pi = pi;
      }
      keep.kind = kind;
      if (o.slot>=0) W.S88RoomDesk.laid.set(o.slot,keep);
      keep.body.draw(P,o);
    }};
}
W.S88RoomSeq = {look, panel, ports, point, roll, banks, playing};
})(window);
