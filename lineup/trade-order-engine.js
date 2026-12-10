(function(root){'use strict';
function summarize(side,a,b,games=120){
 const base=side.batting, pitching=side.pitching;
 if(![base,pitching,a.baseline,b.baseline,a.top[0]?.runs,b.top[0]?.runs].every(Number.isFinite))throw Error('Invalid optimization results');
 if(Math.abs((b.baseline-a.baseline)*games-base)>1e-6)throw Error('原始交易與搜尋引擎得分不一致');
 const before=a.top[0].runs,after=b.top[0].runs;
 if(before<a.baseline-1e-10||after<b.baseline-1e-10)throw Error('搜尋結果低於原始打線');
 const batting=(after-before)*games, orderA=(before-a.baseline)*games,orderB=(after-b.baseline)*games;
 return {team:side.team,baseBatting:base,baseNet:base+pitching,pitching,before,after,batting,net:batting+pitching,orderA,orderB,interaction:orderB-orderA,a,b};
}
function optimize(sides,search,mode='quick',progress=()=>{}){const cache=new Map();return sides.map((s,i)=>{const get=(ids,side)=>{const key=JSON.stringify(ids);if(!cache.has(key))cache.set(key,search(ids,{mode,progress:calls=>progress({team:s.team,index:i,side,calls})}));return cache.get(key);};return summarize(s,get(s.a,'A'),get(s.b,'B'));});}
const api={summarize,optimize};if(typeof module==='object'&&module.exports)module.exports=api;else root.TradeOrder=api;
})(globalThis);
