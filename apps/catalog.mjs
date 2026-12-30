// The ordering is editorial. Read titles, descriptions and colours from each app.
const ids = ['app-builder', 'instrument-factory', 'trading-fours', 'foley-department', 'tiny-opera', 'playable-records'];
const apps = await Promise.all(ids.map((id) => fetch(id + '/app.json').then((r) => r.json())));
for (const [i, app] of apps.entries()) {
  const link = document.createElement('a');
  link.className = 'listing';
  link.href = app.id + '/';
  link.style.setProperty('--accent', app.color);
  link.innerHTML = '<span></span><strong></strong><p></p>↗';
  link.querySelector('span').textContent = String(i + 1).padStart(2, '0');
  link.querySelector('strong').textContent = app.title;
  link.querySelector('p').textContent = app.about;
  document.querySelector('main').append(link);
}
