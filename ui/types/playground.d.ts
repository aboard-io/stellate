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
}
interface Window {
  S88Playground:{
    create(clock?:()=>number):PlaygroundSession;
    mount(container:HTMLElement,host?:{openArrange?():void}|null,back?:()=>void):Promise<void>;
    stop():void;
  };
}
declare var S88Playground: Window['S88Playground'];
