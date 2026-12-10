(function(root){'use strict';
function search(ids,score,{mode='quick',progress=()=>{},limit=5}={}){
 if(ids.length!==9||!['quick','exact'].includes(mode))throw Error('Invalid search configuration');
 const memo=new Map(),top=[],slots=Array.from({length:9},()=>Array(9).fill(null));let calls=0;
 function visit(o){const key=JSON.stringify(o.map(i=>ids[i]));if(memo.has(key))return memo.get(key);const runs=score(o);if(!Number.isFinite(runs))throw Error('Nonfinite score');const row={order:o.map(i=>ids[i]),runs};memo.set(key,runs);calls++;top.push(row);top.sort((a,b)=>b.runs-a.runs);if(top.length>limit)top.pop();for(let j=0;j<9;j++){for(let i=0;i<9;i++)if(ids[i]===ids[o[j]])slots[i][j]=Math.max(slots[i][j]??-Infinity,runs);}if(calls%32===0)progress(calls);return runs;}
 const initial=Array.from({length:9},(_,i)=>i),baseline=visit(initial);
 if(mode==='exact'){function perm(o,remaining){if(!remaining.length){visit(o);return;}const seen=new Set();for(const i of remaining){if(seen.has(ids[i]))continue;seen.add(ids[i]);perm([...o,i],remaining.filter(j=>j!==i));}}perm([],initial);}
 else {for(const seed of [initial,[...initial].reverse()]){let cur=[...seed],v=visit(cur);for(let round=0;round<12;round++){let best=cur,bv=v;for(let i=0;i<9;i++)for(let j=i+1;j<9;j++){const o=[...cur];[o[i],o[j]]=[o[j],o[i]];const x=visit(o);if(x>bv+1e-12){bv=x;best=o;}}if(best===cur)break;cur=best;v=bv;}}}
 return {baseline,top,calls,mode,slots};
}
function modelSearch(engine,model,ids,pitcher,opts){const p=engine.player(model,'pitcher',pitcher),P=ids.map(id=>Array.from({length:24},(_,s)=>engine.probs(model,engine.player(model,'batter',id),p,s)));return search(ids,o=>{const {W,L}=engine.solve(model,o.map(i=>P[i]));return engine.gameRuns(W,L);},opts);}
const api={search,modelSearch};if(typeof module==='object'&&module.exports)module.exports=api;else root.OrderSearch=api;
})(globalThis);
