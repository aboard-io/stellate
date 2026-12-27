// S88App.mishear (docs/BAD-TRANSLATOR.md). A tune goes down a line of
// colleagues. One score for the picture, the room's audition and Keep.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C } = window;
const { nearest,scaleOf,gather,carry,grid,lanesOf,usable,target,tuning,hold } = A.audition;
const msg = /** @type {any} */ (window).S88L10n.t;
const cast = ['pell','moss','abbott','fitch','colin'];
const hows = ['turn','round'];
const presets = {
  usual: cast,
  word: ['pell','colin'],
  late: ['moss','abbott','colin'],
  dance: ['abbott','fitch','pell'],
  short: ['colin','fitch','moss','abbott'],
};
const valid = n => Number.isInteger(n) && n >= 0 && n <= 65535;

/** a line as a list: a preset's name, or who is in it, in order */
function lineOf(x) {
  if (typeof x === 'string')
    x = Object.hasOwn(presets,x) ? presets[x] : x.split(/[\s,]+/).filter(Boolean);
  const ok = Array.isArray(x) && x.length > 0 && x.length <= cast.length
    && new Set(x).size === x.length && [...x].every(who => cast.includes(who));
  return ok ? [...x] : null;
}
function settings(song, args = {}) {
  const saved = song.labs?.mishear;
  return {
    seed: args.seed ?? (valid(saved?.seed) ? saved.seed : 7),
    line: lineOf(args.line) ?? lineOf(saved?.line) ?? [...cast],
    how: args.how ?? (hows.includes(saved?.how) ? saved.how : 'turn'),
  };
}

// ------------------------------------------------------------- the errors
// Each takes what was heard and gives what is played. from is the step a
// load was heard on, and at the step its lanes come from.
const say = (q,s,n,scale,at = q.s) => ({ ...carry(q,scale,n,s),from:q.s,was:q.n,at });
const as = (q,scale,s = q.s) => say(q,s,q.n,scale);
const ends = q => q.s+q.l;
function hush(q, l) {
  const voices = q.voices.map(v => ({ ...v,l:Math.min(v.l ?? 1,l) }));
  return { ...q,l:Math.min(q.l,l),voices };
}
const within = (row,a,b) => row.filter(q => q.s >= a && q.s < b);

const errors = {
  // Mrs Pell doesn't jump. Every leap is one step the same way.
  pell(heard,{ scale }) {
    const out = [];
    for (const [i,q] of heard.entries()) {
      const last = out.at(-1);
      const way = i && Math.sign(q.n-heard[i-1].n);
      const n = last ? scale[scale.indexOf(last.n)+way] ?? last.n : q.n;
      out.push(say(q,q.s,n,scale));
    }
    return out;
  },

  // Mr Moss comes in a beat late. Near the end of every two bars he is on
  // time again. Whatever was in the way, he leaves out.
  moss(heard,{ scale,pulse,span,len,vote }) {
    const out = [];
    for (let a = 0; a < len; a += 2*span) {
      const b = Math.min(a+2*span,len), row = within(heard,a,b);
      const late = i => row.slice(0,i)
        .filter(q => q.s+pulse < (row[i]?.s ?? b)).map(q => as(q,scale,q.s+pulse));
      const half = Math.max(1,Math.floor(row.length/2));
      const places = row.map((_,i) => i).slice(half).filter(i => late(i).length);
      const skips = places.filter(i => late(i).length < i);
      const from = skips.length ? skips : places;
      // A pickup packed against the bar line cannot afford the delay.
      if (!from.length && late(row.length).length < row.length) {
        out.push(...row.map(q => as(q,scale)));
        continue;
      }
      const i = from.length ? from[Math.floor(vote()*from.length)] : row.length;
      out.push(...late(i),...row.slice(i).map(q => as(q,scale)));
    }
    return out;
  },

  // Mrs Abbott never forgets the end. It stands in for the rest.
  abbott(heard,{ scale,pulse,span,len,vote }) {
    const bars = Math.floor(len/span), half = Math.floor(bars/2)*span;
    const beats = Math.floor(len/2/pulse)*pulse;
    const units = (bars >= 4 && vote() < .5 ? [span,half] : [half,span,beats])
      .filter(u => u > 0 && u < len);
    const end = u => within(heard,len-u,len);
    const u = units.find(u => end(u).length > 1) ?? units.find(u => end(u).length);
    if (!u) return heard.map(q => as(q,scale));
    const out = [];
    for (let k = Math.ceil(len/u)-1; k >= 0; k--)
      for (const q of end(u)) if (q.s >= k*u) out.push(as(q,scale,q.s-k*u));
    return out;
  },

  // Miss Fitch knows it was a waltz. In three she is right.
  fitch(heard,{ scale,pulse,len,num,vote }) {
    if (num%3 === 0) return heard.map(q => as(q,scale));
    const long = vote() < .35;
    const out = [];
    for (let s = 0; s < len; s += pulse) {
      const strong = s%(3*pulse) === 0;
      const last = out.at(-1);
      if (long && s%(3*pulse) === pulse && last?.s === s-pulse) continue;
      // Keep the contour when the loudest attacks repeat one pitch.
      // Re-accent a sustained instrument only on one. Leave words,
      // chords and slides ringing, and never borrow from a future beat.
      const beat = within(heard,s,s+pulse);
      if (!beat.length && strong && heard.length > 1) {
        const held = heard.findLast(q => q.s < s);
        const v = held?.voices[0];
        if (held?.voices.length === 1 && ends(held) > s && !v.w && !v.ph && !v.g && !v.x)
          beat.push(held);
      }
      if (!beat.length) continue;
      const moving = beat.filter(q => q.n !== last?.n);
      const q = (moving.length ? moving : beat).reduce((a,b) => b.v > a.v ? b : a);
      const load = say(q,s,q.n,scale,Math.max(s,q.s));
      const length = strong ? (long ? 2*pulse : pulse) : pulse/2;
      load.voices = load.voices.map(v => ({
        ...v,l:Math.max((v.l ?? 1)-Math.max(0,s-q.s),length),
        v:clamp((v.v ?? 100)*(strong ? 1.2 : .68)),
      }));
      load.l = Math.max(...load.voices.map(v => v.l));
      load.v = Math.max(...load.voices.map(v => v.v));
      out.push(load);
    }
    return out;
  },

  // Colin resolves a moving line each bar. Give slow phrases and
  // chords room to breathe until their final cadence.
  colin(heard,{ scale,span,len,key,per,vote }) {
    const roots = scale.filter(n => n%per === key);
    const out = heard.map(q => as(q,scale));
    const way = vote() < .5 ? 1 : -1;
    for (let a = 0; a < len; a += span) {
      const row = out.filter(q => q.s >= a && q.s < a+span);
      if (!row.length) continue;
      const last = row.at(-1);
      const moving = row.length > 2 && row.every(q => q.voices.length === 1);
      if (!moving && last !== out.at(-1)) continue;
      const home = nearest(roots.length ? roots : [heard[0].n],last.n);
      const by = scale[scale.indexOf(home)+way] ?? home;
      if (moving) {
        const prev = row.at(-2);
        out[out.indexOf(prev)] = carry(prev,scale,by);
      }
      const rest = Math.min(a+span,len)-last.s;
      const settled = { ...last,l:Math.max(last.l,rest) };
      settled.voices = last.voices.map(v => ({ ...v,l:Math.max(v.l ?? 1,rest) }));
      out[out.indexOf(last)] = carry(settled,scale,home);
    }
    return out;
  },
};
const clamp = v => Math.max(1,Math.min(127,Math.round(v)));

// Notes that did not overlap when they were heard do not begin to.
function settle(row, heard, len) {
  row.sort((a,b) => a.s-b.s);
  const tied = new Set(heard.filter((q,i) => ends(q) > (heard[i+1]?.s ?? len)).map(q => q.s));
  return row.map((q,i) => {
    const next = row[i+1]?.s ?? len;
    if (ends(q) <= next || tied.has(q.from)) return q;
    return hush(q,next-q.s);
  });
}
function originsOf(row, len) {
  let i = -1;
  return Array.from({ length:len },(_,s) => {
    while (row[i+1]?.s <= s) i++;
    return i < 0 ? s : (row[i].at+s-row[i].s)%len;
  });
}
// Everybody has their own dice, wherever they stand.
function dice(seed, who) {
  let state = Math.imul(seed+1,40503)+Math.imul(cast.indexOf(who)+1,2654435761) >>> 0;
  return () => {
    state = (Math.imul(state,1664525)+1013904223) >>> 0;
    return state/4294967296;
  };
}

/** what each of the line plays, from what the one before played */
function pass(pat, song, options = {}) {
  const { seed,line,how } = settings(song,options);
  const tr = song.tracks?.[options.t] ?? song.tracks?.find(t => t.patterns.includes(pat));
  const { beat,span } = grid(song,options.div ?? tr?.div);
  let pulse = beat;
  while (!Number.isInteger(pulse)) pulse *= 2;
  const scale = scaleOf(song,tr), o = M.octave(song,tr), { len } = pat;
  const written = gather(pat,scale);
  if (!written.length) return null;
  const place = { scale,pulse,span,len,num:song.meter?.num ?? 4,key:o?.key ?? song.key ?? 0,per:o?.per ?? 12 };
  let heard = written, lanes = pat.lanes || [];
  const players = line.map(who => {
    const row = settle(errors[who](heard,{ ...place,vote:dice(seed,who) }),heard,len);
    const kept = new Set(row.map(q => q.from));
    const left = heard.filter(q => !kept.has(q.s));
    lanes = lanesOf({ len,lanes },originsOf(row,len));
    const original = new Map(heard.map(q => [q.s,q]));
    const loads = row.map(q => {
      const before = original.get(q.from);
      const changed = q.s !== q.from || q.n !== before.n || q.v !== before.v || q.l !== before.l;
      return { ...q,new:changed };
    });
    const player = { who,loads,left,lanes,notes:loads.flatMap(q => q.voices) };
    heard = loads;
    return player;
  });
  return { seed,line,how,len,span,pulse,written,players };
}

// ------------------------------------------------------- down the stairs
// In turn, each waits for the one before to finish. In a round, for a bar.
function timing({ len,span,pulse,how,players }) {
  const n = players.length, repeats = how === 'round' ? 2 : 1;
  const half = Math.max(pulse,Math.floor(len/2/pulse)*pulse);
  const wait = how !== 'round' ? len : span < len ? span : Math.min(half,len);
  return { wait,repeats,passes:Math.ceil((repeats*len+(n-1)*wait)/len) };
}
/** where along their tune player k is, at step x of the whole; null: silent */
function whereIs(route, k, x) {
  const { wait,repeats } = timing(route), at = x-k*wait;
  return at < 0 || at >= repeats*route.len ? null : at%route.len;
}
const seat = (k,n) => n < 2 ? 0 : Math.round(-70+140*k/(n-1));

function turns(route, k) {
  const { len,players } = route, { wait,repeats,passes } = timing(route);
  const vars = Array.from({ length:passes },() => ({ rep:1,notes:[] }));
  for (let r = 0; r < repeats; r++) for (const q of players[k].notes) {
    const s = k*wait+r*len+q.s;
    vars[Math.floor(s/len)].notes.push({ ...q,s:s%len });
  }
  return variants(len,vars);
}
// A variant for each time round. The pattern's own notes are the first.
const variants = (len,vars) => ({ notes:vars[0].notes,
  subs:[{ s:0,len,lo:0,hi:127,sel:0,vars }] });
const roomFor = (song,n) =>
  song.tracks.length+n <= Math.min(song.limits?.tracks || M.MAX_TRACKS,M.MAX_TRACKS);

/** the song with the line playing it. Each player is a track of their own, with
 * the instrument of this one, so that nobody has to stop for anybody. */
function perform(song, t, p, route, who) {
  const tr = song.tracks[t], pat = tr.patterns[p], { len,players } = route;
  const n = players.length, k = who == null ? -1 : route.line.indexOf(who);
  const alone = (notes,lanes) => ({ ...pat,notes,lanes });
  const shift = lanes => {
    const by = i => (i*timing(route).wait)%len;
    return players.map((q,i) => lanes(q).map(l => l.steps && l.steps !== len ? l
      : { ...l,vals:Array.from({ length:len },(_,s) => l.vals[(s-by(i)+len)%len] ?? -1) }));
  };
  let parts;
  if (who === 'written') parts = [[alone(pat.notes,pat.lanes ?? []),tr.pan ?? 0]];
  else if (k >= 0) parts = [[alone(players[k].notes,players[k].lanes),seat(k,n)]];
  else {
    const lanes = shift(q => q.lanes);
    parts = players.map((_,i) =>
      [{ ...pat,...turns(route,i),lanes:lanes[i] },seat(i,n)]);
  }
  // Count the times round from the start of the song, not of the section, or
  // a short section would never get to the end of the line.
  const clock = parts.length > 1 ? { clock:'FREE' } : {};
  // A song with no room for the line hears it from the track itself.
  if (!roomFor(song,parts.length)) {
    const [first] = parts[0];
    const all = parts.length < 2 ? first : { ...first,...variants(len,
      first.subs[0].vars.map((_,i) => ({ rep:1,
        notes:parts.flatMap(([q]) => q.subs[0].vars[i].notes) }))) };
    // Play the chosen pattern even in scenes where this track rests.
    const ops = [O.set(['tracks',t,'patterns',p],all),O.set(['tracks',t,'cur'],p)];
    if (parts.length > 1) ops.push(O.set(['tracks',t,'clock'],'FREE'));
    song.scenes?.forEach((sc,i) => {
      const pats = Array.from({ length:song.tracks.length },(_,j) => j === t ? p : sc.pats[j] ?? -1);
      ops.push(O.set(['scenes',i,'pats'],pats));
    });
    return O.applyAll(song,ops);
  }
  const level = (tr.level ?? 80)*(k < 0 && who == null && route.how === 'round' ? .7 : 1);
  const quiet = tr.patterns.map(q => ({ ...q,notes:[],mangles:[],subs:[] }));
  const tracks = song.tracks.map((x,i) => i === t ? { ...x,patterns:quiet } : x);
  for (const [part,pan] of parts) tracks.push({ ...tr,...clock,cur:0,pan,level,patterns:[part] });
  const scenes = song.scenes?.map(sc => ({ ...sc,
    pats:Array.from({ length:tracks.length },(_,i) =>
      i >= song.tracks.length ? 0 : sc.pats[i] ?? -1),
  }));
  return { ...song,tracks,...(scenes && { scenes }) };
}
/** the track whose steps the picture follows: the first of the line */
function first(song, route, who, t) {
  const n = who == null ? route.players.length : 1;
  return roomFor(song,n) ? song.tracks.length : t;
}
function listen(t, p, pat, route, who) {
  hold('mishear',route && { t,p,pat,play:song => perform(song,t,p,route,who) });
}

// ------------------------------------------------------------- the commands
const write = (t,p,pat,q) => {
  const result = { ...E.anew(pat),notes:q.notes,lanes:q.lanes };
  delete result.shaped;
  return O.set(['tracks',t,'patterns',p],result);
};
const save = (s,next) => [O.get(s,['labs'])
  ? O.set(['labs','mishear'],next) : O.set(['labs'],{ mishear:next })];

const commandLine = line => typeof line === 'string' && lineOf(line);
function problem(c, a) {
  const bad = a.seed !== undefined && !valid(a.seed)
    || a.line !== undefined && !commandLine(a.line)
    || a.how !== undefined && !hows.includes(a.how);
  return bad ? msg('mishear-invalid') : '';
}
function source(c, a) {
  const { t,p,tr } = target(c,a);
  if (!Number.isInteger(t) || !Number.isInteger(p) || !usable(tr,p))
    return msg('mishear-empty');
  return problem(c,a);
}
const oneError = (c,a) => source(c,a)
  || (settings(c.s,a).line.includes(a.who) ? '' : msg('mishear-absent'));
const allError = (c,a) => source(c,a)
  || (target(c,a).tr.patterns.length+settings(c.s,a).line.length > 64 ? msg('mishear-full') : '');
function moveError(c, a) {
  const { line } = settings(c.s);
  if (!cast.includes(a.who) || !Number.isInteger(a.to) || a.to < -1 || a.to >= cast.length)
    return msg('mishear-invalid');
  if (a.to < 0 && !line.includes(a.who)) return msg('mishear-absent');
  return a.to < 0 && line.length < 2 ? msg('mishear-last') : '';
}
const pick = (r,list) => list[Math.floor(r()*list.length)];
function anywhere(c) {
  const t = c.s.tracks.findIndex(tr => usable(tr,tr.cur ?? 0));
  return t < 0 ? null : { t,p:c.s.tracks[t].cur ?? 0 };
}

Object.assign(A,{ mishear:{ cast,hows,presets,lineOf,settings,usable,tuning,pass,timing,whereIs,seat,first,perform,listen } });

const place = { t:'int?',p:'int?' };
C.defs('mishear',[
  { id:'mishear.again',args:{ seed:'int?' },writes:['labs'],icon:'singer',
    label:() => msg('mishear-again'),tip:() => msg('mishear-again-help'),
    when:(c,a) => !problem(c,a),whyNot:problem,
    gen:(c,r) => ({ seed:Math.floor(r()*65536) }),
    run(c,a) {
      const next = settings(c.s);
      return save(c.s,{ ...next,seed:a.seed ?? (next.seed+1)%65536 });
    } },
  { id:'mishear.line',args:{ line:'str' },writes:['labs'],icon:'singer',
    label:() => msg('mishear-line'),tip:() => msg('mishear-line-help'),
    when:(c,a) => !!commandLine(a.line),whyNot:(c,a) => commandLine(a.line) ? '' : msg('mishear-invalid'),
    gen:(c,r) => ({ line:pick(r,Object.keys(presets)) }),
    run:(c,a) => save(c.s,settings(c.s,{ line:a.line })) },
  { id:'mishear.move',args:{ who:'str',to:'int' },writes:['labs'],icon:'singer',
    label:() => msg('mishear-move'),tip:() => msg('mishear-move-help'),
    when:(c,a) => !moveError(c,a),whyNot:moveError,
    gen:(c,r) => ({ who:pick(r,cast),to:Math.floor(r()*6)-1 }),
    run(c,a) {
      const now = settings(c.s), line = now.line.filter(who => who !== a.who);
      if (a.to >= 0) line.splice(a.to,0,a.who);
      return save(c.s,{ ...now,line });
    } },
  { id:'mishear.how',args:{ how:'str' },writes:['labs'],icon:'singer',
    label:() => msg('mishear-how'),tip:() => msg('mishear-how-help'),
    when:(c,a) => hows.includes(a.how),whyNot:(c,a) => hows.includes(a.how) ? '' : msg('mishear-invalid'),
    gen:(c,r) => ({ how:pick(r,hows) }),
    run:(c,a) => save(c.s,settings(c.s,{ how:a.how })) },
  { id:'mishear.keep',args:{ who:'str',...place,line:'str?',seed:'int?' },
    writes:['tracks.*.patterns'],icon:'singer',
    label:() => msg('mishear-keep'),tip:() => msg('mishear-keep-help'),
    when:(c,a) => !oneError(c,a),whyNot:oneError,
    gen(c,r) {
      const at = anywhere(c);
      return at && { ...at,who:pick(r,settings(c.s).line) };
    },
    run(c,a) {
      const { t,p,pat } = target(c,a);
      const { players } = pass(pat,c.s,{ line:a.line,seed:a.seed,t });
      const ops = [write(t,p,pat,players.find(q => q.who === a.who))];
      return c.t === t && c.p === p ? A.selectAfterEdit(c,ops,[]) : ops;
    } },
  { id:'mishear.keepAll',args:{ ...place,line:'str?',seed:'int?' },
    writes:['tracks.*.patterns'],icon:'singer',
    label:() => msg('mishear-keep-all'),tip:() => msg('mishear-keep-all-help'),
    when:(c,a) => !allError(c,a),whyNot:allError,
    gen:anywhere,
    run(c,a) {
      const { t,tr,pat } = target(c,a);
      const made = pass(pat,c.s,{ line:a.line,seed:a.seed,t }).players.map(q => {
        const { shaped,...rest } = pat;
        return { ...rest,name:msg('mishear-'+q.who),notes:q.notes,lanes:q.lanes };
      });
      return [O.insert(['tracks',t,'patterns'],tr.patterns.length,...made)];
    } },
]);
})();
