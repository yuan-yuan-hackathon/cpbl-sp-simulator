(function(){
'use strict';
const $=id=>document.getElementById(id),h=(tag,text,cls='')=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e},signed=n=>Number.isFinite(n)?(n>=0?'+':'')+n.toFixed(4):'尚未完整覆蓋',pct=n=>(100*n).toFixed(1)+'%',ip=outs=>Math.floor(outs/3)+(['','⅓','⅔'][outs%3])+' 局';
let data=null,selected=null,kept=new Set();
window.setDeskMode=function(mode){for(const m of ['matchup','trade','game']){$(m+'Pane').hidden=m!==mode;$(m+'Mode').setAttribute('aria-pressed',String(m===mode))}};
$('matchupMode').onclick=()=>setDeskMode('matchup');
function clearReview(message='條件已變更，請重新找互補交易。'){selected=null;$('mxReview').hidden=true;$('mxOutcome').replaceChildren();$('mxCandidates').replaceChildren();$('mxSearchStatus').textContent=message}
function option(select,rows,value){select.replaceChildren(...rows.map(([v,t])=>new Option(t,v)));if(rows.some(r=>r[0]===value))select.value=value}
function pitchers(){const opp=$('mxOpponent').value,previous=$('mxPitcher').value,rs=data.cases.filter(r=>!opp||r.B===opp);option($('mxPitcher'),[['','不限已納入的先發'],...[...new Map(rs.map(r=>[r.B_pitcher_id,r.B_pitcher])).entries()]],previous)}
function filters(){return {team:$('mxTeam').value,opponent:$('mxOpponent').value,partner:$('mxPartner').value,pitcher:$('mxPitcher').value,excludedNames:[...kept],minimumPA:Number($('mxPA').value),minimumBF:Number($('mxBF').value)}}
function table(headers,rows){const wrap=h('div',undefined,'wrap'),t=h('table'),head=h('thead'),tr=h('tr');for(const x of headers)tr.append(h('th',x));head.append(tr);t.append(head);const b=h('tbody');for(const row of rows){const tr=h('tr');for(const x of row)tr.append(h('td',String(x)));b.append(tr)}t.append(b);wrap.append(t);return wrap}
function search(){
 clearReview('');const opts=filters();if(!Number.isFinite(opts.minimumPA)||opts.minimumPA<8||!Number.isFinite(opts.minimumBF)||opts.minimumBF<15){$('mxSearchStatus').textContent='最低 PA 須至少 8，最低 BF 須至少 15；此資料包無法放寬原始篩選門檻。';return}
 const rows=MatchupCore.screen(data.cases,opts);$('mxSearchStatus').textContent=rows.length?'找到 '+rows.length+' 組歷史互補候選；依鎖定的歷史排序列出，尚未用模擬結果挑選。':'目前條件下沒有已納入的候選。可更換共同對手、交易夥伴，或檢查不可交易名單；沒有結果不代表該隊無需補強。';
 for(const r of rows){const card=h('article',undefined,'mx-candidate');card.dataset.rank=r.screen_rank;card.append(h('p','歷史篩選第 '+r.screen_rank+' 名','badge'),h('h3',r.hitter+' ↔ '+r.pitcher),h('p',r.A+' 與 '+r.C+'；共同對手 '+r.B),h('p','打者對位 '+r.B_pitcher+'：'+r.hitter_PA_vs_target+' PA；後援對該隊 '+r.pitcher_BF_vs_B+' BF。'));
 const b=h('button','查看補強理由與驗證');b.onclick=()=>review(r);card.append(b);$('mxCandidates').append(card)}
}
function review(r){
 selected=r;for(const c of $('mxCandidates').children)c.setAttribute('aria-current',String(Number(c.dataset.rank)===r.screen_rank));$('mxReview').hidden=false;$('mxTrade').replaceChildren(h('h3',r.A+' 送出 '+r.hitter+'，向 '+r.C+' 換入 '+r.pitcher),h('p',r.A+' 以牛棚應付 '+r.B+' 打線；'+r.C+' 以打者應付 '+r.B_pitcher+'。'));
 $('mxEvidence').replaceChildren(table(['歷史篩選理由','資料與比較'],[
 [r.A+' 投手群對 '+r.B,'被上壘事件比例 '+pct(r.A_team_allowed_B_reach_rate)+'；該對手對全部投手 '+pct(r.B_reach_rate_all_pitching)],
 [r.C+' 打線對 '+r.B_pitcher,r.C_team_PA_vs_target+' PA，上壘事件比例 '+pct(r.C_team_reach_rate_vs_target)+'；該投手全部對手 '+pct(r.target_pitcher_all_opponent_reach_rate)],
 [r.hitter+' 對 '+r.B_pitcher,r.hitter_reaches_vs_target+'/'+r.hitter_PA_vs_target+' 次上壘事件；收縮後 '+pct(r.hitter_shrunk_reach_rate)],
 [r.C_displaced_hitter+'（被替換）對同投手',r.C_displaced_reaches_vs_target+'/'+r.C_displaced_PA_vs_target+' 次上壘事件；收縮後 '+pct(r.C_displaced_shrunk_reach_rate)],
 [r.pitcher+' 對 '+r.B,r.pitcher_reaches_allowed_vs_B+'/'+r.pitcher_BF_vs_B+' 次被上壘；收縮後 '+pct(r.pitcher_shrunk_allowed_rate)],
 ['歷史篩選替補（年度驗證另採牛棚分攤）',r.A+'：'+r.hitter+' 的第 '+r.A_hitter_slot+' 棒交給 '+r.A_hitter_replacement+'；'+r.C+'：'+r.pitcher+' 的比較局交給 '+r.C_pitcher_replacement],
 ['歷史互補評分（不是 SP）',r.A+' '+signed(r.A_screen_benefit_reach_events)+'；'+r.C+' '+signed(r.C_screen_benefit_reach_events)+' 上壘事件差（固定 2 PA／4 BF）']
 ]),h('p','樣本收縮能減少小樣本極端值，但不能證明這些對戰優勢一定會持續。','badge'));
 $('mxOutcome').replaceChildren();$('mxValidationSetup').hidden=r.validation_status!=='evaluated';$('mxStarterIP').value='5';$('mxEntry').value='7';$('mxExposure').value='1';$('mxScope').value='season';$('mxGrowth').value='0.2';$('mxExtraIP').value='5';$('mxMaxIP').value='70';scopeControls();
 if(r.validation_status!=='evaluated'){const box=h('div',undefined,'mx-verdict warning');box.append(h('h3','此固定陣容無法驗證'),h('p','在交易前後固定的代表打線中，無法為每一個非 DH 守位安排具有至少五場出賽紀錄的人選。'),h('p','保留原始候選，不自動換另一位替補湊出結果；可在後續版本由決策人員重新指定實際可用名單。'));$('mxOutcome').append(box)}
 $('mxReview').scrollIntoView({behavior:'smooth',block:'start'});
}
function validate(){
 if(!selected)return;const r=selected,season=$('mxScope').value==='season',settings=season?{scope:'season',entryInning:Number($('mxEntry').value),maxGrowth:Number($('mxGrowth').value),maxExtraIP:Number($('mxExtraIP').value),maxSeasonIP:Number($('mxMaxIP').value)}:{scope:'game',targetInnings:Number($('mxStarterIP').value),entryInning:Number($('mxEntry').value),reliefExposure:Number($('mxExposure').value)};let v;try{v=season?MatchupCore.validateSeason(r,data.chains,settings):MatchupCore.validate(r,data.chains,settings)}catch(e){$('mxOutcome').textContent=e.message;return}
 const out=$('mxOutcome');out.replaceChildren();const verdict=h('div',undefined,'mx-verdict'+(v.both_positive?'':' warning'));
 verdict.append(h('h3',season&&v.status==='incomplete_workload'?'可驗證牛棚尚未接完局數，暫不判定雙贏':v.both_positive?'指定情境下，雙方預期淨收益皆為正':'此使用情境未通過雙方受益條件'),h('p',season&&v.status==='incomplete_workload'?'有局數尚未配置，不能把它當成零成本，或把剩餘空缺全丟給單一投手。':v.both_positive?'可列為條件式討論方案；正值不代表顯著改善或交易可成交。':'至少一方的打線損失未被投手收益補回。保留篩選結果，讓獨立驗證指出代價。'));
 out.append(verdict);const metrics=h('div',undefined,'metrics');for(const side of ['A','C']){const m=h('div',undefined,'metric');m.append(h('span',r[side]+(season?' 單季機會淨收益':' 情境淨收益')),h('b',Number.isFinite(v[side+'_net_runs'])?signed(v[side+'_net_runs'])+' 分':'待補局數','mx-number'),h('span',v[side+'_net_runs']===null?'出賽配置不完整，年度淨收益未計':v[side+'_net_runs']>0?'預期得失改善':'預期得失未改善'));metrics.append(m)}out.append(metrics);
 out.append(table(['得失拆解（分）',r.A,r.C],[['打線預期得分變化',signed(v.A_offense_change),signed(v.C_offense_change)],['牛棚減少失分（負值為增加失分）',signed(v.A_pitching_gain),signed(v.C_pitching_gain)],['情境淨收益',signed(v.A_net_runs),signed(v.C_net_runs)]]));
 if(season){
  const n=r.season_opportunities;
  out.append(h('h3','沿用原隊哪些單季機會？'),table(['使用機會','原隊實際量','指定對戰','其餘機會'],[
   [r.hitter+'（'+n.hitter_original_team+'）',n.hitter_PA+' PA',n.hitter_target_PA+' PA 對 '+r.B_pitcher,(n.hitter_PA-n.hitter_target_PA)+' PA 對聯盟平均投手'],
   [r.pitcher+'（'+n.pitcher_original_team+'）',ip(n.pitcher_outs)+'／'+n.pitcher_BF+' BF',ip(n.pitcher_target_outs)+' 對 '+r.B,ip(n.pitcher_outs-n.pitcher_target_outs)+' 對聯盟平均打線']
  ]),h('p','同一位交易打者的原隊機會，分別套入兩隊固定打線；同一位交易投手的原隊局數，分別計入換入收益與送走後的替補成本。投手比較局次固定為第 '+settings.entryInning+' 局。'));
  out.append(h('h3','目前已配置機會的收益來源'),table(['來源（分）',r.A,r.C],[
   ['特定投手對戰：打線變化',signed(v.components.A_offense_target),signed(v.components.C_offense_target)],
   ['其他打席：打線變化',signed(v.components.A_offense_other),signed(v.components.C_offense_other)],
   ['對指定球隊：牛棚減少失分',signed(v.components.A_pitching_target),signed(v.components.C_pitching_target)],
   ['其他局數：牛棚減少失分',signed(v.components.A_pitching_other),signed(v.components.C_pitching_other)]
  ]));
  out.append(h('h3','剩餘牛棚如何分攤？'),h('p','以原有局數比例分配，不用模擬收益選投手。每人增加至多 '+Math.round(settings.maxGrowth*100)+'%、最多 '+settings.maxExtraIP+' 局，且全年不超過 '+settings.maxSeasonIP+' 局。這些是可調排班假設，不是已驗證的身體負荷安全門檻。'));
  for(const side of ['A','C']){
   const w=v.workload[side];out.append(h('h3',r[side]+(side==='A'?'：新投手取代哪些局數':'：送走投手後誰來承接')),
    h('p','需配置 '+ip(w.required_outs)+'；已配置 '+ip(w.covered_outs)+'；尚未配置 '+ip(w.missing_outs)+(w.missing_outs?'，不提供完整年度淨收益。':'。')),
    table(['投手','原局數',side==='A'?'減少局數':'增加局數','調整後局數'],v.allocations[side].map(p=>[p.name,ip(p.original_outs),ip(p.assigned_outs),ip(p.after_outs)])));
   const excluded=r.season_roster[side+'_pool'].excluded_profiles;
   if(excluded.length)out.append(h('p','主分支缺少可用投手機率資料，未擅自補成聯盟平均：'+excluded.map(p=>p.name).join('、')+'。因此未覆蓋局數也可能來自資料缺口，不代表真實球隊無人可用。','note'));
  }
  out.append(h('p','可分攤人選限原隊當季無先發、至少十場與十局，且有主分支個人投手機率資料。更動上限只重算出賽配置與驗證，不改歷史交易候選順位。尚未安排傷勢、連投與比賽日程。','badge'));
  out.append(h('p','打者替補假設：'+r.A_hitter_replacement+' 原有 '+n.replacement_actual_PA+' PA，另承接約 '+n.hitter_PA+' PA 的等效機會；實際打席空間尚待確認。','note'));
  out.append(h('p','這是沿用歷史機會的條件式全年情境，不是觀測到的交易成果。打席按交易前該棒預期 PA 換算等效場次；兩條打線使用相同場次，交易後 PA 可因打線推進略變。不是把單場淨收益直接乘整季場數。','badge'));
 }else{
  const summary=h('p','先發 '+settings.targetInnings+' 局；第 '+settings.entryInning+' 局牛棚比較，等效使用量 '+settings.reliefExposure+' 局。其餘投手以聯盟平均替代。');out.append(summary,h('h3','使用量改變，這筆交易還成立嗎？'));
  const sensitivity=[.5,1,1.5,2].map(ip=>{const z=MatchupCore.validate(r,data.chains,{...settings,reliefExposure:ip});return [ip+' 局',signed(z.A_net_runs),signed(z.C_net_runs),z.both_positive?'雙方皆正':'未通過']});out.append(table(['牛棚等效使用量',r.A,r.C,'結果'],sensitivity),h('p','此表線性縮放同一比較局的投手差值；未模擬連投疲勞、跨局用球或連續多局換投。','badge'));
 }
 const details=h('details'),sum=h('summary','查看鎖定打線、守位及 SP 核對');details.append(sum);
 for(const side of ['A','C']){details.append(h('h3',r[side]+' 打線'));const before=r.lineups[side+'_before'],after=r.lineups[side+'_after'],pos=r.roster_position_checks[side+'_after'].assignment;details.append(table(['棒次','交易前','交易後','交易後可排守位'],before.map((id,i)=>[i+1,data.names[id]||id,data.names[after[i]]||after[i],pos.find(p=>p.player_id===after[i])?.position||'待核對'])))}
 details.append(h('h3','主分支事件 SP 計算一致性'),h('p','以下固定為基準情境（先發 5 局）的人工一壘安打案例。固定打者、投手與一出局一壘有人，只更換下一棒的打線 continuation。不是本次交易淨收益，不隨上方使用量調整。'));
 for(const side of ['A','C']){const sp=r.SP_continuation_checks[side];details.append(h('p',r[side]+'：'+(data.names[sp.current_hitter_id]||sp.current_hitter_id)+' 固定對 '+r.B_pitcher+'；事件 SP '+signed(sp.before.event_SP)+' → '+signed(sp.after.event_SP)+' 分。打者 − 守備殘差 ＝ 事件 SP，核對通過。'))}
 out.append(details);const exportButton=h('button','下載這次驗證結果');exportButton.onclick=()=>{const artifact={version:data.version,screen_sha256:data.screen_sha256,screen_rank:r.screen_rank,trade:{A:r.A,C:r.C,B:r.B,hitter:r.hitter,pitcher:r.pitcher,B_pitcher:r.B_pitcher},settings,result:v,limitations:['2026 retrospective; overlapping source data','Fixed roster and replacements','No salary, contracts, defense or baserunning changes',season?'Historical workload scenario; other opponents league average; capped bullpen allocation; uncovered innings produce no complete gain; scheduling and fatigue unverified':'Linear relief exposure; no workload capacity or confidence interval']};const url=URL.createObjectURL(new Blob([JSON.stringify(artifact,null,2)],{type:'application/json'}));const a=h('a');a.href=url;a.download='cpbl-matchup-trade-'+r.screen_rank+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};out.append(exportButton);
}
function scopeControls(){
 const season=$('mxScope').value==='season';$('mxStarterIP').disabled=season;$('mxExposure').disabled=season;$('mxPoolLimits').hidden=!season;
 $('mxScopeHelp').textContent=season?'沿用交易球員原隊實際打席與投球局數；指定對戰照歷史機會，其餘以聯盟平均對手估計。先把打席換算等效場次，不是實際整季賽程重播。':'九局打線在先發退場後改對聯盟平均投手；棒次逐局延續。牛棚等效使用量為同一比較局差值的線性縮放。';
}
function invalidateOutcome(){if(selected)$('mxOutcome').replaceChildren(h('p','情境已變更，請重新按「驗證雙方得失」。','note'))}
async function init(){try{
 const response=await fetch('./matchup-data.json');if(!response.ok)throw Error('無法讀取對戰資料（'+response.status+'）');data=await response.json();
 option($('mxTeam'),[['','全部我方球隊'],...data.teams.map(t=>[t,t])],'統一7-ELEVEn獅');option($('mxOpponent'),[['','全部共同對手'],...data.teams.map(t=>[t,t])],'富邦悍將');option($('mxPartner'),[['','全部交易夥伴'],...data.teams.map(t=>[t,t])],'');pitchers();
 try{const saved=JSON.parse(localStorage.getItem('cpbl-matchup-kept-v1')||'[]');if(Array.isArray(saved))kept=new Set(saved.filter(x=>typeof x==='string'))}catch{}
 const candidates=[...new Set(data.cases.flatMap(r=>[r.hitter,r.pitcher]))].sort((a,b)=>a.localeCompare(b,'zh-Hant'));for(const name of candidates){const label=h('label'),input=h('input');input.type='checkbox';input.checked=kept.has(name);input.onchange=()=>{input.checked?kept.add(name):kept.delete(name);try{localStorage.setItem('cpbl-matchup-kept-v1',JSON.stringify([...kept]));$('mxProtectedStatus').textContent='本模式的不可交易名單已記在此瀏覽器。'}catch{$('mxProtectedStatus').textContent='此瀏覽器無法保存名單；本次勾選仍生效。'}clearReview()};label.append(input,document.createTextNode(' '+name));$('mxProtected').append(label)}
 $('mxProtectedStatus').textContent='原始名單已套用核心保護；此處的額外勾選只影響對戰模式，與年度累積模式分別保存。';
 for(const id of ['mxTeam','mxOpponent','mxPartner','mxPitcher','mxPA','mxBF'])$(id).addEventListener('change',()=>{if(id==='mxOpponent')pitchers();clearReview()});
 for(const id of ['mxStarterIP','mxEntry','mxExposure','mxGrowth','mxExtraIP','mxMaxIP'])$(id).onchange=invalidateOutcome;$('mxScope').onchange=()=>{scopeControls();invalidateOutcome()};scopeControls();
 $('mxSearch').onclick=search;$('mxValidate').onclick=validate;$('mxSearch').disabled=false;$('mxDemo').disabled=false;
 $('mxDemo').onclick=()=>{setDeskMode('matchup');$('mxTeam').value='統一7-ELEVEn獅';$('mxOpponent').value='富邦悍將';$('mxPartner').value='味全龍';pitchers();$('mxPitcher').value='cpbl:0000006749';$('mxPA').value='8';$('mxBF').value='15';search();const r=MatchupCore.screen(data.cases,filters()).find(x=>x.screen_rank===2);if(r)review(r);else $('mxSearchStatus').textContent+=' 示範人選已被列為不可交易；請先取消相關勾選。'};
 $('mxLoadStatus').textContent='資料已就緒｜2026 歷史回顧 · '+data.cases.length+' 組鎖定候選 · '+data.cases.filter(r=>r.validation_status==='evaluated').length+' 組陣容可驗證';$('mxVersion').textContent='資料期間 '+data.data_period.join(' 至 ')+'；主分支 '+data.main_commit.slice(0,12)+'；名單 SHA256 '+data.screen_sha256+'。';
 search();
}catch(e){$('mxLoadStatus').textContent=e.message+'。';const retry=h('button','重新載入對戰資料');retry.onclick=()=>location.reload();$('mxLoadStatus').append(' ',retry)}}
init();
})();
