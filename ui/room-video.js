// VIDEO, as a room: the film cut to the song. The page's own bar has play and undo. Under it, what a cut snaps to, Split, Take
// out and Export; under them the settings of what is chosen, by what they are for (Cut, Motion, Blend, Colour, Effects, Sound).
// Then the footage and the picture, and under both the song's bars with the scenes, how each comes in, and four layers of
// pictures. On a phone the footage opens where the picture is.
// Everything that changes the film is a film.* command (ui/os/app/film.js, film-cut.js), one step of undo each. A finger
// scrolls the bars, and held still on a picture it moves it. Fills S88Rooms.made.video.
(function () {
  'use strict';
  const M = window.S88,
    C = window.S88C,
    A = window.S88App,
    P = window.S88Plain,
    { h, icon, choice, menu } = P;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const LAYERS = ['Front', 'Second', 'Third', 'Back'],
    HEAD = 76;
  const PHONE = matchMedia('(max-width: 820px)');
  const SNAPS = [
    [4, 'A bar'],
    [1, 'A beat'],
    [0.5, 'Half a beat'],
    [0.25, 'A quarter beat'],
    [0, 'Nothing'],
  ];
  const TABS = [
    ['cut', 'Cut'],
    ['motion', 'Motion'],
    ['blend', 'Blend'],
    ['colour', 'Colour'],
    ['effects', 'Effects'],
    ['sound', 'Sound'],
  ];
  const EASE = {
    LINEAR: 'Steadily',
    SMOOTH: 'Smoothly',
    'EASE IN': 'Slow, then fast',
    'EASE OUT': 'Fast, then slow',
    BOUNCE: 'Bounces',
    STEP: 'Jumps',
  };
  const BLEND = {
    NORMAL: 'Covers it',
    ADD: 'Adds light',
    SCREEN: 'Adds light softly',
    MULTIPLY: 'Darkens',
    DIFFERENCE: 'Turns it over',
  };
  const DRIVE = {
    HELD: 'Stays',
    BEAT: 'On the beat',
    BAR: 'On the bar',
    SOUND: 'With the sound',
    RISE: 'Grows',
    FALL: 'Fades',
  };
  const LOOP = { LOOP: 'Goes round', PING: 'There and back', HOLD: 'Holds its last picture', ONCE: 'Goes' };
  const MOVE = [
    ['x', 'Across', 0, 100],
    ['y', 'Down', 0, 100],
    ['scale', 'Size', 10, 300],
    ['rot', 'Turn', -180, 180],
    ['opacity', 'Strength', 0, 100],
  ];
  /** what is chosen here, kept while the page is open */
  const st = {
    tab: 'cut',
    snap: 1,
    ripple: true,
    slot: 0,
    wide: 64,
    shelf: 'Clips',
    find: '',
    bin: false,
    bar: 0,
    seam: false,
    keys: false,
  };

  window.S88Rooms.made.video = async (el, g) => {
    const need = window.S88Rooms.need;
    await need('room-video.css');
    if (!window.S88DawVideo) await need('daw-video.js');
    await g.X.videoReady();
    const VE = window.S88VideoEngine,
      VP = window.S88VideoPictures,
      DV = window.S88DawVideo,
      VA = a => window.S88Video.act(a);
    const S = () => M.song,
      act = (id, a) => C.exec(id, a) !== false;
    const project = () => window.S88Video.project(),
      bars = sc => Math.max(1, sc.bars || 4);
    const starts = () => {
      let at = 0;
      return project().scenes.map(sc => {
        const x = at;
        at += bars(sc);
        return x;
      });
    };
    const all = () => project().scenes.reduce((n, sc) => n + bars(sc), 0);
    const beatsIn = i => bars(project().scenes[i]) * 4;
    /** the scene at a bar of the song, and the beat of it */
    const place = bar => {
      const l = starts(),
        i = Math.max(0, l.filter(x => x <= bar + 1e-6).length - 1);
      return { i, beat: clamp((bar - l[i]) * 4, 0, beatsIn(i)) };
    };
    const now = () => DV.now(),
      chosen = () => {
        const n = now();
        return n && !st.seam ? n.o : null;
      };
    const span = (o, i) => A.film.span(o, beatsIn(i));
    /** a command on the thing that is chosen */
    const on = (id, args, merge) => {
      const n = now();
      return !!n.o && DV.run(id, { i: n.i, id: DV.ref(n.i, n.o.id), ...args }, merge);
    };
    const snapped = v => (st.snap ? Math.round(v / st.snap) * st.snap : v);
    /** the playhead, in beats of the chosen thing's own time, inside it */
    const own = () => {
      const n = now(),
        w = span(n.o, n.i);
      return Math.round(clamp((st.bar - starts()[n.i]) * 4 - w.at, 0, w.len) * 1000) / 1000;
    };
    const beats = v => {
      const n = Math.round(v * 100) / 100;
      return n + (n === 1 ? ' beat' : ' beats');
    };

    // ===================================================================== small controls
    const knob = (id, label, value, min, max, set, more) =>
      window.S88Controls.control({
        id: 'ed.' + id,
        label,
        value,
        min,
        max,
        def: more && more.def != null ? more.def : clamp(0, min, max),
        size: 'S',
        shape: 'dial',
        done: paint,
        set,
        ...more,
      });
    const pick = (label, items, v, go) =>
      h(
        'label',
        { class: 'v-pick' },
        h('b', null, label),
        h(
          'select',
          {
            class: 'pl-pick',
            'data-k': 'ed.' + label,
            onchange: e => {
              go(items[e.target.selectedIndex][0]);
              paint();
            },
          },
          items.map(([k, t]) => h('option', { selected: k === v }, t))
        )
      );
    const button = (label, press, o = {}) =>
      h(
        'button',
        {
          type: 'button',
          class: 'pl-b' + (o.class ? ' ' + o.class : ''),
          'data-k': 'ed.' + (o.k || label),
          'aria-label': o.say || null,
          title: o.say,
          disabled: o.off,
          'aria-pressed': o.on == null ? null : String(!!o.on),
          onclick: press,
        },
        o.icon && icon(o.icon, 17),
        o.bare ? null : label
      );
    const lamp = (label, lit, press, say) =>
      h(
        'button',
        {
          type: 'button',
          class: 'lamp big',
          'data-k': 'ed.' + label,
          'aria-pressed': String(!!lit),
          title: say,
          style: { '--l': '#ffd023' },
          onclick: () => {
            press();
            paint();
          },
        },
        label
      );
    const words = (label, v, go) =>
      h(
        'label',
        { class: 'v-pick' },
        h('b', null, label),
        h('input', {
          class: 'pl-in',
          value: v,
          maxlength: 80,
          'data-k': 'ed.' + label,
          onchange: e => {
            go(e.target.value);
            paint();
          },
        })
      );
    const none = text => h('p', { class: 'v-none' }, text);

    // ===================================================================== what is done to it
    const split = () => {
      const n = now(),
        p = place(st.bar);
      if (!n.o) return g.say('Choose a clip to split');
      const k = n.sc.objects.indexOf(n.o);
      if (p.i !== n.i || !on('film.split', { at: snapped(p.beat) }))
        return g.say('Put the line inside the clip first');
      // (the second of the two is the one at the line)
      VA({ do: 'video_pick', scene: n.i, id: project().scenes[n.i].objects[k + 1].id });
      paint();
    };
    const takeOut = () => {
      if (!chosen()) return g.say('Choose a clip to take out');
      if (st.ripple) on('film.ripple', {});
      else on('film.thingRemove', {});
      paint();
    };
    /** a film's own sound, on a row of the song, at the same place and as much of it as is seen */
    const itsSound = async () => {
      const n = now(),
        o = n.o,
        w = span(o, n.i),
        film = window.S88Footage.film(o.clip),
        song = S().id;
      try {
        g.say('Reading its sound');
        const blob = await window.S88Footage.blobOf(o.clip),
          T = window.S88Takes,
          bpm = S().bpm || 120;
        const id = await T.fromFile(
          new File([blob], (film.card.name || 'Film') + '.mp4', { type: blob.type || 'video/mp4' })
        );
        if (S().id !== song) return;
        const rate = (T.info(id) || {}).rate || 48000,
          from = (o.from || 0) + (o.skip || 0),
          secs = Math.min((w.len * 60) / bpm, film.secs - from);
        if (!(secs > 0.05))
          throw new Error('This part of the film goes round, so its sound cannot follow it');
        const Doc = window.S88Doc,
          was = Doc.history.length,
          t = S().tracks.length;
        if (!act('track.add', { mode: 4 }) || S().tracks.length === t)
          throw new Error('The song has all the rows it can have');
        C.exec('track.rename', { t, value: (film.card.name || 'Film').slice(0, 24) });
        const clip = {
          media: id,
          at: (starts()[n.i] * 4 + w.at) * 4,
          lock: 0,
          bpm,
          name: film.card.name || 'Film',
          from: Math.round(from * rate),
          len: Math.round(secs * rate),
        };
        C.exec('clip.add', { clip }, { at: { track: t } });
        Doc.collapse(was, 'THE FILM\u2019S SOUND');
        g.say(
          'Its sound is on a row of its own' +
            ((o.rate || 1) !== 1 || o.rev ? ', forwards and at its own speed' : '')
        );
      } catch (e) {
        g.say(String((e && e.message) || e));
      }
      paint();
    };
    /** films handed over: kept in this browser, and the first put in at the line */
    const bring = async files => {
      const films = [...files].filter(
        f => /^video\//.test(f.type) || /\.(mp4|m4v|mov|webm)$/i.test(f.name)
      );
      if (!films.length) return g.say('That is not a film');
      for (const f of films) {
        try {
          g.say('Reading ' + f.name);
          const card = await window.S88Footage.add(f, f.name);
          await mine();
          st.shelf = 'Yours';
          put(footage(card));
        } catch (e) {
          g.say(String((e && e.message) || e));
        }
      }
      paint();
    };
    const chooser = h('input', {
      type: 'file',
      accept: 'video/*',
      multiple: true,
      hidden: true,
      onchange: async e => {
        const l = [...e.target.files];
        e.target.value = '';
        if (l.length) await bring(l);
      },
    });

    // ===================================================================== the footage
    let shelf = [],
      yours = [];
    const footage = card => ({
      id: 'CLIP:own:' + card.id,
      label: card.name,
      group: 'Yours',
      card: { ...card, ref: 'own:' + card.id },
    });
    const mine = async () => {
      yours = (await window.S88Footage.mine()).map(footage);
    };
    /** something of the shelves put in at the line, on the highest layer that is free there */
    const put = t => {
      const p = place(st.bar),
        sc = project().scenes[p.i],
        room = beatsIn(p.i),
        at = p.beat > room - 0.5 ? 0 : snapped(p.beat);
      const secs = t.card
        ? t.card.secs
        : /^CLIP:/.test(t.id)
          ? (window.S88Footage.card(t.id.slice(5)) || {}).secs
          : 0;
      const long = secs
        ? Math.max(1, Math.floor((secs * (S().bpm || 120)) / 60 / (st.snap || 1)) * (st.snap || 1))
        : 0;
      const len = long && at + long < room ? long : 0,
        to = len ? at + len : room;
      const o = t.card
        ? VP.make('CLIP:' + t.card.ref, { name: t.card.name, secs: t.card.secs })
        : VP.make(t.id);
      const taken = l =>
        sc.objects.some(x => {
          const w = A.film.span(x, room);
          return x.layer === l && w.at < to - 1e-6 && w.end > at + 1e-6;
        });
      const from = o.kind === 'CLIP' || o.kind === 'PHOTO' || o.kind === 'VSE' ? 3 : 1,
        layer = [from, from - 1, from - 2, from - 3].find(l => l >= 0 && !taken(l)) ?? from;
      Object.assign(o, { at, len, layer });
      if (!DV.run('film.put', { i: p.i, thing: o }))
        return g.say('The scene is full. Take something out first');
      const l = project().scenes[p.i].objects;
      st.seam = false;
      st.bin = false;
      VA({ do: 'video_pick', scene: p.i, id: l[l.length - 1].id });
      paint();
    };
    const grid = h('div', { class: 'v-grid', 'data-scroll': 'ed.bin' });
    const fill = () => {
      const q = st.find.trim().toLowerCase(),
        everything = yours.concat(shelf);
      const l = everything
        .filter(t =>
          q
            ? [t.label, t.group, ...(t.words || [])].join(' ').toLowerCase().includes(q)
            : t.group === st.shelf
        )
        .slice(0, 160);
      grid.replaceChildren(
        ...l.map(t =>
          h(
            'button',
            {
              type: 'button',
              class: 'v-card',
              'data-k': 'ed.new.' + t.id,
              'aria-label': 'Add ' + t.label,
              onclick: () => put(t),
            },
            VP.img({ k: 'new', id: t.id }),
            h('span', null, t.label)
          )
        )
      );
      if (!l.length)
        grid.append(
          none(
            q
              ? 'Nothing is called that'
              : st.shelf === 'Yours'
                ? 'Your films will be here. Add footage, or drop a film on this page'
                : 'Loading'
          )
        );
    };
    const groups = () => ['Yours', ...new Set(shelf.map(t => t.group))];
    const binHead = h('div', { class: 'v-binhead' });
    const bin = h('section', { class: 'rcard v-bin', 'aria-label': 'Footage' }, binHead, grid);
    const paintBin = () => {
      binHead.replaceChildren(
        button('Add footage', () => chooser.click(), {
          icon: 'plus',
          class: 'v-add',
          say: 'Bring in a film from this device',
        }),
        h(
          'select',
          {
            class: 'pl-pick',
            'aria-label': 'Shelf',
            'data-k': 'ed.shelf',
            onchange: e => {
              st.shelf = e.target.value;
              st.find = '';
              paintBin();
            },
          },
          groups().map(n => h('option', { selected: n === st.shelf }, n))
        ),
        h('input', {
          class: 'pl-in',
          type: 'search',
          placeholder: 'Find',
          'aria-label': 'Find footage',
          value: st.find,
          'data-k': 'ed.find',
          oninput: e => {
            st.find = e.target.value;
            fill();
          },
        })
      );
      fill();
    };

    // ===================================================================== the settings of what is chosen
    const TOOLS = {
      cut(o, n) {
        const w = span(o, n.i),
          clip = o.kind === 'CLIP',
          film = clip && !o.tapePrint && window.S88Footage.film(o.clip),
          long = film ? film.secs : 1;
        const lens = [
          [0, 'To the end'],
          ...[1, 2, 4, 8, 16, 32].filter(x => x <= beatsIn(n.i)).map(x => [x, beats(x)]),
        ];
        if (!lens.some(x => x[0] === (o.len || 0))) lens.push([o.len, beats(o.len)]);
        return [
          pick('Lasts', lens, o.len || 0, v => on('film.place', { len: v })),
          o.kind === 'TEXT' &&
            words('It says', o.text || '', v => on('film.thingSet', { set: { text: v } })),
          o.kind === 'TEXT' &&
            pick(
              'Letters',
              VE.FONT_MODES.map(v => [v, g.nice(v)]),
              o.font,
              v => on('film.thingSet', { set: { font: v } })
            ),
          o.kind === 'TEXT' &&
            pick(
              'Look',
              VE.LOOK_MODES.map(v => [v, g.nice(v)]),
              o.look,
              v => on('film.thingSet', { set: { look: v } })
            ),
          clip &&
            knob(
              'rate',
              'Speed',
              Math.log2(o.rate || 1),
              -3,
              3,
              (v, id) => on('film.rate', { rate: Math.pow(2, Math.round(v * 12) / 12) }, id),
              {
                def: 0,
                mid: true,
                step: 1 / 12,
                format: v => Math.round(Math.pow(2, Math.round(v * 12) / 12) * 100) + '%',
              }
            ),
          clip && lamp('Backwards', o.rev, () => on('film.rate', { rev: !o.rev })),
          clip &&
            pick(
              'In time',
              [[0, 'Its own time'], ...[1, 2, 4, 8, 16].map(x => [x, 'Once in ' + beats(x)])],
              o.fit || 0,
              v => on('film.rate', { fit: v })
            ),
          clip &&
            pick('At its end', Object.entries(LOOP), o.loop || 'LOOP', v => on('film.rate', { loop: v })),
          film &&
            knob(
              'from',
              'From',
              o.from || 0,
              0,
              Math.max(0.1, long - 0.1),
              (v, id) => on('film.source', { from: v }, id),
              { step: 0.04, format: v => v.toFixed(1) + ' s' }
            ),
          film &&
            knob(
              'to',
              'To',
              o.to || long,
              0.1,
              long,
              (v, id) => on('film.source', { to: v >= long - 0.02 ? 0 : v }, id),
              { def: long, step: 0.04, format: v => v.toFixed(1) + ' s' }
            ),
          !w.whole &&
            button(
              'Close the gap',
              () => {
                on('film.ripple', { gap: true });
                paint();
              },
              { say: 'Move it up to what comes before it' }
            ),
        ];
      },
      motion(o, n) {
        const at = own(),
          p = VE.poseIn(o, at, span(o, n.i).len),
          keys = o.keys || [],
          here = keys.find(k => Math.abs(k.at - at) < 1 / 32);
        const moved = keys.length > 0 || MOVE.some(([k]) => (o.start || {})[k] !== (o.end || {})[k]),
          keyed = st.keys || moved;
        const set = k => (v, id) =>
          keyed
            ? on('film.key', { at, pose: { [k]: v } }, id)
            : on('film.thingSet', { set: { start: { [k]: v }, end: { [k]: v } } }, id);
        const go = way => {
          const l = keys.map(k => k.at).filter(x => (way < 0 ? x < at - 0.03 : x > at + 0.03)),
            to = way < 0 ? Math.max(...l) : Math.min(...l);
          if (l.length) seek(starts()[n.i] + (span(o, n.i).at + to) / 4);
        };
        return [
          lamp(
            'Moves',
            keyed,
            () => {
              if (!keyed) st.keys = true;
              else {
                st.keys = false;
                on('film.thingSet', { set: { keys: [], start: copy(p), end: copy(p) } });
              }
            },
            'What is set here is kept at the line, and it moves from one to the next'
          ),
          ...MOVE.map(([k, label, lo, hi]) =>
            knob(k, label, p[k] ?? (k === 'scale' || k === 'opacity' ? 100 : 0), lo, hi, set(k), {
              def: k === 'x' || k === 'y' ? 50 : k === 'rot' ? 0 : 100,
              mid: k === 'rot',
              step: k === 'x' || k === 'y' ? 0.1 : 1,
              format: v => Math.round(v) + (k === 'rot' ? '\u00b0' : '%'),
            })
          ),
          keyed &&
            button('Earlier key', () => go(-1), {
              icon: 'back1',
              bare: true,
              say: 'To the key before',
              off: !keys.some(k => k.at < at - 0.03),
            }),
          keyed &&
            button(here ? 'Take key away' : 'Key here', () => {
              on('film.key', { at, off: !!here });
              paint();
            }),
          keyed &&
            button('Later key', () => go(1), {
              icon: 'fwd',
              bare: true,
              say: 'To the key after',
              off: !keys.some(k => k.at > at + 0.03),
            }),
          here &&
            pick('Goes on', Object.entries(EASE), here.ease || 'SMOOTH', v =>
              on('film.key', { at, ease: v })
            ),
        ];
      },
      blend(o, n) {
        const fade = (k, label) =>
          knob(
            k,
            label,
            o[k] || 0,
            0,
            16,
            (v, id) => on('film.thingSet', { set: { [k]: Math.round(v * 4) / 4 } }, id),
            { step: 0.25, format: beats }
          );
        return [
          pick(
            'Layer',
            LAYERS.map((t, i) => [i, t]),
            o.layer,
            v => on('film.place', { layer: v })
          ),
          pick(
            'Over the rest',
            VE.BLEND_MODES.map(v => [v, BLEND[v] || g.nice(v)]),
            o.blend,
            v => on('film.thingSet', { set: { blend: v } })
          ),
          fade('fadeIn', 'Fade in'),
          fade('fadeOut', 'Fade out'),
          button(((n.sc.layers || [])[o.layer] || {}).mute ? 'Show this layer' : 'Hide this layer', () =>
            VA({ do: 'video_layer', layer: o.layer })
          ),
        ];
      },
      colour: o =>
        A.film.GRADE.map(([k, label, lo, hi]) =>
          knob(
            'g' + k,
            label,
            (o.grade || {})[k] || 0,
            lo,
            hi,
            (v, id) => on('film.grade', { set: { [k]: Math.round(v) } }, id),
            { def: 0, mid: lo < 0, hue: k === 'hue' ? 'pitch' : 'tone' }
          )
        ).concat(
          button(
            'As filmed',
            () => {
              on('film.grade', {});
              paint();
            },
            { off: !o.grade }
          )
        ),
      effects(o) {
        const l = o.fx || [];
        st.slot = clamp(st.slot, 0, Math.max(0, l.length - 1));
        const x = l[st.slot],
          f = x && A.film.fxOf(x.type),
          set = (k, more) => (v, id) => on('film.fx', { slot: st.slot, set: { [k]: v }, ...more }, id);
        const add = e => {
          const by = {};
          for (const q of A.film.FX) (by[q.group] = by[q.group] || []).push(q);
          menu(
            e.currentTarget,
            Object.entries(by).flatMap(([name, list]) => [
              { head: name },
              ...list.map(q => ({
                label: q.name,
                note: null,
                go: () => {
                  st.slot = l.length;
                  on('film.fx', { slot: l.length, type: q.id });
                  paint();
                },
              })),
            ]),
            { label: 'Effects' }
          );
        };
        const more =
          f && f.knobs
            ? f.knobs.map(q =>
                q.choices
                  ? pick(
                      q.label,
                      q.choices.map(c => [c, c]),
                      (x.set || {})[q.id] ?? q.default,
                      set(q.id)
                    )
                  : knob('x' + q.id, q.label, (x.set || {})[q.id] ?? q.default, q.min, q.max, set(q.id), {
                      def: q.default,
                      step: q.step,
                      about: q.words,
                      format: v => (q.step < 1 ? v.toFixed(2) : Math.round(v)) + q.unit,
                    })
              )
            : f
              ? [
                  f.a && knob('xa', f.a, x.a ?? 50, 0, 100, set('a'), { def: f.set.a }),
                  f.b && knob('xb', f.b, x.b ?? 50, 0, 100, set('b'), { def: f.set.b }),
                ]
              : [];
        return [
          l.length > 0 &&
            choice(
              'Effect',
              l.map((q, i) => [i, (A.film.fxOf(q.type) || { name: q.type }).name]),
              st.slot,
              i => {
                st.slot = i;
                paint();
              }
            ),
          l.length < A.film.SLOTS && button('Add an effect', add, { icon: 'plus' }),
          x && lamp('On', !x.off, () => set('off')(!x.off)),
          x &&
            knob('xamount', 'Amount', x.amount ?? 50, 0, 100, set('amount'), {
              def: f ? f.set.amount : 50,
              about: f && f.says,
            }),
          ...more,
          x && pick('How much', Object.entries(DRIVE), x.drive || 'HELD', set('drive')),
          x &&
            x.colour &&
            h(
              'label',
              { class: 'v-pick' },
              h('b', null, 'Colour'),
              h('input', {
                type: 'color',
                value: x.colour,
                onchange: e => {
                  set('colour')(e.target.value);
                  paint();
                },
              })
            ),
          x &&
            button(
              'Another way',
              () => {
                set('seed')(1 + (((x.seed || 1) * 37 + 11) % 9999));
                paint();
              },
              { say: 'The same effect, broken in other places' }
            ),
          x &&
            button(
              'Take it off',
              () => {
                on('film.fx', { slot: st.slot, type: 'OFF' });
                paint();
              },
              { icon: 'bin' }
            ),
          x &&
            !!window.S88VideoFx.names?.().includes(x.type) &&
            !window.S88VideoFx.ready() &&
            none('This browser cannot draw this one'),
          !l.length && none('No effects on this yet'),
        ];
      },
      sound(o) {
        if (o.kind !== 'CLIP' || o.tapePrint) return [none('Only a film has a sound of its own')];
        const film = window.S88Footage.film(o.clip),
          has = film.card && film.card.sound;
        return [
          button('Put its sound in the song', itsSound, { icon: 'audio', off: !has }),
          none(
            has
              ? 'It goes on a row of its own, at the same place, where it can be cut and mixed'
              : 'This film has no sound'
          ),
        ];
      },
      /** how a scene comes in */
      seam(n) {
        const t = n.sc.trans || {},
          set = k => (v, id) => DV.run('film.change', { i: n.i, set: { [k]: v } }, id),
          by = {};
        const cut = !t.mode || t.mode === 'CUT',
          broken = t.mode in VE.CODEC,
          mode = VE.TRANS_MODES.find(x => x.id === t.mode),
          lib = mode && mode.spec;
        for (const c of VP.changes()) (by[c.group] = by[c.group] || []).push(c);
        const list = e =>
          menu(
            e.currentTarget,
            Object.entries(by).flatMap(([k, l]) => [
              { head: k },
              ...l.map(c => ({
                label: c.label,
                on: c.id === t.mode,
                go: () => {
                  set('mode')(c.id);
                  paint();
                },
              })),
            ]),
            { label: 'How it comes in' }
          );
        return [
          h(
            'div',
            { class: 'v-pick' },
            h('b', null, 'Comes in by'),
            button(VP.changeName(t.mode || 'CUT'), list, { icon: 'down', k: 'change' })
          ),
          !cut && knob('tbeats', 'Beats', t.beats ?? 2, 0.5, 16, set('beats'), { def: 2, step: 0.5 }),
          broken &&
            knob(
              'tamount',
              'Damage',
              (t.amount ?? 1) * 100,
              0,
              100,
              (v, id) => set('amount')(v / 100, id),
              { def: 100, format: v => Math.round(v) + '%' }
            ),
          !cut &&
            !lib &&
            knob('tsoft', broken ? 'Spread' : 'Soft edge', t.soft ?? 24, 0, 100, set('soft'), { def: 24 }),
          ...(lib
            ? lib.controls
                .filter(q => !q.choices)
                .map(q =>
                  knob(
                    't' + q.id,
                    q.label,
                    (t.set || {})[q.id] ?? q.default,
                    q.min,
                    q.max,
                    (v, id) => set('set')({ ...t.set, [q.id]: v }, id),
                    { def: q.default, step: q.step, about: q.words }
                  )
                )
            : []),
          broken &&
            button(
              'Another way',
              () => {
                set('seed')(1 + (((t.seed || 1) * 37 + 11) % 9999));
                paint();
              },
              { say: 'Broken in other places' }
            ),
          !cut &&
            button(
              'Show it',
              () => {
                seek(starts()[n.i]);
                if (!g.playing()) g.play();
              },
              { icon: 'loop' }
            ),
        ];
      },
    };
    const copy = x => JSON.parse(JSON.stringify(x)),
      tools = h('section', { class: 'v-tools', 'aria-label': 'Settings' });
    const paintTools = () => {
      const n = now(),
        o = chosen();
      if (st.seam && n.i > 0) {
        tools.replaceChildren(
          h('b', { class: 'v-what' }, 'Into ' + g.nice(n.sc.name)),
          h('div', { class: 'v-row' }, TOOLS.seam(n).filter(Boolean))
        );
        return;
      }
      if (!o) {
        tools.replaceChildren(
          h('b', { class: 'v-what' }, 'Choose a clip'),
          none(
            'Press one on the bars below to cut, move, colour or break it. Press the mark between two scenes to change how one comes into the other.'
          )
        );
        return;
      }
      tools.replaceChildren(
        h('b', { class: 'v-what' }, g.nice(o.name)),
        PHONE.matches
          ? h(
              'select',
              {
                class: 'pl-pick v-tabs',
                'aria-label': 'Settings',
                'data-k': 'ed.tabs',
                onchange: e => {
                  st.tab = TABS[e.target.selectedIndex][0];
                  paint();
                },
              },
              TABS.map(([k, t]) => h('option', { selected: k === st.tab }, t))
            )
          : choice('Settings', TABS, st.tab, v => {
              st.tab = v;
              paint();
            }),
        h('div', { class: 'v-row', 'data-scroll': 'ed.tools' }, TOOLS[st.tab](o, n).filter(Boolean))
      );
    };

    // ===================================================================== the picture
    const stage = h('canvas', {
      class: 'v-stage',
      width: 1280,
      height: 720,
      role: 'img',
      'aria-label': 'The film at the line',
      tabindex: 0,
    });
    const view = h('section', { class: 'v-view' }, stage);
    let stale = true,
      rested = 0,
      settling = false;
    /** at rest the picture is the very one an export has there: every picture waited for, at the full size */
    const settle = async () => {
      settling = true;
      try {
        await VE.exactFrame(project(), look(), stage);
      } catch (e) {
        console.warn(e);
      }
      settling = false;
    };
    const look = () => {
      const map = M.tempoMap(S()),
        secs = x => (map ? map.at(x * 16) : (x * 240) / (S().bpm || 120));
      return {
        secs,
        selScene: now().i,
        selObjId: '',
        scrubFrac: 0,
        syncPlayhead: true,
        playing: true,
        songBar: Math.min(st.bar, all() - 1e-4),
        audio: { level: M.level ? M.level() : 0.3, bpm: S().bpm },
        song: S(),
      };
    };
    const draw = () => VE.renderFrame(project(), look(), stage, null);
    // (a thing with room round it is moved by hand on the picture, at the line where it has keys)
    stage.addEventListener('pointerdown', e => {
      if (e.button) return;
      const r = stage.getBoundingClientRect(),
        p = place(st.bar),
        X = q => (q.clientX - r.left) / r.width,
        Y = q => (q.clientY - r.top) / r.height;
      const hit = VE.hitTestObject(project(), p.i, p.beat / beatsIn(p.i), X(e) * 384, Y(e) * 216);
      st.seam = false;
      VA({ do: 'video_pick', scene: p.i, id: hit ? hit.obj.id : '' });
      paint();
      const o = chosen();
      if (!o) return;
      const at = own(),
        pose = VE.poseIn(o, at, span(o, p.i).len),
        id = 'ed.hand' + Date.now(),
        x0 = X(e),
        y0 = Y(e);
      const moves = (o.keys || []).length > 0 || st.keys || MOVE.some(([k]) => o.start[k] !== o.end[k]);
      stage.setPointerCapture(e.pointerId);
      P.dragging = true;
      stage.onpointermove = q => {
        if (Math.hypot(X(q) - x0, Y(q) - y0) < 0.008) return;
        const to = {
          x: Math.round(clamp(pose.x + (X(q) - x0) * 100, -50, 150) * 10) / 10,
          y: Math.round(clamp(pose.y + (Y(q) - y0) * 100, -50, 150) * 10) / 10,
        };
        if (moves) on('film.key', { at, pose: to }, id);
        else on('film.thingSet', { set: { start: to, end: to } }, id);
        stale = true;
      };
      stage.onpointerup = stage.onpointercancel = () => {
        stage.onpointermove = stage.onpointerup = stage.onpointercancel = null;
        P.dragging = false;
        paint();
      };
    });

    // ===================================================================== the bars
    const lanes = h('div', { class: 'v-lanes' }),
      head = h('i', { class: 'v-head', 'aria-hidden': 'true' });
    const time = h(
      'section',
      { class: 'rcard v-time', 'aria-label': 'The song\u2019s bars', 'data-scroll': 'ed.time' },
      lanes
    );
    const tall = () => (PHONE.matches ? 38 : 46);
    const X = bar => HEAD + bar * st.wide;
    const seek = bar => {
      st.bar = clamp(bar, 0, all() - 1e-3);
      if (g.playing()) g.goBar(Math.floor(st.bar));
      else C.exec('transport.locate', { bar: Math.floor(st.bar) });
      stale = true;
      follow();
    };
    const follow = () => {
      head.style.transform = 'translateX(' + X(st.bar) + 'px)';
      clock.textContent =
        'Bar ' + (Math.floor(st.bar + 1e-6) + 1) + '.' + ((Math.floor((st.bar + 1e-6) * 4) % 4) + 1);
      if (!g.playing()) return;
      const x = X(st.bar) - time.scrollLeft;
      if (x > time.clientWidth - 60 || x < HEAD) time.scrollLeft = X(st.bar) - HEAD - 40;
    };
    const scrub = e => {
      if (e.button) return;
      e.preventDefault();
      const row = e.currentTarget,
        at = q => (q.clientX - lanes.getBoundingClientRect().left - HEAD) / st.wide;
      row.setPointerCapture(e.pointerId);
      P.dragging = true;
      seek(at(e));
      row.onpointermove = q => seek(at(q));
      row.onpointerup = row.onpointercancel = () => {
        row.onpointermove = row.onpointerup = row.onpointercancel = null;
        P.dragging = false;
        paint();
      };
    };
    /** a clip moved, or one of its ends: at once with a mouse, after a moment's hold with a finger, which scrolls until then */
    const grab = (e, i, o, edge) => {
      if (e.button) return;
      e.stopPropagation();
      const b = e.currentTarget.closest('.v-clip'),
        w = span(o, i),
        x0 = e.clientX,
        y0 = e.clientY,
        touch = e.pointerType === 'touch',
        per = st.wide / 4;
      let live = !touch,
        moved = false,
        d = 0,
        down = 0;
      const hold = ev => {
        if (live) ev.preventDefault();
      };
      const timer = touch
        ? setTimeout(() => {
            live = true;
            b.classList.add('held');
            if (navigator.vibrate) navigator.vibrate(8);
          }, 280)
        : 0;
      const go = q => {
        if (!live) return;
        if (!moved && Math.hypot(q.clientX - x0, q.clientY - y0) < 4) return;
        moved = true;
        P.dragging = true;
        b.classList.add('held');
        const beat = (q.clientX - x0) / per;
        if (edge === 'IN') {
          d = clamp(snapped(w.at + beat), 0, w.end - 0.25);
          b.style.left = X(starts()[i] + d / 4) + 'px';
          b.style.width = (w.end - d) * per - 2 + 'px';
        } else if (edge === 'OUT') {
          d = clamp(snapped(w.end + beat), w.at + 0.25, beatsIn(i));
          b.style.width = (d - w.at) * per - 2 + 'px';
        } else {
          d = clamp(snapped(w.at + beat), 0, beatsIn(i) - 0.25);
          down = clamp(o.layer + Math.round((q.clientY - y0) / tall()), 0, 3) - o.layer;
          b.style.left = X(starts()[i] + d / 4) + 'px';
          b.style.transform = 'translateY(' + down * tall() + 'px)';
        }
      };
      const up = q => {
        clearTimeout(timer);
        document.removeEventListener('pointermove', go);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        b.removeEventListener('touchmove', hold);
        P.dragging = false;
        if (q.type === 'pointercancel' && !moved) return;
        st.seam = false;
        VA({ do: 'video_pick', scene: i, id: o.id });
        if (moved && edge) on('film.trim', { edge, to: d, ripple: st.ripple && edge === 'OUT' });
        else if (moved) on('film.place', { at: d, layer: o.layer + down });
        paint();
      };
      b.addEventListener('touchmove', hold, { passive: false });
      document.addEventListener('pointermove', go);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
    };
    const block = (o, i, x0) => {
      const w = span(o, i),
        per = st.wide / 4,
        wide = w.len * per - 2,
        mine = o === chosen();
      const keys = mine ? (o.keys || []).filter(k => k.at >= 0 && k.at <= w.len) : [];
      return h(
        'div',
        {
          class: 'v-clip' + (mine ? ' on' : ''),
          'data-id': o.id,
          role: 'button',
          tabindex: 0,
          'data-k': 'ed.clip.' + o.id,
          'aria-label':
            g.nice(o.name) +
            ', ' +
            LAYERS[o.layer].toLowerCase() +
            ', from beat ' +
            (w.at + 1) +
            ' for ' +
            beats(w.len),
          'aria-pressed': String(mine),
          style: {
            left: X(x0 + w.at / 4) + 'px',
            width: Math.max(6, wide) + 'px',
            top: o.layer * tall() + 'px',
          },
          onpointerdown: e => grab(e, i, o, ''),
          onkeydown: e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            st.seam = false;
            VA({ do: 'video_pick', scene: i, id: o.id });
            paint();
          },
        },
        wide > 40 && VP.img({ k: 'thing', i, id: o.id }),
        wide > 84 && h('span', null, g.nice(o.name)),
        (o.fx || []).length > 0 && wide > 120 && h('em', null, 'fx'),
        keys.map(k => h('u', { style: { left: k.at * per + 'px' } })),
        mine && [
          h('i', {
            class: 'v-grip in',
            title: 'Drag its beginning',
            onpointerdown: e => grab(e, i, o, 'IN'),
          }),
          h('i', { class: 'v-grip out', title: 'Drag its end', onpointerdown: e => grab(e, i, o, 'OUT') }),
        ]
      );
    };
    const paintTime = () => {
      const p = project(),
        l = starts(),
        n = all(),
        W = X(n) + 60,
        each = st.wide >= 40 ? 1 : st.wide >= 20 ? 2 : 4,
        cur = now();
      const ruler = h(
        'div',
        { class: 'v-ruler', onpointerdown: scrub },
        h('b', { class: 'v-name' }, 'Bars'),
        Array.from({ length: Math.ceil(n / each) }, (_, k) =>
          h('span', { style: { left: X(k * each) + 'px' } }, k * each + 1)
        )
      );
      const scenes = h(
        'div',
        { class: 'v-scenes' },
        h('b', { class: 'v-name' }, 'Scenes'),
        p.scenes.map((sc, i) => [
          h(
            'button',
            {
              type: 'button',
              class: 'v-scene',
              'aria-pressed': String(i === cur.i && !cur.o && !st.seam),
              'data-k': 'ed.scene' + i,
              style: { left: X(l[i]) + 'px', width: bars(sc) * st.wide - 2 + 'px' },
              onclick: () => {
                st.seam = false;
                VA({ do: 'video_pick', scene: i });
                seek(l[i]);
                paint();
              },
            },
            g.nice(sc.name)
          ),
          i > 0 &&
            h(
              'button',
              {
                type: 'button',
                class: 'v-seam' + (sc.trans && sc.trans.mode !== 'CUT' ? ' set' : ''),
                'data-k': 'ed.seam' + i,
                'aria-pressed': String(st.seam && i === cur.i),
                'aria-label':
                  'Into ' + g.nice(sc.name) + ' by ' + VP.changeName((sc.trans || {}).mode || 'CUT'),
                title: VP.changeName((sc.trans || {}).mode || 'CUT'),
                style: { left: X(l[i]) + 'px' },
                onclick: () => {
                  st.seam = true;
                  VA({ do: 'video_pick', scene: i });
                  paint();
                },
              },
              h('i')
            ),
        ])
      );
      const rows = h(
        'div',
        {
          class: 'v-rows',
          style: { height: tall() * 4 + 'px', '--bar': st.wide + 'px', '--head': HEAD + 'px' },
          onpointerdown: e => {
            if (e.button || e.target !== rows) return;
            st.seam = false;
            VA({
              do: 'video_pick',
              scene: place((e.clientX - lanes.getBoundingClientRect().left - HEAD) / st.wide).i,
            });
            if (e.pointerType !== 'touch') scrub(e);
            else paint();
          },
        },
        LAYERS.map((name, k) =>
          h('b', { class: 'v-name', style: { top: k * tall() + 'px', height: tall() + 'px' } }, name)
        ),
        p.scenes.map((sc, i) => sc.objects.map(o => block(o, i, l[i])))
      );
      lanes.style.width = W + 'px';
      lanes.replaceChildren(ruler, scenes, rows, head);
      follow();
    };

    // ===================================================================== the top
    const clock = h('output', { class: 'v-clock' }),
      top = h('div', { class: 'rbar v-top' });
    const zoom = (sign, by, say) =>
      button(
        sign,
        () => {
          // (the line stays where it is on the screen)
          const x = X(st.bar) - time.scrollLeft;
          st.wide = clamp(st.wide * by, 12, 256);
          paint();
          time.scrollLeft = X(st.bar) - x;
        },
        { say }
      );
    const paintTop = () => {
      top.replaceChildren(
        h('h2', null, 'Video'),
        clock,
        h(
          'label',
          { class: 'v-snap' },
          'Snap to',
          h(
            'select',
            {
              class: 'pl-pick',
              'data-k': 'ed.snap',
              onchange: e => {
                st.snap = SNAPS[e.target.selectedIndex][0];
              },
            },
            SNAPS.map(([v, t]) => h('option', { selected: v === st.snap }, t))
          )
        ),
        button('Split', split, {
          class: 'v-split',
          off: !chosen(),
          say: 'Cut the chosen clip in two at the line',
        }),
        button('Take out', takeOut, { icon: 'bin', class: 'v-out', off: !chosen() }),
        lamp(
          'Ripple',
          st.ripple,
          () => {
            st.ripple = !st.ripple;
          },
          'What comes after a clip moves up when it is taken out or made shorter'
        ),
        h('span', { class: 'sp' }),
        button(
          'Add',
          () => {
            st.bin = !st.bin;
            paint();
          },
          { icon: 'plus', class: 'v-open', on: st.bin }
        ),
        h(
          'div',
          { class: 'v-zoom', role: 'group', 'aria-label': 'How wide the bars are' },
          'Bars',
          zoom('\u2212', 1 / 1.5, 'Bars closer together'),
          zoom('+', 1.5, 'Bars wider apart')
        ),
        button('Export', () => g.enter('room:export')),
        chooser
      );
    };

    const middle = h('div', { class: 'v-middle' }, bin, view);
    el.append(top, tools, middle, time);
    function paint() {
      if (P.dragging || !el.isConnected) return;
      const at =
        document.activeElement && el.contains(document.activeElement) && document.activeElement.dataset.k;
      const scroll = (tools.querySelector('.v-row') || {}).scrollTop || 0;
      el.classList.toggle('adding', st.bin);
      paintTop();
      paintTools();
      paintTime();
      const row = tools.querySelector('.v-row');
      if (row) row.scrollTop = scroll;
      if (at) {
        const e = el.querySelector('[data-k="' + CSS.escape(at) + '"]');
        if (e) e.focus({ preventScroll: true });
      }
      stale = true;
    }
    // a film dropped anywhere on the room
    el.addEventListener('dragover', e => {
      if ([...e.dataTransfer.items].some(i => i.kind === 'file')) {
        e.preventDefault();
        e.stopPropagation();
      }
    });
    el.addEventListener('drop', e => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      e.stopPropagation();
      bring(e.dataTransfer.files);
    });
    const came = () => {
      stale = true;
    };
    window.addEventListener('video-picture', came);
    g.X.film.on = true; // (the drawer's own picture waits: one stage at a time)
    let gone = false,
      was = null;
    const frame = () => {
      if (gone) return;
      requestAnimationFrame(frame);
      const playing = g.playing();
      if (playing !== was) {
        was = playing;
        paintTop();
        stale = true;
      }
      if (playing) {
        st.bar = g.barNow() % Math.max(1, all());
        follow();
      }
      if (settling) return;
      if (!playing && !stale) {
        if (rested && performance.now() > rested) {
          rested = 0;
          settle();
        }
        return;
      }
      stale = false;
      rested = performance.now() + 250;
      draw();
    };
    Promise.all([VP.things(), mine()]).then(([l]) => {
      shelf = l.map(t => ({ ...t, group: t.group.startsWith('Solids') ? 'Solids' : t.group }));
      if (!groups().includes(st.shelf)) st.shelf = 'Clips';
      paintBin();
    });
    paintBin();
    paint();
    frame();
    if (g.films) {
      // (dropped or picked somewhere else on the page)
      const films = g.films;
      g.films = null;
      bring(films);
    }
    return {
      paint,
      close() {
        gone = true;
        g.X.film.on = false;
        window.removeEventListener('video-picture', came);
      },
      keys(e) {
        if (e.metaKey || e.ctrlKey || e.altKey || (e.target.closest && e.target.closest('input, select')))
          return false;
        if (e.key === 's') split();
        else if (e.key === 'Delete' || e.key === 'Backspace') takeOut();
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
          seek(st.bar + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.25));
        else return false;
        return true;
      },
    };
  };
})();
