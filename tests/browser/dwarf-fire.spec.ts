import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='review/ember-dwarf-fire-v2/browser'
test('round burst, burning fall, grounded flames and smoky recovery in both directions',async({page})=>{
 mkdirSync(out,{recursive:true});const errors:string[]=[],captures:any[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/ember-dwarf.html?molotov=1');await page.waitForFunction(()=>(window as any).dwarfSnapshot?.().ready)
 await page.locator('#sound').click();await page.locator('#speed').selectOption('0.5')
 for(const facing of [1,-1]){
  if(facing===-1)await page.locator('#mirror').click()
  await page.locator('[data-clip="molotov"]').click()
  for(const [name,age] of [['round-burst',8],['fall',21],['ground-fire',47],['smoke-get-up',86]] as const){
   await page.waitForFunction(age=>{const b=(window as any).dwarfSnapshot().targetBurn;return b&&b.age>=age&&b.age<age+10},age)
   await page.locator('#play').click();const s=await page.evaluate(()=>(window as any).dwarfSnapshot());captures.push({name,...s});expect(s.targetBurn.facing).toBe(facing)
   if(name==='ground-fire'){expect(s.targetPose.stage).toBe('down');expect(s.targetPose.flame).toBeGreaterThan(.9);expect(s.targetPose.head.y).toBeLessThan(20)}
   if(name==='smoke-get-up'){expect(s.targetPose.stage).toBe('recovering');expect(s.targetPose.flame).toBe(0);expect(s.targetPose.smoke).toBeGreaterThan(0)}
   await page.locator('#stage').screenshot({path:`${out}/${name}-${facing}.png`});await page.locator('#play').click()
  }
  await page.waitForFunction(()=>(window as any).dwarfSnapshot().targetBurn===undefined)
  await page.locator('#play').click();const upright=await page.evaluate(()=>(window as any).dwarfSnapshot());expect(upright.targetX).toBe(facing*173);await page.locator('#stage').screenshot({path:`${out}/recovered-${facing}.png`})
  await page.locator('#speed').selectOption('1');await page.locator('[data-clip="molotov"]').click()
  await page.waitForFunction(()=>!!(window as any).dwarfSnapshot().targetBurn)
  await page.waitForFunction(()=>(window as any).dwarfSnapshot().targetBurn===undefined)
  await page.locator('#play').click();await page.locator('#speed').selectOption('0.5')
 }
 for(const defense of ['block','miss']){
  await page.locator('#defense').selectOption(defense);await page.locator('[data-clip="molotov"]').click()
  await page.waitForFunction(()=>(window as any).dwarfSnapshot().impact?.age>=8)
  await page.locator('#play').click();const s=await page.evaluate(()=>(window as any).dwarfSnapshot());expect(s.targetBurn).toBeUndefined();expect(s.impact.result).toBe(defense)
  await page.locator('#stage').screenshot({path:`${out}/${defense}.png`})
 }
 expect(errors).toEqual([]);expect((await page.evaluate(()=>(window as any).dwarfSnapshot())).playbackErrors).toEqual([])
 writeFileSync(`${out}/observations.json`,JSON.stringify({errors,captures},null,2))
})
