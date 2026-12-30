const film = document.querySelector('video');
const poster = document.querySelector('.poster');
poster.hidden = false;
film.controls = false;
function watch() {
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
for (const button of picker.children) {
  button.onclick = () => {
    picker.querySelector('[aria-pressed=true]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    shot.src = 'media/' + button.dataset.shot + '.webp';
    shot.alt = button.firstChild.textContent + ' in Stellate 88';
  };
}
shot.parentElement.onclick = () => {
  const image = viewer.querySelector('img');
  image.alt = shot.alt;
  image.src = shot.src;
  viewer.showModal();
};
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

// Cues are seconds in the published cut. Seek on the user gesture for mobile playback.
const cues = document.querySelector('.cues');
cues.hidden = false;
function jump(seconds) {
  film.currentTime = Number(seconds);
  watch();
  film.scrollIntoView({ block: 'center' });
}
for (const chapter of cues.querySelectorAll('button')) {
  chapter.onclick = () => jump(chapter.dataset.time);
}
const program = cues.querySelector('select');
program.onchange = () => {
  if (program.value) jump(program.value);
  program.value = '';
};

const rackList = document.querySelector('#rack-list');
const rackSearch = document.querySelector('.rack-tools input');
const rackCount = document.querySelector('.rack-tools output');
const expand = document.querySelector('.rack-tools button');
const showMore = document.querySelector('.more-racks');
function preview(id, name) {
  const image = new Image(480,300);
  image.loading = 'lazy';
  image.alt = name + ' rack panel';
  image.src = 'media/racks/' + id + '.webp';
  return image;
}
const groups = rackGroups.map(([category, racks]) => {
  const [[base, title]] = racks;
  const group = document.createElement('details');
  const heading = document.createElement('summary');
  const count = document.createElement('span');
  heading.append(preview(base,title), title, count);
  group.append(heading);
  const items = racks.map(([id, name, about, picture]) => {
    const link = document.createElement('a');
    link.href = 'https://3.stellate.app/#rack:' + id + '/in';
    const label = document.createElement('strong');
    label.textContent = id === base ? 'Open ' + name : name;
    if (picture && id !== base) link.append(preview(id,name));
    link.append(label, about);
    group.append(link);
    return { link, text: [category, title, name, id, about].join(' ').toLowerCase() };
  });
  rackList.append(group);
  return { group, items, count, category };
});

let full = false;
function updateExpand() {
  const allOpen = groups.every(({ group }) => group.hidden || group.open);
  expand.textContent = allOpen ? 'Collapse all' : 'Expand all';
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
    count.textContent = items.length === 1 ? category : matches + (matches === 1 ? ' sound' : ' sounds');
    total += matches;
    group.hidden = !matches || (!words.length && !full && index >= 12);
    group.open = !!matches && !!words.length;
  });
  rackCount.textContent = total ? total + (total === 1 ? ' rack or patch' : ' racks and patches') : 'No matches. Try another sound.';
  expand.hidden = !total;
  showMore.hidden = !!words.length;
  showMore.textContent = full ? 'Show featured racks' : 'Browse all ' + groups.length + ' racks';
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
  if (open) { full = true; filterRacks(); }
  for (const { group } of groups) group.open = open && !group.hidden;
  updateExpand();
};
filterRacks();
