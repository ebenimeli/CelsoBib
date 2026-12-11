/* Shared, resolution-independent rules. No DOM or clock dependencies. */
'use strict';
const TriangleRules = (() => {
  const EPS = 1e-10;
  const edgeKey = (a,b) => a < b ? `${a}:${b}` : `${b}:${a}`;
  const triangleKey = (a,b,c) => [a,b,c].sort((x,y) => x-y).join(':');
  const cross = (a,b,c) => (b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u);
  const sign = x => Math.abs(x) <= EPS ? 0 : Math.sign(x);
  const onSegment = (a,b,p) => sign(cross(a,b,p)) === 0 &&
    p.u >= Math.min(a.u,b.u)-EPS && p.u <= Math.max(a.u,b.u)+EPS &&
    p.v >= Math.min(a.v,b.v)-EPS && p.v <= Math.max(a.v,b.v)+EPS;
  function conflict(points,a,b,c,d) {
    const p=points[a], q=points[b], r=points[c], s=points[d];
    if (Math.max(p.u,q.u)+EPS < Math.min(r.u,s.u) || Math.max(r.u,s.u)+EPS < Math.min(p.u,q.u) ||
        Math.max(p.v,q.v)+EPS < Math.min(r.v,s.v) || Math.max(r.v,s.v)+EPS < Math.min(p.v,q.v)) return false;
    if (edgeKey(a,b) === edgeKey(c,d)) return true;
    if (a===c || a===d || b===c || b===d) {
      // A shared endpoint is legal, unless the segments overlap beyond it.
      return (c!==a && c!==b && onSegment(p,q,r)) || (d!==a && d!==b && onSegment(p,q,s)) ||
        (a!==c && a!==d && onSegment(r,s,p)) || (b!==c && b!==d && onSegment(r,s,q));
    }
    const x=sign(cross(p,q,r)), y=sign(cross(p,q,s)), z=sign(cross(r,s,p)), w=sign(cross(r,s,q));
    return (x*y<0 && z*w<0) || (!x && onSegment(p,q,r)) || (!y && onSegment(p,q,s)) ||
      (!z && onSegment(r,s,p)) || (!w && onSegment(r,s,q));
  }
  function throughPoint(points,a,b) {
    const p=points[a],q=points[b];
    for (let c=0;c<points.length;c++) {
      if(c===a || c===b) continue;
      const r=points[c];
      if(r.u < Math.min(p.u,q.u)-EPS || r.u > Math.max(p.u,q.u)+EPS ||
         r.v < Math.min(p.v,q.v)-EPS || r.v > Math.max(p.v,q.v)+EPS) continue;
      if(onSegment(p,q,r)) return true;
    }
    return false;
  }
  function initialMoves(points) {
    const moves=new Map();
    for(let a=0;a<points.length;a++) for(let b=a+1;b<points.length;b++) {
      if (!throughPoint(points,a,b)) moves.set(edgeKey(a,b),{a,b});
    }
    return moves;
  }
  function validate(state,a,b) {
    if (!Number.isInteger(a) || !Number.isInteger(b) || !state.points[a] || !state.points[b]) return 'Choose two board points.';
    if(a===b) return 'Choose two different points.';
    if(state.edges.has(edgeKey(a,b))) return 'These points are already connected.';
    if(state.moves.has(edgeKey(a,b))) return null;
    if(throughPoint(state.points,a,b)) return 'A line cannot pass through another point.';
    return 'Lines cannot cross or overlap.';
  }
  function completed(state,a,b) {
    const result=[];
    for(const c of state.adjacency[a]) {
      if(!state.adjacency[b].has(c) || sign(cross(state.points[a],state.points[b],state.points[c]))===0) continue;
      if(!state.triangles.has(triangleKey(a,b,c))) result.push(c);
    }
    return result;
  }
  function place(state,a,b,owner,now) {
    if(validate(state,a,b)) return null;
    const closed=completed(state,a,b);
    for(const c of closed) state.triangles.set(triangleKey(a,b,c),{ids:[a,b,c],owner,createdAt:now});
    state.edges.set(edgeKey(a,b),{a,b,owner});
    state.adjacency[a].add(b); state.adjacency[b].add(a);
    state.scores[owner]+=closed.length;
    // Legal moves can only disappear, never reappear, as edges are added.
    for(const [key,m] of state.moves) if(conflict(state.points,a,b,m.a,m.b)) state.moves.delete(key);
    return closed.length;
  }
  // Evaluate captures first. Otherwise minimise the largest available reply,
  // then the sum of reply captures. Evaluate only affected wedges + existing
  // threats; do not clone the full game for each hypothetical edge.
  function strategy(state, solo=false) {
    const candidates=[...state.moves.values()];
    const threats=new Map();
    let maxCapture=0;
    for(const m of candidates) {
      m.capture=completed(state,m.a,m.b).length;
      if(m.capture) threats.set(edgeKey(m.a,m.b),m);
      maxCapture=Math.max(maxCapture,m.capture);
    }
    const eligible=candidates.filter(m=>m.capture===maxCapture);
    const score = m => {
      const newThreats=new Map();
      const add=(a,b)=>{
        const key=edgeKey(a,b), next=state.moves.get(key);
        if(!next || conflict(state.points,m.a,m.b,a,b)) return;
        if(sign(cross(state.points[m.a],state.points[m.b],state.points[a===m.a || a===m.b ? b : a]))===0) return;
        newThreats.set(key,(newThreats.get(key)||0)+1);
      };
      for(const c of state.adjacency[m.a]) add(m.b,c);
      for(const c of state.adjacency[m.b]) add(m.a,c);
      let max=0,total=0;
      for(const [key,t] of threats) {
        if(conflict(state.points,m.a,m.b,t.a,t.b)) continue;
        const count=t.capture+(newThreats.get(key)||0);
        max=Math.max(max,count); total+=count; newThreats.delete(key);
      }
      for(const count of newThreats.values()) {max=Math.max(max,count);total+=count;}
      // A capture retains the turn, so future captures help the machine.
      const direction=(solo || m.capture>0)?1:-1;
      return [direction*max,direction*total];
    };
    return {eligible,score};
  }
  return {edgeKey,triangleKey,conflict,throughPoint,initialMoves,validate,completed,place,strategy};
})();
if(typeof module!=='undefined' && module.exports) module.exports=TriangleRules;
