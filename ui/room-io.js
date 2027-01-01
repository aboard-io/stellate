// I/O PATCHBAY ROOM (#room:io/in): calm Surface view for audio interface selection, sample rate / buffer / latency,
// named physical Input & Output buses (up to 32 ch), multi-track arming & direct monitoring (OFF / AUTO / IN),
// Headphone Cue A/B mixes, External Hardware Insert Latency Ping calibration, and MIDI In/Out/Clock/MPE routing.
// Functional in Native Standalone via bridge (io.devices / io.configure / io.pingHardware) and in Web via
// navigator.mediaDevices / AudioContext.setSinkId / S88MidiIO with graceful fallback when headless/unavailable.
// Fills S88Rooms.made.io.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, P = window.S88Plain, { h } = P, S = () => M.song;
const PAL = ['#a66808', '#c64e1c', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80', '#a93a38'];

const getIo = () => {
  const s = S();
  if (s && s.io && typeof s.io === 'object') {
    return {
      deviceName: s.io.deviceName || 'Default',
      sampleRate: Number(s.io.sampleRate || M.sampleRate?.() || 48000),
      bufferSize: Number(s.io.bufferSize || 256),
      inputChannels: Number(s.io.inputChannels ?? 2),
      outputChannels: Number(s.io.outputChannels ?? 2),
      lowLatencyLimitMs: Number(s.io.lowLatencyLimitMs || 0),
      lowLatencyActive: !!s.io.lowLatencyActive,
      inputBuses: Array.isArray(s.io.inputBuses) && s.io.inputBuses.length ? s.io.inputBuses : [{ id: 'in1-2', name: 'In 1-2', firstCh: 0, width: 2, enabled: 1 }],
      outputBuses: Array.isArray(s.io.outputBuses) && s.io.outputBuses.length ? s.io.outputBuses : [
        { id: 'main1-2', name: 'Main 1-2', firstCh: 0, width: 2, enabled: 1 },
        { id: 'cue-a', name: 'Cue A', firstCh: 2, width: 2, enabled: 1 },
        { id: 'cue-b', name: 'Cue B', firstCh: 4, width: 2, enabled: 1 },
      ],
      cues: Array.isArray(s.io.cues) ? s.io.cues : [{ name: 'Cue A', outBus: 1, level: 1, preFader: 1 }, { name: 'Cue B', outBus: 2, level: 1, preFader: 1 }],
      midiPorts: Array.isArray(s.io.midiPorts) ? s.io.midiPorts : [],
      hwInsert: s.io.hwInsert || { sendBus: -1, returnBus: -1, latencySamples: 0, calibrated: 0 },
    };
  }
  return {
    deviceName: 'Default',
    sampleRate: Number(M.sampleRate?.() || 48000),
    bufferSize: 256,
    inputChannels: 2,
    outputChannels: 2,
    lowLatencyLimitMs: 0,
    lowLatencyActive: false,
    inputBuses: [{ id: 'in1-2', name: 'In 1-2', firstCh: 0, width: 2, enabled: 1 }],
    outputBuses: [
      { id: 'main1-2', name: 'Main 1-2', firstCh: 0, width: 2, enabled: 1 },
      { id: 'cue-a', name: 'Cue A', firstCh: 2, width: 2, enabled: 1 },
      { id: 'cue-b', name: 'Cue B', firstCh: 4, width: 2, enabled: 1 },
    ],
    cues: [{ name: 'Cue A', outBus: 1, level: 1, preFader: 1 }, { name: 'Cue B', outBus: 2, level: 1, preFader: 1 }],
    midiPorts: [],
    hwInsert: { sendBus: -1, returnBus: -1, latencySamples: 0, calibrated: 0 },
  };
};

const chLabel = b => (b.width === 1 ? msg('io-channel', { channel: (b.firstCh | 0) + 1 }) : msg('io-channels', { first: (b.firstCh | 0) + 1, last: (b.firstCh | 0) + 2 }));

window.S88Rooms.made.io = async (el, g) => {
  await window.S88Rooms.need('room-io.css');
  const st = {
    inputs: [],
    outputs: [],
    rates: [44100, 48000, 88200, 96000],
    buffers: [64, 128, 256, 512, 1024],
    midiIn: [],
    midiOut: [],
    deviceNote: M.plugin ? msg('io-native-audio-backend') : msg('io-browser-audio-backend'),
    pingStatus: '',
    newInName: '',
    newInWidth: 2,
    newOutName: '',
    newOutWidth: 2,
    sinkId: '',
    /** what an app says of its own device @type {{ output: string, sampleRate: number, bufferSize: number } | null} */
    config: null,
  };

  const refreshDevices = async () => {
    try {
      if (M.io && M.plugin) {
        const res = await M.io.devices();
        if (res) {
          st.inputs = Array.isArray(res.inputs) ? res.inputs : [];
          st.outputs = Array.isArray(res.outputs) ? res.outputs : [];
          if (Array.isArray(res.sampleRates) && res.sampleRates.length) st.rates = res.sampleRates;
          if (Array.isArray(res.bufferSizes) && res.bufferSizes.length) st.buffers = res.bufferSizes;
          st.config = res.config;
          if (res.config) st.sinkId = res.config.output;
        }
      } else if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const list = await navigator.mediaDevices.enumerateDevices();
        st.inputs = list.filter(d => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId || 'in' + i, name: d.label || msg('io-audio-input', { index: i + 1 }) }));
        st.outputs = list.filter(d => d.kind === 'audiooutput').map((d, i) => ({ id: d.deviceId || 'out' + i, name: d.label || msg('io-audio-output', { index: i + 1 }) }));
        const ac = window.S88Web && window.S88Web.context ? window.S88Web.context() : null;
        if (ac && typeof ac.setSinkId === 'function') st.deviceNote = msg('io-browser-audio');
      } else {
        st.deviceNote = msg('io-no-devices');
      }
    } catch (e) {
      st.deviceNote = msg('io-system-audio');
    }
    try {
      const mp = M.midiPorts ? M.midiPorts() : { inputs: [], outputs: [] };
      st.midiIn = Array.isArray(mp.inputs) ? mp.inputs : [];
      st.midiOut = Array.isArray(mp.outputs) ? mp.outputs : [];
    } catch (e) { /* no Web MIDI */ }
    paint();
  };

  const applySink = async id => {
    st.sinkId = id;
    const ac = window.S88Web && window.S88Web.context ? window.S88Web.context() : null;
    if (ac && typeof ac.setSinkId === 'function') {
      try { await ac.setSinkId(id); g.say(msg('io-output-device-updated')); }
      catch (e) { g.say(msg('io-could-not-switch-browser-output-device')); }
    }
    if (M.plugin) await ask({ output: id });
    else paint();
  };
  // An app has its device for itself, whatever song is open: what is asked for here is what its Settings show.
  const ask = async (/** @type {{ output?: string, sampleRate?: number, bufferSize?: number }} */ want) => {
    const r = await M.io.configure(want);
    if (r && r.ok === false && r.error) g.say(r.error);
    await refreshDevices();
  };

  const runPing = async () => {
    const io = getIo();
    const sendBus = io.hwInsert.sendBus >= 0 ? io.hwInsert.sendBus : Math.min(1, io.outputBuses.length - 1);
    const returnBus = io.hwInsert.returnBus >= 0 ? io.hwInsert.returnBus : 0;
    st.pingStatus = msg('io-measuring');
    paint();
    try {
      const res = M.io ? await M.io.pingHardware(sendBus, returnBus) : { ok: true, latencySamples: io.bufferSize * 2, latencyMs: (io.bufferSize * 2 * 1000) / io.sampleRate, simulated: true };
      const samples = Math.max(0, Math.round(Number(res.latencySamples || 0)));
      g.act('io.hwInsert.set', { sendBus, returnBus, latencySamples: samples, calibrated: res.simulated ? 0 : 1 });
      const ms = Units.number(samples * 1000 / Math.max(8000, io.sampleRate), { places: 2 });
      st.pingStatus = msg('io-delay-measured', { count: samples, ms, how: res.simulated ? 'guessed' : 'measured' });
      g.say(msg('io-hardware-ping', { result: st.pingStatus }));
    } catch (e) {
      st.pingStatus = msg('io-loopback-unavailable');
    }
    paint();
  };

  const busEditor = (dir, title, list) => {
    const nameKey = dir === 'in' ? 'newInName' : 'newOutName';
    const widthKey = dir === 'in' ? 'newInWidth' : 'newOutWidth';
    const nameInput = h('input', {
      class: 'pl-in',
      placeholder: dir === 'in' ? msg('io-e-g-vocals-3-4') : msg('io-e-g-outboard-7-8'),
      'aria-label': msg('io-bus-name', { dir }),
      'data-k': 'new-' + dir + '-name',
      value: st[nameKey],
      oninput: e => { st[nameKey] = e.target.value; },
    });
    const wPick = h('select', {
      class: 'pl-pick',
      'aria-label': msg('io-bus-width'),
      onchange: e => { st[widthKey] = +e.target.value; },
    }, h('option', { value: 1, selected: st[widthKey] === 1 }, msg('io-mono')), h('option', { value: 2, selected: st[widthKey] === 2 }, msg('io-stereo')));
    return h('section', { class: 'rcard', 'aria-label': title },
      h('h3', null, title),
      h('div', { class: 'io-bus-list' },
        list.map((b, i) => {
          const inp = h('input', {
            class: 'pl-in',
            value: b.name,
            'aria-label': msg('io-name', { title, index: (i + 1) }),
            onchange: e => { if (e.target.value.trim()) g.act('io.bus.rename', { dir, index: i, name: e.target.value.trim() }); },
          });
          return h('div', { class: 'io-bus', 'data-bus': dir + '-' + i },
            inp,
            h('span', { class: 'ch' }, chLabel(b)),
            h('span', { class: 'ch' }, b.width === 1 ? msg('io-mono') : msg('io-stereo')),
            i > 0
              ? h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('io-remove', { name: b.name }), onclick: () => { g.act('io.bus.remove', { dir, index: i }); paint(); } }, '\u00d7')
              : h('span', { class: 'ch' }, msg('io-main')));
        })),
      h('div', { class: 'io-row' },
        nameInput,
        wPick,
        h('button', {
          type: 'button',
          class: 'pl-b',
          'data-k': 'add-' + dir + '-bus',
          onclick: () => {
            const nm = st[nameKey].trim() || (dir === 'in' ? msg('io-in-number', { index: list.length + 1 }) : msg('io-out-number', { index: list.length + 1 }));
            g.act('io.bus.add', { dir, name: nm, width: st[widthKey] });
            st[nameKey] = '';
            paint();
          },
        }, msg('io-add-bus'))));
  };

  const paint = () => {
    const s = S(), io = getIo(), dev = st.config || io, top = el.scrollTop;
    const pdcSamples = M.status && M.status.mix && M.status.mix.pdc ? Number(M.status.mix.pdc.total || 0) : 0;
    const out = window.S88Web && window.S88Web.latency ? window.S88Web.latency() : 0; // (a browser says how long its way out is; an interface has a buffer each way)
    const rtMs = Units.number(out ? 1000 * out + pdcSamples * 1000 / Math.max(8000, io.sampleRate) : (dev.bufferSize * 2 + pdcSamples) * 1000 / Math.max(8000, dev.sampleRate), { places: 1 });
    const armedCount = (s.tracks || []).filter(t => !!t.arm).length;

    const outSel = h('select', {
      class: 'pl-pick',
      'aria-label': msg('io-audio-output-device'),
      'data-k': 'io-out-dev',
      onchange: e => applySink(e.target.value),
    },
    h('option', { value: '', selected: !st.sinkId }, msg('io-system-default')),
    ...st.outputs.map(d => h('option', { value: d.id, selected: st.sinkId === d.id }, d.name)));

    const rateSel = h('select', {
      class: 'pl-pick',
      'aria-label': msg('io-sample-rate'),
      onchange: e => ask({ sampleRate: +e.target.value }),
    }, st.rates.map(r => h('option', { value: r, selected: Math.round(dev.sampleRate) === r }, msg('io-khz', { value: (r / 1000) }))));

    const bufSel = h('select', {
      class: 'pl-pick',
      'aria-label': msg('io-buffer-size'),
      onchange: e => ask({ bufferSize: +e.target.value }),
    }, st.buffers.map(b => h('option', { value: b, selected: dev.bufferSize === b }, msg('io-spl', { value: b }))));
    // (a browser takes no number of samples: it is asked for a small buffer or a large one, ui/sound-buffer.js)
    const web = window.S88Web && window.S88Web.soundBuffer ? window.S88Web.soundBuffer() : null, playing = () => !!(M.status && M.status.transport && M.status.transport.playing);
    const webSel = web && h('select', { class: 'pl-pick', 'aria-label': msg('io-buffer-size'), onchange: e => { web.choose(e.target.value, playing()); paint(); } },
      [['AUTO', msg('io-buffer-auto')], ['LIVE', msg('io-buffer-live')], ['SONGS', msg('io-buffer-songs')]].map(([value, label]) => h('option', { value, selected: web.choice === value }, label)));
    // (what there is, not what was asked for: some browsers give their own amount whatever they are asked)
    const base = 1000 * ((web && window.S88Web.context() || {}).baseLatency || 0), kept = hand => Units.number(Math.round(1000 * web.ready(hand) + base));
    const ready = !web ? '' : !window.S88Web.ahead || !window.S88Web.ahead() ? base ? msg('io-buffer-one', { ms: Units.number(Math.round(base)) }) : ''
      : kept(false) === kept(true) ? msg('io-buffer-one', { ms: kept(true) }) : msg('io-buffer-ready', { song: kept(false), hand: kept(true) });
    const readyNote = ready && h('p', { class: 'io-note', 'data-k': 'io-ready' }, ready);
    const gapsNote = web && web.told.gaps > 0 ? h('p', null, msg('io-buffer-gaps', { gaps: web.told.gaps })) : null;

    const lowOn = io.lowLatencyActive && io.lowLatencyLimitMs > 0;
    const llRange = window.S88Controls.control({
      id: 'io-ll-range', hue: 'time', icon: 'clock', label: msg('io-limit'), about: msg('io-low-latency-mode-limit-in-milliseconds'), min: 0, max: 25, step: 0.5, value: io.lowLatencyLimitMs, def: 5,
      format: v => msg('io-ms', { value: Units.number(v, { places: 1 }) }),
      set: v => g.act('io.lowLatency', { limitMs: v, active: v > 0 ? 1 : 0 }, 'io-ll'),
    });
    llRange.setAttribute('aria-label', msg('io-low-latency-mode-limit-in-milliseconds'));
    const choice = (label, list) => h('label', null, h('b', null, label), list);

    const hwSendSel = h('select', {
      class: 'pl-pick',
      'aria-label': msg('io-hardware-insert-send-bus'),
      onchange: e => g.act('io.hwInsert.set', { sendBus: +e.target.value, returnBus: io.hwInsert.returnBus, latencySamples: io.hwInsert.latencySamples, calibrated: io.hwInsert.calibrated }),
    }, h('option', { value: -1, selected: io.hwInsert.sendBus < 0 }, msg('io-none')), ...io.outputBuses.map((b, i) => h('option', { value: i, selected: io.hwInsert.sendBus === i }, b.name)));

    const hwRetSel = h('select', {
      class: 'pl-pick',
      'aria-label': msg('io-hardware-insert-return-bus'),
      onchange: e => g.act('io.hwInsert.set', { sendBus: io.hwInsert.sendBus, returnBus: +e.target.value, latencySamples: io.hwInsert.latencySamples, calibrated: io.hwInsert.calibrated }),
    }, h('option', { value: -1, selected: io.hwInsert.returnBus < 0 }, msg('io-none')), ...io.inputBuses.map((b, i) => h('option', { value: i, selected: io.hwInsert.returnBus === i }, b.name)));

    // Combine discovered MIDI ports with configured song descriptors.
    const midiMap = new Map();
    for (const p of st.midiIn) midiMap.set('in:' + p.id, { portId: 'in:' + p.id, name: p.name, isInput: 1, enabled: 1, clock: 0, sync: 0, mpe: 0, channel: 0, offsetMs: 0 });
    for (const p of st.midiOut) midiMap.set('out:' + p.id, { portId: 'out:' + p.id, name: p.name, isInput: 0, enabled: 1, clock: 0, sync: 0, mpe: 0, channel: 0, offsetMs: 0 });
    for (const m of io.midiPorts) midiMap.set(m.portId, Object.assign(midiMap.get(m.portId) || {}, m));
    const midiList = [...midiMap.values()];

    el.replaceChildren(
      h('div', { class: 'rbar' },
        window.S88Rooms.title(msg('io-i-o-patchbay')),
        h('span', { class: 'io-pill ' + (io.lowLatencyActive && io.lowLatencyLimitMs > 0 ? 'warn' : 'ok') },
          io.lowLatencyActive && io.lowLatencyLimitMs > 0 ? msg('io-low-latency-ms', { value: io.lowLatencyLimitMs }) : msg('io-full-pdc-65-536-spl-cap')),
        h('span', { class: 'sp' }),
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'io-refresh', onclick: refreshDevices }, msg('io-scan-devices'))),

      h('div', { class: 'io-grid' },
        // ---- Audio Interface & Low Latency Mode
        h('section', { class: 'rcard', 'aria-label': msg('io-audio-interface') },
          h('h3', null, msg('io-audio-interface-2')),
          h('p', { class: 'io-note' }, msg('io-up-to-32-physical-input-output', { value: st.deviceNote })),
          h('div', { class: 'rg-lines fill' },
            // (a phone chooses its own: an app that says nothing of a device has none to choose)
            (!M.plugin || st.config) && choice(msg('io-output'), outSel),
            st.config && choice(msg('io-rate'), rateSel),
            (webSel || st.config) && choice(msg('io-buffer'), webSel || bufSel),
            h('div', { class: 'fld' },
              h('button', {
                type: 'button',
                class: 'sw',
                role: 'switch',
                'aria-checked': String(!!lowOn),
                'aria-label': msg('io-low-latency'),
                'data-k': 'io-ll-toggle',
                onclick: () => {
                  g.act('io.lowLatency', { limitMs: lowOn ? 0 : io.lowLatencyLimitMs > 0 ? io.lowLatencyLimitMs : 5, active: lowOn ? 0 : 1 });
                  paint();
                },
              }, h('i')),
              h('b', null, msg('io-low-latency'))),
            llRange),
          readyNote,
          gapsNote,
          h('div', { class: 'io-kv' },
            h('div', { class: 'io-stat' }, h('small', null, msg('io-round-trip')), h('b', null, msg('io-ms', { value: rtMs }))),
            h('div', { class: 'io-stat' }, h('small', null, msg('io-pdc-active')), h('b', null, msg('io-spl', { value: pdcSamples }))),
            h('div', { class: 'io-stat' }, h('small', null, msg('io-armed-tracks')), h('b', null, Units.number(armedCount))))),

        // ---- Hardware Insert & Latency Ping
        h('section', { class: 'rcard', 'aria-label': msg('io-hardware-insert-ping') },
          h('h3', null, msg('io-external-hardware-insert-ping')),
          h('p', { class: 'io-note' }, msg('io-routes-a-track-insert-through-an')),
          h('div', { class: 'rg-lines fill' },
            choice(msg('io-send-bus'), hwSendSel),
            choice(msg('io-return-bus'), hwRetSel)),
          h('div', { class: 'io-row' },
            h('button', { type: 'button', class: 'pl-b', 'data-k': 'io-ping', onclick: runPing }, msg('io-ping-hardware')),
            h('span', { class: 'io-ping-out', 'data-k': 'io-ping-out' },
              st.pingStatus || (io.hwInsert.calibrated ? msg('io-delay', { count: io.hwInsert.latencySamples, ms: Units.number(io.hwInsert.latencySamples * 1000 / Math.max(8000, io.sampleRate), { places: 2 }) }) : msg('io-not-calibrated'))))),

        // ---- Named Buses
        busEditor('in', msg('io-input-buses-up-to-32-ch'), io.inputBuses),
        busEditor('out', msg('io-output-cue-buses-up-to-32'), io.outputBuses),

        // ---- Track Routing Matrix
        // (on a phone each track is a block, and each cell says its column: data-of, ui/room-io.css. The lines of the
        //  headphones say their own name, so no column says it over them)
        h('section', { class: 'rcard io-wide', 'aria-label': msg('io-track-routing-matrix') },
          h('h3', null, msg('io-track-routing-arm-monitoring-headphone-cues')),
          h('div', { class: 'io-table-wrap' },
            h('table', { class: 'io-table' },
              h('thead', null, h('tr', null,
                h('th', null, msg('io-track')),
                h('th', null, msg('io-input-bus')),
                h('th', null, msg('io-output-bus')),
                h('th', null, msg('io-arm')),
                h('th', null, msg('io-monitor')),
                h('th', null, h('span', { class: 'io-said' }, msg('io-cue-a'))),
                h('th', null, h('span', { class: 'io-said' }, msg('io-cue-b'))))),
              h('tbody', null, (s.tracks || []).map((tr, t) => {
                const cues = Array.isArray(tr.cueSend) ? tr.cueSend : [0, 0];
                const inSel = h('select', { class: 'pl-pick', 'aria-label': msg('io-input-bus-2', { name: tr.name }), onchange: e => g.act('io.track.inputBus', { t, value: +e.target.value }) },
                  h('option', { value: -1, selected: tr.inputBus === -1 }, msg('io-none')),
                  ...io.inputBuses.map((b, i) => h('option', { value: i, selected: (tr.inputBus ?? 0) === i }, b.name)));
                const outS = h('select', { class: 'pl-pick', 'aria-label': msg('io-output-bus-2', { name: tr.name }), onchange: e => g.act('io.track.outputBus', { t, value: +e.target.value }) },
                  ...io.outputBuses.map((b, i) => h('option', { value: i, selected: (tr.outputBus ?? 0) === i }, b.name)));
                const monSel = h('select', { class: 'pl-pick', 'aria-label': msg('io-monitor-mode', { name: tr.name }), onchange: e => g.act('io.track.monitor', { t, value: e.target.value }) },
                  ['OFF', 'AUTO', 'IN'].map(m => h('option', { value: m, selected: (tr.monitor || 'AUTO') === m }, m)));
                const cueControl = ci => {
                  const letter = ci === 0 ? 'A' : 'B', cue = window.S88Controls.control({
                    id: 'io-cue-' + t + letter, k: 'send', icon: 'dial', label: ci === 0 ? msg('io-cue-a') : msg('io-cue-b'), value: Math.round((cues[ci] || 0) * 100), def: 0, format: v => Units.percent(v),
                    set: v => g.act('io.track.cueSend', { t, cue: ci, value: v / 100 }, 'cue' + t + ci),
                  });
                  cue.setAttribute('aria-label', msg('io-cue', { name: tr.name, letter }));
                  return cue;
                };
                return h('tr', null,
                  h('td', null, h('span', { class: 'io-tname' }, h('i', { class: 'io-dot', style: { background: PAL[t % PAL.length] } }), g.nice(tr.name))),
                  h('td', { 'data-of': msg('io-input-bus') }, inSel),
                  h('td', { 'data-of': msg('io-output-bus') }, outS),
                  h('td', { class: 'io-rec' }, h('button', { type: 'button', class: 'pl-b io-arm' + (tr.arm ? ' on' : ''), 'data-k': 'arm-' + t, 'aria-pressed': String(!!tr.arm), onclick: () => { g.act('io.track.arm', { t }); paint(); } }, tr.arm ? msg('io-arm-2') : msg('io-arm'))),
                  h('td', { 'data-of': msg('io-monitor') }, monSel),
                  h('td', null, cueControl(0)),
                  h('td', null, cueControl(1)));
              }))))),

        // ---- MIDI Routing, Clock & MPE
        h('section', { class: 'rcard io-wide', 'aria-label': msg('io-midi-routing') },
          h('h3', null, msg('io-midi-inputs-outputs-clock-mpe')),
          midiList.length
            ? midiList.map(m => h('div', { class: 'io-midi-row' },
                h('span', null, h('b', null, m.name), ' ', h('span', { class: 'io-pill' }, m.isInput ? msg('io-in') : msg('io-out'))),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.enabled, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, enabled: e.target.checked ? 1 : 0 }) }), msg('io-active')),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.clock, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, clock: e.target.checked ? 1 : 0 }) }), msg('io-clock')),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.sync, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, sync: e.target.checked ? 1 : 0 }) }), msg('io-sync')),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.mpe, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, mpe: e.target.checked ? 1 : 0 }) }), msg('io-mpe')),
                h('input', { type: 'number', class: 'pl-in', min: -500, max: 500, value: m.offsetMs || 0, title: msg('io-offset-ms'), 'aria-label': msg('io-timing-offset-ms', { name: m.name }), onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, offsetMs: +e.target.value || 0 }) })))
            : h('p', { class: 'io-empty' }, msg('io-no-external-midi-ports-detected-yet')))));
    el.scrollTop = top;
  };

  refreshDevices();
  return { paint };
};
})();
