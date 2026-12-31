siteReady.then(() => {
const film = siteElement('video',HTMLVideoElement);
const poster = siteElement('.poster',HTMLElement);
const listen = siteElement('.listen',HTMLElement);
const audio = siteElement('audio',HTMLAudioElement,listen);
const message = siteElement('[role=status]',HTMLElement,listen);
const clips = [...listen.querySelectorAll('button')];
/** @type {HTMLButtonElement|null} */
let playing = null;
/** @param {HTMLButtonElement|null} clip */
function indicate(clip) {
  playing = clip;
  for (const button of clips) {
    button.setAttribute('aria-pressed', String(button===clip));
    siteRequired(button.querySelector('use')).setAttribute('href', button===clip?'#pause':'#play');
  }
}
function stopClip() {
  audio.pause();
  indicate(null);
}
for (const button of clips) button.onclick = async () => {
  message.textContent = '';
  if (button===playing) return stopClip();
  film.pause();
  audio.src = 'media/listen/'+button.dataset.audio+'.m4a';
  indicate(button);
  try { await audio.play(); }
  catch (error) {
    if (button!==playing || error instanceof DOMException && error.name==='AbortError') return;
    stopClip();
    message.textContent = siteText('site-listen-error');
  }
};
audio.onended = stopClip;
audio.onpause = () => { if (audio.paused) indicate(null); };
film.addEventListener('play',stopClip);
function stopPlayback() { stopClip(); film.pause(); }
window.addEventListener('pagehide',stopPlayback);
document.addEventListener('visibilitychange',()=>{ if (document.hidden) stopPlayback(); });
listen.hidden = false;
poster.hidden = false;
film.controls = false;
function watch() {
  stopClip();
  poster.hidden = true;
  film.controls = true;
  film.play().catch(() => { if (film.paused && !playing) film.focus(); });
}
poster.onclick = () => { watch(); film.focus({preventScroll:true}); };
siteElement('[data-watch]',HTMLElement).addEventListener('click', watch);
film.addEventListener('ended', () => {
  film.controls = false;
  film.load();
  poster.hidden = false;
});
const menu = siteElement('.menu',HTMLElement);
const links = siteElement('#links',HTMLElement);
menu.hidden = false;
document.addEventListener('focusin', event => {
  if (event.target !== menu && !(event.target instanceof Node && links.contains(event.target))) {
    menu.setAttribute('aria-expanded','false');
  }
});
menu.onclick = () => {
  const opening = menu.getAttribute('aria-expanded') !== 'true';
  document.querySelector('.find-toggle')?.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-expanded', String(opening));
};
document.addEventListener('click', event => {
  if (!(event.target instanceof Node && menu.contains(event.target))) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});

const picker = siteElement('.picker',HTMLElement);
const shot = siteElement('.shot img',HTMLImageElement);
const viewer = siteElement('dialog',HTMLDialogElement);
const tourLink = siteElement('.tour-open',HTMLAnchorElement);
const switcher = siteElement('.switcher',HTMLElement);
const tourSelect = siteElement('select',HTMLSelectElement,switcher);
const views = [...picker.querySelectorAll('button')];
for (const view of views) tourSelect.add(new Option(siteRequired(view.firstChild?.textContent).trim()));
tourSelect.onchange = () => choose(siteRequired(views[tourSelect.selectedIndex]));
/** @param {number} by */
function step(by) { choose(siteRequired(views[(tourSelect.selectedIndex+by+views.length)%views.length])); }
siteElement('button:first-child',HTMLButtonElement,switcher).onclick = () => step(-1);
siteElement('button:last-child',HTMLButtonElement,switcher).onclick = () => step(1);
/** @param {HTMLButtonElement} button */
function choose(button) {
  tourSelect.selectedIndex = views.indexOf(button);
  siteElement('[aria-pressed=true]',HTMLButtonElement,picker).setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  const name = siteRequired(button.firstChild?.textContent).trim();
  shot.src = 'media/' + button.dataset.shot + '.webp';
  shot.alt = siteText('site-shot-alt',{name});
  siteElement('.tour-detail p',HTMLElement).textContent = siteElement('span',HTMLElement,button).textContent;
  const dest = siteRequired(button.dataset.open);
  tourLink.href = siteDestination(dest);
  tourLink.textContent = siteText('site-tour',{name});
}
for (const button of views) button.onclick = () => choose(button);
choose(siteElement('[aria-pressed=true]',HTMLButtonElement,picker));
const pane = siteElement('.zoom-pane',HTMLElement,viewer);
const magnify = siteElement('.magnify',HTMLButtonElement,viewer);
/** @param {boolean} on */
function zoom(on) {
  magnify.setAttribute('aria-pressed',String(on));
  pane.classList.toggle('zoomed',on);
  pane.scrollLeft = (pane.scrollWidth-pane.clientWidth)/2;
  pane.scrollTop = (pane.scrollHeight-pane.clientHeight)/2;
}
magnify.onclick = () => zoom(!pane.classList.contains('zoomed'));
pane.onclick = magnify.onclick;
siteRequired(shot.parentElement).onclick = () => {
  const image = siteElement('img',HTMLImageElement,viewer);
  image.alt = shot.alt;
  image.src = shot.src;
  viewer.showModal();
  image.decode().then(()=>zoom(innerWidth<760)).catch(()=>zoom(false));
};
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

// Cues are seconds in the published cut. Seek on the user gesture for mobile playback.
const cues = siteElement('.cues',HTMLElement);
cues.hidden = false;
/** @param {string|undefined} seconds */
function jump(seconds) {
  film.currentTime = Number(seconds);
  watch();
  showChapter();
  film.scrollIntoView({ block: 'center' });
}
const chapters = [...cues.querySelectorAll('button')];
for (const chapter of chapters) {
  chapter.onclick = () => jump(chapter.dataset.time);
}
const tryLink = siteElement('.try',HTMLAnchorElement,cues);
tryLink.addEventListener('click',stopPlayback);
const reverseCues = chapters.slice().reverse();
const chapterSelect = siteElement('select',HTMLSelectElement,cues);
const placeholder = new Option(siteText('site-chapter'),'');
placeholder.disabled = true;
chapterSelect.add(placeholder);
for (const chapter of chapters) chapterSelect.add(new Option(chapter.textContent,chapter.dataset.time));
chapterSelect.value = '';
chapterSelect.onchange = () => {
  if (chapterSelect.value) jump(chapterSelect.value);
};
/** @type {HTMLButtonElement|undefined} */
let active;
function showChapter() {
  const current = poster.hidden ? reverseCues.find(b => Number(b.dataset.time) <= film.currentTime) : undefined;
  if (current === active) return;
  if (active) active.removeAttribute('aria-current');
  tryLink.hidden = !current;
  chapterSelect.value = current?.dataset.time ?? '';
  if (current) {
    current.setAttribute('aria-current','time');
    const path = siteRequired(current.dataset.try);
    tryLink.href = siteDestination(path);
    tryLink.textContent = current.dataset.action + ' ↗';
  }
  active = current;
}
film.addEventListener('play', showChapter);
film.addEventListener('timeupdate', showChapter);
film.addEventListener('ended', showChapter);

const speed = siteElement('#speed',HTMLInputElement);
const code = siteElement('#spl',HTMLElement);
const status = siteElement('#copied',HTMLElement);
function setSpeed() {
  siteElement('strong',HTMLElement,code).textContent = speed.value;
  siteElement('output[for=speed]',HTMLOutputElement).value = siteText('site-tempo',{speed:speed.value});
  status.textContent = '';
}
speed.oninput = setSpeed;
setSpeed();
siteElement('#copy-code',HTMLButtonElement).onclick = async () => {
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.textContent = siteText('site-copy-ok');
  } catch {
    window.getSelection()?.selectAllChildren(code);
    status.textContent = siteText('site-copy-manual');
  }
};

const rackList = siteElement('#rack-list',HTMLElement);
const rackSearch = siteElement('.rack-tools input',HTMLInputElement);
const rackCount = siteElement('.rack-tools output',HTMLElement);
const expand = siteElement('.rack-tools button',HTMLElement);
const showMore = siteElement('.more-racks',HTMLElement);
/** @param {string} id @param {string} name */
function preview(id, name) {
  const image = new Image(480,300);
  image.loading = 'lazy';
  image.alt = siteText('site-rack-alt',{name});
  image.src = 'media/racks/' + id + '.webp';
  return image;
}
const groups = rackGroups.map(([category, racks]) => {
  const [[base, title, about]] = racks;
  const group = document.createElement('details');
  const heading = document.createElement('summary');
  const count = document.createElement('span');
  const description = document.createElement('span');
  description.className = 'description';
  description.dataset.copy = 'catalog-card-rack-'+base;
  description.textContent = S88L10n.fromSource(description.dataset.copy,about);
  heading.append(preview(base,title), title, description, count);
  group.append(heading);
  const items = racks.map(([id, name, about, picture]) => {
    const link = document.createElement('a');
    link.href = siteApp('#rack:' + id + '/in');
    const label = document.createElement('strong');
    label.textContent = id === base ? siteText('site-open-patch',{name}) : name;
    const copy = document.createElement('span');
    copy.dataset.copy = 'catalog-card-rack-'+id;
    copy.textContent = S88L10n.fromSource(copy.dataset.copy,about);
    if (picture && id !== base) link.append(preview(id,name));
    link.append(label);
    if (id !== base) link.append(copy);
    group.append(link);
    return { link, text: [category, title, name, id, about, description.textContent, copy.textContent].join(' ').toLowerCase() };
  });
  rackList.append(group);
  return { group, items, count, category };
});

let full = false;
function updateExpand() {
  const allOpen = groups.every(({ group }) => group.hidden || group.open);
  expand.textContent = siteText(allOpen?'site-collapse':'site-expand');
}
function filterRacks() {
  const words = rackSearch.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let total = 0;
  groups.forEach(({ group, items, count, category }, index) => {
    let matches = 0;
    for (const { link, text } of items) {
      link.hidden = !words.every(word => text.includes(word));
      if (!link.hidden) matches++;
    }
    count.textContent = items.length === 1 ? S88L10n.fromSource('web-rack-'+category.toLowerCase().replaceAll(' ','-'),category) : siteText('site-sounds',{count:matches});
    total += matches;
    group.hidden = !matches || (!words.length && !full && index >= 12);
    group.open = !!matches && !!words.length;
  });
  rackCount.textContent = total ? siteText('site-racks',{count:total}) : siteText('site-empty');
  expand.hidden = !total;
  showMore.hidden = !!words.length;
  showMore.textContent = full ? siteText('site-featured') : siteText('site-all',{count:groups.length});
  updateExpand();
}
rackSearch.oninput = filterRacks;
rackList.addEventListener('toggle', updateExpand, true);
showMore.onclick = () => {
  full = !full;
  filterRacks();
  if (!full) siteElement('#racks',HTMLElement).scrollIntoView();
};
expand.onclick = () => {
  const open = groups.some(({ group }) => !group.hidden && !group.open);
  if (open && !rackSearch.value.trim()) { full = true; filterRacks(); }
  for (const { group } of groups) group.open = open && !group.hidden;
  updateExpand();
};
filterRacks();
});
