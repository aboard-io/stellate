// Shared by the page and tools/jam_relay.mjs. The sequence covers both
// incremental edits and Sync. A heartbeat must never reset it.
(function () {
'use strict';
const bytes = 1 << 20, ops = 1024;
/** @param {JamMessage} msg @param {Map<string,JamSequence>} seen */
function admit(msg,seen) {
  if (!msg || typeof msg.from !== 'string' || !msg.from || typeof msg.t !== 'string') return false;
  if (msg.ops !== undefined && (!Array.isArray(msg.ops) || msg.ops.length > ops)) return false;
  if (msg.t === 'ops' && !msg.ops?.length || msg.t === 'snapshot' && !msg.song) return false;
  const {from,session=0,seq} = msg, last = seen.get(from);
  if (!Number.isSafeInteger(session) || session < 0 || last && session < last.session) return false;
  if (seq !== undefined || msg.t === 'ops' || msg.t === 'snapshot') {
    if (seq === undefined || !Number.isSafeInteger(seq) || seq <= 0 ||
        last && session === last.session && seq <= last.seq) return false;
    seen.set(from,{session,seq});
  } else if (msg.t === 'bye' && !session) seen.delete(from);
  return true;
}
const wire = {bytes,ops,admit};
if (typeof window !== 'undefined') window.S88JamWire = wire;
if (typeof module !== 'undefined' && module.exports) module.exports = wire;
})();
