import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TheaterShow,ShowEvents,decodeShowPeer,allowedShowAsset,showStage,showRank,SHOW_TIMEOUT} from '../src/theater-show'
import {createThroneDuel} from '../src/throne-duel'
import {TheaterAttract} from '../src/theater-attract'
import {SELECT_FIGHTERS} from '../src/fighter-select'
import {fightTexturePaths} from '../src/fight-textures'
import {stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {twinCue} from '../vendor/ruwa/src/combat/twin-tempest'
function room(){let now=1795912789310;const clients:TheaterShow[]=[];const mail:{from:string;raw:string}[]=[]
 const add=(id:string)=>{const c=new TheaterShow(id,id,raw=>mail.push({from:id,raw}),now);clients.push(c);return c}
 const tick=(ms=100)=>{for(let t=0;t<ms;t+=100){now+=100;for(const c of clients)c.tick(now);for(const m of mail.splice(0))for(const c of clients)if(c.self.id!==m.from)c.receive(m.raw,now)}}
 return {add,tick,clients,get now(){return now}}
}

test('every current fighter and enemy texture is accepted by spectator playback',()=>{
 for(const fighter of SELECT_FIGHTERS)for(const path of fightTexturePaths(fighter)){
  assert.ok(allowedShowAsset(path.replace(/^assets\//,'')),`${fighter}: ${path}`)
 }
})
test('unoccupied stage rotates through all five fighters and wraps cleanly',()=>{
 const show=new TheaterShow('viewer','Viewer',()=>{},0)
 for(let round=0;round<2;round++)for(let i=0;i<SELECT_FIGHTERS.length;i++){
  const now=(round*SELECT_FIGHTERS.length+i)*8000
  assert.equal(show.status(now).fighter,SELECT_FIGHTERS[i])
  assert.equal(show.status(now+7999).fighter,SELECT_FIGHTERS[i])
 }
})
test('simultaneous seat requests converge on one owner and stable queue order',()=>{
 const r=room(),b=r.add('b'),a=r.add('a'),c=r.add('c');b.request(r.now);a.request(r.now);c.request(r.now+1);r.tick(2500)
 for(const p of r.clients){assert.equal(p.status(r.now).owner,'a');assert.deepEqual(p.status(r.now).queue,['b','c'])}
 a.cancel();r.tick(1200);for(const p of r.clients)assert.equal(p.status(r.now).owner,'b')
 c.cancel();r.tick(1000);assert.deepEqual(b.status(r.now).queue,[])
})
test('late arriving coordinator preserves a live owner; disconnect promotes next',()=>{
 const r=room(),host=r.add('m');host.request(r.now);r.tick(2000);assert.equal(host.status(r.now).owner,'m')
 const early=r.add('a'),next=r.add('n');next.request(r.now);for(let i=0;i<25;i++){r.tick(100);assert.equal(host.status(r.now).mine,true,'coordinator handover must not interrupt the challenger')}
 for(const p of r.clients)assert.equal(p.status(r.now).owner,'m')
 r.clients.splice(r.clients.indexOf(host),1);r.tick(SHOW_TIMEOUT+1600)
 assert.equal(early.status(r.now).owner,'n');assert.equal(next.status(r.now).mine,true)
})
test('unused reservation expires and terminal result holds then releases the throne',()=>{
 const r=room(),a=r.add('a'),b=r.add('b');a.request(r.now);b.request(r.now+1);r.tick(48000);assert.equal(b.status(r.now).owner,'b')
 const d=createThroneDuel();d.phase='victory';const f=new ShowEvents().frame(d,[],[],r.now);b.setFrame(f);r.tick(1000);assert.equal(a.status(r.now).frame?.phase,'victory');r.tick(11000);assert.equal(b.status(r.now).owner,'');assert.equal(b.self.request,0)
})
test('cheers have per-person cooldown, decay, and no late-join replay',()=>{
 const r=room(),a=r.add('a'),b=r.add('b');r.tick(2000);assert.ok(a.cheer(r.now));assert.equal(a.cheer(r.now+1),false);r.tick(1000);assert.equal(b.status(r.now).cheers,20)
 const late=r.add('z');r.tick(1000);assert.equal(late.status(r.now).cheers,0);r.tick(15000);assert.equal(b.status(r.now).cheers,0)
})
test('malformed, oversized, stale and external-URL payloads never reach viewers',()=>{
 const r=room(),a=r.add('a');const d=createThroneDuel(),f=new ShowEvents().frame(d,[],[]),p={v:1,id:'b',name:'B',seq:1,request:0,cheer:0,fighter:'tendai',frame:f}
 assert.ok(a.receive(JSON.stringify(p),r.now));assert.equal(a.receive(JSON.stringify(p),r.now+100),false)
 assert.equal(decodeShowPeer('x'.repeat(24001)),null);assert.equal(decodeShowPeer('{'),null)
 f.sprites=[{id:0,path:'https://evil/image.png',uv:[0,0,1,1],p:[0,0,0],s:[1,1,1],q:[0,0,0,1],color:[1,1,1,1],box:false}]
 assert.equal(decodeShowPeer(JSON.stringify(p)),null);f.sprites[0].path='art/../secrets.png';assert.equal(decodeShowPeer(JSON.stringify(p)),null)
})
test('show moments follow real combo/punish/KO transitions and preserve stage reveal',()=>{
 const d=createThroneDuel(),e=new ShowEvents();e.frame(d,[],[],1000);d.combat.fighters[0].combo=6;assert.equal(e.frame(d,[],[],1100).moment,'six');d.combat.fighters[0].combo=12;assert.equal(e.frame(d,[],[],1200).moment,'twelve');d.punishes++;assert.equal(e.frame(d,[],[],1300).moment,'counter');d.combat.fighters[1].hp=0;assert.equal(e.frame(d,[],[],1400).moment,'ko');d.phase='victory';d.encounter=3;d.revealTicks=120;d.finishTicks=60;d.bestCombo=12;const f=e.frame(d,[],[],1500);assert.equal(f.moment,'victory');assert.equal(showStage(f)?.encounter,3);assert.equal(showStage(f)?.revealTicks,120);assert.match(showRank(f),/^[SABC]$/)
})
test('five silent attract demos contain their own current art and keep Ganana attached without boss spoilers',()=>{
 const a=new TheaterAttract()
 for(const f of SELECT_FIGHTERS){const paths=new Set<string>();for(let i=0;i<480;i++){const sprites=a.sample(f,1/60);assert.equal(sprites.length,f==='ontherise'?2:1);for(const s of sprites){paths.add(s.path);assert.ok(allowedShowAsset(s.path),s.path);assert.ok(s.p.every(Number.isFinite));assert.ok(!s.path.includes('marionette'));if(f==='empress-trash')assert.ok(s.path.startsWith('art/roster-detail-v1/empress-'))}}assert.ok(paths.size>0)}
})
test('expired synced entities cannot resurrect from unchanged component state',()=>{
 const r=room(),a=r.add('a'),b=r.add('b');b.request(r.now);r.tick(2000);const stale=JSON.stringify(b.self);r.clients.splice(1,1);r.tick(SHOW_TIMEOUT+1000)
 assert.equal(a.receive(stale,r.now),false);assert.equal(a.status(r.now).owner,'');assert.equal(a.status(r.now).audience,1)
})
test('real twelve-hit partner receipts trigger six and twelve exactly once per chain',()=>{
 const d=createThroneDuel(true,'run',0,'ontherise'),events=new ShowEvents(),moments:string[]=[],s=d.combat,[h,e]=s.fighters
 d.phase='fighting';h.x=120;e.x=162;let prior=0
 for(let tick=0;tick<1100;tick++){
  const p=s.twinPair,tap=tick===0||!!p&&!s.hitStop&&twinCue(p).open&&!p.pending&&!h.previous.uppercut
  stepCombat(s,{[h.id]:{...NO_INPUT,uppercut:tap},[e.id]:NO_INPUT})
  const f=events.frame(d,[],[],tick*1000/60)
  if(f.momentSerial!==prior){moments.push(f.moment);prior=f.momentSerial}
 }
 assert.deepEqual(moments,['six','twelve']);assert.equal(s.events.filter(e=>e.kind==='hit'&&e.move==='twin-tempest').length,12)
})

test('cancel and immediate rejoin cannot use the previous reservation',()=>{
 const r=room(),a=r.add('a'),b=r.add('b');b.request(r.now);r.tick(2000);assert.equal(b.status(r.now).mine,true)
 b.cancel();assert.equal(b.status(r.now).mine,false);b.request(r.now);assert.equal(b.status(r.now).mine,false)
 r.tick(1500);assert.equal(b.status(r.now).mine,true);assert.equal(a.status(r.now).owner,'b')
})
