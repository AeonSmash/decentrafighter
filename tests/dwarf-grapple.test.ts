import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import art from '../src/art/ember-dwarf.json'
import {DwarfRehearsal} from '../src/ember-dwarf-motion'
import {DWARF_GRAPPLE} from '../src/dwarf-grapple-motion'
const tick=(s:DwarfRehearsal,n:number)=>{for(let i=0;i<n;i++)s.tick()}
const until=(s:DwarfRehearsal,f:()=>boolean)=>{for(let i=0;i<400&&!f();i++)s.tick();assert.ok(f(),'Timeline reached expected state')}
const hash=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex')

test('dwarf grapple: 20 unique drawings fill existing space; all prior clips and seven atlases preserved',()=>{
 const base=JSON.parse(readFileSync('assets/animations/ember-dwarf-grapple-v1/baseline/manifest.json','utf8'))
 const audit=JSON.parse(readFileSync('assets/animations/ember-dwarf-grapple-v1/packing.json','utf8'))
 const build=JSON.parse(readFileSync('review/ember-dwarf-grapple-v1/build.json','utf8'))
 const sources=JSON.parse(readFileSync('assets/animations/ember-dwarf-grapple-v1/source-hashes.json','utf8'))
 for(const [n,h] of Object.entries(sources))assert.equal(hash('assets/animations/ember-dwarf-grapple-v1/'+n),h)
 for(const [n,c] of Object.entries(base.animations))assert.deepEqual((art.animations as any)[n],c)
 for(const [n,h] of Object.entries(build.preservedAtlasHashes))assert.equal(hash('public/art/ember-dwarf-v1/'+n),h)
 // Pocket Furnace appends ten poses on atlas 8; original grapple cells stay fixed.
 assert.equal(art.counts.clips,27);assert.equal(art.counts.characterFrames,270);assert.equal(art.counts.atlases,12);assert.equal(art.counts.rgbaBytesNoMips,48*1024*1024)
 assert.equal(art.counts.loadedInBossRun,true)
 for(const name of ['grab','throw'] as const){
  assert.equal(art.animations[name].frames.length,10);assert.equal(audit[name].uniqueDrawings,10)
  assert.equal(new Set(audit[name].frames.map((f:any)=>f.uniformScale)).size,1)
  for(const f of audit[name].frames){const [x,y,r,b]=f.alphaBounds;assert.ok(x>0&&y>0&&r<192&&b<192);assert.equal(f.groundY,168)}
 }
 assert.equal(audit.throw.frames[0].pixelSha256,audit.grab.frames[9].pixelSha256)
})

test('dwarf grapple: mirrored paired grips, all exposures, one heavy landing and face-opponent recovery',()=>{
 for(const facing of [1,-1] as const){
  const s=new DwarfRehearsal();s.facing=facing;s.previewGrapple('throw')
  const seen={grab:new Set<number>(),throw:new Set<number>()};let lands=0,lastCue=0,maxHeight=0
  for(let i=0;i<260;i++){
   const g=s.grapple,p=g.receiver
   if(s.clip==='grab'||s.clip==='throw')seen[s.clip].add(s.frame)
   if(p){
    maxHeight=Math.max(maxHeight,p.hip.y)
    if(g.attached){assert.ok(Math.abs(p.shoulder.x-g.grip!.x-7)<.0001);assert.ok(Math.abs(p.shoulder.y-g.grip!.height+4)<.0001)}
    for(const [a,b,len] of [['hip','shoulder',30],['hip','kneeL',16],['kneeL','footL',18],['shoulder','elbowL',16],['elbowL','handL',17]] as const){
     assert.ok(Math.abs(Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y)-len)<.06,`${g.phase} ${s.clip} ${s.frame}: ${a}-${b}`)
    }
    assert.ok(p.footL.y>=0&&p.footR.y>=0)
   }
   if(g.cue&&g.cue.id!==lastCue){lastCue=g.cue.id;if(g.cue.kind==='land'){
    lands++;assert.equal(s.hits,1);assert.equal(s.hitstop,DWARF_GRAPPLE.landingPause)
    const snapshot=JSON.stringify({p:g.receiver,clip:s.clip,frame:s.frame})
    for(let n=0;n<DWARF_GRAPPLE.landingPause;n++){s.tick();assert.equal(JSON.stringify({p:g.receiver,clip:s.clip,frame:s.frame}),snapshot)}
   }}
   s.tick()
  }
  assert.equal(seen.grab.size,10);assert.equal(seen.throw.size,10);assert.equal(lands,1);assert.equal(s.hits,1);assert.equal(s.eventId,1)
  assert.ok(maxHeight>100);assert.equal(s.clip,'idle');assert.equal(s.facing,-facing);assert.ok(s.targetX*facing<-70);assert.equal(s.x,0);assert.equal(s.grapple.active,false)
 }
})

test('dwarf grapple: close guard can be grabbed; duck, missed reach and premature throw never cause damage',()=>{
 for(const defense of ['block','duck','miss'] as const){
  const s=new DwarfRehearsal();s.defense=defense;s.previewGrapple('throw');tick(s,280)
  assert.equal(s.hits,defense==='block'?1:0);assert.equal(s.grapple.active,false)
 }
 const s=new DwarfRehearsal();s.start('hook');const clip=s.clip;assert.equal(s.throwHeld(),false);assert.equal(s.breakGrip(),false);assert.equal(s.clip,clip)
 tick(s,100);s.targetX=150;assert.ok(s.grab());assert.equal(s.throwHeld(),false);tick(s,150);assert.equal(s.hits,0)
})

test('dwarf grapple: deliberate throw input, escape and timeout release without ghost impacts',()=>{
 const s=new DwarfRehearsal();s.previewGrapple('grab');until(s,()=>s.grapple.phase==='hold');assert.equal(s.hits,0)
 assert.equal(s.start('jab'),false);assert.equal(s.jump(),false);s.setGuard('block-high');assert.equal(s.clip,'grab')
 assert.ok(s.throwHeld());assert.equal(s.throwHeld(),false);tick(s,220);assert.equal(s.hits,1)
 for(const early of [true,false]){
  const d=new DwarfRehearsal();d.previewGrapple('grab',early);until(d,()=>d.grapple.phase==='escape');assert.equal(d.throwHeld(),false)
  tick(d,40);assert.equal(d.clip,'idle');assert.equal(d.grapple.active,false);assert.equal(d.hits,0);assert.ok(d.targetX>45);assert.ok(d.start('jab'))
 }
 const d=new DwarfRehearsal();d.previewGrapple('throw',true);tick(d,220);assert.equal(d.hits,0);assert.equal(d.facing,1)
})

test('dwarf grapple: reset and incoming reaction release target and prevent old throw receipts',()=>{
 for(const stage of ['held','flight','landed']){
  const s=new DwarfRehearsal();s.previewGrapple('throw')
  until(s,()=>stage==='held'?s.grapple.attached:stage==='flight'?s.grapple.released:s.hits===1)
  const hits=s.hits;s.receiveHit('body');tick(s,160);assert.equal(s.hits,hits);assert.equal(s.grapple.receiver,undefined);assert.equal(s.clip,'idle')
  s.previewGrapple('throw');until(s,()=>s.grapple.attached);s.previewDefense('jump');tick(s,200);assert.equal(s.hits,hits);assert.equal(s.grapple.active,false)
 }
})

test('dwarf grapple: contact tolerance is local and symmetric; misses retract open hands',()=>{
 for(const facing of [1,-1] as const)for(const offset of [-9,9,-9.1,9.1]){
  const s=new DwarfRehearsal();s.facing=facing;s.x=25;s.targetX=25+(art.animations.grab.grips[4].x+7+offset)*facing
  s.grab(true);let whiff=false,maxFrame=0
  for(let i=0;i<260;i++){if(s.grapple.phase==='whiff')whiff=true;if(s.clip==='grab')maxFrame=Math.max(maxFrame,s.frame);s.tick()}
  assert.equal(s.hits,Math.abs(offset)<=9?1:0);assert.equal(whiff,Math.abs(offset)>9);assert.equal(s.x,25)
  if(whiff)assert.equal(maxFrame,3)
 }
})
