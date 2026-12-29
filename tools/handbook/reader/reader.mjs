const $ = selector => document.querySelector(selector);
const element = (name, text = '') => {
  const node = document.createElement(name);
  node.textContent = text;
  return node;
};
const link = (text, href) => Object.assign(element('a', text), { href });
async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url);
  return response;
}

const [locale, index] = await Promise.all(['locale.json', 'index.json'].map(async file => (await get(file)).json()));
const t = locale.labels;
const groupLabel = group => t[group.toLowerCase()] ?? group;
const root = document.documentElement;
root.dir = locale.dir;
root.lang = locale.tag;
root.style.setProperty('--font', locale.font);
root.dataset.theme = localStorage.getItem('handbook-theme') || 'light';
$('#theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('handbook-theme', root.dataset.theme);
};
for (const node of document.querySelectorAll('[data-text]')) node.textContent = t[node.dataset.text];
for (const node of document.querySelectorAll('[data-label]')) {
  node.setAttribute('aria-label', t[node.dataset.label]);
  node.title = t[node.dataset.label];
}

const nav = $('#nav');
const article = $('article');
const dialog = $('dialog');
const query = $('dialog #query');
const groups = Map.groupBy(index, item => item.group);
const entries = new Map(index.map((item, i) => [item.id, { ...item, next: index[i + 1] }]));
for (const [group, pages] of groups) {
  const list = element('details');
  list.open = group === 'Guides' || group === 'Manual' || group === 'Kits';
  const title = element('summary', groupLabel(group));
  list.append(title);
  for (const [part, chapters] of Map.groupBy(pages, page => page.part)) {
    const section = part ? element('details') : list;
    if (part) {
      section.append(element('summary', part));
      list.append(section);
    }
    for (const { id, title } of chapters) {
      const item = link(title, '#/' + id);
      item.dataset.page = id;
      section.append(item);
    }
  }
  nav.append(list);
}
function menu(open) {
  nav.classList.toggle('open', open);
  $('#menu').setAttribute('aria-expanded', String(open));
}
$('#menu').onclick = () => menu(!nav.classList.contains('open'));
nav.onclick = event => { if (event.target.closest('a')) menu(false); };

async function copy(button, read) {
  const original = button.textContent;
  button.disabled = true;
  try {
    await navigator.clipboard.writeText(await read());
    button.textContent = t.copied;
  } catch {
    button.textContent = t['copy-error'];
  }
  setTimeout(() => { button.textContent = original; button.disabled = false; }, 1800);
}

// A family of phase-shifted waves. Draw once at the width of the opening panel.
function hero() {
  const panel = element('div');
  panel.className = 'hero';
  const waves = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  waves.setAttribute('viewBox', '0 0 400 210');
  waves.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 44; i++) {
    const curve = document.createElementNS(waves.namespaceURI, 'path');
    const points = [];
    for (let x = 0; x <= 400; x += 2) {
      const amplitude = 80 * Math.sin(x / 415 * Math.PI) ** 1.5;
      const y = 105 + amplitude * Math.sin(x / 34 - i / 17) + (i - 22) * 0.95;
      points.push(x + ',' + y.toFixed(1));
    }
    curve.setAttribute('d', 'M' + points.join('L'));
    waves.append(curve);
  }
  panel.append(article.querySelector('h1'), article.querySelector('p'), waves);
  article.prepend(panel);
}

let active;
let sequence = 0;
let sections = [];
let highlight;
function updateToc() {
  let current = sections[0];
  for (const entry of sections) {
    if (entry.heading.getBoundingClientRect().top > 120) break;
    current = entry;
  }
  if (highlight !== current?.link) {
    highlight?.removeAttribute('aria-current');
    highlight = current?.link;
    highlight?.setAttribute('aria-current', 'location');
  }
}
window.addEventListener('scroll', updateToc, { passive: true });

function show(page, html) {
  const { title, group, id, next } = page;
  document.title = title + ' · Stellate SDK';
  $('#crumb').textContent = [groupLabel(group), page.part, title].filter(Boolean).join('   /   ');
  $('aside #source').href = page.view;
  const file = 'pages/' + id + '.md';
  $('aside #markdown').href = file;
  $('#copy-page').onclick = () => copy($('#copy-page span'), async () => (await get(file)).text());
  $('footer #top').href = '#/' + id;
  $('footer #next').textContent = next ? t.next + '   ·   ' + next.title + (root.dir === 'rtl' ? ' ←' : ' →') : '';
  $('footer #next').href = next ? '#/' + next.id : '#/start';
  nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const selected = nav.querySelector('[data-page="' + id + '"]');
  for (let parent = selected.parentNode; parent !== nav; parent = parent.parentNode) parent.open = true;
  selected.setAttribute('aria-current', 'page');
  const rect = selected.getBoundingClientRect();
  if (rect.top < 70 || rect.bottom > innerHeight) nav.scrollTop = selected.offsetTop - nav.clientHeight / 3;
  // Only compiled markdown-it output goes here. Raw HTML is disabled at build time.
  article.innerHTML = html;
  // A partially translated page can mix English prose, Arabic and API names.
  for (const node of article.querySelectorAll('h1,h2,h3,h4,p,ul,ol,td,th')) node.dir = 'auto';
  if (id === 'start') hero();
  for (const table of article.querySelectorAll('table')) {
    const wrap = element('div');
    wrap.className = 'table';
    table.replaceWith(wrap);
    wrap.append(table);
  }
  for (const block of article.querySelectorAll('pre')) {
    const code = block.querySelector('code');
    const toolbar = element('div');
    toolbar.className = 'toolbar';
    const language = code.className.replace('language-', '');
    toolbar.append(element('span', ({ js: 'JavaScript', ts: 'TypeScript', sh: t.shell })[language] || language.toUpperCase()));
    const button = element('button', t.copy);
    button.onclick = () => copy(button, () => code.textContent);
    toolbar.append(button);
    block.before(toolbar);
    block.dir = 'ltr';
  }
  const headings = [...article.querySelectorAll('h2,h3')];
  sections = headings.filter(h => headings.length < 50 || h.tagName === 'H2').map(heading => ({
    heading, link: link(heading.textContent, '#/' + id + '/' + heading.id),
  }));
  $('aside #toc').replaceChildren(...sections.map(s => s.link));
  active = id;
}

async function navigate() {
  const turn = ++sequence;
  const [, id = 'start', slug] = location.hash.split('/');
  const page = entries.get(id);
  menu(false);
  try {
    if (!page) throw new Error(id);
    if (active !== page.id) {
      const html = await (await get('pages/' + page.id + '.html')).text();
      if (turn !== sequence) return;
      show(page, html);
    }
    const section = slug && [...article.querySelectorAll('[id]')].find(h => h.id === decodeURIComponent(slug));
    if (section) section.scrollIntoView();
    else window.scrollTo(0, 0);
    if (turn > 1) article.focus({ preventScroll: true });
    updateToc();
  } catch (error) {
    console.error(error);
    active = null;
    article.replaceChildren(element('p', t.unavailable), link('Stellate SDK', '#/start'));
  }
}
window.addEventListener('hashchange', navigate);
$('.skip').onclick = event => { event.preventDefault(); article.focus(); };
$('footer #top').onclick = () => window.scrollTo(0, 0);
await navigate();

let worker;
function search() {
  const input = query.value.trim();
  $('dialog #results').replaceChildren();
  $('dialog #status').textContent = input ? t.searching : '';
  if (!input) return;
  if (!worker) {
    worker = new Worker('worker.mjs', { type: 'module' });
    worker.onerror = () => { $('dialog #status').textContent = t.unavailable; worker = null; };
    worker.onmessage = ({ data }) => {
      if (query.value.trim() !== data.query) return;
      $('dialog #status').textContent = data.failed ? t.unavailable : data.hits.length ? '' : t.empty;
      $('dialog #results').replaceChildren(...(data.hits || []).map(hit => {
        const row = link('', '#/' + hit.id);
        row.append(element('small', groupLabel(hit.group) + '  /  ' + hit.title),
          element('strong', hit.heading), element('span', hit.excerpt));
        row.onclick = () => { dialog.close(); if (location.hash === row.hash) navigate(); };
        return row;
      }));
    };
  }
  worker.postMessage(input);
}
query.placeholder = t.search;
query.oninput = search;
$('kbd').textContent = /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
$('#search').onclick = () => { dialog.showModal(); query.select(); };
dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') menu(false);
  if ((e.key === '/' && !dialog.open) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
    e.preventDefault();
    $('#search').click();
  }
  if (!dialog.open || e.isComposing) return;
  const rows = [query, ...document.querySelectorAll('#results a')];
  if (e.key === 'Enter' && e.target === query) {
    e.preventDefault();
    rows[1]?.click();
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    rows[(rows.indexOf(e.target) + rows.length + (e.key === 'ArrowUp' ? -1 : 1)) % rows.length].focus();
  }
});
