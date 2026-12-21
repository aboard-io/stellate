// The picker: a searched, grouped list with favourites.

import { clamp } from './base.js';
import { dispatchAction } from './actions.js';

const LS_PICKER_FAVS = 's88.picker.favs.v1';
export let activePicker = null; // { rootEl, close }

function loadPickerFavs() {
  try {
    const raw = localStorage.getItem(LS_PICKER_FAVS);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) { return {}; }
}

function savePickerFavs(map) {
  try { localStorage.setItem(LS_PICKER_FAVS, JSON.stringify(map)); } catch (e) {}
}

function pickerCatIcon(cat) {
  const c = String(cat || '').toLowerCase();
  if (c.includes('fav')) return '★';
  if (c.includes('time') || c.includes('rhythm')) return '⏱';
  if (c.includes('pitch') || c.includes('harm') || c.includes('scale') || c.includes('key')) return '🎵';
  if (c.includes('chop') || c.includes('slice') || c.includes('gate')) return '✂';
  if (c.includes('order') || c.includes('seq')) return '⇄';
  if (c.includes('shape') || c.includes('dyn') || c.includes('expr')) return '✦';
  if (c.includes('filter')) return '🎛';
  if (c.includes('mix') || c.includes('send') || c.includes('fx')) return '⚡';
  if (c.includes('tone') || c.includes('eq')) return '🎚';
  if (c.includes('drum') || c.includes('kit') || c.includes('perc')) return '🥁';
  if (c.includes('bass')) return '🎸';
  if (c.includes('lead') || c.includes('synth')) return '⚡';
  if (c.includes('pad') || c.includes('atm') || c.includes('string')) return '🌊';
  if (c.includes('piano') || c.includes('key') || c.includes('organ')) return '🎹';
  if (c.includes('brass') || c.includes('wind') || c.includes('reed')) return '🎺';
  if (c.includes('vox') || c.includes('voice')) return '🎤';
  return '◆';
}

export function closeStellatePicker() {
  if (!activePicker) return;
  const cur = activePicker;
  activePicker = null;
  if (cur.rootEl && cur.rootEl.parentNode) cur.rootEl.parentNode.removeChild(cur.rootEl);
}

function normalizePickerItems(spec) {
  const raw = Array.isArray(spec.opts) ? spec.opts : [];
  const actDo = (spec.act && spec.act.do) || 'generic';
  const out = [];
  for (const o of raw) {
    if (!o) continue;
    const v = String(o.v != null ? o.v : '');
    let label = String(o.label != null ? o.label : v);
    if (v === '' && (/^[+]|^load\b/i.test(label.trim()) || label.includes('…'))) continue;
    let cat = o.cat ? String(o.cat) : '';
    let sub = o.sub ? String(o.sub) : '';
    let icon = o.icon ? String(o.icon) : '';
    // Parse "CAT: Title" prefixes cleanly into hierarchy categories
    const colon = label.indexOf(': ');
    if (!cat && colon > 0 && colon <= 14 && label.slice(0, colon) === label.slice(0, colon).toUpperCase()) {
      cat = label.slice(0, colon).charAt(0) + label.slice(1, colon).toLowerCase();
      label = label.slice(colon + 2);
    }
    // Parse "Name [Category]" suffix
    const br = !cat ? label.match(/^(.+?)\s+\[([^\]]+)\]$/) : null;
    if (br) {
      label = br[1];
      cat = br[2];
    }
    if (!cat) {
      if (actDo === 'modulate_scale' || actDo === 'pro_set_scale') {
        const up = label.toUpperCase();
        if (up.includes('MAJOR') || up.includes('LYDIAN') || up.includes('MIXOLYDIAN') || up.includes('IONIAN')) cat = 'Major / Bright';
        else if (up.includes('MINOR') || up.includes('DORIAN') || up.includes('PHRYGIAN') || up.includes('AEOLIAN') || up.includes('LOCRIAN')) cat = 'Minor / Dark';
        else if (up.includes('PENTA') || up.includes('BLUES')) cat = 'Penta / Blues';
        else cat = 'Exotic / Modal';
      } else if (actDo === 'mix_ins_type' || actDo === 'mix_fx_type') {
        const up = label.toUpperCase();
        if (up.includes('REV') || up.includes('ROOM') || up.includes('HALL') || up.includes('PLATE') || up.includes('SPRING') || up.includes('SHIM')) cat = 'Reverb';
        else if (up.includes('DEL') || up.includes('ECHO') || up.includes('TAPE') || up.includes('PING') || up.includes('DUB')) cat = 'Delay';
        else if (up.includes('CHOR') || up.includes('FLANG') || up.includes('PHAS') || up.includes('TREM') || up.includes('VIB')) cat = 'Modulation';
        else if (up.includes('COMP') || up.includes('LIM') || up.includes('EQ') || up.includes('FILT') || up.includes('GATE')) cat = 'Dynamics / EQ';
        else cat = 'Drive / FX';
      } else if (actDo === 'set_section_trans') {
        cat = 'Transitions';
      }
    }
    if (!icon) icon = pickerCatIcon(cat || label);
    out.push({ v, label, cat, icon, sub });
  }
  return out;
}

function openStellatePicker(ev, triggerEl, spec) {
  closeStellatePicker();
  if (!spec || !spec.act) return;
  const items = normalizePickerItems(spec);
  if (!items.length) return;
  const actDo = spec.act.do || 'pick';
  const ns = actDo.replace(/_sel$/, '');
  const cats = [];
  for (const it of items) {
    if (it.cat && !cats.includes(it.cat)) cats.push(it.cat);
  }
  const isBrowser = items.length > 9 || cats.length > 1;
  const favMap = loadPickerFavs();
  const favSet = new Set(Array.isArray(favMap[ns]) ? favMap[ns] : []);

  const root = document.createElement('div');
  root.id = 's88-picker-root';
  root.className = 's88-picker-root';

  const backdrop = document.createElement('div');
  backdrop.className = 's88-picker-backdrop';
  backdrop.addEventListener('mousedown', e => { e.stopPropagation(); closeStellatePicker(); });
  root.appendChild(backdrop);

  const panel = document.createElement('section');
  panel.className = 's88-picker ' + (isBrowser ? 'browser' : 'compact');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', spec.title || 'Select option');
  panel.addEventListener('mousedown', e => e.stopPropagation());
  panel.addEventListener('click', e => e.stopPropagation());

  const choose = item => {
    closeStellatePicker();
    const fakeEl = {
      value: String(item.v),
      closest: sel => (triggerEl && triggerEl.closest ? triggerEl.closest(sel) : null),
    };
    dispatchAction(spec.act, { stopPropagation() {}, preventDefault() {}, target: fakeEl }, fakeEl);
  };

  if (!isBrowser) {
    // Sleek, simple compact option sheet directly under the mouse
    if (spec.title) {
      const hdr = document.createElement('div');
      hdr.className = 'pk-compact-head';
      hdr.textContent = spec.title;
      panel.appendChild(hdr);
    }
    const row = document.createElement('div');
    row.className = 'pk-compact-grid';
    for (const it of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pk-compact-item' + (String(it.v) === String(spec.cur) ? ' active' : '');
      btn.setAttribute('data-pick-opt', String(it.v));
      const ico = document.createElement('span');
      ico.className = 'pk-item-ico';
      ico.textContent = it.icon;
      const lbl = document.createElement('span');
      lbl.className = 'pk-item-lbl';
      lbl.textContent = it.label;
      btn.appendChild(ico);
      btn.appendChild(lbl);
      if (it.sub) {
        const sb = document.createElement('span');
        sb.className = 'pk-item-sub';
        sb.textContent = it.sub;
        btn.appendChild(sb);
      }
      btn.addEventListener('click', () => choose(it));
      row.appendChild(btn);
    }
    panel.appendChild(row);
  } else {
    // Rich horizontal scrollable hierarchical browser with search + favorites
    let activeCat = 'ALL';
    let query = '';

    const top = document.createElement('div');
    top.className = 'pk-head';
    const titleEl = document.createElement('span');
    titleEl.className = 'pk-title';
    titleEl.textContent = spec.title || 'Browse';
    const countEl = document.createElement('span');
    countEl.className = 'pk-count';
    const searchEl = document.createElement('input');
    searchEl.type = 'search';
    searchEl.className = 'pk-search';
    searchEl.placeholder = 'Search…';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn xs';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeStellatePicker);
    top.appendChild(titleEl);
    top.appendChild(countEl);
    top.appendChild(searchEl);
    top.appendChild(closeBtn);
    panel.appendChild(top);

    const tabBar = document.createElement('div');
    tabBar.className = 'pk-tabs';
    panel.appendChild(tabBar);

    const scroller = document.createElement('div');
    scroller.className = 'pk-hscroll';
    scroller.addEventListener('wheel', we => {
      if (Math.abs(we.deltaY) > Math.abs(we.deltaX)) {
        we.preventDefault();
        scroller.scrollLeft += we.deltaY;
      }
    }, { passive: false });
    panel.appendChild(scroller);

    const renderTabs = () => {
      tabBar.innerHTML = '';
      const defs = [
        { id: 'FAVS', label: 'Favorites (' + favSet.size + ')', icon: '★' },
        { id: 'ALL', label: 'All (' + items.length + ')', icon: '◈' },
      ];
      for (const c of cats) defs.push({ id: c, label: c, icon: pickerCatIcon(c) });
      for (const d of defs) {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = 'pk-tab' + (activeCat === d.id ? ' active' : '') + (d.id === 'FAVS' ? ' fav-tab' : '');
        tb.setAttribute('data-pk-cat', d.id);
        tb.textContent = d.icon + ' ' + d.label;
        tb.addEventListener('click', () => {
          activeCat = d.id;
          renderTabs();
          renderCards();
        });
        tabBar.appendChild(tb);
      }
    };

    const getFiltered = () => {
      const q = query.trim().toLowerCase();
      return items.filter(it => {
        if (activeCat === 'FAVS' && !favSet.has(it.v)) return false;
        if (activeCat !== 'ALL' && activeCat !== 'FAVS' && it.cat !== activeCat) return false;
        if (q) {
          const hay = (it.label + ' ' + it.cat + ' ' + it.sub + ' ' + it.v).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    };

    const renderCards = () => {
      const list = getFiltered();
      countEl.textContent = String(list.length);
      scroller.innerHTML = '';
      if (!list.length) {
        const emp = document.createElement('div');
        emp.className = 'pk-empty';
        emp.textContent = activeCat === 'FAVS' ? 'Star ★ any item to pin it to Favorites' : 'No matching options';
        scroller.appendChild(emp);
        return;
      }
      const grid = document.createElement('div');
      grid.className = 'pk-hgrid';
      const rows = list.length <= 6 ? Math.min(2, list.length) : (list.length <= 15 ? 3 : 4);
      grid.style.gridTemplateRows = 'repeat(' + rows + ', minmax(40px, auto))';
      for (const it of list) {
        const card = document.createElement('div');
        card.className = 'pk-card' + (String(it.v) === String(spec.cur) ? ' active' : '');
        card.setAttribute('data-pick-opt', String(it.v));
        card.setAttribute('role', 'button');
        card.tabIndex = 0;

        const ico = document.createElement('span');
        ico.className = 'pk-card-ico';
        ico.textContent = it.icon;

        const txt = document.createElement('div');
        txt.className = 'pk-card-txt';
        const nm = document.createElement('div');
        nm.className = 'pk-card-nm';
        nm.textContent = it.label;
        txt.appendChild(nm);
        if (it.sub || it.cat) {
          const sb = document.createElement('div');
          sb.className = 'pk-card-sub';
          sb.textContent = it.sub || it.cat;
          txt.appendChild(sb);
        }

        const star = document.createElement('button');
        star.type = 'button';
        const isFav = favSet.has(it.v);
        star.className = 'pk-star' + (isFav ? ' on' : '');
        star.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
        star.textContent = isFav ? '★' : '☆';
        star.addEventListener('click', se => {
          se.stopPropagation();
          if (favSet.has(it.v)) favSet.delete(it.v);
          else favSet.add(it.v);
          const allFavs = loadPickerFavs();
          allFavs[ns] = Array.from(favSet);
          savePickerFavs(allFavs);
          renderTabs();
          renderCards();
        });

        card.appendChild(ico);
        card.appendChild(txt);
        card.appendChild(star);
        card.addEventListener('click', () => choose(it));
        card.addEventListener('keydown', ke => {
          if (ke.key === 'Enter' || ke.key === ' ') { ke.preventDefault(); choose(it); }
        });
        grid.appendChild(card);
      }
      scroller.appendChild(grid);
    };

    searchEl.addEventListener('input', () => {
      query = searchEl.value;
      renderCards();
    });
    searchEl.addEventListener('keydown', ke => {
      if (ke.key === 'Escape') { ke.stopPropagation(); closeStellatePicker(); }
      else if (ke.key === 'Enter') {
        const list = getFiltered();
        if (list.length) choose(list[0]);
      }
    });

    renderTabs();
    renderCards();
    setTimeout(() => { try { searchEl.focus(); } catch (e) {} }, 0);
  }

  root.appendChild(panel);
  document.body.appendChild(root);

  // Position cleanly right under the mouse pointer (and strictly above #screen-bottom!)
  const rect = panel.getBoundingClientRect();
  const botEl = document.getElementById('screen-bottom');
  const maxBottom = botEl ? botEl.getBoundingClientRect().top - 8 : window.innerHeight - 44;
  const px = (ev && typeof ev.clientX === 'number' && ev.clientX > 0)
    ? ev.clientX - 16
    : (triggerEl ? triggerEl.getBoundingClientRect().left : 40);
  const py = (ev && typeof ev.clientY === 'number' && ev.clientY > 0)
    ? ev.clientY + 8
    : (triggerEl ? triggerEl.getBoundingClientRect().bottom + 4 : 80);
  const clampedX = clamp(Math.round(px), 10, Math.max(10, window.innerWidth - rect.width - 10));
  let clampedY = Math.round(py);
  if (clampedY + rect.height > maxBottom) {
    clampedY = Math.max(8, Math.round((ev && ev.clientY ? ev.clientY - rect.height - 8 : maxBottom - rect.height)));
  }
  clampedY = clamp(clampedY, 8, Math.max(8, maxBottom - rect.height));
  panel.style.left = clampedX + 'px';
  panel.style.top = clampedY + 'px';

  activePicker = { rootEl: root, close: closeStellatePicker };
}

export function buildGenrePickerOptions(allG, query) {
  const q = String(query || '').trim().toUpperCase();
  const filtered = q
    ? allG.filter(g => [g.name, g.family, g.tradition, g.place, g.mode, g.tag].some(v => v && String(v).toUpperCase().includes(q)))
    : allG.slice();
  filtered.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  return filtered.map(g => ({
    name: g.name,
    label: g.name,
    cat: String(g.tradition || g.family || 'STYLE'),
    sub: `${g.bpm || '?'} BPM${g.place ? ' · ' + g.place : ''}`,
  }));
}

export function attachPicker(el, spec) {
  el._s88PickerSpec = spec;
  el.addEventListener('click', ev => {
    ev.stopPropagation();
    if (el.disabled) return;
    openStellatePicker(ev, el, el._s88PickerSpec);
  });
}
