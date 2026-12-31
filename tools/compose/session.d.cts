/// <reference path="./desks.d.ts" />
export function begin(): Promise<DeskSession>;
export function show(song: DeskSong): {notes:number; soft:number; loud:number}[];
export function sit(): Promise<DeskSession>;
