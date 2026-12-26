// Solo se solicita en páginas con contenido enriquecido.
function add(to, tag, className='', text='') {
  const elem=document.createElement(tag);
  if(className) elem.className=className;
  elem.textContent=text;
  to.append(elem);
  return elem;
}
function control(to,name,action) {
  const button=add(to,'button','',name);
  button.type='button';
  button.addEventListener('click',action);
  return button;
}

function coinLab(lab) {
  const row=add(lab,'div','lab-buttons');
  const result=add(lab,'output');
  let heads=0,total=0;
  function show(n){
    for(let i=0;i<n;i++) if(Math.random()<.5) heads++;
    total+=n;
    const percent=total?(100*heads/total).toLocaleString('es',{maximumFractionDigits:2}):0;
    result.textContent=total?total+' lanzamientos · '+heads+' caras ('+percent+' %) · '+(total-heads)+' cruces':'Elige cuántas veces lanzar la moneda.';
  }
  for(const n of [1,10,100,1000]) control(row,'Lanzar '+n,()=>show(n));
  control(row,'Reiniciar',()=>{total=heads=0;show(0);});
  show(0);
}
document.querySelectorAll('.coin-lab').forEach(coinLab);

function board(pre,Chess){
  const replay=pre.classList.contains('pgn');
  const source=pre.textContent.trim();
  const game=replay?new Chess():new Chess(source);
  if(replay) game.loadPgn(source);
  const moves=game.history({verbose:true});
  const first=moves[0]?.before||game.fen();
  game.load(first);
  let turned=false,selected=null,step=0;
  const panel=document.createElement('section');
  panel.className='chess-example';
  panel.setAttribute('aria-label',replay?'Reproducción de partida':'Tablero interactivo');
  const grid=add(panel,'div','board');
  const notice=add(panel,'output');
  const buttons=add(panel,'div','lab-buttons');
  const start=control(buttons,'Inicio',()=>{game.load(first);selected=null;step=0;paint();});
  const prev=control(buttons,replay?'Anterior':'Deshacer',()=>{
    if(game.undo() && replay) step--;
    selected=null;paint();
  });
  const next=replay?control(buttons,'Siguiente',()=>{
    if(step<moves.length){game.move(moves[step].san);step++;paint();}
  }):null;
  control(buttons,'Girar',()=>{turned=!turned;paint();});
  const promotion=add(panel,'div','lab-buttons');
  const symbols={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
  const names={k:'rey',q:'dama',r:'torre',b:'alfil',n:'caballo',p:'peón'};
  const promote=(from,to,piece)=>{
    game.move({from,to,promotion:piece}); selected=null;paint(to);
  };
  function choose(pos) {
    if(replay) return;
    if(selected){
      const legal=game.moves({square:selected,verbose:true}).find(m=>m.to===pos);
      if(legal){
        if(legal.promotion){
          promotion.replaceChildren();
          const from=selected;
          for(const type of ['q','r','b','n']) control(promotion,'Coronar · '+names[type],()=>promote(from,pos,type));
          promotion.querySelector('button').focus();
          return;
        }
        game.move({from:selected,to:pos});
        selected=null;paint(pos);return;
      }
    }
    selected=selected!==pos && game.get(pos)?.color===game.turn()?pos:null;
    paint(pos);
  }
  function paint(focus){
    grid.replaceChildren();
    promotion.replaceChildren();
    let destination;
    const targets=selected?new Set(game.moves({square:selected,verbose:true}).map(m=>m.to)):new Set();
    for(let i=0;i<64;i++){
      const index=turned?63-i:i, x=index%8, y=Math.floor(index/8);
      const pos='abcdefgh'[x]+(8-y);
      const piece=game.get(pos);
      const square=add(grid,replay?'span':'button','square'+((x+y)%2?' shade':''));
      if(!replay) square.addEventListener('click',()=>choose(pos));
      const color=piece?.color==='w'?'blancas':'negras';
      const text=pos+(piece?', '+names[piece.type]+' de '+color:'')+(targets.has(pos)?', destino válido':'');
      square.setAttribute('aria-label',text);
      if(replay) square.setAttribute('role','img');
      if(selected===pos)square.classList.add('selected');
      if(targets.has(pos))square.classList.add('target');
      if(piece){
        square.textContent=symbols[piece.type];
        if(piece.color==='w')square.classList.add('white');
      }
      if(i%8===7||i>=56) add(square,'small','',pos);
      if(pos===focus) destination=square;
    }
    const turn=game.turn()==='w'?'blancas':'negras';
    let status=game.isCheckmate()?'Jaque mate':game.isStalemate()?'Ahogado':'Turno de '+turn;
    if(selected)status=selected+' · '+targets.size+' destinos posibles';
    notice.textContent=replay?step+' / '+moves.length+' · '+(moves[step-1]?.san || 'Posición inicial')+' · '+status:status;
    start.disabled=prev.disabled=!game.history().length;
    if(next)next.disabled=step>=moves.length;
    destination?.focus({preventScroll:true});
  }
  paint();
  pre.replaceWith(panel);
  const detail=add(panel,'details');
  add(detail,'summary','',replay?'Ver PGN':'Ver posición FEN inicial');
  add(detail,'code','',source);
}
async function chessWidgets(){
  const examples=document.querySelectorAll('pre.fen,pre.pgn');
  if(!examples.length) return;
  const {Chess}=await import('../vendor/chess/chess.js');
  for(const example of examples){
    try{ board(example,Chess); }
    catch { example.title='Comprueba la posición o la partida'; }
  }
}
chessWidgets();

async function diagrams(){
  if(!window.mermaid) return;
  mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'neutral',fontFamily:'DM, sans-serif',
    flowchart:{htmlLabels:false,useMaxWidth:true}});
  let i=0;
  for(const pre of document.querySelectorAll('pre.mermaid')){
    try{
      const {svg}=await mermaid.render('diagram'+(++i),pre.textContent);
      const el=document.createElement('div');
      el.className='mermaid-render';
      el.innerHTML=svg;
      pre.replaceWith(el);
      const d=add(el,'details');
      add(d,'summary','','Ver descripción del diagrama');
      pre.classList.remove('mermaid');
      d.append(pre);
    }catch{pre.title='Comprueba la sintaxis de Mermaid';}
  }
}
function initMedia(){
  if (window.katex) for(const node of document.querySelectorAll('span.math')){
    katex.render(node.textContent,node,{displayMode:node.classList.contains('display'),throwOnError:false,trust:false});
  }
  diagrams();
}
if (document.readyState==='complete') initMedia(); else window.addEventListener('DOMContentLoaded',initMedia,{once:true});
