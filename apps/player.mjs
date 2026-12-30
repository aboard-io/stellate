import { t } from '../kits/locale-kit/index.mjs';
import { createApp, mountShell } from '../kits/app-kit/index.mjs';
import { listenMidi } from '../kits/performance-kit/index.mjs';
import { midi, studioLink } from '../kits/publish-kit/index.mjs';
import { scorePage, prepareScoreFont, scoreFonts } from '../kits/notation-kit/index.mjs';
import { audioSession } from './audio.mjs';
import { display } from './display.mjs';

const $ = (selector) => document.querySelector(selector);
const main = $('main');
const status = (message) => {
  $('[role=status]').textContent = message;
};
function save(name, bytes) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
function accepts(app, state) {
  const s = { ...app.defaults, ...state };
  if (!integer(s.bpm, 60, 180) || Object.keys(s).length !== Object.keys(app.initial).length) return false;
  for (const [k, value] of Object.entries(app.initial)) {
    if (k === 'bpm') continue;
    const v = s[k];
    if (k === 'sequence') {
      if (!Array.isArray(v) || v.length !== 16 || !v.every((n) => integer(n, -1, 12))) return false;
    } else if (k === 'notes') {
      if (
        !Array.isArray(v) ||
        v.length > 512 ||
        !v.every(
          (n) =>
            n &&
            Object.keys(n).length === 4 &&
            integer(n.n, 36, 96) &&
            integer(n.s, 0, 63) &&
            integer(n.l, 1, 64 - n.s) &&
            integer(n.v, 1, 127),
        )
      )
        return false;
    } else if (typeof value === 'number') {
      if (!integer(v, 0, 100)) return false;
    } else if (
      typeof v !== 'string' ||
      v.length > 64 ||
      !(k.startsWith('line') || k === 'lyrics' || app.choices?.[k]?.includes(v))
    )
      return false;
  }
  return true;
}
async function mount() {
  const manifest = await fetch('app.json').then((r) => r.json());
  const app = await import(new URL(manifest.entry, location.href));
  const shared = location.hash.startsWith('#record=');
  let storage;
  try {
    if (!shared) storage = localStorage;
  } catch {}
  const session = createApp({
    manifest,
    initial: app.initial,
    storage,
    accept: (s) => accepts(app, s),
    onError: (e) => status(e.message),
  });
  if (shared) session.load(decodeURIComponent(location.hash.slice(8)));
  const color = manifest.color;
  main.style.setProperty('--accent', color);

  const keys = 'awsedftgyhujk';
  const keyboard = app.source || app.initial.notes;
  let editing = false;
  let project,
    selected = 0,
    generation = 0,
    playing = false,
    capture,
    frame;
  const current = () => ({ ...app.defaults, ...session.state });
  const change = (key, value, gesture) =>
    session.edit(app.update ? app.update(current(), key, value) : { ...current(), [key]: value }, gesture);
  const shell = await mountShell(main, {
    title: manifest.title,
    about: manifest.about,
    home: '../',
    change(key, value, id) {
      editing = typeof value === 'number';
      try {
        change(key, value, id);
      } catch (e) {
        fail(e);
      } finally {
        editing = false;
      }
    },
  });
  session.onClose(() => shell.dispose());
  await app.prepare?.();
  const { h, action, sign } = shell.plain;
  const button = (id, label, symbol, variant) => action(label, { id }, { symbol, variant });
  shell.header.append(
    h(
      'div',
      { class: 'ak-row' },
      button('undo', t('tree-undo'), 'undo'),
      button('redo', t('tree-redo'), 'redo'),
    ),
    h(
      'div',
      { class: 'ak-row' },
      button('save', t('tree-save'), 'save'),
      button('load', t('tree-load'), 'folder'),
    ),
    h('input', { hidden: true, type: 'file', accept: '.json', id: 'file' }),
    button('daw', 'Open in DAW', 'right', 'primary'),
  );
  const canvas = h('canvas', { width: 800, height: 400, 'aria-label': 'Playback monitor' });
  shell.monitor.prepend(canvas);
  const tempo = shell.slider('bpm', {
    label: t('tree-tempo'),
    min: 60,
    max: 180,
    step: 1,
    value: current().bpm,
    def: app.initial.bpm,
    format: (v) => v + ' BPM',
    hue: 'time',
  });
  tempo.id = 'tempo';
  // Monitor gain belongs to this listening session, outside the song and its undo history.
  const audio = audioSession(session, (peak) => monitor.style.setProperty('--m', peak));
  const monitor = shell.plain.control({
    label: 'Monitor',
    k: 'level',
    id: 'monitor',
    up: false,
    meter: true,
    hue: 'level',
    about: 'Listening volume only. WAV export keeps the original mix.',
    min: 0,
    max: 100,
    step: 1,
    def: 100,
    value: 100,
    format: (v) => v + '%',
    set: audio.volume,
  });
  shell.transport.append(
    button('play', t('tree-play'), 'play', 'primary'),
    tempo,
    monitor,
    h('span', { role: 'status' }, 'Ready'),
  );
  if (keyboard) {
    const piano = shell.keyboard(keys);
    piano.id = 'keys';
    for (const el of piano.querySelectorAll('[data-pn]')) el.dataset.key = el.dataset.pn - 60;
    shell.monitor.append(
      h('div', { class: 'ak-row' }, h('b', null, 'Play keys'), button('midi', 'Connect MIDI', 'midi')),
      piano,
    );
  }
  if (app.source)
    shell.monitor.append(
      h(
        'div',
        { class: 'ak-row' },
        h('b', null, 'Sequence'),
        'Choose a key, then tap a step to place it or remove it.',
      ),
      h('div', { id: 'steps', dir: 'ltr' }),
    );
  shell.footer.append(button('wav', 'WAV', 'export'), button('mid', 'MIDI', 'export'));
  if (app.source) shell.footer.append(button('spl', 'A · Instrument SPL', 'export'));
  shell.footer.append(
    button('reset', t('tree-reset'), 'back'),
    h('details', { id: 'sheet' }, h('summary', null, 'Sheet music'), h('div', { id: 'score', dir: 'ltr' })),
  );
  const draw = display(canvas, app, color);
  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    audio.stop();
    playing = false;
    if (capture) {
      capture.cancel();
      capture = null;
      $('#record').replaceChildren(sign('record'), 'Record four bars');
    }
    $('#play').replaceChildren(sign('play'), t('tree-play'));
    status('Ready');
    if (project) draw(current(), project);
  }
  async function play() {
    stop();
    playing = true;
    const id = generation,
      state = current();
    $('#play').replaceChildren(sign('stop'), t('tree-stop'));
    status('Rendering…');
    await audio.unlock();
    if (id !== generation) return;
    const channels = await audio.render(project);
    if (id !== generation) return;
    const time = audio.play(channels);
    status('Playing');
    function tick() {
      const t = time();
      if (t >= channels[0].length / 48000) return stop();
      draw(state, project, t, channels[0]);
      frame = requestAnimationFrame(tick);
    }
    tick();
  }
  function render(state) {
    const s = { ...app.defaults, ...state };
    stop();
    project = app.project(s);
    if (!editing) {
      const ui = {
        h,
        action,
        menu: shell.picker,
        choices: (key, label, items) => shell.choice(key, label, items, s[key]),
        slider: (key, label, options) =>
          shell.slider(key, {
            label,
            min: 0,
            max: 100,
            step: 1,
            value: s[key],
            def: app.initial[key],
            ...options,
          }),
        text: (key, label) =>
          h(
            'label',
            { class: 'ak-field' },
            h('b', null, label),
            h('input', { type: 'text', maxlength: 64, 'data-edit': key, value: s[key] }),
          ),
      };
      const focus = document.activeElement?.dataset.k;
      const expanded = new Map(
        [...shell.panel.querySelectorAll('details')].map((d) => [
          d.querySelector('summary').textContent,
          d.open,
        ]),
      );
      if (app.builder) {
        shell.tools.replaceChildren(...app.builder(s, ui));
        $('#spl').hidden = !app.source(s);
      }
      shell.panel.replaceChildren(...app.panel(s, ui));
      for (const d of shell.panel.querySelectorAll('details'))
        d.open = expanded.get(d.querySelector('summary').textContent) ?? d.open;
      if (s.sequence)
        $('#steps').replaceChildren(
          ...s.sequence.map((v, i) =>
            action(
              v < 0 ? '·' : keys[v].toUpperCase(),
              {
                'data-step': i,
                'data-k': 'step' + i,
                'aria-label': 'Step ' + (i + 1),
                'aria-pressed': String(v >= 0),
              },
              { variant: 'toggle' },
            ),
          ),
        );
      if (focus) main.querySelector('[data-k="' + CSS.escape(focus) + '"]')?.focus({ preventScroll: true });
    }
    tempo.sees(s.bpm);
    draw(s, project);
    if ($('#sheet').open) score();
  }
  const preference = 's88.score.font';
  let font = 'bravura',
    request = 0;
  const fontButton = action('Bravura', { id: 'score-font', 'aria-haspopup': 'menu' });
  $('#score').before(fontButton);
  async function chooseFont(id, save) {
    const ticket = ++request;
    try {
      await prepareScoreFont(id);
    } catch {
      if (ticket !== request) return;
      status('Score font unavailable. Using Bravura.');
      id = 'bravura';
      save = false;
    }
    if (ticket !== request) return;
    font = id;
    fontButton.replaceChildren(scoreFonts.find((f) => f.id === font).name, shell.plain.icon('down', 14));
    if (save)
      try {
        localStorage.setItem(preference, id);
      } catch {}
    if ($('#sheet').open) score();
  }
  fontButton.onclick = () =>
    shell.plain.menu(
      fontButton,
      scoreFonts.map((f) => ({ label: f.name, on: font === f.id, go: () => chooseFont(f.id, true) })),
      { label: t('score-font') },
    );
  let width = 0;
  const resize = new ResizeObserver(() => {
    if ($('#sheet').open && width !== $('#score').clientWidth) score();
  });
  resize.observe($('#score'));
  session.onClose(() => resize.disconnect());
  function score() {
    const target = $('#score');
    width = target.clientWidth;
    target.dataset.font = font;
    target.replaceChildren();
    for (const t of project.tracks) {
      const p = t.patterns[0],
        section = { steps: p.len, notes: p.notes };
      const name = document.createElement('b');
      name.textContent = t.name;
      target.append(name);
      target.insertAdjacentHTML(
        'beforeend',
        scorePage(section, { bpm: project.bpm, font, width: Math.max(120, width) }).svg,
      );
    }
  }
  $('#sheet').ontoggle = () => {
    if (!$('#sheet').open) return;
    let saved;
    try {
      saved = localStorage.getItem(preference);
    } catch {}
    chooseFont(saved || font, false);
  };
  async function strike(n, velocity = 100) {
    if (n < 36 || n > 96) return;
    if (capture) {
      const step = Math.round(capture.step());
      if (step >= 0 && step < 64 && capture.notes.length < 512)
        capture.notes.push({ s: step, n, l: Math.min(3, 64 - step), v: velocity });
    }
    if (n >= 60 && n <= 72) {
      selected = n - 60;
      for (const el of document.querySelectorAll('[data-key]'))
        el.setAttribute('aria-pressed', String(+el.dataset.key === selected));
    }
    await audio.unlock();
    audio.play(await audio.render(project, n, velocity), true);
  }
  async function record() {
    if (capture) return stop();
    stop();
    await audio.unlock();
    const take = (capture = { ...audio.count(project.bpm), notes: [] });
    $('#record').replaceChildren(sign('stop'), 'Cancel recording');
    function tick() {
      const step = take.step();
      if (step >= 64) {
        stop();
        if (take.notes.length) {
          change('notes', take.notes);
          play().catch(fail);
        } else status('No notes recorded');
        return;
      }
      status(step < 0 ? 'Count in ' + Math.ceil(-step / 4) : 'Recording bar ' + (1 + Math.floor(step / 16)));
      frame = requestAnimationFrame(tick);
    }
    tick();
  }
  const filename = manifest.id;
  const actions = {
    undo: () => session.undo(),
    redo: () => session.redo(),
    reset: () => session.edit(app.initial),
    play: () => (playing ? stop() : play()),
    record,
    save: () => save(filename + '.json', session.save()),
    load: () => $('#file').click(),
    daw: async () => {
      location.href = await studioLink(project, '../../daw/');
    },
    wav: async () => {
      status('Exporting…');
      save(filename + '.wav', await audio.exportWave(project));
      status('WAV ready');
    },
    mid: () =>
      save(
        filename + '.mid',
        midi(app.performance?.(project) ?? project.tracks.flatMap((t) => t.patterns[0].notes), project.bpm),
      ),
    spl: () => save(filename + '.spl', app.source(current())),
    share: async () => {
      const url = location.href.split('#')[0] + '#record=' + encodeURIComponent(session.save());
      try {
        await navigator.clipboard.writeText(url);
        status('Link copied');
      } catch {
        prompt('Copy this link', url);
      }
    },
    midi: async () => {
      if (!navigator.requestMIDIAccess) return status('Web MIDI unavailable');
      const inputs = await session.acquire(
        async () => [...(await navigator.requestMIDIAccess()).inputs.values()],
        (ports) => ports.forEach((port) => port.close()),
      );
      if (!inputs.length) return status('No MIDI inputs');
      for (const input of inputs)
        session.onClose(
          listenMidi(input, (e) => {
            if (e.velocity) strike(e.note, e.velocity).catch(fail);
          }),
        );
      $('#midi').disabled = true;
      $('#midi').replaceChildren(sign('midi'), 'MIDI connected');
    },
  };
  function fail(error) {
    stop();
    status(error.message);
  }
  main.onclick = async (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { key, step } = button.dataset;
    try {
      if (key != null) await strike(60 + Number(key));
      else if (step != null) {
        const { sequence } = session.state;
        sequence[step] = sequence[step] === selected ? -1 : selected;
        change('sequence', sequence);
      } else await actions[button.id]?.();
    } catch (error) {
      fail(error);
    }
  };
  main.onchange = async ({ target: t }) => {
    try {
      if (t.id === 'file') {
        if (t.files[0]) session.load(await t.files[0].text());
        t.value = '';
      }
      if (t.type === 'text' && t.dataset.edit) {
        editing = true;
        try {
          change(t.dataset.edit, t.value);
        } finally {
          editing = false;
        }
      }
    } catch (error) {
      fail(error);
    }
  };
  if (keyboard) {
    const down = (e) => {
      if (
        e.target.closest('input,[role=slider],[role=menu]') ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat
      )
        return;
      const index = keys.indexOf(e.key.toLowerCase());
      if (index >= 0) strike(index + 60).catch(fail);
    };
    window.addEventListener('keydown', down);
    session.onClose(() => window.removeEventListener('keydown', down));
  }
  session.subscribe(render);
  render(session.state);
  window.addEventListener('pagehide', (e) => {
    stop();
    if (!e.persisted) session.dispose();
  });
}
mount().catch((error) => {
  main.textContent = error.message;
  console.error(error);
});
