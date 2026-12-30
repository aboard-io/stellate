// Each rule for a page finds what it is for, and nothing on a page that is well.   node test/page.browser.js   (it wants playwright)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
/** what is used of playwright
 * @typedef {{ setContent(html: string): Promise<void>, addScriptTag(o: { type: string, content: string }): Promise<unknown>, evaluate(code: string): Promise<unknown> }} Page
 * @typedef {{ newPage(o: { viewport: { width: number, height: number } }): Promise<Page>, close(): Promise<void> }} Browser */
const { chromium } = /** @type {{ chromium: { launch(): Promise<Browser> } }} */ (createRequire(import.meta.url)('playwright'));

const code = fs.readFileSync(new URL('../page.js', import.meta.url), 'utf8').replace(/^export .*$/m, 'window.look = look;');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 600 } });
/** @param {string} body @param {string} [then] */
const ask = async (body, then = '') => { await p.setContent('<!doctype html><title>t</title><style>body{margin:0}button{width:60px;height:44px}</style>' + body); await p.addScriptTag({ type: 'module', content: code }); return p.evaluate(`${then}; look({ least: 44 }).map(f => f.rule)`); };
const WELL = '<button id=a>Go</button><button aria-label="Close"></button><label>Name <input style="height:44px"></label><p>A <a href="#">link</a></p><dialog id=d aria-label=D><button id=in>In</button></dialog><dialog id=e aria-label=E></dialog>';
for (const [why, body, then, want] of /** @type {[why: string, body: string, then: string, want: string[]][]} */ ([
  ['well', WELL, 'a.focus()', []], ['well, with a dialog', WELL, 'd.showModal()', []], ['hidden is not looked at', WELL + '<button hidden></button><div inert><button></button></div><button style="opacity:0"></button>', '', []],
  ['the focus is in what is away', '<div aria-hidden=true><button id=a>Go</button></div>', 'a.focus()', ['focus']], ['two dialogs', WELL, 'd.showModal(); e.showModal()', ['modal']],
  ['too wide', WELL + '<div style="width:500px">x</div>', '', ['wide']], ['no name', WELL + '<button></button>', '', ['named']], ['in a shadow root', '<div id=h></div>', 'h.attachShadow({ mode: "open" }).innerHTML = "<button style=height:50px;width:50px></button>"', ['named']], ['too small', WELL + '<button style="height:20px">x</button>', '', ['small']],
])) assert.deepEqual(await ask(body, then), want, why);
await b.close(); console.log('ok');
