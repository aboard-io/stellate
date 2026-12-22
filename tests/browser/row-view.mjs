// The page's view is every row's (view=sound in the address), and a row's own is over it.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const home=studio('index.html'), browser=await chromium.launch();
try {
  const p=await browser.newPage({viewport:{width:1500,height:950}}); p.setDefaultTimeout(20000);
  const at=async h=>{ await p.goto('about:blank'); await p.goto(home+h); await p.waitForSelector('.raw-topbar, header'); await p.waitForFunction(()=>window.S88Routes&&location.hash.startsWith('#/')); await p.waitForTimeout(1500);
    return p.evaluate(()=>({hash:location.hash, html:document.body.innerHTML.length, text:document.body.innerText})); };
  const plain=await at('#/'), rows=await at('#/?view=sound'), ops=await at('#/?view=ops'), one=await at('#/?view=sound&rows=2.arrange');
  if (process.env.SHOT) await p.screenshot({path:process.env.SHOT});
  console.log(plain.html, rows.html, ops.html, one.html, [plain,rows,ops,one].map(x=>x.hash));
  assert.notEqual(rows.text, plain.text, 'view=sound changes the rows');
  assert.notEqual(ops.text, plain.text, 'view=ops changes the rows');
  assert.notEqual(ops.text, rows.text);
  console.log('ok   the page\'s view is every row\'s');
} finally { await browser.close(); }
