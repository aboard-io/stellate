import assert from 'node:assert/strict';
import test from 'node:test';
import {receiver} from '../tools/jam_relay.mjs';

test('jam relay bounds frames and batches, and orders each peer session',()=>{
  let sent=0, rejected=false;
  const connect=()=>receiver(()=>sent++,()=>{rejected=true;},()=>assert.fail('unexpected close'));
  const receive=connect();
  /** @param {object} msg */
  function frame(msg){
    const data=Buffer.from(JSON.stringify({from:'a',t:'ops',ops:[{}],...msg}));
    const header=Buffer.from([129,254,0,0,1,2,3,4]);
    header.writeUInt16BE(data.length,2);
    return Buffer.concat([header,data.map((v,i)=>v^((i&3)+1))]);
  }
  receive(Buffer.concat([frame({seq:2}),frame({seq:1})]));
  receive(frame({seq:2,t:'snapshot',song:{}}));
  receive(frame({seq:3,ops:Array(1025).fill({})}));
  receive(frame({}));
  assert.equal(sent,1);
  receive(frame({seq:4}));
  assert.equal(sent,2);
  const huge=Buffer.alloc(10);
  huge.set([129,127]);
  huge.writeBigUInt64BE(1048577n,2);
  receive(huge.subarray(0,4));
  receive(huge.subarray(4));
  assert.equal(rejected,true);
  connect()(frame({seq:1}));
  assert.equal(sent,3);
});
