// A private channel from export-worker. Only the finished reading goes to the page.
'use strict';
try { importScripts('lib/l10n/fluent.js', 'lib/l10n/catalog.js', 'lib/l10n/catalog-en.js', 'lib/l10n/index.js'); importScripts('faults.js'); } catch { /* it works without it */ }
importScripts('os/app/reference-math.js');
self.onmessage = ({ data: { rate, port } }) => {
  const meter = /** @type {any} */ (self).referenceMath.meter(rate);
  port.onmessageerror = () => self.postMessage({ error: S88L10n.t('ui-reference-meter-worker-could-not-read-the-mix-samples-error') });
  port.onmessage = ({ data }) => {
    if (data) meter.push(data[0], data[1]);
    else self.postMessage({ done: meter.finish() });
  };
};
