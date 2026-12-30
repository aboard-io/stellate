// Keep English in the static HTML. The app's Fluent runtime loads only the chosen language.
const siteText = S88L10n.t;
// AudioWorklet needs a secure context. Only private LAN previews use the hosted studio.
const lanPreview = !window.isSecureContext && location.protocol === 'http:' &&
  /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
function siteApp(hash) {
  const dest = lanPreview ? new URL('https://3.stellate.app/') : new URL('daw/',location.protocol==='file:'?'https://stellate.app/':location.href);
  dest.hash=hash;
  if (S88L10n.lang()!=='en') dest.searchParams.set('lang',S88L10n.lang());
  return dest.href;
}
const siteReady = S88L10n.ready().then(() => {
  const page = document.body.dataset.page || 'home';
  const all = selector => document.querySelectorAll(selector);
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  function translate(key, original) {
    const id = 'web-'+key;
    if (window.siteSource) window.siteSource[id] = original;
    return S88L10n.fromSource(id, original);
  }
  // Replace only text, leaving icons, links and the heading punctuation intact.
  function words(selector,key) {
    all(selector).forEach((el,i)=>{
      const name = typeof key==='function'?key(el,i):key;
      const nodes = [...el.childNodes].filter(n=>n.nodeType===3 && n.textContent.trim());
      if (!nodes.length) return;
      const original = nodes.map(n=>n.textContent.trim()).join(' ');
      const text = translate(name,original);
      if (text===original) return;
      nodes[0].textContent=text;
      nodes.slice(1).forEach(n=>n.remove());
      el.querySelectorAll(':scope > br').forEach(br=>br.remove());
    });
  }
  for (const link of all('a[href^="daw/"]')) link.href=siteApp(link.hash);
  words('[data-web]',el=>el.dataset.web);
  words('.examples p',el=>'app-copy-'+slug(el.parentElement.getAttribute('href')));
  words('title',page+'-window');
  words('header .button,.actions .hot','launch');
  words('footer a:not(.brand)[href="#top"]','top');
  words('footer a[href="index.html"]','back');
  words('.directory a',el=>'directory-'+(el.hash==='#top'?page:el.getAttribute('href').slice(5,-5)));
  words('nav a',el=>'nav-'+el.hash.slice(1));
  words('.intro .eyebrow','studio');
  words('h1',page+'-heading');
  words('.intro p','intro');
  words('[data-watch]','watch');
  words('.poster strong','movie');
  words('.poster .eyebrow','movie-duration');
  words('[data-time]',el=>'chapter-'+slug(el.dataset.time));
  for (const b of all('[data-action]')) {
    b.dataset.action = translate('action-'+slug(b.dataset.try),b.dataset.action);
  }
  words('.shortcuts a',el=>'shortcut-'+el.dataset.kind);
  words('#film summary','film-notes');
  words('#film details p:nth-of-type(1)','movie-story');
  words('#film details p:nth-of-type(2)','production');
  words('.rack-note','rack-note');
  words('.rack-note a','rack-link');
  words('section[id] > .eyebrow',el=>'kicker-'+el.parentElement.id);
  words('section h2',el=>'heading-'+(el.parentElement.id||'more'));
  words('[data-shot]',el=>'shot-'+el.dataset.shot);
  words('[data-shot] span',el=>'caption-'+el.parentElement.dataset.shot);
  const features = ['write','design','machine','record','video','learn'];
  words('.features h3',(_,i)=>'feature-'+features[i]);
  words('.features li a',(_,i)=>'feature-copy-'+features[i]);
  words('.platforms > *',(_,i)=>'platform-'+['web','vst','mac','ios'][i]);
  words('.platforms div small','pending');
  words('.platforms a small','browser');
  words('.lead .eyebrow','explore');
  words('.lead p',page+'-intro');
  words('.lead p a','downloads');
  words('.filters button','reset');
  words('.filters option:first-child','all');
  for (const el of all('.filters option:not(:first-child)')) {
    el.value=el.textContent;
    el.textContent=translate(page+'-group-'+slug(el.value),el.value);
  }
  for (const el of all('.result small')) {
    el.dataset.group=el.textContent;
    el.textContent=translate(page+'-group-'+slug(el.dataset.group),el.dataset.group);
  }
  if (typeof rackGroups!=='undefined') for (const [category] of rackGroups) translate('rack-'+slug(category),category);
  for (const el of all('.result h3')) {
    if (page==='source' || page==='synthesis' && el.parentElement.querySelector('small').dataset.group==='Methods') {
      el.textContent=translate(page+'-name-'+slug(el.parentElement.dataset.address),el.textContent);
    }
  }
  for (const el of all('.result p')) {
    el.textContent=el.dataset.copy ? S88L10n.fromSource(el.dataset.copy,el.textContent)
      : translate(page+'-copy-'+slug(el.parentElement.dataset.address),el.textContent);
  }
  for (const attr of ['aria-label','placeholder','alt','content']) {
    all(attr==='content'?'meta[name=description]':'['+attr+']').forEach((el,i)=>{
      const text=el.getAttribute(attr);
      if (text && !el.matches('.beat,.result img')) el.setAttribute(attr,translate(page+'-'+attr+'-'+i,text));
    });
  }
  if (lanPreview) {
    const note = document.createElement('p');
    note.className = 'lan-note';
    note.textContent = siteText('site-lan');
    document.querySelector('.actions, .lead > div')?.after(note);
    for (const link of all('a[href^="https://3.stellate.app/"]')) link.title = note.textContent;
  }
  const toggle = document.querySelector('.find-toggle');
  const menu = document.querySelector('.menu');
  const shortcuts = document.querySelector('.shortcuts');
  document.querySelector('.mast .small').before(toggle);
  toggle.hidden = false;
  function closeFind() { toggle.setAttribute('aria-expanded','false'); }
  toggle.onclick = () => {
    menu?.setAttribute('aria-expanded','false');
    const opening = toggle.getAttribute('aria-expanded')!=='true';
    toggle.setAttribute('aria-expanded',String(opening));
    if (opening) shortcuts.querySelector('a').focus({preventScroll:true});
  };
  document.addEventListener('click',e=>{
    if (!toggle.contains(e.target)) closeFind();
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && toggle.getAttribute('aria-expanded')==='true') {
      closeFind();
      toggle.focus();
    }
  });
  document.addEventListener('focusin',e=>{
    if (!shortcuts.contains(e.target) && e.target!==toggle) closeFind();
  });
  // Keep explicit previews (including pseudo-locales) when jumping between pages.
  const lang = new URLSearchParams(location.search).get('lang');
  if (lang) for (const a of all('a[href*=".html"]')) {
    const url = new URL(a.href);
    url.searchParams.set('lang',lang);
    a.href=url.href;
  }
});
