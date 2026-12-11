(function(root){'use strict';
const POS=['C','1B','2B','3B','SS','LF','CF','RF','DH'];
function create(E,m,d,progress=()=>{}){
 if(d.schema!==1||d.games!==120||Object.keys(d.teams).length!==6)throw Error('歷史資料版本或球隊數不符');
 const cache=new Map();let calls=0;const p=d.players;const fallback=new Set();
 const runs=(ids,pid)=>{const key=JSON.stringify([ids,pid]);if(!cache.has(key)){const value=E.evaluate(m,ids,pid);for(const id of value.fallbackBatters||[])fallback.add(id);if(value.fallbackPitcher)fallback.add(pid);const r=value.runs;if(!Number.isFinite(r))throw Error('模型輸出無效');cache.set(key,r);calls++;progress({calls});}return cache.get(key);};
 const ra9=(team,id)=>{const others=Object.keys(d.teams).sort().filter(t=>t!==team);return others.reduce((sum,t)=>sum+runs(d.teams[t].representative,id),0)/others.length;};
 const owns=(team,id)=>p[id]?.kind==='pitcher'?Object.hasOwn(p[id].usage,team):p[id]?.battingTeams.includes(team);
 function side(team,send,receive){
  if(!d.teams[team])throw Error('未知球隊');
  const all=[...send,...receive];if(new Set(all).size!==all.length)throw Error('球員重複');
  for(const id of all)if(!['batter','pitcher'].includes(p[id]?.kind))throw Error('不支援球員 '+id);
  for(const id of send)if(!owns(team,id))throw Error('送出球員不屬於 '+team);
  for(const id of receive)if(p[id].teams.includes(team))throw Error('換入球員曾效力 '+team);
  const t=d.teams[team],nine=t.nine,positions=t.positions;
  if(nine.length!==9||new Set(nine).size!==9||positions.length!==9||new Set(positions).size!==9||positions.some(q=>!POS.includes(q)))throw Error('位置九人資料不合法');
  const moves=[],replaced=[],taken=new Set();let pitching=0;
  const sentP=send.filter(id=>p[id].kind==='pitcher');
  function pitchMove(id,target,rule){const ip=p[target].usage[team].outs/3,old=ra9(team,target),now=ra9(team,id),saved=(old-now)*ip/9;pitching+=saved;moves.push({kind:'pitcher',in:id,replaces:target,rule,role:p[target].role,ip,old,now,saved});}
  for(const id of receive.filter(x=>p[x].kind==='pitcher')){
    const role=p[id].role;let target=sentP.find(x=>!taken.has(x)&&p[x].role===role),rule='同角色送出投手';
    if(!target){const pool=(d.usageOrder||Object.keys(p)).filter(x=>p[x].usage?.[team]?.outs>=30&&!send.includes(x)&&!taken.has(x)&&p[x].role===role);if(!pool.length)throw Error(team+' 無符合條件的 '+role+' 投手');target=pool.reduce((a,b)=>ra9(team,b)>ra9(team,a)?b:a);rule='同角色至少10局、RA9最高';}
    taken.add(target);replaced.push(target);pitchMove(id,target,rule);
  }
  for(const id of sentP)if(!taken.has(id))pitchMove(null,id,'送出後由聯盟平均補足');
  const base=nine.map(id=>send.includes(id)?null:id),incoming=receive.filter(id=>p[id].kind==='batter');let best=null,tried=0;
  function walk(i,arr,used,slots){if(i===incoming.length){const score=runs(arr,null);tried++;if(!best||score>best.score)best={score,arr:arr.slice(),slots:slots.slice()};return;}
   const id=incoming[i];for(const q of Object.keys(p[id].positions)){const j=positions.indexOf(q);if(j<0||used.has(j))continue;const next=arr.slice();next[j]=id;used.add(j);walk(i+1,next,used,[...slots,j]);used.delete(j);}}
  walk(0,base,new Set(),[]);if(!best)throw Error(team+' 換入打者無法配置不重複的歷史先發守位');
  incoming.forEach((id,i)=>{const j=best.slots[i],old=nine[j];if(!send.includes(old))replaced.push(old);moves.push({kind:'batter',in:id,replaces:old,position:positions[j],slot:j+1,rule:'歷史先發守位聯合搜尋'});});
  for(const id of send.filter(x=>p[x].kind==='batter')){const j=nine.indexOf(id);if(j<0)moves.push({kind:'batter',in:null,replaces:id,rule:'不在位置九人，打線不變'});else if(!best.slots.includes(j))moves.push({kind:'batter',in:null,replaces:id,position:positions[j],slot:j+1,rule:'送出後由聯盟平均補足'});}
  const before=runs(nine,null),after=best.score,batting=(after-before)*d.games,ids=[...new Set([...all,...replaced])];
  const supplements=Object.fromEntries(Object.entries(d.supplements||{}).map(([k,v])=>[k,v===null?null:ids.filter(id=>k!=='running'||p[id].kind==='batter').map(id=>({id,name:p[id].name,value:v[id]??null}))]));
  return {team,before,after,batting,pitching,net:batting+pitching,nineBefore:nine,nineAfter:best.arr,positions,starts:t.starts,moves,tried,supplements};
 }
 function trade(a,b,send,receive){if(a===b||!send.length||!receive.length)throw Error('需兩個不同球隊且雙方均送出球員');return {sides:[side(a,send,receive),side(b,receive,send)],calls,fallback:[...fallback]};}
 return {trade,side,runs};
}
const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.TradeAuto=api;
})(globalThis);
