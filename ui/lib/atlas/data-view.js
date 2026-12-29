// @ts-check
// Read parsed JSON in a locked Atlas view. Only mount needs a page. MIT

  /** @typedef {'text'|'number'|'yes/no'|'color'|'list'|'object'|'mixed'} Kind */
  /** @typedef {{key:string, type:Kind, share:number, numeric:boolean, long:boolean}} Column */
  /**
   * @typedef {{kind:'table'|'tree'|'value', reason:string, columns:Column[], path:string[],
   *   keyed:boolean, count:number}} Shape
   * @typedef {{value:unknown, name?:string|undefined, at?:readonly (string|number)[]|undefined, u?:number|undefined, ground?:string|undefined,
   *   open?:((keys:string[], value:unknown)=>void)|undefined, copy?:((text:string)=>unknown)|undefined}} Options
   */
  /** a list or an object: what is in it, by its name or its number @typedef {{readonly [key:string]:unknown}} Branch */

  const color = /^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i;
  const identity = /^(name|label|title|id|key|slug)$/i;
  /** @param {unknown} v @returns {v is Branch} */
  const branch = v => v !== null && typeof v === 'object';
  /** @param {unknown} v @returns {v is readonly unknown[]} */
  const isList = v => Array.isArray(v);
  /** how many there are in it @param {Branch} v */
  const sizeOf = v => isList(v) ? v.length : Object.keys(v).length;
  /** what a loop inside a list reads of it, which is there @template T @param {ArrayLike<T>} l @param {number} i */
  const nth = (l, i) => /** @type {T} */ (l[i]);
  /** what the rows of a table are in @param {unknown} value @param {Shape} s */
  const rowsIn = (value, s) => {
    const [k] = s.path;
    return /** @type {Branch} */ (k === undefined ? value : /** @type {Branch} */ (value)[k]);
  };

  /** @param {unknown} v @returns {Kind} */
  function type(v) {
    if (v === null) return 'mixed';
    if (typeof v === 'number') return 'number';
    if (typeof v === 'boolean') return 'yes/no';
    if (typeof v === 'string') return color.test(v) ? 'color' : 'text';
    return isList(v) ? 'list' : 'object';
  }

  /** @param {Column} c */
  function rank(c) {
    if (c.long || c.type === 'list' || c.type === 'object') return 3;
    if (/^(name|label|title)$/i.test(c.key)) return 0;
    return identity.test(c.key) ? 1 : 2;
  }

  // Inspect every row, including the tail. A sample can miss an optional column.
  /** @param {Branch} v @returns {Shape|null} */
  function tableShape(v) {
    const keyed = !isList(v);
    const rows = isList(v) ? v : Object.values(v);
    const count = rows.length;
    if (count < 2) return null;
    const lead = rows[0];
    const tuples = !keyed && isList(lead);
    const width = tuples ? lead.length : 0;
    if (tuples && !width) return null;

    /** @type {Map<string,Column>} */
    const fields = new Map();
    let cells = 0;
    for (const row of rows) {
      if (!branch(row)) return null;
      if (tuples ? !isList(row) || row.length !== width : isList(row)) return null;
      for (const key of Object.keys(row)) {
        const item = row[key];
        if (tuples && branch(item)) return null;
        const t = type(item);
        let c = fields.get(key);
        if (!c) {
          c = { key, type: t, share: 0, numeric: false, long: false };
          fields.set(key, c);
        }
        if (c.type !== t) c.type = 'mixed';
        if (branch(item) || (typeof item === 'string' && item.length > 36)) c.long = true;
        c.share++;
        cells++;
      }
    }
    const columns = [...fields.values()];
    let common = 0;
    let covered = 0;
    for (const c of columns) {
      c.numeric = c.type === 'number';
      if (c.share * 3 >= count * 2) {
        common++;
        covered += c.share;
      }
      c.share /= count;
    }
    // A shared id alone is weak evidence if most of the payload differs.
    if (!common || covered < cells / (common > 1 ? 3 : 2)) return null;
    if (count === 2 && common * 2 < columns.length) return null;
    if (!tuples) columns.sort((a, b) => rank(a) - rank(b) || b.share - a.share);
    const reason = tuples
      ? `${count} rows of ${width} plain values each`
      : `${count} objects, ${common} ${common === 1 ? 'field' : 'fields'} on at least two thirds`;
    return { kind: 'table', reason, columns, path: [], keyed, count };
  }

  /** @param {unknown} value @returns {Shape} */
  function shape(value) {
    const empty = { columns: [], path: [], keyed: false, count: 0 };
    if (!branch(value)) return { ...empty, kind: 'value', reason: 'One plain value' };
    const direct = tableShape(value);
    if (direct) return direct;
    if (!isList(value)) {
      const keys = Object.keys(value);
      /** @type {Shape|null} */
      let found = null;
      let other = 0;
      if (keys.length <= 12) {
        for (const k of keys) {
          const v = value[k];
          if (!branch(v)) continue;
          const inner = tableShape(v);
          if (!inner) {
            other += sizeOf(v);
            continue;
          }
          if (found) return { ...empty, kind: 'tree', reason: 'Several possible tables' };
          found = { ...inner, path: [k], reason: k + ' — ' + inner.reason };
        }
      }
      if (found && other <= Math.max(4, found.count)) return found;
    }
    return { ...empty, kind: 'tree', reason: 'No consistent set of rows' };
  }

  /** @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {string} [cls] */
  function el(tag, cls = '') {
    const node = document.createElement(tag);
    node.className = cls;
    return node;
  }

  /** @param {string} label @param {()=>void} run */
  function button(label, run) {
    const b = el('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = run;
    return b;
  }

  /** @param {unknown} v */
  function preview(v, narrow = false) {
    if (!branch(v)) return JSON.stringify(v);
    const list = isList(v);
    const keys = list ? [] : Object.keys(v);
    const n = list ? v.length : keys.length;
    if (!n) return list ? '[]' : '{}';
    const names = list ? v.slice(0, 3).map(x => {
      if (!branch(x)) return String(x);
      const { name, title, id } = x, said = name ?? title ?? id;
      if (said != null && !branch(said)) return String(said);
      if (narrow) return isList(x) ? 'list' : 'object';
      return isList(x) ? '[…]' : '{…}';
    }) : keys.slice(0, 3);
    const unit = list ? 'item' : 'field';
    const more = narrow ? ' + ' + (n - 3) + ' more' : '…';
    return n + ' ' + unit + (n === 1 ? '' : 's') + ': ' + names.join(', ') + (n > 3 ? more : '');
  }

  // Quote text that could be mistaken for a different JSON value.
  /** @param {string} s */
  function plain(s) {
    if (!s.trim() || s !== s.trim()) return JSON.stringify(s);
    try {
      JSON.parse(s);
      return JSON.stringify(s);
    } catch {
      return s;
    }
  }

  // A path, URL, identifier or literal gets a fixed pitch. Leave sentences alone.
  /** @param {unknown} v */
  function codeLike(v) {
    if (typeof v !== 'string') return !branch(v);
    if (/^(?:https?:|[./~]?[\\/]|[a-z]:[\\/])/i.test(v)) return true;
    if (/^(?:const |let |var |function |import |export )|[{}]|=>/.test(v)) return true;
    return !/\s/.test(v) && (v.length >= 24 || /[/:_@#\\=]|\.\w/.test(v));
  }

  /** @param {unknown} v @param {boolean} [cell] */
  function token(v, cell = false, narrow = false) {
    const text = el('span', 'dv-token');
    const kind = text.dataset['type'] = v === null ? 'null' : type(v);
    text.textContent = cell && typeof v === 'string' ? plain(v) : preview(v, narrow);
    if (codeLike(v)) text.classList.add('dv-code');
    if (kind === 'color') {
      const chip = el('i');
      chip.style.backgroundColor = String(v);
      text.prepend(chip);
    }
    return text;
  }

  // A prefix sum of corrections to the estimate. A jump to a distant record
  // needs no walk through its predecessors, even after many measurements.
  /** @param {number} count @param {number} estimate */
  function heights(count, estimate) {
    const changes = new Float64Array(count + 1);

    /** @param {number} i */
    function offset(i) {
      let y = i * estimate;
      for (; i > 0; i -= i & -i) y += nth(changes, i);
      return y;
    }

    /** @param {number} y */
    function at(y) {
      let lo = 0;
      let hi = count;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (offset(mid + 1) <= y) lo = mid + 1;
        else hi = mid;
      }
      return Math.min(lo, count - 1);
    }

    /** @param {number} i @param {number} height */
    function measure(i, height) {
      const delta = height - (offset(i + 1) - offset(i));
      if (!delta) return;
      for (let j = i + 1; j <= count; j += j & -j) changes[j] = nth(changes, j) + delta;
    }

    return { offset, at, measure };
  }

  /**
   * @typedef {{narrow:boolean, width:number, font:number}} Layout
   * @param {number} count @param {Layout} layout
   * @param {(i:number, chars:number, line:number)=>number} estimate
   */
  function average(count, layout, estimate) {
    if (!count) return 1;
    const sample = Math.min(count, 16);
    const chars = Math.max(1, Math.floor(layout.width / (layout.font * .6)));
    let sum = 0;
    for (let k = 0; k < sample; k++) {
      sum += estimate(Math.floor(k * count / sample), chars, layout.font * 1.5);
    }
    // Leave room for corrections within the browser's scroll height limit.
    return Math.max(1, Math.min(Math.ceil(sum / sample), Math.floor(16000000 / count)));
  }

  /** @param {unknown} v @param {number} chars */
  function lines(v, chars) {
    const length = typeof v === 'string' ? v.length : branch(v) ? 32 : 8;
    return Math.max(1, Math.ceil(length / Math.max(1, chars)));
  }

  // Keep native scrolling and reuse overlapping rows in DOM order so focus
  // and text selection survive a scroll. Only the two spacers fake height.
  /**
   * @param {HTMLElement} pane @param {HTMLElement} body @param {number} h
   * @param {Layout} layout @param {(index:number)=>HTMLElement} make
   * @param {(i:number, chars:number, line:number)=>number} estimate
   * @param {number} [columns]
   * @param {(rows:Map<number, HTMLElement>)=>void} [fit]
   */
  function windowRows(pane, body, h, layout, make, estimate, columns = 0, fit) {
    function space() {
      const pad = columns ? el('tbody') : el('div');
      pad.setAttribute('aria-hidden', 'true');
      if (columns) {
        const tr = el('tr');
        const td = el('td');
        td.colSpan = columns;
        tr.append(td);
        pad.append(tr);
      }
      body.append(pad);
      return pad;
    }
    const top = space();
    const bottom = space();
    const above = top.querySelector('td') || top;
    const below = bottom.querySelector('td') || bottom;
    /** @type {Map<number, HTMLElement>} */
    const here = new Map();
    let count = 0;
    let sizes = heights(0, h);
    let dead = false;
    const resize = new ResizeObserver(() => paint());
    resize.observe(pane);
    pane.addEventListener('scroll', scroll);

    function scroll() {
      paint();
    }

    /** @param {number} i @param {HTMLElement} node */
    function remove(i, node) {
      if (node.contains(document.activeElement)) pane.focus({ preventScroll: true });
      resize.unobserve(node);
      node.remove();
      here.delete(i);
    }

    /** @param {number} a @param {number} b */
    function render(a, b) {
      for (const [i, node] of here) {
        if (i < a || i >= b) remove(i, node);
      }
      /** @type {HTMLElement} */
      let before = bottom;
      for (let i = b - 1; i >= a; i--) {
        let node = here.get(i);
        if (!node) {
          node = make(i);
          here.set(i, node);
          body.insertBefore(node, before);
          if (layout.narrow) resize.observe(node);
        }
        before = node;
      }
      if (!layout.narrow) return;
      fit?.(here);
      for (const [i, node] of here) {
        const height = node.getBoundingClientRect().height;
        if (height) sizes.measure(i, height);
      }
    }

    // Save both the first visible row and the distance into it before measuring.
    // A newly measured row above it can move the scrollbar, never the text.
    function paint(y = pane.scrollTop) {
      if (dead) return;
      const room = pane.clientHeight;
      const { at, offset } = sizes;
      const first = at(y);
      const within = first < 0 ? 0 : y - offset(first);
      let a = Math.max(0, first - 4);
      let b = Math.min(count, a + 76, at(y + room) + 6);
      while (count) {
        render(a, b);
        y = offset(first) + Math.min(within, offset(first + 1) - offset(first) - 1);
        y = Math.max(0, Math.min(y, offset(count) - room + (columns && !layout.narrow ? h : 0)));
        if (!layout.narrow || b - a >= 76) break;
        if (offset(a) > y && a) a = Math.max(0, b - 76, at(y) - 4);
        else if (b < count && offset(b) < y + room) b = Math.min(count, a + 76, b + 6);
        else break;
      }
      above.style.height = offset(a) + 'px';
      below.style.height = (offset(count) - offset(b)) + 'px';
      // Scroll positions can round down into the previous row at fractional sizes.
      if (pane.scrollTop !== y) pane.scrollTop = Math.ceil(y);
      const stop = columns ? 'td button[tabindex="0"]' : '[role=treeitem][tabindex="0"]';
      pane.tabIndex = body.querySelector(stop) ? -1 : 0;
    }

    /** @param {number} i */
    function reveal(i) {
      const y = sizes.offset(i);
      const room = pane.clientHeight - (columns && !layout.narrow ? h : 0);
      let target = pane.scrollTop;
      if (y < target || y + h > target + room) {
        target = layout.narrow ? y : Math.max(0, y - Math.min(2 * h, room - h));
      }
      paint(target);
      return here.get(i);
    }

    /** @param {number} n */
    function reset(n, expanded = -1, height = 0, keep = false) {
      const y = pane.scrollTop;
      const anchor = keep ? sizes.at(y) : -1;
      const focused = body.contains(document.activeElement);
      count = n;
      const step = layout.narrow ? average(n, layout, estimate) : h;
      sizes = heights(n, step);
      if (expanded >= 0) sizes.measure(expanded, step + height);
      for (const [i, node] of here) remove(i, node);
      paint(anchor >= 0 ? sizes.offset(anchor) : y);
      if (keep && focused) {
        const next = body.querySelector('[tabindex="0"]');
        if (next instanceof HTMLElement) next.focus({ preventScroll: true });
      }
    }

    return {
      reveal,
      reset,
      first: () => sizes.at(pane.scrollTop + (layout.narrow ? 0 : h - 1)),
      close() {
        dead = true;
        resize.disconnect();
        pane.removeEventListener('scroll', scroll);
        pane.onkeydown = null;
        pane.removeAttribute('tabindex');
      }
    };
  }

  /** @param {HTMLElement} pane @param {HTMLElement} target */
  function bringIntoView(pane, target) {
    const box = pane.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    if (rect.top < box.top || rect.bottom > box.bottom) {
      pane.scrollTop += rect.top - box.top;
    }
  }

  /**
   * @typedef {{v:unknown, key:string, parent:number, level:number, pos:number, size:number}} Entry
   * @typedef {(path:string[], v:unknown)=>void} Select
   * @param {HTMLElement} pane @param {unknown} value @param {string} name @param {number} h
   * @param {Layout} layout
   * @param {string[]} base @param {string[]} at @param {Select} select
   */
  function tree(pane, value, name, h, base, at, select, layout) {
    /** @type {Set<string>} */
    const shown = new Set();
    pane.setAttribute('role', 'tree');
    pane.setAttribute('aria-label', name);
    const body = el('div');
    pane.append(body);
    /** @type {Entry[]} */
    const rows = [];
    /** @type {Set<unknown>} */
    const expanded = new Set([value]);
    let active = 0;
    /** @type {Map<unknown, Set<string>>} */
    const matches = new Map();
    let prefix = '';
    let lastKey = 0;

    /** @param {number} i */
    function path(i) {
      /** @type {string[]} */
      const keys = [];
      while (i > 0) {
        const { key, parent } = nth(rows, i);
        keys.push(key);
        i = parent;
      }
      return base.concat(keys.reverse());
    }

    /** @param {number} i */
    function make(i) {
      const { v, key, level, pos, size } = nth(rows, i);
      const row = el('div', 'dv-item');
      row.setAttribute('role', 'treeitem');
      row.setAttribute('aria-level', String(level));
      row.setAttribute('aria-posinset', String(pos));
      row.setAttribute('aria-setsize', String(size));
      row.setAttribute('aria-selected', String(i === active));
      row.tabIndex = i === active ? 0 : -1;
      row.style.paddingLeft = 'min(' + (level - 1) * 1.25 + 'em, 25%)';
      const arrow = el('span', 'dv-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      if (hasKids(v)) {
        row.setAttribute('aria-expanded', String(expanded.has(v)));
        arrow.textContent = expanded.has(v) ? '▾' : '▸';
      }
      const label = el('b');
      label.textContent = key || '""';
      const text = token(v, false, layout.narrow);
      row.append(arrow, label);
      if (layout.narrow) {
        const wrap = el('div', 'dv-value');
        if (!shown.has(JSON.stringify(path(i)))) text.classList.add('dv-folded');
        wrap.append(text);
        row.append(wrap);
      } else row.append(text);
      row.onclick = () => {
        move(i);
        if (hasKids(v)) toggle(i);
      };
      row.onkeydown = e => {
        if (e.target === row) keys(e, i);
      };
      return row;
    }

    // Read all line boxes before adding buttons so long values cost one layout.
    /** @param {Map<number, HTMLElement>} mounted */
    function fit(mounted) {
      /** @type {(() => void)[]} */
      const changes = [];
      for (const [i, row] of mounted) {
        const text = row.querySelector('.dv-folded');
        if (!text) continue;
        const more = text.nextElementSibling;
        if (text.scrollHeight <= text.clientHeight) {
          if (more) changes.push(() => more.remove());
        } else if (!more) {
          const show = button('Show all', () => {
            shown.add(JSON.stringify(path(i)));
            text.classList.remove('dv-folded');
            show.remove();
            move(i);
          });
          show.className = 'dv-more';
          show.addEventListener('click', e => e.stopPropagation());
          changes.push(() => text.after(show));
        }
      }
      for (const change of changes) change();
    }

    const view = windowRows(pane, body, h, layout, make, (i, chars, line) => {
      const { key, v } = nth(rows, i);
      const width = chars * .65;
      const length = lines(v, width);
      const label = lines(key, chars * .25);
      const rowsHigh = Math.max(label, Math.min(6, length));
      return Math.max(h, rowsHigh * line + (length > 6 ? 44 : 0));
    }, 0, fit);

    /** @param {number} i */
    function move(i, focus = true) {
      if (i < 0 || i >= rows.length) return;
      const old = body.querySelector('[aria-selected=true]');
      if (old) {
        old.setAttribute('aria-selected', 'false');
        old.setAttribute('tabindex', '-1');
      }
      active = i;
      select(path(i), nth(rows, i).v);
      const row = view.reveal(i);
      if (row) {
        if (layout.narrow && focus) bringIntoView(pane, row);
        pane.tabIndex = -1;
        row.tabIndex = 0;
        row.setAttribute('aria-selected', 'true');
        if (focus) row.focus({ preventScroll: true });
      }
    }

    // Keep the matching paths separate from expansion. Folding a search result
    // must not change which siblings a row index refers to.
    /** @param {Branch} v @param {string} query @returns {number} */
    function filter(v, query) {
      /** @type {Set<string>} */
      const found = new Set();
      for (const key of Object.keys(v)) {
        const item = v[key];
        if (key.toLowerCase().includes(query)
          || (branch(item) ? filter(item, query) : String(item).toLowerCase().includes(query))) {
          found.add(key);
        }
      }
      if (found.size || v === value) {
        matches.set(v, found);
        expanded.add(v);
      }
      return found.size;
    }

    // Child paths are recovered from parent indices only when selected.
    /** @param {number} i @param {boolean} all */
    function children(i, all) {
      const { v, level } = nth(rows, i);
      if (!branch(v) || (!all && !expanded.has(v))) return;
      if (all) expanded.add(v);
      const list = isList(v);
      const names = list ? [] : Object.keys(v);
      const size = list ? v.length : names.length;
      const keep = matches.get(v);
      for (let j = 0; j < size; j++) {
        const key = list ? String(j) : nth(names, j);
        if (keep && !keep.has(key)) continue;
        const item = /** @type {Branch} */ (v)[key];
        const index = rows.length;
        rows.push({ v: item, key, parent: i, level: level + 1, pos: j + 1, size });
        if (branch(item)) children(index, all);
      }
    }

    function build(all = false) {
      rows.length = 0;
      rows.push({ v: value, key: name, parent: -1, level: 1, pos: 1, size: 1 });
      children(0, all);
    }

    /** @param {string[]} wanted */
    function locate(wanted) {
      let index = 0;
      for (const key of wanted.slice(base.length)) {
        const next = rows.findIndex(r => r.parent === index && r.key === key);
        if (next < 0) break;
        index = next;
      }
      return index;
    }

    /** @param {number} i */
    function toggle(i) {
      const { v } = nth(rows, i);
      if (!hasKids(v)) return;
      if (expanded.has(v)) expanded.delete(v);
      else expanded.add(v);
      build();
      active = i;
      view.reset(rows.length);
      move(i);
    }

    function fold(all = false) {
      const wanted = path(active);
      expanded.clear();
      expanded.add(value);
      build(all);
      active = locate(wanted);
      view.reset(rows.length);
      move(active);
    }

    /** @param {KeyboardEvent} e @param {number} i */
    function keys(e, i) {
      const { v, parent } = nth(rows, i);
      const k = e.key;
      if ((e.metaKey || e.ctrlKey) && e.altKey && /^Arrow(Up|Down)$/.test(k)) {
        fold(k === 'ArrowDown');
      } else if (e.metaKey || e.ctrlKey || e.altKey) return;
      else if (k === 'ArrowDown') move(i + 1);
      else if (k === 'ArrowUp') move(i - 1);
      else if (k === 'Home') move(0);
      else if (k === 'End') move(rows.length - 1);
      else if (k === 'Enter' || k === ' ') toggle(i);
      else if (k === 'ArrowLeft') {
        if (expanded.has(v) && hasKids(v)) toggle(i);
        else move(parent);
      } else if (k === 'ArrowRight') {
        if (expanded.has(v) && rows[i + 1]?.parent === i) move(i + 1);
        else if (!expanded.has(v)) toggle(i);
      } else if (k === '*') {
        for (const r of rows) if (r.parent === parent && branch(r.v)) expanded.add(r.v);
        const wanted = path(i);
        build();
        active = locate(wanted);
        view.reset(rows.length);
        move(active);
      } else if (k.length === 1) {
        prefix = (e.timeStamp - lastKey < 600 ? prefix : '') + k.toLowerCase();
        lastKey = e.timeStamp;
        for (let step = 1; step <= rows.length; step++) {
          const next = (i + step) % rows.length;
          if (!nth(rows, next).key.toLowerCase().startsWith(prefix)) continue;
          move(next);
          break;
        }
      } else return;
      e.preventDefault();
      e.stopPropagation();
    }

    pane.onkeydown = e => {
      if (e.target !== pane) return;
      const i = view.first();
      if (i < 0) return;
      if (e.key.startsWith('Arrow')) move(i);
      keys(e, i);
    };
    let target = value;
    for (const k of at.slice(base.length, -1)) {
      if (!branch(target) || !Object.hasOwn(target, k)) break;
      target = target[k];
      expanded.add(target);
    }
    build();
    active = locate(at);
    view.reset(rows.length);
    move(active);
    return {
      close() {
        pane.removeAttribute('role');
        pane.removeAttribute('aria-label');
        view.close();
      },
      fold,
      resize() {
        view.reset(rows.length, -1, 0, true);
      },
      find(text = '') {
        matches.clear();
        if (text && branch(value)) filter(value, text.toLowerCase());
        if (!branch(value)) {
          return Number(preview(value).toLowerCase().includes(text.toLowerCase()));
        }
        build();
        active = rows.length > 1 && text ? 1 : 0;
        view.reset(rows.length);
        move(active, false);
        return rows.length - 1;
      }
    };
  }

  /** @param {unknown} v @returns {v is Branch} */
  function hasKids(v) {
    if (!branch(v)) return false;
    if (isList(v)) return v.length > 0;
    for (const k in v) if (Object.hasOwn(v, k)) return true;
    return false;
  }

  /**
   * @param {HTMLElement} pane @param {unknown} value @param {Shape} s @param {string} name
   * @param {Layout} layout @param {HTMLElement} line
   * @param {number} h @param {string[]} at @param {Select} select
   */
  function table(pane, value, s, name, h, at, select, layout, line) {
    const rows = rowsIn(value, s);
    const names = isList(rows) ? null : Object.keys(rows);
    const count = names ? names.length : sizeOf(rows);
    const key = (/** @type {number} */ i) => names ? nth(names, i) : String(i);
    const fields = s.columns.map(c => c.key);
    const labels = fields.map(k => k || '""');
    if (!fields.length) labels.push('Value');
    if (names || !fields.length) labels.unshift(names ? 'Key' : '#');
    const n = labels.length;
    const indices = labels.map((_, i) => i);
    const titles = ['name', 'title', 'id'].flatMap(name =>
      indices.filter(j => nth(labels, j).toLowerCase() === name));
    if (!fields.length && !names) titles.push(1);
    const table = el('table');
    pane.append(table);
    table.createCaption().textContent = [name, ...s.path].join(' / ');
    const head = table.createTHead().insertRow();
    const widths = labels.map((k, j) => {
      const c = s.columns[j - Number(!!names)];
      if (!j) return 9;
      if (c?.long || !c) return 18;
      const min = c.numeric || c.type === 'yes/no' ? 7 : 11;
      return Math.min(18, Math.max(k.length * 0.65 + 3, min));
    });
    table.style.setProperty('--dv-width', widths.reduce((a, b) => a + b) + 'em');
    /** @type {number[]|null} */
    let order = null;
    let query = '';
    let sort = -1;
    let direction = 0;
    let active = 0;
    let column = 0;
    let detail = -1;
    let sub = -1;
    let height = 0;
    /** @type {ReturnType<typeof tree>|undefined} */
    let nested;
    let detailBox = el('div');
    const ordinal = (/** @type {number} */ i) => order ? nth(order, i) : i;

    /** @param {number} i @param {number} j @returns {unknown} */
    function cell(i, j) {
      const k = key(i);
      const v = rows[k];
      if (j < 0) return v;
      if (!j && (names || !fields.length)) return names ? k : i;
      if (!fields.length) return v;
      // (what has fields has rows that are lists or objects)
      const f = nth(fields, j - Number(!!names)), row = /** @type {Branch} */ (v);
      return Object.hasOwn(row, f) ? row[f] : undefined;
    }

    /** @param {number} i @param {number} j */
    function path(i, j) {
      const result = s.path.concat(key(ordinal(i)));
      const field = fields[j - Number(!!names)];
      if (field !== undefined) result.push(field);
      return result;
    }

    /** @param {number} i @param {number} j */
    function visible(i, j) {
      const v = cell(ordinal(i), j);
      return v !== undefined && (!layout.narrow || (v !== null && v !== ''));
    }

    // Keep column numbers stable for sorting, copying and returning to the wide table.
    /** @param {number} i */
    function heading(i) {
      if (!layout.narrow) return 0;
      for (const j of titles) {
        if (visible(i, j)) return j;
      }
      return indices.find(j => visible(i, j)) ?? -1;
    }

    /** @param {number} i @param {number} j */
    function selectCell(i, j) {
      const whole = !j && (names || !fields.length);
      select(path(i, j), whole ? rows[key(ordinal(i))] : cell(ordinal(i), j));
    }

    /** @param {number} i @param {number} j */
    function mark(i, j, focus = true) {
      const old = table.querySelector('td [aria-current]');
      if (old) {
        old.removeAttribute('aria-current');
        old.setAttribute('tabindex', '-1');
      }
      active = i;
      column = j;
      selectCell(i, j);
      const b = view.reveal(i)?.querySelector('button[data-column="' + j + '"]');
      if (!(b instanceof HTMLButtonElement)) return;
      b.setAttribute('aria-current', 'true');
      pane.tabIndex = -1;
      b.tabIndex = 0;
      if (!focus) return;
      b.focus({ preventScroll: true });
      if (layout.narrow) return bringIntoView(pane, b);
      const td = b.parentElement;
      if (j && td) {
        const left = td.offsetLeft - pane.scrollLeft;
        const edge = nth(head.cells, 0).offsetWidth;
        if (left < edge) pane.scrollLeft += left - edge;
        else if (left + td.offsetWidth > pane.clientWidth) {
          pane.scrollLeft += left + td.offsetWidth - pane.clientWidth;
        }
      }
    }

    function reset(keep = false) {
      const size = order ? order.length : count;
      table.setAttribute('aria-rowcount', String(size + Number(!layout.narrow)));
      view.reset(size, detail, height, keep);
      return size;
    }

    function collapse() {
      nested?.close();
      nested = undefined;
      detail = -1;
      height = 0;
    }

    /** @param {number} i @param {number} j */
    function choose(i, j) {
      const v = cell(ordinal(i), j);
      if (j < 0 || !hasKids(v)) return mark(i, j);
      const opening = i !== detail || j !== sub;
      collapse();
      if (opening) {
        detail = i;
        sub = j;
        height = h * Math.min(6, 1 + sizeOf(v));
        detailBox = el('div', 'dv-pane dv-inside');
        detailBox.style.height = height + 'px';
      }
      reset(true);
      mark(i, j);
      if (opening) {
        const base = path(i, j);
        nested = tree(detailBox, v, nth(labels, j), h, base, base, select, layout);
        if (layout.narrow) return bringIntoView(pane, detailBox);
        const room = pane.clientHeight - h;
        const gap = (i + 1) * h + height - pane.scrollTop - room;
        if (gap > 0) pane.scrollTop = Math.min(i * h, pane.scrollTop + gap);
      }
    }

    /** @param {KeyboardEvent} e @param {number} i @param {number} j */
    function arrows(e, i, j) {
      const last = (order ? order.length : count) - 1;
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
      const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
      if (e.key === 'Home' || e.key === 'End') {
        if (last >= 0) first(e.key === 'End' ? last : 0, true);
      } else if (dx) {
        const list = columns(i).filter(k => visible(i, k));
        const next = list[list.indexOf(j) + dx];
        if (next !== undefined) mark(i, next);
      } else if (dy) {
        for (i += dy; i >= 0 && i <= last; i += dy) {
          if (j < 0) {
            first(i, true);
            break;
          }
          if (!visible(i, j)) continue;
          mark(i, j);
          break;
        }
      } else return;
      e.preventDefault();
    }

    /** @param {number} i @returns {number[]} */
    function columns(i) {
      if (!layout.narrow) return indices;
      const title = heading(i);
      return [title, ...indices.filter(j => j !== title)];
    }

    /** @param {number} i */
    function make(i) {
      const group = el('tbody');
      const tr = group.insertRow();
      const card = layout.narrow;
      const list = columns(i);
      let empty = 0;
      tr.setAttribute('aria-rowindex', String(i + (card ? 1 : 2)));
      if (card) {
        group.setAttribute('role', 'rowgroup');
        tr.setAttribute('role', 'row');
      }
      for (const j of list) {
        if (card && j >= 0 && !visible(i, j)) {
          empty++;
          continue;
        }
        const td = tr.insertCell();
        const v = cell(ordinal(i), j);
        if (v === undefined) {
          td.textContent = '—';
          td.className = 'dv-missing';
          continue;
        }
        const b = button('', () => choose(i, j));
        b.dataset['column'] = String(j);
        const selected = i === active && j === column;
        b.tabIndex = selected ? 0 : -1;
        if (selected) b.setAttribute('aria-current', 'true');
        if (card) {
          const title = j === list[0];
          const label = el('span', 'dv-label');
          label.textContent = title ? '#' + (i + 1) : nth(labels, j);
          if (title) td.className = 'dv-heading';
          td.setAttribute('role', 'cell');
          td.setAttribute('aria-label', labels[j] ?? 'Row');
          b.append(label);
        }
        const text = j < 0 ? el('span') : token(v, true, card);
        if (j >= 0 && hasKids(v)) {
          const on = i === detail && j === sub;
          b.setAttribute('aria-expanded', String(on));
          if (card) text.prepend(on ? '▾ ' : '▸ ');
          else b.append(on ? '▾ ' : '▸ ');
        }
        if (typeof v === 'number') b.className = 'dv-number';
        b.append(text);
        b.onkeydown = e => arrows(e, i, j);
        td.append(b);
        if (card && i === detail && j === sub) td.append(detailBox);
      }
      if (empty) {
        const td = tr.insertCell();
        td.className = 'dv-empty';
        td.setAttribute('role', 'cell');
        td.textContent = empty + ' empty';
      }
      if (!card && i === detail) {
        const td = group.insertRow().insertCell();
        td.colSpan = n;
        td.append(detailBox);
      }
      return group;
    }

    /** @param {number} i @param {number} chars @param {number} line */
    function estimate(i, chars, line) {
      const title = heading(i);
      let height = 8;
      let empty = false;
      for (const j of indices) {
        if (!visible(i, j)) {
          empty = true;
          continue;
        }
        const label = j === title ? 1 : lines(nth(labels, j), chars * .3);
        const value = lines(cell(ordinal(i), j), chars * (j === title ? .8 : .6));
        height += Math.max(h, Math.max(label, value) * line + 8);
      }
      if (title < 0) height += h;
      return height + (empty ? line : 0);
    }

    function reorder() {
      collapse();
      order = null;
      if (query || direction) {
        order = [];
        for (let i = 0; i < count; i++) {
          if (!query || (names && key(i).toLowerCase().includes(query))
            || JSON.stringify(rows[key(i)]).toLowerCase().includes(query)) order.push(i);
        }
        if (direction) order.sort((a, b) => {
          const x = cell(a, sort);
          const y = cell(b, sort);
          if (x == null || y == null) return Number(x == null) - Number(y == null);
          if (typeof x === 'number' && typeof y === 'number') return (x - y) * direction;
          return preview(x).localeCompare(preview(y)) * direction;
        });
      }
      pane.scrollTop = 0;
      active = 0;
      column = 0;
      const size = reset();
      if (size) first(0, false);
      else select(s.path, rows);
      return size;
    }

    /** @param {number} i @param {boolean} focus */
    function first(i, focus) {
      if (layout.narrow) return mark(i, heading(i), focus);
      for (const j of indices) {
        if (visible(i, j)) return mark(i, j, focus);
      }
    }

    const picker = el('label', 'dv-sort');
    const menu = el('select');
    const choice = el('span');
    menu.setAttribute('aria-label', 'Sort by');
    menu.add(new Option('Original order', '0'));
    picker.append('Sort by ', choice, menu);
    line.append(picker);

    function sorted() {
      for (const th of Array.from(head.cells)) th.setAttribute('aria-sort', 'none');
      if (direction) {
        nth(head.cells, sort).setAttribute('aria-sort', direction > 0 ? 'ascending' : 'descending');
      }
      menu.value = String(direction * (sort + 1));
      choice.textContent = nth(menu.selectedOptions, 0).text;
    }
    menu.onchange = () => {
      const value = Number(menu.value);
      direction = Math.sign(value);
      sort = Math.abs(value) - 1;
      sorted();
      reorder();
    };

    labels.forEach((label, j) => {
      menu.add(new Option(label + ' ↑', String(j + 1)));
      menu.add(new Option(label + ' ↓', String(-j - 1)));
      const th = el('th');
      th.scope = 'col';
      th.style.width = j ? widths[j] + 'em' : 'min(9em, 38cqw)';
      th.setAttribute('aria-sort', 'none');
      const b = button(label, () => {
        if (sort !== j) direction = 0;
        sort = j;
        direction = direction === 1 ? -1 : direction === -1 ? 0 : 1;
        sorted();
        reorder();
      });
      b.title = 'Sort by ' + label;
      th.append(b);
      head.append(th);
    });
    sorted();
    const view = windowRows(pane, table, h, layout, make, estimate, n);
    function resize(keep = true) {
      if (layout.narrow) table.setAttribute('role', 'table');
      else table.removeAttribute('role');
      if (keep && (order ? order.length : count) && (column < 0 || !visible(active, column))) {
        column = heading(active);
        selectCell(active, column);
      }
      reset(keep);
      nested?.resize();
    }
    pane.onkeydown = e => {
      if (e.target !== pane) return;
      const i = view.first();
      if (i < 0) return;
      if (e.key.startsWith('Arrow')) first(i, true);
      arrows(e, i, column);
    };
    resize(false);
    const [k, field] = at.slice(s.path.length);
    const i = k === undefined ? -1 : names ? names.indexOf(k) : Number(k);
    if (k !== undefined && i >= 0 && i < count && key(i) === k) {
      const j = field === undefined ? -1 : fields.indexOf(field);
      if (j >= 0 && visible(i, j + Number(!!names))) mark(i, j + Number(!!names));
      else {
        first(i, true);
        select(s.path.concat(k), rows[k]);
      }
    } else if (count) {
      first(0, true);
      if (s.path.length && at.length === s.path.length) select(s.path, rows);
    }
    return {
      resize,
      close() {
        picker.remove();
        collapse();
        view.close();
      },
      escape() {
        if (detail < 0) return false;
        const i = detail;
        collapse();
        reset(true);
        mark(i, sub);
        return true;
      },
      find(text = '') {
        query = text.toLowerCase();
        return reorder();
      }
    };
  }

  /**
   * Copy receives JSON or a JSON Pointer. Open is an explicit host action on a selection.
   * @param {HTMLElement} box @param {Options} options
   */
  function mount(box, options) {
    const { value, name = 'JSON', ground = 'paper', open, copy } = options;
    const u = Math.max(1, Math.min(4, options.u || 1));
    const h = Math.max(44, Math.ceil(30 * u));
    const s = shape(value);
    const root = el('section', 'dv');
    root.dataset['ground'] = ground;
    root.style.fontSize = 14 * u + 'px';
    root.style.setProperty('--dv-row', h + 'px');
    const bar = el('div', 'dv-bar');
    const tools = el('div', 'dv-tools');
    const pane = el('div', 'dv-pane');
    const line = el('div', 'dv-filter');
    const input = el('input');
    input.type = 'search';
    input.placeholder = 'Filter rows';
    input.setAttribute('aria-label', 'Filter rows');
    const status = el('span');
    status.setAttribute('role', 'status');
    const facts = el('div', 'dv-facts');
    const current = el('div', 'dv-current');
    const layout = { narrow: false, width: -1, font: 14 * u };
    const probe = el('span', 'dv-probe');
    probe.setAttribute('aria-hidden', 'true');
    let selected = value;
    let path = (options.at || []).map(String);
    let pointer = '';
    /** @type {ReturnType<typeof tree>|ReturnType<typeof table>} */
    let view;

    /** @type {Select} */
    function select(keys, v) {
      path = keys;
      selected = v;
      pointer = keys.map(k => '/' + k.replace(/~/g, '~0').replace(/\//g, '~1')).join('');
      const label = el('b');
      label.textContent = pointer || name;
      label.className = 'dv-code';
      current.replaceChildren(label, token(v, false, layout.narrow));
    }

    async function send(asPath = false) {
      try {
        const text = asPath ? pointer : JSON.stringify(selected, null, 2);
        if (copy) await copy(text);
        else await navigator.clipboard.writeText(text);
        status.textContent = asPath ? 'Path copied' : 'Value copied';
      } catch {
        status.textContent = 'Copy failed';
      }
    }

    function factsForTable() {
      facts.replaceChildren();
      if (!s.path.length || !branch(value)) return;
      for (const k of Object.keys(value)) {
        if (s.path[0] === k) continue;
        const fact = el('span');
        fact.append(k + ' ', token(value[k], false, layout.narrow));
        facts.append(fact);
      }
    }

    const asTable = button('Table', () => show('table'));
    asTable.title = s.reason;
    const asTree = button('Tree', () => show('tree'));
    const fold = button('Fold all', () => 'fold' in view && view.fold());
    const unfold = button('Unfold all', () => 'fold' in view && view.fold(true));
    const group = el('div', 'dv-modes');
    group.append(asTable, asTree);
    asTable.disabled = !hasKids(value);
    tools.append(group, button('Copy value', () => send()), button('Copy path', () => send(true)));
    if (open) tools.append(button('Open', () => open(path.slice(), selected)));
    line.append(input, fold, unfold, status);
    bar.append(tools, facts, line, current);
    root.append(bar, pane, probe);
    box.append(root);

    function measure() {
      const width = parseFloat(getComputedStyle(root).width) || root.clientWidth;
      const font = parseFloat(getComputedStyle(probe).fontSize);
      if (width === layout.width && font === layout.font) return;
      const reflow = layout.narrow || width < 700;
      layout.width = width;
      layout.font = font;
      layout.narrow = width < 700;
      root.classList.toggle('dv-narrow', layout.narrow);
      if (layout.narrow) pane.scrollLeft = 0;
      if (view && reflow) {
        if ('escape' in view) factsForTable();
        view.resize();
        select(path, selected);
      }
    }
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(probe);
    measure();

    /** @param {'table'|'tree'} mode */
    function show(mode) {
      view?.close();
      const grid = mode === 'table' && !asTable.disabled;
      pane.replaceChildren();
      pane.scrollTop = 0;
      pane.scrollLeft = 0;
      input.value = '';
      facts.replaceChildren();
      status.textContent = '';
      asTable.setAttribute('aria-pressed', String(grid));
      asTree.setAttribute('aria-pressed', String(!grid));
      fold.hidden = grid || !hasKids(value);
      unfold.hidden = fold.hidden;
      if (grid) {
        factsForTable();
        const count = s.count || sizeOf(rowsIn(value, s));
        status.textContent = (s.path.length ? s.path[0] + ' · ' : '') + count + ' rows';
        view = table(pane, value, s, name, h, path, select, layout, line);
      } else {
        view = tree(pane, value, name, h, [], path, select, layout);
      }
    }

    /** @param {string} text */
    function find(text) {
      input.value = text;
      const n = view.find(text.trim());
      status.textContent = n ? n + (n === 1 ? ' row' : ' rows') : 'No matches';
      return n;
    }
    input.oninput = () => find(input.value);
    root.onkeydown = e => {
      if (e.key === 'Escape') {
        const closed = 'escape' in view && view.escape();
        if (!closed) {
          if (!input.value) return;
          find('');
          input.focus();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        input.focus();
        input.select();
      } else return;
      e.stopPropagation();
      e.preventDefault();
    };
    const inRows = s.path.every((k, i) => !path.length || k === path[i]);
    const simple = path.length <= s.path.length + 2;
    show(s.kind === 'table' && inRows && simple ? 'table' : 'tree');
    return {
      show,
      find,
      close() {
        observer.disconnect();
        view.close();
        root.remove();
      }
    };
  }

  export { average, codeLike, heights, lines, mount, shape };
