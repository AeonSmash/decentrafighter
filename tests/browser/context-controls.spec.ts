import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/context-controls-v1'
test('live walk-in catch waits for chosen body and head punches',async({page})=>{
 mkdirSync(dir,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 await page.keyboard.down('d')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.grab?.interactive,{},{timeout:15000})
 await page.keyboard.up('d')
 await expect(page.locator('#grapple-escape')).toHaveAttribute('data-mode','open')
 await page.keyboard.down('s');await page.keyboard.press('j');await page.keyboard.up('s')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.contactZone==='body'))
 await expect(page.locator('#grapple-escape')).toHaveAttribute('data-mode','open')
 await page.keyboard.down('w');await page.keyboard.press('j');await page.keyboard.up('w')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.contactZone==='head'))
 await page.screenshot({path:`${dir}/live-grapple.png`})
 const snap=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 expect(snap.events.filter((e:any)=>e.clinch&&e.kind==='hit').map((e:any)=>e.contactZone)).toEqual(['body','head'])
 expect(errors).toEqual([]);writeFileSync(`${dir}/live-grapple.json`,JSON.stringify({snap,errors},null,2))
})
test('interactive hold rehearses chosen strikes and both directional throws in both facings',async({page})=>{
 test.setTimeout(120000);mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/throws.html');await page.selectOption('#mode','interactive')
 const receipts=[]
 for(const facing of ['1','-1'])for(const scenario of ['hit','forward','backward']){
  await page.selectOption('#facing',facing);await page.selectOption('#scenario',scenario)
  await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
  if(await page.getByRole('button',{name:'Play',exact:true}).count())await page.getByRole('button',{name:'Play',exact:true}).click()
  await page.waitForFunction(()=>(window as any).throwSnapshot().loops>=1)
  const snap=await page.evaluate(()=>(window as any).throwSnapshot())
  const hits=snap.events.filter((e:any)=>e.kind==='hit')
  expect(hits.map((e:any)=>e.damage)).toEqual(scenario==='hit'?[5,6,7]:[5,13])
  expect(snap.error).toBe('');expect(snap.frames.at(-1).grab).toBeNull()
  receipts.push({facing,scenario,loops:snap.loops,events:snap.events})
  const captures=[['contact',snap.frames.findIndex((f:any)=>f.hitStop>0)],['hold',snap.frames.findIndex((f:any)=>f.escape?.mode==='open')]] as const
  for(const [name,index] of captures){await page.locator('#scrub').fill(String(index));await page.locator('#review-stage').screenshot({path:`${dir}/${facing}-${scenario}-${name}.png`})}
  if(scenario==='forward'){
   const index=snap.frames.findIndex((f:any)=>f.grab?.interactive?.turn?.frame===6)
   expect(index).toBeGreaterThan(0);await page.locator('#scrub').fill(String(index));await page.locator('#review-stage').screenshot({path:`${dir}/${facing}-turn.png`})
  }
 }
 expect(errors).toEqual([]);writeFileSync(`${dir}/rehearsal.json`,JSON.stringify({receipts,errors},null,2))
})
test('live full-run keyboard requires crouch for uppercut and accepts directional palm',async({page})=>{
 mkdirSync(dir,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await expect(page.locator('#welcome-guide')).toContainText('S + Space')
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 await page.keyboard.press('q');await page.waitForTimeout(120)
 let snap=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 expect(snap.events.some((e:any)=>e.actor===0&&e.kind==='action')).toBe(false)
 await page.keyboard.down('s');await page.keyboard.press('q');await page.keyboard.up('s')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.actor===0&&e.kind==='action'&&e.move==='uppercut-hp'))
 await page.waitForFunction(()=>{const h=(window as any).blockoutSnapshot().duel.actors[0];return !h.attack&&!h.landing&&!h.stun&&!h.knockdown&&!h.blockStun})
 snap=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 const direction=snap.actors[1].x>snap.actors[0].x?'d':'a'
 await page.keyboard.down(direction);await page.keyboard.press('q');await page.keyboard.up(direction)
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.actor===0&&e.kind==='action'&&e.move==='palm-hp'))
 await page.screenshot({path:`${dir}/live-throne.png`})
 snap=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 expect(errors).toEqual([]);writeFileSync(`${dir}/live-input.json`,JSON.stringify({snap,errors},null,2))
})
