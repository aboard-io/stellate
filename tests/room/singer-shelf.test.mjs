import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { Stand, T as drawing } from '../table/drawn.mjs';
import { room } from './machine.mjs';

test('Singers shelf has the soloists first and every vertex clears the felt and label',async()=>{
  const {w,T,C} = await room();
  for (const name of ['label','tray']) {
    const file = new URL('../../ui/room/hud/'+name+'.js',import.meta.url);
    runInThisContext(readFileSync(file,'utf8'),{filename:file.pathname});
  }
  const Tray = w.S88HudTray;
  const singersShelf = Tray.addShelves(T,C).find((/** @type {{ id: string }} */ s)=>s.id==='singers');
  assert.deepEqual(Array.from(singersShelf.items.slice(0,6),i=>i.args.singer),[0,1,2,3,4,5]);
  const stand = Stand.make({state:{unit:900,view:{d:200}}, eye:()=>[0,40,300], mesh:(/** @type {unknown} */ m)=>m, guests(){}},drawing);
  for (const vp of [{w:1366,h:800,fov:.72},{w:390,h:844,fov:.86}]) {
    const scale = Math.tan(vp.fov/2)*93/vp.h;
    for (let page=0; ; ++page) {
      const lay = Tray.layout({section:'add',shelf:'singers',page},vp,T,C);
      for (const cell of lay.cells) {
        const kind = cell.repKind || cell.id;
        const fit = Tray.fitMini(cell,cell,lay,scale,46.5,stand.miniatureBounds);
        const {mz,sc,yaw,tilt} = fit;
        assert(fit.projected.maxV < fit.nameplateTop,kind);
        const {at,mul,roll,turn} = Stand.K;
        /** @type {Array<[{ v: ArrayLike<number> }, ArrayLike<number>]>} */
        const rows = [];
        const matrix = mul(at(fit.mx,fit.my,mz),mul(roll(tilt),turn(yaw)));
        stand.miniature(kind,matrix,sc,rows,{crop:fit.crop,singer:cell.args.singer});
        assert(rows.length,kind);
        for (const [{v},m] of rows) for (let n=0;n<v.length;n+=8) {
          /** @param {number} k */
          const coord = k=>(m[k]??NaN)*(v[n]??NaN)+(m[k+4]??NaN)*(v[n+1]??NaN)+(m[k+8]??NaN)*(v[n+2]??NaN)+(m[k+12]??NaN);
          const depth = coord(2);
          assert(depth > -1.90,kind+' behind shelf');
          const y = lay.h/2-coord(1)/scale*46.5/(46.5-depth);
          assert(y < fit.nameplateTop,kind+' overlaps its label');
        }
      }
      if (page+1 >= (lay.pager?.pageCount || 1)) break;
    }
  }
});
