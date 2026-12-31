// Keep English in the static HTML. The app's Fluent runtime loads only the chosen language.
/** @template T @param {T|null|undefined} value */
function siteRequired(value) {
  if (value == null) throw Error('Missing site element or data');
  return value;
}
/** @template {HTMLElement} T @param {string} selector @param {{new():T}} type @param {ParentNode} [root] */
function siteElement(selector, type, root = document) {
  const el = root.querySelector(selector);
  if (!(el instanceof type)) throw Error('Missing '+selector);
  return el;
}
const siteText = S88L10n.t;
// AudioWorklet needs a secure context. Only private LAN previews use the hosted studio.
const lanPreview = !window.isSecureContext && location.protocol === 'http:' &&
  /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
/** @param {string} hash */
function siteApp(hash) {
  const dest = lanPreview ? new URL('https://stellate.app/daw/') : new URL('daw/',location.protocol==='file:'?'https://stellate.app/':location.href);
  dest.hash=hash;
  if (S88L10n.lang()!=='en') dest.searchParams.set('lang',S88L10n.lang());
  return dest.href;
}
// A tour or chapter can set its destination after the initial translation pass.
/** @param {string} path */
function siteDestination(path) {
  if (path.startsWith('daw/#')) return siteApp(path.slice(4));
  const lang = new URLSearchParams(location.search).get('lang');
  if (!lang || !path.includes('.html')) return path;
  const url = new URL(path,location.href);
  url.searchParams.set('lang',lang);
  return url.href;
}
const siteReady = S88L10n.ready().then(() => {
  const page = document.body.dataset.page || 'home';
  /** @param {string} selector */
  const all = selector => [...document.querySelectorAll(selector)].filter(el => el instanceof HTMLElement);
  /** @param {string} s */
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  /** @param {string} key @param {string} original */
  function translate(key, original) {
    const id = 'web-'+key;
    if (window.siteSource) window.siteSource[id] = original;
    return S88L10n.fromSource(id, original);
  }
  // Replace only text, leaving icons, links and the heading punctuation intact.
  /** @param {string} selector @param {string|((el:HTMLElement,i:number)=>string)} key */
  function words(selector,key) {
    all(selector).forEach((el,i)=>{
      const name = typeof key==='function'?key(el,i):key;
      const nodes = [...el.childNodes].filter(n=>n instanceof Text && n.data.trim());
      if (!nodes.length) return;
      const original = nodes.map(n=>(n.textContent ?? '').trim()).join(' ');
      const text = translate(name,original);
      if (text===original) return;
      siteRequired(nodes[0]).textContent=text;
      nodes.slice(1).forEach(n=>n.remove());
      el.querySelectorAll(':scope > br').forEach(br=>br.remove());
    });
  }
  for (const link of all('a[href^="daw/"]')) if (link instanceof HTMLAnchorElement) link.href=siteApp(link.hash);
  for (const el of all('[data-plugin-text]')) {
    el.textContent=siteText('web-plugin-'+el.dataset.pluginText, JSON.parse(el.dataset.args || '{}'));
  }
  words('[data-web]',el=>siteRequired(el.dataset.web));
  words('.examples p',el=>'app-copy-'+slug(siteRequired(siteRequired(el.parentElement).getAttribute('href'))));
  words('title',page+'-window');
  words('header .button,.actions .hot','launch');
  words('footer a:not(.brand)[href="#top"]','top');
  words('footer a[href="index.html"]','back');
  words('.directory a',el=>'directory-'+(el instanceof HTMLAnchorElement && el.hash==='#top'?page:siteRequired(el.getAttribute('href')).slice(5,-5)));
  words('nav a',el=>'nav-'+(el instanceof HTMLAnchorElement ? el.hash.slice(1) : ''));
  words('.intro .eyebrow','studio');
  words('h1',page+'-heading');
  words('.intro p','intro');
  words('[data-watch]','watch');
  words('.poster strong','movie');
  words('.poster .eyebrow','movie-duration');
  words('[data-time]',el=>'chapter-'+slug(siteRequired(el.dataset.time)));
  for (const b of all('[data-action]')) {
    b.dataset.action = translate('action-'+slug(siteRequired(b.dataset.try)),siteRequired(b.dataset.action));
  }
  words('.shortcuts a',el=>'shortcut-'+el.dataset.kind);
  for (const link of all('.shortcuts a')) {
    link.title = translate('directory-'+link.dataset.kind,link.title);
  }
  words('#film summary','film-notes');
  words('#film details p:nth-of-type(1)','movie-story');
  words('#film details p:nth-of-type(2)','production');
  words('.rack-note','rack-note');
  words('.rack-note a','rack-link');
  words('section[id] > .eyebrow',el=>'kicker-'+siteRequired(el.parentElement).id);
  words('section h2',el=>'heading-'+(siteRequired(el.parentElement).id||'more'));
  words('[data-shot]',el=>'shot-'+el.dataset.shot);
  words('[data-shot] span',el=>'caption-'+siteRequired(el.parentElement).dataset.shot);
  const features = ['write','design','machine','record','video','learn'];
  words('.features h3',(_,i)=>'feature-'+features[i]);
  words('.features li a',(_,i)=>'feature-copy-'+features[i]);
  words('.platforms > *',(_,i)=>'platform-'+['web','vst','mac','ios'][i]);
  words('.platforms div small','pending');
  words('.platforms a:first-child small','browser');
  words('.lead .eyebrow','explore');
  words('.lead p',page+'-intro');
  words('.lead p a','downloads');
  words('.filters button','reset');
  words('.filters option:first-child','all');
  for (const el of all('.filters option:not(:first-child)')) {
    if (!(el instanceof HTMLOptionElement)) continue;
    el.value=el.textContent;
    el.textContent=translate(page+'-group-'+slug(el.value),el.value);
  }
  for (const el of all('.result small')) {
    el.dataset.group=el.textContent;
    el.textContent=translate(page+'-group-'+slug(el.dataset.group),el.dataset.group);
  }
  if (typeof rackGroups!=='undefined') for (const [category] of rackGroups) translate('rack-'+slug(category),category);
  for (const el of all('.result h3')) {
    if (page==='source' || page==='synthesis' && siteElement('small',HTMLElement,siteRequired(el.parentElement)).dataset.group==='Methods') {
      el.textContent=translate(page+'-name-'+slug(siteRequired(siteRequired(el.parentElement).dataset.address)),el.textContent);
    }
  }
  for (const el of all('.result p')) {
    el.textContent=el.dataset.copy ? S88L10n.fromSource(el.dataset.copy,el.textContent)
      : translate(page+'-copy-'+slug(siteRequired(siteRequired(el.parentElement).dataset.address)),el.textContent);
  }
  for (const attr of ['aria-label','placeholder','alt','content']) {
    document.querySelectorAll(attr==='content'?'meta[name=description]':'['+attr+']').forEach((el,i)=>{
      const text=el.getAttribute(attr);
      if (text && !el.matches('.beat,.result img')) el.setAttribute(attr,translate(page+'-'+attr+'-'+i,text));
    });
  }
  if (lanPreview) {
    const note = document.createElement('p');
    note.className = 'lan-note';
    note.textContent = siteText('site-lan');
    document.querySelector('.actions, .lead > div')?.after(note);
    for (const link of all('a[href^="https://stellate.app/daw/"]')) link.title = note.textContent;
  }
  const toggle = siteElement('.find-toggle',HTMLButtonElement);
  const menu = document.querySelector('.menu');
  const shortcuts = siteElement('.shortcuts',HTMLElement);
  siteElement('.mast .small',HTMLElement).before(toggle);
  toggle.hidden = false;
  function closeFind() { toggle.setAttribute('aria-expanded','false'); }
  toggle.onclick = () => {
    menu?.setAttribute('aria-expanded','false');
    const opening = toggle.getAttribute('aria-expanded')!=='true';
    toggle.setAttribute('aria-expanded',String(opening));
    if (opening) siteElement('a',HTMLAnchorElement,shortcuts).focus({preventScroll:true});
  };
  document.addEventListener('click',e=>{
    if (!(e.target instanceof Node && toggle.contains(e.target))) closeFind();
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && toggle.getAttribute('aria-expanded')==='true') {
      closeFind();
      toggle.focus();
    }
  });
  document.addEventListener('focusin',e=>{
    if (!(e.target instanceof Node && shortcuts.contains(e.target)) && e.target!==toggle) closeFind();
  });
  // Keep explicit previews (including pseudo-locales) when jumping between pages.
  for (const a of all('a[href*=".html"]')) {
    if (a instanceof HTMLAnchorElement) a.href=siteDestination(a.href);
  }
});
