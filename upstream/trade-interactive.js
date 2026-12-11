(function(){'use strict';
const $=id=>document.getElementById(id),node=(tag,text,cls='')=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e},fmt=n=>Number.isFinite(n)?(n>=0?'+':'')+n.toFixed(2):'待補資料',ip=n=>Number.isInteger(n)?Math.floor(n/3)+['','⅓','⅔'][n%3]+' 局':'待補資料',goals={offense:'攻擊',bullpen:'牛棚',starter:'先發投手'},KEEP_KEY='cpbl-trade-lab-kept-v1';
const state={history:null,models:null,rows:[],pairSearched:false,page:0,selected:null,last:null,kept:new Set(),comparisons:[]},PAGE_SIZE=4;
function table(headers,rows){const wrap=node('div',undefined,'wrap'),t=node('table'),head=node('thead'),body=node('tbody'),tr=node('tr');for(const h of headers)tr.append(node('th',h));head.append(tr);for(const row of rows){const tr=node('tr');for(const value of row)tr.append(node('td',String(value)));body.append(tr)}t.append(head,body);wrap.append(t);return wrap}
function view(row){return TradeInteractive.perspective(row,$('itTeam').value)}
function settings(){return {hitterPercent:Number($('itHitterPercent').value),pitcherPercent:Number($('itPitcherPercent').value),fieldScheme:$('itFieldScheme').value,entryInning:Number($('itEntry').value),maxGrowth:Number($('itGrowth').value),maxExtraIP:Number($('itExtraIP').value),maxSeasonIP:Number($('itMaxIP').value)}}
function options(select,rows,value){select.replaceChildren(...rows.map(([v,label])=>new Option(label,v)));if(rows.some(r=>r[0]===value))select.value=value}
function renderPositionSummary(){const data=state.positions,box=$('itPositionSummary'),positions=['C','1B','2B','3B','SS','LF','CF','RF','P'];box.replaceChildren(node('h3','六隊攻擊與投球累積 SP'),table(['球隊','攻擊SP','逐場先發投球SP','逐場牛棚投球SP'],Object.entries(data.teams).map(([team,t])=>[team,fmt(t.context.offense.total),fmt(t.context.starter.total),fmt(t.context.bullpen.total)])),node('p','投球SP按每場登板角色累加，兼任投手可同時貢獻先發與牛棚。此表依11/16名單分隊，與攻擊及交易篩選一致；未追蹤場次不補零。','small'),node('h3','各隊實際守位的守備累積 SP'),table(['球隊',...positions],Object.entries(data.teams).map(([team,t])=>[team,...positions.map(pos=>fmt(t.positions[pos].defense_sp))])),node('p','P是投手的守備貢獻，不是投球SP；DH沒有守備位置。不同項目並未相加成球隊總分。原始值未依球隊或守位置中。','small'));const observations=node('details');observations.append(node('summary','六隊補強線索摘要（依同項歷史差距）'));for(const [name,entry] of Object.entries(data.teams)){const gaps=['offense','starter','bullpen'].filter(k=>entry.context[k].gap<0).map(k=>goals[k]+' '+fmt(entry.context[k].gap)+' 分'),reserves=['offense','starter','bullpen'].filter(k=>entry.context[k].gap>0).map(k=>goals[k]+' '+fmt(entry.context[k].gap)+' 分');observations.append(node('p',name+'：低於同項平均 '+(gaps.join('、')||'無')+'；高於同項平均 '+(reserves.join('、')||'無')+'。','small'))}box.append(observations);const team=$('itTeam').value,t=data.teams[team];box.append(node('h3',team+' 守位明細'),table(['守位','守備SP','與六隊同守位平均差','在場擊球列數','守備人數','登錄此守位打者的攻擊SP','有值／名單人數'],positions.map(pos=>{const r=t.positions[pos];return [pos,fmt(r.defense_sp),fmt(r.defense_gap_vs_same_position),r.on_field_contact_rows,r.defenders,pos==='P'?'不適用':fmt(r.offense_sp_roster_group),pos==='P'?'不適用':r.known_batters+'／'+r.roster_batters]})),node('p','低於同守位平均是本期歷史比較線索，不直接代表球隊缺人；出賽量與資料覆蓋不同也會影響累積值。在場擊球列數不是個人接球次數。攻擊依登錄守位分組，每名打者只計一次；不代表打席發生當時的守位。','small'));const players=node('details');players.append(node('summary','展開 '+team+' 各守位的實際守備貢獻人選'));for(const pos of positions){const r=t.positions[pos];players.append(node('h3',pos),table(['球員','守備SP','在場擊球列數'],r.players.map(p=>[p.name,fmt(p.sp),p.events])))}box.append(players,node('p','主分支守備來源：'+data.source_main_commit+'；'+data.coverage.allocated_events+'／'+data.coverage.contact_value_events+' 筆擊球有責任分配，未分配 '+data.coverage.unallocated_contact_events+' 筆。這是部分追蹤事件的累積，並非完整單季守備排名。','small'));const roleLink=node('a','查看逐場先發／後援SP與下載');roleLink.href='./pitcher-role-sp.html';box.append(roleLink,node('p',''));const download=node('a','下載六隊守位摘要 CSV');download.href='./team-position-summary.csv';download.download='team-position-summary.csv';box.append(download)}
function reasonBlock(r){const reason=TradeReasons.explain(r,$('itTeam').value),d=node('details');d.append(node('summary','補強理由與保留餘裕'));for(const text of [reason.need,reason.counter,reason.reserve,reason.limit])d.append(node('p',text,'small'));return d}
function activeSearch(){return $('itTradeType').value==='hitter'?state.hitterSearch:state.search}
function renderNeeds(){
 const team=$('itTeam').value,context=state.history.team_context[team],box=$('itNeeds');
 const metrics=Object.keys(goals).sort((a,b)=>context[a].gap-context[b].gap);
 box.replaceChildren(node('h3',team+'的補強方向'));
 for(const metric of metrics){
  const gap=context[metric].gap,row=node('div',undefined,'need-row');
  const line=node('div',undefined,'need-line');
  line.append(node('b',goals[metric]),node('span',fmt(gap)+' SP',gap<0?'negative':'positive'));
  row.append(line,node('p',gap<0?'低於六隊同項平均':gap>0?'高於六隊同項平均':'等於六隊同項平均','small'));
  box.append(row);
 }
 box.append(node('p','依 2026 年已計分的累積 SP 比較。','small'));
 if($('itTradeType').value==='hitter'){
  box.append(node('h3','各守位登錄組攻擊 SP 差距'),table(['守位','相對六隊同組平均'],['C','1B','2B','3B','SS','LF','CF','RF'].map(pos=>[pos,fmt(HitterTrades.gap(state.positions,team,pos))])));
  box.append(node('p','攻擊 SP 依登錄守位分組；換入守位選項依歷史先發紀錄。這是補強線索，不是守備能力或得分預測。','small'));
 }

}

function clearSelection(){
 state.selected=null;
 state.last=null;
 $('selectionPanel').hidden=true;
}

function resetPair(){
 state.pairSearched=false;
 state.rows=[];
 clearSelection();
 $('candidatePanel').hidden=true;
 $('itFindPair').disabled=!$('itPartner').value;
}

function renderPartnerPlayers(team,partner,goal){
 const paired=new Map();
 for(const row of state.rows){
  const {other}=view(row);
  for(const player of row[other+'_package']) paired.set(player.id,player);
 }
 const directions=goal==='auto'
  ? Object.keys(goals).filter(metric=>state.history.team_context[team][metric].gap<0)
  : [goal];
 const players=paired.size
  ? [...paired.values()]
  : activeSearch().pool.filter(p=>p.team===partner&&directions.includes(p.metric)&&p.value>=.1&&!state.kept.has(p.name))
    .sort((a,b)=>b.value-a.value);
 const box=$('itPartnerPlayers');
 box.hidden=players.length===0;
 $('itPartnerPlayersTitle').textContent=partner+(paired.size?'可配對的人選':'補強候選（尚無配對）');
 $('itPartnerPlayerList').replaceChildren(...players.map(player=>{
  const item=node('li');
  item.append(node('b',player.name),node('span',goals[player.metric]+' '+fmt(player.value)+' SP'));
  return item;
 }));
}

function renderCandidates(){
 if(!state.pairSearched) return;
 const team=$('itTeam').value,partner=$('itPartner').value,goal=$('itGoal').value;
 const size=$('itSize').value,readiness=$('itReady').value,search=$('itSearch').value.trim();
 const matching=activeSearch().rows.filter(row=>
  (size==='all'||row.trade_size===(size==='single'?2:3))&&
  (readiness==='all'||(row.validation_status==='evaluated')===(readiness==='ready'))&&
  (!search||[...row.A_package,...row.C_package].some(player=>player.name.includes(search)))
 );
 $('itPairTitle').textContent=team+' × '+partner;
 try{
  state.rows=TradeInteractive.filter(matching,{team,partner,goal,
   reserve:Number($('itReserve').value),minGain:Number($('itMinGain').value),excluded:[...state.kept]});
  $('itFilterStatus').textContent=state.rows.length
   ? '依雙方歷史 SP 缺口改善排序。點選任一組查看交易試算。'
   : '這兩隊目前沒有符合條件的交換方案。可從進階篩選調整條件。';
  renderPartnerPlayers(team,partner,goal);
 }catch(error){
  state.rows=[];
  $('itFilterStatus').textContent=error.message;
  $('itPartnerPlayers').hidden=true;
 }
 if(state.selected&&!state.rows.includes(state.selected)) clearSelection();
 state.page=0;
 $('candidatePanel').hidden=false;
 renderCards();
}

function renderCards(){
 const pages=Math.max(1,Math.ceil(state.rows.length/PAGE_SIZE));
 state.page=Math.max(0,Math.min(state.page,pages-1));
 $('itCandidateCount').textContent=state.rows.length+' 組';
 $('itPairHeading').hidden=!state.rows.length;
 const box=$('itCandidates');
 box.replaceChildren();
 for(const row of state.rows.slice(state.page*PAGE_SIZE,(state.page+1)*PAGE_SIZE)){
  const v=view(row),selected=state.selected===row;
  const card=node('article',undefined,'candidate'+(selected?' selected':''));
  const exchange=node('div',undefined,'pair-exchange');
  for(const [team,names] of [[v.team,v.outgoing],[v.partner,v.incoming]]){
   const side=node('div');
   side.append(node('span',team+'送出'),node('b',names));
   exchange.append(side);
  }
  const status=row.trade_kind==='hitter_hitter'?'守位 SP 篩選符合；待下游驗證':row.validation_status==='evaluated'?'可互動重算':
   !state.batchMap.has(row.package_key)?'等待打線驗證':
   state.batchMap.get(row.package_key).status==='evaluated'?'已有完整批次試算':
   '已有批次檢查，仍有配置缺漏';
  const button=node('button',selected?'試算已開啟':'查看交易試算');
  button.onclick=()=>choose(row);
  card.append(node('p',row.trade_kind==='hitter_hitter'?'打者一換一':row.trade_size===3?'多人交易':'一對一','rank'),exchange,
   node('p','球隊 A '+(row.position_screen?row.position_screen[v.side].target+' ':'')+goals[v.need]+' '+fmt(v.gain)+' SP ／ 球隊 B '+(row.position_screen?row.position_screen[v.other].target+' ':'')+goals[v.counterNeed]+' '+fmt(v.counterGain)+' SP','gains'),
   node('p',status,'small'),button,reasonBlock(row));
  box.append(card);
 }
 $('itPaging').hidden=pages===1;
 $('itPage').textContent='第 '+(state.page+1)+'／'+pages+' 頁';
 $('itPrev').disabled=state.page===0;
 $('itNext').disabled=state.page>=pages-1;
}
function renderKept(){const query=$('itKeptSearch').value.trim(),names=[...new Set([...state.search.pool,...state.hitterSearch.pool].map(p=>p.name))].sort((a,b)=>a.localeCompare(b,'zh-Hant')),box=$('itKeptList');box.replaceChildren();for(const name of names.filter(n=>n.includes(query))){const label=node('label'),input=node('input');input.type='checkbox';input.checked=state.kept.has(name);input.setAttribute('aria-label','保留 '+name);input.onchange=()=>{input.checked?state.kept.add(name):state.kept.delete(name);try{localStorage.setItem(KEEP_KEY,JSON.stringify([...state.kept]))}catch{}renderKept();renderCandidates()};label.append(input,document.createTextNode(name));box.append(label)}$('itKeptCount').textContent='（'+state.kept.size+'）'}
function resetControls(){for(const [id,value] of Object.entries({itHitterPercent:'100',itPitcherPercent:'100',itFieldScheme:'historical_position_experience',itGrowth:'0.2',itExtraIP:'5',itMaxIP:'70',itEntry:'7'}))$(id).value=value;updateOpportunityLabels()}
function choose(r,scroll=true){state.selected=r;state.last=null;$('selectionPanel').hidden=false;const v=view(r);$('itTradeTitle').textContent=v.team+' 與 '+v.partner;$('itTradeStage').textContent='尚未驗證';const board=$('itTradeBoard');board.replaceChildren();for(const [team,outgoing,incoming] of [[v.team,v.outgoing,v.incoming],[v.partner,v.incoming,v.outgoing]]){const card=node('div',undefined,'team-card');card.append(node('h3',team),node('p','送出'),node('b',outgoing),node('p','換入'),node('b',incoming));board.append(card)}$('itHistorical').replaceChildren(table(['歷史缺口與餘裕','交易前','交換後'],[[v.team+' '+goals[v.need]+' 缺口',fmt(v.needBefore),fmt(v.needAfter)],[v.team+' 送出後保留的強項餘裕',fmt(r[v.side+'_donor_surplus_before']),fmt(v.reserveAfter)],[v.partner+' '+goals[v.counterNeed]+' 缺口',fmt(v.counterBefore),fmt(v.counterAfter)],[v.partner+' 送出後保留的強項餘裕',fmt(r[v.other+'_donor_surplus_before']),fmt(v.counterReserveAfter)]]),node('p','這裡比較同項歷史 SP。以下模擬另算預期得分差，不把兩者混成總分。','small'));$('itHistorical').append(reasonBlock(r));resetControls();document.querySelector('.simulation-controls').hidden=r.validation_status!=='evaluated';$('itResult').replaceChildren(node('p','選好條件後，按「驗證這筆交易」。','empty'));if(r.A_package){$('itHistorical').append(table(['交換成員','歷史項目','累積 SP','來源樣本'],[...r.A_package,...r.C_package].map(p=>[p.team+' '+p.name,goals[p.metric],fmt(p.value),p.sample+' '+p.sampleUnit])))}run();renderCards();if(scroll)$('selectionPanel').scrollIntoView({behavior:'smooth',block:'start'})}
function updateOpportunityLabels(){const r=state.selected;if(!r)return;const n=r.season_opportunities,s=settings();$('itHitterLabel').textContent=r.hitter+' 的打席';$('itPitcherLabel').textContent=r.pitcher+' 的局數';$('itHitterOutput').textContent=n?Math.round(n.hitter_PA*s.hitterPercent/100)+' PA · '+s.hitterPercent+'%':s.hitterPercent+'%';$('itPitcherOutput').textContent=n?ip(Math.round(n.pitcher_outs*s.pitcherPercent/100))+' · '+s.pitcherPercent+'%':s.pitcherPercent+'%'}
function metric(team,value){const m=node('div',undefined,'metric');m.append(node('span',team+' 情境淨得分差'),node('b',Number.isFinite(value)?fmt(value)+' 分':'待補機會',value>0?'positive':value<0?'negative':''));return m}
function verdict(v,def){if(v.status==='incomplete_workload')return ['投球局數仍有空缺','尚未覆蓋的局數不計成零成本，無法給出完整的雙方年度結果。'];if(v.status==='incomplete_batting_opportunities')return ['尚有打席未配置','目前可騰出的打席不足，請調整比較量或補上出賽配置。'];if(!v.both_positive)return ['目前情境未達雙方受益','至少一隊的打線／投球得失未改善；下方會列出代價與配置。'];if(def.status!=='available'||!Object.values(def.sides).every(x=>x.dataSufficient))return ['打線／投球兩隊皆正，守備資料仍待補','可保留為討論方案；目前不能直接判定為已驗證的雙贏交易。'];return ['打線／投球兩隊皆正，守備代價可供比較','這是你指定機會量的條件式方案。守備損失另列，正值不代表未來成效已證實。']}
function showBatch(r){const b=state.batchMap.get(r.package_key),out=$('itResult');out.replaceChildren();state.last=null;$('itTradeStage').textContent='批次驗證結果';if(!b){out.append(node('p','沒有這筆交易的批次結果，仍待驗證。'));return}const p=view(r);out.append(node('h3',b.status==='evaluated'?(b.both_positive?'打線／投球兩隊皆正，其他成本待驗證':'完整配置下未達雙方受益'):b.status==='not_verifiable'?'資料或合法配置不足':'打席或投球局數仍有缺口'));if(b.status==='not_verifiable')out.append(node('p',b.reason||'待補資料','note warning'));else{const m=node('div',undefined,'metrics');m.append(metric(p.team,b[p.side+'_net_runs']),metric(p.partner,b[p.other+'_net_runs']));out.append(m,table(['機會量檢查','結果'],[['接收打者隊：所需／已分配／缺少打席',[b.batting_workload.C.required_PA,b.batting_workload.C.covered_PA,b.batting_workload.C.missing_PA].join('／')+' PA'],[r.A+' 未補投球局數',ip(b.workload.A.missing_outs)],[r.C+' 未補投球局數',ip(b.workload.C.missing_outs)]]));}out.append(node('p','使用 PR #16 打線鏈；多人交易採另行凍結的機會配置。這是原隊單季機會下的回顧性試算，守備、跑壘與其他成本未包含。新多人組合目前僅提供批次結果，尚未提供滑桿互動重算。','note warning'));const a=node('a','查看423組驗證報告與下載明細');a.href='./expanded-validation.html';out.append(a);collapseResult();}
function collapseResult(){const box=$('itResult'),parts=[...box.children];if(parts.length<4)return;const more=node('details');more.append(node('summary','查看計算依據、出賽配置與守備代價'));const keep=parts[0].classList.contains('verdict')?3:2;for(const child of parts.slice(keep))more.append(child);box.append(more)}
function run(){if(!state.selected)return;if(state.selected.trade_kind==='hitter_hitter'){showHitter(state.selected);return;}if(state.selected.search_origin==='expanded'){showBatch(state.selected);return;}const r=state.selected,s=settings(),out=$('itResult');out.replaceChildren();state.last=null;let prepared,v,def;try{prepared=TradeInteractive.prepare(r,s);v=MatchupCore.validateSeason(prepared,state.models.chains,s);def=TradeInteractive.fielding(r,prepared,s.fieldScheme)}catch(e){out.append(node('p',e.message,'note warning'));return}if(v.status==='not_verifiable'){const card=node('div',undefined,'verdict pending');card.append(node('h3','目前資料不足，無法驗證這筆交易'),node('p','這組歷史互補候選尚未建立完整的個人模型、合法打線與出賽配置。歷史缺口改善不等於已驗證的預期得分提升。'));const more=node('details');more.append(node('summary','查看缺漏原因'),node('p',v.reason||r.reason||r.configuration_reason||'缺少驗證資料'));card.append(more);out.append(card);$('itTradeStage').textContent='待補資料';return}
 const p=view(r),[title,description]=verdict(v,def),status=node('div',undefined,'verdict'+(!v.both_positive||def.status!=='available'||!Object.values(def.sides).every(x=>x.dataSufficient)?' pending':''));status.append(node('h3',title),node('p',description));out.append(status);const metrics=node('div',undefined,'metrics');metrics.append(metric(p.team,v[p.side+'_net_runs']),metric(p.partner,v[p.other+'_net_runs']));out.append(metrics,node('p','比較量：'+prepared.season_opportunities.hitter_PA+' PA、'+ip(prepared.season_opportunities.pitcher_outs)+'。固定使用聯盟平均對手；這裡尚未加入守備歷史率情境差。','small'),table(['打線／投球得失（分）',p.team,p.partner],[['打線預期得分變化',fmt(v[p.side+'_offense_change']),fmt(v[p.other+'_offense_change'])],['投球減少失分（負值為增加失分）',fmt(v[p.side+'_pitching_gain']),fmt(v[p.other+'_pitching_gain'])],['情境淨得分差',fmt(v[p.side+'_net_runs']),fmt(v[p.other+'_net_runs'])]]));
 out.append(node('h3','守備代價，跟著守位方案看'));if(def.status!=='available')out.append(node('p','目前缺少此筆的守備核對資料。','note warning'));else{out.append(table(['守備歷史率情境差（另列）',p.team,p.partner],[['指定方案下的差額',fmt(def.sides[p.side].delta),fmt(def.sides[p.other].delta)],['資料檢查',def.sides[p.side].status==='not_applicable_no_planned_change'?'此比較量無守位變更':def.sides[p.side].dataSufficient?'可供歷史情境比較':'樣本不足或外推偏大',def.sides[p.other].status==='not_applicable_no_planned_change'?'此比較量無守位變更':def.sides[p.other].dataSufficient?'可供歷史情境比較':'樣本不足或外推偏大']]));if(!Object.values(def.sides).every(x=>x.dataSufficient))out.append(node('p','至少一個換守樣本少於 50 筆，或外推超過兩倍。請把數字當作待查核的歷史情境，不能直接當能力預測。','note warning'));out.append(node('p','守位設定只改這份守備情境比較；同一批打者與棒次的打線／投球計算不因換守而改變。守備值不再加進上面的淨得分差。','small'));const detail=node('details');detail.append(node('summary','展開換守球員與樣本'));for(const side of [p.side,p.other]){detail.append(node('h3',r[side]));const rows=def.sides[side].changes;if(!rows.length)detail.append(node('p','此比較量沒有規劃野手守位變更。'));else detail.append(table(['換守','來源樣本（原／新）','外推倍率','歷史率差'],rows.map(x=>[x.position+' '+x.before_name+' → '+x.after_name,x.before_events+'／'+x.after_events,Number.isFinite(x.max_exposure_multiplier)?x.max_exposure_multiplier.toFixed(2)+' 倍':'待補資料',fmt(x.equal_contact_delta)])))}out.append(detail)}
 const n=prepared.season_opportunities;out.append(node('h3','出賽機會有沒有接得起來？'),table(['出賽配置','結果'],[[r.A+' 補上打席',r.A_hitter_replacement+' 原有 '+n.replacement_actual_PA+' PA，另比較約 '+n.hitter_PA+' PA'],[r.C+' 騰出打席',prepared.C_offense_scenarios.filter(x=>x.allocated_PA>0).map(x=>x.displaced_name+' '+x.allocated_PA+'/'+x.capacity_PA+' PA').join('；')||'此情境未配置打席'],[r.C+' 仍缺打席',(v.batting_workload?.C.missing_PA??0)+' PA'],[r.A+' 已取代／仍缺投球局數',ip(v.workload.A.covered_outs)+'／'+ip(v.workload.A.missing_outs)],[r.C+' 已承接／仍缺投球局數',ip(v.workload.C.covered_outs)+'／'+ip(v.workload.C.missing_outs)]]));
 const workload=node('details');workload.append(node('summary','展開每位投手的局數與打線'));for(const side of [p.side,p.other]){workload.append(node('h3',r[side]+' 牛棚分攤'),table(['投手','原局數',side==='A'?'減少局數':'增加局數','調整後'],v.allocations[side].map(x=>[x.name,ip(x.original_outs),ip(x.assigned_outs),ip(x.after_outs)])));const excluded=r.season_roster[side+'_pool'].excluded_profiles;if(excluded.length)workload.append(node('p','缺少可用投手機率資料：'+excluded.map(x=>x.name).join('、')+'。未視為零成本或自動補聯盟平均。','small'))}workload.append(node('h3',r.A+' 固定打線'),table(['棒次','交易前','交易後'],r.lineups.A_before.map((who,i)=>[i+1,state.models.names[who],state.models.names[r.lineups.A_after[i]]])));for(const c of prepared.C_offense_scenarios.filter(x=>x.allocated_PA>0))workload.append(node('h3',r.C+'：'+c.displaced_name+' 騰出 '+c.allocated_PA+' PA'),table(['棒次','交易前','交易後'],r.lineups.C_before.map((who,i)=>[i+1,state.models.names[who],state.models.names[c.lineup_after[i]]])));out.append(workload,node('p','這是固定機會的條件式試算。尚未安排真實比賽日程、傷勢、薪資與合約，也沒有樣本外交易成效證明。','small'));
 state.last={rank:r.screen_rank,team:p.team,partner:p.partner,hitter:r.hitter,pitcher:r.pitcher,side:p.side,other:p.other,settings:s,result:v,fielding:def,screen_sha256:state.models.screen_sha256,configuration_sha256:state.models.configuration_sha256};$('itTradeStage').textContent='已按目前條件重算';const actions=node('div',undefined,'result-actions'),save=node('button','加入比較（最多四筆）'),download=node('button','下載這次試算');save.onclick=()=>{if(state.comparisons.length>=4){$('itSaveStatus').textContent='比較欄已滿，請先移除一筆。';return}state.comparisons.push(JSON.parse(JSON.stringify(state.last)));renderComparisons();$('itSaveStatus').textContent='已加入下方比較。'};download.onclick=()=>downloadTrial(state.last);actions.append(save,download);out.append(actions,node('p','','small'));const saveStatus=node('p','','small');saveStatus.id='itSaveStatus';out.append(saveStatus);collapseResult()}
function downloadTrial(trial){const payload={version:state.models.version,...trial,limitations:state.models.limitations};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=node('a');a.href=url;a.download='cpbl-interactive-trade-'+trial.rank+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function renderComparisons(){const box=$('itComparisons');box.replaceChildren();$('itClearComparisons').disabled=!state.comparisons.length;if(!state.comparisons.length){box.append(node('p','驗證後可加入最多四筆比較。每筆保留當時的人選、用量與限制；重新整理後清空。','small'));return}const t=table(['情境','比較機會','我方得分差','對方得分差','需注意'],state.comparisons.map((x,i)=>[(i+1)+'. '+x.team+'／'+x.partner+' · '+x.hitter+'／'+x.pitcher,x.result.opportunities.hitter_PA+' PA／'+ip(x.result.opportunities.pitcher_outs),fmt(x.result[x.side+'_net_runs']),fmt(x.result[x.other+'_net_runs']),verdict(x.result,x.fielding)[0]]));box.append(t,node('p','各筆用量可能不同，請連同機會數與限制閱讀；不按最大數字自動排名。','small'));const toolbar=node('div',undefined,'toolbar');state.comparisons.forEach((_,i)=>{const b=node('button','移除第 '+(i+1)+' 筆');b.onclick=()=>{state.comparisons.splice(i,1);renderComparisons()};toolbar.append(b)});box.append(toolbar)}
function updateScenario(){updateOpportunityLabels();if(state.last)run()}
async function init(){try{const responses=await Promise.all(['role-adjusted-history.json','surplus-lineup.json','trade-season.json','trade-pitchers.json','pitcher-roles.json','expanded-validation.json','team-position-summary.json','../lineup/trade-data.json'].map(async name=>{const r=await fetch('./'+name);if(!r.ok)throw Error('讀取交易資料失敗');return r.json()}));[state.history,state.models]=responses;state.positions=responses[6];state.hitterSearch=HitterTrades.build(state.history,responses[2],responses[7],state.positions);state.batch=responses[5];state.batchMap=new Map(state.batch.results.map(r=>[r.package_key,r]));state.search=TradeSearch.build(state.history,responses[2],responses[3],responses[4],state.models);if(state.models.cases.length!==state.history.shortlist.length)throw Error('候選資料版本不一致');try{const names=JSON.parse(localStorage.getItem(KEEP_KEY)||'[]');if(Array.isArray(names))state.kept=new Set(names.filter(x=>typeof x==='string'))}catch{}
 const teams=Object.keys(state.history.team_context);
 options($('itTeam'),teams.map(t=>[t,t]),'統一7-ELEVEn獅');
 function loadPartners(){
  const previous=$('itPartner').value;
  options($('itPartner'),[['','請選擇球隊 B'],...teams.filter(t=>t!==$('itTeam').value).map(t=>[t,t])],previous);
 }
 loadPartners();
 for(const id of ['itTeam','itPartner','itGoal','itReserve','itMinGain','itDemo','itTradeType','itManualSwap']) $(id).disabled=false;
 $('itTeam').onchange=()=>{loadPartners();resetPair();loadHitterControls();renderNeeds();};
 $('itPartner').onchange=()=>{resetPair();loadHitterControls();};
 $('itTradeType').onchange=()=>{$('itGoal').value='auto';resetPair();$('itHitterManual').hidden=$('itTradeType').value!=='hitter';loadHitterControls();renderNeeds();};
 $('itHitterA').onchange=$('itHitterC').onchange=loadHitterPositions;
 $('itTargetA').onchange=$('itTargetC').onchange=clearSelection;
 $('itManualSwap').onclick=()=>{try{const a=hitterSelection('itHitterA'),c=hitterSelection('itHitterC');choose(HitterTrades.assess(a,c,state.positions,$('itTargetA').value,$('itTargetC').value));$('itHitterStatus').textContent='';}catch(e){$('itHitterStatus').textContent=e.message;}};
 $('itFindPair').onclick=()=>{
  if(!$('itPartner').value) return;
  clearSelection();
  state.pairSearched=true;
  renderCandidates();
  $('itPairTitle').focus();
 };
 for(const id of ['itGoal','itSize','itReady']) $(id).onchange=renderCandidates;
 for(const id of ['itReserve','itMinGain','itSearch']) $(id).oninput=renderCandidates;
 $('itKeptSearch').oninput=renderKept;
 $('itPrev').onclick=()=>{state.page--;renderCards();};
 $('itNext').onclick=()=>{state.page++;renderCards();};
 $('itValidate').onclick=run;
 $('itReset').onclick=()=>{const had=!!state.last;resetControls();if(had)run();};
 for(const id of ['itHitterPercent','itPitcherPercent']) $(id).oninput=updateScenario;
 for(const id of ['itFieldScheme','itGrowth','itExtraIP','itMaxIP','itEntry']) $(id).onchange=updateScenario;
 $('itDemo').onclick=()=>{
  const demo=state.models.cases.find(row=>row.hitter==='朱迦恩'&&row.pitcher==='趙璟榮');
  if(!demo) return;
  $('itTradeType').value='existing';$('itHitterManual').hidden=true;$('itTeam').value=demo.A;
  loadPartners();
  $('itPartner').value=demo.C;
  for(const [id,value] of Object.entries({
   itGoal:'auto',itSize:'all',itReady:'all',itSearch:'',itReserve:'0',itMinGain:'0.1'
  })) $(id).value=value;
  resetPair();
  renderNeeds();
  state.pairSearched=true;
  renderCandidates();
  const index=state.rows.findIndex(row=>row.screen_rank===demo.screen_rank);
  if(index<0){
   $('itFilterStatus').textContent='示範交易已被目前的保留名單排除。下方仍可查看其他方案。';
   $('itPairTitle').focus();
   return;
  }
  state.page=Math.floor(index/PAGE_SIZE);
  choose(state.rows[index]);
 };
 $('itClearComparisons').onclick=()=>{state.comparisons=[];renderComparisons();};
 renderKept();
 resetPair();
 renderNeeds();
 renderPositionSummary();
 $('itStatus').textContent='';
 $('itVersion').textContent='主分支 '+state.models.source_main_commit+'；資料 '+state.models.version+'；候選 SHA256 '+state.models.screen_sha256+'。';

}catch(e){$('itStatus').textContent=e.message+'。';const retry=node('button','重新載入');retry.onclick=()=>location.reload();$('itStatus').append(' ',retry)}}
window.SPUpstreamSelection = () => state.selected;
window.SPBatchSelection = () => ({team:$('itTeam').value,partner:$('itPartner').value,context:{goal:$('itGoal').value,size:$('itSize').value,readiness:$('itReady').value,query:$('itSearch').value,reserve:$('itReserve').value,minGain:$('itMinGain').value,excluded:[...state.kept]},rows:state.pairSearched?state.rows.map(r=>({A:r.A,C:r.C,A_package:r.A_package,C_package:r.C_package,search_rank:r.search_rank,screen_score:r.screen_score,package_key:r.package_key})):[]}); // SP bridge v6.1.3
function hitterSelection(id){const p=state.hitterSearch.pool.find(p=>p.id===$(id).value);if(!p)throw Error('請先選擇兩隊與打者');return p;}
function loadHitterControls(){
 if(!state.hitterSearch)return;
 for(const [id,team] of [['itHitterA',$('itTeam').value],['itHitterC',$('itPartner').value]]){
  const pool=state.hitterSearch.pool.filter(p=>p.team===team);
  options($(id),pool.map(p=>[p.id,p.name+(p.protected||state.kept.has(p.name)?'（保留人選，僅手動試算）':'')]),$(id).value);
 }
 loadHitterPositions();
}
function loadHitterPositions(){
 clearSelection();
 for(const [id,source] of [['itTargetA','itHitterC'],['itTargetC','itHitterA']]){
  const p=state.hitterSearch.pool.find(p=>p.id===$(source).value);
  options($(id),(p?.positions||[]).map(p=>[p.position,p.position+'（'+p.starts+' 場先發）']),$(id).value);
 }
}
function showHitter(r){
 const out=$('itResult'),v=view(r),kept=[...r.A_package,...r.C_package].filter(p=>p.protected||state.kept.has(p.name));state.last=null;
 $('itTradeStage').textContent=r.screen_eligible&&!kept.length?'歷史守位 SP 篩選符合':'手動指定情境';
 out.replaceChildren(node('h3',r.screen_eligible&&!kept.length?'歷史補強條件符合，尚待下游驗證':'此指定組合未通過自動補強篩選'),node('p','這裡只檢查歷史 SP 與守位經驗，尚未計算交易後預期得分。請按下方「帶入歷史自動交易驗證」。'));
 out.append(table(['球隊','換入守位','原差距','換人差額','情境後差距','送出組餘裕'],[v.side,v.other].map(side=>{const p=r.position_screen[side];return [r[side],p.target,fmt(p.before),fmt(p.gain),fmt(p.after),fmt(p.donorAfter)];})));
 if(kept.length)out.append(node('p','保留人選：'+kept.map(p=>p.name).join('、')+'。此處僅手動試算，不會加入自動推薦。','note warning'));
 out.append(node('p','以登錄組攻擊 SP 相對六隊平均作線索：從送出球員的登錄組扣除其歷史 SP，再加到換入球員的指定守位組；同組交換會先扣送出成本。守位須有至少一場歷史先發，出賽場數另列，未代表守備能力。','small'));
 out.append(node('p','下游只接收交易球員名單，會重新選擇守位、九人及替補；不會沿用此處指定守位，也不把歷史 SP 當預期得分。九人外送出成本與平均替補請在下游結果確認。','note warning'));
}
init();
})();
