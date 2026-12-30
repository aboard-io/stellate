siteReady.then(() => {
const film = siteElement('video',HTMLVideoElement);
const poster = siteElement('.poster',HTMLElement);
poster.hidden = false;
film.controls = false;
function watch() {
  poster.hidden = true;
  film.controls = true;
  film.play().catch(() => film.focus());
}
poster.onclick = watch;
siteElement('[data-watch]',HTMLElement).addEventListener('click', watch);
film.addEventListener('ended', () => {
  film.controls = false;
  film.load();
  poster.hidden = false;
});
const menu = siteElement('.menu',HTMLElement);
menu.hidden = false;
menu.onclick = () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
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
for (const button of picker.children) {
  if (!(button instanceof HTMLElement)) continue;
  button.onclick = () => {
    siteElement('[aria-pressed=true]',HTMLElement, picker).setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    shot.src = 'media/' + button.dataset.shot + '.webp';
    shot.alt = siteText('site-shot-alt',{name:button.firstChild?.textContent ?? ''});
  };
}
siteRequired(shot.parentElement).onclick = () => {
  const image = siteElement('img',HTMLImageElement, viewer);
  image.alt = shot.alt;
  image.src = shot.src;
  viewer.showModal();
};
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

// Cues are seconds in the published cut. Seek on the user gesture for mobile playback.
const cues = siteElement('.cues',HTMLElement);
cues.hidden = false;
/** @param {string|undefined} seconds */
function jump(seconds) {
  film.currentTime = Number(seconds);
  watch();
  film.scrollIntoView({ block: 'center' });
}
for (const chapter of cues.querySelectorAll('button')) {
  chapter.onclick = () => jump(chapter.dataset.time);
}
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
  if (open) { full = true; filterRacks(); }
  for (const { group } of groups) group.open = open && !group.hidden;
  updateExpand();
};
filterRacks();
});
