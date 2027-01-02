// In-page host supplied by plugin-pages.mjs.
interface Window {
  testPage():Window & PlugWindow
  S88_FROZEN:boolean
  told:PlugMessage[]
  /** what the stand-in's engine answers `status` with, as text, and how often the page has drawn in 3D */
  engineStatus:string;drawn:number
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
