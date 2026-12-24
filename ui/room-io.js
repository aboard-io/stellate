// I/O PATCHBAY ROOM (#room:io/in): calm Surface view for audio interface selection, sample rate / buffer / latency,
// named physical Input & Output buses (up to 32 ch), multi-track arming & direct monitoring (OFF / AUTO / IN),
// Headphone Cue A/B mixes, External Hardware Insert Latency Ping calibration, and MIDI In/Out/Clock/MPE routing.
// Functional in Native Standalone via bridge (io.devices / io.configure / io.pingHardware) and in Web via
// navigator.mediaDevices / AudioContext.setSinkId / S88MidiIO with graceful fallback when headless/unavailable.
// Fills S88Rooms.made.io.
(function () {
'use strict';
const M = window.S88, P = window.S88Plain, { h } = P, S = () => M.song;
const PAL = ['#b8740a', '#cf5522', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80', '#a93a38'];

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

const chLabel = b => (b.width === 1 ? 'Ch ' + ((b.firstCh | 0) + 1) : 'Ch ' + ((b.firstCh | 0) + 1) + '\u2013' + ((b.firstCh | 0) + 2));

window.S88Rooms.made.io = async (el, g) => {
  await window.S88Rooms.need('room-io.css');
  const st = {
    inputs: [],
    outputs: [],
    rates: [44100, 48000, 88200, 96000],
    buffers: [64, 128, 256, 512, 1024],
    midiIn: [],
    midiOut: [],
    deviceNote: M.plugin ? 'Native audio backend' : 'Browser audio backend',
    pingStatus: '',
    newInName: '',
    newInWidth: 2,
    newOutName: '',
    newOutWidth: 2,
    sinkId: '',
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
        }
      } else if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const list = await navigator.mediaDevices.enumerateDevices();
        st.inputs = list.filter(d => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId || 'in' + i, name: d.label || 'Audio Input ' + (i + 1) }));
        st.outputs = list.filter(d => d.kind === 'audiooutput').map((d, i) => ({ id: d.deviceId || 'out' + i, name: d.label || 'Audio Output ' + (i + 1) }));
        const ac = window.S88Web && window.S88Web.context ? window.S88Web.context() : null;
        if (ac && typeof ac.setSinkId === 'function') st.deviceNote = 'Browser audio (output routing supported)';
      } else {
        st.deviceNote = 'Default system audio (no enumerable devices in this environment)';
      }
    } catch (e) {
      st.deviceNote = 'Using default system audio';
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
      try { await ac.setSinkId(id); g.say('Output device updated'); }
      catch (e) { g.say('Could not switch browser output device'); }
    }
    if (M.io) {
      const io = getIo();
      io.deviceName = id || 'Default';
      await M.io.configure(io);
    }
    paint();
  };

  const runPing = async () => {
    const io = getIo();
    const sendBus = io.hwInsert.sendBus >= 0 ? io.hwInsert.sendBus : Math.min(1, io.outputBuses.length - 1);
    const returnBus = io.hwInsert.returnBus >= 0 ? io.hwInsert.returnBus : 0;
    st.pingStatus = 'Measuring\u2026';
    paint();
    try {
      const res = M.io ? await M.io.pingHardware(sendBus, returnBus) : { ok: true, latencySamples: io.bufferSize * 2, latencyMs: (io.bufferSize * 2 * 1000) / io.sampleRate, simulated: true };
      const samples = Math.max(0, Math.round(Number(res.latencySamples || 0)));
      g.act('io.hwInsert.set', { sendBus, returnBus, latencySamples: samples, calibrated: res.simulated ? 0 : 1 });
      const ms = (samples * 1000 / Math.max(8000, io.sampleRate)).toFixed(2);
      st.pingStatus = samples + ' samples (' + ms + ' ms)' + (res.simulated ? ' est.' : ' calibrated');
      g.say('Hardware ping: ' + st.pingStatus);
    } catch (e) {
      st.pingStatus = 'Loopback unavailable';
    }
    paint();
  };

  const busEditor = (dir, title, list) => {
    const nameKey = dir === 'in' ? 'newInName' : 'newOutName';
    const widthKey = dir === 'in' ? 'newInWidth' : 'newOutWidth';
    const nameInput = h('input', {
      class: 'pl-in',
      placeholder: dir === 'in' ? 'e.g. Vocals 3-4' : 'e.g. Outboard 7-8',
      'aria-label': 'New ' + (dir === 'in' ? 'input' : 'output') + ' bus name',
      'data-k': 'new-' + dir + '-name',
      value: st[nameKey],
      oninput: e => { st[nameKey] = e.target.value; },
    });
    const wPick = h('select', {
      class: 'pl-pick',
      'aria-label': 'Bus width',
      onchange: e => { st[widthKey] = +e.target.value; },
    }, h('option', { value: 1, selected: st[widthKey] === 1 }, 'Mono'), h('option', { value: 2, selected: st[widthKey] === 2 }, 'Stereo'));
    return h('section', { class: 'rcard', 'aria-label': title },
      h('h3', null, title),
      h('div', { class: 'io-bus-list' },
        list.map((b, i) => {
          const inp = h('input', {
            class: 'pl-in',
            value: b.name,
            'aria-label': title + ' ' + (i + 1) + ' name',
            onchange: e => { if (e.target.value.trim()) g.act('io.bus.rename', { dir, index: i, name: e.target.value.trim() }); },
          });
          return h('div', { class: 'io-bus', 'data-bus': dir + '-' + i },
            inp,
            h('span', { class: 'ch' }, chLabel(b)),
            h('span', { class: 'ch' }, b.width === 1 ? 'Mono' : 'Stereo'),
            i > 0
              ? h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': 'Remove ' + b.name, onclick: () => { g.act('io.bus.remove', { dir, index: i }); paint(); } }, '\u00d7')
              : h('span', { class: 'ch' }, 'Main'));
        })),
      h('div', { class: 'io-row' },
        nameInput,
        wPick,
        h('button', {
          type: 'button',
          class: 'pl-b',
          'data-k': 'add-' + dir + '-bus',
          onclick: () => {
            const nm = st[nameKey].trim() || (dir === 'in' ? 'In ' : 'Out ') + (list.length + 1);
            g.act('io.bus.add', { dir, name: nm, width: st[widthKey] });
            st[nameKey] = '';
            paint();
          },
        }, 'Add bus')));
  };

  const paint = () => {
    const s = S(), io = getIo(), top = el.scrollTop;
    const pdcSamples = M.status && M.status.mix && M.status.mix.pdc ? Number(M.status.mix.pdc.total || 0) : 0;
    const rtMs = ((io.bufferSize * 2 + pdcSamples) * 1000 / Math.max(8000, io.sampleRate)).toFixed(1);
    const armedCount = (s.tracks || []).filter(t => !!t.arm).length;

    const outSel = h('select', {
      class: 'pl-pick',
      'aria-label': 'Audio output device',
      'data-k': 'io-out-dev',
      onchange: e => applySink(e.target.value),
    },
    h('option', { value: '', selected: !st.sinkId }, 'System Default'),
    ...st.outputs.map(d => h('option', { value: d.id, selected: st.sinkId === d.id }, d.name)));

    const rateSel = h('select', {
      class: 'pl-pick',
      'aria-label': 'Sample rate',
      onchange: e => { const nio = getIo(); nio.sampleRate = +e.target.value; if (M.io) M.io.configure(nio); paint(); },
    }, st.rates.map(r => h('option', { value: r, selected: Math.round(io.sampleRate) === r }, (r / 1000) + ' kHz')));

    const bufSel = h('select', {
      class: 'pl-pick',
      'aria-label': 'Buffer size',
      onchange: e => { const nio = getIo(); nio.bufferSize = +e.target.value; if (M.io) M.io.configure(nio); paint(); },
    }, st.buffers.map(b => h('option', { value: b, selected: io.bufferSize === b }, b + ' spl')));

    const llRange = h('input', {
      type: 'range',
      min: 0,
      max: 25,
      step: 0.5,
      value: io.lowLatencyLimitMs,
      'aria-label': 'Low Latency Mode limit in milliseconds',
      'data-k': 'io-ll-range',
      oninput: e => { g.act('io.lowLatency', { limitMs: +e.target.value, active: +e.target.value > 0 ? 1 : 0 }, 'io-ll'); },
    });

    const hwSendSel = h('select', {
      class: 'pl-pick',
      'aria-label': 'Hardware insert send bus',
      onchange: e => g.act('io.hwInsert.set', { sendBus: +e.target.value, returnBus: io.hwInsert.returnBus, latencySamples: io.hwInsert.latencySamples, calibrated: io.hwInsert.calibrated }),
    }, h('option', { value: -1, selected: io.hwInsert.sendBus < 0 }, 'None'), ...io.outputBuses.map((b, i) => h('option', { value: i, selected: io.hwInsert.sendBus === i }, b.name)));

    const hwRetSel = h('select', {
      class: 'pl-pick',
      'aria-label': 'Hardware insert return bus',
      onchange: e => g.act('io.hwInsert.set', { sendBus: io.hwInsert.sendBus, returnBus: +e.target.value, latencySamples: io.hwInsert.latencySamples, calibrated: io.hwInsert.calibrated }),
    }, h('option', { value: -1, selected: io.hwInsert.returnBus < 0 }, 'None'), ...io.inputBuses.map((b, i) => h('option', { value: i, selected: io.hwInsert.returnBus === i }, b.name)));

    // Combine discovered MIDI ports with configured song descriptors.
    const midiMap = new Map();
    for (const p of st.midiIn) midiMap.set('in:' + p.id, { portId: 'in:' + p.id, name: p.name, isInput: 1, enabled: 1, clock: 0, sync: 0, mpe: 0, channel: 0, offsetMs: 0 });
    for (const p of st.midiOut) midiMap.set('out:' + p.id, { portId: 'out:' + p.id, name: p.name, isInput: 0, enabled: 1, clock: 0, sync: 0, mpe: 0, channel: 0, offsetMs: 0 });
    for (const m of io.midiPorts) midiMap.set(m.portId, Object.assign(midiMap.get(m.portId) || {}, m));
    const midiList = [...midiMap.values()];

    el.replaceChildren(
      h('div', { class: 'rbar' },
        h('h2', null, 'I/O Patchbay'),
        h('span', { class: 'io-pill ' + (io.lowLatencyActive && io.lowLatencyLimitMs > 0 ? 'warn' : 'ok') },
          io.lowLatencyActive && io.lowLatencyLimitMs > 0 ? 'Low Latency ' + io.lowLatencyLimitMs + ' ms' : 'Full PDC (65,536 spl cap)'),
        h('span', { class: 'sp' }),
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'io-refresh', onclick: refreshDevices }, 'Scan Devices')),

      h('div', { class: 'io-grid' },
        // ---- Audio Interface & Low Latency Mode
        h('section', { class: 'rcard', 'aria-label': 'Audio interface' },
          h('h3', null, 'Audio Interface'),
          h('p', { class: 'io-note' }, st.deviceNote + '. Up to 32 physical input & output channels.'),
          h('div', { class: 'io-row' },
            h('label', null, 'Output ', outSel),
            h('label', null, 'Rate ', rateSel),
            h('label', null, 'Buffer ', bufSel)),
          h('div', { class: 'io-row' },
            h('button', {
              type: 'button',
              class: 'pl-b' + (io.lowLatencyActive && io.lowLatencyLimitMs > 0 ? ' on' : ''),
              'data-k': 'io-ll-toggle',
              onclick: () => {
                const next = !(io.lowLatencyActive && io.lowLatencyLimitMs > 0);
                g.act('io.lowLatency', { limitMs: next ? (io.lowLatencyLimitMs > 0 ? io.lowLatencyLimitMs : 5) : 0, active: next ? 1 : 0 });
                paint();
              },
            }, io.lowLatencyActive && io.lowLatencyLimitMs > 0 ? 'Low Latency: ON' : 'Low Latency: OFF'),
            h('label', { style: { flex: '1', minWidth: '170px' } }, 'Limit ', llRange, h('span', null, io.lowLatencyLimitMs.toFixed(1) + ' ms'))),
          h('div', { class: 'io-kv' },
            h('div', { class: 'io-stat' }, h('small', null, 'Round-Trip'), h('b', null, rtMs + ' ms')),
            h('div', { class: 'io-stat' }, h('small', null, 'PDC Active'), h('b', null, pdcSamples + ' spl')),
            h('div', { class: 'io-stat' }, h('small', null, 'Armed Tracks'), h('b', null, String(armedCount))))),

        // ---- Hardware Insert & Latency Ping
        h('section', { class: 'rcard', 'aria-label': 'Hardware insert ping' },
          h('h3', null, 'External Hardware Insert & Ping'),
          h('p', { class: 'io-note' }, 'Routes a track insert through an outboard send/return pair and measures impulse round-trip latency for sample-accurate PDC alignment.'),
          h('div', { class: 'io-row' },
            h('label', null, 'Send Bus ', hwSendSel),
            h('label', null, 'Return Bus ', hwRetSel)),
          h('div', { class: 'io-row' },
            h('button', { type: 'button', class: 'pl-b', 'data-k': 'io-ping', onclick: runPing }, 'Ping Hardware'),
            h('span', { class: 'io-ping-out', 'data-k': 'io-ping-out' },
              st.pingStatus || (io.hwInsert.calibrated ? io.hwInsert.latencySamples + ' spl (' + (io.hwInsert.latencySamples * 1000 / Math.max(8000, io.sampleRate)).toFixed(2) + ' ms)' : 'Not calibrated')))),

        // ---- Named Buses
        busEditor('in', 'Input Buses (up to 32 ch)', io.inputBuses),
        busEditor('out', 'Output & Cue Buses (up to 32 ch)', io.outputBuses),

        // ---- Track Routing Matrix
        h('section', { class: 'rcard io-wide', 'aria-label': 'Track routing matrix' },
          h('h3', null, 'Track Routing, Arm, Monitoring & Headphone Cues'),
          h('div', { class: 'io-table-wrap' },
            h('table', { class: 'io-table' },
              h('thead', null, h('tr', null,
                h('th', null, 'Track'),
                h('th', null, 'Input Bus'),
                h('th', null, 'Output Bus'),
                h('th', null, 'Arm'),
                h('th', null, 'Monitor'),
                h('th', null, 'Cue A'),
                h('th', null, 'Cue B'))),
              h('tbody', null, (s.tracks || []).map((tr, t) => {
                const cues = Array.isArray(tr.cueSend) ? tr.cueSend : [0, 0];
                const inSel = h('select', { class: 'pl-pick', 'aria-label': tr.name + ' input bus', onchange: e => g.act('io.track.inputBus', { t, value: +e.target.value }) },
                  h('option', { value: -1, selected: tr.inputBus === -1 }, 'None'),
                  ...io.inputBuses.map((b, i) => h('option', { value: i, selected: (tr.inputBus ?? 0) === i }, b.name)));
                const outS = h('select', { class: 'pl-pick', 'aria-label': tr.name + ' output bus', onchange: e => g.act('io.track.outputBus', { t, value: +e.target.value }) },
                  ...io.outputBuses.map((b, i) => h('option', { value: i, selected: (tr.outputBus ?? 0) === i }, b.name)));
                const monSel = h('select', { class: 'pl-pick', 'aria-label': tr.name + ' monitor mode', onchange: e => g.act('io.track.monitor', { t, value: e.target.value }) },
                  ['OFF', 'AUTO', 'IN'].map(m => h('option', { value: m, selected: (tr.monitor || 'AUTO') === m }, m)));
                const cueControl = ci => h('div', { class: 'io-cue-sl' },
                  h('input', {
                    type: 'range', min: 0, max: 100, step: 1, value: Math.round((cues[ci] || 0) * 100),
                    'aria-label': tr.name + ' Cue ' + (ci === 0 ? 'A' : 'B'),
                    oninput: e => g.act('io.track.cueSend', { t, cue: ci, value: (+e.target.value) / 100 }, 'cue' + t + ci),
                  }),
                  h('span', null, Math.round((cues[ci] || 0) * 100) + '%'));
                return h('tr', null,
                  h('td', null, h('span', { class: 'io-tname' }, h('i', { class: 'io-dot', style: { background: PAL[t % PAL.length] } }), g.nice(tr.name))),
                  h('td', null, inSel),
                  h('td', null, outS),
                  h('td', null, h('button', { type: 'button', class: 'pl-b io-arm' + (tr.arm ? ' on' : ''), 'data-k': 'arm-' + t, 'aria-pressed': String(!!tr.arm), onclick: () => { g.act('io.track.arm', { t }); paint(); } }, tr.arm ? 'ARM' : 'Arm')),
                  h('td', null, monSel),
                  h('td', null, cueControl(0)),
                  h('td', null, cueControl(1)));
              }))))),

        // ---- MIDI Routing, Clock & MPE
        h('section', { class: 'rcard io-wide', 'aria-label': 'MIDI routing' },
          h('h3', null, 'MIDI Inputs, Outputs, Clock & MPE'),
          midiList.length
            ? midiList.map(m => h('div', { class: 'io-midi-row' },
                h('span', null, h('b', null, m.name), ' ', h('span', { class: 'io-pill' }, m.isInput ? 'IN' : 'OUT')),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.enabled, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, enabled: e.target.checked ? 1 : 0 }) }), 'Active'),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.clock, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, clock: e.target.checked ? 1 : 0 }) }), 'Clock'),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.sync, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, sync: e.target.checked ? 1 : 0 }) }), 'Sync'),
                h('label', null, h('input', { type: 'checkbox', checked: !!m.mpe, onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, mpe: e.target.checked ? 1 : 0 }) }), 'MPE'),
                h('input', { type: 'number', class: 'pl-in', min: -500, max: 500, value: m.offsetMs || 0, title: 'Offset ms', 'aria-label': m.name + ' timing offset ms', onchange: e => g.act('io.midi.set', { portId: m.portId, name: m.name, isInput: m.isInput, offsetMs: +e.target.value || 0 }) })))
            : h('p', { class: 'io-empty' }, 'No external MIDI ports detected yet. Connect a MIDI device and click Scan Devices.'))));
    el.scrollTop = top;
  };

  refreshDevices();
  return { paint };
};
})();
