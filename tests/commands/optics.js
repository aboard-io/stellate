'use strict';
// Cameras on the Table: what they are pointed at, what moves the dials, and the film (ui/os/app/optics.js, docs/ROOM-PLAN.md)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Tabletop: T } = window;
  const run = (/** @type {string} */ id, a = {}) => C.exec(id, a), now = () => A.tabletop(), song = () => JSON.stringify(M.song), valid = () => assert.deepEqual(window.S88Schema.validate(M.song), []);
  const set = (/** @type {string[]} */ ...kinds) => { run('room.use', { t: 1, preset: 'drums' }); return kinds.map(kind => { run('room.add', { kind }); return now().things.at(-1).slot; }); };
  const real = (/** @type {number} */ slot, /** @type {string} */ key) => { const t = T.at(now(), slot); return T.meant(T.dial(T.kind(t.kind), key), T.value(t, key)); };
  return {
    async 'optics: the six crane starts and all their joints open from SPL'() {
      const ids=['once','rose','fall','piano','against','pendulum'];
      for(const id of ids) {
        const r=await window.S88Spl.run('room.use track=0 preset="crane-'+id+'"',A.splHost);
        assert(r.ok,r.error?.message);
        const s=now(), trains=T.trains(s);
        const cams=s.things.filter((/** @type {{kind:string}} */ t)=>t.kind==='camera');
        assert.equal(cams.length,id==='against'?2:1,id);
        for(const t of cams) assert(trains[t.slot].belt && !trains[t.slot].jam,id);
        valid();
      }
      const r=await window.S88Spl.run('room.set slot=7 key="ELBOWRATE" value=65\nroom.gesture slot=7 key="ROLL" list=[0,25,1,75]',A.splHost);
      assert(r.ok,r.error?.message); assert.equal(real(7,'ELBOWRATE'),3);
      assert.equal(now().gestures[0][1],'ROLL');
    },
    'optics: a single source edit connects a monitor and undoes'() {
      const [cam,slot]=set('camera','monitor'), was=song();
      run('videosynth.source',{slot,key:'clip',value:'camera:'+cam});
      assert.equal(T.at(now(),slot).video.clip,'camera:'+cam); valid();
      doc.undo(); assert.equal(song(),was);
    },
    'optics: a camera is pointed at a thing by its name, one undo, and straight on again'() {
      const [cam] = set('camera'), drum = now().things.find(t => !/camera|spring/.test(t.kind)).slot, was = song();
      run('optics.aim', { slot: cam, at: T.called(now(), T.at(now(), drum)) }); assert.equal(real(cam, 'AIM'), drum + 1); valid();
      doc.undo(); assert.equal(song(), was); doc.redo(); run('optics.aim', { slot: cam }); assert.equal(real(cam, 'AIM'), 0);
      for (const t of now().things) if (t.slot !== cam) { run('optics.aim', { slot: cam, at: t.slot }); assert.equal(real(cam, 'AIM'), t.slot + 1); }
    },
    'optics: what cannot be done says why'() {
      const [cam] = set('camera'), drum = now().things.find(t => !/camera|spring/.test(t.kind)).slot;
      for (const [id, a] of [['aim', { slot: drum, at: cam }], ['aim', { slot: cam, at: cam }], ['aim', { slot: cam, at: 'Trumpet' }], ['sway', { slot: cam, key: 'NONE', lfo: 1, amount: 3 }], ['sway', { slot: cam, key: 'HIGH', lfo: 9, amount: 3 }], ['film', { slot: drum }], ['film', { slot: cam, i: 999 }]]) {
        assert(!C.can('optics.' + id, a), id + JSON.stringify(a)); assert(C.whyNot('optics.' + id, a).length > 5);
      }
    },
    'optics: an LFO moves a dial, is changed, and is taken off'() {
      const [cam] = set('camera'), was = song();
      run('optics.sway', { slot: cam, key: 'HIGH', lfo: 1, amount: 20 }); valid(); run('optics.sway', { slot: cam, key: 'HIGH', lfo: 1, amount: 30 });
      assert.deepEqual(JSON.parse(JSON.stringify(M.song.optics.sways)), [[cam, 'HIGH', 1, 30]]); run('optics.sway', { slot: cam, key: 'HIGH', lfo: 1, amount: 0 }); assert.equal(M.song.optics.sways.length, 0);
      doc.undo(); doc.undo(); doc.undo(); assert.equal(song(), was);
    },
    'optics: a camera goes on the film, and another cuts to it'() {
      const [a, b] = set('camera', 'camera'), clips = () => A.film.shotAt(M.song, 0).objects.filter(o => /^camera:/.test(o.clip || '')).map(o => [o.clip, o.at || 0, o.len || 0]).sort((x, y) => x[1] - y[1]);
      run('optics.film', { slot: a, i: 0 }); assert.deepEqual(clips(), [['camera:' + a, 0, 0]]); valid(); const was = song();
      run('optics.film', { slot: b, i: 0, at: 4 }); assert.deepEqual(clips(), [['camera:' + a, 0, 4], ['camera:' + b, 4, 0]]); valid(); doc.undo(); assert.equal(song(), was); doc.redo();
      run('optics.film', { slot: a, i: 0, at: 6 }); assert.deepEqual(clips().map(q => q.slice(1)), [[0, 4], [4, 2], [6, 0]]);
      run('optics.film', { slot: b, i: 0, at: 0 }); assert.deepEqual(clips()[0], ['camera:' + b, 0, 4], 'the first of it is taken over, up to its own cut');
    },
    'optics: a camera looks into a kaleidoscope, and into nothing else'() {
      const [cam, tube] = set('camera', 'kaleidoscope'), drum = now().things.find(t => !/camera|spring|kalei/.test(t.kind)).slot; assert(!C.can('optics.aim', { slot: cam, at: drum, through: true }));
      run('optics.aim', { slot: cam, at: tube, through: true }); assert.equal(real(cam, 'THROUGH'), 1); valid(); run('optics.aim', { slot: cam, at: tube }); assert.equal(real(cam, 'THROUGH'), 0);
    },
  };
};
