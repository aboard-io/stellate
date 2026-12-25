import test from 'node:test';
import assert from 'node:assert/strict';
import words from '../ui/lib/l10n/index.js';
globalThis.window = globalThis;
globalThis.S88L10n = words;
await import('../ui/bad-translator-art.js');
await import('../ui/bad-translator.js');

const { face,layout,paper,person,stairs } = S88TranslatorArt;
const { describe,remark,version } = S88BadTranslator;
const cast = ['pell','moss','abbott','fitch','colin'];
const load = (s,n,more = {}) => ({ s,n,l:2,v:100,new:false,voices:[{ s,n,l:2,v:100 }],...more });
const player = (who,loads,left = []) => ({ who,loads,left });
const route = { len:32,span:16,seed:7,written:[load(0,60),load(16,67)],players:[
  player('pell',[load(0,60),load(16,62,{ new:true })]),
  player('moss',[load(4,60,{ new:true }),load(16,62)],[load(8,62)]),
] };

test('everybody is on the stage, in order, with room for a finger', () => {
  for (const [w,h] of [[378,646],[378,560],[768,690],[1264,686],[1900,1000],[820,300]])
    for (let n = 1; n <= 5; n++) {
      const a = layout(w,h,n), all = [...a.seats,...a.frames,a.written,a.speech,a.home];
      assert.equal(a.seats.length,n);
      for (const b of all) {
        assert(b.x >= -1 && b.y >= -1 && b.w > 0 && b.h > 0,JSON.stringify([w,h,n,b]));
        assert(b.x+b.w <= w+1 && b.y+b.h <= h+1,JSON.stringify([w,h,n,b]));
      }
      a.seats.forEach((s,i) => {
        assert(s.w >= 44 && s.h >= 44);
        if (i) assert(s.x > a.seats[i-1].x && s.y > a.seats[i-1].y);
      });
      const svg = stairs(w,h,a);
      assert.equal(svg,stairs(w,h,layout(w,h,n)));
      assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
    }
});

test('the words never run over a frame', () => {
  for (const [w,h] of [[378,646],[1264,686],[1900,1000]]) for (let n = 1; n <= 5; n++) {
    const { speech:s,frames,written } = layout(w,h,n);
    for (const f of [written,...frames])
      assert(s.x+s.w <= f.x || f.x+f.w <= s.x || s.y+s.h <= f.y || f.y+f.h <= s.y,`${w} ${n}`);
  }
});

test('one mark per note, blue when it is not what was heard, a hole when it is gone', () => {
  const box = { w:200,h:90 }, [,moss] = route.players;
  const svg = paper(moss.loads,moss.left,route,box);
  assert.equal(svg.match(/data-i=/g).length,2);
  assert.equal(svg.match(/fill="#2a55dc"/g).length,1);
  assert.equal(svg.match(/stroke-dasharray/g).length,1);
  const top = loads => +paper(loads,[],route,box).match(/<rect x="[^"]+" y="([^"]+)"/)[1];
  assert(top([load(0,67)]) < top([load(0,60)]));
  const flat = { ...route,written:[load(0,60)],players:[] };
  assert.doesNotMatch(paper(flat.written,[],flat,box),/NaN|Infinity/);
  for (const who of cast) for (const draw of [person,face])
    assert.doesNotMatch(draw(who),/NaN|undefined/);
});

test('nobody claims a mistake that they did not make', () => {
  assert.match(remark(route,0,0),/one/i);
  assert.match(remark(route,0,20),/jump/);
  assert.match(remark(route,1,4),/Sorry/);
  assert.match(remark(route,1,17),/miss it/);
  const none = { ...route,players:cast.map(who => player(who,route.written)) };
  assert.match(remark(none,0,0),/Exactly/);
  assert.match(remark(none,3,0),/always said/);
  const gap = { ...route,players:[player('moss',route.players[1].loads)] };
  assert.match(remark(gap,0,17),/all along/);
});

test('a short written account, however many notes there are', () => {
  const many = Array.from({ length:256 },(_,s) => load(s,60));
  const text = describe({ ...route,written:many },'LEAD','HOOK');
  assert.match(text,/256 notes.*Mr Moss ends with 2 notes/);
  assert(text.length < 200);
  assert.match(version(route.players[1]),/2 notes, 1 changed, 1 left out/);
  assert.match(describe(null),/pitched track/);
});
