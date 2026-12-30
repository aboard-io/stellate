export type Trial<T> = [string, (desk:T, step:(name:string)=>void) => Promise<string[]>, boolean?];
export function main<T>(fresh:()=>Promise<T>, jobs:Trial<T>[]): void;
