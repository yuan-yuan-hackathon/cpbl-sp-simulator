'use strict';
const assert=require('node:assert/strict'),H=require('../upstream/hitter-trades.js'),I=require('../upstream/trade-interactive-core.js'),Reasons=require('../upstream/trade-reasons.js'),Search=require('../upstream/trade-search.js');
const j=n=>require('../upstream/'+n+'.json'),history=j('role-adjusted-history'),season=j('trade-season'),roster=require('../lineup/trade-data.json'),summary=j('team-position-summary');
const data=H.build(history,season,roster,summary),a=data.pool.find(p=>p.name==='林澤彬'),c=data.pool.find(p=>p.name==='張皓崴');assert(a&&c);
const manual=H.assess(a,c,summary,'CF','2B');assert.equal(manual.trade_kind,'hitter_hitter');assert.deepEqual(manual.A_package.map(p=>p.name),['林澤彬']);assert.deepEqual(manual.C_package.map(p=>p.name),['張皓崴']);assert.equal(manual.screen_eligible,false);assert.equal(manual.validation_status,'pending_configuration');assert(a.protected);assert(c.positions.some(p=>p.position==='CF'&&p.starts===34));assert.throws(()=>H.assess(a,c,summary,'C','2B'));
const same=H.assess(a,{...c,registeredPosition:'2B'},summary,'2B','2B');assert.equal(same.A_need_gain,c.value-a.value);assert.equal(same.C_need_gain,a.value-c.value);assert.equal(same.A_need_gain+same.C_need_gain,0);assert.equal(same.screen_eligible,false);
assert.equal(manual.position_screen.A.changes['2B'],-a.value);assert.equal(manual.position_screen.A.changes.CF,c.value);
assert.throws(()=>H.assess(a,{...c,team:a.team},summary));
for(const r of data.rows){assert(r.screen_eligible);assert(!r.A_package[0].protected&&!r.C_package[0].protected);for(const k of ['A','C']){const s=r.position_screen[k];assert(s.before<0);assert(s.gain>=.1);assert(s.donorAfter>=0);}assert(!JSON.stringify(r).includes('net_runs'));}
if(data.rows.length){const row=data.rows[0],opts={team:row.A,partner:row.C};assert(I.filter([row],opts).length===1);assert(I.filter([row],{...opts,excluded:[row.C_package[0].name]}).length===0);assert(I.filter([row],{...opts,goal:'starter'}).length===0);assert.deepEqual(I.perspective(row,row.C).outgoing,row.pitcher);}
const reason=Reasons.explain(manual,a.team);assert(reason.need.includes('CF'));assert(!Object.values(reason).join('').includes('undefined'));assert(!reason.counter.includes('牛棚'));
const legacy=Search.build(history,season,j('trade-pitchers'),j('pitcher-roles'),j('surplus-lineup'));assert.equal(legacy.rows.length,261);assert.equal(legacy.rows.filter(r=>r.validation_status==='evaluated').length,33);
// Bridge preserves padded IDs and direction for either selected team.
for(const team of [manual.A,manual.C]){const v=I.perspective(manual,team),send=manual[v.side+'_package'],receive=manual[v.other+'_package'];assert.equal(send.length,1);assert.equal(receive.length,1);assert(roster.players['cpbl:'+send[0].id]);assert(roster.players['cpbl:'+receive[0].id]);}
console.log('PASS: manual/automatic hitter exchanges, outgoing costs, protection, positions, exclusions, both directions; legacy 261 candidates unchanged. New eligible position scenarios:',data.rows.length);
console.log('Requested manual scenario:',JSON.stringify(manual.position_screen));
