// SHOTS=folder node tests/browser/run.mjs bad-translator
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots');
await mkdir(shots,{ recursive:true });
const browser = await chromium.launch({ args:['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
try {
  for (const width of [390,1440]) {
    const phone = width === 390;
    const p = await room(browser,'lab:bad-translator',{
      errors, viewport:{ width,height:820 }, isMobile:phone, hasTouch:phone,
    });
    const shot = name => p.screenshot({ path:join(shots,`bad-translator-${name}-${width}.png`) });
    const part = id => p.locator('.bt [data-k="'+id+'"]');
    const person = who => p.locator('.bt-person[data-who='+who+']');
    const data = key => p.locator('.bt').getAttribute('data-'+key);
    const settle = () => p.evaluate(() => new Promise(done =>
      requestAnimationFrame(() => setTimeout(done,350))));
    const line = async want => {
      await p.waitForFunction(x => document.querySelector('.bt').dataset.line === x,want);
      await settle();
    };
    await person('colin').waitFor();
    await settle();
    const size = await p.evaluate(() => {
      const stage = document.querySelector('.bt-stage').getBoundingClientRect();
      const bar = [...document.querySelectorAll('.bt-bar button')]
        .map(e => e.getBoundingClientRect()).filter(b => b.width);
      const people = [...document.querySelectorAll('.bt-person')].map(e => e.getBoundingClientRect());
      const tap = matchMedia('(pointer: coarse)').matches ? 44 : 42; // (var(--tap), docs/GRID.md)
      return [document.documentElement.scrollWidth <= innerWidth,
        document.documentElement.scrollHeight <= innerHeight, stage.height > innerHeight*.7,
        bar.length,bar.every(r => r.width >= tap && r.height >= tap && r.bottom <= stage.top),
        people.every(r => r.width >= tap && r.height >= tap && r.bottom <= stage.bottom)];
    });
    assert.deepEqual(size,[true,true,true,phone ? 4 : 6,true,true]);
    // It opens on a tune, and only the room hears it.
    assert.equal(await part('on').textContent(),'On: LEAD');
    assert.match(await p.locator('#bt-account').textContent(),/LEAD.*Mrs Pell.*Colin ends/);
    // (the pattern a track is on follows the song as it plays)
    const tracks = () => p.evaluate(() =>
      JSON.stringify(S88.song.tracks.map(({ cur,...t },i) => i === 5 ? { cur,...t } : t)));
    const was = await tracks();
    const heard = () => p.evaluate(() => S88.previewPattern(S88.song).tracks
      .slice(S88.song.tracks.length).map(t => [t.pan,JSON.stringify(t.patterns[0])]));
    const clean = async () => assert(await tracks() === was,'the song changed');
    const all = await heard();
    assert.deepEqual(all.map(q => q[0]),[-70,-35,0,35,70]);
    const guide = p.locator('.bt-guide');
    assert.match(await guide.textContent(),/Keep all adds/);
    assert.match(await p.locator('.bt-speech').textContent(),/Press Play/);
    assert.equal(await part('again').textContent(),'Try again');
    await shot('open');

    // One finger: tap for one, tap again for all.
    if (phone) await person('fitch').tap();
    else await person('fitch').click();
    assert.equal(await data('who'),'fitch');
    assert.equal(await person('fitch').getAttribute('aria-pressed'),'true');
    assert.match(await p.locator('.bt [role=status]').textContent(),/waltz.*changed/);
    assert.equal((await heard()).length,1);
    assert.equal(await part('keep').textContent(),'Keep one');
    await settle();
    assert.match(await guide.textContent(),/Keep one replaces/);
    await shot('one');
    await part('written').click();
    assert(await part('keep').isDisabled());
    await part('written').click();
    assert.deepEqual(await heard(),all);

    // Drag to another place, by the way it is shown.
    const drag = async (who,x,y) => {
      const b = await person(who).boundingBox();
      await p.page.mouse.move(b.x+b.width/2,b.y+b.height/2);
      await p.page.mouse.down();
      await p.page.mouse.move(x-20,y-20,{ steps:4 });
      await p.page.mouse.move(x,y,{ steps:4 });
    };
    const first = await person('pell').boundingBox();
    await drag('colin',first.x+first.width/2,first.y+first.height/2);
    await settle();
    await shot('drag');
    await p.page.mouse.up();
    await line('colin pell moss abbott fitch');
    assert.equal(await data('who'),'');
    assert.notDeepEqual(await heard(),all);
    const door = await p.locator('.bt-door').boundingBox();
    await drag('abbott',door.x+door.width/2,door.y+door.height/2);
    assert(await p.locator('.bt-home.over').count());
    await p.page.mouse.up();
    await line('colin pell moss fitch');
    await shot('home');
    await p.getByRole('button',{ name:'Ask Mrs Abbott back' }).click();
    await line('colin pell moss fitch abbott');

    // By keyboard, in the order they stand.
    await person('abbott').press('ArrowLeft');
    await line('colin pell moss abbott fitch');
    assert.match(await p.locator('.bt [role=status]').textContent(),/Mrs Abbott is number 4 of 5/);
    await person('abbott').press('Delete');
    await line('colin pell moss fitch');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.who),'fitch');
    await person('fitch').press('Enter');
    assert.equal(await data('who'),'fitch');
    for (let i = 0; i < 5; i++) await p.keyboard.press('ControlOrMeta+z');
    await line('pell moss abbott fitch colin');
    assert.equal(await data('mode'),'off');
    assert(!await p.evaluate(() => S88.previewing()));
    await person('fitch').press('Enter');
    await person('fitch').press('Enter');
    assert.deepEqual(await heard(),all);
    await clean();

    // Try again, a round and a preset.
    await part('again').click();
    assert.equal(await data('seed'),'8');
    assert.notDeepEqual(await heard(),all);
    if (phone) await part('more').tap();
    await part('how').click();
    await p.getByRole('menuitemradio',{ name:'As a round' }).click();
    if (phone) { await settle(); await shot('more'); await part('more').tap(); }
    await settle();

    // Playing: a mark moves, and nothing is measured to move it.
    await p.evaluate(() => {
      window.reads = [];
      for (const [proto,k] of [[Element.prototype,'clientWidth'],[Element.prototype,'clientHeight'],
        [HTMLElement.prototype,'offsetWidth'],[HTMLElement.prototype,'offsetHeight']]) {
        const { get } = Object.getOwnPropertyDescriptor(proto,k);
        Object.defineProperty(proto,k,{ configurable:true,
          get() { if (this.closest?.('.bt')) reads.push(k); return get.call(this); } });
      }
      const box = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function() {
        if (this.closest?.('.bt')) reads.push('box');
        return box.call(this);
      };
      new MutationObserver(() => reads.push('speech')).observe(
        document.querySelector('.bt [role=status]'),{ childList:true,subtree:true });
      S88.start(); S88.flush(); S88App.transport('PLAY');
    });
    await p.waitForFunction(() => document.querySelectorAll('.bt-frame.playing').length > 1
      && document.querySelector('.bt-frame .lit'),null,{ timeout:20000 });
    await shot('round');
    assert.deepEqual(await p.evaluate(() => reads.slice(0,3)),[]);
    await p.evaluate(() => S88App.transport('STOP'));
    await p.waitForFunction(() => !document.querySelector('.bt .playing'));
    await clean();

    // Keep one, keep all, and one undo for each.
    await person('colin').click();
    await part('keep').click();
    assert.equal(await data('who'),'written');
    assert(await tracks() !== was);
    await p.keyboard.press('ControlOrMeta+z');
    await p.waitForFunction(() => document.querySelector('.bt').dataset.mode === 'off');
    await clean();
    assert(!await p.evaluate(() => S88.previewing()));
    await person('moss').click();
    await person('moss').click();
    const count = await p.evaluate(() => S88.song.tracks[5].patterns.length);
    await part('keep').click();
    assert.equal(await p.evaluate(() => S88.song.tracks[5].patterns.length),count+5);
    assert.match(await guide.textContent(),phone ? /More.*Pattern/ : /Pattern/);
    await shot('kept');
    await p.keyboard.press('ControlOrMeta+z');
    await clean();

    // Drums have no tune. A hidden window hears nothing.
    await part('on').click();
    assert(await p.getByRole('menuitemradio',{ name:'DRUMS' }).isDisabled());
    await p.getByRole('menuitemradio',{ name:'PAD' }).click();
    await settle();
    await shot('chords');
    await p.evaluate(() => {
      Object.defineProperty(document,'hidden',{ configurable:true,value:true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert(!await p.evaluate(() => S88.previewing()));
    await p.evaluate(() => { delete document.hidden; });
    await p.waitForFunction(() => document.querySelector('.bt').dataset.mode === 'off');
    await person('pell').click();
    assert(await p.evaluate(() => S88.previewing('mishear')));
    await p.evaluate(() => {
      let s = S88Ops.clone(S88.song);
      for (let i = s.tracks.length-1; i > 0; i--) s = S88Ops.applyAll(s,S88Edits.removeTrack(s,i));
      S88Doc.load(s);
    });
    await p.waitForFunction(() => document.querySelector('.bt-stage').classList.contains('empty'));
    assert(!await p.evaluate(() => S88.previewing()));
    await settle();
    await shot('empty');
    await p.out();
    assert(!await p.page.evaluate(() => S88.previewing()));
    await p.close();
  }

  // Less motion: nobody leans, and the notes still light.
  const p = await room(browser,'lab:bad-translator',{ errors,
    viewport:{ width:390,height:700 },reducedMotion:'reduce' });
  await p.evaluate(() => { S88.start(); S88.flush(); S88App.transport('PLAY'); });
  await p.waitForFunction(() => document.querySelector('.bt-person.toot'),null,{ timeout:20000 });
  assert.equal(await p.evaluate(() =>
    getComputedStyle(document.querySelector('.bt-person.toot svg')).transform),'none');
  await p.screenshot({ path:join(shots,'bad-translator-still.png') });
  await p.close();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
