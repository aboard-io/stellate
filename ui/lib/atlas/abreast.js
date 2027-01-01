// @ts-check
// Columns side by side, to compare: how wide each is, and how far one goes along them where they do not all fit. MIT

/** How a width is shared. each: a lane of a column. lanes: into how many a column that stands alone is laid out, 1 for several. column: a
 * whole column. wide: the room that they have. far: how far one can go along them, 0 where all of them are in sight
 * @typedef {{ readonly each: number, readonly lanes: number, readonly column: number, readonly wide: number, readonly far: number }} Share */

/** Share the room between so many columns. None is narrower than `least`: where that is too much for the room, they are gone along.
 * @param {number} room @param {number} count
 * @param {{ lead?: number, least?: number, most?: number, lane?: number, lanes?: number }} [o] lead: what stays in its place before them,
 * such as a scale. most: no lane is wider. lane: the least that a lane wants, and lanes: at most so many @returns {Share} */
function share(room, count, { lead = 0, least = 260, most = Infinity, lane = 330, lanes: upto = 1 } = {}) {
  const n = Math.max(1, count), wide = Math.max(0, room - lead);
  // (one that is alone has all the width, however little that is)
  const all = Math.max(Math.min(wide, least), wide / n);
  const lanes = n > 1 ? 1 : Math.max(1, Math.min(upto, Math.floor(all / lane)));
  const each = Math.floor(Math.min(all / lanes, most)), column = each * lanes;
  return { each, lanes, column, wide, far: Math.max(0, n * column - wide) };
}

/** How far along to be, so that a column is in sight: where one is, if it is, and otherwise no farther than it takes
 * @param {Share} s @param {number} index @param {number} across how far along one is */
function reveal(s, index, across) {
  const from = index * s.column;
  return Math.max(0, Math.min(s.far, from, Math.max(across, from + s.column - s.wide)));
}
export { reveal, share };
