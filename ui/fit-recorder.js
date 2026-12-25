// The microphone, as it comes: every block of it to the page, unpacked (ui/room-model.js). Nothing is kept here.
/** @type {any} */ (globalThis).registerProcessor('s88-fit-recorder', class extends /** @type {any} */ (globalThis).AudioWorkletProcessor {
  /** @param {Float32Array[][]} inputs */
  process([input]) {
    if (!input || !input.length || !input[0]?.length) return true;
    const x = input[0].slice();
    for (let c = 1; c < input.length; ++c) for (let i = 0; i < x.length; ++i) x[i] += input[c][i];
    if (input.length > 1) for (let i = 0; i < x.length; ++i) x[i] /= input.length;
    this.port.postMessage(x, [x.buffer]);
    return true;
  }
});
