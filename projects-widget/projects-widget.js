/* Projects Widget 1.0 — dependency-free, isolated in Shadow DOM. */
(function(root){
  'use strict';
  const DEFAULTS = {
  "enabled": true,
  "content": {"message":"Más proyectos","subtitle":"","url":"https://www.ebenimeli.org/projects/","image":"avatar.png","openInNewTab":true,"showLinkIcon":true,"showCloseButton":true},
  "position": {"corner":"bottom-right","offsetX":24,"offsetY":24,"zIndex":10000},
  "appearance": {"theme":"auto","background":"#ffffff","textColor":"#222222","borderColor":"#e5e5e5","darkBackground":"#252527","darkTextColor":"#f5f5f5","darkBorderColor":"#454548","fontFamily":"system-ui, sans-serif","fontSize":14,"fontWeight":500,"imageSize":36,"borderRadius":16,"padding":12,"maxWidth":280,"shadow":true,"opacity":1},
  "timing": {"mode":"once","initialDelay":8,"visibleDuration":12,"repeatInterval":120,"maxAppearancesPerPage":1,"maxAppearancesPerSession":3,"minVisitInterval":0,"pauseOnHover":true},
  "animation": {"entrance":"slide-fade","exit":"fade","duration":400,"easing":"ease-out","hoverEffect":true},
  "dismiss": {"mode":"session","durationHours":24}
};
  const script = typeof document !== 'undefined' ? document.currentScript : null;
  const base = script?.src ? new URL('.',script.src).href : (typeof location !== 'undefined' ? new URL('.',location.href).href : 'https://example.com/');
  const clone = x => JSON.parse(JSON.stringify(x));
  const enums = {'position.corner':['top-left','top-right','bottom-left','bottom-right'],'appearance.theme':['auto','light','dark'],'timing.mode':['once','repeat','session','daily','persistent'],'animation.entrance':['fade','slide','scale','slide-fade','none'],'animation.exit':['fade','slide','scale','slide-fade','none'],'dismiss.mode':['page','session','hours','repeat']};
  const ranges = {'position.offsetX':[0,200],'position.offsetY':[0,200],'position.zIndex':[0,2147483647],'appearance.fontSize':[10,32],'appearance.fontWeight':[100,900],'appearance.imageSize':[24,96],'appearance.borderRadius':[0,60],'appearance.padding':[4,32],'appearance.maxWidth':[150,600],'appearance.opacity':[0.2,1],'timing.initialDelay':[0,86400],'timing.visibleDuration':[0,86400],'timing.repeatInterval':[1,86400],'timing.maxAppearancesPerPage':[0,1000],'timing.maxAppearancesPerSession':[0,1000],'timing.minVisitInterval':[0,2592000],'animation.duration':[0,3000],'dismiss.durationHours':[0,8760]};
  function normalize(...sources){
    const out=clone(DEFAULTS);
    function apply(target,source,path=''){
      if(!source || typeof source!=='object') return;
      for(const key of Object.keys(target)){
        if(!Object.prototype.hasOwnProperty.call(source,key)) continue;
        const v=source[key], old=target[key], k=path+key;
        if(typeof old==='object'){apply(old,v,k+'.');continue;}
        if(typeof v!==typeof old) continue;
        if(enums[k]&&!enums[k].includes(v)) continue;
        if(typeof v==='number'){
          if(!Number.isFinite(v))continue;
          const [lo,hi]=ranges[k]||[0,1e9]; target[key]=Math.max(lo,Math.min(hi,v));
          if(k.includes('maxAppearances'))target[key]=Math.floor(target[key]);
        }else target[key]=v;
      }
    }
    sources.forEach(s=>apply(out,s));return out;
  }
  function attributes(dataset={}){
    const out={};
    function put(path,val){const parts=path.split('.');let o=out;for(const k of parts.slice(0,-1))o=o[k]||=( {} );o[parts.at(-1)]=val;}
    const map={enabled:'enabled',position:'position.corner',delay:'timing.initialDelay',message:'content.message',subtitle:'content.subtitle',url:'content.url',image:'content.image',mode:'timing.mode',duration:'timing.visibleDuration',interval:'timing.repeatInterval',theme:'appearance.theme',animation:'animation.entrance',openInNewTab:'content.openInNewTab',offsetX:'position.offsetX',offsetY:'position.offsetY',showCloseButton:'content.showCloseButton',showLinkIcon:'content.showLinkIcon'};
    function parse(path,v){const d=path.split('.').reduce((o,k)=>o[k],DEFAULTS); if(typeof d==='boolean')return v==='true'?true:v==='false'?false:undefined;if(typeof d==='number')return String(v).trim()===''?undefined:Number(v);return v;}
    for(const [name,path] of Object.entries(map))if(dataset[name]!==undefined)put(path,parse(path,dataset[name]));
    // Generic overrides: data-appearance-font-size, data-timing-max-appearances-per-page, etc.
    for(const [group,fields] of Object.entries(DEFAULTS))if(typeof fields==='object')for(const field of Object.keys(fields)){
      const name=group+field[0].toUpperCase()+field.slice(1);if(dataset[name]!==undefined)put(group+'.'+field,parse(group+'.'+field,dataset[name]));
    }
    return out;
  }
  function safeUrl(value,relativeBase,kind){try{const u=new URL(value,relativeBase);if(['https:','http:'].includes(u.protocol))return u.href;if(kind==='image'&&/^data:image\/(png|jpeg|webp|gif);base64,/i.test(value))return value;}catch{}return null;}
  const dateKey=(d=new Date())=>`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
  function eligible(c,state,now=Date.now(),day=dateKey()){
    const t=c.timing;
    return c.enabled && !state.pageDismissed && !state.sessionDismissed && !(state.dismissUntil>now) &&
      !(t.mode!=='repeat' && state.pageCount>0) && !(t.mode==='session' && state.sessionCount>0) &&
      !(t.mode==='daily'&&state.lastDay===day) && !(t.maxAppearancesPerPage>0&&state.pageCount>=t.maxAppearancesPerPage) &&
      !(t.maxAppearancesPerSession>0&&state.sessionCount>=t.maxAppearancesPerSession) &&
      !(state.visitBlocked);
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={DEFAULTS,normalize,attributes,safeUrl,eligible,dateKey};return;}
  if(root.ProjectsWidget)return;
  const storageKey='ebenimeli.projects-widget.v1';
  function store(which,key,value){try{const s=root[which];if(value===undefined)return JSON.parse(s.getItem(storageKey+'.'+key));s.setItem(storageKey+'.'+key,JSON.stringify(value));}catch{}return null;}
  let instance=null, booting=false;
  function mount(raw={},options={}){
    if(instance)instance.destroy();
    const c=normalize(raw), preview=!!options.preview, p=c.position,a=c.appearance,t=c.timing,d=c.dismiss,m=c.animation;
    const read=(...args)=>preview?null:store(...args), write=(...args)=>{if(!preview)store(...args);};
    const last=read('localStorage','lastShown')||0;
    const state={pageCount:0,sessionCount:read('sessionStorage','count')||0,lastDay:read('localStorage','lastDay'),dismissUntil:read('localStorage','dismissUntil')||0,sessionDismissed:!!read('sessionStorage','dismissed'),pageDismissed:false,visitBlocked:!!(t.minVisitInterval&&last&&Date.now()-last<t.minVisitInterval*1000)};
    let timer=null,hideTimer=null,exitTimer=null,host=null,shadow=null,visible=false,closing=false,dead=false,paused=false,hover=false,focus=false,remaining=0,deadline=0,animation=null;
    const target=safeUrl(c.content.url,base,'link');
    const controller={config:clone(c),show,hide,destroy,get visible(){return visible;}};instance=controller;
    function schedule(ms){clearTimeout(timer);if(dead)return;timer=setTimeout(()=>{timer=null;show();},Math.max(0,ms));}
    function canShow(){return !!target&&(preview&&!options.simulate?c.enabled:eligible(c,state));}
    function build(){
      host=document.createElement('div');host.dataset.projectsWidget='';
      // Inline important positioning protects the host itself from global CSS.
      const style=host.style;for(const [k,v] of Object.entries({all:'initial',position:'fixed',display:'block','z-index':String(p.zIndex),'pointer-events':'none',width:'max-content','max-width':'100vw',margin:'0',padding:'0',border:'0'}))style.setProperty(k,v,'important');
      const [vertical,horizontal]=p.corner.split('-');
      style.setProperty(vertical,`max(${p.offsetY}px, env(safe-area-inset-${vertical}, 0px))`,'important');
      style.setProperty(horizontal,`max(${p.offsetX}px, env(safe-area-inset-${horizontal}, 0px))`,'important');
      style.setProperty('max-width',`min(${a.maxWidth}px, calc(100vw - ${2*Math.min(p.offsetX,200)+12}px))`,'important');
      // On narrow screens large configured margins are capped to preserve usable content.
      const resize=()=>{const x=Math.min(p.offsetX,Math.max(8,(root.innerWidth-150)/2));style.setProperty(horizontal,`max(${x}px, env(safe-area-inset-${horizontal}, 0px))`,'important');style.setProperty('max-width',`min(${a.maxWidth}px, calc(100vw - ${2*x+8}px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))`,'important');};
      resize();root.addEventListener('resize',resize);host._cleanup=()=>root.removeEventListener('resize',resize);
      shadow=host.attachShadow({mode:'open'});const css=document.createElement('style');css.textContent=`
        :host{color-scheme:light dark} *{box-sizing:border-box} .card{--bg:var(--light-bg);--fg:var(--light-fg);--border:var(--light-border);display:flex;align-items:center;gap:4px;pointer-events:auto;position:relative;max-width:100%;background:var(--bg);color:var(--fg);border:1px solid var(--border);border-radius:var(--radius);padding:var(--padding);font-family:var(--font);font-size:var(--size);font-weight:var(--weight);line-height:1.35;box-shadow:var(--shadow);opacity:var(--opacity);overflow:hidden} .card[data-theme=dark]{--bg:var(--dark-bg);--fg:var(--dark-fg);--border:var(--dark-border);color-scheme:dark} .card[data-theme=light]{color-scheme:light} @media(prefers-color-scheme:dark){.card[data-theme=auto]{--bg:var(--dark-bg);--fg:var(--dark-fg);--border:var(--dark-border)}}
        a{color:inherit;text-decoration:none;display:flex;align-items:center;gap:10px;min-width:0;flex:1;border-radius:8px} .avatar{width:var(--avatar);height:var(--avatar);flex:none;border-radius:50%;object-fit:cover;background:#d8dce2;display:grid;place-items:center;color:#505967;font-size:12px} .copy{min-width:0;overflow-wrap:anywhere} .message{display:block} .sub{display:block;font-size:.82em;opacity:.8;margin-top:3px} .arrow{flex:none;opacity:.6;margin-left:4px} button{color:inherit;opacity:.65;border:0;background:transparent;padding:0;cursor:pointer;width:32px;height:32px;display:grid;place-items:center;flex:none;border-radius:9px;font:inherit} button:hover{opacity:1;background:rgba(127,127,127,.13)} a:focus-visible,button:focus-visible{outline:2px solid currentColor;outline-offset:2px} .card.hover a:hover .message{text-decoration:underline;text-underline-offset:3px} @media(pointer:coarse){button{width:44px;height:44px}}`;
      const card=document.createElement('aside');card.className='card'+(m.hoverEffect?' hover':'');card.dataset.theme=a.theme;card.setAttribute('aria-label','Proyecto recomendado');
      const vars={'--light-bg':a.background,'--light-fg':a.textColor,'--light-border':a.borderColor,'--dark-bg':a.darkBackground,'--dark-fg':a.darkTextColor,'--dark-border':a.darkBorderColor,'--radius':a.borderRadius+'px','--padding':a.padding+'px','--font':a.fontFamily,'--size':a.fontSize+'px','--weight':String(a.fontWeight),'--avatar':a.imageSize+'px','--shadow':a.shadow?'0 8px 28px rgba(0,0,0,.13), 0 2px 6px rgba(0,0,0,.06)':'none','--opacity':String(a.opacity)};
      for(const [k,v]of Object.entries(vars))card.style.setProperty(k,v);
      const link=document.createElement('a');link.href=target;if(c.content.openInNewTab){link.target='_blank';link.rel='noopener noreferrer';}link.referrerPolicy='no-referrer';
      const fallback=()=>{const el=document.createElement('span');el.className='avatar';el.textContent='✦';el.setAttribute('aria-hidden','true');return el;};
      const imgUrl=safeUrl(c.content.image,base,'image');if(imgUrl){const img=document.createElement('img');img.className='avatar';img.alt='';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.replaceWith(fallback()),{once:true});img.src=imgUrl;link.append(img);}else link.append(fallback());
      const copy=document.createElement('span');copy.className='copy';const msg=document.createElement('span');msg.className='message';msg.textContent=c.content.message||DEFAULTS.content.message;copy.append(msg);
      if(c.content.subtitle){const sub=document.createElement('span');sub.className='sub';sub.textContent=c.content.subtitle;copy.append(sub);}link.append(copy);
      if(c.content.showLinkIcon){const arrow=document.createElement('span');arrow.className='arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');link.append(arrow);}card.append(link);
      if(c.content.showCloseButton){const close=document.createElement('button');close.type='button';close.setAttribute('aria-label','Cerrar aviso');close.textContent='×';close.addEventListener('click',()=>hide(true));card.append(close);}
      if(t.pauseOnHover){card.addEventListener('pointerenter',()=>{hover=true;pause();});card.addEventListener('pointerleave',()=>{hover=false;resume();});}
      card.addEventListener('focusin',()=>{focus=true;pause();});card.addEventListener('focusout',e=>{if(!card.contains(e.relatedTarget)){focus=false;resume();}});
      card.addEventListener('keydown',e=>{if(e.key==='Escape'&&c.content.showCloseButton){e.stopPropagation();hide(true);}});
      shadow.append(css,card);document.body.append(host);return card;
    }
    function animate(el,kind,reverse=false){
      if(kind==='none'||m.duration===0||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!el.animate)return null;
      const x=p.corner.endsWith('right')?22:-22;const from={opacity:1,transform:'none'};
      if(kind==='fade'||kind==='slide-fade'||kind==='scale')from.opacity=0;
      if(kind==='slide'||kind==='slide-fade')from.transform=`translateX(${x}px)`;
      if(kind==='scale')from.transform='scale(.94)';
      const frames=[from,{opacity:a.opacity,transform:'none'}];if(reverse)frames.reverse();
      try{return el.animate(frames,{duration:m.duration,easing:m.easing,fill:'both'});}catch{return el.animate(frames,{duration:m.duration,easing:'ease-out',fill:'both'});}
    }
    function pause(){if(!visible||paused||!hideTimer)return;remaining=Math.max(0,deadline-Date.now());clearTimeout(hideTimer);hideTimer=null;paused=true;}
    function resume(){if(!visible||!paused||hover||focus)return;paused=false;autoHide(remaining);}
    function autoHide(ms){deadline=Date.now()+ms;hideTimer=setTimeout(()=>{hideTimer=null;hide(false);},ms);}
    function show(){
      clearTimeout(timer);timer=null;if(dead||visible||closing||!canShow()||!document.body)return false;
      const card=build();visible=true;paused=false;hover=false;focus=false;state.pageCount++;state.sessionCount++;state.lastDay=dateKey();write('sessionStorage','count',state.sessionCount);write('localStorage','lastDay',state.lastDay);write('localStorage','lastShown',Date.now());
      animation=animate(card,m.entrance);if(t.mode!=='persistent'&&t.visibleDuration>0&&!options.hold)autoHide(t.visibleDuration*1000);return true;
    }
    function remove(){if(host){host._cleanup?.();host.remove();}host=null;shadow=null;closing=false;animation=null;}
    function hide(manual=false){
      if(!visible||dead)return false;visible=false;closing=true;clearTimeout(hideTimer);hideTimer=null;paused=false;
      if(manual){if(d.mode==='page')state.pageDismissed=true;if(d.mode==='session'){state.sessionDismissed=true;write('sessionStorage','dismissed',true);}if(d.mode==='hours'){state.dismissUntil=Date.now()+d.durationHours*3600000;write('localStorage','dismissUntil',state.dismissUntil);}}
      animation?.cancel();const card=shadow.querySelector('.card');card.inert=true;animation=animate(card,m.exit,true);
      const done=()=>{remove();if(!dead&&(!preview||options.simulate)&&t.mode==='repeat'&&canShow())schedule(t.repeatInterval*1000);};
      if(animation)exitTimer=setTimeout(done,m.duration);else done();return true;
    }
    function destroy(){dead=true;clearTimeout(timer);clearTimeout(hideTimer);clearTimeout(exitTimer);animation?.cancel();remove();visible=false;if(instance===controller)instance=null;}
    if(options.immediate)show();else if(options.auto!==false&&canShow())schedule(t.initialDelay*1000);
    return controller;
  }
  async function loadConfig(url=new URL('config.json',base).href){const r=await fetch(url,{cache:'no-cache',credentials:'omit'});if(!r.ok)throw Error('HTTP '+r.status);return await r.json();}
  async function init(){if(booting||instance)return;booting=true;try{let remote={};try{remote=await loadConfig();}catch(e){console.warn('[ProjectsWidget] Configuración no disponible; se usan valores predeterminados.',e.message);}const config=normalize(remote,attributes(script?.dataset));mount(config);}catch(e){console.warn('[ProjectsWidget] No se pudo iniciar:',e.message);}finally{booting=false;}}
  root.ProjectsWidget=Object.freeze({defaults:()=>clone(DEFAULTS),normalize,loadConfig,mount,init,destroy:()=>instance?.destroy(),get instance(){return instance;},base});
  if(script?.dataset.manual!=='true'){
    if(document.readyState==='complete')init();else root.addEventListener('load',init,{once:true});
  }
})(typeof window!=='undefined'?window:globalThis);
