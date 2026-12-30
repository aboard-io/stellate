siteReady.then(() => {
const filters = document.querySelector('.filters');
const search = filters.querySelector('input');
const category = filters.querySelector('select');
const count = filters.querySelector('output');
const clean = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const entries = [...document.querySelectorAll('.result')].map(link => ({
  link, group:link.querySelector('small').dataset.group,
  text:clean([...link.children].map(child=>child.textContent).join(' ')+' '+link.dataset.tags)
}));
function update() {
  const words = clean(search.value).trim().split(/\s+/);
  let visible = 0;
  for (const {link,group,text} of entries) {
    link.hidden = (category.value && category.value!==group) || !words.every(word=>text.includes(word));
    if (!link.hidden) visible++;
  }
  count.textContent = visible ? siteText('site-results',{count:visible}) : siteText('site-search-empty');
  const params = new URLSearchParams();
  if (search.value) params.set('q',search.value);
  if (category.value) params.set('group',category.value);
  const url = new URL(location.href);
  url.hash = params.toString();
  if (url.href !== location.href) history.replaceState(null,'',url);
}
function restore() {
  const params = new URLSearchParams(location.hash.slice(1));
  search.value = params.get('q') || '';
  category.value = params.get('group') || '';
  if (category.selectedIndex<0) category.selectedIndex=0;
  update();
}
function filter() {
  // The sticky element's own offset moves with the viewport. Anchor to the preceding section.
  const top = filters.previousElementSibling.getBoundingClientRect().bottom;
  const mast = document.querySelector('.mast').offsetHeight;
  if (top < mast) window.scrollBy(0,top-mast);
  update();
}
search.oninput = category.onchange = filter;
filters.querySelector('button').onclick = ()=>{
  search.value = category.value = '';
  search.focus({preventScroll:true});
  filter();
};
document.querySelectorAll('a[href="#top"]').forEach(link=>link.onclick = event=>{
  event.preventDefault();
  window.scrollTo(0,0);
});
filters.hidden = false;
restore();
});
