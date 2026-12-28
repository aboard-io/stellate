// The sums of Third Copy and Advance Notice, off the page's thread (ui/os/app/sheets.js asks). One at a time, in order.
// { id, tool, sheet, how, sizes?, page: [w, h] } -> { id, sheet, dark } or { id, error }. dark: the picture of what came out
'use strict';
try { importScripts('lib/l10n/fluent.js', 'lib/l10n/catalog.js', 'lib/l10n/catalog-en.js', 'lib/l10n/index.js'); importScripts('faults.js'); } catch { /* it works without it */ }
self.window = self;
importScripts('os/core/micro-frame.js', 'clip-analysis.js', 'third-copy-dsp.js', 'advance-notice-dsp.js', 'sheets-work.js');
self.onmessage = ({ data }) => {
  try {
    const { sheet, dark } = self.S88SheetsWork(data);
    const bytes = [...new Set([sheet.left.buffer, sheet.right.buffer, dark.buffer])];
    self.postMessage({ id: data.id, sheet, dark }, bytes);
  } catch (e) { self.S88Faults?.error('', e); self.postMessage({ id: data.id, error: String(e && e.message || e) }); }
};
