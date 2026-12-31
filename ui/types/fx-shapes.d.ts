declare var S88FxCompare: typeof import('../kit/fx-compare.js');
declare var S88FxShapes: typeof import('../kit/fx-shapes.js');
interface S88PlainApi {
  part(index: number): {color: string; form: number; dash: string; style: string};
  tint(el: HTMLElement | SVGElement, index: number): void;
}
interface S88ControlsApi {
  eqPicture(settings: EqSettings, width: number, height: number): string;
}
