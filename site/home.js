siteReady.then(() => {
const film = document.querySelector('video');
const poster = document.querySelector('.poster');
const listen = document.querySelector('.listen');
const audio = listen.querySelector('audio');
const message = listen.querySelector('[role=status]');
const clips = [...listen.querySelectorAll('[data-audio]')];
let playing;
function indicate(clip) {
  playing = clip;
  for (const button of clips) {
    button.setAttribute('aria-pressed', String(button===clip));
    button.querySelector('use').setAttribute('href', button===clip?'#pause':'#play');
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
    if (button!==playing || error.name==='AbortError') return;
    stopClip();
    message.textContent = siteText('site-listen-error');
  }
};
audio.onended = stopClip;
audio.onpause = () => { if (audio.paused) indicate(null); };
film.addEventListener('play',stopClip);
window.addEventListener('pagehide',stopClip);
listen.hidden = false;
poster.hidden = false;
film.controls = false;
function watch() {
  stopClip();
  poster.hidden = true;
  film.controls = true;
  film.play().catch(() => film.focus());
}
poster.onclick = watch;
document.querySelector('[data-watch]').addEventListener('click', watch);
film.addEventListener('ended', () => {
  film.controls = false;
  film.load();
  poster.hidden = false;
});
const menu = document.querySelector('.menu');
menu.hidden = false;
menu.onclick = () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});

const picker = document.querySelector('.picker');
const shot = document.querySelector('.shot img');
const viewer = document.querySelector('dialog');
const tourLink = document.querySelector('.tour-open');
const switcher = document.querySelector('.switcher');
const tourSelect = switcher.querySelector('select');
const views = [...picker.children];
for (const view of views) tourSelect.add(new Option(view.firstChild.textContent.trim()));
tourSelect.onchange = () => choose(views[tourSelect.selectedIndex]);
function step(by) { choose(views[(tourSelect.selectedIndex+by+views.length)%views.length]); }
switcher.firstElementChild.onclick = () => step(-1);
switcher.lastElementChild.onclick = () => step(1);
function choose(button) {
  tourSelect.selectedIndex = views.indexOf(button);
  picker.querySelector('[aria-pressed=true]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  const name = button.firstChild.textContent.trim();
  shot.src = 'media/' + button.dataset.shot + '.webp';
  shot.alt = siteText('site-shot-alt',{name});
  document.querySelector('.tour-detail p').textContent = button.querySelector('span').textContent;
  const dest = button.dataset.open;
  tourLink.href = dest.startsWith('daw/#') ? siteApp(dest.slice(4)) : dest;
  tourLink.textContent = siteText('site-tour',{name});
}
for (const button of picker.children) button.onclick = () => choose(button);
choose(picker.querySelector('[aria-pressed=true]'));
const pane = viewer.querySelector('.zoom-pane');
const magnify = viewer.querySelector('.magnify');
function zoom(on) {
  magnify.setAttribute('aria-pressed',String(on));
  pane.classList.toggle('zoomed',on);
  pane.scrollLeft = (pane.scrollWidth-pane.clientWidth)/2;
  pane.scrollTop = (pane.scrollHeight-pane.clientHeight)/2;
}
magnify.onclick = () => zoom(!pane.classList.contains('zoomed'));
pane.onclick = magnify.onclick;
shot.parentElement.onclick = () => {
  const image = viewer.querySelector('img');
  image.alt = shot.alt;
  image.src = shot.src;
  viewer.showModal();
  image.decode().then(()=>zoom(innerWidth<760)).catch(()=>zoom(false));
};
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

// Cues are seconds in the published cut. Seek on the user gesture for mobile playback.
const cues = document.querySelector('.cues');
cues.hidden = false;
function jump(seconds) {
  film.currentTime = Number(seconds);
  watch();
  showChapter();
  film.scrollIntoView({ block: 'center' });
}
for (const chapter of cues.querySelectorAll('button')) {
  chapter.onclick = () => jump(chapter.dataset.time);
}
const tryLink = cues.querySelector('.try');
tryLink.addEventListener('click',()=>film.pause());
const chapters = [...cues.querySelectorAll('[data-time]')];
const chapterSelect = cues.querySelector('select');
chapterSelect.add(new Option('—',''));
for (const chapter of chapters) chapterSelect.add(new Option(chapter.textContent,chapter.dataset.time));
chapterSelect.onchange = () => {
  if (chapterSelect.value) jump(chapterSelect.value);
};
let active;
function showChapter() {
  const current = poster.hidden && chapters.findLast(b => Number(b.dataset.time) <= film.currentTime);
  if (current === active) return;
  if (active) active.removeAttribute('aria-current');
  tryLink.hidden = !current;
  chapterSelect.value = current ? current.dataset.time : '';
  if (current) {
    current.setAttribute('aria-current','time');
    const path = current.dataset.try;
    tryLink.href = path.startsWith('daw/#') ? siteApp(path.slice(4)) : path;
    tryLink.textContent = current.dataset.action + ' ↗';
  }
  active = current;
}
film.addEventListener('play', showChapter);
film.addEventListener('timeupdate', showChapter);
film.addEventListener('ended', showChapter);

const speed = document.querySelector('#speed');
const code = document.querySelector('#spl');
const status = document.querySelector('#copied');
function setSpeed() {
  code.querySelector('strong').textContent = speed.value;
  document.querySelector('output[for=speed]').value = speed.value + ' BPM';
  status.textContent = '';
}
speed.oninput = setSpeed;
setSpeed();
document.querySelector('#copy-code').onclick = async () => {
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.textContent = siteText('site-copy-ok');
  } catch {
    window.getSelection()?.selectAllChildren(code);
    status.textContent = siteText('site-copy-manual');
  }
};

const rackList = document.querySelector('#rack-list');
const rackSearch = document.querySelector('.rack-tools input');
const rackCount = document.querySelector('.rack-tools output');
const expand = document.querySelector('.rack-tools button');
const showMore = document.querySelector('.more-racks');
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
  if (!full) document.querySelector('#racks').scrollIntoView();
};
expand.onclick = () => {
  const open = groups.some(({ group }) => !group.hidden && !group.open);
  if (open && !rackSearch.value.trim()) { full = true; filterRacks(); }
  for (const { group } of groups) group.open = open && !group.hidden;
  updateExpand();
};
filterRacks();
});
