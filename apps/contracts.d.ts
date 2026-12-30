import type { AppShell } from '../kits/app-kit/index.js';
import type { Song, WrittenNote } from '../kits/composition-kit/index.js';
import type { AppManifest } from '../kits/studio-kit/index.js';
import type { SemanticControlOptions } from '../ui/lib/plain/index.js';

export type Manifest = AppManifest & {color:string; about:string};
export type Value = string | number | number[] | WrittenNote[];
export type State = {bpm:number; sequence?:number[]; notes?:WrittenNote[]} & Record<string, Value>;
export interface Panel {
  h: AppShell['plain']['h'];
  action: AppShell['plain']['action'];
  menu: AppShell['picker'];
  choices(key:string, label:string, items:readonly (readonly [string,string])[]):HTMLElement;
  slider(key:string, label:string, options?:Pick<SemanticControlOptions,'icon'|'hue'>):HTMLElement;
  text(key:string, label:string):HTMLElement;
}
export interface Brushes {
  label(x:number,y:number,text:string,color?:string,size?:number):void;
  box(x:number,y:number,w:number,h:number,color:string):void;
  disc(x:number,y:number,r:number,color:string):void;
  paper:string;
  accent:string;
  muted:string;
}
export type Monitor<S> = (canvas:CanvasRenderingContext2D, state:S, song:Song,
  live:(WrittenNote|undefined)[], seconds:number, pcm:Float32Array|undefined, brushes:Brushes)=>boolean;
export interface Example {
  initial:State;
  defaults?:Record<string,Value>;
  choices?:Record<string,readonly string[]>;
  project(state:State):Song;
  panel(state:State, ui:Panel):HTMLElement[];
  prepare?():Promise<void>;
  builder?(state:State, ui:Panel):HTMLElement[];
  update?(state:State,key:string,value:Value):State;
  motion?(state:State,time:number):{height:number};
  monitor?:Monitor<State>;
  performance?(song:Song):WrittenNote[];
  source?(state:State):string|null;
}
export type Stereo = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
export type Request = {id:number; project:Song; key:number|undefined; velocity:number|undefined};
export type Reply = {id:number} & ({error:string}|{channels:Stereo});
type Reader = (file:string, at:number, bytes:number)=>Uint8Array|null;
export interface Pieces {
  open(files:{lib:{json:string;buf:Uint8Array}}):Reader;
  run<T>(read:Reader, give:()=>T):T;
}
type Wasm = import('../kits/audio-kit/hosts.js').WasmModule;
declare global {
  var S88Engine: {of(program:ArrayBuffer):Promise<Wasm>; pieces(mod:Wasm):Pieces};
}

import type { InstrumentState } from '../kits/instrument-kit/index.js';
import type { JsonObject, JsonValue } from '../kits/shared/validate.js';
export type Operator = {
  [key:string]:JsonValue|undefined;
  type:string;
  env?:{a?:number;r?:number};
  rev?:number;
};
export type Patch = {
  [key:string]:JsonValue|undefined;
  instrument?:Pick<InstrumentState,'family'|'id'|'controls'>;
  ops?:Operator[];
};
export type Dial = {target:Patch|Operator;key:string;label:string;min:number;max:number};
export type Layer = {name:string;patch:Patch;inserts:JsonObject[]};
