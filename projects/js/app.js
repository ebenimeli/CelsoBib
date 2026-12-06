'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const ui = {filters:$('filters'), carousel:$('carousel'), stage:$('stage'), prev:$('previous'), next:$('next'), indicator:$('indicator'), message:$('message'), announcement:$('announcement')};
  const defaults = {privateAccessKey:'', defaultCategory:'all', openLinksInNewTab:true, infiniteCarousel:true, showPositionIndicator:true, showCategoryFilter:true, theme:'auto', categoryLabels:{}, carousel:{visibleItems:5,centralItemScale:1,adjacentItemScale:.85,outerItemScale:.7,animationDuration:350}};
  let config, all = [], eligible = [], visible = [], categories = [], cards = [], current = 0, category = 'all';
  let lastOffsets = new Map(), resizeFrame = 0, wheelTotal = 0, wheelTime = 0, wheelLock = 0, gesture = null, suppressClickUntil = 0;
  const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
  const numeric = (value, fallback, min, max) => typeof value === 'number' && Number.isFinite(value) ? clamp(value,min,max) : fallback;
  const mod = (n,m) => ((n%m)+m)%m;
  const make = (tag, cls, text) => {const e=document.createElement(tag); if(cls)e.className=cls; if(text!==undefined)e.textContent=text; return e;};
  async function loadJSON(path) {
    const response = await fetch(path, {cache:'no-cache'});
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
  }
  function readConfig(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Configuración general no válida.');
    const c = {...defaults,...raw,carousel:{...defaults.carousel,...raw.carousel}};
    for (const k of ['openLinksInNewTab','infiniteCarousel','showPositionIndicator','showCategoryFilter']) if(typeof c[k]!=='boolean')c[k]=defaults[k];
    const v=c.carousel;
    v.visibleItems=Math.floor(numeric(v.visibleItems,5,1,9)); if(v.visibleItems%2===0)v.visibleItems--;
    v.centralItemScale=numeric(v.centralItemScale,1,.65,1.15);
    v.adjacentItemScale=numeric(v.adjacentItemScale,.85,.35,v.centralItemScale);
    v.outerItemScale=numeric(v.outerItemScale,.7,.25,v.adjacentItemScale);
    v.animationDuration=numeric(v.animationDuration,350,0,1200);
    if(!['auto','light','dark'].includes(c.theme))c.theme='auto';
    if(!c.categoryLabels || typeof c.categoryLabels!=='object')c.categoryLabels={};
    return c;
  }
  // Normalize both supported formats once, without changing projects.json.
  function readCategories(value) {
    const list=Array.isArray(value)?value:[value];
    if(!list.length||!list.every(k=>typeof k==='string'&&k.trim()&&k.trim()!=='all'))return null;
    return [...new Set(list.map(k=>k.trim()))];
  }
  function readProjects(raw) {
    if(!Array.isArray(raw))throw new Error('projects.json debe contener una lista de proyectos.');
    const seen=new Set();
    return raw.flatMap((p,index)=>{
      const projectCategories=readCategories(p?.category);
      if(!p || typeof p!=='object' || !['id','title','description','image','url'].every(k=>typeof p[k]==='string' && (k==='description'||p[k].trim())) || !projectCategories || !['public','private'].includes(p.visibility) || typeof p.active!=='boolean' || seen.has(p.id)) {
        console.warn(`Proyecto omitido: entrada ${index+1} no válida.`); return [];
      }
      let url;
      try {url=new URL(p.url); if(!['http:','https:'].includes(url.protocol))throw new Error();} catch {console.warn(`URL no válida: entrada ${index+1}.`);return [];}
      // Only local filenames; never allow a project image to request an external URL.
      if(/[\\/]/.test(p.image)||p.image==='.'||p.image==='..'){console.warn(`Imagen no válida: entrada ${index+1}.`);return [];}
      seen.add(p.id); return [{...p,category:projectCategories,url:url.href,order:Number.isFinite(p.order)?p.order:index}];
    }).sort((a,b)=>a.order-b.order);
  }
  function labelFor(key) {
    if(key==='all')return 'Todos';
    const val=Object.hasOwn(config.categoryLabels,key)?config.categoryLabels[key]:null;
    return typeof val==='string' && val.trim()?val:key.charAt(0).toUpperCase()+key.slice(1);
  }
  function readURL() {
    const params=new URLSearchParams(location.search);
    const key=config.privateAccessKey;
    const privateEnabled=typeof key==='string' && key.length>0 && params.get('access')===key;
    eligible=all.filter(p=>p.active && (p.visibility==='public'||privateEnabled));
    categories=['all',...new Set(eligible.flatMap(p=>p.category))];
    const wanted=params.get('category') ?? config.defaultCategory;
    category=categories.includes(wanted)?wanted:'all';
    if(params.has('category') && wanted!==category)writeURL(category,true);
  }
  function writeURL(value,replace=false) {
    const url=new URL(location.href);
    // Explicit all when a non-all default is configured, so reloading preserves the view.
    if(value==='all' && config.defaultCategory==='all')url.searchParams.delete('category'); else url.searchParams.set('category',value);
    if(url.href!==location.href)history[replace?'replaceState':'pushState'](null,'',url);
  }
  function renderFilters() {
    ui.filters.hidden=!config.showCategoryFilter||categories.length<=1;
    ui.filters.replaceChildren();
    if(ui.filters.hidden)return;
    for(const key of categories){
      const button=make('button','filter',labelFor(key)); button.type='button'; button.dataset.category=key;
      button.setAttribute('aria-pressed',String(key===category));
      button.addEventListener('click',()=>{
        if(category===key)return;
        category=key;writeURL(key);
        for(const b of ui.filters.children)b.setAttribute('aria-pressed',String(b.dataset.category===key));
        renderProjects();
      });
      ui.filters.append(button);
    }
  }
  function buildCard(p,i) {
    const a=make('a','project');a.href=p.url;a.dataset.id=p.id;a.draggable=false;
    if(config.openLinksInNewTab)a.target='_blank';
    a.rel='noopener noreferrer';
    const tile=make('span','project-image');
    const img=make('img');img.alt=`Imagen de ${p.title}`;img.decoding='async';img.draggable=false;
    img.addEventListener('error',()=>{tile.replaceChildren();tile.classList.add('fallback');tile.textContent=p.title.trim().slice(0,2).toLocaleUpperCase('es');tile.setAttribute('role','img');tile.setAttribute('aria-label',`Imagen no disponible: ${p.title}`);},{once:true});
    // Load only eligible projects, and defer each image until it approaches the viewport.
    a._loadImage=()=>{if(!img.hasAttribute('src'))img.src='images/'+encodeURIComponent(p.image);};
    tile.append(img);a.append(tile,make('span','project-title',p.title),make('span','project-description',p.description));
    a.addEventListener('click',e=>{
      if(performance.now()<suppressClickUntil){e.preventDefault();return;}
      if(i!==current){e.preventDefault();select(i);}
    });
    return a;
  }
  function filteredProjects(){return eligible.filter(p=>category==='all'||p.category.includes(category));}
  function renderProjects(){
    visible=filteredProjects();current=0;lastOffsets=new Map();
    ui.stage.replaceChildren(); cards=visible.map(buildCard);ui.stage.append(...cards);
    const empty=visible.length===0;
    ui.carousel.hidden=empty;ui.message.hidden=!empty;ui.message.textContent='No hay proyectos disponibles.';
    ui.indicator.hidden=empty||!config.showPositionIndicator;
    if(!empty){layout(false);announce();}else{ui.indicator.replaceChildren();ui.announcement.textContent='';}
  }
  function offset(i){
    const direct=i-current, n=visible.length;
    if(!config.infiniteCarousel||n<2)return direct;
    let d=mod(direct,n);
    if(d>n/2)d-=n;
    // With two cards there is one neighbour, not two copies.
    if(n===2 && d!==0)return direct;
    return d;
  }
  function geometry(){
    const w=ui.stage.clientWidth;
    const c=config.carousel;
    const mobile=w<=600;
    const base=mobile?clamp(w*.56,116,232):clamp(w*.225,175,252);
    const tile=Math.round(base/c.centralItemScale);
    const gap=mobile?Math.max(14,w*.045):clamp(w*.021,17,31);
    const maxSide=Math.min((c.visibleItems-1)/2,w<=600?1:w<900?1:4);
    const scale=d=>d===0?c.centralItemScale:d===1?c.adjacentItemScale:Math.max(c.outerItemScale*.8,c.outerItemScale*Math.pow(.92,d-2));
    function position(d){let x=0;for(let j=1;j<=d;j++)x+=(tile*scale(j-1)+tile*scale(j))/2+gap;return x;}
    return {tile,scale,position,maxSide,w};
  }
  function layout(animate=true){
    if(!visible.length)return;
    const g=geometry();ui.carousel.style.setProperty('--tile',`${g.tile}px`);ui.carousel.style.setProperty('--central-size',`${g.tile*g.scale(0)}px`);
    ui.stage.classList.toggle('no-transition',!animate);
    const focusedIndex=cards.indexOf(document.activeElement);
    for(let i=0;i<cards.length;i++){
      const a=cards[i],d=offset(i),abs=Math.abs(d),isCurrent=d===0;
      const x=Math.sign(d)*g.position(Math.min(abs,g.maxSide+1));
      const s=g.scale(abs);
      const shown=abs<=g.maxSide && Math.abs(x)-g.tile*s/2<g.w/2;
      const old=lastOffsets.get(i);
      const wraps=old!==undefined && Math.abs(old-d)>1 && (Math.abs(old)>=g.maxSide||abs>=g.maxSide);
      a.classList.toggle('no-transition',wraps);a.classList.toggle('is-outside',!shown);a.classList.toggle('is-current',isCurrent);
      a.style.setProperty('--x',`${x}px`);a.style.setProperty('--scale',s);
      a.style.setProperty('--y',`${g.tile*(g.scale(0)-s)/2}px`);
      a.style.setProperty('--opacity',shown?Math.max(.69,1-.085*abs):0);a.style.setProperty('--z',10-Math.min(9,abs));
      a.tabIndex=isCurrent?0:-1;
      if(isCurrent){a.removeAttribute('aria-hidden');a.setAttribute('aria-current','true');a.setAttribute('aria-label',`${visible[i].title}. ${visible[i].description}${config.openLinksInNewTab?' (abre en una pestaña nueva)':''}`);}
      else{a.setAttribute('aria-hidden','true');a.removeAttribute('aria-current');}
      if(shown)a._loadImage();lastOffsets.set(i,d);
    }
    if(focusedIndex>=0 && focusedIndex!==current)cards[current].focus({preventScroll:true});
    const single=visible.length<2;
    ui.prev.hidden=ui.next.hidden=single;
    ui.prev.disabled=single||(!config.infiniteCarousel&&current===0);
    ui.next.disabled=single||(!config.infiniteCarousel&&current===visible.length-1);
    if(!config.showPositionIndicator)ui.indicator.hidden=true;
    else{
      ui.indicator.hidden=false;
      if(!ui.indicator.firstChild){const track=make('span','indicator-track');track.append(make('span','indicator-progress'));ui.indicator.append(make('span','indicator-count'),track);}
      ui.indicator.firstChild.textContent=`${current+1} / ${visible.length}`;
      ui.indicator.querySelector('.indicator-progress').style.width=`${100*(current+1)/visible.length}%`;
    }
    if(!animate){void ui.stage.offsetWidth;ui.stage.classList.remove('no-transition');}
  }
  function announce(){ui.announcement.textContent=`${visible[current].title}. Proyecto ${current+1} de ${visible.length}.`;}
  function select(index){
    const n=visible.length;if(n<2)return;
    const target=config.infiniteCarousel?mod(index,n):clamp(index,0,n-1);
    if(target===current)return;current=target;layout();announce();
  }
  function step(d){select(current+d);}
  ui.prev.addEventListener('click',()=>step(-1));ui.next.addEventListener('click',()=>step(1));
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!visible.length||e.defaultPrevented)return;
    if(e.target instanceof HTMLElement&&(e.target.matches('input,textarea,select')||e.target.isContentEditable||ui.filters.contains(e.target)))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
    else if(e.key==='Enter'&&(e.target===document.body||e.target===ui.carousel||e.target===document.documentElement)){e.preventDefault();cards[current].click();}
  });
  ui.stage.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'||!e.isPrimary)return;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  ui.stage.addEventListener('pointerup',e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
    if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25){suppressClickUntil=performance.now()+450;step(dx<0?1:-1);}
  });
  ui.stage.addEventListener('pointercancel',()=>{gesture=null;});
  ui.carousel.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY)||!e.deltaX)return;
    e.preventDefault();const now=performance.now();
    if(now-wheelTime>180)wheelTotal=0;wheelTime=now;
    if(now<wheelLock)return;
    wheelTotal+=e.deltaX*(e.deltaMode===1?16:e.deltaMode===2?ui.stage.clientWidth:1);
    if(Math.abs(wheelTotal)>=35){step(Math.sign(wheelTotal));wheelTotal=0;wheelLock=now+Math.max(220,config.carousel.animationDuration);}
  },{passive:false});
  window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>layout(false));});
  window.addEventListener('popstate',()=>{if(!config)return;readURL();renderFilters();renderProjects();});
  async function init(){
    try{
      const [rawConfig,rawProjects]=await Promise.all([loadJSON('config/config.json'),loadJSON('config/projects.json')]);
      config=readConfig(rawConfig);all=readProjects(rawProjects);
      document.documentElement.dataset.theme=config.theme;document.documentElement.style.setProperty('--duration',`${config.carousel.animationDuration}ms`);
      readURL();renderFilters();renderProjects();
    }catch(error){console.error('No se pudo iniciar el portfolio:',error);ui.message.hidden=false;ui.message.textContent='No se han podido cargar los proyectos. Comprueba los archivos de configuración y vuelve a intentarlo.';}
  }
  init();
})();
