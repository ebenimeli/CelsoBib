'use strict';
const byId = id => document.getElementById(id);
const root = document.documentElement;
const theme = byId('theme');
function updateThemeLabel() {
  const title = root.dataset.theme === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro';
  theme.title = title;
  theme.setAttribute('aria-label', title);
}
updateThemeLabel();
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('eb-theme', root.dataset.theme); } catch {}
  updateThemeLabel();
});

const menu = byId('menu');
function setMenu(open) {
  byId('primary').classList.toggle('expanded', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
// El índice completo se descarga una única vez, al buscar por primera vez.
let pending;
const normalise = str => str.toLocaleLowerCase('es').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').trim();
function articles() {
  if (!pending) {
    pending = fetch((root.dataset.base || '') + '/search.json').then(res => {
      if (!res.ok) throw new Error('Índice no disponible');
      return res.json();
    }).then(items => items.map(p => ({
      ...p, haystack: normalise([p.title,p.description,...p.tags,p.category,p.series,p.text].join(' '))
    }))).catch(error => { pending = undefined; throw error; });
  }
  return pending;
}
function filter(items, value) {
  const words = normalise(value).split(/\s+/);
  return items.filter(p => words.every(w => p.haystack.includes(w)));
}
const feedback = n => !n ? 'No hay resultados. Prueba con otra palabra.' :
  (n === 1 ? '1 artículo' : n + ' artículos');

const modal = byId('search-dialog');
const globalQuery = byId('global-query');
const list = modal.querySelector('.results');
const message = modal.querySelector('.feedback');
async function findAll() {
  try {
    const items = await articles();
    const found = filter(items, globalQuery.value);
    message.textContent = globalQuery.value.trim() ? feedback(found.length) : 'Últimos artículos';
    list.replaceChildren();
    for (const p of globalQuery.value.trim() ? found : found.slice(0,5)) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = p.path;
      link.textContent = p.title;
      const tags = document.createElement('small');
      tags.textContent = p.tags.join(' · ');
      link.append(tags);
      row.append(link);
      list.append(row);
    }
  } catch {
    message.textContent = 'No se pudo cargar el índice. Vuelve a intentarlo o abre el archivo del blog.';
  }
}
byId('open-search').addEventListener('click', () => {
  setMenu(false);
  modal.showModal();
  globalQuery.focus();
  globalQuery.select();
  findAll();
});
byId('close-search').addEventListener('click', () => modal.close());
modal.addEventListener('click', event => {
  const r = modal.getBoundingClientRect();
  if (event.target === modal && (event.clientX < r.left || event.clientX > r.right ||
      event.clientY < r.top || event.clientY > r.bottom)) modal.close();
});
globalQuery.addEventListener('input',findAll);
globalQuery.addEventListener('keydown', event => {
  if (event.key === 'Enter') list.querySelector('a')?.click();
});

const query = byId('query')?.closest('[hidden]') ? null : byId('query');
if (query) {
  const entries = Array.from(document.querySelectorAll('.listing .summary'));
  const filters = Array.from(document.querySelectorAll('.tags a'));
  const matches = byId('matches');
  query.value = new URLSearchParams(location.search).get('q') || '';
  async function searchBlog() {
    const url = new URL(location.href);
    const value = query.value.trim();
    if (value) url.searchParams.set('q',value); else url.searchParams.delete('q');
    history.replaceState(null,'',url);
    filters.forEach(a => { a.search = url.search; });
    if (!value) {
      entries.forEach(a => { a.hidden = false; });
      matches.textContent = '';
      byId('reset').hidden = true;
      return;
    }
    try {
      const all = await articles();
      if (query.value.trim() !== value) return;
      const slugs = new Set(filter(all,value).map(p => p.slug));
      entries.forEach(entry => { entry.hidden = !slugs.has(entry.dataset.slug); });
      const n = entries.filter(a => !a.hidden).length;
      matches.textContent = feedback(n);
      byId('reset').hidden = n !== 0;
    } catch {
      matches.textContent = 'El índice no está disponible. Puedes explorar las etiquetas y el archivo.';
    }
  }
  query.addEventListener('input',searchBlog);
  window.addEventListener('pageshow',searchBlog);
}

// La navegación del desplegable funciona también sin JavaScript.
const more = byId('more');
if (more) {
  function closeMore(e) { if (!more.contains(e.target)) more.open = false; }
  document.addEventListener('click', closeMore);
  document.addEventListener('focusin', closeMore);
}
const reading = byId('reading');
function toggleReading() {
  const active = document.body.classList.toggle('reading');
  const label = active ? 'Salir de la lectura' : 'Modo lectura';
  reading.setAttribute('aria-pressed',String(active));
  reading.setAttribute('aria-label',label);
  reading.querySelector('span').textContent=label;
  window.dispatchEvent(new Event('resize'));
}
reading?.addEventListener('click',toggleReading);
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat || modal.open) return;
  if (e.target.closest('input,textarea,select,[contenteditable=true]')) return;
  if(e.key==='Escape'){
    if(more?.open){ more.open=false; more.querySelector('summary').focus(); }
    else if(document.body.classList.contains('reading')) toggleReading();
    else if(menu.getAttribute('aria-expanded')==='true'){ setMenu(false); menu.focus(); }
  }
  if(e.key==='/' && !byId('open-search').hidden){ e.preventDefault();byId('open-search').click(); }
  if(e.key.toLowerCase()==='d' && !theme.hidden) theme.click();
});

const progress = byId('progress');
if (progress) {
  const text = document.querySelector('.story .prose');
  const measure = () => {
    const end = text.getBoundingClientRect().bottom + scrollY - innerHeight;
    progress.value = end <= 0 ? 1 : Math.min(1,Math.max(0,scrollY/end));
  };
  window.addEventListener('scroll',measure,{passive:true});
  window.addEventListener('resize',measure);
  window.addEventListener('load',measure);
  if('ResizeObserver' in window) new ResizeObserver(measure).observe(text);
  measure();
}
async function copyText(value, button){
  const node=button.querySelector('span') || button;
  const previous=node.textContent;
  try {
    await navigator.clipboard.writeText(value);
    button.disabled=true;
    node.textContent='Copiado';
    setTimeout(()=>{node.textContent=previous;button.disabled=false;},1600);
  } catch {
    const field=document.createElement('textarea');
    field.readOnly=true;
    field.setAttribute('aria-label','Selecciona y copia el texto');
    field.value=value;
    field.style.width='100%';
    button.parentElement.after(field);
    field.select();
    field.addEventListener('blur',()=>field.remove(),{once:true});
  }
}
byId('permalink')?.addEventListener('click',e=>copyText(location.origin+location.pathname,e.currentTarget));
byId('print')?.addEventListener('click',()=>window.print());
window.addEventListener('beforeprint',()=>document.querySelectorAll('.prose details:not([open])').forEach(el=>{
  el.dataset.printOpen='1';el.open=true;
}));
window.addEventListener('afterprint',()=>document.querySelectorAll('[data-print-open]').forEach(el=>{
  el.open=false;delete el.dataset.printOpen;
}));
document.querySelectorAll('.prose pre:not(.fen,.pgn,.mermaid)').forEach(pre=>{
  const button=document.createElement('button');
  button.className='copy-btn';
  button.textContent='Copiar código';
  button.setAttribute('aria-live','polite');
  button.addEventListener('click',()=>copyText(pre.textContent,button));
  pre.before(button);
});
byId('random')?.addEventListener('click',()=>{
  const results=document.querySelectorAll('.listing .summary:not([hidden]) h2 a');
  if(results.length) results[Math.floor(Math.random()*results.length)].click();
  else byId('matches').textContent='Quita los filtros para encontrar artículos.';
});
const form=document.querySelector('.project-filters');
if(form) {
  const items=[...document.querySelectorAll('.portfolio .tile')];
  const fields=[...form.querySelectorAll('select')];
  const params=new URLSearchParams(location.search);
  for(const field of fields){
    const value=params.get(field.name);
    if([...field.options].some(o=>o.value===value)) field.value=value;
  }
  function applyFilters(){
    const url=new URL(location.href);
    fields.forEach(f=>{if(f.value) url.searchParams.set(f.name,f.value); else url.searchParams.delete(f.name);});
    history.replaceState(null,'',url);
    let count=0;
    for(const entry of items){
      entry.hidden=fields.some(f=>f.value && !entry.dataset[f.name].split('|').includes(f.value));
      if(!entry.hidden) count++;
    }
    byId('project-count').textContent=count ? count+' proyecto'+(count===1?'':'s') : 'No hay proyectos con esta combinación. Prueba a restablecer los filtros.';
  }
  form.addEventListener('change',applyFilters);
  form.addEventListener('reset',()=>setTimeout(applyFilters,0));
  window.addEventListener('pageshow',applyFilters);
  applyFilters();
}
