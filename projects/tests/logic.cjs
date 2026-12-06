// Test production data/URL/layout logic in Node, without a browser or dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const config = JSON.parse(fs.readFileSync(path.join(root,'config/config.json')));
const projects = JSON.parse(fs.readFileSync(path.join(root,'config/projects.json')));
// Minimal DOM double for rendering and click-handler checks (not a visual browser).
class Element {
  constructor(tag='div') {this.tag=tag;this.children=[];this.dataset={};this.attributes=new Map();this.events={};this.clientWidth=1440;this.style={setProperty(){}};this.classList={toggle(){},add(){},remove(){}};}
  addEventListener(type,fn){this.events[type]=fn;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  get firstChild(){return this.children[0];}
  setAttribute(k,v){this.attributes.set(k,v);}
  getAttribute(k){return this.attributes.get(k);}
  removeAttribute(k){this.attributes.delete(k);}
  hasAttribute(k){return this.attributes.has(k);}
  querySelector(sel){for(const child of this.children){if('.'+child.className===sel)return child;const found=child.querySelector(sel);if(found)return found;}return null;}
  click(){this.events.click?.({preventDefault(){}});}
}
const elements=Object.fromEntries(['filters','carousel','stage','previous','next','indicator','message','announcement'].map(id=>[id,new Element()]));
const dummy=elements.stage;
const location = {href:'https://example.com/portfolio/',search:''};
function navigate(url){const u=new URL(url,location.href);location.href=u.href;location.search=u.search;}
const sandbox={URL,URLSearchParams,console,location,history:{pushState(a,b,url){navigate(url);},replaceState(a,b,url){navigate(url);}},document:{getElementById:id=>elements[id],createElement:tag=>new Element(tag),addEventListener(){}},window:{addEventListener(){}}};
vm.createContext(sandbox);
const source = fs.readFileSync(path.join(root,'js/app.js'),'utf8').replace(/\binit\(\);\s*\}\)\(\);\s*$/, `globalThis.test={readConfig,readProjects,readURL,writeURL,offset,geometry,readCategories,renderFilters,renderProjects,
set(raw,rows){config=readConfig(raw);all=readProjects(rows);},
state(){return {eligible:eligible.map(p=>p.id),categories,category,visible:filteredProjects().map(p=>p.id)};},
setCurrent(i){visible=filteredProjects();current=i;}};})();`);
vm.runInContext(source,sandbox);
const t=sandbox.test;
const plain=x=>JSON.parse(JSON.stringify(x));
const state=q=>{navigate('https://example.com/portfolio/'+q);t.readURL();return plain(t.state());};
// Verify the real configuration, independently of the owner's project count or key.
t.set(config,projects);
const publicIds=projects.filter(p=>p.active&&p.visibility==='public').sort((a,b)=>a.order-b.order).map(p=>p.id);
assert.deepEqual(state('').eligible,publicIds);
for(const p of projects)assert(fs.existsSync(path.join(root,'images',p.image)),p.image);
// Controlled fixture: mixed old/new formats, overlapping categories and visibility.
const row=(id,category,order,visibility='public',active=true)=>({id,title:id,description:'',image:'evalreport.svg',url:'https://example.com/',category,order,visibility,active});
const fixture=[row('legacy','apps',20),row('multi',['apps','edu','tech','edu'],10),row('blog','blogs',30),row('private',['apps','hidden'],40,'private'),row('inactive',['apps','archived'],50,'public',false),row('private-inactive',['hidden','secret'],60,'private',false),row('edu-only',['edu'],15)];
const cfg={...config,defaultCategory:'all',privateAccessKey:'test-key',infiniteCarousel:true};
t.set(cfg,fixture);
assert.deepEqual(state('').visible,['multi','edu-only','legacy','blog']);
assert.deepEqual(state('').categories,['all','apps','edu','tech','blogs']);
assert.deepEqual(state('?category=apps').visible,['multi','legacy']);
assert.deepEqual(state('?category=edu').visible,['multi','edu-only']);
assert.deepEqual(state('?category=tech').visible,['multi']);
assert.deepEqual(state('?category=blogs').visible,['blog']);
assert.deepEqual(state('?access=test-key').visible,['multi','edu-only','legacy','blog','private']);
assert.deepEqual(state('?category=apps&access=test-key').visible,['multi','legacy','private']);
assert.deepEqual(state('?category=hidden&access=test-key').visible,['private']);
assert.equal(state('?category=hidden').category,'all');
assert.equal(state('?access=wrong').categories.includes('hidden'),false);
assert.equal(state('?access=test-key').categories.includes('secret'),false);
assert.equal(state('?access=test-key').categories.includes('archived'),false);
state('?category=hidden&access=test-key&extra=1');t.writeURL('apps');assert.equal(new URL(location.href).searchParams.get('access'),'test-key');assert.equal(new URL(location.href).searchParams.get('extra'),'1');assert.equal(new URL(location.href).searchParams.get('category'),'apps');
// Render actual production controls and dispatch their click handlers against the DOM double.
state('');t.renderFilters();t.renderProjects();
const filter=key=>elements.filters.children.find(b=>b.dataset.category===key);
const cardIds=()=>elements.stage.children.map(a=>a.dataset.id);
assert.deepEqual(cardIds(),['multi','edu-only','legacy','blog']);
assert.equal(elements.indicator.firstChild.textContent,'1 / 4');
elements.next.click();assert.equal(elements.indicator.firstChild.textContent,'2 / 4');
filter('edu').click();assert.deepEqual(cardIds(),['multi','edu-only']);
assert.equal(filter('edu').getAttribute('aria-pressed'),'true');
assert.equal(elements.indicator.firstChild.textContent,'1 / 2');
assert.equal(new URL(location.href).searchParams.get('category'),'edu');
filter('tech').click();assert.deepEqual(cardIds(),['multi']);assert.equal(elements.next.hidden,true);
filter('all').click();assert.deepEqual(cardIds(),['multi','edu-only','legacy','blog']);
state('?access=test-key');t.renderFilters();t.renderProjects();filter('hidden').click();
assert.deepEqual(cardIds(),['private']);assert.equal(new URL(location.href).searchParams.get('access'),'test-key');
assert.equal(elements.indicator.firstChild.textContent,'1 / 1');
state('');t.setCurrent(0);assert.equal(t.offset(3),-1);assert.equal(t.offset(1),1);
assert.equal(t.geometry().maxSide,Math.min((t.readConfig(cfg).carousel.visibleItems-1)/2,4));assert(t.geometry().scale(0)>=t.geometry().scale(1));
dummy.clientWidth=390;assert(t.geometry().maxSide<=1);dummy.clientWidth=1440;
t.set({...cfg,infiniteCarousel:false},fixture);state('');t.setCurrent(0);assert.equal(t.offset(3),3);
t.set({...cfg,privateAccessKey:''},fixture);assert.equal(state('?access=').eligible.length,4);
t.set({...cfg,defaultCategory:'blogs'},fixture);assert.equal(state('').category,'blogs');t.writeURL('all');assert.equal(new URL(location.href).searchParams.get('category'),'all');
assert.equal(t.readConfig({carousel:{visibleItems:8}}).carousel.visibleItems,7);
assert.deepEqual(plain(t.readCategories([' apps ','apps','edu'])),['apps','edu']);
for(const bad of [null,undefined,[],['apps',7],['apps','all'],'all','', ['  ']])assert.equal(t.readCategories(bad),null);
assert.deepEqual(plain(t.readProjects([...fixture,row('multi','other',1),row('invalid',[],2)]).map(p=>p.id)),['multi','edu-only','legacy','blog','private','inactive','private-inactive']);
console.log('OK: categorías múltiples y antiguas, deduplicación, acceso, filtros, URL, orden, desplazamiento, geometría responsive, imágenes y controles/indicadores con DOM simulado.');
