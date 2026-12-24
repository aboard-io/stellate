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
  const LAYERS = ['Front', 'Second', 'Third', 'Back'];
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
  const LOOP = {
    LOOP: 'Goes round',
    PING: 'There and back',
    HOLD: 'Holds its last picture',
    ONCE: 'Stops showing',
  };
  const MOVE = [
    ['x', 'Across', -50, 150, 'wide', 'space'],
    ['y', 'Down', -50, 150, 'depth', 'pitch'],
    ['scale', 'Size', 10, 300, 'room', 'move'],
    ['rot', 'Turn', -180, 180, 'loop', 'time'],
    ['opacity', 'Opacity', 0, 100, 'mix', 'level'],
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
    keys: '',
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
    const identity = n => S().id + '/' + n.i + '/' + n.o.id;
    const span = (o, i) => A.film.span(o, beatsIn(i));
    /** a command on the thing that is chosen */
    const on = (id, args, merge) => {
      const n = now();
      return !gone && !!n.o && DV.run(id, { i: n.i, id: DV.ref(n.i, n.o.id), ...args }, merge);
    };
    // Sections of different lengths can share a scene. A clip that begins past the end of this one is not in it.
    const within = (o, i) => (Number(o.at) || 0) < beatsIn(i) - 1e-6;
    // Keep the whole clip in its scene. Moving it must never trim it, not even what a shorter section does not show.
    const moveTo = (o, i, at) => {
      const w = span(o, i), long = o.len > 0 ? Math.min(o.len, beatsIn(i)) : w.len;
      return at === w.at ? at : clamp(at, 0, beatsIn(i) - long);
    };
    const overlaps = (sc, layer, at, end, except = null) =>
      sc.objects.filter(x => {
        const all = bars(sc) * 4, w = A.film.span(x, all);
        return x !== except && (Number(x.at) || 0) < all - 1e-6 && x.layer === layer && w.at < end - 1e-6 && w.end > at + 1e-6;
      });
    const move = (at, layer) => {
      const n = now(), o = n.o, w = span(o, n.i);
      const to = moveTo(o, n.i, at);
      if (to !== at) g.say('At the edge of the scene. Trim the clip to move it farther');
      if (to === w.at && layer === o.layer) return;
      if (to === at && overlaps(n.sc, layer, to, to + w.len, o).length)
        g.say('Clips overlap. Use the clip list to choose either one');
      const args = { layer };
      if (to !== w.at) args.at = to;
      // Moved off the end, a clip that lasts to the end needs a length. Any other keeps the one it has.
      if (w.whole && to !== w.at) args.len = w.len;
      on('film.place', args);
    };
    const trim = (edge, to) => {
      const n = now(), w = span(n.o, n.i);
      const ripple = st.ripple && edge === 'OUT';
      // A ripple can push a later clip entirely out of the scene.
      if (ripple && to > w.end && n.sc.objects.some(x => {
        const other = span(x, n.i);
        return x.layer === n.o.layer && other.at >= w.end - 1e-6 &&
          other.end + to - w.end > beatsIn(n.i) + 1e-6;
      })) return g.say('Turn Ripple off or shorten the next clip first');
      if (to !== (edge === 'IN' ? w.at : w.end)) on('film.trim', { edge, to, ripple });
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
        set: (v, id) => {
          const n = now();
          // Arrow keys on the same dial on different clips must undo separately.
          set(v, id + '/' + (n.o ? identity(n) : n.i) + '/' + st.slot);
          stale = true;
        },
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
          'aria-label': o.say && (o.bare ? o.say : label + '. ' + o.say),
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
          'aria-description': say,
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
          type: 'text',
          maxlength: 80,
          'data-k': 'ed.' + label,
          onchange: e => {
            go(e.target.value);
          },
          onkeydown: e => {
            if (e.key === 'Enter' && !e.isComposing) e.target.blur();
          },
        })
      );
    const none = text => h('p', { class: 'v-none' }, text);

    // ===================================================================== what is done to it
    const split = () => {
      const n = now(),
        p = place(st.bar);
      if (!chosen()) return g.say('Choose a clip to split');
      const k = n.sc.objects.indexOf(n.o);
      if (p.i !== n.i || !on('film.split', { at: snapped(p.beat) }))
        return g.say('Put the line inside the clip first');
      st.bar = starts()[n.i] + snapped(p.beat) / 4;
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
    /** Copy the first pass into the song at its original speed. */
    let readingSound = false;
    const itsSound = async () => {
      if (readingSound) return;
      if (!C.when('track.add', { mode: 4 }))
        return g.say('Remove a track to make room for the sound');
      const n = now(),
        o = n.o,
        w = span(o, n.i),
        film = window.S88Footage.film(o.clip),
        song = S().id;
      try {
        readingSound = true;
        g.say('Reading its sound');
        const blob = await window.S88Footage.blobOf(o.clip),
          T = window.S88Takes,
          bpm = S().bpm || 120;
        if (!blob) throw new Error('This film is not here');
        const id = await T.fromFile(
          new File([blob], (film.card.name || 'Film') + '.mp4', { type: blob.type || 'video/mp4' })
        );
        if (gone || S().id !== song) return;
        const current = project().scenes[n.i]?.objects.find(x => x.id === o.id);
        if (JSON.stringify(current) !== JSON.stringify(o)) {
          g.say('The clip changed. Choose its sound again');
          return;
        }
        const rate = (T.info(id) || {}).rate || 48000,
          clock = M.tempoMap(S()),
          secsAt = step => (clock ? clock.at(step) : step * 15 / bpm),
          stepAt = secs => (clock ? clock.step(secs) : secs * bpm / 15),
          start = (starts()[n.i] * 4 + w.at) * 4,
          // Pulled out past its film's beginning, a clip that does not go round shows the first picture until it starts.
          turns = o.loop === 'LOOP' || o.loop === 'PING',
          early = turns ? 0 : Math.max(0, -((o.fit > 0 ? o.skipB : o.skip) || 0)),
          at = !early ? start
            : o.fit > 0 ? start + early * 4
              : stepAt(secsAt(start) + early / (o.rate || 1)),
          duration = secsAt(start + w.len * 4) - secsAt(at),
          first = VE.clipTime(o, film.secs, 0, 0);
        if (!first) throw new Error('Choose a part of the film that still plays');
        const rev = first.dir < 0;
        // A part saved for a longer film ends where this one does.
        const last = Math.min(o.to || film.secs, film.secs);
        const left = rev ? first.at - (o.from || 0) : last - first.at;
        const secs = Math.min(duration, left);
        const from = rev ? first.at - secs : first.at;
        if (!(secs > 0.05)) throw new Error('Choose a longer part of the film');
        const Doc = window.S88Doc,
          t = S().tracks.length;
        // Keep the whole edit together even when the undo list is full.
        Doc.begin();
        const was = Doc.history.length, redo = Doc.future.slice();
        let done = false;
        try {
          if (!act('track.add', { mode: 4 }) || S().tracks.length === t)
            throw new Error('Remove a track first to make room for the sound');
          C.exec('track.rename', { t, value: (film.card.name || 'Film').slice(0, 24) });
          const clip = {
            media: id,
            at,
            rev: rev ? 1 : 0,
            lock: 0,
            bpm,
            name: film.card.name || 'Film',
            from: Math.round(from * rate),
            len: Math.round(secs * rate),
          };
          if (C.exec('clip.add', { clip }, { at: { track: t } }) === false)
            throw new Error('Could not add the sound');
          done = true;
        } finally {
          // Half of it is taken back, and what could be redone before still can.
          if (!done) Doc.cancelRun(was, redo);
          Doc.end();
        }
        Doc.collapse(was, 'THE FILM\u2019S SOUND');
        g.say('Sound added on its own track at the original speed');
      } catch (e) {
        if (!gone) g.say(e.message + '. Try another clip');
      } finally {
        readingSound = false;
      }
      paint();
    };
    /** films handed over: kept in this browser, and the first put in at the line */
    const bring = async files => {
      const films = [...files].filter(
        f => /^video\//.test(f.type) || /\.(mp4|m4v|mov|webm)$/i.test(f.name)
      );
      if (!films.length) return g.say('Choose a video file, such as an MP4');
      const bar = st.bar, song = S().id;
      let first = null;
      const failed = [], unkept = [];
      for (const f of films) {
        try {
          g.say('Reading ' + f.name);
          const card = await window.S88Footage.add(f, f.name);
          if (!first) first = card;
          if (card.session) unkept.push(card.name);
        } catch {
          failed.push(f.name);
        }
      }
      await mine();
      if (gone || S().id !== song) return;
      if (first) {
        st.shelf = 'Yours';
        // (what is being typed in Find stays)
        if (document.activeElement !== find) st.find = '';
        paintBin();
        put(footage(first), bar);
        if (films.length - failed.length > 1) g.say('Choose the other films from Yours');
      }
      if (unkept.length)
        g.say('This browser will not keep ' + (unkept.length > 1 ? 'these films' : unkept[0]) +
          '. It plays until you close the page. Save the song to a file to keep it');
      if (failed.length) {
        const more = failed.length > 1 ? ' and ' + (failed.length - 1) + ' more' : '';
        g.say('Could not open ' + failed[0] + more + '. Try an MP4 or check device space');
      }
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
    /** Prefer the back for footage and the front for titles. */
    const put = (t, bar = st.bar) => {
      const p = place(bar),
        sc = project().scenes[p.i],
        room = beatsIn(p.i),
        at = snapped(p.beat);
      if (room - at < 1 / 16)
        return g.say('Move the line left or choose the next scene');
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
      const back = ['CLIP', 'PHOTO', 'VSE'].includes(o.kind);
      const order = back ? [3, 2, 1, 0] : [0, 1, 2, 3];
      const free = order.find(l => !overlaps(sc, l, at, to).length);
      // The opening song already uses all four layers. Keep both pictures reachable.
      const layer = free ?? order[0];
      Object.assign(o, { at, len, layer });
      if (!DV.run('film.put', { i: p.i, thing: o }))
        return g.say('The scene is full. Take something out first');
      const l = project().scenes[p.i].objects;
      st.seam = false;
      st.bin = false;
      st.tab = 'cut';
      st.bar = starts()[p.i] + at / 4;
      if (free == null) g.say('Clips overlap. Use the clip list to choose either one');
      VA({ do: 'video_pick', scene: p.i, id: l[l.length - 1].id });
      paint();
    };
    const grid = h('div', { class: 'v-grid', 'data-scroll': 'ed.bin' });
    /** Take one of a person's own films out of this browser. It cannot be undone, so it is pressed twice */
    const forget = t => {
      const size = t.card.size ? Math.max(1, Math.round(t.card.size / 1e6)) + ' MB' : '';
      let sure = false;
      const b = h('button', {
        type: 'button', class: 'pl-b v-forget', 'data-k': 'ed.forget.' + t.card.id,
        'aria-label': 'Remove ' + t.label + ' from this browser', title: 'Remove from this browser',
        onclick: async () => {
          if (JSON.stringify([S().film, S().scenes, S().sections]).includes('"' + t.card.ref + '"'))
            return g.say(t.label + ' is in this song. Take its clips out first');
          if (!sure) {
            sure = true;
            b.textContent = 'Remove?';
            setTimeout(() => { sure = false; b.textContent = size || 'Remove'; }, 4000);
            return;
          }
          await window.S88Footage.remove(t.card.ref);
          await mine();
          fill();
        },
      }, size || 'Remove');
      return b;
    };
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
      const card = t =>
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
          );
      grid.replaceChildren(
        ...l.map(t => (t.group === 'Yours' ? h('div', { class: 'v-own' }, card(t), forget(t)) : card(t)))
      );
      if (!l.length)
        grid.append(
          none(
            q
              ? 'Try another name or clear Find'
              : st.shelf === 'Yours'
                ? 'Your films will be here. Add footage, or drop a film on this page'
                : 'Loading'
          )
        );
    };
    const groups = () => ['Yours', ...new Set(shelf.map(t => t.group))];
    // Made once. A shelf that arrives late must not take Find away from under the hand that types in it.
    const shelves = h('select', {
      class: 'pl-pick',
      'aria-label': 'Shelf',
      'data-k': 'ed.shelf',
      onchange: e => {
        st.shelf = e.target.value;
        st.find = '';
        paintBin();
      },
    });
    const find = h('input', {
      class: 'pl-in',
      type: 'search',
      placeholder: 'Find',
      'aria-label': 'Find footage',
      'data-k': 'ed.find',
      oninput: e => {
        st.find = e.target.value;
        fill();
      },
    });
    const binHead = h(
      'div',
      { class: 'v-binhead' },
      button('Add footage', () => chooser.click(), {
        icon: 'plus',
        class: 'v-add',
        say: 'Bring in a film from this device',
      }),
      shelves,
      find
    );
    const bin = h('section', { class: 'rcard v-bin', 'aria-label': 'Footage' }, binHead, grid);
    const paintBin = () => {
      shelves.replaceChildren(
        ...groups().map(n =>
          h('option', { value: n, selected: n === st.shelf }, n === 'Words' ? 'Titles and lyrics' : n)
        )
      );
      if (find.value !== st.find) find.value = st.find;
      fill();
    };

    // ===================================================================== the settings of what is chosen
    // film.source uses "from" for seconds, but the first edit needs that
    // argument for the entire starting film. Set both bounds together.
    const source = (o, long) => {
      if (!(long > 0.04)) return [];
      const from = o.from || 0, to = Math.min(long, o.to || long);
      const seconds = v => v.toFixed(2) + ' s';
      const bounds = (a, b, id) =>
        on('film.thingSet', { set: { from: a, to: b >= long - 0.005 ? 0 : b } }, id);
      const part = Math.max(0.02, to - from);
      const skip = o.fit ? (o.skipB || 0) * part / o.fit : o.skip || 0;
      const slip = (v, id) => {
        // Fitted clips count their offset in beats. A drag reports absolute values.
        if (o.fit) on('film.thingSet', { set: { skipB: v * o.fit / part } }, id);
        else if (!S().film || S().film.linked) on('film.thingSet', { set: { skip: v } }, id);
        else on('film.source', { slip: v - (now().o.skip || 0) }, id);
      };
      return [
        knob('from', 'From', from, 0, to - 0.02, (v, id) => bounds(v, to, id),
          { step: 0.01, format: seconds }),
        knob('to', 'To', to, from + 0.02, long, (v, id) => bounds(from, v, id),
          { def: long, step: 0.01, format: seconds }),
        knob('slip', 'Slip', skip, Math.min(-part, skip), Math.max(part, skip), slip,
          { step: 0.01, format: seconds, mid: true, icon: 'sides', hue: 'time',
            about: 'Move the film inside the clip. The cut stays put' }),
      ];
    };
    // Keep the eased pose seen at the line, even on the first key of a drag.
    function keyPose(at, patch, id) {
      const n = now(), o = n.o;
      const p = VE.poseIn(o, at, span(o, n.i).len);
      const keys = o.keys || [];
      const here = keys.find(k => Math.abs(k.at - at) < 1 / 32);
      if (!here && keys.length >= 128) return g.say('Take a key away before adding one');
      on('film.key', { at, pose: here ? patch : { ...p, ...patch } }, id && id + '/' + at);
    }
    // Derive the name from the saved values so undo and hand edits agree.
    function presets(spec, values, apply) {
      if (!spec?.presets?.length) return null;
      const defaults = Object.fromEntries(spec.controls.map(c => [c.id, c.default]));
      const list = [{ name: 'Default', settings: defaults }, ...spec.presets];
      const current = list.findIndex(p => spec.controls.every(c =>
        (values?.[c.id] ?? c.default) === (p.settings[c.id] ?? c.default)));
      const items = list.map((p, i) => [i, p.name]);
      if (current < 0) items.unshift([-1, 'Custom']);
      return pick('Preset', items, current, i => {
        if (i >= 0) apply({ ...defaults, ...list[i].settings });
      });
    }
    const TOOLS = {
      cut(o, n) {
        const w = span(o, n.i),
          clip = o.kind === 'CLIP' && !o.tapePrint,
          film = clip && window.S88Footage.film(o.clip),
          // (a film still opening says it lasts a second, whatever it lasts)
          long = film && (film.state === 'ready' ? film.secs : o.secs || film.card?.secs || 0);
        const fits = [1, 2, 4, 8, 16];
        if (o.fit && !fits.includes(o.fit)) fits.push(o.fit);
        const line = () => snapped((st.bar - starts()[n.i]) * 4);
        const atLine = (label, go) => button(label, () => {
          const at = line();
          if (at < 0 || at > beatsIn(n.i)) return g.say('Put the line in this scene first');
          go(at);
          paint();
        });
        const lens = [
          [0, 'To the end'],
          ...[1, 2, 4, 8, 16, 32].filter(x => x <= beatsIn(n.i) - w.at).map(x => [x, beats(x)]),
        ];
        const len = w.whole ? 0 : w.len;
        if (!lens.some(x => x[0] === len)) lens.push([len, beats(len)]);
        return [
          pick('Lasts', lens, len, v => trim('OUT', v ? w.at + v : beatsIn(n.i))),
          (o.kind === 'TEXT' || o.kind === 'LYRICS') &&
            words(o.kind === 'TEXT' ? 'It says' : 'If nothing is sung', o.text || '',
              text => DV.run('film.thingSet', { i: n.i, id: DV.ref(n.i, o.id), set: { text } })),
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
          clip && o.fit > 0 && none('Choose Its own time to set the speed'),
          clip && !o.fit &&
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
              [[0, 'Its own time'], ...fits.map(x => [x, 'Once in ' + beats(x)])],
              o.fit || 0,
              v => on('film.rate', { fit: v })
            ),
          clip &&
            pick('At its end', Object.entries(LOOP), o.loop || 'LOOP', v => on('film.rate', { loop: v })),
          film?.state === 'lost'
            ? none('Add this film again from your device')
            : film && source(o, long),
          atLine('Trim start', at => at < w.end - 0.03 ? trim('IN', at)
            : g.say('Put the line before the end of the clip')),
          atLine('Trim end', at => at > w.at + 0.03 ? trim('OUT', at)
            : g.say('Put the line after the start of the clip')),
          atLine('Move to line', at => move(at, o.layer)),
          w.at > 0 && !overlaps(n.sc, o.layer, w.at - 1 / 32, w.at, o).length &&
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
          keys = (o.keys || []).filter(k => k.at >= 0 && k.at <= span(o, n.i).len),
          here = keys.find(k => Math.abs(k.at - at) < 1 / 32);
        const moved = (o.keys || []).length || A.film.POSE.some(k => o.start[k] !== o.end[k]),
          keyed = st.keys === identity(n) || !!moved;
        const set = k => (v, id) =>
          keyed
            ? keyPose(at, { [k]: v }, id)
            : on('film.thingSet', { set: { start: { [k]: v }, end: { [k]: v } } }, id);
        const go = way => {
          const l = keys.map(k => k.at).filter(x => (way < 0 ? x < at - 0.03 : x > at + 0.03)),
            to = way < 0 ? Math.max(...l) : Math.min(...l);
          if (l.length) {
            // At its very end a clip is no longer shown. Stop a hair before, which is still on that key.
            const w = span(o, n.i), inside = Math.min(to, Math.max(0, w.len - 0.004));
            seek(starts()[n.i] + (w.at + inside) / 4);
            paint();
          }
        };
        return [
          lamp(
            'Moves',
            keyed,
            () => {
              if (!keyed) st.keys = identity(n);
              else {
                st.keys = '';
                on('film.thingSet', { set: { keys: [], start: copy(p), end: copy(p) } });
              }
            },
            'Set a key at the line. Turning Moves off clears the keys and keeps this pose'
          ),
          ...MOVE.map(([k, label, lo, hi, icon, hue]) =>
            knob(k, label, p[k] ?? (k === 'scale' || k === 'opacity' ? 100 : 0), lo, hi, set(k), {
              def: k === 'x' || k === 'y' ? 50 : k === 'rot' ? 0 : 100,
              icon, hue, mid: k === 'rot',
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
              if (here) on('film.key', { at, off: true });
              else keyPose(at, {}, '');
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
            v => move(span(o, n.i).at, v)
          ),
          pick(
            'Over the rest',
            VE.BLEND_MODES.map(v => [v, BLEND[v] || g.nice(v)]),
            o.blend,
            v => on('film.thingSet', { set: { blend: v } })
          ),
          pick('Wipe in', [
            ['NONE', 'None'], ['LEFT', 'From left'], ['RIGHT', 'From right'],
            ['UP', 'From below'], ['DOWN', 'From above'], ['IRIS', 'Iris'], ['BLINDS', 'Blinds'],
          ], o.wipeIn || 'NONE', wipeIn => on('film.thingSet', { set: { wipeIn } })),
          fade('fadeIn', 'Fade in'),
          fade('fadeOut', 'Fade out'),
          o.wipeIn !== 'NONE' && none('Overlap another clip behind this one for ' +
            beats(Math.max(1, o.fadeIn || 2)) + ' to wipe between them.'),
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
          spec = f?.knobs && window.S88VideoGlitch.specs('effect').find(q => q.id === x.type),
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
                  tools.querySelector('[data-k="Effect:' + st.slot + '"]')?.focus();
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
          spec && presets(spec, x.set, settings =>
            on('film.fx', { slot: st.slot, set: settings })),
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
            none('Choose another effect or take this one off'),

        ];
      },
      sound(o) {
        if (o.kind !== 'CLIP' || o.tapePrint) return [none('Choose a film to use its sound')];
        const film = window.S88Footage.film(o.clip),
          has = film.state !== 'lost' && film.card && film.card.sound;
        return [
          button('Put its sound in the song', itsSound, { icon: 'audio', off: !has }),
          none(
            has
              ? 'Copy the first pass to its own track at the original speed. Later edits stay separate.'
              : 'Choose a film with sound or add a recording in Song'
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
        const control = q => {
          const value = t.set?.[q.id] ?? q.default;
          const change = (v, id) => set('set')({ [q.id]: v }, id);
          return q.choices
            ? pick(q.label, q.choices.map(v => [v, v]), value, change)
            : knob('t' + q.id, q.label, value, q.min, q.max, change,
                { def: q.default, step: q.step, about: q.words });
        };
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
                  if (c.id !== t.mode) DV.run('film.change', { i: n.i, set: { mode: c.id } });
                  paint();
                  tools.querySelector('[data-k="ed.change"]')?.focus();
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
            !lib && !['DIP BLACK', 'DIP WHITE', 'SLIDE L', 'ZOOM', 'CROSSFADE'].includes(t.mode) &&
            knob('tsoft', broken ? 'Spread' : 'Soft edge', t.soft ?? 24, 0, 100, set('soft'), { def: 24 }),
          lib && presets(lib, t.set, set('set')),
          ...(lib ? lib.controls.map(control) : []),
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
    const waiting = new WeakSet();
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
            'Choose a clip below. Drag its ends to trim, or use Cut. ' +
            'Use Blend for a clip wipe or the diamond for a scene wipe. ' +
            'For words, choose Titles and lyrics on the shelf.'
          )
        );
        return;
      }
      if (o.kind === 'CLIP' && !o.tapePrint) {
        const film = window.S88Footage.film(o.clip);
        if (film.state === 'opening' && !waiting.has(film)) {
          waiting.add(film);
          film.opened.then(() => {
            if (!gone && chosen()?.clip === o.clip) paint();
          });
        }
      }
      const w = span(o, n.i);
      const stack = overlaps(n.sc, o.layer, w.at, w.end);
      const list = stack.length > 1 && pick('Clip list',
        stack.map(x => [x.id, g.nice(x.name) + ' · beat ' + (span(x, n.i).at + 1)]),
        o.id, id => VA({ do: 'video_pick', scene: n.i, id }));
      tools.replaceChildren(
        h('b', { class: 'v-what', title: o.name }, g.nice(o.name)),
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
        h('div', { class: 'v-row' }, list, TOOLS[st.tab](o, n).filter(Boolean))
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
        secs = x => (map ? map.at(x * 16) : (x * 240) / (S().bpm || 120)),
        songBar = Math.min(st.bar, all() - 1e-4);
      return {
        secs,
        selScene: now().i,
        selObjId: '',
        scrubFrac: 0,
        syncPlayhead: true,
        playing: true,
        songBar,
        // The words sung and the patches, as the drawer and the export have them.
        lyrics: window.S88Video.lyrics(S(), songBar),
        audio: {
          cv: window.S88NewSchool.clock(S(), songBar),
          level: M.level ? M.level() : 0.3,
          bpm: S().bpm,
        },
        song: S(),
      };
    };
    const draw = () => VE.renderFrame(project(), look(), stage, null);
    /** what is seen at the line, so that a hand on the picture takes hold of nothing hidden */
    const seen = p => {
      const film = project(), sc = film.scenes[p.i], layers = sc.layers || [];
      const solo = layers.some(l => l.solo);
      const shown = sc.objects.filter(o => {
        const l = layers[o.layer] || {};
        return !l.mute && (!solo || l.solo) && VE.timeOf(o, sc, p.beat / beatsIn(p.i)).on;
      });
      return { ...film, scenes: film.scenes.map(x => (x === sc ? { ...sc, objects: shown } : x)) };
    };
    // One hand at a time: what lets go of the drag there is, if any. Closing the room calls it, since what is let go of
    // after that is never heard here, and the whole page waits while P.dragging is set.
    let letGo = null, owed = false;
    // (a thing with room round it is moved by hand on the picture, at the line where it has keys)
    stage.addEventListener('pointerdown', e => {
      if (e.button || e.isPrimary === false) return;
      letGo?.();
      stage.focus({ preventScroll: true });
      const r = stage.getBoundingClientRect(),
        p = place(st.bar),
        X = q => (q.clientX - r.left) / r.width,
        Y = q => (q.clientY - r.top) / r.height;
      const hit = VE.hitTestObject(seen(p), p.i, p.beat / beatsIn(p.i), X(e) * 384, Y(e) * 216);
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
      const moves = (o.keys || []).length > 0 || st.keys === identity(now()) ||
        A.film.POSE.some(k => o.start[k] !== o.end[k]);
      stage.setPointerCapture(e.pointerId);
      P.dragging = true;
      let moved = false;
      stage.onpointermove = q => {
        // A shaky press moves nothing. Once it moves, it can be put back where it was.
        if (!moved && Math.hypot(X(q) - x0, Y(q) - y0) < 0.008) return;
        moved = true;
        const to = {
          x: Math.round(clamp(pose.x + (X(q) - x0) * 100, -50, 150) * 10) / 10,
          y: Math.round(clamp(pose.y + (Y(q) - y0) * 100, -50, 150) * 10) / 10,
        };
        if (moves) keyPose(at, to, id);
        else on('film.thingSet', { set: { start: to, end: to } }, id);
        stale = true;
      };
      letGo = () => {
        stage.onpointermove = stage.onpointerup = stage.onpointercancel = null;
        P.dragging = false;
        letGo = null;
        paint();
      };
      stage.onpointerup = stage.onpointercancel = letGo;
    });

    // ===================================================================== the bars
    const lanes = h('div', { class: 'v-lanes' }),
      head = h('i', { class: 'v-head', 'aria-hidden': 'true' });
    const time = h(
      'section',
      { class: 'rcard v-time', 'aria-label': 'The song\u2019s bars', 'data-scroll': 'ed.time' },
      lanes
    );
    let labelWidth = 76;
    const tall = () => (PHONE.matches ? 44 : 46);
    const X = bar => labelWidth + bar * st.wide;
    const seek = (bar, reveal = true) => {
      st.bar = clamp(bar, 0, all() - 1e-3);
      // The transport takes whole bars. The editor keeps the exact beat.
      if (g.playing()) g.goBar(Math.floor(st.bar));
      else C.exec('transport.locate', { bar: Math.floor(st.bar) });
      stale = true;
      follow(reveal);
    };
    const follow = (reveal = false) => {
      head.style.transform = 'translateX(' + X(st.bar) + 'px)';
      const bar = Math.floor(st.bar + 1e-6) + 1;
      const beat = 1 + Math.floor((st.bar + 1e-6) * 4) % 4;
      clock.textContent = 'Bar ' + bar + '.' + beat;
      const ruler = lanes.querySelector('.v-ruler');
      ruler.setAttribute('aria-valuenow', (st.bar * 4 + 1).toFixed(2));
      const part = Math.floor((st.bar * 4 + 1e-6) * 4) % 4;
      ruler.setAttribute('aria-valuetext', 'Bar ' + bar + ', beat ' + (beat + part / 4));
      if (!reveal && !g.playing()) return;
      const x = X(st.bar) - time.scrollLeft;
      if (x > time.clientWidth - 60 || x < labelWidth)
        time.scrollLeft = X(st.bar) - labelWidth - 40;
    };
    // A press on the bars does not take the focus. End the typing here, while its clip is still the chosen one.
    const typed = () => {
      const field = document.activeElement;
      if (tools.contains(field) && field.matches('input[type=text]')) field.blur();
    };
    const scrub = e => {
      if (e.button) return;
      letGo?.();
      typed();
      e.preventDefault();
      const row = e.currentTarget,
        at = q => (q.clientX - lanes.getBoundingClientRect().left - labelWidth) / st.wide;
      row.setPointerCapture(e.pointerId);
      P.dragging = true;
      const locate = q => {
        const beat = snapped(at(q) * 4);
        // Do not scroll the ruler under a finger near the edge.
        seek(Math.min(beat, all() * 4 - (st.snap || 1 / 16)) / 4, false);
      };
      locate(e);
      row.onpointermove = locate;
      letGo = () => {
        row.onpointermove = row.onpointerup = row.onpointercancel = null;
        P.dragging = false;
        letGo = null;
        paint();
      };
      row.onpointerup = row.onpointercancel = letGo;
    };
    /** a clip moved, or one of its ends: at once with a mouse, after a moment's hold with a finger, which scrolls until then */
    const grab = (e, i, o, edge) => {
      if (e.button || e.isPrimary === false) return;
      e.stopPropagation();
      letGo?.();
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
        if (!live || q.pointerId !== e.pointerId) return;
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
          d = snapped(w.at + beat);
          if (Math.abs(q.clientX - x0) < 4) d = w.at;
          down = clamp(o.layer + Math.round((q.clientY - y0) / tall()), 0, 3) - o.layer;
          b.style.left = X(starts()[i] + moveTo(o, i, d) / 4) + 'px';
          b.style.transform = 'translateY(' + down * tall() + 'px)';
        }
      };
      // (held here and not by P.dragging, which stops the whole page: a finger may only be scrolling)
      letGo = () => {
        clearTimeout(timer);
        document.removeEventListener('pointermove', go);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        b.removeEventListener('touchmove', hold);
        P.dragging = false;
        b.classList.remove('held');
        letGo = null;
      };
      const up = q => {
        if (q.pointerId !== e.pointerId) return;
        letGo?.();
        if (q.type === 'pointercancel') {
          if (moved || owed) paint();
          return;
        }
        st.seam = false;
        VA({ do: 'video_pick', scene: i, id: o.id });
        if (moved && edge) trim(edge, d);
        else if (moved) move(d, o.layer + down);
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
          'data-k': 'ed.clip.' + i + '.' + o.id,
          'aria-label':
            g.nice(o.name) + ', ' + g.nice(project().scenes[i].name) +
            ', ' +
            LAYERS[o.layer].toLowerCase() +
            ', from beat ' +
            (w.at + 1) +
            ' for ' +
            beats(w.len),
          'aria-pressed': String(mine),
          'aria-description': 'Choose to edit. Use the arrows to move the line and S to split.',
          style: {
            left: X(x0 + w.at / 4) + 'px',
            width: Math.max(6, wide) + 'px',
            top: o.layer * tall() + 'px',
          },
          onpointerdown: e => grab(e, i, o, ''),
          onclick: e => {
            // Screen readers can activate a button without a pointer event.
            if (!e.detail) {
              st.seam = false;
              VA({ do: 'video_pick', scene: i, id: o.id });
              paint();
              tools.querySelector('.v-tabs, .pl-seg [aria-pressed=true]')?.focus();
            }
          },
          onkeydown: e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            e.currentTarget.click();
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
      // The ruler and the pointer need the same origin at large text sizes.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      labelWidth = Math.max(76, Math.ceil(rem * 4.75));
      lanes.style.setProperty('--head', labelWidth + 'px');
      const p = project(),
        l = starts(),
        n = all(),
        W = X(n) + 60,
        each = st.wide >= rem * 2.5 ? 1 : st.wide >= rem * 1.25 ? 2 : 4,
        cur = now();
      const ruler = h(
        'div',
        {
          class: 'v-ruler', onpointerdown: scrub, role: 'slider', tabindex: 0,
          'data-k': 'ed.ruler', 'aria-label': 'Playhead in beats',
          'aria-valuemin': 1, 'aria-valuemax': n * 4 + 1,
          onkeydown: e => {
            if (e.key !== 'Home' && e.key !== 'End') return;
            e.preventDefault();
            seek(e.key === 'Home' ? 0 : n - (st.snap || 0.25) / 4);
            paint();
          },
        },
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
                  seek(l[i]);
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
          style: { height: tall() * 4 + 'px', '--bar': st.wide + 'px' },
          onpointerdown: e => {
            if (e.button || e.target !== rows) return;
            typed();
            st.seam = false;
            VA({
              do: 'video_pick',
              scene: place((e.clientX - lanes.getBoundingClientRect().left - labelWidth) / st.wide).i,
            });
            if (e.pointerType !== 'touch') scrub(e);
            else paint();
          },
        },
        LAYERS.map((name, k) =>
          h('b', { class: 'v-name', style: { top: k * tall() + 'px', height: tall() + 'px' } }, name)
        ),
        p.scenes.map((sc, i) => sc.objects.filter(o => within(o, i)).map(o => block(o, i, l[i])))
      );
      lanes.style.width = W + 'px';
      lanes.replaceChildren(ruler, scenes, rows, head);
      follow();
    };

    // ===================================================================== the top
    const clock = h('span', { class: 'v-clock' }),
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
              'aria-label': 'Snap to',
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
        button('Export', () => {
          g.enter('room:export');
          g.say('Choose Video. Turn off The song for just the film');
        }, { say: 'Choose Video in Export to save the film' }),
        chooser
      );
    };

    const middle = h('div', { class: 'v-middle' }, bin, view);
    el.append(top, tools, middle, time);
    function paint() {
      if (gone || P.dragging || !el.isConnected) return;
      // A clip under a finger must stay the one on the page, or the hand moves nothing. It is drawn when let go.
      if (letGo) return void (owed = true);
      owed = false;
      // A background redraw must not replace a title while it is being typed.
      if (tools.contains(document.activeElement) && document.activeElement.matches('input[type=text]'))
        return;
      const at =
        document.activeElement && el.contains(document.activeElement) && document.activeElement.dataset.k;
      st.bar = clamp(st.bar, 0, all() - 1e-3);
      el.classList.toggle('adding', st.bin);
      paintTop();
      paintTools();
      paintTime();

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
        if (was) paint();
        was = playing;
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
    // Wait for clip durations too. Otherwise a fast first tap fills the scene.
    const cards = window.S88Footage.library().catch(() => {
      if (!gone) g.say('Clips did not load. Add footage from your device');
      return [];
    });
    Promise.all([VP.things(), mine(), cards]).then(([l]) => {
      if (gone) return;
      shelf = l.map(t => ({ ...t, group: t.group.startsWith('Solids') ? 'Solids' : t.group }));
      if (!groups().includes(st.shelf)) st.shelf = 'Clips';
      paintBin();
    });
    paintBin();
    paint();
    follow(true);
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
        letGo?.();
        // (a dial's drag as well: it goes with the room, and its end is not heard)
        P.dragging = false;
        st.bin = false;
        // The drawer chooses clips, not wipes: the clip chosen there is what opens next.
        st.seam = false;
        g.X.film.on = false;
        window.removeEventListener('video-picture', came);
      },
      keys(e) {
        if (P.dragging || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey ||
            e.target.isContentEditable ||
            e.target.closest?.('input, select, textarea, [role="textbox"], .pl-pop, [role="dialog"]'))
          return false;
        if (e.key === 's') split();
        else if (e.key === 'Delete' || e.key === 'Backspace') {
          if (!e.repeat) takeOut();
        } else if (/^Arrow(Left|Right)$/.test(e.key) ||
            (e.target.matches?.('.v-ruler') && /^Arrow(Up|Down)$/.test(e.key))) {
          const dir = /Left|Down/.test(e.key) ? -1 : 1;
          seek(st.bar + dir * (e.shiftKey ? 1 : (st.snap || 0.25) / 4));
          paint();
        } else return false;
        return true;
      },
    };
  };
})();
