import { createApp } from '../kits/app-kit/index.mjs';
import { listenMidi } from '../kits/performance-kit/index.mjs';
import { midi, studioLink } from '../kits/publish-kit/index.mjs';
import { scorePage } from '../kits/notation-kit/index.mjs';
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
  const audio = audioSession(session);
  const keys = 'awsedftgyhujk';
  const keyboard = app.source || app.initial.notes;
  main.innerHTML = `
    <header><a href="../" class="brand">✳ Stellate 88 / Apps</a>
    <button id="undo">↶ Undo</button><button id="redo">↷ Redo</button>
    <button id="save">Save</button><button id="load">Load</button><input hidden type="file" accept=".json" id="file">
    <button id="daw">Open in DAW ↗</button></header>
    <h1>${manifest.title}</h1><p>${manifest.about}</p>
    <div id="builder"></div>
    <div class="desk"><section><canvas width="800" height="400" aria-label="Playback monitor"></canvas>
    <div class="transport"><button id="play">▶ Play</button><label>Tempo <input id="tempo" type="number" min="60" max="180"> BPM</label><span role="status">Ready</span></div></section>
    <section id="panel"></section></div>
    ${
      keyboard
        ? `<div class="row"><b>Play keys</b><button id="midi">Connect MIDI</button></div>
    <div id="keys">${[...keys].map((k, i) => `<button class="${[1, 3, 6, 8, 10].includes(i) ? 'black' : ''}" data-key="${i}">${k.toUpperCase()}</button>`).join('')}</div>`
        : ''
    }
    ${app.source ? '<div class="row"><b>Sequence</b>Choose a key, then tap a step to place it or remove it.</div><div id="steps"></div>' : ''}
    <footer><button id="wav">↓ WAV</button><button id="mid">↓ MIDI</button>${app.source ? '<button id="spl">↓ A · Instrument SPL</button>' : ''}
    <button id="reset">Reset</button></footer><details id="sheet"><summary>Sheet music</summary><div id="score"></div></details>`;
  if (app.builder) {
    // Keep the playable keys next to the monitor even with two long control panels.
    const left = $('canvas').parentElement;
    left.classList.add('monitor');
    for (const id of ['keys', 'steps']) {
      const element = $('#' + id);
      left.append(element.previousElementSibling, element);
    }
  }
  const draw = display($('canvas'), app, color);
  let editing = false;
  let project,
    selected = 0,
    generation = 0,
    playing = false,
    capture,
    frame;
  const current = () => ({ ...app.defaults, ...session.state });
  const change = (key, value) =>
    session.edit(app.update ? app.update(current(), key, value) : { ...current(), [key]: value });
  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    audio.stop();
    playing = false;
    if (capture) {
      capture.cancel();
      capture = null;
      $('#record').textContent = '● Record four bars';
    }
    $('#play').textContent = '▶ Play';
    status('Ready');
    if (project) draw(current(), project);
  }
  async function play() {
    stop();
    playing = true;
    const id = generation,
      state = current();
    $('#play').textContent = '■ Stop';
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
    if (app.builder && !editing) {
      $('#builder').innerHTML = app.builder(s);
      $('#spl').hidden = !app.source(s);
    }
    const panel = $('#panel');
    if (!editing)
      panel.innerHTML = app.panel(s, {
        choices: (field, label, options) =>
          `<div><b>${label}</b><div class="options">${options.map(([v, name]) => `<button data-field="${field}" data-value="${v}" aria-pressed="${s[field] === v}">${name}</button>`).join('')}</div></div>`,
        slider: (field, label) =>
          `<label>${label}<output>${s[field]}</output><input data-edit="${field}" type="range" value="${s[field]}"></label>`,
        text: (field, label) =>
          `<label>${label}<input data-edit="${field}" type="text" maxlength="64"></label>`,
      });
    for (const input of panel.querySelectorAll('input')) input.value = s[input.dataset.edit];
    $('#tempo').value = s.bpm;
    if (s.sequence)
      $('#steps').innerHTML = s.sequence
        .map(
          (v, i) =>
            `<button data-step="${i}" aria-label="Step ${i + 1}" aria-pressed="${v >= 0}">${v < 0 ? '·' : keys[v].toUpperCase()}</button>`,
        )
        .join('');
    draw(s, project);
    if ($('#sheet').open) score();
  }
  function score() {
    const target = $('#score');
    target.replaceChildren();
    for (const t of project.tracks) {
      const p = t.patterns[0],
        section = { steps: p.len, notes: p.notes.map(({ n, s, l }) => ({ n, s, l })) };
      const name = document.createElement('b');
      name.textContent = t.name;
      target.append(name);
      target.insertAdjacentHTML(
        'beforeend',
        scorePage(section, { bpm: project.bpm, width: Math.max(300, target.clientWidth) }).svg,
      );
    }
  }
  $('#sheet').ontoggle = () => {
    if ($('#sheet').open) score();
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
    $('#record').textContent = 'Cancel recording';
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
      $('#midi').textContent = 'MIDI connected';
    },
  };
  function fail(error) {
    stop();
    status(error.message);
  }
  main.onclick = async (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { field, value, key, step } = button.dataset;
    try {
      if (field) change(field, value);
      else if (key != null) await strike(60 + Number(key));
      else if (step != null) {
        const { sequence } = session.state;
        sequence[step] = sequence[step] === selected ? -1 : selected;
        change('sequence', sequence);
      } else await actions[button.id]?.();
    } catch (error) {
      fail(error);
    }
  };
  main.oninput = ({ target: t }) => {
    if (t.type === 'range') t.previousElementSibling.value = t.value;
  };
  main.onchange = async ({ target: t }) => {
    try {
      if (t.id === 'file') {
        if (t.files[0]) session.load(await t.files[0].text());
        t.value = '';
      }
      if (t.id === 'tempo') change('bpm', Math.min(180, Math.max(60, Math.round(+t.value))));
      if (t.dataset.edit) {
        editing = t.tagName !== 'SELECT';
        try {
          change(t.dataset.edit, t.type === 'range' ? +t.value : t.value);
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
      if (e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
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
