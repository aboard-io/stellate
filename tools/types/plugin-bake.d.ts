// The library and headless command APIs used only during bank compilation.
interface BakeEntry extends PluginEntry {
  insert:string; mono?:boolean; without?:string[]; kits:[string,string][]
  drones:[string,...string[]];racks:string[];rackPrefix:string;assign?:string[];names?:string[]
  presets:{name:string;from:string;op:{env?:object};poly?:boolean;patch:object}[]
}
interface BakeResult {
  display?:PlugParam[]
  params:PlugParam[];all:(string|undefined)[];presets:{name:string;line:PlugBank}[]
  refs?:string[];groups?:string[];labels?:string[][];sheet?:object;keyed?:boolean;root?:number;ids?:string[]
}
interface BakeOperator {type:string;wave:number;env:object}
interface BakePatch {
  instrument?:{family:string;id:string;controls:Record<string,number>}
  ops:[BakeOperator,...BakeOperator[]];mod:{amt:number;src:number;dst:string}[];lfo:object[]
  name:string;filter:number;cut:number;res:number
}
interface BakeTrack {
  name:string;mode:number;patch:BakePatch;kit?:BakePatch[];inserts:{type:string;tabletop?:string}[];patterns:[object]
  level:number;pan:number;color:string;midiCh:number;cur:number;mute?:number;solo?:number
}
interface BakeSong {
  id:string;name:string;host?:object;tracks:[BakeTrack,...BakeTrack[]];mix:object;fx:object[];tables:object[];micro:object[]
}
interface BakeControl {name:string;lo:number;hi:number;set(v:number):void}
interface BakeSchema {item:BakeSchema;fields:Record<string,BakeSchema>;min:number;max:number;t:string;def:unknown}
interface BakePanel {
  value:number;key:string;slot:number;label:string;min:number;max:number
  unit:string;curve:string;names?:string[];scale?:number
}
interface BakeDrone {
  state(o:object):{inserts:{id:number}[]};control(s:object,id:string):BakeControl
  metres(v:number):number;turnSecs(v:number):number;ticks(v:number):number
  root(doc:object):number;told(s:object):[[PlugPath,string]]
  preset(id:string):object;song(s:object):BakeSong;PRESETS:{name:string,id:string}[]
  INSERTS:number;LFOS:number;DELAY_DIVS:number;BANDS:number[];COLORS:string[];CUBES:string[];NOTES:string[];MODULE_KINDS:[string,...unknown[]][]
}
interface BakeWindow {
  S88FitJob:{resonator(patch:object):object}
  S88ModelPictures:{photo(op:object|undefined,patch:object):{id:string}|null}
  S88Instruments:{ready():Promise<void>;families():{name:string;color:string;picture:string;kinds:{name:string;entries:{id:string;picture:string;words:string[];sounds:{name:string;for:string}[]}[]}[]}[]}

  S88:{
    song:BakeSong;songForEngine(s:BakeSong):string;initSong(n:number):BakeSong;patch(p:object):BakePatch;insert(o:{type:string}):{mix:number;p:number[]}
    TRACK_PARAMS:{at:PlugPath;name:string;id:string;min:number;max:number;def:number}[]
    INSTRUMENTS:Record<string,{limits:Record<string,number[]>}>;KINDS:Record<string,{fields:[string,string,unknown,number?][]}>
    INSERT_TYPES:{name:string;params:{list?:string[]}[]}[];LFO_DIVS:string[];LFO_SHAPES:string[];MOD_SRCS:string[]
  }
  S88App:{splRun(s:string):Promise<{ok:boolean,error:string}>;splMetadata:Record<string,{title:string}>}
  S88C:{exec(id:string,args:object,options:object):Promise<unknown>}
  S88Hosts:{at(s:BakeSong,i:number):object;assignOps(s:BakeSong,t:number,key:string,i:number):{error?:string,ops:object[]};panelParams(s:BakeSong,t:number):BakePanel[]}
  S88Ops:{applyAll(s:BakeSong,ops:object[]):BakeSong}
  S88Settings:{nice(s:string):string;how(node:BakeSchema,key:string):{curve:string;unit:string;choices?:string[];control:string}}
  S88Schema:{patch:BakeSchema}
  S88FxFace:{sheetOf(x:object,s:BakeSong):{params:{label:string;out:boolean;group:string;scale:string;low:number;high:number;unit:string;list?:string[];marks?:Record<string,string>}[];lab:{matrix:number;fields:unknown[][];kind:string}}}
  S88D:{insertParams(x:object):{min:number;max:number;id:string}[];insertDef(t:string):{keyed:boolean}}
  S88L:object;S88Labs:{library(o:object):{p:number[];label:string;mix:number;on:number;rows:object[];labClock:number[];gain:number;ir:string}[]}
  S88WestDistributorDsp:{PRESETS:Record<string,{name:string;id:string}>;createState(id:string):{preset:string};applyPreset(s:object,id:string):void}
  S88DroneVoices:BakeDrone;S88DroneTunings:{LIST:{id:string;name:string;pitches:number[]}[]}
  S88NetUnits:{get(id:string):{in:{name:string;def:number}[]}}
  S88DrumMachines:{params(t:BakeTrack):{pad:number;key:string;label:string;name:string;min:number;max:number;value:number}[];ops(s:BakeSong,t:number,k:string,v:number):{ops:{path:PlugPath;value:unknown}[]}}
}
interface BakeMoves extends Pick<PlugMoves,'stands'|'norm'|'text'|'at'> {
  played(h:BakeWindow['S88Hosts'],ops:BakeWindow['S88Ops'],doc:BakeSong):BakeSong
  numbers(h:BakeWindow['S88Hosts'],ops:BakeWindow['S88Ops'],doc:BakeSong,params:PlugParam[]):PlugMapping
}
