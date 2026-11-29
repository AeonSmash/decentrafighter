import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearseThrow} from '../src/throw-rehearsal'
import {CLINCH_HITS} from '../vendor/ruwa/src/combat/clinch'
import {grappleLandmarks,grappleHand} from '../src/grapple-presentation'
const cast=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const

test('each punch loads before damage, connects on receipt, freezes both poses, then retracts',()=>{
 for(const enemy of cast)for(const role of ['hero','enemy'])for(const facing of [-1,1] as const){
  const take=rehearseThrow(enemy,role,facing,'hit','grapple'),a=role==='hero'?0:1,b=1-a
  for(const hit of CLINCH_HITS){
   const at=(age:number)=>take.frames.find(f=>f.grab?.frame===age)!
   const before=at(hit-1),contact=at(hit),retract=at(hit+5),recover=at(hit+14)
   const beat=CLINCH_HITS.indexOf(hit)
   assert.equal((before.cells[a].cell as {pose:number}).pose,role==='hero'?1+beat*2:1)
   assert.equal((contact.cells[a].cell as {pose:number}).pose,role==='hero'?2+beat*2:beat===0?2:3)
   assert.equal((contact.cells[b].cell as {pose:number}).pose,role==='enemy'?2+beat*2:beat===0?5:6)
   assert.equal((retract.cells[a].cell as {pose:number}).pose,role==='hero'?1+beat*2:1)
   assert.equal((recover.cells[b].cell as {pose:number}).pose,0)
   const held=take.frames.filter(f=>f.grab?.frame===hit)
   assert.ok(held.length>=8)
   for(const freeze of held)assert.deepEqual(freeze.cells,contact.cells)
   // Receiver's push follows the pause, stays grounded and settles before the next blow.
   assert.ok((at(hit+3).cells[b].x-contact.cells[b].x)*facing>0)
   assert.equal(at(hit+3).cells[b].y,contact.cells[b].y)
   assert.equal((recover.cells[b].x-recover.cells[a].x)*facing,34)
   const striker=role==='hero'?'tendai':enemy,receiver=role==='hero'?enemy:'tendai'
   const hand=grappleHand({grappleStyle:striker,artRevision:role==='hero'?'unified-v1':undefined},hit===24?'body':'head',hit),surface=grappleLandmarks[receiver][hit===24?'receiveBody':'receiveHead']
   assert.equal(contact.cells[a].x+facing*hand.x,contact.cells[b].x-facing*surface)
  }
 }
})

test('escape guidance prepares, shows only legal fresh-tap windows, drains and confirms a real break',()=>{
 const take=rehearseThrow('curtain-rigger','enemy',1,'hit','grapple')
 const at=(frame:number)=>take.frames.find(f=>f.grab?.frame===frame)!
 assert.equal(at(10).escape?.mode,'prepare')
 assert.match(at(10).escape!.detail,/Release Shift/)
 for(const [start,end] of [[32,62],[84,114]]){
  assert.equal(at(start-1).escape?.mode,'prepare')
  assert.equal(at(start).escape?.mode,'open')
  assert.equal(at(start).escape?.progress,1)
  assert.ok(at(end-1).escape!.progress<.04)
  assert.notEqual(at(end).escape?.mode,'open')
 }
 assert.equal(at(128).escape,null)
 const held=rehearseThrow('curtain-rigger','enemy',1,'held-escape','grapple')
 assert.match(held.frames.find(f=>f.grab?.frame===40)!.escape!.detail,/RELEASE, THEN TAP/)
 const escaped=rehearseThrow('curtain-rigger','enemy',1,'escape-first','grapple')
 const success=escaped.frames.find(f=>f.escape?.mode==='success')!
 assert.ok(success);assert.equal(success.grab,null);assert.equal(success.hp[0],135)
 assert.equal(escaped.frames.at(-1)!.escape,null)
})
