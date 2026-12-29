// Accessible backing tree and pointer-free action dispatcher for the 3D Room HUD.
// Mirrors active 3D controls (heads-up bar, throw belt, action ring, adjust plates,
// flight case) as real DOM widgets with >= 44 px screen targets, keyboard focus,
// screen-reader names/values, high-contrast outlines, and gamepad-ready actions.
// Defines window.S88HudFocus.
(function (root) {
'use strict';

const MIN_PX = 44;

/**
 * Pure focus-order builder (runs in Node without DOM).
 * Returns an ordered list of focusable descriptors matching the visible HUD.
 */
function order(snapshot) {
  const list = [];
  // 1. Heads-up top line: Menu, Play/Stop, Undo, Out.
  list.push({ id: 'hud:menu', role: 'button', label: 'Menu', action: 'menu' });
  if (!snapshot.barred) list.push(
    { id: 'hud:play', role: 'button', label: snapshot.playing ? 'Stop' : 'Play', action: 'play' },
    { id: 'hud:undo', role: 'button', label: 'Undo', action: 'undo', disabled: !snapshot.canUndo },
    { id: 'hud:out', role: 'button', label: 'Out', action: 'out' },
  );

  // 2. Active flight-case tray (when open, takes primary focus order).
  if (snapshot.tray) {
    const t = snapshot.tray;
    if (t.backBtn) list.push({ id: 'tray:back', role: 'button', label: 'Back', rect: absRect(t, t.backBtn) });
    list.push({ id: 'tray:close', role: 'button', label: 'Close menu', rect: absRect(t, t.closeBtn) });
    for (const tab of t.tabs || []) {
      const tabPrefix = t.kind === 'rooms' ? 'tray:folder:' : t.kind === 'mix' ? 'tray:mixTab:' : 'tray:shelf:';
      list.push({ id: tabPrefix + tab.id, role: 'tab', label: tab.label, pressed: tab.active, rect: absRect(t, tab) });
    }
    for (const c of t.cells || []) {
      list.push({ id: 'tray:cell:' + c.id, role: 'button', label: c.label || c.title || c.name, disabled: c.available === false, rect: absRect(t, c) });
    }
    for (const it of t.controls || []) {
      if (it.type === 'choice') {
        const Choice = root.S88HudChoice;
        const keys = Choice ? Choice.keyRects(it, it.marks) : [];
        const cur = Choice ? Choice.activeIndex(it.marks, it.value) : 0;
        for (const k of keys) {
          list.push({ id: `tray:room:${it.id}:${k.index}`, role: 'radio', group: it.name, label: `${it.name}: ${k.label}`, checked: k.index === cur, rect: absRect(t, k) });
        }
      } else if (it.type === 'switch') {
        list.push({ id: `tray:room:${it.id}`, role: 'switch', label: it.name, checked: it.value > 0, rect: absRect(t, it) });
      } else if (it.type === 'action') {
        list.push({ id: `tray:room:${it.id}`, role: 'button', label: it.name, rect: absRect(t, it) });
      } else {
        list.push({ id: `tray:room:${it.id}`, role: 'slider', label: it.name, value: it.value, valueText: it.shown, min: 0, max: 100, rect: absRect(t, it) });
      }
    }
    for (const st of t.strips || []) {
      list.push({ id: `tray:mix:slide:${st.id}`, role: 'slider', label: `${st.label} level`, value: st.level, valueText: st.shown, min: 0, max: st.slide.max, rect: absRect(t, st.slide) });
      if (st.muteBtn) list.push({ id: `tray:mix:mute:${st.track}`, role: 'button', label: `${st.label} mute`, pressed: st.mute, rect: absRect(t, st.muteBtn) });
      if (st.soloBtn) list.push({ id: `tray:mix:solo:${st.track}`, role: 'button', label: `${st.label} solo`, pressed: st.solo, rect: absRect(t, st.soloBtn) });
    }
    for (const th of t.roomThings || []) {
      if (th.adjustBtn) list.push({ id: `tray:mix:adj:${th.slot}`, role: 'button', label: `${th.label} adjust`, rect: absRect(t, th.adjustBtn) });
      if (th.takeBtn) list.push({ id: `tray:mix:take:${th.slot}`, role: 'button', label: `${th.label} take away`, rect: absRect(t, th.takeBtn) });
    }
    for (const p of t.parts || []) {
      list.push({ id: 'tray:part:' + p.index, role: 'button', label: p.label, pressed: p.active, rect: absRect(t, p) });
    }
    for (const b of t.actions || []) {
      list.push({ id: 'tray:act:' + b.id, role: 'button', label: b.label, rect: absRect(t, b) });
    }
    for (const c of t.cameras || []) {
      list.push({ id: 'tray:cam:look:' + c.slot, role: 'button', label: `${c.label} look`, rect: absRect(t, c.lookBtn) });
      list.push({ id: 'tray:cam:adj:' + c.slot, role: 'button', label: `${c.label} adjust`, rect: absRect(t, c.adjustBtn) });
    }
    if (t.pager) {
      if (!t.pager.prev.disabled) list.push({ id: 'tray:prev', role: 'button', label: 'Previous page', rect: absRect(t, t.pager.prev) });
      if (!t.pager.next.disabled) list.push({ id: 'tray:next', role: 'button', label: 'Next page', rect: absRect(t, t.pager.next) });
    }
  }

  // 3. Active Adjust plates (in front-to-back order).
  for (const p of snapshot.plates || []) {
    for (const b of p.layout.headButtons) {
      list.push({ id: `plate:${p.slot}:head:${b.id}`, role: 'button', label: `${p.spec.title} ${b.label}`, rect: absRect(p.frame, b) });
    }
    for (const tab of p.layout.tabs || []) {
      list.push({ id: `plate:${p.slot}:tab:${tab.index}`, role: 'tab', label: tab.label, pressed: tab.index === p.layout.page, rect: absRect(p.frame, tab) });
    }
    for (const it of p.layout.items) {
      if (it.type === 'slide') {
        list.push({
          id: `plate:${p.slot}:ctrl:${it.id}`, role: 'slider', label: it.name,
          value: it.value, valueText: it.shown, min: it.min, max: it.max, rect: absRect(p.frame, it),
        });
      } else if (it.type === 'switch') {
        list.push({
          id: `plate:${p.slot}:ctrl:${it.id}`, role: 'switch', label: it.name,
          checked: it.value > 0, rect: absRect(p.frame, it),
        });
      } else if (it.type === 'action') {
        list.push({
          id: `plate:${p.slot}:ctrl:${it.id}`, role: 'button', label: it.name, rect: absRect(p.frame, it),
        });
      } else if (it.type === 'choice') {
        const Choice = root.S88HudChoice;
        const keys = Choice ? Choice.keyRects(it, it.marks) : [];
        const cur = Choice ? Choice.activeIndex(it.marks, it.value) : 0;
        for (const k of keys) {
          list.push({
            id: `plate:${p.slot}:ctrl:${it.id}:${k.index}`, role: 'radio',
            label: `${it.name}: ${k.label}`, checked: k.index === cur, rect: absRect(p.frame, k),
          });
        }
      }
    }
  }

  // 4. Radial action ring tokens around the selected thing.
  for (const tok of snapshot.ring || []) {
    list.push({
      id: 'ring:' + tok.id, role: 'menuitem', label: tok.label,
      rect: { x: tok.x, y: tok.y, w: Math.max(MIN_PX, tok.w), h: Math.max(MIN_PX, tok.h) },
    });
  }

  if (snapshot.cabinets) list.push(...snapshot.cabinets);

  // 5. Carried placement buttons (Set down / Put back on touch & phone).
  for (const b of snapshot.placeButtons || []) {
    list.push({
      id: b.id, role: 'button', label: b.label,
      rect: { x: b.x, y: b.y, w: Math.max(MIN_PX, b.w), h: Math.max(MIN_PX, b.h) },
    });
  }

  return list;
}

// Keep the tab order short. Enter a cabinet, then a strip or the
// centre section. The actual panel objects also drive the pointer hand.
function cabinets(things,active,rect,room) {
  const D = root.S88RoomDesk, hand = root.S88RoomHand;
  if (!D || !hand) return [];
  const out = [];
  for (const t of things) {
    if (t.kind !== 'desk' && t.kind !== 'machine' && t.kind !== 'glitch' && t.kind !== 'looper') continue;
    const keep = D.entryOf(t,room), id = 'face:'+t.slot;
    const p = keep?.insert === t.insert ? keep?.panel : null;
    if (!p) {
      // It may be outside the current frustum. Near will bring it into view.
      out.push({ id,label:t.insert || root.S88Tabletop.kind(t.kind).title,role:'button',rect:rect(t) });
      continue;
    }
    const name = keep.lab ? p.words[0][0]+' '+p.words[1][0] : p.words[0]?.[0];
    out.push({ id,label:name,role:'button',rect:rect(t) });
    if (!active.startsWith(id+':')) continue;
    const groups = p.strips ? [...p.strips.map(s => s.controls),p.controls.filter(q => Math.abs(q.x)<10)] : [p.controls];
    groups.forEach((list,i) => {
      const group = id+':'+i, title = list.find(q => q.strip)?.legend ||
        (p.strips ? root.S88L10n.t('daw-master') : name);
      if (p.strips) out.push({ id:group,label:title,role:'button',rect:rect(t,list[0]),q:list[0] });
      if (active !== group) return;
      for (const [j,q] of list.entries()) {
        const { band,slot,k } = q.args;
        let detail = band || (slot != null ? slot+1 : k != null ? k+1 : '');
        const loop = t.kind==='looper';
        if (loop) detail = q.loop!=null && q.command!=='loop.pick'
          ? root.S88L10n.t('deck-pick',{n:q.loop+1}) : '';
        const value = hand.reading(q);
        out.push({ id:group+':'+j,label:[loop?name:title,q.label,detail].join(' ').trim(),q,
          role:q.round ? 'button' : q.kind === 'switch' ? 'switch' : 'slider',checked:!!value,
          value,valueText:hand.shown(q),min:q.min,max:q.max,rect:rect(t,q) });
      }
    });
  }
  return out;
}

function absRect(frame, r) {
  return {
    x: (frame?.x || 0) + r.x,
    y: (frame?.y || 0) + r.y,
    w: Math.max(MIN_PX, r.w),
    h: Math.max(MIN_PX, r.h),
  };
}

/**
 * Pure Escape-step resolver (also runnable in Node).
 * Goes one step back and NEVER leaves the room by surprise.
 */
function escapeStep(state) {
  if (state.placing) return 'cancel-place';
  if (state.trayOpen && state.traySection) return 'tray-back';
  if (state.trayOpen) return 'tray-close';
  if (state.platesCount > 0) return 'plate-close';
  if (state.ringOpen) return 'ring-close';
  if (state.nearOpen) return 'look-back';
  if (state.selected) return 'deselect';
  return 'none';
}

/**
 * Mount the live DOM mirror for screen readers and keyboard/gamepad navigation.
 * `actions` is a map of logical action handlers kept apart from pointer events.
 */
function mount(container, actions) {
  const doc = container.ownerDocument;
  const el = (tag, attrs = {}, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, String(v));
    }
    for (const kid of kids) if (kid) n.append(kid);
    return n;
  };

  const layer = el('div', { class: 'rh-a11y', 'aria-label': 'Room controls' });
  const live = el('p', { class: 'rh-live', role: 'status', 'aria-live': 'polite' });
  container.append(layer, live);

  let lastSig = '';
  let focusedId = '';

  function announce(text) {
    if (!text) return;
    live.textContent = text;
  }

  /** Sync DOM backing controls to current projected 3D HUD rectangles. */
  const background = new Set();
  function restore() {
    for (const node of background) node.inert = false;
    background.clear();
    if (picture) picture.tabIndex = pictureTab;
    picture = null;
  }
  let picture = null, pictureTab = 0;
  let restoring = false, previous = [], proxies = [], modal = false, opener;
  // Keep focus on the same DOM node during a camera move or a playing lane.
  const position = r => `left:${Math.round(r.x)}px;top:${Math.round(r.y)}px;width:${Math.round(r.w)}px;height:${Math.round(r.h)}px`;
  function sync(snapshot) {
    const items = order(snapshot).filter(it => !it.id.startsWith('hud:'));
    const sig = items.map(it => [
      it.id, it.label, it.valueText, it.value ?? '', it.checked ?? '', it.pressed ?? '', it.disabled || '',
      Math.round(it.rect?.x || 0), Math.round(it.rect?.y || 0),
      Math.round(it.rect?.w || 0), Math.round(it.rect?.h || 0),
    ].join(':')).join('|');
    const opening = !modal && !!snapshot.tray;
    const closing = modal && !snapshot.tray;
    if (opening) opener = doc.activeElement;
    if (snapshot.tray) for (const node of container.children) {
      if (node === layer || node === live || node.inert) continue;
      // The menu is drawn on the canvas and pressed through it: only the
      // keyboard passes it by.
      if (node.classList?.contains('rh-canvas')) {
        if (picture !== node) { picture = node; pictureTab = node.tabIndex; node.tabIndex = -1; }
        continue;
      }
      background.add(node);
      node.inert = true;
    }
    if (closing) restore();
    if (!opening && !closing && sig === lastSig) return;
    lastSig = sig;

    if (!opening && !closing && previous.length === items.length && items.every((it,i) => it.rect &&
        it.id === previous[i].id && it.role === previous[i].role && it.label === previous[i].label &&
        it.min === previous[i].min && it.max === previous[i].max && it.pressed === previous[i].pressed)) {
      for (let i = 0; i < items.length; i++) {
        const it = items[i], was = previous[i], n = proxies[i];
        const style = position(it.rect);
        if (style !== position(was.rect)) n.setAttribute('style',style);
        if (it.role === 'slider' && (it.value !== was.value || it.valueText !== was.valueText)) {
          n.setAttribute('aria-valuenow',String(it.value));
          n.setAttribute('aria-valuetext',it.valueText || String(Math.round(it.value)));
        }
        if (it.checked !== was.checked && (it.role === 'switch' || it.role === 'radio'))
          n.setAttribute('aria-checked',String(!!it.checked));
      }
      previous = items;
      return;
    }
    previous = items.filter(it => it.rect);
    const prevFocus = doc.activeElement?.dataset?.rhId || '';
    modal = !!snapshot.tray;
    layer.setAttribute('role', modal ? 'dialog' : 'group');
    if (modal) layer.setAttribute('aria-modal','true');
    else layer.removeAttribute('aria-modal');
    const nodes = [];
    proxies = [];
    let group, name;
    for (const it of items) {
      const r = it.rect;
      if (!r) continue;
      const attrs = {
        class: 'rh-proxy',
        'data-rh-id': it.id,
        role: it.role,
        tabindex: '0',
        'aria-label': it.label,
        style: position(r),
        onfocus: () => { focusedId = it.id; actions.onFocus?.(it.id,restoring); },
        onblur: () => { if (focusedId === it.id) { focusedId = ''; actions.onFocus?.(''); } },
        onclick: () => actions.activate?.(it.id),
        onkeydown: ev => onKey(ev, it),
      };
      if (it.disabled) attrs['aria-disabled'] = 'true';
      if (it.role === 'slider') {
        attrs['aria-valuemin'] = it.min;
        attrs['aria-valuemax'] = it.max;
        attrs['aria-valuenow'] = it.value;
        attrs['aria-valuetext'] = it.valueText || String(Math.round(it.value));
      } else if (it.role === 'switch' || it.role === 'radio') {
        attrs['aria-checked'] = String(Boolean(it.checked));
      } else if (it.role === 'tab') {
        attrs['aria-selected'] = String(Boolean(it.pressed));
      }
      if (it.role === 'button' && it.pressed != null) attrs['aria-pressed'] = String(it.pressed);
      const proxy = el('button', { type: 'button', ...attrs });
      proxies.push(proxy);
      if (it.group && it.group !== name) {
        group = el('div', { role: 'radiogroup', 'aria-label': it.group });
        nodes.push(group);
      }
      name = it.group;
      if (name) group.append(proxy);
      else nodes.push(proxy);
    }
    layer.replaceChildren(...nodes);
    if (opening) proxies[0]?.focus({ preventScroll:true });
    else if (closing && opener?.focus && opener.isConnected !== false) {
      opener.focus({ preventScroll:true });
      opener = null;
    } else if (prevFocus) {
      const same = layer.querySelector(`[data-rh-id="${prevFocus.replace(/"/g, '\\"')}"]`);
      if (same) { restoring = true; same.focus({ preventScroll:true }); restoring = false; }
      else if (nodes.length) nodes[0].focus({ preventScroll: true });
      else container.querySelector?.('.rh-canvas')?.focus?.({ preventScroll: true });
    }
  }

  function onKey(ev, it) {
    if (modal && ev.key === 'Tab') {
      ev.preventDefault();
      moveFocus(ev.shiftKey ? -1 : 1);
      return;
    }
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      actions.dispatch?.('back');
      return;
    }
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      ev.stopPropagation();
      actions.activate?.(it.id);
      return;
    }
    if (it.role === 'slider') {
      const step = ev.shiftKey ? 1 : 5;
      const delta = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: 15, PageDown: -15 }[ev.key];
      if (delta != null) {
        ev.preventDefault();
        ev.stopPropagation();
        actions.nudge?.(it.id, delta);
        return;
      }
      if (ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        ev.stopPropagation();
        actions.nudge?.(it.id, (ev.key === 'Home' ? -1 : 1) * (it.max ?? 100));
        return;
      }
    }
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
      ev.preventDefault();
      moveFocus(1);
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      moveFocus(-1);
    }
  }

  function moveFocus(delta) {
    const all = [...layer.querySelectorAll('.rh-proxy')];
    if (!all.length) return;
    const i = all.indexOf(doc.activeElement);
    const next = all[(i + delta + all.length) % all.length];
    next?.focus({ preventScroll: true });
  }

  function off() {
    restore();
    layer.remove();
    live.remove();
  }

  return { sync, announce, moveFocus, off, focused: () => focusedId };
}

root.S88HudFocus = { MIN_PX, order, cabinets, escapeStep, mount };
})(typeof window !== 'undefined' ? window : globalThis);
