// Background worker script for the fixture repository. MIT
importScripts('./helper.js');

function handleMessage(ev) {
  const data = ev && ev.data ? ev.data : { name: 'idle', count: 0 };
  return { ok: true, label: String(data.name) + ':' + String(data.count) };
}

if (typeof self !== 'undefined' && self.addEventListener) {
  self.addEventListener('message', handleMessage);
}
