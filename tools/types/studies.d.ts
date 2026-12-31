// Contracts used by the headless study writers and their page rehearsals.
type StudyHit = (track:number, step:number, key:number, length?:number, velocity?:number, word?:string)=>void;
type StudyPart = [string,string,number,number,number,number];
type StudyArrangement = (hit:StudyHit,section:number,bar:number,dance:boolean,lift:boolean)=>void;
type StudyWriter = {note: (track:number,step:number,degree:number,length:number,velocity:number)=>void; drum:(track:number,step:number,pad:number,velocity:number)=>void};
interface StudyNote {s:number; n:number; l:number; v:number; o?:number; p?:number;c?:number;r?:number;g?:number;a?:number;w?:string; ph?:string; x?:{b:number[]}}
interface StudyPattern {name:string; len:number; notes:StudyNote[]}
interface StudyPatch {name:string; note:number; ops:{type:string;wave:number;pos:number}[]; instrument?:{id:string}}
interface StudyTrack {name:string; mode:number; patch:StudyPatch; kit:StudyPatch[]; patterns:StudyPattern[]; inserts:{keyPad:number}[]; sends:number[]}
interface StudySong {
  tempo?:unknown[]; key:number; play?:unknown; v:number; name:string; bpm:number; tracks:StudyTrack[]; buses:{name:string;mute?:boolean|number}[]; mix:object;
  scenes:{id:string;name:string;pats:number[]}[]; sections:{scene:string;bars:number;transition?:{mode:string}}[];
  tuning:{name:string;scale:number[]}; meter:unknown; theory?:{scale?:string};
}
interface StudyScale {name:string;steps:number[];keys?:number[]}
interface StudyTheory {
  S88TheoryShelf: {get(id:string):StudyScale | null};
  S88World: {keys(scale:StudyScale):number[];degree(scale:StudyScale,degree:number):number;tuning(scale:StudyScale):unknown;meter(scale:StudyScale|null):unknown};
}
interface StudyHost {
  S88: {song: StudySong};
  S88C: {exec(id:string,args:object,options?:object):unknown;when(id:string,args:object):boolean;run(id:string,args:object):Promise<{ok:boolean;why?:string}>};
  S88Schema: {validate(value:unknown):string[]};
  S88Edits: {sceneOf(song:unknown,index:number):{name:string;pats:number[]}};
  S88D: {initPatch():StudyPatch};
}
interface MapPlane {
  view:{z:number}; moving:boolean;
  scene:{of(id:string):{x:number;y:number;w:number;h:number}};
}
interface StudyPage extends StudyHost {
  S88Surface: {whole:boolean;visit(place:string,index:number):void;app:{state:{front:string};stage:{frames:Map<string,{view:string;body:{map:MapPlane}}>};thing(id:string):unknown;run(id:string,args:object):{ok:boolean}}};
  S88Audition: {page:{on:boolean;peak():number}};
  plane(): MapPlane;
}
interface Window { studyPage: StudyPage }
