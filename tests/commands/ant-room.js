'use strict';
module.exports = (H, assert) => ({
  'ants: mounted room stays quiet and retires the plan on hide, undo or track loss'() {
    const { S88:M,S88Doc:doc,S88Ops:O,S88C:C } = window;
    require('../../ui/ant-farm-art.js');
    require('../../ui/ant-farm.js');
    const farm = window.S88AntFarm;
    const elements = {}, svg = {};
    let tick, prints = 0, plans = 0, step = 0;
    const h = (tag,attrs = {}) => {
      const el = {
        ...attrs,style:{},dataset:{},isConnected:true,firstChild:{},
        classList:{ toggle() {} },focus() {},setAttribute() {},
        set innerHTML(value) {
          prints++;
          for (const [,id] of value.matchAll(/id="([^"]+)"/g))
            svg[id] = { id,setAttribute() {} };
        },
        querySelectorAll() { return Object.values(svg); },
        get clientWidth() { throw Error('layout read'); },
        get clientHeight() { throw Error('layout read'); },
      };
      elements[attrs['data-k'] || attrs.role || attrs.class] = el;
      return el;
    };
    const app = S88App, original = app.ants.plan;
    const setup = {
      document:new EventTarget(), matchMedia:() => ({ matches:false }),
      requestAnimationFrame:f => { tick = f; },cancelAnimationFrame() {},
      S88Plain:{ h,icon:() => '',closeMenu() {} },
      ResizeObserver:class {
        constructor(f) { this.f = f; }
        observe() { this.f([{ contentRect:{ width:800,height:500 } }]); }
        disconnect() {}
      },
    };
    const saved = Object.fromEntries(Object.keys(setup).map(k => [k,window[k]]));
    const { playing,playStep } = app;
    try {
      Object.assign(window,setup);
      app.ants.plan = (...a) => { plans++; return original(...a); };
      app.playing = () => false;
      app.playStep = () => step;
      M.transport.mode = 'SONG';
      farm.mount({ replaceChildren() {} },{ selectedTrack:() => 3 });
      tick(0);
      assert(M.previewing());
      assert.equal(prints,1);
      assert.equal(elements['af-read'].id,'af-account');
      assert.match(elements.policy.firstChild.textContent,/^Policy:/);
      elements.original.onclick();
      tick(5);
      elements.original.onclick();
      tick(10);
      assert.equal(prints,1);
      assert.equal(plans,1);
      // The farm cannot keep its old plan or release another room's music.
      const hook = M.song.tracks[5].patterns[0];
      const depth = doc.history.length;
      app.mishear.listen(5,0,hook,app.mishear.pass(hook,M.song));
      elements.keep.onclick();
      tick(15);
      assert.equal(doc.history.length,depth);
      assert(M.previewing('mishear'));
      assert(elements.keep.disabled);
      elements.original.onclick();
      assert(M.previewing('ants'));
      const spoken = elements.status.textContent;
      assert(spoken);
      let walks = 0;
      svg['af-carrier'].setAttribute = () => walks++;
      for (step = 0; step < 64; step++) tick(3000+step*120);
      assert.equal(prints,2);
      assert(walks > 20);
      assert.equal(elements.status.textContent,spoken);
      document.hidden = true;
      document.dispatchEvent(new Event('visibilitychange'));
      assert(!M.previewing());
      document.hidden = false;
      tick(12000);
      assert(!M.previewing());
      elements.original.onclick();
      assert(M.previewing());
      doc.load(M.song);
      tick(12010);
      assert(!M.previewing());
      elements.original.onclick();
      elements.keep.onclick();
      doc.dispatch([O.set(['key'],5)],{ history:false });
      tick(12020);
      assert(!M.previewing());
      doc.undo();
      tick(12030);
      C.exec('ants.plan',{});
      tick(12040);
      assert(!M.previewing());
      elements.original.onclick();
      assert(M.previewing());
      for (let i=M.song.tracks.length-1; i>=0; i--)
        if (i !== 5) assert(doc.dispatch(S88Edits.removeTrack(M.song,i)));
      tick(12045);
      assert(!M.previewing());
      const song = H.clone(M.song);
      elements.original.onclick();
      doc.load(song);
      tick(12050);
      assert(!M.previewing());
    } finally {
      farm.stop();
      M.transport.mode = 'PATTERN';
      app.ants.plan = original;
      Object.assign(app,{ playing,playStep });
      Object.assign(window,saved);
    }
  },
});
