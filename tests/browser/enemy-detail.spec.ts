import {test,expect} from '@playwright/test'
import {mkdirSync} from 'node:fs'

test('current enemy rehearsal waits for detail and never requests retired preview atlases',async({page})=>{
 const errors:string[]=[],retired:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/\/(?:curtain-rigger-[01]|counterweight-rigger-0|midnight-marionette-(?:0|v2-[01]))\.png$/.test(r.url()))retired.push(r.url())})
 let release!:()=>void;const gate=new Promise<void>(r=>release=r)
 await page.route('**/art/roster-detail-v1/*.png',async route=>{await gate;await route.continue()})
 await page.goto('/sprites.html')
 await expect.poll(()=>page.evaluate(()=>(window as any).spriteSnapshot().loadedSheets)).toBeGreaterThan(0)
 expect(await page.evaluate(()=>(window as any).spriteSnapshot().ready)).toBe(false)
 release();await page.waitForFunction(()=>(window as any).spriteSnapshot().ready)
 for(const [actor,move] of [['counterweight-rigger','Floorbreaker'],['midnight-marionette','Scythe']]){
  await page.locator('#character').selectOption(actor);await page.locator('#clip').selectOption(move)
  const s=await page.evaluate(()=>(window as any).spriteSnapshot());expect(s.legacyReview).toBe(false);expect(s.clip).toBe(move)
 }
 expect(retired).toEqual([]);expect(errors).toEqual([])
 mkdirSync('review/enemy-polish-v1/browser',{recursive:true})
 await page.screenshot({path:'review/enemy-polish-v1/browser/current-rehearsal.png'})
})

test('corrected Counterweight receiver renders during throws in both facings',async({page})=>{
 const loaded:string[]=[],errors:string[]=[];page.on('response',r=>{if(r.ok()&&r.url().includes('counterweight-crops.png'))loaded.push(r.url())});page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/throws.html');await page.locator('#enemy').selectOption('counterweight-rigger');await page.locator('#role').selectOption('hero')
 for(const facing of ['1','-1']){
  await page.locator('#facing').selectOption(facing);await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
  const s=await page.evaluate(()=>(window as any).throwSnapshot())
  for(const pose of [9,10,11]){
   const tick=s.frames.findIndex((f:any)=>f.cells[1].pose===pose);expect(tick).toBeGreaterThanOrEqual(0)
   await page.locator('#scrub').fill(String(tick));await page.locator('#review').screenshot({path:`review/enemy-polish-v1/browser/receiver-${facing}-${pose}.png`})
  }
  await page.locator('#scrub').fill('0');await page.locator('#play').click();await page.waitForFunction(()=>(window as any).throwSnapshot().loops>=2);await page.locator('#play').click()
 }
 expect(loaded.length).toBeGreaterThan(0);expect(errors).toEqual([])
})
