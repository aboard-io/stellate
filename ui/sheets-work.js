// One piece of work of ui/sheets-worker.js, as a function: the same in the worker and in node. Defines S88SheetsWork(job).
(function (root) {
'use strict';
const tools = {
  look: ({ sheet }) => ({ ...sheet }),
  copy: ({ sheet, how }) => root.S88ThirdCopyDsp.copy(sheet, how),
  lamp: ({ sheet, how, sizes }) => root.S88ThirdCopyDsp.lamp(sheet, sizes, how),
  shadow: ({ sheet, how }) => root.S88AdvanceNoticeDsp.shadow(sheet, how),
};
root.S88SheetsWork = job => {
  const sheet = tools[job.tool](job), [w, h] = job.page || [360, 180];
  // (a sheet enlarged is higher as well: its top edge is drawn at as many times 12 kHz)
  return { sheet, dark: job.page === null ? new Uint8Array(0) : root.S88ThirdCopyDsp.picture(sheet, w, h, job.top) };
};
})(typeof window !== 'undefined' ? window : globalThis);
