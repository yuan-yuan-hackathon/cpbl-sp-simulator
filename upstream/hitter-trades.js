/* Historical SP screening only. No lineup-model scores enter candidate ranking. */
(function(root){'use strict';
const names={2:'C',3:'1B',4:'2B',5:'3B',6:'SS',7:'LF',8:'CF',9:'RF',10:'DH'};
function players(history,season,roster){
 const domestic=new Set(history.manual_domestic_pools.hitter_names),protectedNames=new Set(history.protected_names);
 return season.players.filter(p=>p.position!==1&&domestic.has(p.name)&&Number.isFinite(p.offense)&&p.pa>=50).map(p=>{
  const actual=roster.players['cpbl:'+p.id];
  return {...p,id:String(p.id),metric:'offense',value:p.offense,sample:p.pa,sampleUnit:'PA',registeredPosition:names[p.position],protected:protectedNames.has(p.name),positions:Object.entries(actual?.positions||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).map(([position,starts])=>({position,starts}))};
 }).filter(p=>p.positions.length&&p.registeredPosition);
}
function gap(summary,team,position){
 const rows=Object.values(summary.teams).map(t=>t.positions[position]);
 if(rows.some(r=>!Number.isFinite(r?.offense_sp_roster_group)))return null;
 return summary.teams[team].positions[position].offense_sp_roster_group-rows.reduce((s,r)=>s+r.offense_sp_roster_group,0)/rows.length;
}
function assess(a,c,summary,aTarget=c.positions[0]?.position,cTarget=a.positions[0]?.position){
 if(a.team===c.team)throw Error('請選兩支不同球隊');
 if(!c.positions.some(p=>p.position===aTarget)||!a.positions.some(p=>p.position===cTarget))throw Error('換入球員沒有此守位的歷史先發紀錄');
 function side(out,inc,target){
  const changes={[out.registeredPosition]:-out.value};changes[target]=(changes[target]||0)+inc.value;
  const before=gap(summary,out.team,target),gain=changes[target],donorBefore=gap(summary,out.team,out.registeredPosition),donorAfter=donorBefore===null?null:donorBefore+changes[out.registeredPosition];
  const fits=before!==null&&before<0&&gain>=.1&&donorAfter!==null&&donorAfter>=0;
  return {target,source:out.registeredPosition,before,gain,after:before===null?null:before+gain,donorBefore,donorAfter,fits,changes};
 }
 const A=side(a,c,aTarget),C=side(c,a,cTarget),screenEligible=A.fits&&C.fits&&!a.protected&&!c.protected;
 const row={A:a.team,C:c.team,hitter:a.name,pitcher:c.name,A_package:[a],C_package:[c],trade_size:2,trade_kind:'hitter_hitter',search_origin:'hitter_hitter',validation_status:'pending_configuration',screen_eligible:screenEligible,position_screen:{A,C},screen_score:screenEligible?Math.min(1,A.gain/-A.before,C.gain/-C.before):0,package_key:'hitter_hitter|'+[a.team+':'+a.id+'@'+cTarget,c.team+':'+c.id+'@'+aTarget].sort().join('|')};
 for(const [s,v] of [['A',A],['C',C]])Object.assign(row,{[s+'_need_metric']:'offense',[s+'_need_gain']:v.gain,[s+'_need_gap_before']:v.before,[s+'_need_gap_after']:v.after,[s+'_donor_surplus_before']:v.donorBefore,[s+'_donor_surplus_after']:v.donorAfter});
 return row;
}
function build(history,season,roster,summary){
 const pool=players(history,season,roster),rows=[];
 for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
  const a=pool[i],c=pool[j];if(a.team===c.team||a.protected||c.protected)continue;
  for(const at of c.positions)for(const ct of a.positions){const row=assess(a,c,summary,at.position,ct.position);if(row.screen_eligible)rows.push(row);}
 }
 rows.sort((a,b)=>b.screen_score-a.screen_score||a.package_key.localeCompare(b.package_key));rows.forEach((r,i)=>r.search_rank=i+1);
 return {pool,rows};
}
const api={players,gap,assess,build};if(typeof module!=='undefined')module.exports=api;root.HitterTrades=api;
})(typeof globalThis!=='undefined'?globalThis:this);
