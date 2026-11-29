import test from 'node:test'
import assert from 'node:assert/strict'
import {castSprites,spriteClips,sampleCastSprite,CurtainSpriteSelector,type SpriteCharacter} from '../src/cast-sprites'
import {createThroneDuel,duelRigger} from '../src/throne-duel'
import {CURTAIN_CLIPS} from '../src/cast-motion'
import {readFileSync,existsSync} from 'node:fs'

test('sprite pack covers every first-duel state and preserves contact windows',()=>{
 const clips=spriteClips('curtain-rigger');for(const name of CURTAIN_CLIPS)assert.ok(clips[name])
 for(const [name,start,active] of [['Jab',4,3],['Sweep',12,5],['Lunge',11,8]] as const){const contact=sampleCastSprite('curtain-rigger',name,start);for(let t=start;t<start+active;t++)assert.equal(sampleCastSprite('curtain-rigger',name,t).pose,contact.pose);assert.notEqual(sampleCastSprite('curtain-rigger',name,start-1).pose,contact.pose);assert.notEqual(sampleCastSprite('curtain-rigger',name,start+active).pose,contact.pose)}
})
test('sprite clocks loop or clamp, freeze on hitstop, and retain facing without mutating combat',()=>{
 for(const id of Object.keys(castSprites.characters) as SpriteCharacter[])for(const [name,c] of Object.entries(spriteClips(id))){assert.equal(sampleCastSprite(id,name,c.duration).pose,(c.loop?c.frames[0]:c.frames.at(-1))!.pose)}
 const d=createThroneDuel(),selector=new CurtainSpriteSelector();const first=selector.sample(d);d.combat.frame=27;d.combat.hitStop=4;assert.equal(selector.sample(d).frame,first.frame)
 const f=duelRigger(d);f.attack={move:'low-hk',frame:12,connected:false,confirmed:false,facing:-1,missed:false};const before=JSON.stringify(d),s=selector.sample(d);assert.equal(s.facing,-1);assert.equal(s.frame.pose,sampleCastSprite('curtain-rigger','Sweep',12).pose);assert.equal(JSON.stringify(d),before)
})
test('reviewed sprite contact report and runtime bytes belong to installed sheets',()=>{
 const report=JSON.parse(readFileSync('assets/animations/marionette-sprites-v2/validation.json','utf8'))
 assert.equal(report.clips,24);for(const c of report.contacts)assert.ok(Math.abs(c.difference)<=5)
 for(const c of report.contacts)assert.equal(c.originalContactPixelsIdentical,true)
 for(const sheet of Object.keys(report.atlases)){const overlay='assets/animations/cast-attack-inbetweens-v1/packed/'+sheet;const packed=readFileSync(existsSync(overlay)?overlay:'assets/animations/marionette-sprites-v2/packed/'+sheet);assert.deepEqual(packed,readFileSync('public/art/marionette-sprites/'+sheet));assert.deepEqual(packed,readFileSync('scene/assets/art/marionette-sprites/'+sheet))}
})

test('in-betweens retain every v1 duration, root, and looping contract',()=>{
 const old=JSON.parse(readFileSync('assets/animations/marionette-sprites-v1/manifest.json','utf8'))
 assert.deepEqual(castSprites.origin,old.origin)
 for(const id of Object.keys(castSprites.characters) as SpriteCharacter[])for(const [name,c] of Object.entries(spriteClips(id))){if(name.startsWith('Hit_')||['Block_Low','Block_Release','Block_Low_Release'].includes(name))continue;const before=old.characters[id].animations[name];assert.equal(c.duration,before.duration);assert.equal(c.loop,before.loop);assert.ok(c.frames.length>=before.frames.length);if(name!=='Guard_Low')assert.ok(c.frames.length>before.frames.length)}
 const report=JSON.parse(readFileSync('assets/animations/marionette-sprites-v2/validation.json','utf8'))
 for(const a of report.anchors){assert.ok(a.roundingError<=.5);if(a.role!=='mask')assert.equal(a.bottom,168)}
})
