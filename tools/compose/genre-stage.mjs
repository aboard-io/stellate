// The app without a page, with Genre Studio's modules in it, for its rehearsals.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {bootKernel} from './rehearse-common.mjs';
const require=createRequire(import.meta.url);

/** @template T @param {T | null | undefined} x @param {string} what @returns {T} */
export function sure(x,what){
  if(x==null) throw Error('Missing '+what);
  return x;
}
/** @param {unknown} w @returns {w is GenreStage} */
const isStage=w=>typeof w==='object' && w!==null && 'S88C' in w && 'S88' in w && 'S88GenreStudio' in w;

/** @param {('music' | 'map' | 'compiler' | 'recipe')[]} modules in the order they load */
export async function openStage(modules){
  const {H}=await bootKernel();
  for(const name of modules) require('../../ui/genre-studio-'+name+'.js');
  /** @type {unknown} */
  const win=globalThis;
  if(!isStage(win)) throw Error('Genre Studio did not load');
  return {H,win};
}

/** The stage with Genre Studio's editor on it, and its catalog read */
export async function openEditor(){
  const {win}=await openStage(['map','compiler','recipe']);
  const {S88C:C,S88:M,S88App:A,S88GenreStudio:G}=win, D=A.designGenreParts;
  C.get('band.newSong');C.get('design.genre.open');
  await M.band.ready;
  await win.S88Drawers.ready('genres');
  return {
    win,draft:()=>sure(D.current().genre,'draft'),
    /** a genre opened at the seed all the rehearsals use @param {string} name */
    async open(name){
      await C.exec('design.genre.open',{name});
      await C.exec('design.genre.seed',{value:88});
      if(D.current().genre?.code) await A.designGenreRules();
      return G.recipe();
    }
  };
}

/** Meta comes from a map as JSON @param {StageMapItem} item @returns {item is StageItem} */
export function isPlaced(item){
  const {meta}=item;
  return typeof meta==='object' && meta!==null && 'kind' in meta && typeof meta.kind==='string';
}
/** What a map answers at once @param {StageRan | Promise<StageRan>} r @returns {{ ok: boolean, why?: string }} */
export function done(r){
  assert(!(r instanceof Promise),'Expected an answer at once');
  return r;
}

/** A view of the studio, as the Atlas gives it
 * @param {import('../../types/index.js').CommandSource} source @param {string} key */
export function scopeOf(source,key){
  const map=sure(source.commandView(key),'view '+key);
  return {
    history:sure(map.history,'history'),
    read:()=>map.read().filter(isPlaced),
    /** @param {string} item @param {StageJson} [values] */
    run:(item,values)=>done(map.run(item,values))
  };
}
/** @param {unknown} v @returns {v is { ids: string[], rects: ArrayLike<number> }} */
const isChunk=v=>typeof v==='object' && v!==null && 'ids' in v && 'rects' in v;
/** Every view has a place of its own in the map, at the shape of a phone and of a desk
 * @param {import('../../types/index.js').CommandSource} source @param {{ key: string }[]} views
 * @param {typeof import('../../types/core.js').laid} laid */
export async function checkLayout(source,views,laid){
  for(const aspect of [390/844,16/9]){
    const layout=laid(source,{aspect});
    try{
      for(const {key} of views){
        const {path}=sure(await source.locate(key,{signal:new AbortController().signal}),'place of '+key);
        const chunk=await layout.chunk(sure(path.at(-1),'folder of '+key));
        assert(isChunk(chunk));
        const i=chunk.ids.indexOf(key);
        assert(i>=0 && (chunk.rects[i*4+2]??0)>0 && (chunk.rects[i*4+3]??0)>0,key);
      }
    }finally{layout.close();}
  }
}
