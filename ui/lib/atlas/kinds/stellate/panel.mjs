// The small control panels on motion pictures and clip changes. MIT
import { args, join, list, range, table } from './common.mjs';

/** @param {import('./spl.mjs').Script} source */
export function panel(source) {
  const rows = [];
  for (const item of list(source.lets.panel)) {
    const control = typeof item?.says === 'string' ? source.lets[item.says] : item;
    const [, label, low, high, start] = args(control);
    if (control?.call === 'slider') rows.push([label, start, range(low, high)]);
    if (control?.call === 'choice') {
      rows.push([label, Number.isInteger(high) && list(low)[high], join(list(low))]);
    }
    if (control?.call === 'field') rows.push([label, high]);
    if (control?.call === 'steps') rows.push([label, join(list(low))]);
  }
  return table('Controls', ['Name', 'Start', 'Range'], rows);
}
