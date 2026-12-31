// @ts-check
// A projection of the application's own command map. Descriptions travel with
// the source. Execution, validation and undo stay with the original engine. MIT
import { createCommandMap, selectCommands } from '../../../command-graph/index.js';
import { fromRows } from './rows.js';

/** @import { CommandMap, Json, MapItem } from '../../../../../types/graph.js' */
/** @typedef {{id:string, name:string, note:string, group:string, kind:string, data:MapItem | {items: readonly MapItem[], state?: Json}}} Row */

/** @type {typeof import('../../../../../types/index.js').fromCommands} */
function fromCommands(source, options = {}) {
  const commandMap = 'read' in source ? source : createCommandMap(source, options);
  // Keep the plan portable. Resolve renderer functions locally and scope by
  // current group membership, so new controls appear without a remount.
  const renderers = options.renderers;
  /** @type {readonly import('../../../../../types/command-map.js').CommandView[] | undefined} */
  const views = options.views ?? ('read' in source ? source.viewPlan?.map(({ key, label, tip, groups, role }) => ({
    ...role && renderers && Object.hasOwn(renderers, role) && renderers[role],
    key, label, ...tip !== undefined && { tip },
    ...groups && { select: (/** @type {MapItem} */ item) => groups.includes(item.group) },
  })) : undefined);
  /** @type {Map<string,CommandMap>} */ const scopes = new Map();
  for (const v of views || []) {
    if (!v.key || scopes.has(v.key)) throw Error('Expected a unique command view key, got ' + v.key);
    scopes.set(v.key, v.select ? selectCommands(commandMap, v.select) : commandMap);
  }
  /** @param {string} key */
  const commandView = key => scopes.get(key);
  /** @returns {Row[]} */
  function rows() {
    const items = commandMap.read();
    if (!views) return items.map(item => ({
      id: item.key, name: item.label, group: item.group, note: item.why || item.tip,
      kind: options.kind?.(item) || 'command', data: item,
    }));
    // A registry may have thousands of entries. All previews see one reading.
    const snapshot = { ...commandMap, read: () => items };
    return views.map((v, i) => {
      const selected = v.select ? selectCommands(snapshot, v.select).read() : items;
      return {
        id: v.key, name: v.label, group: v.group || '', note: v.tip || '',
        kind: 'command-view-' + i, data: { items: selected, ...v.observe && { state: v.observe(selected) } },
      };
    });
  }
  const data = fromRows(rows(), { group: row => row.group ? [row.group] : [], data: row => row.data });
  const stop = commandMap.subscribe(() => data.set(rows()));
  let active = true;
  return Object.assign(data, { commandMap, commandViews: views, commandView, close() { if (active) { active = false; stop(); } } });
}

export { fromCommands };
