// Stellate 88 — SPL App Builder (window.S88SplBuilder)
// Drag-and-drop visual form designer, live interactive runner, property inspector,
// synchronized SPL code editor, 25-kit palette, 10 EffectKit Labs, and LLM co-creation studio.
(function (root) {
  'use strict';

  /**
   * @typedef {import('../../kits/command-kit/index.js').Json} Json
   * @typedef {import('../../kits/spl-kit/builder.js').AppAction} AppAction
   * @typedef {import('../../kits/spl-kit/builder.js').AppBlueprint} AppBlueprint
   * @typedef {import('../../kits/spl-kit/builder.js').AppLayoutNode} AppLayoutNode
   * @typedef {import('../../kits/spl-kit/builder.js').AppRule} AppRule
   * @typedef {import('../../kits/spl-kit/builder.js').SdkPalette} SdkPalette
   * @typedef {import('../types/spl-builder.js').S88SplBuilderInstance} S88SplBuilderInstance
   * @typedef {import('../types/spl-builder.js').S88SplBuilderOptions} S88SplBuilderOptions
   * @typedef {string | number | boolean} LabelVar
   * @typedef {Readonly<Record<string, LabelVar>>} LabelVars
   * @typedef {(key: string, vars?: LabelVars) => string} Translator
   * @typedef {Readonly<Record<string, string | number | boolean | null | undefined | EventListener>>} ElAttrs
   * @typedef {Node | string | number | false | null | undefined} ElChild
   * @typedef {ElChild | ReadonlyArray<ElChild>} ElChildren
   * @typedef {Readonly<Record<string, string | number | undefined>>} SvgAttrs
   * @typedef {Array<string | number>} NodePath
   * @typedef {'design' | 'split' | 'code' | 'run'} BuilderMode
   * @typedef {'controls' | 'layout' | 'instruments' | 'effects' | 'visuals' | 'kits' | 'starters'} PaletteTab
   * @typedef {'props' | 'sound' | 'rules' | 'llm'} InspectorTab
   * @typedef {{
   *   id: string,
   *   label: string,
   *   category: string,
   *   kit: string,
   *   splFn: string,
   *   summary: string,
   *   accent: string,
   *   defaultNode: AppLayoutNode
   * }} PaletteCardItem
   * @typedef {{
   *   kind: 'app',
   *   meta: { id: string, title: string, about: string, shell: 'instrument' | 'daw' | 'minimal', color: string, kits: string[] },
   *   state: Record<string, Json>,
   *   voices: MutableVoice[],
   *   fx: Array<{ kind: 'lab', id: string, lab: string, mix: number, params: Record<string, number> }>,
   *   layout: MutableLayoutNode,
   *   rules: AppRule[],
   *   keys: Array<{ key: string, action: AppAction }>
   * }} MutableBlueprint
   * @typedef {{
   *   kind: 'factory', id: string, name: string, voiceA: string, voiceB: string, blend: number, resonator: string
   * } | {
   *   kind: 'model', id: string, name: string, exciter: string, body: string, radiator: string, touch: number, ring: number
   * } | {
   *   kind: 'rack', id: string, name: string, modules: string[], cables: string[]
   * } | {
   *   kind: 'synth', id: string, name: string, preset: string, cutoff: number, res: number, drive: number
   * }} MutableVoice
   * @typedef {{
   *   kind: string,
   *   id?: string,
   *   key?: string,
   *   label?: string,
   *   title?: string,
   *   value?: Json,
   *   placeholder?: string,
   *   min?: number,
   *   max?: number,
   *   step?: number,
   *   count?: number,
   *   low?: number,
   *   octaves?: number,
   *   x?: string,
   *   y?: string,
   *   cols?: number,
   *   options?: string[],
   *   voiceId?: string,
   *   lab?: string,
   *   clef?: string,
   *   bars?: number,
   *   scene?: string,
   *   mode?: string,
   *   maxSeconds?: number,
   *   prog?: string,
   *   bpm?: number,
   *   formats?: string[],
   *   action?: AppAction,
   *   body?: MutableLayoutNode,
   *   items?: MutableLayoutNode[],
   *   tabs?: Array<{ label: string, body: MutableLayoutNode }>
   * }} MutableLayoutNode
   */

  /**
   * @param {Translator | undefined} customT
   * @returns {Translator}
   */
  function makeT(customT) {
    return (key, vars) => {
      if (typeof customT === 'function') {
        const res = customT(key, vars);
        if (res && res !== key) return res;
      }
      const l10n = Reflect.get(root, 'S88L10n');
      if (typeof l10n === 'object' && l10n !== null) {
        const fn = Reflect.get(l10n, 't');
        if (typeof fn === 'function') {
          const res = Reflect.apply(fn, l10n, [key, vars]);
          if (typeof res === 'string' && res && res !== key) return res;
        }
      }
      return key;
    };
  }

  /**
   * @template T
   * @param {T} v
   * @returns {T}
   */
  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  /**
   * @param {AppBlueprint} v
   * @returns {MutableBlueprint}
   */
  function cloneBlueprint(v) {
    return JSON.parse(JSON.stringify(v));
  }

  /**
   * @param {string} tag
   * @param {ElAttrs | null} attrs
   * @param {...ElChildren} children
   * @returns {HTMLElement}
   */
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') node.className = String(v);
        else if (k === 'style' && typeof v === 'string') node.style.cssText = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'value' && node instanceof HTMLTextAreaElement) node.value = String(v);
        else if (v === true) node.setAttribute(k, '');
        else node.setAttribute(k, String(v));
      }
    }
    for (const entry of children) {
      const list = Array.isArray(entry) ? entry : [entry];
      for (const child of list) {
        if (child === undefined || child === null || child === false) continue;
        node.append(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
      }
    }
    if (node.classList.contains('s88-ab-field')) {
      const label = node.querySelector('label');
      const field = node.querySelector('input, select, textarea');
      if (label && field && !field.hasAttribute('aria-label')) label.append(field);
    }
    if (tag === 'button' && node.title) node.setAttribute('aria-label', node.title);
    if (tag === 'select') node.classList.add('pl-pick');
    if (tag === 'textarea' || (tag === 'input' && !['range', 'color'].includes(String(attrs?.type)))) node.classList.add('pl-in');
    return node;
  }

  /**
   * @param {string} tag
   * @param {SvgAttrs | null} attrs
   * @param {...(Element | string | null | undefined)} children
   * @returns {SVGElement}
   */
  function svgEl(tag, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== undefined && v !== null) node.setAttribute(k, String(v));
      }
    }
    for (const child of children) {
      if (child) node.append(child);
    }
    return node;
  }

  /** @param {string} lab @returns {SVGElement} */
  function makeLabGraphic(lab) {
    const stroke = 'var(--ab-accent)';
    const d = lab === 'VERBLAB'
      ? 'M8 52 Q24 14 48 22 T112 46 T192 54'
      : lab === 'FILTERLAB' || lab === 'FREQLAB'
        ? 'M8 36 L86 36 Q116 10 132 32 T192 56'
        : lab === 'FUZZLAB'
          ? 'M8 34 L28 16 L60 16 L80 50 L118 50 L138 16 L176 16 L192 34'
          : lab === 'DELAYLAB' || lab === 'LOOPLAB'
            ? 'M18 56 L18 14 M54 56 L54 22 M90 56 L90 30 M126 56 L126 38 M162 56 L162 45'
            : 'M8 34 Q32 8 56 34 T104 34 T152 34 T192 34';
    return svgEl('svg', { class: 's88-ab-svg-box', viewBox: '0 0 200 64', role: 'img', 'aria-label': lab },
      svgEl('line', { x1: 0, y1: 32, x2: 200, y2: 32, stroke: 'var(--pl-line)', 'stroke-width': 1 }),
      svgEl('path', { d, fill: 'none', stroke, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
      svgEl('text', { x: 8, y: 14, fill: 'var(--pl-up)', 'font-size': 9, 'font-family': 'ui-monospace, Menlo, monospace' }, lab),
    );
  }

  /** @param {string} clef @param {number} bars @param {Translator} t @returns {SVGElement} */
  function makeScoreGraphic(t, clef, bars) {
    const lines = [14, 22, 30, 38, 46].map(y => svgEl('line', { x1: 8, y1: y, x2: 192, y2: y, stroke: 'var(--pl-line)', 'stroke-width': 1 }));
    const notes = [42, 68, 96, 126, 156].map((x, i) => svgEl('ellipse', { cx: x, cy: 38 - (i % 3) * 8, rx: 4.5, ry: 3.3, fill: 'var(--pl-up)' }));
    return svgEl('svg', { class: 's88-ab-svg-box', viewBox: '0 0 200 64', role: 'img', 'aria-label': t('spl-builder-score', { clef }) },
      ...lines,
      ...notes,
      svgEl('text', { x: 10, y: 11, fill: 'var(--pl-up)', 'font-size': 8, 'font-family': 'ui-monospace, Menlo, monospace' }, t('spl-builder-score-bars', { clef, bars })),
    );
  }

  /** @param {string} keyName @param {Translator} t @returns {SVGElement} */
  function makeFifthsGraphic(t, keyName) {
    const ring = svgEl('circle', { cx: 100, cy: 32, r: 23, fill: 'none', stroke: 'var(--pl-line)', 'stroke-width': 2.5 });
    const dots = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      return svgEl('circle', { cx: 100 + Math.cos(a) * 23, cy: 32 + Math.sin(a) * 23, r: i === 0 ? 4.2 : 2.2, fill: i === 0 ? 'var(--pl-up)' : 'var(--pl-up)' });
    });
    return svgEl('svg', { class: 's88-ab-svg-box', viewBox: '0 0 200 64', role: 'img', 'aria-label': t('spl-builder-circle-of-fifths') },
      ring, ...dots,
      svgEl('text', { x: 100, y: 36, 'text-anchor': 'middle', fill: 'var(--pl-up)', 'font-size': 11, 'font-weight': 700, 'font-family': 'ui-monospace, Menlo, monospace' }, String(keyName || 'C')),
    );
  }

  /** @param {string} scene @param {Translator} t @returns {SVGElement} */
  function makePhysicsGraphic(t, scene) {
    return svgEl('svg', { class: 's88-ab-svg-box', viewBox: '0 0 200 64', role: 'img', 'aria-label': t('spl-builder-physics-stage') },
      svgEl('line', { x1: 12, y1: 52, x2: 188, y2: 52, stroke: 'var(--pl-line)', 'stroke-width': 2 }),
      svgEl('path', { d: 'M32 14 Q62 52 86 24 Q112 52 138 34 Q158 52 174 44', fill: 'none', stroke: 'var(--pl-up)', 'stroke-width': 1.8, 'stroke-dasharray': '3 3' }),
      svgEl('circle', { cx: 86, cy: 24, r: 6, fill: 'var(--pl-up)' }),
      svgEl('text', { x: 10, y: 12, fill: 'var(--pl-up)', 'font-size': 8, 'font-family': 'ui-monospace, Menlo, monospace' }, scene),
    );
  }

  /**
   * Read a nested layout node at a path array like `['items', 0, 'body', 'items', 2]`.
   * @param {MutableLayoutNode} rootNode
   * @param {NodePath} path
   * @returns {MutableLayoutNode | null}
   */
  function getNodeAt(rootNode, path) {
    /** @type {MutableLayoutNode | null} */
    let cur = rootNode;
    for (let i = 0; i < path.length; i++) {
      if (!cur) return null;
      const seg = path[i];
      if (seg === 'body') {
        cur = cur.body || null;
      } else if (seg === 'items') {
        const idx = path[i + 1];
        if (typeof idx !== 'number' || !Array.isArray(cur.items)) return null;
        cur = cur.items[idx] || null;
        i++;
      } else if (seg === 'tabs') {
        const idx = path[i + 1];
        const nextSeg = path[i + 2];
        if (typeof idx !== 'number' || nextSeg !== 'body' || !Array.isArray(cur.tabs)) return null;
        /** @type {{ label: string, body: MutableLayoutNode } | undefined} */
        const tab = cur.tabs[idx];
        cur = tab ? tab.body : null;
        i += 2;
      } else {
        return null;
      }
    }
    return cur;
  }

  /**
   * Return the parent items array for a node path, or null if not an array child.
   * @param {MutableLayoutNode} rootNode
   * @param {NodePath} path
   * @returns {{ list: MutableLayoutNode[], index: number } | null}
   */
  function getParentList(rootNode, path) {
    if (path.length < 2) return null;
    const idx = path[path.length - 1];
    const key = path[path.length - 2];
    if (typeof idx !== 'number' || key !== 'items') return null;
    const parent = getNodeAt(rootNode, path.slice(0, -2));
    if (!parent || !Array.isArray(parent.items)) return null;
    return { list: parent.items, index: idx };
  }

  /** @param {NodePath} path @returns {string} */
  function pathKey(path) {
    return path.join('.');
  }

  /** @param {string} name @param {string} text @param {string} [mime] */
  function downloadFile(name, text, mime) {
    if (root.S88C) return void root.S88C.exec('text.save', { name, text, ...(mime ? { mime } : {}) });
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * @param {HTMLElement} container
   * @param {S88SplBuilderOptions} options
   * @returns {S88SplBuilderInstance}
   */
  function mount(container, options) {
    const opts = options;
    const kit = opts.splKit;
    const t = makeT(opts.t);
    /** @type {SdkPalette} */
    const palette = opts.palette ?? { kits: [], components: [], templates: [], labs: [] };
    // These are state values, preset choices and SPL tokens. Only translate their captions.
    /** @type {Readonly<Record<string, string>>} */
    const captions = {
      treble: 'score-clef-treble', bass: 'score-clef-bass', grand: 'spl-caption-grand',
      instrument: 'mfr-instrument', daw: 'spl-caption-daw', minimal: 'spl-caption-minimal',
      factory: 'spl-builder-instrument-factory', model: 'spl-builder-physical-model',
      rack: 'spl-builder-modular-rack', synth: 'folder-synth',
      Warm: 'spl-caption-warm', Bright: 'tree-bright', Dark: 'spl-caption-dark',
      Bell: 'spl-caption-bell-resonator', Native: 'spl-caption-native', Tube: 'tree-tube',
      Bar: 'spl-caption-bar', Room: 'deck-room', Plate: 'spl-caption-plate', None: 'settings-none',
      'Euclid 5/16': 'spl-caption-five', 'Euclid 7/16': 'spl-caption-seven', 'Acid Slide': 'spl-caption-slide',
      drop: 'spl-caption-drop', orbit: 'spl-caption-orbit', pendulum: 'spl-caption-pendulum',
      mallet: 'tree-mallet', bar: 'spl-caption-bar', air: 'tree-air', bow: 'tree-bow',
      'plate.free': 'spl-caption-plate', room: 'deck-room', drum: 'tree-drum', body: 'model-lab-body',
    };
    /** @param {string} value */
    function caption(value) {
      if (!Object.hasOwn(captions, value)) return value;
      const key = captions[value];
      return key ? t(key) : value;
    }
    /** @param {MutableVoice} voice */
    function voiceName(voice) {
      if (voice.name) return voice.name;
      if (voice.kind === 'factory') return t('spl-default-factory-voice');
      if (voice.kind === 'model') return t('spl-default-physical-voice');
      return caption(voice.kind);
    }
    /** @param {string} kind */
    const component = kind => palette.components.find(c => c.id === kind)?.label ?? kind;

    if (!kit || typeof kit.blueprintToSpl !== 'function' || typeof kit.parseSplApp !== 'function') {
      throw new Error('S88SplBuilder.mount requires options.splKit exports from kits/spl-kit/builder.mjs.');
    }

    /** @type {MutableBlueprint | null} */
    let initialBp = null;
    let initialError = '';
    if (opts.initialSpl !== undefined) {
      const parsed = kit.parseSplApp(opts.initialSpl);
      if (parsed.ok && parsed.blueprint) initialBp = cloneBlueprint(parsed.blueprint);
      else initialError = parsed.errors.join(' · ');
    }
    if (!initialBp && opts.initialBlueprint) {
      initialBp = cloneBlueprint(kit.normalizeBlueprint(clone(opts.initialBlueprint)));
    }
    if (!initialBp && palette.templates[0]) {
      initialBp = cloneBlueprint(palette.templates[0].blueprint);
    }
    if (!initialBp) {
      initialBp = cloneBlueprint(kit.normalizeBlueprint({ kind: 'app', meta: { id: 'my-spl-app', title: t('spl-builder-new-app') }, layout: { kind: 'col', items: [] } }));
    }

    /** @type {MutableBlueprint} */
    let bp = cloneBlueprint(kit.normalizeBlueprint(initialBp));
    /** @type {Record<string, Json>} */
    let runtimeState = clone(bp.state);
    /** @type {BuilderMode} */
    let mode = opts.initialMode === 'split' || opts.initialMode === 'code' || opts.initialMode === 'run' ? opts.initialMode : 'design';
    /** @type {PaletteTab} */
    let paletteTab = 'controls';
    /** @type {InspectorTab} */
    let inspectorTab = 'props';
    let searchQuery = '';
    /** @type {NodePath} */
    let selectedPath = [];
    /** @type {Map<string, number>} */
    const activeTabs = new Map();
    let codeDraft = opts.initialSpl ?? kit.blueprintToSpl(bp);
    /** the code editor: one, made the first time its pane is looked at, and moved from drawing to drawing
     * @type {{ value: string, setValue(text: string): void, setDiagnostics(items: { line: number, message: string, severity: 'error' }[]): void, focus(): void, destroy(): void } | null} */
    let cmInst = null;
    const cmHost = el('div', { class: 's88-ab-cm-host' });
    /** what is typed is the host's to keep, applied or not @param {string} text */
    const draft = text => { codeDraft = text; opts.onDraft?.(text); };
    let codeError = initialError;
    if (initialError) mode = 'code';
    let statusText = t('spl-builder-ready');
    let playing = false;
    let beatCount = 0;
    let beatTimer = 0;
    let inRule = false;
    let llmGoal = '';
    let llmPaste = '';
    const snapshot = () => ({ bp: clone(bp), codeDraft, codeError });
    /** @type {ReturnType<typeof snapshot>[]} */
    let undoStack = [];
    /** @type {ReturnType<typeof snapshot>[]} */
    let redoStack = [];
    /** @type {PaletteCardItem | null} */
    let dragPayload = null;
    /** @type {string[]} */
    const actionLog = [];

    const wrapper = el('div', { class: 's88-ab pl', role: 'region', 'aria-label': t('spl-builder-title') });
    container.replaceChildren(wrapper);

    function stopBeatClock() {
      if (beatTimer) {
        clearInterval(beatTimer);
        beatTimer = 0;
      }
      const led = wrapper.querySelector('.s88-ab-pulse');
      if (led) led.classList.remove('is-on');
    }

    function startBeatClock() {
      stopBeatClock();
      const bpm = Math.max(40, Math.min(240, (Number(runtimeState['bpm']) || 112)));
      const stepMs = Math.max(90, Math.round(60000 / bpm / 4));
      beatTimer = window.setInterval(() => {
        if (!playing) { stopBeatClock(); return; }
        beatCount++;
        const beatPos = beatCount * 0.25;
        const led = wrapper.querySelector('.s88-ab-pulse');
        if (led) {
          led.classList.toggle('is-on', beatCount % 4 === 1);
        }
        for (const r of bp.rules) {
          if (r.on === 'beat') {
            const every = Math.max(0.25, Number(r.every ?? 1));
            const stepsPerHit = Math.max(1, Math.round(every / 0.25));
            if (beatCount % stepsPerHit === 0) fireAction(r.action);
          }
        }
        if (beatCount % 4 === 0) logAction(t('spl-builder-beat', { n: Math.round(beatPos) }));
      }, stepMs);
    }

    /** @param {KeyboardEvent} ev */
    const onGlobalKey = (ev) => {
      if (!wrapper.isConnected || wrapper.closest('[hidden]') || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || ev.repeat) return;
      const target = ev.target;
      if (target instanceof HTMLElement && target !== document.body && !wrapper.contains(target)) return;
      if (target instanceof HTMLElement && (target.closest('input, textarea, select, [contenteditable]') || (target.closest('button') && [' ', 'Enter'].includes(ev.key)))) return;
      const key = ev.key === ' ' ? 'space' : ev.key.toLowerCase();
      const binding = bp.keys.find(k => k.key.toLowerCase() === key)
        ?? bp.rules.find(r => r.on === 'key' && r.key?.toLowerCase() === key);
      if (!binding) return;
      ev.preventDefault();
      if (binding.action.do === 'play' && playing) fireAction({ do: 'stop' });
      else fireAction(binding.action);
    };
    let disposed = false;
    function stop() {
      playing = false;
      stopBeatClock();
      opts.onStop?.();
    }

    function syncAccent() {
      wrapper.style.setProperty('--ab-accent', /^#[a-f0-9]{6}$/i.test(bp.meta.color) ? bp.meta.color : 'var(--pl-hot)');
    }

    function remember() {
      undoStack.push(snapshot());
      if (undoStack.length > 40) undoStack.shift();
      redoStack = [];
    }

    /** @param {AppBlueprint} nextBp @param {boolean} [replaceState] */
    function pushHistory(nextBp, replaceState, sourceText = '') {
      remember();
      bp = cloneBlueprint(kit.normalizeBlueprint(nextBp));
      runtimeState = replaceState ? clone(bp.state) : { ...runtimeState, ...clone(bp.state) };
      codeDraft = sourceText || kit.blueprintToSpl(bp);
      codeError = '';
      if (typeof opts.onSplChange === 'function') opts.onSplChange(codeDraft, cloneBlueprint(bp));
      render();
    }

    function doUndo() {
      const prev = undoStack.pop();
      if (!prev) return;
      redoStack.push(snapshot());
      ({ bp, codeDraft, codeError } = prev);
      runtimeState = clone(bp.state);
      selectedPath = [];
      statusText = t('spl-builder-undid-last-change');
      if (typeof opts.onSplChange === 'function') opts.onSplChange(codeDraft, cloneBlueprint(bp));
      render();
    }

    function doRedo() {
      const next = redoStack.pop();
      if (!next) return;
      undoStack.push(snapshot());
      ({ bp, codeDraft, codeError } = next);
      runtimeState = clone(bp.state);
      selectedPath = [];
      statusText = t('spl-builder-redid-change');
      if (typeof opts.onSplChange === 'function') opts.onSplChange(codeDraft, cloneBlueprint(bp));
      render();
    }

    /** @param {string} key @param {Json} val */
    function setStateValue(key, val) {
      if (key === '__proto__') return;
      runtimeState[key] = val;
      if (Object.prototype.hasOwnProperty.call(bp.state, key)) {
        bp.state = { ...bp.state, [key]: val };
      }
      logAction(t('spl-builder-state', { key, value: JSON.stringify(val) }));
      if (!inRule) {
        inRule = true;
        try {
          for (const r of bp.rules) {
            if (r.on === 'change' && r.key === key) fireAction(r.action);
          }
        } finally {
          inRule = false;
        }
      }
    }

    /** @param {string} text */
    function logAction(text) {
      actionLog.unshift(text);
      if (actionLog.length > 10) actionLog.pop();
      statusText = text;
      const statusNode = wrapper.querySelector('.s88-ab-status-msg');
      if (statusNode) statusNode.textContent = text;
    }

    /** @param {AppAction | undefined} act */
    function fireAction(act) {
      if (!act || disposed) return;
      if (act.do === 'play') {
        playing = true;
        if (act.bpm !== undefined) runtimeState['bpm'] = act.bpm;
        startBeatClock();
        if (typeof opts.onPlay === 'function') opts.onPlay(cloneBlueprint(bp), clone(runtimeState));
        logAction(t('spl-builder-play-bpm', { bpm: (Number(runtimeState['bpm']) || 112) }));
        render();
        return;
      }
      if (act.do === 'stop') {
        stop();
        logAction(t('spl-builder-stopped'));
        render();
        return;
      }
      if (act.do === 'note') {
        const vid = act.voiceId || bp.voices[0]?.id || 'main';
        const midi = Number(act.midi ?? 60);
        const vel = Number(act.vel ?? 96);
        if (typeof opts.onPlayNote === 'function') opts.onPlayNote(vid, midi, vel, cloneBlueprint(bp), clone(runtimeState));
        logAction(t('spl-builder-note', { vid, midi }));
        return;
      }
      if (act.do === 'chord') {
        const vid = act.voiceId || bp.voices[0]?.id || 'main';
        const notes = Array.isArray(act.notes) ? act.notes : [60, 64, 67];
        const vel = Number(act.vel ?? 88);
        if (typeof opts.onPlayNote === 'function') {
          notes.forEach(n => opts.onPlayNote?.(vid, Number(n), vel, cloneBlueprint(bp), clone(runtimeState)));
        }
        logAction(t('spl-builder-chord', { vid, notes: notes.join(', ') }));
        return;
      }
      if (act.do === 'export') {
        handleExport(act.format || 'spl');
        return;
      }
      if (act.do === 'set' && act.key) {
        setStateValue(act.key, act.value === undefined ? 0 : act.value);
        render();
        return;
      }
      if (act.do === 'toggle' && act.key) {
        setStateValue(act.key, !runtimeState[act.key]);
        render();
        return;
      }
      logAction(t('spl-builder-action', { name: act.do }));
    }

    /** @param {string} kind */
    function handleExport(kind) {
      const bundle = kit.blueprintToAppBundle(bp);
      opts.onExport?.(kind, bundle, cloneBlueprint(bp), clone(runtimeState));
      if (kind === 'wav' || kind === 'midi') {
        if (!opts.onExport) logAction(t('spl-builder-no-audio-export'));
        return;
      }
      const as = kind === 'spl' || kind === 'json' ? kind : 'bundle', id = bp.meta.id, done = () => logAction(as === 'bundle' ? t('spl-builder-bundle', { name: id }) : t('spl-builder-exported', { file: as === 'spl' ? id + '.spl' : 'app.json' }));
      if (opts.saveFile) { void Promise.resolve(opts.saveFile(as, cloneBlueprint(bp))).then(ok => { if (ok !== false && !disposed) done(); }); return; }
      if (as === 'spl') downloadFile(`${id}.spl`, bundle.files['app.spl'], 'text/plain;charset=utf-8');
      else if (as === 'json') downloadFile('app.json', bundle.files['app.json'], 'application/json;charset=utf-8');
      else downloadFile(`${id}-bundle.json`, JSON.stringify(bundle.files, null, 2), 'application/json;charset=utf-8');
      done();
    }

    /** @param {NodePath} targetPath @param {AppLayoutNode} newNode */
    function appendNodeToContainer(targetPath, newNode) {
      const next = clone(bp);
      const target = targetPath.length ? getNodeAt(next.layout, targetPath) : next.layout;
      if (!target) return;
      /** @type {MutableLayoutNode} */
      const nodeCopy = JSON.parse(JSON.stringify(newNode));
      if (nodeCopy.voiceId && !next.voices.some(v => v.id === nodeCopy.voiceId)) {
        const kind = nodeCopy.kind.slice('view_'.length);
        const voice = next.voices.find(v => v.kind === kind);
        if (voice) nodeCopy.voiceId = voice.id;
        else {
          const example = palette.templates.flatMap(tpl => tpl.blueprint.voices).find(v => v.kind === kind);
          if (example) {
            const copy = cloneBlueprint({ ...bp, voices: [example] }).voices[0];
            if (copy) next.voices.push({ ...copy, id: nodeCopy.voiceId });
          }
        }
      }
      if (nodeCopy.kind === 'view_lab' && nodeCopy.lab && !next.fx.some(f => f.lab === nodeCopy.lab)) {
        next.fx.push({ kind: 'lab', id: nodeCopy.lab.toLowerCase(), lab: nodeCopy.lab, mix: 35, params: {} });
      }
      if (nodeCopy.key && next.state[nodeCopy.key] === undefined && nodeCopy.value !== undefined) {
        next.state[nodeCopy.key] = clone(nodeCopy.value);
      }
      if (target.kind === 'row' || target.kind === 'col' || target.kind === 'grid') {
        target.items = Array.isArray(target.items) ? target.items : [];
        target.items.push(nodeCopy);
      } else if (target.kind === 'card') {
        target.body = target.body || { kind: 'col', items: [] };
        if (Array.isArray(target.body.items)) target.body.items.push(nodeCopy);
        else target.body = { kind: 'col', items: [target.body, nodeCopy] };
      } else if (target.kind === 'tabs') {
        target.tabs = Array.isArray(target.tabs) && target.tabs.length ? target.tabs : [{ label: t('spl-builder-main'), body: { kind: 'col', items: [] } }];
        const first = target.tabs[activeTabs.get(pathKey(targetPath) || 'root') ?? 0] ?? target.tabs[0];
        if (first) {
          first.body = first.body || { kind: 'col', items: [] };
          if (Array.isArray(first.body.items)) first.body.items.push(nodeCopy);
          else first.body = { kind: 'col', items: [first.body, nodeCopy] };
        }
      } else {
        const items = Array.isArray(next.layout.items) ? next.layout.items : [next.layout];
        items.push(nodeCopy);
        next.layout = { kind: 'col', items };
      }
      statusText = t('spl-builder-added-kind', { name: component(nodeCopy.kind) });
      pushHistory(next);
    }

    /** @param {PaletteCardItem} item */
    function addPaletteItem(item) {
      const target = selectedPath.length ? getNodeAt(bp.layout, selectedPath) : null;
      const canNest = Boolean(target && ['row', 'col', 'grid', 'card', 'tabs'].includes(target.kind));
      appendNodeToContainer(canNest ? selectedPath : [], item.defaultNode);
    }

    /** @param {NodePath} path */
    function removeNodeAt(path) {
      if (!path.length) return;
      const next = clone(bp);
      const pl = getParentList(next.layout, path);
      if (pl) {
        pl.list.splice(pl.index, 1);
      } else if (path.at(-3) === 'tabs' && path.at(-1) === 'body') {
        const parent = getNodeAt(next.layout, path.slice(0, -3));
        const index = path.at(-2);
        if (parent?.tabs && typeof index === 'number') parent.tabs.splice(index, 1);
      } else if (path[path.length - 1] === 'body') {
        const parent = getNodeAt(next.layout, path.slice(0, -1));
        if (parent) parent.body = { kind: 'col', items: [] };
      }
      selectedPath = [];
      statusText = t('spl-builder-removed-component');
      pushHistory(next);
    }

    /** @param {NodePath} path @param {number} dir */
    function moveNode(path, dir) {
      const next = clone(bp);
      const pl = getParentList(next.layout, path);
      if (!pl) return;
      const dest = pl.index + dir;
      if (dest < 0 || dest >= pl.list.length) return;
      const moved = pl.list.splice(pl.index, 1)[0];
      if (!moved) return;
      pl.list.splice(dest, 0, moved);
      selectedPath = [...path.slice(0, -1), dest];
      statusText = dir < 0 ? t('spl-builder-moved-up') : t('spl-builder-moved-down');
      pushHistory(next);
    }

    /** @param {NodePath} path */
    function duplicateNode(path) {
      const next = clone(bp);
      const pl = getParentList(next.layout, path);
      if (!pl) return;
      const item = pl.list[pl.index];
      if (!item) return;
      pl.list.splice(pl.index + 1, 0, clone(item));
      selectedPath = [...path.slice(0, -1), pl.index + 1];
      statusText = t('spl-builder-duplicated-component');
      pushHistory(next);
    }

    /** @param {string} text @returns {boolean} */
    function applyCode(text) {
      const parsed = kit.parseSplApp(text);
      if (!parsed.ok || !parsed.blueprint) {
        if (text !== codeDraft) remember();
        codeDraft = text;
        mode = 'code';
        codeError = parsed.errors.join(' · ') || t('spl-builder-invalid-spl-app-code');
        statusText = t('spl-builder-spl-parse-error');
        render();
        return false;
      }
      statusText = t('spl-builder-applied-spl-source-to-visual-canvas');
      selectedPath = [];
      pushHistory(parsed.blueprint, true, text);
      return true;
    }

    /** @param {MutableLayoutNode} node @param {boolean} interactive @returns {HTMLElement} */
    function renderNodePreview(node, interactive) {
      const k = node.kind;
      if (k === 'slider') {
        const key = node.key || 'amount';
        const label = node.label || t('tx-param-amount');
        const rawCur = runtimeState[key];
        const val = typeof rawCur === 'number' ? rawCur : Number(node.value ?? 50);
        const out = el('span', { class: 's88-ab-slider-val' }, Math.round(val));
        const input = el('input', {
          type: 'range',
          min: node.min ?? 0,
          max: node.max ?? 100,
          step: node.step ?? 1,
          value: val,
          'aria-label': label,
          onInput(e) {
            if (!(e.target instanceof HTMLInputElement)) return;
            const n = Number(e.target.value);
            out.textContent = String(Math.round(n));
            setStateValue(key, n);
          },
        });
        return el('div', { class: 's88-ab-slider-row' }, el('span', { class: 's88-ab-control-label' }, label), input, out);
      }
      if (k === 'choice' || k === 'picker') {
        const key = node.key || 'mode';
        const options = Array.isArray(node.options) && node.options.length ? node.options : ['A', 'B'];
        const cur = String(runtimeState[key] ?? node.value ?? options[0] ?? '');
        if (k === 'choice') {
          return el('div', { class: 's88-ab-inline-row' },
            el('span', { class: 's88-ab-control-label' }, node.label || t('tx-param-mode')),
            el('div', { class: 'pl-seg' },
              options.map(opt => el('button', {
                type: 'button',
                'aria-pressed': String(cur === opt),
                onClick(e) { e.stopPropagation(); setStateValue(key, opt); render(); },
              }, caption(opt))),
            ),
          );
        }
        return el('label', { class: 's88-ab-inline-row s88-ab-control-label' },
          node.label || t('tx-fam-choice'),
          el('select', {
            class: 'pl-pick',
            onChange(e) {
              if (e.target instanceof HTMLSelectElement) setStateValue(key, e.target.value);
            },
          }, options.map(opt => el('option', { value: opt, selected: opt === cur }, caption(opt)))),
        );
      }
      if (k === 'toggle') {
        const key = node.key || 'active';
        const on = Boolean(runtimeState[key] ?? node.value);
        return el('button', {
          type: 'button',
          class: `pl-b ${on ? 'pl-primary' : ''}`,
          'aria-pressed': String(on),
          onClick(e) { e.stopPropagation(); setStateValue(key, !on); render(); },
        }, t('spl-builder-toggle', { name: node.label || t('io-active'), state: on ? 'on' : 'off' }));
      }
      if (k === 'field') {
        const key = node.key || 'text';
        return el('div', { class: 's88-ab-field' },
          el('label', null, node.label || t('spl-builder-text')),
          el('input', {
            type: 'text',
            value: String(runtimeState[key] ?? node.value ?? ''),
            placeholder: node.placeholder || '',
            onInput(e) {
              if (e.target instanceof HTMLInputElement) setStateValue(key, e.target.value);
            },
          }),
        );
      }
      if (k === 'steps') {
        const key = node.key || 'steps';
        const count = Math.max(1, Math.min(256, Math.trunc(node.count || 16)));
        const stateSteps = runtimeState[key];
        const fallbackSteps = Array.isArray(node.value) ? node.value : Array.from({ length: count }, () => 0);
        const raw = Array.isArray(stateSteps) ? stateSteps : fallbackSteps;
        return el('div', null,
          el('div', { class: 's88-ab-preview-meta s88-ab-mb-3' }, node.label || t('spl-builder-steps')),
          el('div', { class: 's88-ab-steps' },
            Array.from({ length: count }, (_, i) => el('button', {
              type: 'button',
              'aria-label': t('spl-builder-step', { n: i + 1 }),
              'aria-pressed': String(Boolean(raw[i])),
              onClick(e) {
                e.stopPropagation();
                /** @type {number[]} */
                const copy = raw.slice(0, count).map(x => (x ? 1 : 0));
                while (copy.length < count) copy.push(0);
                copy[i] = copy[i] ? 0 : 1;
                setStateValue(key, copy);
                render();
              },
            })),
          ),
        );
      }
      if (k === 'keyboard') {
        const low = Math.max(0, Math.min(127, Math.trunc(node.low ?? 48)));
        const octs = Math.max(1, Math.min(3, Number(node.octaves || 2)));
        const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        /** @type {HTMLElement[]} */
        const keys = [];
        for (let i = 0; i < octs * 12 && low + i <= 127; i++) {
          const midi = low + i;
          const pitch = names[midi % 12] || 'C';
          keys.push(el('button', {
            type: 'button',
            class: pitch.includes('#') ? 'is-sharp' : '',
            'aria-label': `${pitch}${Math.floor(midi / 12) - 1}`,
            onClick(e) {
              e.stopPropagation();
              fireAction({ do: 'note', voiceId: bp.voices[0]?.id || 'main', midi, vel: 100 });
            },
          }, pitch));
        }
        return el('div', null,
          el('div', { class: 's88-ab-preview-meta s88-ab-mb-3' }, node.label || t('spl-builder-keys')),
          el('div', { class: 's88-ab-keys' }, keys),
        );
      }
      if (k === 'xy') {
        const xKey = node.x || 'cutoff';
        const yKey = node.y || 'res';
        const xVal = Math.max(0, Math.min(100, Number(runtimeState[xKey] ?? 50)));
        const yVal = Math.max(0, Math.min(100, Number(runtimeState[yKey] ?? 50)));
        const puck = el('div', { class: 's88-ab-xy-puck', style: `left:${xVal}%;top:${100 - yVal}%` });
        const pad = el('div', {
          class: 's88-ab-xy', tabIndex: 0, role: 'group',
          'aria-label': t('spl-builder-pad-keys', { x: xKey, y: yKey }),
          onKeydown(e) {
            if (!(e instanceof KeyboardEvent)) return;
            const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
            const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
            if (!dx && !dy) return;
            e.preventDefault();
            e.stopPropagation();
            const key = dx ? xKey : yKey;
            const value = Math.min(100, Math.max(0, Number(runtimeState[key] ?? 50) + dx + dy));
            setStateValue(key, value);
            if (dx) puck.style.left = value + '%';
            else puck.style.top = (100 - value) + '%';
          },
          onPointerdown(e) {
            if (!(e instanceof PointerEvent)) return;
            e.stopPropagation();
            const rect = pad.getBoundingClientRect();
            const px = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
            const py = Math.max(0, Math.min(100, Math.round((1 - (e.clientY - rect.top) / Math.max(1, rect.height)) * 100)));
            puck.style.left = `${px}%`;
            puck.style.top = `${100 - py}%`;
            setStateValue(xKey, px);
            setStateValue(yKey, py);
          },
        }, puck);
        return el('div', null,
          el('div', { class: 's88-ab-preview-meta s88-ab-mb-3' }, t('spl-builder-axes', { name: node.label || t('spl-builder-xy-pad'), x: xKey, y: yKey })),
          pad,
        );
      }
      if (k === 'button') {
        return el('button', {
          type: 'button',
          class: 'pl-b pl-primary',
          onClick(e) { e.stopPropagation(); fireAction(node.action); },
        }, node.label || t('spl-builder-action-label'));
      }
      if (k === 'text') {
        return el('p', { style: 'margin:0;color:var(--pl-soft);font-size:12px' }, String(node.value || node.label || ''));
      }
      if (k === 'view_lab') {
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-effect-lab')),
          makeLabGraphic(node.lab || 'VERBLAB'),
        );
      }
      if (k === 'view_score') {
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-smufl-score')),
          makeScoreGraphic(t, caption(node.clef || 'treble'), node.bars || 4),
        );
      }
      if (k === 'view_fifths') {
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-circle-of-fifths-label')),
          makeFifthsGraphic(t, String(node.key || runtimeState['key'] || 'C')),
        );
      }
      if (k === 'view_physics') {
        const scene = node.scene || 'drop';
        return el('button', {
          type: 'button', class: 'pl-b s88-ab-impact',
          title: t('spl-builder-click-to-trigger-physics-impact-rules'),
          onClick(e) {
            e.stopPropagation();
            const hits = bp.rules.filter(r => r.on === 'impact');
            if (hits.length) hits.forEach(r => fireAction(r.action));
            else fireAction({ do: 'note', voiceId: bp.voices[0]?.id || 'main', midi: 64, vel: 108 });
            logAction(t('spl-builder-impact', { scene: caption(scene) }));
          },
        },
          el('span', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-physics-stage-label')),
          makePhysicsGraphic(t, caption(scene)),
        );
      }
      if (k === 'view_factory') {
        const v = bp.voices.find(x => x.id === node.voiceId) || bp.voices[0];
        const detail = v && v.kind === 'factory'
          ? t('spl-builder-blend-detail', { a: v.voiceA, b: v.voiceB === 'None' ? t('settings-none') : v.voiceB, resonator: caption(v.resonator) })
          : (v ? voiceName(v) : t('spl-builder-bind-a-factory-voice'));
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-instrument-factory')),
          el('div', { class: 's88-ab-preview-meta' }, detail),
        );
      }
      if (k === 'view_model') {
        const v = bp.voices.find(x => x.id === node.voiceId) || bp.voices[0];
        const detail = v && v.kind === 'model'
          ? t('spl-builder-model-detail', { exciter: caption(v.exciter), body: caption(v.body), radiator: caption(v.radiator) })
          : t('spl-builder-exciter-body-radiator');
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-physical-model')),
          el('div', { class: 's88-ab-preview-meta' }, detail),
        );
      }
      if (k === 'view_rack') {
        const v = bp.voices.find(x => x.id === node.voiceId) || bp.voices[0];
        const mods = v && v.kind === 'rack' ? v.modules.join(' → ') : 'VCO → SVF → VCA';
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-modular-rack')),
          el('div', { class: 's88-ab-preview-meta' }, mods),
        );
      }
      if (k === 'view_scope') {
        const modeLabel = node.mode || 'wave';
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-scope')),
          modeLabel === 'spectrum' ? makeLabGraphic('FREQLAB') : makeLabGraphic('MODLAB'),
        );
      }
      if (k === 'view_sampler') {
        const maxSec = Number(node.maxSeconds ?? 4);
        return el('div', null,
          el('div', { class: 's88-ab-split-head' },
            el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-sampler')),
            el('button', {
              type: 'button',
              class: 'pl-b pl-danger',
              onClick(e) { e.stopPropagation(); logAction(t('spl-builder-sample', { seconds: maxSec })); },
            }, t('spl-builder-rec', { seconds: maxSec })),
          ),
          makeLabGraphic('LOOPLAB'),
        );
      }
      if (k === 'view_mixer') {
        /** @type {MutableVoice[]} */
        const voices = bp.voices.length ? bp.voices : [{ kind: 'synth', id: 'main', name: t('spl-builder-main'), preset: 'Tine piano, FM', cutoff: 70, res: 20, drive: 0 }];
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-mixer')),
          el('div', { class: 's88-ab-mixer' },
            voices.map(v => {
              const name = voiceName(v);
              const lk = `mix_${v.id}`;
              const lv = typeof runtimeState[lk] === 'number' ? runtimeState[lk] : 82;
              return el('div', { class: 's88-ab-strip' },
                el('strong', null, name.slice(0, 10)),
                el('input', {
                  type: 'range',
                  min: 0,
                  max: 100,
                  value: lv,
                  'aria-label': t('spl-builder-level', { name }),
                  onInput(e) {
                    if (e.target instanceof HTMLInputElement) setStateValue(lk, Number(e.target.value));
                  },
                }),
                el('span', { class: 's88-ab-preview-meta' }, t('compose-slider-percent', { value: Math.round(Number(lv)) })),
              );
            }),
          ),
        );
      }
      if (k === 'view_stage') {
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-acoustic-stage')),
          svgEl('svg', { class: 's88-ab-svg-box', viewBox: '0 0 200 64', role: 'img', 'aria-label': t('spl-builder-acoustic-room-stage') },
            svgEl('rect', { x: 14, y: 8, width: 172, height: 48, rx: 6, fill: 'none', stroke: 'var(--pl-line)', 'stroke-width': 1.5 }),
            svgEl('circle', { cx: 64, cy: 32, r: 9, fill: 'var(--pl-up)', opacity: '0.85' }),
            svgEl('circle', { cx: 136, cy: 32, r: 6, fill: 'var(--pl-line)' }),
            svgEl('line', { x1: 73, y1: 32, x2: 130, y2: 32, stroke: 'var(--pl-line)', 'stroke-dasharray': '3 3', 'stroke-width': 1.2 }),
            svgEl('text', { x: 64, y: 51, 'text-anchor': 'middle', fill: 'var(--pl-up)', 'font-size': 7, 'font-family': 'ui-monospace, Menlo, monospace' }, t('spl-builder-src')),
            svgEl('text', { x: 136, y: 51, 'text-anchor': 'middle', fill: 'var(--pl-up)', 'font-size': 7, 'font-family': 'ui-monospace, Menlo, monospace' }, t('spl-builder-mic')),
          ),
        );
      }
      if (k === 'view_chords') {
        const prog = String(runtimeState['prog'] || node.prog || 'I - vi - IV - V').split(/\s*-\s*/);
        return el('div', null,
          el('div', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-progression')),
          el('div', { class: 's88-ab-chip-row' },
            prog.map(ch => el('button', {
              type: 'button',
              class: 'pl-b',
              onClick(e) { e.stopPropagation(); logAction(t('spl-builder-audition', { name: ch })); },
            }, ch)),
          ),
        );
      }
      if (k === 'view_transport') {
        const bpm = Number(runtimeState['bpm'] ?? node.bpm) || 112;
        return el('div', { class: 's88-ab-inline-row' },
          el('span', { class: 's88-ab-preview-title' }, node.title || t('spl-default-transport')),
          el('button', {
            type: 'button',
            class: `pl-b ${playing ? 'pl-danger' : 'pl-primary'}`,
            onClick(e) { e.stopPropagation(); fireAction(playing ? { do: 'stop' } : { do: 'play', bpm }); },
          }, playing ? t('spl-builder-stop') : t('spl-builder-play')),
          el('span', { class: 's88-ab-preview-meta' }, t('app-bpm', { n: bpm })),
          interactive ? el('input', {
            type: 'number',
            class: 's88-ab-num-in',
            'aria-label': t('spl-builder-tempo'), value: bpm,
            min: 40,
            max: 240,
            onChange(e) {
              if (e.target instanceof HTMLInputElement) setStateValue('bpm', Number(e.target.value));
            },
          }) : null,
        );
      }
      if (k === 'view_export') {
        const fmts = Array.isArray(node.formats) && node.formats.length ? node.formats : ['wav', 'midi', 'spl', 'app'];
        return el('div', { class: 's88-ab-inline-row' },
          el('span', { class: 's88-ab-preview-title' }, node.title || t('spl-builder-button-export')),
          fmts.map(f => el('button', {
            type: 'button',
            class: 'pl-b',
            onClick(e) { e.stopPropagation(); handleExport(f); },
          }, f === 'app' ? t('spl-builder-export-bundle') : f.toUpperCase())),
        );
      }
      return el('div', null,
        el('div', { class: 's88-ab-preview-title' }, node.title || node.label || k),
        el('div', { class: 's88-ab-preview-meta' }, k),
      );
    }

    /** @param {NodePath} path @returns {string} */
    function labelOfPath(path) {
      if (!path.length) return t('spl-builder-root');
      const n = getNodeAt(bp.layout, path);
      return n ? (n.title || n.label || n.lab || n.kind) : String(path.at(-1) ?? '');
    }

    /** @param {MutableLayoutNode} node @param {NodePath} path @param {boolean} interactive @returns {HTMLElement} */
    function renderNode(node, path, interactive) {
      const isSelected = !interactive && pathKey(path) === pathKey(selectedPath);
      const isFlow = ['row', 'col', 'grid'].includes(node.kind);
      const isContainer = isFlow || node.kind === 'card' || node.kind === 'tabs';

      /** @param {Event} e */
      const handleDrop = (e) => {
        if (!dragPayload) return;
        e.preventDefault();
        e.stopPropagation();
        wrapper.classList.remove('is-dragging');
        if (e.currentTarget instanceof HTMLElement) e.currentTarget.classList.remove('is-over', 'is-drop-over');
        if (isContainer) appendNodeToContainer(path, dragPayload.defaultNode);
        else addPaletteItem(dragPayload);
        dragPayload = null;
      };

      const selectAttrs = !interactive ? {
        'data-ab-node': 'true',
        'data-kind': node.kind,
        'data-selected': isSelected ? 'true' : null,
        'aria-selected': String(isSelected),
        onClick(/** @type {Event} */ e) {
          e.stopPropagation();
          selectedPath = path;
          inspectorTab = 'props';
          render();
        },
        onDragover(/** @type {Event} */ e) {
          if (dragPayload && isContainer) {
            e.preventDefault();
            if (e.currentTarget instanceof HTMLElement) e.currentTarget.classList.add('is-drop-over');
          }
        },
        onDragleave(/** @type {Event} */ e) {
          if (e.currentTarget instanceof HTMLElement) e.currentTarget.classList.remove('is-drop-over');
        },
        onDrop: handleDrop,
      } : {};

      if (isFlow) {
        const items = Array.isArray(node.items) ? node.items : [];
        const cls = ['s88-ab-flow', 's88-ab-flow-' + (node.kind === 'row' ? 'row' : node.kind === 'grid' ? 'grid' : 'col')].join(' ');
        const style = node.kind === 'grid' ? `--columns:${Math.min(6, Math.max(1, Math.trunc(node.cols || 2)))}` : '';
        return el('div', {
          class: `${cls}${isSelected ? ' is-selected' : ''}`,
          style,
          ...selectAttrs,
        },
          items.map((child, idx) => renderNode(child, [...path, 'items', idx], interactive)),
          !interactive ? el('div', {
            class: `s88-ab-dropzone ${items.length ? 'is-drag-target' : 'is-empty'}`,
            onDragover(e) {
              if (dragPayload) {
                e.preventDefault();
                if (e.currentTarget instanceof HTMLElement) e.currentTarget.classList.add('is-over');
              }
            },
            onDragleave(e) {
              if (e.currentTarget instanceof HTMLElement) e.currentTarget.classList.remove('is-over');
            },
            onDrop: handleDrop,
          }, items.length ? t('spl-builder-button-drop-here') : t('spl-builder-drop-hint')) : null,
        );
      }

      if (node.kind === 'card') {
        return el('section', {
          class: `s88-ab-panel s88-ab-card-panel${isSelected ? ' is-selected' : ''}`,
          ...selectAttrs,
        },
          el('div', { class: 's88-ab-panel-head' },
            el('h4', { class: 's88-ab-panel-title' }, node.title || t('spl-builder-section')),
          ),
          node.body ? renderNode(node.body, [...path, 'body'], interactive) : null,
        );
      }

      if (node.kind === 'tabs') {
        const tabs = Array.isArray(node.tabs) ? node.tabs : [];
        const tk = pathKey(path) || 'root';
        const curIdx = Math.max(0, Math.min(Math.max(0, tabs.length - 1), activeTabs.get(tk) ?? 0));
        const activeTab = tabs[curIdx];
        return el('section', {
          class: `s88-ab-panel s88-ab-tabs-panel${isSelected ? ' is-selected' : ''}`,
          ...selectAttrs,
        },
          el('div', { class: 's88-ab-tabs-bar pl-seg', role: 'group' },
            tabs.map((tab, i) => el('button', {
              type: 'button',
              'aria-pressed': String(i === curIdx),
              onClick(e) {
                e.stopPropagation();
                activeTabs.set(tk, i);
                render();
              },
            }, tab.label || t('spl-builder-tab-number', { n: i + 1 }))),
          ),
          activeTab ? renderNode(activeTab.body, [...path, 'tabs', curIdx, 'body'], interactive) : null,
        );
      }

      const body = renderNodePreview(node, interactive);
      if (interactive) {
        return el('div', { class: 's88-ab-widget is-live' }, body);
      }
      return el('div', {
        class: `s88-ab-widget${isSelected ? ' is-selected' : ''}`,
        ...selectAttrs,
      }, body);
    }

    /** @returns {HTMLElement} */
    function renderLeftPane() {
      const q = searchQuery.trim().toLowerCase();
      /** @type {Array<[PaletteTab, string]>} */
      const tabs = [
        ['controls', t('spl-builder-tab-controls')],
        ['layout', t('spl-builder-tab-layout')],
        ['instruments', t('spl-builder-tab-instruments')],
        ['effects', t('spl-builder-tab-effects')],
        ['visuals', t('spl-builder-tab-visuals')],
        ['kits', t('spl-builder-tab-kits')],
        ['starters', t('spl-builder-tab-starters')],
      ];
      /** @type {HTMLElement[]} */
      let content = [];
      if (paletteTab === 'kits') {
        content = palette.kits
          .filter(k => !q || `${k.id} ${k.name} ${k.about}`.toLowerCase().includes(q))
          .map(k => el('div', { class: 's88-ab-item', style: 'cursor:default' },
            el('div', { class: 's88-ab-swatch', style: 'background:var(--ab-accent)' }),
            el('div', null,
              el('strong', null, t('spl-builder-layer', { name: k.name, layer: k.layer })),
              el('small', null, k.about),
              el('span', { class: 's88-ab-tag' }, k.id),
            ),
            el('button', {
              type: 'button',
              class: 'pl-b',
              onClick() {
                if (!bp.meta.kits.includes(k.id)) {
                  const next = clone(bp);
                  next.meta.kits.push(k.id);
                  pushHistory(next);
                  logAction(t('spl-builder-kit-added', { name: k.name }));
                }
              },
            }, bp.meta.kits.includes(k.id) ? t('spl-builder-added') : t('spl-builder-button-kit')),
          ));
      } else if (paletteTab === 'starters') {
        content = palette.templates
          .filter(tpl => !q || `${tpl.name} ${tpl.about}`.toLowerCase().includes(q))
          .map(tpl => el('div', { class: 's88-ab-item', style: 'cursor:default' },
            el('div', { class: 's88-ab-swatch', style: 'background:var(--ab-accent)' }),
            el('div', null,
              el('strong', null, tpl.name),
              el('small', null, tpl.about),
            ),
            el('button', {
              type: 'button',
              class: 'pl-b pl-primary',
              onClick() {
                selectedPath = [];
                runtimeState = clone(tpl.blueprint.state);
                pushHistory(cloneBlueprint(tpl.blueprint));
                logAction(t('spl-builder-loaded', { name: tpl.name }));
              },
            }, t('spl-builder-load')),
          ));
      } else {
        /** @type {PaletteCardItem[]} */
        let items = palette.components
          .filter(c => c.category === paletteTab)
          .map(c => ({
            id: c.id, label: c.label, category: c.category, kit: c.kit,
            splFn: c.splFn, summary: c.summary, accent: c.accent, defaultNode: c.defaultNode,
          }));
        if (paletteTab === 'effects') {
          items = palette.labs.map(lab => ({
            id: `lab-${lab.toLowerCase()}`,
            label: lab,
            category: 'effects',
            kit: 'effect-kit',
            splFn: 'view_lab',
            summary: t('spl-builder-insert', { lab }),
            accent: 'var(--pl-line)',
            defaultNode: { kind: 'view_lab', title: lab, lab },
          }));
        }
        content = items
          .filter(c => !q || `${c.label} ${c.summary} ${c.kit} ${c.splFn}`.toLowerCase().includes(q))
          .map(item => el('div', {
            class: 's88-ab-item',
            draggable: true,
            onDragstart(e) {
              dragPayload = item;
              wrapper.classList.add('is-dragging');
              if (e instanceof DragEvent && e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'copy';
                e.dataTransfer.setData('text/plain', item.splFn);
              }
            },
            onDragend() {
              dragPayload = null;
              wrapper.classList.remove('is-dragging');
            },
          },
            el('div', { class: 's88-ab-swatch', style: 'background:var(--ab-accent)' }),
            el('div', null,
              el('strong', null, item.label),
              el('small', null, item.summary),
              el('span', { class: 's88-ab-tag' }, `${item.splFn}()`),
            ),
            el('button', {
              type: 'button',
              class: 'pl-b',
              title: t('spl-builder-add', { name: item.label }),
              onClick() { addPaletteItem(item); },
            }, '+'),
          ));
      }

      return el('aside', { class: 's88-ab-left', 'aria-label': t('spl-builder-sdk-component-palette') },
        el('div', { class: 's88-ab-pane-tabs pl-seg', role: 'group' },
          tabs.map(([id, label]) => el('button', {
            type: 'button',

            'aria-pressed': String(paletteTab === id),
            onClick() { paletteTab = id; render(); },
          }, label)),
        ),
        el('input', {
          class: 's88-ab-search',
          type: 'search', 'aria-label': t('spl-builder-filter-palette'),
          placeholder: t('spl-builder-filter-palette'),
          value: searchQuery,
          onInput(e) {
            if (e.target instanceof HTMLInputElement) {
              searchQuery = e.target.value;
              render();
            }
          },
        }),
        el('div', { class: 's88-ab-scroll' }, content),
      );
    }

    /** @returns {HTMLElement} */
    function renderInspector() {
      /** @type {Array<[InspectorTab, string]>} */
      const tabs = [
        ['props', t('spl-builder-ins-props')],
        ['sound', t('spl-builder-ins-sound')],
        ['rules', t('spl-builder-ins-rules')],
        ['llm', t('spl-builder-ins-llm')],
      ];
      /** @type {ElChild[]} */
      let body = [];
      if (inspectorTab === 'props') {
        const sel = selectedPath.length ? getNodeAt(bp.layout, selectedPath) : null;
        if (!sel) {
          body = [
            el('div', { class: 's88-ab-preview-title' }, t('spl-builder-app-properties')),
            el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-field-title')),
              el('input', { value: bp.meta.title, placeholder: t('spl-default-untitled-app'), onChange(e) { if (e.target instanceof HTMLInputElement) { const n = clone(bp); n.meta.title = e.target.value; pushHistory(n); } } }),
            ),
            el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-app-id-kebab-case')),
              el('input', { value: bp.meta.id, onChange(e) { if (e.target instanceof HTMLInputElement) { const n = clone(bp); n.meta.id = e.target.value; pushHistory(n); } } }),
            ),
            el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-about')),
              el('textarea', { value: bp.meta.about, placeholder: t('spl-builder-default-about'), onChange(e) { if (e.target instanceof HTMLTextAreaElement) { const n = clone(bp); n.meta.about = e.target.value; pushHistory(n); } } }),
            ),
            el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-shell')),
              el('select', { onChange(e) { if (e.target instanceof HTMLSelectElement) { const v = e.target.value; const n = clone(bp); n.meta.shell = v === 'daw' || v === 'minimal' ? v : 'instrument'; pushHistory(n); } } },
                ['instrument', 'daw', 'minimal'].map(s => el('option', { value: s, selected: bp.meta.shell === s }, caption(s))),
              ),
            ),
            el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-accent-color')),
              el('input', { type: 'color', value: bp.meta.color, onChange(e) { if (e.target instanceof HTMLInputElement) { const n = clone(bp); n.meta.color = e.target.value; pushHistory(n); } } }),
            ),
          ];
        } else {
          /** @param {Partial<MutableLayoutNode>} patch */
          const updateSel = (patch) => {
            const next = clone(bp);
            const target = getNodeAt(next.layout, selectedPath);
            if (target) Object.assign(target, patch);
            pushHistory(next);
          };
          body = [
            el('div', { class: 's88-ab-split-head' },
              el('strong', null, t('spl-builder-node', { name: component(sel.kind) })),
              el('button', { type: 'button', class: 'pl-b', onClick() { selectedPath = []; render(); } }, t('spl-builder-app-props')),
            ),
            selectedPath.length > 0 ? el('div', { class: 's88-ab-sel-actions' },
              el('button', { type: 'button', class: 'pl-b', title: t('spl-builder-move-up'), onClick() { moveNode(selectedPath, -1); } }, '↑'),
              el('button', { type: 'button', class: 'pl-b', title: t('spl-builder-move-down'), onClick() { moveNode(selectedPath, 1); } }, '↓'),
              el('button', { type: 'button', class: 'pl-b', title: t('spl-builder-duplicate'), onClick() { duplicateNode(selectedPath); } }, '⧉'),
              el('button', { type: 'button', class: 'pl-b pl-danger', title: t('spl-builder-delete'), onClick() { removeNodeAt(selectedPath); } }, '×'),
            ) : null,
            sel.title !== undefined ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-field-title')),
              el('input', { value: sel.title || '', onChange(e) { if (e.target instanceof HTMLInputElement) updateSel({ title: e.target.value }); } }),
            ) : null,
            sel.label !== undefined ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-label')),
              el('input', { value: sel.label || '', onChange(e) { if (e.target instanceof HTMLInputElement) updateSel({ label: e.target.value }); } }),
            ) : null,
            sel.key !== undefined ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-state-key')),
              el('input', { value: sel.key || '', onChange(e) { if (e.target instanceof HTMLInputElement) updateSel({ key: e.target.value }); } }),
            ) : null,
            sel.kind === 'slider' ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-range-min-max-value')),
              el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,54px),1fr));gap:6px' },
                el('input', { type: 'number', 'aria-label': t('spl-builder-minimum'), value: sel.min ?? 0, onChange(e) { if (e.target instanceof HTMLInputElement) updateSel({ min: Number(e.target.value) }); } }),
                el('input', { type: 'number', 'aria-label': t('spl-builder-maximum'), value: sel.max ?? 100, onChange(e) { if (e.target instanceof HTMLInputElement) updateSel({ max: Number(e.target.value) }); } }),
                el('input', { type: 'number', 'aria-label': t('spl-builder-value'), value: typeof sel.value === 'number' ? sel.value : 50, onChange(e) { if (e.target instanceof HTMLInputElement) updateSel({ value: Number(e.target.value) }); } }),
              ),
            ) : null,
            sel.kind === 'view_lab' ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-effect-lab')),
              el('select', { onChange(e) { if (e.target instanceof HTMLSelectElement) updateSel({ lab: e.target.value, title: e.target.value }); } },
                palette.labs.map(l => el('option', { value: l, selected: sel.lab === l }, l)),
              ),
            ) : null,
            sel.kind === 'grid' ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-columns')),
              el('input', { type: 'number', min: 1, max: 6, value: sel.cols ?? 2, onChange(e) { if (e.target instanceof HTMLInputElement) updateSel({ cols: Number(e.target.value) }); } }),
            ) : null,
            sel.kind === 'view_score' ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-clef')),
              el('select', { onChange(e) { if (e.target instanceof HTMLSelectElement) updateSel({ clef: e.target.value }); } },
                ['treble', 'bass', 'grand'].map(c => el('option', { value: c, selected: sel.clef === c }, caption(c))),
              ),
            ) : null,
            sel.voiceId !== undefined ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-voice-binding')),
              el('select', { onChange(e) { if (e.target instanceof HTMLSelectElement) updateSel({ voiceId: e.target.value }); } },
                bp.voices.map(v => el('option', { value: v.id, selected: sel.voiceId === v.id }, t('spl-builder-voice-detail', { name: voiceName(v), detail: v.id }))),
              ),
            ) : null,
            sel.options !== undefined ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-options-comma-separated')),
              el('input', {
                value: sel.options.join(', '),
                onChange(e) {
                  if (e.target instanceof HTMLInputElement) {
                    updateSel({ options: e.target.value.split(',').map(x => x.trim()).filter(Boolean) });
                  }
                },
              }),
            ) : null,
            sel.kind === 'text' ? el('div', { class: 's88-ab-field' },
              el('label', null, t('spl-builder-text')),
              el('textarea', { value: String(sel.value || ''), onChange(e) { if (e.target instanceof HTMLTextAreaElement) updateSel({ value: e.target.value }); } }),
            ) : null,
          ];
        }
      } else if (inspectorTab === 'sound') {
        const workshopVoices = opts.workshop?.families
          ? Object.values(opts.workshop.families).flat()
          : bp.voices.flatMap(v => v.kind === 'factory' ? [v.voiceA, v.voiceB] : []);
        body = [
          el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;flex-wrap:wrap' },
            el('button', {
              type: 'button',
              class: 'pl-b pl-primary',
              onClick() {
                const next = clone(bp);
                let n = next.voices.length + 1;
                while (next.voices.some(v => v.id === 'voice_' + n)) n++;
                const id = 'voice_' + n;
                next.voices.push({ kind: 'factory', id, name: t('spl-builder-factory', { n: next.voices.length + 1 }), voiceA: workshopVoices[0] || 'Grand piano, model', voiceB: 'None', blend: 40, resonator: 'Bell' });
                pushHistory(next);
              },
            }, t('spl-builder-button-factory-voice')),
            el('button', {
              type: 'button',
              class: 'pl-b',
              onClick() {
                const next = clone(bp);
                const labList = palette.labs.length ? palette.labs : ['VERBLAB'];
                const lab = labList[next.fx.length % labList.length] || 'VERBLAB';
                let n = next.fx.length + 1;
                while (next.fx.some(v => v.id === 'fx_' + n)) n++;
                next.fx.push({ kind: 'lab', id: 'fx_' + n, lab, mix: 35, params: {} });
                pushHistory(next);
              },
            }, t('spl-builder-button-effect-lab')),
          ),
          ...bp.voices.map((v, i) => el('div', { class: 's88-ab-card' },
            el('div', { style: 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center' },
              el('strong', null, t('spl-builder-voice-detail', { name: voiceName(v), detail: caption(v.kind) })),
              el('button', { type: 'button', title: t('spl-builder-delete'), class: 'pl-b', onClick() { const n = clone(bp); n.voices.splice(i, 1); pushHistory(n); } }, '×'),
            ),
            v.kind === 'factory' ? ['voiceA', 'voiceB'].map(slot => el('div', { class: 's88-ab-field' },
              el('label', null, slot === 'voiceA' ? t('spl-builder-voice-a') : t('spl-builder-voice-b')),
              el('select', {
                onChange(e) {
                  if (!(e.target instanceof HTMLSelectElement)) return;
                  const n = clone(bp);
                  const target = n.voices[i];
                  if (target?.kind === 'factory') target[slot === 'voiceA' ? 'voiceA' : 'voiceB'] = e.target.value;
                  pushHistory(n);
                },
              }, [...new Set([...(slot === 'voiceB' ? ['None'] : []), ...workshopVoices])].map(name =>
                el('option', { value: name, selected: name === (slot === 'voiceA' ? v.voiceA : v.voiceB) }, name === 'None' ? t('settings-none') : name))),
            )) : el('div', { class: 's88-ab-preview-meta' }, t('spl-builder-voice-id', { id: v.id })),
          )),
          ...bp.fx.map((fx, i) => el('div', { class: 's88-ab-card' },
            el('div', { style: 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center' },
              el('strong', null, fx.lab),
              el('button', { type: 'button', title: t('spl-builder-delete'), class: 'pl-b', onClick() { const n = clone(bp); n.fx.splice(i, 1); pushHistory(n); } }, '×'),
            ),
            el('div', { class: 's88-ab-slider-row' },
              el('span', null, t('spl-builder-mix')),
              el('input', {
                type: 'range',
                min: 0,
                max: 100,
                'aria-label': t('spl-builder-lab-mix', { name: fx.lab }), value: fx.mix,
                onChange(e) {
                  if (!(e.target instanceof HTMLInputElement)) return;
                  const n = clone(bp);
                  const target = n.fx[i];
                  if (target) target.mix = Number(e.target.value);
                  pushHistory(n);
                },
              }),
              el('span', null, t('compose-slider-percent', { value: fx.mix })),
            ),
          )),
        ];
      } else if (inspectorTab === 'rules') {
        body = [
          el('button', {
            type: 'button',
            class: 'pl-b pl-primary',
            onClick() {
              const next = clone(bp);
              next.rules.push({ on: 'beat', every: 1, action: { do: 'note', voiceId: next.voices[0]?.id || 'main', midi: 60, vel: 96 } });
              pushHistory(next);
            },
          }, t('spl-builder-button-add-beat-rule')),
          ...bp.rules.map((r, i) => el('div', { class: 's88-ab-card' },
            el('div', { style: 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center' },
              el('strong', null, t('spl-builder-event', { name: r.on })),
              el('button', { type: 'button', title: t('spl-builder-delete'), class: 'pl-b', onClick() { const n = clone(bp); n.rules.splice(i, 1); pushHistory(n); } }, '×'),
            ),
            el('div', { class: 's88-ab-preview-meta' }, JSON.stringify(r.action)),
          )),
          el('div', { class: 's88-ab-field' },
            el('label', null, t('spl-builder-live-action-log')),
            el('pre', { class: 's88-ab-log-pre' },
              actionLog.length ? actionLog.join('\n') : t('spl-builder-interact-with-controls-to-see-events'),
            ),
          ),
        ];
      } else {
        const promptText = kit.buildLlmPrompt(bp, palette, { goal: llmGoal });
        const promptArea = el('textarea', { class: 's88-ab-prompt-area', readonly: true });
        if (promptArea instanceof HTMLTextAreaElement) promptArea.value = promptText;
        const pasteArea = el('textarea', {
          placeholder: t('spl-builder-paste-spl-from-llm'),
          onInput(e) { if (e.target instanceof HTMLTextAreaElement) llmPaste = e.target.value; },
        });
        if (pasteArea instanceof HTMLTextAreaElement) pasteArea.value = llmPaste;
        body = [
          el('div', { class: 's88-ab-field' },
            el('label', null, t('spl-builder-what-do-you-want-to-build-or-change')),
            el('input', {
              type: 'text',
              value: llmGoal,
              placeholder: t('spl-builder-e-g-add-a-choir-voice-and-a-delaylab-strip'),
              onInput(e) {
                if (!(e.target instanceof HTMLInputElement)) return;
                llmGoal = e.target.value;
                if (promptArea instanceof HTMLTextAreaElement) promptArea.value = kit.buildLlmPrompt(bp, palette, { goal: llmGoal });
              },
            }),
          ),
          el('button', {
            type: 'button',
            class: 'pl-b pl-primary',
            onClick() {
              const txt = kit.buildLlmPrompt(bp, palette, { goal: llmGoal });
              if (root.S88C) root.S88C.exec('text.copy', { text: txt }).then((/** @type {unknown} */ ok) => logAction(t(ok ? 'spl-builder-copied-llm-co-creation-brief-to-clipboard' : 'spl-builder-generated-llm-brief-below-select-copy')));
              else if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(txt).then(
                  () => logAction(t('spl-builder-copied-llm-co-creation-brief-to-clipboard')),
                  () => logAction(t('spl-builder-generated-llm-brief-below-select-copy')),
                );
              } else {
                logAction(t('spl-builder-generated-llm-brief-below-select-copy'));
              }
            },
          }, t('spl-builder-copy-llm')),
          el('div', { class: 's88-ab-field' },
            el('label', null, t('spl-builder-generated-brief')),
            promptArea,
          ),
          el('div', { class: 's88-ab-field' },
            el('label', null, t('spl-builder-paste-spl-from-llm')),
            pasteArea,
          ),
          el('button', {
            type: 'button',
            class: 'pl-b pl-primary',
            onClick() {
              const clean = llmPaste.replace(/^```(?:spl)?\s*/i, '').replace(/```\s*$/, '').trim();
              applyCode(clean);
            },
          }, t('spl-builder-apply-spl')),
        ];
      }

      return el('aside', { class: 's88-ab-right', 'aria-label': t('spl-builder-inspector') },
        el('div', { class: 's88-ab-pane-tabs pl-seg', role: 'group' },
          tabs.map(([id, label]) => el('button', {
            type: 'button',

            'aria-pressed': String(inspectorTab === id),
            onClick() { inspectorTab = id; render(); },
          }, label)),
        ),
        el('div', { class: 's88-ab-scroll' }, body),
      );
    }

    function render() {
      if (disposed) return;
      syncAccent();
      const validation = kit.validateBlueprint(bp);
      /** @type {Array<[BuilderMode, string]>} */
      const modeDefs = [
        ['design', t('spl-builder-mode-design')],
        ['split', t('spl-builder-mode-split')],
        ['code', t('spl-builder-mode-code')],
        ['run', t('spl-builder-mode-run')],
      ];
      const topBar = el('header', { class: 's88-ab-bar' },
        el('div', { class: 's88-ab-brand' },
          el('span', { class: 's88-ab-dot' }),
          el('span', null, t('spl-builder-title')),
        ),
        el('select', {
          class: 'pl-pick',
          'aria-label': t('spl-builder-load-app-template'),
          onChange(e) {
            const target = e.target;
            if (!(target instanceof HTMLSelectElement)) return;
            const tpl = palette.templates.find(x => x.id === target.value);
            if (!tpl) return;
            selectedPath = [];
            runtimeState = clone(tpl.blueprint.state);
            pushHistory(cloneBlueprint(tpl.blueprint));
          },
        }, palette.templates.map(tpl => el('option', { value: tpl.id, selected: tpl.id === bp.meta.id }, tpl.name))),
        el('div', { class: 'pl-seg', role: 'group', 'aria-label': t('spl-builder-workspace-mode') },
          modeDefs.map(([id, label]) => el('button', {
            type: 'button',
            'aria-pressed': String(mode === id),
            onClick() { mode = id; render(); },
          }, label)),
        ),
        el('button', { type: 'button', class: 'pl-b', disabled: !undoStack.length, onClick: doUndo }, t('spl-builder-undo')),
        el('button', { type: 'button', class: 'pl-b', disabled: !redoStack.length, onClick: doRedo }, t('spl-builder-redo')),
        el('div', { class: 's88-ab-spacer' }),
        el('button', {
          type: 'button',
          class: `pl-b ${playing ? 'pl-danger' : 'pl-primary'}`,
          onClick() { fireAction(playing ? { do: 'stop' } : { do: 'play', bpm: (Number(runtimeState['bpm']) || 112) }); },
        }, playing ? t('spl-builder-stop') : t('spl-builder-play')),
        el('button', {
          type: 'button',
          class: 'pl-b',
          onClick() { inspectorTab = 'llm'; render(); },
        }, t('spl-builder-ins-llm')),
        el('select', {
          class: 'pl-pick',
          'aria-label': t('spl-builder-export-app'),
          onChange(e) {
            if (!(e.target instanceof HTMLSelectElement)) return;
            const v = e.target.value;
            if (!v) return;
            e.target.value = '';
            handleExport(v);
          },
        },
          el('option', { value: '' }, t('spl-builder-export-menu')),
          el('option', { value: 'spl' }, t('spl-builder-export-spl')),
          el('option', { value: 'json' }, t('spl-builder-export-json')),
          el('option', { value: 'bundle' }, t('spl-builder-export-bundle')),
        ),
      );

      const rackStrip = el('div', { class: 's88-ab-rack' },
        el('span', { class: 's88-ab-rack-label' }, t('spl-builder-signal-rack')),
        ...bp.voices.map(v => el('button', {
          type: 'button',
          class: 'pl-b',
          onClick() { inspectorTab = 'sound'; render(); },
        }, t('spl-builder-voice-detail', { name: voiceName(v), detail: caption(v.kind) }))),
        ...bp.fx.map(fx => el('button', {
          type: 'button',
          class: 'pl-b',
          onClick() { inspectorTab = 'sound'; render(); },
        }, t('spl-builder-mix-detail', { name: fx.lab, value: fx.mix }))),
        el('button', { type: 'button', class: 'pl-b', onClick() { inspectorTab = 'sound'; render(); } }, t('spl-builder-button-voice-lab')),
      );

      const formCanvas = el('div', {
        class: 's88-ab-canvas-wrap',
        onClick() {
          if (selectedPath.length) {
            selectedPath = [];
            render();
          }
        },
      },
        el('div', { class: 's88-ab-form' },
          el('div', { class: 's88-ab-form-head' },
            el('div', null,
              el('h3', null, bp.meta.title || t('spl-default-untitled-app')),
              el('p', null, bp.meta.about || t('spl-builder-default-about')),
            ),
            el('span', { class: 's88-ab-tag' }, t('spl-builder-kit-count', { n: bp.meta.kits.length, shell: caption(bp.meta.shell) })),
          ),
          renderNode(bp.layout, [], mode === 'run'),
        ),
      );

      /** @type {NodePath[]} */
      const crumbs = [[]];
      for (let i = 0; i < selectedPath.length; i++) {
        const seg = selectedPath[i];
        if ((seg === 'items' || seg === 'tabs') && typeof selectedPath[i + 1] === 'number') {
          if (seg === 'items') crumbs.push(selectedPath.slice(0, i + 2));
          else if (selectedPath[i + 2] === 'body') crumbs.push(selectedPath.slice(0, i + 3));
        } else if (seg === 'body' && selectedPath[i - 2] !== 'tabs') {
          crumbs.push(selectedPath.slice(0, i + 1));
        }
      }

      const selBar = (mode === 'design' || mode === 'split') ? el('div', { class: 's88-ab-sel-bar', role: 'toolbar', 'aria-label': t('spl-builder-inspector') },
        el('div', { class: 's88-ab-crumbs' },
          selectedPath.length ? crumbs.flatMap((cp, idx) => [
            idx > 0 ? el('span', { class: 's88-ab-crumb-sep', 'aria-hidden': 'true' }, '›') : null,
            el('button', {
              type: 'button',
              class: `pl-b${idx === crumbs.length - 1 ? ' pl-primary' : ''}`,
              onClick() { selectedPath = cp; inspectorTab = 'props'; render(); },
            }, labelOfPath(cp)),
          ]) : el('span', { class: 's88-ab-preview-meta' }, t('spl-builder-select-hint')),
        ),
        selectedPath.length > 0 ? el('div', { class: 's88-ab-sel-actions' },
          el('button', { type: 'button', class: 'pl-b', title: t('spl-builder-move-up'), onClick() { moveNode(selectedPath, -1); } }, '↑'),
          el('button', { type: 'button', class: 'pl-b', title: t('spl-builder-move-down'), onClick() { moveNode(selectedPath, 1); } }, '↓'),
          el('button', { type: 'button', class: 'pl-b', title: t('spl-builder-duplicate'), onClick() { duplicateNode(selectedPath); } }, '⧉'),
          el('button', { type: 'button', class: 'pl-b pl-danger', title: t('spl-builder-delete'), onClick() { removeNodeAt(selectedPath); } }, '×'),
        ) : null,
      ) : null;

      const codeShown = mode === 'code' || mode === 'split';
      /** @type {HTMLElement | null} */
      let codeEditorEl = null;
      const cmMod = Reflect.get(root, 'S88SplCodeMirror');
      const cmGlobal = Reflect.get(root, 'CodeMirror');
      if (!codeShown) {
        // (not looked at: nothing is made)
      } else if (typeof cmMod === 'object' && cmMod !== null && cmGlobal) {
        const mountFn = Reflect.get(cmMod, 'mount');
        const cmKw = Reflect.get(cmMod, 'KEYWORDS');
        const cmBuiltins = Reflect.get(cmMod, 'BUILTINS');
        if (!cmInst && typeof mountFn === 'function') cmInst = mountFn(cmHost, {
          doc: codeDraft,
          ariaLabel: t('spl-builder-code-label'),
          ariaDescribedBy: 's88-ab-code-keys',
          /** @param {string} src @param {number} pos @param {boolean} explicit */
          complete(src, pos, explicit) {
            const before = src.slice(0, pos);
            const m = /([A-Za-z0-9_."'-]+)$/.exec(before);
            const word = m && m[1] ? m[1] : '';
            if (!explicit && !word) return null;
            const appFns = ['app_def', 'voice', 'fx', 'state', 'rule', 'panel', 'row', 'col', 'tabs', 'slider', 'choice', 'picker', 'toggle', 'keys', 'pads', 'xy', 'meter', 'scope'];
            /** @type {string[]} */
            const extras = [];
            if (cmKw instanceof Set) for (const k of cmKw) extras.push(String(k));
            if (cmBuiltins instanceof Set) for (const b of cmBuiltins) extras.push(String(b));
            const all = [...new Set([...appFns, ...extras])];
            const hits = word ? all.filter(k => k.toLowerCase().startsWith(word.toLowerCase())) : all.slice(0, 20);
            if (!hits.length) return null;
            return { from: pos - word.length, options: hits.map(label => ({ label, type: appFns.includes(label) ? 'function' : 'keyword' })) };
          },
          /** @param {string} text */
          onChange: draft,
          onRun() { applyCode(codeDraft); },
        });
        if (cmInst && cmInst.value !== codeDraft) cmInst.setValue(codeDraft);
        const errs = codeError ? [codeError] : (validation.ok ? [] : validation.errors);
        cmInst?.setDiagnostics(errs.map(message => {
          const lm = /line\s+(\d+)/i.exec(String(message));
          return { line: lm ? Number(lm[1]) : 1, message: String(message), severity: 'error' };
        }));
        codeEditorEl = cmHost;
      } else {
        const codeTextarea = el('textarea', {
          class: 's88-ab-code-area',
          'aria-label': t('spl-builder-code-label'),
          spellcheck: 'false',
          onInput(e) { if (e.target instanceof HTMLTextAreaElement) draft(e.target.value); },
          onKeydown(e) {
            if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              applyCode(codeDraft);
            }
          },
        });
        if (codeTextarea instanceof HTMLTextAreaElement) codeTextarea.value = codeDraft;
        codeEditorEl = codeTextarea;
      }

      const codePane = el('div', { class: 's88-ab-code-wrap' },
        el('div', { class: 's88-ab-inline-row' },
          el('strong', { class: 's88-ab-control-label' }, 'app.spl'),
          el('span', { class: 's88-ab-tag' }, 'use "app"'),
          el('div', { class: 's88-ab-spacer' }),
          el('button', {
            type: 'button',
            class: 'pl-b',
            onClick() {
              const p = kit.parseSplApp(codeDraft);
              if (p.ok && p.blueprint) {
                remember();
                codeDraft = kit.blueprintToSpl(p.blueprint);
                codeError = '';
                render();
                logAction(t('spl-builder-formatted-app-spl'));
              } else {
                codeError = p.errors.join(' · ') || t('spl-builder-cannot-format-invalid-spl');
                render();
              }
            },
          }, t('spl-builder-format')),
          el('button', { type: 'button', class: 'pl-b pl-primary', onClick() { applyCode(codeDraft); } }, t('spl-builder-apply-spl')),
        ),
        codeError ? el('div', { class: 's88-ab-err', role: 'alert' }, codeError) : el('div', { class: 's88-ab-ok' }, validation.ok ? t('spl-builder-valid-spl-app-blueprint-ctrl-enter-to-apply') : validation.errors.join(' · ')),
        codeEditorEl,
        el('p', { class: 's88-ab-said', id: 's88-ab-code-keys' }, t('script-editor-keys')),
      );

      /** @type {HTMLElement[]} */
      let stageChildren;
      if (mode === 'design' || mode === 'run') stageChildren = [formCanvas];
      else if (mode === 'code') stageChildren = [codePane];
      else stageChildren = [formCanvas, codePane];

      const center = el('main', { class: 's88-ab-center' },
        rackStrip,
        selBar,
        el('div', { class: `s88-ab-stage ${mode === 'split' ? 'is-split' : ''}` }, stageChildren),
      );

      const body = el('div', { class: 's88-ab-body' },
        renderLeftPane(),
        center,
        renderInspector(),
      );

      const status = el('footer', { class: 's88-ab-status' },
        el('span', { class: `s88-ab-pulse ${playing ? 'is-on' : ''}`, 'aria-hidden': 'true' }),
        el('span', { class: 's88-ab-status-msg', role: 'status' }, statusText),
        el('span', null, t('spl-builder-counts', { voices: bp.voices.length, labs: bp.fx.length, rules: bp.rules.length, kits: palette.kits.length })),
        el('div', { class: 's88-ab-spacer' }),
        el('span', null, validation.ok ? t('spl-builder-ok') : t('spl-builder-issues', { n: validation.errors.length })),
      );

      // Restore the current control and scroll position across a redraw.
      const active = document.activeElement;
      const inCode = Boolean(active && cmHost.contains(active)), codeTop = cmHost.querySelector('.cm-scroller')?.scrollTop ?? 0;
      const controls = 'button,input,textarea,select,[tabindex]';
      const index = active && wrapper.contains(active) ? [...wrapper.querySelectorAll(controls)].indexOf(active) : -1;
      const caret = active instanceof HTMLInputElement ? active.selectionStart : null;
      const panes = '.s88-ab-scroll, .s88-ab-canvas-wrap, .s88-ab-code-wrap';
      const offsets = [...wrapper.querySelectorAll(panes)].map(pane => pane.scrollTop);
      wrapper.replaceChildren(topBar, body, status);
      wrapper.querySelectorAll(panes).forEach((pane, i) => { pane.scrollTop = offsets[i] ?? 0; });
      const scroller = cmHost.querySelector('.cm-scroller');
      if (scroller) scroller.scrollTop = codeTop;
      if (inCode && codeShown) { cmInst?.focus(); return; }
      const next = wrapper.querySelectorAll(controls)[index];
      if (next instanceof HTMLElement && next.tagName === active?.tagName) {
        next.focus({ preventScroll: true });
        if (caret !== null && next instanceof HTMLInputElement && next.type === 'search') next.setSelectionRange(caret, caret);
      }
    }

    render();
    const unsubscribe = window.S88L10n?.onChange?.(() => {
      wrapper.setAttribute('aria-label', t('spl-builder-title'));
      if (codeError) codeError = kit.parseSplApp(codeDraft).errors.join(' · ');
      cmInst?.destroy(); // (its label is in the language it was made in)
      cmInst = null;
      statusText = t('spl-builder-ready');
      render();
    });
    window.addEventListener('keydown', onGlobalKey);

    return {
      getBlueprint: () => cloneBlueprint(bp),
      getSpl: () => codeDraft,
      setSpl: (src) => applyCode(src),
      setBlueprint: (nextBp) => {
        selectedPath = [];
        runtimeState = clone(nextBp.state);
        pushHistory(cloneBlueprint(nextBp), true);
      },
      setMode: (nextMode) => { mode = nextMode; render(); },
      stop() { stop(); render(); },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        cmInst?.destroy();
        cmInst = null;
        unsubscribe?.();
        window.removeEventListener('keydown', onGlobalKey);
        wrapper.remove();
        stop();
      },
    };
  }

  Reflect.set(root, 'S88SplBuilder', { mount });
})(typeof globalThis !== 'undefined' ? globalThis : window);
