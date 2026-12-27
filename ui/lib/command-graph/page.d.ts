// command-graph/page: what must be so on any page, whatever was done on it.
export interface LookOptions {
  /** what of the page. All of it, when nothing is said */
  within?: ParentNode;
  /** how large what is pressed must be, in px. Without it, size is not looked at */
  least?: number;
  /** by how many px the page may be wider than the window. 1 when nothing is said */
  slack?: number;
}
export type PageRule = (o: LookOptions) => string;
/** focus: where a person sees it, and in the dialog that is open. modal: one at a time. wide: no wider than the window. named: what is
 * pressed has a name. small: and is large enough */
export const RULES: Record<'focus' | 'modal' | 'wide' | 'named' | 'small', PageRule>;
/** All that is wrong now. `more` adds rules, or takes one out with null */
export function look(o?: LookOptions, more?: Record<string, PageRule | null>): { rule: string; why: string }[];
export function nameOf(e: Element): string;
