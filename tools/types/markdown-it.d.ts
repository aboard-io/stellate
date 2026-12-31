// Minimal strict declaration for markdown-it used by handbook and manual tools.
declare module 'markdown-it' {
  export interface Token {
    type: string;
    tag: string;
    level: number;
    info: string;
    content: string;
    map: [number, number];
    children: Token[];
    attrGet(name: string): string | null;
    attrSet(name: string, value: string): void;
  }

  export interface Options {
    html?: boolean;
    highlight?: (str: string, lang: string, attrs: string) => string;
  }

  export interface Renderer {
    render(tokens: Token[], options: Options, env: object): string;
  }

  export default class MarkdownIt {
    readonly options: Options;
    readonly renderer: Renderer;
    constructor(options?: Options);
    enable(rules: string | string[], ignoreInvalid?: boolean): this;
    parse(src: string, env: object): Token[];
  }
}
