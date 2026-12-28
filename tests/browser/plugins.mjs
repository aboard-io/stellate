// Other makers' plug-ins as the Mac app shows them, with an app that is made up here: in the library beside ours, on a track as
// a module like any effect, a knob learned from a touch in its window, every setting with a search, and a frozen track that says so.
import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';

const browser=await chromium.launch(), shots=process.env.SHOTS;
try {
  const page=await browser.newPage({viewport:{width:1400,height:900}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/\/bridge\.js/,async r=>{ const got=await r.fetch(), body=await got.text();
    assert.match(body,/M\.hosting = false;/,'hosting is off until somebody turns it on'); await r.fulfill({response:got,body:body.replace('M.hosting = false;','M.hosting = true;')}); });
  await page.goto(home('#t1.sound'));
  await page.waitForFunction(()=>window.S88Surface?.page?.g?.browse&&window.S88Plugins);
  // ---- the app, as far as the page sees it: two plug-ins, and one that does what it is told
  await page.evaluate(async()=>{ await S88.ready; const M=S88, H=M.host, app=window.app={opened:[]};
    const list=[{id:7,name:'Cutoff',value:.25,text:'440 Hz',def:.5,steps:0,automatable:true},...Array.from({length:200},(_,i)=>({id:100+i,name:'Setting '+(i+1),value:.5,text:'50',unit:'%',def:.5,steps:0,automatable:true}))];
    M.plugin=true;
    // (Big Synth was opened before; of the others only the files are known)
    const wide={key:'/w.component',name:'Wide',vendor:'Zed',formats:['AU'],isInstrument:0}, bad={key:'/bad.vst3',name:'BAD ONE',vendor:'Zed',formats:['VST3']};
    H.list=[{key:'/big.vst3',opened:1,used:9,pluginId:'big',name:'Big Synth',vendor:'Acme',format:'VST3',formats:['VST3','AU'],isInstrument:1},wide,bad];
    H.choose=async key=>{ app.chosen=(app.chosen||[]).concat(key); if(app.no) return {plugins:null,why:''}; const x=H.list.find(x=>x.key===key); if(x===bad){ Object.assign(bad,{reason:'It crashed'}); return {plugins:null,why:'It crashed'}; }
      if(x===wide) Object.assign(wide,{opened:1,pluginId:'wide',format:'AU'}); return {plugins:[x],why:''}; };
    H.params=async()=>structuredClone(list); H.param=async(s,id)=>Object.assign(list.find(x=>x.id===id),{text:'51'});
    H.openEditor=async(s,title)=>{ app.opened.push(title); app.say(s,{state:'Live',window:1}); return {ok:true}; };
    H.closeEditor=async s=>app.say(s,{state:'Live'});
    app.say=(slotId,x)=>{ H.health[slotId]={slotId,...x}; H.onNews({slots:[H.health[slotId]]}); };
    dispatchEvent(new Event('s88plugins')); });
  const g=f=>page.evaluate(f), shot=async n=>shots&&page.screenshot({path:shots+'/'+n+'.png'});
  // ---- the library has them on a shelf of their own, by maker
  const shelf=await g(async()=>{ const b=S88Surface.page.g.browse; await b.ready(); await b.again(); return b.shelves.find(s=>s.id==='plugins').families.map(f=>f.name+': '+f.items.map(e=>e.name+' ('+e.says+')').join('; ')).sort(); });
  assert.deepEqual(shelf,['Acme: Big Synth (VST3, AU)','Others: Look for new plug-ins ()','Zed: Wide (AU); BAD ONE (VST3)']);
  assert.equal(await g(()=>S88Surface.page.g.browse.search('acme')[0].name),'Big Synth');
  const use=id=>page.evaluate(async id=>{ const b=S88Surface.page.g.browse; return b.use(b.get(id),1); },id);
  await use('plugin:/big.vst3'); await g(()=>{ app.no=1; }); assert.equal(await use('plugin:/w.component'),false); // (somebody said no: it stays off the track)
  assert.deepEqual(await g(()=>S88.song.tracks[1].extPlugins.map(p=>p.name)),['Big Synth']); await g(()=>{ app.no=0; });
  await use('plugin:/w.component'); assert.equal(await use('plugin:/bad.vst3'),false); await page.getByText("It didn't open: It crashed").first().waitFor();
  assert.deepEqual(await g(()=>app.chosen),['/big.vst3','/w.component','/w.component','/bad.vst3']);
  assert.deepEqual(await g(()=>S88.song.tracks[1].extPlugins.map(p=>p.name+p.slot)),['Big Synth0','Wide1']);
  // ---- an instrument where the sound is, an effect among the effects
  await g(()=>{ location.hash='#t1.sound'; }); const synth=page.locator('[data-card="plugint1.p0"]');
  await synth.getByText('Opening…').waitFor(); await g(()=>app.say('t1.p0',{state:'Live'}));
  await synth.getByRole('button',{name:'Add a knob'}).click();
  await synth.getByText('Touch a control in its window…').waitFor(); assert.match(await g(()=>app.opened[0]),/^Big Synth/);
  await g(()=>S88.host.onNews({windows:[{slotId:'t1.p0',what:'moved',id:7,value:.75,text:'1.2 kHz'}]}));
  await synth.getByRole('slider',{name:'Cutoff'}).waitFor();
  assert.deepEqual(await g(()=>{ const p=S88.song.tracks[1].extPlugins[0]; return [p.macroMap[0].paramId,p.macros[0]]; }),[7,.75]);
  await shot('plugin-front');
  // ---- every setting it has, by name
  await synth.locator('.g-more').click(); await synth.getByText('60 of 201. Search to find the others.').waitFor();
  await synth.getByRole('searchbox').fill('setting 143'); await page.waitForFunction(()=>document.querySelectorAll('.plug-row').length===1);
  await synth.locator('.plug-row').getByRole('slider').press('ArrowRight'); await synth.locator('.plug-row output').getByText('51 %').waitFor();
  assert.equal(await g(()=>S88.song.tracks[1].extPlugins[0].params[0].id),242); await shot('plugin-settings');
  // ---- a key from its window; a crash; an effect; frozen
  await g(()=>S88.host.onNews({windows:[{slotId:'t1.p0',what:'key',text:'undo'}]}));
  assert.deepEqual(await g(()=>S88.song.tracks[1].extPlugins[0].params),[]);
  await g(()=>app.say('t1.p0',{state:'Crashed',error:'Segmentation fault'}));
  await synth.getByText(/It crashed, so it is silent/).waitFor(); await synth.getByRole('button',{name:'Open it again'}).waitFor();
  // (one that is on this Mac and would not open is not said to be away from it; one that plays and could not be kept says so)
  await g(()=>app.say('t1.p0',{state:'Asked'})); await synth.getByText(/waiting for your answer/).waitFor();
  await g(()=>app.say('t1.p0',{state:'Refused'})); await synth.getByRole('button',{name:'Ask me again'}).waitFor();
  await g(()=>app.say('t1.p0',{state:'Missing',error:'no licence'})); await synth.getByText(/It didn't open, so it is silent.*no licence/).waitFor(); await synth.getByRole('button',{name:'Open it again'}).waitFor();
  await g(()=>app.say('t1.p0',{state:'Live',error:'it did not say what it is set to'})); await synth.getByText('it did not say what it is set to').waitFor(); await synth.getByRole('button',{name:'Add a knob'}).waitFor();
  await g(()=>{ location.hash='#t1.effects'; }); const wide=page.locator('[data-card="plugint1.p1"]');
  await wide.waitFor(); await g(()=>{ S88.host.list=S88.host.list.filter(p=>p.pluginId!=='wide'); app.say('t1.p1',{state:'Missing'}); }); await wide.getByText("It isn't on this Mac").waitFor(); await wide.scrollIntoViewIfNeeded(); await shot('plugin-effect');
  await g(()=>S88Doc.dispatch([S88Ops.set(['tracks',1,'freeze'],{media:3})])); await wide.getByText('The track is frozen').waitFor();
  // ---- the way from the menu of effects to their shelf
  await g(()=>S88Doc.dispatch([S88Ops.set(['tracks',1,'freeze'],undefined)])); await page.locator('[data-k=addfx]').first().click(); await page.getByText('Add a plug-in').click();
  await page.locator('.finder').getByText('Used lately').waitFor(); await page.locator('.finder').getByText('Zed',{exact:true}).click(); await page.locator('.finder').getByText('BAD ONE',{exact:true}).waitFor(); // (their names are theirs)
  await g(()=>S88App.nav.close?.());
  await g(()=>S88Doc.dispatch([S88Ops.set(['tracks',1,'freeze'],{media:3})]));
  // ---- the same song in a browser, on a phone
  await g(()=>{ S88.plugin=false; }); await page.setViewportSize({width:390,height:844}); await g(()=>S88Surface.page.g.paint());
  await wide.getByText('Here you hear the frozen take').waitFor(); await wide.scrollIntoViewIfNeeded(); await shot('plugin-phone');
  assert.ok(await g(()=>document.documentElement.scrollWidth<=innerWidth),'nothing goes off the side');
  await g(()=>S88Doc.dispatch([S88Ops.set(['tracks',1,'freeze'],undefined)])); await wide.getByText(/It doesn't play here/).waitFor();
  assert.equal(await g(()=>S88Schema.validate(S88.song).length),0);
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
