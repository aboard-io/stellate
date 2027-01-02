var S88Engine=(()=>{var _scriptName=globalThis.document?.currentScript?.src;return async function(moduleArg={}){var Module=moduleArg;var ENVIRONMENT_IS_WEB=!!globalThis.window;var ENVIRONMENT_IS_WORKER=!!globalThis.WorkerGlobalScope;var ENVIRONMENT_IS_NODE=globalThis.process?.versions?.node&&globalThis.process?.type!="renderer";var thisProgram="./this.program";if(typeof __filename!=="undefined")_scriptName=__filename;else if(ENVIRONMENT_IS_WORKER)_scriptName=self.location.href;var scriptDirectory="";function locateFile(path){if(Module["locateFile"])return Module["locateFile"](path,scriptDirectory);return scriptDirectory+path}var readAsync,readBinary;if(ENVIRONMENT_IS_NODE){var fs=require("node:fs");scriptDirectory=__dirname+"/";readBinary=filename=>{filename=isFileURI(filename)?new URL(filename):filename;var ret=fs.readFileSync(filename);return ret};readAsync=async(filename,binary=true)=>{filename=isFileURI(filename)?new URL(filename):filename;var ret=fs.readFileSync(filename,binary?void 0:"utf8");return ret};if(process.argv.length>1)thisProgram=process.argv[1].replace(/\\/g,"/");process.argv.slice(2);0}else if(ENVIRONMENT_IS_WEB||ENVIRONMENT_IS_WORKER){try{scriptDirectory=new URL(".",_scriptName).href}catch{}if(ENVIRONMENT_IS_WORKER)readBinary=url=>{var xhr=new XMLHttpRequest;xhr.open("GET",url,false);xhr.responseType="arraybuffer";xhr.send(null);return new Uint8Array(xhr.response)};readAsync=async url=>{var response=await fetch(url,{credentials:"same-origin"});if(response.ok)return response.arrayBuffer();throw new Error(response.status+" : "+response.url)}}var out=console.log.bind(console);var err=console.error.bind(console);var wasmBinary;var ABORT=false;var isFileURI=filename=>filename.startsWith("file://");var runtimeInitialized=false;function getMemoryBuffer(){return wasmMemory.buffer}function updateMemoryViews(){if(HEAP8?.buffer?.resizable)return;var b=getMemoryBuffer();HEAP8=new Int8Array(b);Module["HEAPU8"]=HEAPU8=new Uint8Array(b);Module["HEAP32"]=HEAP32=new Int32Array(b);HEAPU32=new Uint32Array(b);Module["HEAPF32"]=new Float32Array(b);HEAP64=new BigInt64Array(b)}function preRun(){}function initRuntime(){runtimeInitialized=true;wasmExports["o"]()}function postRun(){}function abort(what){what=`Aborted(${what})`;err(what);ABORT=true;what+=". Build with -sASSERTIONS for more info.";if(runtimeInitialized)___trap();throw new WebAssembly.RuntimeError(what)}var wasmBinaryFile;function findWasmBinary(){return locateFile("s88engine.wasm")}function getBinarySync(file){if(file==wasmBinaryFile&&wasmBinary)return new Uint8Array(wasmBinary);if(readBinary)return readBinary(file);throw"both async and sync fetching of the wasm failed"}async function getWasmBinary(binaryFile){if(!wasmBinary)try{return await readAsync(binaryFile)}catch{}return getBinarySync(binaryFile)}async function instantiateArrayBuffer(binaryFile,imports){try{var binary=await getWasmBinary(binaryFile);var instance=await WebAssembly.instantiate(binary,imports);return instance}catch(reason){err(`failed to asynchronously prepare wasm: ${reason}`);abort(reason)}}async function instantiateAsync(binary,binaryFile,imports){if(!binary&&!ENVIRONMENT_IS_NODE)try{var response=fetch(binaryFile,{credentials:"same-origin"});var instantiationResult=await WebAssembly.instantiateStreaming(response,imports);return instantiationResult}catch(reason){err(`wasm streaming compile failed: ${reason}`);err("falling back to ArrayBuffer instantiation")}return instantiateArrayBuffer(binaryFile,imports)}function getWasmImports(){var imports={a:wasmImports};return imports}var HEAP8;var HEAP32;var HEAPU32;var HEAPU8;var stringToUTF8Array=(str,heap,outIdx,maxBytesToWrite)=>{if(!(maxBytesToWrite>0))return 0;var startIdx=outIdx;var endIdx=outIdx+maxBytesToWrite-1;for(var i=0;i<str.length;++i){var u=str.codePointAt(i);if(u<=127){if(outIdx>=endIdx)break;heap[outIdx++]=u}else if(u<=2047){if(outIdx+1>=endIdx)break;heap[outIdx++]=192|u>>6;heap[outIdx++]=128|u&63}else if(u<=65535){if(outIdx+2>=endIdx)break;heap[outIdx++]=224|u>>12;heap[outIdx++]=128|u>>6&63;heap[outIdx++]=128|u&63}else{if(outIdx+3>=endIdx)break;heap[outIdx++]=240|u>>18;heap[outIdx++]=128|u>>12&63;heap[outIdx++]=128|u>>6&63;heap[outIdx++]=128|u&63;i++}}heap[outIdx]=0;return outIdx-startIdx};var stringToUTF8=(str,outPtr,maxBytesToWrite)=>stringToUTF8Array(str,HEAPU8,outPtr,maxBytesToWrite);var HEAP64;var bigintToI53Checked=num=>num<-9007199254740992||num>9007199254740992?NaN:Number(num);var checkWasiClock=clock_id=>clock_id>=0&&clock_id<=3;var _emscripten_date_now=()=>Date.now();var _emscripten_get_now=()=>performance.now();var getHeapMax=()=>268435456;var ENV={};var getExecutableName=()=>thisProgram;var getEnvStrings=()=>{if(!getEnvStrings.strings){var lang=(globalThis.navigator?.language??"C").replace("-","_")+".UTF-8";var env={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:lang,_:getExecutableName()};for(var x in ENV)if(ENV[x]===void 0)delete env[x];else env[x]=ENV[x];var strings=[];for(var x in env)strings.push(`${x}=${env[x]}`);getEnvStrings.strings=strings}return getEnvStrings.strings};var lengthBytesUTF8=str=>{var len=0;for(var i=0;i<str.length;++i){var u=str.codePointAt(i);if(u<=127)len++;else if(u<=2047)len+=2;else if(u<=65535)len+=3;else{len+=4;i++}}return len};var UTF8Decoder=globalThis.TextDecoder&&new TextDecoder;var findStringEnd=(heapOrArray,idx,maxBytesToRead,ignoreNul)=>{var maxIdx=idx+maxBytesToRead;if(ignoreNul)return maxIdx;while(heapOrArray[idx]&&!(idx>=maxIdx))++idx;return idx};var UTF8ArrayToString=(heapOrArray,idx=0,maxBytesToRead,ignoreNul)=>{var endPtr=findStringEnd(heapOrArray,idx,maxBytesToRead,ignoreNul);if(endPtr-idx>16&&heapOrArray.buffer&&UTF8Decoder)return UTF8Decoder.decode(heapOrArray.subarray(idx,endPtr));var str="";while(idx<endPtr){var u0=heapOrArray[idx++];if(!(u0&128)){str+=String.fromCharCode(u0);continue}var u1=heapOrArray[idx++]&63;if((u0&224)==192){str+=String.fromCharCode((u0&31)<<6|u1);continue}var u2=heapOrArray[idx++]&63;if((u0&240)==224)u0=(u0&15)<<12|u1<<6|u2;else u0=(u0&7)<<18|u1<<12|u2<<6|heapOrArray[idx++]&63;if(u0<65536)str+=String.fromCharCode(u0);else{var ch=u0-65536;str+=String.fromCharCode(55296|ch>>10,56320|ch&1023)}}return str};var printCharBuffers=[null,[],[]];var printChar=(stream,curr)=>{var buffer=printCharBuffers[stream];if(!curr||curr===10){(stream===1?out:err)(UTF8ArrayToString(buffer));buffer.length=0}else buffer.push(curr)};var growMemory=size=>{var oldHeapSize=wasmMemory.buffer.byteLength;var pages=(size-oldHeapSize+65535)/65536|0;try{wasmMemory.grow(pages);updateMemoryViews();return 1}catch(e){}};var UTF8ToString_cache={};if(Module["print"])out=Module["print"];if(Module["printErr"])err=Module["printErr"];if(Module["wasmBinary"])wasmBinary=Module["wasmBinary"];Module["UTF8ToString"]=(ptr,maxBytesToRead,ignoreNul)=>{var useCache=maxBytesToRead==null&&ptr>=1024&&ptr<2481020;if(useCache){var rtn=UTF8ToString_cache[ptr];if(rtn!=null)return rtn}rtn=ptr?UTF8ArrayToString(HEAPU8,ptr,maxBytesToRead,ignoreNul):"";if(useCache)UTF8ToString_cache[ptr]=rtn;return rtn};Module["stringToUTF8"]=stringToUTF8;Module["lengthBytesUTF8"]=lengthBytesUTF8;var ___trap,wasmMemory;function assignWasmExports(wasmExports){Module["_free"]=wasmExports["p"];Module["_malloc"]=wasmExports["q"];Module["_s88_init"]=wasmExports["r"];Module["_s88_load_library"]=wasmExports["s"];Module["_s88_load_tables"]=wasmExports["t"];Module["_s88_load_card"]=wasmExports["u"];Module["_s88_call"]=wasmExports["v"];Module["_s88_need"]=wasmExports["w"];Module["_s88_piece"]=wasmExports["x"];Module["_s88_pieces_done"]=wasmExports["y"];Module["_s88_lacked"]=wasmExports["z"];Module["_s88_midi"]=wasmExports["A"];Module["_s88_live"]=wasmExports["B"];Module["_s88_process"]=wasmExports["C"];Module["_s88_midi_out"]=wasmExports["D"];Module["_s88_midi_out_data"]=wasmExports["E"];Module["_s88_host_clock"]=wasmExports["F"];Module["_s88_stems"]=wasmExports["G"];Module["_s88_stem_layout"]=wasmExports["H"];Module["_s88_take_put"]=wasmExports["I"];Module["_s88_sung_build"]=wasmExports["J"];Module["_s88_take_part"]=wasmExports["K"];Module["_s88_take_part_frames"]=wasmExports["L"];Module["_s88_in_left"]=wasmExports["M"];Module["_s88_in_right"]=wasmExports["N"];Module["_s88_input"]=wasmExports["O"];Module["_s88_out_left"]=wasmExports["P"];Module["_s88_out_right"]=wasmExports["Q"];Module["_s88_status"]=wasmExports["R"];Module["_s88_status_numbers"]=wasmExports["S"];Module["_s88_resting"]=wasmExports["T"];Module["_s88_idle"]=wasmExports["U"];Module["_s88_tap_watch"]=wasmExports["V"];Module["_s88_tap_stop"]=wasmExports["W"];Module["_s88_tap_stop_all"]=wasmExports["X"];Module["_s88_tap_active"]=wasmExports["Y"];Module["_s88_tap_pack"]=wasmExports["Z"];Module["_s88_tap_data"]=wasmExports["_"];Module["_s88_tap_error"]=wasmExports["$"];Module["_s88_heap_top"]=wasmExports["aa"];Module["_s88_heap_ask"]=wasmExports["ba"];Module["_s88_heap"]=wasmExports["ca"];___trap=wasmExports["da"];wasmMemory=wasmExports["n"];wasmExports["__indirect_function_table"]}var wasmImports={g:()=>abort(""),l:(timezone,daylight,std_name,dst_name)=>{var currentYear=(new Date).getFullYear();var winter=new Date(currentYear,0,1);var summer=new Date(currentYear,6,1);var winterOffset=winter.getTimezoneOffset();var summerOffset=summer.getTimezoneOffset();var stdTimezoneOffset=Math.max(winterOffset,summerOffset);HEAPU32[timezone>>2]=stdTimezoneOffset*60;HEAP32[daylight>>2]=Number(winterOffset!=summerOffset);var extractZone=timezoneOffset=>{var sign=timezoneOffset>=0?"-":"+";var absOffset=Math.abs(timezoneOffset);var hours=String(Math.floor(absOffset/60)).padStart(2,"0");var minutes=String(absOffset%60).padStart(2,"0");return`UTC${sign}${hours}${minutes}`};var winterName=extractZone(winterOffset);var summerName=extractZone(summerOffset);if(summerOffset<winterOffset){stringToUTF8(winterName,std_name,17);stringToUTF8(summerName,dst_name,17)}else{stringToUTF8(winterName,dst_name,17);stringToUTF8(summerName,std_name,17)}},f:function(clk_id,ignored_precision,ptime){ignored_precision=bigintToI53Checked(ignored_precision);if(!checkWasiClock(clk_id))return 28;var now;if(clk_id===0)now=_emscripten_date_now();else if(1)now=_emscripten_get_now();else return 52;var nsec=Math.round(now*1e6);HEAP64[ptime>>3]=BigInt(nsec);return 0},b:()=>getHeapMax(),c:_emscripten_get_now,e:()=>0,j:(__environ,environ_buf)=>{var bufSize=0;var envp=0;for(var string of getEnvStrings()){var ptr=environ_buf+bufSize;HEAPU32[__environ+envp>>2]=ptr;bufSize+=stringToUTF8(string,ptr,1/0)+1;envp+=4}return 0},k:(penviron_count,penviron_buf_size)=>{var strings=getEnvStrings();HEAPU32[penviron_count>>2]=strings.length;var bufSize=0;for(var string of strings)bufSize+=lengthBytesUTF8(string)+1;HEAPU32[penviron_buf_size>>2]=bufSize;return 0},d:(fd,iov,iovcnt,pnum)=>{var num=0;for(var i=0;i<iovcnt;i++){var ptr=HEAPU32[iov>>2];var len=HEAPU32[iov+4>>2];iov+=8;for(var j=0;j<len;j++)printChar(fd,HEAPU8[ptr+j]);num+=len}HEAPU32[pnum>>2]=num;return 0},i:function(){return typeof AudioWorkletProcessor!=="undefined"},a:function(){return(globalThis.__s88now||Date.now)()},m:to=>growMemory(to)||0,h:function(percent){if(globalThis.s88SungProgress)globalThis.s88SungProgress(percent)}};var wasmExports;wasmExports=await async function(){function receiveInstance(instance){wasmExports=instance.exports;assignWasmExports(wasmExports);updateMemoryViews();return wasmExports}var info=getWasmImports();var instantiateWasm=Module["instantiateWasm"];if(instantiateWasm)return new Promise(resolve=>{instantiateWasm(info,(inst,mod)=>{0;resolve(receiveInstance(inst))})});wasmBinaryFile??=findWasmBinary();var result=await instantiateAsync(wasmBinary,wasmBinaryFile,info);result.module;return receiveInstance(result.instance)}();await async function(){preRun();if(ABORT)return;initRuntime();postRun()}();wasmBinary=Module["wasmBinary"]=null;
;return Module}})();if(typeof exports==="object"&&typeof module==="object"){module.exports=S88Engine;module.exports.default=S88Engine}else if(typeof define==="function"&&define["amd"])define([],()=>S88Engine);
// An AudioWorklet loads every file as a module: the factory has to be put on the global object to be seen by worklet.js
globalThis.S88Engine = S88Engine;
// An engine from a program already compiled, or from its bytes. A page compiles it once (WebAssembly.compile) and all its engines
// share that: the bytes, 7 MB, and the code the browser makes of them are then there once, and a second engine starts sooner
S88Engine.of = (program, o) => program instanceof WebAssembly.Module
  ? new Promise((made, failed) => S88Engine({ ...o, instantiateWasm: (imports, done) => { WebAssembly.instantiate(program, imports).then(x => done(x, program), failed); return {}; } }).then(made, failed))
  : S88Engine({ ...o, wasmBinary: program });
// The big files a piece at a time (src/stellate88/Pieces.h), the same for a page's worklet, a worker and node. An engine is given
// the lists of the sample library, the wavetables and a card of samples, and then what its song reads of them.
//   list(kind, json, bytes, name?)   'library', 'tables' or 'card': the list, and how many bytes of data the file has
//   need()                           [[id, file, at, bytes], ...]: wanted, and not said before
//   put(id, bytes)                   a piece that has come (null: it cannot); done(): those are in the song
//   lacked()                         the command just given wants pieces first: put them in and give it again
//   feed(read)                       where a file can be read at once: read(file, at, bytes) -> Uint8Array or null
//   run(read, give)                  a command given, what it wants put in, and given again if it lacked that
//   open({ lib, tables, cards })     an engine given all a page has, where files can be read at once (a worker, node, the bytes in
//                                    hand): its read. Each file: { json, buf or blob, at?, bytes? }, a card's name too
S88Engine.pieces = m => {
  const NETS = /^(singer-[a-z-]+|vox-ml)$/;
  /** the bytes of a file, whole in hand or in a blob @param {EngineFile} r @returns {{ size: number, bytes(at: number, n: number): Uint8Array }} */
  const open = r => {
    if (r.buf) { const all = new Uint8Array(r.buf); return { size: all.length, bytes: (at, n) => all.subarray(at, at + n) }; }
    const { blob } = r; return { size: blob.size, bytes: (at, n) => new Uint8Array(new FileReaderSync().readAsArrayBuffer(blob.slice(at, at + n))) };
  };
  /** @param {EngineFile} r @param {boolean} [wav] @returns {EngineSource} */
  const source = (r, wav) => {
    const { size, bytes } = open(r);
    const d = r.at != null ? { at: r.at, bytes: r.bytes } : wav ? S88Engine.wavData(bytes(0, 4096)) || { at: size, bytes: 0 } : { at: 0, bytes: size };
    return { bytes: Math.min(d.bytes, size - d.at), read: (at, n) => bytes(d.at + at, n) };
  };
  // Node's render calls are synchronous. Resolve a cold card beside the
  // engine, or in the project asset tree for a private build.
  const local = (/** @type {string} */ file) => {
    if (typeof require !== 'function' || !/^cards\/[a-z0-9-]+\.bin$/.test(file)) return null;
    const fs = require('node:fs'), path = require('node:path');
    for (const dir of [__dirname, path.resolve('ui')]) {
      const name = path.join(dir, file);
      if (fs.existsSync(name)) return source({buf: fs.readFileSync(name)});
    }
    return null;
  };
  // A worker can also be used outside the page's export flow.
  const fetched = (/** @type {string} */ file) => {
    if (typeof XMLHttpRequest === 'undefined' || typeof document !== 'undefined' || !file.startsWith('cards/')) return null;
    try { const x = new XMLHttpRequest(); x.open('GET', file, false); x.responseType = 'arraybuffer'; x.send(); return x.status === 200 ? source({ buf: x.response }) : null; } catch (e) { return null; }
  };
  const text = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n) || (m._s88_heap_ask?.(n) && m._malloc(n)); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
  /** @type {EnginePieces} */ const P = {
    list(kind, json, bytes, name) {
      const j = text(json), n = kind === 'card' ? text(String(name)) : 0;
      const ok = n ? m._s88_load_card(n, j, 0, bytes) : (kind === 'library' ? m._s88_load_library : m._s88_load_tables)(j, 0, bytes);
      m._free(j); if (n) m._free(n);
      return !!ok;
    },
    need(includePending = false) { const s = m.UTF8ToString(m._s88_need(+includePending)); return s ? JSON.parse(s) : []; },
    put(id, bytes) { const p = m._s88_piece(id, bytes ? bytes.length : 0); if (p && bytes) m.HEAPU8.set(bytes, p); return !!p; },
    done: () => !!m._s88_pieces_done(),
    lacked: () => !!m._s88_lacked(),
    feed(read) {
      for (let k = 0; k < 4; ++k) { // (a song's are all said at once: again is only for what they lead to)
        const list = P.need(); if (!list.length) return;
        for (const [id, file, at, bytes] of list) P.put(id, read(file, at, bytes));
        P.done();
      }
    },
    run(read, give) { const r = give(), again = P.lacked(); P.feed(read); return again ? give() : r; },
    open({ lib, tables, cards = [] }) {
      /** @type {Record<string, EngineSource | null>} */ const files = {};
      const listed = !!(lib || tables);
      if (!listed) P.list('tables', '{}', 0);
      if (lib) { const f = files['samples'] = source(lib, true); P.list('library', lib.json, f.bytes); }
      if (tables) { const f = files['tables'] = source(tables, true); P.list('tables', tables.json, f.bytes); }
      for (const c of cards) {
        const f = source(c, false);
        if (listed && NETS.test(c.name)) files['cards/' + c.name + '.bin'] = f; // (megabytes, and most songs have no use for them)
        else if (listed && c.json && c.json !== '{}') { files[c.name] = f; P.list('card', c.json, f.bytes, c.name); }
        else { // (a small one, whole)
          const b = f.read(0, f.bytes), n = text(c.name), j = text(c.json || '{}'), p = m._malloc(b.length);
          if (!p) throw new Error('no memory for ' + c.name);
          m.HEAPU8.set(b, p); m._s88_load_card(n, j, p, b.length); m._free(n); m._free(j); m._free(p);
        }
      }
      return (file, at, n) => {
        if (!(file in files)) {
          // An explicit set of singers may omit a range for a SUNG render.
          const selected = file.startsWith('cards/singer-') && cards.some(c => c.name.startsWith('singer-'));
          files[file] = (!selected && local(file)) || fetched(file);
          if (!files[file] && /^cards\/vox-ml\.bin$/.test(file)) throw Error('Missing sound card ' + file);
        }
        const f = files[file]; return f ? f.read(at, n || f.bytes) : null;
      };
    },
  };
  return P;
};
// where the data of a WAV is, from its first bytes: { at, bytes }
S88Engine.wavData = head => {
  const b = head instanceof Uint8Array ? head : new Uint8Array(head), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let o = 12; o + 8 <= b.length;) { const n = v.getUint32(o + 4, true); if (v.getUint32(o) === 0x64617461) return { at: o + 8, bytes: n }; o += 8 + n + (n & 1); }
  return null;
};
