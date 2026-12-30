// In-page host supplied by plugin-pages.mjs.
interface Window {
  testPage():Window & PlugWindow
  S88_FROZEN:boolean
  told:PlugMessage[]
  shell:{program:number;changes:number;p:number[];song:object;doc:object|null;map:PlugMapping|null;west:boolean}
  S88Faults:{ready():Promise<void>;list:unknown[]}
}

// The room fixture in tests/synth-look.html.
interface Window {
  synthLookShot:{
    panels:Record<string,object>
    canvas:HTMLCanvasElement
    show(ids:string[],close:boolean,sheet:boolean):void
    draw():void
    measure():Promise<{many:number;ms:number[];cpu:number[];calls:number;width:number}>
  }
}
