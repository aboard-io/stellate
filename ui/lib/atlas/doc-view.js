// @ts-check
// A DOCUMENT, SET AS A PAGE: Markdown read by TinyLittleOffice's own reader (ui/vendor/tlo) and set as its document view
// sets it. What that reader has no word for, because its documents have no files round them, is lifted out before it reads
// and put back after: code, links to other files, and pictures. `toHtml` has no page in it. MIT

/** @typedef {{ href: string, id?: string }} Link  id: a place on the map */
/** what is asked of TinyLittleOffice's reader (ui/vendor/tlo/doc.js) @typedef {{ parse(text: string): unknown, docToHtml(doc: unknown, o: { title: string }): string }} Reader */
/** @typedef {{ link?: (href: string) => Link | null, picture?: (src: string) => string | null, code?: (text: string, lang: string) => string }} Ways */

const escape = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** a link that may be followed out of here: nothing that runs */
const safe = (/** @type {string} */ href) => /^(https?:|mailto:)/i.test(href);

/** Markdown as the inside of a page
 * @param {Reader} reader @param {string} text @param {Ways} [ways] @returns {string} */
function toHtml(reader, text, ways = {}) {
  /** @type {string[]} */ const kept = [];
  // (a private letter on each side, which no text has, and which the reader leaves alone)
  const keep = (/** @type {string} */ html) => `\uE000${kept.push(html) - 1}\uE001`;
  const code = (/** @type {string} */ body, /** @type {string} */ lang) =>
    `<pre class="code"${lang ? ` data-lang="${escape(lang)}"` : ''} tabindex="0"><code>${ways.code ? ways.code(body, lang) : escape(body)}</code></pre>`;

  const anchor = (/** @type {string} */ words, /** @type {string} */ href) => {
    const to = safe(href) ? { href } : ways.link ? ways.link(href) : null;
    if (!to) return words;
    const out = safe(to.href) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return keep(`<a href="${escape(to.href)}"${to.id ? ` data-id="${escape(to.id)}"` : ''}${out}>`) + words + keep('</a>');
  };
  const image = (/** @type {string} */ alt, /** @type {string} */ src) => {
    const url = ways.picture && ways.picture(src);
    return keep(url ? `<img src="${escape(url)}" alt="${escape(alt)}" loading="lazy">` : `<span class="gone">${escape(alt || src)}</span>`);
  };
  /** what is in a line: code first, for nothing in it means anything else */
  const inline = (/** @type {string} */ line) => line
    .replace(/(`+)(?!`)(.+?)(?<!`)\1(?!`)/g, (_, /** @type {string} */ __, /** @type {string} */ body) => keep(`<code>${escape(body.replace(/^ (.+) $/, '$1'))}</code>`))
    .replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (_, /** @type {string} */ alt, /** @type {string} */ src) => image(alt, src))
    .replace(/(?<!!)\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (all, /** @type {string} */ words, /** @type {string} */ href) =>
      // (an address of a kind that is not followed is only words)
      !safe(href) && /^[a-z][\w+.-]*:/i.test(href) && !(ways.link && ways.link(href)) ? all : anchor(words, href));

  /** @type {string[]} */ const out = [];
  /** whether the last line can be gone on from */ let runs = false;
  const lines = text.replace(/\r\n?/g, '\n').replace(/[\uE000\uE001]/g, '').split('\n');
  for (let i = 0; i < lines.length; ++i) {
    const line = /** @type {string} */ (lines[i]), open = /^(\s*(?:[-*+]\s+|\d+[.)]\s+)?)(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/.exec(line);
    if (!open) {
      // (a line that only goes on from the last is the same paragraph: a file is wrapped where its writer liked)
      const last = out.at(-1) ?? '';
      const goes = runs && line.trim() && !/^\s*([#>|]|[-*+]\s|\d+[.)]\s|([-*_=]\s*){3,}$)/.test(line) && !/( {2}|\\)$/.test(lines[i - 1] ?? '');
      if (goes) out[out.length - 1] = last.trimEnd() + ' ' + inline(line.trim());
      else out.push(inline(line));
      runs = !!line.trim() && !/^\s*([#|]|([-*_=]\s*){3,}$)/.test(line);
      continue;
    }
    runs = false;
    const [, before, fence, lang] = /** @type {[string, string, string, string]} */ (/** @type {string[]} */ (open)), indent = before.replace(/\S/g, ' ');
    /** @type {string[]} */ const body = [];
    const closes = new RegExp(`^\\s*${fence.charAt(0)}{${fence.length},}\\s*$`);
    /** @type {string | undefined} */ let l;
    while ((l = lines[++i]) !== undefined && !closes.test(l)) body.push(l.startsWith(indent) ? l.slice(indent.length) : l.trimStart());
    if (!before.trim()) out.push('');
    out.push(before + keep(code(body.join('\n'), lang)));
    if (!before.trim()) out.push('');
  }

  const page = reader.docToHtml(reader.parse(out.join('\n')), { title: '' });
  const main = page.slice(page.indexOf('<main>') + 6, page.lastIndexOf('</main>'));
  let html = main;
  // (what is kept can be in what is kept: code in the words of a link)
  for (let n = 0; n < 3 && html.includes('\uE000'); ++n) html = html.replace(/\uE000(\d+)\uE001/g, (/** @type {string} */ _, /** @type {string} */ k) => kept[Number(k)] ?? '');
  return html.replace(/<p([^>]*)>\s*(<pre class="code"[\s\S]*?<\/pre>)\s*<\/p>/g, '$2');
}

/** which heading a line of the text is under: its number, from 0, or -1 @param {string[]} lines @param {number} at */
function headingAt(lines, at) {
  let n = -1, fence = '';
  for (const [i, line] of lines.entries()) {
    if (i > at) break;
    const f = /^\s*(`{3}|~{3})/.exec(line)?.[1]?.charAt(0);
    if (f && !fence) fence = f;
    else if (f && f === fence) fence = '';
    else if (!fence && /^#{1,6}\s+\S/.test(line)) ++n;
  }
  return n;
}

/** The lines of a piece of code, each one an element, so that a long one can be wrapped and hang under itself. Colours
 * that go over the end of a line are closed there and opened again @param {string} html */
function linesOf(html) {
  /** @type {string[]} */ const open = [];
  /** @type {string[]} */ const out = [];
  let line = '';
  for (const q of html.split(/(<[^>]*>|\n)/)) {
    if (q === '\n') {
      out.push(line + '</span>'.repeat(open.length));
      line = open.join('');
      continue;
    }
    if (q.startsWith('</')) open.pop();
    else if (q.startsWith('<')) open.push(q);
    line += q;
  }
  if (!out.length || line.replace(/<[^>]*>/g, '')) out.push(line);
  return out.map(l => {
    const s = l.replace(/<[^>]*>/g, ''), n = Math.min(12, s.length - s.trimStart().length) + 2;
    return `<span class="dp-line" style="--hang:${n}ch">${s ? l : '<br>'}</span>`;
  }).join('');
}

/** A table that a narrow window shows as records: every cell knows its column's name @param {HTMLTableElement} t */
function nameCells(t) {
  const heads = [...t.querySelectorAll('tr:first-child > th')].map(q => (q.textContent || '').trim());
  t.setAttribute('role', 'table');
  for (const r of t.rows) {
    r.setAttribute('role', 'row');
    [...r.cells].forEach((c, i) => {
      c.setAttribute('role', c.tagName === 'TH' ? 'columnheader' : 'cell');
      const head = heads[i];
      if (c.tagName === 'TD' && head) c.dataset['head'] = head;
    });
  }
  return heads.length;
}

/** The page, in a box. at: the line to begin at
 * @param {HTMLElement} box @param {{ reader: Reader, text: string, name: string, at?: number | undefined,
 * top?: number | undefined, ways?: Ways, focus?: boolean, go?: (id: string) => void }} o */
function mount(box, o) {
  const el = document.createElement('div'), page = document.createElement('article');
  el.className = 'dp';
  el.tabIndex = 0;
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', o.name);
  page.className = 'dp-page';
  page.innerHTML = toHtml(o.reader, o.text, o.ways);
  for (const c of page.querySelectorAll('pre > code')) c.innerHTML = linesOf(c.innerHTML);
  // (a wide table scrolls by itself, and the page does not; in a narrow window it is records, one under another)
  for (const t of page.querySelectorAll('table')) {
    const wide = document.createElement('div');
    wide.className = nameCells(t) > 2 ? 'dp-wide many' : 'dp-wide';
    wide.tabIndex = 0;
    t.replaceWith(wide);
    wide.append(t);
  }
  el.append(page);
  box.append(el);
  const heads = [...page.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  if (o.at != null && o.at >= 0) {
    const h = heads[headingAt(o.text.split('\n'), o.at)];
    if (h) {
      h.classList.add('hot');
// (what is above it gets its true height only when it is first seen, so it is gone to until it is there)
      let tries = 0;
      const goTo = () => {
        const off = h.getBoundingClientRect().top - el.getBoundingClientRect().top - 24, was = el.scrollTop;
        el.scrollTop += off;
        if (++tries < 12 && el.isConnected && (Math.abs(off) > 1 && el.scrollTop !== was || tries < 3)) requestAnimationFrame(goTo);
      };
      goTo();
    }
  } else if (o.top) el.scrollTop = o.top;
  page.addEventListener('click', e => {
    const a = e.target instanceof Element ? e.target.closest('a') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '', id = a.dataset['id'];
    if (id && o.go && !e.metaKey && !e.ctrlKey) { e.preventDefault(); o.go(id); }
    else if (href.startsWith('#')) {
      e.preventDefault();
      const slug = decodeURIComponent(href.slice(1));
      const same = heads.find(h => (h.textContent || '').toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-') === slug);
      (same || page.querySelector('#' + CSS.escape(slug)))?.scrollIntoView({ block: 'start' });
    }
  });
  if (o.focus !== false) el.focus({ preventScroll: true });
  return { get top() { return el.scrollTop; }, close() { el.remove(); } };
}

export { toHtml, headingAt, mount };
