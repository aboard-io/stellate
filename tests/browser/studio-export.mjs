// EXPORT in the Studio: the dialog makes a file while the page goes on, the zip holds what was asked for, the address
// opens it, and the REPL's word does the same.
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {execFileSync, spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch(), dir=mkdtempSync(join(tmpdir(),'s88export-'));
const wavOf=b=>({ok:b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WAVE', rate:b.readUInt32LE(24), bits:b.readUInt16LE(34), size:b.length});
try {
  const page=await browser.newPage({viewport:{width:1280,height:860},acceptDownloads:true}), errors=[];
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(studio('#/?over=export'));
  await page.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:90000});
  const sheet=page.locator('.export-sheet');
  await sheet.waitFor();
  assert.match(page.url(),/over=export/,'the dialog has an address');
  await page.evaluate(()=>S88Web.banks());
  await sheet.getByLabel('Bars',{exact:false}).first().selectOption('bars');
  await sheet.getByLabel('From',{exact:true}).fill('2'); await sheet.getByLabel('To',{exact:true}).fill('3');
  await sheet.getByLabel('Tail').selectOption('0');
  await sheet.getByLabel('Bits').selectOption('16'); await sheet.getByLabel('Rate').selectOption('44100');
  if (process.env.SHOT) await page.screenshot({path:process.env.SHOT});
  const file=async go=>{ const [d]=await Promise.all([page.waitForEvent('download',{timeout:150000}),go()]), p=join(dir,d.suggestedFilename()); await d.saveAs(p); return {name:d.suggestedFilename(),p,b:readFileSync(p)}; };
  const go=()=>sheet.locator('[data-go]').click();
  // the mix alone: a WAV
  const mix=await file(go), secs=await page.evaluate(()=>{ const m=S88.tempoMap(S88.song); return m?m.at(48)-m.at(16):32*15/S88.song.bpm; }), w=wavOf(mix.b);
  assert.ok(w.ok&&w.rate===44100&&w.bits===16&&w.size===44+Math.round(secs*44100)*4,'two bars at 44.1 kHz, 16 bits: '+JSON.stringify(w)+' for '+secs+' s');
  let loud=0; for (let i=44;i<w.size-1;i+=2) loud=Math.max(loud,Math.abs(mix.b.readInt16LE(i)));
  assert.ok(loud>1000,'there is music in it ('+loud+')');
  await page.waitForFunction(()=>/made in/.test(document.querySelector('.export-sheet output').textContent));
  // stems and MIDI too: a zip
  await sheet.getByLabel('Stems').check(); await sheet.getByLabel('MIDI').selectOption('played');
  const zip=await file(go), n=await page.evaluate(()=>S88.song.tracks.length);
  assert.match(zip.name,/\.zip$/);
  if (!spawnSync('unzip',['-v']).error) { execFileSync('unzip',['-tq',zip.p]); const l=execFileSync('unzip',['-Z1',zip.p],{encoding:'utf8'}).trim().split('\n');
    assert.ok(l.some(x=>/\.mid$/.test(x))&&l.some(x=>/Stems\/Mix before the master\.wav$/.test(x))&&l.filter(x=>/Stems\/\d\d /.test(x)).length>0&&n>0,l.join(', ')); }
  // stopped: no file, and it says so
  await sheet.getByLabel('Bars',{exact:false}).first().selectOption('song'); await go();
  await page.waitForFunction(()=>/%/.test(document.querySelector('.export-sheet output').textContent),null,{timeout:60000}); await go();
  await page.waitForFunction(()=>/stopped/.test(document.querySelector('.export-sheet output').textContent),null,{timeout:60000});
  await page.keyboard.press('Escape'); await sheet.waitFor({state:'detached'});
  await page.waitForFunction(()=>!/over=export/.test(location.hash));
  // the menu's action, and the words
  await page.evaluate(()=>{ location.hash='#/?over=export'; }); await sheet.waitFor(); await sheet.locator('[data-close]').click();
  assert.deepEqual(await page.evaluate(()=>{ const c=S88ExportPage.command('stems midi written 32f 96 bars 1-2 tail 3'.split(' ')); return [c.o,!!S88ExportPage.command(['wibble']).error]; }),
    [{mix:false,stems:true,midi:'written',format:'32f',rate:96000,range:'bars',from:1,to:2,tail:3},true]);
  const mid=await file(()=>page.evaluate(()=>S88ExportPage.run(S88ExportPage.command(['midi','written']).o).then(()=>{})));
  assert.ok(/\.mid$/.test(mid.name)&&mid.b.toString('latin1',0,4)==='MThd'&&mid.b.length>200,mid.name);
  assert.deepEqual(errors,[]);
  console.log('studio-export: ok, '+mix.name+', '+zip.name+' '+zip.b.length+' bytes');
} finally { await browser.close(); rmSync(dir,{recursive:true,force:true}); }
