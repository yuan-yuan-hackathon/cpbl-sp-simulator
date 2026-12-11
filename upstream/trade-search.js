/* Search historical packages only. No lineup outputs or fielding values enter selection. */
(function(root){'use strict';
const metrics=['offense','bullpen','starter'];
const key=p=>p.team+'|'+p.metric+'|'+p.members.map(x=>x.id).sort().join('+');
function build(history,season,pitching,usage,models){
 const domestic=new Set([...history.manual_domestic_pools.hitter_names,...history.manual_domestic_pools.pitcher_names]);
 const protectedNames=new Set(history.protected_names),roleMap=new Map(usage.players.map(p=>[p.id,p.category]));
 const pitchMap=new Map(pitching.pitchers.map(p=>[p.team+'|'+p.id,p]));
 const pool=season.players.flatMap(p=>{if(!domestic.has(p.name)||protectedNames.has(p.name))return [];let metric='offense',value=p.offense,sample=p.pa;
 if(p.position===1){const q=pitchMap.get(p.team+'|'+p.id);metric=roleMap.get(p.id);value=q?.pitching;sample=q?.bf;}
 if(!metrics.includes(metric)||!Number.isFinite(value)||!Number.isFinite(sample)||sample<50)return [];
 return [{id:p.id,name:p.name,team:p.team,metric,value,sample,sampleUnit:metric==='offense'?'PA':'BF'}]});
 const packages=[];for(const team of Object.keys(history.team_context))for(const metric of metrics){const people=pool.filter(p=>p.team===team&&p.metric===metric);for(let i=0;i<people.length;i++){packages.push({team,metric,members:[people[i]],value:people[i].value});for(let j=i+1;j<people.length;j++)packages.push({team,metric,members:[people[i],people[j]],value:people[i].value+people[j].value});}}
 const frozen=new Map(models.cases.map(r=>[r.A+'|'+r.hitter+'|'+r.C+'|'+r.pitcher,r])),rows=[];
 for(let i=0;i<packages.length;i++)for(let j=i+1;j<packages.length;j++){let a=packages[i],c=packages[j];if(a.team===c.team||a.metric===c.metric||a.members.length+c.members.length>3)continue;
 const ca=history.team_context[a.team],cc=history.team_context[c.team];if(ca[c.metric].gap>=0||cc[a.metric].gap>=0||a.value<.1||c.value<.1||ca[a.metric].gap-a.value<0||cc[c.metric].gap-c.value<0)continue;
 // Preserve the legacy A=hitter/C=pitcher orientation for existing model keys.
 if(c.metric==='offense'){const t=a;a=c;c=t;}const ac=history.team_context[a.team],cx=history.team_context[c.team];
 const old=a.members.length===1&&c.members.length===1?frozen.get(a.team+'|'+a.members[0].name+'|'+c.team+'|'+c.members[0].name):null;
 const score=Math.min(1,c.value/-ac[c.metric].gap,a.value/-cx[a.metric].gap);
 const row=old?{...old}:{A:a.team,C:c.team,hitter:a.members.map(p=>p.name).join('＋'),pitcher:c.members.map(p=>p.name).join('＋'),A_need_metric:c.metric,C_need_metric:a.metric,A_need_gain:c.value,C_need_gain:a.value,A_need_gap_before:ac[c.metric].gap,A_need_gap_after:ac[c.metric].gap+c.value,C_need_gap_before:cx[a.metric].gap,C_need_gap_after:cx[a.metric].gap+a.value,A_donor_surplus_before:ac[a.metric].gap,A_donor_surplus_after:ac[a.metric].gap-a.value,C_donor_surplus_before:cx[c.metric].gap,C_donor_surplus_after:cx[c.metric].gap-c.value,screen_score:score,validation_status:'pending_configuration',reason:'擴大搜尋新候選：尚未建立這組交易專屬的合法打線、替補容量、投球分攤及守備配置；沒有沿用其他交易的模擬結果。'};
 Object.assign(row,{A_need_metric:c.metric,C_need_metric:a.metric,A_need_gain:c.value,C_need_gain:a.value,A_need_gap_before:ac[c.metric].gap,A_need_gap_after:ac[c.metric].gap+c.value,C_need_gap_before:cx[a.metric].gap,C_need_gap_after:cx[a.metric].gap+a.value,A_donor_surplus_before:ac[a.metric].gap,A_donor_surplus_after:ac[a.metric].gap-a.value,C_donor_surplus_before:cx[c.metric].gap,C_donor_surplus_after:cx[c.metric].gap-c.value,screen_score:score});
 Object.assign(row,{A_package:a.members,C_package:c.members,package_key:[key(a),key(c)].sort().join('::'),search_origin:old?'existing':'expanded',trade_size:a.members.length+c.members.length});rows.push(row);
 }
 rows.sort((a,b)=>b.screen_score-a.screen_score||a.package_key.localeCompare(b.package_key));let next=61;rows.forEach((r,i)=>{r.search_rank=i+1;if(!r.screen_rank)r.screen_rank=next++;});
 return {pool,rows,stats:{players:pool.length,teams:new Set(pool.map(p=>p.team)).size,singles:rows.filter(r=>r.trade_size===2).length,packages:rows.filter(r=>r.trade_size===3).length,modelled:rows.filter(r=>r.validation_status==='evaluated').length}};
}
const api={build};if(typeof module!=='undefined')module.exports=api;root.TradeSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
