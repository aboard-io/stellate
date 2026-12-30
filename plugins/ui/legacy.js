// Loaded only by the comparison build.
(function (root) {
  /** @param {Window} w @returns {w is Window & {__JUCE__:{backend:{addEventListener(key:string,fn:(o:{promiseId:number,result:unknown})=>void):void;emitEvent(key:string,o:object):void}}}} */
  function ready(w) { return '__JUCE__' in w; }
  if (!ready(root)) return;
  const backend=root.__JUCE__.backend;
  let next=0;
  /** @type {Map<number,(result:unknown)=>void>} */
  const waiting=new Map();
  backend.addEventListener('__juce__complete',({promiseId,result})=>{
    waiting.get(promiseId)?.(result);
    waiting.delete(promiseId);
  });
  root.S88LegacyBridge={postMessage(params) {
    return new Promise(resolve=>{
      const resultId=++next;
      waiting.set(resultId,resolve);
      backend.emitEvent('__juce__invoke',{name:'s88',params,resultId});
    });
  }};
})(window);
