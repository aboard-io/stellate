// Device routing is shared by all Web MIDI inputs. Track channels and
// learned settings belong to the song. The clock belongs to this machine.
(function (W) {
'use strict';
const {S88:M,S88App:A,S88C:C,S88Plain:P,S88MidiKnobs:knobs} = W;
const {h} = P, msg = W.S88L10n.t;

// Keep the manufacturer's prefix and the port number at the end.
/** @param {string} name */
function device(name) {
  const chars = Array.from(name);
  return chars.length <= 18 ? name : chars.slice(0,9).join('')+'…'+chars.slice(-8).join('');
}

function open(g,anchor) {
  const dialog = h('dialog',{class:'pl midi-setup','aria-label':msg('msetup-title')});
  let tab = 0, port = 0, t = g.U.t, field = 0, waiting = '', failed = false;
  const button = (label,fn,props) => h('button',{
    type:'button',class:'pl-b',onclick:fn,...props
  },label);
  /** @param {...unknown} items */
  const group = (...items) => items.some(Boolean) && h('section',null,...items.filter(Boolean));
  /** @param {string} text */
  const note = text => h('p',null,text);
  /** @param {string} title @param {HTMLElement} control */
  const row = (title,control) => h('div',{class:'ms-row'},h('b',null,title),control);
  const done = button(msg('app-done'),()=>dialog.close());
  const body = h('div',{class:'ms-body'});
  const top = h('div',{class:'ms-controls'}), content = h('div',{class:'ms-controls'});
  const status = h('p',{role:'status'});
  body.append(top,status,content);
  const enabled = () => !!A.U.zones.midi;
  const ports = () => enabled() ? M.midiPorts() : {inputs:[],outputs:[]};
  const read = (id,args) => C.describe('midi.'+id,args);
  const trackNames = () => M.song.tracks.map((tr,i)=>(i+1)+' · '+g.nice(tr.name));
  const unavailable = !navigator.requestMIDIAccess || !M.enableMidi;
  const cancel = () => {
    if (waiting && knobs.waiting===waiting) knobs.stop();
    waiting = '';
  };
  /** @param {string} label @param {string[]} list @param {number} value @param {(i:number)=>void} pick */
  function choose(label,list,value,pick,devices=false,missing=-1) {
    if (list.length<6) {
      const shown = devices ? list.map((s,i)=>i===missing ? s : device(s)) : list;
      const choices = P.choice(label,shown.map((s,i)=>[i,s]),value,pick);
      if (devices) choices.querySelectorAll('button').forEach((b,i)=>{
        if (i===missing) b.disabled = true;
        b.setAttribute('title',list[i]);
        b.setAttribute('aria-label',list[i]);
      });
      return choices;
    }
    const select = h('select',{'data-k':label,'aria-label':label,title:list[value],onchange:()=>pick(select.selectedIndex)},
      list.map((s,i)=>h('option',{value:i,selected:i===value,disabled:i===missing,title:s,'aria-label':s},s)));
    return select;
  }
  /** @param {string} key @param {string} id @param {string[]} [list] */
  function options(key,id,list) {
    const d = read(id), label = msg(key);
    return row(label,choose(label,list || d.opts,d.value,value=>{
      C.exec('midi.'+id,{value});
      paint();
    }));
  }
  /** @param {'inputs'|'outputs'} kind @param {{id:string}[]} devices */
  function routing(kind,devices) {
    const input = kind==='inputs', args = input ? {} : {p:port};
    const key = input ? 'msetup-in' : 'msetup-device', id = input ? 'clockIn' : 'port';
    const d = read(id,args), label = msg(key), ids = devices.map(device=>device.id);
    const list = [msg(input?'msetup-any':'msetup-off'),...d.opts.slice(1)];
    const missing = d.value>devices.length ? d.value : -1;
    const control = choose(label,list,d.value,i=>{
      // The native menu can outlive a port change. Resolve the displayed device by ID.
      const value = i ? ports()[kind].findIndex(p=>p.id===ids[i-1])+1 : 0;
      if (!i || value) C.exec('midi.'+id,{...args,value});
      paint();
    },true,missing);
    const line = row(label,control);
    if (missing>=0 && list.length>=6) line.append(note(list[missing]));
    return line;
  }
  function toggle(key,id,args={}) {
    const d = read(id,args);
    return row(msg(key),button(msg(d.on?'msetup-on':'msetup-off'),async e=>{
      const control = e.currentTarget;
      if (control.ariaBusy==='true') return;
      control.ariaBusy = 'true';
      await C.exec('midi.'+id,args);
      if (id==='web') {
        failed = !d.on && !enabled();
        if (!enabled()) knobs.teach(false);
        cancel();
      }
      paint();
    },{'data-k':id,'aria-label':msg(key),'aria-pressed':String(d.on)}));
  }
  function number(label,id,args,format) {
    const d = C.describe(id,args);
    const {value,min=0,max=d.opts.length-1,def,step=1} = d;
    return P.range({id:id+JSON.stringify(args),label,value,min,max,def,step,arrow:1,format,
      set:(value,merge)=>C.exec(id,{...args,value},{merge})});
  }
  function keys(inputs) {
    const on = A.keysByChannel(), mpe = read('mpe').value;
    const channels = M.plugin || on || mpe;
    const names = trackNames();
    return [
      inputs.length && h('section',null,h('b',null,msg('msetup-inputs')),
        inputs.map(d=>h('p',{title:d.name},d.name))),
      group(
        !M.plugin && toggle('msetup-by','byChannel'),
        A.zones().length && note(msg('msetup-zones')),
        !channels && row(msg('msetup-target'),choose(msg('msetup-target'),names,g.U.t,i=>{
          C.exec('track.select',{t:i});
          g.U.t = t = i;
          g.U.sel = [];
          g.paint();
          paint();
        }))
      ),
      group(
        options('msetup-mpe','mpe',['msetup-off','msetup-lower','msetup-upper','msetup-two'].map(k=>msg(k))),
        options('msetup-bend','mpeBend'),
        mpe && note(msg('msetup-mpe-track'))
      ),
      channels && h('section',null,h('b',null,msg('msetup-channels')),
        names.map((track,t)=>number(msg('msetup-channel',{track}),'track.midiCh',{t},v=>v ? String(v) : msg('msetup-off'))))
    ];
  }
  function clock({inputs,outputs}) {
    const args = {p:port};
    return [
      group(
        options('msetup-source','source',[msg('msetup-internal'),msg(M.plugin?'msetup-host-clock':'msetup-midi')]),
        enabled() && !inputs.length && note(msg('msetup-empty')),
        enabled() && (inputs.length || A.U.midi.clockIn) && routing('inputs',inputs)
      ),
      group(
        row(msg('msetup-port'),choose(msg('msetup-port'),['A','B','C','D'],port,i=>{port=i; paint();})),
        outputs.length && routing('outputs',outputs),
        enabled() && !outputs.length && note(msg('msetup-none')),
        toggle('msetup-out','clock',args),
        number(msg('msetup-offset'),'midi.offset',args,n=>msg('msetup-ms',{n}))
      )
    ];
  }
  function controllers(connected) {
    const names = trackNames(), learned = A.knobsLearned();
    t = Math.max(0, Math.min(t, Math.max(0, names.length - 1)));
    const at = 'tracks.'+t+'.'+(field?'pan':'level');
    if (waiting && waiting !== at) cancel();
    const forget = ({cc,at}) => {
      const m = /^tracks\.(\d+)\./.exec(at);
      const field = at.slice(m?.[0].length || 0);
      const name = m && field==='pan' ? msg('msetup-pan') : m && field==='level' ? msg('msetup-level') :
        /\.(level|pan)$/.test(field) ? field : A.knobAt(at)?.name;
      const trackLabel = m ? names[+m[1]] : '';
      const setting = (trackLabel ? trackLabel+' · ' : '') + (name || at);
      return row(msg('msetup-cc',{cc,setting}),button(msg('msetup-forget'),()=>{
        C.exec('midi.learn',{at,cc:-1});
        paint();
      },{'data-k':'forget-'+cc,'aria-label':msg('msetup-forget-cc',{cc})}));
    };
    return [
      group(
        row(msg('msetup-track'),choose(msg('msetup-track'),names,t,i=>{cancel(); t=i; paint();})),
        row(msg('msetup-setting'),choose(msg('msetup-setting'),[msg('msetup-level'),msg('msetup-pan')],field,
          i=>{cancel(); field=i; paint();})),
        button(msg(waiting?'msetup-cancel':'msetup-start'),()=>{
          if (waiting) cancel();
          else { waiting = at; knobs.ask(at); }
          paint();
        },{'data-k':'learn',disabled:!connected}),
        button(msg(knobs.teaching?'msetup-stop':'msetup-teach'),()=>{
          cancel();
          knobs.teach(!knobs.teaching);
          if (knobs.teaching) dialog.close();
          else paint();
        },{'data-k':'teach',disabled:!connected && !knobs.teaching}),
        note(msg('msetup-help'))
      ),
      h('section',null,h('b',null,msg('msetup-learned')),
        learned.length ? learned.map(forget) : note(msg('msetup-nothing')))
    ];
  }
  let seen;
  const revision = () => JSON.stringify([ports(),enabled(),A.U.midi.clockIn,trackNames(),A.mpe,knobs.teaching,knobs.waiting,A.knobsLearned()]);
  function paint() {
    const controls = () => [...body.querySelectorAll('button,select,[role=slider]')].filter(e=>!e.disabled);
    const focused = document.activeElement, index = controls().indexOf(focused);
    const key = focused?.dataset?.k;
    if (waiting!==knobs.waiting) waiting = '';
    const io = ports(), connected = M.plugin || !!io.inputs.length;
    if (!connected) cancel();
    seen = revision();
    const why = M.plugin ? 'msetup-host' : unavailable ? 'msetup-unavailable' : failed ? 'msetup-denied' :
      !enabled() ? 'msetup-enable' : !connected && tab!==1 ? 'msetup-empty' : null;
    const notice = waiting ? msg('msetup-move') : why ? msg(why) : '';
    if (status.textContent!==notice) status.textContent = notice;
    const tabs = choose(msg('msetup-tabs'),['msetup-keys','msetup-clock','msetup-learn'].map(k=>msg(k)),tab,i=>{
      cancel(); tab=i; paint(); body.scrollTop=0;
    });
    const section = tab===0 ? keys(io.inputs) : tab===1 ? clock(io) : controllers(connected);
    top.replaceChildren(tabs,!M.plugin && !unavailable ? toggle('msetup-web','web') : '');
    content.replaceChildren(...section.filter(Boolean));
    if (index>=0) {
      const next = controls(), same = key && next.find(e=>e.dataset.k===key);
      // Plain choices use label:index, native selects use just label.
      const alternate = key && next.find(e=>e.dataset.k===key.replace(/:\d+$/,'') ||
        (e.dataset.k?.startsWith(key+':') && e.getAttribute('aria-pressed')==='true'));
      (same || alternate || next[index] || next.at(-1) || done).focus();
    }
  }
  dialog.append(h('header',null,h('h2',null,msg('msetup-title')),done),body);
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  dialog.addEventListener('close',()=>{
    clearInterval(timer);
    cancel();
    dialog.remove();
    anchor?.focus();
    g.paint();
  });
  paint();
  document.body.append(dialog);
  dialog.showModal();
  const timer = setInterval(()=>{
    if (!P.dragging && !P.typing && document.activeElement?.tagName!=='SELECT' && revision()!==seen) paint();
  },350);
}
W.S88MidiSetup = {open};
})(window);
