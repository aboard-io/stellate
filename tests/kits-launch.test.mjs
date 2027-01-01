import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('a browser launch failure closes the listener and exits', () => {
  // Keep the event loop alive just like a real server, without opening a port.
  const preload = `
    import http from 'node:http';
    import { createRequire } from 'node:module';
    const require = createRequire(process.cwd() + '/package.json');
    // (whichever of the two is there, as the test itself looks for them)
    for (const name of ['playwright', 'playwright-core']) {
      try { require(name).chromium.launch = async () => { throw Error('deliberate launch refusal'); }; } catch { /* not there */ }
    }
    http.createServer = () => {
      let timer;
      return {
        once() {},
        address() { return { port: 42 }; },
        listen(port, host, ready) {
          timer = setInterval(() => {}, 1000);
          ready();
        },
        close(done) {
          clearInterval(timer);
          console.log('listener closed');
          done();
        },
        closeAllConnections() {}
      };
    };
  `;
  const child = spawnSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(preload),
    '--test', '--test-isolation=none', '--test-name-pattern=18. real',
    'tests/kits.test.mjs',
  ], { encoding: 'utf8', timeout: 6000 });
  const log = child.stdout + child.stderr;
  assert.equal(child.status, 1, child.error?.message || log);
  assert.match(log, /deliberate launch refusal/);
  assert.match(log, /listener closed/);
});
