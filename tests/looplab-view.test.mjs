import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('each open invalidates all four cached ring generations',()=>{
  const page=readFileSync('plugins/Page.h','utf8');
  const open=page.split('if (cmd == "open") {')[1]?.split('return o;')[0];
  assert.match(open||'',/fill_n\(ringVersion,\s*4,\s*0u?\)/);
});

test('keyboard scrolling clears the whole sticky picture on portrait phones',()=>{
  const css=readFileSync('ui/kit/fx-face.css','utf8');
  const portrait=css.split('@container face (max-width:600px) and (min-height:640px) {')[1]?.split('\n}')[0];
  const pad=Number(/\.ff-body:has\(\.fs-loop\)\s*\{\s*scroll-padding-block-start:\s*max\((\d+)px/.exec(portrait||'')?.[1]);
  const min=Number(/\.lab-view:has\(\.fs-loop\)\s*\{\s*min-height:(\d+)px/.exec(css)?.[1]);
  for(const h of [640,667,844,975]) assert.ok(Math.max(pad,.32*h)>=Math.max(min,.32*h),String(h));
});
