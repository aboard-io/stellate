// SPDX-License-Identifier: MIT
// ESTree from the Oxc parser shipped with Vite. Only follow values that reach display positions.
import { parseSync } from 'rolldown/utils';
import fs from 'node:fs';
import path from 'node:path';

const excluded = /^(?:video|vse88|atlas|vendor\/|lib\/(?:atlas|excalibur|glitch|l10n)\/|spl\/|os\/|s88engine\.js|s88fit\.js)/;
const kit = /^kit\/(?!plain\.js$|controls\.js$|cube\.js$|fx-measure\.js$|model-pictures\.js$)/;
const attr = /^(aria-(label|description|valuetext)|ariaLabel|placeholder|title|alt|innerText|textContent)$/;
const copy = /^(label|tip|tooltip|head|about|caption|recap|feel|rhythm|ask|say|says|words|desc|text)$/;
const first = /^(say|toast|alert|confirm|prompt|createTextNode|fillText|strokeText|button|btn)$/;
const controls = /^(K|pick|num|toggle|field|select|big|reading|action|lamp|notesRow|mod|busEditor)$/;
const local = {
  'room-decks.js': ['eq'],
  'room-face.js': ['b', 'one', 'E'],
  'room-neuron.js': ['b', 'add', 'q', 'E'],
  'room-learn.js': ['B'],
  'room-harmony.js': ['view'],
  'room-recording.js': ['text', 'list'],
  'daw-notes.js': ['it'],
  'daw-playing.js': ['b'],
  'daw-rows.js': ['name', 'f'],
  'daw.js': ['env', 'pickOne']
};
const screen = /^(?:room|surface|daw|finder|library-view)/;
// In these files every text that looks like words is reported, wherever it stands. Text that is not for reading, or is
// kept in the song, is listed in tools/l10n-data.txt.
const strict = /^(?:(?:room-|surface|daw|finder|library-view|browse|home|rooms|audition).*|kit\/(?:plain|controls))\.js$/;
const wordy = /^\d+ [a-z]{2}|(?:^|[^A-Za-z-])[A-Z][a-z]|[a-z] [a-z]|^ [a-z]|^[a-z]+, |%$/;
const markup = /^\s*[<.#]|^color-mix|gradient\(|^\d+ \d+px|Avenir|^use strict$/;
// calls whose arguments are names, and properties and assignments that hold styles or keys
const plumbing = new RegExp('^(?:querySelector(?:All)?|closest|matches|test|exec|getElementById|getItem|setItem|removeItem|setProperty|' +
  'addEventListener|warn|info|error|act|run|get|has|includes|indexOf|startsWith|endsWith|split|join|icon|need|load|import|fetch|set|' +
  't|msg|replace|match|add|toggle|remove|setAttribute|patternOf|preset|presetNamed|patchFrom)$');
const keyed = /^(?:class|cls|style|d|viewBox|transform|k|key|id|data-k|gridArea|grid-template-columns|font|fill|stroke|path|src|href|rel|icon|html|tag|type|kind|args)$/;
const drawnBy = /^(?:cssText|className|innerHTML|d|font|fillStyle|strokeStyle|gridTemplateColumns|transform|background|width|left|cursor)$/;
const human = /\p{L}/u;

/** @param {string} file @param {string} text */
export function suggest(file, text) {
  const area = path.basename(file).split('.')[0].replace(/^(daw|room)-/, '');
  const slug = text.toLowerCase().match(/[a-z0-9]+/g)?.slice(0, 6).join('-') || 'label';
  return (area + '-' + slug).replace(/[^a-zA-Z0-9-]/g, '-');
}

/** @param {object} n @param {(node: object, parent: object) => void} visit @param {object} [parent] */
export function walk(n, visit, parent) {
  if (!n?.type) return;
  visit(n, parent);
  for (const child of Object.values(n)) {
    if (Array.isArray(child)) {
      for (const item of child) walk(item, visit, n);
    } else if (child?.type) walk(child, visit, n);
  }
}

const prop = n => n?.name ?? n?.value;
const name = n => prop(n?.property || n);
const literal = n => n?.type === 'Literal' && typeof n.value === 'string';
const plus = n => n?.type === 'BinaryExpression' && n.operator === '+';

/** @param {string} file @param {string} src */
export function scan(file, src) {
  const found = [];
  const uses = [];
  const seen = new Set();
  const line = pos => src.slice(0, pos).split('\n').length;
  const report = (start, end, text, kind, parts) => {
    if (seen.has(start) || !human.test(text) || /^\s*(?:<svg|[.#][\w-]+ .*\{)/.test(text)) return;
    seen.add(start);
    found.push({ file, line: line(start), start, end, text, kind, parts, id: suggest(file, text) });
  };
  function script(source, offset) {
    const { program, errors } = parseSync(file + '.js', source, { sourceType: 'unambiguous' });
    if (errors.length) throw Error(file + ' ' + errors[0].message);
    const raw = n => source.slice(n.start, n.end);
    const aliases = new Map([['msg', 't']]);
    if (file === 'video-engine.js') aliases.set('words', 't'); // (it draws on a page with no messages too)
    const owners = new Set(['S88L10n']);
    const covered = [];
    const prose = [];
    function alias(n) {
      if (!n.init) return;
      if (owners.has(name(n.init))) {
        if (n.id.name) owners.add(n.id.name);
        for (const pair of n.id.properties || []) {
          if (['t', 'el'].includes(prop(pair.key))) aliases.set(pair.value.name, prop(pair.key));
        }
      }
      if (owners.has(name(n.init.object)) && ['t', 'el'].includes(name(n.init))) {
        aliases.set(n.id.name, name(n.init));
      }
    }
    function display(n, kind) {
      if (!n) return;
      if (n.type === 'ConditionalExpression') {
        display(n.consequent, kind);
        display(n.alternate, kind);
      } else if (n.type === 'LogicalExpression') {
        if (n.operator !== '&&') display(n.left, kind);
        display(n.right, kind);
      } else if (n.type === 'ArrayExpression') {
        for (const child of n.elements) display(child, kind);
      } else if (literal(n) || plus(n) || n.type === 'TemplateLiteral') {
        const parts = [];
        function split(x) {
          if (literal(x)) parts.push(x.value);
          else if (plus(x)) {
            split(x.left);
            parts.push(literal(x.right) ? x.right.value : { expr: raw(x.right) });
          } else if (x.type === 'TemplateLiteral') {
            x.quasis.forEach((q, i) => {
              parts.push(q.value.cooked);
              if (x.expressions[i]) parts.push({ expr: raw(x.expressions[i]) });
            });
          } else parts.push({ expr: raw(x) });
        }
        split(n);
        if (!parts.some(p => typeof p === 'string' && human.test(p))) {
          if (plus(n)) {
            display(n.left, kind);
            display(n.right, kind);
          }
          return;
        }
        const text = parts.map(p => typeof p === 'string' ? p : '{' + p.expr + '}').join('');
        covered.push([n.start, n.end]);
        report(offset + n.start, offset + n.end, text, kind, parts);
      }
    }
    walk(program, (n, parent) => {
      if (n.type === 'VariableDeclarator') {
        alias(n);
        if (/^(label|title|hint|placeholder|tooltip|message)$/.test(n.id.name)) display(n.init, n.id.name);
      }
      // Also show likely prose in the screen's lesson and option tables for manual review.
      if (screen.test(file) && literal(n) && parent.key !== n &&
          !parent.operator &&
          /[A-Z][a-z]+ [a-z]{2}/.test(n.value) && !/[#<>{}\n/]/.test(n.value)) prose.push(n);
      if (n.type === 'VariableDeclarator' && n.init?.type === 'ArrayExpression') {
        if (file === 'room-first.js' && n.id.name === 'lessons') {
          for (const row of n.init.elements) row.elements.slice(0, 4).forEach(x => display(x, 'lesson'));
        }
        if (file === 'daw-rows.js' && n.id.name === 'ROWS') {
          for (const row of n.init.elements) display(row.elements[1], 'row');
        }
      }
      if (n.type === 'AssignmentExpression' && attr.test(name(n.left))) display(n.right, name(n.left));
      if (n.type === 'Property' && !n.computed) {
        const k = prop(n.key);
        if (k === 'label' && literal(n.value) && parent.properties.some(p =>
          prop(p.key) === 'insert' && p.value.value === n.value.value)) return;
        const heading = screen.test(file) && /^(name|note|of|why)$/.test(k);
        if (attr.test(k) || copy.test(k) || heading) display(n.value, k);
      }
      if (n.type !== 'CallExpression' && n.type !== 'NewExpression') return;
      const fn = name(n.callee);
      const a = n.arguments;
      const method = n.callee.type === 'Identifier' ? aliases.get(fn)
        : owners.has(name(n.callee.object)) && ['t', 'el'].includes(fn) ? fn : null;
      if (method) {
        const i = method === 'el' ? 1 : 0;
        const args = a[i + 1];
        const keys = args?.properties?.map(p => prop(p.key) || '?') ?? (args ? ['?'] : []);
        const id = literal(a[i]) ? a[i].value : null;
        uses.push({ file, line: line(offset + n.start), id, keys, fn: method });
        return;
      }
      if (fn === 'setAttribute' && attr.test(a[0]?.value)) display(a[1], a[0].value);
      if (/^(h|el|element|makeElement|node)$/.test(fn) && literal(a[0])) {
        a.slice(2).forEach(x => display(x, 'child'));
      }
      if (/^(el|node)$/.test(fn) && !literal(a[0]) && literal(a[1])) display(a[3], 'child');
      if (/^(append|prepend|replaceChildren)$/.test(fn)) a.forEach(x => display(x, 'child'));
      if (first.test(fn) || fn === 'choice' || fn === 'group') display(a[0], fn);
      if (!screen.test(file)) return;
      if (fn === 'toggle' && n.callee.object) return;
      if (fn === 'pick' && /room-(sight|compose)/.test(file)) return;
      if (fn === 'busEditor') display(a[1], fn);
      else if (controls.test(fn)) display(a[0], fn);
      if (file === 'daw-writing.js' && /^(c|loud)$/.test(fn)) {
        display(a[0], fn);
        display(a[fn === 'c' ? 3 : 2], 'title');
      }
      if (local[file]?.includes(fn)) display(a[0], fn);
      if (file === 'room-compose.js' && fn === 'card') {
        for (const i of [0, 1, 3]) display(a[i], fn);
      }
      if (/^(choice|list|group|one)$/.test(fn)) {
        const pairs = a[fn === 'one' ? 2 : 1]?.elements || [];
        for (const pair of pairs) display(pair?.elements?.[1], 'option');
      }
      if (/^(ask|fld)$/.test(fn)) display(a[1], fn);
      if (fn === 'Error') display(a[0], 'error');
    });
    for (const n of prose) {
      if (!covered.some(([a, b]) => n.start >= a && n.end <= b)) display(n, 'prose');
    }
    /** a text that is not for reading, by where it stands */
    function structural(n, up) {
      const parent = up.get(n);
      if (parent.type === 'Property' && parent.key === n || parent.type === 'MemberExpression' || parent.type === 'SwitchCase') return true;
      if (parent.type === 'BinaryExpression' && /^(?:[!=]==?|in)$/.test(parent.operator)) return true;
      for (let child = n, at = parent; at; child = at, at = up.get(at)) {
        if (at.type === 'Property' && at.value === child && keyed.test(prop(at.key))) return true;
        if (at.type === 'AssignmentExpression' && drawnBy.test(name(at.left))) return true;
        if (at.type === 'CallExpression') return at.arguments.includes(child) && plumbing.test(name(at.callee));
        if (/Function|Statement|Declarator/.test(at.type)) return false;
      }
      return false;
    }
    if (strict.test(file)) {
      const up = new Map();
      walk(program, (n, parent) => up.set(n, parent));
      walk(program, n => {
        const text = literal(n) ? n.value : n.type === 'TemplateLiteral' ? n.quasis.map(q => q.value.cooked).join('{}') : '';
        if (!wordy.test(text) || markup.test(text) || seen.has(offset + n.start)) return;
        if (covered.some(([a, b]) => n.start >= a && n.end <= b) || structural(n, up)) return;
        if (/[A-Za-z]/.test(text) || text === '%') found.push({ file, line: line(offset + n.start), text, kind: 'loose', id: suggest(file, text) });
      });
    }
  }
  if (file.endsWith('.html')) {
    const tokens = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>([\s\S]*?)<\/\1>|<[^>]*>|[^<]+/gi;
    for (const m of src.matchAll(tokens)) {
      if (m[1]) {
        if (/^script$/i.test(m[1]) && !/type=["']application\//.test(m[0])) {
          script(m[2], m.index + m[0].indexOf('>') + 1);
        }
      } else if (m[0].startsWith('<')) {
        if (m[0].startsWith('<!--')) continue;
        for (const a of m[0].matchAll(/\s(aria-label|alt|title|placeholder)\s*=\s*(["'])(.*?)\2/gi)) {
          const pos = m.index + a.index + a[0].indexOf(a[2]) + 1;
          report(pos, pos + a[3].length, a[3], a[1]);
        }
      } else report(m.index, m.index + m[0].length, m[0].trim(), 'html');
    }
  } else script(src, 0);
  return { found, uses };
}

export function inventory() {
  const ui = new URL('../ui/', import.meta.url);
  const files = fs.readdirSync(ui, { recursive: true }).sort()
    .filter(f => /\.(?:m?js|html)$/.test(f) && !excluded.test(f) && !kit.test(f));
  const result = files.map(f => scan(f, fs.readFileSync(new URL(f, ui), 'utf8')));
  // the Mac plug-ins' own pages
  const own = new URL('../plugins/ui/', import.meta.url);
  for (const f of fs.readdirSync(own).sort().filter(f => /\.(?:js|html)$/.test(f))) result.push(scan('plugins/' + f, fs.readFileSync(new URL(f, own), 'utf8')));
  // Rack commands and presets also run headless. Check their message references.
  for (const f of ['os/core/hosts.js', 'os/app/modular.js', 'os/app/args.js']) {
    result.push({ found: [], uses: scan(f, fs.readFileSync(new URL(f, ui), 'utf8')).uses });
  }
  // (the film engine is not in the pass, but it says two messages)
  result.push({ found: [], uses: scan('video-engine.js', fs.readFileSync(new URL('video-engine.js', ui), 'utf8')).uses });
  return { found: result.flatMap(x => x.found), uses: result.flatMap(x => x.uses) };
}
