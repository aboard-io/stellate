// A read-only view of one published take. Coordinates are musical steps and
// player rows, independent of pixels, zoom and the transport's 16-step units.
import {createSpatialIndex} from '../../ui/lib/atlas/spatial.js';
import {matchGoals} from '../../ui/lib/command-graph/index.js';
import {sure} from './genre-stage.mjs';

/** @param {StageRecipe} map */
export function scoreView(map){
  const bars=map.voices(), {steps}=sure(map.now(0),'playing take');
  const rows=map.read().filter(i=>i.meta.kind==='monitor').map(i=>({seat:String(i.bind.seat),name:i.label}));
  const index=createSpatialIndex(bars.flatMap(bar=>rows.flatMap(({seat,name},y)=>{
    const part=bar.playing[seat], x=(bar.absolute-1)*steps;
    // The map reports held notes again with negative offsets on later bars.
    // Clip each segment to its bar so a hit always identifies the right section.
    return (part?.notes||[]).map(note=>({
      minX:x+Math.max(0,note.s),maxX:x+Math.min(steps,note.s+(note.l??1)),minY:y,maxY:y+1,
      item:{seat,name,bar,note,sweeping:!!part?.sweeping}
    }));
  })));
  return {
    steps,rows,
    /** Atlas rectangles include their edges. A note ends just before the next step.
     * @param {number} x @param {number} y */
    at(x,y){
      return index.hit(x,y).filter(b=>x<b.maxX&&y<b.maxY).map(b=>b.item);
    },
    /** Inclusive bar numbers. A rest stays empty even if another part is nearby.
     * @param {number} first @param {number} last */
    between(first,last){
      const minX=(first-1)*steps, maxX=last*steps;
      return index.search({minX,maxX,minY:0,maxY:rows.length})
        .filter(b=>b.minX<maxX&&b.maxX>minX)
        .sort((a,b)=>a.minX-b.minX||a.minY-b.minY);
    }
  };
}

/** Rank actual placements for this player after selecting the section. Include
 * section words only when the score contains a syllable. Never run a suggestion.
 * @param {StageRecipe} map @param {{seat:string, note:StageNote}[]} hits @param {string} query */
export function suggestions(map,hits,query){
  const players=new Set(hits.map(h=>h.seat)), singers=new Set(hits.filter(h=>h.note.w).map(h=>h.seat+'.words'));
  const goals=map.read().filter(i=>i.enabled&&(
    (typeof i.bind.seat==='string'&&players.has(i.bind.seat)) || players.has(i.group) ||
    (singers.size&&i.meta.kind==='lyrics'&&(i.meta.source==='form.sections.words'||singers.has(i.meta.source||'')))
  )).map(i=>({id:i.key,name:i.label,words:[i.meta.kind,i.command.split('.').at(-1)||'',i.label],item:i}));
  return matchGoals(goals,query).map(m=>m.goal.item);
}
