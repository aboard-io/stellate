// Independent allowlists for the processing paths used by the additions.
// Fail closed on a new style until its reads have been checked in Lab*.h.
// An explicit default on an unused knob is still a recipe error.
import assert from 'node:assert/strict';
import {layout} from '../tools/spl_labs.mjs';
import M from '../ui/model.js';

/** @param {Awaited<ReturnType<typeof layout>>} lab @param {Record<string,number>} settings @param {number[]} clocks */
function reads(lab,settings,clocks) {
  const {block,fields,count,stride}=lab;
  const valid=new Set(['INPUT','OUTPUT','SAFE','CHANNEL']);
  /** @param {string} keys @param {number|string} [suffix] */
  const add=(keys,suffix='')=>keys.split(' ').forEach(k=>valid.add(k+suffix));
  const values=Object.fromEntries(fields.map((/** @type {[string,string,number]} */ [id,,v])=>[id,settings[id]??v]));
  const mode=Math.round(values.JOIN*(fields[4][3].length-1)/100);
  if(['drive','filter','dynamics'].includes(block)) {
    add('JOIN EVEN');
    if(mode===1) add('BALANCE');
    if(mode>=2) add('CUT');
    if(mode>=3 || block==='dynamics' && mode===2) add('MID');
    if(mode===4) add('TOP');
  }
  for(let n=1;n<=count;n++) {
    const choices=fields[9+(n-1)*stride][3];
    const id=Math.round(values['KIND'+n]*(choices.length-1)/100);
    add('KIND',n);
    if(!id) continue;
    /** @param {string} keys */
    const part=keys=>add(keys,n);
    if(['drive','filter','dynamics'].includes(block)) {
      part('BLEND LEVEL');
      if(mode>=2) part('BAND');
    }
    switch(block) {
      case 'drive':
        add('TONE RETURN');
        part('AMOUNT');
        if(id<22 || id>24) {
          part('WEIGHT');
          if(values['WEIGHT'+n]) add('DRIVE TOUCH');
        }
        if(id<=13 || id>=15 && id<=21) {
          part('LEAN');
          if(values['WEIGHT'+n]) add('BITE');
        }
        break;
      case 'filter': {
        add('CUTOFF RESONANCE DRIVE FOLLOW');
        part('OFFSET EDGE');
        const solver=lab.solvers[id];
        if(solver>=10 && solver<=40 || [41,48,51,52,55,56,57].includes(solver)) part('SHAPE');
        break;
      }
      case 'dynamics':
        add('THRESHOLD ATTIME RELTIME CEILING');
        if(values.CEILING>=50) add('TOPDB');
        if(id!==7) add('RATIO');
        part('SHAPE');
        if(id!==3) part('OFFSET');
        if([2,4,5,6].includes(id)) part('EDGE');
        break;
      case 'eq':
        part('FREQ');
        if(id<12) {add('SHIFT ISOLATE'); part('SIDE');}
        if(id<=3 || id>=11) {
          part('GAIN Q');
          if(id<12) {
            add('AMOUNT WIDTH RANGE');
            part('SWING');
            if(values['SWING'+n]!==50) part('THRESH OPEN CLOSE TRIGGER');
          }
        }
        break;
      case 'delay':
        add('TIME FEEDBACK DAMP DUCK GLIDE');
        part('POS VOL PAN PITCH TAPCOLOUR');
        if(id===1) add('GRAINSIZE DENSITY SCATTER');
        break;
      case 'space':
        add('SPACE TONE WAIT TAIL WIDTH LOWCUT');
        if(!values.WAIT) add('PRE');
        if(Math.round(values.SPACE*.11)===10) add('IR');
        if(id===1) add('SIZE');
        part('WET');
        if(id===3) part('CORNER');
        else part('DOSE');
        if([5,8,9].includes(id)) part('SPAN');
        break;
      case 'modulation':
        part('BAND BLENDPC WAITMS');
        if(id!==10) part('PLANE');
        if(Math.round(values['BAND'+n]/50)) part('EDGEHZ');
        if(![8,9,10].includes(id)) {
          add('REACH LOCKSTEP');
          if(!values.LOCKSTEP) add('SPEED');
        }
        if(![3,8,9,12].includes(id)) add('SPREAD');
        if([1,2,3,4,5,7].includes(id)) add('OFFSET');
        if([1,2,3,4,7,8,9,12].includes(id)) part('TRAVEL');
        if([1,2,3,4,9].includes(id)) part('RETURNPC');
        if(id===1 || id===4) part('COPIES');
        if([1,3,12].includes(id)) part('STYLE');
        break;
      case 'pitch': {
        const style=Math.round(values['STYLE'+n]/25);
        part('BLENDPC');
        if(id!==4) part('STYLE');
        if(id===2 && style<=1) {
          add('NOTES LOOSE SPREAD');
          part('INTERVAL POSITION');
        }
        if(id<=4 && (!style || id===2 && style===1 || id===4)) {
          add('PITCH FORMANT BREATH');
          part('VOICE FINE');
          if(id===3) part('INTERVAL');
        } else if(id===3) {
          add('PITCH');
          part('INTERVAL FINE');
          if(style===1) part('RINGTIME AIR');
          else {
            add('SPREAD');
            if(style===3) { add('LOOSE'); part('AIR'); }
          }
        } else if(id>=6) {
          add('FORMANT');
          part('VOICE RINGTIME AIR');
          if(id!==9) {
            add('BREATH');
            if(style!==2 && style!==4) add('PITCH');
          }
        }
        break;
      }
      case 'beat':
        add('WHEN CHANCE');
        if([1,2,4,6].includes(id)) {
          add('GRID LENGTH FADE SLICES');
          for(let i=1;i<=1+Math.round(values.SLICES*.31);i++) add('SEAM',i);
        }
        if(id!==2 && id!==4) part('AMOUNT');
        if(id===2) part('SPREAD RETURN');
        if(id===3 || id===5 || id>=11) {add('GRID'); part('SIZE SHAPE');}
        if(id===5) {add('FREEZE'); part('OFFSET SPREAD RETURN');}
        if(id===9 && values['RETURN'+n]>=50) part('SIZE SHAPE OFFSET RETURN');
        break;
      default: assert.fail(block);
    }
  }
  for(let i=1;i<=32;i++) {
    const code=values['SRC'+i];
    if(!code) continue;
    add('SRC DST DEPTH',i);
    for(const src of [code%8,Math.floor(code/8)]) {
      if(src===7) add('ATTACK RELEASE');
      else if(src>=5) add('RISE FALL',src-4);
      else if(src) {
        add('WAVE PHASE',src);
        if(!clocks[src-1]) add('RATE',src);
      }
    }
  }
  return valid;
}

let total=0;
const types=Object.keys(M.LABS);
assert.equal(types.length,9);
for(const type of types) {
  const lab=await layout('use "'+type.toLowerCase()+'"');
  for(const [name,settings,,,,,clocks=[]] of lab.bank.slice(lab.nativeBank.length)) {
    const valid=reads(lab,settings,clocks);
    for(const [id,value] of Object.entries(settings)) {
      assert(valid.has(id),type+' '+name+' sets '+id);
      if(!id.startsWith('DST') || value===99) continue;
      // Movement::destination encodes fields above 63 with a quarter offset.
      // Integer 64..95 instead address depths. Delay's grain controls are
      // copied to the three slots at matrix during processing.
      const k=Number.isInteger(value)?value:value+63.75;
      const target=Number.isInteger(value) && k>=64 && k<96?'DEPTH'+(k-63):
        k>=lab.matrix?['GRAINSIZE','DENSITY','SCATTER'][k-lab.matrix]:lab.fields[k][0];
      assert(valid.has(target),type+' '+name+' modulates '+target);
    }
    total++;
  }
}
console.log(total,'additions checked across',types.length,'Labs');
