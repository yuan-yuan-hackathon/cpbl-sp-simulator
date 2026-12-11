/* Lineup chain port of work/lineup_sp/chain.py and legacy/explain_sp.py. */
(function(root){
'use strict';
const S=24,B=9,N=S*B,K=8,C=10;
function player(m,role,id){const p=m.players[role].find(p=>p.id===id);return p?{...p,fallback:false}:{rates:m.center.slice(role==='pitcher'?4:0,role==='pitcher'?8:4),fallback:id!=null};}
function probs(m,b,p,s){const z=[...b.rates,...p.rates].map((v,i)=>(v-m.center[i])/m.scale[i]);const scores=m.coef.map((w,k)=>m.allowed[s][k]?m.bias[k]+w[s]+z.reduce((a,v,i)=>a+v*w[24+i],0):-Infinity);const top=Math.max(...scores),mass=scores.map(x=>Math.exp(x-top)),sum=mass.reduce((a,v)=>a+v,0);if(!Number.isFinite(sum)||sum<=0)throw Error('Invalid outcome probabilities');return mass.map(v=>v/sum);}
function linearSolve(A,R){ // partial pivot Gaussian elimination, ten RHS
 for(let k=0;k<N;k++){let p=k;for(let i=k+1;i<N;i++)if(Math.abs(A[i][k])>Math.abs(A[p][k]))p=i;if(Math.abs(A[p][k])<1e-14)throw Error('Singular chain');[A[k],A[p]]=[A[p],A[k]];[R[k],R[p]]=[R[p],R[k]];for(let i=k+1;i<N;i++){const f=A[i][k]/A[k][k];if(f===0)continue;A[i][k]=0;for(let j=k+1;j<N;j++)A[i][j]-=f*A[k][j];for(let j=0;j<C;j++)R[i][j]-=f*R[k][j];}}
 for(let i=N-1;i>=0;i--)for(let j=0;j<C;j++){let v=R[i][j];for(let k=i+1;k<N;k++)v-=A[i][k]*R[k][j];R[i][j]=v/A[i][i];}return R;
}
function solve(m,P){if(P.length!==B||P.some(b=>b.length!==S||b.some(s=>s.length!==K)))throw Error('Expected 9 x 24 x 8 probabilities');const A=Array.from({length:N},(_,i)=>{const r=new Float64Array(N);r[i]=1;return r;}),R=Array.from({length:N},()=>new Float64Array(C));for(let b=0;b<B;b++){const next=(b+1)%B;for(let s=0;s<S;s++){const i=b*S+s;for(let k=0;k<K;k++){const q=P[b][s][k],t=m.transitions[s][k];if(t.reduce((a,v)=>a+v,0)<.5&&q>1e-12)throw Error('Probability on missing transition');R[i][0]+=q*m.runs[s][k];R[i][1+next]+=q*t[S];for(let j=0;j<S;j++)A[i][next*S+j]-=q*t[j];}}}const X=linearSolve(A,R);return {W:Array.from({length:B},(_,b)=>Array.from({length:S},(_,s)=>X[b*S+s][0])),L:Array.from({length:B},(_,b)=>Array.from({length:S},(_,s)=>Array.from(X[b*S+s].slice(1))))};}
function gameRuns(W,L,innings=9,leadoff=0){let d=Array(B).fill(0);d[leadoff]=1;let total=0;for(let i=0;i<innings;i++){const next=Array(B).fill(0);for(let b=0;b<B;b++){total+=d[b]*W[b][0];for(let j=0;j<B;j++)next[j]+=d[b]*L[b][0][j];}d=next;}return total;}
function evaluate(m,ids,pitcherId){if(ids.length!==B)throw Error('Nine batters required');const p=player(m,'pitcher',pitcherId),batters=ids.map(id=>player(m,'batter',id));const P=batters.map(b=>Array.from({length:S},(_,s)=>probs(m,b,p,s)));const {W,L}=solve(m,P);return {P,W,L,runs:gameRuns(W,L),fallbackBatters:ids.filter((id,i)=>batters[i].fallback),fallbackPitcher:p.fallback};}
const api={player,probs,solve,gameRuns,evaluate};if(typeof module==='object'&&module.exports)module.exports=api;else root.LineupEngine=api;
})(typeof globalThis==='object'?globalThis:this);
