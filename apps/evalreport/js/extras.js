(function(E){'use strict';
const URL_OFFICIAL='https://www.ebenimeli.org/apps/evalreport';
E.officialURL=URL_OFFICIAL;
const $=s=>document.querySelector(s);
// Markdown is public content. Parse without raw HTML or remote images; only
// allowlisted markup is rebuilt into real DOM nodes, never attached as raw HTML.
E.renderMarkdown=function(target,source){
  const renderer=new marked.Renderer();
  renderer.html=()=>'';
  renderer.image=(_href,_title,text)=>String(text||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const template=document.createElement('template');
  template.innerHTML=marked.parse(String(source).slice(0,200000),{renderer,gfm:true,headerIds:false,mangle:false});
  const allowed=new Set('H1 H2 H3 H4 H5 H6 P STRONG B EM I UL OL LI A TABLE THEAD TBODY TR TH TD BLOCKQUOTE HR PRE CODE BR DEL S'.split(' '));
  function copy(node,parent){
    if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return}
    if(node.nodeType!==1||!allowed.has(node.tagName))return;
    const el=document.createElement(node.tagName.toLowerCase());
    if(node.tagName==='A'){
      const href=node.getAttribute('href')||'';
      try{const u=new URL(href,E.officialURL+'/');if(['http:','https:'].includes(u.protocol)&&href.trim()){el.href=u.href;el.target='_blank';el.rel='noopener noreferrer';el.referrerPolicy='no-referrer'}}catch{}
    }
    if(node.tagName==='OL'&&/^\d+$/.test(node.getAttribute('start')||''))el.start=Number(node.getAttribute('start'));
    for(const child of node.childNodes)copy(child,el);
    parent.append(el);
  }
  const fragment=document.createDocumentFragment();for(const child of template.content.childNodes)copy(child,fragment);
  target.replaceChildren(fragment);
};
E.loadAbout=async function(target){
  let fallback='';try{fallback=JSON.parse($('#about-source').textContent)}catch{}
  function show(text){if(!target.isConnected)return;try{if(!text)throw Error('Sin contenido');E.renderMarkdown(target,text)}catch{target.textContent='No se ha podido cargar la información de EvalReport.'}}
  show(fallback);
  if(!['http:','https:'].includes(location.protocol)||document.documentElement.hasAttribute('data-standalone'))return;
  try{const response=await fetch('about.md',{cache:'no-cache',credentials:'same-origin',redirect:'error'});if(response.ok){const text=await response.text();if(text.trim()&&!/^\s*<!doctype html/i.test(text))show(text)}}catch{}
};
// A single floating image outside the scrolling panel prevents clipping and reflow.
let photoLayer=null, origin=null, mode=null, closeTimer=0, frame=0;
function positionPhoto(){
  if(!origin?.isConnected||!photoLayer)return E.closePhotoZoom();
  const rect=origin.getBoundingClientRect(),img=origin.querySelector('img');
  const vv=window.visualViewport,w=vv?.width||window.innerWidth,h=vv?.height||window.innerHeight,ox=vv?.offsetLeft||0,oy=vv?.offsetTop||0,pad=8;
  if(rect.bottom<=oy||rect.top>=oy+h||rect.right<=ox||rect.left>=ox+w)return E.closePhotoZoom();
  const ratio=img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:rect.width/rect.height;
  const tw=Math.min(rect.width,rect.height*ratio),th=tw/ratio;
  const scale=Math.min(2.5,(w-2*pad)/tw,(h-2*pad)/th);
  const width=tw*scale,height=th*scale;
  const x=Math.max(ox+pad,Math.min(rect.left+(rect.width-tw)/2,ox+w-width-pad));
  const y=Math.max(oy+pad,Math.min(rect.top+(rect.height-th)/2,oy+h-height-pad));
  Object.assign(photoLayer.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
}
function schedulePosition(){if(!photoLayer||frame)return;frame=requestAnimationFrame(()=>{frame=0;positionPhoto()})}
function cancelClose(){clearTimeout(closeTimer)}
function scheduleClose(){cancelClose();closeTimer=setTimeout(()=>{if(mode==='hover'&&!origin?.matches(':hover')&&!photoLayer?.matches(':hover'))E.closePhotoZoom()},90)}
E.closePhotoZoom=function(){cancelClose();if(frame)cancelAnimationFrame(frame);frame=0;if(origin)origin.setAttribute('aria-expanded','false');photoLayer?.remove();photoLayer=null;origin=null;mode=null};
function openPhoto(button,kind){
  if(origin===button&&photoLayer){cancelClose();if(kind!=='hover')mode=kind;return}
  E.closePhotoZoom();const source=button.querySelector('img');if(!source)return;
  origin=button;mode=kind;button.setAttribute('aria-expanded','true');
  photoLayer=document.createElement('div');photoLayer.className='photo-preview';photoLayer.setAttribute('aria-hidden','true');
  const img=document.createElement('img');img.src=source.src;img.alt='';photoLayer.append(img);
  const fullscreen=document.fullscreenElement||document.webkitFullscreenElement;
  (fullscreen||document.body).append(photoLayer);photoLayer.addEventListener('pointerenter',cancelClose);photoLayer.addEventListener('pointerleave',scheduleClose);
  photoLayer.addEventListener('click',()=>E.closePhotoZoom());img.addEventListener('load',schedulePosition,{once:true});
  positionPhoto();
}
E.bindPhotoZoom=function(main){
  const button=main.querySelector('.photo-zoom-trigger');if(!button)return;
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'||e.pointerType==='pen')openPhoto(button,'hover')});
  button.addEventListener('pointerleave',scheduleClose);
  button.addEventListener('click',()=>{if(origin===button&&photoLayer){E.closePhotoZoom();return}openPhoto(button,'pinned')});
  button.addEventListener('blur',()=>{if(mode==='pinned')E.closePhotoZoom()});
};
window.addEventListener('scroll',schedulePosition,true);window.addEventListener('resize',schedulePosition);
window.visualViewport?.addEventListener('resize',schedulePosition);window.visualViewport?.addEventListener('scroll',schedulePosition);
document.addEventListener('fullscreenchange',()=>E.closePhotoZoom());document.addEventListener('webkitfullscreenchange',()=>E.closePhotoZoom());
document.addEventListener('pointerdown',e=>{if(photoLayer&&!photoLayer.contains(e.target)&&!origin?.contains(e.target))E.closePhotoZoom()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&photoLayer){E.closePhotoZoom();e.preventDefault();e.stopImmediatePropagation()}},true);
// Recommendation: native modal, explicit focus restoration and verified clipboard result.
E.recommend=function(trigger){
  const d=$('#recommend-dialog');if(d.open)return;E.closePhotoZoom();
  const input=$('#recommend-url'),button=$('#recommend-copy'),status=$('#recommend-status');input.value=URL_OFFICIAL;
  let timer=0,closed=false;
  const copyIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  const reset=()=>{button.innerHTML=copyIcon+'Copiar enlace';status.textContent=''};reset();
  button.onclick=async()=>{
    clearTimeout(timer);let ok=false;
    try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(URL_OFFICIAL);ok=true}}catch{}
    if(closed)return;
    if(!ok){input.focus();input.select();try{ok=document.execCommand('copy')}catch{}}
    if(ok){button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>¡Enlace copiado!';status.textContent='Enlace copiado al portapapeles.';timer=setTimeout(reset,2000)}
    else{status.textContent='Enlace seleccionado. Pulsa Ctrl+C (Windows) o ⌘C (Mac) para copiarlo.'}
  };
  $('#recommend-close').onclick=()=>d.close();
  d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}};
  d.addEventListener('close',()=>{closed=true;clearTimeout(timer);trigger?.focus({preventScroll:true})},{once:true});
  d.showModal();button.focus({preventScroll:true});
};
})(ER);
