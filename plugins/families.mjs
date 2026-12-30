// Compile the same eight destinations the device strip reads, including
// controls whose physical value has a nonlinear scale.
import {MAIN_CONTROL_SLOTS, instrumentPanel, instrumentId, instrumentRegistry, controlEdits} from '../kits/instrument-kit/spec.mjs';
/** @typedef {import('../kits/instrument-kit/spec.mjs').PatchControlValues} Sound */
/** @param {Sound} patch */
export function family(patch) {
  const id = instrumentId(patch);
  return id && instrumentRegistry[id]?.family;
}
/** @returns {PlugParam[]} */
export function mainControls() {
  return MAIN_CONTROL_SLOTS.map(({role,name})=>({name,key:'main.'+role,min:0,max:100,unit:'%',
    sets:[{path:['main',role],t:[0,100]}]}));
}
/** @param {Sound} patch @param {boolean} kit */
export function destinations(patch,kit) {
  const base=['tracks',0,...(kit?['kit',0]:['patch'])];
  const native=kit?{kit:[patch]}:patch;
  /** @type {PlugMapping} */
  const map={};
  const labels=[];
  for (const {binding:b,name,label,reason,graphKey} of instrumentPanel(native)) {
    labels.push(name || label);
    if (reason || graphKey) continue;
    const n=b.unit==='ms'?b.max-b.min:1;
    const steps=Array.from({length:n+1},(_,i)=>controlEdits(patch,b,b.min+(b.max-b.min)*i/n).reverse());
    map['main.'+b.role]=(steps[0]||[]).map(({path},i)=>({
      path:[...base,...path],t:steps.map(row=>Number(row[i]?.value))
    }));
  }
  return {map,labels};
}
