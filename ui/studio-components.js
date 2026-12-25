// DOM primitives shared by SPL mountNode and interactive editors.
(() => {
'use strict';
const icons = {
  sound:'M2 12h3l3-8 4 16 4-13 3 5h3', links:'M6 5h12M6 19h12M6 5l12 14M5 3v4M19 17v4',
  env:'M2 20 7 4l5 8h6l4 8', filter:'M2 8h9q4-8 6 2l4 10', cube:'M12 2 3 7v10l9 5 9-5V7L12 2m-9 5 9 5 9-5m-9 5v10',
  loop:'M7 7h10a5 5 0 0 1 5 5v1M17 17H7a5 5 0 0 1-5-5v-1M10 4 7 7l3 3m4 4 3 3-3 3',
  rewind:'M5 4v16M19 5 8 12l11 7Z', energy:'M2 17 8 8l5 6 8-11M2 21h20',
  learn:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  play:'M6 4v16l13-8Z',
  stop:'M5 5h14v14H5Z', plus:'M12 4v16M4 12h16', compact:'M3 4h18M3 20h18M8 9l4 4 4-4',
  copy:'M8 8h12v13H8ZM15 5V3H3v13h2', trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  edit:'M4 20l1-5L17 3l4 4L9 19ZM14 6l4 4', steps:'M2 19h6v-5h6V9h7V4',
  undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8', redo:'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
  video:'M3 5h13v14H3ZM16 10l5-3v10l-5-3', library:'M4 4v16M9 4v16M14 5l5 15',
  perform:'M3 5h18v14H3ZM9 5v14M15 5v14M6 5v7M12 5v7',
  tools:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4ZM13 14v6h4v-6Z',
  shuffle:'M3 6h4l10 12h4m-3-3 3 3-3 3M3 18h4l3-4m4-4 3-4h4m-3-3 3 3-3 3',
};
function icon(parent, key) {
  if (!Object.hasOwn(icons,key)) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','ds-icon');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path = document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d', icons[key]);
  svg.append(path); parent.prepend(svg);
}
function lfoActive(patch,index){
  const src=[2,3,12,13][index];
  return !!src && patch?.lfo?.[index]?.depth!==0 && !!patch?.mod?.some(
    r=>r?.amt && r.dst && r.dst!=='OFF' && (r.src===src || r.via===src)
  ) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
window.S88Studio = {icon,lfoActive};
})();
