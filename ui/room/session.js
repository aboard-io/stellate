// THE ROOM SESSION SHEET (docs/ONE-SONG.md): a score stand / cue chart inside the Room.
// Shows sections in order, loops per player, what plays now and next, bar-quantized loop switching,
// adding/copying/naming/reordering sections, and preparing a section for a take.
// Pure view: every edit runs commands in ui/os/app/session.js, arrange.js, notes.js.
(function (root) {
'use strict';
const msg = root.S88L10n?.t || (id => id);

/** `dock` is the bar of buttons along the bottom of the Room.
 * @param {{ stage: HTMLElement, dock: HTMLElement, run: Function, host: any, onFocusSlot?: Function, chosenSlot?: () => number }} opts */
function make({ stage, dock, run, host, onFocusSlot, chosenSlot }) {
  const { S88: M, S88App: A, S88C: C, S88Plain: P } = root;
  const { h } = P;
  let open = false;
  let lastKey = '';

  const toggleBtn = h('button', {
    type: 'button',
    class: 'rh-sign',
    'data-k': 'room.session',
    'aria-expanded': 'false',
    title: msg('session-open-tip'),
    onclick: () => setOpen(!open),
  }, h('span', null, msg('session-sheet')));

  const openBuilder = () => {
    const sl = chosenSlot ? chosenSlot() : -1;
    if (sl >= 0 && C.when('builder.open', { slot: sl })) C.exec('builder.open', { slot: sl });
    if (host && host.enter) host.enter('lab:machine-builder');
  };
  const builderBtn = h('button', {
    type: 'button',
    class: 'rh-sign',
    'data-k': 'room.builder',
    title: msg('builder-open-room-tip'),
    onclick: openBuilder,
  }, h('span', null, msg('builder-short')));

  const panel = h('aside', {
    class: 'rs-sheet',
    role: 'region',
    'aria-label': msg('session-sheet'),
    hidden: true,
  });

  // Prevent pointer/wheel events on the sheet from orbiting the 3D Room camera behind it.
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove']) {
    panel.addEventListener(ev, e => e.stopPropagation(), { passive: ev !== 'pointerdown' });
  }

  dock.append(builderBtn, toggleBtn);
  stage.append(panel);

  function setOpen(v) {
    open = !!v;
    A.roomUi ||= {};
    A.roomUi.session = open;
    panel.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', String(open));
    toggleBtn.dataset.on = open ? '1' : '0';
    if (open) { lastKey = ''; paint(true); }
  }

  function renameSection(k, curName) {
    const next = root.prompt ? root.prompt(msg('session-name-prompt'), curName) : '';
    if (next && next.trim()) {
      run('session.name', { k, value: next.trim() });
      paint(true);
    }
  }

  function paint(force = false) {
    if (A.roomUi?.session != null && !!A.roomUi.session !== open) {
      open = !!A.roomUi.session;
      panel.hidden = !open;
      toggleBtn.setAttribute('aria-expanded', String(open));
      toggleBtn.dataset.on = open ? '1' : '0';
    }
    if (!open) return;
    const pos = M.heardSteps ? M.heardSteps() : 0;
    const st = A.sessionState ? A.sessionState(M.song, pos) : null;
    if (!st) return;
    const key = JSON.stringify([
      M.song.name, M.song.bpm, st.bar, st.activeK,
      st.sections.map(q => [q.k, q.name, q.bars, q.playing, q.next]),
      st.players.map(p => [p.t, p.name, p.slot, p.body, p.mute, p.solo, p.playingPat, p.queuedPat, p.patterns.map(x => [x.name, x.notes])]),
      A.playing?.() ? 1 : 0,
    ]);
    if (!force && key === lastKey) return;
    lastKey = key;

    const head = h('div', { class: 'rs-head' },
      h('div', { class: 'rs-title' },
        h('b', null, M.song.name || msg('session-sheet')),
        h('small', null, msg('hud-session-bpm-bar', { bpm: Math.round(M.song.bpm || 120), bar: msg('sticky-bar', { bar: st.bar + 1 }) })),
      ),
      h('div', { class: 'rs-head-acts' },
        h('button', {
          type: 'button', class: 'rs-btn rs-rec', 'data-k': 'session.record',
          title: msg('session-record-tip'),
          onclick: () => {
            const t = host?.selectedTrack?.() ?? st.players[0]?.t ?? 0;
            run('session.record', { t });
            paint(true);
          },
        }, msg('session-record')),
        h('button', {
          type: 'button', class: 'rs-btn', 'data-k': 'session.add',
          title: msg('sheet-loop-add'),
          onclick: () => { run('section.add', {}); paint(true); },
        }, msg('sheet-loop-add')),
        h('button', {
          type: 'button', class: 'rs-btn rs-close', 'data-k': 'session.close',
          'aria-label': msg('app-close'),
          onclick: () => setOpen(false),
        }, '\u00d7'),
      ),
    );

    const secRow = h('div', { class: 'rs-sections', role: 'list', 'aria-label': msg('session-sections') },
      st.sections.map(sec => {
        const badge = sec.playing ? msg('session-now') : sec.next ? msg('session-next') : '';
        return h('div', {
          class: 'rs-sec' + (sec.playing ? ' is-now' : '') + (sec.next ? ' is-next' : ''),
          role: 'listitem',
          'data-k': 'sec.' + sec.k,
        },
        h('div', { class: 'rs-sec-top' },
          h('button', {
            type: 'button', class: 'rs-sec-go',
            title: msg('session-launch-tip'),
            onclick: () => {
              if (A.playing?.() && C.when('section.launch', { k: sec.k })) run('section.launch', { k: sec.k });
              else run('transport.locate', { bar: sec.from });
              paint(true);
            },
          },
          h('strong', null, sec.name),
          h('span', { class: 'rs-bars' }, msg('hud-session-bars', { count: sec.bars })),
          badge ? h('em', { class: 'rs-badge' }, badge) : null,
          ),
        ),
        h('div', { class: 'rs-sec-acts' },
          h('button', {
            type: 'button', class: 'rs-mini', 'aria-label': msg('session-name'),
            title: msg('session-name'),
            onclick: () => renameSection(sec.k, sec.name),
          }, msg('session-rename-short')),
          h('button', {
            type: 'button', class: 'rs-mini', 'aria-label': msg('session-copy'),
            title: msg('session-copy'),
            onclick: () => { run('section.copy', { k: sec.k }); paint(true); },
          }, msg('session-copy-short')),
          h('button', {
            type: 'button', class: 'rs-mini', 'aria-label': msg('session-move-left'),
            disabled: sec.k <= 0,
            onclick: () => { run('section.move', { k: sec.k, to: sec.k - 1 }); paint(true); },
          }, '\u2190'),
          h('button', {
            type: 'button', class: 'rs-mini', 'aria-label': msg('session-move-right'),
            disabled: sec.k >= st.sections.length - 1,
            onclick: () => { run('section.move', { k: sec.k, to: sec.k + 1 }); paint(true); },
          }, '\u2192'),
          st.sections.length > 1 ? h('button', {
            type: 'button', class: 'rs-mini rs-del', 'aria-label': msg('app-remove'),
            onclick: () => { run('section.remove', { k: sec.k }); paint(true); },
          }, '\u00d7') : null,
        ));
      }),
    );

    const playersBox = h('div', { class: 'rs-players', role: 'list', 'aria-label': msg('session-players') },
      st.players.map(pl => h('div', { class: 'rs-player', role: 'listitem', 'data-track': pl.t },
        h('div', { class: 'rs-pinfo' },
          h('button', {
            type: 'button', class: 'rs-pname',
            onclick: () => {
              root.S88C.front({ track: pl.t });
              host?.changed?.(pl.t);
              if (pl.slot >= 0 && onFocusSlot) onFocusSlot(pl.slot);
            },
          }, h('strong', null, pl.name), h('small', null, pl.slot < 0 ? msg('session-unseated') : pl.body)),
          h('div', { class: 'rs-pmix' },
            h('button', {
              type: 'button', class: 'rs-mini' + (pl.mute ? ' is-on' : ''),
              'aria-pressed': String(pl.mute),
              onclick: () => { run('track.mute', { t: pl.t }); paint(true); },
            }, msg('mixer-m')),
            h('button', {
              type: 'button', class: 'rs-mini' + (pl.solo ? ' is-on' : ''),
              'aria-pressed': String(pl.solo),
              onclick: () => { run('track.solo', { t: pl.t }); paint(true); },
            }, msg('mixer-s')),
          ),
        ),
        h('div', { class: 'rs-loops' },
          ...pl.patterns.map(pat => {
            const isNow = pat.p === pl.playingPat;
            const isNext = pat.p === pl.queuedPat && !isNow;
            return h('button', {
              type: 'button',
              class: 'rs-pad' + (isNow ? ' is-now' : '') + (isNext ? ' is-next' : '') + (pat.notes ? ' has-notes' : ''),
              'aria-pressed': String(isNow),
              'data-k': 'loop.' + pl.t + '.' + pat.p,
              onclick: () => { run('session.switch', { t: pl.t, p: pat.p, k: st.activeK }); paint(true); },
            }, h('b', null, pat.name), h('small', null, isNow ? msg('session-now') : isNext ? msg('session-next') : (pat.notes ? pat.notes + 'n' : '')));
          }),
          h('button', {
            type: 'button', class: 'rs-pad rs-add-loop',
            'aria-label': msg('session-new-loop'),
            onclick: () => {
              const t = pl.t, k = st.activeK, value = pl.patterns.length;
              const len = pl.patterns[pl.playingPat]?.len || 16;
              if (run('cell.newNotes', { t,k,len,open:false }) !== false) {
                root.S88C.front({ track: t });
                if (A.playing()) run('pattern.queue', { t,value,light:true });
                paint(true);
              }
            },
          }, '+'),
        ),
      )),
    );

    panel.replaceChildren(head, secRow, playersBox);
  }

  return {
    paint,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!open),
    isOpen: () => open,
    off() { toggleBtn.remove(); builderBtn.remove(); panel.remove(); },
  };
}

root.S88RoomSession = { make };
})(window);
