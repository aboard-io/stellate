import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';

/**
 * @typedef {{ from: number; to: number; levels?: number[]; levelDepth?: number; splits?: number[]; splitDepth?: number }} GridJoin
 * @typedef {{ name: string; joins: GridJoin[] }} GridTrack
 * @typedef {{
 *   S88: { song: { name: string; tracks: GridTrack[] }; grown?: number };
 *   S88Surface: { whole?: unknown; page: { g: { U: { t: number; tab: string; shut: boolean }; paint(): void } } };
 *   S88Web?: unknown;
 *   S88Doc: { undo(): void };
 * }} LabGridWindow
 * @typedef {{
 *   scrollIntoViewIfNeeded(): Promise<void>;
 *   boundingBox(): Promise<{ x: number; y: number; width: number; height: number } | null>;
 * }} DragLocator
 */

const browser=await chromium.launch();
/** @type {string[]} */
const errors=[];
try {
  for (const width of [1366,390]) {
    const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<500});
    p.on('pageerror',(/** @type {Error} */ e)=>{errors.push(e.message);console.error(e.stack?.slice(0,480));});
    p.setDefaultTimeout(6000);
    await p.goto(home());
    await p.waitForFunction(()=>{
      /** @param {unknown} w @returns {w is { S88Surface?: { whole?: unknown }; S88Web?: unknown }} */
      const hasReady=w=>typeof w==='object' && w!==null && 'S88Surface' in w && 'S88Web' in w;
      return hasReady(window) && Boolean(window.S88Surface?.whole && window.S88Web);
    },null,{timeout:35000});
    const t=await p.evaluate(()=>{
      /** @param {unknown} w @returns {w is LabGridWindow} */
      const isApp=w=>typeof w==='object' && w!==null && 'S88Surface' in w && 'S88' in w;
      if (!isApp(window)) throw Error('App globals missing');
      const g=window.S88Surface.page.g, t=window.S88.song.tracks.findIndex(tr=>tr.name==='KEYS');
      if(t<0 || window.S88.song.name!=='RIVER') throw Error('Expected River');
      Object.assign(g.U,{t,tab:'effects',shut:false});
      g.paint();
      return t;
    });
    const board=p.locator('.lg-board:visible').first();
    /** @param {string} name */
    const shot=async name=>p.screenshot({path:'build/'+name+width+'.png'});
    try {
      await board.waitFor();
      assert.equal(await board.locator('.lg-cell').count(),15);
      /** @param {number} i */
      const cell=i=>board.locator('[data-cell="'+i+'"]');
      /** @type {readonly [number, string][]} */
      const placements=[[0,'FILTERLAB'],[1,'VERBLAB'],[6,'DELAYLAB']];
      for(const [i,type] of placements) {
        await cell(i).click();
        assert.equal(await p.locator('.pl-pop:has(.lg-choose)').getAttribute('role'),'dialog');
        await p.locator('.lg-choose [data-lab="'+type+'"]').click();
      }
      await p.waitForTimeout(450);
      await shot('grid');
      await board.screenshot({path:'build/board'+width+'.png'});
      const size=await board.evaluate((/** @type {Element} */ e)=>{
        const field=e.querySelector('.lg-field');
        if (!field) throw Error('Missing .lg-field');
        return [e.clientWidth,e.scrollWidth,field.getBoundingClientRect().height];
      });
      console.log(width,size);
      assert.ok(size[1]<=size[0]+1);
      const cdp=width===390 && await p.context().newCDPSession(p);
      /** @param {DragLocator} a @param {DragLocator} b */
      const drag=async (a,b)=>{
        await a.scrollIntoViewIfNeeded();
        await b.scrollIntoViewIfNeeded();
        const start=await a.boundingBox(),end=await b.boundingBox();
        assert.ok(start && end,'drag bounding boxes missing');
        /** @param {'touchStart' | 'touchMove' | 'touchEnd'} type @param {number} t */
        const pointer=async (type,t)=>{
          const x=(1-t)*(start.x+start.width/2)+t*(end.x+end.width/2);
          const y=(1-t)*(start.y+start.height/2)+t*(end.y+end.height/2);
          if (cdp) return cdp.send('Input.dispatchTouchEvent',{type,
            touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
          await p.mouse.move(x,y);
          if(type==='touchStart') await p.mouse.down();
          if(type==='touchEnd') await p.mouse.up();
          return undefined;
        };
        await pointer('touchStart',0);
        for(let i=1;i<=8;i++) await pointer('touchMove',i/8);
        await pointer('touchEnd',1);
      };
      const seams=board.locator('.lg-seam');
      assert.equal(await board.locator('[data-corner]').count(),1);
      assert.ok(await cell(6).evaluate((/** @type {Element} */ el)=>{
        const iconEl=el.querySelector('.lg-open > i');
        const tabEl=el.querySelector('.lg-start span');
        if (!iconEl || !tabEl) return false;
        const icon=iconEl.getBoundingClientRect();
        const tab=tabEl.getBoundingClientRect();
        return tab.top>icon.bottom;
      }));
      assert.equal(await seams.count(),3);
      assert.equal(await p.evaluate(()=>{
        /** @param {unknown} w @returns {w is LabGridWindow} */
        const isApp=w=>typeof w==='object' && w!==null && 'S88' in w;
        return isApp(window) ? (window.S88.grown||0) : 0;
      }),0);
      const pop=p.locator('.pl-pop:has(.lg-menu)');
      /** @param {...number} pair */
      const clear=async (...pair)=>{
        await pop.waitFor();
        assert.equal(await pop.getAttribute('role'),'dialog');
        const r=await pop.boundingBox();
        assert.ok(r,'popover bounding box missing');
        if (width===390) assert.ok(Math.abs(r.y+r.height-844)<2);
        for (const k of pair) {
          const a=await cell(k).boundingBox();
          assert.ok(a,'cell bounding box missing');
          assert.ok(a.y>=0 && a.y+a.height<=844);
          assert.ok(r.x+r.width<=a.x || a.x+a.width<=r.x ||
            r.y+r.height<=a.y || a.y+a.height<=r.y,'covered cell '+k);
        }
      };
      await seams.last().click();
      await clear(1,6);
      await p.locator('[data-kind=all]').click();
      await clear(1,6);
      assert.ok(await p.evaluate((/** @type {number} */ t)=>{
        /** @param {unknown} w @returns {w is LabGridWindow} */
        const isApp=w=>typeof w==='object' && w!==null && 'S88' in w;
        if (!isApp(window)) throw Error('S88 missing');
        return Boolean(window.S88.song.tracks[t]?.joins.some(j=>j.from===6&&j.to===1));
      },t));
      await p.keyboard.press('Escape');
      await seams.first().click();
      await clear(0,1);
      await shot('join');
      await p.locator('[data-kind=lows]').click();
      await clear(0,1);
      assert.equal(await pop.locator('[role=slider]').count(),2);
      const way=pop.locator('.lg-way');
      const before=await way.textContent();
      await way.click();
      assert.notEqual(await way.textContent(),before);
      assert.equal(await pop.getByRole('button',{name:'Reverse '+await way.textContent(),exact:true}).count(),1);
      await way.click();
      for (const key of /** @type {const} */ (['level','split'])) {
        await pop.locator('[data-motion="'+key+'"]').click();
        await pop.locator('.lf-pic').waitFor();
        await pop.getByRole('slider',{name:'Steps',exact:true}).press('ArrowUp');
        await pop.locator('.lg-bars .rg').first().press('Home');
        await pop.getByRole('slider',{name:'Depth',exact:true}).press('ArrowUp');
        await clear(0,1);
        /** @type {GridJoin | undefined} */
        const j=await p.evaluate((/** @type {number} */ t)=>{
          /** @param {unknown} w @returns {w is LabGridWindow} */
          const isApp=w=>typeof w==='object' && w!==null && 'S88' in w;
          if (!isApp(window)) throw Error('S88 missing');
          return window.S88.song.tracks[t]?.joins[0];
        },t);
        assert.ok(j,'join missing');
        assert.deepEqual(key==='level'?j.levels:j.splits,[0]);
        assert.ok(((key==='level'?j.levelDepth:j.splitDepth)??0)>0);
        await pop.getByRole('slider',{name:'Steps',exact:true}).press('Home');
        await pop.locator('.lg-way').click();
      }
      await p.keyboard.press('Escape');
      await cell(6).locator('.lg-start').click();
      await pop.locator('[data-kind=highs]').click();
      await clear(6);
      assert.equal(await pop.locator('[role=slider]').count(),2);
      await p.keyboard.press('Escape');
      await cell(6).locator('.lg-open').press(width===390?'Alt+ArrowDown':'Alt+ArrowRight');
      await cell(7).locator('.lg-open').waitFor();
      await p.evaluate(()=>{
        /** @param {unknown} w @returns {w is LabGridWindow} */
        const isApp=w=>typeof w==='object' && w!==null && 'S88Doc' in w;
        if (!isApp(window)) throw Error('S88Doc missing');
        window.S88Doc.undo();
      });
      await cell(6).locator('.lg-open').waitFor();
      await drag(cell(6).locator('.lg-open'),cell(7));
      await cell(7).locator('.lg-open').waitFor();
      await p.evaluate(()=>{
        /** @param {unknown} w @returns {w is LabGridWindow} */
        const isApp=w=>typeof w==='object' && w!==null && 'S88Doc' in w;
        if (!isApp(window)) throw Error('S88Doc missing');
        window.S88Doc.undo();
      });
      await cell(6).locator('.lg-open').waitFor();
      for (const k of [6,1]) {
        await cell(k).locator('.lg-open').click();
        const send=p.locator('.lg-send:visible').first();
        for (const mode of [1,2,3,0]) {
          await send.locator('[data-send="'+mode+'"]').click();
          await send.locator('[data-send="'+mode+'"][aria-pressed=true]').waitFor();
          if (mode===1 || mode===2) {
            for (const selector of ['.rg b','.rg output']) {
              const text=send.locator(selector).first();
              assert.ok(await text.isVisible() && (await text.textContent()).trim().length);
            }
          }
          if (mode===2) {
            assert.equal(await send.locator('.lg-steps button').count(),16);
            const steps=send.locator('.lg-steps button');
            const before=await steps.nth(1).getAttribute('aria-pressed');
            await drag(steps.nth(1),steps.nth(3));
            for (let i=1;i<4;i++)
              assert.notEqual(await steps.nth(i).getAttribute('aria-pressed'),before);
            await shot('send'+k);
          }
          if (width===1366) assert.ok(await send.evaluate((/** @type {Element} */ el)=>{
            const col=el.closest('.lab')?.querySelector('.lab-column');
            if (!col) return false;
            const r=el.getBoundingClientRect();
            return col.scrollHeight<=col.clientHeight+1 && r.bottom<=innerHeight &&
              el.scrollWidth<=el.clientWidth+1;
          }),'clipped Send or input, cell '+k+', mode '+mode);
        }
        await p.locator('.ff-back:visible').first().click();
      }
      if (width===1366) {
        await p.evaluate(()=>{
          /** @param {unknown} w @returns {w is LabGridWindow} */
          const isApp=w=>typeof w==='object' && w!==null && 'S88Surface' in w;
          if (!isApp(window)) throw Error('S88Surface missing');
          const g=window.S88Surface.page.g;g.U.tab='mix';g.paint();
        });
        const fx=p.getByRole('button',{name:'Effects',exact:true}).last();
        if (await fx.getAttribute('aria-pressed')==='false') await fx.click();
        const mini=p.locator('[data-scroll="ins.t'+t+'"] .mx-grid').first();
        await mini.waitFor();
        assert.equal(await mini.locator('line').count(),3);
        await mini.locator('[data-cell="6"]').click();
        await p.locator('.lg-send:visible').first().waitFor();
      }
    } catch(e) {await shot('fail');throw e;}
    await p.close();
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
