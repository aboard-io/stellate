// Only render text. Preserve the original line numbers for deep links.
const file = new URLSearchParams(location.search).get('file');
const pre = document.querySelector('pre');
document.documentElement.dataset.theme = localStorage.getItem('handbook-theme') || 'light';
const locale = await (await fetch('locale.json')).json();
document.documentElement.style.setProperty('--font', locale.font);
try {
  if (!file || file.split('/').some(part => !part || part === '.' || part === '..')) throw new Error();
  const response = await fetch('sources/' + file.split('/').map(encodeURIComponent).join('/') + '.txt');
  if (!response.ok) throw new Error();
  document.title = file + ' · Stellate SDK';
  document.querySelector('code').textContent = file;
  const fragment = document.createDocumentFragment();
  const lines = (await response.text()).split('\n');
  for (const [i, line] of lines.entries()) {
    const row = document.createElement('span');
    row.id = 'L' + (i + 1);
    const number = document.createElement('a');
    number.href = '#' + row.id;
    number.textContent = String(i + 1);
    row.append(number, line);
    fragment.append(row);
  }
  pre.append(fragment);
  const select = () => {
    const row = document.getElementById(location.hash.slice(1));
    if (!row) return;
    pre.querySelector('.selected')?.classList.remove('selected');
    row.classList.add('selected');
    row.scrollIntoView({ block: 'center' });
  };
  select();
  window.addEventListener('hashchange', select);
} catch {
  pre.textContent = locale.labels.unavailable;
}
