import type { AppManifest } from '../studio-kit/index.js';
/** Manifest and initial state with optional persistence, validation and error handling. */
export interface AppOptions<T extends object> {
  manifest: AppManifest;
  initial: T;
  storage?: { getItem(key: string): string | null | undefined; setItem(key: string, value: string): void };
  accept?: (value: unknown) => boolean;
  onError?: (error: Error) => void;
}
/** Editable app state with history, subscriptions and resource cleanup. */
export interface Session<T extends object> {
  readonly manifest: AppManifest;
  /** Every read returns a fresh snapshot. */
  readonly state: T;
  /** Consecutive edits carrying a single gesture ID undo together. */
  edit(next: T, gesture?: string): boolean;
  undo(): boolean;
  redo(): boolean;
  save(): string;
  load(text: string): boolean;
  subscribe(fn: (state: T) => void): () => void;
  /** Request a resource on a user action. If the app closes before permission resolves, release immediately and reject. */
  acquire<R>(request: () => Promise<R>, release: (resource: R) => void): Promise<R>;
  onClose(fn: () => void): () => void;
  /** Release resources in reverse order. Repeated disposal is safe. */
  dispose(): void;
}
/** One undo history and optional namespaced storage per app ID. Supply JSON state only. */
export function createApp<T extends object>(options: AppOptions<T>): Session<T>;

export * from './shell.js';
