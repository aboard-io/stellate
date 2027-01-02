// Vite's types ask for `node`. The names we use are declared in tools/types/node-builtins.d.ts. Without this file, TypeScript
// searches the folders above the repository, finds whatever version is there, and the check gives another answer on each machine.
export {};
