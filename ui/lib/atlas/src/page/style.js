// @ts-check
// HOW THE SHELLS LOOK: one sheet of rules, in a layer, so that a page's own rules win. Every color, corner and font in it is
// a variable that the theme sets on the atlas (src/look/css.js). Sizes are in --u, a px that grows with the type. MIT
const CSS = `@layer zoom-atlas {
.za{--za-type:1;--u:calc(1px*var(--za-type));--hit:36px;--shade:rgb(0 0 0/.45);color-scheme:var(--za-scheme);position:relative;overflow:hidden;isolation:isolate;background:var(--za-color-ground);color:var(--za-color-ink);
  font:var(--za-type-weight-note) calc(15*var(--u))/var(--za-type-line) var(--za-type-text);-webkit-text-size-adjust:100%;text-align:start}
.za[data-big]{--hit:var(--za-space-target)}
.za *,.za ::before,.za ::after{box-sizing:border-box}
.za :focus-visible{outline:var(--za-shape-focus) solid var(--za-color-focus);outline-offset:2px}
.za [hidden]{display:none!important}
.za-sign{width:calc(20*var(--u));height:calc(20*var(--u));flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.za-out{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

.za button,.za input,.za select,.za textarea{font:inherit;color:inherit;letter-spacing:inherit;margin:0}
.za-b{display:inline-flex;align-items:center;justify-content:center;gap:calc(7*var(--u));min-height:max(var(--hit),calc(34*var(--u)));min-width:max(var(--hit),calc(34*var(--u)));padding:0 calc(12*var(--u));
  border:var(--za-shape-edge) solid transparent;border-radius:var(--za-shape-corner);background:none;
  cursor:pointer;white-space:normal;-webkit-tap-highlight-color:transparent;flex:none}
.za-b.sq{padding:0}
.za-b.edged{border-color:var(--za-color-edge);background:var(--za-color-surface)}
.za-b.main{background:var(--za-color-accent);color:var(--za-color-on-accent);font-weight:var(--za-type-weight-opens)}
.za-b[aria-pressed=true],.za-b[aria-expanded=true]{background:var(--za-color-well)}
.za-b[aria-disabled=true]{color:var(--za-color-soft);cursor:default}
@media(hover:hover){.za-b:not([aria-disabled=true],.main):hover{background:var(--za-color-well)}}

.za-command-view{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,calc(270*var(--u))),1fr));align-content:start;gap:calc(12*var(--u));padding:calc(12*var(--u))}
.za-command-view .za-command{align-content:start;border:var(--za-shape-edge) solid var(--za-color-edge);border-radius:calc(8*var(--u))}
.za-command,.za-command>div,.za-command label{display:grid;gap:calc(8*var(--u));min-width:0;overflow-wrap:anywhere}
.za-command{gap:calc(14*var(--u));padding:calc(16*var(--u))}
.za-command label:has([type=checkbox]){grid-template-columns:1fr auto;align-items:center;min-height:var(--hit)}
.za-command :is(input,select,textarea){min-width:0;min-height:var(--hit);padding:0 calc(8*var(--u));border:var(--za-shape-edge) solid var(--za-color-edge);border-radius:var(--za-shape-corner);background:var(--za-color-ground)}
.za-command input[type=checkbox]{width:calc(20*var(--u));accent-color:var(--za-color-accent)}
.za-command textarea{min-height:calc(90*var(--u));padding-block:calc(8*var(--u));resize:vertical}
.za-command button[aria-disabled=true],.za-command button[aria-pressed=true]{background:var(--za-color-well);color:var(--za-color-ink)}
.za-command [role=status]{color:var(--za-color-soft)}
.za-f{position:absolute;left:0;top:0;display:flex;flex-direction:column;background:var(--za-color-surface);overflow:hidden;contain:layout paint}
.za-f.rest{visibility:hidden;pointer-events:none}
.za-f[data-from=place]{touch-action:pan-x pan-y}
.za-f.rest.under{visibility:visible}
.za-letgo{position:absolute;left:50%;transform:translateX(-50%);z-index:60;padding:8px 14px;border-radius:var(--za-shape-corner-round);background:var(--za-color-ink);color:var(--za-color-surface);pointer-events:none}
.za-letgo[hidden]{display:none}
.za-f.framed{border-radius:var(--za-shape-corner-large);box-shadow:var(--za-shape-lift)}
.za-f[data-in=side]{background:var(--za-color-ground)}
.za-f.edge-l{border-left:var(--za-shape-edge) solid var(--za-color-line)}
.za-f.edge-t{border-top:var(--za-shape-edge) solid var(--za-color-line)}
.za-f.bare>.za-h{display:none}
.za-h{display:flex;align-items:start;gap:4px;min-height:min(48px,33%);
  max-height:33%;overflow:auto;padding:0 4px;flex:none;
  border-bottom:var(--za-shape-edge) solid var(--za-color-line)}
.za-h.small{padding-left:calc(4*var(--u))}
.za-h h2{margin:0;text-transform:var(--za-type-case);letter-spacing:var(--za-type-tracking);
  font-size:calc(16*var(--u));font-weight:var(--za-type-weight-opens);line-height:1.25;padding-block:6px;
  outline-offset:-2px}
.za-h .held{color:var(--za-color-warn);font-size:calc(13*var(--u));margin-left:4px}
.za-h .held::before{content:"";display:inline-block;width:8px;height:8px;border-radius:var(--za-shape-corner-round);background:currentColor;margin-right:6px}
.za-h h2:focus{outline:var(--za-shape-focus) solid var(--za-color-focus)}
.za-h h2,.za-h .held{overflow-wrap:anywhere;min-width:0}
.za-gap{flex:1}
.za-of{font-weight:var(--za-type-weight-opens);overflow-wrap:anywhere;min-width:0;align-self:center;padding:0 8px}
.za-h:has(>.za-of){flex-wrap:wrap}
.za-tabs{display:flex;flex-wrap:wrap;align-self:stretch;min-width:0}
.za-tabs button{position:relative;border:0;background:none;padding:0 8px;min-width:var(--hit);
  min-height:var(--hit);cursor:pointer;white-space:normal;color:var(--za-color-soft);outline-offset:-4px}
.za-tabs button[aria-selected=true]{color:var(--za-color-ink);font-weight:var(--za-type-weight-opens)}
.za-tabs button[aria-selected=true]::after{content:"";position:absolute;left:calc(12*var(--u));right:calc(12*var(--u));bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--za-color-accent)}
.za-in{flex:1;min-height:0;min-width:0;position:relative;overflow:hidden auto;overflow-wrap:anywhere;
  overscroll-behavior:contain;container-type:inline-size}
.za-shade{position:absolute;background:var(--shade)}
.za-grip{position:absolute;touch-action:none;z-index:8;outline-offset:-3px}
.za-grip.wide{width:24px;margin-left:-12px;cursor:col-resize}
.za-grip.tall{height:24px;margin-top:-12px;cursor:row-resize}
@media(hover:hover){.za-grip.wide:hover{background:linear-gradient(90deg,transparent 4px,var(--za-color-accent) 4px 7px,transparent 7px)}.za-grip.tall:hover{background:linear-gradient(transparent 4px,var(--za-color-accent) 4px 7px,transparent 7px)}}
.za-bad{padding:24px;max-width:60ch}

.za-bar{display:flex;align-items:center;gap:4px;height:100%;padding:0 4px;
  border-bottom:var(--za-shape-edge) solid var(--za-color-line);background:var(--za-color-surface);overflow:hidden}
.za-bar .where{display:flex;align-items:center;min-width:0;flex:0 1 auto;overflow:hidden}
.za-bar .where button{border:0;background:none;cursor:pointer;padding:0 6px;min-height:var(--hit);
  min-width:var(--hit);white-space:nowrap;flex:none;border-radius:var(--za-shape-corner);
  color:var(--za-color-soft);outline-offset:-3px}
.za-bar .where button:last-child{color:var(--za-color-ink);font-weight:var(--za-type-weight-opens)}
.za-bar .where i{color:var(--za-color-edge);font-style:normal}
.za-bar .count{display:grid;place-items:center;min-width:24px;padding:0 4px;
  border:var(--za-shape-edge-strong) solid;border-radius:var(--za-shape-corner-small);font-size:calc(13*var(--u))}

.za-page{padding:var(--za-space-pad);overflow-wrap:anywhere}
.za-page h2,.za-page h3{margin:0 0 calc(8*var(--u));font-weight:var(--za-type-weight-heading);font-size:calc(20*var(--u));line-height:1.25}
.za-page h3{font-size:calc(16*var(--u))}
.za-page p{margin:0 0 calc(12*var(--u));max-width:68ch}
.za-page a{color:var(--za-color-accent)}

.za-in:has(>.za-map){display:flex;flex-direction:column}
.za-map{flex:1;min-height:0}
.za-legend{display:flex;flex-wrap:wrap;align-items:center;gap:0 calc(8*var(--u));max-height:25%;overflow:auto;
  padding:4px;
  font-size:calc(13*var(--u));border-bottom:var(--za-shape-edge) solid var(--za-color-line);
  background:var(--za-color-surface)}
.za-legend b{font-weight:var(--za-type-weight-opens);margin-inline-end:auto}
.za-legend i{width:calc(90*var(--u));height:calc(12*var(--u));border-radius:var(--za-shape-corner-small);background:linear-gradient(90deg,var(--ramp))}

.za-wait{color:var(--za-color-soft);animation:za-come .2s .3s both}
@keyframes za-come{from{opacity:0}}
.za-list{position:relative;margin:calc(6*var(--u)) calc(6*var(--u)) calc(20*var(--u))}
.za-row.wait .n{color:var(--za-color-soft)}.za-row.wait:not(.lost) .n{animation:za-come .2s .3s both}
.za-row{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:calc(8*var(--u));
  min-height:max(calc(var(--hit) - 4px),calc(32*var(--u)));padding:0 4px 0 min(12%,calc(4px + var(--d)*14px));
  border-radius:var(--za-shape-corner);cursor:pointer;flex-wrap:wrap;white-space:normal;outline-offset:-3px;
  user-select:none;-webkit-user-select:none}
.za[data-big] .za-row{min-height:max(var(--za-space-target),calc(40*var(--u)))}
.za-row .t{width:var(--hit);height:var(--hit);padding:8px;color:var(--za-color-soft);transition:transform .12s}
.za-row[aria-expanded=true] .t{transform:rotate(90deg)}
.za-row .n{min-width:0;flex:1 1 45%;overflow-wrap:anywhere}
.za-row small{overflow-wrap:anywhere;min-width:0;max-width:100%}
.za-row small:empty{display:none}
.za-row:not([aria-expanded]) .t{display:none}
.za-row small{color:var(--za-color-soft);font-size:calc(13*var(--u))}
.za-row .o{width:8px;height:8px;border-radius:var(--za-shape-corner-round);border:var(--za-shape-edge-strong) solid var(--za-color-accent);flex:none}
@media(hover:hover){.za-row:hover{background:color-mix(in srgb,var(--za-color-well) 60%,transparent)}}
.za-row[aria-selected=true]{background:var(--za-color-well)}
.za-row.front .n{font-weight:var(--za-type-weight-opens)}.za-row.front .o{background:var(--za-color-accent)}
.za-k{display:grid;place-items:center;width:calc(24*var(--u));height:calc(24*var(--u));border-radius:var(--za-shape-corner-small);background:var(--k,var(--za-color-well));color:var(--ki,var(--za-color-ink));flex:none}
.za-k .za-sign{width:calc(16*var(--u));height:calc(16*var(--u))}

.za-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,calc(230*var(--u))),1fr));
  gap:calc(10*var(--u));padding:var(--za-space-pad);margin:0;list-style:none;align-content:start}
.za-tiles button{display:flex;align-items:center;gap:calc(12*var(--u));width:100%;min-height:calc(64*var(--u));
  padding:var(--za-space-pad);flex-wrap:wrap;text-align:start;
  border:var(--za-shape-edge) solid var(--za-color-line);border-radius:var(--za-shape-corner-large);
  background:var(--za-color-surface);cursor:pointer}
.za-tiles .za-k{width:calc(36*var(--u));height:calc(36*var(--u));border-radius:var(--za-shape-corner)}.za-tiles .za-k .za-sign{width:calc(22*var(--u));height:calc(22*var(--u))}
.za-tiles b{display:block;font-weight:var(--za-type-weight-opens)}.za-tiles small{color:var(--za-color-soft);font-size:calc(13*var(--u))}
.za-tiles span{min-width:0;overflow-wrap:anywhere}
@media(hover:hover){.za-tiles button:hover{border-color:var(--za-color-edge);background:var(--za-color-ground)}}

.za-over{position:absolute;inset:0;z-index:900}
.za-menu{position:absolute;min-width:min(calc(220*var(--u)),calc(100% - 16px));max-width:calc(100% - 16px);max-height:calc(100% - 16px);overflow:auto;padding:6px;border-radius:var(--za-shape-corner-large);background:var(--za-color-surface);box-shadow:var(--za-shape-lift)}
.za-menu button{display:flex;align-items:center;gap:6px;width:100%;min-height:max(var(--hit),calc(34*var(--u)));
  padding:4px 8px;flex-wrap:wrap;border:0;border-radius:var(--za-shape-corner);background:none;text-align:start;
  cursor:pointer}
.za-menu button:focus{background:var(--za-color-well);outline-offset:-3px}
.za-menu button[aria-disabled=true]{color:var(--za-color-soft);cursor:default}
.za-menu button span{flex:1 1 55%;min-width:0}
.za-menu small{display:block}
.za-menu,.za-ask,.za-bad,.za button{overflow-wrap:anywhere}
.za button{max-width:100%}
.za-menu kbd{max-width:100%}
.za-status{position:absolute;z-index:890;inset:auto 0 0;max-height:25%;overflow:hidden;
  padding:6px;background:var(--za-color-ink);color:var(--za-color-surface);
  overflow-wrap:anywhere;pointer-events:none}
.za-bar .za-b,.za-h .za-b{min-width:var(--hit);min-height:var(--hit);padding:0 5px}
.za-bar .za-sign,.za-h .za-sign{width:32px;height:32px}
.za-bar [data-key=list]{max-width:55%}
.za-bar .za-b:not(.sq){max-height:100%;overflow:hidden auto;flex-wrap:wrap}
.za-h .za-b{position:sticky;top:0}
.za-page dd{margin-inline-start:5%}
.za-legend i{max-width:100%}
.za-tiles button>span:last-child{flex:1 1 55%}
@media(forced-colors:active){
  .za button,.za-row[aria-selected=true]{border:2px solid ButtonText}
  .za :focus-visible{outline:3px solid Highlight}
}
.za-menu kbd{font:inherit;font-size:calc(13*var(--u));color:var(--za-color-soft)}
.za-menu .c{width:calc(18*var(--u));height:calc(18*var(--u))}
.za-menu p{margin:6px calc(10*var(--u)) 2px;font-size:calc(13*var(--u));color:var(--za-color-soft)}
.za-menu hr{border:0;border-top:var(--za-shape-edge) solid var(--za-color-line);margin:6px 0}
.za-ask{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
  width:min(calc(420*var(--u)),calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;padding:min(5%,22px);
  border-radius:var(--za-shape-corner-large);background:var(--za-color-surface);box-shadow:var(--za-shape-lift)}
.za-ask p{margin:0 0 calc(18*var(--u));font-size:calc(17*var(--u));overflow-wrap:anywhere}
.za-ask div{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end}
.za-ask .za-b{min-height:max(var(--za-space-target),calc(40*var(--u)));white-space:normal}
@media(prefers-reduced-motion:reduce){.za *{transition:none!important}}
}`;
/** @type {CSSStyleSheet | null} */ let sheet = null;
/** @param {Document | ShadowRoot} root */
function dress(root) {
  if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); }
  if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}
export { dress };
