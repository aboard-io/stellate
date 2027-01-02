type PlayPoint={x:number;y:number};
type PlayVoice={source?:string;group:number;name:string;examples:string[];traits:string[];sound:string;part:number;role:number};
type PlayMix={level:number;pan:number};
type PlayFrame={step:number;points:PlayPoint[];mix:PlayMix[]};
type PlayHit={step:number;t:number;n:number;v:number};
type PlayTake={phase:number;length:number;frames:PlayFrame[];hits:PlayHit[]};
interface PlaygroundSession {
  playing():boolean;
  recording():boolean;
  replaying():boolean;
  length():number;
  voices: PlayVoice[];
  points: PlayPoint[];
  action(id:string):void;
  tug(i:number,x:number,y:number,begin:boolean):void;
  can(id:string):boolean;
  frames():PlayFrame[];
  map:Omit<StudioCompiledMap,'run'>&{run(key:string,values?:StudioJson,how?:StudioHow):StudioRan|Promise<StudioRan>};
  dispose():void;
}
interface S88AppApi {
  playground?:PlaygroundSession;
  playgroundHear(song:Song,keep:boolean):void;
  playgroundMixer(clock?:()=>number):PlaygroundSession;
  playgroundField(clock?:()=>number):FieldSession;
  playgroundWords:{label(r:FieldRole):string;describe(pair:FieldBlend):string;words(text:string):string};
}
interface Window {
  S88Playground:{
    stage(live:FieldSession,run:(key:string,args?:StudioJson)=>Promise<void>,select:(i:number,multi:boolean)=>void,ink:(i:number)=>string):{
      box:HTMLElement;
      sync(players:{i:number;name:string;src:string}[],active:number,guidance:string):void;
      draw(state:ReturnType<FieldSession['status']>,mode:string):void;
      says():string;
    };
  };
}
declare var S88Playground: Window['S88Playground'];

type FieldRole='drums'|'bass'|'harmony'|'melody'|'voice'|'production';
type FieldLens=FieldRole|'tone'|'world'|'all';
type FieldBlend={from:string;to:string;amount:number};
type FieldPrint={media:number;frames:number;rate:number;cues:{root:number;starts:number[]}[]};
type FieldTransfer=FieldBlend & {mode:'sample'|'translate';audio?:FieldPrint};
type FieldMotion={start:number;points:PlayPoint[]};
type FieldSeat={motion?:FieldMotion;sound?:string;transfer?:FieldTransfer;blend?:FieldBlend;role:FieldRole;genre:string;pin:boolean;mute:boolean;linked:boolean;copy?:boolean};
type FieldEnsemble={mode:string;amount:number;leader:number;partner:number;form:boolean;shared:boolean;meet:boolean};
type FieldBand={seats:FieldSeat[];dialogue:boolean;ensemble:FieldEnsemble};
type FieldFrame=FieldBand & {bar:number};
type FieldPoint=StudioDot & {cluster:number;tag:string;bpm:number};
type FieldSpan=FieldBand & {offset?:number;start:number;bars:number};
type FieldTiming={meter:string;steps:number;transport:number;loopSteps:number;starts:number[];free:boolean;basis:string;bars:number;turns:[number,number]|null;
  rhythm:string;rhythmSteps:number;rhythmBars:number;drumBars:number;groups:number[];ends:boolean};
type FieldPart={written:BandNote[][];timing:FieldTiming;track:number;role:FieldRole;source:string;name:string;patch:Patch;kit?:Patch[]|null;rows:BandNote[][];steps:number;key:number;level:number;pan:number;sourceTempo:number};
interface FieldSession {
  selected():number[];
  motion(i:number,points:PlayPoint[]):void;
  position(i:number):PlayPoint;
  conduct(change:Partial<FieldEnsemble>):void;
  accepts(change:Partial<FieldEnsemble>):boolean;
  find(query:string,lens?:FieldLens):FieldPoint[]; view():FieldSeat[];
  seats:FieldSeat[]; map:PlaygroundSession['map'];
  transfer(mode:FieldTransfer['mode'],pair:FieldBlend):Promise<boolean>;
  blend(i:number,pair:FieldBlend):void;
  edit(action:string,i:number,value:string):void;
  can(action:string,i:number,value:string):boolean;
  tick():void; close():void; failed(why:string):void;
  status():{ensemble:FieldEnsemble;playing:boolean;recording:boolean;review:boolean;bar:number;step:number;measure:number;dialogue:boolean;length:number;queued:number;message:string};
}
interface S88AppApi { field?:FieldSession }
interface Window {
  S88Field:{
    mount(container:HTMLElement,host?:{openArrange?():void}|null,back?:()=>void):Promise<void>;
    stop():void;
  };
}
declare var S88Field:Window['S88Field'];
