/* Historical, needs-based screening; not a causal gain or trade-acceptance model. */
const RECOMMEND_FIELD_POS=['C','1B','2B','3B','SS','LF','CF','RF'];
function tradeMetricPackage(players,key){if(!players.length||players.some(p=>!Number.isFinite(p[key])))return null;return players.reduce((s,p)=>s+p[key],0)}
function historicalTradeMetric(p,goal){
 if(['starter','bullpen'].includes(goal)){if(p.position!==1)return 0;if(p.pitcherUsage?.[goal]&&Object.prototype.hasOwnProperty.call(p.pitcherUsage[goal],'sp')){const u=p.pitcherUsage[goal];return u.games===0?0:Number.isFinite(u.sp)?u.sp:null;}const c=p.pitcherUsage?.category;if(!c||c==='mixed')return null;return c===goal?(Number.isFinite(p.pitching)?p.pitching:null):0}
 if(goal==='pitching')return p.position===1?(Number.isFinite(p.pitching)?p.pitching:null):0;
 if(goal==='offense')return p.position===1?0:(Number.isFinite(p.offense)?p.offense:null);
 if(goal==='defense')return p.position===1?0:(Number.isFinite(p.defense)?p.defense:null);
 if(RECOMMEND_FIELD_POS.includes(goal))return p.position===1?0:(p.defenseByPosition? p.defenseByPosition[goal]??null:null);
 throw Error('未知補強目標');
}
function historicalTradeDelta(outgoing,incoming,goal){let total=0;for(const [sign,ps] of [[1,incoming],[-1,outgoing]])for(const p of ps){const value=historicalTradeMetric(p,goal);if(value===null)return null;total+=sign*value}return total;}
function pitcherRoleMatches(p,filter='all'){if(filter==='all')return true;if(p.position!==1||!p.pitcherUsage)return false;return p.pitcherUsage.category===filter}
function historicalNeedContext(players){
 const teams=[...new Set(players.map(p=>p.team).filter(Boolean))],goals=['offense','pitching',...RECOMMEND_FIELD_POS],out={};
 for(const goal of goals){const totals=teams.map(team=>{const relevant=players.filter(p=>p.team===team&&(goal==='pitching'?p.position===1:p.position!==1)),values=relevant.map(p=>historicalTradeMetric(p,goal)),known=values.filter(Number.isFinite);return {team,total:known.length?known.reduce((a,b)=>a+b,0):null,known:known.length,n:values.length}}),mean=totals.some(r=>r.total===null)?null:totals.reduce((a,r)=>a+r.total,0)/teams.length;
 for(const row of totals){out[row.team]??={};out[row.team][goal]={...row,mean,gap:row.total===null||mean===null?null:row.total-mean}}}return out;
}
function assessHistoricalTrade(players,outgoing,incoming,context=historicalNeedContext(players)){
 return [[outgoing.team,[outgoing],[incoming]],[incoming.team,[incoming],[outgoing]]].map(([team,out,inc])=>({team,metrics:Object.entries(context[team]).map(([goal,before])=>{const delta=historicalTradeDelta(out,inc,goal),after=before.gap===null||delta===null?null:before.gap+delta;return {goal,...before,delta,after,worsened:before.gap!==null&&delta!==null&&delta< -1e-9&&after< -1e-9}})}));
}
function recommendTrades(players,{team,otherTeam='',role='hitter',goal='offense',counterGoal='SS',winWin=false,outgoingId='',minimum=50,minOpportunity=20,limit=5,incomingPitcherRole='all',outgoingPitcherRole='all',needsOnly=false,protectGaps=false,excludedIds=[],minGain=0,minCounterGain=0}){
 if(!Number.isFinite(minimum)||minimum<0||!Number.isFinite(minOpportunity)||minOpportunity<0)throw Error('樣本門檻須為非負數');
 if([minGain,minCounterGain].some(x=>!Number.isFinite(x)||x<0))throw Error('最低改善分數須為非負數');
 if(!['hitter','pitcher','mixed'].includes(role))throw Error('未知交易角色');const goals=['offense','pitching','starter','bullpen',...RECOMMEND_FIELD_POS];if(!goals.includes(goal)||winWin&&!goals.includes(counterGoal))throw Error('未知補強目標');
 if([incomingPitcherRole,outgoingPitcherRole].some(r=>!['all','starter','bullpen','mixed'].includes(r)))throw Error('未知投手出賽角色');
 const excluded=new Set(excludedIds);
 const eligible=p=>!excluded.has(p.id)&&(role==='mixed'||(role==='pitcher'?p.position===1:p.position!==1))&&(p.position===1?p.bf:p.pa)>=minimum;
 const own=players.filter(p=>p.team===team&&eligible(p)&&pitcherRoleMatches(p,outgoingPitcherRole)&&(!outgoingId||p.id===outgoingId)),incoming=players.filter(p=>pitcherRoleMatches(p,incomingPitcherRole)&&p.team!==team&&(!otherTeam||p.team===otherTeam)&&eligible(p)),proposals=[];
 const context=historicalNeedContext(players);
 const fitsGoal=(p,g)=>['starter','bullpen'].includes(g)?p.position===1&&p.pitcherUsage?.category===g:g==='pitching'?p.position===1:p.position!==1;for(const inc of incoming){if(!fitsGoal(inc,goal))continue;let best=null;for(const out of own){if(out.id===inc.id||winWin&&!fitsGoal(out,counterGoal))continue;const gain=historicalTradeDelta([out],[inc],goal),counterGain=historicalTradeDelta([inc],[out],counterGoal);
  if(gain===null||gain<=1e-9||gain+1e-9<minGain||winWin&&(counterGain===null||counterGain<=1e-9||counterGain+1e-9<minCounterGain))continue;
  if(RECOMMEND_FIELD_POS.includes(goal)&&(inc.opportunitiesByPosition?.[goal]??0)<minOpportunity)continue;
  if(winWin&&RECOMMEND_FIELD_POS.includes(counterGoal)&&(out.opportunitiesByPosition?.[counterGoal]??0)<minOpportunity)continue;
  const assessment=assessHistoricalTrade(players,out,inc,context);
  if(needsOnly&&!((['starter','bullpen'].includes(goal)||context[team][goal].gap<0)&&(!winWin||['starter','bullpen'].includes(counterGoal)||context[inc.team][counterGoal].gap<0)))continue;
  if(protectGaps&&assessment.some(a=>a.metrics.some(m=>m.worsened)))continue;
  const row={assessment,incoming:inc,outgoing:out,gain,counterGain,offenseDelta:historicalTradeDelta([out],[inc],'offense'),defenseDelta:historicalTradeDelta([out],[inc],'defense'),pitchingDelta:historicalTradeDelta([out],[inc],'pitching'),starterDelta:historicalTradeDelta([out],[inc],'starter'),bullpenDelta:historicalTradeDelta([out],[inc],'bullpen'),goal,counterGoal,winWin};
  // Rank on A's selected metric only. Never sum scores from different metrics.
  if(!best||row.gain>best.gain||row.gain===best.gain&&(winWin&&row.counterGain>best.counterGain||(!winWin||row.counterGain===best.counterGain)&&out.id.localeCompare(best.outgoing.id)<0))best=row;
 }if(best)proposals.push(best)}
 return proposals.sort((a,b)=>b.gain-a.gain||a.incoming.id.localeCompare(b.incoming.id)).slice(0,limit);
}
function pitchingUsageSummary(players,team,minimum=50){
 const ps=players.filter(p=>p.team===team&&p.position===1),known=ps.filter(p=>p.pitcherUsage),summary={team,known:known.length,total:ps.length};
 for(const role of ['starter','bullpen']){const used=known.filter(p=>p.pitcherUsage[role].games>0),pure=used.filter(p=>p.pitcherUsage.category===role),outs=used.reduce((n,p)=>n+p.pitcherUsage[role].outs,0),top3=used.map(p=>p.pitcherUsage[role].outs).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);summary[role]={people:used.length,pure:pure.length,mixed:used.length-pure.length,games:used.reduce((n,p)=>n+p.pitcherUsage[role].games,0),bf:used.reduce((n,p)=>n+p.pitcherUsage[role].bf,0),outs,top3Share:outs?top3/outs:null,qualified:used.filter(p=>p.pitcherUsage[role].bf>=minimum).length,positivePure:pure.filter(p=>Number.isFinite(p.pitching)&&p.pitching>0).length,scoredPure:pure.filter(p=>Number.isFinite(p.pitching)).length,pureSP:pure.some(p=>Number.isFinite(p.pitching))?pure.reduce((n,p)=>n+(Number.isFinite(p.pitching)?p.pitching:0),0):null,roleSP:used.some(p=>Number.isFinite(p.pitcherUsage[role].sp))?used.reduce((n,p)=>n+(Number.isFinite(p.pitcherUsage[role].sp)?p.pitcherUsage[role].sp:0),0):null,roleScored:used.filter(p=>Number.isFinite(p.pitcherUsage[role].sp)).length}}
 return summary;
}
function buildTeamNeeds(players,team,{minimum=50,minOpportunity=20}={}){
 if(!Number.isFinite(minimum)||minimum<0||!Number.isFinite(minOpportunity)||minOpportunity<0)throw Error('分析門檻須為非負數');
 const context=historicalNeedContext(players)[team];if(!context)return null;
 const fields=RECOMMEND_FIELD_POS.map(goal=>{const ps=players.filter(p=>p.team===team&&p.position!==1),opportunity=ps.reduce((n,p)=>n+(p.opportunitiesByPosition?.[goal]??0),0);return {goal,...context[goal],opportunity,experienced:ps.filter(p=>(p.opportunitiesByPosition?.[goal]??0)>=minOpportunity&&(p.opportunitiesByPosition?.[goal]??0)>0&&p.pa>=minimum).length}});
 const gaps=fields.filter(r=>r.gap!==null&&r.gap< -1e-9&&r.opportunity>=minOpportunity).sort((a,b)=>a.gap-b.gap||a.goal.localeCompare(b.goal));
 return {team,offense:context.offense,fields,gaps,usage:pitchingUsageSummary(players,team,minimum),minimum,minOpportunity};
}
function strongestHistoricalNeed(players,team,{role='hitter',minOpportunity=20}={}){
 const c=historicalNeedContext(players)[team];if(!c)return null;
 const goals=role==='pitcher'?['pitching']:RECOMMEND_FIELD_POS;
 return goals.filter(g=>c[g].gap!==null&&c[g].gap< -1e-9&&(g==='pitching'||players.filter(p=>p.team===team).reduce((n,p)=>n+(p.opportunitiesByPosition?.[g]??0),0)>=minOpportunity)).sort((a,b)=>c[a].gap-c[b].gap||a.localeCompare(b))[0]??null;
}
function recommendNeedsTrades(players,opts){
 const goal=opts.goal==='auto'?strongestHistoricalNeed(players,opts.team,opts):opts.goal;if(!goal)return [];
 const teams=[...new Set(players.map(p=>p.team).filter(t=>t&&t!==opts.team&&(!opts.otherTeam||t===opts.otherTeam)))],rows=[];
 const context=historicalNeedContext(players);
 for(const team of teams){const counters=opts.counterGoal!=='auto'?[opts.counterGoal]:['starter','bullpen'].includes(goal)?[...RECOMMEND_FIELD_POS,'offense','pitching'].filter(g=>context[team][g].gap!==null&&context[team][g].gap< -1e-9):[strongestHistoricalNeed(players,team,{...opts,role:'hitter'})];for(const counterGoal of counters){if(!counterGoal||opts.winWin&&goal===counterGoal)continue;rows.push(...recommendTrades(players,{...opts,goal,counterGoal,otherTeam:team}))}}
 // Keep one explanation per pair; compare only the fixed A goal, never cross-model B gains.
 const unique=new Map();for(const row of rows){const k=row.incoming.id+':'+row.outgoing.id;if(!unique.has(k))unique.set(k,row)}rows.splice(0,rows.length,...unique.values());
 return rows.sort((a,b)=>b.gain-a.gain||a.incoming.id.localeCompare(b.incoming.id)).slice(0,opts.limit??5);
}
const TRADE_KEPT_KEY='cpbl-trade-kept-v1';
function readTradeKept(storage,players){const valid=new Set(players.map(p=>p.id)),fallback=players.filter(p=>p.name==='江坤宇').map(p=>p.id);try{const raw=storage.getItem(TRADE_KEPT_KEY);if(raw===null)return {ids:fallback,saved:false,available:true};const ids=JSON.parse(raw);if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'))throw Error('invalid');return {ids:[...new Set(ids.filter(id=>valid.has(id)))],saved:true,available:true}}catch{return {ids:fallback,saved:false,available:false}}}
function writeTradeKept(storage,ids){try{storage.setItem(TRADE_KEPT_KEY,JSON.stringify([...new Set(ids)]));return true}catch{return false}}
if(typeof module!=='undefined')module.exports={readTradeKept,writeTradeKept,buildTeamNeeds,pitchingUsageSummary,strongestHistoricalNeed,recommendNeedsTrades,historicalNeedContext,assessHistoricalTrade,pitcherRoleMatches,tradeMetricPackage,historicalTradeMetric,historicalTradeDelta,recommendTrades};
