// A song with another maker's plug-ins, opened where none can play: the tracks are marked, and it is said once it is open.
import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';

const browser=await chromium.launch();
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(site);
  await page.waitForFunction(()=>window.S88Surface?.page?.g&&window.S88Plugins);
  await page.evaluate(async()=>{ await S88.ready; const s=JSON.parse(S88.songJSON());
    s.tracks[0].extPlugins=[{slot:0,pluginId:'x',name:'Big Synth',format:'VST3',isInstrument:1},{slot:1,pluginId:'y',name:'Wide',format:'AU'}];
    s.tracks[1].extPlugins=[{slot:0,pluginId:'z',name:'Off',format:'VST3',bypass:1}]; S88Surface.page.g.openSong(s,'AWAY'); });
  await page.getByText(/Not playing: Big Synth .*Wide .*They stay in the song/).waitFor({timeout:8000});
  const marks=()=>page.evaluate(()=>[0,1].map(t=>S88Plugins.mark(S88.song.tracks[t],t)));
  assert.deepEqual(await marks(),["Big Synth and 1 more aren't here",'']);
  await page.getByText("Big Synth and 1 more aren't here").first().waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>S88Schema.validate(S88.song).length),0);
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
