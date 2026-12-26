// A private channel from export-worker. Only the finished reading goes to the page.
'use strict';
try { importScripts('faults.js'); } catch { /* it works without it */ }
importScripts('os/app/reference-math.js');
self.onmessage = ({ data: { rate, port } }) => {
  const meter = /** @type {any} */ (self).referenceMath.meter(rate);
  port.onmessageerror = () => self.postMessage({ error: 'Could not read the mix samples.' });
  port.onmessage = ({ data }) => {
    if (data) meter.push(data[0], data[1]);
    else self.postMessage({ done: meter.finish() });
  };
};
