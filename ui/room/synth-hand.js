// A HAND AT A SYNTH IN THE ROOM (docs/ROOM-SYNTHS.md). ui/table/page.js asks here first, as it asks the hand at a piano.
//   a knob, a slider    drawn up or down (a slider the way it lies): track.knob, one step to undo for one gesture, as on the rack's page
//   a switch, a choice  a tap
//   a key               played while it is held, the harder the nearer to its edge; a finger that slides goes from key to key
//   anything else       a button, a step, a program, a wheel, a light on a display: the page's own hand has it (ui/room/synth-live.js)
// Only when it is near enough for a finger to mean one of them; further off the synth is one thing, to be carried. Defines window.S88RoomHand.
(function (/** @type {any} */ root) {
'use strict';
const LONG = 170, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); // px from one end of a knob to the other
const reading = p => p.read ? Number(p.read()) || 0 : p.live ?? p.value;
function shown(p,v = reading(p)) {
  const places = Math.abs(v) < 10 ? 100 : 10;
  if (p.round) return '';
  return p.format?.(v) || p.names?.[Math.round(v-p.min)] ||
    String(Math.round(v*places)/places)+(p.unit ? ' '+p.unit : '');
}
// Distance to the edge first. Break ties inside overlapping targets by
// proximity to their centers. A display has the gutter of one key.
function score(dx, dy, w, h, px, touch, gutter = w) {
  const finger = touch ? (22 + 1e-6)/px : 0;
  const outside = Math.hypot(Math.max(0, Math.abs(dx)-w), Math.max(0, Math.abs(dy)-h));
  const center = .0001*Math.hypot(dx, dy);
  if (!outside) return center;
  const inSquare = Math.abs(dx) <= Math.max(w, finger) && Math.abs(dy) <= Math.max(h, finger);
  if (inSquare) return .01 + center;
  if (outside > Math.max(gutter, (touch ? 22 : 4)/px)) return Infinity;
  return outside + center;
}

// The two renderers register their plates when drawn. Both the page and
// the finger use this pick, including the distance at which a tap zooms.
function panelAt(table, stand, room, xy, touch) {
  let best = null;
  for (const t of table?.things || []) {
    const synth = root.S88RoomSynth?.laid?.get(t.slot);
    const desk = root.S88RoomDesk?.entryOf(t,room);
    const body = synth?.kind === t.kind ? synth : desk?.kind === t.kind ? desk : null;
    if (!body) continue;
    const line = stand.line(t.slot, ...xy);
    const unit = room.state.unit;
    const q = body === synth ? root.S88RoomSynth.under(t.slot,line,touch,unit,room.state.w)
      : root.S88RoomDesk.under(t,line,touch,unit,false,room);
    if (!q) continue;
    const distance = q.far * (body.fit || 1);
    if (!best || distance < best.distance) best = { t, q, distance };
  }
  return best;
}
function make(o) {
  const { S88C: C, S88App:A, S88Tabletop: T, S88RoomSynth: Y, S88RoomLive: L } = root, { stand, room, run } = o, M = root.S88, hands = new Map(); let count = 0, pressed = [0, -1, ''];
  const trackOf = slot => T.stands.at(M.song, slot)[0];
  const under = (xy,touch) => panelAt(o.table(),stand,room,xy,touch);
  /** is something else before it, a microphone or another instrument? */
  const hidden = (xy, slot, d) => { const got = room.pick(xy[0], xy[1], 3); if (!got || got.id === 'g' + slot) return false; if (got.id[0] === 'm') return true; if (got.id[0] !== 'g') return false; const k = +got.id.slice(1), e = stand.eye(k); return !!e && Math.hypot(...e) < d && stand.sees(k, xy[0], xy[1]); };
  const say = (xy,p,v) => o.says(xy, p.wing && p.perform ? p.label : p.label+' '+shown(p,v));
  const strike = (g, n, how) => { const t = trackOf(g.slot); if (t == null) return; quiet(g); const live = !!M.transport?.rec; if (M.start) M.start(); M[live ? 'liveNoteOn' : 'noteOn'](t, n, how); g.note = { t, n, live }; Y.finger(g.slot, n, true); };
  const quiet = g => { const n = g.note; if (n) M[n.live ? 'liveNoteOff' : 'noteOff'](n.t, n.n); if (n) Y.finger(g.slot, n.n, false); g.note = null; };
  const hard = q => Math.round(clamp(48 + 74 * q.deep, 30, 122));
  const put = (g, v) => {
    const p = g.p;
    v = clamp(v, p.min, p.max);
    if (p.command && p.step && v !== p.def) v = +(Math.round(v / p.step) * p.step).toFixed(5);
    else if (p.names || p.step && p.step >= 1) v = Math.round(v);
    if (p.choices) v = p.choices.reduce((a,b) => Math.abs(b-v) < Math.abs(a-v) ? b : a);
    if (p.wing && p.perform) { p.perform(run,g.id,g.event); return; }
    if (v === g.value || p.action && g.value && !p.after) return;
    if (p.reason) { o.say?.(p.reason); return; }
    if (p.perform) { p.perform(run,g.id); return; }
    if (p.open) { p.open(); return; }
    if (p.command==='optics.set' && (A.auto.state.rec || M.transport?.rec) && A.playing()) {
      const key=p.args.key;
      C.exec('auto.point',{target:{track:root.S88VideoPatch.table(M.song),param:'vid.glitch.'+key.toLowerCase(),
        label:root.S88L10n.t('hud-glitch-key',{key})},val:v/p.max},{label:'RECORD AUTOMATION',merge:'auto.rec:'+key});
    } else if (p.bank != null) {
      (p.banks || root.S88RoomSeq.banks).set(g.slot,p.bank);
      stand.goNear(g.slot,true);
    } else if (p.edit) {
      const [id,args] = p.edit(v);
      if (run(id,args,g.id,p.at)===false) return;
    } else if (p.command === 'io.track.arm') {
      (root.parent || root).S88DawTracks.arm(p.args.t,!!v,(id,args) => run(id,args,g.id));
    } else if (p.command) {
      const args = g.tap ? p.args : { ...p.args, value:v };
      if (run(p.command,args,g.id,p.at) === false) return;
    } else run('track.knob', { t:trackOf(g.slot), key:p.key, value:v }, g.id);
    p.after?.();
    g.value = p.action ? 1 : v;
  };
  // Hold a step, then slide left or right to choose a field. The edit
  // commits on release, so crossing a detent leaves no intermediate edits.
  function detail(g,xy) {
    const p=g.p, n=p.n, dx=xy[0]-g.from[0], dy=g.from[1]-xy[1];
    const {pad,s}=p;
    let name, v, cmd;
    if (dx < -22) {
      name='chance'; v=clamp(Math.round(n.p+dy),0,100);
      cmd=p.grid ? ['drum.step',{pad,s,p:v}] : p.editNote('p',v);
    } else if (p.grid && dx>22) {
      name='tune'; v=clamp(A.drumSteps.tuneOf(M.song.tracks[p.at.track].patterns[p.at.pattern],pad,s)+Math.round(dy/5),-24,24);
      cmd=['drum.tune',{pad,s,semis:v}];
    } else if (p.grid) {
      name='roll'; v=clamp(Math.abs(dy)>6 ? n.r+Math.round(dy/12) : n.r%8+1,1,8);
      cmd=['drum.step',{pad,s,r:v}];
    } else {
      name=dx>22 ? 'slide':'accent';
      const field=dx>22 ? 'g':'a';
      v=+!n[field]; cmd=p.editNote(field,v);
    }
    /** @type {Record<string, string>} */
    const SEQ_HAND = { chance: 'seq-chance', tune: 'seq-tune', roll: 'seq-roll', slide: 'seq-slide', accent: 'seq-accent' };
    const hk = Object.hasOwn(SEQ_HAND, name) ? SEQ_HAND[name] : '';
    o.says(xy,(hk ? root.S88L10n.t(hk) : name)+' '+v);
    return cmd;
  }
  return {
    /** @param {TableVec2} xy */
    hitAt: (xy, touch = false) => under(xy, touch),
    /**
     * @param {{ kind?: string, min: number, max: number, def: number, step?: number, choices?: number[], args?: { slot?: number } }} p
     * @param {number} delta
     * @param {TableVec2} xy
     * @param {string} [mergeId]
     */
    adjust(p,delta,xy,mergeId) {
      const value = reading(p), tap = p.kind === 'switch';
      const g = { p,tap,value,slot:p.args?.slot,id:mergeId || ('key'+(++count)) };
      let next = value ? p.min : p.max;
      if (!tap) {
        const step = p.step || 1;
        next = !delta ? p.def : delta === 100 ? p.max : delta === -100 ? p.min :
          p.choices ? (p.choices[clamp(p.choices.indexOf(value)+Math.sign(delta),0,p.choices.length-1)] ?? value) :
          value + (Math.abs(delta) === 1 ? step*delta : Math.sign(delta)*Math.max(step,(p.max-p.min)*Math.abs(delta)/100));
      }
      put(g,next);
      say(xy,p,g.value);
      o.paint(); o.linger();
    },
    // A distant case can still be dragged by the page. Only a tap
    // comes here, after the page has ruled out a move or a pinch.
    tap(xy, touch, slot) {
      const hit = under(xy, touch);
      if (!hit || hidden(xy, hit.t.slot, hit.distance)) return false;
      const { t, q } = hit;
      if (slot != null && slot !== t.slot && stand.sees(slot, ...xy)) return false;
      if (q.zoom) o.approach(t.slot, q.module);
      else if (!q.key && !q.part) {
        if (slot !== t.slot) return false;
        o.chosen(t.slot);
      }
      return true;
    },
    begin(ev, xy, others) {
      const right = ev.button===2 || ev.ctrlKey;
      if (ev.button && !right || ev.altKey || others) return false;
      const touch = ev.pointerType === 'touch', hit = under(xy, touch);
      if (!hit || hidden(xy,hit.t.slot,hit.distance)) return false;
      if (right) {
        if (!hit.q.wing) return false;
        ev.preventDefault();
        hit.q.wing.menu(run,ev,hit.q.module.x);
        return true;
      }
      if (hit.q.zoom && !hit.q.wing) return false;
      const { t, q } = hit, g = { slot: t.slot, q, from: xy, at: xy, id: 'sy' + (++count) + Math.round(performance.now()) };
      if (q.wing && !q.part) {
        g.when = performance.now();
        hands.set(ev.pointerId,g);
        ev.preventDefault();
        return true;
      }
      if (q.key) { strike(g, q.key.note, hard(q)); o.says(xy, q.key.name); }
      else {
        g.p = q.part && !q.part.flat ? q.p : null;
        if (g.p) {
          if (g.p.disabled) { o.say?.(root.S88L10n.t(t.seq?.track<0?'seq-empty':'macro-hit-outside')); return true; }
          if (g.p.round) { g.p.down = true; o.paint(); }
          g.e = q.part;
          g.when = performance.now();
          g.value = reading(g.p);
          g.start = g.p.choices ? g.p.choices.indexOf(g.value)/(g.p.choices.length-1) : g.p.up ? g.p.up(g.value)/100 : root.S88RoomPanel.along(g.value, g.p);
          g.tap = q.part.kind === 'switch';
        }
        else { g.press = q.at && L.press(t.slot, q.at[0], q.at[1], touch, q.scale); if (!g.press) return !!q.part; const on = Y.place(t.slot, stand.line(t.slot, xy[0], xy[1])); g.off = on && [q.at[0] - on[0], q.at[1] - on[1]]; }
        if (g.p) say(xy, g.p, g.value); else if (g.press.name) o.says(xy, g.press.name);
      }
      hands.set(ev.pointerId, g);
      o.takes?.(t.slot);
      ev.preventDefault();
      if (!g.q.key) { room.held(true); root.S88Plain.dragging = true; }
      o.choose('g' + g.slot);
      return true;
    },
    has: id => hands.has(id),
    over(xy,kind) {
      const h = under(xy,false);
      if (!h || kind && (h.t.kind!==kind || hidden(xy,h.t.slot,h.distance))) return false;
      return !!(h.q.key || h.q.part || kind && h.q.zoom);
    },
    move(ev, xy) {
      const g = hands.get(ev.pointerId); if (!g) return false; g.at = xy; if (far(xy, g.from) > 4) g.moved = true;
      if (g.q.wing) {
        if (!g.p) return true;
        if (g.p.tile && g.moved) {
          const target=under(xy,false)?.q.p?.tile;
          if (target) o.says(xy,g.p.label+' → '+(target.cell+1));
          return true;
        }
      }
      if (g.q.key) { const h = under(xy, false), k = h && h.t.slot === g.slot && h.q.key; if (k && k.note !== g.note?.n) { strike(g, k.note, hard(h.q)); o.says(xy, k.name); } else if (!k) quiet(g); return true; }
      if (g.press) { const at = Y.place(g.slot, stand.line(g.slot, xy[0], xy[1])); if (at && g.off) g.press.move(at[0] + g.off[0], at[1] + g.off[1]); if (g.moved && g.press.says()) o.says(xy, g.press.name + ' ' + g.press.says()); return true; }
      if (g.p?.cell && g.moved) {
        const p=g.p, dy=g.from[1]-xy[1];
        if (!g.way && p.n && performance.now()-g.when>420) g.way='detail';
        if (g.way==='detail') { detail(g,xy); return true; }
        if (!g.way) g.way = Math.abs(dy)>Math.abs(xy[0]-g.from[0]) && p.n ? 'level':'paint';
        if (g.way==='level') {
          const v=clamp(Math.round(p.n.v+dy),1,127);
          const [cmd,args]=p.editNote('v',v);
          run(cmd,args,g.id,p.at); say(xy,p,v);
        } else {
          const hit=under(xy,ev.pointerType==='touch'), next=hit?.q.p;
          if (!next?.cell || hit.t.slot!==g.slot || next.pad!==p.pad) return true;
          const start=g.previous ?? p.s, end=next.s;
          for (const cell of root.S88RoomDesk.laid.get(g.slot).body.lies.controls) {
            if (!cell.cell || cell.pad!==p.pad || cell.disabled || cell.s<Math.min(start,end) || cell.s>Math.max(start,end)) continue;
            if (g.painted?.has(cell.s)) continue;
            (g.painted ||= new Set()).add(cell.s);
            if (!!cell.n===!!p.n) {
              const [cmd,args]=cell.toggle(!p.n); run(cmd,args,g.id,p.at);
            }
          }
          g.previous=end;
        }
        return true;
      }
      if (g.tap || !g.moved) return true;
      const way = g.e.across ? xy[0] - g.from[0] : g.from[1] - xy[1];
      const long = g.e.travel ? Math.max(40, g.e.travel * g.q.px) : LONG;
      const u = clamp(g.start + way / long * (ev.shiftKey ? 0.2 : 1), 0, 1), p = g.p;
      put(g, p.choices ? p.choices[Math.round(u*(p.choices.length-1))] : p.down ? p.down(Math.round(1000*u)/10)
        : p.curve === 'log' && p.min > 0 ? p.min * (p.max / p.min) ** u
        : p.min + (p.max - p.min) * u);
      say(xy, p, g.value);
      return true;
    },
    end(ev) {
      const g = hands.get(ev.pointerId); if (!g) return false; hands.delete(ev.pointerId); const up = ev.type === 'pointerup'; quiet(g);
      const wing=g.q.wing, dx=g.at[0]-g.from[0];
      if (wing && up && g.moved && g.p?.tile?.slot>=0) {
        const target=under(g.at,false);
        const cell=target?.q.p?.tile?.cell;
        if (target?.t.slot===g.slot && cell!=null && cell!==g.p.tile.cell)
          run('grid.move',{...wing.at,slot:g.p.tile.slot,cell},g.id);
      } else if (wing && up && g.moved && Math.abs(dx)>36 &&
          (!g.p || (g.tap && !g.p.tile))) wing.swipe(run,g.q.module.x,dx<0?1:-1);
      if (wing && !g.p) {
        if (up && !g.moved) {
          const x=g.q.module.x;
          if (performance.now()-g.when>420) wing.menu(run,ev,x);
          else run('room.lock',{slot:g.slot,on:true,pan:x});
        }
        return true;
      }
      g.event=ev;
      if (g.p?.round) { g.p.down = false; g.value = reading(g.p); }
      if (g.press) { if (up) g.press.end(); else g.press.cancel(); }
      else if (up && g.p?.rowKey && !g.moved && performance.now()-g.when>420)
        run('pad.solo',g.p.args,g.id,g.p.at);
      else if (up && g.p?.cell && g.p.n && (g.way==='detail' || (!g.moved && performance.now()-g.when>420))) {
        const [cmd,args]=detail(g,g.at);
        run(cmd,args,g.id,g.p.at);
      }
      else if (g.tap && up && !g.moved) {
        const D = root.S88Doc, mark = D.mark(), on = g.value <= (g.p.min + g.p.max) / 2;
        put(g, on ? g.p.max : g.p.min);
        if (!g.p.command && !g.p.perform && L.mono(g.slot, g.p)) {
          C.exec('track.mode', { v:on ? 1 : 0 }, { at:{ track:trackOf(g.slot) }, label:g.p.label });
          D.gather(mark, g.p.label);
        }
        say(g.at, g.p, g.value);
      }
      if (!hands.size) { root.S88Plain.dragging = false; room.held(false); o.paint(); }
      o.linger();
      if (up && !g.moved && !g.q.key) {
        const now = performance.now(), key = g.p?.key || '';
        const twice = now - pressed[0] < 330 && pressed[1] === g.slot &&
          pressed[2] === key && g.p && !g.tap;
        pressed = twice ? [0, -1, ''] : [now, g.slot, key];
        if (twice && g.p.def != null) { put(g, g.p.def); say(g.at,g.p,g.value); }
      }
      return true;
    },
    off() { for (const g of hands.values()) { quiet(g); if (g.p?.round) g.p.down = false; g.press?.cancel(); } hands.clear(); L.stop(); },
  };
}
root.S88RoomHand = { make, shown, reading, panelAt, score };
})(window);
