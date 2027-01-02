// Data exchanged by the bank compiler, native shell and embedded pages.
interface PluginEntry {
  id:string; name:string; code:string; category:string; accent:string; tagline:string
  kind:'effect'|'model'|'drums'|'rack'|'west'|'drone'|'track'
  size:[number,number]
}
type PlugPath = (string|number|{id:number})[]
interface PlugMove {
  path:PlugPath; sub?:PlugPath; t:number[]; by?:{of:PlugPath;most:Record<string,number>}
  words?:unknown[]; choices?:string[]; label?:string; as?:number; or?:unknown
}
interface PlugParam {
  name:string; min:number; max:number; sets:PlugMove[]
  key?:string; unit?:string; short?:string; group?:string; field?:string|undefined
  slot?:number; steps?:number; names?:string[]; between?:number; curve?:string
  marks?:Record<string,string>; none?:string; scale?:number; wave?:number; shift?:number
}
type PlugMapping = Record<string,PlugMove[]>
type PlugTable = Record<string,Record<string,{is:string;since:number}>>
interface PlugMeta extends PluginEntry {
  labels?:string[][];info:{group:string;picture?:string;body?:string;words?:string;icon?:string;color?:string;ref?:string}[]

  ids:string[]; params:PlugParam[]; presets:string[]; keyed:boolean
}
// Subset used by the optional screenshot and page checks.
interface PluginChromium {
  executablePath():string
  launch(options:object):Promise<{newPage(options?:object):Promise<PlugBrowserPage>;close():Promise<void>}>
}
type PlugBox = {width:number;height:number;x:number;y:number}
interface PlugEvaluator {
  evaluate<T,A>(fn:(arg:A)=>T,arg:A):Promise<Awaited<T>>
  evaluate<T>(fn:string|(()=>T)):Promise<Awaited<T>>
}
interface PlugLocator {
  getAttribute(name:string):Promise<string|null>
  first():PlugLocator; nth(i:number):PlugLocator; count():Promise<number>
  boundingBox():Promise<PlugBox|null>; textContent():Promise<string|null>
  click():Promise<void>; focus():Promise<void>; waitFor():Promise<void>; screenshot():Promise<Buffer>
  evaluate<T,A>(fn:(node:HTMLElement,arg:A)=>T,arg:A):Promise<T>
  evaluate<T>(fn:(node:HTMLElement)=>T):Promise<T>
  evaluateAll<T>(fn:(nodes:HTMLElement[])=>T):Promise<T>
}
interface PlugRoute {request():{url():string};fulfill(options:object):Promise<void>}
interface PlugBrowserPage extends PlugEvaluator {
  on(event:'pageerror',f:(e:Error)=>void):void
  on(event:'console',f:(m:{type():string;text():string})=>void):void
  route(pattern:string,f:(route:PlugRoute)=>Promise<void>):Promise<void>
  addInitScript<A>(fn:(arg:A)=>void,arg:A):Promise<void>
  goto(url:string):Promise<void>;close():Promise<void>
  locator(selector:string):PlugLocator; viewportSize():{width:number;height:number}|null
  waitForFunction(fn:string|(()=>unknown),arg?:null,options?:{timeout:number}):Promise<unknown>
  waitForTimeout(ms:number):Promise<void>; setViewportSize(size:{width:number;height:number}):Promise<void>
  screenshot(options:object):Promise<Buffer>;setContent(html:string):Promise<void>
  addStyleTag(options:{content:string}):Promise<void>; frames():PlugEvaluator[]
  mouse:{move(x:number,y:number,options?:object):Promise<void>;down():Promise<void>;up():Promise<void>}
  keyboard:{press(key:string):Promise<void>}
}
type PlugEdit = [PlugPath,unknown]
interface PlugSong {
  tracks:[{name:string,joins?:PlugJoin[],kit?:({name:string} & import('../../kits/instrument-kit/spec.mjs').PatchControlValues)[],patch:{name:string,filter:number,fshape:number,instrument?:{family:string;id:string;controls:Record<string,number>},ops:[{type:string;wave:number}],micPair:number,micPattern:number}; mode:number;inserts:[PlugInsert,...PlugInsert[]]}]
  micro?:{graph?:{nodes:{id:number}[],cables:object[]},wave?:{init:number[]}}[]
  tables?:object[]; timing:Record<string,number>; meter:{num:number,den:number}; bpm:number; scale:string
}
interface PlugInsert {
  type:string;cell?:number|undefined;slotId?:number|undefined;tabletop?:string

  mix:number;on:number;key:number;p:number[];labClock:number[];labRecall?:number
}
interface PlugHosts {
  expand(s:PlugSong):PlugSong
  setOps(s:PlugSong,t:number,k:string,value:number):{error?:string,ops?:object[]}
  panelParams(s:PlugSong,t:number):{key:string,value:number}[]
}
interface PlugOps {
  clone<T>(x:T):T
  applyAll(s:PlugSong,ops:object[]):PlugSong
  set(path:PlugPath,value:unknown):object
}
declare var S88PluginMoves: PlugMoves
interface PlugMoves {
  played(hosts:PlugHosts,ops:PlugOps,s:PlugSong):PlugSong
  numbers(hosts:PlugHosts,ops:PlugOps,s:PlugSong,params:PlugParam[]):PlugMapping
  put<T>(s:T,path:PlugPath,value:unknown):T
  at(s:unknown,path:PlugPath):unknown
  places(q:PlugParam):number
  real(q:PlugParam,x:number):number
  norm(q:PlugParam,x:number):number
  snap(q:PlugParam,x:number):number
  value(q:PlugParam,m:PlugMove,x:number,from?:unknown):unknown
  where(q:PlugParam,m:PlugMove,v:unknown,from?:unknown):number
  stands(q:PlugParam,s:unknown,m:PlugMove,read?:Map<string,unknown>):number
  text(q:PlugParam,x:number):string
}
interface PlugNode extends HTMLElement {param:number;sees?:(x:number)=>void}
interface PlugPlain {
  ICONS:Record<string,string>
  h(tag:string,attrs?:object|null,...children:unknown[]):PlugNode
  icon(key:string,size:number):Element
  choice<T extends number|string>(name:string,options:[T,string][],v:T,change:(v:T)=>void):HTMLElement
  menu(node:Element,items:{label:string,on:boolean,go:()=>void}[],opts:{label:string}):HTMLElement
  defs():Element
  lfo?:{model:object,points:object}
}
interface PlugMeta {
  keys?:boolean;ownKeys?:boolean;low?:number;insert?:string
  sheet:{params:{id:string,label:string,group:string}[],effects?:Record<string,PlugParam[]>;faces?:Record<string,object>}
}
interface PlugParam {choices?:number}
interface PlugLook {
  p:number[];program:number;changes:number;hold:boolean;loud:number
  hot?:number;rings?:number[][];blocks?:number;rate?:number;row?:number[];playing:boolean;pos:number;bpm:number;bar?:number;hears?:boolean
  rows?:number[][]
}
interface PlugFace {
  mount?(el:HTMLElement,p:PlugOpenPage):void|Promise<void>
  moved?(i:number,mine:boolean):void
  tick?(now:number):void
  opened?():void
  measured?(o:PlugLook):void
}
type PlugTurns = [number,number][]|number[]
interface PlugPage {
  about:PlugMeta;p:number[];first?:number[];told?:number[];program:number;changes:number;hold:boolean;native:boolean
  song:PlugSong|null;doc:object|null;map?:PlugMapping|null;z?:number
  param(i:number):PlugParam
  ask(cmd:string,...args:unknown[]):Promise<unknown>
  turn(i:number,x:number):void;move(i:number,x:number):void;mine(i:number,x:number):void
  edit(edits:PlugEdit[]|null,d?:object|null,turned?:PlugTurns,map?:PlugMapping|null):void
  replace(song:object,d:object,turned?:PlugTurns,map?:PlugMapping|null):void
  note(k:number,v:number):void;off():void;text(i:number,x:number):string;real(i:number,x:number):number
  turned(song:unknown,near?:number):PlugTurns;sets(i:number):PlugMove[]
  control(i:number,o?:{k?:string,label?:string,about?:string,with?:object}):HTMLElement
  choice(i:number,label?:string,told?:HTMLElement):HTMLElement
  pick?:(i:number)=>Promise<void>;keysOf?:()=>void;watch?:PlugWatch
}
type PlugWatch = (place:{master?:boolean,fx?:number,group?:number,t?:number,slot?:number},kind:string,fn:(payload:object)=>void,opts?:{hz:number})=>()=>void
interface PlugOpenPage extends PlugPage {song:PlugSong;pick(i:number):Promise<void>}
interface PlugWindow {
  S88Face:PlugFace;S88Plain:PlugPlain
  S88L10n:{t:(key:string,args?:Record<string,string>)=>string,missing:Map<string,string>};S88Errors:string[]
  S88PluginFiles:Record<string,string>
  S88SurfacePictures:{modelPic(o:object,p:object):HTMLElement|null;wavePic(t:object,c:string):HTMLElement}
  S88InstrumentKit:typeof import('../../kits/instrument-kit/spec.mjs')
  S88Controls:{
    response(parts:Record<string,HTMLElement>,opts:object,kind:()=>number[]):HTMLElement
    cube(o:object):HTMLElement & {to(v:number[]):void}
    control(o:{id:string,k:string,label:string,about:string,value:number,min:number,max:number,step:number,curve?:{from:(v:number)=>number,to:(x:number)=>number},marks?:[number,string][],def:number|null,shape?:string,format:(v:number)=>string,set:(v:number)=>void}):PlugNode}
  S88Keybed:{black(k:number):boolean,lay(lo:number,hi:number):{keys:{n:number,black:boolean,x:number,w:number}[]}}
  S88Hosts:PlugHosts;S88Ops:PlugOps
  S88PluginSong:{open(p:PlugOpenPage):void;stand(p:PlugOpenPage,i:number,mine?:boolean):void;stood(s:PlugSong,p:PlugOpenPage,i:number):PlugSong}
  S88RackStudio:{mountRack(id:string):Promise<boolean>;mountTrack(el:HTMLElement,t:number,opts:object):Promise<void>;state:{fit:string,el:Element|null};stopAll():void;refresh():void}
  S88Parts:{ready():Promise<void>}
  S88ClassicLine:{lane:()=>string,bind:()=>void,tick:()=>void}
  S88ClassicDrums:{ACCENT:number;voices(el:HTMLElement,at:object|null):void;stateOf(at:object):{voice:number};lane():string;tick():void;bind(el:HTMLElement,o:{voice?:number;pick(k:number):void}):void}
  S88DrumMachines:{defs:Record<string,{voices:[string,...unknown[]][]}>}
  S88Classics:{defs:Record<string,PlugClassic>}
  S88WestDistributor:{mount(box:HTMLElement,o:object):void;stop():void;runtime:{state:{power:boolean}|null}}
}
interface PlugInk {
  plate(...args:(number|string)[]):string
  word(t:string,x:number,y:number,o:object):string
}
interface PlugClassic {
  h:number;w:number;bands:[[number,number,number,number,string]]
  controls:{voice:string,k:string,x:number,y:number}[]
  keys:object;run:object|null;led:object|null;body(p:PlugInk):string;print(p:PlugInk):string
}
type PlugMessage = [string,...unknown[]]
interface Window {
  S88PluginMoves:PlugMoves;S88Page:PlugOpenPage;S88Plugin:PlugMeta
  S88Cut:()=>string[];S88Ready:boolean
  webkit?:{messageHandlers:{s88:{postMessage(msg:PlugMessage):Promise<unknown>}}}
}
interface PlugState {song:string;map:string;doc:string;p:number[];changes:number;program:number}
interface PlugBank {p:number[];song:object;map?:PlugMapping;doc?:object}
interface PlugPage {loud?:number}
interface PlugJoin {from:number;to:number;level:number;kind:string;split:number}
interface PlugGrid {inserts:PlugInsert[];joins:PlugJoin[]}
/** what the board of effects and a face say with a command, in a plug-in's page (plugins/ui/grid.js) */
interface PlugGridArgs {
  slot?:number;cell?:number;type?:string;data?:string;from?:number;to?:number;kind?:string;level?:number;split?:number
  k?:number;value?:number;p?:number[];mix?:number;on?:number;rows?:number[];labClock?:number[];recall?:boolean
}
interface PlugInsertCommands {
  exec(id:string,args:PlugGridArgs):boolean;can(id:string,args:PlugGridArgs):boolean;whyNot(id:string,args:PlugGridArgs):string
}
interface PlugModel {
  LABS:Record<string,object>
  insert(o:{type?:string|undefined,cell?:number}):PlugInsert
  gridOf(strip:{inserts:PlugInsert[],joins?:PlugJoin[]}):PlugGrid
  gridError(g:PlugGrid):string
  gridEdit(g:PlugGrid,action:'put'|'move'|'join',a:{cell?:number|undefined,slot?:number,insert?:PlugInsert,from?:number,to?:number,kind?:string,level?:number,split?:number}):string
  layers(p:object):{type:string}[];song:PlugSong;track:number;MAX_TRACKS:number;status:object|null;transport:{playing:boolean,pos16:number}
  rowsOf(x:PlugInsert):number[];scaleSteps(scale:string):number[];SCALES:{MAJOR:number[]}
  kindFields(o:object):[string,string,string][]
  sampleRate():number;call(cmd:string,...args:unknown[]):unknown
  start():void;on():void;dspLoad():object;noteOn(t:number,n:number,v:number):void;noteOff(t:number,n:number):void
}
interface PlugWindow {
  S88:PlugModel
  S88ModelPictures:{
    photo(op:object|undefined,patch:object):object|null
    portrait(picture:object,name:string,bars:HTMLElement[]):HTMLElement
    host(o:{song():PlugSong;command(id:string,args:{fields:[string|(string|number)[],number][]}):void;render():void}):void;tick():void;mics(t:number):void}
  S88FxFace:{face(host:object,opts:object):HTMLElement & {show():void};follow():void;inside:(()=>HTMLElement)|null}
  S88Labs:{sounds(host:object):{list:{label:string}[];now?:{label:string}}|null}
  S88DawEffects:{card(g:object,at:{t:number},label?:string):{el:HTMLElement}}
  S88Units:{percent(v:number):string};S88Icons:{ready():Promise<void>};S88D:{lfoPoints:object}
  S88PluginInsert:{
    commands(o:PlugInsertCommands):void;measures():{measuring():boolean}
    measured(o:PlugLook,rows:number[][],pictures?:(number|number[])[][]):void
    setup(page:PlugOpenPage,say:(text:string)=>void):void}
  S88Frames:{stir():void;on(node:Node,draw:(now:number)=>boolean):()=>void}
  S88Surface:object;S88ModDrag(g:object):object
  S88ModLive:{each(node:Node,draw:((now:number)=>void)|null):void}
  S88App:{rackError?:string;keyChoices?():{label:string,key:number,keyPad:number}[];keyIndex?():number;hasKey?():boolean;playing?():boolean;sung?:{pitches(song:PlugSong,tr:object,o:{to:string}):number[]};splFiles?:object;splMetadata?:object;splModules?:object[];designProg?():null;editBy?():void}
  S88State:object;S88Host:object;S88SplHome:object;S88L:object
  S88C:PlugCommands;S88Doc:PlugDoc
  S88DroneVoices:{root(doc:object|null):number;told(s:object|null):[PlugEdit,...PlugEdit[]]}
  S88DroneLab:{mount(el:Element,o:object):void;refresh():void}
  S88DronePlayer:{run:PlugRun|null;start():Promise<boolean>;stop():void;changed?():void;able():boolean;now():unknown;push():void}
}
interface PlugRun {
  left:{data:Float32Array};right:{data:Float32Array};whole:{data:Float32Array};status:{drone?:object[]}|null
  pending:number;preset:unknown;note:number;bpm:number;ac:object;gain:object;db:Float32Array;bins:Uint8Array;l:Float32Array;r:Float32Array;mono:Float32Array
}
interface PlugOptions {trial?:boolean;history?:boolean;merge?:string}
interface PlugDoc {
  history:PlugSong[];listeners:((source:string,a:object[],b:object[])=>void)[]
  rules:((s:PlugSong,next:PlugSong)=>{no:string}|object[]|null)[];errors:string[]
  sync():void;mark():number;gather():void;collapse():void;canUndo():boolean;look(k:string,work:()=>unknown):unknown;looked():boolean;lookDone():void;tried():void
}
interface PlugSpec {
  id:string;when?(c:object,args:object):boolean
  run(c:{s:PlugSong},args:{key:string,value:number,set:Record<string,number>,v:number}):object[]|false
}
interface PlugCommands {
  exec(id:string,args?:object,o?:PlugOptions):boolean|void
  ctx?():{s:PlugSong};defs?(key:string,list:PlugSpec[]):void
  about?():void;hints?():void;when?():boolean;can?(id:string,args?:object):boolean;whyNot?(id?:string,args?:object):string;get?(id:string):object
}
// The Room's 3D as the Clockwork page uses it. Its own types, which are the page's, are in ui/types/table.d.ts.
interface PlugStood {things:{kind:string;x:number;y:number}[]}
interface PlugTableStatus {things?:Record<string,number[]>;loose?:unknown;bodies?:unknown}
interface PlugRoomView {x:number;y:number;d:number;h?:number;lens?:number;yaw:number;pitch:number}
interface PlugRoom {
  state:{view:PlugRoomView;goal:PlugRoomView|null;w:number;h:number;shown?:boolean}
  table(t:{things:object[];heads:object[];way:object[];light:number}):void
  pads(left:number,top:number,right:number,bottom:number):void
  all(straight?:boolean):void;still(on:boolean):void;draw(seconds:number):void
  turn(yaw:number,pitch:number):void;zoom(x:number,y:number,by:number):void
  pan(from:[number,number],to:[number,number]):void;pinch(x:number,y:number,by:number,twist:number):void
}
interface PlugStand {
  table(s:object|null):void;now(n:PlugTableStatus|null,seconds:number,dt:number,calm:boolean):void
  assemble(calm?:boolean):void;assembling():boolean;readonly waits:boolean
}
interface PlugTableWindow {
  S88TapeRoom:{make(canvas:HTMLCanvasElement):PlugRoom|null}
  S88Tabletop:{state(raw:unknown):PlugStood}
  S88TableStand:{make(room:PlugRoom,T:object):PlugStand}
}
