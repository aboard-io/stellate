// @ts-check
// Read parsed JSON in a locked Atlas view. Only mount needs a page. MIT
(function (root) {
  'use strict';

  /** @typedef {'text'|'number'|'yes/no'|'color'|'list'|'object'|'mixed'} Kind */
  /** @typedef {{key:string, type:Kind, share:number, numeric:boolean, long:boolean}} Column */
  /**
   * @typedef {{kind:'table'|'tree'|'value', reason:string, columns:Column[], path:string[],
   *   keyed:boolean, count:number}} Shape
   * @typedef {{value:any, name?:string, at?:(string|number)[], u?:number, ground?:string,
   *   open?:(keys:string[], value:any)=>void, copy?:(text:string)=>unknown}} Options
   */

  const color = /^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i;
  const identity = /^(name|label|title|id|key|slug)$/i;
  const branch = (/** @type {any} */ v) => v !== null && typeof v === 'object';
  const record = (/** @type {any} */ v) => branch(v) && !Array.isArray(v);

  /** @param {any} v @returns {Kind} */
  function type(v) {
    if (v === null) return 'mixed';
    if (typeof v === 'number') return 'number';
    if (typeof v === 'boolean') return 'yes/no';
    if (typeof v === 'string') return color.test(v) ? 'color' : 'text';
    return Array.isArray(v) ? 'list' : 'object';
  }

  /** @param {Column} c */
  function rank(c) {
    if (c.long || c.type === 'list' || c.type === 'object') return 3;
    if (/^(name|label|title)$/i.test(c.key)) return 0;
    return identity.test(c.key) ? 1 : 2;
  }

  // Inspect every row, including the tail. A sample can miss an optional column.
  /** @param {any} v @returns {Shape|null} */
  function tableShape(v) {
    const keyed = !Array.isArray(v);
    const rows = keyed ? Object.values(v) : v;
    const count = rows.length;
    if (count < 2) return null;
    const tuples = !keyed && Array.isArray(rows[0]);
    const width = tuples ? rows[0].length : 0;
    if (tuples && !width) return null;

    /** @type {Map<string,Column>} */
    const fields = new Map();
    let cells = 0;
    for (const row of rows) {
      if (tuples ? !Array.isArray(row) || row.length !== width : !record(row)) return null;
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

  /** @param {any} value @returns {Shape} */
  function shape(value) {
    const empty = { columns: [], path: [], keyed: false, count: 0 };
    if (!branch(value)) return { ...empty, kind: 'value', reason: 'One plain value' };
    const direct = tableShape(value);
    if (direct) return direct;
    if (record(value)) {
      const keys = Object.keys(value);
      let found = null;
      let other = 0;
      if (keys.length <= 12) {
        for (const k of keys) {
          if (!branch(value[k])) continue;
          const inner = tableShape(value[k]);
          if (!inner) {
            other += Array.isArray(value[k]) ? value[k].length : Object.keys(value[k]).length;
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

  /** @param {any} v */
  function preview(v) {
    if (!branch(v)) return JSON.stringify(v);
    const list = Array.isArray(v);
    const keys = list ? [] : Object.keys(v);
    const n = list ? v.length : keys.length;
    if (!n) return list ? '[]' : '{}';
    const names = list ? v.slice(0, 3).map((/** @type {any} */ x) => {
      if (!branch(x)) return String(x);
      const title = x.name ?? x.title ?? x.id;
      if (title != null && !branch(title)) return String(title);
      return Array.isArray(x) ? '[…]' : '{…}';
    }) : keys.slice(0, 3);
    const unit = list ? 'item' : 'field';
    return n + ' ' + unit + (n === 1 ? '' : 's') + ': ' + names.join(', ') + (n > 3 ? '…' : '');
  }

  // Words in a table need no quote marks, unless they could be taken for something else ("12", "true", nothing)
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

  /** @param {any} v @param {boolean} [cell] */
  function token(v, cell) {
    const text = el('span', 'dv-token');
    text.dataset.type = v === null ? 'null' : type(v);
    text.textContent = cell && typeof v === 'string' ? plain(v) : preview(v);
    if (text.dataset.type === 'color') {
      const chip = el('i');
      chip.style.backgroundColor = v;
      text.prepend(chip);
    }
    return text;
  }

  // Two blank spacers keep the native scrollbar and sticky headings. Reuse overlapping
  // rows, in DOM order, so a scroll of one row does not disturb focus or text selection.
  /**
   * @param {HTMLElement} pane @param {HTMLElement} body @param {number} h
   * @param {(index:number)=>HTMLElement} make @param {number} [columns]
   */
  function windowRows(pane, body, h, make, columns = 0) {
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
    let after = -1;
    let extra = 0;
    let dead = false;

    /** @param {number} index */
    const offset = index => index * h + (index > after ? extra : 0);
    /** @param {number} y */
    function indexAt(y) {
      const end = (after + 1) * h;
      if (y < end) return Math.floor(y / h);
      if (y < end + extra) return after;
      return Math.floor((y - extra) / h);
    }

    function paint() {
      if (dead) return;
      const y = pane.scrollTop;
      const a = Math.max(0, indexAt(y) - 4);
      const b = Math.min(count, indexAt(y + pane.clientHeight) + 6);
      for (const [i, node] of here) {
        if (i >= a && i < b) continue;
        // Keep Escape and the next arrow inside the lock as focus scrolls away.
        if (node.contains(document.activeElement)) pane.focus({ preventScroll: true });
        node.remove();
        here.delete(i);
      }
      above.style.height = offset(a) + 'px';
      below.style.height = (offset(count) - offset(b)) + 'px';
      /** @type {HTMLElement} */
      let before = bottom;
      for (let i = b - 1; i >= a; i--) {
        let node = here.get(i);
        if (!node) {
          node = make(i);
          here.set(i, node);
          body.insertBefore(node, before);
        }
        before = node;
      }
      const stop = columns ? 'td button[tabindex="0"]' : '[role=treeitem][tabindex="0"]';
      pane.tabIndex = body.querySelector(stop) ? -1 : 0;
    }
    const resize = new ResizeObserver(paint);
    resize.observe(pane);
    pane.addEventListener('scroll', paint);

    /** @param {number} i */
    function reveal(i) {
      const y = offset(i);
      const room = pane.clientHeight - (columns ? h : 0);
      if (y < pane.scrollTop || y + h > pane.scrollTop + room) {
        pane.scrollTop = Math.max(0, y - Math.min(2 * h, room - h));
      }
      paint();
      return here.get(i);
    }

    return {
      reveal,
      first: () => Math.min(count - 1, indexAt(pane.scrollTop + h - 1)),
      /** @param {number} n */
      reset(n, expanded = -1, height = 0) {
        count = n;
        after = expanded;
        extra = height;
        for (const node of here.values()) node.remove();
        here.clear();
        above.style.height = '0px';
        below.style.height = offset(n) + 'px';
        paint();
      },
      close() {
        dead = true;
        resize.disconnect();
        pane.removeEventListener('scroll', paint);
        pane.onkeydown = null;
        pane.removeAttribute('tabindex');
      }
    };
  }

  /**
   * @typedef {{v:any, key:string, parent:number, level:number, pos:number, size:number}} Entry
   * @typedef {(path:string[], v:any)=>void} Select
   * @param {HTMLElement} pane @param {any} value @param {string} name @param {number} h
   * @param {string[]} base @param {string[]} at @param {Select} select
   */
  function tree(pane, value, name, h, base, at, select) {
    pane.setAttribute('role', 'tree');
    pane.setAttribute('aria-label', name);
    const body = el('div');
    pane.append(body);
    /** @type {Entry[]} */
    const rows = [];
    const expanded = new Set([value]);
    let active = 0;
    /** @type {Map<any, Set<string>>} */
    const matches = new Map();
    let prefix = '';
    let lastKey = 0;

    /** @param {number} i */
    function path(i) {
      const keys = [];
      for (; i > 0; i = rows[i].parent) keys.push(rows[i].key);
      return base.concat(keys.reverse());
    }

    /** @param {number} i */
    function make(i) {
      const { v, key, level, pos, size } = rows[i];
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
      row.append(arrow, label, token(v));
      row.onclick = () => {
        move(i);
        if (hasKids(v)) toggle(i);
      };
      row.onkeydown = e => keys(e, i);
      return row;
    }
    const view = windowRows(pane, body, h, make);

    /** @param {number} i */
    function move(i, focus = true) {
      if (i < 0 || i >= rows.length) return;
      const old = body.querySelector('[aria-selected=true]');
      if (old) {
        old.setAttribute('aria-selected', 'false');
        old.setAttribute('tabindex', '-1');
      }
      active = i;
      select(path(i), rows[i].v);
      const row = view.reveal(i);
      if (row) {
        pane.tabIndex = -1;
        row.tabIndex = 0;
        row.setAttribute('aria-selected', 'true');
        if (focus) row.focus({ preventScroll: true });
      }
    }

    // Keep the matching paths separate from expansion. Folding a search result
    // must not change which siblings a row index refers to.
    /** @param {any} v @param {string} query */
    function filter(v, query) {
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
      const { v, level } = rows[i];
      if (!branch(v) || (!all && !expanded.has(v))) return;
      if (all) expanded.add(v);
      const list = Array.isArray(v);
      const names = list ? [] : Object.keys(v);
      const size = list ? v.length : names.length;
      const keep = matches.get(v);
      for (let j = 0; j < size; j++) {
        const key = list ? String(j) : names[j];
        if (keep && !keep.has(key)) continue;
        const item = v[key];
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
      const v = rows[i].v;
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
      const { v, parent } = rows[i];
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
          if (!rows[next].key.toLowerCase().startsWith(prefix)) continue;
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
      find(text = '') {
        matches.clear();
        if (text && branch(value)) filter(value, text.toLowerCase());
        if (!branch(value)) return Number(preview(value).toLowerCase().includes(text.toLowerCase()));
        build();
        active = rows.length > 1 && text ? 1 : 0;
        view.reset(rows.length);
        move(active, false);
        return rows.length - 1;
      }
    };
  }

  /** @param {any} v */
  function hasKids(v) {
    if (!branch(v)) return false;
    if (Array.isArray(v)) return v.length > 0;
    for (const k in v) if (Object.hasOwn(v, k)) return true;
    return false;
  }

  /**
   * @param {HTMLElement} pane @param {any} value @param {Shape} s @param {string} name
   * @param {number} h @param {string[]} at @param {Select} select
   */
  function table(pane, value, s, name, h, at, select) {
    const rows = s.path.length ? value[s.path[0]] : value;
    const names = Array.isArray(rows) ? null : Object.keys(rows);
    const count = names ? names.length : rows.length;
    const key = (/** @type {number} */ i) => names ? names[i] : String(i);
    const fields = s.columns.map(c => c.key);
    const labels = fields.map(k => k || '""');
    if (!fields.length) labels.push('Value');
    if (names || !fields.length) labels.unshift(names ? 'Key' : '#');
    const n = labels.length;
    const table = el('table');
    pane.append(table);
    table.createCaption().textContent = [name, ...s.path].join(' / ');
    const head = table.createTHead().insertRow();
    const widths = labels.map((k, j) => {
      const c = s.columns[j - Number(!!names)];
      if (!j) return 9;
      if (c?.long || !c) return 18;
      return Math.min(18, Math.max(k.length * 0.65 + 3, c.numeric || c.type === 'yes/no' ? 7 : 11));
    });
    table.style.width = 'max(100%, ' + widths.reduce((a, b) => a + b) + 'em)';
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
    const ordinal = (/** @type {number} */ i) => order ? order[i] : i;

    /** @param {number} i @param {number} j */
    function cell(i, j) {
      const k = key(i);
      const v = rows[k];
      if (!j && (names || !fields.length)) return names ? k : i;
      if (!fields.length) return v;
      const f = fields[j - Number(!!names)];
      return Object.hasOwn(v, f) ? v[f] : undefined;
    }

    /** @param {number} i @param {number} j */
    function path(i, j) {
      const result = s.path.concat(key(ordinal(i)));
      const field = fields[j - Number(!!names)];
      if (field !== undefined) result.push(field);
      return result;
    }

    /** @param {number} i @param {number} j */
    function mark(i, j, focus = true) {
      const v = cell(ordinal(i), j);
      if (v === undefined) return;
      const old = table.querySelector('td [aria-current]');
      if (old) {
        old.removeAttribute('aria-current');
        old.setAttribute('tabindex', '-1');
      }
      active = i;
      column = j;
      select(path(i, j), !j && (names || !fields.length) ? rows[key(ordinal(i))] : v);
      const b = view.reveal(i)?.querySelectorAll('td')[j].querySelector('button');
      if (b) {
        b.setAttribute('aria-current', 'true');
        pane.tabIndex = -1;
        b.tabIndex = 0;
        if (focus) {
          b.focus({ preventScroll: true });
          const td = b.parentElement;
          if (j && td) {
            const left = td.offsetLeft - pane.scrollLeft;
            const edge = head.cells[0].offsetWidth;
            if (left < edge) pane.scrollLeft += left - edge;
            else if (left + td.offsetWidth > pane.clientWidth) {
              pane.scrollLeft += left + td.offsetWidth - pane.clientWidth;
            }
          }
        }
      }
    }

    function reset() {
      const size = order ? order.length : count;
      table.setAttribute('aria-rowcount', String(size + 1));
      view.reset(size, detail, height);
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
      if (!hasKids(v)) return mark(i, j);
      const opening = i !== detail || j !== sub;
      collapse();
      if (opening) {
        detail = i;
        sub = j;
        height = h * Math.min(6, 1 + (Array.isArray(v) ? v.length : Object.keys(v).length));
        detailBox = el('div', 'dv-pane dv-inside');
        detailBox.style.height = height + 'px';
      }
      reset();
      mark(i, j);
      if (opening) {
        const base = path(i, j);
        nested = tree(detailBox, v, labels[j], h, base, base, select);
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
        const end = e.key === 'End';
        i = end ? last : 0;
        j = 0;
        while (j < n && cell(ordinal(i), j) === undefined) j++;
        if (j < n) mark(i, j);
      } else if (dx || dy) {
        for (i += dy, j += dx; i >= 0 && i <= last && j >= 0 && j < n; i += dy, j += dx) {
          if (cell(ordinal(i), j) === undefined) continue;
          mark(i, j);
          break;
        }
      } else return;
      e.preventDefault();
    }

    /** @param {number} i */
    function make(i) {
      const group = el('tbody');
      const tr = group.insertRow();
      tr.setAttribute('aria-rowindex', String(i + 2));
      for (let j = 0; j < n; j++) {
        const td = tr.insertCell();
        const v = cell(ordinal(i), j);
        if (v === undefined) {
          td.textContent = '—';
          td.className = 'dv-missing';
          continue;
        }
        const b = button('', () => choose(i, j));
        const selected = i === active && j === column;
        b.tabIndex = selected ? 0 : -1;
        if (selected) b.setAttribute('aria-current', 'true');
        if (hasKids(v)) {
          const on = i === detail && j === sub;
          b.setAttribute('aria-expanded', String(on));
          b.append(on ? '▾ ' : '▸ ');
        }
        if (typeof v === 'number') b.className = 'dv-number';
        b.append(token(v, true));
        b.onkeydown = e => arrows(e, i, j);
        td.append(b);
      }
      if (i === detail) {
        const td = group.insertRow().insertCell();
        td.colSpan = n;
        td.append(detailBox);
      }
      return group;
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
      for (let j = 0; j < n; j++) {
        if (cell(ordinal(i), j) !== undefined) return mark(i, j, focus);
      }
    }

    labels.forEach((label, j) => {
      const th = el('th');
      th.scope = 'col';
      th.style.width = j ? widths[j] + 'em' : 'min(9em, 38cqw)';
      th.setAttribute('aria-sort', 'none');
      const b = button(label, () => {
        if (sort !== j) direction = 0;
        sort = j;
        direction = direction === 1 ? -1 : direction === -1 ? 0 : 1;
        for (const cell of Array.from(head.cells)) cell.setAttribute('aria-sort', 'none');
        if (direction) th.setAttribute('aria-sort', direction > 0 ? 'ascending' : 'descending');
        reorder();
      });
      b.title = 'Sort by ' + label;
      th.append(b);
      head.append(th);
    });
    const view = windowRows(pane, table, h, make, n);
    pane.onkeydown = e => {
      if (e.target !== pane) return;
      const i = view.first();
      if (i < 0) return;
      if (e.key.startsWith('Arrow')) first(i, true);
      arrows(e, i, column);
    };
    reset();
    const [k, field] = at.slice(s.path.length);
    const i = names ? names.indexOf(k) : Number(k);
    if (k !== undefined && i >= 0 && i < count && key(i) === k) {
      const j = fields.indexOf(field);
      if (j >= 0 && cell(i, j + Number(!!names)) !== undefined) mark(i, j + Number(!!names));
      else {
        first(i, true);
        select(s.path.concat(k), rows[k]);
      }
    } else if (count) {
      first(0, true);
      if (s.path.length && at.length === s.path.length) select(s.path, rows);
    }
    return {
      close() {
        collapse();
        view.close();
      },
      escape() {
        if (detail < 0) return false;
        const i = detail;
        collapse();
        reset();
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
    root.dataset.ground = ground;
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
      current.replaceChildren(label, token(v));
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
    root.append(bar, pane);
    box.append(root);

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
      if (grid && s.path.length) {
        for (const k of Object.keys(value)) {
          if (s.path[0] === k) continue;
          const fact = el('span');
          fact.append(k + ' ', token(value[k]));
          facts.append(fact);
        }
      }
      if (grid) {
        const rows = s.path.length ? value[s.path[0]] : value;
        const count = s.count || (Array.isArray(rows) ? rows.length : Object.keys(rows).length);
        status.textContent = (s.path.length ? s.path[0] + ' · ' : '') + count + ' rows';
        view = table(pane, value, s, name, h, path, select);
      } else {
        view = tree(pane, value, name, h, [], path, select);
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
        view.close();
        root.remove();
      }
    };
  }

  const api = { shape, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  /** @type {any} */ (root).S88AtlasData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
