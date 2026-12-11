(function(root){'use strict';
function evaluate(E,m,s,games=120){
 if(!Number.isFinite(games)||games<=0)throw Error('賽季場數不正確');
 const check=(ids,role)=>{if(ids.length!==9||new Set(ids.filter(x=>x!==null)).size!==ids.filter(x=>x!==null).length)throw Error('打線必須九人且不得重複');for(const id of ids)if(id!==null&&!m.players[role].some(p=>p.id===id))throw Error('缺少模型球員：'+id);};
 check(s.before,'batter');check(s.after,'batter');
 const before=E.evaluate(m,s.before,null).runs,after=E.evaluate(m,s.after,null).runs;
 const batting=(after-before)*games;const moves=(s.pitching||[]).map(p=>{if(!Number.isFinite(p.ip)||p.ip<=0||p.out===p.in)throw Error('投手替換及局數必須有效');for(const id of [p.out,p.in])if(id!==null&&!m.players.pitcher.some(q=>q.id===id))throw Error('缺少投手能力：'+id);const opposition=Array(9).fill(null);const old=E.evaluate(m,opposition,p.out).runs,now=E.evaluate(m,opposition,p.in).runs;return {...p,old,now,saved:(old-now)*p.ip/9};});
 const pitching=moves.reduce((a,p)=>a+p.saved,0);if(![before,after,batting,pitching].every(Number.isFinite))throw Error('模型輸出無效');return {before,after,batting,pitching,net:batting+pitching,moves};
}const api={evaluate};if(typeof module==='object'&&module.exports)module.exports=api;else root.TradeScenario=api;})(globalThis);
