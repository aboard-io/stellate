// The seven step-by-step lessons (ui/tutorials/*.spl), done as a beginner does them: Show me, then what the text says, with the mouse, or on a phone with a finger.
// What a step names has to be in its text and on the screen under that name, the ring has to be round what is pressed first, and the
// step has to see for itself that it is done. No step is done by a command.
//   node tests/browser/lessons-walk.mjs [lesson ...]      PHONE=1: at 390 x 844, by touch      SHOTS=folder: keep a picture of each step
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';

const PHONE = !!process.env.PHONE, asked = process.argv.slice(2).filter(x => !/^https?:/.test(x));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
/** @type {string[]} */
const errors = [];

/** someone with a page of their own, who does lessons one after another */
function beginner() {
  let page, glass, says = '', told = false;
  /** @param {string} id */
  const k = id => page.locator(`[data-k="${id}"]:visible`).first();
  /** @param {number} ms */
  const rest = ms => page.waitForTimeout(ms);

  // ---- the hand. What it presses must be in sight, with nothing over it
  const clear = el => el.evaluate(e => {
    const r = e.getBoundingClientRect(), at = (x, y) => { const q = document.elementFromPoint(r.left + x, r.top + y); return q && (e === q || e.contains(q) || q.contains(e)); };
    return [[r.width / 2, r.height / 2], [8, r.height / 2]].find(([x, y]) => at(x, y));
  });
  /** a finger comes down, rests STILL ms, goes to TO and is lifted */
  const finger = async (from, to, still = 0) => {
    const at = (type, ...l) => glass.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y]) => ({ x, y, id: 0 })) }), n = 14;
    await at('touchStart', from);
    await rest(still);
    for (let i = 1; i <= n; ++i) { await at('touchMove', from.map((v, j) => v + (to[j] - v) * i / n)); await rest(16); }
    await rest(120); // (no flick: what it scrolls stays where the finger left it)
    await at('touchEnd');
    await rest(200);
  };
  /** the page scrolled by DX, DY from X, Y: with the wheel, or by a finger that goes the other way */
  const scroll = async (x, y, dx, dy, most = 180) => {
    const cut = v => Math.max(-most, Math.min(most, v));
    if (!PHONE) { await page.mouse.move(x, y); await page.mouse.wheel(dx, dy); return rest(120); }
    // (a finger must go a little way before it scrolls)
    if (Math.abs(dy) > 1) { const by = cut(dy + Math.sign(dy) * 12) / 2; await finger([x, y + by], [x, y - by]); }
    if (Math.abs(dx) > 1) { const by = cut(dx + Math.sign(dx) * 12) / 2; await finger([x + by, y], [x - by, y]); }
  };
  const touch = (x, y) => PHONE ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const go = (el, o) => PHONE ? el.tap(o) : el.click(o);
  /** where to press EL, scrolled to as a hand would */
  async function spot(el, name) {
    await el.waitFor({ state: 'visible', timeout: 6000 }).catch(() => assert.fail(name + ' is not on the screen'));
    if (!PHONE) await el.scrollIntoViewIfNeeded().catch(() => rest(300).then(() => el.scrollIntoViewIfNeeded())); // (it may be drawn again just then)
    let position = await clear(el);
    // (a finger brings it out from under the lesson's card, or in from the side of its row)
    for (let i = 0; PHONE && !position && i < 14; ++i) {
      const b = await el.boundingBox(), card = await page.locator('.tcard').boundingBox();
      if (!b) { await rest(200); position = await clear(el); continue; } // (it is just being drawn again)
      const y = b.y + b.height / 2, x = b.x + b.width / 2;
      // (the list it is in may show only a part of itself: it is brought into that)
      const [top, end] = await el.evaluate((e, [from, to]) => {
        for (let q = e.parentElement; q; q = q.parentElement) {
          if (q.scrollHeight <= q.clientHeight + 4 || !/auto|scroll/.test(getComputedStyle(q).overflowY)) continue;
          const r = q.getBoundingClientRect(), head = q.querySelector('.pl-rule, [data-k="ruler"]')?.getBoundingClientRect().height || 0;
          return [Math.max(from, r.top + head), Math.min(to, r.bottom)];
        }
        return [from, to];
      }, [110, card.y]);
      if (y > end - 12 || y < top + 12) await scroll(195, (top + end) / 2, 0, y - (top + end) / 2, (end - top) * 0.8);
      else await scroll(195, y, x - 195, 0);
      position = await clear(el);
    }
    assert.ok(position, name + ' has something over it');
    return { x: position[0], y: position[1] };
  }
  /** a control: its name is in the text of the step, and it is on the screen under that name */
  async function press(name, el = page.getByRole('button', { name, exact: true }).first()) {
    assert.ok(says.includes(name), `the text does not say ${name}: ${says}`);
    assert.ok(((await el.innerText()) + (await el.getAttribute('aria-label')) + (await el.getAttribute('title'))).includes(name), 'it is not called ' + name);
    await go(el, { position: await spot(el, name) });
    await rest(200);
  }
  /** a control that the text says in other words, or that has a sign for a name */
  async function open(said, el) {
    assert.ok(says.includes(said), `the text does not say ${said}: ${says}`);
    await go(el, { position: await spot(el, said) });
    await rest(200);
  }
  /** a line of the menu that is open */
  const choose = async (name, said = name) => {
    assert.ok(says.includes(said), `the text does not say ${said}: ${says}`);
    await go(page.locator('.pl-pop').getByText(name, { exact: true }).first());
    await rest(250);
  };
  /** a menu is shut: with Esc, or by a finger beside it */
  const away = async () => { if (PHONE) await touch(195, 500); else await page.keyboard.press('Escape'); await rest(250); };
  /** a hold takes the thing after 220 ms, and at 500 it asks for the menu */
  const HOLD = 320;
  /** STILL: how long a finger rests before it goes, where the text says to hold */
  const drag = async (from, to, still) => {
    assert.ok(await page.evaluate(([x, y]) => !document.elementFromPoint(x, y)?.closest('.tcard'), from), 'what is to be dragged is under the card');
    if (PHONE) return finger(from, to, still);
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 8 });
    await page.mouse.move(...to, { steps: 8 });
    await page.mouse.up();
    await rest(150);
  };
  /** what the bar has no room for on a phone is in the menu of the song */
  const bar = async (id, inMenu) => {
    if (!PHONE) return k(id).click();
    await go(k('song'));
    await go(page.locator('.pl-pop').getByText(inMenu, { exact: true }));
    await rest(250);
  };

  // ---- the notes: a square by its step, and by its row (of a kit, from 1) or its note
  const square = (step, row) => page.evaluate(([step, row]) => {
    const { U, patAt } = S88Surface.page.g, tr = S88.song.tracks[U.t], long = tr.patterns[patAt(U.k, U.t)].len;
    const box = q => document.querySelector(q).getBoundingClientRect(), r = box('[data-k=roll]'), all = box('.roll'), card = box('.tcard');
    // (a kit has eight rows. The keys go down to a C, a lower one where lower notes are written)
    const keys = document.querySelectorAll('.nekey'), low = keys.length && 12 * (+keys[keys.length - 1].getAttribute('aria-label').slice(1) + 1);
    const y = tr.mode === 3 ? (row - 0.5) / 8 : (low + keys.length - row - 0.5) / keys.length, foot = Math.min(all.bottom, box('[data-k=loud]').top, innerHeight);
    return { x: r.left + r.width * (step - 0.5) / long, y: r.top + r.height * y, left: box('.neh').right, clear: Math.min(14, r.width / long / 2 - 1), right: Math.min(all.right, innerWidth), top: all.top + 24, bottom: card.left < all.right - 40 && card.right > all.left + 40 && card.top > all.top + 60 ? Math.min(foot, card.top) : foot };
  }, [step, row]);
  /** a step's place from left to right, brought into sight */
  async function column(step) {
    for (let i = 0; i < 12; ++i) {
      const q = await square(step, 1), dx = q.x < q.left + q.clear ? q.x - q.left - 40 : q.x > q.right - 16 ? q.x - q.right + 40 : 0;
      if (!dx) return q.x;
      await scroll((q.left + q.right) / 2, q.top + 10, dx, 0);
    }
    return assert.fail(`step ${step} cannot be reached`);
  }
  /** the point of a square, brought into sight with the wheel */
  async function at(step, row) {
    for (let i = 0; i < 12; ++i) {
      const q = await square(step, row);
      const dx = q.x < q.left + q.clear ? q.x - q.left - 40 : q.x > q.right - 8 ? q.x - q.right + 40 : 0, dy = q.y < q.top + 4 ? q.y - q.top - 30 : q.y > q.bottom - 6 ? q.y - q.bottom + 30 : 0;
      if (!dx && !dy) return [q.x, q.y];
      // (sideways in the first row in sight: a finger on a note that is chosen would move the note)
      if (PHONE && dx) await scroll((q.left + q.right) / 2, q.top + 10, dx, 0); else await scroll(PHONE ? q.right - 6 : (q.left + q.right) / 2, (q.top + q.bottom) / 2, dx, dy, Math.min(180, q.bottom - q.top - 30));
    }
    return assert.fail(`square ${step} of row ${row} cannot be reached`);
  }
  const tap = async (steps, row) => { for (const s of steps) { await touch(...await at(s, typeof row === 'function' ? row(s) : row)); await rest(60); } };
  /** from one square to another, both in sight before the button goes down: a note held, or moved to a new row */
  const pull = async (a, b) => { await at(...b); const from = await at(...a), to = await square(...b); assert.match(says, /[Hh]old/); await drag(from, [to.x, to.y], HOLD); };
  const hold = (from, to, row) => pull([from, row], [to, row]);
  /** a phone has less room over the notes: this is in the menu of the length */
  const different = async () => {
    if (await k('different').isVisible()) return press('Make unique', k('different'));
    // (a lesson says once where it is on a phone)
    if (!told) { assert.ok(/menu of the length|length menu/.test(says), 'the text does not say where it is on a phone: ' + says); told = true; }
    await go(k('length')); await rest(200);
    await choose('Make unique');
  };
  const row = async (name, item) => {
    const i = await page.evaluate(n => [...document.querySelectorAll('[data-k]')].filter(e => /^row\d+$/.test(e.dataset.k)).find(e => e.textContent.includes(n)).dataset.k.slice(3), name);
    await open('⋯', k('rowmenu' + i));
    await choose(item);
  };

  // ---- what several lessons ask for
  const tempo = n => async () => { await bar('tempo-menu', 'Tempo…'); await go(page.locator('.tempos .rg output').first()); assert.ok(says.includes(String(n))); await page.keyboard.type(String(n)); await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); };
  const sound = (name, on, find = name) => async () => {
    if (PHONE && !await page.locator('.draw [data-k=sound]').count()) { await go(k('instrument.menu')); assert.match(says, /Replace/); await go(page.locator('.pl-pop').getByText('Replace instrument…', { exact: true })); await go(page.locator('.finder input:visible').first()); }
    else await press('Replace', page.locator('.draw [data-k=sound]'));
    await page.keyboard.type(find);
    await rest(700); // (the list is drawn again as it finds)
    const it = page.locator('.finder .row:visible').filter({ has: page.getByText(name, { exact: true }) }).first();
    assert.ok(says.includes('put it on ' + on), says);
    await open(name, it); // (one press puts it there)
  };
  const shorter = async () => {
    assert.match(says, /right end to the left until it says 2 bars/);
    const end = k('grip0'), [e, p] = [await end.boundingBox(), await k('sec0').boundingBox()];
    await drag([e.x + 7, e.y + e.height / 2], [p.x + p.width / 4, e.y + e.height / 2]);
  };
  const parts = n => async () => { for (let i = 0; i < n; ++i) await open('Press +', k('addsec')); };
  const balance = async () => {
    await open('⋯', k('mx.menu')); await choose('Console');
    await press('Balance levels');
  };
  const button = name => () => go(page.locator('.tcard [data-k=tdo]').getByText(name, { exact: true }));
  /** heard for as long as the step asks. After each part a press on the bars goes to the next one, so that none need be heard to its end */
  const hear = (...next) => async () => {
    if (/Back to start/.test(says) && await page.evaluate(() => S88Surface.page.g.playing() || S88Surface.page.g.where() > 0.01)) await bar('start', 'Back to start');
    if (!await page.evaluate(() => S88Surface.page.g.playing())) { await ringed('.bar [data-k=play]'); await go(k('play')); }
    for (const [i, b] of next.entries()) {
      await page.waitForFunction(n => document.querySelector('.tcard .tfar').textContent.startsWith(n + ' of '), i + 1, { timeout: 12000 });
      const all = await page.evaluate(() => S88.song.sections.reduce((n, x) => n + x.bars, 0)), nums = await page.locator('.nums').boundingBox();
      await touch(nums.x + nums.width * (b - 0.9) / all, nums.y + nums.height / 2);
    }
  };
  /** a scene's thing dragged along its picture, from one part of the width to another */
  const across = async (from, to) => {
    const pad = k('vid.pad');
    await spot(pad, 'the picture');
    const b = await pad.boundingBox(), y = b.y + b.height / 2;
    await drag([b.x + b.width * from, y], [b.x + b.width * to, y]);
  };

  const low = 33; // (A1, home in A minor)

  // ---- the lessons. Each step: its goal, what is pressed, and what the ring is round once Show me is pressed (hear looks for itself)
  const beats = [1, 5, 9, 13], eight = [...beats, 17, 21, 25, 29], notes = '[data-k=roll]';
  const only = PHONE ? '[data-k=length]' : '[data-k=different]', bpm = PHONE ? '[data-k=song]' : '[data-k=tempo-menu]', replace = PHONE ? '.draw [data-k="instrument.menu"], .draw [data-k=sound]' : '.draw [data-k=sound]', add = '[data-k=addsec]';
  const drop = [
    ['Find the pulse', () => row('kick', 'Fill every beat'), '[data-k=rowmenu0]'],
    ['Hold a low A', () => hold(1, 4, low), notes],
    ['Hear the full beat', hear()],
    ['Shorten the opening', shorter, '[data-k=grip0]'],
    ['Make a copy for the break', parts(1), add],
    ['Bring the beat back', parts(1), add],
    ['Take out the bass', async () => { await different(); await tap([2], low); if (PHONE) await press('Remove'); else await page.keyboard.press('Backspace'); }, only],
    ['Clear the kick row', async () => { await different(); await row('kick', 'Clear the row'); }, only],
    ['Build a snare roll', () => tap([...beats, 17, 19, 21, 23, 25, 26, 27, 28], 2), '[data-k=row1]'],
    ['Add open hats', async () => { await different(); assert.match(await k('row4').innerText(), /Club open/); await tap([3, 7, 11, 15, 19, 23, 27, 31], 5); }, only],
    ['Write the drop bass line', async () => { await different(); await tap([7, 11, 15, 19, 23, 27, 31], s => s === 15 ? 36 : s > 23 ? 31 : low); }, only],
    ['Hear the drop', hear(3, 5)],
  ];
  const LESSONS = {
    drop,
    // (it goes on with the song of the first)
    bigger: [
      ['Hear the original drop', hear(3, 5)],
      ['Soften the opening kicks', async () => {
        await open('the kick name', k('row0'));
        assert.match(says, /Velocity below the grid/); assert.match(await page.locator('.nelh').innerText(), /Velocity/);
        // (on a phone it is below the drums, the card may lie over it, and a bar is what there is room for: a finger goes across four)
        for (const [from, to] of PHONE ? [[1, 13], [17, 29]] : eight.map(s => [s, s])) {
          await column(from); const end = await column(to);
          await spot(k('loud'), 'Velocity');
          const a = await square(from, 1), b = await k('loud').boundingBox(), y = b.y + b.height / 2;
          await drag([a.x, y], [end + 8, y]);
        }
      }, '[data-k=loud]'],
      ['Give the roll a bright edge', () => tap([17, 18], 5), '[data-k=row4]'],
      ['Speed up the repeats', button('Add Dropify'), '[data-k=sec1]'],
      ['Count the gap', async () => {
        // (where the step before says that a transition is, and what the page then calls it)
        // (the lane of transitions is there from when the first one was put on)
        assert.match(await k('tn1').innerText(), /Dropify/);
        await button('Use both bars')();
      }, '[data-k=tn1]'],
      ['Add a backbeat', () => tap([5, 13, 21, 29], 3), '[data-k=row2]'],
      ['Choose a chord stab', sound('Rave chord stab', 'Keys'), replace],
      ['Place the stab', async () => { await different(); await tap([1], 57); }, only],
      ['Let the drop run', button('Extend to four bars'), '[data-k=sec2]'],
      ['Hear the difference', hear(3, 5)],
    ],
    return: [
      ['Start with E4', () => hold(1, 16, 64), notes],
      ['Bring in the cello', () => hold(9, 24, 57), notes],
      ['Hear both bars', hear()],
      ['Shorten the first part', shorter, '[data-k=grip0]'],
      ['Copy the duet', parts(2), add],
      ['Leave out the piano', async () => { await different(); await tap([2], 64); await press('Remove'); }, only],
      ['Listen for the return', hear(3, 5)],
      ['Try major and minor', async () => { await different(); await tap([13], 60); }, only],
      ['Hear the complete duet', hear(3, 5)],
    ],
    acid: [
      ['Set the tempo', tempo(124), bpm],
      ['Choose the drums', sound('Club kit', 'Drums'), replace],
      ['Four on the floor', () => tap(beats, 1), '[data-k=row0]'],
      ['Loop the beat', hear()],
      ['Add the backbeat', () => tap([5, 13], 3), '[data-k=row2]'],
      ['Add offbeat hats', () => tap([3, 7, 11, 15], 4), '[data-k=row3]'],
      ['Choose the bass', sound('Acid bass', 'Bass'), replace],
      ['Write a bass line', () => tap([1, 3, 8, 11, 16, 7, 4, 12, 14], s => ({ 4: 45, 7: 36, 12: 45, 14: 43, 16: 31 }[s] || low)), notes],
      ['Slide between pitches', async () => {
        await press('Transforms', k('notes:transforms')); await press('Slide', k('lane:glide')); await upUnder(12);
      }, '[data-k="notes:transforms"]'],
      ['Accent another beat', async () => { await press('Accent', k('lane:accent')); await upUnder(1); }, '[data-k="lane:accent"]'],
      ['Sweep the filter', async () => {
        const knob = page.locator('.draw .rg-strip i[data-song="tracks.1.patch.cut"]'); assert.match(await knob.getAttribute('aria-label'), /Cutoff/);
        await go(k('play')); await rest(600); await spot(knob, 'Cutoff'); // (the devices are drawn again as the song starts)
        const b = await knob.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        assert.match(says, /the Cutoff point/); await drag([x, y], [x - 80, y], HOLD); const n = await knob.boundingBox(); await drag([n.x + n.width / 2, n.y + n.height / 2], [n.x + 130, n.y + n.height / 2], HOLD);
      }, '.draw .rg-strip i[data-song="tracks.1.patch.cut"]'],
      ['Copy the first part', parts(1), add],
      ['Vary the bass ending', async () => { await different(); await tap([15], 40); }, '[data-k=different]'],
      ['Balance the mix', balance, '[data-k="mx.menu"]'],
      ['Listen across the change', hear(9)],
    ],
    rock: [
      ['Set the tempo', tempo(132), bpm],
      ['Choose the drums', sound('Room kit, model', 'Drums'), replace],
      ['Place the kicks', () => tap([1, 9, 11], 1), '[data-k=row0]'],
      ['Count the bar', hear()],
      ['Add the backbeat', () => tap([5, 13], 2), '[data-k=row1]'],
      ['Keep time with the hat', () => tap([1, 3, 5, 7, 9, 11, 13, 15], 4), '[data-k=row3]'],
      ['Choose the guitar', sound('Distortion guitar, model', 'Keys'), replace],
      ['A power chord', async () => { await hold(1, 4, 40); await hold(1, 4, 47); }, notes],
      ['Make it a riff', async () => { for (const [s, n] of [[9, 43], [9, 50], [11, 45], [11, 52]]) await tap([s], n); }, notes],
      ['Choose the bass', sound('Picked bass, model', 'Bass'), replace],
      ['A steady bass', () => tap([1, 3, 5, 7, 9, 11, 13, 15], s => s < 9 ? 28 : s === 9 ? 31 : 33), notes],
      ['Copy the full band', parts(1), add],
      ['Hold the guitar back', button('Clear them for me'), only],
      ['Balance the mix', balance, '[data-k="mx.menu"]'],
      ['Listen for the entrance', hear(9)],
    ],
    minuet: [
      ['Count in three', button('Set 3/4 time'), PHONE ? '[data-k=song]' : '[data-k=metre-menu]'],
      ['Set the tempo', tempo(96), bpm],
      ['Choose G major', async () => { await bar('key-menu', 'Key and scale…'); await choose('G'); await away(); }, PHONE ? '[data-k=song]' : '[data-k=key-menu]'],
      ['Choose the harpsichord', sound('Harpsichord, model', 'Keys', 'Harpsichord'), replace],
      ['Outline the G chord', () => tap([1, 5, 9], s => ({ 1: 67, 5: 71, 9: 74 }[s])), notes],
      ['Count through the gap', hear()],
      ['Finish the question', async () => { await tap([13, 17, 21, 25, 29, 33, 37], s => ({ 13: 74, 17: 72, 21: 69, 25: 67, 29: 71, 33: 67, 37: 66 }[s])); await hold(41, 48, 69); }, notes],
      ['Choose the cello', sound('Cello, model', 'Bass', 'Cello'), replace],
      ['Descend to D2', async () => { for (const [i, n] of [43, 42, 40, 38].entries()) await hold(12 * i + 1, 12 * i + (PHONE ? 10 : 12), n); }, notes],
      ['Choose the strings', sound('String quartet, model', 'Lead', 'String quartet'), replace],
      ['Hold a common note', async () => { for (const [i, n] of [62, 62, 59, 62].entries()) await hold(12 * i + 1, 12 * i + (PHONE ? 10 : 12), n); }, notes],
      ['Copy the phrase', parts(1), add],
      ['Answer on G', async () => {
        await different();
        for (const [s, a, b] of [[13, 74, 76], [17, 72, 74], [21, 69, 72], [25, 67, 74], [29, 71, 69], [33, 67, 66]]) await pull([s, a], [s, b]);
        for (const [s, n] of [[37, 66], [41, 69]]) { await tap([s], n); await press('Remove'); }
        await hold(37, 48, 67);
      }, only],
      ['End the bass on G', async () => { await different(); for (const [s, a, b] of [[14, 42, 40], [26, 40, 38], [38, 38, 43]]) await pull([s, a], [s, b]); }, only],
      ['Resolve C to B', async () => { await different(); for (const [s, a, b] of [[14, 62, 60], [26, 59, 60], [38, 62, 59]]) await pull([s, a], [s, b]); }, only],
      ['Compare the endings', hear(4)],
    ],
    mirror: [
      ['A new scene', () => press('Add'), 'button:text-is("Add")'],
      ['Choose a circle', async () => {
        const kind = k('vid.shelf'); assert.match(says, /Change Loops to Shapes/);
        await spot(kind, 'the kinds of picture'); await kind.selectOption('Shapes');
        await press('Circle', page.locator('[data-k^="vid.picCIRCLE"]'));
      }, '[data-k="vid.shelf"]'],
      ['Put it on the left', () => across(0.5, 0.25), '[data-k="vid.pad"]'],
      ['Copy the scene', () => press('Copy'), 'button:text-is("Copy")'],
      ['Reflect the movement', async () => { await press('Circle', page.locator('.vpick', { hasText: 'Circle' })); await across(0.25, 0.75); }, '.vpick:has-text("Circle")'],
      ['Choose a transition', async () => { await open('the menu beside Comes in by', page.locator('b:text-is("Comes in by") + button')); await go(page.locator('.pl-pop').getByText('Through black', { exact: true })); }, 'b:text-is("Comes in by") + button'],
      ['Time the change', async () => { await open('the first of your two scenes', k('vid.sc1')); await press('2', k('Scene length:2')); }, '[data-k="vid.sc1"]'],
    ],
  };
  /** a bar drawn up in the lane under the notes, below a step */
  async function upUnder(step) {
    // (on a phone the lane is under all that More has, and Show me goes there)
    if (PHONE) { await go(page.locator('.tcard [data-k=tshow]')); await rest(700); }
    const [x] = await at(step, low), b = await k('loud').boundingBox();
    await ringed('[data-k=loud]');
    await drag([x, b.y + b.height - 6], [x, b.y + 12]);
  }
  /** the ring is round the part of this that can be seen: a box that scrolls, and the edge of the page, cut the rest off */
  const ringed = async q => {
    if (PHONE && q === '[data-k=different]') q += ', [data-k=length]'; // (the menu it is in)
    const want = page.locator(q), near = () => want.evaluateAll(all => {
      const ring = document.querySelector('.tring').getBoundingClientRect(), sides = ['left', 'top', 'right', 'bottom'];
      return ring.width > 0 && all.some(el => {
        const r = el.getBoundingClientRect(), seen = { left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom) };
        if (!r.width) return false;
        for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
          if (getComputedStyle(e).overflow === 'visible') continue;
          const c = e.getBoundingClientRect();
          seen.left = Math.max(seen.left, c.left); seen.top = Math.max(seen.top, c.top); seen.right = Math.min(seen.right, c.right); seen.bottom = Math.min(seen.bottom, c.bottom);
        }
        return sides.every(k => Math.abs(ring[k] - seen[k]) < 9);
      });
    });
    for (let i = 0; i < 30; ++i) { if (await near()) return; await rest(100); }
    assert.fail('the ring is not round ' + q);
  };

  const DOORS = { drop: 'Make a big drop', return: 'Shape a song', acid: 'Make an acid house groove', minuet: 'Write a minuet', mirror: 'Make a music video' };
  async function start(id) {
    const context = await browser.newContext(PHONE ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
    page = await context.newPage();
    if (PHONE) glass = await context.newCDPSession(page);
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(id + ': ' + e.message));
    await page.addInitScript(() => localStorage.setItem('s88.tutorials.hideBasics', '1'));
    await page.goto(site);
    await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    // (rock has no door of its own on the first page: it is in the library, under Learn)
    if (DOORS[id]) await go(page.locator('.s88-start').getByText(DOORS[id], { exact: true }));
    else { if (PHONE) await go(page.locator('.start-switch').getByText('Compose')); await go(page.locator('.s88-start').getByText('Start from scratch', { exact: true })); await page.evaluate(i => S88Surface.page.g.enter('tut:' + i), id); }
  }
  async function walk(id) {
    if (id === 'bigger') await go(page.locator('.tcard [data-k=tbigger]')); else await start(id);
    for (const [i, [goal, act, ring]] of LESSONS[id].entries()) {
      const at = id + ' ' + (i + 1) + ', ' + goal;
      try {
        await page.locator('.tcard h3', { hasText: goal }).waitFor({ timeout: 15000 });
        says = await page.locator('.tcard .tbody > p.ask').first().innerText();
        await go(page.locator('.tcard [data-k=tshow]'));
        await rest(300);
        if (process.env.SHOTS) { await rest(900); await page.screenshot({ path: `${process.env.SHOTS}/${id}-${i + 1}${PHONE ? '-phone' : ''}.png` }); }
        if (ring) await ringed(ring);
        if (ring && !PHONE) await page.waitForFunction(() => {
          const a = document.querySelector('.tcard').getBoundingClientRect(), b = document.querySelector('.tring').getBoundingClientRect();
          return a.left >= b.right - 6 || b.left >= a.right - 6 || a.top >= b.bottom - 6 || b.top >= a.bottom - 6;
        }, null, { timeout: 3000 }).catch(() => assert.fail('the card lies over what the ring is round'));
        await act();
        // (what was made is heard before the next step comes by itself. That is waited for on the third step and the last; else Next is pressed)
        const own = i === 2 || i === LESSONS[id].length - 1;
        if (id==='drop'||id==='bigger') await go(page.locator('.tcard [data-k=tgo]'));
        else if (!own) { await page.waitForFunction(n => { const { at, won } = window.S88TutorialCard.now; return won || at > n; }, i, { timeout: 20000 }).catch(() => {}); if (await page.evaluate(n => window.S88TutorialCard.now.at === n && window.S88TutorialCard.now.won, i)) await go(page.locator('.tcard [data-k=tnext]')); }
        await page.waitForFunction(n => { const { at, phase } = window.S88TutorialCard.now; return at > n || phase === 'end'; }, i, { timeout: 60000 })
          .catch(async () => assert.fail('it did not see that it was done: ' + await page.locator('.tcard .tfar').innerText() + ' ' + await page.evaluate(() => { const { U, patAt } = S88Surface.page.g; return S88.song.tracks[U.t].patterns[patAt(U.k, U.t)].notes.map(n => n.s + 1 + ':' + n.n + '/' + n.l).join(' '); })));
      } catch (e) { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/failed-${id}${PHONE ? "-phone" : ""}.png` }); throw new Error(at + ': ' + e.message, { cause: e }); }
    }
    await page.getByText('That is the end', { exact: true }).waitFor();
    console.log('ok   ' + id);
  }
  return async ids => { for (const id of ids) { await walk(id); if (id !== 'drop') await page.close(); } };
}
try {
  // (the second drop goes on with the song of the first. Three at once, so that all seven take little more than a minute)
  const all = asked.length ? [asked.flatMap(id => id === 'bigger' && !asked.includes('drop') ? ['drop', id] : id)] : [['drop', 'bigger'], ['return', 'acid'], ['rock', 'minuet', 'mirror']];
  await Promise.all(all.map(ids => beginner()(ids)));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
