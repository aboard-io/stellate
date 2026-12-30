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
