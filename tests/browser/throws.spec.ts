import {test,expect} from '@playwright/test'
import {writeFileSync,mkdirSync} from 'node:fs'
test('paired rehearsal loads every cast, plays three normal-speed loops, and shows actual damage/hold',async({page})=>{
 test.setTimeout(60000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/throws.html');await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
 await page.getByRole('button',{name:'Enable sound'}).click()
 await page.waitForFunction(()=>(window as any).throwSnapshot().loops>=3)
 const snapshot=()=>page.evaluate(()=>(window as any).throwSnapshot())
 const s=await snapshot();expect(s.error).toBe('');expect(s.audio.ready).toBe(true)
 writeFileSync('review/cast-throws-v2/browser-simulation.json',JSON.stringify(s,null,2))
 mkdirSync('.cache/throw-preview',{recursive:true})
 for(let i=0;i<180;i+=3){await page.locator('#scrub').fill(String(i));await page.waitForFunction(t=>Math.floor((window as any).throwSnapshot().tick)===t,i);const data=await page.locator('#review').evaluate((c:HTMLCanvasElement)=>c.toDataURL('image/png').split(',')[1]);writeFileSync(`.cache/throw-preview/${String(i).padStart(3,'0')}.png`,Buffer.from(data,'base64'))}
 for(const pose of [17,19,20,21,22,23,25,26,27,28,30]){const i=s.frames.findIndex((f:any)=>f.cells[0].pose===pose);await page.locator('#scrub').fill(String(i));await page.locator('#review').screenshot({path:`review/cast-throws-v2/pair-${pose}.png`})}
 await page.selectOption('#facing','-1');await page.getByRole('button',{name:'Play',exact:true}).click()
 await page.waitForFunction(()=>(window as any).throwSnapshot().loops>=3)
 const mirrored=await snapshot(),mi=mirrored.frames.findIndex((f:any)=>f.cells[0].pose===22)
 await page.locator('#scrub').fill(String(mi));await page.locator('#review').screenshot({path:'review/cast-throws-v2/mirrored-release.png'})
 await page.selectOption('#facing','1')
 for(const enemy of ['curtain-rigger','counterweight-rigger','midnight-marionette'])for(const role of ['hero','enemy']){
  await page.selectOption('#enemy',enemy);await page.selectOption('#role',role);await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
  const t=await snapshot();expect(t.events.filter((e:any)=>e.kind==='slam')).toHaveLength(1)
  const i=t.frames.findIndex((f:any)=>f.grab&&f.cells[role==='hero'?0:1].pose===(role==='hero'?21:21))
  await page.locator('#scrub').fill(String(i));await page.locator('#review').screenshot({path:`review/cast-throws-v2/${enemy}-${role}.png`})
 }
 await page.selectOption('#role','hero');await page.selectOption('#scenario','wall');await page.locator('#scrub').fill('49');await page.locator('#review').screenshot({path:'review/cast-throws-v2/wall.png'})
 expect(errors).toEqual([])
})

test('Shift throws from the throne with real controls and a matching landing',async({page})=>{
 test.setTimeout(60000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 const state=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 let caught=false
 for(let i=0;i<18&&!caught;i++){
  const s=await state(),dx=s.actors[1].x-s.actors[0].x
  if(Math.abs(dx)>42){const key=dx>0?'d':'a';await page.keyboard.down(key);await page.waitForTimeout(100);await page.keyboard.up(key)}
  await page.keyboard.press('Shift');await page.waitForTimeout(250)
  caught=(await state()).events.some((e:any)=>e.kind==='grab'&&e.actor===0)
 }
 expect(caught).toBe(true)
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='slam'&&e.actor===0))
 await page.screenshot({path:'review/cast-throws-v2/throne-landing.png'})
 expect((await state()).actors[1].hp).toBeLessThan(180);expect(errors).toEqual([])
})
