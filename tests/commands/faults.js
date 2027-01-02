// What went wrong, by command (ui/os/app/faults.js). There is no page here, so a small one stands in for ui/faults.js.
'use strict';
/** @typedef {{ (ok: unknown, why?: string): void, strictEqual(a: unknown, b: unknown, why?: string): void, deepStrictEqual(a: unknown, b: unknown, why?: string): void }} Assert
 * @typedef {{ S88C: { exec(id: string, args?: object): unknown }, S88App: { consoleList?: (text: string) => boolean } }} Page */
module.exports = (/** @type {unknown} */ _H, /** @type {Assert} */ assert) => {
  const of = (/** @type {string} */ name) => Reflect.get(globalThis, name);
  /** @type {Page} */ const { S88C: C, S88App: A } = Object.assign({}, { S88C: of('S88C'), S88App: of('S88App') });
  return {
    async 'faults: listed and copied as text, and refused where nothing keeps them'() {
      assert.strictEqual(C.exec('faults.list'), false);
      const list = ['STELLATE  fault in Stoats\nTypeError: x', 'STELLATE  warning in the page\ny'];
      /** @type {string[]} */ const lines = [];
      Reflect.set(globalThis, 'S88Faults', { list, text: () => list.join('\n\n'), ready: async () => {}, did() {}, command: () => false });
      A.consoleList = s => { lines.push(s); return true; };
      try {
        assert.deepStrictEqual(C.exec('faults.list'), { n: 2, items: list });
        assert.deepStrictEqual(lines, [list.join('\n\n')]);
        assert.deepStrictEqual(await C.exec('faults.copy'), { n: 2, text: list.join('\n\n') });
      } finally { Reflect.deleteProperty(globalThis, 'S88Faults'); delete A.consoleList; }
    },
  };
};
