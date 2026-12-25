/* TinyLittleOffice 2.0.0: its editor of rich text, with Lit 3.3.3. Made by tools/atlas/make_tlo_text.mjs; do not edit.
   TinyLittleOffice: MIT License, Copyright (c) 2026 Paul Ford (LICENSE). Lit: BSD-3-Clause, Copyright (c) 2017 Google LLC (LICENSE-LIT). */
var TLOText=(function(e){Object.defineProperty(e,Symbol.toStringTag,{value:`Module`});var t=Object.defineProperty,n=(e,t,n)=>()=>{if(n)throw n[0];try{return e&&(t=e(e=0)),t}catch(e){throw n=[e],e}},r=(e,n)=>{let r=Object.setPrototypeOf({},null);for(var i in e)t(r,i,{get:e[i],enumerable:!0});return n&1||t(r,Symbol.toStringTag,{value:`Module`}),n&2?r:Object.preventExtensions(r)};
/**
* @license
* Copyright 2019 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
let i=globalThis,a=i.ShadowRoot&&(i.ShadyCSS===void 0||i.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,o=Symbol(),s=/* @__PURE__ */ new WeakMap;var c=class{constructor(e,t,n){if(this._$cssResult$=!0,n!==o)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(a&&e===void 0){let n=t!==void 0&&t.length===1;n&&(e=s.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),n&&s.set(t,e))}return e}toString(){return this.cssText}};let l=e=>new c(typeof e==`string`?e:e+``,void 0,o),u=(e,t)=>{if(a)e.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let n of t){let t=document.createElement(`style`),r=i.litNonce;r!==void 0&&t.setAttribute(`nonce`,r),t.textContent=n.cssText,e.appendChild(t)}},d=a?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return l(t)})(e):e,{is:f,defineProperty:p,getOwnPropertyDescriptor:m,getOwnPropertyNames:h,getOwnPropertySymbols:g,getPrototypeOf:_}=Object,ee=globalThis,te=ee.trustedTypes,ne=te?te.emptyScript:``,re=ee.reactiveElementPolyfillSupport,ie=(e,t)=>e,ae={toAttribute(e,t){
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
switch(t){case Boolean:e=e?ne:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},oe=(e,t)=>!f(e,t),se={attribute:!0,type:String,converter:ae,reflect:!1,useDefault:!1,hasChanged:oe};Symbol.metadata??=Symbol(`metadata`),ee.litPropertyMetadata??=/* @__PURE__ */ new WeakMap;var ce=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=se){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&p(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=m(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??se}static _$Ei(){if(this.hasOwnProperty(ie(`elementProperties`)))return;let e=_(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(ie(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(ie(`properties`))){let e=this.properties,t=[...h(e),...g(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=/* @__PURE__ */ new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(d(e))}else e!==void 0&&t.push(d(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=/* @__PURE__ */ new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=/* @__PURE__ */ new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=/* @__PURE__ */ new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return u(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?ae:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?ae:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??oe)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=/* @__PURE__ */ new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=/* @__PURE__ */ new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=/* @__PURE__ */ new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};ce.elementStyles=[],ce.shadowRootOptions={mode:`open`},ce[ie(`elementProperties`)]=/* @__PURE__ */ new Map,ce[ie(`finalized`)]=/* @__PURE__ */ new Map,re?.({ReactiveElement:ce}),(ee.reactiveElementVersions??=[]).push(`2.1.2`);
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
let le=globalThis,ue=e=>e,de=le.trustedTypes,fe=de?de.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,pe=`$lit$`,v=`lit$${Math.random().toFixed(9).slice(2)}$`,me=`?`+v,he=`<${me}>`,y=document,ge=()=>y.createComment(``),_e=e=>e===null||typeof e!=`object`&&typeof e!=`function`,et=Array.isArray,tt=e=>et(e)||typeof e?.[Symbol.iterator]==`function`,nt=`[ 	
\f\r]`,rt=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,it=/-->/g,at=/>/g,ot=RegExp(`>|${nt}(?:([^\\s"'>=/]+)(${nt}*=${nt}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),st=/'/g,ct=/"/g,lt=/^(?:script|style|textarea|title)$/i,ut=e=>(t,...n)=>({_$litType$:e,strings:t,values:n}),b=ut(1),dt=ut(2),x=Symbol.for(`lit-noChange`),S=Symbol.for(`lit-nothing`),ft=/* @__PURE__ */ new WeakMap,C=y.createTreeWalker(y,129);function pt(e,t){if(!et(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return fe===void 0?t:fe.createHTML(t)}let mt=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=rt;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===rt?c[1]===`!--`?o=it:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=ot):(lt.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=ot):o=at:o===ot?c[0]===`>`?(o=i??rt,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?ot:c[3]===`"`?ct:st):o===ct||o===st?o=ot:o===it||o===at?o=rt:(o=ot,i=void 0);let d=o===ot&&e[t+1].startsWith(`/>`)?` `:``;a+=o===rt?n+he:l>=0?(r.push(s),n.slice(0,l)+pe+n.slice(l)+v+d):n+v+(l===-2?t:d)}return[pt(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]};var ht=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=mt(t,n);if(this.el=e.createElement(l,r),C.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=C.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(pe)){let t=u[o++],n=i.getAttribute(e).split(v),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?tn:r[1]===`?`?nn:r[1]===`@`?rn:en}),i.removeAttribute(e)}else e.startsWith(v)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(lt.test(i.tagName)){let e=i.textContent.split(v),t=e.length-1;if(t>0){i.textContent=de?de.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],ge()),C.nextNode(),c.push({type:2,index:++a});i.append(e[t],ge())}}}else if(i.nodeType===8){if(i.data===me)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(v,e+1))!==-1;)c.push({type:7,index:a}),e+=v.length-1}}a++}}static createElement(e,t){let n=y.createElement(`template`);return n.innerHTML=e,n}};function w(e,t,n=e,r){if(t===x)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=_e(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=w(e,i._$AS(e,t.values),i,r)),t}var gt=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??y).importNode(t,!0);C.currentNode=r;let i=C.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new _t(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new an(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=C.nextNode(),a++)}return C.currentNode=y,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},_t=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=S,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=w(this,e,t),_e(e)?e===S||e==null||e===``?(this._$AH!==S&&this._$AR(),this._$AH=S):e!==this._$AH&&e!==x&&this._(e):e._$litType$===void 0?e.nodeType===void 0?tt(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==S&&_e(this._$AH)?this._$AA.nextSibling.data=e:this.T(y.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=ht.createElement(pt(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new gt(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=ft.get(e.strings);return t===void 0&&ft.set(e.strings,t=new ht(e)),t}k(t){et(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(ge()),this.O(ge()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=ue(e).nextSibling;ue(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},en=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=S,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(/* @__PURE__ */ new String),this.strings=n):this._$AH=S}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=w(this,e,t,0),(a=!_e(e)||e!==this._$AH&&e!==x)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=w(this,r[n+o],t,o))===x&&(s=this._$AH[o]),a||=!_e(s)||s!==this._$AH[o],s===S?e=S:e!==S&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===S?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},tn=class extends en{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===S?void 0:e}},nn=class extends en{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==S)}},rn=class extends en{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=w(this,e,t,0)??S)===x)return;let n=this._$AH,r=e===S&&n!==S||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==S&&(n===S||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},an=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){w(this,e)}};let on={M:pe,P:v,A:me,C:1,L:mt,R:gt,D:tt,V:w,I:_t,H:en,N:nn,U:rn,B:tn,F:an};(0,le.litHtmlPolyfillSupport)?.(ht,_t),(le.litHtmlVersions??=[]).push(`3.3.3`);let sn=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new _t(t.insertBefore(ge(),e),e,void 0,n??{})}return i._$AI(e),i},cn=globalThis
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
;var T=class extends ce{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=sn(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return x}};T._$litElement$=!0,T.finalized=!0,cn.litElementHydrateSupport?.({LitElement:T}),(0,cn.litElementPolyfillSupport)?.({LitElement:T}),(cn.litElementVersions??=[]).push(`4.2.2`);
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
let ln={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},un=e=>(...t)=>({_$litDirective$:e,values:t});var dn=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};
/**
* @license
* Copyright 2020 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/let{I:fn}=on,pn=e=>e,mn=()=>document.createComment(``),hn=(e,t,n)=>{let r=e._$AA.parentNode,i=t===void 0?e._$AB:t._$AA;if(n===void 0){let t=r.insertBefore(mn(),i),a=r.insertBefore(mn(),i);n=new fn(t,a,e,e.options)}else{let t=n._$AB.nextSibling,a=n._$AM,o=a!==e;if(o){let t;n._$AQ?.(e),n._$AM=e,n._$AP!==void 0&&(t=e._$AU)!==a._$AU&&n._$AP(t)}if(t!==i||o){let e=n._$AA;for(;e!==t;){let t=pn(e).nextSibling;pn(r).insertBefore(e,i),e=t}}}return n},gn=(e,t,n=e)=>(e._$AI(t,n),e),_n={},er=(e,t=_n)=>e._$AH=t,tr=e=>e._$AH,nr=e=>{e._$AR(),e._$AA.remove()},rr=(e,t,n)=>{
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/
let r=/* @__PURE__ */ new Map;for(let i=t;i<=n;i++)r.set(e[i],i);return r},ir=un(class extends dn{constructor(e){if(super(e),e.type!==ln.CHILD)throw Error(`repeat() can only be used in text expressions`)}dt(e,t,n){let r;n===void 0?n=t:t!==void 0&&(r=t);let i=[],a=[],o=0;for(let t of e)i[o]=r?r(t,o):o,a[o]=n(t,o),o++;return{values:a,keys:i}}render(e,t,n){return this.dt(e,t,n).values}update(e,[t,n,r]){let i=tr(e),{values:a,keys:o}=this.dt(t,n,r);if(!Array.isArray(i))return this.ut=o,a;let s=this.ut??=[],c=[],l,u,d=0,f=i.length-1,p=0,m=a.length-1;for(;d<=f&&p<=m;)if(i[d]===null)d++;else if(i[f]===null)f--;else if(s[d]===o[p])c[p]=gn(i[d],a[p]),d++,p++;else if(s[f]===o[m])c[m]=gn(i[f],a[m]),f--,m--;else if(s[d]===o[m])c[m]=gn(i[d],a[m]),hn(e,c[m+1],i[d]),d++,m--;else if(s[f]===o[p])c[p]=gn(i[f],a[p]),hn(e,i[d],i[f]),f--,p++;else if(l===void 0&&(l=rr(o,p,m),u=rr(s,d,f)),l.has(s[d])){if(l.has(s[f])){let t=u.get(o[p]),n=t===void 0?null:i[t];if(n===null){let t=hn(e,i[d]);gn(t,a[p]),c[p]=t}else c[p]=gn(n,a[p]),hn(e,i[d],n),i[t]=null;p++}else nr(i[f]),f--}else nr(i[d]),d++;for(;p<=m;){let t=hn(e,c[m+1]);gn(t,a[p]),c[p++]=t}for(;d<=f;){let e=i[d++];e!==null&&nr(e)}return this.ut=o,er(e,c),x}}),ar=e=>e.map(e=>e.t).join(``),E=e=>e.k===`h`||e.k===`p`||e.k===`li`||e.k===`quote`,D=e=>!!e.ic||e.fn!==void 0,or=(e,t)=>!D(e)&&!D(t)&&e.b===t.b&&e.i===t.i&&e.u===t.u&&e.s===t.s&&e.h===t.h&&e.c===t.c&&e.href===t.href;function O(e){let t=[];for(let n of e){if(!n.t&&!D(n))continue;let e=t[t.length-1];e&&or(e,n)?t[t.length-1]={...e,t:e.t+n.t}:t.push(n)}return t}let sr=(e,t)=>!!e.a?.cls?.includes(t),cr=(e,t)=>e.a?.kv?.[t],lr=()=>({k:`hr`,a:{cls:[`rule`]}}),ur={raising_hand:`🙋`,person_raising_hand:`🙋`,raised_hands:`🙌`,raising_hands:`🙌`,raised_hand:`✋`,wave:`👋`,waving_hand:`👋`,thumbsup:`👍`,thumbs_up:`👍`,thumbsdown:`👎`,thumbs_down:`👎`,ok_hand:`👌`,clap:`👏`,clapping_hands:`👏`,pray:`🙏`,folded_hands:`🙏`,muscle:`💪`,flexed_biceps:`💪`,point_right:`👉`,point_left:`👈`,point_up:`👆`,point_down:`👇`,eyes:`👀`,shrug:`🤷`,person_shrugging:`🤷`,facepalm:`🤦`,busts_in_silhouette:`👥`,bust_in_silhouette:`👤`,technologist:`🧑‍💻`,robot_face:`🤖`,grinning:`😀`,grinning_face:`😀`,smiley:`😃`,slightly_smiling_face:`🙂`,wink:`😉`,blush:`😊`,joy:`😂`,face_with_tears_of_joy:`😂`,sweat_smile:`😅`,heart_eyes:`😍`,star_struck:`🤩`,sunglasses:`😎`,thinking:`🤔`,thinking_face:`🤔`,partying_face:`🥳`,cry:`😢`,sob:`😭`,scream:`😱`,rage:`😡`,see_no_evil:`🙈`,red_heart:`❤️`,orange_heart:`🧡`,yellow_heart:`💛`,green_heart:`💚`,blue_heart:`💙`,purple_heart:`💜`,black_heart:`🖤`,broken_heart:`💔`,white_check_mark:`✅`,check_mark_button:`✅`,heavy_check_mark:`✔️`,check_mark:`✔️`,cross_mark:`❌`,heavy_multiplication_x:`✖️`,heavy_plus_sign:`➕`,heavy_minus_sign:`➖`,rotating_light:`🚨`,no_entry:`⛔`,no_entry_sign:`🚫`,question:`❓`,exclamation:`❗`,bangbang:`‼️`,100:`💯`,hundred_points:`💯`,new:`🆕`,sos:`🆘`,red_circle:`🔴`,green_circle:`🟢`,yellow_circle:`🟡`,large_blue_circle:`🔵`,arrow_right:`➡️`,arrow_left:`⬅️`,arrow_up:`⬆️`,arrow_down:`⬇️`,tada:`🎉`,party_popper:`🎉`,confetti_ball:`🎊`,birthday:`🎂`,champagne:`🍾`,beers:`🍻`,first_place_medal:`🥇`,dart:`🎯`,fire:`🔥`,star2:`🌟`,glowing_star:`🌟`,dizzy:`💫`,boom:`💥`,bulb:`💡`,light_bulb:`💡`,chart_with_upwards_trend:`📈`,chart_increasing:`📈`,chart_with_downwards_trend:`📉`,chart_decreasing:`📉`,bar_chart:`📊`,memo:`📝`,date:`📅`,spiral_calendar:`🗓️`,moneybag:`💰`,money_bag:`💰`,money_with_wings:`💸`,pushpin:`📌`,round_pushpin:`📍`,mag:`🔍`,books:`📚`,page_facing_up:`📄`,stopwatch:`⏱️`,alarm_clock:`⏰`,hammer_and_wrench:`🛠️`,electric_plug:`🔌`,test_tube:`🧪`,iphone:`📱`,email:`📧`,envelope:`✉️`,speech_balloon:`💬`,loudspeaker:`📢`,mega:`📣`,office:`🏢`,bank:`🏦`,earth_americas:`🌎`,globe_with_meridians:`🌐`,world_map:`🗺️`,airplane:`✈️`,sunny:`☀️`,seedling:`🌱`},dr=e=>Object.hasOwn(ur,e)?ur[e]:void 0,fr=/\s*(?<!\\)\{((?:[#.][\w-]+|[\w-]+=(?:"[^"]*"|[^\s"{}]*))(?:\s+(?:[#.][\w-]+|[\w-]+=(?:"[^"]*"|[^\s"{}]*)))*)\}\s*$/;function k(e){let t=fr.exec(e);if(!t)return[pr(e),void 0];let n={};for(let e of t[1].match(/[#.][\w-]+|[\w-]+=(?:"[^"]*"|[^\s"{}]*)/g))if(e[0]===`#`)n.id=e.slice(1);else if(e[0]===`.`)(n.cls??=[]).push(e.slice(1));else{let t=e.indexOf(`=`);(n.kv??={})[e.slice(0,t)]=e.slice(t+1).replace(/^"(.*)"$/,`$1`)}let r=e.slice(0,t.index),i=/^\s*/.exec(e.slice(t.index))[0];return[pr(i.length>1&&li.test(r)?r+i[0]:r),n]}function pr(e){let t=e.replace(/\\\{(?=[^{]*$)/,`{`);return t!==e&&fr.test(t)?t:e}function mr(e){if(!e)return``;let t=[...e.id?[`#`+e.id]:[],...(e.cls??[]).map(e=>`.`+e),...Object.entries(e.kv??{}).map(([e,t])=>`${e}=${/^[^\s"{}]*$/.test(t)&&t?t:`"${t.replace(/"/g,`'`)}"`}`)];return t.length?` {${t.join(` `)}}`:``}let hr=/^(`{3,}|~{3,})\s*([\w-]*)\s*(.*)$/,gr=/^(#{1,6})(?:\s+(.*?))?\s*(?:(?<!\\)#+)?\s*$/d,_r=/^(\s*)([-*+]|\d{1,9}[.)])(?:\s+(.*))?$/,ei=/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/,ti=e=>ei.test((t=>t?e.slice(0,t.index):e)(fr.exec(e))),ni=/^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/,ri=/^~\s+(.+?)\s+(<->|->|<-|--)\s+(.+?)(?::\s+(.*))?$/;function ii(e){let t=di(e);t.startsWith(`|`)&&(t=t.slice(1)),t.endsWith(`|`)&&!t.endsWith(`\\|`)&&(t=t.slice(0,-1));let n=[],r=``;for(let e=0;e<t.length;e++)t[e]===`\\`&&e+1<t.length?(r+=t[e]+t[e+1],e++):t[e]===`|`?(n.push(r),r=``):r+=t[e];return n.push(r),n.map(e=>di(e).replace(/\\([|\\]|[^\S\n])/g,`$1`).replace(/<br\s*\/?>/gi,`
`))}function ai(e){if(e[0]?.trim()!==`---`)return[{},0];let t={};for(let n=1;n<e.length;n++){let r=e[n];if(r.trim()===`---`||r.trim()===`...`)return[t,n+1];let i=/^([\w-]+):\s?(.*)$/.exec(r);if(!i)return[{},0];t[i[1].toLowerCase()]=i[2].trim().replace(/^"(.*)"$/,`$1`)}return[{},0]}let oi=/^(#{1,6}(\s|$)|[-*+](\s|$)|\d{1,9}[.)](\s|$)|>|~\s|```|~~~|\||\{)/,si=e=>e[0]===`\\`&&!/\s/.test(e[1]??``)&&(oi.test(e.slice(1))||ti(e.slice(1)))&&!(e[1]===`{`&&fr.test(e.slice(1)))?e.slice(1):e;function ci(e,t=!0){let n=e.replace(ta,``).split(`
`).map(e=>e===`\\`?null:fi(e,!t)),r=n.length;for(;r&&n[r-1]?.length===0;)r--;return O((t?n.slice(0,r):n.filter(e=>e===null||e.length)).flatMap((e,t)=>t?[{t:`
`},...e??[]]:e??[]))}let li=/(?:^|[^\\])(?:\\\\)*\\$/;function ui(e){let t=e.trimEnd();return t.length<e.length&&li.test(t)?e.slice(0,t.length+1):t}let di=e=>ui(e).trimStart();function fi(e,t){let n=[],r=mi(to(e,n),t);return n.length?pi(O(r.map(e=>e.t.includes(`\0`)?{...e,t:e.t.replace(/\0/g,()=>n.shift())}:e).flatMap(no)),t):pi(r,t)}function pi(e,t){let n=e=>!!e&&!e.ic&&e.fn===void 0&&!!e.href,r=e,i=r[r.length-1],a=n(i)?/\s+$/.exec(i.t):null;a&&(r=O([...r.slice(0,-1),{...i,t:i.t.slice(0,a.index)},{t:a[0]}]));let o=r[0],s=t&&n(o)?/^\s+/.exec(o.t):null;return s&&(r=O([{t:s[0]},{...o,t:o.t.slice(s[0].length)},...r.slice(1)])),r}function mi(e,t){let n=e=>e&&!e.ic&&e.fn===void 0,r=[...e];for(;n(r[r.length-1])&&!r[r.length-1].t.trimEnd();)r.pop();for(;t&&n(r[0])&&!r[0].t.trimStart();)r.shift();let i=r[r.length-1];return n(i)&&(r[r.length-1]={...i,t:i.t.trimEnd()}),t&&n(r[0])&&(r[0]={...r[0],t:r[0].t.trimStart()}),r}let hi=/^\[\^([^\]\s]+)\]:\s*([\s\S]*)$/,gi=/\[\^([^\]\s]+)\]/g;function _i(e){let t=/* @__PURE__ */ new Map,n=e=>e.k===`p`&&hi.test(e.text);for(let r of e.filter(n)){let e=``;for(let n of r.text.split(`
`)){let r=hi.exec(n);r?t.set(e=r[1],r[2].trim()):e&&t.set(e,`${t.get(e)} ${n.trim()}`.trim())}}if(!t.size)return e;let r=e=>e.replace(gi,(e,n)=>t.has(n)?`^[${io(t.get(n))}]`:e);return e.filter(e=>!n(e)).map(e=>`text`in e?{...e,text:r(e.text)}:e)}let ea=e=>{if(!(`text`in e))return e;let{text:t,...n}=e;return{...n,runs:ci(t,e.k===`quote`)}},ta=/\u0000/g;function na(e){let t=e.replace(ta,``).replace(/\r\n?/g,`
`).replace(/^﻿/,``).split(`
`),[n,r]=ai(t),i=[],a=[],o=[],s=`p`,c=()=>{if(o.length){let[e,t]=k(o.join(`
`));i.push({k:s,text:s===`p`&&e.trim()===`<br>`?``:e,...t?{a:t}:{}})}o=[]};for(let e=r;e<t.length;e++){let n=t[e],r=di(n);if(!r){c();continue}let l=hr.exec(r);if(l&&(l[1][0]===`~`?!l[3]:!l[3].includes("`"))){c();let n=RegExp(`^\\s*${l[1][0]==="`"?"`":`~`}{${l[1].length},}\\s*$`),r=[],a=e+1;for(;a<t.length&&!n.test(t[a]);)r.push(t[a++]);let[,o]=k(` `+l[3]);i.push({k:`fence`,lang:l[2].toLowerCase(),body:r.join(`
`),...o?{a:o}:{}}),e=a;continue}if(ti(n)){c(),a=[];let[,e]=k(r.replace(/^[-*_\s]+/,` `));i.push({k:`hr`,...e?{a:e}:{}});continue}let u=gr.exec(r);if(u){c(),a=[];let e=u.indices[2]?.[1]??0,[t,n]=k(u[2]&&li.test(u[2])&&/\s/.test(r[e]??``)?u[2]+r[e]:u[2]??``);i.push({k:`h`,level:u[1].length,text:t,...n?{a:n}:{}});continue}let d=i[i.length-1]?.k===`li`&&/^\s/.test(n)&&!!t[e-1]?.trim();if(r.includes(`|`)&&!o.length&&!d&&e+1<t.length&&ni.test(t[e+1])&&t[e+1].includes(`-`)&&!/^\s*[-*+](\s|$)/.test(t[e+1])){c(),a=[];let n=ii(r).map(is),o=[],s=e+2,l;for(;s<t.length&&t[s].trim()&&t[s].includes(`|`);)o.push(ii(t[s++]));s<t.length&&/^\s*\{.*\}\s*$/.test(t[s])&&([,l]=k(` `+t[s++].trim())),i.push({k:`table`,cols:n,rows:o.map(e=>n.map((t,n)=>e[n]??``)),...l?{a:l}:{}}),e=s-1;continue}let[f,p]=r.startsWith(`~`)?k(r):[r,void 0],m=ri.exec(f);if(m){c();let e=m[4]??``,t=p;i.push({k:`edge`,from:m[1],to:m[3],dir:m[2],...e?{label:e}:{},...t?{a:t}:{}});continue}let h=_r.exec(n);if(h&&(h[3]!==void 0||/^[-*+]$|^\d+[.)]$/.test(r))){c();let e=h[1].replace(/\t/g,`    `).length;for(;a.length&&e<a[a.length-1];)a.pop();(!a.length||e>a[a.length-1])&&a.push(e);let t=h[3]??``,n,r=/^\[( |x|X)\](?:\s+|$)(.*)$/.exec(t);r&&(n=r[1]!==` `,t=r[2]);let[o,s]=k(si(t));i.push({k:`li`,depth:a.length-1,.../\d/.test(h[2])?{ord:!0}:{},...n===void 0?{}:{done:n},text:o,...s?{a:s}:{}});continue}let g=/^\s*>\s?(.*)$/.exec(n);if(g){s!==`quote`&&c(),s=`quote`,o.push(ui(g[1]));continue}let _=i[i.length-1];if(!o.length&&_?.k===`li`&&/^\s/.test(n)&&t[e-1]?.trim()){let[e,t]=k(si(r));_.text+=`
`+e,t&&(_.a=t)}else s!==`p`&&c(),s=`p`,a=[],o.push(si(r))}return c(),{head:n,blocks:_i(i).map(ea)}}function ra(e,t){let n=e.split(`
`),[r,i]=ai(n),a={...r};for(let[e,n]of Object.entries(t))n?a[e]=n:delete a[e];return sa(a)+n.slice(i).join(`
`)}function ia(e){return e===`|`?e:oi.test(e)||ti(e)?`\\`+e:e}let aa=e=>e.length>1&&e[0].includes(`|`)&&ni.test(e[1])&&e[1].includes(`-`)&&/^\s*[-:|]/.test(e[1])?[e[0],`\\`+e[1].trimStart(),...e.slice(2)]:e,oa=e=>fr.test(e)?e.replace(/\{(?=[^{]*$)/,`\\{`):e;function sa(e){let t=Object.keys(e).filter(t=>e[t]!==void 0&&e[t]!==``);return t.length?[`---`,...t.map(t=>`${t}: ${String(e[t]).replace(/\n/g,` `)}`),`---`,``].join(`
`):``}let ca=e=>(e=>la(e,/\s$/.test(e),/^\s/.test(e)))(e.replace(/\\/g,`\\\\`).replace(/\|/g,`\\|`).replace(/\n/g,`<br>`)),la=(e,t,n)=>{let r=t?e.slice(0,-1)+`\\`+e.slice(-1):e;return n&&!(t&&e.length===1)?`\\`+r:r};function ua(e,t=!1){let n=[[]];for(let t of e)t.ic||t.fn!==void 0||!t.t.includes(`
`)?n[n.length-1].push(t):t.t.split(`
`).forEach((e,r)=>{r&&n.push([]),e&&n[n.length-1].push({...t,t:e})});return n.length===1&&!n[0].length?``:n.map((e,r)=>e.length?lo(e,!t):t&&r<n.length-1?``:`\\`).join(`
`)}function da(e,t=1){let n=mr(e.a);switch(e.k){case`h`:return ui(`${`#`.repeat(e.level)} ${oa(ua(e.runs).replace(/#+$/,e=>e.replace(/#/g,`\\#`)))}${n}`);case`p`:return(e.runs.length?oa(aa(ua(e.runs).split(`
`).map(ia)).join(`
`)):`<br>`)+n;case`quote`:return oa(ua(e.runs,!0)).split(`
`).map(e=>ui(`> ${e}`)).join(`
`)+n;case`li`:{let r=e.ord?`${t}.`:`-`,i=e.done===void 0?``:e.done?`[x] `:`[ ] `,[a,...o]=aa(ua(e.runs).split(`
`)),s=`  `.repeat(e.depth);return ui(`${s}${r} ${i}${/^\[[ xX]\](\s|$)/.test(a)&&e.done===void 0||ti(`- ${a}`)?`\\`:``}${oa(a)}${o.length?``:n}`)+o.map((e,t)=>`
${s}  ${oa(ia(e))}${t===o.length-1?n:``}`).join(``)}case`hr`:return`---${n}`;case`table`:{let t=e.cols.map(e=>as(e.name,e.type,e.currency)),r=t.length<2||ia(ca(t[0]))!==ca(t[0])||!t[t.length-1],i=e=>ui(r?`| ${e.map(ca).join(` | `)} |`:(e[0]?``:`|`)+e.map(ca).join(` | `));return[i(t),i(t.map(()=>`---`)),...e.rows.map(i),...n?[n.trim()]:[]].join(`
`)}case`fence`:{let t=Math.max(2,...(e.body.match(/`{3,}/g)??[]).map(e=>e.length)),r="`".repeat(t+1);return`${r}${e.lang}${n}
${e.body}${e.body?`
`:``}${r}`}case`edge`:return`${oa(`~ ${e.from} ${e.dir} ${e.to}${e.label?`: `+e.label:``}`)}${n}`}}let fa=e=>e.replace(/^((?:[^()\s]|\([^()\s]*\))*)$|[\s()]/g,(e,t)=>t??`%`+e.charCodeAt(0).toString(16).toUpperCase());function pa(e){let t=[],n=[],r;for(let i of e.blocks){let e=1;i.k===`li`?(n.length=i.depth+1,e=n[i.depth]=i.ord&&r?.k===`li`&&(r.depth>i.depth||r.ord)&&n[i.depth]?n[i.depth]+1:1,i.ord||(n[i.depth]=0)):n.length=0;let a=r&&(r.k===`li`&&i.k===`li`||r.k===`edge`&&i.k===`edge`);r&&t.push(a?`
`:`

`),t.push(da(i,e)),r=i}let i=t.join(``);return sa(e.head)+(i?i+`
`:``)}let ma=[[`**`,`b`],[`__`,`b`],[`~~`,`s`],[`==`,`h`],[`++`,`u`],[`*`,`i`],[`_`,`i`]],ha=/^\[((?:\\.|[^\]\\\n])+)\]\(\s*<?((?:https?:\/\/|mailto:|tel:|#)(?:[^()\s>]|\([^()\s>]*\))*)>?\s*\)/,ga=/^:([a-z][a-z0-9-]*):/,_a=/^:([a-z0-9][a-z0-9_]*):/,eo="(?:https?:\\/\\/|mailto:)(?:(?!\\*\\*|~~|==|\\+\\+|__|:[a-z][a-z0-9-]*:)[^\\s<`\\\\[\\]*])+";function to(e,t){let n=[],r={},i,a=``,o=(e,t={})=>{let a={t:e};if(t.ic===void 0&&t.fn===void 0)for(let e of[`b`,`i`,`u`,`s`,`h`])r[e]&&(a[e]=!0);i&&t.fn===void 0&&(a.href=i),Object.assign(a,t);let o=n[n.length-1];o&&!a.ic&&!o.ic&&a.fn===void 0&&o.fn===void 0&&[`b`,`i`,`u`,`s`,`h`,`c`,`href`].every(e=>o[e]===a[e])?o.t+=a.t:n.push(a)},s=()=>{a&&o(a),a=``},c=(t,n)=>{for(let r=e.indexOf(n,t);r>t;r=e.indexOf(n,r+1))if(e[r-1]!==` `&&!l(r))return!0;return!1},l=t=>{let n=0;for(;t-n-1>=0&&e[t-n-1]===`\\`;)n++;return n%2==1},u=-1,d=-1;for(let n=0;n<e.length;){if(n===u){s(),i=void 0,u=-1,n=d;continue}let l=e[n];if(l===`\\`&&n+1<e.length&&/[\\`*_{}[\]()#+\-.!|~=:<>^]|[^\S\n]/.test(e[n+1])){a+=t&&/\s/.test(e[n+1])?(t.push(e[n+1]),`\0`):e[n+1],n+=2;continue}if(l==="`"){let t=e.indexOf("`",n+1);if(t>n+1&&(u<0||t<u)){s(),o(e.slice(n+1,t),{c:!0}),n=t+1;continue}}if(l===`^`&&e[n+1]===`[`){let t=ro(e,n+2);if(t>=0){s(),o(``,{fn:e.slice(n+2,t)}),n=t+1;continue}}if(l===`[`&&i===void 0){let t=ha.exec(e.slice(n));if(t){s(),i=t[2],u=n+1+t[1].length,d=n+t[0].length,n++;continue}}if((l===`h`||l===`m`)&&(n===0||/[\s([]/.test(e[n-1]))){let t=RegExp(`^`+eo).exec(e.slice(n));if(t){let e=t[0].replace(/[.,;:!?)]+$/,``);a+=e,n+=e.length;continue}}if(l===`:`){let t=n&&!/[\s(["'*_~=+]/.test(e[n-1])?null:_a.exec(e.slice(n)),r=t&&dr(t[1]);if(r){a+=r,n+=t[0].length;continue}let i=ga.exec(e.slice(n));if(i){s(),o(``,{ic:i[1]}),n+=i[0].length;continue}}if(l===`<`){let t=/^<(\/?)u>/.exec(e.slice(n));if(t){s(),r.u=!t[1],n+=t[0].length;continue}}let f=ma.find(([t])=>e.startsWith(t,n));if(f){let[t,i]=f,o=e[n+t.length],l=e[n-1],u=t[0]===`_`&&/\w/.test(l??``)&&/\w/.test(o??``);if(!u&&r[i]&&l!==` `&&l!==void 0){s(),r[i]=!1,n+=t.length;continue}if(!u&&!r[i]&&o&&o!==` `&&c(n+t.length,t)){s(),r[i]=!0,n+=t.length;continue}a+=t,n+=t.length}else a+=l,n++}return s(),O(n.flatMap(no))}function no(e){if(e.ic||e.fn!==void 0||!(e.b||e.i||e.u||e.s||e.h||e.c))return[e];let t=/^(\s*)([\s\S]*?)(\s*)$/.exec(e.t);if(!t[1]&&!t[3])return[e];let n={t:``,...e.href?{href:e.href}:{}};return[{...n,t:t[1]},...t[2]?[{...e,t:t[2]}]:[],{...n,t:t[3]}]}function ro(e,t){let n=0;for(let r=t;r<e.length;r++){let t=e[r];if(t===`\\`)r++;else if(t===`[`)n++;else if(t===`]`&&!n--)return r}return-1}function io(e){let t=[...e],n=[];for(let e=0;e<t.length;e++)t[e]===`\\`?e+1<t.length?e++:t[e]=`\\\\`:t[e]===`[`?n.push(e):t[e]===`]`&&(n.length?n.pop():t[e]=`\\]`);for(let e of n)t[e]=`\\[`;return t.join(``)}function ao(e){return e.split(RegExp(`((?:^|(?<=[\\s(]))${eo})`)).flatMap((e,t)=>t%2?(e=>[e[1],``,e[2]])(/^(.*?)([.,;:!?)]*)$/.exec(e)):[e]).map((e,t)=>t%2?e:oo(e)).join(``)}function oo(e){let t=``;for(let n=0;n<e.length;n++){let r=e[n],i=`=+~`.includes(r)&&(n===0||n===e.length-1||e[n-1]===r||e[n+1]===r);t+=i||"\\`*_".includes(r)?`\\`+r:r}return t.replace(/\[(?=(?:\\.|[^\]\\\n])*\]\()|\[(?![^\]]*\])/g,`\\[`).replace(/\^(?=\[|$)/g,`\\^`).replace(/:(?=(?:[a-z][a-z0-9-]*|\d[a-z0-9]*):)/g,`\\:`).replace(/<(?=\/?u>)/g,`\\<`)}let so=e=>e.replace(/\\/g,`\\\\`),co=[[`b`,`**`],[`i`,`*`],[`s`,`~~`],[`h`,`==`],[`u`,`++`]];function lo(e,t){let n=pi(po(e),t),r=e=>!!e&&!e.ic&&e.fn===void 0,i=n[n.length-1],a=r(i)&&/\s$/.test(i.t),o=t&&r(n[0])&&/^\s/.test(n[0].t);return uo(n,e=>la(e,a,o),e=>fi(e,t))}function uo(e,t,n){let r=t(_o(e,ao)),i=t(_o(e,so)),a=n(r);if(!fo(a,e)){let r=t(_o(e,go));if(fo(n(r),e))return r}return i===r?r:fo(n(i),a)?i:r}let fo=(e,t)=>e.length===t.length&&e.every((e,n)=>[`t`,`b`,`i`,`u`,`s`,`h`,`c`,`href`,`ic`,`fn`].every(r=>e[r]===t[n][r])),po=e=>O(e.flatMap(e=>e.ic?[{t:``,ic:e.ic,...e.href?{href:e.href}:{}}]:e.fn===void 0?e.c?ho(e):[e]:[{t:``,fn:io(e.fn)}]).flatMap(no));function mo(e,t=!1){let n=[[]];for(let t of e)t.ic||t.fn!==void 0||!t.t.includes(`
`)?n[n.length-1].push(t):t.t.split(`
`).forEach((e,r)=>{r&&n.push([]),e&&n[n.length-1].push({...t,t:e})});let r=O(n.flatMap((e,n)=>[...n?[{t:`
`}]:[],...pi(po(e),!t)]));return fo(r,e)?e:r}function ho(e){let t=e.t.split(e.href?/([`\n\]\\])/:/([`\n])/);if(t.length===1)return[e];let n={...e};return delete n.c,t.map((t,r)=>r%2?{...n,t}:{...e,t})}let go=e=>e.replace(/[\\`*_{}[\]()#+\-.!|~=:<>^]/g,`\\$&`);function _o(e,t){let n=``,r=e=>e.fn===void 0?e.href:void 0;for(let i=0;i<e.length;){let a=r(e[i]),o=i+1;for(;o<e.length&&r(e[o])===a;)o++;let s=a?es(e.slice(i,o),t).replace(/(?<!\\)\]/g,`\\]`):es(e.slice(i,o),t);n+=a?`[${s}](${fa(a)})`:s,i=o}return n}function es(e,t){let n=``,r=[],i=e=>{for(let t=r.length-1;t>=0;t--)e.has(r[t])||(n+=co.find(([e])=>e===r[t])[1],r.splice(t,1))};for(let a of e){if(a.ic){i(/* @__PURE__ */ new Set),n+=`:${a.ic}:`;continue}if(a.fn!==void 0){i(/* @__PURE__ */ new Set),n+=`^[${io(a.fn)}]`;continue}let e=new Set(co.filter(([e])=>a[e]).map(([e])=>e)),o=/^(\s*)([\s\S]*?)(\s*)$/.exec(a.t);if(!o[2])i(e),n+=a.t;else{i(e),n+=o[1];for(let[t,i]of co)e.has(t)&&!r.includes(t)&&(n+=i,r.push(t));n+=a.c?`\`${o[2]}\``:t(o[2]),o[3]&&(i(/* @__PURE__ */ new Set),n+=o[3])}}return i(/* @__PURE__ */ new Set),n}function ts(e){let t=e.indexOf(`
`);return{k:`fence`,lang:t<0?e:e.slice(0,t),body:t<0?``:e.slice(t+1)}}let ns=[`text`,`number`,`money`,`percent`,`date`,`time`,`check`,`url`,`rich`,`long`,`icon`,`name`,`option`];function rs(e){let t=e.trim();if(/^[a-z]{3}$/i.test(t))return t.toUpperCase();let n=[...t].length;return n>=1&&n<=3&&!/[\s\d()|:=]/.test(t)&&!/^\p{L}+$/u.test(t)?t:null}function is(e){let t=/^(.*?):\s*(\w+)\s*(?:\(([^()]*)\))?$/.exec(e.trim());if(!t||!ns.includes(t[2]))return{name:e.trim(),type:`text`};if(t[3]===void 0)return{name:t[1].trim(),type:t[2]};let n=t[2]===`money`?rs(t[3]):null;return n?{name:t[1].trim(),type:`money`,currency:n}:{name:e.trim(),type:`text`}}let as=(e,t=`text`,n)=>t===`text`?e:`${e}:${t}${t===`money`&&n?`(${n})`:``}`,os={$schema:`https://json-schema.org/draft/2020-12/schema`,$id:`https://raw.githubusercontent.com/aboard-io/tinylittleoffice/main/packages/doc/schema/tlo.schema.json`,title:`A Tiny Little Office document`,description:"The kernel’s document (src/doc/model.ts) as JSON: what toJson gives and fromJson takes (src/api.ts; `tinyoffice json`). Written from the types by scripts/schema.ts (so a change is made there).",$ref:`#/$defs/Doc`,$defs:{Attrs:{description:`What any block may end with: "{#id .cls key=value}".`,type:`object`,properties:{id:{type:`string`},cls:{type:`array`,items:{type:`string`}},kv:{type:`object`,additionalProperties:{type:`string`}}},additionalProperties:!1},Block:{description:`The eight kinds of block.`,oneOf:[{type:`object`,properties:{k:{const:`h`},level:{enum:[1,2,3,4,5,6]},runs:{type:`array`,items:{$ref:`#/$defs/Run`}},a:{$ref:`#/$defs/Attrs`}},required:[`k`,`level`,`runs`],additionalProperties:!1},{type:`object`,properties:{k:{const:`p`},runs:{type:`array`,items:{$ref:`#/$defs/Run`}},a:{$ref:`#/$defs/Attrs`}},required:[`k`,`runs`],additionalProperties:!1},{type:`object`,properties:{k:{const:`li`},depth:{type:`number`},ord:{const:!0},done:{type:`boolean`},runs:{type:`array`,items:{$ref:`#/$defs/Run`}},a:{$ref:`#/$defs/Attrs`}},required:[`k`,`depth`,`runs`],additionalProperties:!1},{type:`object`,properties:{k:{const:`quote`},runs:{type:`array`,items:{$ref:`#/$defs/Run`}},a:{$ref:`#/$defs/Attrs`}},required:[`k`,`runs`],additionalProperties:!1},{type:`object`,properties:{k:{const:`hr`},a:{$ref:`#/$defs/Attrs`}},required:[`k`],additionalProperties:!1},{type:`object`,properties:{k:{const:`table`},cols:{type:`array`,items:{$ref:`#/$defs/Column`}},rows:{type:`array`,items:{type:`array`,items:{type:`string`}}},a:{$ref:`#/$defs/Attrs`}},required:[`k`,`cols`,`rows`],additionalProperties:!1},{type:`object`,properties:{k:{const:`fence`},lang:{type:`string`},body:{type:`string`},a:{$ref:`#/$defs/Attrs`}},required:[`k`,`lang`,`body`],additionalProperties:!1},{type:`object`,properties:{k:{const:`edge`},from:{type:`string`},to:{type:`string`},dir:{$ref:`#/$defs/Dir`},label:{type:`string`},a:{$ref:`#/$defs/Attrs`}},required:[`k`,`from`,`to`,`dir`],additionalProperties:!1}]},ColType:{description:`What a table's column holds.`,enum:[`text`,`number`,`money`,`percent`,`date`,`time`,`check`,`url`,`rich`,`long`,`icon`,`name`,`option`]},Column:{description:`A column of a table: its name and what it holds.`,type:`object`,properties:{name:{type:`string`},type:{$ref:`#/$defs/ColType`},currency:{description:`A money column's currency: a symbol ("£") or an ISO 4217 code ("GBP"); none takes the document's, else "$".`,type:`string`}},required:[`name`,`type`],additionalProperties:!1},Dir:{description:`An edge's direction.`,enum:[`->`,`<-`,`<->`,`--`]},Doc:{description:`A document: its header and its blocks.`,type:`object`,properties:{head:{$ref:`#/$defs/Head`},blocks:{type:`array`,items:{$ref:`#/$defs/Block`}}},required:[`head`,`blocks`],additionalProperties:!1},Head:{description:`The header: lowercase keys, string values (title, by, created; an app's own settings).`,type:`object`,additionalProperties:{type:`string`}},Run:{description:`Words with their marks. An icon or a footnote is a run of its own with no words (atomic: it counts as one character).`,type:`object`,properties:{t:{type:`string`},b:{const:!0},i:{const:!0},u:{const:!0},s:{const:!0},h:{description:`Highlighted.`,const:!0},c:{description:`Code: set in a monospace face, its words verbatim (a backtick span).`,const:!0},href:{description:`Where these words link.`,type:`string`},ic:{description:`An icon in the line, by name.`,type:`string`},fn:{description:`A footnote: the note's words as inline Markdown.`,type:`string`}},required:[`t`],additionalProperties:!1}}}.$defs,A=e=>typeof e==`string`?JSON.stringify(e):Array.isArray(e)?`a list`:e===null?`null`:typeof e==`object`?`an object`:String(e),ss=e=>e||`the document`,cs=e=>Array.isArray(e)?`array`:e===null?`null`:typeof e;function j(e,t,n){if(e.$ref)return j(os[e.$ref.replace(`#/$defs/`,``)],t,n);if(e.oneOf){let r=Object.keys(e.oneOf[0].properties??{}).find(t=>e.oneOf.every(e=>e.properties?.[t]?.const!==void 0)),i=cs(t)===`object`?t:{},a=r?e.oneOf.filter(e=>i[r]===e.properties[r].const):[];if(a.length===1)return j(a[0],t,n);throw cs(t)===`object`&&r?Error(`${ss(n)}.${r} is ${A(i[r])}, not one of ${e.oneOf.map(e=>A(e.properties[r].const)).join(`, `)}`):Error(`${ss(n)} is ${A(t)}, not ${r?`an object`:`one of what it may be`}`)}if(e.const!==void 0&&t!==e.const)throw Error(`${ss(n)} is ${A(t)}, not ${A(e.const)}`);if(e.enum&&!e.enum.includes(t))throw Error(`${ss(n)} is ${A(t)}, not one of ${e.enum.map(A).join(`, `)}`);if(e.type){let r=cs(t);if(r!==e.type||r===`number`&&!Number.isFinite(t))throw Error(`${ss(n)} is ${A(t)}, not ${e.type===`array`?`a list`:e.type===`object`?`an object`:`a ${e.type}`}`)}if(Array.isArray(t))return e.items?t.map((t,r)=>j(e.items,t,`${n}[${r}]`)):t;if(cs(t)!==`object`)return t;let r=t,i={},a=e.properties??{};for(let t of e.required??[])if(r[t]===void 0)throw Error(`${n?`${n}.`:``}${t} is missing`);for(let[e,t]of Object.entries(a))r[e]!==void 0&&(i[e]=j(t,r[e],n?`${n}.${e}`:e));for(let[t,o]of Object.entries(r))if(!(t in a||o===void 0)){if(!e.additionalProperties)throw Error(`${n?`${n}.`:``}${t} is not a field ${n?`here`:`of a document`}`);i[t]=j(e.additionalProperties,o,n?`${n}.${t}`:t)}return i}let ls=(e,t)=>j(os.Block,e,t),us=(e,t)=>j({type:`array`,items:{$ref:`#/$defs/Run`}},e,t),ds=(e,t)=>j(os.Column,e,t),fs=1e5,ps=/^[a-z0-9_-]+$/,ms=e=>typeof e==`string`?JSON.stringify(e):Array.isArray(e)?`a list`:e===null?`null`:typeof e==`object`?`an object`:String(e);function hs(e,t){if(ls(e,t),e.k===`li`&&!(Number.isInteger(e.depth)&&e.depth>=0&&e.depth<=64))throw RangeError(`${t}.depth is ${e.depth}, not a whole number up to 64`);if(e.k===`table`&&(e.cols.length<1||e.cols.length>26||e.rows.length>1e5))throw RangeError(`${t} is a table of ${e.cols.length} columns and ${e.rows.length} rows`)}function gs(e,t){if(typeof e!=`string`||!ps.test(e)||e===`__proto__`)throw RangeError(`${ms(e)} is no head key`);if(t===void 0)return;if(typeof t!=`string`)throw RangeError(`${e}'s value is ${ms(t)}, not a string`);let n=na(ra(``,{[e]:t})).head;if(Object.keys(n).length!==+!!t||t&&n[e]!==t)throw RangeError(`the head does not keep ${ms(t)} under ${e}`)}let _s=[...`ABCDEFGHIJKLMNOPQRSTUVWXYZ`],ec=[`bar`,`line`,`pie`,`sankey`];function tc(e){let t=/^([A-Z])(\d+)$/.exec(e);if(!t)return null;let n=parseInt(t[2],10)-1;return n<0||n>=1e3?null:[n,t[1].charCodeAt(0)-65]}let nc=(e,t)=>_s[t]+(e+1),rc=(e,t=e)=>({r0:Math.min(e[0],t[0]),c0:Math.min(e[1],t[1]),r1:Math.max(e[0],t[0]),c1:Math.max(e[1],t[1])}),ic=e=>e.r0===e.r1&&e.c0===e.c1?nc(e.r0,e.c0):`${nc(e.r0,e.c0)}:${nc(e.r1,e.c1)}`,ac=e=>e.toUpperCase().charCodeAt(0)-65;function oc(e){return e.split(/[,\s]+/).map(e=>{let t=/^([A-Z]\d+)(?::([A-Z]\d+))?$/i.exec(e),n=t&&tc(t[1].toUpperCase()),r=t?.[2]?tc(t[2].toUpperCase()):n;return n&&r?rc(n,r):null}).filter(e=>!!e)}let sc=e=>e.map(ic).join(`, `),cc=(e,t,n)=>e.some(e=>t>=e.r0&&t<=e.r1&&n>=e.c0&&n<=e.c1),M=e=>e,lc=(e,t)=>n=>n>=e?n+t:n,uc=(e,t)=>n=>n<e?n:n>t?n-(t-e+1):null;function dc(e,t,n,r={}){if(!e.startsWith(`=`))return e;let i=(e,t,n,r)=>e(t)??(n?n[0]-+!r:t);return e.split(/("[^"]*")/).map((e,a)=>{if(a%2)return e;let o=[];return e.replace(/\b([A-Za-z])(\d{1,4}):([A-Za-z])(\d{1,4})\b/g,(e,a,s,c,l)=>{let[u,d]=[s-1,l-1];u>d&&([u,d]=[d,u]);let[f,p]=[ac(a),ac(c)];f>p&&([f,p]=[p,f]);let[m,h]=[i(t,u,r.rows,!0),i(t,d,r.rows,!1)],[g,_]=[i(n,f,r.cols,!0),i(n,p,r.cols,!1)];return o.push(h<m||m<0||h>=1e3||_<g||g<0||_>=26?`#REF`:`${_s[g]}${m+1}:${_s[_]}${h+1}`),`${o.length-1}`}).replace(/\b([A-Za-z])(\d{1,4})\b/g,(e,r,i)=>{let a=t(i-1),o=n(ac(r));return a===null||a>=1e3||o===null||o>=26?`#REF`:`${_s[o]}${a+1}`}).replace(/\u0001(\d+)\u0002/g,(e,t)=>o[+t])}).join(``)}function fc(e,t,n=M){let r=(e,t,n,r)=>Array.from({length:t-e+1},(t,r)=>n(e+r)).filter(e=>e!==null&&e<r);return e.flatMap(e=>{let i=r(e.r0,e.r1,t,1e3),a=r(e.c0,e.c1,n,26);return i.length&&a.length?[{r0:i[0],r1:i[i.length-1],c0:a[0],c1:a[a.length-1]}]:[]})}let pc=e=>e.blocks.findIndex(e=>e.k===`table`),mc=(e,t,n)=>cr(e.blocks[t],n)===void 0&&pc(e)===t;function hc(e,t){let n=e.blocks[t];if(n?.k!==`table`)return null;let r=r=>(mc(e,t,r)?e.head[r]:cr(n,r))??``,i=r(`chart`).toLowerCase(),a=(mc(e,t,`chart`)?e.head[`chart-at`]:cr(n,`chart-at`))===`top`;return{cols:n.cols,rows:n.rows,lock:oc(r(`lock`)),chart:ec.includes(i)?i:``,...a?{above:!0}:{}}}let N=e=>e.reduce((e,t)=>e+(t.ic||t.fn!==void 0?1:t.t.length),0);function P(e,t,n){let r=[],i=0;for(let a of e){let e=a.ic||a.fn!==void 0?1:a.t.length,o=Math.max(t,i),s=Math.min(n,i+e);o<s&&r.push(e===1&&a.t===``?a:{...a,t:a.t.slice(o-i,s-i)}),i+=e}return r}function gc(e){let t=0;for(let n of e)if(D(n))t+=1;else{let e=n.t.indexOf(`
`);if(e>=0)return t+e;t+=n.t.length}return-1}let F=(e,t)=>{let n=e.blocks[t];if(n?.k!==`table`)throw RangeError(`no table at ${t}`);return n},_c=(e,t,n)=>({head:e.head,blocks:e.blocks.map((e,r)=>r===t?n:e)}),el=(e,t,n,r)=>e.map(e=>e.map(e=>dc(e,t,n,r)));function tl(e,t,n,r,i){let a=hc(e,t).lock,o=fc(a,r,i);if(sc(o)===sc(a))return _c(e,t,n);let s=sc(o);if(mc(e,t,`lock`)){let r={...e.head};return s?r.lock=s:delete r.lock,{head:r,blocks:_c(e,t,n).blocks}}let c={...n.a?.kv};s?c.lock=s:delete c.lock;let l={...n.a,kv:c};Object.keys(c).length||delete l.kv;let{a:u,...d}=n;return _c(e,t,{...d,...l.id||l.cls||l.kv?{a:l}:{}})}let I=e=>typeof e==`string`?JSON.stringify(e):Array.isArray(e)?`a list`:e===null?`null`:typeof e==`object`?`an object`:String(e),L=(e,t)=>{if(typeof e!=`number`||!Number.isSafeInteger(e)||e<0)throw RangeError(`${t} is ${I(e)}, not a whole number`);return e};function nl(e,t,n){if(!Array.isArray(e)||e.length>n)throw RangeError(`${t} is ${Array.isArray(e)?`${e.length} rows, past ${n}`:I(e)}`);return e.forEach((e,n)=>{if(!Array.isArray(e)||e.length>26||e.some(e=>typeof e!=`string`))throw RangeError(`${t}[${n}] is not a row of at most 26 strings`)}),e}let rl=(e,t)=>{let n=e.blocks[t];if(n?.k!==`table`)throw RangeError(`no table at ${t}`);return n};function il(e,t){if(!t||typeof t!=`object`)throw TypeError(`an op is an object, not ${I(t)}`);let n=e.blocks.length;switch(t.op){case`head`:gs(t.key,t.value);return;case`splice`:{let e=L(t.at,`at`),r=L(t.n,`n`);if(e+r>n)throw RangeError(`a splice of ${r} at ${e} is past the ${n} blocks`);if(!Array.isArray(t.blocks))throw RangeError(`blocks is ${I(t.blocks)}, not a list`);t.blocks.forEach((e,t)=>hs(e,`blocks[${t}]`));return}case`move`:{let e=L(t.at,`at`),r=L(t.n,`n`),i=L(t.to,`to`);if(e+r>n||i>n-r)throw RangeError(`a move of ${r} at ${e} to ${i} is outside the ${n} blocks`);return}case`text`:{let n=L(t.at,`at`),r=L(t.from,`from`),i=L(t.to,`to`),a=e.blocks[n];if(!a||!E(a))throw RangeError(`no text at ${n}`);let o=N(a.runs);if(r>i||i>o)throw RangeError(`[${r}, ${i}) is outside the block's ${o} characters`);us(t.runs,`runs`);return}case`cells`:{rl(e,L(t.at,`at`));let n=L(t.r,`r`),r=L(t.c,`c`);if(n>1e5||r>=26)throw RangeError(`(${n}, ${r}) is outside any table`);if(t.force!==void 0&&t.force!==!0)throw RangeError(`force is ${I(t.force)}`);nl(t.values,`values`,fs);return}case`rows`:{let n=rl(e,L(t.at,`at`)),r=L(t.r,`r`);if(t.rows!==void 0){let e=nl(t.rows,`rows`,fs);if(r>n.rows.length||n.rows.length+e.length>1e5)throw RangeError(`${e.length} rows at ${r} do not fit a table of ${n.rows.length}`);return}let i=L(t.n,`n`);if(i<1||r+i>n.rows.length)throw RangeError(`${i} rows at ${r} are not the table's: it has ${n.rows.length}`);return}case`cols`:{let n=rl(e,L(t.at,`at`)),r=L(t.c,`c`);if(t.cols!==void 0){if(!Array.isArray(t.cols)||r>n.cols.length||n.cols.length+t.cols.length>26)throw RangeError(`${Array.isArray(t.cols)?t.cols.length:I(t.cols)} columns at ${r} do not fit a table of ${n.cols.length}`);t.cols.forEach((e,t)=>ds(e,`cols[${t}]`));return}let i=L(t.n,`n`);if(i<1||r+i>n.cols.length)throw RangeError(`${i} columns at ${r} are not the table's to take: it has ${n.cols.length}`);if(n.cols.length-i<1)throw RangeError(`a table keeps a column`);return}case`col`:{let n=rl(e,L(t.at,`at`)),r=L(t.c,`c`);if(r>=n.cols.length)throw RangeError(`no column ${r} in a table of ${n.cols.length}`);ds(t.col,`col`);return}default:throw TypeError(`unknown op ${I(t.op)}`)}}function al(e,t){switch(il(e,t),t.op){case`head`:{let n={...e.head};return t.value===void 0?delete n[t.key]:n[t.key]=t.value,{head:n,blocks:e.blocks}}case`splice`:return{head:e.head,blocks:[...e.blocks.slice(0,t.at),...t.blocks,...e.blocks.slice(t.at+t.n)]};case`move`:{let n=e.blocks.slice(t.at,t.at+t.n),r=[...e.blocks.slice(0,t.at),...e.blocks.slice(t.at+t.n)];return{head:e.head,blocks:[...r.slice(0,t.to),...n,...r.slice(t.to)]}}case`text`:{let n=e.blocks[t.at];if(!n||!E(n))throw RangeError(`no text at ${t.at}`);let r=O([...P(n.runs,0,t.from),...t.runs,...P(n.runs,t.to,N(n.runs))]);return _c(e,t.at,{...n,runs:r})}case`cells`:{let n=F(e,t.at),r=hc(e,t.at).lock,i=!1,a=n.rows.map((e,n)=>{let a=t.values[n-t.r];if(n<t.r||!a)return e;let o=e.map((e,i)=>i<t.c||a[i-t.c]===void 0||!t.force&&cc(r,n,i)?e:a[i-t.c]);return o.every((t,n)=>t===e[n])?e:(i=!0,o)});return i?_c(e,t.at,{...n,rows:a}):e}case`rows`:{let n=F(e,t.at);if(t.rows){let r=t.rows.map(e=>n.cols.map((t,n)=>e[n]??``)),i=lc(t.r,r.length);return tl(e,t.at,{...n,rows:[...el(n.rows.slice(0,t.r),i,M,{}),...r,...el(n.rows.slice(t.r),i,M,{})]},i,M)}let r=t.r+t.n-1,i=uc(t.r,r);return tl(e,t.at,{...n,rows:el([...n.rows.slice(0,t.r),...n.rows.slice(r+1)],i,M,{rows:[t.r,r]})},i,M)}case`cols`:{let n=F(e,t.at);if(t.cols){if(n.cols.length+t.cols.length>26)throw RangeError(`no column past Z`);let r=lc(t.c,t.cols.length),i=e=>[...e.slice(0,t.c),...t.cols.map(()=>``),...e.slice(t.c)];return tl(e,t.at,{...n,cols:[...n.cols.slice(0,t.c),...t.cols,...n.cols.slice(t.c)],rows:el(n.rows.map(i),M,r,{})},M,r)}let r=t.c+t.n-1;if(n.cols.length-t.n<1)throw RangeError(`a table keeps a column`);let i=e=>[...e.slice(0,t.c),...e.slice(r+1)],a=uc(t.c,r);return tl(e,t.at,{...n,cols:i(n.cols),rows:el(n.rows.map(i),M,a,{cols:[t.c,r]})},M,a)}case`col`:{let n=F(e,t.at);return _c(e,t.at,{...n,cols:n.cols.map((e,n)=>n===t.c?t.col:e)})}default:throw TypeError(`unknown op ${I(t.op)}`)}}let ol=(e,t)=>t.reduce(al,e);function sl(e,t){switch(il(e,t),t.op){case`head`:return[{op:`head`,key:t.key,value:e.head[t.key]}];case`splice`:return[{op:`splice`,at:t.at,n:t.blocks.length,blocks:e.blocks.slice(t.at,t.at+t.n)}];case`move`:return[{op:`move`,at:t.to,n:t.n,to:t.at}];case`text`:{let n=e.blocks[t.at];if(!n||!E(n))throw RangeError(`no text at ${t.at}`);return[{op:`text`,at:t.at,from:t.from,to:t.from+N(t.runs),runs:P(n.runs,t.from,t.to)}]}case`cells`:{let n=F(e,t.at).rows.slice(t.r,t.r+t.values.length).map((e,n)=>e.slice(t.c,t.c+(t.values[n]?.length??0)));return n.length&&n.some(e=>e.length)?[{op:`cells`,at:t.at,r:t.r,c:t.c,values:n,force:!0}]:[]}case`rows`:case`cols`:{let n=F(e,t.at),r=al(e,t),i=[{op:`splice`,at:t.at,n:1,blocks:[n]}];return r.head.lock!==e.head.lock&&i.push({op:`head`,key:`lock`,value:e.head.lock}),i}case`col`:return[{op:`col`,at:t.at,c:t.c,col:F(e,t.at).cols[t.c]}];default:throw TypeError(`unknown op ${I(t.op)}`)}}function cl(e,t){let n=[];for(let r of t)n.unshift(...sl(e,r)),e=al(e,r);return n}function ll(e,t,n){let r=e.blocks[t];if(!r||!E(r))return[];let i=P(r.runs,0,n),a=P(r.runs,n,N(r.runs));return[{op:`splice`,at:t,n:1,blocks:[{...r,runs:i},r.k===`li`?{k:`li`,depth:r.depth,...r.ord?{ord:!0}:{},...r.done===void 0?{}:{done:!1},runs:a}:r.k===`h`?{k:`p`,runs:a}:{k:r.k,runs:a}]}]}function ul(e,t){let n=e.k===`h`?gc(t.runs):-1;return n<0?[{...e,runs:O([...e.runs,...t.runs])}]:[{...e,runs:O([...e.runs,...P(t.runs,0,n)])},{...t,runs:P(t.runs,n+1,N(t.runs))}]}function dl(){let e=[];return t=>{if(t.k!==`li`)e.length=0;else return e.length=t.depth+1,e[t.depth]=t.ord?(e[t.depth]??0)+1:0,t.ord?e[t.depth]:void 0}}let fl=e=>e.trim().replace(/[\s()]/g,e=>`%`+e.charCodeAt(0).toString(16).toUpperCase().padStart(2,`0`)),pl=e=>/^(?:https?:\/\/[^\s]+|mailto:[^\s]+|tel:[^\s]+|#\S*)$/.test(fl(e)),ml={appOf:()=>void 0},R=()=>/* @__PURE__ */ new Uint8Array;var hl=class{};let gl={"-":62};for(let e=0;e<64;e++)gl[`ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789~_`[e]]=e;function _l(e){let t=eu(e),n=[];for(let e=0;e<t.length;e+=300)n.push(t.slice(e,e+300));return n.join(`+`)}let eu=e=>e.replace(/\+|%2B/gi,``);function tu(e){let t=[],n=0,r=0;for(let i of e){if(i===`+`)continue;let e=gl[i];if(e===void 0)throw Error(`bad base64url`);n=n<<6|e,(r+=6)>=8&&(r-=8,t.push(n>>r&255))}return new Uint8Array(t)}let nu=R(` experience development information different important available
 question together business company project customer product service research meeting
 schedule calendar document review design launch update report budget summary agenda
 through between because without before after should could would their there these those
 about which where while other first last next week month year today tomorrow
 people team plan work time need make take want know good new more most some
 Monday Tuesday Wednesday Thursday Friday Saturday Sunday
 January February March April May June July August September October November December
 what when will with have from they this that were been your our are was not but all can has had its
 The and for you the ing tion ed to of in is it on at as be or an by we us if so do no up
 rocket lightbulb target trending-up chart-column users heart star flag globe mail calendar clock
 map-pin dollar-sign zap shield check megaphone message-circle trophy compass puzzle laptop coffee
:number :money :percent :date :check :url | --- | --- | --- |
| =SUM(B1:B =AVERAGE( =MIN( =MAX( =ROUND(
What | Qty:number | Units | Price:money
Name | Price:money | About
Task | Start:date | Days:number | Done:percent
Place | Lat:number | Lon:number | Note
Kind | X:number | Y:number | W:number | H:number | Style | Label
Question | Answer
Front | Back
Clue | Answer

~ 
- [ ] 
- [x] 
  - 
    - 
1. 
> 

---

## 
### 
# 
\`\`\`sheet
\`\`\`draw
\`\`\`
{.title}
{.two}
**
---
title: 
by: 
created: 2026-
chart: bar
currency: $
tax: 
zone: America/New_York
units: km
mode: 
---
`),ru=R(`ty cup
---
ed}
- 2027-06-21 to 2027-07-02: Priya, Japan {costmas dinner, the Anchor, 7 pm
- 2026-12-24 to 2tions: Dev {color=purple}
- 2026-11-21 12:3 Handing out: Tom {color=blue}
- 2026-11-11 17:3-30: Boiler service: ring Kev Doyle on 0117 496 l=2027-05-20}
- 2026-11-28: Car insurance renews11-24: Trip to the Roman Baths, packed lunch {cothe food bank
- 2026-10-09 15:30-17:00: Cake sal6-09-02: **First day of term**, gates open 8:40
2026-11-03 16:30-17:15: Swimming lesson, Sam {co-03-10 09:00-10:30: Retro
- 2027-03-10 22:00 to alt: The sun rises from behind green hills and g0 | Linnégatan 14, Göteborg · cardamom buns f4,48,0,1.4,57; 21,392,84,0,1,57; 23,448,96,0,0.8 2026 \\| Heathrow 09:05, Lisbon 11:45
l | 11 | 20; 12,0,-600,0,3,0
4 | 0,0,-600,0,0.5,0; 11,0,-6use: a large 3, then 2, then 1, then Happy 2027! 7 | 03 | Wed 14 \\| Storms, 19°
t | 61 | 2| 18 | 7 | 03 | Mon 12 \\| Sunny, 24°
t | 21 | 22 | 4 | 0 | Spanish, week 6 · card 3 of 20

Sha1,0,i
1 | 0,0,0,0,1,0,i
2 | 0,0,0,0,0.2,-180; 8,i | 32 | 17 | 16 | 16 | 0 | clock
t | 2 | 40 | 7spins wildly, and 47 minutes later below it.
---t
i | 56 | 30 | 5 | 5 | 0b | star
t | 4 | 42 | 7hday, Maya in rainbow colours over a red present: 12
loop: once
alt: Red curtains reading Openin0,1.8,0; 15,0,0,0,1.1,0
6 | 0,0,0,0,1.3,0; 2,0,0nd shrinking in turn so the largest runs round ce: Saving
frames: 16
fps: 16
alt: A ring of eigh04 | Lift off
i | 8 | 36 | 8 | 8 | 0b | rocket

---
Q1 | 120
Q2 | 180
\`\`\`---
theme: amber
---
# | Passers-by | 400
Buyers | Takings | =buyers*pr
asset:stoop
\`\`\`
---
chart: bar
---
Quarter | Sahome cooking
- Fast & Good: a great takeaway
- F 9.2848 | Trains from Milano Centrale; the ferryLenno at 15:15
Villa Carlotta | 45.9862 | 9.23167756 | -73.9712 | In more films than anyone has 8735 | -7.869 | Day 2, 25 km: the longest climb emorial Museum; give it the morning
Miyajima | 3the rail pass on day four
Hakone | 35.2326 | 139onday 13 April: tour at 10:00, info session at 1.4806 | 1.1828 | The garden festival runs until rléans | 47.903 | 1.9093 | Bikes from Loire Vérday 20 June
Vernal Fall footbridge | 37.7277 | rday 14 March; Ireland’s oldest pub
The Stagights; the Nature Baths after dark
Akureyri | 65
Christiania | 55.6738 | 12.5992 | Walk, do not he quay
Rosenborg Castle | 55.6858 | 12.5773 | S 12.4536 | Closed on Sundays; the Sistine Chapel.9533 | -3.1883 | Collect the hire car on Leith  | Lunch on the wharf
Monterey | 36.6002 | -121.:00 slot
Porto | 41.1579 | -8.6291 | Port cellar The Apple I
- 1989: The web is proposed
- 2007: lunch?

- Ada
- Grace
- Alan
- Margaret
- Linus Restart the router and wait three minutes: is t--
- No internet at home
  - Does any other phon
    - Is the church hall free on Saturday? {.fr: The Saturday market: indoors or out?
---
- The  - Elif Demir (counter, weekends)
  - Tom Hale the brightest white looks grey there
  - Part th---
- Small Rooms: living well in less space
  -amp and will not say why he is leaving
  - Act trt, *The Ecology of Urban Habitats*, chapters 1 Weeds, walls and wastelands
    9. Light at nights them
    4. Pigeons, foxes and other neighbou  - A cool summer: run it again in 2028
  - Readfour weekdays
  - Budget

\`\`\`sheet {depth=2}
--- 400 street trees a year and has to choose whereand shorter ones, are most of the time saved
  -ells its work and not its hours behind a counter
    1. The flood of 1998: she carried the localCopy the link and you have copied the file
  - W - A reply within a day, Priya and Tom taking tu    - To 4,200 readers at 8 am on launch day
   no rent at all; hire anywhere
    - Against: the, a day ahead
    2. Water the plants; leave thes type F sockets at 230 V, the same as Spain and  - Two pairs of trousers and the grey jumper
  e | mailto:ada@example.com

- :camera: Instagram: Checks stock
- Sales: In stock?
- Warehouse: Pfffffeeeeeeeeecccffffa
.....afafffeeeeeeeeeefffa..aff.ffa....aff.ffa
......aff...ffaaaaff...ffa
.....e
....aaaaaaaaaa..........e
.........g.....tle: Weather icons
grid: 32
---
.
........d
.... 0 | https
k | 2 | 3 | 0 | 0 | 0 | sql
k | 2 | 4- | ---
o | 4 | 6 | 16 | 8 | 1b | Browser
o | 324 | 23 | 9 | 1o | :package **Packed** \\| in Leedtle: From order to doorstep
alt: How an order at8 | 2r |  | 15
r | 43 | 30 | 8 | 18 | 2b |  | 348;64:38;90:72;10:72;36:38;22:38
r | 64 | 20 | 4 1b | One button \\| Borrow, or Join the queue whethe top \\| most visits are to find one book
n | e: Library app: a book’s page
alt: A wireframer | 25 | 21 | 14 | 8 | 0 | Low table |  |
o | 18 a front room, 5.2 by 4.1 metres: a sofa facing r plan of a one-bedroom flat: a living room and | 1b | :book Books \\| and records
o | 3 | 34 | 1rst aid, toilets, face painting and the meeting i | 56 | 33 | 8 | 8 | 0p | flower | 357
i | 57 |appy 90th, Nan! With love from all of us at 14 M the returns book
k | 0 | 1 | 0 | 0 | 0 |
k | 1 ceipt? Yes: refund to the card. No: store credit
- Groundwater
- Plants :leaf:

~ Sea -> Clouds: API -> Cache
~ Worker -> Database
~ API -- Work Amy, Ben
- Table 3: Priya, Marco, Hannah, Leo, 
- Writing: Esther
- Code: Ravi, Tom
- Design & it round the Moon
- 1969-07-20: Eagle lands
- 19The phone becomes a computer
- 2022: Everyone ta The right one?
- People team: Makes the offer
-omeone
kind: lanes
---
- Manager: Writes the job Elizabeth Branwell -- Patrick Brontë + Maria Byemi | Restaurant manager
    - Ivy Cole | Bar
 ind: org
---
- Joan Achebe | Head teacher
  - To - Cy Lund | Platform
    - Di Shah | Apps
  - E a week
    - A bank account
    - Find a doctorry
    - Register with the parish
  - A flat
    Support
    - Help pages
    - Who answers, andSam, starting 1 March 2027.

## What is agreed

Wh
price = 0.28
cost = energy / kWh * price
cost/ strength
4 * dose
No more than four doses in 24, 24)
sydney = mod(new_york + 16, 24)
Hours on meals + trains + museums
dollars = euros * rate
 to celsius
-10 celsius to fahrenheit
1 acre to year = 1595
rise = this_year - last_year
rise / les tax in New York City
---
rate = 8.875%
lapto-06-18 18:00-19:00: Doors open, welcome drinks
-11-20 09:00-09:45: Keynote: open data people useapping every bench in Salford, Tomasz Nowak {col: Speakers' drinks, the Briton's Protection
- 20-09-30: Interviews with the staff and six regula-12-06: Week 11: parkrun flat out, long run 14 k: three easy runs, 20 km
  - [x] 2026-09-28 to 2-26 18:30-21:00: Winter launch at the Bell, thre-10-19 to 2026-10-30: Winter: layout and picture-12-12 09:00-15:00: Market stall, Kingsdown Squainating the croissant dough, in forty seconds {c:00-16:00: Open day and show: the heaviest marro7-04-03 to 2027-04-17: Plant the first earlies {gold tomatoes; Crimson Flowered broad beans.] {c
- 2026-12-05 12:00-13:00: at Fishponds Foxes {c 2026-11-07 10:00-11:00: v Bedminster Belles {co027-02-19: Marcus, half term with the children {orange: Joy
purple: Priya
red: Studio closed
---donations: Priya {color=green}
- 2026-12-05 12:3}
- 2026-11-14 12:30-15:30: Handing out: Mags {cs £412; the renewal letter came at £498.] {coly=month}
- 2026-11-03: Council tax, £148 (the l0: Children in Need: wear something spotty, £1
6-10-30: Half term {color=red}
- 2026-11-02: INS-
title: Hillside Primary, autumn term 2026
zone-11-07 10:00-11:30: Football, under-10s home gamweek times=9}
- 2027-03-13: Rent {every=month un30 | 80 | 20 | 2g |  | 0:100;0:40;18:10;36:45;55,0,-200,1,0; 9,0,0,0,1,0,d; 15,0,0,0,1,0,d
1 | 00r | map-pin
t | 3 | 25 | 16 | 3 | 0 | London
t along a dotted line from a pin at London to a pi,0; 12,0,0,0,0.6,0; 14,-40,-40,0,1.4,90; 23,-40,7! in rainbow letters, with stars spinning out b 5,0,0,0,1,0; 9,0,0,0,1,0; 10,0,0,0,1.3,0,w; 12, and 19, Thursday sunny and 23, each icon moving \\| a place to borrow books
t | 4 | 41 | 72 | 4  flash card reading la biblioteca turns over to the build is green, and a trophy that spins in, ,0,1,-15; 8,0,-12,0,1.2,15; 15,0,-2,0,1,-11
3 | o | star
i | 60 | 14 | 6 | 6 | 0r | heart
i | 20 ---
0 | 0,0,0,-120,0.8,0; 12,0,0,-120,0.8,0; 22ghts Film Festival, Halifax waterfront, 14 to 180,0,0,0,1,0; 5,0,0,0,1,0; 6,0,0,0,1.8,0; 12,0,0, 2b |
e | 46 | 26 | 2 | 2 | 2b |
e | 39 | 29 | 2 and bounces back up, its shadow growing as it nmes: 24
fps: 8
alt: A rocket lifts off and fliesunch plan {.title}

- Spring 2027

---

## :targ|  | Lemons | 25
| |  |  | Buyers | =SUMIF(B1:B9

\`\`\`image {alt="The stoop" w=1200 h=800}
asset:printing, espresso
- Cheap: instant noodles, wal ---
Lisbon | 38.7223 | -9.1393 | Pastel de natahouse, 14 North Moore Street
---
route: dots
---reet | 40.7324 | -74.0054 | The outside of the Fms’ Mass at 12:00, the Compostela at the offic| 42.8075 | -7.6159 | Day 1, 22 km: down the ste8 | -73.2032 | Friday at 11:00, then home on Rou first
Harvard | 42.377 | -71.1167 | Wednesday alandry | 47.34 | 0.5136 | The kitchen gardens, tranite steps, bring a rain shell
Nevada Fall | 3appy Isles | 37.7317 | -119.5585 | Shuttle stop one pint and move on
Kehoe’s | 53.3409 | -6.26fore the north: stock up
Mývatn | 65.6439 | -16--
Reykjavík | 64.1466 | -21.9426 | Pick up thequeue at seven
---
units: km
---
 Fountain | 41.9009 | 12.4833 | Before eight in ee hours
Glasgow | 55.8642 | -4.2518 | Drop the as
Santa Barbara | 34.4208 | -119.6982 | Two nigars across the river in Gaia
---
units: miles
--
---
Place | Lat:number | Lon:number | Note
--- https://tinylittleoffice.com/# Office Secret San   - Call the provider with the account number flabel=no}
  - Ruth Ellis decides by 1 pm on Fridabel=yes}
      - Move indoors: the hall takes 1

~ Rosa Moreno (born 1960) -- Lucía Byrne (bor   - Mei Lin (pastry)
    - Ruth Adeyemi (apprenhree nights at most
    - When it is time to movNell brings the new keeper, and Mara decides whect two: Winter
    - The storm
      - The light leaving when the winter ends
    - Nell Hanrahaing for wildlife; what the survey found
  - How il under the pavement
    3. Street trees and wh   - January to May 2027: buy the loggers and te ---
Temperature loggers, four of them spares | de on the numbers

~ The objection -> The thesis a designer costs us about three months of their: Is a four-day week good for a small business?
 the Reading Room on a Friday night
    - Thirty--
- Margaret Osei: thirty years at the Hillsidethe document
  - The problem {label="5 min"}
    checked in September: £3 to £6 a month.]
    Product
    - Pricing {.from label=sets}
      - in January
  - Take the floor above
    - For: for the trams
  - Tech
    - Phone, charger and - Ada Diaz | Chief executive
  - Ben Okoro | Eng
  - Marketing
    - Press
    - Social
  - Supp---
What | Qty:number | Units | Price:money
--- b
- Rose + Albert | m. 1948
  - Helen + Tom | m.fffffffafffffffaffffffa
.....afffffffaaaaaaaffffaaaaa
...abbbbbbbbbba..........e
....aaaaaaaaaa.gga
....aeeeeeea......agggggggggggga
.....aeeeea6
---
....cc....cc....
...cccc..cccc...
..cccccct: A browser asks a server, which reads the data 16 | 12 | 1 | Orders
n | 55 | 38 | 23 | 11 | 1 ds, out for delivery, delivered; the payment is  Volunteer of the year, Hartley Food Bank 2026.
1o |  |
i | 34 | 7 | 12 | 12 | 0o | trees |
v | e are in
k | 9 | 2 | 0 | 0 | 1 |
k | 10 | 3 | 0  18 | 32 | 9 | 1g | The cover from the cataloguember |  |
t | 64 | 24 | 15 | 3 | 01 | 5.2 × 4.1 ---
r | 8 | 3 | 54 | 44 | 0 |  |  |
r | 20 | 2 18 | 1p | Bathroom
l | 38 | 12 | 0 | 6 | 2 |
l || 38 | 2 | 10 | 46 | 0 | Hall
r | 48 | 2 | 30 |  1g | :flower Plants
o | 58 | 8 | 15 | 9 | 1b | age** \\| bands from 2 pm
o | 27 | 8 | 14 | 9 | 1tle: Elm Street block party
alt: A map of the Elthe corners.
tile: 8:c/....g/..e/......h/.g/.... 3 | 34 | 22 | 7 | 1o | Offer a repair \\| or a tr -- Printer: wifi
~ Router -- Television: cableind: net
---
- Router :server:
- Laptop :laptop: Browser -> API: requests
~ API -> Database: que dinner
kind: seating
---
- Top table: Jo, Sam, oking
- Fast & Cheap: fast food
- Cheap & Good: in July
kind: timeline
---
- 1969-07-16: Launch e talks to a machine
- 1969–2007: The network tographs the receipts
- Employee: Fills in the ccel
- Courier: Delivers it
- Customer: Signs fornos
kind: family
---
- Luis + Carmen Moreno | m. Price | m. 1975
    - Paul | b. 1978
    - Sam  Reception
    - Dan Hughes | Year 1
  - Grace O - Eve Marsh | Design
  - Flo Reyes | Sales
     mock
kind: mind
---
- Biology mock, 8 December plane:
  - Paperwork
    - A NIF tax number
    ct
    - Pricing
    - Onboarding
    - The firs: A curve and its slope
mode: graph
---
x from -e: A car loan over five years
---
principal = 24a diagnosis: 18.5 to 25 is the usual range for atle: Pace for the Prospect Park 10K
---
time = 5onday 2 November
---
new_york = 9
london = new_ygs = 2 * scale
The oven stays at 175 °C: check  (1 + rate)
receipt - before_tax
---
title: The tle: Saturday at the market
---
eggs = 6.50
brea027-06-19 14:00-15:30: Panel: making things in s 14:45-16:15: Workshop: your first open map {col1-19 10:30-12:00: Workshop: cleaning a council s6-11-19 08:30-09:15: Registration and coffee {cotle: A website for Hollow Pine Coffee
view: gant26-11-15: Weeks 7 and 8: tempo, 20 minutes; longWeek 2: 23 km, long run 8 km
  - 2026-10-05 to 2-11-16 to 2026-11-20: Spring: commission the fea: Winter: proofs out to the writers ^[Three work last orders for Christmas, by Tuesday noon {col7:00: Newsletter: what's in the oven this month omatoes and courgettes, the last frost past {col6: Chit the seed potatoes on the windowsill {col1-07: Tulip bulbs along the path {color=blue eve-10-10 to 2026-11-30: Lift parsnips and leeks, s026-10-13 19:00-20:30: Training, Riverside Leisuthree days between the bank holidays come out ofo-op, everyone
- 2026-12-23 10:00-14:00: **Chrisrange}
- 2026-12-05 09:30-12:30: Sorting donatio 17:30-19:30: Packing parcels: Dev {color=purplelunteers
zone: Europe/London
green: Priya
blue: 
orange: Renewals
red: Deadlines
---
- 2026-11-0o 2027-01-01: Christmas holidays {color=red}
- 2green every=week until=2026-12-14}
- 2026-09-10 ma visits from Leeds {color=blue}
- 2026-11-26 1thday {color=orange every=year}
- 2026-11-12 08:3-01 to 2027-03-03: Offsite {color=green}
- 2027r, and the words Good morning slide in from the 4 | Kafé Lindqvist
t | 4 | 19 | 72 | 5 | 0o3 | , with the words open till midnight below and a  4 | 2 | 72 | 6 | 03 | Saturday 24 October 2026 ,0,3,0; 7,0,0,0,3.4,0; 8,0,-600,0,3,0
3 | 0,0,-6r’s Eve at the Boathouse
t | 32 | 20 | 16 | 8 isbon, Monday 12 to Thursday 15 October 2026

Sh | 13 | 8 | 8 | 0o | sun
t | 1 | 24 | 18 | 7 | 0,,u90; 23,0,0,0,1,0,,u90
---
title: Lisbon this  to show the library, then turns back.
---
Kind  2 | 3 | 76 | 6 | 04 | Just a quick standup
i | mes: 16
fps: 12
alt: A meme: the words Just a qu| ---
t | 4 | 4 | 72 | 8 | 0p4 | Happy birthday,0 | 0 | 40 | 50 | 2r4 | night

Shape | Keys
--- ---
title: Harbour Lights opening night
frames: 1,0; 8,0,0,0,1.8,0; 14,0,0,0,1,0; experience development information different important available
 question together business company project customer product service research meeting
 schedule calendar document review design launch update report budget summary agenda
 through between because without before after should could would their there these those
 about which where while other first last next week month year today tomorrow
 people team plan work time need make take want know good new more most some
 Monday Tuesday Wednesday Thursday Friday Saturday Sunday
 January February March April May June July August September October November December
 what when will with have from they this that were been your our are was not but all can has had its
 The and for you the ing tion ed to of in is it on at as be or an by we us if so do no up
 rocket lightbulb target trending-up chart-column users heart star flag globe mail calendar clock
 map-pin dollar-sign zap shield check megaphone message-circle trophy compass puzzle laptop coffee
:number :money :percent :date :check :url | --- | --- | --- |
| =SUM(B1:B =AVERAGE( =MIN( =MAX( =ROUND(
What | Qty:number | Units | Price:money
Name | Price:money | About
Task | Start:date | Days:number | Done:percent
Place | Lat:number | Lon:number | Note
Kind | X:number | Y:number | W:number | H:number | Style | Label
Question | Answer
Front | Back
Clue | Answer

~ 
- [ ] 
- [x] 
  - 
    - 
1. 
> 

---

## 
### 
# 
\`\`\`sheet
\`\`\`draw
\`\`\`
{.title}
{.two}
**
---
title: 
by: 
created: 2026-
chart: bar
currency: $
tax: 
zone: America/New_York
units: km
mode: 
---
`);function iu(e,t){let n=[],r=0;new hl({dictionary:t},e=>{if((r+=e.length)>4194304)throw Error(`document too large`);n.push(e)}).push(e,!0);let i=new Uint8Array(r);return n.reduce((e,t)=>(i.set(t,e),e+t.length),0),i}function au(e,t){if(e===`w`)return R(iu(t,ru));if(e===`v`)return R(iu(t));if(e===`y`)return R(iu(t,nu));if(e===`z`)return R(iu(t));if(e===`r`)return R(t);throw Error(`unknown flag`)}let ou=`0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz`,su={};for(let e=0;e<62;e++)su[ou[e]]=e;let cu=Array.from({length:33},(e,t)=>{let n=0;for(;62n**BigInt(n)<256n**BigInt(t);)n++;return n}),lu=new Map(cu.map((e,t)=>[e,t]));function uu(e){let t=cu[32],n=lu.get(e.length%t);if(n===void 0)throw Error(`bad base62`);let r=new Uint8Array(Math.floor(e.length/t)*32+n);for(let n=0,i=0;n<e.length;n+=t){let a=e.slice(n,n+t),o=lu.get(a.length),s=0n;for(let e of a){let t=su[e];if(t===void 0)throw Error(`bad base62`);s=s*62n+BigInt(t)}if(s>>BigInt(8*o))throw Error(`bad base62`);for(let e=o-1;e>=0;e--,s>>=8n)r[i+e]=Number(s&255n);i+=o}return r}function du(e,t){let n=65535,r=e=>{n^=e<<8;for(let e=0;e<8;e++)n=n&32768?(n<<1^4129)&65535:n<<1&65535};return r(e.charCodeAt(0)),t.forEach(r),n}let fu=e=>ou[Math.floor(e/3844)]+ou[Math.floor(e/62)%62]+ou[e%62];function pu(e){let t=e[0]??``,n=uu(eu(e.slice(4)));if(e.length<4||fu(du(t,n))!==e.slice(1,4))throw Error(`damaged`);return{flag:t,bytes:n}}let mu=e=>/^[wve]/.test(e)?2:+!!/^[yzrE]/.test(e);function hu(e){let t=e;for(let e=0;e<4;e++){let e;try{e=decodeURIComponent(t)}catch{break}if(e===t)break;t=e}return(t=t.replace(/^[^0-9A-Za-z]+/,``)).replace(mu(t)===1?/[^0-9A-Za-z~_-]/g:/[^0-9A-Za-z]/g,``)}let gu=e=>/^[eE]/.test(e);function _u(e){if(!e)return``;try{let t=mu(e);if(t===2){let{flag:t,bytes:n}=pu(e);return au(t,n)}return t===1?au(e[0],tu(e.slice(1))):``}catch{return``}}let ed=/^#\/v(\d+)\/([a-z][a-z0-9-]*)(?:\.([A-Za-z0-9.]+))?(?:\/([^?]*))?(?:\?(.*))?$/,td=/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/,nd=e=>td.test(e),rd=e=>{let t=e.get(`lang`)??``;return nd(t)?{lang:t}:{}};function id(e){let t=ed.exec(e);if(!t){let t=e.indexOf(`?`),n=new URLSearchParams(t<0?``:e.slice(t+1).replace(/\?/g,`&`));return{app:null,payload:``,version:2,view:``,display:!1,arrived:null,sealed:!1,...rd(n)}}let n=new URLSearchParams((t[5]??``).replace(/\?/g,`&`)),r=n.get(`s`)??``,i=n.get(`x`)??``,a=/^[a-z0-9]{7}$/.test(r)&&/^\d{1,15}$/.test(i)?{id:r,expires:Number(i)}:null,o=parseInt(t[1],10),s=hu(t[4]??``);return{app:t[2],payload:s,version:o,view:t[3]??``,display:n.has(`d`),arrived:a,sealed:gu(s),...n.has(`show`)?{show:!0}:{},...rd(n),...n.has(`text`)?{text:!0}:{}}}function ad(e,t=``,n=``,r=!1,i=null,a=null){let o=[...r?[`d`]:[],...i?[`s=${i.id}`,`x=${i.expires}`]:[],...a?[`lang=${a}`]:[]],s=o.length?`?${o.join(`&`)}`:``;return`${mu(t)===1?`#/v1/`:`#/v2/`}${e}${n?`.`+n:``}${t?`/`+_l(t):``}${s}`}
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
let od=[[`path`,{d:`M12 6.528V3a1 1 0 0 1 1-1h0`}],[`path`,{d:`M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21`}]],sd=[[`path`,{d:`m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526`}],[`circle`,{cx:`12`,cy:`8`,r:`6`}]],cd=[[`path`,{d:`M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5`}],[`path`,{d:`M15 12h.01`}],[`path`,{d:`M19.38 6.813A9 9 0 0 1 20.8 10.2a2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1`}],[`path`,{d:`M9 12h.01`}]],ld=[[`path`,{d:`M17 11h1a3 3 0 0 1 0 6h-1`}],[`path`,{d:`M9 12v6`}],[`path`,{d:`M13 12v6`}],[`path`,{d:`M14 7.5c-1 0-1.44.5-3 .5s-2-.5-3-.5-1.72.5-2.5.5a2.5 2.5 0 0 1 0-5c.78 0 1.57.5 2.5.5S9.44 2 11 2s2 1.5 3 1.5 1.72-.5 2.5-.5a2.5 2.5 0 0 1 0 5c-.78 0-1.5-.5-2.5-.5Z`}],[`path`,{d:`M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8`}]],ud=[[`path`,{d:`M10.268 21a2 2 0 0 0 3.464 0`}],[`path`,{d:`M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326`}]],dd=[[`circle`,{cx:`18.5`,cy:`17.5`,r:`3.5`}],[`circle`,{cx:`5.5`,cy:`17.5`,r:`3.5`}],[`circle`,{cx:`15`,cy:`5`,r:`1`}],[`path`,{d:`M12 17.5V14l-3-3 4-3 2 3h2`}]],fd=[[`path`,{d:`M16 7h.01`}],[`path`,{d:`M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20`}],[`path`,{d:`m20 7 2 .5-2 .5`}],[`path`,{d:`M10 18v3`}],[`path`,{d:`M14 17.75V21`}],[`path`,{d:`M7 18a6 6 0 0 0 3.84-10.61`}]],pd=[[`path`,{d:`M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20`}]],md=[[`path`,{d:`M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z`}]],hd=[[`path`,{d:`M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16`}],[`rect`,{width:`20`,height:`14`,x:`2`,y:`6`,rx:`2`}]],gd=[[`path`,{d:`M12 20v-9`}],[`path`,{d:`M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z`}],[`path`,{d:`M14.12 3.88 16 2`}],[`path`,{d:`M21 21a4 4 0 0 0-3.81-4`}],[`path`,{d:`M21 5a4 4 0 0 1-3.55 3.97`}],[`path`,{d:`M22 13h-4`}],[`path`,{d:`M3 21a4 4 0 0 1 3.81-4`}],[`path`,{d:`M3 5a4 4 0 0 0 3.55 3.97`}],[`path`,{d:`M6 13H2`}],[`path`,{d:`m8 2 1.88 1.88`}],[`path`,{d:`M9 7.13V6a3 3 0 1 1 6 0v1.13`}]],_d=[[`path`,{d:`M10 12h4`}],[`path`,{d:`M10 8h4`}],[`path`,{d:`M14 21v-3a2 2 0 0 0-4 0v3`}],[`path`,{d:`M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2`}],[`path`,{d:`M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16`}]],ef=[[`path`,{d:`M8 2v3`}],[`path`,{d:`M16 2v3`}],[`rect`,{x:`3`,y:`3`,width:`18`,height:`18`,rx:`2`}],[`path`,{d:`M3 9h18`}]],tf=[[`path`,{d:`M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z`}],[`circle`,{cx:`12`,cy:`13`,r:`3`}]],nf=[[`path`,{d:`M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2`}],[`circle`,{cx:`7`,cy:`17`,r:`2`}],[`path`,{d:`M9 17h6`}],[`circle`,{cx:`17`,cy:`17`,r:`2`}]],rf=[[`path`,{d:`M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z`}],[`path`,{d:`M8 14v.5`}],[`path`,{d:`M16 14v.5`}],[`path`,{d:`M11.25 16.25h1.5L12 17l-.75-.75Z`}]],af=[[`path`,{d:`M3 3v16a2 2 0 0 0 2 2h16`}],[`path`,{d:`M18 17V9`}],[`path`,{d:`M13 17V5`}],[`path`,{d:`M8 17v-3`}]],of=[[`path`,{d:`M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z`}],[`path`,{d:`M21.21 15.89A10 10 0 1 1 8 2.83`}]],sf=[[`path`,{d:`M20 6 9 17l-5-5`}]],cf=[[`path`,{d:`m6 9 6 6 6-6`}]],lf=[[`path`,{d:`m18 15-6-6-6 6`}]],uf=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`path`,{d:`m16 9-5.5 5.5L8 12`}]],df=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`path`,{d:`M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5`}],[`path`,{d:`M12 17h.01`}]],ff=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`path`,{d:`m15 9-6 6`}],[`path`,{d:`m9 9 6 6`}]],pf=[[`path`,{d:`M11 14h10`}],[`path`,{d:`M16 4h2a2 2 0 0 1 2 2v1.344`}],[`path`,{d:`m17 18 4-4-4-4`}],[`path`,{d:`M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 1.793-1.113`}],[`rect`,{x:`8`,y:`2`,width:`8`,height:`4`,rx:`1`}]],mf=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`path`,{d:`M12 6v6l4 2`}]],hf=[[`path`,{d:`M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z`}]],gf=[[`path`,{d:`m16 18 6-6-6-6`}],[`path`,{d:`m8 6-6 6 6 6`}]],_f=[[`path`,{d:`M10 2v2`}],[`path`,{d:`M14 2v2`}],[`path`,{d:`M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1`}],[`path`,{d:`M6 2v2`}]],ep=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`path`,{d:`m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z`}]],tp=[[`rect`,{width:`14`,height:`14`,x:`8`,y:`8`,rx:`2`,ry:`2`}],[`path`,{d:`M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2`}]],np=[[`ellipse`,{cx:`12`,cy:`5`,rx:`9`,ry:`3`}],[`path`,{d:`M3 5V19A9 3 0 0 0 21 19V5`}],[`path`,{d:`M3 12A9 3 0 0 0 21 12`}]],rp=[[`path`,{d:`M11.25 16.25h1.5L12 17z`}],[`path`,{d:`M16 14v.5`}],[`path`,{d:`M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444a11.702 11.702 0 0 0-.493-3.309`}],[`path`,{d:`M8 14v.5`}],[`path`,{d:`M8.5 8.5c-.384 1.05-1.083 2.028-2.344 2.5-1.931.722-3.576-.297-3.656-1-.113-.994 1.177-6.53 4-7 1.923-.321 3.651.845 3.651 2.235A7.497 7.497 0 0 1 14 5.277c0-1.39 1.844-2.598 3.767-2.277 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5`}]],ip=[[`path`,{d:`M12 3v18`}],[`path`,{d:`M17 5H9.5a1 1 0 000 7h5a1 1 0 010 7H6`}]],ap=[[`path`,{d:`M12 15V3`}],[`path`,{d:`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`}],[`path`,{d:`m7 10 5 5 5-5`}]],op=[[`path`,{d:`M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z`}],[`path`,{d:`m2.5 21.5 1.4-1.4`}],[`path`,{d:`m20.1 3.9 1.4-1.4`}],[`path`,{d:`M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z`}],[`path`,{d:`m9.6 14.4 4.8-4.8`}]],sp=[[`path`,{d:`M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19`}],[`circle`,{cx:`18`,cy:`16`,r:`3`}],[`circle`,{cx:`6`,cy:`19`,r:`3`}]],cp=[[`path`,{d:`M15 3h6v6`}],[`path`,{d:`M10 14 21 3`}],[`path`,{d:`M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6`}]],lp=[[`path`,{d:`M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0`}],[`circle`,{cx:`12`,cy:`12`,r:`3`}]],up=[[`path`,{d:`M15 10V9`}],[`path`,{d:`M9 10V9`}],[`path`,{d:`M9 16a5 5 0 016 0`}],[`circle`,{cx:`12`,cy:`12`,r:`10`}]],dp=[[`path`,{d:`M15 10V9`}],[`path`,{d:`M16.472 15a6 6 0 01-8.943 0`}],[`path`,{d:`M9 10V9`}],[`circle`,{cx:`12`,cy:`12`,r:`10`}]],fp=[[`path`,{d:`M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35`}],[`path`,{d:`M14 2v5a1 1 0 0 0 1 1h5`}],[`path`,{d:`M14 19h6`}],[`path`,{d:`M17 16v6`}]],pp=[[`path`,{d:`M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z`}],[`path`,{d:`M14 2v5a1 1 0 0 0 1 1h5`}],[`path`,{d:`M10 9H8`}],[`path`,{d:`M16 13H8`}],[`path`,{d:`M16 17H8`}]],mp=[[`rect`,{width:`18`,height:`18`,x:`3`,y:`3`,rx:`2`}],[`path`,{d:`M7 3v18`}],[`path`,{d:`M3 7.5h4`}],[`path`,{d:`M3 12h18`}],[`path`,{d:`M3 16.5h4`}],[`path`,{d:`M17 3v18`}],[`path`,{d:`M17 7.5h4`}],[`path`,{d:`M17 16.5h4`}]],hp=[[`path`,{d:`M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z`}],[`path`,{d:`M18 12v.5`}],[`path`,{d:`M16 17.93a9.77 9.77 0 0 1 0-11.86`}],[`path`,{d:`M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33`}],[`path`,{d:`M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4`}],[`path`,{d:`m16.01 17.93-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98`}]],gp=[[`path`,{d:`M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528`}]],_p=[[`path`,{d:`M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4`}]],em=[[`path`,{d:`M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1`}],[`circle`,{cx:`12`,cy:`8`,r:`2`}],[`path`,{d:`M12 10v12`}],[`path`,{d:`M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z`}],[`path`,{d:`M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5Z`}]],tm=[[`path`,{d:`M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z`}]],nm=[[`line`,{x1:`6`,x2:`10`,y1:`11`,y2:`11`}],[`line`,{x1:`8`,x2:`8`,y1:`9`,y2:`13`}],[`line`,{x1:`15`,x2:`15.01`,y1:`12`,y2:`12`}],[`line`,{x1:`18`,x2:`18.01`,y1:`10`,y2:`10`}],[`path`,{d:`M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z`}]],rm=[[`path`,{d:`M12 7v14`}],[`path`,{d:`M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8`}],[`path`,{d:`M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5`}],[`rect`,{x:`3`,y:`7`,width:`18`,height:`4`,rx:`1`}]],im=[[`circle`,{cx:`18`,cy:`18`,r:`3`}],[`circle`,{cx:`6`,cy:`6`,r:`3`}],[`path`,{d:`M13 6h3a2 2 0 0 1 2 2v7`}],[`path`,{d:`M11 18H8a2 2 0 0 1-2-2V9`}]],am=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`path`,{d:`M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20`}],[`path`,{d:`M2 12h20`}]],om=[[`path`,{d:`M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z`}],[`path`,{d:`M22 10v6`}],[`path`,{d:`M6 12.5V16a6 3 0 0 0 12 0v-3.5`}]],sm=[[`path`,{d:`m15 12-9.373 9.373a1 1 0 0 1-3.001-3L12 9`}],[`path`,{d:`m18 15 4-4`}],[`path`,{d:`m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172v-.344a2 2 0 0 0-.586-1.414l-1.657-1.657A6 6 0 0 0 12.516 3H9l1.243 1.243A6 6 0 0 1 12 8.485V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5`}]],cm=[[`path`,{d:`M10 16h.01`}],[`path`,{d:`M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z`}],[`path`,{d:`M21.946 12.013H2.054`}],[`path`,{d:`M6 16h.01`}]],lm=[[`path`,{d:`M4 12h8`}],[`path`,{d:`M4 18V6`}],[`path`,{d:`M12 18V6`}],[`path`,{d:`m17 12 3-2v8`}]],um=[[`path`,{d:`M4 12h8`}],[`path`,{d:`M4 18V6`}],[`path`,{d:`M12 18V6`}],[`path`,{d:`M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1`}]],dm=[[`path`,{d:`M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3`}]],fm=[[`path`,{d:`M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5`}]],pm=[[`path`,{d:`m9 11-6 6v3h9l3-3`}],[`path`,{d:`m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4`}]],mm=[[`path`,{d:`M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8`}],[`path`,{d:`M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z`}]],hm=[[`rect`,{width:`18`,height:`18`,x:`3`,y:`3`,rx:`2`,ry:`2`}],[`circle`,{cx:`9`,cy:`9`,r:`2`}],[`path`,{d:`m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21`}]],gm=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`path`,{d:`M12 16v-4`}],[`path`,{d:`M12 8h.01`}]],_m=[[`line`,{x1:`19`,x2:`10`,y1:`4`,y2:`4`}],[`line`,{x1:`14`,x2:`5`,y1:`20`,y2:`20`}],[`line`,{x1:`15`,x2:`9`,y1:`4`,y2:`20`}]],eh=[[`path`,{d:`M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z`}],[`circle`,{cx:`16.5`,cy:`7.5`,r:`.5`,fill:`currentColor`}]],th=[[`path`,{d:`m2 21 9.6-9.6`}],[`path`,{d:`m7.5 15.5 2.3 2.3a1 1 0 0 1 0 1.4l-2.1 2.1a1 1 0 0 1-1.4 0L4 19`}],[`circle`,{cx:`15.5`,cy:`7.5`,r:`5.5`}]],nh=[[`path`,{d:`M10 8h.01`}],[`path`,{d:`M12 12h.01`}],[`path`,{d:`M14 8h.01`}],[`path`,{d:`M16 12h.01`}],[`path`,{d:`M18 8h.01`}],[`path`,{d:`M6 8h.01`}],[`path`,{d:`M7 16h10`}],[`path`,{d:`M8 12h.01`}],[`rect`,{width:`20`,height:`16`,x:`2`,y:`4`,rx:`2`}]],rh=[[`path`,{d:`m5 8 6 6`}],[`path`,{d:`m4 14 6-6 2-3`}],[`path`,{d:`M2 5h12`}],[`path`,{d:`M7 2h1`}],[`path`,{d:`m22 22-5-10-5 10`}],[`path`,{d:`M14 18h6`}]],ih=[[`path`,{d:`M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z`}],[`path`,{d:`M20.054 15.987H3.946`}]],ah=[[`rect`,{width:`7`,height:`7`,x:`3`,y:`3`,rx:`1`}],[`rect`,{width:`7`,height:`7`,x:`14`,y:`3`,rx:`1`}],[`rect`,{width:`7`,height:`7`,x:`14`,y:`14`,rx:`1`}],[`rect`,{width:`7`,height:`7`,x:`3`,y:`14`,rx:`1`}]],oh=[[`path`,{d:`M11 20a10 10 0 0010-10 25.9 25.9 0 00-1.04-7.281 1 1 0 00-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0011 20`}],[`path`,{d:`M2 21a5 5 0 012.911-4.544C7.613 15.212 8.351 15.24 11 13`}]],sh=[[`path`,{d:`M6 12h9a4 4 0 010 8H7a1 1 0 01-1-1V5a1 1 0 011-1h7a4 4 0 010 8`}]],ch=[[`path`,{d:`M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5`}],[`path`,{d:`M9 18h6`}],[`path`,{d:`M10 22h4`}]],lh=[[`path`,{d:`M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71`}],[`path`,{d:`M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71`}]],uh=[[`path`,{d:`M21 5H11`}],[`path`,{d:`M21 12H11`}],[`path`,{d:`M21 19H11`}],[`path`,{d:`m7 8-4 4 4 4`}]],dh=[[`path`,{d:`M21 5H11`}],[`path`,{d:`M21 12H11`}],[`path`,{d:`M21 19H11`}],[`path`,{d:`m3 8 4 4-4 4`}]],fh=[[`path`,{d:`M11 5h10`}],[`path`,{d:`M11 12h10`}],[`path`,{d:`M11 19h10`}],[`path`,{d:`M4 4h1v5`}],[`path`,{d:`M4 9h2`}],[`path`,{d:`M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02`}]],ph=[[`path`,{d:`M3 5h.01`}],[`path`,{d:`M3 12h.01`}],[`path`,{d:`M3 19h.01`}],[`path`,{d:`M8 5h13`}],[`path`,{d:`M8 12h13`}],[`path`,{d:`M8 19h13`}]],mh=[[`rect`,{width:`18`,height:`11`,x:`3`,y:`11`,rx:`2`,ry:`2`}],[`path`,{d:`M7 11V7a5 5 0 0 1 10 0v4`}]],hh=[[`rect`,{width:`18`,height:`11`,x:`3`,y:`11`,rx:`2`,ry:`2`}],[`path`,{d:`M7 11V7a5 5 0 0 1 9.9-1`}]],gh=[[`path`,{d:`m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7`}],[`rect`,{x:`2`,y:`4`,width:`20`,height:`16`,rx:`2`}]],_h=[[`path`,{d:`M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0`}],[`circle`,{cx:`12`,cy:`10`,r:`3`}]],eg=[[`path`,{d:`M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z`}],[`path`,{d:`M15 5.764v15`}],[`path`,{d:`M9 3.236v15`}]],tg=[[`path`,{d:`M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z`}],[`path`,{d:`M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14`}],[`path`,{d:`M8 6v8`}]],ng=[[`path`,{d:`M4 5h16`}],[`path`,{d:`M4 12h16`}],[`path`,{d:`M4 19h16`}]],rg=[[`path`,{d:`M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719`}]],ig=[[`path`,{d:`M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z`}],[`path`,{d:`M12 8v6`}],[`path`,{d:`M9 11h6`}]],ag=[[`path`,{d:`M5 12h14`}]],og=[[`path`,{d:`M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401`}]],sg=[[`path`,{d:`m8 3 4 8 5-5 5 15H2L8 3z`}]],cg=[[`path`,{d:`M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z`}],[`path`,{d:`M12 22V12`}],[`polyline`,{points:`3.29 7 12 12 20.71 7`}],[`path`,{d:`m7.5 4.27 9 5.15`}]],lg=[[`path`,{d:`m14.622 17.897-10.68-2.913`}],[`path`,{d:`M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z`}],[`path`,{d:`M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15`}]],ug=[[`path`,{d:`M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z`}],[`circle`,{cx:`13.5`,cy:`6.5`,r:`.5`,fill:`currentColor`}],[`circle`,{cx:`17.5`,cy:`10.5`,r:`.5`,fill:`currentColor`}],[`circle`,{cx:`6.5`,cy:`12.5`,r:`.5`,fill:`currentColor`}],[`circle`,{cx:`8.5`,cy:`7.5`,r:`.5`,fill:`currentColor`}]],dg=[[`path`,{d:`M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z`}],[`path`,{d:`m15 5 4 4`}]],fg=[[`path`,{d:`M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384`}]],pg=[[`path`,{d:`m12 14-1 1`}],[`path`,{d:`m13.75 18.25-1.25 1.42`}],[`path`,{d:`M17.775 5.654a15.68 15.68 0 0 0-12.121 12.12`}],[`path`,{d:`M18.8 9.3a1 1 0 0 0 2.1 7.7`}],[`path`,{d:`M21.964 20.732a1 1 0 0 1-1.232 1.232l-18-5a1 1 0 0 1-.695-1.232A19.68 19.68 0 0 1 15.732 2.037a1 1 0 0 1 1.232.695z`}]],mg=[[`path`,{d:`M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z`}]],hg=[[`path`,{d:`M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z`}]],gg=[[`path`,{d:`M5 12h14`}],[`path`,{d:`M12 5v14`}]],_g=[[`path`,{d:`M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2`}],[`path`,{d:`M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6`}],[`rect`,{x:`6`,y:`14`,width:`12`,height:`8`,rx:`1`}]],e_=[[`path`,{d:`M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z`}]],t_=[[`rect`,{width:`5`,height:`5`,x:`3`,y:`3`,rx:`1`}],[`rect`,{width:`5`,height:`5`,x:`16`,y:`3`,rx:`1`}],[`rect`,{width:`5`,height:`5`,x:`3`,y:`16`,rx:`1`}],[`path`,{d:`M21 16h-3a2 2 0 0 0-2 2v3`}],[`path`,{d:`M21 21v.01`}],[`path`,{d:`M12 7v3a2 2 0 0 1-2 2H7`}],[`path`,{d:`M3 12h.01`}],[`path`,{d:`M12 3h.01`}],[`path`,{d:`M12 16v.01`}],[`path`,{d:`M16 12h1`}],[`path`,{d:`M21 12v.01`}],[`path`,{d:`M12 21v-1`}]],n_=[[`path`,{d:`m15 14 5-5-5-5`}],[`path`,{d:`M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13`}]],r_=[[`path`,{d:`M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5`}],[`path`,{d:`M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09`}],[`path`,{d:`M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z`}],[`path`,{d:`M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05`}]],i_=[[`circle`,{cx:`6`,cy:`6`,r:`3`}],[`path`,{d:`M8.12 8.12 12 12`}],[`path`,{d:`M20 4 8.12 15.88`}],[`circle`,{cx:`6`,cy:`18`,r:`3`}],[`path`,{d:`M14.8 14.8 20 20`}]],a_=[[`path`,{d:`m21 21-4.34-4.34`}],[`circle`,{cx:`11`,cy:`11`,r:`8`}]],o_=[[`path`,{d:`M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z`}],[`path`,{d:`m21.854 2.147-10.94 10.939`}]],s_=[[`rect`,{width:`20`,height:`8`,x:`2`,y:`2`,rx:`2`,ry:`2`}],[`rect`,{width:`20`,height:`8`,x:`2`,y:`14`,rx:`2`,ry:`2`}],[`line`,{x1:`6`,x2:`6.01`,y1:`6`,y2:`6`}],[`line`,{x1:`6`,x2:`6.01`,y1:`18`,y2:`18`}]],c_=[[`path`,{d:`M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915`}],[`circle`,{cx:`12`,cy:`12`,r:`3`}]],l_=[[`circle`,{cx:`18`,cy:`5`,r:`3`}],[`circle`,{cx:`6`,cy:`12`,r:`3`}],[`circle`,{cx:`18`,cy:`19`,r:`3`}],[`line`,{x1:`8.59`,x2:`15.42`,y1:`13.51`,y2:`17.49`}],[`line`,{x1:`15.41`,x2:`8.59`,y1:`6.51`,y2:`10.49`}]],u_=[[`path`,{d:`M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z`}],[`path`,{d:`m9 12 2 2 4-4`}]],d_=[[`path`,{d:`M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z`}]],f_=[[`path`,{d:`m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18`}],[`path`,{d:`M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25`}],[`circle`,{cx:`18`,cy:`20`,r:`2`}],[`circle`,{cx:`8`,cy:`20`,r:`2`}]],p_=[[`rect`,{width:`14`,height:`20`,x:`5`,y:`2`,rx:`2`,ry:`2`}],[`path`,{d:`M12 18h.01`}]],m_=[[`path`,{d:`M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z`}]],h_=[[`path`,{d:`M16 4H9a3 3 0 0 0-2.83 4`}],[`path`,{d:`M14 12a4 4 0 0 1 0 8H6`}],[`line`,{x1:`4`,x2:`20`,y1:`12`,y2:`12`}]],g_=[[`path`,{d:`M12 2v2`}],[`path`,{d:`M14.837 16.385a6 6 0 1 1-7.223-7.222c.624-.147.97.66.715 1.248a4 4 0 0 0 5.26 5.259c.589-.255 1.396.09 1.248.715`}],[`path`,{d:`M16 12a4 4 0 0 0-4-4`}],[`path`,{d:`m19 5-1.256 1.256`}],[`path`,{d:`M20 12h2`}]],__=[[`circle`,{cx:`12`,cy:`12`,r:`4`}],[`path`,{d:`M12 2v2`}],[`path`,{d:`M12 20v2`}],[`path`,{d:`m4.93 4.93 1.41 1.41`}],[`path`,{d:`m17.66 17.66 1.41 1.41`}],[`path`,{d:`M2 12h2`}],[`path`,{d:`M20 12h2`}],[`path`,{d:`m6.34 17.66-1.41 1.41`}],[`path`,{d:`m19.07 4.93-1.41 1.41`}]],e1=[[`path`,{d:`m4 19 8-8`}],[`path`,{d:`m12 19-8-8`}],[`path`,{d:`M20 12h-4c0-1.5.442-2 1.5-2.5S20 8.334 20 7.002c0-.472-.17-.93-.484-1.29a2.105 2.105 0 0 0-2.617-.436c-.42.239-.738.614-.899 1.06`}]],t1=[[`path`,{d:`M3 9h18`}],[`path`,{d:`M9 3v18`}],[`rect`,{x:`3`,y:`3`,width:`18`,height:`18`,rx:`2`}]],n1=[[`circle`,{cx:`12`,cy:`12`,r:`10`}],[`circle`,{cx:`12`,cy:`12`,r:`6`}],[`circle`,{cx:`12`,cy:`12`,r:`2`}]],r1=[[`path`,{d:`M21 5H3`}],[`path`,{d:`M17 12H7`}],[`path`,{d:`M19 19H5`}]],i1=[[`path`,{d:`M21 5H3`}],[`path`,{d:`M21 12H9`}],[`path`,{d:`M21 19H7`}]],a1=[[`path`,{d:`M3 5h18`}],[`path`,{d:`M3 12h18`}],[`path`,{d:`M3 19h18`}]],o1=[[`path`,{d:`M21 5H3`}],[`path`,{d:`M15 12H3`}],[`path`,{d:`M17 19H3`}]],s1=[[`path`,{d:`M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z`}],[`path`,{d:`M17 14V2`}]],c1=[[`path`,{d:`M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z`}],[`path`,{d:`M7 10v12`}]],l1=[[`path`,{d:`M10 11v6`}],[`path`,{d:`M14 11v6`}],[`path`,{d:`M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6`}],[`path`,{d:`M3 6h18`}],[`path`,{d:`M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2`}]],u1=[[`path`,{d:`M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z`}],[`path`,{d:`M7 16v6`}],[`path`,{d:`M13 19v3`}],[`path`,{d:`M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5`}]],d1=[[`path`,{d:`M16 17h6v-6`}],[`path`,{d:`m22 17-8.5-8.5-5 5L2 7`}]],f1=[[`path`,{d:`M16 7h6v6`}],[`path`,{d:`m22 7-8.5 8.5-5-5L2 17`}]],p1=[[`path`,{d:`m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3`}],[`path`,{d:`M12 9v4`}],[`path`,{d:`M12 17h.01`}]],m1=[[`path`,{d:`M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2`}],[`path`,{d:`M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2`}],[`path`,{d:`M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3`}],[`path`,{d:`M4 22h16`}],[`path`,{d:`M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z`}],[`path`,{d:`M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3`}]],h1=[[`path`,{d:`M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2`}],[`path`,{d:`M15 18H9`}],[`path`,{d:`M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14`}],[`circle`,{cx:`17`,cy:`18`,r:`2`}],[`circle`,{cx:`7`,cy:`18`,r:`2`}]],g1=[[`path`,{d:`M6 4v6a6 6 0 0 0 12 0V4`}],[`line`,{x1:`4`,x2:`20`,y1:`20`,y2:`20`}]],_1=[[`path`,{d:`M9 14 4 9l5-5`}],[`path`,{d:`M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11`}]],e0=[[`path`,{d:`m18.84 12.25 1.72-1.71h-.02a5.004 5.004 0 0 0-.12-7.07 5.006 5.006 0 0 0-6.95 0l-1.72 1.71`}],[`path`,{d:`m5.17 11.75-1.71 1.71a5.004 5.004 0 0 0 .12 7.07 5.006 5.006 0 0 0 6.95 0l1.71-1.71`}],[`line`,{x1:`8`,x2:`8`,y1:`2`,y2:`5`}],[`line`,{x1:`2`,x2:`5`,y1:`8`,y2:`8`}],[`line`,{x1:`16`,x2:`16`,y1:`19`,y2:`22`}],[`line`,{x1:`19`,x2:`22`,y1:`16`,y2:`16`}]],t0=[[`path`,{d:`M12 3v12`}],[`path`,{d:`m17 8-5-5-5 5`}],[`path`,{d:`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`}]],n0=[[`path`,{d:`M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2`}],[`circle`,{cx:`12`,cy:`7`,r:`4`}]],r0=[[`path`,{d:`M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2`}],[`path`,{d:`M16 3.128a4 4 0 0 1 0 7.744`}],[`path`,{d:`M22 21v-2a4 4 0 0 0-3-3.87`}],[`circle`,{cx:`9`,cy:`7`,r:`4`}]],i0=[[`path`,{d:`M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z`}]],a0=[[`path`,{d:`M18 6 6 18`}],[`path`,{d:`m6 6 12 12`}]],o0=[[`path`,{d:`M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z`}]],s0={"common-close":"Close","common-link":"Link","common-open":"Open","common-select-all-words-of-box":"Select all (this field first, then the whole document)","common-check-or-uncheck-task":"Check or uncheck a task","bar-bold":"Bold","bar-italic":"Italic","bar-underline":"Underline","bar-strikethrough":"Strikethrough","bar-highlight":"Highlight","bar-bulleted-list":"Bulleted list","bar-numbered-list":"Numbered list","common-table":"Table","bar-footnote":"Footnote","common-footnote-n":"Footnote { $n }","common-app-document":"{ $app } document","common-noun":"A { $noun }","editor-code":"Code","editor-connection":"Connection","editor-n-rows":"{ $n ->","editor-address":"Address","editor-not-address":"Not an address","editor-set-link":"Set link","editor-open-link":"Open link","editor-change-link":"Change link","editor-remove-link":"Remove link","common-format":"Format","editor-done-lowercase":"done","editor-not-done":"not done","editor-this-browser-lets-page-paste":"This browser only allows pasting from the keyboard or the Paste menu.","common-bring-out":"Outdent","common-indent":"Indent","common-cancel":"Cancel","common-icon":"Icon","common-icon-or-emoji":"Icon or emoji","common-people":"People","common-copy":"Copy","common-comment":"Comment","common-open-this-change":"Open this change","common-move-down":"Move down","common-move-up":"Move up","common-paste":"Paste","common-cut":"Cut"},z=(e,t={})=>(s0[e]??e).replace(/\{ ?\$(\w+) ?\}/g,(e,n)=>t[n]??``),c0=()=>`en`
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
/**
* @license lucide v1.77.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
;
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/var l0=class extends dn{constructor(e){if(super(e),this.it=S,e.type!==ln.CHILD)throw Error(this.constructor.directiveName+`() can only be used in child bindings`)}render(e){if(e===S||e==null)return this._t=void 0,this.it=e;if(e===x)return e;if(typeof e!=`string`)throw Error(this.constructor.directiveName+`() called with a non-string value`);if(e===this.it)return this._t;this.it=e;let t=[e];return t.raw=t,this._t={_$litType$:this.constructor.resultType,strings:t,values:[]}}};l0.directiveName=`unsafeHTML`,l0.resultType=1;
/**
* @license
* Copyright 2017 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/var u0=class extends l0{};u0.directiveName=`unsafeSVG`,u0.resultType=2;let d0=un(u0);var f0=/* @__PURE__ */ r({}),p0=n((()=>{}));let B={alignCenter:r1,alignJustify:a1,alignLeft:o1,alignRight:i1,bold:sh,calendar:ef,check:sf,down:cf,up:lf,keys:nh,minus:ag,play:hg,copy:tp,download:ap,open:cp,view:lp,insert:fp,text:pp,folder:tm,globe:am,device:cm,heading1:lm,heading:um,highlight:pm,image:hm,outdent:uh,indent:dh,info:gm,help:df,italic:_m,language:rh,home:ah,link:lh,list:ph,listOrdered:fh,menu:ng,moon:og,pen:dg,plus:gg,print:_g,qr:t_,redo:n_,search:a_,share:l_,shield:u_,icon:dp,strike:h_,sun:__,auto:g_,footnote:e1,table:t1,trash:l1,underline:g1,undo:_1,unlink:e0,close:a0,lock:mh,unlock:hh,private:d_,key:eh,upload:t0,compare:im,code:gf,mail:gh,post:o_},m0={rocket:r_,lightbulb:ch,target:n1,"trending-up":f1,"trending-down":d1,"bar-chart":af,"pie-chart":of,users:r0,user:n0,heart:fm,star:m_,flag:gp,globe:am,mail:gh,phone:fg,calendar:ef,clock:mf,"map-pin":_h,home:mm,building:_d,briefcase:hd,dollar:ip,cart:f_,gift:rm,coffee:_f,sun:__,moon:og,cloud:hf,zap:o0,flame:_p,leaf:oh,trees:u1,mountain:sg,car:nf,plane:mg,bike:dd,camera:tf,music:sp,book:pd,bookmark:md,graduation:om,megaphone:tg,message:rg,bell:ud,settings:c_,wrench:i0,hammer:sm,shield:d_,lock:mh,key:th,search:a_,compass:ep,map:eg,idea:ch,puzzle:e_,trophy:m1,award:sd,smile:dp,frown:up,"thumbs-up":c1,"thumbs-down":s1,warning:p1,check:uf,x:ff,info:gm,help:df,package:cg,truck:h1,database:np,server:s_,laptop:ih,phone2:p_,printer:_g,scissors:i_,brush:lg,palette:ug,film:mp,headphones:dm,gamepad:nm,dumbbell:op,apple:od,pizza:pg,beer:ld,baby:cd,dog:rp,cat:rf,bird:fd,fish:hp,bug:gd,flower:em},h0=null,g0=!1,_0=/* @__PURE__ */ new Set;function ev(){if(!g0){g0=!0;for(let e of[..._0])e()}}let tv=()=>g0;function nv(){return g0?Promise.resolve():h0??=Promise.resolve().then(()=>(p0(),f0)).then(()=>ev(),()=>void(h0=null))}function rv(e){return _0.add(e),()=>void _0.delete(e)}let iv=e=>/^[a-z][a-z0-9-]*$/.test(e),av=e=>Object.hasOwn(m0,e)?m0[e]:void 0;function ov(e){return Object.entries(e).filter(([,e])=>e!==void 0).map(([e,t])=>`${e}="${String(t).replace(/"/g,`&quot;`)}"`).join(` `)}let sv=/* @__PURE__ */ new WeakMap,cv=e=>{let t=sv.get(e);return t===void 0&&sv.set(e,t=e.map(([e,t])=>`<${e} ${ov(t)}/>`).join(``)),t},lv=/* @__PURE__ */ new WeakMap;function V(e,t=20,n=``){let r=lv.get(e);r||lv.set(e,r=/* @__PURE__ */ new Map);let i=`${t} ${n}`,a=r.get(i);return a||(a=dt`<svg xmlns="http://www.w3.org/2000/svg" width=${t} height=${t} style=${`--i:${t/16}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="to-icon ${n}" aria-hidden="true">${d0(cv(e))}</svg>`,r.set(i,a)),a}let uv=(e,t)=>({k:`fence`,lang:`locked`,body:ad(e,t)});function dv(e){let{app:t,payload:n,sealed:r}=id(e.trim());return t&&r&&ml.appOf(t)&&t!==`locked`?{app:t,payload:n}:null}let H=E,U=H,W=[`b`,`i`,`u`,`s`,`h`,`c`],fv=[`center`,`right`,`justify`],pv=(e,t)=>e.block-t.block||e.offset-t.offset,mv=(e,t)=>pv(e,t)===0,G=e=>mv(e.anchor,e.focus),K=e=>pv(e.anchor,e.focus)<=0?[e.anchor,e.focus]:[e.focus,e.anchor],q=(e,t)=>({anchor:{block:e,offset:t},focus:{block:e,offset:t}}),hv=(e,t)=>!e&&!t||!!e&&!!t&&mv(e.anchor,t.anchor)&&mv(e.focus,t.focus),J=e=>e&&U(e)?N(e.runs):0;function gv(e,t){let n=Math.max(0,Math.min(t.block,e.length-1));return{block:n,offset:Math.max(0,Math.min(t.offset,J(e[n])))}}let _v=(e,t)=>({anchor:ny(e,t.anchor),focus:ny(e,t.focus)});function ey(e,t){let n=e=>{for(let n of t)if(n.op===`splice`)e.block>=n.at+n.n?e={block:e.block+n.blocks.length-n.n,offset:e.offset}:e.block>=n.at&&e.block>=n.at+n.blocks.length&&(e={block:n.at+n.blocks.length,offset:0});else if(n.op===`move`){let t=e.block;t>=n.at&&t<n.at+n.n?t=n.to+t-n.at:(t>=n.at+n.n&&(t-=n.n),t>=n.to&&(t+=n.n)),e={block:t,offset:e.offset}}else if(n.op===`text`&&n.at===e.block&&e.offset>n.from){let t=N(n.runs);e={block:e.block,offset:e.offset>=n.to?e.offset+t-(n.to-n.from):n.from+t}}return e};return{anchor:n(e.anchor),focus:n(e.focus)}}function ty(e,t,n){for(let r=t;r>=0&&r<e.length;r+=n)if(U(e[r]))return r;return-1}function ny(e,t,n=1){if(!e.length||U(e[Math.min(t.block,e.length-1)]))return gv(e,t);let r=ty(e,t.block,n);return r<0&&(r=ty(e,t.block,n===1?-1:1)),r<0?{block:0,offset:0}:{block:r,offset:r>t.block?0:J(e[r])}}function Y(e,t){let n=0;for(let r=0;r<e.length;r++){let i=D(e[r])?1:e[r].t.length;if(t>=n&&t<n+i)return{run:e[r],start:n,index:r};n+=i}return null}function ry(e,t){let n=(t>0?Y(e,t-1):null)?.run??Y(e,t)?.run;if(!n||D(n))return{};let r={};for(let e of W)n[e]&&(r[e]=!0);return n.href&&(r.href=n.href),r}let iy=e=>e.some(e=>e.t.trim())?e.filter(e=>e.t.trim()):e;function ay(e,t){let[n]=K(t),r=e[n.block];if(!r||!U(r))return{};if(G(t))return ry(r.runs,n.offset);let i=iy(cy(e,t).flatMap(e=>E(e)?e.runs:[]).filter(e=>!D(e)&&e.t));if(!i.length)return{};let a={};for(let e of W)i.every(t=>t[e])&&(a[e]=!0);return i[0].href&&i.every(e=>e.href===i[0].href)&&(a.href=i[0].href),a}function oy(e,t){let n=Y(e,t);return!n||D(n.run)?``:n.run.t[t-n.start]}let sy=e=>{if(!U(e))throw RangeError(`not words`);return e};function cy(e,t){let[n,r]=K(t),i=[];for(let t=n.block;t<=r.block&&t<e.length;t++){let a=e[t];if(!U(a)){i.push(a);continue}let o=t===n.block?n.offset:0,s=t===r.block?r.offset:N(a.runs);i.push({...a,runs:P(a.runs,o,s)})}return i}function X(e,t,n){let[r,i]=K(t),a=q(r.block,r.offset+N(n));if(r.block===i.block&&U(e[r.block]))return{ops:[{op:`text`,at:r.block,from:r.offset,to:i.offset,runs:n}],sel:a};let o=dy(e,r,i),s=e[i.block],c=P(o.runs,0,r.offset),l=U(s)?P(s.runs,i.offset,N(s.runs)):[];return{ops:[{op:`splice`,at:r.block,n:i.block-r.block+1,blocks:[{...o,runs:O([...c,...n,...l])}]}],sel:a}}let ly=(e,t)=>X(e,t,[]),uy=e=>({anchor:{block:0,offset:0},focus:{block:Math.max(0,e.length-1),offset:J(e[e.length-1])}});function dy(e,t,n){let r=e[t.block],i=t.block===0&&t.offset===0&&n.block===e.length-1&&n.offset>=J(e[n.block])&&e.length>1;return r&&U(r)&&!i?r:{k:`p`,runs:[]}}function fy(e,t,n){if(!n.length)return{ops:[],sel:t};let[r,i]=K(t),a=n[0],o=n[n.length-1];if(n.length===1&&H(a))return X(e,t,a.runs);let s=dy(e,r,i),c=e[i.block],l=P(s.runs,0,r.offset),u=U(c)?P(c.runs,i.offset,N(c.runs)):[],d=[],f=0,p=n.length,m;H(a)?(d.push(s.runs.length?{...s,runs:O([...l,...a.runs])}:a),f=1):l.length&&d.push({...s,runs:l}),H(o)&&n.length>1?(p=n.length-1,m={...o,runs:O([...o.runs,...u])}):m={k:`p`,runs:u},d.push(...n.slice(f,p));let h=r.block+d.length;return d.push(m),{ops:[{op:`splice`,at:r.block,n:i.block-r.block+1,blocks:d}],sel:q(h,N(m.runs)-N(u))}}let py=e=>e.depth>0?{...e,depth:e.depth-1}:{k:`p`,runs:e.runs,...e.a?{a:e.a}:{}};function my(e,t){let[n,r]=K(t),i=G(t)?sy(e[n.block]):dy(e,n,r);if(G(t)&&i.k===`li`&&!i.runs.length)return{ops:[{op:`splice`,at:n.block,n:1,blocks:[py(i)]}],sel:t};if(G(t)&&n.offset===0&&i.k!==`li`&&i.runs.length)return{ops:[{op:`splice`,at:n.block,n:0,blocks:[{k:`p`,runs:[]}]}],sel:q(n.block+1,0)};let a=e[r.block],o={...i,runs:O([...P(i.runs,0,n.offset),...U(a)?P(a.runs,r.offset,N(a.runs)):[]])},s=ll({head:{},blocks:[o]},0,n.offset),c=s[0]?.op===`splice`?s[0].blocks:[o],l=e[r.block+1];return G(t)&&i.k===`li`&&n.offset===N(i.runs)&&l?.k===`li`&&l.depth===i.depth+1&&c.length===2&&(c=[c[0],{k:`li`,depth:l.depth,...l.ord?{ord:!0}:{},...l.done===void 0?{}:{done:!1},runs:[]}]),{ops:[{op:`splice`,at:n.block,n:r.block-n.block+1,blocks:c}],sel:q(n.block+1,0)}}function hy(e,t,n){if(!G(t))return ly(e,t);let{block:r,offset:i}=t.anchor,a=sy(e[r]);if(i>0)return{ops:[{op:`text`,at:r,from:i-1,to:i,runs:[]}],sel:q(r,i-1)};if(n===`line`)return`exit`;let o=e[r+1];if(a.k===`li`&&!a.runs.length&&o?.k===`li`&&o.depth>a.depth){let t=r+1;for(;e[t]?.k===`li`&&e[t].depth>a.depth;)t++;let n=e.slice(r+1,t).map(e=>e.k===`li`?{...e,depth:Math.max(0,e.depth-1)}:e),i=ty(e,r-1,-1);return{ops:[{op:`splice`,at:r,n:t-r,blocks:n}],sel:i>=0?q(i,J(e[i])):q(r,0)}}if(a.k===`li`)return{ops:[{op:`splice`,at:r,n:1,blocks:[py(a)]}],sel:t};if(r===0)return n===`doc`?null:`exit`;let s=e[r-1];return U(s)?_y(r-1,s,a,q(r-1,N(s.runs))):{ops:[{op:`splice`,at:r-1,n:1,blocks:[]}],sel:q(r-1,0)}}function gy(e,t){if(!G(t))return ly(e,t);let{block:n,offset:r}=t.anchor,i=sy(e[n]);if(r<N(i.runs))return{ops:[{op:`text`,at:n,from:r,to:r+1,runs:[]}],sel:t};let a=e[n+1];return a?U(a)?_y(n,i,a,t):{ops:[{op:`splice`,at:n+1,n:1,blocks:[]}],sel:t}:null}function _y(e,t,n,r){return t.runs.length?n.runs.length?{ops:[{op:`splice`,at:e,n:2,blocks:ul(t,n)}],sel:r}:{ops:[{op:`splice`,at:e+1,n:1,blocks:[]}],sel:r}:{ops:[{op:`splice`,at:e,n:1,blocks:[]}],sel:q(e,0)}}function e2(e,t){return iy(cy(e,t).flatMap(e=>U(e)?e.runs:[]).filter(e=>!D(e)&&e.t))}function t2(e,t,n){let r=e2(e,t);return n2(e,t,n,!(r.length&&r.every(e=>e[n])))}function n2(e,t,n,r){let[i,a]=K(t),o=[];for(let t=i.block;t<=a.block;t++){let s=e[t];if(!s||!U(s))continue;let c=t===i.block?i.offset:0,l=t===a.block?a.offset:N(s.runs);if(c>=l)continue;let u=P(s.runs,c,l).map(e=>{if(D(e))return e;let t={...e};return n===`href`?typeof r==`string`&&r?t.href=r:delete t.href:r?t[n]=!0:delete t[n],t});o.push({op:`text`,at:t,from:c,to:l,runs:u})}return{ops:o,sel:t}}let r2=e=>{let[t,n]=K(e);return[t.block,n.block+1]},Z=(e,t)=>{let n={...e},r={...t?.id?{id:t.id}:{},...t?.cls?.length?{cls:t.cls}:{},...t?.kv&&Object.keys(t.kv).length?{kv:t.kv}:{}};return Object.keys(r).length?n.a=r:delete n.a,n};function i2(e,t,n){let[r,i]=r2(t),a=e.slice(r,i),o=a.filter(U),s=(n===`ul`?o.every(e=>e.k===`li`&&!e.ord):n===`ol`?o.every(e=>e.k===`li`&&!!e.ord):n===`quote`&&o.every(e=>e.k===`quote`))?`p`:n,c=s===`h1`||s===`h2`||s===`title`,l=[],u=[];a.forEach((e,t)=>{if(!U(e))return void l.push(e);let n=a2(e.a),i=c?gc(e.runs):-1,a=i<0?e.runs:P(e.runs,0,i);switch(s){case`p`:l.push(Z({k:`p`,runs:e.runs},n));return;case`quote`:l.push(Z({k:`quote`,runs:e.runs},n));return;case`h1`:l.push(Z({k:`h`,level:1,runs:a},n));break;case`h2`:l.push(Z({k:`h`,level:2,runs:a},n));break;case`title`:l.push(Z({k:`h`,level:1,runs:a},{...n,cls:[...n.cls??[],`title`]}));break;case`ul`:case`ol`:l.push(Z({k:`li`,depth:e.k===`li`?e.depth:0,...s===`ol`?{ord:!0}:{},runs:e.runs},n));return}i>=0&&(l.push(o2(e,i)),u.push(r+t))});let d=t=>{let n=u.filter(e=>e<t.block).length,r=u.includes(t.block)?gc(e[t.block].runs):-1;return r>=0&&t.offset>r?{block:t.block+n+1,offset:t.offset-r-1}:{block:t.block+n,offset:r>=0?Math.min(t.offset,r):t.offset}};return{ops:[{op:`splice`,at:r,n:i-r,blocks:l}],sel:u.length?{anchor:d(t.anchor),focus:d(t.focus)}:t}}let a2=e=>({...e,cls:(e?.cls??[]).filter(e=>e!==`title`)}),o2=(e,t)=>Z({k:`p`,runs:P(e.runs,t+1,N(e.runs))},{...a2(e.a),id:void 0});function s2(e,t){let n=e[K(t)[0].block];return!n||!U(n)?null:n.k===`h`?sr(n,`title`)?`title`:n.level===1?`h1`:`h2`:n.k===`li`?n.ord?`ol`:`ul`:n.k}function c2(e,t,n){let[r,i]=r2(t),a=e.slice(r,i).map(e=>{if(!U(e))return e;let t=(e.a?.cls??[]).filter(e=>!fv.includes(e));return n!==`left`&&t.push(n),Z(e,{...e.a,cls:t})});return{ops:[{op:`splice`,at:r,n:i-r,blocks:a}],sel:t}}function l2(e,t){let n=e[K(t)[0].block];return(n&&fv.find(e=>sr(n,e)))??`left`}function u2(e,t,n){let[r,i]=r2(t),a=!1,o=e.slice(r,i).map((t,i)=>{if(t.k!==`li`)return t;let o=e[r+i-1],s=o?.k===`li`?o.depth+1:0,c=Math.max(0,Math.min(3,s,t.depth+n));return c===t.depth?t:(a=!0,{...t,depth:c})});return a?{ops:[{op:`splice`,at:r,n:i-r,blocks:o}],sel:t}:null}function d2(e,t){let n=e[t],r=t+1;if(n?.k!==`li`)return r;for(;e[r]?.k===`li`&&e[r].depth>n.depth;)r++;return r}function f2(e,t,n){let[r,i]=K(t),a=e[r.block];if(a?.k!==`li`)return null;let o=a.depth,s=r.block;for(;s<=i.block;)s=d2(e,s);for(let t=r.block;t<s;t++){let n=e[t];if(n.k!==`li`||n.depth<o)return null}let c=t=>e[t]?.k===`li`&&e[t].depth===o,l=(n,r,i,a)=>({ops:[{op:`splice`,at:n,n:i-n,blocks:[...e.slice(r,i),...e.slice(n,r)]}],sel:{anchor:{...t.anchor,block:t.anchor.block+a},focus:{...t.focus,block:t.focus.block+a}}});if(n>0){if(!c(s))return null;let t=d2(e,s);return l(r.block,s,t,t-s)}let u=r.block-1;for(;u>=0&&e[u].k===`li`&&e[u].depth>o;)u--;return u<0||!c(u)?null:l(u,r.block,s,u-r.block)}let p2=/[\s(\[{‘“« ]|^$/;function m2(e,t){let n=p2.test(t.slice(-1));return e===`"`?n?`“`:`”`:n?`‘`:`’`}function h2(e,t,n){if(!G(t)||n===`line`)return null;let{block:r,offset:i}=t.anchor,a=e[r];if(!a||a.k!==`p`)return null;let o=P(a.runs,0,i);if(o.length!==1||D(o[0])||o[0].href)return null;let s=o[0].t,c=P(a.runs,i,N(a.runs)),l=a.a;if(n===`doc`&&s===`---`&&!c.length)return{ops:[{op:`splice`,at:r,n:1,blocks:[lr(),{k:`p`,runs:[],...l?{a:l}:{}}]}],sel:q(r+1,0)};let u=null;return/^[-*+]$/.test(s)?u={k:`li`,depth:0,runs:c,...l?{a:l}:{}}:/^1[.)]$/.test(s)?u={k:`li`,depth:0,ord:!0,runs:c,...l?{a:l}:{}}:n===`doc`&&s===`>`?u={k:`quote`,runs:c,...l?{a:l}:{}}:n===`doc`&&/^#{1,6}$/.test(s)&&(u={k:`h`,level:s.length,runs:c,...l?{a:l}:{}}),u?{ops:[{op:`splice`,at:r,n:1,blocks:[u]}],sel:q(r,0)}:null}function g2(e,t,n){let r=O(t),i=O(n),a=N(r),o=N(i),s=(e,t)=>{let n=Y(r,e),a=Y(i,t);return!n||!a?!1:D(n.run)||D(a.run)?n.run===a.run||n.run.ic===a.run.ic&&n.run.fn===a.run.fn&&(!!n.run.ic||n.run.fn!==void 0):n.run.t[e-n.start]===a.run.t[t-a.start]&&W.every(e=>n.run[e]===a.run[e])&&n.run.href===a.run.href},c=0;for(;c<a&&c<o&&s(c,c);)c++;let l=0;for(;l<a-c&&l<o-c&&s(a-1-l,o-1-l);)l++;return c===a&&a===o?null:{op:`text`,at:e,from:c,to:a-l,runs:P(i,c,o-l)}}function _2(e){if(!U(e))return e;let t=mo(e.runs,e.k===`quote`);return t===e.runs?e:{...e,runs:t}}let e4=e=>[...W.map(t=>e[t]?t:``),e.href??``,e.ic??``,e.fn??``].join(`\0`);function t4(e,t){let n=e=>e.flatMap(e=>Array(D(e)?1:e.t.length).fill(e4(e))),r=n(e),i=n(t);if(r.length!==i.length)return[0,Math.max(r.length,i.length)];let a=0;for(;a<r.length&&r[a]===i[a];)a++;if(a===r.length)return null;let o=r.length;for(;o>a&&r[o-1]===i[o-1];)o--;return[a,o]}function n4(e,t,n){if(n.op===`splice`){let e=n.blocks.map(_2);return e.every((e,t)=>e===n.blocks[t])?n:{...n,blocks:e}}if(n.op!==`text`)return n;let r=t.blocks[n.at],i=_2(r);if(i===r)return n;let a=t4(r.runs,i.runs);if(!a)return n;let o=N(n.runs),s=Math.min(n.from,a[0]),c=Math.max(n.from+o,a[1]),l=e.blocks[n.at].runs;return N(l)===N(i.runs)&&ar(l)===ar(i.runs)&&!t4(l,i.runs)?null:{op:`text`,at:n.at,from:s,to:n.to+c-n.from-o,runs:O(P(i.runs,s,c))}}function r4(e,t,n){if(!G(n))return null;let{block:r,offset:i}=n.anchor,a=e[r],o=t[r];if(!a||!o||!U(a)||!U(o))return null;let s=i;for(;s>0&&/^[^\S\n]$/.test(oy(a.runs,s-1));)s--;if(s===i)return null;let c=ry(a.runs,i),l=ry(o.runs,i),u=W.filter(e=>c[e]&&!l[e]);if(!u.length)return null;for(let e of u)l[e]=!0;return{block:r,from:s,to:i,fmt:l}}function i4(e,t,n,r){if(n.op===`text`){let i=t.blocks[n.at],a=i.k===`h`?gc(i.runs):-1;if(a<0)return[n];r.push([n.at,a]);let o=Math.min(n.from,a);return[{op:`text`,at:n.at,from:o,to:J(e.blocks[n.at]),runs:P(i.runs,o,a)},{op:`splice`,at:n.at+1,n:0,blocks:[o2(i,a)]}]}if(n.op!==`splice`)return[n];let i=n.blocks.flatMap((e,t)=>{let i=e.k===`h`?gc(e.runs):-1;return e.k!==`h`||i<0?[e]:(r.push([n.at+t,i]),[{...e,runs:P(e.runs,0,i)},o2(e,i)])});return i.length===n.blocks.length?[n]:[{...n,blocks:i}]}function a4(e,t,n){let r={head:{},blocks:e},i=r,a=[],o=[];for(let e of t){i=al(r,e);let t=n4(r,i,e);if(!t)continue;let n=t===e?i:al(r,t),s=i4(r,n,t,o);a.push(...s),r=s[0]===t?n:ol(r,s)}let s=n?r4(i.blocks,r.blocks,n):null,c=n;for(let[e,t]of o.sort((e,t)=>t[0]-e[0])){let n=n=>n.block>e?{...n,block:n.block+1}:n.block===e&&n.offset>t?{block:e+1,offset:n.offset-t-1}:n;c&&={anchor:n(c.anchor),focus:n(c.focus)},s&&s.block>=e&&(s=null)}return{ops:a,held:s,sel:c}}function o4(e,t,n,r){let i=r&&G(t)&&r.block===t.anchor.block&&r.to===t.anchor.offset?r:null,a=i?e[i.block]:null,o=n.find(e=>D(e)||e.t.trim());if(!i||!a||!U(a)||!o||D(o))return X(e,t,n);let s=W.filter(e=>i.fmt[e]&&o[e]),c=P(a.runs,i.from,i.to);if(!s.length||c.some(e=>D(e)||e.t.trim()||e.t.includes(`
`)))return X(e,t,n);let l=c.map(e=>Object.assign({...e},...s.map(e=>({[e]:!0}))));return X(e,{anchor:{block:i.block,offset:i.from},focus:t.anchor},[...l,...n])}let s4=`<meta name="generator" content="TinyLittleOffice">`,Q=e=>e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`),c4=e=>e.replace(/&quot;/g,`"`).replace(/&gt;/g,`>`).replace(/&lt;/g,`<`).replace(/&amp;/g,`&`),l4=e=>e.ic?``:e.fn===void 0?e.t:` (${e.fn})`,u4=e=>e.map(l4).join(``),d4={"->":`→`,"<-":`←`,"<->":`↔`,"--":`–`};function f4(e){let t=[],n=[],r=!1;for(let i of e){let e=i.k===`li`;switch(t.length&&t.push(e&&r?`
`:`

`),e||(n.length=0),i.k){case`h`:case`p`:case`quote`:t.push(u4(i.runs));break;case`li`:n.length=i.depth+1,n[i.depth]=i.ord&&r?(n[i.depth]??0)+1:1,t.push(`${`  `.repeat(i.depth)}${i.ord?`${n[i.depth]}. `:`- `}${i.done===void 0?``:i.done?`[x] `:`[ ] `}${u4(i.runs)}`);break;case`hr`:t.push(`---`);break;case`table`:t.push([i.cols.map(e=>e.name),...i.rows].map(e=>e.join(`	`)).join(`
`));break;case`fence`:t.push(i.body.replace(/\n$/,``));break;case`edge`:t.push(`${i.from} ${d4[i.dir]??`→`} ${i.to}${i.label?`: ${i.label}`:``}`)}r=e}return t.length?t.join(``)+`
`:``}function p4(e){let t=e.includes(s4)?e.match(/* @__PURE__ */ RegExp(`<meta name="tlo" content="([^"]*)">`)):null;return t?c4(t[1]):null}let m4=e=>p4(e.html)??e.text;function h4(e){return e.map(e=>{if(e.ic)return`<span data-icon="${Q(e.ic)}">:${Q(e.ic)}:</span>`;if(e.fn!==void 0)return`<sup data-fn="${Q(e.fn)}">*</sup>`;let t=Q(e.t).replace(/\n/g,`<br>`);return e.c&&(t=`<code>${t}</code>`),e.h&&(t=`<mark>${t}</mark>`),e.s&&(t=`<s>${t}</s>`),e.u&&(t=`<u>${t}</u>`),e.i&&(t=`<i>${t}</i>`),e.b&&(t=`<b>${t}</b>`),e.href&&(t=`<a href="${Q(e.href)}">${t}</a>`),t}).join(``)}function g4(e){let t=[s4,`<meta name="tlo" content="${Q(pa({head:{},blocks:e}))}">`],n=[],r=e=>{for(;n.length>e;)t.push(n.pop().ord?`</ol>`:`</ul>`)};for(let i of e)switch(i.k!==`li`&&r(0),i.k){case`h`:t.push(`<h${i.level}>${h4(i.runs)}</h${i.level}>`);break;case`p`:t.push(`<p>${h4(i.runs)}</p>`);break;case`quote`:t.push(`<blockquote>${h4(i.runs)}</blockquote>`);break;case`li`:for(r(n[i.depth]&&n[i.depth].ord!==!!i.ord?i.depth:i.depth+1);n.length<i.depth+1;)n.push({ord:!!i.ord,depth:n.length}),t.push(i.ord?`<ol>`:`<ul>`);t.push(`<li>${i.done===void 0?``:i.done?`☑ `:`☐ `}${h4(i.runs)}</li>`);break;case`hr`:t.push(`<hr>`);break;case`table`:t.push(`<table><tr>${i.cols.map(e=>`<th>${Q(e.name)}</th>`).join(``)}</tr>${i.rows.map(e=>`<tr>${e.map(e=>`<td>${Q(e)}</td>`).join(``)}</tr>`).join(``)}</table>`);break;case`fence`:t.push(`<pre data-lang="${Q(i.lang)}">${Q(i.body)}</pre>`);break;case`edge`:t.push(`<p>${Q(`${i.from} ${i.dir} ${i.to}${i.label?`: ${i.label}`:``}`)}</p>`)}return r(0),t.join(`
`)}function _4(e,t){let n=cy(e,t),r=n.length===1&&E(n[0])?n[0]:null,i=g4(n);return{text:r?u4(r.runs):f4(n),html:r?i.replace(s4,`${s4}
<meta name="${n3}" content="${Q(JSON.stringify(r.runs))}">`):i}}async function e3(e){try{return await navigator.clipboard.write([new ClipboardItem({"text/plain":new Blob([e.text],{type:`text/plain`}),"text/html":new Blob([e.html],{type:`text/html`})})]),!0}catch{try{return await navigator.clipboard.writeText(e.text),!0}catch{return!1}}}async function t3(){try{let e=await navigator.clipboard.read(),t={text:``,html:``};for(let n of e)!t.html&&n.types.includes(`text/html`)&&(t.html=await(await n.getType(`text/html`)).text()),!t.text&&n.types.includes(`text/plain`)&&(t.text=await(await n.getType(`text/plain`)).text());return{text:t.text.replace(/\r\n?/g,`
`),html:t.html}}catch{try{return{text:(await navigator.clipboard.readText()).replace(/\r\n?/g,`
`),html:``}}catch{return null}}}let n3=`tlo-runs`;function r3(e){if(!e.includes(`name="${n3}"`))return null;let t=new DOMParser().parseFromString(e,`text/html`).querySelector(`meta[name="${n3}"]`);try{let e=JSON.parse(t?.getAttribute(`content`)??``);if(!Array.isArray(e))return null;let n=[];for(let t of e){if(!t||typeof t.t!=`string`)return null;let e={t:t.t};for(let n of W)t[n]===!0&&(e[n]=!0);typeof t.href==`string`&&t.href&&pl(t.href)&&(e.href=fl(t.href)),typeof t.ic==`string`&&t.ic&&(e.ic=t.ic),typeof t.fn==`string`&&(e.fn=t.fn),n.push(e)}return O(n)}catch{return null}}let i3=/* @__PURE__ */ new Set(/* @__PURE__ */ `P.DIV.H1.H2.H3.H4.H5.H6.LI.UL.OL.BLOCKQUOTE.PRE.TABLE.HR.IMG.SECTION.ARTICLE.HEADER.FOOTER.MAIN.ASIDE.NAV.FIGURE.DL.DT.DD.TR.ADDRESS`.split(`.`)),a3=/* @__PURE__ */ new Set([`SCRIPT`,`STYLE`,`TEMPLATE`,`META`,`LINK`,`TITLE`,`NOSCRIPT`,`IFRAME`,`OBJECT`,`SVG`,`svg`,`BUTTON`,`SELECT`,`INPUT`,`TEXTAREA`,`HEAD`]),o3=/^[ \t]*[•◦▪▫‣⁃●○■□·–—][ \t ]+/,s3=/[​﻿⁠]/g,c3=/^(?:|transparent|initial|inherit|unset|none|white|#fff(?:fff)?|rgb\(255, 255, 255\)|rgba\(\d+, \d+, \d+, 0\))$/;function l3(e,t=!0){let n=new DOMParser().parseFromString(e,`text/html`).body,r=[],i=null,a=[],o=!1,s=!1,c=(e,t={})=>{i=e===`li`?{k:e,depth:Math.min(3,Math.max(0,a.length-1)),...a[a.length-1]?.ord?{ord:!0}:{},runs:[],...t}:{k:e,...t,runs:[]}},l=()=>(i||c(s&&a.length?`li`:`p`),i),u=()=>{if(!i)return;let e=i;i=null;let t=O(e.runs.map(e=>D(e)||o?e:{...e,t:e.t.replace(/ *\n */g,`
`).replace(/\n{2,}/g,`
`)}));if(t.length){t[0]={...t[0],t:t[0].t.replace(/^[ \n]+/,``)};let e=t.length-1;t[e]={...t[e],t:t[e].t.replace(/[ \n]+$/,``)}}if(t=O(t),e.k===`p`&&t[0]&&!D(t[0])&&o3.test(t[0].t)&&(t=O([{...t[0],t:t[0].t.replace(o3,``)},...t.slice(1)]),e.k=`li`,e.depth=0),t.length){if(e.k===`h`){let n=gc(t);r.push({k:`h`,level:e.level??2,runs:n<0?t:P(t,0,n)}),n>=0&&r.push({k:`p`,runs:P(t,n+1,N(t))})}else e.k===`li`?r.push({k:`li`,depth:e.depth??0,...e.ord?{ord:!0}:{},runs:t}):r.push({k:e.k,runs:t})}},d=(e,t)=>{let n=(o?e:e.replace(/[ \t\r\n ]+/g,` `)).replace(s3,``);if(!n)return;let r=l(),i={t:n,...t};r.k===`h`&&delete i.b,r.runs.push(i)},f=e=>{let t=/mso-list:\s*l\d+\s+level(\d)/i.exec(e.getAttribute(`style`)??``);if(!t&&!/MsoListParagraph/.test(e.className))return null;let n=(e.querySelector(`[style*="mso-list:Ignore" i], [style*="mso-list: Ignore" i]`)?.textContent??``).replace(/[\s ]+/g,``);return{depth:Math.min(3,Number(t?.[1]??1)-1),ord:/^(?:\d+|[a-z]|[ivxlc]+)[.)]$/i.test(n)}},p=(e,t)=>{if(e.nodeType===Node.TEXT_NODE)return d(e.textContent??``,t);if(e.nodeType!==Node.ELEMENT_NODE)return;let n=e,m=n.tagName;if(a3.has(m)||/mso-list:\s*Ignore/i.test(n.getAttribute(`style`)??``))return;if(n.dataset.icon){l().runs.push({t:``,ic:n.dataset.icon});return}if(n.dataset.fn!==void 0){l().runs.push({t:``,fn:n.dataset.fn});return}if(m===`BR`){l().runs.push({t:`
`,...t});return}if(m===`IMG`){let e=n.getAttribute(`src`)??``;/^https?:/.test(e)&&l().runs.push({t:n.getAttribute(`alt`)?.trim()||e,...t,href:e});return}if(m===`HR`){u(),r.push({k:`hr`});return}if(m===`TABLE`){u();let e=[...n.querySelectorAll(`tr`)].map(e=>[...e.children].map(e=>(e.textContent??``).replace(s3,``).replace(/\s+/g,` `).trim()));if(e.length){let t=e[0].map(e=>is(e));r.push({k:`table`,cols:t,rows:e.slice(1).map(e=>t.map((t,n)=>e[n]??``))})}return}if(m===`UL`||m===`OL`){u();let e=Number(n.dataset.indent??0)||0,t=a.length;for(let t=0;t<=e;t++)a.push({ord:m===`OL`});let r=s;for(let e of n.childNodes)if(e.nodeType===Node.ELEMENT_NODE&&e.tagName===`LI`){u(),c(`li`),s=!0;for(let t of e.childNodes)p(t,{});u(),s=!1}else p(e,{});s=r,a.length=t,u();return}let h={...t},g=n.style,_=!i3.has(m),ee=g.fontWeight===`bold`?700:g.fontWeight===`normal`?400:parseInt(g.fontWeight);if((m===`B`||m===`STRONG`)&&!(ee<600)||ee>=600?h.b=!0:ee<600&&delete h.b,(m===`I`||m===`EM`||g.fontStyle===`italic`)&&(h.i=!0),(m===`U`||g.textDecoration.includes(`underline`)&&!t.href)&&(h.u=!0),(m===`S`||m===`STRIKE`||m===`DEL`||g.textDecoration.includes(`line-through`))&&(h.s=!0),(m===`MARK`||_&&!c3.test(g.backgroundColor))&&(h.h=!0),m===`CODE`&&!n.closest(`pre`)&&(h.c=!0),m===`A`){let e=(n.getAttribute(`href`)??``).trim(),t=(n.textContent??``).trim();/^(?:https?:|mailto:|tel:)/i.test(e)&&pl(e)&&t!==e&&t!==e.replace(/^mailto:/,``)?h.href=fl(e):delete h.href}let te=m===`P`?f(n):null,ne=n.getAttribute(`role`)===`heading`?Math.min(6,Math.max(1,Number(n.getAttribute(`aria-level`))||2)):0;if(te){u(),c(`li`,{depth:te.depth,...te.ord?{ord:!0}:{}});for(let e of n.childNodes)p(e,h);u()}else if(i3.has(m)||ne){if(s&&i&&i.k===`li`&&m!==`LI`){let e=i;e.runs.some(e=>D(e)||e.t.trim())&&e.runs.push({t:`
`});let t=o;m===`PRE`&&(o=!0);for(let e of n.childNodes)p(e,h);o=t;return}u();let e=/^H([1-6])$/.exec(m);e||ne?c(`h`,{level:e?Number(e[1]):ne}):c(m===`BLOCKQUOTE`?`quote`:m===`LI`||s&&a.length?`li`:`p`);let t=o;m===`PRE`&&(o=!0);for(let e of n.childNodes)p(e,h);o=t,u()}else for(let e of n.childNodes)p(e,h)};for(let e of n.childNodes)p(e,{});u();let m=-1;return r.map(e=>{if(t&&(e=_2(e)),e.k!==`li`)return m=-1,e;let n=Math.min(e.depth,m+1);return m=n,n===e.depth?e:{...e,depth:n}})}let u3=/^https?:\/\/\S+#\/v\d+\/[a-z][a-z0-9-]*(?:\.[A-Za-z0-9.]+)?\/\S+$/;function d3(e){if(!u3.test(e))return null;let{app:t,payload:n,sealed:r,version:i}=id(e.slice(e.indexOf(`#`)));if(!t||!n||i>2)return null;if(r)return dv(ad(t,n))?uv(t,n):null;let a=_u(n);return a?ts(`${t}
${a}`):null}let f3=e=>e.replace(/^([ \t]*)[•◦▪▫‣⁃●○■□·–—][ \t ]+/gm,`$1- `),p3=e=>e.k===`fence`&&(e.lang===`locked`||!!ml.appOf(e.lang));function m3(e,t){let n=e=>e.trim()?[{k:`p`,runs:[{t:e}]}]:[];switch(e.k){case`edge`:return n(`${e.from} ${e.dir===`--`?`–`:e.dir===`<->`?`↔`:e.dir===`<-`?`←`:`→`} ${e.to}${e.label?`: ${e.label}`:``}`);case`fence`:return p3(e)?t===`doc`?[e]:[]:n(e.body);case`table`:return t===`doc`?[e]:[e.cols.map(e=>e.name),...e.rows].flatMap(e=>n(e.join(`	`)));case`hr`:return t===`doc`?[e]:[];default:return[e]}}function h3(e,t,n=!1,r=!0){let i=r?_2:e=>e;if(t===`doc`)return{blocks:(n?e.flatMap(e=>m3(e,t)):e).map(i)};let a=e.flatMap(e=>m3(e,t)).filter(E);if(t===`lines`)return{blocks:a.map(e=>i(e.k===`li`||e.k===`p`?e:{k:`p`,runs:e.runs}))};let o=[];return a.forEach((e,t)=>{t&&o.push({t:` `}),o.push(...e.runs.map(e=>D(e)||!e.t.includes(`
`)?e:{...e,t:e.t.replace(/\n/g,` `)}))}),{runs:O(o)}}function g3(e){let t=(e,t)=>{let n=e[t-1],r=e[t+1];return(!n||D(n)||/\s$/.test(n.t))&&(!r||D(r)||/^[\s.,;:!?)]/.test(r.t))},n=e=>O(e.map((n,r)=>n.ic&&!t(e,r)?{t:`:${n.ic}:`}:n));return na(e).blocks.map(e=>`runs`in e&&e.runs.some(e=>e.ic)?{...e,runs:n(e.runs)}:e)}function _3(e,t,n=!0){let r=e.text.replace(/\r\n?/g,`
`),i=e.html;if(i.includes(s4)){let e=na(m4({text:r,html:i})).blocks,a=e.length<=1?r3(i):null;return h3(a?[{...e[0]&&E(e[0])?e[0]:{k:`p`},runs:a}]:e,t,!1,n)}let a=r.trim();if(t===`doc`&&!/\s/.test(a)){let e=d3(a);if(e)return{blocks:[e]}}if(i.trim()){let e=l3(i,n);if(e.length)return h3(e,t,!0,n)}let o=r.replace(s3,``);if(!o)return null;let s=f3(o);if(o.includes(`
`))return h3(g3(s),t,!0,n);let[c,...l]=g3(s);return!c||l.length?{runs:[{t:o}]}:(c.k===`li`||c.k===`h`)&&c.runs.length&&(c.k!==`li`||!c.ord||/^\s*\d{1,3}[.)]/.test(s))?h3([c],t,!0,n):c.k===`p`&&ar(c.runs)!==o.trim()?{runs:c.runs}:{runs:[{t:o}]}}let e6=(e,t)=>typeof e==`string`?z(e):e?.(t),t6=e=>(t,n,r)=>({id:`${e}.${t}`,scope:e,label:n,...r}),n6=(e,t)=>e6(e.label,t),r6=/* @__PURE__ */ new Map;function i6(e){for(let t of e)r6.set(t.id,t);return e}let a6=(e,t)=>(!e.when||e.when(t))&&!e.disabled?.(t),o6={ran:null};function s6(e,t,n){return o6.ran?.(e.id),e.does(t,n)}let c6=[`Mod`,`Alt`,`Shift`],l6={Period:`.`,Comma:`,`,Slash:`/`,Backslash:`\\`,BracketLeft:`[`,BracketRight:`]`,Equal:`=`,Minus:`-`,Semicolon:`;`,Quote:`'`,Backquote:"`"},u6={">":`.`,"<":`,`,"?":`/`,"|":`\\`,"{":`[`,"}":`]`,"+":`=`,_:`-`,":":`;`,'"':`'`,"~":"`"},d6={" ":`Space`,Esc:`Escape`,Del:`Delete`,Up:`ArrowUp`,Down:`ArrowDown`,Left:`ArrowLeft`,Right:`ArrowRight`};function f6(e){let t=e.trim().split(`+`),n=t.pop()||`+`,r=new Set(t.map(e=>e===`Ctrl`||e===`Cmd`||e===`Meta`?`Mod`:e));return(n=d6[n]??n).length===1&&(n=n.toUpperCase()),[...c6.filter(e=>r.has(e)),n].join(`+`)}let p6=e=>e?e.split(` / `).map(f6):[];function m6(e){let t=e.key;return t=/^[a-z]$/i.test(t)?t.toUpperCase():/^Key[A-Z]$/.test(e.code??``)?e.code.slice(3):/^Digit\d$/.test(e.code??``)?e.code.slice(5):l6[e.code]?l6[e.code]:e.shiftKey&&u6[t]?u6[t]:d6[t]??t,[...[e.metaKey||e.ctrlKey?`Mod`:``,e.altKey?`Alt`:``,e.shiftKey?`Shift`:``].filter(Boolean),t].join(`+`)}let h6=(e,t)=>p6(e.keys).includes(t);function g6(e,t,n){if(e.defaultPrevented||e.isComposing||[`Meta`,`Control`,`Alt`,`Shift`].includes(e.key))return!1;let r=m6(e);for(let i of t)if(!i.native&&h6(i,r)&&a6(i,n)&&s6(i,n,e)!==!1)return e.preventDefault(),!0;return!1}let _6=typeof navigator<`u`&&/Mac|iPhone|iPad/.test(navigator.platform),eb={ArrowUp:`↑`,ArrowDown:`↓`,ArrowLeft:`←`,ArrowRight:`→`};function tb(e,t=_6){return e.split(` / `).map(e=>{let n=f6(e).split(`+`),r=eb[n[n.length-1]]??n[n.length-1],i=n.slice(0,-1);return t?i.map(e=>({Mod:`⌘`,Alt:`⌥`,Shift:`⇧`})[e]).join(``)+r:[...i.map(e=>e===`Mod`?`Ctrl`:e),r].join(`+`)}).join(` / `)}function nb(e,t=_6){let n={Mod:t?`Meta`:`Control`,Alt:`Alt`,Shift:`Shift`};return p6(e).map(e=>{let t=e.split(`+`),r=t.pop();return[...t.map(e=>n[e]),r].join(`+`)}).join(` `)}let rb={seen:!1},ib=()=>rb.seen||!sb();function ab(e,t){let n=t!=null,r=n&&e.pressed?e.pressed(t):void 0;return{label:n6(e,n?t:void 0),icon:e.icon,hint:e6(e.hint,n?t:void 0),...e.heading?{group:e6(e.heading,n?t:void 0)}:{},...e.swatch?{swatch:e.swatch(n?t:void 0)}:{},...e.letter?{text:e6(e.letter,n?t:void 0)}:{},keys:e.keys,disabled:!n||!!e.disabled?.(t),...e.pressed?{pressed:!!r,checked:!!r}:{},does:()=>void(n&&s6(e,t))}}function ob(e,t){let n=[],r;for(let i of e)!i.where.includes(`context`)||i.when&&!i.when(t)||i.context&&!i.context(t)||(n.length&&i.group!==r&&n.push(`|`),r=i.group,n.push(ab(i,t)));return n}let sb=()=>typeof matchMedia<`u`&&matchMedia(`(pointer: coarse)`).matches;function cb(e){return e.k===`h`||e.k===`p`||e.k===`li`||e.k===`quote`?e.runs.map(e=>e.ic||e.fn!==void 0?`￼`:e.t).join(``):e.k===`fence`?e.body:e.k===`table`?[e.cols.map(e=>e.name).join(` | `),...e.rows.map(e=>e.join(` | `))].join(`
`):e.k===`edge`?`${e.from} ${e.to}`:``}function lb(e){let t=e.sel;if(!t)return null;let[n,r]=[t.anchor,t.focus].sort((e,t)=>e.block-t.block||e.offset-t.offset),i=[];for(let t=n.block;t<=r.block;t++)i.push(cb(e.model[t]).slice(t===n.block?n.offset:0,t===r.block?r.offset:void 0));let a=i.join(`
`);return a.trim()?{quote:a,block:n.block,offset:n.offset}:null}let $=t6(`text`),ub=e=>!!e.sel&&(e.sel.anchor.block!==e.sel.focus.block||e.sel.anchor.offset!==e.sel.focus.offset),db=e=>!e.marksOnly,fb=e=>!e.marksOnly&&e.shape!==`line`,pb=(e,t,n,r,i)=>$(t,n,{icon:r,keys:i,where:[`bar`,`context`],group:`marks`,pressed:t=>!!t.sel&&!!t.marks[e],does:t=>t.exec(e)}),mb=$(`cut`,`common-cut`,{icon:i_,keys:`Mod+X`,native:!0,where:[`context`],group:`clip`,context:()=>sb(),disabled:e=>!ub(e),does:e=>e.copyOut(!0)}),hb=$(`copy`,`common-copy`,{icon:tp,keys:`Mod+C`,native:!0,where:[`context`],group:`clip`,context:()=>sb(),disabled:e=>!ub(e),does:e=>e.copyOut(!1)}),gb=$(`paste`,`common-paste`,{icon:pf,keys:`Mod+V`,native:!0,where:[`context`],group:`clip`,context:()=>sb(),does:e=>e.pasteIn()}),_b=pb(`b`,`bold`,`bar-bold`,B.bold,`Mod+B`),e8=pb(`i`,`italic`,`bar-italic`,B.italic,`Mod+I`),t8=pb(`u`,`underline`,`bar-underline`,B.underline,`Mod+U`),n8=pb(`s`,`strike`,`bar-strikethrough`,B.strike,`Mod+Shift+X`),r8=pb(`h`,`highlight`,`bar-highlight`,B.highlight,`Mod+Shift+H`),i8=pb(`c`,`code`,`editor-code`,B.code,`Mod+E`),a8=$(`link`,`common-link`,{icon:B.link,keys:`Mod+K`,where:[`bar`,`context`],group:`link`,when:db,pressed:e=>!!e.sel&&!!e.marks.href,does:e=>e.exec(`link`)}),o8=$(`footnote`,`bar-footnote`,{icon:B.footnote,where:[`bar`,`context`],group:`link`,when:e=>e.notes&&!e.marksOnly,does:e=>e.exec(`fn`)}),s8=$(`bullets`,`bar-bulleted-list`,{icon:B.list,where:[`bar`,`context`],group:`lists`,when:fb,context:e=>e.listable(),pressed:e=>e.kind===`ul`,does:e=>e.exec(`ul`)}),c8=$(`numbers`,`bar-numbered-list`,{icon:B.listOrdered,where:[`bar`,`context`],group:`lists`,when:fb,context:e=>e.listable(),pressed:e=>e.kind===`ol`,does:e=>e.exec(`ol`)}),l8=e=>e.kind===`ul`||e.kind===`ol`,u8=$(`outdent`,`common-bring-out`,{icon:B.outdent,keys:`Shift+Tab`,where:[`bar`],when:fb,disabled:e=>!e.sel||!(l8(e)||e.shape===`doc`&&e.kind===`quote`),does:(e,t)=>t instanceof KeyboardEvent?e.shiftItem(-1):e.exec(`outdent`)}),d8=$(`indent`,`common-indent`,{icon:B.indent,keys:`Tab`,where:[`bar`],when:fb,disabled:e=>!e.sel||!(l8(e)||e.shape===`doc`&&e.kind===`p`),does:(e,t)=>t instanceof KeyboardEvent?e.shiftItem(1):e.exec(`indent`)}),f8=$(`comment`,`common-comment`,{icon:ig,where:[`context`],group:`comment`,when:e=>!!e.closest(`[data-comments]`)&&!e.closest(`[data-comment-box]`),does:e=>e.dispatchEvent(new CustomEvent(`text-comment`,{detail:lb(e),bubbles:!0}))}),p8=i6([f8,mb,hb,gb,_b,e8,t8,n8,r8,i8,a8,o8,s8,c8,d8,u8,$(`up`,`common-move-up`,{keys:`Alt+ArrowUp`,where:[`keys-only`],when:e=>e.shape!==`line`,does:e=>e.moveItem(-1)}),$(`down`,`common-move-down`,{keys:`Alt+ArrowDown`,where:[`keys-only`],when:e=>e.shape!==`line`,does:e=>e.moveItem(1)}),$(`tick`,`common-check-or-uncheck-task`,{keys:`Mod+Enter`,where:[`keys-only`],when:e=>e.shape!==`line`,does:(e,t)=>e.tick(t)}),$(`all`,`common-select-all-words-of-box`,{keys:`Mod+A`,where:[`keys-only`],does:e=>e.selectAllKey()})]),m8=i6([$(`change`,`common-open-this-change`,{keys:`Alt+Enter`,where:[`keys-only`],host:!0,when:e=>!!e.ghosts,does:e=>e.openChange()})]),h8={ht:{month:[`janvye`,`fevriye`,`mas`,`avril`,`me`,`jen`,`jiyè`,`out`,`septanm`,`oktòb`,`novanm`,`desanm`],monthShort:[`jan`,`fev`,`mas`,`avr`,`me`,`jen`,`jiy`,`out`,`sep`,`okt`,`nov`,`des`],weekday:[`dimanch`,`lendi`,`madi`,`mèkredi`,`jedi`,`vandredi`,`samdi`],weekdayShort:[`dim`,`len`,`mad`,`mèk`,`jed`,`van`,`sam`]},yi:{month:[`יאנואר`,`פעברואר`,`מערץ`,`אפריל`,`מיי`,`יוני`,`יולי`,`אויגוסט`,`סעפטעמבער`,`אקטאבער`,`נאוועמבער`,`דעצעמבער`],monthShort:[`יאנ`,`פעב`,`מערץ`,`אפר`,`מיי`,`יוני`,`יולי`,`אויג`,`סעפ`,`אקט`,`נאוו`,`דעצ`],weekday:[`זונטאג`,`מאנטאג`,`דינסטאג`,`מיטוואך`,`דאנערשטאג`,`פרייטאג`,`שבת`],weekdayShort:[`זונ`,`מאנ`,`דינ`,`מיט`,`דאנ`,`פרי`,`שבת`]}},g8=`en-GB`,_8=[`Sun`,`Mon`,`Tue`,`Wed`,`Thu`,`Fri`,`Sat`];function ex(e,t=c0()){let n=h8[t];if(!n)return new Intl.DateTimeFormat(t||void 0,e);let r=new Intl.DateTimeFormat(g8,e),i=t=>{let n=new Intl.DateTimeFormat(g8,{...e,month:`numeric`,weekday:`short`}).formatToParts(new Date(t));return{m:Number(n.find(e=>e.type===`month`)?.value??1)-1,wd:_8.indexOf(n.find(e=>e.type===`weekday`)?.value??`Sun`)}},a=(t,{m:r,wd:i})=>t.type===`month`&&typeof e.month==`string`&&e.month!==`numeric`&&e.month!==`2-digit`?{...t,value:e.month===`long`?n.month[r]:n.monthShort[r]}:t.type===`weekday`&&i>=0?{...t,value:e.weekday===`long`?n.weekday[i]:e.weekday===`narrow`?[...n.weekday[i]][0]:n.weekdayShort[i]}:t,o=e=>{let t=i(e);return r.formatToParts(new Date(e)).map(e=>a(e,t))};return{formatToParts:o,format:e=>o(e).map(e=>e.value).join(``),formatRange:(e,t)=>{let[n,o]=[i(e),i(t)];return r.formatRangeToParts(new Date(e),new Date(t)).map(e=>a(e,e.source===`endRange`?o:n).value).join(``)}}}let tx=(e,t,n=c0())=>ex(t,n).format(e),nx={rocket:`launch ship startup space fast growth release liftoff kickoff`,lightbulb:`idea insight innovation concept think brainstorm bright`,target:`goal aim objective focus mission okr kpi bullseye priority`,"trending-up":`growth increase up rise gain improve progress momentum revenue`,"trending-down":`decline decrease down fall drop loss reduce churn`,"bar-chart":`chart graph data stats statistics metrics numbers results analytics report`,"pie-chart":`chart share breakdown percent percentage split segment portion market`,users:`team people group audience customers community staff everyone hiring`,user:`person profile account me individual persona customer about`,heart:`love like health care favorite thanks passion values`,star:`favorite rating best highlight review quality feature featured`,flag:`milestone country mark goal finish checkpoint`,globe:`world global international web internet earth worldwide language`,mail:`email message contact letter inbox newsletter send`,phone:`call contact telephone support dial`,calendar:`date schedule event day plan timeline agenda month week roadmap`,clock:`time hour schedule deadline wait duration timing late soon`,"map-pin":`location place address where pin office venue local`,home:`house welcome start main family residential`,building:`company office business corporate organization enterprise city headquarters`,briefcase:`work job business career portfolio professional client`,dollar:`money price cost budget revenue cash finance sales profit pay funding pricing`,cart:`shop shopping buy store purchase ecommerce checkout order retail`,gift:`present reward bonus offer surprise free giveaway birthday`,coffee:`break cafe drink morning pause tea chat`,sun:`day light bright summer weather morning sunny energy`,moon:`night dark sleep evening`,cloud:`weather storage hosting saas sky upload online`,zap:`energy power fast electric lightning quick speed performance instant`,flame:`fire hot burn trending popular urgent heat`,leaf:`nature green eco environment plant sustainable organic climate`,trees:`forest nature park outdoors environment woods`,mountain:`peak climb challenge summit hike outdoors obstacle`,car:`drive vehicle auto transport road commute traffic`,plane:`flight travel trip fly airport airline vacation`,bike:`bicycle cycle ride cycling`,camera:`photo picture image photography snapshot`,music:`song audio sound note tune band listen`,book:`read reading learn story library documentation guide manual`,bookmark:`save saved later reference remember`,graduation:`education school learn learning student degree university training course teach`,megaphone:`announce announcement marketing promote news campaign tell shout awareness pr`,message:`chat comment talk conversation feedback discuss discussion question say`,bell:`notification alert remind reminder ring notify`,settings:`gear config configuration preferences options setup process operations`,wrench:`fix repair tool maintenance adjust support`,hammer:`build construct construction make tool craft`,shield:`security secure protect protection safe safety defense privacy trust`,lock:`secure security private password locked protect encryption`,key:`access unlock password login credential important essential takeaway`,search:`find look discover research explore magnify investigate`,compass:`direction navigate strategy explore guide vision north`,map:`route plan journey location roadmap navigation path`,idea:`lightbulb insight innovation concept inspiration`,puzzle:`piece solve solution fit integration problem plugin`,trophy:`win winner award champion prize success victory achievement compete`,award:`medal prize recognition badge honor certificate achievement`,smile:`happy joy good positive satisfied fun delight`,frown:`sad unhappy bad negative disappointed pain`,"thumbs-up":`like approve yes good agree pro pros advantage benefit`,"thumbs-down":`dislike reject no bad disagree con cons disadvantage`,warning:`alert caution danger risk attention careful problem issue`,check:`done complete yes success ok approved correct tick finished`,x:`no cancel wrong error fail failure stop never remove`,info:`information about details note fyi`,help:`question faq support ask why how unknown`,package:`box product delivery bundle parcel release`,truck:`delivery shipping logistics transport freight supply`,database:`data storage sql records backend`,server:`hosting backend infrastructure rack datacenter cloud api`,laptop:`computer device work remote code software tech technology developer`,phone2:`mobile smartphone app device iphone android`,printer:`print paper document`,scissors:`cut trim edit snip reduce`,brush:`paint design art decorate style`,palette:`color design art theme creative brand`,film:`movie video cinema clip watch media`,headphones:`audio listen podcast music support`,gamepad:`game gaming play controller`,dumbbell:`fitness gym exercise workout strength training`,apple:`fruit food healthy nutrition diet`,pizza:`food lunch dinner slice party eat`,beer:`drink bar pub cheers celebrate party`,baby:`child kid infant newborn parent`,dog:`pet puppy animal`,cat:`pet kitten animal`,bird:`animal fly tweet`,fish:`animal sea ocean water`,bug:`insect error defect issue debug`,flower:`plant garden spring bloom nature`},rx=e=>e.toLowerCase().match(/[a-z0-9]+/g)??[];function ix(e){let t=e;if(t.length>4&&t.endsWith(`ies`))return t.slice(0,-3)+`y`;for(let e of[`ing`,`ed`])if(t.length>e.length+2&&t.endsWith(e))return t=t.slice(0,-e.length),/([^aeiouls])\1$/.test(t)&&(t=t.slice(0,-1)),t;return t.length>4&&/(ch|sh|ss|x)es$/.test(t)?t.slice(0,-2):t.length>3&&t.endsWith(`s`)&&!t.endsWith(`ss`)?t.slice(0,-1):t}let ax=Object.entries(nx).map(([e,t])=>({name:e,nameWords:rx(e),keywords:rx(t),cats:[]})),ox=ax.length,sx=/* @__PURE__ */ new Map;for(let e of ax.slice(0,ox)){let t=(t,n)=>{let r=ix(t);sx.has(r)||sx.set(r,[]),sx.get(r).some(([t])=>t===e.name)||sx.get(r).push([e.name,n])};for(let n of e.nameWords)t(n,2);for(let n of e.keywords)t(n,1)}function cx(e,t,n,r=!1){let i=e.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);if(!i.length)return[];let a=i.join(`-`),o=[];return t.forEach((e,t)=>{let n=e.nameWords.join(`-`),s=e=>i.every(t=>e.some(e=>e.startsWith(t))),c=n===a?0:i.length===1&&(e.nameWords.includes(a)||r&&e.keywords.includes(a))?1:n.startsWith(a)?2:s(e.nameWords)?3:s([...e.nameWords,...e.keywords])?4:-1;c>=0&&o.push([t,c,n])}),o.sort((e,t)=>e[1]-t[1]||e[2].length-t[2].length||(e[2]<t[2]?-1:+(e[2]>t[2]))).slice(0,n).map(([e])=>e)}let lx=(e,t=8)=>cx(e,ax,t).map(e=>ax[e].name),ux=e=>e===`auto`||e===`scroll`;function dx(e,t=`y`){for(let n=e;n&&n!==document.documentElement&&n!==document.body;n=n.parentElement){let e=getComputedStyle(n);if((t===`y`?n.scrollHeight>n.clientHeight:n.scrollWidth>n.clientWidth)&&ux(t===`y`?e.overflowY:e.overflowX))return n}return e?.closest(`.to-main, .to-column > main`)??(document.scrollingElement||document.documentElement)}function fx(){let e=window.visualViewport,t=e?.offsetTop??0,n=e?.offsetLeft??0;return{top:t,left:n,bottom:t+(e?.height??window.innerHeight),right:n+(e?.width??window.innerWidth)}}function px(){let e=fx(),t=document.querySelector(`.to-page`)?.getBoundingClientRect();return t&&t.height?hx(t,e):e}function mx(e){if(e===document.scrollingElement||e===document.documentElement)return fx();let t=e.getBoundingClientRect(),n=t.top+e.clientTop,r=t.left+e.clientLeft,i={top:n,left:r,bottom:n+e.clientHeight,right:r+e.clientWidth};if(e.matches(`.to-main, .to-column, .to-column > main`)){let t=e=>/^(absolute|fixed|sticky)$/.test(getComputedStyle(e).position);for(let n of[e.querySelector(`to-bar`),document.querySelector(`.to-context[data-docked]:popover-open`),...[...e.querySelectorAll(`[data-covers]`)].filter(t)]){let e=n?.getBoundingClientRect();!e||!e.height||e.bottom<=i.top||e.top>=i.bottom||(e.top-i.top<e.height?i.top=Math.min(i.bottom,e.bottom):i.bottom=Math.max(i.top,e.top))}}return i}let hx=(e,t)=>({top:Math.max(e.top,t.top),left:Math.max(e.left,t.left),bottom:Math.min(e.bottom,t.bottom),right:Math.min(e.right,t.right)});function gx(e,t,n,r,i){let a=(e+t)/2-(n+r)/2;return i===`center`||i===`middle`&&a>0?a:i===`start`||t-e>r-n||e<n?e-n:t>r?t-r:0}function _x(e,t={}){if(!e)return;let n=t.margin??0,r=t.rect??e.getBoundingClientRect(),i=e.parentElement,a=getComputedStyle(document.documentElement).overflowY===`hidden`,o=e.closest(`[popover], dialog`);for(let e=0;i&&e<8;e++){let e=dx(i);if(o&&!o.contains(e))return;let s=e===document.scrollingElement||e===document.documentElement,c=mx(e),l=hx(c,fx()),u=gx(r.top-n,r.bottom+n,l.top,l.bottom,t.block),d=e.scrollTop;u&&!(s&&a)&&(e.scrollTop+=u);let f=e.scrollTop-d;if(t.inline){let e=dx(i,`x`),t=hx(mx(e),fx()),a=gx(r.left-n,r.right+n,t.left,t.right,`nearest`);a&&e!==document.scrollingElement&&(e.scrollLeft+=a)}if(s)return;r=hx({...r,top:r.top-f,bottom:r.bottom-f},c),i=e.parentElement}}function e5(e,t={}){let n=document.getSelection();if(!n?.rangeCount||!e.contains(n.focusNode))return;let r=t.middle?`middle`:`nearest`,i=n.getRangeAt(0),a=i.getBoundingClientRect();if(a.height)return _x(e,{rect:a,margin:8,block:r});let o=i.startContainer,s=o instanceof Element?o:o.parentElement,c=s?.closest(`[data-block], p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th`)??s;c&&e.contains(c)?_x(c,{margin:8,block:r}):_x(e,{margin:8})}let t5=()=>!!document.querySelector(`.to-page[gliding]`);var n5=/* @__PURE__ */ r({}),r5=n((()=>{})),i5=/* @__PURE__ */ r({}),a5=n((()=>{}));let o5=typeof HTMLElement<`u`&&`showPopover`in HTMLElement.prototype,s5=null,c5=null;function l5(){return c5??=Promise.all([Promise.resolve().then(()=>(r5(),n5)),Promise.resolve().then(()=>(a5(),i5))]).then(([,e])=>void(s5=e),()=>void(c5=null))}function u5(e,t){let n=s5?s5.completeEmoji(e,8).map(e=>({kind:`emoji`,value:e,name:s5.emojiName(e)})):[];if(!t)return n;let r=lx(e,8).filter(e=>av(e)).map(e=>({kind:`icon`,value:e,name:e})).slice(0,Math.max(4,8-n.length));return[...r,...n.slice(0,8-r.length)]}function d5(e,t){let n=e.toLowerCase();if(t&&av(n))return{kind:`icon`,value:n,name:n};let r=s5?.emojiNamed(n)||dr(n);return r?{kind:`emoji`,value:r,name:s5?.emojiName(r)||n}:null}let f5=0;var p5=class extends T{static properties={items:{state:!0},active:{state:!0},shown:{state:!0}};uid=`to-complete-${++f5}`;rect=null;constructor(){super(),this.items=[],this.active=0,this.shown=!1}createRenderRoot(){return this}get pop(){return this.querySelector(`:scope > .to-complete`)}get current(){return this.items[this.active]}get activeId(){return`${this.uid}-${this.active}`}async show(e,t){this.rect=e;let n=t.length===this.items.length&&t.every((e,t)=>e.value===this.items[t].value);this.items=t,n||(this.active=0);let r=this.shown;this.shown=!0,await this.updateComplete;let i=this.pop;this.shown&&(o5&&!i.matches(`:popover-open`)&&i.showPopover(),this.place(),r||(window.visualViewport?.addEventListener(`resize`,this.place),window.visualViewport?.addEventListener(`scroll`,this.place),document.addEventListener(`pointerdown`,this.onOutside,!0)))}move(e){let t=this.items.length;t&&(this.active=(this.active+e+t)%t)}hide(){if(!this.shown)return;this.shown=!1,window.visualViewport?.removeEventListener(`resize`,this.place),window.visualViewport?.removeEventListener(`scroll`,this.place),document.removeEventListener(`pointerdown`,this.onOutside,!0);let e=this.pop;o5&&e?.matches(`:popover-open`)&&e.hidePopover()}onOutside=e=>{let t=e.target;t&&(this.contains(t)||this.parentElement?.contains(t))||(this.hide(),this.dispatchEvent(new CustomEvent(`complete-cancel`,{bubbles:!0})))};place=()=>{let e=this.pop,t=this.rect;if(!e||!t||!this.shown)return;let n=px(),[r,i,a,o]=[n.top,n.left,n.right-n.left,n.bottom-n.top],{width:s,height:c}=e.getBoundingClientRect(),l=t.bottom+4;l+c>r+o&&t.top-c-4>=r&&(l=t.top-c-4),e.style.top=`${Math.round(Math.max(r+4,Math.min(l,r+o-c-4)))}px`,e.style.left=`${Math.round(Math.max(i+4,Math.min(t.left,i+a-s-4)))}px`};updated(){let e=this.querySelector(`[id="${this.activeId}"]`);e&&_x(e)}disconnectedCallback(){super.disconnectedCallback(),this.hide()}render(){let e=e=>e.preventDefault(),t=e=>this.dispatchEvent(new CustomEvent(`complete-pick`,{detail:e,bubbles:!0})),n=this.shown?this.items.map((n,r)=>{let i=n.kind===`icon`?av(n.value):void 0;return b`<div class="to-complete-row" role="option" id=${`${this.uid}-${r}`} aria-selected=${r===this.active?`true`:`false`} data-value=${n.value} data-kind=${n.kind} @mousedown=${e} @click=${()=>t(n)}>
            <span class="to-complete-glyph" aria-hidden="true">${i?V(i,18):n.kind===`mention`?`@`:n.value}</span><span class="to-complete-name"
              >${n.name}${n.detail?b` <small class="to-complete-detail">${n.detail}</small>`:S}</span
            >
          </div>`}):S;return b`<div class="to-complete" id=${this.uid} popover=${o5?`manual`:S} role="listbox" aria-label=${this.items[0]?.kind===`mention`?z(`common-people`):z(`common-icon-or-emoji`)} ?hidden=${!o5&&!this.shown}>${n}</div>`}};customElements.get(`to-complete`)||customElements.define(`to-complete`,p5);var m5=class extends HTMLElement{watch=null;soon=0;connectedCallback(){this.setAttribute(`role`,`toolbar`),this.addEventListener(`keydown`,this.walk),this.addEventListener(`scroll`,this.fade,{passive:!0}),this.watch=new ResizeObserver(()=>this.fade()),this.watch.observe(this),new MutationObserver(()=>this.fadeSoon()).observe(this,{childList:!0,subtree:!0,attributes:!0,attributeFilter:[`hidden`,`disabled`,`class`]}),this.fadeSoon(),this.dispatchEvent(new Event(`to-bar-here`,{bubbles:!0}))}disconnectedCallback(){this.removeEventListener(`keydown`,this.walk),this.removeEventListener(`scroll`,this.fade),this.watch?.disconnect(),this.watch=null}fadeSoon(){this.soon||=requestAnimationFrame(()=>{this.soon=0,this.fade()})}stops(){return[...this.querySelectorAll(`button`)].filter(e=>!e.closest(`[popover], dialog`)&&!e.disabled&&e.offsetParent!==null)}walk=e=>{if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;let t=e.target;if(t.tagName!==`BUTTON`||t.closest(`[popover], dialog`))return;let n=this.stops(),r=n.indexOf(t);if(r<0)return;let i=e.key===`ArrowRight`?r+1:e.key===`ArrowLeft`?r-1:e.key===`Home`?0:e.key===`End`?n.length-1:null;i!==null&&(e.preventDefault(),n[(i+n.length)%n.length].focus())};fade=()=>{let e=this.scrollWidth-this.clientWidth-this.scrollLeft;this.toggleAttribute(`data-narrow`,this.clientWidth<360),this.toggleAttribute(`data-fade-start`,this.scrollLeft>1),this.toggleAttribute(`data-fade-end`,e>1)}};customElements.define(`to-bar`,m5);let h5=e=>e.preventDefault(),g5=e=>e.keys&&ib()?`${e.hint??e.label} (${tb(e.keys)})`:e.hint??e.label,_5=e=>`${e.cls??``}${e.pinned?` to-pin`:``}`,e7=e=>b`<button type="button" class="to-btn to-tool ${_5(e)}" ?disabled=${e.disabled} aria-pressed=${e.pressed===void 0?S:String(e.pressed)} aria-keyshortcuts=${e.keys?nb(e.keys):S} aria-label=${e.label} title=${g5(e)} @mousedown=${e.keep?h5:S} @click=${e.does}>${e.icon?V(e.icon,e.size):S}</button>`,t7=/* @__PURE__ */ new Set;var n7=class extends T{static properties={items:{attribute:!1},label:{},hint:{}};reads=!1;anchor=null;side=`below`;soon=0;constructor(){super(),this.items=[],this.label=``,this.hint=``}createRenderRoot(){return this}disconnectedCallback(){super.disconnectedCallback(),this.unwatch(),this.dock(!1)}get pop(){return this.querySelector(`:scope > .to-context`)}get isOpen(){return!!this.pop?.matches(`:popover-open`)}show(e,t=`below`){(!this.closest(`[readonly]`)||this.reads)&&(this.anchor=e,this.side=t,this.updateComplete.then(()=>{let e=this.pop;if(e&&this.isConnected){if(!e.matches(`:popover-open`)){try{e.showPopover()}catch{return}this.watch()}this.refresh()}}))}hide(){this.anchor=null,this.hint=``,this.unwatch(),this.dock(!1);let e=this.pop;e?.matches(`:popover-open`)&&e.hidePopover()}dock(e){this.pop?.toggleAttribute(`data-docked`,e),e?t7.add(this):t7.delete(this),document.documentElement.toggleAttribute(`data-context-row`,t7.size>0)}refresh=()=>{let e=this.pop,t=this.anchor;if(!e||!t||!e.matches(`:popover-open`))return;let n=typeof t==`function`?t():t.isConnected?t.getBoundingClientRect():null;if(!n)return void this.hide();let r=px(),[i,a,o,s]=[r.top,r.left,r.right-r.left,r.bottom-r.top];if(sb()){this.dock(!0),e.style.left=`${Math.round(a)}px`,e.style.width=`${Math.round(o)}px`,e.style.top=`${Math.round(i+s-e.getBoundingClientRect().height)}px`;return}this.dock(!1),e.style.width=``;let c=e.getBoundingClientRect(),l=n.top-6-c.height,u=n.bottom+6;(this.side===`above`&&l>=i||u+c.height>i+s-6&&l>=i)&&(u=l),u=Math.max(i+6,Math.min(u,i+s-c.height-6));let d=Math.max(a+6,Math.min(n.left+n.width/2-c.width/2,a+o-c.width-6));e.style.top=`${Math.round(u)}px`,e.style.left=`${Math.round(d)}px`};refreshSoon=()=>{this.soon||=requestAnimationFrame(()=>{this.soon=0,this.refresh()})};watch(){document.addEventListener(`scroll`,this.refreshSoon,{capture:!0,passive:!0}),window.addEventListener(`resize`,this.refreshSoon),window.visualViewport?.addEventListener(`resize`,this.refreshSoon),window.visualViewport?.addEventListener(`scroll`,this.refreshSoon)}unwatch(){document.removeEventListener(`scroll`,this.refreshSoon,{capture:!0}),window.removeEventListener(`resize`,this.refreshSoon),window.visualViewport?.removeEventListener(`resize`,this.refreshSoon),window.visualViewport?.removeEventListener(`scroll`,this.refreshSoon),this.soon&&cancelAnimationFrame(this.soon),this.soon=0}updated(){this.isOpen&&this.refreshSoon()}renderItem(e){return e===`|`?b`<span class="to-context-sep" role="separator"></span>`:e.swatch===void 0?e.text===void 0?e7({label:e.label,icon:e.icon,pressed:e.pressed,disabled:e.disabled,keys:e.keys,keep:!0,does:()=>e.does()}):b`<button type="button" class="to-btn to-tool to-context-text" ?disabled=${e.disabled} aria-label=${e.label} title=${e.label} aria-pressed=${e.pressed===void 0?S:String(e.pressed)} @mousedown=${e=>e.preventDefault()} @click=${()=>e.does()}>${e.text}</button>`:b`<button type="button" class="to-btn to-tool to-context-swatch" ?disabled=${e.disabled} aria-label=${e.label} title=${e.label} aria-pressed=${e.pressed===void 0?S:String(e.pressed)} @mousedown=${e=>e.preventDefault()} @click=${()=>e.does()}><span class="to-swatch" style="--swatch:${e.swatch}" aria-hidden="true"></span></button>`}render(){return b`<div class="to-context" popover="manual" role="toolbar" aria-label=${this.label||S}>${this.items.map(e=>this.renderItem(e))}${this.hint?b`<p class="to-context-hint" role="status">${this.hint}</p>`:S}</div>`}};customElements.get(`to-context`)||customElements.define(`to-context`,n7);function r7(e,t){window.dispatchEvent(Object.assign(new CustomEvent(`to-toast`,{detail:e}),{action:t?.action}))}let i7=0;function a7(e){let t=e?.closest(`[popover]:not(:popover-open)`)?.closest(`to-menu`)?.querySelector(`:scope > button`)??e;t?.isConnected&&t.focus({preventScroll:!0});let n=document.activeElement;(!n||n===document.body||n.closest(`dialog:not([open])`))&&document.querySelector(`main.to-main`)?.focus({preventScroll:!0})}var o7=class extends T{static properties={heading:{},describedby:{},body:{attribute:!1},open:{state:!0}};uid=`to-dialog-${++i7}`;constructor(){super(),this.heading=``,this.describedby=``,this.body=S,this.open=!1}createRenderRoot(){return this}get dialog(){return this.querySelector(`dialog`)}from=null;aside=null;async show(){if(this.closest(`[readonly]`))return;!this.dialog?.open&&!this.aside&&(this.from=document.activeElement instanceof HTMLElement&&document.activeElement!==document.body?document.activeElement:null);let e=this.aside;this.aside=null,this.open=!0,await this.updateComplete,this.dialog.open||this.dialog.showModal(),e?.back.isConnected&&e.back.focus({preventScroll:!0})}async handOver(e,t){this.aside={back:t},this.dialog.close(),e.addEventListener(`to-close`,()=>void(this.isConnected&&this.aside&&this.show()),{once:!0}),await e.show()}close(){this.dialog?.open&&this.dialog.close()}onClose=()=>{if(this.dialog.open||this.aside)return;this.open=!1;let e=document.activeElement,t=this.from;this.from=null,(!e||e===document.body||this.contains(e))&&a7(t),this.dispatchEvent(new Event(`to-close`))};render(){return b`<dialog class="to-dialog" aria-labelledby=${this.uid} aria-describedby=${this.describedby||S} @close=${this.onClose} @click=${e=>e.target===this.dialog&&this.close()}>
      <div class="to-dialog-inner">
        <header class="to-dialog-head"><h2 id=${this.uid}>${this.heading}</h2><button type="button" class="to-btn to-tool" aria-label=${z(`common-close`)} title=${z(`common-close`)} @click=${()=>this.close()}>${V(B.close)}</button></header>
        <div class="to-dialog-body">${this.open?this.body:S}</div>
      </div>
    </dialog>`}};customElements.define(`to-dialog`,o7);let s7=(e,t)=>({host:e,what:t,when:`on share`,carries:`The document’s title and its link, which is the whole document (it is in the link)`,stops:`Not choosing that service in Share; it opens in a new tab, which you then post from or close`,by:`kit/share/share.ts`}),c7={site:{host:`tinylittleoffice.com`,what:`The site’s own files: the page, the app file (every app, the English words, the icons, the emoji and the math), its stylesheet, an app’s templates when its list opens, a language when a page is in it, and the type (IBM Plex, a face when a page’s words need it), each fetched once and kept a year`,when:`while shown`,carries:`Which file; never the document, which is after the "#" and stays in the browser`,stops:`Nothing to stop but not opening the site: these files are the app itself`,by:`the whole site`},worker:{host:`tinylittleoffice.com`,what:`The service worker, /sw.js, with Save in browser on: it keeps the pages, the app file, its stylesheet, the Latin faces and each file a page fetches after, so the site opens offline`,when:`after a tap`,carries:`Which file, as the pages ask; never the document, which is after the "#" and never reaches the worker, and never a shared link’s "/c/<id>" page with its card`,stops:`Save in browser, turned off: the worker is unregistered and everything it kept is deleted; while it is off there is none`,by:`kit/share/offline.ts, sw.ts`},card:{host:`tinylittleoffice.com`,what:`A preview card, at the site’s own /card: posted when you share with a network (Bluesky, Mastodon, X, LinkedIn or the share sheet) with “Show a preview of the first page” on; fetched later by that network`,when:`on share`,carries:`A picture of the first page, the title and the first words, kept readable for a month so the network can fetch them; never the document, never its link`,stops:`The switch “Show a preview of the first page” in Share, turned off; Edit link, Present link and Email never make one, nor does a document with a password`,by:`kit/share/card.ts`},openfreemap:{host:`tiles.openfreemap.org`,what:`A trip’s map, in the Trip Planner and drawn anywhere else (a slide, a page, an item, a card, an export): its style, its vector tiles, its sprites and its fonts, from OpenFreeMap (made for this; no key, no limit), drawn here by MapLibre, which is fetched with the first map and is never part of the app file; a map drawn as a picture is drawn once a visit`,when:`while shown`,carries:`Which squares of the map are on the screen or in the picture, and no referrer (the site sends none, and OpenFreeMap asks for none); nothing of the document`,stops:`Map, in the Trip Planner’s bar, turned off: no map then asks for them, anywhere a trip is drawn; the home page’s pictures of the templates never do`,by:`apps/trip/maplibre.ts, apps/trip/editor.ts, apps/trip/picture.ts, kit/draw/maps.ts`,csp:[`connect`]},placeSearch:{host:`nominatim.openstreetmap.org`,what:`Place search in the Trip Planner`,when:`after a tap`,carries:`The words searched for, and the site’s name as the referrer (the origin alone, as Nominatim’s usage policy asks of an application; never the page’s path or anything of the document)`,stops:`Not searching: typing a stop’s place by hand asks no one`,by:`apps/trip/editor.ts`,csp:[`connect`]},osm:{host:`www.openstreetmap.org`,what:`The credit to OpenStreetMap under the Trip Planner’s map (with OpenMapTiles’ and OpenFreeMap’s) and in the corner of a trip’s map drawn on its tiles, a link`,when:`after a tap`,carries:`Nothing of the document: it opens OpenStreetMap’s copyright page in a new tab`,stops:`Not following the link`,by:`apps/trip/editor.ts, apps/trip/view.ts`},tinier:{host:`tinier.tinylittleoffice.com`,what:`Short links: made or opened`,when:`after a tap`,carries:`The long link encrypted here, which the service cannot read, and how long to keep it`,stops:`Not making a short link: the long link needs no one`,by:`kit/share/short.ts`,csp:[`connect`]},source:{host:`github.com`,what:`The site’s source: the repository, “GitHub” at the home page’s foot; the commit this copy was built from, in About; links`,when:`after a tap`,carries:`Which page of the source; it opens in a new tab, and nothing of the document goes with it`,stops:`Not following the link: the commit’s name comes from the site’s own /version.json`,by:`kit/ui/home.ts, kit/ui/drawer.ts, kit/core/version.ts`},maker:{host:`aboard.com`,what:`Aboard, who made the site, named at the home page’s foot and in About, a link`,when:`after a tap`,carries:`That the visit came from Tiny Little Office (utm_source=tlo in the address); it opens in a new tab, and nothing of the document goes with it`,stops:`Not following the link`,by:`kit/ui/home.ts, kit/ui/drawer.ts`},bskyShare:s7(`bsky.app`,`Bluesky’s compose box`),xShare:s7(`x.com`,`X’s compose box`),linkedin:s7(`www.linkedin.com`,`LinkedIn’s share box`),mastodon:s7(`*`,`A Mastodon server’s compose box: the one you name`)},l7=e=>`https://${c7[e].host}`;`${l7(`maker`)}`;let u7=[`http:`,`https:`,`mailto:`,`tel:`];function d7(e,t=location.href){let n;try{n=new URL(e,t)}catch{return`refused`}let r=new URL(t).origin;return(n.protocol===`http:`||n.protocol===`https:`)&&n.origin===r||n.protocol===`blob:`&&n.origin===r?null:u7.includes(n.protocol)?n:`refused`}let f7=null;function p7(){return f7&&f7.isConnected||(f7=document.createElement(`to-dialog`),f7.className=`to-link-guard`,document.body.append(f7)),f7}let m7=/[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;function h7(e){if(e.protocol===`mailto:`||e.protocol===`tel:`){let t=e.pathname;try{t=decodeURIComponent(t)}catch{}return m7.test(t)?null:{what:e.protocol===`mailto:`?z(`leave-this-link-writes-email-to`):z(`leave-this-link-calls`),name:t}}return{what:z(`leave-you-are-leaving-tiny-little`),name:e.hostname}}async function g7(e){let t=h7(e);if(!t)return r7(z(`leave-this-link-hides-characters-in`));let{what:n,name:r}=t,i=p7(),a=()=>{i.close(),window.open(e.href,`_blank`,`noopener,noreferrer`)},o=e=>`${i.uid}-${e}`,s=e.protocol===`http:`;i.heading=z(`leave-do-you-trust-this-link`),i.describedby=[o(`what`),o(`host`),...s?[o(`warn`)]:[]].join(` `),i.body=b`<p class="lg-what" id=${o(`what`)}>${n}</p>
    <p class="lg-host" id=${o(`host`)} dir="ltr">${r}</p>
    ${s?b`<p class="lg-warn" id=${o(`warn`)}>${V(B.shield,16)} ${z(`leave-not-secure-address-what-you`)}</p>`:S}
    <p class="lg-label">${z(`leave-whole-address`)}</p>
    <code class="lg-url" dir="ltr">${e.href}</code>
    <p class="lg-note">${z(`leave-someone-wrote-this-link-into`)}</p>
    <div class="lg-buttons">
      <button type="button" class="to-btn lg-cancel" autofocus @click=${()=>i.close()}>${V(B.close,18)}<span>${z(`common-cancel`)}</span></button>
      <button type="button" class="to-btn lg-go" @click=${a}><span>${z(`leave-go`)}</span>${V(B.open,18)}</button>
    </div>`,await i.show(),i.querySelector(`.lg-cancel`)?.focus()}let _7=()=>r7(z(`leave-links-of-this-kind-do`));function e9(e){let t=d7(e);if(t===`refused`)return _7();if(t===null)return void window.open(new URL(e,location.href).href,`_blank`,`noopener`);g7(t)}l7(`maker`),l7(`source`);let t9=typeof HTMLElement<`u`&&`showPopover`in HTMLElement.prototype;var n9=class extends T{static properties={href:{state:!0},editing:{state:!0},shown:{state:!0}};rect=null;constructor(){super(),this.href=``,this.editing=!1,this.shown=!1}createRenderRoot(){return this}get pop(){return this.querySelector(`:scope > .to-link-pop`)}get input(){return this.querySelector(`input`)}show(e,t){this.rect=e,this.href=t,this.editing=!1,this.reveal()}ask(e,t){this.rect=e,this.href=t,this.editing=!0,this.reveal().then(()=>{let e=this.input;e?.focus({preventScroll:!0}),e?.select()})}async reveal(){this.shown=!0,await this.updateComplete;let e=this.pop;t9&&!e.matches(`:popover-open`)&&e.showPopover(),this.place(),window.visualViewport?.addEventListener(`resize`,this.place),document.addEventListener(`pointerdown`,this.onOutside,!0)}onOutside=e=>{let t=e.target,n=this.parentElement;t&&(this.contains(t)||n?.contains(t))||this.hide()};hide(){if(!this.shown)return;this.shown=!1,this.editing=!1,window.visualViewport?.removeEventListener(`resize`,this.place),document.removeEventListener(`pointerdown`,this.onOutside,!0);let e=this.pop;t9&&e?.matches(`:popover-open`)&&e.hidePopover()}place=()=>{let e=this.pop,t=this.rect;if(!e||!t||!this.shown)return;let n=px(),[r,i,a,o]=[n.top,n.left,n.right-n.left,n.bottom-n.top],{width:s,height:c}=e.getBoundingClientRect(),l=t.bottom+6;l+c>r+o&&t.top-c-6>=r&&(l=t.top-c-6),e.style.top=`${Math.round(Math.max(r+4,Math.min(l,r+o-c-4)))}px`,e.style.left=`${Math.round(Math.max(i+4,Math.min(t.left,i+a-s-4)))}px`};set(){let e=(this.input?.value??``).trim(),t=e&&!/^(https?:|mailto:|tel:|#)/.test(e)?e.includes(`@`)?`mailto:${e}`:`https://${e}`:e;if(t&&!pl(t))return this.input?.setCustomValidity(z(`editor-not-address`))??void 0;this.hide(),this.dispatchEvent(new CustomEvent(`link-set`,{detail:t?fl(t):``,bubbles:!0}))}open(){e9(this.href)}onKey=e=>{e.key===`Enter`?(e.preventDefault(),this.set()):e.key===`Escape`&&(e.preventDefault(),e.stopPropagation(),this.hide(),this.dispatchEvent(new CustomEvent(`link-cancel`,{bubbles:!0})))};disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener(`pointerdown`,this.onOutside,!0)}render(){let e=this.shown?this.editing?b`<input type="url" class="to-link-input" .value=${this.href} placeholder="https://" aria-label=${z(`editor-address`)} autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url" enterkeyhint="done" @keydown=${this.onKey} @input=${()=>this.input?.setCustomValidity(``)} />
            ${e7({label:z(`editor-set-link`),icon:B.check,does:()=>this.set()})}`:b`<a class="to-link-href" href=${this.href} target="_blank" rel="noopener" title=${this.href} @pointerdown=${e=>e.preventDefault()}>${this.href}</a>
            ${e7({label:z(`editor-open-link`),icon:B.open,keep:!0,does:()=>this.open()})}
            ${e7({label:z(`editor-change-link`),icon:B.pen,keys:`Mod+K`,keep:!0,does:()=>this.ask(this.rect,this.href)})}
            ${e7({label:z(`editor-remove-link`),icon:B.unlink,keep:!0,does:()=>(this.hide(),this.dispatchEvent(new CustomEvent(`link-remove`,{bubbles:!0})))})}`:S;return b`<div class="to-link-pop" popover=${t9?`manual`:S} role="dialog" aria-label=${z(`common-link`)} ?hidden=${!t9&&!this.shown}>${e}</div>`}};customElements.get(`to-link-pop`)||customElements.define(`to-link-pop`,n9);let r9={k:`p`,runs:[]},i9=/* @__PURE__ */ new WeakMap,a9=0,o9=e=>i9.get(e)??(i9.set(e,++a9),a9),s9=(e,t)=>H(e)?o9(e):`c${t}`;function c9(e,t,n){if(!e)return;let r=new Set(t);t.forEach((t,i)=>{let a=e[i];i!==n&&a&&a!==t&&!r.has(a)&&!i9.has(t)&&H(t)&&H(a)&&a.k===t.k&&i9.set(t,o9(a))})}let l9=-1/0,u9=-1/0,d9=!1;if(typeof document<`u`){let e=e=>{l9=performance.now(),d9=e.type!==`pointerdown`&&e.type!==`keydown`},t=()=>void(u9=performance.now());for(let t of[`beforeinput`,`pointerdown`,`paste`,`cut`,`drop`])document.addEventListener(t,e,{capture:!0,passive:!0});document.addEventListener(`keydown`,n=>n.key===`PageUp`||n.key===`PageDown`?t():e(n),{capture:!0,passive:!0});for(let e of[`wheel`,`touchmove`])document.addEventListener(e,t,{capture:!0,passive:!0})}let f9=()=>l9>u9&&performance.now()-l9<800,p9=typeof navigator<`u`&&/AppleWebKit/.test(navigator.userAgent)&&!/Chrome|Chromium|Edg/.test(navigator.userAgent),m9=/* @__PURE__ */ new Set([`deleteWordBackward`,`deleteWordForward`,`deleteSoftLineBackward`,`deleteSoftLineForward`,`deleteHardLineBackward`,`deleteHardLineForward`,`deleteContent`,`deleteByCut`,`deleteByDrag`]),h9={formatBold:`b`,formatItalic:`i`,formatUnderline:`u`,formatStrikeThrough:`s`,insertOrderedList:`ol`,insertUnorderedList:`ul`,formatIndent:`indent`,formatOutdent:`outdent`,formatJustifyLeft:`left`,formatJustifyCenter:`center`,formatJustifyRight:`right`,formatJustifyFull:`justify`},g9=`tx-list`,_9=`data-said`;function eS(e,t){let n=e.flatMap(e=>[e,...e.parts??[]]).flatMap(e=>e.id&&e.covers?[{id:e.id,from:e.covers[0],to:e.covers[1]}]:[]),r=(e,t)=>[...e].sort((e,n)=>t(e)-t(n)||e.to-e.from-(n.to-n.from)||e.from-n.from)[0]??null,i=n.filter(e=>e.from<=t&&t<=e.to);if(i.length)return r(i,()=>0);let a=n.filter(e=>e.to<=t);return a.length?r(a,e=>t-e.to):r(n,e=>e.from-t)}function tS(e){let t=[],n=(e,r)=>{if(e.nodeType===Node.TEXT_NODE){let n=(e.textContent??``).replace(/ /g,` `);n&&t.push({t:n,...r});return}if(e.nodeType!==Node.ELEMENT_NODE)return;let i=e;if(i.hasAttribute(_9))return;if(i.dataset.icon!==void 0)return void t.push({t:``,ic:i.dataset.icon});if(i.dataset.fn!==void 0)return void t.push({t:``,fn:i.dataset.fn});if(i.tagName===`BR`)return void(i.dataset.nl!==void 0&&t.push({t:`
`}));let a={...r};(i.tagName===`B`||i.tagName===`STRONG`)&&(a.b=!0),(i.tagName===`I`||i.tagName===`EM`)&&(a.i=!0),i.tagName===`U`&&(a.u=!0),(i.tagName===`S`||i.tagName===`DEL`)&&(a.s=!0),i.tagName===`MARK`&&(a.h=!0),i.tagName===`CODE`&&(a.c=!0),i.tagName===`A`&&i.getAttribute(`href`)&&pl(i.getAttribute(`href`))&&(a.href=fl(i.getAttribute(`href`)));for(let e of i.childNodes)n(e,a)};for(let t of e.childNodes)n(t,{});return O(t)}function nS(e){let t=[],n=[];return e.forEach((e,r)=>{if(e.k!==`li`)return void(n=[]);n.length=Math.min(n.length,e.depth+1);let i=n[e.depth]??=[],a={pos:i.length+1,size:0};i.push(a);for(let e of i)e.size=i.length;t[r]=a}),t}var rS=class extends T{static properties={blocks:{attribute:!1},shape:{},noteStart:{type:Number,attribute:`note-start`},label:{},placeholder:{},card:{attribute:!1},noBubble:{type:Boolean,attribute:`no-bubble`},marksOnly:{type:Boolean,attribute:`marks-only`},notes:{type:Boolean}};_sel=null;fmt={};held=null;composeHeld=null;composing=!1;composingEl=null;pendingSel=null;writing=!1;away=!1;fresh=-1;whole=!1;mentions=[];ghosts=null;showGhosts(e){return this.ghosts=e,this._sel&&this.hasFocus()&&(this.pendingSel=`focus`),this.requestUpdate(),this.updateComplete}completing=null;dismissed=null;armed=!1;constructor(){super(),this.blocks=[],this.shape=`doc`,this.noteStart=0,this.label=``,this.placeholder=``,this.card=null,this.noBubble=!1,this.marksOnly=!1,this.notes=!1}createRenderRoot(){return this}connectedCallback(){super.connectedCallback(),document.addEventListener(`selectionchange`,this.onSelectionChange),this.offIcons=rv(()=>this.requestUpdate())}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener(`selectionchange`,this.onSelectionChange),window.removeEventListener(`keydown`,this.onCompleteKey,!0),this.offIcons()}offIcons=()=>{};get model(){return this.blocks.length?this.blocks:[r9]}get locked(){return!!this.closest(`[readonly]`)}get tx(){return this.querySelector(`:scope > .tx`)}get linkPop(){return this.querySelector(`:scope > to-link-pop`)}get completePop(){return this.querySelector(`:scope > to-complete`)}get bubble(){return this.querySelector(`:scope > to-context.tx-bubble`)}get sel(){return this._sel}set sel(e){this._sel=e?_v(this.model,e):null,this.heldAt(this._sel)||(this.held=null),this.whole=!1,e&&(this.pendingSel=`focus`,this.hasUpdated&&!this.isUpdatePending&&this.flushSel())}carry(e,t){this.held=null,this._sel&&!this.whole&&(this._sel=_v(t,ey(this._sel,e)),this.pendingSel??=`keep`,this.requestUpdate())}get marks(){return this.fmt}heldAt(e){let t=this.held;return t&&e&&G(e)&&e.anchor.block===t.block&&e.anchor.offset===t.to?t.fmt:null}get kind(){return this._sel?s2(this.model,this._sel):null}get alignment(){return this._sel?l2(this.model,this._sel):`left`}focus(e){this.tx?.focus({preventScroll:!0,...e})}hasFocus(){let e=document.activeElement;return!!e&&(e===this.tx||this.tx.contains(e))}blockEls(){return[...this.tx.children].flatMap(e=>e.classList.contains(g9)?[...e.children]:[e])}blockElOf(e){let t=this.tx,n=e=>e.parentNode===t||e.parentNode?.classList?.contains(g9)===!0;for(;e&&!n(e);)e=e.parentNode;return e instanceof HTMLElement&&!e.classList.contains(g9)?e:null}blockAfter(e,t){let n=document.createRange();n.setStart(e,t);let r=this.blockEls().findIndex(e=>n.comparePoint(e,0)>=0);return r<0?this.model.length:r}readPos(e,t,n=this.model){if(e===this.tx||e.classList?.contains(g9)){let r=n.length;return(t=this.blockAfter(e,t))>=r?ny(n,{block:r-1,offset:J(n[r-1])},-1):ny(n,{block:t,offset:0},1)}let r=this.blockElOf(e);if(!r)return null;let i=this.blockEls().indexOf(r);if(i<0)return null;if(!H(n[i]))return ny(n,{block:i,offset:0},1);let a=0,o=n=>{if(n===e&&n.nodeType!==Node.TEXT_NODE){for(let e=0;e<t&&e<n.childNodes.length;e++)o(n.childNodes[e]);return!0}if(n.nodeType===Node.TEXT_NODE)return n===e?(a+=t,!0):(a+=n.length,!1);if(n.nodeType!==Node.ELEMENT_NODE)return!1;let r=n;if(r.hasAttribute(_9))return!1;if(r.dataset.atomic!==void 0)return a+=1,!1;if(r.tagName===`BR`)return r.dataset.nl!==void 0&&(a+=1),!1;for(let e of r.childNodes)if(o(e))return!0;return!1};return o(r),{block:i,offset:Math.min(a,J(n[i]))}}domPoint(e){let t=this.blockEls()[e.block];if(!t)return null;let n=e=>Array.prototype.indexOf.call(e.parentNode.childNodes,e);if(!H(this.model[e.block]))return[t.parentNode,n(t)];let r=e.offset,i=[t,0],a=e=>{if(e.nodeType===Node.TEXT_NODE){let t=e.length;return r<=t?[e,r]:(r-=t,i=[e,t],null)}if(e.nodeType!==Node.ELEMENT_NODE)return null;let t=e;if(t.hasAttribute(_9))return null;if(t.dataset.atomic!==void 0||t.tagName===`BR`){let e=t.tagName===`BR`&&t.dataset.nl===void 0?0:1;return r===0?[t.parentNode,n(t)]:(r-=e,i=[t.parentNode,n(t)+1],null)}for(let e of t.childNodes){let t=a(e);if(t)return t}return null};return a(t)??i}rangeSel(e){let t=this.readPos(e.startContainer,e.startOffset),n=this.readPos(e.endContainer,e.endOffset);return t&&n?{anchor:t,focus:n}:null}readSel(e=this.model){let t=document.getSelection();if(!t?.anchorNode||!t.focusNode||!this.tx||!this.tx.contains(t.anchorNode)||!this.tx.contains(t.focusNode))return null;let n=this.readPos(t.anchorNode,t.anchorOffset,e),r=this.readPos(t.focusNode,t.focusOffset,e);return n&&r?{anchor:n,focus:r}:null}onSelectionChange=()=>{if(this.composing||this.pendingSel||this.writing||!this.isConnected)return;let e=this.readSel();if(e){if(this.away=!1,hv(e,this._sel))return this.syncBubble();this.whole=!1,this._sel=e,this.held=null,this.fmt=ay(this.model,e),this.showLink(),this.syncBubble(),this.dispatchEvent(new CustomEvent(`text-select`,{detail:e,bubbles:!0}))}else if(!this.away){this.away=!0;let e=document.getSelection()?.anchorNode;e&&this.linkPop?.contains(e)||this.linkPop?.hide(),this.bubble?.hide(),this.endComplete(),this.dispatchEvent(new CustomEvent(`text-select`,{detail:null,bubbles:!0}))}};flushSel(){let e=this.pendingSel;if(!e||this.composing)return;this.pendingSel=null,this.writing=!0;let t=()=>{this.writing=!1;let t=this._sel;if(!t||!this.isConnected||!this.tx)return;if(e===`focus`)this.focus();else if(!this.hasFocus())return;let n=document.getSelection();if(n){if(this.whole)n.setBaseAndExtent(this.tx,0,this.tx,this.tx.childNodes.length);else{let e=this.domPoint(t.anchor),r=this.domPoint(t.focus);if(!e||!r)return;let i=dx(this),a=i.scrollTop;n.setBaseAndExtent(e[0],e[1],r[0],r[1]),f9()?this.keepCaretVisible(n):i.scrollTop!==a&&(i.scrollTop=a)}this.syncBubble()}};p9?requestAnimationFrame(t):t()}keepCaretVisible(e){e.rangeCount&&!t5()&&e5(this,{middle:d9})}emit(e,t,n,r=`keep`,i=!0){if(!e.length)return;let a=this._sel;i&&!this.blocks.length&&(e=[{op:`splice`,at:0,n:0,blocks:[r9]},...e]);let o=a4(this.blocks,e,t);o.ops.length&&(e=o.ops,t=o.sel,this.held=o.held,this._sel=t,this.whole=!1,r&&(this.pendingSel=r),this.dispatchEvent(new CustomEvent(`text-ops`,{detail:{ops:e,sel:t,before:a,...n?{kind:n}:{}},bubbles:!0})))}current(){let e=this.model;return this._sel?_v(e,this._sel):this.readSel()??q(e.length-1,J(e[e.length-1]))}span(){return this.whole?uy(this.model):this.current()}ownEvent(e){let t=e.target;return!!t?.closest?.(`.tx-card`)&&(t.matches?.(`input, textarea, select, button, a, [contenteditable="true"]`)||!!t.closest?.(`input, textarea, select, button, a, .tx-card [contenteditable="true"]`))}onBeforeInput=e=>{if(this.ownEvent(e)||this.composing||e.isComposing||/Composition/.test(e.inputType))return;e.preventDefault();let t=this.model,n=this.whole?void 0:e.getTargetRanges?.()[0],r=this.span(),i=e.inputType,a=e=>this.dispatchEvent(new CustomEvent(`text-exit`,{detail:{dir:e},bubbles:!0})),o=(e,t=!1)=>e===`exit`?a(`back`):e?this.emit(e.ops,e.sel,`type`):t&&this.shape===`line`&&G(r)?a(`forward`):void 0;if(i===`insertParagraph`&&this.completeOpen())return this.pickCompletion();switch(i){case`insertText`:return this.armed=!0,this.typed(e.data??``,r);case`insertReplacementText`:return this.typed(e.data??e.dataTransfer?.getData(`text/plain`)??``,(n&&this.rangeSel(n))??r,!1);case`insertParagraph`:return this.enter(r);case`insertLineBreak`:{let[e]=K(r);return this.shape!==`line`&&[`p`,`li`,`quote`].includes(t[e.block].k)?this.put(r,[{t:`
`}]):this.enter(r,!0)}case`deleteContentBackward`:return o(hy(t,r,this.shape));case`deleteContentForward`:return o(gy(t,r),!0);case`insertFromPaste`:case`insertFromDrop`:{let t=e.dataTransfer;t&&this.paste({text:t.getData(`text/plain`),html:t.getData(`text/html`)},i===`insertFromDrop`&&n&&this.rangeSel(n)||r);return}case`historyUndo`:case`historyRedo`:this.dispatchEvent(new CustomEvent(i===`historyUndo`?`docundo`:`docredo`,{bubbles:!0,cancelable:!0}));return}if(m9.has(i)){let e=(n&&this.rangeSel(n))??r;return G(e)?/Forward/.test(i)?o(gy(t,r),!0):o(hy(t,r,this.shape)):o(ly(t,e))}h9[i]&&this.exec(h9[i])};typed(e,t,n=!0){let r=this.model,i=e===`:`?this.trigger(t):null,a=i&&d5(i.query,this.iconsHere);if(i&&a){let e=X(r,t,[{t:`:`,...this.fmt}]);this.emit(e.ops,e.sel,`type`);let n=X(ol({head:{},blocks:r},e.ops).blocks,{anchor:{block:i.block,offset:i.start},focus:{block:i.block,offset:i.end+1}},[this.completed(a)]);return this.emit(n.ops,n.sel,void 0,`keep`,!1)}if(e===` `){let e=h2(r,t,this.shape);if(e){let n=X(r,t,[{t:` `,...this.fmt}]);return this.emit(n.ops,n.sel,`type`),this.emit(e.ops,e.sel,void 0,`keep`,!1)}let[n]=K(t),i=G(t)&&this.fmt.href?this.linkSpan(n):null;if(i&&n.offset===i.sel.focus.offset)return this.put(t,[{t:` `}])}let o=e;if(e===`"`||e===`'`){let[n]=K(t),i=r[n.block];o=m2(e,H(i)?oy(i.runs,n.offset-1):``)}let s=o4(r,t,[{t:o,...n?this.fmt:{}}],n?this.held:null);this.emit(s.ops,s.sel,`type`)}put(e,t){let n=X(this.model,e,t);this.emit(n.ops,n.sel,`type`)}enter(e,t=!1){if(this.shape===`line`)return void this.dispatchEvent(new CustomEvent(`text-enter`,{detail:{shift:t},bubbles:!0}));let n=my(this.model,e);this.emit(n.ops,n.sel)}paste(e,t){let n=_3(e,this.shape,!1);if(!n)return;this.marksOnly&&`runs`in n&&(n={runs:n.runs.filter(e=>e.fn===void 0).map(({href:e,...t})=>t)});let r=`runs`in n?X(this.model,t,n.runs):fy(this.model,t,n.blocks);this.emit(r.ops,r.sel)}onKeyDown=e=>{if(this.ownEvent(e)||e.isComposing||this.composing)return;if(this.locked)return void(e.key===`Escape`?this.escape(e):g6(e,m8,this));let t=e.target.closest?.(`.fn`);if(t&&(e.key===`Enter`||e.key===` `))return e.preventDefault(),this.askNote(t);if(e.key===`Escape`)return this.escape(e);if(this.shape===`line`&&(e.key===`Backspace`||e.key===`Delete`)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){let t=this.current(),n=G(t)?t.anchor:null,r=n&&e.key===`Backspace`&&n.block===0&&n.offset===0?`back`:n&&e.key===`Delete`&&n.block===this.model.length-1&&n.offset>=J(this.model[n.block])?`forward`:null;if(r){e.preventDefault(),this.dispatchEvent(new CustomEvent(`text-exit`,{detail:{dir:r},bubbles:!0}));return}}g6(e,p8,this)||g6(e,m8,this)};moveItem(e){let t=f2(this.model,this.current(),e);return t&&this.emit(t.ops,t.sel,void 0,`focus`),!!t}shiftItem(e){let t=this.model,n=this.current(),r=t[K(n)[0].block].k===`li`?u2(t,n,e):null;return r&&this.emit(r.ops,r.sel,void 0,`focus`),!!r}openChange(){let e=this._sel?.focus,t=e&&this.ghosts?eS(this.ghosts(e.block),e.offset):null;if(!e||!t)return!1;let n=[...this.blockEls()[e.block]?.querySelectorAll(`[data-ghost]`)??[]].find(e=>e.dataset.ghost===t.id)??null;return this.dispatchEvent(new CustomEvent(`text-ghost`,{detail:{id:t.id,block:e.block,el:n},bubbles:!0})),!0}tick(e){let t=this.current();return this.toggleDone(K(t)[0].block,t)?(e?.stopPropagation(),!0):!1}selectAllKey(){if(this.shape===`doc`)return this.selectAll(),!0;let e=this.model,[t,n]=K(this.current());return t.offset===0&&n.offset>=J(e[e.length-1])&&t.block===0&&n.block===e.length-1&&(this.dispatchEvent(new CustomEvent(`text-selectall`,{bubbles:!0})),!0)}copyOut(e){let t=this.whole?uy(this.model):this._sel&&_v(this.model,this._sel);if(t&&!G(t)&&(e3(_4(this.model,t)),e)){let e=ly(this.model,t);this.emit(e.ops,e.sel,void 0,`focus`)}}async pasteIn(){let e=this.span(),t=await t3();if(t)this.paste(t,e);else{let e=this.bubble;e&&(e.hint=z(`editor-this-browser-lets-page-paste`))}}listable(){return!!this._sel&&this.wholeBlocks(this._sel)}selectAll(){let e=this.model;this._sel=_v(e,uy(e)),this.whole=!0,this.held=null,this.fmt=ay(e,this._sel),this.pendingSel=`focus`,this.hasUpdated&&!this.isUpdatePending&&this.flushSel(),this.dispatchEvent(new CustomEvent(`text-select`,{detail:this._sel,bubbles:!0}))}escape(e){if(this.closePops()){e.preventDefault(),e.stopPropagation();return}let t=this._sel;t&&!G(t)?(e.preventDefault(),e.stopPropagation(),this.sel={anchor:t.focus,focus:t.focus},this.bubble?.hide()):this.dispatchEvent(new CustomEvent(`text-escape`,{bubbles:!0,cancelable:!0}))}toggleDone(e,t){let n=this.model[e];return n?.k!==`li`||n.done===void 0?!1:(this.emit([{op:`splice`,at:e,n:1,blocks:[{...n,done:!n.done}]}],t??q(e,0),void 0,t?`keep`:null),!0)}onClick=e=>{if(this.ownEvent(e))return;let t=e.target,n=t.closest?.(`.fn`);if(n&&this.tx.contains(n))return this.askNote(n);let r=t.closest?.(`.tx-card`);if(r&&this.tx.contains(r)){let e=this.blockEls().indexOf(r);this.dispatchEvent(new CustomEvent(`text-embed`,{detail:{block:e},bubbles:!0}));return}let i=t.closest?.(`li[data-done]`);if(i&&this.tx.contains(i)&&e.clientX<i.getBoundingClientRect().left+parseFloat(getComputedStyle(i).paddingLeft)){let t=this.blockEls().indexOf(i),n=this.model[t];if(n?.k!==`li`||n.done===void 0)return;e.preventDefault(),this.emit([{op:`splice`,at:t,n:1,blocks:[{...n,done:!n.done}]}],this._sel??q(t,0),void 0,null)}};onCopy=e=>{if(this.ownEvent(e))return;let t=this.whole?uy(this.model):this.readSel()??this._sel;if(!t||G(t)||!e.clipboardData)return;e.preventDefault();let{text:n,html:r}=_4(this.model,t);if(e.clipboardData.setData(`text/plain`,n),e.clipboardData.setData(`text/html`,r),e.type===`cut`){let e=ly(this.model,t);this.emit(e.ops,e.sel)}};onPaste=e=>{if(this.ownEvent(e))return;e.preventDefault();let t=e.clipboardData;t&&this.paste({text:t.getData(`text/plain`),html:t.getData(`text/html`)},this.span())};onFocusOut=e=>{let t=e.relatedTarget;t&&this.completePop?.contains(t)||this.endComplete(),t&&this.bubble?.contains(t)||this.bubble?.hide()};onCompositionStart=()=>{this.composing=!0,this.composeHeld=this.heldAt(this._sel)?this.held:null,this.composingEl=this.blockElOf(document.getSelection()?.anchorNode??null),this.closePops()};onCompositionEnd=()=>{this.composing=!1;let e=this.composingEl??this.blockElOf(document.getSelection()?.anchorNode??null);if(this.composingEl=null,!e)return;let t=this.blockEls().indexOf(e),n=this.model[t];if(t<0||!n||!H(n))return;let r=tS(e),i=g2(t,n.runs,r),a=this.readSel(this.model.map((e,i)=>i===t?{...n,runs:r}:e))??q(t,N(r)),o=this.composeHeld;if(this.composeHeld=null,i?.op===`text`&&o?.block===t&&i.from===o.to&&i.to===o.to){let e=i.runs.map(e=>D(e)?e:{...e,...this.fmt});i=o4(this.model,q(t,o.to),e,o).ops[0]??i}this.fresh=t,this.armed=!!i,i?this.emit([i],a,`type`):(this._sel=a,this.pendingSel&&!this.isUpdatePending&&this.flushSel())};linkSpan(e){let t=this.model[e.block];if(!H(t))return null;let n=(e.offset>0?Y(t.runs,e.offset-1):null)??Y(t.runs,e.offset);return n?.run.href?{sel:{anchor:{block:e.block,offset:n.start},focus:{block:e.block,offset:n.start+n.run.t.length}},href:n.run.href}:null}exec(e,t){let n=this.model,r=this.current(),i=e=>e&&this.emit(e.ops,e.sel,void 0,`focus`);switch(e){case`b`:case`i`:case`u`:case`s`:case`h`:case`c`:if(G(r)){let t={...this.fmt};t[e]?delete t[e]:t[e]=!0,this.fmt=t,this.focus(),this.dispatchEvent(new CustomEvent(`text-select`,{detail:r,bubbles:!0}));return}return i(t2(n,r,e));case`link`:{let e=G(r)?this.linkSpan(r.anchor):null;return t===void 0?void(this.bubble?.hide(),this.linkPop.ask(this.selRect(e?.sel??r),e?.href??``)):t?e?i(n2(n,e.sel,`href`,t)):G(r)?i(X(n,r,[{t,href:t}])):i(n2(n,r,`href`,t)):i(n2(n,e?.sel??r,`href`,``))}case`unlink`:return i(n2(n,(G(r)?this.linkSpan(r.anchor):null)?.sel??r,`href`,``));case`fn`:{if(!this.notes||this.marksOnly)return;let[,e]=K(r),t=X(n,{anchor:e,focus:e},[{t:``,fn:``}]),i=n[e.block],a=H(i)?i.runs.slice(0,Y(i.runs,e.offset)?.index??i.runs.length).filter(e=>e.fn!==void 0).length:0;this.bubble?.hide(),this.emit(t.ops,t.sel,void 0,null),this.dispatchEvent(new CustomEvent(`text-note`,{detail:{block:e.block,nth:a},bubbles:!0}));return}case`icon`:return t?i(X(n,r,[iv(t)?{t:``,ic:t}:{t,...this.fmt}])):void 0;case`date`:return i(X(n,r,[{t:tx(/* @__PURE__ */ new Date,{dateStyle:`long`}),...this.fmt}]));case`title`:case`h1`:case`h2`:case`p`:case`quote`:case`ul`:case`ol`:return i(i2(n,r,e));case`indent`:case`outdent`:{let t=s2(n,r);return this.shape===`doc`&&t===(e===`indent`?`p`:`quote`)?i(i2(n,r,e===`indent`?`quote`:`p`)):i(u2(n,r,e===`indent`?1:-1))}case`left`:case`center`:case`right`:case`justify`:return i(c2(n,r,e))}}askNote(e){let t=this.blockElOf(e);if(!t)return;let n=this.blockEls().indexOf(t),r=[...t.querySelectorAll(`.fn`)].indexOf(e);this.linkPop.hide(),this.bubble?.hide(),this.dispatchEvent(new CustomEvent(`text-note`,{detail:{block:n,nth:r},bubbles:!0}))}closePops(){let e=!!this.linkPop?.shown;return this.endComplete(),this.linkPop?.hide(),this.bubble?.hide(),e}wholeBlocks(e){let t=this.model,[n,r]=K(e);if(n.offset!==0||r.offset<J(t[r.block]))return!1;for(let e=n.block;e<=r.block;e++)if(![`p`,`li`,`h`].includes(t[e].k)||!H(t[e]))return!1;return!0}syncBubble(){this.syncComplete();let e=this.bubble;if(!e)return;let t=this._sel&&_v(this.model,this._sel),n=document.activeElement,r=this.hasFocus()||!!n&&e.contains(n),i=!this.writing&&!this.pendingSel?document.getSelection():null,a=e=>!!(e&&(e instanceof Element?e:e.parentElement)?.closest(`.tx-card`));if(this.noBubble||this.composing||!t||G(t)||!r||this.linkPop?.shown||a(i?.anchorNode)||a(i?.focusNode))return e.hide();let o=ob(this.locked?[f8]:p8,this);if(!o.length)return e.hide();e.items=o,e.reads=this.locked,e.show(()=>this._sel&&!G(this._sel)&&this.isConnected?this.selRect(this._sel):null)}selRect(e){let t=this.domPoint(e.anchor),n=this.domPoint(e.focus),r=document.createRange();if(t&&n){let[t,n]=K(e),i=this.domPoint(t),a=this.domPoint(n);r.setStart(i[0],i[1]),r.setEnd(a[0],a[1]);let o=r.getBoundingClientRect();if(o.height||o.width)return o}return this.tx.getBoundingClientRect()}showLink(){let e=this._sel,t=e&&G(e)?this.linkSpan(e.anchor):null;if(!t)return void this.linkPop.hide();this.linkPop.editing||this.linkPop.show(this.selRect(t.sel),t.href)}onLinkSet=e=>{e.stopPropagation(),this.exec(`link`,e.detail),this.hasFocus()||this.onLinkCancel(e)};onLinkRemove=e=>{e.stopPropagation(),this.exec(`unlink`)};onLinkCancel=e=>{e.stopPropagation(),this._sel?this.sel=this._sel:this.focus()};get iconsHere(){return!this.marksOnly&&!this.noBubble}trigger(e){if(!e||!G(e))return null;let{block:t,offset:n}=e.focus,r=this.model[t];if(!r||!H(r))return null;let i=r.runs.map(e=>D(e)?`￼`:e.t).join(``).slice(0,n),a=/(?:^|\s):([A-Za-z0-9][A-Za-z0-9_-]*)$/.exec(i);if(a)return{block:t,start:n-a[1].length-1,end:n,query:a[1].toLowerCase(),sigil:`:`};let o=this.mentions.length?/(?:^|[\s(“"'])@([\p{L}\p{N}.'’-]*)$/u.exec(i):null;return o?{block:t,start:n-o[1].length-1,end:n,query:o[1].toLowerCase(),sigil:`@`}:null}completeOpen(){return!!this.completing&&!!this.completePop?.shown}syncComplete(){if(this.pendingSel||this.composing)return;let e=this.hasFocus()?this.trigger(this._sel):null,t=t=>!!t&&!!e&&t.block===e.block&&t.start===e.start,n=this.armed;if(this.armed=!1,e||(this.dismissed=null),!e||t(this.dismissed)||!t(this.completing)&&!n)return this.endComplete();this.completing||l5().then(()=>this.completing&&this.showCompletions()),this.completing=e,this.showCompletions()}showCompletions(){let e=this.completePop,t=this.completing;if(!e||!t)return;let n=t.sigil===`@`?this.mentions.filter(e=>!t.query||`${e.name} ${e.detail??``}`.toLowerCase().split(/[\s@.]+/).some(e=>e.startsWith(t.query))).map(e=>({kind:`mention`,value:e.name,name:e.name,...e.detail?{detail:e.detail}:{}})):u5(t.query,this.iconsHere);if(!n.length)return this.ariaComplete(!1);e.show(this.selRect({anchor:{block:t.block,offset:t.start},focus:{block:t.block,offset:t.end}}),n).then(()=>this.ariaComplete(this.completeOpen()))}ariaComplete(e){let t=this.tx,n=this.completePop;if(t){if(e&&n){if(!n.shown)return;window.addEventListener(`keydown`,this.onCompleteKey,!0),t.setAttribute(`aria-autocomplete`,`list`),t.setAttribute(`aria-controls`,n.uid),t.setAttribute(`aria-activedescendant`,n.activeId)}else{n?.hide(),window.removeEventListener(`keydown`,this.onCompleteKey,!0);for(let e of[`aria-autocomplete`,`aria-controls`,`aria-activedescendant`])t.removeAttribute(e)}}}endComplete(){this.completing=null,this.ariaComplete(!1)}onCompleteKey=e=>{let t=this.completePop;if(!(!t||!this.completeOpen()||e.isComposing||this.composing||e.altKey||e.metaKey||e.ctrlKey)&&e.target instanceof Node&&this.tx?.contains(e.target)){if(e.key===`ArrowDown`||e.key===`ArrowUp`)t.move(e.key===`ArrowDown`?1:-1),this.tx.setAttribute(`aria-activedescendant`,t.activeId);else if((e.key===`Enter`||e.key===`Tab`)&&!e.shiftKey)this.pickCompletion();else if(e.key===`Escape`)this.dismissed=this.completing,this.endComplete();else return;e.preventDefault(),e.stopPropagation()}};completed(e){return e.kind===`icon`?{t:``,ic:e.value}:{t:e.value,...this.fmt}}pickCompletion(e=this.completePop?.current){let t=this.completing;if(this.endComplete(),!t||!e)return;let n=X(this.model,{anchor:{block:t.block,offset:t.start},focus:{block:t.block,offset:t.end}},[this.completed(e)]);this.emit(n.ops,n.sel,void 0,`focus`)}onCompletePick=e=>{e.stopPropagation(),this.pickCompletion(e.detail)};onCompleteCancel=e=>{e.stopPropagation(),this.dismissed=this.completing,this.endComplete()};willUpdate(e){e.has(`blocks`)&&(c9(e.get(`blocks`),this.blocks,this.fresh),this.fresh=-1)}updated(e){this.flushSel(),e.has(`blocks`)&&this._sel&&this.hasUpdated&&e.get(`blocks`)!==void 0&&(this.fmt=this.heldAt(this._sel)??ay(this.model,this._sel),this.dispatchEvent(new CustomEvent(`text-select`,{detail:this._sel,bubbles:!0}))),this.syncBubble()}words(e){let t=[];return e.split(`
`).forEach((e,n)=>{n&&t.push(b`<br data-nl />`),e&&t.push(e)}),t}renderRuns(e,t,n=[]){if(n.length)return this.withGhosts(e,t,n);if(!e.length)return[b`<br />`];let r=e.map(e=>this.renderRun(e,t)),i=e[e.length-1];return!D(i)&&i.t.endsWith(`
`)&&r.push(b`<br />`),r}renderRun(e,t){if(e.ic){let t=av(e.ic);return!t&&!tv()&&nv(),b`<span class="ic ${t?``:`ic-name`}" data-icon=${e.ic} data-atomic contenteditable="false" role="img" aria-label=${e.ic}>${t?V(t,16):e.ic}</span>`}if(e.fn!==void 0){let n=t();return b`<sup class="fn" data-fn=${e.fn} data-atomic contenteditable="false" tabindex="0" role="button" aria-label=${z(`common-footnote-n`,{n})}>${n}</sup>`}let n=this.words(e.t);return e.c&&(n=b`<code>${n}</code>`),e.h&&(n=b`<mark>${n}</mark>`),e.s&&(n=b`<s>${n}</s>`),e.u&&(n=b`<u>${n}</u>`),e.i&&(n=b`<i>${n}</i>`),e.b&&(n=b`<b>${n}</b>`),e.href&&(n=b`<a href=${e.href} rel="noopener">${n}</a>`),n}ghost(e){let t=e.parts?e.parts.map(e=>b`<span class=${e.cls??S} data-ghost=${e.id??S} title=${e.title??S} style=${e.style??S}>${e.text}</span>`):e.text;return e.block?b`<span class="tx-ghost tx-ghost-block ${e.cls??``}" data-said contenteditable="false" data-ghost=${e.id??S} title=${e.title??S} style=${e.style??S}>${t}</span>`:e.tag===`span`?b`<span class="tx-ghost ${e.cls??``}" data-said contenteditable="false" data-ghost=${e.id??S} title=${e.title??S} style=${e.style??S}>${t}</span>`:b`<del class="tx-ghost ${e.cls??``}" data-said contenteditable="false" data-ghost=${e.id??S} title=${e.title??S} style=${e.style??S}>${t}</del>`}withGhosts(e,t,n){let r=n.filter(e=>!(e.block&&e.after)).map((e,t)=>[e,t]).sort(([e,t],[n,r])=>e.offset-n.offset||Number(!!n.block)-Number(!!e.block)||(e.order??t)-(n.order??r)).map(([e])=>e),i=[],a=0,o=0,s=e=>{for(;a<r.length&&r[a].offset<=e;)i.push(this.ghost(r[a++]))};for(let n of e){if(D(n)){s(o),i.push(this.renderRun(n,t)),o+=1;continue}let e=n.t,c=o;for(;a<r.length&&r[a].offset<c+e.length;){let o=Math.max(0,r[a].offset-c);o&&i.push(this.renderRun({...n,t:e.slice(0,o)},t)),e=e.slice(o),c+=o,s(c)}e&&i.push(this.renderRun({...n,t:e},t)),o=c+e.length}s(1/0);let c=e.at(-1);(!c||!D(c)&&c.t.endsWith(`
`))&&i.push(b`<br />`);for(let e of n)e.block&&e.after&&i.push(this.ghost(e));return i}renderCard(e,t){let n=this.card?.(e,t),r=this.ghosts?.(t)??[];if(n&&r.length)return b`<div class="tx-card tx-card-own" data-k=${e.k} contenteditable="false" tabindex="0">${r.map(e=>this.ghost(e))}${n}</div>`;if(n)return b`<div class="tx-card tx-card-own" data-k=${e.k} contenteditable="false" tabindex="0">${n}</div>`;switch(e.k){case`hr`:return b`<div class="tx-card" data-k="hr" contenteditable="false" tabindex="0" role="separator"><hr /></div>`;case`table`:return b`<div class="tx-card" data-k="table" contenteditable="false" tabindex="0" role="group" aria-label=${z(`common-table`)}><span class="tx-card-kind">${z(`common-table`)}</span><span class="tx-card-gist">${e.cols.map(e=>e.name).join(` · `)} — ${z(`editor-n-rows`,{n:e.rows.length})}</span></div>`;case`fence`:{let t=e.lang?ml.appOf(e.lang):void 0,n=t?z(`common-noun`,{noun:t.noun}):e.lang?z(`common-app-document`,{app:e.lang}):z(`editor-code`),r=e.lang===`locked`?``:e.body.split(`
`).find(e=>e.trim()&&!/^---/.test(e))??``;return b`<div class="tx-card" data-k="fence" contenteditable="false" tabindex="0" role="group" aria-label=${n}><span class="tx-card-kind">${n}</span><span class="tx-card-gist">${r.slice(0,80)}</span></div>`}case`edge`:return b`<div class="tx-card" data-k="edge" contenteditable="false" tabindex="0" role="group" aria-label=${z(`editor-connection`)}><span class="tx-card-gist">${e.from} ${e.dir} ${e.to}${e.label?`: ${e.label}`:``}</span></div>`;default:return b`<div class="tx-card" contenteditable="false"></div>`}}renderBlock(e,t,n,r,i){if(!H(e))return this.renderCard(e,t);let a=(e.a?.cls??[]).filter(e=>e===`center`||e===`right`||e===`justify`||e===`title`).join(` `),o=this.renderRuns(e.runs,r,this.ghosts?.(t)??[]);switch(e.k){case`h`:return e.level===1?sr(e,`title`)?b`<h1 class="title ${a}">${o}</h1>`:b`<h1 class=${a}>${o}</h1>`:e.level===2?b`<h2 class=${a}>${o}</h2>`:e.level===3?b`<h3 class=${a}>${o}</h3>`:b`<h4 class=${a} data-level=${e.level}>${o}</h4>`;case`li`:return b`<li
          role=${i?`listitem`:`none`}
          aria-level=${i?e.depth+1:S}
          aria-posinset=${i?.pos??S}
          aria-setsize=${i?.size??S}
          class=${a}
          style=${`--d:${e.depth}`}
          data-n=${n??S}
          data-done=${e.done===void 0?S:String(e.done)}
        >${e.done===void 0||!i?S:b`<span class="sr-only" data-said contenteditable="false">${e.done?z(`editor-done-lowercase`):z(`editor-not-done`)} </span>`}${o}</li>`;case`quote`:return b`<blockquote class=${a}>${o}</blockquote>`;default:return b`<p class=${a}>${o}</p>`}}render(){let e=this.model,t=dl(),n=this.noteStart,r=()=>++n,i=e.length===1&&H(e[0])&&!e[0].runs.length,a=this.locked,o=this.shape===`line`?[]:nS(e),s=e.map((e,n)=>this.renderBlock(e,n,t(e),r,o[n])),c=[];return e.forEach((e,t)=>o[t]&&o[t-1]?c[c.length-1].push(t):c.push([t])),b`<div
        class="tx ${i?`blank`:``}"
        contenteditable=${a?`false`:`true`}
        tabindex=${a?`0`:S}
        aria-readonly=${a?`true`:S}
        role="textbox"
        aria-multiline=${this.shape===`line`?`false`:`true`}
        aria-label=${this.label||S}
        data-placeholder=${this.placeholder||S}
        aria-placeholder=${this.placeholder||S}
        spellcheck="true"
        autocapitalize="sentences"
        enterkeyhint=${this.shape===`line`?`done`:`enter`}
        @beforeinput=${this.onBeforeInput}
        @keydown=${this.onKeyDown}
        @focusout=${this.onFocusOut}
        @click=${this.onClick}
        @compositionstart=${this.onCompositionStart}
        @compositionend=${this.onCompositionEnd}
        @copy=${this.onCopy}
        @cut=${this.onCopy}
        @paste=${this.onPaste}
      >${ir(c,t=>o[t[0]]?`list${s9(e[t[0]],t[0])}`:s9(e[t[0]],t[0]),t=>o[t[0]]?b`<div class=${g9} role="list">${ir(t,t=>s9(e[t],t),e=>s[e])}</div>`:s[t[0]])}</div>
      <to-link-pop @link-set=${this.onLinkSet} @link-remove=${this.onLinkRemove} @link-cancel=${this.onLinkCancel}></to-link-pop>
      <to-complete @complete-pick=${this.onCompletePick} @complete-cancel=${this.onCompleteCancel}></to-complete>
      <to-context class="tx-bubble" .label=${z(`common-format`)}></to-context>`}};return customElements.get(`to-text`)||customElements.define(`to-text`,rS),e.History=class{now;within;past=[];future=[];constructor(e=Date.now,t=700){this.now=e,this.within=t}get canUndo(){return this.past.length>0}get canRedo(){return this.future.length>0}get length(){return this.past.length}clear(){this.past=[],this.future=[]}record(e,t,n,r,i){if(!t.length)return;this.future=[];let a=cl(e,t),o=this.now(),s=this.past[this.past.length-1];i&&s?.key===i&&o-s.time<=this.within?(s.ops=[...s.ops,...t],s.inverse=[...a,...s.inverse],s.after=r,s.time=o):this.past.push({ops:t,inverse:a,before:n,after:r,key:i,time:o})}undo(){let e=this.past.pop();return e?(this.future.push(e),delete e.key,{ops:e.inverse,sel:e.before}):null}redo(){let e=this.future.pop();return e?(this.past.push(e),{ops:e.ops,sel:e.after}):null}},e.ToText=rS,e.applyAll=ol,e.parse=na,e.write=pa,e})({});