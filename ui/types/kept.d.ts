/** one's own things by name, kept on this computer (ui/os/app/kept.js) */
interface S88AppApi {
  shelf(name: string): any[];
  shelve(name: string, list: object[]): boolean;
  gridSpl: { KEEP: string; write(grid: { inserts: readonly unknown[], joins: readonly unknown[] }): string; read(text: string): any };
  labSounds: {
    fields: number[];
    write(x: { type: string, p: number[], mix?: number, on?: number, labClock?: number[], ir?: string, rows?: string[] }): string;
    /** a loop's has values by their place in place of p */
    read(type: string, text: string): any;
    list(type: string): { name: string, value: string }[];
  };
}
