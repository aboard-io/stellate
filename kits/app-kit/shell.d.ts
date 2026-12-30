import type * as Plain from '../../ui/lib/plain/index.js';

/** Title, navigation and change handler for a standalone app shell. */
export interface ShellOptions {
  title: string;
  about?: string;
  /** Destination of the Apps link. Omit for an embedded surface. */
  home?: string;
  /** Called with the field name, new value and optional continuous gesture ID. */
  change: (key: string, value: string | number, gesture?: string) => void;
}
/** Mounted app controls and panel elements. Dispose the shell when the session closes. */
export interface AppShell {
  readonly plain: Omit<typeof Plain, 'default'>;
  readonly header: HTMLElement;
  readonly tools: HTMLElement;
  readonly monitor: HTMLElement;
  readonly transport: HTMLElement;
  readonly panel: HTMLElement;
  readonly footer: HTMLElement;
  /** An InfoSlider with Plain's keyboard, typed value, reset and drag behavior. */
  slider(key: string, options: Omit<Plain.SemanticControlOptions, 'set'>): Plain.InfoSlider;
  choice(
    key: string,
    label: string,
    items: readonly (readonly [string, string])[],
    selected: string,
  ): HTMLElement;
  picker(key: string, label: string, items: readonly string[], selected: string): HTMLElement;
  /** The workstation piano from middle C through C5. Supply 13 computer key labels. */
  keyboard(letters: string): HTMLElement;
  /** Release the mounted shell and its open menu. CSS and the shared design system remain available. */
  dispose(): void;
}
/** Browser only. Load ControlKit, LocaleKit, the shared style sheets and hints, then mount into an app-owned element. */
export function mountShell(root: HTMLElement, options: ShellOptions): Promise<AppShell>;
