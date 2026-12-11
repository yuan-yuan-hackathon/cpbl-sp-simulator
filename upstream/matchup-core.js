/* Historical selector and independent lineup validator. No validator feedback enters ranking. */
(function(root){
'use strict';
function screen(cases,{team='',opponent='',partner='',pitcher='',excludedNames=[],minimumPA=8,minimumBF=15}={}){
 const kept=new Set(excludedNames);
 return cases.filter(r=>(!team||r.A===team)&&(!opponent||r.B===opponent)&&(!partner||r.C===partner)&&(!pitcher||r.B_pitcher_id===pitcher)&&!kept.has(r.hitter)&&!kept.has(r.pitcher)&&r.hitter_PA_vs_target>=minimumPA&&r.pitcher_BF_vs_B>=minimumBF).sort((a,b)=>a.screen_rank-b.screen_rank);
}
function advance(dist,chain){return chain.next[0].map((_,j)=>dist.reduce((n,p,i)=>n+p*chain.next[i][j],0))}
function inning(dist,chain){return dist.reduce((n,p,i)=>n+p*chain.runs[i],0)}
function offense(chains,keys,targetInnings){let d=[1,0,0,0,0,0,0,0,0],runs=0;for(let i=0;i<9;i++){const c=chains[keys[i<targetInnings?0:1]];runs+=inning(d,c);d=advance(d,c)}return runs}
function validate(row,chains,{targetInnings=5,reliefExposure=1,entryInning=7}={}){
 if(!Number.isInteger(targetInnings)||targetInnings<1||targetInnings>9||!Number.isInteger(entryInning)||entryInning<1||entryInning>9||!Number.isFinite(reliefExposure)||reliefExposure<0||reliefExposure>2)throw Error('局數設定不符範圍');
 if(row.validation_status!=='evaluated')return {status:'not_verifiable',reason:row.reason};
 const k=row.chain_keys;let d=[1,0,0,0,0,0,0,0,0];for(let i=1;i<entryInning;i++)d=advance(d,chains[k.B_neutral]);
 const value={status:'evaluated',targetInnings,reliefExposure,entryInning};
 for(const side of ['A','C']){value[side+'_offense_before']=offense(chains,k[side+'_before'],targetInnings);value[side+'_offense_after']=offense(chains,k[side+'_after'],targetInnings);value[side+'_offense_change']=value[side+'_offense_after']-value[side+'_offense_before'];}
 value.A_pitching_gain=(inning(d,chains[k.A_old])-inning(d,chains[k.incoming]))*reliefExposure;
 value.C_pitching_gain=(inning(d,chains[k.incoming])-inning(d,chains[k.C_replacement]))*reliefExposure;
 for(const side of ['A','C'])value[side+'_net_runs']=value[side+'_offense_change']+value[side+'_pitching_gain'];
 value.both_positive=value.A_net_runs>0&&value.C_net_runs>0;return value;
}
function gameSlotPA(chains,key,slot){
 const c=chains[key];if(!c.pa_by_slot)throw Error('年度機會資料尚未更新，請重新整理');
 let d=[1,0,0,0,0,0,0,0,0],count=0;
 for(let i=0;i<9;i++){count+=d.reduce((n,p,b)=>n+p*c.pa_by_slot[b][slot],0);d=advance(d,c)}
 return count;
}
function comparisonInning(chains,neutralKey,beforeKey,afterKey,entryInning){
 let d=[1,0,0,0,0,0,0,0,0];for(let i=1;i<entryInning;i++)d=advance(d,chains[neutralKey]);
 return inning(d,chains[beforeKey])-inning(d,chains[afterKey]);
}
function allocateOuts(pool,total,capacity,weight){
 if(!Number.isInteger(total)||total<0)throw Error('分配機會須為非負整數出局數');
 const rows=pool.map(p=>({player_id:p.player_id,assigned_outs:0,capacity_outs:Math.max(0,Math.floor(capacity(p))),weight:Math.max(0,weight(p))}));
 for(let i=0;i<total;i++){
  let best=null;for(const r of rows){if(r.assigned_outs>=r.capacity_outs||r.weight<=0)continue;
   const priority=(r.assigned_outs+1)/r.weight;if(!best||priority<best.priority-1e-12||Math.abs(priority-best.priority)<1e-12&&r.player_id<best.row.player_id)best={row:r,priority};}
  if(!best)break;best.row.assigned_outs++;
 }
 return {rows,covered_outs:rows.reduce((sum,r)=>sum+r.assigned_outs,0),required_outs:total};
}
function validateSeason(row,chains,{entryInning=7,maxGrowth=.2,maxExtraIP=5,maxSeasonIP=70}={}){
 if(!Number.isInteger(entryInning)||entryInning<1||entryInning>9)throw Error('上場局次須為 1–9');
 if(row.validation_status!=='evaluated')return {status:'not_verifiable',reason:row.reason};
 if(!Number.isFinite(maxGrowth)||maxGrowth<0||maxGrowth>1||!Number.isInteger(maxExtraIP)||maxExtraIP<0||maxExtraIP>15||!Number.isInteger(maxSeasonIP)||maxSeasonIP<1||maxSeasonIP>100)throw Error('牛棚分攤上限不符範圍');
 const n=row.season_opportunities;if(!n)throw Error('缺少原隊單季機會');
 if(![n.hitter_PA,n.hitter_target_PA,n.pitcher_outs,n.pitcher_target_outs].every(x=>Number.isFinite(x)&&x>=0)||n.hitter_target_PA>n.hitter_PA||n.pitcher_target_outs>n.pitcher_outs)throw Error('原隊機會分布不符範圍');
 const k=row.chain_keys,v={status:'evaluated',scope:'season',entryInning,opportunities:{...n},components:{},equivalent_games:{}};
 for(const side of ['A','C']){
  if(side==='C'&&row.C_offense_scenarios)continue;
  v[side+'_offense_change']=0;v.equivalent_games[side]={};
  const slot=(side==='A'?row.A_hitter_slot:row.C_hitter_slot)-1;
  for(const [context,index,pa] of [['target',0,n.hitter_target_PA],['other',1,n.hitter_PA-n.hitter_target_PA]]){
   const before=k[side+'_before'][index],after=k[side+'_after'][index],beforePA=gameSlotPA(chains,before,slot);
   if(!(beforePA>0))throw Error('模型打席數須大於零');
   const beforeRuns=offense(chains,[before,before],9),afterRuns=offense(chains,[after,after],9),games=pa/beforePA;
   const delta=(afterRuns-beforeRuns)*games;
   v.components[side+'_offense_'+context]=delta;v[side+'_offense_change']+=delta;
   v.equivalent_games[side][context]={historical_PA:pa,before_PA_per_game:beforePA,games,after_expected_PA:gameSlotPA(chains,after,slot)*games};
  }
 }
 if(row.C_offense_scenarios){
  if(n.hitter_target_PA!==0)throw Error('Multi-lineup PA allocation currently supports league-average surplus scenarios only');
  let allocated=0,gain=0;v.equivalent_games.C={};
  for(let j=0;j<row.C_offense_scenarios.length;j++){
   const s=row.C_offense_scenarios[j],pa=s.allocated_PA;if(!Number.isFinite(pa)||pa<0||pa>s.capacity_PA)throw Error('Replacement batting opportunities exceed original player PA');
   const before=k.C_before[1],after=s.after_chain,slot=s.C_hitter_slot-1,denominator=gameSlotPA(chains,before,slot),games=pa/denominator;
   gain+=(offense(chains,[after,after],9)-offense(chains,[before,before],9))*games;allocated+=pa;
   v.equivalent_games.C[j]={historical_PA:pa,before_PA_per_game:denominator,games,after_expected_PA:gameSlotPA(chains,after,slot)*games};
  }
  if(allocated>n.hitter_PA)throw Error('Allocated batting opportunities exceed incoming hitter workload');
  v.batting_workload={C:{required_PA:n.hitter_PA,covered_PA:allocated,missing_PA:n.hitter_PA-allocated}};
  v.C_offense_change=gain;v.components.C_offense_target=0;v.components.C_offense_other=gain;
 }
 if(!row.season_roster)throw Error('缺少剩餘牛棚資料，不能假設由單一投手接完');
 const aPool=row.season_roster.A_pool.players,cPool=row.season_roster.C_pool.players;
 const aTarget=allocateOuts(aPool,n.pitcher_target_outs,p=>p.target_outs,p=>p.target_outs);
 const aOther=allocateOuts(aPool,n.pitcher_outs-n.pitcher_target_outs,p=>p.original_outs-p.target_outs,p=>p.original_outs-p.target_outs);
 const cTotal=allocateOuts(cPool,n.pitcher_outs,p=>Math.min(p.original_outs*maxGrowth,maxExtraIP*3,Math.max(0,maxSeasonIP*3-p.original_outs)),p=>p.original_outs);
 const cTargetRequired=n.pitcher_outs?Math.floor(n.pitcher_target_outs*cTotal.covered_outs/n.pitcher_outs):0;
 const cTarget=allocateOuts(cPool,cTargetRequired,p=>cTotal.rows.find(x=>x.player_id===p.player_id).assigned_outs,p=>cTotal.rows.find(x=>x.player_id===p.player_id).assigned_outs);
 const get=(list,pid)=>list.rows.find(x=>x.player_id===pid).assigned_outs;
 v.allocation_limits={maxGrowth,maxExtraIP,maxSeasonIP,rule:'Manual scenario caps, not medically validated safety limits; allocate by original innings only, never model gain.'};
 v.workload={A:{required_outs:n.pitcher_outs,covered_outs:aTarget.covered_outs+aOther.covered_outs},C:{required_outs:n.pitcher_outs,covered_outs:cTotal.covered_outs}};
 for(const side of ['A','C'])v.workload[side].missing_outs=v.workload[side].required_outs-v.workload[side].covered_outs;
 v.allocations={};
 for(const [side,pool] of [['A',aPool],['C',cPool]]){
  let targetGain=0,otherGain=0;v.allocations[side]=[];
  for(const p of pool){
   const target=side==='A'?get(aTarget,p.player_id):get(cTarget,p.player_id);
   const other=side==='A'?get(aOther,p.player_id):get(cTotal,p.player_id)-target;
   const t0=side==='A'?p.target_chain:k.incoming,t1=side==='A'?k.incoming:p.target_chain;
   const l0=side==='A'?p.other_chain:k.league_incoming,l1=side==='A'?k.league_incoming:p.other_chain;
   targetGain+=comparisonInning(chains,k.B_neutral,t0,t1,entryInning)*target/3;
   otherGain+=comparisonInning(chains,k.league_neutral,l0,l1,entryInning)*other/3;
   const delta=target+other,sign=side==='A'?-1:1;
   v.allocations[side].push({player_id:p.player_id,name:p.name,original_outs:p.original_outs,assigned_outs:delta,target_outs:target,other_outs:other,after_outs:p.original_outs+sign*delta,capacity_outs:side==='C'?cTotal.rows.find(x=>x.player_id===p.player_id).capacity_outs:p.original_outs});
  }
  v.components[side+'_pitching_target']=targetGain;v.components[side+'_pitching_other']=otherGain;
  v[side+'_covered_pitching_gain']=targetGain+otherGain;
  v[side+'_pitching_gain']=v.workload[side].missing_outs?null:targetGain+otherGain;
  v[side+'_net_runs']=v[side+'_pitching_gain']===null||(side==='C'&&v.batting_workload?.C.missing_PA>0)?null:v[side+'_offense_change']+v[side+'_pitching_gain'];
 }
 v.status=v.workload.A.missing_outs||v.workload.C.missing_outs?'incomplete_workload':v.batting_workload?.C.missing_PA>0?'incomplete_batting_opportunities':'evaluated';
 v.both_positive=v.A_net_runs>0&&v.C_net_runs>0;return v;
}
const api={screen,validate,validateSeason,allocateOuts,advance,offense,gameSlotPA};if(typeof module!=='undefined')module.exports=api;root.MatchupCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
