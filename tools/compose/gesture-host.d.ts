// The simulated browser in tests/gestures/glass.mjs uses arrays for DOM collections.
interface GlassNode {
  box?: DeskRect; long?: [number,number]; scrollTop:number; scrollLeft:number;
  tagName:string; type:string; hidden:boolean; src:string; textContent:string; isConnected:boolean;
  dataset: { k:string; lane:string; end:string }; classList:{contains(name:string):boolean};
  style: {props:Record<string,string>; left:string; top:string; width:string; display:string; gridArea:string; getPropertyValue(k:string):string};
  parentElement:GlassNode|null; children:GlassNode[]; options:GlassNode[]; selectedIndex:number; value:string;
  at?: {point(bar:number,v?:number): DeskPoint | null};
  matches(selector:string):boolean; closest(selector:string):GlassNode|null;
  querySelector(selector:string):GlassNode|null; querySelectorAll(selector:string):GlassNode[];
  getAttribute(name:string):string|null; hasAttribute(name:string):boolean; setAttribute(name:string,value:string):void;
  getBoundingClientRect(): DeskRect & {right:number;bottom:number};
  contains(e:GlassNode):boolean; append(...l:GlassNode[]):void; prepend(e:GlassNode):void; appendChild(e:GlassNode):GlassNode;
  replaceChildren(...l:GlassNode[]):void; remove():void; focus():void; dispatchEvent(e:object):void; hear(e:object):void;
  getContext():object; toDataURL():string; animate():object;
}
interface GlassDoc {
  body:GlassNode; activeElement: GlassNode|null; createElement(t:string):GlassNode; getElementById(id:string):GlassNode|null;
  getElementsByClassName(c:string):GlassNode[]; send(e:GlassNode|null|undefined, event:object):void;
  querySelector:GlassNode['querySelector']; querySelectorAll:GlassNode['querySelectorAll'];
  elementFromPoint(x:number,y:number):GlassNode|undefined; elementsFromPoint(x:number,y:number):GlassNode[];
}
interface DeskView {
  U:{ t:number; tab:string; shut:boolean; bus?:number; docked:boolean; from:number; ppb:number; mark?:{t:number; at:number}; toSounds:(t:number)=>void };
  TR:{ mend():void; arrange(e:GlassNode):GlassNode[]; openAt(tab:string,t:number):void; hand:{clips(t:number):{from:number;to:number}[]} };
  MX:{draw(e:GlassNode):void}; DV:{draw(e:GlassNode,o:null,tab:string):void};
  keep(draw:()=>void):void; work(id:string,el:GlassNode):void; arrange(el:GlassNode):GlassNode[]; barWide(el:GlassNode): number;
  browse:{ready():Promise<void>}; openSong(...args:unknown[]):unknown; track():DeskTrack; toSounds(t:number):void;
  moves:object; marks:object; movers:object; sceneAt?:object;
}
interface DeskFinder {
  el:GlassNode; shut:boolean; close():void; open(id:string|null,query?:string):void; replace(id:string):void; paint():void;
}
interface DeskDock { paint():void; now():string; view(e:GlassNode):void }
interface DeskBar { again():void; view(e:GlassNode):void }
interface DeskRoom {paint?():void;close?():void}
type GlassEvent = new (type:string,fields?:object)=>object;
interface GlassWindow extends DeskVM {
  document: GlassDoc; Node:{prototype:GlassNode}; HTMLElement:{prototype:GlassNode}; Event:GlassEvent; MouseEvent:GlassEvent; PointerEvent:GlassEvent;
  CSS:{escape(s:string):string}; performance:{now():number}; getComputedStyle(e:GlassNode):object;
  S88App:{ nav:{open(tab:string):void} }; S88L10n:DeskHost['S88L10n'];
  S88Daw:{ui:DeskView['U']; lend(paint:()=>void):Promise<DeskView>};
  S88Rooms:{mount(id:string,box:GlassNode,g:DeskView):Promise<DeskRoom>};
  S88DawTracks:{headWide(box:GlassNode):number;toUp(n:number):number};
  S88Browse(g:DeskView):DeskView['browse']; S88MidiKnobs?:{dress(g:DeskView):void};
  S88DawMoves(g:DeskView):object; S88DawMarks(g:DeskView):object; S88ModBar(g:DeskView):object;
  S88Finder(g:DeskView,o:object):DeskFinder; S88DawDock(g:DeskView,o:object):DeskDock; S88DawBar(g:DeskView,o:object):DeskBar;
  S88SurfaceBars:{make(g:DeskView):{show(o:object):void;zoom(by:number):void;moved(o:null,x:number):void;last(box:GlassNode):number}};
}
type DeskVM = import('node:vm').Context;
interface GlassPage {
  win: GlassWindow; doc: GlassDoc; root:GlassNode; el(tag:string):GlassNode;
  wait(ms:number):void; key(k:string,o:object):{defaultPrevented:boolean};
  hand(kind:string):{down(e:GlassNode|undefined,x:number,y:number,o?:object):void; move(x:number,y:number,o:object,count?:number):void; up(o?:object):void};
}
